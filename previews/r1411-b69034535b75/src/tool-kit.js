// Shared leaf helpers for the tool modules (tool-carbine.ts, tool-hammerfall.ts, ...). A tool module never imports game.ts
// (which imports it), so the small pure pieces of game.ts that tools need live here; game.ts imports them and re-exports the
// old names unchanged (renderer.ts and the tests import `mapWidth` and the rest from game.ts).
import { unharmablePerson } from "./townsfolk.js?v=r1411-b69034535b75"; // Tim (2026-11-20): no non-hostile person can be harmed

export const AIM_MARK = { ms: 450 }; // release 469: how long the struck foe stays marked
// AIM_STEADY (game.ts steadyMeleePick; Tim, 2026-12-24): how a swing's auto aim keeps to one foe. Degrees, tiles and ms; runtime only.
export const AIM_STEADY = Object.freeze({ keepMs: 2500, stickCone: 50, stickPerTile: 12, stickMargin: 20, keepCone: 100, aheadCone: 100, keepSlack: .4, switchMargin: 1.2, rankWeight: .5 });
export const AUTO_AIM = { meleeExtra: 3, rangedScale: 2.2, facingBias: .75, spellScale: 1.6 }; // release 479: spellScale, how far past a spell's range auto target looks for a foe (the spell still lands within its range, toward it) (game.ts re-exports it)
export const TOOL_PRESS = Object.freeze({ ms: 360 }); // a simple tool's pace (tool-shots.ts; game.ts gearReadout), re-exported from game.ts
export const autoAimable = (e) => !e.dead && !e.hidden && !e.untargetable && !e.ambient && !e.astralAllyOf && !unharmablePerson(e);
export function mapWidth(map, area = "overworld") { return Math.max(1, Number(map?.width) || (area === "dungeon" ? 24 : 32)); }
export function mapHeight(map, area = "overworld") { return Math.max(1, Number(map?.height) || Math.floor((map?.tiles?.length || mapWidth(map, area)) / mapWidth(map, area))); }
export function projectileDirection(x, y, facing = "down") {
  const m = Math.hypot(x, y);
  if (m > 0.001) return { x: x / m, y: y / m };
  const [a, b] = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[
    facing
  ] || [0, 1];
  return { x: a, y: b };
}

// An awakened tool's fan: two copies of `shot` at ±`angle` rad and `share` of its damage, pushed onto `list` (after the shot
// itself). `byTool` (by the tool's name): a tool whose fan takes its own share. The Rift Bombard's (tool balance pass, 2026-12-04:
// .5 -> .25): its three shells land in one place and each blast catches the whole pack, so the fan doubled a pack's damage (10,661
// a second with its best glyphs at level 15, three times the next tool); at .25 it adds half.
export const AWAKENED_FAN = Object.freeze({ angle: .21, share: .5, byTool: Object.freeze({ "Rift Bombard": .25 }) });
export const awakenedFanShare = (name) => AWAKENED_FAN.byTool[name] ?? AWAKENED_FAN.share;
export function awakenedFan(list, shot, share = AWAKENED_FAN.share) {
  for (const a of [-AWAKENED_FAN.angle, AWAKENED_FAN.angle]) { const c = Math.cos(a), sn = Math.sin(a); list.push({ ...shot, id: `${shot.id}-fan${a}`, dx: shot.dx * c - shot.dy * sn, dy: shot.dx * sn + shot.dy * c, hits: {}, damage: Math.max(1, Math.round(shot.damage * share)) }); }
}
// Echo glyphs (glyphs.ts echoPlan): one later copy of `shot` per planned copy, queued on game.glyphTimers (tickGlyphs fires
// them). `extra` is spread last onto each copy (the Blunderbuss's Arc Wave Echo).
export function echoShotTimers(game, shot, plan, now, extra = undefined) {
  plan.copies.forEach((c, i) => (game.glyphTimers ||= []).push({ at: now + c.delay, kind: "shot", shot: { ...shot, id: shot.id + (i ? `-echo${i + 1}` : "-echo"), hits: {}, damage: Math.max(1, Math.round(shot.damage * c.share)), echo: true, ...extra } }));
}
// The next effect id: `${prefix}-${n}` from the save's effect counter (saved, so ids never repeat across a resume).
export function nextEffectId(save, prefix) { return `${prefix}-${(save.effectCounter = (save.effectCounter || 0) + 1)}`; }
