// The Crown at run time (crown-finale.ts holds the data and the save's record). mitre-run.ts hands the Crown's floor here (placeMitre,
// mitreFoeDown, mitreFolk); calcine-run.ts its frame (calcineTick), its things (calcineAct: exactly CROWN_KINDS) and the Saggars' wheel
// (placeSaggars); sinter-run.ts and sinter-heart-run.ts ask sinterFreed for Sinter's state after her fall. game.ts gains nothing here.
//
// The fight: the Crown's own Queen (never the roaming world beast) on the rose, four wall gates taking turns (crown-spawner.ts, one
// group), from the second phase two distributors (one Breaker each, so two at most) and Hookwings off the cloud (two at most; one holds at
// a time: crown-hooks.ts), in the third the Queen Unfired and every standing Breaker enraged. Saved with the floor (game.ts snapshotArea,
// under the floor's own state id): her health, the gates' and distributors' cycles and the children alive, up to their caps; in the save:
// the phase and the gates and distributors broken (they never come back). A reload drops a move, a hold or anything in the air half-done
// (resetPackRuntime, as everywhere). Every choice is hashed from stable ids: nothing here uses Math.random.
import { createCombatant } from "./combat.js?v=r1239-c034c723cb81";
import { resetPackRuntime } from "./monster-pack.js?v=r1239-c034c723cb81";
import { journalOnce } from "./interactions.js?v=r1239-c034c723cb81";
import { setCompassChoice } from "./types.js?v=r1239-c034c723cb81";
import { QUEEN_KIND } from "./machine-queen.js?v=r1239-c034c723cb81";
import { breakerEnrage } from "./crown-breaker.js?v=r1239-c034c723cb81";
import { crownLetGo } from "./crown-hooks.js?v=r1239-c034c723cb81";
import { CROWN_SPAWNER } from "./crown-spawner.js?v=r1239-c034c723cb81";
import { CALCINE } from "./calcine.js?v=r1239-c034c723cb81";
import { SINTER, childSection } from "./sinter.js?v=r1239-c034c723cb81";
import { addHaven } from "./hometowns.js?v=r1239-c034c723cb81";
import { CROWN, CROWN_IDS, CROWN_KINDS, CROWN_GATE_IDS, CROWN_DIST_IDS, ensureCrown, crownPhaseFor, crownHookPoint, crownFace, sinterFreed } from "./crown-finale.js?v=r1239-c034c723cb81";

let K = null; // calcine-run.js?v=r1239-c034c723cb81's helpers: { ensureAI } (handed on by mitre-run.ts installMitreKit)
export function installCrownKit(kit) { K = kit; }
const T = CROWN.text, N = CROWN.names, P = CROWN.points;
const notice = (game, title, detail, kind = "quest") => (game.questNotices ||= []).push({ title, detail, kind });
const follow = (save) => setCompassChoice(save, { follow: { kind: "quest", id: "calcine:sinter", name: SINTER.names.city } });
const record = (save, id, text) => journalOnce(save, `calcine:crown-${id}`, text, CALCINE.title);
const savedArea = (game) => game.save.session?.areas?.[game.areaStateId()] || null;
const crownMap = (game) => game.area === "overworld" && game.map?.mitre?.floor === "crown";
const SPAWNERS = new Set([...CROWN_GATE_IDS, ...CROWN_DIST_IDS]); const GATES = new Set(CROWN_GATE_IDS);
// One of the Crown's foes: as the floor's snapshot kept it, else made by `make`. Never twice; never one the snapshot keeps as dead.
function layFoe(game, id, make) {
  const here = game.enemies.find((q) => q.id === id); if (here) return here;
  const kept = (savedArea(game)?.enemies || []).find((q) => q?.id === id);
  if (kept) { if (kept.dead) return null; const r = { ...kept, ai: { ...(kept.ai || {}) } }; K?.ensureAI?.(r); resetPackRuntime(r); game.enemies.push(r); return r; }
  const e = make(); if (!e) return null; e.id = id; e.calcineScaled = true; K?.ensureAI?.(e); game.enemies.push(e); return e;
}
const made = (game, kind, p, boss = false) => { const q = createCombatant(kind, p.x, p.y, boss, []); game.scaleToRegion(q); return q; };
function put(game, o) { const M = game.map, had = M.objects.find((q) => q.id === o.id); if (had) { Object.assign(had, o); return had; } const r = { calcine: true, state: "still", ...o }; M.objects.push(r); return r; }

// ---------------------------------------------------------------- laying (mitre-run.ts placeMitre, floor "crown")
export function placeCrown(game, stairDown) {
  const save = game.save, m = save.calcine.mitre, k = ensureCrown(m), M = game.map;
  game.enemies = game.enemies.filter((e) => typeof e.id === "string" && e.id.startsWith("mitre:")); M.objects = M.objects.filter((o) => o.calcine && CROWN_KINDS.has(o.kind));
  put(game, stairDown);
  put(game, { id: CROWN_IDS.throne, kind: "crownThrone", name: N.throne, x: P.throne.x, y: P.throne.y, state: k.felled ? "empty" : "held", actions: ["look"], actionLabels: { look: "Look" } });
  put(game, { id: CROWN_IDS.lens, kind: "crownLens", name: N.lens, x: P.lens.x, y: P.lens.y, state: k.felled ? "dark" : "live", actions: ["look"], actionLabels: { look: "Look into the Lens" } });
  if (k.felled) { aftermath(game); return M.mitre; }
  const q = layFoe(game, CROWN_IDS.queen, () => { const e = made(game, QUEEN_KIND, P.queen, true); e.maxHp = e.hp = Math.max(1, Math.round(e.maxHp * CROWN.queen.hp)); e.aggro = true; return e; });
  if (q) { Object.assign(q, { name: N.queen, crownQueen: true }); if (!Number.isFinite(q.crownHookT)) q.crownHookT = CROWN.hookwings.first; if (!Number.isInteger(q.crownHooks)) q.crownHooks = 0; if (k.phase >= 3) unfire(q); }
  P.gates.forEach((p, i) => { const id = CROWN_IDS.gate(i); if (k.broken.includes(id)) return;
    const g = layFoe(game, id, () => made(game, "wallGate", p)); if (g) Object.assign(g, { name: N.gate, crownGroup: "mitre:crown:gates", crownFace: crownFace(p), crownFirst: CROWN.gates.first + i * CROWN.gates.stagger, crownArena: true, aggro: true }); }); // awake wherever the Wayfarer stands (game.ts shouldSimulateEnemy)
  if (k.phase >= 2) layDistributors(game, k);
  // the children alive and the Hookwings, as the snapshot kept them (bounded by their caps)
  let kids = 0, hooks = 0;
  for (const s of savedArea(game)?.enemies || []) {
    if (!s || s.dead || game.enemies.some((e) => e.id === s.id)) continue;
    const child = SPAWNERS.has(s.crownSpawnOf), hook = s.crownHook === true; if (!child && !hook) continue;
    if (child && (kids >= CROWN.children || kids >= CROWN_SPAWNER.actorCap)) continue; if (hook && hooks >= CROWN.hookwings.cap) continue;
    const r = { ...s, ai: { ...(s.ai || {}) } }; K?.ensureAI?.(r); resetPackRuntime(r); game.enemies.push(r); if (child) kids++; else hooks++;
  }
  if (q && !k.met) { k.met = true; record(save, "meet", `${T.record.crown}: ${T.meet}`); notice(game, N.queen.toUpperCase(), T.meet); game._mitreMet = T.meet; game.message = T.meet; }
  return M.mitre;
}
function layDistributors(game, k) {
  P.distributors.forEach((p, i) => { const id = CROWN_IDS.distributor(i); if (k.broken.includes(id)) return;
    const d = layFoe(game, id, () => made(game, "distributor", p)); if (d) Object.assign(d, { name: N.distributor, crownCap: CROWN.distributors.cap, crownFirst: Number.isFinite(d.crownFirst) ? d.crownFirst : CROWN.distributors.first + i * CROWN.distributors.stagger, crownArena: true, aggro: true }); });
}
// Unfired (the third phase): quicker, and every blow on her goes deeper (machine-queen.ts queenEtchScale reads e.queenUnfired). Once.
function unfire(q) { if (Number(q.queenUnfired) > 1) return; const U = CROWN.unfired; q.queenUnfired = U.taken; q.speedMultiplier = (Number(q.speedMultiplier) || 1) * U.speed; }
// After her fall: the throne empty, the Lens dark, two Breakers left standing, Amos behind the Lens (and Dorcas once she has come up).
function aftermath(game) {
  const k = game.save.calcine.mitre.crown;
  for (const o of game.map.objects) { if (o.id === CROWN_IDS.throne) o.state = "empty"; if (o.id === CROWN_IDS.lens) o.state = "dark"; }
  P.stills.forEach((p, i) => put(game, { id: CROWN_IDS.still(i), kind: "crownStill", name: N.still, x: p.x, y: p.y, actions: ["look"], actionLabels: { look: "Look" } }));
  put(game, { id: CROWN_IDS.amos, kind: "crownAmos", name: N.amos, x: P.amos.x, y: P.amos.y, state: k.ending ? "sat" : "tending", actions: ["talk"], actionLabels: { talk: "Speak to the old man" } });
  put(game, { id: CROWN_IDS.book, kind: "crownBook", name: N.book, x: P.book.x, y: P.book.y, state: k.book ? "written" : "open", actions: k.amos && !k.book ? ["write", "look"] : ["look"], actionLabels: { write: "Write in the book", look: "Read the book" } });
  if (k.gone) put(game, { id: CROWN_IDS.dorcas, kind: "crownDorcas", name: N.dorcas, x: P.dorcas.x, y: P.dorcas.y, state: k.ending ? "sat" : "sitting", actions: ["talk"], actionLabels: { talk: "Sit with Dorcas" } });
}

// ---------------------------------------------------------------- every frame (calcine-run.ts calcineTick, on the Mitre)
// Cheap: one find and, past the first phase, one pass over the floor's creatures. A paused frame (dt 0) changes nothing.
export function crownTick(game, dt) {
  if (!(dt > 0) || !crownMap(game)) return;
  const k = game.save.calcine.mitre.crown; if (!k || k.felled) return;
  const q = game.enemies.find((e) => e.id === CROWN_IDS.queen); if (!q || q.dead) return;
  const phase = crownPhaseFor((Number(q.hp) || 0) / (Number(q.maxHp) || 1), k.phase);
  if (phase > k.phase) {
    if (k.phase < 2) { layDistributors(game, k); q.crownHookT = CROWN.hookwings.first; game.message = T.two; }
    if (phase >= 3) { unfire(q); game.message = T.three; }
    k.phase = phase;
  }
  let hooks = 0, live = 0, thralls = 0;
  for (const e of game.enemies) { if (e.dead) continue; live++; if (e.crownHook) hooks++; if (GATES.has(e.crownSpawnOf)) thralls++; if (k.phase >= 3 && e.kind === "breaker" && !e.breakerRage && SPAWNERS.has(e.crownSpawnOf)) breakerEnrage(e); }
  const cap = thralls >= CROWN.gates.thralls ? 0 : CROWN_SPAWNER.kinds.wallGate.cap; // the gates' thralls together, never past their cap (room is kept for the Breakers)
  for (const e of game.enemies) if (GATES.has(e.id)) e.crownCap = cap;
  if (k.phase < 2) return;
  q.crownHookT = (Number(q.crownHookT) || 0) - dt;
  if (q.crownHookT > 0) return; q.crownHookT = CROWN.hookwings.every;
  if (hooks >= CROWN.hookwings.cap || live >= CROWN_SPAWNER.worldCap) return;
  const n = Math.max(0, q.crownHooks | 0), p = crownHookPoint(game.save.seed, n), h = made(game, "hookwing", p);
  Object.assign(h, { id: CROWN_IDS.hook(n), name: N.hookwing, crownHook: true, noRewards: true, aggro: true, calcineScaled: true }); K?.ensureAI?.(h); game.enemies.push(h); q.crownHooks = n + 1;
}

// ---------------------------------------------------------------- foes (mitre-run.ts mitreFoeDown, on the Crown)
export function crownFoeDown(game, e) {
  if (!crownMap(game)) return false;
  const save = game.save, k = ensureCrown(save.calcine.mitre);
  if (SPAWNERS.has(e.id)) { if (!k.broken.includes(e.id)) k.broken.push(e.id); game.message = CROWN_GATE_IDS.includes(e.id) ? T.gateDown : T.distDown; return true; }
  if (e.id !== CROWN_IDS.queen) return true; // a child, a Hookwing: nothing more
  if (k.felled) return true;
  k.felled = true; k.phase = 3; k.met = true;
  game.enemies = game.enemies.filter((q) => q === e || !(SPAWNERS.has(q.id) || SPAWNERS.has(q.crownSpawnOf) || q.crownHook)); crownLetGo(game); // the gates close, the jewels sink; what they made stands still
  const c = save.calcine, mk = childSection(save.seed, c.bearing, c.saggars); if (mk) addHaven(save, { rx: mk.rx, ry: mk.ry, name: N.city });
  record(save, "fall", `${T.record.fall}: ${T.fall} ${T.after}`); record(save, "gathered", T.gathered);
  aftermath(game); notice(game, N.queen.toUpperCase(), T.fall); follow(save);
  game.message = `${T.fall} ${T.after}`; return true;
}

// ---------------------------------------------------------------- acting (calcine-run.ts calcineAct: exactly CROWN_KINDS)
export function crownAct(game, o, action = null) {
  const save = game.save, k = save.calcine?.mitre ? ensureCrown(save.calcine.mitre) : null, say = (t, ok = false) => ({ ok, message: (game.message = t) });
  if (o.kind === "crownWheel") return say(T.wheel);
  if (!k || !crownMap(game)) return say("Nothing answers.");
  switch (o.kind) {
    case "crownThrone": return say(T.throne);
    case "crownLens": return say(k.felled ? T.lensDark : T.lensLive);
    case "crownStill": return say(T.still);
    case "crownAmos":
      if (k.ending) return say(T.amosSat);
      if (k.amos) return say(T.amosAgain);
      k.amos = true; record(save, "amos", `${T.record.amos}: ${T.amos}`); notice(game, T.record.amos.toUpperCase(), T.amos); follow(save);
      for (const b of game.map.objects) if (b.id === CROWN_IDS.book) b.actions = ["write", "look"];
      return say(T.amos, true);
    case "crownBook":
      if (k.book) return say(T.bookAgain);
      if (!k.amos || action === "look") return say(T.book);
      k.book = true; o.state = "written"; o.actions = ["look"]; record(save, "book", `${T.record.book}: ${T.write}`); notice(game, T.record.book.toUpperCase(), T.write); follow(save);
      return say(`${T.book} ${T.write}`, true);
    case "crownDorcas":
      if (k.ending) return say(T.amosSat);
      k.ending = true; o.state = "sat"; for (const a of game.map.objects) if (a.id === CROWN_IDS.amos) a.state = "sat";
      record(save, "ending", T.ending); notice(game, "QUEST COMPLETE", `${N.book2} · ${T.ending}`);
      return say(`${T.dorcas} ${T.ending}`, true);
  }
  return say("Nothing answers.");
}

// ---------------------------------------------------------------- the Saggars, Wick, Sinter
// calcine-run.ts placeSaggars: true once Dorcas has gone up (the book written; the first visit after records it), and then her wheel stands
// in her place.
export function crownSaggars(game) {
  const k = game.save?.calcine?.mitre?.entered ? ensureCrown(game.save.calcine.mitre) : null; if (!k?.book) return false;
  if (!k.gone) { k.gone = true; record(game.save, "gone", `${T.record.gone}: ${T.wheel}`); notice(game, T.record.gone.toUpperCase(), T.wheel); follow(game.save); game.message = T.wheel; }
  return true;
}
export const wheelObject = (x, y) => ({ id: CROWN_IDS.wheel, kind: "crownWheel", calcine: true, name: N.wheel, x, y, state: "still", actions: ["look"], actionLabels: { look: "Look" } });
// Wick, once, after Dorcas has gone (mitre-run.ts mitreFolk), or null.
export function crownFolk(save, who) {
  const k = save.calcine?.mitre?.crown; if (!k?.gone || who !== "wick" || k.told?.gone) return null;
  k.told.gone = true; return T.wickGone;
}
// sinter-run.ts placeSinter, after her fall: the first time, the city's change is told and kept (once).
export function crownCity(game) {
  const save = game.save; if (!sinterFreed(save)) return null; const k = save.calcine.mitre.crown;
  if (!k.told.city) { k.told.city = true; record(save, "city", `${T.record.city}: ${T.city}`); notice(game, T.record.city.toUpperCase(), T.city); game.message = T.city; }
  return T.city;
}
// The Glaze Market's Wayglass (sinter-heart-run.ts, in the Saggar child's market section after her fall): an ordinary Wayglass (lit as
// any is), its section a haven home can be set to (hometowns.ts).
export function wayglassObject(game, p) {
  const k = game.save.calcine.mitre.crown; if (!k.told.wayglass) { k.told.wayglass = true; if (!game.message || game.message === T.city) game.message = game.message ? `${game.message} ${T.wayglass}` : T.wayglass; }
  return { id: CROWN_IDS.wayglass, kind: "checkpoint", name: N.wayglass, x: p.x, y: p.y, state: "active", actions: ["activate"], landmark: true, crownHaven: true };
}
