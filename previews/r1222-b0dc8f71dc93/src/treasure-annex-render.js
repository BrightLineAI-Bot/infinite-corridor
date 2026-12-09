// Treasure annexes, drawn (treasure-annex.ts): the shrine's tiles, its lamps and altar, and the waking's bloom. Three styles
// (ember, verdigris, moonstone), each a small palette (ANNEX_PAINT). Everything is drawn with fixed strings and arcs: no gradients
// or objects made per frame. The bloom's motes come from a fixed pool made once (MOTES).
import { BLOOM, TURNING, turningLevel, turningHash } from './treasure-annex-state.js?v=r1222-b0dc8f71dc93';
import { dungeonTileVisibility } from './dungeon-framework.js?v=r1222-b0dc8f71dc93';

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
    case 'annexGate': { ashlar(ctx, P, px, py, s, d, up, down); ctx.fillStyle = P.line; ctx.fillRect(px + s * .12, py + s * .08, s * .76, s * .78); ctx.fillStyle = P.accent; for (let q = 0; q < 4; q++) ctx.fillRect(px + s * (.18 + q * .19), py + s * .08, Math.max(1, s * .05), s * .78); ctx.strokeStyle = P.glow; ctx.lineWidth = Math.max(1, s * .05); ctx.beginPath(); ctx.arc(px + s * .5, py + s * .46, s * .16, 0, TAU); ctx.stroke(); return true; }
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
  c.lineWidth = Math.max(1, s * .02 * wide);
  c.beginPath(); c.arc(cx, cy, R * .72, 0, TAU); c.stroke();
  c.beginPath(); c.ellipse(cx, cy, R * 1.2, R * .34, -.42, Math.PI * 1.05, Math.PI * 2.0); c.stroke(); c.beginPath(); c.ellipse(cx, cy, R * 1.2, R * .34, -.42, 0, Math.PI * .02); c.stroke();
  c.beginPath(); c.moveTo(cx - R * .48, cy); c.quadraticCurveTo(cx, cy - R * .42, cx + R * .48, cy); c.quadraticCurveTo(cx, cy + R * .42, cx - R * .48, cy); c.stroke();
  c.beginPath(); c.arc(cx, cy, R * .15, 0, TAU); c.fill();
  c.beginPath(); c.arc(cx - Math.cos(-.42) * R * 1.2, cy - Math.sin(-.42) * R * 1.2 * .9, Math.max(1, R * .12), 0, TAU); c.fill();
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
// The coffin doors of the current crossing's annex, as render-only records (never map objects): the door, and the gate (lit
// once it is an arch). Made once per plan (a single slot), each with its draw, which reads the frame from DOOR_FRAME.
const DOOR_FRAME = { ctx: null, s: 32, now: 0, quiet: false }, DOORS = { plan: null, records: [], draws: [], live: [] };
const AHEAD = [[0, 1], [1, 0], [0, -1], [-1, 0]];
export function annexCoffinDoors(plan) {
  if (!plan) return DOORS.records;
  if (DOORS.plan === plan) return DOORS.records;
  const [ix, iy] = AHEAD[plan.dir] || AHEAD[0], yaw = Math.atan2(iy, ix), at = (p, where) => ({ id: `annex-coffin:${plan.id}:${where}`, kind: 'annexCoffin', where, x: p.x, y: p.y, dir: plan.dir, yaw, side: iy ? -iy : 1 /* the lid's side on screen: Close View's lid is on the model's left (+y), the world's (-iy, ix) */, annex: plan.style });
  const records = [at(plan.door, 'door')]; if (plan.gate && (plan.gate.x !== plan.door.x || plan.gate.y !== plan.door.y)) records.push(at(plan.gate, 'gate'));
  DOORS.plan = plan; DOORS.records = records;
  DOORS.draws = records.map((o) => ({ object: o, x: o.x, y: o.y, fn: () => drawAnnexCoffin(DOOR_FRAME.ctx, o, DOOR_FRAME.s, DOOR_FRAME.now, DOOR_FRAME.quiet) }));
  return records;
}
// This frame's coffin doors to draw (a reused list): those whose tile is an open doorway (annexArch). Allocates only when the plan changes.
export function annexCoffinDraws(ctx, g, s, now, quiet = false) {
  const live = DOORS.live; live.length = 0;
  const plan = g?.area === 'dungeon' ? g.map?.treasureAnnex : null, W = g?.map?.width, T = g?.map?.tiles; if (!plan || !W || !T) return live;
  annexCoffinDoors(plan); DOOR_FRAME.ctx = ctx; DOOR_FRAME.s = s; DOOR_FRAME.now = now; DOOR_FRAME.quiet = !!quiet;
  for (let k = 0; k < DOORS.draws.length; k++) { const d = DOORS.draws[k], t = T[d.object.y * W + d.object.x]; if (t?.annex && t.kind === 'annexArch') live.push(d); }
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
  const reach = reachOf(g, plan); if (!(reach > 0)) return 0;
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
