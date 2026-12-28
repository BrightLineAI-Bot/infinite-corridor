// Part breaks (2026-12-27; the boss catalogue's W1, the Wandering Belfry, lands it): a small reusable framework for bosses whose body
// has parts with health pools of their own (a leg, a yoke, a horn, a wing), Monster Hunter style. A boss names its parts in a frozen
// table (PART_TABLE shape below, e.g. belfry.ts BELFRY_PARTS); this module keeps the parts' record on the creature and decides which
// part a blow went to. It never deals damage itself: a part's pool fills with the damage the body took (the body's health still
// falls as before), and a part breaks once its pool reaches `share` of the body's maximum health. What a break does (a limp, a move
// silenced, a stagger window, a spoil) is the boss's own business.
//
// The record (e.parts): { v, id, dealt: [share of max health dealt to each part], mask: bit i set when part i is broken }. Plain numbers
// and arrays only, so an area snapshot and a hunt record carry it as they are (partState / restoreParts), and a reload keeps every break.
// No allocation per frame: the record is made once; attribution walks the table in place.
//
// A table: { id, version, meleeReach (past the body's radius: a melee blow), partReach (past a ground part's radius: a blow at it; meleeReach
// when absent), parts: [{ id, tag, share, at: [forward, right] (tiles from the body's centre, turned with its
// heading), radius (tiles), reach: "ground" (struck from beside it) | "high" (struck only from above: a ledge, a jump), ranged (the
// share of a blow from out of melee reach that this part takes; 0 or absent: none) }] }.

export const PART_BREAK = Object.freeze({ version: 1, places: 1e4 /* shares are kept to this many places, so a record is short */ });

// The parts record on a creature, made (or remade for another table or version) once.
export function partsOf(e, table) {
  const q = e?.parts, n = table.parts.length;
  if (q && q.v === PART_BREAK.version && q.id === table.id && Array.isArray(q.dealt) && q.dealt.length === n) return q;
  e.parts = { v: PART_BREAK.version, id: table.id, dealt: new Array(n).fill(0), mask: 0 };
  return e.parts;
}
export const partBroken = (e, i) => !!e?.parts && ((Number(e.parts.mask) || 0) & (1 << i)) !== 0;
// How many parts with tag `tag` (any tag when null) are broken.
export function brokenCount(e, table, tag = null) { let n = 0; for (let i = 0; i < table.parts.length; i++) if ((tag == null || table.parts[i].tag === tag) && partBroken(e, i)) n++; return n; }
// The part's health left, as a share of its pool (1 whole, 0 broken).
export function partHealth(e, table, i) { const P = table.parts[i], q = e?.parts; if (!P || !q) return 1; if (partBroken(e, i)) return 0; return Math.max(0, 1 - (Number(q.dealt[i]) || 0) / (P.share || 1)); }

// A part's centre in the world (tiles): the body's centre (x, y) and its heading `yaw` (radians; forward is (cos, sin), right is
// (−sin, cos)). Writes `out`.
export function partAt(table, i, x, y, yaw, out) { const P = table.parts[i], c = Math.cos(yaw), s = Math.sin(yaw), f = P.at[0], r = P.at[1]; out.x = x + c * f - s * r; out.y = y + s * f + c * r; return out; }

// Which part a blow went to. `from` is where the striker stood, `high` whether she struck from above (a ledge, a jump), `bodyRadius` the
// body's reach for blows. Within melee reach: a high part when she is high (the nearest), else the nearest ground part within its radius
// plus the table's meleeReach; none (the body) otherwise. Out of reach: -2 (a ranged blow, shared by `ranged` below). Broken parts
// take nothing. `open` (a bit mask, all parts when absent) names the parts that can take a blow now: a boss that exposes one part at
// a time (the Belfry's leg under strain) passes only that one and its always-open parts. Pure.
const AT = { x: 0, y: 0 };
export function partStruck(table, e, x, y, yaw, from, high, bodyRadius, open = -1) {
  const dx = from.x - x, dy = from.y - y, d = Math.sqrt(dx * dx + dy * dy); if (d > bodyRadius + table.meleeReach) return -2;
  let best = -1, bd = Infinity;
  for (let i = 0; i < table.parts.length; i++) { const P = table.parts[i]; if (partBroken(e, i) || !(open & (1 << i)) || (P.reach === "high") !== !!high) continue;
    partAt(table, i, x, y, yaw, AT); const m = Math.hypot(from.x - AT.x, from.y - AT.y); if (P.reach !== "high" && m > P.radius + (table.partReach ?? table.meleeReach)) continue; if (m < bd) { bd = m; best = i; } }
  return best;
}
// Which BROKEN ground part a blow struck from `from` went to (the nearest within its radius plus partReach), or -1: a boss whose
// broken parts are weaker (the Belfry's stilts take more) reads it. Pure.
export function brokenPartStruck(table, e, x, y, yaw, from, high, bodyRadius) {
  const dx = from.x - x, dy = from.y - y; if (high || Math.sqrt(dx * dx + dy * dy) > bodyRadius + table.meleeReach) return -1;
  let best = -1, bd = Infinity;
  for (let i = 0; i < table.parts.length; i++) { const P = table.parts[i]; if (!partBroken(e, i) || P.reach === "high") continue;
    partAt(table, i, x, y, yaw, AT); const m = Math.hypot(from.x - AT.x, from.y - AT.y); if (m > P.radius + (table.partReach ?? table.meleeReach)) continue; if (m < bd) { bd = m; best = i; } }
  return best;
}
// Damage `amount` (health points) dealt to the body, struck as partStruck says. Fills the part's pool (a ranged blow: every part's
// `ranged` share of it); returns the bit mask of parts this blow broke (0 for none).
export function partDamage(table, e, amount, struck) {
  const q = partsOf(e, table), max = Number(e.maxHp) || 0; if (!(amount > 0) || !(max > 0) || struck === -1) return 0; let broke = 0;
  const add = (i, n) => { const P = table.parts[i]; if (partBroken(e, i)) return; q.dealt[i] = Math.round(((Number(q.dealt[i]) || 0) + n / max) * PART_BREAK.places) / PART_BREAK.places;
    if (q.dealt[i] >= P.share) { q.mask |= 1 << i; broke |= 1 << i; } };
  if (struck >= 0) add(struck, amount); else for (let i = 0; i < table.parts.length; i++) { const k = Number(table.parts[i].ranged) || 0; if (k > 0) add(i, amount * k); }
  return broke;
}
// A copy of the record to keep on a hunt (plain numbers), and its return.
export function partState(e) { const q = e?.parts; return q ? { v: q.v, id: q.id, dealt: q.dealt.slice(), mask: Number(q.mask) || 0 } : null; }
export function restoreParts(e, table, saved) {
  if (!saved || saved.v !== PART_BREAK.version || saved.id !== table.id || !Array.isArray(saved.dealt)) return false;
  const q = partsOf(e, table); for (let i = 0; i < q.dealt.length; i++) q.dealt[i] = Math.max(0, Math.min(table.parts[i].share, Number(saved.dealt[i]) || 0));
  q.mask = (Number(saved.mask) || 0) & ((1 << table.parts.length) - 1); return true;
}
