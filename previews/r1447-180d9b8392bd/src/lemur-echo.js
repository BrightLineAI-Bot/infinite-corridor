// Borrowed Limbs, the lemurs' Echo (a proposal for Tim, 2026-12-16; its numbers and rules: lemurs.ts BORROWED_LIMBS). game.ts landHit
// hands the Wayfarer's melee hits here (lemur-hooks.ts lemurLandHit, only when the Echo is set). A hit plucks a limb off the foe it
// lands on (an arm, then a leg, alternating per foe; one foe at most once every `gapMs`): a plucked arm cuts its blows (`arm`; read by
// hit-cast-passives.ts foeDealtScale through lemurArmScale), a plucked leg slows it (`leg`, the game's own foe slow). The plucked limbs
// orbit her (`orbit` at most, `orbitMs` each); with all `orbit`, the next melee hit flings them at up to `orbit` foes within `reach`
// tiles for `share` of that hit each, straight to health (never a hit: nothing chains, nothing is plucked).
//
// Runtime only. The per-foe record is a WeakMap (it goes with the foe); the orbit is a fixed slot list on the game (made once a game);
// a reload drops both, as the other Echo marks. No allocation per hit beyond the visual records the other Echoes push (glyphVisuals).
// This module imports only lemurs.ts, so hit-cast-passives.ts may read it without a cycle.
import { BORROWED_LIMBS } from "./lemurs.js?v=r1447-180d9b8392bd";

const C = BORROWED_LIMBS;
const hyp = (x, y) => Math.sqrt(x * x + y * y);
const PLUCK = new WeakMap(); // foe -> { at, next, armUntil, armCut }
let NOW = 0;
// The game's clock, once a frame (lemur-hooks.ts): the arm's cut reads it.
export function limbsClock(now) { if (Number.isFinite(now)) NOW = now; }
const big = (e) => !!(e?.boss || e?.worldBeast || e?.elite || e?.eliteId || e?.questingBeast || e?.stalker || e?.bruiser || e?.croc || e?.landCrab || e?.gatePredator);
// What a foe's blows are worth now (1, or less while it is missing an arm). hit-cast-passives.ts foeDealtScale multiplies it in.
export function lemurArmScale(e) { if (!(LAST > NOW)) return 1; const r = e && typeof e === "object" ? PLUCK.get(e) : null; return r && r.armUntil > NOW ? 1 - r.armCut : 1; }
// Whether any foe is missing an arm now (a cheap gate for the game's shot path).
let LAST = 0;
export const limbsAny = () => LAST > NOW;
export function limbsState(game) {
  let S = game._borrowedLimbs;
  if (!S || S.orbit?.length !== C.orbit) S = game._borrowedLimbs = { map: null, orbit: Array.from({ length: C.orbit }, () => ({ on: false, at: 0, part: "arm", look: 0 })), flings: 0, plucks: 0 };
  return S;
}
const live = (e) => !!e && !e.dead && !e.untargetable && !e.hidden && e.hp > 0;
const ORDER = new Array(C.orbit).fill(null);
// A melee hit landed on `enemy` for `damage`. `slow(e, factor, ms)`: the game's foe slow (a glyph slow: the Timemaster's Garb stretches
// that itself, glyphs.ts tickGlyphStatus). `stretch` (relic-armor.ts relicStatusDuration, 1 without the Garb): the plucked arm's time
// x stretch, set again on each pluck (never compounding). Returns "pluck", "fling" or null.
export function limbsHit(game, enemy, damage, now, slow = null, stretch = 1) {
  if (!enemy || !(damage > 0) || !Number.isFinite(now)) return null;
  NOW = now; const S = limbsState(game); if (S.map !== (game.map || null)) { S.map = game.map || null; for (const q of S.orbit) q.on = false; }
  for (const q of S.orbit) if (q.on && now - q.at > C.orbitMs) q.on = false;
  let held = 0; for (const q of S.orbit) if (q.on) held++;
  if (held >= C.orbit) { fling(game, S, enemy, damage, now); return "fling"; }
  let r = PLUCK.get(enemy); if (r && now - r.at < C.gapMs) return null;
  if (!r) { r = { at: -Infinity, next: "arm", armUntil: 0, armCut: 0 }; PLUCK.set(enemy, r); }
  const cut = big(enemy) ? C.big : 1, part = r.next; r.at = now; r.next = part === "arm" ? "leg" : "arm"; S.plucks++;
  if (part === "arm") { r.armUntil = now + C.ms * stretch; r.armCut = C.arm * cut; LAST = Math.max(LAST, r.armUntil); }
  else slow?.(enemy, 1 - C.leg * cut, C.ms);
  const slot = S.orbit.find((q) => !q.on) || S.orbit.reduce((a, b) => (a.at <= b.at ? a : b));
  slot.on = true; slot.at = now; slot.part = part; slot.look = (S.plucks % 3);
  (game.glyphVisuals ||= []).push({ kind: "arc", x: enemy.x + .5, y: enemy.y + .45, tx: (game.player?.x ?? enemy.x) + .5, ty: (game.player?.y ?? enemy.y) + .45, color: C.color, life: C.flight, max: C.flight });
  return "pluck";
}
// The fling: the orbiting limbs at the nearest foes in reach (the struck foe last), each `share` of the hit.
function fling(game, S, struck, damage, now) {
  const p = game.player; if (!p) return;
  ORDER.fill(null); let n = 0;
  const list = game.enemies || [];
  for (let k = 0; k < C.orbit; k++) { let best = null, bd = C.reach; for (const q of list) { if (q === struck || !live(q) || ORDER.includes(q) || q.kind === "npc" || q.ambient) continue; const d = hyp(q.x - p.x, q.y - p.y); if (d <= bd) { bd = d; best = q; } } if (!best) break; ORDER[n++] = best; }
  if (n < C.orbit && live(struck)) ORDER[n++] = struck;
  const hit = Math.max(1, Math.round(damage * C.share));
  for (let i = 0; i < n; i++) { const f = ORDER[i]; (game.glyphVisuals ||= []).push({ kind: "arc", x: p.x + .5, y: p.y + .45, tx: f.x + .5, ty: f.y + .45, color: C.color, life: C.flight, max: C.flight }); strike(game, f, hit, now); }
  for (const q of S.orbit) q.on = false; S.flings++; ORDER.fill(null);
}
function strike(game, e, n, now) {
  if (!live(e)) return; const before = e.hp; e.hp -= Math.round(n * (game.vulnScale?.(e, now) ?? 1)); e.hitFlash = .18;
  game.astralPlayerHit?.(e, Math.max(0, before - Math.max(0, e.hp)));
  if (e.hp <= 0 && !e.dead) { e.dead = true; game.defeatEnemy?.(e); }
}
// The orbiting limbs now (for drawing): count and each slot's angle round her. `out` a scratch array of { on, a, part, look }.
export function limbsOrbit(game, now, out) {
  const S = game?._borrowedLimbs; let n = 0; if (!S) return 0;
  for (let i = 0; i < S.orbit.length; i++) { const q = S.orbit[i], o = out[i]; if (!o) continue; o.on = q.on && now - q.at <= C.orbitMs; if (!o.on) continue; o.a = now / 1000 * 2.4 + i * Math.PI * 2 / C.orbit; o.part = q.part; o.look = q.look; n++; }
  return n;
}
