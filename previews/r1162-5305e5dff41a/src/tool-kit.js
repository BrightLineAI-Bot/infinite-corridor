// Shared leaf helpers for the tool modules (tool-carbine.ts, tool-hammerfall.ts, ...). A tool module never imports game.ts
// (which imports it), so the small pure pieces of game.ts that tools need live here; game.ts imports them and re-exports the
// old names unchanged (renderer.ts and the tests import `mapWidth` and the rest from game.ts).
import { unharmablePerson } from "./townsfolk.js?v=r1162-5305e5dff41a"; // Tim (2026-11-20): no non-hostile person can be harmed

export const AIM_MARK = { ms: 450 }; // release 469: how long the struck foe stays marked
export const TOOL_PRESS = Object.freeze({ ms: 360 }); // a simple tool's pace (tool-shots.ts; game.ts gearReadout), re-exported from game.ts
export const autoAimable = (e) => !e.dead && !e.hidden && !e.untargetable && !e.ambient && !e.astralAllyOf && !unharmablePerson(e);
export function mapWidth(map, area = "overworld") { return Math.max(1, Number(map?.width) || (area === "dungeon" ? 24 : 32)); }
export function projectileDirection(x, y, facing = "down") {
  const m = Math.hypot(x, y);
  if (m > 0.001) return { x: x / m, y: y / m };
  const [a, b] = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[
    facing
  ] || [0, 1];
  return { x: a, y: b };
}

// An awakened tool's fan: two copies of `shot` at ±.21 rad and half its damage, pushed onto `list` (after the shot itself).
export function awakenedFan(list, shot) {
  for (const a of [-.21, .21]) { const c = Math.cos(a), sn = Math.sin(a); list.push({ ...shot, id: `${shot.id}-fan${a}`, dx: shot.dx * c - shot.dy * sn, dy: shot.dx * sn + shot.dy * c, hits: {}, damage: Math.max(1, Math.round(shot.damage * .5)) }); }
}
// Echo glyphs (glyphs.ts echoPlan): one later copy of `shot` per planned copy, queued on game.glyphTimers (tickGlyphs fires
// them). `extra` is spread last onto each copy (the Blunderbuss's Arc Wave Echo).
export function echoShotTimers(game, shot, plan, now, extra = undefined) {
  plan.copies.forEach((c, i) => (game.glyphTimers ||= []).push({ at: now + c.delay, kind: "shot", shot: { ...shot, id: shot.id + (i ? `-echo${i + 1}` : "-echo"), hits: {}, damage: Math.max(1, Math.round(shot.damage * c.share)), echo: true, ...extra } }));
}
// The next effect id: `${prefix}-${n}` from the save's effect counter (saved, so ids never repeat across a resume).
export function nextEffectId(save, prefix) { return `${prefix}-${(save.effectCounter = (save.effectCounter || 0) + 1)}`; }
