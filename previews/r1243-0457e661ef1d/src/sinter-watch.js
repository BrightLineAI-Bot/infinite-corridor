// Sinter's watch (docs/machine-homeworld-story.md Act II, "The stealth layer"): what a patrol sees, and a district's alarm. Pure, no
// imports; sinter-run.ts and monster-pack.ts (a patrol's notice) call it. Nothing here allocates per call.
//
// A watcher has a near circle and a forward cone (`watch`: { near, sight, cone (half-angle, degrees), blind }). It sees the Wayfarer
// inside the near circle, or inside the cone within `sight` with a clear line (`clear()`, asked only then: one ray at most). It never
// looks up: a Wayfarer standing higher than it (a rung, a roof) is not seen. A blind watcher (a checkpoint's post while the Likeness
// is worn) sees nothing. A roof watcher (`roof`: a porcelain kestrel, phase 3b) does not look down either: it sees only its own level.
export function sinterSees(watch, e, p, heading, eLevel, pLevel, clear) {
  if (!watch || watch.blind || !e || !p) return false;
  if ((Number(pLevel) || 0) > (Number(eLevel) || 0) + 1e-6) return false;
  if (watch.roof && (Number(pLevel) || 0) < (Number(eLevel) || 0) - .5) return false;
  const dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy);
  if (d < watch.near) return true;
  if (d > watch.sight) return false;
  const hx = Number(heading?.x) || 0, hy = Number(heading?.y) || 0, hl = Math.hypot(hx, hy) || 1;
  if ((dx * hx + dy * hy) / (hl * (d || 1)) < Math.cos(watch.cone * Math.PI / 180)) return false;
  return typeof clear === "function" ? !!clear() : true;
}
// A watcher's numbers with the Likeness's shrink (calcine.ts likenessAwareness: { zone, cone }) written into `out` (reused).
export function scaleWatch(out, base, shrink, blind = false) {
  out.near = base.near * (Number(shrink?.zone) || 1); out.sight = base.sight * (Number(shrink?.cone) || 1); out.cone = base.cone; out.blind = !!blind; out.roof = !!base.roof;
  return out;
}
// A district's alarm record { level, at }: `at` the play-second it was last raised or held. Its level now: one lower for each `ebb`
// seconds since.
export function alarmLevel(a, now, ebb) {
  const lv = Math.max(0, Math.floor(Number(a?.level) || 0)); if (!lv) return 0;
  const since = Math.max(0, (Number(now) || 0) - (Number(a.at) || 0)); return Math.max(0, lv - Math.floor(since / ebb));
}
// Raised a level (to `max`), now. Returns the record (in place).
export function raiseAlarm(a, now, ebb, max) { const lv = Math.min(max, alarmLevel(a, now, ebb) + 1); a.level = lv; a.at = Number(now) || 0; return a; }
// Held at its level now (a roused watcher still sees the Wayfarer). Returns the record (in place).
export function holdAlarm(a, now, ebb) { const lv = alarmLevel(a, now, ebb); a.level = lv; a.at = lv ? Number(now) || 0 : 0; return a; }
// How many reinforcements may be alive at an alarm level: `reinforce[level]`, times `fouled` once the slip runs grey, never over `cap`.
export function reinforcementCap(level, A, fouled, cap) {
  const n = Number(A.reinforce[Math.max(0, Math.min(A.reinforce.length - 1, level | 0))]) || 0;
  return Math.max(0, Math.min(cap, Math.floor(n * (fouled ? A.fouled : 1))));
}
