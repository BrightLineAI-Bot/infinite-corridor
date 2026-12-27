// The Hollow Grove's hooks into the game (belfry-grove.ts lays it, belfry-grove-state.ts holds the numbers and the save record).
// game.ts calls only these, each one line; this module never imports game.ts (what it needs of it is passed in).
//   restBelfryHulk(game, e)           the Belfry's fall on the overworld (defeatEnemy): its hulk rests there, recorded in the save
//   layBelfryHulks(game)              each overworld load: the recorded hulks laid over the section (a faded one told once)
//   belfryGroveWays(game, history)    each tier's load (prepareDungeonCompletion): a cleared tier's way on, the shrine's altar state
//   belfryGroveCleared(game, e)       a tier cleared (its guardians felled): the way on opens, or the shrine's door
//   belfryGroveAct(game, o, pin)      Act on a way between tiers, the shrine's door or its altar; null when `o` is not the grove's
//   belfryGroveScale(c, e, map)       a foe made on a tier: harder by tier (not a lair beast: the-deep.ts lairScale tunes those)
import { exitsOpen } from "./keeps.js?v=r1482-f4485208d2a7";
import { dungeonHistory, journalOnce } from "./interactions.js?v=r1482-f4485208d2a7";
import { ensureSkylands } from "./skylands.js?v=r1482-f4485208d2a7";
import { BELFRY_GROVE, groveBase, groveHulkId, ensureBelfryGroves, addGrove, grovesAt, groveRecord, takeFadedGroves, placeBelfryHulk, applyBelfryHulk, liftBelfryHulk, groveWayObject } from "./belfry-grove.js?v=r1482-f4485208d2a7";

const T = BELFRY_GROVE.text, say = (game, line) => { game.message = `${game.message ? game.message + " " : ""}${line}`; };

// ---------------------------------------------------------------- the overworld
export function restBelfryHulk(game, e) {
  if (game.area !== "overworld" || !game.map || e?.worldBeast !== BELFRY_GROVE.beast) return null;
  const S = game.save, cycle = Math.max(0, (Number(S.worldBeasts?.[BELFRY_GROVE.beast]?.cycle) || 1) - 1); // worldBeastSlain has moved the cycle on
  const at = placeBelfryHulk(game.map, e, { player: game.player, exitsOpen, seed: S.seed, cycle });
  if (!at) { say(game, T.none); return null; }
  const rec = { id: groveHulkId(cycle), v: BELFRY_GROVE.version, cycle, rx: game.rx, ry: game.ry, x: at.x, y: at.y, base: groveBase(S.seed, cycle, game.rx, game.ry), at: Math.round(Number(S.playSeconds) || 0), paid: 0 };
  for (const old of addGrove(S, rec)) if (old.rx === game.rx && old.ry === game.ry && liftBelfryHulk(game.map, old.id)) S.belfryGroves.faded = S.belfryGroves.faded.filter((f) => f.id !== old.id); // the old hulk, here, crumbles as you watch
  applyBelfryHulk(game.map, rec);
  say(game, T.rest); journalOnce(S, `belfry-grove:${rec.id}`, `${T.rest} (${game.rx}, ${game.ry})`, "The Wandering Belfry");
  (game.questNotices ||= []).push({ title: T.name.toUpperCase(), detail: "a grove inside the fallen Belfry · Act at its door to enter", kind: "discovery" });
  return rec;
}
export function layBelfryHulks(game) {
  const S = game.save; if (!S.belfryGroves) ensureBelfryGroves(S);
  for (const f of takeFadedGroves(S, game.rx, game.ry)) { game.message = T.fade; journalOnce(S, `belfry-grove-faded:${f.id}`, `${T.fade} (${game.rx}, ${game.ry})`, "The Wandering Belfry"); }
  for (const r of grovesAt(S, game.rx, game.ry)) applyBelfryHulk(game.map, r);
}

// ---------------------------------------------------------------- the tiers
export function belfryGroveWays(game, history) {
  const B = game.area === "dungeon" ? game.map?.belfryGrove : null; if (!B) return null;
  if (B.shrine) return groveShrineState(game.save, game.map, game.areaId());
  if (!history?.combatClear?.completed || game.map.objects.some((o) => o.groveWay === "on" || o.groveWay === "shrine")) return null;
  const w = groveWayObject(game.map); if (w) game.map.objects.push(w); return w;
}
export function belfryGroveCleared(game, e) {
  const B = game.area === "dungeon" ? game.map?.belfryGrove : null; if (!B || B.shrine) return null;
  const w = belfryGroveWays(game, dungeonHistory(game.save, game.areaId())); if (!w) return null;
  if (w.groveWay === "shrine") { game.message = T.open; game.defeatNotice = { title: T.shrine.toUpperCase(), detail: "a treasure annex opens beside the keeper's hollow", kind: "discovery" }; (game.questNotices ||= []).push({ ...game.defeatNotice }); journalOnce(game.save, `belfry-grove-shrine:${B.base}`, T.open, T.name); }
  else { game.message = T.stair(w.floor, w.up); game.defeatNotice = { title: `THE WAY INTO TIER ${w.floor}`, detail: `${T.name} · tier ${w.floor} of ${B.of} · or leave by the Cleared Return`, kind: "discovery" }; (game.questNotices ||= []).push({ ...game.defeatNotice }); }
  return w;
}
// The shrine as this journey left it (game.ts generatePinnedDungeon, as it is laid): its altar bare once it has paid.
export function groveShrineState(save, map, id) {
  const B = map?.belfryGrove, a = B?.shrine ? map.objects.find((o) => o.groveWay === "altar") : null; if (!a) return map;
  setAltar(a, !!groveRecord(save, B.base)?.paid || !!save.consequences?.dungeons?.[id]?.groveViscera); return map;
}
const setAltar = (a, paid) => Object.assign(a, { state: paid ? "claimed" : "kept", name: paid ? `${T.altar} (bare)` : T.altar, actions: paid ? ["inspect"] : ["open"], actionLabels: paid ? { inspect: "Look" } : { open: "Take what it keeps" } });

// Act on a way, a door or the altar. `pin`: game.ts pinDungeonLayout (a history pinned before its first load, as every crossing's).
export function belfryGroveAct(game, o, pin) {
  if (!o?.belfryGrove || game.area !== "dungeon") return null;
  if (o.groveWay === "altar") return takeViscera(game, o);
  if (!o.toId) return null;
  const prev = dungeonHistory(game.save, game.areaId()); prev.visitOpen = false; game.snapshotArea();
  const S = game.save.session; S.activeDungeonId = o.toId; S.activeDungeonLevelId = null; if (typeof pin === "function") pin(game.save, o.toId);
  const h = dungeonHistory(game.save, o.toId); h.visits++; h.visitOpen = true;
  game.loadArea("dungeon", false);
  const B = game.map.belfryGrove, back = o.groveWay === "back", way = back ? game.map.objects.find((q) => q.groveWay === "on" || q.groveWay === "shrine") : null;
  const at = way ? beside(game.map, way) : null;
  game.player.x = at?.x ?? game.map.entry?.x ?? 4; game.player.y = at?.y ?? game.map.entry?.y ?? 5; game.settleArrival(); game.projectiles = [];
  if (B?.shrine) { game.message = T.shrineIn; game.defeatNotice = { title: T.shrine.toUpperCase(), detail: "a treasure annex of root and old stone", kind: "discovery" }; }
  else if (B) { game.message = back ? T.back(B.floor) : `${T.on(B.floor, B.of)}${B.guest ? ` ${T.guest(guestName(game.map))}` : ""}`;
    game.defeatNotice = { title: `${T.name.toUpperCase()} · TIER ${B.floor}`, detail: T.tier(B.floor, B.of, B.dir === "ascent"), kind: "danger" }; }
  game.sync?.(); return { ok: true, message: game.message };
}
const guestName = (map) => map.enemySpawns.find((q) => q.groveGuest)?.name || "a great beast";
// Beside a way: a neighbouring open tile at its height (a crown's wood, or the ground), else the way's own tile.
function beside(map, o) {
  const w = map.width || 32, x0 = Math.round(o.x), y0 = Math.round(o.y), lv = Number(map.tiles[y0 * w + x0]?.elev) || 0;
  for (const [dx, dy] of [[0, 1], [1, 0], [-1, 0], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) { const t = map.tiles[(y0 + dy) * w + x0 + dx]; if (t && !t.blocked && (Number(t.elev) || 0) === lv && !map.objects.some((q) => Math.round(q.x) === x0 + dx && Math.round(q.y) === y0 + dy)) return { x: x0 + dx, y: y0 + dy }; }
  return { x: x0, y: y0 };
}
// The heartwood altar pays once per Belfry kill: the grove's record (`paid`) and the shrine's history (`groveViscera`) both mark it,
// in the same step as the grant, so neither a reload nor a death can pay it twice.
function takeViscera(game, a) {
  const B = game.map.belfryGrove, rec = groveRecord(game.save, B?.base), H = dungeonHistory(game.save, game.areaId());
  if (!rec || rec.paid || H.groveViscera) { setAltar(a, true); game.message = T.bare; return { ok: true, message: game.message }; }
  const n = BELFRY_GROVE.shrine.viscera; ensureSkylands(game.save); game.save.skylands.viscera = (Number(game.save.skylands.viscera) || 0) + n;
  rec.paid = n; H.groveViscera = n; setAltar(a, true);
  game.message = T.paid(n); game.defeatNotice = { title: "DIVINE VISCERA", detail: `+${n} · from the heart of the Hollow Grove · spend it at the Ascension Dais at a Sky Stair's foot`, kind: "discovery" };
  journalOnce(game.save, `belfry-grove-viscera:${B.base}`, `${n} Divine Viscera, from the heartwood altar inside the fallen Wandering Belfry.`, T.name);
  return { ok: true, first: true, viscera: n, message: game.message };
}
export function belfryGroveScale(c, e, map) {
  const B = map?.belfryGrove; const n = B?.floor || B?.tier; if (!B || !(n >= 1) || c.groveScaled || e?.deepLair) return c;
  const S = BELFRY_GROVE.scale, hp = S.hp[n - 1] || 1, dmg = S.damage[n - 1] || 1;
  c.maxHp = c.hp = Math.max(1, Math.round(c.maxHp * hp)); c.damage = Math.max(1, Math.round(c.damage * dmg)); if (c.baseDamage) c.baseDamage = c.damage; c.groveScaled = true; return c;
}
