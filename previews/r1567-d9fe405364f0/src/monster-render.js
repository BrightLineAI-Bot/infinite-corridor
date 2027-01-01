// High-fidelity drawing for the Dungeon Monster Pack: layered gradients, rim light, animated
// limbs and emissive details, plus every pack telegraph and ground effect. Pure canvas calls;
// no images, so it scales cleanly with the device pixel ratio.
import { drawTitheWagon, drawLevigator, drawMouldKeeper, drawClayCopy, drawLinesman, drawFinisher, drawHalfThrall, drawTollwarden, drawAssayer, drawSinterKestrel } from "./calcine-render.js?v=r1567-d9fe405364f0"; // the Calcine's Tithe-Wagon (calcine.ts) and Levigator (calcine-slip.ts)
import { drawBreaker, drawHookwing, drawDistributor, drawWallGate } from "./crown-render.js?v=r1567-d9fe405364f0";
import { drawGlazier, drawConcord, drawLigature, drawLigatureAnchor } from "./mitre-render.js?v=r1567-d9fe405364f0"; // the White Mitre's generals (phase 4a) // the Crown's Breakers, Hookwings, distributors and wall gates // the Calcine's Tithe-Wagon (calcine.ts) and Levigator (calcine-slip.ts)
import { SEED_REALM_BODIES } from "./seed-realm-render.js?v=r1567-d9fe405364f0"; // seed realms
import { ADVENTURE_BODIES, ADVENTURE_EFFECT_KINDS, drawAdventureEffect, drawSinkmawDimple, attackLimbs } from "./adventure-creature-render.js?v=r1567-d9fe405364f0"; // adventure creatures
import { ANGEL_BODIES, ANGEL_TELE, drawAngelTele, drawAngelEffect, noteAngelQuiet } from "./sky-angel-render.js?v=r1567-d9fe405364f0"; import { ANGEL_EFFECT_KINDS } from "./sky-angels.js?v=r1567-d9fe405364f0"; // the Skylands' angels
import { DUELIST_BODIES } from "./duelist-render.js?v=r1567-d9fe405364f0"; // the Gaunt (duelists.ts)
import { MONSTER_PACK, ATTACK_MODULES, isPackKind, BLOB, WORM, CRYSTAL, VOID, TURTLE, DANGER, FORCE_CUE, effectFootprint, bodyHitFootprint } from "./monster-pack.js?v=r1567-d9fe405364f0";
import { MORPH_FORM, beamAngle, morphClock, emitterAngle, emitterAt } from "./listener-morph.js?v=r1567-d9fe405364f0";
import { MIRROR_FORM, MIRROR_BUILDS, mirrorClock } from "./listener-mirror.js?v=r1567-d9fe405364f0";
import { drawWatcherBody } from "./watcher-fight-render.js?v=r1567-d9fe405364f0"; // the Watcher's arc, step 7: the Watcher, drawn as an eye

import { drawVoidWormEffect } from "./void-worms.js?v=r1567-d9fe405364f0"; // the Ink Wastes' kin: their balls and rings
import { drawAstralWorm } from "./astral-worm-render.js?v=r1567-d9fe405364f0"; // release 719: the Ink Wastes' kin
import { drawAstralMorph, drawAstralHazards, drawAstralSaddle, drawAstralInkBlobs, drawAstralBeam, drawAstralBoarding, astralBoardingRiderAlpha } from "./astral-worm-render.js?v=r1567-d9fe405364f0";

import { astralMountPresentation } from "./astral-worm-mount.js?v=r1567-d9fe405364f0";
import { drawLightningGiant, drawGiantCloud, drawGiantEffect, GIANT_EFFECT_KINDS } from "./lightning-giant-render.js?v=r1567-d9fe405364f0";
import { drawBriarStag, drawStagEffect, STAG_EFFECT_KINDS } from "./briar-stag-render.js?v=r1567-d9fe405364f0";
import { drawWildStego } from "./wild-stego-render.js?v=r1567-d9fe405364f0"; // the Wild Stegosaurus (Tim, 2026-11-12)
import { drawEarthApato, drawApatoClone, drawApatoGround, drawApatoMarks, drawApatoCoilOver } from "./apato-render.js?v=r1567-d9fe405364f0"; // the Earth Apatosaurus (Tim, 2026-11-18)
import { drawPachy, drawPachyGround } from "./pachy-render.js?v=r1567-d9fe405364f0"; // the Pachycephalosaurus (Tim, 2026-11-27)
import { drawTriceratopsBody } from "./triceratops-render.js?v=r1567-d9fe405364f0"; // the Triceratops (2026-11-18)
import { drawSpino, drawSpinoMarks } from "./spino-render.js?v=r1567-d9fe405364f0";
import { drawAshenMoth, drawMothEffect, MOTH_EFFECT_KINDS, drawMothChrysalis } from "./ashen-moth-render.js?v=r1567-d9fe405364f0";
import { drawCrimsonTyrant, drawDragonEffect, DRAGON_EFFECT_KINDS } from "./crimson-dragon-render.js?v=r1567-d9fe405364f0";
import { drawDoomChaser, drawDoomEffect, DOOM_EFFECT_KINDS } from "./doom-chaser-render.js?v=r1567-d9fe405364f0";
import { ASTRAL, astralBeamAnchors } from "./astral-worm.js?v=r1567-d9fe405364f0";

import { liftAt, LIFT_PER_LEVEL } from "./landscape.js?v=r1567-d9fe405364f0";
import { drawLemurBody } from "./lemur-render.js?v=r1567-d9fe405364f0"; // the lemurs (2026-12-16): their pack portrait and generic body
import { ACTION_MOTION } from "./action-motion.js?v=r1567-d9fe405364f0"; // the ordinary strike's length, for the core bestiary's Standard View motion

const TAU = Math.PI * 2;

// A spatially smooth flight height: rise before a cliff and descend after clearing it. Unlike lagging temporal
// easing this never sinks into higher ground, needs no saved state, and follows the same position while paused.
export function crystalFlightLift(map, width, x, y) {
  if (!map?.landscape) return 0;
  const px = x + .5, py = y + .75, tx = Math.floor(px), ty = Math.floor(py), height = Math.floor(map.tiles.length / width), reach = CRYSTAL.terrainLookahead;
  let lift = Math.max(0, liftAt(map, width, x, y));
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    const ix = tx + dx, iy = ty + dy;
    if (ix < 0 || iy < 0 || ix >= width || iy >= height) continue;
    const tile = map.tiles[iy * width + ix], d = Math.hypot(Math.max(ix - px, 0, px - ix - 1), Math.max(iy - py, 0, py - iy - 1));
    if (!tile || d >= reach) continue;
    const k = d / reach, weight = 1 - k * k * (3 - 2 * k);
    lift = Math.max(lift, ((tile.elev || 0) - (tile.slope ? .5 : 0)) * LIFT_PER_LEVEL * weight);
  }
  return lift;
}

function glow(ctx, x, y, r, color, alpha = .55) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color + Math.round(alpha * 255).toString(16).padStart(2, "0"));
  g.addColorStop(1, color + "00");
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
}
function shade(ctx, x, y, r, light, dark) {
  const g = ctx.createRadialGradient(x - r * .35, y - r * .4, r * .1, x, y, r * 1.1);
  g.addColorStop(0, light); g.addColorStop(1, dark); return g;
}
function outline(ctx, width, color = "#0b0a0dcc") { ctx.lineWidth = width; ctx.strokeStyle = color; ctx.stroke(); }
function eye(ctx, x, y, r, color) { glow(ctx, x, y, r * 3.2, color, .5); ctx.fillStyle = "#fffef4"; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, r * .55, 0, TAU); ctx.fill(); }
function shadowAt(ctx, x, y, rx, ry, alpha = .55) { ctx.fillStyle = `rgba(4,4,6,${alpha})`; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, TAU); ctx.fill(); }

// A personal skiff, only 1.12 tiles long: no ship-sized hull, inventory, sail or player-boat state.
// The rear deck goes below the unchanged player-scale body; the near gunwale finishes in front of its boots.
function drawWalkerSkiff(ctx, q, foreground = false) {
  const { k, b, u, e, flip } = q, quiet = !!e.reduceMotion, time = quiet ? 0 : q.t;
  const X = x => k + flip * x * u, Y = y => b + y * u;
  const hull = () => { ctx.beginPath(); ctx.moveTo(X(-.56), Y(-.015)); ctx.quadraticCurveTo(X(-.39), Y(.17), X(.34), Y(.15)); ctx.lineTo(X(.56), Y(-.045)); ctx.quadraticCurveTo(X(.13), Y(.025), X(-.56), Y(-.015)); ctx.closePath(); };
  ctx.save(); if (e.voidTeleport > 0 || e.pack?.phase === "teleport") ctx.globalAlpha *= .64;
  const alpha = ctx.globalAlpha;
  if (!foreground) {
    ctx.strokeStyle = "#a8e6ec66"; ctx.lineWidth = Math.max(.8, u * .012);
    for (let i = 0; i < 2; i++) { const phase = quiet ? .35 + i * .3 : (time * .35 + i * .5) % 1; ctx.globalAlpha *= .8; ctx.beginPath(); ctx.ellipse(k - flip * u * .05, Y(.11), u * (.57 + phase * .15), u * (.12 + phase * .07), 0, .08, Math.PI - .08); ctx.stroke(); }
    ctx.globalAlpha = alpha;
    ctx.beginPath(); ctx.moveTo(X(-.56), Y(-.015)); ctx.quadraticCurveTo(X(-.26), Y(-.21), X(.56), Y(-.045)); ctx.quadraticCurveTo(X(.18), Y(.095), X(-.56), Y(-.015)); ctx.closePath();
    ctx.fillStyle = "#564850"; ctx.fill(); ctx.strokeStyle = "#c3a897"; ctx.lineWidth = Math.max(.9, u * .018); ctx.stroke();
    ctx.strokeStyle = "#211c2a"; ctx.lineWidth = Math.max(.7, u * .012);
    for (const x of [-.3, .28]) { ctx.beginPath(); ctx.moveTo(X(x), Y(-.115)); ctx.lineTo(X(x + .04), Y(.035)); ctx.stroke(); }
    ctx.strokeStyle = "#8f7581"; ctx.beginPath(); ctx.moveTo(X(-.4), Y(-.035)); ctx.lineTo(X(.4), Y(-.045)); ctx.stroke();
  } else {
    hull(); const wood = ctx.createLinearGradient(k, Y(-.02), k, Y(.16)); wood.addColorStop(0, "#73606a"); wood.addColorStop(.45, "#45333f"); wood.addColorStop(1, "#211b2c"); ctx.fillStyle = wood; ctx.fill(); ctx.strokeStyle = "#1a1422"; ctx.lineWidth = Math.max(.8, u * .014); ctx.stroke();
    ctx.strokeStyle = "#bda3a6"; ctx.lineWidth = Math.max(1, u * .018); ctx.beginPath(); ctx.moveTo(X(-.55), Y(-.014)); ctx.quadraticCurveTo(X(.05), Y(.06), X(.55), Y(-.044)); ctx.stroke();
    ctx.strokeStyle = "#b48dd166"; ctx.lineWidth = Math.max(.7, u * .01); ctx.beginPath(); ctx.moveTo(X(-.4), Y(.065)); ctx.quadraticCurveTo(X(.04), Y(.13), X(.39), Y(.065)); ctx.stroke();
  }
  ctx.restore();
}

// ---------------------------------------------------------------- creatures

// Release 733 (Tim: the ghosts are expensive to draw; the ghostly look can come from a still picture, no moving shapes needed): each
// haunt is painted once per kind, pose (idle, winding up, striking), facing and drawn size into its own small canvas, at a fixed
// moment (t = 0), and every frame only that picture is stamped, bobbing gently. Its gradients, smoke and motes cost nothing after
// the first frame. `box` is the canvas in body units (width, height, and where the feet sit); the cache is bounded (`max`).
// Without a DOM canvas (tests) the haunt is painted directly.
// Pentagon limb pass (Tim, 2026-11-15): one scratch record for the attack-clock limb frame (adventure-creature-render attackLimbs).
const PENTAGON_LIMBS = { d: 0, h: 0, dq: 0 };
export const HAUNT_SPRITE = { wisp: { w: 2.2, h: 1.7, foot: 1.5 }, gorge: { w: 4.2, h: 3.2, foot: 2.45 } /* release 737: tall enough for its whole halo (radius 1.3 body units round a centre .62 above the feet), so no straight edge shows */, vast: { w: 4.6, h: 3.5, foot: 2.65 } /* the Gloomvast's mantle and corona */, shade: { w: 1.8, h: 1.6, foot: 1.35 }, shadeSize: 1.05 /* a cold light's drawn size, in tiles, whatever its body (the Gloomvast veiled is drawn the same) */, max: 48, bob: [1.6, .035] };
const hauntSprites = new Map();
export const hauntSpriteCount = () => hauntSprites.size;
function cachedHaunt(ctx, q, draw, box) {
  const canMake = typeof document !== "undefined" && typeof document.createElement === "function";
  if (!canMake) return draw(ctx, q);
  const u = Math.max(4, Math.round(q.u)), pose = q.state === "windup" ? "windup" : q.state === "attack" ? "attack" : "idle", key = `${q.e.kind}:${pose}:${q.flip}:${u}:${q.dq || 0}`;
  let sprite = hauntSprites.get(key);
  if (!sprite) {
    sprite = document.createElement("canvas"); sprite.width = Math.ceil(u * box.w); sprite.height = Math.ceil(u * box.h);
    const g = sprite.getContext("2d"); if (!g) return draw(ctx, q);
    draw(g, { ...q, u, k: sprite.width / 2, b: u * box.foot, t: 0, state: pose });
    hauntSprites.set(key, sprite); if (hauntSprites.size > HAUNT_SPRITE.max) hauntSprites.delete(hauntSprites.keys().next().value);
  }
  const scale = q.u / u, bob = Math.sin(q.t * HAUNT_SPRITE.bob[0]) * q.u * HAUNT_SPRITE.bob[1];
  ctx.drawImage(sprite, q.k - sprite.width * scale / 2, q.b - u * box.foot * scale + bob, sprite.width * scale, sprite.height * scale);
}
// The Mountain Turtle's shell, left where it fell (turtle-shell.ts): the Turtle's own ziggurat drawn tucked (legs and head
// drawn in), lifeless and a shade darker, painted once into a small canvas per tile size and stamped each frame. Its tomb door
// is the gateway. (x, y) is the middle of the footprint's front row; s the tile size.
const shellSprites = new Map();
export const shellSpriteCount = () => shellSprites.size;
export function drawTurtleShell(ctx, x, y, s, spec) {
  const u = Math.max(8, Math.round(s * spec.scale)), q = { k: 0, b: 0, u, s, t: 0, p: MONSTER_PACK.mountainTurtle.palette, flip: 1, e: { kind: "mountainTurtle", tucked: true }, state: "idle" };
  const k = (x + .5) * s, b = (y + spec.foot) * s, canMake = typeof document !== "undefined" && typeof document.createElement === "function";
  if (!canMake) { BODY.mountainTurtle(ctx, { ...q, k, b }); return; }
  let sprite = shellSprites.get(u);
  if (!sprite) {
    sprite = document.createElement("canvas"); sprite.width = Math.ceil(u * spec.w); sprite.height = Math.ceil(u * spec.h);
    const g = sprite.getContext("2d"); if (!g) { BODY.mountainTurtle(ctx, { ...q, k, b }); return; }
    BODY.mountainTurtle(g, { ...q, k: sprite.width / 2, b: sprite.height - u * .06 });
    g.globalCompositeOperation = "source-atop"; g.fillStyle = spec.dim; g.fillRect(0, 0, sprite.width, sprite.height); // no life in it
    shellSprites.set(u, sprite); if (shellSprites.size > spec.max) shellSprites.delete(shellSprites.keys().next().value);
  }
  const scale = s * spec.scale / u; ctx.drawImage(sprite, k - sprite.width * scale / 2, b - (sprite.height - u * .06) * scale, sprite.width * scale, sprite.height * scale);
}
// Release 731: the haunts (haunts.ts). A Gloomwisp: a floating orb of dark gas, wreathed in drifting blue-lit smoke (release 737; violet before), with two bright
// slanted eyes and a wide jagged grin; it swells and brightens as it winds up a puff.
function drawGloomwisp(ctx, q) {
  const { k, b, u, t, flip } = q, [dark, deep, glow, eye] = q.p, wind = Math.max(q.d ?? (q.state === "windup" ? 1 : 0), q.h || 0), bob = Math.sin(t * 2.4) * u * .05, cx = k, cy = b - u * .62 + bob, r = u * (.33 + wind * .04);
  ctx.save();
  ctx.fillStyle = "#00000040"; ctx.beginPath(); ctx.ellipse(k, b - u * .02, u * .26, u * .07, 0, 0, Math.PI * 2); ctx.fill();
  for (let i = 0; i < 12; i++) { const a = t * .9 + i * Math.PI * 2 / 12, rr = r * (1.15 + .22 * Math.sin(t * 3 + i * 1.7)), x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr * .85, z = r * (.55 + .14 * Math.sin(t * 2.2 + i));
    const g = ctx.createRadialGradient(x, y, 0, x, y, z); g.addColorStop(0, glow + (wind ? "cc" : "88")); g.addColorStop(1, glow + "00"); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, z, 0, Math.PI * 2); ctx.fill(); }
  const body = ctx.createRadialGradient(cx - r * .3, cy - r * .35, r * .1, cx, cy, r); body.addColorStop(0, dark); body.addColorStop(1, deep); ctx.fillStyle = body; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#ffffff18"; ctx.beginPath(); ctx.ellipse(cx - r * .35, cy - r * .45, r * .3, r * .16, -.5, 0, Math.PI * 2); ctx.fill();
  const ex = (side) => cx + side * r * .36 + flip * r * .05, ey = cy - r * .16;
  for (const side of [-1, 1]) { ctx.fillStyle = eye; ctx.beginPath(); ctx.moveTo(ex(side) - r * .2, ey - side * flip * r * .02 - r * .1); ctx.lineTo(ex(side) + r * .2, ey + side * flip * r * .02 - r * .14); ctx.lineTo(ex(side) + r * .12, ey + r * .1); ctx.lineTo(ex(side) - r * .14, ey + r * .08); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#06101e"; ctx.beginPath(); ctx.arc(ex(side) + flip * r * .03, ey - r * .01, r * .055, 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = "#070c1a"; ctx.beginPath(); ctx.moveTo(cx - r * .6, cy + r * .14); ctx.quadraticCurveTo(cx, cy + r * (.72 + wind * .15), cx + r * .6, cy + r * .14); ctx.quadraticCurveTo(cx, cy + r * .4, cx - r * .6, cy + r * .14); ctx.fill(); // the grin
  ctx.fillStyle = "#ecf4ff"; for (let i = 0; i < 7; i++) { const tx = cx - r * .46 + i * r * .153, ty = cy + r * (.2 + .16 * Math.sin((i / 6) * Math.PI)); ctx.beginPath(); ctx.moveTo(tx - r * .05, ty); ctx.lineTo(tx + r * .05, ty); ctx.lineTo(tx, ty + r * .1); ctx.fill(); }
  ctx.restore();
}
// The Gloomgorge (release 731; drawn again at Tim's word: "not of this world... coming into our existence... isn't fully here...
// features... more subtle... well merged"): a body that is only half here. Its outline breathes and wavers, its back rises into
// soft spines that are part of the same skin, and below the waist it thins into smoke. A faint rim of light runs round it, a
// second outline drifts out of step with the first, gas currents turn slowly inside it and motes rise off it. The eyes are two
// slits of light with a haze round them, the mouth a dark gash across its front, the teeth pale and few, the arms and legs
// tapering out of the body into long hooked claws that fade at their roots.
function drawGloomgorge(ctx, q) {
  const { k, b, u, t, flip } = q, [dark, deep, glow, eye] = q.p, wind = q.state === "windup" ? 1 : 0, act = q.state === "attack" ? 1 : 0;
  const bob = Math.sin(t * 1.6) * u * .035, cx = k, cy = b - u * .62 + bob, W = u * .68, H = u * .52, TAU = Math.PI * 2; // fat
  const rgba = (hex, a) => { const n = parseInt(hex.slice(1, 7), 16); return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${Math.max(0, Math.min(1, a)).toFixed(3)})`; };
  const spikes = [1.18, 1.34, 1.5, 1.66, 1.82].map((f) => f * Math.PI);
  // the outline: an ellipse that breathes and wavers, spines rising off its back, a ragged fringe of smoke below
  const outline = (ox, oy, sc, phase) => { ctx.beginPath(); for (let i = 0; i <= 72; i++) { const a = i / 72 * TAU; let r = 1 + .035 * Math.sin(3 * a + t * 1.9 + phase) + .02 * Math.sin(7 * a - t * 2.7 + phase);
      for (const s0 of spikes) { const d = Math.abs(a - s0); if (d < .13) r += .34 * Math.pow(1 - d / .13, 1.8) * (1 + .1 * Math.sin(t * 2 + s0 * 3)); }
      const below = Math.max(0, Math.sin(a)); r += below * below * (.28 + .16 * Math.sin(9 * a + t * 3.2 + phase));
      const x = cx + ox + Math.cos(a) * W * sc * r, y = cy + oy + Math.sin(a) * H * sc * r * (a > Math.PI ? 1.08 : 1); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.closePath(); };
  const fade = (top, a0) => { const g = ctx.createLinearGradient(0, cy - H * 1.4, 0, cy + H * 1.6); g.addColorStop(0, rgba(top, a0)); g.addColorStop(.55, rgba(top, a0 * .9)); g.addColorStop(.8, rgba(top, a0 * .35)); g.addColorStop(1, rgba(top, 0)); return g; };
  ctx.save(); ctx.globalAlpha *= .86 + .14 * Math.sin(t * 2.3) * Math.sin(t * .7 + 1); // it flickers, never quite settled in this world
  // its presence: a haze of light round it, and a faint shadow that does not quite touch it
  { const g = ctx.createRadialGradient(cx, cy, W * .2, cx, cy, W * 1.9); g.addColorStop(0, rgba(glow, .2 + wind * .12)); g.addColorStop(1, rgba(glow, 0)); ctx.fillStyle = g; ctx.fillRect(cx - W * 2, cy - W * 2, W * 4, W * 4); }
  ctx.fillStyle = "rgba(0,0,0,.22)"; ctx.beginPath(); ctx.ellipse(k, b, u * .55, u * .12, 0, 0, TAU); ctx.fill();
  // the second outline, out of step with the first
  outline(Math.sin(t * .9) * u * .05, Math.cos(t * 1.3) * u * .03, 1.1, 2.1); ctx.fillStyle = fade(glow, .06); ctx.fill(); outline(-Math.sin(t * .7) * u * .04, Math.sin(t * 1.1) * u * .03, 1.2, 4.2); ctx.fillStyle = fade(glow, .04); ctx.fill();
  // limbs, behind the body: tapering out of it, fading at the root, ending in long hooked claws
  const limb = (x0, y0, x1, y1, w0, side, reach) => { const nx = -(y1 - y0), ny = x1 - x0, L = Math.hypot(nx, ny) || 1, px = nx / L, py = ny / L;
    const g = ctx.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, rgba(deep, 0)); g.addColorStop(.35, rgba(deep, .85)); g.addColorStop(1, rgba(dark, .95)); ctx.fillStyle = g;
    const mx = (x0 + x1) / 2, my2 = (y0 + y1) / 2 + Math.hypot(x1 - x0, y1 - y0) * .18; // a slack elbow, hanging
    ctx.beginPath(); ctx.moveTo(x0 + px * w0, y0 + py * w0); ctx.quadraticCurveTo(mx + px * w0 * .9, my2 + py * w0 * .9, x1 + px * w0 * .35, y1 + py * w0 * .35); ctx.lineTo(x1 - px * w0 * .35, y1 - py * w0 * .35); ctx.quadraticCurveTo(mx - px * w0 * .9, my2 - py * w0 * .9, x0 - px * w0, y0 - py * w0); ctx.closePath(); ctx.fill();
    const L1 = Math.hypot(x1 - x0, y1 - y0) || 1, dx = (x1 - x0) / L1, dy = (y1 - y0) / L1;
    // claws: three short hooked talons, thick at the root and dark there, curving to a hard pale point
    for (let i = -1; i <= 1; i++) { const spread = i * .42, cdx = dx * Math.cos(spread) - dy * Math.sin(spread), cdy = dx * Math.sin(spread) + dy * Math.cos(spread), len = reach * (i ? .78 : 1);
      const bx = x1 + px * w0 * .42 * i, by = y1 + py * w0 * .42 * i, bw = w0 * .34, nx2 = -cdy, ny2 = cdx, hook = side * (dx >= 0 ? 1 : -1);
      const tx = bx + cdx * len + nx2 * len * .35 * hook, ty = by + cdy * len + ny2 * len * .35 * hook + len * .2; // the point turns down and in
      const g = ctx.createLinearGradient(bx, by, tx, ty); g.addColorStop(0, rgba(deep, .95)); g.addColorStop(.45, rgba("#b6cdf2", .95)); g.addColorStop(1, rgba("#f6faff", 1)); ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(bx + nx2 * bw, by + ny2 * bw); ctx.quadraticCurveTo(bx + cdx * len * .7 + nx2 * bw * .9, by + cdy * len * .7 + ny2 * bw * .9, tx, ty); ctx.quadraticCurveTo(bx + cdx * len * .45 - nx2 * bw * .2, by + cdy * len * .45 - ny2 * bw * .2, bx - nx2 * bw, by - ny2 * bw); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = rgba("#ffffff", .35); ctx.lineWidth = Math.max(.6, u * .008); ctx.beginPath(); ctx.moveTo(bx + cdx * len * .3 + nx2 * bw * .5, by + cdy * len * .3 + ny2 * bw * .5); ctx.quadraticCurveTo(bx + cdx * len * .7 + nx2 * bw * .6, by + cdy * len * .7 + ny2 * bw * .6, tx, ty); ctx.stroke(); } };
  for (const side of [-1, 1]) { const lx = cx + side * W * .45; limb(lx, cy + H * .95, lx + side * u * .1, b - u * .08, u * .085, side, u * .09); } // legs, coming out of the smoke
  const swing = act || wind ? -.6 * (q.d ?? wind) + .9 * (q.h ?? act) : Math.sin(t * 1.7) * .15; // Pentagon limb pass: drawn back and held, then the rake
  for (const side of [-1, 1]) { const lead = side === flip, sx = cx + side * W * .92, sy = cy - H * .02, ax = sx + side * u * (.42 + (lead ? swing * .12 : 0)), ay = sy + u * (.16 - (lead ? swing * .3 : 0)); limb(sx, sy, ax, ay, u * .095, side, u * .11); } // arms
  // the body: dark at its heart, a rim of light where it meets this world, thinning to smoke below the waist
  outline(0, 0, 1, 0); ctx.fillStyle = fade(deep, .92); ctx.fill();
  ctx.save(); outline(0, 0, 1, 0); ctx.clip();
  { const g = ctx.createRadialGradient(cx - W * .25, cy - H * .35, W * .05, cx, cy, W * 1.15); g.addColorStop(0, rgba(dark, .9)); g.addColorStop(.6, rgba(deep, .2)); g.addColorStop(.86, rgba(glow, .08)); g.addColorStop(1, rgba(glow, .45)); ctx.fillStyle = g; ctx.fillRect(cx - W * 1.6, cy - H * 2, W * 3.2, H * 4); } // the rim light
  for (let i = 0; i < 5; i++) { const a = t * .3 + i * 1.3, x = cx + Math.cos(a) * W * .45, y = cy + H * .1 + Math.sin(a * 1.3) * H * .35, z = W * (.35 + .1 * Math.sin(t + i)); // slow swells of gas inside it
    const g = ctx.createRadialGradient(x, y, 0, x, y, z); g.addColorStop(0, rgba(glow, .1)); g.addColorStop(1, rgba(glow, 0)); ctx.fillStyle = g; ctx.fillRect(x - z, y - z, z * 2, z * 2); }
  { const g = ctx.createLinearGradient(0, cy + H * .2, 0, cy + H * 1.6); g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(1, rgba(glow, .18)); ctx.fillStyle = g; ctx.fillRect(cx - W * 1.6, cy + H * .2, W * 3.2, H * 1.5); } // the smoke catches a little light
  // the face, set into the dark rather than on it
  // a brow of deeper dark over the eyes, so they glare out of a hollow
  { const g = ctx.createLinearGradient(0, cy - H * .62, 0, cy - H * .12); g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(.6, "rgba(2,5,14,.45)"); g.addColorStop(1, "rgba(0,0,0,0)"); ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(cx, cy - H * .32, W * .72, H * .3, 0, 0, TAU); ctx.fill(); }
  const ey = cy - H * .34, lit = .85 + .15 * Math.sin(t * 5.3) * Math.sin(t * 1.3);
  for (const side of [-1, 1]) { const ex = cx + side * W * .3 + flip * W * .05;
    const halo = ctx.createRadialGradient(ex, ey, 0, ex, ey, W * .3); halo.addColorStop(0, rgba(eye, .45 * lit + wind * .2)); halo.addColorStop(1, rgba(eye, 0)); ctx.fillStyle = halo; ctx.fillRect(ex - W * .32, ey - W * .32, W * .64, W * .64);
    const ox = ex + side * W * .22, ix = ex - side * W * .17; ctx.fillStyle = rgba(eye, .95 * lit); ctx.beginPath(); ctx.moveTo(ox, ey - H * .17); ctx.lineTo(ix, ey + H * .02); ctx.quadraticCurveTo(ex - side * W * .02, ey + H * .15, ox, ey - H * .03); ctx.closePath(); ctx.fill(); // slanted down to the middle: it means you harm
    ctx.fillStyle = "rgba(6,16,40,.85)"; ctx.beginPath(); ctx.ellipse(ex + flip * W * .02 + side * W * .02, ey - H * .03, W * .02, H * .065, 0, 0, TAU); ctx.fill(); }
  // the grin: wide, curling up toward the cheeks, deep when it opens, lit from somewhere far down the throat
  const open = act ? .75 : wind ? .55 : .2 + .05 * Math.sin(t * 2.1), my = cy + H * .12, mw = W * .86, mh = H * (.16 + open * .45), lift = H * .2;
  const gash = () => { ctx.beginPath(); ctx.moveTo(cx - mw, my - lift); ctx.bezierCurveTo(cx - mw * .55, my + mh * .05, cx + mw * .55, my + mh * .05, cx + mw, my - lift); ctx.bezierCurveTo(cx + mw * .55, my + mh * 1.35, cx - mw * .55, my + mh * 1.35, cx - mw, my - lift); ctx.closePath(); };
  gash(); { const g = ctx.createRadialGradient(cx, my + mh * .7, 0, cx, my + mh * .55, mw * .9); g.addColorStop(0, rgba(glow, .45 + open * .3)); g.addColorStop(.4, "rgba(4,9,24,.97)"); g.addColorStop(1, "rgba(1,3,9,.98)"); ctx.fillStyle = g; ctx.fill(); }
  const upper = (f) => my - lift + (1 - Math.pow(2 * f - 1, 2)) * (lift + mh * .05) * .98, lower = (f) => my - lift + (1 - Math.pow(2 * f - 1, 2)) * (lift + mh * 1.02);
  ctx.save(); gash(); ctx.clip();
  for (let i = 0; i < 13; i++) { const f = (i + .5) / 13, tx = cx - mw + f * mw * 2, ty = upper(f), mid = 1 - Math.abs(f - .5) * 1.4, tw = W * .045 * mid, th = H * (.09 + .1 * mid) * (i % 2 ? .75 : 1); // jagged teeth from above
    const g = ctx.createLinearGradient(tx, ty, tx, ty + th); g.addColorStop(0, "rgba(188,204,232,.9)"); g.addColorStop(1, "rgba(244,249,255,.95)"); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(tx - tw, ty - 2); ctx.lineTo(tx + tw, ty - 2); ctx.lineTo(tx + tw * .15, ty + th); ctx.closePath(); ctx.fill(); }
  for (let i = 0; i < 10; i++) { const f = (i + .5) / 10 * .84 + .08, tx = cx - mw + f * mw * 2, ty = lower(f), mid = 1 - Math.abs(f - .5) * 1.4, tw = W * .04 * mid, th = H * (.08 + .08 * mid) * (i % 2 ? .8 : 1); // and from below
    const g = ctx.createLinearGradient(tx, ty, tx, ty - th); g.addColorStop(0, "rgba(178,196,228,.85)"); g.addColorStop(1, "rgba(244,249,255,.95)"); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(tx - tw, ty + 2); ctx.lineTo(tx + tw, ty + 2); ctx.lineTo(tx - tw * .15, ty - th); ctx.closePath(); ctx.fill(); }
  ctx.restore();
  ctx.strokeStyle = rgba(glow, .22); ctx.lineWidth = Math.max(1, u * .012); gash(); ctx.stroke(); // its lips catch the rim light
  ctx.restore(); // the body's clip
  ctx.strokeStyle = rgba(glow, .16); ctx.lineWidth = Math.max(1, u * .012); outline(0, 0, 1, 0); ctx.stroke(); // the edge where it is not quite here
  for (let i = 0; i < 10; i++) { const life = (t * .35 + i / 10) % 1, x = cx + Math.sin(i * 7.3 + t * .8) * W * .9, y = cy - H * .2 - life * u * .9; ctx.fillStyle = rgba(glow, .5 * (1 - life) * Math.min(1, life * 4)); ctx.beginPath(); ctx.arc(x, y, u * (.012 + .012 * (1 - life)), 0, TAU); ctx.fill(); } // motes rising off it
  ctx.restore();
}

// ---- The Pentagon roofs' dwellers (roof-dwellers.ts) ---------------------------------------------------------------------
// Each is painted once per kind, pose (idle, winding up, striking; the Colossus's windup by its attack), facing, drawn size, wake
// stage (0–3 while it wakes, 4 awake), wing beat (the Rooks: two) and whether it is aloft, into a small canvas, and stamped every
// frame with a gentle bob (cachedRoof, as cachedHaunt does; bounded by `max`). `box`: the canvas in body units (w, h, feet at `foot`).
// While a dweller wakes its picture changes in four steps: the Gargoyle cracks out of stone, the Demon rises from its crouch with
// its fire catching, the Rooks unfold and lift, the Colossus's eyes and lamp come on. Without a DOM canvas (tests) each is painted
// directly.
export const ROOF_SPRITE = { gargoyle: { w: 2.1, h: 1.9, foot: 1.6 }, demon: { w: 2.2, h: 2.4, foot: 2.05 }, rook: { w: 2.2, h: 2.1, foot: 1.75 }, colossus: { w: 2.3, h: 2.1, foot: 1.85 }, max: 64, bob: [1.4, .02], flap: 7 };
const roofSprites = new Map();
export const roofSpriteCount = () => roofSprites.size;
export function roofWakeStage(e) { const T = Number(e?.roofWakeTotal) || 0, w = Number(e?.roofWake) || 0; return T > 0 && w > 0 ? Math.max(0, Math.min(3, Math.floor((1 - w / T) * 4))) : 4; }
function cachedRoof(ctx, q, draw, box) {
  const e = q.e, wake = roofWakeStage(e), flying = e.kind === "slateRook" && wake >= 2, frame = flying ? Math.floor(q.t * ROOF_SPRITE.flap) % 2 : 0, aloft = !!e.aloft;
  const pose = q.state === "windup" ? `windup:${e.pack?.attack || ""}` : q.state === "attack" ? `attack:${e.pack?.attack || ""}` : "idle";
  const canMake = typeof document !== "undefined" && typeof document.createElement === "function", r = { ...q, wake, frame, aloft, pose };
  if (!canMake) return draw(ctx, r);
  const u = Math.max(4, Math.round(q.u)), key = `${e.kind}:${pose}:${q.flip}:${u}:${wake}:${frame}:${aloft ? 1 : 0}`;
  let sprite = roofSprites.get(key);
  if (!sprite) {
    sprite = document.createElement("canvas"); sprite.width = Math.ceil(u * box.w); sprite.height = Math.ceil(u * box.h);
    const g = sprite.getContext("2d"); if (!g) return draw(ctx, r);
    draw(g, { ...r, u, k: sprite.width / 2, b: u * box.foot, t: 0 });
    roofSprites.set(key, sprite); if (roofSprites.size > ROOF_SPRITE.max) roofSprites.delete(roofSprites.keys().next().value);
  }
  const scale = q.u / u, bob = wake >= 4 ? Math.sin(q.t * ROOF_SPRITE.bob[0]) * q.u * ROOF_SPRITE.bob[1] : 0;
  ctx.drawImage(sprite, q.k - sprite.width * scale / 2, q.b - u * box.foot * scale + bob, sprite.width * scale, sprite.height * scale);
}
const mixHex = (a, b, k) => { const p = parseInt(a.slice(1, 7), 16), q = parseInt(b.slice(1, 7), 16), m = (s) => Math.round(((p >> s) & 255) * (1 - k) + ((q >> s) & 255) * k); return `rgb(${m(16)},${m(8)},${m(0)})`; };
function poly(ctx, pts) { ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); }
function cracks(ctx, lines, color, w) { ctx.strokeStyle = color; ctx.lineWidth = w; ctx.lineCap = "round"; for (const l of lines) { ctx.beginPath(); l.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke(); } }
// The Eave Gargoyle: a crouched, horned thing of weathered stone, a beaked and fanged muzzle, bat wings folded like a cloak behind its
// shoulders, a long tail curled round its feet. Winding up it flares its wings and rears; striking, one clawed arm rakes forward.
function drawRoofGargoyle(ctx, q) {
  const { k, b, u, flip, wake, pose } = q, [stoneLive, deep, ember, pale] = q.p, alive = wake >= 4, stoneK = alive ? 0 : 1 - wake / 4;
  const stone = mixHex(stoneLive, "#9a978f", stoneK), dark = mixHex(deep, "#55524c", stoneK), f = flip, wind = pose.startsWith("windup"), act = pose.startsWith("attack");
  const X = (x) => k + f * x * u, Y = (y) => b - y * u;
  ctx.save();
  shadowAt(ctx, k, b, u * .42, u * .1, .4);
  // wings, behind
  const spread = wind ? 1.35 : act ? 1.15 : 1, lift = wind ? .12 : 0;
  for (const side of [-1, 1]) { const sx = side * .14, tip = [side * .5 * spread, 1.28 + lift], rim = [side * .38 * spread, .5];
    ctx.fillStyle = dark; poly(ctx, [[X(sx), Y(.86)], [X(tip[0]), Y(tip[1])], [X(tip[0] * .92), Y(.98)], [X(tip[0] * .78 + side * .02), Y(.86)], [X(tip[0] * .64), Y(.74)], [X(rim[0]), Y(rim[1])], [X(sx * .5), Y(.6)]]); ctx.fill();
    ctx.strokeStyle = stone; ctx.lineWidth = Math.max(1, u * .025); ctx.beginPath(); ctx.moveTo(X(sx), Y(.86)); ctx.lineTo(X(tip[0]), Y(tip[1])); ctx.moveTo(X(sx), Y(.84)); ctx.lineTo(X(tip[0] * .78), Y(.86)); ctx.moveTo(X(sx), Y(.8)); ctx.lineTo(X(rim[0]), Y(rim[1])); ctx.stroke(); }
  // tail, curled round the feet
  ctx.strokeStyle = dark; ctx.lineWidth = u * .07; ctx.beginPath(); ctx.moveTo(X(-.18), Y(.28)); ctx.quadraticCurveTo(X(-.5), Y(.05), X(-.12), Y(.02)); ctx.quadraticCurveTo(X(.18), Y(.0), X(.26), Y(.08)); ctx.stroke();
  ctx.fillStyle = dark; poly(ctx, [[X(.26), Y(.08)], [X(.36), Y(.16)], [X(.34), Y(.02)]]); ctx.fill();
  // haunches and feet
  const body = ctx.createLinearGradient(0, Y(1), 0, Y(0)); body.addColorStop(0, stone); body.addColorStop(1, dark);
  ctx.fillStyle = body; for (const side of [-1, 1]) { ctx.beginPath(); ctx.ellipse(X(side * .17), Y(.22), u * .16, u * .19, side * f * .3, 0, TAU); ctx.fill(); }
  ctx.fillStyle = dark; for (const side of [-1, 1]) for (let i = 0; i < 3; i++) { const fx = side * .17 + (i - 1) * .06; poly(ctx, [[X(fx - .025), Y(.04)], [X(fx + .025), Y(.04)], [X(fx + .01), Y(-.01)]]); ctx.fill(); }
  // the hunched torso
  ctx.fillStyle = body; ctx.beginPath(); ctx.ellipse(X(.03), Y(.56 + lift * .5), u * .27, u * .3, -f * .25, 0, TAU); ctx.fill();
  ctx.fillStyle = mixHex(stone, "#ffffff", .12); ctx.beginPath(); ctx.ellipse(X(.1), Y(.52 + lift * .5), u * .12, u * .17, -f * .2, 0, TAU); ctx.fill(); // the chest, a lighter worn stone
  // arms: one at rest on the perch, the near one raking when it strikes
  const hand = act ? [.52, .5] : wind ? [.3, .72] : [.3, .12];
  ctx.strokeStyle = dark; ctx.lineWidth = u * .085; ctx.beginPath(); ctx.moveTo(X(.1), Y(.68)); ctx.quadraticCurveTo(X(.34), Y(.55), X(hand[0]), Y(hand[1])); ctx.stroke();
  ctx.strokeStyle = stone; ctx.lineWidth = u * .07; ctx.beginPath(); ctx.moveTo(X(-.12), Y(.66)); ctx.quadraticCurveTo(X(-.02), Y(.36), X(.06), Y(.12)); ctx.stroke();
  ctx.fillStyle = pale; for (const [hx, hy] of [hand, [.06, .12]]) for (let i = -1; i <= 1; i++) { const a = (act && hx === hand[0] ? -.2 : 1.35) + i * .35; poly(ctx, [[X(hx), Y(hy)], [X(hx + Math.cos(a) * .12 - .01), Y(hy - Math.sin(a) * .12)], [X(hx + .02), Y(hy + .02)]]); ctx.fill(); }
  // the head: brow, horns swept back, a jutting muzzle with fangs
  const hx = .17, hy = .94 + lift;
  ctx.fillStyle = body; ctx.beginPath(); ctx.ellipse(X(hx), Y(hy), u * .14, u * .13, 0, 0, TAU); ctx.fill();
  poly(ctx, [[X(hx + .06), Y(hy + .06)], [X(hx + .29), Y(hy - .02)], [X(hx + .27), Y(hy - .1)], [X(hx + .05), Y(hy - .1)]]); ctx.fill(); // muzzle
  ctx.fillStyle = pale; for (const tx of [.12, .2]) { poly(ctx, [[X(hx + tx), Y(hy - .09)], [X(hx + tx + .03), Y(hy - .09)], [X(hx + tx + .015), Y(hy - .16)]]); ctx.fill(); }
  ctx.fillStyle = dark; for (const side of [-1, 1]) { poly(ctx, [[X(hx - .02 + side * .05), Y(hy + .1)], [X(hx - .2 + side * .02), Y(hy + .3)], [X(hx - .1 + side * .03), Y(hy + .08)]]); ctx.fill(); } // horns
  ctx.strokeStyle = dark; ctx.lineWidth = Math.max(1, u * .02); ctx.beginPath(); ctx.moveTo(X(hx - .04), Y(hy + .07)); ctx.lineTo(X(hx + .12), Y(hy + .04)); ctx.stroke(); // the brow
  // eyes: dark while it is stone; then embers
  if (wake >= 1) { ctx.fillStyle = ember; ctx.globalAlpha = Math.min(1, .35 + wake * .2); for (const ex of [.1, .19]) { ctx.beginPath(); ctx.arc(X(hx + ex), Y(hy + .01), u * .022, 0, TAU); ctx.fill(); } ctx.globalAlpha = 1; }
  else { ctx.fillStyle = "#3c3a36"; for (const ex of [.1, .19]) { ctx.beginPath(); ctx.arc(X(hx + ex), Y(hy + .01), u * .018, 0, TAU); ctx.fill(); } }
  // the stone breaking: cracks lit from within, then flakes falling away
  if (!alive) {
    const lines = [[[.02, .8], [.08, .62], [.0, .5], [.06, .36]], [[-.2, .3], [-.12, .2], [-.18, .1]], [[.18, 1.02], [.22, .9]], [[-.3, 1.0], [-.22, .86], [-.28, .72]]].slice(0, 1 + wake);
    cracks(ctx, lines.map((l) => l.map(([x, y]) => [X(x), Y(y)])), wake >= 1 ? ember : "#5d5a54", Math.max(1, u * .02));
    if (wake >= 2) { ctx.fillStyle = "#a9a59c"; for (const [x, y, z] of [[.34, .36, .05], [-.36, .5, .04], [.22, .16, .035], [-.1, .04, .03], [.42, .72, .03]]) { poly(ctx, [[X(x - z), Y(y)], [X(x + z), Y(y + z * .6)], [X(x + z * .4), Y(y - z)]]); ctx.fill(); } }
  } else cracks(ctx, [[[.02, .8], [.08, .62], [.0, .5]].map(([x, y]) => [X(x), Y(y)])], "#00000040", Math.max(1, u * .015)); // healed seams
  ctx.restore();
}
// The Ridge Demon: tall on goat's legs and hooves, broad-shouldered, a hide the red-black of cooling slag cracked through with a
// slow fire, two long horns sweeping up and back, a spade-tipped tail, one hand always holding a little flame. Winding up the
// cleave both arms go high; striking they come down in front. Waking it rises from a crouch and its fire catches.
function drawRidgeDemon(ctx, q) {
  const { k, b, u, flip: f, wake, pose } = q, [hide, deep, fire, glowc] = q.p, rise = wake >= 4 ? 1 : .72 + wake * .07, lit = wake >= 4 ? 1 : wake / 4;
  const wind = pose.startsWith("windup"), act = pose.startsWith("attack"), cleave = pose.endsWith("demonCleave"), X = (x) => k + f * x * u, Y = (y) => b - y * u * rise;
  ctx.save(); shadowAt(ctx, k, b, u * .38, u * .09, .45);
  // tail
  ctx.strokeStyle = deep; ctx.lineWidth = u * .045; ctx.beginPath(); ctx.moveTo(X(-.12), Y(.72)); ctx.quadraticCurveTo(X(-.55), Y(.55), X(-.48), Y(.2)); ctx.stroke();
  ctx.fillStyle = deep; poly(ctx, [[X(-.48), Y(.24)], [X(-.56), Y(.12)], [X(-.48), Y(.04)], [X(-.4), Y(.12)]]); ctx.fill();
  // legs: thigh forward, shin back, a cloven hoof
  for (const side of [-1, 1]) { const o = side * .13; ctx.strokeStyle = side > 0 ? hide : deep; ctx.lineWidth = u * .11; ctx.lineJoin = "round"; ctx.beginPath(); ctx.moveTo(X(o), Y(.78)); ctx.lineTo(X(o + .1), Y(.45)); ctx.lineTo(X(o - .04), Y(.16)); ctx.lineTo(X(o + .02), Y(.03)); ctx.stroke();
    ctx.fillStyle = "#120504"; poly(ctx, [[X(o - .05), Y(.06)], [X(o + .08), Y(.06)], [X(o + .09), Y(0)], [X(o - .06), Y(0)]]); ctx.fill(); }
  // the torso: a broad chest over a narrow waist
  const g = ctx.createLinearGradient(0, Y(1.35), 0, Y(.7)); g.addColorStop(0, hide); g.addColorStop(1, deep); ctx.fillStyle = g;
  poly(ctx, [[X(-.3), Y(1.3)], [X(.32), Y(1.3)], [X(.18), Y(.78)], [X(-.16), Y(.78)]]); ctx.fill();
  ctx.fillStyle = deep; ctx.beginPath(); ctx.ellipse(X(.01), Y(.8), u * .19, u * .08, 0, 0, TAU); ctx.fill(); // the hips
  // the fire in its cracks
  cracks(ctx, [[[-.12, 1.22], [-.04, 1.08], [-.1, .94], [-.02, .84]], [[.16, 1.2], [.1, 1.06], [.18, .96]], [[-.24, 1.26], [-.2, 1.14]]].map((l) => l.map(([x, y]) => [X(x), Y(y)])), mixHex(deep, fire, lit), Math.max(1, u * .022));
  // arms: overhead for the cleave's windup, down in front when it lands; otherwise the near hand holds its flame
  const up = wind && cleave, down = act && cleave, hand = up ? [[.18, 1.78], [-.1, 1.75]] : down ? [[.55, .72], [.38, .66]] : [[.42, .92], [-.36, .9]];
  [[.3, 1.24], [-.28, 1.24]].forEach(([sx, sy], i) => { ctx.strokeStyle = i ? deep : hide; ctx.lineWidth = u * .1; ctx.beginPath(); ctx.moveTo(X(sx), Y(sy)); ctx.quadraticCurveTo(X((sx + hand[i][0]) / 2 + (up ? 0 : .08)), Y((sy + hand[i][1]) / 2 + (up ? .1 : -.06)), X(hand[i][0]), Y(hand[i][1])); ctx.stroke();
    ctx.fillStyle = "#e9d2b0"; for (let j = -1; j <= 1; j++) { poly(ctx, [[X(hand[i][0] + j * .03), Y(hand[i][1])], [X(hand[i][0] + j * .04 + .03), Y(hand[i][1] - (up ? -.1 : .1))], [X(hand[i][0] + j * .03 + .02), Y(hand[i][1] + .01)]]); ctx.fill(); } });
  if (lit > 0 && !up && !down) { const [fx, fy] = hand[0]; for (const [r, a, c] of [[.12, .35, fire], [.075, .7, glowc], [.035, .95, "#ffffff"]]) { ctx.globalAlpha = a * lit; ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(X(fx - r), Y(fy + .02)); ctx.quadraticCurveTo(X(fx), Y(fy + r * 3.2), X(fx + r), Y(fy + .02)); ctx.quadraticCurveTo(X(fx), Y(fy - r * .8), X(fx - r), Y(fy + .02)); ctx.fill(); } ctx.globalAlpha = 1; } // its flame
  if (pose.endsWith("firefall") && wind) { ctx.globalAlpha = .6; ctx.fillStyle = fire; ctx.beginPath(); ctx.arc(X(0), Y(1.72), u * .12, 0, TAU); ctx.fill(); ctx.globalAlpha = 1; } // the firefall gathers over its head
  // the head: long-faced, a heavy brow, eyes of fire, two horns sweeping up and back
  const hx = .04, hy = 1.42; ctx.fillStyle = hide; ctx.beginPath(); ctx.ellipse(X(hx), Y(hy), u * .11, u * .13, 0, 0, TAU); ctx.fill();
  poly(ctx, [[X(hx + .02), Y(hy - .04)], [X(hx + .16), Y(hy - .1)], [X(hx + .02), Y(hy - .16)]]); ctx.fill(); // the jaw, jutting
  for (const side of [-1, 1]) { ctx.fillStyle = side > 0 ? "#2a1a12" : "#1a0e08"; ctx.beginPath(); ctx.moveTo(X(hx + side * .07), Y(hy + .08)); ctx.quadraticCurveTo(X(hx + side * .1 - .18), Y(hy + .42), X(hx - .3 + side * .04), Y(hy + .5)); ctx.quadraticCurveTo(X(hx + side * .02 - .1), Y(hy + .3), X(hx + side * .02), Y(hy + .05)); ctx.closePath(); ctx.fill(); }
  ctx.fillStyle = mixHex("#3a1a10", glowc, lit); for (const ex of [.04, .1]) { ctx.beginPath(); ctx.ellipse(X(hx + ex), Y(hy + .02), u * .022, u * .012, 0, 0, TAU); ctx.fill(); }
  ctx.restore();
}
// The Slate Rook: a stocky grey bird with a pale hooked beak and a yellow eye. Perched it sits folded and still as the stone; as it
// wakes it unfolds; flying, its wings beat in two frames over a small shadow, and it hangs a little higher when it rises to dive.
function drawSlateRook(ctx, q) {
  const { k, b, u, flip: f, wake, frame, aloft, pose } = q, [grey, deep, eyec, beak] = q.p, flying = wake >= 2, lift = aloft ? .95 : flying ? .42 + (frame ? .03 : 0) : 0;
  const X = (x) => k + f * x * u, Y = (y) => b - (y + lift) * u;
  ctx.save(); shadowAt(ctx, k, b, u * (flying ? .2 : .24), u * .06, flying ? .3 : .4); if (aloft) ctx.globalAlpha = .6;
  if (!flying) { // perched: wings folded along its back; at wake 1 half open
    const open = wake === 1 ? .5 : 0;
    ctx.fillStyle = deep; poly(ctx, [[X(-.22), Y(.2)], [X(.12), Y(.42 + open * .2)], [X(-.05 - open * .3), Y(.5 + open * .3)], [X(-.36), Y(.3)]]); ctx.fill();
  } else { const up = frame === 0; for (const side of [-1, 1]) { ctx.fillStyle = side > 0 ? grey : mixHex(grey, deep, .5); poly(ctx, [[X(-.04), Y(.32)], [X(.1), Y(.34)], [X(side * .55 * (up ? .9 : 1)), Y(up ? .78 : .12)], [X(side * .4), Y(up ? .6 : .2)], [X(side * .22), Y(up ? .5 : .26)]]); ctx.fill(); } }
  ctx.fillStyle = deep; poly(ctx, [[X(-.18), Y(.24)], [X(-.42), Y(.18)], [X(-.4), Y(.3)]]); ctx.fill(); // the tail
  const g = ctx.createLinearGradient(0, Y(.5), 0, Y(.1)); g.addColorStop(0, grey); g.addColorStop(1, deep); ctx.fillStyle = g;
  ctx.beginPath(); ctx.ellipse(X(0), Y(.28), u * .2, u * .14, f * -.15, 0, TAU); ctx.fill(); // the body
  ctx.beginPath(); ctx.arc(X(.15), Y(.44), u * .09, 0, TAU); ctx.fill(); // the head
  ctx.fillStyle = beak; poly(ctx, [[X(.22), Y(.47)], [X(.35), Y(.42)], [X(.3), Y(.38)], [X(.22), Y(.41)]]); ctx.fill();
  ctx.fillStyle = eyec; ctx.beginPath(); ctx.arc(X(.17), Y(.46), u * .022, 0, TAU); ctx.fill(); ctx.fillStyle = "#0a0a0a"; ctx.beginPath(); ctx.arc(X(.175), Y(.46), u * .01, 0, TAU); ctx.fill();
  if (!flying) { ctx.strokeStyle = beak; ctx.lineWidth = Math.max(1, u * .02); for (const fx of [-.04, .06]) { ctx.beginPath(); ctx.moveTo(X(fx), Y(.16)); ctx.lineTo(X(fx), Y(.02)); ctx.stroke(); } } // legs on the perch
  else if (pose.startsWith("windup")) { ctx.strokeStyle = beak; ctx.lineWidth = Math.max(1, u * .02); for (const fx of [-.02, .06]) { ctx.beginPath(); ctx.moveTo(X(fx), Y(.16)); ctx.lineTo(X(fx + .08), Y(.06)); ctx.stroke(); } } // talons out
  ctx.restore();
}
// The Battlement Colossus: fitted blocks of grey stone stacked into a broad, short-necked giant on two pillar legs, huge block fists,
// a small head with two slit eyes, and in the middle of its chest a round lamp of red glass. Idle the lamp smoulders; winding up the
// Heart Lamp it burns white-hot with rings round it; winding up the slam both fists go above its head, and land on the roof.
function drawRoofColossus(ctx, q) {
  const { k, b, u, flip: f, wake, pose } = q, [stone, deep, lamp, hot] = q.p, lit = wake >= 4 ? 1 : wake / 4, laser = pose === "windup:chestLaser" || pose === "attack:chestLaser";
  const slamUp = pose === "windup:stoneSlam", slamDown = pose === "attack:stoneSlam", X = (x) => k + f * x * u, Y = (y) => b - y * u;
  ctx.save(); shadowAt(ctx, k, b, u * .5, u * .12, .5);
  const block = (x0, y0, x1, y1, c) => { ctx.fillStyle = c; ctx.fillRect(Math.min(X(x0), X(x1)), Y(y1), Math.abs(X(x1) - X(x0)), Y(y0) - Y(y1)); ctx.strokeStyle = "#00000055"; ctx.lineWidth = Math.max(1, u * .012); ctx.strokeRect(Math.min(X(x0), X(x1)), Y(y1), Math.abs(X(x1) - X(x0)), Y(y0) - Y(y1)); };
  // legs: pillars of three courses each
  for (const side of [-1, 1]) for (let c = 0; c < 3; c++) block(side * .2 - .11, c * .16, side * .2 + .11, c * .16 + .16, c % 2 ? deep : mixHex(stone, deep, .3));
  // the torso: courses of blocks, wider at the shoulders
  const rows = [[.48, .6, .3], [.6, .78, .36], [.78, .98, .4], [.98, 1.18, .44]];
  rows.forEach(([y0, y1, w], i) => { const half = w; block(-half, y0, -half / 3, y1, i % 2 ? stone : mixHex(stone, deep, .18)); block(-half / 3, y0, half / 3, y1, i % 2 ? mixHex(stone, deep, .12) : stone); block(half / 3, y0, half, y1, i % 2 ? stone : mixHex(stone, deep, .25)); });
  // arms: block shoulders, a forearm, a fist; raised for the slam, down on the roof when it lands
  for (const side of [-1, 1]) { const near = side === 1, sx = side * .5;
    if (slamUp) { block(sx - .1, 1.08, sx + .1, 1.4, deep); block(side * .3 - .13, 1.38, side * .3 + .13, 1.6, near ? stone : deep); }
    else { const drop = slamDown ? .32 : 0; block(sx - .11, .86, sx + .11, 1.2, near ? stone : deep); block(sx - .1, .5 - drop * .6, sx + .1, .86, deep); block(sx - .14, .26 - drop, sx + .14, .5 - drop * .6, near ? mixHex(stone, deep, .1) : deep); } }
  // the head, small, set low between the shoulders
  block(-.13, 1.18, .13, 1.4, mixHex(stone, deep, .1)); ctx.fillStyle = "#14110e"; ctx.fillRect(Math.min(X(-.09), X(.09)), Y(1.32), Math.abs(X(.09) - X(-.09)), u * .03);
  if (lit > 0) { ctx.fillStyle = mixHex("#401008", lamp, lit); for (const ex of [-.055, .055]) ctx.fillRect(X(ex) - u * .03, Y(1.32), u * .06, u * .025); }
  // the lamp: smouldering, or burning white with rings round it as the Heart Lamp gathers
  const lx = X(.02), ly = Y(.88), r = u * .12;
  ctx.fillStyle = "#1c0c08"; ctx.beginPath(); ctx.arc(lx, ly, r * 1.18, 0, TAU); ctx.fill(); // its socket
  ctx.fillStyle = mixHex("#3a120c", laser ? hot : lamp, laser ? 1 : lit * .85); ctx.beginPath(); ctx.arc(lx, ly, r, 0, TAU); ctx.fill();
  if (laser) { ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.arc(lx, ly, r * .5, 0, TAU); ctx.fill(); ctx.strokeStyle = lamp; ctx.lineWidth = Math.max(1, u * .02); for (const rr of [1.5, 2]) { ctx.globalAlpha = .7 / rr; ctx.beginPath(); ctx.arc(lx, ly, r * rr, 0, TAU); ctx.stroke(); } ctx.globalAlpha = 1; }
  else if (lit > 0) { ctx.fillStyle = hot; ctx.globalAlpha = .5 * lit; ctx.beginPath(); ctx.arc(lx - r * .3, ly - r * .3, r * .3, 0, TAU); ctx.fill(); ctx.globalAlpha = 1; }
  // weathering: a chipped corner and lichen
  ctx.fillStyle = "#6d7a52aa"; for (const [x, y] of [[-.36, 1.12], [.3, .64], [-.2, .1]]) { ctx.beginPath(); ctx.arc(X(x), Y(y), u * .025, 0, TAU); ctx.fill(); }
  ctx.restore();
}

// The Gloomvast (haunts.ts GLOOM_FINALE): the Gloomgorge grown grand, luminous and not of this world. Behind it a great mantle
// of gas sweeps up off its shoulders in two veils ribbed with filaments of cold light, and a corona of small lights hangs over
// its head on a faint arc; through its translucent body a heart of light shows where the haunts go down; below the smoke long
// tendrils trail. The body, face and talons are the Gloomgorge's, in its own paler, brighter colours. Painted once per pose,
// facing and size (cachedHaunt), so its many gradients cost nothing after the first frame.
function drawGloomvast(ctx, q) {
  const { k, b, u } = q, [dark, deep, glow, eye] = q.p, wind = q.state === "windup" ? 1 : 0, act = q.state === "attack" ? 1 : 0;
  const cx = k, cy = b - u * .62, W = u * .68, H = u * .52;
  const rgba = (hex, a) => { const n = parseInt(hex.slice(1, 7), 16); return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${Math.max(0, Math.min(1, a)).toFixed(3)})`; };
  ctx.save();
  // its light on everything round it
  { const g = ctx.createRadialGradient(cx, cy - H * .4, W * .3, cx, cy - H * .4, u * 1.75); g.addColorStop(0, rgba(glow, .3 + wind * .12)); g.addColorStop(.55, rgba(glow, .1)); g.addColorStop(1, rgba(glow, 0)); ctx.fillStyle = g; ctx.fillRect(cx - u * 2.3, cy - u * 2, u * 4.6, u * 3.8); }
  // the mantle: two great veils off the shoulders, sweeping up and out, ribbed with filaments of light, frayed at the edge
  for (const side of [-1, 1]) {
    const sx = cx + side * W * .5, sy = cy - H * .6, tipX = cx + side * u * (1.42 + wind * .1), tipY = cy - u * (1.6 + act * .08), lowX = cx + side * u * .95, lowY = cy + H * .85;
    const g = ctx.createLinearGradient(sx, sy, tipX, tipY); g.addColorStop(0, rgba(deep, .62)); g.addColorStop(.55, rgba(dark, .34)); g.addColorStop(1, rgba(glow, .3)); ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.quadraticCurveTo(cx + side * u * .8, cy - u * .95, tipX, tipY);
    let px = tipX, py = tipY; for (let i = 1; i <= 6; i++) { const f = i / 6, bulge = Math.sin(f * Math.PI) * u * .42, ex = tipX + (lowX - tipX) * f + side * bulge, ey = tipY + (lowY - tipY) * f; ctx.quadraticCurveTo((px + ex) / 2 + side * u * .13, (py + ey) / 2, ex, ey); px = ex; py = ey; } // the scalloped outer edge, like smoke
    ctx.quadraticCurveTo(cx + side * u * .62, cy + H * .35, sx, cy + H * .1); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = rgba(glow, .22); ctx.lineWidth = Math.max(1, u * .012); ctx.stroke();
    for (let r = 0; r < 5; r++) { const f = (r + .6) / 5.6, ex = tipX + (lowX - tipX) * f, ey = tipY + (lowY - tipY) * f; // the ribs
      const g2 = ctx.createLinearGradient(sx, sy, ex, ey); g2.addColorStop(0, rgba(glow, 0)); g2.addColorStop(.5, rgba(glow, .38)); g2.addColorStop(1, rgba(eye, .55)); ctx.strokeStyle = g2; ctx.lineWidth = Math.max(1, u * (.018 - r * .002));
      ctx.beginPath(); ctx.moveTo(sx, sy + r * u * .03); ctx.quadraticCurveTo(cx + side * u * (.85 + r * .1), cy - u * (.85 - r * .26), ex + side * Math.sin(f * Math.PI) * u * .3, ey); ctx.stroke();
      ctx.fillStyle = rgba(eye, .7); ctx.beginPath(); ctx.arc(ex + side * Math.sin(f * Math.PI) * u * .3, ey, u * .022, 0, TAU); ctx.fill(); }
  }
  // tendrils trailing out of the smoke below
  for (let i = 0; i < 5; i++) { const x0 = cx + (i - 2) * W * .36, len = u * (.55 + (i % 2) * .25), sway = (i - 2) * u * .08;
    const g = ctx.createLinearGradient(x0, cy + H * .6, x0, cy + H * .6 + len); g.addColorStop(0, rgba(deep, .45)); g.addColorStop(1, rgba(glow, 0)); ctx.strokeStyle = g; ctx.lineWidth = u * (.06 - Math.abs(i - 2) * .01); ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(x0, cy + H * .6); ctx.quadraticCurveTo(x0 + sway, cy + H * .6 + len * .5, x0 + sway * 2.2, cy + H * .6 + len); ctx.stroke(); }
  ctx.lineCap = "butt";
  // the body, face and talons: the Gloomgorge's
  drawGloomgorge(ctx, q);
  // the heart of light showing through it
  { const hx = cx, hy = cy + H * .05, g = ctx.createRadialGradient(hx, hy, 0, hx, hy, W * .55); g.addColorStop(0, rgba(eye, .55 + wind * .25)); g.addColorStop(.35, rgba(glow, .22)); g.addColorStop(1, rgba(glow, 0)); ctx.globalCompositeOperation = "lighter"; ctx.fillStyle = g; ctx.fillRect(hx - W * .6, hy - W * .6, W * 1.2, W * 1.2); ctx.globalCompositeOperation = "source-over"; }
  // the corona: small cold lights on a faint arc over its head
  { const ay = cy - H * 1.75, rx = W * 1.05, ry = H * .42; ctx.strokeStyle = rgba(glow, .3); ctx.lineWidth = Math.max(1, u * .01); ctx.beginPath(); ctx.ellipse(cx, ay, rx, ry, 0, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
    for (let i = 0; i < 9; i++) { const a = Math.PI * (1.1 + i * .1), x = cx + Math.cos(a) * rx, y = ay + Math.sin(a) * ry, r = u * (i === 4 ? .07 : .04 + (i % 2) * .012);
      const g = ctx.createRadialGradient(x, y, 0, x, y, r * 3); g.addColorStop(0, rgba(eye, .95)); g.addColorStop(.3, rgba(glow, .5)); g.addColorStop(1, rgba(glow, 0)); ctx.fillStyle = g; ctx.fillRect(x - r * 3, y - r * 3, r * 6, r * 6);
      ctx.fillStyle = "#f4fbff"; ctx.beginPath(); ctx.arc(x, y, r * .55, 0, TAU); ctx.fill(); } }
  ctx.restore();
}
// One of the Gloomvast's cold lights in its Dark (and the Gloomvast itself, veiled among them): a shadowy blue orb, dark at the
// heart, with a rim of cold light and a faint inner glow; it swells and brightens as it winds up. No face: they are all alike.
function drawGloomShade(ctx, q) {
  const { k, b, u } = q, [dark, deep, glow, eye] = q.p, wind = q.state === "windup" ? 1 : q.state === "attack" ? .6 : 0, cx = k, cy = b - u * .62, r = u * (.3 + wind * .05);
  ctx.save();
  { const g = ctx.createRadialGradient(cx, cy, r * .5, cx, cy, r * 2.3); g.addColorStop(0, glow + (wind ? "70" : "48")); g.addColorStop(1, glow + "00"); ctx.fillStyle = g; ctx.fillRect(cx - r * 2.4, cy - r * 2.4, r * 4.8, r * 4.8); } // its cold halo
  for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + .4, x = cx + Math.cos(a) * r * 1.05, y = cy + Math.sin(a) * r * .9, z = r * .5; const g = ctx.createRadialGradient(x, y, 0, x, y, z); g.addColorStop(0, deep + "aa"); g.addColorStop(1, deep + "00"); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, z, 0, TAU); ctx.fill(); } // gas round it
  const body = ctx.createRadialGradient(cx - r * .25, cy - r * .3, r * .1, cx, cy, r); body.addColorStop(0, dark); body.addColorStop(.75, deep); body.addColorStop(1, glow + "cc"); ctx.fillStyle = body; ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.fill();
  { const g = ctx.createRadialGradient(cx, cy + r * .1, 0, cx, cy + r * .1, r * .55); g.addColorStop(0, eye + (wind ? "cc" : "77")); g.addColorStop(1, eye + "00"); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy + r * .1, r * .55, 0, TAU); ctx.fill(); } // a light deep inside
  ctx.strokeStyle = glow + "aa"; ctx.lineWidth = Math.max(1, u * .03); ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.stroke();
  ctx.fillStyle = "#ffffff22"; ctx.beginPath(); ctx.ellipse(cx - r * .35, cy - r * .45, r * .28, r * .14, -.5, 0, TAU); ctx.fill();
  ctx.restore();
}
// Every cold light of a Dark (decoys and the veiled Gloomvast), drawn alike over the darkness: the same sprite, the same size,
// the same windup swell, the same hit flash. `opts.low` (the low quality tier) draws each as a plain orb, no halo sprite.
export function drawGloomVeiled(ctx, enemies, s, now, opts = {}) {
  const def = MONSTER_PACK.gloomShade, u = s * HAUNT_SPRITE.shadeSize;
  for (const e of enemies || []) {
    if (e.dead || !e.gloomVeil) continue;
    const s0 = e.pack, state = s0?.attack ? (s0.phase === "windup" ? "windup" : "attack") : "idle", k = (e.x + .5) * s, b = (e.y + .82) * s, t = opts.reduceMotion ? 0 : now / 1000 + e.x * .37 + e.y * .21;
    if (opts.low) { const r = u * (.3 + (state === "windup" ? .05 : 0)), cy = b - u * .62 + Math.sin(t * 1.6) * u * .035; ctx.fillStyle = def.palette[1]; ctx.beginPath(); ctx.arc(k, cy, r, 0, TAU); ctx.fill(); ctx.strokeStyle = def.palette[2]; ctx.lineWidth = Math.max(1, u * .04); ctx.stroke(); ctx.fillStyle = def.palette[3] + (state === "windup" ? "cc" : "66"); ctx.beginPath(); ctx.arc(k, cy + r * .1, r * .35, 0, TAU); ctx.fill(); }
    else cachedHaunt(ctx, { k, b, u, s, t, p: def.palette, flip: 1, e: { kind: "gloomShade" }, state }, drawGloomShade, HAUNT_SPRITE.shade);
    if (e.hitFlash > 0) { ctx.save(); ctx.globalAlpha = Math.min(1, e.hitFlash * 3) * .5; ctx.fillStyle = "#e8f6ff"; ctx.beginPath(); ctx.arc(k, b - u * .62, u * .36, 0, TAU); ctx.fill(); ctx.restore(); }
  }
}
// The Dark (haunts.ts GLOOM_FINALE.darkness.light): the view darkened to a small light round the Wayfarer. One radial mask,
// painted once per size and quality into a small canvas and stamped each frame at the Wayfarer, the rest of the view filled
// flat in the same colour; `dark.level` fades it in and out. Never fully black: its darkest is `light.alpha` (< 1) of a deep
// blue. Low quality paints the mask at `lowRes` and scales it up; reduced motion holds its edge still (else it breathes a
// little). `view` is the visible rectangle in the same (world-pixel) space as (x, y).
const gloomMasks = new Map();
export const gloomMaskCount = () => gloomMasks.size;
export function drawGloomDark(ctx, x, y, s, view, dark, opts = {}) {
  const L = dark?.light, k = Math.max(0, Math.min(1, Number(dark?.level) || 0)); if (!L || !(k > 0)) return;
  const R0 = (L.inner + L.edge) * s, R = R0 * (opts.reduceMotion ? 1 : 1 + .03 * Math.sin((Number(opts.now) || 0) / 900)), res = opts.low ? L.lowRes : 1, alpha = Math.min(.95, L.alpha), flat = `rgba(${L.color},${alpha})`;
  const paint = (g, cx, cy, scale) => { const gr = g.createRadialGradient(cx, cy, L.inner * s * scale, cx, cy, R0 * scale); gr.addColorStop(0, `rgba(${L.color},0)`); gr.addColorStop(.45, `rgba(${L.color},${(alpha * .55).toFixed(3)})`); gr.addColorStop(1, flat); return gr; };
  const key = `${Math.round(R0)}:${res}:${L.inner}:${alpha}:${L.color}`, canMake = typeof document !== "undefined" && typeof document.createElement === "function";
  let m = gloomMasks.get(key);
  if (!m && canMake) { const c = document.createElement("canvas"), D = Math.max(2, Math.ceil(R0 * 2 * res)); c.width = c.height = D; const g = c.getContext("2d"); if (g) { g.fillStyle = paint(g, D / 2, D / 2, res); g.fillRect(0, 0, D, D); m = c; gloomMasks.set(key, m); if (gloomMasks.size > 4) gloomMasks.delete(gloomMasks.keys().next().value); } }
  const x0 = Math.floor(x - R), y0 = Math.floor(y - R), x1 = Math.ceil(x + R), y1 = Math.ceil(y + R), V = view || { x0: x0 - 4000, y0: y0 - 4000, x1: x1 + 4000, y1: y1 + 4000 };
  ctx.save(); ctx.globalAlpha *= k;
  if (m) ctx.drawImage(m, x0, y0, x1 - x0, y1 - y0); else { ctx.fillStyle = paint(ctx, x, y, 1); ctx.fillRect(x0, y0, x1 - x0, y1 - y0); } // no DOM canvas (tests): painted directly
  ctx.fillStyle = flat;
  if (y0 > V.y0) ctx.fillRect(V.x0, V.y0, V.x1 - V.x0, y0 - V.y0); if (y1 < V.y1) ctx.fillRect(V.x0, y1, V.x1 - V.x0, V.y1 - y1);
  if (x0 > V.x0) ctx.fillRect(V.x0, y0, x0 - V.x0, y1 - y0); if (x1 < V.x1) ctx.fillRect(x1, y0, V.x1 - x1, y1 - y0);
  ctx.restore();
}

// The Wild Stegosaurus, a simple placeholder (its full drawing is built separately and reads the same pose fields, monster-pack.ts
// STEGO): a blue body with a lighter belly and dark stripes, two staggered rows of light-barred plates, a small head with a yellow
// eye, and a tail with four spikes (two stubs once cut). It reads e.stegoAir, e.stegoRoll, e.stegoSwim, e.stegoTail, e.stegoPlates,
// e.stegoClimb and e.stegoTree; nothing moves on its own clock under reduced motion.
const STEGO_LOOK = { body: "#2f6fd6", dark: "#163a7a", plate: "#a9dcff", belly: "#6f9fe6", eye: "#ffd23a", wood: "#6a4a2a", leaf: "#3f7a3a", water: "rgba(40,90,160,.55)" };
function drawWildStegoPlaceholder(ctx, q) {
  const { k, u, flip, e } = q, C = STEGO_LOOK, air = Math.max(0, (Number(e.stegoAir) || 0) + (Number(e.dinoLift) || 0)), roll = Math.max(0, Math.min(1, Number(e.stegoRoll) || 0)), swim = Number(e.stegoSwim) || 0, plates = Math.max(.15, Math.min(1, Number.isFinite(e.stegoPlates) ? e.stegoPlates : 1)), climb = Math.max(0, Math.min(1, Number(e.stegoClimb) || 0));
  const b = q.b - air * u * .45, quiet = !!e.reduceMotion;
  ctx.save(); ctx.translate(k, b); ctx.scale(flip, 1);
  if (climb > 0) ctx.rotate(-climb * .9);
  if (roll > .5) { /* the wheel: a disc of plates */
    const R = u * .62, spin = quiet ? 0 : q.t * 9;
    ctx.fillStyle = C.body; ctx.beginPath(); ctx.arc(0, -R, R, 0, TAU); ctx.fill();
    for (let i = 0; i < 10; i++) { const a = spin + i * TAU / 10; ctx.fillStyle = i % 2 ? C.plate : C.dark; ctx.beginPath(); ctx.moveTo(Math.cos(a) * R, -R + Math.sin(a) * R); ctx.lineTo(Math.cos(a + .2) * R * 1.35, -R + Math.sin(a + .2) * R * 1.35); ctx.lineTo(Math.cos(a + .4) * R, -R + Math.sin(a + .4) * R); ctx.fill(); }
    ctx.restore(); return;
  }
  const low = swim === 1;
  if (!low) { /* legs, belly, body */
    ctx.fillStyle = C.dark; for (const x of [-.42, -.2, .2, .4]) ctx.fillRect(x * u - u * .07, -u * .32, u * .14, u * .32);
    ctx.fillStyle = C.belly; ctx.beginPath(); ctx.ellipse(0, -u * .38, u * .62, u * .2, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = C.body; ctx.beginPath(); ctx.ellipse(0, -u * .52, u * .62, u * .3, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = C.dark; ctx.lineWidth = Math.max(1, u * .04); for (const x of [-.3, -.05, .2]) { ctx.beginPath(); ctx.moveTo(x * u, -u * .72); ctx.lineTo((x + .08) * u, -u * .36); ctx.stroke(); }
    // tail and its spikes
    const cut = e.stegoTail === "cut", tl = cut ? .25 : .55;
    ctx.fillStyle = C.body; ctx.beginPath(); ctx.moveTo(-u * .5, -u * .62); ctx.lineTo(-u * (.5 + tl), -u * .5); ctx.lineTo(-u * .5, -u * .42); ctx.fill();
    if (!cut) { ctx.fillStyle = C.plate; for (const [x, y, dx, dy] of [[-.95, -.52, -.12, -.2], [-.95, -.5, -.18, .1], [-.85, -.55, -.08, -.22], [-.85, -.5, -.14, .12]]) { ctx.beginPath(); ctx.moveTo(x * u, y * u); ctx.lineTo((x + dx) * u, (y + dy) * u); ctx.lineTo((x + .05) * u, y * u); ctx.fill(); } }
    // head and its yellow eye
    ctx.fillStyle = C.body; ctx.beginPath(); ctx.ellipse(u * .72, -u * .5, u * .16, u * .1, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = C.eye; ctx.beginPath(); ctx.arc(u * .78, -u * .53, Math.max(1, u * .03), 0, TAU); ctx.fill();
  }
  // two staggered rows of plates (they shrink while they grow back); only these show above the water when it swims low
  const base = low ? -u * .05 : -u * .76;
  for (let i = 0; i < 7; i++) { const x = (-.42 + i * .13) * u, h = (.22 + Math.sin(i / 6 * Math.PI) * .16) * u * plates; ctx.fillStyle = i % 2 ? C.plate : C.belly; ctx.beginPath(); ctx.moveTo(x - u * .06, base); ctx.lineTo(x + (i % 2 ? .03 : -.03) * u, base - h); ctx.lineTo(x + u * .06, base); ctx.fill(); ctx.strokeStyle = C.dark; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, base); ctx.lineTo(x, base - h * .7); ctx.stroke(); }
  if (low) { ctx.fillStyle = C.water; ctx.beginPath(); ctx.ellipse(0, 0, u * .7, u * .12, 0, 0, TAU); ctx.fill(); }
  if (e.stegoTree && e.stegoTree.phase !== "grab") { ctx.fillStyle = C.wood; ctx.fillRect(u * .75, -u * 1.5, u * .08, u * 1.1); ctx.fillStyle = C.leaf; ctx.beginPath(); ctx.arc(u * .79, -u * 1.55, u * .22, 0, TAU); ctx.fill(); }
  ctx.restore();
}
export const STEGO_EFFECT_KINDS = new Set(["stegoDust", "stegoRocket", "stegoSpike", "stegoBlade"]);
function drawStegoEffect(ctx, f, s, now, presentation = {}) {
  const x = (f.x + .5) * s, y = (f.y + .62) * s, r = (f.radius || .4) * s, quiet = !!(presentation?.reduceMotion || presentation?.safeMode);
  ctx.save();
  if (f.kind === "stegoRocket") {
    if (f.arming > 0) { const k = 1 - Math.max(0, f.arming) / (f.armTotal || 1); ctx.fillStyle = `rgba(22,58,122,${(.18 + .3 * k).toFixed(3)})`; ctx.strokeStyle = "rgba(169,220,255,.8)"; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(x, y, r, r * .6, 0, 0, TAU); ctx.fill(); ctx.stroke();
      const hy = y - (1 - k) * s * 6; ctx.fillStyle = "#a9dcff"; ctx.beginPath(); ctx.moveTo(x, hy - s * .4); ctx.lineTo(x - s * .15, hy); ctx.lineTo(x + s * .15, hy); ctx.fill(); }
    else { glow(ctx, x, y, r * 1.4, "#a9dcff", .5); }
  } else if (f.kind === "stegoSpike") { const a = Math.atan2(f.vy || 0, f.vx || 1); ctx.translate(x, y - s * .3); ctx.rotate(a); ctx.fillStyle = "#cfe9ff"; ctx.beginPath(); ctx.moveTo(s * .25, 0); ctx.lineTo(-s * .15, -s * .07); ctx.lineTo(-s * .15, s * .07); ctx.fill();
  } else if (f.kind === "stegoBlade") { const a = Math.atan2(f.vy || 0, f.vx || 1), L = (f.length || 1.4) * s; ctx.translate(x, y - s * .3); ctx.rotate(a); ctx.strokeStyle = "rgba(200,235,255,.9)"; ctx.lineWidth = Math.max(2, s * .12); ctx.beginPath(); ctx.arc(-L * .3, 0, L * .5, -.9, .9); ctx.stroke();
  } else { const spin = quiet ? 0 : now / 120; ctx.strokeStyle = "rgba(190,170,130,.7)"; ctx.lineWidth = Math.max(1.5, s * .06); for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.ellipse(x, y - i * r * .5, r * (1 - i * .2), r * .35, spin + i, 0, TAU * .75); ctx.stroke(); } }
  ctx.restore();
}
export const SPINO_EFFECT_KINDS = new Set(["spinoRock", "spinoBone", "spinoBoneBurst", "spinoFurrow", "spinoFlesh", "dinoRock"]);
function drawSpinoEffect(ctx, f, s, now, presentation = {}) {
  const x = (f.x + .5) * s, y = (f.y + .62) * s, r = (f.radius || .4) * s, quiet = !!(presentation?.reduceMotion || presentation?.safeMode);
  ctx.save();
  if (f.kind === "spinoRock") { ctx.fillStyle = "#7a5a3a"; ctx.beginPath(); ctx.arc(x, y - s * .3, Math.max(2, r), 0, TAU); ctx.fill(); }
  else if (f.kind === "spinoBone") { const a = quiet ? Math.atan2(f.vy || 0, f.vx || 1) : now / 90; ctx.translate(x, y - s * .5); ctx.rotate(a); ctx.strokeStyle = "#ece6d6"; ctx.lineWidth = Math.max(2, s * .1); ctx.beginPath(); ctx.moveTo(-r, 0); ctx.lineTo(r, 0); ctx.stroke(); }
  else if (f.kind === "spinoBoneBurst") { if (f.arming > 0) { const k = 1 - Math.max(0, f.arming) / (f.armTotal || 1); ctx.strokeStyle = "rgba(236,230,214,.85)"; ctx.fillStyle = `rgba(74,70,64,${(.15 + .3 * k).toFixed(3)})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(x, y, r, r * .6, 0, 0, TAU); ctx.fill(); ctx.stroke(); } else glow(ctx, x, y, r * 1.3, "#ece6d6", .5); }
  else if (f.kind === "dinoRock") { /* the dino duel's rockfall: its circle while it falls (a shadow growing, the rock above), then dust */
    if (f.arming > 0) { const k = 1 - Math.max(0, f.arming) / (f.armTotal || 1); ctx.fillStyle = `rgba(40,30,20,${(.2 + .35 * k).toFixed(3)})`; ctx.strokeStyle = "rgba(240,200,140,.85)"; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(x, y, r, r * .6, 0, 0, TAU); ctx.fill(); ctx.stroke();
      if (!presentation?.capture) { ctx.fillStyle = "#6b5a48"; ctx.beginPath(); ctx.arc(x, y - (1 - k) * s * 5 - s * .3, Math.max(2, r * .6), 0, TAU); ctx.fill(); } }
    else glow(ctx, x, y, r * 1.4, "#b8a184", .5); }
  else if (f.kind === "spinoFurrow") { const k = Math.max(0, f.life / (f.total || 1)); ctx.translate(x, y); ctx.rotate(f.angle || 0); ctx.strokeStyle = `rgba(60,40,24,${(.7 * k).toFixed(3)})`; ctx.lineWidth = Math.max(2, s * .12); ctx.beginPath(); ctx.moveTo(-s * .5, 0); ctx.lineTo(s * .5, 0); ctx.stroke(); }
  else { ctx.fillStyle = "#c4561a"; ctx.beginPath(); ctx.arc(x, y - s * .2, Math.max(2, r * .8), 0, TAU); ctx.fill(); }
  ctx.restore();
}
// ---- Life up in the canopy (canopy-life.ts; monster-pack.ts canopyKin) --------------------------------------------------------
// The Bough Prowler, the Nest Glider and the Pod Spitter. Each is painted once per kind, pose (idle, winding up, striking), facing,
// drawn size and frame (a prowler's leap or a glider's swoop: `air`; a glider's spread skin while aloft) into a small canvas, and
// stamped every frame with a gentle bob (cachedCanopy, as cachedHaunt does; bounded by `max`). Without a DOM canvas (tests) each is
// painted directly. Original designs.
export const CANOPY_SPRITE = { prowler: { w: 2.6, h: 1.8, foot: 1.45 }, glider: { w: 2.8, h: 2, foot: 1.5 }, spitter: { w: 2, h: 2.1, foot: 1.8 }, max: 48, bob: [1.6, .018] };
const canopySprites = new Map();
export const canopySpriteCount = () => canopySprites.size;
function cachedCanopy(ctx, q, draw, box) {
  const e = q.e, air = e.canopyHop || e.aloft ? 1 : 0, pose = q.state === "windup" ? "windup" : q.state === "attack" ? "attack" : "idle", r = { ...q, air, pose };
  const canMake = typeof document !== "undefined" && typeof document.createElement === "function";
  if (!canMake) return draw(ctx, r);
  const u = Math.max(4, Math.round(q.u)), key = `${e.kind}:${pose}:${q.flip}:${u}:${air}`;
  let sprite = canopySprites.get(key);
  if (!sprite) {
    sprite = document.createElement("canvas"); sprite.width = Math.ceil(u * box.w); sprite.height = Math.ceil(u * box.h);
    const g = sprite.getContext("2d"); if (!g) return draw(ctx, r);
    draw(g, { ...r, u, k: sprite.width / 2, b: u * box.foot, t: 0 });
    canopySprites.set(key, sprite); if (canopySprites.size > CANOPY_SPRITE.max) canopySprites.delete(canopySprites.keys().next().value);
  }
  const scale = q.u / u, bob = air ? 0 : Math.sin(q.t * CANOPY_SPRITE.bob[0]) * q.u * CANOPY_SPRITE.bob[1];
  ctx.drawImage(sprite, q.k - sprite.width * scale / 2, q.b - u * box.foot * scale + bob, sprite.width * scale, sprite.height * scale);
}
// The Bough Prowler: a long, low tree-runner barred like bark, a mane of moss down its back, long forelimbs with hooked claws, a tail
// that curls up behind. Winding up it coils low with its tail high; striking it stretches out, claws first; in a leap it flies flat.
function drawBoughProwler(ctx, q) {
  const { k, b, u, flip: f, pose, air } = q, [bark, deep, eye, pale] = q.p, wind = pose === "windup", act = pose === "attack";
  const X = (x) => k + f * x * u, Y = (y) => b - y * u, low = wind ? -.08 : 0, reach = act ? .22 : 0, rise = air ? .1 : 0;
  ctx.save(); if (!air) shadowAt(ctx, k, b, u * .55, u * .11, .42);
  // the tail, behind: up and curled over at its tip
  ctx.strokeStyle = deep; ctx.lineWidth = u * .085; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(X(-.42), Y(.42 + low + rise));
  ctx.bezierCurveTo(X(-.78), Y(.5 + rise), X(-.86), Y(wind ? 1.12 : .92), X(-.62), Y(wind ? 1.12 : .96)); ctx.stroke();
  ctx.strokeStyle = bark; ctx.lineWidth = u * .05; ctx.beginPath(); ctx.moveTo(X(-.62), Y(wind ? 1.12 : .96)); ctx.quadraticCurveTo(X(-.5), Y(wind ? 1.05 : .9), X(-.56), Y(wind ? .98 : .84)); ctx.stroke();
  // far legs, darker
  const legs = air ? [[.32, .3, .62, .3], [-.3, .3, -.62, .24]] : [[.3, .34, .36 + reach, .02], [-.28, .32, -.34, .02]];
  ctx.strokeStyle = deep; ctx.lineWidth = u * .07; for (const [x0, y0, x1, y1] of legs) { ctx.beginPath(); ctx.moveTo(X(x0 - .06), Y(y0 + low + rise)); ctx.quadraticCurveTo(X((x0 + x1) / 2 - .1), Y((y0 + y1) / 2 + .1 + rise), X(x1 - .06), Y(y1 + rise)); ctx.stroke(); }
  // the body: long and low, a bark gradient, the bars across it
  const by = .44 + low + rise, body = ctx.createLinearGradient(0, Y(by + .24), 0, Y(by - .22)); body.addColorStop(0, mixHex(bark, "#ffffff", .1)); body.addColorStop(1, deep);
  ctx.fillStyle = body; ctx.beginPath(); ctx.ellipse(X(.02 + reach * .3), Y(by), u * (.5 + reach * .3), u * .2, f * (act ? -.08 : 0), 0, TAU); ctx.fill();
  ctx.strokeStyle = deep; ctx.lineWidth = Math.max(1, u * .03); for (const bx of [-.3, -.14, .02, .18]) { ctx.beginPath(); ctx.moveTo(X(bx + reach * .3), Y(by + .18)); ctx.quadraticCurveTo(X(bx + .04 + reach * .3), Y(by), X(bx + reach * .3), Y(by - .14)); ctx.stroke(); }
  // the moss mane along its back
  ctx.fillStyle = "#5f8a3a"; for (let i = 0; i < 6; i++) { const mx = -.34 + i * .12 + reach * .3; ctx.beginPath(); ctx.ellipse(X(mx), Y(by + .19 - Math.abs(i - 2.5) * .01), u * .07, u * .045, 0, 0, TAU); ctx.fill(); }
  ctx.fillStyle = "#8fbf4a"; for (let i = 0; i < 4; i++) { const mx = -.26 + i * .14 + reach * .3; ctx.beginPath(); ctx.ellipse(X(mx), Y(by + .22), u * .035, u * .022, 0, 0, TAU); ctx.fill(); }
  // near legs and the hooked claws
  ctx.strokeStyle = bark; ctx.lineWidth = u * .075; const fore = air ? [.66, .34] : act ? [.82, .3] : wind ? [.42, .02] : [.44, .02], hind = air ? [-.66, .26] : [-.36, .02];
  ctx.beginPath(); ctx.moveTo(X(.34 + reach * .3), Y(by - .02)); ctx.quadraticCurveTo(X(.5 + reach * .3), Y(by - .02), X(fore[0]), Y(fore[1] + rise)); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(X(-.3), Y(by - .04)); ctx.quadraticCurveTo(X(-.4), Y(by - .1), X(hind[0]), Y(hind[1] + rise)); ctx.stroke();
  ctx.fillStyle = pale; for (const [cx, cy] of [fore, hind]) for (let i = -1; i <= 1; i++) { poly(ctx, [[X(cx - .02), Y(cy + rise + .02)], [X(cx + .08 + i * .02), Y(cy + rise - .04 + i * .02)], [X(cx + .03), Y(cy + rise + .03)]]); ctx.fill(); }
  // the head: narrow, low-slung, ears back, two pale-green eyes
  const hx = .58 + reach, hy = by + .1;
  ctx.fillStyle = body; ctx.beginPath(); ctx.ellipse(X(hx), Y(hy), u * .16, u * .12, -f * .15, 0, TAU); ctx.fill();
  poly(ctx, [[X(hx + .08), Y(hy + .06)], [X(hx + .3), Y(hy - .03)], [X(hx + .28), Y(hy - .09)], [X(hx + .06), Y(hy - .08)]]); ctx.fill(); // muzzle
  ctx.fillStyle = deep; for (const ex of [-.06, .02]) { poly(ctx, [[X(hx + ex - .02), Y(hy + .1)], [X(hx + ex - .14), Y(hy + .26)], [X(hx + ex + .04), Y(hy + .12)]]); ctx.fill(); } // ears swept back
  if (act || wind) { ctx.fillStyle = pale; for (const tx of [.2, .25]) { poly(ctx, [[X(hx + tx), Y(hy - .08)], [X(hx + tx + .025), Y(hy - .08)], [X(hx + tx + .012), Y(hy - .14)]]); ctx.fill(); } }
  glow(ctx, X(hx + .1), Y(hy + .03), u * .09, eye, .45); ctx.fillStyle = eye; for (const ex of [.08, .14]) { ctx.beginPath(); ctx.arc(X(hx + ex), Y(hy + .03), u * .022, 0, TAU); ctx.fill(); }
  ctx.restore();
}
// The Nest Glider: a small furred body slung in a square of skin stretched on four long fingers. Perched, the skin hangs folded at
// its sides; aloft (a dive or a swoop) it spreads wide and the light shows through it. Big amber eyes; a short flat tail.
function drawNestGlider(ctx, q) {
  const { k, b, u, flip: f, pose, air } = q, [fur, deep, eye, pale] = q.p, wind = pose === "windup", act = pose === "attack", up = air ? .55 : wind ? .08 : 0;
  const X = (x) => k + f * x * u, Y = (y) => b - (y + up) * u;
  ctx.save(); shadowAt(ctx, k, b, u * (air ? .5 : .3), u * .08, air ? .25 : .4);
  const spread = air ? 1 : wind ? .55 : .22, by = .42;
  // the skin: a membrane on four fingers, lit through when spread
  const tips = [[.18 + .62 * spread, by + .1 + .32 * spread], [.12 + .5 * spread, by - .18 - .12 * spread], [-.16 - .58 * spread, by + .08 + .3 * spread], [-.12 - .46 * spread, by - .2 - .1 * spread]];
  const skin = ctx.createRadialGradient(X(0), Y(by), u * .05, X(0), Y(by), u * (.3 + .6 * spread)); skin.addColorStop(0, mixHex(fur, "#ffd8a0", .25)); skin.addColorStop(1, `${deep}cc`);
  ctx.fillStyle = skin; ctx.beginPath(); ctx.moveTo(X(tips[0][0]), Y(tips[0][1]));
  ctx.quadraticCurveTo(X(.28 * spread + .1), Y(by - .02), X(tips[1][0]), Y(tips[1][1])); ctx.quadraticCurveTo(X(0), Y(by - .32 - .1 * spread), X(tips[3][0]), Y(tips[3][1]));
  ctx.quadraticCurveTo(X(-.3 * spread - .1), Y(by - .02), X(tips[2][0]), Y(tips[2][1])); ctx.quadraticCurveTo(X(0), Y(by + .34 + .16 * spread), X(tips[0][0]), Y(tips[0][1])); ctx.fill();
  ctx.strokeStyle = deep; ctx.lineWidth = Math.max(1, u * .028); for (const [tx, ty] of tips) { ctx.beginPath(); ctx.moveTo(X(0), Y(by)); ctx.quadraticCurveTo(X(tx * .55), Y((by + ty) / 2 + .05), X(tx), Y(ty)); ctx.stroke(); }
  // the body and head
  const body = ctx.createLinearGradient(0, Y(by + .2), 0, Y(by - .2)); body.addColorStop(0, mixHex(fur, "#ffffff", .15)); body.addColorStop(1, deep);
  ctx.fillStyle = body; ctx.beginPath(); ctx.ellipse(X(0), Y(by), u * .17, u * .2, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = deep; poly(ctx, [[X(-.12), Y(by - .12)], [X(-.32), Y(by - .2)], [X(-.3), Y(by - .26)], [X(-.1), Y(by - .18)]]); ctx.fill(); // the flat tail
  const hx = .14 + (act ? .1 : 0), hy = by + .2 - (act ? .06 : 0);
  ctx.fillStyle = body; ctx.beginPath(); ctx.ellipse(X(hx), Y(hy), u * .13, u * .11, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = fur; for (const ex of [-.05, .07]) { poly(ctx, [[X(hx + ex - .04), Y(hy + .06)], [X(hx + ex), Y(hy + .17)], [X(hx + ex + .03), Y(hy + .06)]]); ctx.fill(); } // ears
  ctx.fillStyle = "#120c08"; for (const ex of [.03, .12]) { ctx.beginPath(); ctx.arc(X(hx + ex), Y(hy), u * .045, 0, TAU); ctx.fill(); }
  ctx.fillStyle = eye; for (const ex of [.03, .12]) { ctx.beginPath(); ctx.arc(X(hx + ex), Y(hy), u * .032, 0, TAU); ctx.fill(); }
  ctx.fillStyle = pale; for (const ex of [.04, .13]) { ctx.beginPath(); ctx.arc(X(hx + ex + .01), Y(hy + .012), u * .01, 0, TAU); ctx.fill(); }
  if (act) { ctx.fillStyle = pale; poly(ctx, [[X(hx + .1), Y(hy - .08)], [X(hx + .16), Y(hy - .08)], [X(hx + .13), Y(hy - .14)]]); ctx.fill(); }
  // feet: hooked toes hanging under it (gripping the deck when perched)
  ctx.strokeStyle = deep; ctx.lineWidth = u * .04; for (const fx of [-.06, .08]) { ctx.beginPath(); ctx.moveTo(X(fx), Y(by - .16)); ctx.lineTo(X(fx + .02), Y(air ? by - .3 : -up + .02)); ctx.stroke(); }
  ctx.restore();
}
// The Pod Spitter: a swollen seed-head on a knot of creeping roots. Its husk plates are sealed at rest; winding up they part and
// the seeds inside glow; spitting, the head jerks forward with its mouth-husk open.
function drawPodSpitter(ctx, q) {
  const { k, b, u, flip: f, pose } = q, [husk, deep, seed, pale] = q.p, wind = pose === "windup", act = pose === "attack";
  const X = (x) => k + f * x * u, Y = (y) => b - y * u;
  ctx.save(); shadowAt(ctx, k, b, u * .42, u * .1, .45);
  // the roots, gripping the bark
  ctx.strokeStyle = deep; ctx.lineCap = "round"; for (const [x1, y1, w] of [[-.42, .02, .07], [.4, .0, .07], [-.2, -.02, .05], [.22, -.03, .05], [0, -.04, .06]]) { ctx.lineWidth = u * w; ctx.beginPath(); ctx.moveTo(X(0), Y(.3)); ctx.quadraticCurveTo(X(x1 * .6), Y(.16), X(x1), Y(y1)); ctx.stroke(); }
  // the stalk, leaning toward what it aims at
  const lean = act ? .14 : wind ? -.06 : .04, hx = lean, hy = 1.02 + (wind ? -.04 : 0);
  ctx.strokeStyle = mixHex(husk, "#000000", .25); ctx.lineWidth = u * .11; ctx.beginPath(); ctx.moveTo(X(0), Y(.28)); ctx.quadraticCurveTo(X(-.06), Y(.62), X(hx), Y(hy - .2)); ctx.stroke();
  ctx.fillStyle = "#4f7a36"; for (const [lx, ly, a] of [[-.2, .5, -.6], [.18, .62, .5]]) { ctx.beginPath(); ctx.ellipse(X(lx), Y(ly), u * .16, u * .05, f * a, 0, TAU); ctx.fill(); } // two leaves
  // the seed-head: husk plates round a dark heart
  const R = .3, head = ctx.createRadialGradient(X(hx - .08), Y(hy + .08), u * .04, X(hx), Y(hy), u * R * 1.2); head.addColorStop(0, mixHex(husk, "#ffffff", .25)); head.addColorStop(1, deep);
  const open = act ? .22 : wind ? .12 : 0;
  if (open) { glow(ctx, X(hx + .05), Y(hy), u * (.24 + open), seed, wind ? .55 : .75); ctx.fillStyle = seed; for (let i = 0; i < 5; i++) { const a = i * TAU / 5 + .3; ctx.beginPath(); ctx.arc(X(hx + Math.cos(a) * .1), Y(hy + Math.sin(a) * .1), u * .035, 0, TAU); ctx.fill(); } }
  for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + (i % 2 ? .2 : 0), ox = Math.cos(a) * open, oy = Math.sin(a) * open;
    ctx.fillStyle = head; ctx.beginPath(); ctx.ellipse(X(hx + Math.cos(a) * R * .45 + ox), Y(hy + Math.sin(a) * R * .45 + oy), u * R * .52, u * R * .3, -f * a, 0, TAU); ctx.fill();
    ctx.strokeStyle = mixHex(seed, husk, .55); ctx.lineWidth = Math.max(1, u * .015); ctx.stroke(); }
  // the mouth-husk, toward what it aims at
  ctx.fillStyle = deep; poly(ctx, [[X(hx + R * .7), Y(hy + .05 + open * .5)], [X(hx + R * 1.15 + open), Y(hy)], [X(hx + R * .7), Y(hy - .05 - open * .5)]]); ctx.fill();
  if (act) { ctx.fillStyle = pale; ctx.globalAlpha = .7; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(X(hx + R * 1.3 + i * .09), Y(hy + (i - 1) * .05), u * (.035 - i * .008), 0, TAU); ctx.fill(); } ctx.globalAlpha = 1; }
  ctx.restore();
}
// The ridden Mountain Turtle's summit (beast-mounts-render.ts sets mountSummit): its crag moved back this share of its own half width.
export const TURTLE_SUMMIT = Object.freeze({ back: .75 });
const BODY = {
  ...ANGEL_BODIES, // the Skylands' angels (sky-angel-render.ts): drawn once a pose and wing beat, then stamped; eyes live
  ...SEED_REALM_BODIES, // seed realms (seed-realm-render.ts)
  ...ADVENTURE_BODIES, // adventure creatures (adventure-creature-render.ts): drawn once, then stamped
  ...DUELIST_BODIES, // the Gaunt (duelist-render.ts): drawn once per pose, then stamped
  lemur(ctx, q) { drawLemurBody(ctx, q); }, // the lemurs (lemur-render.ts: the game draws them itself; this is the portrait and the bare pack path)
  lightningGiant(ctx, q) { drawLightningGiant(ctx, q, q.t * 1000); },
  briarStag(ctx, q) { drawBriarStag(ctx, q, q.t * 1000); }, // release 705
  wildStego(ctx, q) { drawWildStego(ctx, q, q.t * 1000); },
  triceratops(ctx, q) { drawTriceratopsBody(ctx, q, q.t * 1000); }, // 2026-11-18: triceratops-render.ts
  spinoRex(ctx, q) { drawSpino(ctx, q, q.t * 1000); },
  earthApato(ctx, q) { drawEarthApato(ctx, q, q.t * 1000); },
  pachy(ctx, q) { drawPachy(ctx, q, q.t * 1000); },
  titheWagon(ctx, q) { drawTitheWagon(ctx, q); }, // the Calcine's Tithe-Wagon (calcine-render.ts)
  levigator(ctx, q) { drawLevigator(ctx, q); }, // the Slip Pits' Levigator (calcine-render.ts)
  mouldKeeper(ctx, q) { drawMouldKeeper(ctx, q); },
  glazier(ctx, q) { drawGlazier(ctx, q); }, concord(ctx, q) { drawConcord(ctx, q); }, ligature(ctx, q) { drawLigature(ctx, q); }, ligatureAnchor(ctx, q) { drawLigatureAnchor(ctx, q); }, // the White Mitre (mitre-render.ts)
  breaker(ctx, q) { drawBreaker(ctx, q); }, hookwing(ctx, q) { drawHookwing(ctx, q); }, distributor(ctx, q) { drawDistributor(ctx, q); }, wallGate(ctx, q) { drawWallGate(ctx, q); }, // the Crown (crown-render.ts) // the Pattern Store's Mould-Keeper (calcine-render.ts)
  clayCopy(ctx, q) { drawClayCopy(ctx, q); }, // and its copies
  linesman(ctx, q) { drawLinesman(ctx, q); }, // the Signal Pylons' Linesman (calcine-render.ts)
  finisher(ctx, q) { drawFinisher(ctx, q); }, // the Seconds' Finisher (calcine-render.ts)
  halfThrall(ctx, q) { drawHalfThrall(ctx, q); }, // and its half-made thralls
  tollwarden(ctx, q) { drawTollwarden(ctx, q); }, // the Tollhouse's Tollwarden (calcine-render.ts)
  assayer(ctx, q) { drawAssayer(ctx, q); }, // Sinter's Assayer (calcine-render.ts)
  sinterKestrel(ctx, q) { drawSinterKestrel(ctx, q); }, // and the kestrels on its roofs
  apatoClone(ctx, q) { drawApatoClone(ctx, q, q.t * 1000); },
  ashenMoth(ctx, q) { drawAshenMoth(ctx, q, q.t * 1000); }, // release 706
  mothChrysalis(ctx, q) { drawMothChrysalis(ctx, q, q.t * 1000); }, // release 708
  crimsonTyrant(ctx, q) { drawCrimsonTyrant(ctx, q, q.t * 1000); }, // release 709
  doomChaser(ctx, q) { drawDoomChaser(ctx, q, q.t * 1000); }, // release 710
  gloomwisp(ctx, q) { attackLimbs(q.e, q.state, q); cachedHaunt(ctx, q, drawGloomwisp, HAUNT_SPRITE.wisp); }, // release 731 (733: drawn once, then stamped)
  gloomgorge(ctx, q) { attackLimbs(q.e, q.state, q); cachedHaunt(ctx, q, drawGloomgorge, HAUNT_SPRITE.gorge); },
  boughProwler(ctx, q) { cachedCanopy(ctx, q, drawBoughProwler, CANOPY_SPRITE.prowler); }, // life up in the canopy (canopy-life.ts): drawn once, then stamped
  nestGlider(ctx, q) { cachedCanopy(ctx, q, drawNestGlider, CANOPY_SPRITE.glider); },
  podSpitter(ctx, q) { cachedCanopy(ctx, q, drawPodSpitter, CANOPY_SPRITE.spitter); },
  roofGargoyle(ctx, q) { cachedRoof(ctx, q, drawRoofGargoyle, ROOF_SPRITE.gargoyle); }, // the Pentagon roofs (roof-dwellers.ts): drawn once, then stamped
  ridgeDemon(ctx, q) { cachedRoof(ctx, q, drawRidgeDemon, ROOF_SPRITE.demon); },
  slateRook(ctx, q) { cachedRoof(ctx, q, drawSlateRook, ROOF_SPRITE.rook); },
  roofColossus(ctx, q) { cachedRoof(ctx, q, drawRoofColossus, ROOF_SPRITE.colossus); },
  gloomvast(ctx, q) { cachedHaunt(ctx, q, drawGloomvast, HAUNT_SPRITE.vast); }, // the Pentagon finale's haunt (drawn once, then stamped)
  gloomShade(ctx, q) { cachedHaunt(ctx, q, drawGloomShade, HAUNT_SPRITE.shade); },
  inkKin(ctx, q) { const d = MONSTER_PACK[q.e.kind]; drawAstralWorm(ctx, { x: q.k, y: q.b - q.u * .2, scale: q.u * (d?.inkScale || .4), time: q.t, form: d?.inkForm || "worm", facing: q.flip, reducedMotion: !!q.e.reduceMotion }); }, // release 719
  astralWorm(ctx,q) { const a=q.e.astral;
    // The downward beam is painted first, behind the mandibles, so it reads as leaving the mouth.
    if(a?.form==='flight'){
      const anchors=astralBeamAnchors({...a,x:q.e.x,y:q.e.y,scale:Math.max(.6,Number(q.e.scale)||1),facingX:q.flip});
      const groundLift=Number(q.e.astralBeamGroundLiftDelta)||0;
      drawAstralBeam(ctx,{x:(anchors.mouth.x+.5)*q.s,y:(anchors.mouth.y+.62)*q.s},{x:(anchors.ground.x+.5)*q.s,y:(anchors.ground.y+.62+groundLift)*q.s},q.u,a.clock||0,!!q.e.reduceMotion);
    }
    drawAstralMorph(ctx,{x:q.k,y:q.b-(a?.form==='flight'?q.u*.8+Math.max(0,Number(a.flightLiftExtra)||0)*q.s:0),scale:q.u*.65,time:a?.clock||0,form:a?.form||'worm',facing:q.flip,alpha:q.e.kind==='astralMirage'?.5:1,reducedMotion:!!q.e.reduceMotion},a?.previousForm||'worm',a?(a.clock-a.morphStart)/ASTRAL.morphTime:1);
  },
  lumenWraith(ctx, q) {
    const L = attackLimbs(q.e, q.state, PENTAGON_LIMBS), rib = (L.h * .55 - L.d * .3) * q.flip * q.u;
    const { k, b, u, t, p, flip } = q, lift = u * (.35 + Math.sin(t * 2.1) * .06), cy = b - lift - u * .45;
    shadowAt(ctx, k, b, u * .32, u * .1, .35);
    for (let i = 0; i < 4; i++) { // trailing light ribbons
      ctx.strokeStyle = p[2] + (i % 2 ? "66" : "aa"); ctx.lineWidth = Math.max(1, u * (.05 - i * .008)); ctx.beginPath();
      const ox = (i - 1.5) * u * .12; ctx.moveTo(k + ox, cy + u * .25);
      ctx.bezierCurveTo(k + ox - flip * u * .25, cy + u * .55, k + ox + flip * u * .2 * Math.sin(t * 3 + i) + rib * .5, cy + u * .75, k + ox - flip * u * .35 + rib, cy + u * (.95 + i * .05) - Math.abs(rib) * .4); ctx.stroke();
    }
    glow(ctx, k, cy, u * .9, p[2], .32);
    ctx.beginPath(); // hooded shroud
    ctx.moveTo(k, cy - u * .5); ctx.bezierCurveTo(k + u * .42, cy - u * .42, k + u * .38, cy + u * .1, k + u * .3 + Math.sin(t * 4) * u * .04, cy + u * .42);
    for (let i = 3; i >= -3; i--) ctx.lineTo(k + i * u * .1, cy + u * (.36 + (i % 2 ? .08 : 0) + Math.sin(t * 5 + i) * .03));
    ctx.bezierCurveTo(k - u * .38, cy + u * .1, k - u * .42, cy - u * .42, k, cy - u * .5); ctx.closePath();
    const g = ctx.createLinearGradient(k, cy - u * .5, k, cy + u * .45); g.addColorStop(0, p[3] + "f0"); g.addColorStop(.45, p[0] + "c8"); g.addColorStop(1, p[1] + "40");
    ctx.fillStyle = g; ctx.fill(); outline(ctx, Math.max(1, u * .025), p[1] + "aa");
    ctx.fillStyle = p[1] + "ee"; ctx.beginPath(); ctx.ellipse(k + flip * u * .03, cy - u * .2, u * .17, u * .2, 0, 0, TAU); ctx.fill(); // hood void
    const pulse = .7 + Math.sin(t * 6) * .3; glow(ctx, k + flip * u * .04, cy - u * .2, u * .32 * pulse, p[2], .9); // lens core
    ctx.fillStyle = p[3]; ctx.beginPath(); ctx.arc(k + flip * u * .04, cy - u * .2, u * .06, 0, TAU); ctx.fill();
    ctx.strokeStyle = p[2] + "cc"; ctx.lineWidth = Math.max(1, u * .02); ctx.beginPath(); ctx.arc(k + flip * u * .04, cy - u * .2, u * .11, t * 2, t * 2 + 4.2); ctx.stroke();
  },
  sunderjaw(ctx, q) {
    const { k, b, u, t, p, flip, e } = q;
    if (e.hidden) { // only the travelling mound shows
      ctx.fillStyle = p[1] + "cc"; ctx.beginPath(); ctx.ellipse(k, b - u * .05, u * .45, u * .16, 0, 0, TAU); ctx.fill();
      for (let i = 0; i < 6; i++) { const a = t * 3 + i; ctx.fillStyle = p[0] + "99"; ctx.fillRect(k + Math.cos(a) * u * .4, b - u * .12 - Math.abs(Math.sin(a * 1.7)) * u * .12, Math.max(2, u * .05), Math.max(2, u * .05)); }
      return;
    }
    shadowAt(ctx, k, b, u * .5, u * .14);
    for (let i = 2; i >= 1; i--) { // armoured trailing segments
      const sx = k - flip * u * .36 * i, sy = b - u * .3 + Math.sin(t * 4 + i) * u * .03;
      ctx.beginPath(); ctx.ellipse(sx, sy, u * (.3 - i * .04), u * (.24 - i * .03), 0, 0, TAU); ctx.fillStyle = shade(ctx, sx, sy, u * .3, p[0], p[1]); ctx.fill(); outline(ctx, Math.max(1, u * .03));
      ctx.strokeStyle = p[2] + "88"; ctx.lineWidth = Math.max(1, u * .02); ctx.beginPath(); ctx.arc(sx, sy, u * (.22 - i * .03), Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
    }
    const L = attackLimbs(e, q.state, PENTAGON_LIMBS), hx = k + flip * u * (.1 - .06 * L.d + .14 * L.h), hy = b - u * .38, open = q.state === "windup" || q.state === "attack" ? .3 + .55 * L.d + .25 * L.h : .25, rear = Math.atan2(0, -flip);
    ctx.beginPath(); ctx.ellipse(hx, hy, u * .46, u * .3, 0, 0, TAU); ctx.fillStyle = shade(ctx, hx, hy, u * .46, p[3], p[1]); ctx.fill(); outline(ctx, Math.max(1.5, u * .04)); // armoured head
    for (let r = 0; r < 4; r++) { const bx = hx - flip * u * (.28 - r * .12); ctx.strokeStyle = r % 2 ? p[1] + "cc" : p[1] + "88"; ctx.lineWidth = Math.max(1.5, u * .035); ctx.beginPath(); ctx.ellipse(bx, hy, u * .07, u * (.28 - Math.abs(r - 1.5) * .03), 0, Math.PI * .5, Math.PI * 1.5, flip < 0); ctx.stroke(); } // plating bands
    for (let i = 0; i < 4; i++) { const sx = hx - flip * u * (.32 - i * .14), sy = hy - u * .27; ctx.fillStyle = p[1]; ctx.beginPath(); ctx.moveTo(sx - u * .04, sy + u * .03); ctx.lineTo(sx - flip * u * .05, sy - u * .1); ctx.lineTo(sx + u * .04, sy + u * .03); ctx.fill(); } // dorsal spines
    const mx = hx + flip * u * .4, mr = u * (.13 * open + .06); // forward ring maw at the snout
    ctx.fillStyle = p[1]; ctx.beginPath(); ctx.ellipse(mx, hy + u * .02, mr * .7 + u * .04, mr + u * .05, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = "#1a0d0a"; ctx.beginPath(); ctx.ellipse(mx, hy + u * .02, mr * .6, mr, 0, 0, TAU); ctx.fill();
    for (let i = 0; i < 10; i++) { const a = i * TAU / 10 + t * .6; ctx.fillStyle = p[3]; ctx.beginPath(); ctx.moveTo(mx + Math.cos(a) * mr * .6, hy + u * .02 + Math.sin(a) * mr); ctx.lineTo(mx + Math.cos(a + .2) * mr * .25, hy + u * .02 + Math.sin(a + .2) * mr * .45); ctx.lineTo(mx + Math.cos(a + .4) * mr * .6, hy + u * .02 + Math.sin(a + .4) * mr); ctx.fill(); } // inward teeth
    glow(ctx, mx, hy, u * .22, p[2], .3);
    for (const dy of [-.1, .02]) { ctx.fillStyle = p[2]; ctx.fillRect(hx + flip * u * .16 - u * .05, hy + dy * u, u * .1, Math.max(1.5, u * .025)); } // heat-sense slits
    void rear;
  },
  // Canyon craters: an earth golem, packed clods with yellow sigil eyes (the Corridor Golem's kin); tunnelling, only its mound shows.
  earthGolem(ctx, q) {
    const { k, b, u, t, p, flip, e, state } = q;
    if (e.hidden) { // a travelling heave of clods
      ctx.fillStyle = p[1] + "cc"; ctx.beginPath(); ctx.ellipse(k, b - u * .04, u * .5, u * .17, 0, 0, TAU); ctx.fill();
      for (let i = 0; i < 7; i++) { const a = t * 2.4 + i * .9, r = u * (.18 + (i % 3) * .1); ctx.fillStyle = (i % 2 ? p[0] : p[3]) + "dd"; ctx.fillRect(k + Math.cos(a) * r - u * .05, b - u * .1 - Math.abs(Math.sin(a * 1.3)) * u * .14, u * .1, u * .08); }
      return;
    }
    const lean = state === "windup" ? -.12 : state === "attack" ? .18 : 0, bob = Math.sin(t * 3) * u * .02;
    shadowAt(ctx, k, b, u * .5, u * .15);
    for (const side of [-1, 1]) { ctx.fillStyle = shade(ctx, k + side * u * .16, b - u * .16, u * .2, p[0], p[1]); ctx.beginPath(); ctx.ellipse(k + side * u * .17, b - u * .12, u * .13, u * .14, 0, 0, TAU); ctx.fill(); outline(ctx, Math.max(1, u * .03)); } // stumpy legs
    const cx = k + flip * u * lean * .4, cy = b - u * .58 + bob;
    ctx.beginPath(); ctx.ellipse(cx, cy, u * .4, u * .36, 0, 0, TAU); ctx.fillStyle = shade(ctx, cx, cy, u * .45, p[3], p[1]); ctx.fill(); outline(ctx, Math.max(1.5, u * .04)); // the clod body
    for (let i = 0; i < 6; i++) { const a = i * 1.07 + 1, r = u * (.22 + (i % 2) * .08); ctx.fillStyle = (i % 2 ? p[0] : p[1]) + "88"; ctx.fillRect(cx + Math.cos(a) * r - u * .05, cy + Math.sin(a) * r * .8 - u * .04, u * .1, u * .07); } // embedded stones
    ctx.strokeStyle = p[1] + "aa"; ctx.lineWidth = Math.max(1, u * .02); ctx.beginPath(); ctx.moveTo(cx - u * .2, cy - u * .1); ctx.lineTo(cx - u * .05, cy + u * .05); ctx.lineTo(cx + u * .12, cy - u * .02); ctx.stroke(); // a crack
    const hx = cx + flip * u * .05, hy = cy - u * .38;
    ctx.beginPath(); ctx.ellipse(hx, hy, u * .2, u * .15, 0, 0, TAU); ctx.fillStyle = shade(ctx, hx, hy, u * .22, p[3], p[0]); ctx.fill(); outline(ctx, Math.max(1, u * .03)); // squat head
    const glowing = .75 + Math.sin(t * 5) * .25; glow(ctx, hx + flip * u * .04, hy, u * .22, p[2], .35 * glowing);
    ctx.fillStyle = p[2]; for (const dx of [-.08, .08]) ctx.fillRect(hx + flip * u * .03 + dx * u - u * .035, hy - u * .03, u * .07, u * .05); // sigil eyes
    const reach = state === "attack" ? .62 : state === "windup" ? .18 : .4;
    for (const side of [-1, 1]) { // great fists, the leading one thrown forward on the punch
      const lead = side === flip, fx = cx + side * u * (lead ? reach : .42), fy = cy + u * (lead && state === "windup" ? -.12 : .1), r = u * (lead ? .17 : .14);
      ctx.strokeStyle = p[1]; ctx.lineWidth = Math.max(2, u * .1); ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(cx + side * u * .28, cy - u * .06); ctx.lineTo(fx, fy); ctx.stroke();
      ctx.beginPath(); ctx.arc(fx, fy, r, 0, TAU); ctx.fillStyle = shade(ctx, fx, fy, r, p[3], p[1]); ctx.fill(); outline(ctx, Math.max(1, u * .03));
      if (lead && state === "attack") { ctx.strokeStyle = p[3] + "aa"; ctx.lineWidth = Math.max(1, u * .03); for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(fx - flip * u * (.2 + i * .08), fy - u * .1 + i * u * .1); ctx.lineTo(fx - flip * u * (.4 + i * .08), fy - u * .1 + i * u * .1); ctx.stroke(); } } // speed lines
    }
  },
  // Canyon craters: a crystal hermit crab, its shell a cracked geode glowing cyan.
  crystalCrab(ctx, q) {
    const { k, b, u, t, p, flip, state, e } = q, step = t * 11 * ((e.ai?.step ? 1 : .3));
    shadowAt(ctx, k, b, u * .42, u * .12);
    for (let i = 0; i < 3; i++) for (const side of [-1, 1]) { // six spindly legs
      const lx = k + side * u * (.14 + i * .07), ly = b - u * .18, kick = Math.sin(step + i * 2 + (side > 0 ? Math.PI : 0)) * u * .04;
      ctx.strokeStyle = p[0]; ctx.lineWidth = Math.max(1.5, u * .045); ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(lx + side * u * .14, ly - u * .05 + kick); ctx.lineTo(lx + side * u * .2, b - u * .02); ctx.stroke();
    }
    const sx = k - flip * u * .06, sy = b - u * .36; // the geode shell
    ctx.beginPath(); ctx.moveTo(sx - u * .3, sy + u * .16); ctx.lineTo(sx - u * .26, sy - u * .1); ctx.lineTo(sx - u * .1, sy - u * .28); ctx.lineTo(sx + u * .12, sy - u * .26); ctx.lineTo(sx + u * .28, sy - u * .06); ctx.lineTo(sx + u * .3, sy + u * .16); ctx.closePath();
    ctx.fillStyle = shade(ctx, sx, sy, u * .34, "#8a8378", "#3a3530"); ctx.fill(); outline(ctx, Math.max(1, u * .03));
    const pulse = .7 + Math.sin(t * 3) * .3; glow(ctx, sx + flip * u * .05, sy - u * .02, u * .34, p[2], .32 * pulse);
    for (let i = 0; i < 5; i++) { const cx = sx + (i - 2) * u * .1, h = u * (.26 + (i % 2) * .12 + (i === 2 ? .12 : 0)), w = u * .06; // crystals bursting from the crack
      ctx.beginPath(); ctx.moveTo(cx - w, sy + u * .02); ctx.lineTo(cx, sy - h); ctx.lineTo(cx + w, sy + u * .02); ctx.closePath(); ctx.fillStyle = i % 2 ? p[2] + "ee" : p[3] + "ee"; ctx.fill(); ctx.strokeStyle = p[1] + "88"; ctx.lineWidth = 1; ctx.stroke(); }
    const bx = k + flip * u * .2, by = b - u * .28; // the soft body peeking out, eyes on stalks
    ctx.beginPath(); ctx.ellipse(bx, by, u * .14, u * .1, 0, 0, TAU); ctx.fillStyle = shade(ctx, bx, by, u * .16, "#d88aa2", p[1]); ctx.fill(); outline(ctx, Math.max(1, u * .025));
    for (const dx of [-.04, .05]) { ctx.strokeStyle = p[0]; ctx.lineWidth = Math.max(1, u * .02); ctx.beginPath(); ctx.moveTo(bx + flip * u * dx, by - u * .06); ctx.lineTo(bx + flip * u * (dx + .02), by - u * .18); ctx.stroke(); ctx.fillStyle = "#16080e"; ctx.beginPath(); ctx.arc(bx + flip * u * (dx + .02), by - u * .19, u * .025, 0, TAU); ctx.fill(); }
    const open = state === "windup" ? .5 : state === "attack" ? .1 : .25;
    for (const [dy, big] of [[-.02, 1], [.1, 0]]) { // the pincers, one big
      const px = bx + flip * u * (.2 + big * .06), py = by + u * dy, r = u * (big ? .12 : .08);
      ctx.fillStyle = shade(ctx, px, py, r, "#e2a0b6", p[1]); ctx.beginPath(); ctx.ellipse(px, py, r, r * .7, 0, 0, TAU); ctx.fill(); outline(ctx, Math.max(1, u * .02));
      ctx.strokeStyle = p[1]; ctx.lineWidth = Math.max(1, u * .03); ctx.beginPath(); ctx.moveTo(px + flip * r * .6, py - r * open); ctx.lineTo(px + flip * r * 1.5, py - r * open * .4); ctx.moveTo(px + flip * r * .6, py + r * open * .5); ctx.lineTo(px + flip * r * 1.4, py + r * open * .2); ctx.stroke();
    }
  },
  graveLantern(ctx, q) {
    const { k, b, u, t, p } = q, sway = Math.sin(t * 1.8) * .12, top = b - u * (1.05 + Math.sin(t * 2.2) * .05);
    shadowAt(ctx, k, b, u * .22, u * .07, .3);
    ctx.strokeStyle = p[2] + "55"; ctx.lineWidth = Math.max(1, u * .025); ctx.setLineDash([u * .06, u * .05]); ctx.beginPath(); ctx.moveTo(k, top - u * .35); ctx.lineTo(k + sway * u, top); ctx.stroke(); ctx.setLineDash([]); // ghost chain
    const lx = k + sway * u, ly = top + u * .32;
    glow(ctx, lx, ly, u * .85, p[2], .38);
    ctx.save(); ctx.translate(lx, ly); ctx.rotate(sway * .6);
    ctx.fillStyle = p[1]; ctx.beginPath(); ctx.moveTo(-u * .12, -u * .34); ctx.lineTo(u * .12, -u * .34); ctx.lineTo(u * .2, -u * .22); ctx.lineTo(-u * .2, -u * .22); ctx.fill(); // cap
    ctx.beginPath(); ctx.moveTo(-u * .2, -u * .22); ctx.lineTo(u * .2, -u * .22); ctx.lineTo(u * .24, u * .2); ctx.lineTo(-u * .24, u * .2); ctx.closePath();
    const glass = ctx.createLinearGradient(0, -u * .22, 0, u * .2); glass.addColorStop(0, p[3] + "aa"); glass.addColorStop(.5, p[2] + "dd"); glass.addColorStop(1, p[2] + "55"); ctx.fillStyle = glass; ctx.fill(); outline(ctx, Math.max(1.5, u * .035), p[1]);
    for (const x of [-.12, 0, .12]) { ctx.strokeStyle = p[0]; ctx.lineWidth = Math.max(1, u * .025); ctx.beginPath(); ctx.moveTo(x * u, -u * .22); ctx.lineTo(x * u * 1.2, u * .2); ctx.stroke(); } // cage bars
    const flame = .8 + Math.sin(t * 9) * .2; ctx.fillStyle = p[3]; ctx.beginPath(); ctx.moveTo(0, -u * .12 * flame); ctx.quadraticCurveTo(u * .09, u * .04, 0, u * .1); ctx.quadraticCurveTo(-u * .09, u * .04, 0, -u * .12 * flame); ctx.fill();
    ctx.fillStyle = "#0e140c"; ctx.beginPath(); ctx.arc(-u * .04, 0, u * .018, 0, TAU); ctx.arc(u * .04, 0, u * .018, 0, TAU); ctx.fill(); // face in the flame
    ctx.fillStyle = p[1]; ctx.fillRect(-u * .22, u * .2, u * .44, u * .06);
    for (const x of [-.18, .18]) { ctx.strokeStyle = p[0] + "cc"; ctx.lineWidth = Math.max(1, u * .015); ctx.beginPath(); ctx.moveTo(x * u, u * .26); ctx.lineTo(x * u + Math.sin(t * 3 + x * 9) * u * .05, u * .5); ctx.stroke(); glow(ctx, x * u + Math.sin(t * 3 + x * 9) * u * .05, u * .52, u * .07, p[2], .8); } // censers
    ctx.restore();
    const curse = q.e.pack?.stillT || 0; if (curse > .3) { ctx.strokeStyle = p[2] + "cc"; ctx.lineWidth = Math.max(1, u * .03); ctx.beginPath(); ctx.arc(lx, ly, u * .5, -Math.PI / 2, -Math.PI / 2 + TAU * Math.min(1, curse / 1.25)); ctx.stroke(); }
  },
  riftLynx(ctx, q) {
    const { k, b, u, t, p, flip, e } = q, run = (e.ai?.step || 0) * Math.PI, L = attackLimbs(e, q.state, PENTAGON_LIMBS);
    shadowAt(ctx, k, b, u * .38, u * .1);
    for (let i = 1; i <= 2; i++) { ctx.globalAlpha = .18 / i; drawLynxBody(ctx, k - flip * u * .18 * i, b, u, t, p, flip, run, L.d, L.h); } // afterimages
    ctx.globalAlpha = 1; drawLynxBody(ctx, k, b, u, t, p, flip, run, L.d, L.h);
  },
  siegeBeetle(ctx, q) {
    const { k, b, u, t, p, flip, state } = q, step = t * 7;
    shadowAt(ctx, k, b, u * .55, u * .15);
    for (let i = 0; i < 3; i++) for (const side of [-1, 1]) { // six legs
      const lx = k + (i - 1) * u * .26, ly = b - u * .18, phase = Math.sin(step + i * 2 + (side > 0 ? Math.PI : 0)) * u * .05;
      ctx.strokeStyle = p[1]; ctx.lineWidth = Math.max(2, u * .06); ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(lx, ly - u * .08); ctx.lineTo(lx + side * u * .05 + phase, ly + u * .08 * side + u * .05); ctx.stroke();
    }
    const bx = k, by = b - u * .38;
    ctx.beginPath(); ctx.ellipse(bx, by, u * .52, u * .34, 0, 0, TAU); ctx.fillStyle = shade(ctx, bx, by, u * .52, p[3], p[1]); ctx.fill(); outline(ctx, Math.max(1.5, u * .04));
    ctx.strokeStyle = p[1]; ctx.lineWidth = Math.max(1, u * .03); ctx.beginPath(); ctx.moveTo(bx, by - u * .34); ctx.lineTo(bx, by + u * .34); ctx.stroke(); // elytra seam
    for (const side of [-1, 1]) for (let r = 0; r < 3; r++) { ctx.fillStyle = p[2] + "44"; ctx.beginPath(); ctx.arc(bx + side * u * (.18 + r * .1), by - u * .06 + r * u * .08, u * .035, 0, TAU); ctx.fill(); } // rivets
    const L = attackLimbs(q.e, state, PENTAGON_LIMBS), mortar = q.e?.pack?.attack === "mortarVolley", recoil = state === "attack" ? Math.sin(t * 20) * u * .03 + (mortar ? u * .08 * L.h : 0) : 0, tx = bx - flip * u * .05, ty = by - u * .28; // mortar tube
    ctx.save(); ctx.translate(tx, ty); ctx.rotate(-flip * (.5 + (mortar ? .3 * L.d - .15 * L.h : 0)));
    ctx.fillStyle = shade(ctx, 0, -u * .1, u * .2, "#7a7068", "#201c19"); ctx.fillRect(-u * .1, -u * .38 + recoil, u * .2, u * .38); ctx.strokeStyle = "#0b0a0d"; ctx.lineWidth = Math.max(1, u * .03); ctx.strokeRect(-u * .1, -u * .38 + recoil, u * .2, u * .38);
    ctx.fillStyle = "#14100d"; ctx.beginPath(); ctx.ellipse(0, -u * .38 + recoil, u * .1, u * .04, 0, 0, TAU); ctx.fill();
    if (state !== "idle") glow(ctx, 0, -u * .4, u * .25, p[2], .6);
    ctx.restore();
    for (const side of [-1, 1]) glow(ctx, bx + side * u * .32, by + u * .12, u * .1, p[2], .7); // vents
    const hx = bx + flip * u * .48, hy = by + u * .05; ctx.beginPath(); ctx.ellipse(hx, hy, u * .18, u * .15, 0, 0, TAU); ctx.fillStyle = shade(ctx, hx, hy, u * .18, p[0], p[1]); ctx.fill(); outline(ctx, Math.max(1, u * .03));
    eye(ctx, hx + flip * u * .07, hy - u * .03, u * .03, p[2]);
    for (const side of [-1, 1]) { ctx.strokeStyle = p[3]; ctx.lineWidth = Math.max(1, u * .03); ctx.beginPath(); ctx.moveTo(hx + flip * u * .14, hy + side * u * .05); const jaw = mortar ? 0 : .1 * L.d - .07 * L.h; ctx.quadraticCurveTo(hx + flip * u * (.28 + .06 * L.h), hy + side * u * (.12 + jaw), hx + flip * u * (.22 + .08 * L.h), hy + side * u * (.02 + jaw)); ctx.stroke(); } // mandibles
  },
  veilSpinner(ctx, q) {
    const { k, b, u, t, p, flip, e } = q, step = t * 9, lift = e.hopLift ? e.hopLift * u : 0, cy = b - u * .42 - lift, L = attackLimbs(e, q.state, PENTAGON_LIMBS);
    shadowAt(ctx, k, b, u * .45 * (1 - lift / (u * 2)), u * .12);
    ctx.lineCap = "round";
    for (let i = 0; i < 4; i++) for (const side of [-1, 1]) { // eight jointed legs
      const a0 = (i - 1.5) * .45, phase = Math.sin(step + i * 1.6 + (side > 0 ? 1.6 : 0)) * .18, fore = side === flip && i < 2 ? 1 : 0, kx = k + side * u * (.32 + i * .03), ky = cy - u * (.28 - i * .1) + phase * u * .3 - fore * u * (.22 * L.d + .05 * L.h);
      ctx.strokeStyle = p[1]; ctx.lineWidth = Math.max(2, u * .05); ctx.beginPath(); ctx.moveTo(k + side * u * .08, cy + a0 * u * .1); ctx.lineTo(kx, ky); ctx.lineTo(kx + side * u * (.18 + fore * .14 * L.h), b - lift * .3 - (i % 2) * u * .02 - fore * u * .34 * L.d); ctx.stroke();
      ctx.strokeStyle = p[3] + "55"; ctx.lineWidth = Math.max(1, u * .015); ctx.beginPath(); ctx.moveTo(kx - side * u * .02, ky); ctx.lineTo(kx + side * u * .12, ky + u * .08); ctx.stroke();
    }
    const ax = k - flip * u * .2, ay = cy + u * .02; ctx.beginPath(); ctx.ellipse(ax, ay, u * .3, u * .25, 0, 0, TAU); ctx.fillStyle = shade(ctx, ax, ay, u * .3, p[0], p[1]); ctx.fill(); outline(ctx, Math.max(1, u * .03)); // abdomen
    ctx.fillStyle = p[3] + "cc"; ctx.beginPath(); ctx.moveTo(ax, ay - u * .16); ctx.lineTo(ax + u * .06, ay); ctx.lineTo(ax, ay + u * .14); ctx.lineTo(ax - u * .06, ay); ctx.fill(); // hourglass mark
    ctx.fillStyle = p[4] || p[3]; ctx.fillRect(ax - u * .02, ay - u * .04, u * .04, u * .08);
    const hx = k + flip * u * .12, hy = cy - u * .02; ctx.beginPath(); ctx.ellipse(hx, hy, u * .17, u * .15, 0, 0, TAU); ctx.fillStyle = shade(ctx, hx, hy, u * .17, p[0], p[1]); ctx.fill(); outline(ctx, Math.max(1, u * .03));
    for (let i = 0; i < 6; i++) { const ex = hx + flip * u * .05 + ((i % 3) - 1) * u * .045, ey = hy - u * .05 + Math.floor(i / 3) * u * .04; ctx.fillStyle = p[3] === undefined ? "#ff6b8a" : (q.p[3]); ctx.fillStyle = "#ff6b8a"; ctx.beginPath(); ctx.arc(ex, ey, u * (i < 3 ? .022 : .014), 0, TAU); ctx.fill(); }
    glow(ctx, hx + flip * u * .05, hy - u * .03, u * .12, "#ff6b8a", .35);
  },
  strataEel(ctx, q) {
    const { k, b, u, t, p, flip, e } = q, n = 5, cy = b - u * .3;
    if (!e.phasing) shadowAt(ctx, k, b, u * .5, u * .1, .4);
    const pts = []; for (let i = 0; i < n; i++) pts.push({ x: k - flip * u * .26 * i, y: cy + Math.sin(t * 6 - i * .9) * u * .09 });
    for (let i = n - 1; i >= 0; i--) {
      const q2 = pts[i], r = u * (.24 - i * .025);
      ctx.beginPath(); ctx.ellipse(q2.x, q2.y, r * 1.15, r, 0, 0, TAU); ctx.fillStyle = shade(ctx, q2.x, q2.y, r, p[0], p[1]); ctx.fill(); outline(ctx, Math.max(1, u * .025));
      glow(ctx, q2.x, q2.y + r * .5, r * .55, p[2], .55); // photophores
      if (i < n - 1) { ctx.strokeStyle = p[2] + "77"; ctx.lineWidth = Math.max(1, u * .02); ctx.beginPath(); ctx.moveTo(q2.x, q2.y - r); ctx.lineTo(q2.x - flip * r * .5, q2.y - r * 1.5); ctx.stroke(); } // dorsal fin rays
    }
    const h = pts[0]; ctx.beginPath(); ctx.moveTo(h.x + flip * u * .42, h.y); ctx.quadraticCurveTo(h.x + flip * u * .2, h.y - u * .26, h.x - flip * u * .05, h.y - u * .18); ctx.lineTo(h.x - flip * u * .05, h.y + u * .18); ctx.quadraticCurveTo(h.x + flip * u * .2, h.y + u * .24, h.x + flip * u * .42, h.y); ctx.closePath();
    ctx.fillStyle = shade(ctx, h.x + flip * u * .1, h.y, u * .3, p[3], p[0]); ctx.fill(); outline(ctx, Math.max(1.5, u * .03));
    ctx.strokeStyle = "#08201f"; ctx.lineWidth = Math.max(1, u * .025); ctx.beginPath(); ctx.moveTo(h.x + flip * u * .42, h.y); ctx.lineTo(h.x + flip * u * .12, h.y + u * .04); ctx.stroke(); // jawline
    eye(ctx, h.x + flip * u * .2, h.y - u * .07, u * .035, p[2]);
  },
  // The Void Walker: a Wayfarer-sized traveller, not an armoured boss. Its 0.80-unit body matches the player's
  // hood-to-boot height at scale 1. The small galaxy within the hood hints at its rends; attacks live outside the
  // body, so casting never turns into a giant weapon or a punching animation. Cloth/face detail remains provisional.
  voidWalker(ctx, q) {
    const { k, b, u, p, flip, e, state } = q, s0 = e.pack, quiet = !!e.reduceMotion, t = quiet ? 0 : q.t;
    const dash = !!e.voidDashing || s0?.phase === "dash", teleport = Number(e.voidTeleport) > 0 || s0?.phase === "teleport";
    const boat = !!e.marine, casting = state !== "idle" && !dash && !teleport, moving = !boat && !casting && !dash && !teleport && Math.hypot(s0?.vel?.x || 0, s0?.vel?.y || 0) > .12;
    const stride = quiet || !moving ? 0 : Math.sin(t * 8) * .035, breath = quiet || dash || teleport ? 0 : Math.sin(t * 2) * .006;
    const cloth = p[0] || "#494256", dark = p[1] || "#18151f", violet = p[2] || "#ad7df2", pale = p[3] || "#e5d7ff";
    const X = x => k + flip * x * u, Y = y => b + y * u, lw = Math.max(.65, u * .009);
    const poly = (pts, fill, edge) => { ctx.beginPath(); ctx.moveTo(X(pts[0]), Y(pts[1])); for (let i = 2; i < pts.length; i += 2) ctx.lineTo(X(pts[i]), Y(pts[i + 1])); ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); if (edge) { ctx.strokeStyle = edge; ctx.lineWidth = lw; ctx.stroke(); } };
    if (boat) drawWalkerSkiff(ctx, q); else shadowAt(ctx, k, b + u * .025, u * .26, u * .075, teleport ? .23 : .45);
    if (teleport) {
      // A narrow rend behind the traveller: the silhouette remains legible as it slips through.
      glow(ctx, k, Y(-.36), u * .5, violet, quiet ? .22 : .3);
      ctx.fillStyle = "#100a1bcc"; ctx.strokeStyle = violet + "bb"; ctx.lineWidth = Math.max(1, u * .015);
      ctx.beginPath(); ctx.ellipse(k, Y(-.36), u * .23, u * .42, -.08 * flip, 0, TAU); ctx.fill(); ctx.stroke();
      if (!quiet) for (let i = 0; i < 9; i++) { const a = i * 2.399 + t * .4, r = u * (.22 + (i % 3) * .025); ctx.fillStyle = i % 3 ? violet + "77" : pale; ctx.fillRect(k + Math.cos(a) * r, Y(-.36) + Math.sin(a) * u * .38, Math.max(.8, u * .012), Math.max(.8, u * .012)); }
    } else if (casting) glow(ctx, k, Y(-.5), u * .42, violet, state === "windup" ? .19 : .27);
    ctx.save();
    if (teleport) ctx.globalAlpha *= .64;
    if (dash) { ctx.translate(k, b); ctx.transform(1, 0, -flip * .24, 1, 0, 0); ctx.translate(-k, -b); }
    // Familiar Wayfarer proportions: two visible boots beneath a short, split traveller's coat.
    poly([-.19, -.12 - stride, -.075, -.12 - stride, -.07, .04 - stride, -.2, .04 - stride], "#14121b", "#09080d");
    poly([.075, -.12 + stride, .18, -.12 + stride, .2, .04 + stride, .07, .04 + stride], "#1f1b29", "#09080d");
    poly([-.215, -.565 + breath, .205, -.565 + breath, .22, -.09, .075, -.075, .01, -.15, -.055, -.075, -.22, -.09], dark, "#0d0b14");
    // Layered cloth, not segmented plates. The left fold keeps the silhouette readable on dim dungeon floors.
    poly([-.215, -.565 + breath, -.055, -.54 + breath, -.075, -.13, -.19, -.1], cloth);
    poly([-.055, -.54 + breath, .205, -.565 + breath, .17, -.12, .015, -.15], shade(ctx, k, Y(-.4), u * .38, "#373044", dark));
    ctx.strokeStyle = violet + "88"; ctx.lineWidth = Math.max(.8, u * .012); ctx.beginPath(); ctx.moveTo(X(-.2), Y(-.12)); ctx.lineTo(X(-.08), Y(-.1)); ctx.moveTo(X(.045), Y(-.12)); ctx.lineTo(X(.18), Y(-.11)); ctx.stroke();
    // Quiet sleeves stay at its sides even while casting: the rends do the attacking.
    poly([-.21, -.51 + breath, -.15, -.48 + breath, -.18, -.29, -.245, -.3], "#302a3d", "#13101c");
    poly([.17, -.5 + breath, .23, -.49 + breath, .25, -.3, .18, -.29], "#252032", "#13101c");
    poly([.19, -.31, .25, -.31, .245, -.26, .205, -.26], "#171022");
    // Hood top and boots span exactly the same 0.80 tile as the ordinary main character.
    poly([-.18, -.76 + breath, .14, -.76 + breath, .19, -.7 + breath, .18, -.48 + breath, -.17, -.48 + breath, -.2, -.66 + breath], cloth, "#15101f");
    poly([-.18, -.76 + breath, -.04, -.735 + breath, -.105, -.68 + breath, -.145, -.52 + breath, -.18, -.49 + breath, -.2, -.66 + breath], "#5c526f");
    poly([-.04, -.735 + breath, .14, -.76 + breath, .19, -.7 + breath, .145, -.65 + breath], "#655878");
    const face = () => { ctx.beginPath(); ctx.moveTo(X(-.105), Y(-.69 + breath)); ctx.lineTo(X(.125), Y(-.69 + breath)); ctx.lineTo(X(.13), Y(-.54 + breath)); ctx.lineTo(X(-.105), Y(-.535 + breath)); ctx.closePath(); };
    face(); ctx.fillStyle = "#090615"; ctx.fill();
    ctx.save(); face(); ctx.clip();
    // A slanted nebula with tiny stars, not a pair of glowing eyes or a visor.
    const nebula = ctx.createLinearGradient(X(-.1), Y(-.69), X(.14), Y(-.53)); nebula.addColorStop(0, "#140e30"); nebula.addColorStop(.45, "#68419b"); nebula.addColorStop(.57, "#ba91eb"); nebula.addColorStop(.7, "#382355"); nebula.addColorStop(1, "#090615");
    ctx.fillStyle = nebula; ctx.fillRect(k - u * .16, Y(-.7 + breath), u * .32, u * .18);
    ctx.fillStyle = "#0a081575"; ctx.beginPath(); ctx.ellipse(X(.03), Y(-.615 + breath), u * .065, u * .04, -.5 * flip, 0, TAU); ctx.fill();
    for (const [x, y, r] of [[-.075, -.657, .006], [.095, -.665, .009], [.055, -.568, .006], [-.055, -.56, .004]]) { ctx.fillStyle = pale; ctx.beginPath(); ctx.arc(X(x), Y(y + breath), Math.max(.45, u * r), 0, TAU); ctx.fill(); }
    ctx.restore();
    ctx.strokeStyle = violet + (casting ? "dd" : "77"); ctx.lineWidth = Math.max(.7, u * .009); ctx.beginPath(); ctx.moveTo(X(-.105), Y(-.69 + breath)); ctx.lineTo(X(.125), Y(-.69 + breath)); ctx.lineTo(X(.13), Y(-.54 + breath)); ctx.stroke();
    // One small clasp, never a breastplate/core. Its hue ties the traveller to the cosmic effects.
    poly([.015, -.505 + breath, .038, -.485 + breath, .015, -.46 + breath, -.006, -.485 + breath], violet);
    if (teleport && !quiet) { ctx.strokeStyle = pale + "88"; ctx.lineWidth = Math.max(.8, u * .008); for (let i = 0; i < 4; i++) { const y = -.19 - i * .13, shift = Math.sin(t * 6 + i * 1.8) * .035; ctx.beginPath(); ctx.moveTo(X(-.22 + shift), Y(y)); ctx.lineTo(X(.2 + shift), Y(y - .015)); ctx.stroke(); } }
    ctx.restore();
    if (boat) drawWalkerSkiff(ctx, q, true);
  },
  // The Listener (release 138): a cloaked figure shaped like the Wayfarer, its face a violet void; hidden it fades.
  listener(ctx, q) {
    if (q.e.watcherBoss || q.e.watcherReflection) return drawWatcherBody(ctx, q); // the Watcher's arc, step 7 (a listener body, drawn as the Watcher's own: the eye, the Reader, the Swordsman; Tim 2026-12-30: its reflections as glass walkers, never the Listener's robe)
    if (q.e.morphWorm) return drawMorphWorm(ctx, q); // release 385
    if (q.e.listenerPhase === "walled" && q.e.morphScaled) return drawMorphling(ctx, q); // release 385: the Morphling
    const { k, b, u, t, p, flip, state, e } = q, sway = Math.sin(t * 3) * u * .03, walled = e.listenerPhase === "walled";
    if (e.untargetable) ctx.globalAlpha *= e.mirrorDodge ? .45 : .25;
    const field = e.mirrorField ? MIRROR_BUILDS.fields[e.mirrorField] : null; // a reflection's build (listener-mirror.ts MIRROR_BUILDS): its field's glow
    glow(ctx, k, b - u * .55, u * .9, field && e.mirrorField !== "none" ? field.tint : p[2], .22 + .08 * Math.sin(t * 5));
    if (e.mirrorDodge && t > 0) { ctx.strokeStyle = p[2] + "66"; ctx.lineWidth = Math.max(1, u * .05); for (let i = 0; i < 4; i++) { const yy = b - u * (.2 + i * .2); ctx.beginPath(); ctx.moveTo(k - flip * u * .25, yy); ctx.lineTo(k - flip * u * (.9 + i * .12), yy); ctx.stroke(); } } // the Dodge Pop's streak
    shadowAt(ctx, k, b, u * .38, u * .1);
    ctx.beginPath(); ctx.moveTo(k - u * (walled ? .42 : .3), b - u * .02); ctx.lineTo(k - u * .2, b - u * .85 + sway); ctx.lineTo(k + u * .2, b - u * .85 + sway); ctx.lineTo(k + u * (walled ? .42 : .3), b - u * .02); ctx.closePath();
    ctx.fillStyle = shade(ctx, k, b - u * .45, u * .45, p[0], p[1]); ctx.fill(); outline(ctx, Math.max(1.5, u * .035));
    ctx.beginPath(); ctx.arc(k, b - u * .95 + sway, u * .19, 0, TAU); ctx.fillStyle = p[1]; ctx.fill(); outline(ctx, Math.max(1, u * .03), p[2] + "aa");
    ctx.fillStyle = p[2]; ctx.beginPath(); ctx.ellipse(k + flip * u * .03, b - u * .94 + sway, u * .1, u * .06, 0, 0, TAU); ctx.fill();
    if (e.mirrorBuild) { // a reflection's build, legible at a glance: its field's sash and ring, its lean in its width (Might broad, Finesse lean)
      const tint = field?.tint || p[2], wide = e.mirrorLean === "might" ? 1.18 : e.mirrorLean === "finesse" ? .85 : 1;
      ctx.strokeStyle = tint + "99"; ctx.lineWidth = Math.max(1, u * .04); ctx.beginPath(); ctx.ellipse(k, b, u * .42 * wide, u * .12, 0, 0, TAU); ctx.stroke();
      ctx.fillStyle = tint; ctx.beginPath(); ctx.moveTo(k - u * .27 * wide, b - u * .5); ctx.lineTo(k + u * .27 * wide, b - u * .62); ctx.lineTo(k + u * .27 * wide, b - u * .52); ctx.lineTo(k - u * .27 * wide, b - u * .4); ctx.closePath(); ctx.fill(); outline(ctx, Math.max(1, u * .015));
      if (e.mirrorLean === "focus") { ctx.fillStyle = tint; ctx.beginPath(); ctx.arc(k, b - u * .95 + sway - u * .26, u * .05, 0, TAU); ctx.fill(); } } // Focus: a mote over its hood
    drawMirrorWeapon(ctx, e.mirrorWeapon ? MIRROR_BUILDS.weapons[e.mirrorWeapon]?.look : "blade", k, b, u * (e.mirrorBuild ? 1.25 : 1), flip, state === "windup", p[3], field?.tint || p[2]);
    if (walled) { ctx.strokeStyle = "#0d0b14"; ctx.lineWidth = Math.max(1, u * .03); for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(k - u * .3, b - u * (.15 + i * .18)); ctx.lineTo(k + u * .3, b - u * (.15 + i * .18)); ctx.stroke(); } }
  },
  // The Questing Beast (release 116): a hunched, horned, winged brute. Spines are pale when fresh, black when it is
  // enraged (below half health); a spent volley leaves its back bare for a moment.
  // Release 187 (Tim): a lean, muscular hunter drawn with its own detailed recipe rather than the pack's ellipses. Side
  // view in body units (x forward, y up from the ground): deep chest, tucked waist, heavy haunches, long jointed legs
  // with a stride, an angular horned skull, folded membrane wings, a spined back and tail, and a furnace core that
  // flares while it winds up or fires. Enraged, its veins burn.
  questingBeast(ctx, q) {
    const { k, b, u, t, p, flip, state, e } = q, enraged = e.hp <= e.maxHp * .5, rear = state === "windup", attacking = state === "attack";
    const vel = e.pack?.vel, moving = !vel || Math.hypot(vel.x, vel.y) > .15, casting = e.pack?.attack === "qbSpiral" || e.pack?.attack === "qbBarrage";
    const crouch = rear ? .07 : 0, step = t * (enraged ? 9 : 7), stride = moving ? .42 : .08;
    const X = (x) => k + flip * x * u, Y = (y) => b - (y - crouch * (y > .3 ? 1 : 0)) * u, P = (x, y) => [X(x), Y(y)];
    const hide = p[0], dark = p[1], ember = p[2], bone = p[3], lw = Math.max(1, u * .018);
    const smooth = (pts, widths, fill, line) => { // a limb as round-capped strokes: one dark pass for the outline, one in the fill
      ctx.lineCap = "round"; ctx.lineJoin = "round";
      for (const pass of [0, 1]) for (let i = 0; i < pts.length - 1; i++) { ctx.beginPath(); ctx.moveTo(...pts[i]); ctx.lineTo(...pts[i + 1]); ctx.lineWidth = (widths[i] + widths[i + 1]) / 2 * u + (pass ? 0 : line * 2); ctx.strokeStyle = pass ? fill : "#0b0a0dcc"; ctx.stroke(); }
      ctx.lineCap = "butt"; ctx.lineJoin = "miter";
    };
    const muscle = (a, c, rx, ry, fill, near) => { const mx = (a[0] + c[0]) / 2, my = (a[1] + c[1]) / 2, ang = Math.atan2(c[1] - a[1], c[0] - a[0]), len = Math.hypot(c[0] - a[0], c[1] - a[1]) / 2 + rx * u * .3; ctx.beginPath(); ctx.ellipse(mx, my, len, ry * u, ang, 0, TAU); ctx.fillStyle = fill; ctx.fill(); if (near) { ctx.beginPath(); ctx.ellipse(mx - flip * u * .02, my - u * .02, len * .7, ry * u * .45, ang, Math.PI * .9, Math.PI * 1.9); ctx.strokeStyle = "#ffffff18"; ctx.lineWidth = Math.max(1, u * .025); ctx.stroke(); } };
    const claws = (paw) => { ctx.fillStyle = "#0a090c"; for (let c = 0; c < 3; c++) { const x = paw[0] + flip * (c - .5) * u * .03, y = paw[1]; ctx.beginPath(); ctx.moveTo(x, y - u * .03); ctx.quadraticCurveTo(x + flip * u * .06, y - u * .02, x + flip * u * .075, y + u * .02); ctx.lineTo(x + flip * u * .015, y); ctx.closePath(); ctx.fill(); } };
    const leg = (hipX, hipY, phase, fore, near) => { // jointed leg: muscled upper part, lean shin, digitigrade foot
      const sw = Math.sin(step + phase) * stride, lift = Math.max(0, Math.cos(step + phase)) * stride * .18, up = fore && rear ? .16 : 0;
      const hip = P(hipX, hipY), a1 = (fore ? .12 : -.4) + sw, a2 = (fore ? -.08 : .6) + sw * .5;
      const j1 = [hip[0] + flip * Math.sin(a1) * u * (fore ? .34 : .32), hip[1] + Math.cos(a1) * u * (fore ? .34 : .32) - up * u];
      const j2 = [j1[0] + flip * Math.sin(a2) * u * (fore ? .32 : .3), j1[1] + Math.cos(a2) * u * (fore ? .32 : .3) - lift * u];
      const paw = [j2[0] + flip * u * (fore ? .06 : .02), Math.min(b - u * .01, j2[1] + u * (fore ? .12 : .2))];
      const base = near ? hide : dark, low = near ? "#26232b" : "#100e13";
      smooth([hip, j1, j2, paw], fore ? [.14, .1, .07, .06] : [.16, .1, .07, .06], low, lw);
      muscle(hip, j1, fore ? .14 : .2, fore ? .085 : .12, near ? grad(ctx, hip[0], hip[1] - u * .1, j1[0], j1[1], [[0, hide], [.55, hide], [1, low]]) : base, near);
      if (near) { ctx.strokeStyle = "#ffffff22"; ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(hip[0] - flip * u * .06, hip[1] - u * .02); ctx.quadraticCurveTo((hip[0] + j1[0]) / 2 + flip * u * .06, (hip[1] + j1[1]) / 2, j1[0] + flip * u * .02, j1[1]); ctx.stroke(); ctx.strokeStyle = "#0b0a0d66"; ctx.beginPath(); ctx.moveTo(j1[0], j1[1]); ctx.lineTo(j2[0] + flip * u * .02, j2[1]); ctx.stroke(); if (enraged) { ctx.strokeStyle = ember + "bb"; ctx.beginPath(); ctx.moveTo(hip[0], hip[1] + u * .05); ctx.quadraticCurveTo((hip[0] + j1[0]) / 2 - flip * u * .03, (hip[1] + j1[1]) / 2, j1[0], j1[1]); ctx.lineTo(j2[0], j2[1]); ctx.stroke(); } }
      claws(paw);
    };
    const grad = (c, x0, y0, x1, y1, stops) => { const g = c.createLinearGradient(x0, y0, x1, y1); for (const [o, col] of stops) g.addColorStop(o, col); return g; };
    // aura and shadow
    glow(ctx, X(.1), Y(.8), u * (enraged ? 1.35 : 1.05), ember, (enraged ? .22 : .1) + .05 * Math.sin(t * 9));
    shadowAt(ctx, k, b, u * .9, u * .14);
    // far-side legs, darker
    leg(.36, .83, Math.PI, true, false); leg(-.42, .86, 0, false, false);
    // tail: long, sinuous, continuously tapering, ending in a bone blade
    { const pts = []; for (let i = 0; i <= 10; i++) { const f = i / 10, sway = Math.sin(step * .5 - f * 2.6) * .14 * f; pts.push(P(-.6 - f * .9, .82 + f * .22 - f * f * .5 + sway)); }
      const w = (i) => (.12 - i * .009) * u; ctx.lineCap = "round";
      for (const pass of [0, 1]) for (let i = 0; i < 10; i++) { ctx.beginPath(); ctx.moveTo(...pts[i]); ctx.lineTo(...pts[i + 1]); ctx.lineWidth = Math.max(1.5, w(i) + (pass ? 0 : lw * 2)); ctx.strokeStyle = pass ? (i < 4 ? hide : dark) : "#0b0a0dcc"; ctx.stroke(); }
      for (let i = 2; i < 9; i += 2) { const q = pts[i]; ctx.beginPath(); ctx.moveTo(q[0] - flip * u * .02, q[1] - w(i) / 2); ctx.lineTo(q[0] - flip * u * .07, q[1] - w(i) / 2 - u * .07); ctx.lineTo(q[0] + flip * u * .02, q[1] - w(i) / 2); ctx.closePath(); ctx.fillStyle = dark; ctx.fill(); }
      const tip = pts[10], prev = pts[9], ang = Math.atan2(tip[1] - prev[1], tip[0] - prev[0]);
      ctx.save(); ctx.translate(tip[0], tip[1]); ctx.rotate(ang); ctx.beginPath(); ctx.moveTo(0, -u * .05); ctx.quadraticCurveTo(u * .14, -u * .08, u * .24, 0); ctx.quadraticCurveTo(u * .14, u * .03, 0, u * .04); ctx.closePath(); ctx.fillStyle = grad(ctx, 0, 0, u * .24, 0, [[0, "#3a3540"], [1, enraged ? ember : bone]]); ctx.fill(); outline(ctx, lw); ctx.restore(); ctx.lineCap = "butt"; }
    // far wing, folded
    const wingLift = rear ? .38 : Math.sin(step * .35) * .04;
    const wing = (dx, near) => { // folded bat wing: arm and finger bones over a scalloped membrane
      const spread = Math.max(0, wingLift - .05), root = P(.18 + dx, 1.0), elbow = P(-.06 + dx, 1.22 + wingLift), wrist = P(-.42 + dx - spread * .5, 1.18 + wingLift * 1.3), fingers = [P(-.6 + dx - spread * 1.1, 1.06 + wingLift * .9), P(-.46 + dx - spread * .9, .98 + spread * .3), P(-.24 + dx - spread * .3, .97)];
      ctx.beginPath(); ctx.moveTo(...root); ctx.lineTo(...elbow); ctx.lineTo(...wrist); ctx.lineTo(...fingers[0]);
      let last = fingers[0]; for (const f of [...fingers.slice(1), root]) { const mx = (last[0] + f[0]) / 2, my = (last[1] + f[1]) / 2 - u * .06; ctx.quadraticCurveTo(mx, my, ...f); last = f; } ctx.closePath();
      ctx.fillStyle = near ? grad(ctx, elbow[0], elbow[1], fingers[1][0], fingers[1][1], [[0, "#4a4352b0"], [1, ember + "40"]]) : "#14111880"; ctx.fill(); outline(ctx, lw);
      ctx.lineCap = "round"; ctx.strokeStyle = near ? "#2a2630" : "#151217"; ctx.lineWidth = Math.max(1.5, u * .035); ctx.beginPath(); ctx.moveTo(...root); ctx.lineTo(...elbow); ctx.lineTo(...wrist); ctx.stroke();
      ctx.lineWidth = Math.max(1, u * .018); for (const f of fingers) { ctx.beginPath(); ctx.moveTo(...wrist); ctx.lineTo(...f); ctx.stroke(); }
      ctx.fillStyle = bone; ctx.beginPath(); ctx.moveTo(wrist[0], wrist[1]); ctx.lineTo(wrist[0] - flip * u * .02, wrist[1] - u * .09); ctx.lineTo(wrist[0] + flip * u * .03, wrist[1] - u * .01); ctx.fill(); ctx.lineCap = "butt"; };
    wing(.06, false);
    // body: deep chest, tucked waist, heavy haunch
    const body = () => { ctx.beginPath(); ctx.moveTo(...P(-.64, .74)); ctx.bezierCurveTo(X(-.66), Y(.98), X(-.46), Y(1.04), X(-.3), Y(.96)); ctx.bezierCurveTo(X(-.12), Y(.88), X(.06), Y(.9), X(.24), Y(1.0)); ctx.bezierCurveTo(X(.36), Y(1.07), X(.5), Y(1.04), X(.58), Y(.96)); ctx.bezierCurveTo(X(.68), Y(.86), X(.66), Y(.66), X(.5), Y(.56)); ctx.bezierCurveTo(X(.36), Y(.48), X(.2), Y(.56), X(.04), Y(.66)); ctx.bezierCurveTo(X(-.12), Y(.72), X(-.24), Y(.6), X(-.42), Y(.6)); ctx.bezierCurveTo(X(-.58), Y(.6), X(-.64), Y(.66), X(-.64), Y(.74)); ctx.closePath(); };
    body(); ctx.fillStyle = grad(ctx, X(0), Y(1.06), X(0), Y(.5), [[0, hide], [.45, hide], [1, dark]]); ctx.fill(); outline(ctx, Math.max(1.5, u * .025));
    ctx.save(); body(); ctx.clip();
    ctx.strokeStyle = "#ffffff26"; ctx.lineWidth = Math.max(1, u * .03); ctx.beginPath(); ctx.moveTo(X(-.62), Y(.92)); ctx.bezierCurveTo(X(-.4), Y(1.04), X(-.1), Y(.86), X(.26), Y(1.0)); ctx.bezierCurveTo(X(.4), Y(1.05), X(.52), Y(1.02), X(.6), Y(.94)); ctx.stroke(); // rim light along the back
    ctx.strokeStyle = "#0a090c55"; ctx.lineWidth = Math.max(1, u * .02);
    ctx.beginPath(); ctx.arc(X(.36), Y(.8), u * .2, Math.PI * .55, Math.PI * 1.35); ctx.stroke(); // shoulder mass
    ctx.beginPath(); ctx.arc(X(-.42), Y(.8), u * .22, -Math.PI * .4, Math.PI * .45); ctx.stroke(); // haunch mass
    for (let i = 0; i < 4; i++) { const x = .06 + i * .08; ctx.beginPath(); ctx.moveTo(X(x), Y(.84)); ctx.quadraticCurveTo(X(x - .05), Y(.7), X(x - .02), Y(.6)); ctx.stroke(); } // ribs over a lean flank
    ctx.strokeStyle = "#ffffff14"; ctx.beginPath(); ctx.arc(X(.36), Y(.82), u * .14, Math.PI * 1.1, Math.PI * 1.6); ctx.stroke(); ctx.beginPath(); ctx.arc(X(-.42), Y(.84), u * .15, Math.PI * 1.15, Math.PI * 1.7); ctx.stroke();
    if (enraged) { ctx.strokeStyle = ember + "99"; ctx.lineWidth = Math.max(1, u * .015); for (const [x0, y0, x1, y1] of [[-.5, .78, -.2, .68], [.2, .66, .45, .78], [-.1, .8, .15, .74]]) { ctx.beginPath(); ctx.moveTo(X(x0), Y(y0)); ctx.quadraticCurveTo(X((x0 + x1) / 2), Y((y0 + y1) / 2 + .05), X(x1), Y(y1)); ctx.stroke(); } }
    ctx.restore();
    // furnace core in the chest
    { const hot = rear || casting, beat = .5 + .5 * Math.sin(t * (hot ? 22 : 6)), cx = X(.46), cy = Y(.72);
      glow(ctx, cx, cy, u * (hot ? .5 : .24), ember, hot ? .8 : .45);
      ctx.strokeStyle = ember + "dd"; ctx.lineWidth = Math.max(1, u * .015); for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + t * 1.5; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.quadraticCurveTo(cx + Math.cos(a + .4) * u * .08, cy + Math.sin(a + .4) * u * .06, cx + Math.cos(a) * u * .15, cy + Math.sin(a) * u * .1); ctx.stroke(); }
      ctx.fillStyle = hot ? "#fff6e0" : "#ffb59a"; ctx.beginPath(); ctx.arc(cx, cy, u * (.035 + beat * (hot ? .04 : .015)), 0, TAU); ctx.fill(); }
    // spines down the back, longest over the shoulders
    for (let i = 0; i < 15; i++) { const f = i / 14, x = .44 - f * 1.0, y = f < .7 ? 1.0 - Math.sin(f * 4.2) * .06 + (f > .55 ? .02 : 0) : .96, h = (.22 - Math.abs(f - .25) * .18) * (i % 2 ? .75 : 1), base = P(x, y);
      ctx.beginPath(); ctx.moveTo(base[0] - flip * u * .03, base[1]); ctx.quadraticCurveTo(X(x - .05), Y(y + h * .6), X(x - .09), Y(y + h)); ctx.lineTo(base[0] + flip * u * .035, base[1]); ctx.closePath(); ctx.fillStyle = grad(ctx, base[0], base[1], X(x - .09), Y(y + h), [[0, dark], [.7, enraged ? dark : "#3a3540"], [1, enraged ? ember : bone]]); ctx.fill(); outline(ctx, Math.max(.8, u * .012)); }
    // near-side legs
    leg(-.4, .82, Math.PI, false, true); leg(.38, .8, 0, true, true);
    // neck and head: long neck, angular skull, horns, jaw that opens to show the fire
    const headDrop = rear ? -.08 : attacking ? -.04 : Math.sin(step * .5) * .015, jaw = rear || attacking ? .07 : .015;
    const hx = (x) => X(x), hy = (y) => Y(y + headDrop);
    ctx.beginPath(); ctx.moveTo(X(.44), Y(1.0)); ctx.bezierCurveTo(X(.58), Y(1.12), hx(.7), hy(1.16), hx(.8), hy(1.12)); ctx.lineTo(hx(.84), hy(.96)); ctx.bezierCurveTo(X(.72), Y(.86), X(.64), Y(.74), X(.58), Y(.68)); ctx.closePath(); ctx.fillStyle = grad(ctx, X(.5), Y(1.1), X(.6), Y(.7), [[0, hide], [1, dark]]); ctx.fill(); outline(ctx, lw);
    ctx.strokeStyle = "#0a090c66"; ctx.lineWidth = lw; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(X(.6 + i * .06), Y(1.06 - i * .01)); ctx.lineTo(X(.64 + i * .06), Y(.84 - i * .02)); ctx.stroke(); }
    // lower jaw
    ctx.beginPath(); ctx.moveTo(hx(.8), hy(1.0)); ctx.lineTo(hx(1.08), hy(.97 - jaw)); ctx.lineTo(hx(1.02), hy(.92 - jaw)); ctx.lineTo(hx(.82), hy(.92)); ctx.closePath(); ctx.fillStyle = dark; ctx.fill(); outline(ctx, lw);
    if (jaw > .03) glow(ctx, hx(.98), hy(.98 - jaw / 2), u * .12, ember, .8);
    // skull: wedge from the brow to a narrow muzzle
    ctx.beginPath(); ctx.moveTo(hx(.74), hy(1.2)); ctx.lineTo(hx(.92), hy(1.24)); ctx.bezierCurveTo(hx(1.02), hy(1.2), hx(1.12), hy(1.1), hx(1.16), hy(1.03)); ctx.lineTo(hx(1.1), hy(1.0)); ctx.lineTo(hx(.82), hy(1.0)); ctx.bezierCurveTo(hx(.74), hy(1.04), hx(.7), hy(1.12), hx(.74), hy(1.2)); ctx.closePath();
    ctx.fillStyle = grad(ctx, hx(.8), hy(1.24), hx(.9), hy(.98), [[0, hide], [.6, hide], [1, dark]]); ctx.fill(); outline(ctx, Math.max(1.2, u * .022));
    ctx.strokeStyle = "#ffffff22"; ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(hx(.78), hy(1.2)); ctx.lineTo(hx(1.1), hy(1.07)); ctx.stroke(); // muzzle ridge highlight
    ctx.fillStyle = bone; for (let i = 0; i < 5; i++) { const x = .86 + i * .05; ctx.beginPath(); ctx.moveTo(hx(x), hy(1.0)); ctx.lineTo(hx(x + .015), hy(.955)); ctx.lineTo(hx(x + .03), hy(1.0)); ctx.fill(); }
    // brow ridge and slit eye
    ctx.fillStyle = dark; ctx.beginPath(); ctx.moveTo(hx(.84), hy(1.17)); ctx.lineTo(hx(.98), hy(1.16)); ctx.lineTo(hx(.92), hy(1.12)); ctx.closePath(); ctx.fill();
    glow(ctx, hx(.92), hy(1.12), u * .1, ember, .7); ctx.fillStyle = "#fff1d8"; ctx.beginPath(); ctx.ellipse(hx(.92), hy(1.12), u * .03, u * .012, 0, 0, TAU); ctx.fill(); ctx.fillStyle = ember; ctx.fillRect(hx(.92) - u * .004, hy(1.12) - u * .012, u * .008, u * .024);
    // horns: thick at the brow, swept back over the skull, ridged, tips turning up
    for (const near of [false, true]) { const o = near ? 0 : .05, by0 = near ? 0 : .02;
      ctx.beginPath(); ctx.moveTo(hx(.86 - o), hy(1.24 + by0)); ctx.bezierCurveTo(hx(.74 - o), hy(1.36 + by0), hx(.56 - o), hy(1.4 + by0), hx(.4 - o), hy(1.5 + by0)); ctx.bezierCurveTo(hx(.36 - o), hy(1.53 + by0), hx(.34 - o), hy(1.5 + by0), hx(.38 - o), hy(1.46 + by0)); ctx.bezierCurveTo(hx(.52 - o), hy(1.34 + by0), hx(.64 - o), hy(1.25 + by0), hx(.76 - o), hy(1.19 + by0)); ctx.closePath();
      ctx.fillStyle = near ? grad(ctx, hx(.84), hy(1.22), hx(.38), hy(1.5), [[0, "#2a2530"], [.55, "#8c8478"], [1, bone]]) : "#1c1920"; ctx.fill(); outline(ctx, lw);
      if (near) { ctx.strokeStyle = "#0b0a0d77"; ctx.lineWidth = Math.max(.8, u * .012); for (let i = 1; i <= 4; i++) { const f = i / 5, x = .82 - f * .38, y = 1.22 + f * .24; ctx.beginPath(); ctx.moveTo(hx(x), hy(y - .03)); ctx.lineTo(hx(x - .025), hy(y + .04)); ctx.stroke(); } } }
    // near wing over the shoulder
    wing(0, true);
    if (enraged) { glow(ctx, hx(.92), hy(1.12), u * .16, ember, .5); }
  },
  thunderhorn(ctx, q) {
    const { k, b, u, t, p, flip, state, e } = q, stunned = e.pack?.phase === "stunned", step = t * 6, charging = e.pack?.attack === "ramCharge" && e.pack.phase === "active";
    shadowAt(ctx, k, b, u * .6, u * .15);
    for (const lx of [-.32, -.12, .14, .32]) { const ph = Math.sin(step * (charging ? 2.2 : 1) + lx * 10) * u * .05; ctx.fillStyle = shade(ctx, k + lx * u, b - u * .2, u * .2, p[0], p[1]); ctx.fillRect(k + lx * u - u * .065, b - u * .34, u * .13, u * .3 + ph); ctx.fillStyle = "#16110d"; ctx.fillRect(k + lx * u - u * .075, b - u * .06 + ph, u * .15, u * .07); }
    const bx = k - flip * u * .05, by = b - u * .6; // shaggy body
    ctx.beginPath(); ctx.ellipse(bx, by, u * .55, u * .34, 0, 0, TAU); ctx.fillStyle = shade(ctx, bx, by, u * .55, p[0], p[1]); ctx.fill(); outline(ctx, Math.max(1.5, u * .04));
    ctx.strokeStyle = p[1] + "aa"; ctx.lineWidth = Math.max(1, u * .02); for (let i = 0; i < 9; i++) { const x = bx - u * .45 + i * u * .11; ctx.beginPath(); ctx.moveTo(x, by - u * .3); ctx.lineTo(x - flip * u * .04, by - u * .12); ctx.stroke(); }
    const L = attackLimbs(e, state, PENTAGON_LIMBS), hx = bx + flip * u * (.5 - .08 * L.d + .16 * L.h), hy = by + u * .05 + (charging ? u * .08 : 0) + u * (.1 * L.d - .05 * L.h); // lowered head when charging; drawn back, then the horns driven in
    ctx.beginPath(); ctx.ellipse(hx, hy, u * .24, u * .22, 0, 0, TAU); ctx.fillStyle = shade(ctx, hx, hy, u * .24, p[0], p[1]); ctx.fill(); outline(ctx, Math.max(1, u * .035));
    for (const side of [-1, 1]) { // great curled horns
      ctx.beginPath(); ctx.moveTo(hx - flip * u * .05, hy - u * .12); ctx.bezierCurveTo(hx - flip * u * .3, hy - u * .5 * (side > 0 ? 1 : .8), hx + flip * u * .35, hy - u * .5, hx + flip * u * .38, hy - u * (side > 0 ? .12 : .02));
      ctx.lineWidth = Math.max(3, u * .1); ctx.strokeStyle = shade(ctx, hx, hy - u * .3, u * .3, p[3], "#5c4a2e"); ctx.stroke();
    }
    ctx.strokeStyle = p[2] + (state === "windup" ? "ff" : "66"); ctx.lineWidth = Math.max(1, u * .025); ctx.beginPath(); ctx.moveTo(hx, hy - u * .3); ctx.lineTo(hx + flip * u * .08, hy - u * .2); ctx.lineTo(hx - flip * u * .02, hy - u * .12); ctx.stroke(); // arc between horns
    if (state === "windup" || charging) glow(ctx, hx + flip * u * .2, hy - u * .25, u * .35, p[2], .45);
    eye(ctx, hx + flip * u * .12, hy - u * .02, u * .03, stunned ? "#9aa0ff" : p[2]);
    if (stunned) for (let i = 0; i < 3; i++) { const a = t * 5 + i * TAU / 3; ctx.fillStyle = "#fff1c2"; ctx.beginPath(); ctx.arc(hx + Math.cos(a) * u * .25, hy - u * .45 + Math.sin(a) * u * .06, u * .04, 0, TAU); ctx.fill(); }
  },
  mirrorShade(ctx, q) {
    const { k, b, u, t, p, flip, e } = q, sway = Math.sin(t * 2) * u * .03, top = b - u * 1.05;
    shadowAt(ctx, k, b, u * .28, u * .08);
    ctx.beginPath(); ctx.moveTo(k + sway, top + u * .25); ctx.lineTo(k + u * .3, b - u * .05); ctx.lineTo(k - u * .3, b - u * .05); ctx.closePath(); // long coat
    const coat = ctx.createLinearGradient(k - u * .3, 0, k + u * .3, 0); coat.addColorStop(0, p[1]); coat.addColorStop(.5, p[0]); coat.addColorStop(1, p[1]); ctx.fillStyle = coat; ctx.fill(); outline(ctx, Math.max(1, u * .03));
    for (let i = 0; i < 4; i++) { ctx.strokeStyle = ["#ff9ee8", "#9ee9ff", "#fff19e", "#b6ff9e"][i] + "88"; ctx.lineWidth = Math.max(1, u * .015); ctx.beginPath(); ctx.moveTo(k + u * (.3 - i * .01), b - u * .05); ctx.lineTo(k + sway + u * .02, top + u * .27); ctx.stroke(); } // prismatic edge
    const fx = k + sway, fy = top + u * .12; // cracked mirror mask
    ctx.beginPath(); ctx.ellipse(fx, fy, u * .17, u * .21, 0, 0, TAU); const mask = ctx.createLinearGradient(fx - u * .17, fy - u * .2, fx + u * .17, fy + u * .2); mask.addColorStop(0, "#ffffff"); mask.addColorStop(.4, p[2]); mask.addColorStop(.6, "#8a95a8"); mask.addColorStop(1, "#f0f6ff"); ctx.fillStyle = mask; ctx.fill(); outline(ctx, Math.max(1, u * .03));
    ctx.strokeStyle = "#2a2f3a"; ctx.lineWidth = Math.max(1, u * .015); ctx.beginPath(); ctx.moveTo(fx - u * .05, fy - u * .2); ctx.lineTo(fx + u * .02, fy - u * .02); ctx.lineTo(fx - u * .08, fy + u * .1); ctx.moveTo(fx + u * .02, fy - u * .02); ctx.lineTo(fx + u * .13, fy + u * .05); ctx.stroke();
    ctx.fillStyle = "#11141b"; ctx.beginPath(); ctx.ellipse(fx - u * .06, fy - u * .03, u * .03, u * .02, 0, 0, TAU); ctx.ellipse(fx + u * .06, fy - u * .03, u * .03, u * .02, 0, 0, TAU); ctx.fill();
    // Pentagon limb pass: the arm turns about the shoulder (raised and held in the windup, levelled and thrust on the cut).
    const L = attackLimbs(e, q.state, PENTAGON_LIMBS), th = flip * (.14 * L.h - 1.15 * L.d), rc = Math.cos(th), rs = Math.sin(th), sx0 = k + flip * u * .15, sy0 = top + u * .45, push = flip * u * .12 * L.h;
    const ex0 = flip * u * .3, ey0 = u * .1 + Math.sin(t * 3) * u * .03, bx0 = flip * u * .3, by0 = u * .1, tx0 = flip * u * .7, ty0 = u * .17;
    ctx.strokeStyle = p[0]; ctx.lineWidth = Math.max(2, u * .045); ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(sx0 + push, sy0); ctx.lineTo(sx0 + push + ex0 * rc - ey0 * rs, sy0 + ex0 * rs + ey0 * rc); ctx.stroke(); // blade arm
    ctx.strokeStyle = "#f4fbff"; ctx.lineWidth = Math.max(1, u * .025); ctx.beginPath(); ctx.moveTo(sx0 + push + bx0 * rc - by0 * rs, sy0 + bx0 * rs + by0 * rc); ctx.lineTo(sx0 + push + tx0 * rc - ty0 * rs, sy0 + tx0 * rs + ty0 * rc); ctx.stroke();
    if (e.illusion) { ctx.strokeStyle = "#dff3ff55"; ctx.lineWidth = 1; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(k - u * .25, top + u * (.4 + i * .2) + Math.sin(t * 9 + i) * u * .02); ctx.lineTo(k + u * .25, top + u * (.42 + i * .2)); ctx.stroke(); } }
  },
  cinderSeraph(ctx, q) {
    const { k, b, u, t, p, e } = q, hover = u * (.45 + Math.sin(t * 2.4) * .06), cy = b - hover - u * .45, beat = Math.sin(t * 8) * .25, L = attackLimbs(e, q.state, PENTAGON_LIMBS);
    shadowAt(ctx, k, b, u * .4, u * .12, .45);
    glow(ctx, k, cy, u * 1.1, p[2], .3);
    for (let pair = 0; pair < 3; pair++) for (const side of [-1, 1]) { // six ember wings
      const a = side * (.55 + pair * .55 + beat * (1 - pair * .3) - .45 * L.d + .6 * L.h), len = u * (.85 - pair * .12);
      ctx.save(); ctx.translate(k, cy); ctx.rotate(-Math.PI / 2 + a);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(len * .35, -u * .18, len, 0); ctx.quadraticCurveTo(len * .45, u * .12, 0, 0);
      const wing = ctx.createLinearGradient(0, 0, len, 0); wing.addColorStop(0, p[3] + "ff"); wing.addColorStop(.5, p[2] + "dd"); wing.addColorStop(1, p[0] + "22"); ctx.fillStyle = wing; ctx.fill();
      ctx.strokeStyle = p[1] + "88"; ctx.lineWidth = Math.max(1, u * .015); ctx.stroke(); ctx.restore();
    }
    ctx.beginPath(); ctx.ellipse(k, cy, u * .16, u * .26, 0, 0, TAU); ctx.fillStyle = shade(ctx, k, cy, u * .26, p[3], p[0]); ctx.fill(); outline(ctx, Math.max(1, u * .03)); // body
    ctx.beginPath(); ctx.arc(k, cy - u * .3, u * .13, 0, TAU); ctx.fillStyle = shade(ctx, k, cy - u * .3, u * .13, "#fff8e0", p[2]); ctx.fill(); outline(ctx, Math.max(1, u * .025)); // mask
    ctx.fillStyle = p[1]; ctx.fillRect(k - u * .07, cy - u * .32, u * .14, u * .025);
    for (let i = 0; i < 10; i++) { const a = t * 1.4 + i * TAU / 10, r = u * .3; ctx.fillStyle = "#e9e3d6"; ctx.save(); ctx.translate(k + Math.cos(a) * r, cy - u * .3 + Math.sin(a) * r * .35); ctx.rotate(a); ctx.beginPath(); ctx.moveTo(0, -u * .05); ctx.lineTo(u * .015, 0); ctx.lineTo(0, u * .05); ctx.lineTo(-u * .015, 0); ctx.fill(); ctx.restore(); } // halo of knives
    for (let i = 0; i < 4; i++) { const ex = k + Math.sin(t * 3 + i * 2) * u * .3, ey = cy + u * .3 + ((t * 40 + i * 25) % 30) / 30 * u * .6; ctx.fillStyle = p[2] + "cc"; ctx.fillRect(ex, ey, Math.max(2, u * .03), Math.max(2, u * .03)); } // falling embers
    if (e.aloft) { ctx.globalAlpha = .45; }
  },
  // ---- dungeon-only grotesques
  weepingSaint(ctx, q) {
    const { k, b, u, t, p, e } = q, stone = e.watched, top = b - u * 1.35, sway = stone ? 0 : Math.sin(t * 7) * u * .02, L = attackLimbs(e, q.state, PENTAGON_LIMBS), hdx = q.flip * u * .3 * L.h, hdy = u * (.1 * L.h - .22 * L.d);
    shadowAt(ctx, k, b, u * .26, u * .07);
    ctx.beginPath(); ctx.moveTo(k + sway, top + u * .18); ctx.bezierCurveTo(k + u * .3, top + u * .5, k + u * .26, b - u * .3, k + u * .34, b - u * .02);
    for (let i = 4; i >= -4; i--) ctx.lineTo(k + i * u * .085, b - u * (.02 + (i % 2 ? .05 : 0)));
    ctx.bezierCurveTo(k - u * .26, b - u * .3, k - u * .3, top + u * .5, k + sway, top + u * .18); ctx.closePath(); // long veil
    const veil = ctx.createLinearGradient(k, top, k, b); veil.addColorStop(0, stone ? "#9b968d" : p[2]); veil.addColorStop(1, stone ? "#5d5953" : p[1]); ctx.fillStyle = veil; ctx.fill(); outline(ctx, Math.max(1, u * .025));
    ctx.strokeStyle = stone ? "#4a4743aa" : "#00000055"; ctx.lineWidth = Math.max(1, u * .015); for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(k + i * u * .05 + sway, top + u * .35); ctx.lineTo(k + i * u * .1, b - u * .05); ctx.stroke(); } // folds
    const hx = k + sway, hy = top + u * .2;
    ctx.fillStyle = stone ? "#8e8a83" : "#d8cfc0"; ctx.beginPath(); ctx.ellipse(hx, hy, u * .13, u * .17, 0, 0, TAU); ctx.fill(); outline(ctx, Math.max(1, u * .02)); // hooded head
    for (const side of [-1, 1]) { // long-fingered hands over the face
      ctx.fillStyle = stone ? "#9a958d" : "#e6ddd0"; const spread = side * u * .07 * L.d + hdx; ctx.beginPath(); ctx.ellipse(hx + side * u * .05 + spread, hy + u * .03 + hdy, u * .06, u * .09, side * .3, 0, TAU); ctx.fill();
      ctx.strokeStyle = stone ? "#6f6b65" : "#b9ab98"; ctx.lineWidth = Math.max(1, u * .012); for (let f = 0; f < 4; f++) { ctx.beginPath(); ctx.moveTo(hx + side * u * (.02 + f * .02) + spread, hy + u * .1 + hdy); ctx.lineTo(hx + side * u * (.01 + f * .025) + spread, hy - u * (.12 + (f % 2) * .03) + hdy); ctx.stroke(); }
    }
    if (!stone) { ctx.fillStyle = p[3]; for (const side of [-1, 1]) { ctx.beginPath(); ctx.moveTo(hx + side * u * .045, hy + u * .08); ctx.lineTo(hx + side * u * .05, hy + u * .22); ctx.lineWidth = 1; ctx.strokeStyle = p[3]; ctx.stroke(); } } // weeping trails
    if (stone) { ctx.strokeStyle = "#3a3734"; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(hx - u * .08, hy - u * .1); ctx.lineTo(hx - u * .02, hy + u * .05); ctx.lineTo(hx + u * .06, hy + u * .02); ctx.stroke(); }
  },
  amalgam(ctx, q) {
    const { k, b, u, t, p } = q, breathe = 1 + Math.sin(t * 2.4) * .04, cy = b - u * .45, L = attackLimbs(q.e, q.state, PENTAGON_LIMBS);
    shadowAt(ctx, k, b, u * .62, u * .16);
    for (let i = 0; i < 7; i++) { // fused bodies
      const a = i * TAU / 7 + t * .2, r = u * .3, x = k + Math.cos(a) * r * 1.1, y = cy + Math.sin(a) * r * .6;
      ctx.beginPath(); ctx.ellipse(x, y, u * .24 * breathe, u * .2 * breathe, a, 0, TAU); ctx.fillStyle = shade(ctx, x, y, u * .24, p[2], p[0]); ctx.fill(); outline(ctx, Math.max(1, u * .02), "#2a0f12aa");
    }
    ctx.beginPath(); ctx.ellipse(k, cy, u * .42 * breathe, u * .34 * breathe, 0, 0, TAU); ctx.fillStyle = shade(ctx, k, cy, u * .42, p[2], p[1]); ctx.fill(); outline(ctx, Math.max(1.5, u * .03));
    const faces = [[-.18, -.1], [.15, -.14], [0, .08], [-.1, .16], [.2, .1]];
    for (const [fx, fy] of faces) { // faces pressing out of the mass
      const x = k + fx * u, y = cy + fy * u;
      ctx.fillStyle = "#e9c8bd"; ctx.beginPath(); ctx.ellipse(x, y, u * .07, u * .085, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = "#1a0a0c"; ctx.beginPath(); ctx.arc(x - u * .025, y - u * .015, u * .012, 0, TAU); ctx.arc(x + u * .025, y - u * .015, u * .012, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.ellipse(x, y + u * .035, u * .02, u * .025 * (1 + Math.sin(t * 3 + fx * 9) * .5), 0, 0, TAU); ctx.fill();
    }
    for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + Math.sin(t + i) * .2; ctx.strokeStyle = "#d8b0a6"; ctx.lineWidth = Math.max(1.5, u * .035); ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(k + Math.cos(a) * u * .35, cy + Math.sin(a) * u * .25); const fr = Math.cos(a) * q.flip > .2 ? 1 : 0; ctx.lineTo(k + Math.cos(a) * u * .62 + fr * q.flip * u * (.28 * L.h - .08 * L.d), b - u * .05 + Math.sin(t * 4 + i) * u * .02 - fr * u * (.38 * L.d + .08 * L.h)); ctx.stroke(); } // grasping arms
  },
  // Release 235: the Morphing Blob. A translucent mound of living ooze whose outline never holds still; nuclei and a few
  // suspended eyes drift inside it, bubbles rise and burst, drips pool at its edge; tendrils lash out along their lanes.
  morphingBlob(ctx, q) {
    const { k, b, u, t, p, flip, state, e } = q, R = u * .62, cy = b - R * .6, s0 = e.pack, enraged = e.hp <= e.maxHp * .5;
    const wob = (a) => 1 + .07 * Math.sin(3 * a + t * 2.1) + .05 * Math.sin(5 * a - t * 3.2) + .035 * Math.sin(7 * a + t * 1.4) + (state === "windup" ? .04 * Math.sin(t * 22) : 0);
    shadowAt(ctx, k, b + u * .02, R * 1.15, R * .3, .5);
    for (let i = 0; i < 7; i++) { const a = i * TAU / 7 + .3, d = R * (1.02 + .1 * Math.sin(t * 1.3 + i)); ctx.fillStyle = p[1] + "cc"; ctx.beginPath(); ctx.ellipse(k + Math.cos(a) * d, b - u * .02 + Math.sin(a) * R * .12, R * .12, R * .05, 0, 0, TAU); ctx.fill(); } // drips pooled at its edge
    // Tendrils: coiled stubs while it winds up, then lashing out along each lane and drawing back.
    const lash = s0?.attack === "blobTendrils" && s0.data?.dirs;
    if (lash) {
      const scale = Math.max(.6, Number(e.scale) || 1), tile = u / scale, L = (BLOB.tendrilLength + (Number(e.bodyRadius) || .4) * .6) * tile;
      const out = s0.phase === "windup" ? .12 : Math.max(0, Math.min(1, (s0.t || 0) / .3)) * .95 + .05;
      for (const [i, d] of s0.data.dirs.entries()) {
        const sx = k + d.x * R * .7, sy = cy + d.y * R * .45, len = L * out, segs = 10;
        ctx.lineCap = "round";
        for (const pass of [0, 1]) { ctx.beginPath(); ctx.moveTo(sx, sy);
          for (let j = 1; j <= segs; j++) { const f = j / segs, wave = Math.sin(f * 7 + t * 14 + i) * u * .06 * (1 - f), x = sx + d.x * len * f - d.y * wave, y = sy + d.y * len * f * .75 + d.x * wave; ctx.lineTo(x, y); }
          ctx.strokeStyle = pass ? p[0] + "ee" : p[1]; ctx.lineWidth = (pass ? .09 : .13) * u; ctx.stroke(); }
        ctx.fillStyle = p[3] + "aa"; for (let j = 2; j < 9; j += 2) { const f = j / 10; ctx.beginPath(); ctx.arc(sx + d.x * len * f, sy + d.y * len * f * .75, u * .018, 0, TAU); ctx.fill(); } // suckers
      }
    }
    // The body: one wobbling outline, flat where it meets the ground.
    ctx.beginPath();
    for (let i = 0; i <= 48; i++) { const a = i / 48 * TAU, r = R * wob(a), x = k + Math.cos(a) * r, y = Math.min(b, cy + Math.sin(a) * r * .78); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
    ctx.closePath();
    const g = ctx.createRadialGradient(k - R * .35, cy - R * .45, R * .05, k, cy, R * 1.2); g.addColorStop(0, p[3] + "f2"); g.addColorStop(.3, p[0] + "e6"); g.addColorStop(.8, p[1] + "e0"); g.addColorStop(1, p[1] + "f5");
    ctx.fillStyle = g; ctx.fill(); outline(ctx, Math.max(1, u * .02), p[1] + "cc");
    ctx.save(); ctx.clip();
    glow(ctx, k, cy + R * .25, R * .9, p[1], .45); // the dark heart of the mass
    for (let i = 0; i < 6; i++) { // nuclei drifting inside
      const a = i * 2.3 + t * (.3 + i * .05), x = k + Math.cos(a) * R * .45 * Math.sin(t * .4 + i), y = cy + Math.sin(a * 1.3) * R * .3;
      glow(ctx, x, y, R * .2, p[2], enraged ? .4 : .25); ctx.fillStyle = p[1] + "aa"; ctx.beginPath(); ctx.ellipse(x, y, R * .08, R * .06, a, 0, TAU); ctx.fill(); ctx.strokeStyle = p[2] + "88"; ctx.lineWidth = 1; ctx.stroke();
    }
    for (let i = 0; i < 3; i++) { // eyes sunk in the ooze, turning toward the Wayfarer: lime irises, slit pupils, veined
      const x = k + (i - 1) * R * .44 + Math.sin(t * .7 + i * 2) * R * .06, y = cy - R * (.1 - .1 * Math.abs(i - 1)) + Math.cos(t * .9 + i) * R * .05, er = R * (i === 1 ? .1 : .07), blink = Math.max(.15, Math.abs(Math.sin(t * .5 + i * 1.9)) > .985 ? .15 : 1);
      ctx.fillStyle = "#e4dcc0b8"; ctx.beginPath(); ctx.ellipse(x, y, er, er * .8 * blink, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = "#a0303060"; ctx.lineWidth = 1; for (let v = 0; v < 3; v++) { const va = v * 2.1 + i; ctx.beginPath(); ctx.moveTo(x + Math.cos(va) * er, y + Math.sin(va) * er * .8); ctx.quadraticCurveTo(x + Math.cos(va + .3) * er * .6, y + Math.sin(va + .3) * er * .5, x + Math.cos(va) * er * .45, y + Math.sin(va) * er * .4); ctx.stroke(); }
      ctx.fillStyle = enraged ? "#ff6a3a" : p[2]; ctx.beginPath(); ctx.ellipse(x + flip * er * .3, y, er * .5, er * .55 * blink, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = "#0a0c04"; ctx.beginPath(); ctx.ellipse(x + flip * er * .33, y, er * .1, er * .45 * blink, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = "#ffffff99"; ctx.beginPath(); ctx.arc(x + flip * er * .1 - er * .25, y - er * .3, er * .12, 0, TAU); ctx.fill();
    }
    ctx.fillStyle = p[0] + "38"; ctx.fillRect(k - R * 1.3, cy - R * 1.3, R * 2.6, R * 2.6); // a film of ooze over everything inside, so the eyes sit in it
    for (let i = 0; i < 9; i++) { const f = (t * .35 + i * .113) % 1, x = k + Math.sin(i * 2.7 + t * .5) * R * .7 * (1 - f * .3), y = cy + R * .45 - f * R * 1.1, r = R * (.025 + .03 * (i % 3) / 2); ctx.strokeStyle = p[3] + Math.round((1 - f) * 160).toString(16).padStart(2, "0"); ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke(); } // rising bubbles
    ctx.restore();
    ctx.strokeStyle = p[3] + "aa"; ctx.lineWidth = Math.max(1, u * .03); ctx.lineCap = "round"; ctx.beginPath(); ctx.ellipse(k - R * .25, cy - R * .42, R * .32, R * .14, -.35, Math.PI * 1.05, Math.PI * 1.6); ctx.stroke(); // wet highlight
    ctx.fillStyle = p[3] + "cc"; ctx.beginPath(); ctx.ellipse(k - R * .42, cy - R * .38, R * .05, R * .03, -.4, 0, TAU); ctx.fill();
    if (state === "windup" && (s0?.attack === "blobGasJet" || s0?.attack === "blobGasCloud")) for (let i = 0; i < 5; i++) glow(ctx, k + Math.sin(t * 3 + i * 1.3) * R * .5, cy - R * (.6 + ((t * 1.5 + i * .2) % 1) * .6), R * .3, "#c8e85a", .3); // gas gathering
  },
  // Release 237: the Tremor Worm. Under the ground, a mound of heaving earth; up, a ringed column of sand-coloured armour
  // standing out of a hole of broken ground, its head a round maw ringed with teeth and lit from deep in the throat, small
  // tentacles writhing at its lips (lashing out along their lanes when it strikes). It drinks the air with its maw wide.
  tremorWorm(ctx, q) {
    const { k, b, u, t, p, flip, e, state } = q, s0 = e.pack, W = s0?.worm, rising = s0?.attack === "wormRise";
    if (e.hidden || (rising && e.untargetable)) { // travelling under the ground, or about to burst up: heaving earth
      const R = u * .55, heave = rising && s0.phase === "erupt" ? 1.3 : 1;
      ctx.fillStyle = p[1] + "aa"; ctx.beginPath(); ctx.ellipse(k, b - u * .04, R * heave, R * .32 * heave, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = p[0] + "cc"; ctx.beginPath(); ctx.ellipse(k, b - u * .1 * heave, R * .8 * heave, R * .24 * heave, 0, Math.PI, TAU); ctx.fill();
      ctx.strokeStyle = "#140c06cc"; ctx.lineWidth = Math.max(1, u * .015); for (let i = 0; i < 6; i++) { const a = i * 1.05 + .3; ctx.beginPath(); ctx.moveTo(k, b - u * .08); ctx.lineTo(k + Math.cos(a) * R * .55 * heave, b - u * .08 + Math.sin(a) * R * .18 * heave); ctx.lineTo(k + Math.cos(a + .2) * R * .9 * heave, b - u * .06 + Math.sin(a + .2) * R * .28 * heave); ctx.stroke(); } // cracks
      for (let i = 0; i < 8; i++) { const a = t * 4 + i * .8, h = Math.abs(Math.sin(a * 1.3)) * u * .2 * heave; ctx.fillStyle = i % 2 ? p[0] : "#6a5238"; ctx.fillRect(k + Math.cos(a) * R * .7, b - u * .12 - h, Math.max(2, u * .05), Math.max(2, u * .04)); } // thrown earth
      if (e.fleeTo && e.fleeDir) for (let i = 1; i <= 3; i++) { const hx = k - e.fleeDir.x * R * 1.1 * i, hy = b - u * .04 - e.fleeDir.y * R * .55 * i, rise = Math.max(0, Math.sin(t * 7 - i * 1.3)), hr = R * (.7 - i * .12); ctx.fillStyle = "#c8a274"; ctx.beginPath(); ctx.ellipse(hx, hy - rise * u * .08, hr, hr * .4 * (.5 + rise * .5), 0, Math.PI, TAU); ctx.fill(); ctx.strokeStyle = "#2a1c10aa"; ctx.lineWidth = Math.max(1, u * .015); ctx.stroke(); ctx.fillStyle = "#3a2a1a88"; ctx.beginPath(); ctx.ellipse(hx, hy, hr, hr * .18, 0, 0, Math.PI); ctx.fill(); } // release 239: its back rolls through the ground behind it as it flees
      return;
    }
    const up = W?.mode === "emerge" ? Math.max(.05, 1 - Math.max(0, W.t) / WORM.emergeTime) : 1, scale = Math.max(.6, Number(e.scale) || 1), tile = u / scale;
    const suck = s0?.attack === "wormSuction" && s0.phase !== "recover", lash = s0?.attack === "wormMaw" && s0.data?.dirs;
    const open = suck ? .95 + Math.sin(t * 16) * .05 : state === "windup" ? .85 : .7 + Math.sin(t * 1.7) * .06;
    // The hole it stands in: broken ground, a dark pit, rubble on the rim.
    const hr = u * .5; shadowAt(ctx, k, b, hr * 1.25, hr * .38, .55);
    ctx.fillStyle = "#120a06"; ctx.beginPath(); ctx.ellipse(k, b - u * .03, hr, hr * .3, 0, 0, TAU); ctx.fill();
    for (let i = 0; i < 11; i++) { const a = i / 11 * TAU + .2, r = hr * (1 + (i % 3) * .06); ctx.fillStyle = i % 2 ? "#7a6044" : "#56422e"; ctx.beginPath(); ctx.ellipse(k + Math.cos(a) * r, b - u * .03 + Math.sin(a) * r * .3, u * (.06 + (i % 3) * .02), u * .04, a, 0, TAU); ctx.fill(); }
    // The body: a ringed column rising out of the hole and curving toward the Wayfarer, drawn bottom to top.
    // Release 664: it stands at `e.wormLift` of its length (half out of the ground by default; all the way up for the maw,
    // the sweep and the slam). The sweep swings its length round across the arc; the slam rears back, then lies along the line.
    const lift = Math.max(.15, Math.min(1.2, Number.isFinite(e.wormLift) ? e.wormLift : 1)), atk = s0?.attack, ph = s0?.phase;
    const aimX = s0?.data?.aim ? (s0.data.aim.x >= 0 ? 1 : -1) : flip;
    let reach = 1, leanBy = .28;
    if (atk === "wormSweep" && ph === "active") { leanBy = (s0.data.swing * 2 - 1) * 1.6; reach = .8; }
    else if (atk === "wormSweep" && ph === "windup") leanBy = -.7;
    else if (atk === "wormSlam" && ph === "windup") { leanBy = -.5 * aimX * flip; reach = 1.12; }
    else if (atk === "wormSlam" && s0.data?.slammed) { leanBy = 2.2 * aimX * flip; reach = .38; }
    const H = u * 1.4 * up * lift * reach, lean = flip * u * leanBy * up, sway = Math.sin(t * 1.3) * u * .07, n = 10, pts = [];
    for (let i = 0; i <= n; i++) { const f = i / n, x = k + lean * f * f + sway * Math.sin(f * Math.PI), y = b - u * .06 - H * f + (suck ? Math.sin(t * 18 + f * 6) * u * .01 : 0); pts.push({ x, y, f }); }
    for (let i = 0; i < n; i++) {
      const a = pts[i], c = pts[i + 1], mx = (a.x + c.x) / 2, my = (a.y + c.y) / 2, rw = u * (.36 + .04 * Math.sin(i * 1.7) + .05 * (i / n)), rh = rw * .55;
      ctx.beginPath(); ctx.ellipse(mx, my, rw, rh, 0, 0, TAU); ctx.fillStyle = shade(ctx, mx - flip * rw * .3, my - rh * .4, rw * 1.2, i % 2 ? p[3] : "#e6c896", i % 2 ? p[0] : "#9a7448"); ctx.fill(); outline(ctx, Math.max(1, u * .02), "#1a100acc");
      ctx.strokeStyle = p[1] + "aa"; ctx.lineWidth = Math.max(1, u * .025); ctx.beginPath(); ctx.ellipse(mx, my + rh * .15, rw * .96, rh * .8, 0, .15, Math.PI - .15); ctx.stroke(); // the lower lip of the ring plate
      ctx.strokeStyle = "#fff4dc55"; ctx.lineWidth = Math.max(1, u * .018); ctx.beginPath(); ctx.ellipse(mx - flip * rw * .1, my - rh * .2, rw * .7, rh * .5, 0, Math.PI * 1.15, Math.PI * 1.75); ctx.stroke(); // light on the ridge
      if (i % 2 === 0) { ctx.fillStyle = "#3a2a1a88"; for (const sx of [-.55, .55]) { ctx.beginPath(); ctx.arc(mx + sx * rw, my, rw * .07, 0, TAU); ctx.fill(); } } // breathing pores
    }
    // The head: a round maw tilted toward the Wayfarer.
    const hx = pts[n].x + flip * u * .06, hy = pts[n].y - u * .02, R = u * .46, ry = R * .82;
    ctx.beginPath(); ctx.ellipse(hx, hy, R, ry, flip * .15, 0, TAU); ctx.fillStyle = shade(ctx, hx - flip * R * .3, hy - ry * .4, R * 1.2, p[3], p[0]); ctx.fill(); outline(ctx, Math.max(1.5, u * .03), "#1a100a");
    for (let r = 0; r < 3; r++) { ctx.strokeStyle = r % 2 ? "#8a6a4a99" : "#5a442e99"; ctx.lineWidth = Math.max(1, u * .02); ctx.beginPath(); ctx.ellipse(hx, hy, R * (.92 - r * .05), ry * (.92 - r * .05), flip * .15, Math.PI * .1, Math.PI * .9); ctx.stroke(); } // lip folds
    const mr = R * .84 * open, mry = ry * .84 * open;
    ctx.fillStyle = "#1a0604"; ctx.beginPath(); ctx.ellipse(hx, hy, mr, mry, flip * .15, 0, TAU); ctx.fill(); // throat
    glow(ctx, hx, hy, mr * .9, p[2], suck ? .85 : .55); ctx.fillStyle = "#ffcf8a"; ctx.beginPath(); ctx.ellipse(hx, hy, mr * .12, mry * .12, 0, 0, TAU); ctx.fill(); // fire deep in it
    for (let ring = 0; ring < 3; ring++) { // rings of hooked teeth, the inner rings turning
      const rr = 1 - ring * .27, cnt = 16 - ring * 3, turn = ring * .2 + (suck ? t * (ring % 2 ? -2 : 2) : Math.sin(t + ring) * .05);
      ctx.fillStyle = ring ? "#d8ccb0" : "#f3ead2";
      for (let i = 0; i < cnt; i++) { const a = i / cnt * TAU + turn, x0 = hx + Math.cos(a) * mr * rr, y0 = hy + Math.sin(a) * mry * rr, x1 = hx + Math.cos(a) * mr * (rr - .22), y1 = hy + Math.sin(a) * mry * (rr - .22), wv = .1; ctx.beginPath(); ctx.moveTo(hx + Math.cos(a - wv) * mr * rr, hy + Math.sin(a - wv) * mry * rr); ctx.lineTo(x1, y1); ctx.lineTo(hx + Math.cos(a + wv) * mr * rr, hy + Math.sin(a + wv) * mry * rr); ctx.closePath(); ctx.fill(); }
    }
    // Tentacles at the lips: writhing stubs, or lashing out along the lanes.
    ctx.lineCap = "round";
    const stubs = lash ? s0.data.dirs : Array.from({ length: 5 }, (_, i) => { const a = -Math.PI / 2 + (i - 2) * .7 + Math.sin(t * 2 + i) * .2; return { x: Math.cos(a), y: Math.sin(a), stub: true }; });
    const out = lash ? (s0.phase === "windup" ? .15 : Math.max(0, Math.min(1, (s0.t || 0) / .35)) * .95 + .05) : 1;
    for (const [i, d] of stubs.entries()) {
      const sx = hx + d.x * mr * .85, sy = hy + d.y * mry * .85, len = d.stub ? u * (.3 + .06 * Math.sin(t * 3 + i)) : WORM.mawLength * tile * out, segs = 10;
      for (const pass of [0, 1]) { ctx.beginPath(); ctx.moveTo(sx, sy);
        for (let j = 1; j <= segs; j++) { const f = j / segs, wave = Math.sin(f * 6 + t * (d.stub ? 5 : 14) + i) * u * (d.stub ? .07 : .07) * (1 - f * .5), x = sx + d.x * len * f - d.y * wave, y = sy + d.y * len * f * (d.stub ? 1 : .75) + d.x * wave + (d.stub ? -Math.sin(f * Math.PI) * u * .05 : 0); ctx.lineTo(x, y); }
        ctx.strokeStyle = pass ? "#c98a6a" : "#3a1a12"; ctx.lineWidth = (pass ? .06 : .09) * u * (d.stub ? .9 : 1.2); ctx.stroke(); }
      ctx.fillStyle = "#ffe0c0aa"; for (let j = 2; j < 9; j += 2) { const f = j / 10; ctx.beginPath(); ctx.arc(sx + d.x * len * f, sy + d.y * len * f * (d.stub ? 1 : .75), u * .014, 0, TAU); ctx.fill(); } // suckers
    }
    const spew = s0?.attack === "wormLavaSpew" && s0.data?.aim;
    if (spew && s0.phase === "windup") { glow(ctx, hx, hy, mr * 1.4, "#ff7a2a", .5 + .3 * Math.sin(t * 20)); for (let i = 0; i < 3; i++) { const f = (t * 2 + i / 3) % 1; ctx.fillStyle = "#ffb02a"; ctx.beginPath(); ctx.arc(hx + Math.sin(i * 2.1) * mr * .4, hy + mry * .5 + f * u * .35, u * .03 * (1 - f * .5), 0, TAU); ctx.fill(); } } // lava welling up and dripping from the lips
    if (spew && s0.phase === "active") { // the stream: a thick arcing gush from the maw to where the lava is landing
      const tx = k + s0.data.aim.x * (s0.data.front || 0) * tile, ty = b + s0.data.aim.y * (s0.data.front || 0) * tile - tile * .2, mx = (hx + tx) / 2, my = Math.min(hy, ty) - u * .35;
      for (const [w2, c] of [[.2, "#a8200888"], [.13, "#ff6a1a"], [.06, "#ffe08a"]]) { ctx.strokeStyle = c; ctx.lineWidth = u * w2 * (1 + .1 * Math.sin(t * 30)); ctx.beginPath(); ctx.moveTo(hx, hy); ctx.quadraticCurveTo(mx, my, tx, ty); ctx.stroke(); }
      glow(ctx, hx, hy, mr * 1.3, "#ff7a2a", .8); glow(ctx, tx, ty, u * .3, "#ff9a2a", .7);
    }
    if (suck) for (let i = 0; i < 10; i++) { const a = i * TAU / 10 + t * 3, f = 1 - ((t * 2 + i / 10) % 1), r = u * (.6 + f * 2.2); ctx.fillStyle = `rgba(220,190,140,${.7 * (1 - f)})`; ctx.fillRect(hx + Math.cos(a) * r, hy + Math.sin(a) * r * .6, Math.max(2, u * .03), Math.max(2, u * .03)); } // dust drawn in
    if (W?.mode === "emerge") { ctx.globalAlpha = 1 - up; for (let i = 0; i < 10; i++) { const a = i * TAU / 10; ctx.fillStyle = "#b9a184"; ctx.beginPath(); ctx.arc(k + Math.cos(a) * hr * (1 + up), b - u * .05 + Math.sin(a) * hr * .3 * (1 + up) - up * u * .3, u * .05, 0, TAU); ctx.fill(); } ctx.globalAlpha = 1; } // earth thrown off as it comes up
  },
  // A tentacle the Tremor Worm raised: a tapering limb out of broken ground, suckers along its inside curve; the fire ones
  // carry a glowing orifice at the tip, the laser ones a single lidded lens.
  wormTentacle(ctx, q) {
    const { k, b, u, t, p, flip, e } = q, up = 1 - Math.max(0, Math.min(1, Number(e.rising) || 0)), mode = e.tentacleMode, laser = mode === "laser";
    if (e.hidden) return; // under the ground, on its way to you
    shadowAt(ctx, k, b, u * .32, u * .1, .5);
    ctx.fillStyle = "#120a06"; ctx.beginPath(); ctx.ellipse(k, b - u * .02, u * .24, u * .08, 0, 0, TAU); ctx.fill();
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; ctx.fillStyle = i % 2 ? "#7a6044" : "#56422e"; ctx.beginPath(); ctx.ellipse(k + Math.cos(a) * u * .25, b - u * .02 + Math.sin(a) * u * .08, u * .05, u * .03, a, 0, TAU); ctx.fill(); }
    if (up <= .02) return;
    // Release 664: a grab stretches the limb out to the Wayfarer; a swipe whips it flat round.
    const scale = Math.max(.6, Number(e.scale) || 1), tile = u / scale, grab = e.grabbing, swing = Math.max(0, Math.min(1, (Number(e.tentSwing) || 0) / .3));
    const H = u * 1.2 * up * (grab ? .55 : 1 - swing * .5), n = 12, pts = [];
    for (let i = 0; i <= n; i++) { const f = i / n, curl = Math.sin(t * 2.2 + f * 2.5 + e.x) * u * .16 * f, x = k + curl + flip * u * (.15 + swing * 1.4) * f * f + (grab ? grab.x * tile * f * f : 0), y = b - u * .04 - H * f + (grab ? grab.y * tile * f * f : 0); pts.push({ x, y, w: u * (.2 - .14 * f) }); }
    ctx.beginPath(); ctx.moveTo(pts[0].x - pts[0].w, pts[0].y); for (const q2 of pts) ctx.lineTo(q2.x - q2.w, q2.y); for (let i = n; i >= 0; i--) ctx.lineTo(pts[i].x + pts[i].w, pts[i].y); ctx.closePath();
    ctx.fillStyle = shade(ctx, k - u * .1, b - H * .6, H * .7, "#e0a080", p[1]); ctx.fill(); outline(ctx, Math.max(1, u * .025), "#1a0a06cc");
    ctx.fillStyle = "#ffd8c0aa"; for (let i = 1; i < n - 1; i += 2) { const q2 = pts[i]; ctx.beginPath(); ctx.ellipse(q2.x + flip * q2.w * .55, q2.y, q2.w * .3, q2.w * .22, 0, 0, TAU); ctx.fill(); } // suckers
    ctx.strokeStyle = "#3a1a1255"; ctx.lineWidth = 1; for (let i = 1; i < n; i++) { const q2 = pts[i]; ctx.beginPath(); ctx.moveTo(q2.x - q2.w * .9, q2.y); ctx.quadraticCurveTo(q2.x, q2.y + q2.w * .25, q2.x + q2.w * .9, q2.y); ctx.stroke(); } // ring creases
    const tip = pts[n], tr = u * .1;
    if (laser) { ctx.fillStyle = p[1]; ctx.beginPath(); ctx.ellipse(tip.x, tip.y, tr * 1.3, tr * 1.1, 0, 0, TAU); ctx.fill(); glow(ctx, tip.x, tip.y, tr * 3, "#ff3a2a", .7); ctx.fillStyle = "#ffe8d0"; ctx.beginPath(); ctx.ellipse(tip.x, tip.y, tr * .8, tr * .7, 0, 0, TAU); ctx.fill(); ctx.fillStyle = "#c01a10"; ctx.beginPath(); ctx.arc(tip.x + flip * tr * .2, tip.y, tr * .4, 0, TAU); ctx.fill(); ctx.fillStyle = "#1a0604"; ctx.beginPath(); ctx.arc(tip.x + flip * tr * .25, tip.y, tr * .15, 0, TAU); ctx.fill(); } // a lens
    else if (mode === "orbs") { const pulse = .6 + .4 * Math.sin(t * 6); glow(ctx, tip.x, tip.y, tr * 3.2 * pulse, "#c06aff", .8); ctx.fillStyle = "#2a0a3a"; ctx.beginPath(); ctx.ellipse(tip.x, tip.y, tr * 1.1, tr * .9, 0, 0, TAU); ctx.fill(); ctx.fillStyle = "#f0d0ff"; ctx.beginPath(); ctx.arc(tip.x, tip.y, tr * .5 * pulse, 0, TAU); ctx.fill(); } // release 664: a bulb that swells with an orb
    else if (mode === "spread") { glow(ctx, tip.x, tip.y, tr * 2.6, p[2], .65); ctx.fillStyle = "#2a0a04"; ctx.beginPath(); ctx.ellipse(tip.x, tip.y, tr * 1.4, tr * .8, 0, 0, TAU); ctx.fill(); ctx.fillStyle = "#ffcf6a"; for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.arc(tip.x + i * tr * .5, tip.y + Math.abs(i) * tr * .12, tr * .17, 0, TAU); ctx.fill(); } } // a flared tip pocked with vents
    else if (mode === "grab") { ctx.strokeStyle = "#3a1a12"; ctx.lineWidth = Math.max(2, tr * .7); for (const sd of [-1, 1]) { ctx.beginPath(); ctx.moveTo(tip.x, tip.y); ctx.quadraticCurveTo(tip.x + sd * tr * 1.8, tip.y - tr * 1.2, tip.x + sd * tr * 1.1, tip.y + tr * .6); ctx.stroke(); } ctx.fillStyle = "#ffd8c0"; ctx.beginPath(); ctx.arc(tip.x, tip.y, tr * .5, 0, TAU); ctx.fill(); } // hooked pincers
    else if (mode === "swipe") { ctx.fillStyle = "#f3e2c0"; for (let i = 2; i < n; i += 3) { const q2 = pts[i]; ctx.beginPath(); ctx.moveTo(q2.x - flip * q2.w, q2.y); ctx.lineTo(q2.x - flip * q2.w * 2, q2.y - u * .05); ctx.lineTo(q2.x - flip * q2.w, q2.y - u * .08); ctx.closePath(); ctx.fill(); } ctx.fillStyle = "#3a1a12"; ctx.beginPath(); ctx.ellipse(tip.x, tip.y, tr * 1.2, tr * .7, flip * .6, 0, TAU); ctx.fill(); } // a club ridged with bone blades
    else { const pulse = .6 + .4 * Math.sin(t * 9); glow(ctx, tip.x, tip.y, tr * 3 * pulse, p[2], .8); ctx.fillStyle = "#2a0a04"; ctx.beginPath(); ctx.ellipse(tip.x, tip.y, tr, tr * .7, 0, 0, TAU); ctx.fill(); ctx.fillStyle = "#ffcf6a"; ctx.beginPath(); ctx.ellipse(tip.x, tip.y, tr * .5 * pulse, tr * .35 * pulse, 0, 0, TAU); ctx.fill(); } // a burning mouth
  },
  // Release 241: the Mountain Turtle, an ancient tortoise carrying a weathered ziggurat. Flat-shaded and angular (no
  // gradients, so it is cheap to draw every frame): a stepped shell of chiselled terraces, each face split into lit, mid
  // and shadowed facets, cracked and chipped, a crag of a summit with snow, ice crystals growing from the ledges, a tomb
  // door; four faceted pillar legs; a long, folded neck and a wedge of a skull with a heavy, half-closed, impassive eye.
  // Spinning or tucked it draws legs and head in; its ice shield is a faceted dome.
  mountainTurtle(ctx, q) {
    const { k, b, u, t, p, flip, e, state } = q, s0 = e.pack, tucked = !!(e.tucked || e.spinning), W = u * .5, H = u * .5, legH = tucked ? u * .05 : u * .2, base = b - legH;
    const step = t * 2.2, comet = s0?.attack === "turtleComet" && state === "windup";
    const C = { lit: "#9c978a", mid: "#7b776c", dark: "#55524a", deep: "#3a3833", ledge: "#b3ae9f", line: "#2a2824", ice: "#a8dcef", iceLit: "#e4f5fb", iceDark: "#6aa6c4", skin: "#6d6a5f", skinLit: "#8a8679", skinDark: "#48463f" };
    const poly = (pts, fill, stroke) => { ctx.beginPath(); ctx.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]); ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = Math.max(1, u * .006); ctx.stroke(); } };
    const crystal = (x, y, h, lean) => { const w = h * .32; poly([x - w, y, x + lean * h * .3, y - h, x + w, y], C.ice, C.iceDark); poly([x + lean * h * .3, y - h, x + w, y, x + w * .1, y], C.iceLit); }; // a shard: lit face and shade face
    ctx.fillStyle = "rgba(4,4,6,.5)"; ctx.beginPath(); ctx.ellipse(k + flip * W * .2, b, W * 1.3, W * .22, 0, 0, TAU); ctx.fill(); // shadow
    const leg = (x, near, ph) => { // a faceted pillar of a leg, ringed with old folds, on a broad foot
      const lift = tucked ? 0 : Math.max(0, Math.sin(step + ph)) * u * .04, lw = u * (near ? .11 : .095), y0 = base - u * .08, y1 = b - lift;
      poly([x - lw, y0, x - lw * 1.08, y1, x - lw * .1, y1, x - lw * .05, y0], near ? C.skinLit : C.skin, C.line);
      poly([x - lw * .05, y0, x - lw * .1, y1, x + lw * 1.08, y1, x + lw, y0], near ? C.skin : C.skinDark, C.line);
      ctx.strokeStyle = C.line; ctx.lineWidth = Math.max(1, u * .005); for (let i = 1; i < 4; i++) { const yy = y0 + (y1 - y0) * i / 4; ctx.beginPath(); ctx.moveTo(x - lw * 1.04, yy); ctx.lineTo(x - lw * .1, yy + u * .008); ctx.lineTo(x + lw * 1.04, yy - u * .004); ctx.stroke(); }
      poly([x - lw * 1.3, y1, x - lw * 1.1, y1 - u * .035, x + lw * 1.1, y1 - u * .035, x + lw * 1.3, y1], C.skinDark, C.line); // the foot
      ctx.fillStyle = "#b8b29e"; for (let i = -1; i <= 1; i++) ctx.fillRect(x + i * lw * .75 - lw * .14, y1 - u * .012, lw * .28, u * .012); // nails
    };
    if (!tucked) { leg(k - flip * W * .5, false, Math.PI); leg(k + flip * W * .72, false, 0); leg(k - flip * W * .74, true, 0); leg(k + flip * W * .48, true, Math.PI); }
    ctx.save(); ctx.translate(k, base);
    // The ziggurat: four terraces, each face cut into three facets, a lit ledge on top of each, set back as it rises.
    const tiers = 4, th = H * .2, setback = H * .05;
    let y0 = H * .06; const ice = [];
    for (let i = 0; i < tiers; i++) {
      const w0 = W * (1.06 - i * .22), w1 = w0 * .93, y1 = y0 - th, a = w0 * .36, a1 = w1 * .36;
      poly([-w0, y0, -a, y0, -a1, y1, -w1, y1], C.mid, C.line);           // left facet
      poly([-a, y0, a, y0, a1, y1, -a1, y1], C.lit, C.line);              // the face toward the light
      poly([a, y0, w0, y0, w1, y1, a1, y1], C.dark, C.line);              // the shadowed facet
      const nw = W * (1.06 - (i + 1) * .22);
      poly([-w1, y1, w1, y1, nw * 1.0, y1 - setback, -nw * 1.0, y1 - setback], C.ledge, C.line); // the ledge
      ctx.strokeStyle = C.line; ctx.lineWidth = Math.max(1, u * .005); // block joints
      for (let j = -2; j <= 2; j++) { const x = (j + (i % 2) * .5) * w0 * .36; if (Math.abs(x) < w0 * .95) { ctx.beginPath(); ctx.moveTo(x, y0); ctx.lineTo(x * .95, y1); ctx.stroke(); } }
      ctx.beginPath(); ctx.moveTo(-w0 * .98, y0 - th * .5); ctx.lineTo(w0 * .98, y0 - th * .5); ctx.stroke();
      ctx.fillStyle = "#6f7a5a"; for (let j = 0; j < 3; j++) { const lx = (((i * 5 + j * 11) % 9) / 4.5 - 1) * w0 * .8, ly = y0 - th * (.2 + (j % 2) * .45); ctx.fillRect(lx, ly, w0 * .12, th * .12); } // lichen
      const nick = (x, y, sz) => poly([x, y, x + sz, y + sz * .4, x + sz * .3, y + sz, x - sz * .4, y + sz * .5], C.deep); // a chip broken out of a corner
      nick(-w1 * .98, y1 + th * .05, th * .35); nick(w0 * .8, y0 - th * .45, th * .3);
      ctx.strokeStyle = C.deep; ctx.lineWidth = Math.max(1, u * .007); ctx.beginPath(); const cx0 = ((i * 37) % 7 - 3) / 3 * w0 * .6; ctx.moveTo(cx0, y1); ctx.lineTo(cx0 + th * .2, y1 + th * .4); ctx.lineTo(cx0 - th * .1, y1 + th * .7); ctx.lineTo(cx0 + th * .15, y0); ctx.stroke(); // a crack down the course
      if (i < 3) for (let c = 0; c < 2; c++) ice.push([(c ? .55 : -.6) * w1 + ((i * 13) % 5) * u * .006, y1 - setback * .3, th * (.85 + ((i + c) % 3) * .3), c ? .5 : -.4]); // ice grown on the ledges
      y0 = y1 - setback;
    }
    if (!e.spinning) { // the tomb door in the second terrace: a dark doorway, lit faintly from deep inside
      const dw = W * .1, dy = H * .06 - th - setback, dh = th * .85;
      poly([-dw * 1.4, dy, dw * 1.4, dy, dw * 1.4, dy - dh * .12, -dw * 1.4, dy - dh * .12], C.ledge, C.line); // the sill
      poly([-dw, dy - dh * .12, dw, dy - dh * .12, dw * .85, dy - dh, -dw * .85, dy - dh], "#1b1d1f", C.line);
      poly([-dw * .5, dy - dh * .12, dw * .5, dy - dh * .12, dw * .45, dy - dh * .75, -dw * .45, dy - dh * .75], "#5f8fa266");
      poly([-dw * 1.15, dy - dh, dw * 1.15, dy - dh, dw * .9, dy - dh * 1.15, -dw * .9, dy - dh * 1.15], C.lit, C.line); // the lintel
    }
    // The summit: a broken crag with snow, crystals at its foot. Ridden (e.mountSummit, 2026-12-30: Tim, "like a mountain that you're riding
    // on top of"), the crag stands at the summit's back (TURTLE_SUMMIT.back of its width behind), leaving the front of the top ledge for her seat.
    const sw = W * .3, sy = y0, cragX = e.mountSummit ? -flip * sw * TURTLE_SUMMIT.back : 0;
    if (cragX) { ctx.save(); ctx.translate(cragX, 0); }
    poly([-sw, sy, -sw * .55, sy - H * .22, -sw * .2, sy - H * .16, sw * .05, sy - H * .36, sw * .35, sy - H * .2, sw * .7, sy - H * .26, sw, sy], C.mid, C.line);
    poly([sw * .05, sy - H * .36, sw * .35, sy - H * .2, sw * .7, sy - H * .26, sw, sy, sw * .2, sy], C.dark);
    poly([-sw * .55, sy - H * .22, -sw * .38, sy - H * .17, -sw * .2, sy - H * .16, sw * .05, sy - H * .36, sw * .2, sy - H * .27, sw * .02, sy - H * .24, -sw * .25, sy - H * .12, -sw * .42, sy - H * .16], "#e9eef0"); // snow
    if (cragX) ctx.restore();
    for (const q2 of ice) crystal(...q2); // ice on the ledges, drawn over the terraces above them
    crystal(-sw * .9 + cragX, sy, H * .14, -.3); crystal(sw * .85 + cragX * .3, sy, H * .11, .4);
    poly([-W * 1.08, H * .06, W * 1.08, H * .06, W * 1.0, H * .13, -W * 1.0, H * .13], C.deep, C.line); // the worn plinth it all stands on
    ctx.restore();
    if (tucked) { for (const x of [-.72, -.25, .25, .72]) poly([k + x * W - u * .06, b, k + x * W - u * .045, b - u * .05, k + x * W + u * .045, b - u * .05, k + x * W + u * .06, b], C.skinDark, C.line); } // drawn in
    else { // the long neck, folded skin in angular plates, reaching forward and up; the head a heavy wedge
      const nx0 = k + flip * W * .78, ny0 = base - u * .03, hx = k + flip * (W * 1.75), hy = base - u * .2 + Math.sin(step * .4) * u * .012, hl = u * .23, hh = u * .105, segs = 5;
      const cx1 = nx0 + flip * W * .45, cy1 = hy - u * .12, at = (f) => [(1 - f) * (1 - f) * nx0 + 2 * f * (1 - f) * cx1 + f * f * (hx - flip * hl * .3), (1 - f) * (1 - f) * ny0 + 2 * f * (1 - f) * cy1 + f * f * hy]; // the neck rises, then reaches forward
      for (let i = 0; i < segs; i++) { const f0 = i / segs, f1 = (i + 1) / segs, [x0, yA] = at(f0), [x1, yB] = at(f1), r0 = u * (.125 - f0 * .05), r1 = u * (.125 - f1 * .05);
        const tx = x1 - x0, ty = yB - yA, tm = Math.hypot(tx, ty) || 1, nx = ty / tm * flip, ny = -Math.abs(tx) / tm; // the side of the neck facing up
        poly([x0 + nx * r0, yA + ny * r0, x1 + nx * r1, yB + ny * r1, x1, yB, x0, yA], i % 2 ? C.skinLit : C.skin, C.line); poly([x0, yA, x1, yB, x1 - nx * r1 * .8, yB - ny * r1 * .8, x0 - nx * r0 * .8, yA - ny * r0 * .8], C.skinDark, C.line); } // upper and under plates of each fold
      const fx = (f) => hx + flip * f * hl;
      poly([fx(-.35), hy - hh * .9, fx(.2), hy - hh * 1.05, fx(.5), hy - hh * .5, fx(.62), hy + hh * .05, fx(.5), hy + hh * .5, fx(-.1), hy + hh * .6, fx(-.4), hy + hh * .35], C.skinLit, C.line); // the skull
      poly([fx(-.4), hy + hh * .35, fx(-.1), hy + hh * .6, fx(.5), hy + hh * .5, fx(.4), hy + hh * .2, fx(-.2), hy + hh * .15], C.skinDark); // the jaw in shadow
      poly([fx(.42), hy - hh * .45, fx(.7), hy + hh * .1, fx(.52), hy + hh * .45, fx(.4), hy + hh * .1], "#2e2c27", C.line); // the beak
      ctx.strokeStyle = C.line; ctx.lineWidth = Math.max(1, u * .006); ctx.beginPath(); ctx.moveTo(fx(.5), hy + hh * .35); ctx.lineTo(fx(.1), hy + hh * .3); ctx.lineTo(fx(-.25), hy + hh * .18); ctx.stroke(); // the line of the mouth
      ctx.beginPath(); ctx.moveTo(fx(-.3), hy - hh * .75); ctx.lineTo(fx(0), hy - hh * .62); ctx.moveTo(fx(.05), hy - hh * .9); ctx.lineTo(fx(.25), hy - hh * .7); ctx.stroke(); // plates on the skull
      if (comet) { const o = .45 + .2 * Math.sin(t * 18); poly([fx(.5), hy + hh * .35, fx(.1), hy + hh * (.32 + o * .5), fx(-.15), hy + hh * .25], "#bfe8ff"); glow(ctx, fx(.35), hy + hh * .4, hl * .6, p[2], .7); } // cold light in the mouth
      const ex = fx(.12), ey = hy - hh * .3; // the eye: a narrow, half-shut, impassive slit under a heavy lid
      poly([ex - hh * .2, ey, ex, ey - hh * .08, ex + hh * .2, ey, ex, ey + hh * .07], "#1a1c1e");
      poly([ex - hh * .14, ey + hh * .005, ex + hh * .14, ey + hh * .005, ex, ey + hh * .05], "#9fc8d8"); // a pale glint of the iris below the lid
      poly([ex - hh * .26, ey - hh * .02, ex, ey - hh * .2, ex + hh * .26, ey - hh * .02, ex, ey - hh * .06], C.skin, C.line); // the lid, half down
    }
    if (e.spinning) { // the tornado of ice around it
      const spin = t * 9; for (let i = 0; i < 4; i++) { const rr = W * (1.15 + i * .12), yy = b - H * (.2 + i * .25); ctx.strokeStyle = `rgba(200,236,255,${.55 - i * .1})`; ctx.lineWidth = Math.max(2, u * (.03 - i * .005)); ctx.beginPath(); ctx.ellipse(k, yy, rr, rr * .25, 0, spin + i, spin + i + Math.PI * 1.3); ctx.stroke(); }
      ctx.fillStyle = "#e8f6ff"; for (let i = 0; i < 14; i++) { const a = spin * 1.3 + i * TAU / 14, rr = W * (1.05 + (i % 3) * .15); ctx.fillRect(k + Math.cos(a) * rr, b - H * (.2 + (i % 5) * .2) + Math.sin(a) * rr * .25, Math.max(2, u * .015), Math.max(2, u * .015)); }
    }
    if (e.iceShield) { // a faceted dome of ice over everything
      const R = W * 1.35, cyy = base - H * .3, pts = [];
      for (let i = 0; i <= 8; i++) { const a = Math.PI + i / 8 * Math.PI, rr = R * (1 + .05 * ((i * 7) % 3)); pts.push(k + Math.cos(a) * rr, cyy + Math.sin(a) * rr); }
      pts.push(k + R, b, k - R, b); poly(pts, "rgba(160,220,255,.22)", "#d8f2ffcc");
      ctx.strokeStyle = "#ffffff55"; ctx.lineWidth = 1; for (let i = 1; i < 8; i += 2) { ctx.beginPath(); ctx.moveTo(pts[i * 2], pts[i * 2 + 1]); ctx.lineTo(k + (pts[i * 2] - k) * .45, cyy + (pts[i * 2 + 1] - cyy) * .45); ctx.stroke(); }
    }
  },
  // Release 245: the Nanobot Knight. Black plate with a red seam of light, flat-shaded and angular: a tall helm with a red
  // visor slit, a tattered cape fraying into nanobot motes, a long black greatsword with a red edge, an arm that opens into
  // a cannon. In mist it is only a swarm; struck by plain steel it scatters apart and pulls itself back together.
  nanobotKnight(ctx, q) {
    const { k, b, u, t, p, flip, e, state } = q, s0 = e.pack, att = s0?.attack, red = p[2], scat = Math.max(0, Number(e.scattered) || 0);
    const poly = (pts, fill, stroke) => { ctx.beginPath(); ctx.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]); ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = Math.max(1, u * .008); ctx.stroke(); } };
    const motes = (n, cx, cy, spread, rise, size) => { for (let i = 0; i < n; i++) { const ph = (t * .7 + i * .137) % 1, a = i * 2.39, x = cx + Math.cos(a) * spread * (.3 + ph) - flip * ph * spread * .6, y = cy + Math.sin(a) * spread * .5 - ph * rise; ctx.fillStyle = i % 5 ? `rgba(20,20,26,${1 - ph})` : `rgba(255,60,50,${.9 * (1 - ph)})`; ctx.fillRect(x, y, size, size); } };
    ctx.fillStyle = "rgba(4,4,6,.5)"; ctx.beginPath(); ctx.ellipse(k, b, u * .3, u * .08, 0, 0, TAU); ctx.fill();
    for (let i = 0; i < 6; i++) { const ph = (t * .12 + i / 6) % 1, a = i * 2.1 + t * .2, hx0 = k + Math.cos(a) * u * (.25 + ph * .3), hy0 = b - u * (.15 + ph * .55); ctx.fillStyle = i % 3 ? `rgba(28,10,14,${.22 * Math.sin(ph * Math.PI)})` : `rgba(120,20,24,${.14 * Math.sin(ph * Math.PI)})`; ctx.beginPath(); ctx.ellipse(hx0, hy0, u * (.16 + ph * .14), u * (.09 + ph * .08), a, 0, TAU); ctx.fill(); } // release 245: a faint miasma hanging about it, drifting up and thinning
    if (e.mist) { motes(110, k, b - u * .45, u * .3, u * .55, Math.max(2.5, u * .035)); glow(ctx, k, b - u * .5, u * .4, p[2], .25); return; } // only the swarm
    const H = u * 1.05, hip = b - H * .44, sh = b - H * .76, lean = e.sliding ? .35 : att === "knightSlide" ? .15 : 0, step = Math.sin(t * 5) * u * .02;
    const jit = scat > 0 ? (n) => (Math.sin(t * 60 + n * 7) * u * .05 * scat / .45) : () => 0;
    ctx.save(); if (scat > 0) ctx.globalAlpha *= .55 + .45 * (1 - scat / .45);
    ctx.translate(k, 0); if (lean) { ctx.translate(0, b); ctx.transform(1, 0, -flip * lean * .6, 1, 0, 0); ctx.translate(0, -b); }
    // the cape: not cloth but the swarm itself, a stream of motes pouring off its shoulders and trailing out behind it,
    // billowing (harder when it slides) and thinning to nothing at the tail; a few faint wisps of smoke (Tim chose this
    // trailing version, 2026-10-20)
    const gust = e.sliding ? 1.8 : 1, trail = u * (.5 + .08 * Math.sin(t * 1.3)) * gust, at = (f, g) => [
      -flip * (u * .12 + f * trail) + (g - .5) * u * .26 * (1 - f * .3) + Math.sin(t * 2.6 - f * 6 + g * 3) * u * .05 * gust * f,
      sh + u * .02 + f * (b - sh - u * .06) * (1 - f * .25 * gust) - Math.sin(t * 1.9 - f * 4 + g * 2) * u * .05 * gust * f];
    ctx.lineCap = "round";
    for (let i = 0; i < 4; i++) { const g = (i + .5) / 4; ctx.strokeStyle = `rgba(14,12,18,${.35 - i * .04})`; ctx.lineWidth = Math.max(2, u * (.05 - i * .006)); ctx.beginPath(); for (let j = 0; j <= 6; j++) { const [x2, y2] = at(j / 6 * .9, g); j ? ctx.lineTo(x2, y2) : ctx.moveTo(x2, y2); } ctx.stroke(); } // wisps of smoke
    for (let i = 0; i < 90; i++) { // the motes: each flows from the shoulders to the tail and starts again
      const g = ((i * 37) % 90) / 90, f = (t * (.35 + (i % 7) * .03) + i * .618) % 1, [x2, y2] = at(f, g), sz = Math.max(1.5, u * (.04 - f * .028));
      ctx.fillStyle = i % 9 === 0 ? `rgba(255,50,40,${.8 * (1 - f)})` : `rgba(${12 + (i % 3) * 8},${10 + (i % 3) * 6},${16 + (i % 3) * 8},${.95 * (1 - f * f)})`;
      ctx.fillRect(x2 - sz / 2, y2 - sz / 2, sz, sz);
    }
    // legs: angular greaves, a wide stance
    for (const [side, ph] of [[-1, 0], [1, Math.PI]]) { const lx = side * u * .1 + jit(side), lift = Math.max(0, Math.sin(t * 5 + ph)) * u * .02 * (att ? 0 : 1);
      poly([lx - u * .06, hip, lx + u * .06, hip, lx + u * .05, b - u * .2 - lift, lx - u * .055, b - u * .2 - lift], side * flip > 0 ? "#2a2a32" : "#1a1a20", "#000"); // thigh
      poly([lx - u * .06, b - u * .22 - lift, lx + u * .065, b - u * .22 - lift, lx + u * .05, b - u * .2 - lift + u * .03, lx - u * .055, b - u * .18 - lift], "#3a3a44", "#000"); // knee
      poly([lx - u * .05, b - u * .19 - lift, lx + u * .05, b - u * .19 - lift, lx + u * .045, b - u * .03 - lift, lx - u * .045, b - u * .03 - lift], side * flip > 0 ? "#24242c" : "#16161c", "#000"); // greave
      poly([lx - u * .05, b - u * .035 - lift, lx + u * .05 + flip * u * .05, b - u * .03 - lift, lx + u * .045 + flip * u * .06, b - lift, lx - u * .05, b - lift], "#101014", "#000"); } // sabaton
    // the torso: breastplate, faulds, pauldrons, the red seam
    poly([-u * .17 + jit(1), sh, u * .17 + jit(2), sh, u * .12, hip - u * .04, -u * .12, hip - u * .04], "#22222a", "#000");
    poly([flip * u * .02, sh, flip * u * .17, sh, flip * u * .12, hip - u * .04, flip * u * .01, hip - u * .04], "#30303a"); // the lit half
    poly([-u * .13, hip - u * .05, u * .13, hip - u * .05, u * .15, hip + u * .05, -u * .15, hip + u * .05], "#18181e", "#000"); // faulds
    ctx.strokeStyle = red; ctx.lineWidth = Math.max(1, u * .012); ctx.beginPath(); ctx.moveTo(flip * u * .015, sh + u * .03); ctx.lineTo(0, hip - u * .05); ctx.moveTo(-u * .12, hip - u * .045); ctx.lineTo(u * .12, hip - u * .045); ctx.stroke(); // the seam of light
    for (const side of [-1, 1]) poly([side * u * .1, sh - u * .03, side * u * .25, sh + u * .01, side * u * .23, sh + u * .1, side * u * .12, sh + u * .07], side * flip > 0 ? "#34343e" : "#1c1c22", "#000"); // pauldrons
    // the helm: tall, angular, a red visor slit, a spike
    const hx = flip * u * .015 + jit(3), hy = sh - u * .02;
    poly([hx - u * .085, hy, hx + u * .085, hy, hx + u * .095, hy - u * .17, hx + u * .03, hy - u * .25, hx - u * .07, hy - u * .2], "#26262e", "#000");
    poly([hx + flip * u * .01, hy, hx + flip * u * .085, hy, hx + flip * u * .095, hy - u * .17, hx + flip * u * .03, hy - u * .25], "#34343e");
    poly([hx - u * .05 + flip * u * .02, hy - u * .12, hx + u * .07 * flip + flip * u * .02, hy - u * .125, hx + u * .07 * flip + flip * u * .02, hy - u * .105, hx - u * .05 + flip * u * .02, hy - u * .1], red); // the visor slit
    glow(ctx, hx + flip * u * .03, hy - u * .115, u * .07, red, .6);
    poly([hx + u * .03, hy - u * .25, hx - u * .01, hy - u * .34, hx + u * .005, hy - u * .23], "#16161c", "#000"); // spike
    // the cannon arm (rear arm): at its side, or raised and opened along the beam
    const cannon = att === "knightCannon", ang = cannon ? (s0.data?.angle ?? 0) : 0, ax = -flip * u * .2, ay = sh + u * .05;
    if (cannon) { const dx = Math.cos(ang), dy = Math.sin(ang) * .75, L = u * .38, wv = u * .055, nx = -dy, ny = dx, ex2 = ax + dx * L, ey2 = ay + dy * L;
      poly([ax + nx * wv, ay + ny * wv, ex2 + nx * wv * 1.4, ey2 + ny * wv * 1.4, ex2 - nx * wv * 1.4, ey2 - ny * wv * 1.4, ax - nx * wv, ay - ny * wv], "#1e1e26", "#000");
      poly([ex2 + nx * wv * 1.6, ey2 + ny * wv * 1.6, ex2 + dx * u * .06 + nx * wv * 1.2, ey2 + dy * u * .06 + ny * wv * 1.2, ex2 + dx * u * .06 - nx * wv * 1.2, ey2 + dy * u * .06 - ny * wv * 1.2, ex2 - nx * wv * 1.6, ey2 - ny * wv * 1.6], "#2e2e38", "#000"); // the opened muzzle
      glow(ctx, ex2 + dx * u * .06, ey2 + dy * u * .06, u * (state === "windup" ? .14 + .05 * Math.sin(t * 30) : .2), red, .9); }
    else poly([ax - u * .045, ay, ax + u * .045, ay, ax + u * .035, hip + u * .02, ax - u * .04, hip + u * .02], "#1a1a20", "#000");
    // the sword arm and greatsword: held low behind; swept forward and up in a cut; trailing low in a slide
    const swing = s0?.data?.mode === "cut" || s0?.phase === "strike" || (s0?.phase === "recover" && (att === "knightSlide" || att === "knightMist")), bx = flip * u * .2, by = sh + u * .06;
    const thrust = e.thrusting, bladeA = thrust ? Math.atan2(thrust.y * .75, thrust.x) : e.swing === "back" ? Math.atan2(.6, -flip * 1) : e.sliding ? Math.atan2(.35, -flip * 1) : swing || e.swing === "fore" ? Math.atan2(-.55, flip * 1) : Math.atan2(.95, flip * .32), BL = u * .85, bw = u * .03; // release 247: outstretched in a thrust, swept low behind in a back cut
    const hx2 = bx + Math.cos(bladeA) * u * .12, hy2 = by + Math.sin(bladeA) * u * .12, tx2 = hx2 + Math.cos(bladeA) * BL, ty2 = hy2 + Math.sin(bladeA) * BL, pnx = -Math.sin(bladeA), pny = Math.cos(bladeA);
    poly([bx - u * .045, by, bx + u * .045, by, hx2 + u * .03, hy2, hx2 - u * .03, hy2], "#202028", "#000"); // gauntleted forearm
    poly([hx2 + pnx * bw, hy2 + pny * bw, tx2, ty2, hx2 - pnx * bw, hy2 - pny * bw], "#0a0a0e", "#000"); // the blade
    ctx.strokeStyle = red; ctx.lineWidth = Math.max(1, u * .008); ctx.beginPath(); ctx.moveTo(hx2 + pnx * bw * .7, hy2 + pny * bw * .7); ctx.lineTo(tx2, ty2); ctx.stroke(); // its red edge
    poly([hx2 + pnx * u * .07, hy2 + pny * u * .07, hx2 + pnx * u * .07 + Math.cos(bladeA) * u * .02, hy2 + pny * u * .07 + Math.sin(bladeA) * u * .02, hx2 - pnx * u * .07 + Math.cos(bladeA) * u * .02, hy2 - pny * u * .07 + Math.sin(bladeA) * u * .02, hx2 - pnx * u * .07, hy2 - pny * u * .07], "#30303a", "#000"); // crossguard
    if (swing && s0?.data?.aim) { ctx.strokeStyle = "rgba(255,60,50,.55)"; ctx.lineWidth = Math.max(2, u * .05); ctx.beginPath(); const a0 = Math.atan2(s0.data.aim.y, s0.data.aim.x); ctx.ellipse(0, hip - u * .1, u * .55, u * .35, 0, a0 - 1, a0 + 1); ctx.stroke(); } // the arc of the cut
    ctx.restore();
    motes(scat > 0 ? 40 : 10, k, sh, scat > 0 ? u * .45 : u * .18, u * .35, Math.max(1.5, u * .018)); // motes drifting off it (a burst when it scatters)
  },
  // Release 249: the Psychic Crystal. A long faceted crystal floating at head height, flat-shaded (lit, mid and shadow
  // faces), smaller shards circling it, a cold core; its aura says what it means: a hazy white at rest, red and larger
  // when it attacks, violet and drawn tight just before it takes hold of you.
  psychicCrystal(ctx, q) {
    // Release 259: a poise break (`e.crystalFall` 0..1) drops it out of the air: it sinks to the floor, tips over, and its
    // aura goes grey until it rises again.
    const fall = Math.max(0, Math.min(1, Number(q.e.crystalFall) || 0));
    const { k, b, u, e, state } = q, t = e.reduceMotion ? 0 : q.t, s0 = e.pack, att = s0?.attack, bob = Math.sin(t * 1.6) * u * .05 * (1 - fall), cy = b - u * .8 + bob - q.bodyLift * (1 - fall) + fall * u * .42, H = u * .55, W = u * .17;
    const grab = att === "psyGrab", hostile = att && !grab && att !== "psyWall", aura = fall > 0 ? [140, 145, 165] : grab ? [170, 90, 255] : hostile ? [255, 60, 60] : [235, 240, 255], ar = u * (grab ? .42 + .04 * Math.sin(t * 12) : hostile ? .66 + .05 * Math.sin(t * 9) : .52);
    const poly = (pts, fill) => { ctx.beginPath(); ctx.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]); ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); };
    ctx.fillStyle = "rgba(4,4,8,.35)"; ctx.beginPath(); ctx.ellipse(k, b, u * .22, u * .06, 0, 0, TAU); ctx.fill(); // its shadow far below
    if (fall) { ctx.save(); ctx.translate(k, b - u * .05); ctx.rotate(fall * 1.25 * (e.facingX < 0 ? -1 : 1)); ctx.translate(-k, -(b - u * .05)); } // tipped over on the floor
    for (let i = 0; i < 3; i++) { const a2 = (hostile ? .13 - i * .035 : .18 - i * .05) * (state === "windup" ? 1.3 : 1); ctx.fillStyle = `rgba(${aura[0]},${aura[1]},${aura[2]},${a2})`; ctx.beginPath(); ctx.ellipse(k + Math.sin(t * .9 + i * 2) * u * .03, cy, ar * (1 + i * .22), ar * (1.15 + i * .2), 0, 0, TAU); ctx.fill(); } // the aura, in three soft layers
    if (!fall) for (const side of [-1, 1]) { const bx = k + side * W * 1.2, by = cy + H * .35, h2 = H * .5, w2 = W * .45, lean = side * W * .5; // two lesser crystals grown from its foot
      poly([bx + lean, by - h2, bx - w2, by - h2 * .2, bx, by + h2 * .25], side < 0 ? "#8a95c4" : "#4a5288"); poly([bx + lean, by - h2, bx + w2, by - h2 * .2, bx, by + h2 * .25], side < 0 ? "#cdd6f6" : "#6d78a8"); }
    const spin = t * .8, sx = Math.cos(spin) * W * .35; // the crystal turns: its lit face slides across
    poly([k, cy - H, k - W + sx * .3, cy - H * .25, k - W * .9 + sx * .3, cy + H * .35, k, cy + H], "#7d88b8");
    poly([k, cy - H, k + sx, cy - H * .2, k + sx * .9, cy + H * .4, k, cy + H], "#dfe6ff");
    poly([k, cy - H, k + W + sx * .3, cy - H * .25, k + W * .9 + sx * .3, cy + H * .35, k, cy + H], "#4a5288");
    ctx.strokeStyle = "#20244a"; ctx.lineWidth = Math.max(1, u * .008); ctx.beginPath(); ctx.moveTo(k, cy - H); ctx.lineTo(k - W + sx * .3, cy - H * .25); ctx.lineTo(k - W * .9 + sx * .3, cy + H * .35); ctx.lineTo(k, cy + H); ctx.lineTo(k + W * .9 + sx * .3, cy + H * .35); ctx.lineTo(k + W + sx * .3, cy - H * .25); ctx.closePath(); ctx.stroke();
    ctx.strokeStyle = "#ffffff88"; ctx.beginPath(); ctx.moveTo(k + sx * .5, cy - H * .7); ctx.lineTo(k + sx * .5, cy + H * .5); ctx.stroke(); // a glint down its edge
    ctx.fillStyle = `rgba(${aura[0]},${aura[1]},${aura[2]},.9)`; ctx.beginPath(); ctx.ellipse(k, cy, W * .35, H * .22, 0, 0, TAU); ctx.fill(); // the core takes the aura's colour
    if (!fall) for (let i = 0; i < 4; i++) { const a2 = t * 1.2 + i * TAU / 4, ox = k + Math.cos(a2) * u * .3, oy = cy + Math.sin(a2) * u * .12, h2 = u * .07, w2 = u * .025; poly([ox, oy - h2, ox + w2, oy, ox, oy + h2, ox - w2, oy], Math.sin(a2) > 0 ? "#dfe6ff" : "#6d78a8"); } // shards circling it
    if (fall) {
      ctx.restore();
      // The lesser crystals and the circling shards clatter to the floor around it, with a small bounce as they land.
      const ease = fall * fall * (3 - 2 * fall), hop = Math.abs(Math.sin(ease * Math.PI * 2)) * (1 - ease) * u * .06, floatY = b - u * .8 - q.bodyLift, gy = b - u * .04;
      for (const side of [-1, 1]) {
        const fx = k + side * W * 1.2, fy = floatY + H * .35, x = fx + (k + side * u * .36 - fx) * ease, y = fy + (gy - fy) * ease - hop, h2 = H * .5, w2 = W * .45, lean = side * W * .5;
        ctx.save(); ctx.translate(x, y); ctx.rotate(side * ease * 1.45);
        poly([lean, -h2, -w2, -h2 * .2, 0, h2 * .25], side < 0 ? "#8a95c4" : "#4a5288"); poly([lean, -h2, w2, -h2 * .2, 0, h2 * .25], side < 0 ? "#cdd6f6" : "#6d78a8"); ctx.restore();
      }
      for (let i = 0; i < 4; i++) {
        const a2 = i * TAU / 4 + .6, fx = k + Math.cos(a2) * u * .3, fy = floatY + Math.sin(a2) * u * .12, tx = k + Math.cos(i * 1.9 + .4) * u * .5, ty = gy + Math.sin(i * 2.3) * u * .05;
        const x = fx + (tx - fx) * ease, y = fy + (ty - fy) * ease - hop * (1 + i * .3), h2 = u * .07 * (1 - .45 * ease), w2 = u * .025 * (1 + 1.6 * ease); // lying flat
        poly([x, y - h2, x + w2, y, x, y + h2, x - w2, y], i % 2 ? "#dfe6ff" : "#6d78a8");
      }
    }
  },
  bloblet(ctx, q) {
    const { k, b, u, t, p, flip } = q, R = u * .5, cy = b - R * .55, hop = Math.abs(Math.sin(t * 8)) * u * .06;
    shadowAt(ctx, k, b, R * .9, R * .22, .45);
    ctx.beginPath(); for (let i = 0; i <= 24; i++) { const a = i / 24 * TAU, r = R * (1 + .08 * Math.sin(3 * a + t * 6)), x = k + Math.cos(a) * r, y = Math.min(b, cy - hop + Math.sin(a) * r * .75); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.closePath();
    ctx.fillStyle = shade(ctx, k, cy - hop, R, p[3], p[0]); ctx.fill(); outline(ctx, Math.max(1, u * .03), p[1] + "cc");
    ctx.fillStyle = "#f4f0dc"; ctx.beginPath(); ctx.ellipse(k + flip * R * .2, cy - hop - R * .1, R * .22, R * .2, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = "#14200a"; ctx.beginPath(); ctx.ellipse(k + flip * R * .3, cy - hop - R * .1, R * .1, R * .14, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = p[3] + "aa"; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(k - R * .3, cy - hop - R * .4, R * .2, R * .08, -.3, Math.PI, Math.PI * 1.7); ctx.stroke();
  },
  pallidCrawler(ctx, q) {
    const { k, b, u, t, p, flip, e } = q, lift = e.hopLift ? e.hopLift * u : 0, cy = b - u * .28 - lift, step = t * 14;
    shadowAt(ctx, k, b, u * .3, u * .08);
    ctx.lineCap = "round";
    for (let i = 0; i < 3; i++) for (const side of [-1, 1]) { const ph = Math.sin(step + i * 2 + (side > 0 ? 1 : 0)) * u * .06; ctx.strokeStyle = p[0]; ctx.lineWidth = Math.max(1.5, u * .05); ctx.beginPath(); ctx.moveTo(k + (i - 1) * u * .14, cy); ctx.lineTo(k + (i - 1) * u * .16 + ph, cy + side * u * .1 - u * .06); ctx.lineTo(k + (i - 1) * u * .2 + ph, b - lift * .3); ctx.stroke(); } // too many limbs
    ctx.beginPath(); ctx.ellipse(k, cy, u * .3, u * .14, 0, 0, TAU); ctx.fillStyle = shade(ctx, k, cy, u * .3, p[2], p[0]); ctx.fill(); outline(ctx, Math.max(1, u * .02), "#3b2a2a");
    ctx.strokeStyle = "#b9a49a"; ctx.lineWidth = 1; for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.arc(k + i * u * .08, cy - u * .04, u * .035, Math.PI, 0); ctx.stroke(); } // ribs
    const hx = k + flip * u * .3; ctx.beginPath(); ctx.ellipse(hx, cy - u * .02, u * .12, u * .11, 0, 0, TAU); ctx.fillStyle = p[0]; ctx.fill(); outline(ctx, Math.max(1, u * .02), "#3b2a2a");
    ctx.fillStyle = "#1a0a0c"; ctx.beginPath(); ctx.ellipse(hx + flip * u * .03, cy, u * .06, u * .07, 0, 0, TAU); ctx.fill(); // eyeless mouth
    ctx.fillStyle = "#f4ece6"; for (let i = 0; i < 5; i++) { const a = i * TAU / 5; ctx.fillRect(hx + flip * u * .03 + Math.cos(a) * u * .045, cy + Math.sin(a) * u * .05, Math.max(1, u * .015), Math.max(1, u * .02)); }
  },
  hangedChoir(ctx, q) {
    const { k, b, u, t, p, e } = q, top = b - u * 1.9, aloft = e.aloft;
    ctx.strokeStyle = "#2b2622"; ctx.lineWidth = Math.max(2, u * .04); ctx.beginPath(); ctx.moveTo(k - u * .5, top); ctx.lineTo(k + u * .5, top); ctx.stroke(); // ceiling beam
    for (let i = 0; i < 4; i++) {
      const L = attackLimbs(e, q.state, PENTAGON_LIMBS), x = k + (i - 1.5) * u * .26, swing = Math.sin(t * 1.3 + i * 1.7) * u * .05 + q.flip * u * (.24 * L.h * (1 - i * .12) - .14 * L.d), len = u * (.6 + (i % 2) * .18), hy = top + len;
      ctx.strokeStyle = "#5c554e"; ctx.lineWidth = Math.max(1, u * .015); ctx.setLineDash([u * .03, u * .02]); ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x + swing, hy - u * .1); ctx.stroke(); ctx.setLineDash([]); // chains
      ctx.beginPath(); ctx.moveTo(x + swing - u * .09, hy); ctx.quadraticCurveTo(x + swing, hy - u * .2, x + swing + u * .09, hy); ctx.lineTo(x + swing + u * .07, hy + u * .55); ctx.lineTo(x + swing - u * .07, hy + u * .55); ctx.closePath();
      ctx.fillStyle = shade(ctx, x + swing, hy + u * .2, u * .3, p[2], p[1]); ctx.fill(); outline(ctx, Math.max(1, u * .015), "#0b0908cc"); // shroud
      glow(ctx, x + swing, hy + u * .06, u * .1, p[3], aloft ? .3 : .7); ctx.fillStyle = p[3]; ctx.beginPath(); ctx.arc(x + swing - u * .025, hy + u * .06, u * .012, 0, TAU); ctx.arc(x + swing + u * .025, hy + u * .06, u * .012, 0, TAU); ctx.fill(); // lantern eyes
      ctx.strokeStyle = "#cbbfa866"; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x + swing - u * .05, hy + u * .55); ctx.lineTo(x + swing - u * .03, hy + u * .62); ctx.moveTo(x + swing + u * .04, hy + u * .55); ctx.lineTo(x + swing + u * .02, hy + u * .64); ctx.stroke(); // dangling feet
    }
    shadowAt(ctx, k, b, u * .4, u * .1, .3);
  },
  gnawingMaw(ctx, q) {
    const { k, b, u, t, p, e } = q, cy = b - u * .45, inhale = e.pack?.attack === "devourPull", L = attackLimbs(e, q.state, PENTAGON_LIMBS), open = inhale ? .9 + Math.sin(t * 14) * .08 : .45 + Math.sin(t * 2) * .1 + .5 * L.d - .3 * L.h;
    ctx.fillStyle = "#2b2420"; ctx.fillRect(k - u * .55, cy - u * .5, u * 1.1, u * 1); // masonry it lives in
    ctx.strokeStyle = "#141110"; ctx.lineWidth = 1; for (let r = 0; r < 4; r++) { ctx.beginPath(); ctx.moveTo(k - u * .55, cy - u * .5 + r * u * .25); ctx.lineTo(k + u * .55, cy - u * .5 + r * u * .25); ctx.stroke(); }
    ctx.beginPath(); ctx.ellipse(k, cy, u * .44, u * .38 * open + u * .06, 0, 0, TAU); ctx.fillStyle = shade(ctx, k, cy, u * .44, p[0], p[1]); ctx.fill(); // lips of flesh
    ctx.fillStyle = "#120607"; ctx.beginPath(); ctx.ellipse(k, cy, u * .34, u * .3 * open, 0, 0, TAU); ctx.fill(); // throat
    for (let i = 0; i < 14; i++) { const a = i * TAU / 14, rx = u * .34, ry = u * .3 * open; ctx.fillStyle = p[2]; ctx.beginPath(); ctx.moveTo(k + Math.cos(a) * rx, cy + Math.sin(a) * ry); ctx.lineTo(k + Math.cos(a + .11) * rx * .72, cy + Math.sin(a + .11) * ry * .72); ctx.lineTo(k + Math.cos(a + .22) * rx, cy + Math.sin(a + .22) * ry); ctx.fill(); } // ring of teeth
    ctx.strokeStyle = "#9c3a3f"; ctx.lineWidth = Math.max(1.5, u * .03); ctx.beginPath(); ctx.moveTo(k - u * .1, cy + u * .05); ctx.quadraticCurveTo(k, cy - u * .05 * open, k + u * .12, cy + u * .06); ctx.stroke(); // tongue
    if (inhale) for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + t * 4, r = u * (1.4 - ((t * 2 + i / 6) % 1)); ctx.fillStyle = "#e8d9c266"; ctx.fillRect(k + Math.cos(a) * r, cy + Math.sin(a) * r * .6, 2, 2); } // dust drawn in
  },
};

function drawLynxBody(ctx, k, b, u, t, p, flip, run, d = 0, h = 0) {
  const by = b - u * .38;
  ctx.lineCap = "round";
  for (const [lx, off] of [[-.22, 0], [-.12, Math.PI], [.14, Math.PI * .5], [.24, Math.PI * 1.5]]) { ctx.strokeStyle = p[1]; ctx.lineWidth = Math.max(2, u * .06); const fore = lx > 0 ? 1 : 0; ctx.beginPath(); ctx.moveTo(k + flip * lx * u, by + u * .08); ctx.lineTo(k + flip * lx * u + Math.sin(run + off) * u * .08 + fore * flip * u * (.24 * h - .06 * d), b - u * .02 - fore * u * (.22 * d + .12 * h)); ctx.stroke(); }
  ctx.beginPath(); ctx.moveTo(k - flip * u * .34, by); ctx.quadraticCurveTo(k, by - u * .2, k + flip * u * .3, by - u * .04); ctx.quadraticCurveTo(k + flip * u * .05, by + u * .2, k - flip * u * .34, by); ctx.closePath();
  ctx.fillStyle = shade(ctx, k, by, u * .4, p[0], p[1]); ctx.fill(); outline(ctx, Math.max(1, u * .03));
  ctx.strokeStyle = p[1]; ctx.lineWidth = Math.max(2, u * .05); ctx.beginPath(); ctx.moveTo(k - flip * u * .32, by - u * .02); ctx.quadraticCurveTo(k - flip * u * .55, by - u * .35, k - flip * u * .45, by - u * .48 + Math.sin(t * 4) * u * .05); ctx.stroke(); // tail
  const hx = k + flip * u * .34, hy = by - u * .14;
  ctx.beginPath(); ctx.ellipse(hx, hy, u * .15, u * .13, 0, 0, TAU); ctx.fillStyle = shade(ctx, hx, hy, u * .15, p[0], p[1]); ctx.fill(); outline(ctx, Math.max(1, u * .025));
  for (const side of [-1, 1]) { ctx.fillStyle = p[1]; ctx.beginPath(); ctx.moveTo(hx + side * u * .05, hy - u * .1); ctx.lineTo(hx + side * u * .1, hy - u * .26); ctx.lineTo(hx + side * u * .12, hy - u * .08); ctx.fill(); }
  for (let i = 0; i < 6; i++) { const a = -Math.PI * .9 + i * .3, r = u * (.2 + (i % 2) * .08); ctx.fillStyle = p[2] + "cc"; ctx.beginPath(); ctx.moveTo(hx - flip * u * .06, hy); ctx.lineTo(hx - flip * u * .06 + Math.cos(a) * r * flip, hy + Math.sin(a) * r); ctx.lineTo(hx - flip * u * .06 + Math.cos(a + .15) * r * .6 * flip, hy + Math.sin(a + .15) * r * .6); ctx.fill(); } // crystal mane
  eye(ctx, hx + flip * u * .07, hy - u * .02, u * .025, p[2]);
}

// Pack creature sprites (release 167). Each creature is several dozen gradient and path draws; a screen of them cost
// more than everything else in the overworld and pushed Firefox's canvas onto its slow software path. A creature is now
// painted into its own small image, repainted at most PACK_SPRITE.fps times a second (and at once when its pose or
// state changes), and that image is copied to the screen each frame. Movement stays smooth at the display's rate;
// only limb and glow animation steps at the sprite rate. The box (in creature units from the feet) holds every pose,
// boss glow and flight lift (measured for each kind, release 167); a hit flash, which lightens what lies beneath, is
// drawn directly over the copy.
export const INK_TINT = { body: "rgba(7,6,14,.88)", sheen: "rgba(150,170,215,.22)" }; // release 719
// Perf pack (perf P8): at 24 sprite frames a second a phone drawing 30 frames repainted a cached creature on 4 frames of 5,
// so the cache saved little (the Questing Beast: 0.98 ms cached, 1.10 painted every frame). An idle (or moving) creature now
// steps its limbs at `idleFps`; a windup or attack keeps `fps`. Each creature's steps are offset by a fixed share of a step
// (from its id), so a screen of them does not repaint all on the same frame.
export const PACK_SPRITE = { fps: 24, idleFps: 10, left: 1.5, right: 1.5, up: 3.1, down: .75, keep: 48, staleMs: 4000 };
const sprites = new Map();
function makeSpriteCanvas() { if (typeof OffscreenCanvas !== "undefined") return new OffscreenCanvas(1, 1); if (typeof document !== "undefined") return document.createElement("canvas"); return null; }
function spriteState(e) { const s0 = e.pack; return s0?.attack ? (s0.phase === "windup" ? "windup" : "attack") : "idle"; }
function drawPackSprite(ctx, e, s, now, facing, def) {
  if (e.kind === "triceratops" && e.mountView && e.mountHornPose) return false; // one live mount pose, no expanding sprite cache key
  if (e.kind === "astralWorm" || e.kind === "astralMirage") return false; // Continuous morphology has state outside the shared sprite key.
  const m = typeof ctx.getTransform === "function" && typeof ctx.drawImage === "function" ? ctx.getTransform() : null;
  if (!m || !Number.isFinite(m.a) || m.b || m.c || m.a <= 0 || m.d <= 0 || !e.id) return false;
  if (e.kind === "wormTentacle" || e.kind === "morphingBlob" || e.kind === "tremorWorm" || e.kind === "mountainTurtle" || e.kind === "nanobotKnight" || e.kind === "psychicCrystal" || e.kind === "voidWalker" || e.kind === "lightningGiant" || e.kind === "briarStag" || e.kind === "ashenMoth" || e.kind === "mothChrysalis" || e.kind === "crimsonTyrant" || e.kind === "doomChaser" || e.kind === "wildStego" || e.kind === "spinoRex" || e.kind === "triceratops" || e.kind === "earthApato" || e.kind === "apatoClone" || e.kind === "pachy" || MONSTER_PACK[e.kind]?.farKin || MONSTER_PACK[e.kind]?.roofKin || MONSTER_PACK[e.kind]?.adventureKin || MONSTER_PACK[e.kind]?.duelistKin || MONSTER_PACK[e.kind]?.angelKin) return false; // exceptional bodies/poses are painted directly, including the Walker's teleport and dash states
  const scale = Math.max(.6, Number(e.scale) || 1), u = s * scale, k = (e.x + .5) * s, b = (e.y + .82) * s - (["astralWorm","astralMirage"].includes(e.kind)?0:e.hopLift || 0) * s * .2;
  const L = PACK_SPRITE.left * u, R = PACK_SPRITE.right * u, U = PACK_SPRITE.up * u, D = PACK_SPRITE.down * u;
  let sp = sprites.get(e.id);
  if (!sp) { const canvas = makeSpriteCanvas(); if (!canvas) return false; let h = 0; for (let i = 0; i < e.id.length; i++) h = (h * 31 + e.id.charCodeAt(i)) >>> 0; sp = { canvas, key: null, used: now, off: (h % 997) / 997 }; sprites.set(e.id, sp); }
  const pose = spriteState(e), fps = pose === "idle" ? PACK_SPRITE.idleFps : PACK_SPRITE.fps;
  const flip = ["astralWorm","astralMirage"].includes(e.kind)&&e.astral?.facingX ? (e.astral.facingX<0?-1:1) : e.facingX ? (e.facingX < 0 ? -1 : 1) : facing === "left" ? -1 : 1, step = Math.floor(now * fps / 1000 + sp.off);
  const key = `${e.kind}|${fps}:${step}|${flip}|${pose}|${scale}|${s}|${m.a}|${m.d}|${!!e.boss}|${!!e.aloft}|${!!e.farInk}`;
  if (sp.key !== key) {
    const c = sp.canvas, w = Math.ceil((L + R) * m.a) + 2, h = Math.ceil((U + D) * m.d) + 2;
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    const g = c.getContext("2d"); if (!g) { sprites.delete(e.id); return false; }
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, h);
    // The creature's feet land at (L, U) in the sprite; paint it as if it stood at the origin of that frame.
    g.setTransform(m.a, 0, 0, m.d, (L - k) * m.a + 1, (U - b) * m.d + 1);
    g.globalAlpha = 1; g.globalCompositeOperation = "source-over";
    paintPackMonster(g, { ...e, hitFlash: 0, phasing: false, phases: false, illusion: false }, s, (step - sp.off) * 1000 / fps, facing, def, true);
    if (e.farInk) { g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = "source-atop"; g.fillStyle = INK_TINT.body; g.fillRect(0, 0, w, h); const sh = g.createLinearGradient(0, 0, 0, h); sh.addColorStop(0, INK_TINT.sheen); sh.addColorStop(.5, "rgba(0,0,0,0)"); g.fillStyle = sh; g.fillRect(0, 0, w, h); g.globalCompositeOperation = "source-over"; } // release 719: the Ink Wastes' creatures are ink-black (once per sprite frame, not per draw)
    sp.key = key;
  }
  sp.used = now;
  const alpha = ((e.phasing || (e.phases && e.untargetable)) ? .45 : e.aloft && e.kind === "cinderSeraph" ? .35 : 1) * (e.fleeFade ?? 1) * (e.roofWake > 0 ? .25 + .75 * roofWakeStage(e) / 4 : 1), prior = ctx.globalAlpha; // a roof dweller of the shared pack unfolds out of the air as it wakes
  ctx.globalAlpha = prior * alpha * (e.illusion ? .92 : 1);
  ctx.drawImage(sp.canvas, k - L - 1 / m.a, b - U - 1 / m.d, sp.canvas.width / m.a, sp.canvas.height / m.d);
  ctx.globalAlpha = prior;
  if (e.hitFlash > 0) { ctx.save(); ctx.globalCompositeOperation = "lighter"; glow(ctx, k, b - u * .4, u * .55, "#ffffff", .5); ctx.restore(); }
  if (sprites.size > PACK_SPRITE.keep) for (const [id, q] of sprites) if (now - q.used > PACK_SPRITE.staleMs || now < q.used) sprites.delete(id);
  return true;
}
export function packSpriteCount() { return sprites.size; }

// Draw one pack creature at its world position (s = tile size in pixels).
// ---- the Morphling (release 385; listener-morph.ts) ----------------------------------------------------------------------
// A huge, muscular, hunched body of dark violet flesh with ram horns and a cluster of eyes. Its arms never keep one shape:
// each stretches like putty and its end cycles fist → claw → tentacle → cable → stone. Spinning, the arms fan out round it;
// lunging, it becomes a writhing, toothed mass; sunk, only a bubbling pool and a few tips show.
const MORPH_INK = { flesh: "#3a1d44", mid: "#2a1433", deep: "#110812", sheen: "#9a62b0", rim: "#e08cff", cool: "#5fb8d8", vein: "#c45cff", core: "#ff7be6", eye: "#ff4fd8", bone: "#e2d6c0", horn: "#b9a888", cable: "#262a33", spark: "#9fe8ff" };
// A tapered limb along a quadratic spine from (x0,y0) through (cx,cy) to (x1,y1): filled body, a lit edge, ridges and suckers.
function morphTendril(ctx, x0, y0, cx, cy, x1, y1, w0, w1, t, i, opt = {}) {
  const C = MORPH_INK, N = 18, L = [], R = [], spine = [];
  for (let k = 0; k <= N; k++) {
    const f = k / N, wob = Math.sin(t * (opt.speed || 5) - f * 6 + i * 1.7) * (opt.wobble ?? .08) * f * Math.hypot(x1 - x0, y1 - y0);
    const x = (1 - f) * (1 - f) * x0 + 2 * (1 - f) * f * cx + f * f * x1, y = (1 - f) * (1 - f) * y0 + 2 * (1 - f) * f * cy + f * f * y1;
    const dx = 2 * (1 - f) * (cx - x0) + 2 * f * (x1 - cx), dy = 2 * (1 - f) * (cy - y0) + 2 * f * (y1 - cy), m = Math.hypot(dx, dy) || 1, nx = -dy / m, ny = dx / m;
    const w = (w0 + (w1 - w0) * Math.pow(f, .8)) * (1 + .12 * Math.sin(f * 9 + t * 3 + i)) / 2;
    spine.push([x + nx * wob, y + ny * wob, nx, ny, w]); L.push([x + nx * (wob + w), y + ny * (wob + w)]); R.push([x + nx * (wob - w), y + ny * (wob - w)]);
  }
  ctx.beginPath(); ctx.moveTo(L[0][0], L[0][1]); for (const p of L) ctx.lineTo(p[0], p[1]); for (let k = R.length - 1; k >= 0; k--) ctx.lineTo(R[k][0], R[k][1]); ctx.closePath();
  const g = ctx.createLinearGradient(L[0][0], L[0][1], R[0][0], R[0][1]); g.addColorStop(0, opt.light || C.sheen); g.addColorStop(.45, opt.base || C.flesh); g.addColorStop(1, C.deep);
  ctx.fillStyle = g; ctx.fill(); if (opt.outline !== false) { ctx.lineWidth = Math.max(1, w0 * .08); ctx.strokeStyle = "#07040acc"; ctx.stroke(); }
  ctx.lineCap = "round"; ctx.strokeStyle = (opt.rim || C.rim) + "88"; ctx.lineWidth = Math.max(1, w0 * .1); ctx.beginPath(); for (let k = 1; k < N - 1; k++) { const [x, y, nx, ny, w] = spine[k]; ctx[k > 1 ? "lineTo" : "moveTo"](x + nx * w * .62, y + ny * w * .62); } ctx.stroke();
  if (opt.ridges !== false) { ctx.strokeStyle = C.deep + "66"; ctx.lineWidth = Math.max(.8, w0 * .035); for (let k = 3; k < N - 1; k += 3) { const [x, y, nx, ny, w] = spine[k]; ctx.beginPath(); ctx.moveTo(x + nx * w * .85, y + ny * w * .85); ctx.quadraticCurveTo(x - ny * w * .3, y + nx * w * .3, x - nx * w * .85, y - ny * w * .85); ctx.stroke(); } }
  if (opt.suckers) { for (let k = 4; k < N; k += 2) { const [x, y, nx, ny, w] = spine[k]; const r = Math.max(.8, w * .32); ctx.fillStyle = "#c98fd0"; ctx.beginPath(); ctx.ellipse(x - nx * w * .55, y - ny * w * .55, r, r * .8, 0, 0, TAU); ctx.fill(); ctx.fillStyle = C.deep; ctx.beginPath(); ctx.arc(x - nx * w * .55, y - ny * w * .55, r * .45, 0, TAU); ctx.fill(); } }
  const end = spine[N], prev = spine[N - 2]; return { x: end[0], y: end[1], a: Math.atan2(end[1] - prev[1], end[0] - prev[0]), w: end[4] * 2 };
}
// What a limb's end becomes, cycling: fist, claw, tentacle curl, cable plug, stone, dragon jaw.
function morphTip(ctx, tip, u, t, i, form) {
  const C = MORPH_INK, { x, y, a } = tip, r = Math.max(u * .09, tip.w * .9);
  ctx.save(); ctx.translate(x, y); ctx.rotate(a);
  if (form === 0) { // a knuckled fist
    const g = ctx.createRadialGradient(-r * .3, -r * .4, r * .1, 0, 0, r * 1.3); g.addColorStop(0, C.sheen); g.addColorStop(1, C.deep); ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(r * .35, 0, r * 1.15, r, 0, 0, TAU); ctx.fill(); outline(ctx, Math.max(1, u * .02));
    ctx.strokeStyle = C.deep; ctx.lineWidth = Math.max(1, u * .015); for (let k = -1; k <= 1; k++) { ctx.beginPath(); ctx.moveTo(r * .9, k * r * .45); ctx.lineTo(r * 1.35, k * r * .45); ctx.stroke(); }
  } else if (form === 1) { // hooked claws
    ctx.fillStyle = C.flesh; ctx.beginPath(); ctx.ellipse(0, 0, r * .9, r * .75, 0, 0, TAU); ctx.fill();
    for (let k = -1.5; k <= 1.5; k++) { ctx.fillStyle = C.bone; ctx.beginPath(); ctx.moveTo(r * .5, k * r * .4); ctx.quadraticCurveTo(r * 2, k * r * .7 - r * .2, r * 2.3, k * r * .9 + r * .5); ctx.quadraticCurveTo(r * 1.6, k * r * .5 + r * .1, r * .5, k * r * .4 + r * .28); ctx.closePath(); ctx.fill(); ctx.strokeStyle = "#5b4d3a"; ctx.lineWidth = Math.max(.8, u * .01); ctx.stroke(); }
  } else if (form === 2) { // a curling tentacle tip
    ctx.strokeStyle = C.flesh; ctx.lineCap = "round"; for (let k = 0; k < 3; k++) { ctx.lineWidth = Math.max(1, r * (.7 - k * .2)); ctx.beginPath(); ctx.arc(r * (1 + k * .4), 0, r * (.9 - k * .2), Math.PI + Math.sin(t * 4 + i + k) * .4, Math.PI * (2.4 - k * .2)); ctx.stroke(); }
  } else if (form === 3) { // a cable end, sparking
    ctx.fillStyle = C.cable; ctx.fillRect(-r * .2, -r * .55, r * 1.4, r * 1.1); ctx.fillStyle = "#59606b"; ctx.fillRect(r * .9, -r * .35, r * .5, r * .7); ctx.fillStyle = "#a8b0bb"; for (const k of [-.18, .18]) ctx.fillRect(r * 1.4, k * r - r * .06, r * .45, r * .12);
    glow(ctx, r * 1.9, 0, r * 1.4, C.spark, .6 + .3 * Math.sin(t * 24 + i)); ctx.fillStyle = "#eaffff"; ctx.beginPath(); ctx.arc(r * 1.9, 0, r * .18, 0, TAU); ctx.fill();
  } else if (form === 4) { // a fist of stone
    ctx.fillStyle = "#4d4552"; ctx.beginPath(); for (let k = 0; k < 7; k++) { const q = k * TAU / 7 + i, rr = r * (1.15 + .25 * Math.sin(k * 2.3 + i)); ctx[k ? "lineTo" : "moveTo"](r * .4 + Math.cos(q) * rr, Math.sin(q) * rr); } ctx.closePath(); ctx.fill(); outline(ctx, Math.max(1, u * .02)); ctx.strokeStyle = "#7a7180"; ctx.lineWidth = Math.max(.8, u * .012); ctx.beginPath(); ctx.moveTo(0, -r * .5); ctx.lineTo(r * .6, r * .1); ctx.lineTo(r * .3, r * .7); ctx.stroke();
  } else { // a dragon's head, mouth working
    const open = .25 + .2 * Math.sin(t * 6 + i), L = r * 2.6;
    for (const sg of [-1, 1]) { ctx.save(); ctx.rotate(sg * open); ctx.fillStyle = C.flesh; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(L, sg * r * .15); ctx.lineTo(L * .85, sg * r * .7); ctx.lineTo(0, sg * r * .8); ctx.closePath(); ctx.fill(); outline(ctx, Math.max(1, u * .015)); ctx.fillStyle = C.bone; for (let k = 1; k < 5; k++) { ctx.beginPath(); ctx.moveTo(L * k / 5, sg * r * .12); ctx.lineTo(L * k / 5 + r * .12, -sg * r * .15); ctx.lineTo(L * k / 5 + r * .24, sg * r * .12); ctx.fill(); } ctx.restore(); }
    eye(ctx, L * .25, -r * .55, Math.max(1, u * .02), C.eye);
  }
  ctx.restore();
}
// Release 389 (Tim: "it doesn't look very muscular... I like... the direction... like he has a chamber inside of him... increase
// the fidelity of his tentacles and arms and the overall look"): a hulking, V-shaped titan on goat's legs. Massive traps and
// deltoids, plated pectorals split by a glowing chamber of teeth, a ridged abdomen, two great arms that run out into tapered,
// ridged, suckered tendrils whose ends keep changing, a crown of back tentacles, and a low horned head full of eyes.
function drawMorphling(ctx, q) {
  const { k, b, u, t, flip, state, e } = q, C = MORPH_INK, m = e.morph || {}, br = Math.sin(t * 2.2) * u * .02, wind = state === "windup";
  if (m.sunk) { // under the floor: a bubbling pool and a few tips
    shadowAt(ctx, k, b, u * .8, u * .22, .7); const pg = ctx.createRadialGradient(k, b, 0, k, b, u * .7); pg.addColorStop(0, C.vein + "88"); pg.addColorStop(.5, C.deep); pg.addColorStop(1, C.deep + "00"); ctx.fillStyle = pg; ctx.beginPath(); ctx.ellipse(k, b, u * .75, u * .2, 0, 0, TAU); ctx.fill();
    for (let i = 0; i < 5; i++) { const x = k + Math.cos(t * 2 + i * 1.3) * u * .45, h = u * (.25 + .15 * Math.sin(t * 5 + i)); morphTendril(ctx, x, b, x + u * .1, b - h * .5, x - u * .06, b - h, u * .09, u * .015, t, i, { wobble: .2, ridges: false }); }
    return;
  }
  const lunging = m.move === "lunge" && m.lunge && m.lunge.gone > 0, spinning = m.move === "spin";
  shadowAt(ctx, k, b, u * .78, u * .2);
  glow(ctx, k, b - u * .75, u * 1.3, C.vein, .14 + .05 * Math.sin(t * 3));
  if (lunging) { // a writhing wave of tentacles with teeth
    const d = m.lunge.dir, ang = Math.atan2(d.y, d.x), cx = k, cy = b - u * .5;
    for (let i = 0; i < 11; i++) { const a = ang + Math.PI + (i - 5) * .2, len = u * (1.35 + .3 * Math.sin(t * 9 + i)); morphTendril(ctx, cx, cy, cx + Math.cos(a) * len * .5 + Math.sin(t * 8 + i) * u * .15, cy + Math.sin(a) * len * .5, cx + Math.cos(a + Math.sin(t * 6 + i) * .3) * len, cy + Math.sin(a) * len * .8, u * .22, u * .03, t * 1.5, i, { wobble: .14, suckers: i % 2 === 0 }); }
    const g = ctx.createRadialGradient(cx - u * .2, cy - u * .25, u * .1, cx, cy, u * .75); g.addColorStop(0, C.sheen); g.addColorStop(.45, C.flesh); g.addColorStop(1, C.deep); ctx.fillStyle = g; ctx.beginPath();
    for (let i = 0; i <= 28; i++) { const a2 = i / 28 * TAU, r = u * (.6 + .07 * Math.sin(a2 * 5 + t * 9) + .05 * Math.sin(a2 * 3 - t * 6)); ctx[i ? "lineTo" : "moveTo"](cx + Math.cos(a2 + ang) * r * 1.1, cy + Math.sin(a2 + ang) * r * .72); }
    ctx.closePath(); ctx.fill(); outline(ctx, Math.max(1.5, u * .025), C.rim + "aa");
    ctx.strokeStyle = C.vein + "99"; ctx.lineWidth = Math.max(1, u * .012); for (let i = 0; i < 6; i++) { const a2 = ang + Math.PI + (i - 2.5) * .35; ctx.beginPath(); ctx.moveTo(cx + Math.cos(a2) * u * .55, cy + Math.sin(a2) * u * .35); ctx.quadraticCurveTo(cx + Math.cos(a2) * u * .2, cy + Math.sin(a2) * u * .3, cx + Math.cos(ang) * u * .1, cy); ctx.stroke(); }
    for (let i = 0; i < 6; i++) eye(ctx, cx - Math.cos(ang) * u * .1 + Math.cos(i * 2.4) * u * .12, cy - u * .3 + Math.sin(i * 2.4) * u * .06, Math.max(1, u * .015), C.eye);
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(ang); ctx.fillStyle = "#070307"; ctx.beginPath(); ctx.ellipse(u * .35, 0, u * .38, u * .28, 0, 0, TAU); ctx.fill(); ctx.fillStyle = C.bone; for (let i = 0; i < 12; i++) { const a2 = i / 12 * TAU, x = u * .35 + Math.cos(a2) * u * .36, y = Math.sin(a2) * u * .26; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(u * .35 + Math.cos(a2) * u * .2, Math.sin(a2) * u * .14); ctx.lineTo(x + Math.cos(a2 + 1.6) * u * .05, y + Math.sin(a2 + 1.6) * u * .05); ctx.closePath(); ctx.fill(); } glow(ctx, u * .35, 0, u * .25, C.core, .5); ctx.restore();
    return;
  }
  const S = { x: k, y: b - u * 1.18 + br }; // the shoulder line
  const muscle = (x, y, rx, ry, rot, lit = .5) => { const g = ctx.createRadialGradient(x - rx * .35, y - ry * .45, rx * .1, x, y, Math.max(rx, ry) * 1.1); g.addColorStop(0, lit > .5 ? C.sheen : C.flesh); g.addColorStop(1, C.mid); ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rot, 0, TAU); ctx.fill(); ctx.strokeStyle = "#07040a99"; ctx.lineWidth = Math.max(1, u * .012); ctx.stroke(); };
  // Back tentacles: a crown fanning from behind the shoulders.
  for (let i = 0; i < 6; i++) {
    const side = i < 3 ? -1 : 1, j = i % 3, base = spinning ? t * 9 + i * TAU / 6 : -Math.PI / 2 + side * (.55 + j * .42) + Math.sin(t * 1.4 + i) * .18, len = u * (spinning ? 1.45 : .95 + .2 * Math.sin(t * 1.9 + i * 2.1) + j * .12);
    const x0 = S.x + side * u * (.25 + j * .1), y0 = S.y + u * .05, x1 = x0 + Math.cos(base) * len, y1 = y0 + Math.sin(base) * len;
    const tip = morphTendril(ctx, x0, y0, x0 + Math.cos(base - side * .9) * len * .6, y0 + Math.sin(base - side * .9) * len * .6, x1, y1, u * (.27 - j * .03), u * .025, t, i, { suckers: j === 1, wobble: .16, light: C.flesh, base: C.mid });
    if (j === 2) morphTip(ctx, tip, u, t, i, Math.floor(t * .6 + i * 1.37) % 6);
  }
  for (let i = 0; i < 7; i++) { const a2 = i / 7 * TAU + Math.sin(t + i) * .2, x0 = k + Math.cos(a2) * u * .32, y0 = b + Math.sin(a2) * u * .06, len = u * (.22 + .1 * Math.sin(t * 3 + i)); morphTendril(ctx, x0, y0, x0 + Math.cos(a2) * len * .6, y0 - u * .05, x0 + Math.cos(a2) * len, y0 + Math.sin(a2) * len * .25 - u * .02, u * .06, u * .01, t, i + 30, { ridges: false, outline: false, wobble: .3, light: C.flesh, base: C.mid }); } // spawn writhing at its feet
  // Goat's legs: a heavy thigh, a backward-bent shank, a cloven hoof.
  for (const sx of [-1, 1]) {
    const hip = { x: k + sx * u * .2, y: b - u * .46 }, knee = { x: k + sx * u * .36, y: b - u * .25 }, hock = { x: k + sx * u * .22, y: b - u * .13 }, hoof = { x: k + sx * u * .3, y: b - u * .02 };
    morphTendril(ctx, hip.x, hip.y, hip.x + sx * u * .2, hip.y + u * .02, knee.x, knee.y, u * .44, u * .22, t, sx + 20, { wobble: 0, ridges: false, outline: false, light: sx < 0 ? C.sheen : C.flesh });
    morphTendril(ctx, knee.x, knee.y, knee.x - sx * u * .02, knee.y + u * .1, hock.x, hock.y, u * .2, u * .13, t, sx + 22, { wobble: 0, ridges: false, outline: false });
    morphTendril(ctx, hock.x, hock.y, hock.x + sx * u * .02, hock.y + u * .06, hoof.x, hoof.y, u * .13, u * .1, t, sx + 24, { wobble: 0, ridges: false, outline: false });
    muscle(hip.x + sx * u * .08, hip.y + u * .08, u * .2, u * .14, sx * .5, sx < 0 ? .8 : .35);
    ctx.fillStyle = "#18121a"; for (const d of [-1, 1]) { ctx.beginPath(); ctx.moveTo(hoof.x + d * u * .015, hoof.y - u * .02); ctx.lineTo(hoof.x + d * u * .07, hoof.y - u * .015); ctx.lineTo(hoof.x + d * u * .06, b); ctx.lineTo(hoof.x + d * u * .005, b); ctx.closePath(); ctx.fill(); }
  }
  // The arms: deltoid, a swelling bicep, a heavy forearm, and from the wrist a tendril with a changing end.
  for (const sx of [-1, 1]) {
    const reach = spinning ? 1.35 : (.62 + .16 * Math.sin(t * 2.1 + sx)) * (wind ? 1.35 : 1), ang = spinning ? t * 9 + (sx > 0 ? 0 : Math.PI) : (sx > 0 ? .95 : Math.PI - .95) + Math.sin(t * 1.7 + sx * 2) * .12 - (wind ? sx * .5 : 0);
    const ax = k + sx * u * .66, ay = S.y + u * .14, el = { x: ax + sx * u * .2 + Math.cos(ang) * u * .12, y: ay + u * .38 }, wr = { x: el.x + Math.cos(ang) * u * .34, y: el.y + Math.sin(ang) * u * .34 };
    morphTendril(ctx, ax, ay, ax + sx * u * .2, ay + u * .16, el.x, el.y, u * .34, u * .24, t, sx + 5, { wobble: 0, ridges: false, outline: false, light: sx < 0 ? C.sheen : C.flesh }); // upper arm
    muscle(ax + sx * u * .1, ay + u * .2, u * .13, u * .17, sx * .3, sx < 0 ? .9 : .4); // bicep
    morphTendril(ctx, el.x, el.y, (el.x + wr.x) / 2 + sx * u * .06, (el.y + wr.y) / 2, wr.x, wr.y, u * .3, u * .2, t, sx + 7, { wobble: 0, ridges: false, outline: false, light: sx < 0 ? C.sheen : C.flesh }); // forearm
    { const g2 = ctx.createRadialGradient(el.x - u * .03, el.y - u * .03, 0, el.x, el.y, u * .13); g2.addColorStop(0, sx < 0 ? C.sheen : C.flesh); g2.addColorStop(1, C.flesh + "00"); ctx.fillStyle = g2; ctx.beginPath(); ctx.arc(el.x, el.y, u * .13, 0, TAU); ctx.fill(); } // the elbow, soft over the joint
    ctx.strokeStyle = C.vein + "99"; ctx.lineWidth = Math.max(1, u * .01); ctx.beginPath(); ctx.moveTo(ax + sx * u * .05, ay + u * .1); ctx.quadraticCurveTo(el.x - sx * u * .05, el.y - u * .05, wr.x, wr.y); ctx.stroke();
    { const g3 = ctx.createRadialGradient(wr.x - u * .03, wr.y - u * .03, 0, wr.x, wr.y, u * .15); g3.addColorStop(0, sx < 0 ? C.sheen : C.flesh); g3.addColorStop(.7, C.mid); g3.addColorStop(1, C.mid + "00"); ctx.fillStyle = g3; ctx.beginPath(); ctx.arc(wr.x, wr.y, u * .15, 0, TAU); ctx.fill(); } // the wrist swells into the tendril
    const tx = wr.x + Math.cos(ang + sx * .25) * u * reach, ty = wr.y + Math.sin(ang + sx * .25) * u * reach * .8;
    const tip = morphTendril(ctx, wr.x, wr.y, wr.x + Math.cos(ang - sx * .5) * u * reach * .55, wr.y + Math.sin(ang - sx * .5) * u * reach * .55, tx, ty, u * .19, u * .07, t, sx + 9, { suckers: true, wobble: .1 });
    morphTip(ctx, tip, u, t, sx + 3, Math.floor(t * .7 + (sx > 0 ? 2.5 : 0)) % 6);
  }
  // The torso: a V from massive shoulders to a narrow waist.
  const tg = ctx.createLinearGradient(k - u * .8, S.y, k + u * .8, b - u * .4); tg.addColorStop(0, C.sheen); tg.addColorStop(.35, C.flesh); tg.addColorStop(1, C.deep);
  ctx.beginPath(); ctx.moveTo(k - u * .24, b - u * .44); ctx.bezierCurveTo(k - u * .36, b - u * .7, k - u * .78, S.y + u * .25, k - u * .7, S.y + u * .02); ctx.quadraticCurveTo(k - u * .52, S.y - u * .2, k - u * .16, S.y - u * .14); ctx.lineTo(k + u * .16, S.y - u * .14); ctx.quadraticCurveTo(k + u * .52, S.y - u * .2, k + u * .7, S.y + u * .02); ctx.bezierCurveTo(k + u * .78, S.y + u * .25, k + u * .36, b - u * .7, k + u * .24, b - u * .44); ctx.closePath(); ctx.fillStyle = tg; ctx.fill(); outline(ctx, Math.max(1.5, u * .025));
  ctx.save(); ctx.clip(); { const lg = ctx.createLinearGradient(k - u * .75, 0, k + u * .75, 0); lg.addColorStop(0, C.rim + "40"); lg.addColorStop(.12, "#00000000"); lg.addColorStop(.75, "#00000000"); lg.addColorStop(1, "#000000aa"); ctx.fillStyle = lg; ctx.fillRect(k - u, S.y - u * .3, u * 2, u * 1.2); }
  ctx.strokeStyle = C.deep + "aa"; ctx.lineWidth = Math.max(1, u * .012); for (let r = 0; r < 4; r++) for (const sx of [-1, 1]) { ctx.beginPath(); ctx.moveTo(k + sx * u * .48, S.y + u * (.22 + r * .09)); ctx.quadraticCurveTo(k + sx * u * .58, S.y + u * (.26 + r * .09), k + sx * u * .6, S.y + u * (.34 + r * .09)); ctx.stroke(); }
  ctx.restore();
  muscle(k - u * .32, S.y - u * .08, u * .26, u * .12, -.25, .8); muscle(k + u * .32, S.y - u * .08, u * .26, u * .12, .25, .3); // traps
  muscle(k - u * .62, S.y + u * .1, u * .2, u * .2, 0, .9); muscle(k + u * .62, S.y + u * .1, u * .2, u * .2, 0, .4); // deltoids
  muscle(k - u * .22, S.y + u * .2, u * .24, u * .16, .12, .8); muscle(k + u * .22, S.y + u * .2, u * .24, u * .16, -.12, .4); // pectorals
  for (let r = 0; r < 3; r++) for (const sx of [-1, 1]) muscle(k + sx * u * .085, S.y + u * (.44 + r * .14), u * .075, u * .06, 0, sx < 0 ? .7 : .4); // the abdomen
  for (const sx of [-1, 1]) for (let r = 0; r < 3; r++) { ctx.strokeStyle = C.deep + "cc"; ctx.lineWidth = Math.max(1, u * .014); ctx.beginPath(); ctx.moveTo(k + sx * u * .3, S.y + u * (.34 + r * .1)); ctx.lineTo(k + sx * u * .42, S.y + u * (.3 + r * .1)); ctx.stroke(); } // serratus
  // The chamber: a split between the pectorals, glowing, rimmed with teeth.
  const gape = wind ? .16 : .07 + .02 * Math.sin(t * 4), cy = S.y + u * .38;
  glow(ctx, k, cy, u * .4, C.core, .35 + .15 * Math.sin(t * 5)); ctx.fillStyle = "#0a0309"; ctx.beginPath(); ctx.ellipse(k, cy, u * gape, u * .26, 0, 0, TAU); ctx.fill();
  const cg = ctx.createRadialGradient(k, cy, 0, k, cy, u * .2); cg.addColorStop(0, "#fff0fb"); cg.addColorStop(.3, C.core); cg.addColorStop(1, C.core + "00"); ctx.fillStyle = cg; ctx.beginPath(); ctx.ellipse(k, cy, u * gape * .7, u * .18, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = C.bone; for (let i = 0; i < 7; i++) { const y = cy - u * .22 + i * u * .073; for (const sx of [-1, 1]) { ctx.beginPath(); ctx.moveTo(k + sx * u * gape, y - u * .025); ctx.lineTo(k + sx * u * gape * .25, y); ctx.lineTo(k + sx * u * gape, y + u * .025); ctx.closePath(); ctx.fill(); } }
  for (let i = 0; i < 6; i++) { const f = ((t * .6 + i / 6) % 1), x = k + Math.sin(i * 2.1 + t * 2) * u * .05 * (1 + f), y = cy - f * u * .55; ctx.fillStyle = C.core + Math.round((1 - f) * 200).toString(16).padStart(2, "0"); ctx.beginPath(); ctx.arc(x, y, Math.max(.8, u * .014 * (1 - f * .5)), 0, TAU); ctx.fill(); } // motes rising from the chamber
  ctx.strokeStyle = C.vein + "aa"; ctx.lineWidth = Math.max(1, u * .012); for (let i = 0; i < 5; i++) { const sx = i % 2 ? 1 : -1; ctx.beginPath(); ctx.moveTo(k + sx * u * .12, cy - u * .1 + i * u * .05); ctx.bezierCurveTo(k + sx * u * .3, cy - u * .2 + i * u * .06, k + sx * u * .45, cy + i * u * .03, k + sx * u * .58, cy - u * .3 + i * u * .02); ctx.stroke(); }
  // The head (release 391; Tim: "remove his horns... make his head... more mechanical, electromechanical, like cyborg...
  // tubes... Ghost in the Shell... but not so overly futuristic... more so like Remnant: From the Ashes"): a hunched skull of
  // flesh caged in corroded, riveted iron, a slatted breathing grille over the jaw with ribbed hoses running down into the
  // shoulders, cables from the back of the skull, and mismatched optics: one big dull lens and a small cluster.
  const hx = k + flip * u * .03, hy = S.y - u * .13, iron = (x0, y0, x1, y1) => { const g = ctx.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, "#8d877c"); g.addColorStop(.45, "#4e4a45"); g.addColorStop(1, "#1f1c1b"); return g; };
  const hose = (x0, y0, cx, cy, x1, y1, w) => { ctx.lineCap = "round"; ctx.strokeStyle = "#141114"; ctx.lineWidth = w * 1.25; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(cx, cy, x1, y1); ctx.stroke(); ctx.strokeStyle = "#3b3634"; ctx.lineWidth = w; ctx.stroke(); ctx.strokeStyle = "#6d665e"; ctx.lineWidth = Math.max(.8, w * .25); ctx.stroke();
    ctx.strokeStyle = "#141114"; ctx.lineWidth = Math.max(.8, w * .14); for (let r = 1; r < 10; r++) { const f = r / 10, x = (1 - f) ** 2 * x0 + 2 * (1 - f) * f * cx + f * f * x1, y = (1 - f) ** 2 * y0 + 2 * (1 - f) * f * cy + f * f * y1, dx = 2 * (1 - f) * (cx - x0) + 2 * f * (x1 - cx), dy = 2 * (1 - f) * (cy - y0) + 2 * f * (y1 - cy), m = Math.hypot(dx, dy) || 1; ctx.beginPath(); ctx.moveTo(x - dy / m * w * .55, y + dx / m * w * .55); ctx.lineTo(x + dy / m * w * .55, y - dx / m * w * .55); ctx.stroke(); } };
  for (const sx of [-1, 1]) { ctx.strokeStyle = "#1a1719"; ctx.lineWidth = Math.max(1, u * .016); ctx.beginPath(); ctx.moveTo(hx + sx * u * .1, hy - u * .12); ctx.bezierCurveTo(hx + sx * u * .25, hy - u * .3, hx + sx * u * .42, hy - u * .2, hx + sx * u * .48, S.y + u * .02); ctx.stroke(); ctx.strokeStyle = "#5b2a2a"; ctx.lineWidth = Math.max(.8, u * .007); ctx.stroke(); } // cables from the back of the skull
  ctx.fillStyle = shade(ctx, hx, hy, u * .22, C.sheen, C.deep); ctx.beginPath(); ctx.moveTo(hx - u * .17, hy - u * .02); ctx.quadraticCurveTo(hx - u * .02, hy - u * .26, hx + u * .17, hy - u * .04); ctx.quadraticCurveTo(hx + u * .15, hy + u * .14, hx, hy + u * .2); ctx.quadraticCurveTo(hx - u * .15, hy + u * .14, hx - u * .17, hy - u * .02); ctx.fill(); outline(ctx, Math.max(1, u * .02)); // the skull of flesh
  ctx.fillStyle = iron(hx - u * .18, hy - u * .25, hx + u * .1, hy + u * .05); ctx.beginPath(); ctx.moveTo(hx - u * .19, hy + u * .02); ctx.quadraticCurveTo(hx - u * .17, hy - u * .2, hx - u * .02, hy - u * .245); ctx.quadraticCurveTo(hx + u * .12, hy - u * .24, hx + u * .16, hy - u * .12); ctx.lineTo(hx + u * .05, hy - u * .1); ctx.lineTo(hx - u * .02, hy - u * .02); ctx.lineTo(hx - u * .1, hy + u * .05); ctx.closePath(); ctx.fill(); outline(ctx, Math.max(1, u * .016), "#0d0b0c"); // the iron cage over the crown
  ctx.fillStyle = "#7a4a2c88"; for (const [rx, ry, rr] of [[-.12, -.15, .03], [.06, -.2, .022], [-.15, -.02, .02]]) { ctx.beginPath(); ctx.arc(hx + rx * u, hy + ry * u, rr * u, 0, TAU); ctx.fill(); } // rust
  ctx.strokeStyle = "#1a1719"; ctx.lineWidth = Math.max(.8, u * .009); ctx.beginPath(); ctx.moveTo(hx - u * .17, hy - u * .08); ctx.lineTo(hx + u * .1, hy - u * .17); ctx.stroke(); // a plate seam
  ctx.fillStyle = "#b9b1a3"; for (const [rx, ry] of [[-.16, -.06], [-.13, -.16], [-.04, -.22], [.07, -.21], [.13, -.13], [-.08, .02]]) { ctx.beginPath(); ctx.arc(hx + rx * u, hy + ry * u, Math.max(.8, u * .009), 0, TAU); ctx.fill(); } // rivets
  // The jaw grille, and its hoses down into the shoulders.
  for (const sx of [-1, 1]) hose(hx + sx * u * .07, hy + u * .14, hx + sx * u * .22, hy + u * .32, hx + sx * u * .36, S.y + u * .1, Math.max(2, u * .05));
  ctx.fillStyle = iron(hx - u * .1, hy + u * .04, hx + u * .1, hy + u * .22); ctx.beginPath(); ctx.moveTo(hx - u * .11, hy + u * .05); ctx.lineTo(hx + u * .11, hy + u * .05); ctx.lineTo(hx + u * .08, hy + u * .19); ctx.lineTo(hx, hy + u * .22); ctx.lineTo(hx - u * .08, hy + u * .19); ctx.closePath(); ctx.fill(); outline(ctx, Math.max(1, u * .014), "#0d0b0c");
  ctx.strokeStyle = "#0d0b0c"; ctx.lineWidth = Math.max(.8, u * .012); for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(hx + i * u * .03, hy + u * .08); ctx.lineTo(hx + i * u * .026, hy + u * .18); ctx.stroke(); }
  glow(ctx, hx, hy + u * .14, u * .08, C.core, .25 + .15 * Math.sin(t * 3)); // breath glowing through the slats
  // The optics: one big dull lens in an iron socket, a cluster of small ones on the other side.
  const big = { x: hx + flip * u * .07, y: hy - u * .03 }, small = { x: hx - flip * u * .075, y: hy - u * .045 };
  ctx.fillStyle = "#1a1719"; ctx.beginPath(); ctx.arc(big.x, big.y, u * .058, 0, TAU); ctx.fill(); ctx.strokeStyle = "#6d665e"; ctx.lineWidth = Math.max(1, u * .012); ctx.stroke();
  const lens = ctx.createRadialGradient(big.x - u * .012, big.y - u * .012, 0, big.x, big.y, u * .042); lens.addColorStop(0, "#ffd2a0"); lens.addColorStop(.35, "#ff6a2a"); lens.addColorStop(1, "#3a0d06"); ctx.fillStyle = lens; ctx.beginPath(); ctx.arc(big.x, big.y, u * .04, 0, TAU); ctx.fill();
  glow(ctx, big.x, big.y, u * .1, "#ff6a2a", .3 + .1 * Math.sin(t * 2.5));
  for (const [dx, dy, r] of [[0, 0, .018], [-.025, .025, .012], [.02, .028, .01]]) { ctx.fillStyle = "#1a1719"; ctx.beginPath(); ctx.arc(small.x + dx * u, small.y + dy * u, (r + .007) * u, 0, TAU); ctx.fill(); ctx.fillStyle = "#ff5a3a"; ctx.beginPath(); ctx.arc(small.x + dx * u, small.y + dy * u, r * u * (.8 + .2 * Math.sin(t * 5 + dx * 50)), 0, TAU); ctx.fill(); }
}
function drawMorphWorm(ctx, q) {
  const { k, b, u, t, e } = q, C = MORPH_INK, f = e.facing || { x: 1, y: 0 }, ang = Math.atan2(f.y, f.x), nip = (e.nipUntil || 0) > t * 1000 ? .35 : 0, segs = 7;
  shadowAt(ctx, k, b, u * .5, u * .12);
  for (let i = segs - 1; i >= 0; i--) { const back = i * u * .16, wig = Math.sin(t * 12 - i * .9 + (e.seed || 1)) * u * .1, x = k - Math.cos(ang) * back - Math.sin(ang) * wig, y = b - u * .18 - Math.sin(ang) * back * .6 + Math.cos(ang) * wig * .6 - (i === 0 ? nip * u : 0), r = u * (.17 - i * .012);
    ctx.fillStyle = i % 2 ? C.flesh : C.sheen; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); outline(ctx, Math.max(1, u * .03)); if (i === 0) { ctx.fillStyle = "#080306"; ctx.beginPath(); ctx.arc(x + Math.cos(ang) * r * .5, y, r * .45, 0, TAU); ctx.fill(); ctx.fillStyle = C.bone; ctx.beginPath(); ctx.arc(x + Math.cos(ang) * r * .5, y, r * .45, 0, TAU); ctx.lineWidth = Math.max(1, u * .02); ctx.strokeStyle = C.bone; ctx.stroke(); } }
}
// The Morphling's reach in world space (drawn with the pack effects): cables and their pulses, the stretching jaw arm,
// the lunge's warning band and where it will rise from the floor.
export function drawMorphEffects(ctx, enemies, s, drawNow, quiet = false) {
  const C = MORPH_INK;
  for (const e of enemies || []) {
    const m = e.morph; if (!m || e.dead || e.farArrayBoss !== "listener") continue; const now = m.clock != null ? morphClock(e) : drawNow; // version 2: the fight's own clock
    ctx.save(); ctx.lineCap = "round";
    for (const c of m.cables || []) {
      if (now >= c.until) continue; const live = now >= c.liveAt, ax = c.a.x * s, ay = c.a.y * s, bx = c.b.x * s, by = c.b.y * s;
      ctx.strokeStyle = live ? C.cable : DANGER.edge; ctx.lineWidth = live ? Math.max(2, s * .1) : Math.max(1, s * .04); ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
      if (live) { ctx.strokeStyle = C.sheen + "77"; ctx.lineWidth = Math.max(1, s * .03); ctx.stroke(); const f = ((now - c.liveAt) / 1000) * 8 / Math.max(1, c.len), g = f - 2 * Math.floor(f / 2), u2 = g <= 1 ? g : 2 - g, px = ax + (bx - ax) * u2, py = ay + (by - ay) * u2; glow(ctx, px, py, s * .7, "#9fe8ff", .7); ctx.fillStyle = "#e9fbff"; ctx.beginPath(); ctx.arc(px, py, s * .16, 0, TAU); ctx.fill(); }
      else { ctx.fillStyle = C.vein + "88"; ctx.beginPath(); ctx.arc(bx, by, s * .12, 0, TAU); ctx.fill(); }
    }
    if (m.move === "jaw" && m.jaw) { // the arm stretches out, and a dragon's head opens at its end
      const j = m.jaw, reach = Math.min(1, (now - m.t0) / 650), fx = j.from.x * s, fy = (j.from.y - .3) * s, tx = (j.from.x + (j.to.x - j.from.x) * reach) * s, ty = (j.from.y - .3 + (j.to.y - j.from.y + .3) * reach) * s, ang = Math.atan2(ty - fy, tx - fx), open = j.bit ? 0 : Math.min(1, Math.max(0, (now - m.t0 - 650) / 450)) * .7;
      ctx.fillStyle = DANGER.fill; ctx.strokeStyle = DANGER.edge; ctx.lineWidth = Math.max(1, s * .04); ctx.beginPath(); ctx.arc(j.to.x * s, j.to.y * s, 1.15 * s, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = C.flesh; ctx.lineWidth = Math.max(3, s * .22); ctx.beginPath(); ctx.moveTo(fx, fy); ctx.quadraticCurveTo((fx + tx) / 2 + (quiet ? 0 : Math.sin(drawNow / 80)) * s * .3, (fy + ty) / 2 - s * .6, tx, ty); ctx.stroke(); ctx.strokeStyle = C.sheen + "88"; ctx.lineWidth = Math.max(1, s * .06); ctx.stroke();
      ctx.translate(tx, ty); ctx.rotate(ang); const L = s * .9;
      for (const sg of [-1, 1]) { ctx.save(); ctx.rotate(sg * open); ctx.fillStyle = C.flesh; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(L, sg * s * .08); ctx.lineTo(L * .85, sg * s * .3); ctx.lineTo(0, sg * s * .32); ctx.closePath(); ctx.fill(); outline(ctx, Math.max(1, s * .03)); ctx.fillStyle = C.bone; for (let i = 1; i < 6; i++) { ctx.beginPath(); ctx.moveTo(L * i / 6, sg * s * .06); ctx.lineTo(L * i / 6 + s * .05, -sg * s * .06); ctx.lineTo(L * i / 6 + s * .1, sg * s * .06); ctx.fill(); } if (sg < 0) eye(ctx, L * .35, -s * .2, Math.max(1, s * .05), C.eye); ctx.restore(); }
      ctx.rotate(-ang); ctx.translate(-tx, -ty);
    }
    if (m.move === "beams" && m.beams) { // release 389: four beams in a cross, turning round it
      const bm = m.beams, live = now >= bm.liveAt, cx = (e.x + .5) * s, cy = (e.y + .45) * s, L = MORPH_FORM.beams.length * s;
      for (let i = 0; i < MORPH_FORM.beams.count; i++) { const a = beamAngle(bm, i, now), ex = cx + Math.cos(a) * L, ey = cy + Math.sin(a) * L;
        if (!live) { ctx.strokeStyle = DANGER.edge; ctx.lineWidth = Math.max(1, s * .08); ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(ex, ey); ctx.stroke(); continue; }
        for (const [w, c] of [[s * .9, "#c45cff22"], [s * .5, "#e08cff55"], [s * .22, "#ff9bf0cc"], [s * .08, "#fff2fd"]]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(ex, ey); ctx.stroke(); }
        glow(ctx, cx, cy, s * .8, "#ff7be6", .5); }
    }
    if (m.move === "lunge" && m.lunge && now < m.lunge.goAt) { const l = m.lunge, x = l.from.x * s, y = l.from.y * s, ang = Math.atan2(l.dir.y, l.dir.x); ctx.translate(x, y); ctx.rotate(ang); ctx.fillStyle = Math.floor(now / 90) % 2 ? DANGER.fillStrong : DANGER.fill; ctx.fillRect(0, -s * .75, s * 9, s * 1.5); ctx.rotate(-ang); ctx.translate(-x, -y); }
    drawMorphV2(ctx, e, m, s, now, drawNow, quiet);
    if (m.move === "sink" && m.sink) { const x = (m.sink.to.x + .5) * s, y = (m.sink.to.y + .82) * s, k2 = Math.min(1, (now - m.t0) / 1300); ctx.fillStyle = DANGER.fill; ctx.strokeStyle = DANGER.edge; ctx.lineWidth = Math.max(1, s * .05); ctx.beginPath(); ctx.ellipse(x, y, s * 2.3, s * .7, 0, 0, TAU); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.ellipse(x, y, s * 2.3 * k2, s * .7 * k2, 0, 0, TAU); ctx.stroke(); ctx.fillStyle = C.deep + "aa"; ctx.beginPath(); ctx.ellipse(x, y, s * .5 * k2, s * .15 * k2, 0, 0, TAU); ctx.fill(); }
    ctx.restore();
  }
}

// The Morphling's version-2 moves (listener-morph.ts): tentacles (a marked ring, then a tentacle bursting up), the slam (a marked circle,
// then a ripple), the thrown emitters (in flight, landed with a thin cross, then spinning live beams, fading). Reduced motion: no
// wriggle or flicker. Nothing allocated (module scratch).
const EM = { x: 0, y: 0, z: 0 };
function drawMorphV2(ctx, e, m, s, now, drawNow, quiet) {
  const C = MORPH_INK, T = MORPH_FORM.tentacles, t = quiet ? 0 : drawNow / 1000;
  for (const q of m.tent || []) { if (!q.on) continue; const x = q.x * s, y = q.y * s;
    if (now < q.riseAt) { const k = Math.max(0, 1 - (q.riseAt - now) / (T.telegraph * 1000)); ctx.fillStyle = k > .7 ? DANGER.fillStrong : DANGER.fill; ctx.strokeStyle = DANGER.edge; ctx.lineWidth = Math.max(1, s * .05);
      ctx.beginPath(); ctx.ellipse(x, y, T.radius * s, T.radius * s * .55, 0, 0, TAU); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.ellipse(x, y, T.radius * s * k, T.radius * s * .55 * k, 0, 0, TAU); ctx.stroke();
      ctx.strokeStyle = C.deep; for (let i = 0; i < 4; i++) { const a = i * 1.57 + q.x; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * T.radius * s * k, y + Math.sin(a) * T.radius * s * .55 * k); ctx.stroke(); } continue; }
    const up = Math.min(1, (now - q.riseAt) / (T.rise * 1000)), down = Math.max(0, Math.min(1, (q.downAt - now) / 250)), h = 1.5 * s * up * down, sway = Math.sin(t * 6 + q.x * 3) * s * .12;
    ctx.fillStyle = C.deep + "cc"; ctx.beginPath(); ctx.ellipse(x, y, s * .55, s * .22, 0, 0, TAU); ctx.fill(); // the torn floor
    for (let i = 7; i >= 0; i--) { const f = i / 7, yy = y - h * f, xx = x + sway * f * f, r = s * (.26 - f * .19); ctx.fillStyle = i % 2 ? C.flesh : C.sheen; ctx.beginPath(); ctx.arc(xx, yy, Math.max(1, r), 0, TAU); ctx.fill(); outline(ctx, Math.max(1, s * .025)); if (i % 2 === 0 && i < 7) { ctx.fillStyle = C.bone; ctx.beginPath(); ctx.arc(xx + r * .5, yy, Math.max(1, r * .25), 0, TAU); ctx.fill(); } }
    if (up < 1 && !quiet) { ctx.strokeStyle = C.bone + "aa"; ctx.lineWidth = Math.max(1, s * .04); for (let i = 0; i < 5; i++) { const a = i * 1.26; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * s * .7 * up, y + Math.sin(a) * s * .3 * up - s * .3 * up); ctx.stroke(); } } }
  const S = m.slam; if (m.move === "slam" && S) { const R = MORPH_FORM.slam, x = S.x * s, y = S.y * s;
    if (!S.hit) { const k = Math.min(1, (now - m.t0) / (R.telegraph * 1000)); ctx.fillStyle = Math.floor(drawNow / 90) % 2 && k > .6 && !quiet ? DANGER.fillStrong : DANGER.fill; ctx.strokeStyle = DANGER.edge; ctx.lineWidth = Math.max(1, s * .06);
      ctx.beginPath(); ctx.ellipse(x, y, R.radius * s, R.radius * s * .6, 0, 0, TAU); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.ellipse(x, y, R.radius * s * k, R.radius * s * .6 * k, 0, 0, TAU); ctx.stroke(); }
    else { const age = (now - S.hitAt) / 1000, a = Math.max(0, 1 - age * 2); if (a > 0) { ctx.fillStyle = `rgba(255,170,230,${.35 * a})`; ctx.beginPath(); ctx.ellipse(x, y, R.radius * s, R.radius * s * .6, 0, 0, TAU); ctx.fill(); }
      ctx.strokeStyle = C.deep; ctx.lineWidth = Math.max(1, s * .05); for (let i = 0; i < 8; i++) { const ang = i * .785 + .3; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(ang) * R.radius * s * 1.1, y + Math.sin(ang) * R.radius * s * .66); ctx.stroke(); } // cracks
      if (S.ripple > R.radius && S.ripple <= R.ripple.outer) { ctx.strokeStyle = "#ffd2f4"; ctx.lineWidth = Math.max(2, s * .12); ctx.beginPath(); ctx.ellipse(x, y, S.ripple * s, S.ripple * s * .6, 0, 0, TAU); ctx.stroke(); ctx.strokeStyle = DANGER.edge; ctx.lineWidth = Math.max(1, s * .04); ctx.stroke(); } } }
  for (const q of m.emit || []) { if (!q.on) continue; const E = MORPH_FORM.emitters, fade = now >= q.until ? Math.max(0, 1 - (now - q.until) / (E.fade * 1000)) : 1; emitterAt(q, now, EM); const x = EM.x * s, y = EM.y * s, L = E.length * s;
    ctx.save(); ctx.globalAlpha *= fade;
    if (now < q.landAt) { ctx.fillStyle = "rgba(0,0,0,.3)"; ctx.beginPath(); ctx.ellipse(q.x * s, q.y * s, s * .3, s * .12, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = DANGER.edge; ctx.lineWidth = Math.max(1, s * .04); ctx.beginPath(); ctx.ellipse(q.x * s, q.y * s, s * .5, s * .22, 0, 0, TAU); ctx.stroke(); }
    else if (now < q.until) for (let i = 0; i < 4; i++) { const a = emitterAngle(q, i, now), ex = x + Math.cos(a) * L, ey = y + Math.sin(a) * L;
      if (now < q.liveAt) { ctx.strokeStyle = DANGER.edge; ctx.lineWidth = Math.max(1, s * .07); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(ex, ey); ctx.stroke(); continue; }
      for (const [w, c] of [[s * .8, "#c45cff22"], [s * .45, "#e08cff55"], [s * .2, "#ff9bf0cc"], [s * .07, "#fff2fd"]]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(ex, ey); ctx.stroke(); } }
    const hy = y - EM.z * s; glow(ctx, x, hy - s * .2, s * .7, "#ff7be6", .45); ctx.fillStyle = "#1a0f22"; ctx.beginPath(); ctx.ellipse(x, hy - s * .1, s * .26, s * .16, 0, 0, TAU); ctx.fill(); outline(ctx, Math.max(1, s * .03));
    ctx.fillStyle = C.flesh; for (let i = 0; i < 4; i++) { const a = emitterAngle(q, i, Math.max(q.liveAt, now)); ctx.beginPath(); ctx.arc(x + Math.cos(a) * s * .26, hy - s * .1 + Math.sin(a) * s * .14, s * .07, 0, TAU); ctx.fill(); }
    ctx.fillStyle = "#ffd6fa"; ctx.beginPath(); ctx.arc(x, hy - s * .16, s * (.09 + (quiet ? 0 : .02 * Math.sin(drawNow / 60))), 0, TAU); ctx.fill();
    ctx.restore(); }
}
// The mirror form's moves (listener-mirror.ts MIRROR_FORM: the Fissure, the Lance, Returning Blades, the counter cut) and its lava, in
// world space with the pack effects. Fight clock for timing, the draw clock for flicker; reduced motion: no flicker.
export function drawMirrorEffects(ctx, enemies, s, drawNow, quiet = false) {
  const M = MIRROR_FORM;
  for (const e of enemies || []) {
    const st = e.mirror; if (!st || e.dead || e.farArrayBoss !== "listener" || st.v !== M.version) continue; const now = mirrorClock(e), t = quiet ? 0 : drawNow / 1000;
    ctx.save(); ctx.lineCap = "round";
    for (const L of st.lava) { if (!L.on || now >= L.until) continue; const a = Math.min(1, (L.until - now) / 600), fl = quiet ? 0 : Math.sin(t * 9 + L.x0) * .08;
      for (const [w, c] of [[M.lava.radius * 2.2, `rgba(90,20,6,${.55 * a})`], [M.lava.radius * 1.5, `rgba(255,90,20,${.55 * a})`], [M.lava.radius * .6 + fl, `rgba(255,214,120,${.8 * a})`]]) { ctx.strokeStyle = c; ctx.lineWidth = Math.max(1, w * s); ctx.beginPath(); ctx.moveTo(L.x0 * s, L.y0 * s); ctx.lineTo(L.x1 * s, L.y1 * s); ctx.stroke(); } }
    const mv = st.mv;
    if ((st.move === "fissure" || st.move === "lance") && mv && !mv.hit) { const R = st.move === "fissure" ? M.fissure : M.lance, k = Math.min(1, 1 - (mv.hitAt - now) / (R.telegraph * 1000)), ax = mv.a.x * s, ay = mv.a.y * s, bx = mv.b.x * s, by = mv.b.y * s;
      ctx.strokeStyle = k > .7 && Math.floor(drawNow / 90) % 2 && !quiet ? DANGER.fillStrong : DANGER.fill; ctx.lineWidth = R.width * s; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
      ctx.strokeStyle = DANGER.edge; ctx.lineWidth = Math.max(1, s * .05); ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(ax + (bx - ax) * k, ay + (by - ay) * k); ctx.stroke();
      if (st.move === "fissure") { ctx.strokeStyle = "rgba(255,120,40,.6)"; ctx.lineWidth = Math.max(1, s * .04); ctx.beginPath(); ctx.moveTo(ax, ay); for (let i = 1; i <= 8; i++) { const f = i / 8 * k; ctx.lineTo(ax + (bx - ax) * f + (i % 2 ? 1 : -1) * s * .12, ay + (by - ay) * f); } ctx.stroke(); } }
    if ((st.move === "fissure" || st.move === "lance") && mv && mv.hit && now < mv.hitAt + 260) { const k = 1 - (now - mv.hitAt) / 260; if (st.move === "lance") { for (const [w, c] of [[.5, `rgba(255,170,90,${.5 * k})`], [.16, `rgba(255,250,230,${k})`]]) { ctx.strokeStyle = c; ctx.lineWidth = w * s; ctx.beginPath(); ctx.moveTo(mv.a.x * s, mv.a.y * s); ctx.lineTo(mv.b.x * s, mv.b.y * s); ctx.stroke(); } }
      else for (let i = 0; i < 6; i++) { const f = (i + .5) / 6, x = (mv.a.x + (mv.b.x - mv.a.x) * f) * s, y = (mv.a.y + (mv.b.y - mv.a.y) * f) * s; glow(ctx, x, y - s * .3 * k, s * .6, "#ff6a1e", .6 * k); } }
    if (st.move === "dodge" && mv && !mv.cut && now >= mv.landAt) { const C2 = M.dodge.counter, cx = (e.x + .5) * s, cy = (e.y + .45) * s, a = Math.atan2(mv.aim.y, mv.aim.x), half = C2.arc * Math.PI / 360;
      ctx.fillStyle = DANGER.fill; ctx.strokeStyle = DANGER.edge; ctx.lineWidth = Math.max(1, s * .04); ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, C2.radius * s, a - half, a + half); ctx.closePath(); ctx.fill(); ctx.stroke(); }
    if (st.move === "dodge" && mv && now < mv.landAt) { ctx.fillStyle = "rgba(190,160,255,.25)"; ctx.beginPath(); ctx.ellipse((mv.from.x + .5) * s, (mv.from.y + .3) * s, s * .25, s * .45, 0, 0, TAU); ctx.fill(); } // where it stood: an afterimage
    if (st.move === "blades" && mv && !mv.thrown) { const B = M.blades, cx = (e.x + .5) * s, cy = (e.y + .45) * s; ctx.strokeStyle = DANGER.edge; ctx.lineWidth = Math.max(1, s * .04); for (let i = 0; i < B.count; i++) { const a = mv.aim + (i - (B.count - 1) / 2) * B.spread / Math.max(1, B.count - 1); ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * B.out * s, cy + Math.sin(a) * B.out * s); ctx.stroke(); } }
    for (const b of st.blades) { if (!b.on) continue; const x = b.x * s, y = (b.y - .35) * s, a = quiet ? 0 : b.spin; ctx.fillStyle = "#e8e2ff"; ctx.strokeStyle = "#2a1f44"; ctx.lineWidth = Math.max(1, s * .02);
      ctx.beginPath(); for (let i = 0; i < 4; i++) { const r = i % 2 ? .12 : .34, an = a + i * Math.PI / 2; ctx.lineTo(x + Math.cos(an) * r * s, y + Math.sin(an) * r * s * .7); const an2 = an + Math.PI / 4; ctx.lineTo(x + Math.cos(an2) * .08 * s, y + Math.sin(an2) * .08 * s * .7); } ctx.closePath(); ctx.fill(); ctx.stroke(); glow(ctx, x, y, s * .4, "#b9a4ff", .3); }
    ctx.restore();
  }
}
// A reflection's weapon (MIRROR_BUILDS.weapons[...].look), held as the Listener holds its blade; `blade` the Listener's own.
function drawMirrorWeapon(ctx, look, k, b, u, flip, up, steel, tint) {
  const hx = k + flip * u * .22, hy = b - u * .55, tx = k + flip * u * (up ? .2 : .55), ty = b - u * (up ? 1.15 : .7), dx = tx - hx, dy = ty - hy, m = Math.sqrt(dx * dx + dy * dy) || 1, nx = -dy / m, ny = dx / m;
  ctx.lineCap = "round"; ctx.strokeStyle = steel;
  if (look === "cleaver") { ctx.lineWidth = Math.max(2, u * .04); ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(tx, ty); ctx.stroke(); ctx.fillStyle = steel; ctx.beginPath(); ctx.moveTo(hx + dx * .45, hy + dy * .45); ctx.lineTo(tx, ty); ctx.lineTo(tx + nx * u * .2, ty + ny * u * .2); ctx.lineTo(hx + dx * .45 + nx * u * .22, hy + dy * .45 + ny * u * .22); ctx.closePath(); ctx.fill(); outline(ctx, Math.max(1, u * .02)); ctx.strokeStyle = tint; ctx.lineWidth = Math.max(1, u * .025); ctx.beginPath(); ctx.moveTo(hx + dx * .5 + nx * u * .2, hy + dy * .5 + ny * u * .2); ctx.lineTo(tx + nx * u * .18, ty + ny * u * .18); ctx.stroke(); }
  else if (look === "pike") { ctx.lineWidth = Math.max(1.5, u * .03); ctx.beginPath(); ctx.moveTo(hx - dx * .5, hy - dy * .5); ctx.lineTo(tx + dx * .45, ty + dy * .45); ctx.stroke(); ctx.fillStyle = tint; ctx.beginPath(); ctx.moveTo(tx + dx * .45 + dx / m * u * .18, ty + dy * .45 + dy / m * u * .18); ctx.lineTo(tx + dx * .45 + nx * u * .07, ty + dy * .45 + ny * u * .07); ctx.lineTo(tx + dx * .45 - nx * u * .07, ty + dy * .45 - ny * u * .07); ctx.closePath(); ctx.fill(); }
  else if (look === "daggers") { ctx.lineWidth = Math.max(1.5, u * .035); for (const sg of [1, -1]) { const ox = sg < 0 ? -flip * u * .4 : 0; ctx.beginPath(); ctx.moveTo(hx + ox, hy); ctx.lineTo(hx + ox + dx * .55, hy + dy * .55); ctx.stroke(); } }
  else if (look === "fists") { ctx.fillStyle = steel; for (const sg of [1, -1]) { ctx.beginPath(); ctx.arc(k + flip * sg * u * .28, b - u * (up ? .8 : .58), u * .09, 0, TAU); ctx.fill(); outline(ctx, Math.max(1, u * .02)); } }
  else if (look === "staff") { ctx.lineWidth = Math.max(1.5, u * .03); ctx.strokeStyle = "#6a5a8a"; ctx.beginPath(); ctx.moveTo(hx, b - u * .05); ctx.lineTo(hx, b - u * 1.2); ctx.stroke(); glow(ctx, hx, b - u * 1.25, u * .25, tint, .6); ctx.fillStyle = tint; ctx.beginPath(); ctx.arc(hx, b - u * 1.25, u * .07, 0, TAU); ctx.fill(); }
  else { ctx.lineWidth = Math.max(2, u * .05); ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(tx, ty); ctx.stroke(); }
}

export function drawPackMonster(ctx, e, s, now, facing = "down") {
  const def = MONSTER_PACK[e.kind];
  if (!def) return false;
  const stun = Math.max(0, Math.min(1, Number(e.poiseBreak) || 0));
  if (stun > 0) { // release 307: a staggered boss sags and sways on its base, dazed
    const k = (e.x + .5) * s, b = (e.y + .82) * s, t = now / 1000, sway = Math.sin(t * 7) * .09 * stun, sag = .14 * Math.min(1, (1 - stun) * 6, stun * 3);
    ctx.save(); ctx.translate(k, b); ctx.rotate(sway); ctx.scale(1 + sag * .4, 1 - sag); ctx.translate(-k, -b);
  }
  const drawn = drawPackSprite(ctx, e, s, now, facing, def) || paintPackMonster(ctx, e, s, now, facing, def, false);
  if (stun > 0) { ctx.restore(); drawDazed(ctx, e, s, now, stun); }
  return drawn;
}
// Ordinary creature behaviour cues in Standard View (enemy-behaviour.ts flags; Close View reads the same flags itself): the alert
// "!" over its head, a guard's bright arc on the side it braces, and the ground breaking (or a shadow, for a flier) as it arrives.
// Flat strokes and one glyph, only while a flag is up: no gradients, nothing cached, nothing drawn for a creature at rest.
export const BEHAVIOUR_CUES = { alert: "#ffe27a", guard: "rgba(190,225,255,", arrive: "rgba(70,52,36,", drop: "rgba(0,0,0," };
export function behaviourCueOffset(e, reduceMotion = false) {
  const a = Number(e?.arrive) || 0; if (!(a > 0)) return 0;
  return reduceMotion ? 0 : e.arriveStyle === "drop" ? -a * .9 : e.arriveStyle === "emerge" ? a * .35 : 0;
}
// A flinch's jolt, away from the way it faces (a pack creature's facingX, an older creature's facing), in tiles.
export function behaviourJolt(e, facing, reduceMotion = false, axis = "x") {
  const j = Number(e?.flinch) || 0; if (!(j > 0) || reduceMotion) return 0;
  const k = j * .1;
  if (axis === "x") return e.facingX ? -Math.sign(e.facingX) * k : facing === "left" ? k : facing === "right" ? -k : 0;
  return e.facingX ? 0 : facing === "up" ? k : facing === "down" ? -k : 0;
}
export function drawBehaviourCues(ctx, e, s, now, reduceMotion = false) {
  const alert = Number(e.alert) || 0, guard = Number(e.guard) || 0, arrive = Number(e.arrive) || 0;
  if (!(alert > 0 || guard > 0 || arrive > 0)) return false;
  const scale = Math.max(.6, Number(e.scale) || 1), k = (e.x + .5) * s, b = (e.y + .82) * s;
  ctx.save();
  if (arrive > 0) {
    if (e.arriveStyle === "drop") { ctx.fillStyle = BEHAVIOUR_CUES.drop + (.35 * (1 - arrive) + .1) + ")"; ctx.beginPath(); ctx.ellipse(k, b, s * scale * .45 * (1.4 - arrive * .6), s * scale * .16, 0, 0, Math.PI * 2); ctx.fill(); }
    else { ctx.strokeStyle = BEHAVIOUR_CUES.arrive + (.75 * arrive) + ")"; ctx.lineWidth = Math.max(2, s * .07); const r = s * scale * (.35 + (1 - arrive) * .45); ctx.beginPath(); ctx.ellipse(k, b, r, r * .32, 0, 0, Math.PI * 2); ctx.stroke();
      if (!reduceMotion) for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + (e.x + e.y), d = r * (1.1 + (1 - arrive) * .4); ctx.fillStyle = BEHAVIOUR_CUES.arrive + (.8 * arrive) + ")"; ctx.fillRect(k + Math.cos(a) * d - s * .04, b + Math.sin(a) * d * .32 - s * (.08 + (1 - arrive) * .2), s * .08, s * .08); } }
  }
  if (alert > 0) { /* a short "!" that pops up and holds */
    const top = b - s * scale * 1.25 - (reduceMotion ? 0 : (1 - Math.min(1, (1 - alert) * 5)) * s * .15), size = Math.max(10, s * .42);
    ctx.font = `bold ${size}px sans-serif`; ctx.textAlign = "center"; ctx.textBaseline = "bottom"; ctx.lineWidth = 3; ctx.strokeStyle = "#000c"; ctx.fillStyle = BEHAVIOUR_CUES.alert;
    ctx.strokeText("!", k, top); ctx.fillText("!", k, top);
  }
  if (guard > 0) { /* the brace: a bright arc on its front */
    const dir = e.facingX ? (e.facingX < 0 ? Math.PI : 0) : ({ left: Math.PI, right: 0, up: -Math.PI / 2, down: Math.PI / 2 })[e.ai?.facing] ?? 0, r = s * scale * .55;
    ctx.strokeStyle = BEHAVIOUR_CUES.guard + (.45 + .45 * guard) + ")"; ctx.lineWidth = Math.max(2, s * .08); ctx.beginPath(); ctx.arc(k, b - s * scale * .45, r, dir - .9, dir + .9); ctx.stroke();
  }
  ctx.restore();
  return true;
}
// Stars circling over a staggered boss, and a cracked ring at its feet that closes as it recovers.
export function drawDazed(ctx, e, s, now, stun, layer = 'all', head = null) {
  const scale = Math.max(.6, Number(e.scale) || 1), k = (e.x + .5) * s, b = (e.y + .82) * s, top = b - s * scale * 1.15, t = now / 1000, r = s * scale * .42;
  ctx.save();
  if (layer !== 'body') {
  ctx.strokeStyle = `rgba(255,226,140,${.55 * stun})`; ctx.lineWidth = Math.max(2, s * .06); ctx.setLineDash([s * .18, s * .1]);
  ctx.beginPath(); ctx.ellipse(k, b, s * scale * .7, s * scale * .22, 0, 0, Math.PI * 2 * stun); ctx.stroke(); ctx.setLineDash([]);
  }
  if (layer !== 'floor') for (let i = 0; i < 4; i++) { const a = t * 4 + i * Math.PI / 2, x = k + Math.cos(a) * r, y = (head == null ? top : b - head * s) + Math.sin(a) * r * .3, z = s * .1 * (1 + .25 * Math.sin(a));
    ctx.fillStyle = i % 2 ? "#fff3b0" : "#ffd25a"; ctx.beginPath(); for (let j = 0; j < 10; j++) { const q = j * Math.PI / 5 - Math.PI / 2, rr = j % 2 ? z * .45 : z; ctx.lineTo(x + Math.cos(q) * rr, y + Math.sin(q) * rr); } ctx.closePath(); ctx.fill(); }
  ctx.restore();
}
function paintPackMonster(ctx, e, s, now, facing, def, sprite) {
  const scale = Math.max(.6, Number(e.scale) || 1), u = s * scale, k = (e.x + .5) * s, b = (e.y + .82) * s - (["astralWorm","astralMirage"].includes(e.kind)?0:e.hopLift || 0) * s * .2 - (astralMountPresentation(e)?.lift || 0) * s, t = now / 1000 + ((e.id?.length || 3) * 1.7);
  const flip = ["astralWorm","astralMirage"].includes(e.kind)&&e.astral?.facingX ? (e.astral.facingX<0?-1:1) : e.facingX ? (e.facingX < 0 ? -1 : 1) : facing === "left" ? -1 : 1, s0 = e.pack;
  const state = s0?.attack ? (s0.phase === "windup" ? "windup" : "attack") : "idle";
  const bodyLift = e.kind === "psychicCrystal" ? (Number(e.flightLiftDelta) || 0) * s : 0;
  const q = { k, b, u, s, t, p: def.palette, flip, e, state, bodyLift };
  ctx.save();
  if (e.phasing || (e.phases && e.untargetable)) ctx.globalAlpha = .45;
  if (e.aloft && e.kind === "cinderSeraph") { if (!sprite) ctx.globalAlpha = .35; q.b -= u * .9; }
  if (e.illusion) ctx.globalAlpha *= .92;
  if (e.fleeFade != null && e.giantCloud) { q.b -= (1 - e.fleeFade) * u * 2.4; drawGiantCloud(ctx, k, q.b, u, e.fleeFade, t, -flip); ctx.globalAlpha *= Math.min(1, e.fleeFade * 1.6); } // release 257: up into the sky on its cloud
  else if (e.fleeFade != null) { ctx.globalAlpha *= e.fleeFade; q.b += (1 - e.fleeFade) * u * .5; } // release 239: going into its home ground
  if (e.boss) { glow(ctx, k, b - u * .4 - bodyLift, u * 1.05, def.palette[2], .18); }
  const riding=astralMountPresentation(e), boarding=riding?.boarding;
  if(boarding)drawAstralBoarding(ctx,{...boarding,form:riding.form},{tile:s,unit:u,facing:flip,riderX:k,riderY:b,reducedMotion:!!e.reduceMotion});
  if(riding?.riding)drawAstralSaddle(ctx,{x:k,y:b,unit:u,form:riding.form,facing:flip});
  const riderAlpha=astralBoardingRiderAlpha(boarding),fullAlpha=ctx.globalAlpha;ctx.globalAlpha*=riderAlpha;
  if(riderAlpha>0)BODY[def.render]?.(ctx, q);
  if (e.apatoHeldBy && !e.dead) drawApatoCoilOver(ctx, q, now); // coiled in the Earth Apatosaurus's neck (the duel): the coils' front over its body
  ctx.globalAlpha=fullAlpha;
  if(riding?.riding)drawAstralSaddle(ctx,{x:k,y:b,unit:u,form:riding.form,facing:flip,layer:'front'});
  if(boarding)drawAstralBoarding(ctx,boarding,{tile:s,unit:u,facing:flip,riderX:k,riderY:b,layer:'front'});
  if (e.hitFlash > 0) { ctx.globalCompositeOperation = "lighter"; glow(ctx, k, b - u * .4 - bodyLift, u * .55, "#ffffff", .5); }
  ctx.restore();
  return true;
}

// Body-embedded pack effects, retained when the solid body moves to the native batch. Damage geometry
// stays exclusively in drawPackTelegraphs/drawPackEffects. No primary sprite is painted here.
const NATIVE_PACK_FX = new Set(['lumenWraith', 'graveLantern', 'riftLynx', 'siegeBeetle', 'thunderhorn', 'mirrorShade', 'cinderSeraph', 'gnawingMaw', 'gloomwisp', 'gloomgorge', 'hangedChoir']);
export const hasNativePackEffects = (e) => !!MONSTER_PACK[e?.kind] && (e.boss || NATIVE_PACK_FX.has(e.kind));
const nativeGasSprites = hauntSprites; // share the existing 48-entry haunt cache, including mixed native/sprite frames
function nativeGas(ctx, e, k, cy, u, wind) {
  // The authored haunts intentionally use a still smoke picture (release 733). Keep the cache bounded.
  const paint = (g, x, y, unit) => {
    const color = MONSTER_PACK[e.kind].palette[2];
    if (e.kind === 'gloomwisp') for (let i = 0; i < 12; i++) { const a = i * TAU / 12, r = unit * (.33 + (wind ? .04 : 0)), rr = r * (1.15 + .22 * Math.sin(i * 1.7)); glow(g, x + Math.cos(a) * rr, y + Math.sin(a) * rr * .85, r * (.55 + .14 * Math.sin(i)), color, wind ? .55 : .35); }
    else { glow(g, x, y, unit * 1.29, color, wind ? .32 : .2); g.strokeStyle = color + '22'; g.lineWidth = Math.max(1, unit * .012); g.beginPath(); g.ellipse(x, y, unit * .75, unit * .6, 0, 0, TAU); g.stroke();
      for (let i = 0; i < 10; i++) { const life = i / 10; g.fillStyle = color + '55'; g.beginPath(); g.arc(x + Math.sin(i * 7.3) * unit * .612, y - unit * .104 - life * unit * .9, unit * (.024 - life * .012), 0, TAU); g.fill(); } }
  };
  if (typeof document === 'undefined' || typeof document.createElement !== 'function') { paint(ctx, k, cy, u); return; }
  const size = Math.max(4, Math.round(u)), key = `native-gas:${e.kind}:${size}:${wind ? 1 : 0}`;
  let c = nativeGasSprites.get(key);
  if (!c) { c = document.createElement('canvas'); c.width = c.height = Math.ceil(size * 3); const gc = c.getContext('2d'); if (!gc) { paint(ctx, k, cy, u); return; } paint(gc, c.width / 2, c.height / 2, size); nativeGasSprites.set(key, c); if (nativeGasSprites.size > HAUNT_SPRITE.max) nativeGasSprites.delete(nativeGasSprites.keys().next().value); }
  const r = c.width / size * u; ctx.drawImage(c, k - r / 2, cy - r / 2, r, r);
}
export function drawNativePackEffects(ctx, e, s, now, presentation = {}, anchors = {}) {
  const def = MONSTER_PACK[e?.kind]; if (!def || e.hidden || e.gloomVeil || e.dead) return;
  const quiet = !!(presentation.reduceMotion || presentation.safeMode), t = quiet ? 0 : now / 1000;
  const scale = anchors.scale || Math.max(.6, Number(e.scale) || 1), u = s * scale, k = (e.x + .5) * s;
  const b = (e.y + .82) * s - (anchors.bodyLift || 0) * s, p = def.palette;
  const flip = e.facingX || (e.ai?.facing === 'left' ? -1 : 1), wind = e.pack?.phase === 'windup';
  ctx.save();
  if (e.boss) glow(ctx, k, b - u * .4, u * 1.05, p[2], .18);
  if (e.kind === 'lumenWraith') { glow(ctx, k, b - u * .9, u * .9, p[2], .32); glow(ctx, k, b - u * 1.47, u * .26, p[2], .65); }
  else if (e.kind === 'graveLantern') {
    const cy = b - u * 1.02; glow(ctx, k, cy, u * .85, p[2], .38);
    const curse = e.pack?.stillT || 0; if (curse > .3) { ctx.strokeStyle = p[2] + 'cc'; ctx.lineWidth = Math.max(1, u * .03); ctx.beginPath(); ctx.arc(k, cy, u * .5, -Math.PI / 2, -Math.PI / 2 + TAU * Math.min(1, curse / 1.25)); ctx.stroke(); }
  } else if (e.kind === 'riftLynx') {
    const alpha = ctx.globalAlpha; for (let i = 1; i <= 2; i++) { ctx.globalAlpha = alpha * .18 / i; drawLynxBody(ctx, k - flip * u * .18 * i, b, u, t, p, flip, quiet ? 0 : (e.ai?.step || 0) * Math.PI); } ctx.globalAlpha = alpha;
  } else if (e.kind === 'mirrorShade' && e.illusion) {
    ctx.strokeStyle = '#dff3ff55'; ctx.lineWidth = 1; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(k - u * .25, b - u * (.65 - i * .2) + Math.sin(t * 9 + i) * u * .02); ctx.lineTo(k + u * .25, b - u * (.63 - i * .2)); ctx.stroke(); }
  } else if (e.kind === 'siegeBeetle') {
    for (const side of [-1, 1]) glow(ctx, k + side * u * .32, b - u * .26, u * .1, p[2], .7);
    if (e.pack?.attack) glow(ctx, k, b - u * 1.17, u * .25, p[2], .6);
  } else if (e.kind === 'thunderhorn') {
    const x = k + flip * u * .5, y = b - u * .9; ctx.strokeStyle = p[2] + (wind ? 'ff' : '66'); ctx.lineWidth = Math.max(1, u * .025); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + flip * u * .08, y + u * .1); ctx.lineTo(x - flip * u * .02, y + u * .18); ctx.stroke();
    if (wind || e.pack?.phase === 'active' && e.pack?.attack === 'ramCharge') glow(ctx, x, y, u * .35, p[2], .45);
  } else if (e.kind === 'cinderSeraph') {
    glow(ctx, k, b - u * .9, u * 1.1, p[2], .3);
    for (let i = 0; i < 4; i++) { const x = k + Math.sin(t * 3 + i * 2) * u * .3, y = b - u * .6 + ((t * 40 + i * 25) % 30) / 30 * u * .6; ctx.fillStyle = p[2] + 'cc'; ctx.fillRect(x, y, Math.max(2, u * .03), Math.max(2, u * .03)); }
  } else if (e.kind === 'hangedChoir') {
    for (let i = 0; i < 4; i++) glow(ctx, k + (i - 1.5) * u * .26, b - u * 1.28, u * .1, p[3], e.aloft ? .3 : .7);
  } else if (e.kind === 'gnawingMaw' && e.pack?.attack === 'devourPull') {
    for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + t * 4, r = u * (1.4 - ((t * 2 + i / 6) % 1)); ctx.fillStyle = '#e8d9c266'; ctx.fillRect(k + Math.cos(a) * r, b - u * .72 + Math.sin(a) * r * .6, 2, 2); }
  } else if (e.kind === 'gloomwisp' || e.kind === 'gloomgorge') nativeGas(ctx, e, k, b - u * (e.kind === 'gloomwisp' ? .68 : .8), u, wind);
  ctx.restore();
}
export function drawNativePackFloor(ctx, e, s, now, quiet = false) {
  if (e.kind === 'sinkmaw' && e.hidden && e.advBuried && !e.dead) { drawSinkmawDimple(ctx, (e.x + .5) * s, (e.y + .82) * s, s * Math.max(.6, Number(e.scale) || 1), MONSTER_PACK.sinkmaw.palette, quiet ? 0 : now / 1000); return; } // Tim (2026-11-11): its dimple and ripples on the Close View floor too
  if (e.kind !== 'sunderjaw' || !e.hidden || e.gloomVeil || e.dead) return;
  const u = s * Math.max(.6, Number(e.scale) || 1), k = (e.x + .5) * s, b = (e.y + .82) * s, t = quiet ? 0 : now / 1000, p = MONSTER_PACK.sunderjaw.palette;
  ctx.save(); ctx.fillStyle = p[1] + 'cc'; ctx.beginPath(); ctx.ellipse(k, b, u * .45, u * .35, 0, 0, TAU); ctx.fill();
  for (let i = 0; i < 6; i++) { const a = t * 3 + i; ctx.fillStyle = p[0] + '99'; ctx.fillRect(k + Math.cos(a) * u * .4, b + Math.sin(a) * u * .3, Math.max(2, u * .05), Math.max(2, u * .05)); }
  ctx.restore();
}

// Honest telegraphs (Tim, 2026-11-30: "We only need to see incoming damage"): a move that deals no damage (ATTACK_MODULES
// `damage: 0`, unless it is marked `harms`: a web, the Gloomvast's Dark) shows no pink; its creature's own glow cues it.
export const harmlessPackMove = (id) => { const A = ATTACK_MODULES[id]; return !!A && A.damage === 0 && !A.harms; };
const PINK_TELE = new Set(["arc", "rect", "circle", "lane", "ring", "shadow", "spit", "tendrils", "cone", "beam", "laser", "wedge"]);
// Telegraphs of in-progress attacks (drawn under creatures).
export function drawPackTelegraphs(ctx, enemies, s, now, visible = () => true, heights = {}) {
  noteAngelQuiet(heights.reduceMotion || heights.safeMode); // the angels' wings and blinks hold still with Reduced Motion (sky-angel-render.ts)
  for (const e of enemies) {
    if(e.astralAllyOf&&!e.dead&&visible(e)&&e.astralAllyEffects?.length) drawPackEffects(ctx,e.astralAllyEffects,s,now,()=>true,(x,y)=>heights.ground?.(x,y)||0,{reduceMotion:!!heights.reduceMotion});
    if(e.kind==='astralWorm'&&!e.dead&&visible(e)&&e.astral){
      const project=(x,y)=>({x:(x+.5)*s,y:(y+.62-(heights.ground?.(x,y)||0))*s});
      drawAstralHazards(ctx,e.astral.hazards,project,s);
      drawAstralInkBlobs(ctx,e.astral.blobs||[],project,s);
    }
    { const b = !e.dead && visible(e) && bodyHitFootprint(e); if (b) { const by = (e.y + .6 - (heights.ground?.(e.x, e.y) || 0)) * s, R = b.radius * s; ctx.save(); ctx.fillStyle = b.armed ? DANGER.fillStrong : DANGER.fill; ctx.strokeStyle = DANGER.edge; ctx.lineWidth = 2; if (!b.armed) ctx.setLineDash([s * .15, s * .1]); ctx.beginPath(); ctx.ellipse((e.x + .5) * s, by, R, R * .6, 0, 0, TAU); ctx.fill(); ctx.stroke(); ctx.restore(); } } // release 427: the body's own reach while it hits with it
    // the Spinosaurus's grab: its bite-mark reticle on its prey (spino-render.ts)
    if (e.kind === 'spinoRex' && !e.dead && e.spinoGrab && visible(e)) drawSpinoMarks(ctx, e, s, now, enemies, 0, !!heights.reduceMotion);
    // the Earth Apatosaurus (apato-render.ts): its saplings, hazards, beam and lashing neck; a clone's coils; a duel foe's daze and venom
    if (e.kind === 'pachy' && visible(e)) drawPachyGround(ctx, e, s, now, { quiet: !!heights.reduceMotion }); // the Pachycephalosaurus (pachy-render.ts): rocks, skulls, bone spikes, rings
    if (e.kind === 'earthApato' && !e.dead && visible(e)) drawApatoGround(ctx, e, s, now, { quiet: !!heights.reduceMotion, capture: !!heights.capture });
    if ((e.apatoLatched || e.apatoDazed > 0 || e.apatoVenom > 0) && !e.dead && visible(e)) drawApatoMarks(ctx, e, s, now, !!heights.reduceMotion);
    const tele = e.pack?.tele;
    if (e.dead || !tele || !visible(e) || (PINK_TELE.has(tele.type) && harmlessPackMove(e.pack.attack))) continue;
    const crystal = e.kind === "psychicCrystal", walker = e.kind === "voidWalker", ground = crystal || walker ? heights.ground?.(e.x, e.y) || 0 : 0;
    const lift = crystal && ["tether", "brace", "shimmer"].includes(tele.type) ? heights.body?.(e) ?? ground : ground;
    const def = MONSTER_PACK[e.kind], c = def?.palette?.[2] || "#ff7a6b", cx = (e.x + .5) * s, cy = (e.y + .45 - lift) * s, pulse = .55 + Math.sin(now / 90) * .25;
    ctx.save(); ctx.lineCap = "round";
    if (ANGEL_TELE.has(tele.type)) drawAngelTele(ctx, e, tele, cx, cy, s, now, def?.palette); // the Skylands' angels: a gaze, turning rays, the Vigil
    else if (walker && tele.void) {
      const quiet = !!(heights.reduceMotion || heights.safeMode || e.reduceMotion), clock = quiet ? 0 : now / 1000;
      if (tele.type === "lane") { const a = Math.atan2(tele.aim.y, tele.aim.x); drawVoidLane(ctx, cx, cy + s * .17, a, tele.length * s, tele.width * s, true, s); }
      else if (tele.type === "blink") drawVoidGalaxy(ctx, (tele.x + .5) * s, (tele.y + .28 - (heights.ground?.(tele.x, tele.y) || 0)) * s, s * .25, s * .44, -.1, clock, .65);
      else glow(ctx, cx, cy - s * .15, s * .52, "#b779ff", .2);
    }
    else if (tele.type === "arc") { const a = Math.atan2(tele.aim.y, tele.aim.x), half = tele.arc * Math.PI / 360; ctx.fillStyle = DANGER.fill; ctx.strokeStyle = DANGER.edge; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, tele.radius * s, a - half, a + half); ctx.closePath(); ctx.fill(); ctx.stroke(); }
    else if (tele.type === "rect") { const a = tele.aim, w = tele.width * s, px = -a.y * w, py = a.x * w, l = tele.length * s; ctx.fillStyle = DANGER.fill; ctx.strokeStyle = DANGER.edge; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(cx + px, cy + py); ctx.lineTo(cx + a.x * l + px, cy + a.y * l + py); ctx.lineTo(cx + a.x * l - px, cy + a.y * l - py); ctx.lineTo(cx - px, cy - py); ctx.closePath(); ctx.fill(); ctx.stroke(); }
    else if (tele.type === "laser") { // the Battlement Colossus's Heart Lamp (roof-dwellers.ts): the lamp gathers, the aim line follows, holds, flashes
      const scale = Math.max(.6, Number(e.scale) || 1), lx = cx, ly = (e.y + .82) * s - (tele.chest || 1) * s * scale, ex = cx + Math.cos(tele.angle) * tele.length * s, ey = cy + Math.sin(tele.angle) * tele.length * s, k = Math.max(0, Math.min(1, tele.charge || 0)), W = 0.6 * s;
      ctx.fillStyle = "#ff3a2a"; for (const [r, a] of [[1, .16], [.62, .32], [.3, .7]]) { ctx.globalAlpha = a * (.4 + .6 * k); ctx.beginPath(); ctx.arc(lx, ly, s * scale * (.12 + .3 * k) * r, 0, TAU); ctx.fill(); } ctx.globalAlpha = 1;
      if (tele.locked) { const flash = Math.floor(now / 70) % 2, px = -Math.sin(tele.angle) * W, py = Math.cos(tele.angle) * W; ctx.fillStyle = flash ? DANGER.fillStrong : DANGER.fill; ctx.strokeStyle = DANGER.edge; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(cx + px, cy + py); ctx.lineTo(ex + px, ey + py); ctx.lineTo(ex - px, ey - py); ctx.lineTo(cx - px, cy - py); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.strokeStyle = flash ? "#ffffff" : "#ff3a2a"; ctx.lineWidth = Math.max(2, s * .07); ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(ex, ey); ctx.stroke(); }
      else { ctx.strokeStyle = `rgba(255,58,42,${(.45 + .4 * pulse).toFixed(3)})`; ctx.lineWidth = Math.max(1.5, s * .045); ctx.setLineDash([s * .22, s * .12]); ctx.lineDashOffset = -now / 25; ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(ex, ey); ctx.stroke(); ctx.setLineDash([]); }
    }
    else if (tele.type === "beam") {
      const ex = cx + Math.cos(tele.angle) * tele.length * s, ey = cy + Math.sin(tele.angle) * tele.length * s, cyL = tele.chest ? (e.y + .82) * s - tele.chest * s * Math.max(.6, Number(e.scale) || 1) : cy;
      if (tele.chest) { for (const [w, a] of [[.9, "33"], [.5, "99"], [.2, "ff"]]) { ctx.strokeStyle = (w < .3 ? "#ffffff" : "#ff3a2a") + a; ctx.lineWidth = s * w * (.9 + pulse * .2); ctx.beginPath(); ctx.moveTo(cx, cyL); ctx.lineTo(ex, ey); ctx.stroke(); } glow(ctx, ex, ey, s * .6, "#ff3a2a", .8); glow(ctx, cx, cyL, s * .7, "#ffffff", .6); } // the Heart Lamp fires from the chest
      else if (tele.charging) { ctx.strokeStyle = DANGER.edge; ctx.lineWidth = Math.max(1, s * .04 * pulse); ctx.setLineDash([s * .2, s * .12]); ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(ex, ey); ctx.stroke(); ctx.setLineDash([]); }
      else { const bc = tele.laser ? "#ff3a2a" : c; for (const [w, a] of [[.55, "33"], [.3, "88"], [.12, "ff"]]) { ctx.strokeStyle = (w < .2 ? "#ffffff" : bc) + a; ctx.lineWidth = s * w * (.9 + pulse * .2); ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(ex, ey); ctx.stroke(); } glow(ctx, ex, ey, s * .45, bc, .7); }
    } else if (tele.type === "circle") { drawWarningCircle(ctx, (tele.x + .5) * s, (tele.y + .6) * s, tele.radius * s, DANGER.hex, pulse, 1 - Math.max(0, tele.left ?? e.pack.t) / (tele.total || .75)); }
    else if (tele.type === "blink") { const bx = (tele.x + .5) * s, by = (tele.y + .6) * s; glow(ctx, bx, by - s * .2, s * .6, c, .6 * pulse); ctx.strokeStyle = c + "cc"; ctx.lineWidth = 2; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.ellipse(bx, by, s * (.25 + i * .15) * pulse, s * (.12 + i * .07) * pulse, 0, 0, TAU); ctx.stroke(); } }
    else if (tele.type === "lane") { const a = tele.aim, w = tele.width * s, px = -a.y * w, py = a.x * w, l = tele.length * s; ctx.fillStyle = DANGER.fill; ctx.strokeStyle = DANGER.edge; ctx.lineWidth = 2; if (tele.phase) ctx.setLineDash([s * .18, s * .1]); ctx.beginPath(); ctx.moveTo(cx + px, cy + py); ctx.lineTo(cx + a.x * l + px, cy + a.y * l + py); ctx.lineTo(cx + a.x * l - px, cy + a.y * l - py); ctx.lineTo(cx - px, cy - py); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.setLineDash([]); for (let i = 1; i < 5; i++) { const f = ((now / 400 + i / 5) % 1) * l; ctx.fillStyle = DANGER.edge; ctx.beginPath(); ctx.moveTo(cx + a.x * (f + s * .2), cy + a.y * (f + s * .2)); ctx.lineTo(cx + a.x * f + px * .6, cy + a.y * f + py * .6); ctx.lineTo(cx + a.x * f - px * .6, cy + a.y * f - py * .6); ctx.fill(); } }
    else if (crystal && (tele.type === "ring" && !tele.inhale || tele.type === "tether" && tele.reaching)) { // release 405 (Tim: "the pull move and the grab move should have a wave... where you're gonna get... in the grab range or in the push range"): the reach filled in pink, with waves travelling the way the force moves
      const gx = (e.x + .5) * s, gy = (e.y + .6 - ground) * s, grab = tele.type === "tether", R = (grab ? CRYSTAL.grabRange : tele.radius) * s, inward = grab || !!tele.inhale;
      ctx.fillStyle = DANGER.fill; ctx.strokeStyle = DANGER.edge; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(gx, gy, R, R * .6, 0, 0, TAU); ctx.fill(); ctx.stroke();
      for (let i = 0; i < 3; i++) { const f = ((now / 700 + i / 3) % 1), k = inward ? 1 - f : f; ctx.strokeStyle = `rgba(255,130,210,${(.75 * (inward ? f : 1 - f)).toFixed(3)})`; ctx.lineWidth = Math.max(1.5, s * .06); ctx.beginPath(); ctx.ellipse(gx, gy, R * Math.max(.04, k), R * .6 * Math.max(.04, k), 0, 0, TAU); ctx.stroke(); }
      if (grab) { const tx = (tele.x + .5) * s, ty = (tele.y + .6 - (heights.ground?.(tele.x, tele.y) || 0)) * s; ctx.strokeStyle = DANGER.edge; ctx.lineWidth = Math.max(1.5, s * .05); ctx.setLineDash([s * .18, s * .12]); ctx.lineDashOffset = now / 30; ctx.beginPath(); ctx.moveTo(gx, gy - s * .3); ctx.lineTo(tx, ty); ctx.stroke(); ctx.setLineDash([]); for (let i = 0; i < 3; i++) { const f = (now / 450 + i / 3) % 1; ctx.fillStyle = DANGER.edge; ctx.beginPath(); ctx.arc(gx + (tx - gx) * f, gy - s * .3 + (ty - gy + s * .3) * f, Math.max(2, s * .09), 0, TAU); ctx.fill(); } }
    }
    else if (tele.type === "ring" && tele.inhale) { ctx.strokeStyle = FORCE_CUE.edge; ctx.lineWidth = 1.5; /* a pull: thin waves drawing in, not pink (its bite is: bodyHitFootprint) */ for (let i = 0; i < 3; i++) { const rr = tele.radius * s * (1 - ((now / 900 + i / 3) % 1)); ctx.beginPath(); ctx.ellipse(cx, cy + s * .15, rr, rr * .6, 0, 0, TAU); ctx.stroke(); } }
    else if (tele.type === "ring") { ctx.strokeStyle = DANGER.edge; ctx.lineWidth = 2; ctx.setLineDash([s * .15, s * .1]); ctx.beginPath(); ctx.ellipse(cx, cy + s * .15, tele.radius * s, tele.radius * s * .7, 0, 0, TAU); ctx.stroke(); ctx.setLineDash([]); }
    else if (tele.type === "shadow") { const sx = (tele.x + .5) * s, sy = (tele.y + .6) * s; ctx.fillStyle = tele.locked ? "#3a0d06aa" : "#1a0a0688"; ctx.beginPath(); ctx.ellipse(sx, sy, s * 1.6, s * 1.6 * .6, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = DANGER.edge; ctx.lineWidth = tele.locked ? 3 : 2; ctx.stroke(); }
    else if (tele.type === "spit") { ctx.strokeStyle = DANGER.edge; ctx.lineWidth = 1.5; ctx.setLineDash([3, 4]); ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo((tele.target.x + .5) * s, (tele.target.y + .6) * s); ctx.stroke(); ctx.setLineDash([]); }
    else if (tele.type === "tendrils") { for (const a of tele.dirs) { const w = tele.width * s, px = -a.y * w, py = a.x * w, l = tele.length * s; ctx.fillStyle = DANGER.fill; ctx.strokeStyle = DANGER.edge; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(cx + px, cy + py); ctx.lineTo(cx + a.x * l + px, cy + a.y * l + py); ctx.lineTo(cx + a.x * l - px, cy + a.y * l - py); ctx.lineTo(cx - px, cy - py); ctx.closePath(); ctx.fill(); ctx.stroke(); } }
    else if (tele.type === "cone") { const a = Math.atan2(tele.aim.y, tele.aim.x), half = tele.arc * Math.PI / 360, l = tele.length * s; ctx.fillStyle = DANGER.fill; ctx.strokeStyle = DANGER.edge; ctx.lineWidth = 2; ctx.setLineDash([s * .18, s * .1]); ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, l, a - half, a + half); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.setLineDash([]); }
    else if (tele.type === "tether") { const px = (tele.x + .5) * s, py = (tele.y + .45 - (crystal ? heights.ground?.(tele.x, tele.y) || 0 : 0)) * s, held = tele.holding; ctx.strokeStyle = held ? "rgba(190,110,255,.85)" : `rgba(190,110,255,${.35 + .3 * pulse})`; ctx.lineWidth = held ? Math.max(3, s * .1) : 2; if (!held) ctx.setLineDash([s * .2, s * .12]); ctx.beginPath(); ctx.moveTo(cx, cy - s * .6); ctx.quadraticCurveTo((cx + px) / 2, Math.min(cy, py) - s * 1.2, px, py); ctx.stroke(); ctx.setLineDash([]); ctx.beginPath(); ctx.ellipse(px, py + s * .2, s * (held ? .55 : .7 * pulse), s * (held ? .3 : .38 * pulse), 0, 0, TAU); ctx.stroke(); if (held) glow(ctx, px, py - s * .1, s * .7, "#b06aff", .45); } // release 249: the Crystal's reach, and its hold
    else if (tele.type === "wedge") { const a = tele.aim, l = tele.length * s, n = tele.near * s, f = tele.far * s; ctx.fillStyle = DANGER.fill; ctx.strokeStyle = DANGER.edge; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(cx - a.y * n, cy + a.x * n); ctx.lineTo(cx + a.x * l - a.y * f, cy + a.y * l + a.x * f); ctx.lineTo(cx + a.x * l + a.y * f, cy + a.y * l - a.x * f); ctx.lineTo(cx + a.y * n, cy - a.x * n); ctx.closePath(); ctx.fill(); ctx.stroke(); } // a lane widening toward its end (crown-breaker.ts breakerFist)
    else if (tele.type === "brace" || tele.type === "shimmer" || tele.type === "rise" || tele.type === "submerge") { glow(ctx, cx, cy, s * .9, c, .35 * pulse); }
    ctx.restore();
  }
}

// The Gloomvast's Gloomfall (a pool of gloom gathering, then falling in) and Grave Lights (a pale mote). Cheap shapes only.
function drawGloomEffect(ctx, f, s, now) {
  const x = (f.x + .5) * s, y = (f.y + .62) * s, r = (f.radius || 1) * s; ctx.save();
  if (f.kind === "gloomfall") {
    if (f.arming > 0) { const k = 1 - Math.max(0, f.arming) / (f.armTotal || 1); ctx.fillStyle = `rgba(20,40,90,${(.25 + .35 * k).toFixed(3)})`; ctx.beginPath(); ctx.ellipse(x, y, r * (.4 + .6 * k), r * .6 * (.4 + .6 * k), 0, 0, TAU); ctx.fill(); ctx.strokeStyle = "rgba(140,200,255,.8)"; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(x, y, r, r * .6, 0, 0, TAU * k); ctx.stroke(); }
    else { const k = Math.max(0, Math.min(1, (f.life ?? 0) / (f.total || .35))); ctx.globalAlpha = k; ctx.fillStyle = "rgba(150,210,255,.45)"; ctx.beginPath(); ctx.ellipse(x, y - s * .3 * (1 - k), r * (1.1 - .3 * k), r * .65, 0, 0, TAU); ctx.fill(); }
  } else { const k = Math.max(0, Math.min(1, (f.life ?? 0) / .3)); ctx.globalAlpha = Math.min(1, k); ctx.fillStyle = "rgba(143,208,255,.3)"; ctx.beginPath(); ctx.arc(x, y - s * .35, r * 1.9, 0, TAU); ctx.fill(); ctx.fillStyle = "#e6f8ff"; ctx.beginPath(); ctx.arc(x, y - s * .35, r * .75, 0, TAU); ctx.fill(); }
  ctx.restore();
}
function drawWarningCircle(ctx, x, y, r, color, pulse, progress = 0) {
  ctx.fillStyle = color + "22"; ctx.strokeStyle = color + "99"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(x, y, r, r * .6, 0, 0, TAU); ctx.fill(); ctx.stroke();
  const inner = Math.max(0, Math.min(1, progress)); ctx.fillStyle = color + "3a"; ctx.beginPath(); ctx.ellipse(x, y, r * inner, r * .6 * inner, 0, 0, TAU); ctx.fill();
}

// Ground effects (mortars, sigils, ruptures, webs, embers, shockwaves, dust).
// Puddles and clouds lie on the ground they cover, so they are drawn raised with it (`lift`, in tiles; release 237).
const ON_GROUND = new Set(["ooze", "lava", "gas", "web", "flesh", "flameTrail", "frostTrail", "furrow", "wormCracks", "scorch", "orbital"]);
const VOID_EFFECTS = new Set(["voidRend", "voidRift", "voidWraith", "voidBeam", "voidHorizon", "voidNova", "voidParticle", "voidEruption", "voidAfterimage"]);
const VOID_COLORS = { edge: "#be91ff", core: "#f0dcff", dark: "#110923", warn: "#dfbaff" };
// Original cosmic motifs shared by the Walker's effects. Stars are deterministic and the draw path never changes
// combat state. Reduced motion freezes decorative rotation, but preserves warning, activation and expiry states.
function drawVoidGalaxy(ctx, x, y, rx, ry, angle, time, alpha = 1) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(angle); ctx.globalAlpha *= alpha;
  ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, TAU); ctx.fillStyle = "#0a0616"; ctx.fill();
  ctx.save(); ctx.clip();
  const g = ctx.createLinearGradient(-rx, -ry, rx, ry); g.addColorStop(0, "#0b0820"); g.addColorStop(.34, "#211341"); g.addColorStop(.49, "#7547a8"); g.addColorStop(.54, "#bc8cec"); g.addColorStop(.62, "#39245b"); g.addColorStop(1, "#090615");
  ctx.fillStyle = g; ctx.fillRect(-rx, -ry, rx * 2, ry * 2);
  ctx.strokeStyle = "#ceb6ff44"; ctx.lineWidth = Math.max(.7, rx * .025);
  for (let i = 0; i < 2; i++) { ctx.beginPath(); ctx.ellipse(0, 0, rx * (.38 + i * .2), ry * (.17 + i * .14), -.45 + time * .08, i * Math.PI, i * Math.PI + 4.6); ctx.stroke(); }
  for (let i = 0; i < 16; i++) { const a = i * 2.399, d = .2 + ((i * 7) % 13) / 16, sx = Math.cos(a) * rx * d, sy = Math.sin(a) * ry * d; ctx.fillStyle = i % 4 ? "#eedcffaa" : "#ffffff"; ctx.beginPath(); ctx.arc(sx, sy, Math.max(.55, Math.min(1.6, Math.min(rx, ry) * (i % 4 ? .016 : .025))), 0, TAU); ctx.fill(); }
  ctx.restore(); ctx.strokeStyle = VOID_COLORS.edge; ctx.lineWidth = Math.max(1, Math.min(rx, ry) * .045); ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, TAU); ctx.stroke();
  ctx.strokeStyle = "#f3dfffaa"; ctx.lineWidth = Math.max(.7, Math.min(rx, ry) * .015); ctx.beginPath(); ctx.ellipse(0, 0, rx * 1.035, ry * 1.035, 0, -.9, 1.4); ctx.stroke(); ctx.restore();
}
function drawVoidWarning(ctx, x, y, r, progress) { // release 427: in the one damage pink, as every boss's warnings are
  ctx.fillStyle = DANGER.fill; ctx.strokeStyle = DANGER.edge; ctx.lineWidth = 1.5; ctx.setLineDash([4, 4]);
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); ctx.stroke(); ctx.setLineDash([]);
  ctx.strokeStyle = "#f2dfff"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + TAU * Math.max(0, Math.min(1, progress))); ctx.stroke();
}
function drawVoidLane(ctx, x, y, angle, length, half, arming, s) {
  const dx = Math.cos(angle), dy = Math.sin(angle), nx = -dy * half, ny = dx * half;
  ctx.fillStyle = arming ? DANGER.fill : DANGER.fillStrong; ctx.strokeStyle = DANGER.edge; ctx.lineWidth = arming ? 1.5 : 1; // release 427: pink lanes
  if (arming) ctx.setLineDash([s * .12, s * .1]);
  ctx.beginPath(); ctx.moveTo(x + nx, y + ny); ctx.lineTo(x + dx * length + nx, y + dy * length + ny); ctx.arc(x + dx * length, y + dy * length, half, angle + Math.PI / 2, angle - Math.PI / 2, true); ctx.lineTo(x - nx, y - ny); ctx.arc(x, y, half, angle - Math.PI / 2, angle + Math.PI / 2, true); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.setLineDash([]);
}
function drawVoidEffect(ctx, f, s, now, lift, presentation) {
  const quiet = !!(presentation?.reduceMotion || presentation?.safeMode || f.reduceMotion), time = quiet ? 0 : now / 1000;
  const x = (f.x + .5) * s, y = (f.y + .62 - (Number(lift(f)) || 0)) * s, r = Math.max(.04, Number(f.radius) || .5) * s;
  const arming = (Number(f.arming) || 0) > 0, life = Math.max(0, Number(f.life) || 0), age = Math.max(0, Number(f.age) || 0);
  const armTotal = Math.max(.001, Number(f.armTotal) || (Number(f.arming) || 0) + age), progress = arming ? Math.max(0, Math.min(1, 1 - f.arming / armTotal)) : 1;
  const edge = VOID_COLORS.edge, core = VOID_COLORS.core, fade = Math.min(1, life * 5), angle = Number(f.angle) || 0;
  const line = (ax, ay, bx, by, width, color) => { ctx.strokeStyle = color; ctx.lineWidth = width; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke(); };
  const polygon = (pts, color, border = edge) => { ctx.beginPath(); ctx.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]); ctx.closePath(); ctx.fillStyle = color; ctx.fill(); if (border) { ctx.strokeStyle = border; ctx.lineWidth = Math.max(.8, s * .025); ctx.stroke(); } };
  ctx.save(); ctx.globalAlpha *= fade; ctx.lineJoin = "round";
  if (f.kind === "voidRend") {
    const lane = f.variant === "claw" || f.variant === "sword", length = Math.max(0, Number(f.length) || 0) * s, half = Math.max(.04, Number(f.width) || .3) * s;
    if (lane) {
      drawVoidLane(ctx, x, y, angle, length, half, arming, s);
      drawVoidGalaxy(ctx, x, y, s * .24, s * .5, angle, time, arming ? .65 : 1);
      if (!arming) {
        ctx.save(); ctx.translate(x, y); ctx.rotate(angle);
        if (f.variant === "sword") { polygon([0, -half * .45, length * .76, -half * .45, length, 0, length * .76, half * .45, 0, half * .45], "#47266c", core); line(s * .1, 0, length * .91, 0, Math.max(1, s * .04), "#c79af6"); line(s * .14, -half * .85, s * .14, half * .85, Math.max(2, s * .06), "#9565c5"); }
        else for (let i = -1; i <= 1; i++) { const yy = i * half * .65; ctx.beginPath(); ctx.moveTo(0, yy - half * .09); ctx.quadraticCurveTo(length * .65, yy - half * .35, length, yy + half * .18); ctx.quadraticCurveTo(length * .5, yy + half * .02, 0, yy + half * .08); ctx.closePath(); ctx.fillStyle = "#43205f"; ctx.fill(); ctx.strokeStyle = core; ctx.lineWidth = Math.max(1, s * .025); ctx.stroke(); }
        ctx.restore();
      }
      ctx.restore(); return;
    }
    if (arming) drawVoidWarning(ctx, x, y, r, progress);
    else { ctx.strokeStyle = "#cf98ff99"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke(); }
    const spike = f.variant === "spike", py = spike ? y : y - r * .72;
    if (arming || f.variant !== "slash") drawVoidGalaxy(ctx, x, py, r * (spike ? .75 : .55), r * (spike ? .2 : .66), spike ? 0 : -.15, time, arming ? .6 : 1);
    if (!arming) {
      ctx.translate(x, y); if (f.variant !== "hand" && !spike) ctx.rotate(angle);
      if (f.variant === "hand") { // an open hand with five distinct fingers, never a clenched fist
        polygon([-r * .22, -r * .85, r * .2, -r * .85, r * .34, -r * .2, r * .21, r * .05, -r * .22, r * .05, -r * .34, -r * .24], "#382052");
        ctx.lineCap = "round";
        for (let i = 0; i < 5; i++) { const ax = (i - 2) * r * .13, bx = (i - 2) * r * .22, ey = r * (.55 - Math.abs(i - 2) * .09); line(ax, -r * .16, bx, ey, Math.max(2, r * .13), "#28133e"); line(ax - r * .025, -r * .16, bx - r * .02, ey, Math.max(1, r * .035), "#c9a5f3"); }
        ctx.strokeStyle = "#e9caff88"; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(0, -r * .1, r * .18, 0, Math.PI); ctx.stroke();
      } else if (spike) {
        for (let i = -1; i <= 1; i++) { const xx = i * r * .38, h = r * (i ? .78 : 1.35); polygon([xx - r * .18, r * .15, xx + r * .02, -h, xx + r * .19, r * .15], i ? "#27123e" : "#4f2b73"); line(xx + r * .02, -h, xx + r * .03, r * .05, 1, core); }
      } else { for (const a of [-.35, .35]) { ctx.save(); ctx.rotate(a); ctx.strokeStyle = core; ctx.lineWidth = Math.max(2, s * .07); ctx.beginPath(); ctx.arc(-r * .6, 0, r * 1.2, -.8, .8); ctx.stroke(); ctx.restore(); } }
    }
  } else if (f.kind === "voidRift") {
    const py = y - s * .35, rx = r * .58, ry = r * .88;
    glow(ctx, x, py, r * 1.3, edge, f.activated ? .14 : .3); drawVoidGalaxy(ctx, x, py, rx, ry, -.12, time, f.activated ? .42 : 1);
    // The small rim mark indicates a pending output; an exhausted constellation rend becomes visibly dim.
    if (!f.activated) { const activation = f.tracking ? Math.min(1, age / Math.max(.1, Number(f.activationAt) || 1)) : progress; ctx.strokeStyle = f.output === "beam" ? "#efd3ff" : f.output === "walker" ? "#b3d6ff" : edge; ctx.lineWidth = Math.max(2, s * .04); ctx.beginPath(); ctx.arc(x, py, rx * .92, -Math.PI / 2, -Math.PI / 2 + .9 + activation * 1.5); ctx.stroke(); }
  } else if (f.kind === "voidBeam") {
    const dx = Math.cos(angle), dy = Math.sin(angle), length = Math.max(0, Number(f.length) || 0) * s, half = Math.max(.04, Number(f.width) || .18) * s, tx = x + dx * length, ty = y + dy * length;
    if (arming) { drawVoidLane(ctx, x, y, angle, length, half, true, s); line(x, y, tx, ty, Math.max(1, half * .2), "#b078d866"); }
    else { ctx.lineCap = "round"; line(x, y, tx, ty, half * 2, "#6e35b285"); line(x, y, tx, ty, half * 1.05, "#c38affdd"); line(x, y, tx, ty, Math.max(1, half * .24), core); }
  } else if (f.kind === "voidWraith") {
    if (arming) { drawVoidWarning(ctx, x, y, r, progress); drawVoidGalaxy(ctx, x, y - s * .3, s * .25, s * .45, -.1, time, .7); ctx.restore(); return; }
    const yy = y - s * .3, rr = Math.min(r, s * .5);
    ctx.save(); ctx.translate(x, yy); ctx.rotate(angle); polygon([-rr * .8, -rr * .43, rr * .55, -rr * .3, rr * .85, 0, rr * .55, rr * .3, -rr * .8, rr * .43, -rr * .35, 0], "#2e184bd9");
    drawVoidGalaxy(ctx, rr * .18, 0, rr * .32, rr * .28, 0, time);
    ctx.restore();
    if (f.slashFlash > 0) { ctx.strokeStyle = "#c59aee77"; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke(); ctx.strokeStyle = core; ctx.lineWidth = Math.max(2, s * .05); ctx.beginPath(); ctx.arc(x, y, r, angle - 1.15, angle + 1.15); ctx.stroke(); }
  } else if (f.kind === "voidHorizon") {
    const coreR = Math.max(.1, Number(f.coreRadius) || .35) * s;
    ctx.strokeStyle = "#a675dc66"; ctx.lineWidth = 1; ctx.setLineDash([s * .12, s * .14]); ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
    for (let i = 0; i < 3; i++) { const rr = coreR + (r - coreR) * (.25 + i * .23), a = time * .5 + i * 2.1; ctx.strokeStyle = "#c399ff55"; ctx.beginPath(); ctx.arc(x, y, rr, a, a + 1.8); ctx.stroke(); }
    glow(ctx, x, y, coreR * 2.6, edge, .4); drawVoidGalaxy(ctx, x, y, coreR * 1.55, coreR * .66, -.35, time);
    ctx.fillStyle = "#050309"; ctx.beginPath(); ctx.arc(x, y, coreR, 0, TAU); ctx.fill(); ctx.strokeStyle = core; ctx.lineWidth = Math.max(1.2, s * .035); ctx.stroke();
    if (arming) drawVoidWarning(ctx, x, y, coreR, progress);
    if (f.pulsar) { const dx = Math.cos(angle), dy = Math.sin(angle); line(x + dx * coreR, y + dy * coreR, x + dx * coreR * 2.4, y + dy * coreR * 2.4, Math.max(2, s * .04), f.pulseFlash > 0 ? core : "#af73e9aa"); }
  } else if (f.kind === "voidNova") {
    const charge = f.stage === "charge", burst = f.stage === "burst";
    drawVoidGalaxy(ctx, x, y, r, r, -.2, time * .3, charge ? .62 : .42);
    ctx.strokeStyle = charge ? "#d2a4ffdd" : "#a879df77"; ctx.lineWidth = Math.max(1.5, s * .04); ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke();
    const chargeProgress = Math.min(1, Math.max(0, Number(f.elapsed) || 0) / VOID.novaCharge), coreR = s * (burst ? .8 : charge ? .3 + chargeProgress * .3 : .28); glow(ctx, x, y, coreR * 2, edge, charge ? .6 : .3);
    ctx.fillStyle = charge ? "#e8cbff" : "#3e2361"; ctx.beginPath(); ctx.arc(x, y, coreR * .4, 0, TAU); ctx.fill();
    if (charge) for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + time * .12; line(x + Math.cos(a) * r * .62, y + Math.sin(a) * r * .62, x + Math.cos(a) * r * .45, y + Math.sin(a) * r * .45, Math.max(1, s * .025), "#dbc3ff66"); }
    // Burst damage is represented by separate, wall-colliding particles, not a misleading solid lethal ring.
  } else if (f.kind === "voidParticle") {
    const m = Math.hypot(f.vx || 0, f.vy || 0) || 1, dx = (f.vx || 0) / m, dy = (f.vy || 0) / m;
    line(x - dx * r * 2.6, y - dy * r * 2.6, x, y, Math.max(1, r), "#bd83f366");
    polygon([x + dx * r, y + dy * r, x - dy * r * .6, y + dx * r * .6, x - dx * r, y - dy * r, x + dy * r * .6, y - dx * r * .6], core, edge);
  } else if (f.kind === "voidEruption") {
    if (arming) drawVoidWarning(ctx, x, y, r, progress);
    else { glow(ctx, x, y, r * 1.3, edge, .45); ctx.strokeStyle = core; ctx.lineWidth = Math.max(1.5, s * .04); ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke(); for (let i = 0; i < 7; i++) { const a = i * TAU / 7 + f.x * .7, dx = Math.cos(a), dy = Math.sin(a); polygon([x + dx * r * .25 - dy * r * .09, y + dy * r * .25 + dx * r * .09, x + dx * r * .85, y + dy * r * .85 - s * .22, x + dx * r * .25 + dy * r * .09, y + dy * r * .25 - dx * r * .09], i % 2 ? "#71449c" : "#c39be9", core); } }
  } else if (f.kind === "voidAfterimage") {
    const tx = ((Number(f.tx) || 0) + .5) * s, ty = ((Number(f.ty) || 0) + .62 - (Number(lift(f)) || 0)) * s;
    ctx.globalAlpha *= Math.max(.22, Math.min(1, life / (Number(f.total) || 1))); ctx.lineCap = "round";
    // This whole band is the one-second damage footprint. It is not merely cosmetic smoke.
    line(x, y, tx, ty, r * 2, "#9c60e36b"); line(x, y, tx, ty, Math.max(1, r * .6), "#dfb9ffbb");
    ctx.setLineDash([s * .12, s * .1]); line(x, y, tx, ty, Math.max(1, s * .025), core); ctx.setLineDash([]);
  }
  ctx.restore();
}
function lavaCool(f, life) { return 1 - Math.max(0, Math.min(1, life / (f.total || 1.8))); }
function lavaShape(ctx, f, x, y, r, k) {
  const seed = f.x * 7.3 + f.y * 3.1, vx = f.vx || 0, vy = f.vy || 0, m = Math.hypot(vx, vy) || 1, ax = vx / m, ay = vy / m;
  ctx.beginPath(); for (let i = 0; i <= 18; i++) { const a = i / 18 * TAU, along = Math.cos(a) * ax + Math.sin(a) * ay, rr = r * k * (1 + .14 * Math.sin(a * 3 + seed) + .08 * Math.sin(a * 5 - seed) + .3 * Math.max(0, along)); i ? ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr * .6) : ctx.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr * .6); } ctx.closePath();
}
function drawCrystalWater(ctx, f, s, now, lift, presentation) {
  const quiet = !!(presentation?.reduceMotion || presentation?.safeMode || f.reduceMotion), time = quiet ? 0 : now / 1000;
  const x = (f.x + .5) * s, y = (f.y + .62 - (Number(lift(f)) || 0)) * s, r = (f.radius || CRYSTAL.debrisRadius) * s;
  const raised = Math.max(0, f.lift || 0), ry = y - (raised + .2) * s;
  ctx.save(); ctx.lineCap = "round";
  if (f.state === "splash") {
    const progress = 1 - Math.max(0, Math.min(1, f.life / (f.total || CRYSTAL.waterSplashLife))), spread = quiet ? .9 : .4 + progress;
    ctx.globalAlpha *= 1 - progress; ctx.strokeStyle = "#ccf9ff"; ctx.lineWidth = Math.max(1, s * .035);
    ctx.beginPath(); ctx.ellipse(x, y, r * spread * 1.6, r * spread * .6, 0, 0, TAU); ctx.stroke();
    if (!quiet) for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + (f.shape || 0), dx = Math.cos(a) * r * spread * 1.5, dy = Math.sin(a) * r * spread * .6 - Math.sin(progress * Math.PI) * r; ctx.fillStyle = "#bcefffcc"; ctx.beginPath(); ctx.ellipse(x + dx, y + dy, r * .1, r * .17, a, 0, TAU); ctx.fill(); }
    ctx.restore(); return;
  }
  // A bright reflection and a lifting water filament distinguish this from the dry, angular stone.
  ctx.strokeStyle = "#79dae8aa"; ctx.lineWidth = Math.max(.8, s * .018); ctx.beginPath(); ctx.ellipse(x, y, r * 1.05, r * .38, 0, 0, TAU); ctx.stroke();
  if (f.state === "lift") {
    ctx.strokeStyle = "#79d8ec66"; ctx.lineWidth = Math.max(1, r * .18 * (1 - raised / (CRYSTAL.debrisRise * 1.3)));
    ctx.beginPath(); ctx.moveTo(x, y); ctx.bezierCurveTo(x - r * .5, y - s * .2, x + r * .4, ry + r * .9, x, ry + r * .45); ctx.stroke();
  }
  const speed = Math.hypot(f.vx || 0, f.vy || 0), dx = speed ? f.vx / speed : 0, dy = speed ? f.vy / speed : 0;
  if (f.state === "thrown") {
    for (let i = 3; i >= 1; i--) { ctx.fillStyle = `rgba(111,219,244,${.32 / i})`; ctx.beginPath(); ctx.ellipse(x - dx * r * i * .65, ry - dy * r * i * .65, r * (.7 - i * .12), r * (.45 - i * .07), Math.atan2(dy, dx), 0, TAU); ctx.fill(); }
  }
  glow(ctx, x, ry, r * 1.8, "#96dfff", .25);
  ctx.save(); ctx.translate(x, ry); if (f.state === "thrown") ctx.rotate(Math.atan2(dy, dx));
  const wide = f.state === "thrown" ? 1.2 : 1, high = f.state === "thrown" ? .65 : .85;
  const water = ctx.createRadialGradient(-r * .3, -r * .35, r * .05, 0, 0, r * 1.25);
  water.addColorStop(0, "#e7fcffed"); water.addColorStop(.3, "#85def5de"); water.addColorStop(.75, "#309fcbd9"); water.addColorStop(1, "#22658da8");
  ctx.beginPath(); ctx.ellipse(0, 0, r * wide, r * high, 0, 0, TAU); ctx.fillStyle = water; ctx.fill(); ctx.strokeStyle = "#b3f3ffcc"; ctx.lineWidth = Math.max(.8, s * .02); ctx.stroke();
  ctx.strokeStyle = "#e5fcffcc"; ctx.lineWidth = Math.max(.8, s * .018); ctx.beginPath(); ctx.ellipse(-r * .18, -r * .13, r * .58, r * .38, -.3, 3.2 + Math.sin(time * 1.8) * .2, 5.7); ctx.stroke();
  ctx.restore(); ctx.restore();
}

export function drawPackEffects(ctx, effects, s, now, visible = () => true, lift = () => 0, presentation = {}, captureRift = null) {
  // Release 237: the glow and dark rims of every settled lava pool first, so pools that touch read as one spill.
  for (const f of effects || []) {
    if (f.kind !== "lava" || f.arming > 0 || !visible(f)) continue;
    const x = (f.x + .5) * s, y = (f.y + .62 - (Number(lift(f)) || 0)) * s, r = (f.radius || 1) * s, life = Math.max(0, f.life ?? 0), cool = lavaCool(f, life);
    ctx.save(); ctx.globalAlpha = Math.min(1, life * 2.5); glow(ctx, x, y, r * 1.7, "#ff5a1a", .35 * (1 - cool)); lavaShape(ctx, f, x, y, r, 1.08); ctx.fillStyle = cool > .6 ? "#2a1a14" : "#5a1408"; ctx.fill(); ctx.restore();
  }
  // Release 427: every damage-carrying effect's real hit footprint, in DANGER pink on the floor beneath it.
  for (const f of effects || []) {
    const R = visible(f) && effectFootprint(f); if (!R) continue;
    const x = (f.x + .5) * s, y = (f.y + .62 - (Number(lift(f)) || 0)) * s, armed = !(f.arming > 0);
    ctx.save(); ctx.fillStyle = armed ? DANGER.fill : "rgba(255,80,190,.1)"; ctx.strokeStyle = DANGER.edge; ctx.lineWidth = 1.5; if (!armed) ctx.setLineDash([s * .12, s * .1]);
    ctx.beginPath(); ctx.ellipse(x, y, R * s, R * s * .6, 0, 0, TAU); ctx.fill(); ctx.stroke(); ctx.restore();
  }
  for (const f of effects || []) {
    if (!visible(f)) continue;
    if (VOID_EFFECTS.has(f.kind)) {
      if (f.kind === "voidRift" && captureRift) captureRift(f, () => drawVoidEffect(ctx, f, s, now, lift, presentation));
      else drawVoidEffect(ctx, f, s, now, lift, presentation);
      continue;
    }
    if (GIANT_EFFECT_KINDS.has(f.kind)) { drawGiantEffect(ctx, f, s, now, presentation); continue; }
    if (STAG_EFFECT_KINDS.has(f.kind)) { drawStagEffect(ctx, f, s, now, presentation); continue; }
    if (DRAGON_EFFECT_KINDS.has(f.kind)) { drawDragonEffect(ctx, f, s, now, presentation); continue; }
    if (DOOM_EFFECT_KINDS.has(f.kind)) { drawDoomEffect(ctx, f, s, now, presentation); continue; }
    if (STEGO_EFFECT_KINDS.has(f.kind)) { drawStegoEffect(ctx, f, s, now, presentation); continue; }
    if (SPINO_EFFECT_KINDS.has(f.kind)) { drawSpinoEffect(ctx, f, s, now, presentation); continue; }
    if (MOTH_EFFECT_KINDS.has(f.kind) || f.kind === "orb" && f.moth) { drawMothEffect(ctx, f, s, now, presentation); continue; }
    if (f.kind === "debris" && f.medium === "water") { drawCrystalWater(ctx, f, s, now, lift, presentation); continue; }
    if (f.kind === "gloomfall" || f.kind === "gloomMote") { drawGloomEffect(ctx, f, s, now); continue; } // the Gloomvast's
    if (ANGEL_EFFECT_KINDS.has(f.kind)) { drawAngelEffect(ctx, f, s, now, presentation); continue; } // the Skylands' angels' lances and rings
    if (ADVENTURE_EFFECT_KINDS.has(f.kind)) { drawAdventureEffect(ctx, f, s, now, presentation); continue; } // the adventure creatures' pots, smoke, darts and glass
    if (f.kind === "inkBall" || f.kind === "inkRing" || f.kind === "inkBeam") { drawVoidWormEffect(ctx, f, s, now, presentation); continue; } // the Ink Wastes' kin (void-worms.ts)
    const x = (f.x + .5) * s, y = (f.y + .62 - (ON_GROUND.has(f.kind) ? Number(lift(f)) || 0 : 0)) * s, r = (f.radius || 1) * s, pulse = .6 + Math.sin(now / 80) * .25;
    ctx.save();
    if (f.kind === "gateBreath") {
      // Gate-only flame silhouette within the unchanged wall-clipped damage lane.
      // Deterministic, bounded tongues/embers; accessibility modes freeze all flicker.
      const quiet = !!(presentation?.reduceMotion || presentation?.safeMode || f.reduceMotion);
      const clock = quiet ? 0 : now / 1000, length = Math.max(0, f.length * s);
      ctx.translate(x, y); ctx.rotate(Math.atan2(f.dy, f.dx));
      for (const [scale, color, phase] of [[1, "#e94d19dc", 0], [.74, "#ff9829ee", 1.7], [.38, "#ffe6a1", 3.2]]) {
        ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(0, 0);
        for (const side of [-1, 1]) {
          for (let j = 0; j <= 24; j++) {
            const u = side < 0 ? j / 24 : 1 - j / 24;
            const envelope = Math.sin(Math.PI * u) ** .5 * (.42 + .58 * u);
            const tongue = .72 + .18 * Math.sin(u * 39 - clock * 8 + phase + side) + .1 * Math.sin(u * 73 - clock * 5 + phase);
            ctx.lineTo(u * length, side * r * scale * envelope * tongue);
          }
        }
        ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = "#ffc15baa";
      for (let i = 0; i < 6; i++) {
        const u = .18 + ((i * .137 + clock * .18) % .76), side = i % 2 ? 1 : -1;
        const size = Math.min(s * .035, length * .015), yy = side * r * (.55 + .12 * Math.sin(i * 2.1));
        // Embers stay inside the collision lane, never imply damage past a clipped wall.
        ctx.fillRect(Math.max(0, Math.min(length - size, u * length)), yy - size / 2, Math.min(size, length), size);
      }
      ctx.restore(); continue;
    }
    if (f.arming > 0) {
      const total = f.armTotal ??= f.arming, progress = 1 - f.arming / total;
      if (f.kind === "web") { drawWeb(ctx, x, y, r, .5 * progress); }
      else if (f.kind === "sigil" || f.kind === "condemn") { drawSigil(ctx, x, y, r, f.kind === "condemn" ? "#9dff8a" : "#7fe7ff", now, progress); }
      else if (f.kind === "ooze") { const fx = ((f.from?.x ?? f.x) + .5) * s, fy = ((f.from?.y ?? f.y) + .3) * s, bx = fx + (x - fx) * progress, by = fy + (y - fy) * progress - Math.sin(progress * Math.PI) * s * 1.1; ctx.fillStyle = "#5fbf6e"; ctx.beginPath(); ctx.ellipse(bx, by, s * .16, s * .13, 0, 0, TAU); ctx.fill(); ctx.fillStyle = "#f4ffe8aa"; ctx.beginPath(); ctx.arc(bx - s * .05, by - s * .04, s * .04, 0, TAU); ctx.fill(); ctx.strokeStyle = "#c8ff6a55"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(x, y, r, r * .6, 0, 0, TAU); ctx.stroke(); }
      else if (f.kind === "swordfall") { drawWarningCircle(ctx, x, y, r, "#ff2a2a", pulse, progress); const drop = (1 - progress) * s * 6, sy = y - s * .3 - drop; ctx.globalAlpha = Math.min(1, progress * 2); ctx.fillStyle = "#0a0a0e"; ctx.beginPath(); ctx.moveTo(x, sy + s * .45); ctx.lineTo(x - s * .05, sy + s * .3); ctx.lineTo(x - s * .04, sy - s * .5); ctx.lineTo(x + s * .04, sy - s * .5); ctx.lineTo(x + s * .05, sy + s * .3); ctx.closePath(); ctx.fill(); ctx.strokeStyle = "#ff2a2a"; ctx.lineWidth = 1; ctx.stroke(); } // release 245: a sword falling onto its mark
      else if (f.kind === "orbital") { drawWarningCircle(ctx, x, y, r, "#ff2a2a", pulse, progress); ctx.fillStyle = `rgba(255,42,42,${.15 * progress})`; ctx.fillRect(x - r * .2, y - s * 12, r * .4, s * 12); }
      else if (f.kind === "lava") { const fx = ((f.from?.x ?? f.x) + .5) * s, fy = ((f.from?.y ?? f.y) + .1) * s, bx = fx + (x - fx) * progress, by = fy + (y - fy) * progress - Math.sin(progress * Math.PI) * s * .5; glow(ctx, bx, by, s * .35, "#ff7a2a", .7); ctx.fillStyle = "#ffd25a"; ctx.beginPath(); ctx.ellipse(bx, by, s * .14, s * .11, 0, 0, TAU); ctx.fill(); }
      else if (f.kind === "mortar" || f.kind === "lavaBomb") { drawWarningCircle(ctx, x, y, r, f.kind === "lavaBomb" ? "#ff5a2a" : "#ff9d4a", pulse, progress); if (f.from) { const fx = (f.from.x + .5) * s, fy = (f.from.y + .3) * s, k = progress, sx = fx + (x - fx) * k, sy = fy + (y - fy) * k - Math.sin(k * Math.PI) * s * 2.2; if (f.rock) { ctx.fillStyle = "#6a5238"; ctx.beginPath(); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + k * 6, rr = s * (.22 + .05 * Math.sin(i * 2.3)); i ? ctx.lineTo(sx + Math.cos(a) * rr, sy + Math.sin(a) * rr) : ctx.moveTo(sx + Math.cos(a) * rr, sy + Math.sin(a) * rr); } ctx.closePath(); ctx.fill(); ctx.strokeStyle = "#2a1c12"; ctx.lineWidth = 1.5; ctx.stroke(); ctx.fillStyle = "#b9a184"; ctx.beginPath(); ctx.arc(sx - s * .06, sy - s * .07, s * .05, 0, TAU); ctx.fill(); } else { ctx.fillStyle = "#2a1c12"; ctx.beginPath(); ctx.arc(sx, sy, s * .14, 0, TAU); ctx.fill(); glow(ctx, sx, sy, s * .3, "#ff9d4a", .6); } } }
      else drawWarningCircle(ctx, x, y, r, f.kind === "ember" ? "#ffc35a" : f.kind === "rupture" ? "#e0b071" : "#ff7a6b", pulse, progress);
    } else {
      const life = Math.max(0, f.life ?? 0);
      if (f.kind === "web") drawWeb(ctx, x, y, r, Math.min(.85, life));
      else if (f.kind === "ooze") { ctx.globalAlpha = Math.min(1, life); const g = ctx.createRadialGradient(x - r * .3, y - r * .2, r * .1, x, y, r); g.addColorStop(0, "#c8ff8acc"); g.addColorStop(.5, "#4fa85ecc"); g.addColorStop(1, "#143a1d99"); ctx.fillStyle = g; ctx.beginPath(); for (let i = 0; i <= 16; i++) { const a = i / 16 * TAU, rr = r * (1 + .1 * Math.sin(a * 3 + (f.x + f.y) * 7)); i ? ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr * .55) : ctx.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr * .55); } ctx.closePath(); ctx.fill(); ctx.strokeStyle = "#f4ffe866"; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(x - r * .25, y - r * .15, r * .3, r * .1, -.2, Math.PI, TAU); ctx.stroke(); const bub = (now / 700 + f.x) % 1; ctx.strokeStyle = `rgba(230,255,200,${.6 * (1 - bub)})`; ctx.beginPath(); ctx.arc(x + Math.sin(f.y * 9) * r * .4, y - bub * r * .3, r * .1 * (.5 + bub), 0, TAU); ctx.stroke(); }
      else if (f.kind === "lava") { // release 237: the molten top of a spilled tongue of lava (its rim is drawn for all lava first, so touching pools run together)
        const cool = lavaCool(f, life); ctx.globalAlpha = Math.min(1, life * 2.5);
        lavaShape(ctx, f, x, y, r, .86); const g = ctx.createRadialGradient(x, y - r * .1, r * .05, x, y, r); g.addColorStop(0, cool > .7 ? "#7a3a1a" : "#fff0a0"); g.addColorStop(.4, cool > .7 ? "#5a2a14" : "#ffb02a"); g.addColorStop(1, cool > .7 ? "#3a2018" : "#e8480e"); ctx.fillStyle = g; ctx.fill();
        const seed = f.x * 7.3 + f.y * 3.1;
        if (cool > .35) { ctx.globalAlpha *= Math.min(1, (cool - .35) * 2); ctx.strokeStyle = "#1a100c"; ctx.lineWidth = Math.max(1, s * .04); for (let i = 0; i < 4; i++) { const a = seed + i * 1.6; ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * r * .15, y + Math.sin(a) * r * .1); ctx.lineTo(x + Math.cos(a + .4) * r * .6, y + Math.sin(a + .4) * r * .35); ctx.stroke(); } } // the crust cracking as it cools
        else { const b = (now / 500 + seed) % 1; ctx.fillStyle = `rgba(255,250,200,${.8 * (1 - b)})`; ctx.beginPath(); ctx.arc(x + Math.sin(seed) * r * .3, y - b * r * .2, r * .08 * (1 + b), 0, TAU); ctx.fill(); } // a bubble bursting
      }
      else if (f.kind === "flameTrail") { ctx.globalAlpha = Math.min(1, life * 1.5); ctx.fillStyle = "#2a1408aa"; ctx.beginPath(); ctx.ellipse(x, y, r, r * .45, 0, 0, TAU); ctx.fill(); glow(ctx, x, y - s * .2, r * 1.7, "#ff6a1a", .65); for (let i = 0; i < 5; i++) { const ph = (now / 260 + i * .37 + f.x) % 1, fx = x + Math.sin(i * 2.4 + f.y) * r * .6, fh = s * (.6 + .35 * Math.sin(i + now / 180)) * (1 - ph * .4); ctx.fillStyle = i % 2 ? "#ffb02aee" : "#ff5a1add"; ctx.beginPath(); ctx.moveTo(fx - s * .1, y); ctx.quadraticCurveTo(fx - s * .05, y - fh * .6, fx + Math.sin(now / 120 + i) * s * .05, y - fh); ctx.quadraticCurveTo(fx + s * .05, y - fh * .6, fx + s * .1, y); ctx.fill(); } } // release 241: the Turtle's fire
      else if (f.kind === "frostTrail") { const k2 = Math.min(1, life * 2), warn = f.burst && life < .8 ? .5 + .5 * Math.sin(now / 50) : 0; ctx.globalAlpha = k2; const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, "#e8f8ffee"); g.addColorStop(.7, "#8fd8ffaa"); g.addColorStop(1, "#4a90c044"); ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, y, r, r * .55, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = warn ? `rgba(255,255,255,${warn})` : "#ffffff88"; ctx.lineWidth = warn ? 2 : 1; ctx.stroke(); ctx.fillStyle = "#ffffffcc"; for (let i = 0; i < 5; i++) { const a = i * 1.3 + f.x * 3, rr = r * (.2 + (i % 3) * .25); ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr * .55 - s * .14); ctx.lineTo(x + Math.cos(a) * rr - s * .04, y + Math.sin(a) * rr * .55); ctx.lineTo(x + Math.cos(a) * rr + s * .04, y + Math.sin(a) * rr * .55); ctx.fill(); } } // ice: crystals standing up; it flickers white before it bursts
      else if (f.kind === "twister") { ctx.globalAlpha = Math.min(1, life); const h = s * 1.7, spin2 = now / 90 + f.x; for (let i = 0; i < 6; i++) { const yy = y - h * i / 6, rr = r * (.35 + i * .13); ctx.strokeStyle = `rgba(220,244,255,${.75 - i * .07})`; ctx.lineWidth = Math.max(1.5, s * .05); ctx.beginPath(); ctx.ellipse(x + Math.sin(spin2 * .3 + i * .6) * s * .08, yy, rr, rr * .3, 0, spin2 + i, spin2 + i + Math.PI * 1.4); ctx.stroke(); } ctx.fillStyle = "#c8ecff88"; ctx.beginPath(); ctx.ellipse(x, y, r * .5, r * .2, 0, 0, TAU); ctx.fill(); } // a small ice twister
      else if (f.kind === "comet") { if (f.to) { const lx = (f.to.x + .5) * s, ly = (f.to.y + .62) * s, rr = TURTLE.cometBlast * s; ctx.save(); ctx.fillStyle = DANGER.fill; ctx.strokeStyle = DANGER.edge; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(lx, ly, rr, rr * .6, 0, 0, TAU); ctx.fill(); ctx.stroke(); ctx.restore(); } /* release 397: where the comet will land */  const m = Math.hypot(f.vx, f.vy) || 1, cy2 = y - s * .55; for (let i = 5; i >= 1; i--) { ctx.fillStyle = `rgba(190,232,255,${.5 / i})`; ctx.beginPath(); ctx.arc(x - f.vx / m * r * i * .9, cy2 - f.vy / m * r * i * .9, r * (1 - i * .12), 0, TAU); ctx.fill(); } glow(ctx, x, cy2, r * 2.4, "#8fd8ff", .8); const g = ctx.createRadialGradient(x - r * .3, cy2 - r * .3, r * .1, x, cy2, r); g.addColorStop(0, "#ffffff"); g.addColorStop(.6, "#bfe8ff"); g.addColorStop(1, "#5aa8d8"); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, cy2, r, 0, TAU); ctx.fill(); ctx.fillStyle = "#00000022"; ctx.beginPath(); ctx.ellipse(x, y, r * .9, r * .35, 0, 0, TAU); ctx.fill(); } // the ice comet and its shadow
      else if (f.kind === "iceBurst") { const k2 = 1 - Math.max(0, life) / (f.total || .5); ctx.globalAlpha = 1 - k2; ctx.strokeStyle = "#e8f8ff"; ctx.lineWidth = Math.max(1.5, s * .05); for (let i = 0; i < 10; i++) { const a = i * TAU / 10 + f.x, r0 = r * k2 * .3, r1 = r * (.4 + k2 * .7); ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0 * .6); ctx.lineTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1 * .6 - s * .1); ctx.stroke(); } glow(ctx, x, y, r * (1 - k2 * .5), "#bfe8ff", .6 * (1 - k2)); } // shards flung out
      else if (f.kind === "debris") { const lift = (f.lift ?? .7) * s, ry = y - lift - s * .2; ctx.fillStyle = "rgba(4,4,8,.3)"; ctx.beginPath(); ctx.ellipse(x, y, r * .9, r * .35, 0, 0, TAU); ctx.fill(); glow(ctx, x, ry, r * 2, "#b08aff", .35); const sh2 = f.shape || 0, rr = r * 1.3; ctx.beginPath(); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + sh2 + now / 400, k2 = rr * (.75 + ((i * 7 + sh2 * 3) % 5) / 10); i ? ctx.lineTo(x + Math.cos(a) * k2, ry + Math.sin(a) * k2 * .8) : ctx.moveTo(x + Math.cos(a) * k2, ry + Math.sin(a) * k2 * .8); } ctx.closePath(); ctx.fillStyle = "#6e665a"; ctx.fill(); ctx.strokeStyle = "#2a2622"; ctx.lineWidth = 1; ctx.stroke(); } // release 249: a lifted stone
      else if (f.kind === "psyWall") { // the mirror wall: a standing pane of light, edge-lit, with motes rising through it
        const k2 = Math.min(1, life * 2), half = 1.7 * s, px = -f.ny, py = f.nx * .6, hgt = s * 1.3, flick = .75 + .25 * Math.sin(now / 70), ax = x - px * half, ay = y - py * half, bx2 = x + px * half, by2 = y + py * half;
        ctx.globalAlpha = k2; ctx.fillStyle = `rgba(190,210,255,${.22 * flick})`; ctx.beginPath(); const lean = s * .45; ctx.moveTo(ax, ay); ctx.lineTo(bx2, by2); ctx.lineTo(bx2 + lean, by2 - hgt); ctx.lineTo(ax + lean, ay - hgt); ctx.closePath(); ctx.fill(); // leaning back a little, so a wall seen end-on still reads
        ctx.strokeStyle = `rgba(235,245,255,${.85 * flick})`; ctx.lineWidth = Math.max(1.5, s * .05); ctx.stroke();
        ctx.strokeStyle = `rgba(235,245,255,${.3 * flick})`; ctx.lineWidth = 1; for (let i = 1; i < 6; i++) { const f2 = i / 6, lx = ax + (bx2 - ax) * f2, ly = ay + (by2 - ay) * f2; ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(lx + lean, ly - hgt); ctx.stroke(); }
        ctx.fillStyle = "rgba(255,255,255,.75)"; for (let i = 0; i < 8; i++) { const f2 = ((i * 37) % 8) / 8 + .06, ph = ((now / 900) + i * .13) % 1, lx = ax + (bx2 - ax) * f2, ly = ay + (by2 - ay) * f2 - ph * hgt; ctx.fillRect(ph * lean + lx - 1.5, ly - 1.5, 3, 3); }
      }
      else if (f.kind === "psyRing") { const k2 = 1 - Math.max(0, life) / (f.total || .4), rr = r * (.3 + k2 * .8); ctx.globalAlpha = 1 - k2; ctx.strokeStyle = f.haunt ? "rgba(110,178,255,.85)" /* release 737: a haunt's gloom is blue */ : "rgba(255,90,90,.85)"; ctx.lineWidth = Math.max(2, s * .12 * (1 - k2)); ctx.beginPath(); ctx.ellipse(x, y - s * .3, rr, rr * .6, 0, 0, TAU); ctx.stroke(); } // a ring of force
      else if (f.kind === "swordArc") { const k2 = 1 - Math.max(0, life) / (f.total || .28), half = (f.arc || 120) * Math.PI / 360, cy2 = y - s * (f.lift ?? .2); ctx.globalAlpha = 1 - k2 * .8; ctx.lineCap = "round"; for (const [w2, c] of [[.32, "rgba(255,40,40,.35)"], [.16, "rgba(255,80,70,.85)"], [.05, "#ffe0d8"]]) { ctx.strokeStyle = c; ctx.lineWidth = Math.max(1.5, s * w2 * (1 - k2 * .5)); ctx.beginPath(); ctx.ellipse(x, cy2, r * (.85 + k2 * .15), r * (.6 + k2 * .1), 0, f.angle - half, f.angle + half); ctx.stroke(); } } // release 247: an arc of energy thrown off the sword
      else if (f.kind === "swordBeam") { const k2 = 1 - Math.max(0, life) / (f.total || .3), sy2 = y - s * (f.lift ?? .22), tx = (f.to.x + .5) * s, ty = (f.to.y + .62) * s - s * (f.lift ?? .22); ctx.globalAlpha = 1 - k2 * .7; ctx.lineCap = "round"; for (const [w2, c] of [[.3, "rgba(255,40,40,.35)"], [.14, "rgba(255,80,70,.9)"], [.05, "#ffe0d8"]]) { ctx.strokeStyle = c; ctx.lineWidth = Math.max(1.5, s * w2 * (1 - k2 * .4)); ctx.beginPath(); ctx.moveTo(x, sy2); ctx.lineTo(tx, ty); ctx.stroke(); } glow(ctx, tx, ty, s * .35, "#ff2a2a", .7 * (1 - k2)); } // a beam of energy off the tip of a thrust
      else if (f.kind === "swordfall") { const k2 = 1 - Math.max(0, life) / 1.4; ctx.globalAlpha = 1 - k2 * k2; ctx.fillStyle = "#0a0a0e"; ctx.beginPath(); ctx.moveTo(x - s * .05, y - s * .1); ctx.lineTo(x, y + s * .05); ctx.lineTo(x + s * .05, y - s * .1); ctx.lineTo(x + s * .04, y - s * .9); ctx.lineTo(x - s * .04, y - s * .9); ctx.closePath(); ctx.fill(); ctx.strokeStyle = "#ff2a2a"; ctx.lineWidth = 1; ctx.stroke(); ctx.fillStyle = "#30303a"; ctx.fillRect(x - s * .14, y - s * .9, s * .28, s * .05); ctx.strokeStyle = "rgba(255,60,50,.5)"; ctx.beginPath(); ctx.ellipse(x, y, r * .7, r * .35, 0, 0, TAU); ctx.stroke(); } // release 245: a fallen sword, standing in the ground
      else if (f.kind === "orbital") { const k2 = Math.min(1, life * 2); ctx.globalAlpha = k2; ctx.fillStyle = "rgba(255,42,42,.28)"; ctx.fillRect(x - r * .45, y - s * 12, r * .9, s * 12); ctx.fillStyle = "rgba(255,200,190,.85)"; ctx.fillRect(x - r * .14, y - s * 12, r * .28, s * 12); glow(ctx, x, y, r * 1.6, "#ff2a2a", .8); ctx.strokeStyle = "#ffd0c8"; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(x, y, r, r * .55, 0, 0, TAU); ctx.stroke(); } // the lance from the sky
      else if (f.kind === "scorch") { ctx.globalAlpha = .75 * Math.max(0, Math.min(1, life / (f.total || 1.5))); ctx.fillStyle = "#241920"; ctx.beginPath(); ctx.ellipse(x, y, r, r * .55, 0, 0, TAU); ctx.fill(); } // a cool, harmless mark, fading away rather than a lingering fire hazard
      else if (f.kind === "nanoOrb") { const oy = y - s * .4; glow(ctx, x, oy, r * 2.4, "#ff2a2a", .55); ctx.fillStyle = "#0a0a0e"; ctx.beginPath(); ctx.arc(x, oy, r, 0, TAU); ctx.fill(); ctx.strokeStyle = "#ff3a32"; ctx.lineWidth = Math.max(1.5, s * .04); ctx.beginPath(); ctx.arc(x, oy, r * .75, now / 150, now / 150 + 4); ctx.stroke(); } // a seeker orb
      else if (f.kind === "missile") { const m = Math.hypot(f.vx, f.vy) || 1, ux = f.vx / m, uy = f.vy / m, oy = y - s * .4; for (let i = 1; i <= 4; i++) { ctx.fillStyle = `rgba(255,${80 + i * 30},60,${.6 / i})`; ctx.beginPath(); ctx.arc(x - ux * s * .16 * i, oy - uy * s * .16 * i, s * (.11 - i * .015), 0, TAU); ctx.fill(); } ctx.fillStyle = "#14141a"; ctx.beginPath(); ctx.moveTo(x + ux * s * .28, oy + uy * s * .28); ctx.lineTo(x - uy * s * .08, oy + ux * s * .08); ctx.lineTo(x - ux * s * .18, oy - uy * s * .18); ctx.lineTo(x + uy * s * .08, oy - ux * s * .08); ctx.closePath(); ctx.fill(); ctx.fillStyle = "#ff2a2a"; ctx.fillRect(x - s * .02, oy - s * .02, s * .04, s * .04); } // a missile and its exhaust
      else if (f.kind === "nanoBurst") { const k2 = 1 - Math.max(0, life) / (f.total || .4); ctx.globalAlpha = 1 - k2; glow(ctx, x, y - s * .2, r * (.6 + k2), "#ff3a2a", .8); ctx.fillStyle = "#14141a"; for (let i = 0; i < 10; i++) { const a = i * TAU / 10 + f.x, rr = r * (.2 + k2); ctx.fillRect(x + Math.cos(a) * rr, y - s * .2 + Math.sin(a) * rr * .6, Math.max(2, s * .05), Math.max(2, s * .05)); } } // a missile bursting into motes
      else if (f.kind === "wormCracks") { // release 664: the ground splitting where a worm tentacle is about to burst up
        const k2 = 1 - Math.max(0, Math.min(1, life / (f.total || 1))), seed = f.x * 3.7 + f.y * 1.9;
        drawWarningCircle(ctx, x, y, r, DANGER.hex, pulse, k2);
        ctx.strokeStyle = "#1a0c06dd"; ctx.lineWidth = Math.max(1.5, s * .045); ctx.lineCap = "round";
        for (let i = 0; i < 7; i++) { const a = seed + i * TAU / 7, l1 = r * (.35 + .35 * k2), l2 = r * (.6 + .4 * k2); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * l1, y + Math.sin(a) * l1 * .6); ctx.lineTo(x + Math.cos(a + .25) * l2, y + Math.sin(a + .25) * l2 * .6); ctx.stroke(); }
        ctx.fillStyle = "#120a06"; ctx.beginPath(); ctx.ellipse(x, y, r * .25 * k2, r * .15 * k2, 0, 0, TAU); ctx.fill();
        if (k2 > .5) for (let i = 0; i < 5; i++) { const a = seed * 2 + i * 1.3 + now / 200, h = Math.abs(Math.sin(now / 120 + i)) * s * .18 * k2; ctx.fillStyle = i % 2 ? "#7a6044" : "#b9a184"; ctx.fillRect(x + Math.cos(a) * r * .4, y - h, Math.max(2, s * .05), Math.max(2, s * .05)); } // grit thrown up
      }
      else if (f.kind === "furrow") { // release 239: churned earth in the fleeing worm's wake, settling as it fades
        const k2 = Math.max(0, Math.min(1, life / (f.total || 1.6))), d = f.dir || { x: 1, y: 0 }, a = Math.atan2(d.y * .6, d.x), seed = f.x * 5.1 + f.y * 2.3;
        ctx.globalAlpha = k2; ctx.translate(x, y); ctx.rotate(a);
        ctx.fillStyle = "#24170cee"; ctx.beginPath(); ctx.ellipse(0, 0, r * 1.15, r * .5, 0, 0, TAU); ctx.fill(); ctx.fillStyle = "#4a3420"; ctx.beginPath(); ctx.ellipse(0, r * .05, r * .95, r * .32, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = "#c09a68"; ctx.beginPath(); ctx.ellipse(0, -r * .1, r * .85, r * .3 * (.3 + k2 * .7), 0, Math.PI, TAU); ctx.fill(); // the ridge, sinking
        for (let i = 0; i < 6; i++) { const ox = Math.sin(seed + i * 2.1) * r * .9, oy = (i % 2 ? 1 : -1) * r * (.3 + .1 * Math.sin(seed * 3 + i)); ctx.fillStyle = i % 3 ? "#6a5238" : "#a08060"; ctx.beginPath(); ctx.ellipse(ox, oy, s * .06, s * .045, i, 0, TAU); ctx.fill(); } // clods
      }
      else if (f.kind === "gas") { ctx.globalAlpha = Math.min(.85, life * .6); for (let i = 0; i < 4; i++) { const a = i * 1.7 + now / 900, gx = x + Math.cos(a) * r * .35, gy = y - s * .2 + Math.sin(a) * r * .2, g = ctx.createRadialGradient(gx, gy, 0, gx, gy, r * .9); g.addColorStop(0, "#d8ef6a66"); g.addColorStop(.6, "#9ac04a33"); g.addColorStop(1, "#6a903a00"); ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(gx, gy, r * .9, r * .65, 0, 0, TAU); ctx.fill(); } }
      else if (f.kind === "flesh") { ctx.globalAlpha = Math.min(.9, life); ctx.fillStyle = "#7a1f2a99"; ctx.beginPath(); ctx.ellipse(x, y, r, r * .6, 0, 0, TAU); ctx.fill(); for (let i = 0; i < 7; i++) { const a = i * TAU / 7 + now / 900, rr = r * (.4 + ((i * 37) % 10) / 20); ctx.fillStyle = i % 2 ? "#c98a86" : "#3a0d12"; ctx.beginPath(); ctx.ellipse(x + Math.cos(a) * rr, y + Math.sin(a) * rr * .6, s * .09, s * .05 * (1 + Math.sin(now / 200 + i) * .3), a, 0, TAU); ctx.fill(); } }
      else if (f.kind === "orb" && f.icicle) { const vx = f.vx || 0, vy = f.vy || 0, m = Math.hypot(vx, vy) || 1, ux = vx / m, uy = vy / m, oy = y - s * .35, L = s * .55, Wd = s * .09; ctx.fillStyle = "#c8ecff55"; ctx.beginPath(); ctx.moveTo(x - ux * L * 1.6, oy - uy * L * 1.6); ctx.lineTo(x - uy * Wd, oy + ux * Wd); ctx.lineTo(x + uy * Wd, oy - ux * Wd); ctx.closePath(); ctx.fill(); ctx.fillStyle = "#e6f7ff"; ctx.beginPath(); ctx.moveTo(x + ux * L * .5, oy + uy * L * .5); ctx.lineTo(x - uy * Wd, oy + ux * Wd); ctx.lineTo(x - ux * L * .5, oy - uy * L * .5); ctx.lineTo(x + uy * Wd, oy - ux * Wd); ctx.closePath(); ctx.fill(); ctx.strokeStyle = "#6aa6c4"; ctx.lineWidth = 1; ctx.stroke(); } // release 243: a flung icicle and its frost streak
      else if (f.kind === "orb" && f.homing) { const oy = y - s * .3, wob = 1 + Math.sin(now / 70 + f.x) * .12; glow(ctx, x, oy, r * 2.4, "#c06aff", .75); ctx.strokeStyle = "#e8c0ff"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x, oy, r * wob, 0, TAU); ctx.stroke(); ctx.fillStyle = "#f6e6ff"; ctx.beginPath(); ctx.arc(x, oy, r * .45, 0, TAU); ctx.fill(); } // release 664: a worm tentacle's homing orb
      else if (f.kind === "orb" && f.fire) { const vx = f.vx || 0, vy = f.vy || 0, m = Math.hypot(vx, vy) || 1, oy = y - s * .3; for (let i = 3; i >= 1; i--) { ctx.fillStyle = `rgba(255,${90 + i * 30},40,${.5 / i})`; ctx.beginPath(); ctx.arc(x - vx / m * r * i * .9, oy - vy / m * r * i * .9, r * (1 - i * .15), 0, TAU); ctx.fill(); } glow(ctx, x, oy, r * 2, "#ff7a2a", .75); ctx.fillStyle = "#ffe6a0"; ctx.beginPath(); ctx.arc(x, oy, r * .5, 0, TAU); ctx.fill(); } // release 237: a worm tentacle's fireball
      else if (f.kind === "orb") { const vx = f.vx || 0, vy = f.vy || 0, m = Math.hypot(vx, vy) || 1, oy = y - s * .3; ctx.strokeStyle = "#ff4a3a66"; ctx.lineWidth = r * 1.1; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(x - vx / m * r * 2.2, oy - vy / m * r * 2.2); ctx.lineTo(x, oy); ctx.stroke(); glow(ctx, x, oy, r * 2.2, "#ff4a3a", .7); ctx.fillStyle = "#ffd9b8"; ctx.beginPath(); ctx.arc(x, oy, r * .55, 0, TAU); ctx.fill(); ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.arc(x - r * .12, oy - r * .12, r * .22, 0, TAU); ctx.fill(); }
      else if (f.kind === "shock" && f.energy) { const rr = (f.ring ?? 0) * s; ctx.strokeStyle = "#ff4a3a55"; ctx.lineWidth = Math.max(6, s * .5); ctx.beginPath(); ctx.ellipse(x, y - s * .1, rr, rr * .6, 0, 0, TAU); ctx.stroke(); ctx.strokeStyle = "#ffb08aee"; ctx.lineWidth = Math.max(2, s * .16); ctx.stroke(); ctx.strokeStyle = "#fff4e8"; ctx.lineWidth = Math.max(1, s * .05); ctx.stroke(); }
      else if (f.kind === "shock" && f.stone) { const rr = (f.ring ?? 0) * s; ctx.strokeStyle = "#8a7a6488"; ctx.lineWidth = Math.max(6, s * .45); ctx.beginPath(); ctx.ellipse(x, y - s * .1, rr, rr * .6, 0, 0, TAU); ctx.stroke(); ctx.strokeStyle = "#d8c8a8ee"; ctx.lineWidth = Math.max(2, s * .12); ctx.stroke(); for (let i = 0; i < 12; i++) { const a = i * TAU / 12; ctx.fillStyle = "#6a5a44"; ctx.fillRect(x + Math.cos(a) * rr, y - s * .1 + Math.sin(a) * rr * .6 - s * .15, Math.max(2, s * .08), Math.max(2, s * .08)); } } // release 241: the stomp's ring of heaved ground
      else if (f.kind === "shock") { const rr = (f.ring ?? 0) * s; ctx.strokeStyle = "#ffe08acc"; ctx.lineWidth = Math.max(2, s * .18); ctx.beginPath(); ctx.ellipse(x, y - s * .1, rr, rr * .6, 0, 0, TAU); ctx.stroke(); ctx.strokeStyle = "#ffffff88"; ctx.lineWidth = Math.max(1, s * .05); ctx.stroke(); }
      else if (f.kind === "blinkTrail") { glow(ctx, x, y - s * .3, r, "#c58cff", Math.min(.7, life * 2)); }
      else if (f.kind === "dust" || f.kind === "crash") { ctx.globalAlpha = Math.min(1, life * 2); for (let i = 0; i < 10; i++) { const a = i * TAU / 10, d = r * (1 - life * .8); ctx.fillStyle = f.kind === "crash" ? "#ffb04acc" : "#b9a184aa"; ctx.beginPath(); ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d * .6, s * .09, 0, TAU); ctx.fill(); } }
      else { ctx.globalAlpha = Math.min(1, life * 2.5); const c = f.kind === "ember" ? "#ffc35a" : f.kind === "lavaBomb" ? "#ff5a2a" : f.kind === "mortar" ? "#ff9d4a" : f.kind === "condemn" ? "#9dff8a" : f.kind === "sigil" ? "#7fe7ff" : "#e0b071"; glow(ctx, x, y, r * 1.2, c, .8); ctx.strokeStyle = "#fff3d0"; ctx.lineWidth = Math.max(1, s * .05); for (let i = 0; i < 7; i++) { const a = i * TAU / 7 + now / 300; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r * .6 - s * .3); ctx.stroke(); } }
    }
    ctx.restore();
  }
}

function drawSigil(ctx, x, y, r, color, now, progress) {
  ctx.strokeStyle = color + "cc"; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(x, y, r, r * .6, 0, 0, TAU); ctx.stroke();
  ctx.save(); ctx.translate(x, y); ctx.scale(1, .6); ctx.rotate(now / 600);
  ctx.strokeStyle = color + "aa"; ctx.lineWidth = 1.5; ctx.beginPath(); for (let i = 0; i <= 5; i++) { const a = i * TAU * 2 / 5; const px = Math.cos(a) * r * .8, py = Math.sin(a) * r * .8; if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py); } ctx.stroke();
  ctx.restore();
  ctx.fillStyle = color + "40"; ctx.beginPath(); ctx.ellipse(x, y, r * progress, r * .6 * progress, 0, 0, TAU); ctx.fill();
}

function drawWeb(ctx, x, y, r, alpha) {
  ctx.globalAlpha = alpha; ctx.strokeStyle = "#e7e0f0"; ctx.lineWidth = 1;
  for (let i = 0; i < 8; i++) { const a = i * TAU / 8; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r * .6); ctx.stroke(); }
  for (let ring = 1; ring <= 3; ring++) { ctx.beginPath(); for (let i = 0; i <= 8; i++) { const a = i * TAU / 8, rr = r * ring / 3.2; const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr * .6; if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py); } ctx.stroke(); }
  ctx.globalAlpha = 1;
}

// Menus phase 5 (the Bestiary): the same field art with no backdrop, centred on (cx, cy) at `tile` pixels a tile, so the caller
// can find and crop to the creature itself. Drawing only.
export function drawPackFigure(ctx, kind, tile, cx, cy, now = 0) {
  if (!isPackKind(kind)) return false;
  const def = MONSTER_PACK[kind];
  ctx.save(); paintPackMonster(ctx, { id: `portrait-${kind}`, kind, x: cx / tile - .5, y: cy / tile - .82, scale: def.form?.scale || 1, facingX: 1, pack: null }, tile, now, "down", def, false); ctx.restore();
  return true;
}
// Bestiary portrait: the same field art, framed on a small canvas.
export function drawPackPortrait(ctx, kind, size, now = 0) {
  if (!isPackKind(kind)) return false;
  const def = MONSTER_PACK[kind], tile = size / (1.6 + (def.form.scale || 1) * .9);
  ctx.save(); ctx.clearRect(0, 0, size, size);
  const bg = ctx.createRadialGradient(size / 2, size * .55, size * .05, size / 2, size * .55, size * .7); bg.addColorStop(0, def.palette[2] + "33"); bg.addColorStop(1, "#0b0a0d00"); ctx.fillStyle = bg; ctx.fillRect(0, 0, size, size);
  paintPackMonster(ctx, { id: `portrait-${kind}`, kind, x: size / tile / 2 - .5, y: size / tile * .62 - .82, scale: def.form.scale || 1, facingX: 1, pack: null }, tile, now, "down", def, false);
  ctx.restore(); return true;
}

// The ordinary creatures' Standard View limbs (creature visual pass, Tim 2026-11-15: keep the flat blocky figures of renderer.ts
// actor() - "they fit with the theme of the game" - and give them limbs that swing at you; no whole-body leaning). Each kind's
// arms, claws, jaws, weapon and tail are their own blocks turned about a joint, in the same palette and style. The clocks are
// the ones the Close View rows use (close-view-arcology-models.ts CORE_JOINT_POSE): the wind-up is e.telegraph against its full
// length (the behaviour record's `wind`, else the move's own telegraph), coiling over the first `snapAt` of it and snapping
// through in the rest; the strike is e.strike against ACTION_MOTION.monsterStrikeMs, held for `hold`, then settled back with a
// follow-through; e.flinch flings the limbs back. Rows are J(coil, strike, follow) in radians, clockwise positive, for a figure
// facing right (actor() mirrors them facing left); `idle` is a slow sway of that amplitude (none under Reduced Motion).
const L = (coil, strike, follow = 0, idle = 0) => Object.freeze([coil, strike, follow, idle]);
const rowsOf = (o) => Object.freeze(Object.fromEntries(Object.entries(o).map(([k, v]) => [k, Object.freeze(v)])));
export const CORE_LIMBS = Object.freeze({
  snapAt: .8, hold: .25, follow: .45, idleRate: 1.6, flinch: .45, windupDefault: .8,
  windups: Object.freeze({ longReach: 1, lunge: .8, zigzag: .95, hop: 1.05, slam: 1.25 }), // combat.ts MELEE_PATTERNS telegraphs
  // limbs: lead and off arm (the lead is the one on the side it faces), head, jaw, weapon or staff, tail, fore and hind legs,
  // wings and tentacles
  kinds: Object.freeze({
    // the Lunge: the lead claw rears overhead and rakes down across; the Long Reach: both claws rear up and rake in together
    ashling: rowsOf({ '*': { lead: L(-2.3, .7, .35, .06), off: L(.35, -.3, 0, .06), head: L(-.12, .16, .05) },
      longReach: { lead: L(-2.5, .55, .3, .06), off: L(2.5, -.55, -.3, .06), head: L(0, .1, .05) } }),
    // the halberd turns about its fist: the thrust levels it at the foe, the reap swings it up from low, the chop brings it
    // over the helm and down
    hollowMarshal: rowsOf({ '*': { weapon: L(-.35, 1.57, .12, .04), head: L(-.05, .08) },
      lunge: { weapon: L(2.3, .7, -.25, .04), head: L(.06, -.08) },
      slam: { weapon: L(-1.3, 2.1, .15, .04), head: L(-.1, .12) } }),
    // the head drops to stalk with the jaw agape, then snaps up and shut; the foreleg tucks and rakes out, the hind leg drives
    ashenHound: rowsOf({ '*': { head: L(.3, -.3, .1, .03), jaw: L(.6, 0, .3), fore: L(.5, -.95, .2), hind: L(-.3, .5), tail: L(-.35, .2, 0, .15) },
      lunge: { head: L(.35, -.4, .12, .03), jaw: L(.7, 0, .35), fore: L(.55, -1.1, .25), hind: L(-.4, .6), tail: L(-.4, .25, 0, .15) } }),
    // the legs gather and splay for the hop; the mandibles spread wide and clamp
    glassMite: rowsOf({ '*': { lead: L(-.7, .35, 0, .05), off: L(.7, -.35, 0, .05), jaw: L(.55, -.15, .1), head: L(0, .08) },
      longReach: { lead: L(-.32, .26, 0, .05), off: L(.32, -.26, 0, .05), jaw: L(.7, -.2, .12), head: L(-.08, .14) } }),
    // the Long Reach rears the head to the far side with the fangs agape, then strikes out toward the foe as they shut; the
    // Lunge dips it toward the foe to stalk, then springs it further out
    coilStalker: rowsOf({ '*': { head: L(-.32, .42, -.1, .04), jaw: L(.55, 0, .2) },
      lunge: { head: L(.32, .8, -.15, .04), jaw: L(.6, .05, .2) } }),
    // the Heavy Slam: both knotted arms rise over the head and hammer down; the Long Reach is a one-arm haymaker
    rootBrute: rowsOf({ '*': { lead: L(-2.6, .35, .3, .04), off: L(2.6, -.35, -.3, .04), head: L(-.08, .1) },
      longReach: { lead: L(-1.4, .9, .3, .04), off: L(.3, -.2, 0, .04), head: L(-.06, .1) } }),
    // the bolt: the staff is drawn back, then levelled across at the foe as the bolt leaves
    sparkWarden: rowsOf({ '*': { staff: L(-.45, 1.2, .15, .04), head: L(-.06, .08) } }),
    // the cast: the flame crown leans back to gather and flares forward; the trailing wisp whips the other way
    cinderWisp: rowsOf({ '*': { head: L(-.35, .5, -.15, .12), tail: L(.4, -.5, .15, .12) } }),
    // the cast: both wings rise, then clap down to throw the force (the far wing mirrors the near); the antennae dip in
    veilMoth: rowsOf({ '*': { wing: L(-.55, .6, -.2, .15), head: L(-.1, .12, 0, .05) } }),
    // the bolt: alternate tentacles curl in and flare out round the eye
    voidSentinel: rowsOf({ '*': { tentacle: L(.35, -.6, .25) } }),
    // the Heavy Slam: the great arm is hauled up and brought down, the other braces; the Long Reach swings it out level
    riftColossus: rowsOf({ '*': { lead: L(-1.3, .6, .3, .03), off: L(.5, -.3, 0, .03), head: L(-.05, .08) },
      longReach: { lead: L(-.4, 1.3, .2, .03), off: L(.2, -.2, 0, .03), head: L(-.04, .06) } }),
    // the quiet creatures never attack: the head grazes and bobs, and a blow throws it up (the coil only sets the flinch's way)
    mossGrazer: rowsOf({ '*': { head: L(-.3, 0, 0, .1), fore: L(.3, 0, 0, .03), hind: L(-.2, 0) } }),
    lanternDoe: rowsOf({ '*': { head: L(-.3, 0, 0, .06), fore: L(.3, 0), hind: L(-.2, 0) } }),
    hushling: rowsOf({ '*': { head: L(-.25, .2, 0, .08) } }),
  }),
});
// One scratch record, rewritten by every call (no per-frame allocation). `row` is the creature's limb row ('' for other kinds).
const CORE_LIMB_POSE = { kind: '', row: null, c: 0, s: 0, f: 0, flinch: 0, idle: 0, amp: 1 };
export function coreLimbPose(e, now = 0, reduceMotion = false, out = CORE_LIMB_POSE) {
  const K = CORE_LIMBS, rows = e && Object.hasOwn(K.kinds, e.kind) ? K.kinds[e.kind] : null;
  out.kind = rows ? e.kind : ''; out.row = null; out.c = 0; out.s = 0; out.f = 0; out.flinch = 0; out.idle = 0; out.amp = reduceMotion ? .5 : 1;
  if (!rows) return out;
  const id = typeof e.meleePhase?.id === 'string' ? e.meleePhase.id : '';
  out.row = Object.hasOwn(rows, id) ? rows[id] : rows['*'];
  const telegraph = Number(e.telegraph) || 0, strike = Number(e.strike) || 0;
  if (strike > 0) {
    const v = 1 - Math.min(1, strike * 1000 / ACTION_MOTION.monsterStrikeMs);
    if (v < K.hold) out.s = 1; else { const t = (v - K.hold) / (1 - K.hold); out.s = 1 - t * t * (3 - 2 * t); out.f = reduceMotion || t >= K.follow ? 0 : Math.sin(Math.PI * t / K.follow); }
  } else if (telegraph > 0) {
    const full = Math.max(telegraph, Number(e.bhv?.wind) || 0, Object.hasOwn(K.windups, id) ? K.windups[id] : K.windupDefault), u = 1 - telegraph / full;
    if (u < K.snapAt) { const t = u / K.snapAt; out.c = t * t * (3 - 2 * t); }
    else { const q = 1 - (u - K.snapAt) / (1 - K.snapAt), k = 1 - q * q * q; out.c = 1 - k; out.s = k; }
  }
  out.flinch = Math.max(0, Math.min(1, Number(e.flinch) || 0));
  out.idle = reduceMotion ? 0 : Math.sin(now / 1000 * K.idleRate + (Number(e.x) || 0) * 1.7 + (Number(e.y) || 0) * 2.3);
  return out;
}
// The angle of `limb` for pose `P` (coreLimbPose) facing right, or 0 when it has no row.
export function coreLimbAngle(P, limb) {
  const r = P?.row && Object.hasOwn(P.row, limb) ? P.row[limb] : null;
  if (!r) return 0;
  // a flinch flings each limb back the way it winds up, as far as its wind-up goes (at most `flinch`)
  return P.amp * (r[0] * P.c + r[1] * P.s) + r[2] * P.f + r[3] * P.idle + CORE_LIMBS.flinch * P.flinch * Math.max(-1, Math.min(1, r[0]));
}

// The bizarro-world style (Tim, 2026-11-15): the core bestiary drawn as rounded, shaded side-on bodies instead of the usual
// blocky figures (renderer.ts actor()), kept for rare special realms and pockets where creatures look strange. Nothing on the
// normal Standard View path calls it; the realm that wants it calls drawCoreCreature in place of actor(). It covers the Ashling,
// Hollow Marshal, Ashen Hound, Glass Mite and Coil Stalker in their Close View palettes, with a pose for rest, the wind-up
// (cocked back) and the strike (extended). Like the haunts (cachedHaunt), each kind/pose/facing/size is painted once into a small
// canvas and only stamped each frame (bounded by CORE_SPRITE.max); a walking creature bobs a pixel. Without a DOM canvas (tests)
// the body is painted directly. The Coil Stalker's trailing coils are live ellipses.
// The bizarro world (Tim, 2026-11-15) fills the bestiary out to twelve: the Spark Warden, Veil Moth, Cinder Wisp, Void Sentinel,
// Rift Colossus, Moss Grazer and Lantern Doe join the five, in the same rounded, shaded style and their usual palettes. They are
// drawn only where drawsBizarro says (the Askew, seed-realms.ts, and a bizarro pocket, strange.ts BIZARRO); everywhere else every
// one of them keeps its blocky figure. The cache stays bounded at `max` stamps (oldest out first).
export const CORE_SPRITE = Object.freeze({
  max: 64, box: Object.freeze({ w: 3.7, h: 2.6, foot: 2.3 }),
  kinds: Object.freeze({
    ashling: Object.freeze({ unit: .62, body: "#87503f", dark: "#372927", lit: "#b0705a", claw: "#b78a62", glow: "#f3a55c" }),
    hollowMarshal: Object.freeze({ unit: .44, body: "#78434a", dark: "#3a2a32", lit: "#9c5a62", claw: "#c6a46f", glow: "#c7e6c6" }),
    ashenHound: Object.freeze({ unit: .62, body: "#765244", dark: "#302724", lit: "#94695a", claw: "#c18a63", glow: "#f3a55c" }),
    glassMite: Object.freeze({ unit: .8, body: "#607c79", dark: "#283b3b", lit: "#8fa9a3", claw: "#aab7aa", glow: "#d8f4ee" }),
    coilStalker: Object.freeze({ unit: .72, body: "#47716d", dark: "#263a39", lit: "#6a9a92", claw: "#87c0ad", glow: "#c9ffe8" }),
    sparkWarden: Object.freeze({ unit: .5, body: "#6b6472", dark: "#35313d", lit: "#8f8799", claw: "#c09b58", glow: "#9fe0ff" }),
    veilMoth: Object.freeze({ unit: .62, body: "#786887", dark: "#302c39", lit: "#a596b6", claw: "#b8a7cd", glow: "#f0e4ff" }),
    cinderWisp: Object.freeze({ unit: .62, body: "#a95d3c", dark: "#4b2923", lit: "#d98a55", claw: "#efb15d", glow: "#fff0b0" }),
    voidSentinel: Object.freeze({ unit: .5, body: "#645375", dark: "#282333", lit: "#8d7aa0", claw: "#b896cf", glow: "#f2d8ff" }),
    riftColossus: Object.freeze({ unit: .46, body: "#713841", dark: "#2b2022", lit: "#99545e", claw: "#c18352", glow: "#ffb070" }),
    mossGrazer: Object.freeze({ unit: .62, body: "#667052", dark: "#303629", lit: "#8a9670", claw: "#a3b978", glow: "#e2f0b0" }),
    lanternDoe: Object.freeze({ unit: .58, body: "#8b7654", dark: "#39332a", lit: "#b09a74", claw: "#c9b48a", glow: "#e8c66d" }),
  }),
});
const coreSprites = new Map();
export const coreSpriteCount = () => coreSprites.size;
export const isCoreSpriteKind = (kind) => Object.hasOwn(CORE_SPRITE.kinds, kind);
function corePath(g, pts, fill, stroke = null, lw = .03) {
  g.beginPath(); g.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]); g.closePath();
  g.fillStyle = fill; g.fill(); if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw; g.stroke(); }
}
function coreLimb(g, pts, color, width) {
  g.strokeStyle = color; g.lineWidth = width; g.lineCap = "round"; g.lineJoin = "round";
  g.beginPath(); g.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]); g.stroke();
}
function coreBlob(g, x, y, rx, ry, rot, c, lit = null) {
  g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, TAU);
  if (lit && typeof g.createRadialGradient === "function") { const gr = g.createRadialGradient(x + rx * .35, y - ry * .45, rx * .1, x, y, Math.max(rx, ry)); gr.addColorStop(0, lit); gr.addColorStop(1, c); g.fillStyle = gr; } else g.fillStyle = c;
  g.fill();
}
// Body units: feet at y 0, up is negative, the creature faces +x. `w` is the wind-up (0 or 1), `a` the strike.
const CORE_BODIES = {
  ashling(g, P, w, a) {
    coreLimb(g, [-.08, -.42, -.12, -.2, -.08, 0], P.dark, .1); coreLimb(g, [.06, -.42, .1, -.2, .06 + .08 * a, 0], P.dark, .1);
    g.save(); g.rotate(.25 * a - .12 * w);
    // the far arm, the trunk and its ember crack, the head and crown, then the near arm and its claws
    const far = w ? [-.02, -.82, -.2, -1.08, -.16, -1.3] : a ? [.02, -.82, .3, -.78, .55, -.86] : [0, -.82, .1, -.6, .2, -.45];
    coreLimb(g, far, P.dark, .09);
    coreBlob(g, 0, -.66, .25, .29, 0, P.body, P.lit);
    g.strokeStyle = P.glow; g.lineWidth = .025; g.beginPath(); g.moveTo(.2, -.86); g.lineTo(.16, -.72); g.lineTo(.21, -.62); g.lineTo(.17, -.5); g.stroke();
    coreBlob(g, .14, -1.0, .17, .15, 0, P.dark);
    corePath(g, [.03, -1.1, -.04, -1.32, .1, -1.12], P.body); corePath(g, [.13, -1.12, .14, -1.34, .22, -1.12], P.body);
    corePath(g, [.2, -1.03, .31, -1.06, .27, -.99], P.glow);
    const near = w ? [.08, -.84, -.1, -1.06, -.02, -1.28] : a ? [.08, -.84, .36, -.82, .62, -.88] : [.1, -.84, .2, -.62, .3, -.46];
    coreLimb(g, near, P.body, .1);
    const hx = near[4], hy = near[5], dir = w ? -Math.PI / 2 : a ? 0 : Math.PI / 3;
    for (const d of [-.45, 0, .45]) { const r = dir + d; coreLimb(g, [hx, hy, hx + Math.cos(r) * .13, hy + Math.sin(r) * .13], P.claw, .035); }
    g.restore();
  },
  hollowMarshal(g, P, w, a) {
    coreLimb(g, [-.1, -.8, -.14, -.42, -.08, 0], P.dark, .12); coreLimb(g, [.08, -.8, .16, -.42, .1 + .14 * a, 0], P.body, .13);
    g.save(); g.rotate(.16 * a - .08 * w);
    corePath(g, [-.18, -1.55, -.5 - .15 * a - .1 * w, -.4, -.12, -.5], P.dark); // the cape
    corePath(g, [-.24, -1.55, .26, -1.55, .2, -.78, -.18, -.78], P.body, P.dark, .03);
    corePath(g, [-.2, -.82, .22, -.82, .24, -.64, -.22, -.64], P.dark);
    corePath(g, [.08, -1.42, .2, -1.42, .14, -1.22], P.claw);
    coreBlob(g, .04, -1.74, .2, .19, 0, P.dark);
    corePath(g, [.12, -1.77, .26, -1.77, .26, -1.72, .12, -1.72], P.claw);
    corePath(g, [-.06, -1.86, -.1, -2.08, .04, -1.9], P.claw); corePath(g, [.06, -1.88, .1, -2.1, .16, -1.88], P.claw);
    // the halberd: upright at rest, cocked back over the helm in the wind-up, levelled in the strike
    const hx = .28, hy = -1.0, ang = w ? -2.35 : a ? -.12 : -1.25, ca = Math.cos(ang), sa = Math.sin(ang), L = 1.15;
    coreLimb(g, [hx - ca * .3, hy - sa * .3, hx + ca * L, hy + sa * L], "#2a1d22", .045);
    const tx = hx + ca * L, ty = hy + sa * L, nx = -sa, ny = ca;
    corePath(g, [tx - ca * .14 + nx * .07, ty - sa * .14 + ny * .07, tx + ca * .3, ty + sa * .3, tx - ca * .14 - nx * .07, ty - sa * .14 - ny * .07], P.claw);
    corePath(g, [tx - ca * .2, ty - sa * .2, tx - ca * .2 - nx * .2, ty - sa * .2 - ny * .2, tx - ca * .02 - nx * .17, ty - sa * .02 - ny * .17, tx, ty], P.claw);
    coreLimb(g, [.14, -1.45, .22, -1.2, hx, hy], P.body, .11);
    g.restore();
  },
  ashenHound(g, P, w, a) {
    const c = .12 * w, r = .2 * a;
    coreLimb(g, [-.4, -.5 + c, -.36 - .1 * a, -.28, -.46 - .12 * a, -.12, -.42 - .14 * a, 0], P.dark, .08);
    coreLimb(g, [.3, -.5 + c, .3 + r, -.26, .32 + 1.5 * r, -.02 - .2 * a], P.dark, .075);
    coreLimb(g, [-.55, -.62 + c, -.82, -.74 + c, -.92, -.78 + c], P.body, .07);
    coreBlob(g, -.12, -.6 + c, .48, .19, .04 * a, P.dark, P.body);
    coreBlob(g, .26, -.62 + c, .2, .22, 0, P.body, P.lit);
    corePath(g, [-.1, -.76 + c, .14, -.92 + c, .3, -.8 + c], P.dark); // hackles
    const hx = .5 + .1 * a, hy = -.72 + c * 1.4 - .08 * a;
    coreBlob(g, hx, hy, .17, .13, 0, P.body, P.lit);
    corePath(g, [hx + .08, hy - .07, hx + .32, hy - .02, hx + .32, hy + .05, hx + .1, hy + .07], P.body);
    corePath(g, [hx + .08, hy + .05, hx + .3, hy + .08 + .1 * w, hx + .08, hy + .12], P.dark); // the jaw, agape in the wind-up
    corePath(g, [hx - .1, hy - .08, hx - .05, hy - .3, hx + .04, hy - .1], P.body);
    corePath(g, [hx + .07, hy - .05, hx + .14, hy - .06, hx + .1, hy - .02], P.glow);
    coreLimb(g, [.3, -.5 + c, .42 + 1.6 * r, -.24 + .05 * w, .5 + 2 * r, -.02 - .24 * a], P.body, .075);
    coreLimb(g, [-.3, -.5 + c, -.24, -.3, -.34, -.14, -.3, 0], P.body, .085);
  },
  glassMite(g, P, w, a) {
    const lift = .14 * a - .06 * w;
    for (const [x, r, c] of [[.18, .5, P.dark], [-.02, .3, P.dark], [-.22, -.2, P.dark], [.2, .55, P.body], [0, .25, P.body], [-.2, -.25, P.body]]) {
      const kx = x + Math.sin(r) * .1, ky = -.36 - lift - .18 - .1 * a;
      coreLimb(g, [x, -.34 - lift, kx, ky, kx + Math.sin(r) * .22, a ? -.1 : 0], c, .045);
    }
    g.save(); g.translate(0, -lift);
    corePath(g, [-.38, -.32, -.26, -.5, .02, -.56, .26, -.48, .34, -.34, .18, -.24, -.24, -.22], P.body, P.dark, .025);
    corePath(g, [-.26, -.5, .02, -.56, -.04, -.42], P.lit); corePath(g, [.02, -.56, .26, -.48, .06, -.42], P.claw);
    corePath(g, [-.14, -.52, -.08, -.8, 0, -.54], P.claw); // the crystal spur
    const o = w ? .16 : a ? -.04 : .06;
    coreBlob(g, .36, -.36, .1, .09, 0, P.dark);
    corePath(g, [.42, -.4, .62 + .06 * a, -.42 - o, .46, -.36], P.claw); corePath(g, [.42, -.33, .62 + .06 * a, -.3 + o, .46, -.36], P.claw);
    corePath(g, [.37, -.41, .43, -.41, .4, -.37], P.glow);
    g.restore();
  },
  coilStalker(g, P, w, a) {
    // the reared neck, the hood and the head; the coils behind it are drawn live
    const bx = -.1, by = -.15, tx = .12 + .3 * a - .14 * w, ty = -1.0 + .3 * a + .06 * w, cx = bx + .1 - .1 * w, cy = -.7;
    g.beginPath(); g.moveTo(bx - .2, by); g.quadraticCurveTo(cx - .16, cy, tx - .1, ty + .06); g.lineTo(tx + .08, ty + .12); g.quadraticCurveTo(cx + .14, cy + .1, bx + .22, by); g.closePath();
    g.fillStyle = P.dark; g.fill();
    g.strokeStyle = P.claw; g.lineWidth = .04; g.beginPath(); g.moveTo(bx + .2, by - .06); g.quadraticCurveTo(cx + .12, cy + .08, tx + .06, ty + .12); g.stroke();
    corePath(g, [tx - .14, ty + .24, tx - .24, ty - .04, tx - .06, ty - .2, tx + .02, ty + .08], P.body, P.dark, .02); // the hood
    g.save(); g.translate(tx, ty); g.rotate(w ? -.35 : a ? .3 : 0);
    coreBlob(g, .12, 0, .22, .1, 0, P.body, P.lit);
    corePath(g, [.04, .05, .32, .06 + .1 * w, .06, .12], P.claw); // the jaw, agape in the wind-up
    corePath(g, [.16, -.06, .25, -.05, .2, -.02], P.glow);
    g.restore();
  },
  sparkWarden(g, P, w, a) { // a hooded conductor in a rounded robe; the coil-topped staff is drawn back, then levelled at the foe
    coreLimb(g, [-.08, -.5, -.11, -.24, -.09, 0], P.dark, .1); coreLimb(g, [.07, -.5, .11 + .04 * a, -.24, .1 + .06 * a, 0], P.dark, .1);
    const ang = w ? -2.1 : a ? -.3 : -1.35, ca = Math.cos(ang), sa = Math.sin(ang), hx = .24, hy = -.86, L = 1.0;
    coreLimb(g, [hx - ca * .35, hy - sa * .35, hx + ca * L, hy + sa * L], "#2a2530", .05); // the staff, behind the robe's near side
    coreBlob(g, 0, -.74, .26, .38, .04 * a, P.body, P.lit);
    corePath(g, [-.26, -.56, .26, -.56, .22, -.36, -.22, -.36], P.dark);
    corePath(g, [-.05, -1.02, .05, -1.02, .02, -.5], P.claw); // a brass seam down the front
    coreBlob(g, .05, -1.2, .16, .16, 0, P.dark);
    corePath(g, [-.15, -1.1, .05, -1.42, .23, -1.1], P.body, P.dark, .02); // the hood
    corePath(g, [.12, -1.22, .2, -1.22, .17, -1.17], P.glow);
    const tx = hx + ca * L, ty = hy + sa * L; coreBlob(g, tx, ty, .11, .11, 0, P.claw); coreBlob(g, tx, ty, .05 + .04 * (w + a), .05 + .04 * (w + a), 0, P.glow);
    g.strokeStyle = P.glow; g.lineWidth = .025; g.beginPath(); g.ellipse(tx, ty, .17, .07, ang, 0, TAU); g.stroke(); // the coil
    coreLimb(g, [.08, -.98, .18, -.92, hx, hy], P.body, .09);
  },
  veilMoth(g, P, w, a) { // a soft-bodied moth hanging in the air; both wings rise to gather, then clap down to throw
    const cy = -.95, up = w ? -1 : a ? 1 : 0;
    for (const [far, c] of [[1, P.dark], [0, P.body]]) { const rot = (far ? -.5 : -.2) - .55 * up, x = far ? -.12 : -.02;
      coreBlob(g, x - .26, cy - .2 + .12 * up, .4, .2, rot, c, far ? null : P.lit); coreBlob(g, x - .18, cy + .1, .24, .12, .4 - .2 * up, c); }
    g.strokeStyle = P.claw; g.lineWidth = .02; g.beginPath(); g.ellipse(-.2, cy - .18 + .12 * up, .2, .08, -.2 - .55 * up, 0, TAU); g.stroke(); // an eye on the wing
    coreBlob(g, .05, cy, .14, .26, .25, P.body, P.lit);
    coreBlob(g, .2, cy - .26, .1, .1, 0, P.dark);
    coreLimb(g, [.22, -1.29, .32, -1.48, .4, -1.5], P.claw, .02); coreLimb(g, [.18, -1.3, .22, -1.5, .3, -1.56], P.claw, .02); // the antennae
    corePath(g, [.25, -1.24, .3, -1.24, .28, -1.2], P.glow);
    for (const x of [-.02, .08]) coreLimb(g, [x, cy + .22, x + .02, cy + .38, x + .06, cy + .44], P.dark, .025);
  },
  cinderWisp(g, P, w, a) { // a rounded ember with a face, flame for a crown and a wisp for a tail; it leans back to gather and flares
    const cy = -.82, lean = .2 * a - .15 * w;
    g.save(); g.translate(0, cy); g.rotate(lean);
    corePath(g, [-.18, .05, -.5, .3 + .1 * w, -.62, .18, -.34, .02], P.dark); // the trailing wisp
    coreBlob(g, 0, 0, .28, .3, 0, P.body, P.lit);
    corePath(g, [-.2, -.16, -.12, -.52 - .12 * w, -.02, -.24, .06, -.6 - .14 * a, .14, -.24, .2, -.46, .22, -.12], P.claw); // the flame crown
    coreBlob(g, .04, .04, .14, .14, 0, P.glow);
    corePath(g, [.08, -.06, .16, -.06, .12, -.01], P.dark); corePath(g, [.18, -.05, .23, -.05, .21, -.01], P.dark);
    g.restore();
  },
  voidSentinel(g, P, w, a) { // a hovering orb with one great eye; its tentacles curl in, then flare out round it
    const cy = -1.2, flare = .25 * a - .2 * w;
    for (let i = 0; i < 5; i++) { const x = -.24 + i * .12, k = (i % 2 ? 1 : -1) * (.12 + flare); coreLimb(g, [x, cy + .2, x + k, cy + .55, x - k * .6, cy + .85, x + k * .4, cy + 1.05], i % 2 ? P.dark : P.body, .05); }
    coreBlob(g, 0, cy, .36, .32, 0, P.body, P.lit);
    corePath(g, [-.34, cy + .04, .34, cy + .04, .26, cy + .18, -.26, cy + .18], P.dark);
    coreBlob(g, .1, cy - .04, .16, .14, 0, "#f6f0ff"); coreBlob(g, .15, cy - .04, .07 + .03 * w, .09, 0, P.dark); coreBlob(g, .17, cy - .07, .025, .025, 0, P.glow);
    for (const x of [-.2, 0, .2]) corePath(g, [x - .05, cy - .28, x, cy - .44, x + .05, cy - .28], P.claw);
  },
  riftColossus(g, P, w, a) { // a hunched mass with a small head sunk between its shoulders and one great arm hauled up and brought down
    coreLimb(g, [-.3, -.7, -.36, -.35, -.3, 0], P.dark, .2); coreLimb(g, [.22, -.7, .3, -.35, .28 + .08 * a, 0], P.dark, .2);
    coreLimb(g, [-.3, -1.5, -.6, -1.1, -.5, -.72], P.dark, .18); // the far arm, braced
    coreBlob(g, -.04, -1.2, .52, .56, .1 * a - .08 * w, P.body, P.lit);
    corePath(g, [-.4, -1.0, -.1, -.86, .3, -1.0, .1, -.78, -.3, -.8], P.dark); // a seam of the rift across its middle
    corePath(g, [-.32, -1.02, .24, -1.0, .1, -.92], P.glow);
    coreBlob(g, .26, -1.66, .2, .18, 0, P.dark); corePath(g, [.32, -1.7, .44, -1.7, .4, -1.64], P.glow);
    for (const x of [-.36, -.14, .08]) corePath(g, [x, -1.62, x + .08, -1.94, x + .16, -1.62], P.claw); // ridges along the shoulders
    const arm = w ? [.3, -1.5, .42, -2.0, .2, -2.15] : a ? [.3, -1.5, .7, -1.1, .9, -.5] : [.3, -1.5, .56, -1.1, .58, -.66];
    coreLimb(g, arm, P.body, .22); coreBlob(g, arm[4], arm[5], .2, .18, 0, P.dark, P.body); // the great fist
  },
  mossGrazer(g, P, w, a) { // a round, low browser with moss on its back and its head down to graze; a blow throws the head up
    const nod = .1 * w - .12 * a;
    for (const [x, c] of [[-.32, P.dark], [.26, P.dark], [-.22, P.body], [.36, P.body]]) coreLimb(g, [x, -.4, x + .02, -.18, x, 0], c, .09);
    coreBlob(g, 0, -.52, .5, .28, 0, P.body, P.lit);
    for (const [x, r] of [[-.28, .1], [-.08, .13], [.14, .11]]) coreBlob(g, x, -.76, r, r * .7, 0, P.claw);
    coreLimb(g, [.38, -.58, .52, -.5 + nod, .6, -.36 + nod], P.body, .14);
    coreBlob(g, .66, -.32 + nod, .15, .12, .3, P.body, P.lit); corePath(g, [.7, -.38 + nod, .76, -.38 + nod, .73, -.34 + nod], P.dark);
    corePath(g, [.52, -.44 + nod, .58, -.62 + nod, .62, -.44 + nod], P.dark); // an ear
  },
  lanternDoe(g, P, w, a) { // a slim, rounded doe; a small light hangs from the fork of its antlers
    for (const [x, c, k] of [[-.28, P.dark, 0], [.22, P.dark, 0], [-.2, P.body, 1], [.3, P.body, 1]]) coreLimb(g, [x, -.6, x + .04 * k, -.3, x, 0], c, .06);
    coreBlob(g, 0, -.7, .42, .22, 0, P.body, P.lit);
    coreBlob(g, -.36, -.76, .07, .1, 0, P.claw); // the tail
    const lift = .08 * a - .06 * w; coreLimb(g, [.3, -.78, .4, -1.0 + lift, .44, -1.12 + lift], P.body, .11);
    const hx = .5, hy = -1.16 + lift; coreBlob(g, hx, hy, .13, .1, .3, P.body, P.lit); corePath(g, [hx + .08, hy - .02, hx + .13, hy - .02, hx + .1, hy + .02], P.dark);
    coreLimb(g, [hx - .04, hy - .08, hx - .1, hy - .3, hx - .02, hy - .42], P.claw, .025); coreLimb(g, [hx - .1, hy - .3, hx - .22, hy - .38], P.claw, .02);
    coreLimb(g, [hx - .02, hy - .42, hx - .02, hy - .32], P.claw, .015); coreBlob(g, hx - .02, hy - .28, .06, .07, 0, P.glow); // the lantern
  },
};
// The bizarro world (Tim, 2026-11-15): is `e`, in `map` (the Game's `area`), drawn in the rounded style? Only a kind the style
// covers, and only in the Askew (an Abyssal Seed's realm) or an overworld section that is a bizarro pocket. Pure.
export function drawsBizarro(map, area, e) {
  if (!e || !isCoreSpriteKind(e.kind)) return false;
  return area === "dungeon" ? map?.seedRealm?.realm === "abyss" : area === "overworld" && !!map?.bizarro;
}
// The renderer's way in to the rounded bodies (it never draws them otherwise): drawn and true, or false (draw the usual figure).
export function drawBizarroCreature(ctx, e, x, y, s, facing, state, frame = 0) { return drawCoreCreature(ctx, e, x, y, s, facing, state, frame); }
// Draws `e` at tile (x, y) and returns true, or returns false for a kind it does not draw (the caller falls back to actor()).
export function drawCoreCreature(ctx, e, x, y, s, facing, state, frame = 0) {
  const P = CORE_SPRITE.kinds[e?.kind], body = CORE_BODIES[e?.kind];
  if (!P || !body) return false;
  const sc = Math.max(.6, Number(e.scale) || (e.boss ? 1.45 : 1)), k = x * s + s / 2, base = y * s + s * .82, flip = facing === "left" ? -1 : 1;
  const pose = state === "telegraph" || state === "windup" ? "windup" : state === "attack" ? "attack" : "idle";
  if (e.segments > 1) { // the trailing coils, as the old figure drew them
    const f = facing === "left" ? -1 : facing === "right" ? 1 : 0, fy = facing === "up" ? -1 : facing === "down" || !f ? 1 : 0;
    for (let i = e.segments - 1; i >= 1; i--) {
      const wave = Math.sin((frame + i) * .9) * .1, cx = k - f * s * e.segmentSpacing * i - fy * s * wave, cy = base - fy * s * e.segmentSpacing * i + f * s * wave - s * .2 * sc;
      ctx.fillStyle = i % 2 ? P.dark : P.body; ctx.strokeStyle = P.claw; ctx.lineWidth = Math.max(1, s * .035);
      ctx.beginPath(); ctx.ellipse(cx, cy, s * .25 * sc, s * .17 * sc, Math.atan2(fy, f), 0, TAU); ctx.fill(); ctx.stroke();
    }
  }
  ctx.fillStyle = "#050504aa"; ctx.beginPath(); ctx.ellipse(k, base, s * .3 * sc, s * .1, 0, 0, TAU); ctx.fill();
  const u = Math.max(4, Math.round(s * sc * P.unit)), B = CORE_SPRITE.box, bob = Math.floor(frame) % 2;
  const paint = (g, ox, oy) => { g.save(); g.translate(ox, oy); g.scale(u * flip, u); body(g, P, pose === "windup" ? 1 : 0, pose === "attack" ? 1 : 0); g.restore(); };
  if (typeof document === "undefined" || typeof document.createElement !== "function") { paint(ctx, k, base - bob); return true; }
  const key = `${e.kind}:${pose}:${flip}:${u}`;
  let sprite = coreSprites.get(key);
  if (!sprite) {
    sprite = document.createElement("canvas"); sprite.width = Math.ceil(u * B.w); sprite.height = Math.ceil(u * B.h);
    const g = sprite.getContext("2d"); if (!g) { paint(ctx, k, base - bob); return true; }
    paint(g, sprite.width / 2, u * B.foot);
    coreSprites.set(key, sprite); if (coreSprites.size > CORE_SPRITE.max) coreSprites.delete(coreSprites.keys().next().value);
  }
  ctx.drawImage(sprite, k - sprite.width / 2, base - u * B.foot - bob);
  return true;
}
