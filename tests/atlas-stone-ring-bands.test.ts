// The Atlas Stone's Close View rings as solid luminous bands (visual pass 6, round 2; Tim, 2026-12-03: "thick luminous bands"):
// every ring model is a flat lit ribbon of five strips (penumbra, icy inner stripe, white core line, pale outer stripe,
// penumbra), smooth (24 segments) and within the 256-triangle budget; the stone's pair is drawn as two models; the flying
// rings stand solid (never screen-door dithered at the fog's edge). Presentation only: no balance number changes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ATLAS_MODELS, ATLAS_TRIANGLES, ATLAS_COLOURS, CLOSE_VIEW_EFFECT_MODELS } from '../src/close-view-companion-models.ts';
import { ATLAS, atlasItem, drawAtlasEffects, createAtlasState } from '../src/atlas-stone.ts';
import { MESH_FLOATS } from '../src/close-view-mesh.ts';
import { freshSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { ensureLattice } from '../src/transit-lattice.ts';

const BANDS = ['atlasRings', 'atlasRingsB', 'atlasAura', 'atlasWeave', 'atlasRing'];
const colourOf = (m: Float32Array, v: number) => { const o = v * MESH_FLOATS + 6; return (Math.round(m[o] * 255) << 16) | (Math.round(m[o + 1] * 255) << 8) | Math.round(m[o + 2] * 255); };

test('every ring is a lit, smooth five-strip band within the triangle budget, with no NaN', () => {
  for (const k of BANDS) {
    const parts = (ATLAS_MODELS as any)[k]; assert.ok(parts?.length >= 1 && CLOSE_VIEW_EFFECT_MODELS[k], `${k} registered`);
    const n = (ATLAS_TRIANGLES as any)[k]; assert.ok(n >= 200 && n <= 256, `${k}: ${n} triangles (smooth, within budget)`);
    for (const p of parts) { assert.equal(p.lit, true, `${k} glows (lit)`); assert.ok(p.mesh.every(Number.isFinite)); }
    const colours = new Set<number>(); for (const p of parts) for (let v = 0; v < p.mesh.length / MESH_FLOATS; v++) colours.add(colourOf(p.mesh, v));
    for (const c of [ATLAS_COLOURS.ringDeep, ATLAS_COLOURS.ice, ATLAS_COLOURS.ringCore, ATLAS_COLOURS.ring]) assert.ok(colours.has(c), `${k} has the penumbra, both stripes and the core line (${c.toString(16)})`);
  }
});

test('a band is wide (thick, with its penumbra) and round: its radii span a broad annulus', () => {
  const radii = (k: string) => { const m = (ATLAS_MODELS as any)[k][0].mesh, r: number[] = []; for (let v = 0; v < m.length / MESH_FLOATS; v++) r.push(Math.hypot(m[v * MESH_FLOATS], m[v * MESH_FLOATS + 1], m[v * MESH_FLOATS + 2])); return [Math.min(...r), Math.max(...r)]; };
  const [lo, hi] = radii('atlasRings'); assert.ok(hi - lo >= .2, `the pair's band ${(hi - lo).toFixed(2)} wide at radius 1`);
  for (const k of ['atlasAura', 'atlasWeave']) { const [a, b] = radii(k); assert.ok(b - a >= .1 && a > .8 && b < 1.2, `${k} a band about its radius`); }
});

test('Close View draws the stone\'s pair as two band models, and the flying rings and every ring record stand solid', () => {
  const s: any = freshSave(); s.seed = 'ATLAS-BANDS'; s.level = 15; s.equipment.primary = { ...atlasItem(s, 0), glyphs: ['echo', 'echo', null] };
  s.perception.aperture = 3255; s.farArray = { listeners: 1 }; ensureLattice(s);
  const g: any = new Game(s, 0); g.map = { ...g.map, width: 32, height: 32, exits: null, objects: [], enemySpawns: [], tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'ash', blocked: false })) };
  g.area = 'dungeon'; Object.assign(g.player, { x: 10, y: 10, facing: 'right', invulnerableUntil: 1e15 }); g.enemies = [];
  let t = 1000; for (let i = 0; i < 5; i++) { g.update(.02, { state: { x: 0, y: 0 }, consume: () => false, held: () => false }, t); t += 20; }
  const took: any[] = []; const floor = { captureActor: (v: any) => { took.push({ ...v.pres, solid: v.solid }); return true; } }; const noop = () => {};
  const ctx: any = new Proxy({}, { get: (o: any, k) => (k in o ? o[k] : noop), set: (o: any, k, v) => { o[k] = v; return true; } });
  drawAtlasEffects(ctx, g, (p: any) => [p.x * 40, p.y * 40], 40, 1, floor);
  const a = took.find((q) => q.kind === 'atlasRings'), b = took.find((q) => q.kind === 'atlasRingsB');
  assert.ok(a && b, 'both bands of the pair'); assert.deepEqual([b.x, b.y, b.lift, b.yaw, b.scale], [a.x, a.y, a.lift, a.yaw, a.scale], 'the pair moves as one');
  assert.ok(took.filter((q) => /^atlasRing|atlasAura/.test(q.kind)).every((q) => q.solid === true && q.alpha === 1), 'solid, full opacity');
  const K = createAtlasState(); assert.ok(K.flying.length === ATLAS.pools.rings && K.flying.every((r: any) => r.view.solid === true), 'the flying rings never dither'); assert.equal(K.ringsB.view.solid, true);
});
