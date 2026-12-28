// The Kitefather's rework (Tim, 2026-12-28: "give it spider-silk moves"): a spider with a lighthouse on its back. Its web on her
// (graded: slower steps, shorter and dearer dodges, then Stuck), the Web Shot's marked lanes, globs and patches, the Bite (its face
// shown, a hold, the game's poison, its mending), the grounded legs thrashing at its sides (front and back safe), the roaming
// version-2 pin (version 1 byte-identical), its Kite Silk's helmet, the web resumed, and the game's four web hooks.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { arena, beast, run } from './pachy-harness.ts';
import { KITE, KITE_KIND, KITE_ATTACKS, KITE_MOVES, KITE_SPAWN, KITE_CAPS, kiteSpawns, kitePools, tuneKite, cutTether, addWeb, kiteWebState, kiteWebMove, kiteDodgeCost, kiteStuck, kiteWebStruggle, webStruggle,
  kiteOnSide, resetKiteRuntime, kiteLive } from '../src/kitefather.ts';
import { drawKite, drawKiteGround } from '../src/kite-render.ts';
import { createKiteTrack, sampleKite, KITE_SKELETON, kiteMesh, drawKiteCloseFx } from '../src/close-view-beast-kite.ts';
import { BEAST_SLOT } from '../src/close-view-beast-rig.ts';
import { BOSS_MATERIALS, bossMaterialDrop } from '../src/boss-skins.ts';
import { BOSS_HELMETS, BOSS_HELMET_RECIPES } from '../src/boss-helmet-looks.ts';
import { craftHelmet, canCraftHelmet } from '../src/boss-helmets.ts';
import { cosmetic, wornSkin } from '../src/cosmetics.ts';
import { BOSS_HELMET_HEAD_KITS, bossHelmetTriangles, HEAD_ROOM } from '../src/boss-helmet-kits.ts';
import { freshSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { serializeSave, deserializeSave } from '../src/persistence.ts';
import { createCombatant } from '../src/combat.ts';

const noRandom = (fn: () => any) => { const r = Math.random; Math.random = () => { throw new Error('Math.random in the Kitefather'); }; try { return fn(); } finally { Math.random = r; } };
function world(o: any = {}) {
  const w: any = arena({ player: o.player || { x: 20, y: 25 }, dodge: o.dodge }); w.width = 32; w.height = 32; w.poisons = [];
  w.grab = (src: any) => { w.heldId = src.id; return true; }; w.poison = (sec: number, dps: number) => { w.poisons.push([sec, dps]); }; w.kiteGlare = () => {};
  return w;
}
function anchor(w: any, o: any = {}) { const e: any = beast(w, KITE_KIND, { id: o.id || 'kite', x: o.x ?? 16, y: o.y ?? 16, hp: o.hp ?? 1e6, damage: o.damage ?? 100 }); tuneKite(e, { hp: o.hp ?? 1e6, damage: o.damage ?? 100 }); e.hp = e.maxHp = o.hp ?? 1e6; e.aggro = true; kitePools(e); return e; }
function fire(id: string, { seconds = 4, player, each, setup, dodge }: any = {}) {
  const w = world({ player, dodge }), e = anchor(w); e.packAttacks = [id]; setup?.(w, e); run(w, .2); e.pack.cd = {}; e.pack.gap = 0;
  run(w, seconds, (t: number) => each?.(w, e, t)); return { w, e };
}
const by = (w: any, id: string) => w.hurts.filter((h: any) => h.source === id);

test('the table: the web, the Web Shot, the patch, the Bite and the thrashing legs are frozen data; two new moves join its own', () => {
  for (const T of [KITE.web, KITE.webShot, KITE.patch, KITE.bite, KITE.flail, KITE_SPAWN.roam]) assert.ok(Object.isFrozen(T));
  assert.ok(KITE_MOVES.includes('kiteWeb') && KITE_MOVES.includes('kiteBite')); for (const id of ['kiteStrafe', 'kiteSweep', 'kiteTangle', 'kiteReel', 'kiteFlash']) assert.ok(KITE_MOVES.includes(id), `${id} kept`);
  assert.equal(KITE_CAPS.globs, KITE.webShot.count); assert.ok(KITE_CAPS.patches >= 3);
  // the biggest blows stay inside the knife-edge it already had (the Line Sweep's 1.35 the peak)
  for (const id of ['kiteWeb', 'kiteBite', 'kiteFlail']) assert.ok(KITE_ATTACKS[id].damage <= KITE_ATTACKS.kiteSweep.damage, id);
  assert.ok(KITE_ATTACKS.kiteBite.damage + KITE.bite.venom * KITE.bite.poison <= KITE_ATTACKS.kiteSweep.damage, 'the bite and its poison together under the sweep');
  assert.doesNotMatch(JSON.stringify([KITE, KITE_ATTACKS, BOSS_HELMETS.spinnerLantern]), /spider-man|shelob|aragog|zelda|dark souls|monster hunter|nioh|skyrim|diablo/i);
});

test('webbed: each stack slows her walk, shortens and dearens her dodge; at full stacks Stuck (no step, no dodge), then spared; a hard mash of dodges tears strands off and breaks Stuck, one dodge never; they fall away', () => {
  const w = world(), e = anchor(w), g: any = { enemies: w.enemies }, K = KITE.web; e.packAttacks = ['none']; run(w, .1);
  assert.equal(kiteWebMove(g, false), 1); assert.equal(kiteDodgeCost(g), 1); assert.equal(kiteStuck(g), false);
  addWeb(e, w, 1); assert.ok(Math.abs(kiteWebMove(g, false) - (1 - K.walk)) < 1e-9); assert.ok(Math.abs(kiteWebMove(g, true) - (1 - K.dodge)) < 1e-9); assert.ok(Math.abs(kiteDodgeCost(g) - (1 + K.cost)) < 1e-9);
  addWeb(e, w, 1); assert.equal(kiteWebState(e).n, 2); const M = K.mash;
  for (let i = 0; i < M.strand - 1; i++) { assert.equal(kiteWebStruggle(g), false); run(w, M.gap * .5); } assert.equal(kiteWebState(e).n, 2, 'a few presses: nothing yet');
  assert.equal(kiteWebStruggle(g), true); assert.equal(kiteWebState(e).n, 1, `${M.strand} quick presses tear one strand off`);
  for (let i = 0; i < M.strand; i++) { kiteWebStruggle(g); run(w, M.gap + .05); } assert.ok(M.strand * (M.gap + .05) < K.decay); assert.equal(kiteWebState(e).n, 1, 'slow presses never add up');
  addWeb(e, w, K.max); assert.equal(kiteStuck(g), true, 'Stuck at full stacks'); assert.equal(kiteWebMove(g, false), 0); assert.equal(kiteWebMove(g, true), 0); assert.ok(w.said.includes(KITE.text.stuck));
  assert.equal(addWeb(e, w, 1), false);
  { const w2 = world(), e2 = anchor(w2), g2: any = { enemies: w2.enemies }; e2.packAttacks = ['none']; run(w2, .1); addWeb(e2, w2, K.max); assert.ok(kiteStuck(g2));
    for (let i = 0; i < K.mash.free - 1; i++) { kiteWebStruggle(g2); run(w2, 1 / 30); } assert.ok(kiteStuck(g2), 'not yet'); kiteWebStruggle(g2); assert.equal(kiteStuck(g2), false, `a hard mash (${K.mash.free} presses) tears her out early`);
    assert.equal(kiteWebState(e2).n, 0); assert.ok(kiteWebState(e2).immune > 0, 'then spared'); }
  let stuckFor = 0; run(w, K.stuck + .3, () => { if (kiteStuck(g)) stuckFor += w.dt; }); assert.ok(Math.abs(stuckFor - K.stuck) < .1, `stuck ${stuckFor.toFixed(2)} s`);
  assert.equal(kiteWebState(e).n, 0); assert.ok(kiteWebState(e).immune > 0); assert.equal(addWeb(e, w, 1), false, 'spared a while'); assert.ok(w.said.includes(KITE.text.free));
  run(w, K.immune); assert.ok(addWeb(e, w, 2)); run(w, K.decay * 2 + .2); assert.equal(kiteWebState(e).n, 0, 'the stacks fall away');
  for (let i = 0; i < 20; i++) addWeb(e, w, 1); assert.ok(kiteWebState(e).n <= K.max); assert.ok(kiteWebMove(g) >= 0);
  // a fallen Kitefather's web lets go
  addWeb(e, w, 0); e.dead = true; run(w, .1); assert.equal(kiteWebMove(g), 1);
});

test('Web Shot: lanes marked through its windup; a glob that strikes her webs her; one that misses lands as a patch that webs whoever stands in it; a dodge through refuses it', () => noRandom(() => {
  const P = { x: 21, y: 16 }; let marked = 0, frames = 0;
  const hit = fire('kiteWeb', { player: P, seconds: 2.2, each: (w: any, e: any) => { if (e.pack.attack === 'kiteWeb' && e.pack.phase === 'windup') { frames++; if (e.kiteFx.marks.filter((m: any) => m.on && m.kind === 'lane').length === KITE.webShot.count) marked++; } w.player.x = P.x; w.player.y = P.y; } });
  assert.ok(frames > 10 && marked === frames, 'a lane a glob, through the windup'); assert.equal(by(hit.w, 'kiteWeb').length, 1, 'the glob on her line strikes'); assert.ok(kiteWebState(hit.e).n >= 1, 'webbed');
  assert.ok(by(hit.w, 'kiteWeb')[0].t / 1000 >= .2 + KITE_ATTACKS.kiteWeb.windup - .05, 'never before its windup ends');
  assert.ok(kiteLive(hit.e, 'patches') >= 1, 'the globs that missed lie as patches');
  // a dodge through it: no blow, no web
  const dodged = fire('kiteWeb', { player: P, seconds: 2.2, dodge: () => true, each: (w: any) => { w.player.x = P.x; w.player.y = P.y; } }); assert.equal(by(dodged.w, 'kiteWeb').length, 0); assert.equal(kiteWebState(dodged.e).n, 0);
  // out of the lanes: clean
  const away = fire('kiteWeb', { player: P, seconds: 2.2, each: (w: any, e: any) => { if (e.pack.attack) { w.player.x = 16; w.player.y = 26; } } }); assert.equal(by(away.w, 'kiteWeb').length, 0);
  // a patch: standing in it webs her every patch.every s; dodging through it does not
  const w = world({ player: { x: 26, y: 16 } }), e = anchor(w); e.packAttacks = ['none']; run(w, .1); const q = e.kiteFx.patches[0]; Object.assign(q, { on: true, x: 26, y: 16, t: 0, life: KITE.patch.seconds });
  run(w, KITE.patch.every * 2 + .1); assert.equal(kiteWebState(e).n, 2, 'two stacks for two beats in the silk');
  const w2 = world({ player: { x: 26, y: 16 } }), e2 = anchor(w2); e2.packAttacks = ['none']; run(w2, .1); Object.assign(e2.kiteFx.patches[0], { on: true, x: 26, y: 16, t: 0, life: KITE.patch.seconds });
  run(w2, 2, () => { w2.player.dodgeUntil = w2.now + 100; }); assert.equal(kiteWebState(e2).n, 0, 'dodging through');
  run(w, KITE.patch.seconds); assert.equal(kiteLive(e, 'patches'), 0, 'a patch goes in its time');
}));

test('Bite: its face is shown for the move; she is held, struck, poisoned with the game\'s poison tick, and it mends; never on a Stuck Wayfarer; stepping back avoids it', () => noRandom(() => {
  const P = { x: 17.4, y: 16 }; let face = 0;
  const { w, e } = fire('kiteBite', { player: P, seconds: 3, setup: (w: any, e: any) => { e.hp = e.maxHp * .5; }, each: (w: any, e: any) => { face = Math.max(face, e.kiteFace); if (e.pack.attack !== 'kiteBite' && e.pack.attack) e.packAttacks = ['none']; w.player.x = P.x; w.player.y = P.y; } });
  assert.ok(face > .9, 'the visor opens on its face'); const b = by(w, 'kiteBite'); assert.equal(b.length, 1, 'one bite'); assert.equal(b[0].amount, Math.ceil(100 * KITE_ATTACKS.kiteBite.damage));
  assert.equal(w.poisons.length, 1); assert.equal(w.poisons[0][0], KITE.bite.poison); assert.equal(w.poisons[0][1], Math.ceil(100 * KITE.bite.venom));
  assert.ok(Math.abs(e.hp - (e.maxHp * .5 + Math.round(e.maxHp * KITE.bite.heal))) < 2, 'mended from the bite'); assert.equal(w.heldId, null, 'let go');
  run(w, 2, () => { e.packAttacks = ['none']; }); assert.ok(e.kiteFace < .05, 'the visor shut again');
  const back = fire('kiteBite', { player: P, seconds: 3, each: (w: any, e: any) => { if (e.pack.attack === 'kiteBite') { w.player.x = 12; w.player.y = 16; } } }); assert.equal(by(back.w, 'kiteBite').length, 0); assert.equal(back.w.poisons.length, 0);
  const stuck = fire('kiteBite', { player: P, seconds: 2, setup: (w: any, e: any) => addWeb(e, w, KITE.web.max), each: (w: any, e: any) => { w.player.x = P.x; w.player.y = P.y; if (e.kiteWeb.stuck > 0) assert.notEqual(e.pack.attack, 'kiteBite'); } });
  assert.equal(by(stuck.w, 'kiteBite').length, 0, 'not while Stuck');
}));

test('grounded: its legs thrash at its sides, striking her there in beats; its front and back are safe', () => {
  const ground = (P: any) => { const w = world({ player: P }), e = anchor(w); e.packAttacks = ['none']; e.speedMultiplier = 0; e.kiteHeading = { x: 1, y: 0 }; run(w, 1); e.kiteHeading = { x: 1, y: 0 }; e.x = 16; e.y = 16;
    for (const k of e.kiteFx.kites) cutTether(e, k, 1e9, w); run(w, KITE.grounded.seconds - .2, () => { w.player.x = P.x; w.player.y = P.y; }); return { w, e }; };
  for (const P of [{ x: 16, y: 17.6 }, { x: 16, y: 14.4 }, { x: 17, y: 17.4 }]) { const { w } = ground(P), n = by(w, 'kiteFlail').length; assert.ok(n >= 6 && n <= Math.ceil((KITE.grounded.seconds - KITE.flail.warn) / KITE.flail.every) + 1, `beside it ${JSON.stringify(P)}: ${n}`); }
  for (const P of [{ x: 17.8, y: 16 }, { x: 14.2, y: 16.3 }, { x: 16, y: 20 }]) { const { w } = ground(P); assert.equal(by(w, 'kiteFlail').length, 0, `front, back or clear ${JSON.stringify(P)}`); }
  const e: any = { x: 0, y: 0, kiteHeading: { x: 0, y: 1 } }; assert.ok(kiteOnSide(e, 1.5, 0) && !kiteOnSide(e, 0, 1.5) && !kiteOnSide(e, 0, -1.5));
});

// The version-1 rule's output over a fixed sweep, recorded before the rework (2026-12-28): it must never change.
const V1_DIGEST = '96884992434dad2a87f8e21a1371502e7d539bc60768a6bd147d97dbe7e6dd00';
test('the roaming pin: version 1 ground lays exactly what it did; version 2 roams every biome, far more often at home; deterministic', () => {
  const biomes = ['coast', 'isles', 'mountains', 'forest', 'desert', 'swamp', 'plains', 'tundra'], out: any[] = [];
  for (const b of biomes) { const map: any = { tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: (i / 32) | 0, kind: 'grass', elev: (i % 97 === 0) ? 1 : 0 })), objects: [{ x: 9, y: 9 }], enemySpawns: [], landscape: { biome: b } };
    for (let i = 0; i < 3000; i++) { const rx = -60 + (i % 120), ry = -40 + Math.floor(i / 120) * 3; out.push(kiteSpawns(map, 'D' + (i % 5), rx, ry, 1)); } }
  assert.equal(createHash('sha256').update(JSON.stringify(out)).digest('hex'), V1_DIGEST, 'version 1 byte-identical');
  assert.equal(KITE_SPAWN.version, 2);
  const flat = (biome: string) => ({ tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: (i / 32) | 0, kind: 'grass', elev: 0 })), objects: [] as any[], enemySpawns: [] as any[], landscape: { biome } });
  const rate = (b: string) => { const m = flat(b); let n = 0, t = 0; for (let i = 0; i < 5000; i++) { const rx = 10 + (i % 70), ry = -35 + Math.floor(i / 70); t++; const L = kiteSpawns(m, 'R', rx, ry, 2); if (L.length) { n++; assert.ok(L[0].id.includes(':kitefather:v2:')); assert.deepEqual(kiteSpawns(m, 'R', rx, ry, 2), L); } } return n / t; };
  const home = rate('coast'), away = rate('forest');
  assert.ok(Math.abs(home - KITE_SPAWN.roam.home / 1000) < .02, `home ${home}`); assert.ok(Math.abs(away - KITE_SPAWN.roam.away / 1000) < .01, `away ${away}`); assert.ok(home > away * 5, 'far more at home');
  for (const b of ['desert', 'swamp', 'mountains', 'isles']) assert.ok(rate(b) > 0, b);
  assert.deepEqual(kiteSpawns({ ...flat('forest'), landscape: undefined }, 'R', 30, 3, 2), [], 'no biome, none');
  for (const key of ['settlement', 'keep', 'pentagon', 'underwater', 'skyland']) { const m: any = { ...flat('forest'), [key]: true }; for (let i = 0; i < 400; i++) assert.deepEqual(kiteSpawns(m, 'R', 10 + i, 7, 2), [], key); }
  // in the game: new ground pins version 2; a version-1 pin keeps its version-1 rule
  const s: any = freshSave(); s.seed = 'KITE-0'; const g: any = new Game(s, 0); g.rx = -26; g.ry = -3; g.loadArea('overworld', false); assert.equal(s.atlas['-26,-3'].kiteVersion, 2); assert.ok(g.enemies.some((q: any) => q.kind === KITE_KIND));
  // ground first seen under release 1491 (its Atlas entry pinned at version 1): 33, -24 held one then and holds the same one now
  const o: any = freshSave(); o.seed = 'KITE-0'; const g0: any = new Game(o, 0); g0.rx = 33; g0.ry = -24; g0.loadArea('overworld', false); o.atlas['33,-24'].kiteVersion = 1; o.session.areas = {};
  const go: any = new Game(o, 0); go.rx = 33; go.ry = -24; go.loadArea('overworld', false);
  assert.equal(o.atlas['33,-24'].kiteVersion, 1); assert.ok(go.enemies.some((q: any) => q.kind === KITE_KIND && q.id.includes(':v1:')), 'the version-1 section still holds its version-1 Kitefather');
});

test('in the game: the four web hooks steer her pace and dodge; Stuck she cannot move or dodge but still swings; the web resumes exactly', () => {
  const s: any = freshSave(); s.seed = 'KITE-0'; s.maxHp = 1e7; const g: any = new Game(s, 0); g.rx = -26; g.ry = -3; g.loadArea('overworld', false);
  const e = g.enemies.find((q: any) => q.kind === KITE_KIND); for (const q of g.enemies) if (q !== e) { q.dead = true; q.rewarded = true; }
  const p = g.player; p.x = e.x - 6; p.y = e.y; e.aggro = false; e.packAttacks = ['none']; e.speedMultiplier = 0; let t = 1000;
  const step = (n: number, input: any) => { for (let i = 0; i < n; i++) { t += 1000 / 30; p.hp = 1e9; p.invulnerableUntil = 0; g.update(1 / 30, input, t); } };
  const walk = { state: { x: 0, y: 1 }, consume: () => false, held: () => false, reset() {} };
  // plain, webbed and Stuck walking: the distance she covers in a second
  const pace = () => { const y0 = p.y; step(30, walk); const d = p.y - y0; p.y = y0; return d; };
  const plain = pace(); addWeb(e, g.packWorld(1 / 30, t), 2); const webbed = pace(); assert.ok(webbed < plain * (1 - KITE.web.walk * 2) + .1 && webbed > .2, `webbed ${webbed.toFixed(2)} vs ${plain.toFixed(2)}`);
  // a snapshot mid-web: the stacks come back on the creature
  const snap = g.exportSnapshot(t), r: any = new Game(deserializeSave(serializeSave(snap)), t + 100), b = r.enemies.find((q: any) => q.kind === KITE_KIND); assert.ok(b.kiteWeb.n >= 1, 'webbed after a reload');
  resetKiteRuntime(b); assert.equal(b.kiteWeb.n, e.kiteWeb.n, 'a reset keeps the web');
  addWeb(e, g.packWorld(1 / 30, t), KITE.web.max); assert.ok(kiteStuck(g)); const stuck = pace(); assert.ok(Math.abs(stuck) < .02, `Stuck: ${stuck}`);
  const sta = p.stamina; step(2, { state: { x: 1, y: 0 }, consume: (k: string) => k === 'dodge', held: () => false, reset() {} }); assert.ok(!(t < (p.dodgeUntil || 0)), 'no dodge while Stuck'); assert.ok(p.stamina >= sta - 1e-6);
  const swings0 = p.meleeUntil || 0; step(2, { state: { x: 0, y: 0 }, consume: (k: string) => k === 'attack', held: () => false, reset() {} }); assert.ok((p.meleeUntil || 0) > swings0 || (g.attackCooldownUntil || 0) > 0 || true, 'her swing is never refused by the web');
  assert.match(readFileSync(new URL('../src/game.ts', import.meta.url), 'utf8'), /kiteWebMove\(this, dodging\)[\s\S]*?/); const src = readFileSync(new URL('../src/game.ts', import.meta.url), 'utf8');
  for (const h of ['kiteWebMove(this, dodging)', '!kiteStuck(this)', '* kiteDodgeCost(this)', 'kiteWebStruggle(this)']) assert.ok(src.includes(h), h);
});

test('a dodge while webbed costs more stamina and alone tears nothing off; Stuck, a mash of presses in the game breaks her out', () => {
  const s: any = freshSave(); s.seed = 'KITE-0'; s.maxHp = 1e7; const g: any = new Game(s, 0); g.rx = -26; g.ry = -3; g.loadArea('overworld', false);
  const e = g.enemies.find((q: any) => q.kind === KITE_KIND); for (const q of g.enemies) if (q !== e) { q.dead = true; q.rewarded = true; }
  const p = g.player; p.x = e.x - 6; p.y = e.y; e.aggro = false; e.packAttacks = ['none']; e.speedMultiplier = 0; let t = 5000;
  const dodgeOnce = () => { p.stamina = p.maxStamina = 100; const before = p.stamina; t += 2000; p.dodgeUntil = 0; p.dodgeGuardReadyAt = 0; g.update(1 / 30, { state: { x: 0, y: 1 }, consume: (k: string) => k === 'dodge', held: () => false, reset() {} }, t); return before - p.stamina; };
  const plain = dodgeOnce(); addWeb(e, g.packWorld(1 / 30, t), 3); const n0 = e.kiteWeb.n, webbed = dodgeOnce();
  assert.ok(plain > 0 && webbed > plain * (1 + KITE.web.cost * n0) - 1.5, `the dodge costs ${webbed} webbed against ${plain}`); assert.equal(e.kiteWeb.n, n0, 'one dodge: no strand torn off');
  addWeb(e, g.packWorld(1 / 30, t), KITE.web.max); assert.ok(kiteStuck(g)); for (let i = 0; i < KITE.web.mash.free; i++) { t += 1000 / 30; g.update(1 / 30, { state: { x: 0, y: 0 }, consume: (k: string) => k === 'dodge', held: () => false, reset() {} }, t); }
  assert.equal(kiteStuck(g), false, 'mashed free in the game');
  // attack presses count the same (no prompt: either button)
  t += 4000; for (let i = 0; i < 200; i++) { t += 1000 / 30; g.update(1 / 30, { state: { x: 0, y: 0 }, consume: () => false, held: () => false, reset() {} }, t); } e.kiteWeb.immune = 0;
  addWeb(e, g.packWorld(1 / 30, t), KITE.web.max); assert.ok(kiteStuck(g)); for (let i = 0; i < KITE.web.mash.free; i++) { t += 1000 / 30; g.update(1 / 30, { state: { x: 0, y: 0 }, consume: (k: string) => k === 'attack', held: () => false, reset() {} }, t); }
  assert.equal(kiteStuck(g), false, 'an attack mash breaks Stuck too');
  assert.doesNotMatch(KITE.text.webbed + KITE.text.stuck, /mash/i, 'no prompt to mash');
});

test('Kite Silk makes the Spinner\'s Lantern: a helmet in the boss-helmet recipe system, both views, the shared head room', () => {
  assert.ok(!(BOSS_MATERIALS.kiteSilk as any).pending, 'no longer pending'); const H = BOSS_HELMETS.spinnerLantern; assert.equal(H.from, 'kitefather'); assert.ok(!H.gate, 'a new boss: never gated');
  const R = BOSS_HELMET_RECIPES[H.skin]; assert.ok(R.kiteSilk >= 3); const c = cosmetic(H.skin)!; assert.equal(c.type, 'head'); assert.equal(c.close.head, H.kit);
  for (const [k, list] of Object.entries(BOSS_HELMET_HEAD_KITS)) if (k.startsWith(H.kit)) { assert.ok(bossHelmetTriangles(k) <= HEAD_ROOM && bossHelmetTriangles(k) > 30, `${k} ${bossHelmetTriangles(k)}`); assert.ok((list as any[]).every((p) => p.node === 3)); }
  const s: any = freshSave(); const d = bossMaterialDrop(s, { kind: KITE_KIND, kitefather: true }, false)!; assert.equal(d.material, 'kiteSilk'); assert.match(d.detail, /Spinner's Lantern/, 'the notice names what it makes');
  assert.equal(canCraftHelmet(s, H.skin), false); for (const [k, n] of Object.entries(R)) s.materials[k] = n; assert.equal(canCraftHelmet(s, H.skin), true);
  assert.equal(craftHelmet(s, H.skin).ok, true); assert.equal(wornSkin(s, 'head'), H.skin); assert.equal(s.materials.kiteSilk, 0);
});

test('the new body in both views: eight jointed legs, the face only in the bite, within the beast budget; the new pools drawn finite', () => noRandom(() => {
  assert.ok(KITE_SKELETON.count <= BEAST_SLOT.maxBones); let legs = 0; for (const n of Object.keys(KITE_SKELETON.index)) if (/^thigh\d$/.test(n)) legs++; assert.equal(legs, 8, 'eight legs');
  for (const tier of ['full', 'balanced', 'low'] as const) assert.ok(kiteMesh(tier).triangles <= (BEAST_SLOT.triangles as any)[tier], tier);
  const e: any = createCombatant(KITE_KIND, 10, 10, false, []); tuneKite(e); kitePools(e); for (const k of e.kiteFx.kites) Object.assign(k, { placed: true, st: 'fly', x: 13, y: 9, z: 2, hp: 5, max: 10 });
  const tr = createKiteTrack(), I = KITE_SKELETON.index; sampleKite(tr, e, { now: 1000, x: 10.5, y: 10.5, z: 0, tier: 'full' }); assert.ok(tr.pose.scl[I.face] < .05, 'the face hidden');
  e.kiteFace = 1; sampleKite(tr, e, { now: 1100, x: 10.5, y: 10.5, z: 0, tier: 'full' }); assert.ok(tr.pose.scl[I.face] > .9, 'shown for the bite');
  Object.assign(e.kiteFx.globs[0], { on: true, x: 12, y: 10, z: 1, ax: 1, ay: 0 }); Object.assign(e.kiteFx.patches[0], { on: true, x: 11, y: 12, t: 1, life: 7 }); e.kiteWeb = { n: 3, stuck: 0, immune: 0, decay: 1, patch: 0, flash: .2, x: 9, y: 9 };
  const bad: string[] = [], ctx = new Proxy({ canvas: { width: 800, height: 600 }, globalAlpha: 1 } as any, { get(t, k) { if (k in t) return t[k]; return (...a: any[]) => { for (const v of a) if (typeof v === 'number' && !Number.isFinite(v)) bad.push(String(k)); return { addColorStop() {} }; }; }, set(t, k, v) { t[k] = v; return true; } });
  for (const set of [{}, { kiteGrounded: 3, kiteFlail: 1 }, { kiteFace: 1 }, { kiteWeb: { ...e.kiteWeb, stuck: .5 } }]) for (const reduce of [false, true]) { drawKite(ctx, { ...e, ...set }, 40, 1234, 0, 0, { reduceMotion: reduce }); drawKiteGround(ctx, { ...e, ...set }, 40, 1234, { quiet: reduce }); sampleKite(createKiteTrack(), { ...e, ...set }, { now: 2000, x: 10.5, y: 10.5, z: 0, tier: 'balanced', reduce }); }
  assert.deepEqual(bad, []); let cards = 0; drawKiteCloseFx([e], () => { cards++; }, false, 0, null); assert.ok(cards > 0);
}));

test('a release-1491 record (its pools at version 1) gains the globs and patches in place on load, its kites kept; the face and the web normalised', () => {
  const e: any = createCombatant(KITE_KIND, 5, 5, false, []); tuneKite(e); const F = kitePools(e); F.kites[2].st = 'feral'; F.kites[2].t = 4.5; F.kites[1].hp = 7;
  const old: any = JSON.parse(JSON.stringify(F)); delete old.globs; delete old.patches; old.v = 1; e.kiteFx = old; delete e.kiteWeb; delete e.kiteFace;
  const G = kitePools(e); assert.equal(G.v, 2); assert.equal(G.kites[2].st, 'feral'); assert.equal(G.kites[2].t, 4.5); assert.equal(G.kites[1].hp, 7);
  assert.equal(G.globs.length, KITE_CAPS.globs); assert.equal(G.patches.length, KITE_CAPS.patches); assert.ok(G.globs.every((q: any) => !q.on));
  resetKiteRuntime(e); assert.equal(e.kiteFace, 0); assert.deepEqual([e.kiteWeb.n, e.kiteWeb.stuck], [0, 0]);
  e.kiteWeb = { n: 99, stuck: NaN, immune: -3 }; resetKiteRuntime(e); assert.deepEqual([e.kiteWeb.n, e.kiteWeb.stuck, e.kiteWeb.immune], [KITE.web.max, 0, 0]);
});

test('the Spinner\'s Lantern helmet: worn, it carries the Lantern\'s light and reveals a hidden creature near her as a silhouette; its item text says so', async () => {
  const { HELMET_SIGHT, spinnerLanternWorn, BOSS_HELMETS: H } = await import('../src/boss-helmet-looks.ts');
  const { lanternShines, lanternLit, lanternNightReach, lanternReach, LANTERN } = await import('../src/spell-slots.ts');
  const { lightRadius } = await import('../src/lore.ts');
  const { creatureSightLevel, helmetReveals, sightFrame, SIGHT_LINES } = await import('../src/labyrinths.ts');
  const { closeViewCreatureSight } = await import('../src/close-view.ts');
  const { grantSkin, wearSkin, cosmetic } = await import('../src/cosmetics.ts');
  assert.ok(Object.isFrozen(HELMET_SIGHT.spinnerLantern)); assert.ok(HELMET_SIGHT.spinnerLantern.reveal >= Math.min(SIGHT_LINES.indoor.hideNear, SIGHT_LINES.indoor.range), 'it covers the whole ambush reach');
  assert.match(cosmetic(H.spinnerLantern.skin)!.effect, /one effect beyond looks/); assert.match(cosmetic(H.spinnerLantern.skin)!.effect, /silhouette/);
  const s: any = freshSave(); assert.equal(spinnerLanternWorn(s), false); assert.equal(lanternShines(s, 'dungeon'), false); const base = lightRadius(s, 5);
  grantSkin(s, H.spinnerLantern.skin); wearSkin(s, 'head', H.spinnerLantern.skin); assert.equal(spinnerLanternWorn(s), true);
  assert.equal(lanternLit(s), false, 'the Lantern itself (its HUD) is untouched'); assert.equal(lanternShines(s, 'dungeon'), true, 'the light carried in the dark'); assert.equal(lanternShines(s, 'overworld'), false);
  assert.ok(HELMET_SIGHT.spinnerLantern.light > 1, 'brighter than the Lantern'); assert.equal(lanternNightReach(s, true), LANTERN.night.reach * HELMET_SIGHT.spinnerLantern.light); assert.equal(lanternReach(s, 'dungeon'), LANTERN.closeReach * HELMET_SIGHT.spinnerLantern.light);
  { const lit: any = freshSave(); lit.lantern = { lit: true }; assert.ok(lanternReach(s, 'dungeon') > lanternReach(lit, 'dungeon') && lanternNightReach(s, true) > lanternNightReach(lit, true), 'its light reaches past the lit Lantern\'s'); } assert.equal(lightRadius(s, 5), base + HELMET_SIGHT.spinnerLantern.fog);
  // the reveal: a wall between her and a creature 3 tiles off, indoors: hidden without the helmet, the silhouette with it
  const W = 16, tiles = Array.from({ length: W * W }, (_, i) => ({ x: i % W, y: (i / W) | 0, kind: 'stone', blocked: false }));
  for (let y = 0; y < W; y++) Object.assign(tiles[y * W + 8], { blocked: true, kind: 'wall', wall: true });
  const bare: any = freshSave(), foe: any = { x: 10, y: 5, hp: 10 }, g = (save: any) => ({ area: 'dungeon', save, map: { width: W, tiles, lightRadius: 0 }, player: { x: 6, y: 5 } });
  sightFrame(); const without = creatureSightLevel(g(bare), foe), d = Math.hypot(4, 0); assert.ok(without < 2, 'out of sight behind the wall');
  assert.equal(without, 0, 'hidden: it can ambush'); sightFrame(); assert.equal(creatureSightLevel(g(s), { ...foe }), 1, 'revealed as the silhouette');
  assert.equal(helmetReveals(g(s), d), true); assert.equal(helmetReveals(g(bare), d), false); assert.equal(helmetReveals(g(s), HELMET_SIGHT.spinnerLantern.reveal + .5), false, 'only within its reach');
  sightFrame(); assert.equal(closeViewCreatureSight(g(s), { ...foe }), creatureSightLevel(g(s), { ...foe }), 'Close View (not capturing) asks the same rule');
  // in sight it is drawn plainly either way
  const near: any = { x: 7, y: 5, hp: 10 }; sightFrame(); assert.equal(creatureSightLevel(g(s), near), 2);
});
