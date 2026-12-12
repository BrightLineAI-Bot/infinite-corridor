// Listener towns and the hometown (release 371; Tim, 2026-10-23: "a new town springs up... you can set that as your
// hometown so that instead of transferring to... the Ember Refuge, you can transfer to that new town... then the regrowth,
// like they should be like a quarry and a farm... when you... go through 20 tiles, it'll start regrowing that town, not
// the ember refuge... new towns all around... spaced... around the world. Based on... where you find the listener").
//
// Each fallen Listener raises a town at the Mouth it fell at (release 373; 371 used a nearby unexplored section): a hamlet
// (settlements.ts applyHamlet, forced) built around the Mouth. save.hometowns (additive) holds the towns and the
// chosen home ("rx,ry"; Ember Refuge, "0,0", when unset). Home is where the Atlas's Return button goes, and where the farm,
// the quarry and the regrowth ring sit (refuge-lands.ts, by `homeCenter`). A town becomes home from the Atlas once its
// Wayglass is lit.
import { hashSeed } from "./random.js?v=r1255-46b2f95a4cf7";
import { hamletIdentity, hamletSection } from "./settlements.js?v=r1255-46b2f95a4cf7";
import { openSeaSection } from "./landscape.js?v=r1255-46b2f95a4cf7";
import { killsAtMouthFromJournal } from "./far-array.js?v=r1255-46b2f95a4cf7";

// townWhen: "kill" raises a Mouth's town on the first Listener kill there (releases 373-756, and again from Tim's 2026-11-05
// cycle: "after you beat the listener [at a Mouth] for the first time there's a town that springs up"); "unlock" only when its
// Gate is unlocked and the Listener leaves for good (releases 757-759). One town per Mouth either way.
export const HOMETOWNS = { search: 4, townWhen: "kill" };
const REFUGE = "0,0";
const key = (q) => `${q.rx},${q.ry}`;

export function ensureHometowns(save) {
  const h = save.hometowns && typeof save.hometowns === "object" ? save.hometowns : {};
  const towns = (Array.isArray(h.towns) ? h.towns : []).filter((t) => Number.isInteger(t?.rx) && Number.isInteger(t?.ry)).map((t, i) => ({ ...t, rx: t.rx, ry: t.ry, name: String(t.name || hamletIdentity(save.seed, t.rx, t.ry).name).slice(0, 40), listener: Math.max(1, Math.floor(Number(t.listener) || i + 1)), ...(t.mouth === true ? { mouth: true } : {}) })).map((t) => { if (t.mouth !== true) delete t.mouth; return t; });
  const havens = cleanHavens(h.havens); // Machine Homeworld phase 4b: places home can be set to that are not Listener towns (Sinter, after the Crown)
  save.hometowns = { ...h, /* release 736 (review S7): unknown fields kept */ towns, ...(havens ? { havens } : {}), home: typeof h.home === "string" && (h.home === REFUGE || towns.some((t) => key(t) === h.home) || (havens || []).some((t) => key(t) === h.home)) ? h.home : null };
  if (!havens) delete save.hometowns.havens;
  grantTowns(save);
  return save.hometowns;
}
// Release 371's rule, kept for reference and for tests: the nearest unexplored dry section around a Mouth. Since 373 towns
// rise on the Mouth itself.
export function townSite(save, mouth) {
  const taken = new Set((save.hometowns?.towns || []).map(key));
  for (let d = 1; d <= HOMETOWNS.search; d++) {
    const ring = [];
    for (let dx = -d; dx <= d; dx++) for (let dy = -d; dy <= d; dy++) if (Math.max(Math.abs(dx), Math.abs(dy)) === d) ring.push({ rx: mouth.rx + dx, ry: mouth.ry + dy });
    ring.sort((a, b) => hashSeed(`${save.seed}:town:${key(a)}`) - hashSeed(`${save.seed}:town:${key(b)}`));
    const at = ring.find((q) => !save.explored?.[key(q)] && !save.atlas?.[key(q)] && !taken.has(key(q)) && !(q.rx === 0 && q.ry === 0) && !hamletSection(save.seed, q.rx, q.ry) && !openSeaSection(save.seed, q.rx, q.ry));
    if (at) return at;
  }
  return null;
}
// Release 373 (Tim: "a town should spring up around the [Listener's] dungeon... when you leave... [and] come back...
// it becomes like a town now... [the Mouth] becomes a source of adventure and prosperity"): the town rises on the Mouth's
// own section, around the Mouth (`mouth: true`), with the Listening Stone and a delver's exchange beside it (game.ts).
// It replaces the 371 town on a nearby section; a journey that already has one keeps it as one more town.
// One Mouth town per Mouth: every Mouth the Listener has left (relayNetwork.pastMouths, in order), and the current one from the
// first Listener kill there (`townWhen` "kill", Tim 2026-11-05) or once its Gate is unlocked. Kills are counted per Mouth
// (`farArray.atMouth`), so a new Mouth never becomes a town before a Listener falls at it. Returns those added.
export function grantTowns(save) {
  const h = save.hometowns; if (!h) return [];
  const kills = Math.max(0, Math.floor(Number(save.farArray?.listeners) || 0)), net = save.relayNetwork || {}, past = Array.isArray(net.pastMouths) ? net.pastMouths : [], added = [];
  if (!kills && !past.length && !save.farArray?.quiet) return added; // (a Gate unlocked by broken hordes alone still spends its Mouth)
  // The current Mouth: once a Listener has fallen there ("kill"; `atMouth`, or the journal for a journey from before it was kept),
  // or once its Gate is unlocked and the Listener has left it for good (`quiet` with `moves`; before v2, quiet with no piece held).
  const f = save.farArray || {}, toNext = Math.max(0, Math.floor(Number(f.toNext) || 0)), spent = !!f.quiet && (typeof f.moves === "boolean" ? f.moves : toNext === 0);
  const atMouth = f.atMouth != null && Number.isFinite(Number(f.atMouth)) ? Number(f.atMouth) : killsAtMouthFromJournal(save, Math.max(0, Math.floor(Number(f.mouth) || 0)));
  // Release 1064 gave a Mouth formed by a v3 move its town at once (`formed` "move"). Tim, 2026-11-26: "the town must not appear when
  // you reach the Mouth"; it rises only once a Listener falls there. A town a journey already has (`formed` "move" included) is
  // kept: this only ever adds. A Mouth a v3 move left without a kill is recorded `felled: false` (far-array.ts moveMouthV3) and
  // gets no town; an older entry without the field keeps the rule before it.
  const current = net.coordinate && (spent || (HOMETOWNS.townWhen === "kill" && atMouth > 0)) ? [net.coordinate] : [];
  for (const m of [...past, ...current]) {
    if (!Number.isInteger(m?.rx) || !Number.isInteger(m?.ry)) continue;
    const there = h.towns.find((q) => q.rx === m.rx && q.ry === m.ry); if (there) { there.mouth = true; continue; }
    if (m.felled === false) continue;
    const t = { rx: m.rx, ry: m.ry, name: hamletIdentity(save.seed, m.rx, m.ry).name, listener: h.towns.filter((q) => q.mouth).length + 1, mouth: true }; h.towns.push(t); added.push(t);
  }
  return added;
}
// Havens (Machine Homeworld phase 4b; additive at schema 14, present only once one is granted): [{ rx, ry, name }]. A haven can be made
// home as a Listener town can (its Wayglass lit), but it is not a town: no hamlet is raised there and nothing about its ground changes.
function cleanHavens(list) { if (!Array.isArray(list)) return null; const out = []; for (const t of list) if (Number.isInteger(t?.rx) && Number.isInteger(t?.ry) && !out.some((q) => key(q) === key(t))) out.push({ ...t, rx: t.rx, ry: t.ry, name: String(t.name || "A haven").slice(0, 40) }); return out; }
export const havenAt = (save, rx, ry) => (Array.isArray(save?.hometowns?.havens) ? save.hometowns.havens : []).find((t) => t.rx === rx && t.ry === ry) || null;
export function addHaven(save, t) { ensureHometowns(save); const h = save.hometowns, list = Array.isArray(h.havens) ? h.havens : (h.havens = []); if (!Number.isInteger(t?.rx) || !Number.isInteger(t?.ry) || list.some((q) => key(q) === key(t))) return false; list.push({ rx: t.rx, ry: t.ry, name: String(t.name || "A haven").slice(0, 40) }); return true; }
// The name of a place home can be set to (a Listener town or a haven), or null.
export const homePlaceName = (save, rx, ry) => (townAt(save, rx, ry) || havenAt(save, rx, ry))?.name || null;
export const townAt = (save, rx, ry) => (save?.hometowns?.towns || []).find((t) => t.rx === rx && t.ry === ry) || null;
export const homeKey = (save) => save?.hometowns?.home || REFUGE;
export function homeCenter(save) { const [rx, ry] = homeKey(save).split(",").map(Number); return { rx, ry }; }
export function homeName(save) { const c = homeCenter(save); return homePlaceName(save, c.rx, c.ry) || "Ember Refuge"; }
// Ember Refuge or a Listener town, once its Wayglass is lit.
export const homeCandidate = (save, k) => (k === REFUGE || (save?.hometowns?.towns || []).some((t) => key(t) === k) || (Array.isArray(save?.hometowns?.havens) && save.hometowns.havens.some((t) => key(t) === k)));
export function setHome(save, k) {
  ensureHometowns(save);
  if (!homeCandidate(save, k)) return { ok: false, message: "Only Ember Refuge or a town raised where a Listener fell can be home." };
  if (k !== REFUGE && !save.checkpoints?.[k]) return { ok: false, message: "Light that town's Wayglass first." };
  save.hometowns.home = k === REFUGE ? null : k;
  return { ok: true, message: `${homeName(save)} is home now: the Atlas returns you there, and its farm, quarry and lands regrow as you explore.` };
}
