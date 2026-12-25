// Payload Bay, Thunderbelly's Echo (Tim, 2026-12-18; its numbers and rules: sky-whale.ts PAYLOAD_BAY). A hybrid's Echo: spells load
// the weapon, the weapon hurries the spells. game.ts calls payloadCast when she casts (spell-cast.js?v=r1442-62507ce56e49's echoEvent "spell" path, through
// the game's passiveCast hook), payloadHit from landHit for her weapon and tool hits (payloadSource decides), and payloadTick once a
// frame. The mini-rockets go straight to health (never game.landHit or a glyph proc), so they are no hit: nothing chains, nothing
// reloads the bay, no Echo copies them. Runtime only (game._payloadBay, made once a game: a fixed rocket list); a reload or a new area
// drops the bay, the count and the rockets, as the other Echo marks. Nothing allocated per frame or per hit beyond the visual records
// the other Echoes push too (glyphVisuals, which the game ages out).
import { PAYLOAD_ECHO_ID, PAYLOAD_BAY } from "./sky-whale.js?v=r1442-62507ce56e49";
import { hasEcho } from "./echoes.js?v=r1442-62507ce56e49";
import { unharmablePerson } from "./townsfolk.js?v=r1442-62507ce56e49";

const C = PAYLOAD_BAY;
const hyp = (x, y) => Math.sqrt(x * x + y * y);
export function payloadState(game) {
  let S = game._payloadBay;
  if (!S || S.rockets?.length !== C.pool) S = game._payloadBay = { map: null, loads: 0, loadedAt: -Infinity, power: 0, count: 0, trimAt: -Infinity, trimmed: 0, launched: 0, struck: 0, trims: 0, lastHit: -Infinity,
    rockets: Array.from({ length: C.pool }, () => ({ on: false, foe: null, x: 0, y: 0, vx: 0, vy: 0, t: 0, dmg: 0 })) };
  if (S.map !== (game.map || null)) { S.map = game.map || null; S.loads = 0; S.count = 0; for (const q of S.rockets) { q.on = false; q.foe = null; } }
  return S;
}
const live = (e) => !!e && !e.dead && !e.untargetable && !e.hidden && e.hp > 0 && !unharmablePerson(e) && !e.ambient && !e.friendly && !e.astralAllyOf;
const on = (game) => hasEcho(game.save, PAYLOAD_ECHO_ID);
// A weapon or tool hit (never a spell's, an Echo's copy, a proc, a reflect or a shard): the line Payload Bay draws.
export function payloadSource(src) {
  if (src === "melee") return true; if (!src || typeof src !== "object") return false;
  if (src.aegisReflected === true || src.echo === true || src.shard === true || src.minor === true || src.hostile) return false;
  if (src.glyphHost === "spell" || src.damageType === "magic" || src.spell) return false;
  return src.melee === true || src.brawler === true || src.glyphHost === "melee" || src.glyphHost === "tool" || src.tool === true;
}
// She cast a spell: the bay fills to `loads`; `power` is her spell's own hit (game.ts payloadPower), what each rocket takes a share of.
export function payloadCast(game, now, power) {
  if (!on(game) || !Number.isFinite(now)) return false; const S = payloadState(game);
  S.loads = C.loads; S.loadedAt = now; S.power = Math.max(0, Number(power) || 0); return true;
}
// A weapon or tool hit landed on `enemy`. Launches a rocket when the bay is loaded; counts toward the spells' trim.
export function payloadHit(game, enemy, damage, now, src) {
  if (!enemy || !(damage > 0) || !Number.isFinite(now) || !payloadSource(src) || !on(game)) return null;
  const S = payloadState(game); if (now - S.lastHit < C.gapMs) return null; S.lastHit = now; // one blow's second contact counts once
  let out = null;
  if (S.loads > 0 && now - S.loadedAt > C.keepMs) S.loads = 0;
  if (S.loads > 0 && S.power > 0) { let q = null; for (const r of S.rockets) if (!r.on) { q = r; break; }
    if (q) { const p = game.player, a = Math.atan2(enemy.y - p.y, enemy.x - p.x) + (S.launched % 2 ? .9 : -.9); // it leaves to one side and curls in
      q.on = true; q.foe = enemy; q.x = p.x; q.y = p.y; q.vx = Math.cos(a) * C.speed; q.vy = Math.sin(a) * C.speed; q.t = 0; q.dmg = Math.max(1, Math.round(S.power * C.share)); S.loads--; S.launched++; out = "rocket"; } }
  S.count++; if (S.count >= C.every) { S.count = 0; if (!(now - S.trimAt < 1000)) { S.trimAt = now; S.trimmed = 0; } const room = Math.max(0, C.trimCap - S.trimmed), k = Math.min(C.trim, room);
    if (k > 0) { S.trimmed += k; S.trims++; trimSpells(game, k); out = out || "trim"; } }
  return out;
}
// Each spell cooldown `k` s shorter (the equipped spell's and every slotted one's: save.magicSkills.cooldowns "spell:*").
function trimSpells(game, k) {
  const cds = game.save?.magicSkills?.cooldowns; if (cds) for (const key in cds) if (key.startsWith("spell:") && cds[key] > 0) cds[key] = Math.max(0, cds[key] - k);
  if (game.spellCooldownRemaining > 0) game.spellCooldownRemaining = Math.max(0, game.spellCooldownRemaining - k);
}
// Once a frame: each rocket turns after its foe (or the nearest foe within `reach` if its own fell) and strikes it when it arrives.
export function payloadTick(game, dt, now) {
  const S = game._payloadBay; if (!S || !(dt > 0)) return; if (S.map !== (game.map || null)) { payloadState(game); return; }
  for (const q of S.rockets) { if (!q.on) continue; q.t += dt;
    if (!live(q.foe)) q.foe = nearest(game, q.x, q.y);
    if (!q.foe || q.t > C.life) { q.on = false; q.foe = null; continue; }
    const f = q.foe, cur = Math.atan2(q.vy, q.vx), want = Math.atan2(f.y - q.y, f.x - q.x); let d = ((want - cur) % (Math.PI * 2) + Math.PI * 3) % (Math.PI * 2) - Math.PI; d = Math.max(-C.turn * dt, Math.min(C.turn * dt, d));
    const a = cur + d; q.vx = Math.cos(a) * C.speed; q.vy = Math.sin(a) * C.speed; q.x += q.vx * dt; q.y += q.vy * dt;
    if (hyp(f.x - q.x, f.y - q.y) <= C.prox + (Number(f.bodyRadius) || .38) * .5) { strike(game, f, q.dmg, now); (game.glyphVisuals ||= []).push({ kind: "arc", x: q.x + .5, y: q.y + .45, tx: f.x + .5, ty: f.y + .45, color: C.color, life: .2, max: .2 }); q.on = false; q.foe = null; S.struck++; } }
}
function nearest(game, x, y) { let best = null, bd = C.reach; for (const e of game.enemies || []) { if (!live(e) || e.kind === "npc") continue; const d = hyp(e.x - x, e.y - y); if (d < bd) { bd = d; best = e; } } return best; }
function strike(game, e, n, now) {
  if (!live(e)) return; const before = e.hp; e.hp -= Math.round(n * (game.vulnScale?.(e, now) ?? 1)); e.hitFlash = .18; e.aggro = true;
  game.astralPlayerHit?.(e, Math.max(0, before - Math.max(0, e.hp)));
  if (e.hp <= 0 && !e.dead) { e.dead = true; game.defeatEnemy?.(e); }
}
// The rockets now (for drawing): the slot list (read only).
export const payloadRockets = (game) => game?._payloadBay?.rockets || null;
