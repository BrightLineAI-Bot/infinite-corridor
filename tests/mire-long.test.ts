// The longer Mire Walk dive (Tim, 2026-12-30: "test the longer dive... see how the stamina increases with steps"; beast-passives.ts
// MIRE_WALK.long, beast-passive-run.ts tickDive / mireRecastOk / mireRecast). The first `free` tiles below cost nothing; each further
// whole tile costs stamina as she crosses into it (30, 45, 60, 75, then 15 more a tile), and each second under past the first 4 costs
// 20 (Tim, 2026-12-30: "your stamina investment should pay off"); with too little for either she surfaces where she stands. The 4 s clock still ends every dive. The Aegis cast again below renews the clock only when it has recovered or Essence
// Walk pays for it, and the ladder carries on; surfacing resets it. A dive is never saved: a reload surfaces her and the ladder starts again. At most 12 s under in all.
// Integration tests on a full Game (the real update, the real cast pipeline), on flattened open ash.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { createCombatant } from '../src/combat.ts';
import { ensureEchoState } from '../src/echoes.ts';
import { MIRE_WALK, MIRE_WALK_VIEW, BEAST_PASSIVE_TEXT, mireStepCost } from '../src/beast-passives.ts';
import { mireUnder, mireRecastOk, beastRun } from '../src/beast-passive-run.ts';
import { ESSENCE_WALK, pactCost } from '../src/brawler-spells.ts';
import { setSlot } from '../src/spell-slots.ts';
import { treadState } from '../src/kaiju-hooks.ts';
import { atlasItem } from '../src/atlas-stone.ts';
import { stormWinderItem } from '../src/storm-winder.ts';
import { serializeSave, deserializeSave } from '../src/persistence.ts';

const DT = 1 / 60, L = MIRE_WALK.long, W = 32;
const FLAT = ['structure', 'buildingId', 'encSides', 'wallSides', 'perch', 'canopy', 'skyPlatform', 'environment', 'rising', 'magma', 'volcanic', 'chasm'];
// Open ash at (5, 5) with Mire Walk set (and any other Echoes in `also`), no foes; `wall(x, y)` names a blocked kind for a tile.
function world({ pool = 1000, also = [] as string[], wall = (_x: number, _y: number): string | null => null, seed = 'MIRE-LONG', at = [3, 16] } = {}) {
  const s: any = freshSave(); s.seed = seed; s.level = 40; s.maxHp = 1e6; ensureEchoState(s); s.echoes.owned.mireCroc = true; for (const k of also) s.echoes.owned[k] = true; s.echoes.equipped = ['mireCroc', ...also];
  const g: any = new Game(s, 0); g.rx = 5; g.ry = 5; g.loadArea('overworld', false); g.enemies = [];
  for (const t of g.map.tiles) { const k = wall(t.x, t.y); for (const f of FLAT) delete t[f]; Object.assign(t, k ? { kind: k, blocked: true, elev: 0 } : { kind: 'ash', blocked: false, elev: 0 }); }
  g.map.objects = []; g.map.enemySpawns = []; g.player.hp = s.maxHp; s.maxStamina = pool; g.player.maxStamina = pool; g.player.stamina = pool; g.player.x = at[0]; g.player.y = at[1];
  const c = { t: 1000 }; run(g, c, DT); return { s, g, c };
}
function run(g: any, c: { t: number }, seconds: number, x = 0, y = 0) {
  const input = { state: { x, y }, consume: () => false, held: () => false, reset() {} };
  for (let i = 0, n = Math.max(1, Math.round(seconds / DT)); i < n; i++) { g.update(DT, input, c.t); c.t += DT * 1000; }
}
const cast = (g: any, c: { t: number }, id = 'aegis') => { g.lastUpdateNow = c.t; return g.castSpell(id); };
const dive = (g: any, c: { t: number }) => { g.save.magicSkills.cooldowns ||= {}; g.save.magicSkills.cooldowns['spell:aegis'] = 0; const ok = cast(g, c); assert.ok(ok && mireUnder(g), g.message); return g.beastPass.dive; };
// Frame by frame under the ground with the stick held until `stop` (or she surfaces); each frame's rung change is logged with the
// stamina just before and just after that frame.
function walk(g: any, c: { t: number }, x: number, y = 0, stop = (_g: any) => false, max = 20) {
  const paid: { rung: number, before: number, after: number, moved: number }[] = [];
  for (let i = 0; i < max / DT && mireUnder(g) && !stop(g); i++) { const D0 = g.beastPass.dive, r0 = D0.rung, d0 = D0.drained, st = g.player.stamina; run(g, c, DT, x, y); const D = g.beastPass.dive; if (D && D.rung > r0) paid.push({ rung: r0, before: st - (D.drained - d0) /* the frame's time drain, past the free 4 s */, after: g.player.stamina, moved: D.moved }); }
  return paid;
}
const regen = 9 * DT; // the frame's own regen (game.ts: 9 a second with no gear), added after the tile's cost is taken

test('the table: the flat ladder and the drain live in data; the text names the free tiles and time and the costs', () => {
  assert.deepEqual({ free: L.free, freeTime: L.freeTime, step: [...L.step], stepAfter: L.stepAfter, drainPerSec: L.drainPerSec, maxUnder: L.maxUnder }, { free: 4, freeTime: 4, step: [30, 45, 60, 75], stepAfter: 15, drainPerSec: 20, maxUnder: 12 });
  assert.ok(Object.isFrozen(L) && Object.isFrozen(L.step));
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6, 9].map((k) => mireStepCost(k)), [30, 45, 60, 75, 90, 105, 120, 165]);
  for (const bad of [-3, NaN, undefined, null, 'x']) assert.equal(mireStepCost(bad as any), 30, String(bad));
  // a bigger pool buys more: from a full pool (no regen), 86 pays 2 tiles, 452 pays 6
  const tiles = (pool: number) => { let sum = 0, n = 0; while (sum + mireStepCost(n) <= pool) sum += mireStepCost(n++); return n; }; assert.equal(tiles(86), 2); assert.equal(tiles(452), 6);
  assert.match(BEAST_PASSIVE_TEXT.mireCroc, /first 4 tiles and 4 s are free/); assert.match(BEAST_PASSIVE_TEXT.mireCroc, /30, 45, 60, 75, then 15 more a tile\) and each second past them 20, standing still too/);
  assert.match(BEAST_PASSIVE_TEXT.mireCroc, /Essence Walk/); assert.match(BEAST_PASSIVE_TEXT.mireCroc, /At most 12 s under in all/);
});

test('the first 4 tiles below cost nothing; then each whole tile costs 30, 45, 60, 75, 90 as she crosses into it, with a cue each', () => {
  const { g, c } = world({ pool: 452 }); const D = dive(g, c), x0 = g.player.x;
  const free = walk(g, c, 1, 0, (gg) => gg.beastPass.dive.moved >= L.free - .06);
  assert.equal(free.length, 0); assert.equal(g.player.stamina, 452, 'nothing spent in the free tiles'); assert.equal(D.rung, 0);
  const paid = walk(g, c, 1, 0, (gg) => gg.beastPass.dive.rung >= 5);
  assert.deepEqual(paid.map((q) => q.rung), [0, 1, 2, 3, 4]);
  paid.forEach((q, i) => { const spent = q.before - q.after + regen; assert.ok(Math.abs(spent - [30, 45, 60, 75, 90][i]) < 1e-6, `tile ${L.free + 1 + i}: ${spent}`);
    assert.ok(q.moved > L.free + i && q.moved < L.free + i + .06, `charged as she crosses into tile ${L.free + 1 + i} (moved ${q.moved.toFixed(3)})`); });
  assert.ok(mireUnder(g)); assert.ok(Math.abs(g.player.x - x0 - D.moved) < 1e-6, 'moved straight east');
  const cues = beastRun(g).costs.filter((q: any) => q.on && !q.short).map((q: any) => q.text); assert.ok(cues.includes('-90') && cues.length <= MIRE_WALK_VIEW.costs, cues.join(' '));
});

test('with too little stamina for the next tile she surfaces on its line, with SURFACING; with none past the free tiles, at 4', () => {
  // 40 stamina: tile 5 (30) is paid, tile 6 (45) is not
  const { g, c } = world({ pool: 40 }); dive(g, c); const x0 = g.player.x; walk(g, c, 1, 0);
  assert.ok(!mireUnder(g), 'surfaced'); assert.ok(Math.abs(g.player.x - x0 - (L.free + 1)) < 1e-6, `on the line of tile 6: ${(g.player.x - x0).toFixed(4)}`);
  assert.match(g.message, /no stamina for the next tile \(45\)/); assert.ok(beastRun(g).costs.some((q: any) => q.on && q.short && q.text === MIRE_WALK_VIEW.shortText), 'the SURFACING cue');
  assert.ok(g.player.stamina < 40 - 30 + 9 * .5 && g.player.stamina >= 0, 'nothing given back but her regen');
  const t = g.map.tiles[Math.floor(g.player.y + .75) * W + Math.floor(g.player.x + .5)]; assert.ok(t && !t.blocked, 'on open ground');
  // 25 stamina: the free tiles, then up
  const B = world({ pool: 25 }); dive(B.g, B.c); const bx = B.g.player.x; walk(B.g, B.c, 1, 0);
  assert.ok(!mireUnder(B.g)); assert.ok(Math.abs(B.g.player.x - bx - L.free) < 1e-6, `${B.g.player.x - bx}`);
  // short under a plain wall: she still comes up on the nearest open ground (the usual surface spot)
  const C = world({ pool: 0, wall: (x, y) => (x === 7 && y >= 3 && y <= 30) ? 'wall' : null }); C.g.player.stamina = 0; dive(C.g, C.c); walk(C.g, C.c, 1, 0);
  assert.ok(!mireUnder(C.g)); const ct = C.g.map.tiles[Math.floor(C.g.player.y + .75) * W + Math.floor(C.g.player.x + .5)]; assert.ok(ct && !ct.blocked, `open ground: ${C.g.player.x}`);
});

test('time under past the first 4 s costs 20 a second, frame by frame, standing still too; short of a frame\'s share she surfaces', () => {
  const { g, c } = world(); const D = dive(g, c); let first = -1, cue = false;
  for (let i = 0; i < 6 / DT && mireUnder(g); i++) { const st = g.player.stamina, d0 = D.drained; run(g, c, DT); const due = D.drained - d0; cue ||= beastRun(g).costs.some((q: any) => q.on && q.text === `-${L.drainPerSec}`);
    if (D.under <= L.freeTime - 1e-9) assert.equal(due, 0, `free at ${D.under.toFixed(3)} s`);
    else { if (first < 0) first = D.under; if (D.under - DT >= L.freeTime) assert.ok(Math.abs(due - L.drainPerSec * DT) < 1e-9 && Math.abs(st - g.player.stamina - (due - regen)) < 1e-9, `the frame's share at ${D.under.toFixed(3)} s`); } }
  assert.ok(first > L.freeTime - 1e-9 && first < L.freeTime + DT + 1e-9, `the drain starts at 4 s (${first})`);
  assert.ok(Math.abs(D.drained - (Math.min(D.under, MIRE_WALK.seconds + MIRE_WALK.still) - L.freeTime) * L.drainPerSec) < 1e-6, `${D.drained} drained`);
  assert.ok(cue, 'the drain\'s cue');
  // a recast renews the clock but not the free time: the drain goes on, and stops her when she cannot pay
  const E = world(); assert.ok(cast(E.g, E.c, 'essence-walk')); E.g.player.stamina = 1000; const DE = dive(E.g, E.c); run(E.g, E.c, 3.5);
  assert.equal(cast(E.g, E.c), true, E.g.message); run(E.g, E.c, 1); assert.ok(mireUnder(E.g) && DE.drained > 0 && DE.drained < 20, `draining past 4 s: ${DE.drained}`);
  E.g.player.stamina = .1; run(E.g, E.c, DT); assert.ok(!mireUnder(E.g), 'surfaced'); assert.match(E.g.message, /no stamina to stay under \(20 a second\)/);
  assert.ok(beastRun(E.g).costs.some((q: any) => q.on && q.short), 'the SURFACING cue');
});

test('the 4 s clock still ends the dive however much stamina she has (a .55 stick: about 7 tiles, 4 of them paid)', () => {
  const { g, c } = world({ pool: 1000 }); dive(g, c); const x0 = g.player.x, t0 = c.t; const paid = walk(g, c, .55, 0);
  const secs = (c.t - t0) / 1000; assert.ok(!mireUnder(g)); assert.ok(Math.abs(secs - MIRE_WALK.seconds) <= 2 * DT + 1e-9, `${secs} s`);
  assert.ok(Math.abs(g.player.x - x0 - MIRE_WALK.speed * .55 * MIRE_WALK.seconds) < .1, `${g.player.x - x0} tiles`); assert.equal(paid.length, 4, 'tiles 5 to 8 (she crosses into the 8th at 7)');
  assert.ok(g.player.stamina > 500, 'plenty left: the clock, not the stamina, ended it'); assert.doesNotMatch(g.message, /no stamina/);
});

test('Essence Walk: the Aegis cast again below pays 40, restarts the 4 s clock and keeps the ladder (the next tile costs the next rung); slots too', () => {
  const { g, s, c } = world({ pool: 1000 }); g.player.x = 2; assert.ok(cast(g, c, 'essence-walk'), g.message); g.player.stamina = 1000;
  const D = dive(g, c); const cd = s.magicSkills.cooldowns['spell:aegis']; assert.ok(cd > 0, 'the dive started the Aegis cooldown');
  walk(g, c, 1, 0, (gg) => gg.beastPass.dive.rung >= 2); run(g, c, .5); // two paid tiles, then a stand (the still hold), the clock lower
  const left0 = D.left, moved0 = D.moved, rung0 = D.rung, still0 = D.still; assert.ok(left0 < MIRE_WALK.seconds - 1, `${left0}`); assert.equal(rung0, 2);
  assert.equal(mireRecastOk(g, 'aegis', c.t), true); assert.equal(mireRecastOk(g, 'ember-ring', c.t), false);
  const st = g.player.stamina, cdBefore = s.magicSkills.cooldowns['spell:aegis']; assert.equal(cast(g, c), true, g.message);
  assert.ok(mireUnder(g) && g.beastPass.dive === D, 'still under, the same dive'); assert.equal(g.player.stamina, st - ESSENCE_WALK.costs.aegis, 'exactly 40, nothing given back');
  assert.equal(D.left, MIRE_WALK.seconds, 'the clock restarted'); assert.equal(D.rung, rung0, 'the ladder carries on'); assert.equal(D.moved, moved0, 'no new free tiles'); assert.equal(D.still, still0, 'the stand-still hold is not renewed');
  assert.equal(s.magicSkills.cooldowns['spell:aegis'], cdBefore, 'Essence Walk leaves the cooldown running as it was'); assert.equal(g.aegisPaid, 0, 'no Power Aegis stamina to give back'); assert.ok(!(g.aegisUntil > c.t), 'no Aegis raised');
  const next = walk(g, c, 1, 0, (gg) => gg.beastPass.dive.rung >= 3); assert.equal(next.length, 1); assert.ok(Math.abs(next[0].before - next[0].after + regen - mireStepCost(2)) < 1e-6, 'the next tile costs the third rung');
  // the slot press takes the same path (castSlot): pays, renews, keeps the rung
  s.perception.aperture = 17900; const sl = setSlot(s, 'a', 'spell:aegis'); assert.ok(sl.ok, sl.message); const st2 = g.player.stamina; g.lastUpdateNow = c.t; assert.equal(g.castSlot('a', c.t), true, g.message);
  assert.ok(mireUnder(g)); assert.equal(g.player.stamina, st2 - ESSENCE_WALK.costs.aegis); assert.equal(D.left, MIRE_WALK.seconds); assert.equal(D.rung, 3);
  assert.equal(cast(g, c, 'ember-ring'), false, 'other casts stay refused below'); assert.ok(mireUnder(g));
});

test('no recast without Essence Walk while the Aegis recovers (the press surfaces her), nor through Essence Walk short of 40; recovered, it recasts free', () => {
  const { g, s, c } = world(); dive(g, c); run(g, c, .3, 1, 0); assert.ok(s.magicSkills.cooldowns['spell:aegis'] > 0);
  assert.equal(mireRecastOk(g, 'aegis', c.t), false); const st = g.player.stamina; cast(g, c); assert.ok(!mireUnder(g), 'the Aegis again surfaces her, as before'); assert.ok(g.player.stamina <= st);
  // Essence Walk running but too little stamina for its 40
  const E = world({ pool: 30 }); assert.ok(cast(E.g, E.c, 'essence-walk')); E.g.player.stamina = 30; dive(E.g, E.c); run(E.g, E.c, .2, 1, 0);
  assert.equal(mireRecastOk(E.g, 'aegis', E.c.t), false); cast(E.g, E.c); assert.ok(!mireUnder(E.g)); assert.ok(E.g.player.stamina <= 30 + .5, 'nothing spent or given');
  // recovered (its cooldown run out, e.g. by cooldown gear): the recast is free, and its cooldown starts again
  const F = world(); const D = dive(F.g, F.c); F.g.lastUpdateNow = F.c.t; walk(F.g, F.c, 1, 0, (gg) => gg.beastPass.dive.rung >= 1); F.s.magicSkills.cooldowns['spell:aegis'] = 0;
  const st3 = F.g.player.stamina; assert.equal(cast(F.g, F.c), true); assert.ok(mireUnder(F.g)); assert.equal(F.g.player.stamina, st3, 'free');
  assert.equal(D.left, MIRE_WALK.seconds); assert.equal(D.rung, 1); assert.ok(F.s.magicSkills.cooldowns['spell:aegis'] > 0, 'its cooldown starts again');
});

test('surfacing ends the dive; the next dive starts the ladder again at rung 0 (30 for its first paid tile)', () => {
  const { g, c } = world(); dive(g, c); walk(g, c, 1, 0, (gg) => gg.beastPass.dive.rung >= 3); cast(g, c); assert.ok(!mireUnder(g));
  g.player.x = 3; const D2 = dive(g, c); assert.equal(D2.rung, 0); assert.equal(D2.moved, 0);
  const paid = walk(g, c, 1, 0, (gg) => gg.beastPass.dive.rung >= 1); assert.ok(Math.abs(paid[0].before - paid[0].after + regen - mireStepCost(0)) < 1e-6);
  // a death ends it too
  g.player.hp = 0; g.handlePlayerDeath?.(c.t); if (mireUnder(g)) g.setPaused(true, c.t); assert.ok(!mireUnder(g));
});

test('Titan Tread\'s tremors keep firing on the paid tiles of a long dive', () => {
  const { g, c } = world({ also: ['kaiju'] }); g.player.x = 2; const S = treadState(g);
  const e: any = createCombatant('ashling', 9, 17, false, []); Object.assign(e, { id: 'f0', hp: 1e9, maxHp: 1e9, aggro: false, speedMultiplier: 0, damage: 0, baseDamage: 0 }); g.enemies.push(e);
  dive(g, c); walk(g, c, 1, 0, (gg) => gg.beastPass.dive.moved >= L.free); const f0 = S.fired;
  walk(g, c, .6, 0, (gg) => gg.beastPass.dive.rung >= 3); assert.ok(mireUnder(g), 'still below, paying'); assert.equal(g.beastPass.dive.rung, 3);
  assert.ok(S.fired > f0, `tremors on the paid tiles: ${S.fired - f0}`); assert.ok(e.hp < 1e9, 'the foe beside her path took them');
});

test('the Storm Winder still clacks the Atlas Stone on the paid stretch of a long dive, and Heavenly Pact pays for the clack', () => {
  const { g, s, c } = world({ pool: 1000, at: [10, 16] }); s.equipment.primary = { ...atlasItem(s, 0) }; s.equipment.secondary = { ...stormWinderItem(s, 0) }; s.lastAim = { x: 1, y: 0 }; g.sync?.();
  const e: any = createCombatant('ashling', 14, 16, false, []); Object.assign(e, { id: 'f', hp: 1e9, maxHp: 1e9, aggro: false, speedMultiplier: 0, damage: 0, baseDamage: 0 }); g.enemies.push(e); run(g, c, 3 * DT);
  g.atlasPress(c.t, { x: 1, y: 0 }); run(g, c, 20 * DT); const D = dive(g, c); D.moved = L.free; // as though her free tiles were walked: the next tile is paid
  g.pactUntil = c.t + 30000; g.player.stamina = 1000; const K = g.atlas, r0 = K.rehits, hp = e.hp;
  let clacked = false; for (let i = 0; i < 120 && !clacked; i++) { const S = K.stone; if (c.t >= (g.toolReadyAt || 0) && (S.mode === 'out' || S.mode === 'turn' || S.mode === 'back') && c.t >= K.rehitAt && S.x > g.player.x + .5 && S.x < e.x + .5 && Math.abs(S.y - (e.y + .45)) < .3) { g.lastUpdateNow = c.t; clacked = g.fireSecondary(c.t, { x: 1, y: 0 }); } else run(g, c, DT); }
  assert.equal(clacked, true, 'the tap is taken from below'); assert.equal(K.rehits, r0 + 1, 'the clack');
  assert.ok(Math.abs(1000 - g.player.stamina - pactCost(s.maxStamina, g.pactClass())) < 1e-9, 'the Pact paid for it'); assert.equal(g.pactSwings, 1);
  run(g, c, 1); assert.ok(e.hp < hp, 'the stone strikes the foe above'); assert.ok(mireUnder(g), 'still under (standing)');
  const st = g.player.stamina, paid = walk(g, c, -1, 0, (gg) => gg.beastPass.dive.rung >= 1); assert.equal(paid.length, 1); assert.ok(Math.abs(paid[0].before - paid[0].after + regen - mireStepCost(0)) < 1e-6, 'then the first paid tile'); assert.ok(g.player.stamina < st);
});

test('a dive is never saved (release 1273): a reload mid-dive surfaces her on open ground, and her next dive starts at rung 0', () => {
  const { g, c } = world(); dive(g, c); walk(g, c, 1, 0, (gg) => gg.beastPass.dive.rung >= 2); assert.ok(mireUnder(g));
  const snap = g.exportSnapshot(c.t); assert.ok(mireUnder(g), 'a save does not end the dive'); assert.equal(snap.session.playerRuntime.beastPassives?.dive, undefined, 'no dive in the record');
  const r: any = new Game(deserializeSave(serializeSave(snap)), c.t + 10); assert.ok(!mireUnder(r), 'on the surface');
  const t = r.map.tiles[Math.floor(r.player.y + .75) * W + Math.floor(r.player.x + .5)]; assert.ok(t && !t.blocked, `on open ground: ${r.player.x}, ${r.player.y}`);
  for (const q of r.map.tiles) { for (const f of FLAT) delete q[f]; Object.assign(q, { kind: 'ash', blocked: false, elev: 0 }); } r.map.objects = []; r.enemies = [];
  r.player.x = 3; r.player.y = 16; r.player.stamina = 1000; r.player.maxStamina = 1000; r.save.maxStamina = 1000; const c2 = { t: c.t + 10 }; run(r, c2, DT);
  const D = dive(r, c2); assert.equal(D.rung, 0, 'the ladder starts again'); const paid = walk(r, c2, 1, 0, (gg) => gg.beastPass.dive.rung >= 1); assert.ok(Math.abs(paid[0].before - paid[0].after + regen - mireStepCost(0)) < 1e-6, 'its first paid tile costs 15');
});

test(`at most ${MIRE_WALK.long.maxUnder} s under in all: standing still and recasting with the Aegis cooldown forced to 0 surfaces her at the cap`, () => {
  const { g, s, c } = world(); const D = dive(g, c), t0 = c.t; let recasts = 0;
  for (let i = 0; i < 30 / DT && mireUnder(g); i++) { if (D.left < 1) { s.magicSkills.cooldowns['spell:aegis'] = 0; assert.equal(cast(g, c), true, g.message); recasts++; } run(g, c, DT); }
  const secs = (c.t - t0) / 1000; assert.ok(!mireUnder(g)); assert.ok(Math.abs(secs - MIRE_WALK.long.maxUnder) <= 2 * DT + 1e-9, `${secs} s`); assert.ok(recasts >= 2, `${recasts} recasts`);
  const drain = (MIRE_WALK.long.maxUnder - L.freeTime) * L.drainPerSec; assert.ok(g.player.stamina > 1000 - drain && g.player.stamina < 1000 - drain / 2, `the time past the free 4 s was paid (${g.player.stamina.toFixed(1)}), no tile`); assert.doesNotMatch(g.message, /no stamina/);
  // moving with plenty of stamina and free recasts: the same cap
  const M = world({ pool: 1e5, at: [2, 16] }); const DM = dive(M.g, M.c), m0 = M.c.t;
  for (let i = 0; i < 30 / DT && mireUnder(M.g); i++) { if (DM.left < 1) { M.s.magicSkills.cooldowns['spell:aegis'] = 0; cast(M.g, M.c); } run(M.g, M.c, DT, (Math.floor(i / 60) % 2) ? -.25 : .25, 0); }
  assert.ok(Math.abs((M.c.t - m0) / 1000 - MIRE_WALK.long.maxUnder) <= 2 * DT + 1e-9);
});

test('bounded: a minute of long dives and recasts allocates no new pools, nothing NaN, the cue pool fixed', () => {
  const { g, c } = world({ pool: 150 }); assert.ok(cast(g, c, 'essence-walk')); const R = beastRun(g), costs = R.costs, wakes = R.wakes, bursts = R.bursts;
  for (let t = 0; t < 60; t += .25) { if (!mireUnder(g)) { g.player.x = 3 + (t % 4); g.save.magicSkills.cooldowns['spell:aegis'] = 0; cast(g, c); } else if (t % 2 < .25) cast(g, c); run(g, c, .25, Math.sin(t) >= 0 ? 1 : -1, Math.cos(t * .7) * .3); }
  assert.equal(R.costs, costs); assert.equal(R.costs.length, MIRE_WALK_VIEW.costs); assert.equal(R.wakes, wakes); assert.equal(R.bursts, bursts);
  assert.ok(Number.isFinite(g.player.x) && Number.isFinite(g.player.y) && Number.isFinite(g.player.stamina) && g.player.stamina >= 0);
});
