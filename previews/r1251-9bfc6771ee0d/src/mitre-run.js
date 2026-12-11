// The White Mitre at run time (mitre.ts holds the data, the save's record and the floors' ground; mitre-generals.ts the generals' moves).
// calcine-run.ts calls these from its own hooks (calcinePlace, calcineAct, calcineCrossing, calcineFoeDown), and sinter-heart-run.ts
// hands over the Mitre's foot (its "enter"), so game.ts gains nothing new here but the step and the floor's state id.
//
// In: at the Mitre's foot on the bridge's top, once it is reached, the Mitre Seal opens a red join (enterMitre); the journey always comes
// in to the Foot Hall. Between floors: the stair up from each floor stays shut while that floor's general stands (the Kiln Court's
// Glazier, the Hall's Concord); the Hall's window leads out onto the Sinew Span and back; the Unfinished's lift (once they are allies)
// runs between the Foot Hall and the highest floor stood on. Out: the red join in the Foot Hall, back onto the bridge's top.
//
// Every move between floors keeps the floor left as it was (game.ts snapshotArea, under the floor's own state id), so a fight left and
// come back to stands as it did: the general's health, the Glazier's walls and coat, the Concord's seam and one health, the Ligature's
// anchors. A general, once felled, is recorded in the save and never laid again. Nothing here uses Math.random.
import { createCombatant } from "./combat.js?v=r1251-9bfc6771ee0d";
import { resetPackRuntime } from "./monster-pack.js?v=r1251-9bfc6771ee0d";
import { journalOnce } from "./interactions.js?v=r1251-9bfc6771ee0d";
import { setCompassChoice } from "./types.js?v=r1251-9bfc6771ee0d";
import { hashSeed } from "./random.js?v=r1251-9bfc6771ee0d";
import { homeworldCentre } from "./machine-homeworld.js?v=r1251-9bfc6771ee0d";
import { CALCINE, ensureCalcine } from "./calcine.js?v=r1251-9bfc6771ee0d";
import { SINTER } from "./sinter.js?v=r1251-9bfc6771ee0d";
import { MITRE, MITRE_IDS, MITRE_KINDS, isMitreFoe, requiredDown, mitreBridge, courtKilns } from "./mitre.js?v=r1251-9bfc6771ee0d";
import { MITRE_GENERALS, concordApply } from "./mitre-generals.js?v=r1251-9bfc6771ee0d";
import { placeCrown, crownFoeDown, crownFolk, installCrownKit } from "./crown-finale-run.js?v=r1251-9bfc6771ee0d"; // phase 4b: the Crown

let K = null; // calcine-run.js?v=r1251-9bfc6771ee0d's helpers: { ensureAI }
export function installMitreKit(kit) { K = kit; installCrownKit(kit); }
const W = 32, T = MITRE.text, N = MITRE.names, P = MITRE.points, G = MITRE.generals;
const notice = (game, title, detail, kind = "quest") => (game.questNotices ||= []).push({ title, detail, kind });
const follow = (save) => setCompassChoice(save, { follow: { kind: "quest", id: "calcine:sinter", name: SINTER.names.city } });
const savedArea = (game) => game.save.session?.areas?.[game.areaStateId()] || null;
const stands = (game, x, y) => Number.isFinite(x) && Number.isFinite(y) && game.openFoot(game.map, W, x, y) && !game.hazardFoot(game.map, W, x, y);
const record = (save, id, text) => journalOnce(save, `calcine:mitre-${id}`, text, CALCINE.title);
// One of the Mitre's foes: as the floor's snapshot kept it, else made by `make`. Never twice; never one the snapshot keeps as dead.
function layFoe(game, id, make) {
  if (game.enemies.some((q) => q.id === id)) return game.enemies.find((q) => q.id === id);
  const kept = (savedArea(game)?.enemies || []).find((q) => q?.id === id);
  if (kept) { if (kept.dead) return null; const r = { ...kept, ai: { ...(kept.ai || {}) } }; K?.ensureAI?.(r); resetPackRuntime(r); game.enemies.push(r); return r; }
  const e = make(); if (!e) return null; e.id = id; e.calcineScaled = true; K?.ensureAI?.(e); game.enemies.push(e); return e;
}
const general = (game, kind, x, y, share, boss = true) => { const q = createCombatant(kind, x, y, boss, []); game.scaleToRegion(q); q.maxHp = q.hp = Math.max(1, Math.round(q.maxHp * share)); return q; };
// A thing of the Mitre's (an object marked `calcine`), with whatever state the floor's snapshot kept for it.
function put(game, o) {
  const M = game.map; if (M.objects.some((q) => q.id === o.id)) return M.objects.find((q) => q.id === o.id);
  const kept = savedArea(game)?.objects?.[o.id], r = { calcine: true, state: "still", ...o }; if (kept && typeof kept.state === "string" && o.keep) r.state = kept.state; delete r.keep;
  M.objects.push(r); return r;
}
const stair = (dir, p, open) => ({ id: dir === "up" ? MITRE_IDS.up : MITRE_IDS.down, kind: "mitreStair", dir, name: dir === "up" ? N.up : N.down, x: p.x, y: p.y, state: open ? "open" : "shut", actions: [dir === "up" ? "climb" : "descend"], actionLabels: { climb: "Climb the stair", descend: "Go down the stair" } });

// ---------------------------------------------------------------- laying (calcinePlace, for a map holding one of the Mitre's floors)
export function placeMitre(game) {
  const save = game.save, c = ensureCalcine(save), m = c.mitre, M = game.map, F = M.mitre?.floor; if (!m?.entered || !MITRE.floors.includes(F)) return null;
  if (F === "crown") return placeCrown(game, stair("down", P.crown.down, true)); // phase 4b: the Crown (crown-finale-run.ts)
  game.enemies = game.enemies.filter((e) => isMitreFoe(e)); M.objects = M.objects.filter((o) => o.calcine && MITRE_KINDS.has(o.kind));
  const g = m.generals, Q = P[F], lift = c.allies === true && Q.lift;
  if (lift) put(game, { id: MITRE_IDS.lift, kind: "mitreLift", name: N.lift, x: Q.lift.x, y: Q.lift.y, actions: ["ride", "rest"], actionLabels: { ride: "Ride the lift", rest: "Rest in the cage" } }); // phase 4b: also a rest
  let met = null;
  if (F === "foot") { put(game, { id: MITRE_IDS.out, kind: "mitreOut", name: N.out, x: Q.out.x, y: Q.out.y, actions: ["leave"], actionLabels: { leave: "Go back out through the join" } }); put(game, stair("up", Q.up, true)); }
  if (F === "court") {
    put(game, stair("down", Q.down, true)); put(game, stair("up", Q.up, g.glazier));
    courtKilns().forEach((k, i) => { const best = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([dx, dy]) => ({ x: k.x + dx, y: k.y + dy })).sort((a, b) => Math.hypot(a.x - 16, a.y - 16) - Math.hypot(b.x - 16, b.y - 16))[0];
      put(game, { id: MITRE_IDS.kiln(i), kind: "mitreKiln", name: N.kiln, x: best.x, y: best.y, actions: ["look"], actionLabels: { look: "Look" } }); });
    if (!g.glazier) {
      const e = layFoe(game, MITRE_IDS.glazier, () => general(game, "glazier", Q.glazier.x, Q.glazier.y, G.glazier.hp));
      if (e) { Object.assign(e, { name: N.glazier, mitreGeneral: "glazier", glazierChannels: (M.mitre.channels || []).map((ch) => ({ ...ch })) }); if (!m.met.glazier) { m.met.glazier = true; met = T.glazierMeet; notice(game, N.glazier.toUpperCase(), T.glazierMeet); } }
      const d = layFoe(game, MITRE_IDS.distributor, () => { const q = createCombatant("distributor", Q.distributor.x, Q.distributor.y, false, []); game.scaleToRegion(q); return q; });
      if (d) Object.assign(d, { crownFirst: MITRE_RUN.distributor.first, crownCap: MITRE_RUN.distributor.cap, mitreDistributor: true });
      restoreBrood(game, [MITRE_IDS.distributor]);
    }
  }
  if (F === "hall") {
    put(game, stair("down", Q.down, true)); put(game, stair("up", Q.up, requiredDown(m)));
    put(game, { id: MITRE_IDS.window, kind: "mitreWindow", name: N.window, x: Q.window.x, y: Q.window.y, actions: ["climb"], actionLabels: { climb: "Climb out of the window" } });
    const plinths = M.mitre.plinths || [], statues = [];
    plinths.forEach((p, i) => { if (i === M.mitre.blank) { put(game, { id: MITRE_IDS.statue(i), kind: "mitreBlank", name: N.blank, x: p.x, y: p.y, actions: ["look"], actionLabels: { look: "Look" } }); return; }
      const o = put(game, { id: MITRE_IDS.statue(i), kind: "mitreStatue", name: N.statue, x: p.x, y: p.y, state: "standing", keep: true, actions: ["look"], actionLabels: { look: "Look" } }); statues.push({ id: o.id, x: p.x, y: p.y }); });
    if (!g.concord) {
      const ids = Array.from({ length: MITRE_GENERALS.concord.figures }, (_, i) => MITRE_IDS.concord(i)), C = Q.concord, figs = [];
      ids.forEach((id, i) => { const a = (i - 1) * Math.PI * 2 / (ids.length - 1), x = i ? +(C.x + Math.cos(a) * MITRE_GENERALS.concord.ring).toFixed(2) : C.x, y = i ? +(C.y + Math.sin(a) * MITRE_GENERALS.concord.ring).toFixed(2) : C.y;
        const f = layFoe(game, id, () => { const q = general(game, "concord", x, y, G.concord.hp, i === 0); if (i) q.noRewards = true; return q; }); figs.push(f); });
      const head = figs[0];
      if (head) {
        if (!Number.isFinite(head.concordMax)) { head.concordMax = head.maxHp; head.concordPool = head.maxHp; head.concordSeam = hashSeed(`${save.seed}:mitre:seam`) % ids.length; }
        Object.assign(head, { name: N.concord, mitreGeneral: "concord", concordIds: ids, concordStatues: statues });
        figs.forEach((f, i) => { if (f && i) Object.assign(f, { name: N.concord, concordOf: head.id }); });
        concordApply(head, figs);
        if (!m.met.concord) { m.met.concord = true; met = T.concordMeet; notice(game, N.concord.toUpperCase(), T.concordMeet); }
      }
      restoreBrood(game, [MITRE_IDS.concord(0)]);
    }
  }
  if (F === "span") {
    put(game, { id: MITRE_IDS.window, kind: "mitreWindow", name: N.windowIn, x: Q.window.x, y: Q.window.y, actions: ["climb"], actionLabels: { climb: "Climb back in" } });
    put(game, { id: MITRE_IDS.leaf, kind: "mitreLeaf", name: N.leaf, x: Q.leaf.x, y: Q.leaf.y, state: m.leaf ? "taken" : g.ligature ? "free" : "held", actions: m.leaf ? ["look"] : g.ligature ? ["take"] : ["look"], actionLabels: { take: "Take the leaf", look: "Look" } });
    if (!g.ligature) {
      const L = Q.ligature, e = layFoe(game, MITRE_IDS.ligature, () => general(game, "ligature", L.x, L.y, G.ligature.hp));
      if (e) {
        Object.assign(e, { name: N.ligature, mitreGeneral: "ligature", ligHang: { x: L.x, y: L.y }, ligSegments: (M.mitre.segments || []).map((s) => [s[0], s[1]]), ligSpan: [...(M.mitre.span || [14, 18])] });
        if (m.low) e.ligLow = true;
        if (!e.ligLow) Q.anchors.forEach((a, i) => { const q = layFoe(game, MITRE_IDS.anchor(i), () => { const r = createCombatant("ligatureAnchor", a.x, a.y, false, []); r.maxHp = r.hp = Math.max(1, Math.round(e.maxHp * MITRE_GENERALS.ligature.anchorHp)); r.noRewards = true; return r; });
          if (q) Object.assign(q, { name: N.anchor, ligAnchorOf: e.id }); });
        e.untargetable = !e.ligLow;
        if (!m.met.ligature) { m.met.ligature = true; met = T.ligatureMeet; notice(game, N.ligature.toUpperCase(), T.ligatureMeet); }
      }
    }
  }
  if (F === "stair") {
    put(game, stair("down", Q.down, true));
    put(game, { id: MITRE_IDS.door, kind: "mitreDoor", name: N.door, x: Q.door.x, y: Q.door.y, state: m.crown?.met ? "open" : "shut", actions: ["enter", "look"], actionLabels: { enter: m.crown?.met ? "Go up through the door" : "Open the round door", look: "Touch the door" } }); // phase 4b: it opens onto the Crown
    Q.looks.forEach((p, i) => put(game, { id: MITRE_IDS.look(i), kind: "mitreLook", name: N.look, x: p.x, y: p.y, actions: ["look"], actionLabels: { look: "Look out" } }));
  }
  if (met) { game._mitreMet = met; game.message = met; }
  return M.mitre;
}
// The children of the floor's makers (the distributor's Breaker, the Concord's knelt thralls) as the snapshot kept them. Bounded: their
// caps (MITRE_RUN.distributor.cap, MITRE_GENERALS.concord.kneel.cap).
function restoreBrood(game, owners) {
  const cap = MITRE_RUN.distributor.cap + MITRE_GENERALS.concord.kneel.cap; let n = 0;
  for (const q of savedArea(game)?.enemies || []) { if (n >= cap) break; if (!q || q.dead || !owners.includes(q.crownSpawnOf) || game.enemies.some((e) => e.id === q.id)) continue;
    const r = { ...q, ai: { ...(q.ai || {}) } }; K?.ensureAI?.(r); resetPackRuntime(r); game.enemies.push(r); n++; }
}
// The run's own numbers (the generals' are mitre-generals.ts MITRE_GENERALS).
export const MITRE_RUN = {
  distributor: { cap: 1, first: 6 }, // the Kiln Court's one distributor: one Breaker alive at a time, its first rise this many seconds in
  footNear: 3, // the bridge's top: back out within this many tiles of the Mitre's foot
};

// ---------------------------------------------------------------- moving (in, out, between floors)
const clear = (game, p) => { Object.assign(game.player, { x: p.x, y: p.y, sailVx: 0, sailVy: 0 }); Object.assign(game, { projectiles: [], effects: [], traversal: null }); };
// Onto `to` (a floor), arriving by `via` (the thing on that floor beside which the Wayfarer comes out). The floor left is kept.
function moveFloor(game, to, via, said) {
  const save = game.save, m = save.calcine.mitre; game._mitreMet = null;
  game.snapshotArea(); m.floor = to; const first = !m.reached.includes(to); if (first) m.reached.push(to);
  game.loadArea("overworld", false);
  clear(game, P[to].arrive[via] || P[to].arrive[Object.keys(P[to].arrive)[0]]);
  let text = first ? `${said} ${T.floor[to]}` : said;
  if (first) record(save, `floor-${to}`, `${N[to]}: ${T.floor[to]}`);
  if (to === "stair" && !m.stair) { m.stair = true; record(save, "stair", `${T.record.stair}: ${T.doorFirst}`); notice(game, T.record.stair.toUpperCase(), T.doorFirst); text = `${said} ${T.doorFirst}`; follow(save); }
  if (game._mitreMet) text = `${text} ${game._mitreMet}`; game._mitreMet = null;
  game.message = text; game.sync?.(); return { ok: true, message: text };
}
// In at the foot (sinter-heart-run.ts: the Mitre's foot, "enter"): always to the Foot Hall.
export function enterMitre(game) {
  const save = game.save, c = ensureCalcine(save), s = c.sinter, m = c.mitre; if (!s?.bridge) return { ok: false, message: (game.message = T.footShut) };
  const first = !m.entered; m.entered = true; if (!Number.isInteger(m.layout)) m.layout = MITRE.layout; m.floor = "foot"; if (!m.reached.includes("foot")) m.reached.push("foot");
  game.snapshotArea(); const h = homeworldCentre(save.seed); game.rx = h.rx; game.ry = h.ry; game.loadArea("overworld", false);
  clear(game, P.foot.arrive.out);
  if (first) { record(save, "enter", `${T.record.enter}: ${T.enter}`); notice(game, T.record.enter.toUpperCase(), T.enter); follow(save); }
  game.message = first ? `${T.enter} ${T.floor.foot}` : T.footIn; game.sync?.(); return { ok: true, message: game.message };
}
// Out by the red join: back onto the bridge's top, beside the Mitre's foot.
export function leaveMitre(game) {
  const save = game.save, c = save.calcine, B = mitreBridge(save.seed, c.bearing); if (!B) return { ok: false, message: (game.message = T.walls) };
  game.snapshotArea(); game.rx = B.rx; game.ry = B.ry; game.loadArea("overworld", false);
  const f = game.map.sinter?.bridge?.foot || { x: 16, y: 16 }; let p = null;
  for (let r = 0; r <= MITRE_RUN.footNear && !p; r++) for (let dy = -r; dy <= r && !p; dy++) for (let dx = -r; dx <= r && !p; dx++) { if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue; const x = f.x + dx, y = f.y + dy; if (stands(game, x, y) && (game.map.tiles[y * W + x]?.elev || 0) >= 2) p = { x, y }; }
  clear(game, p || f); game.message = T.out; game.sync?.(); return { ok: true, message: game.message };
}
const up = { foot: "court", court: "hall", hall: "stair" }, down = { court: "foot", hall: "court", stair: "hall", crown: "stair" };
const upOpen = (m, F) => F === "foot" || (F === "court" && m.generals.glazier) || (F === "hall" && requiredDown(m));
// The lift's far end from `F`: from the Foot Hall the highest floor stood on (not the span: that is out of a window), else the Foot Hall.
export function liftTo(m, F) { if (F !== "foot") return "foot"; for (const f of ["stair", "hall", "court"]) if (m.reached.includes(f) && (f !== "stair" || requiredDown(m))) return f; return null; }

// ---------------------------------------------------------------- acting (calcineAct: exactly MITRE_KINDS)
export function mitreAct(game, o, action = null) {
  const save = game.save, c = ensureCalcine(save), m = c.mitre, F = game.map?.mitre?.floor, say = (t, ok = false) => ({ ok, message: (game.message = t) });
  if (!m?.entered || !F) return say(T.footShut);
  switch (o.kind) {
    case "mitreOut": return leaveMitre(game);
    case "mitreStair":
      if (o.dir === "up") { if (!up[F]) return say(T.walls); if (!upOpen(m, F)) return say(T.upShut); return moveFloor(game, up[F], "down", T.up); }
      return down[F] ? moveFloor(game, down[F], F === "crown" ? "door" : "up", T.down) : say(T.walls);
    case "mitreWindow": return F === "hall" ? moveFloor(game, "span", "window", T.windowOut) : F === "span" ? moveFloor(game, "hall", "window", T.windowIn) : say(T.walls);
    case "mitreLift": { if (c.allies !== true) return say(T.lift); if (action === "look") return say(T.lift);
      if (action === "rest") { const p = game.player, R = CALCINE.rest; p.hp = Math.max(p.hp, Math.round((save.maxHp || p.hp) * R.hp)); if (Number.isFinite(save.maxStamina)) p.stamina = Math.max(p.stamina || 0, save.maxStamina * R.stamina); game.sync?.(); return say(T.liftRest, true); } // phase 4b: a rest, as Dorcas's hearth
      const to = liftTo(m, F); return to ? moveFloor(game, to, "lift", T.liftGo) : say(`${T.lift} ${T.liftNone}`); }
    case "mitreStatue": return say(o.state === "empty" ? T.statueEmpty : T.statue);
    case "mitreBlank": return say(T.blank);
    case "mitreKiln": return say(T.kiln);
    case "mitreDoor": if (action === "look" || F !== "stair" || !m.stair) return say(T.door); return moveFloor(game, "crown", "door", m.crown?.met ? T.crownIn : T.doorOpen); // phase 4b
    case "mitreLook": return say(T.look);
    case "mitreLeaf": {
      if (m.leaf) return say(T.leafTaken); if (!m.generals.ligature || action === "look") return say(m.generals.ligature ? T.leaf : T.leafHeld);
      m.leaf = true; o.state = "taken"; o.actions = ["look"]; record(save, "leaf", `${T.record.leaf}: ${T.leaf}`); notice(game, T.record.leaf.toUpperCase(), T.leaf); follow(save); return say(T.leaf, true);
    }
  }
  return say("Nothing answers.");
}
// transitionSection on one of the Mitre's floors: walled on every side (true: refused).
export function mitreCrossing(game, from) {
  if (game.area !== "overworld" || !game.map?.mitre) return false;
  Object.assign(game.player, { x: from.x, y: from.y, sailVx: 0, sailVy: 0 }); game.message = T.walls; game.sync?.(); return true;
}

// ---------------------------------------------------------------- foes (calcineFoeDown)
const kill = (game, q) => { if (!q || q.dead) return; q.dead = true; q.hp = 0; q.noRewards = true; game.defeatEnemy(q); };
export function mitreFoeDown(game, e) {
  if (game.area !== "overworld" || !game.map?.mitre || !isMitreFoe(e)) return false;
  if (game.map.mitre.floor === "crown") return crownFoeDown(game, e); // phase 4b: the Crown (crown-finale-run.ts)
  const save = game.save, m = ensureCalcine(save).mitre, g = m.generals, opens = () => { for (const o of game.map.objects) if (o.id === MITRE_IDS.up) o.state = "open"; };
  if (e.id === MITRE_IDS.glazier && !g.glazier) {
    g.glazier = true; m.met.glazier = true; opens();
    const gone = new Set([MITRE_IDS.distributor]); for (const q of game.enemies) if (q.crownSpawnOf === MITRE_IDS.distributor) gone.add(q.id);
    const sank = game.enemies.some((q) => q.id === MITRE_IDS.distributor && !q.dead); game.enemies = game.enemies.filter((q) => !gone.has(q.id));
    record(save, "glazier", `${T.record.glazier}: ${T.glazierDown}`); notice(game, N.glazier.toUpperCase(), T.glazierDown); follow(save);
    game.message = sank ? `${T.glazierDown} ${T.distributorSink}` : T.glazierDown; return true;
  }
  const figures = Array.from({ length: MITRE_GENERALS.concord.figures }, (_, i) => MITRE_IDS.concord(i));
  if (figures.includes(e.id)) {
    if (g.concord) return true; g.concord = true; m.met.concord = true; opens();
    const head = game.enemies.find((q) => q.id === MITRE_IDS.concord(0));
    for (const id of head?.concordIds || figures) if (id !== e.id) { const q = game.enemies.find((r) => r.id === id); if (q && !q.dead) { if (q.id === MITRE_IDS.concord(0)) { q.dead = true; q.hp = 0; game.defeatEnemy(q); } else kill(game, q); } } // the head's fall pays (it was laid as the one to)
    for (const q of [...game.enemies]) if (q.crownSpawnOf === MITRE_IDS.concord(0)) kill(game, q); // the knelt figures stop with them
    record(save, "concord", `${T.record.concord}: ${T.concordDown}`); notice(game, N.concord.toUpperCase(), T.concordDown); follow(save);
    game.message = T.concordDown; return true;
  }
  if (e.id === MITRE_IDS.ligature && !g.ligature) {
    g.ligature = true; m.low = true; m.met.ligature = true;
    for (const q of [...game.enemies]) if (q.ligAnchorOf === e.id) kill(game, q);
    for (const o of game.map.objects) if (o.id === MITRE_IDS.leaf && !m.leaf) { o.state = "free"; o.actions = ["take"]; }
    record(save, "ligature", `${T.record.ligature}: ${T.ligatureDown}`); notice(game, N.ligature.toUpperCase(), T.ligatureDown); follow(save);
    game.message = T.ligatureDown; return true;
  }
  if (e.ligAnchorOf && !m.low) { if (!game.enemies.some((q) => q !== e && !q.dead && q.ligAnchorOf === e.ligAnchorOf)) { m.low = true; game.message = T.ligatureLow; } return true; }
  return false;
}
// Wick and Dorcas, once each (calcine-run.ts folkTalk), or null.
export function mitreFolk(save, who) {
  const m = save.calcine?.mitre; if (!m?.entered) return null; const t = m.told;
  { const line = crownFolk(save, who); if (line) return line; } // phase 4b: Wick, once Dorcas has gone up
  if (who === "dorcas" && m.leaf && !t.leaf) { t.leaf = true; return T.dorcasLeaf; }
  if (who === "dorcas" && m.stair && !t.stair) { t.stair = true; return T.dorcasStair; }
  if (who === "wick" && !t.wick) { t.wick = true; return T.wickMitre; }
  return null;
}
// The Mitre's foot on the bridge's top (sinter-heart-run.ts placeKiln and heartTick): "enter" once the top is reached.
export const footActions = (c) => c?.sinter?.bridge ? { actions: ["enter", "look"], actionLabels: { enter: c.mitre?.entered ? "Go in through the red join" : "Set the seal in the hollow", look: "Look up" } } : { actions: ["look"], actionLabels: { look: "Look up" } };
