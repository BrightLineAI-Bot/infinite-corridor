// Capture scenes (Tim, 2026-12-30/31): a few seconds of pixel cinema the first time the Wayfarer catches a creature, forges a mount,
// raises the Beast Hotel Triceratops to a new form, or (for the beasts that can never be penned) first fells it. The paintings and
// sequences are capture-scene-art.ts; the player is capture-scene-run.ts (main.ts hands it the frame); this module is the rules.
//
// WHEN: each row of CAPTURE_SCENES names its moment as a fact the save already keeps, so nothing in the catch, forge, rescue or kill
// code has to change and a scene can never be missed by a path that skips a hook:
//   catch  save.mounts.caught[beast] > 0 (beast-mounts.ts stableMount counts every catch; game.ts catchBeast), or such a mount in the
//          stable (a journey from before the count was kept);
//   forge  a forged mount of that kind in the stable (forge-mounts.ts grantForgeMount / ensureForgedMounts);
//   hatch  the Beast Hotel hatchling: `stage` "baby" once he is freed (quest-run.ts freeHatchling), "young" and "big" once his
//          experience unlocks the form (hatchling.ts formUnlocked; game.ts hatchlingFeed);
//   fell   the beast fallen CAPTURE_SCENE.fellCount times (save.codex.kills, the Questing Beast's and the world beasts' own slain
//          counts): the beasts Tim described scenes for that cannot be caught (beast-mounts.ts MOUNT_NEVER) or are not mounts yet.
//          Tim, 2026-12-31: "a backwards reveal": you fight it a few times first, then the scene tells you more of it. A catchable
//          beast's scene plays on its capture only, never on a felling. One field to change when one becomes catchable.
// sweepCaptureScenes (asked by the player twice a second, never per frame) queues every row whose moment has come and that has not
// played; the player starts the first queued one when play is calm, pauses the game under it, and finishCaptureScene marks it seen
// when it ends or is skipped. A scene interrupted (a reload, the app sent to the background) stays queued and plays again whole.
//
// SAVE (additive at schema 14; ensureCaptureScenes from types.ts freshSave and migrateSave): save.captureScenes = { v, seen: [id],
// queue: [id] }. `seen` keeps ids it does not know (a newer build's), `queue` only known unseen ones, at most CAPTURE_SCENE.queueMax.
// `v` is the table version the record has been reconciled with: a journey met by a table row added later (`since` > v), whose moment
// is already behind it (a creature caught before the scene existed), has that row marked seen, never played, so an old journey
// loading a new build is never shown a backlog of scenes. A journey from before the record existed is reconciled the same way.
// Pure data and rules; no DOM.
import { HATCHLING } from "./hatchling.js?v=r1575-9a6e37b212ca";

const f = Object.freeze;

export const CAPTURE_SCENE = f({
  version: 5, // CAPTURE_SCENES rows carry `since` <= version (2: phase 2, every remaining world beast; 3: the Kitefather; 4: the Corridor hunters; 5: the Deep bosses and Margin Wardens)
  queueMax: 4, // a burst of moments queues at most this many (the rest are marked when they would have played: never a backlog)
  delay: 1.4, // s of calm play after the moment before the scene starts (the catch message and its notice show first)
  sweepEvery: .5, // s between sweeps while playing
  fellCount: 5, // a `fell` row's scene plays on this felling of its beast (Tim, 2026-12-31: the fifth)
});

// id -> { title (the caption on the last shot), line (what the scene shows, for the screen reader), trigger: { kind, beast, stage? },
// since }. Ids are the scene's own, stable forever.
const row = (title, kind, beast, line, extra = {}, since = 1) => f({ title, line, trigger: f({ kind, beast, ...extra }), since });
const row2 = (title, kind, beast, line) => row(title, kind, beast, line, {}, 2);
const row3 = (title, kind, beast, line) => row(title, kind, beast, line, {}, 3);
const row4 = (title, beast, line) => row(title, "fell", beast, line, {}, 4);
const row5 = (title, beast, line) => row(title, "fell", beast, line, {}, 5);
export const CAPTURE_SCENES = f({
  doomChaser: row("The Doom Chaser", "catch", "doomChaser", "The mouth of a great cave far off, rubble strewn before it. The ground shakes; at the back of the dark, violet dragon eyes open."),
  crimsonTyrant: row("The Crimson Tyrant", "catch", "crimsonTyrant", "From the air: a red dragon curled round the rim of an erupting volcano, lifting its wings in the glare of the lava."),
  stalker: row("The Stalker", "catch", "stalker", "Through the trees, the Wayfarer walks on with her lantern. Whatever watches creeps closer; she stops and looks back. It holds still."),
  morphingBlob: row("The Morphing Blob", "catch", "morphingBlob", "A green pool bubbling in a cave. Eyes ooze up out of it on stalks, swell, and turn to look at you."),
  hodback: row("The Hodback", "forge", "hodback", "The Hodback hops high over a field lobbing mortar shells onto a pack of foes, lands, lays a course of stone and ducks behind it as their shots crack on the wall."),
  lynxEngine: row("The Lynx Engine", "forge", "lynxEngine", "In a foundry lit by its furnace, robot arms fit legs, head and tail to the Lynx Engine in showers of sparks; its visor lights violet."),
  littleKeel: row("The Little Keel", "forge", "littleKeel", "Night over a hill: small figures on jetpacks loop round the Little Keel, trailing sparks, as fireworks open over it."),
  tricBaby: row("Your Triceratops", "hatch", "triceratops", "A Triceratops hatchling trots through a dawn meadow, sniffs a flower, sneezes, and settles in the grass.", { stage: "baby" }),
  tricYoung: row("Your Triceratops Grows", "hatch", "triceratops", "The young Triceratops charges through a river's shallows and shoves a fallen log over in a burst of spray.", { stage: "young" }),
  tricBig: row("Your Triceratops, Grown", "hatch", "triceratops", "At sunset the grown Triceratops climbs a hill, stops at the top against the sun, and bellows.", { stage: "big" }),
  lightningGiant: row("The Lightning Giant", "fell", "lightningGiant", "A storm at night: something huge whips past in the dark. The view looks left, right, then ahead; lightning strikes the raised mace of the Lightning Giant."),
  questingBeast: row("The Questing Beast", "fell", "questingBeast", "Under a red sky, through a ring of red cloud, the Questing Beast comes slowly down toward you, wings spread."),
  gnashmane: row("Gnashmane", "fell", "gnashmane", "Trees shake and shake; a long bone-white snout under a red mane breaks through them and bites, and bites, and the last bite swallows the view."),
  lumenLynx: row("Lumenlynx", "fell", "lumenLynx", "Violet meteors fall over a starry ridge; one lands behind it in a violet glow, and Lumenlynx rises over the ridge, white and glowing."),
  skyWhale: row("Thunderbelly", "fell", "skyWhale", "On a bright afternoon the sky whale sails slowly through the clouds."),
  greatOctopus: row("The Aeromantle", "fell", "greatOctopus", "On a windy prairie the great octopus gathers its arms, fills its mantle, lifts off and floats away on the wind."),
  // Phase 2 (Tim, 2026-12-31: "the remaining world beasts"): the rest of the catchable mounts, on their capture, and every other world
  // beast, the Void Walker included, on its fifth felling.
  tremorWorm: row2("The Tremor Worm", "catch", "tremorWorm", "A desert at sundown: a furrow runs at you through the sand, and the worm bursts up black against the sun, maw open, arcs over and dives."),
  mountainTurtle: row2("The Mountain Turtle", "catch", "mountainTurtle", "In dawn fog a snowy hill crowned with ice shards rises on its legs, puts out its head and walks slowly away."),
  astralWorm: row2("The Astral Worm", "catch", "astralWorm", "A worm of ink, edged in starlight, coils through the stars; it takes a falling star and glows pale along its length."),
  briarStag: row2("The Briar Stag", "catch", "briarStag", "An old glade at dusk: birds settle in the stag's bramble antlers, blossoms open on the thorns, green fire wakes in its eyes and it walks into the trees."),
  ashenMoth: row2("The Ashen Moth", "catch", "ashenMoth", "On an ash field under the moon a chrysalis splits; the moth unfolds its ember-veined wings and rises toward the moon."),
  // `rare` (pacing, SCENE_PACE): the wild Triceratops is one of the dinosaurs that roam "incredibly rare" (world-beasts.ts), so its
  // catch plays at its own moment whatever the pace.
  triceratops: f({ ...row2("The Triceratops", "catch", "triceratops", "Trail-camera footage in a fern valley: a herd walks past, one comes up to the lens, snorts against it, and wanders off."), rare: true }),
  kaiju: row2("The Joka", "fell", "kaiju", "A storm coast at night: the sea heaves and the Joka rises out of it, water streaming off it, its bone tines catching the moon, and roars."),
  wildStego: row2("The Wild Stegosaurus", "fell", "wildStego", "In a misty river at blue dawn the stegosaurus wades across, its plates against the pale water, and climbs out up the far bank."),
  spinoRex: row2("The Spinosaurus", "fell", "spinoRex", "A storm-dark river: a sail cuts toward a shoal, and the Spinosaurus lunges up with a fish in its jaws."),
  earthApato: row2("The Earth Apatosaurus", "fell", "earthApato", "At dawn ripples ring a puddle with each far footfall, and a long neck rises over the trees against the rising sun."),
  pachy: row2("The Pachydomus", "fell", "pachy", "Two of them on a sunset ridge charge; their domes meet with a crack, and one stands alone."),
  ankylo: row2("The Ancient Ankylosaurus", "fell", "ankylo", "A boulder in a gorge stirs and uncurls into the armoured beast, which swings its club through a rock."),
  machineQueen: row2("The Machine Queen", "fell", "machineQueen", "In a hall of machines her thralls creep in and bow, and her porcelain crest unfolds over the eyeless face."),
  kingCobra: row2("The King Cobra", "fell", "kingCobra", "Out of the tall grass at sundown a broad hood rises, sways, and strikes at you."),
  sunTitan: row2("The Sun Titan", "fell", "sunTitan", "A dawn comes up behind the dunes, but the light is a head: a golden lion whose head is a burning sun walks over the crest."),
  mimicEye: row2("The Mimic Eye", "fell", "mimicEye", "An empty branch shimmers into a great chameleon, its turret eyes swivelling on their own until both fix on you."),
  unfolder: row2("The Unfolder", "fell", "unfolder", "Over the Lumen Wilds a cube of pale stone with gold seams turns, falls open into a cross of light on the ground, and folds shut."),
  belfry: row2("The Wandering Belfry", "fell", "belfry", "In an old castle's fog a bell-tower rises on legs of stacked masonry and walks away, its bell swinging."),
  gnomon: row2("The Gnomon", "fell", "gnomon", "A colossal leaning blade of black stone stands in a ring of hour stones; a small sun circles it and its shadow sweeps round like a clock's hand."),
  lodestarKeel: row2("The Lodestar Keel", "fell", "lodestarKeel", "At dusk an island turned upside down walks across a valley on six spindly legs, its citadel lit, flyers looping round it."),
  errata: row2("The Errata", "fell", "errata", "In a dark library torn pages whirl together around one gilt-edged page, the true one, then break into a storm."),
  stormwheel: row2("The Stormwheel", "fell", "stormwheel", "Over the peaks a ring of black cloud turns; in its calm eye a heart of blue ice floats with hailstones circling it."),
  sidelong: row2("The Sidelong", "fell", "sidelong", "Through her own eyes in a dusk marsh: a long grey arm at the edge of sight; she looks, nothing; she looks back, and it is standing there."),
  nanobotKnight: row2("The Nanobot Knight", "fell", "nanobotKnight", "On a ruined battlefield a silver-black swarm gathers into a knight, plate by plate, until its red eyes light."),
  psychicCrystal: row2("The Psychic Crystal", "fell", "psychicCrystal", "In a dark cave a pale crystal thrums; rings roll out and the world splits into ghost crystals that slide back into one."),
  rendhorn: row2("The Rendhorn", "fell", "rendhorn", "A lava field under a forge-red sky: out of the smoke a horned brute on goat's legs walks toward you, a black blade taller than itself dragging behind it; it raises the blade and cuts the air, and a rent of red light opens beside it."),
  // The Elderthorn (2027-01-01; capture-scene-elderthorn.ts): no mount, so on its fifth felling (as the Rendhorn's, a phase 2 row: no
  // journey can have felled a beast that did not exist, so no table version is needed).
  elderthorn: row2("The Elderthorn", "fell", "elderthorn", "An ancient forest at dusk, god-rays slanting through the mist between the trunks: among the trees a great tree straightens up out of the undergrowth, its crown lifting into the light, and the split in its chest wakes with sap-light; close, under its brow, two hollow eye-knots glow."),
  voidWalker: row2("The Void Walker", "fell", "voidWalker", "In a dim chamber a body lies in a glass-topped pod, its head shut in a metal cap that cables and vapour rise from; the console's lights blink softly."),
  // Pass 3 (Tim, 2026-12-31: "the lighthouse spider... like an angler"): the Kitefather, a mid-boss that is no mount (beast-mounts.ts
  // mountIdFor never names it), so on its fifth felling (the Bestiary's count, save.codex.kills.kitefather).
  kitefather: row3("The Kitefather", "fell", "kitefather", "Moonlight over a bay with one narrow way in: a carrier steams toward the lighthouse. On deck the ship shudders and stops; at the bow a web as wide as the channel has come down over it. Silk cables run up on either side, and up them, over the tower's lamp, a spider's eight red eyes and fangs."),
  // Batch 1 of the named foes (Tim, 2026-12-31: "Gate Revenant level and above... get their own cutscene"): the Corridor's hunters,
  // none of them a mount, each on its fifth felling. The Gate Revenant, the Hollow Marshal, the Rift Colossus and the Gloomvast by
  // the Bestiary's count (save.codex.kills); a Fracture Warden by the areas it has sealed (save.fractureSeals, any body); the Mire
  // Heart by its own tally (save.captureScenes.tally.mireHeart: its kills are the Morphing Blob's in the Bestiary).
  gateRevenant: row4("The Gate Revenant", "gateRevenant", "A dungeon chamber, the gate the Wayfarer came in by dark behind her. The torches gutter and lean toward it; a hooded wraith drifts through the gate, half there, without hurry, and looms over her: its cape flings back into wings and its chest splits into one fanged maw, lava in its throat."),
  hollowMarshal: row4("The Hollow Marshal", "hollowMarshal", "Moonrise over a fog chasm: a causeway runs out over it and ends in the air. At its broken end a squat armoured sentry keeps its post by a brazier, turns its visor to you and levels its halberd."),
  riftColossus: row4("The Rift Colossus", "riftColossus", "A hall too small for what stands in it, dust sifting from the vault against a tall cold window. High up a copper eye opens; the great arm rises, comes down, and the floor is level."),
  fractureWarden: row4("The Fracture Warden", "fractureWarden", "A shattered plain at dusk, shards lifting off the broken ground. The air tears open in a seam of white light, and a thunderhorn grown huge steps through and lowers its great curled horns, its thunder mark blazing gold."),
  mireHeart: row4("The Mire Heart", "mireHeart", "A crypt sunk in a green mire, its arches standing in the water, seep pools glowing. Small seeplings crawl out of the pools toward the middle; the mire heaves up there into one vast ooze, and eyes swell up out of it on stalks and turn to you."),
  gloomvast: row4("The Gloomvast", "gloomvast", "The room below the last room, one lamp burning on a plinth. The lamp goes out; cold blue lights come up in the dark, one by one; and the Gloomvast is there, larger than the room, its veils ribbed with light and its grin lit from the throat."),
  // Batch 2 of the named foes (Tim, 2026-12-31): the Deep bosses and the Margin Wardens, none of them a mount, each on its fifth
  // felling by the Bestiary's count (save.codex.kills): every felling of them, a Deep's last boss, an elite's own fight or a
  // Margin warden (marginalia.ts: the elite's own kind), passes Game.defeatEnemy's noteCodexKill, so no tally of their own.
  gravitantBell: row5("The Gravitant Bell", "gravitantBell", "The lowest camp of a Deep, far under a shaft of cold light. A great bronze bell hangs in the dark with nothing holding it. It rings, and there is no sound: the loose stones lift off the floor and drift up into its mouth, the air bends round it in rings, and its brass rim glows."),
  knifeChoir: row5("The Choir of Knives", "knifeChoir", "A forbidden reading room under a violet vault. A segmented column stands where the lectern was, and six knives circle it like singers round a cantor, ringing in a key no instrument uses; then they turn as one and fan out toward you."),
  voidSentinel: row5("The Void Sentinel", "voidSentinel", "A long hall of lamps at night. A dark shell drifts down it on curling tentacles, and each lamp it passes burns lower. It stops; its one great eye opens under the heavy lid, and looks past you, at something behind the room."),
  vesperwing: row5("The Vesperwing", "vesperwing", "An ash plain at the end of the day, standing stones throwing long shadows toward you. The light goes grey; a winged hunter rises against the last of the sun on ruined rust-red wings, an ember burning in its chest, and where its shadow passes, the stones' shadows are gone."),
  mireApostle: row5("The Mire Apostle", "mireApostle", "A fen at dusk, dead reeds standing in still water and fog on it. The water bulges, and a mossy mound rises out of it with a drowned chapel on its back, a lime light in its window; it moves on, and the reeds behind it grow back green."),
});
export const CAPTURE_SCENE_IDS = f(Object.keys(CAPTURE_SCENES));
// The hatchling's experience for each stage: his forms' own thresholds (hatchling.ts HATCHLING.growth).
export const HATCH_STAGE_XP = f({ baby: 0, young: HATCHLING.growth.young, big: HATCHLING.growth.big });

const whole = (v) => Math.max(0, Math.floor(Number(v) || 0));
const isObj = (v) => !!v && typeof v === "object" && !Array.isArray(v);
const inStable = (save, beast, pick = () => true) => Array.isArray(save?.mounts?.stable) && save.mounts.stable.some((m) => m && m.beast === beast && pick(m));
// How many times a beast has fallen, from every count the save keeps (the Bestiary's, the Questing Beast's, the world beasts').
// Two batch-1 rows count whole things, not Bestiary kills: a Fracture Warden by the areas its fellings sealed (fractured.ts
// save.fractureSeals, any body), the Mire Heart by its own tally (save.captureScenes.tally.mireHeart, counted by game.ts as it
// falls; the Bestiary files its kills under the Morphing Blob).
export const CAPTURE_TALLIES = f({ mireHeart: "mireHeart" });
export function capturedFelled(save, beast) {
  if (beast === "fractureWarden") { const S = save?.fractureSeals; return isObj(S) ? Object.values(S).filter((r) => r && r.sealed === true).length : 0; }
  if (CAPTURE_TALLIES[beast]) return whole(save?.captureScenes?.tally?.[CAPTURE_TALLIES[beast]]);
  const own = whole(save?.codex?.kills?.[beast]), qb = beast === "questingBeast" ? whole(save?.questingBeast?.slain) : 0, wb = whole(save?.worldBeasts?.[beast]?.slain);
  return Math.max(own, qb, wb);
}
// Has this row's moment come in this save?
export function captureMomentCome(save, id) {
  const R = CAPTURE_SCENES[id]; if (!R || !save) return false; const T = R.trigger;
  if (T.kind === "catch") return whole(save.mounts?.caught?.[T.beast]) > 0 || inStable(save, T.beast, (m) => !m.hatchling && !m.forged);
  if (T.kind === "forge") return inStable(save, T.beast);
  if (T.kind === "hatch") { const h = save.mounts?.hatchling; return !!h && h.owned === true && whole(h.xp) >= HATCH_STAGE_XP[T.stage]; }
  if (T.kind === "fell") return capturedFelled(save, T.beast) >= CAPTURE_SCENE.fellCount;
  return false;
}

// Normalise save.captureScenes in place (unknown fields kept). A record missing or older than the table marks seen every row whose
// moment is already behind the journey (see SAVE above). Returns the record.
export function ensureCaptureScenes(save) {
  if (!save || typeof save !== "object") return null;
  const had = isObj(save.captureScenes), r = had ? save.captureScenes : (save.captureScenes = {});
  const v = had ? whole(r.v) : 0;
  r.seen = (Array.isArray(r.seen) ? r.seen : []).filter((k, i, a) => typeof k === "string" && k.length <= 64 && a.indexOf(k) === i);
  if (r.tally !== undefined) { const T = isObj(r.tally) ? r.tally : {}; r.tally = { ...T }; for (const k of Object.values(CAPTURE_TALLIES)) if (r.tally[k] !== undefined) r.tally[k] = whole(r.tally[k]); }
  if (r.pace !== undefined) r.pace = normPace(r.pace);
  r.queue = (Array.isArray(r.queue) ? r.queue : []).filter((k, i, a) => typeof k === "string" && CAPTURE_SCENES[k] && !r.seen.includes(k) && a.indexOf(k) === i).slice(0, CAPTURE_SCENE.queueMax);
  if (v < CAPTURE_SCENE.version) for (const id of CAPTURE_SCENE_IDS) if (CAPTURE_SCENES[id].since > v && !r.seen.includes(id) && !r.queue.includes(id) && captureMomentCome(save, id)) r.seen.push(id);
  r.v = CAPTURE_SCENE.version;
  return r;
}
// A felling counted by its own tally (CAPTURE_TALLIES): game.ts calls this as the Mire Heart falls. Additive (written only once
// there is a felling to keep). Returns the new count.
export function tallyCaptureFelling(save, key) {
  if (!Object.values(CAPTURE_TALLIES).includes(key)) return 0;
  const r = isObj(save?.captureScenes) ? save.captureScenes : ensureCaptureScenes(save); if (!r) return 0;
  const T = isObj(r.tally) ? r.tally : (r.tally = {}); T[key] = whole(T[key]) + 1; return T[key];
}
// Queue every row whose moment has come and that has neither played nor waits. Returns how many were queued. A row past a full
// queue is marked seen (a burst never stacks up).
export function sweepCaptureScenes(save) {
  const r = isObj(save?.captureScenes) ? save.captureScenes : ensureCaptureScenes(save); if (!r) return 0;
  let n = 0;
  for (let i = 0; i < CAPTURE_SCENE_IDS.length; i++) {
    const id = CAPTURE_SCENE_IDS[i]; if (r.seen.includes(id) || r.queue.includes(id) || !captureMomentCome(save, id)) continue;
    if (r.queue.length < CAPTURE_SCENE.queueMax) { r.queue.push(id); n++; } else r.seen.push(id);
  }
  return n;
}
// A felling's scene (Tim, 2026-12-31, "option two"; no banner of its own since batch 1's notes, "not all of them are arch fiends":
// the kill keeps the game's own kill banner): the scene loads behind the calm wait and plays, and the viewport opens again after it
// (capture-scene-run.ts; combat-visuals.ts viewportReopenStage). Catch, forge and hatch scenes keep their own flow: no re-opening.
export const captureFelling = (id) => CAPTURE_SCENES[id]?.trigger.kind === "fell";
export const nextCaptureScene = (save) => (isObj(save?.captureScenes) && Array.isArray(save.captureScenes.queue) && save.captureScenes.queue[0]) || null;
// Pacing (Tim, batch 1 notes: "I don't want to see them all the time... they're good scenes, but I don't want them to break the game"),
// for every scene (catch, fell, forge, hatch): at most `perDungeon` scenes in one dungeon visit (keyed on the dungeon's identity,
// a visit ending when the Wayfarer is anywhere else); in the open world at least `sectionGap` section crossings since the last
// scene played. A scene due but held back stays queued and is marked held: it plays at the next eligible calm moment (no hostile
// within `calmRadius` tiles; the runner's own calm wait) and only in the open world, never mid-fight or inside a later dungeon,
// with a MEMORY RECALLED banner (white, the game's normal banner) held `recallHold` s while it builds. A row that is `rare: true`
// or a one-time felling (`trigger.fellCount: 1`) bypasses pacing; the Bestiary's replay is never paced. A scene at its own moment
// (not held) plays foes near or not (Tim, 2027-01-01): `calmRadius` is asked only of a held-back one (capture-scene-run.ts).
// SAVE (additive, inside save.captureScenes; normalised by ensureCaptureScenes when present, made when first needed): pace = {
// sections (open-world section crossings counted by the runner, monotonic), lastSection (that count when a scene last played, or
// null), lastDungeon (the dungeon whose visit has played a scene, or null), inDungeon (how many in it), at (the place last seen),
// held: [ids] }.
export const SCENE_PACE = f({ perDungeon: 1, sectionGap: 8, calmRadius: 8, recallHold: 1.5 });
export const CAPTURE_RECALL = f({ title: "MEMORY RECALLED", kind: "recall" });
export const capturePaceExempt = (id) => { const R = CAPTURE_SCENES[id]; return !!R && (R.rare === true || R.trigger.fellCount === 1); };
const placeKey = (place) => (place?.dungeon ? `d:${place.dungeon}` : place?.section ? `s:${place.section}` : null);
function normPace(p) {
  const P = isObj(p) ? p : {}, str = (v) => (typeof v === "string" && v.length <= 160 ? v : null);
  return { ...P, sections: whole(P.sections), lastSection: P.lastSection === null || P.lastSection === undefined ? null : whole(P.lastSection), lastDungeon: str(P.lastDungeon), inDungeon: whole(P.inDungeon), at: str(P.at),
    held: (Array.isArray(P.held) ? P.held : []).filter((k, i, a) => typeof k === "string" && CAPTURE_SCENES[k] && a.indexOf(k) === i) };
}
export function capturePace(save) { const r = isObj(save?.captureScenes) ? save.captureScenes : ensureCaptureScenes(save); if (!r) return null; if (!isObj(r.pace) || r.pace.held === undefined) r.pace = normPace(r.pace); return r.pace; }
// Where the Wayfarer is now ({ dungeon: id } or { section: "rx,ry" }): a new open-world section counts a crossing; leaving a dungeon
// ends its visit. True when the record changed.
export function capturePlaceSeen(save, place) {
  const P = capturePace(save), k = placeKey(place); if (!P || !k || P.at === k) return false;
  if (place.section && P.at !== null) P.sections++;
  if (!place.dungeon || P.lastDungeon !== place.dungeon) { P.lastDungeon = null; P.inDungeon = 0; }
  P.at = k; return true;
}
// May this queued scene play here now (pacing only; calm is the runner's)?
export function capturePaceAllows(save, id, place) {
  if (capturePaceExempt(id)) return true;
  const P = capturePace(save); if (!P || !placeKey(place)) return true;
  if (place.dungeon) return !P.held.includes(id) && !(P.lastDungeon === place.dungeon && P.inDungeon >= SCENE_PACE.perDungeon);
  return P.lastSection === null || P.sections - P.lastSection >= SCENE_PACE.sectionGap;
}
// The queued scene to play here (the first the pace allows; one it holds back is marked held), or null.
export function nextPacedScene(save, place) {
  const q = save?.captureScenes?.queue; if (!Array.isArray(q) || !q.length) return null;
  const P = capturePace(save); let pick = null;
  for (const id of q) { if (capturePaceAllows(save, id, place)) { pick ||= id; if (pick !== id) continue; } else if (!capturePaceExempt(id) && !P.held.includes(id)) P.held.push(id); }
  return pick;
}
export const captureRecalled = (save, id) => !!save?.captureScenes?.pace?.held?.includes?.(id);
// A scene has played to its end (or was skipped) here: the pace starts again from it (a rare one leaves the pace alone).
export function capturePacePlayed(save, id, place) {
  const P = capturePace(save); if (!P) return; P.held = P.held.filter((k) => k !== id); if (capturePaceExempt(id)) return;
  P.lastSection = P.sections;
  if (place?.dungeon) { if (P.lastDungeon === place.dungeon) P.inDungeon++; else { P.lastDungeon = place.dungeon; P.inDungeon = 1; } }
}
// The scenes of a beast (its Bestiary id), and the scenes a journey has seen, in the table's order (the Bestiary's replay; presentation only).
export const captureScenesOf = (beast) => CAPTURE_SCENE_IDS.filter((id) => CAPTURE_SCENES[id].trigger.beast === beast);
export const seenCaptureScenes = (save) => CAPTURE_SCENE_IDS.filter((id) => captureSceneSeen(save, id));
export const captureSceneSeen = (save, id) => !!save?.captureScenes?.seen?.includes?.(id);
// The scene played (to its end, or skipped): seen for good, out of the queue. True when it was not seen before.
export function finishCaptureScene(save, id) {
  const r = ensureCaptureScenes(save); if (!r || !CAPTURE_SCENES[id]) return false;
  r.queue = r.queue.filter((k) => k !== id);
  if (r.seen.includes(id)) return false;
  r.seen.push(id); return true;
}
