// The Ancient Ankylosaurus's calm (Tim, 2026-12-02): what it leaves in the world, and what it lends the Wayfarer.
//
// THE STATUE. It never fights as bones. When the roaming beast dies on the overworld its skeleton turns to stone where it fell: a fossil
// statue that stays there, as the Mountain Turtle's shell does (turtle-shell.ts), until the Wayfarer kills the next Ancient Ankylosaurus;
// then the old one is gone and the new one stands where that one fell. At most one statue stands at a time. It is a small record in the
// save, save.ankylo.statue { id, cycle, rx, ry, x, y } (additive at schema 14, normalised in freshSave and migrateSave by
// ensureAnkyloState), laid over its section at runtime as a landmark object (applyAnkyloStatue): no tile changes, nothing is generated,
// and a section with no record is exactly as generated. It does not block the ground (nothing it stands on can be walled off).
//
// DOCILE. While the statue stands, every monster, creature and beast in its overworld section is docile: none attacks the Wayfarer, world
// beasts and bosses included. They lose interest, any attack under way ends, and they idle or wander (monster-pack.ts updatePackMonster,
// game.ts updateEnemyAI and the special beasts' loop), as a creature far below the Wayfarer does. As a backstop no creature's blow, shot,
// blast or hazard hurts the Wayfarer there (game.ts statueCalm). They can still be struck and killed: nothing that needs a kill (a quest's
// foe, a bounty, a guardian) is ever locked away; a docile foe simply never fights back. `e.ankyloCalm` is written once a frame by the game
// (only when it changes) and is never trusted from a save.
//
// EYES OF THE ANCIENT ANKYLOSAURUS (its Echo; echoes.ts ANKYLO_ECHO, ECHOES.ankylo). Every `period` s while it is set, the Wayfarer's gaze
// confuses the foes within `radius` (the nearest `maxFoes`): for `seconds` s each stops attacking her and wanders (`e.ankyloDaze`, seconds
// left: paused with the game, saved with its section). A confused foe struck by the roll (`infight` %, hashed per foe and pulse) turns on
// the nearest other foe within `reach` and strikes it (`share` of its own damage, every `every` s). World beasts and bosses are confused
// for only `bossShare` of the time and never turn on others. Over each confused foe's head turn little stone eyes (the tell).
import { hashSeed } from "./random.js?v=r1448-234fe2c8c5e8";
import { LETHAL_KINDS } from "./landscape.js?v=r1448-234fe2c8c5e8";
import { relicStatusDuration } from "./relic-armor.js?v=r1448-234fe2c8c5e8"; // the Timemaster's Garb: the confusion runs longer

export const ANKYLO_STATUE = {
  version: 1,
  beast: "ankylo", // the world beast (world-beasts.ts WORLD_BEASTS.ankylo) whose death leaves it
  search: 3, // tiles from where it fell a statue may settle, to stand on open ground
  // drawing (ankylo-render.ts drawAnkyloStatue): scale against a tile
  sprite: { scale: 1.9 },
  name: "The Ancient Ankylosaurus, in stone",
  messages: {
    rest: "Its flesh crumbles away and its bones turn to stone where it fell: a fossil statue, very old and very still. The creatures here go quiet around it.",
    moved: "Somewhere behind you, the old stone statue crumbles: there is only ever one.",
    gone: "The stone statue of the Ancient Ankylosaurus that stood here has crumbled to gravel. Another stands where the last one fell.",
    lore: "The Ancient Ankylosaurus, turned to stone where it fell: every bone of it, its club, its brows. While it stands no creature here will fight you.",
    calm: "The stone statue's calm lies over this ground: nothing here will fight you.",
  },
};

// ------------------------------------------------------------------------------------------------ the save record
const whole = (v) => Number.isInteger(v);
export const statueId = (cycle) => `ankylo-statue-${cycle}`;
function cleanStatue(r) {
  if (!r || typeof r !== "object" || !whole(r.rx) || !whole(r.ry) || !Number.isFinite(r.x) || !Number.isFinite(r.y)) return null;
  const cycle = whole(r.cycle) && r.cycle >= 0 ? r.cycle : 0;
  return { ...r, id: typeof r.id === "string" && r.id ? r.id : statueId(cycle), cycle, x: Math.max(0, Math.min(31, r.x)), y: Math.max(0, Math.min(31, r.y)) };
}
// save.ankylo: { v: 1, statue: { id, cycle, rx, ry, x, y } | null, pulses, gone? }. Additive at schema 14; unknown fields kept. `pulses`
// counts the Echo's pulses (the hash of who infights); `gone` remembers where the last statue crumbled, so that ground says so once.
export function ensureAnkyloState(save) {
  if (!save || typeof save !== "object") return null;
  const raw = save.ankylo && typeof save.ankylo === "object" && !Array.isArray(save.ankylo) ? save.ankylo : {};
  const gone = raw.gone && whole(raw.gone.rx) && whole(raw.gone.ry) ? { ...raw.gone } : null;
  save.ankylo = { ...raw, v: 1, statue: cleanStatue(raw.statue), pulses: Math.max(0, Math.floor(Number(raw.pulses) || 0)) };
  if (gone) save.ankylo.gone = gone; else delete save.ankylo.gone;
  return save.ankylo;
}
export const ankyloStatue = (save) => save?.ankylo?.statue || null;
export function statueAt(save, rx, ry) { const r = ankyloStatue(save); return r && r.rx === rx && r.ry === ry ? r : null; }
// Raise the statue `rec` (the new kill's): the old one, wherever it stood, crumbles (returned, so a caller on its ground can lift it).
export function raiseAnkyloStatue(save, rec) {
  const S = ensureAnkyloState(save), old = S.statue; if (old && old.id === rec.id) return null;
  S.statue = cleanStatue(rec); if (old && (old.rx !== rec.rx || old.ry !== rec.ry)) S.gone = { id: old.id, rx: old.rx, ry: old.ry }; else delete S.gone;
  return old;
}
// The crumbled statue's ground: told once (returned once, then forgotten).
export function takeGoneStatue(save, rx, ry) { const S = save?.ankylo, g = S?.gone; if (!g || g.rx !== rx || g.ry !== ry) return null; delete S.gone; return g; }

// ------------------------------------------------------------------------------------------------ where it settles
const standable = (t) => !!t && !t.blocked && !LETHAL_KINDS.has(t.kind) && !t.hole && !t.pit && !t.chasm;
// Where a statue fallen at (x, y) settles (pure; the map is left as it was): the nearest standable tile within ANKYLO_STATUE.search of
// it (ties broken in a fixed order), or the fall spot itself (clamped into the section).
export function statueSpot(map, at, width = 32) {
  const T = map?.tiles || [], h = Math.floor(T.length / width) || 32, fx = Math.max(0, Math.min(width - 1, Math.round(Number(at?.x) || 16))), fy = Math.max(0, Math.min(h - 1, Math.round(Number(at?.y) || 16)));
  let best = null, bd = Infinity;
  for (let dy = -ANKYLO_STATUE.search; dy <= ANKYLO_STATUE.search; dy++) for (let dx = -ANKYLO_STATUE.search; dx <= ANKYLO_STATUE.search; dx++) {
    const x = fx + dx, y = fy + dy; if (x < 1 || y < 1 || x > width - 2 || y > h - 2 || !standable(T[y * width + x])) continue;
    const d = dx * dx + dy * dy; if (d < bd) { bd = d; best = { x, y }; } }
  return best || { x: fx, y: fy };
}
// Lay the statue `rec` over a loaded section (idempotent): one landmark object, drawn by ankylo-render.ts. No tile is touched.
export function applyAnkyloStatue(map, rec) {
  if (!map || !rec || (map.objects || []).some((o) => o.id === rec.id)) return false;
  (map.objects ||= []).push({ id: rec.id, kind: "ankyloStatue", name: ANKYLO_STATUE.name, x: rec.x, y: rec.y, facing: rec.facing === -1 ? -1 : 1, state: "still", actions: [], landmark: true, lore: ANKYLO_STATUE.messages.lore });
  return true;
}
export function liftAnkyloStatue(map, id) { if (!map?.objects) return false; const n = map.objects.length; map.objects = map.objects.filter((o) => o.id !== id); return map.objects.length !== n; }
// Is the Wayfarer's ground calm? The overworld section the statue stands in.
export const statueCalmAt = (save, area, rx, ry) => area === "overworld" && !!statueAt(save, rx, ry);

// ------------------------------------------------------------------------------------------------ docile foes
// The beasts with brains of their own (the Stalker, sea creatures, Far Array beasts) wander while calm: a slow walk (`speed` tiles a second)
// turning `turn` radians a second, one bounded step a frame (game.ts calmWander). Pack creatures wander in monster-pack.ts calmIdle.
export const CALM_WANDER = Object.freeze({ speed: .35, turn: .45 });
// A foe that will not fight the Wayfarer this frame: in the statue's section, or confused by the Echo.
export const calmedFoe = (e) => !!e && (e.ankyloCalm === true || Number(e.ankyloDaze) > 0);
// Once a frame: every foe of the section is calm or not (written only when it changes).
export function markStatueCalm(enemies, calm) { for (const e of enemies || []) { if (!e || e.dead) continue; if ((e.ankyloCalm === true) !== calm) { if (calm) e.ankyloCalm = true; else delete e.ankyloCalm; } } }

// ------------------------------------------------------------------------------------------------ the Echo: Eye of the Ankylosaurus
// Who the gaze may confuse: a living, visible, hostile creature (no person, no ambient creature, no summon of the Wayfarer's).
const confusable = (e) => !!e && !e.dead && !(e.hp <= 0) && !e.hidden && !e.illusion && !e.ambient && !e.passingBeast && !e.retreating && !e.fleeTo && !e.astralCompanionOf && e.kind !== "npc" && !e.untargetable && !e.mothChrysalis && !e.playerAlly;
const bigFoe = (e) => !!(e.boss || e.worldBeast || e.questingBeast || e.stalker || e.gatePredator || e.farArrayBoss || e.pentBoss || e.dungeonRole || e.deepLair || e.pentFinaleBeast);
const NEAR = []; // scratch, reused (cleared each pulse; bounded by ANKYLO_ECHO.maxFoes)
// One pulse (pure but for the foes it marks and the pulse count): the foes within `radius` of (x, y), nearest first (ties by id), at most
// `maxFoes`; each confused for `seconds` (a big one for `bossShare` of it); an ordinary one rolls `infight` % to turn on the others.
// Returns how many it confused.
export function ankyloPulse(save, enemies, x, y, E) {
  const S = ensureAnkyloState(save), n = ++S.pulses; NEAR.length = 0;
  for (const e of enemies || []) { if (!confusable(e)) continue; const d = Math.sqrt((e.x - x) * (e.x - x) + (e.y - y) * (e.y - y)); if (d <= E.radius) NEAR.push(e); }
  NEAR.sort((a, b) => (Math.sqrt((a.x - x) ** 2 + (a.y - y) ** 2) - Math.sqrt((b.x - x) ** 2 + (b.y - y) ** 2)) || String(a.id).localeCompare(String(b.id)));
  const k = Math.min(NEAR.length, E.maxFoes);
  for (let i = 0; i < k; i++) { const e = NEAR[i], big = bigFoe(e);
    e.ankyloDaze = Math.max(Number(e.ankyloDaze) || 0, E.seconds * (big ? E.bossShare : 1) * relicStatusDuration(save)); // the Timemaster's Garb (relic-armor.ts): its full time x the stretch, never compounding
    e.ankyloInfight = !big && (hashSeed(`${save.seed}:ankylo-eyes:${n}:${e.id}`) % 100) < E.infight;
    e.ankyloStrike = Math.min(Number(e.ankyloStrike) || 0, E.every * .5);
    e.aggro = false; } // its attack under way ends on its next frame (monster-pack.ts: a calmed foe), as a creature far below's does
  NEAR.length = 0; return k;
}
// Every frame: the confusion runs down (dt, so a pause holds it), and an infighting foe strikes the nearest other foe within reach.
// `strike(e, q, amount)` lands the blow (game.ts: as a creature's blow on a creature: it can kill, and a kill pays nothing).
export function tickAnkyloDaze(enemies, dt, E, strike) {
  if (!(dt > 0)) return 0; let n = 0;
  for (const e of enemies || []) {
    if (!(Number(e?.ankyloDaze) > 0)) continue;
    if (e.dead) { e.ankyloDaze = 0; continue; }
    e.ankyloDaze = Math.max(0, e.ankyloDaze - dt); n++;
    if (!(e.ankyloDaze > 0)) { delete e.ankyloInfight; delete e.ankyloStrike; e.ankyloDaze = 0; continue; }
    if (!e.ankyloInfight) continue;
    e.ankyloStrike = (Number(e.ankyloStrike) || 0) - dt; if (e.ankyloStrike > 0) continue;
    let best = null, bd = E.reach + (Number(e.bodyRadius) || .4);
    for (const q of enemies) { if (q === e || !confusable(q)) continue; const d = Math.sqrt((q.x - e.x) ** 2 + (q.y - e.y) ** 2) - (Number(q.bodyRadius) || .4); if (d < bd) { bd = d; best = q; } }
    e.ankyloStrike = E.every;
    if (best) { e.facingX = best.x >= e.x ? 1 : -1; strike(e, best, Math.max(1, Math.ceil((Number(e.damage) || 1) * E.share))); }
  }
  return n;
}
