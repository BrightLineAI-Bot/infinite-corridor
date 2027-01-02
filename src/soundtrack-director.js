// The soundtrack's director (Tim, 2026-11-14): reads the game, never changes it, and tells soundtrack.ts which song should
// play, how urgent it should be, and which story beat (stinger) just happened.
//
// - Place: musicContext() turns the area, the dungeon id, a town, the landscape, the sea and the far realms into one of
//   MUSIC_CONTEXTS. Chapter: journeyChapter() reads progress the save already keeps (Aperture tier, world beasts slain,
//   the Pentagon and the far realms reached), so a journey moves through the album (soundtrack-songs.ts LINER_NOTES).
// - Song: a playlist (PLAYLIST, Tim 2026-12-30): every song that is not a dedicated theme, shuffled without repeats until all
//   have played, then reshuffled, never the same song twice running; a track plays PLAYLIST.bars bars, then the next comes in.
//   Towns keep their own small shuffled rotation (PLAYLIST.townTheme). The older story ordering (the heaviest song
//   MUSIC_SELECTION allows for the place and chapter, rotating after DIRECTOR.dwell seconds of calm) stays behind PLAYLIST.story.
// - Intensity 0-1: rises quickly with hostiles engaged or near and with damage dealt or taken, holds a moment, then decays
//   over about ten seconds. "Calm only" (the Soundtrack setting) holds it at 0.
// - A world beast or boss in the fight switches to its own theme (BOSS_THEMES, by bossKey), or the shared boss track.
// - A lemur troupe with the Wayfarer brings in one of its own grooves (TROUPE, pickTroupeSong), after a boss and the duel in priority.
// - The dino duel (DUEL): while the Spinosaurus and the Wild Stegosaurus fight near the Wayfarer, the score is hushed (`hush`)
//   and battle-sfx.ts carries the fight; no boss theme starts until it is over.
import { SONGS, MUSIC_SELECTION, MUSIC_CONTEXTS, barSeconds } from "./soundtrack-songs.js?v=r1576-4ffd8866bdf4";
import { apertureTier } from "./world.js?v=r1576-4ffd8866bdf4";
import { townAt } from "./hometowns.js?v=r1576-4ffd8866bdf4";
import { seededRandom } from "./soundtrack.js?v=r1576-4ffd8866bdf4";
import { skyWhaleEngaged } from "./sky-whale-hooks.js?v=r1576-4ffd8866bdf4";
import { octoEngagement } from "./octopus-hooks.js?v=r1576-4ffd8866bdf4";

export const DIRECTOR = {
  engagedRange: 14, nearRange: 8, bossRange: 22,
  weights: { engaged: .2, near: .06, hurt: .35, hit: .18 },
  hurtHold: 4, hitHold: 3,
  rise: 1.4, hold: 2.5, decay: .1,
  dwell: [120, 240], bossLinger: 5,
  // Sea bosses keep no aggro flag (sea-creatures.ts runs their hunt): within seaRange of the Wayfarer they count as fought.
  seaBosses: ["tyrantMosasaur"], seaRange: 14,
  // Big beasts with no roaming world beast that still bring their own theme when fought (Tim, 2026-11-27: the Pachycephalosaurus of a
  // big room or an ambush), by kind; never while it lies disguised.
  themedBeasts: ["pachy"],
  cooldowns: { region: 90, beast: 45, rest: 20, departure: Infinity, hushfall: 15 },
};
// Chapters of the journey, from progress the save already holds. The first matching row, from the top, wins.
export const CHAPTERS = [
  { chapter: 4, name: "Revelation", farRealm: true, tier: 5, slain: 4 },
  { chapter: 3, name: "Rising", pentagon: true, tier: 3, slain: 2 },
  { chapter: 2, name: "Wandering", tier: 1, slain: 1 },
  { chapter: 1, name: "Departure" },
];
// The dino duel (Tim, 2026-11-14: "This is literally the only place in the game where there are sounds of battle"). A living
// Spinosaurus and a living Wild Stegosaurus within `range` tiles of each other and of the Wayfarer, at least one targeting or striking
// the other (or both roused), is a duel: any of them, a world beast, a big room's or an interloper. The music fades out over
// `fadeOut` s (the lead-in, `leadIn` s, before the duel is fully on), the battle-sfx.ts sounds carry it, and no boss theme starts.
// It ends `linger` s after one falls, they part or the Wayfarer leaves (at once when the Wayfarer lands the kill: the victory
// stinger then plays), and the music fades back in over `fadeIn` s. `undercurrent`: true keeps one sub drone and a slow heartbeat
// (battle-sfx.ts BATTLE_SFX.undercurrent, -30 dB or less) under the battle; false is silence.
export const DUEL = { kinds: ["spinoRex", "wildStego"], apato: "earthApato", later: ["pachy", "triceratops", "ankylo"], range: 16, leadIn: 1.5, linger: 4, fadeOut: 1.5, fadeIn: 2.5, undercurrent: true };
const duelAlive = (e) => !!e && !e.dead && e.hp > 0 && !e.retreating && !e.passingBeast && !e.fleeTo && !e.illusion;
// Is `a` going for `b`: its focus (SPINO hunt, STEGO rival) or the blow it is throwing?
const duelTargets = (a, b) => !!a?.pack && (a.pack.spinoFocus === b.id || a.pack.stegoRival === b.id || a.pack.apatoRival === b.id || a.pack.pachyRival === b.id || a.pack.trikeRival === b.id || (!!a.pack.attack && a.pack.data?.prey === b.id));
// The duelling pair near the Wayfarer, or null: the nearest Spinosaurus and Wild Stegosaurus that meet the rule above.
export function sampleDuel(game, range = DUEL.range) {
  const p = game?.player || {}, near = (e) => Math.hypot((e.x || 0) - (p.x || 0), (e.y || 0) - (p.y || 0)) <= range;
  const spinos = [], stegos = [], apatos = [];
  for (const e of game?.enemies || []) { if (!duelAlive(e) || !near(e)) continue; if (e.kind === DUEL.kinds[0]) spinos.push(e); else if (e.kind === DUEL.kinds[1]) stegos.push(e); else if (e.kind === DUEL.apato) apatos.push(e); }
  const meets = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) <= range && (duelTargets(a, b) || duelTargets(b, a) || (a.aggro && b.aggro));
  for (const spino of spinos) for (const stego of stegos) if (meets(spino, stego)) return { spino, stego };
  // the Earth Apatosaurus's duels (Tim, 2026-11-18): the pair by kind, `apato` and the Spinosaurus or the Wild Stegosaurus
  for (const apato of apatos) { for (const spino of spinos) if (meets(apato, spino)) return { apato, spino, stego: null }; for (const stego of stegos) if (meets(apato, stego)) return { apato, spino: null, stego }; }
  // the later pairs (Tim, 2026-11-27: the Pachycephalosaurus with each, the wild Triceratops with the Spinosaurus and the stego): a pair
  // in a duel (dino-duel.ts, each keeping it on itself) near the Wayfarer; `a` and `b` are the two (and named by kind where the older
  // fields name them, so the stego's answer and the falls read as before)
  for (const a of game?.enemies || []) { const fid = a?.dinoDuel?.foe; if (!fid || !DUEL.later.includes(a.kind) || !duelAlive(a) || !near(a)) continue;
    const b = (game.enemies || []).find((q) => q.id === fid); if (!b || !duelAlive(b) || !meets(a, b)) continue;
    const by = (k) => a.kind === k ? a : b.kind === k ? b : null; return { a, b, spino: by("spinoRex"), stego: by("wildStego"), apato: by("earthApato") }; }
  return null;
}
// An encounter theme (Tim, 2026-12-17: "Music. They can have their own donkey Kong esque theme", then "make the lemur theme more...
// fast paced... it can't do the same song that's always playing"): while a lemur troupe is with the Wayfarer, one of its own grooves
// plays (soundtrack-songs.ts ENCOUNTER_SONGS). Which one: pickTroupeSong, hashed from the troupe's id (the nearest lemur's
// lemurTroupe) and how many times the director has met that troupe, never the one the last troupe meeting played, so different
// troupes and meetings sound different, and the same history always picks the same songs.
// A lemur counts when it is alive, of `kind`, within `range` tiles of her, not hidden on its perch, and with her: fighting or
// pranking her (aggro), hanging out beside her or chattering under her tree (`states`), or climbing after her. `min` such lemurs
// make a troupe. The theme comes in `leadIn` s after the troupe does (so a lemur bounding past does not turn the music), stays
// `linger` s after the last of them leaves her, falls or goes back to play, then the song from before picks up again with the
// change of place's crossfade (soundtrack.ts quantum and crossfade "troupe"). Priority: the dino duel's hush, then a boss (or its
// linger), then the troupe, then the place. Calm only keeps it at its calm tier, as it does every song.
export const TROUPE = { kind: "lemur", songs: ["ringtailRumpus", "canopyScramble", "figThieves"], range: 14, min: 1, states: ["hang", "below"], leadIn: 1, linger: 6, remember: 64 };
const hashKey = (text) => { let h = 2166136261; for (const c of String(text)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
// The theme for meeting `n` (0, 1, ...) of troupe `id`: a hashed pick among the troupe songs `songs` holds, stepping past `last` (the
// song of the last troupe meeting) when there is another.
export function pickTroupeSong(id, n, last = null, songs = SONGS, T = TROUPE) {
  const list = T.songs.filter((x) => songs[x]); if (!list.length) return null;
  let i = hashKey(`${id}:${n}`) % list.length;
  if (list[i] === last && list.length > 1) i = (i + 1) % list.length;
  return list[i];
}
// Is `e` a lemur of a troupe that is with the Wayfarer, `d` tiles from her?
export function troupeWith(e, d, T = TROUPE) {
  if (!e || e.kind !== T.kind || e.dead || !(e.hp > 0) || e.illusion || e.summonedBy || d > T.range) return false;
  if (e.lemurState === "perch" || e.hidden) return false;
  return !!e.aggro || T.states.includes(e.lemurState) || !!e.lemurClimb;
}
// The sky and the sea (Tim, 2026-12-18): Thunderbelly (sky-whale-hooks.ts skyWhaleEngaged) and the Aeromantle (octopus-hooks.ts
// octoEngagement). Both engaged at once, with her or with each other (released from the bay, called in, or rivals: each pairing rouses
// both), each within `duetRange` tiles of her, is the duet: its theme (BOSS_THEMES[duetKey], Brass and Brine) takes the place of
// either one's own while it lasts. It is a boss theme, so the dino duel's hush still comes first and the troupe still waits for it.
// The whale's great bomb (`bomb`, from its tell until the cloud clears) swells the score: the "hushfall" story beat once on its tell
// (DIRECTOR.cooldowns.hushfall) and the intensity held at `swell`. The octopus's medium colours its theme ("greatOctopus:sea",
// "greatOctopus:sky"), once the new medium has held for `mediumHold` readings (about three seconds), so a hop at a shore never flips it.
export const SKY_SEA_MUSIC = { duetRange: 28, duetKey: "skySeaDuet", swell: 1, mediumHold: 12, mediums: ["sea", "sky"] };
// Each world boss's own theme (Phase 2, Tim 2026-11-14): bossKey -> a song id in SONGS with boss: true (soundtrack-songs.ts,
// LINER_NOTES tells each one's story). Keys are world beast ids (WORLD_BEASTS) or, for bosses that are not world beasts,
// creature kinds; "kind:variant" is a form a beast turns into mid-fight. Any other boss plays the shared "boss" track.
export const BOSS_THEMES = {
  ashenMoth: "cinderWings", mothChrysalis: "cinderSleep",
  briarStag: "briarHunt", crimsonTyrant: "crimsonCrown", doomChaser: "longPursuit", lightningGiant: "thunderEngine",
  morphingBlob: "shapeless", mountainTurtle: "mountainWalks", nanobotKnight: "clockworkOath", psychicCrystal: "glassMind",
  tremorWorm: "underTheFloor", voidWalker: "walkerBetween", wildStego: "fernsAndPlates",
  spinoRex: "riverStalker", "spinoRex:fossil": "bonesHunt", earthApato: "rootedColossus", /* the Earth Apatosaurus (Tim, 2026-11-18) */
  machineQueen: "remaking", /* the Machine Queen (Tim, 2026-12-04) */
  kingCobra: "hoodedGaze", /* the King Cobra (Tim, 2026-12-05) */
  sunTitan: "secondSun", /* the Sun Titan (Tim, 2026-12-06) */
  mimicEye: "borrowedSkin", /* the Mimic Eye (Tim, 2026-12-06) */
  skyWhale: "ballastAndThunder", /* Thunderbelly (Tim, 2026-12-18): The Bombardier's March */
  greatOctopus: "farAboveTheTide", /* the Aeromantle (Tim, 2026-12-18): Ink and Ether; coloured by its medium (SKY_SEA_MUSIC) */
  "greatOctopus:sea": "farAboveTheTideSea", "greatOctopus:sky": "farAboveTheTideAloft",
  unfolder: "foldedSquare", /* the Unfolder (Tim, 2026-12-26): The Folded Square */
  belfry: "emptyCongregation", /* the Wandering Belfry (2026-12-27): The Empty Congregation */
  stormwheel: "eyeOfTheWheel", /* the Stormwheel (2026-12-28): The Calm That Hunts */
  gnomon: "longShadow", /* the Gnomon (2026-12-28): The Hand That Counts */
  lodestarKeel: "leaningGround", /* the Lodestar Keel (2026-12-28): The Leaning Ground */
  errata: "unreadPages", /* the Errata (2026-12-28): Corrections */
  sidelong: "edgeOfSight", /* the Sidelong (2026-12-28): The Edge of Your Sight */
  lumenLynx: "starlitOutrider", /* Lumenlynx (2026-12-29): The Outrider's Starlight */
  kaiju: "furrowAndForge", /* the Joka (2026-12-29): The Furrow and the Forge */
  elderthorn: "rootAndRot", /* the Elderthorn (2027-01-01): Root and Rot */
  rendhorn: "quarryUnmade", /* the Rendhorn (2026-12-31): The Quarry Unmade, a form of the Questing Beast's theme */
  gnashmane: "gnashingJaws", /* Gnashmane (2026-12-29): Teeth in the Grass */
  skySeaDuet: "brassAndBrine", /* both at once (SKY_SEA_MUSIC.duetKey): Brass and Brine */
  ankylo: "stoneRemembers", /* the Ancient Ankylosaurus (Tim, 2026-12-02): the roaming world beast, by its id */
  pachy: "skullDrum", /* the Pachydomus (Tim, 2026-11-27): the roaming world beast (2026-11-28) by its id, one of a big room or an ambush by its kind (DIRECTOR.themedBeasts) */
  astralWorm: "coilOfStars", questingBeast: "quarryBays", stalker: "eyesBehind", listener: "whatListens",
  gloomvast: "gloomRises", gateRevenant: "revenantsReturn", tyrantMosasaur: "deepTide",
};
// The key a boss's music is chosen by: its world beast id, else its sea or creature kind; with ":fossil" once the Spinosaurus
// has shed its flesh (e.spinoFossil), so its theme turns to bone.
export function bossKey(e) {
  const kind = typeof e?.worldBeast === "string" ? e.worldBeast : e?.seaKind || e?.kind || null;
  return kind && e.spinoFossil ? `${kind}:fossil` : kind;
}
// A variant key with no theme of its own plays the beast's theme; an unknown key, or a theme missing from songs, the shared track.
export function bossSongFor(kind, themes = BOSS_THEMES, songs = SONGS) {
  if (kind == null) return "boss";
  for (const k of [kind, String(kind).split(":")[0]]) { const id = themes[k]; if (id && songs[id]) return id; }
  return "boss";
}

const DARK = new Set(["swamp", "blight", "fog", "volcanic", "obsidian", "fungal", "marrow", "biomech", "petrified", "reckoning"]);
const STRANGE = new Set(["alien", "crystal", "lunar", "regolith", "dream", "glacier"]);
// A town (Tim, 2026-11-28: "when the Wayfarer enters a town ... a town song"): on the overworld, the section of Ember Refuge (0,0),
// of a settlement the map holds (map.settlement: a hamlet, village, outpost or market town, settlements.ts applyHamlet, and the old
// settlements, world.ts addSettlement) or of a town raised where a Listener fell (hometowns.ts townAt; a hometown is one of these).
// The whole section counts, as it does on the Atlas, so walking about the edge of a town never flips the music back and forth.
// Never in a far realm (its own folk keep the realm's music) or aboard the boat (sailing past is the sea's); a dungeon, a dive or a
// sky hold entered from a town is not the town.
export function inTown(game) {
  if (game?.area !== "overworld" || game.farRealm) return false;
  const save = game.save || {};
  if (save.boat?.owned === true && save.boat.aboard === true) return false;
  return !!game.map?.settlement || (game.rx === 0 && game.ry === 0) || !!townAt(save, game.rx, game.ry);
}
// The place, as one of MUSIC_CONTEXTS. A town (inTown) comes before the overworld's other places; a boss or the dino duel in a
// town still takes over as anywhere (MusicDirector.update).
export function musicContext(game) {
  const map = game?.map || {}, save = game?.save || {}, id = String(save.session?.activeDungeonId || "");
  if (game?.area === "dungeon") {
    if (map.underwater || id.startsWith("dive:")) return "sea";
    if (id.startsWith("skyland:") || map.seedRealm) return "sky";
    if (id.startsWith("the-deep:") || id.includes(":deep-v") || map.deepDungeon) return "deep";
    if (/^(pentagon|castle|labyrinth):/.test(id) || /^building:.*:keep:/.test(id) || map.building?.pentagon || map.building?.style === "keep") return "halls";
    return "dungeon";
  }
  const biome = map.landscape?.biome || null;
  if (inTown(game)) return "town";
  if (game?.swimming || (save.boat?.owned === true && save.boat.aboard === true) || biome === "sea") return "sea";
  if (game?.farRealm || STRANGE.has(biome)) return "sky";
  if (biome === "castle") return "halls";
  if (DARK.has(biome)) return "dusk";
  return "day";
}
export function journeyChapter(save) {
  const tier = apertureTier(save?.perception?.aperture);
  const slain = Object.values(save?.worldBeasts || {}).reduce((n, b) => n + (Number(b?.slain) || 0), 0);
  const dungeons = Object.keys(save?.consequences?.dungeons || {});
  const pentagon = dungeons.some((k) => k.startsWith("pentagon:"));
  const farRealm = dungeons.some((k) => k.startsWith("skyland:")) || (save?.narrative?.journal || []).some((j) => String(j?.recordId || "").startsWith("far-realm:"));
  for (const c of CHAPTERS) if ((c.farRealm && farRealm) || (c.pentagon && pentagon) || (c.tier != null && tier >= c.tier) || (c.slain != null && slain >= c.slain) || c.tier == null) return c.chapter;
  return 1;
}
// Songs a place allows in a chapter, heaviest first.
export function songsFor(context, chapter, selection = MUSIC_SELECTION) {
  const rows = selection.filter(([c, , from, to]) => c === context && chapter >= from && chapter <= to);
  const use = rows.length ? rows : selection.filter(([c]) => c === context);
  return use.slice().sort((a, b) => b[4] - a[4]).map(([, id, , , w]) => ({ id, weight: w }));
}

// The playlist (Tim, 2026-12-30: "the music is getting a little bit repetitive ... we can have songs that are dedicated to the bosses
// and different themes ... But other than that, we should just be rotating through the songs ... a playlist"). Ordinary play (the
// overworld, dungeons, the deep, the sea, halls, the sky) plays every song that is not a dedicated theme, in a shuffled order: no
// song comes twice before all have played, then the list reshuffles, and the new order never opens on the song that just played.
// Dedicated themes still take over exactly as before (a boss's or world beast's theme, the shared boss track, the lemur troupe's
// grooves, the dino duel's hush); when one ends the playlist goes on with its next track, never back to the one it left.
// - story: true brings back the place-and-chapter choice (songsFor, DIRECTOR.dwell rotation) in place of the playlist.
// - townTheme: a town (inTown) keeps its own rotation, the songs MUSIC_SELECTION's town rows hold, shuffled the same way; the town
//   songs written for towns alone (heard nowhere else) stay out of the general playlist. false: towns play the playlist too.
// - bars: a track's length in its own bars (six eight-bar phrases, about 2.3-3.3 minutes at the album's 58-84 bpm). A track that has
//   run its length waits for a calm moment (intensity under `calm`) for at most `patience` s more, then the next comes in on the
//   song's next phrase line (soundtrack.ts quantum "rotate") with the usual crossfade and bridge.
// - storeKey: main.ts keeps the shuffle (each list's order and place) on this device under this localStorage key, so a reload goes
//   on with the next track instead of reshuffling; it is no part of the save.
export const PLAYLIST = { story: false, townTheme: true, bars: 48, calm: .2, patience: 60, storeKey: "corridor-playlist" };
// Is `song` a dedicated theme (a boss's, the shared boss track, an encounter's)?
export const dedicatedSong = (song) => !!(song?.boss || song?.encounter);
// The songs only a town's rows of `selection` name.
export function townOnlySongs(selection = MUSIC_SELECTION) {
  const out = new Set(selection.filter(([c]) => c === "town").map(([, id]) => id));
  for (const [c, id] of selection) if (c !== "town") out.delete(id);
  return [...out];
}
// The general playlist: every song in `songs` that is not dedicated, in catalogue order; with townTheme, not the town-only songs.
export function playlistSongs(songs = SONGS, { townTheme = PLAYLIST.townTheme, selection = MUSIC_SELECTION } = {}) {
  const town = townTheme ? new Set(townOnlySongs(selection)) : new Set();
  return Object.keys(songs).filter((id) => !dedicatedSong(songs[id]) && !town.has(id));
}
// The town rotation: the songs the town rows name (any chapter), in table order.
export function townPlaylistSongs(songs = SONGS, selection = MUSIC_SELECTION) {
  return [...new Set(selection.filter(([c, id]) => c === "town" && songs[id] && !dedicatedSong(songs[id])).map(([, id]) => id))];
}
// A Fisher-Yates shuffle of `ids` by `rand`; when it would open on `last` (and there is another), the opener trades places with a
// random other track, so a reshuffle never repeats the song that just played.
export function shuffleOrder(ids, rand, last = null) {
  const a = ids.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; }
  if (a.length > 1 && a[0] === last) { const j = 1 + Math.floor(rand() * (a.length - 1)); a[0] = a[j]; a[j] = last; }
  return a;
}
// One shuffled list: `order` (a permutation of `ids`), `at` (the place of the track last drawn, -1 before the first) and `last`.
// `saved` ({ order, at, last }, as state() gives) is taken only when its order is still exactly a permutation of `ids`; otherwise
// a fresh shuffle starts, still stepping past a known `last`.
export class Playlist {
  constructor(ids, rand, saved = null) {
    this.ids = ids.slice(); this.rand = rand; this.order = []; this.at = -1; this.last = null;
    if (saved && typeof saved === "object") {
      if (typeof saved.last === "string" && this.ids.includes(saved.last)) this.last = saved.last;
      const o = Array.isArray(saved.order) ? saved.order : null, at = Number(saved.at);
      if (o && o.length === this.ids.length && new Set(o).size === o.length && o.every((id) => this.ids.includes(id)) && Number.isInteger(at) && at >= -1 && at < o.length) {
        this.order = o.slice(); this.at = at; if (at >= 0) this.last = o[at];
      }
    }
  }
  // The next track: the next in the order, or the first of a new shuffle once every track has played.
  next() {
    if (!this.ids.length) return null;
    if (this.at + 1 >= this.order.length) { this.order = shuffleOrder(this.ids, this.rand, this.last); this.at = -1; }
    this.at++; this.last = this.order[this.at];
    return this.last;
  }
  state() { return { order: this.order.slice(), at: this.at, last: this.last }; }
}
// A stored playlist record (main.ts, PLAYLIST.storeKey) read back: { v: 1, general, town } or null. Anything else is dropped.
export function readPlaylistState(text) {
  try { const v = JSON.parse(text || "null"); return v && typeof v === "object" && v.v === 1 ? v : null; } catch { return null; }
}

// One reading of the game for the director. `memo` keeps what it needs between readings (the boss being fought).
export function sampleMusic(game, memo = {}) {
  const p = game?.player || {}, save = game?.save || {}, D = DIRECTOR;
  const SS = SKY_SEA_MUSIC, W = skyWhaleEngaged(game), O = octoEngagement(game), within = (e) => !!e && Math.hypot((e.x || 0) - (p.x || 0), (e.y || 0) - (p.y || 0)) <= SS.duetRange;
  const whale = W.engaged && within(W.whale) ? W.whale : null, octo = O && (game.enemies || []).find((q) => q.id === O.id) || null, octoNear = within(octo);
  let engaged = 0, near = 0, foeHp = 0, boss = null, bossD = Infinity, troupe = 0, troupeId = null, troupeD = Infinity;
  for (const e of game?.enemies || []) {
    if (!e || e.dead || !(e.hp > 0) || e.ambient) continue;
    const d = Math.hypot((e.x || 0) - (p.x || 0), (e.y || 0) - (p.y || 0));
    if (troupeWith(e, d)) { troupe++; if (d < troupeD) { troupeD = d; troupeId = String(e.lemurTroupe || e.id || "troupe"); } }
    // Also the Gate Revenants' hunt (gatePredator) and the Ashen Moth's chrysalis, whose quiet theme waits for the hatching.
    const bossLike = e.boss || e.worldBeast || e.questingBeast || e.gatePredator || e.mothChrysalis || (D.themedBeasts.includes(e.kind) && (e.pachyRoom || e.pachyAmbush) && !e.pachyDisguised);
    const fought = e.aggro || e.pentArenaAwake || (D.seaBosses.includes(e.seaKind) && d < D.seaRange);
    if (bossLike && fought && d < D.bossRange && d < bossD) { boss = e; bossD = d; }
    if (e.aggro && d < D.engagedRange) { engaged++; foeHp += Number(e.hp) || 0; }
    else if (d < D.nearRange) near++;
  }
  // A boss being fought that is now dead (still in the list, or its hp gone) is a fall; one that left the list is not. A broken
  // chrysalis is a hatching, and one Revenant of a hunt is not the hunt: neither is a victory.
  let bossDefeated = false;
  const was = memo.boss;
  // A duellist felled by the other beast (its kill pays nothing: noRewards) is no victory of the Wayfarer's either.
  if (was && was !== boss && (was.dead || !(was.hp > 0)) && (game?.enemies || []).includes(was) && !was.mothChrysalis && !was.gatePredator && !((DUEL.kinds.includes(was.kind) || DUEL.later.includes(was.kind)) && was.noRewards)) bossDefeated = true;
  memo.boss = boss;
  // The dino duel: the pair (kept in memo for battle-sfx.ts), and a fall of one of the last pair: by the Wayfarer, or by a beast.
  const pair = sampleDuel(game), last = memo.duelPair;
  let duelFall = null;
  if (last && !pair) for (const e of [last.spino, last.stego, last.apato, last.a, last.b]) if (e && (e.dead || !(e.hp > 0))) duelFall = e.noRewards ? "beast" : "wayfarer";
  memo.duelPair = pair;
  // The duet: the whale and the octopus both engaged near her, and the boss in the fight one of them.
  const duet = !!(whale && octo && octoNear && boss && (boss === whale || boss === octo));
  // The octopus's medium, held for SS.mediumHold readings before its colour changes.
  const med = O && SS.mediums.includes(O.medium) ? O.medium : "land";
  if (!O) { memo.octoMedium = null; memo.octoNext = null; memo.octoHeld = 0; }
  else if (med === memo.octoMedium) memo.octoHeld = 0;
  else { if (med !== memo.octoNext) { memo.octoNext = med; memo.octoHeld = 0; } memo.octoHeld = (memo.octoHeld || 0) + 1; if (memo.octoMedium == null || memo.octoHeld >= SS.mediumHold) { memo.octoMedium = med; memo.octoHeld = 0; } }
  const octoKey = memo.octoMedium && memo.octoMedium !== "land" ? `greatOctopus:${memo.octoMedium}` : "greatOctopus";
  const cp = save.activeCheckpoint, home = save.hometowns?.home || "0,0";
  return {
    context: musicContext(game), chapter: journeyChapter(save), paused: !!game?.paused,
    engaged, near, foeHp, playerHp: Number(p.hp) || 0, dead: !(Number(p.hp) > 0) || !!game?.fallen,
    boss: boss ? (duet ? { id: SS.duetKey, kind: SS.duetKey } : { id: String(boss.id ?? ""), kind: boss === octo || bossKey(boss) === "greatOctopus" ? octoKey : bossKey(boss), ...(boss.mothChrysalis ? { quiet: true } : {}) }) : null, bossDefeated,
    swell: !!(whale && W.bomb),
    duel: !!pair, duelFall, troupe: troupe >= TROUPE.min ? troupeId : null,
    checkpoint: cp ? `${cp.rx},${cp.ry},${cp.x},${cp.y}` : null,
    region: game?.area === "overworld" ? (game.farRealm?.type ? `far:${game.farRealm.type}` : game.map?.landscape?.biome || null) : null,
    atHome: game?.area === "overworld" && `${game.rx},${game.ry}` === home,
  };
}

export class MusicDirector {
  // story: the older place-and-chapter choice (PLAYLIST.story). playlist: a stored record (readPlaylistState) to go on from.
  // onPlaylist(record): called whenever a list draws a track, with the record to store.
  constructor({ seed = 11, calmOnly = false, songs = SONGS, selection = MUSIC_SELECTION, bossThemes = BOSS_THEMES, story = PLAYLIST.story, townTheme = PLAYLIST.townTheme, playlist = null, onPlaylist = null } = {}) {
    this.rand = seededRandom(seed); this.calmOnly = calmOnly; this.songs = songs; this.selection = selection; this.bossThemes = bossThemes;
    this.story = !!story; this.townTheme = !!townTheme; this.onPlaylist = onPlaylist;
    // The playlist's own shuffles draw on a stream of their own, so the story mode's choices are as they were for a seed.
    const shuffle = seededRandom((seed ^ 0x5f3759df) >>> 0);
    this.general = new Playlist(playlistSongs(songs, { townTheme: this.townTheme, selection }), shuffle, playlist?.general);
    this.town = new Playlist(this.townTheme ? townPlaylistSongs(songs, selection) : [], shuffle, playlist?.town);
    this.list = null;
    this.songId = null; this.previous = null; this.since = 0; this.dwell = this.nextDwell();
    this.intensity = 0; this.lastHot = -Infinity; this.lastHurt = -Infinity; this.lastHit = -Infinity; this.lastTime = null;
    this.last = null; this.bossId = null; this.bossQuiet = false; this.bossSeen = -Infinity; this.cool = {}; this.context = null; this.chapter = null;
    this.duel = "off"; this.duelSince = -Infinity; this.duelSeen = -Infinity;
    this.troupe = "off"; this.troupeSince = -Infinity; this.troupeSeen = -Infinity;
    // The troupe meetings counted so far, by troupe id (at most TROUPE.remember kept), the song of this meeting and of the last one.
    this.troupeMeets = new Map(); this.troupeSong = null; this.lastTroupeSong = null;
  }
  // A new troupe meeting (the lead-in done): count it and pick its song.
  meetTroupe(id) {
    const n = this.troupeMeets.get(id) || 0; this.troupeMeets.delete(id); this.troupeMeets.set(id, n + 1);
    while (this.troupeMeets.size > TROUPE.remember) this.troupeMeets.delete(this.troupeMeets.keys().next().value);
    this.troupeSong = pickTroupeSong(id, n, this.lastTroupeSong, this.songs); this.lastTroupeSong = this.troupeSong;
  }
  nextDwell() { const [a, b] = DIRECTOR.dwell; return a + (b - a) * this.rand(); }
  ready(kind, now) { const c = DIRECTOR.cooldowns[kind] ?? 0; if (this.cool[kind] != null && (c === Infinity || now - this.cool[kind] < c)) return false; this.cool[kind] = now; return true; }
  pick(context, chapter, exclude) {
    const list = songsFor(context, chapter, this.selection).filter((s) => this.songs[s.id]);
    const others = list.filter((s) => s.id !== exclude);
    if (!others.length) return list[0]?.id || exclude;
    const total = others.reduce((n, s) => n + s.weight, 0); let r = this.rand() * total;
    for (const s of others) { r -= s.weight; if (r <= 0) return s.id; }
    return others[0].id;
  }
  choose(id, now, change) { if (id && id !== this.songId) { this.previous = this.songId; this.songId = id; this.since = now; this.dwell = this.nextDwell(); this.change = change; } }
  // The playlist's record, as main.ts stores it.
  playlistState() { return { v: 1, general: this.general.state(), town: this.town.state() }; }
  // Draw the next track of `list` and play it; the same song again (a one-song list) only restarts its clock.
  advanceList(list, now, change) {
    this.list = list; const id = list.next();
    if (id && id === this.songId) this.since = now; else this.choose(id, now, change);
    try { this.onPlaylist?.(this.playlistState()); } catch { /* storing is a nicety */ }
    return id;
  }
  // Is a dedicated theme holding the music (a boss or its linger, the troupe, the dino duel), so the playlist waits?
  holding() { return !!(dedicatedSong(this.songs[this.songId]) || this.duel !== "off" || this.troupe === "on" || this.troupe === "tail"); }
  // Options -> Audio -> Next track: the next track of the list playing now, within a bar (change "skip"). Nothing while a dedicated
  // theme holds the music or in story mode. Returns the new song id, or null.
  skip(now) {
    if (this.story || !this.list || this.holding()) return null;
    return this.advanceList(this.list, now, "skip");
  }
  // The playlist's step for a reading with no dedicated theme: a town's list or the general one; after a theme, a change of list or
  // at the start, the list's next track; once a track has run its length, the next, at a calm moment or after `patience` s.
  playlistStep(snap, now, dueling = false) {
    if (dueling && this.songId) return; // the dino duel's hush: the playlist waits under it
    const P = PLAYLIST, list = this.townTheme && snap.context === "town" && this.town.ids.length ? this.town : this.general;
    if (!list.ids.length) return;
    if (!this.songId || list !== this.list || dedicatedSong(this.songs[this.songId])) { this.advanceList(list, now, "context"); return; }
    const song = this.songs[this.songId], due = this.since + (song?.bpm ? barSeconds(song) * P.bars : 180);
    if (now >= due && (this.intensity < P.calm || now >= due + P.patience)) this.advanceList(list, now, "rotate");
  }
  // snap: from sampleMusic (or a test). now: seconds. Returns { songId, intensity, change, stingers }.
  update(snap, now) {
    const D = DIRECTOR, dt = this.lastTime == null ? 0 : Math.max(0, Math.min(1, now - this.lastTime)), prev = this.last, stingers = [];
    this.lastTime = now;
    // Combat signals: damage taken, damage dealt, foes engaged and near.
    if (prev && !snap.dead && snap.playerHp < prev.playerHp) this.lastHurt = now;
    if (prev && snap.foeHp < prev.foeHp && snap.engaged > 0) this.lastHit = now;
    if (prev && snap.engaged < prev.engaged && prev.engaged > 0) this.lastHit = now;
    const W = D.weights;
    let target = snap.engaged * W.engaged + snap.near * W.near + (now - this.lastHurt < D.hurtHold ? W.hurt : 0) + (now - this.lastHit < D.hitHold ? W.hit : 0);
    if (snap.swell && !snap.duel) target = Math.max(target, SKY_SEA_MUSIC.swell); // the Hushfall's swell
    if (snap.dead) target = 0;
    target = Math.min(1, target);
    if (target >= this.intensity) { this.intensity = Math.min(target, this.intensity + D.rise * dt); this.lastHot = now; }
    else if (now - this.lastHot > D.hold || snap.dead) this.intensity = Math.max(target, this.intensity - D.decay * dt);
    if (this.calmOnly) this.intensity = 0;
    // The dino duel (DUEL): off -> lead (the music fading) -> on -> tail (`linger` s after the pair parts) -> off; a kill by the
    // Wayfarer ends it at once, with the victory beat.
    const raw = !!snap.duel; let duelEnded = false;
    if (raw) this.duelSeen = now;
    if (this.duel === "off") { if (raw) { this.duel = "lead"; this.duelSince = now; } }
    else if (snap.duelFall === "wayfarer" || (!raw && now - this.duelSeen >= DUEL.linger)) { this.duel = "off"; duelEnded = true; }
    else if (!raw) this.duel = "tail";
    else if (this.duel === "tail" || now - this.duelSince >= DUEL.leadIn) this.duel = "on";
    const dueling = this.duel !== "off";
    if (duelEnded && snap.duelFall === "wayfarer" && !snap.bossDefeated) stingers.push("victory");
    // Bosses (never while the dinosaurs duel: their theme waits until it is over).
    if (snap.boss && !dueling) {
      // A quiet boss (the chrysalis) wakes no beast beat; what hatches from it does.
      const quiet = !!snap.boss.quiet;
      if (!quiet && this.bossId !== snap.boss.id && (this.bossQuiet || now - this.bossSeen > D.bossLinger) && this.ready("beast", now)) stingers.push("beast");
      this.bossId = snap.boss.id; this.bossQuiet = quiet; this.bossSeen = now;
      this.choose(bossSongFor(snap.boss.kind, this.bossThemes, this.songs), now, "boss");
    }
    // The Hushfall: its story beat once on the tell (not over the dino duel's hush).
    if (snap.swell && !prev?.swell && !dueling && this.ready("hushfall", now)) stingers.push("hushfall");
    if (snap.bossDefeated) { stingers.push("victory"); this.bossSeen = -Infinity; }
    const bossOn = !dueling && (snap.boss || now - this.bossSeen < D.bossLinger);
    // The lemur troupe (TROUPE): off -> lead (`leadIn` s) -> on -> tail (`linger` s after it leaves her) -> off. The duel's hush and a
    // boss come first; the troupe's state still runs underneath, so its theme picks up after a boss if the troupe is still about.
    const rawTroupe = !!snap.troupe && !dueling && TROUPE.songs.some((x) => this.songs[x]);
    if (rawTroupe) this.troupeSeen = now;
    if (this.troupe === "off") { if (rawTroupe) { this.troupe = "lead"; this.troupeSince = now; } }
    else if (this.troupe === "lead") { if (!rawTroupe) this.troupe = "off"; else if (now - this.troupeSince >= TROUPE.leadIn) { this.troupe = "on"; this.meetTroupe(typeof snap.troupe === "string" ? snap.troupe : "troupe"); } }
    else if (rawTroupe) this.troupe = "on";
    else if (now - this.troupeSeen >= TROUPE.linger) this.troupe = "off";
    else this.troupe = "tail";
    const troupeOn = !bossOn && !dueling && (this.troupe === "on" || this.troupe === "tail");
    if (troupeOn && this.troupeSong) this.choose(this.troupeSong, now, "troupe");
    // The playlist (PLAYLIST), or with `story` the places and chapters.
    if (!bossOn && !troupeOn && !this.story) { this.bossId = null; this.bossQuiet = false; this.playlistStep(snap, now, dueling); }
    else if (!bossOn && !troupeOn) {
      this.bossId = null; this.bossQuiet = false;
      const wasBoss = this.songs[this.songId]?.boss || this.songs[this.songId]?.encounter, moved = snap.context !== this.context, turned = snap.chapter !== this.chapter;
      const list = songsFor(snap.context, snap.chapter, this.selection).map((s) => s.id);
      if (!this.songId || wasBoss || moved) {
        // After a boss, the song from before it picks up again if the place still suits it.
        if (wasBoss || !list.includes(this.songId)) this.choose(wasBoss && list.includes(this.previous) ? this.previous : list.find((id) => id !== this.songId) || list[0], now, "context");
      } else if (turned && this.chapter != null && list[0] !== this.songId) this.choose(list[0], now, "chapter");
      else if (now - this.since > this.dwell && this.intensity < .2) this.choose(this.pick(snap.context, snap.chapter, this.songId), now, "rotate");
    }
    // Story beats.
    if (prev) {
      if (snap.dead && !prev.dead) stingers.push("death");
      if (dueling) { /* no story beat but death over the duel */ }
      else if (snap.checkpoint && prev.checkpoint !== snap.checkpoint && !snap.dead && this.ready("rest", now)) stingers.push("rest");
      if (dueling) { /* nor a departure or a region */ }
      else if (prev.atHome && !snap.atHome && snap.chapter === 1 && this.ready("departure", now)) stingers.push("departure");
      else if (snap.region && prev.region && snap.region !== prev.region && !bossOn && !troupeOn && this.intensity < .3 && this.ready("region", now)) stingers.push("region");
    }
    this.context = snap.context; this.chapter = snap.chapter; this.last = snap;
    // `hush`: the score's level (soundtrack.ts setHush), 0 while the dinosaurs duel.
    return { songId: this.songId, intensity: this.intensity, change: this.change || "context", stingers, duel: this.duel, troupe: this.troupe, troupeSong: this.troupe === "off" ? null : this.troupeSong, hush: dueling ? 0 : 1 };
  }
}
// The HUD's now-playing label (Tim, 2026-11-27: "scroll the title of the track in the heads-up display when a new song comes
// up"). The engine's own events say when a song is actually heard: "start" (the first song, and again after a mute) and "switch"
// (a new song on a bar line). A song only counts as new when it differs from the last one counted, so a song looping, resuming
// after a mute or picking up again after nothing else played never shows twice. It is passed over (not shown later) while the
// music is muted or at volume 0, while the dinosaurs duel (the score is hushed), or with Options -> Audio -> Show track titles
// off; while the game is paused it waits and shows once play resumes. main.ts draws it: `seconds` on screen, the title sliding
// in from the right at `speed` px/s, holding, then sliding out; `fade` s in and out. With Reduce motion it never moves.
export const NOW_PLAYING = { seconds: 8, minSeconds: 5, fade: .6, speed: 42 };
// memo: { shown, pending } kept by the caller. state: { muted, level (the music's level, 0 is silent), enabled, duel (DIRECTOR
// duel state), paused }. event: a soundtrack.ts event, or null to check a waiting title. Returns { id, title } to show, or null.
export function nowPlayingCue(memo, state = {}, event = null, songs = SONGS) {
  const id = event?.type === "start" ? event.songId : event?.type === "switch" ? event.to : null;
  if (id && songs[id] && id !== memo.shown) { memo.shown = id; memo.pending = id; }
  if (!memo.pending) return null;
  if (state.muted || !(Number(state.level) > 0) || state.enabled === false || (state.duel && state.duel !== "off")) { memo.pending = null; return null; }
  if (state.paused) return null;
  const song = songs[memo.pending]; memo.pending = null;
  return song ? { id: song.id, title: song.name } : null;
}
// How long the label stays up for a title `width` px wide in a window `room` px wide: long enough to slide the whole title past.
export function nowPlayingSeconds(width, room, reduceMotion = false, N = NOW_PLAYING) {
  if (reduceMotion) return N.seconds;
  return Math.max(N.minSeconds, Math.min(14, (Math.max(0, room) + Math.max(0, width)) / N.speed + 2.5));
}
export { MUSIC_CONTEXTS };
