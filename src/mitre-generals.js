// The White Mitre's generals (docs/machine-homeworld-story.md Act III; Machine Homeworld phase 4a): the Glazier (her firer, required), the
// Concord (five porcelain figures with one voice and one health, required) and the Ligature (red sinew strung between two spires,
// optional). mitre-run.ts lays them on their floors; monster-pack.ts hands each frame here (generalFrame) in place of the shared brain, so
// every move is this module's: chosen in a hashed turn among those that fit, telegraphed on the ground for its whole windup, then struck.
//
// The moves (every one marked before it lands; mitre-render.ts draws what the shared telegraphs cannot):
//   The Glazier
//     glazePour     glaze poured across the Wayfarer's spot (a bar, marked); it lands, then hardens into a low wall (at most `walls`, oldest
//                   first). A wall stays hot for a moment (standing on it then burns, once), then it is cover: it stops the Glazier's glob.
//     glazeGlob     a glob of glaze flung down a marked lane; a wall between them stops it.
//     ladleSweep    the long ladle swung round its front (an arc).
//     glazeFiring   the court's kilns vent in turn along their floor channels: each channel glows, then burns (lanes to step out of).
//     glazeCrazing  cracks run through every standing wall (each marked), then they burst into shards: a wall is cover until it is not.
//     glostCoat     it glazes itself over: while the coat holds, a blow only lands in part; heavy blows (or enough of them) shatter it.
//   The Concord (the figure carrying the red seam takes full damage; the others pass on a share to the one health they all have)
//     concordFormation  all five line up abreast and lunge down parallel lanes, with gaps between to stand in.
//     concordTurn       they shatter and stand again in each other's places, and the seam moves (no damage).
//     concordChorus     all five point; their beams meet on one marked spot, which follows, then locks.
//     concordKneel      below half its health, figures step down off the hall's plinths as thralls (at most `kneel.cap` alive).
//     concordStrike     the figure nearest the Wayfarer swings round its front (an arc).
//   The Ligature (hung in its cables out of reach while either anchor stands; cut both and it drops onto the span)
//     ligatureReel  a cable thrown down a marked lane; caught, the Wayfarer is drawn in toward it for a while.
//     ligatureSnap  cables whip across the span along marked rows.
//     ligatureDrop  a whole span segment is marked well ahead, then sags hard on its cables: a heavy blow to anyone on it. The ground is
//                   not changed (the span is the same on every visit), and the mark always gets its full warning.
//     ligatureLash  dropped onto the span, it lashes round its front (an arc).
//
// State. Kept with the creature (so a save in the middle of the fight keeps it): the Glazier's walls and coat; the Concord's seam and its
// one health (the head figure's `concordPool`); the Ligature's anchors (creatures of their own) and whether it is down on the span. A
// move under way is not kept (resetGeneralRuntime, as every foe's move is let go on a reload). Every choice is hashed from stable ids (no
// Math.random); every pool is capped; nothing is allocated per frame past a move's own small record when it begins.
import { hashSeed } from "./random.js?v=r1252-f6f61aefba58";
import { startThrall } from "./machine-thralls.js?v=r1252-f6f61aefba58";

const TAU = Math.PI * 2;
export const MITRE_GENERALS = {
  version: 1,
  notice: 9, // a general wakes once the Wayfarer comes within this many tiles (or once it is hurt)
  gap: 1.1, // seconds between one move's end and the next
  glazier: { speed: 2.1, keep: 2.2, walls: 6, hot: 1.6, pour: { reach: 6, half: 1.6, width: .5 }, glob: { length: 9, width: .4 }, sweep: { reach: 2.1, arc: 150 },
    fire: { order: 3, every: .9, warn: 1.1, burn: .7, width: .65 }, craze: { min: 2, radius: 1.1 }, coat: { share: .22, keep: .35, heavy: .07, below: .95 } },
  concord: { figures: 5, share: .25, speed: 2.3, keep: 2, ring: 2.3, formation: { dist: 4.5, gap: 2.2, length: 7.5, width: .45, speed: 11 }, chorus: { r: 1.4, track: .55, follow: 5 },
    kneel: { below: .5, cap: 3, kinds: [["ashling", "small"], ["ashenHound", "medium"], ["coilStalker", "medium"]] }, strike: { reach: 1.8, arc: 140 } },
  ligature: { speed: 1.9, keep: 2, anchorHp: .16, reel: { length: 9, width: .6, pull: 3.4, hold: 1.4 }, snap: { width: .7, apart: 3 }, drop: { warn: 2.4 }, lash: { reach: 2.2, arc: 140 } },
  text: {
    coatOn: "The Glazier's armour runs wet and sets again, glossy as a new pot.",
    coatOff: "The glost coat shatters off the Glazier in a shower of glassy flakes.",
    turn: "The five shatter like dropped plates and stand up again in each other's places. The red seam has moved.",
    kneel: "Figures step down off the plinths, stiff at first, then quick.",
    low: "The last anchor parts and the Ligature drops onto the span, cables trailing behind it.",
  },
};
const GX = MITRE_GENERALS, GL = GX.glazier, CO = GX.concord, LI = GX.ligature;
export const GENERAL_KINDS = new Set(["glazier", "concord", "ligature", "ligatureAnchor"]);
// The moves. Times are seconds; `damage` multiplies the general's damage. `scheduled`: only this module starts them (never the shared brain).
const mv = (id, name, range, cooldown, windup, recover, damage, tags, text, extra = {}) => ({ id, name, range, cooldown, windup, recover, damage, tags, text, scheduled: true, ...extra });
export const GENERAL_ATTACKS = {
  glazePour: mv("glazePour", "Glaze Pour", [0, 7], 5, 1.1, .8, 1.1, ["ranged"], "The Glazier swings its ladle back and a bar of glaze is marked across where you stand. It lands, and hardens into a low wall: cover, for a while.", { los: true }),
  glazeGlob: mv("glazeGlob", "Glaze Glob", [2.5, 9], 3.6, .8, .7, .9, ["ranged"], "A glob of glaze down the marked lane. A glaze wall between you stops it.", { los: true }),
  ladleSweep: mv("ladleSweep", "Ladle Sweep", [0, 3], 3, .75, .8, 1.15, ["melee"], "The long ladle swung round its front. Step out of the arc, or roll through it.", { los: true }),
  glazeFiring: mv("glazeFiring", "Firing", [0, 16], 9, 0, .9, 1.3, ["control"], "The kilns round the court vent in turn: each channel glows, then burns. Step out of the glowing lanes."),
  glazeCrazing: mv("glazeCrazing", "Crazing", [0, 16], 8, 1.4, .9, 1.2, ["control"], "Cracks run through every glaze wall at once, and they burst into shards. Get clear of the walls."),
  glostCoat: mv("glostCoat", "Glost Coat", [0, 16], 14, .9, .6, 0, ["buff"], "The Glazier glazes itself over: while the coat holds, your blows land only in part. Heavy blows shatter it."),
  concordFormation: mv("concordFormation", "Formation", [0, 11], 6, 1.1, .9, 1.1, ["charge"], "All five line up abreast and lunge down parallel lanes. Stand in a gap between the lanes."),
  concordTurn: mv("concordTurn", "Turn", [0, 16], 8, .6, .4, 0, ["buff"], "The five shatter and stand again in each other's places, and the red seam moves. Find it again."),
  concordChorus: mv("concordChorus", "Chorus", [0, 12], 7, 1.4, .8, 1.4, ["ranged"], "All five point, and their beams meet on one marked spot. It follows you, then locks: be off it.", { los: true }),
  concordKneel: mv("concordKneel", "Kneel", [0, 16], 12, 1, .6, 0, ["summon"], "Below half its strength, figures step down off the plinths as thralls."),
  concordStrike: mv("concordStrike", "Concord Strike", [0, 16], 2.6, .7, .7, 1, ["melee"], "The figure nearest you swings round its front. Step out of the arc."),
  ligatureReel: mv("ligatureReel", "Reel", [1.5, 10], 6, .9, .7, .6, ["control"], "A cable is thrown down the marked lane. Caught, you are drawn in toward the Ligature: step off the lane.", { los: true }),
  ligatureSnap: mv("ligatureSnap", "Snap", [0, 22], 4.5, 1, .7, 1, ["ranged"], "Cables whip across the span along the marked rows. Stand between them."),
  ligatureDrop: mv("ligatureDrop", "Drop", [0, 22], 8, 2.4, .9, 2.2, ["control"], "A whole span segment is marked well ahead; then it sags hard on its cables. Be off it."),
  ligatureLash: mv("ligatureLash", "Lash", [0, 3], 2.8, .7, .7, 1.1, ["melee"], "Dropped onto the span, the Ligature lashes round its front. Step out of the arc."),
};
const MOVES = { glazier: ["glazePour", "glazeGlob", "ladleSweep", "glazeFiring", "glazeCrazing", "glostCoat"], concord: ["concordFormation", "concordChorus", "concordStrike", "concordTurn", "concordKneel"], ligature: ["ligatureReel", "ligatureSnap", "ligatureDrop", "ligatureLash"] };

let K = null; // monster-pack.js?v=r1252-f6f61aefba58's helpers: { bodyRadius, damageOf }
export function installGeneralKit(kit) { K = kit; }
const hyp = (x, y) => Math.sqrt(x * x + y * y);
const unit = (x, y) => { const m = hyp(x, y); return m > 1e-9 ? { x: x / m, y: y / m } : { x: 1, y: 0 }; };
const br = (e) => K?.bodyRadius ? K.bodyRadius(e) : Math.max(.28, Number(e?.bodyRadius) || .38);
const dmg = (e, id) => Math.max(1, Math.ceil(K?.damageOf ? K.damageOf(e, id) : (Number(e.damage) || 1) * (GENERAL_ATTACKS[id]?.damage ?? 1)));
const hit = (e, w, id) => !!w.hurt(e, dmg(e, id), { jumpable: false, source: id });
const toPhase = (s, phase, t) => { s.phase = phase; s.t = t; };
// The distance from (px, py) to the segment (x0, y0)-(x1, y1). Pure.
export function segDist(px, py, x0, y0, x1, y1) { const dx = x1 - x0, dy = y1 - y0, L = dx * dx + dy * dy, k = L > 0 ? Math.max(0, Math.min(1, ((px - x0) * dx + (py - y0) * dy) / L)) : 0; return hyp(px - x0 - dx * k, py - y0 - dy * k); }
// Whether segments a-b and c-d cross. Pure.
export function segCross(ax, ay, bx, by, cx, cy, dx, dy) { const o = (px, py, qx, qy, rx, ry) => Math.sign((qx - px) * (ry - py) - (qy - py) * (rx - px)); return o(ax, ay, bx, by, cx, cy) * o(ax, ay, bx, by, dx, dy) < 0 && o(cx, cy, dx, dy, ax, ay) * o(cx, cy, dx, dy, bx, by) < 0; }
const inArc = (e, p, aim, r, arc) => { const dx = p.x - e.x, dy = p.y - e.y, m = hyp(dx, dy); return m <= r + .3 && (m < .25 || Math.acos(Math.max(-1, Math.min(1, (dx * aim.x + dy * aim.y) / m))) <= arc * Math.PI / 360); };
const inLane = (p, x, y, a, len, half) => { const f = (p.x - x) * a.x + (p.y - y) * a.y; return f >= -.2 && f <= len + .3 && Math.abs((p.x - x) * -a.y + (p.y - y) * a.x) <= half + .3; };
const face = (e, x) => { if (Math.abs(x) > .05) e.facingX = x >= 0 ? 1 : -1; };

// ---------------------------------------------------------------- the Glazier
// A wall between (ax, ay) and (bx, by) (the glob's stop). Pure.
export function wallBetween(walls, ax, ay, bx, by) { for (const q of walls || []) if (segCross(ax, ay, bx, by, q.x0, q.y0, q.x1, q.y1)) return true; return false; }
function addWall(e, x, y, a) { const P = GL.pour, nx = -a.y * P.half, ny = a.x * P.half, walls = (e.glazierWalls = Array.isArray(e.glazierWalls) ? e.glazierWalls : []);
  walls.push({ x0: +(x - nx).toFixed(3), y0: +(y - ny).toFixed(3), x1: +(x + nx).toFixed(3), y1: +(y + ny).toFixed(3), hot: GL.hot, burnt: false }); while (walls.length > GL.walls) walls.shift(); } // oldest first
const pourSpot = (e, t, a) => { const R = GL.pour.reach + br(e), dx = t.x - e.x, dy = t.y - e.y, m = hyp(dx, dy); return m <= R ? { x: t.x, y: t.y } : { x: e.x + a.x * R, y: e.y + a.y * R }; };
// The coat: what landed since the last frame lands only in part (`keep`); the coat soaks the rest and breaks once spent, or at once under a
// heavy blow. True when it broke this frame.
function coatFrame(e, s, w) {
  const C = GL.coat, last = Number(e.glazierLast); e.glazierLast = e.hp;
  if (!(e.glazierCoat > 0) || !Number.isFinite(last)) return false;
  const lost = last - e.hp; if (!(lost > 0)) return false;
  const heavy = lost >= (Number(e.maxHp) || 1) * C.heavy; e.hp = Math.min(e.maxHp, e.hp + lost * (1 - C.keep)); e.glazierLast = e.hp; e.glazierCoat -= lost;
  if (e.glazierCoat > 0 && !heavy) return false;
  e.glazierCoat = 0; w.say?.(GX.text.coatOff); if (s.attack) finish(e, s); s.gap = Math.max(s.gap || 0, 1.6); return true; // a poise break: the move in hand is let go
}
function glazierFrame(e, s, w) {
  coatFrame(e, s, w);
  const walls = e.glazierWalls, p = w.player; if (!Array.isArray(walls)) return;
  for (const q of walls) { if (!(q.hot > 0)) continue; q.hot = Math.max(0, q.hot - w.dt); if (!q.burnt && p.hp > 0 && segDist(p.x, p.y, q.x0, q.y0, q.x1, q.y1) <= GL.pour.width) { q.burnt = true; w.hurt(e, Math.max(1, Math.ceil(dmg(e, "glazePour") * .5)), { jumpable: true, source: "glazePour" }); } }
}

// ---------------------------------------------------------------- the Concord
// The figures, the head first (its `concordIds` order: the seam is an index into it). Bounded: one pass over the foes.
function figures(e, w, out) { out.length = 0; const ids = e.concordIds; if (!Array.isArray(ids)) return out; for (const id of ids) { let f = null; for (const q of w.enemies || []) if (q.id === id) { f = q; break; } out.push(f); } return out; }
const FIGS = [];
// One health over five bodies: the seamed figure's health is the pool; each other figure's is the pool over its share, so a blow on it
// takes only that share from the pool and fells it exactly when the pool would fall. Every figure is set from the pool. Pure on its inputs.
export function concordApply(head, figs) {
  const max = Number(head.concordMax) || 1, pool = Math.max(0, Number(head.concordPool) || 0);
  figs.forEach((f, i) => { if (!f || f.dead) return; const seamed = i === head.concordSeam; f.concordSeamed = seamed; f.maxHp = seamed ? max : Math.round(max / CO.share); f.hp = seamed ? pool : pool / CO.share; f.concordSync = f.hp; });
}
// What landed on any figure since the last frame comes off the pool (in full on the seamed one, a share on the others). Pure on its inputs.
export function concordReconcile(head, figs) {
  let lost = 0; figs.forEach((f, i) => { if (!f || f.dead || !Number.isFinite(f.concordSync)) return; const d = f.concordSync - f.hp; if (d > 0) lost += d * (i === head.concordSeam ? 1 : CO.share); });
  if (lost > 0) head.concordPool = Math.max(1, (Number(head.concordPool) || 0) - lost); // never to nothing between blows: the next one fells all five
  concordApply(head, figs); return lost;
}
function concordFrame(e, s, w) {
  const figs = figures(e, w, FIGS); concordReconcile(e, figs);
  if (s.attack) return;
  const p = w.player, a = unit(p.x - e.x, p.y - e.y), base = Math.atan2(a.y, a.x) + Math.PI; // the others stand round the head, behind it
  for (let i = 1; i < figs.length; i++) { const f = figs[i]; if (!f || f.dead) continue; const ang = base + (i - 2.5) * .75, tx = e.x + Math.cos(ang) * CO.ring, ty = e.y + Math.sin(ang) * CO.ring, dx = tx - f.x, dy = ty - f.y, m = hyp(dx, dy);
    if (m > .2) { const st = Math.min(m, CO.speed * 1.2 * w.dt); w.move(f, dx / m * st, dy / m * st); } face(f, p.x - f.x); }
}
const tellAll = (figs, tele) => { for (const f of figs) if (f && !f.dead && f.pack) f.pack.tele = tele ? { ...tele } : null; };

// ---------------------------------------------------------------- the Ligature
const anchorsUp = (e, w) => { let n = 0; for (const q of w.enemies || []) if (!q.dead && q.ligAnchorOf === e.id) n++; return n; };
function ligatureFrame(e, s, w) {
  const up = anchorsUp(e, w);
  if (!e.ligLow && up === 0) { e.ligLow = true; w.say?.(GX.text.low); if (s.attack) finish(e, s); s.gap = 1.2; }
  e.untargetable = !e.ligLow; // hung in its cables: nothing reaches it
  const h = e.ligHang; if (!e.ligLow && h && Number.isFinite(h.x)) { e.x = h.x; e.y = h.y; }
}
// The span segment holding row `y`, or null. Pure.
export function segmentAt(segs, y) { const r = Math.round(y); for (let i = 0; i < (segs || []).length; i++) if (r >= segs[i][0] && r <= segs[i][1]) return i; return null; }

// ---------------------------------------------------------------- which moves may begin
const CAN = {
  glazeFiring: (e) => Array.isArray(e.glazierChannels) && e.glazierChannels.length > 0,
  glazeCrazing: (e) => (e.glazierWalls?.length || 0) >= GL.craze.min,
  glazeGlob: (e, s, w) => !wallBetween(e.glazierWalls, e.x, e.y, w.player.x, w.player.y),
  glostCoat: (e) => !(e.glazierCoat > 0) && e.hp < e.maxHp * GL.coat.below,
  concordKneel: (e, s, w) => { if (!(Number(e.concordPool) < (Number(e.concordMax) || 1) * CO.kneel.below)) return false; let n = 0; for (const q of w.enemies || []) if (!q.dead && q.crownSpawnOf === e.id) n++; return n < CO.kneel.cap && (e.concordStatues || []).some((q) => !statueDown(w, q.id)); },
  concordTurn: (e) => Array.isArray(e.concordIds) && e.concordIds.length > 1,
  concordStrike: (e, s, w) => { let best = Infinity; for (const f of figures(e, w, FIGS)) if (f && !f.dead) best = Math.min(best, hyp(w.player.x - f.x, w.player.y - f.y) - br(f)); return best <= CO.strike.reach + .4; }, // the nearest figure within its reach
  ligatureLash: (e) => !!e.ligLow,
  ligatureSnap: (e) => Array.isArray(e.ligSegments) && !!e.ligSpan,
  ligatureDrop: (e) => Array.isArray(e.ligSegments) && !!e.ligSpan,
};
const statueDown = (w, id) => { for (const o of w.map?.objects || []) if (o.id === id) return o.state === "empty"; return true; };
function ready(e, s, w, id, d) {
  const A = GENERAL_ATTACKS[id]; if (!A || (s.cd?.[id] || 0) > 0) return false; const [lo, hi] = A.range;
  if (d < lo || d > hi + br(e)) return false; if (A.los && w.los && !w.los(e, w.player)) return false; return CAN[id] ? !!CAN[id](e, s, w, d) : true;
}
// The next move: the first that fits, in a turn that starts at a hashed place (stable ids, the move count). Null when none fits.
export function chooseGeneralMove(e, s, w) {
  const list = MOVES[e.kind]; if (!list) return null; const p = w.player, d = hyp(p.x - e.x, p.y - e.y), k0 = hashSeed(`${e.id}:general:${s.seq || 0}`) % list.length;
  for (let k = 0; k < list.length; k++) { const id = list[(k0 + k) % list.length]; if (ready(e, s, w, id, d)) return id; } return null;
}
function begin(e, s, w, id) {
  const A = GENERAL_ATTACKS[id], p = w.player; s.cd ||= {};
  s.attack = id; s.phase = "windup"; s.t = A.windup; s.windupTotal = A.windup; s.seq = (s.seq || 0) + 1; s.cd[id] = A.cooldown;
  s.data = { aim: unit(p.x - e.x, p.y - e.y), target: { x: p.x, y: p.y } }; face(e, p.x - e.x); e.generalPose = `${id}:wind`;
  START[id]?.(e, s, w);
}
function finish(e, s) { if (e.kind === "concord") e.concordTells = false; s.attack = null; s.phase = null; s.tele = null; s.data = null; s.gap = GX.gap; e.generalPose = null; }

// ---------------------------------------------------------------- the moves
const START = {
  glazePour(e, s) { const d = s.data; d.spot = pourSpot(e, d.target, d.aim); s.tele = { type: "brace" }; },
  glazeGlob(e, s) { const d = s.data; s.tele = { type: "rect", aim: d.aim, length: GL.glob.length, width: GL.glob.width }; },
  ladleSweep(e, s) { const d = s.data; s.tele = { type: "arc", aim: d.aim, radius: br(e) + GL.sweep.reach, arc: GL.sweep.arc }; },
  glazeFiring(e, s) { const F = GL.fire, n = Math.min(F.order, e.glazierChannels.length), all = e.glazierChannels.map((_, i) => i), d = s.data; d.order = [];
    for (let k = 0; k < n; k++) { const j = hashSeed(`${e.id}:firing:${s.seq}:${k}`) % all.length; d.order.push(all.splice(j, 1)[0]); }
    d.el = 0; d.hit = d.order.map(() => false); s.t = s.windupTotal = F.warn + (n - 1) * F.every + F.burn; s.tele = { type: "brace" }; },
  glazeCrazing(e, s) { s.tele = { type: "brace" }; s.data.n = e.glazierWalls.length; },
  glostCoat(e, s) { s.tele = { type: "shimmer" }; },
  concordFormation(e, s, w) { const F = CO.formation, d = s.data, p = w.player, figs = figures(e, w, []), n = { x: -d.aim.y, y: d.aim.x }, cx = p.x - d.aim.x * F.dist, cy = p.y - d.aim.y * F.dist;
    const order = figs.map((_, i) => i); for (let k = order.length - 1; k > 0; k--) { const j = hashSeed(`${e.id}:formation:${s.seq}:${k}`) % (k + 1); [order[k], order[j]] = [order[j], order[k]]; }
    d.lanes = []; figs.forEach((f, i) => { if (!f || f.dead) return; const k = order[i] - (figs.length - 1) / 2, x = cx + n.x * k * F.gap, y = cy + n.y * k * F.gap; if (!w.open || w.open(x, y)) { f.x = x; f.y = y; }
      d.lanes.push({ id: f.id, x: f.x, y: f.y, run: 0, hit: false }); face(f, d.aim.x); });
    tellAll(figs, { type: "lane", aim: d.aim, length: F.length, width: F.width }); },
  concordTurn(e, s, w) { tellAll(figures(e, w, []), { type: "brace" }); },
  concordChorus(e, s, w) { const d = s.data; d.mark = { x: d.target.x, y: d.target.y }; s.tele = { type: "circle", x: d.mark.x, y: d.mark.y, radius: CO.chorus.r, locked: false, total: GENERAL_ATTACKS.concordChorus.windup }; tellAll(figures(e, w, []).slice(1), { type: "brace" }); },
  concordKneel(e, s) { s.tele = { type: "brace" }; },
  concordStrike(e, s, w) { const p = w.player, d = s.data; let best = null, bd = Infinity; for (const f of figures(e, w, [])) { if (!f || f.dead) continue; const m = hyp(p.x - f.x, p.y - f.y); if (m < bd) { bd = m; best = f; } }
    best ||= e; d.by = best.id; d.aim = unit(p.x - best.x, p.y - best.y); face(best, d.aim.x); if (best.pack) best.pack.tele = { type: "arc", aim: d.aim, radius: br(best) + CO.strike.reach, arc: CO.strike.arc }; },
  ligatureReel(e, s, w) { const R = LI.reel, d = s.data; d.len = K?.rayLength ? Math.max(1, K.rayLength(w, e, d.aim, R.length)) : R.length; s.tele = { type: "rect", aim: d.aim, length: d.len, width: R.width }; },
  ligatureSnap(e, s, w) { const d = s.data, S = e.ligSegments, y0 = S[S.length - 1][0], y1 = S[0][1], p = w.player, a = Math.max(y0, Math.min(y1, Math.round(p.y)));
    let b = y0 + hashSeed(`${e.id}:snap:${s.seq}`) % (y1 - y0 + 1); if (Math.abs(b - a) < LI.snap.apart) b = a + LI.snap.apart <= y1 ? a + LI.snap.apart : a - LI.snap.apart; d.rows = [a, Math.max(y0, Math.min(y1, b))]; s.tele = { type: "brace" }; },
  ligatureDrop(e, s, w) { const d = s.data, S = e.ligSegments; let i = segmentAt(S, w.player.y); if (i == null) i = hashSeed(`${e.id}:drop:${s.seq}`) % S.length; d.seg = i; s.tele = { type: "brace" }; },
  ligatureLash(e, s) { const d = s.data; s.tele = { type: "arc", aim: d.aim, radius: br(e) + LI.lash.reach, arc: LI.lash.arc }; },
};
const strikeEnd = (e, s, id) => { s.tele = null; e.generalPose = `${id}:strike`; toPhase(s, "recover", GENERAL_ATTACKS[id].recover); };
const RUN = {
  glazePour(e, s, w) { if (s.phase !== "windup" || s.t > 0) return; const d = s.data, p = w.player, a = d.aim, P = GL.pour, nx = -a.y * P.half, ny = a.x * P.half;
    if (segDist(p.x, p.y, d.spot.x - nx, d.spot.y - ny, d.spot.x + nx, d.spot.y + ny) <= P.width + .3) hit(e, w, "glazePour"); addWall(e, d.spot.x, d.spot.y, a); const q = e.glazierWalls[e.glazierWalls.length - 1]; q.burnt = true; /* its landing was its blow */ strikeEnd(e, s, "glazePour"); },
  glazeGlob(e, s, w) { if (s.phase !== "windup" || s.t > 0) return; const d = s.data, p = w.player; if (inLane(p, e.x, e.y, d.aim, GL.glob.length, GL.glob.width) && !wallBetween(e.glazierWalls, e.x, e.y, p.x, p.y) && (!w.los || w.los(e, p, true))) hit(e, w, "glazeGlob"); strikeEnd(e, s, "glazeGlob"); },
  ladleSweep(e, s, w) { if (s.phase !== "windup" || s.t > 0) return; if (inArc(e, w.player, s.data.aim, br(e) + GL.sweep.reach, GL.sweep.arc) && (!w.los || w.los(e, w.player))) hit(e, w, "ladleSweep"); strikeEnd(e, s, "ladleSweep"); },
  glazeFiring(e, s, w) { if (s.phase !== "windup") return; const F = GL.fire, d = s.data, p = w.player; d.el += w.dt;
    d.order.forEach((ci, k) => { const t0 = k * F.every + F.warn, ch = e.glazierChannels[ci]; if (d.hit[k] || d.el < t0 || d.el > t0 + F.burn || !ch) return; if (segDist(p.x, p.y, ch.x0, ch.y0, ch.x1, ch.y1) <= F.width) { d.hit[k] = true; hit(e, w, "glazeFiring"); } });
    if (s.t <= 0) strikeEnd(e, s, "glazeFiring"); },
  glazeCrazing(e, s, w) { if (s.phase !== "windup" || s.t > 0) return; const p = w.player; for (const q of e.glazierWalls || []) if (segDist(p.x, p.y, q.x0, q.y0, q.x1, q.y1) <= GL.craze.radius) { hit(e, w, "glazeCrazing"); break; }
    e.glazierWalls = []; w.shake?.(.12, .2); strikeEnd(e, s, "glazeCrazing"); },
  glostCoat(e, s, w) { if (s.phase !== "windup" || s.t > 0) return; e.glazierCoat = Math.round((Number(e.maxHp) || 1) * GL.coat.share); e.glazierLast = e.hp; w.say?.(GX.text.coatOn); strikeEnd(e, s, "glostCoat"); },
  concordFormation(e, s, w) { const F = CO.formation, d = s.data, p = w.player;
    if (s.phase === "windup") { if (s.t <= 0) { toPhase(s, "active", F.length / F.speed + .1); e.generalPose = "concordFormation:lunge"; } return; }
    if (s.phase !== "active") return;
    for (const L of d.lanes) { const f = (w.enemies || []).find((q) => q.id === L.id); if (!f || f.dead) continue; const st = Math.min(F.speed * w.dt, Math.max(0, F.length - L.run)); if (st > 0) { w.move(f, d.aim.x * st, d.aim.y * st); L.run += st; if (f.pack?.tele) f.pack.tele.length = Math.max(.2, F.length - L.run); }
      if (!L.hit && inLane(p, L.x, L.y, d.aim, Math.min(L.run + br(f), F.length), F.width)) { L.hit = true; if (!d.hitAny) { d.hitAny = true; hit(e, w, "concordFormation"); } } }
    if (s.t <= 0 || d.lanes.every((L) => L.run >= F.length - 1e-6)) { tellAll(figures(e, w, []), null); strikeEnd(e, s, "concordFormation"); } },
  concordTurn(e, s, w) { if (s.phase !== "windup" || s.t > 0) return; const figs = figures(e, w, []).filter((f) => f && !f.dead), spots = figs.map((f) => ({ x: f.x, y: f.y }));
    for (let k = spots.length - 1; k > 0; k--) { const j = hashSeed(`${e.id}:turn:${s.seq}:${k}`) % k; [spots[k], spots[j]] = [spots[j], spots[k]]; } // never in its own place (a cycle)
    figs.forEach((f, i) => { f.x = spots[i].x; f.y = spots[i].y; });
    const n = (e.concordIds || []).length; if (n > 1) e.concordSeam = ((Number(e.concordSeam) || 0) + 1 + hashSeed(`${e.id}:seam:${s.seq}`) % (n - 1)) % n;
    concordApply(e, figures(e, w, FIGS)); tellAll(figures(e, w, []), null); w.say?.(GX.text.turn); strikeEnd(e, s, "concordTurn"); },
  concordChorus(e, s, w) { const C = CO.chorus, d = s.data, p = w.player; if (s.phase !== "windup") return;
    if (1 - Math.max(0, s.t) / (s.windupTotal || 1) < C.track) { const k = Math.min(1, w.dt * C.follow); d.mark.x += (p.x - d.mark.x) * k; d.mark.y += (p.y - d.mark.y) * k; if (s.tele) { s.tele.x = d.mark.x; s.tele.y = d.mark.y; } }
    else if (s.tele) s.tele.locked = true;
    if (s.t <= 0) { if (hyp(p.x - d.mark.x, p.y - d.mark.y) <= C.r + .15) hit(e, w, "concordChorus"); tellAll(figures(e, w, []).slice(1), null); strikeEnd(e, s, "concordChorus"); } },
  concordKneel(e, s, w) { if (s.phase !== "windup" || s.t > 0) return; const Kn = CO.kneel; let live = 0; for (const q of w.enemies || []) if (!q.dead && q.crownSpawnOf === e.id) live++;
    let made = Number(e.concordKnelt) || 0;
    for (const st of e.concordStatues || []) { if (live >= Kn.cap) break; if (statueDown(w, st.id)) continue; const [kind, cls] = Kn.kinds[made % Kn.kinds.length], c = w.spawnMinion?.(e, kind, st.x, st.y + 1, made); made++;
      for (const o of w.map?.objects || []) if (o.id === st.id) o.state = "empty"; if (!c) continue; w.regionScale?.(c); c.crownSpawnOf = e.id; startThrall(c, cls, 0, true); live++; }
    e.concordKnelt = made; w.say?.(GX.text.kneel); strikeEnd(e, s, "concordKneel"); },
  concordStrike(e, s, w) { const d = s.data, f = (w.enemies || []).find((q) => q.id === d.by) || e; if (s.phase !== "windup" || s.t > 0) return;
    if (!f.dead && inArc(f, w.player, d.aim, br(f) + CO.strike.reach, CO.strike.arc)) hit(e, w, "concordStrike"); if (f.pack) f.pack.tele = null; strikeEnd(e, s, "concordStrike"); },
  ligatureReel(e, s, w) { const R = LI.reel, d = s.data, p = w.player;
    if (s.phase === "windup") { if (s.t > 0) return; s.tele = null; if (inLane(p, e.x, e.y, d.aim, d.len, R.width)) { d.caught = true; hit(e, w, "ligatureReel"); toPhase(s, "active", R.hold); e.generalPose = "ligatureReel:hold"; } else strikeEnd(e, s, "ligatureReel"); return; }
    if (s.phase === "active") { const m = hyp(p.x - e.x, p.y - e.y); if (m > br(e) + .9) w.push?.(e, -Math.min(R.pull * w.dt, m - br(e) - .9), R.length + 2); /* drawn in: a push toward it */ if (s.t <= 0) { d.caught = false; strikeEnd(e, s, "ligatureReel"); } } },
  ligatureSnap(e, s, w) { if (s.phase !== "windup" || s.t > 0) return; const d = s.data, p = w.player, [x0, x1] = e.ligSpan; if (p.x >= x0 - .5 && p.x <= x1 + .5 && d.rows.some((r) => Math.abs(p.y - r) <= LI.snap.width)) hit(e, w, "ligatureSnap"); strikeEnd(e, s, "ligatureSnap"); },
  ligatureDrop(e, s, w) { if (s.phase !== "windup" || s.t > 0) return; const d = s.data, p = w.player, [x0, x1] = e.ligSpan, g = e.ligSegments[d.seg];
    if (g && p.x >= x0 - .5 && p.x <= x1 + .5 && p.y >= g[0] - .5 && p.y <= g[1] + .5) hit(e, w, "ligatureDrop"); w.shake?.(.14, .25); strikeEnd(e, s, "ligatureDrop"); },
  ligatureLash(e, s, w) { if (s.phase !== "windup" || s.t > 0) return; if (inArc(e, w.player, s.data.aim, br(e) + LI.lash.reach, LI.lash.arc)) hit(e, w, "ligatureLash"); strikeEnd(e, s, "ligatureLash"); },
};

// ---------------------------------------------------------------- every frame (monster-pack.ts updatePackMonster, before the shared brain)
// True for a general (its frame is spent here, the shared brain never runs for it), false for anything else. A paused frame (dt 0)
// changes nothing.
export function generalFrame(e, s, w) {
  if (!GENERAL_KINDS.has(e?.kind)) return false;
  if (e.dead) { if (s) s.tele = null; return true; }
  if (!(w.dt > 0)) return true;
  e.hitFlash = Math.max(0, (Number(e.hitFlash) || 0) - w.dt); e.hitStun = 0;
  if (e.kind === "ligatureAnchor" || (e.kind === "concord" && !e.concordIds)) return true; // an anchor stands; a figure other than the head is moved by the head
  s.cd ||= {}; for (const id of Object.keys(s.cd)) if (s.cd[id] > 0) s.cd[id] = Math.max(0, s.cd[id] - w.dt);
  if (e.kind === "glazier") glazierFrame(e, s, w); else if (e.kind === "concord") concordFrame(e, s, w); else ligatureFrame(e, s, w);
  if (e.dead) return true;
  if (e.kind === "concord" && !s.attack && e.concordTells !== true) { e.concordTells = true; for (const q of w.enemies || []) if (q.concordOf === e.id && q.pack) q.pack.tele = null; } // a move's marks go with it
  const p = w.player, d = hyp(p.x - e.x, p.y - e.y);
  if (!e.aggro) { if (d <= GX.notice || e.hp < e.maxHp || (e.kind === "concord" && Number(e.concordPool) < Number(e.concordMax))) e.aggro = true; else return true; }
  if (s.attack) { s.t -= w.dt; RUN[s.attack]?.(e, s, w); if (s.attack && s.phase === "recover" && s.t <= 0) finish(e, s); return true; }
  if (!(p.hp > 0)) return true;
  face(e, p.x - e.x);
  const M = e.kind === "glazier" ? GL : e.kind === "concord" ? CO : LI;
  if (!(e.kind === "ligature" && !e.ligLow) && d > M.keep) { const st = Math.min(d - M.keep, M.speed * w.dt); if (!w.move(e, (p.x - e.x) / d * st, (p.y - e.y) / d * st)) w.detour?.(e, st); }
  s.gap = (Number(s.gap) || 0) - w.dt; if (s.gap > 0) return true;
  const id = chooseGeneralMove(e, s, w); if (id) begin(e, s, w, id); else s.gap = .3;
  return true;
}
// A reload: no move resumes mid-way (its telegraphs go with it); the Glazier's walls cool, its coat and the Concord's seam and pool are
// kept, the Ligature hangs or lies as it did.
export function resetGeneralRuntime(e) {
  if (!GENERAL_KINDS.has(e?.kind)) return e;
  e.generalPose = null; if (e.pack) { e.pack.attack = null; e.pack.phase = null; e.pack.tele = null; e.pack.data = null; }
  if (Array.isArray(e.glazierWalls)) { e.glazierWalls = e.glazierWalls.slice(-GL.walls).map((q) => ({ x0: +q.x0 || 0, y0: +q.y0 || 0, x1: +q.x1 || 0, y1: +q.y1 || 0, hot: 0, burnt: true })); }
  if (e.kind === "glazier") e.glazierLast = e.hp;
  if (e.kind === "ligature") e.untargetable = !e.ligLow;
  return e;
}
// The pose contract the art reads (never timing): e.generalPose ("<move>:wind" | "<move>:strike" | a move's own), the windup share.
export function generalWindup(e) { const s = e?.pack; if (!s?.attack || s.phase !== "windup") return 0; return Math.max(0, Math.min(1, 1 - Math.max(0, s.t) / (s.windupTotal || 1))); }
