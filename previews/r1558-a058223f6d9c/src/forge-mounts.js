// The Boss Forge's mounts (phase 3, 2026-12-29; Tim approved the pair: the Wallwright's mount from the Forge after 5 kills, the
// Lodestar Keel's after 4). Sela builds them at the Boss Forge (boss-forge.ts FORGE_RECIPES 'hodback', 'little-keel'); each goes into
// the stable for good (beast-mounts.ts FORGED_MOUNT_IDS: no riding clock, never let go, outside the stable's three) and is called and
// ridden as every caught mount is (hold Act). Where it may go: the open world only (beast-mounts.ts MOUNT_PLACES; Tim,
// 2026-12-29: no mounts in the dungeon), and Beastmaster keeps it (BEASTMASTER.mounts). Both are sidegrades: they walk and jump at the low end of the caught
// mounts (MOUNT_BEASTS speed / jump) and every blow is at or under the Triceratops's (tests/boss-forge-3.test.ts holds it; the Lynx
// Engine, tests/beast-rewards.test.ts).
//
//   HODBACK (the Wallwright's Mortar Keystones): a small stocky mason-beast, a squat grey-brown body on four short thick legs, a flat
//   trowel-blade snout and a lamp-bead eye (an original design that echoes the Wallwright's mortar-box look, never its beetle). On its
//   back (Tim, 2026-12-29: "like you're riding in a tank... only your head pokes above") the hod is an armoured mortar turret: a squat
//   hod-shaped hull, a short mortar barrel along her heading and a round hatch ring she sits down in, her head and shoulders above it.
//   Slots B, C and D while riding:
//     B Trowel Smack   a short swing of the snout's trowel in front: every foe within `range` and `arc`, a short stun, a knock (never a boss).
//     C Lay Course     `blocks` stone blocks, `level` high (one: she hops it, foes must go round), across her way `ahead` tiles in front,
//                      for `life` s. Each cell is a tile the Wallwright may build on (wallwright-hooks.ts wallCellOk: never a door,
//                      doorway, stair, chest, hazard or anyone's feet) and never beside a door or doorway (`doorGap`), and the path
//                      check runs (wallwright.ts wallBuildOk): it never shuts her in, never cuts her from the way out she had, never
//                      leaves her less room. A course that fails is trimmed from its ends to `min` blocks, else refused (nothing spent).
//                      Breakable (Tim, 2026-12-29: "foes can break the Hodback's walls"): each block holds `block.hp` of her maximum
//                      health. A foe's blow or shot that the stone stands between takes that block's health instead of hers (as her own
//                      builds take a blow: building.ts buildBetween), and her own Trowel Smack or Ramp Hop that reaches a block chips it
//                      by `block.self` of the blow; at nothing the block drops (and is dropped from the saved course).
//     D Mortar Lob     one shell over walls onto the aim's landing (hod-mortar.ts lobShell: the Hod Mortar's own pool, marked landing),
//                      bursting for `damage` within `radius`. No shell spent. It leaves the turret's barrel (`muzzle`: tiles along the
//                      aim and up), and while it fires the turret is turned to the aim (FORGE_POSE.ax / ay: the Close View's heading).
//     Jump: Ramp Hop   a short hop (MOUNT_BEASTS.hodback.jump) whose landing thumps foes within `range`.
//   LYNX ENGINE (2026-12-29; Gnashmane's Quills, Lumenlynx's Fur, the Stalker's Silver and the Questing Beast's Horn, after kills of all
//   four, boss-forge.ts `killsBy`): a lean mechanical lynx, an original clockwork design: a long riveted brass-and-steel body on four
//   jointed legs with paw pads, a tufted wedge head with a lit violet visor, a quill-crest of white spines down its neck (Gnashmane's), a
//   pale lumen-violet core glowing through its flank vents (Lumenlynx's), a silver tail (the Stalker's) and two ringed horn-prongs on its
//   brow (the Questing Beast's). She sits astride it on a saddle on its back, like a rider on a horse (2026-12-30). Slots B, C
//   and D while riding:
//     B Lightspike Volley `spikes` spikes of light fanned `spread` radians about the aim, each a lane `length` tiles (stopped by walls),
//                      `width` wide; each foe struck once a volley (at most `hits`), a short stagger.
//     C Silver Dash    it dashes `dist` tiles along the aim at `speed` through the collision mover (stopped by a wall), striking each
//                      foe within `hit` of her path once, a stagger. No i-frames: a mount's move dodges nothing.
//     D Quill Shake    a ring of quills `radius` round her: every foe in it struck, a stagger and a knock (never a boss).
//     Jump: Horn Pounce its hop's landing strikes within `range` (the Questing Beast's horn-prongs first).
//   LITTLE KEEL (the Keel's Lode Iron): a small walking citadel: a round stone keep on four stubby buttress legs, a lodestone bead in
//   its gate and a booster cowl under its floor. The rider sits down inside it (Tim, 2026-12-29: "the bottom half of your character is
//   in the tower... just sitting in the tower, the tower moving around"): her lower half hidden in the hollow top, only her torso, arms
//   and head above the crenellated parapet. Slots B, C and D while riding:
//     B Root Lash      roots whip out along the aim `length` tiles (stopped by walls): a blow to each foe touched, rooted `root.ms`
//                      (once per `root.cooldownMs` a foe); a boss or a world beast only slowed.
//     C Lodestone Tug  the nearest foe in `cone` and `range` is hauled `tiles` toward her (stopping `stop` short), through the collision
//                      mover (game.ts moveGrounded), a short stun and a small blow. A boss, elite or world beast is not moved (stunned
//                      only a quarter, as every blow does).
//     D Keel Booster   the drone's booster in small (vehicle-gates.ts DRONE_LIFT, its own fuel): from the ground a press hops and fires
//                      it; in the air it fires at once (as Jump does in the air). Hold D or Jump to climb, at most `levels` over where
//                      it fired, for `fuel` s of thrust; let go and it sinks. The fuel comes back at `recharge` a second off the lift.
//     Jump: Keel Drop  its hop (MOUNT_BEASTS.littleKeel.jump) slams on the landing (after a booster lift too) within `range`.
//     Strider climb    it steps up `climb` height level without a jump (landscape.ts canStep stepUp, as the Strider Rig).
//
// Bounds: no pools of its own beyond one tug, one dash (its struck foes a fixed array of `dash.hits`) and one hop a game (the Lob uses the Hod Mortar's fixed shells); hit loops walk
// game.enemies once; the course's path check is wallBuildOk's capped flood, at most `checks` a press. Nothing allocated per frame.
// SAVE (additive at schema 14; ensureForgedRecord from beast-mounts.ts ensureMounts' stable and boss-forge.ts ensureBossForge): on
// the stable's record of a forged mount, `forged: true`, `cd: { move: s }` (seconds of cooldown left, 0..the move's), `fuel` (the
// Keel's booster, 0..fuel), `hop` ('ramp' | 'drop' | null: a hop under way, so a reload mid-hop still lands it), `course` (null or
// { at: "rx,ry" (outdoors) | "in:<area state id>" (indoors), cells: [[x, y]...], hp: [0..1 per cell], left: s }: a course standing, laid
// again where it stood on the next frame after a load; `hp` each block's health left as a share of its whole, a broken block gone from
// `cells` and `hp` together; a record with no `hp` reads as whole).
// The lift itself is the drone's (game.droneLift with `keel: true`), saved in playerRuntime.droneLift as every lift. A death clears
// every clock, refills the fuel and takes the course down. The clocks run on frame time: a pause stops them exactly.
import { MOUNT_BEASTS, FORGED_MOUNT_IDS, forgedMount, ridingMount, ensureMounts, stableMount, TRICERATOPS_ATTACKS } from "./beast-mounts.js?v=r1558-a058223f6d9c";
import { wallBuildOk } from "./wallwright.js?v=r1558-a058223f6d9c";
import { wallWorld } from "./wallwright-hooks.js?v=r1558-a058223f6d9c";
import { touchBuildVisuals } from "./building.js?v=r1558-a058223f6d9c";
import { lobShell } from "./hod-mortar.js?v=r1558-a058223f6d9c";

const f = Object.freeze;
export const FORGE_MOUNTS = f({
  v: 1,
  hodback: f({ id: "hodback", recipe: "hodback", name: "Hodback", boss: "wallwright",
    text: "A small stocky mason-beast with a hod of wet mortar for a back. It smacks with its trowel snout, lays a short course of stone across your way, and lobs mortar over walls.",
    controls: f({ spell: "smack", spell2: "course", spell3: "lob" }), jump: "ramp", climb: 0,
    moves: f({
      smack: f({ id: "smack", name: "Trowel Smack", cooldown: .8, range: 1.9, arc: 100, damage: 22, stun: .25, knock: .45 }),
      course: f({ id: "course", name: "Lay Course", cooldown: 6, blocks: 3, min: 2, ahead: 1.7, level: 1, life: 8, doorGap: 1, checks: 3,
        block: f({ hp: .3, self: .5, step: .25 }) }), // a block: `hp` of her maximum health; her own blows chip it by `self` of theirs; `step`: the line test's stride (tiles)
      lob: f({ id: "lob", name: "Mortar Lob", cooldown: 3.5, damage: 20, radius: 1.4, stun: .3, knock: .4, muzzle: f({ forward: .8, height: 1.12 }) }),
      ramp: f({ id: "ramp", name: "Ramp Hop", range: 1.6, damage: 12, stun: .2 }),
    }),
    view: f({ hide: "#7d6f60", hideDark: "#4f453b", belly: "#a89886", hod: "#6b4a2c", hodRim: "#3c2a19", mortar: "#cfc6b4", trowel: "#9aa3ac", trowelEdge: "#e6ecf0", eye: "#ffcf6a", foot: "#3a322b", strap: "#5a3a22",
      plate: "#6f665a", plateLit: "#958a7a", barrel: "#3d3a36", bore: "#141210", hatch: "#2b2622", rivet: "#c9b89a",
      shell: "#5a4b3a", shellLit: "#a8936f", leg: "#3f362e", wing: "#e9dcbc" }), // shell..wing: the Close View beetle (forge-mounts-view.ts)
    // where she sits (both views; world tiles over the feet, the Hodback drawn at `size`, 2026-12-29: "slightly bigger, a little more
    // proportionate"): her feet at MOUNT_BEASTS.hodback.seat, drawn only above `clip` (her head and shoulders over the hatch ring,
    // `hatch` its top). The Close View card (Tim: "you can still see the character's feet... she should be seated"): her feet at
    // `cardSeat`, cut at `card`, at least `legs` over them (her legs and hips never painted) and never over the rim (no gap under her
    // from a low camera); `wall`: the hatch ring's radius, whose near side hides the card under it. `hip`: the Close View hero's
    // hips (seated, close-view-hero.ts seatPose: thighs forward, shins hanging inside it), tiles over the feet.
    size: 1.12,
    rider: f({ hatch: 1.12, clip: 1.1, card: 1.12, cardSeat: .78, legs: .3, wall: .36, hip: .66 }) }),
  littleKeel: f({ id: "littleKeel", recipe: "little-keel", name: "Little Keel", boss: "lodestarKeel",
    text: "A small walking citadel on four buttress legs. It climbs a height without a jump, lashes roots along your aim, tugs a foe to you on its lodestone, and lifts you on a little booster.",
    controls: f({ spell: "lash", spell2: "tug", spell3: "boost" }), jump: "drop", climb: 1,
    moves: f({
      lash: f({ id: "lash", name: "Root Lash", cooldown: 2.2, length: 3.4, width: .8, step: .25, damage: 18, stun: .15, hits: 8,
        root: f({ ms: 900, factor: .1, cooldownMs: 4000 }), bossSlow: f({ ms: 900, factor: .6 }) }),
      tug: f({ id: "tug", name: "Lodestone Tug", cooldown: 5, range: 6, cone: .6, tiles: 2.6, stop: 1.2, speed: 10, damage: 6, stun: .35 }),
      boost: f({ id: "boost", name: "Keel Booster", cooldown: 0, levels: 3, fuel: 4, recharge: .8 }),
      drop: f({ id: "drop", name: "Keel Drop", range: 2.1, damage: 28, stun: .35 }),
    }),
    view: f({ stone: "#8d8477", stoneDark: "#5c554c", stoneLit: "#b9b0a0", mortar: "#4a443d", roof: "#6e5a48", lode: "#7fd0ff", lodeCore: "#e8f8ff", root: "#6a8a3a", rootDark: "#3a4a20", flame: "#ffb24a", flameCore: "#fff1c8", banner: "#9a2f2a",
      well: "#2a2622" }),
    // where she sits: her feet at MOUNT_BEASTS.littleKeel.seat, down inside the keep, drawn only above `clip` (her torso, arms and head
    // over the parapet, `rim` the wall's top under the merlons); `card`: the Close View card's cut
    size: 1,
    rider: f({ rim: 1.0, clip: 1.0, card: .97, cardSeat: .66, legs: .3, wall: .41, hip: .62 }) }),
  lynxEngine: f({ id: "lynxEngine", recipe: "lynx-engine", name: "Lynx Engine", boss: "lumenLynx",
    text: "A lean clockwork lynx built from the four cats' parts. It fans spikes of light along your aim, dashes through foes in a silver streak, shakes a ring of quills, and pounces on landing.",
    controls: f({ spell: "volley", spell2: "silverDash", spell3: "shake" }), jump: "pounce", climb: 0,
    moves: f({
      volley: f({ id: "volley", name: "Lightspike Volley", cooldown: 1.6, spikes: 5, spread: .5, length: 5, width: .45, step: .25, damage: 16, stun: .12, hits: 6 }),
      silverDash: f({ id: "silverDash", name: "Silver Dash", cooldown: 4, dist: 3.6, speed: 14, hit: .95, damage: 22, stun: .25, hits: 8 }),
      shake: f({ id: "shake", name: "Quill Shake", cooldown: 5, radius: 2.4, damage: 18, stun: .3, knock: .5 }),
      pounce: f({ id: "pounce", name: "Horn Pounce", range: 1.9, damage: 26, stun: .3 }),
    }),
    view: f({ brass: "#b08a4a", brassLit: "#e0c07a", brassDark: "#6a4e26", steel: "#5d6672", steelLit: "#9aa6b4", steelDark: "#2c3138", core: "#b994ff", coreHot: "#f0e6ff",
      quill: "#ece4d0", quillDark: "#b8a684", silver: "#d6dde6", horn: "#d8caa0", hornDark: "#8a7a58", visor: "#c8a6ff", pad: "#2a2228", cradle: "#3a3f48", cradleLit: "#7a8494", well: "#18161c" }),
    // where she sits (2026-12-30, Tim: "seated astride the Lynx Engine instead of riding inside of a tube... almost like a horse"): on
    // a saddle on its back, astride (`astride`: nothing of her cut). Standard View: her feet at MOUNT_BEASTS.lynxEngine.seat, her hips on
    // the seat pad (forge-mounts-render.ts LYNX_STD.seat), the near flap and stirrup drawn over her leg. Close View: the 3D hero's hips
    // `hip` tiles over the feet, seated astride (close-view-hero.ts HERO_SEAT.astride), her ankles `wide` of her height out to either
    // side (down its flanks, at the stirrups: forge-mounts-view.ts LYNX_BUILD), over the saddle at the model's origin; climbing on or
    // down she stands `step` tiles out from its flank (as the caught mounts, close-view-mount-ride.ts RIDE_STEP). The Close View card
    // (before the hero's model is ready): her feet at `cardSeat`, cut at `card` (the seat pad), at least `legs` over them.
    size: 1.1,
    rider: f({ astride: true, hip: 1.04, wide: .13, step: .45, card: .97, cardSeat: .67, legs: .3 }) }),
  // the sidegrade's ceiling (the Triceratops's own blows, beast-mounts.ts TRICERATOPS_ATTACKS): a single blow at most `blow`, an area at most `area`
  sidegrade: f({ blow: TRICERATOPS_ATTACKS.horn.damage, area: TRICERATOPS_ATTACKS.landing.damage }),
  say: f({
    wait: (name, s) => `${name} is not ready (${s.toFixed(1)} s).`,
    courseLaid: (n) => `The Hodback slaps down a course of ${n} stone${n === 1 ? "" : "s"}.`,
    courseRefused: "No room for a course there: it would shut you in or close a way.",
    noFoe: "Nothing within reach of the lodestone.",
    tugged: "The lodestone hauls it to you!",
    boost: "The Keel's booster roars: hold D or Jump to climb, let go to sink.",
    empty: "The Keel's booster is out of fuel: land and let it recharge.",
    roofed: "A roof is over you: the booster needs open sky.",
  }),
});
export const FORGE_MOUNT_IDS = FORGED_MOUNT_IDS;
const rowOf = (beast) => (beast === "hodback" ? FORGE_MOUNTS.hodback : beast === "littleKeel" ? FORGE_MOUNTS.littleKeel : beast === "lynxEngine" ? FORGE_MOUNTS.lynxEngine : null);
export const forgeMountRow = rowOf;
const ACTIONS = f(["spell", "spell2", "spell3"]);

// ---------------------------------------------------------------- the save
const plain = (v) => !!v && typeof v === "object" && !Array.isArray(v);
const clamp = (v, lo, hi) => { const n = Number(v); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : lo; };
// A forged mount's record made sound, in place (unknown fields kept). Returns it.
export function ensureForgedRecord(m) {
  const R = rowOf(m?.beast); if (!R) return m;
  m.forged = true;
  const cd = {}; for (const id of Object.keys(R.moves)) { const C = Number(R.moves[id].cooldown) || 0; if (C > 0) cd[id] = plain(m.cd) ? clamp(m.cd[id], 0, C) : 0; }
  m.cd = cd; // the moves' cooldowns, seconds left (0 ready)
  if (R.moves.boost) m.fuel = m.fuel === undefined ? R.moves.boost.fuel : clamp(m.fuel, 0, R.moves.boost.fuel); else delete m.fuel;
  m.hop = m.hop === R.jump ? R.jump : null;
  const c = m.course, life = R.moves.course?.life || 0;
  if (plain(c) && life > 0 && placeKeyOk(c.at) && Array.isArray(c.cells) && c.cells.length > 0 && c.cells.length <= (R.moves.course.blocks || 0)
    && c.cells.every((q) => Array.isArray(q) && q.length === 2 && q.every((n) => Number.isInteger(n) && n >= 0 && n < 4096)) && Number(c.left) > 0) {
    const hp = c.cells.map((_, i) => { const v = Array.isArray(c.hp) ? Number(c.hp[i]) : NaN; return Number.isFinite(v) ? clamp(v, 0, 1) : 1; }); // a record from before blocks broke (or a junk value) reads as whole
    const cells = c.cells.filter((_, i) => hp[i] > 0).map((q) => [q[0], q[1]]); // a block at nothing is gone
    m.course = cells.length ? { ...c, cells, hp: hp.filter((v) => v > 0), left: clamp(c.left, 0, life) } : null;
  } else m.course = null;
  return m;
}
// Every forged mount in the stable made sound (boss-forge.ts ensureBossForge): a mount the forge's record says was made and that is
// missing from the stable is put back (never a second one).
export function ensureForgedMounts(save) {
  if (!save || typeof save !== "object" || !save.mounts && !plain(save.bossForge?.made)) return save;
  const q = ensureMounts(save);
  for (const id of FORGE_MOUNT_IDS) { const R = rowOf(id); if (whole(save.bossForge?.made?.[R.recipe]) > 0 && !q.stable.some((m) => m.beast === id)) stableMount(save, id); }
  for (const m of q.stable) if (forgedMount(m)) ensureForgedRecord(m);
  return save;
}
const whole = (v) => Math.max(0, Math.floor(Number(v) || 0));
export const forgedOwned = (save, beast) => Array.isArray(save?.mounts?.stable) && save.mounts.stable.some((m) => m.beast === beast);
// The Boss Forge makes one (boss-forge.ts craftForge): into the stable for good. Returns the mount.
export function grantForgeMount(save, beast) { const r = stableMount(save, beast); if (r.mount) ensureForgedRecord(r.mount); return r.mount; }

// ---------------------------------------------------------------- riding
// The forged mount she rides now (game.mountRide: alive, and where it may go), or null.
export function forgeRiding(game) { const m = typeof game?.mountRide === "function" ? game.mountRide() : null; return forgedMount(m) ? m : null; }
export const forgeControls = (game) => { const m = forgeRiding(game); return m ? rowOf(m.beast) : null; };
// The move slot `action` is while riding (null: not a forged mount's slot).
export function forgeMoveFor(game, action) { const R = forgeControls(game); const id = R?.controls?.[action]; return id ? R.moves[id] : null; }
// The Keel's step: `climb` levels without a jump while riding it (game.ts sets entity.stepUp).
export const forgeStepUp = (game) => forgeControls(game)?.climb || 0;
// The Keel's booster may carry her now (game.ts droneJumpLift / droneLiftStep): riding the Little Keel. `fuelled`: with fuel in it.
export function keelLiftOk(game, fuelled = false) { const m = forgeRiding(game); return m?.beast === "littleKeel" && (!fuelled || Number(m.fuel) > 0); }
export const keelFuelRecord = (game) => { const m = forgeRiding(game); return m?.beast === "littleKeel" ? m : null; };
export const keelLevels = () => FORGE_MOUNTS.littleKeel.moves.boost.levels;
// Whether the Keel's slot D is held now (its booster's thrust, beside Jump).
export const keelBoostHeld = (game, input) => !!game?.droneLift?.keel && input?.held?.("spell3") === true && keelLiftOk(game);

const K0 = () => ({ tug: { on: false, e: null, left: 0, dx: 0, dy: 0 }, dash: { on: false, left: 0, ux: 1, uy: 0, n: 0, hits: new Array(FORGE_MOUNTS.lynxEngine.moves.silverDash.hits).fill(null) }, laid: null, laidAt: "", boostPending: false, pose: { move: "", t: 0 } });
export function forgeState(game) { return (game.forgeMount ||= K0()); }
// What the art reads (both views): the move drawn now and its 0..1 progress; `ax` / `ay` the aim of the last move (the Mortar Lob turns
// the Hodback's turret to it in the Close View). One reused object.
export const FORGE_POSE = { beast: "", move: "", t: 0, lift: 0, boosting: false, ax: 1, ay: 0 };
const POSE_S = f({ smack: .28, course: .4, lob: .35, lash: .3, tug: .35, boost: .3, ramp: .3, drop: .34, volley: .3, silverDash: .3, shake: .36, pounce: .34 });
export const FORGE_POSE_S = POSE_S;

// ---------------------------------------------------------------- hits (the Wayfarer's blows, as the Triceratops's: game.ts artBlow)
const hittable = (game, e) => (typeof game.mortarHittable === "function" ? game.mortarHittable(e) : !!e && !e.dead && e.hp > 0) && (typeof game.bodyReach !== "function" || game.bodyReach(e) !== false);
const big = (e) => !!(e?.boss || e?.eliteId || e?.worldBeast || e?.questingBeast);
const bodyR = (e) => Math.max(.28, Number(e?.bodyRadius) || .38);
const centre = (p) => { C0.x = p.x + .5; C0.y = p.y + .45; return C0; }; const C0 = { x: 0, y: 0 };
function aimOf(game) { const d = typeof game.artAim === "function" ? game.artAim(null) : null; let x = Number(d?.x) || 0, y = Number(d?.y) || 0; const m = Math.hypot(x, y); if (!(m > 0)) { const fc = game.player?.facing; x = fc === "left" ? -1 : fc === "right" ? 1 : 0; y = fc === "up" ? -1 : fc === "down" ? 1 : x ? 0 : 1; return A0.set(x, y); } return A0.set(x / m, y / m); }
const A0 = { x: 0, y: 1, set(x, y) { this.x = x; this.y = y; return this; } };
function blow(game, e, n, now, stun, x, y, knock = 0) {
  if (typeof game.artBlow === "function") game.artBlow(e, n, now, stun, x, y, 0, false); else { e.hp -= n; if (stun > 0) e.hitStun = Math.max(e.hitStun || 0, stun); }
  if (knock > 0 && !e.dead && !big(e) && typeof game.moveGrounded === "function") { const kx = e.x + .5 - x, ky = e.y + .45 - y, kd = Math.hypot(kx, ky); if (kd > 1e-6) game.moveGrounded(e, kx / kd * knock, ky / kd * knock); }
}
// A ring of `range` round her (the hops' landings). Returns how many it struck.
function slam(game, M, now) {
  FORGE_POSE.move = M.id; FORGE_POSE.t = 0; // the landing's squash, the Keel Drop's slam (both views)
  const c = centre(game.player), cx = c.x, cy = c.y; let n = 0;
  for (const e of game.enemies || []) { if (!hittable(game, e) || Math.hypot(e.x + .5 - cx, e.y + .45 - cy) > M.range + bodyR(e) - .38) continue; n++; blow(game, e, M.damage, now, M.stun, cx, cy); }
  chipOwn(game, cx, cy, M.range, -2, 1, 0, M.damage);
  (game.effects ||= []).push({ id: `forge-${M.id}-${now}`, kind: "plunge-slam", brawler: true, x: cx, y: cy, radius: M.range, life: .35, pulse: 99, untilPulse: 99, pulseIndex: 0, damage: 0, hits: {} });
  return n;
}
function smack(game, M, now) {
  const c = centre(game.player), cx = c.x, cy = c.y, a = aimOf(game), ax = a.x, ay = a.y, half = M.arc * Math.PI / 360; let n = 0;
  for (const e of game.enemies || []) { if (!hittable(game, e)) continue; const ex = e.x + .5 - cx, ey = e.y + .45 - cy, d = Math.hypot(ex, ey);
    if (d > M.range + bodyR(e) - .38 || d > 1e-6 && (ex * ax + ey * ay) / d < Math.cos(half)) continue; n++; blow(game, e, M.damage, now, M.stun, cx, cy, M.knock); }
  (game.glyphVisuals ||= []).push({ kind: "arc", x: cx, y: cy, tx: cx + ax * M.range, ty: cy + ay * M.range, color: "#e6ecf0", life: .2, max: .2 });
  chipOwn(game, cx, cy, M.range, Math.cos(half), ax, ay, M.damage);
  return n;
}
const ROOTED = new WeakMap(); // the foes Root Lash rooted, and when they may be rooted again (keyed by the foe: nothing kept for one gone)
function lash(game, M, now) {
  const c = centre(game.player), cx = c.x, cy = c.y, a = aimOf(game), ax = a.x, ay = a.y; let L = M.length;
  if (typeof game.artOpen === "function") for (let s = M.step; s <= M.length + 1e-9; s += M.step) if (!game.artOpen(cx + ax * s, cy + ay * s)) { L = Math.max(0, s - M.step); break; }
  let n = 0;
  for (const e of game.enemies || []) {
    if (n >= M.hits || !hittable(game, e)) continue; const ex = e.x + .5 - cx, ey = e.y + .45 - cy, t = Math.max(0, Math.min(L, ex * ax + ey * ay));
    if (Math.hypot(ex - ax * t, ey - ay * t) > M.width / 2 + bodyR(e)) continue;
    n++; blow(game, e, M.damage, now, M.stun, cx, cy);
    if (e.dead) continue;
    if (big(e)) { slowFoe(e, M.bossSlow.factor, now + M.bossSlow.ms); continue; } // a boss or a world beast only slowed
    if (now < (ROOTED.get(e) || 0)) { slowFoe(e, M.bossSlow.factor, now + M.bossSlow.ms); continue; }
    ROOTED.set(e, now + M.root.cooldownMs); e.glyphSlow = { until: now + M.root.ms, factor: M.root.factor, keelRoot: true };
  }
  (game.glyphVisuals ||= []).push({ kind: "arc", x: cx, y: cy, tx: cx + ax * L, ty: cy + ay * L, color: FORGE_MOUNTS.littleKeel.view.root, life: .3, max: .3 });
  return n;
}
function slowFoe(e, factor, until) { const q = e.glyphSlow; if (q && typeof q === "object") { q.until = Math.max(Number(q.until) || 0, until); q.factor = Math.min(Number(q.factor) || 1, factor); } else e.glyphSlow = { until, factor }; }
function tug(game, M, now, K) {
  const c = centre(game.player), cx = c.x, cy = c.y, a = aimOf(game), cos = Math.cos(M.cone); let best = null, bd = M.range;
  for (const e of game.enemies || []) { if (!hittable(game, e)) continue; const ex = e.x + .5 - cx, ey = e.y + .45 - cy, d = Math.hypot(ex, ey); if (d > bd || d > 1e-6 && (ex * a.x + ey * a.y) / d < cos) continue; bd = d; best = e; }
  if (!best) return null;
  blow(game, best, M.damage, now, M.stun, cx, cy);
  (game.glyphVisuals ||= []).push({ kind: "arc", x: cx, y: cy, tx: best.x + .5, ty: best.y + .45, color: FORGE_MOUNTS.littleKeel.view.lode, life: .35, max: .35 });
  if (!best.dead && !big(best)) { const T = K.tug; T.on = true; T.e = best; T.left = Math.max(0, Math.min(M.tiles, bd - M.stop)); }
  return best;
}
// One frame of a tug: the foe drawn toward her through the collision mover, `speed` tiles a second, until `tiles` are spent, it is
// `stop` from her, it dies, or a wall holds it.
function tickTug(game, dt, K) {
  const T = K.tug; if (!T.on) return; const e = T.e, M = FORGE_MOUNTS.littleKeel.moves.tug, p = game.player;
  if (!e || e.dead || !(T.left > 0) || !(dt > 0)) { if (!e || e.dead || !(T.left > 0)) { T.on = false; T.e = null; } return; }
  const vx = p.x - e.x, vy = p.y - e.y, d = Math.hypot(vx, vy); if (d <= M.stop) { T.on = false; T.e = null; return; }
  const step = Math.min(T.left, M.speed * dt, d - M.stop), bx = e.x, by = e.y;
  if (typeof game.moveGrounded === "function") game.moveGrounded(e, vx / d * step, vy / d * step);
  const moved = Math.hypot(e.x - bx, e.y - by); T.left -= step; if (moved < step * .2) { T.on = false; T.e = null; } // a wall holds it
}

// ---------------------------------------------------------------- the Lynx Engine's moves
// Lightspike Volley: `spikes` lanes fanned about the aim (each cut short by a wall), every foe in any lane struck once (at most `hits`).
const VOLLEY_L = new Float64Array(FORGE_MOUNTS.lynxEngine.moves.volley.spikes);
function volley(game, M, now) {
  const c = centre(game.player), cx = c.x, cy = c.y, a = aimOf(game), a0 = Math.atan2(a.y, a.x), N = M.spikes;
  for (let i = 0; i < N; i++) { const ang = a0 + (N > 1 ? (i / (N - 1) - .5) * M.spread : 0), ux = Math.cos(ang), uy = Math.sin(ang); let L = M.length;
    if (typeof game.artOpen === "function") for (let t = M.step; t <= M.length + 1e-9; t += M.step) if (!game.artOpen(cx + ux * t, cy + uy * t)) { L = Math.max(0, t - M.step); break; }
    VOLLEY_L[i] = L; (game.glyphVisuals ||= []).push({ kind: "arc", x: cx, y: cy, tx: cx + ux * L, ty: cy + uy * L, color: FORGE_MOUNTS.lynxEngine.view.core, life: .22, max: .22 }); }
  let n = 0;
  for (const e of game.enemies || []) { if (n >= M.hits || !hittable(game, e)) continue; const ex = e.x + .5 - cx, ey = e.y + .45 - cy;
    for (let i = 0; i < N; i++) { const ang = a0 + (N > 1 ? (i / (N - 1) - .5) * M.spread : 0), ux = Math.cos(ang), uy = Math.sin(ang), t = ex * ux + ey * uy;
      if (t < 0 || t > VOLLEY_L[i] + bodyR(e) || Math.abs(ex * uy - ey * ux) > M.width / 2 + bodyR(e)) continue;
      n++; blow(game, e, M.damage, now, M.stun, cx, cy); break; } }
  return n;
}
// Silver Dash: begun here, carried by tickDash (her own body through the mover, `speed` tiles a second, `dist` in all).
function dashStart(game, M, K) { const a = aimOf(game), D = K.dash; D.on = true; D.left = M.dist; D.ux = a.x; D.uy = a.y; D.n = 0; for (let i = 0; i < D.hits.length; i++) D.hits[i] = null; return true; }
function tickDash(game, dt, now, K) {
  const D = K.dash; if (!D.on) return; const M = FORGE_MOUNTS.lynxEngine.moves.silverDash, p = game.player;
  if (!(p?.hp > 0) || !(D.left > 0)) { D.on = false; return; } if (!(dt > 0)) return;
  const step = Math.min(D.left, M.speed * dt), bx = p.x, by = p.y;
  if (typeof game.moveGrounded === "function") game.moveGrounded(p, D.ux * step, D.uy * step); else { p.x += D.ux * step; p.y += D.uy * step; }
  const moved = Math.hypot(p.x - bx, p.y - by); D.left -= step;
  const c = centre(p), cx = c.x, cy = c.y;
  for (const e of game.enemies || []) { if (D.n >= D.hits.length || !hittable(game, e)) continue; let seen = false; for (let i = 0; i < D.n; i++) if (D.hits[i] === e) { seen = true; break; } if (seen) continue;
    if (Math.hypot(e.x + .5 - cx, e.y + .45 - cy) > M.hit + bodyR(e) - .38) continue; D.hits[D.n++] = e; blow(game, e, M.damage, now, M.stun, cx, cy); }
  if (moved < step * .2 || !(D.left > 0)) { D.on = false; for (let i = 0; i < D.hits.length; i++) D.hits[i] = null; } // a wall stops it; its record of foes let go
}
// Quill Shake: a ring of quills round her.
function shake(game, M, now) {
  const c = centre(game.player), cx = c.x, cy = c.y; let n = 0;
  for (const e of game.enemies || []) { if (!hittable(game, e) || Math.hypot(e.x + .5 - cx, e.y + .45 - cy) > M.radius + bodyR(e) - .38) continue; n++; blow(game, e, M.damage, now, M.stun, cx, cy, M.knock); }
  (game.glyphVisuals ||= []).push({ kind: "burst", x: cx, y: cy, radius: M.radius, life: .3, max: .3, rgb: "236,228,208" });
  return n;
}

// ---------------------------------------------------------------- Lay Course (the path check)
const DOORISH = /door|gate|portal|stair|exit/i;
const doorTile = (t) => !!t && (t.door || t.doorway || t.stair || t.exit || t.gate);
// Whether a cell may take the course's stone: a tile the Wallwright could build on, and none within `doorGap` of a door or doorway.
export function courseCellOk(game, x, y, gap = FORGE_MOUNTS.hodback.moves.course.doorGap) {
  const map = game.map, W = map?.width || 32, H = Math.floor((map?.tiles?.length || 0) / W);
  if (!wallWorld(game).wallCellOk(x, y, null)) return false;
  for (let dy = -gap; dy <= gap; dy++) for (let dx = -gap; dx <= gap; dx++) { const tx = x + dx, ty = y + dy; if (tx < 0 || ty < 0 || tx >= W || ty >= H) continue; if (doorTile(map.tiles[ty * W + tx])) return false; }
  for (const o of map.objects || []) if (Number.isFinite(o?.x) && DOORISH.test(String(o.kind || "")) && Math.abs(Math.round(o.x) - x) <= gap && Math.abs(Math.round(o.y) - y) <= gap) return false;
  return true;
}
const passTile = (t) => !!t && !t.blocked && !t.build && !t.perch && !t.enclosure && !t.pit && !t.hole && !t.chasm && !t.hallVoid && t.kind !== "dungeonWater" && !/lava|chasm|void|deepWater|water$/i.test(String(t.kind || ""));
const EXITS = new WeakMap();
function exitsOf(map) { // the section's edge, and its doors and doorways (each must stay reachable if it was)
  let list = EXITS.get(map); if (list) return list; list = []; const W = map.width || 32, H = Math.floor((map.tiles?.length || 0) / W);
  for (let x = 0; x < W; x++) list.push({ x, y: 0 }, { x, y: H - 1 }); for (let y = 1; y < H - 1; y++) list.push({ x: 0, y }, { x: W - 1, y });
  EXITS.set(map, list); return list;
}
function doorsOf(map) { const out = [], W = map.width || 32; for (let i = 0; i < (map.tiles?.length || 0) && out.length < 48; i++) if (doorTile(map.tiles[i])) out.push({ x: i % W, y: (i / W) | 0 }); return out; }
const DOORS = new WeakMap();
// The path check over the map as it stands (wallwright.ts wallBuildOk, her own tile as the "foe"): never shut in, never cut from the
// way out, never less room; and every door or doorway she reached before is still reached after.
export function coursePathOk(game, cells) {
  const map = game.map, W = map.width || 32, H = Math.floor((map.tiles?.length || 0) / W), T = map.tiles, p = game.player;
  const her = { x: Math.floor(p.x + .5), y: Math.floor(p.y + .75) }, grid = { w: W, h: H, pass: (x, y) => passTile(T[y * W + x]) };
  if (!wallBuildOk(grid, her, her, cells, exitsOf(map)).ok) return false;
  let doors = DOORS.get(map); if (!doors) { doors = doorsOf(map); DOORS.set(map, doors); }
  for (const d of doors) { const one = [d]; if (wallBuildOk(grid, her, her, [], one).ok !== wallBuildOk(grid, her, her, cells, one).ok) return false; }
  return true;
}
// The cells of a course laid now, trimmed until the path check holds ([] when refused).
export function planCourse(game) {
  const M = FORGE_MOUNTS.hodback.moves.course, p = game.player, a = aimOf(game), ax = a.x, ay = a.y;
  const fx = p.x + .5 + ax * M.ahead, fy = p.y + .75 + ay * M.ahead, out = [];
  for (let k = 0; k < M.blocks; k++) { const t = k - (M.blocks - 1) / 2, x = Math.floor(fx - ay * t), y = Math.floor(fy + ax * t); if (out.some((c) => c.x === x && c.y === y)) continue; if (courseCellOk(game, x, y)) out.push({ x, y, level: M.level }); }
  let left = true, checks = M.checks;
  while (out.length >= M.min && checks-- > 0) { if (coursePathOk(game, out)) return out; if (left) out.shift(); else out.pop(); left = !left; }
  return [];
}
function layCells(game, K, cells, rec) {
  const map = game.map, W = map.width || 32, M = FORGE_MOUNTS.hodback.moves.course;
  for (const [x, y] of cells) { const i = y * W + x, t = map.tiles[i]; if (!t || t.forgeCourse) continue;
    map.tiles[i] = { ...t, build: "stone", perch: true, buildLevel: M.level, landscapeElev: t.elev || 0, elev: (t.elev || 0) + M.level, buildOrig: t, forgeCourse: rec.id }; }
  touchBuildVisuals(map); K.laid = map; K.laidAt = rec.course.at;
}
function liftTile(map, x, y) { const W = map.width || 32, i = y * W + x, t = map.tiles[i]; if (t?.forgeCourse) map.tiles[i] = t.buildOrig || { ...t, build: undefined, perch: false, forgeCourse: undefined }; }
function liftCells(K, cells) {
  const map = K.laid; if (!map?.tiles) { K.laid = null; return; }
  for (const [x, y] of cells) liftTile(map, x, y);
  touchBuildVisuals(map); K.laid = null; K.laidAt = "";
}
// Where a course stands (its record's `at`): the overworld section, or indoors the area's own state id (each floor its own).
const placeKey = (game) => (game.area === "overworld" ? `${game.rx},${game.ry}` : `in:${typeof game.areaStateId === "function" ? game.areaStateId() : "?"}`);
const placeKeyOk = (k) => typeof k === "string" && (/^-?\d+,-?\d+$/.test(k) || /^in:.{1,240}$/.test(k));
function layCourse(game, m, now) {
  const cells = planCourse(game); if (!cells.length) return null;
  const K = forgeState(game), M = FORGE_MOUNTS.hodback.moves.course;
  if (m.course && K.laid) liftCells(K, m.course.cells); // one course at a time: the old one comes down
  m.course = { at: placeKey(game), cells: cells.map((c) => [c.x, c.y]), hp: cells.map(() => 1), left: M.life };
  layCells(game, K, m.course.cells, m);
  return cells.length;
}
// The course record kept honest every frame: laid on this map when she is in its place (after a load, again where it stood: a cell
// that can no longer take stone stays down), lifted from the old map when she leaves, down when its time is up.
function tickCourse(game, m, dt, K) {
  const c = m.course; if (!c) { if (K.laid) K.laid = null; return; }
  c.left -= dt;
  const ours = c.at === placeKey(game);
  if (c.left <= 0 || !ours) { if (K.laid) liftCells(K, c.cells); if (c.left <= 0 || game.area === "overworld") m.course = null; return; }
  if (K.laid !== game.map) { if (K.laid) liftCells(K, c.cells); keepCells(c, ([x, y]) => (game.map.tiles[y * (game.map.width || 32) + x]?.forgeCourse) || courseCellOk(game, x, y)); if (!c.cells.length) { m.course = null; return; } layCells(game, K, c.cells, m); }
}
// Keeps the cells (and their health, in step) that pass `ok`, in place.
function keepCells(c, ok) { if (!Array.isArray(c.hp) || c.hp.length !== c.cells.length) c.hp = c.cells.map(() => 1); let j = 0; for (let i = 0; i < c.cells.length; i++) if (ok(c.cells[i])) { c.cells[j] = c.cells[i]; c.hp[j] = c.hp[i]; j++; } c.cells.length = j; c.hp.length = j; }
export function clearForgeCourse(game) { const K = game?.forgeMount, q = game?.save?.mounts?.stable; if (!Array.isArray(q)) return; for (const m of q) if (forgedMount(m) && m.course) { if (K?.laid) liftCells(K, m.course.cells); m.course = null; } }

// ---------------------------------------------------------------- the course's blocks break (Tim, 2026-12-29)
// The standing course on this map, or null (nothing to test: the common case costs one check).
function standing(game) {
  const K = game?.forgeMount; if (!K?.laid || K.laid !== game.map) return null;
  const q = game.save?.mounts?.stable; if (!Array.isArray(q)) return null;
  for (const m of q) if (forgedMount(m) && m.course && m.course.at === K.laidAt) return m;
  return null;
}
const AT = { x: 0, y: 0 };
// The first course block on the straight line from `from` (an entity) to the Wayfarer, skipping her tile and the source's (as
// building.ts buildBetween does for her builds). Returns a reused { x, y } or null. Steps of `block.step` tiles: no allocation.
export function courseBetween(game, from) {
  const m = from && standing(game); if (!m) return null;
  const p = game.player, map = game.map, W = map.width || 32, ax = from.x + .5, ay = from.y + .6, bx = p.x + .5, by = p.y + .6, L = Math.hypot(bx - ax, by - ay);
  const n = Math.max(1, Math.ceil(L / FORGE_MOUNTS.hodback.moves.course.block.step)), fx = Math.floor(p.x + .5), fy = Math.floor(p.y + .75), sx = Math.floor(from.x + .5), sy = Math.floor(from.y + .75);
  for (let k = 1; k < n; k++) { const x = Math.floor(ax + (bx - ax) * k / n), y = Math.floor(ay + (by - ay) * k / n);
    if (x === fx && y === fy || x === sx && y === sy) continue;
    if (map.tiles[y * W + x]?.forgeCourse) { AT.x = x; AT.y = y; return AT; } }
  return null;
}
// A blow of `amount` on the course block at tile (x, y): it loses that much of its health (a block holds `block.hp` of her maximum
// health); at nothing it drops, and is dropped from the saved course. Returns true when there was a block there to take it.
export function courseStrike(game, x, y, amount) {
  const m = standing(game); if (!m) return false; const c = m.course, i = c.cells.findIndex((q) => q[0] === x && q[1] === y); if (i < 0) return false;
  const B = FORGE_MOUNTS.hodback.moves.course.block, whole = Math.max(1, B.hp * (Number(game.save?.maxHp) || Number(game.player?.maxHp) || 100));
  if (!Array.isArray(c.hp) || c.hp.length !== c.cells.length) c.hp = c.cells.map(() => 1);
  c.hp[i] = Math.max(0, c.hp[i] - Math.max(0, Number(amount) || 0) / whole);
  (game.glyphVisuals ||= []).push({ kind: "burst", x: x + .5, y: y + .5, radius: c.hp[i] > 0 ? .35 : .7, life: .3, max: .3, rgb: "190,180,160" });
  if (c.hp[i] > 0) return true;
  liftTile(game.map, x, y); touchBuildVisuals(game.map); keepCells(c, (q) => q[0] !== x || q[1] !== y);
  if (!c.cells.length) { m.course = null; game.forgeMount.laid = null; game.forgeMount.laidAt = ""; }
  return true;
}
// Her own Trowel Smack or Ramp Hop reaching a block (within `range` of (cx, cy) and inside the cone `cos` about (ax, ay); cos -2 a
// ring) chips it by `block.self` of the blow. Walks the course's few cells: nothing allocated.
function chipOwn(game, cx, cy, range, cos, ax, ay, damage) {
  const m = standing(game); if (!m) return 0; const c = m.course, B = FORGE_MOUNTS.hodback.moves.course.block; let n = 0;
  for (let i = c.cells.length - 1; i >= 0; i--) { const q = c.cells[i]; if (!q) continue; const x = q[0], y = q[1], ex = x + .5 - cx, ey = y + .5 - cy, d = Math.hypot(ex, ey);
    if (d > range + .5 || cos > -1 && d > 1e-6 && (ex * ax + ey * ay) / d < cos) continue; n++; courseStrike(game, x, y, damage * B.self); if (!m.course) break; }
  return n;
}

// ---------------------------------------------------------------- the presses (game.ts update, riding a forged mount)
// Slot `action` pressed while riding (B, C, D: "spell", "spell2", "spell3"). Returns { ok, message }.
export function forgeMountPress(game, action, now) {
  const m = forgeRiding(game), R = m ? rowOf(m.beast) : null, id = R?.controls?.[action], M = id ? R.moves[id] : null;
  if (!M) return { ok: false, message: "" };
  const p = game.player; if (!(p?.hp > 0) || now < (p.stunnedUntil || 0) || now < (p.heldUntil || 0) || (typeof game.cursed === "function" && game.cursed("attack", now))) return { ok: false, message: "" };
  const left = Number(m.cd?.[id]) || 0; if (left > 0) return { ok: false, message: FORGE_MOUNTS.say.wait(M.name, left) };
  const K = forgeState(game); let message = "";
  if (id === "smack") smack(game, M, now);
  else if (id === "lob") { if (!lobShell(game, now, M.damage, M.radius, M.stun, M.knock, true, M.muzzle)) return { ok: false, message: "" }; } // from the turret's barrel
  else if (id === "course") { const n = layCourse(game, m, now); if (!n) return { ok: false, message: FORGE_MOUNTS.say.courseRefused }; message = FORGE_MOUNTS.say.courseLaid(n); }
  else if (id === "lash") lash(game, M, now);
  else if (id === "tug") { if (!tug(game, M, now, K)) return { ok: false, message: FORGE_MOUNTS.say.noFoe }; message = FORGE_MOUNTS.say.tugged; }
  else if (id === "boost") return keelBoostPress(game, m, now, K);
  else if (id === "volley") volley(game, M, now);
  else if (id === "silverDash") { if (K.dash.on) return { ok: false, message: "" }; dashStart(game, M, K); }
  else if (id === "shake") shake(game, M, now);
  if (M.cooldown > 0) (m.cd ||= {})[id] = M.cooldown;
  { const a = aimOf(game); FORGE_POSE.ax = a.x; FORGE_POSE.ay = a.y; }
  FORGE_POSE.move = id; FORGE_POSE.t = 0;
  return { ok: true, message };
}
function keelBoostPress(game, m, now, K) {
  if (game.droneLift) return { ok: false, message: "" }; // already lifting: holding D climbs
  if (!(Number(m.fuel) > 0)) return { ok: false, message: FORGE_MOUNTS.say.empty };
  if (now < (game.jumpUntil || 0)) { const ok = typeof game.droneJumpLift === "function" && game.droneJumpLift(now, false); return { ok: !!ok, message: game.message || "" }; }
  K.boostPending = true; game.forgeJumpPress = true; // a hop first (game.ts update makes it this frame), then the booster fires
  FORGE_POSE.move = "boost"; FORGE_POSE.t = 0;
  return { ok: true, message: FORGE_MOUNTS.say.boost };
}
// A jump begun while riding (game.ts, beside beginTriceratopsJump): its landing is the mount's hop.
export function beginForgeHop(game, now) { const m = forgeRiding(game); if (!m || !(now < (game.jumpUntil || 0))) return false; m.hop = rowOf(m.beast).jump; return true; }

// Every frame (game.ts update): the clocks of every forged mount in the stable, then (riding) the hop's landing, the booster's
// pending fire and fuel, the tug and the course.
export function tickForgeMount(game, dt, now) {
  const q = game?.save?.mounts?.stable; if (!Array.isArray(q) || !q.length) return;
  if (!(dt >= 0) || !Number.isFinite(dt)) dt = 0;
  const K = forgeState(game), riding = forgeRiding(game), p = game.player;
  for (const m of q) { if (!forgedMount(m)) continue; const R = rowOf(m.beast);
    if (m.cd) for (const id in m.cd) { const v = Number(m.cd[id]) || 0; m.cd[id] = v > dt ? v - dt : 0; }
    if (R.moves.boost && !(m === riding && game.droneLift?.keel)) m.fuel = Math.min(R.moves.boost.fuel, (Number(m.fuel) || 0) + R.moves.boost.recharge * dt);
    if (m !== riding) { m.hop = null; if (m.course) tickCourse(game, m, dt, K); }
  }
  FORGE_POSE.beast = riding ? riding.beast : ""; FORGE_POSE.t += dt; if (FORGE_POSE.t > (POSE_S[FORGE_POSE.move] || 0)) FORGE_POSE.move = "";
  FORGE_POSE.boosting = !!(riding && game.droneLift?.keel && game.mechBoosting); FORGE_POSE.lift = riding && game.droneLift?.keel ? 1 : 0;
  if (!riding) { K.boostPending = false; K.tug.on = false; K.tug.e = null; if (K.dash.on) { K.dash.on = false; K.dash.hits.fill(null); } return; }
  if (K.boostPending) { if (game.droneLift || !(p?.hp > 0)) K.boostPending = false; else if (now < (game.jumpUntil || 0)) { K.boostPending = false; game.droneJumpLift?.(now, false); } }
  const R = rowOf(riding.beast);
  if (riding.hop) { // the hop's landing: once on the ground again (never into a fall: that lands as a fall)
    if (game.fall) riding.hop = null;
    else if (!(now < (game.jumpUntil || 0)) && !p.jumping && !game.droneLift) { const M = R.moves[riding.hop]; riding.hop = null;
      if (M && !(typeof game.cursed === "function" && game.cursed("attack", now)) && !(typeof game.footHazard === "function" && game.footHazard())) slam(game, M, now); }
  }
  tickTug(game, dt, K); tickDash(game, dt, now, K);
  if (riding.course) tickCourse(game, riding, dt, K);
}
// A death (game.ts, the death's clean-up): every clock cleared, the fuel full, the course down, the hop and tug forgotten.
export function forgeMountDeath(game) {
  const q = game?.save?.mounts?.stable; if (!Array.isArray(q)) return; clearForgeCourse(game);
  for (const m of q) if (forgedMount(m)) { const R = rowOf(m.beast); m.cd = {}; m.hop = null; if (R.moves.boost) m.fuel = R.moves.boost.fuel; }
  const K = game.forgeMount; if (K) { K.boostPending = false; K.tug.on = false; K.tug.e = null; if (K.dash) { K.dash.on = false; K.dash.hits.fill(null); } }
}
// The HUD (game.ts actionReadiness, beside the Triceratops's): slots B, C and D as the mount's moves.
export function forgeReadiness(game) {
  const m = forgeRiding(game); if (!m) return {}; const R = rowOf(m.beast), out = {};
  for (const action of ACTIONS) { const id = R.controls[action], M = R.moves[id], left = Number(m.cd?.[id]) || 0, fuel = id === "boost" ? Number(m.fuel) || 0 : 1;
    out[action] = { remaining: left, duration: M.cooldown || 0, mount: id, forge: m.beast, name: M.name, cost: 0, active: FORGE_POSE.move === id || id === "boost" && !!game.droneLift?.keel, available: left <= 0 && fuel > 0 }; }
  return out;
}
// The control a forged mount's slot shows (main.ts): { attack, name, who }.
export function forgeControlOf(state) { if (!state?.forge) return null; const R = rowOf(state.forge); const M = R?.moves?.[state.mount]; return M ? { attack: state.mount, name: M.name, who: R.name } : null; }
