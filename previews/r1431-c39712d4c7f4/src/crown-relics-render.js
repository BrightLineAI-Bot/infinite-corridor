// The great tree's crown relics in the standard view (Tim, 2026-12-24: "not beautiful ornate doors or things that speak of a
// civilization that has come and gone... flat things that are ephemeral, and you can't really see them"). The same three things as
// Close View's models (close-view-crown-relics.ts), drawn in the game's flat-fill style, each with a silhouette that reads at a
// glance, an ornamental frame and its own glow: the Sky Gate (a ring of old stone on two pillars, a veil of sky light in it), the
// Star Door (a trilithon of dark stone, its opening full of stars), and the Reliquary of Divine Viscera (a plinth, a gilt bowl and
// bone ribs round a beating heart). The renderer lifts each to the crown's height as before (its object draw, groundLift); these
// only paint, round the tile's bottom middle. `still` (reduced motion or safe mode): nothing turns, twinkles or beats.
// Presentation only: nothing here reads or writes the game.
const f = Object.freeze;
export const CROWN_RELIC_DRAW = f({
  sky: f({ stone: "#a89d86", hi: "#cfc4aa", dark: "#6e6555", lip: "#4f483d", bronze: "#b08a3e", bark: "#4e3320", moss: "#5f7f3a",
    rim: "#86bfe8", mid: "#c4e5fb", core: "#ffffff", rune: "#9fe4ff", seal: "#6d675c", sealRune: "#8a96a2", glow: "160,215,255" }),
  star: f({ stone: "#5e5866", hi: "#7d7588", dark: "#3c3742", void: "#0b0e11" /* the Starfield door's dark since release 631 */, star: "#fff0c4", blue: "#bfd8ff", rune: "#c58cff", bark: "#3f2a18", seal: "#4a4552", glow: "190,150,255" }),
  reliquary: f({ stone: "#bdb6c9", hi: "#ece6f6", dark: "#7d768a", gilt: "#c8a046", giltHi: "#f0d27a", bowl: "#2a0d16", bone: "#ece4d0", heart: "#9e1f33", heartHi: "#d84a5e", vessel: "#6e1424", vein: "#ff8aa0", glow: "255,110,120" }),
  spent: f({ stone: "#a9a3b2", hi: "#c4bfcc", dark: "#6f6a78", gilt: "#7a6638", giltHi: "#9a8450", bowl: "#0b0608", bone: "#bdb3a0", vein: "#4a1a24" }),
  rest: f({ stone: "#8a8272", hi: "#a39a88", dark: "#5e574b", moss: "#3f5f2c", rune: "#6f7a66", glow: "#9dffae", glowRgb: "157,255,174" }),
  turnMs: 9000, beatMs: 1600,
});
const TAU = Math.PI * 2;
function glow(ctx, x, y, r, rgb, a) { const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(1, `rgba(${rgb},0)`); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); }
function diamond(ctx, x, y, w, h, col) { ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x, y - h); ctx.lineTo(x + w, y); ctx.lineTo(x, y + h); ctx.lineTo(x - w, y); ctx.closePath(); ctx.fill(); }
// a squared pillar: its lit left face, its body, its shadowed right edge
function pillar(ctx, x, top, w, bot, body, hi, dark) { ctx.fillStyle = body; ctx.fillRect(x - w / 2, top, w, bot - top); ctx.fillStyle = hi; ctx.fillRect(x - w / 2, top, w * .24, bot - top); ctx.fillStyle = dark; ctx.fillRect(x + w / 2 - w * .2, top, w * .2, bot - top); }

// A great tree's crown door (renderer.ts drawCanopyGate): by where it leads, open or sealed.
export function drawCrownDoor(ctx, o, s, now, still = false) {
  if (o?.dest === "starfield") drawStarDoor(ctx, o, s, now, still); else drawSkyGate(ctx, o, s, now, still);
}
function drawSkyGate(ctx, o, s, now, still) {
  const D = CROWN_RELIC_DRAW.sky, cx = (o.x + .5) * s, base = (o.y + .9) * s, open = o.state === "open", t = still ? 0 : now / CROWN_RELIC_DRAW.turnMs * TAU;
  const R = s * .44, cy = base - s * 1.22, px = s * .4, pw = s * .17;
  ctx.save(); ctx.lineJoin = "round"; ctx.lineCap = "round";
  ctx.fillStyle = "#00000050"; ctx.beginPath(); ctx.ellipse(cx, base, s * .62, s * .14, 0, 0, TAU); ctx.fill();
  if (open) glow(ctx, cx, cy, s * 1.05, D.glow, .32);
  ctx.fillStyle = D.dark; ctx.fillRect(cx - s * .6, base - s * .12, s * 1.2, s * .12); ctx.fillStyle = D.stone; ctx.fillRect(cx - s * .52, base - s * .2, s * 1.04, s * .09); ctx.fillStyle = D.hi; ctx.fillRect(cx - s * .52, base - s * .2, s * 1.04, s * .025); // the stepped plinth
  for (const k of [-1, 1]) { const x = cx + k * px; pillar(ctx, x, cy + R * .45, pw, base - s * .19, D.stone, D.hi, D.dark); ctx.fillStyle = D.bronze; ctx.fillRect(x - pw * .6, base - s * .62, pw * 1.2, s * .05); ctx.fillStyle = D.hi; ctx.fillRect(x - pw * .65, cy + R * .4, pw * 1.3, s * .07); } // pillars, bronze bands, caps
  // the veil: sky at its rim to white at its heart, wisps turning in it; sealed, a stone disc
  ctx.beginPath(); ctx.arc(cx, cy, R * .9, 0, TAU);
  if (open) { const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * .9); g.addColorStop(0, D.core); g.addColorStop(.45, D.mid); g.addColorStop(1, D.rim); ctx.fillStyle = g; ctx.fill();
    ctx.save(); ctx.clip(); ctx.strokeStyle = "#ffffffcc"; ctx.lineWidth = Math.max(1, s * .045); for (let k = 0; k < 3; k++) { const a = t + k / 3 * TAU; ctx.beginPath(); ctx.arc(cx, cy, R * (.55 + .12 * k), a, a + 1.1); ctx.stroke(); } ctx.restore(); }
  else { ctx.fillStyle = D.seal; ctx.fill(); ctx.fillStyle = D.dark; ctx.beginPath(); ctx.arc(cx, cy, R * .4, 0, TAU); ctx.fill(); }
  ctx.strokeStyle = D.lip; ctx.lineWidth = Math.max(1.5, s * .07); ctx.beginPath(); ctx.arc(cx, cy, R * .93, 0, TAU); ctx.stroke(); // the inner lip
  ctx.strokeStyle = D.stone; ctx.lineWidth = Math.max(2, s * .13); ctx.beginPath(); ctx.arc(cx, cy, R * 1.04, 0, TAU); ctx.stroke(); // the ring
  ctx.strokeStyle = D.hi; ctx.lineWidth = Math.max(1, s * .035); ctx.beginPath(); ctx.arc(cx, cy, R * 1.1, Math.PI * 1.05, Math.PI * 1.7); ctx.stroke(); // its lit shoulder
  ctx.fillStyle = D.hi; ctx.beginPath(); ctx.moveTo(cx - s * .1, cy - R * 1.02); ctx.lineTo(cx + s * .1, cy - R * 1.02); ctx.lineTo(cx + s * .07, cy - R * 1.32); ctx.lineTo(cx - s * .07, cy - R * 1.32); ctx.closePath(); ctx.fill(); // the keystone
  for (let k = 0; k < 6; k++) { const a = (k + .5) / 6 * TAU; diamond(ctx, cx + Math.cos(a) * R * 1.04, cy + Math.sin(a) * R * 1.04, s * .03, s * .055, open ? D.rune : D.sealRune); } // the runes round the ring
  ctx.strokeStyle = D.bark; ctx.lineWidth = Math.max(1.5, s * .06); // bark grown up a pillar and over the ring's shoulder
  ctx.beginPath(); ctx.moveTo(cx - px - pw * .5, base - s * .2); ctx.quadraticCurveTo(cx - px + pw * .7, base - s * .55, cx - px - pw * .3, cy + R * .6); ctx.quadraticCurveTo(cx - R * 1.1, cy - R * .4, cx - s * .12, cy - R * 1.15); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx + px + pw * .5, base - s * .2); ctx.quadraticCurveTo(cx + px - pw * .8, base - s * .7, cx + px + pw * .2, cy + R * .7); ctx.stroke();
  ctx.fillStyle = D.moss; for (const [dx, dy, r] of [[-.5, -.2, .09], [.46, -.19, .07], [-.38, -1.0, .05]]) { ctx.beginPath(); ctx.ellipse(cx + dx * s, base + dy * s, s * r, s * r * .6, 0, 0, TAU); ctx.fill(); }
  ctx.restore();
}
function drawStarDoor(ctx, o, s, now, still) {
  const D = CROWN_RELIC_DRAW.star, cx = (o.x + .5) * s, base = (o.y + .9) * s, open = o.state === "open", t = still ? 0 : now / CROWN_RELIC_DRAW.turnMs * TAU;
  const px = s * .34, pw = s * .2, a = s * .23, top = base - s * 1.12, lin = base - s * 1.24;
  ctx.save(); ctx.lineJoin = "round"; ctx.lineCap = "round";
  ctx.fillStyle = "#00000055"; ctx.beginPath(); ctx.ellipse(cx, base, s * .58, s * .14, 0, 0, TAU); ctx.fill();
  if (open) glow(ctx, cx, base - s * .62, s * .9, D.glow, .28);
  // the opening: the dark, full of stars, a few turning about its middle; sealed, a slab
  ctx.fillStyle = open ? D.void : D.seal; ctx.beginPath(); ctx.rect(cx - a, top, a * 2, base - top - s * .04); ctx.fill();
  if (open) { ctx.save(); ctx.beginPath(); ctx.rect(cx - a, top, a * 2, base - top); ctx.clip();
    for (let i = 0; i < 9; i++) { const u = ((i * 37) % 9) / 9, v = ((i * 53) % 9) / 9, tw = still ? 1 : .6 + .4 * Math.sin(now / 500 + i * 2.1); ctx.globalAlpha = tw; ctx.fillStyle = i % 3 ? D.star : D.blue; ctx.fillRect(cx - a + u * a * 2, top + v * (base - top - s * .1), Math.max(1, s * .035), Math.max(1, s * .035)); }
    ctx.globalAlpha = 1; for (let i = 0; i < 5; i++) { const ang = t + i / 5 * TAU, r = s * (.06 + .03 * i); diamond(ctx, cx + Math.cos(ang) * r, base - s * .58 + Math.sin(ang) * r * 1.4, s * .025, s * .045, D.blue); } ctx.restore(); }
  else diamond(ctx, cx, base - s * .7, s * .06, s * .11, D.hi);
  ctx.fillStyle = D.hi; ctx.fillRect(cx - s * .55, base - s * .06, s * 1.1, s * .06); // the threshold
  for (const k of [-1, 1]) { const x = cx + k * px; pillar(ctx, x, top, pw, base - s * .06, D.stone, D.hi, D.dark); ctx.fillStyle = D.hi; ctx.fillRect(x - pw * .65, base - s * .2, pw * 1.3, s * .14); ctx.fillRect(x - pw * .62, top, pw * 1.24, s * .06); // plinths and capitals
    for (let i = 0; i < 3; i++) diamond(ctx, x, base - s * (.36 + i * .22), s * .025, s * .04, open ? D.rune : D.dark); } // runes down each pillar
  ctx.fillStyle = D.stone; ctx.fillRect(cx - s * .56, lin, s * 1.12, s * .16); ctx.fillStyle = D.hi; ctx.fillRect(cx - s * .6, lin - s * .05, s * 1.2, s * .05); // the lintel, its cornice
  ctx.fillStyle = D.stone; ctx.fillRect(cx - s * .38, lin - s * .13, s * .76, s * .08); ctx.fillStyle = D.hi; ctx.fillRect(cx - s * .22, lin - s * .21, s * .44, s * .08); // the stepped crest
  ctx.fillStyle = D.dark; ctx.fillRect(cx - s * .56, lin + s * .13, s * 1.12, s * .03);
  diamond(ctx, cx, lin + s * .08, s * .05, s * .1, open ? D.rune : D.dark); diamond(ctx, cx, lin + s * .08, s * .11, s * .03, open ? D.rune : D.dark); // the star in the lintel
  ctx.strokeStyle = D.bark; ctx.lineWidth = Math.max(1.5, s * .06); // roots wrapped round the pillars and spilling off the lintel
  for (const k of [-1, 1]) { const x = cx + k * px; ctx.beginPath(); ctx.moveTo(x + k * pw * .55, base - s * .05); ctx.lineTo(x + k * pw * .05, base - s * .25); ctx.lineTo(x + k * pw * .5, base - s * .5); ctx.lineTo(x - k * pw * .1, base - s * .78); ctx.lineTo(x + k * pw * .45, top + s * .05); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx + k * s * .2, lin - s * .02); ctx.quadraticCurveTo(cx + k * s * .62, lin - s * .02, cx + k * s * .6, lin + s * .5); ctx.stroke(); }
  ctx.restore();
}
// The bloom of Divine Viscera on a risen rite tree's crown, as its reliquary (renderer.ts, the visceraBloom object).
export function drawVisceraReliquary(ctx, o, s, now, still = false) {
  const spent = o?.state === "spent", D = spent ? CROWN_RELIC_DRAW.spent : CROWN_RELIC_DRAW.reliquary, cx = (o.x + .5) * s, base = (o.y + .82) * s, bt = still ? 0 : (now % CROWN_RELIC_DRAW.beatMs) / CROWN_RELIC_DRAW.beatMs, beat = 1 + .06 * (Math.exp(-Math.pow((bt - .1) / .06, 2)) + .6 * Math.exp(-Math.pow((bt - .3) / .06, 2)));
  ctx.save(); ctx.lineCap = "round";
  ctx.fillStyle = "#00000050"; ctx.beginPath(); ctx.ellipse(cx, base, s * .46, s * .14, 0, 0, TAU); ctx.fill();
  if (!spent) glow(ctx, cx, base - s * 1.0, s * .75, D.glow, .32 + .1 * (beat - 1) / .06); // a gathered one (spent): no glow, no heart, a rib snapped, the veins dark
  // the stepped plinth (two octagonal steps), the waisted stem with its lit veins, the gilt bowl
  ctx.fillStyle = D.dark; ctx.fillRect(cx - s * .42, base - s * .14, s * .84, s * .1); ctx.fillStyle = D.stone; ctx.beginPath(); ctx.ellipse(cx, base - s * .14, s * .42, s * .12, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = D.dark; ctx.fillRect(cx - s * .32, base - s * .26, s * .64, s * .1); ctx.fillStyle = D.hi; ctx.beginPath(); ctx.ellipse(cx, base - s * .26, s * .32, s * .09, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = D.stone; ctx.beginPath(); ctx.moveTo(cx - s * .13, base - s * .27); ctx.quadraticCurveTo(cx - s * .04, base - s * .5, cx - s * .14, base - s * .7); ctx.lineTo(cx + s * .14, base - s * .7); ctx.quadraticCurveTo(cx + s * .04, base - s * .5, cx + s * .13, base - s * .27); ctx.closePath(); ctx.fill();
  ctx.fillStyle = D.hi; ctx.fillRect(cx - s * .1, base - s * .66, s * .04, s * .36);
  ctx.strokeStyle = D.vein; ctx.lineWidth = Math.max(1, s * .025); for (const k of [-1, 1]) { ctx.beginPath(); ctx.moveTo(cx + k * s * .1, base - s * .68); ctx.quadraticCurveTo(cx + k * s * .02, base - s * .5, cx + k * s * .08, base - s * .3); ctx.stroke(); }
  ctx.fillStyle = D.gilt; ctx.beginPath(); ctx.moveTo(cx - s * .3, base - s * .8); ctx.quadraticCurveTo(cx, base - s * .6, cx + s * .3, base - s * .8); ctx.closePath(); ctx.fill(); ctx.beginPath(); ctx.ellipse(cx, base - s * .8, s * .3, s * .07, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = D.bowl; ctx.beginPath(); ctx.ellipse(cx, base - s * .8, s * .25, s * .05, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = D.giltHi; ctx.lineWidth = Math.max(1, s * .025); ctx.beginPath(); ctx.ellipse(cx, base - s * .8, s * .3, s * .07, 0, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
  // the back ribs, the heart, then the front ribs (bone curling up and in round it)
  const rib = (k, back) => { ctx.strokeStyle = back ? "#b9b09c" : D.bone; ctx.lineWidth = Math.max(1.5, s * (back ? .035 : .045)); ctx.beginPath(); ctx.moveTo(cx + k * s * .26, base - s * .82); ctx.quadraticCurveTo(cx + k * s * .38, base - s * 1.2, cx + k * s * .08, base - s * 1.45); ctx.stroke(); };
  rib(-.55, true); rib(.55, true);
  if (spent) { rib(-1, false); ctx.strokeStyle = D.bone; ctx.lineWidth = Math.max(1.5, s * .045); ctx.beginPath(); ctx.moveTo(cx + s * .26, base - s * .82); ctx.quadraticCurveTo(cx + s * .34, base - s * .98, cx + s * .3, base - s * 1.08); ctx.stroke(); ctx.restore(); return; }
  const hy = base - s * 1.08, r = s * .17 * beat;
  ctx.fillStyle = D.vessel; ctx.fillRect(cx - s * .05, hy - r * 1.35, s * .045, r * .6); ctx.fillRect(cx + s * .03, hy - r * 1.25, s * .04, r * .5);
  ctx.fillStyle = D.heart; ctx.beginPath(); ctx.ellipse(cx, hy, r, r * 1.08, 0, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.ellipse(cx - r * .45, hy - r * .55, r * .55, r * .5, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = D.heartHi; ctx.beginPath(); ctx.ellipse(cx - r * .4, hy - r * .35, r * .32, r * .26, -.5, 0, TAU); ctx.fill();
  ctx.strokeStyle = D.vein; ctx.lineWidth = Math.max(1, s * .022); ctx.beginPath(); ctx.moveTo(cx + r * .2, hy - r * .8); ctx.quadraticCurveTo(cx + r * .7, hy, cx + r * .1, hy + r * .9); ctx.moveTo(cx - r * .3, hy + r * .1); ctx.quadraticCurveTo(cx, hy + r * .5, cx - r * .1, hy + r * .95); ctx.stroke();
  rib(-1, false); rib(1, false);
  ctx.restore();
}
// A great tree's Crown Rest (renderer.ts, the crownRest object; not a keep's): a sunken ring of carved stone round a mossy floor, six
// worn standing stones on it; `lit` (the active rest point): its runes glow and a mote hangs over each stone. A rite tree's reliquary
// stands in its middle (drawn after it). `still`: the motes and glow hold.
export function drawCrownRest(ctx, o, s, now, lit = false, still = false) {
  const D = CROWN_RELIC_DRAW.rest, cx = (o.x + .5) * s, cy = (o.y + .74) * s, rx = s * .5, ry = s * .22, pulse = still ? .8 : .6 + .4 * Math.sin(now / 520);
  const stone = (k, front) => { const a = k / 6 * TAU + TAU / 12, sy = Math.sin(a); if ((sy > 0) !== front) return; const x = cx + Math.cos(a) * rx * .9, y = cy + sy * ry * .9, h = s * (.26 + .06 * (k % 3)), w = s * .09;
    ctx.fillStyle = k % 2 ? D.stone : D.hi; ctx.beginPath(); ctx.moveTo(x - w / 2, y); ctx.lineTo(x - w * .4, y - h); ctx.lineTo(x + w * .3, y - h - s * .03); ctx.lineTo(x + w / 2, y); ctx.closePath(); ctx.fill();
    ctx.fillStyle = D.dark; ctx.fillRect(x + w * .25, y - h, w * .2, h); diamond(ctx, x, y - h * .55, s * .02, s * .04, lit ? D.glow : D.rune);
    if (lit) { ctx.globalAlpha = pulse; diamond(ctx, x, y - h - s * .14, s * .03, s * .03, D.glow); ctx.globalAlpha = 1; } };
  ctx.save();
  if (lit) glow(ctx, cx, cy, s * .7, D.glowRgb, .25 * pulse);
  for (let k = 0; k < 6; k++) stone(k, false); // the stones behind the ring
  ctx.fillStyle = D.dark; ctx.beginPath(); ctx.ellipse(cx, cy + s * .05, rx, ry, 0, 0, TAU); ctx.fill(); // its side
  ctx.fillStyle = D.hi; ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, TAU); ctx.fill(); // its top
  ctx.fillStyle = D.moss; ctx.beginPath(); ctx.ellipse(cx, cy + s * .01, rx * .78, ry * .74, 0, 0, TAU); ctx.fill(); // the sunken floor
  for (let k = 0; k < 12; k++) { const a = (k + .5) / 12 * TAU; diamond(ctx, cx + Math.cos(a) * rx * .89, cy + Math.sin(a) * ry * .89, s * .018, s * .012, lit ? D.glow : D.rune); } // runes round the ring
  for (let k = 0; k < 6; k++) stone(k, true); // the stones in front
  ctx.restore();
}
