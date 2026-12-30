// The Lynx Engine ridden astride (2026-12-30, Tim: "seated astride the Lynx Engine instead of like riding inside of a tube... almost
// like a horse that he's riding"; "it doesn't really have a cohesive shape"): the saddle on its back between the shoulders and the hips
// in both views, the Close View hero in the astride pose (HERO_SEAT.astride, her ankles out at its stirrups), nothing of her cut in the
// Standard View, the models inside the triangle budget, and the gait still under reduced motion. Presentation only.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MOUNT_BEASTS, FORGED_MOUNT_IDS } from '../src/beast-mounts.ts';
import { FORGE_MOUNTS } from '../src/forge-mounts.ts';
import { LYNX_STD, forgeRiderCut, forgeAstride, FORGE_RIDER_ORDER } from '../src/forge-mounts-render.ts';
import { FORGE_MOUNT_MODELS, FORGE_MOUNT_TRIANGLES, FORGE_VIEW_COLOURS, LYNX_BUILD } from '../src/forge-mounts-view.ts';
import { drawMount, drawMountFront, MOUNT_DRAW } from '../src/beast-mounts-render.ts';
import { MODEL_MAX_VERTICES, modelTriangleCount } from '../src/close-view-models.ts';
import { HERO_SEAT } from '../src/close-view-hero.ts';
import { RIDE_HIP } from '../src/close-view-mount-ride.ts';

const R: any = FORGE_MOUNTS.lynxEngine.rider, SIZE = FORGE_MOUNTS.lynxEngine.size, HERO_H = 1.68 * .82; // close-view.ts input.height
const rgb = (c: number) => [(c >> 16) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255];
// every vertex of a part of colour `c` in the model (model units: its pivot added back)
function verts(kind: string, c: number) { const [r, g, b] = rgb(c), out: number[][] = []; for (const p of (FORGE_MOUNT_MODELS as any)[kind]) for (let i = 0; i < p.mesh.length; i += 9) if (Math.abs(p.mesh[i + 6] - r) < 1e-6 && Math.abs(p.mesh[i + 7] - g) < 1e-6 && Math.abs(p.mesh[i + 8] - b) < 1e-6) out.push([p.mesh[i] + p.px, p.mesh[i + 1], p.mesh[i + 2] + p.pz]); return out; }
function argsCtx() { const nums: number[] = []; const ctx: any = new Proxy({}, { get: (o: any, k: string) => (k in o ? o[k] : (...a: any[]) => { for (const v of a) if (typeof v === 'number') nums.push(Math.round(v * 1000) / 1000); }), set: (o: any, k, v) => { o[k] = v; return true; } }); return { nums, ctx }; }

test('the Lynx Engine is ridden astride: its own row, the other forged mounts still sat down inside theirs', () => {
  assert.equal(R.astride, true); assert.equal(forgeAstride('lynxEngine'), true); assert.equal(forgeAstride('hodback'), false); assert.equal(forgeAstride('littleKeel'), false);
  assert.ok(FORGED_MOUNT_IDS.includes('lynxEngine'));
  assert.ok(!Number.isFinite(forgeRiderCut('lynxEngine')), 'the Standard View cuts nothing of her'); assert.equal(forgeRiderCut('lynxEngine', true), R.card, 'the Close View card (before her model is ready) cut at the seat');
  assert.ok(R.card - R.cardSeat >= R.legs - 1e-9, 'the card\'s cut over her legs');
  assert.deepEqual([...FORGE_RIDER_ORDER.lynxEngine.front], ['flap', 'stirrup']); assert.ok(FORGE_RIDER_ORDER.lynxEngine.behind.includes('saddle') && !FORGE_RIDER_ORDER.lynxEngine.behind.some((k) => /cradle/.test(k)), 'a saddle, no cradle');
  assert.equal(MOUNT_BEASTS.lynxEngine.seat, .74, 'where blows find her: unchanged');
  for (const k of ['volley', 'silverDash', 'shake', 'pounce']) assert.ok((FORGE_MOUNTS.lynxEngine.moves as any)[k], `${k} kept`);
});

test('the Close View model: the saddle over its back between the shoulders and the hips, the hero\'s hips on it, the stirrups at her feet', () => {
  const k = LYNX_BUILD.scale, legs = (FORGE_MOUNT_MODELS as any).lynxEngine.filter((p: any) => Math.abs(p.swing) === 1);
  const fore = Math.min(...legs.filter((p: any) => p.swing === 1).map((p: any) => p.px)), hind = Math.max(...legs.filter((p: any) => p.swing === -1).map((p: any) => p.px));
  assert.ok(hind < 0 && fore > 0, `hips behind (${hind}), shoulders ahead (${fore})`);
  for (const kind of ['lynxEngine', 'lynxEngineLo']) {
    const pad = verts(kind, FORGE_VIEW_COLOURS.lynxEngine.cradle); assert.ok(pad.length > 0, `${kind}: a seat pad`);
    const xs = pad.map((v) => v[0]), top = Math.max(...pad.map((v) => v[2]));
    assert.ok(Math.min(...xs) > hind && Math.max(...xs) < fore, `${kind}: the seat (${Math.min(...xs).toFixed(2)}..${Math.max(...xs).toFixed(2)}) between the hips and the shoulders`);
    assert.ok(Math.min(...xs) < 0 && Math.max(...xs) > 0, `${kind}: over the origin, where she sits`);
    const body = verts(kind, FORGE_VIEW_COLOURS.lynxEngine.brass).filter((v) => Math.abs(v[0]) < .08), back = Math.max(...body.map((v) => v[2]));
    assert.ok(top >= back - 1e-6 && top - back < .06, `${kind}: on its back (seat ${top.toFixed(3)}, back ${back.toFixed(3)})`);
    const hipOver = R.hip - top * SIZE; assert.ok(hipOver > 0 && hipOver <= RIDE_HIP + .03, `${kind}: her hips ${hipOver.toFixed(3)} over the seat`);
  }
  const st = verts('lynxEngine', FORGE_VIEW_COLOURS.lynxEngine.silver).filter((v) => Math.abs(v[1]) > .1 && v[2] < .6); assert.ok(st.length > 0, 'stirrups');
  const out = Math.max(...st.map((v) => Math.abs(v[1]))) * SIZE; assert.ok(Math.abs(out - R.wide * HERO_H) < .05, `the stirrups (${out.toFixed(3)}) where her ankles straddle (${(R.wide * HERO_H).toFixed(3)})`);
  assert.ok(Math.abs(LYNX_BUILD.stirrup.y * k * SIZE - out) < 1e-6);
});

test('the Close View hero uses the astride pose on it (HERO_SEAT.astride: seatWide, never tucked), and climbs on from beside its flank', () => {
  assert.ok(HERO_SEAT.astride && R.wide > 0 && R.step > 0);
  const src = readFileSync(new URL('../src/close-view.ts', import.meta.url), 'utf8');
  assert.match(src, /const forgeHeroAstride = \(g, now = g\.lastUpdateNow \|\| 0\) => \{ const R = FORGE_MOUNTS\[forgeRideShown\(g, now\)\?\.beast\]\?\.rider; return R\?\.astride \? Number\(R\.wide\) \|\| 0 : 0; \};/);
  assert.match(src, /input\.seatTuck = fr > 0 && !A; input\.seatWide = fr > 0 && A \? A : 0; forgeHeroStep\(g, input\);/);
  assert.match(src, /function forgeHeroStep\(g, input/); assert.match(src, /if \(!\(r < \.5\)\) \{ input\.yaw = yaw; return; \}/, 'seated, she faces its way');
  const hero = readFileSync(new URL('../src/close-view-hero.ts', import.meta.url), 'utf8'); assert.match(hero, /A=(?:!C&&)?wide>0&&!tuck\?S\.astride:null/, 'seatPose: astride when wide and not tucked');
});

test('the Standard View: the saddle on its back between shoulder and haunch, her hips on it, her whole figure drawn, the near flap over her leg; the mount animation lowers her onto it', () => {
  assert.ok(LYNX_STD.fore.hip[0] > 0 && LYNX_STD.hind.hip[0] < 0, 'the saddle at x 0, between the shoulder and the haunch');
  const hips = LYNX_STD.seat * SIZE - MOUNT_BEASTS.lynxEngine.seat; assert.ok(hips > .2 && hips < .4, `the seat ${hips.toFixed(2)} tiles over her feet (the rider sprite's hips)`);
  assert.ok(LYNX_STD.seat > LYNX_STD.fore.hip[1] && LYNX_STD.seat > LYNX_STD.hind.hip[1], 'on its back, over the legs\' tops');
  const p = { x: 5, y: 5, facing: 'right', walkPhase: 0 }, a = argsCtx(), info = drawMount(a.ctx, { id: 'x', beast: 'lynxEngine' }, p, 32, 0, 0, true);
  assert.ok(!Number.isFinite(info.clip)); assert.equal(info.up, MOUNT_BEASTS.lynxEngine.seat * 32); const n = a.nums.length; drawMountFront(a.ctx); assert.ok(a.nums.length > n + 20, 'the flap and stirrup over her');
  const anim = { mount: { id: 'x', beast: 'lynxEngine' }, kind: 'up', k: .5, pose: { rider: .5, dx: 0, kneel: 0, squash: 1, alpha: 1, lean: 0 } };
  const full = info.up, half = drawMount(argsCtx().ctx, { id: 'x', beast: 'lynxEngine' }, p, 32, 0, 0, true, null, 'right', null, anim).up; assert.ok(Math.abs(half - full * .5) < 1e-9, 'half way up as she climbs on'); // (drawMount reuses its result)
  MOUNT_DRAW.skipForged = true; try { const c = argsCtx(), card = drawMount(c.ctx, { id: 'x', beast: 'lynxEngine' }, p, 32, 0, 0, true); assert.equal(c.nums.length, 0, 'the Close View draws its model'); assert.ok(Math.abs(card.clip - (5.8 - R.card) * 32) < 1e-9); } finally { MOUNT_DRAW.skipForged = false; }
});

test('the gait (the bound) moves its legs, and reduced motion holds them still; every move still draws', () => {
  const draw = (phase: number, reduce: boolean) => { const a = argsCtx(); drawMount(a.ctx, { id: 'x', beast: 'lynxEngine' }, { x: 5, y: 5, facing: 'right', walkPhase: phase }, 32, 1000, 0, reduce); return a.nums.join(','); };
  assert.notEqual(draw(0, false), draw(.5, false), 'striding'); assert.equal(draw(0, true), draw(.5, true), 'still under reduced motion');
  assert.equal(draw(.3, false), draw(.3, false), 'the same frame drawn the same (nothing kept between frames)');
});

test('the triangle budgets: the full model within the 256-triangle model slot, the Lo under 0.6x of it, both registered', () => {
  assert.equal(MODEL_MAX_VERTICES, 256 * 3);
  assert.ok(FORGE_MOUNT_TRIANGLES.lynxEngine <= 256, `${FORGE_MOUNT_TRIANGLES.lynxEngine}`); assert.ok(FORGE_MOUNT_TRIANGLES.lynxEngineLo < FORGE_MOUNT_TRIANGLES.lynxEngine * .6, `${FORGE_MOUNT_TRIANGLES.lynxEngineLo}`);
  for (const k of ['lynxEngine', 'lynxEngineLo']) assert.equal(modelTriangleCount(k), FORGE_MOUNT_TRIANGLES[k]);
});
