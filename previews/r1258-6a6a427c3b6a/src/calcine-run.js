// The Calcine's outer quests at run time (calcine.ts holds the data, the places and the Saggars' layout). game.ts calls only these,
// each one line: calcinePlace (loadArea's end), calcineAct (interact, an object marked `calcine`), calcineFoeDown (defeatEnemy),
// calcineQueenFell (defeatEnemy, the Machine Queen's fall), calcineTick (each frame) and calcineCrossing (transitionSection). The
// game's own helpers are handed over once (installCalcineKit), so this module never imports game.ts.
//
// Quest actors are laid over the section as loaded, the hatchling's rescue's way (quest-run.ts placeHatchRescue): on each visit the
// Tithe-Wagon and its outriders (until the wagon is down) and the Saggars' patrols come back as the session snapshot kept them (an
// exact resume keeps their health, place and loop), or fresh when none was kept. The quest's state lives in save.calcine only.
import { createCombatant } from "./combat.js?v=r1258-6a6a427c3b6a";
import { resetPackRuntime } from "./monster-pack.js?v=r1258-6a6a427c3b6a";
import { journalOnce } from "./interactions.js?v=r1258-6a6a427c3b6a";
import { setCompassChoice } from "./types.js?v=r1258-6a6a427c3b6a";
import { hashSeed } from "./random.js?v=r1258-6a6a427c3b6a";
import { CALCINE, CALCINE_IDS, CALCINE_FOLLOW, ensureCalcine, beginCalcine, advanceTithe, titheOf, slipOf, offerSlipPits, advanceSlip, mouldOf, offerPatternStore, advanceMould, pylonsOf, offerSignalPylons, advancePylons, secondsOf, offerSeconds, advanceSeconds, tollOf, offerTollhouse, advanceToll, outerDone, openOuter, calcineFollowQuest, isSection, saggarsTurn, saggarsOutward, isCalcineFoe } from "./calcine.js?v=r1258-6a6a427c3b6a";
import { SLIP_PITS, SLIP_IDS, inSlipPits } from "./calcine-slip.js?v=r1258-6a6a427c3b6a";
import { PATTERN_STORE, STORE_IDS, inPatternStore } from "./calcine-store.js?v=r1258-6a6a427c3b6a";
import { SIGNAL_PYLONS, PYLON_IDS, PYLON_LENS_IDS, inSignalPylons, onCrown } from "./calcine-pylons.js?v=r1258-6a6a427c3b6a";
import { THE_SECONDS, SECONDS_IDS, SECONDS_ITEM_IDS, inSecondsVault } from "./calcine-seconds.js?v=r1258-6a6a427c3b6a";
import { TOLLHOUSE, TOLL_IDS, inTollhouse } from "./calcine-tollhouse.js?v=r1258-6a6a427c3b6a";
import { wallSides, homeworldCentre } from "./machine-homeworld.js?v=r1258-6a6a427c3b6a";
import { grantSkin, wearSkin } from "./cosmetics.js?v=r1258-6a6a427c3b6a";
import { SINTER } from "./sinter.js?v=r1258-6a6a427c3b6a";
import { installSinterKit, sinterOuter, placeSinter, enterSinter, sinterAct, sinterCrossing, sinterTick } from "./sinter-run.js?v=r1258-6a6a427c3b6a";
import { SINTER_HEART } from "./sinter-heart.js?v=r1258-6a6a427c3b6a";
import { heartFoeDown, likenessBlow, likenessMend } from "./sinter-heart-run.js?v=r1258-6a6a427c3b6a";
import { installMitreKit, placeMitre, mitreAct, mitreCrossing, mitreFoeDown, mitreFolk } from "./mitre-run.js?v=r1258-6a6a427c3b6a"; // the White Mitre (Machine Homeworld phase 4a)
import { crownTick, crownAct, crownSaggars, wheelObject } from "./crown-finale-run.js?v=r1258-6a6a427c3b6a"; // phase 4b: the Crown
import { CROWN_KINDS } from "./crown-finale.js?v=r1258-6a6a427c3b6a";
import { MITRE_KINDS } from "./mitre.js?v=r1258-6a6a427c3b6a";

let K = null; // { ensureAI }
export function installCalcineKit(kit) { K = kit; installSinterKit(kit); installMitreKit(kit); }
const W = 32, N = CALCINE.names, X = CALCINE.text;
const ensure = (e) => { K?.ensureAI?.(e); return e; };
const notice = (game, title, detail, kind = "discovery") => (game.questNotices ||= []).push({ title, detail, kind });
const follow = (save, name = N.quest, id = "calcine") => setCompassChoice(save, { follow: { kind: "quest", id, name } });
const P = SLIP_PITS.names, Y = SLIP_PITS.text, Q = PATTERN_STORE.names, Z = PATTERN_STORE.text, V = SIGNAL_PYLONS.names, U = SIGNAL_PYLONS.text, G = THE_SECONDS.names, H = THE_SECONDS.text, J = TOLLHOUSE.names, O = TOLLHOUSE.text;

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
  if (game.map.mitre) return placeMitre(game); // the White Mitre's floors (mitre-run.ts)
  if (game.map.sinter) return placeSinter(game); // Sinter's districts (sinter-run.ts)
  if (game.map.saggars && isSection(c.saggars, game.rx, game.ry)) return placeSaggars(game);
  if (game.map.slipPits && isSection(c.pits, game.rx, game.ry)) return placePits(game);
  if (game.map.patternStore && isSection(c.store, game.rx, game.ry)) return placeStore(game);
  if (game.map.signalPylons && isSection(c.pylons, game.rx, game.ry)) return placePylons(game);
  if (game.map.secondsVault && isSection(c.seconds, game.rx, game.ry)) return placeSeconds(game);
  if (game.map.tollhouse && isSection(c.toll, game.rx, game.ry)) return placeToll(game);
  if (isSection(c.site, game.rx, game.ry)) return placeRoad(game);
  if (isSection(c.sluice, game.rx, game.ry)) return placeSluice(game);
  return sinterOuter(game); // a way into Sinter at the Seam Wall's foot (sinter-run.ts)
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
  if (crownSaggars(game)) { if (!M.objects.some((o) => o.id === "calcine:wheel")) M.objects.push(wheelObject(S.dorcas.x, S.dorcas.y)); } // phase 4b: Dorcas has gone up to the Crown; her wheel stands still
  else obj("calcine:dorcas", "calcineFolk", { who: "dorcas", name: N.dorcas, x: S.dorcas.x, y: S.dorcas.y, actions: ["talk"], actionLabels: { talk: "Talk to Dorcas" } });
  obj("calcine:saggars-wick", "calcineFolk", { who: "wick", name: N.wick, x: S.wick.x, y: S.wick.y, actions: ["talk"], actionLabels: { talk: "Talk to Wick" } });
  obj("calcine:outlet", "calcineSluice", { side: S.outward, inside: true, name: N.outlet, x: S.outlet.x, y: S.outlet.y, actions: ["leave"], actionLabels: { leave: "Slip out by the sluice" } });
  S.patrols.forEach((loop, i) => layFoe(game, CALCINE_IDS.patrol(i), () => { const e = createCombatant(CALCINE.sneak.patrol, loop[0].x, loop[0].y, false, []); game.scaleToRegion(e); return e; }));
  for (const e of game.enemies) if (String(e.id).startsWith("calcine:patrol:")) { const i = Number(String(e.id).slice(15)), loop = S.patrols[i]; if (loop && !Array.isArray(e.advLoop)) { e.advLoop = loop.map((q) => ({ x: q.x, y: q.y })); e.advLeg = 0; } e.calcinePatrol = true; }
  return S;
}

// The Slip Pits (calcine-slip.ts): its four sluices (as broken as the save says), the Levigator on its berth until it falls (as the
// session snapshot kept it, else fresh: its health less a share for each sluice already broken), and the meres' colour (grey where a
// sluice is broken, all grey once it is down). Ordinary creatures laid inside the quarry go: the pits are the engine's.
function placePits(game) {
  const M = game.map, S = M.slipPits, s = slipOf(game.save), B = SLIP_PITS.levigator;
  game.enemies = game.enemies.filter((e) => isCalcineFoe(e) || e.worldBeast || !inSlipPits(M, e.x, e.y));
  M.objects = M.objects.filter((o) => o.calcine || !inSlipPits(M, o.x, o.y));
  S.sluices.forEach((q, i) => { const id = SLIP_IDS.sluice(i); if (M.objects.some((o) => o.id === id)) return; const broken = s.status === "done" || s.sluices.includes(id);
    M.objects.push({ id, kind: "calcineSlipSluice", calcine: true, name: P.sluice, x: q.x, y: q.y, state: broken ? "broken" : "running", actions: broken || s.status !== "open" ? [] : ["break"], actionLabels: { break: "Break the sluice" } }); });
  M.calcine = { pits: { meres: S.meres, grey: S.meres.map((_, i) => s.status === "done" || s.sluices.includes(SLIP_IDS.sluice(i))) } };
  if (s.status === "open") {
    const L = layFoe(game, SLIP_IDS.levigator, () => { const e = createCombatant("levigator", S.berth.x, S.berth.y, true, []); game.scaleToRegion(e); e.maxHp = e.hp = Math.max(1, Math.round(e.maxHp * B.hp)); e.hp = Math.max(1, e.hp - Math.round(e.maxHp * B.sluiceShare) * s.sluices.length); return e; });
    if (L) { Object.assign(L, { calcineLevigator: true, name: P.levigator }); if (s.sluices.length >= S.sluices.length) starve(L); }
    if (s.step === "pits") { advanceSlip(game.save, "levigator"); journalOnce(game.save, "calcine:pits", `${Y.arrive} (${game.rx},${game.ry})`, CALCINE.title); notice(game, P.quest.toUpperCase(), Y.arrive, "quest"); game.message = Y.arrive; }
  }
  return M.calcine;
}
// Every sluice broken: the engine's drag ends (its paddles pull at nothing).
function starve(e) { e.packAttacks = (e.packAttacks || []).filter((id) => id !== "slipDrag"); e.levigatorStarved = true; }
// A broken sluice stops the engine for a breath (its move in hand is dropped) and takes its share of health (never the last point).
function breakSluice(game, o) {
  const save = game.save, s = slipOf(save), B = SLIP_PITS.levigator, M = game.map;
  if (!s.sluices.includes(o.id)) s.sluices.push(o.id); o.state = "broken"; o.actions = [];
  const i = Number(String(o.id).split(":").pop()); if (M.calcine?.pits?.grey && Number.isInteger(i)) M.calcine.pits.grey[i] = true;
  const all = s.sluices.length >= (M.slipPits?.sluices?.length || 4);
  for (const e of game.enemies) if (e.id === SLIP_IDS.levigator && !e.dead) {
    e.hp = Math.max(1, e.hp - Math.round(e.maxHp * B.sluiceShare)); e.hitFlash = .3;
    if (e.pack) Object.assign(e.pack, { state: "move", attack: null, phase: null, t: 0, tele: null, gap: Math.max(e.pack.gap || 0, B.stagger) });
    if (all) starve(e);
  }
  return { ok: true, message: (game.message = all ? Y.lastSluice : Y.sluice) };
}
// The Pattern Store (calcine-store.ts): the warden's mould (on its peg until taken) and the empty mould (the seam), and the Mould-Keeper
// in its middle aisle until it falls (as the session snapshot kept it, else fresh). Ordinary creatures laid inside the store go.
function placeStore(game) {
  const M = game.map, S = M.patternStore, m = mouldOf(game.save), K = PATTERN_STORE.keeper;
  game.enemies = game.enemies.filter((e) => isCalcineFoe(e) || e.worldBeast || e.clayCopyOf || !inPatternStore(M, e.x, e.y));
  M.objects = M.objects.filter((o) => o.calcine || !inPatternStore(M, o.x, o.y));
  const taken = m.status === "done" || ["home", "done"].includes(m.step);
  if (!M.objects.some((o) => o.id === STORE_IDS.warden)) M.objects.push({ id: STORE_IDS.warden, kind: "calcineMould", who: "warden", calcine: true, name: Q.warden, x: S.warden.x, y: S.warden.y, state: taken ? "taken" : m.step === "take" ? "free" : "held", actions: taken ? [] : ["take"], actionLabels: { take: "Take the warden's mould" } });
  if (!M.objects.some((o) => o.id === STORE_IDS.empty)) M.objects.push({ id: STORE_IDS.empty, kind: "calcineMould", who: "empty", calcine: true, name: Q.empty, x: S.empty.x, y: S.empty.y, state: "empty", actions: ["look"], actionLabels: { look: "Look at the mould" } });
  if (m.status === "open" && (m.step === "store" || m.step === "keeper")) {
    const e = layFoe(game, STORE_IDS.keeper, () => { const k = createCombatant("mouldKeeper", S.keeper.x, S.keeper.y, true, []); game.scaleToRegion(k); k.maxHp = k.hp = Math.max(1, Math.round(k.maxHp * K.hp)); return k; });
    if (e) Object.assign(e, { calcineKeeper: true, name: Q.keeper, copyCap: K.copies, copyDamage: K.copyDamage, copyHp: K.copyHp });
    if (m.step === "store") { advanceMould(game.save, "keeper"); journalOnce(game.save, "calcine:store", `${Z.arrive} (${game.rx},${game.ry})`, CALCINE.title); notice(game, Q.quest.toUpperCase(), Z.arrive, "quest"); game.message = Z.arrive; }
  }
  for (const e of game.enemies) if (e.clayCopyOf && !game.enemies.some((q) => q.id === e.clayCopyOf && !q.dead)) e.crumble = true; // a copy outliving its Keeper (a reload) crumbles
  game.enemies = game.enemies.filter((e) => !e.crumble);
  return S;
}
// The Mould-Keeper down: its copies slump (gone, no rewards), and the warden's mould is free to take.
function keeperDown(game) {
  const save = game.save; if (!advanceMould(save, "take")) return false;
  game.enemies = game.enemies.filter((q) => !q.clayCopyOf);
  for (const o of game.map.objects) if (o.id === STORE_IDS.warden && o.state === "held") o.state = "free";
  journalOnce(save, "calcine:keeper", `${Z.down} (${game.rx},${game.ry})`, CALCINE.title);
  notice(game, Q.keeper.toUpperCase(), `${Z.down} Take the warden's mould.`, "quest"); game.message = Z.down; return true;
}
// Dorcas fires the Likeness from the warden's mould: the Pattern Store done (calcine.ts advanceMould records save.calcine.likeness).
function fireLikeness(game) {
  const save = game.save; if (!advanceMould(save, "done")) return null;
  grantSkin(save, CALCINE.likeness.skin); wearSkin(save, "armour", CALCINE.likeness.skin); // Tim, 2026-12-11: worn as a mask on the Wayfarer (a story skin: the Wardrobe's Armour row takes it off)
  journalOnce(save, "calcine:likeness", `${Z.home} ${Z.done}`, CALCINE.title);
  notice(game, "QUEST COMPLETE", `${Q.quest} · Dorcas fires the Likeness, a porcelain mask and mantle, and you put it on (the Wardrobe's Armour row takes it off)`, "quest"); return Z.home;
}
// The Signal Pylons (calcine-pylons.ts): a lens on each crown (turned as the save says; drawn up on its crown, its light toward the
// city until turned), the line from the tall crown to the city once the quest is done, and the Linesman on the tall crown once it has
// come up (as the session snapshot kept it, else fresh). Ordinary creatures laid inside the yard go.
const towardCity = (game) => { const h = homeworldCentre(game.save.seed); return +Math.atan2(h.ry - game.ry, h.rx - game.rx).toFixed(4); };
function placePylons(game) {
  const M = game.map, S = M.signalPylons, py = pylonsOf(game.save), toward = towardCity(game);
  game.enemies = game.enemies.filter((e) => isCalcineFoe(e) || e.worldBeast || !inSignalPylons(M, e.x, e.y));
  M.objects = M.objects.filter((o) => o.calcine || !inSignalPylons(M, o.x, o.y));
  S.pylons.forEach((P, i) => { const id = PYLON_IDS.lens(i); if (M.objects.some((o) => o.id === id)) return; const turned = py.lenses.includes(id);
    M.objects.push({ id, kind: "calcineLens", calcine: true, lensOf: i, name: V.lenses[i], x: P.lens.x, y: P.lens.y, cacheElev: P.top, lift: +(P.top * SIGNAL_PYLONS.lift).toFixed(3), toward, state: turned ? "away" : "toward", actions: turned ? [] : ["turn"], actionLabels: { turn: "Turn the lens away from the city" } }); });
  if (py.status === "done") placeLine(game);
  if (py.status === "open" && py.linesman === "up") layLinesman(game);
  if (py.status === "open" && py.step === "pylons") { advancePylons(game.save, "climb"); journalOnce(game.save, "calcine:pylons-yard", `${U.arrive} (${game.rx},${game.ry})`, CALCINE.title); notice(game, V.quest.toUpperCase(), U.arrive, "quest"); game.message = U.arrive; }
  return S;
}
function placeLine(game) { const M = game.map, P = M.signalPylons.pylons[2]; if (M.objects.some((o) => o.id === PYLON_IDS.line)) return;
  M.objects.push({ id: PYLON_IDS.line, kind: "calcineLine", calcine: true, name: V.line, x: P.lens.x, y: P.lens.y, cacheElev: P.top, lift: +(P.top * SIGNAL_PYLONS.lift).toFixed(3), toward: towardCity(game), state: "still", actions: game.save.calcine.ways.roofs ? ["ride", "look"] : ["look"], actionLabels: { look: "Look along the line", ride: "Go down the line to Sinter" } }); }
function layLinesman(game) {
  const P = game.map.signalPylons.pylons[2];
  const e = layFoe(game, PYLON_IDS.linesman, () => { const q = createCombatant("linesman", P.keeper.x, P.keeper.y, true, []); game.scaleToRegion(q); q.maxHp = q.hp = Math.max(1, Math.round(q.maxHp * SIGNAL_PYLONS.linesman.hp)); return q; });
  if (e) Object.assign(e, { calcineLinesman: true, name: V.linesman });
  return e;
}
// Each frame on the yard (cheap: two comparisons until the Wayfarer first stands on the tall crown): the Linesman comes up after her.
function pylonsTick(game) {
  const py = game.save.calcine.quests.pylons; if (py.status !== "open" || py.linesman !== "none") return;
  const p = game.player, P = game.map.signalPylons.pylons[2]; if (!(p.hp > 0) || !onCrown(game.map, 2, p.x, p.y) || !((game.playerLevel?.() ?? P.top) >= P.top - .5)) return;
  py.linesman = "up"; layLinesman(game); journalOnce(game.save, "calcine:linesman", U.linesman, CALCINE.title); notice(game, V.linesman.toUpperCase(), U.linesman, "quest"); game.message = U.linesman;
}
// The Linesman down: the tall lens is free to turn.
function linesmanDown(game) {
  const py = pylonsOf(game.save); if (py.status !== "open" || py.linesman === "down") return false; py.linesman = "down";
  journalOnce(game.save, "calcine:linesman-down", `${U.down} (${game.rx},${game.ry})`, CALCINE.title); follow(game.save, V.quest, CALCINE_FOLLOW("pylons"));
  notice(game, V.linesman.toUpperCase(), `${U.down} Turn the last lens.`, "quest"); game.message = U.down; return true;
}
// A lens: turned from its own crown (the tall one only once the Linesman is down); all three turned finish the quest.
function lensAct(game, o, say) {
  const save = game.save, py = pylonsOf(save), P = game.map.signalPylons?.pylons?.[o.lensOf];
  if (o.state === "away" || py.lenses.includes(o.id) || py.status === "done") return say(U.lensDone, false);
  if (py.status !== "open") return say(U.lensBelow, false);
  if (!P || !((game.playerLevel?.() ?? P.top) >= P.top - .5)) return say(U.lensBelow, false);
  if (o.lensOf === 2 && py.linesman !== "down") return say(U.lensHeld, false);
  py.lenses.push(o.id); o.state = "away"; o.actions = [];
  if (py.lenses.length < PYLON_LENS_IDS.length) { journalOnce(save, `calcine:${o.id}`, U.lens, CALCINE.title); return say(py.lenses.length === 2 && !py.lenses.includes(PYLON_LENS_IDS[2]) ? `${U.lens} ${U.two}` : U.lens); }
  advancePylons(save, "done"); placeLine(game); journalOnce(save, "calcine:roofs", U.record, CALCINE.title);
  notice(game, "QUEST COMPLETE", `${V.quest} · the lenses look away from the city; a line runs from the tall crown to Sinter's walls`, "quest");
  return say(U.done);
}

// The Seconds (calcine-seconds.ts): the three seconds on their shelves' ends (taken as the save says), the Finisher on its floor until
// it falls and its half-made thralls with it (each as the session snapshot kept it, glazed or not, else fresh: health and damage a
// share of the Finisher's). Ordinary creatures laid inside the vault go; the thralls go once the Finisher is down.
function placeSeconds(game) {
  const M = game.map, S = M.secondsVault, q = secondsOf(game.save), F = THE_SECONDS.finisher;
  game.enemies = game.enemies.filter((e) => isCalcineFoe(e) || e.worldBeast || !inSecondsVault(M, e.x, e.y));
  M.objects = M.objects.filter((o) => o.calcine || !inSecondsVault(M, o.x, o.y));
  S.seconds.forEach((p, i) => { const id = SECONDS_IDS.second(i); if (M.objects.some((o) => o.id === id)) return; const taken = q.taken.includes(id);
    M.objects.push({ id, kind: "calcineSecond", calcine: true, name: G.seconds[i], x: p.x, y: p.y, state: taken ? "taken" : "shelved", actions: taken || q.status !== "open" ? [] : ["take"], actionLabels: { take: "Take it" } }); });
  if (q.status === "open" && !q.finisher) {
    const f = layFoe(game, SECONDS_IDS.finisher, () => { const e = createCombatant("finisher", S.finisher.x, S.finisher.y, true, []); game.scaleToRegion(e); e.maxHp = e.hp = Math.max(1, Math.round(e.maxHp * F.hp)); return e; });
    if (f) Object.assign(f, { calcineFinisher: true, name: G.finisher });
    const boss = game.enemies.find((e) => e.id === SECONDS_IDS.finisher && !e.dead);
    if (boss) S.halves.slice(0, F.halves).forEach((p, i) => layFoe(game, SECONDS_IDS.half(i), () => { const h = createCombatant("halfThrall", p.x, p.y, false, []); h.maxHp = h.hp = Math.max(1, Math.round(boss.maxHp * F.halfHp)); h.damage = Math.max(1, Math.round((boss.damage || 1) * F.halfDamage)); return h; }));
    for (const e of game.enemies) if (String(e.id).startsWith("calcine:half-thrall:")) Object.assign(e, { halfOf: SECONDS_IDS.finisher, calcineHalf: true, name: G.half });
    if (q.step === "vault") { advanceSeconds(game.save, "finisher"); journalOnce(game.save, "calcine:vault", `${H.arrive} (${game.rx},${game.ry})`, CALCINE.title); notice(game, G.quest.toUpperCase(), H.arrive, "quest"); game.message = H.arrive; }
  }
  if (q.finisher || q.status !== "open") game.enemies = game.enemies.filter((e) => !e.calcineHalf);
  return S;
}
// Each frame in the vault (cheap: one pass over the foes): a thrall newly glazed is told once.
function secondsTick(game) {
  for (const e of game.enemies) if (e.calcineHalf && e.glazed && !e.glazeTold && !e.dead) { e.glazeTold = true; game.message = H.glazed; }
}
// The Finisher down: its thralls go (no rewards); with every second taken the quest turns home to Wick.
function finisherDown(game) {
  const save = game.save, q = secondsOf(save); if (q.status !== "open" || q.finisher) return false; q.finisher = true;
  game.enemies = game.enemies.filter((e) => !e.calcineHalf);
  journalOnce(save, "calcine:finisher", `${H.down} (${game.rx},${game.ry})`, CALCINE.title); follow(save, G.quest, CALCINE_FOLLOW("seconds"));
  const all = q.taken.length >= SECONDS_ITEM_IDS.length; if (all) advanceSeconds(save, "home");
  notice(game, G.finisher.toUpperCase(), `${H.down} ${all ? "Take the seconds back to Wick." : "Take the seconds from their shelves."}`, "quest"); game.message = H.down; return true;
}
// A second: taken any time (the Finisher standing or not); all three and the Finisher down turn the quest home.
function secondAct(game, o, say) {
  const save = game.save, q = secondsOf(save), i = Number(String(o.id).split(":").pop());
  if (o.state === "taken" || q.taken.includes(o.id) || q.status !== "open") return say(H.secondDone, false);
  q.taken.push(o.id); o.state = "taken"; o.actions = []; const line = H.seconds[i] || H.seconds[0]; journalOnce(save, `calcine:${o.id}`, line, CALCINE.title);
  if (q.taken.length < SECONDS_ITEM_IDS.length) return say(line);
  if (!q.finisher) return say(`${line} ${H.allTaken}`);
  advanceSeconds(save, "home"); follow(save, G.quest, CALCINE_FOLLOW("seconds")); notice(game, G.quest.toUpperCase(), "Take the seconds back to Wick at the Saggars.", "quest"); return say(line);
}
// Wick takes the seconds: the Seconds done, the allies recorded (calcine.ts advanceSeconds).
function returnSeconds(game) {
  const save = game.save; if (!advanceSeconds(save, "done")) return null;
  journalOnce(save, "calcine:allies", `${H.home} ${H.record}`, CALCINE.title);
  notice(game, "QUEST COMPLETE", `${G.quest} · what fired true of the Unfinished is back in the Saggars; they will open the underways for you`, "quest"); return H.home;
}
// The Tollhouse (calcine-tollhouse.ts): the Kiln Road's ruts through the gateway, the signal fires on the towers (lit while the
// Tollwarden stands), the gate pass at its post, and the Tollwarden in the gateway until it falls (as the session snapshot kept it,
// else fresh), carrying its gates. Ordinary creatures laid inside the gatehouse go.
function placeToll(game) {
  const M = game.map, S = M.tollhouse, q = tollOf(game.save), down = q.status === "done" || q.step === "pass";
  game.enemies = game.enemies.filter((e) => isCalcineFoe(e) || e.worldBeast || !inTollhouse(M, e.x, e.y));
  M.objects = M.objects.filter((o) => o.calcine || !inTollhouse(M, o.x, o.y));
  M.calcine = { ruts: { x: (S.gateway[0] + S.gateway[1]) / 2, y: 16, angle: 1.5708 } };
  S.fires.forEach((p, i) => { const id = TOLL_IDS.fire(i); if (M.objects.some((o) => o.id === id)) return;
    M.objects.push({ id, kind: "calcineSignalFire", calcine: true, name: J.fire, x: p.x, y: p.y, cacheElev: S.top, lift: +(S.top * TOLLHOUSE.lift).toFixed(3), state: down ? "out" : "lit", actions: ["look"], actionLabels: { look: "Look at the fire" } }); });
  if (!M.objects.some((o) => o.id === TOLL_IDS.pass)) { const taken = q.status === "done";
    M.objects.push({ id: TOLL_IDS.pass, kind: "calcineTollPass", calcine: true, name: J.pass, x: S.post.x, y: S.post.y, state: taken ? "taken" : down ? "free" : "held", actions: taken ? [] : ["take"], actionLabels: { take: "Take the gate pass" } }); }
  if (q.status === "open" && !down) {
    const e = layFoe(game, TOLL_IDS.warden, () => { const w = createCombatant("tollwarden", S.warden.x, S.warden.y, true, []); game.scaleToRegion(w); w.maxHp = w.hp = Math.max(1, Math.round(w.maxHp * TOLLHOUSE.warden.hp)); return w; });
    if (e) Object.assign(e, { calcineWarden: true, name: J.warden, tollGates: S.gates.map((g) => ({ x: g.x, y: g.y })) });
    if (q.step === "toll") { advanceToll(game.save, "warden"); journalOnce(game.save, "calcine:tollhouse", `${O.arrive} (${game.rx},${game.ry})`, CALCINE.title); notice(game, J.quest.toUpperCase(), O.arrive, "quest"); game.message = O.arrive; }
  }
  return S;
}
// The Tollwarden down: the fires burn low, the pass is free to take.
function wardenDown(game) {
  const save = game.save; if (!advanceToll(save, "pass")) return false;
  for (const o of game.map.objects) { if (o.kind === "calcineSignalFire") o.state = "out"; if (o.id === TOLL_IDS.pass && o.state === "held") o.state = "free"; }
  journalOnce(save, "calcine:tollwarden", `${O.down} (${game.rx},${game.ry})`, CALCINE.title); follow(save, J.quest, CALCINE_FOLLOW("toll"));
  notice(game, J.warden.toUpperCase(), `${O.down} Take the gate pass.`, "quest"); game.message = O.down; return true;
}
// The gate pass: taken once the Tollwarden is down; the Tollhouse done, the gate recorded (calcine.ts advanceToll).
function passAct(game, o, say) {
  const save = game.save, q = tollOf(save);
  if (o.state === "taken" || q.status === "done") return say(O.takenAlready, false);
  if (q.status !== "open" || q.step !== "pass") return say(O.passHeld, false);
  advanceToll(save, "done"); o.state = "taken"; o.actions = []; journalOnce(save, "calcine:gate", `${O.taken} ${O.record}`, CALCINE.title);
  notice(game, "QUEST COMPLETE", `${J.quest} · the gate pass is yours; a way in at the Kiln Pass`, "quest"); return say(O.taken);
}

// The folk at the Saggars, once the Tithe Road is done (Tim, 2026-12-11: the outer quests in any order, several open at once). In turn:
// the Likeness fired when the warden's mould reaches Dorcas; Dorcas's word after a finished quest (once each); the next outer quest
// not yet taken (CALCINE.outer's order, one a talk, by whichever of them is asked); a word for an open one (the followed one, else
// the first open); else their own lines in turn.
const OFFER = {
  slip: { offer: offerSlipPits, place: (c) => c.pits, name: P.quest, text: Y, journal: "calcine:slip" },
  mould: { offer: offerPatternStore, place: (c) => c.store, name: Q.quest, text: Z, journal: "calcine:mould" },
  pylons: { offer: offerSignalPylons, place: (c) => c.pylons, name: V.quest, text: U, journal: "calcine:pylons" },
  seconds: { offer: offerSeconds, place: (c) => c.seconds, name: G.quest, text: H, journal: "calcine:seconds" },
  toll: { offer: offerTollhouse, place: (c) => c.toll, name: J.quest, text: O, journal: "calcine:toll" },
};
function offerOuter(game, q, k) {
  const save = game.save, c = save.calcine, O = OFFER[q], atlas = save.atlas || {};
  const towns = (x, y) => { const st = game.sectionTerrainSteps?.(x, y); return !!st?.landscape?.hamlet; };
  if (!O.offer(save, k, { seen: (x, y) => !!atlas[`${x},${y}`], avoid: towns })) return null;
  const line = k === "dorcas" ? O.text.offerDorcas : O.text.offerWick, p = O.place(c); journalOnce(save, O.journal, `${line} ${O.text.begun} (${p.rx},${p.ry})`, CALCINE.title);
  follow(save, O.name, CALCINE_FOLLOW(q)); notice(game, O.name.toUpperCase(), O.text.begun, "quest"); return line;
}
const openLine = (save, q, k) => q === "mould" && save.calcine.quests.mould.step === "home" ? (k === "dorcas" ? null : Z.wickHome)
  : q === "seconds" && save.calcine.quests.seconds.step === "home" ? (k === "dorcas" ? H.dorcasHome : null) : OFFER[q].text[k === "dorcas" ? "dorcasOpen" : "wickOpen"];
function folkTalk(game, o) {
  const save = game.save, c = ensureCalcine(save), Qs = c.quests, s = Qs.slip, m = Qs.mould, py = Qs.pylons, se = Qs.seconds, to = Qs.toll, k = o.who === "dorcas" ? "dorcas" : "wick";
  if (k === "dorcas" && m.status === "open" && m.step === "home") return fireLikeness(game);
  if (k === "wick" && se.status === "open" && se.step === "home") return returnSeconds(game);
  for (const [q, T] of [[s, Y], [py, U], [se, H], [to, O]]) if (k === "dorcas" && q.status === "done" && !q.told) { q.told = true; return T.dorcasAfter; } // her word after a finished quest, once each
  { const line = mitreFolk(save, k); if (line) return line; } // phase 4a: Wick on the Mitre, Dorcas on the leaf and the stair (each once: mitre-run.ts)
  const city = c.sinter, HT = SINTER_HEART.text; // phase 3b: Dorcas on the blank face and on the bridge; Wick on the Seal (each once)
  if (city?.bridge && k === "dorcas" && !city.told.bridge) { city.told.bridge = true; return HT.dorcasBridge; }
  if (city?.seal && k === "wick" && !city.told.seal) { city.told.seal = true; return HT.wickSeal; }
  if (city?.face && k === "dorcas" && !city.told.face) { city.told.face = true; return HT.dorcasFace; }
  if (city?.entered) { if (k === "dorcas" && !city.told.dorcas) { city.told.dorcas = true; return SINTER.text.dorcasIn; } if (k === "wick" && !city.spotted && !city.told.quiet) { city.told.quiet = true; return SINTER.text.quiet; } } // after Sinter: her word, once; his, if no bell rang for you
  if (k === "wick" && m.status === "open" && m.step === "home") { const line = openLine(save, "mould", k); if (line) return line; } // the mould in hand: to Dorcas first
  if (k === "dorcas" && se.status === "open" && se.step === "home") return H.dorcasHome; // the seconds in hand: to Wick first
  if (Qs.tithe.status === "done") for (const q of CALCINE.outer) if (Qs[q].status === "none") { const line = offerOuter(game, q, k); if (line) return line; }
  const open = openOuter(save); if (open.length) { const f = calcineFollowQuest(save.guidance?.follow?.id), q = open.includes(f) ? f : open[0], line = openLine(save, q, k); if (line) return line; }
  if (k === "dorcas" && outerDone(c) && !c.handoff) { c.handoff = true; journalOnce(save, "calcine:handoff", X.handoffRecord, CALCINE.title); notice(game, CALCINE.title.toUpperCase(), X.handoffRecord, "quest"); follow(save, "The Saggars"); return X.handoff; } // every outer quest done: toward Sinter, once
  const lines = k === "wick" ? [...X.wick, ...(s.status === "done" ? [Y.wickAfter] : []), ...(m.status === "done" ? [Z.wickAfter] : []), ...(py.status === "done" ? [U.wickAfter] : []), ...(se.status === "done" ? [H.wickAfter] : []), ...(to.status === "done" ? [O.wickAfter] : [])] : X[k], n = c.talk[k] % lines.length; c.talk[k]++; return lines[n];
}

// The moulds: the warden's is taken once the Keeper is down (then carried to Dorcas); the empty one is the seam, looked at any time
// (the Journal keeps it once).
function mouldAct(game, o, say) {
  const save = game.save, m = mouldOf(save);
  if (o.who === "empty") { if (m.status !== "none" && !m.seam) { m.seam = true; journalOnce(save, "calcine:empty-mould", Z.empty, CALCINE.title); } return say(Z.empty); }
  if (o.state === "taken" || m.status === "done" || m.step === "home") return say(Z.takenAlready, false);
  if (m.status !== "open" || m.step !== "take") return say(Z.keeperFirst, false);
  advanceMould(save, "home"); o.state = "taken"; o.actions = []; journalOnce(save, "calcine:warden-mould", Z.taken, CALCINE.title); follow(save, Q.quest, CALCINE_FOLLOW("mould"));
  notice(game, Q.warden.toUpperCase(), Z.taken, "quest"); return say(Z.taken);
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
  if (o.kind === "calcineFolk") return say(folkTalk(game, o));
  if (o.kind === "calcineMould") return mouldAct(game, o, say);
  if (o.kind === "calcineLens") return lensAct(game, o, say);
  if (o.kind === "calcineLine") return action !== "look" && save.calcine.ways.roofs ? enterSinter(game, "roofs") : say(U.record, false); // the roofs: down the line into Sinter
  if (CROWN_KINDS.has(o.kind)) return crownAct(game, o, action); // the Crown's things and Dorcas's wheel (crown-finale-run.ts)
  if (MITRE_KINDS.has(o.kind)) return mitreAct(game, o, action); // the White Mitre's things (mitre-run.ts)
  if (String(o.kind).startsWith("sinter")) return sinterAct(game, o, action) || say("Nothing answers.", false);
  if (o.kind === "calcineSecond") return secondAct(game, o, say);
  if (o.kind === "calcineTollPass") return passAct(game, o, say);
  if (o.kind === "calcineSignalFire") return say(o.state === "out" ? O.fireOut : O.fire, false);
  if (o.kind === "calcineSlipSluice") { const sl = slipOf(save); if (o.state === "broken") return say(Y.sluiceDone, false); if (sl.status !== "open") return say(Y.sluiceIdle, false); return breakSluice(game, o); }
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
export function calcineCrossing(game, from, dx = 0, dy = 0) {
  if (mitreCrossing(game, from)) return true; // the White Mitre: walled on every side (mitre-run.ts)
  if (sinterCrossing(game, from, dx, dy)) return true; // Sinter: on into the districts only (sinter-run.ts)
  if (game.area !== "overworld" || !game.map?.saggars) return false;
  Object.assign(game.player, { x: from.x, y: from.y, sailVx: 0, sailVy: 0 }); game.message = X.vaults; game.sync?.(); return true;
}

// ---------------------------------------------------------------- foes and the frame
export function calcineFoeDown(game, e) {
  if (e?.id === SLIP_IDS.levigator && game.area === "overworld") return levigatorDown(game);
  if (e?.id === STORE_IDS.keeper && game.area === "overworld") return keeperDown(game);
  if (e?.id === PYLON_IDS.linesman && game.area === "overworld") return linesmanDown(game);
  if (e?.id === SECONDS_IDS.finisher && game.area === "overworld") return finisherDown(game);
  if (e?.id === TOLL_IDS.warden && game.area === "overworld") return wardenDown(game);
  if (game.area === "overworld" && heartFoeDown(game, e)) return true; // Sinter's Assayer (sinter-heart-run.ts)
  if (mitreFoeDown(game, e)) return true; // the White Mitre's generals (mitre-run.ts)
  if (e?.id !== CALCINE_IDS.wagon || game.area !== "overworld") return false;
  const save = game.save; if (!advanceTithe(save, "cages")) return false;
  journalOnce(save, "calcine:wagon", `${X.wagonDown} (${game.rx},${game.ry})`, CALCINE.title);
  for (const o of game.map.objects) if (o.kind === "calcineCage" && o.state === "locked") o.state = "shut";
  const at = titheOf(save).wagon || { x: e.x, y: e.y }; if (!game.map.objects.some((o) => o.id === "calcine:wreck")) game.map.objects.push({ id: "calcine:wreck", kind: "calcineWreck", calcine: true, name: N.wreck, x: at.x, y: at.y, state: "still", actions: [] });
  notice(game, N.wagon.toUpperCase(), `${X.wagonDown} Break the cages open.`, "quest"); game.message = X.wagonDown; return true;
}
// The Levigator down: the Slip Pits done, every mere grey, the culvert recorded (calcine.ts advanceSlip).
function levigatorDown(game) {
  const save = game.save; if (!advanceSlip(save, "done")) return false;
  journalOnce(save, "calcine:levigator", `${Y.down} ${Y.done} (${game.rx},${game.ry})`, CALCINE.title);
  for (const o of game.map.objects) if (o.kind === "calcineSlipSluice") { o.state = "broken"; o.actions = []; }
  const g = game.map.calcine?.pits?.grey; if (g) g.fill(true);
  notice(game, "QUEST COMPLETE", `${P.quest} · the slip runs grey; the culvert under the Gate Quarter runs empty`, "quest"); game.message = Y.down; return true;
}
// Each frame (cheap: one pass over the foes, nothing allocated): the crane's break; on the quarry, the white slip under the Wayfarer
// (a step of the Wayfarer's own onto a mere: the Slip Drag stops at the brink, monster-pack.ts slipDrag; a mere is a death, as deep water is); in the Saggars, a patrol's notice and the hearth.
export function calcineTick(game, dt, now = 0) {
  if (!(dt > 0) || game.area !== "overworld" || !game.save.calcine?.begun) return;
  likenessMend(game); // the Likeness re-formed after its break (sinter-heart-run.ts)
  if (game.map?.mitre) return crownTick(game, dt); // the White Mitre: its generals keep their own frames (mitre-generals.ts); the Crown's phases and Hookwings (crown-finale-run.ts)
  if (game.map?.sinter) return sinterTick(game, dt); // Sinter's watch and bells (sinter-run.ts)
  if (game.map?.signalPylons) return pylonsTick(game);
  if (game.map?.secondsVault) return secondsTick(game);
  if (game.map?.tollhouse) return;
  if (game.map?.slipPits) { const p = game.player; if (p.hp > 0 && !(now < (game.jumpUntil || 0)) && game.hazardFoot(game.map, W, p.x, p.y) === "slipMere") { p.hp = 0; game.message = Y.death; } return; }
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
// A blow of the Wayfarer's that lands (game.ts landHit): the Likeness, worn and whole, breaks on it (sinter-heart-run.ts). Cheap: a
// field read when the chain has no Likeness.
export function calcineBlow(game) { if (game.save?.calcine?.likeness === true) likenessBlow(game); }
