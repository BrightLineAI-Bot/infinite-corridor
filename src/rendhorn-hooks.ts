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
// The empowered Rendhorn (rendhorn.ts REND_EMPOWERED) rides on beastShiftCheck: each frame a hunt's Rendhorn whose hunt is empowered is
// made so (its flag and kit: rendhorn-moves.ts empowerRendhorn; so a reload, a retreat's spawn or a claimed hunt all show it), and her
// codex marks that she has met it (save.codex.rendEmpowered: its Bestiary note); at half health a plain one whose shift roll missed may
// rise into it (beginRendRise); a Questing Beast that shifts may become it (beginBeastShift's second roll).
// Its fall needs no hook of its own: the bounty and the Sigil are the world beasts'.
import { isRendhorn, BEAST_SHIFT, REND_ID, REND_KIND, REND_PROFILE, REND_EMPOWERED, beastShiftRollKey, beastShiftForms, beastShiftVariants, rendEmpoweredRoll, rendRiseRollKey, rendShiftEmpoweredRollKey } from "./rendhorn.ts";
export { beastShiftForms };
import { QUESTING_BEAST } from "./questing-tables.ts";
import { beastUnlocked } from "./world-beasts.ts";
import { hashSeed } from "./random.ts";
import { ensureTells, layTell, tickTells, clearTells } from "./beast-tells.ts";
import { sweepFoeFx, resetPackRuntime } from "./monster-pack.ts";
import { rendhornPoseDefaults, clearRendhornPools, empowerRendhorn } from "./rendhorn-moves.ts";

export const liveRendhorn = (game) => { for (const e of game?.enemies || []) if (isRendhorn(e) && !e.dead && e.hp > 0) return e; return null; };
function holder(game, id) { for (const e of game?.enemies || []) if (isRendhorn(e) && e.id === id && !e.dead && e.rhRun?.hold?.on) return e; return null; }

export function rendhornGrabInput(game, input, now) {
  const p = game?.player; if (!p?.heldFirm || !(now < (p.heldUntil || 0))) return false;
  const e = holder(game, p.heldBy); if (!e) return false;
  let n = 0; if (input.consume?.("attack")) n++; if (input.consume?.("dodge")) n++;
  if (n) e.rhMash = (Number(e.rhMash) || 0) + n; return true;
}

const ENGAGED = { engaged: false, rendhorn: null, move: null, holding: false, hp: 1, empowered: false };
export function rendhornEngaged(game) {
  const e = liveRendhorn(game); ENGAGED.rendhorn = e; ENGAGED.engaged = !!(e && e.aggro && !e.retreating && !e.fleeTo); ENGAGED.move = e?.rhMove || null; ENGAGED.holding = !!e?.rhHolding; ENGAGED.empowered = !!e?.rendEmpowered;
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
    return a && a.rx === game.rx && a.ry === game.ry && e.id === `questing-beast:${q.cycle}` ? { from: "questingBeast", rec: q, a } : null; }
  if (e.kind === REND_KIND && e.worldBeast === REND_ID) { const q = s.worldBeasts?.[REND_ID], a = q?.active;
    return a && !a.dungeon && !a.retreat && !a.cornered && !a.astralJoined && a.rx === game.rx && a.ry === game.ry && e.id === `world-beast:${REND_ID}:${q.cycle}` ? { from: REND_KIND, rec: q, a } : null; }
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

// The empowered form's two rolls (pure; rendhorn.ts REND_EMPOWERED): a plain Rendhorn's rise, and the Rendhorn a Questing Beast becomes.
export const rendRises = (seed, cycle, rx, ry, shift = 0) => rendEmpoweredRoll(rendRiseRollKey(seed, cycle, rx, ry, shift)) < REND_EMPOWERED.rise;
export const rendShiftEmpowered = (seed, cycle, rx, ry, shift = 0) => rendEmpoweredRoll(rendShiftEmpoweredRollKey(seed, cycle, rx, ry, shift)) < REND_EMPOWERED.fromQuest;
// A hunt's Rendhorn (its own id, or its retreat's) whose hunt is empowered is made so; met in a fight, her codex keeps it (its Bestiary note).
function syncRendVariant(game, e) {
  if (e.rendAlly || e.worldBeast !== REND_ID) return;
  if (!e.rendEmpowered) { const q = game.save?.worldBeasts?.[REND_ID], a = q?.active; if (!a?.empowered) return; const id = `world-beast:${REND_ID}:${q.cycle}`; if (e.id !== id && !String(e.id).startsWith(`${id}:`)) return; empowerRendhorn(e); }
  const c = game.save?.codex; if (c && !c.rendEmpowered && e.aggro && !e.retreating && !e.passingBeast) c.rendEmpowered = true;
}
export function beastShiftCheck(game) {
  const list = game?.enemies; if (!list) return null;
  for (let i = 0; i < list.length; i++) { const e = list[i]; if (!e || e.dead || !(e.questingBeast || e.worldBeast === REND_ID)) continue;
    if (e.worldBeast === REND_ID) syncRendVariant(game, e);
    // The blow: its health lost since the last check (one frame; several hits in one frame count as one blow). First seen, nothing.
    const prev = Number.isFinite(e.shiftHpSeen) ? e.shiftHpSeen : e.hp; e.shiftHpSeen = e.hp;
    if (e.beastShift || !(e.maxHp > 0) || e.hp > e.maxHp * BEAST_SHIFT.at) continue;
    const h = huntOf(game, e); if (!h || shiftAsked(e, h.a)) continue;
    h.a.shiftAsked = true; e.shiftAsked = true; // asked once a form-instance (kept on its hunt, so a reload asks again of nothing)
    if (prev - e.hp > e.maxHp * BEAST_SHIFT.skipBlow) { e.shiftSkipped = true; continue; } // one blow of more than half its health: no roll
    const to = BEAST_SHIFT.forms[h.from], s = game.save;
    if (!otherFree(s, to) || !beastShiftRolls(s.seed, h.from, h.rec.cycle, game.rx, game.ry, beastShiftCount(h.a))) {
      // no shift: a plain Rendhorn may rise into its empowered form instead (the same hunt, the same health; no shift counted)
      if (h.from === REND_KIND && !e.rendEmpowered && rendRises(s.seed, h.rec.cycle, game.rx, game.ry, beastShiftCount(h.a))) return beginRendRise(game, i, h);
      continue; }
    return beginBeastShift(game, i, h, to);
  }
  return null;
}
// The old form goes (everything of it swept: its marks, pools, orbs, a hold on her), its hunt ends as a beaten one's (a new cycle, its
// slain cooldown; nothing paid, no kill), and the new form rises in its place at its own full health, its own hunt begun on this ground
// (its cooldown cleared, as a hunt that is out; every way a hunt ends sets it again), carrying the fight's count of shifts. The form it
// becomes may be the one the fight began with (its hunt ended by the first shift): a new cycle of it, a clean hunt.
function beginBeastShift(game, i, h, to) {
  const s = game.save, old = game.enemies[i], p = game.player, now = Number(s.playSeconds) || 0;
  const empowered = to === REND_KIND && rendShiftEmpowered(s.seed, h.rec.cycle, game.rx, game.ry, beastShiftCount(h.a)); // its second roll: the plain Rendhorn or the empowered one (REND_EMPOWERED.fromQuest)
  sweepFoeFx(old); if (isRendhorn(old)) clearRendhornPools(old); resetPackRuntime(old);
  if (p && p.heldBy === old.id) { p.heldUntil = 0; p.heldFirm = false; }
  const fx = game.packEffects; if (Array.isArray(fx)) for (let k = fx.length - 1; k >= 0; k--) if (fx[k]?.owner === old.id) fx.splice(k, 1); // its orbs in flight
  for (const q of game.enemies) if (q !== old && q.summonedBy === old.id && !q.dead) { q.dead = true; q.noRewards = true; }
  const rec = h.rec; rec.cycle = (Number(rec.cycle) || 0) + 1; rec.active = null; rec.cooldown = h.from === REND_KIND ? REND_PROFILE.cooldownSlain : QUESTING_BEAST.cooldownSlain;
  rec.shiftedAway = (Math.max(0, Math.floor(Number(rec.shiftedAway) || 0))) + 1; // a tally of hunts that ended in the shift (additive)
  const hunt = { rx: game.rx, ry: game.ry, tries: 0, engagedAt: now, shifted: h.from, shifts: beastShiftCount(h.a) + 1, forms: beastShiftForms(h.a, h.from).concat(to) }; // not yet asked: it may shift on, until perFight; `forms`: the fight's forms so far (rendhorn-call.ts reads it)
  if (empowered) hunt.empowered = true;
  hunt.formsEmpowered = beastShiftVariants(h.a, beastShiftForms(h.a, h.from)).concat(empowered); // which of its forms were the empowered one (additive)
  let spawn;
  if (to === REND_KIND) { const q = s.worldBeasts[REND_ID]; q.active = hunt; q.cooldown = 0; spawn = { id: `world-beast:${REND_ID}:${q.cycle}`, kind: REND_KIND, x: old.x, y: old.y, boss: true, worldBeast: REND_ID, traits: [] }; }
  else { const q = s.questingBeast; q.active = hunt; q.cooldown = 0; spawn = { id: `questing-beast:${q.cycle}`, kind: "questingBeast", x: old.x, y: old.y, boss: true, questingBeast: true, traits: [] }; }
  const made = game.createEnemyFromSpawn(spawn, "overworld"), c = typeof game.scaleToRegion === "function" ? game.scaleToRegion(made) || made : made;
  c.x = old.x; c.y = old.y; c.hp = c.maxHp; c.aggro = true; c.shifted = true; c.shifts = hunt.shifts; c.untargetable = true; // a fresh form-instance: it asks when it first falls to half
  if (c.ai && old.ai?.facing) c.ai.facing = old.ai.facing; if (old.facingX) c.facingX = old.facingX;
  if (to === REND_KIND) { Object.assign(c, rendhornPoseDefaults()); const yaw = p ? Math.atan2(p.y - c.y, p.x - c.x) : 0; c.rhYaw = yaw; c.rhCrouch = 1; c.rhWings = 0; if (empowered) empowerRendhorn(c); }
  c.beastShift = { v: BEAST_SHIFT.version, from: h.from, t: 0, landed: false };
  const Fx = c.rhShiftFx = { marks: null }; ensureTells(Fx, "rendhorn"); layTell(Fx.marks, "rendhorn", "shift", c.x, c.y, { r: BEAST_SHIFT.ring.r, warn: BEAST_SHIFT.time });
  Object.defineProperty(c, "shiftGhost", { value: old, enumerable: false, writable: true, configurable: true }); // the old form, for the art only (never saved)
  old.dead = true; old.noRewards = true; old.rewarded = true; old.shiftedInto = c.id; game.enemies[i] = c;
  game.reachBeasts?.(); // the new form at her farthest ring, as the old one was (game.ts reachRing; Tim, 2027-01-01)
  const T = BEAST_SHIFT.text; game.message = to === REND_KIND ? T.toRend : T.toQuest; game.defeatNotice = { title: T.title, detail: T.banner(h.from, to), kind: "danger" };
  return c;
}
// The rise (REND_EMPOWERED): a plain Rendhorn at half health stands up again as the empowered one, through the shift's own rise (its
// marks, pools, orbs and hold on her swept; untargetable while it rises; the ring marked, then heaving), the same actor on the same hunt at
// the same health; its hunt keeps it (`empowered`, `rose`), so a reload finds it empowered. No shift is counted and its forms are unchanged.
function beginRendRise(game, i, h) {
  const e = game.enemies[i], p = game.player, a = h.a, ghost = { kind: REND_KIND, x: e.x, y: e.y, hp: e.hp, maxHp: e.maxHp, facingX: e.facingX }; // the plain form, for the art only (made once)
  for (const k in rendhornPoseDefaults()) ghost[k] = e[k];
  sweepFoeFx(e); clearRendhornPools(e); resetPackRuntime(e);
  if (p && p.heldBy === e.id) { p.heldUntil = 0; p.heldFirm = false; }
  const fx = game.packEffects; if (Array.isArray(fx)) for (let k = fx.length - 1; k >= 0; k--) if (fx[k]?.owner === e.id) fx.splice(k, 1);
  a.empowered = true; a.rose = true; if (Array.isArray(a.forms)) { const f = beastShiftForms(a, REND_KIND), v = beastShiftVariants(a, f); v[v.length - 1] = true; a.formsEmpowered = v; }
  empowerRendhorn(e); Object.assign(e, rendhornPoseDefaults()); e.rhYaw = p ? Math.atan2(p.y - e.y, p.x - e.x) : Number(ghost.rhYaw) || 0; e.rhCrouch = 1;
  e.untargetable = true; e.aggro = true; e.rendRose = true; e.beastShift = { v: BEAST_SHIFT.version, from: REND_KIND, t: 0, landed: false, rise: true };
  const Fx = e.rhShiftFx = { marks: null }; ensureTells(Fx, "rendhorn"); layTell(Fx.marks, "rendhorn", "shift", e.x, e.y, { r: BEAST_SHIFT.ring.r, warn: BEAST_SHIFT.time });
  Object.defineProperty(e, "shiftGhost", { value: ghost, enumerable: false, writable: true, configurable: true });
  const T = REND_EMPOWERED.text; game.message = T.risen; game.defeatNotice = { title: T.banner, detail: T.bannerDetail, kind: "danger" };
  return e;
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
