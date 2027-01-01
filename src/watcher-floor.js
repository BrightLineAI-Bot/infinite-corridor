// The Watcher's floor as its fight breaks it (Tim, 2026-12-30), and the page its last life is fought on. Laid at run time only, from
// the eye's own arena (watcher-fight.ts generateWatcherArena, its version 1 floor, which is never changed) and the fight's state, so
// nothing here is saved: a reload is a fresh fight on the whole floor (watcher-fight.ts, "no mid-fight resume").
//
//   the break   (life II) a chasm along the sigil's stroke (the slash through the eye, `slash`), `chasm` tiles either side of its
//               line, except within `iris` of the pupil: the two halves are joined there only. The rim crumbles inward to `rim`
//               (a radius; the fight steps it 13.5 → 9.5). Up to four sunder lines (`sunder`: radial from `inner` out) open for a time.
//               The stones of the way back (`keep`) never break. After every change one breadth-first pass from the pupil drops any
//               floor that can no longer be walked to (so nobody stands on an island), and a sunder line that would strand floor is
//               refused before it opens (sunderKeeps: one pass a line).
//   the page    (life III) the same 32 x 32 map in place: cream stones in ruled lines, a dark margin down its left and along its foot
//               (the way back on it), the far edge unwritten (blank, ragged), the four parts of the sigil carved in its corner stones.
//
// Mobile: a broken tile is one object made once per arena tile (kept with the floor it came from); the passes use two typed buffers
// made once. Each change makes one new tile array (so the Standard View's ground image and Close View's floor and wall caches, which
// key on `map.tiles`, rebuild once), never per frame. Pure: no DOM, nothing random (hashSeed only).
import { hashSeed } from "./random.js?v=r1567-d9fe405364f0";

const BASE = new WeakMap(); // map -> the floor as laid (its version 1 tiles), what every break is cut from
const VOIDS = new WeakMap(); // base -> one broken tile per index, made once
const PAGES = new WeakMap(); // base -> the page laid over it, made once
// The corner stones, each carved with its part of the sigil (landscape-render.ts paints each).
const CARVED = Object.freeze({ lid: "pageToolLid", eye: "pageToolEye", orbit: "pageToolStroke", tools: "pageToolTools" });
// The floor as laid, kept the first time it is asked for (before anything breaks it).
export function floorBase(map) { let b = BASE.get(map); if (!b && Array.isArray(map?.tiles)) { b = map.tiles; BASE.set(map, b); } return b || null; }
export const floorBroken = (map) => !!map && BASE.has(map) && map.tiles !== BASE.get(map);

let SEEN = new Uint8Array(1024), QUEUE = new Int32Array(1024);
function scratch(n) { if (SEEN.length < n) { SEEN = new Uint8Array(n); QUEUE = new Int32Array(n); } SEEN.fill(0, 0, n); }
// Every floor tile walked to from (sx, sy): marks SEEN, returns how many.
function reach(tiles, W, H, sx, sy) {
  const n = W * H; scratch(n); const s = sy * W + sx; if (!tiles[s] || tiles[s].blocked) return 0;
  let head = 0, tail = 0; QUEUE[tail++] = s; SEEN[s] = 1;
  while (head < tail) {
    const i = QUEUE[head++], x = i % W, y = (i - x) / W;
    if (x > 0) { const j = i - 1; if (!SEEN[j] && !tiles[j].blocked) { SEEN[j] = 1; QUEUE[tail++] = j; } }
    if (x < W - 1) { const j = i + 1; if (!SEEN[j] && !tiles[j].blocked) { SEEN[j] = 1; QUEUE[tail++] = j; } }
    if (y > 0) { const j = i - W; if (!SEEN[j] && !tiles[j].blocked) { SEEN[j] = 1; QUEUE[tail++] = j; } }
    if (y < H - 1) { const j = i + W; if (!SEEN[j] && !tiles[j].blocked) { SEEN[j] = 1; QUEUE[tail++] = j; } }
  }
  return tail;
}
const floorCount = (tiles) => { let n = 0; for (let i = 0; i < tiles.length; i++) if (!tiles[i].blocked) n++; return n; };
function voidOf(base, i) {
  let v = VOIDS.get(base); if (!v) { v = new Array(base.length).fill(null); VOIDS.set(base, v); }
  return v[i] || (v[i] = { x: base[i].x, y: base[i].y, kind: "starVoid", blocked: true, landscape: "dream", detail: base[i].detail, watcherBroken: true });
}
// Is tile (x, y) one the break takes, with `state` { rim, cuts: [angles], n }? `A` the arena (WATCHER_FIGHT.arena), `T` the floor's
// numbers (WATCHER_FIGHT.v2.floor).
function breaks(x, y, A, T, state, extra) {
  if (Math.abs(x - A.entry.x) <= T.keep.half && y >= A.entry.y - T.keep.back) return false; // the way back's stones
  const dx = x - A.centre.x, dy = y - A.centre.y, d2 = dx * dx + dy * dy;
  if (d2 > state.rim * state.rim) return true;
  const sx = T.slash[0], sy = T.slash[1], sl = Math.sqrt(sx * sx + sy * sy), across = Math.abs(dx * sy - dy * sx) / sl;
  if (d2 > T.iris * T.iris && across < T.chasm) return true;
  const n = Math.min(Number(state.n) || 0, T.sunder.max);
  for (let k = 0; k <= n; k++) { const a = k < n ? state.cuts[k] : extra; if (a == null) continue; const ux = Math.cos(a), uy = Math.sin(a), along = dx * ux + dy * uy; if (along > T.sunder.inner && Math.abs(dx * uy - dy * ux) < T.sunder.half) return true; }
  return false;
}
// The broken floor for `state`: a new tile array (unchanged tiles shared with the floor as laid), with everything that can no longer
// be walked to from the pupil dropped.
export function brokenFloor(base, A, T, state, extra = null) {
  const W = A.size, H = Math.floor(base.length / W), out = base.slice();
  for (let i = 0; i < base.length; i++) { const t = base[i]; if (!t.blocked && breaks(t.x, t.y, A, T, state, extra)) out[i] = voidOf(base, i); }
  reach(out, W, H, A.centre.x, A.centre.y);
  for (let i = 0; i < out.length; i++) if (!out[i].blocked && !SEEN[i]) out[i] = voidOf(base, i);
  return out;
}
// Would opening a sunder line at angle `a` (on top of `state`) strand any floor? True when everything walked to from the pupil before
// it (but the line's own stones) is still walked to with it (a pass without the line and one with it).
let BEFORE = new Uint8Array(1024);
export function sunderKeeps(base, A, T, state, a) {
  const W = A.size, H = Math.floor(base.length / W), n = base.length, before = base.slice(), with_ = base.slice();
  for (let i = 0; i < n; i++) { const t = base[i]; if (t.blocked) continue; if (breaks(t.x, t.y, A, T, state, null)) before[i] = with_[i] = voidOf(base, i); else if (breaks(t.x, t.y, A, T, state, a)) with_[i] = voidOf(base, i); }
  reach(before, W, H, A.centre.x, A.centre.y); if (BEFORE.length < n) BEFORE = new Uint8Array(n); BEFORE.set(SEEN.subarray(0, n));
  let want = 0; for (let i = 0; i < n; i++) if (BEFORE[i] && !with_[i].blocked) want++; // what the floor walks to now, less the line
  return reach(with_, W, H, A.centre.x, A.centre.y) === want;
}

// ------------------------------------------------------------------------------------------------ the page
// `P` WATCHER_FIGHT.v2.page. Laid once per floor; the same every time (hashSeed on the arena's id for its ragged far edge).
export function pageFloor(base, A, P, id) {
  let page = PAGES.get(base); if (page) return page.slice();
  const W = A.size, H = Math.floor(base.length / W), out = new Array(base.length), corner = new Map();
  P.corners.forEach(([cx, cy], k) => { for (let y = cy; y < cy + 2; y++) for (let x = cx; x < cx + 2; x++) corner.set(y * W + x, P.parts[k]); });
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, detail = base[i]?.detail ?? hashSeed(`${id}:page:d:${x},${y}`) % 997;
    const inside = x >= P.x0 && x <= P.x1 && y >= P.y0 && y <= P.y1;
    const far = y - P.y0 < P.ragged && (hashSeed(`${id}:watcher-page:v1:edge:${x},${y}`) % 1000) / 1000 < P.raggedChance * (1 - (y - P.y0) / P.ragged); // the far edge, unwritten
    let kind = "pageBlank";
    if (inside && !far) kind = corner.has(i) ? CARVED[corner.get(i)] || "pageToolLid" : x < P.x0 + P.margin || y > P.y1 - P.foot ? "pageMargin" : (y - P.y0) % P.rule === P.rule - 1 ? "pageRule" : "pageStone";
    out[i] = { x, y, kind, blocked: kind === "pageBlank" || corner.has(i) && kind !== "pageBlank", landscape: "page", detail, ...(corner.has(i) && kind !== "pageBlank" ? { sigil: corner.get(i), pageCarved: true } : {}), ...(kind === "pageBlank" ? {} : { elev: 0 }) };
  }
  reach(out, W, H, A.centre.x, A.centre.y);
  for (let i = 0; i < out.length; i++) if (!out[i].blocked && !SEEN[i]) out[i] = { ...out[i], kind: "pageBlank", blocked: true };
  PAGES.set(base, out); return out.slice();
}
// For tests and the fuzz: is every floor tile of `tiles` walked to from the pupil?
export function floorWhole(tiles, A) { const W = A.size, H = Math.floor(tiles.length / W); return reach(tiles, W, H, A.centre.x, A.centre.y) === floorCount(tiles); }
