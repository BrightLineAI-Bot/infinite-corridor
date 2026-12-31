// Beast mounts (release 748; Tim, 2026-11-04): a pen closed on a world beast (or the Stalker) that holds catches it, and the
// Wayfarer keeps it in a stable of three and rides it. Riding is faster, jumps go farther and carry over chasms while in the
// air, and the Wayfarer's own attacks, spells and tools work from its back; the mount itself never fights. Each mount gives
// `MOUNT_RIDE.seconds` of riding or `MOUNT_RIDE.sections` different sections ridden, whichever comes first, and is then gone.
// Tim's decisions (2026-11-04): a catch pays nothing (no marks, materials, spoils, XP or reward flags; its hunt still ends as a
// fall does); the Questing Beast, the Psychic Crystal, the Void Walker, the Lightning Giant and the Nanobot Knight can never be caught.
// Data and save rules only; game.ts calls in, renderer.ts draws.
import { hashSeed } from "./random.js?v=r1565-012cb274a256";
import { trapChance } from "./building.js?v=r1565-012cb274a256";
import { ensureHatchling } from "./hatchling.js?v=r1565-012cb274a256";

// One row per catchable beast. `pen`: the pen's side in tiles it takes (scaled to its footprint); `scale`: its renderer's scale as a
// mount, its real size as met in the world (Tim, 2026-11-04: "so you can be riding a pretty huge beast"; the pack form's scale x the
// world-beast boss scale, the Stalker's STALKER.size); `seat`: how high on its back the Wayfarer sits, in tiles; `saddle`: what is
// strapped on under the rider ("strap", a saddle with girth and stirrups; "harness", a seat frame lashed round a body; "frame", a
// riding frame braced between the wings and the neck; "bowl", a shallow cup the rider sits in, bobbing on the Blob; "girth", a band
// right round the worm's body, the seat on its back behind the head); `seatX`: tiles along its facing from the middle of its feet
// (+ toward the head); `band` / `bandX`: the body's width where a girth goes round it, and its axis from the seat (tiles along facing); `bob`: how far a seat bobs with the body, in tiles; `speed`: walking speed multiplier while riding; `jump`: jump time multiplier (dodges unchanged).
export const MOUNT_BEASTS = {
  stalker: { name: "The Stalker", pen: 2, scale: 1.4, seat: .64, seatX: .06, saddle: "strap", speed: 1.75, jump: 1.6 },
  morphingBlob: { name: "The Morphing Blob", pen: 2, scale: 1.7, seat: .9, saddle: "bowl", bob: .07, speed: 1.45, jump: 1.5 },
  tremorWorm: { name: "The Tremor Worm", pen: 3, scale: 1.85, seat: 2.95, seatX: -.4, band: .9, bandX: .1, saddle: "girth", speed: 1.6, jump: 1.5 },
  mountainTurtle: { name: "The Mountain Turtle", pen: 4, scale: 2.5, seat: 1.72, seatX: .1, saddle: "harness", speed: 1.4, jump: 1.45 },
  astralWorm: { name: "The Astral Worm", pen: 3, scale: 1.35, seat: .44, seatX: .35, saddle: "harness", speed: 1.7, jump: 1.6 },
  briarStag: { name: "The Briar Stag", pen: 3, scale: 1.9, seat: 1.44, seatX: .16, saddle: "strap", speed: 1.85, jump: 1.7 },
  ashenMoth: { name: "The Ashen Moth", pen: 3, scale: 1.8, seat: 1.32, saddle: "frame", speed: 1.7, jump: 1.75 },
  crimsonTyrant: { name: "The Crimson Tyrant", pen: 4, scale: 2.3, seat: 1.8, seatX: .3, saddle: "frame", speed: 1.7, jump: 1.75 },
  doomChaser: { name: "The Doom Chaser", pen: 4, scale: 2.3, seat: 1.78, seatX: .3, saddle: "frame", speed: 1.75, jump: 1.75 },
};
// 2026-12-30 (Tim: "they can be smaller versions of the beasts so riding them makes more sense... some of these beasts are large"): each
// caught beast is ridden at its rideable scale, MOUNT_LOOK.worldScale is the size it is met at. The big five shrink (the Turtle 3.92 to
// 2.5, the Tyrant and the Chaser to 2.3, the Stag to 1.9, the Worm to 1.85, the Moth to 1.8, the Blob to 1.7), the Stalker and the
// Astral Worm stay; `seat`, `seatX`, `band` and `bob` follow the drawing (measured from the drawn back at that scale), and the seat is
// still where hostile blows find the rider (riderLiftOf). Presentation and the rider's lift only: speed, jump and the pen are unchanged.
// 2026-12-30 (Tim: the seats): the Stalker's seat moves back to the middle of its back (seatX .3 to .06: her legs over the middle,
// behind the shoulders), the Briar Stag's back a little (.34 to .16), and the Turtle's is a small chair on its summit (seat 1.66 to
// 1.72, its seat a chair's height over the ledge) where she sits cross-legged (beast-mounts-render.ts MOUNT_SUMMIT_STD).
// Legacy hunt mounts retain their capacity and expiry contract.
export const MOUNT_IDS = Object.keys(MOUNT_BEASTS);
// 2026-11-18 (Tim: "he should be smaller: 20–25% smaller", the saddle "on his back, not positioned inside him"): drawn at 2.1 (was
// 2.7), the seat on the top of the back. `tack: "barrel"` draws the saddle's girth round the barrel (beast-mounts-render.ts) down to
// `belly` (tiles above the feet at the saddle). Presentation only: his contact, reach and attacks (TRICERATOPS_ATTACKS) never read
// the scale; the seat is also where hostile hits find the rider (riderLiftOf), which follows the drawing by design (release 748).
// seatX (2026-11-19, Tim: "mid-back, just behind / almost between the shoulder blades ... I just don't want him to clip into the
// frill"): the saddle just behind the shoulder mass, two thirds of the way from the haunch (was -.6, over the hips), the ridden frill
// smaller and tipped clear of him (triceratops-render.ts TRI_ART.riddenFrill). Standard view; Close View seats the rider over the
// skinned body's saddle (close-view-beast-triceratops.ts TRICERATOPS_RIG.seatF, close-view.ts riddenSeatOnCard).
MOUNT_BEASTS.triceratops = { name: "The Triceratops", pen: 4, scale: 2.1, seat: 1.86, seatX: -.02, saddle: "strap", tack: "barrel", belly: .78, speed: 1.65, jump: 1.5 };
export const PERSISTENT_MOUNT_IDS = ["triceratops"];
// The Boss Forge's mounts (phase 3, 2026-12-29; Tim approved: the Wallwright's after 5 kills, the Keel's later): made by Sela, never
// caught (no world beast carries these ids, so mountIdFor never names them). `seat` (2026-12-29): her feet down inside the Keel and
// the Hodback's turret, so she is drawn sitting in it (forge-mounts.ts FORGE_MOUNTS rider; the seat is also where blows find her). Sidegrades: walking and jump at the low end of the
// caught mounts' range (1.4 to 1.85, 1.45 to 1.75); their worth is their moves (forge-mounts.ts FORGE_MOUNTS). `forged`: kept for good
// (FORGED_MOUNT_IDS: no riding clock, no section count, never let go, never counted in the stable's three); ridden in the open world
// only (MOUNT_PLACES); drawn by forge-mounts-render.ts (Standard View) and forge-mounts-view.ts (Close View).
MOUNT_BEASTS.hodback = { name: "The Hodback", pen: 2, scale: 1.12, seat: .78, saddle: "hod", speed: 1.45, jump: 1.25, forged: true };
MOUNT_BEASTS.littleKeel = { name: "The Little Keel", pen: 2, scale: 1, seat: .82, saddle: "keel", speed: 1.4, jump: 1.35, forged: true };
// The Lynx Engine (2026-12-29; Tim: "a mechanical quadruped... a robot lynx type thing that you can ride"): a lean clockwork cat from the
// four cats' parts, ridden astride on a saddle on its back (2026-12-30: "almost like a horse"; `seat` her feet in its stirrups, the
// same as before, so blows find her where they did); the quickest of the three forged mounts and still at the low end of the caught.
MOUNT_BEASTS.lynxEngine = { name: "The Lynx Engine", pen: 2, scale: 1.1, seat: .74, saddle: "cradle", speed: 1.45, jump: 1.4, forged: true };
export const FORGED_MOUNT_IDS = Object.freeze(["hodback", "littleKeel", "lynxEngine"]);
export const forgedMount = (m) => FORGED_MOUNT_IDS.includes(m?.beast);
// A mount kept for good: the persistent Triceratops, a forged mount, or (given the save) a caught kind Beastmaster keeps (BEASTMASTER.keep,
// caughtKept below): never spent, never let go, outside the stable's three.
export const keptMount = (m, save = null) => persistentMount(m) || forgedMount(m) || (!!save && caughtKept(save, m?.beast));
// Dedicated attacks reuse accepted Dodge and Jump; the rider retains ordinary Attack and spells.
export const TRICERATOPS_ATTACKS = {
  dash: { range: 1.8, arc: 85, damage: 24, stun: .2 },
  landing: { range: 3, arc: 360, damage: 32, stun: .4 },
  drill: { acquire: 5, travel: 3, speed: 5, step: .2, maxSteps: 8, stop: 1.05, contact: 1.2, damage: 12, stun: .08, pulses: 3, pulseMs: 120, windupMs: 100, maxMs: 900 },
  charge: { shortMs: 450, longMs: 950, maxMs: 2500 },
  bash: { range: 2.4, arc: 75, damage: 40, stun: .3, stamina: 8, windupMs: 120 },
  horn: { range: 8, speed: 12, damage: 48, stamina: 14, windupMs: 180, maxProjectiles: 2 },
};
// Tim, 2026-11-18: while riding a Triceratops, slots B, C and D (actions spell, spell2, spell3) become its own attacks and Jump
// reads as its landing. A display and input override only: each press runs the accepted Dodge path (`charge` = the held-Dodge
// charge tier it releases at: 1 the short Bash, 2 the long Horn Shot), the loadout and presets are untouched and nothing is saved.
export const TRICERATOPS_CONTROLS = Object.freeze({
  spell: Object.freeze({ attack: "dash", name: "Horn Dash", charge: 0 }),
  spell2: Object.freeze({ attack: "bash", name: "Bash", charge: 1 }),
  spell3: Object.freeze({ attack: "horn", name: "Horn Shot", charge: 2 }),
  jump: Object.freeze({ normal: "Stomp", silly: "Drill" }),
});
// Where the Horn Shot leaves the horns (the r988 review: it had left under the belly at ground height, hidden behind the mount from the
// rear). Its gameplay origin is `forward` tiles along its aim from the Wayfarer's centre (no point-blank gap: a foe at the horns is still
// met); it is drawn leaving the brow horns' tips, `tip` tiles out and `height` tiles up, and settles onto its true path within `settle`
// seconds (a visual launch, actor-presentation.ts; never so fast that it seems to slide back). `step`: a wall between the body and either
// point stops that point short of it, so neither the shot nor its drawing ever passes through a wall. Damage, speed, range and lifetime
// are TRICERATOPS_ATTACKS.horn's, unchanged. `bashArc`: the Bash's contact arc is drawn at the horns' height.
export const TRICERATOPS_HORN_SHOT = Object.freeze({ forward: 1.4, tip: 2.65, height: .85, settle: .2, step: .25, bashArc: 1.2 });
// Presentation reads accepted gameplay phases; the short contact receipt uses the pause-adjusted clock.
// halfWidth / height: the ridden composite's bounds in tiles (mount, saddle and rider at MOUNT_BEASTS.triceratops.scale).
export const TRICERATOPS_HORN_POSE = Object.freeze({ recoverMs: 240, halfWidth: 3.1, height: 3.05 });
export function triceratopsHornPose(g, mount, now, reduced = false) {
  if (mount?.beast !== "triceratops" || !(g.player?.hp > 0) || g.fallen || g.swimming || g.fall || g.glide || g.droneLift) return null;
  const clock = g.paused && Number.isFinite(g.pauseStarted) ? g.pauseStarted : now, logical = clock - (g.presentationPausedMs || 0);
  if (clock < (g.player.stunnedUntil || 0) || clock < (g.player.heldUntil || 0) || g.mountLeap?.(clock)) return null;
  const q = g.triceratopsCharge, contact = g.triceratopsHornContact, dash = g.triceratopsDash;
  let phase, pitch = 0, reach = 0, lower = 0, aim;
  if (q?.mount === mount.id && q.phase === "hold" && clock >= q.start && clock - q.start <= TRICERATOPS_ATTACKS.charge.maxMs) {
    const t = Math.min(1, (clock - q.start) / TRICERATOPS_ATTACKS.charge.longMs);
    phase = "hold"; pitch = .16 * t; lower = .06 * t; reach = -.035 * t; aim = q;
  } else if (q?.mount === mount.id && q.phase === "windup" && TRICERATOPS_ATTACKS[q.kind]?.windupMs && clock <= q.contactAt) {
    const t = Math.max(0, Math.min(1, 1 - (q.contactAt - clock) / TRICERATOPS_ATTACKS[q.kind].windupMs));
    phase = "windup"; pitch = .16 + .09 * t; lower = .06; reach = -.035 - .045 * t; aim = q;
  } else if (contact?.mount === mount.id && logical >= contact.at && logical - contact.at < TRICERATOPS_HORN_POSE.recoverMs) {
    const t = 1 - (logical - contact.at) / TRICERATOPS_HORN_POSE.recoverMs;
    phase = contact.kind; pitch = (phase === "bash" ? .1 : -.12) * t; reach = (phase === "bash" ? .16 : -.1) * t; lower = .025 * t; aim = contact;
  } else if (dash?.mount === mount.id && clock < dash.until) {
    phase = "dash"; pitch = .12; reach = .08; lower = .035; aim = dash;
  } else return null;
  const amount = reduced ? .4 : 1;
  return { phase, pitch: pitch * amount, reach: reach * amount, lower: lower * amount, x: aim.x, y: aim.y };
}
// The leap receipt resumes its remaining travel and contacts; elapsed time also anchors the shared pose.
// Additive schema-14 action receipt. Unknown future versions stay opaque and never execute here.
export function normalizeTriceratopsDrill(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  if (Number.isInteger(raw.v) && raw.v > 1) return { ...raw };
  const C = TRICERATOPS_ATTACKS.drill, text = v => typeof v === "string" && v.length > 0 && v.length <= 512, number = (v, lo, hi) => Number.isFinite(v) && v >= lo && v <= hi;
  if (raw.v !== 1 || !["overworld", "dungeon"].includes(raw.area) || !["areaId", "levelId", "mount"].every(k => text(raw[k])) || raw.variant !== "silly" || !(raw.target === null || text(raw.target))) return null;
  if (!number(raw.elapsed, 0, C.maxMs) || !number(raw.jumpLeft, 1e-6, 10000) || !number(raw.drillLeft, 1e-6, C.maxMs) || !number(raw.nextLeft, 0, Math.max(C.windupMs, C.pulseMs)) || !number(raw.travel, 0, C.travel) || !Number.isInteger(raw.pulses) || !number(raw.pulses, 0, C.pulses) || !number(raw.hp, 1e-6, 1e9) || !["atX", "atY"].every(k => number(raw[k], -1e4, 1e4)) || !["x", "y"].every(k => number(raw[k], -1, 1)) || Math.abs(Math.hypot(raw.x, raw.y) - 1) > 1e-6) return null;
  if (Math.abs(raw.elapsed + raw.drillLeft - Math.min(C.maxMs, raw.elapsed + raw.jumpLeft)) > 1e-5 || raw.pulses > 0 && (raw.elapsed < C.windupMs + (raw.pulses - 1) * C.pulseMs || raw.nextLeft > C.pulseMs) || raw.pulses === 0 && raw.elapsed + raw.nextLeft < C.windupMs - 1e-5) return null;
  return { ...raw };
}
export const TRICERATOPS_DRILL_POSE = Object.freeze({ halfWidth: 3.3, height: 4.1, below: 2.2, pivot: 1.05, turns: 2 });
export const TRICERATOPS_COMPOSITE = Object.freeze({ halfWidth: 3.7, drillHeight: 7.3, frameHeight: 7.7, normalHeight: 3.4, cameraPull: 2.3, margin: .1 });
// Close View: `riddenBody` draws the ridden Triceratops as its skinned body (close-view-beast-triceratops.ts) with the saddle and
// rider on its card (Tim approved, 2026-11-18); false keeps the whole ridden composite (mount, saddle, rider) on the card, as release 988 framed it. Wild herds
// always use the body. One switch, presentation only.
export const TRICERATOPS_CLOSE_VIEW = Object.freeze({ riddenBody: true });
// The rotating side portrait of release 988 (kept for its bounds; the drill is now drawn upright, 2026-11-18). Bounds include the
// saddle and rider.
export function triceratopsDrillFrame(pose, aim = pose, jump = 0) {
  const angle = (Math.atan2(aim.y, aim.x) + pose.bank) * pose.turnIn;
  const c = Math.cos(angle), s = Math.sin(angle), B = TRICERATOPS_HORN_POSE;
  let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity;
  for (const x of [-B.halfWidth, B.halfWidth]) for (const y of [-B.height, 0]) {
    const dy = (y + pose.pivot) * pose.roll, xx = x * c - dy * s, yy = x * s + dy * c - pose.pivot;
    left = Math.min(left, xx); right = Math.max(right, xx); top = Math.min(top, yy); bottom = Math.max(bottom, yy);
  }
  const clearance = Math.max(0, bottom - jump + .02);
  return { angle, clearance, halfWidth: Math.max(Math.abs(left), Math.abs(right)), height: -top + clearance, bottom: bottom - clearance - jump };
}
// The drill's whirlwind (both views): `turns` turns of its bands over the drill; under Reduced Motion a slow `quiet` radians a second.
export const TRICERATOPS_WHIRL = Object.freeze({ turns: 4, quiet: .8 });
export function triceratopsWhirlAngle(elapsedMs, totalMs, reduced = false) {
  const e = Math.max(0, Number(elapsedMs) || 0);
  return reduced ? TRICERATOPS_WHIRL.quiet * e / 1000 : Math.PI * 2 * TRICERATOPS_WHIRL.turns * Math.min(1, e / Math.max(1, Number(totalMs) || 1));
}
// The Silly Goose drills tail first: it faces away from the drill's aim (the view's facing when the camera gives one).
export function triceratopsDrillFacing(viewFacing, pose) {
  if (viewFacing === "left" || viewFacing === "right") return viewFacing === "left" ? "right" : "left";
  if (viewFacing === "up" || viewFacing === "down") return viewFacing === "up" ? "down" : "up";
  return Math.abs(pose.x) >= Math.abs(pose.y) ? (pose.x < 0 ? "right" : "left") : (pose.y < 0 ? "down" : "up");
}
export function triceratopsDrillPose(g, mount, now, reduced = false) {
  const q = g.triceratopsJump, clock = g.paused && Number.isFinite(g.pauseStarted) ? g.pauseStarted : now;
  if (mount?.beast !== "triceratops" || mount.variant !== "silly" || q?.kind !== "drill" || q.mount !== mount.id || q.start !== g.jumpStart || q.until !== g.jumpUntil || !(clock >= q.start && clock < q.drillUntil) || !(g.player?.hp > 0) || g.player.hp < q.hp || g.fallen || g.swimming || g.fall || g.glide || g.droneLift || g.plunge || g.cycloneHeel || g.shadowDash || g.artRush || g.wallCling || g.wallKick || clock < (g.player.stunnedUntil || 0) || clock < (g.player.heldUntil || 0) || clock < (g.player.dodgeUntil || 0)) return null;
  const t = Math.max(0, Math.min(1, (clock - q.start) / Math.max(1, q.drillUntil - q.start))), roll = Math.cos(t * Math.PI * 2 * TRICERATOPS_DRILL_POSE.turns);
  return { x: q.x, y: q.y, bank: reduced ? .08 : .12 * Math.sin(t * Math.PI * 2), roll: reduced ? 1 : Math.sign(roll || 1) * Math.max(.2, Math.abs(roll)), pivot: TRICERATOPS_DRILL_POSE.pivot, turnIn: Math.min(1, t / .15, (1 - t) / .15) , spin: reduced ? 0 : t * Math.PI * 2 * TRICERATOPS_DRILL_POSE.turns };
}
export const TRICERATOPS_RIDE = { health: 180, defeats: 3, recoveryTransitions: 20, recentLocations: 6, hotelVersion: 1 };
export const persistentMount = (m) => PERSISTENT_MOUNT_IDS.includes(m?.beast);
// (Withdrawn 2026-12-29, MOUNT_PLACES below: the room check stays, used by no mount now.) Tim, 2026-11-20: the persistent Triceratops may be called and ridden indoors too (Pentagons, arcologies, keeps, dungeons), only where
// there is room for her. Roomy: of the floor tiles whose centres lie within `radius` tiles of the Wayfarer's footing (her length with
// the tail is about four and a half tiles), at least `minOpen` are open floor, and every one within `body` (her trunk) is open, with no
// doorway. A three-wide corridor (15 of 21 open) or a doorway is cramped; a room five tiles across or more is roomy. Caught mounts stay
// outdoors. game.ts mountRoomy judges it (on a call, and when her footing moves into a new tile); `cramped` / `climbDown`: the messages.
// Tim, 2026-12-29 ("they should work similar to the Triceratops, pretty much identically in their rules where they can go"): the Boss
// Forge's mounts go where she goes, by the same rule paths (INDOOR_MOUNT_IDS: the room check, the Beast Hotel, the area load, the hold of
// Act indoors). Terraces, falls and a mount's leap were already one rule for every mount (game.ts FALL_MODES.mount, mountLeap).
export const TRICERATOPS_INDOOR = Object.freeze({ radius: 2.25, minOpen: .85, body: 1.5,
  cramped: "Too cramped in here for her: find a bigger room.", climbDown: "Too cramped here: you climb down." });
// Where a mount may be ridden (Tim, 2026-12-29: "we shouldn't be able to use mounts in the dungeon. Let's just revert to the way the
// mounts functioned previously, as far as where we can use them"). As before release 1513: every mount in the open world; indoors
// (every area that is not the overworld: dungeons, Pentagons, buildings, keeps, castles, the Deep) none, but for the Triceratops in
// her own Beast Hotel (`hotel`). The forged mounts (the Hodback, the Little Keel, the Lynx Engine) keep the caught mounts' rule.
// `indoors`: mounts ridden in any interior where there is room (TRICERATOPS_INDOOR, game.ts mountRoomy); none now, so a call indoors is
// refused and a ride is set down at the door (game.ts mountArea), the mount waiting in the stable.
export const MOUNT_PLACES = Object.freeze({ hotel: Object.freeze([...PERSISTENT_MOUNT_IDS]), indoors: Object.freeze([]) });
export const INDOOR_MOUNT_IDS = MOUNT_PLACES.indoors;
export const indoorMount = (m) => INDOOR_MOUNT_IDS.includes(m?.beast);
export const hotelMount = (m) => MOUNT_PLACES.hotel.includes(m?.beast);
export const triceratopsVariant = (actor) => actor?.triceratopsDisposition === "silly" || actor?.variant === "silly" ? "silly" : "normal";
export const SADDLE_NAMES = { strap: "Saddled", harness: "Harnessed", frame: "Riding frame", bowl: "Riding bowl", girth: "Girth-strapped", hod: "Hod saddle", keel: "Keel howdah", cradle: "Engine cradle" };
// ---------------------------------------------------------------- Mount polish (Tim, 2026-12-29)
// "Saddles, and the mounting animations for all the mounts you get from creatures... make sure all the mounting features for each
// creature and beast work well." One row per rideable kind, presentation only (both views read it; nothing is saved):
//   worldScale  the size it is met at in the world (MOUNT_BEASTS.scale is the rideable size it is drawn at under her)
//   tack        how its saddle is built (beast-mounts-render.ts): "blanket" a cloth and a deep seat, the girth round the barrel down to
//               `belly` and a near flap over her leg (the Triceratops' tack, release 988, in the beast's own colours); "summit" the
//               Turtle's harness on its summit (its old look, restored 2026-12-30), ropes down its top courses to `belly`; "frame" a riding frame braced over the shoulders, a slung seat
//               and its chains down to `belly`; "girth" a band round the body and a seat on it; "bowl" a riveted cup; "forged" its own
//               seat (forge-mounts-render.ts). Every tack but the forged has a near layer drawn over the rider's leg, so she sits astride.
//   cloth / clothDark / trim  the tack's colours; `width` the saddle's size against the body (its unit is u, as before)
//   belly       tiles above the feet at the saddle where the girth or the chains end (never through the body, never to the ground)
//   hop         share of the beast's own stride hop (monster-render.ts lifts a pack beast hopLift x .2 tiles) the seat rides with it
//   anim        its mount and dismount (MOUNT_ANIM): "vault" she springs up as it comes under her; "kneel" a big beast lowers itself,
//               she steps on, it stands; "hop" into the Blob's bowl, which squashes as she lands; "climb" the Worm rises out of the
//               ground and she climbs its neck; "step" she steps down into a forged mount's seat
//   card        Close View: the ridden composite's half width and height in tiles (mount, saddle and rider on one card; wide enough for its
//               mount animation's `side` too), as the Triceratops
//               has (TRICERATOPS_COMPOSITE); null for the Triceratops (its own bounds) and the forged mounts (drawn as models)
export const MOUNT_LOOK = Object.freeze({
  stalker: Object.freeze({ worldScale: 1.4, tack: "blanket", cloth: "#34465f", clothDark: "#1f2a3a", trim: "#c8ccd4", width: .85, belly: .32, hop: .2, anim: "vault", card: Object.freeze([2.6, 2.05]) }),
  morphingBlob: Object.freeze({ worldScale: 1.96, tack: "bowl", cloth: "#8a5a2e", clothDark: "#5a3418", trim: "#e0a868", width: 1.35, belly: .5, hop: .2, anim: "hop", card: Object.freeze([1.8, 2.6]) }),
  tremorWorm: Object.freeze({ worldScale: 2.3, tack: "girth", cloth: "#6b4a2a", clothDark: "#3a2112", trim: "#c9a05a", width: 1, belly: 1.6, hop: .2, anim: "climb", card: Object.freeze([2, 5.2]) }),
  mountainTurtle: Object.freeze({ worldScale: 3.92, tack: "summit", cloth: "#5b6b3a", clothDark: "#36401f", trim: "#c9a05a", width: 1.1, belly: 1.05, hop: .2, anim: "kneel", card: Object.freeze([2.9, 3.05]) }),
  astralWorm: Object.freeze({ worldScale: 1.35, tack: "blanket", cloth: "#2c2550", clothDark: "#17122e", trim: "#b9a8ff", width: .8, belly: .12, hop: 0, anim: "vault", card: Object.freeze([3, 1.9]) }),
  briarStag: Object.freeze({ worldScale: 2.36, tack: "blanket", cloth: "#3d5f34", clothDark: "#233a1d", trim: "#d6b46a", width: 1, belly: .86, hop: .2, anim: "vault", card: Object.freeze([3, 3.9]) }),
  ashenMoth: Object.freeze({ worldScale: 2.16, tack: "frame", cloth: "#5a4a3a", clothDark: "#2e241a", trim: "#d0a060", width: .9, belly: .95, hop: .2, anim: "kneel", card: Object.freeze([2.4, 2.7]) }),
  crimsonTyrant: Object.freeze({ worldScale: 3.51, tack: "frame", cloth: "#2a2a30", clothDark: "#141418", trim: "#d8b060", width: 1.1, belly: 1, hop: .2, anim: "kneel", card: Object.freeze([6.1, 4.2]) }),
  doomChaser: Object.freeze({ worldScale: 3.38, tack: "frame", cloth: "#6a1f28", clothDark: "#3a0f14", trim: "#c0c4cc", width: 1.1, belly: 1, hop: .2, anim: "kneel", card: Object.freeze([4.6, 4]) }),
  triceratops: Object.freeze({ worldScale: 2.7, tack: "blanket", cloth: "#8a2c34", clothDark: "#5a1a20", trim: "#c9a05a", width: 1, belly: .78, hop: 0, anim: "vault", card: null }),
  hodback: Object.freeze({ worldScale: 1.12, tack: "forged", cloth: "", clothDark: "", trim: "", width: 1, belly: 0, hop: 0, anim: "step", card: null }),
  littleKeel: Object.freeze({ worldScale: 1, tack: "forged", cloth: "", clothDark: "", trim: "", width: 1, belly: 0, hop: 0, anim: "step", card: null }),
  lynxEngine: Object.freeze({ worldScale: 1.1, tack: "forged", cloth: "", clothDark: "", trim: "", width: 1, belly: 0, hop: 0, anim: "step", card: null }),
});
// The mount and dismount (Tim: "a short animation... skippable by input; reduced motion means instant"). `up` / `down`: seconds. The
// pose runs on k, 0 on the ground beside it to 1 seated (a dismount runs it backwards). `arc`: her spring over the seat (a share of
// the seat's height); `kneel`: how far the body lowers (a share of its height, squashed at its feet, saddle and all); `side`: tiles
// behind her the mount stands as it comes in (it walks under her); `fade`: the share of k over which it fades in (and out on a
// dismount: gone back to the stable); `lean`: her lean into the move, radians. Presentation only: she is riding (or not) the frame she
// asks; any move, attack, jump or dodge ends the animation there and then (Game.tickMountAnim).
export const MOUNT_ANIM = Object.freeze({
  vault: Object.freeze({ up: .55, down: .45, arc: .28, kneel: .1, side: .9, fade: .3, lean: .14 }),
  kneel: Object.freeze({ up: .65, down: .5, arc: .12, kneel: .32, side: .6, fade: .3, lean: .1 }),
  hop: Object.freeze({ up: .5, down: .4, arc: .55, kneel: .3, side: .5, fade: .3, lean: .08 }),
  climb: Object.freeze({ up: .65, down: .5, arc: .08, kneel: .6, side: 0, fade: .25, lean: .12 }),
  step: Object.freeze({ up: .45, down: .4, arc: .2, kneel: .08, side: .6, fade: .3, lean: .1 }),
});
export const mountLook = (beast) => MOUNT_LOOK[beast] || null;
const clamp01 = (v) => v < 0 ? 0 : v > 1 ? 1 : v, smooth = (v) => { const x = clamp01(v); return x * x * (3 - 2 * x); };
// The pose at k (0 on the ground, 1 seated), written into `out` (no allocation): `rider` her height as a share of the seat's (over 1
// on her spring), `dx` the mount's offset in tiles along its facing (negative: behind her), `kneel` the body's lowering (0..1 of the
// style's `kneel`), `squash` the body's height factor, `alpha` the mount's, `lean` hers. Pure.
export function mountAnimPose(beast, k, out = {}) {
  const A = MOUNT_ANIM[MOUNT_LOOK[beast]?.anim] || MOUNT_ANIM.vault, style = MOUNT_LOOK[beast]?.anim || "vault", t = clamp01(Number(k) || 0);
  let r, kn;
  if (style === "kneel") { kn = t < .55 ? 1 : 1 - smooth((t - .55) / .45); r = smooth((t - .15) / .45); }
  else if (style === "hop") { r = smooth((t - .2) / .6); kn = Math.max(0, 1 - Math.abs(t - .82) / .18); }
  else if (style === "climb") { kn = 1 - smooth(t / .45); const c = clamp01((t - .2) / .8) * 3, i = Math.min(2, Math.floor(c)); r = (i + smooth(c - i)) / 3; }
  else { r = smooth((t - .2) / .7); kn = Math.sin(Math.PI * clamp01(t / .7)); }
  out.rider = r + A.arc * Math.sin(Math.PI * r) * (r < 1 ? 1 : 0); out.dx = -A.side * (1 - smooth(t / .5)); out.kneel = kn;
  out.squash = 1 - A.kneel * kn; out.alpha = smooth(t / A.fade); out.lean = A.lean * Math.sin(Math.PI * r); out.k = t; return out;
}
// The animation showing now, or null: { mount, kind: "up" | "down", k, pose }. `g.mountAnim` (Game: { kind, mount: { id, beast,
// variant }, at, ms } on the logical clock) runs out on its own; reduced motion never shows one. One reused result (no allocation).
const ANIM_NOW = { mount: null, kind: "", k: 1, pose: {} };
export function mountAnimNow(g, now, reduced = false, out = ANIM_NOW) {
  const q = g?.mountAnim; if (!q || reduced || !q.mount || !MOUNT_LOOK[q.mount.beast]) return null;
  const clock = g.paused && Number.isFinite(g.pauseStarted) ? g.pauseStarted : now, logical = clock - (Number(g.presentationPausedMs) || 0), e = (logical - q.at) / Math.max(1, q.ms);
  if (!(e >= 0 && e < 1)) return null;
  const k = q.kind === "down" ? 1 - e : e;
  out.mount = q.mount; out.kind = q.kind; out.k = k; mountAnimPose(q.mount.beast, k, out.pose); return out;
}
// A new animation record (Game.summonMount / dismount), its length from MOUNT_ANIM.
export function mountAnimRecord(kind, m, logicalNow) {
  const A = MOUNT_ANIM[MOUNT_LOOK[m?.beast]?.anim]; if (!A || !m) return null;
  return { kind, mount: { id: m.id, beast: m.beast, variant: m.variant === "silly" ? "silly" : "normal" }, at: Number(logicalNow) || 0, ms: Math.round((kind === "down" ? A.down : A.up) * 1000) };
}
// Never penned or caught (Tim, 2026-11-04; the Nanobot Knight the same day: "not rideable").
export const MOUNT_NEVER = ["questingBeast", "psychicCrystal", "voidWalker", "lightningGiant", "nanobotKnight"];
// `cap` mounts in the stable; a catch beyond it lets the oldest go. `seconds` / `sections`: a mount's riding life (Tim: "10–15
// minutes... or 30–40 unique sections"). `knockoff`: one frame's loss of this share of maximum health throws the Wayfarer off.
// `sense`: a pen is sized for the biggest catchable beast within this many tiles (building.ts PEN_COST prices each size).
// Tim, 2026-11-04: "The mounts shouldn't give you any extra defense. You're just riding them. If you take them into fire or something,
// it should hurt the character. The only defense they give you: if you go into lava, it's not an instant kill, it's like a two-second
// kill." `lavaSeconds`: standing in lava on a mount takes this long to burn through full health (on foot lava kills at once).
// `callHold` (Tim, 2026-11-18: "About 0.6 s"): seconds holding Act, with nothing near, to call the mount or get down; a tap does neither.
export const MOUNT_RIDE = { cap: 3, seconds: 720, sections: 35, knockoff: .35, sense: 14, lavaSeconds: 2, callHold: .6,
  lavaWade: "Your mount wades into the lava and it burns you both: ride out of it, now!", lavaDeath: "The lava burns through the saddle, and takes the Wayfarer." };
// Release 748 (Tim, 2026-11-04: "hits should land on the rider where drawn"): how far above its feet the rider sits, in tiles. While
// mounted, the hostile phase of each frame sees the Wayfarer there (game.ts riderUp / riderDown); terrain stays at the feet.
export const riderLiftOf = (m) => Number(MOUNT_BEASTS[m?.beast]?.seat) || 0;

// Which mount a live actor would be, or null. `never` names an excluded beast.
export function mountIdFor(e) {
  if (!e) return null;
  if (e.kind === "triceratops") return "triceratops";
  if (e.stalker && !e.stalkerKin && !e.stalkerDecoy) return "stalker";
  if (e.worldBeast && MOUNT_BEASTS[e.worldBeast]) return e.worldBeast;
  return null;
}
export function neverCaught(e) { return !!e && (e.questingBeast || MOUNT_NEVER.includes(e.worldBeast) || e.worldBeast === "rendhorn" /* the Rendhorn (Tim, 2026-12-31: "not something you can capture"): no pen, mount or stable */); }
// A real hunt actor (never a copy, decoy, mirage, summon, passing beast or one already leaving).
export const catchableActor = (e) => !!e && !e.dead && e.hp > 0 && !e.summonedBy && !e.illusion && !e.astralCompanionOf && !e.astralOwner && !e.passingBeast && !e.noRewards && !e.beastHotelOpponent && !!mountIdFor(e);
// Why a beast in a closed pen gets away, or null when the roll may be tried.
export function catchRefusal(e, pen) {
  if (neverCaught(e)) return `${e.questingBeast ? "The Questing Beast" : nameOf(e.worldBeast)} cannot be penned: it is through the walls before they close.`;
  const id = mountIdFor(e); if (!id || !catchableActor(e)) return "Nothing that can be caught is inside it.";
  const need = MOUNT_BEASTS[id].pen;
  if ((Number(pen?.size) || 2) < need) return `${MOUNT_BEASTS[id].name} is too big for this pen: it takes one ${need}×${need}.`;
  if (e.retreating || e.fleeTo || e.untargetable || e.aloft || e.hidden) return `${MOUNT_BEASTS[id].name} slips out before the pen can close on it.`;
  return null;
}
const nameOf = (id) => ({ psychicCrystal: "The Psychic Crystal", voidWalker: "The Void Walker", lightningGiant: "The Lightning Giant", nanobotKnight: "The Nanobot Knight" })[id] || "It";
// One roll per closing (hashed by beast, pen and closer), at the Stalker's trap odds of its health.
export function catchRoll(e, pen, salt = "") {
  return (hashSeed(`${e.id}:catch:${pen?.id}:${salt}`) % 1000) / 1000 < trapChance(e.hp / Math.max(1, e.maxHp));
}

// save.mounts = { stable: [{ id, beast, caughtAt, left, seen: ["rx,ry"] }], riding: id | null, seq, caught: { beast: n } }
// (additive at schema 14). `left` riding seconds; `seen` the different sections ridden (at most MOUNT_RIDE.sections).
function cleanMount(m) {
  if (!m || typeof m !== "object" || typeof m.id !== "string" || !MOUNT_BEASTS[m.beast]) return null;
  const left = Math.max(0, Math.min(MOUNT_RIDE.seconds, Number.isFinite(Number(m.left)) ? Number(m.left) : MOUNT_RIDE.seconds));
  const seen = (Array.isArray(m.seen) ? m.seen : []).filter((k, i, a) => typeof k === "string" && /^-?\d+,-?\d+$/.test(k) && a.indexOf(k) === i).slice(0, MOUNT_RIDE.sections);
  if (persistentMount(m)) {
    m.variant = triceratopsVariant(m);
    m.hp = Math.max(0, Math.min(TRICERATOPS_RIDE.health, Number.isFinite(Number(m.hp)) ? Number(m.hp) : TRICERATOPS_RIDE.health));
    m.defeats = Math.max(0, Math.min(TRICERATOPS_RIDE.defeats, Math.floor(Number(m.defeats) || 0)));
    if (m.recovery && typeof m.recovery === "object" && !Array.isArray(m.recovery)) {
      const r = m.recovery;
      r.progress = Math.max(0, Math.min(TRICERATOPS_RIDE.recoveryTransitions, Math.floor(Number(r.progress) || 0)));
      r.recent = (Array.isArray(r.recent) ? r.recent : []).filter(k => typeof k === "string").slice(-TRICERATOPS_RIDE.recentLocations);
      r.opponentId = typeof r.opponentId === "string" ? r.opponentId : `hotel-opponent:${m.id}`;
      r.encounterStarted = r.encounterStarted === true; r.encounterComplete = r.encounterComplete === true;
    } else m.recovery = null;
  } else if (forgedMount(m)) { m.forged = true; } // forge-mounts.ts ensureForgedRecord normalises its moves' clocks (boss-forge.ts ensureBossForge)
  else if (left <= 0 || seen.length >= MOUNT_RIDE.sections) return null;
  return Object.assign(m, { left, seen, caughtAt: Math.max(0, Number(m.caughtAt) || 0) }); // in place: callers keep their record
}
export function ensureMounts(save) {
  const q = save.mounts && typeof save.mounts === "object" && !Array.isArray(save.mounts) ? save.mounts : {};
  const all = removeFreeTriceratops(q, (Array.isArray(q.stable) ? q.stable : []).map(cleanMount).filter(Boolean).filter((m, i, a) => a.findIndex((o) => o.id === m.id) === i)); // before the one-of-each-variant rule, so a caught one is never shadowed by the gift
  const bonded = all.filter(m => !keptMount(m, save) && keepEarned(save, m.beast)); // earned for Beastmaster (catches and research): never trimmed away while it is unset
  const temporary = all.filter(m => !keptMount(m, save) && !bonded.includes(m)).slice(-MOUNT_RIDE.cap).concat(bonded);
  const permanent = all.filter(persistentMount).filter((m, i, a) => a.findIndex(o => o.beast === m.beast && o.variant === m.variant) === i)
    .concat(all.filter(forgedMount).filter((m, i, a) => a.findIndex(o => o.beast === m.beast) === i)) // one of each forged mount
    .concat(all.filter(m => !persistentMount(m) && !forgedMount(m) && keptMount(m, save))); // a caught kind Beastmaster keeps (BEASTMASTER.keep)
  const stable = all.filter(m => temporary.includes(m) || permanent.includes(m));
  const caught = q.caught && typeof q.caught === "object" ? Object.fromEntries(Object.entries(q.caught).map(([k, v]) => [k, Math.max(0, Math.floor(Number(v) || 0))])) : {};
  save.mounts = Object.assign(q, { stable, riding: stable.some((m) => m.id === q.riding && !m.recovery && (!persistentMount(m) || m.hp > 0)) ? q.riding : null, seq: Math.max(0, Math.floor(Number(q.seq) || 0)), caught });
  ensureHatchling(save.mounts); // the Triceratops hatchling (hatchling.ts)
  ensureBeastmaster(save.mounts); // Beastmaster's companion (BEASTMASTER below)
  return save.mounts;
}
// Tim, 2026-11-19: the free Triceratops (release 734's production gift, ids "mount-free-triceratops-v1" and its "-n" suffixes) is
// taken from every journey, once (`freeTriceratopsRemoved` records it). Caught Triceratops and every other mount are untouched.
// Riding it, the Wayfarer is set down where it stood (`freeTriceratopsDismount`: game.ts moves them to safe footing on load).
export const FREE_TRICERATOPS_ID = /^mount-free-triceratops-v1(-\d+)?$/;
export const FREE_TRICERATOPS_REMOVAL = 1;
function removeFreeTriceratops(q, all) {
  if (Number(q.freeTriceratopsRemoved) >= FREE_TRICERATOPS_REMOVAL) return all;
  q.freeTriceratopsRemoved = FREE_TRICERATOPS_REMOVAL;
  const free = all.filter(m => persistentMount(m) && FREE_TRICERATOPS_ID.test(m.id)); if (!free.length) return all;
  if (free.some(m => m.id === q.riding)) { q.riding = null; q.freeTriceratopsDismount = true; }
  if (free.some(m => m.id === q.last)) delete q.last;
  return all.filter(m => !free.includes(m));
}
// Release 734's production gift, withdrawn (Tim, 2026-11-19: every journey earns the Triceratops through the Beast Hotel rescue,
// hatchling.ts). Kept as the production load/save hook: it only normalises the stable now (ensureMounts removes the old gift once).
export function ensureProductionTriceratops(save) { ensureMounts(save); return save; }
export const mountById = (save, id) => ensureMounts(save).stable.find((m) => m.id === id) || null;
export const ridingMount = (save) => { const q = save.mounts; return q?.riding ? q.stable?.find((m) => m.id === q.riding) || null : null; };
export const mountName = (m) => persistentMount(m) && m.variant === "silly" ? "The Silly Goose Triceratops" : MOUNT_BEASTS[m?.beast]?.name || "Your mount";
export const mountSectionsLeft = (m) => MOUNT_RIDE.sections - (m?.seen?.length || 0);
// "12:00 · 35 sections" style remaining-life text.
export function mountLifeText(m, save = null) { if (forgedMount(m)) return "forged at the Boss Forge · yours for good"; if (save && caughtKept(save, m?.beast)) return "yours for good (Beastmaster)"; if (persistentMount(m)) return m.recovery ? `Beast Hotel · ${m.recovery.progress}/${TRICERATOPS_RIDE.recoveryTransitions} recovery` : `permanent companion · ${Math.ceil(m.hp)}/${TRICERATOPS_RIDE.health} health · ${m.defeats}/${TRICERATOPS_RIDE.defeats} defeats`; const s = Math.ceil(m.left), mm = Math.floor(s / 60), ss = String(s % 60).padStart(2, "0"); const n = mountSectionsLeft(m); return `${mm}:${ss} of riding · ${n} section${n === 1 ? "" : "s"}`; }

// A catch goes into the stable. Full, the oldest is let go. Returns { mount, released }.
export function stableMount(save, beast, actor = null) {
  const q = ensureMounts(save); if (!MOUNT_BEASTS[beast]) return { mount: null, released: null };
  const keptBefore = caughtKept(save, beast);
  if (!FORGED_MOUNT_IDS.includes(beast)) q.caught[beast] = (q.caught[beast] || 0) + 1; // a forged mount is made, never caught (save.mounts.caught: the catches Beastmaster counts)
  const kept = caughtKept(save, beast), bonded = kept && !keptBefore; // `bonded`: this catch made the kind hers for good (BEASTMASTER.keep)
  const forged = FORGED_MOUNT_IDS.includes(beast), permanent = PERSISTENT_MOUNT_IDS.includes(beast) || forged || kept, variant = triceratopsVariant(actor);
  const owned = permanent && q.stable.find(m => m.beast === beast && (forged || kept || m.variant === variant));
  if (owned) return { mount: owned, released: null, bonded };
  let released = null;
  while (!permanent && q.stable.filter(m => !keptMount(m, save)).length >= MOUNT_RIDE.cap) { let i = q.stable.findIndex((m) => !keptMount(m, save) && m.id !== q.riding); if (i < 0) i = q.stable.findIndex(m => !keptMount(m, save)); released = q.stable.splice(i, 1)[0]; if (released.id === q.riding) q.riding = null; }
  const mount = { id: `mount-${(q.seq += 1)}`, beast, caughtAt: Number(save.playSeconds) || 0, left: MOUNT_RIDE.seconds, seen: [] };
  if (forged) mount.forged = true;
  else if (PERSISTENT_MOUNT_IDS.includes(beast)) Object.assign(mount, { variant, hp: TRICERATOPS_RIDE.health, defeats: 0, recovery: null });
  q.stable.push(mount);
  return { mount, released, bonded };
}
export function releaseMount(save, id) {
  const q = ensureMounts(save), i = q.stable.findIndex((m) => m.id === id); if (i < 0) return null;
  if (keptMount(q.stable[i], save)) return null; // an earned permanent unlock (a forged mount, a kind Beastmaster keeps) cannot be discarded
  const [m] = q.stable.splice(i, 1); if (q.riding === id) q.riding = null; return m;
}
// Mounting in section `key`: it counts as ridden. Returns the mount, or null.
export function startRide(save, id, key = null) {
  const q = ensureMounts(save), m = q.stable.find((o) => o.id === id); if (!m || m.recovery || persistentMount(m) && m.hp <= 0) return null;
  q.riding = m.id; q.last = m.id; if (key) noteRideSection(save, key); return ridingMount(save);
}
export function stopRide(save) { const q = ensureMounts(save), m = ridingMount(save); q.riding = null; return m; }
// Spent: gone from the stable. Returns the message.
function spend(save, m, why) { releaseMount(save, m.id); return `${mountName(m)} has carried you as far as it will ${why}: it leaves you, and is gone from your stable.`; }
// Riding time runs while mounted (never while paused). Returns a message when the mount is spent, else null.
export function tickRide(save, dt) {
  const m = ridingMount(save); if (!m || keptMount(m, save) || !(dt > 0)) return null;
  m.left = Math.max(0, m.left - dt);
  return m.left <= 0 ? spend(save, m, "in time") : null;
}
// A section ridden into. Returns a message when that spends the mount, else null.
export function noteRideSection(save, key) {
  const m = ridingMount(save); if (!m || keptMount(m, save) || typeof key !== "string") return null;
  if (!m.seen.includes(key)) m.seen.push(key);
  return m.seen.length >= MOUNT_RIDE.sections ? spend(save, m, "across the land") : null;
}
// The mount to call when none is named: the one ridden last, else the newest.
export function defaultMount(save) { const q = ensureMounts(save), ready = q.stable.filter(m => !m.recovery); return ready.find((m) => m.id === q.last) || ready[ready.length - 1] || null; }

export const beastHotelId = (home) => `beast-hotel:v1:${home}`;
export const isBeastHotelId = (id) => /^beast-hotel:v1:-?\d+,-?\d+$/.test(id || "");
// Depletions are counted at the health crossing, never again on reload or a later frame.
export function damagePersistentMount(save, amount, { puncture = false, home = "0,0", location = null, beastmaster = false } = {}) {
  const m = ridingMount(save); if (!persistentMount(m) || m.recovery || !(m.hp > 0) || !(amount > 0)) return null;
  if (beastmaster) { // BEASTMASTER (below): a share of the blow, and at nothing (or a punctured lung) it gets back up, still ridden
    const left = puncture ? 0 : m.hp - amount * BEASTMASTER.share;
    if (left > 0) { m.hp = left; return { mount: m, defeated: false, admitted: false }; }
    m.hp = BEASTMASTER.rally * TRICERATOPS_RIDE.health; return { mount: m, defeated: false, admitted: false, rallied: true, puncture };
  }
  m.hp = Math.max(0, m.hp - amount);
  if (!puncture && m.hp > 0) return { mount: m, defeated: false, admitted: false };
  if (m.hp <= 0) m.defeats = Math.min(TRICERATOPS_RIDE.defeats, m.defeats + 1);
  save.mounts.riding = null;
  const admitted = puncture || m.defeats >= TRICERATOPS_RIDE.defeats;
  if (admitted) m.recovery = { reason: puncture ? "puncture" : "defeats", admittedAt: Number(save.playSeconds) || 0, homeAtAdmission: home, progress: 0, recent: location ? [location] : [], lastLocation: location, opponentId: `hotel-opponent:${m.id}:${Number(save.playSeconds) || 0}`, encounterStarted: false, encounterComplete: false };
  else m.hp = TRICERATOPS_RIDE.health;
  return { mount: m, defeated: true, admitted };
}
// Tim, 2026-12-26 ("he takes a share of your healing: if you take a healing potion or something like that, it can heal him"): while
// the Wayfarer rides the persistent Triceratops, a heal she receives from a potion, a healing refrain or skill, her hatchling or a
// Rune Well also mends the mount by `share` of it, as fractions of each one's maximum health: she heals `healed` of `max`, so the
// mount heals share × healed / max × TRICERATOPS_RIDE.health (a potion that restores 30% of her health restores 15% of the
// Triceratops'), never past full. Only the ridden mount: a dismounted mount is in the stable, not in the world (game.ts dismount).
// Lifesteal, heal-on-hit and kill heals, open-ended regeneration and max-health changes are left out (game.ts shareMountHeal).
// A downed mount is never ridden (damagePersistentMount gets her down at 0), and one at the Beast Hotel is not, so neither heals;
// a heal never touches `defeats` or a recovery. Applied at once to the saved mount, so it is resume-safe with nothing pending.
export const MOUNT_HEAL = Object.freeze({ share: .5 });
export function shareMountHeal(save, healed, max) {
  const m = ridingMount(save), H = TRICERATOPS_RIDE.health;
  if (!persistentMount(m) || m.recovery || !(m.hp > 0) || !(healed > 0) || !(max > 0)) return 0;
  const n = Math.min(H - m.hp, MOUNT_HEAL.share * Math.min(1, healed / max) * H); if (!(n > 0)) return 0;
  m.hp += n; return n;
}
export function noteBeastRecoveryTransition(save, location) {
  if (typeof location !== "string" || !location) return;
  for (const m of ensureMounts(save).stable) {
    const r = m.recovery; if (!r || r.lastLocation === location) continue;
    if (r.lastLocation && !r.recent.includes(location) && !isBeastHotelId(location)) r.progress = Math.min(TRICERATOPS_RIDE.recoveryTransitions, r.progress + 1);
    r.lastLocation = location; r.recent = [...r.recent, location].slice(-TRICERATOPS_RIDE.recentLocations);
  }
}
export function retrieveBeast(save, id) {
  const m = mountById(save, id), r = m?.recovery;
  if (!r || !r.encounterComplete) return null;
  m.hp = TRICERATOPS_RIDE.health; m.defeats = 0; m.recovery = null; return m;
}

// ---------------------------------------------------------------- Beastmaster (Tim, 2026-12-27)
// "A passive called Beastmaster that makes your Triceratops not die. It just keeps fighting, it stays with you, so you could stay
// bouncing on it forever. Right now it dies so quickly it's almost useless." A general Transit Lattice passive (`field:beastmaster`,
// lattice-fields.ts FIELD_PASSIVES; one ordinary passive slot), drawn in once a persistent Triceratops is in the stable (caught, or
// grown from the hatchling; one recovering at the Beast Hotel counts). While it is set:
//   sturdier   the ridden Triceratops loses `share` of the health its rider loses (it has a fixed TRICERATOPS_RIDE.health, while
//              hers grows with her level: that is why it fell so fast);
//   never down brought to nothing (or given a punctured lung by a Bad Triceratops) it staggers and gets back up at once with `rally`
//              of its health, still ridden: no fall is counted, no Beast Hotel stay begins, the rider is never set down by it;
//   stays      a Triceratops ridden with it set is remembered (save.mounts.beastmaster.with). Set down by anything but her own
//              choice (her death, water, a skiff, the glider, the robot or drone, a cramped interior, a roof deck), it comes back for
//              her and she is on its back again once the way has been clear for `returnSeconds` s of play (`wait`, saved, so a reload
//              resumes the count). Climbing down herself (hold Act), calling the hatchling, or clearing the passive forgets it.
// Its attacks, their damage and stamina costs are unchanged. One already at the Beast Hotel stays there until retrieved.
// `burst`: the rally's ring at the rider (presentation; game.ts glyphVisuals "burst", rgb as a Boss Echo pop's).
// Tim, 2026-12-29 ("with the Beastmaster skill these mounts won't despawn... they'll just stay with you, and you can use their powers
// until you put them away; the Beastmaster skill makes it so that your mounts don't die"): `mounts` are the beasts it keeps, the
// persistent Triceratops and the Boss Forge's mounts (kept mounts: never spent, never let go). A forged mount has no health to lose, so it
// never falls already; with Beastmaster set it is also never thrown from by a heavy blow (MOUNT_RIDE.knockoff), it is remembered and
// comes back for her as the Triceratops does, and it is offered once one is in the stable. The caught mounts (a riding clock, a
// section count, a stable of three) are not kept by it: their riding life is their whole contract.
export const BEASTMASTER = Object.freeze({ id: "beastmaster", key: "field:beastmaster", name: "Beastmaster", share: .6, rally: .5, returnSeconds: 1.5,
  mounts: Object.freeze([...PERSISTENT_MOUNT_IDS, ...FORGED_MOUNT_IDS]),
  // Tim, 2026-12-29 (later): "Beastmaster can work on all the mounts... you have to catch the monster three times before Beastmaster lets
  // it stick, and its research has to be fully ranked." A caught kind is kept for good (caughtKept) while Beastmaster is set, once
  // save.mounts.caught[kind] reaches `catches` (or its own `catchesBy` count) and its Bestiary research rank is at `research` ("max":
  // bestiary-lore.ts RESEARCH.max). Unset, it rides on its clock again, its catches kept. `catchesBy.questingBeast`: Tim's rule (ten)
  // for the Questing Beast, which can never be caught (MOUNT_NEVER), so it never applies.
  keep: Object.freeze({ catches: 3, research: "max", catchesBy: Object.freeze({ questingBeast: 10 }) }),
  burst: Object.freeze({ radius: 1.6, life: .45, rgb: "150,230,140" }) });
export const beastmasterMount = (m, save = null) => BEASTMASTER.mounts.includes(m?.beast) || (!!save && caughtKept(save, m?.beast));
// Beastmaster's keep of the caught kinds reads the game (game.ts setMountGates, once loaded: this module may not import the Bestiary or
// the Lattice, which reach back here): `on(save)` whether the passive is set, `research(save, kind)` → { rank, max }.
const GATES = { on: (save) => false, research: (save, kind) => ({ rank: 0, max: 1 }) };
export function setMountGates(g) { if (typeof g?.on === "function") GATES.on = g.on; if (typeof g?.research === "function") GATES.research = g.research; }
const safe = (f, d) => { try { return f(); } catch { return d; } };
// A caught kind's progress toward Beastmaster's keep (null for a kind it already keeps or no mount): { catches, need, rank, max, on, earned, kept }.
export function beastmasterProgress(save, beast) {
  if (!MOUNT_IDS.includes(beast) || !save) return null; const K = BEASTMASTER.keep;
  const catches = Math.max(0, Math.floor(Number(save.mounts?.caught?.[beast]) || 0)), need = Number(K.catchesBy[beast]) || K.catches;
  const r = safe(() => GATES.research(save, beast), null) || { rank: 0, max: 1 }, rank = Math.max(0, Number(r.rank) || 0), max = Math.max(1, Number(r.max) || 1);
  const on = !!safe(() => GATES.on(save), false), earned = catches >= need && (K.research !== "max" || rank >= max);
  return { catches, need, rank, max, on, earned, kept: on && earned };
}
const keepEarned = (save, beast) => !!beastmasterProgress(save, beast)?.earned;
export const caughtKept = (save, beast) => !!beastmasterProgress(save, beast)?.kept;
// "Beastmaster: 2/3 catches · research 4/4" for the stable's row (null for a kind it keeps already).
export function beastmasterProgressText(save, beast) { const p = beastmasterProgress(save, beast); return p ? `Beastmaster: ${Math.min(p.catches, p.need)}/${p.need} catches · research ${Math.min(p.rank, p.max)}/${p.max}${p.kept ? " · kept" : p.earned ? " · set Beastmaster to keep it" : ""}` : null; }
export const beastmasterOffered = (save) => (Array.isArray(save?.mounts?.stable) && save.mounts.stable.some((m) => beastmasterMount(m) || keepEarned(save, m.beast))) || (Array.isArray(save?.lattice?.passives) && save.lattice.passives.includes(BEASTMASTER.key));
// save.mounts.beastmaster = { with: mount id | null, wait: s } (additive at schema 14; only once Beastmaster has been ridden with;
// normalised in place, unknown fields kept).
function ensureBeastmaster(q) {
  if (!("beastmaster" in q)) return;
  const r = q.beastmaster; if (!r || typeof r !== "object" || Array.isArray(r)) { delete q.beastmaster; return; }
  if (typeof r.with !== "string" || !r.with || !q.stable.some(m => m.id === r.with)) r.with = null; // (whether it may come back is asked when it would: beastmasterReturning)
  r.wait = Math.max(0, Math.min(BEASTMASTER.returnSeconds, Number.isFinite(Number(r.wait)) ? Number(r.wait) : 0));
}
export function beastmasterRecord(save) { const q = ensureMounts(save); if (!q.beastmaster) q.beastmaster = { with: null, wait: 0 }; return q.beastmaster; }
export function forgetBeastmaster(save) { const r = save?.mounts?.beastmaster; if (r) { r.with = null; r.wait = 0; } }
// The mount that should come back for her now, or null: the remembered one, still in the stable, not recovering, not ridden (a
// Triceratops with health left; a forged mount has none to lose).
export function beastmasterReturning(save) {
  const q = save?.mounts, r = q?.beastmaster; if (!r?.with || q.riding) return null;
  const m = q.stable.find(o => o.id === r.with); return m && beastmasterMount(m, save) && !m.recovery && (!persistentMount(m) || m.hp > 0) ? m : null;
}

