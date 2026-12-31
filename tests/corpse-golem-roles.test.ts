// The Flesh Giant in the Censer's role matrix (Tim, 2026-12-30; src/corpse-golem.ts): the full rotation with Charnel Colossus set
// against the same rotation without it, by the survey method of tests/charnel-censer-roles.test.ts (copied here, so that file's pinned
// numbers stay its own). The golem should pay mainly on packs and a boss with adds, modestly on one foe, and keep the rotation's
// geometric mean over one / pack / boss + 4 at about 1.45 or below.
// (The Charnel Censer's role matrix (Tim, 2026-12-30: "the design philosophy has to be able to compete with... the short charge"; phase 2,
// src/charnel-censer.ts). The survey method of tests/sentinel-boost.test.ts in a real Game arena: each sequence plays for SECS seconds
// against frozen, harmless foes, and its damage a second (in normal hits) is scored over the median weapon form's tap-spam in the same
// scene (the Verge Cleaver, Fourfold Daggers, Cinder Pike, Salvage Blade, Rampart Staff and Iron Fists, all at rank 1 in every stat).
// Scenes: one foe; five packed; a boss with four adds; and a pack whose foes die and come back (kill flow: the small band's heaps).
// Sequences: tap only; tap, arm, then the small / medium / full band whenever it is ready; the Orbit Spin held; and the full rotation
// (on every arm the strongest ready band: the full released in its perfect window, then a small with a heap in reach, then a medium).
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { createCombatant } from '../src/combat.ts';
import { CENSER_ITEM } from '../src/items.ts';
import { REMAINS as R, liveRemains, remainsState, remainsLay } from '../src/remains.ts';
import { CHARNEL_CENSER as C } from '../src/charnel-censer.ts';
import { ensureLattice } from '../src/transit-lattice.ts';
import { CORPSE_GOLEM as G0, liveGolem } from '../src/corpse-golem.ts';

const DT = .02, SECS = 24;
const item = (id, name, property) => ({ id, name, slot: 'primary', power: 30, basePower: 30, upgradeRank: 0, property, tier: 'rare', affixes: [] });
const FORMS = { censer: item(CENSER_ITEM.key, CENSER_ITEM.name, CENSER_ITEM.property), cleaver: item('primary-verge-cleaver', 'Verge Cleaver', 'edge'), daggers: item('primary-fourfold-daggers', 'Fourfold Daggers', 'twin'), pike: item('primary-cinder-pike', 'Cinder Pike', 'ember'), salvage: item('salvage-blade', 'Salvage Blade', 'steady'), staff: item('primary-rampart-staff', 'Rampart Staff', 'ironwood'), fists: item('primary-iron-fists', 'Iron Fists', 'brawler') };
const SCENES = { one: [[1.3, 0]], pack: [[1.6, 0], [2.3, .5], [2.3, -.5], [1.7, .9], [1.7, -.9]], boss4: [[2.2, 0, 'boss'], [1.4, 1.1], [1.4, -1.1], [3.1, 1], [3.1, -1]], flow: [[1.6, 0], [2.3, .5], [2.3, -.5], [1.7, .9], [1.7, -.9]] };
const FS: any = {}; // his share of her damage while in a form (normal, wraith), by scene
const gb: any = { most: 0, wisps: 0, bile: 0, up: 0, wraith: 0, formed: 0, eaten: 0 }, GS: any = {};
const bounds: any = { heaps: 0, lances: 0, kicked: 0, chain: 0, flashes: 0, marks: 0, finite: true };
function run(form, scene, policy, golem = false, seeded = false, mode = '') { // mode: '' as played; 'normal' (Wraith form held off) or 'wraith' (held up, refreshed), each measuring his share while in it
  const s: any = freshSave(); s.seed = 'CENSER-ROLES'; if (golem) { s.perception.aperture = 3255; s.farArray = { listeners: 1 }; ensureLattice(s); s.lattice.passives = [G0.field]; } s.level = 30; s.stats = { Might: 1, Finesse: 1, Focus: 1, Vigor: 1, Resolve: 1 };
  s.equipment.primary = { ...FORMS[form] }; s.maxHp = 9999; s.hp = 9999; s.maxStamina = 300;
  const g: any = new Game(s, 0);
  g.map = { ...g.map, width: 32, height: 32, exits: null, objects: [], enemySpawns: [], tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'ash', blocked: false })) };
  g.area = 'dungeon'; Object.assign(g.player, { x: 10, y: 10, facing: 'right', invulnerableUntil: 1e15, stamina: 300, hp: 9999 }); s.lastAim = { x: 1, y: 0 };
  const flow = scene === 'flow', base = g.remainsHitBase(), hpFlow = base * 7;
  let nid = 0; const mk = (fx, fy, kind) => { const e: any = Object.assign(createCombatant('rootBrute', 10 + fx, 10 + fy), { id: `foe-${nid++}`, hp: flow ? hpFlow : 1e9, maxHp: flow ? hpFlow : 1e9, speedMultiplier: 1e-6, damage: 0, cooldown: 99, meleePatterns: [] }); if (kind === 'boss') Object.assign(e, { boss: true, bodyRadius: .7 }); e._last = e.hp; e._spot = [fx, fy, kind]; return e; };
  g.enemies = SCENES[scene].map(([x, y, k]) => mk(x, y, k));
  if (seeded) { remainsState(g); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + .4; remainsLay(g, 10.5 + Math.cos(a) * 1.4, 10.45 + Math.sin(a) * 1.4, 'full'); } } // the fight already under way: four corpses on the floor (both rotations alike)
  let dealt = 0, t = 1000; const respawn: any[] = [], ctl = { press: false, held: false }, pol = policy(g, ctl);
  let upD = 0, upG = 0;
  for (let f = 0; f < SECS / DT; f++) {
    const Gm = g.corpseGolem; if (mode && Gm?.on && !(Gm.forming > 0)) { if (mode === 'normal') { Gm.wraith = 0; Gm.wraithCd = 99; Gm.smoke = 0; } else { Gm.wraith = Math.max(Gm.wraith, 3); Gm.wraithTotal = 0; Gm.wraithCd = 0; } }
    const inForm = !!mode && !!Gm?.on && !(Gm.forming > 0) && (mode === 'normal' ? !(Gm.wraith > 0) : Gm.wraith > 0), d0 = dealt, g0 = Gm?.stats?.dealt || 0;
    pol(f * DT); let press = ctl.press; g.player.invulnerableUntil = t + 1e6; g.player.stamina = 300;
    g.update(DT, { state: { x: 0, y: 0 }, consume: (k) => { if (k === 'attack' && press) { press = false; return true; } return false; }, held: (k) => k === 'attack' && ctl.held, aimDrag: () => null }, t); t += DT * 1000;
    for (const e of g.enemies) { e.x = 10 + e._spot[0]; e.y = 10 + e._spot[1]; const hp = e.dead ? 0 : Math.max(0, e.hp); if (!Number.isFinite(hp)) bounds.finite = false; if (hp < e._last) { dealt += e._last - hp; e._last = hp; }
      if (flow && (e.dead || e.hp <= 0) && !e._gone) { e._gone = true; respawn.push([t + 500, e._spot]); } }
    if (flow) { g.enemies = g.enemies.filter((e) => !e._gone); for (let i = respawn.length - 1; i >= 0; i--) if (t >= respawn[i][0]) { const [x, y, k] = respawn[i][1]; g.enemies.push(mk(x, y, k)); respawn.splice(i, 1); } }
    if (inForm && g.corpseGolem?.on) { upD += dealt - d0; upG += g.corpseGolem.stats.dealt - g0; }
    if (golem && g.corpseGolem) { const L = liveGolem(g); gb.most = Math.max(gb.most, L.golem); gb.wisps = Math.max(gb.wisps, L.wisps); gb.bile = Math.max(gb.bile, L.bile); if (L.golem) gb.up++; if (g.corpseGolem.wraith > 0) gb.wraith++; gb.formed = g.corpseGolem.stats.formed; gb.eaten += 0; }
    if (form === 'censer' && g.remains) { const L = liveRemains(g); for (const k of ['heaps', 'lances', 'kicked', 'chain', 'flashes', 'marks']) bounds[k] = Math.max(bounds[k], L[k]); }
  }
  if (golem && g.corpseGolem && !mode) GS[`${scene}${seeded ? '+' : ''}`] = { formed: g.corpseGolem.stats.formed, eaten: g.corpseGolem.stats.eaten, detonations: g.corpseGolem.stats.detonations, wraiths: g.corpseGolem.stats.wraiths, share: g.corpseGolem.stats.dealt / Math.max(1, dealt) };
  if (mode) FS[`${scene}:${mode}`] = upD > 0 ? upG / upD : 0;
  return dealt / SECS / base;
}
const tap = () => (g, c) => () => { c.held = false; c.press = true; };
const spin = () => (g, c) => (tt) => { c.press = tt < .03; c.held = true; };
const HOLD = { small: .45, medium: 1.25, full: 2.5, perfect: 2.12 }; // seconds held past the press: small, medium, full (late), full in its perfect window
function band(want) { return (g, c) => { let at = -1; return (tt) => {
  if (at >= 0) { if (tt - at >= HOLD[want] + .2 || !g.weaponArts?.hold?.on && tt - at > .5) { c.held = false; c.press = false; at = -1; } else { c.held = true; c.press = false; } return; }
  if (g.weaponArts?.armed && !((g.censer?.cd?.[want]) > 0)) { at = tt; c.held = true; c.press = true; return; }
  c.held = false; c.press = true; }; }; }
function rotation() { return (g, c) => { let at = -1, b = ''; return (tt) => {
  if (at >= 0) { if (tt - at >= HOLD[b] + .2 || !g.weaponArts?.hold?.on && tt - at > .5) { c.held = false; c.press = false; at = -1; } else { c.held = true; c.press = false; } return; }
  if (g.weaponArts?.armed) { const K = g.censer?.cd || {}, P = g.player, heaps = (g.remains?.heaps || []).some((h) => h.on && Math.hypot(h.x - P.x - .5, h.y - P.y - .45) <= C.ladder.small.reach);
    b = !(K.full > 0) ? 'perfect' : (K.full || 0) < 2.5 ? '' /* the full is nearly back: keep the charge for it */ : !(K.small > 0) && heaps ? 'small' : !(K.medium > 0) ? 'medium' : '';
    if (b) { at = tt; c.held = true; c.press = true; return; } }
  c.held = false; c.press = true; }; }; }


// The rotation with the golem: as the rotation, but with Charnel Colossus set the small band waits (keeping heaps for the Slam that
// forms him) while no golem stands and the full is near; while he stands the medium (which detonates him) waits until his time runs low.
function golemRotation(noMedium = false) { return (g, c) => { let at = -1, b = ''; return (tt) => {
  if (at >= 0) { if (tt - at >= HOLD[b] + .2 || !g.weaponArts?.hold?.on && tt - at > .5) { c.held = false; c.press = false; at = -1; } else { c.held = true; c.press = false; } return; }
  if (g.weaponArts?.armed) { const K = g.censer?.cd || {}, P = g.player, G = g.corpseGolem, up = !!G?.on, heaps = (g.remains?.heaps || []).some((h) => h.on && Math.hypot(h.x - P.x - .5, h.y - P.y - .45) <= C.ladder.small.reach);
    const saving = !up && (K.full || 0) < 3, cash = up && (G.left < 4 || G.age > 14), med = noMedium ? false : (!up || cash);
    b = !(K.full > 0) ? 'perfect' : (K.full || 0) < 2.5 ? '' : !(K.small > 0) && heaps && !saving ? 'small' : !(K.medium > 0) && med ? 'medium' : '';
    if (b) { at = tt; c.held = true; c.press = true; return; } }
  c.held = false; c.press = true; }; }; }
const SC = Object.keys(SCENES), median = {} as any, M = {} as any;
test('the golem in the role matrix: measured in a real arena', () => {
  for (const sc of SC) { const v = ['cleaver', 'daggers', 'pike', 'salvage', 'staff', 'fists'].map((f) => run(f, sc, tap())).sort((a, b) => a - b); median[sc] = (v[2] + v[3]) / 2; assert.ok(median[sc] > 0, sc); }
  M.rotation = {}; M.golem = {}; M.seeded = {}; M.golemSeeded = {}; M.policy = {};
  for (const sc of SC) { M.rotation[sc] = run('censer', sc, rotation()) / median[sc]; M.golem[sc] = run('censer', sc, golemRotation(), true) / median[sc]; M.seeded[sc] = run('censer', sc, rotation(), false, true) / median[sc]; M.golemSeeded[sc] = run('censer', sc, golemRotation(), true, true) / median[sc]; M.policy[sc] = run('censer', sc, golemRotation(true), false, true) / median[sc]; if (sc !== 'flow') { run('censer', sc, golemRotation(true), true, true, 'normal'); run('censer', sc, golemRotation(true), true, true, 'wraith'); } } // policy: the same rotation never using its medium, and no golem
  const gm = (k) => Math.cbrt(M[k].one * M[k].pack * M[k].boss4);
  console.log(`# survey over the median weapon form (${SC.join(' / ')}; gm over one/pack/boss4)\n${['rotation', 'golem', 'seeded', 'golemSeeded', 'policy'].map((k) => `${k.padEnd(9)} ${SC.map((sc) => M[k][sc].toFixed(2)).join('  ')}  gm ${gm(k).toFixed(3)}`).join('\n')}\n# golem by scene ${JSON.stringify(GS)}\n# golem bounds ${JSON.stringify(gb)}`);
  for (const sc of SC) assert.ok(Number.isFinite(M.golem[sc]) && M.golem[sc] > 0, sc);
});
test('the Giant pays mainly on packs and on a boss with adds, at most ×1.25 on one foe', () => {
  const gain = (sc) => M.golemSeeded[sc] / M.policy[sc]; // over the same rotation without him (it never uses Ossein Lances, which would detonate him)
  console.log(`# gain with the Giant over the same rotation without him: ${SC.map((sc) => `${sc} x${gain(sc).toFixed(3)}`).join(', ')}; over the plain rotation: ${SC.map((sc) => `${sc} x${(M.golemSeeded[sc] / M.seeded[sc]).toFixed(3)}`).join(', ')}`);
  assert.ok(gain('one') <= 1.25, `one foe: x${gain('one').toFixed(3)}`); assert.ok(gain('pack') >= gain('one') && gain('boss4') >= gain('one'), 'more on crowds than on one foe');
  assert.ok(gain('flow') >= .95, 'kill flow: never much of a loss (he eats some of her heaps)');
});
test("the ceiling: the rotation with the Giant at a geometric mean of 1.87 at most; without him unchanged (about 1.33); his share about 15% in normal form, about 25% in Wraith form", () => {
  // Raised for this passive (Tim, 2026-12-30/31: "make him a real damage dealer", then about 1.85; then "15% when he's up, 25% in the wraith
  // steel form"): his share of her damage measured in each form apart, on packs and a boss with adds; the same rotation without him stays where the Censer's role matrix put it.
  for (const k of ['golem', 'golemSeeded']) { const gm = Math.cbrt(M[k].one * M[k].pack * M[k].boss4); assert.ok(gm <= 1.87, `${k}: geometric mean ${gm.toFixed(3)} (ceiling 1.87)`); }
  const base = Math.cbrt(M.rotation.one * M.rotation.pack * M.rotation.boss4); assert.ok(base >= 1.28 && base <= 1.38, `without him: ${base.toFixed(3)}`);
  console.log(`# his share of her damage while he stands (as played): ${Object.entries(GS).map(([k, v]: any) => `${k} ${(v.share * 100).toFixed(1)}%`).join(', ')}`);
  console.log(`# his share by form (Tim: about 15% normal, about 25% in Wraith form): ${Object.entries(FS).map(([k, v]: any) => `${k} ${(v * 100).toFixed(1)}%`).join(', ')}`);
  for (const sc of ['pack', 'boss4']) { assert.ok(FS[`${sc}:normal`] >= .12 && FS[`${sc}:normal`] <= .18, `normal form in ${sc}: ${(FS[`${sc}:normal`] * 100).toFixed(1)}%`); assert.ok(FS[`${sc}:wraith`] >= .22 && FS[`${sc}:wraith`] <= .28, `Wraith form in ${sc}: ${(FS[`${sc}:wraith`] * 100).toFixed(1)}%`); }
});
test('one golem at most through every run, and its pools bounded', () => {
  assert.ok(bounds.finite, 'no NaN'); assert.ok(gb.most <= 1 && gb.wisps <= G0.pools.wisps && gb.bile <= G0.pools.bile, JSON.stringify(gb)); assert.ok(gb.up > 0, 'he stood');
});
