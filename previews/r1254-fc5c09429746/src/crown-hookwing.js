// The Hookwings (docs/machine-homeworld-story.md, the Crown; Tim, 2026-12-10): porcelain fliers with long hooked limbs and red cable
// trailing. They come by now and then, pick the Wayfarer up, fly her about and drop her. A self-contained piece: the quest chain lays
// them in the Crown (and the roofs of Sinter while an alarm is up) later; nothing here places one.
//
// The grab (hookGrab): it circles over her, then a lane is marked (it banks and drops its hooks) and it dives down it. Dodged (i-frames)
// or stepped off, it misses and climbs away. Caught:
//   - damage on the grab, every `tick` s while held (a longer hold does more), and on the drop (HOOKWING.damage; moderate);
//   - while held she cannot steer or use her weapon; she CAN use her tool and shoot; other creatures can still hit her;
//   - each press of Attack, Dodge or Jump counts toward breaking free (HOOKWING.hold.presses; crown-hooks.ts hookwingInput counts
//     them: no new input). Breaking free drops her where she is, without the drop's blow;
//   - it carries her toward hashed points `carry.dist` away, only ever over open, safe floor on the level she was taken from
//     (crown-hooks.ts hookCarry refuses anything else, so wherever it lets go is safe ground inside the section);
//   - the hold ALWAYS ends: its own clock (`hold.max`), the Hookwing's death, her death, a reload or leaving the area (the guard in
//     hookwingFrame, and crown-hooks.ts), or her breaking free;
//   - one holder at a time (no grab while anything holds her) and, after any release, `immune` s in which no Hookwing grabs her.
// Its other move (hookRake): a raking pass down a marked lane.
//
// The pose contract the art reads: e.hookPose (null | "circle" | "bank" | "dive" | "carry" | "drop" | "rakeWind" | "rake"), e.hookAir
// (tiles off the ground it is drawn), e.hookHolding (it holds the Wayfarer), e.hookHeld (seconds held), e.hookMash (presses so far).
// Every number is in HOOKWING and HOOKWING_ATTACKS; every choice is hashed from stable ids (no Math.random); nothing per frame.
import { hashSeed } from "./random.js?v=r1254-fc5c09429746";

export const HOOKWING_KIND = "hookwing";
export const HOOKWING = {
  version: 1,
  air: { cruise: 1.05, dive: .35, climb: 2.2 }, // drawn height: circling, at the bottom of the dive; tiles a second it climbs back
  dive: { length: 5.5, width: .6, time: .42 }, // the lane, its half-width, the dive's time down it
  hold: { max: 3.2, presses: 6, immune: 3.5 }, // the hold's own clock (the backstop), presses that break it, the grab-free time after
  carry: { speed: 3.4, dist: [2.5, 4.5], tries: 8, lift: .55, away: 2.2 }, // flight while holding; `lift`: tiles the Wayfarer is drawn above the floor; `away`: tiles it climbs off her after the grab
  // the blows, shares of its damage: on the grab, each `every` s held, on the drop (none when she breaks free)
  damage: { grab: .55, tick: .12, every: .5, drop: .65, free: 0 },
  rake: { length: 5, width: .55, time: .38 },
  text: {
    grab: "A Hookwing's hooks close on your shoulders and the floor drops away! Struggle: attack, dodge or jump, again and again.",
    free: "You tear free of the Hookwing's hooks and drop to the floor.",
    drop: "The Hookwing lets go, as if it forgot it carried anything.",
  },
};
export const HOOKWING_ATTACKS = {
  hookGrab: { id: "hookGrab", name: "Hook and Carry", range: [1.5, 6.5], cooldown: 9, windup: .9, active: HOOKWING.dive.time + HOOKWING.hold.max + .3, recover: .8, damage: 1, los: true, tags: ["grab", "air"], text: "It banks over you and a lane is marked: it dives down it with its hooks open. Dodge through it or step off. Caught, you are carried off; attack, dodge or jump to break free. Your tool still works." },
  hookRake: { id: "hookRake", name: "Raking Pass", range: [1, 5.5], cooldown: 4.5, windup: .75, active: HOOKWING.rake.time + .1, recover: .7, damage: .6, los: true, tags: ["air"], text: "It swings low down a marked lane, hooks trailing. Step off the lane." },
};
export const HOOKWING_MOVES = Object.keys(HOOKWING_ATTACKS);

let K = null;
export function installHookwingKit(kit) { K = kit; }
const hyp = (x, y) => Math.sqrt(x * x + y * y);
const A_ = (id) => HOOKWING_ATTACKS[id];
const share = (e, k) => Math.max(1, Math.ceil(K.damageOf(e, "hookGrab") * k));
export const isHookwing = (e) => e?.kind === HOOKWING_KIND;
export const hookwingPoseDefaults = () => ({ hookPose: null, hookAir: HOOKWING.air.cruise, hookHolding: false, hookHeld: 0, hookMash: 0 });
function lane(px, py, x, y, ux, uy, len, half) { const f = (px - x) * ux + (py - y) * uy; return f >= -.2 && f <= len + .3 && Math.abs((px - x) * -uy + (py - y) * ux) <= half + .3; }

// Let go of the Wayfarer (`how`: "drop" with its blow, "free" when she broke free, "quiet" with neither: a death, a reload, the guard).
export function hookLetGo(e, s, w, how = "quiet") {
  const had = !!e.hookHolding; e.hookHolding = false; e.hookTick = 0; e.hookWay = null;
  if (w.held?.(e)) (w.hookRelease || w.release)?.(e);
  if (!had) return false;
  if (how === "drop") { if (w.player?.hp > 0) w.hurt(e, share(e, HOOKWING.damage.drop), { jumpable: false, source: "hookGrab", drop: true }); w.say?.(HOOKWING.text.drop); }
  else if (how === "free") { if (HOOKWING.damage.free > 0) w.hurt(e, share(e, HOOKWING.damage.free), { jumpable: false, source: "hookGrab" }); w.say?.(HOOKWING.text.free); }
  e.hookPose = "drop"; if (s?.data) s.data.done = true;
  return true;
}
// ---------------------------------------------------------------- every frame, before the shared brain
// The hold's guard (never held without its grab under way, never past its death or hers), and its height easing back to cruise.
// True when its frame is spent (dead).
export function hookwingFrame(e, s, w) {
  const holding = !!(e.hookHolding && s?.attack === "hookGrab" && !s.data?.done);
  if (e.hookHolding && (!holding || e.dead || !(w.player?.hp > 0) || !w.held?.(e))) hookLetGo(e, s, w, "quiet");
  else if (!e.hookHolding && w.held?.(e)) (w.hookRelease || w.release)?.(e); // a hold left over (a reload): let go at once
  if (e.dead) { e.hookAir = 0; return true; }
  if (!(w.dt > 0)) return false;
  if (s?.attack !== "hookGrab" && s?.attack !== "hookRake") { const H = HOOKWING.air; e.hookAir = Math.min(H.cruise, (Number(e.hookAir) || 0) + H.climb * w.dt); if (!s?.attack) e.hookPose = e.aggro ? "circle" : null; }
  return false;
}
// It grabs only when nothing holds her and she is not inside the grab-free time after a release.
export function hookwingCan(e, s, w, id) {
  if (id !== "hookGrab") return true;
  const p = w.player, now = Number(w.now) || 0;
  if (!(p?.hp > 0) || (Number(p.heldUntil) || 0) > now) return false;
  return w.hookReady ? !!w.hookReady() : true;
}
// A reload: no move or hold resumes (its hold is let go on its next frame: hookwingFrame's guard).
export function resetHookwingRuntime(e) { e.hookPose = null; e.hookAir = HOOKWING.air.cruise; e.hookHolding = false; e.hookHeld = 0; e.hookMash = 0; e.hookTick = 0; e.hookWay = null; return e; }

// The next point it carries her toward: `dist` tiles off in a hashed direction, on safe floor (hookSafe; tried `tries` ways). Pure.
export function hookWaypoint(e, w, seq, n, out) {
  const C = HOOKWING.carry, safe = w.hookSafe || (() => true);
  for (let i = 0; i < C.tries; i++) {
    const h = hashSeed(`${e.id}:hook-way:${seq}:${n}:${i}`), a = (h % 6283) / 1000, r = C.dist[0] + (C.dist[1] - C.dist[0]) * ((h >>> 13) % 1000) / 1000;
    const x = e.x + Math.cos(a) * r, y = e.y + Math.sin(a) * r; if (safe(x, y)) { out.x = x; out.y = y; return out; } }
  out.x = e.x; out.y = e.y; return out; // nowhere better: it hovers where it is
}

export const HOOKWING_START = {
  hookGrab(e, s, w) { const D = HOOKWING.dive, d = s.data; s.windupTotal = s.t; d.len = Math.max(1, Math.min(D.length, K.rayLength(w, e, d.aim, D.length))); d.dove = 0; d.done = false; d.n = 0;
    s.tele = { type: "lane", aim: d.aim, length: d.len, width: D.width }; e.hookPose = "bank"; e.hookMash = 0; e.hookHeld = 0; if (Math.abs(d.aim.x) > .05) e.facingX = d.aim.x >= 0 ? 1 : -1; },
  hookRake(e, s, w) { const R = HOOKWING.rake, d = s.data; s.windupTotal = s.t; d.len = Math.max(1, Math.min(R.length, K.rayLength(w, e, d.aim, R.length))); d.run = 0; d.hit = false;
    s.tele = { type: "lane", aim: d.aim, length: d.len, width: R.width }; e.hookPose = "rakeWind"; if (Math.abs(d.aim.x) > .05) e.facingX = d.aim.x >= 0 ? 1 : -1; },
};
export const HOOKWING_RUN = {
  hookGrab(e, s, w) {
    const D = HOOKWING.dive, Hd = HOOKWING.hold, C = HOOKWING.carry, G = HOOKWING.damage, d = s.data, p = w.player;
    if (s.phase === "windup") { if (s.t <= 0) { s.tele = null; e.hookPose = "dive"; K.toPhase(s, "active", A_("hookGrab").active); } return; }
    if (s.phase === "recover") { // it climbs off her (after a carry it hovers right over her): never left sitting on the Wayfarer
      const ax = e.x - p.x, ay = e.y - p.y, m = hyp(ax, ay);
      if (m < C.away) { const ux = m > .05 ? ax / m : (e.facingX < 0 ? 1 : -1), uy = m > .05 ? ay / m : 0, step = Math.min(C.speed * w.dt, C.away - m); w.move(e, ux * step, uy * step); }
      if (!e.hookHolding && s.t <= 0) e.hookPose = null; return; }
    if (d.done) { K.toPhase(s, "recover", A_("hookGrab").recover); return; }
    if (!e.hookHolding) { // the dive: down its lane, hooks open; a catch at the hooks, else it climbs away
      const step = d.len / D.time * w.dt, x0 = e.x, y0 = e.y; d.dove += step; if (d.dove <= d.len + 1e-6) w.move(e, d.aim.x * step, d.aim.y * step);
      e.hookAir = HOOKWING.air.cruise + (HOOKWING.air.dive - HOOKWING.air.cruise) * Math.min(1, d.dove / d.len);
      if (lane(p.x, p.y, x0, y0, d.aim.x, d.aim.y, step + .2, D.width) && p.hp > 0 && w.los(e, p) && w.hookHold?.(e, Hd.max)) {
        e.hookHolding = true; e.hookHeld = 0; e.hookMash = 0; e.hookTick = G.every; e.hookWay = hookWaypoint(e, w, s.seq, d.n++, { x: 0, y: 0 }); e.hookPose = "carry";
        w.hurt(e, share(e, G.grab), { jumpable: false, source: "hookGrab", grab: true }); w.say?.(HOOKWING.text.grab); return; }
      if (d.dove >= d.len) { d.done = true; K.toPhase(s, "recover", A_("hookGrab").recover); }
      return; }
    // carrying: the hold's blows, the presses, the flight; it always ends
    e.hookHeld += w.dt; e.hookAir = Math.min(HOOKWING.air.cruise, e.hookAir + HOOKWING.air.climb * w.dt);
    if ((Number(e.hookMash) || 0) >= Hd.presses) { hookLetGo(e, s, w, "free"); K.toPhase(s, "recover", A_("hookGrab").recover); return; }
    if (e.hookHeld >= Hd.max || s.t <= 0) { hookLetGo(e, s, w, "drop"); K.toPhase(s, "recover", A_("hookGrab").recover); return; }
    e.hookTick -= w.dt; if (e.hookTick <= 0) { e.hookTick += G.every; w.hurt(e, share(e, G.tick), { jumpable: false, source: "hookGrab", held: true }); if (!(p.hp > 0)) { hookLetGo(e, s, w, "quiet"); K.toPhase(s, "recover", A_("hookGrab").recover); return; } }
    const way = e.hookWay || (e.hookWay = hookWaypoint(e, w, s.seq, d.n++, { x: 0, y: 0 })), dx = way.x - p.x, dy = way.y - p.y, m = hyp(dx, dy);
    if (m < .15) { hookWaypoint(e, w, s.seq, d.n++, way); return; }
    const k = Math.min(1, C.speed * w.dt / m), nx = p.x + dx * k, ny = p.y + dy * k;
    if (w.hookCarry?.(nx, ny)) { e.x = p.x; e.y = p.y; if (Math.abs(dx) > .05) e.facingX = dx >= 0 ? 1 : -1; } // she is carried only over safe floor; it flies over her
    else hookWaypoint(e, w, s.seq, d.n++, way); // the way ahead is no floor to carry her over: it turns
  },
  hookRake(e, s, w) { const R = HOOKWING.rake, d = s.data, p = w.player;
    if (s.phase === "windup") { if (s.t <= 0) { s.tele = null; e.hookPose = "rake"; K.toPhase(s, "active", A_("hookRake").active); } return; }
    if (s.phase === "recover") { if (s.t <= 0) e.hookPose = null; return; }
    const step = Math.min(d.len / R.time * w.dt, Math.max(0, d.len - d.run)), x0 = e.x, y0 = e.y; d.run += step; if (step > 0) w.move(e, d.aim.x * step, d.aim.y * step);
    e.hookAir = HOOKWING.air.dive + .1;
    if (!d.hit && lane(p.x, p.y, x0, y0, d.aim.x, d.aim.y, step + .2, R.width) && w.los(e, p)) { d.hit = true; w.hurt(e, K.damageOf(e, "hookRake"), { jumpable: false, source: "hookRake" }); }
    if (d.run >= d.len - 1e-6 || s.t <= 0) K.toPhase(s, "recover", A_("hookRake").recover); },
};
