// The lesser beasts' passives, carried out (Tim, 2026-12-12; their numbers and rules: beast-passives.ts). Electroshock's discharge
// patches, Mire Walk's dive and Auger Leap's second jump, their grant on a first kill, their drawing in Standard View and their
// exact-resume record. Each function takes the Game first; nothing here imports game.ts (the few terrain helpers it needs are
// handed over once by game.ts through MIRE_GROUND, as region-leads.ts takes its hooks).
//
// Bounded for the phone: the runtime (game.beastPass) is allocated once a Game: the patch pool (ELECTROSHOCK.max), the wake pool
// (MIRE_WALK.wakes) and one reach buffer for the dive's flood (a Uint8Array and an Int32Array, grown only to the largest map seen).
// Nothing is allocated per frame. Every clock runs on the update's dt, so a pause shifts nothing and nothing needs GAME_CLOCKS.
import { ELECTROSHOCK, ELECTROSHOCK_VIEW, MIRE_WALK, MIRE_WALK_VIEW, AUGER_LEAP, BEAST_PASSIVES, mireStepCost } from "./beast-passives.ts";
import { hypot2 } from "./close-view-mesh.ts"; // Math.hypot without its per-call argument array (the dive runs every frame)
import { hasEcho, ECHOES } from "./echoes.ts";
import { CLOUDFRONT, soaked, shockFoe } from "./cloudfront.ts";
import { relicStatusDamage, relicStatusDuration, RELIC_STATUS_STRETCH_MAX } from "./relic-armor.ts"; // the Timemaster's Garb: the patches last longer and hit harder; their Shock too
import { aerialChargesNow, aerialStepBlocked } from "./constellation.ts";
import { slotted, SLOTS } from "./spell-slots.ts";
import { canStep } from "./landscape.ts";
import { mapWidth } from "./tool-kit.ts";
import { unharmablePerson } from "./townsfolk.ts";

// game.ts fills these at load (footprintOpen, footprintHazard, propBlocked, elevationAt): the Wayfarer's own footing rules.
export const MIRE_GROUND = { open: null, hazard: null, prop: null, elev: null };
export const PASSIVE_BANNER = "PASSIVE LEARNED";
const WALKER = Object.freeze({ isPlayer: true });
const SPELL = Object.freeze({ damage: ELECTROSHOCK.damage });
const LAST_HIT = new WeakMap(); // foe -> the run clock of its last Electroshock blow (nothing kept for a foe that is gone)

// ---------------------------------------------------------------- the runtime
const freshPatch = () => ({ on: false, x: 0, y: 0, life: 0, max: 0, pulse: 0, seed: 0 }); // max: the life it was laid with (the Garb's stretch)
const freshWake = () => ({ on: false, x: 0, y: 0, a: 0, t: 0 });
const freshBurst = () => ({ on: false, x: 0, y: 0, t: 0, dive: false, seed: 0 }); // presentation only: Mire Walk's dive puff and surfacing burst
const freshCost = () => ({ on: false, x: 0, y: 0, t: 0, text: "", short: false }); // presentation only: the longer dive's "-15" (a paid tile) or SURFACING (could not pay)
export function beastRun(game) {
  return (game.beastPass ||= { clock: 0, lastTrail: -1e9, trail: { on: false, n: 0, lx: 0, ly: 0 }, seq: 0, airJumped: false,
    patches: Array.from({ length: ELECTROSHOCK.max }, freshPatch), wakes: Array.from({ length: MIRE_WALK.wakes }, freshWake), wakeT: 0, dive: null,
    bursts: Array.from({ length: MIRE_WALK_VIEW.bursts }, freshBurst), costs: Array.from({ length: MIRE_WALK_VIEW.costs }, freshCost), leapRing: { on: false, x: 0, y: 0, z: 0, t: 0 } });
}
// A dive's puff or a surfacing's burst (presentation only): a free one, or the oldest in the pool.
// A paid tile's cost or the SURFACING word (presentation only): a free one, or the oldest. `text` is made once a tile, never a frame.
function addCost(R, x, y, text, short) { const B = R.costs; if (!B) return; let q = B[0]; for (const c of B) { if (!c.on) { q = c; break; } if (c.t > q.t) q = c; } q.on = true; q.x = x; q.y = y; q.t = 0; q.text = text; q.short = short; }
function addBurst(R, x, y, dive) { const B = R.bursts; if (!B) return; let q = B[0]; for (const c of B) { if (!c.on) { q = c; break; } if (c.t > q.t) q = c; } q.on = true; q.x = x; q.y = y; q.t = 0; q.dive = dive; q.seed = R.seq = (R.seq + 1) % 1e9; }
export const passiveOn = (save, kind) => !!BEAST_PASSIVES[kind] && hasEcho(save, kind);
const centreX = (p) => p.x + .5, centreY = (p) => p.y + .6;

// ---------------------------------------------------------------- granting (game.ts defeatEnemy)
// The first kill of a Land Crab, Loamwake or Augerjaw (never an eaten one: that path pays nothing) teaches its passive: its Echo,
// owned for good. Returns the notice { id, name, title, detail, text } or null (not one of them, or already held).
export function grantBeastPassive(save, e) {
  const id = e?.kind, P = BEAST_PASSIVES[id];
  if (!P || !save?.echoes?.owned || save.echoes.owned[id] || e.noRewards || e.summonedBy) return null;
  save.echoes.owned[id] = true;
  const detail = `${P.name} · ${P.creature.replace(/^The /, "the ")}'s passive. Set it in Pack → Echoes (${P.cost} notch${P.cost === 1 ? "" : "es"}).`;
  return { id, name: P.name, title: PASSIVE_BANNER, detail, text: `${P.creature} fell, and taught you ${P.name}: ${ECHOES[id].text}` };
}

// ---------------------------------------------------------------- Electroshock
// A dodge (game.ts, after echoEvent "dodge"): with the passive set and the last trail at least `dashGap` s old, a trail starts where
// she stands; tickBeastPassives lays the rest along the dash.
export function electroDodge(game) {
  if (!passiveOn(game.save, "landCrab")) return false;
  const R = beastRun(game), E = ELECTROSHOCK, p = game.player;
  if (R.clock - R.lastTrail < E.dashGap) return false;
  R.lastTrail = R.clock; R.trail.on = true; R.trail.n = 0; layPatch(R, centreX(p), centreY(p), relicStatusDuration(game.save));
  return true;
}
// `stretch` (relic-armor.ts relicStatusDuration: the Timemaster's Garb, 1 without it): the patch lives its life x stretch, once, as it is laid.
function layPatch(R, x, y, stretch = 1) {
  const T = R.trail, P = R.patches; let q = P[0];
  for (const c of P) { if (!c.on) { q = c; break; } if (c.life < q.life) q = c; } // a free one, or the oldest
  q.on = true; q.x = x; q.y = y; q.life = q.max = ELECTROSHOCK.life * stretch; q.pulse = ELECTROSHOCK.pulse * .5; q.seed = R.seq = (R.seq + 1) % 1e9;
  T.n++; T.lx = x; T.ly = y; if (T.n >= ELECTROSHOCK.perDash) T.on = false;
}
const foeOk = (game, e) => !!e && !e.dead && !e.untargetable && !e.hidden && !e.friendly && !e.isPlayer && Number(e.hp) > 0 && !unharmablePerson(e) && (typeof game.miteFoeOk !== "function" || game.miteFoeOk(e));
function tickPatches(game, R, dt, now) {
  const E = ELECTROSHOCK, p = game.player, T = R.trail;
  if (T.on) { // the trail follows the dash: a patch each `spacing` tiles, and one where it ends
    const x = centreX(p), y = centreY(p), d = Math.hypot(x - T.lx, y - T.ly), dashing = now < (p.dodgeUntil || 0);
    if (d >= E.spacing || (!dashing && d >= E.spacing * .5)) layPatch(R, x, y, relicStatusDuration(game.save));
    if (!dashing) T.on = false;
  }
  let world = null;
  for (const q of R.patches) {
    if (!q.on) continue; q.life -= dt; if (q.life <= 0) { q.on = false; continue; }
    q.pulse -= dt; if (q.pulse > 0) continue; q.pulse += E.pulse;
    let n = 0;
    for (const e of game.enemies || []) {
      if (n >= E.maxFoes) break;
      if (!foeOk(game, e) || Math.hypot(e.x + .5 - q.x, e.y + .45 - q.y) > E.radius + Math.max(.28, Number(e.bodyRadius) || .38) - .2) continue;
      const last = LAST_HIT.get(e); if (last !== undefined && R.clock - last < E.hitGap) continue;
      LAST_HIT.set(e, R.clock); n++;
      const wet = soaked(e, now), amt = Math.max(1, game.spellPower(SPELL, "magic") * E.share * (wet ? CLOUDFRONT.soaked.damage : 1));
      world ||= game.glyphWorld(now); world.damage(e, amt * relicStatusDamage(game.save)); // the Timemaster's Garb: a damage over time
      if (wet) shockFoe(e, now, relicStatusDuration(game.save)); // the Cloudfront's Shocked (and Electrified), as a bolt on a Soaked foe leaves it
    }
  }
}
export const electroPatchesLive = (game) => { let n = 0; for (const q of game?.beastPass?.patches || []) if (q.on) n++; return n; };

// ---------------------------------------------------------------- Mire Walk
// Can she go under here? Not in the air, falling, gliding, riding, in a frame, swimming, aboard, held, clinging, on a roof or a
// great tree, in the sky or under water, nor on ground she could not stand on.
export function mireDiveRefusal(game, now) {
  const p = game.player, m = game.map;
  if (!m?.tiles || (game.area !== "overworld" && game.area !== "dungeon")) return "here";
  if (!(p.hp > 0) || now < (game.jumpUntil || 0) || game.fall || game.glide || game.droneLift || game.wallCling || game.plunge || game.skyAir != null) return "air";
  if (game.mountRide?.() || game.mechUp?.() || game.droneUp?.() || game.save.boat?.aboard || game.traversal) return "riding";
  if (now < (p.heldUntil || 0) || now < (p.stunnedUntil || 0)) return "held";
  if (m.underwater || m.skyland || m.skyCloud || m.canopy || game.standingDeck?.()) return "here";
  const w = mapWidth(m, game.area), G = MIRE_GROUND;
  if (!G.open || !G.open(m, w, p.x, p.y) || G.hazard(m, w, p.x, p.y)) return "ground";
  return "";
}
// The Aegis cast (spell-cast.ts castBrawler): with Mire Walk set, she dives instead. True when she went under.
export function mireWalkDive(game, now) {
  if (!passiveOn(game.save, "mireCroc")) return false;
  if (game.beastPass?.dive) return mireRecast(game, now); // the Aegis cast again below (mireRecastOk let it through): the clock starts over
  const why = mireDiveRefusal(game, now);
  if (why) { game.message = `Mire Walk: ${why === "air" ? "no ground under you to sink into" : why === "riding" ? "not while riding" : why === "held" ? "not while held" : "this ground will not take you"}. The Aegis rises instead.`; return false; }
  const R = beastRun(game), p = game.player, m = game.map, w = mapWidth(m, game.area);
  const level = MIRE_GROUND.elev(m, w, p.x, p.y);
  flood(m, w, p.x, p.y);
  R.dive = { ox: p.x, oy: p.y, level, left: MIRE_WALK.seconds, still: MIRE_WALK.still, moved: 0, rung: 0, recasts: 0, area: game.area, areaId: game.areaId?.() ?? "", at: R.clock }; // rung: the paid tiles so far (the next costs mireStepCost(rung))
  R.wakeT = 0; addBurst(R, p.x, p.y, true);
  p.invulnerableUntil = Math.max(p.invulnerableUntil || 0, now + 120);
  game.targetId = null;
  game.message = "Mire Walk: you sink under the ground.";
  return true;
}
export const mireUnder = (game) => !!game?.beastPass?.dive;
// The longer dive's recast (Tim, 2026-12-30). May this press of `id` below be the Aegis cast again? Only the Aegis, only with Mire
// Walk set, and only when it has recovered or Essence Walk would take it for stamina she has (spell-cast.ts essenceCostFor: none while
// the Aegis is locked out). spell-cast.ts castSpellEffect and spell-skills.ts castSlot / castKey let such a press through the usual
// cast pipeline (its cooldown, Essence Walk's payment and lockout); every other press below is mirePress's.
export function mireRecastOk(game, id, now = game?.lastUpdateNow || 0) {
  if (id !== "aegis" || !game?.beastPass?.dive || !passiveOn(game.save, "mireCroc")) return false;
  if (!((game.save.magicSkills?.cooldowns?.["spell:aegis"] || 0) > 0)) return true;
  const cost = game.essenceCostFor ? game.essenceCostFor("aegis", now) : null;
  return cost != null && (Number(game.player?.stamina) || 0) >= cost;
}
// The recast itself (castBrawler's Aegis, through mireWalkDive): the clock starts over; the stand-still hold, the tiles moved and the
// ladder's rung stay as they were (no new free tiles). No stamina is given back here or anywhere in the dive.
function mireRecast(game, now) {
  const D = game.beastPass.dive; D.left = MIRE_WALK.seconds; D.recasts = (D.recasts || 0) + 1;
  game.player.invulnerableUntil = Math.max(game.player.invulnerableUntil || 0, now + 120);
  game.message = `Mire Walk: you stay under (${MIRE_WALK.seconds} s more).`;
  return true;
}
// Surfacing (presentation only): 0 as she breaks the ground, 1 once she is fully up (renderer.ts fades and raises her sprite by it).
// Diving (presentation only): 1 as she starts to sink, 0 once she is under (renderer.ts fades and lowers her sprite by it; the
// rules have her under from the first frame).
export function mireSinking(game) { const R = game?.beastPass, D = R?.dive; if (!D || D.at == null) return 0; return Math.max(0, 1 - (R.clock - D.at) / MIRE_WALK_VIEW.sink); }
export function mireEmerge(game) { const B = game?.beastPass?.bursts; if (!B) return 1; let k = 1; for (const q of B) if (q.on && !q.dive) { const u = q.t / MIRE_WALK_VIEW.emerge; if (u < k) k = u; } return Math.max(0, k); }

// The reach of a dive: every tile she could walk to from where she went down (4-neighbour steps through the Wayfarer's own footing
// rules: open, no hazard, the ground's steps and ramps (landscape.ts canStep), a wall on a tile's side between). One buffer, reused.
let REACH = new Uint8Array(0), QUEUE = new Int32Array(0), REACH_MAP = null;
const NB = [1, 0, -1, 0, 0, 1, 0, -1];
function flood(m, w, x, y) {
  const h = Math.floor(m.tiles.length / w), size = w * h, G = MIRE_GROUND;
  if (REACH.length < size) { REACH = new Uint8Array(size); QUEUE = new Int32Array(size); }
  REACH.fill(0, 0, size); REACH_MAP = m;
  const sx = Math.floor(x + .5), sy = Math.floor(y + .75); if (sx < 0 || sy < 0 || sx >= w || sy >= h) return;
  let head = 0, tail = 0; REACH[sy * w + sx] = 1; QUEUE[tail++] = sy * w + sx;
  while (head < tail) {
    const i = QUEUE[head++], ax = i % w, ay = (i / w) | 0;
    for (let k = 0; k < 8; k += 2) {
      const bx = ax + NB[k], by = ay + NB[k + 1]; if (bx < 0 || by < 0 || bx >= w || by >= h) continue;
      const j = by * w + bx; if (REACH[j]) continue;
      if (!G.open(m, w, bx, by) || G.hazard(m, w, bx, by) || !G.open(m, w, (ax + bx) / 2, (ay + by) / 2) || !canStep(WALKER, m, w, ax, ay, bx, by)) continue;
      REACH[j] = 1; QUEUE[tail++] = j;
    }
  }
}
const reached = (m, w, tx, ty) => REACH_MAP === m && tx >= 0 && ty >= 0 && tx < w && REACH[ty * w + tx] === 1;
// May she be under tile (tx, ty)? Floor she could have walked to, on her own level, or an ordinary wall (MIRE_WALK.pass) that is
// no part of a building, structure or enclosure. Never past the map's edge (a ring of `edge` tiles kept), never water, lava or void.
function underOk(game, m, w, h, tx, ty, level) {
  if (tx < 1 || ty < 1 || tx >= w - 1 || ty >= h - 1) return false;
  const t = m.tiles[ty * w + tx]; if (!t) return false;
  if (t.blocked) return MIRE_WALK.pass.includes(t.kind) && !t.gateId && !t.structure && !t.buildingId && !t.encSides?.length && !t.perch; // a gate of any kind (arenas.ts gateTile) is never passed
  return reached(m, w, tx, ty) && Math.abs(MIRE_GROUND.elev(m, w, tx, ty) - level) < 1e-6;
}
// One frame underground (game.ts update, in place of the walk): `x`, `y` the stick. Moves her, lays the wake, runs the clocks and
// surfaces her when one runs out.
function tickDive(game, R, dt, now, x, y) {
  const D = R.dive, p = game.player, m = game.map, M = MIRE_WALK, L = M.long;
  if (!m?.tiles || D.area !== game.area) { R.dive = null; return; }
  const w = mapWidth(m, game.area), h = Math.floor(m.tiles.length / w), mag = hypot2(x, y);
  p.invulnerableUntil = Math.max(p.invulnerableUntil || 0, now + 120);
  if (mag > .15) {
    const k = Math.min(1, mag), step = M.speed * dt * k, dx = x / mag * step, dy = y / mag * step;
    const bx = p.x, by = p.y;
    // Never onto lethal ground by the footing the walk's hazard check reads (game.ts footprintHazard, its .72 row): the tile test
    // above reads the .75 row, and north of a canyon, river or lava edge the two can disagree (release review, 2026-12-12).
    if (underOk(game, m, w, h, Math.floor(p.x + dx + .5), Math.floor(p.y + .75), D.level) && !MIRE_GROUND.hazard(m, w, p.x + dx, p.y)) p.x += dx;
    if (underOk(game, m, w, h, Math.floor(p.x + .5), Math.floor(p.y + dy + .75), D.level) && !MIRE_GROUND.hazard(m, w, p.x, p.y + dy)) p.y += dy;
    let moved = hypot2(p.x - bx, p.y - by);
    // The longer dive: crossing into a tile past the free ones and the tiles paid so far costs the ladder's next rung, now. With too
    // little stamina she stops on the line (back along this frame's own straight step) and surfaces there.
    const paidTo = L.free + (D.rung || 0);
    if (moved > 1e-4 && D.moved + moved > paidTo + 1e-9) {
      const cost = mireStepCost(D.rung || 0);
      if ((Number(p.stamina) || 0) >= cost) { p.stamina -= cost; D.rung = (D.rung || 0) + 1; addCost(R, p.x, p.y, `-${cost}`, false); }
      else { const f = Math.max(0, Math.min(1, (paidTo - D.moved) / moved)); p.x = bx + (p.x - bx) * f; p.y = by + (p.y - by) * f; moved *= f; D.moved += moved; D.short = true; surfaceMire(game, now); return; }
    }
    D.moved += moved;
    if (moved > 1e-4) { const v = p.lastMoveVector; if (v) { v.x = (p.x - bx) / moved; v.y = (p.y - by) / moved; } D.left -= dt; R.wakeT -= dt; if (R.wakeT <= 0) { R.wakeT = M.wakeEvery; layWake(R, p, Math.atan2(p.y - by, p.x - bx)); } }
    else if (D.still > 0) D.still = Math.max(0, D.still - dt); else D.left -= dt;
  } else if (D.still > 0) D.still = Math.max(0, D.still - dt); else D.left -= dt;
  if (D.left <= 0) surfaceMire(game, now);
}
function layWake(R, p, a) { let q = R.wakes[0]; for (const c of R.wakes) { if (!c.on) { q = c; break; } if (c.t > q.t) q = c; } q.on = true; q.x = p.x; q.y = p.y; q.a = a; q.t = 0; }
// Where she would come up now, without moving her: { x, y }. Her spot itself when she could stand there, else the nearest reachable
// tile on her level within MIRE_WALK.surface tiles, else where she went down.
export function mireSurfaceSpot(game, out = { x: 0, y: 0 }) {
  const D = game?.beastPass?.dive, p = game.player; if (!D) { out.x = p.x; out.y = p.y; return out; }
  const m = game.map, w = mapWidth(m, game.area), G = MIRE_GROUND, stand = (x, y) => G.open(m, w, x, y) && !G.hazard(m, w, x, y) && !G.prop(m, w, x, y, -Infinity) && reached(m, w, Math.floor(x + .5), Math.floor(y + .75)) && Math.abs(G.elev(m, w, x, y) - D.level) < 1e-6;
  if (stand(p.x, p.y)) { out.x = p.x; out.y = p.y; return out; }
  const cx = Math.floor(p.x + .5), cy = Math.floor(p.y + .75); let best = Infinity, bx = D.ox, by = D.oy;
  for (let r = 1; r <= MIRE_WALK.surface && best === Infinity; r++)
    for (let ty = cy - r; ty <= cy + r; ty++) for (let tx = cx - r; tx <= cx + r; tx++) {
      if (Math.max(Math.abs(tx - cx), Math.abs(ty - cy)) !== r || !stand(tx, ty)) continue;
      const d = hypot2(tx - p.x, ty - p.y); if (d < best) { best = d; bx = tx; by = ty; } }
  out.x = bx; out.y = by; return out;
}
const SPOT = { x: 0, y: 0 };
// She comes up (the clock or the tiles ran out, the Aegis again, a pause, a new area, a save): on mireSurfaceSpot, briefly untouchable.
export function surfaceMire(game, now = game.lastUpdateNow || 0, quiet = false) {
  const R = game?.beastPass; if (!R?.dive) return false;
  const p = game.player, D = R.dive; R.dive = null;
  if (D.area === game.area && game.map?.tiles) { mireSurfaceSpotOf(game, D); p.x = SPOT.x; p.y = SPOT.y; }
  p.invulnerableUntil = Math.max(p.invulnerableUntil || 0, now + MIRE_WALK.guardMs);
  if (!quiet) { game.message = D.short ? `Mire Walk: no stamina for the next tile (${mireStepCost(D.rung || 0)}): you burst up out of the ground.` : "Mire Walk: you burst up out of the ground."; addBurst(R, p.x, p.y, false); if (D.short) addCost(R, p.x, p.y, MIRE_WALK_VIEW.shortText, true); }
  game.sync?.();
  return true;
}
function mireSurfaceSpotOf(game, D) { const R = game.beastPass; R.dive = D; try { mireSurfaceSpot(game, SPOT); } finally { R.dive = null; } }
// A press while underground (spell-skills.ts castSlot / castKey, spell-cast.ts castSpellEffect): the Aegis surfaces her; nothing
// else is cast. Returns false (no cast answered: no cost, no gesture).
export function mirePress(game, id, now = game.lastUpdateNow || 0) {
  if (id === "aegis") surfaceMire(game, now); /* not recastable now (mireRecastOk): the Aegis surfaces her, as before */ else game.message = "Mire Walk: nothing can be cast from under the ground. Press the Aegis to surface.";
  return false;
}

// ---------------------------------------------------------------- Auger Leap
const aerialSlotted = (save) => { for (const q of SLOTS) { const c = slotted(save, q); if (c?.kind === "skill" && c.id === "aerial-step") return true; } return false; };
// Jump pressed in the air (game.ts, before "Already airborne."): with the passive set, Aerial Step slotted (not its secondary form),
// one charge held and no second jump yet this airtime, she jumps again. True when she did.
// Owned and ready to answer a Jump in the air: the passive set and Aerial Step slotted in its own form (game.ts AIR reads it too).
export const augerOwned = (save) => passiveOn(save, "ironCroc") && !!save?.magicSkills && aerialSlotted(save) && !aerialStepBlocked(save);
// game.ts CHAIN says which verbs it follows (not out of a hold, a glide, the drone's lift, the robot's booster, a fall, held air or a
// mantle); it spends one of the air budget (game.ts AIR) as well as the charge.
export const AUGER_SAY = Object.freeze({ leap: "Auger Leap.", noAir: "No air left." /* game.ts AIR.noAir */, noCharge: (s) => `Aerial Step recovers in ${Math.max(1, Math.ceil(Number(s) || 0))}s.` });
export function augerLeap(game, now) {
  const save = game.save, R = beastRun(game), st = save.magicSkills;
  if (!augerOwned(save) || R.airJumped) return false;
  if (game.plunge || game.mountRide?.() || game.mechUp?.() || game.droneUp?.() || game.cursed?.("jump", now)) return false;
  if (game.chainAllows ? !game.chainAllows("auger", now) : (game.wallCling || game.glide || game.droneLift || game.mechBoosting || game.fall)) return false;
  if (game.airLeft && game.airLeft() < 1) { game.message = AUGER_SAY.noAir; return false; }
  const charges = aerialChargesNow(save); if (charges < 1) { game.message = AUGER_SAY.noCharge(st.cooldowns?.["aerial-step"]); return false; }
  st.aerialCharges = charges - 1; st.cooldowns ||= {}; if (!((st.cooldowns["aerial-step"] || 0) > 0)) st.cooldowns["aerial-step"] = game.skillCooldown("aerial-step"); // a charge already coming back keeps its clock, as a cast's
  const lift0 = game.jumpLiftNow ? game.jumpLiftNow(now) : 0, dur = game.jumpDur || 520;
  game.chainInto?.("auger", now); game.airAuger = (game.airAuger || 0) + 1; // CHAIN and AIR (game.ts)
  game.airJump = { start: now, lift0 }; game.jumpStart = now; game.jumpUntil = now + dur; R.airJumped = true;
  sparkBurst(game, now);
  game.message = AUGER_SAY.leap;
  return true;
}
// A jump from the ground (game.ts): a new airtime, so a second jump is open again.
export function groundJump(game) { const R = beastRun(game); R.airJumped = false; game.airJump = null; }
// The boots' spark-burst, in the Augerjaw's thruster colours (glyphVisuals arcs, a handful once a leap; reduced motion: one).
// Drawn at her boots' height in the air (2026-12-12 polish: they were drawn on the ground under her): `z` is her lift then, which
// the standard view raises the arcs by and Close View draws them at (renderer.ts and close-view.ts glyphVisuals `z`). A thin ring
// opens at her boots too (R.leapRing, drawBeastPassives; the standard view only, as Close View's floor cannot hold a height).
function sparkBurst(game, now) {
  const A = AUGER_LEAP, p = game.player, n = game.presentation?.reduceMotion || game.presentation?.safeMode ? A.still : A.sparks;
  const lift = Math.max(0, Number(game.airJump?.lift0) || 0), z = Math.max(.06, lift + .06), fx = p.x + .5, fy = p.y + .48; // y + .37 (Close View's own offset) is her feet
  const list = (game.glyphVisuals ||= []);
  for (let i = 0; i < n; i++) { const a = Math.PI * (.15 + .7 * (n === 1 ? .5 : i / (n - 1))); list.push({ kind: "arc", x: fx, y: fy, tx: fx + Math.cos(a) * A.reach * (i % 2 ? .7 : 1), ty: fy + Math.sin(a) * A.reach * .6, z, color: A.color, life: A.life, max: A.life }); }
  const L = beastRun(game).leapRing; if (L) { L.on = true; L.x = p.x + .5; L.y = p.y + .85; L.z = lift; L.t = 0; }
  void now;
}

// ---------------------------------------------------------------- the frame
// game.ts update: every frame (the patches, the trail, the wake, the dive). `x`, `y` the stick; returns true while she is under the
// ground (the walk then stands still: the dive moved her).
export function tickBeastPassives(game, dt, now, x = 0, y = 0) {
  const R = game.beastPass; if (!R || !(dt > 0)) return false;
  R.clock += dt;
  for (const q of R.wakes) if (q.on && (q.t += dt) >= MIRE_WALK.wakeLife) q.on = false;
  if (R.bursts) for (const q of R.bursts) if (q.on && (q.t += dt) >= MIRE_WALK_VIEW.burst) q.on = false; // presentation: the dive's puff, the surfacing's burst
  if (R.costs) for (const q of R.costs) if (q.on && (q.t += dt) >= MIRE_WALK_VIEW.costLife) q.on = false; // presentation: the paid tiles' costs
  if (R.leapRing?.on && (R.leapRing.t += dt) >= AUGER_LEAP.ringLife) R.leapRing.on = false;
  tickPatches(game, R, dt, now);
  if (!R.dive) return false;
  tickDive(game, R, dt, now, x, y); return true; // under this frame (surfaced or not): the walk stands still
}
// A new area, a death or a pause: she surfaces (a pause where she went down is safe: mireSurfaceSpot) and the patches go with
// the area they were laid in.
export function beastPassivesLeave(game, quiet = true) { const R = game?.beastPass; if (!R) return; if (R.dive) surfaceMire(game, game.lastUpdateNow || 0, quiet); for (const q of R.patches) q.on = false; for (const q of R.wakes) q.on = false; if (R.bursts) for (const q of R.bursts) q.on = false; if (R.costs) for (const q of R.costs) q.on = false; if (R.leapRing) R.leapRing.on = false; R.trail.on = false; }

// ---------------------------------------------------------------- exact resume (save.session.playerRuntime.beastPassives)
// { v: 1, area, areaId, airJumped, patches: [{ x, y, life, pulse }], dive? }. The save's own place for her under the ground is still
// where she would surface (game.ts exportSnapshot writes mireSurfaceSpot), so a build that does not read `dive`, or a `dive` that no
// longer holds, wakes her on open ground, never inside a wall. `dive` (additive, 2026-12-30, the longer dive): { x, y, ox, oy, left,
// still, moved, rung, recasts }: where she is below, where she went down, the clocks, the distance, the ladder's rung. It is taken
// back only with Mire Walk still set, in the same area, and where she is below is still ground she may be under (the reach flooded
// again from where she went down); then she resumes under the ground there, on the same rung. A `dive` with no `rung` (written
// before the ladder) starts at rung 0.
export const BEAST_RUN_RECORD = 1;
const r3 = (v) => Math.round(v * 1000) / 1000;
export function savedBeastPassives(game) {
  const R = game?.beastPass; if (!R) return null;
  const patches = []; for (const q of R.patches) if (q.on && q.life > 0) patches.push({ x: r3(q.x), y: r3(q.y), life: r3(q.life), pulse: r3(Math.max(0, q.pulse)) });
  const D = R.dive, dive = D && D.area === game.area ? { x: r3(game.player.x), y: r3(game.player.y), ox: r3(D.ox), oy: r3(D.oy), left: r3(D.left), still: r3(D.still), moved: r3(D.moved), rung: D.rung || 0, recasts: D.recasts || 0 } : null;
  if (!patches.length && !R.airJumped && !dive) return null;
  return { v: BEAST_RUN_RECORD, area: game.area, areaId: String(game.areaId?.() ?? ""), airJumped: R.airJumped === true, patches, ...(dive ? { dive } : {}) };
}
const num = (v, lo, hi) => { const n = Number(v); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : lo; };
export function restoreBeastPassives(game, rec) {
  const R = beastRun(game); R.dive = null; for (const q of R.patches) q.on = false; if (R.bursts) for (const q of R.bursts) q.on = false;
  if (!rec || typeof rec !== "object" || rec.v !== BEAST_RUN_RECORD || rec.area !== game.area || String(rec.areaId) !== String(game.areaId?.() ?? "")) return false;
  R.airJumped = rec.airJumped === true && (game.jumpUntil || 0) > (game.lastUpdateNow || 0);
  const list = Array.isArray(rec.patches) ? rec.patches : [];
  for (let i = 0; i < list.length && i < R.patches.length; i++) { const s = list[i], q = R.patches[i]; if (!s || typeof s !== "object") continue; const x = Number(s.x), y = Number(s.y); if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
    q.on = true; q.x = x; q.y = y; q.life = num(s.life, 0, ELECTROSHOCK.life * RELIC_STATUS_STRETCH_MAX); q.max = Math.max(ELECTROSHOCK.life, q.life); q.pulse = num(s.pulse, 0, ELECTROSHOCK.pulse); if (!(q.life > 0)) q.on = false; }
  restoreDive(game, R, rec.dive);
  return true;
}

// A saved dive (savedBeastPassives `dive`): she goes back under where she was, or (any doubt) stays where the save put her, on open ground.
function restoreDive(game, R, d) {
  if (!d || typeof d !== "object" || !passiveOn(game.save, "mireCroc") || !(game.player?.hp > 0)) return false;
  const m = game.map; if (!m?.tiles || (game.area !== "overworld" && game.area !== "dungeon")) return false;
  const x = Number(d.x), y = Number(d.y), ox = Number(d.ox), oy = Number(d.oy), left = Number(d.left);
  if (![x, y, ox, oy, left].every(Number.isFinite) || !(left > 0)) return false;
  const w = mapWidth(m, game.area), h = Math.floor(m.tiles.length / w), G = MIRE_GROUND;
  if (!G.open || !G.open(m, w, ox, oy) || G.hazard(m, w, ox, oy)) return false; // where she went down must still be ground
  const level = G.elev(m, w, ox, oy); flood(m, w, ox, oy);
  if (!underOk(game, m, w, h, Math.floor(x + .5), Math.floor(y + .75), level) || G.hazard(m, w, x, y)) return false;
  const p = game.player; p.x = x; p.y = y;
  R.dive = { ox, oy, level, left: Math.min(MIRE_WALK.seconds, left), still: num(d.still, 0, MIRE_WALK.still), moved: num(d.moved, 0, 1e6), rung: Math.floor(num(d.rung, 0, MIRE_WALK.long.maxRung)), recasts: Math.floor(num(d.recasts, 0, 1e6)), area: game.area, areaId: game.areaId?.() ?? "", at: null };
  R.wakeT = 0; game.targetId = null; game.sync?.();
  return true;
}

// ---------------------------------------------------------------- drawing (renderer.ts drawEchoPatches, in both views)
// The discharge patches (a soft glow, a crackling ring and forks; steady under reduced motion), the dive's wake (the Loamwake's own
// V, croc-render.ts drawCrocGround's colours) with a low ridge of earth where she is, the dive's puff and the surfacing's burst, and
// Auger Leap's ring at her boots. `capture`: Close View is painting its floor texture (renderer.ts closeViewCapturing): seen from
// above, so a ring is round (squash 1), nothing is lifted, and the leap's ring (a thing in the air) is left to the standard view.
// Presentation polish (2026-12-12): a patch pops in with an overshoot, flashes at each pulse and fades as it draws in; the wake's V
// eases open; the ridge grows in; every colour is a constant (alpha through globalAlpha), every path is built once and stroked, the
// glow is one cached sprite: nothing is allocated per frame. The low tier draws fewer forks and clods and no glow sprite.
const TAU = Math.PI * 2;
const easeOutBack = (k) => { const u = k - 1; return 1 + 2.70158 * u * u * u + 1.70158 * u * u; };
const smooth = (k) => k * k * (3 - 2 * k);
const COST_FONT = { px: 0, font: "" }; // the cost cue's font, rebuilt only when the tile size changes
let GLOW = null, GLOW_TRIED = false;
// The patches' glow: one radial gradient painted once into a small canvas, then stretched per patch (none where there is no canvas).
export function electroGlowSprite() {
  if (GLOW || GLOW_TRIED) return GLOW; GLOW_TRIED = true;
  try {
    const c = typeof OffscreenCanvas === "function" ? new OffscreenCanvas(64, 64) : globalThis.document?.createElement?.("canvas"); if (!c) return null;
    c.width = 64; c.height = 64; const x = c.getContext("2d"); if (!x?.createRadialGradient) return null;
    const rgb = ELECTROSHOCK_VIEW.glowRgb, gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, `rgba(${rgb},.9)`); gr.addColorStop(.5, `rgba(${rgb},.4)`); gr.addColorStop(1, `rgba(${rgb},0)`); x.fillStyle = gr; x.fillRect(0, 0, 64, 64); GLOW = c;
  } catch { GLOW = null; }
  return GLOW;
}
const GLOW_FLAT = `rgba(${ELECTROSHOCK_VIEW.glowRgb},.3)`;
// Anything to draw this frame? (renderer.ts calls every frame; most frames nothing is live.)
function anyLive(R) {
  if (R.dive || R.leapRing?.on) return true;
  for (const q of R.patches) if (q.on) return true;
  for (const q of R.wakes) if (q.on) return true;
  if (R.bursts) for (const q of R.bursts) if (q.on) return true;
  if (R.costs) for (const q of R.costs) if (q.on) return true;
  return false;
}
export function drawBeastPassives(ctx, g, s, now, capture = false) {
  const R = g?.beastPass; if (!R || !anyLive(R)) return;
  const V = ELECTROSHOCK_VIEW, M = MIRE_WALK_VIEW, E = ELECTROSHOCK, pr = g.presentation, still = !!(pr?.reduceMotion || pr?.safeMode), low = pr?.effectiveQuality === "low";
  const fl = capture ? V.floorLine : 1, glowK = capture ? V.floorLift : 1, lw = Math.max(1, s * .03) * fl, sq = capture ? 1 : V.squash, sqM = capture ? 1 : M.squash, sprite = low || typeof ctx.drawImage !== "function" ? null : electroGlowSprite();
  ctx.save(); ctx.lineCap = "round"; ctx.lineJoin = "round";
  // Electroshock: the patches
  for (const q of R.patches) {
    if (!q.on) continue;
    const age = (q.max || E.life) - q.life, popK = still ? 1 : Math.min(1, Math.max(0, age / V.pop)), fadeK = smooth(Math.min(1, Math.max(0, q.life / V.fade)));
    const flash = still ? 0 : Math.max(1 - popK, Math.max(0, 1 - (E.pulse - q.pulse) / V.flash)), scale = (still ? 1 : easeOutBack(popK)) * (.82 + .18 * fadeK);
    const alpha = fadeK * (still ? 1 : Math.min(1, .25 + popK * 1.5)), x = q.x * s, y = q.y * s, r = E.radius * s * scale, ry = r * sq;
    if (!(alpha > .002) || !(r > .5)) continue;
    if (sprite) { ctx.globalAlpha = Math.min(1, alpha * V.glowAlpha * glowK * (1 + .8 * flash)); ctx.drawImage(sprite, x - r * 1.3, y - ry * 1.3, r * 2.6, ry * 2.6); }
    else { ctx.globalAlpha = alpha; ctx.fillStyle = GLOW_FLAT; ctx.beginPath(); ctx.ellipse(x, y, r, ry, 0, 0, TAU); ctx.fill(); }
    const flick = still ? .85 : .6 + .4 * Math.abs(Math.sin(now / 47 + q.seed));
    ctx.globalAlpha = alpha * Math.min(1, flick * V.ringAlpha + flash * .5); ctx.strokeStyle = V.ring; ctx.lineWidth = lw * (1.4 + flash);
    ctx.beginPath(); ctx.ellipse(x, y, r * .92, ry * .92, 0, 0, TAU); ctx.stroke();
    if (still) continue;
    const nb = low ? V.lowBolts : V.bolts, tick = Math.floor(now / 90) * .9; ctx.beginPath();
    for (let b = 0; b < nb; b++) { const a = q.seed * 1.7 + b * TAU / nb + tick; ctx.moveTo(x + Math.cos(a) * r * .08, y + Math.sin(a) * ry * .08);
      ctx.lineTo(x + Math.cos(a - .35) * r * .42, y + Math.sin(a + .5) * ry * .45); ctx.lineTo(x + Math.cos(a + .3) * r * .64, y + Math.sin(a - .2) * ry * .66); ctx.lineTo(x + Math.cos(a + .05) * r * .86, y + Math.sin(a + .1) * ry * .86); }
    ctx.globalAlpha = alpha * (.3 + .3 * flash); ctx.strokeStyle = V.ring; ctx.lineWidth = Math.max(2, s * .03 * V.haloWidth) * fl; ctx.stroke(); // the forks' halo
    ctx.globalAlpha = alpha * Math.min(1, .75 + flash); ctx.strokeStyle = V.core; ctx.lineWidth = Math.max(1.2, s * .03) * fl; ctx.stroke(); // and their white-hot core
  }
  // Mire Walk: the wake's V (eased open, fading out), one path for both arms
  ctx.strokeStyle = M.wake; ctx.lineWidth = Math.max(1.5, s * .035);
  for (const q of R.wakes) { if (!q.on) continue; const u = Math.min(1, q.t / MIRE_WALK.wakeLife), e = 1 - (1 - u) * (1 - u), ux = Math.cos(q.a), uy = Math.sin(q.a), wide = .14 + e * .52, back0 = .2 + e * .8;
    const ax = (q.x + .5) * s, ay = (q.y + .72) * s; ctx.globalAlpha = .82 * (1 - u) * (1 - u * .5); ctx.beginPath();
    for (let v = -1; v <= 1; v += 2) { ctx.moveTo(ax, ay); ctx.lineTo((q.x + .5 - ux * back0 - uy * v * wide) * s, (q.y + .72 - uy * back0 + ux * v * wide) * s); }
    ctx.stroke(); }
  // the dive's puff and the surfacing's burst: a dust ring and thrown clods (reduced motion: the ring alone)
  if (R.bursts) for (const q of R.bursts) {
    if (!q.on) continue; const u = Math.min(1, q.t / M.burst), k = q.dive ? M.dive : 1, e = 1 - (1 - u) ** 3, fade = (1 - u) * (1 - u), x = (q.x + .5) * s, y = (q.y + .72) * s;
    const rr = (M.ring0 + (M.ring1 - M.ring0) * (still ? .6 : e)) * k * s;
    ctx.globalAlpha = .28 * fade; ctx.fillStyle = M.dust; ctx.beginPath(); ctx.ellipse(x, y, rr, rr * sqM, 0, 0, TAU); ctx.fill();
    ctx.globalAlpha = .75 * fade; ctx.strokeStyle = M.dust; ctx.lineWidth = Math.max(1.2, s * .06 * (1 - u * .7)); ctx.beginPath(); ctx.ellipse(x, y, rr, rr * sqM, 0, 0, TAU); ctx.stroke();
    if (still) continue;
    const n = low ? M.lowClods : M.clods, d = M.throw * k * e * s, h = capture ? 0 : 4 * u * (1 - u) * M.hop * k * s, sz = Math.max(1.5, s * .055 * (1 - u * .5));
    ctx.globalAlpha = Math.min(1, 1.4 * (1 - u));
    for (let i = 0; i < n; i++) { const a = q.seed * 2.4 + i * TAU / n + (i & 1) * .3, f = .7 + .3 * ((i * 7 + q.seed) % 3) / 2, cx = x + Math.cos(a) * d * f - sz / 2, cy = y + Math.sin(a) * d * f * sqM - h * f - sz / 2;
      ctx.fillStyle = M.clodEdge; ctx.fillRect(cx - 1, cy - 1, sz + 2, sz + 2); ctx.fillStyle = M.clod; ctx.fillRect(cx, cy, sz, sz); } // a turned clod with a dark edge, readable on any ground
  }
  // the ridge: a low mound of turned earth over her, growing in as she sinks, its clods tumbling as she moves
  if (R.dive) { const p = g.player, x = (p.x + .5) * s, y = (p.y + .72) * s, grow = still ? 1 : smooth(Math.min(1, Math.max(0, (R.clock - (R.dive.at ?? -1)) / .18))), bob = still ? 0 : Math.sin(now / 120) * s * .02, sy = sqM / M.squash;
    ctx.globalAlpha = .9 * grow; ctx.fillStyle = M.earth; ctx.beginPath(); ctx.ellipse(x, y + bob, s * .36 * grow, s * .15 * sy * grow, 0, 0, TAU); ctx.fill();
    ctx.globalAlpha = .95 * grow; ctx.fillStyle = M.turned; ctx.beginPath(); ctx.ellipse(x, y - s * .04 + bob, s * .22 * grow, s * .08 * sy * grow, 0, 0, TAU); ctx.fill();
    ctx.globalAlpha = .9 * grow; ctx.fillStyle = M.dust;
    for (let k = 0; k < 3; k++) { const j = still ? 0 : Math.sin(now / 70 + k * 2.1) * s * .015; ctx.beginPath(); ctx.arc(x + (k - 1) * s * .15 * grow + j, y - s * .08 + bob - (k === 1 ? s * .03 : 0) - Math.abs(j), s * .04 * grow, 0, TAU); ctx.fill(); } }
  // the longer dive: each paid tile's cost lifting off the ridge, and SURFACING when she could not pay (the standard view only)
  if (R.costs && !capture) { const px = Math.max(M.costMin, Math.round(s * M.costSize)); if (px !== COST_FONT.px) { COST_FONT.px = px; COST_FONT.font = `bold ${px}px system-ui,sans-serif`; }
    let set = false;
    for (const q of R.costs) { if (!q.on) continue; if (!set) { set = true; ctx.font = COST_FONT.font; ctx.textAlign = "center"; ctx.lineWidth = 3; ctx.strokeStyle = M.costEdge; }
      const u = Math.min(1, q.t / M.costLife), x = (q.x + .5) * s, y = (q.y + .2 - (still ? 0 : M.costRise * (1 - (1 - u) * (1 - u)))) * s;
      ctx.globalAlpha = u < .6 ? 1 : 1 - (u - .6) / .4; ctx.strokeText(q.text, x, y); ctx.fillStyle = q.short ? M.shortColor : M.costColor; ctx.fillText(q.text, x, y); } }
  // Auger Leap: a thin ring opening at her boots in the air (the standard view only)
  const L = R.leapRing; if (L?.on && !capture) { const u = Math.min(1, L.t / AUGER_LEAP.ringLife), e = 1 - (1 - u) ** 3, rr = (.12 + AUGER_LEAP.ring * (still ? .5 : e)) * s;
    ctx.globalAlpha = .85 * (1 - u) * (1 - u); ctx.strokeStyle = AUGER_LEAP.ringColor; ctx.lineWidth = Math.max(1, s * .045 * (1 - u * .6));
    ctx.beginPath(); ctx.ellipse(L.x * s, (L.y - L.z) * s, rr, rr * V.squash, 0, 0, TAU); ctx.stroke(); }
  ctx.restore();
}
