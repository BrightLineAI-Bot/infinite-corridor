// Moon Phase charge cost (Tim, 2026-12-11): "Overheld and cancelled charges still cost 1 charge… it cost 1 to start the
// charge." An empowered charge that never releases (overheld past its safe window, or cancelled by swap, death, area
// change or being blocked) pays `MOONBEAM.hold.abandonCost` once through the paid-use ledger; a windup tick that already
// paid leaves nothing more. Released charges keep the whiff-free rule, taps stay free on a whiff, and uses never drop below 0.
import test from 'node:test';
import assert from 'node:assert/strict';
import { MOONBEAM as M, moonbeamPress, tickMoonbeam, clearMoonbeam, savedMoonbeamRuntime, restoreMoonbeamRuntime } from '../src/moonbeam.ts';

function arena(options: any = {}) {
  const g: any = { save: { equipment: { primary: { id: M.key } }, activeWeaponSlot: 'primary', moonbeam: { v: 1, gauge: 0, uses: options.uses ?? 0, daggers: 0 } },
    player: { x: 0, y: 0, hp: 100, stamina: 100 }, enemies: [], area: 'test', map: { levelId: 'root' }, time: 0, hits: [], visuals: [], wall: Infinity,
    moonbeamPower: () => 100, moonbeamReach: (n: number) => n, moonbeamCooldownScale: () => 1, moonbeamAim: (d: any) => d || { x: 1, y: 0 },
    moonbeamChargeScale: () => 1, moonbeamRephraseOn: () => false,
    moonbeamOpen(x: number) { return x < this.wall; },
    moonbeamMove(dx: number, dy: number) { if (this.player.x + .5 + dx >= this.wall) return false; this.player.x += dx; this.player.y += dy; return true; },
    moonbeamDrag(e: any, dx: number, dy: number) { e.x += dx; e.y += dy; },
    moonbeamBlow(e: any, n: number, now: number, context: any) { const actual = Math.min(e.hp, n); e.hp -= actual; this.hits.push({ id: e.id, n: actual, ...context }); return actual; },
    moonbeamVisual(move: string, now: number, dir: any, form: string) { this.visuals.push({ move, form }); },
    areaId: () => 'one' };
  return g;
}
const foe = (g: any, x: number, y = 0) => { const e = { id: `e${g.enemies.length}`, x, y, hp: 1e9 }; g.enemies.push(e); return e; };
function run(g: any, seconds: number, held = false, dt = .01) {
  for (let left = seconds; left > 1e-9;) { const step = Math.min(dt, left); left -= step; g.time += step * 1000; tickMoonbeam(g, step, g.time, { held: () => held }); }
}
const hold = (g: any, seconds: number) => { assert.equal(moonbeamPress(g, g.time, { x: 1, y: 0 }, 'attack'), true); run(g, seconds, true); };
const release = (g: any) => tickMoonbeam(g, 0, g.time, { held: () => false });
const TIERS: Record<string, number> = { light: M.hold.grace + M.hold.light + .05, medium: M.hold.grace + M.hold.medium + .05, full: M.hold.grace + M.hold.full + .05 };
const CANCELS: Record<string, (g: any) => void> = {
  swap: (g) => { g.save.equipment.primary = { id: 'other' }; run(g, .1, true); },
  death: (g) => { g.player.hp = 0; run(g, .1, true); },
  clear: (g) => clearMoonbeam(g), // the game's death path
  area: (g) => { g.area = 'elsewhere'; run(g, .1, true); },
  blocked: (g) => { g.moonbeamBlocked = () => true; run(g, .1, true); },
};
function resume(g: any) {
  const r = arena(); r.save = structuredClone(g.save); r.player = structuredClone(g.player); r.enemies = structuredClone(g.enemies); r.time = g.time;
  restoreMoonbeamRuntime(r, savedMoonbeamRuntime(g)); return r;
}

test('the abandon cost is data', () => { assert.equal(M.hold.abandonCost, 1); assert.ok(Object.isFrozen(M.hold)); });

test('an overheld empowered charge costs one use, once, and gets no refund', () => {
  for (const uses of [1, 5, M.uses]) {
    const g = arena({ uses }); hold(g, M.hold.grace + M.hold.full + M.hold.safe + .05);
    assert.equal(g.moonbeam.hold, null); assert.equal(g.hits.length, 0); assert.equal(g.player.stamina, 100 - M.hold.penalty);
    assert.equal(g.save.moonbeam.uses, uses - M.hold.abandonCost, `overheld at ${uses}`);
    run(g, 3, true); release(g); run(g, 2); assert.equal(g.save.moonbeam.uses, uses - 1, 'no second charge, no refund');
  }
});

test('cancelling a light, medium or full empowered charge by swap, death, clear, area change or block costs one use', () => {
  for (const [tier, seconds] of Object.entries(TIERS)) for (const [cancel, play] of Object.entries(CANCELS)) {
    const g = arena({ uses: 5 }); hold(g, seconds);
    assert.ok(g.moonbeam.hold, `${tier}: still holding`); assert.equal(g.moonbeam.hold.a.form, 'great'); assert.equal(g.save.moonbeam.uses, 5, `${tier}: nothing paid yet`);
    play(g); assert.equal(g.moonbeam.hold, null, `${tier}/${cancel}: cancelled`); assert.equal(g.hits.length, 0);
    assert.equal(g.save.moonbeam.uses, 4, `${tier} cancelled by ${cancel}`);
    clearMoonbeam(g); g.player.hp = 100; g.save.equipment.primary = { id: M.key }; g.moonbeamBlocked = () => false; run(g, 1);
    assert.equal(g.save.moonbeam.uses, 4, `${tier}/${cancel}: charged exactly once`);
  }
});

test('a cancel or overhold after a windup tick already paid costs nothing more', () => {
  for (const cancel of [...Object.keys(CANCELS), 'overhold']) {
    const g = arena({ uses: 5 }); foe(g, 1.5); hold(g, TIERS.full);
    assert.ok(g.hits.some((q: any) => q.origin === 'tick'), 'a windup tick landed'); assert.equal(g.save.moonbeam.uses, 4);
    if (cancel === 'overhold') run(g, M.hold.safe, true); else CANCELS[cancel](g);
    assert.equal(g.moonbeam.hold, null); assert.equal(g.save.moonbeam.uses, 4, `${cancel}: the tick's payment covers it`);
  }
});

test('a released whiffed charge and a cancelled tap-window press stay free', () => {
  for (const [tier, seconds] of Object.entries(TIERS)) {
    const g = arena({ uses: 5 }); hold(g, seconds); release(g); run(g, 2.5);
    assert.equal(g.moonbeam.action, null); assert.equal(g.hits.length, 0); assert.equal(g.save.moonbeam.uses, 5, `released ${tier} whiff`);
  }
  // A press let go inside the tap window is a tap; cancelled there, it never became a charge.
  const g = arena({ uses: 5 }); hold(g, M.hold.grace + M.hold.light / 2); CANCELS.swap(g); assert.equal(g.save.moonbeam.uses, 5);
  const t = arena({ uses: 5 }); assert.equal(moonbeamPress(t, t.time, { x: 1, y: 0 }), true); run(t, 1.5); assert.equal(t.save.moonbeam.uses, 5, 'a whiffed tap');
});

test('a released landed full charge still nets +1, capped at ten', () => {
  for (const [uses, after] of [[5, 6], [9, 10], [M.uses, M.uses]]) {
    const g = arena({ uses }); foe(g, 1.5); hold(g, TIERS.full - .03); release(g); run(g, 2.5);
    assert.equal(g.moonbeam.action, null); assert.equal(g.save.moonbeam.uses, after, `from ${uses}`);
  }
});

test('uses never drop below zero', () => {
  // Admitted at zero: the rapier charge costs nothing, overheld or cancelled.
  for (const cancel of ['overhold', 'swap']) {
    const g = arena({ uses: 0 }); hold(g, TIERS.full); assert.equal(g.moonbeam.hold.a.form, 'rapier');
    if (cancel === 'overhold') run(g, M.hold.safe + .05, true); else CANCELS.swap(g);
    assert.equal(g.moonbeam.hold, null); assert.equal(g.save.moonbeam.uses, 0, cancel);
  }
  // Admitted empowered at one use, the last use taken elsewhere mid-hold: the cancel finds nothing to take.
  const g = arena({ uses: 1 }); hold(g, TIERS.medium); assert.equal(g.moonbeam.hold.a.form, 'great');
  g.save.moonbeam.uses = 0; CANCELS.swap(g); assert.equal(g.save.moonbeam.uses, 0);
  const one = arena({ uses: 1 }); hold(one, TIERS.full); CANCELS.death(one); assert.equal(one.save.moonbeam.uses, 0);
});

test('a hold saved mid-charge and cancelled after reload charges exactly once', () => {
  for (const cancel of Object.keys(CANCELS)) {
    const g = arena({ uses: 5 }); hold(g, TIERS.medium); assert.equal(g.save.moonbeam.uses, 5);
    const r = resume(g); assert.ok(r.moonbeam.hold); assert.equal(r.moonbeam.hold.a.spent, false);
    CANCELS[cancel](r); assert.equal(r.moonbeam.hold, null); assert.equal(r.save.moonbeam.uses, 4, `reload then ${cancel}`);
    const again = resume(r); run(again, 1); assert.equal(again.save.moonbeam.uses, 4, `${cancel}: a settled reload never charges again`);
  }
  // Paid by a windup tick before the save: the reloaded hold carries its payment and the cancel adds nothing.
  const g = arena({ uses: 5 }); foe(g, 1.5); hold(g, TIERS.full); assert.equal(g.save.moonbeam.uses, 4);
  const r = resume(g); CANCELS.swap(r); assert.equal(r.save.moonbeam.uses, 4);
  // An older snapshot without the paid ledger still normalises and charges once.
  const old = arena({ uses: 5 }); hold(old, TIERS.light); const raw: any = savedMoonbeamRuntime(old); delete raw.paid; delete raw.hold.a.committed; delete raw.hold.a.spent;
  const o = arena(); o.save = structuredClone(old.save); o.player = structuredClone(old.player); restoreMoonbeamRuntime(o, raw);
  assert.equal(o.moonbeam.hold.a.spent, false); CANCELS.death(o); assert.equal(o.save.moonbeam.uses, 4);
});
