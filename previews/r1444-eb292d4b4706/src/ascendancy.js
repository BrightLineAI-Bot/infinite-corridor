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
import { hashSeed } from "./random.js?v=r1444-eb292d4b4706";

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
// How long a rite burns: a paced one (`v`) RITE_PACE.duration, one begun before ASCENDANCY.duration (s).
export const riteDuration = (R) => (R && Number(R.v) >= RITE_PACE.version ? RITE_PACE.duration : ASCENDANCY.duration);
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
  let lost = 0, alive = 0, hit = 0;
  for (const e of enemies || []) { if (!e || !e.riteFoe) continue; const hp = e.dead ? 0 : Math.max(0, Number(e.hp) || 0); if (!e.dead && hp > 0) alive++;
    const r = RITE_SEEN.get(e); if (!r) { RITE_SEEN.set(e, { hp, stamp }); continue; }
    if (r.stamp === stamp - 1 && r.hp > hp) { lost += r.hp - hp; hit++; } // seen last frame: what it lost since (else a fresh baseline)
    r.hp = hp; r.stamp = stamp; }
  return { lost, alive, hit };
}
