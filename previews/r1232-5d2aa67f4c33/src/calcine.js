// The Calcine's outer quests (Machine Homeworld phase 2; docs/machine-homeworld-story.md, Act 0 and Act I). Slice 1: Quest 1, the
// Tithe Road. A white cart (the Tithe-Wagon) crawls along a road of fired ruts toward Sinter with caged creatures and one caged
// runner, Wick, of the Unfinished. Break the wagon's crane and then the wagon; open Wick's cage; follow him to the slag sluice at
// the foot of the Seam Wall; slip in along the runner's path past two short patrol loops (the awareness zones' first slice: a
// lamplighter's cone, where being seen only starts a fight); reach the hearth in the Saggars, the hidden backwater inside Sinter's
// bounds within sight of the White Mitre, where Dorcas Pyne keeps the fire.
//
// The chain begins once (`save.calcine.begun`): by walking into the Calcine unasked (the first white cart is seen far off) or by
// felling the Machine Queen at `begin.queenMin` or more straight-line (the plates of her crest drift home). Its places are chosen
// then, relative to the Calcine's centre and within `site.keep` sections of it, and pinned in the save; they never move:
// - `site`: the Tithe Road's section, an outer-ring section clear of the Seam Wall, `site.min`..`site.max` from the centre on a
//   seeded bearing, on ground not yet seen where there is any;
// - `sluice`: the wall section nearest that bearing (its mouth on the open side of the wall, found when the section loads);
// - `saggars`: a capital section `saggars.min`..`saggars.max` from the centre nearest that bearing. Every capital section stays
//   sealed to walking (machine-homeworld.ts capitalSealed); the Saggars are reached only by the runner's path from the sluice, and
//   the backwater's own walls (the cooling vaults) keep the living districts out of reach. That is the whole of the runner's path:
//   the sluice and the Saggars, nothing else.
// The Saggars' ground is laid by `applySaggars` over a section no journey has entered before (the capital was sealed), at the
// layout version pinned in the save (`layout`), so a later layout never changes a journey's Saggars.
//
// Pure data, placement and the Saggars' layout (imports only random.ts and machine-homeworld.ts); the game's hooks live in
// calcine-run.ts, the drawings in calcine-render.ts. Balance and text live in the table below.
import { hashSeed } from "./random.js?v=r1232-5d2aa67f4c33";
import { MACHINE_HOMEWORLD, homeworldCentre, homeworldDistance, homeworldZone, wallSides } from "./machine-homeworld.js?v=r1232-5d2aa67f4c33";
import { SLIP_PITS, SLIP_STEPS, SLIP_SLUICE_IDS, SLIP_PITS_LAYOUT } from "./calcine-slip.js?v=r1232-5d2aa67f4c33";
import { PATTERN_STORE, STORE_STEPS, PATTERN_STORE_LAYOUT } from "./calcine-store.js?v=r1232-5d2aa67f4c33";

export const CALCINE = {
  v: 1, // save.calcine's own version
  layout: 1, // the Saggars' layout version (save.calcine.layout pins it per journey)
  title: "The Calcine", // the Journal's heading for the whole chain
  begin: { queenMin: 1000 }, // the Queen's fall opens it only this far out (straight-line, sections)
  site: { min: 7, max: 11, keep: 12 }, // the Tithe Road: sections from the centre (keep: the most any quest place may lie)
  saggars: { min: 1.6, max: 3.4 }, // the Saggars: a capital section this far from the centre
  // the Tithe-Wagon (monster-pack.ts titheWagon): its share of the region's health (1: about a Land Crab's at the Calcine's distance), the crane's breaking point (a share of its
  // health; the crane's moves end there), its two thrall outriders (createCombatant kinds, changed in the Calcine), how far round it
  wagon: { hp: 1, craneBreak: .5, outriders: ["ashenHound", "coilStalker"], ring: 3, cageRing: 2.4 },
  cages: [{ id: "calcine:cage:wick", who: "wick" }, { id: "calcine:cage:0", who: "beast" }, { id: "calcine:cage:1", who: "beast" }],
  sneak: { hearth: 2.6, patrol: "lamplighter" }, // reach within `hearth` tiles of the hearth; the patrols' kind (a lamp cone, ADV.lamp)
  rest: { hp: 1, stamina: 1 }, // the hearth restores these shares
  text: {
    wander: "Far off along a road of fired ruts, a white cart crawls toward the city on wheels taller than a man. Something in one of its cages is shouting.",
    queen: "The Machine Queen falls, but the plates of her crest crack away and drift off, all one way, like leaves on a current. Far out, something is calling them home. Your compass knows the way to the Calcine.",
    begun: "The Tithe Road: a white cart is taking caged creatures back to Sinter. Stop it.",
    road: "The ruts here are fired hard as pots. The white cart stands across them, its crane arm swinging, two changed creatures pacing beside it.",
    crane: "The crane arm buckles and hangs from its pin. The cart can only push now.",
    wagonDown: "The Tithe-Wagon grinds down onto its axles and stops. Its cages rattle.",
    locked: "A red seam seals the cage, pulsing in time with the cart. Stop the cart first.",
    beastFree: "The bar gives. The creature inside shakes itself and lopes off toward the hills, still half its own.",
    beastOpen: "The cage stands open and empty.",
    wickFree: "The bar gives. The runner inside unfolds slowly: a boy with a lamp, porcelain from the left shoulder to the fingertips. \"Wick,\" he says. \"The kiln went out when I was half done. I keep the half that's mine, and I carry the other. Come on. There's a way in they don't watch.\"",
    wickPoint: "Wick points at the city behind the wall. \"That's Sinter. Don't look at it too long from the road. It looks back.\"",
    sluiceShut: "A slag sluice opens at the wall's foot, a low arch black with old glaze. It goes in under the vaults.",
    sluiceWick: "Wick crouches at the sluice's mouth. \"Under the viaduct, then the yard. Two lamps walk it. Keep out of their light and they never know. If they see you, well. Fight, and come on.\"",
    sluiceIn: "You go in under the wall after Wick, through slag-dark and dripping glaze, and come up in a yard of clinker.",
    sneakSeen: "A lamp swings round and finds you. Fight, then. Nothing else is lost.",
    sneakAgain: "Back in the clinker yard. The hearth is up past the stacks, by the white wall.",
    hearth: "Dorcas Pyne looks up from the fire as if she expected you. \"Fire passes over a saggar. That's what they're for. Sit. Wick says you broke the tithe cart.\"",
    quiet: "Wick grins at you over his lamp. \"You walk like one of us now.\"",
    done: "The Saggars: a backwater inside Sinter, under the Mitre's shadow, where the left-behind and the Unfinished live in stacks of old fireclay. A hearth to rest at, and the runner's way out by the sluice.",
    rest: "You sit by the hearth a while. The fire takes the ache out of you.",
    outlet: "You slip back down the sluice and out under the wall into the Calcine.",
    vaults: "The cooling vaults wall the Saggars in. The only way out is the sluice you came by.",
    dorcas: [
      "\"Clay keeps the shape of the last hand on it. Firing only makes it keep it for good. I'd like my boy to have been touched by mine last.\"",
      "\"My son's called Amos. He went to work the far kilns and didn't come back. I don't ask much of anyone. I'll ask you when the time's right.\"",
      "\"Rest while you can. Nothing here is in a hurry except the fire.\"",
    ],
    wick: [
      "\"The Mitre has no stairs on the outside. It never needed anyone to come up.\"",
      "\"The sluice goes out under the wall whenever you want it. Mind the lamps.\"",
      "\"Most of us here were meant to be broken and fired again. We said no. It's quieter than you'd think.\"",
    ],
  },
  names: { quest: "The Tithe Road", wagon: "The Tithe-Wagon", cage: "Tithe cage", wickCage: "Wick's cage", wreck: "The wreck of the Tithe-Wagon", sluice: "The slag sluice", wick: "Wick", dorcas: "Dorcas Pyne", hearth: "The Saggars' hearth", outlet: "The sluice", saggars: "the Saggars" },
};
export const CALCINE_STEPS = ["road", "cages", "sluice", "sneak", "done"];
export const CALCINE_IDS = { wagon: "calcine:wagon", outrider: (i) => `calcine:outrider:${i}`, patrol: (i) => `calcine:patrol:${i}` };
export const isCalcineFoe = (e) => typeof e?.id === "string" && e.id.startsWith("calcine:");

// ---------------------------------------------------------------- the save (additive at schema 14)
// save.calcine = { v, begun, by: "wander" | "queen" | null, layout, bearing, site, sluice, saggars ({ rx, ry } each), quests: { tithe:
// { status: "none" | "open" | "done", step, wagon ({ x, y } once placed), mouth ({ x, y } once found), cages: [opened ids],
// wagonDown, craneBroken, seen } }, talk: { dorcas, wick } }. Junk is normalised; unknown fields are kept. A chain marked begun
// without its pinned places is set back to not begun (it begins again, afresh).
const cell = (p) => p && typeof p === "object" && Number.isInteger(p.rx) && Number.isInteger(p.ry) ? { ...p, rx: p.rx, ry: p.ry } : null;
const spot = (p) => p && typeof p === "object" && Number.isFinite(p.x) && Number.isFinite(p.y) ? { ...p, x: Math.round(p.x), y: Math.round(p.y) } : null;
const count = (n) => Math.max(0, Math.min(1e6, Math.floor(Number(n) || 0)));
export function ensureCalcine(save) {
  if (!save || typeof save !== "object") return null;
  const c = save.calcine && typeof save.calcine === "object" && !Array.isArray(save.calcine) ? save.calcine : (save.calcine = {});
  c.v = CALCINE.v;
  c.site = cell(c.site); c.sluice = cell(c.sluice); c.saggars = cell(c.saggars);
  c.begun = c.begun === true && !!(c.site && c.sluice && c.saggars);
  if (!c.begun) { c.site = null; c.sluice = null; c.saggars = null; }
  c.by = c.begun && ["wander", "queen"].includes(c.by) ? c.by : c.begun ? "wander" : null;
  c.layout = c.begun ? (Number.isInteger(c.layout) && c.layout >= 1 ? c.layout : CALCINE.layout) : null;
  c.bearing = c.begun && Number.isFinite(c.bearing) ? c.bearing : null;
  const qs = c.quests && typeof c.quests === "object" && !Array.isArray(c.quests) ? c.quests : (c.quests = {});
  const t = qs.tithe && typeof qs.tithe === "object" && !Array.isArray(qs.tithe) ? qs.tithe : (qs.tithe = {});
  t.status = c.begun ? (["open", "done"].includes(t.status) ? t.status : "open") : "none";
  t.step = t.status === "done" ? "done" : t.status === "open" ? (CALCINE_STEPS.includes(t.step) && t.step !== "done" ? t.step : "road") : null;
  t.wagon = spot(t.wagon); t.mouth = spot(t.mouth);
  const ids = new Set(CALCINE.cages.map((k) => k.id)); t.cages = Array.isArray(t.cages) ? [...new Set(t.cages.filter((id) => ids.has(id)))] : [];
  t.wagonDown = t.wagonDown === true || ["cages", "sluice", "sneak", "done"].includes(t.step);
  t.craneBroken = t.craneBroken === true || t.wagonDown;
  t.seen = t.seen === true;
  if (["sluice", "sneak", "done"].includes(t.step) && !t.cages.includes(CALCINE.cages[0].id)) t.cages.unshift(CALCINE.cages[0].id); // Wick is out
  const talk = c.talk && typeof c.talk === "object" && !Array.isArray(c.talk) ? c.talk : (c.talk = {});
  talk.dorcas = count(talk.dorcas); talk.wick = count(talk.wick);
  // Quest 2, the Slip Pits (calcine-slip.ts): offered only after the Tithe Road; its quarry pinned when offered (`pits`, `pitsLayout`).
  const sl = qs.slip && typeof qs.slip === "object" && !Array.isArray(qs.slip) ? qs.slip : (qs.slip = {});
  c.pits = t.status === "done" ? cell(c.pits) : null;
  sl.status = c.pits ? (["open", "done"].includes(sl.status) ? sl.status : "open") : "none";
  c.pitsLayout = c.pits ? (Number.isInteger(c.pitsLayout) && c.pitsLayout >= 1 ? c.pitsLayout : SLIP_PITS.layout) : null;
  sl.step = sl.status === "done" ? "done" : sl.status === "open" ? (SLIP_STEPS.includes(sl.step) && sl.step !== "done" ? sl.step : "pits") : null;
  sl.by = sl.status !== "none" && ["dorcas", "wick"].includes(sl.by) ? sl.by : sl.status !== "none" ? "dorcas" : null;
  const ok = new Set(SLIP_SLUICE_IDS); sl.sluices = sl.status === "open" && Array.isArray(sl.sluices) ? [...new Set(sl.sluices.filter((id) => ok.has(id)))] : sl.status === "done" ? [...SLIP_SLUICE_IDS] : [];
  sl.told = sl.status === "done" && sl.told === true;
  // The three ways into Sinter's living districts (docs/machine-homeworld-story.md): recorded as they are won; they open nothing yet.
  const ways = c.ways && typeof c.ways === "object" && !Array.isArray(c.ways) ? c.ways : (c.ways = {});
  ways.gate = ways.gate === true; ways.culvert = ways.culvert === true || sl.status === "done"; ways.roofs = ways.roofs === true;
  // Quest 3, the Pattern Store (calcine-store.ts): offered only after the Slip Pits; its store pinned when offered (`store`,
  // `storeLayout`). Its reward, the Likeness (`likeness`), is Dorcas's to fire once the warden's mould reaches her.
  const mo = qs.mould && typeof qs.mould === "object" && !Array.isArray(qs.mould) ? qs.mould : (qs.mould = {});
  c.store = sl.status === "done" ? cell(c.store) : null;
  mo.status = c.store ? (["open", "done"].includes(mo.status) ? mo.status : "open") : "none";
  c.storeLayout = c.store ? (Number.isInteger(c.storeLayout) && c.storeLayout >= 1 ? c.storeLayout : PATTERN_STORE.layout) : null;
  mo.step = mo.status === "done" ? "done" : mo.status === "open" ? (STORE_STEPS.includes(mo.step) && mo.step !== "done" ? mo.step : "store") : null;
  mo.by = mo.status !== "none" && ["dorcas", "wick"].includes(mo.by) ? mo.by : mo.status !== "none" ? "dorcas" : null;
  mo.seam = mo.status !== "none" && mo.seam === true;
  c.likeness = c.likeness === true || mo.status === "done";
  return c;
}
export const titheOf = (save) => ensureCalcine(save)?.quests?.tithe || null;
export const slipOf = (save) => ensureCalcine(save)?.quests?.slip || null;
export const mouldOf = (save) => ensureCalcine(save)?.quests?.mould || null;
export const calcineBegun = (save) => save?.calcine?.begun === true;

// ---------------------------------------------------------------- where it lies (pure; chosen once, then pinned)
const angleGap = (a, b) => { const d = Math.abs(((a - b) % (Math.PI * 2) + Math.PI * 3) % (Math.PI * 2) - Math.PI); return d; };
// The chain's bearing from the Calcine's centre (radians), by the seed.
export function calcineBearing(seed) { return (hashSeed(`${seed}:calcine:v1:bearing`) % 100003) / 100003 * Math.PI * 2; }
const bearingOf = (seed, rx, ry) => { const c = homeworldCentre(seed); return Math.atan2(ry + .5 - c.ry - .5, rx + .5 - c.rx - .5); };
// Every section round the centre within `R` (bounded: (2R+1)^2, under 700 for R = 12).
function around(seed, R, keep) { const c = homeworldCentre(seed), out = []; for (let y = c.ry - R; y <= c.ry + R; y++) for (let x = c.rx - R; x <= c.rx + R; x++) if (keep(x, y)) out.push({ rx: x, ry: y }); return out; }
const order = (seed, a, key) => (p, q) => (angleGap(bearingOf(seed, p.rx, p.ry), a) - angleGap(bearingOf(seed, q.rx, q.ry), a)) || ((hashSeed(`${seed}:${key}:${p.rx},${p.ry}`) % 9973) - (hashSeed(`${seed}:${key}:${q.rx},${q.ry}`) % 9973));
// The three places. `seen(rx, ry)`: whether the journey has seen that section (the Tithe Road prefers ground not yet seen);
// `avoid(rx, ry)`: a section the game cannot host a quest in (a town). Pure for given inputs.
export function chooseCalcinePlaces(seed, { seen = () => false, avoid = () => false } = {}) {
  const S = CALCINE.site, a = calcineBearing(seed), R = S.keep;
  const road = around(seed, R, (x, y) => { const d = homeworldDistance(seed, x + .5, y + .5); return d >= S.min && d <= S.max && homeworldZone(seed, x, y) === "reach" && !wallSides(seed, x, y) && !avoid(x, y); }).sort(order(seed, a, "calcine:site"));
  const fresh = road.filter((p) => !seen(p.rx, p.ry)), site = fresh[0] || road[0] || null;
  const walls = around(seed, R, (x, y) => { const w = wallSides(seed, x, y); return !!w && (w.north || w.south || w.west || w.east); }).sort(order(seed, a, "calcine:sluice"));
  const G = CALCINE.saggars, cap = around(seed, R, (x, y) => { const d = homeworldDistance(seed, x + .5, y + .5); return homeworldZone(seed, x, y) === "capital" && d >= G.min && d <= G.max; }).sort(order(seed, a, "calcine:saggars"));
  return { bearing: +a.toFixed(5), site, sluice: walls[0] || null, saggars: cap[0] || null };
}

// ---------------------------------------------------------------- the chain's state changes (pure on the save)
// Begin once. Returns true when this call began it.
export function beginCalcine(save, by, opts = {}) {
  const c = ensureCalcine(save); if (!c || c.begun) return false;
  const P = chooseCalcinePlaces(save.seed, opts); if (!P.site || !P.sluice || !P.saggars) return false;
  Object.assign(c, { begun: true, by: by === "queen" ? "queen" : "wander", layout: CALCINE.layout, bearing: P.bearing, site: P.site, sluice: P.sluice, saggars: P.saggars });
  Object.assign(c.quests.tithe, { status: "open", step: "road", wagon: null, mouth: null, cages: [], wagonDown: false, craneBroken: false, seen: false });
  return true;
}
// Move the Tithe Road on to `step` (never back). Returns true when it moved.
export function advanceTithe(save, step) {
  const t = titheOf(save); if (!t || t.status !== "open") return false;
  const from = CALCINE_STEPS.indexOf(t.step), to = CALCINE_STEPS.indexOf(step); if (to <= from) return false;
  t.step = step; if (to >= 1) { t.wagonDown = true; t.craneBroken = true; } if (step === "done") t.status = "done";
  return true;
}
export const titheStep = (save) => (save?.calcine?.begun && save.calcine.quests?.tithe?.step) || null;
// What the compass and the Journal key on (main.ts): every step and pinned spot of the chain's open quests.
export const calcineKey = (save) => { const c = save?.calcine, t = c?.quests?.tithe, s = c?.quests?.slip, m = c?.quests?.mould; return c?.begun ? `${t?.step}:${t?.wagon?.x},${t?.mouth?.x}:${s?.status}:${s?.step}:${c.pits?.rx},${c.pits?.ry}:${m?.status}:${m?.step}:${c.store?.rx},${c.store?.ry}` : ""; };

// ---------------------------------------------------------------- Quest 2, the Slip Pits: where, and its state (pure on the save)
// The quarry's section: on the outer ring `SLIP_PITS.site.min`..`max` from the centre (within the chain's `keep`), clear of the Seam
// Wall, never the Tithe Road's section nor one `avoid` names (a town or a hamlet), nearest the chain's bearing turned by `turn`; on
// ground not yet seen where there is any (its ground is laid when it is first generated: calcine-slip.ts applySlipPits).
function chooseOuter(seed, bearing, S, key, { seen = () => false, avoid = () => false, taken = [] } = {}) {
  const a = (Number.isFinite(bearing) ? bearing : calcineBearing(seed)) + S.turn;
  const all = around(seed, CALCINE.site.keep, (x, y) => { const d = homeworldDistance(seed, x + .5, y + .5); return d >= S.min && d <= S.max && homeworldZone(seed, x, y) === "reach" && !wallSides(seed, x, y) && !avoid(x, y) && !taken.some((p) => isSection(p, x, y)); }).sort(order(seed, a, key));
  return all.find((p) => !seen(p.rx, p.ry)) || all[0] || null;
}
export function chooseSlipPits(seed, bearing, opts = {}) { return chooseOuter(seed, bearing, SLIP_PITS.site, "calcine:pits", opts); }
// Offered (once, by Dorcas or Wick, after the Tithe Road). Returns true when this call offered it.
export function offerSlipPits(save, by, opts = {}) {
  const c = ensureCalcine(save); if (!c?.begun || c.quests.tithe.status !== "done" || c.quests.slip.status !== "none") return false;
  const p = chooseSlipPits(save.seed, c.bearing, { ...opts, taken: [c.site, c.sluice, c.saggars] }); if (!p) return false;
  Object.assign(c, { pits: p, pitsLayout: SLIP_PITS.layout });
  Object.assign(c.quests.slip, { status: "open", step: "pits", by: by === "wick" ? "wick" : "dorcas", sluices: [], told: false });
  return true;
}
// Move the Slip Pits on to `step` (never back). Done records the culvert. Returns true when it moved.
export function advanceSlip(save, step) {
  const s = slipOf(save); if (!s || s.status !== "open") return false;
  const from = SLIP_STEPS.indexOf(s.step), to = SLIP_STEPS.indexOf(step); if (to <= from) return false;
  s.step = step; if (step === "done") { s.status = "done"; s.sluices = [...SLIP_SLUICE_IDS]; save.calcine.ways.culvert = true; }
  return true;
}
export const slipFouled = (save) => save?.calcine?.quests?.slip?.status === "done";

// ---------------------------------------------------------------- Quest 3, the Pattern Store (pure on the save)
// The store's section: as the quarry's (chooseSlipPits), on its own turn of the bearing, never one of the chain's other places.
export function choosePatternStore(seed, bearing, opts = {}) { return chooseOuter(seed, bearing, PATTERN_STORE.site, "calcine:store", opts); }
// Offered (once, by Dorcas or Wick, once the Slip Pits are done). Returns true when this call offered it.
export function offerPatternStore(save, by, opts = {}) {
  const c = ensureCalcine(save); if (!c?.begun || c.quests.slip.status !== "done" || c.quests.mould.status !== "none") return false;
  const p = choosePatternStore(save.seed, c.bearing, { ...opts, taken: [c.site, c.sluice, c.saggars, c.pits] }); if (!p) return false;
  Object.assign(c, { store: p, storeLayout: PATTERN_STORE.layout });
  Object.assign(c.quests.mould, { status: "open", step: "store", by: by === "wick" ? "wick" : "dorcas", seam: false });
  return true;
}
// Move the Pattern Store on to `step` (never back). Done records the Likeness. Returns true when it moved.
export function advanceMould(save, step) {
  const m = mouldOf(save); if (!m || m.status !== "open") return false;
  const from = STORE_STEPS.indexOf(m.step), to = STORE_STEPS.indexOf(step); if (to <= from) return false;
  m.step = step; if (step === "done") { m.status = "done"; save.calcine.likeness = true; }
  return true;
}
// A spot of the store ("keeper", "warden", "empty") in its section's tiles.
export function patternStoreSpot(save, name) { const c = save?.calcine, L = PATTERN_STORE_LAYOUT[c?.storeLayout || PATTERN_STORE.layout] || PATTERN_STORE_LAYOUT[1]; return c?.store && L[name] && Number.isFinite(L[name].x) ? { ...L[name] } : null; }
// A spot of the quarry ("berth", or "sluice:<i>") in its section's tiles.
export function slipPitsSpot(save, name) {
  const c = save?.calcine, L = SLIP_PITS_LAYOUT[c?.pitsLayout || SLIP_PITS.layout] || SLIP_PITS_LAYOUT[1]; if (!c?.pits) return null;
  if (name === "berth") return { ...L.berth }; const m = /^sluice:(\d)$/.exec(name || ""); return m && L.sluices[+m[1]] ? { ...L.sluices[+m[1]] } : null;
}
export const isSection = (p, rx, ry) => !!p && p.rx === rx && p.ry === ry;

// ---------------------------------------------------------------- the compass and the Journal's Leads
// The place the Tithe Road points at now (navigationTargets' guidance shape), or null. In the Saggars the hearth; else, while the
// sneak is under way or done, the sluice (the way in); before that the wagon's section. `here`: { rx, ry } of the Wayfarer.
export function calcineTarget(save, here = null) {
  const c = save?.calcine; if (!c?.begun) return null; const t = c.quests?.tithe, step = t?.step, N = CALCINE.names;
  const at = (p, name, s = null) => p ? { area: "overworld", rx: p.rx, ry: p.ry, ...(s ? { x: s.x, y: s.y } : {}), kind: "guidance", name } : null;
  const slip = c.quests?.slip; if (slip?.status === "open" && c.pits) { // the Slip Pits: from the Saggars, the way out; else the quarry's berth
    if (here && isSection(c.saggars, here.rx, here.ry)) return at(c.saggars, SLIP_PITS.names.outlet, saggarsSpot(save, "outlet"));
    return at(c.pits, slip.step === "pits" ? SLIP_PITS.names.quest : SLIP_PITS.names.levigator, slipPitsSpot(save, "berth")); }
  const mould = c.quests?.mould; if (mould?.status === "open" && c.store) { const M = PATTERN_STORE.names, inSag = here && isSection(c.saggars, here.rx, here.ry);
    if (mould.step === "home") return inSag ? at(c.saggars, M.dorcas, saggarsSpot(save, "dorcas")) : at(c.sluice, M.sluice, t?.mouth); // the mould to Dorcas: in by the sluice
    if (inSag) return at(c.saggars, M.outlet, saggarsSpot(save, "outlet"));
    return at(c.store, mould.step === "take" ? M.warden : mould.step === "keeper" ? M.keeper : M.quest, patternStoreSpot(save, mould.step === "take" ? "warden" : "keeper")); }
  if (step === "road" || step === "cages") return at(c.site, step === "road" ? N.wagon : N.wickCage, t.wagon);
  if (step === "sluice") return at(c.sluice, N.sluice, t.mouth);
  if ((step === "sneak" || step === "done") && here && isSection(c.saggars, here.rx, here.ry)) return at(c.saggars, N.hearth, saggarsSpot(save, "hearth"));
  return at(c.sluice, step === "done" ? N.saggars : N.sluice, t.mouth);
}
export function calcineLead(save) {
  const c = save?.calcine; if (!c?.begun) return null; const t = c.quests?.tithe, N = CALCINE.names, target = calcineTarget(save);
  const slip = c.quests?.slip; if (slip?.status === "open") { const P = SLIP_PITS.names;
    const detail = { pits: "Slip out by the sluice and find the Slip Pits on the reach. Foul the white slip Sinter is cast from.", levigator: "The Levigator stirs the meres. Break its four sluices and stop it; never step on the white slip." }[slip.step] || "";
    return { title: P.quest, detail, at: target, follow: { kind: "quest", id: "calcine", name: P.quest } }; }
  const mould = c.quests?.mould; if (mould?.status === "open") { const M = PATTERN_STORE.names;
    const detail = { store: "Slip out by the sluice and find the Pattern Store on the reach. Take a warden's mould for Dorcas.", keeper: "The Mould-Keeper walks the store's middle aisle, pressing copies of you from wet clay. Bring it down; the copies crumble at a touch.", take: "The Keeper is down. Take the warden's mould from its peg.", home: "Take the warden's mould back to Dorcas at the Saggars, in by the slag sluice." }[mould.step] || "";
    return { title: M.quest, detail, at: target, follow: { kind: "quest", id: "calcine", name: M.quest } }; }
  const detail = { road: "A white cart on the ruts is taking caged creatures to Sinter. Stop it: break the crane, then the cart.", cages: "The cart is down. Open the cages; one holds a runner.", sluice: "Follow Wick to the slag sluice at the foot of the Seam Wall.", sneak: "Slip in along the runner's path, past the lamps, to the hearth in the Saggars.", done: "The Saggars: Dorcas's hearth inside Sinter. The way in is the slag sluice." }[t?.step] || "";
  return { title: t?.status === "done" ? "The Saggars" : N.quest, detail, at: target, follow: { kind: "quest", id: "calcine", name: t?.status === "done" ? "The Saggars" : N.quest } };
}

// ---------------------------------------------------------------- the Saggars' ground (layout 1)
// A walled pocket inside Sinter's bounds: the cooling vaults' wall round every side (`sutureWall`, two tiles deep, so no crossing),
// the White Mitre on the skyline over the inward wall, stacks of discarded saggars (`saggarStack`: single blocked tiles the views
// draw as stacked fireclay boxes) in lanes, a court of smooth porcelain round the hearth, and below a dividing line of stacks the
// clinker yard (`clinkerYard`) the runner's path crosses from the sluice's outlet, walked by two patrols on short loops. Laid in
// a canonical frame whose outward side (toward the Calcine) is south, then turned to the section's own outward side.
export const SAGGARS_LAYOUT = {
  1: {
    wall: 2, // the vaults' depth round every side
    court: [9, 8, 22, 10], // x0, y0, x1, y1 (porcelainCourt)
    yard: 17, // rows from here down are clinker
    stacks: [[3, 3, 5, 4], [7, 3, 11, 4], [20, 3, 24, 4], [26, 3, 28, 4], [3, 7, 4, 11], [9, 7, 12, 7], [19, 7, 22, 7], [9, 11, 12, 11], [19, 11, 22, 11], [26, 7, 28, 11], [6, 13, 13, 13], [18, 13, 28, 13],
      [5, 16, 29, 16], // the dividing line (the gap at x 2..4 is the runner's path)
      [9, 24, 10, 25], [13, 20, 14, 20], [20, 24, 21, 26], [24, 19, 25, 19]], // the yard's cover
    hearth: { x: 15, y: 9 }, dorcas: { x: 13, y: 9 }, wick: { x: 17, y: 10 }, outlet: { x: 16, y: 29 },
    patrols: [[{ x: 3, y: 21 }, { x: 11, y: 21 }], [{ x: 19, y: 18 }, { x: 27, y: 18 }, { x: 27, y: 22 }, { x: 19, y: 22 }]],
    mitre: { x: 16, form: "bishop", r: 1.7, h: 9.5 },
  },
};
// Which side of the Saggars' section faces out (toward the Calcine): the dominant axis from the centre.
export function saggarsOutward(seed, rx, ry) { const c = homeworldCentre(seed), dx = rx - c.rx, dy = ry - c.ry; return Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "east" : "west") : (dy >= 0 ? "south" : "north"); }
const INWARD = { south: "north", north: "south", east: "west", west: "east" };
// Canonical (outward south) to the section's own tiles.
export function saggarsTurn(side, x, y) { return side === "north" ? { x: 31 - x, y: 31 - y } : side === "east" ? { x: y, y: 31 - x } : side === "west" ? { x: 31 - y, y: x } : { x, y }; }
// A named spot of the Saggars ("hearth", "dorcas", "wick", "outlet") in its own section's tiles.
export function saggarsSpot(save, name) { const c = save?.calcine, L = SAGGARS_LAYOUT[c?.layout || CALCINE.layout] || SAGGARS_LAYOUT[1], p = L[name]; if (!p || !c?.saggars) return null; return saggarsTurn(saggarsOutward(save.seed, c.saggars.rx, c.saggars.ry), p.x, p.y); }
// The generation step (game.ts sectionTerrainSteps): present only on the Saggars' own section of a begun chain.
export function saggarsStep(save, rx, ry) {
  const c = save?.calcine; if (!c?.begun || !isSection(c.saggars, rx, ry)) return null;
  return { saggars: { layout: c.layout || CALCINE.layout } };
}
// Lay the Saggars over a section's generated map (in place). Every tile is laid afresh; the map's objects and spawns are cleared
// (calcine-run.ts lays its folk, its hearth and its patrols when the section loads). Returns map.saggars.
export function applySaggars(map, seed, rx, ry, step) {
  const L = SAGGARS_LAYOUT[step?.layout] || SAGGARS_LAYOUT[1], side = saggarsOutward(seed, rx, ry), T = map.tiles, K = MACHINE_HOMEWORLD;
  const at = (x, y) => T[y * 32 + x];
  const canon = new Array(1024);
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
    let kind = y >= L.yard ? "clinkerYard" : "porcelainPlate";
    if (x >= L.court[0] && x <= L.court[2] && y >= L.court[1] && y <= L.court[3]) kind = "porcelainCourt";
    canon[y * 32 + x] = kind;
  }
  for (const [x0, y0, x1, y1] of L.stacks) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) canon[y * 32 + x] = "saggarStack";
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) if (x < L.wall || y < L.wall || x > 31 - L.wall || y > 31 - L.wall) canon[y * 32 + x] = "sutureWall";
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
    const p = saggarsTurn(side, x, y), t = at(p.x, p.y), kind = canon[y * 32 + x], detail = hashSeed(`${seed}:saggars:${rx},${ry}:${p.x},${p.y}`) % 997;
    for (const k of Object.keys(t)) if (k !== "x" && k !== "y") delete t[k];
    Object.assign(t, { kind, landscape: K.id, elev: kind === "sutureWall" ? K.wall.levels : 0, detail, blocked: kind === "sutureWall" || kind === "saggarStack" });
    if (kind === "sutureWall") t.mhPart = "wall";
    if (kind === "saggarStack") { t.mhPlant = true; t.mhPart = "plant"; }
  }
  { const m = L.mitre, p = saggarsTurn(side, m.x, 0); at(p.x, p.y).mhSky = { side: INWARD[side], form: m.form, r: m.r, h: m.h, seed: hashSeed(`${seed}:saggars:mitre`) % 9973 }; }
  map.objects = []; map.enemySpawns = [];
  const spots = {}; for (const k of ["hearth", "dorcas", "wick", "outlet"]) spots[k] = saggarsTurn(side, L[k].x, L[k].y);
  map.saggars = { v: 1, layout: step?.layout || 1, outward: side, ...spots, patrols: L.patrols.map((loop) => loop.map((q) => saggarsTurn(side, q.x, q.y))) };
  return map.saggars;
}
