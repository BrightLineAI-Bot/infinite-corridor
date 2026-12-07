// The Sun Titan's hooks into the game (Tim, 2026-12-06): game.ts calls only these, each one line. Everything else lives in sun-titan.ts
// (its moves, pools, darkness, summons, the void's numbers and the Nova Lion's). This module never imports game.ts: the game hands itself in.
import { hasEcho, echoDamage } from "./echoes.js?v=r1192-ce0a117d995e";
import { unharmablePerson } from "./townsfolk.js?v=r1192-ce0a117d995e";
import { SUN, SUN_KIND, SUN_ECHO, ensureSunTitanState, doseSunVoid, tickSunVoid, clearSunVoid, clearSunPools, sunEchoRoll, sunInCone } from "./sun-titan.js?v=r1192-ce0a117d995e";

const inSanctuary = (p, s) => !!s && Math.hypot(p.x - s.x, p.y - s.y) < s.radius;
// The Triceratops out beside her, as its prey: { x, y, form } (one reused object), or null (none out, ridden, in another area, she down).
const PREY = { x: 0, y: 0, form: "baby" };
function preyOf(game) {
  const h = game.save?.mounts?.hatchling, o = h?.out; if (!o || !h.owned || h.form === "big" || !(game.player?.hp > 0)) return null;
  if (typeof game.areaStateId === "function" && o.area !== game.areaStateId()) return null;
  PREY.x = o.x; PREY.y = o.y; PREY.form = h.form; return PREY;
}
// The Triceratops's share of a blow: he takes it against SUN.prey.health × her maximum health (on h.out, so a reload keeps it; sent out
// afresh, he is whole). At none he is driven off to rest (as a fall sends him, game.hatchlingFall). A short guard (.4 s) between blows.
export function sunHitPrey(game, e, n, now) {
  const h = game.save?.mounts?.hatchling, o = h?.out; if (!o || !(n > 0)) return false;
  if (Number.isFinite(o.sunHitAt) && now - o.sunHitAt < 400) return false; o.sunHitAt = now;
  const pool = Math.max(1, (Number(game.save.maxHp) || game.player?.maxHp || 100) * SUN.prey.health);
  o.sunWound = Math.min(pool, (Number(o.sunWound) || 0) + n);
  (game.hatchVisuals ||= []).push({ kind: "nip", x: o.x + .5, y: o.y + .45, life: .3 });
  if (o.sunWound >= pool) { game.hatchlingFall?.(); ensureSunTitanState(game.save).preyDown++; game.message = SUN.text.preyDown; }
  return true;
}
// The pack world's Sun Titan entries (game.ts packWorld spreads them in). One object per game, made once; `now` and the sanctuary refreshed
// each frame. A headless world without them skips what they do.
export function sunWorld(game, now, sanctuary) {
  const k = game._sunWorld || (game._sunWorld = {
    now: 0, sanctuary: null,
    sunPrey() { return preyOf(game); },
    sunHitPrey(e, n) { return sunHitPrey(game, e, n, k.now); },
    sunDarkMade() { ensureSunTitanState(game.save).darks++; },
    // a void-touched blow landed on her: `n` Cripple stacks (never in a settlement)
    sunVoid(n) { const p = game.player; if (!(p.hp > 0) || inSanctuary(p, k.sanctuary)) return 0; const st = ensureSunTitanState(game.save), first = !st.cripple; const c = doseSunVoid(game.save, n, Number(game.save.maxHp) || p.maxHp || 100); if (first && c > 0) game.message = SUN.text.void; return c; },
  });
  k.now = now; k.sanctuary = sanctuary; return k;
}
// Every frame (beside the other statuses): the void's ticks. Returns the health it took (it can kill).
export function sunVoidTick(game, dt) {
  const p = game.player; if (!game.save?.sunTitan?.cripple || !(dt > 0)) return 0;
  const n = tickSunVoid(game.save, dt); if (n > 0 && p.hp > 0) p.hp -= n; return n;
}
// The Wayfarer's fall: the void ends with it, and the Nova Lion's flame.
export function sunPlayerFell(game) { clearSunVoid(game.save); game.novaFlame = null; if (game.player) game.player.novaFlameUntil = 0; }
// defeatEnemy: its death. Its pools go; it is out of its dark. (Its summons go on its own last frame, sun-titan.ts sunFrame.)
export function sunSlain(game, e) { clearSunPools(e); e.sunHidden = false; e.untargetable = false; e.hidden = false; for (const q of game.enemies || []) if (q.sunSummonOf === e.id && !q.dead) { q.hp = 0; q.dead = true; q.noRewards = true; q.rewarded = true; } }

// ---------------------------------------------------------------- the Nova Lion (its Echo)
// While she moves (the stick off centre, or a dodge), one roll every SUN_ECHO.roll s of moving: a flamethrower pours from her for
// SUN_ECHO.seconds s (at most once every SUN_ECHO.cooldown s, p.echoNovaReadyAt). It aims at the nearest foe within range, turning to
// follow it; with none, where she faces. A scorch every tick to each foe in its cone (at most maxFoes), and each is set burning (glyphBurn).
// The pour is game.novaFlame (one object, reused); p.novaFlameUntil is its clock (PLAYER_CLOCKS, so a pause or a reload keeps it).
const FACE = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };
function foeOk(e) { return e && !e.dead && !e.untargetable && !e.playerAlly && !e.astralCompanionOf && !e.mount && !e.passiveBehavior && !e.ambient && !unharmablePerson(e); }
export function novaTarget(game, x, y) {
  let best = null, bd = SUN_ECHO.range; for (const e of game.enemies || []) { if (!foeOk(e)) continue; const d = Math.hypot(e.x + .5 - x, e.y + .45 - y); if (d <= bd) { bd = d; best = e; } }
  return best;
}
export function sunEchoTick(game, dt, now, moving) {
  const p = game.player; if (!p || !(dt > 0)) return;
  const on = hasEcho(game.save, SUN_KIND), F = game.novaFlame;
  if (!on || !(p.hp > 0)) { if (F) game.novaFlame = null; return; }
  const mx = p.x + .5, my = p.y + .45;
  if (!(now < (p.novaFlameUntil || 0))) {
    if (F) game.novaFlame = null;
    const going = Math.hypot(moving?.x || 0, moving?.y || 0) > .15 || now < (p.dodgeUntil || 0); if (!going) return;
    game._novaMove = (Number(game._novaMove) || 0) + dt; if (game._novaMove < SUN_ECHO.roll) return; game._novaMove -= SUN_ECHO.roll;
    if (now < (p.echoNovaReadyAt || 0)) return;
    game.novaEchoN = (Number(game.novaEchoN) || 0) + 1; if (!sunEchoRoll(game.save.seed, game.novaEchoN)) return;
    p.novaFlameUntil = now + SUN_ECHO.seconds * 1000; p.echoNovaReadyAt = now + SUN_ECHO.cooldown * 1000;
    ensureSunTitanState(game.save).flames = (Number(game.save.sunTitan.flames) || 0) + 1;
  }
  // pouring: turn after the nearest foe (or where she faces), scorch what the cone covers
  const f = FACE[p.facing] || FACE.down, q = game.novaFlame || (game.novaFlame = { ax: f[0], ay: f[1], tick: 0, x: mx, y: my, target: null });
  q.x = mx; q.y = my;
  const foe = novaTarget(game, mx, my), tx = foe ? foe.x + .5 - mx : f[0], ty = foe ? foe.y + .45 - my : f[1];
  const cur = Math.atan2(q.ay, q.ax), diff = Math.atan2(Math.sin(Math.atan2(ty, tx) - cur), Math.cos(Math.atan2(ty, tx) - cur)), a = cur + Math.max(-SUN_ECHO.turn * dt, Math.min(SUN_ECHO.turn * dt, diff));
  q.ax = Math.cos(a); q.ay = Math.sin(a); q.target = foe ? foe.id : null;
  q.tick -= dt; if (q.tick > 0) return; q.tick = SUN_ECHO.tick;
  const world = game.glyphWorld?.(now), dmg = Math.max(1, Math.round(echoDamage(game.save) * SUN_ECHO.share)), dps = Math.max(1, Math.round(dmg * SUN_ECHO.burnShare)); let n = 0;
  for (const e of game.enemies || []) { if (n >= SUN_ECHO.maxFoes) break; if (!foeOk(e) || !sunInCone(e.x + .5, e.y + .45, mx, my, q.ax, q.ay, SUN_ECHO.length + (Number(e.bodyRadius) || .38), SUN_ECHO.arc)) continue;
    n++; world?.damage(e, dmg); if (e.dead) continue;
    e.glyphBurn = { until: Math.max(e.glyphBurn?.until || 0, now + SUN_ECHO.burn * 1000), dps: Math.max(e.glyphBurn?.dps || 0, dps), tick: e.glyphBurn?.tick || 0 }; }
}
// Whether the Nova Lion pours just now (the renderer's question): the pour or null.
export function novaFlameNow(game, now) { const p = game?.player; return p && now < (p.novaFlameUntil || 0) ? game.novaFlame : null; }
