// Sinter's heart at run time (sinter-heart.ts holds the data; sinter.ts the halls, the Great Kiln and the bridge). sinter-run.ts calls
// these from its own hooks (placeSinter, sinterAct, sinterTick), and hands over its small helpers (installHeartKit), so this module
// adds no hook of its own to game.ts but the Likeness's blow (calcine-run.ts calcineBlow).
//
// The story goals inside come one at a time (docs/machine-homeworld-story.md Act II): Amos's blank mask in the Gallery (the Kept
// Streets' pinned section; a Saggar child under a stall in one Glaze Market section tells its way); then the Assayer in the Assay's
// pinned section, between two scale-pans (its weights live in the save, `sinter.weights`, so a resume keeps them; the Assayer's health
// and place keep with the section, as every foe's do); the Mitre Seal on its ledger once it is down; the Kiln Door (one inner section's
// wall toward the Great Kiln) opens to the Seal; and in the Kiln, past the heat lanes and the standing sentinels, the bridge's top at
// the Mitre's foot is the last goal of this phase. Porcelain kestrels stand on the roofs of every district and see only the roofs.
import { createCombatant } from "./combat.js?v=r1258-6a6a427c3b6a";
import { journalOnce } from "./interactions.js?v=r1258-6a6a427c3b6a";
import { setCompassChoice } from "./types.js?v=r1258-6a6a427c3b6a";
import { hashSeed } from "./random.js?v=r1258-6a6a427c3b6a";
import { elevationAt } from "./landscape.js?v=r1258-6a6a427c3b6a";
import { CALCINE, ensureCalcine, likenessWorn, likenessCracked, isSection } from "./calcine.js?v=r1258-6a6a427c3b6a";
import { SINTER, OPPOSITE, kilnDoor, childSection } from "./sinter.js?v=r1258-6a6a427c3b6a";
import { SINTER_HEART, HEART_IDS, heatPhase, heatFlare, sweepHeading } from "./sinter-heart.js?v=r1258-6a6a427c3b6a";
import { enterMitre, footActions } from "./mitre-run.js?v=r1258-6a6a427c3b6a"; // phase 4a: in at the Mitre's foot
import { sinterFreed } from "./crown-finale.js?v=r1258-6a6a427c3b6a"; // phase 4b: Sinter after the Crown
import { wayglassObject } from "./crown-finale-run.js?v=r1258-6a6a427c3b6a";

let H = null; // sinter-run.js?v=r1258-6a6a427c3b6a's helpers: { layFoe, stands, ground, roof, spotFrom, notice }
export function installHeartKit(kit) { H = kit; }
const W = 32, T = SINTER_HEART.text, N = SINTER_HEART.names, AS = SINTER_HEART.assayer;
const follow = (save) => setCompassChoice(save, { follow: { kind: "quest", id: "calcine:sinter", name: SINTER.names.city } });
const put = (M, o) => { if (!M.objects.some((q) => q.id === o.id)) M.objects.push({ calcine: true, state: "still", ...o }); };
// The open ground nearest (x, y), within `r` (a ring at a time); null when none.
function nearGround(game, x, y, r = 6) { for (let k = 0; k <= r; k++) for (let dy = -k; dy <= k; dy++) for (let dx = -k; dx <= k; dx++) { if (Math.max(Math.abs(dx), Math.abs(dy)) !== k) continue; const px = Math.round(x + dx), py = Math.round(y + dy); if (H.ground(game)(px, py)) return { x: px, y: py }; } return null; }
// The Assay's points in this section: the hall's (a fresh hall) or the nearest street to them.
function assayPoints(game) { const hall = game.map.sinter?.hall === "assay", at = (p) => hall ? { x: p.x, y: p.y } : nearGround(game, p.x, p.y, 8) || { x: p.x, y: p.y };
  return { pans: AS.pans.map(at), assayer: at(AS.at), seal: at(AS.seal) }; }

// ---------------------------------------------------------------- laying (placeSinter, after its own patrols)
export function placeHeart(game) {
  const save = game.save, c = save.calcine, s = c.sinter, M = game.map, S = M.sinter, here = (p) => isSection(p, game.rx, game.ry), freed = sinterFreed(save);
  // the kestrels on the roofs (none once Sinter has let go)
  const n = freed ? 0 : SINTER_HEART.kestrels.per[S.district] || 0, K = SINTER_HEART.kestrels;
  if (n) { const landing = Object.values(s.entries || {}).map((e) => e && here(e.inner) && e.at).filter(Boolean), cand = [];
    for (let y = 3; y <= 28; y++) for (let x = 3; x <= 28; x++) { if (!H.roof(game)(x, y)) continue; let k = 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (H.roof(game)(x + dx, y + dy)) k++; if (k >= 3) cand.push(y * W + x); }
    cand.sort((p, q) => (hashSeed(`${save.seed}:sinter:kestrel:${game.rx},${game.ry}:${p}`) % 997) - (hashSeed(`${save.seed}:sinter:kestrel:${game.rx},${game.ry}:${q}`) % 997));
    const spots = []; for (const i of cand) { if (spots.length >= n) break; const x = i % W, y = (i - x) / W; if (spots.some((q) => Math.hypot(q.x - x, q.y - y) < K.apart) || landing.some((q) => Math.hypot(q.x - x, q.y - y) < K.apart)) continue; spots.push({ x, y }); }
    spots.forEach((p, i) => { const e = H.layFoe(game, HEART_IDS.kestrel(i), () => { const q = createCombatant(K.kind, p.x, p.y, false, []); game.scaleToRegion(q); return q; });
      if (e) watcher(e, p, "kestrel", i); }); }
  // the Gallery of Kept Faces, and Amos's mask
  if (here(s.gallery)) { const hall = S.hall === "gallery", Hg = SINTER.halls.gallery, y = hall ? Hg.wall[2] + 1 : 8, mid = hall ? { x: 16, y } : nearGround(game, 16, 8) || { x: 16, y: 16 };
    put(M, { id: HEART_IDS.gallery, kind: "sinterGallery", name: N.gallery, x: mid.x, y: mid.y, span: hall ? [Hg.wall[0], Hg.wall[1]] : [mid.x - 3, mid.x + 3], wallY: hall ? Hg.wall[2] : mid.y - 1, masks: SINTER_HEART.gallery.masks, ...(freed ? { state: "fallen" } : {}), actions: ["look"], actionLabels: { look: "Look along the wall" } }); // phase 4b: the masks fallen
    const G = SINTER_HEART.gallery, f = G.amos[0] + (hashSeed(`${save.seed}:sinter:amos`) % 1000) / 1000 * (G.amos[1] - G.amos[0]), span = hall ? [Hg.wall[0], Hg.wall[1]] : [mid.x - 3, mid.x + 3], ax = Math.round(span[0] + f * (span[1] - span[0]));
    const a = hall ? { x: ax, y } : nearGround(game, ax, mid.y) || mid; if (a.x === mid.x && a.y === mid.y) a.x += a.x < 28 ? 1 : -1;
    put(M, { id: HEART_IDS.amos, kind: "sinterMask", name: N.amos, x: a.x, y: a.y, state: s.face ? "found" : "warm", actions: ["look"], actionLabels: { look: "Touch the blank mask" } }); }
  // the Saggar child under a stall (one Glaze Market section, by the seed), until the face is found
  if (S.district === "market" && here(childSection(save.seed, c.bearing, c.saggars))) { const p = nearGround(game, 16, 12) || { x: 16, y: 14 };
    put(M, { id: HEART_IDS.child, kind: "sinterChild", name: N.child, x: p.x, y: p.y, state: s.face ? "gone" : s.child ? "told" : "hiding", actions: s.face ? ["look"] : ["talk"], actionLabels: { talk: "Speak to the child", look: "Look" } });
    if (freed && !M.objects.some((o) => o.kind === "checkpoint")) { const q = nearGround(game, 16, 18) || { x: 16, y: 18 }; M.objects.push(wayglassObject(game, q.x === p.x && q.y === p.y ? { x: q.x + 1, y: q.y } : q)); } } // phase 4b: the Saggars' folk light a Wayglass here
  // the Assay: the pans, the weights on them, the Assayer while the face is found and it stands, the Seal once it is down
  if (here(s.assay)) placeAssay(game);
  // the Kiln Door
  const D = kilnDoor(save.seed, c.bearing, c.saggars);
  if (D && here(D.inner)) { const p = H.spotFrom(D.side, 2, 9, H.ground(game), (k) => Math.abs(k - 16));
    if (p) put(M, { id: HEART_IDS.door, kind: "sinterKilnDoor", name: N.door, x: p.x, y: p.y, side: D.side, state: s.seal ? "open" : "shut", actions: s.seal ? ["enter"] : ["look"], actionLabels: { enter: "Set the seal in the door", look: "Look" } }); }
}
// A watcher that stands and turns its head (a kestrel, a sentinel): its stand, its look, its phase.
function watcher(e, p, role, i) {
  e.advLoop = [{ x: p.x, y: p.y }]; e.advLeg = 0; e.sinterPatrol = true; e.sinterRole = role; e.sinterPhase = (hashSeed(`${e.id}`) % 5) * 40;
  e.sweepBase = (hashSeed(`${e.id}:look`) % 628) / 100; e.sweepPhase = i * 1.7; if (!e.advHeading || typeof e.advHeading !== "object") e.advHeading = { x: Math.cos(e.sweepBase), y: Math.sin(e.sweepBase) };
  e.sinterWatch = e.sinterWatch && typeof e.sinterWatch === "object" ? e.sinterWatch : {};
}
function placeAssay(game) {
  const save = game.save, s = save.calcine.sinter, M = game.map, P = assayPoints(game);
  P.pans.forEach((p, i) => put(M, { id: HEART_IDS.pan(i), kind: "sinterPan", name: N.pan, x: p.x, y: p.y, radius: AS.pan, state: "level", actions: ["look"], actionLabels: { look: "Look" } }));
  syncWeights(game, P);
  if (s.assayer === "waiting") {
    const e = H.layFoe(game, HEART_IDS.assayer, () => { const q = createCombatant("assayer", P.assayer.x, P.assayer.y, true, []); game.scaleToRegion(q); q.maxHp = q.hp = Math.max(1, Math.round(q.maxHp * AS.hp)); return q; });
    if (e) { Object.assign(e, { sinterAssayer: true, name: N.assayer, assayPans: P.pans.map((p) => ({ x: p.x, y: p.y })), assayWeights: [...s.weights] });
      if (!s.met) { s.met = true; journalOnce(save, "calcine:sinter-assayer", T.arrive, CALCINE.title); H.notice(game, N.assayer.toUpperCase(), T.arrive, "quest"); game.message = T.arrive; } }
  }
  if (s.assayer === "down" || s.seal) put(M, { id: HEART_IDS.seal, kind: "sinterSeal", name: N.seal, x: P.seal.x, y: P.seal.y, state: s.seal ? "taken" : "free", actions: s.seal ? [] : ["take"], actionLabels: { take: "Take the Mitre Seal" } });
}
// The weights on the pans as objects (one each, round the pan's middle), from the save's counts. Only when they change.
function syncWeights(game, P = null) {
  const s = game.save.calcine.sinter, key = `${s.weights[0]}:${s.weights[1]}`; if (game._weightKey === key && game.map.objects.some((o) => o.kind === "sinterPan")) return; game._weightKey = key;
  const pans = P?.pans || game.map.objects.filter((o) => o.kind === "sinterPan").sort((a, b) => a.id.localeCompare(b.id)); const off = [[-.9, -.6], [.9, -.6], [0, .8]];
  game.map.objects = game.map.objects.filter((o) => o.kind !== "sinterWeight");
  pans.forEach((p, i) => { for (let k = 0; k < (s.weights[i] || 0) && k < off.length; k++) game.map.objects.push({ id: HEART_IDS.weight(i, k), kind: "sinterWeight", calcine: true, name: N.weight, pan: i, x: p.x + off[k][0], y: p.y + off[k][1], state: "set", actions: ["tip"], actionLabels: { tip: "Tip it off the pan" } }); });
}
// A Great Kiln section: its sentinels, the way back out by the Kiln Door, and in the bridge's section the Mitre's foot.
export function placeKiln(game) {
  const save = game.save, c = ensureCalcine(save), s = c.sinter, M = game.map, S = M.sinter;
  game.enemies = game.enemies.filter((e) => String(e.id || "").startsWith("sinter:") || e.worldBeast); M.objects = M.objects.filter((o) => o.calcine);
  (S.sentinels || []).forEach((p, i) => { const e = H.layFoe(game, HEART_IDS.sentinel(i), () => { const q = createCombatant(SINTER.patrol, p.x, p.y, false, []); game.scaleToRegion(q); return q; }); if (e) watcher(e, p, "sentinel", i); });
  const D = kilnDoor(save.seed, c.bearing, c.saggars);
  if (D && isSection(D.kiln, game.rx, game.ry)) { if (!s.kiln || !H.stands(game, s.kiln.x, s.kiln.y)) s.kiln = H.spotFrom(OPPOSITE[D.side], 2, 10, H.ground(game), (k) => Math.abs(k - 16));
    if (s.kiln) put(M, { id: HEART_IDS.out, kind: "sinterKilnDoor", inside: true, name: N.out, x: s.kiln.x, y: s.kiln.y, side: OPPOSITE[D.side], state: "open", actions: ["leave"], actionLabels: { leave: "Go back out through the door" } }); }
  if (S.bridge?.foot) put(M, { id: HEART_IDS.foot, kind: "sinterFoot", name: N.foot, x: S.bridge.foot.x, y: S.bridge.foot.y, cacheElev: 2, lift: +(2 * SINTER_HEART.kiln.lift).toFixed(3), state: s.bridge ? "reached" : "far", ...footActions(c) }); // phase 4a: "enter" once the top is reached (mitre-run.ts)
  return S;
}

// ---------------------------------------------------------------- acting (sinterAct)
export function heartAct(game, o, action = null) {
  const save = game.save, c = ensureCalcine(save), s = c.sinter, say = (m, ok = false) => ({ ok, message: (game.message = m) });
  switch (o.kind) {
    case "sinterGallery": return say(T.galleryLook);
    case "sinterMask": { if (s.face) return say(T.amosAgain); s.face = true; s.assayer = "waiting"; o.state = "found";
      journalOnce(save, "calcine:sinter-face", `${T.record.face}: ${T.amosLook} ${T.face}`, CALCINE.title); follow(save); H.notice(game, T.record.face.toUpperCase(), T.face, "quest"); return say(`${T.amosLook} ${T.face}`, true); }
    case "sinterChild": if (s.face) return say(T.childGone); if (s.child) return say(T.childAfter);
      s.child = true; o.state = "told"; follow(save); journalOnce(save, "calcine:sinter-child", T.childTalk, CALCINE.title); return say(T.childTalk, true);
    case "sinterPan": return say(T.panLook);
    case "sinterWeight": { if (action === "look") return say(T.weightLook); const i = o.pan === 1 ? 1 : 0; if (!(s.weights[i] > 0)) return say(T.weightLook);
      s.weights[i]--; syncWeights(game); return say(T.weightTip, true); }
    case "sinterSeal": if (s.seal) return say(T.sealTaken); if (s.assayer !== "down") return say(T.sealHeld);
      s.seal = true; o.state = "taken"; o.actions = []; journalOnce(save, "calcine:sinter-seal", `${T.record.seal}: ${T.sealTake}`, CALCINE.title); follow(save); H.notice(game, T.record.seal.toUpperCase(), T.sealTake, "quest"); return say(T.sealTake, true);
    case "sinterKilnDoor": if (o.inside) return moveKiln(game, false); if (!s.seal || action === "look") return say(T.doorShut); return moveKiln(game, true);
    case "sinterFoot": return action === "enter" && s.bridge ? enterMitre(game) : say(T.footLook); // phase 4a: in at the foot (mitre-run.ts)
  }
  return null;
}
// Through the Kiln Door: in to its Great Kiln section's landing (found once, then pinned), or back out to the door.
function moveKiln(game, inward) {
  const save = game.save, c = save.calcine, s = c.sinter, D = kilnDoor(save.seed, c.bearing, c.saggars); if (!D) return { ok: false, message: (game.message = T.doorShut) };
  game.snapshotArea(); const to = inward ? D.kiln : D.inner; game.rx = to.rx; game.ry = to.ry; game.loadArea("overworld", false);
  let p = null;
  if (inward) { if (!s.kiln || !H.stands(game, s.kiln.x, s.kiln.y)) s.kiln = H.spotFrom(OPPOSITE[D.side], 2, 10, H.ground(game), (k) => Math.abs(k - 16)); p = s.kiln; }
  else { const o = game.map.objects.find((q) => q.id === HEART_IDS.door); p = o ? nearGround(game, o.x + (D.side === "west" ? 1 : D.side === "east" ? -1 : 0), o.y + (D.side === "north" ? 1 : D.side === "south" ? -1 : 0), 3) : null; }
  p ||= { x: 16, y: 16 }; Object.assign(game.player, { x: p.x, y: p.y, sailVx: 0, sailVy: 0 }); Object.assign(game, { projectiles: [], effects: [], traversal: null });
  game.message = inward ? `${T.doorOpen} ${T.kilnIn}` : T.kilnOut; game.sync?.(); return { ok: true, message: game.message };
}

// ---------------------------------------------------------------- foes
export function heartFoeDown(game, e) {
  if (e?.id !== HEART_IDS.assayer || !game.map?.sinter) return false; const save = game.save, s = save.calcine.sinter; if (s.assayer !== "waiting") return false;
  s.assayer = "down"; s.weights = [0, 0]; syncWeights(game); const P = assayPoints(game);
  put(game.map, { id: HEART_IDS.seal, kind: "sinterSeal", name: N.seal, x: P.seal.x, y: P.seal.y, state: "free", actions: ["take"], actionLabels: { take: "Take the Mitre Seal" } });
  journalOnce(save, "calcine:sinter-assayer-down", T.down, CALCINE.title); H.notice(game, N.assayer.toUpperCase(), T.down, "quest"); game.message = T.down; return true;
}

// ---------------------------------------------------------------- each check (sinterTick, every SINTER.alarm.check seconds)
// The standing watchers' heads turn; the Assayer's weights; the heat lanes; the bridge's top. Bounded: one pass over the foes, the
// lanes (three), nothing allocated but on a change.
export function heartTick(game, now, nowMs = 0) {
  const save = game.save, s = save.calcine.sinter, M = game.map, S = M.sinter, p = game.player;
  for (const e of game.enemies) {
    if (e.sinterRole && !e.aggro && !e.dead) { const sw = e.sinterRole === "kestrel" ? SINTER_HEART.kestrels.sweep : SINTER_HEART.kiln.sweep; sweepHeading(e.sweepBase || 0, now, e.sweepPhase || 0, sw, e.advHeading ||= { x: 1, y: 0 }); }
    if (e.sinterAssayer && !e.dead) { if (Number.isInteger(e.assayDrop)) { const i = e.assayDrop; e.assayDrop = null; if (s.weights[0] + s.weights[1] < AS.cap) s.weights[i]++; }
      e.assayWeights = s.weights; }
  }
  if (S.district !== "kiln" && isSection(s.assay, game.rx, game.ry)) syncWeights(game);
  if (S.heat?.length && p.hp > 0 && (elevationAt(M, W, p.x, p.y) || 0) < .5) {
    const tx = Math.floor(p.x + .5), ty = Math.floor(p.y + .5);
    for (let i = 0; i < S.heat.length; i++) { const L = S.heat[i]; if ((L.axis === "y" ? ty : tx) !== L.at || heatPhase(L, now) !== "burn") continue;
      const k = `${i}:${heatFlare(L, now)}`; if (game._heatBurnt === k || nowMs < (p.invulnerableUntil || 0) || nowMs < (game.jumpUntil || 0)) continue; game._heatBurnt = k;
      p.hp = Math.max(0, p.hp - Math.max(1, Math.ceil((Number(game.save.maxHp) || p.maxHp || 100) * SINTER_HEART.kiln.heat.hurt))); p.invulnerableUntil = nowMs + 700; game.message = "The heat lane flares under you."; }
  }
  if (S.bridge?.foot && !s.bridge && Math.hypot(p.x - S.bridge.foot.x, p.y - S.bridge.foot.y) <= SINTER_HEART.kiln.foot && (elevationAt(M, W, p.x, p.y) || 0) >= 1.5) {
    s.bridge = true; ensureCalcine(save); for (const o of M.objects) if (o.id === HEART_IDS.foot) Object.assign(o, { state: "reached" }, footActions(save.calcine));
    journalOnce(save, "calcine:sinter-bridge", `${T.record.bridge}: ${T.bridge}`, CALCINE.title); follow(save); H.notice(game, T.record.bridge.toUpperCase(), T.bridge, "quest"); game.message = T.bridge;
  }
}
// The base watch for a watcher of Sinter's heart (a kestrel's, a sentinel's), or null.
export const heartWatch = (e) => e.sinterRole === "kestrel" ? SINTER_HEART.kestrels.watch : e.sinterRole === "sentinel" ? SINTER_HEART.kiln.watch : null;

// ---------------------------------------------------------------- the Likeness: breaks on a blow, re-forms after a while
// A blow of the Wayfarer's that lands (game.ts landHit, through calcine-run.ts calcineBlow): the Likeness, worn and whole, cracks.
export function likenessBlow(game) {
  const save = game.save, c = save?.calcine; if (!c?.likeness || !likenessWorn(save) || likenessCracked(save)) return false;
  c.likenessCrack = Number(save.playSeconds) || 0; game.message = T.cracked; H?.notice?.(game, "THE LIKENESS", T.cracked, "discovery"); return true;
}
// Each frame on the overworld (calcineTick): once re-formed, the crack is forgotten, with a word.
export function likenessMend(game) {
  const c = game.save?.calcine; if (!Number.isFinite(c?.likenessCrack) || likenessCracked(game.save)) return false;
  c.likenessCrack = null; if (likenessWorn(game.save)) game.message = T.reformed; return true;
}
