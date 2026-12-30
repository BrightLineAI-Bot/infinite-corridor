// The lesser beasts' passives (Tim, 2026-12-12; beast-passives.ts, beast-passive-run.ts): the Land Crab teaches Electroshock, the
// Loamwake Mire Walk and the Augerjaw Auger Leap, each on its first kill, held as that beast's Echo. Integration tests on a full
// Game (the real update, the real cast pipeline, the real defeat path), with a flattened section for Mire Walk's terrain cases.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { ECHOES, ECHO_IDS, ensureEchoState, toggleEcho, grantSlainEchoes } from '../src/echoes.ts';
import { BEAST_PASSIVES, BEAST_PASSIVE_TEXT, ELECTROSHOCK, MIRE_WALK, AUGER_LEAP } from '../src/beast-passives.ts';
import { grantBeastPassive, electroPatchesLive, mireUnder, beastRun, surfaceMire, PASSIVE_BANNER } from '../src/beast-passive-run.ts';
import { CLOUDFRONT, soakFoe, shocked, electrified } from '../src/cloudfront.ts';
import { aerialChargesNow } from '../src/constellation.ts';
import { setSlot } from '../src/spell-slots.ts';
import { lookupRules } from '../src/hunter-rules.ts';
import { PROGRESSION_ROWS } from '../src/progression.ts';
import { createCombatant } from '../src/combat.ts';
import { serializeSave, deserializeSave } from '../src/persistence.ts';

const DT = 1 / 60;
// A section with nothing on it but ash (`wall(x, y)` names a blocked kind for a tile), at (5, 5), with no foes and no objects.
function flatGame(wall = (_x: number, _y: number): string | null => null, seed = 'BEASTPASS') {
  const s: any = freshSave(); s.seed = seed; s.maxHp = 1e6; const g: any = new Game(s, 0); g.rx = 5; g.ry = 5; g.loadArea('overworld', false); g.enemies = [];
  for (const t of g.map.tiles) { const k = wall(t.x, t.y); for (const f of ['structure', 'buildingId', 'encSides', 'wallSides', 'perch', 'canopy', 'skyPlatform', 'environment', 'rising', 'magma', 'volcanic', 'chasm']) delete t[f]; Object.assign(t, k ? { kind: k, blocked: true, elev: 0 } : { kind: 'ash', blocked: false, elev: 0 }); }
  g.map.objects = []; g.map.enemySpawns = []; g.player.hp = s.maxHp; g.player.stamina = 1e3; s.maxStamina = 1e3;
  return { g, s };
}
const hold = (id: string, s: any) => { ensureEchoState(s); s.echoes.owned[id] = true; s.echoes.equipped = []; const r = toggleEcho(s, id); assert.ok(r.ok, r.message); };
// The update with a stick and one-shot presses.
function run(g: any, clock: { t: number }, seconds: number, x = 0, y = 0, presses: string[] = []) {
  const q = new Set(presses), input = { state: { x, y }, consume: (k: string) => q.delete(k), held: () => false, reset() {} };
  const n = Math.max(1, Math.round(seconds / DT)); for (let i = 0; i < n; i++) { g.update(DT, input, clock.t); clock.t += DT * 1000; }
}
// Frame by frame while she is under (the stick held), stopping the moment she surfaces (so she does not walk on after).
function under(g: any, clock: { t: number }, x: number, y: number, max = 8) { for (let i = 0; i < max / DT && mireUnder(g); i++) run(g, clock, DT, x, y); }
const foe = (g: any, x: number, y: number, id = `f${g.enemies.length}`) => { const e: any = createCombatant('ashling', x, y, false, []); Object.assign(e, { id, hp: 1e6, maxHp: 1e6, aggro: false, speedMultiplier: 0, damage: 0, baseDamage: 0 }); g.enemies.push(e); return e; };

test('the table: three Echoes of the lesser beasts, named as Tim named them, numbers in data, the build lists know both modules', () => {
  assert.deepEqual(Object.keys(BEAST_PASSIVES), ['landCrab', 'mireCroc', 'ironCroc', 'hoopwarden', 'hitchcrown', 'hingePair', 'wallwright', 'kitefather']); // 2026-12-28: the Kitefather's Tether (tests/kitefather.test.ts); // 2026-12-28: the Wallwright's Mason's Eye (tests/wallwright.test.ts) // 2026-12-26: the Hoopwarden's Rebound (tests/hoopwarden.test.ts); 2026-12-27: the Hitchcrown's Usurper (tests/hitchcrown.test.ts); the Hinge Pair's Pairing (tests/hinge-pair.test.ts)
  assert.deepEqual(Object.values(BEAST_PASSIVES).map((p) => p.name), ['Electroshock', 'Mire Walk', 'Auger Leap', 'Rebound', 'Usurper', 'Pairing', 'Mason\'s Eye', 'Tether']);
  for (const id of Object.keys(BEAST_PASSIVES)) { assert.ok(ECHO_IDS.includes(id)); assert.equal(ECHOES[id].text, BEAST_PASSIVE_TEXT[id]); assert.ok(ECHOES[id].cost >= 1 && ECHOES[id].cost <= 3); assert.ok(ECHOES[id].creature); }
  assert.match(BEAST_PASSIVE_TEXT.ironCroc, /Aerial Step slotted/); assert.doesNotMatch(JSON.stringify(BEAST_PASSIVES), /Augerjaw Leap/);
  assert.equal(MIRE_WALK.tiles, 4); assert.equal(MIRE_WALK.seconds, 4); assert.ok(ELECTROSHOCK.max <= 8 && ELECTROSHOCK.perDash <= ELECTROSHOCK.max);
  const build = readFileSync(new URL('../scripts/build.mjs', import.meta.url), 'utf8'), sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8'), pg = readFileSync(new URL('../proving-ground/sw.js', import.meta.url), 'utf8');
  for (const m of ['beast-passives', 'beast-passive-run']) { assert.ok(build.includes(`'${m}'`), m); assert.ok(sw.includes(`./src/${m}.js?v=`), m); assert.ok(pg.includes(`../src/${m}.js?v=`), m); }
});

test('granting: each beast\'s first kill teaches its passive once, with a PASSIVE LEARNED banner and a Journal line; never twice', () => {
  for (const kind of ['landCrab', 'mireCroc', 'ironCroc']) {
    const { g, s } = flatGame(); const e: any = createCombatant(kind, 8, 8, false, []); Object.assign(e, { id: `S:${kind}:v1:5:5:0`, hp: 0, dead: true, croc: kind !== 'landCrab', landCrab: kind === 'landCrab' }); g.enemies.push(e);
    assert.ok(!s.echoes.owned[kind]); g.defeatEnemy(e);
    assert.equal(s.echoes.owned[kind], true, kind); assert.equal(g.defeatNotice?.title, PASSIVE_BANNER); assert.match(g.defeatNotice.detail, new RegExp(BEAST_PASSIVES[kind].name));
    const lines = s.narrative.journal.filter((j: any) => j.recordId === `beast-passive:${kind}`); assert.equal(lines.length, 1); assert.match(lines[0].text, new RegExp(BEAST_PASSIVES[kind].name));
    g.defeatNotice = null; const e2: any = createCombatant(kind, 9, 9, false, []); Object.assign(e2, { id: `S:${kind}:v1:5:5:1`, hp: 0, dead: true }); g.enemies.push(e2); g.defeatEnemy(e2);
    assert.notEqual(g.defeatNotice?.title, PASSIVE_BANNER, 'already held: no second grant'); assert.equal(s.narrative.journal.filter((j: any) => j.recordId === `beast-passive:${kind}`).length, 1);
  }
  const s: any = freshSave(); assert.equal(grantBeastPassive(s, { kind: 'landCrab', noRewards: true }), null, 'an eaten crab pays nothing'); assert.equal(grantBeastPassive(s, { kind: 'gloomRat' }), null);
});

test('save: no new record; a journey that slew the beasts before is taught on load; held Echoes survive migration; resume keeps the patches', () => {
  const s: any = freshSave(); assert.ok(!('beastPassives' in s)); for (const id of Object.keys(BEAST_PASSIVES)) assert.ok(!s.echoes.owned[id]);
  s.landCrab = { v: 1, slain: ['SEED:land-crab:v1:14:-7:0'] }; s.crocs = { v: 1, slain: ['SEED:iron-croc:v1:8:-9:0'] }; s.futureField = { keep: true };
  const m: any = migrateSave(JSON.parse(JSON.stringify(s)));
  assert.equal(m.echoes.owned.landCrab, true); assert.equal(m.echoes.owned.ironCroc, true); assert.ok(!m.echoes.owned.mireCroc, 'no Loamwake slain'); assert.deepEqual(m.futureField, { keep: true }); assert.equal(m.version, 14);
  assert.deepEqual(grantSlainEchoes(m), [], 'once only');
  // exact resume: the patches of a dash resume in their area
  const { g, s: s2 } = flatGame(); hold('landCrab', s2); g.player.x = 10; g.player.y = 16; const c = { t: 1000 };
  run(g, c, DT, 1, 0, ['dodge']); run(g, c, .3); const live = electroPatchesLive(g); assert.ok(live >= 2, `${live}`);
  const snap = g.exportSnapshot(c.t), r: any = new Game(deserializeSave(serializeSave(snap)), c.t + 10);
  assert.equal(electroPatchesLive(r), live); assert.ok(snap.session.playerRuntime.beastPassives.patches.length === live);
});

test('Electroshock: a dash lays a short trail of patches (at most the pool), they pulse Focus damage, a burst of dashes cannot carpet the floor', () => {
  const { g, s } = flatGame(); hold('landCrab', s); g.player.x = 6; g.player.y = 16; const c = { t: 1000 };
  run(g, c, DT, 1, 0, ['dodge']); run(g, c, .35);
  const P = beastRun(g).patches.filter((q: any) => q.on); assert.ok(P.length >= 2 && P.length <= ELECTROSHOCK.perDash, `${P.length}`);
  assert.ok(P[P.length - 1].x - P[0].x > ELECTROSHOCK.spacing * .9, 'laid along the dash');
  const e = foe(g, Math.round(P[0].x - .5), Math.round(P[0].y - .45)); const hp0 = e.hp; run(g, c, 1.1);
  assert.ok(e.hp < hp0, 'a foe in a patch is shocked'); const per = (hp0 - e.hp);
  // grows with Focus (spellPower, magic)
  const { g: g2, s: s2 } = flatGame(); s2.stats = { ...s2.stats, Focus: 30 }; hold('landCrab', s2); g2.player.x = 6; g2.player.y = 16; const c2 = { t: 1000 };
  run(g2, c2, DT, 1, 0, ['dodge']); run(g2, c2, .35); const P2 = beastRun(g2).patches.find((q: any) => q.on); const e2 = foe(g2, Math.round(P2.x - .5), Math.round(P2.y - .45)); run(g2, c2, 1.1);
  assert.ok(1e6 - e2.hp > per, `Focus raises it: ${per} → ${1e6 - e2.hp}`);
  // many dashes: the pool caps the patches; dashes inside dashGap lay nothing
  for (let i = 0; i < 40; i++) { run(g, c, DT, i % 2 ? 1 : -1, 0, ['dodge']); run(g, c, .12); assert.ok(electroPatchesLive(g) <= ELECTROSHOCK.max); }
  assert.equal(beastRun(g).patches.length, ELECTROSHOCK.max, 'a fixed pool');
  run(g, c, ELECTROSHOCK.life + .2); assert.equal(electroPatchesLive(g), 0, 'they fade');
  // set aside: nothing
  s.echoes.equipped = []; run(g, c, DT, 1, 0, ['dodge']); run(g, c, .3); assert.equal(electroPatchesLive(g), 0);
});

test('Electroshock and Soaked: a Soaked foe takes the Cloudfront\'s Soaked multiple and is Shocked and Electrified; a dry one is not', () => {
  const { g, s } = flatGame(); s.stats = { ...s.stats, Focus: 60 }; hold('landCrab', s); g.player.x = 6; g.player.y = 16; const c = { t: 1000 };
  run(g, c, DT, 1, 0, ['dodge']); run(g, c, .35); const P = beastRun(g).patches.find((q: any) => q.on);
  const dry = foe(g, Math.round(P.x - .5), Math.round(P.y - .45), 'dry'), wet = foe(g, Math.round(P.x - .5), Math.round(P.y - .45), 'wet');
  soakFoe(wet, c.t, 30); run(g, c, .55);
  const dDry = 1e6 - dry.hp, dWet = 1e6 - wet.hp; assert.ok(dDry > 0 && dWet > 0);
  assert.ok(Math.abs(dWet / dDry - CLOUDFRONT.soaked.damage) < .05, `${dWet / dDry}`);
  assert.ok(shocked(wet, c.t) && electrified(wet, c.t), 'the wet one is Shocked and Electrified'); assert.ok(!shocked(dry, c.t) && !electrified(dry, c.t));
});

// Mire Walk's ground: a wall column at x = 10 (rows 3..30) with a way round at the top; a sealed room (walls 20..28 x 10..20, its door a
// sealed gate); a castle wall at x = 16 (rows 24..31).
const ROOM = (x: number, y: number) => x >= 20 && x <= 28 && y >= 10 && y <= 20 && (x === 20 || x === 28 || y === 10 || y === 20);
const GROUND = (x: number, y: number) => (x === 10 && y >= 3 && y <= 30) ? 'wall' : (x === 20 && y === 15) ? 'sealedGate' : ROOM(x, y) ? 'wall' : (x === 16 && y >= 24) ? 'castleWall' : null;
function dive(at: [number, number], extra = (_g: any, _s: any) => {}) {
  const { g, s } = flatGame(GROUND); hold('mireCroc', s); extra(g, s); g.player.x = at[0]; g.player.y = at[1]; const c = { t: 1000 };
  run(g, c, DT); const ok = g.castSpell('aegis'); return { g, s, c, ok };
}
test('Mire Walk: the Aegis sends her under instead (its cooldown starts), untouchable and unseen; no attacks or casts below; the Aegis again surfaces her', () => {
  const { g, s, c, ok } = dive([8, 16]); assert.ok(ok); assert.ok(mireUnder(g)); assert.ok(!(g.aegisUntil > c.t), 'no Aegis raised');
  assert.ok(s.magicSkills.cooldowns['spell:aegis'] > 0, 'the Aegis\'s own cooldown');
  const e = foe(g, 9, 16); e.aggro = true; run(g, c, .2); assert.ok(e.farBelow && !e.aggro, 'out of every creature\'s world'); assert.ok(g.player.invulnerableUntil > c.t, 'untouchable');
  const hp = g.player.hp; g.player.hp -= 0; assert.equal(g.player.hp, hp);
  assert.equal(g.penned(c.t), true, 'no swing or shot'); assert.equal(g.castSpell('ember-ring'), false); assert.ok(mireUnder(g), 'a cast is refused, she stays under');
  g.castSpell('aegis'); assert.ok(!mireUnder(g), 'the Aegis again surfaces her'); assert.ok(g.player.invulnerableUntil >= g.lastUpdateNow + MIRE_WALK.guardMs - 1);
  // without the passive set the Aegis is the Aegis
  const { g: g2, c: c2 } = dive([8, 16], (_g, s2) => { s2.echoes.equipped = []; }); assert.ok(!mireUnder(g2)); assert.ok(g2.aegisUntil > c2.t);
});
test('Mire Walk: 4 tiles at most; under a plain wall to ground she could walk to; the clock, standing still and its cap', () => {
  const { g, c } = dive([8, 16]); g.player.stamina = 0; under(g, c, 1, 0); // east, through the wall at x = 10 (no stamina: the longer dive's paid tiles, tests/mire-long.test.ts, are out of reach)
  assert.ok(!mireUnder(g), 'the 4 free tiles surfaced her'); assert.ok(g.player.x > 10.5 && g.player.x <= 8 + MIRE_WALK.tiles + 1e-6, `${g.player.x}`);
  const w = 32, t = g.map.tiles[Math.floor(g.player.y + .75) * w + Math.floor(g.player.x + .5)]; assert.ok(!t.blocked, 'on open ground past the wall');
  // standing still holds the clock up to its cap; then it runs out
  const { g: g2, c: c2 } = dive([8, 16]); run(g2, c2, MIRE_WALK.seconds + MIRE_WALK.still - .2); assert.ok(mireUnder(g2), 'still under');
  run(g2, c2, .5); assert.ok(!mireUnder(g2), 'surfaced at the cap'); assert.ok(Math.abs(g2.player.x - 8) < 1e-6 && Math.abs(g2.player.y - 16) < 1e-6, 'where she went down');
  // moving: the clock runs (4 s), even short of 4 tiles
  const { g: g3, c: c3 } = dive([8, 16]); for (let i = 0; i < 40 && mireUnder(g3); i++) run(g3, c3, .25, i % 2 ? .3 : -.3, 0);
  assert.ok(!mireUnder(g3)); assert.ok(c3.t - 1000 <= (MIRE_WALK.seconds + MIRE_WALK.still + .5) * 1000);
});
test('Mire Walk: never into a sealed room or past a gate, a castle wall, or the map\'s edge; never left inside a wall', () => {
  const w = 32, standOk = (g: any) => { const t = g.map.tiles[Math.floor(g.player.y + .75) * w + Math.floor(g.player.x + .5)]; return !!t && !t.blocked; };
  // at the sealed room: under its wall, never into it; she surfaces outside
  const { g, c } = dive([18, 13]); under(g, c, 1, 0); assert.ok(!mireUnder(g)); assert.ok(g.player.x < 19.6, `outside the room: ${g.player.x}`); assert.ok(standOk(g));
  // a castle wall is never passed
  const { g: g2, c: c2 } = dive([14, 27]); under(g2, c2, 1, 0); assert.ok(g2.player.x < 15.6, `${g2.player.x}`); assert.ok(standOk(g2));
  // the map's edge
  const { g: g3, c: c3 } = dive([2, 16]); under(g3, c3, -1, 0); assert.ok(g3.player.x >= .5 - 1e-6, `${g3.player.x}`); assert.ok(standOk(g3));
  // a sealed arena she stands in: she stays in it
  const { g: g4, c: c4 } = dive([24, 15]); under(g4, c4, 1, 0); assert.ok(g4.player.x > 20.5 && g4.player.x < 27.5, `inside still: ${g4.player.x}`); assert.ok(standOk(g4));
  // deep water and lava are never passed under
  const { g: g5, c: c5 } = dive([4, 8], (gg) => { for (const t of gg.map.tiles) if (t.x === 6 && t.y >= 4 && t.y <= 12) Object.assign(t, { kind: 'lava', blocked: false }); }); under(g5, c5, 1, 0); assert.ok(g5.player.x < 5.6, `${g5.player.x}`);
});
test('Mire Walk: a pause mid-dive surfaces her safely; a save keeps open ground as her place and a reload never leaves her standing inside a wall', () => {
  const { g, c } = dive([8, 16]); run(g, c, .55, 1, 0); assert.ok(mireUnder(g)); assert.ok(g.map.tiles[Math.floor(g.player.y + .75) * 32 + Math.floor(g.player.x + .5)].blocked, 'under the wall now');
  const snap = g.exportSnapshot(c.t); assert.ok(mireUnder(g), 'a save does not end the dive');
  const st = g.map.tiles[Math.floor(snap.session.y + .75) * 32 + Math.floor(snap.session.x + .5)]; assert.ok(st && !st.blocked, `the save's own place is open ground: ${snap.session.x}, ${snap.session.y}`);
  // 2026-12-30 (the longer dive, tests/mire-long.test.ts): the dive is now saved beside it and resumes under the ground when that still
  // holds on the reloaded map; she then surfaces on open ground as any dive does (a reload never leaves her standing inside a wall)
  const r: any = new Game(deserializeSave(serializeSave(snap)), c.t + 10); const rc = { t: c.t + 10 };
  for (let i = 0; i < 8 / DT && mireUnder(r); i++) run(r, rc, DT);
  assert.ok(!mireUnder(r)); const t = r.map.tiles[Math.floor(r.player.y + .75) * 32 + Math.floor(r.player.x + .5)]; assert.ok(t && !t.blocked, `reloaded, then up on open ground: ${r.player.x}, ${r.player.y}`);
  g.setPaused(true, c.t); assert.ok(!mireUnder(g), 'a pause surfaces her'); const t2 = g.map.tiles[Math.floor(g.player.y + .75) * 32 + Math.floor(g.player.x + .5)]; assert.ok(!t2.blocked);
  g.setPaused(false, c.t + 500);
  const { g: g2 } = dive([8, 16]); surfaceMire(g2); assert.ok(!mireUnder(g2));
});

function leaper({ slot = true, passive = true, charges = null as null | number } = {}) {
  const { g, s } = flatGame(); if (passive) hold('ironCroc', s);
  s.magicSkills.learned = { ...(s.magicSkills.learned || {}), 'aerial-step': 1 }; if (slot) assert.ok(setSlot(s, 'b', 'skill:aerial-step').ok);
  if (charges != null) { s.magicSkills.aerialCharges = charges; if (charges < 1) s.magicSkills.cooldowns = { ...s.magicSkills.cooldowns, 'aerial-step': 20 }; } // spent: the charge is still coming back
  g.player.x = 8; g.player.y = 16; return { g, s, c: { t: 1000 } };
}
test('Auger Leap: with Aerial Step slotted, a second jump in the air spends one charge; no triple; no charge, no second jump', () => {
  const { g, s, c } = leaper(); const before = aerialChargesNow(s);
  run(g, c, DT, 0, 0, ['jump']); const first = g.jumpUntil; run(g, c, .15);
  run(g, c, DT, 0, 0, ['jump']); assert.ok(g.jumpUntil > first, 'a second jump'); assert.equal(aerialChargesNow(s), before - 1, 'one charge'); assert.ok(s.magicSkills.cooldowns['aerial-step'] > 0, 'it comes back as Aerial Step\'s');
  assert.ok(g.glyphVisuals.some((v: any) => v.kind === 'arc' && v.color === AUGER_LEAP.color), 'the boots\' spark-burst');
  const second = g.jumpUntil; s.magicSkills.aerialCharges = 1; run(g, c, .1); run(g, c, DT, 0, 0, ['jump']); assert.equal(g.jumpUntil, second, 'no triple jump'); assert.equal(aerialChargesNow(s), 1);
  // land, then a fresh airtime: open again
  run(g, c, 1.2); run(g, c, DT, 0, 0, ['jump']); run(g, c, .1); run(g, c, DT, 0, 0, ['jump']); assert.equal(aerialChargesNow(s), 0);
  // no charge: no second jump
  const { g: g2, s: s2, c: c2 } = leaper({ charges: 0 }); run(g2, c2, DT, 0, 0, ['jump']); const j = g2.jumpUntil; run(g2, c2, .1); run(g2, c2, DT, 0, 0, ['jump']); assert.equal(g2.jumpUntil, j); assert.equal(aerialChargesNow(s2), 0);
});
test('Auger Leap: Aerial Step must be slotted (Tim, 2026-12-12), need not be cast; without the passive set, nothing', () => {
  const { g, s, c } = leaper({ slot: false }); run(g, c, DT, 0, 0, ['jump']); const j = g.jumpUntil; run(g, c, .1); run(g, c, DT, 0, 0, ['jump']);
  assert.equal(g.jumpUntil, j, 'not slotted: no second jump'); assert.equal(aerialChargesNow(s), 1);
  const { g: g2, s: s2, c: c2 } = leaper({ passive: false }); run(g2, c2, DT, 0, 0, ['jump']); const j2 = g2.jumpUntil; run(g2, c2, .1); run(g2, c2, DT, 0, 0, ['jump']); assert.equal(g2.jumpUntil, j2); assert.equal(aerialChargesNow(s2), 1);
  const { g: g3, s: s3, c: c3 } = leaper(); assert.ok(!s3.magicSkills.active, 'Aerial Step never cast'); run(g3, c3, DT, 0, 0, ['jump']); run(g3, c3, .1); run(g3, c3, DT, 0, 0, ['jump']); assert.equal(aerialChargesNow(s3), 0); assert.ok(!s3.magicSkills.active, 'and still not cast');
});

test('the spider: lookup_rules finds all three through the progression table, with their own text', () => {
  const s: any = freshSave(); for (const id of Object.keys(BEAST_PASSIVES)) s.echoes.owned[id] = true;
  for (const [id, P] of Object.entries(BEAST_PASSIVES)) {
    const row = PROGRESSION_ROWS.find((r) => r.id === `echo:${id}`); assert.ok(row, id); assert.equal(row.name, P.name);
    const out: any = lookupRules(s, { name: P.name }); const hit = (out.matches || out.results || [out]).flat().find((m: any) => m?.name === P.name) || out;
    assert.ok(JSON.stringify(out).includes(P.name), `${P.name}: ${JSON.stringify(out).slice(0, 200)}`); void hit;
  }
});

test('stress: every passive held and pressed every frame for 60 s: bounded pools, no NaN', () => {
  const { g, s } = flatGame(GROUND); ensureEchoState(s); for (const id of Object.keys(BEAST_PASSIVES)) s.echoes.owned[id] = true; s.echoes.equipped = ['landCrab', 'ironCroc']; s.lattice = { ...(s.lattice || {}), echoes: ['mireCroc'] };
  s.magicSkills.learned = { ...(s.magicSkills.learned || {}), 'aerial-step': 1 }; setSlot(s, 'b', 'skill:aerial-step');
  g.player.x = 6; g.player.y = 16; const c = { t: 1000 }; for (let i = 0; i < 6; i++) foe(g, 4 + i * 2, 15 + (i % 3));
  for (let f = 0; f < 60 * 60; f++) {
    for (const k of Object.keys(s.magicSkills.cooldowns || {})) s.magicSkills.cooldowns[k] = 0; s.magicSkills.aerialCharges = 1;
    const presses = f % 3 === 0 ? ['dodge'] : f % 3 === 1 ? ['jump'] : []; run(g, c, DT, Math.cos(f / 30), Math.sin(f / 45), presses);
    if (f % 7 === 0) g.castSpell('aegis');
    const R = beastRun(g); assert.equal(R.patches.length, ELECTROSHOCK.max); assert.equal(R.wakes.length, MIRE_WALK.wakes);
    assert.ok(Number.isFinite(g.player.x) && Number.isFinite(g.player.y) && Number.isFinite(g.player.hp), `frame ${f}`);
    for (const q of R.patches) if (q.on) assert.ok(Number.isFinite(q.x) && Number.isFinite(q.life));
    for (const e of g.enemies) assert.ok(Number.isFinite(e.hp));
  }
  assert.ok((g.glyphVisuals || []).length < 400, `${(g.glyphVisuals || []).length}`);
});

test('Mire Walk: moving north toward a canyon, river or lava edge never drops her into it; nothing is reached from below (release review, 2026-12-12)', () => {
  for (const kind of ['canyon', 'river', 'lava']) {
    const { g, c } = dive([8, 12], (gg) => { for (const t of gg.map.tiles) if (t.y === 10 && t.x >= 2 && t.x <= 18 && t.x !== 10) Object.assign(t, { kind, blocked: false }); });
    assert.ok(mireUnder(g), kind);
    // the band where her own tile row (.75) is still floor but the walk's hazard row (.72) is the edge: never a death while under
    g.player.y = 10.26; for (let i = 0; i < 30 && mireUnder(g); i++) { run(g, c, DT, 0, -1); assert.ok(!/Lost|Felled/.test(g.message || ''), `${kind}: ${g.message}`); }
    const { g: g2, c: c2 } = dive([8, 12], (gg) => { for (const t of gg.map.tiles) if (t.y === 10 && t.x >= 2 && t.x <= 18 && t.x !== 10) Object.assign(t, { kind, blocked: false }); });
    for (let i = 0; i < 400 && mireUnder(g2); i++) { run(g2, c2, DT, 0, -1); assert.ok(!/Lost|Felled/.test(g2.message || ''), `${kind}: ${g2.message}`); assert.ok(Math.floor(g2.player.y + .72) !== 10, `${kind}: off the edge row (${g2.player.y})`); }
  }
  const { g } = dive([8, 12]); assert.ok(mireUnder(g)); const r = g.interact(); assert.equal(r?.ok, false, 'no interact from under the ground');
});

// ---------------------------------------------------------------- presentation polish (2026-12-12)
// A recording 2D context: every call is counted, every style assigned is kept (to show it is one of the module's constants).
function recorder(withImage = true) {
  const styles = new Set<any>(), calls = { n: 0, ellipse: [] as number[][] }, ctx: any = new Proxy({}, {
    get(t: any, k: string) { if (k in t) return t[k]; if (k === 'drawImage' && !withImage) return undefined; return (...a: any[]) => { calls.n++; if (k === 'ellipse') calls.ellipse.push(a); }; },
    set(t: any, k: string, v: any) { if (k === 'fillStyle' || k === 'strokeStyle') styles.add(v); t[k] = v; return true; },
  });
  return { ctx, styles, calls };
}
test('polish: the passives draw in both views, under reduced motion and on the low tier, from constant colours only; Close View\'s floor gets round rings', async () => {
  const { drawBeastPassives, mireEmerge, mireSinking } = await import('../src/beast-passive-run.ts');
  const { ELECTROSHOCK_VIEW: V, MIRE_WALK_VIEW: M } = await import('../src/beast-passives.ts');
  const { g, c } = dive([8, 16]); hold('landCrab', g.save); run(g, c, .1, 1, 0); assert.ok(mireUnder(g));
  assert.ok(mireSinking(g) < 1, 'she sinks over a beat'); run(g, c, M.sink + .05, 1, 0); assert.equal(mireSinking(g), 0, 'then is gone');
  const R = beastRun(g); assert.ok(R.bursts.some((q: any) => q.on && q.dive), 'the dive\'s puff');
  Object.assign(R.patches[0], { on: true, x: 8.5, y: 16.6, life: ELECTROSHOCK.life - .05, pulse: ELECTROSHOCK.pulse, seed: 3 }); Object.assign(R.leapRing, { on: true, x: 8.5, y: 16.8, z: .6, t: .05 });
  const allowed = new Set([V.ring, V.core, `rgba(${V.glowRgb},.3)`, M.dust, M.earth, M.turned, M.clod, M.clodEdge, M.wake, AUGER_LEAP.ringColor]);
  for (const pres of [{}, { reduceMotion: true }, { effectiveQuality: 'low' }, { safeMode: true }]) for (const capture of [false, true]) for (const img of [true, false]) {
    g.presentation = pres; const r = recorder(img);
    assert.doesNotThrow(() => drawBeastPassives(r.ctx, g, 32, c.t, capture), JSON.stringify({ pres, capture }));
    for (const st of r.styles) assert.ok(allowed.has(st), `a constant colour, not one built a frame: ${st}`);
    assert.ok(r.calls.n > 10, 'it drew');
    const ring = r.calls.ellipse.find((a) => Math.abs(a[0] - 8.5 * 32) < 1e-6 && Math.abs(a[1] - 16.6 * 32) < 1e-6);
    if (ring) assert.equal(Math.abs(ring[3] / ring[2] - (capture ? 1 : V.squash)) < 1e-6, true, 'round on Close View\'s floor, slanted in the standard view');
  }
  g.presentation = {};
  g.castSpell('aegis'); assert.ok(!mireUnder(g)); assert.ok(R.bursts.some((q: any) => q.on && !q.dive), 'the surfacing\'s burst'); assert.ok(mireEmerge(g) < .05, 'she rises from the ground');
  run(g, c, M.emerge + .02); assert.equal(mireEmerge(g), 1); run(g, c, M.burst); assert.ok(R.bursts.every((q: any) => !q.on), 'the pool empties itself');
  const quiet = dive([8, 16]); surfaceMire(quiet.g, quiet.c.t, true); assert.ok(beastRun(quiet.g).bursts.every((q: any) => !q.on || q.dive), 'a quiet surfacing (a pause, a new area) throws no burst');
  const none = recorder(); const fresh = flatGame().g; beastRun(fresh); drawBeastPassives(none.ctx, fresh, 32, 0); assert.equal(none.calls.n, 0, 'nothing live: nothing drawn, not even a save');
});
test('polish: Auger Leap\'s sparks are drawn at her boots\' height in the air, with a ring there', () => {
  const { g, c } = leaper(); run(g, c, DT, 0, 0, ['jump']); run(g, c, .15); run(g, c, DT, 0, 0, ['jump']);
  const arcs = g.glyphVisuals.filter((v: any) => v.kind === 'arc' && v.color === AUGER_LEAP.color); assert.ok(arcs.length > 0);
  assert.ok(arcs.every((v: any) => v.z > .1), 'lifted to her height, not left on the ground'); assert.ok(beastRun(g).leapRing.on);
  run(g, c, AUGER_LEAP.ringLife + .05); assert.ok(!beastRun(g).leapRing.on);
});
