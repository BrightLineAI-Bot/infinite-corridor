// The traversal-feel pass, round 2: chaining (Tim, 2026-12-24: "sling together moves... do cool tricks... traversal is an integral
// part of the game"; no stamina for chaining, no new HUD). game.ts CHAIN: one table for every verb started out of another (allowed or
// refused; the carried speed kept, decayed or reset); game.ts AIR: one air budget for wall holds, Aerial Step casts and the Auger
// Leap, refreshed by real ground or a deck, shown as pips on the Jump button; exact resume and pause of the carried speed and budget.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game, CHAIN, CHAIN_VERBS, chainRule, AIR, airCap, jumpAir, actionReadiness, MOVE_FEEL, GAME_NESTED_CLOCKS, AERIAL, FALL } from '../src/game.ts';
import { WALL_CLING } from '../src/echoes.ts';
import { APERTURE_SKILLS, APERTURE_BANDS } from '../src/items.ts';
import { ALT_UNLOCK_TIER, learnRank, BRANCHES, riftStep } from '../src/constellation.ts';
import { setSlot } from '../src/spell-slots.ts';
import { AUGER_SAY } from '../src/beast-passive-run.ts';
import { mainSource } from './main-source.ts';

const DT = 1000 / 60, WALK = 2.4;
function inp(x = 0, y = 0, press: string[] = [], held: string[] = []) { const once = new Set(press); return { state: { x, y }, consume: (k: string) => once.has(k) ? (once.delete(k), true) : false, held: (k: string) => held.includes(k) }; }
// A flat open plain (overworld), with the kit asked for. `build(tile)` reshapes the land.
function plain(build: (t: any) => void = () => {}, { grip = false, aerial = false, auger = false, rift = false, close = false } = {}) {
  const s: any = freshSave(); s.seed = 'CHAIN'; s.maxHp = 100; s.closeView = s.overworldCloseView = close; s.perception.aperture = Math.max(3255, APERTURE_BANDS[ALT_UNLOCK_TIER].threshold);
  const eq: string[] = []; if (grip) { s.echoes.owned.wildStego = true; eq.push('wildStego'); } if (auger) { s.echoes.owned.ironCroc = true; eq.push('ironCroc'); } s.echoes.equipped = eq;
  if (aerial || auger) { s.magicSkills.learned = { ...(s.magicSkills.learned || {}), 'aerial-step': 1 }; assert.ok(setSlot(s, 'b', 'skill:aerial-step').ok); }
  if (rift) for (let i = 0; i < APERTURE_SKILLS[BRANCHES.rift.active].maxRank; i++) learnRank(s, 'rift');
  Object.assign(s.session, { area: 'overworld', rx: 5, ry: 5, x: 16, y: 16 });
  const g: any = new Game(s, 0); g.enemies = []; g.map.objects = []; g.map.enemySpawns = []; g.map.landscape = { version: 1, biome: 'plains', name: null };
  for (const t of g.map.tiles) { for (const k of ['structure', 'buildingId', 'environment', 'perch', 'pentagon', 'canopy', 'skyPlatform', 'towerAir', 'greatBuilding', 'wallSides', 'encSides', 'chasm', 'roofLift']) delete t[k]; Object.assign(t, { kind: 'grass', blocked: false, elev: 0, slope: false, landscape: 'plains' }); build(t); }
  g.player.hp = g.player.maxHp = 100; g.player.stamina = 999; g.player.x = 6; g.player.y = 16; return { s, g };
}
function drive(g: any, t0 = 5000) { let t = t0; return { step(x = 0, y = 0, press: string[] = [], held: string[] = []) { t += DT; g.lastUpdateNow = t; g.update(DT / 1000, inp(x, y, press, held), t); g.enemies = []; g.player.stamina = 999; return t; }, get t() { return t; } }; }
// Horizontal speed over one frame, tiles a second.
function speed(g: any, d: any, x = 1, y = 0) { const x0 = g.player.x, y0 = g.player.y; d.step(x, y); return Math.hypot(g.player.x - x0, g.player.y - y0) * 1000 / DT; }
const CELLS = new Set(['keep', 'decay', 'reset', 'buffer', false]);

// ------------------------------------------------------------------------------------------------ the table
// The spec, row by row (the verbs in CHAIN_VERBS order): k keep, d decay, r reset, b buffer, - refused.
const SPEC: Record<string, string> = {
  //       dodge jump kick glide rift aerial auger drone boost cling mantle
  ground: 'd d - d d d - d d - r',
  fall:   'r b - r k d - r d - -',
  dodge:  'r k - r k k k r k - -',
  jump:   'r b - r k d d r d r r',
  kick:   'r b - r k d d r d r d',
  auger:  'r b - r k d - r d r d',
  glide:  'r - - k k r - - - - -',
  rift:   'r k - r k k k r k - -',
  aerial: 'r d - - k d - - - - -',
  drone:  'r - - - k r - k - - -',
  boost:  'r - - - k r - - k - -',
  cling:  'r - r - r r - - - - -',
  mantle: 'r b - - r - - - - - -',
};
const CODE: Record<string, any> = { k: 'keep', d: 'decay', r: 'reset', b: 'buffer', '-': false };
test('CHAIN is one frozen table: every verb pair has a cell, and the cells are the round-2 spec', () => {
  assert.deepEqual([...CHAIN_VERBS], ['dodge', 'jump', 'kick', 'glide', 'rift', 'aerial', 'auger', 'drone', 'boost', 'cling', 'mantle']);
  assert.ok(Object.isFrozen(CHAIN) && Object.isFrozen(CHAIN.pairs) && Object.values(CHAIN.pairs).every((r) => Object.isFrozen(r)));
  assert.deepEqual(Object.keys(CHAIN.pairs).sort(), Object.keys(SPEC).sort(), 'a row for every verb, a plain fall and none at all');
  for (const [from, row] of Object.entries(SPEC)) { const cells = row.split(/\s+/); assert.equal(cells.length, CHAIN_VERBS.length);
    CHAIN_VERBS.forEach((to, i) => { const got = chainRule(from === 'ground' ? null : from, to); assert.ok(CELLS.has(got), `${from}->${to}: ${got}`); assert.equal(got, CODE[cells[i]], `${from} -> ${to}`); }); }
  // Tim's defaults, said plainly
  for (const from of ['jump', 'fall', 'kick', 'auger']) assert.equal(chainRule(from, 'rift'), 'keep', `Rift Step out of ${from} keeps her speed`);
  assert.equal(chainRule('glide', 'rift'), 'keep', 'a glide continues through a Rift Step'); assert.equal(CHAIN.pace.kick, 'keep', 'a wall kick keeps its pace');
  assert.notEqual(chainRule('mantle', 'dodge'), false, 'a dodge out of a mantle'); assert.notEqual(chainRule('rift', 'jump'), false, 'a jump just after a Rift Step landing');
  assert.equal(CHAIN.windowMs.rift, MOVE_FEEL.jump.bufferMs); assert.equal(CHAIN.windowMs.dodge, MOVE_FEEL.carry.chainMs);
  for (const from of Object.keys(SPEC)) assert.notEqual(chainRule(from === 'ground' ? null : from, 'dodge'), false, `the dodge answers out of ${from} (infinite dodge)`);
  assert.equal(chainRule('nonsense', 'jump'), chainRule(null, 'jump'), 'an unknown row reads as none');
});

// Each state put directly on a Game: chainFrom names it, and chainAllows follows the table for every verb.
const STATES: Record<string, (g: any, now: number) => void> = {
  ground: () => {},
  fall: (g) => { g.fall = { z: 3, vz: -1, from: 3, scale: 1, t: 0 }; },
  dodge: (g, now) => { g.player.dodgeUntil = now + 100; g.player.dodgeX = 1; g.player.dodgeY = 0; },
  jump: (g, now) => { g.jumpStart = now - 50; g.jumpUntil = now + 300; },
  kick: (g, now) => { g.jumpUntil = now + 300; g.wallKick = { x: -1, y: 0, firm: 0, anchor: 0 }; },
  auger: (g, now) => { g.jumpUntil = now + 300; g.airJump = { start: now - 20, lift0: .3 }; },
  glide: (g) => { g.glide = { z: 4, vx: 1, vy: 0, open: true, told: false, tree: true }; },
  rift: (g, now) => { g.chainLast = { verb: 'rift', at: now - 20 }; },
  aerial: (g) => { g.save.magicSkills.active = { id: 'aerial-step', rank: 1, remaining: 3, duration: 3.5, hold: 2 }; g.fall = { z: 2, vz: 0, from: 2, scale: 1, t: 0, hold: 2 }; },
  drone: (g) => { g.droneLift = { z: 2, vz: 0 }; },
  boost: (g, now) => { g.jumpUntil = now + 140; g.mechBoosting = true; },
  cling: (g, now) => { g.jumpUntil = now + 140; g.wallCling = { z: 1, nx: 1, ny: 0, anchor: 0, base: 1, wall: 0, lifted: false, x: g.player.x, y: g.player.y }; },
  mantle: (g, now) => { g.jumpUntil = now + 100; g.mantle = { dx: 1, dy: 0 }; },
};
test('every pair, from the live state: chainFrom names what she is doing and chainAllows refuses exactly the refused cells', () => {
  for (const [from, put] of Object.entries(STATES)) { const { g } = plain(() => {}, { aerial: true }); const now = 9000; g.lastUpdateNow = now; put(g, now);
    assert.equal(g.chainFrom(now), from === 'ground' ? null : from, `named ${from}`);
    for (const to of CHAIN_VERBS) assert.equal(g.chainAllows(to, now), CODE[SPEC[from].split(/\s+/)[CHAIN_VERBS.indexOf(to)]] !== false, `${from} -> ${to}`); }
  // a verb just ended chains only inside its window
  const { g } = plain(); g.chainLast = { verb: 'rift', at: 1000 }; assert.equal(g.chainFrom(1000 + CHAIN.windowMs.rift), 'rift'); assert.equal(g.chainFrom(1001 + CHAIN.windowMs.rift), null);
});

// ------------------------------------------------------------------------------------------------ the speed after, played
// Rows: from -> to, how it is played, and the speed seen the frame after (kept: over the walk; reset/plain: the walk).
type Run = { name: string, cell: any, play: () => { after: number, base: number, ok: boolean } };
const strip = (t: any) => { t.elev = 0; };
const ledge = (t: any) => { if (t.x <= 7) t.elev = 4; };
const RUNS: Run[] = [
  { name: 'dodge -> jump (keep: the carry runs on from the jump)', cell: chainRule('dodge', 'jump'), play: () => { const { g } = plain(strip); const d = drive(g); d.step(1, 0, ['dodge']); while (d.t < g.player.dodgeUntil) d.step(1); d.step(1, 0, ['jump']); return { after: speed(g, d), base: WALK, ok: d.t < g.jumpUntil }; } },
  { name: 'ground -> jump (decay: no carry, the walk)', cell: chainRule(null, 'jump'), play: () => { const { g } = plain(strip); const d = drive(g); for (let i = 0; i < 10; i++) d.step(1); d.step(1, 0, ['jump']); return { after: speed(g, d), base: WALK, ok: d.t < g.jumpUntil }; } },
  { name: 'jump -> rift (keep: a dodge-jump\'s carry goes with the step, on the ground it lands on)', cell: chainRule('jump', 'rift'), play: () => { const { g } = plain(strip, { rift: true }); const d = drive(g); d.step(1, 0, ['dodge']); while (d.t < g.player.dodgeUntil) d.step(1); d.step(1, 0, ['jump']); d.step(1); g.player.lastMoveVector = { x: 1, y: 0 }; const ok = riftStep(g, d.t); return { after: speed(g, d), base: WALK, ok }; } },
  { name: 'ground -> rift (decay: a step from the walk adds nothing)', cell: chainRule(null, 'rift'), play: () => { const { g } = plain(strip, { rift: true }); const d = drive(g); for (let i = 0; i < 20; i++) d.step(1); g.player.lastMoveVector = { x: 1, y: 0 }; const ok = riftStep(g, d.t); return { after: speed(g, d), base: WALK, ok }; } },
  { name: 'fall -> rift (keep: dodged off a ledge, stepped out of the fall, still carrying)', cell: chainRule('fall', 'rift'), play: () => { const { g } = plain(ledge, { rift: true }); g.player.x = 6.6; const d = drive(g); d.step(1, 0, ['dodge']); for (let i = 0; i < 60 && !(g.fall && d.t > g.player.dodgeUntil + DT); i++) d.step(1); const f = !!g.fall && !(d.t < g.player.dodgeUntil); g.player.lastMoveVector = { x: 1, y: 0 }; const ok = riftStep(g, d.t) && f && !g.fall; return { after: speed(g, d), base: WALK, ok }; } },
  { name: 'dodge -> dodge (reset: a dodge sets its own speed)', cell: chainRule('dodge', 'dodge'), play: () => { const { g } = plain(strip); const d = drive(g); d.step(1, 0, ['dodge']); d.step(1); d.step(1, 0, ['dodge']); return { after: speed(g, d), base: 4.8, ok: d.t < g.player.dodgeUntil }; } },
];
test('the speed after, played for the cells that change it: kept runs over the walk, reset and decay-with-nothing walk', () => {
  for (const r of RUNS) { const { after, base, ok } = r.play(); assert.ok(ok, `${r.name}: allowed`);
    if (r.cell === 'keep') assert.ok(after > base * 1.2, `${r.name}: ${after.toFixed(2)} > ${base}`);
    else assert.ok(Math.abs(after - base) < .25, `${r.name}: ${after.toFixed(2)} ~ ${base}`); }
});

test('Rift Step out of the air: the kept carry eases out over MOVE_FEEL.carry.decayMs, then she walks', () => {
  const { g } = plain(strip, { rift: true }); const d = drive(g); d.step(1, 0, ['dodge']); while (d.t < g.player.dodgeUntil) d.step(1); d.step(1, 0, ['jump']); d.step(1);
  g.player.lastMoveVector = { x: 1, y: 0 }; assert.ok(riftStep(g, d.t)); assert.equal(g.moveCarry?.ground, true);
  const sp: number[] = []; for (let i = 0; i < 14; i++) sp.push(speed(g, d));
  for (let i = 1; i < 9; i++) assert.ok(sp[i] <= sp[i - 1] + 1e-6, `easing: ${sp.map((v) => v.toFixed(2))}`);
  assert.ok(Math.abs(sp[13] - WALK) < .05, 'the walk again'); assert.equal(g.moveCarry, null);
});

test('a glide continues through a Rift Step (its own speed untouched)', () => {
  const { g } = plain(strip, { rift: true }); const d = drive(g); d.step(0); g.glide = { z: 4, vx: 1.2, vy: .3, open: true, told: false, tree: true }; g.glideHome = null;
  const before = { ...g.glide }; g.player.lastMoveVector = { x: 1, y: 0 }; assert.ok(riftStep(g, d.t)); assert.ok(g.glide && g.glide.open, 'still gliding');
  assert.deepEqual([g.glide.vx, g.glide.vy, g.glide.z], [before.vx, before.vy, before.z]);
});

// The wall kick: a plateau face at x >= 13 (6 levels), jumped at and held, kicked off; steered after its firm push.
const tall = (t: any) => { if (t.x >= 13) t.elev = 6; };
function clingRight(g: any, d: any) { g.player.x = 11.5; g.player.y = 15; d.step(1, 0, ['jump']); for (let i = 0; i < 40 && !g.wallCling; i++) d.step(1, 0); }
test('kick: steered off the wall it keeps its pace; pulled back to the wall it is the stick alone, and the next hold is taken', () => {
  const pace = (sx: number, sy: number) => { const { g } = plain(tall, { grip: true }); const d = drive(g); clingRight(g, d); assert.ok(g.wallCling, 'held');
    d.step(0, 0, ['jump']); assert.ok(g.wallKick); for (let i = 0; i * DT <= WALL_CLING.kick.firm + DT; i++) d.step(sx, sy); return { v: speed(g, d, sx, sy), g, d }; };
  const side = pace(0, 1).v; assert.ok(Math.abs(side - WALK * Math.SQRT2) < .3, `sideways after the kick: the kick's pace kept (${side.toFixed(2)})`);
  const away = pace(-1, 0).v; assert.ok(Math.abs(away - WALK * WALL_CLING.kick.push) < .2, `away: the kick's own pace (${away.toFixed(2)})`);
  const back = pace(1, 0); assert.ok(back.v < WALK + .1, 'into the wall: the stick alone');
  for (let i = 0; i < 60 && !back.g.wallCling; i++) back.d.step(1, 0); assert.ok(back.g.wallCling, 'kick -> cling: the next hold');
});

test('mantle -> dodge is allowed; a dodge never begins a mantle (dodge -> mantle refused)', () => {
  const step1 = (t: any) => { if (t.x >= 9) t.elev = 1; };
  const { g } = plain(step1); g.player.x = 9 - .76 - 1.3; const d = drive(g); d.step(1, 0, ['jump']); for (let i = 0; i < 60 && !g.mantle; i++) d.step(1);
  assert.ok(g.mantle, 'a mantle'); assert.equal(g.chainFrom(d.t), 'mantle'); d.step(-1, 0, ['dodge']); assert.ok(d.t < g.player.dodgeUntil, 'dodged out of it');
  const { g: k } = plain(); k.player.dodgeUntil = 9e9; assert.equal(k.chainAllows('mantle', 1), false);
});

// Rift Step's landing: a Jump pressed in the air, then a Rift Step out of the fall within the buffer, jumps on the ground it lands on.
test('a Jump within the buffer before a Rift Step landing fires on the landing; one kept too long is dropped', () => {
  const run = (gap: number) => { const { g } = plain((t) => { if (t.x <= 7) t.elev = 5; }, { rift: true }); g.player.x = 6.6; const d = drive(g);
    for (let i = 0; i < 40 && !(g.fall && g.fall.z < 4.5); i++) d.step(1); assert.ok(g.fall, 'falling');
    d.step(1, 0, ['jump']); assert.ok(g.fall && !(d.t < g.jumpUntil), 'nothing caught her'); const pressAt = d.t;
    while (d.t - pressAt < gap) d.step(1); g.player.lastMoveVector = { x: 1, y: 0 }; assert.ok(riftStep(g, d.t)); assert.equal(g.fall, null, 'stepped out');
    let jumped = false; for (let i = 0; i < 6 && !jumped; i++) { d.step(1); jumped = d.t < g.jumpUntil && g.jumpStart > pressAt; } return jumped; };
  assert.equal(run(DT * 2), true, 'pressed 33 ms before: the jump on the landing'); assert.equal(run(MOVE_FEEL.jump.bufferMs + 60), false, 'too early: dropped');
});

test('jump -> jump mid-air is kept quietly for the landing (no "Already airborne."); a Jump on the ground after a Rift Step landing jumps', () => {
  const { g } = plain(strip); const d = drive(g); d.step(0, 0, ['jump']); const until = g.jumpUntil; d.step(); const msg = g.message; d.step(0, 0, ['jump']);
  assert.equal(g.message, msg, 'nothing said'); assert.equal(g.jumpUntil, until, 'no second jump in the air');
  const { g: r } = plain(strip, { rift: true }); const dr = drive(r); dr.step(0); r.player.lastMoveVector = { x: 1, y: 0 }; assert.ok(riftStep(r, dr.t)); assert.equal(r.chainFrom(dr.t), 'rift');
  dr.step(0, 0, ['jump']); assert.ok(dr.t < r.jumpUntil, 'rift -> jump');
});

// ------------------------------------------------------------------------------------------------ the air budget
test('AIR: one budget, at most its max and never more than her moves could spend; the Grip alone shows two, with Aerial Step three', () => {
  assert.equal(AIR.max, 3); assert.equal(airCap('cling'), WALL_CLING.maxHolds); assert.equal(airCap('aerial'), APERTURE_SKILLS['aerial-step'].airCasts); assert.equal(airCap('auger'), 1);
  assert.equal(AIR.noAir, AERIAL.capped); assert.equal(AIR.noAir, AUGER_SAY.noAir); assert.equal(AIR.noAir, 'No air left.');
  assert.equal(plain().g.airMax(), 0); assert.equal(plain(() => {}, { grip: true }).g.airMax(), 2); assert.equal(plain(() => {}, { aerial: true }).g.airMax(), 2);
  assert.equal(plain(() => {}, { grip: true, aerial: true }).g.airMax(), 3); assert.equal(plain(() => {}, { aerial: true, auger: true }).g.airMax(), 3);
  assert.deepEqual(jumpAir(plain().g), {}, 'no air moves: no pips');
});

test('AIR spend and refresh: two holds then an Aerial Step cast spend all three; a fourth move says "No air left."; the ground gives it back', () => {
  const { g } = plain(tall, { grip: true, aerial: true, auger: true }); g.save.magicSkills.aerialCharges = 2; const d = drive(g);
  clingRight(g, d); assert.equal(g.airLeft(), 2, 'one hold'); d.step(1, 0, ['jump']); for (let i = 0; i < 80 && !g.wallCling; i++) d.step(1, 0);
  assert.ok(g.wallCling, 'the second hold'); assert.equal(g.airLeft(), 1);
  d.step(-1, 0); assert.equal(g.wallCling, null); g.lastUpdateNow = d.t; assert.equal(g.activateApertureSkill('aerial-step'), true, 'the third: an Aerial Step cast'); assert.equal(g.airLeft(), 0);
  g.save.magicSkills.active = null; g.save.magicSkills.aerialCharges = 2; g.save.magicSkills.cooldowns['aerial-step'] = 0; d.step(0); // the hold ends: falling
  g.lastUpdateNow = d.t; assert.equal(g.activateApertureSkill('aerial-step'), false); assert.equal(g.message, 'No air left.');
  assert.equal(jumpAir(g).pips, '\u25CB\u25CB\u25CB');
  for (let i = 0; i < 200 && (g.fall || d.t < g.jumpUntil); i++) d.step(0); d.step(0); assert.equal(g.airLeft(), 3, 'the ground gives it all back'); assert.equal(jumpAir(g).pips, '\u25CF\u25CF\u25CF');
});

test('AIR: the Auger Leap spends one and is refused at none; held air never refreshes it', () => {
  const { g } = plain(strip, { aerial: true, auger: true }); g.save.magicSkills.aerialCharges = 2; const d = drive(g);
  d.step(0, 0, ['jump']); d.step(); d.step(); d.step(0, 0, ['jump']); assert.ok(g.airJump, 'Auger Leap'); assert.equal(g.airAuger, 1); assert.equal(g.airLeft(), 2);
  const { g: k } = plain(strip, { aerial: true, auger: true }); k.save.magicSkills.aerialCharges = 2; const dk = drive(k); k.aerialCasts = 2; // two casts spent
  dk.step(0, 0, ['jump']); dk.step(); dk.step(); k.aerialCasts = 2; k.airAuger = 1; assert.equal(k.airLeft(), 0); dk.step(0, 0, ['jump']); assert.equal(k.airJump, null, 'no air left: no leap'); assert.equal(k.message, AUGER_SAY.noAir);
  const { g: h } = plain(strip, { aerial: true }); h.wallHolds = 0; h.aerialCasts = 1; h.fall = { z: 2, vz: 0, from: 2, scale: 1, t: 0, hold: 2 }; h.save.magicSkills.active = { id: 'aerial-step', rank: 1, remaining: 3, duration: 3.5, hold: 2 };
  const dh = drive(h); for (let i = 0; i < 10; i++) dh.step(0); assert.ok(h.aerialHeld(), 'on held air'); assert.equal(h.airLeft(), 1, 'held air is not ground');
});

// ------------------------------------------------------------------------------------------------ the pips on the Jump button
test('the pips are the Jump button\'s own label, the same in both views (one HUD over either); main.ts and styles.css draw them', () => {
  for (const close of [false, true]) { const { g } = plain(() => {}, { grip: true, aerial: true, close }); g.wallHolds = 1;
    const j = actionReadiness(g, 1000).jump; assert.equal(j.pips, '\u25CF\u25CF\u25CB', `${close ? 'Close' : 'Standard'} View`); assert.equal(j.air, 2); assert.equal(j.airMax, 3); }
  const src = mainSource(); assert.match(src, /action === "jump" && state\.pips && !mountJump \? state\.pips/, 'the label is the pips');
  assert.match(src, /"class:air",action === "jump"/); assert.match(src, /air moves left/, 'and read aloud');
  const css = readFileSync(new URL('../styles.css', import.meta.url), 'utf8'); assert.match(css, /\.buttons button\.core\.jump\.air::after/);
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8'); assert.equal((html.match(/data-action="jump"/g) || []).length, 1, 'no new element: the one Jump button (a controller presses it too)');
  const input = readFileSync(new URL('../src/input.ts', import.meta.url), 'utf8'); assert.match(input, /jump/, 'the controller drives the same Jump');
});

// ------------------------------------------------------------------------------------------------ exact resume and pause
test('exact resume: a Rift Step\'s kept carry, the chain window and the air spent survive a save and reload; a pause shifts their clocks', () => {
  assert.deepEqual(GAME_NESTED_CLOCKS.chainLast, ['at']); assert.deepEqual(GAME_NESTED_CLOCKS.moveCarry, ['at']);
  const make = () => { const { s, g } = plain(strip, { rift: true, grip: true, aerial: true, auger: true }); const d = drive(g); d.step(1, 0, ['dodge']); while (d.t < g.player.dodgeUntil) d.step(1); d.step(1, 0, ['jump']); d.step(1);
    g.player.lastMoveVector = { x: 1, y: 0 }; assert.ok(riftStep(g, d.t)); g.wallHolds = 1; g.airAuger = 1; d.step(1); return { s, g, d }; };
  const { s, g, d } = make(); g.exportSnapshot(d.t); const saved = migrateSave(structuredClone(s)); assert.equal(saved.version, 14);
  const rt = saved.session.playerRuntime; assert.equal(rt.moveCarry.ground, true); assert.equal(rt.airAuger, 1); assert.equal(rt.chainLast.verb, 'rift'); assert.equal(rt.wallHolds, 1);
  const back: any = new Game(structuredClone(saved), d.t); back.enemies = []; for (const t of back.map.tiles) Object.assign(t, { kind: 'grass', blocked: false, elev: 0, slope: false });
  assert.equal(back.airAuger, 1); assert.equal(back.airLeft(), g.airLeft()); assert.deepEqual({ ...back.moveCarry }, { ...g.moveCarry }); assert.deepEqual({ ...back.chainLast }, { ...g.chainLast });
  assert.ok(Math.abs(back.player.x - g.player.x) < 1e-9 && Math.abs(back.player.y - g.player.y) < 1e-9);
  const db = drive(back, d.t); for (let i = 0; i < 6; i++) { d.step(1); db.step(1); } assert.ok(Math.abs(back.player.x - g.player.x) < 1e-6, `the same carry played out (${back.player.x} vs ${g.player.x})`);
  // pause: the carry's and the window's clocks move with it
  const p = make(); const at = p.g.moveCarry.at, la = p.g.chainLast.at; p.g.setPaused(true, p.d.t); p.g.setPaused(false, p.d.t + 5000);
  assert.equal(p.g.moveCarry.at, at + 5000); assert.equal(p.g.chainLast.at, la + 5000);
  // death and every area load clear it (clearMoveFeel)
  p.g.clearMoveFeel(); assert.equal(p.g.chainLast, null); assert.equal(p.g.moveCarry, null);
  // an old save (no new fields) reads as nothing spent by the Auger, no chain
  const old = structuredClone(saved); delete old.session.playerRuntime.airAuger; delete old.session.playerRuntime.chainLast; const o: any = new Game(old, d.t); assert.equal(o.airAuger, 0); assert.equal(o.chainLast, null);
});

test('no stamina, no cooldown and no generation for chaining: the dodge still answers at once in every state', () => {
  const src = readFileSync(new URL('../src/game.ts', import.meta.url), 'utf8'), blk = src.slice(src.indexOf('export const CHAIN_VERBS'), src.indexOf('const MANTLE_PROBE'));
  assert.doesNotMatch(blk, /stamina|cooldown\s*:/i, 'the tables spend nothing');
  const { g } = plain(strip); const d = drive(g); d.step(0, 0, ['jump']); d.step(1, 0, ['dodge']); const st = g.player.stamina; assert.ok(d.t < g.player.dodgeUntil, 'jump -> dodge');
  d.step(1, 0, ['dodge']); assert.ok(d.t < g.player.dodgeUntil, 'dodge -> dodge, at once'); assert.ok(st > 0);
  assert.equal(FALL.nothing, 'Nothing to catch you.', 'a fall with nothing to catch her still says so');
});

// ------------------------------------------------------------------------------------------------ falls kill from five
// Tim, 2026-12-24: "The high spots can be fatal... there's gotta be some consequences", then "It can kill at 5 levels or 6 levels...
// falls should kill you after a certain point": one table everywhere (landscape.ts FALL_LETHAL 5); the roll and the rescues as before.
import { fallDamage, FALL_DAMAGE, FALL_LETHAL, COHERENCE } from '../src/landscape.ts';
import { fallAirtime } from '../src/game.ts';
function drop(levels: number, rollAt = NaN) {
  const { g } = plain((t) => { if (t.x <= 7) t.elev = levels; }); g.player.x = 6.6; const d = drive(g); d.step(0); g.player.x = 6.6; g.player.hp = g.player.maxHp = g.save.maxHp; let deadly = false, plainCue = false, rolled = false;
  for (let i = 0; i < 300; i++) { const f = g.fall; let press: string[] = [];
    if (f && !rolled && Number.isFinite(rollAt) && g.rollCue() > 0 && fallAirtime(f.z - g.elevationHere(g.player.x, g.player.y), f.vz) <= rollAt) { press = ['dodge']; rolled = true; }
    if (g.rollCue() > 0) { if (g.rollCueDeadly()) deadly = true; else plainCue = true; }
    d.step(i < 30 ? 1 : 0, 0, press); if (!g.fall && i > 35) break; }
  return { dead: g.player.hp <= 0 || (g.save.worldFlags?.deaths || 0) > 0, lost: Math.round((g.save.maxHp - g.player.hp) / g.save.maxHp * 100), deadly, plainCue };
}
test('falls: one table everywhere, fatal from five; four levels are a 45% landing; the roll turns five into four; the ring goes red', () => {
  assert.equal(FALL_LETHAL, 5); assert.deepEqual({ ...FALL_DAMAGE }, { 1: 0, 2: .1, 3: .25, 4: .45 }); assert.ok(FALL_LETHAL >= COHERENCE.lethalDrop, 'generators still plan by four: never a way through that the table kills on');
  assert.equal(fallDamage(5, 100), Infinity); assert.equal(fallDamage(4, 100), 45);
  const four = drop(4); assert.ok(!four.dead); assert.ok(Math.abs(four.lost - 45) <= 1, `45% (${four.lost})`); assert.equal(four.deadly, false, 'a hurt landing: the plain ring'); assert.ok(four.plainCue);
  const five = drop(5); assert.ok(five.dead, 'five levels kill'); assert.equal(five.deadly, true, 'the ring is red while the landing would kill');
  const rolled = drop(5, .25); assert.ok(!rolled.dead, 'rolled: five counted as four'); assert.ok(Math.abs(rolled.lost - 45) <= 1, `45% (${rolled.lost})`);
  assert.ok(drop(6, .25).dead, 'six, even rolled, kill');
  assert.match(readFileSync(new URL('../src/renderer.ts', import.meta.url), 'utf8'), /rollCueDeadly\?\.\(\) \? "#ff4a3a"/, 'the standard view draws it red');
});
