// The Calcine's outer quests at run time (calcine.ts holds the data, the places and the Saggars' layout). game.ts calls only these,
// each one line: calcinePlace (loadArea's end), calcineAct (interact, an object marked `calcine`), calcineFoeDown (defeatEnemy),
// calcineQueenFell (defeatEnemy, the Machine Queen's fall), calcineTick (each frame) and calcineCrossing (transitionSection). The
// game's own helpers are handed over once (installCalcineKit), so this module never imports game.ts.
//
// Quest actors are laid over the section as loaded, the hatchling's rescue's way (quest-run.ts placeHatchRescue): on each visit the
// Tithe-Wagon and its outriders (until the wagon is down) and the Saggars' patrols come back as the session snapshot kept them (an
// exact resume keeps their health, place and loop), or fresh when none was kept. The quest's state lives in save.calcine only.
import { createCombatant } from "./combat.js?v=r1234-47cead222cd4";
import { resetPackRuntime } from "./monster-pack.js?v=r1234-47cead222cd4";
import { journalOnce } from "./interactions.js?v=r1234-47cead222cd4";
import { setCompassChoice } from "./types.js?v=r1234-47cead222cd4";
import { hashSeed } from "./random.js?v=r1234-47cead222cd4";
import { CALCINE, CALCINE_IDS, CALCINE_FOLLOW, ensureCalcine, beginCalcine, advanceTithe, titheOf, slipOf, offerSlipPits, advanceSlip, mouldOf, offerPatternStore, advanceMould, pylonsOf, offerSignalPylons, advancePylons, openOuter, calcineFollowQuest, isSection, saggarsTurn, saggarsOutward, isCalcineFoe } from "./calcine.js?v=r1234-47cead222cd4";
import { SLIP_PITS, SLIP_IDS, inSlipPits } from "./calcine-slip.js?v=r1234-47cead222cd4";
import { PATTERN_STORE, STORE_IDS, inPatternStore } from "./calcine-store.js?v=r1234-47cead222cd4";
import { SIGNAL_PYLONS, PYLON_IDS, PYLON_LENS_IDS, inSignalPylons, onCrown } from "./calcine-pylons.js?v=r1234-47cead222cd4";
import { wallSides, homeworldCentre } from "./machine-homeworld.js?v=r1234-47cead222cd4";
import { grantSkin, wearSkin } from "./cosmetics.js?v=r1234-47cead222cd4";

let K = null; // { ensureAI }
export function installCalcineKit(kit) { K = kit; }
const W = 32, N = CALCINE.names, X = CALCINE.text;
const ensure = (e) => { K?.ensureAI?.(e); return e; };
const notice = (game, title, detail, kind = "discovery") => (game.questNotices ||= []).push({ title, detail, kind });
const follow = (save, name = N.quest, id = "calcine") => setCompassChoice(save, { follow: { kind: "quest", id, name } });
const P = SLIP_PITS.names, Y = SLIP_PITS.text, Q = PATTERN_STORE.names, Z = PATTERN_STORE.text, V = SIGNAL_PYLONS.names, U = SIGNAL_PYLONS.text;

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
  if (game.map.slipPits && isSection(c.pits, game.rx, game.ry)) return placePits(game);
  if (game.map.patternStore && isSection(c.store, game.rx, game.ry)) return placeStore(game);
  if (game.map.signalPylons && isSection(c.pylons, game.rx, game.ry)) return placePylons(game);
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
  M.objects.push({ id: PYLON_IDS.line, kind: "calcineLine", calcine: true, name: V.line, x: P.lens.x, y: P.lens.y, cacheElev: P.top, lift: +(P.top * SIGNAL_PYLONS.lift).toFixed(3), toward: towardCity(game), state: "still", actions: ["look"], actionLabels: { look: "Look along the line" } }); }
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

// The folk at the Saggars, once the Tithe Road is done (Tim, 2026-12-11: the outer quests in any order, several open at once). In turn:
// the Likeness fired when the warden's mould reaches Dorcas; Dorcas's word after a finished quest (once each); the next outer quest
// not yet taken (CALCINE.outer's order, one a talk, by whichever of them is asked); a word for an open one (the followed one, else
// the first open); else their own lines in turn.
const OFFER = {
  slip: { offer: offerSlipPits, place: (c) => c.pits, name: P.quest, text: Y, journal: "calcine:slip" },
  mould: { offer: offerPatternStore, place: (c) => c.store, name: Q.quest, text: Z, journal: "calcine:mould" },
  pylons: { offer: offerSignalPylons, place: (c) => c.pylons, name: V.quest, text: U, journal: "calcine:pylons" },
};
function offerOuter(game, q, k) {
  const save = game.save, c = save.calcine, O = OFFER[q], atlas = save.atlas || {};
  const towns = (x, y) => { const st = game.sectionTerrainSteps?.(x, y); return !!st?.landscape?.hamlet; };
  if (!O.offer(save, k, { seen: (x, y) => !!atlas[`${x},${y}`], avoid: towns })) return null;
  const line = k === "dorcas" ? O.text.offerDorcas : O.text.offerWick, p = O.place(c); journalOnce(save, O.journal, `${line} ${O.text.begun} (${p.rx},${p.ry})`, CALCINE.title);
  follow(save, O.name, CALCINE_FOLLOW(q)); notice(game, O.name.toUpperCase(), O.text.begun, "quest"); return line;
}
const openLine = (save, q, k) => q === "mould" && save.calcine.quests.mould.step === "home" ? (k === "dorcas" ? null : Z.wickHome) : OFFER[q].text[k === "dorcas" ? "dorcasOpen" : "wickOpen"];
function folkTalk(game, o) {
  const save = game.save, c = ensureCalcine(save), Qs = c.quests, s = Qs.slip, m = Qs.mould, py = Qs.pylons, k = o.who === "dorcas" ? "dorcas" : "wick";
  if (k === "dorcas" && m.status === "open" && m.step === "home") return fireLikeness(game);
  if (k === "dorcas" && s.status === "done" && !s.told) { s.told = true; return Y.dorcasAfter; }
  if (k === "dorcas" && py.status === "done" && !py.told) { py.told = true; return U.dorcasAfter; }
  if (k === "wick" && m.status === "open" && m.step === "home") { const line = openLine(save, "mould", k); if (line) return line; } // the mould in hand: to Dorcas first
  if (Qs.tithe.status === "done") for (const q of CALCINE.outer) if (Qs[q].status === "none") { const line = offerOuter(game, q, k); if (line) return line; }
  const open = openOuter(save); if (open.length) { const f = calcineFollowQuest(save.guidance?.follow?.id), q = open.includes(f) ? f : open[0], line = openLine(save, q, k); if (line) return line; }
  const lines = k === "wick" ? [...X.wick, ...(s.status === "done" ? [Y.wickAfter] : []), ...(m.status === "done" ? [Z.wickAfter] : []), ...(py.status === "done" ? [U.wickAfter] : [])] : X[k], n = c.talk[k] % lines.length; c.talk[k]++; return lines[n];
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
  if (o.kind === "calcineLine") return say(U.record, false);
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
export function calcineCrossing(game, from) {
  if (game.area !== "overworld" || !game.map?.saggars) return false;
  Object.assign(game.player, { x: from.x, y: from.y, sailVx: 0, sailVy: 0 }); game.message = X.vaults; game.sync?.(); return true;
}

// ---------------------------------------------------------------- foes and the frame
export function calcineFoeDown(game, e) {
  if (e?.id === SLIP_IDS.levigator && game.area === "overworld") return levigatorDown(game);
  if (e?.id === STORE_IDS.keeper && game.area === "overworld") return keeperDown(game);
  if (e?.id === PYLON_IDS.linesman && game.area === "overworld") return linesmanDown(game);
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
  if (game.map?.signalPylons) return pylonsTick(game);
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
