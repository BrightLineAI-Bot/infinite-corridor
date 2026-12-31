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
import { HATCHLING } from "./hatchling.ts";

const f = Object.freeze;

export const CAPTURE_SCENE = f({
  version: 1, // CAPTURE_SCENES rows carry `since` <= version
  queueMax: 4, // a burst of moments queues at most this many (the rest are marked when they would have played: never a backlog)
  delay: 1.4, // s of calm play after the moment before the scene starts (the catch message and its notice show first)
  sweepEvery: .5, // s between sweeps while playing
  fellCount: 5, // a `fell` row's scene plays on this felling of its beast (Tim, 2026-12-31: the fifth)
});

// id -> { title (the caption on the last shot), line (what the scene shows, for the screen reader), trigger: { kind, beast, stage? },
// since }. Ids are the scene's own, stable forever.
const row = (title, kind, beast, line, extra = {}) => f({ title, line, trigger: f({ kind, beast, ...extra }), since: 1 });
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
});
export const CAPTURE_SCENE_IDS = f(Object.keys(CAPTURE_SCENES));
// The hatchling's experience for each stage: his forms' own thresholds (hatchling.ts HATCHLING.growth).
export const HATCH_STAGE_XP = f({ baby: 0, young: HATCHLING.growth.young, big: HATCHLING.growth.big });

const whole = (v) => Math.max(0, Math.floor(Number(v) || 0));
const isObj = (v) => !!v && typeof v === "object" && !Array.isArray(v);
const inStable = (save, beast, pick = () => true) => Array.isArray(save?.mounts?.stable) && save.mounts.stable.some((m) => m && m.beast === beast && pick(m));
// How many times a beast has fallen, from every count the save keeps (the Bestiary's, the Questing Beast's, the world beasts').
export function capturedFelled(save, beast) {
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
  r.queue = (Array.isArray(r.queue) ? r.queue : []).filter((k, i, a) => typeof k === "string" && CAPTURE_SCENES[k] && !r.seen.includes(k) && a.indexOf(k) === i).slice(0, CAPTURE_SCENE.queueMax);
  if (v < CAPTURE_SCENE.version) for (const id of CAPTURE_SCENE_IDS) if (CAPTURE_SCENES[id].since > v && !r.seen.includes(id) && !r.queue.includes(id) && captureMomentCome(save, id)) r.seen.push(id);
  r.v = CAPTURE_SCENE.version;
  return r;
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
export const nextCaptureScene = (save) => (isObj(save?.captureScenes) && Array.isArray(save.captureScenes.queue) && save.captureScenes.queue[0]) || null;
export const captureSceneSeen = (save, id) => !!save?.captureScenes?.seen?.includes?.(id);
// The scene played (to its end, or skipped): seen for good, out of the queue. True when it was not seen before.
export function finishCaptureScene(save, id) {
  const r = ensureCaptureScenes(save); if (!r || !CAPTURE_SCENES[id]) return false;
  r.queue = r.queue.filter((k) => k !== id);
  if (r.seen.includes(id)) return false;
  r.seen.push(id); return true;
}
