// The lemurs' hooks into the game (Tim, 2026-12-16): game.ts, renderer.ts and hit-cast-passives.ts call only these, each one line.
// Everything else is lemurs.ts (data, save, spawner, power, the Echo's numbers), lemur-moves.ts (the runtime and the troupe),
// lemur-echo.ts (Borrowed Limbs), lemur-rig.ts, lemur-render.ts and close-view-beast-lemur.ts (the art). This module never imports
// game.ts: the game's own footing tests are handed in.
import { LEMUR, LEMUR_SPAWN, LIMBS_ECHO_ID, LIMBS_ECHO, isLemur, noteLemurSlain, troupeFallen, troupePaid, noteTroupePaid, troupeOf, standingTree } from "./lemurs.js?v=r1426-f456f7887cf4";
import { troupeHurt, lemurFumble, lemurReformHit, lemurVolleyHit } from "./lemur-moves.js?v=r1426-f456f7887cf4";
import { limbsHit, limbsClock } from "./lemur-echo.js?v=r1426-f456f7887cf4";
import { relicStatusDuration } from "./relic-armor.js?v=r1426-f456f7887cf4"; // the Timemaster's Garb: the plucked arm stays off longer
import { hasEcho } from "./echoes.js?v=r1426-f456f7887cf4";
import { tileUnder, elevationAt, DEEP_WATER } from "./landscape.js?v=r1426-f456f7887cf4";
import { crocGround } from "./croc-burrow.js?v=r1426-f456f7887cf4";

const hyp = (x, y) => Math.sqrt(x * x + y * y);
const WET = /water|river|shallow|pool|lake|tarn|cenote|pond|stream/i;
export const isWaterTile = (t) => !!t && !t.magma && !/lava|magma/i.test(String(t.kind || "")) && (!!t.water || DEEP_WATER.includes(t.kind) || WET.test(String(t.kind || "")));
// The trees of a map a lemur may forage from: standing trees, each with the open tile at its foot it stands on to pick. Made once a map
// (bounded by the map's objects), kept beside the map.
const TREES = new WeakMap();
export function lemurTreeList(map, width, open) {
  let L = TREES.get(map); if (L) return L; L = [];
  for (const o of map?.objects || []) { if (!standingTree(o)) continue; let best = null, bd = 9;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { if (!dx && !dy) continue; const x = Math.round(o.x) + dx, y = Math.round(o.y) + dy, d = hyp(dx, dy); if (d < bd && open(x, y)) { bd = d; best = { x, y }; } }
    if (best && L.length < 256) L.push({ x: o.x, y: o.y, fx: best.x, fy: best.y }); }
  TREES.set(map, L); return L;
}
// The pack world's lemur entries (game.ts packWorld spreads them in). One object per game, its functions made once; the map, clock and
// footing tests refreshed each frame (nothing allocated per frame). `open(x, y)`: open floor a lemur may stand on; `hazard(x, y)`: lethal
// or hurtful ground there.
export function lemurWorld(game, map, width, now, open, hazard) {
  const k = game._lemurWorld || (game._lemurWorld = {
    map: null, width: 32, now: 0, open: null, hazard: null, perchAt: -1, perch: { on: false, kind: "", level: 0, x: 0, y: 0 },
    ok(x, y) { return !!k.open?.(x, y) && !(k.hazard && k.hazard(x, y)); },
    tile(x, y) { return tileUnder(k.map, k.width, x, y); },
    lemurLevel(x, y) { return Number(elevationAt(k.map, k.width, x, y)) || 0; },
    okFn: null, // (made once: the foot-of-a-tree test)
    lemurTrees() { return k.map ? lemurTreeList(k.map, k.width, k.okFn ||= (x, y) => k.ok(x, y)) : null; },
    lemurSnow(x, y) { const t = k.tile(x, y); return crocGround(t) === "frozen" || LEMUR_SPAWN.snowBiomes.includes(k.map?.landscape?.biome); },
    // a brawly troupe's blow on another creature (lemur-moves.ts brawlTick): as a skirmish's or a duel's, its fall pays her nothing
    // (noRewards: game.ts defeatEnemy gives no reward, Echo, spoils or first-kill record for it)
    lemurBrawlHit(src, q, n) { if (!q || q.dead || !game.enemies?.includes(q)) return; q.hp -= n; q.hitFlash = Math.max(q.hitFlash || 0, .18); if (q.hp <= 0) { q.hp = 0; q.dead = true; q.noRewards = true; game.defeatEnemy?.(q); } },
    // a troupe harrying a world beast or a boss (lemur-moves.ts harassTick, already capped and floored): its health only, as any
    // blow's, never its death (the cap keeps it far above that), no reward, phase change of its own or hunt step for her
    lemurBossHit(src, q, n) { if (!q || q.dead || !game.enemies?.includes(q)) return; q.hp = Math.max(1, q.hp - n); q.hitFlash = Math.max(q.hitFlash || 0, .12); },
    lemurMorning() { const C = LEMUR.clock, t = Number(game.save?.playSeconds) || 0; return (t % C.day) / C.day < C.morning; },
    // her perch: on a great tree's branches (canopy) or a skyway (sky platform), `levels` or more up
    lemurPerch() { if (k.perchAt === k.now) return k.perch; k.perchAt = k.now; const p = game.player, P = k.perch, t = p ? k.tile(p.x, p.y) : null, lv = p ? k.lemurLevel(p.x, p.y) : 0;
      P.on = !!t && (!!t.canopy || !!t.skyPlatform) && lv >= LEMUR.climb.levels && game.area === "overworld"; P.kind = t?.canopy ? "tree" : t?.skyPlatform ? "skyway" : ""; P.level = lv; P.x = p?.x || 0; P.y = p?.y || 0; return P; },
    // a free spot near her on her perch (its level ± 1), the `i`-th of the candidates in a hashed order (so the troupe spreads out)
    lemurPerchSpot(px, py, i, out) { const R = LEMUR.climb.spot, lv = k.lemurLevel(px, py), xs = Math.round(px), ys = Math.round(py); let n = 0, pick = null, cand = 0;
      for (let pass = 0; pass < 2 && !pick; pass++) for (let dy = -Math.ceil(R); dy <= Math.ceil(R); dy++) for (let dx = -Math.ceil(R); dx <= Math.ceil(R); dx++) { const x = xs + dx, y = ys + dy, d = hyp(x - px, y - py); if (d < .9 || d > R) continue;
        const t = k.map?.tiles?.[y * k.width + x]; if (!t || !(t.canopy || t.skyPlatform) || t.blocked || !k.ok(x, y) || Math.abs(k.lemurLevel(x, y) - lv) > 1) continue;
        if (pass === 0) cand++; else if (n++ === (i % Math.max(1, cand))) { pick = { x, y }; break; } }
      if (!pick) return null; out.x = pick.x; out.y = pick.y; return out; },
    // open ground (not the canopy or a sky platform) nearest (x, y) within `r` tiles: the foot of a climb, or where it lands coming down
    lemurGroundSpot(x, y, r, out) { const xs = Math.round(x), ys = Math.round(y), R = Math.ceil(r); let best = null, bd = r + 1e-6;
      for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) { const tx = xs + dx, ty = ys + dy, d = hyp(tx - x, ty - y); if (d > bd) continue; const t = k.map?.tiles?.[ty * k.width + tx]; if (!t || t.canopy || t.skyPlatform || t.blocked || !k.ok(tx, ty)) continue; bd = d; best = { x: tx, y: ty }; }
      if (!best) return null; out.x = best.x; out.y = best.y; return out; },
    // a shore: open ground beside water nearest (x, y) within `r` tiles (and where the water is)
    lemurShore(x, y, r, out) { const xs = Math.round(x), ys = Math.round(y), R = Math.ceil(r); let best = null, bd = r + 1e-6;
      for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) { const tx = xs + dx, ty = ys + dy, d = hyp(tx - x, ty - y); if (d > bd) continue; const t = k.map?.tiles?.[ty * k.width + tx]; if (!t || isWaterTile(t) || t.blocked || t.canopy || !k.ok(tx, ty)) continue;
        for (const [ax, ay] of NEIGH) { const w = k.map.tiles[(ty + ay) * k.width + tx + ax]; if (tx + ax < 0 || ty + ay < 0 || tx + ax >= k.width || !isWaterTile(w)) continue; bd = d; best = { x: tx, y: ty, wx: tx + ax, wy: ty + ay }; break; } }
      if (!best) return null; Object.assign(out, best); return out; },
  });
  k.map = map; k.width = width; k.now = now; k.open = open; k.hazard = hazard; limbsClock(now); return k;
}
const NEIGH = Object.freeze([[1, 0], [-1, 0], [0, 1], [0, -1]]);
// A blow of the Wayfarer's landed (game.ts landHit): on a lemur, its troupe is roused (a playful one provoked, a hang-out over), a catch
// under way is fumbled; and Borrowed Limbs, when set, for melee hits.
// `melee`: the hit was a melee hit (isMeleeSource). Returns 0 (no extra: round 2 dropped the donor's penalty).
export function lemurLandHit(game, e, actual, now, melee) {
  let extra = 0;
  if (isLemur(e)) {
    lemurReformHit(e); // struck as it reforms: a scatter, and dazed once whole
    lemurVolleyHit(e); // struck while throwing a Tail Volley: it ends, the unthrown tails hop home
    troupeHurt(e, game); lemurFumble(e, { enemies: game.enemies, say: (t) => { if (t) game.message = t; } });
  }
  if (melee && hasEcho(game.save, LIMBS_ECHO_ID)) limbsHit(game, e, actual, now, (q, f, ms) => game.compassSlow?.(q, f, ms, now), relicStatusDuration(game.save));
  return extra;
}
// A lemur falls (game.ts defeatEnemy): it is noted, so its ground never lays it again. When it was the last of its troupe, the troupe
// pays its Echo, once (save.lemurs.paid, save.echoes.owned). Returns the notice { id, name, title, detail, text, old } or null.
export function lemurSlain(game, e) {
  if (!isLemur(e) || typeof e.id !== "string" || !e.lemurTroupe || e.noRewards || e.summonedBy) return null;
  noteLemurSlain(game.save, e.id);
  const troupe = e.lemurTroupe || troupeOf(e.id); if (!troupeFallen(game.save, troupe, Number(e.lemurN) || 0)) return null;
  if (troupePaid(game.save, troupe)) return null; noteTroupePaid(game.save, troupe);
  const owned = game.save?.echoes?.owned; if (!owned || owned[LIMBS_ECHO_ID]) return { id: LIMBS_ECHO_ID, name: LIMBS_ECHO.name, title: "THE TROUPE FALLS", detail: LEMUR.text.troupeFallen, text: LEMUR.text.troupeFallen, old: true };
  owned[LIMBS_ECHO_ID] = true;
  const detail = `${LIMBS_ECHO.name} · the lemurs' Echo. Set it in Pack → Echoes (${LIMBS_ECHO.cost} notches).`;
  return { id: LIMBS_ECHO_ID, name: LIMBS_ECHO.name, title: "ECHO LEARNED", detail, text: `The last lemur of the troupe fell and left you ${LIMBS_ECHO.name}: ${LIMBS_ECHO.text}` };
}
