// Sinter at run time (sinter.ts holds the data and the ground; sinter-watch.ts what a patrol sees and the alarm). calcine-run.ts calls
// these from its own hooks (calcinePlace, calcineAct, calcineCrossing, calcineTick), so game.ts gains nothing new but the step.
//
// The ways in: the Kiln Pass (the gate) and the culvert each stand at the foot of the Seam Wall in the section their crossing pinned
// (calcine.ts ensureCalcine: `sinter.entries`), on its open side; the roofs go down the line from the tall pylon's crown. Each lands
// in its Gate Quarter section by the walled side it comes in by (the spot found once, then pinned), where the way out stands. Inside,
// the districts' sections are walked edge to edge; the Great Kiln, the Saggars' vaults and the Seam Wall's inner face are not.
//
// A district section's patrols (its loops: map.sinter.patrols) and, at the gate, the checkpoint's posts are laid as the session
// snapshot kept them (an exact resume keeps their place, loop, notice), or fresh. The alarm lives in the save (`sinter.alarm`, by
// play-seconds), so it resumes exactly and ebbs while the Wayfarer is away; the live reinforcements are kept with the section.
import { createCombatant } from "./combat.js?v=r1241-521161df49e0";
import { resetPackRuntime } from "./monster-pack.js?v=r1241-521161df49e0";
import { journalOnce } from "./interactions.js?v=r1241-521161df49e0";
import { setCompassChoice } from "./types.js?v=r1241-521161df49e0";
import { hashSeed } from "./random.js?v=r1241-521161df49e0";
import { elevationAt } from "./landscape.js?v=r1241-521161df49e0";
import { THRALL } from "./machine-thralls.js?v=r1241-521161df49e0";
import { CALCINE, ensureCalcine, sinterOpen, likenessAwareness, likenessActive, slipFouled, pylonsSpot, isSection } from "./calcine.js?v=r1241-521161df49e0";
import { SINTER, OPPOSITE, sinterDistrict, walkableDistrict, underwaySection, kilnWalkable, isMitreSection } from "./sinter.js?v=r1241-521161df49e0";
import { SINTER_HEART } from "./sinter-heart.js?v=r1241-521161df49e0";
import { installHeartKit, placeHeart, placeKiln, heartAct, heartTick, heartWatch } from "./sinter-heart-run.js?v=r1241-521161df49e0";
import { scaleWatch, alarmLevel, raiseAlarm, holdAlarm, reinforcementCap } from "./sinter-watch.js?v=r1241-521161df49e0";
import { sinterFreed } from "./crown-finale.js?v=r1241-521161df49e0"; // phase 4b: Sinter after the Crown
import { crownCity } from "./crown-finale-run.js?v=r1241-521161df49e0";

let K = null; // { ensureAI, los(map, a, b) }
export function installSinterKit(kit) { K = kit; installHeartKit({ layFoe, stands, ground, roof, spotFrom, notice }); }
const W = 32, T = SINTER.text, N = SINTER.names, A = SINTER.alarm;
const notice = (game, title, detail, kind = "discovery") => (game.questNotices ||= []).push({ title, detail, kind });
const follow = (save) => setCompassChoice(save, { follow: { kind: "quest", id: "calcine:sinter", name: N.city } });
const stands = (game, x, y) => Number.isFinite(x) && Number.isFinite(y) && game.openFoot(game.map, W, x, y) && !game.hazardFoot(game.map, W, x, y);
const tile = (game, x, y) => game.map?.tiles?.[y * W + x] || null;
const savedArea = (game) => game.save.session?.areas?.[game.areaStateId()] || null;
function layFoe(game, id, make) {
  if (game.enemies.some((q) => q.id === id)) return null;
  const kept = (savedArea(game)?.enemies || []).find((q) => q?.id === id);
  if (kept) { if (kept.dead) return null; const r = { ...kept, ai: { ...(kept.ai || {}) } }; K?.ensureAI?.(r); resetPackRuntime(r); game.enemies.push(r); return r; }
  const e = make(); if (!e) return null; e.id = id; e.calcineScaled = true; K?.ensureAI?.(e); game.enemies.push(e); return e;
}
const sideStep = (side) => side === "north" ? [0, 1] : side === "south" ? [0, -1] : side === "west" ? [1, 0] : [-1, 0]; // inward from that side
const sideAt = (side, d, k) => side === "north" ? { x: k, y: d } : side === "south" ? { x: k, y: 31 - d } : side === "west" ? { x: d, y: k } : { x: 31 - d, y: k };
// The first spot in from `side` (depth `from`..`to`) that `ok` takes, scored by `score(k)` along the side (lowest first).
function spotFrom(side, from, to, ok, score) {
  for (let d = from; d <= to; d++) { let best = null, bs = Infinity; for (let k = 2; k <= 29; k++) { const p = sideAt(side, d, k); if (!ok(p.x, p.y)) continue; const s = score(k); if (s < bs) { bs = s; best = p; } } if (best) return best; }
  return null;
}
const ground = (game) => (x, y) => stands(game, x, y) && (tile(game, x, y)?.elev || 0) === 0;
const roof = (game) => (x, y) => stands(game, x, y) && (tile(game, x, y)?.elev || 0) >= 1 && tile(game, x, y)?.kind !== "silverRung";
// Where a way lands inside (pinned the first time).
function landing(game, way, side) {
  if (way === "roofs") return spotFrom(side, 2, 14, roof(game), (k) => Math.abs(k - 16)) || spotFrom(side, 2, 14, ground(game), (k) => Math.abs(k - 16));
  return spotFrom(side, 2, 14, ground(game), way === "culvert" ? (k) => Math.min(Math.abs(k - 8), Math.abs(k - 23)) : (k) => Math.abs(k - 16));
}
// Where a way stands outside, at the Seam Wall's foot (pinned the first time): the gate at the lane's end, the culvert off it.
function outside(game, way, side) {
  const lane = game.map?.exits?.[side], L = Number.isInteger(lane) ? lane : 16;
  return way === "gate" ? spotFrom(side, 3, 9, ground(game), (k) => Math.abs(k - L)) : spotFrom(side, 3, 9, (x, y) => ground(game)(x, y) && Math.abs((side === "north" || side === "south" ? x : y) - L) > 2, (k) => Math.abs(k - 16));
}
const wayHere = (c, rx, ry, which) => Object.keys(SINTER.ways).filter((w) => c.sinter?.entries?.[w] && isSection(c.sinter.entries[w][which], rx, ry));

// ---------------------------------------------------------------- laying (calcinePlace)
// Outside: a way's door at the wall's foot (the gate, the culvert). Null when this section holds none.
export function sinterOuter(game) {
  const save = game.save, c = save.calcine; if (!sinterOpen(c)) return null; const M = game.map; let laid = null;
  for (const w of wayHere(c, game.rx, game.ry, "outer")) {
    if (w === "roofs") continue; const e = c.sinter.entries[w], side = OPPOSITE[e.side];
    if (!e.out || !stands(game, e.out.x, e.out.y)) e.out = outside(game, w, side); if (!e.out) continue;
    const id = `sinter:way:${w}`; if (!M.objects.some((o) => o.id === id)) M.objects.push({ id, kind: "sinterWay", calcine: true, way: w, side, name: N[w], x: e.out.x, y: e.out.y, state: "open", actions: ["enter"], actionLabels: { enter: w === "gate" ? "Show the pass at the gate" : "Go in along the culvert" } });
    laid = e.out;
  }
  return laid;
}
// A district section: only its own patrols, posts, ways out, door and figures; every other creature and thing laid after generation
// goes (a world beast passing through is let be).
export function placeSinter(game) {
  const save = game.save, c = ensureCalcine(save), M = game.map, S = M.sinter; if (S.district === "kiln") return placeKiln(game); // phase 3b: the Great Kiln
  const D = SINTER.districts[S.district]; if (!D) return null;
  const freed = sinterFreed(save); // phase 4b: after the Crown the watch is gone: no patrols, posts, kestrels or bells (crown-finale.ts)
  game.enemies = game.enemies.filter((e) => (!freed && String(e.id || "").startsWith("sinter:")) || e.worldBeast);
  M.objects = M.objects.filter((o) => o.calcine || (freed && o.beastHotelDoor));
  if (freed) crownCity(game);
  const shrink = likenessAwareness(save), masked = likenessActive(save);
  if (!freed) S.patrols.forEach((loop, i) => layFoe(game, `sinter:patrol:${i}`, () => { const e = createCombatant(SINTER.patrol, loop[0].x, loop[0].y, false, []); game.scaleToRegion(e); return e; }));
  // the ways out, and at the gate its checkpoint
  for (const w of wayHere(c, game.rx, game.ry, "inner")) {
    const e = c.sinter.entries[w]; if (!e.at || !stands(game, e.at.x, e.at.y)) e.at = landing(game, w, e.side); if (!e.at) continue;
    const id = `sinter:out:${w}`; if (!M.objects.some((o) => o.id === id)) M.objects.push({ id, kind: "sinterWay", calcine: true, way: w, inside: true, side: e.side, name: N.out, x: e.at.x, y: e.at.y, state: "open", actions: ["leave"], actionLabels: { leave: w === "roofs" ? "Climb the line back up" : "Go back out" } });
    if (w !== "gate" || freed) continue;
    const [ix, iy] = sideStep(e.side), C = SINTER.checkpoint;
    for (let i = 0; i < C.posts; i++) layFoe(game, `sinter:post:${i}`, () => {
      const sign = i ? 1 : -1, lx = iy ? sign : 0, ly = ix ? sign : 0, ox = Math.round(e.at.x + ix * C.inset + lx * C.apart), oy = Math.round(e.at.y + iy * C.inset + ly * C.apart);
      let p = null; for (let r = 0; r <= 3 && !p; r++) for (let dy = -r; dy <= r && !p; dy++) for (let dx = -r; dx <= r && !p; dx++) if (ground(game)(ox + dx, oy + dy)) p = { x: ox + dx, y: oy + dy };
      if (!p) return null; const q = createCombatant(SINTER.patrol, p.x, p.y, false, []); game.scaleToRegion(q); q.advLoop = [{ x: p.x, y: p.y }]; q.advLeg = 0; q.advHeading = { x: -lx, y: -ly }; q.facingX = -lx || 1; return q; // facing across the way in
    });
  }
  for (const e of game.enemies) {
    const id = String(e.id || ""), m = /^sinter:patrol:(\d+)$/.exec(id), post = id.startsWith("sinter:post:");
    if (m) { const loop = S.patrols[+m[1]]; if (loop && !Array.isArray(e.advLoop)) { e.advLoop = loop.map((q) => ({ x: q.x, y: q.y })); e.advLeg = 0; } }
    if (m || post) { e.sinterPatrol = true; e.sinterPost = post; e.sinterPhase = (hashSeed(id) % 5) * 40; e.sinterWatch = scaleWatch(e.sinterWatch && typeof e.sinterWatch === "object" ? e.sinterWatch : {}, post ? SINTER.checkpoint.watch : D.watch, shrink, post && masked); }
  }
  // the live reinforcements, as the snapshot kept them
  if (!freed) for (const q of savedArea(game)?.enemies || []) if (String(q?.id || "").startsWith("sinter:rf:") && !q.dead) { const r = layFoe(game, q.id, () => null); if (r) r.sinterRf = true; }
  // the Unfinished's underway door (with the allies)
  if (c.allies && isSection(underwaySection(save.seed, c.bearing, S.district, c.saggars), game.rx, game.ry) && !M.objects.some((o) => o.id === "sinter:underway")) {
    let p = null, bd = Infinity; for (let y = 3; y <= 28; y++) for (let x = 3; x <= 28; x++) { if (!ground(game)(x, y) || M.objects.some((o) => o.x === x && o.y === y)) continue; const d = Math.hypot(x - 16, y - 12); if (d < bd) { bd = d; p = { x, y }; } }
    if (p) M.objects.push({ id: "sinter:underway", kind: "sinterUnderway", calcine: true, name: N.underway, x: p.x, y: p.y, state: "open", actions: ["go"], actionLabels: { go: "Take the underway" } });
  }
  placeHeart(game); // phase 3b: the kestrels, the Gallery, the child, the Assay, the Kiln Door (sinter-heart-run.ts)
  for (const e of game.enemies) { const b = heartWatch(e); if (b) e.sinterWatch = scaleWatch(e.sinterWatch, b, shrink, false); }
  // the Blank Row: faceless figures; one has moved since you last looked
  if (S.figures?.length) { const moved = hashSeed(`${save.seed}:sinter:figure:${game.rx},${game.ry}:${Math.floor((Number(save.playSeconds) || 0) / SINTER.figures.slot)}`) % S.figures.length;
    S.figures.forEach((f, i) => { const id = `sinter:figure:${i}`; if (!M.objects.some((o) => o.id === id)) M.objects.push({ id, kind: "sinterFigure", calcine: true, name: N.figure, x: f.x, y: f.y, state: i === moved ? "turned" : "still", actions: ["look"], actionLabels: { look: "Look" } }); }); }
  return S;
}

// ---------------------------------------------------------------- the ways
// In by a way: to its Gate Quarter section, at its landing. The first time, the Journal and the compass take up the city.
export function enterSinter(game, way) {
  const save = game.save, c = ensureCalcine(save), s = c.sinter, e = s?.entries?.[way]; if (!c.ways?.[way] || !e) return { ok: false, message: (game.message = "Nothing opens.") };
  game.snapshotArea(); game.rx = e.inner.rx; game.ry = e.inner.ry; game.loadArea("overworld", false);
  if (!e.at || !stands(game, e.at.x, e.at.y)) e.at = landing(game, way, e.side);
  const p = e.at || { x: 16, y: 16 }; Object.assign(game.player, { x: p.x, y: p.y, sailVx: 0, sailVy: 0 }); Object.assign(game, { projectiles: [], effects: [], traversal: null });
  const line = way === "gate" ? (likenessActive(save) ? T.gateInMasked : T.gateIn) : way === "culvert" ? T.culvertIn : T.roofsIn, first = !s.entered;
  if (first) { s.entered = true; s.by = way; journalOnce(save, "calcine:sinter", `${T.record} by ${N[way].replace(/^The /, "the ")}. ${T.first}`, CALCINE.title); follow(save); notice(game, N.city.toUpperCase(), T.first, "quest"); }
  game.message = first ? `${line} ${T.first}` : line; game.sync?.(); return { ok: true, message: game.message };
}
// And out the same way.
export function leaveSinter(game, way) {
  const save = game.save, c = ensureCalcine(save), e = c.sinter?.entries?.[way]; if (!e) return { ok: false, message: (game.message = "Nothing opens.") };
  game.snapshotArea(); game.rx = e.outer.rx; game.ry = e.outer.ry; game.loadArea("overworld", false);
  const p = way === "roofs" ? pylonsSpot(save, "arrive:2") : (e.out || outside(game, way, OPPOSITE[e.side])); if (way !== "roofs" && p) e.out = p;
  Object.assign(game.player, { x: p?.x ?? 16, y: p?.y ?? 16, sailVx: 0, sailVy: 0 }); Object.assign(game, { projectiles: [], effects: [], traversal: null });
  game.message = way === "roofs" ? T.roofsOut : T.out; game.sync?.(); return { ok: true, message: game.message };
}
// The underway: on to the next district (SINTER.walkable's order) that has a door.
function underway(game) {
  const save = game.save, c = save.calcine, here = game.map?.sinter?.district, i = SINTER.walkable.indexOf(here);
  for (let k = 1; k < SINTER.walkable.length; k++) { const d = SINTER.walkable[(i + k) % SINTER.walkable.length], to = underwaySection(save.seed, c.bearing, d, c.saggars); if (!to) continue;
    game.snapshotArea(); game.rx = to.rx; game.ry = to.ry; game.loadArea("overworld", false);
    const o = game.map.objects.find((q) => q.id === "sinter:underway"), p = o ? { x: o.x, y: o.y + 1 } : { x: 16, y: 16 }; const at = stands(game, p.x, p.y) ? p : o ? { x: o.x, y: o.y } : p;
    Object.assign(game.player, { x: at.x, y: at.y, sailVx: 0, sailVy: 0 }); Object.assign(game, { projectiles: [], effects: [], traversal: null });
    game.message = `${T.underwayGo} ${SINTER.districts[d].name}.`; game.sync?.(); return { ok: true, message: game.message }; }
  return { ok: false, message: (game.message = T.underway) };
}
// An object of Sinter's (calcineAct): a way, the underway door, a figure.
export function sinterAct(game, o, action = null) {
  const say = (m, ok = true) => ({ ok, message: (game.message = m) });
  if (o.kind === "sinterWay") return o.inside ? leaveSinter(game, o.way) : action === "look" ? say(o.way === "gate" ? T.gateOut : T.culvertOut, false) : enterSinter(game, o.way);
  if (o.kind === "sinterUnderway") return action === "look" ? say(T.underway, false) : underway(game);
  if (o.kind === "sinterFigure") return say(o.state === "turned" ? T.figureMoved : T.figure, false);
  return heartAct(game, o, action); // phase 3b (sinter-heart-run.ts)
}
// transitionSection from a district section: on into another walkable district; never the Great Kiln, the Saggars or out over the
// Seam Wall (true: refused).
export function sinterCrossing(game, from, dx, dy) {
  if (game.area !== "overworld" || !game.map?.sinter || !(dx || dy)) return false; const c = game.save.calcine, seed = game.save.seed, tx = game.rx + dx, ty = game.ry + dy, inKiln = game.map.sinter.district === "kiln";
  const d = sinterDistrict(seed, c?.bearing, tx, ty, c?.saggars);
  if (sinterOpen(c) && (inKiln ? c.sinter?.seal && kilnWalkable(seed, c.bearing, tx, ty, c.saggars) : walkableDistrict(d))) return false; // the Great Kiln's sections join only each other (phase 3b)
  Object.assign(game.player, { x: from.x, y: from.y, sailVx: 0, sailVy: 0 }); game.message = isMitreSection(seed, tx, ty) ? SINTER_HEART.text.sealedMitre : d === "kiln" ? T.sealedKiln : d === "saggars" ? T.sealedVaults : T.sealedRim; game.sync?.(); return true;
}

// ---------------------------------------------------------------- the watch and the alarm (each frame; checks every A.check s)
const pylonsDone = (save) => save.calcine?.quests?.pylons?.status === "done";
// Whether a roused watcher still sees the Wayfarer: within the alarm's sight, on its own level or below it, a clear line.
function stillSees(game, e, p, pl) { const d = Math.hypot(p.x - e.x, p.y - e.y); if (d > A.sight || pl > (elevationAt(game.map, W, e.x, e.y) || 0) + 1e-6) return false; return K?.los ? !!K.los(game.map, e, p) : true; }
export function sinterTick(game, dt) {
  const M = game.map?.sinter, save = game.save, c = save.calcine, s = c?.sinter; if (!M || !s || !(dt > 0)) return;
  game._sinterT = (game._sinterT || 0) + dt; if (game._sinterT < A.check) return; game._sinterT = 0;
  const D = SINTER.districts[M.district], now = Number(save.playSeconds) || 0, shrink = likenessAwareness(save), masked = likenessActive(save), p = game.player, pl = elevationAt(game.map, W, p.x, p.y) || 0;
  heartTick(game, now, game.lastUpdateNow || 0); // phase 3b: the watchers' heads, the Assayer's weights, the heat lanes, the bridge (sinter-heart-run.ts)
  if (sinterFreed(save)) return; // phase 4b: after the Crown no bell rings in Sinter
  let roused = false, seen = false, rf = 0, alert = 0;
  for (const e of game.enemies) {
    if (e.dead || !(e.hp > 0)) continue;
    if (e.sinterWatch) { const base = heartWatch(e) || (e.sinterPost ? SINTER.checkpoint.watch : D?.watch); if (base) scaleWatch(e.sinterWatch, base, shrink, e.sinterPost && masked); if (e.aggro && !e.sinterAlert) { e.sinterAlert = true; roused = true; } if (e.sinterAlert) alert++; }
    if (e.sinterRf) rf++;
    if (!seen && e.aggro && (e.sinterWatch || e.sinterRf) && p.hp > 0 && stillSees(game, e, p, pl)) seen = true;
  }
  const districts = pylonsDone(save) ? [M.district] : s.seal ? [...SINTER.walkable, "kiln"] : SINTER.walkable, rec = (d) => (s.alarm[d] ||= { level: 0, at: 0 });
  if (roused) {
    for (const d of districts) raiseAlarm(rec(d), now, A.ebb, A.max);
    for (const e of game.enemies) if (e.sinterWatch && !e.dead) { e.aggro = true; e.sinterAlert = true; } // the patrol calls its kin
    const first = !s.spotted; s.spotted = true; game.message = districts.length > 1 ? T.spottedCity : T.spotted;
    if (first) journalOnce(save, "calcine:sinter-bells", `${T.spotted} Being seen only rings the bells; break the line and keep out of sight, and they stop.`, CALCINE.title);
  } else if (seen) for (const d of districts) holdAlarm(rec(d), now, A.ebb);
  const level = alarmLevel(s.alarm[M.district], now, A.ebb);
  if (!level) {
    for (const d of Object.keys(s.alarm)) if (!alarmLevel(s.alarm[d], now, A.ebb)) delete s.alarm[d];
    if (alert || rf) { for (const e of game.enemies) if (e.sinterWatch && e.sinterAlert) { e.aggro = false; e.sinterAlert = false; const ai = K?.ensureAI?.(e) || e.ai; if (ai) ai.mode = "return"; }
      game.enemies = game.enemies.filter((e) => !e.sinterRf); game.message = T.calm; } // the bells stop: the reinforcements sink back into the ground
    return;
  }
  // reinforcements, out of the ground near the Wayfarer, while the bells ring
  const cap = reinforcementCap(level, A, slipFouled(save), THRALL.spawner.cap);
  if (rf >= cap || now < (game._sinterNext || 0)) return; game._sinterNext = now + A.every;
  const n = s.rf, H = (k) => hashSeed(`${save.seed}:sinter:rf:${n}:${k}`); let at = null;
  for (let k = 0; k < 18 && !at; k++) { const a = (H(`a${k}`) % 628) / 100, r = A.dist[0] + (H(`r${k}`) % 100) / 100 * (A.dist[1] - A.dist[0]), x = Math.round(p.x + Math.cos(a) * r), y = Math.round(p.y + Math.sin(a) * r); if (x >= 3 && y >= 3 && x <= 28 && y <= 28 && ground(game)(x, y)) at = { x, y }; }
  if (!at) return;
  const id = `sinter:rf:${n}`, e = game.createEnemyFromSpawn({ id, kind: A.kinds[H("kind") % A.kinds.length], x: at.x, y: at.y }, "overworld"); if (!e) return;
  game.scaleToRegion(e); Object.assign(e, { id, sinterRf: true, aggro: true, noRewards: true, calcineScaled: true }); K?.ensureAI?.(e); game.enemies.push(e); s.rf = n + 1;
}
