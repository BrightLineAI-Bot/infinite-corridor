// Immersion (Tim, 2026-12-27): an opt-in world difficulty bought with Divine Viscera at the Shrine of Immersion, in the Ember
// Refuge and in every Listener town. Tim: "I'm very powerful, and to get a challenge now I have to walk out to section 1000...
// let me raise the world difficulty by however much I want with Divine Viscera, and leave it there. Want more difficulty? Get
// more Divine Viscera." Then: flat steps only, set by hand ("I'm feeling stronger now, let's do another level"), and the name
// Immersion: consuming Divine Viscera, the edges between your existence and the Corridor grow more fluid, and you meet the
// Corridor at greater depths (docs/narrative-bible.md, Immersion).
//
// THE RULE: at Immersion N every foe the region scales (game.ts regionalScale: ordinary foes, elites, guardians, world beasts
// and the Stalker, the Stillworks' beast, the Deep's lairs, the Rite's waves, dungeon traps) is scaled as if it stood
// `step` × N rings farther from the Refuge (world.ts regionalThreatAtRing, stages.ts beastTorment and beastHealthTier read at
// that ring). Its reward follows the same ring: experience (regionalThreat's xpMultiplier), the Elixir and relic chances (both
// read `threatRing`), plus `loot`: more gear drops on their own seeded stream and gear rolled `levels` higher per level.
// Immersion 0 is the Corridor as it was: immersionThreat returns world.ts regionalThreat's own record, byte for byte.
//
// NEVER GENERATION: Immersion is read at spawn and stat time only (game.ts installAperture's scaling, scaleToRegion,
// retuneRestored), never by a generator, so every section and crossing regenerates as it did.
//
// THE ORDINARY TABLE (game.ts ORDINARY_THREAT): ordinary foes take ×1 from FAR_REALMS.start, where the far realms' own
// creatures take over. A foe of the near Corridor raised past that ring keeps the table's value just short of it
// (ordinaryRing), so a higher level is never easier than a lower one.
//
// SAVE (additive, schema 14; ensureImmersion in freshSave and migrateSave): save.immersion { unlocked, level }. `unlocked`, the
// highest level bought (permanent); `level`, the one set (0 to unlocked, changed freely at any Shrine of Immersion).
// Foes scaled under a level carry `immersionRing` (the ring they were scaled at); a saved foe restored under another level is
// rescaled once by the ratio (game.ts retuneImmersion). Foes saved before Immersion keep what they had.
import { regionalThreat, regionalThreatAtRing } from "./world.js?v=r1550-5ac5f69e92a3";
import { FAR_REALMS } from "./far-realms.js?v=r1550-5ac5f69e92a3";
import { hashSeed } from "./random.js?v=r1550-5ac5f69e92a3";

export const IMMERSION = Object.freeze({
  step: 100, // rings of threat a level (Immersion 4 at ring 600 fights as ring 1000)
  costs: Object.freeze([1, 2, 3, 5, 8, 13, 21, 34, 55, 89]), // Divine Viscera to open level i + 1 (the top: costs.length)
  loot: Object.freeze({ drops: .1, levels: 5, stream: "immersion:loot:v1" }), // a level: +10% gear drops (own seeded roll), gear 5 item levels higher (Tim, 2026-12-27: "5 item levels per depth")
  // The levels' names and lines (narrative-bible.md, Immersion): the Wayfarer and the Corridor running together.
  levels: Object.freeze([
    Object.freeze({ name: "Surface", line: "You stand apart from the Corridor, as you always have." }),
    Object.freeze({ name: "The Seep", line: "The Corridor is damp at the edges of you." }),
    Object.freeze({ name: "Thinning", line: "The ground answers a moment before your step." }),
    Object.freeze({ name: "Undertow", line: "Something pulls at you from beneath the page." }),
    Object.freeze({ name: "Confluence", line: "Your thoughts and the Corridor's weather run in one bed." }),
    Object.freeze({ name: "The Wash", line: "What you remember and what is here blur at their edges." }),
    Object.freeze({ name: "Unbanked", line: "There is no shore left to tell you where you end." }),
    Object.freeze({ name: "Saturation", line: "The Corridor holds as much of you as you do." }),
    Object.freeze({ name: "Coterminous", line: "Your edges and the Corridor's are the same edges." }),
    Object.freeze({ name: "Dissolving", line: "You are a current in it now, and it is a current in you." }),
    Object.freeze({ name: "Unshored", line: "Nothing marks where the Wayfarer stops and the Corridor begins." }),
  ]),
  shrine: Object.freeze({ id: "immersion-shrine", kind: "immersionShrine", name: "Shrine of Immersion",
    lore: "A basin of dark stone, its water never still. Offer Divine Viscera here and the edges between your existence and the Corridor grow more fluid: you meet it at greater depths, where it is more dangerous and gives more. What you open stays open; set any depth you have reached, or none." }),
  messages: Object.freeze({
    poor: (cost, have) => `The basin asks for ${cost} Divine Viscera; you hold ${have}.`,
    top: "The basin is as deep as it goes.",
    opened: (n, name, left) => `The viscera dissolve into the water. Immersion ${roman(n)} · ${name} is open, and set. ${left} Divine Viscera left.`,
    set: (n, name) => n ? `Immersion ${roman(n)} · ${name}. ${IMMERSION.levels[n].line}` : `You surface. ${IMMERSION.levels[0].line}`,
    same: (n) => n ? `Immersion ${roman(n)} is already set.` : "You are already at the surface.",
    fresh: "Ground you have not yet entered, and foes yet to come, meet you at this depth; those already near you as they were scaled.",
  }),
});
const ROMAN = ["", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];
export const roman = (n) => ROMAN[n] || String(n);
export const immersionMax = () => IMMERSION.costs.length;
const level0 = (v, hi) => Math.max(0, Math.min(hi, Math.floor(Number(v) || 0)));

export function ensureImmersion(save) {
  const I = save.immersion && typeof save.immersion === "object" && !Array.isArray(save.immersion) ? save.immersion : (save.immersion = {});
  I.unlocked = level0(I.unlocked, immersionMax()); I.level = level0(I.level, I.unlocked);
  return I;
}
export const immersionLevel = (save) => { const I = save?.immersion; if (!I || typeof I !== "object") return 0; return level0(I.level, level0(I.unlocked, immersionMax())); };
export const immersionUnlocked = (save) => level0(save?.immersion?.unlocked, immersionMax());
export const immersionName = (n) => IMMERSION.levels[level0(n, immersionMax())]?.name || "";
export const immersionLabel = (n) => (n > 0 ? `Immersion ${roman(n)} · ${immersionName(n)}` : "Immersion off");
// The rings a level adds, and the ring a section's foes are scaled at.
export const immersionRings = (save) => IMMERSION.step * immersionLevel(save);
export const immersedRing = (save, ring) => Math.max(0, Math.floor(Number(ring) || 0)) + immersionRings(save);
// A section's threat under Immersion: world.ts regionalThreat's record at Immersion 0 (unchanged), else the record at the
// immersed ring with `baseRing` (the section's own ring) beside it.
export function immersionThreat(save, rx = 0, ry = 0) {
  const q = regionalThreat(rx, ry), add = immersionRings(save); if (!add) return q;
  return { ...regionalThreatAtRing(q.ring + add), baseRing: q.ring };
}
// The ring the ordinary table is read at (see THE ORDINARY TABLE above).
export const ordinaryRing = (q) => (q && Number.isFinite(q.baseRing) && q.baseRing < FAR_REALMS.start ? Math.min(q.ring, FAR_REALMS.start - 1) : q?.ring);
// The reward side: gear levels added to a drop, and whether a kill rolls Immersion's extra drop (its own seeded stream).
export const immersionLootLevels = (save) => IMMERSION.loot.levels * immersionLevel(save);
export function immersionExtraDrop(save, areaId, id, counter) {
  const n = immersionLevel(save); if (!n) return false;
  return hashSeed(`${save.seed}:${IMMERSION.loot.stream}:${areaId}:${id}:${counter}`) % 1000 < IMMERSION.loot.drops * n * 1000;
}
// The shrine's actions: the next level's offering (while one is left), then every depth reached, the set one last marked.
export function immersionActions(save) {
  const u = immersionUnlocked(save), out = [];
  if (u < immersionMax()) out.push("immerse:open");
  for (let n = 0; n <= u; n++) out.push(`immerse:${n}`);
  return out;
}
export function immersionActionLabel(action, save, have) {
  const m = /^immerse:(open|\d+)$/.exec(String(action)); if (!m) return null;
  const u = immersionUnlocked(save), cur = immersionLevel(save);
  if (m[1] === "open") { const n = u + 1, c = IMMERSION.costs[u]; return `Offer ${c} Divine Viscera · open Immersion ${roman(n)}, ${immersionName(n)} (you hold ${have})`; }
  const n = Number(m[1]), on = n === cur ? " · set" : "";
  return n ? `Immersion ${roman(n)} · ${immersionName(n)} · as ${IMMERSION.step * n} sections farther${on}` : `Surface · Immersion off${on}`;
}
// What the shrine says: where you stand, the next offering, and what a level means.
export function immersionShrineText(save, have) {
  const u = immersionUnlocked(save), cur = immersionLevel(save), L = IMMERSION.loot;
  const next = u < immersionMax() ? ` Immersion ${roman(u + 1)} takes ${IMMERSION.costs[u]}.` : " Every depth is open.";
  return `A basin of dark stone, its water never still. Offer Divine Viscera and the edges between your existence and the Corridor grow more fluid. Each depth meets you as the Corridor ${IMMERSION.step} sections farther out: its foes, its experience, its Elixirs and relics, and a depth adds ${Math.round(L.drops * 100)}% more gear, every piece rolled ${L.levels} level${L.levels === 1 ? "" : "s"} higher. Now: ${cur ? `${immersionLabel(cur)}. ${IMMERSION.levels[cur].line}` : "at the surface."} ${u ? `Open to ${roman(u)}; set any of them freely.` : "No depth is open yet."} You hold ${have} Divine Viscera.${next}`;
}
// An action at the shrine. `viscera`: { have(), spend(n) } over save.skylands.viscera (game.ts). Returns { ok, message, changed }.
export function immersionAct(save, action, viscera) {
  const I = ensureImmersion(save), M = IMMERSION.messages, m = /^immerse:(open|\d+)$/.exec(String(action));
  if (!m) return null;
  if (m[1] === "open") {
    if (I.unlocked >= immersionMax()) return { ok: false, message: M.top };
    const cost = IMMERSION.costs[I.unlocked], have = viscera.have(); if (have < cost) return { ok: false, message: M.poor(cost, have) };
    viscera.spend(cost); I.unlocked++; I.level = I.unlocked;
    return { ok: true, changed: true, message: `${M.opened(I.level, immersionName(I.level), viscera.have())} ${M.fresh}` };
  }
  const n = Number(m[1]); if (!(n >= 0 && n <= I.unlocked)) return { ok: false, message: "That depth is not open yet." };
  if (n === I.level) return { ok: false, message: M.same(n) };
  I.level = n; return { ok: true, changed: true, message: `${M.set(n, immersionName(n))} ${M.fresh}` };
}
// The shrine object for a town or the Refuge (game.ts places it with townSpot).
export const immersionShrineObject = (rx, ry, at, save) => ({ id: `${IMMERSION.shrine.id}-${rx}-${ry}`, kind: IMMERSION.shrine.kind, name: IMMERSION.shrine.name, lore: IMMERSION.shrine.lore, x: at.x, y: at.y, state: `d${immersionLevel(save)}`, /* its depth, for the look (drawImmersionShrine) */ actions: ["inspect"] });

// The shrine's look (Standard View; renderer.ts): a low basin of dark stone, water turning in it, deeper and redder the
// deeper the Immersion. Presentation only; no allocation beyond the canvas gradients every object draw makes.
export function drawImmersionShrine(ctx, k, base, s, level, still, nowMs = 0) {
  const t = still ? 0 : (Number(nowMs) || 0) / 1000, // the frame's own clock (render's now): the same frame draws the same
    d = Math.min(1, level / immersionMax()), pulse = .5 + .5 * Math.sin(t * (1.2 + d * 2));
  ctx.fillStyle = "#00000055"; ctx.beginPath(); ctx.ellipse(k, base, s * .55, s * .17, 0, 0, 7); ctx.fill();
  ctx.fillStyle = "#3a3542"; ctx.beginPath(); ctx.ellipse(k, base - s * .08, s * .52, s * .17, 0, 0, 7); ctx.fill();
  ctx.fillStyle = "#4c4656"; ctx.fillRect(k - s * .44, base - s * .34, s * .88, s * .26);
  ctx.fillStyle = "#5d566a"; ctx.beginPath(); ctx.ellipse(k, base - s * .34, s * .46, s * .15, 0, 0, 7); ctx.fill();
  ctx.fillStyle = `rgb(${Math.round(18 + 70 * d)},${Math.round(30 - 12 * d)},${Math.round(48 - 10 * d)})`; ctx.beginPath(); ctx.ellipse(k, base - s * .35, s * .38, s * .11, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = `rgba(${Math.round(150 + 90 * d)},${Math.round(190 - 110 * d)},${Math.round(220 - 120 * d)},${.35 + .35 * pulse})`; ctx.lineWidth = Math.max(1, s * .03);
  for (let i = 0; i < 2; i++) { ctx.beginPath(); ctx.ellipse(k, base - s * .35, s * (.12 + i * .13), s * (.035 + i * .04), 0, t * (i ? -.8 : 1.1), t * (i ? -.8 : 1.1) + 4.4); ctx.stroke(); }
  for (let i = 0; i < 4; i++) { const a = i / 4 * 6.283 + .4; ctx.fillStyle = "#6c6479"; ctx.fillRect(k + Math.cos(a) * s * .5 - s * .04, base - s * .1 + Math.sin(a) * s * .16 - s * .3, s * .08, s * .3); }
  if (level > 0) { const g = ctx.createRadialGradient(k, base - s * .4, 0, k, base - s * .4, s * .7); g.addColorStop(0, `rgba(226,90,110,${.18 + .2 * d + .12 * pulse})`); g.addColorStop(1, "rgba(226,90,110,0)"); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(k, base - s * .4, s * .7, 0, 7); ctx.fill(); }
}
