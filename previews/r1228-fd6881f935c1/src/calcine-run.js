// The Calcine's outer quests at run time (calcine.ts holds the data, the places and the Saggars' layout). game.ts calls only these,
// each one line: calcinePlace (loadArea's end), calcineAct (interact, an object marked `calcine`), calcineFoeDown (defeatEnemy),
// calcineQueenFell (defeatEnemy, the Machine Queen's fall), calcineTick (each frame) and calcineCrossing (transitionSection). The
// game's own helpers are handed over once (installCalcineKit), so this module never imports game.ts.
//
// Quest actors are laid over the section as loaded, the hatchling's rescue's way (quest-run.ts placeHatchRescue): on each visit the
// Tithe-Wagon and its outriders (until the wagon is down) and the Saggars' patrols come back as the session snapshot kept them (an
// exact resume keeps their health, place and loop), or fresh when none was kept. The quest's state lives in save.calcine only.
import { createCombatant } from "./combat.js?v=r1228-fd6881f935c1";
import { resetPackRuntime } from "./monster-pack.js?v=r1228-fd6881f935c1";
import { journalOnce } from "./interactions.js?v=r1228-fd6881f935c1";
import { setCompassChoice } from "./types.js?v=r1228-fd6881f935c1";
import { hashSeed } from "./random.js?v=r1228-fd6881f935c1";
import { CALCINE, CALCINE_IDS, ensureCalcine, beginCalcine, advanceTithe, titheOf, isSection, saggarsTurn, saggarsOutward, isCalcineFoe } from "./calcine.js?v=r1228-fd6881f935c1";
import { wallSides } from "./machine-homeworld.js?v=r1228-fd6881f935c1";

let K = null; // { ensureAI }
export function installCalcineKit(kit) { K = kit; }
const W = 32, N = CALCINE.names, X = CALCINE.text;
const ensure = (e) => { K?.ensureAI?.(e); return e; };
const notice = (game, title, detail, kind = "discovery") => (game.questNotices ||= []).push({ title, detail, kind });
const follow = (save) => setCompassChoice(save, { follow: { kind: "quest", id: "calcine", name: N.quest } });

// ---------------------------------------------------------------- beginning
// Begin the chain (once). `by`: "wander" (the first arrival in the Calcine) or "queen" (her fall far out). True when this began it.
export function calcineBegin(game, by) {
  const save = game.save, atlas = save.atlas || {};
  if (!beginCalcine(save, by, { seen: (x, y) => !!atlas[`${x},${y}`] })) return false;
  const c = save.calcine; journalOnce(save, "calcine:begun", `${by === "queen" ? X.queen : X.wander} ${X.begun} (${c.site.rx},${c.site.ry})`, CALCINE.title);
  follow(save); notice(game, N.quest.toUpperCase(), by === "queen" ? X.queen : X.wander, "quest");
  return true;
}
// defeatEnemy: the Machine Queen fallen at `begin.queenMin` or more straight-line opens the chain (if nothing has yet).
export function calcineQueenFell(game, e) {
  if (!e?.worldBeast || e.kind !== "machineQueen" || game.area !== "overworld" || Math.hypot(game.rx, game.ry) < CALCINE.begin.queenMin) return false;
  if (!calcineBegin(game, "queen")) return false; game.message = X.queen; return true;
}

// ---------------------------------------------------------------- laying the places (loadArea's end)
const stands = (game, x, y) => Number.isFinite(x) && Number.isFinite(y) && game.openFoot(game.map, W, x, y) && !game.hazardFoot(game.map, W, x, y);
const savedFoe = (game, id) => { const s = game.save.session?.areas?.[game.areaStateId()]; return (s?.enemies || []).find((q) => q?.id === id) || null; };
// One quest foe: as the snapshot kept it, else made by `make`. Never twice.
function layFoe(game, id, make) {
  if (game.enemies.some((q) => q.id === id)) return null;
  const kept = savedFoe(game, id);
  if (kept) { if (kept.dead) return null; const r = { ...kept, ai: { ...(kept.ai || {}) } }; ensure(r); resetPackRuntime(r); game.enemies.push(r); return r; }
  const e = make(); if (!e) return null; e.id = id; e.calcineScaled = true; /* it took its region as it was made: the fresh-section pass skips it */ ensure(e); game.enemies.push(e); return e;
}
export function calcinePlace(game) {
  if (game.area !== "overworld" || !game.map) return null;
  const save = game.save; if (!save.calcine?.begun && game.map.homeworld) calcineBegin(game, "wander");
  const c = save.calcine; if (!c?.begun) return null; ensureCalcine(save);
  if (game.map.saggars && isSection(c.saggars, game.rx, game.ry)) return placeSaggars(game);
  if (isSection(c.site, game.rx, game.ry)) return placeRoad(game);
  if (isSection(c.sluice, game.rx, game.ry)) return placeSluice(game);
  return null;
}
// The Tithe Road: the wagon (pinned where it first stood: the open 3x3 nearest the section's middle), its outriders, its cages; once
// it is down, its wreck and the cages as they were left. The ruts are drawn under it (calcine-render.ts drawCalcineGround).
function placeRoad(game) {
  const t = titheOf(game.save), M = game.map, B = CALCINE.wagon;
  if (!t.wagon || !stands(game, t.wagon.x, t.wagon.y)) {
    let best = null, bd = Infinity;
    for (let y = 3; y <= 28; y++) for (let x = 3; x <= 28; x++) { const d = Math.hypot(x - 16, y - 16); if (d >= bd) continue; let ok = true; for (let j = -1; j <= 1 && ok; j++) for (let i = -1; i <= 1 && ok; i++) ok = stands(game, x + i, y + j); if (ok) { best = { x, y }; bd = d; } }
    if (!best) return null; t.wagon = best;
  }
  const at = t.wagon, a = Math.atan2(16 - at.y, 16 - at.x) + (hashSeed(`${game.save.seed}:calcine:ruts`) % 628) / 100;
  M.calcine = { ruts: { x: at.x, y: at.y, angle: +a.toFixed(3) } };
  if (!t.wagonDown) {
    const wagon = layFoe(game, CALCINE_IDS.wagon, () => { const e = createCombatant("titheWagon", at.x, at.y, true, []); game.scaleToRegion(e); e.maxHp = e.hp = Math.max(1, Math.round(e.maxHp * B.hp)); return e; });
    if (wagon) { Object.assign(wagon, { calcineWagon: true, name: N.wagon }); if (t.craneBroken) breakCrane(wagon); }
    B.outriders.forEach((kind, i) => layFoe(game, CALCINE_IDS.outrider(i), () => {
      let p = null; for (let k = 0; k < 12 && !p; k++) { const q = (i / B.outriders.length + k / 12) * Math.PI * 2, x = Math.round(at.x + Math.cos(q) * B.ring), y = Math.round(at.y + Math.sin(q) * B.ring); if (stands(game, x, y)) p = { x, y }; }
      const e = game.createEnemyFromSpawn({ id: CALCINE_IDS.outrider(i), kind, ...(p || at) }, "overworld"); game.scaleToRegion(e); e.calcineOutrider = true; return e;
    }));
  } else if (!M.objects.some((o) => o.id === "calcine:wreck")) M.objects.push({ id: "calcine:wreck", kind: "calcineWreck", calcine: true, name: N.wreck, x: at.x, y: at.y, state: "still", actions: [] });
  CALCINE.cages.forEach((k, i) => {
    if (M.objects.some((o) => o.id === k.id)) return;
    let p = null; for (let j = 0; j < 12 && !p; j++) { const q = Math.PI * (.6 + i * .4) + j * .5, x = Math.round(at.x + Math.cos(q) * B.cageRing), y = Math.round(at.y + Math.sin(q) * B.cageRing); if (stands(game, x, y) && !M.objects.some((o) => o.calcine && o.x === x && o.y === y)) p = { x, y }; }
    p ||= { x: at.x + (i - 1), y: at.y + 2 };
    const open = t.cages.includes(k.id);
    M.objects.push({ id: k.id, kind: "calcineCage", calcine: true, who: k.who, name: k.who === "wick" ? N.wickCage : N.cage, x: p.x, y: p.y, state: open ? "open" : t.wagonDown ? "shut" : "locked", actions: open ? [] : ["open"], actionLabels: { open: "Break the cage open" } });
  });
  if (t.step === "road" && game._calcineTold !== `road:${game.rx},${game.ry}`) { game._calcineTold = `road:${game.rx},${game.ry}`; notice(game, N.quest.toUpperCase(), X.road); }
  return M.calcine;
}
// The crane's moves end (its share of health passed, or a reload after).
function breakCrane(e) { e.packAttacks = (e.packAttacks || []).filter((id) => id !== "craneSweep" && id !== "craneGrab"); e.craneBroken = true; }
// The slag sluice: its mouth on the open side of the Seam Wall (the first open tile off the wall, nearest the walled side's middle,
// clear of the shut portal), pinned the first time; Wick waits there while the step is "sluice".
function placeSluice(game) {
  const t = titheOf(game.save); if (!["sluice", "sneak", "done"].includes(t.step)) return null;
  const M = game.map, sides = wallSides(game.save.seed, game.rx, game.ry) || {}, side = ["north", "south", "west", "east"].find((s) => sides[s]) || "north";
  if (!t.mouth || !stands(game, t.mouth.x, t.mouth.y)) {
    const lane = M.exits?.[side], cand = [];
    for (let d = 3; d <= 8 && !cand.length; d++) for (let k = 2; k <= 29; k++) {
      if (Number.isFinite(lane) && Math.abs(k - lane) <= 2) continue;
      const x = side === "west" ? d : side === "east" ? 31 - d : k, y = side === "north" ? d : side === "south" ? 31 - d : k;
      if (stands(game, x, y)) cand.push({ x, y, m: Math.abs(k - 16) });
    }
    cand.sort((p, q) => p.m - q.m || p.x - q.x || p.y - q.y); if (!cand.length) return null; t.mouth = { x: cand[0].x, y: cand[0].y };
  }
  const m = t.mouth;
  if (!M.objects.some((o) => o.id === "calcine:sluice")) M.objects.push({ id: "calcine:sluice", kind: "calcineSluice", calcine: true, side, name: N.sluice, x: m.x, y: m.y, state: "open", actions: ["enter"], actionLabels: { enter: "Go in by the sluice" } });
  if (t.step === "sluice" && !M.objects.some((o) => o.id === "calcine:wick")) { const off = side === "west" || side === "east" ? { x: 0, y: 1 } : { x: 1, y: 0 }, w = stands(game, m.x + off.x, m.y + off.y) ? { x: m.x + off.x, y: m.y + off.y } : { x: m.x - off.x, y: m.y - off.y };
    M.objects.push({ id: "calcine:wick", kind: "calcineFolk", who: "wick", calcine: true, name: N.wick, x: w.x, y: w.y, state: "waiting", actions: ["talk"], actionLabels: { talk: "Talk to Wick" } }); }
  return m;
}
// The Saggars: only its own folk, hearth, outlet and patrols; every other creature and thing laid by the passes after generation is
// cleared (a world beast passing through is let be).
function placeSaggars(game) {
  const M = game.map, S = M.saggars, t = titheOf(game.save);
  game.enemies = game.enemies.filter((e) => isCalcineFoe(e) || e.worldBeast);
  M.objects = M.objects.filter((o) => o.calcine);
  const obj = (id, kind, extra) => { if (!M.objects.some((o) => o.id === id)) M.objects.push({ id, kind, calcine: true, state: "still", ...extra }); };
  obj("calcine:hearth", "calcineHearth", { name: N.hearth, x: S.hearth.x, y: S.hearth.y, actions: ["rest"], actionLabels: { rest: "Rest by the hearth" } });
  obj("calcine:dorcas", "calcineFolk", { who: "dorcas", name: N.dorcas, x: S.dorcas.x, y: S.dorcas.y, actions: ["talk"], actionLabels: { talk: "Talk to Dorcas" } });
  obj("calcine:saggars-wick", "calcineFolk", { who: "wick", name: N.wick, x: S.wick.x, y: S.wick.y, actions: ["talk"], actionLabels: { talk: "Talk to Wick" } });
  obj("calcine:outlet", "calcineSluice", { side: S.outward, inside: true, name: N.outlet, x: S.outlet.x, y: S.outlet.y, actions: ["leave"], actionLabels: { leave: "Slip out by the sluice" } });
  S.patrols.forEach((loop, i) => layFoe(game, CALCINE_IDS.patrol(i), () => { const e = createCombatant(CALCINE.sneak.patrol, loop[0].x, loop[0].y, false, []); game.scaleToRegion(e); return e; }));
  for (const e of game.enemies) if (String(e.id).startsWith("calcine:patrol:")) { const i = Number(String(e.id).slice(15)), loop = S.patrols[i]; if (loop && !Array.isArray(e.advLoop)) { e.advLoop = loop.map((q) => ({ x: q.x, y: q.y })); e.advLeg = 0; } e.calcinePatrol = true; }
  return S;
}

// ---------------------------------------------------------------- acting (interact: an object marked `calcine`)
export function calcineAct(game, o, action = null) {
  const save = game.save, t = titheOf(save), say = (m, ok = true) => ({ ok, message: (game.message = m) });
  if (!t || !save.calcine?.begun) return say("Nothing answers.", false);
  if (o.kind === "calcineCage") {
    if (o.state === "open") return say(X.beastOpen, false);
    if (!t.wagonDown) return say(X.locked, false);
    if (!t.cages.includes(o.id)) t.cages.push(o.id); o.state = "open"; o.actions = [];
    if (o.who !== "wick") return say(X.beastFree);
    advanceTithe(save, "sluice"); journalOnce(save, "calcine:wick", `${X.wickFree} (${game.rx},${game.ry})`, CALCINE.title); follow(save);
    notice(game, "WICK", `${X.wickPoint} Follow him to the slag sluice under the Seam Wall.`, "quest");
    return say(`${X.wickFree} ${X.wickPoint}`);
  }
  if (o.kind === "calcineSluice" && !o.inside) {
    if (!["sluice", "sneak", "done"].includes(t.step)) return say(X.sluiceShut, false);
    return enterSaggars(game);
  }
  if (o.kind === "calcineSluice" && o.inside) return leaveSaggars(game);
  if (o.kind === "calcineHearth") { const p = game.player, R = CALCINE.rest; p.hp = Math.max(p.hp, Math.round((save.maxHp || p.hp) * R.hp)); if (Number.isFinite(save.maxStamina)) p.stamina = Math.max(p.stamina || 0, save.maxStamina * R.stamina); game.sync?.(); return say(X.rest); }
  if (o.kind === "calcineFolk" && o.who === "wick" && o.id === "calcine:wick") return say(X.sluiceWick);
  if (o.kind === "calcineFolk") { const k = o.who === "dorcas" ? "dorcas" : "wick", lines = X[k], c = ensureCalcine(save); const n = c.talk[k] % lines.length; c.talk[k]++; return say(lines[n]); }
  return say("Nothing answers.", false);
}
// The runner's path in: from the sluice's mouth to the Saggars' outlet (the snapshot of the section left is kept as any leaving).
export function enterSaggars(game) {
  const save = game.save, c = save.calcine, t = titheOf(save); if (!c?.begun || !["sluice", "sneak", "done"].includes(t.step)) return { ok: false, message: (game.message = X.sluiceShut) };
  const first = t.step === "sluice"; if (first) { advanceTithe(save, "sneak"); journalOnce(save, "calcine:sluice", X.sluiceIn, CALCINE.title); }
  game.snapshotArea(); game.rx = c.saggars.rx; game.ry = c.saggars.ry; game.loadArea("overworld", false);
  const side = saggarsOutward(save.seed, c.saggars.rx, c.saggars.ry), p = saggarsTurn(side, 16, 28);
  Object.assign(game.player, { x: p.x, y: p.y, sailVx: 0, sailVy: 0 }); Object.assign(game, { projectiles: [], effects: [], traversal: null });
  game.message = first ? X.sluiceIn : t.step === "sneak" ? X.sneakAgain : X.sluiceIn; game.sync?.();
  return { ok: true, message: game.message };
}
// And out: from the outlet to the sluice's mouth.
export function leaveSaggars(game) {
  const save = game.save, c = save.calcine, t = titheOf(save);
  game.snapshotArea(); game.rx = c.sluice.rx; game.ry = c.sluice.ry; game.loadArea("overworld", false);
  const m = t.mouth || { x: 16, y: 16 }; Object.assign(game.player, { x: m.x, y: m.y, sailVx: 0, sailVy: 0 }); Object.assign(game, { projectiles: [], effects: [], traversal: null });
  game.message = X.outlet; game.sync?.(); return { ok: true, message: game.message };
}
// transitionSection: the Saggars are walled in; no edge leads anywhere (true: refused).
export function calcineCrossing(game, from) {
  if (game.area !== "overworld" || !game.map?.saggars) return false;
  Object.assign(game.player, { x: from.x, y: from.y, sailVx: 0, sailVy: 0 }); game.message = X.vaults; game.sync?.(); return true;
}

// ---------------------------------------------------------------- foes and the frame
export function calcineFoeDown(game, e) {
  if (e?.id !== CALCINE_IDS.wagon || game.area !== "overworld") return false;
  const save = game.save; if (!advanceTithe(save, "cages")) return false;
  journalOnce(save, "calcine:wagon", `${X.wagonDown} (${game.rx},${game.ry})`, CALCINE.title);
  for (const o of game.map.objects) if (o.kind === "calcineCage" && o.state === "locked") o.state = "shut";
  const at = titheOf(save).wagon || { x: e.x, y: e.y }; if (!game.map.objects.some((o) => o.id === "calcine:wreck")) game.map.objects.push({ id: "calcine:wreck", kind: "calcineWreck", calcine: true, name: N.wreck, x: at.x, y: at.y, state: "still", actions: [] });
  notice(game, N.wagon.toUpperCase(), `${X.wagonDown} Break the cages open.`, "quest"); game.message = X.wagonDown; return true;
}
// Each frame (cheap: one pass over the foes, nothing allocated): the crane's break; in the Saggars, a patrol's notice and the hearth.
export function calcineTick(game, dt) {
  if (!(dt > 0) || game.area !== "overworld" || !game.save.calcine?.begun) return;
  const t = game.save.calcine.quests.tithe, saggars = !!game.map?.saggars;
  if (!saggars && t.step !== "road") return;
  if (!saggars) { for (const e of game.enemies) if (e.id === CALCINE_IDS.wagon && !e.dead && !e.craneBroken && e.hp > 0 && e.hp <= e.maxHp * CALCINE.wagon.craneBreak) { breakCrane(e); t.craneBroken = true; game.message = X.crane; } return; }
  if (t.step !== "sneak") return;
  if (!t.seen) for (const e of game.enemies) if (e.calcinePatrol && e.aggro && !e.dead) { t.seen = true; game.message = X.sneakSeen; break; }
  const h = game.map.saggars.hearth, p = game.player; if (Math.hypot(p.x - h.x, p.y - h.y) > CALCINE.sneak.hearth) return;
  advanceTithe(game.save, "done"); journalOnce(game.save, "calcine:saggars", X.done, CALCINE.title);
  notice(game, "QUEST COMPLETE", `${N.quest} · the Saggars open: a hearth, Dorcas, and the runner's way out`, "quest");
  game.message = t.seen ? X.hearth : `${X.hearth} ${X.quiet}`;
}
