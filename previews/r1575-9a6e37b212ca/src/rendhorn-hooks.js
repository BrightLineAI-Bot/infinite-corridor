// The Rendhorn's hooks into the game (rendhorn.ts holds the numbers, rendhorn-moves.ts the runtime). game.ts calls only these, each one line;
// this module never imports game.ts.
//   rendhornGrabInput(game, input, now)  held by the hand out of the rent (the Rend): each attack or dodge pressed is taken and counted
//                                        toward breaking free (REND.rend.mash a press, a hard mash). No prompt (Tim's standing rule: she
//                                        simply mashes).
//   rendhornEngaged(game)                for tests and the soundtrack: whether one is fighting her now, and how.
//   beastShiftCheck(game)                each frame (game.ts tickWorldBeasts): a hunt's Questing Beast or Rendhorn brought to half its
//                                        health may become the other (rendhorn.ts BEAST_SHIFT; Tim, 2026-12-31): begins the shift;
//                                        each form-instance asks once, at most BEAST_SHIFT.perFight (two) shifts a fight. One blow of
//                                        more than BEAST_SHIFT.skipBlow of its max health that carries it across asks no roll (Tim, 2027-01-01).
//   beastShiftFrame(e, w)                each frame of a shifting beast (game.ts, the foes' loop): the rise, the ring, then it acts.
// The storm form (rendhorn.ts REND_STORM; the Unreal design, Tim 2027-01-02) rides on beastShiftCheck: each frame a hunt's Rendhorn whose
// hunt is `storm` is made so (its flag and kit: rendhorn-moves.ts stormRendhorn; so a reload, a retreat's spawn or a claimed hunt all show
// it), and her codex marks that she has met it (save.codex.rendStorm: its Bestiary note). At half health the shift's own 30% roll picks the
// form on a second hash (beastShiftStormKey): the Questing Beast becomes the storm form 1 in 3 (else the Rendhorn); a normal Rendhorn
// becomes the storm form 1 in 3 (else the Questing Beast); a storm Rendhorn always becomes the Questing Beast. A normal Rendhorn becoming
// the storm form is a shift between the same kind: its own hunt ends and a new cycle of it begins, as any shift.
// Its fall needs no hook of its own: the bounty and the Sigil are the world beasts'.
import { isRendhorn, BEAST_SHIFT, REND_ID, REND_KIND, REND_PROFILE, REND_STORM, REND_STORM_FX, beastShiftRollKey, beastShiftForms, beastShiftStorms, rendStormRoll } from "./rendhorn.js?v=r1575-9a6e37b212ca";
export { beastShiftForms };
import { QUESTING_BEAST } from "./questing-tables.js?v=r1575-9a6e37b212ca";
import { beastUnlocked } from "./world-beasts.js?v=r1575-9a6e37b212ca";
import { hashSeed } from "./random.js?v=r1575-9a6e37b212ca";
import { ensureTells, layTell, tickTells, clearTells } from "./beast-tells.js?v=r1575-9a6e37b212ca";
import { sweepFoeFx, resetPackRuntime } from "./monster-pack.js?v=r1575-9a6e37b212ca";
import { rendhornPoseDefaults, clearRendhornPools, stormRendhorn } from "./rendhorn-moves.js?v=r1575-9a6e37b212ca";

export const liveRendhorn = (game) => { for (const e of game?.enemies || []) if (isRendhorn(e) && !e.dead && e.hp > 0) return e; return null; };
function holder(game, id) { for (const e of game?.enemies || []) if (isRendhorn(e) && e.id === id && !e.dead && e.rhRun?.hold?.on) return e; return null; }

export function rendhornGrabInput(game, input, now) {
  const p = game?.player; if (!p?.heldFirm || !(now < (p.heldUntil || 0))) return false;
  const e = holder(game, p.heldBy); if (!e) return false;
  let n = 0; if (input.consume?.("attack")) n++; if (input.consume?.("dodge")) n++;
  if (n) e.rhMash = (Number(e.rhMash) || 0) + n; return true;
}

const ENGAGED = { engaged: false, rendhorn: null, move: null, holding: false, hp: 1, storm: false };
export function rendhornEngaged(game) {
  const e = liveRendhorn(game); ENGAGED.rendhorn = e; ENGAGED.engaged = !!(e && e.aggro && !e.retreating && !e.fleeTo); ENGAGED.move = e?.rhMove || null; ENGAGED.holding = !!e?.rhHolding; ENGAGED.storm = !!e?.rhStorm;
  ENGAGED.hp = e && e.maxHp > 0 ? Math.max(0, e.hp / e.maxHp) : 1; return ENGAGED;
}

// ---------------------------------------------------------------- the shift (rendhorn.ts BEAST_SHIFT; Tim, 2026-12-31)
// The hunt a live actor is the beast of, on the loaded open-world section, or null: the Questing Beast's (save.questingBeast.active, its id
// `questing-beast:<cycle>`) or the Rendhorn's (save.worldBeasts.rendhorn.active, `world-beast:rendhorn:<cycle>`). Never a domain's (a far
// domain is its own ground), a dungeon's, a retreat's or a cornered one's, a copy or a passer: a rite or a lair never holds either.
function huntOf(game, e) {
  const s = game?.save; if (!s || game.area !== "overworld" || game.map?.farDomain || game.map?.settlement || !e || e.dead || !(e.hp > 0)) return null;
  if (e.retreating || e.fleeTo || e.qbLeaving || e.passingBeast || e.summonedBy || e.illusion || e.noRewards || e.untargetable) return null;
  if (e.kind === "questingBeast" && e.questingBeast) { const q = s.questingBeast, a = q?.active;
    return a && a.rx === game.rx && a.ry === game.ry && e.id === `questing-beast:${q.cycle}` ? { from: "questingBeast", rec: q, a, storm: false } : null; }
  if (e.kind === REND_KIND && e.worldBeast === REND_ID) { const q = s.worldBeasts?.[REND_ID], a = q?.active;
    return a && !a.dungeon && !a.retreat && !a.cornered && !a.astralJoined && a.rx === game.rx && a.ry === game.ry && e.id === `world-beast:${REND_ID}:${q.cycle}` ? { from: REND_KIND, rec: q, a, storm: a.storm === true || !!e.rhStorm } : null; }
  return null;
}
// Whether this hunt's beast becomes the other when it falls to half: its one roll (pure). `shift`: how many shifts this fight has had
// before it (0 for the beast the fight began with), so each form-instance's roll is its own.
export function beastShiftRolls(seed, from, cycle, rx, ry, shift = 0) { const S = BEAST_SHIFT; return (hashSeed(beastShiftRollKey(seed, from, cycle, rx, ry, shift)) % S.resolution) / S.resolution < S.chance; }
// Whether the other form is free to take the ground: no hunt of its own anywhere, unlocked.
function otherFree(s, to) { return to === REND_KIND ? !s.worldBeasts?.[REND_ID]?.active && beastUnlocked(s, REND_ID) : !s.questingBeast?.active && beastUnlocked(s, "questingBeast"); }
// How many shifts this fight has had (carried from hunt to hunt: 0 for the beast it began with), and whether this form-instance has asked
// already (`shiftAsked`, kept on its hunt; `shiftSpent` is the same mark under its first name). A shifted beast may ask again, once.
export const beastShiftCount = (a) => Math.max(0, Math.floor(Number(a?.shifts) || 0));
const shiftAsked = (e, a) => !!(e.shiftAsked || e.shiftSpent || a.shiftAsked || a.shiftSpent) || beastShiftCount(a) >= BEAST_SHIFT.perFight;

// The storm form's pick when a shift's roll succeeds (pure; rendhorn.ts REND_STORM): the shift's own key + ":storm", under fromQuesting
// (from the Questing Beast) or fromRendhorn (from a normal Rendhorn).
export const beastShiftStormKey = (seed, from, cycle, rx, ry, shift = 0) => `${beastShiftRollKey(seed, from, cycle, rx, ry, shift)}:storm`;
export const beastShiftToStorm = (seed, from, cycle, rx, ry, shift = 0) => rendStormRoll(beastShiftStormKey(seed, from, cycle, rx, ry, shift)) < (from === REND_KIND ? REND_STORM.fromRendhorn : REND_STORM.fromQuesting);
// What a successful shift becomes: [to, storm]. A storm Rendhorn always the Questing Beast. One reused record.
const TARGET = { to: "", storm: false };
export function beastShiftTarget(seed, from, fromStorm, cycle, rx, ry, shift = 0) {
  if (from === REND_KIND && fromStorm) { TARGET.to = "questingBeast"; TARGET.storm = false; return TARGET; }
  const storm = beastShiftToStorm(seed, from, cycle, rx, ry, shift); TARGET.to = from === REND_KIND && !storm ? "questingBeast" : REND_KIND; TARGET.storm = storm; return TARGET;
}
// A hunt's Rendhorn (its own id, or its retreat's) whose hunt is the storm form is made so; met in a fight, her codex keeps it (its
// Bestiary note). The ally is never the storm form.
function syncRendStorm(game, e) {
  if (e.rendAlly || e.worldBeast !== REND_ID) return;
  if (!e.rhStorm) { const q = game.save?.worldBeasts?.[REND_ID], a = q?.active; if (a?.storm !== true) return; const id = `world-beast:${REND_ID}:${q.cycle}`; if (e.id !== id && !String(e.id).startsWith(`${id}:`)) return; stormRendhorn(e); }
  const c = game.save?.codex; if (c && !c.rendStorm && e.aggro && !e.retreating && !e.passingBeast) c.rendStorm = true;
}
export function beastShiftCheck(game) {
  const list = game?.enemies; if (!list) return null;
  for (let i = 0; i < list.length; i++) { const e = list[i]; if (!e || e.dead || !(e.questingBeast || e.worldBeast === REND_ID)) continue;
    if (e.worldBeast === REND_ID) syncRendStorm(game, e);
    // The blow: its health lost since the last check (one frame; several hits in one frame count as one blow). First seen, nothing.
    const prev = Number.isFinite(e.shiftHpSeen) ? e.shiftHpSeen : e.hp; e.shiftHpSeen = e.hp;
    if (e.beastShift || !(e.maxHp > 0) || e.hp > e.maxHp * BEAST_SHIFT.at) continue;
    const h = huntOf(game, e); if (!h || shiftAsked(e, h.a)) continue;
    h.a.shiftAsked = true; e.shiftAsked = true; // asked once a form-instance (kept on its hunt, so a reload asks again of nothing)
    if (prev - e.hp > e.maxHp * BEAST_SHIFT.skipBlow) { e.shiftSkipped = true; continue; } // one blow of more than half its health: no roll
    const s = game.save, n = beastShiftCount(h.a); if (!beastShiftRolls(s.seed, h.from, h.rec.cycle, game.rx, game.ry, n)) continue;
    const T = beastShiftTarget(s.seed, h.from, h.storm, h.rec.cycle, game.rx, game.ry, n), to = T.to, storm = T.storm;
    if (to !== h.from && !otherFree(s, to)) continue; // the other kind must be free; the storm form is its own hunt's next cycle
    return beginBeastShift(game, i, h, to, storm);
  }
  return null;
}
// The old form goes (everything of it swept: its marks, pools, orbs, a hold on her), its hunt ends as a beaten one's (a new cycle, its
// slain cooldown; nothing paid, no kill), and the new form rises in its place at its own full health, its own hunt begun on this ground
// (its cooldown cleared, as a hunt that is out; every way a hunt ends sets it again), carrying the fight's count of shifts. The form it
// becomes may be the one the fight began with (its hunt ended by the first shift): a new cycle of it, a clean hunt.
function beginBeastShift(game, i, h, to, storm = false) {
  const s = game.save, old = game.enemies[i], p = game.player, now = Number(s.playSeconds) || 0;
  sweepFoeFx(old); if (isRendhorn(old)) clearRendhornPools(old); resetPackRuntime(old);
  if (p && p.heldBy === old.id) { p.heldUntil = 0; p.heldFirm = false; }
  const fx = game.packEffects; if (Array.isArray(fx)) for (let k = fx.length - 1; k >= 0; k--) if (fx[k]?.owner === old.id) fx.splice(k, 1); // its orbs in flight
  for (const q of game.enemies) if (q !== old && q.summonedBy === old.id && !q.dead) { q.dead = true; q.noRewards = true; }
  const rec = h.rec; rec.cycle = (Number(rec.cycle) || 0) + 1; rec.active = null; rec.cooldown = h.from === REND_KIND ? REND_PROFILE.cooldownSlain : QUESTING_BEAST.cooldownSlain;
  rec.shiftedAway = (Math.max(0, Math.floor(Number(rec.shiftedAway) || 0))) + 1; // a tally of hunts that ended in the shift (additive)
  const before = beastShiftForms(h.a, h.from), stormsBefore = beastShiftStorms(h.a, before);
  const hunt = { rx: game.rx, ry: game.ry, tries: 0, engagedAt: now, shifted: h.from, shifts: beastShiftCount(h.a) + 1, forms: before.concat(to) }; // not yet asked: it may shift on, until perFight; `forms`: the fight's forms so far (rendhorn-call.ts reads it)
  if (storm) hunt.storm = true;
  if (storm || stormsBefore.some(Boolean)) hunt.formsStorm = stormsBefore.concat(storm); // which of its forms were the storm form (additive; written once there is one)
  let spawn;
  if (to === REND_KIND) { const q = s.worldBeasts[REND_ID]; q.active = hunt; q.cooldown = 0; spawn = { id: `world-beast:${REND_ID}:${q.cycle}`, kind: REND_KIND, x: old.x, y: old.y, boss: true, worldBeast: REND_ID, traits: [] }; }
  else { const q = s.questingBeast; q.active = hunt; q.cooldown = 0; spawn = { id: `questing-beast:${q.cycle}`, kind: "questingBeast", x: old.x, y: old.y, boss: true, questingBeast: true, traits: [] }; }
  const made = game.createEnemyFromSpawn(spawn, "overworld"), c = typeof game.scaleToRegion === "function" ? game.scaleToRegion(made) || made : made;
  c.x = old.x; c.y = old.y; c.hp = c.maxHp; c.aggro = true; c.shifted = true; c.shifts = hunt.shifts; c.untargetable = true; // a fresh form-instance: it asks when it first falls to half
  if (c.ai && old.ai?.facing) c.ai.facing = old.ai.facing; if (old.facingX) c.facingX = old.facingX;
  if (to === REND_KIND) { Object.assign(c, rendhornPoseDefaults()); const yaw = p ? Math.atan2(p.y - c.y, p.x - c.x) : 0; c.rhYaw = yaw; c.rhCrouch = 1; c.rhWings = 0; if (storm) stormRendhorn(c); }
  c.beastShift = { v: BEAST_SHIFT.version, from: h.from, t: 0, landed: false };
  const Fx = c.rhShiftFx = { marks: null }; ensureTells(Fx, "rendhorn"); layTell(Fx.marks, "rendhorn", "shift", c.x, c.y, { r: BEAST_SHIFT.ring.r, warn: BEAST_SHIFT.time });
  Object.defineProperty(c, "shiftGhost", { value: old, enumerable: false, writable: true, configurable: true }); // the old form, for the art only (never saved)
  old.dead = true; old.noRewards = true; old.rewarded = true; old.shiftedInto = c.id; game.enemies[i] = c;
  game.reachBeasts?.(); // the new form at her farthest ring, as the old one was (game.ts reachRing; Tim, 2027-01-01)
  const T = BEAST_SHIFT.text, ST = REND_STORM_FX.text;
  if (storm) { game.message = h.from === REND_KIND ? ST.fromRend : ST.fromQuest; game.defeatNotice = { title: ST.title, detail: ST.banner, kind: "danger" }; }
  else { game.message = to === REND_KIND ? T.toRend : T.toQuest; game.defeatNotice = { title: T.title, detail: T.banner(h.from, to), kind: "danger" }; }
  return c;
}
// A shifting beast's frame: untargetable while it rises; at `time` the ring heaves (her blow and throw, a dodge or jump slips it); `after`
// s on, it is itself. True while it is shifting (its own brain waits). A reload mid-shift finishes the rise (the ghost is not saved).
const RING_OPT = { source: "beastShift", jumpable: true }, DIR = { x: 0, y: 1 };
export function beastShiftFrame(e, w) {
  const S = e?.beastShift, B = BEAST_SHIFT; if (!S || e.dead) return false;
  const dt = Math.max(0, Number(w?.dt) || 0); S.t = (Number(S.t) || 0) + dt; e.untargetable = true; e.aggro = true;
  const Fx = e.rhShiftFx; if (Fx?.marks) tickTells(Fx.marks, "rendhorn", dt);
  const k = Math.min(1, S.t / B.time); if (isRendhorn(e)) { const rise = Math.max(0, (k - B.burst) / (1 - B.burst)); e.rhCrouch = 1 - rise; e.rhWings = Math.sin(Math.min(1, rise) * Math.PI) * .9; e.rhWalk = 0; }
  const p = w?.player;
  if (!S.landed && S.t >= B.time) { S.landed = true; if (Fx?.marks) clearTells(Fx.marks);
    if (p && p.hp > 0) { const dx = (p.x ?? 0) - e.x, dy = (p.y ?? 0) - e.y, d = Math.sqrt(dx * dx + dy * dy);
      if (d <= B.ring.r + .3) { const hit = !!w.hurt?.(e, Math.max(1, Math.ceil((Number(e.damage) || 1) * B.ring.share)), RING_OPT); if (hit) { DIR.x = d > 1e-6 ? dx / d : 0; DIR.y = d > 1e-6 ? dy / d : 1; w.throwPlayer?.(e, DIR, B.ring.knock); } } } }
  if (S.t >= B.time + B.after) { delete e.beastShift; e.untargetable = false; if (Fx?.marks) clearTells(Fx.marks); delete e.rhShiftFx; if (isRendhorn(e)) { e.rhCrouch = 0; e.rhWings = 0; } return false; }
  return true;
}
export const beastShifting = (e) => !!e?.beastShift && !e.dead;
