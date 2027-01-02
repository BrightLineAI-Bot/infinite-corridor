// The Rite of Ascendancy. Tim, 2026-11-02: "there's like a Dias that looks like a sprouting tree... you can touch it, and
// then it'll say... begin rites of ascendency... all the wards and the enemies will start coming... the walls will be blocked
// off... you have to do the ascendancy the whole 5 minutes without dying... if [you] die, it resets and the fire from around
// the walls goes down and you can leave the tile... each [dais] only gives you 3 [tries]... if you complete the [rite], a great
// tree [rises] in that tile, and you get to climb up it and get some divine viscera, but there's no... divine [rite] or trial up
// there... just being in a tree, you can hop on down... sometimes there's a skyway up there... [to] another tree top".
//
// - A Sapling Dais stands in a few sections first seen from this release (`chance`, past `minRing`), never in a town: one of the
//   strange trees (renderer.ts drawStrange: the pale ghost, the violet glow, the rising motes). Tim: "We have a weird tree that
//   has... purple glowing lights around it... When you see one of those that's glowing, it could be... an ascendancy".
// - Touch it to begin: fire rises along the section's edges (you cannot leave), and waves of the country's creatures come in
//   from just off the screen, more often as the rite goes on (`waves`), never past `waves.cap` of them alive. Survive
//   `duration` s and the rite is done. Its creatures ramp (`ramp`): the country's own at first, then hitting harder and harder.
// - Die and the rite fails: the fire goes down, its creatures go, and that was one of the tree's `tries`. With none left the
//   strange tree dies for good.
// - While it burns, the strange tree burns down; done, it is a heap of ashes. Touch them and a great tree rises from the ground
//   (landscape.ts growRiteTree; its platforms climb out of the earth over `rise` s, rubble falling), the same each time you come
//   back, with a Divine Viscera bloom on its crown (`viscera`, once) and its door to the sky (`skyway`): a skyway to another tree.
// Save: additive at schema 14 (`save.ascendancy`: { ["rx,ry"]: { tries, done, risen, bloom, tree? } }).
import { hashSeed } from "./random.js?v=r1576-4ffd8866bdf4";

export const ASCENDANCY = {
  version: 1,
  chance: .03, minRing: 4,
  duration: 300, // s
  tries: 3,
  grace: 4, // s before the first wave
  waves: { every: [24, 11], packs: [2, 4], pack: [3, 5], cap: 30, champion: .25, rare: .1, distance: [9, 13], packsUp: 2, sizeUp: 2 }, // every: s between waves at the start → at the end; packsUp/sizeUp: more and bigger packs by the end
  // Tim (2026-11-02): "start from the level of the tile... then it'll quickly ramp up to your gear level. And then quickly exceed... by
  // the end of it... they hit... almost [like] world [bosses]... a reasonable amount of health... so you can still kill them pretty
  // quickly if you have a strong build". For the first `calm` of the rite its creatures are the country's own; after that each is
  // set to the Wayfarer: its blow a share of their health past their guard, rising `share` (world beasts strike .2–.24), its health
  // `hits` of the Wayfarer's own blows (× `rankHits` for a champion or a rare). Never weaker than it came.
  ramp: { calm: .12, share: [.04, .18], hits: [2, 7], rankHits: { champion: 1.8, rare: 3 }, nativeUp: 1.5 }, // nativeUp: their own blow grows too, by up to this share
  fire: 1.2, // tiles: the edge band the fire burns in
  viscera: 3,
  skyway: 1, // Tim: "you get to climb it and go to the skyway. And get divine viscera": every rite's tree keeps its door to the sky
  rise: 3.5, // s the great tree takes to rise from the ashes
  // The tree a rite raises (Tim, 2026-12-23: the crown of his rite's tree "doesn't look like the top of a canopy... the branches are
  // very stick-like"): a rite risen from this release on records `tree` (this number) and grows the broad tree (trees.ts TREES_V22:
  // a 4 × 4 crown deck, limbs two tiles wide, no hop) where one fits, else the spire as before. A tree risen before keeps no `tree`
  // and regrows exactly as it always has (generator version 14), whatever this number becomes.
  treeVersion: 29, // 29: no hostile canopy creatures on a tree with the Bowerkin (TREES_V29); 28: life up there (TREES_V28: creatures and the Bowerkin); 27: features up top (TREES_V27); 26: a grove where it falls, crowns joined in one canopy (TREES_V26); 22: the broad tree (2026-12-23); 23: and its canopy layer (trees.ts TREES_V23); 24: the layer's limb network (TREES_V24); 25: sized, with upper tiers (TREES_V25)
  // Waking a rite's crown (Tim, 2026-12-23: the bigger build for great trees, his own rite's tree included): a tree risen before
  // `treeVersion` reached `wake.version` keeps its layout until the Wayfarer chooses, at its roots (a `crownRoots` object by the
  // trunk's foot), to wake its crown: once a tree, never mid-fight (`calm` tiles clear of a creature after them), and set on open
  // ground first. The record keeps `tree` (the version it now grows) and `woken`. A tree risen or woken before the newest version (23: the layer
  // without its limb network, TREES_V24; 24: without its tiers, TREES_V25; 25: without its grove, TREES_V26; 26: without its features, TREES_V27; 27: without its life, TREES_V28; 28: with creatures by the Bowerkin, TREES_V29) is offered it once more.
  wake: { version: 29, calm: 14, label: "Wake the tree's crown", name: "Roots of the Rite Tree",
    lore: "The great tree's roots, thick as walls, still faintly warm. Something in the crown far above is asleep.",
    ask: "Roots of the Rite Tree: wake its crown?", woken: "The great tree shudders from root to crown. Above, its boughs spread and knit into a canopy you can walk.",
    busy: "Not while you are fighting. Wake the crown when the ground round the roots is quiet.", done: "Its crown is already awake." },
  fallback: ["ashling", "glassMite", "ashenHound", "coilStalker", "rootBrute"],
  maxRecords: 128,
  name: "Strange Tree of the Rite",
  messages: {
    dais: "A strange tree, wrong at the edges, motes of violet light rising from it. Touch it to begin the Rite of Ascendancy: survive five minutes here, and something will rise.",
    begin: "The Rite of Ascendancy begins. The strange tree catches fire, and fire rises round the edges of the land: survive until it has burned down.",
    noLeave: "The fire bars the way. Survive the rite.",
    // Tim, 2026-11-05: while a rite burns, free Wayglass travel is sealed (Act on a Wayglass still lights it; the Atlas's travel
    // and home buttons refuse). The Crossing Sigil stays the one way out: it costs the attempt and leaves the tree its others.
    sealed: "The rite's fire holds the Wayglass line shut. Survive the rite, or burn a Crossing Sigil to get out (the attempt is lost).",
    failed: (left) => `The rite is broken. The fire sinks away.${left > 0 ? ` The strange tree can bear ${left} more rite${left === 1 ? "" : "s"}.` : " The strange tree dies."}`,
    resumeRefund: "The rite you began here was lost when the journey closed. The fire has sunk away, and the attempt is given back: touch the strange tree to begin again.", // release 736 (review F7)
    withered: "A strange tree gone grey and dead. Its rite will not come again.",
    done: "The rite is done. The strange tree has burned down to a heap of ashes, still warm. Touch them.",
    ashes: "A heap of warm ashes where the strange tree burned. The ground under it is soaked with the blood of the fallen.",
    rise: "Slaked with the blood of the fallen, the ground heaves: a great tree rises from the ashes. Climb it.",
    bloom: "A bloom of Divine Viscera hangs at the top of the tree.",
    gathered: (n) => `You gather ${n} Divine Viscera from the bloom.`,
    spentName: "Empty Reliquary", spent: "An empty reliquary of old stone: its heart of Divine Viscera was gathered, and its veins have gone dark.", // 2026-12-24: what a gathered bloom leaves standing
  },
};

// The Rite is a lockdown (Tim, 2026-11-06: "you should also be blocked from going into anything other than the Rite. Once you
// start the Rite you can't do anything other than the Rite until you die or use a crossing sigil"). While a rite burns nothing
// carries the Wayfarer off its ground: no edge (Game.transitionSection, the fire), no Wayglass (travelToCheckpoint, release
// 777), and no door, gate or fold, by the table below (Game.interact asks `riteExit` before anything else; a hidden Folded
// Seam stays shut, Game.update). Only death (the rite fails, its old rules) and the Crossing Sigil (the attempt is lost, the
// strange tree keeps its others: release 774) still lead out. The timer never stops, so finishing, dying or a sigil is always
// within reach, and Stuck? still frees the Wayfarer from a pocket of the rite's own ground.
// - `kinds`: what using an object of that kind does (its `say`, a key of `messages`), for every action but those it `keep`s.
// - `actions`: any other object asked to do one of these (the part before a ":", so "ascend:2" is "ascend").
// - `inset`: tiles inside the edge the fire sets the Wayfarer back to, where that ground holds them (else they stay put).
export const RITE_LOCKDOWN = {
  kinds: {
    dungeon: { say: "door", keep: ["bypass"] }, // every crossing, great building, castle, compound, labyrinth and Pentagon door
    arenaEntrance: { say: "door" }, deepShaft: { say: "door" }, huntInstance: { say: "door" }, elitePortal: { say: "door", keep: ["inspect"] },
    skyStair: { say: "sky" }, canopyGate: { say: "sky" },
    arrayMouth: { say: "farGate" }, silentMouth: { say: "farGate" }, listenerDais: { say: "farGate" },
    displacementDevice: { say: "fold" }, displacementTrap: { say: "fold" }, watcherTomb: { say: "fold" },
    diveSite: { say: "dive" }, diveOnward: { say: "dive" }, diveExit: { say: "dive" },
  },
  actions: { enter: "door", descend: "door", travel: "door", ascend: "sky", dive: "dive", follow: "dive", surface: "dive" },
  inset: 1.2,
  messages: {
    door: "The rite's fire seals every door while it burns. Survive the rite, or burn a Crossing Sigil (the attempt is lost).",
    sky: "The rite's fire holds the sky gate shut. Survive the rite, or burn a Crossing Sigil (the attempt is lost).",
    farGate: "The rite's fire holds the line shut. Survive the rite, or burn a Crossing Sigil (the attempt is lost).",
    fold: "The fold will not open while the rite burns. Survive it, or burn a Crossing Sigil (the attempt is lost).",
    dive: "The rite's fire holds you above the water. Survive the rite, or burn a Crossing Sigil (the attempt is lost).",
  },
};
// The message refusing `action` on object `o` while a rite burns, or null when it keeps the Wayfarer on the rite's ground.
export function riteExit(o, action) {
  if (!o || typeof o !== "object") return null;
  const L = RITE_LOCKDOWN, a = String(action ?? ""), k = Object.hasOwn(L.kinds, o.kind) ? L.kinds[o.kind] : null;
  if (k && !(k.keep || []).includes(a)) return L.messages[k.say];
  const verb = a.split(":")[0], say = Object.hasOwn(L.actions, verb) ? L.actions[verb] : null;
  return say ? L.messages[say] : null;
}
export const riteKey = (rx, ry) => `${rx},${ry}`;
export const saplingHere = (seed, rx, ry) => Math.abs(rx) + Math.abs(ry) >= ASCENDANCY.minRing && (hashSeed(`${seed}:sapling-dais:v1:${rx}:${ry}`) % 10000) / 10000 < ASCENDANCY.chance;
export const riteSkyway = (seed, rx, ry) => (hashSeed(`${seed}:rite-skyway:v1:${rx}:${ry}`) % 1000) / 1000 < ASCENDANCY.skyway;

export function ensureAscendancy(save) {
  const raw = save?.ascendancy, out = {};
  if (raw && typeof raw === "object" && !Array.isArray(raw)) for (const [k, r] of Object.entries(raw).slice(-ASCENDANCY.maxRecords)) {
    if (!/^-?\d+,-?\d+$/.test(k) || !r || typeof r !== "object") continue;
    out[k] = { ...r, tries: Math.max(0, Math.min(ASCENDANCY.tries, Math.floor(Number(r.tries) || 0))), done: r.done === true, risen: r.risen === true, bloom: r.bloom === true };
    if (r.tree !== undefined) { const v = Math.floor(Number(r.tree)); if (Number.isFinite(v) && v > 0) out[k].tree = v; else delete out[k].tree; } // the tree generator the rite raised its tree with (absent: version 14)
  }
  if (save) save.ascendancy = out;
  return save;
}
export function riteRecord(save, rx, ry) { const A = (save.ascendancy ||= {}); return (A[riteKey(rx, ry)] ||= { tries: 0, done: false, risen: false, bloom: false }); }
export const triesLeft = (rec) => Math.max(0, ASCENDANCY.tries - (rec?.tries || 0));
// Seconds between waves `t` s into the rite: from `every[0]` at the start to `every[1]` at the end.
export function waveGap(t) { const [a, b] = ASCENDANCY.waves.every, k = Math.max(0, Math.min(1, t / ASCENDANCY.duration)); return a + (b - a) * k; }
// How hard the rite's creatures are `f` (0–1) into the rite: null while calm, else their blow (share of the Wayfarer's health)
// and their health in the Wayfarer's blows.
export function riteRamp(f) {
  const R = ASCENDANCY.ramp; if (f < R.calm) return null; const k = Math.min(1, (f - R.calm) / (1 - R.calm));
  return { k, share: R.share[0] + (R.share[1] - R.share[0]) * k, hits: R.hits[0] + (R.hits[1] - R.hits[0]) * k };
}

// The Rite's pace (Tim, 2026-12-25: "The Rite of Ascendancy goes too slow. It should look at my level and my weapon damage, my
// stat point allocation, and it should increase the number of enemies being spawned, or the rate they spawn, based on how
// quickly I'm killing them... too easy, or they have too many long stretches without any kind of action"). A rite begun from
// this version on (`this.rite.v`) runs paced; one already burning in a journey saved before keeps the old waves (no `v`).
// - `duration`: a paced rite burns this long (every share below is of it).
// - `rate`: her damage per second as the rite reads it. Before she has fought (and as a floor after), from her build: a blow
//   of her weapon at her level (world-beasts.ts liveBeastReference perHit) x `swing`, her tool's blow (game.ts toolPower) x
//   `tool`, a `spell.damage` spell at her Focus (game.ts spellPower) x `spell.rate`, and her stat points as the beasts read
//   them (stages.ts beastThreatReference hit at statPointTotal) x `points`; the largest, never under `min`. While she fights,
//   what the rite's creatures actually lose a second (averaged over `window` s of fighting) is trusted over `trust` s, never
//   under `floor` of the build's rate nor past `ceil` times it. It is her rate on one creature: what they all lose, over how
//   many she strikes at once (averaged likewise), so a sweeping build is not met with creatures as tough as the whole pack.
// - `hp`: each creature's health is `secs` (start -> end of the rite) of that rate, x `rankHits` for a champion or a rare, x the
//   ring's health tier (stages.ts beastHealthTier: farther from the Refuge, tougher); never weaker than it came. `calm`: the
//   first share of the rite keeps the country's own creatures as they are.
// - `alive`: how many of the rite's creatures it keeps on her (start -> end), x her `tempo`, never past `cap`. When the living
//   fall to `refill.below` of that (or none are left) the next wave comes `refill.after` s later; otherwise one comes every
//   `every` s (start -> end) while fewer than the target live. A wave tops the living up to the target, in packs of
//   `pack` (+`sizeUp` by the end), each `distance` tiles off (just past the screen's edge).
// - `tempo`: how fast she clears a wave (`clear` s is par): par -> 1, faster -> up to `max`, slower -> down to `min`, moved
//   `blend` of the way each wave (and a wave still standing past par at a timed wave slows it). A fast clear brings the next wave
//   sooner (the refill) and bigger (the target).
// - `ease`: struggling (health under `low`, or `hurt` of her health lost in the last `window` s) the rite backs off a little:
//   its next waves `size` of the target and their creatures `scale` of their health and blow, and its tempo cannot rise.
// - `share`: their blow, a share of her health past her guard (start -> end), as ASCENDANCY.ramp's; `nativeUp` likewise.
export const RITE_PACE = {
  version: 2,
  duration: 240, // s (Tim, 2026-12-25: four minutes, now that it is dense; a rite begun before keeps ASCENDANCY.duration)
  grace: 1.5, // s before the first wave (was ASCENDANCY.grace 4)
  calm: .04,
  rate: { swing: 1.2, tool: .8, spell: { damage: 12, rate: .5 }, points: .5, min: 12, floor: .6, ceil: 12, window: 6, trust: 8 },
  hp: { secs: [.9, 3.3], // 2026-12-25 ("the fight should get stronger"): +10% on .8 → 3
    rankHits: { champion: 2, rare: 3.5 } },
  share: [.055, .22], nativeUp: 1.5, // +10% on .05 → .2
  alive: [8, 20], cap: 30,
  every: [12, 6],
  refill: { below: .35, after: 1 },
  pack: [3, 5], sizeUp: 2, distance: [7, 10], perWave: 18, packsMax: 6,
  tempo: { clear: 9, min: .75, max: 2, blend: .5 },
  ease: { low: .35, hurt: .45, window: 6, size: .7, scale: .85 },
  messages: { dais: "A strange tree, wrong at the edges, motes of violet light rising from it. Touch it to begin the Rite of Ascendancy: survive four minutes here, and something will rise." },
};
// How long a rite burns: an ascent (v4) RITE_ASCENT.duration, a paced one (`v`) RITE_PACE.duration, one begun before ASCENDANCY.duration (s).
export const riteDuration = (R) => (R && Number(R.v) >= RITE_ASCENT.version ? RITE_ASCENT.duration : R && Number(R.v) >= RITE_PACE.version ? RITE_PACE.duration : ASCENDANCY.duration); // v4: RITE_ASCENT.duration (three minutes)
const lerp = (a, b, k) => a + (b - a) * Math.max(0, Math.min(1, k));
// The build's damage rate (RITE_PACE.rate): `perHit` her weapon's blow, `tool` her tool's, `spell` a reference spell's at her Focus,
// `pointsHit` the average build's blow at her stat points (all optional numbers).
export function riteGearRate({ perHit = 0, tool = 0, spell = 0, pointsHit = 0 } = {}) {
  const T = RITE_PACE.rate, n = (v) => Math.max(0, Number(v) || 0);
  return Math.max(T.min, n(perHit) * T.swing, n(tool) * T.tool, n(spell) * T.spell.rate, n(pointsHit) * T.points);
}
// The rate the rite reads: the build's until she has fought `trust` s, then what she actually deals, held between floor and ceil.
export function riteRate(gear, measured, fought) {
  const T = RITE_PACE.rate, g = Math.max(T.min, Number(gear) || 0), m = Math.max(0, Number(measured) || 0), w = Math.max(0, Math.min(1, (Number(fought) || 0) / T.trust));
  return Math.max(g * T.floor, Math.min(g * T.ceil, g * (1 - w) + m * w));
}
// How many of the rite's creatures it keeps on her `f` (0–1) into the rite, at `tempo`, eased or not.
export function riteTarget(f, tempo = 1, eased = false) {
  const P = RITE_PACE; return Math.max(2, Math.min(P.cap, Math.round(lerp(P.alive[0], P.alive[1], f) * Math.max(P.tempo.min, Math.min(P.tempo.max, Number(tempo) || 1)) * (eased ? P.ease.size : 1))));
}
// The tempo after a wave cleared in `clearT` s (RITE_PACE.tempo).
export function riteTempo(prev, clearT) {
  const T = RITE_PACE.tempo, c = Math.max(.25, Number(clearT) || T.clear), want = Math.max(T.min, Math.min(T.max, T.clear / c)), p = Number(prev) || 1;
  return Math.max(T.min, Math.min(T.max, p + (want - p) * T.blend));
}
// Seconds between timed waves `f` into the rite.
export const ritePaceGap = (f) => lerp(RITE_PACE.every[0], RITE_PACE.every[1], f);
// A paced creature `f` into the rite: null while calm, else its health (from `rate`, its rank and the ring's `tier`) and its blow's share.
export function ritePaceFoe(f, rate, rank = null, tier = 1, eased = false) {
  const P = RITE_PACE; if (f < P.calm) return null; const k = Math.min(1, (f - P.calm) / (1 - P.calm)), e = eased ? P.ease.scale : 1;
  return { k, hp: Math.max(1, Math.round(rate * lerp(P.hp.secs[0], P.hp.secs[1], k) * (P.hp.rankHits[rank] || 1) * Math.max(1, Number(tier) || 1) * e)), share: lerp(P.share[0], P.share[1], k) * e };
}
// Is she struggling: health under `low` of her max, or `hurt` of it lost lately (RITE_PACE.ease)?
export const riteStruggling = (hp, maxHp, hurt) => { const m = Math.max(1, Number(maxHp) || 1); return (Number(hp) || 0) < m * RITE_PACE.ease.low || (Number(hurt) || 0) > m * RITE_PACE.ease.hurt; };
// Each creature's last-seen health for the rite's damage rate (a WeakMap: nothing is written onto foes, so nothing reaches saves).
const RITE_SEEN = new WeakMap();
// A creature the rite has just sent, seen at once (so a blow that fells it before the next frame still counts).
export const riteSeen = (e, stamp) => { if (e && typeof e === "object") RITE_SEEN.set(e, { hp: Math.max(0, Number(e.hp) || 0), stamp }); };
// What the rite's creatures lost since the last frame (`stamp` changes each frame; one small record a creature, made once).
export function riteLost(enemies, stamp) {
  let lost = 0, alive = 0, hit = 0, slots = 0, kin = 0, groups = 0;
  for (const e of enemies || []) { if (!e || !e.riteFoe) continue; const hp = e.dead ? 0 : Math.max(0, Number(e.hp) || 0); if (!e.dead && hp > 0) { alive++; slots += Math.max(1, Number(e.riteSlots) || 1); if (e.riteKin) { kin++; groups += Math.max(0, Math.min(1, Number(e.riteKinShare) || 1)); } } // RITE_KIN: a kin body counts its slots, and its share of its group
    const r = RITE_SEEN.get(e); if (!r) { RITE_SEEN.set(e, { hp, stamp }); continue; }
    if (r.stamp === stamp - 1 && r.hp > hp) { lost += r.hp - hp; hit++; } // seen last frame: what it lost since (else a fresh baseline)
    r.hp = hp; r.stamp = stamp; }
  return { lost, alive, hit, slots, kin, groups: Math.ceil(groups - 1e-9) };
}

// The Rite's kin and its ramp (Tim, 2026-12-26: "the Foundry Bailiffs, the crabs, they can start coming in, lower in other waves:
// those other monsters that are strong, like world monsters, but not world-boss level... maybe even weaker versions of the Augerjaw,
// the fleshy Mire Croc, the Bailiffs, the lemurs... And it should push past where you are... the monster difficulty should push to
// where you are pretty quickly, and then push past where you are by the end, so you're actually challenged at the end"; and from the
// Bonewild: strength from his stat points, not fitted to his health). A rite begun from this version on (`this.rite.v` 3) keeps
// RITE_PACE's length, pace, targets, tempo and easing, but its creatures' strength and roster are these; a rite already burning in a
// journey saved before keeps its own (`v` 2: RITE_PACE.hp and .share; no `v`: ASCENDANCY.waves).
// - Strength: `parity` is a rite creature at her level, read from her stat points as the world beasts read them (stages.ts
//   beastThreatReference(statPointTotal): the AVERAGE build at that total; never her health, guard, weapon, level or the ring): its
//   health `hpSecs` of that build's sustained damage (the reference's `strike`), its blow `blow` of that build's toughness (the
//   reference's hp past its guard, so a parity blow takes `blow` of an average build's health; her own defences then apply as to any
//   foe). Each creature is parity x `riteKinRamp(f)` (x `rankHits` for a champion or a rare; x RITE_PACE.ease.scale while she struggles).
// - `ramp` (f: the share of the rite burnt): `start` of parity at the first wave, rising straight to parity (1) at `parityAt`, then
//   straight on to `end` at the last moment. `calm`: none (the first wave is already near her).
// - `cap` (Tim, 2026-12-26: "we can have a safety cap... for the weaker builds"): stat points stay the basis, but an ordinary creature's
//   health is never past `hpSecs` of her own damage rate (riteKinRate: RITE_PACE's measure of what the rite's creatures lose a second,
//   all she strikes together, as `this.rite` keeps it, never under `floor` of her build's estimate, game.ts riteGear. Not v2's share for
//   one creature: a sweeping build hits many at once, and its crowd falls as fast). Until she has fought RITE_PACE.rate.trust s there
//   is no reading and no health cap (her build's estimate reads a spell-and-glyph build at a fiftieth of what it deals, so it would cap
//   her first waves for nothing); the frame the reading arrives, the creatures standing are trimmed to it once (riteKinTrim), their
//   wounds kept as a share. Nor its blow past `blowShare` of her own effective health (her health past
//   her guard). Both are taken before a rank's or a kin kind's factor, so a champion or a crab stays that much above its fellows. A
//   build at or above the reference never meets either (its rate is many times parity's hpSecs; its health holds the blow).
// - `kin`: a group of the notable creatures joins a wave from wave `from` on, while fewer than the `schedule` row's `groups` of them
//   stand ([from wave, from share of the rite, groups, chance]: the last row reached rules) and never past `bodies` of their bodies
//   alive; a wave brings at most one group, on the row's `chance` of the waves it may. Each kind: `weight` (its share of the draw), `bodies` (how many come: the Bailiffs as their trio, the lemurs as a
//   band), `slots` (what each body counts for against the wave's target, so the crowd stays the same size in effort), and `hp` and
//   `damage` (x an ordinary creature's at that moment: weaker than their open-world selves, which a world beast's power sets).
//   `spread`: tiles between a group's bodies. Their kills pay as any rite creature's (marks, experience and drops); they are never
//   noted as felled (save.bruisers, save.crocs, save.landCrab, save.lemurs) and teach no Echo (game.ts defeatEnemy, riteKinHold).
export const RITE_KIN = Object.freeze({
  version: 3,
  calm: 0,
  parity: Object.freeze({ hpSecs: 2, blow: .12 }),
  ramp: Object.freeze({ start: .85, parityAt: 1 / 3, end: 1.5 }),
  rankHits: Object.freeze({ champion: 2, rare: 3.5 }),
  cap: Object.freeze({ hpSecs: 1.25, blowShare: .4 }),
  kin: Object.freeze({
    from: 3, bodies: 7, spread: 1.8, // bodies 7 (was 5): three groups late; each body counts 2-4 slots of the target, so the crowd is fewer actors, not more
    schedule: Object.freeze([Object.freeze([3, 0, 1, .6]), Object.freeze([3, .45, 2, .7]), Object.freeze([3, 2 / 3, 3, .8])]), // one group from wave 3, two from the middle, three in the last third
    kinds: Object.freeze({
      bailiffs: Object.freeze({ weight: 3, kinds: Object.freeze(["bruiserScreen", "bruiserSkull", "bruiserCone"]), bodies: 3, slots: 2, hp: 2.5, damage: 1.15, tune: "bruiser" }),
      landCrab: Object.freeze({ weight: 2, kinds: Object.freeze(["landCrab"]), bodies: 1, slots: 4, hp: 4, damage: 1.25, tune: "crab" }),
      augerjaw: Object.freeze({ weight: 2, kinds: Object.freeze(["ironCroc"]), bodies: 1, slots: 4, hp: 3.5, damage: 1.25, tune: "croc" }),
      loamwake: Object.freeze({ weight: 2, kinds: Object.freeze(["mireCroc"]), bodies: 1, slots: 4, hp: 3.5, damage: 1.2, tune: "croc" }),
      lemurs: Object.freeze({ weight: 3, kinds: Object.freeze(["lemur"]), bodies: 3, slots: 1, hp: 1.2, damage: .9, tune: "lemur" }),
    }),
    // never drawn into the ordinary packs (the kin's own kinds, the Bailiffs' sentry, the crab's Mushroom Guys)
    notInPacks: Object.freeze(["bruiserScreen", "bruiserSkull", "bruiserCone", "bruiserTurret", "landCrab", "mushroomGuy", "ironCroc", "mireCroc", "lemur"]),
  }),
});
// How far past parity the rite's creatures are `f` (0–1) into the rite (RITE_KIN.ramp): start → 1 by parityAt → end.
export function riteKinRamp(f) {
  const R = RITE_KIN.ramp, k = Math.max(0, Math.min(1, Number(f) || 0));
  return k <= R.parityAt ? R.start + (1 - R.start) * (k / R.parityAt) : 1 + (R.end - 1) * ((k - R.parityAt) / (1 - R.parityAt));
}
// A creature `f` into a rite at version 3: `ref` the average build at her stat points (stages.ts beastThreatReference), `rank` its
// rank, `mult` { hp, damage } a kin kind's factors, `her` { rate, effHp } (RITE_KIN.cap: her damage rate on one creature and her health
// past her guard; absent, no cap). Its health and its blow (before her defences), the ramp's multiplier, and whether a cap held it.
export function riteKinFoe(f, ref, rank = null, eased = false, mult = null, her = null) {
  const P = RITE_KIN.parity, C = RITE_KIN.cap, m = riteKinRamp(f), e = eased ? RITE_PACE.ease.scale : 1, r = RITE_KIN.rankHits[rank] || 1;
  const strike = Math.max(1, Number(ref?.strike) || 1), tough = Math.max(1, Number(ref?.toughness) || 1);
  let hp = strike * P.hpSecs * m, blow = tough * P.blow * m, capped = false;
  const rate = Number(her?.rate), eff = Number(her?.effHp);
  if (rate > 0 && hp > rate * C.hpSecs) { hp = rate * C.hpSecs; capped = true; }
  if (eff > 0 && blow > eff * C.blowShare) { blow = eff * C.blowShare; capped = true; }
  return { m, capped, hp: Math.max(1, Math.round(hp * r * e * (Number(mult?.hp) || 1))), blow: Math.max(1, Math.round(blow * e * (Number(mult?.damage) || 1))) };
}
// Her damage rate as RITE_KIN.cap reads it: `gear` her build's (game.ts riteGear), `R` the rite (its `rate`, `rateW`, `fought`).
export function riteKinRate(gear, R) {
  const T = RITE_PACE.rate; if (!((Number(R?.fought) || 0) >= T.trust)) return null; // no reading yet
  const g = Math.max(T.min, Number(gear) || 0), m = Number(R?.rateW) > 1e-9 ? Math.max(0, Number(R.rate) || 0) / R.rateW : 0;
  return Math.max(g * T.floor, m);
}
// A standing creature trimmed to the health cap once her rate is read (`rate`; `e.riteCapK` its rank's and kind's factor, set when it
// came). Its wounds are kept as a share; never below `e.riteFloor` (RITE_ASCENT: its world self, set when it came). True when it was trimmed.
export function riteKinTrim(e, rate) {
  const cap = Math.max(1, Math.round(Number(rate) * RITE_KIN.cap.hpSecs * (Number(e?.riteCapK) || 1)), Math.round(Number(e?.riteFloor) || 0)); if (!e || !(rate > 0) || !(e.maxHp > cap)) return false;
  const share = Math.max(0, Math.min(1, (Number(e.hp) || 0) / e.maxHp)); e.maxHp = cap; e.hp = Math.max(1, Math.round(cap * share)); return true;
}
// The schedule's row for wave `n`, `f` (0–1) into the rite (RITE_KIN.kin.schedule; null before `from`).
export function riteKinRow(n, f = 0) { let row = null; for (const q of RITE_KIN.kin.schedule) if (n >= q[0] && (Number(f) || 0) >= q[1]) row = q; return n >= RITE_KIN.kin.from ? row : null; }
// The most kin groups that may stand at wave `n`, `f` into the rite.
export const riteKinGroups = (n, f = 0) => riteKinRow(n, f)?.[2] || 0;
// The kin group wave `n` of the rite at `key` brings, `f` into it, or null: `groups` and `bodies` how many of each stand now. Pure.
export function riteKinPick(seed, key, n, groups, bodies, f = 0) {
  const K = RITE_KIN.kin, row = riteKinRow(n, f); if (!row || groups >= row[2]) return null;
  const h = hashSeed(`${seed}:rite-kin:v${RITE_KIN.version}:${key}:${n}`); if ((h % 1000) / 1000 >= row[3]) return null;
  const room = K.bodies - bodies, rows = Object.entries(K.kinds).filter(([, k]) => k.bodies <= room); if (!rows.length) return null;
  const total = rows.reduce((a, [, k]) => a + k.weight, 0); let roll = (h >>> 10) % total;
  for (const [id, k] of rows) { if (roll < k.weight) return id; roll -= k.weight; }
  return rows[rows.length - 1][0];
}
// A rite kin falls (game.ts defeatEnemy): the felled-creature records its hooks write (save.bruisers, save.crocs, save.landCrab,
// save.lemurs) and the Echoes they may teach are put back as they were, so a rite's kin never stands in for the open world's (whose
// records are kept to a length: a rite's would push real ones out) and pays as a rite creature only. Returns the putting back.
const KIN_RECORDS = Object.freeze([["bruisers", "slain"], ["bruisers", "paid"], ["crocs", "slain"], ["landCrab", "slain"], ["lemurs", "slain"], ["lemurs", "paid"]]);
export function riteKinHold(save) {
  if (!save || typeof save !== "object") return () => {};
  const had = KIN_RECORDS.map(([r, k]) => { const o = save[r]; return o && typeof o === "object" ? [true, Array.isArray(o[k]) ? o[k].slice() : o[k]] : [false]; });
  const echoes = save.echoes?.owned && typeof save.echoes.owned === "object" ? { ...save.echoes.owned } : null;
  return () => {
    KIN_RECORDS.forEach(([r, k], i) => { const [was, v] = had[i]; if (!was) { delete save[r]; return; } if (save[r] && typeof save[r] === "object") { if (v === undefined) delete save[r][k]; else save[r][k] = v; } });
    if (echoes && save.echoes?.owned) { for (const id of Object.keys(save.echoes.owned)) if (!Object.hasOwn(echoes, id)) delete save.echoes.owned[id]; Object.assign(save.echoes.owned, echoes); }
  };
}

// The Rite's ascent (Tim, 2026-12-27: "sometimes it just takes too long to finish the Rite of Ascendancy... I could probably be killing
// more, stronger monsters"; the creatures "start with whatever you are, and the world level... it'll do that as rapidly as possible, it
// doesn't have to wait for the 4 minutes... after you get to the 1.5 marker the ascendancy will be over and you can start the tree, and the
// monsters will stop coming... if you don't raise the tree the monsters just keep coming... raising in difficulty until the 4 minute mark,
// and then a world beast will spawn"). A rite begun from this version on (`this.rite.v` 4) keeps RITE_PACE's pace and RITE_KIN's kin and
// caps, but its strength and its end are these; a rite already burning in a journey saved before keeps its own (v 3, 2 or none).
// - Strength `s` (shown as ×1.32): every creature is `s` times the higher of its world self and its parity. The world self is what the open
//   world fields here (its kind's own vitals through the section's regional threat and the Threat Sigil: game.ts scaleToRegion; the kin take
//   `worldKinds`' average there), x `world`; the parity is RITE_KIN.parity at her stat points, held by RITE_KIN.cap as v3's (so a build under
//   the reference meets the same safety). Rank and kin factors and the easing apply on top, as in v3. It starts at `start`.
// - The ramp is driven by kills: each creature felled adds `perKill` x its weight (1, a champion or a rare its RITE_KIN.rankHits, a kin body
//   its slots). It never lags `floorSecs`' straight climb from `start` to `target` (so a slow build is fed by the time v3 ended, never later).
// - At `target` the fire is fed: the rite is done (the strange tree burns to ashes, its rite's record done, as v3's end), and the waves go on
//   at full pace while she chooses. Touch the ashes and the tree rises: the fire sinks, the rite's creatures go. Fell or leave (the sigil)
//   and the rite is over, its reward kept. Fight on and `s` keeps rising (`past`: `perKill` a weight felled and `perSec`), unbounded; the
//   safety caps grow with it (x s / target, a blow at most `blowCeil` of her effective health).
// - At `duration` s (three minutes, Tim 2026-12-27; v3 burned RITE_PACE's four), fed before it, the waves stop and one world beast comes (`beast`): picked by the rite's seed
//   from those that may roam here and hold no hunt (never `beast.not` for a rite begun from `beast.version` 5
//   on: the Gnomon, the Crimson Tyrant, the Doom Chaser, the Psychic Crystal and the Void Walker; a rite begun before keeps `notV4`), tuned as a world beast here (world-beasts.ts
//   tuneWorldBeast, its regional ramp), then x `1 + (s / target - 1) x hp` health and `... x damage` blows. It pays as any world beast; when it
//   falls the rite is over. Fed only in its last `beast.lead` s (the floor's end), no beast: the rite simply ends, as v3's.
// - The pace (targets, gaps, the kin's schedule) reads the larger of the time's share and the ascent's share (`s` from start to target).
export const RITE_ASCENT = Object.freeze({
  version: 4,
  start: 1, target: 1.5,
  perKill: .012, floorSecs: 180, duration: 180, // Tim, 2026-12-27: "let's reduce the ascendancy to 3 minutes... so it's pretty quick" (was four, as v3)
  past: Object.freeze({ perKill: .012, perSec: .5 / 180 }),
  world: 1, worldKinds: ASCENDANCY.fallback,
  blowCeil: .8,
  beast: Object.freeze({ hp: .5, damage: .5, lead: 20, // lead: fed at least this many s before the three minutes, or no beast comes (no time to choose)
    // The list a rite reads is fixed when it begins (`this.rite.bv`, kept through a reload; riteBeastNot): a rite begun from `version` on
    // keeps `not` (Tim, 2026-12-29: "All those creatures can be summoned in the Rites of Ascendancy... The only beast that can't be summoned
    // probably is the Questing Beast", which is no world beast and never in the pick; then: "We can leave out the Gnomon, the Crimson Tyrant,
    // the Doom Chaser, the Psychic Crystal and the Void Walker"); one begun before (no `bv`) keeps `notV4`, the list it was begun under.
    // `joins`: beasts that joined later, each called only by a rite begun from the list version given (`R.bv`), so a rite begun before
    // picks exactly as it did (the Elderthorn, 2027-01-01: rites from bv 6). `current`: the list version a rite begun now carries.
    joins: Object.freeze({ elderthorn: 6 }), current: 6,
    version: 5,
    not: Object.freeze(["gnomon", "crimsonTyrant", "doomChaser", "psychicCrystal", "voidWalker"]),
    notV4: Object.freeze(["wildStego", "spinoRex", "earthApato", "pachy", "ankylo", "machineQueen", "kingCobra", "sunTitan", "mimicEye", "skyWhale", "greatOctopus", "unfolder", "belfry", "gnomon", "lodestarKeel", "errata", "stormwheel", "astralWorm", "voidWalker", "crimsonTyrant", "gnashmane"]) }),
  messages: Object.freeze({
    dais: "A strange tree, wrong at the edges, motes of violet light rising from it. Touch it to begin the Rite of Ascendancy: feed its fire with the creatures you fell, as fast as you can within three minutes, and something will rise.",
    begin: "The Rite of Ascendancy begins. The strange tree catches fire, and fire rises round the edges of the land: feed it with every creature you fell until it burns at ×1.50.",
    fed: "The fire is fed: raise the tree to end the rite, or keep fighting.",
    beast: (name, s) => `${name} answers the rite's fire, at ${s}. Fell it, or touch the ashes to end the rite.`,
    raised: "The fire sinks into the ashes and the rite's creatures withdraw.",
    fell: "You fell, but the fire was already fed: the rite is done. Its ashes wait for you.",
    left: "The fire was already fed: the rite is done. Its ashes wait for you.",
    slain: "The beast falls. The rite's fire sinks into the ashes: touch them.",
    gone: "The rite's fire sinks into the ashes: touch them.",
  }),
});
// The strength as the rite shows it ("×1.32").
export const riteStrengthText = (s) => `×${(Math.max(0, Number(s) || 0)).toFixed(2)}`;
// The floor of the ascent `t` s into the rite: a straight climb from `start` to `target` over `floorSecs`.
export function riteAscentFloor(t) { const A = RITE_ASCENT; return A.start + (A.target - A.start) * Math.max(0, Math.min(1, (Number(t) || 0) / A.floorSecs)); }
// The strength after a frame: `s` before, `felled` the weight felled this frame, `t` s into the rite, `dt` the frame, `fed` whether it is fed.
export function riteAscentStep(s, felled, t, dt, fed) {
  const A = RITE_ASCENT, w = Math.max(0, Number(felled) || 0), now = Math.max(A.start, Number(s) || A.start);
  if (fed) return now + w * A.past.perKill + Math.max(0, Number(dt) || 0) * A.past.perSec;
  return Math.min(A.target, Math.max(now + w * A.perKill, riteAscentFloor(t)));
}
// The pace's share (RITE_PACE's targets and gaps, RITE_KIN's schedule): the larger of the time's and the ascent's.
export function riteAscentShare(f, s, fed) { const A = RITE_ASCENT; return fed ? 1 : Math.max(0, Math.min(1, Math.max(Number(f) || 0, ((Number(s) || A.start) - A.start) / (A.target - A.start)))); }
// A creature at strength `s` (v4): `ref` the average build at her stat points, `world` { hp, damage } its world self here, `rank`, `eased`,
// `mult` a kin kind's factors, `her` { rate, effHp } (RITE_KIN.cap; absent, no cap). Its health and its blow, and whether the world set them.
export function riteAscentFoe(s, ref, world, rank = null, eased = false, mult = null, her = null) {
  const A = RITE_ASCENT, P = RITE_KIN.parity, C = RITE_KIN.cap, m = Math.max(0, Number(s) || A.start), k = Math.max(1, m / A.target), e = eased ? RITE_PACE.ease.scale : 1, r = RITE_KIN.rankHits[rank] || 1;
  const strike = Math.max(1, Number(ref?.strike) || 1), tough = Math.max(1, Number(ref?.toughness) || 1);
  let hp = strike * P.hpSecs * m, blow = tough * P.blow * m, capped = false;
  const rate = Number(her?.rate), eff = Number(her?.effHp);
  if (rate > 0 && hp > rate * C.hpSecs * k) { hp = rate * C.hpSecs * k; capped = true; }
  if (eff > 0 && blow > eff * Math.min(A.blowCeil, C.blowShare * k)) { blow = eff * Math.min(A.blowCeil, C.blowShare * k); capped = true; }
  const wHp = Math.max(0, Number(world?.hp) || 0) * A.world * m, wBlow = Math.max(0, Number(world?.damage) || 0) * A.world * m;
  return { s: m, capped, world: wHp > hp, floor: Math.round(wHp * r * e * (Number(mult?.hp) || 1)),
    hp: Math.max(1, Math.round(Math.max(hp, wHp) * r * e * (Number(mult?.hp) || 1))), blow: Math.max(1, Math.round(Math.max(blow, wBlow) * e * (Number(mult?.damage) || 1))) };
}
// The world beast's factors at strength `s`.
export function riteBeastScale(s) { const B = RITE_ASCENT.beast, k = Math.max(0, (Math.max(0, Number(s) || 0) / RITE_ASCENT.target) - 1); return { hp: 1 + k * B.hp, damage: 1 + k * B.damage }; }
// The beasts rite `R` never calls: `not` for one begun from RITE_ASCENT.beast.version on (`R.bv`), else `notV4`.
// Whether rite `R` may call beast `id` by its list version (`joins`: a beast that joined after the rite began is never its).
export const riteBeastJoined = (R, id) => (Number(R?.bv) || 0) >= (RITE_ASCENT.beast.joins[id] || 0);
export const riteBeastNot = (R) => (Number(R?.bv) >= RITE_ASCENT.beast.version ? RITE_ASCENT.beast.not : RITE_ASCENT.beast.notV4);
// The beast the rite at `key` calls on attempt `n`: from the first of `tiers` (lists of beast ids, best first) with any in it, never one of
// `not` (riteBeastNot; the current list if none is given). Pure. The hash is the same for either list.
export function riteBeastPick(seed, key, n, tiers, not = RITE_ASCENT.beast.not) {
  for (const ids of tiers || []) { const list = (ids || []).filter((id) => !not.includes(id)); if (list.length) return list[hashSeed(`${seed}:rite-beast:v${RITE_ASCENT.version}:${key}:${n}`) % list.length]; }
  return null;
}
