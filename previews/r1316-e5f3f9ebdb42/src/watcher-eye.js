// The Watcher's arc, step 5: the Eye threshold (docs/narrative-bible.md section 9, "The four thresholds"; Tim, 2026-12-08).
//
// The Eye is the Lidwardens' castle: a Great Castle (castles.ts) forced on the eye site's corner (watcher-gate.ts sites.eye), whose
// keep is barred from within and does not open to anyone who fought their way to it (its Key Warden holds no key). Any one of three
// ways gets into the keep, and none is its door; passing writes save.watcher.ways.eye, one line under The Watcher, the beat `castle`
// and that way's scene (The Eye):
//   sewer   a grate beside the gate quarter's causeway, down into a flooded run under the gate's wing (`lidsewer:<seed>:<X>:<Y>`, laid
//           from its id alone: one level, every tile joined to both its ends) that comes up through a grate in the keep's own
//           ground floor. ✦ Page.
//   window  the climb up the keep's face to the lever on its crown (castles.ts, forced on this castle; where the court has no room
//           for it the lever still stands on the crown, and the air over the keep is left open so the glider or the drone can set
//           down on it), the shutter nobody latched. ✦ Fold.
//   key     a deserter's Keep Key, on a dead warden in a crossing near the walls: the first ordinary crossing first entered within
//           `deserter.near` sections of the castle while the Eye stands (history `eyeKey` 1 lying, 2 searched; `eyeKeyAt`), laid
//           last, so nothing else in it moves. The key opens the keep's door. ✦ Suit.
// While the Eye stands, wardens (the Lamplighter's body, adventure-creatures.ts, named Lidwardens) keep the courts and the wings;
// once it is passed the courts stand empty. A Lidwarden hamlet stands in the first section within `hamlet.ring` of the castle first
// seen while the Eye stands where a hamlet fits (settlements.ts applyHamlet): its wardens bar the road in words only, its folk hush.
//
// The eye site (step 3 stored it, empty) is laid now only on ground still unexplored: when a begun journey first loads with this
// step, a site any of whose four sections has been seen (or where no castle could stand) moves once to the nearest corner that is
// all unexplored and fits, and is pinned there (`sites.eye.v`); it never moves again.
//
// Save (additive, schema 14; ensureWatcher keeps unknown fields): watcher.ways.eye, watcher.sites.eye.v (+ `from` when moved),
// watcher.sites.hamlet { rx, ry }, watcher.deserter (the crossing id), watcher.deserterKey (true once taken). Atlas lidSite "eye" /
// "hamlet" with lidVersion. Pure rules: no DOM, nothing per frame. game.ts places and acts through these.
import { hashSeed, byHash } from "./random.js?v=r1316-e5f3f9ebdb42";
import { ensureWatcher, watcherBeat, WATCHER_ARC } from "./watcher-arc.js?v=r1316-e5f3f9ebdb42";
import { castleLayout, castleSeal, quarterSection, CASTLES } from "./castles.js?v=r1316-e5f3f9ebdb42";
import { castleQuarters } from "./watcher-gate.js?v=r1316-e5f3f9ebdb42";

const f = Object.freeze;
export const WATCHER_EYE = f({
  ways: f(["sewer", "window", "key"]),
  rumours: f({
    sewer: f({ ward: "page", title: "Under the gate's wing",
      text: "Under the gate's wing of their castle an old drain runs, flooded to the knee. They say it comes up inside the keep itself, through a grate nobody watches, because nobody thinks to look down." }),
    window: f({ ward: "fold", title: "A shutter on the keep",
      text: "Their keep has a shutter on its crown they never latch. You would have to climb its face to reach it, or come down on it out of the sky." }),
    key: f({ ward: "suit", title: "A key that ran",
      text: "One of them ran, with a key to the keep. She got as far as a crossing near the walls and went down into it, and nobody went down after her." }),
  }),
  castle: f({ version: 1, relocate: 24, wardens: f({ court: 3, kind: "lamplighter", theme: "lamplitCity", name: "Lidwarden" }) }),
  sewer: f({ version: 1, w: 36, h: 13, floor: "cisternFloor", water: "floodedDeepFloor", wall: "cisternWall", theme: "river", wet: .7 }),
  deserter: f({ version: 1, near: 5, from: 5 }),
  hamlet: f({ version: 1, ring: 2, wardens: 2 }),
  text: f({
    beat: "Inside their keep a window is bricked up from within, and before it a chair stands with its back to it. The seat is worn smooth.",
    way: f({
      sewer: "Under the gate's wing the old drain runs flooded to the knee, and the water runs toward the keep, not away. It comes up through a grate in the keep's own floor.",
      window: "Up the keep's face, ledge by ledge, to a shutter on its crown that was never latched. They only ever guarded it from inside.",
      key: "The deserter's key turned in the keep's door as if it had been waiting. She had carried it a long way before she stopped.",
    }),
    notice: "THE EYE",
    arrive: "Walls run on into the next sections, dark, and nobody walks them in the open. A fire burns on the keep. They keep this one shut.",
    barred: "Barred from within. It has never opened to anyone who fought their way to it.",
    keepName: "The keep (barred from within)",
    grate: "A grate by the causeway",
    grateLore: "An iron grate, half under black water. The water runs in under the castle's wall, not out.",
    goDown: "You lift the grate and let yourself down. The water is cold to the knee, and it pulls, gently, toward the walls.",
    sewerName: "Under the Gate's Wing",
    sewerOut: "The way back out",
    sewerLeave: "You climb out beside the causeway, wet to the knee.",
    sewerUp: "A grate overhead",
    sewerUpLore: "Light through iron bars, and above it a floor nobody is standing on.",
    up: "You push the grate up and climb through into the keep.",
    keepGrate: "A grate in the floor",
    keepGrateLore: "Under it, black water, moving.",
    down: "You let yourself back down into the drain.",
    lever: "The shutter on the crown swings in at a touch. Nobody ever latched it.",
    deserter: "A warden, fallen",
    deserterLore: "One of the wardens in a long dark coat, face to the wall, one hand closed on something heavy.",
    search: "In the closed hand, a heavy key, its bow worn bright with holding. Tied to it, a strip of cloth, and on it in a careful hand: I looked.",
    searched: "Only the coat now, and the strip of cloth.",
    keyTaken: "The keep's key. Its door will open for it.",
    shutter: "A bricked-up window",
    shutterLore: "A window in the keep's crown, bricked up from inside, the mortar newer than the stone. Before it, a chair with its back to the bricks.",
    shutterRead: "The chair's seat is worn smooth. On the floor in front of it, nothing; on the bricks behind it, a thousand small marks, one for each night it held.",
    again: "The keep is open to you now. Nobody stands in the way.",
    hamlet: "Lidwarden hamlet",
    hamletArrive: "A hamlet sits low under the castle's walls. Its people go quiet when they see you.",
  }),
  // The hamlet's folk, in hushed lines only (each in turn), and its wardens, who bar the road in words; once the Eye is passed, theirs.
  folkLines: f([
    "Keep your voice down near the walls. Sound carries the wrong way here.",
    "We bake for them and mend for them. We don't go in.",
    "My brother went up to the keep to sit the night. He came down older.",
    "Don't look out past the last fire too long after dark. That's all I'll say.",
    "They leave us be, so long as nobody knocks.",
  ]),
  wardenLines: f([
    "The road's shut. Go round, or go back.",
    "I'm not to let you by. I'm not to stop you either. Go round.",
    "Nobody goes up to the gate. Nobody much comes down from it.",
  ]),
  afterLines: f([
    "You've been inside. I can see it on you.",
    "Don't tell us what's in there. We've done all right not knowing.",
    "Go on, then. Whatever you're for, go and be it somewhere else.",
  ]),
});
const E = WATCHER_EYE, T = E.text, WAYS = new Set(E.ways);
export const isEyeWay = (w) => typeof w === "string" && WAYS.has(w);
const journalHas = (save, id) => Array.isArray(save?.narrative?.journal) && save.narrative.journal.some((j) => j?.recordId === id);
const writeLine = (save, recordId, text) => { const journal = (save.narrative.journal ||= []); if (journal.some((j) => j?.recordId === recordId)) return false; journal.push({ recordId, instanceKey: `record:${recordId}`, title: WATCHER_ARC.heading, text, provenance: "original" }); return true; };
export const EYE_WAY_ID = "watcher-way:eye";
const int = Number.isInteger;
const LID_WAYS = ["crypt", "tunnel", "keep", "lens"];

// ------------------------------------------------------------------------------------------------ state (read only)
const begun = (save) => save?.watcher?.begun === true;
export const eyePassed = (save) => begun(save) && isEyeWay(save.watcher.ways?.eye);
export const eyeOpen = (save) => begun(save) && !isEyeWay(save.watcher.ways?.eye);
export const eyeWayTaken = (save) => (eyePassed(save) ? save.watcher.ways.eye : null);
const lidPassedHere = (save) => begun(save) && LID_WAYS.includes(save.watcher.ways?.lid);
// The Lidwarden castle's corner, once laid (pinned `v`), else null.
export function eyeCastle(save) { const e = begun(save) ? save.watcher.sites?.eye : null; return e && int(e.X) && int(e.Y) && Number(e.v) >= 1 ? { X: e.X, Y: e.Y } : null; }
export const isEyeCorner = (save, X, Y) => { const c = eyeCastle(save); return !!c && c.X === X && c.Y === Y; };
// The keep's seal (castles.ts castleSeal at the sealed version) for this castle.
export const eyeSeal = (save, X, Y) => castleSeal(save.seed, X, Y, CASTLES.version);

// ------------------------------------------------------------------------------------------------ laying the eye site, once
// `explored(rx, ry)`: seen; `fits(X, Y)`: a castle could stand on the corner (castleHere fits, no far domain's heart, no Homeworld).
// A site already pinned is kept. Otherwise the stored corner is kept where its four sections are all unexplored and a castle fits,
// else moved to the nearest such corner within `castle.relocate` rings (nearest first, ties north then west), clear of the other
// sites and the target. Pins `v` (and `from` when moved). Returns the site.
export function pinEyeSite(save, explored, fits) {
  if (!begun(save)) return null; const w = save.watcher, e = w.sites?.eye; if (!e || !int(e.X) || !int(e.Y)) return null; if (Number(e.v) >= 1) return e;
  const taken = new Set([`${w.target?.rx},${w.target?.ry}`]); for (const t of ["lid", "slash", "tools", "keep"]) { const s = w.sites[t]; if (s) taken.add(`${s.rx},${s.ry}`); }
  const ok = (X, Y) => castleQuarters(X, Y).every((q) => !explored(q.rx, q.ry) && !taken.has(`${q.rx},${q.ry}`)) && fits(X, Y);
  let at = ok(e.X, e.Y) ? { X: e.X, Y: e.Y } : null;
  const S = CASTLES.every;
  for (let r = 1; !at && r <= E.castle.relocate; r++) {
    const ring = []; for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (Math.max(Math.abs(dx), Math.abs(dy)) === r) ring.push({ X: e.X + dx * S, Y: e.Y + dy * S });
    ring.sort((a, b) => Math.hypot(a.X - e.X, a.Y - e.Y) - Math.hypot(b.X - e.X, b.Y - e.Y) || a.Y - b.Y || a.X - b.X);
    at = ring.find((c) => ok(c.X, c.Y)) || null;
  }
  const site = at && (at.X !== e.X || at.Y !== e.Y) ? { ...e, X: at.X, Y: at.Y, v: E.castle.version, from: { X: e.X, Y: e.Y } } : { ...e, v: E.castle.version };
  w.sites = { ...w.sites, eye: site }; return site;
}

// ------------------------------------------------------------------------------------------------ passing the Eye
// The Eye passed by `way`: ways.eye, the way's line and the beat (its line and scene). Only once the Lid is passed (the thresholds
// come in order; a way met before that passes nothing and can be met again). True the first time.
export function passWatcherEye(save, way) {
  if (!save?.narrative || !isEyeWay(way) || !eyeOpen(save) || !lidPassedHere(save)) return false;
  const w = ensureWatcher(save); w.ways = { ...(w.ways && typeof w.ways === "object" && !Array.isArray(w.ways) ? w.ways : {}), eye: way };
  writeLine(save, EYE_WAY_ID, T.way[way]);
  watcherBeat(save, "castle");
  return true;
}
// A way met: { first, message }.
export function eyeWayMessage(save, way, lead) { const first = passWatcherEye(save, way), L = lead ? `${lead} ` : ""; return { first, message: first ? `${L}${T.way[way]}` : eyePassed(save) ? `${L}${T.again}` : lead || T.again }; }

// ------------------------------------------------------------------------------------------------ the ward rumours
// While the Lid is passed and the Eye stands: one for each way a held ward points at (kind `watcherWay`, leads.ts).
export function eyeRumours(save) {
  if (!lidPassedHere(save) || !eyeOpen(save)) return [];
  const wards = Array.isArray(save.watcher.wards) ? save.watcher.wards : [], out = [];
  for (const way of E.ways) { const R = E.rumours[way]; if (wards.includes(R.ward)) out.push({ id: `watcher-way:${way}`, kind: "watcherWay", way, text: R.text, name: R.title }); }
  return out;
}
export const eyeRumourLive = (save, r) => !!r && Object.hasOwn(E.rumours, r.way) && lidPassedHere(save) && eyeOpen(save);

// ------------------------------------------------------------------------------------------------ the castle on the land
// What placeCastleQuarter is asked to do for the Lidwardens' castle (castles.ts `lid`): the climb forced, the air left open.
export const EYE_CASTLE_OPTS = f({ climb: true, openAir: true });
// Dress a quarter placed on the eye corner: the keep's door barred (its words), the lever on the crown marked as the window, the
// courts' guards made wardens while the Eye stands (none after), the grate by the gate quarter's causeway, a fire on the keep.
export function dressEyeQuarter(map, save, X, Y, q) {
  const L = castleLayout(save.seed, X, Y), Tp = L.T, open = eyeOpen(save), W = E.castle.wardens;
  const keep = map.objects.find((o) => o.castleDoor && o.id === `castle-${X}-${Y}-${q}-keep`);
  if (keep) Object.assign(keep, { name: T.keepName, lidKeep: true, identity: "the Lidwardens' keep" });
  for (const o of map.objects) if (o.kind === "towerLever" && q === Tp.k) o.lidKeep = true;
  const rec = map.objects.find((o) => o.kind === "greatBuilding" && o.castle && o.id === `castle-${X}-${Y}-${q}`);
  if (rec) { rec.lidwarden = true; if (q === Tp.k) { const cells = L.quarters[q].keep.cells, xs = cells.map((c) => c.x), ys = cells.map((c) => c.y); rec.lidFire = { bounds: { x: Math.min(...xs), y: Math.min(...ys), w: 3, h: 3 } }; } }
  map.enemySpawns = (map.enemySpawns || []).flatMap((e) => (!e.courtyardGuard ? [e] : []));
  if (open) {
    const court = map.tiles.filter((t) => t?.courtyard && t.greatBuilding && !t.towerClimb && !map.objects.some((o) => Math.round(o.x) === t.x && Math.round(o.y) === t.y)).sort(byHash((t) => `${save.seed}:eye-warden:${X}:${Y}:${q}:${t.x},${t.y}`));
    for (let i = 0; i < W.court && i < court.length; i++) map.enemySpawns.push({ id: `castle-${X}-${Y}-${q}-warden-${i}`, kind: W.kind, x: court[i].x, y: court[i].y, courtyardGuard: true, lidwarden: true, adventureCreature: W.theme });
  }
  if (q === Tp.a) { const g = sewerGrateSpot(map, L, q); if (g) map.objects.push({ id: `eye-grate-${X}-${Y}`, kind: "eyeGrate", name: T.grate, x: g.x, y: g.y, state: "quiet", actions: ["descend"], lore: T.grateLore, eyeSewer: sewerId(save.seed, X, Y) }); }
  map.lidCastle = { X, Y, q, version: E.castle.version };
  return map.lidCastle;
}
// The grate: beside the causeway out of the gate, a few steps from the door, on open ground nothing stands on (else on the causeway).
function sewerGrateSpot(map, L, q) {
  const R = L.quarters[q]; if (!R.outer) return null; const way = []; let { x, y } = R.outer.out;
  for (let n = 0; n < 64 && !(Math.abs(x - 16) <= 2 && Math.abs(y - 16) <= 2); n++) { way.push({ x, y }); if (x !== 16) x += Math.sign(16 - x); else y += Math.sign(16 - y); }
  const free = (x, y) => { const t = map.tiles[y * 32 + x]; return x > 0 && y > 0 && x < 31 && y < 31 && t && !t.blocked && !t.greatBuilding && !t.structure && !t.hazard && !/water|ocean|lava|abyss|canyon|chasm|river/i.test(String(t.kind || "")) && !(Number(t.elev) > 0) && !map.objects.some((o) => Math.round(o.x) === x && Math.round(o.y) === y); };
  for (let i = 2; i < way.length; i++) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const p = { x: way[i].x + dx, y: way[i].y + dy }; if (!way.some((w) => w.x === p.x && w.y === p.y) && free(p.x, p.y)) return p; }
  const c = way[Math.min(2, way.length - 1)]; return c && !map.objects.some((o) => Math.round(o.x) === c.x && Math.round(o.y) === c.y) ? c : null;
}
// Where the drain lets you out again on the land: in front of the gate quarter's outer door (pure).
export function sewerMouth(seed, X, Y) { const L = castleLayout(seed, X, Y), q = L.T.a, R = L.quarters[q]; return { ...quarterSection(X, Y, q), ...R.outer.out }; }

// ------------------------------------------------------------------------------------------------ the castle's floors
// A floor of the Lidwardens' castle (generateCastleFloor's map): the wing's Keep Key gone (its door does not open to fighting); the
// halls' guards wardens; in the keep, a grate in the ground floor down to the drain and the bricked window on its crown.
export function dressEyeFloor(map, save, P) {
  if (!map) return map; const W = E.castle.wardens;
  map.objects = map.objects.filter((o) => !(o.kind === "labKey" && o.towerSeal));
  map.enemySpawns = (map.enemySpawns || []).map((e) => (e.buildingGuard && !e.buildingGuardian && !e.keyKeeper ? { ...e, kind: W.kind, lidwarden: true, adventureCreature: W.theme } : e));
  if (P.part === "k") {
    const spot = (avoidX, avoidY, from) => freeFloor(map, from, (p) => Math.abs(p.x - avoidX) + Math.abs(p.y - avoidY) >= 2);
    if (P.floor === 1) { const e = map.entry, at = spot(e.x, e.y, e); if (at) map.objects.push({ id: "eye-keep-grate", kind: "eyeGrate", inside: true, name: T.keepGrate, x: at.x, y: at.y, state: "quiet", actions: ["descend"], lore: T.keepGrateLore, eyeSewer: sewerId(save.seed, P.X, P.Y) }); }
    if (P.floor === P.floors) { const e = map.entry, at = spot(e.x, e.y, e); if (at) map.objects.push({ id: "eye-shutter", kind: "eyeShutter", name: T.shutter, x: at.x, y: at.y, state: "bricked", actions: ["read"], lore: T.shutterLore, wall: true }); }
  }
  map.lidCastle = { X: P.X, Y: P.Y, part: P.part, floor: P.floor };
  return map;
}
// The nearest open floor tile to `from` (on foot, no objects, no doors) that `want` accepts. Bounded: one flood of the floor.
function freeFloor(map, from, want) {
  const W = map.width, H = map.height || Math.floor(map.tiles.length / W), seen = new Uint8Array(W * H), q = [], s0 = Math.round(from.y) * W + Math.round(from.x);
  const open = (t) => !!t && !t.blocked && !t.hole && !t.hazard, step = (a, b) => Math.abs((Number(a.elev) || 0) - (Number(b.elev) || 0)) <= 1;
  if (!open(map.tiles[s0])) return null; seen[s0] = 1; q.push(s0);
  const taken = new Set((map.objects || []).map((o) => `${Math.round(o.x)},${Math.round(o.y)}`));
  for (let k = 0; k < q.length; k++) { const i = q[k], x = i % W, y = (i - x) / W; if (!taken.has(`${x},${y}`) && !map.tiles[i].doorway && want({ x, y })) return { x, y };
    for (const [dx, dy] of N4) { const nx = x + dx, ny = y + dy, j = ny * W + nx; if (nx < 0 || ny < 0 || nx >= W || ny >= H || seen[j] || !open(map.tiles[j]) || !step(map.tiles[j], map.tiles[i])) continue; seen[j] = 1; q.push(j); } }
  return null;
}
const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];

// ------------------------------------------------------------------------------------------------ the drain
const SEWER_ID = /^lidsewer:(.+):(-?\d+):(-?\d+)$/;
export const sewerId = (seed, X, Y) => `lidsewer:${seed}:${X}:${Y}`;
export const isSewerId = (id) => SEWER_ID.test(String(id || ""));
export function parseSewerId(id) { const m = String(id || "").match(SEWER_ID); return m ? { seed: m[1], X: Number(m[2]), Y: Number(m[3]) } : null; }
// Laid from its id alone: a vaulted run west to east, a channel of water down its middle (walkable, knee-deep) between two stone
// walks, now and then a pier narrowing it; the way back out at its west end, the grate up into the keep at its east. One level.
export function generateEyeSewer(seed, id) {
  const P = parseSewerId(id); if (!P) return null; const K = E.sewer, W = K.w, H = K.h, mid = H >> 1;
  const u = (k) => (hashSeed(`${id}:eye-sewer:v${K.version}:${k}`) % 10000) / 10000;
  const tiles = []; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) tiles.push({ x, y, kind: K.wall, blocked: true, elev: 0, slope: false, detail: hashSeed(`${id}:d:${x},${y}`) % 4 });
  const set = (x, y, kind) => { if (x < 1 || y < 1 || x > W - 2 || y > H - 2) return; Object.assign(tiles[y * W + x], { kind, blocked: false }); };
  let c = mid;
  for (let x = 2; x <= W - 3; x++) {
    if (x > 5 && x < W - 6 && u(`bend${x}`) < .18) c = Math.max(4, Math.min(H - 5, c + (u(`dir${x}`) < .5 ? -1 : 1)));
    const pier = x > 6 && x < W - 7 && u(`pier${x}`) < .12;
    for (let y = c - 2; y <= c + 2; y++) { const edge = Math.abs(y - c) === 2; if (pier && edge) continue; set(x, y, Math.abs(y - c) <= 1 && u(`w${x},${y}`) < K.wet ? K.water : K.floor); }
  }
  for (let y = mid - 2; y <= mid + 2; y++) for (let x = 2; x <= 4; x++) set(x, y, K.floor); // the foot of the way out
  const ey = c; for (let y = ey - 2; y <= ey + 2; y++) for (let x = W - 5; x <= W - 3; x++) set(x, y, K.floor); // the landing under the keep
  const objects = [
    { id: "eye-sewer-out", kind: "exit", name: T.sewerOut, x: 2, y: mid, state: "open", actions: ["exit"], eyeSewerOut: true },
    { id: "eye-sewer-up", kind: "eyeSewerUp", name: T.sewerUp, x: W - 3, y: ey, state: "open", actions: ["climb"], lore: T.sewerUpLore },
  ];
  return { id, seed, name: T.sewerName, recipe: "eye-sewer", theme: K.theme, width: W, height: H, tiles, entry: { x: 3, y: mid }, exit: { x: 2, y: mid }, objects, enemySpawns: [], arena: true, eyeSewer: { version: K.version, X: P.X, Y: P.Y, up: { x: W - 4, y: ey } }, layoutVersion: 1, themePool: 0 };
}

// ------------------------------------------------------------------------------------------------ the deserter
const SECTION_OF = /^dungeon:.*:g\d+:(-?\d+):(-?\d+):[^:]+$/;
// Whether a crossing first entered now takes the deserter (game.ts loadArea pins `eyeKey` on its history): an ordinary one-level
// crossing within `near` of the castle's sections while the Eye stands, when none holds her yet. Pure.
export function eyeKeyFresh(save, id, map) {
  const c = eyeCastle(save); if (!c || !eyeOpen(save) || save.watcher.deserter || typeof id !== "string" || !id.startsWith("dungeon:") || id.includes(":deep-v") || map?.multiLevel) return false;
  const m = SECTION_OF.exec(id); if (!m) return false; const rx = Number(m[1]), ry = Number(m[2]);
  return Math.max(Math.max(c.X - 1 - rx, rx - c.X, 0), Math.max(c.Y - 1 - ry, ry - c.Y, 0)) <= E.deserter.near;
}
export function noteDeserter(save, id) { const w = ensureWatcher(save); if (id) w.deserter = id; else delete w.deserter; }
// Where she lies: a floor tile against a wall that the entry reaches on foot (a step of at most one level), nothing on it, at least
// `from` tiles off the entry where any such tile is; chosen by the crossing's id. Bounded: one flood of the floor.
export function eyeDeserterSpot(map, id) {
  const W = map.width || Math.round(Math.sqrt(map.tiles.length)), H = Math.floor(map.tiles.length / W), e = map.entry || { x: 4, y: 5 };
  const open = (t) => !!t && !t.blocked && !t.pit && !t.chasm && !t.hazard && !t.hole && !/lava|water|void|abyss|chasm|bog|pit/i.test(String(t.kind || ""));
  const seen = new Uint8Array(W * H), q = [], s0 = Math.round(e.y) * W + Math.round(e.x);
  if (!open(map.tiles[s0])) return null; seen[s0] = 1; q.push(s0);
  for (let k = 0; k < q.length; k++) { const i = q[k], x = i % W, y = (i - x) / W; for (const [dx, dy] of N4) { const nx = x + dx, ny = y + dy, j = ny * W + nx; if (nx < 0 || ny < 0 || nx >= W || ny >= H || seen[j] || !open(map.tiles[j]) || Math.abs((Number(map.tiles[j].elev) || 0) - (Number(map.tiles[i].elev) || 0)) > 1) continue; seen[j] = 1; q.push(j); } }
  const taken = new Set((map.objects || []).map((o) => `${Math.round(o.x)},${Math.round(o.y)}`)), cells = [];
  for (const i of q) { const x = i % W, y = (i - x) / W; if (taken.has(`${x},${y}`) || map.tiles[i].door || map.tiles[i].sigil || map.tiles[i].doorway) continue; if (N4.some(([dx, dy]) => map.tiles[(y + dy) * W + x + dx]?.blocked)) cells.push({ x, y, far: Math.hypot(x - e.x, y - e.y) >= E.deserter.from }); }
  if (!cells.length) return null;
  const far = cells.filter((c) => c.far), pool = (far.length ? far : cells).sort(byHash((c) => `${id}:eye-key:v${E.deserter.version}:${c.x},${c.y}`));
  return { x: pool[0].x, y: pool[0].y };
}
export function eyeDeserterObject(spot, searched) {
  return { id: "watcher-eye-deserter", kind: "eyeDeserter", name: T.deserter, x: spot.x, y: spot.y, state: searched ? "searched" : "lying", actions: searched ? ["look"] : ["search"], lore: T.deserterLore };
}
// Searching her: the history's pin turns to 2, the keep's key is the journey's (castles.ts TOWER_SEAL, kept on the keep's first
// floor) and `deserterKey` is written. `history` is the crossing's, `keepHistory` the keep's first floor's. { ok, first, message }.
export function searchEyeDeserter(save, history, keepHistory, seal) {
  if (history.eyeKey === 2) return { ok: true, first: false, message: T.searched };
  history.eyeKey = 2; const w = ensureWatcher(save); w.deserterKey = true;
  if (seal && keepHistory) keepHistory.labKeys = [...new Set([...(keepHistory.labKeys || []), seal.key])];
  if (save?.narrative) writeLine(save, "watcher-eye-deserter", T.search);
  return { ok: true, first: true, message: `${T.search} ${T.keyTaken}` };
}

// ------------------------------------------------------------------------------------------------ the hamlet
// May the hamlet stand in (rx, ry), a section first seen now? While the Eye stands, none chosen yet, within `ring` of the castle's
// sections (never one of them, nor another site).
export function eyeHamletCandidate(save, rx, ry) {
  const c = eyeCastle(save); if (!c || !eyeOpen(save) || save.watcher.sites?.hamlet) return false;
  const dx = Math.max(c.X - 1 - rx, rx - c.X, 0), dy = Math.max(c.Y - 1 - ry, ry - c.Y, 0), d = Math.max(dx, dy); if (d < 1 || d > E.hamlet.ring) return false;
  const S = save.watcher.sites; for (const t of ["lid", "slash", "tools", "keep"]) if (S[t] && S[t].rx === rx && S[t].ry === ry) return false;
  const t = save.watcher.target; return !(t && t.rx === rx && t.ry === ry);
}
export function noteEyeHamlet(save, rx, ry) { const w = ensureWatcher(save); w.sites = { ...w.sites, hamlet: { rx, ry } }; }
// Dress a hamlet laid by applyHamlet as the Lidwardens': its name, its folk hushed, and wardens on its edge toward the castle.
export function dressEyeHamlet(map, save, rx, ry) {
  const S = map.settlement; if (!S) return null; const c = eyeCastle(save);
  S.label = T.hamlet; S.lidwarden = true;
  for (const o of map.objects) if (o.settlement === S.id && o.kind === "villager") { if (o.guard) o.lidWarden = true; else o.lidFolk = true; }
  const toward = c ? Math.atan2(c.Y - .5 - (ry + .5), c.X - .5 - (rx + .5)) : 0, have = map.objects.filter((o) => o.lidWarden).length;
  for (let i = have; i < E.hamlet.wardens; i++) {
    const side = i % 2 ? 1 : -1, px = Math.round(S.x + Math.cos(toward) * 6 - Math.sin(toward) * side * 1.5), py = Math.round(S.y + Math.sin(toward) * 5 + Math.cos(toward) * side * 1.5);
    const at = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => ({ x: px + dx, y: py + dy })).find((p) => { const t = map.tiles[p.y * 32 + p.x]; return p.x > 0 && p.y > 0 && p.x < 31 && p.y < 31 && t && !t.blocked && !t.structure && !t.buildingId && !map.objects.some((o) => Math.round(o.x) === p.x && Math.round(o.y) === p.y); });
    if (at) map.objects.push({ id: `${S.id}-lidwarden-${i}`, kind: "villager", guard: true, lidWarden: true, name: E.castle.wardens.name, role: "on the road", x: at.x, y: at.y, state: "calm", actions: ["speak"], settlement: S.id, line: E.wardenLines[0] });
  }
  map.lidHamlet = { rx, ry, version: E.hamlet.version };
  return map.lidHamlet;
}
// One of the hamlet's people spoken to: their next hushed line (folk or warden; after the Eye, the after-lines).
export function eyeHamletSpeech(save, o) {
  const n = Number(o.talk) || 0; o.talk = n + 1;
  const k = eyePassed(save) ? E.afterLines : o.lidWarden ? E.wardenLines : E.folkLines, line = k[(hashSeed(`${save?.seed}:lid-hamlet:${o.id}`) + n) % k.length];
  return `${o.name}${o.lidWarden ? "" : ` (${o.role || "of the hamlet"})`}, under their breath: “${line}”`;
}
// The Journal line for the bricked window, read once.
export function readEyeShutter(save) { if (save?.narrative) writeLine(save, "watcher-eye-shutter", T.shutterRead); return T.shutterRead; }

