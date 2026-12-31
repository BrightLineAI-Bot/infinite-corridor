// Landscape Pack drawing: high-detail procedural textures for overland geography, cached per (kind, variant, tile
// size) in offscreen canvases, plus per-frame animation (surf, glow) and pseudo-3D elevation: a raised tile's top is
// drawn shifted up by its level and a shaded cliff face fills the drop below it.
import { SEASONS } from "./seasons.js?v=r1563-88c45a92c294";
import { LIFT_PER_LEVEL, safeVoidScarTransition, PALETTE_REGIONS, tileLiftScale, RANGES, rockAlong, rockslideFallTime } from "./landscape.js?v=r1563-88c45a92c294";
import { TREES, canopyBehindTrunk, canopyAboveCrown, canopyRepaint } from "./trees.js?v=r1563-88c45a92c294";
import { DOMAIN_LOOKS, domainKinds, DOMAIN_MELTS } from "./domain-looks.js?v=r1563-88c45a92c294";
import { BIZARRO } from "./strange.js?v=r1563-88c45a92c294"; // the bizarro pockets
import { HOMEWORLD_PAINT, HOMEWORLD_FACE, homeworldFace, homeworldReach, drawHomeworldForm, drawHomeworldSkyline, drawHomeworldPlant } from "./machine-homeworld-render.js?v=r1563-88c45a92c294"; // version 35: the Machine Homeworld

const TAU = Math.PI * 2;
const cache = new Map();
let clock = 0;
export function setLandscapeClock(now) { clock = now / 1000; }
// Release 159: the renderer caches the overworld's static ground in one image per section. While it builds that image
// the animated overlays are left out (staticPass); each frame it then draws only those overlays on top.
let staticPass = false;
export function setLandscapeStaticPass(on) { staticPass = !!on; }
const ANIMATED_KINDS = new Set(["lava", "seaCurrent", "deepOcean", "lakeWater", "toxicWater", "toxicMire", "swampWater", "ocean", "shallows", "glowcap", "fungusFloor", "abyss", "alienMoss", "alienPool", "crystalSpire", "alienPlatform", "geodeCluster", "templePool", "starVoid"]);
// A lethal slot drawn as its own region's shaft (a glacier crevasse, a lunar rille, a marrowworks sump) rather than the violet void.
// Only an `abyss` tile is one: a castle or caldera laid over a slot afterwards keeps the flag on its own ground, which is drawn as itself.
// The Magma Rivers' melt (a `lava` tile marked `magma`) is drawn the same way: once, as `lavaRiver`, not animated each frame.
const slotOf = (t) => t.kind === "abyss" ? (t.crevasse ? "crevasse" : t.rille ? "rille" : t.sump ? "sump" : null) : t.kind === "lava" && t.magma ? "lavaRiver" : null;
export function landscapeTileAnimated(t) { return !!t?.landscape && !!PAINT[t.kind] && ANIMATED_KINDS.has(t.kind) && !slotOf(t); } // a glacier crevasse (a marrowworks sump too; and a lunar rille) is drawn once, in the ground cache
// The screen height a tile's drawing reaches above its own row (its lift, or a Machine Homeworld form's top): the ground cache's headroom (renderer.ts).
export function landscapeTileReach(t, s) { return Math.max(landscapeTileLift(t, s), t?.landscape === "homeworld" ? homeworldReach(t, s, LIFT_PER_LEVEL) : 0); }
export function landscapeTileLift(t, s) { return t?.landscape ? Math.max(0, (t.elev || 0) - (t.slope ? .5 : 0)) * LIFT_PER_LEVEL * tileLiftScale(t) * s : 0; }
export function animateLandscapeTile(ctx, t, x, y, s) { if (landscapeTileAnimated(t) && t.kind !== "skyBridge") animate(ctx, t, x * s, y * s - landscapeTileLift(t, s), s); }
export function landscapeCacheSize() { return cache.size; }
// Release 185 (Tim's probe, 2026-10-18): the overworld drew ~16 ms of ground per frame and the open sea ~20 ms,
// against under 1 ms in a dungeon. The cached ground image is cheap; the cost was the water overlays, one stroke call
// per tile (two per ocean tile), hundreds a frame, each expensive where Firefox draws the canvas on the CPU. Water and
// current lines now go into one path per kind and one stroke; the rest (lava, bubbles, glow, motes) stays per tile.
// `tiles` is a flat list: tile, x, y, tile, x, y, ...
const BATCHED = { ocean: ["#a8dcf088", 1.5], deepOcean: ["#6fa2d055", 1.2], lakeWater: ["#d8f0ff77", 1.2], shallows: ["#ffffff66", 1], seaCurrent: ["#cfefffaa", 1.5] };
export function animateLandscapeTiles(ctx, tiles, s) {
  const groups = {};
  for (let i = 0; i < tiles.length; i += 3) {
    const t = tiles[i];
    if (!landscapeTileAnimated(t) || t.kind === "skyBridge") continue;
    if (BATCHED[t.kind] && (t.kind !== "seaCurrent" || t.current)) (groups[t.kind] ||= []).push(i);
    else animate(ctx, t, tiles[i + 1] * s, tiles[i + 2] * s - landscapeTileLift(t, s), s);
  }
  let sparkles = null;
  for (const kind in groups) {
    const [style, width] = BATCHED[kind];
    ctx.strokeStyle = style; ctx.lineWidth = width; ctx.beginPath();
    for (const i of groups[kind]) {
      const t = tiles[i], px = tiles[i + 1] * s, py = tiles[i + 2] * s - landscapeTileLift(t, s), d = t.detail || 0;
      if (kind === "ocean") {
        for (let k = 0; k < 2; k++) { const y = py + s * (.3 + k * .4) + Math.sin(clock * 1.6 + d + k) * 2; ctx.moveTo(px + 2, y); ctx.quadraticCurveTo(px + s / 2, y - 3, px + s - 2, y); }
        if ((d + Math.floor(clock * 2)) % 9 === 0) (sparkles ||= []).push(px + (d % s), py + s * .5);
      } else if (kind === "deepOcean" || kind === "lakeWater") { const y = py + s * .5 + Math.sin(clock * 1.2 + d) * 2; ctx.moveTo(px + 3, y); ctx.quadraticCurveTo(px + s / 2, y - 3, px + s - 3, y); }
      else if (kind === "shallows") { const y = py + s * .5 + Math.sin(clock * 2 + d) * s * .2; ctx.moveTo(px, y); ctx.lineTo(px + s, y + 1); }
      else { // seaCurrent: streaks flowing with the current
        const f = (clock * 1.1 + d * .07) % 1, { dx, dy } = t.current;
        for (let k = 0; k < 2; k++) { const g = (f + k * .5) % 1, cx = px + s / 2 + dx * (g - .5) * s + (dy ? (k - .5) * s * .4 : 0), cy = py + s / 2 + dy * (g - .5) * s + (dx ? (k - .5) * s * .4 : 0); ctx.moveTo(cx - dx * s * .18, cy - dy * s * .18); ctx.lineTo(cx + dx * s * .18, cy + dy * s * .18); ctx.lineTo(cx + dx * s * .08 - dy * s * .08, cy + dy * s * .08 - dx * s * .08); }
      }
    }
    ctx.stroke();
  }
  if (sparkles) { ctx.fillStyle = "#ffffffcc"; for (let i = 0; i < sparkles.length; i += 2) ctx.fillRect(sparkles[i], sparkles[i + 1], 2, 2); }
}

function rand(seed) { let s = seed >>> 0 || 1; return () => ((s = Math.imul(s ^ (s >>> 15), 2246822519) ^ Math.imul(s ^ (s >>> 13), 3266489917)) >>> 0) / 4294967296; }
// Release 287: the Watcher's sigil (Tim: "the top symbol is a closed eyelid... the eye... the existence of reality... the
// watcher... the slash... coterminous... touching everything... and the symbol below are the tools"). A crescent (the closed
// lid), the eye in its ring with the orbit sweeping through, and the constellation of the tools beneath, crossed by a
// short stroke. Drawn at `alpha` so it reads as carved, not painted; R is the ring radius, s the tile size.
export function watcherSigil(c, cx, cy, R, s, alpha = .5, color = "#b8b0d8") {
  c.save(); c.globalAlpha *= alpha; c.strokeStyle = color; c.fillStyle = color; c.lineWidth = Math.max(1, s * .018);
  c.beginPath(); c.arc(cx, cy, R * .72, 0, Math.PI * 2); c.stroke();
  c.beginPath(); c.ellipse(cx, cy, R * 1.2, R * .34, -.42, Math.PI * 1.05, Math.PI * 2.0); c.stroke(); c.beginPath(); c.ellipse(cx, cy, R * 1.2, R * .34, -.42, 0, Math.PI * .02); c.stroke();
  c.beginPath(); c.moveTo(cx - R * .48, cy); c.quadraticCurveTo(cx, cy - R * .42, cx + R * .48, cy); c.quadraticCurveTo(cx, cy + R * .42, cx - R * .48, cy); c.stroke();
  c.beginPath(); c.arc(cx, cy, R * .15, 0, Math.PI * 2); c.fill();
  c.beginPath(); c.arc(cx - Math.cos(-.42) * R * 1.2, cy - Math.sin(-.42) * R * 1.2 * .9, Math.max(1, R * .12), 0, Math.PI * 2); c.fill();
  const top = cy - R * 1.42; c.beginPath(); c.arc(cx, top, R * .3, Math.PI * .15, Math.PI * .85); c.arc(cx, top - R * .1, R * .3, Math.PI * .8, Math.PI * .2, true); c.closePath(); c.fill();
  const stars = [[cx - R * .42, cy + R * 1.32], [cx + R * .42, cy + R * 1.58], [cx, cy + R * 2.1]]; c.lineWidth = Math.max(.6, s * .01);
  c.beginPath(); stars.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.moveTo(cx + R * .34, cy + R * 1.05); c.lineTo(cx - R * .1, cy + R * 1.71); c.stroke();
  for (const [x, y] of stars) { c.beginPath(); c.arc(x, y, Math.max(.8, s * .02), 0, Math.PI * 2); c.fill(); }
  c.restore();
}
function grad(ctx, x0, y0, x1, y1, stops) { const g = ctx.createLinearGradient(x0, y0, x1, y1); stops.forEach(([o, c]) => g.addColorStop(o, c)); return g; }

// Each painter draws one tile top at (0,0) with size s, deterministic from `r`.
const PAINT = {
  alpineGrass(c, s, r) { c.fillStyle = grad(c, 0, 0, s, s, [[0, "#56684a"], [1, "#43553c"]]); c.fillRect(0, 0, s, s); for (let i = 0; i < 22; i++) { const x = r() * s, y = r() * s; c.strokeStyle = r() < .5 ? "#7c9466aa" : "#2f3d2a99"; c.lineWidth = 1; c.beginPath(); c.moveTo(x, y); c.lineTo(x + (r() - .5) * 3, y - 2 - r() * 4); c.stroke(); } for (let i = 0; i < 3; i++) { c.fillStyle = "#8d8f86"; c.beginPath(); c.ellipse(r() * s, r() * s, 1.5 + r() * 2, 1 + r(), 0, 0, TAU); c.fill(); } },
  mountainRock(c, s, r) { c.fillStyle = grad(c, 0, 0, s, s, [[0, "#7d7f80"], [1, "#5a5d60"]]); c.fillRect(0, 0, s, s); granite(c, s, r); for (let i = 0; i < 4; i++) { c.fillStyle = "#7f9a5c66"; c.beginPath(); c.arc(r() * s, r() * s, 1 + r() * 2.5, 0, TAU); c.fill(); } },
  snowRock(c, s, r) { PAINT.mountainRock(c, s, r); for (let i = 0; i < 4; i++) { const x = r() * s, y = r() * s, w = s * (.25 + r() * .35); c.fillStyle = grad(c, x, y - w * .3, x, y + w * .3, [[0, "#ffffff"], [1, "#c9d8e6"]]); c.beginPath(); c.ellipse(x, y, w, w * .45, r() * .6 - .3, 0, TAU); c.fill(); } },
  snowPeak(c, s, r) { c.fillStyle = grad(c, 0, 0, s, s, [[0, "#ffffff"], [.6, "#e3edf6"], [1, "#bccfe0"]]); c.fillRect(0, 0, s, s); c.strokeStyle = "#a9bfd688"; c.lineWidth = 1; for (let i = 0; i < 4; i++) { const y = r() * s; c.beginPath(); c.moveTo(0, y); c.bezierCurveTo(s * .3, y - 3, s * .7, y + 3, s, y - 1); c.stroke(); } for (let i = 0; i < 6; i++) { c.fillStyle = "#ffffff"; c.fillRect(r() * s, r() * s, 1.5, 1.5); } },
  crag(c, s, r) { c.fillStyle = "#3d4044"; c.fillRect(0, 0, s, s); for (let i = 0; i < 5; i++) { const x = r() * s, h = s * (.4 + r() * .5); c.fillStyle = grad(c, x - 4, 0, x + 4, 0, [[0, "#6c7176"], [1, "#24272a"]]); c.beginPath(); c.moveTo(x - s * .14, s); c.lineTo(x, s - h); c.lineTo(x + s * .14, s); c.fill(); c.fillStyle = "#f2f6fa"; c.beginPath(); c.moveTo(x - s * .04, s - h + s * .1); c.lineTo(x, s - h); c.lineTo(x + s * .04, s - h + s * .1); c.fill(); } },
  mountainTrail(c, s, r) { c.fillStyle = "#6e6253"; c.fillRect(0, 0, s, s); for (let y = 2; y < s; y += s / 4) { c.fillStyle = grad(c, 0, y, 0, y + s / 4, [[0, "#9a8b77"], [1, "#5c5245"]]); c.fillRect(1, y, s - 2, s / 4 - 2); c.fillStyle = "#2c261f88"; c.fillRect(1, y + s / 4 - 2, s - 2, 1.5); } c.fillStyle = "#ffffffaa"; c.fillRect(r() * s * .4, 0, s * .2, 1.5); },
  sand(c, s, r) { c.fillStyle = grad(c, 0, 0, s, s, [[0, "#e2c27f"], [1, "#d1aa66"]]); c.fillRect(0, 0, s, s); ripples(c, s, r, "#b98f4f88"); for (let i = 0; i < 8; i++) { c.fillStyle = r() < .5 ? "#f3dda7" : "#a8834a"; c.fillRect(r() * s, r() * s, 1, 1); } },
  duneFace(c, s, r) { c.fillStyle = grad(c, 0, 0, 0, s, [[0, "#f0d394"], [1, "#b98c4d"]]); c.fillRect(0, 0, s, s); ripples(c, s, r, "#9d7440aa"); },
  duneCrest(c, s, r) { PAINT.sand(c, s, r); c.strokeStyle = "#fff0c8"; c.lineWidth = 2; c.beginPath(); c.moveTo(0, s * .45); c.bezierCurveTo(s * .35, s * .3, s * .65, s * .6, s, s * .4); c.stroke(); },
  mesaTop(c, s, r) { c.fillStyle = "#b5623e"; c.fillRect(0, 0, s, s); for (let y = 3; y < s; y += 4 + r() * 3) { c.fillStyle = r() < .5 ? "#cf7a4f88" : "#8c472c88"; c.fillRect(0, y, s, 2); } granite(c, s, r, "#5e2c1a77"); },
  beach(c, s, r) { c.fillStyle = grad(c, 0, 0, s, s, [[0, "#eedcab"], [1, "#dcc48e"]]); c.fillRect(0, 0, s, s); for (let i = 0; i < 4; i++) { c.fillStyle = ["#f6efe2", "#d39a83", "#b9c8c9"][i % 3]; c.beginPath(); c.ellipse(r() * s, r() * s, 1.6, 1, r() * 3, 0, TAU); c.fill(); } },
  shallows(c, s, r) { c.fillStyle = "#d9c591"; c.fillRect(0, 0, s, s); c.fillStyle = "#3fb3b8aa"; c.fillRect(0, 0, s, s); ripples(c, s, r, "#e8fbfa55"); },
  ocean(c, s, r) { c.fillStyle = grad(c, 0, 0, s, s, [[0, "#1d5a86"], [1, "#123f66"]]); c.fillRect(0, 0, s, s); for (let i = 0; i < 3; i++) { c.fillStyle = "#2c78a855"; c.beginPath(); c.ellipse(r() * s, r() * s, s * .3, s * .08, 0, 0, TAU); c.fill(); } },
  // ---- Diving (W5): the seabed scene
  seabed(c, s, r) { c.fillStyle = grad(c, 0, 0, s, s, [[0, "#3c5a62"], [1, "#2b464e"]]); c.fillRect(0, 0, s, s); for (let i = 0; i < 8; i++) { c.fillStyle = r() < .5 ? "#5d7c7f88" : "#1e333888"; c.beginPath(); c.ellipse(r() * s, r() * s, 1 + r() * 2.5, 1, r() * 3, 0, TAU); c.fill(); } },
  seabedRock(c, s, r) { c.fillStyle = grad(c, 0, 0, s, s, [[0, "#1d2f38"], [1, "#0f1b22"]]); c.fillRect(0, 0, s, s); granite(c, s, r, "#00000088"); for (let i = 0; i < 3; i++) { c.fillStyle = "#6fa58a55"; c.beginPath(); c.arc(r() * s, r() * s, 1 + r() * 2, 0, TAU); c.fill(); } },
  kelp(c, s, r) { PAINT.seabed(c, s, r); for (let i = 0; i < 3; i++) { const x = s * (.2 + r() * .6); c.strokeStyle = r() < .5 ? "#3f8a4a" : "#2f6b3a"; c.lineWidth = 2; c.beginPath(); c.moveTo(x, s); c.bezierCurveTo(x - 4, s * .6, x + 4, s * .4, x, s * .05); c.stroke(); } },
  airVent(c, s, r) { PAINT.seabed(c, s, r); c.fillStyle = grad(c, 0, 0, s, s, [[0, "#bfe9ff55"], [1, "#4f8fb033"]]); c.beginPath(); c.arc(s / 2, s / 2, s * .42, 0, TAU); c.fill(); },
  // ---- Grottoes (W6): Drowned Chapel, Kelp Cathedral, Pearl Trench, Sunken Settlement
  chapelFloor(c, s, r) { c.fillStyle = "#3e5560"; c.fillRect(0, 0, s, s); c.strokeStyle = "#22343c"; c.lineWidth = 1; c.strokeRect(1, 1, s / 2 - 1, s / 2 - 1); c.strokeRect(s / 2, s / 2, s / 2 - 1, s / 2 - 1); c.fillStyle = "#6fa58a44"; c.beginPath(); c.arc(r() * s, r() * s, 2, 0, TAU); c.fill(); },
  chapelWall(c, s, r) { c.fillStyle = grad(c, 0, 0, 0, s, [[0, "#3a4a52"], [1, "#1c262c"]]); c.fillRect(0, 0, s, s); c.fillStyle = "#0e161b"; c.beginPath(); c.arc(s / 2, s * .55, s * .22, Math.PI, 0); c.fillRect(s * .28, s * .55, s * .44, s * .4); c.fill(); },
  kelpWall(c, s, r) { c.fillStyle = "#123020"; c.fillRect(0, 0, s, s); for (let i = 0; i < 6; i++) { const x = r() * s; c.strokeStyle = r() < .5 ? "#2f6b3a" : "#1f4a2a"; c.lineWidth = 3; c.beginPath(); c.moveTo(x, s); c.bezierCurveTo(x - 5, s * .6, x + 5, s * .3, x, 0); c.stroke(); } },
  pearlSand(c, s, r) { c.fillStyle = grad(c, 0, 0, s, s, [[0, "#4f6470"], [1, "#3a4c56"]]); c.fillRect(0, 0, s, s); for (let i = 0; i < 4; i++) { c.fillStyle = "#f4f0ffcc"; c.beginPath(); c.arc(r() * s, r() * s, 1 + r() * 1.6, 0, TAU); c.fill(); } },
  trenchWall(c, s, r) { c.fillStyle = grad(c, 0, 0, s, s, [[0, "#141a26"], [1, "#07090f"]]); c.fillRect(0, 0, s, s); granite(c, s, r, "#2a3550aa"); },
  ruinFloor(c, s, r) { c.fillStyle = "#4a5552"; c.fillRect(0, 0, s, s); c.strokeStyle = "#2b3331"; c.lineWidth = 1; for (let k = 0; k < s; k += s / 3) { c.beginPath(); c.moveTo(0, k); c.lineTo(s, k); c.stroke(); } c.fillStyle = "#6fa58a44"; c.fillRect(r() * s, r() * s, 3, 2); },
  ruinWall(c, s, r) { c.fillStyle = "#2e3634"; c.fillRect(0, 0, s, s); c.fillStyle = "#4a5552"; for (let y = 0; y < s; y += s / 4) for (let x = (y / (s / 4)) % 2 ? 0 : s / 4; x < s; x += s / 2) c.fillRect(x + 1, y + 1, s / 4 - 2, s / 4 - 2); },
  seaCurrent(c, s, r) { PAINT.seabed(c, s, r); c.fillStyle = "#7fd0ff22"; c.fillRect(0, 0, s, s); },
  dock(c, s, r) { c.fillStyle = "#1d5a86"; c.fillRect(0, 0, s, s); for (let k = 0; k < s; k += s / 4) { c.fillStyle = grad(c, 0, k, 0, k + s / 4, [[0, "#a07c52"], [1, "#6e5234"]]); c.fillRect(s * .08, k + 1, s * .84, s / 4 - 2); } c.fillStyle = "#3b2a1c"; for (const q of [.08, .84]) c.fillRect(s * q, 0, s * .08, s); },
  // ---- Waterbodies (landscape version 2): blue, swampy, poison and deep water palettes
  deepOcean(c, s, r) { c.fillStyle = grad(c, 0, 0, s, s, [[0, "#0f3558"], [1, "#071d36"]]); c.fillRect(0, 0, s, s); for (let i = 0; i < 2; i++) { c.fillStyle = "#1c4a7655"; c.beginPath(); c.ellipse(r() * s, r() * s, s * .34, s * .07, 0, 0, TAU); c.fill(); } },
  lakeWater(c, s, r) { c.fillStyle = grad(c, 0, 0, s, s, [[0, "#3b8cc4"], [1, "#2a6f a6".replace(" ", "")]]); c.fillRect(0, 0, s, s); ripples(c, s, r, "#bfe6ff44"); },
  bogGround(c, s, r) { c.fillStyle = grad(c, 0, 0, s, s, [[0, "#4b4a2c"], [1, "#3a3a22"]]); c.fillRect(0, 0, s, s); for (let i = 0; i < 10; i++) { c.strokeStyle = r() < .5 ? "#7d8a4a99" : "#2a2a1699"; c.lineWidth = 1; const x = r() * s, y = r() * s; c.beginPath(); c.moveTo(x, y); c.lineTo(x + (r() - .5) * 3, y - 3 - r() * 4); c.stroke(); } },
  mireWater(c, s, r) { PAINT.bogGround(c, s, r); c.fillStyle = "#4f5d3399"; c.fillRect(0, 0, s, s); ripples(c, s, r, "#a3b07a44"); },
  swampWater(c, s, r) { c.fillStyle = grad(c, 0, 0, s, s, [[0, "#3c4a2e"], [1, "#25301d"]]); c.fillRect(0, 0, s, s); for (let i = 0; i < 3; i++) { c.fillStyle = "#6f8a3a66"; c.beginPath(); c.ellipse(r() * s, r() * s, s * .12, s * .07, r() * 3, 0, TAU); c.fill(); } },
  toxicBog(c, s, r) { c.fillStyle = grad(c, 0, 0, s, s, [[0, "#3d3a3f"], [1, "#2a2630"]]); c.fillRect(0, 0, s, s); for (let i = 0; i < 6; i++) { c.fillStyle = r() < .5 ? "#7cbf3a77" : "#8a4fb066"; c.beginPath(); c.arc(r() * s, r() * s, 1 + r() * 2, 0, TAU); c.fill(); } },
  toxicMire(c, s, r) { PAINT.toxicBog(c, s, r); c.fillStyle = "#6fa52a77"; c.fillRect(0, 0, s, s); ripples(c, s, r, "#d4ff8a44"); },
  toxicWater(c, s, r) { c.fillStyle = grad(c, 0, 0, s, s, [[0, "#5f9a1f"], [1, "#3a5f14"]]); c.fillRect(0, 0, s, s); for (let i = 0; i < 4; i++) { c.fillStyle = "#c6ff6a88"; c.beginPath(); c.arc(r() * s, r() * s, 1 + r() * 2.2, 0, TAU); c.fill(); } },
  alienMoss(c, s, r) { c.fillStyle = grad(c, 0, 0, s, s, [[0, "#2b1d40"], [1, "#1c1430"]]); c.fillRect(0, 0, s, s); for (let i = 0; i < 9; i++) { c.fillStyle = r() < .5 ? "#5a3d8a" : "#3a2a5e"; c.beginPath(); c.arc(r() * s, r() * s, 1 + r() * 2.5, 0, TAU); c.fill(); } for (let i = 0; i < 3; i++) { const x = r() * s, y = r() * s; c.strokeStyle = "#8ef6d0aa"; c.lineWidth = 1; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 3, y - 4, x + 1, y - 7); c.stroke(); } },
  alienPlatform(c, s, r) { c.fillStyle = "#34264f"; c.fillRect(0, 0, s, s); c.fillStyle = grad(c, 0, 0, s, s, [[0, "#b6a2ff"], [1, "#5a4bb3"]]); hexagon(c, s * .5, s * .5, s * .46); c.fill(); c.strokeStyle = "#e9e1ff"; c.lineWidth = 1.5; c.stroke(); c.strokeStyle = "#ffffff55"; hexagon(c, s * .5, s * .5, s * .3); c.stroke(); },
  crystalSpire(c, s, r) { PAINT.alienMoss(c, s, r); for (let i = 0; i < 3; i++) { const x = s * (.25 + i * .25), h = s * (.6 + r() * .35), w = s * .1; c.fillStyle = grad(c, x - w, 0, x + w, 0, [[0, "#fdf2ff"], [.5, "#c08bff"], [1, "#6b3cc0"]]); c.beginPath(); c.moveTo(x - w, s); c.lineTo(x - w * .6, s - h); c.lineTo(x, s - h - w); c.lineTo(x + w * .6, s - h); c.lineTo(x + w, s); c.fill(); } },
  alienPool(c, s, r) { PAINT.alienMoss(c, s, r); c.fillStyle = grad(c, 0, 0, s, s, [[0, "#5ff7d1"], [1, "#1f9c8d"]]); c.beginPath(); c.ellipse(s / 2, s / 2, s * .44, s * .36, 0, 0, TAU); c.fill(); },
  lava(c, s, r) { c.fillStyle = grad(c, 0, 0, s, s, [[0, "#ffdf6a"], [.45, "#ff7a1f"], [1, "#b8250f"]]); c.fillRect(0, 0, s, s); for (let i = 0; i < 5; i++) { c.fillStyle = "#5a1608aa"; c.beginPath(); c.ellipse(r() * s, r() * s, s * (.08 + r() * .12), s * .05, r() * 3, 0, TAU); c.fill(); } },
  volcanicRim(c, s, r) { c.fillStyle = grad(c, 0, 0, s, s, [[0, "#3b302c"], [1, "#1f1816"]]); c.fillRect(0, 0, s, s); granite(c, s, r, "#ff6a2a55"); for (let i = 0; i < 3; i++) { c.fillStyle = "#ff8a3a88"; c.fillRect(r() * s, r() * s, 2, 2); } },
  ashSlope(c, s, r) { c.fillStyle = grad(c, 0, 0, s, s, [[0, "#5a514c"], [1, "#3d3632"]]); c.fillRect(0, 0, s, s); for (let i = 0; i < 14; i++) { c.fillStyle = r() < .5 ? "#7a706a" : "#2a2522"; c.fillRect(r() * s, r() * s, 1.5, 1.5); } granite(c, s, r, "#1c171555"); },
  skyBridge(c, s, r) { c.clearRect(0, 0, s, s); c.fillStyle = "#4b3a29"; for (let k = 0; k < s; k += s / 5) { c.fillStyle = grad(c, k, 0, k + s / 5, 0, [[0, "#9a7a52"], [1, "#6a5236"]]); c.fillRect(k + 1, s * .18, s / 5 - 2, s * .64); } c.strokeStyle = "#d8c49a"; c.lineWidth = 1.5; c.beginPath(); c.moveTo(0, s * .16); c.quadraticCurveTo(s / 2, s * .26, s, s * .16); c.moveTo(0, s * .84); c.quadraticCurveTo(s / 2, s * .94, s, s * .84); c.stroke(); },
  // ---- Underlands (dungeon environments)
  chasmLedge(c, s, r) { c.fillStyle = grad(c, 0, 0, s, s, [[0, "#3f3a40"], [1, "#2a262c"]]); c.fillRect(0, 0, s, s); granite(c, s, r, "#0e0c1088"); },
  chasmWall(c, s, r) { c.fillStyle = grad(c, 0, 0, 0, s, [[0, "#26222a"], [1, "#121014"]]); c.fillRect(0, 0, s, s); granite(c, s, r, "#00000088"); },
  chasmStair(c, s, r) { c.fillStyle = "#2c282e"; c.fillRect(0, 0, s, s); for (let y = 0; y < s; y += s / 4) { c.fillStyle = grad(c, 0, y, 0, y + s / 4, [[0, "#6a6370"], [1, "#3a3540"]]); c.fillRect(2, y + 1, s - 4, s / 4 - 2); } },
  abyss(c, s, r) { c.fillStyle = grad(c, 0, 0, 0, s, [[0, "#1d1636"], [1, "#05030c"]]); c.fillRect(0, 0, s, s); for (let i = 0; i < 6; i++) { c.fillStyle = i % 2 ? "#5b4a9a" : "#2e2654"; c.fillRect(r() * s, r() * s, 1.5, 1.5); } },
  riverStone(c, s, r) { c.fillStyle = grad(c, 0, 0, s, s, [[0, "#3c4648"], [1, "#2b3335"]]); c.fillRect(0, 0, s, s); for (let i = 0; i < 6; i++) { c.fillStyle = r() < .5 ? "#56676a" : "#1f2729"; c.beginPath(); c.ellipse(r() * s, r() * s, 2 + r() * 3, 1.5 + r() * 2, r() * 3, 0, TAU); c.fill(); } },
  riverWall(c, s, r) { c.fillStyle = "#1c2426"; c.fillRect(0, 0, s, s); bricks(c, s, r); c.fillStyle = "#3e6a5f44"; c.fillRect(0, s * .7, s, s * .3); },
  // Release 573: forest floor (moss, needles, a fallen leaf or two), snowfields and frozen lakes.
  forestFloor(c, s, r) { c.fillStyle = grad(c, 0, 0, s, s, [[0, "#2f4a2c"], [1, "#253b24"]]); c.fillRect(0, 0, s, s); for (let i = 0; i < 16; i++) { c.fillStyle = r() < .5 ? "#3d5c35" : "#1d301c"; c.fillRect(r() * s, r() * s, 1 + r() * 2, 1 + r() * 2); } for (let i = 0; i < 2; i++) { c.fillStyle = r() < .5 ? "#7a5a2e" : "#8c6f37"; c.beginPath(); c.ellipse(r() * s, r() * s, s * .06, s * .03, r() * 3, 0, TAU); c.fill(); } },
  snowField(c, s, r) { c.fillStyle = grad(c, 0, 0, s, s, [[0, "#eef4f8"], [1, "#d5e2ec"]]); c.fillRect(0, 0, s, s); for (let i = 0; i < 3; i++) { const x = r() * s, y = r() * s, w = s * (.2 + r() * .3); c.fillStyle = "#c3d3e0aa"; c.beginPath(); c.ellipse(x, y, w, w * .3, 0, 0, TAU); c.fill(); } for (let i = 0; i < 6; i++) { c.fillStyle = "#ffffff"; c.fillRect(r() * s, r() * s, 1, 1); } },
  lakeIce(c, s, r) { c.fillStyle = grad(c, 0, 0, s, s, [[0, "#b9dcef"], [1, "#8fbfd9"]]); c.fillRect(0, 0, s, s); c.strokeStyle = "#ffffffaa"; c.lineWidth = 1; for (let i = 0; i < 2; i++) { const x = r() * s, y = r() * s; c.beginPath(); c.moveTo(x, y); c.lineTo(x + (r() - .5) * s * .8, y + (r() - .5) * s * .5); c.stroke(); } c.fillStyle = "#ffffff55"; c.fillRect(s * .1, s * .15, s * .3, 1); },
  // Release 585: a sky platform: pale cloud-stone, a gold seam round its edge.
  skyPlatform(c, s, r) { c.fillStyle = grad(c, 0, 0, s, s, [[0, "#f4f1ea"], [1, "#d9d3c6"]]); c.fillRect(0, 0, s, s); c.strokeStyle = "#c9a85a"; c.lineWidth = Math.max(1, s * .05); c.strokeRect(1, 1, s - 2, s - 2); for (let i = 0; i < 5; i++) { c.fillStyle = "#ffffff"; c.fillRect(r() * s, r() * s, 1 + r() * 2, 1); } },
  // Release 583: black basalt, and basalt split by a glowing fissure.
  basalt(c, s, r) { c.fillStyle = grad(c, 0, 0, s, s, [[0, "#2c2523"], [1, "#1c1716"]]); c.fillRect(0, 0, s, s); for (let i = 0; i < 10; i++) { c.fillStyle = r() < .5 ? "#3a312e" : "#151110"; c.fillRect(r() * s, r() * s, 1 + r() * 2, 1 + r() * 2); } c.strokeStyle = "#0d0a09"; c.lineWidth = 1; c.beginPath(); c.moveTo(r() * s, 0); c.lineTo(r() * s, s); c.stroke(); },
  basaltFissure(c, s, r) { PAINT.basalt(c, s, r); const x0 = r() * s * .4, x1 = s * .6 + r() * s * .4; c.strokeStyle = "#ff8a2a"; c.lineWidth = Math.max(1.5, s * .08); c.beginPath(); c.moveTo(x0, 0); c.quadraticCurveTo(s * (.3 + r() * .4), s * .5, x1, s); c.stroke(); c.strokeStyle = "#ffd36a88"; c.lineWidth = 1; c.stroke(); },
  // Release 579: moon dust, a crater's bowl and its pale rim.
  fogMoor(c, s, r) { c.fillStyle = grad(c, 0, 0, s, s, [[0, "#7d8781"], [1, "#6c7671"]]); c.fillRect(0, 0, s, s); for (let i = 0; i < 14; i++) { const x = r() * s, y = r() * s; c.strokeStyle = r() < .5 ? "#9aa59d99" : "#4f5a5499"; c.lineWidth = 1; c.beginPath(); c.moveTo(x, y); c.lineTo(x + (r() - .5) * 2, y - 1 - r() * 3); c.stroke(); } }, // release 617: grey heath
  mistPool(c, s, r) { PAINT.fogMoor(c, s, r); c.fillStyle = "#b9c6c455"; c.beginPath(); c.ellipse(s * .5, s * .55, s * .46, s * .32, 0, 0, TAU); c.fill(); c.fillStyle = "#dfe8e633"; c.beginPath(); c.ellipse(s * .45, s * .48, s * .3, s * .16, 0, 0, TAU); c.fill(); },
  moorStone(c, s, r) { PAINT.fogMoor(c, s, r); const x = s * (.35 + r() * .3), lean = (r() - .5) * s * .12; c.fillStyle = "#00000033"; c.beginPath(); c.ellipse(x + s * .06, s * .88, s * .18, s * .06, 0, 0, TAU); c.fill(); c.fillStyle = "#5d625f"; c.beginPath(); c.moveTo(x - s * .12, s * .88); c.lineTo(x - s * .09 + lean, s * .14); c.lineTo(x + s * .08 + lean, s * .1); c.lineTo(x + s * .13, s * .88); c.closePath(); c.fill(); c.fillStyle = "#8a908c66"; c.fillRect(x - s * .06 + lean, s * .2, s * .04, s * .6); },
  pillarGround(c, s, r) { c.fillStyle = grad(c, 0, 0, s, s, [[0, "#c98a5c"], [1, "#b57750"]]); c.fillRect(0, 0, s, s); for (let i = 0; i < 12; i++) { c.fillStyle = r() < .5 ? "#a3663f" : "#dba279"; c.fillRect(r() * s, r() * s, 1 + r() * 2, 1 + r() * 1.5); } if (r() < .4) { c.strokeStyle = "#9a5d3a88"; c.lineWidth = 1; c.beginPath(); const y = r() * s; c.moveTo(0, y); c.lineTo(s, y + (r() - .5) * s * .3); c.stroke(); } }, // release 591
  hoodoo(c, s, r) { PAINT.pillarGround(c, s, r); const x = s * (.38 + r() * .24); c.fillStyle = "#00000033"; c.beginPath(); c.ellipse(x + s * .08, s * .9, s * .22, s * .08, 0, 0, TAU); c.fill(); for (let k = 0; k < 4; k++) { const w = s * (.2 - k * .015 + (k % 2) * .05), y = s * (.88 - k * .2); c.fillStyle = k % 2 ? "#a65f3a" : "#c47a4c"; c.fillRect(x - w, y - s * .2, w * 2, s * .2); c.fillStyle = "#7d4428"; c.fillRect(x - w, y - s * .03, w * 2, s * .03); } c.fillStyle = "#6f5a4c"; c.beginPath(); c.ellipse(x, s * .1, s * .2, s * .07, 0, 0, TAU); c.fill(); }, // release 591: a rock spire with a cap stone
  moonDust(c, s, r) { c.fillStyle = grad(c, 0, 0, s, s, [[0, "#b9bcc3"], [1, "#a3a6ae"]]); c.fillRect(0, 0, s, s); for (let i = 0; i < 14; i++) { c.fillStyle = r() < .5 ? "#8f929a" : "#cfd1d6"; c.fillRect(r() * s, r() * s, 1 + r() * 1.5, 1 + r() * 1.5); } if (r() < .35) { c.strokeStyle = "#8a8d95aa"; c.lineWidth = 1; c.beginPath(); c.arc(r() * s, r() * s, s * (.06 + r() * .08), 0, TAU); c.stroke(); } },
  craterFloor(c, s, r) { c.fillStyle = grad(c, 0, 0, s, s, [[0, "#7c7f87"], [1, "#6b6e76"]]); c.fillRect(0, 0, s, s); for (let i = 0; i < 8; i++) { c.fillStyle = r() < .5 ? "#5f626a" : "#8b8e96"; c.fillRect(r() * s, r() * s, 1 + r() * 2, 1 + r() * 2); } },
  craterRim(c, s, r) { c.fillStyle = grad(c, 0, 0, 0, s, [[0, "#d8dade"], [1, "#a9acb3"]]); c.fillRect(0, 0, s, s); for (let i = 0; i < 6; i++) { c.fillStyle = "#e9eaee"; c.fillRect(r() * s, r() * s * .5, 1 + r() * 2, 1); } },
  frostFloor(c, s, r) { c.fillStyle = grad(c, 0, 0, s, s, [[0, "#cfdde8"], [1, "#9fb4c6"]]); c.fillRect(0, 0, s, s); c.strokeStyle = "#ffffff99"; c.lineWidth = 1; for (let i = 0; i < 3; i++) { const x = r() * s, y = r() * s; c.beginPath(); c.moveTo(x, y); c.lineTo(x + (r() - .5) * s * .6, y + (r() - .5) * s * .6); c.stroke(); } },
  iceWall(c, s, r) { c.fillStyle = grad(c, 0, 0, s, s, [[0, "#8fb6cf"], [1, "#3e6680"]]); c.fillRect(0, 0, s, s); c.fillStyle = "#e9f6ff66"; c.beginPath(); c.moveTo(0, 0); c.lineTo(s * .4, 0); c.lineTo(0, s * .5); c.fill(); },
  iceSpire(c, s, r) { PAINT.frostFloor(c, s, r); for (let i = 0; i < 2; i++) { const x = s * (.35 + i * .3), hh = s * (.7 + r() * .25); c.fillStyle = grad(c, x - 4, 0, x + 4, 0, [[0, "#ffffff"], [1, "#6fa5c8"]]); c.beginPath(); c.moveTo(x - s * .12, s); c.lineTo(x, s - hh); c.lineTo(x + s * .12, s); c.fill(); } },
  ossuary(c, s, r) { c.fillStyle = "#4a4239"; c.fillRect(0, 0, s, s); for (let i = 0; i < 9; i++) { c.fillStyle = r() < .6 ? "#cfc3ad" : "#8c8170"; const x = r() * s, y = r() * s; if (r() < .3) { c.beginPath(); c.arc(x, y, 2.2, 0, TAU); c.fill(); c.fillStyle = "#2a241e"; c.fillRect(x - 1, y - .5, 1, 1); c.fillRect(x + .5, y - .5, 1, 1); } else c.fillRect(x, y, 4 + r() * 3, 1.5); } },
  cryptWall(c, s, r) { c.fillStyle = "#2c2622"; c.fillRect(0, 0, s, s); bricks(c, s, r); for (let i = 0; i < 2; i++) { c.fillStyle = "#cfc3ad"; c.beginPath(); c.arc(s * (.3 + i * .4), s * .5, s * .08, 0, TAU); c.fill(); c.fillStyle = "#16120f"; c.fillRect(s * (.27 + i * .4), s * .47, 2, 2); c.fillRect(s * (.32 + i * .4), s * .47, 2, 2); } },
  // Release 287 (Tim: "a few different versions... clean... weathered, some... broken. The symbol can be faded... more
  // subtle, understated... cracked... an empty tomb"): a coffin is clean, weathered, cracked or opened and empty, chosen by
  // its tile's own seeded paint stream; the Watcher's sigil (watcherSigil) is carved quietly into the lid.
  sarcophagus(c, s, r, variant = 0) {
    PAINT.ossuary(c, s, r); const x0 = s * .18, y0 = s * .08, w = s * .64, h = s * .84;
    const kind = variant < 4 ? "clean" : variant < 7 ? "weathered" : variant < 9 ? "cracked" : "empty"; // of ten: 4, 3, 2, 1
    if (kind === "empty") { c.fillStyle = "#14110e"; c.fillRect(x0, y0, w, h); c.fillStyle = "#2a241e"; c.fillRect(x0 + s * .05, y0 + s * .05, w - s * .1, h - s * .1); c.strokeStyle = "#1e1a16"; c.lineWidth = 1.5; c.strokeRect(x0, y0, w, h); c.save(); c.translate(s * .62, s * .5); c.rotate(.32); c.fillStyle = grad(c, -w / 2, 0, w / 2, 0, [[0, "#6c6458"], [1, "#423c35"]]); c.fillRect(-w / 2, -h / 2, w, h); c.strokeStyle = "#1e1a16"; c.strokeRect(-w / 2, -h / 2, w, h); watcherSigil(c, 0, -h * .06, s * .17, s, .14); c.restore(); return; }
    c.fillStyle = grad(c, 0, 0, s, 0, kind === "weathered" ? [[0, "#6d675d"], [1, "#46413a"]] : [[0, "#7c7468"], [1, "#4c463e"]]); c.fillRect(x0, y0, w, h);
    if (kind === "weathered") for (let k = 0; k < 7; k++) { c.fillStyle = k % 2 ? "#3a352f55" : "#8b846f33"; c.beginPath(); c.arc(x0 + r() * w, y0 + r() * h, s * (.03 + r() * .06), 0, Math.PI * 2); c.fill(); }
    c.strokeStyle = "#1e1a16"; c.lineWidth = 1.5; c.strokeRect(x0, y0, w, h);
    watcherSigil(c, s * .5, s * .44, s * .19, s, kind === "clean" ? .38 : kind === "weathered" ? .18 : .28);
    if (kind === "cracked") { c.strokeStyle = "#17130fcc"; c.lineWidth = Math.max(1, s * .02); c.beginPath(); let x = x0 + w * (.25 + r() * .5), y = y0; c.moveTo(x, y); while (y < y0 + h) { y += s * (.08 + r() * .08); x += s * (r() - .5) * .14; c.lineTo(x, Math.min(y, y0 + h)); } c.stroke(); c.fillStyle = "#4a4239"; c.beginPath(); c.moveTo(x0 + w, y0 + h); c.lineTo(x0 + w - s * .14, y0 + h); c.lineTo(x0 + w, y0 + h - s * .12); c.closePath(); c.fill(); }
    if (kind === "clean" && r() < .35) { c.fillStyle = "#000000aa"; c.fillRect(s * .2, s * .1, s * .6, s * .05); }
  },
  fungusFloor(c, s, r) { c.fillStyle = grad(c, 0, 0, s, s, [[0, "#2a3326"], [1, "#1b2219"]]); c.fillRect(0, 0, s, s); for (let i = 0; i < 6; i++) { c.fillStyle = r() < .5 ? "#7bd8b877" : "#c49be877"; c.beginPath(); c.arc(r() * s, r() * s, 1 + r() * 1.5, 0, TAU); c.fill(); } },
  fungusWall(c, s, r) { c.fillStyle = "#151a14"; c.fillRect(0, 0, s, s); granite(c, s, r, "#00000088"); for (let i = 0; i < 3; i++) { c.fillStyle = "#6fd8b866"; c.beginPath(); c.arc(r() * s, r() * s, 2, 0, TAU); c.fill(); } },
  glowcap(c, s, r) { PAINT.fungusFloor(c, s, r); c.fillStyle = "#d7cfb8"; c.fillRect(s * .44, s * .45, s * .12, s * .5); const cap = grad(c, 0, s * .15, 0, s * .5, [[0, "#9ff2d6"], [1, "#3e9c84"]]); c.fillStyle = cap; c.beginPath(); c.ellipse(s * .5, s * .45, s * .42, s * .25, 0, Math.PI, 0); c.fill(); c.fillStyle = "#ffffff66"; for (let i = 0; i < 4; i++) c.fillRect(s * (.25 + i * .15), s * .32, 2, 2); },
  // ---- Release 299: theme pool 2 (Tim: "different dungeons... different patterns... different floors, it can be like alien").
  // templeMosaic and gratingFloor draw one quarter of a 2x2 motif each (variant = the tile's quarter, set by underlands.ts),
  // so four tiles together make one rosette or one buried gear.
  hiveWall(c, s, r) { c.fillStyle = grad(c, 0, 0, s, s, [[0, "#2c1c44"], [1, "#160e24"]]); c.fillRect(0, 0, s, s); c.strokeStyle = "#7a5cc066"; c.lineWidth = 1; const h = s * .25; for (let row = 0; row < 5; row++) for (let col = 0; col < 4; col++) { hexagon(c, col * h * 1.73 + (row % 2) * h * .87, row * h * 1.5 - h * .5, h); c.stroke(); } c.fillStyle = "#8ef6d044"; for (let i = 0; i < 2; i++) { c.beginPath(); c.arc(r() * s, r() * s, 1.5, 0, TAU); c.fill(); } },
  geodeFloor(c, s, r) { c.fillStyle = grad(c, 0, 0, s, s, [[0, "#3a3346"], [1, "#24202e"]]); c.fillRect(0, 0, s, s); for (let i = 0; i < 4; i++) { const x = r() * s, y = r() * s, k = s * (.08 + r() * .1); c.fillStyle = ["#6b4fa0aa", "#8f6cc8aa", "#4d3a78aa", "#b7a0e888"][i]; c.beginPath(); c.moveTo(x, y - k); c.lineTo(x + k, y + k * .6); c.lineTo(x - k, y + k * .6); c.closePath(); c.fill(); c.strokeStyle = "#e6dcff55"; c.lineWidth = .8; c.stroke(); } granite(c, s, r, "#120e1866"); },
  geodeWall(c, s, r) { c.fillStyle = grad(c, 0, 0, s, s, [[0, "#2a2533"], [1, "#16131c"]]); c.fillRect(0, 0, s, s); granite(c, s, r, "#00000088"); for (let i = 0; i < 4; i++) { const x = r() * s, y = r() * s, k = s * (.05 + r() * .07), a = r() * TAU; c.fillStyle = i % 2 ? "#6b4fa0cc" : "#9a7ad0cc"; c.beginPath(); for (let j = 0; j < 5; j++) { const b = a + j * TAU / 5; c.lineTo(x + Math.cos(b) * k * (j % 2 ? .6 : 1), y + Math.sin(b) * k * (j % 2 ? .6 : 1)); } c.closePath(); c.fill(); } c.strokeStyle = "#8f6cc855"; c.lineWidth = 1; c.beginPath(); c.moveTo(0, r() * s); c.lineTo(s, r() * s); c.stroke(); },
  geodeCluster(c, s, r) { PAINT.geodeFloor(c, s, r); c.fillStyle = "#b48cf033"; c.beginPath(); c.ellipse(s * .5, s * .78, s * .44, s * .2, 0, 0, TAU); c.fill(); const bx = s * .5, by = s * .84;
    for (const i of [0, 4, 1, 3, 2]) { const a = -Math.PI / 2 + (i - 2) * .38 + (r() - .5) * .1, len = s * (.36 + r() * .2) * (i === 2 ? 1.35 : 1), w = s * (i === 2 ? .12 : .09), ux = Math.cos(a), uy = Math.sin(a), nx = -uy * w, ny = ux * w, tx = bx + ux * len, ty = by + uy * len;
      c.fillStyle = "#5b38a8"; c.beginPath(); c.moveTo(bx - nx, by - ny); c.lineTo(tx - nx, ty - ny); c.lineTo(tx + ux * w * 1.4, ty + uy * w * 1.4); c.lineTo(tx, ty); c.lineTo(bx, by); c.closePath(); c.fill(); // shaded face
      c.fillStyle = grad(c, bx, by, tx, ty, [[0, "#8a62d0"], [1, "#e9dcff"]]); c.beginPath(); c.moveTo(bx, by); c.lineTo(tx, ty); c.lineTo(tx + ux * w * 1.4, ty + uy * w * 1.4); c.lineTo(tx + nx, ty + ny); c.lineTo(bx + nx, by + ny); c.closePath(); c.fill(); // lit face
      c.strokeStyle = "#ffffffaa"; c.lineWidth = .8; c.beginPath(); c.moveTo(bx, by); c.lineTo(tx, ty); c.lineTo(tx + ux * w * 1.4, ty + uy * w * 1.4); c.stroke(); } },
  templeMosaic(c, s, r, variant = 0) {
    c.save(); c.beginPath(); c.rect(0, 0, s, s); c.clip();
    c.fillStyle = "#cbbd9c"; c.fillRect(0, 0, s, s); const q = s / 8; for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { c.fillStyle = (x + y) % 2 ? "#d8cbaa" : "#bfb08e"; c.fillRect(x * q + .5, y * q + .5, q - 1, q - 1); }
    const cx = variant & 1 ? 0 : s, cy = variant & 2 ? 0 : s; // the rosette's centre: the corner this tile shares with its three partners
    c.fillStyle = "#2f6f73"; c.beginPath(); c.arc(cx, cy, s * .92, 0, TAU); c.fill(); c.fillStyle = "#cbbd9c"; c.beginPath(); c.arc(cx, cy, s * .8, 0, TAU); c.fill();
    for (let k = 0; k < 16; k++) { const a = k * TAU / 16; c.fillStyle = k % 2 ? "#b8863a" : "#9c3f36"; c.beginPath(); c.ellipse(cx + Math.cos(a) * s * .52, cy + Math.sin(a) * s * .52, s * .2, s * .07, a, 0, TAU); c.fill(); }
    c.fillStyle = "#2f6f73"; c.beginPath(); c.arc(cx, cy, s * .3, 0, TAU); c.fill(); c.fillStyle = "#e2c26a"; c.beginPath(); c.arc(cx, cy, s * .16, 0, TAU); c.fill();
    c.strokeStyle = "#7d6c4c66"; c.lineWidth = 1; c.strokeRect(.5, .5, s - 1, s - 1); c.restore();
  },
  templePillar(c, s, r, variant = 0) { PAINT.templeMosaic(c, s, r, variant); c.fillStyle = "#00000040"; c.beginPath(); c.ellipse(s * .56, s * .58, s * .42, s * .4, 0, 0, TAU); c.fill(); c.fillStyle = "#b9ab8a"; c.fillRect(s * .04, s * .04, s * .92, s * .92); c.strokeStyle = "#6e6046"; c.lineWidth = 1.2; c.strokeRect(s * .04, s * .04, s * .92, s * .92); c.fillStyle = grad(c, s * .15, s * .15, s * .85, s * .85, [[0, "#f6eed8"], [1, "#a8996f"]]); c.beginPath(); c.arc(s * .5, s * .5, s * .38, 0, TAU); c.fill(); c.strokeStyle = "#8a7b58"; for (let k = 0; k < 12; k++) { const a = k * TAU / 12; c.beginPath(); c.moveTo(s * .5 + Math.cos(a) * s * .18, s * .5 + Math.sin(a) * s * .18); c.lineTo(s * .5 + Math.cos(a) * s * .38, s * .5 + Math.sin(a) * s * .38); c.stroke(); } c.fillStyle = "#e2c26a"; c.beginPath(); c.arc(s * .5, s * .5, s * .1, 0, TAU); c.fill(); },
  templePool(c, s, r, variant = 0) { PAINT.templeMosaic(c, s, r, variant); c.fillStyle = "#e2c26a"; c.fillRect(s * .06, s * .06, s * .88, s * .88); c.fillStyle = grad(c, 0, 0, s, s, [[0, "#3f9aa0"], [1, "#1d5a66"]]); c.fillRect(s * .12, s * .12, s * .76, s * .76); ripples(c, s, r, "#d8fbff33"); },
  templeWall(c, s, r) { c.fillStyle = "#8a7a5a"; c.fillRect(0, 0, s, s); bricks(c, s, r); c.fillStyle = "#2f6f73"; c.fillRect(0, s * .4, s, s * .2); c.fillStyle = "#e2c26a"; for (let x = s * .125; x < s; x += s / 4) { c.beginPath(); c.moveTo(x - s * .07, s * .5); c.lineTo(x, s * .43); c.lineTo(x + s * .07, s * .5); c.lineTo(x, s * .57); c.closePath(); c.fill(); } },
  rootFloor(c, s, r) { c.fillStyle = grad(c, 0, 0, s, s, [[0, "#3b3424"], [1, "#2a2418"]]); c.fillRect(0, 0, s, s); for (let i = 0; i < 8; i++) { c.fillStyle = r() < .6 ? "#5f7a3a99" : "#8aa45a77"; c.beginPath(); c.arc(r() * s, r() * s, 1 + r() * 2, 0, TAU); c.fill(); } c.strokeStyle = "#6b4a2c"; c.lineWidth = Math.max(1, s * .04); c.lineCap = "round"; for (let i = 0; i < 2; i++) { const y = r() * s; c.beginPath(); c.moveTo(0, y); c.bezierCurveTo(s * .3, y + (r() - .5) * s * .5, s * .7, y + (r() - .5) * s * .5, s, y + (r() - .5) * s * .3); c.stroke(); } c.lineCap = "butt"; },
  rootWall(c, s, r) { c.fillStyle = "#17120c"; c.fillRect(0, 0, s, s); c.lineCap = "round"; for (let i = 0; i < 6; i++) { c.strokeStyle = i % 2 ? "#5a3e24" : "#7a5634"; c.lineWidth = s * (.08 + r() * .08); const x = r() * s; c.beginPath(); c.moveTo(x, -2); c.bezierCurveTo(x + (r() - .5) * s, s * .35, x + (r() - .5) * s, s * .65, x + (r() - .5) * s * .4, s + 2); c.stroke(); } c.lineCap = "butt"; c.fillStyle = "#6f8a3a55"; c.fillRect(r() * s, r() * s, 3, 2); },
  rootKnot(c, s, r) { PAINT.rootFloor(c, s, r); c.lineCap = "round"; for (let i = 0; i < 5; i++) { const a = i * TAU / 5 + r() * .5; c.strokeStyle = i % 2 ? "#5a3e24" : "#6e4c2c"; c.lineWidth = s * .16; c.beginPath(); c.moveTo(s * .5, s * .5); c.quadraticCurveTo(s * .5 + Math.cos(a + .4) * s * .35, s * .5 + Math.sin(a + .4) * s * .35, s * .5 + Math.cos(a) * s * .75, s * .5 + Math.sin(a) * s * .75); c.stroke(); } c.lineCap = "butt"; c.fillStyle = "#00000040"; c.beginPath(); c.arc(s * .54, s * .56, s * .42, 0, TAU); c.fill(); c.fillStyle = grad(c, s * .15, s * .15, s * .85, s * .85, [[0, "#9a7048"], [1, "#4a321c"]]); c.beginPath(); c.arc(s * .5, s * .5, s * .4, 0, TAU); c.fill(); c.strokeStyle = "#3a2614"; c.lineWidth = 1.2; for (let k = 1; k < 5; k++) { c.beginPath(); c.arc(s * .5 + k * .7, s * .5 - k * .3, s * .08 * k, 0, TAU); c.stroke(); } c.fillStyle = "#6f8a3a88"; c.beginPath(); c.arc(s * .32, s * .3, s * .07, 0, TAU); c.fill(); },
  gratingFloor(c, s, r, variant = 0) {
    c.save(); c.beginPath(); c.rect(0, 0, s, s); c.clip();
    c.fillStyle = "#14110d"; c.fillRect(0, 0, s, s);
    const cx = variant & 1 ? 0 : s, cy = variant & 2 ? 0 : s; c.fillStyle = "#7a5a2a"; c.beginPath(); for (let k = 0; k < 24; k++) { const a = k * TAU / 24, rad = k % 2 ? s * .78 : s * .9; c.lineTo(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad); } c.closePath(); c.fill(); c.fillStyle = "#14110d"; c.beginPath(); c.arc(cx, cy, s * .6, 0, TAU); c.fill(); c.fillStyle = "#7a5a2a"; c.beginPath(); c.arc(cx, cy, s * .22, 0, TAU); c.fill(); for (let k = 0; k < 6; k++) { const a = k * TAU / 6; c.save(); c.translate(cx, cy); c.rotate(a); c.fillRect(0, -s * .05, s * .62, s * .1); c.restore(); }
    c.fillStyle = "#4a4640"; for (let x = 0; x < s; x += s / 6) c.fillRect(x, 0, Math.max(1, s * .05), s); c.fillRect(0, 0, s, s * .07); c.fillRect(0, s * .93, s, s * .07);
    c.fillStyle = "#a89a7a"; for (const [x, y] of [[.06, .03], [.94, .03], [.06, .97], [.94, .97]]) { c.beginPath(); c.arc(s * x, s * y, Math.max(1, s * .025), 0, TAU); c.fill(); }
    c.restore();
  },
  brassWall(c, s, r) { c.fillStyle = grad(c, 0, 0, s, s, [[0, "#8a6a32"], [1, "#4a3618"]]); c.fillRect(0, 0, s, s); c.strokeStyle = "#2a1e0e"; c.lineWidth = 1; c.strokeRect(.5, .5, s / 2 - 1, s - 1); c.strokeRect(s / 2 + .5, .5, s / 2 - 1, s - 1); c.fillStyle = "#d8b878"; for (const x of [.08, .42, .58, .92]) for (const y of [.08, .5, .92]) { c.beginPath(); c.arc(s * x, s * y, Math.max(1, s * .025), 0, TAU); c.fill(); } c.fillStyle = "#3a6a5a55"; c.fillRect(r() * s, r() * s, 4, 3); },
  brassPipe(c, s, r, variant = 0) { PAINT.gratingFloor(c, s, r, variant); const v = variant % 2 === 0; c.save(); if (!v) { c.translate(s, 0); c.rotate(Math.PI / 2); } for (const x of [.3, .66]) { c.fillStyle = grad(c, s * (x - .12), 0, s * (x + .12), 0, [[0, "#5a4220"], [.4, "#e0bc78"], [1, "#4a3418"]]); c.fillRect(s * (x - .12), 0, s * .24, s); c.fillStyle = "#3a2a14"; c.fillRect(s * (x - .15), s * .45, s * .3, s * .08); } c.restore(); c.strokeStyle = "#b8322a"; c.lineWidth = Math.max(1.5, s * .05); c.beginPath(); c.arc(s * .48, s * .5, s * .14, 0, TAU); c.stroke(); c.beginPath(); c.moveTo(s * .34, s * .5); c.lineTo(s * .62, s * .5); c.moveTo(s * .48, s * .36); c.lineTo(s * .48, s * .64); c.stroke(); },
  // ---- Release 305: the Far Sleep (docs/narrative-bible.md, step 4). Pale sleep-meadow, white marble terraces and stairs,
  // sleeper-stones, and starVoid: ground worn so thin the night sky shows through.
  sleepMeadow(c, s, r) { c.fillStyle = grad(c, 0, 0, s, s, [[0, "#7e88b4"], [1, "#646c98"]]); c.fillRect(0, 0, s, s); c.lineWidth = 1; for (let i = 0; i < 12; i++) { const x = r() * s, y = r() * s; c.strokeStyle = r() < .5 ? "#a9b4dcaa" : "#5a6190aa"; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 1.5, y - 2.5, x + (r() - .3) * 2, y - 4 - r() * 3); c.stroke(); } for (let i = 0; i < 4; i++) { c.fillStyle = ["#f6e6ffdd", "#ffe9b8dd", "#d8f4ffdd", "#ffd6ecdd"][i]; const x = r() * s, y = r() * s; for (let k = 0; k < 5; k++) { const a = k * TAU / 5; c.beginPath(); c.arc(x + Math.cos(a) * 1.3, y + Math.sin(a) * 1.3, 1, 0, TAU); c.fill(); } c.fillStyle = "#fff8d0"; c.fillRect(x - .5, y - .5, 1, 1); } },
  dreamMarble(c, s, r) { c.fillStyle = grad(c, 0, 0, s, s, [[0, "#f2eefa"], [1, "#d4cfe4"]]); c.fillRect(0, 0, s, s); c.strokeStyle = "#a89fc4"; c.lineWidth = 1; c.strokeRect(.5, .5, s - 1, s - 1); c.strokeStyle = "#b8b0d088"; for (let i = 0; i < 2; i++) { let x = r() * s, y = 0; c.beginPath(); c.moveTo(x, y); while (y < s) { y += s * .2; x += (r() - .5) * s * .25; c.lineTo(x, y); } c.stroke(); } c.fillStyle = "#c9a8ff33"; c.fillRect(s * .1, s * .1, s * .8, s * .08); },
  dreamStair(c, s, r) { c.fillStyle = "#bdb6d2"; c.fillRect(0, 0, s, s); for (let y = 0; y < s; y += s / 4) { c.fillStyle = grad(c, 0, y, 0, y + s / 4, [[0, "#faf8ff"], [1, "#cfc8e2"]]); c.fillRect(1, y + 1, s - 2, s / 4 - 2); c.fillStyle = "#8f87ad66"; c.fillRect(1, y + s / 4 - 2, s - 2, 1.2); } },
  starVoid(c, s, r) { c.fillStyle = grad(c, 0, 0, s, s, [[0, "#141033"], [1, "#05040f"]]); c.fillRect(0, 0, s, s); for (let i = 0; i < 9; i++) { c.fillStyle = r() < .2 ? "#ffe9b8" : r() < .5 ? "#cfd8ff" : "#8f88c8"; const k = r() < .15 ? 2 : 1.1; c.fillRect(r() * s, r() * s, k, k); } c.strokeStyle = "#b9a8e855"; c.lineWidth = 1; c.beginPath(); c.arc(s * (.2 + r() * .6), s * (.2 + r() * .6), s * .5, 0, .6); c.stroke(); },
  // ---- The Watcher's last life (Tim, 2026-12-30; watcher-floor.ts pageFloor): the Unread Page. Cream stones laid in ruled lines, a
  // dark margin, the unwritten far edge (blank, the white of nothing written), and the carved corner stones (their sigil part inlaid).
  pageStone(c, s, r) { c.fillStyle = grad(c, 0, 0, s, s, [[0, "#f4ecd6"], [1, "#e4d8bb"]]); c.fillRect(0, 0, s, s); c.strokeStyle = "#cbbd9a"; c.lineWidth = 1; c.strokeRect(.5, .5, s - 1, s - 1); c.fillStyle = "#b9a98444"; for (let i = 0; i < 5; i++) c.fillRect(r() * s, r() * s, 1.2, 1.2); },
  pageRule(c, s, r) { PAINT.pageStone(c, s, r); c.fillStyle = "#7f93b8aa"; c.fillRect(0, s * .82, s, Math.max(1, s * .045)); },
  pageMargin(c, s, r) { c.fillStyle = grad(c, 0, 0, s, s, [[0, "#3a3236"], [1, "#272126"]]); c.fillRect(0, 0, s, s); c.strokeStyle = "#1a1518"; c.lineWidth = 1; c.strokeRect(.5, .5, s - 1, s - 1); c.fillStyle = "#b0484a88"; c.fillRect(s * .86, 0, Math.max(1, s * .05), s); c.fillStyle = "#ffffff14"; for (let i = 0; i < 3; i++) c.fillRect(r() * s, r() * s, 2, 1); },
  pageBlank(c, s, r) { c.fillStyle = grad(c, 0, 0, s, s, [[0, "#fffdf6"], [1, "#f3eee2"]]); c.fillRect(0, 0, s, s); c.strokeStyle = "#e6dfcd88"; c.lineWidth = 1; for (let i = 0; i < 3; i++) { const y = r() * s; c.beginPath(); c.moveTo(0, y); c.lineTo(s, y + (r() - .5) * 2); c.stroke(); } },
  pageTool(c, s, r) { c.fillStyle = grad(c, 0, 0, s, s, [[0, "#d8ccb0"], [1, "#a8997a"]]); c.fillRect(0, 0, s, s); c.strokeStyle = "#6f6450"; c.lineWidth = Math.max(1, s * .06); c.strokeRect(s * .06, s * .06, s * .88, s * .88); c.strokeStyle = "#4e4436"; c.lineWidth = Math.max(1.5, s * .07); c.lineCap = "round"; },
  pageToolLid(c, s, r) { PAINT.pageTool(c, s, r); c.beginPath(); c.moveTo(s * .2, s * .48); c.quadraticCurveTo(s * .5, s * .22, s * .8, s * .48); for (let i = 0; i < 5; i++) { const x = s * (.28 + i * .11); c.moveTo(x, s * .42 + Math.abs(i - 2) * s * .03); c.lineTo(x, s * .62); } c.stroke(); },
  pageToolEye(c, s, r) { PAINT.pageTool(c, s, r); c.beginPath(); c.moveTo(s * .18, s * .5); c.quadraticCurveTo(s * .5, s * .2, s * .82, s * .5); c.quadraticCurveTo(s * .5, s * .8, s * .18, s * .5); c.stroke(); c.fillStyle = "#4e4436"; c.beginPath(); c.arc(s * .5, s * .5, s * .09, 0, TAU); c.fill(); },
  pageToolStroke(c, s, r) { PAINT.pageTool(c, s, r); c.beginPath(); c.moveTo(s * .2, s * .74); c.lineTo(s * .8, s * .26); c.stroke(); },
  pageToolTools(c, s, r) { PAINT.pageTool(c, s, r); c.beginPath(); c.moveTo(s * .42, s * .2); c.lineTo(s * .58, s * .46); c.lineTo(s * .46, s * .8); c.moveTo(s * .62, s * .58); c.lineTo(s * .7, s * .7); c.stroke(); },
  sleeperStone(c, s, r) { PAINT.sleepMeadow(c, s, r); c.fillStyle = "#00000044"; c.beginPath(); c.ellipse(s * .56, s * .86, s * .3, s * .1, 0, 0, TAU); c.fill(); c.fillStyle = grad(c, s * .3, 0, s * .7, 0, [[0, "#e8e4f2"], [1, "#9c96b4"]]); c.beginPath(); c.moveTo(s * .32, s * .88); c.lineTo(s * .36, s * .18); c.quadraticCurveTo(s * .5, s * .04, s * .64, s * .18); c.lineTo(s * .68, s * .88); c.closePath(); c.fill(); c.strokeStyle = "#6c6688"; c.lineWidth = 1; c.stroke(); c.strokeStyle = "#7f78a8"; c.lineWidth = Math.max(1, s * .03); c.beginPath(); c.moveTo(s * .42, s * .42); c.quadraticCurveTo(s * .5, s * .36, s * .58, s * .42); c.stroke(); c.beginPath(); c.moveTo(s * .5, s * .5); c.lineTo(s * .5, s * .66); c.stroke(); },
  castleCourt(c, s, r) { flagstones(c, s, r, "#77706a", "#5b5550"); },
  // Canyon craters (canyon.ts): dirt clods ringed by their stability (green safe, yellow strained, red about to cave in),
  // the crater's undrillable rock and its packed floor.
  clodPlain(c, s, r) { PAINT.clodBase(c, s, r); c.strokeStyle = "#00000033"; c.lineWidth = 1; c.strokeRect(.5, .5, s - 1, s - 1); },
  clodGreen(c, s, r) { PAINT.clodBase(c, s, r); c.strokeStyle = "#5fd06a"; c.lineWidth = Math.max(1.5, s * .07); c.strokeRect(s * .08, s * .08, s * .84, s * .84); },
  clodYellow(c, s, r) { PAINT.clodBase(c, s, r); c.strokeStyle = "#f2c94c"; c.lineWidth = Math.max(1.5, s * .07); c.strokeRect(s * .08, s * .08, s * .84, s * .84); c.strokeStyle = "#5a3f1a"; c.lineWidth = 1; c.beginPath(); c.moveTo(s * .3, s * .2); c.lineTo(s * .45, s * .5); c.lineTo(s * .38, s * .78); c.stroke(); },
  clodRed(c, s, r) { PAINT.clodBase(c, s, r); c.strokeStyle = "#ff4a3a"; c.lineWidth = Math.max(2, s * .09); c.strokeRect(s * .08, s * .08, s * .84, s * .84); c.strokeStyle = "#2a1408"; c.lineWidth = 1.2; c.beginPath(); c.moveTo(s * .2, s * .25); c.lineTo(s * .5, s * .5); c.lineTo(s * .8, s * .3); c.moveTo(s * .5, s * .5); c.lineTo(s * .45, s * .85); c.stroke(); },
  clodBase(c, s, r) { c.fillStyle = grad(c, 0, 0, s, s, [[0, "#7a5a3a"], [1, "#4f3822"]]); c.fillRect(0, 0, s, s); for (let i = 0; i < 6; i++) { c.fillStyle = r() < .5 ? "#8e6c48" : "#3e2c1a"; c.beginPath(); c.ellipse(r() * s, r() * s, s * (.06 + r() * .08), s * (.04 + r() * .05), r() * 3, 0, TAU); c.fill(); } },
  craterWall(c, s, r) { c.fillStyle = grad(c, 0, 0, 0, s, [[0, "#3a332e"], [1, "#1c1815"]]); c.fillRect(0, 0, s, s); c.fillStyle = "#00000044"; for (let i = 0; i < 4; i++) c.fillRect(r() * s, r() * s, s * .25, 2); },
  craterFloor(c, s, r) { c.fillStyle = grad(c, 0, 0, s, s, [[0, "#5a4632"], [1, "#43341f"]]); c.fillRect(0, 0, s, s); for (let i = 0; i < 10; i++) { c.fillStyle = r() < .5 ? "#6b5640" : "#33281a"; c.fillRect(r() * s, r() * s, 1 + r() * 2, 1 + r() * 2); } },
  // The ruined arcologies (keeps.ts): cracked concrete with dead neon, dark glass walls, worn stairs.
  arcFloor(c, s, r) { c.fillStyle = grad(c, 0, 0, s, s, [[0, "#5d6066"], [1, "#43464c"]]); c.fillRect(0, 0, s, s); c.strokeStyle = "#2c2e33"; c.lineWidth = 1; c.strokeRect(.5, .5, s - 1, s - 1); c.beginPath(); c.moveTo(r() * s, 0); c.lineTo(r() * s, s * .6); c.lineTo(r() * s, s); c.stroke(); if (r() < .35) { c.fillStyle = r() < .5 ? "#38e0d088" : "#ff4fa888"; c.fillRect(s * .1, s * (.2 + r() * .6), s * .8, 1.5); } },
  arcStair(c, s, r) { c.fillStyle = "#3a3c42"; c.fillRect(0, 0, s, s); for (let y = 0; y < s; y += s / 4) { c.fillStyle = grad(c, 0, y, 0, y + s / 4, [[0, "#8a8e96"], [1, "#55585f"]]); c.fillRect(1, y + 1, s - 2, s / 4 - 2); } c.fillStyle = "#38e0d0aa"; c.fillRect(1, s - 2, s - 2, 1.5); },
  arcWall(c, s, r) { c.fillStyle = grad(c, 0, 0, 0, s, [[0, "#2b3038"], [1, "#15181d"]]); c.fillRect(0, 0, s, s); c.fillStyle = "#4fd6ff33"; for (let i = 0; i < 3; i++) c.fillRect(s * (.15 + i * .28), s * .2, s * .18, s * .5); c.fillStyle = "#00000066"; c.fillRect(0, s * .82, s, s * .18); },
  castleStair(c, s, r) { c.fillStyle = "#4d4844"; c.fillRect(0, 0, s, s); for (let y = 0; y < s; y += s / 3) { c.fillStyle = grad(c, 0, y, 0, y + s / 3, [[0, "#a59c92"], [1, "#6f6861"]]); c.fillRect(2, y + 1, s - 4, s / 3 - 3); } },
  battlement(c, s, r) { flagstones(c, s, r, "#8c847b", "#6c655f"); c.fillStyle = "#3d3936"; for (let x = 0; x < s; x += s / 2) c.fillRect(x + 1, 0, s / 4, s * .14); },
  castleWall(c, s, r) { c.fillStyle = "#5c5650"; c.fillRect(0, 0, s, s); bricks(c, s, r); c.fillStyle = "#3a3632"; for (let x = 0; x < s; x += s / 2) c.fillRect(x, 0, s / 4, s * .18); },
  castleTower(c, s, r) { c.fillStyle = "#4a4541"; c.fillRect(0, 0, s, s); c.fillStyle = grad(c, 0, 0, s, s, [[0, "#9b928a"], [1, "#5b5550"]]); c.beginPath(); c.arc(s / 2, s / 2, s * .46, 0, TAU); c.fill(); c.strokeStyle = "#2c2926"; c.lineWidth = 2; c.stroke(); for (let i = 0; i < 8; i++) { const a = i * TAU / 8; c.fillStyle = "#35312e"; c.fillRect(s / 2 + Math.cos(a) * s * .38 - 2, s / 2 + Math.sin(a) * s * .38 - 2, 4, 4); } },
  castleKeep(c, s, r) { c.fillStyle = grad(c, 0, 0, s, s, [[0, "#6f4a3a"], [1, "#3e281f"]]); c.fillRect(0, 0, s, s); c.strokeStyle = "#2a1a14"; for (let y = 2; y < s; y += 4) { c.beginPath(); c.moveTo(0, y); c.lineTo(s, y); c.stroke(); } c.fillStyle = "#c9a14a"; c.fillRect(s * .45, s * .1, 2, s * .5); c.fillStyle = "#9c2f2f"; c.fillRect(s * .47, s * .1, s * .25, s * .16); },
};
// Release 625: the palette regions' ground, pools and blocks, painted from one colour table: ground (a gradient pair, two
// speckle colours and a mark: "grass" blades, "ribs", "cracks", "facets" or "spots"), pool (fill, sheen) and block (shape and
// its two colours). Painted once into the ground cache like every other tile.
export const PALETTE_PAINT = {
  jungle: { ground: ["#2f6a2a", "#24561f", "#3f8a35", "#1a3f16", "grass"], pool: ["#3d5a2acc", "#7fa86a55"], block: ["roots", "#5b4a30", "#3a2f1d"] },
  biomech: { ground: ["#4c5058", "#3a3d44", "#6b707a", "#24262b", "ribs"], pool: ["#141418dd", "#7a6a9a55"], block: ["spire", "#6a6f78", "#2b2d33"] },
  salt: { ground: ["#e9e5d8", "#d8d2c1", "#ffffff", "#b9b2a0", "cracks"], pool: ["#8fb5b9cc", "#e9fbffaa"], block: ["stack", "#f2efe6", "#bdb6a4"] },
  crystal: { ground: ["#6f8796", "#5a7080", "#a9e4f5", "#3f5260", "facets"], pool: ["#7fd6efbb", "#ffffff88"], block: ["crystal", "#9fe6fa", "#4fa3c4"] },
  fungal: { ground: ["#5c4a5e", "#4a3a4c", "#8a6a8e", "#2f2531", "spots"], pool: ["#9b7aa8aa", "#e3c7f066"], block: ["cap", "#b0567a", "#e9d6c4"] },
  // Release 629: the second batch.
  petrified: { ground: ["#8d8a82", "#77746d", "#b3afa5", "#55524c", "cracks"], pool: ["#cfe3e0bb", "#ffffff77"], block: ["trunk", "#9a958b", "#5f5b54"] },
  savanna: { ground: ["#c9a84a", "#b39239", "#e6cc78", "#8a6d24", "grass"], pool: ["#6f7f55cc", "#c9d9a855"], block: ["acacia", "#4d6a2e", "#5a4024"] },
  reef: { ground: ["#e8c9a8", "#d8b28e", "#fff0dc", "#b48a66", "spots"], pool: ["#3fa8b8cc", "#c9f4ff88"], block: ["coral", "#e46a6a", "#f2a65a"] },
  amber: { ground: ["#b8652a", "#9c5220", "#e39a4a", "#6b3414", "leaves"], pool: ["#6b4a2acc", "#e9b47a55"], block: ["autumn", "#d9822b", "#4a3222"] },
  obsidian: { ground: ["#25232b", "#17161b", "#5a5668", "#0a090c", "facets"], pool: ["#c9ced6dd", "#ffffffaa"], block: ["shard", "#2c2a33", "#6f6a80"] },
};
function paletteGround(c, s, r, P) {
  const [a, b, hi, lo, mark] = P.ground; c.fillStyle = grad(c, 0, 0, s, s, [[0, a], [1, b]]); c.fillRect(0, 0, s, s);
  for (let i = 0; i < 12; i++) { c.fillStyle = r() < .5 ? hi + "88" : lo + "88"; c.fillRect(r() * s, r() * s, 1 + r() * 1.5, 1 + r() * 1.5); }
  c.lineWidth = 1;
  if (mark === "grass") for (let i = 0; i < 10; i++) { const x = r() * s, y = r() * s; c.strokeStyle = hi + "aa"; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + (r() - .5) * 3, y - 2, x + (r() - .5) * 4, y - 3 - r() * 3); c.stroke(); }
  else if (mark === "ribs") { c.strokeStyle = lo + "cc"; for (let y = 2 + r() * 3; y < s; y += 5) { c.beginPath(); c.moveTo(0, y); c.quadraticCurveTo(s * .5, y - 2, s, y); c.stroke(); } c.strokeStyle = hi + "55"; c.beginPath(); c.moveTo(s * .5, 0); c.lineTo(s * .5, s); c.stroke(); }
  else if (mark === "cracks") { c.strokeStyle = lo + "aa"; for (let i = 0; i < 3; i++) { let x = r() * s, y = r() * s; c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 3; k++) { x += (r() - .5) * s * .5; y += (r() - .5) * s * .5; c.lineTo(x, y); } c.stroke(); } }
  else if (mark === "facets") { for (let i = 0; i < 3; i++) { const x = r() * s, y = r() * s, w = s * (.08 + r() * .1); c.fillStyle = hi + "66"; c.beginPath(); c.moveTo(x, y - w); c.lineTo(x + w * .7, y); c.lineTo(x, y + w); c.lineTo(x - w * .7, y); c.fill(); } }
  else if (mark === "leaves") for (let i = 0; i < 9; i++) { c.fillStyle = [hi, lo, "#c43c1c", "#e8b13c"][Math.floor(r() * 4)] + "cc"; c.beginPath(); c.ellipse(r() * s, r() * s, 1.5 + r() * 1.5, 1 + r(), r() * 3, 0, TAU); c.fill(); }
  else if (mark === "spots") for (let i = 0; i < 5; i++) { c.fillStyle = r() < .5 ? hi + "77" : "#e9d6c455"; c.beginPath(); c.arc(r() * s, r() * s, 1 + r() * 2, 0, TAU); c.fill(); }
}
function palettePool(c, s, r, P) { paletteGround(c, s, r, P); const [fill, sheen] = P.pool; c.fillStyle = fill; c.beginPath(); c.ellipse(s * .5, s * .55, s * .46, s * .33, 0, 0, TAU); c.fill(); c.fillStyle = sheen; c.beginPath(); c.ellipse(s * .43, s * .47, s * .26, s * .12, 0, 0, TAU); c.fill(); }
function paletteBlock(c, s, r, P) {
  paletteGround(c, s, r, P); const [shape, a, b] = P.block, x = s * (.38 + r() * .24);
  c.fillStyle = "#00000038"; c.beginPath(); c.ellipse(x + s * .06, s * .9, s * .24, s * .07, 0, 0, TAU); c.fill();
  if (shape === "roots") { c.strokeStyle = b; c.lineWidth = Math.max(2, s * .09); for (let k = -2; k <= 2; k++) { c.beginPath(); c.moveTo(x, s * .2); c.quadraticCurveTo(x + k * s * .08, s * .6, x + k * s * .17, s * .9); c.stroke(); } c.fillStyle = a; c.fillRect(x - s * .1, 0, s * .2, s * .5); }
  else if (shape === "spire") { c.fillStyle = b; c.beginPath(); c.moveTo(x - s * .16, s * .9); c.quadraticCurveTo(x - s * .02, s * .4, x + s * .06, s * .04); c.quadraticCurveTo(x + s * .04, s * .5, x + s * .16, s * .9); c.fill(); c.strokeStyle = a; c.lineWidth = Math.max(1, s * .04); for (let y = s * .3; y < s * .85; y += s * .14) { c.beginPath(); c.moveTo(x - s * .1, y); c.quadraticCurveTo(x, y - s * .05, x + s * .12, y); c.stroke(); } }
  else if (shape === "stack") { for (let k = 0; k < 3; k++) { const w = s * (.24 - k * .05), y = s * (.88 - k * .22); c.fillStyle = k % 2 ? b : a; c.fillRect(x - w, y - s * .2, w * 2, s * .22); } }
  else if (shape === "crystal") { for (const [dx, h, w] of [[-.12, .55, .1], [.02, .8, .12], [.14, .45, .09]]) { const cx = x + dx * s, top = s * (.9 - h); c.fillStyle = a; c.beginPath(); c.moveTo(cx - w * s, s * .9); c.lineTo(cx - w * s * .6, top + s * .1); c.lineTo(cx, top); c.lineTo(cx + w * s * .6, top + s * .1); c.lineTo(cx + w * s, s * .9); c.fill(); c.fillStyle = b; c.beginPath(); c.moveTo(cx, top); c.lineTo(cx + w * s * .6, top + s * .1); c.lineTo(cx + w * s, s * .9); c.lineTo(cx, s * .9); c.fill(); } }
  else if (shape === "trunk") { c.fillStyle = a; c.fillRect(x - s * .12, s * .18, s * .24, s * .72); c.fillStyle = b; c.beginPath(); c.ellipse(x, s * .18, s * .12, s * .05, 0, 0, TAU); c.fill(); c.strokeStyle = b; c.lineWidth = 1; for (let y = s * .3; y < s * .85; y += s * .12) { c.beginPath(); c.moveTo(x - s * .12, y); c.lineTo(x + s * .12, y + s * .03); c.stroke(); } }
  else if (shape === "acacia") { c.strokeStyle = b; c.lineWidth = Math.max(2, s * .07); c.beginPath(); c.moveTo(x, s * .9); c.lineTo(x, s * .45); c.lineTo(x - s * .15, s * .3); c.moveTo(x, s * .45); c.lineTo(x + s * .14, s * .32); c.stroke(); c.fillStyle = a; c.beginPath(); c.ellipse(x, s * .26, s * .42, s * .12, 0, 0, TAU); c.fill(); }
  else if (shape === "coral") { c.strokeStyle = a; c.lineCap = "round"; c.lineWidth = Math.max(2, s * .08); for (const [dx, h] of [[-.14, .45], [0, .65], [.13, .5]]) { c.beginPath(); c.moveTo(x, s * .88); c.quadraticCurveTo(x + dx * s * .5, s * .6, x + dx * s, s * (.88 - h)); c.stroke(); } c.fillStyle = b; for (let k = 0; k < 4; k++) { c.beginPath(); c.arc(x + (r() - .5) * s * .35, s * (.3 + r() * .35), s * .03, 0, TAU); c.fill(); } }
  else if (shape === "autumn") { c.fillStyle = b; c.fillRect(x - s * .05, s * .4, s * .1, s * .5); c.fillStyle = a; for (const [dx, dy, rr] of [[0, .3, .26], [-.15, .4, .17], [.16, .38, .17]]) { c.beginPath(); c.arc(x + dx * s, dy * s, rr * s, 0, TAU); c.fill(); } c.fillStyle = "#f2c14a88"; c.beginPath(); c.arc(x - s * .06, s * .24, s * .1, 0, TAU); c.fill(); }
  else if (shape === "shard") { for (const [dx, h, lean] of [[-.1, .55, -.12], [.06, .75, .08], [.16, .4, .18]]) { const cx = x + dx * s; c.fillStyle = a; c.beginPath(); c.moveTo(cx - s * .07, s * .9); c.lineTo(cx + lean * s, s * (.9 - h)); c.lineTo(cx + s * .07, s * .9); c.fill(); c.strokeStyle = b; c.lineWidth = 1; c.beginPath(); c.moveTo(cx, s * .88); c.lineTo(cx + lean * s * .9, s * (.92 - h)); c.stroke(); } }
  else if (shape === "cap") { c.fillStyle = b; c.fillRect(x - s * .06, s * .45, s * .12, s * .45); c.fillStyle = a; c.beginPath(); c.ellipse(x, s * .42, s * .34, s * .2, 0, Math.PI, TAU); c.fill(); c.fillRect(x - s * .34, s * .4, s * .68, s * .05); c.fillStyle = b; for (let k = 0; k < 4; k++) { c.beginPath(); c.arc(x + (r() - .5) * s * .45, s * (.3 + r() * .08), s * .03, 0, TAU); c.fill(); } }
}
// Release 631: the giant jungle tree's branches (bark, a few leaves) and its crown (a mat of leaves).
PAINT.canopyBranch = (c, s, r) => { c.fillStyle = grad(c, 0, 0, s, s, [[0, "#7a5636"], [1, "#4f3520"]]); c.fillRect(0, 0, s, s); c.strokeStyle = "#3a261655"; c.lineWidth = 1; for (let k = 0; k < 5; k++) { const y = s * (.15 + k * .17) + (r() - .5) * 2; c.beginPath(); c.moveTo(0, y); c.bezierCurveTo(s * .3, y + (r() - .5) * 3, s * .7, y + (r() - .5) * 3, s, y); c.stroke(); } c.fillStyle = "#00000022"; c.fillRect(0, s * .82, s, s * .18); if (r() < .5) { c.fillStyle = "#3f8a35cc"; c.beginPath(); c.ellipse(s * (.2 + r() * .6), s * (.2 + r() * .5), s * .12, s * .06, r() * 3, 0, TAU); c.fill(); } }; // release 637: a bough's grain
PAINT.canopyLeaf = (c, s, r) => { c.fillStyle = "#2f6a28"; c.fillRect(0, 0, s, s); for (let i = 0; i < 10; i++) { c.fillStyle = ["#4f9a3f", "#2c6326", "#6fb85a"][Math.floor(r() * 3)] + "bb"; c.beginPath(); c.ellipse(r() * s, r() * s, 2 + r() * 2, 1 + r(), r() * 3, 0, TAU); c.fill(); } c.fillStyle = "#00000022"; c.fillRect(0, 0, s, s); };
PAINT.canopyTrunk = (c, s, r) => { PAINT.canopyCrown(c, s, r); c.fillStyle = "#00000018"; c.fillRect(0, 0, s, s); };
PAINT.canopyCrown = (c, s, r) => { c.fillStyle = grad(c, 0, 0, s, s, [[0, "#3c7a30"], [1, "#2a5a22"]]); c.fillRect(0, 0, s, s); for (let i = 0; i < 16; i++) { c.fillStyle = ["#4f9a3f", "#2c6326", "#6fb85a", "#1f4a1a"][Math.floor(r() * 4)] + "dd"; c.beginPath(); c.ellipse(r() * s, r() * s, 2 + r() * 3, 1.5 + r() * 2, r() * 3, 0, TAU); c.fill(); } };
// Release 721: the great mushrooms' caps (great-mushrooms.ts), one hue per stand: a domed top, pale spots, a lighter crown.
const CAP_HUES = { capCrimson: ["#cf3a30", "#7e1f1a", "#f6ecdc", "#f0705e", "#e0574a"], capAmber: ["#d9892e", "#8a4f17", "#fbf0d6", "#f3b45e", "#e9a04a"], capViolet: ["#8e55b0", "#4f2d68", "#f1e6f6", "#b98ad6", "#a46cc6"] }; // 722: top, shade, warts, gloss, shoulder
for (const [kind, [top, low, spot]] of Object.entries(CAP_HUES)) PAINT[kind] = (c, s, r) => { c.fillStyle = grad(c, 0, 0, s, s, [[0, top], [1, low]]); c.fillRect(0, 0, s, s); c.fillStyle = "#ffffff14"; c.fillRect(0, 0, s, s * .4); for (let k = 0; k < 3; k++) { c.fillStyle = spot + (r() < .5 ? "ee" : "aa"); c.beginPath(); c.ellipse(r() * s, r() * s, s * (.07 + r() * .07), s * (.05 + r() * .05), r() * 3, 0, TAU); c.fill(); } };
// Terrace Springs (landscape version 21): pale sinter treads with fine flowstone ripples, a brighter scalloped rim at each lip,
// turquoise pools (whole-tile water, so neighbouring pools read as one basin), and hot springs: a deep blue vent with a white
// crust and a breath of steam (painted once, not animated), ringed by orange then yellow mats. All cached textures.
const SINTER = { a: "#f1e9d8", b: "#ddd0b6", ripple: "#c9a77a", rimA: "#fdfaf3", rimB: "#ece3cf", poolA: "#5fe0ea", poolB: "#14a9c4", vent: ["#0f4f7a", "#1f86b0", "#8fe6ee"], mat: ["#e08a2e", "#b8581c", "#f2b45a"], fringe: ["#e8c64e", "#c99f2e", "#f6e08a"] };
const sinterRipples = (c, s, r, col, n = 4) => { c.strokeStyle = col; c.lineWidth = 1; for (let k = 0; k < n; k++) { const y = s * (.15 + k * .22) + (r() - .5) * 3; c.beginPath(); c.moveTo(0, y); for (let x = 0; x <= s; x += s / 4) c.quadraticCurveTo(x + s / 8, y + 2 + r() * 1.5, x + s / 4, y); c.stroke(); } };
PAINT.sinterTerrace = (c, s, r) => { c.fillStyle = grad(c, 0, 0, s, s, [[0, SINTER.a], [1, SINTER.b]]); c.fillRect(0, 0, s, s); sinterRipples(c, s, r, SINTER.ripple + "55"); for (let i = 0; i < 6; i++) { c.fillStyle = r() < .5 ? "#ffffff99" : SINTER.ripple + "66"; c.fillRect(r() * s, r() * s, 1 + r(), 1 + r()); } };
PAINT.sinterRim = (c, s, r) => { c.fillStyle = grad(c, 0, 0, s, s, [[0, SINTER.rimA], [1, SINTER.rimB]]); c.fillRect(0, 0, s, s); sinterRipples(c, s, r, "#d8c7a477", 3); c.fillStyle = "#ffffff"; for (let x = 0; x < s; x += s / 4) { c.beginPath(); c.ellipse(x + s / 8, s * .86, s / 8, s * .07, 0, 0, Math.PI); c.fill(); } };
PAINT.springPool = (c, s, r) => { c.fillStyle = grad(c, 0, 0, s * .3, s, [[0, SINTER.poolA], [1, SINTER.poolB]]); c.fillRect(0, 0, s, s); c.strokeStyle = "#e9fdff66"; c.lineWidth = 1; for (let k = 0; k < 3; k++) { const y = s * (.2 + r() * .6), x = r() * s * .6; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + s * .15, y - 2, x + s * .3, y); c.stroke(); } c.fillStyle = "#ffffff22"; c.beginPath(); c.ellipse(s * (.3 + r() * .4), s * (.3 + r() * .3), s * .2, s * .08, 0, 0, TAU); c.fill(); };
PAINT.springVent = (c, s, r) => { const [deep, mid, rim] = SINTER.vent; c.fillStyle = SINTER.rimA; c.fillRect(0, 0, s, s); const g = c.createRadialGradient(s * .5, s * .52, s * .05, s * .5, s * .52, s * .56); g.addColorStop(0, deep); g.addColorStop(.6, mid); g.addColorStop(.85, rim); g.addColorStop(1, SINTER.rimA); c.fillStyle = g; c.fillRect(0, 0, s, s); c.fillStyle = "#ffffff2e"; for (let k = 0; k < 3; k++) { c.beginPath(); c.arc(s * (.3 + r() * .4), s * (.15 + r() * .3), s * (.1 + r() * .08), 0, TAU); c.fill(); } };
for (const [kind, [a, b, hi]] of [["springMat", SINTER.mat], ["springFringe", SINTER.fringe]]) PAINT[kind] = (c, s, r) => { c.fillStyle = grad(c, 0, 0, s, s, [[0, a], [1, b]]); c.fillRect(0, 0, s, s); c.strokeStyle = hi + "88"; c.lineWidth = 1; for (let k = 0; k < 6; k++) { const x = r() * s, y = r() * s, l = s * (.15 + r() * .2), ang = r() * TAU; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(ang) * l, y + Math.sin(ang) * l); c.stroke(); } c.fillStyle = "#ffffff22"; c.fillRect(0, 0, s, s * .3); };
// The Reckoning Fields (landscape version 23): ink-dark slate, cells of the figure as indigo plates each framed by a hairline of
// cold light (neighbouring cells read as one lit lattice), brighter nodes where every scale of the figure agrees, and black
// monoliths scored with a thin glyph. All cached textures; the lit edge of a raised plate is a static hairline (drawLandscapeTile).
const RULEWORK = { slate: ["#181b29", "#0d0f17"], grid: "#2a3154", cell: ["#222a64", "#141a42"], line: "#7d8cff", node: ["#33409a", "#1e2766"], nodeLine: "#d2d8ff", core: "#eef0ff", stone: ["#10111a", "#04050a"], glyph: "#8f9cff", edge: "#b8c1ffcc" };
PAINT.ruleSlate = (c, s, r) => { const K = RULEWORK; c.fillStyle = grad(c, 0, 0, s, s, [[0, K.slate[0]], [1, K.slate[1]]]); c.fillRect(0, 0, s, s); c.fillStyle = K.grid + "88"; c.fillRect(0, 0, s, 1); c.fillRect(0, 0, 1, s); for (let i = 0; i < 3; i++) { c.fillStyle = r() < .5 ? "#ffffff10" : "#00000030"; c.fillRect(r() * s, r() * s, 1 + r(), 1 + r()); } };
const ruleFrame = (c, s, col, w) => { c.strokeStyle = col; c.lineWidth = w; c.strokeRect(w / 2 + 1, w / 2 + 1, s - w - 2, s - w - 2); };
PAINT.ruleCell = (c, s, r) => { const K = RULEWORK; c.fillStyle = grad(c, 0, 0, s, s, [[0, K.cell[0]], [1, K.cell[1]]]); c.fillRect(0, 0, s, s); ruleFrame(c, s, K.line + "dd", Math.max(1, s * .04)); ruleFrame(c, s * .999, K.line + "33", Math.max(2, s * .12)); c.fillStyle = "#ffffff0c"; c.fillRect(2, 2, s - 4, s * .3); if (r() < .3) { c.fillStyle = K.line + "55"; c.fillRect(s * .45, s * .45, s * .1, s * .1); } };
PAINT.ruleNode = (c, s, r) => { const K = RULEWORK; c.fillStyle = grad(c, 0, 0, s, s, [[0, K.node[0]], [1, K.node[1]]]); c.fillRect(0, 0, s, s); ruleFrame(c, s, K.nodeLine, Math.max(1.2, s * .05)); ruleFrame(c, s, K.nodeLine + "44", Math.max(2.5, s * .16)); c.fillStyle = K.core; const q = s * (.16 + r() * .04); c.fillRect(s / 2 - q / 2, s / 2 - q / 2, q, q); c.fillStyle = K.nodeLine + "66"; c.fillRect(s / 2 - .5, s * .2, 1, s * .6); c.fillRect(s * .2, s / 2 - .5, s * .6, 1); };
PAINT.ruleMonolith = (c, s, r) => { const K = RULEWORK; c.fillStyle = grad(c, 0, 0, s, s, [[0, K.stone[0]], [1, K.stone[1]]]); c.fillRect(0, 0, s, s); c.fillStyle = "#ffffff12"; c.fillRect(0, 0, s, Math.max(1, s * .05)); c.fillStyle = K.glyph + "cc"; const x = s * (.3 + r() * .4); c.fillRect(x, s * .2, 1, s * .6); for (let k = 0; k < 3; k++) { const y = s * (.25 + k * .2 + r() * .05); c.fillRect(x - s * .12 * (k % 2 ? 1 : 0), y, s * .12, 1); } };
// The Rimeglaciers (landscape version 24): glacier ice veined blue, wind-packed firn, moraine gravel streaks, turquoise melt
// pools, snow bridges, serac towers and crevasses (lethal `abyss` tiles marked `crevasse`, painted here as a blue-black slot in
// the ice instead of the violet void, and never animated). All drawn once into the static ground cache.
const RIME = { iceA: "#cfe9f6", iceB: "#9ccbe6", vein: "#6fa8d0", glint: "#ffffff", firnA: "#f7fbfe", firnB: "#e2edf5", drift: "#c9dbe9", gravelA: "#8d8f96", gravelB: "#5f6169", stone: ["#b0aca4", "#4a4c52", "#77777d"], meltA: "#7fe3f2", meltB: "#2aa5cf", bridgeA: "#fbfdff", bridgeB: "#d6e6f1", seracA: "#f2fbff", seracB: "#7fb8dc", seracC: "#3d82b8", slot: ["#2d6f9e", "#0b2238", "#03080f"] };
const iceVeins = (c, s, r, col, n = 3) => { c.strokeStyle = col; c.lineWidth = 1; for (let k = 0; k < n; k++) { let x = r() * s, y = r() * s; c.beginPath(); c.moveTo(x, y); for (let j = 0; j < 3; j++) { x += (r() - .5) * s * .45; y += (r() - .3) * s * .3; c.lineTo(x, y); } c.stroke(); } };
PAINT.glacierIce = (c, s, r) => { c.fillStyle = grad(c, 0, 0, s, s, [[0, RIME.iceA], [1, RIME.iceB]]); c.fillRect(0, 0, s, s); iceVeins(c, s, r, RIME.vein + "88"); c.fillStyle = RIME.glint + "aa"; c.fillRect(s * (.1 + r() * .5), s * (.1 + r() * .3), s * .28, 1); c.fillStyle = "#ffffff55"; for (let k = 0; k < 4; k++) c.fillRect(r() * s, r() * s, 1, 1); };
PAINT.firn = (c, s, r) => { c.fillStyle = grad(c, 0, 0, s, s, [[0, RIME.firnA], [1, RIME.firnB]]); c.fillRect(0, 0, s, s); c.fillStyle = RIME.drift + "aa"; for (let k = 0; k < 3; k++) { c.beginPath(); c.ellipse(r() * s, r() * s, s * (.18 + r() * .2), s * .05, -.3, 0, TAU); c.fill(); } c.fillStyle = "#ffffff"; for (let k = 0; k < 5; k++) c.fillRect(r() * s, r() * s, 1, 1); };
PAINT.moraine = (c, s, r) => { PAINT.glacierIce(c, s, r); c.fillStyle = RIME.gravelB + "66"; c.fillRect(s * .12, 0, s * .76, s); for (let k = 0; k < 16; k++) { const R = s * (.025 + r() * .05); c.fillStyle = RIME.stone[k % 3]; c.beginPath(); c.ellipse(s * (.15 + r() * .7), r() * s, R * 1.3, R, 0, 0, TAU); c.fill(); } };
PAINT.meltPool = (c, s, r) => { c.fillStyle = grad(c, 0, 0, s * .4, s, [[0, RIME.meltA], [1, RIME.meltB]]); c.fillRect(0, 0, s, s); c.strokeStyle = "#e9fdff77"; c.lineWidth = 1; for (let k = 0; k < 2; k++) { const y = s * (.25 + r() * .5), x = r() * s * .5; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + s * .2, y - 2, x + s * .4, y); c.stroke(); } c.fillStyle = "#ffffff30"; c.beginPath(); c.ellipse(s * (.3 + r() * .4), s * (.3 + r() * .3), s * .18, s * .06, 0, 0, TAU); c.fill(); c.fillStyle = "#ffffffaa"; c.fillRect(s * r(), s * r(), 1.5, 1); }; // one sheet of meltwater across its tiles
PAINT.snowBridge = (c, s, r) => { c.fillStyle = grad(c, 0, 0, 0, s, [[0, RIME.slot[1]], [1, RIME.slot[2]]]); c.fillRect(0, 0, s, s); c.fillStyle = grad(c, 0, 0, s, 0, [[0, RIME.bridgeB], [.5, RIME.bridgeA], [1, RIME.bridgeB]]); c.fillRect(s * .08, 0, s * .84, s); c.fillStyle = RIME.drift + "cc"; for (let k = 0; k < 3; k++) c.fillRect(s * (.12 + r() * .6), s * (.1 + k * .3), s * .2, 1.5); c.fillStyle = "#00000033"; c.fillRect(s * .08, 0, 1.5, s); c.fillRect(s * .9, 0, 1.5, s); };
PAINT.serac = (c, s, r) => { PAINT.glacierIce(c, s, r); c.fillStyle = grad(c, 0, 0, s, s, [[0, RIME.seracA], [.55, RIME.seracB], [1, RIME.seracC]]); c.beginPath(); c.moveTo(s * .08, s * .92); c.lineTo(s * .2, s * .18); c.lineTo(s * .46, s * .04); c.lineTo(s * .66, s * .22); c.lineTo(s * .9, s * .12); c.lineTo(s * .94, s * .9); c.closePath(); c.fill(); c.strokeStyle = "#ffffffcc"; c.lineWidth = Math.max(1, s * .04); c.beginPath(); c.moveTo(s * .2, s * .18); c.lineTo(s * .46, s * .04); c.lineTo(s * .66, s * .22); c.stroke(); c.strokeStyle = RIME.seracC + "aa"; c.lineWidth = 1; c.beginPath(); c.moveTo(s * .46, s * .1); c.lineTo(s * (.4 + r() * .2), s * .85); c.stroke(); };
PAINT.crevasse = (c, s, r) => { c.fillStyle = grad(c, 0, 0, 0, s, [[0, RIME.slot[0]], [.45, RIME.slot[1]], [1, RIME.slot[2]]]); c.fillRect(0, 0, s, s); c.fillStyle = "#9fd3f066"; for (let k = 0; k < 4; k++) c.fillRect(r() * s, s * (.05 + r() * .3), 1, s * (.1 + r() * .2)); c.fillStyle = "#ffffffcc"; c.fillRect(0, 0, s, Math.max(1, s * .05)); };
// The Lunar Wastes (landscape version 25): pale cool regolith pocked with tiny craters, dark basalt maria, shaded crater bowls (shadow ice on a cold one's floor),
// bright rims and ejecta rays, trench floors, natural rock bridges over a rille, boulders, a central peak, black monoliths
// (standing, or fallen at the end of their furrow) and deep rilles (lethal `abyss` tiles marked `rille`, painted here as a grey-
// black slot instead of the violet void, and never animated). All drawn once into the static ground cache.
const LUNA = { dustA: "#c6ccd6", dustB: "#a9b0bc", pock: "#8c93a0", glint: "#eef1f6", mareA: "#5f6676", mareB: "#454b58", marePit: "#363b46", bowlA: "#7e8693", bowlB: "#9aa2ae", rimA: "#e3e7ed", rimB: "#b8bfca", ray: "#f1f3f7", trenchA: "#5c6370", trenchB: "#7d8490", rock: ["#8a909b", "#5f6570", "#b3b9c3"], slot: ["#4a505c", "#16181e", "#040406"], mono: ["#1b1d26", "#06070b"], seam: "#9fb4ff" };
const pocks = (c, s, r, n, col, lit) => { for (let k = 0; k < n; k++) { const x = r() * s, y = r() * s, R = s * (.03 + r() * .07); c.strokeStyle = col; c.lineWidth = 1; c.beginPath(); c.arc(x, y, R, .2 * Math.PI, 1.3 * Math.PI); c.stroke(); c.strokeStyle = lit; c.beginPath(); c.arc(x, y, R, 1.3 * Math.PI, 2.2 * Math.PI); c.stroke(); } };
PAINT.regolith = (c, s, r) => { c.fillStyle = grad(c, 0, 0, s, s, [[0, LUNA.dustA], [1, LUNA.dustB]]); c.fillRect(0, 0, s, s); for (let k = 0; k < 16; k++) { c.fillStyle = r() < .5 ? LUNA.pock : LUNA.glint; c.fillRect(r() * s, r() * s, 1 + r(), 1 + r()); } pocks(c, s, r, 1 + Math.floor(r() * 2), LUNA.pock + "cc", LUNA.glint + "aa"); };
PAINT.mareBasalt = (c, s, r) => { c.fillStyle = grad(c, 0, 0, s, s, [[0, LUNA.mareA], [1, LUNA.mareB]]); c.fillRect(0, 0, s, s); for (let k = 0; k < 12; k++) { c.fillStyle = r() < .6 ? LUNA.marePit : "#7a8191"; c.fillRect(r() * s, r() * s, 1 + r(), 1); } if (r() < .45) pocks(c, s, r, 1, LUNA.marePit, "#8a91a088"); };
PAINT.craterBowl = (c, s, r) => { c.fillStyle = grad(c, 0, 0, s, s, [[0, LUNA.bowlA], [1, LUNA.bowlB]]); c.fillRect(0, 0, s, s); c.fillStyle = "#00000018"; c.fillRect(0, 0, s, s * .35); for (let k = 0; k < 8; k++) { c.fillStyle = r() < .5 ? LUNA.pock : "#b4bbc6"; c.fillRect(r() * s, r() * s, 1 + r(), 1 + r()); } };
PAINT.shadowIce = (c, s, r) => { PAINT.craterBowl(c, s, r); c.fillStyle = "#d6e8f6c0"; c.fillRect(0, 0, s, s); c.strokeStyle = "#9cc3e0aa"; c.lineWidth = 1; for (let k = 0; k < 3; k++) { let x = r() * s, y = r() * s; c.beginPath(); c.moveTo(x, y); for (let j = 0; j < 3; j++) { x += (r() - .5) * s * .4; y += (r() - .5) * s * .4; c.lineTo(x, y); } c.stroke(); } c.fillStyle = "#ffffff"; for (let k = 0; k < 5; k++) c.fillRect(r() * s, r() * s, 1, 1); }; // ice that never sees the sun, on a cold crater's floor
PAINT.lunarRim = (c, s, r) => { c.fillStyle = grad(c, 0, 0, 0, s, [[0, LUNA.rimA], [1, LUNA.rimB]]); c.fillRect(0, 0, s, s); c.fillStyle = "#ffffffaa"; for (let k = 0; k < 5; k++) c.fillRect(r() * s, r() * s * .5, 1 + r() * 2.5, 1); c.fillStyle = LUNA.rock[1] + "88"; for (let k = 0; k < 4; k++) { c.beginPath(); c.ellipse(r() * s, s * (.4 + r() * .55), s * (.02 + r() * .04), s * .025, 0, 0, TAU); c.fill(); } };
PAINT.ejectaRay = (c, s, r) => { PAINT.regolith(c, s, r); c.fillStyle = LUNA.ray + "b3"; c.fillRect(0, 0, s, s); c.fillStyle = "#ffffff"; for (let k = 0; k < 7; k++) c.fillRect(r() * s, r() * s, 1 + r() * 2, 1); c.fillStyle = LUNA.rock[2]; for (let k = 0; k < 3; k++) c.fillRect(r() * s, r() * s, 1.5, 1.5); };
PAINT.rilleFloor = (c, s, r) => { c.fillStyle = grad(c, 0, 0, s, s, [[0, LUNA.trenchA], [1, LUNA.trenchB]]); c.fillRect(0, 0, s, s); c.fillStyle = "#00000026"; c.fillRect(0, 0, s, s * .22); for (let k = 0; k < 6; k++) { const R = s * (.03 + r() * .05); c.fillStyle = LUNA.rock[k % 3]; c.beginPath(); c.ellipse(r() * s, r() * s, R * 1.3, R, 0, 0, TAU); c.fill(); } };
PAINT.rilleBridge = (c, s, r) => { c.fillStyle = grad(c, 0, 0, 0, s, [[0, LUNA.slot[1]], [1, LUNA.slot[2]]]); c.fillRect(0, 0, s, s); c.fillStyle = grad(c, 0, 0, s, 0, [[0, LUNA.dustB], [.5, LUNA.dustA], [1, LUNA.dustB]]); c.beginPath(); c.moveTo(s * .06, 0); c.lineTo(s * .94, 0); c.quadraticCurveTo(s * .84, s * .5, s * .94, s); c.lineTo(s * .06, s); c.quadraticCurveTo(s * .16, s * .5, s * .06, 0); c.fill(); c.fillStyle = LUNA.pock; for (let k = 0; k < 6; k++) c.fillRect(s * (.2 + r() * .6), r() * s, 1 + r(), 1); c.fillStyle = "#00000044"; c.fillRect(s * .12, 0, 1.5, s); c.fillRect(s * .86, 0, 1.5, s); };
PAINT.lunarBoulder = (c, s, r) => { PAINT.regolith(c, s, r); c.fillStyle = "#00000040"; c.beginPath(); c.ellipse(s * .58, s * .78, s * .36, s * .12, 0, 0, TAU); c.fill(); c.fillStyle = grad(c, 0, 0, s, s, [[0, LUNA.rock[2]], [.5, LUNA.rock[0]], [1, LUNA.rock[1]]]); c.beginPath(); c.moveTo(s * .16, s * .72); c.lineTo(s * .22, s * .34); c.lineTo(s * .48, s * .16); c.lineTo(s * .78, s * .3); c.lineTo(s * .86, s * .66); c.lineTo(s * .6, s * .82); c.closePath(); c.fill(); c.fillStyle = "#ffffff55"; c.fillRect(s * .3, s * .28, s * .22, 1.5); };
PAINT.craterMount = (c, s, r) => { PAINT.craterBowl(c, s, r); c.fillStyle = grad(c, 0, 0, s, s, [[0, LUNA.rimA], [.6, LUNA.rock[0]], [1, LUNA.rock[1]]]); c.beginPath(); c.moveTo(s * .06, s * .9); c.lineTo(s * .34, s * .3); c.lineTo(s * .5, s * .08); c.lineTo(s * .66, s * .34); c.lineTo(s * .94, s * .9); c.closePath(); c.fill(); c.strokeStyle = "#ffffffaa"; c.lineWidth = Math.max(1, s * .035); c.beginPath(); c.moveTo(s * .34, s * .3); c.lineTo(s * .5, s * .08); c.stroke(); };
PAINT.lunarMonolith = (c, s, r) => { PAINT.regolith(c, s, r); c.fillStyle = "#00000055"; c.fillRect(s * .3, s * .78, s * .62, s * .12); c.fillStyle = grad(c, 0, 0, s, 0, [[0, LUNA.mono[0]], [1, LUNA.mono[1]]]); c.fillRect(s * .3, s * .06, s * .4, s * .82); c.fillStyle = "#ffffff1c"; c.fillRect(s * .3, s * .06, s * .06, s * .82); c.fillStyle = LUNA.seam + "55"; c.fillRect(s * (.42 + r() * .14), s * .16, 1, s * .6); };
PAINT.fallenMonolith = (c, s, r) => { PAINT.craterBowl(c, s, r); c.fillStyle = "#00000055"; c.fillRect(s * .08, s * .62, s * .86, s * .16); c.save(); c.translate(s / 2, s / 2); c.rotate(-.32); c.fillStyle = grad(c, -s * .42, 0, s * .42, 0, [[0, LUNA.mono[0]], [1, LUNA.mono[1]]]); c.fillRect(-s * .44, -s * .16, s * .88, s * .3); c.fillStyle = "#ffffff1c"; c.fillRect(-s * .44, -s * .16, s * .88, s * .05); c.fillStyle = LUNA.seam + "44"; c.fillRect(-s * .3, -s * .02, s * .5, 1); c.restore(); c.fillStyle = LUNA.ray + "aa"; for (let k = 0; k < 6; k++) c.fillRect(r() * s, s * (.75 + r() * .2), 1.5, 1); };
PAINT.rille = (c, s, r) => { c.fillStyle = grad(c, 0, 0, 0, s, [[0, LUNA.slot[0]], [.4, LUNA.slot[1]], [1, LUNA.slot[2]]]); c.fillRect(0, 0, s, s); c.fillStyle = "#8a90a055"; for (let k = 0; k < 4; k++) c.fillRect(r() * s, s * (.05 + r() * .25), 1, s * (.08 + r() * .18)); c.fillStyle = "#d9dee6bb"; c.fillRect(0, 0, s, Math.max(1, s * .05)); };
// The Marrowworks (landscape version 26): a buried engine of bone and plate. Verdigris plates overlapping like scales with
// rivet-like nodes, dark ribbed gutters, ivory rib crests striated along their length, vertebral causeway discs with their side
// processes, glowing ichor, sinew bridges strung over a shaft, rib-tip tusks, segmented conduits, vents and sumps (lethal `abyss`
// tiles marked `sump`, painted here as a ribbed shaft with a faint glow far down instead of the violet void, never animated). All
// drawn once into the static ground cache.
const MARROWK = { plateA: "#4a6a63", plateB: "#2f4542", seam: "#16211f", node: "#9fb8a8", gutterA: "#2c3d3f", gutterB: "#1a2526", groove: "#0e1516", boneA: "#efe5c8", boneB: "#c2b48f", pore: "#8f8164", ichorA: "#5fe6c0", ichorB: "#1f8f76", sinew: ["#b8705c", "#7d3f35", "#e0a08a"], pipe: ["#9a7650", "#5a4128", "#c99a64"], shaft: ["#22302f", "#0b1111", "#020404"], glow: "#4fd6b0" };
const plates = (c, s, r, n) => { for (let k = 0; k < n; k++) { const x = r() * s, y = r() * s, R = s * (.28 + r() * .18); c.strokeStyle = MARROWK.seam + "cc"; c.lineWidth = Math.max(1, s * .035); c.beginPath(); c.arc(x, y, R, .15 * Math.PI, .85 * Math.PI); c.stroke(); c.strokeStyle = "#ffffff1c"; c.lineWidth = 1; c.beginPath(); c.arc(x, y - 1, R, .2 * Math.PI, .8 * Math.PI); c.stroke(); } };
PAINT.marrowPlate = (c, s, r) => { c.fillStyle = grad(c, 0, 0, s, s, [[0, MARROWK.plateA], [1, MARROWK.plateB]]); c.fillRect(0, 0, s, s); plates(c, s, r, 3); c.fillStyle = MARROWK.node + "aa"; for (let k = 0; k < 3; k++) { c.beginPath(); c.arc(r() * s, r() * s, Math.max(1, s * .035), 0, TAU); c.fill(); } };
PAINT.marrowGutter = (c, s, r) => { c.fillStyle = grad(c, 0, 0, 0, s, [[0, MARROWK.gutterA], [1, MARROWK.gutterB]]); c.fillRect(0, 0, s, s); c.fillStyle = MARROWK.groove + "cc"; for (let y = s * (.08 + r() * .1); y < s; y += s * .22) c.fillRect(0, y, s, Math.max(1, s * .05)); c.fillStyle = "#ffffff14"; for (let y = s * .14; y < s; y += s * .22) c.fillRect(0, y, s, 1); c.fillStyle = MARROWK.glow + "22"; c.fillRect(r() * s * .6, r() * s, s * .3, 1); };
PAINT.ribCrest = (c, s, r) => { c.fillStyle = grad(c, 0, 0, s, s, [[0, MARROWK.boneA], [1, MARROWK.boneB]]); c.fillRect(0, 0, s, s); c.strokeStyle = MARROWK.pore + "88"; c.lineWidth = 1; for (let k = 0; k < 4; k++) { const y = s * (.15 + k * .22 + r() * .05); c.beginPath(); c.moveTo(0, y); c.quadraticCurveTo(s / 2, y + (r() - .5) * s * .12, s, y); c.stroke(); } c.fillStyle = MARROWK.pore; for (let k = 0; k < 6; k++) c.fillRect(r() * s, r() * s, 1, 1); c.fillStyle = "#ffffff55"; c.fillRect(0, 0, s, Math.max(1, s * .04)); };
PAINT.vertebraWay = (c, s, r) => { c.fillStyle = grad(c, 0, 0, s, s, [[0, MARROWK.boneB], [1, "#9c8f6e"]]); c.fillRect(0, 0, s, s); c.fillStyle = grad(c, 0, 0, s, s, [[0, MARROWK.boneA], [1, MARROWK.boneB]]); c.beginPath(); c.ellipse(s / 2, s / 2, s * .42, s * .34, 0, 0, TAU); c.fill(); c.strokeStyle = MARROWK.pore + "aa"; c.lineWidth = Math.max(1, s * .03); c.beginPath(); c.ellipse(s / 2, s / 2, s * .24, s * .18, 0, 0, TAU); c.stroke(); c.fillStyle = MARROWK.boneA; c.fillRect(0, s * .44, s * .12, s * .12); c.fillRect(s * .88, s * .44, s * .12, s * .12); c.fillStyle = MARROWK.pore; for (let k = 0; k < 4; k++) c.fillRect(s * (.3 + r() * .4), s * (.3 + r() * .4), 1, 1); };
PAINT.ichorPool = (c, s, r) => { c.fillStyle = grad(c, 0, 0, s * .3, s, [[0, MARROWK.ichorA], [1, MARROWK.ichorB]]); c.fillRect(0, 0, s, s); c.fillStyle = "#e9fff633"; c.beginPath(); c.ellipse(s * (.3 + r() * .4), s * (.3 + r() * .3), s * .2, s * .06, 0, 0, TAU); c.fill(); c.fillStyle = "#d8fff0aa"; for (let k = 0; k < 3; k++) { c.beginPath(); c.arc(r() * s, r() * s, Math.max(1, s * .03), 0, TAU); c.fill(); } }; // one sheet of ichor across its tiles
PAINT.sinewBridge = (c, s, r) => { c.fillStyle = grad(c, 0, 0, 0, s, [[0, MARROWK.shaft[1]], [1, MARROWK.shaft[2]]]); c.fillRect(0, 0, s, s); for (let k = 0; k < 5; k++) { const x = s * (.14 + k * .18); c.strokeStyle = MARROWK.sinew[k % 2]; c.lineWidth = Math.max(1.5, s * .1); c.beginPath(); c.moveTo(x, 0); c.quadraticCurveTo(x + (r() - .5) * s * .08, s / 2, x, s); c.stroke(); } c.strokeStyle = MARROWK.sinew[2] + "88"; c.lineWidth = 1; for (let k = 0; k < 3; k++) { const x = s * (.18 + k * .3); c.beginPath(); c.moveTo(x, 0); c.lineTo(x, s); c.stroke(); } c.fillStyle = MARROWK.boneB; c.fillRect(0, 0, s, Math.max(1.5, s * .06)); c.fillRect(0, s - Math.max(1.5, s * .06), s, Math.max(1.5, s * .06)); };
PAINT.ribTusk = (c, s, r) => { PAINT.marrowPlate(c, s, r); c.fillStyle = "#00000055"; c.beginPath(); c.ellipse(s * .55, s * .84, s * .3, s * .1, 0, 0, TAU); c.fill(); c.fillStyle = grad(c, 0, 0, s, 0, [[0, MARROWK.boneA], [.6, MARROWK.boneB], [1, "#8a7b5c"]]); c.beginPath(); c.moveTo(s * .3, s * .88); c.quadraticCurveTo(s * .22, s * .4, s * .62, s * .04); c.quadraticCurveTo(s * .5, s * .45, s * .74, s * .86); c.closePath(); c.fill(); c.strokeStyle = MARROWK.pore + "99"; c.lineWidth = 1; for (let k = 0; k < 3; k++) { const y = s * (.35 + k * .17); c.beginPath(); c.moveTo(s * .32, y + s * .04); c.lineTo(s * .62, y); c.stroke(); } };
PAINT.marrowConduit = (c, s, r) => { PAINT.marrowPlate(c, s, r); c.fillStyle = "#00000050"; c.fillRect(0, s * .66, s, s * .14); c.fillStyle = grad(c, 0, s * .2, 0, s * .72, [[0, MARROWK.pipe[2]], [.45, MARROWK.pipe[0]], [1, MARROWK.pipe[1]]]); c.fillRect(0, s * .2, s, s * .52); c.fillStyle = MARROWK.pipe[1]; for (let x = s * .12; x < s; x += s * .25) c.fillRect(x, s * .2, Math.max(1.5, s * .06), s * .52); c.fillStyle = "#ffffff30"; c.fillRect(0, s * .26, s, Math.max(1, s * .04)); };
PAINT.marrowVent = (c, s, r) => { PAINT.marrowPlate(c, s, r); c.fillStyle = grad(c, 0, 0, s, s, [[0, "#6f8a80"], [1, "#2a3a37"]]); c.beginPath(); c.ellipse(s / 2, s / 2, s * .4, s * .34, 0, 0, TAU); c.fill(); c.fillStyle = MARROWK.shaft[2]; c.beginPath(); c.ellipse(s / 2, s * .52, s * .22, s * .17, 0, 0, TAU); c.fill(); c.fillStyle = MARROWK.glow + "55"; c.beginPath(); c.ellipse(s / 2, s * .56, s * .1, s * .06, 0, 0, TAU); c.fill(); c.strokeStyle = "#1a2422"; c.lineWidth = 1; for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; c.beginPath(); c.moveTo(s / 2 + Math.cos(a) * s * .22, s * .52 + Math.sin(a) * s * .17); c.lineTo(s / 2 + Math.cos(a) * s * .38, s / 2 + Math.sin(a) * s * .32); c.stroke(); } };
PAINT.sump = (c, s, r) => { c.fillStyle = grad(c, 0, 0, 0, s, [[0, MARROWK.shaft[0]], [.45, MARROWK.shaft[1]], [1, MARROWK.shaft[2]]]); c.fillRect(0, 0, s, s); c.fillStyle = "#00000066"; for (let y = s * .12; y < s; y += s * .2) c.fillRect(0, y, s, Math.max(1, s * .05)); c.fillStyle = MARROWK.glow + "33"; c.beginPath(); c.ellipse(s * (.35 + r() * .3), s * .78, s * .2, s * .05, 0, 0, TAU); c.fill(); c.fillStyle = MARROWK.boneB + "cc"; c.fillRect(0, 0, s, Math.max(1, s * .05)); };
// The Magma Rivers (landscape version 27): a land where the fire still runs. Red-black cinder strewn with clinker and a few live
// embers, glossy ropes of pahoehoe, grey ash drifts, raised levees of red scoria pitted with vesicles, crust plates over the melt
// seamed with fire, cinder cones of red scoria with a scorched rim, yellow sulphur round fumaroles that breathe a static plume,
// and the channels themselves (lethal `lava` tiles marked `magma`, painted here as `lavaRiver`: bright melt with dark floes and
// hot veins; never animated, drawn once into the static ground cache like a sump).
const MAGMAK = { cinderA: "#4e2c25", cinderB: "#2c1a17", clinker: "#160e0d", ember: "#ff8a3a", ropeA: "#2e2a31", ropeB: "#141218", sheen: "#8a8496", ashA: "#8a817a", ashB: "#645c56", scoriaA: "#8a3c28", scoriaB: "#4e2016", pit: "#2a100b", plateA: "#4a2a20", plateB: "#24130e", seam: ["#ffd36a", "#ff7a1f", "#b8250f"], coneA: "#98432a", coneB: "#5c2618", rim: "#c45a32", sulfurA: "#e8d45a", sulfurB: "#b89a2a", vent: "#0c0807", steam: "#eef0f2", meltA: "#ffe27a", meltB: "#ff8a26", meltC: "#c2300f", floe: "#4a1608" };
const clinkers = (c, s, r, n, a, b) => { for (let k = 0; k < n; k++) { c.fillStyle = r() < .5 ? a : b; const w = Math.max(1, s * (.04 + r() * .05)); c.fillRect(r() * s, r() * s, w, w * (.6 + r() * .6)); } };
PAINT.cinderPlain = (c, s, r) => { c.fillStyle = grad(c, 0, 0, s, s, [[0, MAGMAK.cinderA], [1, MAGMAK.cinderB]]); c.fillRect(0, 0, s, s); clinkers(c, s, r, 9, MAGMAK.clinker + "cc", "#6a3a2c99"); if (r() < .6) { c.fillStyle = MAGMAK.ember; c.fillRect(r() * s, r() * s, Math.max(1, s * .035), Math.max(1, s * .035)); } };
PAINT.pahoehoe = (c, s, r) => { c.fillStyle = grad(c, 0, 0, s, s, [[0, MAGMAK.ropeA], [1, MAGMAK.ropeB]]); c.fillRect(0, 0, s, s); const y0 = r() * s * .3; for (let k = 0; k < 4; k++) { const y = y0 + k * s * .24; c.strokeStyle = "#000000aa"; c.lineWidth = Math.max(1, s * .05); c.beginPath(); c.moveTo(0, y); c.quadraticCurveTo(s * .5, y + s * .16, s, y); c.stroke(); c.strokeStyle = MAGMAK.sheen + "66"; c.lineWidth = 1; c.beginPath(); c.moveTo(0, y - 1.5); c.quadraticCurveTo(s * .5, y + s * .16 - 1.5, s, y - 1.5); c.stroke(); } };
PAINT.ashDrift = (c, s, r) => { c.fillStyle = grad(c, 0, 0, s, s, [[0, MAGMAK.ashA], [1, MAGMAK.ashB]]); c.fillRect(0, 0, s, s); c.strokeStyle = "#ffffff26"; c.lineWidth = 1; for (let k = 0; k < 3; k++) { const y = s * (.2 + k * .28 + r() * .06); c.beginPath(); c.moveTo(0, y); c.bezierCurveTo(s * .3, y - s * .08, s * .6, y + s * .08, s, y); c.stroke(); } clinkers(c, s, r, 4, "#3a3330aa", "#2a2220aa"); };
PAINT.scoriaLevee = (c, s, r) => { c.fillStyle = grad(c, 0, 0, s, s, [[0, MAGMAK.scoriaA], [1, MAGMAK.scoriaB]]); c.fillRect(0, 0, s, s); c.fillStyle = MAGMAK.pit + "cc"; for (let k = 0; k < 10; k++) { c.beginPath(); c.arc(r() * s, r() * s, Math.max(.8, s * (.02 + r() * .03)), 0, TAU); c.fill(); } c.fillStyle = "#ffb07a33"; c.fillRect(0, 0, s, Math.max(1, s * .05)); };
PAINT.crustBridge = (c, s, r) => { c.fillStyle = MAGMAK.seam[1]; c.fillRect(0, 0, s, s); const n = 3, g = s / n; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const px = x * g + r() * g * .12, py = y * g + r() * g * .12, w = g * (.8 + r() * .1), h = g * (.8 + r() * .1); c.fillStyle = grad(c, px, py, px + w, py + h, [[0, MAGMAK.plateA], [1, MAGMAK.plateB]]); c.fillRect(px, py, w, h); } c.fillStyle = MAGMAK.seam[0] + "55"; c.fillRect(0, s * (.3 + r() * .4), s, 1); };
PAINT.cinderCone = (c, s, r) => { c.fillStyle = grad(c, 0, 0, s, s, [[0, MAGMAK.coneA], [1, MAGMAK.coneB]]); c.fillRect(0, 0, s, s); clinkers(c, s, r, 12, "#2a1009aa", "#c8664088"); };
PAINT.coneRim = (c, s, r) => { PAINT.cinderCone(c, s, r); c.fillStyle = grad(c, 0, 0, 0, s, [[0, MAGMAK.rim + "cc"], [1, "#ff8a3a33"]]); c.fillRect(0, 0, s, s); c.fillStyle = "#1a0a0699"; for (let k = 0; k < 5; k++) c.fillRect(r() * s, r() * s, Math.max(1, s * .05), Math.max(1, s * .03)); };
PAINT.sulfurCrust = (c, s, r) => { PAINT.cinderPlain(c, s, r); for (let k = 0; k < 5; k++) { c.fillStyle = (k % 2 ? MAGMAK.sulfurB : MAGMAK.sulfurA) + "dd"; c.beginPath(); c.ellipse(r() * s, r() * s, s * (.1 + r() * .14), s * (.06 + r() * .08), r() * 3, 0, TAU); c.fill(); } };
PAINT.fumaroleVent = (c, s, r) => { PAINT.sulfurCrust(c, s, r); c.fillStyle = grad(c, 0, 0, s, s, [[0, "#f4e27a"], [1, "#8a6a1a"]]); c.beginPath(); c.ellipse(s / 2, s * .58, s * .36, s * .28, 0, 0, TAU); c.fill(); c.fillStyle = MAGMAK.vent; c.beginPath(); c.ellipse(s / 2, s * .6, s * .2, s * .14, 0, 0, TAU); c.fill(); c.fillStyle = "#ff7a1f55"; c.beginPath(); c.ellipse(s / 2, s * .63, s * .1, s * .05, 0, 0, TAU); c.fill(); for (let k = 0; k < 3; k++) { c.fillStyle = MAGMAK.steam + ["55", "38", "22"][k]; c.beginPath(); c.arc(s * (.5 + (k - 1) * .08), s * (.42 - k * .16), s * (.12 + k * .05), 0, TAU); c.fill(); } };
PAINT.lavaRiver = (c, s, r) => { c.fillStyle = grad(c, 0, 0, s, s, [[0, MAGMAK.meltA], [.45, MAGMAK.meltB], [1, MAGMAK.meltC]]); c.fillRect(0, 0, s, s); for (let k = 0; k < 4; k++) { c.fillStyle = MAGMAK.floe + "bb"; c.beginPath(); c.ellipse(r() * s, r() * s, s * (.1 + r() * .14), s * (.04 + r() * .05), r() * 3, 0, TAU); c.fill(); } c.strokeStyle = "#fff4c288"; c.lineWidth = Math.max(1, s * .03); for (let k = 0; k < 2; k++) { const y = r() * s; c.beginPath(); c.moveTo(0, y); c.quadraticCurveTo(s * .5, y + (r() - .5) * s * .3, s, y + (r() - .5) * s * .2); c.stroke(); } };
// The Oasis Ergs (landscape version 28): a sand sea with water in it. Pale gypsum windward sand combed by wind ripples, peach-shaded slip faces
// streaked where the sand has slid, a bright knife-edged crest, cracked damp clay along the wadis, reeds with a few seed heads,
// turquoise oasis water with a pale shallow rim and a glint, sinking sand puckered into slow rings, and date palms with their fronds,
// a cluster of dates and a shadow on the sand. All drawn once into the static ground cache.
const ERG = { sandA: "#f6ead2", sandB: "#e6d2ae", ripple: "#c4a47a", grain: "#ffffff", leeA: "#dcb48a", leeB: "#bf8f62", streak: "#f0d4b0", crest: "#fffaf0", crestDark: "#a87a50", clayA: "#9a7856", clayB: "#7a5a3e", crack: "#4e3826", reedGround: ["#6f7a3a", "#4f5a26"], reed: ["#9cb84a", "#6f8f2e", "#c6d27a"], head: "#6a4426", waterA: "#5fd6c8", waterB: "#1f8f96", rim: "#c9f2e6", sinkA: "#d6b07c", sinkB: "#b68e5c", ring: "#8a6a42", trunk: ["#8a6038", "#5a3c22"], frond: ["#4f8a34", "#2f6626", "#7cb04a"], date: "#a8481e" };
PAINT.ergSand = (c, s, r) => { c.fillStyle = grad(c, 0, 0, s, s, [[0, ERG.sandA], [1, ERG.sandB]]); c.fillRect(0, 0, s, s); ripples(c, s, r, ERG.ripple + "55"); c.fillStyle = ERG.grain + "aa"; for (let k = 0; k < 6; k++) c.fillRect(r() * s, r() * s, 1, 1); };
PAINT.slipDune = (c, s, r) => { c.fillStyle = grad(c, 0, 0, s, s, [[0, ERG.leeA], [1, ERG.leeB]]); c.fillRect(0, 0, s, s); c.strokeStyle = ERG.streak + "66"; c.lineWidth = Math.max(1, s * .03); for (let k = 0; k < 4; k++) { const x = r() * s; c.beginPath(); c.moveTo(x, 0); c.quadraticCurveTo(x + (r() - .5) * s * .2, s * .5, x + (r() - .5) * s * .15, s * (.6 + r() * .4)); c.stroke(); } c.fillStyle = "#00000014"; c.fillRect(0, s * .6, s, s * .4); };
PAINT.duneRidge = (c, s, r) => { c.fillStyle = grad(c, 0, 0, 0, s, [[0, ERG.crest], [.48, ERG.sandA], [.52, ERG.leeA], [1, ERG.leeB]]); c.fillRect(0, 0, s, s); c.strokeStyle = ERG.crest; c.lineWidth = Math.max(1, s * .05); const y = s * (.45 + (r() - .5) * .1); c.beginPath(); c.moveTo(0, y); c.quadraticCurveTo(s * .5, y + (r() - .5) * s * .14, s, y); c.stroke(); c.strokeStyle = ERG.crestDark + "55"; c.lineWidth = 1; c.beginPath(); c.moveTo(0, y + 2); c.quadraticCurveTo(s * .5, y + 2, s, y + 2); c.stroke(); c.fillStyle = "#ffffffaa"; for (let k = 0; k < 4; k++) c.fillRect(r() * s, r() * s * .4, 1, 1); };
PAINT.wadiClay = (c, s, r) => { c.fillStyle = grad(c, 0, 0, s, s, [[0, ERG.clayA], [1, ERG.clayB]]); c.fillRect(0, 0, s, s); c.strokeStyle = ERG.crack + "aa"; c.lineWidth = 1; for (let k = 0; k < 4; k++) { let x = r() * s, y = r() * s; c.beginPath(); c.moveTo(x, y); for (let j = 0; j < 3; j++) { x += (r() - .5) * s * .5; y += (r() - .5) * s * .5; c.lineTo(x, y); } c.stroke(); } c.fillStyle = "#ffffff14"; c.fillRect(0, 0, s, s * .3); };
PAINT.reedFen = (c, s, r) => { c.fillStyle = grad(c, 0, 0, s, s, [[0, ERG.reedGround[0]], [1, ERG.reedGround[1]]]); c.fillRect(0, 0, s, s); c.lineWidth = Math.max(1, s * .035); for (let k = 0; k < 9; k++) { const x = r() * s, y = s * (.55 + r() * .45), h = s * (.3 + r() * .4); c.strokeStyle = ERG.reed[k % 3]; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + (r() - .5) * s * .1, y - h * .6, x + (r() - .3) * s * .16, y - h); c.stroke(); if (k % 3 === 0) { c.fillStyle = ERG.head; c.fillRect(x - 1, y - h * .8, Math.max(2, s * .06), Math.max(3, s * .14)); } } };
PAINT.oasisPool = (c, s, r) => { c.fillStyle = grad(c, 0, 0, s * .4, s, [[0, ERG.waterA], [1, ERG.waterB]]); c.fillRect(0, 0, s, s); c.strokeStyle = ERG.rim + "66"; c.lineWidth = 1; for (let k = 0; k < 2; k++) { const y = s * (.25 + r() * .5), x = r() * s * .5; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + s * .2, y - 2, x + s * .4, y); c.stroke(); } c.fillStyle = "#ffffff38"; c.beginPath(); c.ellipse(s * (.3 + r() * .4), s * (.3 + r() * .3), s * .16, s * .05, 0, 0, TAU); c.fill(); if (r() < .35) { c.fillStyle = "#4f9a3acc"; c.beginPath(); c.arc(r() * s, r() * s, Math.max(1.5, s * .07), .3, TAU - .3); c.fill(); } }; // one sheet of water across its tiles; now and then a lily pad
PAINT.sinkSand = (c, s, r) => { c.fillStyle = grad(c, 0, 0, s, s, [[0, ERG.sinkA], [1, ERG.sinkB]]); c.fillRect(0, 0, s, s); const x = s * (.35 + r() * .3), y = s * (.35 + r() * .3); c.strokeStyle = ERG.ring + "88"; c.lineWidth = 1; for (let k = 1; k <= 3; k++) { c.beginPath(); c.ellipse(x, y, s * .11 * k, s * .08 * k, 0, 0, TAU); c.stroke(); } c.fillStyle = ERG.ring + "aa"; c.beginPath(); c.ellipse(x, y, s * .05, s * .035, 0, 0, TAU); c.fill(); c.fillStyle = "#ffffff22"; c.fillRect(0, 0, s, s * .18); };
PAINT.palmTree = (c, s, r) => { PAINT.ergSand(c, s, r); c.fillStyle = "#0000004a"; c.beginPath(); c.ellipse(s * .6, s * .84, s * .36, s * .1, 0, 0, TAU); c.fill(); const lean = (r() - .5) * s * .2, tx = s * .5 + lean, ty = s * .26; c.strokeStyle = ERG.trunk[1]; c.lineWidth = Math.max(2, s * .1); c.beginPath(); c.moveTo(s * .5, s * .86); c.quadraticCurveTo(s * .5 + lean * .2, s * .55, tx, ty); c.stroke(); c.strokeStyle = ERG.trunk[0]; c.lineWidth = Math.max(1, s * .04); c.beginPath(); c.moveTo(s * .49, s * .84); c.quadraticCurveTo(s * .49 + lean * .2, s * .55, tx - 1, ty + 2); c.stroke(); for (let k = 0; k < 7; k++) { const a = k / 7 * TAU + r() * .4, len = s * (.28 + r() * .1), ex = tx + Math.cos(a) * len, ey = ty + Math.sin(a) * len * .6 + s * .06; c.strokeStyle = ERG.frond[k % 3]; c.lineWidth = Math.max(1.5, s * .06); c.beginPath(); c.moveTo(tx, ty); c.quadraticCurveTo((tx + ex) / 2, Math.min(ty, ey) - s * .08, ex, ey); c.stroke(); } c.fillStyle = ERG.date; for (let k = 0; k < 4; k++) c.fillRect(tx - s * .06 + r() * s * .1, ty + s * .03 + r() * s * .05, Math.max(1.5, s * .045), Math.max(1.5, s * .045)); };
// The Cloudfells (landscape version 29): granite uplands standing out of a sea of low cloud. Under the cloud (level 0) the moss, the peat
// hags (black cut banks, cotton-grass tufts) and the tarns are veiled in soft white; above it, moor grass with heather, granite pavement
// with lichen on the tops, angular scree on the edges, and tors of stacked weathered slabs. All drawn once into the static ground cache.
const FELL = { heathA: "#729553", heathB: "#4f7036", blade: "#a8b872", heather: ["#8e5f88", "#a97aa2", "#6e4a6a"], cragA: "#a3a59f", cragB: "#80837e", lichen: ["#c9c46a", "#dcd6b4", "#9fb07a"],
  screeA: "#8f8a80", screeB: "#6c675e", stone: ["#bdb8ae", "#a29d93", "#5a564f"], mossA: "#b3c0ac", mossB: "#93a28e", cloud: "#f6f9fa", peatA: "#4e3a2a", peatB: "#2c2018", bank: "#77593c", cotton: "#fbfbf4",
  tarnA: "#56788f", tarnB: "#2c4558", torA: "#b2b3ae", torB: "#74766f", torDark: "#4a4b47" };
function cloudVeil(c, s, r, k) { c.fillStyle = FELL.cloud + (k > .5 ? "8c" : "6e"); c.fillRect(0, 0, s, s); for (let n = 0; n < 3; n++) { c.fillStyle = FELL.cloud + "5c"; c.beginPath(); c.ellipse(r() * s, r() * s, s * (.28 + r() * .3), s * (.1 + r() * .1), (r() - .5) * .5, 0, TAU); c.fill(); } }
PAINT.cloudMoss = (c, s, r) => { c.fillStyle = grad(c, 0, 0, s, s, [[0, FELL.mossA], [1, FELL.mossB]]); c.fillRect(0, 0, s, s); for (let k = 0; k < 7; k++) { c.fillStyle = k % 2 ? "#6f845f88" : "#c8d4b888"; c.beginPath(); c.arc(r() * s, r() * s, s * (.04 + r() * .05), 0, TAU); c.fill(); } cloudVeil(c, s, r, .7); };
PAINT.peatHag = (c, s, r) => { c.fillStyle = grad(c, 0, 0, s, s, [[0, FELL.peatA], [1, FELL.peatB]]); c.fillRect(0, 0, s, s); for (let k = 0; k < 2; k++) { const y = s * (.25 + k * .4 + (r() - .5) * .1); c.fillStyle = FELL.bank + "cc"; c.fillRect(0, y, s, Math.max(1, s * .06)); c.fillStyle = "#00000066"; c.fillRect(0, y + s * .06, s, Math.max(1, s * .05)); } c.fillStyle = FELL.cotton; for (let k = 0; k < 5; k++) { const x = r() * s, y = r() * s; c.fillRect(x, y, 2, 2); c.fillRect(x + 1, y - 2, 1, 2); } cloudVeil(c, s, r, .3); };
PAINT.tarnPool = (c, s, r) => { c.fillStyle = grad(c, 0, 0, s * .3, s, [[0, FELL.tarnA], [1, FELL.tarnB]]); c.fillRect(0, 0, s, s); c.strokeStyle = "#d6e6ee55"; c.lineWidth = 1; for (let k = 0; k < 2; k++) { const y = s * (.3 + r() * .45), x = r() * s * .5; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + s * .2, y - 2, x + s * .42, y); c.stroke(); } cloudVeil(c, s, r, .3); };
PAINT.fellGrass = (c, s, r) => { c.fillStyle = grad(c, 0, 0, s, s, [[0, FELL.heathA], [1, FELL.heathB]]); c.fillRect(0, 0, s, s); c.strokeStyle = FELL.blade + "99"; c.lineWidth = 1; for (let k = 0; k < 8; k++) { const x = r() * s, y = r() * s; c.beginPath(); c.moveTo(x, y); c.lineTo(x + (r() - .5) * s * .1, y - s * .1); c.stroke(); } for (let k = 0; k < 3; k++) { const x = r() * s, y = r() * s; for (let j = 0; j < 4; j++) { c.fillStyle = FELL.heather[(k + j) % 3]; c.beginPath(); c.arc(x + (r() - .5) * s * .14, y + (r() - .5) * s * .1, Math.max(1, s * .035), 0, TAU); c.fill(); } } };
PAINT.fellCrag = (c, s, r) => { c.fillStyle = grad(c, 0, 0, s, s, [[0, FELL.cragA], [1, FELL.cragB]]); c.fillRect(0, 0, s, s); granite(c, s, r, "#3c3e3c66"); for (let k = 0; k < 4; k++) { c.fillStyle = FELL.lichen[k % 3] + "aa"; c.beginPath(); c.ellipse(r() * s, r() * s, s * (.04 + r() * .05), s * (.03 + r() * .04), r() * 3, 0, TAU); c.fill(); } };
PAINT.screeSlope = (c, s, r) => { c.fillStyle = grad(c, 0, 0, s, s, [[0, FELL.screeA], [1, FELL.screeB]]); c.fillRect(0, 0, s, s); for (let k = 0; k < 11; k++) { const x = r() * s, y = r() * s, w = s * (.05 + r() * .09); c.fillStyle = FELL.stone[k % 3]; c.beginPath(); c.moveTo(x, y - w * .6); c.lineTo(x + w, y - w * .1); c.lineTo(x + w * .5, y + w * .6); c.lineTo(x - w * .7, y + w * .3); c.closePath(); c.fill(); } };
PAINT.graniteTor = (c, s, r) => { PAINT.fellCrag(c, s, r); c.fillStyle = "#0000004a"; c.beginPath(); c.ellipse(s * .58, s * .84, s * .42, s * .12, 0, 0, TAU); c.fill(); for (let k = 0; k < 3; k++) { const w = s * (.78 - k * .16 + (r() - .5) * .06), h = s * .2, x = s * .5 - w / 2 + (r() - .5) * s * .06, y = s * (.66 - k * .2); c.fillStyle = grad(c, 0, y, 0, y + h, [[0, FELL.torA], [1, FELL.torB]]); c.beginPath(); c.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, TAU); c.fill(); c.strokeStyle = FELL.torDark + "88"; c.lineWidth = 1; c.beginPath(); c.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, .1, Math.PI - .1); c.stroke(); c.fillStyle = "#ffffff38"; c.fillRect(x + w * .2, y + h * .15, w * .5, Math.max(1, h * .12)); } };
// The Painted Hills (landscape version 37): a badland of banded clay. Each level is one stratum (oxide red, ochre, bone cream, rose,
// mauve), its top a popcorn-crackled clay with fine bedding lines and a pale sheen; each cliff face is striped with the strata beneath it
// (strataFace) and grooved by rills. Between the hills a pale wash with ripples, grey-green sage scrub, and turquoise alkali pools with
// a white salt rim. Banded hoodoos stand on the crowns. All drawn once into the static ground cache.
export const STRATA_PAINT = { strataRed: ["#bd5333", "#983a23", "#e0805c"], strataOchre: ["#dea24c", "#bd8132", "#f2c77a"], strataCream: ["#f2e5c7", "#dac79f", "#fffaf0"],
  strataRose: ["#dc8d8f", "#bb6b74", "#f3b8b4"], strataMauve: ["#a089b8", "#7c6798", "#c9b6dc"] };
const PAINTED = { washA: "#efd6c2", washB: "#d9b8a0", ripple: "#c39a80", sage: ["#8fa07a", "#a7b48f", "#6f8460"], twig: "#7a6a52", poolA: "#74d6ca", poolB: "#2a9ea6", salt: "#fbfaf2", crack: "#00000026", sheen: "#ffffff30" };
function strataTop(c, s, r, P) {
  c.fillStyle = grad(c, 0, 0, s, s, [[0, P[0]], [1, P[1]]]); c.fillRect(0, 0, s, s);
  c.strokeStyle = P[2] + "66"; c.lineWidth = 1; for (let k = 0; k < 3; k++) { const y = s * (.18 + k * .3 + (r() - .5) * .08); c.beginPath(); c.moveTo(0, y); c.quadraticCurveTo(s * .5, y + (r() - .5) * s * .12, s, y + (r() - .5) * s * .06); c.stroke(); } // fine bedding lines
  c.strokeStyle = PAINTED.crack; for (let k = 0; k < 5; k++) { const x = r() * s, y = r() * s, w = s * (.08 + r() * .08); c.beginPath(); c.moveTo(x, y); c.lineTo(x + w, y + (r() - .5) * w); c.lineTo(x + w * .5, y + w * .8); c.stroke(); } // popcorn crackle
  for (let k = 0; k < 6; k++) { c.fillStyle = k % 2 ? P[2] + "55" : "#0000001c"; c.beginPath(); c.arc(r() * s, r() * s, Math.max(.8, s * (.015 + r() * .02)), 0, TAU); c.fill(); }
  c.fillStyle = PAINTED.sheen; c.fillRect(0, 0, s, Math.max(1, s * .08));
}
for (const [kind, P] of Object.entries(STRATA_PAINT)) PAINT[kind] = (c, s, r) => strataTop(c, s, r, P);
PAINT.washSand = (c, s, r) => { c.fillStyle = grad(c, 0, 0, s, s, [[0, PAINTED.washA], [1, PAINTED.washB]]); c.fillRect(0, 0, s, s); ripples(c, s, r, PAINTED.ripple + "55"); for (let k = 0; k < 5; k++) { c.fillStyle = k % 2 ? "#b85a3a66" : "#8f78a866"; c.fillRect(r() * s, r() * s, 1.5, 1.5); } }; // grit washed down from the bands
PAINT.sageScrub = (c, s, r) => { PAINT.washSand(c, s, r); for (let k = 0; k < 3; k++) { const x = s * (.15 + r() * .7), y = s * (.2 + r() * .65), w = s * (.1 + r() * .07); c.fillStyle = "#0000002a"; c.beginPath(); c.ellipse(x + w * .2, y + w * .45, w, w * .4, 0, 0, TAU); c.fill(); c.strokeStyle = PAINTED.twig; c.lineWidth = 1; for (let j = 0; j < 3; j++) { c.beginPath(); c.moveTo(x, y + w * .4); c.lineTo(x + (j - 1) * w * .5, y - w * .2); c.stroke(); } for (let j = 0; j < 6; j++) { c.fillStyle = PAINTED.sage[(k + j) % 3]; c.beginPath(); c.arc(x + (r() - .5) * w * 1.4, y + (r() - .5) * w * .9, Math.max(1, w * .32), 0, TAU); c.fill(); } } };
PAINT.alkaliPool = (c, s, r) => { c.fillStyle = PAINTED.salt; c.fillRect(0, 0, s, s); c.fillStyle = grad(c, 0, 0, s * .4, s, [[0, PAINTED.poolA], [1, PAINTED.poolB]]); c.fillRect(s * .04, s * .04, s * .92, s * .92); c.strokeStyle = "#e8fffb66"; c.lineWidth = 1; for (let k = 0; k < 2; k++) { const y = s * (.3 + r() * .4), x = r() * s * .5; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + s * .2, y - 2, x + s * .4, y); c.stroke(); } c.fillStyle = PAINTED.salt + "cc"; for (let k = 0; k < 4; k++) { c.beginPath(); c.ellipse(r() * s, r() * s, s * (.03 + r() * .05), s * .02, r() * 3, 0, TAU); c.fill(); } }; // salt crust round a turquoise brine
// The great canyons (landscape 47, GREAT_CANYONS): the floor a shadowed gravel wash with water-worn cobbles and a dry runnel; the rim
// pale caprock, cracked into slabs, its lip lighter. The walls are the Painted Hills' own strata (strataFace).
// Landscape 47's other canyons (GREAT_CANYONS.regions): the Pillar Lands' red sandstone, and the dune country's pale dune-cut clay.
const GORGE_LOOKS = {
  gorge: { floorA: "#a27a5c", floorB: "#7c5640", cobble: ["#c9ab8c", "#8d6a52", "#b8927a"], runnel: "#5f402e", rimA: "#f0e2c4", rimB: "#d2bd98", slab: "#9c8466", lip: "#fffaf0" },
  redrock: { floorA: "#9a5236", floorB: "#6e3420", cobble: ["#c47a52", "#7e3e24", "#d89a6a"], runnel: "#4e2416", rimA: "#e8a874", rimB: "#c47e4c", slab: "#8a4a2a", lip: "#ffd8b0" },
  dunecut: { floorA: "#c4a074", floorB: "#9c7a52", cobble: ["#e6d0a8", "#a8865c", "#d8bc8c"], runnel: "#7a5a38", rimA: "#f8eed6", rimB: "#e4d2ae", slab: "#b89a70", lip: "#fffdf4" } };
const GORGE = GORGE_LOOKS.gorge;
const gorgeFloorPaint = (GORGE) => (c, s, r) => { c.fillStyle = grad(c, 0, 0, s, s, [[0, GORGE.floorA], [1, GORGE.floorB]]); c.fillRect(0, 0, s, s); c.strokeStyle = GORGE.runnel + "88"; c.lineWidth = Math.max(1, s * .04); const y0 = s * (.3 + r() * .4); c.beginPath(); c.moveTo(0, y0); c.bezierCurveTo(s * .3, y0 + (r() - .5) * s * .3, s * .7, y0 + (r() - .5) * s * .3, s, y0 + (r() - .5) * s * .2); c.stroke();
  for (let k = 0; k < 9; k++) { const x = r() * s, y = r() * s, w = s * (.03 + r() * .05); c.fillStyle = "#00000024"; c.beginPath(); c.ellipse(x + w * .3, y + w * .3, w, w * .7, 0, 0, TAU); c.fill(); c.fillStyle = GORGE.cobble[k % 3]; c.beginPath(); c.ellipse(x, y, w, w * .7, r() * 3, 0, TAU); c.fill(); } };
const gorgeRimPaint = (GORGE) => (c, s, r) => { c.fillStyle = grad(c, 0, 0, s, s, [[0, GORGE.rimA], [1, GORGE.rimB]]); c.fillRect(0, 0, s, s); c.strokeStyle = GORGE.slab + "aa"; c.lineWidth = Math.max(1, s * .025);
  for (let k = 0; k < 3; k++) { const x = r() * s, y = r() * s; c.beginPath(); c.moveTo(x, 0); c.lineTo(x + (r() - .5) * s * .3, y); c.lineTo(s, y + (r() - .5) * s * .3); c.stroke(); }
  for (let k = 0; k < 5; k++) { c.fillStyle = k % 2 ? "#00000018" : GORGE.lip + "66"; c.beginPath(); c.arc(r() * s, r() * s, Math.max(.8, s * (.02 + r() * .03)), 0, TAU); c.fill(); } c.fillStyle = GORGE.lip + "55"; c.fillRect(0, 0, s, Math.max(1, s * .07)); };
PAINT.gorgeFloor = gorgeFloorPaint(GORGE_LOOKS.gorge); PAINT.gorgeRim = gorgeRimPaint(GORGE_LOOKS.gorge); PAINT.redrockFloor = gorgeFloorPaint(GORGE_LOOKS.redrock); PAINT.sandstoneRim = gorgeRimPaint(GORGE_LOOKS.redrock); PAINT.duneCutFloor = gorgeFloorPaint(GORGE_LOOKS.dunecut); PAINT.duneCutRim = gorgeRimPaint(GORGE_LOOKS.dunecut);
PAINT.strataSpire = (c, s, r, v) => { const bands = Object.values(STRATA_PAINT), base = (v || 0) % bands.length; strataTop(c, s, r, bands[base]); c.fillStyle = "#00000044"; c.beginPath(); c.ellipse(s * .6, s * .86, s * .4, s * .11, 0, 0, TAU); c.fill(); for (let k = 0; k < 5; k++) { const P = bands[(base + k) % bands.length], w = s * (.62 - k * .07), h = s * .15, x = s * .5 - w / 2, y = s * (.74 - k * .14); c.fillStyle = grad(c, x, 0, x + w, 0, [[0, P[2]], [.45, P[0]], [1, P[1]]]); c.fillRect(x, y, w, h + 1); } c.fillStyle = "#5a4a3a"; c.beginPath(); c.ellipse(s * .5, s * .12, s * .26, s * .07, 0, 0, TAU); c.fill(); c.fillStyle = "#ffffff30"; c.fillRect(s * .3, s * .1, s * .2, Math.max(1, s * .02)); }; // a hoodoo of stacked bands under a dark cap rock
// The face of a painted hill: each level's height of it is the stratum of that level (the tile's own band at the top, the bands beneath
// below it), shaded darker toward the foot, with rills cut down it. Drawn once, into the ground cache.
function strataFace(ctx, t, px, py, s, lift, level) {
  const bands = Object.values(STRATA_PAINT), names = Object.keys(STRATA_PAINT), top = t.kind === "strataSpire" ? (t.band ?? 0) : Math.max(0, names.indexOf(t.kind)), n = Math.max(1, Math.ceil(level)), seg = lift / Math.max(1, level);
  for (let k = 0; k < n; k++) { const P = bands[(top - k + bands.length * 8) % bands.length], y0 = py + s + k * seg, h = Math.min(seg, py + s + lift - y0) + 1; if (h <= 0) break; ctx.fillStyle = grad(ctx, 0, y0, 0, y0 + h, [[0, P[0]], [1, P[1]]]); ctx.fillRect(px, y0, s + 1, h); ctx.fillStyle = P[2] + "88"; ctx.fillRect(px, y0, s + 1, Math.max(1, seg * .12)); }
  ctx.fillStyle = "#0000001f"; const d = t.detail || 0; for (let k = 0; k < 3; k++) ctx.fillRect(px + s * ((d * (k + 3) % 67) / 67 * .84 + .06), py + s, Math.max(1, s * .035), lift); // rills
}
// The Great Ranges (landscape version 30): long high ridges in blue-grey slate, snow on the tops and a sheer face on one side. Alpine meadow
// with flowers in the valleys, glacial-blue lakes with a pale shallow rim, foothill turf with stones, slate crag split by strata and
// frost cracks, angular talus, snowfields with blue wind shadows and a brighter wind-scoured summit snow, a worn trail over each pass and
// up the switchbacks (stone steps where it climbs), and slate pinnacles standing on the crests. All drawn once into the static ground cache.
const RANGE = { meadowA: "#7aa656", meadowB: "#527e3c", blade: "#a6cc72", flower: ["#f4f1e6", "#f2d04a", "#8f9cf0", "#e07a9a"], lakeA: "#4fb4da", lakeB: "#1c6c9c", lakeRim: "#c6eef6",
  footA: "#93965e", footB: "#6c6f44", pebble: ["#b7b4a6", "#8c8a80", "#5e5d58"], rockA: "#8189a6", rockB: "#545c7a", strata: "#363c54", crack: "#e6ecf6", talusA: "#9d9ca8", talusB: "#6f6e7e",
  stone: ["#c4c3cc", "#9897a6", "#5c5b6c"], snowA: "#f4f8fc", snowB: "#cfdcee", drift: "#a9bfdc", summitA: "#ffffff", summitB: "#e2ebf6", trailA: "#ab9670", trailB: "#86714f", step: "#5f4f38",
  spireA: "#8a92b0", spireB: "#3e4560", spireSnow: "#f6f9fd" };
PAINT.alpineMeadow = (c, s, r) => { c.fillStyle = grad(c, 0, 0, s, s, [[0, RANGE.meadowA], [1, RANGE.meadowB]]); c.fillRect(0, 0, s, s); c.strokeStyle = RANGE.blade + "99"; c.lineWidth = 1; for (let k = 0; k < 7; k++) { const x = r() * s, y = r() * s; c.beginPath(); c.moveTo(x, y); c.lineTo(x + (r() - .5) * s * .1, y - s * .1); c.stroke(); } for (let k = 0; k < 6; k++) { c.fillStyle = RANGE.flower[k % 4]; c.beginPath(); c.arc(r() * s, r() * s, Math.max(1, s * .03), 0, TAU); c.fill(); } };
PAINT.alpineLake = (c, s, r) => { c.fillStyle = grad(c, 0, 0, s * .35, s, [[0, RANGE.lakeA], [1, RANGE.lakeB]]); c.fillRect(0, 0, s, s); c.strokeStyle = RANGE.lakeRim + "55"; c.lineWidth = 1; for (let k = 0; k < 2; k++) { const y = s * (.3 + r() * .45), x = r() * s * .5; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + s * .2, y - 2, x + s * .42, y); c.stroke(); } c.fillStyle = "#ffffff30"; c.beginPath(); c.ellipse(s * (.3 + r() * .4), s * (.3 + r() * .3), s * .18, s * .05, 0, 0, TAU); c.fill(); };
PAINT.foothillGrass = (c, s, r) => { c.fillStyle = grad(c, 0, 0, s, s, [[0, RANGE.footA], [1, RANGE.footB]]); c.fillRect(0, 0, s, s); c.strokeStyle = RANGE.blade + "77"; c.lineWidth = 1; for (let k = 0; k < 6; k++) { const x = r() * s, y = r() * s; c.beginPath(); c.moveTo(x, y); c.lineTo(x + (r() - .5) * s * .1, y - s * .09); c.stroke(); } for (let k = 0; k < 4; k++) { c.fillStyle = RANGE.pebble[k % 3]; c.beginPath(); c.ellipse(r() * s, r() * s, s * (.04 + r() * .04), s * (.03 + r() * .03), r() * 3, 0, TAU); c.fill(); } };
PAINT.rangeRock = (c, s, r) => { c.fillStyle = grad(c, 0, 0, s, s, [[0, RANGE.rockA], [1, RANGE.rockB]]); c.fillRect(0, 0, s, s); c.strokeStyle = RANGE.strata + "88"; c.lineWidth = Math.max(1, s * .03); const tilt = (r() - .5) * s * .3; for (let k = 0; k < 3; k++) { const y = s * (.22 + k * .28); c.beginPath(); c.moveTo(0, y); c.lineTo(s, y + tilt); c.stroke(); } granite(c, s, r, RANGE.crack + "44"); };
PAINT.talusSlope = (c, s, r) => { c.fillStyle = grad(c, 0, 0, s, s, [[0, RANGE.talusA], [1, RANGE.talusB]]); c.fillRect(0, 0, s, s); for (let k = 0; k < 12; k++) { const x = r() * s, y = r() * s, w = s * (.05 + r() * .09); c.fillStyle = RANGE.stone[k % 3]; c.beginPath(); c.moveTo(x, y - w * .6); c.lineTo(x + w, y - w * .1); c.lineTo(x + w * .5, y + w * .6); c.lineTo(x - w * .7, y + w * .3); c.closePath(); c.fill(); } };
PAINT.rangeSnow = (c, s, r) => { c.fillStyle = grad(c, 0, 0, s, s, [[0, RANGE.snowA], [1, RANGE.snowB]]); c.fillRect(0, 0, s, s); for (let k = 0; k < 3; k++) { c.fillStyle = RANGE.drift + "55"; c.beginPath(); c.ellipse(r() * s, r() * s, s * (.22 + r() * .2), s * (.05 + r() * .05), -.4, 0, TAU); c.fill(); } c.fillStyle = "#ffffffcc"; for (let k = 0; k < 5; k++) c.fillRect(r() * s, r() * s, 1, 1); };
PAINT.summitSnow = (c, s, r) => { c.fillStyle = grad(c, 0, 0, s, s, [[0, RANGE.summitA], [1, RANGE.summitB]]); c.fillRect(0, 0, s, s); c.strokeStyle = RANGE.drift + "77"; c.lineWidth = Math.max(1, s * .03); for (let k = 0; k < 3; k++) { const y = s * (.2 + k * .3 + (r() - .5) * .08); c.beginPath(); c.moveTo(0, y); c.quadraticCurveTo(s * .5, y - s * .1, s, y + s * .04); c.stroke(); } };
function rangePath(c, s, r, steps) { c.fillStyle = grad(c, 0, 0, s, 0, [[0, RANGE.trailB], [.5, RANGE.trailA], [1, RANGE.trailB]]); c.fillRect(s * .22, 0, s * .56, s); c.fillStyle = RANGE.pebble[1] + "aa"; for (let k = 0; k < 4; k++) c.fillRect(s * (.25 + r() * .5), r() * s, 2, 2); if (steps) { c.fillStyle = RANGE.step + "aa"; for (let k = 1; k < 4; k++) c.fillRect(s * .22, s * k / 4, s * .56, Math.max(1, s * .05)); } }
PAINT.colTrail = (c, s, r) => { PAINT.foothillGrass(c, s, r); rangePath(c, s, r, false); };
PAINT.rangeTrail = (c, s, r) => { PAINT.rangeRock(c, s, r); rangePath(c, s, r, true); };
PAINT.crestPinnacle = (c, s, r) => { PAINT.rangeSnow(c, s, r); c.fillStyle = "#0000004a"; c.beginPath(); c.ellipse(s * .6, s * .86, s * .4, s * .1, 0, 0, TAU); c.fill(); const lean = (r() - .5) * s * .14; c.fillStyle = grad(c, 0, 0, s, 0, [[0, RANGE.spireA], [1, RANGE.spireB]]); c.beginPath(); c.moveTo(s * .2, s * .9); c.lineTo(s * .44 + lean, s * .06); c.lineTo(s * .58 + lean, s * .2); c.lineTo(s * .82, s * .9); c.closePath(); c.fill(); c.strokeStyle = RANGE.strata + "99"; c.lineWidth = 1; for (let k = 1; k < 4; k++) { const y = s * (.2 + k * .17); c.beginPath(); c.moveTo(s * (.3 + k * .03), y); c.lineTo(s * (.72 - k * .02), y + s * .04); c.stroke(); } c.fillStyle = RANGE.spireSnow; c.beginPath(); c.moveTo(s * .4 + lean, s * .16); c.lineTo(s * .44 + lean, s * .06); c.lineTo(s * .56 + lean, s * .18); c.closePath(); c.fill(); };
// Scree chutes and rockslides (the Great Ranges): a chute is pale streaked scree (its downhill chevrons are drawn per tile, along its fall
// line, in drawLandscapeTile); a rockslide's lane is darker loose stones, and the crag above it is split by a pale crack.
const CHUTE = { a: "#cbbd9f", b: "#a89a7e", streak: "#f2e8d2", stone: ["#e0d6c0", "#8c826e", "#6a6252"], mark: "#4a3f30", lane: ["#7d7a7e", "#5d5a60"], crack: "#efe6d2" };
PAINT.chuteSlope = (c, s, r) => { c.fillStyle = grad(c, 0, 0, s, s, [[0, CHUTE.a], [1, CHUTE.b]]); c.fillRect(0, 0, s, s); c.strokeStyle = CHUTE.streak + "88"; c.lineWidth = Math.max(1, s * .03); for (let k = 0; k < 5; k++) { const x = r() * s; c.beginPath(); c.moveTo(x, 0); c.lineTo(x + (r() - .5) * s * .12, s); c.stroke(); } for (let k = 0; k < 8; k++) { c.fillStyle = CHUTE.stone[k % 3]; const w = s * (.03 + r() * .05); c.fillRect(r() * s, r() * s, w, w * .7); } };
PAINT.rockfallSlope = (c, s, r) => { c.fillStyle = grad(c, 0, 0, s, s, [[0, CHUTE.lane[0]], [1, CHUTE.lane[1]]]); c.fillRect(0, 0, s, s); for (let k = 0; k < 9; k++) { const x = r() * s, y = r() * s, w = s * (.07 + r() * .09); c.fillStyle = "#00000040"; c.beginPath(); c.ellipse(x + w * .2, y + w * .25, w * .6, w * .35, 0, 0, TAU); c.fill(); c.fillStyle = RANGE.stone[k % 3]; c.beginPath(); c.moveTo(x, y - w * .5); c.lineTo(x + w * .6, y - w * .1); c.lineTo(x + w * .3, y + w * .4); c.lineTo(x - w * .5, y + w * .2); c.closePath(); c.fill(); } };
PAINT.crackedCrag = (c, s, r) => { PAINT.rangeRock(c, s, r); c.strokeStyle = "#1c2030cc"; c.lineWidth = Math.max(1.5, s * .06); c.beginPath(); let x = s * .1, y = s * (.4 + r() * .2); c.moveTo(x, y); for (let k = 0; k < 4; k++) { x += s * .2; y += (r() - .5) * s * .3; c.lineTo(x, y); } c.stroke(); c.strokeStyle = CHUTE.crack + "aa"; c.lineWidth = 1; c.stroke(); };
// a chute's chevrons, pointing down its fall line (drawn into the ground cache with the tile)
function chuteMarks(ctx, t, px, py, s) {
  const d = t.slide, ux = d.dx, uy = d.dy, cx = px + s / 2, cy = py + s / 2; ctx.strokeStyle = CHUTE.mark + "bb"; ctx.lineWidth = Math.max(1.5, s * .07);
  for (const o of [-.22, .14]) { const bx = cx + ux * s * o, by = cy + uy * s * o; ctx.beginPath(); ctx.moveTo(bx - ux * s * .14 - uy * s * .2, by - uy * s * .14 + ux * s * .2); ctx.lineTo(bx + ux * s * .1, by + uy * s * .1); ctx.lineTo(bx - ux * s * .14 + uy * s * .2, by - uy * s * .14 - ux * s * .2); ctx.stroke(); }
}
// The rockslides of a section, on the live layer (main.ts drawTruthfulCombatGeometry, the Close View's floor too): while one warns, dust
// at its crag and the shadows of what is coming along its lane; while it falls, its stones rolling down. Nothing allocated: each stone's
// place is a function of the slide's clock (landscape.ts rockAlong).
export function drawRockslides(ctx, map, sx, sy, s, now) {
  const zones = map?.rockslides; if (!zones) return; const K = RANGES.rockslide, lift = (x, y) => (map.tiles[Math.floor(y) * 32 + Math.floor(x)]?.elev || 0) * LIFT_PER_LEVEL; // drawn on the raised ground it rolls over
  for (const z of zones) {
    if (z.phase !== "warning" && z.phase !== "falling") continue; const ox = z.x + .5, oy = z.y + .5;
    if (z.phase === "warning") { const k = 1 - Math.max(0, z.timer) / K.warn, pulse = .5 + .5 * Math.sin(now / 70);
      ctx.fillStyle = `rgba(214,200,170,${.25 + .35 * pulse})`; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(sx(ox + (i - 1) * .3 + Math.sin(now / 160 + i) * .1), sy(oy - .2 - k * .3 - lift(ox, oy)), s * (.2 + .1 * i * k), 0, TAU); ctx.fill(); }
      ctx.fillStyle = `rgba(0,0,0,${.12 + .25 * k})`; for (let d = 1; d <= z.len; d++) { ctx.beginPath(); ctx.ellipse(sx(ox + z.dx * d), sy(oy + z.dy * d + .2 - lift(ox + z.dx * d, oy + z.dy * d)), s * .34 * (.6 + .4 * k), s * .16, 0, 0, TAU); ctx.fill(); } continue; }
    const t = rockslideFallTime(z) - Math.max(0, z.timer);
    for (let k = 0; k < K.rocks; k++) { const d = rockAlong(z, k, t); if (d < 0) continue; const x = sx(ox + z.dx * d), y = sy(oy + z.dy * d - lift(ox + z.dx * d, oy + z.dy * d)), r = s * (.26 + .05 * (k % 2)), a = d * 2.4;
      ctx.fillStyle = "#00000055"; ctx.beginPath(); ctx.ellipse(x + s * .06, y + s * .22, r, r * .45, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = k % 2 ? "#8a8794" : "#6f6c78"; ctx.beginPath(); for (let i = 0; i < 6; i++) { const q = a + i * TAU / 6, rr = r * (.8 + .2 * ((i + k) % 3) / 2); if (i) ctx.lineTo(x + Math.cos(q) * rr, y - s * .12 + Math.sin(q) * rr); else ctx.moveTo(x + Math.cos(q) * rr, y - s * .12 + Math.sin(q) * rr); } ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#ffffff30"; ctx.beginPath(); ctx.arc(x - r * .3, y - s * .12 - r * .3, r * .3, 0, TAU); ctx.fill(); }
    ctx.fillStyle = "rgba(214,200,170,.3)"; ctx.beginPath(); ctx.arc(sx(ox + z.dx * z.len), sy(oy + z.dy * z.len), s * .4, 0, TAU); ctx.fill(); // dust where they end
  }
}
// The Frozen Sea (landscape version 31): a sea frozen into plates of pack ice. Pale aquamarine floe ice with fine frost cracks, white
// wind-cut sastrugi ridged across the tile, clear black ice with deep blue in it and white bubbles caught, thin grey nilas over a refrozen
// lead, pressure ridges of jumbled blocks (hummocks low, the crest a tumble of bright slabs), iceberg flanks in glacial blue and a snow
// crown, open leads of black water with a slush rim and brash ice floating, and penitentes: tall blades of white ice leaning one way, a
// blue shadow behind each. All drawn once into the static ground cache.
const FLOE = { iceA: "#c6ecf4", iceB: "#8ccbdc", crack: "#5ea6bc", sastA: "#f2fbfc", sastB: "#d0ecf2", sastLine: "#a6d2de", blackA: "#2a86a2", blackB: "#0c3c50", bubble: "#e2f8ff",
  nilasA: "#7cbccc", nilasB: "#4f93a8", hummA: "#b2e2ec", hummB: "#7cc0d2", slab: ["#effbfd", "#bfe6ee", "#6fb4c8"], bergA: "#9ae0f0", bergB: "#3ea6c8", bergVein: "#2a86ae", crownA: "#ffffff", crownB: "#e0f4f8",
  leadA: "#0f4a5c", leadB: "#03161e", slush: "#bfe2ea", brash: ["#e6f6fa", "#acd8e4"], bladeA: "#ffffff", bladeB: "#bfe8f0", bladeShade: "#6aaec2" };
const frostCracks = (c, s, r, col, n = 3) => { c.strokeStyle = col; c.lineWidth = 1; for (let k = 0; k < n; k++) { let x = r() * s, y = r() * s; c.beginPath(); c.moveTo(x, y); for (let j = 0; j < 2 + (k % 2); j++) { x += (r() - .5) * s * .5; y += (r() - .5) * s * .5; c.lineTo(x, y); } c.stroke(); } };
PAINT.floeIce = (c, s, r) => { c.fillStyle = grad(c, 0, 0, s, s, [[0, FLOE.iceA], [1, FLOE.iceB]]); c.fillRect(0, 0, s, s); frostCracks(c, s, r, FLOE.crack + "77"); c.fillStyle = "#ffffff66"; for (let k = 0; k < 4; k++) c.fillRect(r() * s, r() * s, 1, 1); };
PAINT.sastrugiSnow = (c, s, r) => { c.fillStyle = grad(c, 0, 0, s, s, [[0, FLOE.sastA], [1, FLOE.sastB]]); c.fillRect(0, 0, s, s); c.strokeStyle = FLOE.sastLine + "99"; c.lineWidth = Math.max(1, s * .03); for (let k = 0; k < 4; k++) { const y = s * (.14 + k * .24 + (r() - .5) * .06); c.beginPath(); c.moveTo(-1, y + s * .06); c.quadraticCurveTo(s * (.3 + r() * .4), y - s * .07, s + 1, y); c.stroke(); } };
PAINT.blackIce = (c, s, r) => { c.fillStyle = grad(c, 0, 0, s * .6, s, [[0, FLOE.blackA], [1, FLOE.blackB]]); c.fillRect(0, 0, s, s); frostCracks(c, s, r, "#c9dcff55", 2); c.fillStyle = FLOE.bubble + "aa"; for (let k = 0; k < 6; k++) { c.beginPath(); c.arc(r() * s, r() * s, Math.max(.8, s * (.015 + r() * .02)), 0, TAU); c.fill(); } c.fillStyle = "#ffffff22"; c.fillRect(s * .1, s * (.15 + r() * .2), s * .5, Math.max(1, s * .04)); };
PAINT.nilasIce = (c, s, r) => { c.fillStyle = grad(c, 0, 0, s, s, [[0, FLOE.nilasA], [1, FLOE.nilasB]]); c.fillRect(0, 0, s, s); c.strokeStyle = "#e4ecfa66"; c.lineWidth = 1; for (let k = 0; k < 3; k++) { const x = r() * s, y = r() * s, w = s * (.15 + r() * .2); c.beginPath(); c.moveTo(x - w, y); c.lineTo(x, y - w * .4); c.lineTo(x + w, y + w * .1); c.stroke(); } c.fillStyle = "#ffffff30"; c.beginPath(); c.ellipse(s * (.3 + r() * .4), s * (.35 + r() * .3), s * .2, s * .05, -.2, 0, TAU); c.fill(); };
const floeSlabs = (c, s, r, n) => { for (let k = 0; k < n; k++) { const x = r() * s, y = r() * s, w = s * (.12 + r() * .16), h = w * (.5 + r() * .4), a = (r() - .5) * 1.6; c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = FLOE.slab[k % 3]; c.fillRect(-w / 2, -h / 2, w, h); c.fillStyle = "#ffffffaa"; c.fillRect(-w / 2, -h / 2, w, Math.max(1, h * .2)); c.restore(); } };
PAINT.hummockIce = (c, s, r) => { c.fillStyle = grad(c, 0, 0, s, s, [[0, FLOE.hummA], [1, FLOE.hummB]]); c.fillRect(0, 0, s, s); floeSlabs(c, s, r, 5); };
PAINT.ridgeIce = (c, s, r) => { c.fillStyle = grad(c, 0, 0, s, s, [[0, FLOE.slab[0]], [1, FLOE.hummA]]); c.fillRect(0, 0, s, s); floeSlabs(c, s, r, 8); c.strokeStyle = FLOE.slab[2] + "88"; c.lineWidth = 1; frostCracks(c, s, r, FLOE.slab[2] + "66", 2); };
PAINT.bergIce = (c, s, r) => { c.fillStyle = grad(c, 0, 0, s, s, [[0, FLOE.bergA], [1, FLOE.bergB]]); c.fillRect(0, 0, s, s); c.strokeStyle = FLOE.bergVein + "88"; c.lineWidth = Math.max(1, s * .03); for (let k = 0; k < 3; k++) { const y = s * (.2 + k * .3 + (r() - .5) * .08); c.beginPath(); c.moveTo(0, y); c.lineTo(s, y + (r() - .5) * s * .2); c.stroke(); } c.fillStyle = "#ffffff88"; c.fillRect(s * (.1 + r() * .5), s * (.1 + r() * .2), s * .3, 1); };
PAINT.bergSnow = (c, s, r) => { c.fillStyle = grad(c, 0, 0, s, s, [[0, FLOE.crownA], [1, FLOE.crownB]]); c.fillRect(0, 0, s, s); c.fillStyle = "#b2dce8"; c.globalAlpha = .45; for (let k = 0; k < 2; k++) { c.beginPath(); c.ellipse(r() * s, r() * s, s * (.2 + r() * .15), s * .05, -.3, 0, TAU); c.fill(); } c.globalAlpha = 1; c.fillStyle = "#ffffff"; for (let k = 0; k < 5; k++) c.fillRect(r() * s, r() * s, 1, 1); };
PAINT.leadWater = (c, s, r) => { c.fillStyle = grad(c, 0, 0, s * .3, s, [[0, FLOE.leadA], [1, FLOE.leadB]]); c.fillRect(0, 0, s, s); c.strokeStyle = "#8fb4e044"; c.lineWidth = 1; for (let k = 0; k < 2; k++) { const y = s * (.3 + r() * .4), x = r() * s * .5; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + s * .2, y - 2, x + s * .4, y); c.stroke(); } for (let k = 0; k < 3; k++) { c.fillStyle = FLOE.brash[k % 2] + "cc"; const x = r() * s, y = r() * s, w = s * (.06 + r() * .08); c.beginPath(); c.moveTo(x, y - w * .5); c.lineTo(x + w, y - w * .1); c.lineTo(x + w * .4, y + w * .5); c.lineTo(x - w * .6, y + w * .2); c.closePath(); c.fill(); } c.fillStyle = FLOE.slush + "55"; c.fillRect(0, 0, s, Math.max(1, s * .05)); };
PAINT.penitente = (c, s, r) => { PAINT.sastrugiSnow(c, s, r); c.fillStyle = FLOE.bladeShade + "66"; c.beginPath(); c.ellipse(s * .62, s * .86, s * .3, s * .08, 0, 0, TAU); c.fill(); const lean = s * (.06 + r() * .08);
  for (let k = 0; k < 3; k++) { const bx = s * (.24 + k * .24 + (r() - .5) * .06), top = s * (.04 + r() * .18 + (k === 1 ? 0 : .12)), w = s * (.07 + r() * .04);
    c.fillStyle = grad(c, bx - w, 0, bx + w, 0, [[0, FLOE.bladeA], [.6, FLOE.bladeB], [1, FLOE.bladeShade]]); c.beginPath(); c.moveTo(bx - w, s * .9); c.lineTo(bx + lean - w * .2, top); c.lineTo(bx + lean + w * .3, top + s * .05); c.lineTo(bx + w, s * .9); c.closePath(); c.fill(); } };
// The Karst Jungle (landscape version 32): a rainforest grown over limestone. Leaf litter in olive and rust with fallen leaves, fern brakes
// of bright fronds, moss banks starred with orchids (magenta, violet, white and apricot), grey fluted limestone ledges streaked with moss,
// mossy tower crowns with pale stone showing through, a bare pinnacle of fluted rock, tea-brown river water with a sheen and floating leaves,
// a bridge of lashed poles bound with lianas over it, a cenote's turquoise well with light falling into it and roots trailing down, its pale
// rim, and a strangler fig: a cage of grey roots round a lost trunk under a dark crown. All drawn once into the static ground cache.
const KJ = { loamA: "#448236", loamB: "#2a5a22", leaf: ["#8a6a2a", "#a2552a", "#6f8a34", "#c08a3a"], fernA: "#52b03e", fernB: "#2e7c24", frond: ["#86cf52", "#5fae3e", "#a6e070"],
  orchA: "#4c9a42", orchB: "#2c6e2a", bloom: ["#ff4fa0", "#d86cff", "#fff2fa", "#ffae4a"], stoneA: "#9cb3a8", stoneB: "#627a70", flute: "#4f5c54", mossA: "#6aa84a", mossB: "#3f7a32",
  riverA: "#786236", riverB: "#3b3320", sheen: "#d9c99a", pole: ["#a88a58", "#7a6038"], liana: "#4f8a32", cenA: "#4fe0d2", cenB: "#08627e", rimA: "#e2dcc4", rimB: "#b3ab92", root: "#6b5a3a",
  figBark: ["#a7a08c", "#6e6a5a"], figCrown: ["#2f6a28", "#1f4e1c", "#4f8f3a"] };
const leafScatter = (c, s, r, cols, n) => { for (let k = 0; k < n; k++) { c.fillStyle = cols[k % cols.length] + "cc"; c.beginPath(); c.ellipse(r() * s, r() * s, s * (.03 + r() * .03), s * (.015 + r() * .015), r() * TAU, 0, TAU); c.fill(); } };
const fronds = (c, s, r, n) => { c.lineWidth = Math.max(1, s * .025); for (let k = 0; k < n; k++) { const x = r() * s, y = s * (.2 + r() * .8), len = s * (.18 + r() * .14), a = -Math.PI / 2 + (r() - .5) * 1.4; c.strokeStyle = KJ.frond[k % 3]; c.beginPath(); c.moveTo(x, y); const ex = x + Math.cos(a) * len, ey = y + Math.sin(a) * len; c.quadraticCurveTo(x + Math.cos(a + .5) * len * .5, y + Math.sin(a + .5) * len * .5, ex, ey); c.stroke();
  for (let j = 1; j < 4; j++) { const f = j / 4, bx = x + (ex - x) * f, by = y + (ey - y) * f, l = len * .22 * (1 - f * .5); c.beginPath(); c.moveTo(bx, by); c.lineTo(bx - l, by - l * .3); c.moveTo(bx, by); c.lineTo(bx + l, by - l * .3); c.stroke(); } } };
PAINT.rainLoam = (c, s, r) => { c.fillStyle = grad(c, 0, 0, s, s, [[0, KJ.loamA], [1, KJ.loamB]]); c.fillRect(0, 0, s, s); leafScatter(c, s, r, KJ.leaf, 9); c.fillStyle = "#1a2a1255"; for (let k = 0; k < 3; k++) { c.beginPath(); c.arc(r() * s, r() * s, s * (.05 + r() * .05), 0, TAU); c.fill(); } };
PAINT.fernMoss = (c, s, r) => { c.fillStyle = grad(c, 0, 0, s, s, [[0, KJ.fernA], [1, KJ.fernB]]); c.fillRect(0, 0, s, s); fronds(c, s, r, 6); };
PAINT.orchidMoss = (c, s, r) => { c.fillStyle = grad(c, 0, 0, s, s, [[0, KJ.orchA], [1, KJ.orchB]]); c.fillRect(0, 0, s, s); fronds(c, s, r, 2);
  for (let k = 0; k < 6; k++) { const x = r() * s, y = r() * s, rad = Math.max(1.2, s * (.035 + r() * .025)); c.fillStyle = KJ.bloom[k % 4]; for (let p = 0; p < 5; p++) { const a = p / 5 * TAU; c.beginPath(); c.arc(x + Math.cos(a) * rad, y + Math.sin(a) * rad, rad * .75, 0, TAU); c.fill(); } c.fillStyle = "#ffe066"; c.beginPath(); c.arc(x, y, rad * .45, 0, TAU); c.fill(); } };
const limestone = (c, s, r) => { c.fillStyle = grad(c, 0, 0, s * .3, s, [[0, KJ.stoneA], [1, KJ.stoneB]]); c.fillRect(0, 0, s, s); c.strokeStyle = KJ.flute + "88"; c.lineWidth = Math.max(1, s * .03); for (let k = 0; k < 4; k++) { const x = s * (.12 + k * .24 + (r() - .5) * .08); c.beginPath(); c.moveTo(x, 0); c.quadraticCurveTo(x + (r() - .5) * s * .14, s * .5, x + (r() - .5) * s * .1, s); c.stroke(); } };
PAINT.karstStone = (c, s, r) => { limestone(c, s, r); c.fillStyle = KJ.mossA + "aa"; for (let k = 0; k < 3; k++) { c.beginPath(); c.ellipse(r() * s, r() * s * .6, s * (.1 + r() * .1), s * (.05 + r() * .05), 0, 0, TAU); c.fill(); } c.fillStyle = "#ffffff22"; c.fillRect(0, 0, s, Math.max(1, s * .05)); };
PAINT.karstMoss = (c, s, r) => { c.fillStyle = grad(c, 0, 0, s, s, [[0, KJ.mossA], [1, KJ.mossB]]); c.fillRect(0, 0, s, s); c.fillStyle = KJ.stoneA + "99"; for (let k = 0; k < 2; k++) { c.beginPath(); c.ellipse(r() * s, r() * s, s * (.07 + r() * .06), s * (.04 + r() * .03), r() * 3, 0, TAU); c.fill(); } fronds(c, s, r, 2); c.fillStyle = KJ.bloom[0]; if (r() < .4) { c.beginPath(); c.arc(r() * s, r() * s, Math.max(1, s * .03), 0, TAU); c.fill(); } };
PAINT.karstSpire = (c, s, r) => { PAINT.karstMoss(c, s, r); c.fillStyle = "#0000004d"; c.beginPath(); c.ellipse(s * .58, s * .86, s * .34, s * .1, 0, 0, TAU); c.fill();
  c.fillStyle = grad(c, s * .2, 0, s * .8, 0, [[0, KJ.stoneA], [.55, "#c9d0c6"], [1, KJ.stoneB]]); c.beginPath(); c.moveTo(s * .2, s * .9); c.lineTo(s * .36, s * .3); c.lineTo(s * .47, s * .02); c.lineTo(s * .58, s * .22); c.lineTo(s * .66, s * .12); c.lineTo(s * .8, s * .9); c.closePath(); c.fill();
  c.strokeStyle = KJ.flute + "aa"; c.lineWidth = Math.max(1, s * .025); for (let k = 0; k < 3; k++) { const x = s * (.36 + k * .12); c.beginPath(); c.moveTo(x, s * .88); c.lineTo(x + s * .03, s * (.3 + k * .05)); c.stroke(); } c.fillStyle = KJ.mossA + "cc"; c.beginPath(); c.ellipse(s * .5, s * .84, s * .3, s * .07, 0, 0, TAU); c.fill(); };
PAINT.jungleRiver = (c, s, r) => { c.fillStyle = grad(c, 0, 0, s * .35, s, [[0, KJ.riverA], [1, KJ.riverB]]); c.fillRect(0, 0, s, s); c.strokeStyle = KJ.sheen + "44"; c.lineWidth = 1; for (let k = 0; k < 2; k++) { const y = s * (.25 + r() * .5), x = r() * s * .5; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + s * .22, y - 2, x + s * .45, y); c.stroke(); } leafScatter(c, s, r, ["#6f9a34", "#b5762a"], 2); c.fillStyle = "#ffffff1c"; c.beginPath(); c.ellipse(s * (.3 + r() * .4), s * (.3 + r() * .4), s * .2, s * .05, 0, 0, TAU); c.fill(); };
PAINT.lianaBridge = (c, s, r) => { PAINT.jungleRiver(c, s, r); c.fillStyle = "#00000040"; c.fillRect(s * .1, s * .12, s * .86, s * .84); for (let k = 0; k < 5; k++) { const x = s * (.1 + k * .17); c.fillStyle = KJ.pole[k % 2]; c.fillRect(x, s * .04, s * .15, s * .92); c.fillStyle = "#ffffff22"; c.fillRect(x, s * .04, s * .04, s * .92); }
  c.strokeStyle = KJ.liana; c.lineWidth = Math.max(1.5, s * .05); for (const y of [.24, .74]) { c.beginPath(); c.moveTo(s * .06, s * y); c.lineTo(s * .94, s * (y + (r() - .5) * .04)); c.stroke(); } c.fillStyle = KJ.frond[1]; for (let k = 0; k < 4; k++) { c.beginPath(); c.ellipse(r() * s, s * (r() < .5 ? .24 : .74), s * .05, s * .025, r() * 3, 0, TAU); c.fill(); } };
// Version 33: a liana bridge strung between two karst towers at height: lashed poles across two liana ropes, leaves caught in them
// (drawn floating by drawLianaSpan, turned along its axis, with its rails when it has them).
PAINT.lianaSkyBridge = (c, s, r) => { c.fillStyle = "#24301a"; c.fillRect(0, 0, s, s); for (let k = 0; k < 5; k++) { const x = s * (.06 + k * .18); c.fillStyle = KJ.pole[k % 2]; c.fillRect(x, s * .1, s * .15, s * .8); c.fillStyle = "#ffffff26"; c.fillRect(x, s * .1, s * .04, s * .8); }
  c.strokeStyle = KJ.liana; c.lineWidth = Math.max(1.5, s * .06); for (const y of [.16, .84]) { c.beginPath(); c.moveTo(0, s * y); c.lineTo(s, s * (y + (r() - .5) * .04)); c.stroke(); } c.fillStyle = KJ.frond[1]; for (let k = 0; k < 4; k++) { c.beginPath(); c.ellipse(r() * s, s * (r() < .5 ? .16 : .84), s * .05, s * .025, r() * 3, 0, TAU); c.fill(); } };
PAINT.cenoteWater = (c, s, r) => { const g = c.createRadialGradient ? c.createRadialGradient(s * .45, s * .4, s * .05, s * .5, s * .5, s * .75) : null; if (g) { g.addColorStop(0, KJ.cenA); g.addColorStop(1, KJ.cenB); c.fillStyle = g; } else c.fillStyle = KJ.cenB; c.fillRect(0, 0, s, s);
  c.fillStyle = "#ffffff26"; c.beginPath(); c.moveTo(s * .2, 0); c.lineTo(s * .4, 0); c.lineTo(s * .62, s); c.lineTo(s * .42, s); c.closePath(); c.fill(); c.strokeStyle = "#d8fff855"; c.lineWidth = 1; c.beginPath(); c.ellipse(s * (.3 + r() * .4), s * (.4 + r() * .3), s * .14, s * .05, 0, 0, TAU); c.stroke();
  c.strokeStyle = KJ.root + "aa"; c.lineWidth = Math.max(1, s * .025); for (let k = 0; k < 2; k++) { const x = r() * s; c.beginPath(); c.moveTo(x, 0); c.quadraticCurveTo(x + (r() - .5) * s * .2, s * .3, x + (r() - .5) * s * .1, s * (.4 + r() * .3)); c.stroke(); } };
PAINT.cenoteRim = (c, s, r) => { c.fillStyle = grad(c, 0, 0, s, s, [[0, KJ.rimA], [1, KJ.rimB]]); c.fillRect(0, 0, s, s); c.strokeStyle = "#8f8873aa"; c.lineWidth = 1; for (let k = 0; k < 3; k++) { let x = r() * s, y = r() * s; c.beginPath(); c.moveTo(x, y); x += (r() - .5) * s * .5; y += (r() - .5) * s * .5; c.lineTo(x, y); c.stroke(); } c.fillStyle = KJ.mossA + "99"; for (let k = 0; k < 3; k++) { c.beginPath(); c.arc(r() * s, r() * s, s * (.04 + r() * .05), 0, TAU); c.fill(); } };
PAINT.stranglerFig = (c, s, r) => { PAINT.rainLoam(c, s, r); c.fillStyle = "#0000004d"; c.beginPath(); c.ellipse(s * .55, s * .82, s * .44, s * .14, 0, 0, TAU); c.fill();
  c.strokeStyle = KJ.figBark[1]; c.lineWidth = Math.max(2, s * .08); for (const [a, b] of [[.22, .44], [.78, .56], [.4, .5], [.62, .48]]) { c.beginPath(); c.moveTo(s * a, s * .9); c.quadraticCurveTo(s * (a + b) / 2, s * .62, s * b, s * .34); c.stroke(); }
  c.strokeStyle = KJ.figBark[0]; c.lineWidth = Math.max(1, s * .03); for (const [a, b] of [[.28, .58], [.72, .42]]) { c.beginPath(); c.moveTo(s * a, s * .86); c.lineTo(s * b, s * .4); c.stroke(); }
  for (let k = 0; k < 7; k++) { c.fillStyle = KJ.figCrown[k % 3]; c.beginPath(); c.arc(s * (.28 + r() * .44), s * (.12 + r() * .24), s * (.16 + r() * .08), 0, TAU); c.fill(); } c.fillStyle = "#ffffff1a"; c.beginPath(); c.arc(s * .4, s * .14, s * .12, 0, TAU); c.fill(); };
// The Lantern Wards (landscape version 34): a still-lit city. Rose cobbles with worn joints between the blocks, rose flagstones laid in
// courses on the forecourts and squares, lawns and flower beds in the gardens, teal canal water with lantern light on it, stone canal
// bridges, lantern towers of rose brick with a lit window (drawn on their faces: wardsFace), roof gardens on the landings, verdigris
// copper roofs, a fountain's basin, a lamp on its post, and a sky-bridge's gilded deck between two balustrades (drawn floating by
// drawCitySpan). All drawn once into the static ground cache: the windows and lamps glow without a frame's work.
const LW = { cobA: "#a8456a", cobB: "#7e2f4e", joint: "#4a1a2c", flagA: "#dc7a88", flagB: "#b85a6a", grassA: "#64a654", grassB: "#3e7a38", bloom: ["#ff7ab4", "#ffd46a", "#f4f0ff", "#c46cff"],
  canalA: "#28a6b4", canalB: "#0c5a6e", glow: "#ffd27a", brickA: "#cc5468", brickB: "#8e2e44", mortar: "#5a1e2e", window: ["#ffd36a", "#ffb84a", "#3a2030"], roofA: "#4cb8a0", roofB: "#237a68",
  terrA: "#86b860", terrB: "#5a8a44", stone: "#e2c494", rail: "#f6dca0" };
const cobbles = (c, s, r, a, b, n) => { c.fillStyle = grad(c, 0, 0, s, s, [[0, a], [1, b]]); c.fillRect(0, 0, s, s); c.strokeStyle = LW.joint + "aa"; c.lineWidth = Math.max(1, s * .03);
  for (let y = 0; y < n; y++) { const off = (y % 2) * s / (n * 2); for (let x = -1; x < n; x++) { c.beginPath(); c.ellipse(off + (x + .5) * s / n, (y + .5) * s / n, s / n * .42, s / n * .38, 0, 0, TAU); c.stroke(); } }
  c.fillStyle = "#ffffff18"; for (let k = 0; k < 4; k++) c.fillRect(r() * s, r() * s, s * .08, s * .04); };
PAINT.cityCobble = (c, s, r) => cobbles(c, s, r, LW.cobA, LW.cobB, 4);
PAINT.cityFlags = (c, s, r) => { c.fillStyle = grad(c, 0, 0, s, s, [[0, LW.flagA], [1, LW.flagB]]); c.fillRect(0, 0, s, s); c.strokeStyle = LW.mortar + "88"; c.lineWidth = Math.max(1, s * .025);
  for (const y of [0, .5]) { c.beginPath(); c.moveTo(0, s * y); c.lineTo(s, s * y); c.stroke(); const off = y ? .3 : .65; c.beginPath(); c.moveTo(s * off, s * y); c.lineTo(s * off, s * (y + .5)); c.stroke(); }
  c.fillStyle = "#ffffff1c"; for (let k = 0; k < 3; k++) { c.fillRect(r() * s * .8, r() * s * .8, s * .14, s * .05); } };
PAINT.cityGrass = (c, s, r) => { c.fillStyle = grad(c, 0, 0, s, s, [[0, LW.grassA], [1, LW.grassB]]); c.fillRect(0, 0, s, s); c.strokeStyle = "#9ad27a88"; c.lineWidth = 1;
  for (let k = 0; k < 10; k++) { const x = r() * s, y = r() * s; c.beginPath(); c.moveTo(x, y); c.lineTo(x + (r() - .5) * s * .08, y - s * .08); c.stroke(); } };
PAINT.cityBloom = (c, s, r) => { PAINT.cityGrass(c, s, r); for (let k = 0; k < 9; k++) { const x = r() * s, y = r() * s, rad = Math.max(1.2, s * (.03 + r() * .03)); c.fillStyle = LW.bloom[k % 4]; c.beginPath(); c.arc(x, y, rad, 0, TAU); c.fill(); c.fillStyle = "#fff6c8"; c.beginPath(); c.arc(x, y, rad * .35, 0, TAU); c.fill(); } };
PAINT.canalWater = (c, s, r) => { c.fillStyle = grad(c, 0, 0, s * .4, s, [[0, LW.canalA], [1, LW.canalB]]); c.fillRect(0, 0, s, s); c.strokeStyle = "#d8fbff55"; c.lineWidth = 1;
  for (let k = 0; k < 2; k++) { const y = s * (.25 + r() * .5), x = r() * s * .5; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + s * .22, y - 2, x + s * .45, y); c.stroke(); }
  c.fillStyle = LW.glow + "55"; c.beginPath(); c.ellipse(s * (.3 + r() * .4), s * (.3 + r() * .4), s * .06, s * .22, 0, 0, TAU); c.fill(); }; // a lantern's light lying on the water
PAINT.canalBridge = (c, s, r) => { c.fillStyle = grad(c, 0, 0, 0, s, [[0, LW.stone], [1, "#b89464"]]); c.fillRect(0, 0, s, s); c.strokeStyle = "#7a5a3a88"; c.lineWidth = Math.max(1, s * .025);
  for (let k = 1; k < 4; k++) { c.beginPath(); c.moveTo(s * k / 4, 0); c.lineTo(s * k / 4, s); c.stroke(); } c.fillStyle = "#00000022"; c.fillRect(0, 0, s, s * .08); c.fillRect(0, s * .92, s, s * .08); };
PAINT.cityTower = (c, s, r) => { c.fillStyle = grad(c, 0, 0, s, s, [[0, LW.brickA], [1, LW.brickB]]); c.fillRect(0, 0, s, s); c.strokeStyle = LW.mortar + "99"; c.lineWidth = Math.max(1, s * .02);
  for (let y = 1; y < 4; y++) { c.beginPath(); c.moveTo(0, s * y / 4); c.lineTo(s, s * y / 4); c.stroke(); } for (let y = 0; y < 4; y++) for (let x = (y % 2) * .5; x < 3; x++) { c.beginPath(); c.moveTo(s * (x + .25) / 3 * 1.0, s * y / 4); c.lineTo(s * (x + .25) / 3, s * (y + 1) / 4); c.stroke(); }
  c.fillStyle = "#ffffff20"; c.fillRect(0, 0, s, s * .06); };
PAINT.cityTerrace = (c, s, r) => { PAINT.cityFlags(c, s, r); c.fillStyle = grad(c, 0, 0, s, s, [[0, LW.terrA], [1, LW.terrB]]); c.fillRect(s * .1, s * .1, s * .32, s * .32); c.fillRect(s * .58, s * .58, s * .32, s * .32); for (let k = 0; k < 4; k++) { c.fillStyle = LW.bloom[k]; c.beginPath(); c.arc(s * (.2 + (k % 2) * .5 + r() * .1), s * (.2 + (k >> 1) * .5 + r() * .1), Math.max(1, s * .03), 0, TAU); c.fill(); } };
PAINT.cityRoof = (c, s, r) => { c.fillStyle = grad(c, 0, 0, s, s, [[0, LW.roofA], [1, LW.roofB]]); c.fillRect(0, 0, s, s); c.strokeStyle = "#16564a99"; c.lineWidth = Math.max(1, s * .03);
  for (let k = 1; k < 5; k++) { c.beginPath(); c.moveTo(s * k / 5, 0); c.lineTo(s * k / 5, s); c.stroke(); } c.fillStyle = "#c8fff044"; c.fillRect(0, 0, s, s * .08); c.fillStyle = "#e8d08a"; c.fillRect(s * .46, s * .44, s * .08, s * .12); };
PAINT.citySkyBridge = (c, s, r) => { c.fillStyle = "#6a3a3a"; c.fillRect(0, 0, s, s); c.fillStyle = grad(c, 0, 0, 0, s, [[0, LW.stone], [1, "#c09a5a"]]); c.fillRect(0, s * .14, s, s * .72); c.strokeStyle = "#8a6a3a99"; c.lineWidth = Math.max(1, s * .02);
  for (let k = 1; k < 4; k++) { c.beginPath(); c.moveTo(s * k / 4, s * .14); c.lineTo(s * k / 4, s * .86); c.stroke(); } c.fillStyle = LW.rail; c.fillRect(0, s * .1, s, s * .06); c.fillRect(0, s * .84, s, s * .06); };
PAINT.cityFountain = (c, s, r) => { PAINT.cityFlags(c, s, r); c.fillStyle = "#e8d8c0"; c.beginPath(); c.arc(s * .5, s * .52, s * .46, 0, TAU); c.fill(); const g = c.createRadialGradient ? c.createRadialGradient(s * .45, s * .45, s * .04, s * .5, s * .52, s * .4) : null;
  if (g) { g.addColorStop(0, "#c8fbff"); g.addColorStop(1, "#1f8fa0"); c.fillStyle = g; } else c.fillStyle = "#3ab0c0"; c.beginPath(); c.arc(s * .5, s * .52, s * .38, 0, TAU); c.fill();
  c.fillStyle = "#f2e6d2"; c.beginPath(); c.arc(s * .5, s * .5, s * .1, 0, TAU); c.fill(); c.strokeStyle = "#ffffffaa"; c.lineWidth = Math.max(1, s * .025); for (let k = 0; k < 4; k++) { const a = k / 4 * TAU + .4; c.beginPath(); c.moveTo(s * .5, s * .46); c.quadraticCurveTo(s * (.5 + Math.cos(a) * .2), s * .2, s * (.5 + Math.cos(a) * .3), s * (.5 + Math.sin(a) * .2)); c.stroke(); } };
// a Grove Ascent's old lantern on its post, standing in the moss (grove-ascent.ts): its post's foot and a warm pool of light on the moss
PAINT.groveLantern = (c, s, r) => { PAINT.fungusFloor(c, s, r); groveLanternPost(c, s); };
function groveLanternPost(c, s) { const g = c.createRadialGradient ? c.createRadialGradient(s * .5, s * .35, 0, s * .5, s * .35, s * .55) : null; if (g) { g.addColorStop(0, "#ffc86acc"); g.addColorStop(1, "#ffc86a00"); c.fillStyle = g; c.fillRect(0, 0, s, s); }
  c.fillStyle = "#4a3422"; c.fillRect(s * .46, s * .3, s * .08, s * .6); c.fillStyle = "#2a1d14"; c.fillRect(s * .36, s * .22, s * .28, s * .1); c.fillStyle = "#ffd88a"; c.fillRect(s * .41, s * .32, s * .18, s * .16); c.fillStyle = "#6a4a2a"; c.fillRect(s * .38, s * .46, s * .24, s * .05); }
// The Ashwood (grove-ascent.ts GROVE_PASSES.look 7, the default grove from pin 2): pale ash ground with green moss and a fleck of red,
// petrified roots ash-white over it, a cage of petrified roots for its wall, and the old lantern stood on the ash. Not black, not dusty.
const ASHWOOD = Object.freeze({ ground: ["#aeb0a3", "#919387"], moss: ["#6e8d48aa", "#86a85899"], speck: "#e6e0d088", red: "#b8382cbb", root: ["#d9d1c0", "#8a8478"], rootGround: ["#b6ae9e", "#9a9384"], crown: ["#5d7f3a", "#7aa04a", "#9c978c"] });
PAINT.ashMoss = (c, s, r) => { const A = ASHWOOD; c.fillStyle = grad(c, 0, 0, s, s, [[0, A.ground[0]], [1, A.ground[1]]]); c.fillRect(0, 0, s, s);
  for (let i = 0; i < 7; i++) { c.fillStyle = r() < .55 ? A.moss[i % 2] : A.speck; c.beginPath(); c.arc(r() * s, r() * s, 1 + r() * 1.8, 0, TAU); c.fill(); } if (r() < .3) { c.fillStyle = A.red; c.fillRect(r() * s * .9, r() * s * .9, 2, 2); } };
PAINT.ashRoot = (c, s, r) => { const A = ASHWOOD; c.fillStyle = grad(c, 0, 0, s, s, [[0, A.rootGround[0]], [1, A.rootGround[1]]]); c.fillRect(0, 0, s, s);
  for (let i = 0; i < 5; i++) { c.fillStyle = A.moss[i % 2]; c.beginPath(); c.arc(r() * s, r() * s, 1 + r() * 1.6, 0, TAU); c.fill(); } c.lineCap = "round";
  for (let i = 0; i < 2; i++) { const y = r() * s, y1 = y + (r() - .5) * s * .5, y2 = y + (r() - .5) * s * .5, y3 = y + (r() - .5) * s * .3; c.strokeStyle = A.root[1]; c.lineWidth = Math.max(1.5, s * .07); c.beginPath(); c.moveTo(0, y + 1); c.bezierCurveTo(s * .3, y1 + 1, s * .7, y2 + 1, s, y3 + 1); c.stroke();
    c.strokeStyle = A.root[0]; c.lineWidth = Math.max(1, s * .045); c.beginPath(); c.moveTo(0, y); c.bezierCurveTo(s * .3, y1, s * .7, y2, s, y3); c.stroke(); } c.lineCap = "butt"; };
PAINT.petrifiedCage = (c, s, r) => { const A = ASHWOOD; PAINT.ashMoss(c, s, r); c.fillStyle = "#3a36302e"; c.beginPath(); c.ellipse(s * .55, s * .82, s * .44, s * .14, 0, 0, TAU); c.fill();
  c.strokeStyle = A.root[1]; c.lineWidth = Math.max(2, s * .08); for (const [a, b] of [[.22, .44], [.78, .56], [.4, .5], [.62, .48]]) { c.beginPath(); c.moveTo(s * a, s * .9); c.quadraticCurveTo(s * (a + b) / 2, s * .62, s * b, s * .34); c.stroke(); }
  c.strokeStyle = A.root[0]; c.lineWidth = Math.max(1, s * .035); for (const [a, b] of [[.28, .58], [.72, .42], [.46, .52]]) { c.beginPath(); c.moveTo(s * a, s * .86); c.lineTo(s * b, s * .4); c.stroke(); }
  for (let k = 0; k < 6; k++) { c.fillStyle = A.crown[k % 3]; c.beginPath(); c.arc(s * (.28 + r() * .44), s * (.12 + r() * .24), s * (.13 + r() * .07), 0, TAU); c.fill(); } c.fillStyle = A.red; c.beginPath(); c.arc(s * (.35 + r() * .3), s * (.16 + r() * .14), s * .045, 0, TAU); c.fill(); };
PAINT.ashLantern = (c, s, r) => { PAINT.ashMoss(c, s, r); groveLanternPost(c, s); };
// The Ashwood's tree tiles in the Standard View (setTreeLook's `paint`: canopyBranch -> ashBranch, ...), in the colours of its
// stdWood.wood (grove-ascent.ts): pale grey and cream planks of petrified wood, a muted grey-green crown with grey patches, a red fleck.
// Painted only while an Ashwood grove is drawn (treeWoodNow set); cached per kind as every tile's paint is.
const ashWood = () => treeWoodNow?.wood;
PAINT.ashBranch = (c, s, r) => { const A = ashWood(); if (!A) return PAINT.canopyBranch(c, s, r); c.fillStyle = grad(c, 0, 0, s, s, [[0, A.plank[0]], [1, A.plank[1]]]); c.fillRect(0, 0, s, s); c.strokeStyle = A.grain; c.lineWidth = 1;
  for (let k = 0; k < 5; k++) { const y = s * (.15 + k * .17) + (r() - .5) * 2; c.beginPath(); c.moveTo(0, y); c.bezierCurveTo(s * .3, y + (r() - .5) * 3, s * .7, y + (r() - .5) * 3, s, y); c.stroke(); }
  c.fillStyle = "#00000014"; c.fillRect(0, s * .82, s, s * .18); if (r() < .4) { c.fillStyle = A.moss; c.beginPath(); c.ellipse(s * (.2 + r() * .6), s * (.2 + r() * .5), s * .12, s * .06, r() * 3, 0, TAU); c.fill(); } if (r() < .15) { c.fillStyle = A.red; c.fillRect(s * (.2 + r() * .6), s * (.2 + r() * .6), 2, 2); } };
PAINT.ashCrown = (c, s, r) => { const A = ashWood(); if (!A) return PAINT.canopyCrown(c, s, r); c.fillStyle = grad(c, 0, 0, s, s, [[0, A.crown[0]], [1, A.crown[1]]]); c.fillRect(0, 0, s, s);
  for (let i = 0; i < 14; i++) { c.fillStyle = A.crownSpeck[Math.floor(r() * A.crownSpeck.length)] + "dd"; c.beginPath(); c.ellipse(r() * s, r() * s, 2 + r() * 3, 1.5 + r() * 2, r() * 3, 0, TAU); c.fill(); } if (r() < .25) { c.fillStyle = A.red; c.beginPath(); c.arc(r() * s, r() * s, 1.5, 0, TAU); c.fill(); } };
PAINT.ashTrunk = (c, s, r) => { PAINT.ashCrown(c, s, r); c.fillStyle = "#00000014"; c.fillRect(0, 0, s, s); };
PAINT.ashLeaf = (c, s, r) => { const A = ashWood(); if (!A) return PAINT.canopyLeaf(c, s, r); c.fillStyle = A.leaf; c.fillRect(0, 0, s, s);
  for (let i = 0; i < 10; i++) { c.fillStyle = A.leafSpeck[Math.floor(r() * A.leafSpeck.length)] + "bb"; c.beginPath(); c.ellipse(r() * s, r() * s, 2 + r() * 2, 1 + r(), r() * 3, 0, TAU); c.fill(); } };
PAINT.cityLamp = (c, s, r) => { PAINT.cityFlags(c, s, r); const g = c.createRadialGradient ? c.createRadialGradient(s * .5, s * .3, 0, s * .5, s * .3, s * .5) : null; if (g) { g.addColorStop(0, "#ffe08acc"); g.addColorStop(1, "#ffe08a00"); c.fillStyle = g; c.fillRect(0, 0, s, s); }
  c.fillStyle = "#00000044"; c.beginPath(); c.ellipse(s * .56, s * .86, s * .16, s * .06, 0, 0, TAU); c.fill(); c.fillStyle = "#2a1e26"; c.fillRect(s * .46, s * .3, s * .08, s * .56); c.fillRect(s * .38, s * .82, s * .24, s * .06);
  c.fillStyle = "#3a2a30"; c.fillRect(s * .36, s * .14, s * .28, s * .2); c.fillStyle = LW.glow; c.fillRect(s * .4, s * .17, s * .2, s * .14); c.fillStyle = "#fff6d8"; c.fillRect(s * .46, s * .2, s * .08, s * .08); };
// Release 723: the Thornglass Caldera (far-domains.ts): black basalt seamed with fire, a worn fighting floor, ground strewn with
// shards, and crystals as tall as towers bursting out of the rock (drawn whole on their tile, in the static ground cache).
const crack = (c, s, r, n, col) => { c.strokeStyle = col; c.lineWidth = Math.max(1, s * .035); for (let i = 0; i < n; i++) { let x = r() * s, y = r() * s; c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 3; k++) { x += (r() - .5) * s * .5; y += (r() - .5) * s * .5; c.lineTo(x, y); } c.stroke(); } };
PAINT.thornBasalt = (c, s, r) => { c.fillStyle = grad(c, 0, 0, s, s, [[0, "#2a2027"], [1, "#17121a"]]); c.fillRect(0, 0, s, s); for (let i = 0; i < 6; i++) { c.fillStyle = r() < .5 ? "#3a2c3533" : "#0a080c55"; c.beginPath(); c.ellipse(r() * s, r() * s, s * (.08 + r() * .15), s * (.05 + r() * .08), r() * 3, 0, TAU); c.fill(); } crack(c, s, r, 2, "#ff6a1f66"); crack(c, s, r, 1, "#ffb04a44"); };
PAINT.thornFloor = (c, s, r) => { c.fillStyle = grad(c, 0, 0, s, s, [[0, "#3e3138"], [1, "#2c2229"]]); c.fillRect(0, 0, s, s); c.strokeStyle = "#1a131855"; c.lineWidth = 1; c.strokeRect(.5, .5, s - 1, s - 1); for (let i = 0; i < 4; i++) { c.fillStyle = "#ffffff0a"; c.fillRect(r() * s, r() * s, s * .2, 1.5); } crack(c, s, r, 1, "#ff7a2a55"); };
PAINT.thornShards = (c, s, r) => { PAINT.thornBasalt(c, s, r); for (let i = 0; i < 3; i++) { const x = r() * s, y = r() * s, h = s * (.08 + r() * .14), w = h * .35, col = ["#b48cff", "#7fe0ff", "#ff9ad8"][Math.floor(r() * 3)]; c.fillStyle = col + "cc"; c.beginPath(); c.moveTo(x - w, y); c.lineTo(x, y - h); c.lineTo(x + w, y); c.closePath(); c.fill(); c.fillStyle = "#ffffff88"; c.fillRect(x - .5, y - h * .8, 1, h * .5); } };
PAINT.thornCrystal = PAINT.thornBasalt;
// The caldera's lava: rock beneath, the melt rounded off where two sides meet rock, a dark crust at its edge; rock beside lava
// glows on that side (thornGlow, drawn over the rock tiles).
function drawThornLava(ctx, t, x, y, s, tiles, w) {
  const px = x * s, py = y * s, lava = (dx, dy) => { const n = tiles?.[(y + dy) * w + x + dx]; return !n || x + dx < 0 || x + dx >= w || n.kind === "lava"; };
  const N = lava(0, -1), S = lava(0, 1), E = lava(1, 0), W = lava(-1, 0), R = s * .5, rad = [!N && !W ? R : 0, !N && !E ? R : 0, !S && !E ? R : 0, !S && !W ? R : 0];
  const rock = topTexture("thornBasalt", (t.detail || 0) % 4, s); if (rock) ctx.drawImage(rock, px, py, s + .5, s + .5); else { ctx.save(); ctx.translate(px, py); PAINT.thornBasalt(ctx, s, rand(1)); ctx.restore(); }
  const e = s * .4, X = px - (W ? e : 0), Y = py - (N ? e : 0), WW = s + .5 + (W ? e : 0) + (E ? e : 0), HH = s + .5 + (N ? e : 0) + (S ? e : 0); // reaches past the sides that meet more lava, so its crust shows only toward rock
  const shape = () => { ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(X, Y, WW, HH, rad); else ctx.rect(X, Y, WW, HH); };
  ctx.save(); ctx.beginPath(); ctx.rect(px, py, s + .5, s + .5); ctx.clip(); shape(); ctx.clip();
  ctx.fillStyle = "#ff6a18"; ctx.fillRect(px, py, s + .5, s + .5); const q = rand(x * 41 + y * 23 + 7); // the melt: one colour across the river, lit and crusted by the tile's place, so no tile repeats
  for (let i = 0; i < 3; i++) { const g = ctx.createRadialGradient(px + q() * s, py + q() * s, 0, px + q() * s, py + q() * s, s * (.35 + q() * .3)); g.addColorStop(0, "rgba(255,230,120,.75)"); g.addColorStop(1, "rgba(255,230,120,0)"); ctx.fillStyle = g; ctx.fillRect(px, py, s + .5, s + .5); }
  for (let i = 0; i < 3; i++) { ctx.fillStyle = "#7a1c0a99"; ctx.beginPath(); ctx.ellipse(px + q() * s, py + q() * s, s * (.06 + q() * .12), s * (.03 + q() * .04), q() * 3, 0, TAU); ctx.fill(); }
  ctx.strokeStyle = "#3a120a"; ctx.lineWidth = Math.max(2, s * .12); shape(); ctx.stroke(); // the crust, inside the clip so only its inner half shows
  ctx.restore();
  if (!staticPass) animate(ctx, t, px, py, s);
}
export function thornGlow(ctx, t, x, y, s, tiles, w) {
  if (t.landscape !== "thornglass" || t.kind === "lava" || t.kind === "thornCrystal") return;
  const px = x * s, py = y * s, lava = (dx, dy) => tiles?.[(y + dy) * w + x + dx]?.kind === "lava";
  for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) { if (!lava(dx, dy)) continue;
    const x0 = dx > 0 ? px + s : px, y0 = dy > 0 ? py + s : py, g = dx ? ctx.createLinearGradient(x0, 0, x0 - dx * s * .6, 0) : ctx.createLinearGradient(0, y0, 0, y0 - dy * s * .6);
    g.addColorStop(0, "rgba(255,110,30,.42)"); g.addColorStop(1, "rgba(255,110,30,0)"); ctx.fillStyle = g; ctx.fillRect(px, py, s + .5, s + .5); }
}
// Release 724: the world beasts' domains (domain-looks.ts). Ground, floor and strewn ground are painted from each domain's
// colours; landmarks by their shape; the hazard in its melt colours with a crust toward the ground and a glow onto it.
for (const id of Object.keys(DOMAIN_LOOKS)) {
  const L = DOMAIN_LOOKS[id], K = domainKinds(id), [g0, g1, speck, seam] = L.ground, [f0, f1, fl] = L.floorTone, [s0, s1] = L.scatter;
  PAINT[K.ground] = (c, s, r) => { c.fillStyle = grad(c, 0, 0, s, s, [[0, g0], [1, g1]]); c.fillRect(0, 0, s, s); for (let i = 0; i < 7; i++) { c.fillStyle = r() < .5 ? speck + "55" : "#00000033"; c.beginPath(); c.ellipse(r() * s, r() * s, s * (.05 + r() * .12), s * (.03 + r() * .07), r() * 3, 0, TAU); c.fill(); } crack(c, s, r, 1, seam); };
  PAINT[K.floor] = (c, s, r) => { c.fillStyle = grad(c, 0, 0, s, s, [[0, f0], [1, f1]]); c.fillRect(0, 0, s, s); c.strokeStyle = "#00000022"; c.lineWidth = 1; c.strokeRect(.5, .5, s - 1, s - 1); for (let i = 0; i < 4; i++) { c.fillStyle = fl + "14"; c.fillRect(r() * s, r() * s, s * .22, 1.5); } crack(c, s, r, 1, seam); };
  PAINT[K.scatter] = (c, s, r) => { PAINT[K.ground](c, s, r); for (let i = 0; i < 4; i++) { const x = r() * s, y = r() * s, z = s * (.05 + r() * .08); c.fillStyle = (r() < .5 ? s0 : s1) + "cc"; c.beginPath(); c.ellipse(x, y, z, z * .7, r() * 3, 0, TAU); c.fill(); } };
  PAINT[K.feature] = PAINT[K.ground]; PAINT[K.thicket] = PAINT[K.ground];
}
const groundOf = (t) => t.landscape === "arena" ? domainKinds(t.look).ground : "thornBasalt";
function drawGroundUnder(ctx, kind, t, px, py, s) { const tex = topTexture(kind, (t.detail || 0) % 4, s); if (tex) ctx.drawImage(tex, px, py, s + .5, s + .5); else if (PAINT[kind]) { ctx.save(); ctx.translate(px, py); PAINT[kind](ctx, s, rand((t.detail || 0) % 4 + 1)); ctx.restore(); } }
// A domain's hazard: the ground beneath, the hazard rounded off where two sides meet ground, a crust at its edge, and its own
// surface: melt (lava, black fire, slag, embers), toxic water, open sea, a starless void, a sand pit.
function drawArenaHazard(ctx, t, x, y, s, tiles, w) {
  const look = DOMAIN_LOOKS[t.look]?.hazard?.look || "lava", M = DOMAIN_MELTS[look], px = x * s, py = y * s, same = (dx, dy) => { const n = tiles?.[(y + dy) * w + x + dx]; return !n || x + dx < 0 || x + dx >= w || n.kind === t.kind; };
  const N = same(0, -1), S = same(0, 1), E = same(1, 0), W = same(-1, 0), R = s * .5, rad = [!N && !W ? R : 0, !N && !E ? R : 0, !S && !E ? R : 0, !S && !W ? R : 0];
  drawGroundUnder(ctx, groundOf(t), t, px, py, s);
  const e = s * .4, X = px - (W ? e : 0), Y = py - (N ? e : 0), WW = s + .5 + (W ? e : 0) + (E ? e : 0), HH = s + .5 + (N ? e : 0) + (S ? e : 0);
  const shape = () => { ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(X, Y, WW, HH, rad); else ctx.rect(X, Y, WW, HH); };
  ctx.save(); ctx.beginPath(); ctx.rect(px, py, s + .5, s + .5); ctx.clip(); shape(); ctx.clip();
  ctx.fillStyle = M[0]; ctx.fillRect(px, py, s + .5, s + .5); const q = rand(x * 41 + y * 23 + 7);
  if (look === "void") { for (let i = 0; i < 4; i++) { ctx.fillStyle = q() < .5 ? "#ffffff" : "#b8b0ff"; ctx.globalAlpha = .2 + q() * .5; ctx.fillRect(px + q() * s, py + q() * s, 1.2, 1.2); } ctx.globalAlpha = 1; }
  else if (look === "pit") { const g = ctx.createRadialGradient(px + s / 2, py + s / 2, 0, px + s / 2, py + s / 2, s * .8); g.addColorStop(0, "#0a0604"); g.addColorStop(1, M[0]); ctx.fillStyle = g; ctx.fillRect(px, py, s + .5, s + .5); }
  else for (let i = 0; i < 3; i++) { const g = ctx.createRadialGradient(px + q() * s, py + q() * s, 0, px + q() * s, py + q() * s, s * (.35 + q() * .3)); g.addColorStop(0, M[1]); g.addColorStop(1, "rgba(0,0,0,0)"); ctx.fillStyle = g; ctx.fillRect(px, py, s + .5, s + .5); }
  if (look === "sea") { ctx.strokeStyle = "#ffffff33"; ctx.lineWidth = 1; for (let i = 0; i < 2; i++) { const yy = py + q() * s; ctx.beginPath(); ctx.moveTo(px, yy); ctx.quadraticCurveTo(px + s / 2, yy - 3, px + s, yy); ctx.stroke(); } }
  ctx.strokeStyle = M[3]; ctx.lineWidth = Math.max(2, s * (look === "sea" ? .08 : .12)); shape(); ctx.stroke();
  ctx.restore();
  if (!staticPass && (t.kind === "lava")) animate(ctx, t, px, py, s);
}
function arenaGlow(ctx, t, x, y, s, tiles, w) {
  const Z = DOMAIN_LOOKS[t.look]?.hazard; if (!Z || Z.kind === "thicket") return; const M = DOMAIN_MELTS[Z.look], px = x * s, py = y * s;
  for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) { const n = tiles?.[(y + dy) * w + x + dx]; if (!n || n.kind !== Z.kind || n.look !== t.look) continue;
    const x0 = dx > 0 ? px + s : px, y0 = dy > 0 ? py + s : py, g = dx ? ctx.createLinearGradient(x0, 0, x0 - dx * s * .6, 0) : ctx.createLinearGradient(0, y0, 0, y0 - dy * s * .6);
    g.addColorStop(0, M[2]); g.addColorStop(1, "rgba(0,0,0,0)"); ctx.fillStyle = g; ctx.fillRect(px, py, s + .5, s + .5); }
}
// A domain's landmarks, by shape: prisms of crystal or ice ("spike"), black monoliths ("slab"), charred columns, ribs of bone or
// stone, burnt trees hung with husks, humming pylons, and great briars. The front tile of a cluster carries its tower.
// The Hourward's blight (far-domains.ts dressDialLand marks it `blight`): a dusk stain laid over the country's own ground, not a paving
// over it. The ground under it is the nearest open neighbour's (within `reach` tiles); the stain is `edge` strong at the patch's edge,
// `per` stronger for each blighted side, so a patch fades in at its rim. With no such neighbour, the blight is drawn whole, as before.
export const BLIGHT_VIEW = Object.freeze({ reach: 2, edge: .42, per: .1 });
function drawBlight(ctx, t, x, y, s, tiles, w) {
  if (!tiles || !w) return false; const B = BLIGHT_VIEW, at = (dx, dy) => (x + dx < 0 || x + dx >= w ? null : tiles[(y + dy) * w + x + dx]); let base = null, n = 0;
  for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) if (at(dx, dy)?.blight) n++;
  for (let r = 1; r <= B.reach && !base; r++) for (let dy = -r; dy <= r && !base; dy++) for (let dx = -r; dx <= r && !base; dx++) { const q = at(dx, dy); if (q && !q.blight && q.landscape && q.landscape !== "arena" && !q.blocked && !(q.elev > 0) && !q.slope && !q.water && PAINT[q.kind]) base = q; }
  if (!base) return false; const under = topTexture(base.kind, (base.detail || 0) % 4, s), stain = topTexture(t.kind, (t.detail || 0) % 4, s); if (!under || !stain) return false;
  const px = x * s, py = y * s; ctx.drawImage(under, px, py, s + .5, s + .5); const a = ctx.globalAlpha; ctx.globalAlpha = a * Math.min(1, B.edge + B.per * n); ctx.drawImage(stain, px, py, s + .5, s + .5); ctx.globalAlpha = a; return true;
}
// The Hourward's melting clocks (far-domains.ts DIAL_LAND): how much larger than a tile they are drawn.
export const MELT_CLOCK_VIEW = Object.freeze({ scale: 1.75 });
function drawArenaFeature(ctx, t, x, y, s) {
  const L = DOMAIN_LOOKS[t.look], F = L.features, H = F.hues[(t.hue || 0) % F.hues.length], px = x * s, gy = y * s, r = rand((t.detail || 0) * 7 + x * 3 + y * 11 + 1), tall = (t.tower || 0) * s;
  drawGroundUnder(ctx, domainKinds(t.look).ground, t, px, gy, s);
  ctx.fillStyle = "#00000044"; ctx.beginPath(); ctx.ellipse(px + s / 2, gy + s * .85, s * .55, s * .2, 0, 0, TAU); ctx.fill();
  const prism = (bx, by, h, w, lean, flat = 0) => { const tx = bx + Math.sin(lean) * h, ty = by - Math.cos(lean) * h, sh = h * (flat ? .02 : .2), sx = Math.sin(lean) * (h - sh), sy = -Math.cos(lean) * (h - sh), nx = Math.cos(lean) * w, ny = Math.sin(lean) * w, fw = flat ? w * .9 : 0;
    ctx.fillStyle = grad(ctx, bx, by, tx, ty, [[0, H[0]], [.55, H[1]], [1, H[2]]]); ctx.beginPath(); ctx.moveTo(bx - nx, by - ny); ctx.lineTo(bx - nx + sx, by - ny + sy); ctx.lineTo(tx - fw, ty); ctx.lineTo(bx + sx, by + sy); ctx.lineTo(bx, by); ctx.closePath(); ctx.fill();
    ctx.fillStyle = grad(ctx, bx, by, tx, ty, [[0, "#00000088"], [.6, H[0]], [1, H[1]]]); ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx + sx, by + sy); ctx.lineTo(tx + fw, ty); ctx.lineTo(bx + nx + sx, by + ny + sy); ctx.lineTo(bx + nx, by + ny); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = H[2] + "cc"; ctx.lineWidth = Math.max(1, s * .03); ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx + sx, by + sy); ctx.lineTo(tx, ty); ctx.stroke(); };
  const base = () => ({ bx: px + s * (.2 + r() * .6), by: gy + s * (.78 + r() * .18) });
  if (F.shape === "spike" || F.shape === "slab") {
    const slab = F.shape === "slab", n = tall ? (slab ? 2 : 5) : (slab ? 1 : 2 + Math.floor(r() * 2)), list = [];
    for (let i = 0; i < n; i++) { const b = base(), big = tall && i < 2; list.push({ ...b, h: big ? tall * (.7 + r() * .3) : s * (.5 + r() * .8), w: s * (slab ? (big ? .42 : .3) : big ? .22 : .12) * (.8 + r() * .4), lean: (r() - .5) * (slab ? .15 : .7) }); }
    list.sort((a, b) => a.by - b.by); for (const p of list) prism(p.bx, p.by, p.h, p.w, p.lean, slab);
    if (slab && tall) { ctx.fillStyle = H[2] + "55"; ctx.fillRect(px + s * .45, gy + s * .8 - tall * .8, 1.5, tall * .5); } // a seam of light in the stone
  } else if (F.shape === "column") {
    const n = tall ? 2 : 1; for (let i = 0; i < n; i++) { const { bx, by } = base(), h = i === 0 && tall ? tall : s * (.6 + r() * .9), w = s * (.22 + r() * .1);
      ctx.fillStyle = grad(ctx, bx - w, 0, bx + w, 0, [[0, H[0]], [.4, H[1]], [1, H[0]]]); ctx.fillRect(bx - w, by - h, w * 2, h);
      ctx.fillStyle = "#00000055"; for (let k = 1; k < 4; k++) ctx.fillRect(bx - w, by - h * k / 4, w * 2, 1.5);
      ctx.fillStyle = H[1]; ctx.beginPath(); ctx.ellipse(bx, by - h, w, w * .35, 0, 0, TAU); ctx.fill(); ctx.fillStyle = H[2] + "88"; ctx.beginPath(); ctx.ellipse(bx, by - h - s * .08, w * .5, w * .3, 0, 0, TAU); ctx.fill(); } // its top still smoulders
  } else if (F.shape === "rib") {
    const n = tall ? 3 : 2, h = tall || s * (.7 + r() * .5); ctx.lineCap = "round";
    for (let i = 0; i < n; i++) { const bx = px + s * (.15 + i * .3), lean = (r() - .5) * .3, hh = h * (.65 + r() * .35); ctx.strokeStyle = H[1]; ctx.lineWidth = s * .14; ctx.beginPath(); ctx.moveTo(bx, gy + s * .85); ctx.quadraticCurveTo(bx - s * .35 + lean * s, gy + s * .85 - hh * .7, bx + s * .2, gy + s * .85 - hh); ctx.stroke(); ctx.strokeStyle = H[2] + "aa"; ctx.lineWidth = s * .04; ctx.stroke(); }
    ctx.lineCap = "butt";
  } else if (F.shape === "tree") {
    const bx = px + s * .5, by = gy + s * .85, h = tall || s * (.8 + r() * .6); ctx.strokeStyle = H[1]; ctx.lineCap = "round"; ctx.lineWidth = s * .2; ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx + (r() - .5) * s * .2, by - h); ctx.stroke();
    const branch = (x0, y0, a, len, wd, depth) => { if (depth > 3 || len < s * .12) return; const x1 = x0 + Math.cos(a) * len, y1 = y0 + Math.sin(a) * len; ctx.lineWidth = wd; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); if (depth >= 2 && r() < .6) { ctx.save(); ctx.fillStyle = H[2]; ctx.beginPath(); ctx.ellipse(x1, y1 + s * .12, s * .06, s * .12, 0, 0, TAU); ctx.fill(); ctx.restore(); } branch(x1, y1, a - .5 - r() * .3, len * .7, wd * .65, depth + 1); branch(x1, y1, a + .5 + r() * .3, len * .7, wd * .65, depth + 1); };
    branch(bx, by - h * .7, -Math.PI / 2 - .6, h * .35, s * .1, 0); branch(bx, by - h * .85, -Math.PI / 2 + .5, h * .32, s * .09, 0); ctx.lineCap = "butt";
  } else if (F.shape === "pylon") {
    const bx = px + s * .5, by = gy + s * .88, h = tall || s * (.9 + r() * .5), w = s * .28;
    ctx.fillStyle = grad(ctx, bx - w, 0, bx + w, 0, [[0, H[0]], [.5, H[1]], [1, H[0]]]); ctx.beginPath(); ctx.moveTo(bx - w, by); ctx.lineTo(bx - w * .7, by - h); ctx.lineTo(bx + w * .7, by - h); ctx.lineTo(bx + w, by); ctx.closePath(); ctx.fill();
    ctx.fillStyle = H[2]; ctx.fillRect(bx - 1.5, by - h * .92, 3, h * .75); ctx.globalAlpha = .35; ctx.fillRect(bx - w * .5, by - h * .92, w, h * .75); ctx.globalAlpha = 1; // its glowing core
    ctx.fillStyle = "#00000066"; for (let k = 1; k < 5; k++) ctx.fillRect(bx - w, by - h * k / 5, w * 2, 1.5); ctx.fillStyle = H[2]; ctx.beginPath(); ctx.arc(bx, by - h - s * .06, s * .07, 0, TAU); ctx.fill();
  } else if (F.shape === "bell") { // 2026-12-27, the Square of Fallen Bells: great bells fallen on their sides, half sunk, and ruined belfry piers with a bell hung crooked
    const bell = (bx, by, len, ang) => { const lip = len * .62; ctx.save(); ctx.translate(bx, by); ctx.rotate(ang);
      ctx.fillStyle = grad(ctx, -lip, 0, lip, 0, [[0, H[0]], [.4, H[1]], [1, H[0]]]); ctx.beginPath(); ctx.moveTo(-lip * .3, -len * .5); ctx.quadraticCurveTo(-lip * .45, len * .05, -lip, len * .5); ctx.lineTo(lip, len * .5); ctx.quadraticCurveTo(lip * .45, len * .05, lip * .3, -len * .5); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#06080a"; ctx.beginPath(); ctx.ellipse(0, len * .5, lip, lip * .3, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = H[2] + "aa"; ctx.lineWidth = Math.max(1, s * .03); ctx.beginPath(); ctx.ellipse(0, len * .5, lip, lip * .3, 0, Math.PI, TAU); ctx.stroke(); // its dark mouth
      ctx.strokeStyle = H[2] + "77"; ctx.beginPath(); ctx.moveTo(-lip * .7, len * .3); ctx.lineTo(lip * .7, len * .3); ctx.stroke(); ctx.strokeStyle = "#0a0c0ccc"; ctx.beginPath(); ctx.moveTo(lip * .1, -len * .4); ctx.lineTo(lip * .25, -len * .1); ctx.lineTo(lip * .1, len * .2); ctx.stroke(); ctx.restore(); }; // its sound bow; a crack
    if (tall) { const bx = px + s * .5, by = gy + s * .9, h = tall, w = s * .3; // a ruined belfry pier
      ctx.fillStyle = grad(ctx, bx - w, 0, bx + w, 0, [[0, "#3a3a35"], [.45, "#6a6a61"], [1, "#2e2e2a"]]); ctx.beginPath(); ctx.moveTo(bx - w, by); ctx.lineTo(bx - w, by - h); ctx.lineTo(bx - w * .3, by - h - s * .12); ctx.lineTo(bx + w * .2, by - h + s * .05); ctx.lineTo(bx + w, by - h - s * .08); ctx.lineTo(bx + w, by); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#00000044"; for (let k = 1; k < 5; k++) ctx.fillRect(bx - w, by - h * k / 5, w * 2, 1.5); ctx.fillStyle = "#4a6a3a99"; ctx.fillRect(bx - w, by - h * .35, w * .7, h * .3); // its courses; moss
      ctx.strokeStyle = "#2a2a26"; ctx.lineWidth = Math.max(1, s * .05); ctx.beginPath(); ctx.moveTo(bx - w * .2, by - h * .82); ctx.lineTo(bx + w * .9, by - h * .82); ctx.stroke(); // its beam
      bell(bx + w * .35, by - h * .62, s * .7, .35 + r() * .2); }
    else { const n = r() < .55 ? 1 : 2; for (let i = 0; i < n; i++) { const bx = px + s * (.3 + r() * .4), by = gy + s * (.55 + r() * .3); bell(bx, by, s * (.8 + r() * .4) * (n > 1 ? .72 : 1), (r() < .5 ? -1 : 1) * (1.1 + r() * .5)); } }
  } else if (F.shape === "hour") { // 2026-12-28, the Long Dial (the Gnomon's domain): standing hour stones with bronze caps and a lit glyph, and fallen obelisk stumps
    if (t.melt) { // the Hourward (far-domains.ts dressDialLand): a clock melted over a grey stone like cloth, its face sagging, dripping
      const bx = px + s * .5, by = gy + s * .82, w = s * .42, h = s * .34, K = MELT_CLOCK_VIEW.scale; // drawn large (it stands alone, its eight neighbours open), grown about its foot
      ctx.fillStyle = "#00000038"; ctx.beginPath(); ctx.ellipse(bx + s * .1, by + s * .02, w * K * 1.25, s * .22 * K, 0, 0, TAU); ctx.fill(); ctx.save(); ctx.translate(bx, by); ctx.scale(K, K); ctx.translate(-bx, -by);
      ctx.fillStyle = grad(ctx, bx - w, 0, bx + w, 0, [[0, "#4a4650"], [.45, "#8a8690"], [1, "#3a3640"]]); ctx.beginPath(); ctx.moveTo(bx - w, by); ctx.quadraticCurveTo(bx - w * 1.05, by - h, bx - w * .3, by - h * 1.15); ctx.quadraticCurveTo(bx + w * .5, by - h * 1.25, bx + w, by - h * .55); ctx.lineTo(bx + w, by); ctx.closePath(); ctx.fill(); // the stone
      const fx = bx - w * .15, fy = by - h * 1.05, fr = s * .38, sag = s * (.26 + r() * .14);
      ctx.fillStyle = "#7a5418"; ctx.beginPath(); ctx.moveTo(fx - fr * 1.05, fy - fr * .1); ctx.quadraticCurveTo(fx - fr * .9, fy - fr * 1.05, fx, fy - fr * 1.02); ctx.quadraticCurveTo(fx + fr * 1.05, fy - fr * .95, fx + fr * 1.05, fy); ctx.quadraticCurveTo(fx + fr * 1.15, fy + sag * .8, fx + fr * .85, fy + sag * 1.5); ctx.quadraticCurveTo(fx + fr * .4, fy + sag * 1.1, fx + fr * .1, fy + sag * .7); ctx.quadraticCurveTo(fx - fr * .6, fy + sag * .3, fx - fr * 1.05, fy - fr * .1); ctx.closePath(); ctx.fill(); // its brass rim, slumped over the edge
      ctx.fillStyle = "#efe2c0"; ctx.beginPath(); ctx.moveTo(fx - fr * .88, fy - fr * .1); ctx.quadraticCurveTo(fx - fr * .75, fy - fr * .88, fx, fy - fr * .86); ctx.quadraticCurveTo(fx + fr * .88, fy - fr * .8, fx + fr * .9, fy); ctx.quadraticCurveTo(fx + fr * .98, fy + sag * .7, fx + fr * .78, fy + sag * 1.28); ctx.quadraticCurveTo(fx + fr * .38, fy + sag * .95, fx + fr * .08, fy + sag * .58); ctx.quadraticCurveTo(fx - fr * .5, fy + sag * .22, fx - fr * .88, fy - fr * .1); ctx.closePath(); ctx.fill(); // the face
      ctx.fillStyle = "#3a2a18"; for (let k = 0; k < 8; k++) { const a = -Math.PI / 2 + k * Math.PI / 4, m = .68, dy = Math.sin(a) > 0 ? sag * .6 * Math.sin(a) : 0; ctx.fillRect(fx + Math.cos(a) * fr * m - s * .015, fy + Math.sin(a) * fr * m * .9 + dy - s * .015, s * .03, s * .03); } // its hour marks, sliding down with it
      ctx.strokeStyle = "#2a1c10"; ctx.lineWidth = Math.max(1, s * .035); ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(fx, fy - fr * .1); ctx.lineTo(fx - fr * .35, fy - fr * .55); ctx.moveTo(fx, fy - fr * .1); ctx.quadraticCurveTo(fx + fr * .3, fy + sag * .2, fx + fr * .45, fy + sag * .75); ctx.stroke(); ctx.lineCap = "butt"; // its hands, one bent with the face
      ctx.fillStyle = "#efe2c0"; for (let k = 0; k < 2; k++) { const dx = fx + fr * (.55 + k * .3), dy = fy + sag * (1.1 + k * .25); ctx.beginPath(); ctx.ellipse(dx, dy + s * .05, s * .025, s * .05 + r() * s * .04, 0, 0, TAU); ctx.fill(); } // drips ctx.restore();
    } else if (tall) { const bx = px + s * .5, by = gy + s * .9, h = tall, w = s * .3; // a broken obelisk stump, its gold seam
      ctx.fillStyle = grad(ctx, bx - w, 0, bx + w, 0, [[0, "#17151c"], [.4, "#5e5866"], [1, "#17151c"]]); ctx.beginPath(); ctx.moveTo(bx - w, by); ctx.lineTo(bx - w * .8, by - h); ctx.lineTo(bx - w * .1, by - h - s * .25); ctx.lineTo(bx + w * .3, by - h + s * .08); ctx.lineTo(bx + w * .8, by - h * .9); ctx.lineTo(bx + w, by); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = "#f0c25a"; ctx.lineWidth = Math.max(1, s * .04); ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx - w * .05, by - h); ctx.stroke(); ctx.fillStyle = "#ffd47688"; for (let k = 1; k < 5; k++) ctx.fillRect(bx - w * .7, by - h * k / 5, w * .5, 1.5); }
    else { const bx = px + s * (.35 + r() * .3), by = gy + s * .88, h = s * (.75 + r() * .3), w = s * .2; // an hour stone
      ctx.fillStyle = H[0]; ctx.fillRect(bx - w, by - h, w * 2, h); ctx.fillStyle = H[1]; ctx.fillRect(bx - w, by - h, w * 1.05, h);
      ctx.fillStyle = "#9a6a2a"; ctx.beginPath(); ctx.moveTo(bx - w * 1.15, by - h); ctx.lineTo(bx, by - h - w * .9); ctx.lineTo(bx + w * 1.15, by - h); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#3b2f24"; ctx.fillRect(bx - w * .7, by - h * .78, w * 1.4, h * .42); ctx.fillStyle = H[2]; ctx.fillRect(bx - w * .15, by - h * .72, w * .3, h * .3); }
  } else if (F.shape === "briar") {
    const h = tall || s * (.8 + r() * .5); ctx.lineCap = "round";
    for (let i = 0; i < (tall ? 6 : 4); i++) { const bx = px + s * (.1 + r() * .8), by = gy + s * .9, c1 = bx + (r() - .5) * s * 1.4, top = by - h * (.5 + r() * .5); ctx.strokeStyle = i % 2 ? H[0] : H[1]; ctx.lineWidth = s * (.08 + r() * .06); ctx.beginPath(); ctx.moveTo(bx, by); ctx.quadraticCurveTo(c1, (by + top) / 2, bx + (r() - .5) * s * .8, top); ctx.stroke();
      ctx.fillStyle = H[0]; for (let k = 0; k < 3; k++) { const tt = .3 + k * .25, xx = bx + (c1 - bx) * tt * .8, yy = by + (top - by) * tt; ctx.beginPath(); ctx.moveTo(xx, yy); ctx.lineTo(xx + s * .12, yy - s * .04); ctx.lineTo(xx, yy + s * .04); ctx.fill(); }
      if (r() < .6) { ctx.fillStyle = H[2]; ctx.beginPath(); ctx.arc(bx + (r() - .5) * s * .6, top + s * .05, s * .06, 0, TAU); ctx.fill(); } }
    ctx.lineCap = "butt";
  }
}
function drawArenaThicket(ctx, t, x, y, s, tiles, w) { // a briar hedge: a raised, dense mass of thorned stems, joined to its neighbours
  const L = DOMAIN_LOOKS[t.look], H = L.features.hues[0], K = domainKinds(t.look), px = x * s, gy = y * s, r = rand(x * 17 + y * 29 + 3), up = s * .45;
  const same = (dx, dy) => tiles?.[(y + dy) * w + x + dx]?.kind === K.thicket && x + dx >= 0 && x + dx < w;
  const N = same(0, -1), S = same(0, 1), E = same(1, 0), W = same(-1, 0), R = s * .45, rad = [!N && !W ? R : 0, !N && !E ? R : 0, !S && !E ? R : 0, !S && !W ? R : 0];
  drawGroundUnder(ctx, K.ground, t, px, gy, s);
  if (!S) { ctx.fillStyle = "#00000044"; ctx.fillRect(px, gy + s * .75, s + .5, s * .25); }
  ctx.save(); ctx.beginPath(); ctx.rect(px, gy - up - (N ? up : 0), s + .5, s + up + (N ? up : 0) + .5); ctx.clip(); ctx.beginPath(); const e = s * .4, X = px - (W ? e : 0), Y = gy - up - (N ? e : 0), WW = s + .5 + (W ? e : 0) + (E ? e : 0), HH = s + up + (N ? e : 0) + (S ? e : -s * .15); // past the sides it shares, so its edge shows only where the hedge ends
  if (ctx.roundRect) ctx.roundRect(X, Y, WW, HH, rad); else ctx.rect(X, Y, WW, HH); ctx.clip();
  ctx.fillStyle = grad(ctx, 0, gy - up, 0, gy + s, [[0, "#243a1a"], [.6, "#14220e"], [1, "#0a1306"]]); ctx.fillRect(px - 1, gy - up * 2, s + 2, s + up * 3);
  for (let i = 0; i < 14; i++) { const dark = r() < .45; ctx.fillStyle = dark ? "#0e1a0a" : ["#3e6428", "#2c4a1c", "#527a32"][Math.floor(r() * 3)]; ctx.beginPath(); ctx.ellipse(px + r() * s, gy - up + r() * (s + up * .5), s * (.12 + r() * .12), s * (.08 + r() * .08), r() * 3, 0, TAU); ctx.fill(); }
  ctx.lineCap = "round"; for (let i = 0; i < 5; i++) { const x0 = px + r() * s, y0 = gy + s * (.2 + r() * .6); ctx.strokeStyle = r() < .5 ? H[0] : H[1]; ctx.lineWidth = s * (.05 + r() * .04); ctx.beginPath(); ctx.moveTo(x0, y0); const x1 = x0 + (r() - .5) * s, y1 = y0 - s * (.4 + r() * .5); ctx.quadraticCurveTo(x0 + (r() - .5) * s, (y0 + y1) / 2, x1, y1); ctx.stroke();
    ctx.fillStyle = H[1]; for (let k = 1; k < 3; k++) { const xx = x0 + (x1 - x0) * k / 3, yy = y0 + (y1 - y0) * k / 3; ctx.beginPath(); ctx.moveTo(xx, yy); ctx.lineTo(xx + s * .1, yy - s * .05); ctx.lineTo(xx, yy + s * .04); ctx.fill(); } } ctx.lineCap = "butt";
  if (r() < .45) { ctx.fillStyle = H[2]; ctx.beginPath(); ctx.arc(px + s * (.2 + r() * .6), gy - up * .5 + r() * s * .5, s * .06, 0, TAU); ctx.fill(); }
  if (!N) { ctx.fillStyle = "#8ab05a66"; ctx.fillRect(px, gy - up, s + .5, s * .06); } // light along its top
  ctx.strokeStyle = "#050a03"; ctx.lineWidth = Math.max(2, s * .08); ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(X, Y, WW, HH, rad); else ctx.rect(X, Y, WW, HH); ctx.stroke(); // its dark edge (inside the clip)
  ctx.restore();
}
export const THORN_HUES = [["#4b2a8a", "#b48cff", "#efe4ff"], ["#1d4e7a", "#7fe0ff", "#e6fbff"], ["#7a2a5e", "#ff8ad0", "#ffe6f4"]]; // base, body, tip
function drawThornCrystal(ctx, t, x, y, s, tiles, w) {
  const px = x * s, gy = y * s, H = THORN_HUES[((t.crystal || 1) - 1) % THORN_HUES.length], r = rand((t.detail || 0) * 7 + x * 3 + y * 11 + 1);
  const rock = topTexture("thornBasalt", (t.detail || 0) % 4, s); if (rock) ctx.drawImage(rock, px, gy, s + .5, s + .5); else { ctx.save(); ctx.translate(px, gy); PAINT.thornBasalt(ctx, s, rand((t.detail || 0) % 4 + 1)); ctx.restore(); }
  ctx.fillStyle = H[1] + "22"; ctx.beginPath(); ctx.ellipse(px + s / 2, gy + s * .8, s * .7, s * .35, 0, 0, TAU); ctx.fill(); // its glow on the rock
  const tower = t.tower || 0, n = tower ? 5 + Math.floor(r() * 3) : 2 + Math.floor(r() * 3), prisms = [];
  if (tower) { ctx.fillStyle = H[1] + "18"; ctx.beginPath(); ctx.ellipse(px + s / 2, gy + s * .7, s * 1.6, s * .7, 0, 0, TAU); ctx.fill(); } // a tower's glow spills wide
  for (let i = 0; i < n; i++) { const big = tower && i < 3; prisms.push({ bx: px + s * (big ? .2 + r() * .6 : .05 + r() * .9), by: gy + s * (.78 + r() * .18), h: s * (big ? tower * (.65 + r() * .35) * (i === 0 ? 1.2 : 1) : .5 + r() * .9), w: s * (big ? .3 + r() * .18 : .12 + r() * .1), lean: (r() - .5) * (big ? .45 : .9) }); }
  prisms.sort((a, b) => a.by - b.by);
  for (const p of prisms) {
    const tx = p.bx + Math.sin(p.lean) * p.h, ty = p.by - Math.cos(p.lean) * p.h, nx = Math.cos(p.lean) * p.w, ny = Math.sin(p.lean) * p.w, sh = p.h * .2;
    const sx = Math.sin(p.lean) * (p.h - sh), sy = -Math.cos(p.lean) * (p.h - sh);
    ctx.fillStyle = grad(ctx, p.bx, p.by, tx, ty, [[0, H[0]], [.55, H[1]], [1, H[2]]]); // the near face
    ctx.beginPath(); ctx.moveTo(p.bx - nx, p.by - ny); ctx.lineTo(p.bx - nx + sx, p.by - ny + sy); ctx.lineTo(tx, ty); ctx.lineTo(p.bx + sx, p.by + sy); ctx.lineTo(p.bx, p.by); ctx.closePath(); ctx.fill();
    ctx.fillStyle = grad(ctx, p.bx, p.by, tx, ty, [[0, "#140c22"], [.6, H[0]], [1, H[1]]]); // the shaded face
    ctx.beginPath(); ctx.moveTo(p.bx, p.by); ctx.lineTo(p.bx + sx, p.by + sy); ctx.lineTo(tx, ty); ctx.lineTo(p.bx + nx + sx, p.by + ny + sy); ctx.lineTo(p.bx + nx, p.by + ny); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = H[2] + "cc"; ctx.lineWidth = Math.max(1, s * .03); ctx.beginPath(); ctx.moveTo(p.bx, p.by); ctx.lineTo(p.bx + sx, p.by + sy); ctx.lineTo(tx, ty); ctx.stroke(); // the lit edge
    ctx.fillStyle = "#00000044"; ctx.beginPath(); ctx.ellipse(p.bx, p.by, p.w * 1.3, p.w * .45, 0, 0, TAU); ctx.fill(); // where it breaks the rock
  }
}
export const MUSHROOM_LOOK = { gill: ["#efe3cf", "#b8a68b"], stalk: ["#f6efe0", "#c9b89a"], skirt: "#efe6d4", under: .2, side: .42, squash: .8, stalkWidth: .5, round: .5 }; // 722: the dome's side, a skirt, a thicker stalk
// A cap tile (great-mushrooms.ts): the ground it stands on, its shadow, its stalk (the front tile of the centre column), the
// gills under a front edge, and the top: one dome over the whole cap (a radial light from its crown), spots hashed from the
// tile, corners rounded where two sides fall away. Drawn into the static ground cache: no per-frame cost.
function drawMushroomTile(ctx, t, x, y, s, tiles, w, lift) {
  const M = MUSHROOM_LOOK, H = CAP_HUES[t.kind] || CAP_HUES.capCrimson, px = x * s, py = y * s - lift, gy = y * s, under = s * M.under, side = s * M.side;
  const ground = t.under && topTexture(t.under, (t.detail || 0) % 4, s); if (ground) ctx.drawImage(ground, px, gy, s + .5, s + .5); else if (t.under && PAINT[t.under]) { ctx.save(); ctx.translate(px, gy); PAINT[t.under](ctx, s, rand(1)); ctx.restore(); }
  const R = (Math.floor(t.capR || 1) + M.round) * s, RY = R * M.squash, cx = px + s / 2 - (t.capI || 0) * s, cy = py + s / 2 - (t.capJ || 0) * s;
  // On the ground (each tile draws its own square of it): the cap's shadow, then the stalk, which stands at the cap's front so it
  // shows below the lip: thick and pale, swelling to a bulb, with a skirt just under the gills and small caps at its foot.
  ctx.save(); ctx.beginPath(); ctx.rect(px, gy, s + .5, s + .5); ctx.clip();
  ctx.fillStyle = "#00000038"; ctx.beginPath(); ctx.ellipse(cx, cy + lift + s * .2, R * .95, RY * .9, 0, 0, TAU); ctx.fill();
  const sw = R * M.stalkWidth, foot = cy + lift + Math.floor(t.capR || 1) * s + s * .3, lip = cy + RY + side + under, top = cy;
  ctx.fillStyle = grad(ctx, cx - sw / 2, 0, cx + sw / 2, 0, [[0, M.stalk[1]], [.3, M.stalk[0]], [.65, M.stalk[0]], [1, M.stalk[1]]]);
  ctx.beginPath(); ctx.moveTo(cx - sw * .42, top); ctx.lineTo(cx + sw * .42, top); ctx.quadraticCurveTo(cx + sw * .5, (top + foot) / 2, cx + sw * .62, foot); ctx.lineTo(cx - sw * .62, foot); ctx.quadraticCurveTo(cx - sw * .5, (top + foot) / 2, cx - sw * .42, top); ctx.fill();
  ctx.fillStyle = grad(ctx, 0, foot - s * .2, 0, foot + s * .12, [[0, M.stalk[0]], [1, M.stalk[1]]]); ctx.beginPath(); ctx.ellipse(cx, foot, sw * .72, s * .17, 0, 0, TAU); ctx.fill(); // the bulb
  if (foot - lip > s * .45) { const ring = lip + s * .08; ctx.fillStyle = M.skirt; ctx.beginPath(); ctx.moveTo(cx - sw * .46, ring); ctx.lineTo(cx + sw * .46, ring); ctx.quadraticCurveTo(cx + sw * .66, ring + s * .12, cx + sw * .6, ring + s * .26); ctx.quadraticCurveTo(cx, ring + s * .36, cx - sw * .6, ring + s * .26); ctx.quadraticCurveTo(cx - sw * .66, ring + s * .12, cx - sw * .46, ring); ctx.fill(); ctx.strokeStyle = "#00000026"; ctx.lineWidth = 1; ctx.stroke(); }
  { const r = rand(Math.round(cx) * 3 + Math.round(cy) * 7 + 5); for (let k = 0; k < 4; k++) { const bx = cx + (r() < .5 ? -1 : 1) * (sw * .7 + r() * s * .5), by = foot + s * (r() * .12 - .02), br = s * (.12 + r() * .1); ctx.fillStyle = M.stalk[0]; ctx.fillRect(bx - br * .22, by - br * 1.3, br * .44, br * 1.3); ctx.fillStyle = H[0]; ctx.beginPath(); ctx.ellipse(bx, by - br * 1.3, br, br * .7, 0, Math.PI, 0); ctx.fill(); ctx.fillStyle = H[2]; ctx.beginPath(); ctx.arc(bx - br * .3, by - br * 1.6, br * .18, 0, TAU); ctx.fill(); } }
  ctx.restore();
  // The cap: a dome seen from above and in front: its top (an ellipse over its tiles), its curved front side (the top dropped by
  // `side`) and the gills under its lip (dropped by `side` + `under`). Each row's end tiles draw the dome out past them to its
  // edge, so the round cap is whole though its tiles are a stepped ring.
  const disc = (dy, k = 1) => { ctx.beginPath(); ctx.ellipse(cx, cy + dy, R * k, RY * k, 0, 0, TAU); };
  const kin = (dx) => { const n = tiles?.[y * w + x + dx]; return !!n && x + dx >= 0 && x + dx < w && n.mushroom === t.mushroom && n.elev === t.elev; }, x0 = kin(-1) ? px : cx - R - 2, x1 = kin(1) ? px + s + .5 : cx + R + 2;
  ctx.save(); ctx.beginPath(); ctx.rect(x0, py, x1 - x0, s + side + under + .5); ctx.clip();
  disc(side + under, .9); ctx.fillStyle = grad(ctx, 0, cy + RY + side - under, 0, cy + RY + side + under, [[0, M.gill[1]], [1, M.gill[0]]]); ctx.fill();
  ctx.strokeStyle = "#8f7d6488"; ctx.lineWidth = 1; for (let k = 0; k < 7; k++) { const gx = px + (k + .5) * s / 7, dx = (gx - cx) / (R * .9); if (Math.abs(dx) >= 1) continue; const edge = cy + side + RY * Math.sqrt(1 - dx * dx); ctx.beginPath(); ctx.moveTo(gx, edge - 1); ctx.lineTo(cx + (gx - cx) * .8, edge + under * .9); ctx.stroke(); }
  disc(side); ctx.fillStyle = grad(ctx, 0, cy + RY - side * .2, 0, cy + RY + side, [[0, H[1]], [.55, H[0]], [1, H[1]]]); ctx.fill(); // the dome's front, shaded under its shoulder
  ctx.strokeStyle = H[1]; ctx.lineWidth = Math.max(1.5, s * .05); ctx.beginPath(); ctx.ellipse(cx, cy + side, R - 1, RY - 1, 0, Math.PI * .08, Math.PI * .92); ctx.stroke(); // its lip
  ctx.restore();
  ctx.save(); ctx.beginPath(); ctx.rect(x0, py - 1, x1 - x0, s + 1.5); ctx.clip(); disc(0); ctx.clip();
  const dome = ctx.createRadialGradient(cx - R * .2, cy - RY * .35, R * .05, cx, cy + RY * .1, R * 1.05); [[0, H[3]], [.32, H[0]], [.92, H[0]], [1, H[4] || H[0]]].forEach(([o, c]) => dome.addColorStop(o, c)); ctx.fillStyle = dome; ctx.fillRect(x0, py - 1, x1 - x0, s + 2);
  // warts: round and raised, larger toward the crown, hashed per tile so they never line up
  const r = rand(x * 31 + y * 17 + 3), d = Math.hypot(t.capI || 0, t.capJ || 0) / ((t.capR || 1) + .5);
  for (let k = 0; k < 3; k++) if (r() < .8 - d * .3) { const wx = px + s * (.15 + r() * .7), wy = py + s * (.15 + r() * .7), wr = s * (.09 + r() * .07) * (1.15 - d * .5); ctx.fillStyle = "#00000030"; ctx.beginPath(); ctx.ellipse(wx + wr * .15, wy + wr * .25, wr, wr * .75, 0, 0, TAU); ctx.fill(); ctx.fillStyle = H[2]; ctx.beginPath(); ctx.ellipse(wx, wy, wr, wr * .75, 0, 0, TAU); ctx.fill(); ctx.fillStyle = "#ffffff99"; ctx.beginPath(); ctx.ellipse(wx - wr * .3, wy - wr * .3, wr * .35, wr * .22, 0, 0, TAU); ctx.fill(); }
  ctx.restore();
}
for (const [type, P] of Object.entries(PALETTE_PAINT)) { const R = PALETTE_REGIONS[type]; PAINT[R.ground] = (c, s, r) => paletteGround(c, s, r, P); PAINT[R.pool.kind] = (c, s, r) => palettePool(c, s, r, P); PAINT[R.block.kind] = (c, s, r) => paletteBlock(c, s, r, P); }
function granite(c, s, r, color = "#2d2f3155") { c.strokeStyle = color; c.lineWidth = 1; for (let i = 0; i < 3; i++) { let x = r() * s, y = r() * s; c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 3; k++) { x += (r() - .5) * s * .4; y += r() * s * .25; c.lineTo(x, y); } c.stroke(); } for (let i = 0; i < 10; i++) { c.fillStyle = r() < .5 ? "#a3a6a855" : "#3b3e4155"; c.fillRect(r() * s, r() * s, 1.5, 1.5); } }
function ripples(c, s, r, color) { c.strokeStyle = color; c.lineWidth = 1; const off = r() * 6; for (let y = off; y < s; y += 5) { c.beginPath(); c.moveTo(0, y); for (let x = 0; x <= s; x += 4) c.lineTo(x, y + Math.sin((x + y) * .35) * 1.4); c.stroke(); } }
function hexagon(c, x, y, rad) { c.beginPath(); for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + Math.PI / 6; i ? c.lineTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad) : c.moveTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad); } c.closePath(); }
function flagstones(c, s, r, a, b) { c.fillStyle = b; c.fillRect(0, 0, s, s); for (let y = 0; y < s; y += s / 2) for (let x = 0; x < s; x += s / 2) { c.fillStyle = r() < .5 ? a : "#827a71"; c.fillRect(x + 1, y + 1, s / 2 - 2, s / 2 - 2); } }
function bricks(c, s, r) { c.strokeStyle = "#2c2926"; c.lineWidth = 1; for (let row = 0, y = 0; y < s; y += s / 4, row++) { c.beginPath(); c.moveTo(0, y); c.lineTo(s, y); c.stroke(); for (let x = (row % 2) * s / 4; x < s; x += s / 2) { c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + s / 4); c.stroke(); } } }

const FACE = { strata: ["#bd5333", "#6e2a1c"], wards: ["#b84a60", "#5a1e30"], karst: ["#97a197", "#3a4a3e"], floes: ["#8ed2e4", "#2f7c98"], ranges: ["#6c7494", "#2c3246"], fells: ["#8a8c85", "#4e5049"], oasis: ["#d9b38a", "#8f6440"], magma: ["#6a3024", "#160b09"], marrow: ["#536a62", "#121a19"], regolith: ["#9aa1ad", "#3f444e"], glacier: ["#dff3fc", "#7fb6da"], terraces: ["#ece0c6", "#c08f5a"], reckoning: ["#262c52", "#090a12"], arcology: ["#3a3e46", "#14161a"], underlands: ["#2e2a33", "#0d0b10"], volcanic: ["#3a2b25", "#140d0b"], mountains: ["#4f4a45", "#26231f"], desert: ["#a8743d", "#6b4422"], alien: ["#4a3878", "#1d1533"], dream: ["#c9c2dc", "#7d7698"], castle: ["#57504a", "#2a2623"], coast: ["#a68b56", "#6d5933"], pillars: ["#b8744a", "#6e3b22"], fog: ["#5d6762", "#323836"], jungle: ["#2c4a24", "#14240f"], trunk: ["#6b4a2c", "#2e1d10"], biomech: ["#3f434b", "#1b1c20"], salt: ["#cfc8b6", "#8f8877"], crystal: ["#5a7a8a", "#2a3d48"], fungal: ["#4f3d52", "#241b26"], petrified: ["#6f6c66", "#3a3834"], savanna: ["#a8873a", "#5e4a1c"], reef: ["#c9a888", "#7a5c44"], amber: ["#8f4c22", "#4a2410"], obsidian: ["#2a2830", "#0c0b0e"] }; // 591: sandstone mesa walls
FACE.homeworld = HOMEWORLD_FACE; Object.assign(PAINT, HOMEWORLD_PAINT); // version 35: the Machine Homeworld (machine-homeworld-render.ts)

function makeCanvas(size) {
  if (typeof OffscreenCanvas !== "undefined") return new OffscreenCanvas(size, size);
  if (typeof document !== "undefined") { const c = document.createElement("canvas"); c.width = c.height = size; return c; }
  return null;
}
function topTexture(kind, variant, s) {
  const key = `${kind}:${variant}:${s}`;
  if (cache.has(key)) return cache.get(key);
  const size = Math.max(4, Math.ceil(s)), canvas = makeCanvas(size), c = canvas?.getContext?.("2d");
  if (!c || !PAINT[kind]) return null;
  PAINT[kind](c, size, rand(variant * 7919 + kind.length * 104729), variant);
  if (cache.size > 600) cache.delete(cache.keys().next().value);
  cache.set(key, canvas);
  return canvas;
}

// Draw one landscape tile. Returns false for tiles this module does not paint.
// Level identity (operator ask 2026-10-14): every height reads the same in every biome and dungeon. Ground is plain;
// each raised level gets a lighter wash and that many carved survey notches, so level 3 always shows three notches.
export const LEVEL_WASH = [0, .07, .13, .19, .25, .31];
export const LEVEL_TRIM = [null, "#c08a4a", "#5fc1b4", "#e2c04f", "#a98ae6", "#f4f6ff"]; // bronze, teal, gold, violet, white
export function levelName(elev) { return elev > 0 ? `LEVEL ${elev}` : "GROUND"; }
function drawLevelMarks(ctx, t, x, y, px, py, s, tiles, w) {
  const e = Math.min(5, t.elev || 0);
  if (e <= 0 || t.kind === "skyBridge") return;
  ctx.fillStyle = `rgba(255,246,226,${LEVEL_WASH[e]})`; ctx.fillRect(px, py, s + .5, s + .5);
  ctx.strokeStyle = LEVEL_TRIM[e] + "d9"; ctx.lineWidth = Math.max(1.5, s * .05); ctx.strokeRect(px + s * .06, py + s * .06, s * .88, s * .88); // the level's trim
  const edge = N4.some(([dx, dy]) => { const n = tiles?.[(y + dy) * w + x + dx]; return n && !n.blocked && (n.elev || 0) !== e; });
  if (!edge && (x * 3 + y * 5) % 4 !== 0) return;
  const len = s * .24, gap = Math.max(3, s * .09), ox = px + s * .14, oy = py + s * .14, lw = Math.max(1.5, s * .045);
  for (let k = 0; k < e; k++) {
    const nx = ox + k * gap;
    ctx.fillStyle = "#000000b0"; ctx.fillRect(nx, oy, lw, len);          // the carved groove
    ctx.fillStyle = "#ffffffa6"; ctx.fillRect(nx + lw, oy, lw * .7, len); // its lit lip
  }
}
const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
// The Karst Jungle (version 33): a liana bridge strung between two towers floats at its height over the jungle floor: the floor under
// it in its shade and its shadow far below (as a great tree's branch), its underside with lianas trailing, its deck turned along its
// axis, and on a railed one (karstRail) posts and a rope along both its sides. Painted with the tile into the ground cache.
function drawLianaSpan(ctx, t, x, y, s, tiles, w, px, py, variant) {
  if (!behindPass) { const under = [[0, 1], [1, 0], [-1, 0], [0, -1]].map(([dx, dy]) => tiles?.[(y + dy) * w + x + dx]).find((n) => n && !n.karstSpan && !n.karstTower && !n.blocked && PAINT[n.kind] && !LETHAL_UNDER.has(n.kind)), tex = under && topTexture(under.kind, variant, s);
    if (tex) { ctx.drawImage(tex, px, y * s, s + .5, s + .5); ctx.fillStyle = "#00000055"; ctx.fillRect(px, y * s, s + .5, s + .5); }
    ctx.fillStyle = "#00000038"; ctx.beginPath(); ctx.ellipse(px + s / 2, y * s + s * .6, s * .46, s * .14, 0, 0, TAU); ctx.fill(); }
  ctx.fillStyle = "#3a2c18"; ctx.fillRect(px, py + s, s + 1, s * .16); ctx.strokeStyle = KJ.liana; ctx.lineWidth = Math.max(1, s * .03); const d = t.detail || 0;
  for (let k = 0; k < 2; k++) { const vx = px + s * ((d * (k + 3) % 67) / 67 * .8 + .1), len = s * (.3 + ((d >> k) % 4) * .14); ctx.beginPath(); ctx.moveTo(vx, py + s * 1.1); ctx.quadraticCurveTo(vx + s * .06, py + s * 1.1 + len * .5, vx - s * .02, py + s * 1.1 + len); ctx.stroke(); }
  const tex = topTexture(t.kind, variant, s);
  if (tex) { ctx.save(); ctx.translate(px + s / 2, py + s / 2); if (t.bridgeAxis === "y") ctx.rotate(Math.PI / 2); ctx.drawImage(tex, -s / 2, -s / 2, s + .5, s + .5); ctx.restore(); }
  else { ctx.save(); ctx.translate(px, py); PAINT[t.kind](ctx, s, rand(variant + 1)); ctx.restore(); }
  if (t.karstRail) { const H = s * .3, post = Math.max(1.5, s * .07); ctx.fillStyle = KJ.pole[1]; ctx.strokeStyle = "#c8a86a"; ctx.lineWidth = Math.max(1.5, s * .05);
    const sides = t.bridgeAxis === "y" ? [[px + s * .04, py, px + s * .04, py + s], [px + s * .96, py, px + s * .96, py + s]] : [[px, py + s * .06, px + s, py + s * .06], [px, py + s * .94, px + s, py + s * .94]];
    for (const [ax, ay, bx, by] of sides) { for (const f of [.15, .85]) ctx.fillRect(ax + (bx - ax) * f - post / 2, ay + (by - ay) * f - H, post, H); ctx.beginPath(); ctx.moveTo(ax, ay - H * .8); ctx.quadraticCurveTo((ax + bx) / 2, (ay + by) / 2 - H * .55, bx, by - H * .8); ctx.stroke(); } }
}
// The Lantern Wards (version 34): a lantern tower's face: a cornice under each ledge and a window in each level's band, two to a tile,
// most of them lit warm (by the tile's detail and the band, so the same face always shows the same windows). Painted with the tile into
// the ground cache; bounded by the tower's height (22 levels at most: 44 windows a tile).
function wardsFace(ctx, t, px, py, s, lift, level) {
  const tower = t.cityTower, d = t.detail || 0, band = LIFT_PER_LEVEL * s; ctx.fillStyle = "#f0c8a0aa"; ctx.fillRect(px, py + s, s + 1, Math.min(lift, s * .05));
  if (!tower) return; const n = Math.ceil(level), ww = s * .16, wh = Math.max(1.5, band * .46);
  for (let k = 0; k < n; k++) { const y0 = py + s + k * band + band * .3; if (y0 + wh > py + s + lift) break;
    for (let j = 0; j < 2; j++) { const lit = ((d * 7 + k * 13 + j * 29) % 11) < 8; ctx.fillStyle = lit ? LW.window[(d + k + j) % 2] : LW.window[2]; ctx.fillRect(px + s * (.2 + j * .44), y0, ww, wh); } }
}
// The Lantern Wards (version 34): a sky-bridge strung between two lantern towers floats at its height over the street: the street under
// it in its shade and its shadow below, a stone arch under the deck, the deck turned along its axis, and a balustrade along both sides
// (every city bridge has one: canStep keeps the walker on it). Painted with the tile into the ground cache.
function drawCitySpan(ctx, t, x, y, s, tiles, w, px, py, variant) {
  if (!behindPass) { const under = [[0, 1], [1, 0], [-1, 0], [0, -1]].map(([dx, dy]) => tiles?.[(y + dy) * w + x + dx]).find((n) => n && !n.citySpan && !n.cityTower && !n.blocked && PAINT[n.kind] && !LETHAL_UNDER.has(n.kind)), tex = under && topTexture(under.kind, variant, s);
    if (tex) { ctx.drawImage(tex, px, y * s, s + .5, s + .5); ctx.fillStyle = "#00000055"; ctx.fillRect(px, y * s, s + .5, s + .5); }
    ctx.fillStyle = "#00000038"; ctx.beginPath(); ctx.ellipse(px + s / 2, y * s + s * .6, s * .46, s * .14, 0, 0, TAU); ctx.fill(); }
  ctx.fillStyle = "#7a3448"; ctx.fillRect(px, py + s, s + 1, s * .2); ctx.fillStyle = "#4a1a2c"; ctx.beginPath(); ctx.ellipse(px + s / 2, py + s * 1.2, s * .4, s * .1, 0, 0, Math.PI); ctx.fill(); // the arch under the deck
  const tex = topTexture(t.kind, variant, s);
  if (tex) { ctx.save(); ctx.translate(px + s / 2, py + s / 2); if (t.bridgeAxis === "y") ctx.rotate(Math.PI / 2); ctx.drawImage(tex, -s / 2, -s / 2, s + .5, s + .5); ctx.restore(); }
  else { ctx.save(); ctx.translate(px, py); PAINT[t.kind](ctx, s, rand(variant + 1)); ctx.restore(); }
  const H = s * .28, post = Math.max(1.5, s * .08); ctx.fillStyle = LW.rail; ctx.strokeStyle = LW.rail; ctx.lineWidth = Math.max(1.5, s * .06);
  const sides = t.bridgeAxis === "y" ? [[px + s * .06, py, px + s * .06, py + s], [px + s * .94, py, px + s * .94, py + s]] : [[px, py + s * .1, px + s, py + s * .1], [px, py + s * .9, px + s, py + s * .9]];
  for (const [ax, ay, bx, by] of sides) { for (const f of [.2, .8]) ctx.fillRect(ax + (bx - ax) * f - post / 2, ay + (by - ay) * f - H, post, H); ctx.beginPath(); ctx.moveTo(ax, ay - H); ctx.lineTo(bx, by - H); ctx.stroke(); }
  if ((t.detail || 0) % 3 === 0) { ctx.fillStyle = LW.glow; ctx.fillRect(px + s * .44, py - H - s * .12, s * .12, s * .12); } // now and then a lantern on the rail
}

export function drawLandscapeTile(ctx, t, x, y, s, tiles, w, flat = false) {
  if (t?.landscape === "skylands") return drawSkylandTile(ctx, t, x, y, s, tiles, w, flat); // Skylands v3 (SKY_GRAND)
  if (!t?.landscape || !PAINT[t.kind]) return false;
  const level = (t.elev || 0) - (t.slope ? .5 : 0), lift = flat ? 0 : Math.max(0, level) * LIFT_PER_LEVEL * tileLiftScale(t) * s, px = x * s, py = y * s - lift, variant = (t.detail || 0) % (t.kind === "sarcophagus" ? 10 : 4); // release 287: ten coffin looks (clean, weathered, cracked, empty)
  if (t.kind === "skyBridge") {
    ctx.fillStyle = grad(ctx, 0, y * s, 0, y * s + s, [[0, "#0d0f12"], [1, "#25282c"]]); ctx.fillRect(px, y * s, s + 1, s + 1); // the ravine below
    ctx.fillStyle = "#00000055"; ctx.fillRect(px + s * .1, y * s + s * .55, s * .8, s * .2); // the bridge's shadow far below
    const tex = topTexture(t.kind, 0, s);
    if (tex) { ctx.save(); ctx.translate(px + s / 2, py + s / 2); if (t.bridgeAxis === "y") ctx.rotate(Math.PI / 2); ctx.drawImage(tex, -s / 2, -s / 2, s + .5, s + .5); ctx.restore(); }
    return true;
  }
  if (t.mushroom && lift > 0) { drawMushroomTile(ctx, t, x, y, s, tiles, w, lift); return true; } // release 721
  if (t.kind === "thornCrystal") { drawThornCrystal(ctx, t, x, y, s, tiles, w); return true; } // release 723
  if (t.landscape === "thornglass" && t.kind === "lava") { drawThornLava(ctx, t, x, y, s, tiles, w); return true; }
  if (t.landscape === "arena" && t.look && DOMAIN_LOOKS[t.look]) { // release 724
    const K = domainKinds(t.look); if (t.blight && t.kind === K.scatter && drawBlight(ctx, t, x, y, s, tiles, w)) return true; if (t.kind === K.feature) { drawArenaFeature(ctx, t, x, y, s); return true; } if (t.kind === K.thicket) { drawArenaThicket(ctx, t, x, y, s, tiles, w); return true; }
    if (t.kind === DOMAIN_LOOKS[t.look].hazard.kind) { drawArenaHazard(ctx, t, x, y, s, tiles, w); return true; } }
  if (lift > 0 && t.citySpan && t.kind === "citySkyBridge") { drawCitySpan(ctx, t, x, y, s, tiles, w, px, py, variant); return true; } // version 34: a sky-bridge between lantern towers floats
  if (lift > 0 && t.karstSpan && t.kind === "lianaSkyBridge") { drawLianaSpan(ctx, t, x, y, s, tiles, w, px, py, variant); return true; } // version 33: a liana bridge between karst towers floats
  if (lift > 0 && t.canopy && t.kind !== "canopyTrunk") { // release 633: a branch of the great tree hangs in the air: its underside, and its shadow far below
    if (!behindPass) { // the ground under it (a neighbour's floor, in the branch's shade: Tim, 2026-11-05, saw "dark (void/drop) between platforms"), and its shadow
      const under = [[0, 1], [1, 0], [-1, 0], [0, -1]].map(([dx, dy]) => tiles?.[(y + dy) * w + x + dx]).find((n) => n && !n.canopy && !n.blocked && PAINT[n.kind] && !LETHAL_UNDER.has(n.kind)), tex = under && topTexture(under.kind, variant, s);
      if (tex) { ctx.drawImage(tex, px, y * s, s + .5, s + .5); ctx.fillStyle = "#00000055"; ctx.fillRect(px, y * s, s + .5, s + .5); }
      ctx.fillStyle = "#00000030"; ctx.beginPath(); ctx.ellipse(px + s / 2, y * s + s * .6, s * .42, s * .16, 0, 0, TAU); ctx.fill(); } // (drawn again over the trunk: no second shadow on its foot)
    const leaf = t.kind === "canopyLeaf", under = leaf ? s * .14 : s * .26; ctx.fillStyle = leaf ? "#2c5a24" : treeLookNow?.under || "#4a3220"; ctx.fillRect(px, py + s, s + 1, under);
    if (leaf) { ctx.fillStyle = "#3f8a35aa"; for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.arc(px + s * (.2 + k * .3), py + s + under, s * .1, 0, TAU); ctx.fill(); } }
  } else if (lift > 0) { // cliff face down to the tile's ground line, lit from the upper left
    const face = (t.kind === "canopyTrunk" ? treeLookNow?.face || FACE.trunk : t.volcanic ? FACE.volcanic : FACE[t.landscape]) || FACE.mountains, south = tiles?.[(y + 1) * w + x];
    ctx.fillStyle = grad(ctx, 0, py + s, 0, y * s + s, [[0, face[0]], [1, face[1]]]);
    ctx.fillRect(px, py + s, s + 1, lift + 1);
    ctx.fillStyle = "#00000033"; for (let k = 1; k < Math.ceil(level); k++) ctx.fillRect(px, py + s + k * LIFT_PER_LEVEL * s - 1, s + 1, 1.5);
    if (t.kind === "snowPeak" || t.kind === "snowRock") { ctx.fillStyle = "#f4f8fbcc"; ctx.fillRect(px, py + s, s + 1, Math.min(lift, s * .12)); }
    if (t.landscape === "glacier") { ctx.fillStyle = "#ffffffb3"; ctx.fillRect(px, py + s, s + 1, Math.min(lift, s * .07)); ctx.fillStyle = "#e6f7ffaa"; const d = t.detail || 0; for (let k = 0; k < 2; k++) { const dx = s * ((d * (k + 5) % 83) / 83 * .84 + .06), len = Math.min(lift, s * (.18 + ((d >> k) % 4) * .07)); ctx.beginPath(); ctx.moveTo(px + dx - s * .05, py + s); ctx.lineTo(px + dx + s * .05, py + s); ctx.lineTo(px + dx, py + s + len); ctx.fill(); } } // the Rimeglaciers: a snow lip and icicles under each icefall
    if (t.landscape === "oasis") { ctx.fillStyle = "#f6d3a2b3"; ctx.fillRect(px, py + s, s + 1, Math.min(lift, s * .06)); } // the Oasis Ergs: sand spilling over each dune's lip
    if (t.landscape === "fells") { if (t.kind === "fellGrass") { ctx.fillStyle = "#6f7f4ccc"; ctx.fillRect(px, py + s, s + 1, Math.min(lift, s * .05)); } if (south && (south.elev || 0) === 0 && south.landscape === "fells") { const m = Math.min(lift, s * .22); ctx.fillStyle = "#f6f9fa99"; ctx.fillRect(px, y * s + s - m, s + 1, m); ctx.fillStyle = "#f6f9fa55"; ctx.fillRect(px, y * s + s - m * 1.8, s + 1, m * .8); } } // the Cloudfells: turf over each edge, and the cloud lapping at the foot of a fell
    if (t.landscape === "ranges") { const snow = t.kind === "rangeSnow" || t.kind === "summitSnow" || t.kind === "crestPinnacle"; ctx.fillStyle = snow ? "#f4f8fcd9" : t.kind === "foothillGrass" || t.kind === "colTrail" ? "#7e8c4ccc" : "#9aa2bc99"; ctx.fillRect(px, py + s, s + 1, Math.min(lift, s * (snow ? .1 : .05))); if (snow) { ctx.fillStyle = "#e9f1fab0"; const d = t.detail || 0; for (let k = 0; k < 2; k++) { const dx = s * ((d * (k + 7) % 79) / 79 * .8 + .08), len = Math.min(lift, s * (.14 + ((d >> k) % 4) * .06)); ctx.beginPath(); ctx.moveTo(px + dx - s * .06, py + s); ctx.lineTo(px + dx + s * .06, py + s); ctx.lineTo(px + dx, py + s + len); ctx.fill(); } } ctx.fillStyle = "#1c203055"; const d = t.detail || 0; for (let k = 0; k < 3; k++) ctx.fillRect(px + s * (.15 + ((d * (k + 3)) % 71) / 71 * .7), py + s + Math.min(lift, s * .1), 1.5, Math.max(0, lift - s * .1)); } // the Great Ranges: a snow cornice or a turf lip over each face, snow runnels, and dark gullies down the slate
    if (t.landscape === "floes") { const snow = t.kind === "bergSnow" || t.kind === "ridgeIce"; ctx.fillStyle = snow ? "#f8fbffe0" : "#e2ecfacc"; ctx.fillRect(px, py + s, s + 1, Math.min(lift, s * (snow ? .09 : .05))); ctx.fillStyle = "#2f88a855"; const d = t.detail || 0; for (let k = 0; k < 2; k++) ctx.fillRect(px + s * ((d * (k + 3) % 71) / 71 * .8 + .1), py + s, 1.5, lift); } // the Frozen Sea: a snow lip on each ice edge, blue veins down the face
    if (t.landscape === "karst") { const moss = t.kind === "karstMoss" || t.kind === "karstSpire"; ctx.fillStyle = moss ? "#5f9e44e0" : "#7fa86acc"; ctx.fillRect(px, py + s, s + 1, Math.min(lift, s * (moss ? .1 : .05))); const d = t.detail || 0; ctx.strokeStyle = "#3f8a2ecc"; ctx.lineWidth = Math.max(1, s * .03); for (let k = 0; k < 2 + (d % 2); k++) { const vx = px + s * ((d * (k + 3) % 71) / 71 * .8 + .1), len = Math.min(lift, s * (.18 + ((d >> k) % 5) * .08)); ctx.beginPath(); ctx.moveTo(vx, py + s); ctx.quadraticCurveTo(vx + s * .05, py + s + len * .5, vx - s * .02, py + s + len); ctx.stroke(); } ctx.fillStyle = "#2b3a2e44"; for (let k = 0; k < 3; k++) ctx.fillRect(px + s * (.12 + ((d * (k + 5)) % 67) / 67 * .76), py + s + Math.min(lift, s * .1), 1.5, Math.max(0, lift - s * .1)); } // the Karst Jungle: moss over each ledge, lianas hanging down the limestone, dark fluting
    if (t.landscape === "strata") strataFace(ctx, t, px, py, s, lift, level); // the Painted Hills: the strata in the face
    if (t.landscape === "wards") wardsFace(ctx, t, px, py, s, lift, level); // the Lantern Wards: rows of windows, most of them lit
    if (t.landscape === "homeworld") homeworldFace(ctx, t, px, py, s, lift); // the Machine Homeworld: red seams, soft-lit slots in the Seam Wall
    if (t.landscape === "magma") { ctx.fillStyle = "#ff7a1f40"; ctx.fillRect(px, y * s + s - Math.min(lift, s * .12), s + 1, Math.min(lift, s * .12)); } // the Magma Rivers: the melt's glow at each cliff foot
    if (t.landscape === "marrow") { ctx.fillStyle = t.kind === "ribCrest" || t.kind === "vertebraWay" ? "#e6dcc08c" : "#9fb8a855"; const d = t.detail || 0, n = 3 + (d % 2); for (let k = 0; k < n; k++) ctx.fillRect(px + s * (k + .5 + ((d >> k) % 3) * .08) / n - .75, py + s, 1.5, lift); } // the Marrowworks: ribbed faces
    if (t.landscape === "terraces") { ctx.fillStyle = "#fffdf6cc"; const d = t.detail || 0; for (let k = 0; k < 3; k++) { const dx = s * ((d * (k + 3) % 89) / 89 * .86 + .04), len = Math.min(lift, s * (.12 + ((d >> k) % 5) * .05)); ctx.fillRect(px + dx, py + s, Math.max(1.5, s * .06), len); } } // Terrace Springs: white flowstone dripping from each lip
    if (south && (south.elev || 0) < (t.elev || 0)) { ctx.fillStyle = "#00000022"; ctx.fillRect(px, y * s + s, s + 1, s * .18); } // cast shadow
  }
  const slot = slotOf(t), paint = slot || treeWoodNow?.paint[t.kind] || t.kind, tex = topTexture(paint, variant, s); // the Rimeglaciers: a crevasse is an icy slot, not the violet void (the Lunar Wastes: a rille a grey one)
  if (tex) ctx.drawImage(tex, px, py, s + .5, s + .5);
  else { ctx.save(); ctx.translate(px, py); PAINT[paint](ctx, s, rand(variant + 1)); ctx.restore(); } // no offscreen canvas (tests, old browsers)
  if (t.slide) chuteMarks(ctx, t, px, py, s); // the Great Ranges: a scree chute's downhill chevrons
  if (!staticPass && !slot) animate(ctx, t, px, py, s);
  if (t.landscape === "thornglass") thornGlow(ctx, t, x, y, s, tiles, w); // release 723
  else if (t.landscape === "arena") arenaGlow(ctx, t, x, y, s, tiles, w); // release 724
  if (t.canopy && (t.look != null || treeSeasonNow || treeLookNow)) drawTreeWear(ctx, t, px, py, s); // release 645: the tree package's bark tints and leaves
  if (!t.canopy && !t.mushroom) drawLevelMarks(ctx, t, x, y, px, py, s, tiles, w); // release 637: the great tree's wood is not notched with level marks
  if (lift > 0) { // rim light on edges that drop away, shade on lower sides
    const at = (dx, dy) => tiles?.[(y + dy) * w + x + dx], lower = (n) => !n || (n.elev || 0) < (t.elev || 0);
    if (lower(at(0, -1))) { ctx.fillStyle = t.landscape === "reckoning" ? RULEWORK.edge : "#ffffff55"; ctx.fillRect(px, py, s + 1, Math.max(1.5, s * .05)); } // the Reckoning Fields: a hairline of light on each raised edge
    if (lower(at(-1, 0))) { ctx.fillStyle = "#ffffff30"; ctx.fillRect(px, py, Math.max(1.5, s * .05), s); }
    if (lower(at(1, 0))) { ctx.fillStyle = "#00000040"; ctx.fillRect(px + s - Math.max(2, s * .07), py, Math.max(2, s * .07), t.mushroom ? s : s + lift); }
    if (!t.mushroom) { ctx.fillStyle = "#0000004d"; ctx.fillRect(px, y * s + s - 2, s + 1, 2); } // contact shadow at the cliff foot (a cap stands on its stalk)
  }
  if (t.slope && t.kind !== "mountainTrail" && t.kind !== "castleStair") { ctx.fillStyle = "#ffffff18"; ctx.fillRect(px, py, s, s * .2); }
  if (lift > 0 && t.canopy) { canopyTrail(ctx, t, x, y, px, py, s, tiles, w); canopyRim(ctx, t, x, y, px, py, s, tiles, w); } // CANOPY_TRAIL: the path down a limb's middle
  if (lift > 0 && t.landscape === "ranges" && !t.blocked) rangeBrink(ctx, t, x, y, px, py, s, tiles, w);
  if (t.landscape === "homeworld" && !flat && !behindPass) { // version 35: a plant over its tile; the capital's skyline at a Seam Wall anchor; a form whole at its anchor
    if (t.mhPlant) drawHomeworldPlant(ctx, t, x, y, s); if (t.mhSky) drawHomeworldSkyline(ctx, t, x, y, s, LIFT_PER_LEVEL); if (t.mhForm) drawHomeworldForm(ctx, t, s, LIFT_PER_LEVEL); }
  return true;
}
// CANOPY_RIM (Tim, 2026-11-11: make it "visually clear where platforms end"): a great tree's wood is rimmed in pale gold along
// every side where it ends over a drop that hurts (`drop` levels or more, or nothing to stand on): the open edges of a branch,
// a tip, the crown's rim. A side that steps on to the next branch, or a level or one-level step, has no rim, so the rims run
// like rails along the climb. Painted with the tile into the ground cache: nothing per frame.
export const CANOPY_RIM = { drop: 2, edge: "#f3d98ccc", inset: "#2a180c99", width: .075 };
function canopyRim(ctx, t, x, y, px, py, s, tiles, w) {
  const R = CANOPY_RIM, WD = treeWoodNow, e = t.elev || 0, th = Math.max(1.5, s * R.width), at = (dx, dy) => (x + dx < 0 || x + dx >= w) ? null : tiles?.[(y + dy) * w + x + dx];
  const ends = (n) => !n || (!n.blocked && (e - (n.elev || 0) >= R.drop || LETHAL_UNDER.has(n.kind))); // a wall beside it cannot be stepped into
  const n = ends(at(0, -1)), so = ends(at(0, 1)), we = ends(at(-1, 0)), ea = ends(at(1, 0)); if (!n && !so && !we && !ea) return;
  ctx.fillStyle = WD?.rimInset || R.inset; // a dark line just inside the gold, so the rim reads on pale leaves and dark bark alike
  if (n) ctx.fillRect(px, py + th, s + .5, th * .6); if (so) ctx.fillRect(px, py + s - th * 1.6, s + .5, th * .6); if (we) ctx.fillRect(px + th, py, th * .6, s + .5); if (ea) ctx.fillRect(px + s - th * 1.6, py, th * .6, s + .5);
  ctx.fillStyle = WD?.rim || R.edge;
  if (n) ctx.fillRect(px, py, s + .5, th); if (so) ctx.fillRect(px, py + s - th, s + .5, th); if (we) ctx.fillRect(px, py, th, s + .5); if (ea) ctx.fillRect(px + s - th, py, th, s + .5);
}
// CANOPY_TRAIL (Tim, 2026-12-23: "I'm still not confident that I'll be able to navigate it in standard view"): down the middle of a
// great tree's limb, a pale worn trail from the tile's centre to each side that walks on to the next wood (a step of a level at most),
// so the climb reads as one path, turn by turn, through the knots and onto the crown. Painted with the tile into the ground cache.
export const CANOPY_TRAIL = { color: "#e8d3a2aa", shade: "#3a24124d", width: .16 };
function canopyTrail(ctx, t, x, y, px, py, s, tiles, w) {
  if (t.kind === "canopyTrunk" || t.blocked) return; const T = CANOPY_TRAIL, e = t.elev || 0, wd = Math.max(1.5, s * T.width), c = s / 2;
  const on = (dx, dy) => { const n = (x + dx < 0 || x + dx >= w) ? null : tiles?.[(y + dy) * w + x + dx]; return !!n && n.canopy && !n.blocked && Math.abs((n.elev || 0) - e) <= 1; };
  for (const [fill, off] of treeWoodNow ? [[treeWoodNow.trailShade, wd * .35], [treeWoodNow.trail, 0]] : [[T.shade, wd * .35], [T.color, 0]]) { ctx.fillStyle = fill;
    ctx.fillRect(px + c - wd / 2, py + c - wd / 2 + off, wd, wd);
    if (on(0, -1)) ctx.fillRect(px + c - wd / 2, py + off, wd, c); if (on(0, 1)) ctx.fillRect(px + c - wd / 2, py + c + off, wd, c + .5);
    if (on(-1, 0)) ctx.fillRect(px, py + c - wd / 2 + off, c, wd); if (on(1, 0)) ctx.fillRect(px + c, py + c - wd / 2 + off, c + .5, wd); }
}

// RANGE_BRINK (the Great Ranges, landscape 30): the brink of a sheer face is rimmed where stepping off is a fall that hurts (`drop` levels
// or more): a pale lip with a dark line just inside it, as the great tree's rims (CANOPY_RIM), so a cliff is never a surprise. Painted
// with the tile into the ground cache: nothing per frame.
export const RANGE_BRINK = { drop: 2, edge: "#f1e6c8d9", inset: "#1c203099", width: .06 };
function rangeBrink(ctx, t, x, y, px, py, s, tiles, w) {
  const R = RANGE_BRINK, e = t.elev || 0, th = Math.max(1.5, s * R.width), at = (dx, dy) => (x + dx < 0 || x + dx >= w) ? null : tiles?.[(y + dy) * w + x + dx];
  const ends = (n) => !!n && !n.blocked && e - (n.elev || 0) >= R.drop, n = ends(at(0, -1)), so = ends(at(0, 1)), we = ends(at(-1, 0)), ea = ends(at(1, 0)); if (!n && !so && !we && !ea) return;
  ctx.fillStyle = R.inset; if (n) ctx.fillRect(px, py + th, s + .5, th * .6); if (so) ctx.fillRect(px, py + s - th * 1.6, s + .5, th * .6); if (we) ctx.fillRect(px + th, py, th * .6, s + .5); if (ea) ctx.fillRect(px + s - th * 1.6, py, th * .6, s + .5);
  ctx.fillStyle = R.edge; if (n) ctx.fillRect(px, py, s + .5, th); if (so) ctx.fillRect(px, py + s - th, s + .5, th); if (we) ctx.fillRect(px, py, th, s + .5); if (ea) ctx.fillRect(px + s - th, py, th, s + .5);
}

// Great-tree review (Tim, 2026-11-05: "When you get to the trunk, I just fell through... to the tops of the platforms and then
// there was nothing"). The trunk's face is drawn from its crown down to its foot, in its own columns, after every row north of
// it: a branch or perch climbing north of the trunk in those columns (one side of every spire) was painted over and the
// Wayfarer walked on wood nobody could see. `canopyBehindTrunk` lists those tiles (drawn top within a trunk face drawn after
// them) and `drawCanopyBehindTrunk` paints them again over the face, with a faint shade for "behind", after the ground pass
// and after the sky's redraw. Bounded by the tree's box; nothing per frame beyond the sky pass that already redraws the box.
let behindPass = false;
const LETHAL_UNDER = new Set(["lava", "abyss", "canyon", "river", "dungeonWater", "ocean", "deepOcean", "lakeWater", "swampWater", "toxicWater"]); // never painted as the floor under a branch
export { canopyBehindTrunk, canopyAboveCrown, canopyRepaint }; // trees.ts (release 758's lists, moved there unchanged so the generator can use them too)
// Landscape 20's review: the repaint (trees.ts canopyRepaint: the platforms behind the trunk, then any walkable tile later wood
// hides whole, with the steps beside it painted back over it), worked out once for a map's tiles and box (a WeakMap on the
// tiles array: nothing kept once the section is left).
const repaints = new WeakMap();
export function canopyRepaintFor(tiles, w, box) { const c = repaints.get(tiles); if (c && c.box === box && c.w === w) return c.plan; const plan = canopyRepaint(tiles, w, box).plan; repaints.set(tiles, { box, w, plan }); return plan; }
function drawAgain(ctx, list, s, draw) {
  behindPass = true;
  try { for (const q of list) { const t = q.t || q; draw(t, t.x, t.y); if (q.shade === false) continue; const lift = Math.max(0, (t.elev || 0) - (t.slope ? .5 : 0)) * LIFT_PER_LEVEL * tileLiftScale(t) * s; ctx.fillStyle = "#00000022"; ctx.fillRect(t.x * s, t.y * s - lift, s + .5, s + .5); } }
  finally { behindPass = false; }
  return list.length;
}
export function drawCanopyBehindTrunk(ctx, tiles, w, s, box, draw) { const list = canopyRepaintFor(tiles, w, box); return list.length ? drawAgain(ctx, list, s, draw) : 0; } // landscape 20's review: the whole repaint (every tree)
export function drawCanopyAboveCrown(ctx, tiles, w, s, tr, draw) { const list = canopyAboveCrown(tiles, w, tr); return list.length ? drawAgain(ctx, list, s, draw) : 0; }
// Karst Jungle spiral towers (landscape version 33; Tim, 2026-12-02: "when you go back there along the spiral on the back, you just
// come into view... the tower becomes transparent"). Standard View draws a tower's taller inner ring over the lower back of its spiral.
// While the Wayfarer stands on a tower tile hidden that way (`karstHidden`: a tile within `reach` rows south stands at least
// `cover` of a tile row higher on screen than the rows between them), the hidden tiles of her own tower within `across` columns, `back`
// rows north and `ahead` rows south of her are painted again over the front (`drawAgain`, its faint "behind" shade), so she and the
// steps around her show through. At most (2 across + 1) x (back + ahead + 1) tiles, gathered into one reused list: nothing kept, nothing
// allocated a frame, and nothing at all off a tower.
export const KARST_SEE = { across: 2, back: 2, ahead: 1, reach: 6, cover: .5 };
const karstSeeList = [];
export function karstHidden(tiles, w, t) {
  const L = landscapeTileLift(t, 1);
  for (let j = 1; j <= KARST_SEE.reach; j++) { const n = tiles[(t.y + j) * w + t.x]; if (!n) break; if (landscapeTileLift(n, 1) - L >= j - 1 + KARST_SEE.cover) return true; }
  return false;
}
export function drawKarstBehind(ctx, tiles, w, s, px, py, draw) {
  const at = tiles[Math.floor(py + .75) * w + Math.floor(px + .5)]; if (!at?.karstTower || !karstHidden(tiles, w, at)) return 0;
  const K = KARST_SEE; karstSeeList.length = 0;
  for (let dy = -K.back; dy <= K.ahead; dy++) for (let dx = -K.across; dx <= K.across; dx++) {
    const x = at.x + dx, y = at.y + dy; if (x < 0 || y < 0 || x >= w) continue;
    const q = tiles[y * w + x]; if (q && q.karstTower === at.karstTower && karstHidden(tiles, w, q)) karstSeeList.push(q); }
  return drawAgain(ctx, karstSeeList, s, draw);
}
// Release 645: each great tree's own look over its tiles (a tint), and leaves on its branches: tufts along a leafy branch,
// a full spray at a tip, hanging below the wood. A handful of ellipses per tile, no state.
// Release 679 (seasons.ts): the season of the woods the section belongs to (renderer.ts sets it each frame).
let treeSeasonNow = null;
// The bizarro pockets (strange.ts BIZARRO): the ground cache, once built, is differenced with the wash colour, so every colour
// of the section turns a little wrong. One full-size fill when the cache is built; nothing per frame.
export function bizarroWash(gc, mw, mh, s) { gc.save(); gc.globalCompositeOperation = "difference"; gc.fillStyle = `rgb(${BIZARRO.wash.join(",")})`; gc.fillRect(0, 0, mw * s, mh * s); gc.restore(); }
export function setTreeSeason(season) { treeSeasonNow = season || null; }
// A Grove Ascent look pass's bark, leaves and tint over its trees' tiles in place of each tree's own (renderer.ts sets it each frame,
// null elsewhere; only a look with a `tint` is used: grove-ascent.ts GROVE_PASSES.look 7, the Ashwood).
let treeLookNow = null, treeWoodNow = null;
export function setTreeLook(look, wood = null) { treeLookNow = look?.tint ? look : null; treeWoodNow = treeLookNow && wood?.paint ? wood : null; } // wood: GROVE_PASSES.look stdWood (the Ashwood's paints, trail and rim)
function drawTreeWear(ctx, t, px, py, s) {
  const L = treeLookNow || TREES.looks[t.look] || TREES.looks[0], n = t.leaves || 0, d = (t.x * 7 + t.y * 13) % 17, leaf = (treeSeasonNow && SEASONS.canopy[treeSeasonNow]) || L.leaf;
  if (L.tint && t.kind !== "canopyLeaf") { ctx.fillStyle = L.tint; ctx.fillRect(px, py, s + .5, s + .5); }
  if (treeSeasonNow && SEASONS.wash[treeSeasonNow] && (t.kind === "canopyLeaf" || t.kind === "canopyCrown")) { ctx.fillStyle = SEASONS.wash[treeSeasonNow]; ctx.fillRect(px, py, s + .5, s + .5); } // the leaf platforms take the season
  if (!n) return;
  for (let k = 0; k < n * 3; k++) { const a = (d + k * 5) % 17 / 17, b = (d * 3 + k * 7) % 11 / 11; ctx.fillStyle = leaf[(d + k) % leaf.length] + "dd"; ctx.beginPath(); ctx.ellipse(px + s * (.1 + a * .8), py + s * (k % 2 ? .95 + b * .3 : .05 + b * .25), s * (.13 + .05 * (k % 3)), s * (.08 + .03 * (k % 2)), a * 3, 0, TAU); ctx.fill(); }
}

function animate(ctx, t, px, py, s) {
  const d = t.detail || 0;
  if (t.kind === "lava") { const p = .5 + .5 * Math.sin(clock * 3 + d); ctx.fillStyle = `rgba(255,236,150,${.25 + p * .35})`; ctx.beginPath(); ctx.arc(px + s * ((d % 7) / 7 + .07), py + s * (((d >> 2) % 7) / 7 + .07), s * (.06 + p * .08), 0, TAU); ctx.fill(); const rise = (clock * .8 + d * .13) % 1; ctx.fillStyle = `rgba(255,140,60,${1 - rise})`; ctx.fillRect(px + s * ((d % 5) / 5 + .1), py - rise * s * 1.4, 2, 2); }
  else if (t.kind === "seaCurrent" && t.current) { // streaks flowing with the current
    const f = (clock * 1.1 + d * .07) % 1, { dx, dy } = t.current; ctx.strokeStyle = "#cfefffaa"; ctx.lineWidth = 1.5;
    for (let i = 0; i < 2; i++) { const g = (f + i * .5) % 1, cx = px + s / 2 + dx * (g - .5) * s + (dy ? (i - .5) * s * .4 : 0), cy = py + s / 2 + dy * (g - .5) * s + (dx ? (i - .5) * s * .4 : 0); ctx.beginPath(); ctx.moveTo(cx - dx * s * .18, cy - dy * s * .18); ctx.lineTo(cx + dx * s * .18, cy + dy * s * .18); ctx.lineTo(cx + dx * s * .08 - dy * s * .08, cy + dy * s * .08 - dx * s * .08); ctx.stroke(); }
  }
  else if (t.kind === "deepOcean" || t.kind === "lakeWater") { ctx.strokeStyle = t.kind === "deepOcean" ? "#6fa2d055" : "#d8f0ff77"; ctx.lineWidth = 1.2; const y = py + s * .5 + Math.sin(clock * 1.2 + d) * 2; ctx.beginPath(); ctx.moveTo(px + 3, y); ctx.quadraticCurveTo(px + s / 2, y - 3, px + s - 3, y); ctx.stroke(); }
  else if (t.kind === "toxicWater" || t.kind === "toxicMire" || t.kind === "swampWater") { const f = (clock * .6 + d * .13) % 1; ctx.fillStyle = t.kind === "swampWater" ? `rgba(170,190,120,${.5 * (1 - f)})` : `rgba(210,255,120,${.7 * (1 - f)})`; ctx.beginPath(); ctx.arc(px + s * ((d % 5) / 5 + .1), py + s * (.8 - f * .5), s * (.04 + f * .06), 0, TAU); ctx.fill(); } // rising bubbles
  else if (t.kind === "ocean") { ctx.strokeStyle = "#a8dcf088"; ctx.lineWidth = 1.5; for (let i = 0; i < 2; i++) { const y = py + s * (.3 + i * .4) + Math.sin(clock * 1.6 + d + i) * 2; ctx.beginPath(); ctx.moveTo(px + 2, y); ctx.quadraticCurveTo(px + s / 2, y - 3, px + s - 2, y); ctx.stroke(); } if ((d + Math.floor(clock * 2)) % 9 === 0) { ctx.fillStyle = "#ffffffcc"; ctx.fillRect(px + (d % s), py + s * .5, 2, 2); } }
  else if (t.kind === "shallows") { ctx.strokeStyle = "#ffffff66"; ctx.lineWidth = 1; const y = py + s * .5 + Math.sin(clock * 2 + d) * s * .2; ctx.beginPath(); ctx.moveTo(px, y); ctx.lineTo(px + s, y + 1); ctx.stroke(); }
  else if (t.kind === "glowcap" || t.kind === "fungusFloor") { const p = .3 + .25 * Math.sin(clock * 1.6 + d); ctx.fillStyle = `rgba(150,255,214,${p * .3})`; ctx.beginPath(); ctx.arc(px + s * .5, py + s * .45, s * .35, 0, TAU); ctx.fill(); }
  else if (t.kind === "geodeCluster") { const p = Math.max(0, Math.sin(clock * 2.4 + d * 1.7)); if (p > .6) { const a = (p - .6) * 2.5, x = px + s * (.35 + (d % 3) * .15), y = py + s * (.25 + ((d >> 2) % 3) * .12); ctx.fillStyle = `rgba(255,248,255,${a})`; ctx.fillRect(x - s * .07, y - .75, s * .14, 1.5); ctx.fillRect(x - .75, y - s * .07, 1.5, s * .14); } }
  else if (t.kind === "templePool") { ctx.strokeStyle = `rgba(230,252,255,${.25 + .15 * Math.sin(clock * 1.5 + d)})`; ctx.lineWidth = 1; const y = py + s * (.5 + .2 * Math.sin(clock * .9 + d)); ctx.beginPath(); ctx.moveTo(px + s * .18, y); ctx.quadraticCurveTo(px + s * .5, y - 2, px + s * .82, y); ctx.stroke(); }
  else if (t.kind === "starVoid") { const p = .5 + .5 * Math.sin(clock * 1.3 + d * .9); ctx.fillStyle = `rgba(255,240,200,${p * .8})`; ctx.fillRect(px + s * ((d % 7) / 7 + .05), py + s * (((d >> 3) % 7) / 7 + .05), 1.6, 1.6); }
  else if (t.kind === "abyss") { const f = (clock * .25 + d * .17) % 1; ctx.fillStyle = `rgba(150,130,230,${.5 * (1 - f)})`; ctx.fillRect(px + s * ((d % 5) / 5 + .1), py + s * f, 1.5, 1.5); } // motes sinking into the dark
  else if (t.kind === "alienMoss" || t.kind === "alienPool" || t.kind === "crystalSpire") { const p = .35 + .3 * Math.sin(clock * 2.2 + d * .7); ctx.fillStyle = `rgba(120,255,214,${p * .35})`; ctx.beginPath(); ctx.arc(px + s * ((d % 5) / 5 + .1), py + s * (((d >> 3) % 5) / 5 + .1), s * .12, 0, TAU); ctx.fill(); }
  else if (t.kind === "alienPlatform") { ctx.strokeStyle = `rgba(233,225,255,${.4 + .3 * Math.sin(clock * 3 + d)})`; ctx.lineWidth = 1; hexagon(ctx, px + s / 2, py + s / 2, s * .48); ctx.stroke(); }
}

// Atlas colour for a section's landscape (null when plain).
export function landscapeAtlasColor(biome) { return ({ strata: "#b48c80", homeworld: "#e6c8cc", mountains: "#d9e3ea", desert: "#d6b26e", coast: "#3f7fa3", alien: "#9a6fe0", dream: "#b9a8e8", castle: "#8a7f73", sea: "#1d4f7a", isles: "#4f9fb0", lake: "#4a90c8", swamp: "#5d6b3c", blight: "#7cbf3a", forest: "#2f5a34", frost: "#dce9f2", lunar: "#b4b7bf", volcanic: "#3a2420", terraces: "#bfe0d8", reckoning: "#2c3270", glacier: "#8fc6e4", regolith: "#9eabc2", marrow: "#446357", magma: "#8a2e14", oasis: "#d8c8a2", fells: "#98a491", ranges: "#7b986b", floes: "#7eb0bc", karst: "#46804a", wards: "#a05a66" })[biome] || null; }

// Pit edges: every walkable tile beside lava, a chasm, a canyon or deep water gets a crumbling, lit lip on that side
// and a shadow falling into the hazard, so a drop is never a surprise. Runs for every map, landscape or not.
const BRINK = { abyss: "#e9dfc6", canyon: "#e9dfc6", lava: "#ffb35c", river: "#d6f1ff", dungeonWater: "#d6f1ff", ocean: "#f2fbff", deepOcean: "#f2fbff", lakeWater: "#e6f6ff", swampWater: "#c9d39a", toxicWater: "#d9ff9a" };
export function drawHazardBrinks(ctx, map, w, l, t, r, b, s, visible = () => true) {
  const T = map?.tiles; if (!T) return;
  const lift = (q) => (map.landscape ? Math.max(0, (q.elev || 0) - (q.slope ? .5 : 0)) * LIFT_PER_LEVEL * tileLiftScale(q) * s : 0);
  for (let y = Math.max(0, t); y < b; y++) for (let x = Math.max(0, l); x < r; x++) {
    const a = T[y * w + x];
    if (!a || a.blocked || BRINK[a.kind] || !visible(x, y)) continue;
    const px = x * s, py = y * s - lift(a);
    for (const [dx, dy] of N4) {
      const n = T[(y + dy) * w + x + dx], color = n && BRINK[n.kind];
      if (!color || a.kind === "bridge") continue;
      const band = Math.max(2, s * .09);
      ctx.fillStyle = "#00000099"; // shadow cast down into the hazard
      if (dy === 1) ctx.fillRect(px, py + s, s, band * 1.6); else if (dy === -1) ctx.fillRect(px, py - band * 1.6, s, band * 1.6); else if (dx === 1) ctx.fillRect(px + s, py, band * 1.6, s); else ctx.fillRect(px - band * 1.6, py, band * 1.6, s);
      ctx.fillStyle = color;
      for (let k = 0; k < 5; k++) { // jagged, crumbling rim: five uneven teeth along the edge
        const o = k * s / 5, tooth = band * (.6 + ((x * 7 + y * 13 + k * 5) % 5) / 6);
        if (dy === 1) ctx.fillRect(px + o, py + s - tooth, s / 5 - 1, tooth); else if (dy === -1) ctx.fillRect(px + o, py, s / 5 - 1, tooth);
        else if (dx === 1) ctx.fillRect(px + s - tooth, py + o, tooth, s / 5 - 1); else ctx.fillRect(px, py + o, tooth, s / 5 - 1);
      }
    }
  }
}

// Traversal cues near the player: stripes on dangerous drops, chevrons on walkable slopes, and the ledge prompt.
// TRAVERSAL_CUE_FRAME (2026-12-22, Close View "chopping up", r1374): the cues are drawn every frame over up to 13 x 11 tiles (in Close
// View into its ground each frame). They drew exactly as now but built a list of four edge records per tile, a per-edge colour
// string, an iterator per neighbour loop and a list and closure per slope: about 60 KB of garbage a frame. Now: these constant
// tables, the colours once a frame, and squared whole-tile distances. The same calls with the same arguments, in the same order.
const CUE_EDGES = Object.freeze([Object.freeze([0, 1, "s"]), Object.freeze([0, -1, "n"]), Object.freeze([1, 0, "e"]), Object.freeze([-1, 0, "w"])]), CUE_UPHILL = Object.freeze([0, -1]);
export function drawTraversalCues(ctx, map, w, player, s, now, hint, visible = () => true) {
  if (!player) return;
  // A pre-blast ledge hint can outlive the ledge. Match the movement rule without clearing game state.
  const hintSafe = hint && safeVoidScarTransition(map?.tiles?.[Math.floor(player.y+.75)*w+Math.floor(player.x+.5)],map?.tiles?.[hint.y*w+hint.x]);
  if (!map?.landscape) { if (hint?.kind === "brink" && now < hint.until && !hintSafe) edgePrompt(ctx, hint, s, 0, .55 + .35 * Math.sin(now / 160)); return; }
  const px = Math.floor(player.x + .5), py = Math.floor(player.y + .75), at = (x, y) => map.tiles[y * w + x], h = Math.floor(map.tiles.length / w), pulse = .55 + .35 * Math.sin(now / 160);
  let red = null, amber = null; // the two edge colours, made once a frame (the same strings as before)
  for (let y = Math.max(0, py - 5); y <= Math.min(h - 1, py + 5); y++) for (let x = Math.max(0, px - 6); x <= Math.min(w - 1, px + 6); x++) {
    const t = at(x, y);
    if (!t || t.blocked || t.canopy || !visible(x, y)) continue; // release 637: the great tree wears no markers: its edges are plain to see
    const lift = Math.max(0, (t.elev || 0) - (t.slope ? .5 : 0)) * LIFT_PER_LEVEL * tileLiftScale(t) * s, tx = x * s, ty = y * s - lift;
    const d2 = (x - px) * (x - px) + (y - py) * (y - py); // TRAVERSAL_CUE_FRAME: whole tiles, so the distance (was Math.hypot) is over r exactly when d2 > r * r
    for (let e = 0; e < 4; e++) {
      const E = CUE_EDGES[e], dx = E[0], dy = E[1], side = E[2], n = at(x + dx, y + dy), drop = (t.elev || 0) - (n && !n.blocked ? (n.elev || 0) : (t.elev || 0));
      if (drop < 2 || safeVoidScarTransition(t,n) || d2 > 20.25) continue;
      ctx.fillStyle = drop >= 4 ? (red ??= `rgba(230,40,40,${pulse})`) : (amber ??= `rgba(255,150,40,${pulse * .85})`);
      const band = Math.max(2, s * .1);
      for (let k = 0; k < 4; k++) { // hazard stripes along the edge
        if (side === "s") ctx.fillRect(tx + k * s / 4, ty + s - band, s / 8, band); else if (side === "n") ctx.fillRect(tx + k * s / 4, ty, s / 8, band);
        else if (side === "e") ctx.fillRect(tx + s - band, ty + k * s / 4, band, s / 8); else ctx.fillRect(tx, ty + k * s / 4, band, s / 8);
      }
    }
    if (!t.slope && d2 <= 12.25) for (let e = 0; e < 4; e++) { // what rises beside you: jumpable (+1) or too high (+2)
      const dx = N4[e][0], dy = N4[e][1], n = at(x + dx, y + dy), up = n && !n.blocked && !n.slope ? (n.elev || 0) - (t.elev || 0) : 0;
      if (up < 1 || safeVoidScarTransition(t,n)) continue;
      const ex = tx + s / 2 + dx * s * .36, ey = ty + s / 2 + dy * s * .36;
      if (up === 1) { ctx.strokeStyle = "rgba(130,232,255,.85)"; ctx.lineWidth = Math.max(1.5, s * .05); ctx.beginPath(); ctx.moveTo(ex - s * .1 - dy * 0, ey + s * .06); ctx.lineTo(ex, ey - s * .06); ctx.lineTo(ex + s * .1, ey + s * .06); ctx.stroke(); }
      else { ctx.strokeStyle = "rgba(255,95,80,.85)"; ctx.lineWidth = Math.max(1.5, s * .05); ctx.beginPath(); ctx.moveTo(ex - s * .08, ey - s * .08); ctx.lineTo(ex + s * .08, ey + s * .08); ctx.moveTo(ex + s * .08, ey - s * .08); ctx.lineTo(ex - s * .08, ey + s * .08); ctx.stroke(); }
    }
    if (t.slope && d2 <= 36) { // chevrons point uphill
      let up = CUE_UPHILL; for (let e = 0; e < 4; e++) { const n = at(x + N4[e][0], y + N4[e][1]); if (n && !n.blocked && (n.elev || 0) > (t.elev || 0) - (t.slope ? 0 : 1) && (n.elev || 0) >= (t.elev || 0)) { up = N4[e]; break; } }
      if(safeVoidScarTransition(t,at(x+up[0],y+up[1])))continue;
      ctx.strokeStyle = "rgba(255,244,214,.65)"; ctx.lineWidth = Math.max(1.5, s * .05); ctx.beginPath();
      const cx = tx + s / 2, cy = ty + s / 2, ux = up[0] * s * .18, uy = up[1] * s * .18, vx = -up[1] * s * .16, vy = up[0] * s * .16;
      ctx.moveTo(cx - ux + vx, cy - uy + vy); ctx.lineTo(cx + ux, cy + uy); ctx.lineTo(cx - ux - vx, cy - uy - vy); ctx.stroke();
    }
  }
  if (hint && now < hint.until && !hintSafe) {
    const t = at(hint.x, hint.y), lift = t ? Math.max(0, (t.elev || 0)) * LIFT_PER_LEVEL * tileLiftScale(t) * s : 0, cx = hint.x * s + s / 2, cy = hint.y * s - lift + s / 2;
    if (hint.kind === "brink") return edgePrompt(ctx, hint, s, lift, pulse);
    ctx.fillStyle = hint.kind === "climb" ? `rgba(120,230,255,${pulse})` : `rgba(255,120,80,${pulse})`;
    ctx.beginPath(); ctx.moveTo(cx, cy - s * .38); ctx.lineTo(cx + s * .22, cy - s * .08); ctx.lineTo(cx + s * .08, cy - s * .08); ctx.lineTo(cx + s * .08, cy + s * .2); ctx.lineTo(cx - s * .08, cy + s * .2); ctx.lineTo(cx - s * .08, cy - s * .08); ctx.lineTo(cx - s * .22, cy - s * .08); ctx.closePath(); ctx.fill();
    ctx.font = `bold ${Math.max(9, Math.round(s * .26))}px system-ui, sans-serif`; ctx.textAlign = "center"; ctx.fillStyle = "#ffffff"; ctx.strokeStyle = "#000000aa"; ctx.lineWidth = 3;
    const label = hint.kind === "climb" ? "JUMP" : "TOO HIGH"; ctx.strokeText(label, cx, cy - s * .48); ctx.fillText(label, cx, cy - s * .48);
  }
}

// The brink guard's prompt: a pulsing red bar on the edge the player was stopped at.
function edgePrompt(ctx, hint, s, lift, pulse) {
  const cx = hint.x * s + s / 2, cy = hint.y * s - lift + s / 2;
  ctx.strokeStyle = `rgba(255,70,60,${pulse})`; ctx.lineWidth = Math.max(2, s * .08); ctx.strokeRect(hint.x * s + 2, hint.y * s - lift + 2, s - 4, s - 4);
  ctx.font = `bold ${Math.max(9, Math.round(s * .26))}px system-ui, sans-serif`; ctx.textAlign = "center"; ctx.fillStyle = "#ffffff"; ctx.strokeStyle = "#000000aa"; ctx.lineWidth = 3;
  ctx.strokeText("EDGE", cx, cy - s * .55); ctx.fillText("EDGE", cx, cy - s * .55); ctx.textAlign = "start";
}

// ---------------------------------------------------------------------------------------------- Skylands v3 (skylands.ts SKY_GRAND)
// Tim, 2026-12-26: "more majestic, more beautiful... gold, cream and ivory motifs". A `:v3` Skyland's tiles (landscape "skylands") are
// painted here: the void as a sea of cloud far below, each island's top (cloud rim, ivory marble, a cream and gold inlay, stairs with
// gold nosing) lifted to its level over a pale stone cliff banded in gold whose foot dissolves into cloud, and the sky-paths as
// floating decks, so the islands and the ways between them read as standing in the air. The look (setSkyLook, from the renderer each
// frame) chooses the colours; every top is a cached texture per kind, look and size (topTexture's cache), so the ground costs what
// any landscape's does. `flat` (Close View's ground capture) draws only the tops.
let skyLookNow = null;
export function setSkyLook(look) { skyLookNow = look || null; }
const SKY_DEFAULT_LOOK = { stone: "#efe6d2", stoneDark: "#cdbf9f", cream: "#f6ecd6", gold: "#d4af37", goldLight: "#f3d77a", goldDark: "#8f6d1c", accent: "#3f6fb5", cloud: "#f5f8fc", cloudShade: "#c9d6e6", sky: "#78a5d1", skyDeep: "#5b8bc0", light: "#fff1c4" };
const SKY_TOPS = new Map(); // `${kind}:${look}:${variant}:${size}` -> canvas, bounded as topTexture's cache
function skyTop(kind, L, variant, s) {
  const key = `${kind}:${L.stone}${L.gold}${L.sky}:${variant}:${Math.ceil(s)}`; let cv = SKY_TOPS.get(key); if (cv) return cv;
  const size = Math.max(4, Math.ceil(s)); cv = makeCanvas(size); const c = cv?.getContext?.("2d"); if (!c) return null;
  paintSkyTop(c, kind, L, size, rand(variant * 7919 + kind.length * 104729));
  if (SKY_TOPS.size > 160) SKY_TOPS.delete(SKY_TOPS.keys().next().value); SKY_TOPS.set(key, cv); return cv;
}
function paintSkyTop(c, kind, L, s, r) {
  if (kind === "void") { // the cloud sea, far below: blue between soft banks of cloud
    c.fillStyle = grad(c, 0, 0, s, s, [[0, L.sky], [1, L.skyDeep]]); c.fillRect(0, 0, s, s);
    for (let i = 0; i < 4; i++) { c.fillStyle = i < 2 ? L.cloud + "88" : L.cloudShade + "66"; c.beginPath(); c.ellipse(r() * s, r() * s, s * (.25 + r() * .3), s * (.1 + r() * .1), 0, 0, TAU); c.fill(); }
    c.fillStyle = "#ffffff30"; c.beginPath(); c.ellipse(r() * s, r() * s, s * .18, s * .06, 0, 0, TAU); c.fill(); return; }
  if (kind === "skyCloud") { // the island's rim of cloud, soft and pale
    c.fillStyle = grad(c, 0, 0, s, s, [[0, L.cloud], [1, L.cloudShade]]); c.fillRect(0, 0, s, s);
    for (let i = 0; i < 5; i++) { c.fillStyle = i % 2 ? "#ffffffaa" : L.cloudShade + "77"; c.beginPath(); c.arc(r() * s, r() * s, s * (.12 + r() * .16), 0, TAU); c.fill(); } return; }
  if (kind === "skyMarble" || kind === "skyInlay" || kind === "skyPath") { // ivory paving, veined; the inlay with a gold ring, the path with gold-edged pavers
    c.fillStyle = grad(c, 0, 0, s, s, [[0, kind === "skyMarble" ? L.stone : L.cream], [1, L.stoneDark]]); c.fillRect(0, 0, s, s);
    c.strokeStyle = L.stoneDark + "aa"; c.lineWidth = Math.max(1, s * .025); c.strokeRect(.5, .5, s - 1, s - 1);
    c.strokeStyle = "#9a8f7a33"; c.lineWidth = 1; for (let i = 0; i < 2; i++) { c.beginPath(); const y = r() * s; c.moveTo(0, y); c.bezierCurveTo(s * .3, y + (r() - .5) * s * .4, s * .6, y + (r() - .5) * s * .4, s, y + (r() - .5) * s * .3); c.stroke(); }
    if (kind === "skyInlay") { c.strokeStyle = L.gold; c.lineWidth = Math.max(1.2, s * .05); c.beginPath(); c.arc(s / 2, s / 2, s * .3, 0, TAU); c.stroke(); c.fillStyle = L.goldLight + "cc"; c.beginPath(); c.arc(s / 2, s / 2, s * .08, 0, TAU); c.fill();
      c.strokeStyle = L.goldDark + "88"; c.lineWidth = Math.max(1, s * .02); for (let k = 0; k < 4; k++) { const a = k * TAU / 4 + TAU / 8; c.beginPath(); c.moveTo(s / 2 + Math.cos(a) * s * .3, s / 2 + Math.sin(a) * s * .3); c.lineTo(s / 2 + Math.cos(a) * s * .46, s / 2 + Math.sin(a) * s * .46); c.stroke(); } }
    if (kind === "skyPath") { c.fillStyle = L.gold + "cc"; c.fillRect(0, 0, s, Math.max(1, s * .04)); c.fillRect(0, s - Math.max(1, s * .04), s, Math.max(1, s * .04)); c.fillStyle = L.cloud + "55"; c.beginPath(); c.arc(r() * s, r() * s, s * .14, 0, TAU); c.fill(); }
    return; }
  if (kind === "skyStair") { // steps of cream stone, each with a gold nosing
    c.fillStyle = L.stoneDark; c.fillRect(0, 0, s, s);
    for (let k = 0; k < 3; k++) { const y = k * s / 3; c.fillStyle = grad(c, 0, y, 0, y + s / 3, [[0, L.cream], [1, L.stoneDark]]); c.fillRect(0, y + 1, s, s / 3 - 1); c.fillStyle = L.gold; c.fillRect(0, y + 1, s, Math.max(1, s * .035)); } return; }
  if (kind === "skyPool") { // a reflecting pool: still blue water holding the sky, gold-lipped
    c.fillStyle = L.stoneDark; c.fillRect(0, 0, s, s); c.fillStyle = grad(c, 0, 0, s, s, [[0, L.sky], [.6, L.accent], [1, L.skyDeep]]); c.fillRect(s * .04, s * .04, s * .92, s * .92);
    c.fillStyle = "#ffffff55"; c.beginPath(); c.ellipse(s * (.3 + r() * .4), s * (.3 + r() * .4), s * .22, s * .05, -.3, 0, TAU); c.fill(); c.fillStyle = L.cloud + "44"; c.beginPath(); c.ellipse(r() * s, r() * s, s * .2, s * .07, 0, 0, TAU); c.fill(); return; }
  c.fillStyle = L.stone; c.fillRect(0, 0, s, s);
}
export function drawSkylandTile(ctx, t, x, y, s, tiles, w, flat = false) {
  const L = skyLookNow || SKY_DEFAULT_LOOK, level = Math.max(0, (t.elev || 0) - (t.slope ? .5 : 0)), lift = flat ? 0 : level * LIFT_PER_LEVEL * s, px = x * s, py = y * s - lift, v = (t.detail ?? ((x * 7 + y * 13) & 3)) % 4;
  if (t.kind === "void") { const tex = skyTop("void", L, v, s); if (tex) ctx.drawImage(tex, px, y * s, s + .5, s + .5); else { ctx.fillStyle = L.sky; ctx.fillRect(px, y * s, s + .5, s + .5); } return true; }
  const at = (dx, dy) => (x + dx < 0 || x + dx >= w) ? null : tiles?.[(y + dy) * w + x + dx], air = (n) => !n || n.kind === "void";
  if (lift > 0) {
    if (t.skyPath) { // a floating deck: the cloud sea under it, its shadow, the deck's thickness and gold edge
      const sea = skyTop("void", L, v, s); if (sea) ctx.drawImage(sea, px, y * s, s + .5, s + .5);
      ctx.fillStyle = "#1c2a4426"; ctx.beginPath(); ctx.ellipse(px + s / 2, y * s + s * .55, s * .5, s * .16, 0, 0, TAU); ctx.fill();
      if (air(at(0, 1)) || (at(0, 1)?.elev || 0) < (t.elev || 0)) { const dk = s * .32; ctx.fillStyle = grad(ctx, 0, py + s, 0, py + s + dk, [[0, L.stoneDark], [1, L.goldDark]]); ctx.fillRect(px, py + s, s + .5, dk); ctx.fillStyle = L.gold; ctx.fillRect(px, py + s, s + .5, Math.max(1, s * .05)); }
    } else { // the island's cliff: pale stone banded in gold, its foot lost in cloud
      ctx.fillStyle = grad(ctx, 0, py + s, 0, y * s + s, [[0, L.stone], [.25, L.stoneDark], [.75, "#8d93a8"], [1, L.cloudShade]]); ctx.fillRect(px, py + s, s + .5, lift + .5);
      const d = t.detail ?? (x * 13 + y * 7); ctx.fillStyle = "#5c607266"; for (let k = 0; k < 2; k++) ctx.fillRect(px + s * (((d * (k + 3)) % 71) / 71 * .8 + .1), py + s + lift * .25, Math.max(1, s * .03), lift * .6); // a fissure or two in the rock
      ctx.fillStyle = L.gold; ctx.fillRect(px, py + s, s + .5, Math.max(1.5, s * .06)); ctx.fillStyle = L.goldDark + "88"; ctx.fillRect(px, py + s + Math.max(1.5, s * .06), s + .5, Math.max(1, s * .025));
      for (let k = 1; k < Math.floor(level); k++) { ctx.fillStyle = "#00000014"; ctx.fillRect(px, py + s + k * LIFT_PER_LEVEL * s, s + .5, 1); }
      if (air(at(0, 1))) { ctx.fillStyle = L.cloud + "cc"; for (let k = 0; k < 2; k++) { ctx.beginPath(); ctx.ellipse(px + s * (.25 + k * .5), y * s + s * .92, s * .32, s * .14, 0, 0, TAU); ctx.fill(); } }
    }
  }
  const tex = skyTop(t.kind, L, v, s); if (tex) ctx.drawImage(tex, px, py, s + .5, s + .5); else { ctx.fillStyle = L.stone; ctx.fillRect(px, py, s + .5, s + .5); }
  const e = t.elev || 0, th = Math.max(1.5, s * .06), lower = (n) => air(n) || (!n.blocked && (n.elev || 0) < e - (n.slope ? 1 : 0) && !t.slope);
  ctx.fillStyle = L.gold; // a gold lip where the ground ends over the sky, or steps down
  if (air(at(0, -1))) ctx.fillRect(px, py, s + .5, th); if (air(at(-1, 0))) ctx.fillRect(px, py, th, s + .5); if (air(at(1, 0))) ctx.fillRect(px + s - th, py, th, s + .5); if (air(at(0, 1))) ctx.fillRect(px, py + s - th, s + .5, th);
  if (!flat) { ctx.fillStyle = "#ffffff" + ["00", "08", "10", "18", "20", "28", "30"][Math.min(6, e)]; ctx.fillRect(px, py, s + .5, s + .5); // higher ground a little brighter
    if (lower(at(1, 0))) { ctx.fillStyle = "#00000026"; ctx.fillRect(px + s - Math.max(2, s * .07), py, Math.max(2, s * .07), s); }
    if (lower(at(0, 1)) && !air(at(0, 1))) { ctx.fillStyle = "#0000001f"; ctx.fillRect(px, py + s, s + .5, s * .14); } }
  return true;
}
// The standing things of a `:v3` Skyland (arenas.ts layDecor), drawn in the object pass at their tile (lifted to its level by the
// renderer): fluted ivory columns with gold capitals (some broken), winged statues on plinths, braziers of pale gold fire, arches over
// the paths' mouths and the great gate, a reflecting pool's gold lip, cloud falls spilling off the rims and shafts of light. Flat fills
// and a few gradients; `still` (reduced motion, safe mode) holds the flames, falls and shafts still.
const skyBox = (ctx, cx, foot, s, x, y, w2, h, c) => { ctx.fillStyle = c; ctx.fillRect(cx + x * s, foot + y * s, w2 * s, h * s); };
function skyColumnDraw(ctx, cx, foot, s, L, k, dx, h, broken) { // plinth, fluted shaft, gold necking and capital
    skyBox(ctx, cx, foot, s, dx - .3, -.14, .6, .14, L.stoneDark); skyBox(ctx, cx, foot, s, dx - .26, -.2, .52, .07, L.cream);
    const top = broken ? h * (.38 + (k % 3) * .1) : h; ctx.fillStyle = L.stone; ctx.fillRect(cx + (dx - .18) * s, foot - (top + .2) * s, .36 * s, top * s); ctx.fillStyle = L.cream; ctx.fillRect(cx + (dx - .18) * s, foot - (top + .2) * s, .1 * s, top * s); ctx.fillStyle = L.stoneDark; ctx.fillRect(cx + (dx + .08) * s, foot - (top + .2) * s, .1 * s, top * s);
    ctx.fillStyle = L.stoneDark + "99"; for (let f = -.1; f < .15; f += .1) ctx.fillRect(cx + (dx + f) * s - .5, foot - (top + .2) * s, 1, top * s);
    if (broken) { ctx.fillStyle = L.stoneDark; ctx.beginPath(); ctx.moveTo(cx + (dx - .18) * s, foot - (top + .2) * s); ctx.lineTo(cx + (dx - .02) * s, foot - (top + .32) * s); ctx.lineTo(cx + (dx + .06) * s, foot - (top + .24) * s); ctx.lineTo(cx + (dx + .18) * s, foot - (top + .3) * s); ctx.lineTo(cx + (dx + .18) * s, foot - (top + .2) * s); ctx.fill();
      ctx.fillStyle = L.stone; ctx.beginPath(); ctx.ellipse(cx + (dx + .42) * s, foot - .1 * s, .2 * s, .11 * s, .3, 0, TAU); ctx.fill(); ctx.fillStyle = L.gold; ctx.fillRect(cx + (dx + .3) * s, foot - .14 * s, .2 * s, .03 * s); return; }
    skyBox(ctx, cx, foot, s, dx - .22, -(h + .28), .44, .08, L.gold); skyBox(ctx, cx, foot, s, dx - .3, -(h + .38), .6, .1, L.cream); skyBox(ctx, cx, foot, s, dx - .3, -(h + .4), .6, .025, L.goldLight); }
export function drawSkyDecor(ctx, o, s, now, still = false) {
  const L = skyLookNow || SKY_DEFAULT_LOOK, cx = (o.x + .5) * s, foot = (o.y + .86) * s, T = still ? 0 : now / 1000, k = (o.x * 31 + o.y * 17) % 7;
  switch (o.kind) {
    case "skyColumn": skyColumnDraw(ctx, cx, foot, s, L, k, 0, o.ring ? 1.75 : 1.45, !!o.broken); break;
    case "skyStatue": { // a winged figure, robed, on a stepped plinth, a gold ring behind its head
      skyBox(ctx, cx, foot, s, -.36, -.16, .72, .16, L.stoneDark); skyBox(ctx, cx, foot, s, -.3, -.3, .6, .14, L.cream); skyBox(ctx, cx, foot, s, -.3, -.31, .6, .03, L.gold);
      const side = o.facing === "left" ? -1 : o.facing === "right" ? 1 : 0, base = foot - .3 * s;
      ctx.fillStyle = L.stone; for (let sg = -1; sg <= 1; sg += 2) { ctx.beginPath(); ctx.moveTo(cx + sg * .08 * s, base - .9 * s); ctx.quadraticCurveTo(cx + sg * .62 * s, base - 1.5 * s, cx + sg * .46 * s, base - .45 * s); ctx.quadraticCurveTo(cx + sg * .3 * s, base - .7 * s, cx + sg * .12 * s, base - .55 * s); ctx.fill(); }
      ctx.strokeStyle = L.stoneDark + "aa"; ctx.lineWidth = 1; for (let sg = -1; sg <= 1; sg += 2) for (let f = 0; f < 3; f++) { ctx.beginPath(); ctx.moveTo(cx + sg * .14 * s, base - (.85 - f * .1) * s); ctx.quadraticCurveTo(cx + sg * (.45 - f * .05) * s, base - (1.25 - f * .12) * s, cx + sg * (.42 - f * .06) * s, base - (.55 - f * .02) * s); ctx.stroke(); }
      ctx.fillStyle = L.cream; ctx.beginPath(); ctx.moveTo(cx - .22 * s, base); ctx.lineTo(cx - .1 * s, base - .95 * s); ctx.lineTo(cx + .1 * s, base - .95 * s); ctx.lineTo(cx + .22 * s, base); ctx.fill();
      ctx.fillStyle = L.cream; ctx.beginPath(); ctx.arc(cx + side * .03 * s, base - 1.06 * s, .11 * s, 0, TAU); ctx.fill();
      ctx.strokeStyle = L.gold; ctx.lineWidth = Math.max(1.5, s * .04); ctx.beginPath(); ctx.arc(cx, base - 1.1 * s, .2 * s, 0, TAU); ctx.stroke();
      ctx.fillStyle = L.goldDark + "aa"; ctx.fillRect(cx - .1 * s, base - .62 * s, .2 * s, .03 * s); break; }
    case "skyBrazier": { // a gold bowl on a fluted stand, its pale fire
      skyBox(ctx, cx, foot, s, -.16, -.12, .32, .12, L.stoneDark); skyBox(ctx, cx, foot, s, -.06, -.62, .12, .5, L.cream); skyBox(ctx, cx, foot, s, -.2, -.72, .4, .1, L.gold); skyBox(ctx, cx, foot, s, -.24, -.76, .48, .05, L.goldLight);
      const f = .9 + .1 * Math.sin(T * 7 + k); ctx.fillStyle = L.goldLight;
      ctx.beginPath(); ctx.moveTo(cx - .17 * s, foot - .76 * s); ctx.quadraticCurveTo(cx - .1 * s, foot - (1 + .1 * f) * s, cx + Math.sin(T * 3 + k) * .04 * s, foot - (1.2 * f) * s); ctx.quadraticCurveTo(cx + .1 * s, foot - (1 + .1 * f) * s, cx + .17 * s, foot - .76 * s); ctx.fill();
      ctx.globalAlpha = .55; ctx.fillStyle = L.light; ctx.beginPath(); ctx.ellipse(cx, foot - .98 * s, .1 * s, .16 * s * f, 0, 0, TAU); ctx.fill(); ctx.globalAlpha = .14; ctx.beginPath(); ctx.arc(cx, foot - .9 * s, .55 * s, 0, TAU); ctx.fill(); ctx.globalAlpha = 1; break; }
    case "skyArch": case "skyGreatGate": { // two piers and the arch over the way (across `axis`)
      const big = o.kind === "skyGreatGate", sp = (o.span || 2) * (o.axis === "y" ? .35 : 1), H = big ? 2.6 : 1.7, pw = big ? .42 : .3;
      for (let sg = -1; sg <= 1; sg += 2) { skyBox(ctx, cx, foot, s, sg * sp - pw / 2 - .06, -.14, pw + .12, .14, L.stoneDark); ctx.fillStyle = L.cream; ctx.fillRect(cx + (sg * sp - pw / 2) * s, foot - H * s, pw * s, (H - .14) * s); ctx.fillStyle = L.stoneDark; ctx.fillRect(cx + (sg * sp + pw / 6) * s, foot - H * s, pw / 3 * s, (H - .14) * s);
        skyBox(ctx, cx, foot, s, sg * sp - pw / 2 - .04, -H, pw + .08, .08, L.gold); }
      ctx.strokeStyle = L.cream; ctx.lineWidth = Math.max(3, s * (big ? .22 : .16)); ctx.beginPath(); ctx.ellipse(cx, foot - H * s, sp * s, (big ? .7 : .45) * s, 0, Math.PI, TAU); ctx.stroke();
      ctx.strokeStyle = L.gold; ctx.lineWidth = Math.max(1.5, s * .045); ctx.beginPath(); ctx.ellipse(cx, foot - H * s, sp * s, (big ? .7 : .45) * s, 0, Math.PI, TAU); ctx.stroke();
      skyBox(ctx, cx, foot, s, -.1, -(H + (big ? .82 : .58)), .2, .2, L.gold);
      if (big) { ctx.globalAlpha = .2; ctx.fillStyle = L.light; ctx.beginPath(); ctx.ellipse(cx, foot - H * .55 * s, (sp - pw / 2) * s, H * .55 * s, 0, 0, TAU); ctx.fill(); ctx.globalAlpha = .7; for (let i = 0; i < 5; i++) { const a = (T * .4 + i / 5) * TAU; ctx.fillStyle = L.goldLight; ctx.fillRect(cx + Math.cos(a) * (sp - .5) * s - 1, foot - (H * .55 + Math.sin(a) * H * .4) * s - 1, 2.5, 2.5); } ctx.globalAlpha = 1; }
      break; }
    case "skyPoolRim": { ctx.strokeStyle = L.gold; ctx.lineWidth = Math.max(1.5, s * .05); ctx.strokeRect(o.x * s + 1, (o.y + .02) * s - 0, (o.w || 2) * s - 2, (o.h || 2) * s - 2); break; } // the pool's tiles paint the water
    case "skyCloudfall": { // cloud spilling off the rim above, down to the sea
      const drop = (o.drop || 1) * LIFT_PER_LEVEL * s, top = (o.y) * s - drop, x0 = cx - .4 * s; ctx.fillStyle = L.cloud; ctx.globalAlpha = .85; ctx.fillRect(x0, top, .8 * s, drop + .3 * s); ctx.globalAlpha = .45; ctx.fillRect(x0 + .1 * s, top + drop + .3 * s, .6 * s, .4 * s); ctx.globalAlpha = .6;
      ctx.fillStyle = "#ffffff"; for (let i = 0; i < 4; i++) { const p = ((T * .35 + i / 4) % 1); ctx.beginPath(); ctx.ellipse(x0 + (.2 + (i % 2) * .4) * s, top + p * (drop + .6 * s), .14 * s, .22 * s, 0, 0, TAU); ctx.fill(); }
      ctx.globalAlpha = .8; ctx.fillStyle = L.cloud; ctx.beginPath(); ctx.ellipse(cx, (o.y + .8) * s, .55 * s, .2 * s, 0, 0, TAU); ctx.fill(); ctx.globalAlpha = 1; break; }
    case "skyShaft": { // a shaft of light from above onto the terrace
      const a = .09 + (still ? 0 : .03 * Math.sin(T * .8 + k)); ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.fillStyle = L.light; // three nested beams, faint to bright, for the gradient a canvas gradient would allocate each frame
      for (let i = 0; i < 3; i++) { const w0 = .55 - i * .15; ctx.globalAlpha = a * (.5 + i * .25); ctx.beginPath(); ctx.moveTo(cx - (w0 - .1) * s, foot - (5 - i) * s); ctx.lineTo(cx + (w0 + .1) * s, foot - (5 - i) * s); ctx.lineTo(cx + w0 * s, foot); ctx.lineTo(cx - w0 * s, foot); ctx.fill(); }
      ctx.globalAlpha = .25; ctx.beginPath(); ctx.ellipse(cx, foot - .05 * s, .5 * s, .16 * s, 0, 0, TAU); ctx.fill(); ctx.restore(); break; }
    default: return false;
  }
  return true;
}
