// The Nimbus (Tim, 2026-12-18: "There's a new passive called the Nimbus. You just get to ride around on the nimbus. It makes your
// dodges faster and travel farther. It increases your movement speed also."; 2026-12-19: "you have to find it in the world"; and
// later the same day: a Transit Lattice passive you find; "you're just always on the nimbus... it doesn't change the way the game
// works"; mounts override it). Found at a cloud-rest the game leads her to once hidden conditions are met (nimbus-find.ts), then
// hers at every Infinite tier (Tim: "available from all infinite tiers"). Before the Transit Lattice opens it has its own slot: the
// Arcanum's Wayfarer page, "Found passive", Equip / Unequip, free (`worn`). Once the Lattice opens it moves there (key
// `field:nimbus`, the General group) and takes a passive slot like the others; worn then, it is carried into a free slot, or left
// unequipped and said once when every slot is set (nimbusHandOver). Set in a slot she rides it; cleared she walks. Never offered
// before it is found.
//
// SAVE (additive at schema 14; ensureNimbus in freshSave and migrateSave; unknown fields kept):
//   save.nimbus = { v: 2, owned, worn, handed, find, quest }
//     owned   the cloud found; worn: equipped in its own slot (before the Lattice opens); handed: moved into the Lattice (once);
//     find    the cloud-rest's site; quest: the hidden conditions' lead (nimbus-find.ts NIMBUS_QUEST).
//   Release 1326 (`field:nimbus` picked, no record): found and equipped, in the Lattice as it was. Release 1328 (v 1, `owned`,
//   `ride`): found, and worn when `ride` was on (`ride` is dropped); with the Lattice open, handed over on the next area loaded.
//
// Rules and numbers (all in NIMBUS; game.ts reads them):
//   - speed: `move` is added to her movement bonus only while she rides the cloud (game.ts movement, nimbusSpeed: never on a mount,
//     the Strider Rig, a boat, in the robot or drone, gliding or under the ground), never lifting the bonuses past `moveCeiling`
//     (the Bender's Gourd's Slipstream ceiling): at or over it, it adds nothing.
//   - rises (Tim, 2026-12-26: "the Nimbus can just ride over it, similar to the Strider Rig... but it won't let you do the wall
//     climb"; then "the Nimbus can do two levels, and it can help you get out of water"): while she rides it she rides up `stepUp`
//     (2) height levels without a jump, its own number (the Strider Rig stays at its STRIDER_RIG.climb, 1), through the rig's rule
//     (landscape.ts canStep `entity.stepUp`, set each frame by game.ts from nimbusStepUp), for every move the collision mover makes:
//     a walk, a dodge, a blow or a pull. Anything taller still stops her, and a jump adds nothing to it (a jump reaches one level).
//     Steps down are hers on foot (any drop, the fall and its damage by height). It never gives the rig's wall climb (game.ts
//     rigClimbReady reads the rig itself) or a cling; the great tree's crown, railed bridges and decks keep their own gates.
//     Swimming, the step lifts her out of the water onto a bank up to `stepUp` levels high, never onto higher water
//     (nimbusStepNot, canStep `stepUpNot`): swimming, deep water, drowning and diving are otherwise unchanged.
//   - nothing else: riding changes no other traversal (water, falls, edges, collision and climbing are her own on foot); its
//     hover (nimbusLift) is drawn only, never a height the game reads.
//   - dodges: a dodge begun while she rides the cloud (nimbusRiding: on her own feet, not sailing, diving, gliding, lifted
//     by the drone, mounted, on the Strider Rig, in the robot or under the ground) lasts `dodge.ms` (the Wayfarer's dodge is 260 ms)
//     at `dodge.speed` x the dodge's pace, so it is quicker and goes farther. Its stamina cost, i-frames (420 ms) and every refusal
//     rule are the dodge's own, unchanged; the infinite dodge stays infinite. Other dodges (the Strider Rig's burst, a mount's dash,
//     the skiff's oar burst, the submersible's dive) are untouched.
//   - exact resume: the flag `player.nimbusDodge` (saved as playerRuntime.nimbusDodge only while a Nimbus dodge runs) keeps a dodge
//     resumed mid-flight on its own pace and length.
// The look (nimbus-view.ts): a low pale storm-grey cloud under her feet that drifts, trails wisps when she moves and puffs on a
// dodge. The pools here are presentation only (never saved), made once and reused; nothing is allocated per frame.
import { aboard } from "./boats.js?v=r1529-bc25eb0a0139";
import { TIDEMANTLE } from "./water-traversal.js?v=r1529-bc25eb0a0139";
import { latticePassives, latticeOpen } from "./transit-lattice.js?v=r1529-bc25eb0a0139";
import { registerRelicSource } from "./relic-hunter.js?v=r1529-bc25eb0a0139";
import { striderRiding, STRIDER_RIG } from "./strider-rig.js?v=r1529-bc25eb0a0139";

const f = Object.freeze;
export const NIMBUS_BASE_DODGE = f({ ms: 260, speed: 4.8 }); // combat.ts dodge and game.ts movement, restated for the text and tests
export const NIMBUS = f({
  id: "nimbus", key: "field:nimbus" /* release 1326's Lattice key, converted on load */, name: "The Nimbus",
  // Where it is found (the progression table's row reads this; the site's numbers are nimbus-find.ts NIMBUS_FIND).
  unlock: f({ via: "world", how: "Found once a world at a cloud-rest on open ground", v1: "A cloud-rest on unexplored ground" }),
  stepUp: 2, // height levels ridden up without a jump (Tim, 2026-12-26: "the Nimbus can do two levels"); the Strider Rig stays at its own STRIDER_RIG.climb (1)
  move: .12, // +12% movement speed (Relay Step is +5%, Quickening +12% at rank 0, a Fleet Hand margin +20%)
  moveCeiling: .6, // its part never lifts the movement bonuses past this (benders-gourd.ts slipstream.ceiling)
  dodge: f({ ms: 215, speed: 1.45 }), // 17% quicker, 1.2x as far (and its +12% carries it farther still)
  // The look, in tiles (a tile = 1) and seconds. `hover`: she stands this high on it; `bob` its slow rise and fall (`bobHz`).
  // Wisps: shed behind her feet every `wisp.every` s while she moves faster than `wisp.minSpeed` tiles a second, each living
  // `wisp.life` s. Puffs: `puff.n` thrown out round her feet as a dodge begins, each living `puff.life` s. Pools: `wisp.pool` and
  // `puff.pool`; the quality tiers draw fewer (`tiers`). Reduced motion and safe mode: a still cloud, no wisps, no puffs.
  look: f({
    hover: .16, bob: .022, bobHz: .55, drift: .35, width: .5, depth: .22, thick: .17,
    wisp: f({ pool: 8, every: .07, life: .5, minSpeed: .6, size: .13, grow: 1.6, back: .2 }),
    puff: f({ pool: 6, n: 6, life: .36, size: .12, spread: 1.7 }),
    tiers: f({ low: f({ wisps: 3, puffs: 3, every: .14 }), balanced: f({ wisps: 6, puffs: 4, every: .09 }), full: f({ wisps: 8, puffs: 6, every: .07 }) }),
    // The riding pose (Tim, 2026-12-19: "rather than walking... a nimbus movement pose"): no walk or run cycle while she rides; a
    // balanced stance, leaning into her travel (`lean` radians in Standard View at full pace, `accel` of Close View's body lean,
    // reached at `pace` tiles a second), a slow sway (`sway` radians, `swayHz`). Actions keep their own poses. Reduced motion: still.
    pose: f({ lean: .14, accel: .7, pace: 2.4, sway: .035, swayHz: .45 }),
    flicker: f({ every: 2.6, len: .12 }), // the faint inner lightning: a short flicker once in a while (none under reduced motion)
    colors: f({ belly: "#5d6a82", shade: "#8391a8", body: "#a9b5c6", lit: "#d2dae6", rim: "#eef3f9", sheen: "#8fb1de", spark: "#d6e6ff", shadow: "#0a0f18", wisp: "#c9d3e0" }),
    // Close View's models are lit by the scene (and the torch warms them), so they take a darker slate: the same cloud on screen.
    close: f({ belly: "#46536a", shade: "#68778f", body: "#8593a9", lit: "#a9b5c7", rim: "#c4cedc", wisp: "#9aa7ba" }),
  }),
});
const pct = (v) => Math.round(v * 100);
// The Arcanum's and the How-to's text (progression.ts utility:nimbus, menu-arcanum.ts), its numbers from the table.
export function nimbusText() {
  const D = NIMBUS.dodge, far = D.speed * D.ms / NIMBUS_BASE_DODGE.ms;
  return `A low cloud that rests where the Corridor thins to vapour, and bears whoever it settles under. You move ${pct(NIMBUS.move)}% faster (never past +${pct(NIMBUS.moveCeiling)}% in all). Riding it, your dodges take ${D.ms / 1000} s, not ${NIMBUS_BASE_DODGE.ms / 1000} s, and go ${pct(far - 1)}% farther, more with its speed; their stamina and guard are unchanged. Mounted, aboard, on the Strider Rig, in the robot or gliding, you step off it, and its speed and dodges go with it. It rides up a rise up to ${NIMBUS.stepUp} level${NIMBUS.stepUp === 1 ? "" : "s"} high without a jump, and lifts you out of the water onto a bank as high, but never anything taller and never up a wall. It changes nothing else: swimming, edges and falls are as they are on foot.`;}

// ---------------------------------------------------------------- ownership (save.nimbus)
const plain = (v) => !!v && typeof v === "object" && !Array.isArray(v);
export const NIMBUS_SAVE = f({ v: 2 });
const findRecord = (q) => { if (!plain(q) || !Number.isInteger(q.rx) || !Number.isInteger(q.ry) || !Number.isInteger(q.i) || !["waiting", "opened"].includes(q.state)) return null;
  const out = { ...q, v: q.v === 2 ? 2 : 1 }; for (const k of ["x", "y", "place", "ox", "oy"]) if (out[k] != null && !Number.isFinite(Number(out[k]))) delete out[k]; return out; };
const questRecord = (q) => { const r = plain(q) ? q : {}, out = { ...r, granted: r.granted === true, told: r.told === true, tryAt: Number.isInteger(r.tryAt) && r.tryAt >= 0 ? r.tryAt : -1 }; if (Number.isInteger(r.falls) && r.falls > 0) out.falls = Math.min(r.falls, 1e6); else delete out.falls; /* deaths by falling, a hidden condition of the lead (nimbus-find.ts noteNimbusFall); written only once there is one */ return out; };
// Sets the key in a free Lattice passive slot (the save's own list; the Lattice works it once it is open). True when set.
function equip(save) {
  const l = plain(save.lattice) ? save.lattice : (save.lattice = { passives: [] }); if (!Array.isArray(l.passives)) l.passives = [];
  if (l.passives.includes(NIMBUS.key)) return true;
  const slots = 2 + Math.max(0, Math.floor(Number(l.extra?.passive) || 0)); if (l.passives.length >= slots) return false;
  l.passives.push(NIMBUS.key); return true;
}
export function ensureNimbus(save) {
  if (!save || typeof save !== "object") return null;
  const raw = plain(save.nimbus) ? save.nimbus : {}, picked = Array.isArray(save.lattice?.passives) && save.lattice.passives.includes(NIMBUS.key);
  const old = plain(save.nimbus) && save.nimbus.v !== NIMBUS_SAVE.v; // release 1328's record (v 1)
  const { ride, ...rest } = raw;
  save.nimbus = { ...rest, v: NIMBUS_SAVE.v, owned: raw.owned === true || picked /* 1326: picked counts as found */, worn: raw.worn === true || (old && raw.owned === true && ride !== false) /* 1328: riding was on */, handed: raw.handed === true || picked, find: findRecord(raw.find), quest: questRecord(raw.quest) };
  const n = save.nimbus;
  // 1328 chose a fixed site at load; one never laid (no spot yet) was never seen and is dropped: the lead places a new one (v 2)
  if (n.find && n.find.v === 1 && n.find.state === "waiting" && !Number.isFinite(n.find.x)) n.find = null;
  if (n.find && n.find.v === 1 && n.find.state === "waiting") n.quest.granted = true; // a laid 1328 site is kept, as its own lead
  if (n.owned && n.find?.state === "waiting") n.find.state = "opened"; // owned: its rest is empty
  if (n.owned) n.quest.granted = true;
  return n;
}
export const nimbusOwned = (save) => save?.nimbus?.owned === true;
// Equipped now: before the Lattice opens, its own slot (`worn`); after, a Lattice passive slot.
export const nimbusHeld = (save) => nimbusOwned(save) && (latticeOpen(save) ? latticePassives(save).includes(NIMBUS.key) : save.nimbus.worn === true);
// Where its slot is now: "own" (the Arcanum card) or "lattice".
export const nimbusSlot = (save) => (latticeOpen(save) ? "lattice" : "own");
export const NIMBUS_WORDS = f({
  card: "Found passive", inLattice: "Equipped in the Transit Lattice", notInLattice: "In the Transit Lattice: set it in a passive slot to ride",
  worn: "You step onto the Nimbus: it settles under your feet.", off: "You let the Nimbus drift off: you walk.", notFound: "You have not found the Nimbus.",
  lattice: "The Nimbus lives in the Transit Lattice now: set or clear it there.",
  handed: "The Transit Lattice draws the Nimbus in: it holds one of its passive slots now.",
  full: "The Transit Lattice draws the Nimbus in, but every passive slot is set: clear one in the Lattice to ride it again.",
  // Held, but something else carries her (nimbusAside): it waits until she is on her own feet again.
  aside: f({
    suit: "The power armor carries you, not the Nimbus: fold it away (the Robot button) to ride.",
    robot: "The robot carries you, not the Nimbus: fold it away (the Robot button) to ride.",
    drone: "The drone carries you, not the Nimbus: dock it to ride.",
    mount: "Your mount carries you, not the Nimbus: dismount to ride.",
    rig: "The Strider Rig carries you, not the Nimbus: step off it to ride.",
    boat: "Aboard, the Nimbus waits: go ashore to ride.",
    glide: "Gliding, the Nimbus waits: land to ride.",
    dive: "Diving, the Nimbus waits: surface to ride.",
    mire: "Under the ground, the Nimbus waits: come up to ride.",
  }),
  unfolds: "The Nimbus drifts aside while it carries you.",
});
// Its own slot (before the Lattice opens): equip (ride) or unequip. Free.
export function nimbusWear(save, on) {
  const n = ensureNimbus(save); if (!n?.owned) return { ok: false, message: NIMBUS_WORDS.notFound };
  if (latticeOpen(save)) return { ok: false, message: NIMBUS_WORDS.lattice };
  n.worn = on !== false; return { ok: true, message: n.worn ? NIMBUS_WORDS.worn : NIMBUS_WORDS.off };
}
// Found now (game.ts, the rest stepped onto): equipped at once. Before the Lattice opens, its own slot; after, a free Lattice slot
// (none free: it waits there to be set). Returns the line said after the find's own.
export function nimbusAfterFind(save) {
  const n = ensureNimbus(save); if (!n?.owned) return "";
  if (!latticeOpen(save)) { n.worn = true; return "It rides with you at every tier: Arcanum → Wayfarer → Found passive to set it aside."; }
  n.handed = true; return equip(save) ? "The Transit Lattice draws it in: it holds one of its passive slots." : "Every Transit Lattice passive slot is set: clear one there to ride it.";
}
// The hand-over, once, as the Lattice opens (game.ts on every area loaded; cheap): worn, it takes a free Lattice passive slot, or is
// left unequipped when every slot is set. Returns null, or { moved, message } the first time (the message said once).
export function nimbusHandOver(save) {
  const n = save?.nimbus; if (!n?.owned || n.handed === true || !latticeOpen(save)) return null;
  n.handed = true; if (!n.worn) return { moved: false, message: null };
  const moved = equip(save); n.worn = false; return { moved, message: moved ? NIMBUS_WORDS.handed : NIMBUS_WORDS.full };
}
// Whether the Lattice may offer the pick now (constellation.ts toggleLatticePassive, menu-arcanum.ts): found, or already set.
export const nimbusOffered = (save) => nimbusOwned(save) || (Array.isArray(save?.lattice?.passives) && save.lattice.passives.includes(NIMBUS.key));
// The cloud-rest joins what the Relic Hunter senses and can hunt (relic-hunter.ts): its object in an area, its record across
// sections. `noLead`: no relic lead points at it (its own lead is nimbus-find.js?v=r1529-bc25eb0a0139's). Registered here, where types.ts loads it, so
// a hunt locked on it survives a reload.
registerRelicSource({ kind: "nimbusRest", cls: "relic", field: "nimbus", site: "a cloud that keeps still", noLead: true });
// Its part of the movement bonus, given the rest of it (`base`): `move`, cut so the sum stays at or under `moveCeiling`.
export function nimbusMove(save, base) {
  if (!nimbusHeld(save)) return 0;
  const b = Number(base) || 0; return Math.max(0, Math.min(NIMBUS.move, NIMBUS.moveCeiling - b));
}
// Her movement bonus with the Nimbus's part, only while she rides the cloud (game.ts movement).
export const nimbusSpeed = (game, base) => (Number(base) || 0) + (nimbusRiding(game) ? nimbusMove(game.save, base) : 0);
// Is she riding the cloud now (on her own feet, nothing else carrying her)? Mounts override it (Tim, 2026-12-19): a mount, the
// Strider Rig, a boat, the robot (not the power armor: Tim, 2026-12-27) or drone; so do the glider, the drone's lift, a dive and Mire Walk. Over water she rides as she
// walks: swimming is her own (the cloud changes nothing about it).
export const nimbusRiding = (game) => nimbusAside(game) === "";
// Why she is not riding it now: "" riding; "off" not held (or no game); "down" fallen; else what carries her in its place, a key
// of NIMBUS_WORDS.aside (said on the Arcanum's and the Lattice's Nimbus cards, so a held Nimbus never just seems not to work: Tim,
// 2026-12-27, in the power armor, "it's not activated... I can't see it"). A constant string: no allocation.
export function nimbusAside(game) {
  const s = game?.save, p = game?.player; if (!s || !p || !nimbusHeld(s)) return "off"; if (!(Number(p.hp) > 0)) return "down";
  if (game.area === "overworld" && aboard(s)) return "boat";
  if (striderRiding(s)) return "rig";
  if (game.mountRide?.()) return "mount";
  if (game.mechUp?.() && s.mech?.empowered !== true) return "robot"; // the power armor (the empowered robot, worn) carries the Nimbus (Tim, 2026-12-27: "let the Nimbus work in the power armor")
  if (game.droneUp?.() || game.droneLift) return "drone";
  if (game.glide) return "glide";
  if (game.map?.underwater) return "dive";
  if (game.beastPass?.dive) return "mire";
  return "";
}
// The line for a held Nimbus she is not riding now, or "" (riding, not held, or fallen).
export const nimbusWhyNot = (game) => NIMBUS_WORDS.aside[nimbusAside(game)] || "";
// The height levels she rides up without a jump now (game.ts sets player.stepUp from it each frame, the rig's own value while she
// rides the rig): NIMBUS.stepUp while she rides the cloud, else 0. Swimming it still lifts her out onto a bank (Tim, 2026-12-26: "it
// can help you get out of water"); `nimbusStepNot` then says what it never lifts her onto: the water kinds (NIMBUS_WET), so swimming
// itself, from water to water, is unchanged (landscape.ts canStep `stepUpNot`).
export const nimbusStepUp = (game) => (nimbusRiding(game) ? NIMBUS.stepUp : 0);
export const NIMBUS_WET = new Set(TIDEMANTLE.swimKinds);
export const nimbusStepNot = (game) => (game?.swimming && nimbusStepUp(game) > 0 ? NIMBUS_WET : null); // a read: the cloud never sets swimming
// The dodge's length (ms) and pace for one begun now.
export const nimbusDodgeMs = (riding) => (riding ? NIMBUS.dodge.ms : NIMBUS_BASE_DODGE.ms);
export const nimbusDodgeScale = (p, now) => (p?.nimbusDodge === true && now < (Number(p.dodgeUntil) || 0) ? NIMBUS.dodge.speed : 1);

// ---------------------------------------------------------------- the look's pools (presentation only)
const quiet = (game) => !!(game?.presentation?.reduceMotion || game?.presentation?.safeMode);
export const nimbusTier = (game) => { const q = game?.presentation?.effectiveQuality; return NIMBUS.look.tiers[q === "low" ? "low" : q === "balanced" ? "balanced" : "full"]; };
function nimbusState(game) {
  if (game.nimbus) return game.nimbus; const L = NIMBUS.look;
  const rec = () => ({ on: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, max: 1, r: 0, seq: 0 });
  return (game.nimbus = { wisps: Array.from({ length: L.wisp.pool }, rec), puffs: Array.from({ length: L.puff.pool }, rec), every: 0, px: NaN, py: NaN, speed: 0, dx: 0, dy: 1, seq: 0, riding: false, flash: 0, drawLift: L.hover, drawJump: 0, rec: null }); // drawLift, drawJump: noted by renderer.ts as it draws her (tiles); rec: Close View's lifted record (nimbus-view.ts)
}
// Each step: the wisps shed and fade, the puffs spread. Cheap when the passive is not held (nothing exists, or the pools go quiet).
export function tickNimbus(game, dt, now) {
  const K = game.nimbus; if (!K && !nimbusHeld(game?.save)) return;
  const S = nimbusState(game), L = NIMBUS.look, p = game.player, d = Math.max(0, Math.min(.1, Number(dt) || 0)), riding = nimbusRiding(game), still = quiet(game), tier = nimbusTier(game);
  S.riding = riding; S.flash = Math.max(0, S.flash - d);
  const mx = Number.isFinite(S.px) ? p.x - S.px : 0, my = Number.isFinite(S.py) ? p.y - S.py : 0, m = Math.sqrt(mx * mx + my * my); S.px = p.x; S.py = p.y;
  S.speed = d > 0 && m < 2 ? m / d : 0; if (m > 1e-4 && m < 2) { S.dx = mx / m; S.dy = my / m; }
  for (const w of S.wisps) if (w.on) { w.life -= d; w.x += w.vx * d; w.y += w.vy * d; if (w.life <= 0) w.on = false; }
  for (const q of S.puffs) if (q.on) { q.life -= d; q.x += q.vx * d; q.y += q.vy * d; q.vx *= 1 - Math.min(1, 5 * d); q.vy *= 1 - Math.min(1, 5 * d); if (q.life <= 0) q.on = false; }
  if (!riding || still) { S.every = 0; for (const w of S.wisps) w.on = false; if (!riding) for (const q of S.puffs) q.on = false; return; }
  if (S.speed < L.wisp.minSpeed) { S.every = 0; return; }
  if ((S.every -= d) > 0) return; S.every = tier.every;
  let live = 0; for (const w of S.wisps) if (w.on) live++; if (live >= tier.wisps) return;
  let w = null; for (const q of S.wisps) if (!q.on) { w = q; break; } if (!w) return; // bounded: a full pool sheds nothing more
  const side = ((S.seq++ % 3) - 1) * .12;
  w.on = true; w.x = p.x + .5 - S.dx * L.wisp.back - S.dy * side; w.y = p.y + .82 - S.dy * L.wisp.back + S.dx * side; w.vx = -S.dx * .5; w.vy = -S.dy * .5;
  w.life = w.max = L.wisp.life; w.r = L.wisp.size; w.seq = S.seq;
}
// A dodge begun on the cloud: a ring of puffs where she left (none under reduced motion or safe mode).
export function nimbusDodgePuff(game, dx = 0, dy = 1) {
  if (!nimbusRiding(game) || quiet(game)) return 0;
  const S = nimbusState(game), L = NIMBUS.look.puff, p = game.player, n = Math.min(L.n, nimbusTier(game).puffs); let made = 0;
  for (const q of S.puffs) q.on = false;
  for (let i = 0; i < n; i++) { const q = S.puffs[i], a = Math.atan2(-dy, -dx) + (i - (n - 1) / 2) * (Math.PI * 1.3 / Math.max(1, n - 1)), v = L.spread * (.8 + .2 * (i % 2));
    q.on = true; q.x = p.x + .5; q.y = p.y + .82; q.vx = Math.cos(a) * v; q.vy = Math.sin(a) * v * .6; q.life = q.max = L.life; q.r = L.size * (1 + .2 * (i % 3)); q.seq = i; made++; }
  S.flash = .18; return made;
}
// The riding pose now, or null (not riding, or an action under way: an attack, a dodge, a cast, a hit, a stun). `std`: Standard
// View's lean (radians, clockwise: into her travel across the screen, with the sway); `cv`: Close View's body lean (-1..1, forward
// into her travel). Pure; no allocation (one reused record).
const POSE = { std: 0, cv: 0, move: 0 };
export function nimbusPose(game, now, still = quiet(game)) {
  if (!nimbusRiding(game)) return null; const p = game.player, t = Number(now) || 0;
  if (t < (p.attackUntil || 0) || t < (p.meleeUntil || 0) || t < (p.castUntil || 0) || t < (p.dodgeUntil || 0) || t < (p.landRollUntil || 0) || t < (p.stunnedUntil || 0) || t < (p.actionVisualUntil || 0)) return null;
  const P = NIMBUS.look.pose, K = game.nimbus, move = still || !K ? 0 : Math.max(0, Math.min(1, (Number(K.speed) || 0) / P.pace));
  const sway = still ? 0 : P.sway * Math.sin(t / 1000 * Math.PI * 2 * P.swayHz);
  POSE.move = move; POSE.std = still ? 0 : P.lean * move * (K ? K.dx : 0) + sway; POSE.cv = still ? 0 : Math.max(-1, Math.min(1, P.accel * move + sway * 2)); return POSE;
}
// How high she stands (tiles), for both views: the hover and its slow bob (still under reduced motion and safe mode).
export function nimbusLift(game, now) {
  if (!nimbusRiding(game)) return 0;
  const L = NIMBUS.look; return quiet(game) ? L.hover : L.hover + L.bob * Math.sin((Number(now) || 0) / 1000 * Math.PI * 2 * L.bobHz);
}
