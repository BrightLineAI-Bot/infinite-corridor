// The Charnel Censer's role matrix (Tim, 2026-12-30: "the design philosophy has to be able to compete with... the short charge"; phase 2,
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
import { REMAINS as R, liveRemains } from '../src/remains.ts';
import { CHARNEL_CENSER as C } from '../src/charnel-censer.ts';

const DT = .02, SECS = 24;
const item = (id, name, property) => ({ id, name, slot: 'primary', power: 30, basePower: 30, upgradeRank: 0, property, tier: 'rare', affixes: [] });
const FORMS = { censer: item(CENSER_ITEM.key, CENSER_ITEM.name, CENSER_ITEM.property), cleaver: item('primary-verge-cleaver', 'Verge Cleaver', 'edge'), daggers: item('primary-fourfold-daggers', 'Fourfold Daggers', 'twin'), pike: item('primary-cinder-pike', 'Cinder Pike', 'ember'), salvage: item('salvage-blade', 'Salvage Blade', 'steady'), staff: item('primary-rampart-staff', 'Rampart Staff', 'ironwood'), fists: item('primary-iron-fists', 'Iron Fists', 'brawler') };
const SCENES = { one: [[1.3, 0]], pack: [[1.6, 0], [2.3, .5], [2.3, -.5], [1.7, .9], [1.7, -.9]], boss4: [[2.2, 0, 'boss'], [1.4, 1.1], [1.4, -1.1], [3.1, 1], [3.1, -1]], flow: [[1.6, 0], [2.3, .5], [2.3, -.5], [1.7, .9], [1.7, -.9]] };
const bounds: any = { heaps: 0, lances: 0, kicked: 0, chain: 0, flashes: 0, marks: 0, finite: true };
function run(form, scene, policy) {
  const s: any = freshSave(); s.seed = 'CENSER-ROLES'; s.level = 30; s.stats = { Might: 1, Finesse: 1, Focus: 1, Vigor: 1, Resolve: 1 };
  s.equipment.primary = { ...FORMS[form] }; s.maxHp = 9999; s.hp = 9999; s.maxStamina = 300;
  const g: any = new Game(s, 0);
  g.map = { ...g.map, width: 32, height: 32, exits: null, objects: [], enemySpawns: [], tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'ash', blocked: false })) };
  g.area = 'dungeon'; Object.assign(g.player, { x: 10, y: 10, facing: 'right', invulnerableUntil: 1e15, stamina: 300, hp: 9999 }); s.lastAim = { x: 1, y: 0 };
  const flow = scene === 'flow', base = g.remainsHitBase(), hpFlow = base * 7;
  let nid = 0; const mk = (fx, fy, kind) => { const e: any = Object.assign(createCombatant('rootBrute', 10 + fx, 10 + fy), { id: `foe-${nid++}`, hp: flow ? hpFlow : 1e9, maxHp: flow ? hpFlow : 1e9, speedMultiplier: 1e-6, damage: 0, cooldown: 99, meleePatterns: [] }); if (kind === 'boss') Object.assign(e, { boss: true, bodyRadius: .7 }); e._last = e.hp; e._spot = [fx, fy, kind]; return e; };
  g.enemies = SCENES[scene].map(([x, y, k]) => mk(x, y, k));
  let dealt = 0, t = 1000; const respawn: any[] = [], ctl = { press: false, held: false }, pol = policy(g, ctl);
  for (let f = 0; f < SECS / DT; f++) {
    pol(f * DT); let press = ctl.press; g.player.invulnerableUntil = t + 1e6; g.player.stamina = 300;
    g.update(DT, { state: { x: 0, y: 0 }, consume: (k) => { if (k === 'attack' && press) { press = false; return true; } return false; }, held: (k) => k === 'attack' && ctl.held, aimDrag: () => null }, t); t += DT * 1000;
    for (const e of g.enemies) { e.x = 10 + e._spot[0]; e.y = 10 + e._spot[1]; const hp = e.dead ? 0 : Math.max(0, e.hp); if (!Number.isFinite(hp)) bounds.finite = false; if (hp < e._last) { dealt += e._last - hp; e._last = hp; }
      if (flow && (e.dead || e.hp <= 0) && !e._gone) { e._gone = true; respawn.push([t + 500, e._spot]); } }
    if (flow) { g.enemies = g.enemies.filter((e) => !e._gone); for (let i = respawn.length - 1; i >= 0; i--) if (t >= respawn[i][0]) { const [x, y, k] = respawn[i][1]; g.enemies.push(mk(x, y, k)); respawn.splice(i, 1); } }
    if (form === 'censer' && g.remains) { const L = liveRemains(g); for (const k of ['heaps', 'lances', 'kicked', 'chain', 'flashes', 'marks']) bounds[k] = Math.max(bounds[k], L[k]); }
  }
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

const SC = Object.keys(SCENES), median = {} as any, M = {} as any;
const SINGLES = ['tap', 'small', 'medium', 'full', 'spin'];
test('the role matrix: measured in a real arena', () => {
  for (const sc of SC) { const v = ['cleaver', 'daggers', 'pike', 'salvage', 'staff', 'fists'].map((f) => run(f, sc, tap())).sort((a, b) => a - b); median[sc] = (v[2] + v[3]) / 2; assert.ok(median[sc] > 0, sc); }
  const SEQ = { tap: tap(), small: band('small'), medium: band('medium'), full: band('full'), spin: spin(), rotation: rotation() };
  for (const [k, p] of Object.entries(SEQ)) { M[k] = {}; for (const sc of SC) M[k][sc] = run('censer', sc, p) / median[sc]; }
  const table = Object.entries(M).map(([k, r]: any) => `${k.padEnd(9)} ${SC.map((sc) => r[sc].toFixed(2)).join('  ')}`).join('\n');
  console.log(`# survey over the median weapon form (${SC.join(' / ')})\n${table}`);
  for (const k in M) for (const sc of SC) assert.ok(Number.isFinite(M[k][sc]) && M[k][sc] > 0, `${k} ${sc}`);
});
test('no single input loop is best in every scene; tap, small and medium each lead or come within 10% of the lead somewhere', () => {
  const lead = (sc) => Math.max(...SINGLES.map((k) => M[k][sc]));
  for (const k of SINGLES) assert.ok(SC.some((sc) => M[k][sc] < lead(sc) - 1e-9), `${k} is not best everywhere`);
  for (const k of ['tap', 'small', 'medium']) assert.ok(SC.some((sc) => M[k][sc] >= .9 * lead(sc)), `${k} has a niche`);
});
test('every sequence reaches .55 of the best in every scene', () => {
  for (const sc of SC) { const best = Math.max(...Object.keys(M).map((k) => M[k][sc])); for (const k in M) assert.ok(M[k][sc] >= .55 * best, `${k} in ${sc}: ${M[k][sc].toFixed(2)} of ${best.toFixed(2)}`); }
});
test('the full rotation: at least every single loop on packs and on a boss with adds, and its survey mean within 1.0 to 1.35', () => {
  for (const sc of ['pack', 'boss4']) for (const k of SINGLES) assert.ok(M.rotation[sc] >= M[k][sc], `rotation ${M.rotation[sc].toFixed(2)} vs ${k} ${M[k][sc].toFixed(2)} in ${sc}`);
  const gm = Math.cbrt(M.rotation.one * M.rotation.pack * M.rotation.boss4); assert.ok(gm >= 1 && gm <= 1.35, `geometric mean ${gm.toFixed(3)}`);
});
test('bounds hold through every run', () => {
  assert.ok(bounds.finite, 'no NaN');
  assert.ok(bounds.heaps <= R.pools.heaps && bounds.lances <= R.pools.lances && bounds.kicked <= R.pools.kicked && bounds.chain <= R.pools.chain && bounds.flashes <= R.pools.flashes && bounds.marks <= R.pools.marks, JSON.stringify(bounds));
  assert.ok(bounds.lances > 0 && bounds.heaps > 0, 'the bands ran');
});
