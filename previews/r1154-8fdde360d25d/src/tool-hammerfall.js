// Hammerfall's own runtime (brawler-spells.ts BRAWLER / HAMMER_CLAP, tool-forms.ts GOLEM), part 1: the awakened clap and the
// Corridor Golem. Moved out of game.ts unchanged: every function takes the Game first and calls the Game's own methods through
// `game.`; the runtime stays on the Game (`game.golem`, `game.golemReadyAt`): no state here. game.ts keeps a method of the
// same name for each (the hooks its rules call, and the names tests and the Proving Ground use). The press, its startup and
// brawlerTool are still in game.ts.
import { HAMMER_CLAP, hammerClapEnd, hammerClapPose, hammerClapSpan, hammerClapCatches } from "./brawler-spells.js?v=r1154-8fdde360d25d";
import { GOLEM } from "./tool-forms.js?v=r1154-8fdde360d25d";
import { artAnchored } from "./weapon-arts.js?v=r1154-8fdde360d25d";
import { enemyBodyRadius } from "./combat.js?v=r1154-8fdde360d25d";
import { unharmablePerson } from "./townsfolk.js?v=r1154-8fdde360d25d"; // Tim (2026-11-20): no non-hostile person can be harmed
import { nextEffectId } from "./tool-kit.js?v=r1154-8fdde360d25d";

// The awakened Hammerfall's clap (brawler-spells.ts HAMMER_CLAP). clapClear: whether foe `e` can be seen from the clap's
// centre line, at the point level with it (clamped to the clipped ends): a clap never strikes or draws in a foe past a wall.
export function clapClear(game, fx, e) {
  if (!fx?.clap || !e) return true;
  const ex = e.x + .5, ey = e.y + .45, a = Math.max(-hammerClapEnd(fx, -1), Math.min(hammerClapEnd(fx, 1), (ex - fx.x) * fx.ax + (ey - fx.y) * fx.ay));
  return game.sightFrom({ x: fx.x + fx.ax * a, y: fx.y + fx.ay * a }, { x: ex, y: ey }, true);
}
// While a clap's lines close, each foe in its band is drawn toward the centre line at `pull` tiles a second (never past it),
// through the collision mover; anchored foes (bosses, elites, world beasts...) hold their ground. Called each frame before
// updateEffects; nothing allocated.
export function tickHammerClaps(game, dt) {
  if (!(dt > 0)) return;
  for (const fx of game.effects) {
    if (!fx.clap || fx.delay > 0 || !(fx.life > 0) || hammerClapPose(hammerClapSpan() - fx.life)?.phase !== "close") continue;
    for (const e of game.enemies) {
      if (e.dead || e.untargetable || artAnchored(e)) continue;
      const ex = e.x + .5, ey = e.y + .45; if (!hammerClapCatches(fx, ex, ey, Math.max(0, enemyBodyRadius(e) - .38)) || !game.clapClear(fx, e)) continue;
      const across = (ey - fx.y) * fx.ax - (ex - fx.x) * fx.ay, m = Math.min(Math.abs(across), HAMMER_CLAP.pull * dt); if (!(m > 1e-6)) continue;
      const k = across > 0 ? -m : m; game.moveGrounded(e, -fx.ay * k, fx.ax * k); // toward the centre line, across the aim
    }
  }
}
// Release 535 (tool-forms.ts GOLEM): the Hammerfall's Corridor Golem. `golem` and `golemReadyAt` are runtime only.
export function raiseGolem(game, at, start) {
  if (game.golem || start < (game.golemReadyAt || 0)) return false;
  game.golem = { x: at.x, y: at.y, start, nextAt: start + GOLEM.rise * 1000, punches: GOLEM.punches, targetId: null, sinkAt: null, face: 1, where: `${game.area}:${game.areaId()}` };
  game.golemReadyAt = start + GOLEM.cooldown * 1000 * game.toolCooldownScale(); return true; // release 539: shortened like the tool's own cooldown
}
export function golemFoe(game, g) {
  const live = (e) => e && !e.dead && !e.untargetable && !e.hidden && !unharmablePerson(e) && Math.hypot(e.x + .5 - g.x, e.y + .45 - g.y) <= GOLEM.range;
  const held = game.enemies.find((e) => e.id === g.targetId); if (live(held)) return held;
  let best = null, bd = Infinity; for (const e of game.enemies) { if (!live(e)) continue; const d = Math.hypot(e.x + .5 - g.x, e.y + .45 - g.y); if (d < bd) { bd = d; best = e; } } return best;
}
export function tickGolem(game, now = game.lastUpdateNow || 0) {
  const g = game.golem; if (!g) return;
  if (g.where !== `${game.area}:${game.areaId()}`) { game.golem = null; return; } // a new area: it stays in the old floor
  if (g.sinkAt) { if (now - g.sinkAt >= GOLEM.sink * 1000) game.golem = null; return; }
  if (now < g.nextAt) return;
  const foe = g.punches > 0 ? game.golemFoe(g) : null; if (!foe) { g.sinkAt = now; return; } // blows spent or no one near: back into the floor
  const fx = foe.x + .5, fy = foe.y + .45, d = Math.hypot(fx - g.x, fy - g.y) || 1; // the dash: up to the foe, `reach` short
  g.x = fx - (fx - g.x) / d * Math.min(d, GOLEM.reach); g.y = fy - (fy - g.y) / d * Math.min(d, GOLEM.reach); g.face = fx >= g.x ? 1 : -1;
  game.effects.push({ id: nextEffectId(game.save, "tool"), kind: "golem-punch", x: fx, y: fy, life: .2, radius: GOLEM.radius, pulse: 99, untilPulse: 0, damage: Math.max(1, Math.round(game.toolPower(false) * GOLEM.share)), pulseIndex: 0, hits: {}, glyphHost: "tool", stun: GOLEM.stun });
  g.targetId = foe.id; g.punches--; g.punchAt = now; g.nextAt = now + GOLEM.gap * 1000;
}
