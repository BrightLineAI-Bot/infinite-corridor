// The Wallwright in Standard View (2026-12-28; design catalogue M2; reworked the same day from Tim's wave-2 notes: "its back is a workers'
// quarters, a walking work site" and "the walls aren't convincing"). Seen from above and a little in front, as every creature here, side-on
// to its heading (flipped as it faces left or right): a hunched mason-beetle about three tiles long. A domed carapace of dark slate with a
// seam down its back and dried mortar spattered on it; a blunt head with short mandibles and a lamp burning where an eye should be; six
// stubby legs walking a tripod gait; a broad trowel on its foreleg; wing cases that lift on a Wing Pass, amber wings whirring under them.
// On its back, its quarters: a deck of timber on posts, a plank cabin with a slate roof, a lit window and a smoking chimney, a scaffold at
// the rear with a worker on its plank, a crane jib over the front with a block on its hook, and a pallet of dressed stone that empties as
// it builds. In Load-Bearing the roof is stove in, the window dark and the scaffold snapped. It lifts a block over its head to throw it;
// in Boulder Charge it hugs a boulder of its own blocks; dazed, stone chips circle its head.
// Its stonework (drawWallGround, under everything that stands): every structure in one dressed limestone, the same as the pallet on its
// back: coping on top, coursed ashlar on the faces in a running bond that carries on from block to block, no seams inside a wall, a lit
// edge and a contact shadow; charge blocks banded red and black with iron straps; a False Floor's joints packed dark with powder; thrown
// rubble rough. A Cave-In's walls lean in as they warn. Its marks (DANGER pink while marked), its wet mortar, the sentries' bolts and the
// gunners' shots, stones and charges in the air, every charge's blast ring, dust, cracks and blasts.
// Its workers (drawMite): a worker beetle in a hard hat with a chisel jaw, a soldier ant with a musket (its aim drawn on the ground as it
// sights), a swarm of mason flies; each greys and crumbles as its minute ends.
// Cheap: the carapace, the head, the quarters, a stone, the boulder, the workers' bodies and every masonry block are painted once each
// into small canvases (the haunts' way, monster-render.ts cachedHaunt; bounded at WALL_FORM.sprites and WALL_FORM.masonry) and stamped;
// the legs, wings, trowel, window and smoke are a few strokes a frame. No gradient a frame, nothing allocated a frame. Reduced motion: no
// bob, no flicker, the legs hold, the smoke stands.
// Reads only the pose contract (wallwright.ts); pure drawing.
import { WALL, WALL_KIND, WORKS_KIND, MITE_KIND, wallHeading, workOwner, workOf } from "./wallwright.js?v=r1563-88c45a92c294";

const TAU = Math.PI * 2;
export const WALL_ART = Object.freeze({ shell: "#4a3d31", shellLight: "#6d5b48", shellDark: "#271f18", seam: "#1c1611", mortar: "#d8d0bd", mortarWet: "#9a917f", outline: "#140f0b",
  head: "#3a2f25", mandible: "#1e1812", leg: "#2e251c", legFar: "#1f1913", lamp: "#ffd36a", lampCore: "#fff4c8", lampRim: "#a8641c", trowel: "#b9bec4", trowelEdge: "#e8ecef",
  trowelDark: "#5d6268", haft: "#6b4a2c", timber: "#8a6238", timberLight: "#a97c4a", timberDark: "#4a321c", iron: "#3c3f44", roof: "#3d4450", roofLight: "#5b6472",
  window: "#ffc861", windowDark: "#2a2118", smoke: "rgba(190,184,172,", wing: "rgba(240,196,110,.72)", wingEdge: "rgba(255,236,190,.9)", wingVein: "rgba(110,64,24,.85)", wingBlur: "rgba(255,226,160,.22)",
  // one dressed limestone for every stone it lays and carries (the walls and its pallet read as one work)
  stone: "#8a8376", stoneLight: "#a39b8c", stoneDark: "#6c665b", stoneSide: "#5a554b", cap: "#958e80", capLight: "#a8a092", capDark: "#7e776b", joint: "#c4baa5", capJoint: "#4f493f", stoneEdge: "#262119",
  plank: "#7a5532", plankDark: "#553820", slate: "#4a515c", slateLight: "#646d7a",
  band: "#a8281c", bandDark: "#1d1714", fuse: "#ffb347", powder: "#3b3026", rubble: "#8f897c",
  shadow: "rgba(0,0,0,.28)", dust: "rgba(200,186,160,", spark: "rgba(255,214,120,", blast: "rgba(255,150,60,", slit: "#0e0c0a", bolt: "#e8dcc0", boltHead: "#ffe08a",
  // its workers
  beetle: "#5a4430", beetleLight: "#7d6146", ant: "#7a2a1e", antLight: "#a8483a", hat: "#f2c230", hatDark: "#b8861a", musket: "#4a321c", barrel: "#55595e", fly: "#2a2620", flyWing: "rgba(220,230,240,.55)" });
export const WALL_DANGER = Object.freeze({ fill: "rgba(255,80,190,.16)", fillStrong: "rgba(255,80,190,.32)", edge: "rgba(255,130,210,.75)", aim: "rgba(255,90,90,.55)" });
// sizes in tiles (facing right, the origin under the middle of its body): the carapace, the head and lamp, the legs' roots and reach, the
// trowel's shoulder and reach, the quarters on its back (deck, cabin, roof, window, chimney, scaffold, jib, pallet), the wings, the boulder,
// the lift a level, the sprite caches' bounds
export const WALL_FORM = Object.freeze({ shellX: -.1, shellY: -.62, shellRx: 1.05, shellRy: .58, headX: .98, headY: -.5, headR: .36, lampX: 1.22, lampY: -.58, lampR: .1, glow: .34,
  legRoots: Object.freeze([.6, 0, -.6]), legReach: .62, legFarY: -.36, legKnee: .3, stride: .22, step: 2.6, lift: .1,
  shoulderX: .78, shoulderY: -.38, armLen: .62, raise: .75, bladeLen: .42, bladeW: .2,
  // the quarters (its own box: `qx`,`qy` its top-left over the shell, `qw` by `qh`; the parts inside it in fractions of the box)
  qx: -1.15, qy: -2.3, qw: 1.95, qh: 1.45,
  pallet: Object.freeze({ x: .5, y: .62, w: .3, rows: Object.freeze([3, 2, 2]) }), stoneW: .21, stoneH: .12,
  wingLen: 1.75, wingW: .55, caseLift: .35,
  boulderR: .5, boulderX: 1.55, boulderY: -.55, levelLift: .17, bob: .03, sprites: 28, masonry: 48, dazeChips: 3, carryY: -1.55 });
const sprites = new Map(), masons = new Map();
export const wallSpriteCount = () => sprites.size + masons.size;
const canMake = () => typeof document !== "undefined" && typeof document.createElement === "function";
function cached(cache, bound, key, w, h, paint) {
  if (!canMake()) return null; let c = cache.get(key);
  if (!c) { c = document.createElement("canvas"); c.width = Math.max(1, w); c.height = Math.max(1, h); const g = c.getContext("2d"); if (!g) return null; paint(g); cache.set(key, c); if (cache.size > bound) cache.delete(cache.keys().next().value); }
  return c;
}
const sprite = (key, w, h, paint) => cached(sprites, WALL_FORM.sprites, key, w, h, paint);
const hash = (a, b, k = 0) => { let h = (a * 374761393 + b * 668265263 + k * 2147483647) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

// the carapace: a dome of slate, its seam and plates, spatters of dried mortar; painted with its centre at (cx, cy), `u` pixels a tile
function paintShell(g, cx, cy, u, cracked) {
  const A = WALL_ART, F = WALL_FORM, rx = F.shellRx * u, ry = F.shellRy * u, line = Math.max(1, u * .04);
  g.beginPath(); g.ellipse(cx, cy, rx, ry, 0, 0, TAU); g.fillStyle = A.shell; g.fill(); g.lineWidth = line * 1.4; g.strokeStyle = A.outline; g.stroke();
  g.beginPath(); g.ellipse(cx, cy + ry * .35, rx * .92, ry * .55, 0, .1, Math.PI - .1); g.fillStyle = A.shellDark; g.fill(); // its belly's shade
  g.beginPath(); g.ellipse(cx - rx * .08, cy - ry * .28, rx * .78, ry * .5, 0, Math.PI * 1.05, Math.PI * 1.95); g.strokeStyle = A.shellLight; g.lineWidth = Math.max(1, u * .07); g.stroke(); // the dome's light
  g.beginPath(); g.moveTo(cx - rx * .95, cy + ry * .05); g.quadraticCurveTo(cx, cy - ry * .2, cx + rx * .9, cy + ry * .02); g.strokeStyle = A.seam; g.lineWidth = line * 1.2; g.stroke(); // the seam of its wing cases
  for (const k of [-.45, .1, .55]) { g.beginPath(); g.ellipse(cx + rx * k, cy + ry * .2, rx * .2, ry * .55, 0, Math.PI * 1.15, Math.PI * 1.85); g.strokeStyle = A.shellDark; g.lineWidth = line; g.stroke(); } // plates
  const dabs = [[-.6, -.2, .05], [-.2, .35, .04], [.3, -.3, .045], [.62, .25, .035]];
  for (const [x, y, r] of dabs) { g.beginPath(); g.ellipse(cx + rx * x, cy + ry * y, u * r * 1.4, u * r * .5, .2, 0, TAU); g.fillStyle = A.mortarWet; g.fill(); } // smears of old mortar
  if (cracked) { g.strokeStyle = A.outline; g.lineWidth = line; g.beginPath(); g.moveTo(cx - rx * .3, cy - ry * .8); g.lineTo(cx - rx * .18, cy - ry * .3); g.lineTo(cx - rx * .3, cy + ry * .1); g.moveTo(cx + rx * .35, cy - ry * .7); g.lineTo(cx + rx * .45, cy - ry * .2); g.stroke(); }
}
// the head: blunt and plated, short mandibles, the lamp's socket (the lamp itself is drawn over it, lit)
function paintHead(g, cx, cy, u) {
  const A = WALL_ART, F = WALL_FORM, r = F.headR * u, line = Math.max(1, u * .04);
  g.beginPath(); g.moveTo(cx + r * .7, cy + r * .35); g.lineTo(cx + r * 1.25, cy + r * .55); g.lineTo(cx + r * .8, cy + r * .75); g.closePath();
  g.moveTo(cx + r * .55, cy + r * .6); g.lineTo(cx + r * 1.05, cy + r * .95); g.lineTo(cx + r * .45, cy + r * .85); g.closePath(); g.fillStyle = A.mandible; g.fill(); g.strokeStyle = A.outline; g.lineWidth = line; g.stroke();
  g.beginPath(); g.ellipse(cx, cy, r * 1.05, r * .85, -.15, 0, TAU); g.fillStyle = A.head; g.fill(); g.lineWidth = line * 1.3; g.strokeStyle = A.outline; g.stroke();
  g.beginPath(); g.ellipse(cx - r * .15, cy - r * .35, r * .6, r * .28, -.2, Math.PI, TAU); g.strokeStyle = A.shellLight; g.lineWidth = Math.max(1, u * .05); g.stroke();
  g.beginPath(); g.arc(cx + (F.lampX - F.headX) * u, cy + (F.lampY - F.headY) * u, F.lampR * u * 1.35, 0, TAU); g.fillStyle = A.lampRim; g.fill(); g.strokeStyle = A.outline; g.lineWidth = line; g.stroke();
}
// a dressed stone (the pallet's): limestone, a lit top, a shaded foot, a mortar-pale edge
function paintStone(g, w, h) {
  const A = WALL_ART; g.fillStyle = A.stone; g.fillRect(1, 1, w - 2, h - 2); g.fillStyle = A.stoneLight; g.fillRect(1, 1, w - 2, Math.max(1, (h - 2) * .35));
  g.fillStyle = A.stoneDark; g.fillRect(1, h - 1 - Math.max(1, (h - 2) * .25), w - 2, Math.max(1, (h - 2) * .25)); g.strokeStyle = A.stoneEdge; g.lineWidth = 1; g.strokeRect(1, 1, w - 2, h - 2);
}
// its quarters (the box qw × qh tiles, `u` px a tile): the deck on its posts, the scaffold at the rear (left), the cabin with its plank walls
// and slate roof (stove in when `cracked`), its window's frame (the light is drawn live), the chimney, the jib over the front (right)
function paintQuarters(g, u, cracked) {
  const A = WALL_ART, F = WALL_FORM, W = F.qw * u, H = F.qh * u, line = Math.max(1, u * .035), X = (k) => k * W, Y = (k) => k * H;
  g.lineCap = "round"; g.lineJoin = "round";
  // the scaffold at the rear: two poles, a brace, a plank (snapped in Load-Bearing)
  g.strokeStyle = A.timberDark; g.lineWidth = Math.max(1.5, u * .05);
  g.beginPath(); g.moveTo(X(.04), Y(.9)); g.lineTo(X(.06), Y(cracked ? .42 : .14)); g.moveTo(X(.2), Y(.9)); g.lineTo(X(.2), Y(.14)); g.stroke();
  g.lineWidth = Math.max(1, u * .03); g.beginPath(); g.moveTo(X(.05), Y(.78)); g.lineTo(X(.2), Y(.46)); g.moveTo(X(.05), Y(.46)); g.lineTo(X(.2), Y(.78)); g.stroke();
  g.fillStyle = A.timber; if (cracked) { g.save(); g.translate(X(.12), Y(.36)); g.rotate(.5); g.fillRect(-X(.1), -Y(.02), X(.2), Y(.045)); g.restore(); } else g.fillRect(X(.01), Y(.33), X(.24), Y(.045));
  // the deck: a timber platform across the shell on short posts
  g.fillStyle = A.timberDark; for (const k of [.1, .36, .62, .88]) g.fillRect(X(k) - u * .03, Y(.86), u * .06, Y(.12));
  g.fillStyle = A.timber; g.fillRect(X(.02), Y(.8), X(.96), Y(.08)); g.fillStyle = A.timberLight; g.fillRect(X(.02), Y(.8), X(.96), Y(.025));
  g.strokeStyle = A.outline; g.lineWidth = line; g.strokeRect(X(.02), Y(.8), X(.96), Y(.08));
  // the cabin: plank walls, a door, a window frame
  const cx0 = X(.24), cx1 = X(.66), cy0 = Y(.4), cy1 = Y(.8);
  g.fillStyle = A.timber; g.fillRect(cx0, cy0, cx1 - cx0, cy1 - cy0);
  g.strokeStyle = A.timberDark; g.lineWidth = Math.max(1, u * .015); for (let k = 1; k < 4; k++) { const y = cy0 + (cy1 - cy0) * k / 4; g.beginPath(); g.moveTo(cx0, y); g.lineTo(cx1, y); g.stroke(); }
  g.fillStyle = A.timberDark; g.fillRect(X(.29), Y(.55), X(.08), Y(.25)); // the door
  g.fillStyle = A.windowDark; g.fillRect(X(.45), Y(.5), X(.13), Y(.14)); g.strokeStyle = A.timberDark; g.lineWidth = Math.max(1, u * .025); g.strokeRect(X(.45), Y(.5), X(.13), Y(.14));
  g.strokeStyle = A.outline; g.lineWidth = line; g.strokeRect(cx0, cy0, cx1 - cx0, cy1 - cy0);
  // the roof: slate in rows, a ridge; stove in, a hole and a slipped edge
  g.beginPath(); g.moveTo(X(.2), Y(.42)); g.lineTo(X(.45), cracked ? Y(.22) : Y(.16)); g.lineTo(X(.7), Y(.42)); g.closePath(); g.fillStyle = A.roof; g.fill();
  g.strokeStyle = A.roofLight; g.lineWidth = Math.max(1, u * .018); for (let k = 1; k < 4; k++) { const t = k / 4, y = Y(.42) - (Y(.42) - Y(.18)) * t; g.beginPath(); g.moveTo(X(.2) + X(.25) * t, y); g.lineTo(X(.7) - X(.25) * t, y); g.stroke(); }
  g.strokeStyle = A.outline; g.lineWidth = line; g.beginPath(); g.moveTo(X(.2), Y(.42)); g.lineTo(X(.45), cracked ? Y(.22) : Y(.16)); g.lineTo(X(.7), Y(.42)); g.closePath(); g.stroke();
  if (cracked) { g.fillStyle = A.windowDark; g.beginPath(); g.moveTo(X(.38), Y(.3)); g.lineTo(X(.5), Y(.27)); g.lineTo(X(.47), Y(.38)); g.lineTo(X(.36), Y(.37)); g.closePath(); g.fill(); }
  // the chimney
  g.fillStyle = A.stoneDark; g.fillRect(X(.56), Y(.14), X(.06), Y(.16)); g.strokeStyle = A.outline; g.lineWidth = line; g.strokeRect(X(.56), Y(.14), X(.06), Y(.16));
  // the jib over the front: a mast, a boom out over its head, its rope
  g.strokeStyle = A.timberDark; g.lineWidth = Math.max(1.5, u * .045); g.beginPath(); g.moveTo(X(.76), Y(.8)); g.lineTo(X(.76), Y(.1)); g.lineTo(X(1), Y(cracked ? .3 : .06)); g.stroke();
  g.lineWidth = Math.max(1, u * .02); g.beginPath(); g.moveTo(X(.76), Y(.3)); g.lineTo(X(.92), Y(.1)); g.stroke();
}
function paintBoulder(g, c, r) {
  const A = WALL_ART; g.beginPath(); g.arc(c, c, r, 0, TAU); g.fillStyle = A.stoneDark; g.fill(); g.strokeStyle = A.stoneEdge; g.lineWidth = Math.max(1, r * .08); g.stroke();
  const blocks = [[-.45, -.35, .5, .34], [.05, -.55, .45, .32], [-.1, -.05, .55, .34], [-.62, .12, .42, .3], [.18, .32, .42, .3], [-.3, .45, .36, .26]];
  for (const [x, y, w, h] of blocks) { g.fillStyle = A.stone; g.fillRect(c + x * r, c + y * r, w * r, h * r); g.fillStyle = A.stoneLight; g.fillRect(c + x * r, c + y * r, w * r, h * r * .3); g.strokeStyle = A.joint; g.lineWidth = Math.max(1, r * .05); g.strokeRect(c + x * r, c + y * r, w * r, h * r); }
  g.beginPath(); g.arc(c, c, r, 0, TAU); g.strokeStyle = A.stoneEdge; g.lineWidth = Math.max(1, r * .07); g.stroke();
}
function paintGlow(g, c, r, warm = true) {
  if (typeof g.createRadialGradient !== "function") return; const gr = g.createRadialGradient(c, c, 0, c, c, r);
  if (warm) { gr.addColorStop(0, "rgba(255,226,140,.75)"); gr.addColorStop(.4, "rgba(255,190,80,.32)"); gr.addColorStop(1, "rgba(255,170,60,0)"); }
  else { gr.addColorStop(0, "rgba(255,240,200,.9)"); gr.addColorStop(.35, "rgba(255,150,60,.55)"); gr.addColorStop(1, "rgba(255,90,30,0)"); }
  g.fillStyle = gr; g.fillRect(0, 0, c * 2, c * 2);
}
// a leg: root (rx, ry) on the body, its foot planted or swinging (the tripod: legs 0 and 2 of one side with 1 of the other), knee raised
function leg(ctx, u, rx, ry, i, side, step, still, far, tuck = 0) {
  const F = WALL_FORM, ph = step * F.step + ((i + (side > 0 ? 1 : 0)) % 2 ? Math.PI : 0), swing = still ? 0 : Math.sin(ph), up = still ? 0 : Math.max(0, Math.cos(ph)) * F.lift;
  // the far side's knees rise over its back edge; the near side's bow out below its shell, short and stubby; in flight they tuck up
  const fx = rx + F.legReach * (i - 1) * .35 * (1 - tuck * .5) + swing * F.stride - tuck * .2, fy = (far ? F.legFarY : .14) - tuck * .3, kx = (rx + fx) / 2 + (i - 1) * .1, ky = far ? Math.min(ry, fy) - F.legKnee - up * 1.5 : (ry + fy) / 2 - .02 - up * .6;
  ctx.beginPath(); ctx.moveTo(rx * u, ry * u); ctx.lineTo(kx * u, ky * u); ctx.lineTo(fx * u, (fy - up) * u);
  ctx.strokeStyle = WALL_ART.outline; ctx.lineWidth = Math.max(2, u * (far ? .1 : .15)); ctx.stroke(); ctx.strokeStyle = far ? WALL_ART.legFar : WALL_ART.leg; ctx.lineWidth = Math.max(1.2, u * (far ? .065 : .1)); ctx.stroke();
  if (!far) { ctx.fillStyle = WALL_ART.outline; ctx.beginPath(); ctx.ellipse(fx * u, (fy - up) * u, u * .07, u * .035, 0, 0, Math.PI * 2); ctx.fill(); } // a blunt foot
}
// a wing: a long amber membrane from its shoulder, veined, beating (`beat` 0..1)
function wing(ctx, u, k, beat, far, blur = false) {
  const F = WALL_FORM, A = WALL_ART, len = F.wingLen * u * k, ang = -2.35 - beat * .7 + (far ? .3 : 0), w = F.wingW * u * k;
  const rx = .1 * u, ry = (F.shellY - .3) * u, tx = rx + Math.cos(ang) * len, ty = ry + Math.sin(ang) * len, nx = -Math.sin(ang) * w, ny = Math.cos(ang) * w;
  if (blur) { ctx.fillStyle = A.wingBlur; ctx.beginPath(); ctx.moveTo(rx, ry); ctx.arc(rx, ry, len, ang - .7, ang + .5); ctx.closePath(); ctx.fill(); } // the beat's blur
  ctx.beginPath(); ctx.moveTo(rx, ry); ctx.quadraticCurveTo(rx + (tx - rx) * .45 + nx, ry + (ty - ry) * .45 + ny, tx, ty); ctx.quadraticCurveTo(rx + (tx - rx) * .6 - nx * .25, ry + (ty - ry) * .6 - ny * .25, rx, ry);
  ctx.fillStyle = far ? A.wingBlur : A.wing; ctx.fill(); ctx.strokeStyle = A.wingEdge; ctx.lineWidth = Math.max(1, u * .03); ctx.stroke();
  ctx.strokeStyle = A.wingVein; ctx.lineWidth = Math.max(1, u * .022); ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx + (tx - rx) * .9 + nx * .25, ry + (ty - ry) * .9 + ny * .25);
  ctx.moveTo(rx + (tx - rx) * .3, ry + (ty - ry) * .3); ctx.lineTo(rx + (tx - rx) * .6 + nx * .6, ry + (ty - ry) * .6 + ny * .6); ctx.stroke();
}
// The pose drawn (pure, for the tests and both views): its lift in tiles, the trowel's raise, its pallet's stones shown, whether it is dazed
export function wallStance(e, now = 0, reduce = false) {
  const lift = Math.max(0, Number(e.wallLift) || 0) * WALL_FORM.levelLift + (reduce || e.dead ? 0 : Math.sin(now / 260) * WALL_FORM.bob), trowel = Math.max(0, Math.min(1, Number(e.wallTrowel) || 0));
  const hod = Math.max(0, Math.min(WALL.hod.max, Number(e.wallHod) || 0)), shown = Math.round(hod / WALL.hod.max * WALL_FORM.pallet.rows.reduce((a, b) => a + b, 0));
  return { lift, trowel, shown, dazed: e.wallState === "dazed", boulder: Math.max(0, Math.min(1, Number(e.wallBoulder) || 0)), cracked: e.wallPhase === 2, flip: (e.facingX || wallHeading(e).x || 1) < 0 ? -1 : 1,
    wings: Math.max(0, Math.min(1, Number(e.wallWings) || 0)), carry: Math.max(0, Math.min(1, Number(e.wallCarry) || 0)), flying: e.wallState === "fly" };
}
export function drawWall(ctx, e, s, now, ox = 0, oy = 0, presentation = null, enemies = null) {
  if (e?.kind === WORKS_KIND) return drawWork(ctx, e, s, now, ox, oy, presentation, enemies);
  if (e?.kind === MITE_KIND) return drawMite(ctx, e, s, now, ox, oy, presentation);
  if (e?.kind !== WALL_KIND) return false;
  const reduce = !!(presentation?.reduceMotion || presentation?.safeMode), A = WALL_ART, F = WALL_FORM, q = wallStance(e, now, reduce), u = s * Math.max(.6, Number(e.scale) || 1) / 1.5;
  const gx = (e.x + ox + .5) * s, gy = (e.y + oy + .82) * s, still = reduce || e.dead || e.wallState === "dazed", up = Math.max(0, Number(e.wallLift) || 0);
  ctx.save(); if (e.dead) ctx.globalAlpha *= .6;
  // its shadow stays on the ground, smaller and fainter the higher it flies
  const sh = 1 / (1 + up * .25); ctx.fillStyle = A.shadow; ctx.globalAlpha *= sh; ctx.beginPath(); ctx.ellipse(gx, gy, u * 1.35 * sh, u * .34 * sh, 0, 0, TAU); ctx.fill(); ctx.globalAlpha /= sh;
  ctx.save(); ctx.translate(gx, gy - q.lift * s); ctx.scale(q.flip, 1);
  const step = Number(e.wallStep) || 0, tuck = q.flying ? 1 : q.wings * .5, beat = reduce ? .5 : q.flying ? .5 + .5 * Math.sin(now / 28) : .5 + .5 * Math.sin(now / 90) * q.wings;
  for (let i = 0; i < 3; i++) leg(ctx, u, F.legRoots[i] * .9, F.shellY - .1, i, -1, step, still || q.flying, true, tuck); // the far side's legs, behind its body
  if (q.wings > .05) wing(ctx, u, q.wings, beat, true); // the far wing, behind
  // its body: the carapace (its wing cases lifting at the rear as the wings open)
  const uk = Math.max(8, Math.round(u)), sw = Math.ceil(uk * 2.4), sh2 = Math.ceil(uk * 1.5), k = u / uk;
  const shell = sprite(`shell:${uk}:${q.cracked ? 1 : 0}`, sw, sh2, (g) => paintShell(g, sw / 2, sh2 / 2, uk, q.cracked));
  ctx.save(); if (q.wings > .05) { ctx.translate(F.shellRx * .7 * u, F.shellY * u); ctx.rotate(-q.wings * F.caseLift * .5); ctx.translate(-F.shellRx * .7 * u, -F.shellY * u); }
  if (shell) ctx.drawImage(shell, F.shellX * u - sw / 2 * k, F.shellY * u - sh2 / 2 * k, sw * k, sh2 * k); else paintShell(ctx, F.shellX * u, F.shellY * u, u, q.cracked);
  // its quarters on its back (riding the wing cases)
  const qw = Math.ceil(F.qw * uk) + 2, qh = Math.ceil(F.qh * uk) + 2, quarters = sprite(`quarters:${uk}:${q.cracked ? 1 : 0}`, qw, qh, (g) => { g.translate(1, 1); paintQuarters(g, uk, q.cracked); });
  const QX = F.qx * u, QY = F.qy * u, QW = F.qw * u, QH = F.qh * u;
  if (quarters) ctx.drawImage(quarters, QX - k, QY - k, qw * k, qh * k); else paintQuarters(ctx, u, q.cracked);
  // live on the quarters: the window's light, the chimney's smoke, a worker on the scaffold and one at the door, the pallet's stones, the jib's block
  if (!e.dead && !q.cracked) { const fl = reduce ? 1 : .82 + .18 * Math.sin(now / 170 + 1.3); ctx.globalAlpha *= fl; ctx.fillStyle = A.window; ctx.fillRect(QX + QW * .455, QY + QH * .505, QW * .12, QH * .13); ctx.globalAlpha /= fl;
    ctx.fillStyle = A.timberDark; ctx.fillRect(QX + QW * .51, QY + QH * .505, Math.max(1, u * .015), QH * .13); }
  if (!e.dead) { for (let i = 0; i < 3; i++) { const t = reduce ? i / 3 : ((now / 1400 + i / 3) % 1), x = QX + QW * (.59 + t * .06), y = QY + QH * (.12 - t * .5), r = u * (.05 + t * .07);
      ctx.fillStyle = A.smoke + (q.cracked ? .5 : .35) * (1 - t) + ")"; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); } }
  if (!e.dead) worker(ctx, QX + QW * .12, QY + QH * (q.cracked ? .5 : .33), u * .55, reduce ? 0 : Math.sin(now / 300) * .5, q.cracked);
  if (!e.dead && !q.cracked && q.shown > 0) { const t = reduce ? .3 : (now / 2600) % 1, k = t < .5 ? t * 2 : 2 - t * 2, wx = QX + QW * (.68 + k * .18), wy = QY + QH * .8; // a hand carrying a stone along the deck to the jib
    worker(ctx, wx, wy, u * .5, reduce ? 0 : Math.sin(now / 120) * .15, false); ctx.fillStyle = A.stoneLight; ctx.fillRect(wx - u * .07, wy - u * .2, u * .14, u * .07); }
  if (!e.dead && !q.cracked) { const lx2 = QX + QW * .2, ly2 = QY + QH * .2, fl = reduce ? 1 : .85 + .15 * Math.sin(now / 130); ctx.fillStyle = A.spark + (.35 * fl) + ")"; ctx.beginPath(); ctx.arc(lx2, ly2, u * .13, 0, TAU); ctx.fill(); ctx.fillStyle = A.window; ctx.fillRect(lx2 - u * .03, ly2 - u * .04, u * .06, u * .08); } // a lantern on the scaffold
  if (!e.dead && !q.cracked) worker(ctx, QX + QW * .33, QY + QH * .8, u * .45, reduce ? 0 : Math.sin(now / 410 + 2) * .3, false);
  const P = F.pallet, stw = F.stoneW * u, sth = F.stoneH * u, sk = sprite(`stone:${Math.round(stw)}:${Math.round(sth)}`, Math.max(3, Math.round(stw)), Math.max(3, Math.round(sth)), (g) => paintStone(g, Math.max(3, Math.round(stw)), Math.max(3, Math.round(sth))));
  let left = q.shown, row = 0; for (const n of P.rows) { const y = QY + QH * .8 - (row + 1) * sth; for (let j = 0; j < n && left > 0; j++, left--) { const x = QX + QW * (P.x + .5 * P.w) - (n * stw) / 2 + j * stw + (row % 2) * stw * .2;
      if (sk) ctx.drawImage(sk, x, y, stw, sth); else { ctx.fillStyle = A.stone; ctx.fillRect(x, y, stw - 1, sth - 1); } } row++; }
  { const sway = reduce ? 0 : Math.sin(now / 520) * .08, hx = QX + QW * (q.cracked ? .97 : 1) + Math.sin(sway) * u * .3, hy = QY + QH * (q.cracked ? .3 : .06) + u * .38; // the jib's rope, its hook and a block on it while it has stone
    ctx.strokeStyle = A.outline; ctx.lineWidth = Math.max(1, u * .015); ctx.beginPath(); ctx.moveTo(QX + QW * (q.cracked ? .97 : 1), QY + QH * (q.cracked ? .3 : .06)); ctx.lineTo(hx, hy); ctx.stroke();
    if (q.shown > 0 && !q.carry && sk) ctx.drawImage(sk, hx - stw * .5, hy, stw, sth * 1.2); }
  ctx.restore();
  if (q.wings > .05) wing(ctx, u, q.wings, beat, false, q.flying && !reduce); // the near wing, over its body
  const hr = Math.ceil(F.headR * uk * 3.2), head = sprite(`head:${uk}`, hr, hr, (g) => paintHead(g, hr * .4, hr * .5, uk));
  if (head) ctx.drawImage(head, F.headX * u - hr * .4 * k, F.headY * u - hr * .5 * k, hr * k, hr * k); else paintHead(ctx, F.headX * u, F.headY * u, u);
  // the lamp: its glow (one cached sprite) and its flame
  const lx = F.lampX * u, ly = F.lampY * u, gr = Math.ceil(F.glow * uk * 2), glow = sprite(`glow:${uk}`, gr * 2, gr * 2, (g) => paintGlow(g, gr, gr)), flick = reduce ? 1 : .9 + .1 * Math.sin(now / 90);
  if (glow && !e.dead) { ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha *= .9 * flick; ctx.drawImage(glow, lx - gr * k, ly - gr * k, gr * 2 * k, gr * 2 * k); ctx.globalAlpha /= .9 * flick; ctx.globalCompositeOperation = "source-over"; }
  ctx.beginPath(); ctx.arc(lx, ly, F.lampR * u, 0, TAU); ctx.fillStyle = e.dead ? A.lampRim : A.lamp; ctx.fill(); ctx.beginPath(); ctx.arc(lx + F.lampR * u * .2, ly - F.lampR * u * .25, F.lampR * u * .45, 0, TAU); ctx.fillStyle = A.lampCore; ctx.fill();
  for (let i = 0; i < 3; i++) leg(ctx, u, F.legRoots[i], F.shellY + F.shellRy * .75, i, 1, step, still || q.flying, false, tuck); // the near side's legs, from under its shell's rim
  // the trowel on its foreleg: up through a windup, down on the smack; up over its head with a block to throw
  const sx = F.shoulderX * u, sy = F.shoulderY * u, a = -.25 - Math.max(q.trowel * F.raise * 1.6, q.carry * 2.1), ex = sx + Math.cos(a) * F.armLen * u, ey = sy + Math.sin(a) * F.armLen * u;
  ctx.lineCap = "round"; ctx.strokeStyle = A.outline; ctx.lineWidth = Math.max(2, u * .14); ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); ctx.stroke(); ctx.strokeStyle = A.leg; ctx.lineWidth = Math.max(1.2, u * .09); ctx.stroke();
  const ba = a + .5, bx = ex + Math.cos(ba) * F.bladeLen * u, by = ey + Math.sin(ba) * F.bladeLen * u, nx = -Math.sin(ba) * F.bladeW * u, ny = Math.cos(ba) * F.bladeW * u;
  ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(ex + nx * .5 + (bx - ex) * .25, ey + ny * .5 + (by - ey) * .25); ctx.lineTo(bx, by); ctx.lineTo(ex - nx * .5 + (bx - ex) * .25, ey - ny * .5 + (by - ey) * .25); ctx.closePath();
  ctx.fillStyle = A.trowel; ctx.fill(); ctx.strokeStyle = A.trowelDark; ctx.lineWidth = Math.max(1, u * .035); ctx.stroke(); ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(bx, by); ctx.strokeStyle = A.trowelEdge; ctx.lineWidth = Math.max(1, u * .025); ctx.stroke();
  if (q.trowel > .05) { ctx.fillStyle = A.mortarWet; ctx.beginPath(); ctx.ellipse((ex + bx) / 2, (ey + by) / 2, u * .1, u * .06, ba, 0, TAU); ctx.fill(); } // a dollop of mortar on the blade
  if (q.carry > .05 && !e.dead) { const bw = u * .46, bh = u * .32, cx = (ex + bx) / 2, cy = Math.min(ey, by) - bh * .7; // a block on the blade, over its head
    const blk = sprite(`stone:${Math.round(bw)}:${Math.round(bh)}`, Math.max(3, Math.round(bw)), Math.max(3, Math.round(bh)), (g) => paintStone(g, Math.max(3, Math.round(bw)), Math.max(3, Math.round(bh))));
    if (blk) ctx.drawImage(blk, cx - bw / 2, cy - bh / 2, bw, bh); }
  // the boulder in its arms
  if (q.boulder > 0 && !e.dead) { const br = F.boulderR * u * (.5 + .5 * q.boulder), bs = Math.ceil(F.boulderR * uk * 2.2), b = sprite(`boulder:${uk}`, bs, bs, (g) => paintBoulder(g, bs / 2, F.boulderR * uk)), roll = e.wallState === "charge" && !reduce ? (Number(e.wallStep) || 0) * 2.2 : 0;
    ctx.save(); ctx.translate(F.boulderX * u, F.boulderY * u + (1 - q.boulder) * u * .4); ctx.rotate(roll); const kb = br / (F.boulderR * uk); if (b) ctx.drawImage(b, -bs / 2 * kb, -bs / 2 * kb, bs * kb, bs * kb); else paintBoulder(ctx, 0, br); ctx.restore(); }
  // dazed: chips of stone circling its head
  if (q.dazed && !e.dead) { const t = reduce ? 0 : now / 1000; for (let i = 0; i < F.dazeChips; i++) { const ang = t * 3.4 + i * TAU / F.dazeChips; ctx.fillStyle = i % 2 ? A.stoneLight : A.spark + ".9)"; ctx.fillRect(F.headX * u + Math.cos(ang) * u * .45 - u * .05, F.headY * u - u * .55 + Math.sin(ang) * u * .12 - u * .05, u * .1, u * .1); } }
  if (e.hitFlash > 0 && !e.dead) { ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = Math.min(.35, e.hitFlash * 2); ctx.fillStyle = "#fff6ea"; ctx.beginPath(); ctx.ellipse(F.shellX * u, F.shellY * u, F.shellRx * u, F.shellRy * u, 0, 0, TAU); ctx.fill(); ctx.globalCompositeOperation = "source-over"; }
  ctx.restore(); ctx.restore();
  return true;
}
// a worker on its quarters: a round body in a work smock, a yellow hard hat; `size` px; `lean` its sway; slumped in Load-Bearing
function worker(ctx, x, y, size, lean, slumped) {
  const A = WALL_ART, r = size * .16; ctx.save(); ctx.translate(x, y); ctx.rotate(lean * .3 + (slumped ? .7 : 0));
  ctx.fillStyle = A.beetle; ctx.beginPath(); ctx.ellipse(0, -r * 1.2, r, r * 1.3, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = A.outline; ctx.lineWidth = Math.max(1, r * .3); ctx.stroke();
  ctx.fillStyle = A.hat; ctx.beginPath(); ctx.arc(0, -r * 2.5, r * .75, Math.PI, TAU); ctx.fill(); ctx.fillRect(-r, -r * 2.55, r * 2, r * .3); ctx.restore();
}
// ---------------------------------------------------------------- its workers (MITE_KIND)
// painted once a size: a worker beetle (hard hat, chisel jaw), a soldier ant (red, three segments, a crested helm), a mason fly
function paintBeetle(g, c, r) {
  const A = WALL_ART; g.lineCap = "round"; g.strokeStyle = A.outline; g.lineWidth = Math.max(1, r * .12);
  g.beginPath(); g.ellipse(c - r * .15, c, r * .8, r * .6, 0, 0, TAU); g.fillStyle = A.beetle; g.fill(); g.stroke();
  g.beginPath(); g.ellipse(c - r * .25, c - r * .2, r * .5, r * .25, 0, Math.PI, TAU); g.strokeStyle = A.beetleLight; g.lineWidth = Math.max(1, r * .1); g.stroke();
  g.strokeStyle = A.outline; g.lineWidth = Math.max(1, r * .12); g.beginPath(); g.moveTo(c - r * .9, c); g.lineTo(c + r * .55, c); g.stroke(); // its wing seam
  g.beginPath(); g.arc(c + r * .7, c - r * .05, r * .32, 0, TAU); g.fillStyle = A.shellDark; g.fill(); g.stroke(); // its head
  g.fillStyle = A.trowel; g.beginPath(); g.moveTo(c + r * .95, c); g.lineTo(c + r * 1.35, c + r * .08); g.lineTo(c + r * .95, c + r * .22); g.closePath(); g.fill(); // its chisel jaw
  g.fillStyle = A.hat; g.beginPath(); g.arc(c + r * .68, c - r * .22, r * .3, Math.PI, TAU); g.fill(); g.fillStyle = A.hatDark; g.fillRect(c + r * .32, c - r * .25, r * .72, r * .08); // its hard hat
}
function paintAnt(g, c, r) {
  const A = WALL_ART; g.strokeStyle = A.outline; g.lineWidth = Math.max(1, r * .1);
  g.beginPath(); g.ellipse(c - r * .7, c + r * .1, r * .45, r * .35, .2, 0, TAU); g.fillStyle = A.ant; g.fill(); g.stroke(); // its gaster
  g.beginPath(); g.ellipse(c - r * .1, c - r * .05, r * .28, r * .2, -.4, 0, TAU); g.fill(); g.stroke(); // its thorax
  g.beginPath(); g.arc(c + r * .35, c - r * .35, r * .25, 0, TAU); g.fill(); g.stroke(); // its head
  g.fillStyle = A.antLight; g.beginPath(); g.ellipse(c - r * .78, c - r * .02, r * .22, r * .1, .2, 0, TAU); g.fill();
  g.fillStyle = A.iron; g.beginPath(); g.arc(c + r * .35, c - r * .45, r * .24, Math.PI * 1.05, Math.PI * 1.95); g.fill(); g.fillRect(c + r * .3, c - r * .75, r * .1, r * .14); // its helm and crest
}
const miteSprite = (role, uk) => role === "gunner" ? sprite(`ant:${uk}`, uk * 2, uk * 2, (g) => paintAnt(g, uk, uk * .85)) : sprite(`beetle:${uk}`, uk * 2, uk * 2, (g) => paintBeetle(g, uk, uk * .7));
function drawMite(ctx, e, s, now, ox, oy, presentation) {
  if (e.dead) return true; const reduce = !!(presentation?.reduceMotion || presentation?.safeMode), A = WALL_ART, role = e.wallMiteRole || "biter", u = s * .62, life = Number(e.wallMiteLife);
  const fade = Number.isFinite(life) && life < 3 ? Math.max(.25, life / 3) : 1, flip = (e.facingX || 1) < 0 ? -1 : 1, wind = Math.max(0, Math.min(1, Number(e.wallMiteWind) || 0)), step = Number(e.wallMiteStep) || 0;
  const gx = (e.x + ox + .5) * s, gy = (e.y + oy + .82) * s; ctx.save(); ctx.globalAlpha *= fade;
  if (role === "swarm") { // a knot of mason flies, wings blurred, its shadow on the ground under it
    ctx.fillStyle = A.shadow; ctx.beginPath(); ctx.ellipse(gx, gy, u * .45, u * .12, 0, 0, TAU); ctx.fill(); const t = reduce ? 0 : now / 1000, cy = gy - u * (.9 + .1 * Math.sin(t * 3));
    for (let i = 0; i < 7; i++) { const a = t * (2.2 + i * .3) + i * 2.4, r = u * (.18 + .14 * ((i * 37) % 5) / 5), x = gx + Math.cos(a) * r, y = cy + Math.sin(a * 1.3) * r * .6;
      ctx.fillStyle = A.flyWing; ctx.beginPath(); ctx.ellipse(x, y - u * .05, u * .08, u * .04, reduce ? 0 : Math.sin(now / 15 + i), 0, TAU); ctx.fill(); ctx.fillStyle = i % 3 ? A.fly : A.hatDark; ctx.beginPath(); ctx.arc(x, y, Math.max(1.2, u * .045), 0, TAU); ctx.fill(); }
    if (wind > .05) { ctx.strokeStyle = A.spark + (wind * .8) + ")"; ctx.lineWidth = Math.max(1, u * .03); ctx.beginPath(); ctx.arc(gx, cy, u * .45, 0, TAU); ctx.stroke(); }
    ctx.restore(); return true; }
  ctx.fillStyle = A.shadow; ctx.beginPath(); ctx.ellipse(gx, gy, u * .5, u * .14, 0, 0, TAU); ctx.fill();
  const uk = Math.max(6, Math.round(u * .6)), body = miteSprite(role, uk), rear = role === "biter" ? wind * .35 : 0;
  ctx.save(); ctx.translate(gx, gy - u * (.32 + rear * .5)); ctx.scale(flip, 1); ctx.rotate(-rear);
  // six legs, a scurry by the tiles walked
  ctx.strokeStyle = A.outline; ctx.lineWidth = Math.max(1, u * .045); for (let i = 0; i < 3; i++) { const ph = step * 9 + i * 2.1, sw = reduce ? 0 : Math.sin(ph) * u * .08, x = (i - 1) * u * .22;
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + sw - u * .05, u * .25); ctx.moveTo(x, 0); ctx.lineTo(x - sw + u * .05, u * .27); ctx.stroke(); }
  const k = u * 1.2 / (uk * 2); if (body) ctx.drawImage(body, -uk * k, -uk * k, uk * 2 * k, uk * 2 * k);
  if (role === "gunner") { const aim = wind > 0 ? -.35 : -.05, l = u * .75; ctx.save(); ctx.translate(u * .15, -u * .12); ctx.rotate(aim); ctx.fillStyle = A.musket; ctx.fillRect(-u * .12, -u * .04, u * .3, u * .08); ctx.fillStyle = A.barrel; ctx.fillRect(u * .15, -u * .025, l * .6, u * .05);
    if (wind > 0 && wind < .25 && !reduce) { ctx.fillStyle = A.spark + ".9)"; ctx.beginPath(); ctx.arc(u * .15 + l * .62, 0, u * .06, 0, TAU); ctx.fill(); } ctx.restore(); }
  if (role === "biter" && wind > .05) { ctx.fillStyle = "rgba(200,40,30,.8)"; ctx.beginPath(); ctx.arc(u * .38, -u * .02, u * .06 * wind + 1, 0, TAU); ctx.fill(); }
  if (e.hitFlash > 0) { ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = Math.min(.4, e.hitFlash * 2); ctx.fillStyle = "#fff6ea"; ctx.beginPath(); ctx.ellipse(0, 0, u * .4, u * .28, 0, 0, TAU); ctx.fill(); ctx.globalCompositeOperation = "source-over"; }
  ctx.restore();
  // a gunner sighting: its line on the ground toward its aim
  if (role === "gunner" && wind > 0) { const ax = Number(e.wallMiteAimX) || flip, ay = Number(e.wallMiteAimY) || 0, L = s * 5 * (1 - wind * .3); ctx.strokeStyle = WALL_DANGER.aim; ctx.lineWidth = Math.max(1, s * .04); ctx.setLineDash?.([s * .2, s * .12]);
    ctx.beginPath(); ctx.moveTo(gx, gy - s * .25); ctx.lineTo(gx + ax * L, gy - s * .25 + ay * L); ctx.stroke(); ctx.setLineDash?.([]); }
  if (fade < 1 && !reduce) { ctx.fillStyle = A.dust + (.6 * (1 - fade)) + ")"; for (let i = 0; i < 3; i++) ctx.fillRect(gx + (i - 1) * u * .2, gy - u * (.2 + ((now / 400 + i * .3) % 1) * .4), u * .06, u * .06); } // crumbling to dust
  ctx.restore(); return true;
}
// ---------------------------------------------------------------- its stonework
// One dressed block on tile (x, y), `s` px a tile, `level` 1 or 2, joined to its own structure's blocks (`mask`: 1 north, 2 east, 4 south,
// 8 west; a joined side has no edge, and the top runs on over a joined south side instead of showing a face), in a `style` ("plain",
// "rubble", "demo", "stage"), one of two tones (`variant`). The block's extent matches the map's own stone (renderer.ts buildTile), so it
// covers it: the cap from (.32 - .16 (level - 1)) of the tile down .38, the face from there to .98, the sides .05 in.
export const WALL_MASONRY = Object.freeze({ capTop: .32, perLevel: .16, capH: .38, foot: .98, inset: .05, courseH: .145, bond: .5 });
function paintMasonry(g, S, level, mask, style, variant) {
  const A = WALL_ART, M = WALL_MASONRY, N = mask & 1, E = mask & 2, So = mask & 4, Wd = mask & 8;
  const x0 = Wd ? 0 : M.inset * S, x1 = E ? S : S - M.inset * S, capTop = N ? 0 : (M.capTop - M.perLevel * (level - 1)) * S, faceTop = (M.capTop - M.perLevel * (level - 1) + M.capH) * S, foot = So ? S : M.foot * S, line = Math.max(1, S * .03);
  const tone = (k) => [A.stone, A.stoneLight, A.stoneDark][k % 3];
  if (style === "rubble") { // rough: a heap of broken stone, no courses
    g.fillStyle = A.rubble; g.beginPath(); g.moveTo(x0 + S * .04, foot); g.lineTo(x0, faceTop); g.lineTo(S * .25, capTop + S * .1); g.lineTo(S * .6, capTop); g.lineTo(x1, capTop + S * .18); g.lineTo(x1 - S * .02, foot); g.closePath(); g.fill(); g.strokeStyle = A.stoneEdge; g.lineWidth = line; g.stroke();
    for (let i = 0; i < 5; i++) { const px = S * (.15 + .7 * hash(i, variant, 3)), py = capTop + (foot - capTop) * (.15 + .7 * hash(variant, i, 5)), r = S * (.08 + .06 * hash(i, i, 7)); g.fillStyle = tone(i + variant); g.beginPath(); g.moveTo(px - r, py); g.lineTo(px, py - r * .8); g.lineTo(px + r, py - r * .1); g.lineTo(px + r * .4, py + r * .7); g.closePath(); g.fill(); g.stroke(); }
    return; }
  // the face (unless the wall runs on to the south): courses in a running bond, every joint where its neighbours' would be
  if (!So && style === "hive") { const fh = foot - faceTop; g.fillStyle = A.plank; g.fillRect(x0, faceTop, x1 - x0, fh); g.fillStyle = A.plankDark; // a timber face: upright planks, a rail, nail heads
    for (let k = 1; k < 6; k++) { const px = x0 + (x1 - x0) * k / 6; if (!(Wd && k === 0)) g.fillRect(px - line * .3, faceTop, Math.max(1, line * .6), fh); }
    g.fillRect(x0, faceTop + fh * .45, x1 - x0, Math.max(1, S * .04)); g.fillStyle = "rgba(0,0,0,.4)"; g.fillRect(x0, faceTop, x1 - x0, Math.max(1, S * .04)); g.fillRect(x0, foot - Math.max(1, S * .025), x1 - x0, Math.max(1, S * .025)); }
  else if (!So) { const fh = foot - faceTop, n = Math.max(1, Math.round(fh / (M.courseH * S))), ch = fh / n;
    g.fillStyle = A.stoneSide; g.fillRect(x0, faceTop, x1 - x0, fh);
    for (let c = 0; c < n; c++) { const y = faceTop + c * ch, off = (c % 2) * M.bond * .5;
      for (let j = -1; j <= 2; j++) { const a = Math.max(x0, (off + j * M.bond) * S), b = Math.min(x1, (off + (j + 1) * M.bond) * S); if (b - a < 1) continue; const h = hash(c, j + 3, variant);
        g.fillStyle = style === "stage" ? (h < .5 ? A.stoneDark : A.stoneSide) : h < .33 ? A.stoneDark : h < .8 ? A.stone : A.stoneLight; g.fillRect(a + line * .5, y + line * .5, b - a - line, ch - line);
        g.fillStyle = "rgba(255,255,255,.12)"; g.fillRect(a + line * .5, y + line * .5, b - a - line, Math.max(1, ch * .2)); // each stone's lit top edge
        g.fillStyle = "rgba(0,0,0,.18)"; g.fillRect(a + line * .5, y + ch - line * .5 - Math.max(1, ch * .18), b - a - line, Math.max(1, ch * .18)); }
      g.fillStyle = style === "stage" ? A.powder : A.joint; g.globalAlpha = style === "stage" ? .9 : .55; g.fillRect(x0, y, x1 - x0, Math.max(1, line * .6)); g.globalAlpha = 1; // the bed joint
      for (let j = -1; j <= 2; j++) { const jx = (off + j * M.bond) * S; if (jx > x0 + 1 && jx < x1 - 1) { g.fillStyle = style === "stage" ? A.powder : A.joint; g.globalAlpha = style === "stage" ? .9 : .6; g.fillRect(jx - line * .3, y, Math.max(1, line * .6), ch); g.globalAlpha = 1; } } }
    g.fillStyle = "rgba(0,0,0,.35)"; g.fillRect(x0, faceTop, x1 - x0, Math.max(1, S * .03)); // the shadow under the coping
    g.fillStyle = "rgba(0,0,0,.4)"; g.fillRect(x0, foot - Math.max(1, S * .025), x1 - x0, Math.max(1, S * .025)); // its foot on the ground
    if (style === "mortar") { g.fillStyle = A.iron; g.fillRect(x0, faceTop + (foot - faceTop) * .4, x1 - x0, Math.max(2, S * .07)); g.fillStyle = "rgba(255,255,255,.18)"; g.fillRect(x0, faceTop + (foot - faceTop) * .4, x1 - x0, 1); }
    if (style === "demo") { const by = faceTop + (foot - faceTop) * .35, bh = (foot - faceTop) * .3; // the charge's band: red and black chevrons under iron straps
      g.save(); g.beginPath(); g.rect(x0, by, x1 - x0, bh); g.clip(); g.fillStyle = A.band; g.fillRect(x0, by, x1 - x0, bh); g.fillStyle = A.bandDark; for (let k = -2; k < 8; k++) { const sx = x0 + k * S * .2; g.beginPath(); g.moveTo(sx, by + bh); g.lineTo(sx + S * .1, by); g.lineTo(sx + S * .2, by); g.lineTo(sx + S * .1, by + bh); g.closePath(); g.fill(); } g.restore();
      g.fillStyle = A.iron; g.fillRect(x0 + S * .14, faceTop, S * .05, foot - faceTop); g.fillRect(x1 - S * .19, faceTop, S * .05, foot - faceTop); } }
  // the cap: coping slabs in two rows, their joints staggered (and carried on into the next block), dark recessed joints, lit edges
  const capBot = So ? S : faceTop, slate = style === "hive";
  g.fillStyle = slate ? A.slate : A.cap; g.fillRect(x0, capTop, x1 - x0, capBot - capTop);
  const rows = Math.max(1, Math.round((capBot - capTop) / (S * .25))), rh = (capBot - capTop) / rows;
  for (let r = 0; r < rows; r++) { const y = capTop + r * rh, off = (r + (N ? 1 : 0)) % 2 ? .25 : 0;
    for (let j = -1; j <= 2; j++) { const a = Math.max(x0, (off + j * .5) * S), b = Math.min(x1, (off + (j + 1) * .5) * S); if (b - a < 1) continue; const h = hash(r, j + 3, variant + 7);
      g.fillStyle = slate ? (h < .5 ? A.slate : A.slateLight) : h < .3 ? A.capDark : h < .75 ? A.cap : A.capLight; g.fillRect(a + line * .5, y + line * .5, b - a - line, rh - line);
      g.fillStyle = "rgba(255,255,255,.1)"; g.fillRect(a + line * .5, y + line * .5, b - a - line, Math.max(1, rh * .15));
      g.fillStyle = "rgba(0,0,0,.12)"; g.fillRect(b - line * .5 - Math.max(1, S * .03), y + line * .5, Math.max(1, S * .03), rh - line); }
    g.fillStyle = style === "stage" ? A.powder : A.capJoint; g.fillRect(x0, y, x1 - x0, Math.max(1, line * .5));
    for (let j = -1; j <= 2; j++) { const jx = (off + j * .5) * S; if (jx > x0 + 1 && jx < x1 - 1) g.fillRect(jx - line * .3, y, Math.max(1, line * .6), rh); } }
  if (style === "demo") { g.fillStyle = A.iron; g.fillRect(x0 + S * .14, capTop, S * .05, capBot - capTop); g.fillRect(x1 - S * .19, capTop, S * .05, capBot - capTop); g.fillStyle = A.bandDark; g.beginPath(); g.arc(S * .5, (capTop + capBot) / 2, S * .07, 0, TAU); g.fill(); } // straps, the fuse's socket
  if (!So) { g.fillStyle = slate ? A.slateLight : A.capLight; g.fillRect(x0, capBot - Math.max(1, S * .03), x1 - x0, Math.max(1, S * .03)); } // the coping's lit lip
  if (!N) { g.fillStyle = "rgba(255,255,255,.14)"; g.fillRect(x0, capTop, x1 - x0, Math.max(1, S * .025)); } // its far edge catching the light
  g.strokeStyle = A.stoneEdge; g.lineWidth = line; g.beginPath(); // its outline on every side not joined to its own
  if (!N) { g.moveTo(x0, capTop); g.lineTo(x1, capTop); }
  if (!E) { g.moveTo(x1, capTop); g.lineTo(x1, foot); }
  if (!Wd) { g.moveTo(x0, capTop); g.lineTo(x0, foot); }
  if (!So) { g.moveTo(x0, foot); g.lineTo(x1, foot); }
  g.stroke();
}
const STYLE = Object.freeze({ rubble: "rubble", demo: "demo", stage: "stage", hive: "hive", mortarbox: "mortar" });
function masonryOf(S, level, mask, style, variant) { const key = `${S}:${level}:${mask}:${style}:${variant}`; return cached(masons, WALL_FORM.masonry, key, S, S, (g) => paintMasonry(g, S, level, mask, style, variant)); }
// its structures' blocks, on the ground pass: each cell as one block of its wall; a Cave-In's walls leaning in as it warns; an old wall cracked
function drawWorks(ctx, e, s, now, reduce) {
  const F = e.wallFx, S = Math.max(4, Math.round(s)), A = WALL_ART;
  for (const W of F.works) { if (!W.on) continue; const style = STYLE[W.kind] || "plain", lean = W.kind === "cave" && W.arm === 1 ? 1 - Math.max(0, W.warn) / WALL.cave.warn : 0, old = W.t > W.life - 3 && W.kind !== "cave";
    for (const c of W.cells) { if (!c.on) continue; let mask = 0;
      for (const d of W.cells) { if (!d.on || d === c || d.level !== c.level) continue; if (d.x === c.x && d.y === c.y - 1) mask |= 1; else if (d.x === c.x + 1 && d.y === c.y) mask |= 2; else if (d.x === c.x && d.y === c.y + 1) mask |= 4; else if (d.x === c.x - 1 && d.y === c.y) mask |= 8; }
      const img = masonryOf(S, Math.max(1, Math.min(2, c.level)), mask, style, (c.x + c.y * 3) & 1);
      let px = c.x * s, py = c.y * s; if (lean > 0) { const dx = W.gx - c.x, dy = W.gy - c.y, m = Math.hypot(dx, dy) || 1, j = reduce ? 0 : Math.sin(now / 35 + c.x * 3) * lean * s * .03; px += dx / m * lean * s * .14 + j; py += dy / m * lean * s * .14; }
      if (img) ctx.drawImage(img, px, py, s, s); else { ctx.fillStyle = A.stone; ctx.fillRect(px + s * .05, py + s * .2, s * .9, s * .78); }
      if (old && (reduce || Math.sin(now / 120 + c.x) > -.3)) { ctx.strokeStyle = A.stoneEdge; ctx.lineWidth = Math.max(1, s * .03); ctx.beginPath(); ctx.moveTo(px + s * .4, py + s * .3); ctx.lineTo(px + s * .5, py + s * .55); ctx.lineTo(px + s * .45, py + s * .85); ctx.stroke(); }
      if (lean > .2) { ctx.strokeStyle = A.stoneEdge; ctx.lineWidth = Math.max(1, s * .03); ctx.beginPath(); ctx.moveTo(px + s * .3, py + s * .4); ctx.lineTo(px + s * .55, py + s * .6); ctx.lineTo(px + s * .5, py + s * .9); ctx.stroke(); } } }
}
// a stand-in: what stands proud of its blocks: a pillbox's sentry and slit, a mortar box's tube, a barracks box's door and the workers
// at it, a charge block's fuse, a lit stage's sparks (the blocks themselves are drawn on the ground pass, drawWorks)
function drawWork(ctx, e, s, now, ox, oy, presentation, enemies) {
  if (e.dead) return true; const owner = workOwner(e, enemies), W = workOf(owner, e); if (!W) return true;
  if (TOP.capture && WHOLE_TOP[W.kind]) return true; // Close View: its crown stands on the box's top (wallWorkDraws)
  const A = WALL_ART, reduce = !!(presentation?.reduceMotion || presentation?.safeMode), px = (x) => (x + ox + .5) * s, py = (y, level) => (y + oy + .5) * s - level * s * .16;
  ctx.save();
  let cx = 0, cy = 0, n = 0; for (const c of W.cells) if (c.on) { cx += c.x; cy += c.y; n++; } cx /= n || 1; cy /= n || 1; const x = px(cx), y = py(cy, WALL.block.level);
  if (W.kind === "pillbox") { const sl = Math.atan2(W.sy, W.sx);
    // the sentry's helm over the top, its eye on the slit's way; the slit on the rim toward its aim, the bolt glinting in it before it looses
    ctx.beginPath(); ctx.ellipse(x, y - s * .1, s * .3, s * .22, 0, Math.PI, TAU); ctx.fillStyle = A.iron; ctx.fill(); ctx.strokeStyle = A.outline; ctx.lineWidth = Math.max(1, s * .04); ctx.stroke();
    ctx.beginPath(); ctx.arc(x + W.sx * s * .12, y - s * .2, s * .05, 0, TAU); ctx.fillStyle = A.lamp; ctx.fill();
    const rx = x + W.sx * s * .95, ry = y + W.sy * s * .7 - s * .1; ctx.save(); ctx.translate(rx, ry); ctx.rotate(sl); ctx.fillStyle = A.slit; ctx.fillRect(-s * .08, -s * .2, s * .16, s * .4);
    if (W.next < .35) { const k = reduce ? 1 : .6 + .4 * Math.sin(now / 40); ctx.fillStyle = A.boltHead; ctx.globalAlpha *= k; ctx.fillRect(-s * .03, -s * .05, s * .14, s * .1); }
    ctx.restore(); }
  else if (W.kind === "mortarbox") { // a fat iron tube on a ring, cocked up toward her side, a spark at its mouth before it fires, smoke after
    const side = W.sx >= 0 ? 1 : -1, base = (cy + oy + .36) * s - (WALL.block.level - 1) * s * .16, l = s * .55, ready = W.next < .6;
    ctx.fillStyle = A.iron; ctx.beginPath(); ctx.ellipse(x, base, s * .3, s * .13, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = A.outline; ctx.lineWidth = Math.max(1, s * .035); ctx.stroke();
    ctx.save(); ctx.translate(x, base); ctx.rotate(side * .55); ctx.fillStyle = A.barrel; ctx.fillRect(-s * .13, -l, s * .26, l); ctx.strokeRect(-s * .13, -l, s * .26, l);
    ctx.fillStyle = "rgba(255,255,255,.2)"; ctx.fillRect(-s * .1, -l, s * .05, l); ctx.fillStyle = A.iron; ctx.fillRect(-s * .15, -l * .55, s * .3, s * .06); ctx.fillRect(-s * .15, -l, s * .3, s * .06);
    ctx.fillStyle = A.slit; ctx.beginPath(); ctx.ellipse(0, -l, s * .12, s * .05, 0, 0, TAU); ctx.fill();
    if (ready) { const k = reduce ? 1 : .6 + .4 * Math.sin(now / 50); ctx.fillStyle = A.spark + (.9 * k) + ")"; ctx.beginPath(); ctx.arc(0, -l - s * .04, s * .08, 0, TAU); ctx.fill(); } ctx.restore();
    if (W.next > WALL.mortarBox.every - .8 && !reduce) { const t = 1 - (W.next - (WALL.mortarBox.every - .8)) / .8; ctx.fillStyle = A.smoke + (.55 * (1 - t)) + ")"; ctx.beginPath(); ctx.arc(x + side * l * .6, base - l - s * .25 * t, s * (.12 + .22 * t), 0, TAU); ctx.fill(); } }
  else if (W.kind === "hive") { // its door in its timber face, lit within; a worker in the doorway as the next comes out; a striped board over it
    const fx = (cx + ox) * s + s * .5 - s * .45, top = (cy + oy + .62) * s, bot = (cy + oy + .97) * s, hw = s * .17, glow = reduce ? .7 : .55 + .25 * Math.sin(now / 200);
    ctx.fillStyle = A.slit; ctx.beginPath(); ctx.moveTo(fx - hw, bot); ctx.lineTo(fx - hw, top + hw); ctx.arc(fx, top + hw, hw, Math.PI, TAU); ctx.lineTo(fx + hw, bot); ctx.closePath(); ctx.fill();
    ctx.fillStyle = `rgba(255,190,90,${glow * .6})`; ctx.fillRect(fx - hw * .7, top + hw * .9, hw * 1.4, bot - top - hw);
    ctx.strokeStyle = A.timberDark; ctx.lineWidth = Math.max(1, s * .045); ctx.stroke();
    if (W.next < .9 && W.made < WALL.hive.total) worker(ctx, fx, bot - s * .02, s * .95, 0, false);
    const wx = fx + s * .75; ctx.fillStyle = `rgba(255,200,110,${glow * .8})`; ctx.fillRect(wx - s * .12, top + s * .05, s * .24, s * .14); ctx.strokeStyle = A.timberDark; ctx.lineWidth = Math.max(1, s * .03); ctx.strokeRect(wx - s * .12, top + s * .05, s * .24, s * .14); // a lit window
    const by = top - s * .07; ctx.fillStyle = A.hat; ctx.fillRect(fx - s * .3, by, s * .6, s * .07); ctx.fillStyle = A.bandDark; for (let k = 0; k < 4; k++) ctx.fillRect(fx - s * .28 + k * s * .15, by, s * .06, s * .07); }
  else if (W.kind === "demo") { // a fuse on each charge block: a spark creeping down a timed one; a blinking eye on an armed proximity one
    for (const q of owner.wallFx?.blasts || []) { if (!q.on || q.work !== W.id) continue; const c = W.cells[q.ci]; if (!c?.on) continue; const bx = px(c.x), by = py(c.y, c.level) - s * .02;
      if (q.kind === "timed" || q.lit) { const k = q.total > 0 ? Math.max(0, q.warn) / q.total : 1, fl = reduce ? 1 : .6 + .4 * Math.sin(now / 30 + c.x); ctx.strokeStyle = A.bandDark; ctx.lineWidth = Math.max(1, s * .03); ctx.beginPath(); ctx.moveTo(bx, by); ctx.quadraticCurveTo(bx + s * .15, by - s * .2 * k, bx + s * .05, by - s * .35 * k); ctx.stroke();
        ctx.fillStyle = A.spark + fl + ")"; ctx.beginPath(); ctx.arc(bx + s * .05, by - s * .35 * k, s * (.05 + .03 * fl), 0, TAU); ctx.fill(); }
      else { const on = q.t >= q.arm && (reduce || Math.sin(now / 160) > 0); ctx.fillStyle = on ? "#ff4a3a" : "#5a1a14"; ctx.beginPath(); ctx.arc(bx, by, s * .06, 0, TAU); ctx.fill(); } } }
  else if (W.kind === "stage" && W.arm === 1 && !reduce) { for (const c of W.cells) { if (!c.on) continue; for (let i = 0; i < 2; i++) { const t = (now / 90 + i * .5 + c.x * .3) % 1; ctx.fillStyle = A.spark + (1 - t) + ")"; ctx.fillRect(px(c.x) + s * (-.4 + .8 * ((i * .37 + c.y * .21 + t) % 1)), py(c.y, c.level) - s * .1 - t * s * .3, s * .05, s * .05); } } }
  ctx.restore(); return true;
}
// ---------------------------------------------------------------- Close View: the boxes' crowns
// In Close View a box is the scene's own stone (close-view-outdoor.ts), so a mortar box and a barracks box read as plain blocks, and
// their stand-in's card stood on the ground in front with the art clipped off it. Here each whole box (pillbox, mortar box, barracks)
// has its own card standing on its top (renderer.ts pushes wallWorkDraws with the other draws while Close View captures): a mortar
// box's fat iron tube on its ring, a barracks box's timber cabin under a slate roof with its door and window lit, a pillbox's sentry
// helm. While capturing, the stand-in's own card draws nothing for them. Sizes in tiles; `draws` bounds the pool (no allocation).
export const WALL_TOP = Object.freeze({ draws: 8,
  tube: Object.freeze({ ring: Object.freeze([.36, .13]), w: .3, len: .78, tilt: .28, band: Object.freeze([.45, .92]), spark: .1, smoke: .3 }),
  cabin: Object.freeze({ w: .62, h: .5, planks: 7, rail: .45, roof: .36, eave: .1, door: Object.freeze([.14, .34]), doorAt: -.2, window: Object.freeze([.2, .14]), windowAt: .3, chimney: Object.freeze([.42, .07, .3]), board: .06 }),
  helm: Object.freeze({ r: .5, h: .3, eye: .09 }) });
const WHOLE_TOP = Object.freeze({ pillbox: 1, mortarbox: 1, hive: 1 });
const TOP = { capture: false, ctx: null, s: 1, now: 0, reduce: false, list: [], pool: Array.from({ length: WALL_TOP.draws }, () => ({ x: 0, y: 0, nativeSupportX: 0, nativeSupportY: 0, W: null, fn: null })) };
export function wallWorkDraws(ctx, g, s, now, capture = false) {
  const out = TOP.list; out.length = 0; TOP.capture = !!capture; if (!capture) return out;
  TOP.ctx = ctx; TOP.s = s; TOP.now = now; TOP.reduce = !!(g?.presentation?.reduceMotion || g?.presentation?.safeMode); let n = 0;
  for (const e of g?.enemies || []) { if (e.kind !== WALL_KIND || e.dead || !e.wallFx) continue;
    for (const W of e.wallFx.works) { if (!W.on || !WHOLE_TOP[W.kind] || n >= TOP.pool.length) continue; let cx = 0, cy = 0, k = 0; for (const c of W.cells) if (c.on) { cx += c.x; cy += c.y; k++; } if (!k) continue; cx /= k; cy /= k;
      const d = TOP.pool[n++]; d.x = cx; d.y = cy - .32; d.nativeSupportX = cx + .5; d.nativeSupportY = cy + .5; d.W = W; d.fn ||= () => drawTop(d); out.push(d); } }
  return out;
}
// one box's crown, its foot at the card's foot (raw world pixels: (x + .5, y + .82) tiles)
function drawTop(d) {
  const ctx = TOP.ctx, s = TOP.s, now = TOP.now, reduce = TOP.reduce, W = d.W, A = WALL_ART, T = WALL_TOP, x = (d.x + .5) * s, y = (d.y + .82) * s, line = Math.max(1, s * .035);
  if (!ctx || !W?.on) return; ctx.save(); ctx.lineJoin = "round";
  if (W.kind === "mortarbox") { const M = T.tube, side = W.sx >= 0 ? 1 : -1, l = M.len * s, hw = M.w * s / 2, ready = W.next < .6;
    ctx.fillStyle = A.iron; ctx.beginPath(); ctx.ellipse(x, y, M.ring[0] * s, M.ring[1] * s, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = A.outline; ctx.lineWidth = line; ctx.stroke();
    ctx.save(); ctx.translate(x, y - M.ring[1] * s * .3); ctx.rotate(side * M.tilt);
    ctx.fillStyle = A.barrel; ctx.fillRect(-hw, -l, hw * 2, l); ctx.strokeRect(-hw, -l, hw * 2, l);
    ctx.fillStyle = "rgba(255,255,255,.22)"; ctx.fillRect(-hw * .75, -l, hw * .4, l); ctx.fillStyle = "rgba(0,0,0,.25)"; ctx.fillRect(hw * .45, -l, hw * .55, l);
    ctx.fillStyle = A.iron; for (const b of M.band) ctx.fillRect(-hw * 1.15, -l * b, hw * 2.3, Math.max(2, s * .06));
    ctx.fillStyle = A.slit; ctx.beginPath(); ctx.ellipse(0, -l, hw * .9, hw * .38, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = A.iron; ctx.lineWidth = line; ctx.stroke();
    if (ready) { const k = reduce ? 1 : .6 + .4 * Math.sin(now / 50); ctx.fillStyle = A.spark + (.95 * k) + ")"; ctx.beginPath(); ctx.arc(0, -l - s * .05, s * M.spark * (.8 + .4 * k), 0, TAU); ctx.fill(); }
    ctx.restore();
    if (W.next > WALL.mortarBox.every - .8 && !reduce) { const t = 1 - (W.next - (WALL.mortarBox.every - .8)) / .8; ctx.fillStyle = A.smoke + (.6 * (1 - t)) + ")"; ctx.beginPath(); ctx.arc(x + side * l * .4, y - l - s * M.smoke * t, s * (.14 + .24 * t), 0, TAU); ctx.fill(); } }
  else if (W.kind === "hive") { const C = T.cabin, hw = C.w * s, h = C.h * s, top = y - h, glow = reduce ? .7 : .55 + .25 * Math.sin(now / 200);
    // the cabin's timber face: upright planks, a rail, its shadowed foot
    ctx.fillStyle = A.plank; ctx.fillRect(x - hw, top, hw * 2, h); ctx.fillStyle = A.plankDark; for (let k = 1; k < C.planks; k++) ctx.fillRect(x - hw + hw * 2 * k / C.planks - line * .3, top, Math.max(1, line * .6), h);
    ctx.fillRect(x - hw, top + h * C.rail, hw * 2, Math.max(1, s * .04)); ctx.fillStyle = "rgba(255,255,255,.12)"; ctx.fillRect(x - hw, top, hw * .35, h); ctx.fillStyle = "rgba(0,0,0,.3)"; ctx.fillRect(x - hw, y - s * .05, hw * 2, s * .05);
    ctx.strokeStyle = A.timberDark; ctx.lineWidth = line; ctx.strokeRect(x - hw, top, hw * 2, h);
    // the chimney behind the roof, its smoke; the slate roof (a gable, its ridge lit)
    const [chx, chw, chh] = C.chimney, rh = C.roof * s, ev = C.eave * s; ctx.fillStyle = A.stoneDark; ctx.fillRect(x + chx * s, top - rh - chh * s * .3, chw * s * 2, chh * s); ctx.strokeStyle = A.outline; ctx.strokeRect(x + chx * s, top - rh - chh * s * .3, chw * s * 2, chh * s);
    if (!reduce) for (let i = 0; i < 2; i++) { const t = (now / 1400 + i * .5) % 1; ctx.fillStyle = A.smoke + (.45 * (1 - t)) + ")"; ctx.beginPath(); ctx.arc(x + (chx + chw) * s + t * s * .2, top - rh - chh * s * .3 - t * s * .45, s * (.07 + .1 * t), 0, TAU); ctx.fill(); }
    ctx.beginPath(); ctx.moveTo(x - hw - ev, top + ev * .3); ctx.lineTo(x, top - rh); ctx.lineTo(x + hw + ev, top + ev * .3); ctx.closePath(); ctx.fillStyle = A.slate; ctx.fill(); ctx.strokeStyle = A.outline; ctx.stroke();
    ctx.strokeStyle = A.slateLight; ctx.lineWidth = Math.max(1, s * .025); for (let k = 1; k <= 2; k++) { const f = k / 3; ctx.beginPath(); ctx.moveTo(x - (hw + ev) * (1 - f), top + ev * .3 - (rh + ev * .3) * f); ctx.lineTo(x + (hw + ev) * (1 - f), top + ev * .3 - (rh + ev * .3) * f); ctx.stroke(); }
    // its door, arched and lit within (a worker in it as the next comes out), a striped board over it; a lit window
    const [dw, dh] = C.door, fx = x + C.doorAt * s, dhw = dw * s, bot = y - s * .02, dtop = bot - dh * s;
    ctx.fillStyle = A.slit; ctx.beginPath(); ctx.moveTo(fx - dhw, bot); ctx.lineTo(fx - dhw, dtop + dhw); ctx.arc(fx, dtop + dhw, dhw, Math.PI, TAU); ctx.lineTo(fx + dhw, bot); ctx.closePath(); ctx.fill();
    ctx.fillStyle = `rgba(255,190,90,${glow * .75})`; ctx.fillRect(fx - dhw * .7, dtop + dhw * .9, dhw * 1.4, bot - dtop - dhw); ctx.strokeStyle = A.timberDark; ctx.lineWidth = line; ctx.stroke();
    if (W.next < .9 && W.made < WALL.hive.total) worker(ctx, fx, bot, s * .8, 0, false);
    ctx.fillStyle = A.hat; ctx.fillRect(fx - dhw * 1.5, dtop - C.board * s * 1.4, dhw * 3, C.board * s); ctx.fillStyle = A.bandDark; for (let k = 0; k < 4; k++) ctx.fillRect(fx - dhw * 1.4 + k * dhw * .8, dtop - C.board * s * 1.4, dhw * .35, C.board * s);
    const [ww, wh] = C.window, wx = x + C.windowAt * s; ctx.fillStyle = `rgba(255,200,110,${glow})`; ctx.fillRect(wx - ww * s / 2, top + h * .18, ww * s, wh * s); ctx.strokeStyle = A.timberDark; ctx.lineWidth = line; ctx.strokeRect(wx - ww * s / 2, top + h * .18, ww * s, wh * s);
    ctx.beginPath(); ctx.moveTo(wx, top + h * .18); ctx.lineTo(wx, top + h * .18 + wh * s); ctx.stroke(); }
  else if (W.kind === "pillbox") { const H = T.helm, r = H.r * s, lit = W.next < .35 && (reduce || Math.sin(now / 40) > 0);
    ctx.beginPath(); ctx.ellipse(x, y, r, r * .9, 0, Math.PI, TAU); ctx.lineTo(x + r, y); ctx.closePath(); ctx.fillStyle = A.iron; ctx.fill(); ctx.strokeStyle = A.outline; ctx.lineWidth = line; ctx.stroke();
    ctx.fillStyle = "rgba(255,255,255,.16)"; ctx.beginPath(); ctx.ellipse(x - r * .3, y - r * .5, r * .35, r * .18, -.4, 0, TAU); ctx.fill();
    ctx.fillStyle = A.slit; ctx.fillRect(x - r * .7, y - r * .45, r * 1.4, Math.max(2, s * .07)); ctx.fillStyle = lit ? A.boltHead : A.lamp; ctx.beginPath(); ctx.arc(x, y - r * .45 + s * .035, s * H.eye, 0, TAU); ctx.fill(); }
  ctx.restore();
}
// ---------------------------------------------------------------- its ground
export function drawWallGround(ctx, e, s, now, opts = {}) {
  const F = e?.wallFx; if (!F || e.kind !== WALL_KIND) return false;
  const A = WALL_ART, D = WALL_DANGER, quiet = !!opts.quiet, px = (x) => (x + .5) * s, py = (y) => (y + .62) * s, pulse = quiet ? .8 : .7 + .3 * Math.sin(now / 110);
  ctx.save();
  for (const q of F.patches) { if (!q.on) continue; const fade = Math.min(1, (q.life - q.t) / .6), x = px(q.x), y = py(q.y);
    ctx.globalAlpha = .75 * fade; ctx.fillStyle = A.mortarWet; ctx.beginPath(); ctx.ellipse(x, y, q.r * s, q.r * s * .62, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = A.mortar; for (let i = 0; i < 3; i++) { const a = i * 2.1 + q.x; ctx.beginPath(); ctx.ellipse(x + Math.cos(a) * q.r * s * .45, y + Math.sin(a) * q.r * s * .3, q.r * s * .22, q.r * s * .14, a, 0, TAU); ctx.fill(); }
    ctx.globalAlpha = 1; }
  for (const q of F.marks) { if (!q.on) continue; const k = q.total > 0 ? 1 - q.warn / q.total : 1, live = q.warn > 0;
    ctx.fillStyle = live ? D.fill : D.fillStrong; ctx.strokeStyle = D.edge; ctx.lineWidth = Math.max(1, s * .05); ctx.globalAlpha = live ? pulse : 1;
    if (q.kind === "cell") { const x = q.x * s, y = (q.y + .12) * s; ctx.fillRect(x + s * .06, y + s * .06, s * .88, s * .88); ctx.strokeRect(x + s * .06, y + s * .06, s * .88, s * .88); ctx.fillStyle = D.fillStrong; ctx.fillRect(x + s * .06, y + s * .06 + s * .88 * (1 - k), s * .88, s * .88 * k); }
    else if (q.kind === "floor") { const h = q.r + .5, x = (q.x - h + .5) * s, y = (q.y - h + .62) * s, w = h * 2 * s; ctx.fillRect(x, y, w, w); ctx.strokeRect(x, y, w, w); ctx.fillStyle = D.fillStrong; const g = w * k / 2; ctx.fillRect(x + w / 2 - g, y + w / 2 - g, g * 2, g * 2); }
    else if (q.kind === "ring" || q.kind === "drop") { ctx.beginPath(); ctx.ellipse(px(q.x), py(q.y), q.r * s, q.r * s * .62, 0, 0, TAU); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.ellipse(px(q.x), py(q.y), q.r * s * k, q.r * s * .62 * k, 0, 0, TAU); ctx.fillStyle = D.fillStrong; ctx.fill(); }
    else if (q.kind === "lane") { const a = Math.atan2(q.ay, q.ax); ctx.save(); ctx.translate(px(q.x), py(q.y)); ctx.rotate(a); ctx.fillRect(0, -q.w * s, q.len * s, q.w * s * 2); ctx.strokeRect(0, -q.w * s, q.len * s, q.w * s * 2); ctx.fillStyle = D.fillStrong; ctx.fillRect(0, -q.w * s, q.len * s * k, q.w * s * 2); ctx.restore(); }
    else if (q.kind === "arc") { const a = Math.atan2(q.ay, q.ax); ctx.beginPath(); ctx.moveTo(px(q.x), py(q.y)); ctx.arc(px(q.x), py(q.y), q.r * s, a - q.w, a + q.w); ctx.closePath(); ctx.fill(); ctx.stroke(); }
    ctx.globalAlpha = 1; }
  if (!opts.bare) drawWorks(ctx, e, s, now, quiet); // its stonework (in Close View the scene's own stone stands there)
  // every charge's blast ring while it burns: faint while a proximity charge waits armed, then filling to the edge as the fuse runs out
  for (const q of F.blasts) { if (!q.on || q.air > 0) continue; const x = px(q.x), y = py(q.y), R = q.r * s;
    if (!q.lit) { if (q.t < q.arm) continue; ctx.globalAlpha = .35; ctx.strokeStyle = D.edge; ctx.lineWidth = Math.max(1, s * .03); ctx.setLineDash?.([s * .15, s * .15]); ctx.beginPath(); ctx.ellipse(x, y, WALL.demo.prox.trip * s, WALL.demo.prox.trip * s * .62, 0, 0, TAU); ctx.stroke(); ctx.setLineDash?.([]); ctx.globalAlpha = 1; continue; }
    if (q.kind === "timed" && q.warn > WALL.demo.timed.show) continue;
    const k = q.total > 0 ? 1 - Math.max(0, q.warn) / Math.min(q.total, q.kind === "timed" ? WALL.demo.timed.show : q.total) : 1, beat = quiet ? .8 : .65 + .35 * Math.sin(now / (q.warn < .6 ? 40 : 90));
    ctx.globalAlpha = beat; ctx.fillStyle = D.fill; ctx.strokeStyle = D.edge; ctx.lineWidth = Math.max(1.5, s * .06); ctx.beginPath(); ctx.ellipse(x, y, R, R * .62, 0, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = D.fillStrong; ctx.beginPath(); ctx.ellipse(x, y, R * Math.max(0, Math.min(1, k)), R * .62 * Math.max(0, Math.min(1, k)), 0, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
    if (q.kind === "sticky" || q.kind === "grenade" || q.kind === "shell") { ctx.fillStyle = A.bandDark; ctx.beginPath(); ctx.arc(x, y - s * .2, s * .12, 0, TAU); ctx.fill(); ctx.fillStyle = q.warn < .6 && !quiet && Math.sin(now / 30) > 0 ? "#ff4a3a" : A.band; ctx.beginPath(); ctx.arc(x, y - s * .25, s * .05, 0, TAU); ctx.fill(); } }
  for (const q of F.bolts) { if (!q.on) continue; const x = px(q.x), y = py(q.y) - s * .35, m = Math.hypot(q.vx, q.vy) || 1, ux = q.vx / m, uy = q.vy / m;
    ctx.strokeStyle = q.shot ? A.spark + ".9)" : A.bolt; ctx.lineWidth = Math.max(1.5, s * .05); ctx.beginPath(); ctx.moveTo(x - ux * s * (q.shot ? .3 : .45), y - uy * s * (q.shot ? .3 : .45)); ctx.lineTo(x, y); ctx.stroke(); ctx.fillStyle = A.boltHead; ctx.beginPath(); ctx.arc(x, y, Math.max(1.5, s * .05), 0, TAU); ctx.fill(); }
  for (const q of F.stones) { if (!q.on) continue; const k = Math.min(1, q.t / q.life), x = px(q.x0 + (q.x1 - q.x0) * k), y = py(q.y0 + (q.y1 - q.y0) * k) - Math.sin(Math.PI * k) * q.h * s, w = s * (q.big ? .55 : .26);
    ctx.fillStyle = A.shadow; ctx.beginPath(); ctx.ellipse(x, py(q.y0 + (q.y1 - q.y0) * k), w * .5, w * .2, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = A.stone; ctx.fillRect(x - w / 2, y - w / 2, w, w * .7); ctx.fillStyle = A.stoneLight; ctx.fillRect(x - w / 2, y - w / 2, w, w * .2); ctx.strokeStyle = A.stoneEdge; ctx.lineWidth = 1; ctx.strokeRect(x - w / 2, y - w / 2, w, w * .7); }
  for (const q of F.bursts) { if (!q.on) continue; const k = q.t / q.life, x = px(q.x), y = py(q.y); ctx.globalAlpha = 1 - k;
    if (q.kind === 1) { ctx.strokeStyle = A.stoneLight; ctx.lineWidth = Math.max(1, s * .04); for (let i = 0; i < 5; i++) { const a = i * 1.26; ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * q.r * s * k * .3, y + Math.sin(a) * q.r * s * k * .2); ctx.lineTo(x + Math.cos(a) * q.r * s * k, y + Math.sin(a) * q.r * s * k * .62); ctx.stroke(); } }
    else if (q.kind === 3) { // a blast: a white-hot core, an orange ring, smoke, chips flung out
      ctx.fillStyle = A.blast + (.85 * (1 - k)) + ")"; ctx.beginPath(); ctx.ellipse(x, y - s * .2, q.r * s * (.35 + .75 * k), q.r * s * .62 * (.35 + .75 * k), 0, 0, TAU); ctx.fill();
      if (k < .35) { ctx.fillStyle = "rgba(255,245,210,.9)"; ctx.beginPath(); ctx.arc(x, y - s * .25, q.r * s * .35 * (1 - k * 2), 0, TAU); ctx.fill(); }
      ctx.fillStyle = A.smoke + (.5 * (1 - k)) + ")"; ctx.beginPath(); ctx.arc(x, y - s * (.4 + k * .8), q.r * s * (.3 + .4 * k), 0, TAU); ctx.fill();
      ctx.fillStyle = A.stoneDark; for (let i = 0; i < 6; i++) { const a = i * 1.05 + .4; ctx.fillRect(x + Math.cos(a) * q.r * s * k * 1.1, y - s * .2 + Math.sin(a) * q.r * s * k * .7 - Math.sin(Math.PI * k) * s * .5, s * .08, s * .08); } }
    else if (q.kind === 4) { ctx.fillStyle = A.dust + (.8 * (1 - k)) + ")"; for (let i = 0; i < 5; i++) { const a = i * 1.26; ctx.beginPath(); ctx.arc(x + Math.cos(a) * q.r * s * k * .6, y - s * .2 - k * s * .4 + Math.sin(a) * q.r * s * k * .2, s * .07 * (1 - k * .5), 0, TAU); ctx.fill(); } }
    else { ctx.strokeStyle = q.kind === 2 ? A.mortar : A.dust + ".8)"; ctx.lineWidth = Math.max(1.5, s * .07 * (1 - k)); ctx.beginPath(); ctx.ellipse(x, y, q.r * s * (.4 + .6 * k), q.r * s * .62 * (.4 + .6 * k), 0, 0, TAU); ctx.stroke(); }
    ctx.globalAlpha = 1; }
  ctx.restore(); return true;
}
