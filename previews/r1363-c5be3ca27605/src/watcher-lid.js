// The Watcher's arc, step 4: the Lid threshold (docs/narrative-bible.md section 9, "The four thresholds"; Tim, 2026-12-08).
//
// The Lid asks "which way?". Once the quest has begun (watcher-gate.ts) any one of four ways answers it, and none is the front
// door; each shows the bearing out to the eye, and passing it writes save.watcher.ways.lid, one line under The Watcher, the beat
// `lid` and its scene (The Lid, as the way taken), and turns the compass to the eye site:
//   crypt   a skeleton beside its tomb in a bone crypt (any ordinary crossing with sarcophagi, first entered while the Lid stands),
//           a key on a cord and a slip of bone scratched with the bearing. Pinned on the crossing's history (`lidKey` 1 lying,
//           2 searched) when it is first generated; laid last of everything in the crossing, so nothing else in it moves. ✦ Door.
//   tunnel  the shovel under the lid site's shrine (its forced Watcher's Shrine, watcher-gate.ts), into a passage cut long ago
//           whose far wall carries the bearing, measured true. The passage is its own small area (`lidtunnel:<seed>:<rx>:<ry>`),
//           laid from its id alone: one level, every tile joined to the way back up. ✦ Measure.
//   keep    a watch-keep: a compact tower (the Upwell's shell and climb, tall-towers.ts, held to `keep.levels` levels, quiet)
//           that stands in the first section within `keep.ring` of the lid site first seen while the Lid stands where it fits
//           (about a third of far sections fit), pinned on the Atlas (`lidSite: "keep"`). It is always night over it (the sky
//           mood is forced), and a fire burns on its crown in both views. Read from the crown, the fires run out in a line.
//   lens    the Queen's Lens (crown-finale.ts) held up under open sky: it already turns to the eye's bearing. Never required,
//           never a ward.
// The Door and the Measure wards each reveal their way as a rumour (save.leads.rumours, kind `watcherWay`) while the Lid stands.
// The first fire-keepers speak at the watch-keep, in hushed lines only.
//
// Save (additive, schema 14, normalised in watcher-arc.ts ensureWatcher): save.watcher.ways { lid: one of WATCHER_LID.ways },
// .dug (true: the shrine dug through), .crypt (the crossing laid as the bone crypt near the lid site), .sites.keep { rx, ry } (where the watch-keep stood up, once). Unknown fields kept.
// Pure rules: no DOM, nothing per frame. game.ts places and acts through these.
import { hashSeed, byHash } from "./random.js?v=r1363-c5be3ca27605";
import { lensBearing } from "./crown-finale.js?v=r1363-c5be3ca27605";
import { ensureWatcher, watcherBeat, WATCHER_ARC, watcherEyeTarget } from "./watcher-arc.js?v=r1363-c5be3ca27605";

const f = Object.freeze;
export const WATCHER_LID = f({
  ways: f(["crypt", "tunnel", "keep", "lens"]),
  // the ward that reveals a way as a rumour (the bible's ✦), and the rumour's words
  rumours: f({
    crypt: f({ ward: "door", title: "A key in a bone crypt",
      text: "One of the fire-keepers went down into a bone crypt and never came back up. He lies by a tomb not far from where they keep the fire, they say, with a key on a cord and a slip of bone in his hand that tells which way." }),
    tunnel: f({ ward: "measure", title: "Under the fire-keepers' shrine",
      text: "Under the shrine where they keep the fire the earth is soft. Someone dug down there once with a chain and a candle, and cut what they measured into the wall." }),
  }),
  // the remains lie at least `from` tiles (straight line) from the crossing's entry where they can; the first ordinary crossing
  // first generated within `near` sections (Chebyshev) of the lid site while the Lid stands is laid as a bone crypt (its history's
  // `generationOptions.theme`, pinned like any crossing's), so the Door's rumour points somewhere that can be found
  crypt: f({ version: 1, from: 5, near: 6, theme: "boneCrypt" }),
  tunnel: f({ version: 1, w: 30, h: 18, theme: "rootwood", floor: "rootFloor", wall: "rootWall", wide: .35, wiggle: .45 }),
  keep: f({ version: 1, ring: 3, levels: 7, mood: "night", name: "Watch-keep" }),
  text: f({
    beat: "You know the way out to it now. It runs as straight as a cut, and someone has kept it clear a long time.",
    way: f({
      crypt: "On the skeleton by the tomb: a key on a cord, and a slip of bone scratched with an eye and one line running from it, out to the {way}. Under it, smaller: keep it shut.",
      tunnel: "Under the shrine the earth was cut away by hand. On the far wall someone measured a line and cut it in: an eye, and a bearing out to the {way}, true to a hair.",
      keep: "From the keep's crown the fires run out across the dark, one beyond another, each smaller, all in a line to the {way}. Someone keeps every one of them.",
      lens: "The Lens turned in your hand toward the {way} and held there. Far off that way, on the ridges, fires were burning in a line, and none of them moved.",
    }),
    notice: "THE LID",
    remains: "Remains by a tomb",
    remainsLore: "Someone lies beside the tomb in a cloak gone to dust, one hand closed.",
    search: "The cloak falls to dust at a touch. On a cord round the neck, a key; in the closed hand, a slip of bone.",
    searched: "Only bones now, and the cord the key hung from.",
    dig: "Dig under the shrine",
    goDown: "Go down under the shrine",
    dug: "You dig at the shrine's foot. A spade's depth down, the earth gives way into a passage someone cut long ago.",
    down: "You climb down into the passage under the shrine.",
    tunnelName: "Under the Shrine",
    tunnelOut: "The way back up",
    tunnelLeave: "You climb back up into the open beside the shrine.",
    bearingName: "A line cut in the wall",
    again: "The line runs out to the {way}, as it did.",
    keepArrive: "A watch-keep stands here, dark stone, a fire on its crown. Night lies over it and does not lift.",
    keepEnter: "Inside, a stair of ledges climbs the walls to the crown. Someone keeps it swept.",
    fires: "The crown: the fire",
    firesAgain: "The fires burn on, out to the {way}, one beyond another.",
    keeper: "A fire-keeper",
    keeperRole: "at the keep's door",
    lensLine: "Far off that way, on the ridges, a line of fires burns, and none of them moves.",
  }),
  // The fire-keepers' hushed lines (the first Lidwardens met): original, quiet, never saying what they keep.
  keeperLines: f([
    "Go back the way you came. There's nothing out here that wants seeing.",
    "We keep the fires. That's all it is. Somebody has to.",
    "Don't stand in the light too long. It notices what stands in the light.",
    "My mother kept this fire, and hers before her. None of us ever looked to see what for.",
    "If you've a key on you, keep your hand over it. Some of us can hear them.",
    "It sleeps, they say. Lids close. That's what they're for.",
  ]),
});
const L = WATCHER_LID, T = L.text;
const WAYS = new Set(L.ways);
export const isLidWay = (w) => typeof w === "string" && WAYS.has(w);
const journalHas = (save, id) => Array.isArray(save?.narrative?.journal) && save.narrative.journal.some((j) => j?.recordId === id);
const writeLine = (save, recordId, text) => { const journal = (save.narrative.journal ||= []); if (journal.some((j) => j?.recordId === recordId)) return false; journal.push({ recordId, instanceKey: `record:${recordId}`, title: WATCHER_ARC.heading, text, provenance: "original" }); return true; };
export const LID_WAY_ID = "watcher-way:lid";

// ------------------------------------------------------------------------------------------------ state (read only)
export const watcherBegunLid = (save) => save?.watcher?.begun === true;
export const lidPassed = (save) => watcherBegunLid(save) && isLidWay(save.watcher.ways?.lid);
export const lidOpen = (save) => watcherBegunLid(save) && !isLidWay(save.watcher.ways?.lid);
export const lidWayTaken = (save) => (lidPassed(save) ? save.watcher.ways.lid : null);

// The eight-point word for a bearing (radians, x east, y south: the Atlas's own frame, as crown-finale.ts lensWay).
const POINTS = ["east", "south-east", "south", "south-west", "west", "north-west", "north", "north-east"];
export const bearingWord = (a) => POINTS[((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8];
// Which way the eye lies from (rx, ry): toward the quest's target (watcher-gate.ts; step 10: the eye open now, reopened farther out),
// else along the Lens's bearing.
export function wayToEye(save, rx, ry) {
  const t = watcherEyeTarget(save), ok = t && Number.isInteger(t.rx) && Number.isInteger(t.ry) && (t.rx !== rx || t.ry !== ry);
  return bearingWord(ok ? Math.atan2(t.ry - ry, t.rx - rx) : lensBearing(save?.seed));
}
const words = (s, way) => s.replace("{way}", way);

// ------------------------------------------------------------------------------------------------ passing the Lid
// The Lid passed by `way` with the bearing seen from (rx, ry): ways.lid, the way's line and the beat (its line and scene). True the
// first time; false when the quest has not begun or the Lid is already passed (another way only shows the bearing again).
export function passWatcherLid(save, way, rx, ry) {
  if (!save?.narrative || !isLidWay(way) || !lidOpen(save)) return false;
  const w = ensureWatcher(save); w.ways = { ...(w.ways && typeof w.ways === "object" && !Array.isArray(w.ways) ? w.ways : {}), lid: way };
  writeLine(save, LID_WAY_ID, words(T.way[way], way === "lens" ? bearingWord(lensBearing(save.seed)) : wayToEye(save, rx, ry)));
  watcherBeat(save, "lid");
  return true;
}
// What a way says when met: its own line on the first pass, else the bearing again. { first, message }.
function wayMessage(save, way, rx, ry, lead) {
  const first = passWatcherLid(save, way, rx, ry), toward = way === "lens" ? bearingWord(lensBearing(save.seed)) : wayToEye(save, rx, ry);
  return { first, message: first ? `${lead ? `${lead} ` : ""}${words(T.way[way], toward)}` : `${lead ? `${lead} ` : ""}${words(way === "keep" ? T.firesAgain : T.again, toward)}` };
}

// ------------------------------------------------------------------------------------------------ the ward rumours
// The rumours the wards held reveal now: one for each way a held ward points at, while the Lid stands (`watcherWay`, leads.ts).
export function lidRumours(save) {
  if (!lidOpen(save)) return [];
  const wards = Array.isArray(save.watcher.wards) ? save.watcher.wards : [], out = [];
  for (const way of Object.keys(L.rumours)) { const R = L.rumours[way]; if (wards.includes(R.ward)) out.push({ id: `watcher-way:${way}`, kind: "watcherWay", way, text: R.text, name: R.title }); }
  return out;
}
// A recorded `watcherWay` rumour is live while its way is known and the Lid stands (leads.ts rumourLive).
export const lidRumourLive = (save, r) => !!r && Object.hasOwn(L.rumours, r.way) && lidOpen(save);

// ------------------------------------------------------------------------------------------------ way 1: the crypt
const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const isCrypt = (map) => Array.isArray(map?.tiles) && map.tiles.some((t) => t?.kind === "sarcophagus");
// Whether a crossing first generated now takes the remains (game.ts generatePinnedDungeon pins `lidKey` 1 on its history): an
// ordinary crossing, a bone crypt, while the Lid stands.
export const lidKeyFresh = (save, id, map) => lidOpen(save) && typeof id === "string" && id.startsWith("dungeon:") && !id.includes(":deep-v") && !map?.multiLevel && isCrypt(map);
// Should this crossing, first generated now, be laid as a bone crypt? Ordinary, within `near` of the lid site, while the Lid
// stands and no crossing has been chosen for it yet (save.watcher.crypt, the one chosen: written by the caller). Pure.
const SECTION_OF = /^dungeon:.*:g\d+:(-?\d+):(-?\d+):[^:]+$/;
export function lidCryptWanted(save, id) {
  if (!lidOpen(save) || save.watcher.crypt || typeof id !== "string" || id.includes(":deep-v")) return false;
  const m = SECTION_OF.exec(id), lid = save.watcher.sites?.lid; if (!m || !lid) return false;
  return Math.max(Math.abs(Number(m[1]) - lid.rx), Math.abs(Number(m[2]) - lid.ry)) <= L.crypt.near;
}
export function noteLidCrypt(save, id) { const w = ensureWatcher(save); w.crypt = id; }
// Where they lie: a floor tile beside a sarcophagus that the entry reaches on foot (a step of at most one level), nothing on it,
// at least `from` tiles off the entry where any such tile is; chosen by the crossing's id. Bounded: one flood of the floor.
export function lidKeySpot(map, id) {
  const W = map.width || Math.round(Math.sqrt(map.tiles.length)), H = Math.floor(map.tiles.length / W), e = map.entry || { x: 4, y: 5 };
  const open = (t) => !!t && !t.blocked && !t.pit && !t.chasm && !t.hazard && !/lava|water|void|abyss|chasm|bog|pit/i.test(String(t.kind || ""));
  const seen = new Uint8Array(W * H), q = [], s0 = Math.round(e.y) * W + Math.round(e.x);
  if (!open(map.tiles[s0])) return null; seen[s0] = 1; q.push(s0);
  for (let k = 0; k < q.length; k++) { const i = q[k], x = i % W, y = (i - x) / W; for (const [dx, dy] of N4) { const nx = x + dx, ny = y + dy, j = ny * W + nx; if (nx < 0 || ny < 0 || nx >= W || ny >= H || seen[j] || !open(map.tiles[j]) || Math.abs((Number(map.tiles[j].elev) || 0) - (Number(map.tiles[i].elev) || 0)) > 1) continue; seen[j] = 1; q.push(j); } }
  const taken = new Set((map.objects || []).map((o) => `${Math.round(o.x)},${Math.round(o.y)}`)), cells = [];
  for (const i of q) { const x = i % W, y = (i - x) / W; if (taken.has(`${x},${y}`) || map.tiles[i].door || map.tiles[i].sigil) continue; if (N4.some(([dx, dy]) => map.tiles[(y + dy) * W + x + dx]?.kind === "sarcophagus")) cells.push({ x, y, far: Math.hypot(x - e.x, y - e.y) >= L.crypt.from }); }
  if (!cells.length) return null;
  const far = cells.filter((c) => c.far), pool = (far.length ? far : cells).sort(byHash((c) => `${id}:lid-key:v${L.crypt.version}:${c.x},${c.y}`));
  return { x: pool[0].x, y: pool[0].y };
}
export function lidKeyObject(spot, searched) {
  return { id: "watcher-lid-remains", kind: "lidRemains", name: T.remains, x: spot.x, y: spot.y, state: searched ? "searched" : "lying", actions: searched ? ["look"] : ["search"], lore: T.remainsLore };
}
// Searching them (game.ts): the history's pin turns to 2; the first search passes the Lid if it stands. { ok, first, message }.
export function searchLidRemains(save, history, rx, ry) {
  if (history.lidKey === 2) return { ok: true, first: false, message: T.searched };
  history.lidKey = 2;
  const r = wayMessage(save, "crypt", rx, ry, T.search);
  if (!r.first) writeLine(save, "watcher-crypt-note", words(T.way.crypt, wayToEye(save, rx, ry))); // the slip of bone is kept even when the Lid was passed another way
  return { ok: true, first: r.first, message: r.message };
}

// ------------------------------------------------------------------------------------------------ way 2: the tunnel
const TUNNEL_ID = /^lidtunnel:(.+):(-?\d+):(-?\d+)$/;
export const lidTunnelId = (seed, rx, ry) => `lidtunnel:${seed}:${rx}:${ry}`;
export const isLidTunnelId = (id) => TUNNEL_ID.test(String(id || ""));
export function parseLidTunnelId(id) { const m = String(id || "").match(TUNNEL_ID); return m ? { seed: m[1], rx: Number(m[2]), ry: Number(m[3]) } : null; }
// The lid site's shrine (game.ts markLidShrine sets `lidShrine` and adds Dig beside its Touch): its Dig's label.
export const lidShrineLabel = (save) => (save?.watcher?.dug === true ? T.goDown : T.dig);
// The passage under the shrine, laid from its id alone: a chamber where the shaft comes down (the way back up on its west wall), a
// passage winding east a tile or two wide, and a chamber at its end with the bearing cut in its east wall. One level (elev 0), so
// every tile walked can walk back to the shaft; no creatures, nothing else laid in it.
export function generateLidTunnel(seed, id) {
  const P = parseLidTunnelId(id); if (!P) return null; const K = L.tunnel, W = K.w, H = K.h, mid = H >> 1;
  const u = (k) => (hashSeed(`${id}:lid-tunnel:v${K.version}:${k}`) % 10000) / 10000;
  const tiles = []; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) tiles.push({ x, y, kind: K.wall, blocked: true, elev: 0, slope: false, detail: hashSeed(`${id}:d:${x},${y}`) % 4 });
  const dig = (x, y) => { if (x < 1 || y < 1 || x > W - 2 || y > H - 2) return; Object.assign(tiles[y * W + x], { kind: K.floor, blocked: false }); };
  for (let y = mid - 1; y <= mid + 1; y++) for (let x = 2; x <= 4; x++) dig(x, y); // the shaft's chamber
  let y = mid + Math.round((u("y0") - .5) * 2);
  for (let x = 5; x <= W - 7; x++) { // the passage: east a tile a step, now and then a tile north or south (both cells dug, so it joins)
    dig(x, y); if (u(`w${x}`) < K.wide) dig(x, y + (u(`ws${x}`) < .5 ? -1 : 1));
    if (u(`t${x}`) < K.wiggle) { const ny = Math.max(3, Math.min(H - 4, y + (u(`d${x}`) < .5 ? -1 : 1))); dig(x, ny); y = ny; }
  }
  const cy = Math.max(3, Math.min(H - 4, y));
  for (let yy = cy - 1; yy <= cy + 1; yy++) for (let x = W - 7; x <= W - 3; x++) dig(x, yy); // the chamber at the end
  for (let yy = Math.min(y, cy); yy <= Math.max(y, cy); yy++) dig(W - 7, yy);
  const objects = [
    { id: "lid-tunnel-out", kind: "exit", name: T.tunnelOut, x: 2, y: mid, state: "open", actions: ["exit"], lidTunnelOut: true },
    { id: "lid-bearing", kind: "lidBearing", name: T.bearingName, x: W - 3, y: cy, state: "cut", actions: ["read"], wall: true },
  ];
  return { id, seed, name: T.tunnelName, recipe: "lid-tunnel", theme: K.theme, width: W, height: H, tiles, entry: { x: 3, y: mid }, exit: { x: 2, y: mid }, objects, enemySpawns: [], arena: true, lidTunnel: { version: K.version, rx: P.rx, ry: P.ry }, layoutVersion: 1, themePool: 0 };
}
// Reading the bearing (game.ts): passes the Lid if it stands, from the lid site's section.
export function readLidBearing(save, rx, ry) { return wayMessage(save, "tunnel", rx, ry, null); }

// ------------------------------------------------------------------------------------------------ way 3: the watch-keep
const KEEP_ID = /^watchkeep:(.+):(-?\d+):(-?\d+):(\d+)$/;
export const watchKeepId = (seed, rx, ry, levels = L.keep.levels) => `watchkeep:${seed}:${rx}:${ry}:${levels}`;
export const isWatchKeepId = (id) => KEEP_ID.test(String(id || ""));
export function parseWatchKeepId(id) { const m = String(id || "").match(KEEP_ID); return m ? { seed: m[1], rx: Number(m[2]), ry: Number(m[3]), levels: Number(m[4]) } : null; }
// The Upwell plan the keep is built to (tall-towers.ts placeTower): tier 1's shell, `levels` high, its door at the foot.
export const watchKeepPlan = () => ({ tier: 1, levels: L.keep.levels, door: 0 });
// The Upwell id its shaft is laid from (the same climb the tower solver checks), for the keep's own id.
export const watchKeepShaftId = (id) => { const P = parseWatchKeepId(id); return P ? `tower:${P.seed}:${P.rx}:${P.ry}:1:${P.levels}:0` : null; };
// May the keep stand up in (rx, ry), a section first seen now? While the Lid stands, no keep has stood up yet, within `ring` of the
// lid site (never on it, nor on another site).
export function watchKeepCandidate(save, rx, ry) {
  if (!lidOpen(save) || save.watcher.sites?.keep) return false;
  const S = save.watcher.sites || {}, lid = S.lid; if (!lid) return false;
  const d = Math.max(Math.abs(rx - lid.rx), Math.abs(ry - lid.ry)); if (d < 1 || d > L.keep.ring) return false;
  for (const t of ["slash", "tools"]) if (S[t] && S[t].rx === rx && S[t].ry === ry) return false;
  if (S.eye && rx >= S.eye.X - 1 && rx <= S.eye.X && ry >= S.eye.Y - 1 && ry <= S.eye.Y) return false;
  return true;
}
// The keep stood up in (rx, ry): kept once, never moved (save.watcher.sites.keep).
export function noteWatchKeep(save, rx, ry) { const w = ensureWatcher(save); w.sites = { ...w.sites, keep: { rx, ry } }; }
// Dress an Upwell placed to the keep's plan as the watch-keep: its name, its id, the fire on its crown (drawn by both views when
// `watchKeep`), and a fire-keeper at the door. `rec` and `door` are placeTower's tower record and door object.
export function dressWatchKeep(map, seed, rx, ry) {
  const rec = map.objects.find((o) => o.kind === "tallTower"), door = map.objects.find((o) => o.towerDoor && o.kind === "dungeon"); if (!rec || !door) return null;
  const id = watchKeepId(seed, rx, ry);
  Object.assign(rec, { name: L.keep.name, watchKeep: true, fire: true });
  Object.assign(door, { dungeonId: id, dungeonType: "watchKeep", name: L.keep.name, identity: `${L.keep.levels} levels, a fire on its crown`, watchKeep: true, lore: T.keepArrive });
  map.tallTower = { ...map.tallTower, base: id, watchKeep: true };
  map.watchKeep = { id, rx, ry, version: L.keep.version };
  map.skyMood = L.keep.mood; // always night over the keep (close-view-outdoor.ts outdoorMoodId honours it)
  // the fire-keeper: beside the door, on open ground the door's own spot reaches
  const at = [[1, 0], [-1, 0], [1, 1], [-1, 1], [0, 1], [2, 0], [-2, 0]].map(([dx, dy]) => ({ x: door.x + dx, y: door.y + dy * Math.sign(door.y - rec.y || 1) }))
    .find((p) => { const t = map.tiles[p.y * 32 + p.x]; return p.x > 0 && p.y > 0 && p.x < 31 && p.y < 31 && t && !t.blocked && !t.structure && !t.tallTower && !(Number(t.elev) > 0) && !map.objects.some((o) => Math.round(o.x) === p.x && Math.round(o.y) === p.y); });
  if (at) map.objects.push({ id: `watch-keeper-${rx}-${ry}`, kind: "villager", name: T.keeper, role: T.keeperRole, fireKeeper: true, x: at.x, y: at.y, state: "idle", actions: ["speak"], line: L.keeperLines[0] });
  return map.watchKeep;
}
// The keep's inside: the Upwell's climb (laid and checked by tall-towers.ts generateTowerInterior from the shaft id), quiet (no
// creatures, no cache), named for the keep, with the fire on the crown where the lookout would be.
export function dressWatchKeepInterior(map, id) {
  if (!map) return null;
  map.id = id; map.name = `${L.keep.name} · ${map.tallTower.levels} levels`; map.identity = `${L.keep.name}: a stair of ledges up its walls to the fire on its crown`; map.danger = "long falls";
  map.tallTower = { ...map.tallTower, id, watchKeep: true }; map.watchKeep = { id }; map.building = { ...map.building, base: id };
  map.hall = { ...map.hall, name: L.keep.name };
  map.enemySpawns = [];
  map.objects = map.objects.filter((o) => !o.towerCache).map((o) => (o.kind === "towerLookout" ? { id: "watch-keep-fire", kind: "watchFires", name: T.fires, x: o.x, y: o.y, atLevel: o.atLevel, state: "lit", actions: ["read"], lore: T.fires } : o));
  return map;
}
// Reading the fires from the crown (game.ts): passes the Lid if it stands, from the keep's section.
export function readWatchFires(save, rx, ry) { return wayMessage(save, "keep", rx, ry, null); }
// A fire-keeper spoken to: their next hushed line (each keeper starts at a hashed place in the lines and goes on through them).
export function fireKeeperSpeech(save, o) {
  const n = (Number(o.talk) || 0); o.talk = n + 1;
  const k = L.keeperLines, line = k[(hashSeed(`${save?.seed}:fire-keeper:${o.id}`) + n) % k.length];
  return `${o.name}, not looking at you: “${line}”`;
}

// ------------------------------------------------------------------------------------------------ way 4: the Lens
// The Lens held up (game.ts holdQueensLens, after crown-finale-run.ts holdLens): under open sky, while the Lid stands, it passes.
export function lensLid(save, sky, rx, ry) {
  if (!sky || !lidOpen(save)) return null;
  return wayMessage(save, "lens", rx, ry, null);
}
