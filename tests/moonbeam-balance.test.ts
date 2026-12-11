// Moon Phase balance pass: body-radius reach, the counter's aim at its parried source, the net-neutral full-charge
// refund and the empowered form's shares above the rapier's (moonbeam.ts MOONBEAM).
import test from 'node:test';
import assert from 'node:assert/strict';
import { MOONBEAM as M, moonbeamPress, tickMoonbeam, moonbeamCounter } from '../src/moonbeam.ts';

function arena(options: any = {}) {
  const g: any = { save: { equipment: { primary: { id: M.key } }, activeWeaponSlot: 'primary', moonbeam: { v: 1, gauge: 0, uses: options.uses || 0, daggers: 0 } },
    player: { x: 0, y: 0, hp: 100, stamina: 100 }, enemies: [], area: 'test', map: { levelId: 'root' }, time: 0, hits: [], moved: [],
    moonbeamPower: () => 100, moonbeamReach: (n: number) => n, moonbeamCooldownScale: () => 1, moonbeamAim: (d: any) => d || { x: 1, y: 0 },
    moonbeamChargeScale: () => 1, moonbeamOpen: () => true,
    moonbeamMove(dx: number, dy: number) { this.player.x += dx; this.player.y += dy; this.moved.push([dx, dy]); return true; },
    moonbeamBlow(e: any, n: number, now: number, context: any) { const actual = Math.min(e.hp, n); e.hp -= actual; this.hits.push({ id: e.id, n: actual, ...context }); return actual; },
    areaId: () => 'one' };
  return g;
}
const foe = (g: any, x: number, y = 0, extra = {}) => { const e = { id: `e${g.enemies.length}`, x, y, hp: 1e9, ...extra }; g.enemies.push(e); return e; };
function run(g: any, seconds: number, held = false, dt = .01) {
  for (let left = seconds; left > 1e-9;) { const step = Math.min(dt, left); left -= step; g.time += step * 1000; tickMoonbeam(g, step, g.time, { held: () => held }); }
}
const hold = (g: any, seconds: number) => { assert.equal(moonbeamPress(g, g.time, { x: 1, y: 0 }, 'attack'), true); run(g, seconds, true); };
const release = (g: any) => tickMoonbeam(g, 0, g.time, { held: () => false });
const full = M.hold.grace + M.hold.full;
const struck = (g: any, e: any, phase?: string) => g.hits.some((q: any) => q.id === e.id && (!phase || q.phase === phase));

test('Moon Phase contact tests add a large body past the standard one, in both forms', () => {
  const big = { bodyRadius: M.body.standard + .6 };
  for (const uses of [0, 3]) { // the rapier's slash, then Moonbeam's swing: just past centre reach, only a large body is struck
    const length = uses ? M.great.reach : M.tap.reach;
    const g = arena({ uses }), small = foe(g, length + .3, 0), large = foe(g, length + .3, 0, big);
    moonbeamPress(g); run(g, .7);
    assert.equal(struck(g, small, 'tap'), false, `uses ${uses}: an ordinary body past reach is missed`);
    assert.equal(struck(g, large, 'tap'), true, `uses ${uses}: a large body is struck at its surface`);
  }
  // The rapier's thrust (third step) is a line: its length and width both reach the body's surface.
  const t = arena(); foe(t, 9, 0); for (let i = 0; i < 2; i++) { moonbeamPress(t); run(t, .3); }
  const tipSmall = foe(t, M.tap.reach + .3, -.6), tipLarge = foe(t, M.tap.reach + .3, .6, big); t.hits = [];
  moonbeamPress(t); run(t, .3);
  assert.equal(struck(t, tipSmall), false); assert.equal(struck(t, tipLarge), true);
  // The empowered spin's radius reads the body too.
  const s = arena({ uses: 3 }), ring = foe(s, M.great.reach + .3, 0, big); hold(s, full + .02); release(s); run(s, M.great.spin);
  assert.ok(s.hits.some((q: any) => q.id === ring.id && String(q.phase).startsWith('spin-')));
  // Game's own body rule, when given, wins over the restated one.
  const own = arena(); own.moonbeamBodyPad = () => 0; const ignored = foe(own, M.tap.reach + .3, 0, big); moonbeamPress(own); run(own, .3);
  assert.equal(struck(own, ignored), false);
});

test('the counter thrust and beams aim at a lone parried foe from where the sidestep ended', () => {
  const g = arena(), lone = foe(g, 1.5, 0); hold(g, full + .05);
  assert.equal(moonbeamCounter(g, g.time, lone), true);
  assert.ok(Math.abs(g.player.y) > .9, 'the sidestep still moves one tile across the line');
  const q = g.moonbeam.queue.find((q: any) => q.on && q.what === 'counter');
  const cx = g.player.x + .5, cy = g.player.y + .45, ex = lone.x + .5, ey = lone.y + .45, d = Math.hypot(ex - cx, ey - cy);
  assert.ok(Math.abs(q.a.dx - (ex - cx) / d) < 1e-9 && Math.abs(q.a.dy - (ey - cy) / d) < 1e-9);
  run(g, M.contact.counter + .05);
  assert.equal(struck(g, lone, 'counter-thrust'), true); assert.equal(struck(g, lone, 'counter-beam'), true);
  // Shares are unchanged by the aim: the thrust lands its full share.
  assert.equal(g.hits.find((q: any) => q.phase === 'counter-thrust').n, 100 * M.counter.share);
});

test('with its source gone the counter keeps the line held before the sidestep', () => {
  for (const gone of ['dead', 'none']) {
    const g = arena(), e = foe(g, 2, 0); hold(g, full + .05);
    if (gone === 'dead') e.dead = true;
    assert.equal(moonbeamCounter(g, g.time, gone === 'dead' ? e : null), true);
    const q = g.moonbeam.queue.find((q: any) => q.on && q.what === 'counter');
    assert.equal(q.a.dx, 1, gone); assert.equal(q.a.dy, 0, gone);
  }
});

test('a completed landed empowered full charge is net +1 up to the cap (Tim, 2026-12-11); every other landed empowered attack drains a use, whiffs none', () => {
  assert.equal(M.great.fullRefund, 2);
  for (const targets of [0, 1]) { // a whiff spends nothing and earns no receipt (Tim, 2026-12-11): never profitable
    const g = arena({ uses: 5 }), n = (landed: number) => targets ? landed : 5; for (let i = 0; i < targets; i++) foe(g, 1.5);
    hold(g, full + .02); release(g); assert.equal(g.save.moonbeam.uses, n(4), 'spent on its first hit'); run(g, 2);
    assert.equal(g.save.moonbeam.uses, n(6), `targets ${targets}: two back at completion of a landed full`);
    if (targets) { g.enemies.length = 0; foe(g, g.player.x + 1); } // one foe ahead of where the dash ended
    moonbeamPress(g); run(g, .7); assert.equal(g.save.moonbeam.uses, n(5), 'tap');
    hold(g, M.hold.grace + M.hold.light + .05); release(g); run(g, .7); assert.equal(g.save.moonbeam.uses, n(4), 'light');
    hold(g, M.hold.grace + M.hold.medium + .05); release(g); run(g, 1); assert.equal(g.save.moonbeam.uses, n(3), 'medium');
  }
  // The last use: 1 -> 0 on its first hit, up to 2 at completion, so Moonbeam stays up while fulls keep landing.
  const last = arena({ uses: 1 }); foe(last, 1.5); hold(last, full + .02); release(last); assert.equal(last.save.moonbeam.uses, 0); run(last, 2);
  assert.equal(last.save.moonbeam.uses, 2);
  // Never above the cap: at ten the extra is lost.
  const cap = arena({ uses: M.uses }); foe(cap, 1.5); hold(cap, full + .02); release(cap); run(cap, 2); assert.equal(cap.save.moonbeam.uses, M.uses);
});

test('Moonbeam shares sit above the rapier shares they replace, and its taps clearly out-hit the rapier taps', () => {
  assert.ok(M.great.share > Math.max(...M.tap.shares), 'swing over every rapier step');
  assert.ok(M.great.lightShare * 2 > M.light.shares.reduce((a: number, b: number) => a + b, 0), 'crossed cuts over the flurry');
  assert.ok(M.great.mediumShare > M.medium.share && M.great.endpointShare > 0, 'dash over the rapier lunge');
  const rate = (uses: number) => {
    const g = arena({ uses }), e = foe(g, 1, 0);
    for (let t = 0; t < 6; t += .05) { if (uses) g.save.moonbeam.uses = uses; moonbeamPress(g); run(g, .05); }
    return (1e9 - e.hp) / 6;
  };
  const rapier = rate(0), moonbeam = rate(10);
  // Tim, 2026-12-09: the big swing and its forward crescent hit everything they reach; no pack ceiling holds them back.
  assert.ok(M.great.waveShare > .75, 'forward crescent above its r1211 share');
  assert.ok(moonbeam > rapier * 1.8, `empowered taps ${moonbeam.toFixed(0)}/s vs rapier taps ${rapier.toFixed(0)}/s`);
});

test('real Game: Moon Phase reads the same body pad as an ordinary swing and strikes a large foe at its surface', async () => {
  const { arena: realArena, frame, run: realRun, foe: realFoe } = await import('./gourd-helpers.ts');
  const { moonbeamItem } = await import('../src/moonbeam-find.ts');
  const { enemyBodyRadius } = await import('../src/combat.ts');
  for (const radius of [.3, .38, .9, 1.4]) { const e = { bodyRadius: radius } as any;
    const { g } = realArena({ foes: 0 }); assert.equal(g.moonbeamBodyPad(e), Math.max(0, enemyBodyRadius(e) - .38)); }
  for (const bodyRadius of [.38, 1]) {
    const { g, s, clock } = realArena({ foes: 0 }); s.equipment.primary = { ...moonbeamItem(s), power: 10 }; s.moonbeam.uses = 0;
    const reachNow = g.moonbeamReach(M.tap.reach), e = realFoe('ashling', 10 + reachNow + .3, 10, 'far', 1e9); e.bodyRadius = bodyRadius; g.enemies = [e];
    frame(g, clock, 'attack', null); realRun(g, clock, 400);
    assert.equal(e.hp < 1e9, bodyRadius > .9, `body ${bodyRadius}`);
  }
});
