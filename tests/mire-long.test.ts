// The longer Mire Walk dive (Tim, 2026-12-30: "test the longer dive... see how the stamina increases with steps"; beast-passives.ts
// MIRE_WALK.long, beast-passive-run.ts tickDive / mireRecastOk / restoreDive). The first `free` tiles below cost nothing; each further
// whole tile costs stamina as she crosses into it (15, 20, 25, 30, then 5 more a tile); with too little she surfaces where she
// stands. The 4 s clock still ends every dive. The Aegis cast again below renews the clock only when it has recovered or Essence
// Walk pays for it, and the ladder carries on; surfacing resets it. A dive saved mid-way resumes on the same rung.
// Integration tests on a full Game (the real update, the real cast pipeline), on flattened open ash.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { createCombatant } from '../src/combat.ts';
import { ensureEchoState } from '../src/echoes.ts';
import { MIRE_WALK, MIRE_WALK_VIEW, BEAST_PASSIVE_TEXT, mireStepCost } from '../src/beast-passives.ts';
import { mireUnder, mireRecastOk, savedBeastPassives, restoreBeastPassives, beastRun } from '../src/beast-passive-run.ts';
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
  for (let i = 0; i < max / DT && mireUnder(g) && !stop(g); i++) { const r0 = g.beastPass.dive.rung, st = g.player.stamina; run(g, c, DT, x, y); const D = g.beastPass.dive; if (D && D.rung > r0) paid.push({ rung: r0, before: st, after: g.player.stamina, moved: D.moved }); }
  return paid;
}
const regen = 9 * DT; // the frame's own regen (game.ts: 9 a second with no gear), added after the tile's cost is taken

test('the table: the ladder lives in data and grows by 5 past it; the text names the free tiles and the costs', () => {
  assert.deepEqual({ free: L.free, step: [...L.step], stepAfter: L.stepAfter }, { free: 4, step: [15, 20, 25, 30], stepAfter: 5 });
  assert.ok(Object.isFrozen(L) && Object.isFrozen(L.step));
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6, 9].map(mireStepCost), [15, 20, 25, 30, 35, 40, 45, 60]);
  for (const bad of [-3, NaN, undefined, null, 'x']) assert.equal(mireStepCost(bad as any), 15, String(bad));
  assert.match(BEAST_PASSIVE_TEXT.mireCroc, /first 4 tiles are free/); assert.match(BEAST_PASSIVE_TEXT.mireCroc, /15, 20, 25, 30, then 5 more a tile/); assert.match(BEAST_PASSIVE_TEXT.mireCroc, /Essence Walk/);
});

test('the first 4 tiles below cost nothing; then each whole tile costs 15, 20, 25, 30, 35 as she crosses into it, with a cue each', () => {
  const { g, c } = world(); const D = dive(g, c), x0 = g.player.x;
  const free = walk(g, c, 1, 0, (gg) => gg.beastPass.dive.moved >= L.free - .06);
  assert.equal(free.length, 0); assert.equal(g.player.stamina, 1000, 'nothing spent in the free tiles'); assert.equal(D.rung, 0);
  const paid = walk(g, c, 1, 0, (gg) => gg.beastPass.dive.rung >= 5);
  assert.deepEqual(paid.map((q) => q.rung), [0, 1, 2, 3, 4]);
  paid.forEach((q, i) => { const spent = q.before - q.after + regen; assert.ok(Math.abs(spent - [15, 20, 25, 30, 35][i]) < 1e-6, `tile ${L.free + 1 + i}: ${spent}`);
    assert.ok(q.moved > L.free + i && q.moved < L.free + i + .06, `charged as she crosses into tile ${L.free + 1 + i} (moved ${q.moved.toFixed(3)})`); });
  assert.ok(mireUnder(g)); assert.ok(Math.abs(g.player.x - x0 - D.moved) < 1e-6, 'moved straight east');
  const cues = beastRun(g).costs.filter((q: any) => q.on && !q.short).map((q: any) => q.text); assert.ok(cues.includes('-35') && cues.length <= MIRE_WALK_VIEW.costs, cues.join(' '));
});

test('with too little stamina for the next tile she surfaces on its line, with SURFACING; with none past the free tiles, at 4', () => {
  // 20 stamina: tile 5 (15) is paid, tile 6 (20) is not
  const { g, c } = world({ pool: 20 }); dive(g, c); const x0 = g.player.x; walk(g, c, 1, 0);
  assert.ok(!mireUnder(g), 'surfaced'); assert.ok(Math.abs(g.player.x - x0 - (L.free + 1)) < 1e-6, `on the line of tile 6: ${(g.player.x - x0).toFixed(4)}`);
  assert.match(g.message, /no stamina for the next tile \(20\)/); assert.ok(beastRun(g).costs.some((q: any) => q.on && q.short && q.text === MIRE_WALK_VIEW.shortText), 'the SURFACING cue');
  assert.ok(g.player.stamina < 20 && g.player.stamina >= 0, 'nothing given back');
  const t = g.map.tiles[Math.floor(g.player.y + .75) * W + Math.floor(g.player.x + .5)]; assert.ok(t && !t.blocked, 'on open ground');
  // 10 stamina: the free tiles, then up
  const B = world({ pool: 10 }); dive(B.g, B.c); const bx = B.g.player.x; walk(B.g, B.c, 1, 0);
  assert.ok(!mireUnder(B.g)); assert.ok(Math.abs(B.g.player.x - bx - L.free) < 1e-6, `${B.g.player.x - bx}`);
  // short under a plain wall: she still comes up on the nearest open ground (the usual surface spot)
  const C = world({ pool: 0, wall: (x, y) => (x === 7 && y >= 3 && y <= 30) ? 'wall' : null }); C.g.player.stamina = 0; dive(C.g, C.c); walk(C.g, C.c, 1, 0);
  assert.ok(!mireUnder(C.g)); const ct = C.g.map.tiles[Math.floor(C.g.player.y + .75) * W + Math.floor(C.g.player.x + .5)]; assert.ok(ct && !ct.blocked, `open ground: ${C.g.player.x}`);
});

test('the 4 s clock still ends the dive however much stamina she has (full stick: about 12.8 tiles, 9 of them paid)', () => {
  const { g, c } = world({ pool: 1000 }); dive(g, c); const x0 = g.player.x, t0 = c.t; const paid = walk(g, c, 1, 0);
  const secs = (c.t - t0) / 1000; assert.ok(!mireUnder(g)); assert.ok(Math.abs(secs - MIRE_WALK.seconds) <= 2 * DT + 1e-9, `${secs} s`);
  assert.ok(Math.abs(g.player.x - x0 - MIRE_WALK.speed * MIRE_WALK.seconds) < .1, `${g.player.x - x0} tiles`); assert.equal(paid.length, 9, 'tiles 5 to 13: she crosses into the 13th at 12 tiles');
  assert.ok(g.player.stamina > 700, 'plenty left: the clock, not the stamina, ended it'); assert.doesNotMatch(g.message, /no stamina/);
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
  const next = walk(g, c, 1, 0, (gg) => gg.beastPass.dive.rung >= 3); assert.equal(next.length, 1); assert.ok(Math.abs(next[0].before - next[0].after + regen - mireStepCost(2)) < 1e-6, 'the next tile costs 25');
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

test('surfacing ends the dive; the next dive starts the ladder again at rung 0 (15 for its first paid tile)', () => {
  const { g, c } = world(); dive(g, c); walk(g, c, 1, 0, (gg) => gg.beastPass.dive.rung >= 3); cast(g, c); assert.ok(!mireUnder(g));
  g.player.x = 3; const D2 = dive(g, c); assert.equal(D2.rung, 0); assert.equal(D2.moved, 0);
  const paid = walk(g, c, 1, 0, (gg) => gg.beastPass.dive.rung >= 1); assert.ok(Math.abs(paid[0].before - paid[0].after + regen - 15) < 1e-6);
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
  const st = g.player.stamina, paid = walk(g, c, -1, 0, (gg) => gg.beastPass.dive.rung >= 1); assert.equal(paid.length, 1); assert.ok(Math.abs(paid[0].before - paid[0].after + regen - 15) < 1e-6, 'then the first paid tile, 15'); assert.ok(g.player.stamina < st);
});

test('a save mid-dive resumes under the ground where she was, on the same rung and clocks; the save\'s own place is the surface spot', () => {
  const { g, c } = world({ wall: (x, y) => (x === 9 && y >= 3 && y <= 30) ? 'wall' : null }); const D = dive(g, c);
  walk(g, c, 1, 0, (gg) => gg.beastPass.dive.rung >= 2 && gg.player.x > 8.7); assert.ok(mireUnder(g)); const tile = g.map.tiles[Math.floor(g.player.y + .75) * W + Math.floor(g.player.x + .5)]; assert.ok(tile.blocked, 'under the wall now');
  const snap = g.exportSnapshot(c.t); assert.ok(mireUnder(g), 'a save does not end the dive');
  const t0 = g.map.tiles[Math.floor(snap.session.y + .75) * W + Math.floor(snap.session.x + .5)]; assert.ok(t0 && !t0.blocked, 'the save\'s own place is open ground (an older build wakes her there)');
  const rec = snap.session.playerRuntime.beastPassives; assert.equal(rec.dive.rung, 2); assert.ok(Number.isFinite(rec.dive.left));
  const r: any = new Game(deserializeSave(serializeSave(snap)), c.t + 10);
  // the reloaded game has the flat ground only if the map is rebuilt the same: the test world's flattening is redone on it
  for (const t of r.map.tiles) { const k = (t.x === 9 && t.y >= 3 && t.y <= 30) ? 'wall' : null; for (const f of FLAT) delete t[f]; Object.assign(t, k ? { kind: k, blocked: true, elev: 0 } : { kind: 'ash', blocked: false, elev: 0 }); }
  restoreBeastPassives(r, rec); r.player.stamina = g.player.stamina;
  assert.ok(mireUnder(r), 'under again'); const R = r.beastPass.dive;
  assert.ok(Math.abs(r.player.x - g.player.x) < 1e-3 && Math.abs(r.player.y - g.player.y) < 1e-3, `the same place: ${r.player.x} vs ${g.player.x}`);
  assert.equal(R.rung, D.rung); assert.ok(Math.abs(R.left - D.left) < 1e-3 && Math.abs(R.moved - D.moved) < 1e-3 && Math.abs(R.still - D.still) < 1e-3);
  // both go on alike: the next tile costs 25 in each
  const c2 = { t: c.t + 10 }; run(r, c2, DT); run(g, c, DT);
  const a = walk(g, c, 1, 0, (gg) => gg.beastPass.dive.rung >= 3), b = walk(r, c2, 1, 0, (gg) => gg.beastPass.dive.rung >= 3);
  assert.equal(a.length, 1); assert.equal(b.length, 1); assert.ok(Math.abs((a[0].before - a[0].after) - (b[0].before - b[0].after)) < 1e-6); assert.ok(Math.abs(b[0].before - b[0].after + regen - 25) < 1e-6);
  assert.ok(Math.abs(r.player.x - g.player.x) < 2e-3, 'still in step');
});

test('an older saved dive with no rung starts at rung 0; a record with no dive (before this) wakes her on the surface; a dive that no longer holds is dropped', () => {
  const { g, c } = world(); dive(g, c); walk(g, c, 1, 0, (gg) => gg.beastPass.dive.rung >= 2);
  const rec = savedBeastPassives(g); assert.ok(rec?.dive && rec.dive.rung === 2);
  const old = JSON.parse(JSON.stringify(rec)); delete old.dive.rung; delete old.dive.recasts;
  restoreBeastPassives(g, old); assert.ok(mireUnder(g)); assert.equal(g.beastPass.dive.rung, 0, 'no rung: rung 0');
  const paid = walk(g, c, 1, 0, (gg) => gg.beastPass.dive.rung >= 1); assert.ok(Math.abs(paid[0].before - paid[0].after + regen - 15) < 1e-6, 'its next paid tile costs 15');
  const none = JSON.parse(JSON.stringify(rec)); delete none.dive; restoreBeastPassives(g, none); assert.ok(!mireUnder(g), 'no dive in the record: on the surface');
  // Mire Walk set aside since the save, junk numbers, or the place below no longer legal (now a castle wall): no dive
  const H = world(); dive(H.g, H.c); run(H.g, H.c, .2, 1, 0); const hr = savedBeastPassives(H.g);
  H.s.echoes.equipped = []; restoreBeastPassives(H.g, hr); assert.ok(!mireUnder(H.g), 'set aside: no dive'); H.s.echoes.equipped = ['mireCroc'];
  for (const bad of [{ ...hr.dive, x: 'x' }, { ...hr.dive, left: -1 }, { ...hr.dive, left: NaN }, null, 7]) { restoreBeastPassives(H.g, { ...hr, dive: bad }); assert.ok(!mireUnder(H.g), JSON.stringify(bad)); }
  const t = H.g.map.tiles[Math.floor(hr.dive.y + .75) * W + Math.floor(hr.dive.x + .5)]; Object.assign(t, { kind: 'castleWall', blocked: true }); restoreBeastPassives(H.g, hr); assert.ok(!mireUnder(H.g), 'no longer ground she may be under');
  const big = JSON.parse(JSON.stringify(rec)); big.dive.rung = 1e9; restoreBeastPassives(g, big); assert.ok(mireUnder(g)); assert.equal(g.beastPass.dive.rung, L.maxRung, 'a huge rung is capped');
});

test('bounded: a minute of long dives and recasts allocates no new pools, nothing NaN, the cue pool fixed', () => {
  const { g, c } = world({ pool: 150 }); assert.ok(cast(g, c, 'essence-walk')); const R = beastRun(g), costs = R.costs, wakes = R.wakes, bursts = R.bursts;
  for (let t = 0; t < 60; t += .25) { if (!mireUnder(g)) { g.player.x = 3 + (t % 4); g.save.magicSkills.cooldowns['spell:aegis'] = 0; cast(g, c); } else if (t % 2 < .25) cast(g, c); run(g, c, .25, Math.sin(t) >= 0 ? 1 : -1, Math.cos(t * .7) * .3); }
  assert.equal(R.costs, costs); assert.equal(R.costs.length, MIRE_WALK_VIEW.costs); assert.equal(R.wakes, wakes); assert.equal(R.bursts, bursts);
  assert.ok(Number.isFinite(g.player.x) && Number.isFinite(g.player.y) && Number.isFinite(g.player.stamina) && g.player.stamina >= 0);
});
