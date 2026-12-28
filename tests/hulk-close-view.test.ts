// The fallen Belfry's hulk and the fallen Mountain Turtle's shell in Close View (Tim, 2026-12-28: "When the Belfry dies, in Close View
// it's just a pile of rubble instead of a building... It should essentially be the body of the Belfry, kneeling and dilapidated, with a
// door at the front... Probably the same needs to happen for the turtle"). Each is now its own body, posed once as a static prop over
// its footprint (close-view-beast-belfry.ts BELFRY_HULK_CV, close-view-beast-turtle.ts TURTLE_SHELL_CV), its door on the footprint's
// front edge under the gate tile where Act enters; the footprint no longer stands up as rubble and the gate no longer as a portal prop.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { render } from '../src/renderer.ts';
import { CLOSE_VIEW_HOOKS, closeViewBeasts, closeViewHulks, resetCloseViewCamera, setCloseViewCanvasFactory, HULK_CV } from '../src/close-view.ts';
import { resetCloseViewGL } from '../src/close-view-gl.ts';
import { BEAST_SLOT } from '../src/close-view-beasts.ts';
import { outdoorOutcrop, outdoorProps, outdoorMesh } from '../src/close-view-outdoor.ts';
import { BELFRY_HULK_CV, BELFRY_SKELETON, belfryHulkMesh, belfryMesh, createBelfryHulkTrack, sampleBelfryHulk } from '../src/close-view-beast-belfry.ts';
import { TURTLE_SHELL_CV, TURTLE_SKELETON, turtleShellMesh, turtleMesh, createTurtleShellTrack, sampleTurtleShell } from '../src/close-view-beast-turtle.ts';
import { BELFRY_FORM } from '../src/belfry-rig.ts';
import { hulkCells } from '../src/belfry-grove.ts';
import { shellCells } from '../src/turtle-shell.ts';

const TIERS = ['full', 'balanced', 'low'];
class MockGL {
  constructor() { let n = 1; const c = new Map(); return new Proxy(this, { get: (o: any, k: any) => { if (k in o) return o[k]; if (typeof k === 'string' && /^[A-Z][A-Z0-9_]+$/.test(k)) { if (!c.has(k)) c.set(k, n++); return c.get(k); } return () => {}; } }); }
  isContextLost() { return false; } getError() { return (this as any).NO_ERROR; } createShader() { return {}; } createProgram() { return { shaders: [] }; } shaderSource(s: any, t: any) { s.text = t; } attachShader(p: any, s: any) { p.shaders.push(s); }
  createBuffer() { return {}; } createTexture() { return {}; } createVertexArray() { return {}; } getShaderParameter() { return true; } getProgramParameter(_p: any, k: any) { return k === (this as any).ACTIVE_UNIFORMS || k === (this as any).ACTIVE_ATTRIBUTES ? 0 : true; } getExtension() { return null; }
}
const ctx2d = () => new Proxy({ canvas: null as any, globalAlpha: 1, measureText: () => ({ width: 10 }), getTransform: () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }), createRadialGradient: () => ({ addColorStop() {} }), createLinearGradient: () => ({ addColorStop() {} }), createPattern: () => ({}) },
  { get: (o: any, k: any) => k in o ? o[k] : () => {}, set: (o: any, k: any, v: any) => { o[k] = v; return true; } });
function withGPU(run: () => void) {
  const prev = (globalThis as any).WebGL2RenderingContext, gl: any = new MockGL(); (globalThis as any).WebGL2RenderingContext = MockGL;
  setCloseViewCanvasFactory(() => ({ width: 390, height: 844, addEventListener() {}, getContext: (k: string) => k === 'webgl2' ? gl : ctx2d() }));
  CLOSE_VIEW_HOOKS.gl = true; resetCloseViewGL(); resetCloseViewCamera();
  try { run(); } finally { CLOSE_VIEW_HOOKS.gl = null; resetCloseViewGL(); resetCloseViewCamera(); setCloseViewCanvasFactory(null); if (prev === undefined) delete (globalThis as any).WebGL2RenderingContext; else (globalThis as any).WebGL2RenderingContext = prev; }
}
// A fresh journey with both laid by the game's own falls (defeatEnemy: restBelfryHulk, the Turtle's shell): section 1,0 of TIM1.
function fallen() {
  const s: any = freshSave(); s.seed = 'TIM1'; const g: any = new Game(s, 0); g.rx = 1; g.ry = 0; g.loadArea('overworld', false);
  const slay = (kind: string, x: number, y: number) => { const c = g.save.worldBeasts[kind].cycle; g.save.worldBeasts[kind].active = { rx: g.rx, ry: g.ry, tries: 0 };
    const b = g.createEnemyFromSpawn({ id: `world-beast:${kind}:${c}`, kind, x, y, boss: true, worldBeast: kind, traits: [] }); g.enemies.push(b); b.hp = 0; b.dead = true; g.defeatEnemy(b); };
  slay('belfry', 9, 14); slay('mountainTurtle', 22, 14);
  const hulk = g.map.objects.find((o: any) => o.kind === 'belfryHulk'), shell = g.map.objects.find((o: any) => o.kind === 'turtleShell');
  return { g, hulk, shell, hulkGate: g.map.objects.find((o: any) => o.groveGate), shellGate: g.map.objects.find((o: any) => o.shellGate) };
}
// The world place of every vertex of a mesh on emissive channel `ch` (its skin row from the frame's bone matrices).
function lit(f: any, ch: number) {
  const m = f.mesh, out: number[][] = [];
  for (let i = 0; i < m.vertexCount; i++) { if (Math.round(m.skin[i * 4 + 1]) !== ch) continue; const b = Math.round(m.skin[i * 4]) * 12, x = m.positions[i * 3], y = m.positions[i * 3 + 1], z = m.positions[i * 3 + 2], S = f.skin;
    out.push([0, 1, 2].map((r) => S[b + r * 4] * x + S[b + r * 4 + 1] * y + S[b + r * 4 + 2] * z + S[b + r * 4 + 3])); }
  return out;
}
const span = (pts: number[][], k: number) => [Math.min(...pts.map((p) => p[k])), Math.max(...pts.map((p) => p[k]))];

test('a fresh journey: the Belfry and the Turtle fall, and their hulk and shell lie in the save with their doors in front', () => {
  const { g, hulk, shell, hulkGate, shellGate } = fallen();
  assert.ok(hulk && shell && hulkGate && shellGate, 'both laid, each with its gate');
  assert.equal(g.save.belfryGroves.list.length, 1); assert.equal(g.save.turtleShells.list.length, 1);
  assert.deepEqual([hulkGate.x, hulkGate.y], [hulk.x, hulk.y + 1]); assert.deepEqual([shellGate.x, shellGate.y], [shell.x, shell.y + 1]);
  // a reload lays them again the same (nothing here touches the save)
  const g2: any = new Game(migrateSave(JSON.parse(JSON.stringify(g.save))), 0); g2.rx = 1; g2.ry = 0; g2.loadArea('overworld', false);
  assert.ok(g2.map.objects.some((o: any) => o.kind === 'belfryHulk') && g2.map.objects.some((o: any) => o.kind === 'turtleShell'));
});

test('the hulk: the Belfry\'s own body, dark, within its triangle budget at every tier; its door where the gate is', () => {
  const { hulk, hulkGate } = fallen(), S = BELFRY_HULK_CV.scale, D = BELFRY_HULK_CV.door;
  for (const tier of TIERS) {
    const m = belfryHulkMesh(tier); assert.strictEqual(belfryHulkMesh(tier), m, 'built once per tier');
    assert.ok(m.triangles <= BELFRY_HULK_CV.triangles[tier] && m.triangles <= BEAST_SLOT.triangles[tier], `${tier}: ${m.triangles}`);
    assert.notStrictEqual(m, belfryMesh(tier), 'its own mesh: the live body is unchanged');
    const tr = createBelfryHulkTrack(), f = sampleBelfryHulk(tr, hulk, { z: 0, tier, now: 0, reduce: false });
    assert.equal(f.boneCount, BELFRY_SKELETON.count); assert.equal(f.mesh, m); assert.equal(f.noSil, true, 'a building: no silhouette through walls');
    assert.deepEqual([f.emitK[0], f.emitK[1], f.emitK[2]], [0, 0, 0], 'no life in it: its windows, strain and bell dark');
    assert.ok(f.emitK[3] > 0, 'the green light in its door');
    // the door's light: in the gate tile's column, on the footprint's front edge (the gate tile's back), from the ground up
    const glow = lit(f, 4).filter((p) => p[2] > D.top * .2 * S); assert.ok(glow.length >= 4, `${tier}: the door's light is drawn`);
    const xs = span(glow, 0), ys = span(glow, 1);
    assert.ok(xs[0] >= hulkGate.x + .5 - D.half * S - .01 && xs[1] <= hulkGate.x + .5 + D.half * S + .01, `${tier}: across the gate tile ${xs}`);
    assert.ok(Math.abs(ys[0] - hulkGate.y) < .2 && Math.abs(ys[1] - hulkGate.y) < .2, `${tier}: on the gate tile's back edge ${ys} vs ${hulkGate.y}`);
    assert.ok(D.half * 2 * S >= .6 && D.top * S >= 1.45, 'wide and tall enough for the Wayfarer (1.38 tall)');
    // the nave stands over the footprint's blocked cells: its middle inside them, its walls no deeper than the footprint
    const cells = hulkCells(hulk.x, hulk.y), naveH = BELFRY_FORM.nave.half * S, x0 = Math.min(...cells.map((c) => c.x)), x1 = Math.max(...cells.map((c) => c.x)) + 1, y0 = Math.min(...cells.map((c) => c.y)), y1 = Math.max(...cells.map((c) => c.y)) + 1;
    assert.ok(f.x - naveH >= x0 - .01 && f.x + naveH <= x1 + .01 && f.y - naveH >= y0 - .01 && f.y + naveH <= y1 + .01, `${tier}: the nave inside the footprint`);
    // posed once: a later frame writes only the door's light
    const skin = Float32Array.from(f.skin), f2 = sampleBelfryHulk(tr, hulk, { z: 0, tier, now: 5000, reduce: false });
    assert.strictEqual(f2, f); assert.deepEqual(Array.from(f2.skin), Array.from(skin), 'its bones are not laid again');
    assert.equal(sampleBelfryHulk(tr, hulk, { z: 0, tier, now: 5000, reduce: true }).emitK[3], Math.fround(BELFRY_HULK_CV.glow.base), 'reduced motion: a steady light');
  }
});

test('the shell: the Turtle\'s own shell, empty, within its triangle budget at every tier; its gateway where the gate is', () => {
  const { shell, shellGate } = fallen(), K = TURTLE_SHELL_CV, S = K.scale, D = K.door;
  for (const tier of TIERS) {
    const m = turtleShellMesh(tier); assert.strictEqual(turtleShellMesh(tier), m, 'built once per tier');
    assert.ok(m.triangles <= K.triangles[tier] && m.triangles <= BEAST_SLOT.triangles[tier], `${tier}: ${m.triangles}`);
    assert.ok(m.triangles < turtleMesh(tier).coreTriangles, `${tier}: empty: no legs, neck or head`);
    const tr = createTurtleShellTrack(), f = sampleTurtleShell(tr, shell, { z: 0, tier, now: 0, reduce: false });
    assert.equal(f.boneCount, TURTLE_SKELETON.count); assert.equal(f.mesh, m); assert.equal(f.noSil, true); assert.equal(f.cloud, false, 'no shield, no tornado');
    const glow = lit(f, 1); assert.ok(glow.length >= 4, `${tier}: the gateway's light is drawn`);
    const xs = span(glow, 0), ys = span(glow, 1), zs = span(glow, 2);
    assert.ok(xs[0] >= shellGate.x + .5 - D.half * S - .01 && xs[1] <= shellGate.x + .5 + D.half * S + .01, `${tier}: across the gate tile ${xs}`);
    assert.ok(Math.abs(ys[0] - shellGate.y) < .1 && Math.abs(ys[1] - shellGate.y) < .1, `${tier}: on the gate tile's back edge ${ys} vs ${shellGate.y}`);
    assert.ok(zs[0] >= -.01 && zs[1] <= D.top * S, `${tier}: at ground level ${zs}`);
    assert.ok(D.half * 2 * S >= .6 && D.top * S >= 1.45, 'wide and tall enough for the Wayfarer');
    const cells = shellCells(shell.x, shell.y), y0 = Math.min(...cells.map((c) => c.y)), y1 = Math.max(...cells.map((c) => c.y)) + 1, x0 = Math.min(...cells.map((c) => c.x)), x1 = Math.max(...cells.map((c) => c.x)) + 1;
    assert.ok(f.x > x0 && f.x < x1 && f.y > y0 && f.y < y1, `${tier}: its middle over the footprint`);
    const skin = Float32Array.from(f.skin); sampleTurtleShell(tr, shell, { z: 0, tier, now: 9000, reduce: false }); assert.deepEqual(Array.from(f.skin), Array.from(skin), 'posed once');
  }
});

test('Close View draws them: their bodies in the frame, no rubble on their footprints, no portal prop at their gates', () => {
  const { g, hulk, shell } = fallen();
  for (const o of [hulk, shell]) for (const c of hulkCells(o.x, o.y)) { const t = g.map.tiles[c.y * 32 + c.x]; assert.ok(t.blocked, 'still walked around'); assert.equal(outdoorOutcrop(t), false, 'no mound of rubble'); }
  const props = outdoorProps(g.map); assert.ok(!props.objects.some((o: any) => o.groveGate || o.shellGate), 'their doors are their bodies\'');
  const plain = fallen().g; for (const o of plain.map.objects) { delete o.groveGate; delete o.shellGate; }
  assert.equal(outdoorProps(plain.map).objects.filter((o: any) => o.kind === 'dungeon').length - props.objects.filter((o: any) => o.kind === 'dungeon').length, 2, 'only those two gates left out');
  assert.ok(outdoorMesh(g.map, {}).verts < outdoorMesh(Object.assign({}, g.map, { tiles: g.map.tiles.map((t: any) => t && (t.belfryHulk || t.turtleShell) ? { ...t, belfryHulk: undefined, turtleShell: undefined } : t) }), {}).verts, 'the footprints\' outcrops are gone');
  for (const quality of ['full', 'balanced', 'low']) withGPU(() => {
    const s = g.save; s.overworldCloseView = true; s.closeView = true; s.closeViewPreset = 'standard'; s.closeViewAutoFollow = false;
    g.paused = false; g.enemies = []; g.player.x = hulk.x; g.player.y = hulk.y + 4; g.player.facing = 'up';
    g.presentation = { effectiveQuality: quality, reduceMotion: false, safeMode: false };
    const screen: any = ctx2d(); screen.canvas = { width: 390, height: 844 }; let T = 1000;
    for (let i = 0; i < 3; i++) { T += 16; render(screen, g, 390, 844, T); }
    const B = closeViewBeasts(), items = B.items.slice(0, B.count), tier = quality === 'balanced' ? 'balanced' : quality === 'low' ? 'low' : 'full';
    const h = items.find((f: any) => f.kind === 'belfryHulk'), sh = items.find((f: any) => f.kind === 'turtleShell');
    assert.ok(h && sh, `${quality}: both drawn (${items.map((f: any) => f.kind)})`);
    assert.ok(items.filter((f: any) => f.kind === 'belfryHulk' || f.kind === 'turtleShell').length <= HULK_CV.max);
    assert.ok(h.mesh.triangles <= BEAST_SLOT.triangles[h.tier] && sh.mesh.triangles <= BEAST_SLOT.triangles[sh.tier], `${quality}: within budget`);
    assert.ok([tier, 'full', 'balanced', 'low'].includes(h.tier));
    const tracks = closeViewHulks().tracks; assert.equal(tracks.size, 2, 'one kept track each');
  });
});
