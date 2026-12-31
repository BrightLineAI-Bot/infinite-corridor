// The hunt board (Tim, 2026-12-18: "after you make it past the 1,000 mark... specific hunts for specific monsters, Monster Hunter
// style": you call on a creature you know from the Bestiary and hunt it, the ordinary ones and the great ones alike). It sits beside
// the Skyway's Divine Challenges and is not one of them: there you face what the sky sends; here you go after one creature you have
// studied, where it can be met, and learn it better for the kill.
//
// - The board opens with the Bestiary's deepest lore: once the Wayfarer has stood RESEARCH.deep.reach (FAR_REALMS.start, the far
//   realms' own threshold) straight-line sections from the Refuge (bestiaryDeep, read from save.explored). It is read at Viewport,
//   which stands in the Refuge and every town, and posted from there or from a creature's Bestiary page.
// - A creature can be called once its research rank (bestiary-lore.ts researchRank, save.codex.kills) reaches HUNTS.rank: rank 1
//   for an ordinary creature, more for a major threat (HUNTS.major: the world beasts whose echoes already fight away from their own
//   hunts, the Skylands' way; tuned as world beasts, then not one: no hunt state, retreat, window or bounty of the beast's own).
// - One hunt at a time. Its place is a section HUNTS.place.min..max from where it was posted, from the seed and the hunt's own index
//   (huntPlace, version HUNTS.version): never a town, the Refuge or open sea. Nothing in world generation changes; an old journey
//   generates exactly as before, and the hunt's creatures are laid over the section as loaded (huntArrive, loadArea's end).
// - The target, and for an ordinary creature HUNTS.escort of its kind, are laid once and then kept by the section's snapshot (exact
//   resume keeps their health and place). They take their region once, as they are made (game.scaleToRegion), and carry
//   `calcineScaled` so the fresh-section pass skips them, the Calcine's quest foes' way.
// - Rewards (game.ts huntReward): the kill counts for research as every kill does, plus HUNTS.reward.research; marks, experience and
//   HUNTS.reward.drops through the ordinary loot path. Nothing lasting: no Echo, Sigil, glyph, Aperture, first spoils, bounty,
//   world-beast cooldown or story flag, the building respawns' rule (fractured.ts RESPAWN).
// - The save: save.hunts, additive at schema 14, absent until the first hunt is posted, normalised by ensureHunts (types.ts freshSave
//   and migrateSave); unknown fields kept. Nothing here runs per frame.
import { hashSeed, byHash } from "./random.js?v=r1552-234ec715089e";
import { MONSTER_PACK } from "./monster-pack.js?v=r1552-234ec715089e";
import { SEA_CREATURES } from "./sea-creatures.js?v=r1552-234ec715089e";
import { WORLD_BEASTS, tuneWorldBeast } from "./world-beasts.js?v=r1552-234ec715089e";
import { RESEARCH, codexKind, researchName, researchGreat, researchKills, researchRank, bestiaryDeep } from "./bestiary-lore.js?v=r1552-234ec715089e";
import { bestiaryFamily } from "./atlas-view.js?v=r1552-234ec715089e";
import { townAt } from "./hometowns.js?v=r1552-234ec715089e";
import { hamletSection } from "./settlements.js?v=r1552-234ec715089e";
import { openSeaSection, LETHAL_KINDS } from "./landscape.js?v=r1552-234ec715089e";

export const HUNTS = Object.freeze({
  version: 1, // the place and spawn streams ("hunt:v1"); a hunt keeps the version it was posted under
  reach: RESEARCH.deep.reach, // straight-line sections from the Refuge, as the Bestiary's deepest lore
  rank: Object.freeze({ ordinary: 1, major: 3 }), // the research rank a creature needs before it can be called
  // the major threats that can be called: world beasts that fight as echoes away from their own hunt (skylands.ts SKY_MODES.echoes,
  // less the Morphing Blob, which splits) and two more that keep no hunt of their own in their body; and the Wandering Belfry (2026-12-27:
  // the boss catalogue's W1 hook, its breaks living on the creature, so its echo needs no hunt record)
  major: Object.freeze(["tremorWorm", "mountainTurtle", "nanobotKnight", "lightningGiant", "psychicCrystal", "briarStag", "ashenMoth", "belfry", "gnomon", "lodestarKeel", "errata", "stormwheel", "sidelong", "kaiju"]), // the Joka (2026-12-29) likewise; the Sidelong (2026-12-28): it fights round her wherever it is called; the Gnomon (2026-12-28): its broken stones live on the creature too
  families: Object.freeze(["corridor", "beast", "spirit", "construct", "flesh", "other"]), // the Bestiary families an ordinary hunt calls from
  // ordinary kinds never called: the quiet ones, a Revenant of the gates, a herd beast with its own mind, and creatures made only by
  // another (a clone, a merge, a haunt's wisp)
  never: Object.freeze(["mossGrazer", "lanternDoe", "hushling", "gateRevenant", "triceratops", "apatoClone", "clayCopy", "gloomwisp", "gloomgorge", "inkPool", "mushroomGuy"]),
  place: Object.freeze({ min: 3, max: 7, tries: 12, moves: 3 }), // sections from where it was posted; a place with no ground for it moves at most `moves` times
  spot: Object.freeze({ margin: 4, fromWayfarer: 7, clear: 2 }), // tiles from the edge, from the Wayfarer as they arrive, and from any object
  target: Object.freeze({ ordinary: Object.freeze({ hp: 3.5, damage: 1.15, scale: 1.2 }) }), // the hunted one, over its region (a major threat is tuned as its world beast)
  escort: Object.freeze({ ordinary: 2, major: 0, ring: 2.5 }), // its own kind beside it ("at most its normal pack")
  cooldown: Object.freeze({ done: 600, cancel: 300 }), // seconds of play before the same creature can be called again
  reward: Object.freeze({
    research: Object.freeze({ ordinary: 2, major: 1 }), // kills of research added to the kill itself
    marks: Object.freeze({ ordinary: 30, perLevel: 1, majorShare: .5 }), // a major threat: this share of its own bounty (WORLD_BEASTS rewardMarks + rewardPerLevel x level)
    xp: 35, // as a boss kill, times the region's experience multiplier
    drops: Object.freeze({ ordinary: 1, major: 2, extra: .35 }), // items through the ordinary loot path, and the chance of one more
    escort: Object.freeze({ marks: 1, xp: .5, drop: .25 }), // an escort: a share of an ordinary kill
  }),
  swift: Object.freeze({ seconds: 300, marks: .5 }), // the one optional condition: felled within `seconds` of finding it, `marks` more
  cap: Object.freeze({ done: 1e6, recent: 6, n: 1e9 }),
  text: Object.freeze({
    title: "Hunt board",
    intro: "The Corridor is as wide as an ocean, and everything in it goes after its own ends. Name a creature you have come to know, and the board tells you where one can be met.",
    locked: "Hunts open beyond the thousandth crossing.",
    swift: (s) => `Optional: fell it within ${Math.round(s / 60)} minutes of finding it, for more marks.`,
    posted: (name) => `A hunt is posted: ${name}. Follow your compass.`,
    found: (name) => `${name} is here. The hunt is on.`,
    moved: "Nothing here can hold it. The board names other ground: follow your compass.",
    cancelled: (name) => `The hunt for ${name} is called off.`,
    done: (name) => `The hunt for ${name} is done.`,
  }),
});
const VERSIONS = Object.freeze([1]);
const int = (v) => Number.isInteger(v);
const now = (save) => Number(save?.playSeconds) || 0;

// ---------------------------------------------------------------- the save (save.hunts; absent until the first hunt)
function normActive(a) {
  if (!a || typeof a !== "object" || Array.isArray(a)) return null;
  if (typeof a.kind !== "string" || !a.kind || !(Object.hasOwn(MONSTER_PACK, a.kind) || Object.hasOwn(WORLD_BEASTS, a.kind)) /* only a creature the game can make (a hand-edited "__proto__" stopped the journey) */ || !int(a.n) || a.n < 0 || !int(a.rx) || !int(a.ry)) return null;
  const out = { ...a, id: `hunt:${a.n}`, n: a.n, kind: a.kind, v: VERSIONS.includes(a.v) ? a.v : HUNTS.version, rx: a.rx, ry: a.ry, major: a.major === true };
  out.from = a.from && int(a.from.rx) && int(a.from.ry) ? { rx: a.from.rx, ry: a.from.ry } : { rx: a.rx, ry: a.ry };
  if (a.at && Number.isFinite(a.at.x) && Number.isFinite(a.at.y)) out.at = { x: a.at.x, y: a.at.y }; else delete out.at;
  if (Number.isFinite(a.foundAt)) out.foundAt = a.foundAt; else delete out.foundAt;
  out.moved = Math.max(0, Math.min(HUNTS.place.moves, Math.floor(Number(a.moved) || 0))); if (!out.moved) delete out.moved;
  if (!Number.isFinite(a.postedAt)) delete out.postedAt;
  return out;
}
export function ensureHunts(s) {
  if (!s || s.hunts === undefined) return s;
  const h = s.hunts && typeof s.hunts === "object" && !Array.isArray(s.hunts) ? s.hunts : {};
  const counts = (o, cap) => { const out = {}; if (o && typeof o === "object" && !Array.isArray(o)) for (const [k, v] of Object.entries(o)) { const n = Math.floor(Number(v) || 0); if (k && n > 0) out[k] = Math.min(cap, n); } return out; };
  const cool = {}; if (h.cool && typeof h.cool === "object" && !Array.isArray(h.cool)) for (const [k, v] of Object.entries(h.cool)) if (k && Number.isFinite(Number(v)) && Number(v) > 0) cool[k] = Number(v);
  const recent = (Array.isArray(h.recent) ? h.recent : []).filter((r) => r && typeof r === "object" && typeof r.kind === "string" && r.kind).slice(-HUNTS.cap.recent).map((r) => ({ ...r }));
  s.hunts = { ...h, v: 1, n: Math.max(0, Math.min(HUNTS.cap.n, Math.floor(Number(h.n) || 0))), active: normActive(h.active), cool, done: counts(h.done, HUNTS.cap.done), recent };
  if (s.hunts.active && s.hunts.active.n >= s.hunts.n) s.hunts.n = s.hunts.active.n + 1;
  return s;
}
function huntsOf(save) { if (!save.hunts) save.hunts = {}; return ensureHunts(save).hunts; }
export const activeHunt = (save) => (save?.hunts?.active && typeof save.hunts.active === "object" ? save.hunts.active : null);

// ---------------------------------------------------------------- who can be called
export const huntBoardOpen = (save) => bestiaryDeep(save);
export const huntMajor = (kind) => HUNTS.major.includes(kind);
// Is `kind` a creature the board can call at all (whatever the Wayfarer's research)?
export function huntable(kind) {
  if (!codexKind(kind) || HUNTS.never.includes(kind) || SEA_CREATURES[kind]) return false;
  if (huntMajor(kind)) return !!WORLD_BEASTS[kind] && !!MONSTER_PACK[WORLD_BEASTS[kind].kind];
  const pack = MONSTER_PACK[kind] || null;
  if (pack && (pack.unique || pack.prototypeOnly || (pack.tags || []).some((t) => t === "minion" || t === "brood"))) return false;
  return HUNTS.families.includes(bestiaryFamily(kind, pack));
}
export const huntName = (kind) => researchName(kind);
export function huntRank(save, kind) { return researchRank(researchKills(save, kind), researchGreat(kind)); }
export function huntCooling(save, kind) { const t = Number(save?.hunts?.cool?.[kind]) || 0; return Math.max(0, t - now(save)); }
// Whether `kind` can be posted now: { ok, why, text, rank, need, major }. `why`: locked, kind, rank, active, cooling, abroad.
export function huntGate(save, kind) {
  const major = huntMajor(kind), need = major ? HUNTS.rank.major : HUNTS.rank.ordinary, rank = huntRank(save, kind), base = { rank, need, major };
  if (!huntBoardOpen(save)) return { ...base, ok: false, why: "locked", text: HUNTS.text.locked };
  if (!huntable(kind)) return { ...base, ok: false, why: "kind", text: "The board cannot call this one." };
  if (rank < need) return { ...base, ok: false, why: "rank", text: `Needs research rank ${need}${major ? " for a major threat" : ""}.` };
  const a = activeHunt(save); if (a) return { ...base, ok: false, why: "active", text: a.kind === kind ? "Its hunt is posted." : `A hunt is posted already: ${huntName(a.kind)}.` };
  const cool = huntCooling(save, kind); if (cool > 0) return { ...base, ok: false, why: "cooling", text: `It can be called again in ${Math.max(1, Math.ceil(cool / 60))} min.` };
  if (major && save?.worldBeasts?.[kind]?.active) return { ...base, ok: false, why: "abroad", text: "It is abroad in the Corridor now. Call it when it has gone to ground." };
  return { ...base, ok: true, why: null, text: "" };
}
// Every creature the board can show: the kinds the Bestiary holds that the board can call, researched to rank 1 at least, with
// their gate, ordinary first by name, then the major threats.
export function huntCandidates(save) {
  const met = save?.codex?.creatures || {}, kills = save?.codex?.kills || {}, seen = new Set([...Object.keys(met), ...Object.keys(kills)]);
  for (const id of HUNTS.major) if (Number(save?.worldBeasts?.[id]?.slain) > 0) seen.add(id);
  const out = [];
  for (const kind of seen) { if (!huntable(kind)) continue; const rank = huntRank(save, kind); if (rank < 1) continue; out.push({ kind, name: huntName(kind), rank, major: huntMajor(kind), gate: huntGate(save, kind), done: Number(save?.hunts?.done?.[kind]) || 0 }); }
  const bare = (n) => String(n).replace(/^The /, "");
  return out.sort((a, b) => (a.major - b.major) || bare(a.name).localeCompare(bare(b.name)));
}

// ---------------------------------------------------------------- the place
// Ground the board never names: the Refuge, a town or hamlet, open sea (as the atlas keeps it).
export function huntSiteOk(save, rx, ry) {
  if (!int(rx) || !int(ry) || (rx === 0 && ry === 0)) return false;
  if (townAt(save, rx, ry) || hamletSection(save.seed, rx, ry)) return false;
  const seen = save.atlas?.[`${rx},${ry}`]; if ((!seen || seen.seaVersion) && openSeaSection(save.seed, rx, ry)) return false;
  return true;
}
// The section of hunt `n` posted from `from`: HUNTS.place.min..max sections off, the way the seed and the index say (try `k`, from
// `skip`, the first the ground allows; the last tried when none does).
export function huntPlace(save, n, from, skip = 0, ok = (rx, ry) => huntSiteOk(save, rx, ry)) {
  const P = HUNTS.place; let last = null;
  for (let k = skip; k < skip + P.tries; k++) {
    const h = hashSeed(`${save.seed}:hunt:v${HUNTS.version}:${n}:${k}`), a = (h % 3600) / 3600 * Math.PI * 2, d = P.min + ((h >>> 12) % (P.max - P.min + 1));
    const rx = from.rx + Math.round(Math.cos(a) * d), ry = from.ry + Math.round(Math.sin(a) * d);
    last = { rx, ry }; if (!(rx === from.rx && ry === from.ry) && ok(rx, ry)) return last;
  }
  return last;
}

// ---------------------------------------------------------------- posting and calling off
// Post a hunt for `kind` from section `from`. { ok, message, hunt, pin } (pin: the compass pin for it).
export function huntPost(save, kind, from) {
  const g = huntGate(save, kind); if (!g.ok) return { ok: false, message: g.text };
  const H = huntsOf(save), n = H.n, at = huntPlace(save, n, from);
  H.active = { id: `hunt:${n}`, n, kind, v: HUNTS.version, rx: at.rx, ry: at.ry, from: { rx: from.rx, ry: from.ry }, major: g.major, postedAt: now(save) };
  H.n = n + 1;
  const name = huntName(kind);
  return { ok: true, message: HUNTS.text.posted(name), hunt: H.active, pin: huntPin(H.active) };
}
export const huntPin = (a) => (a ? { rx: a.rx, ry: a.ry, name: `Hunt: ${huntName(a.kind)}` } : null);
// Call the hunt off: it ends with the short cooldown. { ok, message, id } (id: the hunt whose creatures leave).
export function huntCancel(save) {
  const a = activeHunt(save); if (!a) return { ok: false, message: "No hunt is posted." };
  const H = huntsOf(save); H.active = null; H.cool[a.kind] = now(save) + HUNTS.cooldown.cancel;
  return { ok: true, message: HUNTS.text.cancelled(huntName(a.kind)), id: a.id };
}
// The hunted one fell (game.ts huntReward). Records it and returns what it pays, or null when `e` is not the target of the hunt
// posted now. { kind, name, major, marks, drops, swift, research, rank }.
export function huntSettle(save, e, rand = 0) {
  const a = activeHunt(save); if (!a || !e?.huntTarget || e.huntOf !== a.id) return null;
  const H = huntsOf(save), R = HUNTS.reward, major = a.major === true, level = Math.max(1, Number(save.level) || 1), B = major ? WORLD_BEASTS[a.kind] : null;
  let marks = major && B ? Math.round(R.marks.majorShare * (B.rewardMarks + B.rewardPerLevel * level)) : Math.round(R.marks.ordinary + R.marks.perLevel * level);
  const swift = Number.isFinite(a.foundAt) && now(save) - a.foundAt <= HUNTS.swift.seconds;
  if (swift) marks = Math.round(marks * (1 + HUNTS.swift.marks));
  const drops = (major ? R.drops.major : R.drops.ordinary) + (rand < R.drops.extra ? 1 : 0);
  // research: the kill itself was counted (bestiary-lore.ts noteCodexKill); the hunt adds its own
  const great = researchGreat(a.kind), before = researchKills(save, a.kind), was = researchRank(before, great), add = major ? R.research.major : R.research.ordinary;
  const c = (save.codex ||= { creatures: {}, places: {}, features: {} }); c.creatures ||= {}; c.creatures[a.kind] = true;
  (c.kills ||= {})[a.kind] = Math.min(RESEARCH.cap.kills, before + add);
  const rank = researchRank(before + add, great);
  H.done[a.kind] = Math.min(HUNTS.cap.done, (H.done[a.kind] || 0) + 1);
  H.recent = [...H.recent, { kind: a.kind, n: a.n, marks, ...(swift ? { swift: true } : {}) }].slice(-HUNTS.cap.recent);
  H.cool[a.kind] = now(save) + HUNTS.cooldown.done; H.active = null;
  return { kind: a.kind, name: huntName(a.kind), major, marks, drops, swift, research: add, rank: rank > was ? rank : null, id: a.id };
}
// The Quests card's next step for the hunt posted now (`here`: the Wayfarer's section).
export function huntDetail(save, here = null) {
  const a = activeHunt(save); if (!a) return "";
  const name = huntName(a.kind), on = here && here.rx === a.rx && here.ry === a.ry;
  const step = Number.isFinite(a.foundAt) ? (on ? `${name} is here. Fell it.` : `${name} waits where you found it.`) : on ? `${name} is somewhere in this section.` : `Go where the board names: ${name} can be met there.`;
  return `${step} ${HUNTS.text.swift(HUNTS.swift.seconds)}`;
}

// ---------------------------------------------------------------- at run time (game.ts calls these, one line each)
let K = null; // { ensureAI, stats }
export function installHuntKit(kit) { K = kit; }
const W = 32;
const savedFoe = (game, id) => { const s = game.save.session?.areas?.[game.areaStateId()]; return (s?.enemies || []).find((q) => q?.id === id) || null; };
const stands = (game, x, y) => game.openFoot(game.map, W, x, y) && !game.hazardFoot(game.map, W, x, y);
// The tile where hunt `a` is laid: reachable from the Wayfarer (one bounded walk of the section), open, safe and clear of every
// object, the section's margin and the Wayfarer's arrival; the first in the order the seed and the hunt's index give.
function huntSpot(game, a) {
  const M = game.map, tiles = M?.tiles || [], S = HUNTS.spot, p = game.player; if (tiles.length !== W * W) return null;
  const ok = (x, y) => { const t = tiles[y * W + x]; return !!t && !t.blocked && !t.structure && !t.environment && !t.buildingId && !LETHAL_KINDS.has(t.kind) && stands(game, x, y); };
  const sx = Math.max(0, Math.min(W - 1, Math.round(p?.x ?? 16))), sy = Math.max(0, Math.min(W - 1, Math.round(p?.y ?? 16)));
  const seen = new Uint8Array(W * W), q = [sy * W + sx]; seen[q[0]] = 1;
  for (let i = 0; i < q.length; i++) { const j = q[i], x = j % W, y = (j - x) / W; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= W) continue; const k = ny * W + nx; if (!seen[k] && ok(nx, ny)) { seen[k] = 1; q.push(k); } } }
  const objs = M.objects || [], clear = (x, y) => objs.every((o) => Math.hypot((o.x ?? -99) - x, (o.y ?? -99) - y) >= S.clear);
  const pool = []; for (const j of q) { const x = j % W, y = (j - x) / W; if (x >= S.margin && y >= S.margin && x < W - S.margin && y < W - S.margin && ok(x, y) && clear(x, y) && Math.hypot(x - sx, y - sy) >= S.fromWayfarer) pool.push({ x, y }); }
  return pool.sort(byHash((t) => `${game.save.seed}:hunt:v${a.v}:${a.n}:spot:${t.x},${t.y}`))[0] || null;
}
// One hunt creature: as the snapshot kept it, else made by `make`. Never twice.
function layFoe(game, id, make) {
  if (game.enemies.some((q) => q.id === id)) return null;
  const kept = savedFoe(game, id);
  if (kept) { if (kept.dead) return null; const r = { ...kept, ai: { ...(kept.ai || {}) } }; K?.ensureAI?.(r); game.enemies.push(r); return r; }
  const e = make(); if (!e) return null; e.id = id; e.calcineScaled = true; /* it took its region as it was made: the fresh-section pass skips it */ K?.ensureAI?.(e); game.enemies.push(e); return e;
}
function makeTarget(game, a, at) {
  const save = game.save;
  if (a.major) {
    const B = WORLD_BEASTS[a.kind]; if (!B) return null;
    const c = game.createEnemyFromSpawn({ id: a.id, kind: B.kind, x: at.x, y: at.y, boss: true, traits: [] }, "overworld");
    tuneWorldBeast(c, save, a.kind, K?.stats?.(save) || {}); game.scaleToRegion(c); delete c.worldBeast; // its world beast's tuning and the beasts' regional ramp, then an echo of it, not the beast (no hunt, window, retreat or bounty of its own)
    return Object.assign(c, { huntOf: a.id, huntTarget: true, huntBeast: a.kind });
  }
  const T = HUNTS.target.ordinary, c = game.createEnemyFromSpawn({ id: a.id, kind: a.kind, x: at.x, y: at.y, boss: true, traits: [] }, "overworld");
  game.scaleToRegion(c);
  c.maxHp = c.hp = Math.max(1, Math.round(c.maxHp * T.hp)); c.damage = Math.max(1, Math.round(c.damage * T.damage)); if (c.baseDamage) c.baseDamage = c.damage;
  c.scale = (c.scale || 1) * T.scale; c.baseScale = c.scale; c.bodyRadius = (c.bodyRadius || .38) * T.scale;
  return Object.assign(c, { huntOf: a.id, huntTarget: true });
}
// loadArea's end: the hunt's creatures, in its section. Returns the target laid (or restored), or null.
export function huntArrive(game) {
  const save = game.save, a = activeHunt(save);
  if (!a || game.area !== "overworld" || !game.map || game.map.settlement || game.map.mitre || game.map.sinter || game.rx !== a.rx || game.ry !== a.ry) return null;
  if (a.major && save.worldBeasts?.[a.kind]?.active) return null; // never in two places: it is abroad on a hunt of its own, and comes when that ends
  let at = a.at && stands(game, Math.round(a.at.x), Math.round(a.at.y)) ? a.at : null;
  const fresh = !Number.isFinite(a.foundAt) && !savedFoe(game, a.id);
  if (!at && !savedFoe(game, a.id)) {
    at = huntSpot(game, a);
    if (!at) { // no ground here can hold it: the board names other ground (a few times at most)
      if ((a.moved || 0) >= HUNTS.place.moves) return null;
      const next = huntPlace(save, a.n, { rx: a.rx, ry: a.ry }, (a.moved || 0) + 1); a.rx = next.rx; a.ry = next.ry; a.moved = (a.moved || 0) + 1; delete a.at;
      game.message = HUNTS.text.moved; game.huntMoved = true; return null;
    }
    a.at = { x: at.x, y: at.y };
  }
  const t = layFoe(game, a.id, () => makeTarget(game, a, at || a.at));
  if (t && !a.major) for (let i = 0; i < HUNTS.escort.ordinary; i++) {
    const id = `${a.id}:e${i}`;
    layFoe(game, id, () => {
      const base = at || a.at; if (!base) return null; let p = null;
      for (let k = 0; k < 12 && !p; k++) { const q = (i / HUNTS.escort.ordinary + k / 12) * Math.PI * 2, x = Math.round(base.x + Math.cos(q) * HUNTS.escort.ring), y = Math.round(base.y + Math.sin(q) * HUNTS.escort.ring); if (x > 0 && y > 0 && x < W - 1 && y < W - 1 && stands(game, x, y)) p = { x, y }; }
      if (!p) return null;
      const e = game.createEnemyFromSpawn({ id, kind: a.kind, x: p.x, y: p.y, traits: [] }, "overworld"); game.scaleToRegion(e);
      return Object.assign(e, { huntOf: a.id, huntEscort: true });
    });
  }
  if (fresh && game.enemies.some((q) => q.id === a.id && !q.dead)) { a.foundAt = now(save); game.message = HUNTS.text.found(huntName(a.kind)); (game.questNotices ||= []).push({ title: "THE HUNT", detail: HUNTS.text.found(huntName(a.kind)), kind: "quest" }); }
  return game.enemies.find((q) => q.id === a.id) || null;
}
// A hunt called off (or done) while its creatures stand in the loaded section: they leave (never a corpse, never a reward).
export function huntLeave(game, id) {
  if (!id || !Array.isArray(game.enemies)) return 0;
  const before = game.enemies.length; game.enemies = game.enemies.filter((e) => e.huntOf !== id || e.dead); return before - game.enemies.length;
}
