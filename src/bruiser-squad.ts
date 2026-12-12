// The Foundry Bailiffs' squad brain (Tim, 2026-12-12: "they work together well to pin the Wayfarer down and kill them"). A small board
// shared by the three robots of one trio (and their sentry), worked out once a frame by whichever member runs first, in the spirit of
// the ordinary creatures' squad tactics (squad-tactics.ts: roles from strengths, places round the Wayfarer, no shot through a friend,
// stable-id order, nothing saved, no allocation after the board is made). The beasts' unique creatures take no part in the release-975
// token board (enemy-behaviour.ts), so the trio keeps its own:
//   roles     rotate every `rotate` s by a fixed order: `suppress` holds range at the front and shoots; `flank` takes one side; `cut`
//             takes the other, or the ground ahead of her when she runs (cutting off her escape). Two alive: suppress and flank. One:
//             solo (every move its own).
//   crossfire flank and cut stand `spread` degrees either side of the suppressor (her far side), so their lines of fire cross on her;
//             a gun never fires with an ally in its line (`laneClear`) and its rounds stop harmlessly on an ally's plate.
//   one grab  only one robot seizes her at a time; while she is held, or swatted along the Swat Relay, the others only cover (they
//             aim and hold their place; nothing new starts), and after any hold none grabs for BRUISER.grab.gap s.
//   focus     when she is knocked down or below `focus.below` of her health, the rests between their moves shrink and the flankers
//             close in; no wind-up ever shortens, and a grab or a relay never starts while she is down.
//   grenades  thrown onto her when she is out of the suppressor's sight (behind cover: flushed out), else onto the line she is
//             running along (`lead` tiles ahead of her: her escape blocked); never where an ally stands.
//   turret    one for the trio: the suppressor (or a lone robot) sets it down; it pins her while they flank.
// A way out always stays: the three places are a third of a turn apart at most two of them close, and each is a place to walk
// to, not a wall. Per frame: one scan of the creatures every `scan` s (bounded by the area's creatures), then O(3).
import { BRUISER, BRUISERS, isBruiser, isBruiserTurret } from "./bruisers.ts";

export const SQUAD = Object.freeze({
  rotate: 9, scan: .5,
  suppress: Object.freeze({ band: Object.freeze([4.2, 6]), focusBand: Object.freeze([3.2, 4.6]) }),
  flank: Object.freeze({ band: Object.freeze([2, 2.8]), focusBand: Object.freeze([1.5, 2.2]), spread: 125 }),
  cut: Object.freeze({ ahead: 2.5, minSpeed: .7 }),
  focus: Object.freeze({ below: .35, gapScale: .45 }),
  laneClear: .7, // tiles either side of a shot's line an ally must not stand in
  grenadeGap: 3.5, linkGap: 7, turretGap: 4, // s between any two of the trio's grenades, Arc Links, sentries
  place: .6, // tiles from its place at which it strafes rather than walks
});
const ROLES3 = Object.freeze(["suppress", "flank", "cut"]), ROLES2 = Object.freeze(["suppress", "flank"]);
const BOARD = Symbol("bruiserBoard");
const hyp = (x, y) => Math.sqrt(x * x + y * y);
const DEG = Math.PI / 180;

export function createBoard(trio) {
  return { trio, at: -1, scanAt: -1e9, clock: 0, members: [null, null, null], alive: 0, turret: null, role: ["solo", "solo", "solo"], step: 0,
    place: [{ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 0 }], focus: false, front: 0, holder: null, grabAt: 6, relayAt: BRUISER.relay.first, nadeAt: 2, linkAt: 4, turretAt: 3,
    relay: null, nades: 0 };
}
// The board a member reads (made on the first member seen; the others join it on the scan). Runtime only: a non-enumerable field, so a
// reload builds it afresh (the clocks start again; nothing in flight survives: bruiser-moves.ts resetBruiserRuntime).
export function boardOf(e) { return e?.[BOARD] || null; }
function attach(e, b) { if (e[BOARD] !== b) Object.defineProperty(e, BOARD, { value: b, writable: true, configurable: true, enumerable: false }); }
// Find the board for `e` and refresh it once a frame. `w`: the pack world (enemies, player, now, dt).
export function squadFrame(e, w) {
  let b = boardOf(e);
  if (!b) { const trio = e.bruTrio || ""; for (const q of w.enemies || []) { const o = q !== e && q.bruTrio === trio ? boardOf(q) : null; if (o) { b = o; break; } } b ||= createBoard(e.bruTrio || ""); attach(e, b); }
  const now = Number(w.now) || 0; if (b.at === now) return b;
  const dt = b.at < 0 ? 0 : Math.max(0, Math.min(.1, (now - b.at) / 1000)); b.at = now; if (dt > 0 && anyAggro(b)) b.clock += dt;
  if (b.clock - b.scanAt >= SQUAD.scan || b.alive === 0) scan(b, w);
  else for (let i = 0; i < 3; i++) { const m = b.members[i]; if (m && m.dead) b.members[i] = null; }
  if (b.turret && (b.turret.dead || !(b.turret.hp > 0))) b.turret = null;
  let n = 0; for (const m of b.members) if (m) n++; b.alive = n;
  const p = w.player; b.focus = !!p && ((Number(p.stunnedUntil) || 0) > now || (Number(p.hp) || 0) < (Number(w.playerMaxHp?.()) || Number(p.maxHp) || 1e9) * SQUAD.focus.below);
  roles(b); places(b, w);
  return b;
}
const anyAggro = (b) => b.members.some((m) => m && m.aggro);
function scan(b, w) {
  b.scanAt = b.clock; b.members[0] = b.members[1] = b.members[2] = null; b.turret = null;
  for (const q of w.enemies || []) { if (q.bruTrio !== b.trio || q.dead) continue;
    if (isBruiser(q)) { const i = BRUISERS[q.kind].index; b.members[i] = q; attach(q, b); } else if (isBruiserTurret(q) && q.hp > 0) { b.turret = q; attach(q, b); } }
}
// Roles in the fixed rotation (ordered by each robot's index, never by anything that wobbles).
function roles(b) {
  const step = Math.floor(b.clock / SQUAD.rotate); b.step = step; let k = 0;
  const list = b.alive >= 3 ? ROLES3 : b.alive === 2 ? ROLES2 : null;
  for (let i = 0; i < 3; i++) { const m = b.members[i]; if (!m) { b.role[i] = "none"; continue; } b.role[i] = list ? list[(k + step) % list.length] : "solo"; k++; }
}
export const roleOf = (e) => { const b = boardOf(e); return b && isBruiser(e) ? b.role[BRUISERS[e.kind].index] : "solo"; };
// Each member's place round her: the suppressor where it stands at its band, the flank and the cut either side of her far side; the
// cut ahead of her instead while she runs.
function places(b, w) {
  const p = w.player, v = w.playerVelocity || { x: 0, y: 0 }, vm = hyp(v.x, v.y);
  let sup = -1; for (let i = 0; i < 3; i++) if (b.role[i] === "suppress" || b.role[i] === "solo") { sup = i; break; }
  const s = sup >= 0 ? b.members[sup] : null, a = s ? Math.atan2(s.y - p.y, s.x - p.x) : b.front; b.front = a;
  const F = b.focus, sb = F ? SQUAD.suppress.focusBand : SQUAD.suppress.band, fb = F ? SQUAD.flank.focusBand : SQUAD.flank.band, mid = (sb[0] + sb[1]) / 2, fm = (fb[0] + fb[1]) / 2, sp = SQUAD.flank.spread * DEG;
  for (let i = 0; i < 3; i++) { const m = b.members[i], q = b.place[i]; if (!m) { q.x = p.x; q.y = p.y; continue; }
    const r = b.role[i];
    if (r === "suppress" || r === "solo") { const d = hyp(m.x - p.x, m.y - p.y), keep = Math.max(sb[0], Math.min(sb[1], d)); q.x = p.x + Math.cos(a) * (r === "solo" ? Math.max(fb[1], Math.min(keep, mid)) : keep); q.y = p.y + Math.sin(a) * (r === "solo" ? Math.max(fb[1], Math.min(keep, mid)) : keep); }
    else if (r === "cut" && vm > SQUAD.cut.minSpeed) { q.x = p.x + v.x / vm * SQUAD.cut.ahead; q.y = p.y + v.y / vm * SQUAD.cut.ahead; }
    else { const side = r === "flank" ? 1 : -1; q.x = p.x + Math.cos(a + side * sp) * fm; q.y = p.y + Math.sin(a + side * sp) * fm; } }
}
// Where a member walks this frame (monster-pack.ts brainVector, brain "trio"): toward its place, slower once there; apart from its kin.
const VEC = { x: 0, y: 0, speed: 0 };
export function trioVector(e, w) {
  const b = boardOf(e), p = w.player; if (!b || !isBruiser(e)) { VEC.x = VEC.y = 0; VEC.speed = 0; return VEC; }
  const q = b.place[BRUISERS[e.kind].index]; let dx = q.x - e.x, dy = q.y - e.y; const d = hyp(dx, dy);
  if (d < SQUAD.place) { const tx = p.x - e.x, ty = p.y - e.y, m = hyp(tx, ty) || 1, side = BRUISERS[e.kind].index % 2 ? 1 : -1; dx = -ty / m * side; dy = tx / m * side; VEC.speed = .35; } // strafe round her at its place
  else { dx /= d; dy /= d; VEC.speed = d > 3 ? 1 : .8; }
  for (const m of b.members) { if (!m || m === e) continue; const ax = e.x - m.x, ay = e.y - m.y, ad = hyp(ax, ay); if (ad < BRUISER.apart && ad > 1e-6) { dx += ax / ad * BRUISER.push; dy += ay / ad * BRUISER.push; } }
  VEC.x = dx; VEC.y = dy; return VEC;
}
// An ally (another robot, or the sentry) standing in the line from (x0, y0) to (x1, y1), within `clear` tiles of it.
export function allyInLine(b, self, x0, y0, x1, y1, clear = SQUAD.laneClear) {
  const vx = x1 - x0, vy = y1 - y0, l = vx * vx + vy * vy || 1;
  const test = (m) => { if (!m || m === self || m.dead) return false; const t = ((m.x - x0) * vx + (m.y - y0) * vy) / l; if (t < 0 || t > 1) return false; return hyp(m.x - (x0 + vx * t), m.y - (y0 + vy * t)) < clear; };
  for (const m of b?.members || []) if (test(m)) return true;
  return test(b?.turret);
}
// An ally within `r` of (x, y) (the trio never lobs a grenade where one stands; its burst never hurts them either way).
export function allyNear(b, x, y, r) {
  for (let i = 0; i < 3; i++) { const m = b.members[i]; if (!m) continue; if (hyp(m.x - x, m.y - y) < r) return true; }
  return !!b.turret && hyp(b.turret.x - x, b.turret.y - y) < r;
}
// Where the next grenade goes, into `out` (or null): onto her if the suppressor cannot see her (cover), else ahead of her along the
// line she runs (her escape), else onto her; never near an ally; within the throw's reach of `e`.
export function grenadeSpot(e, w, out) {
  const b = boardOf(e), p = w.player, G = BRUISER.grenade; if (!b) return null;
  let sup = null; for (let i = 0; i < 3; i++) if (b.role[i] === "suppress" || b.role[i] === "solo") { sup = b.members[i]; break; }
  const hidden = !!sup && !!w.los && !w.los(sup, p, true), v = w.playerVelocity || { x: 0, y: 0 }, vm = hyp(v.x, v.y);
  const tries = hidden || vm < SQUAD.cut.minSpeed ? 1 : 2;
  for (let k = 0; k < tries; k++) {
    const x = k === 0 && tries === 2 ? p.x + v.x / vm * G.lead : p.x, y = k === 0 && tries === 2 ? p.y + v.y / vm * G.lead : p.y;
    if (hyp(x - e.x, y - e.y) > G.maxRange || allyNear(b, x, y, G.allyClear) || (w.open && !w.open(x, y))) continue;
    out.x = x; out.y = y; out.flush = hidden; return out;
  }
  return null;
}
// Whether the squad lets `e` start move `id` now (bruiser-moves.ts bruCan, after the move's own checks).
export function squadAllows(e, w, id) {
  const b = boardOf(e); if (!b) return true; const p = w.player, now = Number(w.now) || 0, held = Number(p?.heldUntil) > now && p?.heldBy != null;
  if (b.relay || held) return false; // she is being swatted along, or held: the others cover
  const r = isBruiserTurret(e) ? "turret" : roleOf(e), down = (Number(p?.stunnedUntil) || 0) > now;
  switch (id) {
    case "bruFire": case "bruTurretBurst": return !allyInLine(b, e, e.x, e.y, p.x, p.y);
    case "bruGrenade": return b.clock >= b.nadeAt;
    case "bruTurret": return !b.turret && b.clock >= b.turretAt && (r === "suppress" || r === "solo");
    case "bruGrab": return !b.holder && b.clock >= b.grabAt && r !== "suppress" && !down;
    case "bruSwat": return b.clock >= b.relayAt && r !== "suppress" && !down;
    case "bruLink": return b.alive >= BRUISER.link.min && b.clock >= b.linkAt && r === "suppress" && linkSpan(b);
    default: return true;
  }
}
function linkSpan(b) { for (const m of b.members) for (const o of b.members) if (m && o && m !== o && hyp(m.x - o.x, m.y - o.y) > BRUISER.link.span) return false; return true; }
// The rest between moves, shortened while she is down or low (never a wind-up).
export const squadGapScale = (e) => boardOf(e)?.focus ? SQUAD.focus.gapScale : 1;
