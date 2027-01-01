// Minor tells (2027-01-01, beast tells stage 2): every ordinary monster's and every pack boss's ground warning read as beast tells, so it
// is drawn by the same path, in the same pink, by the same progress rule as a world beast's (beast-tells-draw.ts drawTell). Two sources:
//   a pack telegraph (monster-pack.ts `e.pack.tele`, laid by each move's START): teleTells turns its record into one tell (a few for
//     tendrils) in a fixed scratch pool: arc and cone a sector, rect a lane, lane a lane (or a capsule: `capsule`, a body swept along a
//     segment), circle a circle (an annulus with `r0`), ring the reach (a dashed zone; an inhale a pull), tendrils their lanes. A move
//     may give `sev` (a heavy blow, a pull), `r0` (an inner edge: a sector's or a circle's) and `from` (a lane's start); `left` and
//     `total` give its own lead (else the pack's wind-up: s.t of s.tellTotal). Other types (beams, lasers, blinks, tethers, the
//     angels' and the Void Walker's) keep their own drawing (monster-render.ts drawPackTelegraphs).
//   a legacy creature's melee wind-up (game.ts enemyMeleeGeometry: stab, slam, sweep; `x`, `y` already at its ground point): legacyTell.
//   an arming pack hazard (a mortar's, an ember's, a rupture's circle: monster-render.ts drawPackEffects): warningTell.
// The severity: `minor` for an ordinary monster, a boss's `blow`, a big blow (ATTACK_MODULES `big`) `heavy` (the caller says which).
//
// Pure and self-contained: imports only the contract; nothing is saved; the scratch pool is made once and reused every frame.
import { tellPool, layTell, clearTells, BEAST_TELL_KINDS } from "./beast-tells.js?v=r1573-a97b8b318b36";

export const MINOR_TELLS = Object.freeze({ cap: BEAST_TELL_KINDS.pack.cap, oy: BEAST_TELL_KINDS.pack.oy });
const SCRATCH = tellPool(MINOR_TELLS.cap);
const O = { a: 0, span: 0, r: 0, r0: 0, len: 0, from: 0, half: 0, warn: 0, total: 0, sev: "" }; // the one options record (reused)
const reset = (warn, total, sev) => { O.a = 0; O.span = 0; O.r = 0; O.r0 = 0; O.len = 0; O.from = 0; O.half = 0; O.warn = warn; O.total = total; O.sev = sev; return O; };
const headingOf = (aim) => { const x = Number(aim?.x), y = Number(aim?.y); return Number.isFinite(x) && Number.isFinite(y) && (x || y) ? Math.atan2(y, x) : 0; };
// The types teleTells reads (a tele of any other type is not a ground tell: 0 tells).
export const MINOR_TELE_TYPES = Object.freeze(["arc", "cone", "rect", "lane", "circle", "ring", "tendrils"]);

// The tells of pack telegraph `tele` of a creature standing at (ex, ey): `warn` s left of a `total` s lead, severity `sev`. Returns how
// many it laid in the scratch pool (read them with minorTell(i)); the last call's tells stand until the next call.
export function teleTells(tele, ex, ey, warn, total, sev = "minor") {
  clearTells(SCRATCH); if (!tele || !MINOR_TELE_TYPES.includes(tele.type)) return 0;
  const lead = Number(tele.total) > 0 ? Number(tele.total) : Math.max(0, Number(total) || 0), left = Number.isFinite(Number(tele.left)) ? Math.max(0, Number(tele.left)) : Math.max(0, Number(warn) || 0), S = tele.sev || sev;
  const lay = (kind, x, y, o) => layTell(SCRATCH, "pack", kind, x, y, o) >= 0 ? 1 : 0;
  switch (tele.type) {
    case "arc": case "cone": { const o = reset(left, lead, S); o.a = headingOf(tele.aim); o.span = (Number(tele.arc) || 90) * Math.PI / 360; o.r = Number(tele.type === "cone" ? tele.length : tele.radius) || 1; o.r0 = Number(tele.r0) || 0; return lay("arc", ex, ey, o); }
    case "rect": case "lane": { const o = reset(left, lead, S); o.a = headingOf(tele.aim); o.from = Number(tele.from) || 0; o.len = Number(tele.length) || 1; o.half = Number(tele.width) || .4; return lay(tele.capsule ? "capsule" : "lane", ex, ey, o); }
    case "circle": { if (!Number.isFinite(Number(tele.x)) || !Number.isFinite(Number(tele.y))) return 0; const o = reset(left, lead, S); o.r = Number(tele.radius) || 1; o.r0 = Number(tele.r0) || 0; return lay(o.r0 > 0 ? "annulus" : "circle", Number(tele.x), Number(tele.y), o); }
    case "ring": { const o = reset(left, lead, tele.sev || (tele.inhale ? "force" : "zone")); o.r = Number(tele.radius) || 1; return lay(tele.inhale ? "pull" : "reach", ex, ey, o); }
    case "tendrils": { let n = 0; for (const d of tele.dirs || []) { if (n >= MINOR_TELLS.cap) break; const o = reset(left, lead, S); o.a = headingOf(d); o.len = Number(tele.length) || 1; o.half = Number(tele.width) || .4; n += lay("lane", ex, ey, o); } return n; }
  }
  return 0;
}
// A legacy creature's melee wind-up (enemyMeleeGeometry `q`, `pad` its drawn allowance): one tell.
export function legacyTell(q, pad, warn, total, sev = "minor") {
  clearTells(SCRATCH); if (!q) return 0; const o = reset(warn, total, sev), x = q.x - .5, y = q.y - MINOR_TELLS.oy, reach = (Number(q.range) || 0) + pad;
  if (q.kind === "stab") { o.a = Math.atan2(q.dy, q.dx); o.len = reach; o.half = (Number(q.width) || 0) + pad; return layTell(SCRATCH, "pack", "lane", x, y, o) >= 0 ? 1 : 0; }
  if (q.kind === "slam") { o.r = reach; return layTell(SCRATCH, "pack", "circle", x, y, o) >= 0 ? 1 : 0; }
  o.a = Math.atan2(q.dy, q.dx); o.span = (Number(q.arc) || 90) * Math.PI / 360; o.r = reach; return layTell(SCRATCH, "pack", "arc", x, y, o) >= 0 ? 1 : 0;
}
// An arming ground hazard's circle (monster-render.ts drawPackEffects: a mortar, an ember, a rupture, the worm's cracks...): one circle
// of radius `r` at the origin, `progress` (0..1) of its arming run. Returns the tell.
export function warningTell(r, progress, sev = "minor") { clearTells(SCRATCH); const o = reset(Math.max(0, 1 - progress), 1, sev); o.r = Math.max(.05, Number(r) || 0); layTell(SCRATCH, "pack", "circle", 0, 0, o); return SCRATCH[0]; }
export const minorTell = (i) => SCRATCH[i];
