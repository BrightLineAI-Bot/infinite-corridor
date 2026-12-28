// The Herald's look (the visual passes, 2026-12-28; herald.ts drawHerald, close-view-companion-models.ts HERALD_MODELS): her ribbons
// of light are the hero (layered, tapering, fluttering; two Close View flutter frames), her lifted light is never dithered, the
// dash leaves a streak that fades after she lands, and reduced motion draws a still picture.
import test from 'node:test';
import assert from 'node:assert/strict';
import { HERALD, drawHerald, heraldState } from '../src/herald.ts';
import { MOVEMENT_MASTERY } from '../src/movement-mastery.ts';
import { ensureLattice } from '../src/transit-lattice.ts';
import { freshSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { createCombatant } from '../src/combat.ts';
import { HERALD_MODELS, HERALD_TRIANGLES, CLOSE_VIEW_EFFECT_MODELS } from '../src/close-view-companion-models.ts';

const DT = .02;
function arena() {
  const s: any = freshSave(); s.seed = 'HERALD-LOOK'; s.level = 30; s.equipment.primary = { id: 'primary-cinder-pike', name: 'Cinder Pike', slot: 'primary', power: 30, basePower: 30, property: 'reach', upgradeRank: 0, affixes: [] };
  s.perception.aperture = 3255; s.farArray = { listeners: 1 }; ensureLattice(s); s.lattice.extra = { passive: 4, echo: 0 }; s.lattice.passives = [MOVEMENT_MASTERY.key];
  const g: any = new Game(s, 0), W = 32;
  g.map = { ...g.map, width: W, height: W, exits: null, objects: [], enemySpawns: [], tiles: Array.from({ length: W * W }, (_, i) => ({ x: i % W, y: Math.floor(i / W), kind: 'ash', blocked: false })) };
  g.area = 'dungeon'; Object.assign(g.player, { x: 10, y: 10, facing: 'right', stamina: 500, hp: 500 }); s.maxStamina = 500; s.maxHp = 500; s.lastAim = { x: 1, y: 0 };
  g.enemies = [Object.assign(createCombatant('rootBrute', 14, 10), { id: 'foe', hp: 1e7, maxHp: 1e7, damage: 0, cooldown: 1e9, speed: 0, speedMultiplier: 1e-6, aggro: true, meleePatterns: [] })];
  return { g, c: { t: 1000 } };
}
const frame = (g, c, o: any = {}) => { g.update(DT, { state: { x: o.x || 0, y: o.y || 0 }, held: () => false, consume: (k) => (k === 'dodge' && o.dodge && !(o.dodge = false)) || false }, c.t); c.t += DT * 1000; };
const recorder = () => { const ops: string[] = []; const ctx: any = new Proxy({ canvas: { width: 1, height: 1 } }, { get: (o, k) => (k in o ? o[k] : (...a) => { ops.push(String(k) + a.map((v) => typeof v === 'number' ? v.toFixed(3) : '').join(',')); }), set: (o, k, v) => { o[k] = v; return true; } }); return { ops, ctx }; };
const toScreen = (q) => [q.x * 32, q.y * 32];

test('the ribbons: a table of their look; two flutter frames in Close View, each within the model budget and registered', () => {
  const R = HERALD.ribbons; assert.ok(Object.isFrozen(R) && R.samples >= 6 && R.samples <= 16 && R.glowWidth > 1 && R.wave > 0 && R.frameHz > 0);
  assert.ok(Object.isFrozen(HERALD.streak) && Object.isFrozen(HERALD.rings));
  for (const k of ['heraldRibbons', 'heraldRibbonsB']) { assert.ok(HERALD_TRIANGLES[k] > 0 && HERALD_TRIANGLES[k] <= 256, `${k}: ${HERALD_TRIANGLES[k]}`); assert.equal(CLOSE_VIEW_EFFECT_MODELS[k], HERALD_MODELS[k]); }
  assert.notDeepEqual([...HERALD_MODELS.heraldRibbons[0].mesh].slice(0, 30), [...HERALD_MODELS.heraldRibbonsB[0].mesh].slice(0, 30), 'the frames differ (half a wave apart)');
});

test('Close View: her light is solid (never dithered); the ribbons lift at full alpha and alternate frames as she flies, held still under reduced motion', () => {
  const { g, c } = arena(); frame(g, c); frame(g, c, { dodge: true, x: 1 }); frame(g, c);
  const K = heraldState(g); for (const q of [...K.spears, ...K.planted, ...K.feathers, K.ribbon]) assert.equal(q.view.solid, true);
  assert.ok(g.heraldFlight && K.ribbon.k > 0);
  const kinds = new Set(), alphas = []; const floor = { captureActor: (v) => { if (v.pres?.kind?.startsWith('heraldRibbons')) { kinds.add(v.pres.kind); alphas.push(v.pres.alpha); } return true; } };
  const { ctx } = recorder(); for (let i = 0; i < 12; i++) { K.ribbon.age = i * .05; drawHerald(ctx, g, toScreen, 32, i * .05, floor); }
  assert.deepEqual([...kinds].sort(), ['heraldRibbons', 'heraldRibbonsB'], 'both frames'); assert.ok(alphas.every((a) => a === 1), 'full alpha: grown in by scale, never faded');
  g.presentation = { ...(g.presentation || {}), reduceMotion: true }; kinds.clear(); for (let i = 0; i < 12; i++) { K.ribbon.age = i * .05; drawHerald(ctx, g, toScreen, 32, i * .05, floor); }
  assert.deepEqual([...kinds], ['heraldRibbons'], 'reduced motion: one still frame');
});

test('the standard view: reduced motion draws the same picture at any time; the dash streak lingers a moment after she lands, then is gone', () => {
  const { g, c } = arena(); frame(g, c); frame(g, c, { dodge: true, x: 1 }); frame(g, c); frame(g, c);
  g.presentation = { ...(g.presentation || {}), reduceMotion: true };
  const a = recorder(), b = recorder(); drawHerald(a.ctx, g, toScreen, 32, 1); drawHerald(b.ctx, g, toScreen, 32, 7.3); assert.deepEqual(a.ops, b.ops, 'still');
  g.presentation.reduceMotion = false; const m1 = recorder(), m2 = recorder(); drawHerald(m1.ctx, g, toScreen, 32, 1); drawHerald(m2.ctx, g, toScreen, 32, 1.4); assert.notDeepEqual(m1.ops, m2.ops, 'in motion the ribbons flutter');
  assert.ok(m1.ops.filter((o) => o.startsWith('fill')).length >= HERALD.ribbons.count * 3, 'three layers a ribbon');
  for (let i = 0; i < 40 && g.heraldFlight; i++) frame(g, c); assert.equal(g.heraldFlight, null, 'landed');
  const K = heraldState(g); assert.ok(K.trail.life > 0, 'the streak lingers'); const r = recorder(); drawHerald(r.ctx, g, toScreen, 32, 2); assert.ok(r.ops.some((o) => o.startsWith('lineTo')));
  for (let i = 0; i < 30; i++) frame(g, c); assert.equal(K.trail.life, 0, 'and fades');
});
