// The Watcher's arc, step 10: the Watcher's Mantle (docs/narrative-bible.md section 9, "The two endings"; Tim, 2026-12-08).
//
// Through the Gate gives the Mantle: a form with its own body, the suit with the face covering gone and the open eye where the face
// was. It joins the wardrobe as a story skin (cosmetics.ts MANTLE_SKIN, "The Watcher's Mantle": worn as a look at any time, no
// powers), and it is taken up as a form from the Wardrobe (Take up the Mantle) for `duration` seconds, then rests `cooldown` seconds.
// While the form lasts its body is drawn whatever else is worn (cosmetics.ts bodyLook), and:
//   sight   foes within `sight` tiles are sensed through walls and dark, hidden ones too, and hidden doors and ways (state "hidden",
//           secret doors): each is marked with a small open eye (watcher-mantle-render.ts), at most `caps.marks` a frame, written into
//           a pool made once (no allocation a frame);
//   freeze  hostile shots that come within `catch` of the Wayfarer stop in the air round them (at most `freeze`, the Listener's
//           mirror's 10); after `hold` they go back, one every `every` s, at `share` of their damage, at the nearest foe in `range`
//           (held while there is none); when the form ends, any still held fall away;
//   fold    a dodge folds the Wayfarer a short way along it (up to `fold` tiles, stopping short of anything that cannot be stood on;
//           never through a wall), once every `foldEvery` s.
// Everything is counted down by the frame's dt (a paused frame changes nothing) and kept in save.watcher.mantle, so a save made while
// it is on resumes exactly. Nothing here rolls at random or measures with hypot; nothing per frame is allocated except a shot held or thrown.
//
// Save (additive, schema 14; watcher-arc.ts ensureWatcher, ensureMantleRecord): save.watcher.mantle = { ready: true, left (s on, 0 off), rest (s resting),
// frozen: [{ x, y, damage }], throwIn, foldIn, seq } (each normalised; unknown fields kept). Pure rules: no DOM.
import { WATCHER_ARC } from "./watcher-arc.js?v=r1328-d1e9c63962a0"; // its numbers (WATCHER_ARC.mantle); the record is normalised there (ensureWatcher)
import { MANTLE_SKIN, grantSkin, ownsSkin } from "./cosmetics.js?v=r1328-d1e9c63962a0";

const f = Object.freeze;
export const WATCHER_MANTLE = f({
  catch: 1.05, hold: .6, every: .15, share: .8, speed: 8, life: 1.8, range: 9,
  caps: f({ marks: 16 }),
  minFold: .75, // a fold shorter than this does not happen (and does not spend the fold)
  text: f({
    name: "The Watcher's Mantle",
    take: "Take up the Mantle",
    on: "You take up the Mantle. Where your face was, the eye opens.",
    off: "The Mantle settles. The eye where your face was closes, and your face is there again.",
    resting: (s) => `The Mantle is resting (${Math.ceil(s)} s).`,
    already: "The Mantle is on you.",
    none: "You have no Mantle.",
    suited: "Not inside the suit or the robot.",
    fold: "The way folds a little, and you with it.",
    given: "Something is in your pack that was not: a suit like yours, folded, with no face to it. Where the face would be, an eye. (The Watcher's Mantle: Pack → Wardrobe.)",
    row: (M) => `A form for ${M.duration} s: foes and hidden ways sensed within ${M.sight} tiles, shots held and returned (at most ${M.freeze}), a dodge that folds ${M.fold} tiles (every ${M.foldEvery} s). Rests ${M.cooldown} s.`,
  }),
});
const W = WATCHER_MANTLE, M = () => WATCHER_ARC.mantle;

// ------------------------------------------------------------------------------------------------ state
const num = (v) => Math.max(0, Number(v) || 0);
export const mantleHeld = (save) => save?.watcher?.mantle?.ready === true;
export const mantleOn = (save) => mantleHeld(save) && Number(save.watcher.mantle.left) > 0;
export const mantleResting = (save) => (mantleHeld(save) && !mantleOn(save) ? num(save.watcher.mantle.rest) : 0);
// Given (Through the Gate; game.ts watcherDown): the form, and the skin in the Wardrobe. True the first time.
export function grantMantle(save) {
  const w = save?.watcher; if (!w || typeof w !== "object") return false;
  const first = !mantleHeld(save); if (first) w.mantle = { ready: true, left: 0, rest: 0, frozen: [], throwIn: 0, foldIn: 0, seq: 0 };
  if (!ownsSkin(save, MANTLE_SKIN)) grantSkin(save, MANTLE_SKIN);
  return first;
}
// Taking it up (the Wardrobe). `suited`: the robot or the power suit is up. Returns { ok, message }.
export function takeUpMantle(save, suited = false) {
  if (!mantleHeld(save)) return { ok: false, message: W.text.none };
  const m = save.watcher.mantle;
  if (m.left > 0) return { ok: false, message: W.text.already };
  if (m.rest > 0) return { ok: false, message: W.text.resting(m.rest) };
  if (suited) return { ok: false, message: W.text.suited };
  Object.assign(m, { left: M().duration, frozen: [], throwIn: 0, foldIn: 0 });
  return { ok: true, message: W.text.on };
}

// ------------------------------------------------------------------------------------------------ every frame
// `w`: { dt, player, projectiles, enemies, marks (the pool: an array of { x, y, kind } made once), objects (the map's: hidden ones,
// secret doors) }. Returns "off" on the frame the form ends, else null. Writes `w.marks.n`.
const d2 = (ax, ay, bx, by) => (ax - bx) * (ax - bx) + (ay - by) * (ay - by);
const hostileFoe = (e) => !!e && !e.dead && !e.friendly && !e.ambient && !e.astralAllyOf && !e.astralCompanionOf && !(e.hp <= 0);
export function tickMantle(save, w) {
  const m = save?.watcher?.mantle; if (!m || m.ready !== true) return null;
  const dt = Math.max(0, Number(w.dt) || 0); if (!(dt > 0)) return null;
  if (!(m.left > 0)) { if (m.rest > 0) m.rest = Math.max(0, m.rest - dt); if (w.marks) w.marks.n = 0; return null; }
  const A = M(), px = w.player.x + .5, py = w.player.y + .52;
  m.left = Math.max(0, m.left - dt); m.foldIn = Math.max(0, num(m.foldIn) - dt);
  if (m.left <= 0) { m.rest = A.cooldown; m.frozen = []; m.throwIn = 0; m.foldIn = 0; if (w.marks) w.marks.n = 0; return "off"; }
  // freeze: shots that come near stop in the air round the Wayfarer
  const C2 = W.catch * W.catch;
  for (const q of w.projectiles) {
    if (!q.hostile || q.dead || m.frozen.length >= A.freeze || d2(q.x, q.y, px, py) > C2) continue;
    q.dead = true; m.frozen.push({ x: q.x, y: q.y, damage: Math.max(1, Number(q.damage) || 1) }); if (!(m.throwIn > 0)) m.throwIn = W.hold;
  }
  if (m.frozen.length && (m.throwIn -= dt) <= 0) {
    let best = null, bd = W.range * W.range;
    for (const e of w.enemies) { if (!hostileFoe(e) || e.untargetable) continue; const d = d2(e.x + .5, e.y + .45, px, py); if (d < bd) { bd = d; best = e; } }
    if (best) {
      const s = m.frozen.shift(), dx = best.x + .5 - s.x, dy = best.y + .45 - s.y, k = Math.sqrt(dx * dx + dy * dy) || 1; m.seq = (Number(m.seq) || 0) + 1;
      w.projectiles.push({ id: `mantle:${m.seq}`, x: s.x, y: s.y, dx: dx / k, dy: dy / k, speed: W.speed, life: W.life, damage: Math.max(1, Math.round(s.damage * W.share)), hostile: false, path: "straight", age: 0, hits: {}, mantleShot: true });
      m.throwIn = m.frozen.length ? W.every : 0;
    } else m.throwIn = W.every; // no one to give them back to: held
  }
  if (w.marks) senseMarks(w, px, py, A.sight);
  return null;
}
// Sight: foes and hidden ways within `sight` tiles, into the pool (at most caps.marks).
function senseMarks(w, px, py, sight) {
  const P = w.marks, R2 = sight * sight; let n = 0;
  const put = (x, y, kind) => { if (n >= W.caps.marks) return; const q = P[n] || (P[n] = { x: 0, y: 0, kind: "" }); q.x = x; q.y = y; q.kind = kind; n++; };
  for (const e of w.enemies) if (hostileFoe(e) && d2(e.x + .5, e.y + .45, px, py) <= R2) put(e.x + .5, e.y + .45, "foe");
  for (const o of w.objects || []) if ((o.state === "hidden" || o.secretDoor || o.hiddenDoor) && d2(o.x + .5, o.y + .5, px, py) <= R2) put(o.x + .5, o.y + .5, "way");
  P.n = n;
}
// The fold: from (x, y) along (dx, dy), up to `fold` tiles, each half tile checked with `stand(x, y)`; stops short of the first that
// cannot be stood on. Returns { x, y } when it folds at least `minFold`, else null. Spends nothing; the caller sets foldIn.
export function mantleFoldTo(save, x, y, dx, dy, stand) {
  if (!mantleOn(save) || num(save.watcher.mantle.foldIn) > 0) return null;
  const k = Math.sqrt(dx * dx + dy * dy); if (!(k > 0)) return null;
  const ux = dx / k, uy = dy / k, F = M().fold; let bx = x, by = y, got = 0;
  for (let t = .5; t <= F + 1e-9; t += .5) { const nx = x + ux * t, ny = y + uy * t; if (!stand(nx, ny)) break; bx = nx; by = ny; got = t; }
  return got >= W.minFold ? { x: bx, y: by } : null;
}
export function spendMantleFold(save) { if (mantleOn(save)) save.watcher.mantle.foldIn = M().foldEvery; }
