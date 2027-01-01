// The Close View beast roster (release 891): which world beasts have a skinned Close View body (close-view-beast-rig.ts),
// and when one may use it. A beast outside the roster, in a form its body does not cover, or beyond the slot's
// BEAST_SLOT.maxBeasts (BEAST_SLOT.minion.maxMinions for a small minion) keeps its standard-view billboard exactly as before.
import { BEAST_SLOT } from "./close-view-beast-rig.js?v=r1573-a97b8b318b36";
import { createGiantTrack, sampleGiant, giantMesh, GIANT_RIG } from "./close-view-beast-giant.js?v=r1573-a97b8b318b36";
import { createStagTrack, sampleStag, stagMesh, STAG_RIG } from "./close-view-beast-stag.js?v=r1573-a97b8b318b36";
import { createTurtleTrack, sampleTurtle, turtleMesh, TURTLE_RIG } from "./close-view-beast-turtle.js?v=r1573-a97b8b318b36";
import { createQbTrack, sampleQb, qbMesh, QB_RIG } from "./close-view-beast-questing.js?v=r1573-a97b8b318b36";
import { createKnightTrack, sampleKnight, knightMesh, KNIGHT_RIG } from "./close-view-beast-knight.js?v=r1573-a97b8b318b36";
import { createDragonTrack, sampleDragon, tyrantMesh, doomMesh, DRAGON_RIG } from "./close-view-beast-dragon.js?v=r1573-a97b8b318b36";
import { createMothTrack, sampleMoth, mothMesh, MOTH_RIG } from "./close-view-beast-moth.js?v=r1573-a97b8b318b36";
import { createWormTrack, sampleWorm, wormMesh, WORM_RIG } from "./close-view-beast-worm.js?v=r1573-a97b8b318b36";
import { createTentacleTrack, sampleTentacle, tentacleMesh, TENTACLE_RIG } from "./close-view-beast-tentacle.js?v=r1573-a97b8b318b36";
import { createCrystalTrack, sampleCrystal, crystalMesh, CRYSTAL_RIG } from "./close-view-beast-crystal.js?v=r1573-a97b8b318b36";
import { createBlobTrack, sampleBlob, blobMesh, BLOB_RIG } from "./close-view-beast-blob.js?v=r1573-a97b8b318b36";
import { createWalkerTrack, sampleWalker, walkerMesh, WALKER_RIG } from "./close-view-beast-walker.js?v=r1573-a97b8b318b36";
import { createAstralTrack, sampleAstral, astralMesh, astralRidden, ASTRAL_CV_RIG } from "./close-view-beast-astral.js?v=r1573-a97b8b318b36";
import { createStalkerTrack, sampleStalker, stalkerMesh, STALKER_RIG } from "./close-view-beast-stalker.js?v=r1573-a97b8b318b36";
import { createGloomvastTrack, sampleGloomvast, gloomvastMesh, GLOOMVAST_RIG } from "./close-view-beast-gloomvast.js?v=r1573-a97b8b318b36";
import { createListenerTrack, sampleListener, listenerMesh, LISTENER_RIG } from "./close-view-beast-listener.js?v=r1573-a97b8b318b36";
import { createStegoTrack, sampleStego, stegoMesh, STEGO_RIG } from "./close-view-beast-stego.js?v=r1573-a97b8b318b36";
import { createSpinoTrack, sampleSpino, spinoMesh, SPINO_RIG } from "./close-view-beast-spino.js?v=r1573-a97b8b318b36";
import { createApatoTrack, sampleApato, apatoMesh, APATO_RIG, createApatoCloneTrack, sampleApatoClone, apatoCloneMesh, CLONE_RIG } from "./close-view-beast-apato.js?v=r1573-a97b8b318b36"; // the Earth Apatosaurus (Tim, 2026-11-18)
import { createPachyTrack, samplePachy, pachyMesh, PACHY_RIG } from "./close-view-beast-pachy.js?v=r1573-a97b8b318b36"; // the Pachycephalosaurus (Tim, 2026-11-27)
import { createAnkyloTrack, sampleAnkylo, ankyloMesh, ANKYLO_RIG } from "./close-view-beast-ankylo.js?v=r1573-a97b8b318b36"; // the Ancient Ankylosaurus (Tim, 2026-12-02)
import { createQueenTrack, sampleQueen, queenMesh, QUEEN_RIG, createThrallTrack, sampleThrall, thrallMesh, thrallBodyEligible, THRALL_RIG } from "./close-view-beast-queen.js?v=r1573-a97b8b318b36"; // the Machine Queen and her machine thralls (Tim, 2026-12-04)
import { createCobraTrack, sampleCobra, cobraMesh, COBRA_RIG } from "./close-view-beast-cobra.js?v=r1573-a97b8b318b36"; // the King Cobra (Tim, 2026-12-05)
import { createGnashTrack, sampleGnash, gnashMesh, GNASH_RIG } from "./close-view-beast-gnashmane.js?v=r1573-a97b8b318b36"; // Gnashmane (2026-12-29)
import { createSunTrack, sampleSun, sunMesh, createLionessTrack, sampleLioness, lionessMesh, SUN_RIG } from "./close-view-beast-sun.js?v=r1573-a97b8b318b36"; // the Sun Titan (Tim, 2026-12-06)
import { createCrabTrack, sampleCrab, crabMesh, CRAB_RIG, createGuyTrack, guyMesh } from "./close-view-beast-crab.js?v=r1573-a97b8b318b36"; // the Land Crab and its Mushroom Guys (Tim, 2026-12-10)
import { createCrocTrack, sampleCroc, crocMesh, crocLook, CROC_RIG } from "./close-view-beast-croc.js?v=r1573-a97b8b318b36"; // the Loamwake and the Augerjaw (Tim, 2026-12-11)
import { createHoopTrack, sampleHoop, hoopMesh, HOOP_RIG } from "./close-view-beast-hoop.js?v=r1573-a97b8b318b36"; // the Hoopwarden (Tim, 2026-12-26)
import { createHitchTrack, sampleHitch, hitchMesh, HITCH_CV } from "./close-view-beast-hitch.js?v=r1573-a97b8b318b36"; // the Hitchcrown (Tim, 2026-12-27)
import { createHingeTrack, sampleHinge, hingeMesh, HINGE_CV } from "./close-view-beast-hinge.js?v=r1573-a97b8b318b36"; // the Hinge Pair (Tim, 2026-12-27)
import { createWallTrack, sampleWall, wallMesh, WALL_CV } from "./close-view-beast-wall.js?v=r1573-a97b8b318b36"; // the Wallwright (Tim, 2026-12-28)
import { createKiteTrack, sampleKite, kiteMesh, KITE_CV } from "./close-view-beast-kite.js?v=r1573-a97b8b318b36"; // the Kitefather (Tim, 2026-12-28)
import { createBruiserTrack, sampleBruiser, bruiserMesh, BRUISER_RIG } from "./close-view-beast-bruiser.js?v=r1573-a97b8b318b36";
import { createLemurTrack, sampleLemur, lemurMesh, lemurLook, lemurExtraLook, LEMUR_RIG } from "./close-view-beast-lemur.js?v=r1573-a97b8b318b36"; // the lemurs (2026-12-16) // the Foundry Bailiffs and their sentry (Tim, 2026-12-12)
import { createMimicTrack, sampleMimic, mimicMesh, MIMIC_RIG, installMimicRoster } from "./close-view-beast-mimic.js?v=r1573-a97b8b318b36";
import { createOctopusTrack, sampleOctopus, octopusMesh, OCTO_CV } from "./close-view-beast-octopus.js?v=r1573-a97b8b318b36"; // the Aeromantle (Tim, 2026-12-18) // the Mimic Eye (Tim, 2026-12-06)
import { createDuelistTrack, sampleDuelist, duelistMesh, DUELIST_RIG } from "./close-view-beast-duelist.js?v=r1573-a97b8b318b36";
import { createTriceratopsTrack, sampleTriceratops, triceratopsMesh, TRICERATOPS_RIG } from "./close-view-beast-triceratops.js?v=r1573-a97b8b318b36";
import { createWhaleTrack, sampleWhale, whaleMesh, WHALE_CV } from "./close-view-beast-sky-whale.js?v=r1573-a97b8b318b36"; // Thunderbelly (Tim, 2026-12-18)
import { createHostTrack, sampleHost, hostMesh, HOST_CV_KINDS } from "./close-view-beast-host.js?v=r1573-a97b8b318b36"; // the Skylands' host (2026-12-26)
import { createUnfolderTrack, sampleUnfolder, unfolderMesh, UNFOLDER_CV } from "./close-view-beast-unfolder.js?v=r1573-a97b8b318b36"; // the Unfolder (Tim, 2026-12-26)
import { createStormwheelTrack, sampleStormwheel, stormwheelMesh } from "./close-view-beast-stormwheel.js?v=r1573-a97b8b318b36"; // the Stormwheel (2026-12-28)
import { createGnomonTrack, sampleGnomon, gnomonMesh } from "./close-view-beast-gnomon.js?v=r1573-a97b8b318b36"; // the Gnomon (2026-12-28)
import { createBelfryTrack, sampleBelfry, belfryMesh } from "./close-view-beast-belfry.js?v=r1573-a97b8b318b36"; // the Wandering Belfry (2026-12-27)
import { createKeelTrack, sampleKeel, keelMesh, createKeelFlyerTrack, sampleKeelFlyer, keelFlyerMesh, FLYER_CV } from "./close-view-beast-keel.js?v=r1573-a97b8b318b36"; // the Lodestar Keel (2026-12-28) and its flyers
import { createErrataTrack, sampleErrata, errataMesh } from "./close-view-beast-errata.js?v=r1573-a97b8b318b36"; // the Errata (2026-12-28)
import { createKaijuTrack, sampleKaiju, kaijuMesh, KAIJU_CV } from "./close-view-beast-kaiju.js?v=r1573-a97b8b318b36"; // the Joka (2026-12-29)
import { createSidelongTrack, sampleSidelong, sidelongMesh } from "./close-view-beast-sidelong.js?v=r1573-a97b8b318b36"; // the Sidelong (the rework, 2026-12-28)
import { createLynxTrack, sampleLynx, lynxMesh } from "./close-view-beast-lynx.js?v=r1573-a97b8b318b36";
import { createSwordsmanTrack, sampleSwordsman, swordsmanMesh, swordsmanBodyEligible, swordsmanExtras, swordsmanExtra } from "./close-view-beast-swordsman.js?v=r1573-a97b8b318b36"; // the Watcher's Swordsman (Tim, 2026-12-31) // Lumenlynx (2026-12-29) // the Sidelong (the rework, 2026-12-28)

// A beast in your section is always in sight (Tim, 2026-11-14: "when you're in Close View, the world bosses should always be
// visible whenever they're in the same section as you... You should know where they are"). The Close View had kept every
// actor, a beast too, to the floor it draws (the quality tier's radius plus two tiles: about 8.5 tiles on the low tier, which
// safe mode forces): a beast that sprang back, flew or circled past it left the view and came back, and on its way out it
// thinned and took the fog. Now a world beast, the Questing Beast and the Stalker are captured anywhere in the section
// (`pad`: tiles round the ground canvas the ordinary renderer still captures them from; a section is 32 across), stand solid
// at any distance, take no more than `fog` of the fog's colour, and come before every other creature for the beast slot.
// Past `lod` tiles beyond the fog's far edge a body draws its low-tier mesh (cheaper) instead of its tier's own. At most one
// or two such beasts share a section, so the cost is bounded. What the beast's own design hides (the Stalker lying in wait or
// in its mirage, the Gloomvast's Dark) stays hidden: that is the fight, not the camera. Presentation only.
export const CLOSE_VIEW_BEAST_SIGHT = Object.freeze({ pad: 34, fog: .35, lod: 2 });
export function closeViewSectionBeast(e) {
  return !!e && !e.dead && !!(e.worldBeast || e.questingBeast || e.passingBeast || (e.stalker && !e.stalkerKin && !e.stalkerDecoy));
}

// The Gaunt (duelists.ts) are ordinary creatures, not world beasts: they take their own slots (DUELIST_SLOT), so a band of them
// never takes a world beast's, and a world beast never takes theirs. Past these, one keeps its standard-view billboard.
export const DUELIST_SLOT = Object.freeze({ maxDuelists: 3, triangles: Object.freeze({ full: 1600, balanced: 1250, low: 950 }) });
// The Triceratops (2026-11-18): a herd of two to four takes its own slots (a herd member never takes a world beast's, and a
// world beast never takes theirs); past `fullBodies` the farther ones draw the balanced mesh. The ridden mount has one more
// (close-view.ts, beast-mounts.ts TRICERATOPS_CLOSE_VIEW). The lowest quality setting keeps their standard-view billboards.
export const TRICERATOPS_SLOT = Object.freeze({ maxBodies: 4, fullBodies: 2 });
// The Foundry Bailiffs (2026-12-12): the three robots of a trio take their own slots (`trio`), so they never take a world beast's and a
// world beast never takes theirs; each body is within the beast budget (BEAST_SLOT.triangles) and the three together under two beasts'.
export const BRUISER_SLOT = Object.freeze({ maxBodies: 3 });
// The Hinge Pair's two masks (close-view-beast-hinge.ts): their own two slots (`pair`), so they never take a world beast's.
export const PAIR_SLOT = Object.freeze({ maxBodies: 2 });
// The lemurs (2026-12-16): a troupe of three to five takes its own slots (`troupe`), so it never takes a world beast's, and a world
// beast never takes theirs; each body within LEMUR_CV.triangles (close-view-beast-lemur.ts), the whole troupe at full under the Bailiffs' three.
export const LEMUR_SLOT = Object.freeze({ maxBodies: 5 });
// The Skylands' host (2026-12-26; close-view-beast-host.ts): angels, votaries and a run's lead take their own slots (`host`), so a round
// of them never takes a world beast's, nor a world beast theirs; each body within HOST_CV.triangles, the most of them by tier. Any past
// the slots keep their native bodies (close-view-angel-models.ts).
export const SKY_HOST_SLOT = Object.freeze({ maxBodies: Object.freeze({ full: 6, balanced: 5, low: 3 }) });
const duelistBody = (sample) => Object.freeze({ mesh: duelistMesh, createTrack: createDuelistTrack, sample, duelist: true, get scale() { return DUELIST_RIG.closeViewScale; } });

export const CLOSE_VIEW_BEASTS = Object.freeze({
  // the Watcher's Swordsman (its last life): its own 3D body (close-view-beast-swordsman.ts), chosen for the Watcher by closeViewBeastSpec, never
  // by a kind; `extras`: its after-images, drawn as translucent copies of the body after it
  watcherSwordsman: Object.freeze({ mesh: swordsmanMesh, createTrack: createSwordsmanTrack, sample: sampleSwordsman, eligible: swordsmanBodyEligible, extras: swordsmanExtras, extra: swordsmanExtra, noSil: true, scale: 1 }),
  ...Object.fromEntries(HOST_CV_KINDS.map((kind) => [kind, Object.freeze({ mesh: (tier) => hostMesh(kind, tier), createTrack: () => createHostTrack(kind), sample: sampleHost, host: true, scale: 1 })])), // the Skylands' host
  // scale: the Close View size relative to the standard view's (a presentation table, never gameplay)
  // (read lazily: monster-pack.ts reaches close-view.ts, which loads this roster, before the beast modules finish loading)
  lightningGiant: Object.freeze({ mesh: giantMesh, createTrack: createGiantTrack, sample: sampleGiant, get scale() { return GIANT_RIG.closeViewScale; } }),
  briarStag: Object.freeze({ mesh: stagMesh, createTrack: createStagTrack, sample: sampleStag, get scale() { return STAG_RIG.closeViewScale; } }),
  mountainTurtle: Object.freeze({ mesh: turtleMesh, createTrack: createTurtleTrack, sample: sampleTurtle, get scale() { return TURTLE_RIG.closeViewScale; } }),
  questingBeast: Object.freeze({ mesh: qbMesh, createTrack: createQbTrack, sample: sampleQb, get scale() { return QB_RIG.closeViewScale; } }),
  nanobotKnight: Object.freeze({ mesh: knightMesh, createTrack: createKnightTrack, sample: sampleKnight, get scale() { return KNIGHT_RIG.closeViewScale; } }),
  // the two dragons share one body in their own art's colours
  crimsonTyrant: Object.freeze({ mesh: tyrantMesh, createTrack: () => createDragonTrack('crimsonTyrant'), sample: sampleDragon, get scale() { return DRAGON_RIG.closeViewScale; } }),
  doomChaser: Object.freeze({ mesh: doomMesh, createTrack: () => createDragonTrack('doomChaser'), sample: sampleDragon, get scale() { return DRAGON_RIG.closeViewScale; } }),
  // the Ashen Moth and its far kin the Grove Moth share one body (the standard view draws both with drawAshenMoth)
  ashenMoth: Object.freeze({ mesh: mothMesh, createTrack: createMothTrack, sample: sampleMoth, get scale() { return MOTH_RIG.closeViewScale; } }),
  groveMoth: Object.freeze({ mesh: mothMesh, createTrack: createMothTrack, sample: sampleMoth, get scale() { return MOTH_RIG.closeViewScale; } }),
  // up out of its hole only: under the ground, or about to burst up, it keeps the standard view's heaving mound
  // (coming up out of the ground on its emergence clock it is untargetable but drawn whole, as the standard view draws it)
  tremorWorm: Object.freeze({ mesh: wormMesh, createTrack: createWormTrack, sample: sampleWorm, eligible: wormBodyEligible, get scale() { return WORM_RIG.closeViewScale; } }),
  // its field tentacles (Close View worm pass 2): small minions in the separate minion allowance (BEAST_SLOT.minion), so the six of them
  // never take the worm's own slot; under the ground (hidden) they keep the billboard, which draws nothing then
  wormTentacle: Object.freeze({ mesh: tentacleMesh, createTrack: createTentacleTrack, sample: sampleTentacle, minion: true, get scale() { return TENTACLE_RIG.closeViewScale; } }),
  psychicCrystal: Object.freeze({ mesh: crystalMesh, createTrack: createCrystalTrack, sample: sampleCrystal, get scale() { return CRYSTAL_RIG.closeViewScale; } }),
  morphingBlob: Object.freeze({ mesh: blobMesh, createTrack: createBlobTrack, sample: sampleBlob, get scale() { return BLOB_RIG.closeViewScale; } }),
  // the Void Walker on land (its skiff at sea keeps the billboard)
  voidWalker: Object.freeze({ mesh: walkerMesh, createTrack: createWalkerTrack, sample: sampleWalker, get scale() { return WALKER_RIG.closeViewScale; }, eligible: (e) => !e.marine }),
  // the Astral Worm in every form it fights in, morphing on the game's own clock; ridden by a Walker it keeps the billboard
  // (the saddle, pillar and rider's lift are drawn against it). Its Mirages are a separate kind and stay billboards.
  astralWorm: Object.freeze({ mesh: astralMesh, createTrack: createAstralTrack, sample: sampleAstral, get scale() { return ASTRAL_CV_RIG.closeViewScale; }, eligible: (e, scene) => !astralRidden(e, scene) }),
  // the Stalker as the cat or the ape; the pool, the mist, the tide and its copies and decoys keep the billboard
  stalker: Object.freeze({ mesh: stalkerMesh, createTrack: createStalkerTrack, sample: sampleStalker, get scale() { return STALKER_RIG.closeViewScale; }, eligible: stalkerBodyEligible }),
  // the Pentagon finale's haunt; in its Dark (veiled among its cold lights) it keeps the standard view's cold-light billboard
  gloomvast: Object.freeze({ mesh: gloomvastMesh, createTrack: createGloomvastTrack, sample: sampleGloomvast, get scale() { return GLOOMVAST_RIG.closeViewScale; }, eligible: (e) => !e.gloomVeil && !e.gloomDark }),
  // the Listener: the robed figure (open form) and the Morphling (walled form), its mesh chosen by the foe's form. Its
  // reflections and worms keep their billboards (up to eight of each, and nearest-first admission would hand them the
  // Listener's own slot), as does a walled Listener before its Morphling has taken shape (the standard view's banded robe).
  listener: Object.freeze({ mesh: listenerMesh, createTrack: createListenerTrack, sample: sampleListener, get scale() { return LISTENER_RIG.closeViewScale; },
    eligible: (e) => !e.mirrorClone && !e.morphWorm && !e.watcherBoss && !e.watcherReflection /* its own drawing on the billboard (Tim, 2026-12-30) */ && (e.listenerPhase !== 'walled' || !!e.morphScaled) }), // the Watcher's arc, step 7: the Watcher is no robed figure (its eye is drawn by watcher-fight-render.ts)
  // the Wild Stegosaurus (Tim, 2026-11-12) in every pose of its contract: on land, rolling as the wheel, swimming low with only its plates
  // above the water, standing on it, climbing and wielding a tree
  wildStego: Object.freeze({ mesh: stegoMesh, createTrack: createStegoTrack, sample: sampleStego, get scale() { return STEGO_RIG.closeViewScale; } }),
  // the Spinosaurus: its hide, then (spinoFossil, through the shed) its bones, the mesh chosen by the foe as the Listener's
  spinoRex: Object.freeze({ mesh: spinoMesh, createTrack: createSpinoTrack, sample: sampleSpino, get scale() { return SPINO_RIG.closeViewScale; } }),
  // the Earth Apatosaurus: its long neck a chain of bones laid along the game's own path (the lash, the wrap); its tree clones are small
  // wooden minions in the minion allowance (BEAST_SLOT.minion: on the low tier they keep their billboards)
  earthApato: Object.freeze({ mesh: apatoMesh, createTrack: createApatoTrack, sample: sampleApato, get scale() { return APATO_RIG.closeViewScale; } }),
  // the Pachycephalosaurus: its hide, its mechanized armor, its fossil and its rock disguise, the mesh chosen by the foe as the Spinosaurus's
  pachy: Object.freeze({ mesh: pachyMesh, createTrack: createPachyTrack, sample: samplePachy, get scale() { return PACHY_RIG.closeViewScale; } }),
  // the Ancient Ankylosaurus: its hide and plates, its club and brows, and its boulder (a bone of its own, where the game's boulder rolls)
  ankylo: Object.freeze({ mesh: ankyloMesh, createTrack: createAnkyloTrack, sample: sampleAnkylo, get scale() { return ANKYLO_RIG.closeViewScale; } }),
  // the Machine Queen: porcelain plates on crimson sinew, her aureole, her bladed tail (close-view-beast-queen.ts)
  machineQueen: Object.freeze({ mesh: queenMesh, createTrack: createQueenTrack, sample: sampleQueen, get scale() { return QUEEN_RIG.closeViewScale; } }),
  // the King Cobra: a spine of thirty bones laid along the game's own trail, its hood two leaves that flare as it rears (close-view-beast-cobra.ts)
  kingCobra: Object.freeze({ mesh: cobraMesh, createTrack: createCobraTrack, sample: sampleCobra, get scale() { return COBRA_RIG.closeViewScale; } }),
  // the Sun Titan: a golden lion with a blinding sun for a head, its corona the mane (its void-touched hide a second mesh); its lionesses
  // small bodies in the minion allowance. In its dark (hidden) it keeps the billboard, which draws nothing then.
  // Gnashmane: a red lion-bodied cat with a long bony snout, its mane of quills on a bone of its own (close-view-beast-gnashmane.ts). A world beast.
  gnashmane: Object.freeze({ mesh: (tier) => gnashMesh(tier), createTrack: createGnashTrack, sample: sampleGnash, get scale() { return GNASH_RIG.closeViewScale; } }),
  sunTitan: Object.freeze({ mesh: sunMesh, createTrack: () => createSunTrack('sunTitan'), sample: sampleSun, get scale() { return SUN_RIG.closeViewScale; } }),
  sunLioness: Object.freeze({ mesh: lionessMesh, createTrack: createLionessTrack, sample: sampleLioness, minion: true, get scale() { return SUN_RIG.lioness.closeViewScale; } }),
  // the Land Crab: its shell and garden, knife legs planted on the game's own feet, claws, eye stalks, and Captain Mushroom on its own
  // root bones (on its back or aloft); its Mushroom Guys small bodies in the minion allowance (close-view-beast-crab.ts)
  landCrab: Object.freeze({ mesh: crabMesh, createTrack: createCrabTrack, sample: sampleCrab, get scale() { return CRAB_RIG.closeViewScale; } }),
  mushroomGuy: Object.freeze({ mesh: guyMesh, createTrack: createGuyTrack, sample: sampleCrab, minion: true, get scale() { return 1; } }),
  // the crocodiles: the Loamwake's scaled hide and the Augerjaw's plates on one spine laid along the standard view's own, their feet
  // planted where it plants them; the Loamwake's log and rock disguises their own meshes (close-view-beast-croc.ts)
  mireCroc: Object.freeze({ mesh: (tier, foe) => crocMesh(tier, crocLook(foe)), createTrack: () => createCrocTrack("mireCroc"), sample: sampleCroc, get scale() { return CROC_RIG.closeViewScale; } }),
  ironCroc: Object.freeze({ mesh: (tier) => crocMesh(tier, "iron"), createTrack: () => createCrocTrack("ironCroc"), sample: sampleCroc, get scale() { return CROC_RIG.closeViewScale; } }),
  // the Hoopwarden: its rim in two halves, eight spokes, four blades and the hub's eye on one skeleton, its thrown spokes two bones of its
  // own (close-view-beast-hoop.ts); a half-wheel shows its own half. The beast slot.
  hoopwarden: Object.freeze({ mesh: hoopMesh, createTrack: createHoopTrack, sample: sampleHoop, get scale() { return HOOP_RIG.closeViewScale; } }),
  // the Wallwright: a six-legged mason-beetle of 23 bones, its hod's stones and its boulder bones of their own (close-view-beast-wall.ts). The beast slot.
  wallwright: Object.freeze({ mesh: wallMesh, createTrack: createWallTrack, sample: sampleWall, get scale() { return WALL_CV.closeViewScale; } }),
  // the Kitefather: the anchor, its four legs (thigh and shin) and its four kites as bones of its own, placed where the game has them
  // (close-view-beast-kite.ts); its tethers are cards. The beast slot.
  kitefather: Object.freeze({ mesh: kiteMesh, createTrack: createKiteTrack, sample: sampleKite, get scale() { return KITE_CV.closeViewScale; } }),
  // the Hitchcrown: a small body of seven bones (its crown, eye, reins, legs and the halo it raises on a host), socketed to its host's head
  // (close-view.ts hands its seat). The beast slot, as the Hoopwarden's
  // the Hinge Pair: each mask three bones (the mask and its two covers) on the root; the pair's own slots (PAIR_SLOT)
  hingePair: Object.freeze({ mesh: hingeMesh, createTrack: createHingeTrack, sample: sampleHinge, pair: true, get scale() { return HINGE_CV.closeViewScale; } }),
  hitchcrown: Object.freeze({ mesh: hitchMesh, createTrack: createHitchTrack, sample: sampleHitch, get scale() { return HITCH_CV.closeViewScale; } }),
  // the Foundry Bailiffs: three humanoid bodies on one skeleton, their bones laid on the standard view's own joints (bruiser-rig.ts), their
  // own three slots (`trio`); their sentry a small body in the minion allowance (close-view-beast-bruiser.ts)
  // the lemurs: a small primate on one skeleton, every bone laid on the standard view's own joints (lemur-rig.ts); borrowed limbs in their
  // owner's coat; their own slots (`troupe`). A lemur hidden in its tree keeps its standard-view tell (hidden: not eligible).
  lemur: Object.freeze({ mesh: (tier, foe) => lemurMesh(tier, lemurLook(foe), lemurExtraLook(foe)), createTrack: () => createLemurTrack(), sample: sampleLemur, troupe: true, get scale() { return LEMUR_RIG.closeViewScale; } }),
  bruiserScreen: Object.freeze({ mesh: (tier, foe) => bruiserMesh(tier, "screen", !!foe?.bruEmpowered), createTrack: () => createBruiserTrack("bruiserScreen"), sample: sampleBruiser, trio: true, get scale() { return BRUISER_RIG.closeViewScale; } }),
  bruiserSkull: Object.freeze({ mesh: (tier, foe) => bruiserMesh(tier, "skull", !!foe?.bruEmpowered), createTrack: () => createBruiserTrack("bruiserSkull"), sample: sampleBruiser, trio: true, get scale() { return BRUISER_RIG.closeViewScale; } }),
  bruiserCone: Object.freeze({ mesh: (tier, foe) => bruiserMesh(tier, "cone", !!foe?.bruEmpowered), createTrack: () => createBruiserTrack("bruiserCone"), sample: sampleBruiser, trio: true, get scale() { return BRUISER_RIG.closeViewScale; } }),
  bruiserTurret: Object.freeze({ mesh: (tier, foe) => bruiserMesh(tier, "turret", !!foe?.bruEmpowered), createTrack: () => createBruiserTrack("bruiserTurret"), sample: sampleBruiser, minion: true, get scale() { return BRUISER_RIG.turret.closeViewScale; } }),
  // the Mimic Eye: the chameleon on all fours or upright, its turret eyes on their own bones; in a borrowed form, that beast's own body
  // (close-view-beast-mimic.ts, on a proxy over it)
  mimicEye: Object.freeze({ mesh: mimicMesh, createTrack: createMimicTrack, sample: sampleMimic, get scale() { return MIMIC_RIG.closeViewScale; } }),
  // the Aeromantle: eight arms of four bones laid on the shared rig's joints (octopus-rig.ts), the mantle that fills like a balloon, its ivory,
  // gold and lamp-glass parts; a world beast of the pool, so the beast slot (its own triangle budget OCTO_CV.triangles inside the slot's).
  // Under the water (diving) it keeps the billboard, which draws only its shadow then.
  greatOctopus: Object.freeze({ mesh: (tier) => octopusMesh(tier), createTrack: createOctopusTrack, sample: sampleOctopus, eligible: (e) => !(e.octoSub && (Number(e.octoSink) || 0) > .6), get scale() { return OCTO_CV.closeViewScale; } }),
  // her machine thralls (not a creature kind: a thrall keeps its source kind; closeViewBeastSpec routes it here once its change has passed
  // the swap): small bodies in the minion allowance, by class
  machineThrall: Object.freeze({ mesh: thrallMesh, createTrack: createThrallTrack, sample: sampleThrall, minion: true, eligible: thrallBodyEligible, get scale() { return THRALL_RIG.closeViewScale; } }),
  apatoClone: Object.freeze({ mesh: apatoCloneMesh, createTrack: createApatoCloneTrack, sample: sampleApatoClone, minion: true, get scale() { return CLONE_RIG.closeViewScale; } }),
  // the Gaunt: the converted Rogue body, slimmed, hooded and armed per kind (close-view-beast-duelist.ts); their own slots
  // the Triceratops of the herds (all three dispositions share the hide); the ridden mount is admitted by close-view.ts itself
  triceratops: Object.freeze({ mesh: triceratopsMesh, createTrack: createTriceratopsTrack, sample: sampleTriceratops, herd: true, lowBillboard: true, eligible: (e) => !e.mountView, get scale() { return TRICERATOPS_RIG.closeViewScale; } }),
  // Thunderbelly: the whale on one skeleton of root bones laid on the shared pose (sky-whale-rig.ts); what it throws (rockets, bombs,
  // the Great Bomb, the mushroom clouds) stands up as bones of its own body. A world beast: the beast slot, in sight anywhere in its section.
  skyWhale: Object.freeze({ mesh: (tier) => whaleMesh(tier), createTrack: createWhaleTrack, sample: sampleWhale, get scale() { return WHALE_CV.closeViewScale; } }),
  // the Unfolder: six face bones, its core and its inner cube on one skeleton of roots laid on the shared pose (unfolder-rig.ts). A world beast.
  unfolder: Object.freeze({ mesh: (tier) => unfolderMesh(tier), createTrack: createUnfolderTrack, sample: sampleUnfolder, get scale() { return UNFOLDER_CV.closeViewScale; } }),
  // the Wandering Belfry: 21 root bones laid from its shared pose (belfry-rig.ts); its presentation scale is in its sample. A world beast.
  belfry: Object.freeze({ mesh: (tier) => belfryMesh(tier), createTrack: createBelfryTrack, sample: sampleBelfry }),
  // the Gnomon: its shaft and blade, two suns, its plinth and twelve hour stones, root bones laid from its shared pose (gnomon-rig.ts). A world beast.
  // the Stormwheel: its heart, six hailstones, twelve cloud puffs and two funnels, root bones laid from its shared pose (stormwheel-rig.ts). A world beast.
  stormwheel: Object.freeze({ mesh: (tier) => stormwheelMesh(tier), createTrack: createStormwheelTrack, sample: sampleStormwheel, offscreen: true }), // offscreen: its ring, funnels and whirls stand all round her, so it is drawn though its heart's card is out of view
  gnomon: Object.freeze({ mesh: (tier) => gnomonMesh(tier), createTrack: createGnomonTrack, sample: sampleGnomon }),
  // the Lodestar Keel: its hull, four fins, six root chains of three and its eye, root bones laid from its pose contract (lodestar-keel-moves.ts). A world beast.
  lodestarKeel: Object.freeze({ mesh: (tier) => keelMesh(tier), createTrack: createKeelTrack, sample: sampleKeel }),
  keelFlyer: Object.freeze({ mesh: (tier) => keelFlyerMesh(tier), createTrack: createKeelFlyerTrack, sample: sampleKeelFlyer, minion: true, get scale() { return FLYER_CV.closeViewScale; } }), // its jetpack flyers: small bodies in the minion allowance
  // the Errata: its True Page and 39 sheaves of pages, each riding one card of its swarm (page-swarm.ts, errata-moves.ts). A world beast.
  errata: Object.freeze({ mesh: (tier) => errataMesh(tier), createTrack: createErrataTrack, sample: sampleErrata, offscreen: true }), // offscreen: its swarm's walls, whirl and hands stand round her, so it is drawn though its page's card is out of view
  // the Sidelong: six body bones, six arms of five and its false image's four, laid along the pose both views share (sidelong-rig.ts). A world beast.
  // `offscreen`: its body keeps behind the camera, so it is admitted even when its card is culled (close-view.ts admitBeasts)
  sidelong: Object.freeze({ mesh: (tier) => sidelongMesh(tier), createTrack: createSidelongTrack, sample: sampleSidelong, offscreen: true }),
  // Lumenlynx: 17 root bones laid from joints worked out from its pose contract (body, neck, head, jaw, tail, fan, legs, drill). A world beast.
  lumenLynx: Object.freeze({ mesh: (tier) => lynxMesh(tier), createTrack: createLynxTrack, sample: sampleLynx }),
  // the Joka: 25 bones (its body, its dragging tail of six, its legs, arms and iron spears) on one lofted hide (close-view-beast-kaiju.ts). A world beast.
  kaiju: Object.freeze({ mesh: (tier) => kaijuMesh(tier), createTrack: createKaijuTrack, sample: sampleKaiju, get scale() { return KAIJU_CV.closeViewScale; } }),
  gauntDuelist: duelistBody(sampleDuelist),
  gauntCutthroat: duelistBody(sampleDuelist),
  gauntLongarm: duelistBody(sampleDuelist),
});
// The Stalker's skinned body covers the cat and the ape. Its pool (a silver puddle, a mouth rising out of the floor), its mist (wisps
// wheeling round the Wayfarer) and the tide (it is the first wave) are flat or vapour art the standard view owns; the small copies and
// decoys keep their billboards too (and leave the beast slot to the Stalker itself).
installMimicRoster(CLOSE_VIEW_BEASTS); // its forms are drawn by their own entries
export function stalkerBodyEligible(e) {
  return !e.stalkerKin && !e.stalkerDecoy && e.stalkForm !== 'pool' && e.stalkForm !== 'mist' && e.stalkAct?.kind !== 'tide';
}
// The Tremor Worm keeps the standard view's heaving mound exactly where the standard view draws it: under the ground (hidden,
// excluded below) and about to burst up on a Rise (untargetable during the Rise). Coming up after a trip under the ground (the
// emergence clock) the standard view draws its body rising, so the Close View does too.
export function wormBodyEligible(e) { return !(e.untargetable && e.pack?.attack === 'wormRise'); }
// Which allowance a body uses: 'minion' (BEAST_SLOT.minion: small, up to maxMinions) or 'beast' (BEAST_SLOT.maxBeasts).
export function closeViewBeastAllowance(kind) { return CLOSE_VIEW_BEASTS[kind]?.minion ? 'minion' : 'beast'; }
// The roster entry a foe uses: a machine thrall's own (whatever its source kind), else its kind's.
export function closeViewBeastSpec(e) { return e?.thrall ? CLOSE_VIEW_BEASTS.machineThrall : e?.watcherBoss && swordsmanBodyEligible(e) ? CLOSE_VIEW_BEASTS.watcherSwordsman : CLOSE_VIEW_BEASTS[e?.kind]; }
// Forms the body covers (`mesh(tier, foe)`: a beast with more than one body picks the one this foe shows). Hidden, veiled, illusory,
// ridden or mounted states keep the billboard (their art owns them).
// `scene` (optional: the game) lets a filter look at the other actors (a Worm with a rider on it).
export function closeViewBeastEligible(e, scene = null) {
  const spec = e ? closeViewBeastSpec(e) : null; // a machine thrall: its own entry (closeViewBeastSpec)
  return !!e && !!spec && (!!e.thrall || Object.hasOwn(CLOSE_VIEW_BEASTS, e.kind)) && !e.dead && e.hp > 0 && !e.hidden && !e.gloomVeil && !e.illusion
    && !e.mount && !e.astralAllyOf && !e.seaKind && !e.foundryForm && !e.beastShift /* the Questing Beast <-> Rendhorn shift (rendhorn-render.ts drawBeastShift): its card shows the change */ && spec.eligible?.(e, scene) !== false;
}
export { BEAST_SLOT };
