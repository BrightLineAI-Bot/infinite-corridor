// Closed Circuit, the Foundry Bailiffs' Echo (Tim, 2026-12-12; its numbers and rules: bruisers.ts CLOSED_CIRCUIT). game.ts landHit
// calls circuitHit for the Wayfarer's melee hits only (isMeleeSource). The current goes straight to health (never game.landHit or a
// glyph proc), so it is no hit and nothing chains. Runtime only (game._circuit, made once a game: a fixed slot list, module scratch for
// the chain); a reload drops the contacts and charges, as the other Echo marks. Nothing allocated per hit beyond the visual records
// the other Echoes push too (glyphVisuals, which the game ages out).
import { CIRCUIT_ECHO_ID, CLOSED_CIRCUIT } from "./bruisers.js?v=r1449-8c1257bab049";
import { hasEcho } from "./echoes.js?v=r1449-8c1257bab049";
import { unharmablePerson } from "./townsfolk.js?v=r1449-8c1257bab049";

const C = CLOSED_CIRCUIT;
const hyp = (x, y) => Math.sqrt(x * x + y * y);
export function circuitState(game) {
  let S = game._circuit;
  if (!S || S.nodes?.length !== C.nodes) S = game._circuit = { charge: 0, map: null, nodes: Array.from({ length: C.nodes }, () => ({ foe: null, at: -Infinity, last: -Infinity })), closes: 0 };
  return S;
}
const live = (e) => !!e && !e.dead && !e.untargetable && !e.hidden && e.hp > 0 && !unharmablePerson(e);
const CHAIN = new Array(C.nodes).fill(null), STRUCK = new Set();
// A melee hit landed on `enemy` for `damage` (the health it took). Returns true when it closed the circuit.
export function circuitHit(game, enemy, damage, now) {
  if (!enemy || !(damage > 0) || !Number.isFinite(now) || !hasEcho(game.save, CIRCUIT_ECHO_ID)) return false;
  const S = circuitState(game); if (S.map !== (game.map || null)) { S.map = game.map || null; S.charge = 0; for (const n of S.nodes) { n.foe = null; n.at = -Infinity; } }
  let slot = null, oldest = null;
  for (const n of S.nodes) { if (n.foe && now - n.at > C.nodeMs) n.foe = null; if (n.foe === enemy) slot = n; }
  if (slot && now - slot.last < C.gapMs) return false; // the same blow's second contact (a volley of shards) counts once
  if (!slot) { for (const n of S.nodes) if (!n.foe) { slot = n; break; } if (!slot) { for (const n of S.nodes) if (!oldest || n.at < oldest.at) oldest = n; slot = oldest; } }
  slot.foe = enemy; slot.at = now; slot.last = now; S.charge++;
  if (S.charge < C.charges) return false;
  S.charge = 0; S.closes++; close(game, S, damage, now); for (const n of S.nodes) { n.foe = null; n.at = -Infinity; }
  return true;
}
// The current: from her through the nearest wired foe in reach, and on; every link strikes what stands on it.
function close(game, S, damage, now) {
  const p = game.player; if (!p) return;
  let x = p.x, y = p.y, n = 0; CHAIN.fill(null);
  for (let k = 0; k < C.nodes; k++) { let best = null, bd = C.reach;
    for (const q of S.nodes) { const f = q.foe; if (!live(f) || CHAIN.includes(f)) continue; const d = hyp(f.x - x, f.y - y); if (d <= bd) { bd = d; best = f; } }
    if (!best) break; CHAIN[n++] = best; x = best.x; y = best.y; }
  if (!n) return;
  STRUCK.clear(); const base = Math.max(1, Math.round(damage * C.share)), side = Math.max(1, Math.round(base * C.lineShare)), list = game.enemies || [], count = list.length;
  let ax = p.x, ay = p.y;
  for (let i = 0; i < n; i++) { const f = CHAIN[i];
    (game.glyphVisuals ||= []).push({ kind: "arc", x: ax + .5, y: ay + .45, tx: f.x + .5, ty: f.y + .45, color: C.color, life: C.life, max: C.life });
    for (let j = 0; j < count; j++) { const q = list[j]; if (q === f || STRUCK.has(q) || CHAIN.includes(q) || !live(q)) continue; if (segDist(q.x, q.y, ax, ay, f.x, f.y) <= C.width) { STRUCK.add(q); strike(game, q, side, now, false); } }
    STRUCK.add(f); strike(game, f, base, now, true); ax = f.x; ay = f.y; }
  STRUCK.clear(); CHAIN.fill(null);
}
function strike(game, e, n, now, jolt) {
  if (!live(e)) return; const before = e.hp; e.hp -= Math.round(n * (game.vulnScale?.(e, now) ?? 1)); e.hitFlash = .18;
  if (jolt) { const big = !!(e.boss || e.worldBeast || e.elite || e.eliteId || e.questingBeast || e.stalker || e.bruiser || e.croc || e.landCrab); e.hitStun = Math.max(Number(e.hitStun) || 0, big ? C.bossStun : C.stun); }
  game.astralPlayerHit?.(e, Math.max(0, before - Math.max(0, e.hp)));
  if (e.hp <= 0 && !e.dead) { e.dead = true; game.defeatEnemy?.(e); }
}
function segDist(px, py, ax, ay, bx, by) { const vx = bx - ax, vy = by - ay, l = vx * vx + vy * vy || 1, t = Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / l)); return hyp(px - (ax + vx * t), py - (ay + vy * t)); }
