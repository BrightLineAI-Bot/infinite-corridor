// A smaller spider on the pack (Tim, 2026-12-12: "too big, it crowds the screen"; "no 3D model in Close View"): its sizes come
// from one table; resting it is anchored to her pack in both views (the standard view's sprite anchor by facing, Close View's
// posed pack socket on the far side from the pack's lantern); leading it is about her head's size; Close View's small model draws
// under Reduced Motion and on the low tier; and nothing is allocated per frame.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { Game } from "../src/game.ts";
import { freshSave } from "../src/types.ts";
import { RELIC_SPIDER_SIZE, relicSpiderPresentation, relicSpiderDraw, drawRelicSpider } from "../src/relic-hunter-render.ts";
import { RELIC_SPIDER_MODEL, RELIC_SPIDER_TRIANGLES, relicSpiderTriangles, relicSpiderCloseFrame, relicSpiderCloseState, writeRelicSpiderModel, relicSpiderDecals } from "../src/relic-spider-view.ts";
import { STD_FEMALE } from "../src/renderer.ts";
import { CLOSE_VIEW_PACK_PERCH, CLOSE_VIEW_WAYFARER_KIT } from "../src/close-view-player-forms.ts";
import { decodeCloseViewHero, createHeroPoseState, createHeroFrame, sampleCloseViewHero } from "../src/close-view-hero.ts";
import { MODEL_FLOATS } from "../src/close-view-models.ts";

function world(mode = "perch") {
  const save: any = freshSave(); save.seed = "SPIDER-SIZE";
  const g: any = new Game(save, 0); g.enemies = [];
  Object.assign(g.player, { x: 16, y: 16, facing: "down", hp: 100, lastMoveVector: { x: 0, y: 1 } });
  Object.assign(save.relicHunt.spider, { owned: true, out: true, perched: mode !== "lead" });
  g.relicHunt = { mode, x: 17.2, y: 16.1, hop: 0, phase: .3, glow: 0, strength: 0, face: 1, moving: mode === "lead" ? 1 : 0, deedBeat: 0, deedBeatLen: 1.8, tx: 22, ty: 16, target: mode === "lead" ? {} : null };
  g.presentation = {}; return g;
}
// A canvas stand-in that records the extent of every point drawn (lines, arcs and ellipses by their radii).
function recorder() {
  const b = { x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity, calls: 0, skip: false };
  const at = (x, y, rx = 0, ry = rx) => { if (b.skip) return; b.x0 = Math.min(b.x0, x - rx); b.x1 = Math.max(b.x1, x + rx); b.y0 = Math.min(b.y0, y - ry); b.y1 = Math.max(b.y1, y + ry); };
  const ctx: any = new Proxy({}, { get: (t, k) => k in t ? t[k] : () => { b.calls++; }, set: (t, k, v) => { t[k] = v; return true; } });
  Object.assign(ctx, { moveTo: (x, y) => at(x, y), lineTo: (x, y) => at(x, y), arc: (x, y, r) => at(x, y, r), ellipse: (x, y, rx, ry) => at(x, y, rx, ry) });
  return { ctx, b };
}
const meta = JSON.parse(fs.readFileSync(new URL("../assets/wayfarer/rogue-v2.json", import.meta.url), "utf8"));
const file = fs.readFileSync(new URL("../assets/wayfarer/rogue-v2.bin", import.meta.url));
const asset = decodeCloseViewHero(meta, file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength));
const heroInput = (extra = {}) => ({ nowMs: 100000, reducedMotion: false, x: 3, y: 4, groundZ: .3, liftZ: 0, yaw: 0, height: 1.3776, speed: 0, gaitPhase: 0, action: null, alpha: 1, tint: [1, 1, 1], hitFlash: 0, wayfarerKit: true, ...extra });
function hero(extra = {}) { const s = createHeroPoseState(asset), f = createHeroFrame(asset); assert.equal(sampleCloseViewHero(asset, s, heroInput(extra), f), true); return f; }
function bounds(out, from, to) { const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity]; for (let i = from; i < to; i += MODEL_FLOATS) for (let k = 0; k < 3; k++) { const v = out[i + k]; assert.ok(Number.isFinite(v)); lo[k] = Math.min(lo[k], v); hi[k] = Math.max(hi[k], v); } return { lo, hi }; }

test("sizes come from one frozen data table, smaller than before, the cues sized for reading", () => {
  const Z = RELIC_SPIDER_SIZE; assert.ok(Object.isFrozen(Z) && Object.isFrozen(Z.std) && Object.isFrozen(Z.close) && Object.isFrozen(Z.std.perch.facings));
  assert.ok(Z.std.size <= .22 * .55, "the walker's body is about half its old .22 half-width");
  assert.equal(Z.std.head, STD_FEMALE.head[3], "the measure is her own head in Standard View");
  assert.ok(Z.std.ring.from + Z.std.ring.reach > 3 * Z.std.size, "the ring reaches well past the small body");
  assert.ok(Z.std.glint.lengthMin >= 3 && Z.std.ring.widthMin >= 1 && Z.std.perch.tipMin >= 1, "pixel floors keep the cues visible");
  assert.ok(Z.close.perch < 1 && Z.close.perch > .2, "smaller still on the pack");
  for (const f of ["down", "up", "left", "right"]) assert.ok(Number.isFinite(Z.std.perch.facings[f].x));
  // the drawing reads the table: a bigger size draws a bigger walker
  const g = world("lead"), s = 40, { ctx, b } = recorder(); drawRelicSpider(ctx, g, s, 1000); const w1 = b.x1 - b.x0;
  assert.ok(w1 > 0 && w1 < s * .6, `the walker is ${(w1 / s).toFixed(2)} tiles wide`);
});

test("leading, it is about her head's size: in Standard View and in Close View", () => {
  const g = world("lead"), s = 40, { ctx, b } = recorder(); drawRelicSpider(ctx, g, s, 1000); // no sense: no ring
  const w = (b.x1 - b.x0) / s, h = (b.y1 - b.y0) / s, head = STD_FEMALE.head;
  assert.ok(h > head[3] * .5 && h < head[3] * 1.3, `standard: ${h.toFixed(3)} tiles high against her head's ${head[3]}`);
  assert.ok(w > head[2] * .8 && w < head[2] * 1.6, `standard: ${w.toFixed(3)} tiles wide against her head's ${head[2]}`);
  const out = new Float32Array(RELIC_SPIDER_TRIANGLES * 3 * MODEL_FLOATS);
  assert.ok(relicSpiderCloseFrame(g, null, null, .3, 1000, false, "full"));
  const end = writeRelicSpiderModel(out, 0), B = bounds(out, 0, end), H = RELIC_SPIDER_SIZE.close.head;
  assert.equal(end, relicSpiderTriangles("full") * 3 * MODEL_FLOATS);
  const tall = B.hi[2] - .3; assert.ok(tall > H * .7 && tall < H * 1.3, `Close View: ${tall.toFixed(3)} tiles high against her head's ${H}`);
  assert.ok(B.lo[2] >= .3 - .01, "it stands on the floor");
  assert.ok(Math.hypot((B.lo[0] + B.hi[0]) / 2 - 17.7, (B.lo[1] + B.hi[1]) / 2 - 16.85) < .2, "where it walks (its runtime place)");
  // the same size beside the power suit: it never takes her scale
  const suit = hero({ powerSuit: true }); assert.ok(relicSpiderCloseFrame(g, suit.packReady ? suit.packSocket : null, null, .3, 1016, false, "full")); const e2 = writeRelicSpiderModel(out, 0), B2 = bounds(out, 0, e2);
  assert.ok(Math.abs((B2.hi[2] - B2.lo[2]) - (B.hi[2] - B.lo[2])) < .02, "the walker's size is its own in every form");
});

test("resting, the standard view anchors it to her pack sprite by her facing, and it follows her", () => {
  const g = world("perch"), F = RELIC_SPIDER_SIZE.std.perch;
  for (const facing of ["down", "up", "left", "right"]) {
    g.player.facing = facing; const p = relicSpiderPresentation(g), A = F.facings[facing];
    assert.ok(p.perched); assert.equal(p.x, g.player.x + A.x); assert.ok(Math.abs(p.y - g.player.y) < .01); assert.equal(p.up, F.height);
    const d = relicSpiderDraw({}, g, 32, 1000); assert.equal(d.y > g.player.y, A.front, `${facing}: drawn ${A.front ? "over" : "behind"} her`);
  }
  g.player.facing = "down"; const s = 40, { ctx, b } = recorder(); drawRelicSpider(ctx, g, s, 1000);
  const cx = (g.player.x + .5 + F.facings.down.x) * s, foot = (g.player.y + .82) * s;
  assert.ok(Math.abs((b.x0 + b.x1) / 2 - cx) < s * .1, "on her pack beside her, the side away from the pack's lantern");
  assert.ok(b.y1 < foot - s * .4 && b.y0 > foot - s * (F.height + F.stalk + .2), "up on her back: a small antenna");
  assert.ok((b.x1 - b.x0) < s * .2 && (b.y1 - b.y0) < s * .45, `a few pixels: ${(b.x1 - b.x0).toFixed(1)} × ${(b.y1 - b.y0).toFixed(1)} px at ${s} px a tile`);
  g.player.x += 3; assert.equal(relicSpiderPresentation(g).x, g.player.x + F.facings.down.x, "it rides with her");
  // a jump or a drone's lift carries it: renderer.ts hands it her lift while it rides
  const src = fs.readFileSync(new URL("../src/renderer.ts", import.meta.url), "utf8"); assert.match(src, /relicDraw\?\.perched\) relicDraw\.lift = \(playerDraw\.lift \|\| 0\) \+ \(playerDraw\.jumpLift \|\| 0\)/);
});

test("resting, Close View anchors it to the hero's posed pack, opposite the lantern, and it follows her pose", () => {
  const lantern = CLOSE_VIEW_WAYFARER_KIT.find((p) => p.node === CLOSE_VIEW_PACK_PERCH.node && p.glow > 1 && p.vertices.every((v) => v[0] > .1));
  assert.ok(lantern, "the pack's lantern hangs on its source +X side"); assert.ok(CLOSE_VIEW_PACK_PERCH.standard[0] < 0 && CLOSE_VIEW_PACK_PERCH.suit[0] < 0, "the perch is on the other end");
  const g = world("perch"), out = new Float32Array(RELIC_SPIDER_TRIANGLES * 3 * MODEL_FLOATS);
  for (const [extra, label] of [[{}, "standing"], [{ yaw: Math.PI / 2 }, "turned"], [{ speed: 2.4, gaitPhase: 1.3, nowMs: 100400 }, "walking"], [{ powerSuit: true }, "in the power suit"]] as const) {
    const f = hero(extra), P = f.packSocket, yaw = (extra as any).yaw || 0; assert.ok(f.packReady, label);
    const back = -((P[12] - 3) * Math.cos(yaw) + (P[13] - 4) * Math.sin(yaw)), right = -(P[12] - 3) * Math.sin(yaw) + (P[13] - 4) * Math.cos(yaw), up = P[14] - .3;
    assert.ok(back > .05 && back < .4, `${label}: behind her (${back.toFixed(3)})`); assert.ok(right < -.02, `${label}: on her left, away from the lantern (${right.toFixed(3)})`);
    assert.ok(up > .9 && up < 1.4, `${label}: up on her back (${up.toFixed(3)})`);
    let lo = Infinity, hi = -Infinity; for (let i = 0; i < f.kitVertexCount; i++) { lo = Math.min(lo, f.kitPositionsNormals[i * 6 + 2]); hi = Math.max(hi, f.kitPositionsNormals[i * 6 + 2]); }
    assert.ok(P[14] <= hi + .03 && P[14] > lo, `${label}: on the kit's own pack, not floating over it`);
    assert.ok(relicSpiderCloseFrame(g, P, null, .3, 1000, false, "full"), label); const V: any = relicSpiderCloseState();
    assert.ok(Math.hypot(V.Ox - P[12], V.Oy - P[13], V.Oz - P[14]) < 1e-6, `${label}: its feet on the perch`);
    const end = writeRelicSpiderModel(out, 0), B = bounds(out, 0, end); assert.ok(B.hi[2] - B.lo[2] < RELIC_SPIDER_SIZE.close.height * 1.2, `${label}: small on the pack`);
  }
  const a = hero(), b = hero({ speed: 2.4, gaitPhase: 2.6, nowMs: 100700 }); assert.ok(Math.hypot(a.packSocket[12] - b.packSocket[12], a.packSocket[13] - b.packSocket[13], a.packSocket[14] - b.packSocket[14]) > 1e-4, "the perch moves with her pose");
  // a form drawn natively has no posed pack: it rides by the table's fallback, behind her left shoulder
  assert.ok(relicSpiderCloseFrame(g, null, { x: 3, y: 4, z: .3, yaw: 0, alpha: 1 }, .3, 1000, false, "full")); const V: any = relicSpiderCloseState();
  assert.ok(V.Ox < 3 && V.Oy < 4 && Math.abs(V.Oz - (.3 + RELIC_SPIDER_MODEL.fallback.up)) < 1e-9);
  assert.equal(relicSpiderCloseFrame(g, null, null, .3, 1000, false, "full"), false, "nothing to ride on: not drawn");
});

test("Close View's model draws without throwing under Reduced Motion and on the low tier; its cues stay", () => {
  const out = new Float32Array(RELIC_SPIDER_TRIANGLES * 3 * MODEL_FLOATS); let verts = 0;
  const room = () => {}, DV = () => { verts++; };
  for (const mode of ["perch", "lead"]) for (const [reduce, tier] of [[false, "full"], [true, "full"], [false, "low"], [true, "low"], [false, "balanced"]] as const) {
    const g = world(mode); g.relicHunt.glow = 1; g.relicHunt.deedBeat = 1.6; g.presentation = { reduceMotion: reduce };
    const f = hero({ reducedMotion: reduce });
    assert.doesNotThrow(() => { assert.ok(relicSpiderCloseFrame(g, f.packSocket, null, .3, 1000, reduce, tier)); });
    const end = writeRelicSpiderModel(out, 0); assert.equal(end, relicSpiderTriangles(tier) * 3 * MODEL_FLOATS, `${mode} ${tier}`); bounds(out, 0, end);
    for (let i = 0; i < end; i += MODEL_FLOATS) assert.ok(Math.abs(Math.hypot(out[i + 3], out[i + 4], out[i + 5]) - 1) < 1e-3, "unit normals");
    verts = 0; assert.ok(relicSpiderDecals(room, DV, 1, 0, 1000) >= 12 && verts >= 12, "the lens lit and the ring");
    if (tier === "low") assert.ok(relicSpiderTriangles("low") < relicSpiderTriangles("full"), "the low tier's legs are lighter");
  }
  // Reduced Motion: the legs hold still, the ring stands steady
  const g = world("lead"), a = new Float32Array(out.length), b = new Float32Array(out.length);
  relicSpiderCloseFrame(g, null, null, .3, 1000, true, "full"); writeRelicSpiderModel(a, 0); g.relicHunt.phase += .4; relicSpiderCloseFrame(g, null, null, .3, 1100, true, "full"); writeRelicSpiderModel(b, 0);
  assert.deepEqual(Array.from(a), Array.from(b), "no gait under Reduced Motion");
  relicSpiderCloseFrame(g, null, null, .3, 1200, false, "full"); writeRelicSpiderModel(a, 0); g.relicHunt.phase += .25; relicSpiderCloseFrame(g, null, null, .3, 1216, false, "full"); writeRelicSpiderModel(b, 0);
  assert.notDeepEqual(Array.from(a), Array.from(b), "its legs walk");
  assert.equal(writeRelicSpiderModel(new Float32Array(10), 0), 0, "no room: nothing written");
  // the module is built and precached
  assert.ok(fs.readFileSync(new URL("../scripts/build.mjs", import.meta.url), "utf8").includes("'relic-spider-view'"));
  for (const sw of ["../sw.js", "../proving-ground/sw.js"]) assert.match(fs.readFileSync(new URL(sw, import.meta.url), "utf8"), /\/src\/relic-spider-view\.js\?v=/);
});

test("nothing is allocated per frame: one draw record, one placement, and no allocation in the per-frame code", () => {
  const g = world("lead"), d1 = relicSpiderDraw({}, g, 32, 1000), f1 = d1.fn, d2 = relicSpiderDraw({}, g, 32, 1016); assert.equal(d1, d2); assert.equal(d2.fn, f1);
  const out = new Float32Array(RELIC_SPIDER_TRIANGLES * 3 * MODEL_FLOATS); relicSpiderCloseFrame(g, null, null, .3, 1000, false, "full"); const V: any = relicSpiderCloseState(), legs = V.legs, eye = V.eye;
  for (let i = 0; i < 5; i++) { relicSpiderCloseFrame(g, null, null, .3, 1000 + i * 16, false, "full"); writeRelicSpiderModel(out, 0); relicSpiderDecals(() => {}, () => {}, 1, 0, 1000); }
  assert.equal(relicSpiderCloseState(), V); assert.equal(V.legs, legs); assert.equal(V.eye, eye);
  const src = fs.readFileSync(new URL("../src/relic-spider-view.ts", import.meta.url), "utf8");
  for (const name of ["relicSpiderCloseFrame", "worldOf", "poseLegs", "writeRelicSpiderModel", "segment", "vtx", "quad", "relicSpiderDecals"]) {
    const start = src.indexOf(`function ${name}(`); assert.ok(start >= 0, name); const body = src.slice(start, src.indexOf("\n}\n", start));
    assert.ok(!/\bnew\s|=>|\[\s*\]|\{\s*\}|\.map\(|\.filter\(|\.slice\(|\.concat\(|`/.test(body.replace(/\/\/.*$/gm, "")), `${name} allocates nothing`);
  }
  const rsrc = fs.readFileSync(new URL("../src/relic-hunter-render.ts", import.meta.url), "utf8");
  for (const name of ["relicSpiderPresentation", "drawRelicSpider", "drawPerched", "drawWalker", "senseRing", "deedGlint"]) {
    const start = rsrc.indexOf(`function ${name}(`); const body = rsrc.slice(start, rsrc.indexOf("\n}\n", start));
    assert.ok(!/\bnew\s|=>|\[\s*\]|\.map\(|`/.test(body.replace(/\/\/.*$/gm, "")), `${name} allocates nothing`);
  }
});
