// Treasure annexes, drawn (treasure-annex.ts): the shrine's tiles, its lamps and altar, and the waking's bloom. Three styles
// (ember, verdigris, moonstone), each a small palette (ANNEX_PAINT). Everything is drawn with fixed strings and arcs: no gradients
// or objects made per frame. The bloom's motes come from a fixed pool made once (MOTES).
import { BLOOM } from './treasure-annex-state.js?v=r1219-0adff0351087';

export const ANNEX_PAINT = Object.freeze({
  ember: Object.freeze({ floor: ['#5c4630', '#634c35'], line: '#2a1d12', inlay: '#a27a3e', accent: '#e8b456', glow: '#ffd27a', wall: ['#3b2c20', '#46352a'], course: '#1f160f', void: '#0c0705', mote: '#ffcf6a', stone: '#9a8160', robe: '#b59c78', shade: '#00000055' }),
  verdigris: Object.freeze({ floor: ['#3b5249', '#41584f'], line: '#16231e', inlay: '#5d9a83', accent: '#86dcb8', glow: '#a8f5d6', wall: ['#22322c', '#2b3e37'], course: '#111b17', void: '#040b09', mote: '#9ff0cf', stone: '#7a978a', robe: '#93b2a4', shade: '#00000055' }),
  moonstone: Object.freeze({ floor: ['#4d485f', '#544e67'], line: '#1f1c2b', inlay: '#8f80c0', accent: '#cdbcff', glow: '#e8deff', wall: ['#2b2737', '#353043'], course: '#16131e', void: '#06050c', mote: '#e4d9ff', stone: '#9690b2', robe: '#b4aed0', shade: '#00000055' }),
});
const paint = (style) => ANNEX_PAINT[style] || ANNEX_PAINT.ember;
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
    case 'annexArch': { flag(ctx, P, px, py, s, d); ctx.fillStyle = P.wall[1]; ctx.fillRect(px, py, s * .14, s + 1); ctx.fillRect(px + s * .86, py, s * .14 + 1, s + 1); ctx.fillStyle = P.accent; ctx.fillRect(px, py, s * .14, Math.max(1, s * .05)); ctx.fillRect(px + s * .86, py, s * .14 + 1, Math.max(1, s * .05)); return true; }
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
