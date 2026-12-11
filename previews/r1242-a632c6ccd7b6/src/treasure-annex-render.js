// Treasure annexes, drawn (treasure-annex.ts): the shrine's tiles, its lamps and altar, and the waking's bloom. Three styles
// (ember, verdigris, moonstone), each a small palette (ANNEX_PAINT). Everything is drawn with fixed strings and arcs: no gradients
// or objects made per frame. The bloom's motes come from a fixed pool made once (MOTES).
import { BLOOM, TURNING, NECRO_GATE, EYE_WALL, turningLevel, turningHash, turningGilt } from './treasure-annex-state.js?v=r1242-a632c6ccd7b6';
import { dungeonTileVisibility } from './dungeon-framework.js?v=r1242-a632c6ccd7b6';

export const ANNEX_PAINT = Object.freeze({
  ember: Object.freeze({ floor: ['#5c4630', '#634c35'], line: '#2a1d12', inlay: '#a27a3e', accent: '#e8b456', glow: '#ffd27a', wall: ['#3b2c20', '#46352a'], course: '#1f160f', void: '#0c0705', mote: '#ffcf6a', stone: '#9a8160', robe: '#b59c78', shade: '#00000055' }),
  verdigris: Object.freeze({ floor: ['#3b5249', '#41584f'], line: '#16231e', inlay: '#5d9a83', accent: '#86dcb8', glow: '#a8f5d6', wall: ['#22322c', '#2b3e37'], course: '#111b17', void: '#040b09', mote: '#9ff0cf', stone: '#7a978a', robe: '#93b2a4', shade: '#00000055' }),
  moonstone: Object.freeze({ floor: ['#4d485f', '#544e67'], line: '#1f1c2b', inlay: '#8f80c0', accent: '#cdbcff', glow: '#e8deff', wall: ['#2b2737', '#353043'], course: '#16131e', void: '#06050c', mote: '#e4d9ff', stone: '#9690b2', robe: '#b4aed0', shade: '#00000055' }),
});
const paint = (style) => ANNEX_PAINT[style] || ANNEX_PAINT.ember;
// The coffin doors (Tim, 2026-12-09: "The treasure annex doors could be open coffins that have pristine watcher symbols", and
// "The symbols could be illuminated within a dark coffin"). A woken annex's doorways (every annexArch: the door in the crossing's
// wall, the veil's arch, and the lamp gate once it lets go) are upright sarcophagi standing open, their lids swung aside: a dark
// lacquered case, and inside it the Watcher's sigil (watcher.ts; drawn as landscape-render.ts watcherSigil draws it), clean and
// lit, the only light in it. Presentation only: the tiles, the plan and the save are untouched. In tiles: the case's outline,
// frontal (`foot`, `shoulder`, `head` half widths at the foot, the shoulders and the head; `shoulderAt` the shoulders' share of
// `height`), the rim's thickness, and the lid's lean. The sigil breathes over `pulseMs` (steady under reduced motion).
export const ANNEX_COFFIN = Object.freeze({
  height: 1.5, foot: .24, shoulder: .4, head: .28, shoulderAt: .66, rim: .07, base: .92, lid: Object.freeze({ lean: .3, at: .64 }),
  shell: '#16131c', edge: '#2e2839', inner: '#060509', lidFace: '#1c1824', carve: '#3b334a',
  sigil: '#f1e9ff', halo: '#b38cff', pool: '#9b7be4', pulseMs: 2800, sigilSize: .11,
});
// The necropolis gate (NECRO_GATE; Tim, 2026-12-10: "a gate to a tomb... a necropolis"): the lamp-order annex's gate, a stone
// tomb portal standing in its wall: thick jambs on plinths, a massive lintel and a stepped pediment, a skull in a niche on each
// jamb and bones inlaid in the lintel, and in the opening a solid slab carved with the Watcher's sigil, faint while sealed. Once
// the lamps are lit the sigil brightens and the slab grinds down into the floor, leaving the portal open on dark steps going down.
// In tiles, frontal, from the tile's foot (`base`): the opening's half width and height, the jambs' width, the lintel's and the
// pediment's height and overhang, the niches' height up the jambs; and the colours (granite, its lit face and shade, bone, the
// dark within, the carving and the sigil's faint and bright light). Close View stands it up as models (close-view-models.ts).
export const ANNEX_NECRO = Object.freeze({
  base: .96, open: .3, high: 1.3, jamb: .2, plinth: .12, lintel: .3, over: .1, pediment: .42, niche: .62, sigilSize: .12,
  stone: '#38333f', face: '#4a4453', shade: '#1d1a23', edge: '#5d566a', bone: '#d6ccb4', boneShade: '#8c8370', dark: '#050407',
  step: '#16131b', slab: '#2b2632', slabEdge: '#3f3849', carve: '#120f17', faint: '#7a5fb0', sigil: '#f1e9ff', halo: '#b38cff',
});
// The eye wall (EYE_WALL): the Watcher's eye alone in the wall's face (`size`: the ring's scale, a share of a tile; `toward`: how far
// from the tile's middle toward the way in it sits), softly lit from within and steady (Tim: seen if you are paying attention, never
// overly lit): a dim pool of the sigil's violet behind it (`pool`, at `poolAlpha`), a soft wide stroke (`halo`, `haloAlpha`) and the
// eye's fine line (`line`, `lineAlpha`). No pulse, so reduced motion draws it the same. As it opens, the stone fades (`stone`) and
// the eye flares once (`flare`).
export const ANNEX_EYE = Object.freeze({ size: .13, toward: .18, pool: '#9b7be4', poolAlpha: .16, halo: '#b38cff', haloAlpha: .32, line: '#d9c8ff', lineAlpha: .85, flare: '#f1e9ff', stone: '#3a3540' });
const TAU = Math.PI * 2;

function flag(ctx, P, px, py, s, d) {
  ctx.fillStyle = P.floor[d & 1]; ctx.fillRect(px, py, s + 1, s + 1);
  ctx.strokeStyle = P.line; ctx.lineWidth = Math.max(1, s * .04); ctx.strokeRect(px + s * .04, py + s * .04, s * .92, s * .92);
  ctx.strokeStyle = P.inlay; ctx.lineWidth = Math.max(1, s * .025); ctx.strokeRect(px + s * .18, py + s * .18, s * .64, s * .64);
  if ((d & 3) === 0) { ctx.beginPath(); ctx.moveTo(px + s * .5, py + s * .3); ctx.lineTo(px + s * .68, py + s * .5); ctx.lineTo(px + s * .5, py + s * .7); ctx.lineTo(px + s * .32, py + s * .5); ctx.closePath(); ctx.stroke(); }
}
function ashlar(ctx, P, px, py, s, d, up, down) {
  ctx.fillStyle = P.wall[d & 1]; ctx.fillRect(px, py, s + 1, s + 1);
  ctx.fillStyle = P.course; for (let k = 1; k < 3; k++) ctx.fillRect(px, py + s * k / 3, s, Math.max(1, s * .03));
  for (let k = 0; k < 3; k++) { const off = ((k + d) & 1) * s * .5; ctx.fillRect(px + off + s * .25, py + s * k / 3, Math.max(1, s * .03), s / 3); }
  if (!up) { ctx.fillStyle = P.stone; ctx.fillRect(px, py, s + 1, Math.max(2, s * .08)); }
  if (!down) { ctx.fillStyle = '#00000088'; ctx.fillRect(px, py + s * .84, s + 1, s * .16); ctx.fillStyle = P.accent; ctx.fillRect(px, py + s * .8, s + 1, Math.max(1, s * .03)); }
}
function figure(ctx, cx, top, s, fill) { // a robed figure, standing: head, hood and body, its hands cupped at the chest
  ctx.fillStyle = fill; ctx.beginPath(); ctx.moveTo(cx - s * .2, top + s * .9); ctx.lineTo(cx - s * .11, top + s * .32); ctx.lineTo(cx + s * .11, top + s * .32); ctx.lineTo(cx + s * .2, top + s * .9); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.arc(cx, top + s * .22, s * .1, 0, TAU); ctx.fill();
}
// Draws an annex tile; false for a tile this does not know (the caller draws it).
export function drawAnnexTile(ctx, t, x, y, s, tiles, w) {
  const P = paint(t.annex), d = Number.isFinite(t.detail) ? t.detail : (x * 7 + y * 3) & 7, px = x * s, py = y * s, k = t.kind;
  const up = !!tiles?.[(y - 1) * w + x]?.blocked, down = !!tiles?.[(y + 1) * w + x]?.blocked;
  switch (k) {
    case 'annexFloor': flag(ctx, P, px, py, s, d); return true;
    case 'annexSill': { flag(ctx, P, px, py, s, d); ctx.fillStyle = P.shade; ctx.fillRect(px + s * ((d % 3) * .22), py + s * (((d >> 1) % 3) * .22), s * .4, s * .34); return true; } // worn: the old floor half given way
    case 'annexDais': { flag(ctx, P, px, py, s, d); ctx.strokeStyle = P.accent; ctx.lineWidth = Math.max(1, s * .04); ctx.beginPath(); ctx.arc(px + s * .5, py + s * .5, s * .46, 0, TAU); ctx.stroke(); ctx.beginPath(); ctx.arc(px + s * .5, py + s * .5, s * .32, 0, TAU); ctx.stroke(); return true; }
    case 'annexArch': { // a coffin door's floor (ANNEX_COFFIN; the coffin stands over it, drawAnnexCoffin): its dark sill and the sigils' light on the stone
      const C = ANNEX_COFFIN; flag(ctx, P, px, py, s, d);
      ctx.fillStyle = C.inner; ctx.globalAlpha = .55; ctx.beginPath(); ctx.ellipse(px + s * .5, py + s * .5, s * .4, s * .34, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = C.pool; ctx.globalAlpha = .22; ctx.beginPath(); ctx.ellipse(px + s * .5, py + s * .5, s * .3, s * .24, 0, 0, TAU); ctx.fill(); ctx.globalAlpha = 1; return true; }
    case 'annexBridge': { ctx.fillStyle = P.void; ctx.fillRect(px, py, s + 1, s + 1); ctx.fillStyle = P.stone; ctx.fillRect(px + s * .08, py + s * .08, s * .84, s * .84); ctx.fillStyle = P.floor[d & 1]; ctx.fillRect(px + s * .14, py + s * .14, s * .72, s * .72); ctx.strokeStyle = P.inlay; ctx.lineWidth = Math.max(1, s * .03); ctx.strokeRect(px + s * .24, py + s * .24, s * .52, s * .52); return true; }
    case 'annexVoid': { ctx.fillStyle = P.void; ctx.fillRect(px, py, s + 1, s + 1); ctx.fillStyle = P.mote; ctx.globalAlpha = .35; ctx.fillRect(px + s * ((d * 37 % 9) / 10), py + s * ((d * 53 % 9) / 10), Math.max(1, s * .05), Math.max(1, s * .05)); ctx.globalAlpha = 1; if (!up) { ctx.fillStyle = '#00000099'; ctx.fillRect(px, py, s + 1, s * .3); } return true; }
    case 'annexPillar': { ctx.fillStyle = P.void; ctx.fillRect(px, py, s + 1, s + 1); ctx.fillStyle = P.stone; ctx.fillRect(px + s * .22, py - s * .35, s * .56, s * 1.2); ctx.fillStyle = P.course; for (let q = 1; q < 4; q++) ctx.fillRect(px + s * (.22 + q * .14), py - s * .3, Math.max(1, s * .025), s * 1.1); ctx.fillStyle = P.accent; ctx.fillRect(px + s * .16, py - s * .4, s * .68, s * .1); ctx.fillRect(px + s * .16, py + s * .78, s * .68, s * .08); return true; }
    case 'annexWall': ashlar(ctx, P, px, py, s, d, up, down); return true;
    case 'annexMazeWall': { ashlar(ctx, P, px, py, s, d, up, down); ctx.fillStyle = P.inlay; ctx.globalAlpha = .55; ctx.fillRect(px + s * .42, py + s * .1, s * .16, s * .5); ctx.globalAlpha = 1; return true; }
    case 'annexRelief': { ashlar(ctx, P, px, py, s, d, up, down); ctx.fillStyle = P.course; ctx.fillRect(px + s * .18, py + s * .06, s * .64, s * .7); ctx.globalAlpha = .8; figure(ctx, px + s * .5, py + s * .04, s * .72, P.robe); ctx.globalAlpha = 1; ctx.fillStyle = P.glow; ctx.fillRect(px + s * .46, py + s * .34, s * .08, s * .06); return true; } // those who came before, carved
    case 'annexGate': { ashlar(ctx, P, px, py, s, d, up, down); ctx.fillStyle = ANNEX_NECRO.shade; ctx.fillRect(px + s * .14, py + s * .1, s * .72, s * .8); return true; } // the necropolis gate's footing (the gate stands over it: drawAnnexNecroGate)
    case 'annexStatue': { flag(ctx, P, px, py, s, d); ctx.fillStyle = P.shade; ctx.fillRect(px + s * .12, py + s * .7, s * .76, s * .18); ctx.fillStyle = P.stone; ctx.fillRect(px + s * .18, py + s * .6, s * .64, s * .26); figure(ctx, px + s * .5, py - s * .5, s * 1.1, P.robe); ctx.fillStyle = P.glow; ctx.beginPath(); ctx.arc(px + s * .5, py + s * .02, s * .07, 0, TAU); ctx.fill(); return true; }
    case 'annexLantern': { flag(ctx, P, px, py, s, d); ctx.fillStyle = P.course; ctx.fillRect(px + s * .44, py - s * .25, s * .12, s * 1.0); ctx.fillStyle = P.stone; ctx.fillRect(px + s * .32, py - s * .42, s * .36, s * .26); ctx.fillStyle = P.glow; ctx.fillRect(px + s * .38, py - s * .37, s * .24, s * .16); ctx.globalAlpha = .18; ctx.beginPath(); ctx.arc(px + s * .5, py - s * .29, s * .7, 0, TAU); ctx.fill(); ctx.globalAlpha = 1; return true; }
    default: return false;
  }
}
// A lamp stand: carved with its order's marks (1 to 3), dark until lit; a lit flame flickers (held still under reduced motion).
export function drawAnnexLamp(ctx, o, s, now, quiet = false) {
  const P = paint(o.annex), cx = (o.x + .5) * s, base = (o.y + .86) * s, lit = o.state === 'lit';
  ctx.fillStyle = P.shade; ctx.fillRect(cx - s * .3, base - s * .06, s * .6, s * .12);
  ctx.fillStyle = P.stone; ctx.fillRect(cx - s * .22, base - s * .2, s * .44, s * .2); ctx.fillRect(cx - s * .07, base - s * .72, s * .14, s * .54);
  ctx.fillStyle = P.course; ctx.fillRect(cx - s * .2, base - s * .8, s * .4, s * .1);
  ctx.fillStyle = P.accent; const n = Math.max(1, Math.min(3, Number(o.order) || 1)); for (let k = 0; k < n; k++) { ctx.beginPath(); ctx.arc(cx + (k - (n - 1) / 2) * s * .12, base - s * .1, s * .04, 0, TAU); ctx.fill(); }
  if (!lit) return;
  const f = quiet ? 1 : 1 + .12 * Math.sin(now / 90 + o.x * 3) + .06 * Math.sin(now / 37 + o.y);
  ctx.fillStyle = P.glow; ctx.globalAlpha = .2; ctx.beginPath(); ctx.arc(cx, base - s * .9, s * .8 * f, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
  ctx.fillStyle = P.accent; ctx.beginPath(); ctx.moveTo(cx - s * .1, base - s * .82); ctx.quadraticCurveTo(cx, base - s * (1.05 + .1 * f), cx + s * .1, base - s * .82); ctx.closePath(); ctx.fill();
  ctx.fillStyle = P.glow; ctx.beginPath(); ctx.arc(cx, base - s * .86, s * .05, 0, TAU); ctx.fill();
}
// The altar: a carved block on the dais; while it keeps its treasure, a light hangs over it, slowly turning.
export function drawAnnexAltar(ctx, o, s, now, quiet = false) {
  const P = paint(o.annex), cx = (o.x + .5) * s, base = (o.y + .82) * s, kept = o.state !== 'claimed';
  ctx.fillStyle = P.shade; ctx.fillRect(cx - s * .42, base - s * .05, s * .84, s * .12);
  ctx.fillStyle = P.stone; ctx.fillRect(cx - s * .38, base - s * .42, s * .76, s * .42);
  ctx.fillStyle = P.wall[1]; ctx.fillRect(cx - s * .42, base - s * .5, s * .84, s * .1);
  ctx.strokeStyle = P.course; ctx.lineWidth = Math.max(1, s * .03); for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.moveTo(cx - s * .28, base - s * (.32 - k * .09)); ctx.lineTo(cx + s * (.28 - (k & 1) * .1), base - s * (.32 - k * .09)); ctx.stroke(); } // the inscription
  if (!kept) { ctx.strokeStyle = P.inlay; ctx.strokeRect(cx - s * .14, base - s * .62, s * .28, s * .1); return; }
  const t = quiet ? 0 : now / 1000, bob = quiet ? 0 : Math.sin(t * 1.6) * s * .05, top = base - s * .9 + bob, a = quiet ? 0 : t * .9, r = s * .17;
  ctx.fillStyle = P.glow; ctx.globalAlpha = .22; ctx.beginPath(); ctx.arc(cx, top, s * .55, 0, TAU); ctx.fill(); ctx.globalAlpha = .4; ctx.beginPath(); ctx.arc(cx, top, s * .3, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
  const c = Math.cos(a), sn = Math.sin(a);
  ctx.fillStyle = P.accent; ctx.beginPath(); ctx.moveTo(cx, top - r * 1.4); ctx.lineTo(cx + r * c, top); ctx.lineTo(cx, top + r * 1.4); ctx.lineTo(cx - r * c, top); ctx.closePath(); ctx.fill();
  ctx.fillStyle = P.glow; ctx.beginPath(); ctx.moveTo(cx, top - r * 1.4); ctx.lineTo(cx + r * .45 * Math.abs(sn) + r * .1, top); ctx.lineTo(cx, top + r * 1.4); ctx.closePath(); ctx.fill();
}
// The bloom's fixed pool: angle, reach and rise for each mote, made once.
const MOTES = (() => { const n = BLOOM.motes, out = new Float32Array(n * 3); for (let i = 0; i < n; i++) { out[i * 3] = (i / n) * TAU + ((i * 7) % 5) * .13; out[i * 3 + 1] = .45 + ((i * 11) % 7) / 10; out[i * 3 + 2] = .3 + ((i * 5) % 4) * .18; } return out; })();
// The waking: rings spreading from the threshold and motes rising out of the old floor, fading (reduced motion: one glow fading).
export function drawAnnexBloom(ctx, g, s, now) {
  const b = g?.annexBloom; if (!b) return false;
  const quiet = !!(g.presentation?.reduceMotion || g.presentation?.safeMode), span = quiet ? BLOOM.quietMs : BLOOM.ms, k = (now - b.t0) / span;
  if (!(k >= 0 && k < 1)) return false;
  const P = paint(g.map?.treasureAnnex?.style), cx = (b.x + .5) * s, cy = (b.y + .5) * s, R = BLOOM.radius * s;
  ctx.save();
  if (b.eye && !quiet) { const f = 1 - (now - b.t0) / EYE_WALL.fadeMs; if (f > 0) { ctx.globalAlpha = f; ctx.fillStyle = ANNEX_EYE.stone; ctx.fillRect(b.x * s, b.y * s, s + 1, s + 1); } } // an eye wall: the stone that was never there, fading
  ctx.fillStyle = P.glow; ctx.globalAlpha = .28 * (1 - k); ctx.beginPath(); ctx.arc(cx, cy, R * (quiet ? .8 : .35 + .5 * k), 0, TAU); ctx.fill();
  if (!quiet) {
    ctx.strokeStyle = P.accent; ctx.lineWidth = Math.max(1.5, s * .06);
    for (let r = 0; r < BLOOM.rings; r++) { const q = k * 1.2 - r * .25; if (q <= 0 || q >= 1) continue; ctx.globalAlpha = .7 * (1 - q); ctx.beginPath(); ctx.arc(cx, cy, R * q, 0, TAU); ctx.stroke(); }
    ctx.fillStyle = P.mote;
    for (let i = 0; i < BLOOM.motes; i++) { const a = MOTES[i * 3] + k * .8, d = MOTES[i * 3 + 1] * R * k, up = MOTES[i * 3 + 2] * s * 2 * k; ctx.globalAlpha = .9 * (1 - k); ctx.fillRect(cx + Math.cos(a) * d - 1.5, cy + Math.sin(a) * d * .6 - up - 1.5, 3, 3); }
  }
  ctx.restore();
  return true;
}

// The Watcher's sigil, as landscape-render.ts watcherSigil draws it (the closed lid, the eye in its ring, the orbit's slash, the
// tools beneath), with no arrays made: it is drawn every frame.
function sigil(c, cx, cy, R, s, wide = 1) {
  eyeGlyph(c, cx, cy, R, s, wide);
  const top = cy - R * 1.42; c.beginPath(); c.arc(cx, top, R * .3, Math.PI * .15, Math.PI * .85); c.arc(cx, top - R * .1, R * .3, Math.PI * .8, Math.PI * .2, true); c.closePath(); c.fill();
  const ax = cx - R * .42, ay = cy + R * 1.32, bx = cx + R * .42, by = cy + R * 1.58, qx = cx, qy = cy + R * 2.1, dot = Math.max(.8, s * .022 * wide);
  c.lineWidth = Math.max(.7, s * .012 * wide); c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx, by); c.lineTo(qx, qy); c.moveTo(cx + R * .34, cy + R * 1.05); c.lineTo(cx - R * .1, cy + R * 1.71); c.stroke();
  c.beginPath(); c.arc(ax, ay, dot, 0, TAU); c.fill(); c.beginPath(); c.arc(bx, by, dot, 0, TAU); c.fill(); c.beginPath(); c.arc(qx, qy, dot, 0, TAU); c.fill();
}
// The case's outline, frontal, from its foot (cx, base) up: foot, shoulders, head (half widths in pixels, k a shrink for the inside).
function caseOutline(c, cx, base, s, k) {
  const C = ANNEX_COFFIN, H = C.height * s, f = C.foot * s * k, w = C.shoulder * s * k, hd = C.head * s * k, sh = base - H * C.shoulderAt, top = base - H + (1 - k) * s * .55, bot = base - (1 - k) * s * .3;
  c.beginPath(); c.moveTo(cx - f, bot); c.lineTo(cx - w, sh); c.lineTo(cx - hd, top); c.lineTo(cx + hd, top); c.lineTo(cx + w, sh); c.lineTo(cx + f, bot); c.closePath();
}
// A coffin door, drawn standing (Standard View; Close View stands its model up instead: close-view-models.ts annexCoffin): the
// lid leant aside, the dark case, and the sigil lit within it, haloed. `o` is a door record (annexCoffinDoors).
export function drawAnnexCoffin(ctx, o, s, now, quiet = false) {
  const C = ANNEX_COFFIN, cx = (o.x + .5) * s, base = (o.y + C.base) * s, H = C.height * s, breath = quiet ? .5 : .5 + .5 * Math.sin((now / C.pulseMs) * TAU);
  ctx.save();
  ctx.fillStyle = '#00000066'; ctx.beginPath(); ctx.ellipse(cx, base, s * .48, s * .1, 0, 0, TAU); ctx.fill();
  // the lid, swung aside and leant on its edge: dark, the sigil only carved in it
  const side = o.side < 0 ? -1 : 1, lx = cx + side * s * C.lid.at;
  ctx.save(); ctx.translate(lx, base); ctx.rotate(side * C.lid.lean); ctx.scale(.62, .92);
  caseOutline(ctx, 0, 0, s, 1); ctx.fillStyle = C.lidFace; ctx.fill(); ctx.strokeStyle = C.edge; ctx.lineWidth = Math.max(1, s * .03); ctx.stroke();
  ctx.strokeStyle = C.carve; ctx.fillStyle = C.carve; sigil(ctx, 0, -H * .6, s * C.sigilSize, s); ctx.restore();
  // the case: its dark rim, and the darker inside
  caseOutline(ctx, cx, base, s, 1); ctx.fillStyle = C.shell; ctx.fill(); ctx.strokeStyle = C.edge; ctx.lineWidth = Math.max(1, s * .035); ctx.stroke();
  caseOutline(ctx, cx, base, s, 1 - C.rim / C.shoulder); ctx.fillStyle = C.inner; ctx.fill();
  // within: the sigil, clean and bright, the only light in the case (a wide soft stroke under a fine one), and its light at the foot
  const cy = base - H * .58, R = s * C.sigilSize * 1.5;
  ctx.fillStyle = C.halo; ctx.globalAlpha = .07 + .05 * breath; ctx.beginPath(); ctx.ellipse(cx, cy + R * .3, R * 1.5, R * 2.4, 0, 0, TAU); ctx.fill();
  ctx.globalAlpha = .16 + .08 * breath; ctx.fillStyle = C.pool; ctx.beginPath(); ctx.ellipse(cx, base - s * .04, s * .22, s * .06, 0, 0, TAU); ctx.fill();
  ctx.globalAlpha = .3 + .15 * breath; ctx.strokeStyle = C.halo; ctx.fillStyle = C.halo; sigil(ctx, cx, cy, R, s, 3.2);
  ctx.globalAlpha = .88 + .12 * breath; ctx.strokeStyle = C.sigil; ctx.fillStyle = C.sigil; sigil(ctx, cx, cy, R, s, 1.2);
  ctx.restore();
}
// The sigil's eye alone (EYE_WALL.parts): its ring, the orbit's slash and its end, the eye and the pupil; never the lid above it or
// the tools below. No arrays made.
function eyeGlyph(c, cx, cy, R, s, wide = 1) {
  c.lineWidth = Math.max(1, s * .02 * wide);
  c.beginPath(); c.arc(cx, cy, R * .72, 0, TAU); c.stroke();
  c.beginPath(); c.ellipse(cx, cy, R * 1.2, R * .34, -.42, Math.PI * 1.05, Math.PI * 2.0); c.stroke(); c.beginPath(); c.ellipse(cx, cy, R * 1.2, R * .34, -.42, 0, Math.PI * .02); c.stroke();
  c.beginPath(); c.moveTo(cx - R * .48, cy); c.quadraticCurveTo(cx, cy - R * .42, cx + R * .48, cy); c.quadraticCurveTo(cx, cy + R * .42, cx - R * .48, cy); c.stroke();
  c.beginPath(); c.arc(cx, cy, R * .15, 0, TAU); c.fill();
  c.beginPath(); c.arc(cx - Math.cos(-.42) * R * 1.2, cy - Math.sin(-.42) * R * 1.2 * .9, Math.max(1, R * .12), 0, TAU); c.fill();
}
// An eye wall, drawn over its wall tile (Standard View; Close View sets its model in the wall's face: close-view-models.ts
// annexEyeWall). `flare` 0 while it stands (its soft, steady light), and from 1 down to 0 as it opens: the eye flaring once, haloed
// (under reduced motion it only fades). `o` is its record (annexCoffinDoors).
export function drawAnnexEyeWall(ctx, o, s, flare = 0, quiet = false) {
  const E = ANNEX_EYE, [ix, iy] = AHEAD[o.dir] || AHEAD[0], cx = (o.x + .5 - ix * E.toward) * s, cy = (o.y + .5 - iy * E.toward) * s, R = s * E.size;
  ctx.save();
  if (flare > 0) {
    const g = quiet ? 1 : 1 + (1 - flare) * .6;
    ctx.globalAlpha = .35 * flare; ctx.fillStyle = E.halo; ctx.beginPath(); ctx.arc(cx, cy, R * 2.2 * g, 0, TAU); ctx.fill();
    ctx.globalAlpha = .6 * flare; ctx.strokeStyle = E.halo; ctx.fillStyle = E.halo; eyeGlyph(ctx, cx, cy, R * g, s, 3);
    ctx.globalAlpha = flare; ctx.strokeStyle = E.flare; ctx.fillStyle = E.flare; eyeGlyph(ctx, cx, cy, R * g, s, 1.2);
  } else {
    ctx.globalAlpha = E.poolAlpha; ctx.fillStyle = E.pool; ctx.beginPath(); ctx.arc(cx, cy, R * 1.25, 0, TAU); ctx.fill(); // its light on the stone
    ctx.globalAlpha = E.haloAlpha; ctx.strokeStyle = E.halo; ctx.fillStyle = E.halo; eyeGlyph(ctx, cx, cy, R, s, 2.6);
    ctx.globalAlpha = E.lineAlpha; ctx.strokeStyle = E.line; ctx.fillStyle = E.line; eyeGlyph(ctx, cx, cy, R, s, 1.1);
  }
  ctx.restore();
}
// The eye's flare this frame (1 down to 0 over EYE_WALL.flareMs from the bloom's start), 0 when there is none.
export function eyeFlare(g, now) {
  const b = g?.annexBloom; if (!b?.eye || !Number.isFinite(b.t0)) return 0;
  const u = Math.max(0, (now - b.t0) / EYE_WALL.flareMs); return u < 1 ? 1 - u : 0;
}
// A bone, inlaid: its shaft and the two knuckles at each end (no arrays made).
function bone(c, x0, y0, x1, y1, w) {
  c.lineWidth = w; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke();
  const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1, nx = -dy / L * w * .7, ny = dx / L * w * .7;
  c.beginPath(); c.arc(x0 + nx, y0 + ny, w * .8, 0, TAU); c.arc(x0 - nx, y0 - ny, w * .8, 0, TAU); c.fill();
  c.beginPath(); c.arc(x1 + nx, y1 + ny, w * .8, 0, TAU); c.arc(x1 - nx, y1 - ny, w * .8, 0, TAU); c.fill();
}
// A skull in its niche: the niche's dark arch, the cranium, the jaw and the eyes.
function skullNiche(c, cx, cy, s) {
  const N = ANNEX_NECRO, w = s * .065, h = s * .1;
  c.fillStyle = N.dark; c.beginPath(); c.moveTo(cx - w, cy + h); c.lineTo(cx - w, cy - h * .3); c.arc(cx, cy - h * .3, w, Math.PI, 0); c.lineTo(cx + w, cy + h); c.closePath(); c.fill();
  c.fillStyle = N.boneShade; c.fillRect(cx - w * .42, cy + h * .38, w * .84, h * .34);
  c.fillStyle = N.bone; c.beginPath(); c.arc(cx, cy + h * .1, w * .56, 0, TAU); c.fill(); c.fillRect(cx - w * .34, cy + h * .36, w * .68, h * .26);
  c.fillStyle = N.dark; c.beginPath(); c.arc(cx - w * .22, cy + h * .14, w * .15, 0, TAU); c.arc(cx + w * .22, cy + h * .14, w * .15, 0, TAU); c.fill();
}
// The necropolis gate, drawn standing over its tile (Standard View; Close View stands up its models). `st` is this frame's state
// (gateState): sealed, or opening (bright: the sigil's light; sink: how far the slab has gone down; glow: reduced motion's one glow).
export function drawAnnexNecroGate(ctx, o, s, st) {
  const N = ANNEX_NECRO, cx = (o.x + .5) * s, base = (o.y + N.base) * s, a = N.open * s, hi = N.high * s, jw = N.jamb * s, top = base - hi;
  const outer = a + jw, lw = outer + N.over * s, lt = top - N.lintel * s, line = Math.max(1, s * .03);
  ctx.save();
  ctx.fillStyle = '#00000070'; ctx.beginPath(); ctx.ellipse(cx, base, lw, s * .12, 0, 0, TAU); ctx.fill();
  // within: the dark, and steps going down into it
  ctx.fillStyle = N.dark; ctx.fillRect(cx - a, top, a * 2, hi);
  ctx.fillStyle = N.step; for (let k = 0; k < 4; k++) { const w = a * (1 - k * .17); ctx.fillRect(cx - w, base - s * (.06 + k * .12), w * 2, Math.max(1, s * .03)); }
  if (st.bright > 0 || st.glow > 0) { ctx.fillStyle = N.halo; ctx.globalAlpha = .22 * Math.max(st.bright * (1 - st.sink * .6), st.glow); ctx.beginPath(); ctx.ellipse(cx, base - s * .1, a * .9, s * .1, 0, 0, TAU); ctx.fill(); ctx.globalAlpha = 1; }
  // the slab, its sigil carved in it, grinding down into the floor
  if (st.sink < 1) {
    ctx.save(); ctx.beginPath(); ctx.rect(cx - a, top, a * 2, hi); ctx.clip(); ctx.translate(0, st.sink * hi);
    ctx.fillStyle = N.slab; ctx.fillRect(cx - a, top, a * 2, hi); ctx.strokeStyle = N.slabEdge; ctx.lineWidth = line; ctx.strokeRect(cx - a * .82, top + s * .07, a * 1.64, hi - s * .14);
    ctx.fillStyle = N.shade; ctx.fillRect(cx - a, base - s * .05, a * 2, s * .05);
    const sy = top + hi * .44, R = s * N.sigilSize;
    ctx.strokeStyle = N.carve; ctx.fillStyle = N.carve; sigil(ctx, cx, sy, R, s, 2.6); // cut into the stone
    const b = st.bright;
    if (b > 0) { ctx.globalAlpha = .45 * b; ctx.fillStyle = N.halo; ctx.beginPath(); ctx.ellipse(cx, sy + R * .3, R * 1.7, R * 2.5, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = N.halo; sigil(ctx, cx, sy, R, s, 3); }
    ctx.globalAlpha = .55 + .45 * b; ctx.strokeStyle = b > .5 ? N.sigil : N.faint; ctx.fillStyle = ctx.strokeStyle; sigil(ctx, cx, sy, R, s, 1.1); ctx.globalAlpha = 1;
    ctx.restore();
  }
  // the jambs on their plinths, under their capitals; a skull in a niche on each
  for (let k = -1; k <= 1; k += 2) { const x0 = k < 0 ? cx - outer : cx + a;
    ctx.fillStyle = N.stone; ctx.fillRect(x0, top, jw, hi); ctx.fillStyle = N.face; ctx.fillRect(k < 0 ? x0 + jw * .55 : x0, top, jw * .45, hi);
    ctx.fillStyle = N.shade; ctx.fillRect(k < 0 ? x0 : x0 + jw - line, top, line, hi);
    ctx.fillStyle = N.edge; ctx.fillRect(x0 - s * .03, base - N.plinth * s, jw + s * .06, N.plinth * s); ctx.fillRect(x0 - s * .02, top - s * .04, jw + s * .04, s * .06);
    skullNiche(ctx, x0 + jw * .5, base - hi * N.niche, s); }
  // the lintel, bones inlaid either side of its keystone; the stepped pediment over it
  ctx.fillStyle = N.stone; ctx.fillRect(cx - lw, lt, lw * 2, top - lt); ctx.fillStyle = N.edge; ctx.fillRect(cx - lw, lt, lw * 2, line); ctx.fillStyle = N.shade; ctx.fillRect(cx - lw, top - line, lw * 2, line);
  ctx.strokeStyle = N.bone; ctx.fillStyle = N.bone; const by = (lt + top) * .5, bw = Math.max(1, s * .022);
  for (let k = -1; k <= 1; k += 2) { bone(ctx, cx + k * s * .2, by - s * .04, cx + k * s * .36, by + s * .04, bw); bone(ctx, cx + k * s * .2, by + s * .04, cx + k * s * .36, by - s * .04, bw); }
  ctx.fillStyle = N.face; ctx.fillRect(cx - s * .09, lt - s * .02, s * .18, top - lt + s * .04);
  ctx.strokeStyle = N.faint; ctx.fillStyle = N.faint; ctx.globalAlpha = .7; sigil(ctx, cx, (lt + top) * .5 - s * .03, s * .038, s, .8); ctx.globalAlpha = 1;
  const pt = lt - N.pediment * s;
  ctx.fillStyle = N.stone; ctx.beginPath(); ctx.moveTo(cx - lw * .92, lt); ctx.lineTo(cx - a * .8, pt); ctx.lineTo(cx + a * .8, pt); ctx.lineTo(cx + lw * .92, lt); ctx.closePath(); ctx.fill(); ctx.strokeStyle = N.edge; ctx.lineWidth = line; ctx.stroke();
  ctx.fillStyle = N.edge; ctx.fillRect(cx - a * .95, pt - s * .06, a * 1.9, s * .06);
  if (st.glow > 0) { ctx.fillStyle = N.halo; ctx.globalAlpha = .35 * st.glow; ctx.beginPath(); ctx.ellipse(cx, top + hi * .5, a * 1.6, hi * .7, 0, 0, TAU); ctx.fill(); ctx.globalAlpha = 1; }
  ctx.restore();
}
// The gate's state this frame (one record, reused): sealed (its tile still the gate), or open, and if it opened lately where the
// opening is (NECRO_GATE: the sigil brightens over the first `brighten` share, then the slab goes down, eased); under reduced
// motion it stands open at once and glows once. A gate that opened before this load stands open, still.
const GATE = { sealed: true, bright: 0, sink: 0, glow: 0 };
export function gateState(g, tile, now, quiet = false) {
  const G = NECRO_GATE; GATE.sealed = tile?.kind !== 'annexArch'; GATE.bright = 0; GATE.sink = GATE.sealed ? 0 : 1; GATE.glow = 0;
  const run = g?.annexGateOpen; if (GATE.sealed || !run || !Number.isFinite(run.t0)) return GATE;
  if (quiet) { const u = Math.max(0, (now - run.t0) / G.quietMs); if (u < 1) GATE.glow = 1 - u; return GATE; }
  const u = Math.max(0, (now - run.t0) / G.ms); if (!(u < 1)) return GATE; // (a start stamped a moment ahead of this frame's clock counts as the start)
  GATE.bright = Math.min(1, u / G.brighten); const v = Math.max(0, (u - G.brighten) / (1 - G.brighten)); GATE.sink = v * v * (3 - 2 * v);
  return GATE;
}
// The doors of the current crossing's annex, as render-only records (never map objects): the coffin at the door, and at the gate
// either a coffin (lit once it is an arch) or, for the lamp order's sealed gate, the necropolis gate (two records: its portal and
// its slab, which Close View stands up as separate models so the slab can go down: `lift`). Made once per plan (a single slot),
// each with its draw, which reads the frame from DOOR_FRAME.
const DOOR_FRAME = { ctx: null, s: 32, now: 0, quiet: false, gate: GATE, flare: 0 }, DOORS = { plan: null, records: [], draws: [], live: [] };
const AHEAD = [[0, 1], [1, 0], [0, -1], [-1, 0]];
const NOTHING = () => {};
export function annexCoffinDoors(plan) {
  if (!plan) return DOORS.records;
  if (DOORS.plan === plan) return DOORS.records;
  const [ix, iy] = AHEAD[plan.dir] || AHEAD[0], yaw = Math.atan2(iy, ix), at = (p, where) => ({ id: `annex-coffin:${plan.id}:${where}`, kind: 'annexCoffin', where, x: p.x, y: p.y, dir: plan.dir, yaw, side: iy ? -iy : 1 /* the lid's side on screen: Close View's lid is on the model's left (+y), the world's (-iy, ix) */, annex: plan.style });
  const eye = plan.entry === 'eye', records = eye ? [{ id: `annex-eye:${plan.id}`, kind: 'annexEyeWall', where: 'eye', x: plan.door.x, y: plan.door.y, dir: plan.dir, yaw: Math.atan2(-iy, -ix), annex: plan.style }] : [at(plan.door, 'door')], sealed = plan.cells?.some((c) => c.i === plan.gate?.i && c.kind === 'annexGate');
  if (plan.gate && (plan.gate.x !== plan.door.x || plan.gate.y !== plan.door.y)) {
    if (sealed) { const face = Math.atan2(-iy, -ix); // the necropolis gate faces the way in
      records.push({ id: `annex-necro:${plan.id}`, kind: 'annexNecroGate', where: 'gate', x: plan.gate.x, y: plan.gate.y, dir: plan.dir, yaw: face, annex: plan.style },
        { id: `annex-necro-slab:${plan.id}`, kind: 'annexNecroSlab', where: 'slab', x: plan.gate.x, y: plan.gate.y, dir: plan.dir, yaw: face, lift: 0, annex: plan.style });
    } else records.push(at(plan.gate, 'gate'));
  }
  DOORS.plan = plan; DOORS.records = records;
  DOORS.draws = records.map((o) => ({ object: o, x: o.x, y: o.y, fn: o.where === 'eye' ? () => drawAnnexEyeWall(DOOR_FRAME.ctx, o, DOOR_FRAME.s, DOOR_FRAME.flare, DOOR_FRAME.quiet) : o.where === 'slab' ? NOTHING : o.where === 'gate' && sealed ? () => drawAnnexNecroGate(DOOR_FRAME.ctx, o, DOOR_FRAME.s, DOOR_FRAME.gate) : () => drawAnnexCoffin(DOOR_FRAME.ctx, o, DOOR_FRAME.s, DOOR_FRAME.now, DOOR_FRAME.quiet) }));
  return records;
}
// This frame's doors to draw (a reused list): the coffins whose tile is an open doorway (annexArch); the necropolis gate once its
// annex has woken (sealed or open), and its slab while it stands or goes down (its Close View kind and `lift` set for this frame:
// lit once the sigil brightens). Allocates only when the plan changes.
export function annexCoffinDraws(ctx, g, s, now, quiet = false) {
  const live = DOORS.live; live.length = 0;
  const plan = g?.area === 'dungeon' ? g.map?.treasureAnnex : null, W = g?.map?.width, T = g?.map?.tiles; if (!plan || !W || !T) return live;
  annexCoffinDoors(plan); DOOR_FRAME.ctx = ctx; DOOR_FRAME.s = s; DOOR_FRAME.now = now; DOOR_FRAME.quiet = !!quiet; DOOR_FRAME.flare = 0;
  for (let k = 0; k < DOORS.draws.length; k++) { const d = DOORS.draws[k], o = d.object, t = T[o.y * W + o.x];
    if (o.where === 'eye') { // the eye wall: softly lit in its stone while it stands; once it opens, its flare alone, then nothing
      if (!t?.annex) { o.kind = 'annexEyeWall'; live.push(d); continue; }
      const f = eyeFlare(g, now); if (f > 0) { DOOR_FRAME.flare = f; o.kind = 'annexEyeWallLit'; live.push(d); } continue; }
    if (!t?.annex) continue;
    if (o.kind === 'annexCoffin') { if (t.kind === 'annexArch') live.push(d); continue; }
    if (t.kind !== 'annexGate' && t.kind !== 'annexArch') continue;
    const st = gateState(g, t, now, quiet);
    if (o.where === 'slab') { if (st.sink >= 1) continue; o.kind = st.bright > 0 ? 'annexNecroSlabLit' : 'annexNecroSlab'; o.lift = st.sink > 0 ? -st.sink * ANNEX_NECRO.high : 0; }
    else o.kind = st.bright > 0 || st.glow > 0 ? 'annexNecroGateLit' : 'annexNecroGate';
    live.push(d); }
  return live;
}

// ---------------------------------------------------------------- turning crossings (TURNING; treasure-annex.ts turningStep)
// The ground she has walked, turned: drawn over the floor each frame for the tiles in view only (a fixed amount of work a tile, no
// objects made). Stage 1: gold flecks and a warm light in the stone; 2: the walls beside it take gilt seams, the floor an inlay,
// and the floor sigils show; 3: the paving is the shrine's own. Tiles the shrine has laid (annex tiles) are left to their painter.
// A tile that has just turned shimmers (TURNING.shimmer; none under reduced motion).
const levelAt = (F, x, y, reach, plan) => { const j = y * F.W + x; return x < 0 || y < 0 || x >= F.W || y >= F.H ? 0 : turningLevel(F.dist[j], j, reach, plan.depth, plan.salt); };
const reachOf = (g, plan) => Math.max(0, Math.floor(Number(g.save?.treasureAnnexes?.sites?.[plan.id]?.reach) || 0));
export function drawTurningGround(ctx, g, s, now, l, t, r, b, quiet = false) {
  const plan = g?.area === 'dungeon' ? g.map?.treasureAnnex : null, F = g?.map?._turning; if (!plan?.turning || !F || F.plan !== plan) return 0;
  const reach = reachOf(g, plan); turningGilt(g.map, F, reach); if (!(reach > 0)) return 0; // (Close View's seams: recounted only when the reach changes)
  const P = paint(plan.style), W = F.W, T = g.map.tiles, depth = plan.depth, salt = plan.salt, x0 = Math.max(0, l | 0), y0 = Math.max(0, t | 0), x1 = Math.min(W, Math.ceil(r)), y1 = Math.min(F.H, Math.ceil(b));
  let drawn = 0;
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    const i = y * W + x, q = T[i]; if (!q || q.annex) continue;
    const px = x * s, py = y * s;
    if (F.dist[i] >= 0) { const L = turningLevel(F.dist[i], i, reach, depth, salt); if (!L || dungeonTileVisibility(g.map, x, y) === 'unseen') continue; drawn++;
      if (L >= 3) flag(ctx, P, px, py, s, q.detail ?? ((x * 7 + y * 3) & 7));
      else { ctx.fillStyle = P.glow; ctx.globalAlpha = L === 1 ? .1 : .13; ctx.fillRect(px, py, s + 1, s + 1);
        if (L >= 2) { ctx.globalAlpha = .55; ctx.strokeStyle = P.inlay; ctx.lineWidth = Math.max(1, s * .025); ctx.strokeRect(px + s * .18, py + s * .18, s * .64, s * .64); } }
      ctx.globalAlpha = 1; ctx.fillStyle = L >= 3 ? P.accent : P.glow; const f = Math.max(2, s * .065);
      for (let k = 0; k < TURNING.flecks + (L - 1); k++) { const u = turningHash(i * 5 + k, salt, 0), v = turningHash(i * 5 + k, salt, 1); ctx.fillRect(px + s * (.08 + u * .8), py + s * (.08 + v * .8), f, f); }
      ctx.globalAlpha = 1; continue; }
    if (!q.blocked) continue;
    const L = Math.max(levelAt(F, x - 1, y, reach, plan), levelAt(F, x + 1, y, reach, plan), levelAt(F, x, y - 1, reach, plan), levelAt(F, x, y + 1, reach, plan)); if (L < 2 || dungeonTileVisibility(g.map, x, y) === 'unseen') continue; drawn++;
    ctx.fillStyle = P.accent; ctx.globalAlpha = L >= 3 ? .9 : .65; const w = Math.max(1, s * .03), off = (((x + y) & 1) * .5 + .25) * s; // gilt seams in the wall's courses
    ctx.fillRect(px, py + s * .33, s + 1, w); ctx.fillRect(px, py + s * .66, s + 1, w); ctx.fillRect(px + off, py + s * .33, w, s * .33); ctx.globalAlpha = 1;
  }
  // the floor sigils, once their tile has turned far enough: the Watcher's sigil, bright in the stone
  for (let k = 0; k < plan.sigils.length; k++) { const q = plan.sigils[k]; if (q.x < x0 - 1 || q.x > x1 || q.y < y0 - 1 || q.y > y1 || levelAt(F, q.x, q.y, reach, plan) < 2) continue;
    const C = ANNEX_COFFIN, cx = (q.x + .5) * s, cy = (q.y + .4) * s, R = s * .15; // the Watcher's own light, as in the coffin doors: a dark inlay and the sigil bright in it
    ctx.fillStyle = C.inner; ctx.globalAlpha = .7; ctx.beginPath(); ctx.ellipse(cx, cy + R * .4, s * .4, s * .44, 0, 0, TAU); ctx.fill();
    ctx.globalAlpha = .4; ctx.strokeStyle = C.halo; ctx.fillStyle = C.halo; sigil(ctx, cx, cy, R, s, 3);
    ctx.globalAlpha = .95; ctx.strokeStyle = C.sigil; ctx.fillStyle = C.sigil; sigil(ctx, cx, cy, R, s, 1.1); ctx.globalAlpha = 1; }
  // the shimmer of the tiles just turned
  const pool = g.annexShimmer, S = TURNING.shimmer;
  if (pool && !quiet) for (let k = 0; k < S.pool; k++) { const age = now - pool.at[k * 3 + 2]; if (!(age >= 0 && age < S.ms)) continue;
    const u = age / S.ms, px = pool.at[k * 3] * s, py = pool.at[k * 3 + 1] * s; ctx.fillStyle = P.glow; ctx.globalAlpha = .3 * (1 - u); ctx.fillRect(px, py, s, s);
    ctx.fillStyle = P.mote; ctx.globalAlpha = .9 * (1 - u); for (let m = 0; m < 3; m++) ctx.fillRect(px + s * (.2 + m * .3), py + s * (.8 - u * .6 - m * .1), 2.5, 2.5); ctx.globalAlpha = 1; }
  return drawn;
}
// A turning crossing's lanterns, lit once their tile has turned far enough: render-only records (never map objects), made once per
// plan, drawn as the annex's lit lamp stands (Close View stands them up as the annexLamp model: CLOSE_VIEW_PROPS).
const LANTERNS = { plan: null, draws: [], live: [] };
export function turningLanternDraws(ctx, g, s, now, quiet = false) {
  const live = LANTERNS.live; live.length = 0;
  const plan = g?.area === 'dungeon' ? g.map?.treasureAnnex : null, F = g?.map?._turning; if (!plan?.turning || !F || F.plan !== plan) return live;
  if (LANTERNS.plan !== plan) { LANTERNS.plan = plan; LANTERNS.draws = plan.lanterns.map((q, n) => { const o = { id: `turning-lamp:${plan.id}:${n}`, kind: 'annexTurnLamp', x: q.x, y: q.y, state: 'lit', order: 1, annex: plan.style }; return { object: o, x: o.x, y: o.y, fn: () => drawAnnexLamp(DOOR_FRAME.ctx, o, DOOR_FRAME.s, DOOR_FRAME.now, DOOR_FRAME.quiet) }; }); }
  const reach = reachOf(g, plan); if (!(reach > 0)) return live;
  DOOR_FRAME.ctx = ctx; DOOR_FRAME.s = s; DOOR_FRAME.now = now; DOOR_FRAME.quiet = !!quiet;
  for (let k = 0; k < LANTERNS.draws.length; k++) { const d = LANTERNS.draws[k], j = d.y * F.W + d.x; if (turningLevel(F.dist[j], j, reach, plan.depth, plan.salt) >= 2) live.push(d); }
  return live;
}
