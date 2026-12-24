// The Foundry Bailiffs' squad brain (Tim, 2026-12-12: "they work together well to pin the Wayfarer down and kill them"). A small board
// shared by the three robots of one trio (and their sentry), worked out once a frame by whichever member runs first, in the spirit of
// the ordinary creatures' squad tactics (squad-tactics.ts: roles from strengths, places round the Wayfarer, no shot through a friend,
// stable-id order, nothing saved, no allocation after the board is made). The beasts' unique creatures take no part in the release-975
// token board (enemy-behaviour.ts), so the trio keeps its own:
//   roles     by where each stands: the farthest from her `suppress`es (holds range at the front and shoots), handing it on after
//             `rotate` s; `flank` and `cut` take the two sides by which side each is on; `cut` takes the ground ahead of her when she
//             runs (cutting off her escape). Two alive: suppress and flank. One: solo (every move its own).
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
import { BRUISER, BRUISERS, isBruiser, isBruiserTurret } from "./bruisers.js?v=r1419-5693899994cd";

export const SQUAD = Object.freeze({
  // Roles go by where each stands (the farthest from her suppresses; flank and cut by the side of her each is on), held at least `hold`
  // s; a robot that has suppressed `rotate` s hands it on (`yield` tiles of handicap), so the roles still turn over. `stick` tiles of
  // preference keep the current suppressor (no flicker between two robots at the same range).
  rotate: 12, hold: 3, yield: 4, stick: .8, scan: .5,
  suppress: Object.freeze({ band: Object.freeze([4.2, 6]), focusBand: Object.freeze([3.2, 4.6]) }),
  flank: Object.freeze({ band: Object.freeze([2, 2.8]), focusBand: Object.freeze([1.5, 2.2]), spread: 125 }),
  cut: Object.freeze({ ahead: 2.5, minSpeed: .7 }),
  focus: Object.freeze({ below: .35, gapScale: .45 }),
  laneClear: .7, // tiles either side of a shot's line an ally must not stand in
  grenadeGap: 3.5, linkGap: 7, turretGap: 4, // s between any two of the trio's grenades, Arc Links, sentries
  place: .6, leave: 1.3, // tiles from its place at which it starts strafing rather than walking (and how far it drifts before it walks again)
  smooth: 6, // a second: how fast its walking direction turns toward a new one (no jitter)
  apart: 1.15, shove: 1.4, // tiles: robots closer than this are eased apart every frame, at `shove` tiles a second (even mid-move)
  maxWindups: 2, // at most this many of the trio wind up a move at once (the rest wait): the pressure stays readable
  sight: Object.freeze({ tries: Object.freeze([.7, -.7, 1.3, -1.3]) }), // radians the suppressor steps round her to see her again
});
const ROLES3 = true; // (three roles; two alive: suppress and flank; one: solo)
const BOARD = Symbol("bruiserBoard");
const hyp = (x, y) => Math.sqrt(x * x + y * y);
const DEG = Math.PI / 180;

export function createBoard(trio) {
  return { trio, at: -1, scanAt: -1e9, clock: 0, members: [null, null, null], alive: 0, turret: null, role: ["solo", "solo", "solo"], step: 0,
    place: [{ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 0 }], focus: false, front: 0, holder: null, roleAt: -1e9, supSince: 0, supIdx: -1, view: 0, viewAt: -1e9,
    arrived: [false, false, false], vec: [{ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 0 }], grabAt: 6, relayAt: BRUISER.relay.first, nadeAt: 2, linkAt: 4, turretAt: 3,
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
  roles(b, w); places(b, w); sight(b, w); separate(b, w);
  return b;
}
const anyAggro = (b) => b.members.some((m) => m && m.aggro);
function scan(b, w) {
  b.scanAt = b.clock; b.members[0] = b.members[1] = b.members[2] = null; b.turret = null;
  for (const q of w.enemies || []) { if (q.bruTrio !== b.trio || q.dead) continue;
    if (isBruiser(q)) { const i = BRUISERS[q.kind].index; b.members[i] = q; attach(q, b); } else if (isBruiserTurret(q) && q.hp > 0) { b.turret = q; attach(q, b); } }
}
// Roles by position (see SQUAD): reassigned every `hold` s, the suppressor kept unless another stands `stick` farther, handed on after
// `rotate` s; the other two flank and cut by the side of the suppressor-to-her line each stands on. Stable-id order breaks ties.
function roles(b, w) {
  const p = w.player, list = b.alive >= 3 ? ROLES3 : null;
  for (let i = 0; i < 3; i++) if (!b.members[i]) b.role[i] = "none";
  if (b.alive < 2) { for (let i = 0; i < 3; i++) if (b.members[i]) b.role[i] = "solo"; b.supIdx = -1; return; }
  if (b.clock - b.roleAt < SQUAD.hold && b.supIdx >= 0 && b.members[b.supIdx]) return; b.roleAt = b.clock;
  let best = -1, bd = -1e9;
  for (let i = 0; i < 3; i++) { const m = b.members[i]; if (!m) continue; let d = hyp(m.x - p.x, m.y - p.y); if (i === b.supIdx) d += b.clock - b.supSince >= SQUAD.rotate ? -SQUAD.yield : SQUAD.stick; if (d > bd + 1e-9) { bd = d; best = i; } }
  if (best !== b.supIdx) { b.supIdx = best; b.supSince = b.clock; b.step++; }
  const s = b.members[best], ax = p.x - s.x, ay = p.y - s.y;
  for (let i = 0; i < 3; i++) { const m = b.members[i]; if (!m) continue; if (i === best) { b.role[i] = "suppress"; continue; }
    if (!list) { b.role[i] = "flank"; continue; } const side = ax * (m.y - s.y) - ay * (m.x - s.x); b.role[i] = side >= 0 ? "flank" : "cut"; }
  if (list) { let f = 0, c = 0; for (let i = 0; i < 3; i++) { if (b.role[i] === "flank") f++; if (b.role[i] === "cut") c++; } // both on one side: the nearer to her the other side keeps it
    if (f === 2 || c === 2) { const want = f === 2 ? "flank" : "cut", other = f === 2 ? "cut" : "flank"; let far = -1, fd = -1; for (let i = 0; i < 3; i++) if (b.role[i] === want) { const m = b.members[i], d = hyp(m.x - p.x, m.y - p.y); if (d > fd) { fd = d; far = i; } } b.role[far] = other; } }
}
export const roleOf = (e) => { const b = boardOf(e); return b && isBruiser(e) ? b.role[BRUISERS[e.kind].index] : "solo"; };
// Each member's place round her: the suppressor where it stands at its band, the flank and the cut either side of her far side; the
// cut ahead of her instead while she runs.
function places(b, w) {
  const p = w.player, v = w.playerVelocity || { x: 0, y: 0 }, vm = hyp(v.x, v.y);
  let sup = -1; for (let i = 0; i < 3; i++) if (b.role[i] === "suppress" || b.role[i] === "solo") { sup = i; break; }
  const s = sup >= 0 ? b.members[sup] : null, a = (s ? Math.atan2(s.y - p.y, s.x - p.x) : b.front) + b.view; b.front = a;
  const F = b.focus, sb = F ? SQUAD.suppress.focusBand : SQUAD.suppress.band, fb = F ? SQUAD.flank.focusBand : SQUAD.flank.band, mid = (sb[0] + sb[1]) / 2, fm = (fb[0] + fb[1]) / 2, sp = SQUAD.flank.spread * DEG;
  for (let i = 0; i < 3; i++) { const m = b.members[i], q = b.place[i]; if (!m) { q.x = p.x; q.y = p.y; continue; }
    const r = b.role[i];
    if (r === "suppress" || r === "solo") { const d = hyp(m.x - p.x, m.y - p.y), keep = Math.max(sb[0], Math.min(sb[1], d)); q.x = p.x + Math.cos(a) * (r === "solo" ? Math.max(fb[1], Math.min(keep, mid)) : keep); q.y = p.y + Math.sin(a) * (r === "solo" ? Math.max(fb[1], Math.min(keep, mid)) : keep); }
    else if (r === "cut" && vm > SQUAD.cut.minSpeed) { q.x = p.x + v.x / vm * SQUAD.cut.ahead; q.y = p.y + v.y / vm * SQUAD.cut.ahead; }
    else { const side = r === "flank" ? 1 : -1; q.x = p.x + Math.cos(a + side * sp) * fm; q.y = p.y + Math.sin(a + side * sp) * fm; } }
}
// Cover: when the suppressor has lost sight of her (a wall, a rock between), its place steps round her until it has a line again (a few
// sight checks a half second at most); with sight, the offset eases back.
function sight(b, w) {
  if (b.clock - b.viewAt < SQUAD.scan || !w.los) return; b.viewAt = b.clock; const p = w.player; let i = -1; for (let k = 0; k < 3; k++) if (b.role[k] === "suppress" || b.role[k] === "solo") { i = k; break; }
  const m = i >= 0 ? b.members[i] : null; if (!m) return; if (w.los(m, p, true)) { b.view *= .5; return; }
  const q = b.place[i], d = Math.max(2, hyp(q.x - p.x, q.y - p.y)), a0 = Math.atan2(q.y - p.y, q.x - p.x);
  for (const da of SQUAD.sight.tries) { const x = p.x + Math.cos(a0 + da) * d, y = p.y + Math.sin(a0 + da) * d; if ((!w.open || w.open(x, y)) && w.los({ x, y }, p, true)) { b.view += da; return; } }
}
// Robots closer than `apart` are eased apart every frame (moving or mid-move), through the world's own move (never into a wall).
const free = (q) => !(q.pack?.attack && q.pack.phase === "active");
function separate(b, w) {
  const dt = Math.max(0, Math.min(.1, Number(w.dt) || 0)); if (!(dt > 0)) return;
  for (let i = 0; i < 3; i++) for (let j = i + 1; j < 3; j++) { const a = b.members[i], c = b.members[j]; if (!a || !c || a.dead || c.dead) continue;
    let dx = c.x - a.x, dy = c.y - a.y, d = hyp(dx, dy); if (d >= SQUAD.apart) continue; if (d < 1e-6) { dx = i % 2 ? 1 : -1; dy = .3; d = hyp(dx, dy); }
    const fa = free(a), fc = free(c), share = fa === fc ? .5 : 1, step = Math.min(SQUAD.apart - d, SQUAD.shove * dt) * share, ux = dx / d * step, uy = dy / d * step; // a robot in a committed strike holds its line and its kin give way the whole step; two striking share it
    if ((fa || !fc) && (!w.open || w.open(a.x - ux, a.y - uy))) w.move?.(a, -ux, -uy); if ((fc || !fa) && (!w.open || w.open(c.x + ux, c.y + uy))) w.move?.(c, ux, uy); }
}
// Where a member walks this frame (monster-pack.ts brainVector, brain "trio"): toward its place, strafing once there (until it has
// drifted `leave` away), its direction eased (no jitter); apart from its kin.
const VEC = { x: 0, y: 0, speed: 0 };
export function trioVector(e, w) {
  const b = boardOf(e), p = w.player; if (!b || !isBruiser(e)) { VEC.x = VEC.y = 0; VEC.speed = 0; return VEC; }
  const i = BRUISERS[e.kind].index, q = b.place[i]; let dx = q.x - e.x, dy = q.y - e.y; const d = hyp(dx, dy);
  if (b.arrived[i] ? d > SQUAD.leave : d < SQUAD.place) b.arrived[i] = !b.arrived[i];
  if (b.arrived[i]) { const tx = p.x - e.x, ty = p.y - e.y, m = hyp(tx, ty) || 1, side = i % 2 ? 1 : -1; dx = -ty / m * side + dx * .4; dy = tx / m * side + dy * .4; VEC.speed = .35; } // strafe round her at its place
  else { dx /= d || 1; dy /= d || 1; VEC.speed = d > 3 ? 1 : .8; }
  for (const m of b.members) { if (!m || m === e) continue; const ax = e.x - m.x, ay = e.y - m.y, ad = hyp(ax, ay); if (ad < BRUISER.apart && ad > 1e-6) { dx += ax / ad * BRUISER.push; dy += ay / ad * BRUISER.push; } }
  const v = b.vec[i], k = Math.min(1, (Number(w.dt) || 1 / 30) * SQUAD.smooth), m = hyp(dx, dy) || 1; v.x += (dx / m - v.x) * k; v.y += (dy / m - v.y) * k;
  VEC.x = v.x; VEC.y = v.y; return VEC;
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
  if (!isBruiserTurret(e)) { let winding = 0; for (const m of b.members) if (m && m !== e && m.pack?.attack && m.pack.phase === "windup" && m.pack.attack !== "bruCatch") winding++; if (winding >= SQUAD.maxWindups) return false; } // the third waits its turn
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
