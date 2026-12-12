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
import { hashSeed } from "./random.js?v=r1262-3a1d02e150f8";
import { MACHINE_HOMEWORLD, homeworldCentre, homeworldDistance, homeworldZone, wallSides } from "./machine-homeworld.js?v=r1262-3a1d02e150f8";
import { SLIP_PITS, SLIP_STEPS, SLIP_SLUICE_IDS, SLIP_PITS_LAYOUT } from "./calcine-slip.js?v=r1262-3a1d02e150f8";
import { PATTERN_STORE, STORE_STEPS, PATTERN_STORE_LAYOUT } from "./calcine-store.js?v=r1262-3a1d02e150f8";
import { SIGNAL_PYLONS, PYLON_STEPS, PYLON_LENS_IDS, SIGNAL_PYLONS_LAYOUT, pylonPlan } from "./calcine-pylons.js?v=r1262-3a1d02e150f8";
import { THE_SECONDS, SECONDS_STEPS, SECONDS_ITEM_IDS, SECONDS_LAYOUT } from "./calcine-seconds.js?v=r1262-3a1d02e150f8";
import { TOLLHOUSE, TOLL_STEPS, TOLLHOUSE_LAYOUT } from "./calcine-tollhouse.js?v=r1262-3a1d02e150f8";
import { SINTER, chooseSinterEntry, sinterDistrict, walkableDistrict, sinterPin, kilnDoor, bridgeSection, kilnWalkable } from "./sinter.js?v=r1262-3a1d02e150f8";
import { SINTER_HEART } from "./sinter-heart.js?v=r1262-3a1d02e150f8";
import { ensureMitre, mitreTarget, mitreLeadLine } from "./mitre.js?v=r1262-3a1d02e150f8"; // the White Mitre (phase 4a)
import { isMitreSection } from "./sinter.js?v=r1262-3a1d02e150f8";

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
  // The outer quests after the Tithe Road (Tim, 2026-12-11: taken in any order, several open at once): Dorcas and Wick offer the next
  // one not yet taken, one a talk, in this order. With all of them done, Dorcas turns the chain toward Sinter (`text.handoff`, once).
  outer: ["slip", "mould", "pylons", "seconds", "toll"],
  // The Likeness (the Pattern Store's reward; Tim, 2026-12-11: "shows as a mask on the Wayfarer and lowers Sinter patrol awareness
  // once the city exists"): a story skin worn from the Wardrobe's Armour row (cosmetics.ts COSMETIC_GIFTS, `skin`). `zone` and `cone`:
  // the shares a patrol's near circle and forward cone keep while it is worn (docs/machine-homeworld-story.md's first draft). Read by
  // likenessAwareness (Sinter's patrols, kestrels and sentinels; the gate's checkpoint). Phase 3b: it breaks on the Wayfarer's first blow
  // that lands and re-forms `reform` seconds of play later (save.calcine.likenessCrack: the play-second it broke; Tim 2026-12-11).
  likeness: { skin: "likeness:armour", zone: .6, cone: .6, reform: 40 },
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
    // every outer quest done (Dorcas, once): the chain's turn toward Sinter (recorded; Sinter's living districts are the next slice)
    handoff: "Dorcas puts the clay down and wipes her hands, slowly, a finger at a time. \"That's all that can be done from out here. You've ways in now, and friends to hold the doors, and a face they'll take for one of their own. Amos is in there somewhere, in the old quarter where the houses are. When you're ready, go and find him.\"",
    handoffRecord: "The Calcine: every outer quest done. Sinter waits beyond the backwater. Amos is somewhere in the old quarter, where the houses are.",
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
  // Quest 3, the Pattern Store (calcine-store.ts): offered once the Tithe Road is done (any order since slice 4; r1231 offered it after
  // the Slip Pits, and a store pinned then stays); its store pinned when offered (`store`, `storeLayout`). Its reward, the Likeness
  // (`likeness`), is Dorcas's to fire once the warden's mould reaches her: a story skin, owned from then (ensured here for a journey
  // that fired it before the skin existed; the Wardrobe's normalising keeps it).
  const mo = qs.mould && typeof qs.mould === "object" && !Array.isArray(qs.mould) ? qs.mould : (qs.mould = {});
  c.store = t.status === "done" ? cell(c.store) : null;
  mo.status = c.store ? (["open", "done"].includes(mo.status) ? mo.status : "open") : "none";
  c.storeLayout = c.store ? (Number.isInteger(c.storeLayout) && c.storeLayout >= 1 ? c.storeLayout : PATTERN_STORE.layout) : null;
  mo.step = mo.status === "done" ? "done" : mo.status === "open" ? (STORE_STEPS.includes(mo.step) && mo.step !== "done" ? mo.step : "store") : null;
  mo.by = mo.status !== "none" && ["dorcas", "wick"].includes(mo.by) ? mo.by : mo.status !== "none" ? "dorcas" : null;
  mo.seam = mo.status !== "none" && mo.seam === true;
  c.likeness = c.likeness === true || mo.status === "done";
  if (c.likeness) ownLikeness(save);
  c.likenessCrack = c.likeness && Number.isFinite(c.likenessCrack) && c.likenessCrack >= 0 ? c.likenessCrack : null; // phase 3b: broken at this play-second
  // Quest 4, the Signal Pylons (calcine-pylons.ts): offered once the Tithe Road is done; its yard pinned when offered (`pylons`,
  // `pylonsLayout`). `lenses`: the lenses turned; `linesman`: "none" (not yet on its crown), "up" (laid there: it comes back as the
  // snapshot kept it, wherever the Wayfarer stands) or "down". Done records the roofs.
  const py = qs.pylons && typeof qs.pylons === "object" && !Array.isArray(qs.pylons) ? qs.pylons : (qs.pylons = {});
  c.pylons = t.status === "done" ? cell(c.pylons) : null;
  py.status = c.pylons ? (["open", "done"].includes(py.status) ? py.status : "open") : "none";
  c.pylonsLayout = c.pylons ? (Number.isInteger(c.pylonsLayout) && c.pylonsLayout >= 1 ? c.pylonsLayout : SIGNAL_PYLONS.layout) : null;
  py.step = py.status === "done" ? "done" : py.status === "open" ? (PYLON_STEPS.includes(py.step) && py.step !== "done" ? py.step : "pylons") : null;
  py.by = py.status !== "none" && ["dorcas", "wick"].includes(py.by) ? py.by : py.status !== "none" ? "dorcas" : null;
  const lens = new Set(PYLON_LENS_IDS); py.lenses = py.status === "done" ? [...PYLON_LENS_IDS] : py.status === "open" && Array.isArray(py.lenses) ? [...new Set(py.lenses.filter((id) => lens.has(id)))] : [];
  py.linesman = py.status === "done" ? "down" : py.status === "open" && ["up", "down"].includes(py.linesman) ? py.linesman : "none";
  if (py.lenses.includes(PYLON_LENS_IDS[2]) && py.linesman !== "down") py.lenses = py.lenses.filter((id) => id !== PYLON_LENS_IDS[2]); // the tall lens turns only past the Linesman
  py.told = py.status === "done" && py.told === true;
  ways.roofs = ways.roofs || py.status === "done";
  // Quest 5, the Seconds (calcine-seconds.ts): offered once the Tithe Road is done; its vault pinned when offered (`seconds`,
  // `secondsLayout`). `taken`: the seconds carried off; `finisher`: whether the Finisher is down. Home (both done) carries them to Wick;
  // done records the allies (`allies`).
  const se = qs.seconds && typeof qs.seconds === "object" && !Array.isArray(qs.seconds) ? qs.seconds : (qs.seconds = {});
  c.seconds = t.status === "done" ? cell(c.seconds) : null;
  se.status = c.seconds ? (["open", "done"].includes(se.status) ? se.status : "open") : "none";
  c.secondsLayout = c.seconds ? (Number.isInteger(c.secondsLayout) && c.secondsLayout >= 1 ? c.secondsLayout : THE_SECONDS.layout) : null;
  se.step = se.status === "done" ? "done" : se.status === "open" ? (SECONDS_STEPS.includes(se.step) && se.step !== "done" ? se.step : "vault") : null;
  se.by = se.status !== "none" && ["dorcas", "wick"].includes(se.by) ? se.by : se.status !== "none" ? "dorcas" : null;
  const items = new Set(SECONDS_ITEM_IDS); se.taken = se.status === "done" || se.step === "home" ? [...SECONDS_ITEM_IDS] : se.status === "open" && Array.isArray(se.taken) ? [...new Set(se.taken.filter((id) => items.has(id)))] : [];
  se.finisher = se.status === "done" || se.step === "home" || (se.status === "open" && se.finisher === true);
  se.told = se.status === "done" && se.told === true;
  c.allies = c.allies === true || se.status === "done";
  // Quest 6, the Tollhouse (calcine-tollhouse.ts): offered once the Tithe Road is done; its gatehouse pinned when offered (`toll`,
  // `tollLayout`). Done records the gate.
  const to = qs.toll && typeof qs.toll === "object" && !Array.isArray(qs.toll) ? qs.toll : (qs.toll = {});
  c.toll = t.status === "done" ? cell(c.toll) : null;
  to.status = c.toll ? (["open", "done"].includes(to.status) ? to.status : "open") : "none";
  c.tollLayout = c.toll ? (Number.isInteger(c.tollLayout) && c.tollLayout >= 1 ? c.tollLayout : TOLLHOUSE.layout) : null;
  to.step = to.status === "done" ? "done" : to.status === "open" ? (TOLL_STEPS.includes(to.step) && to.step !== "done" ? to.step : "toll") : null;
  to.by = to.status !== "none" && ["dorcas", "wick"].includes(to.by) ? to.by : to.status !== "none" ? "dorcas" : null;
  to.told = to.status === "done" && to.told === true;
  ways.gate = ways.gate || to.status === "done";
  // Every outer quest done: Dorcas's word toward Sinter, said once (`handoff`).
  c.handoff = c.handoff === true && outerDone(c);
  // Sinter (sinter.ts; phase 3a): open once the journey holds any way in. `layout` pinned then; `entries`: each way's crossing, pinned
  // once the way is recorded ({ outer, inner, side } and the spots `out` (outside) and `at` (inside) once found); `entered`, `by`: the
  // first way walked in by; `alarm`: each district's { level, at } (play-seconds; sinter-watch.ts alarmLevel); `spotted`: ever seen;
  // `rf`: reinforcements made (their ids); `told`: Wick's and Dorcas's words after. Phase 3b: `gallery`, `assay` (pinned sections, `fresh`
  // when unseen), `child`, `face`, `assayer` ("waiting" | "down"), `weights` (on each pan), `seal`, `kiln` (the Kiln Door's landing
  // inside, once found), `bridge` (the Mitre's foot reached).
  ensureSinter(c, save.seed, save);
  ensureMitre(c); // phase 4a: the White Mitre, once the bridge's top is reached (mitre.ts: `mitre`)
  return c;
}
export const sinterOpen = (c) => !!c?.begun && !!(c.ways?.gate || c.ways?.culvert || c.ways?.roofs);
function ensureSinter(c, seed, save = null) {
  const s = c.sinter && typeof c.sinter === "object" && !Array.isArray(c.sinter) ? c.sinter : (c.sinter = {});
  const open = sinterOpen(c);
  s.layout = open ? (Number.isInteger(s.layout) && s.layout >= 1 ? s.layout : SINTER.layout) : null;
  s.entered = open && s.entered === true; s.by = s.entered && Object.keys(SINTER.ways).includes(s.by) ? s.by : null;
  const en = s.entries && typeof s.entries === "object" && !Array.isArray(s.entries) ? s.entries : (s.entries = {});
  const entry = (e) => { if (!e || typeof e !== "object" || Array.isArray(e)) return null; const outer = cell(e.outer), inner = cell(e.inner); if (!outer || !inner || !["north", "south", "west", "east"].includes(e.side)) return null; return { ...e, outer, inner, side: e.side, out: spot(e.out), at: spot(e.at) }; };
  for (const w of Object.keys(SINTER.ways)) {
    en[w] = c.begun && c.ways?.[w] ? entry(en[w]) : null;
    if (c.begun && c.ways?.[w] && !en[w]) {
      const taken = [c.sluice, c.saggars, ...Object.keys(SINTER.ways).filter((k) => k !== w && en[k]).flatMap((k) => [en[k].outer, en[k].inner])].filter(Boolean);
      const e = chooseSinterEntry(seed, c.bearing, w, { taken, saggars: c.saggars, pylons: c.pylons }); en[w] = e ? { ...e, out: null, at: null } : null;
    }
  }
  const al = s.alarm && typeof s.alarm === "object" && !Array.isArray(s.alarm) ? s.alarm : {}; s.alarm = {};
  for (const d of [...SINTER.walkable, "kiln"]) { const a = al[d]; const lv = Math.max(0, Math.min(SINTER.alarm.max, Math.floor(Number(a?.level) || 0))); if (open && lv) s.alarm[d] = { level: lv, at: Math.max(0, Number(a.at) || 0) }; }
  s.spotted = open && s.spotted === true; s.rf = open ? count(s.rf) : 0;
  const told = s.told && typeof s.told === "object" && !Array.isArray(s.told) ? s.told : (s.told = {}); told.quiet = s.entered && told.quiet === true; told.dorcas = s.entered && told.dorcas === true;
  // phase 3b: the story goals inside, in order (sinter-heart.ts)
  const seen = (x, y) => !!save?.atlas?.[`${x},${y}`], pin = (p, d) => { const q = cell(p); return q ? { ...q, fresh: q.fresh === true } : sinterPin(seed, c.bearing, d, c.saggars, seen); };
  s.gallery = open ? pin(s.gallery, "kept") : null; s.assay = open ? pin(s.assay, "assay") : null;
  s.child = s.entered && s.child === true; s.face = s.entered && s.face === true;
  s.assayer = s.face && ["waiting", "down"].includes(s.assayer) ? s.assayer : s.face ? "waiting" : null; s.met = s.face && s.met === true;
  const wt = Array.isArray(s.weights) ? s.weights : []; s.weights = s.assayer === "waiting" ? [0, 1].map((i) => Math.max(0, Math.min(SINTER_HEART.assayer.cap, Math.floor(Number(wt[i]) || 0)))) : [0, 0];
  if (s.weights[0] + s.weights[1] > SINTER_HEART.assayer.cap) s.weights[1] = SINTER_HEART.assayer.cap - s.weights[0];
  s.seal = s.face && s.assayer === "down" && s.seal === true; s.kiln = s.seal ? spot(s.kiln) : null; s.bridge = s.seal && s.bridge === true;
  told.face = s.face && told.face === true; told.seal = s.seal && told.seal === true; told.bridge = s.bridge && told.bridge === true;
  return s;
}
export const sinterOf = (save) => ensureCalcine(save)?.sinter || null;
export const titheOf = (save) => ensureCalcine(save)?.quests?.tithe || null;
export const slipOf = (save) => ensureCalcine(save)?.quests?.slip || null;
export const mouldOf = (save) => ensureCalcine(save)?.quests?.mould || null;
export const pylonsOf = (save) => ensureCalcine(save)?.quests?.pylons || null;
export const secondsOf = (save) => ensureCalcine(save)?.quests?.seconds || null;
export const tollOf = (save) => ensureCalcine(save)?.quests?.toll || null;
// Whether every outer quest is done (the chain then turns toward Sinter).
export const outerDone = (c) => !!c?.begun && c.quests?.tithe?.status === "done" && CALCINE.outer.every((q) => c.quests?.[q]?.status === "done");
// The Likeness as a story skin (cosmetics.ts COSMETIC_GIFTS 'likeness:armour'): owned from the firing on. Written straight into the
// Wardrobe's record (made as cosmetics.ts makes it: owned, worn, caches; ensureCosmetics normalises it after), so this module stays
// free of the cosmetics module. Never worn here: only the firing puts it on (calcine-run.ts fireLikeness).
function ownLikeness(save) {
  const id = CALCINE.likeness.skin, w = save.wayfarer && typeof save.wayfarer === "object" && !Array.isArray(save.wayfarer) ? save.wayfarer : (save.wayfarer = {});
  const c = w.cosmetics && typeof w.cosmetics === "object" && !Array.isArray(w.cosmetics) ? w.cosmetics : (w.cosmetics = { owned: [], worn: {}, caches: {} });
  if (!Array.isArray(c.owned)) c.owned = []; if (!c.worn || typeof c.worn !== "object") c.worn = {}; if (!c.caches || typeof c.caches !== "object") c.caches = {};
  if (!c.owned.includes(id)) c.owned.push(id);
}
// Whether the Likeness is worn now (the Wardrobe's Armour row), and the shares a patrol's zones keep for it (1, 1 when not worn).
// The hook Sinter's patrols will read (phase 2); nothing reads it yet.
export const likenessWorn = (save) => save?.wayfarer?.cosmetics?.worn?.armour === CALCINE.likeness.skin && save?.calcine?.likeness === true;
// Phase 3b: broken by a blow and not yet re-formed (`likenessCrack` play-seconds ago, under `reform`).
export const likenessCracked = (save) => { const k = save?.calcine?.likenessCrack; return Number.isFinite(k) && (Number(save.playSeconds) || 0) - k < CALCINE.likeness.reform; };
// Worn and whole: what the watchers read.
export const likenessActive = (save) => likenessWorn(save) && !likenessCracked(save);
// How far the broken Likeness has re-formed (0 just broken .. 1 whole), or null when it is not broken or not worn (the drawing's).
export function likenessMending(save) { const k = save?.calcine?.likenessCrack; if (!Number.isFinite(k) || !likenessWorn(save)) return null; const f = ((Number(save.playSeconds) || 0) - k) / CALCINE.likeness.reform; return f >= 1 ? null : Math.max(0, f); }
const NO_SHRINK = Object.freeze({ zone: 1, cone: 1 }), SHRINK = Object.freeze({ zone: CALCINE.likeness.zone, cone: CALCINE.likeness.cone });
export const likenessAwareness = (save) => likenessActive(save) ? SHRINK : NO_SHRINK;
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
export const calcineKey = (save) => { const c = save?.calcine, t = c?.quests?.tithe, s = c?.quests?.slip, m = c?.quests?.mould, p = c?.quests?.pylons, e = c?.quests?.seconds, o = c?.quests?.toll; return c?.begun ? `${t?.step}:${t?.wagon?.x},${t?.mouth?.x}:${s?.status}:${s?.step}:${c.pits?.rx},${c.pits?.ry}:${m?.status}:${m?.step}:${c.store?.rx},${c.store?.ry}:${p?.status}:${p?.step}:${p?.lenses?.length}:${p?.linesman}:${c.pylons?.rx},${c.pylons?.ry}:${e?.status}:${e?.step}:${e?.taken?.length}:${e?.finisher}:${c.seconds?.rx},${c.seconds?.ry}:${o?.status}:${o?.step}:${c.toll?.rx},${c.toll?.ry}:${c.handoff}:${c.sinter?.entered}:${c.sinter?.child}${c.sinter?.face}${c.sinter?.assayer}${c.sinter?.seal}${c.sinter?.bridge}:${["gate", "culvert", "roofs"].map((w) => c.sinter?.entries?.[w]?.out?.x ?? (c.sinter?.entries?.[w] ? "+" : "")).join(",")}:${save?.guidance?.follow?.id || ""}${c.mitre?.entered ? `:mitre:${c.mitre.floor}:${["glazier", "concord", "ligature"].map((k) => c.mitre.generals?.[k] ? 1 : 0).join("")}${c.mitre.leaf ? 1 : 0}${c.mitre.stair ? 1 : 0}` : ""}` : ""; };

// ---------------------------------------------------------------- Quest 2, the Slip Pits: where, and its state (pure on the save)
// The quarry's section: on the outer ring `SLIP_PITS.site.min`..`max` from the centre (within the chain's `keep`), clear of the Seam
// Wall, never the Tithe Road's section nor one `avoid` names (a town or a hamlet), nearest the chain's bearing turned by `turn`; on
// ground not yet seen where there is any (its ground is laid when it is first generated: calcine-slip.ts applySlipPits).
function chooseOuter(seed, bearing, S, key, { seen = () => false, avoid = () => false, taken = [] } = {}) {
  const a = (Number.isFinite(bearing) ? bearing : calcineBearing(seed)) + S.turn;
  const all = around(seed, CALCINE.site.keep, (x, y) => { const d = homeworldDistance(seed, x + .5, y + .5); return d >= S.min && d <= S.max && homeworldZone(seed, x, y) === "reach" && !wallSides(seed, x, y) && !avoid(x, y) && !taken.some((p) => isSection(p, x, y)); }).sort(order(seed, a, key));
  return all.find((p) => !seen(p.rx, p.ry)) || all[0] || null;
}
// Every place of the chain pinned so far (a new place is never one of them).
const takenPlaces = (c) => [c.site, c.sluice, c.saggars, c.pits, c.store, c.pylons, c.seconds, c.toll].filter(Boolean);
export function chooseSlipPits(seed, bearing, opts = {}) { return chooseOuter(seed, bearing, SLIP_PITS.site, "calcine:pits", opts); }
// Offered (once, by Dorcas or Wick, after the Tithe Road). Returns true when this call offered it.
export function offerSlipPits(save, by, opts = {}) {
  const c = ensureCalcine(save); if (!c?.begun || c.quests.tithe.status !== "done" || c.quests.slip.status !== "none") return false;
  const p = chooseSlipPits(save.seed, c.bearing, { ...opts, taken: takenPlaces(c) }); if (!p) return false;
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
  const c = ensureCalcine(save); if (!c?.begun || c.quests.tithe.status !== "done" || c.quests.mould.status !== "none") return false;
  const p = choosePatternStore(save.seed, c.bearing, { ...opts, taken: takenPlaces(c) }); if (!p) return false;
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
// ---------------------------------------------------------------- Quest 4, the Signal Pylons (pure on the save)
// The yard's section: as the quarry's, on its own turn of the bearing, never one of the chain's other places.
export function chooseSignalPylons(seed, bearing, opts = {}) { return chooseOuter(seed, bearing, SIGNAL_PYLONS.site, "calcine:pylons", opts); }
// Offered (once, by Dorcas or Wick, once the Tithe Road is done). Returns true when this call offered it.
export function offerSignalPylons(save, by, opts = {}) {
  const c = ensureCalcine(save); if (!c?.begun || c.quests.tithe.status !== "done" || c.quests.pylons.status !== "none") return false;
  const p = chooseSignalPylons(save.seed, c.bearing, { ...opts, taken: takenPlaces(c) }); if (!p) return false;
  Object.assign(c, { pylons: p, pylonsLayout: SIGNAL_PYLONS.layout });
  Object.assign(c.quests.pylons, { status: "open", step: "pylons", by: by === "wick" ? "wick" : "dorcas", lenses: [], linesman: "none", told: false });
  return true;
}
// Move the Signal Pylons on to `step` (never back). Done turns every lens and records the roofs. Returns true when it moved.
export function advancePylons(save, step) {
  const p = pylonsOf(save); if (!p || p.status !== "open") return false;
  const from = PYLON_STEPS.indexOf(p.step), to = PYLON_STEPS.indexOf(step); if (to <= from) return false;
  p.step = step; if (step === "done") { p.status = "done"; p.lenses = [...PYLON_LENS_IDS]; p.linesman = "down"; save.calcine.ways.roofs = true; }
  return true;
}
// ---------------------------------------------------------------- Quest 5, the Seconds (pure on the save)
// The vault's section: as the quarry's, on its own turn of the bearing, never one of the chain's other places.
export function chooseSecondsVault(seed, bearing, opts = {}) { return chooseOuter(seed, bearing, THE_SECONDS.site, "calcine:seconds", opts); }
// Offered (once, by Dorcas or Wick, once the Tithe Road is done). Returns true when this call offered it.
export function offerSeconds(save, by, opts = {}) {
  const c = ensureCalcine(save); if (!c?.begun || c.quests.tithe.status !== "done" || c.quests.seconds.status !== "none") return false;
  const p = chooseSecondsVault(save.seed, c.bearing, { ...opts, taken: takenPlaces(c) }); if (!p) return false;
  Object.assign(c, { seconds: p, secondsLayout: THE_SECONDS.layout });
  Object.assign(c.quests.seconds, { status: "open", step: "vault", by: by === "wick" ? "wick" : "dorcas", taken: [], finisher: false, told: false });
  return true;
}
// Move the Seconds on to `step` (never back). Home and done mean every second taken and the Finisher down; done records the allies.
export function advanceSeconds(save, step) {
  const q = secondsOf(save); if (!q || q.status !== "open") return false;
  const from = SECONDS_STEPS.indexOf(q.step), to = SECONDS_STEPS.indexOf(step); if (to <= from) return false;
  q.step = step; if (to >= 2) { q.taken = [...SECONDS_ITEM_IDS]; q.finisher = true; } if (step === "done") { q.status = "done"; save.calcine.allies = true; }
  return true;
}
// A spot of the vault ("finisher", "second:<i>", "half:<i>") in its section's tiles.
export function secondsSpot(save, name) {
  const c = save?.calcine, L = SECONDS_LAYOUT[c?.secondsLayout || THE_SECONDS.layout] || SECONDS_LAYOUT[1]; if (!c?.seconds) return null;
  if (name === "finisher") return { ...L.finisher }; const m = /^(second|half):(\d)$/.exec(name || ""); const list = m && (m[1] === "second" ? L.seconds : L.halves); return list && list[+m[2]] ? { ...list[+m[2]] } : null;
}
// ---------------------------------------------------------------- Quest 6, the Tollhouse (pure on the save)
// The gatehouse's section: as the quarry's, on its own turn of the bearing, never one of the chain's other places.
export function chooseTollhouse(seed, bearing, opts = {}) { return chooseOuter(seed, bearing, TOLLHOUSE.site, "calcine:toll", opts); }
// Offered (once, by Dorcas or Wick, once the Tithe Road is done). Returns true when this call offered it.
export function offerTollhouse(save, by, opts = {}) {
  const c = ensureCalcine(save); if (!c?.begun || c.quests.tithe.status !== "done" || c.quests.toll.status !== "none") return false;
  const p = chooseTollhouse(save.seed, c.bearing, { ...opts, taken: takenPlaces(c) }); if (!p) return false;
  Object.assign(c, { toll: p, tollLayout: TOLLHOUSE.layout });
  Object.assign(c.quests.toll, { status: "open", step: "toll", by: by === "wick" ? "wick" : "dorcas", told: false });
  return true;
}
// Move the Tollhouse on to `step` (never back). Done records the gate. Returns true when it moved.
export function advanceToll(save, step) {
  const q = tollOf(save); if (!q || q.status !== "open") return false;
  const from = TOLL_STEPS.indexOf(q.step), to = TOLL_STEPS.indexOf(step); if (to <= from) return false;
  q.step = step; if (step === "done") { q.status = "done"; save.calcine.ways.gate = true; }
  return true;
}
// A spot of the gatehouse ("warden", "post", "fire:<i>") in its section's tiles.
export function tollSpot(save, name) {
  const c = save?.calcine, L = TOLLHOUSE_LAYOUT[c?.tollLayout || TOLLHOUSE.layout] || TOLLHOUSE_LAYOUT[1]; if (!c?.toll) return null;
  if (name === "warden" || name === "post") return { ...L[name] }; const m = /^fire:(\d)$/.exec(name || ""); return m && L.fires[+m[1]] ? { ...L.fires[+m[1]] } : null;
}
// A spot of the yard ("lens:<i>", "keeper", "arrive:<i>") in its section's tiles.
export function pylonsSpot(save, name) {
  const c = save?.calcine, L = SIGNAL_PYLONS_LAYOUT[c?.pylonsLayout || SIGNAL_PYLONS.layout] || SIGNAL_PYLONS_LAYOUT[1]; if (!c?.pylons) return null;
  const m = /^(lens|arrive):(\d)$/.exec(name || ""); if (m && L.pylons[+m[2]]) { const pl = pylonPlan(L.pylons[+m[2]]); return { ...pl[m[1]] }; }
  if (name === "keeper") return { ...pylonPlan(L.pylons[2]).keeper };
  return null;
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
// Since slice 4 (Tim, 2026-12-11) the outer quests are taken in any order and several may be open. Each open one has its own Lead
// and its own compass choice (follow id `calcine:<quest>`: CALCINE.outer); the chain's own choice (`calcine`, every journey before
// slice 4 followed this) points at the Tithe Road while it is open, then at the open outer quest nearest the Wayfarer (one whose
// next step is at the Saggars first, when standing in them), then the way back in to the Saggars when none is open.
export const CALCINE_FOLLOW = (q) => q ? `calcine:${q}` : "calcine";
export const calcineFollowQuest = (id) => { const m = /^calcine:(slip|mould|pylons|seconds|toll|sinter)$/.exec(String(id || "")); return m ? m[1] : null; };
const at = (p, name, s = null) => p ? { area: "overworld", rx: p.rx, ry: p.ry, ...(s ? { x: s.x, y: s.y } : {}), kind: "guidance", name } : null;
const inSaggars = (c, here) => !!here && isSection(c.saggars, here.rx, here.ry);
// Where one open outer quest points now (navigationTargets' guidance shape), or null when that quest is not open.
function outerTarget(save, q, here) {
  const c = save.calcine, t = c.quests.tithe, inSag = inSaggars(c, here);
  if (q === "slip") { const s = c.quests.slip; if (s?.status !== "open" || !c.pits) return null; // from the Saggars, the way out; else the quarry's berth
    if (inSag) return at(c.saggars, SLIP_PITS.names.outlet, saggarsSpot(save, "outlet"));
    return at(c.pits, s.step === "pits" ? SLIP_PITS.names.quest : SLIP_PITS.names.levigator, slipPitsSpot(save, "berth")); }
  if (q === "mould") { const m = c.quests.mould; if (m?.status !== "open" || !c.store) return null; const M = PATTERN_STORE.names;
    if (m.step === "home") return inSag ? at(c.saggars, M.dorcas, saggarsSpot(save, "dorcas")) : at(c.sluice, M.sluice, t?.mouth); // the mould to Dorcas: in by the sluice
    if (inSag) return at(c.saggars, M.outlet, saggarsSpot(save, "outlet"));
    return at(c.store, m.step === "take" ? M.warden : m.step === "keeper" ? M.keeper : M.quest, patternStoreSpot(save, m.step === "take" ? "warden" : "keeper")); }
  if (q === "pylons") { const p = c.quests.pylons; if (p?.status !== "open" || !c.pylons) return null; const N = SIGNAL_PYLONS.names;
    if (inSag) return at(c.saggars, N.outlet, saggarsSpot(save, "outlet"));
    if (p.step === "pylons") return at(c.pylons, N.quest, pylonsSpot(save, "lens:2"));
    const i = [0, 1, 2].find((k) => !p.lenses.includes(PYLON_LENS_IDS[k])) ?? 2; // the next lens not yet turned, in order
    return at(c.pylons, i === 2 && p.linesman === "up" ? N.linesman : N.lenses[i], pylonsSpot(save, `lens:${i}`)); }
  if (q === "seconds") { const e = c.quests.seconds; if (e?.status !== "open" || !c.seconds) return null; const N = THE_SECONDS.names;
    if (e.step === "home") return inSag ? at(c.saggars, N.wick, saggarsSpot(save, "wick")) : at(c.sluice, N.sluice, t?.mouth); // the seconds to Wick: in by the sluice
    if (inSag) return at(c.saggars, N.outlet, saggarsSpot(save, "outlet"));
    const i = [0, 1, 2].find((k) => !e.taken.includes(SECONDS_ITEM_IDS[k])); // the next second not yet taken, in order; then the Finisher
    return at(c.seconds, e.step === "vault" ? N.quest : i === undefined ? N.finisher : N.seconds[i], secondsSpot(save, e.step === "vault" || i === undefined ? "finisher" : `second:${i}`)); }
  if (q === "toll") { const o = c.quests.toll; if (o?.status !== "open" || !c.toll) return null; const N = TOLLHOUSE.names;
    if (inSag) return at(c.saggars, N.outlet, saggarsSpot(save, "outlet"));
    return at(c.toll, o.step === "toll" ? N.quest : o.step === "pass" ? N.pass : N.warden, tollSpot(save, o.step === "pass" ? "post" : "warden")); }
  return null;
}
// The open outer quests, in CALCINE.outer's order.
export const openOuter = (save) => { const c = save?.calcine; return c?.begun ? CALCINE.outer.filter((q) => c.quests?.[q]?.status === "open") : []; };
const homeStep = (save, q) => (q === "mould" || q === "seconds") && save.calcine.quests[q].step === "home";
// The open outer quest the chain's own choice follows now (see above), or null.
export function nearestOuter(save, here = null) {
  const open = openOuter(save); if (!open.length) return null; const c = save.calcine;
  if (inSaggars(c, here)) return open.find((q) => homeStep(save, q)) || open[0];
  if (!here) return open[0];
  let best = null, bd = Infinity; for (const q of open) { const g = outerTarget(save, q, here); if (!g) continue; const d = Math.hypot(g.rx - here.rx, g.ry - here.ry); if (d < bd - 1e-9) { best = q; bd = d; } }
  return best;
}
// The place a compass choice points at now, or null. `which`: the follow id (`calcine` or `calcine:<quest>`; a followed quest that
// is no longer open falls back to the chain's own choice). `here`: { rx, ry } of the Wayfarer.
export function calcineTarget(save, here = null, which = "calcine") {
  const c = save?.calcine; if (!c?.begun) return null; const t = c.quests?.tithe, step = t?.step, N = CALCINE.names;
  const q = calcineFollowQuest(which); if (q === "sinter") { const g = sinterTarget(save, here); if (g) return g; } else if (q) { const g = outerTarget(save, q, here); if (g) return g; }
  if (t?.status !== "done") {
    if (step === "road" || step === "cages") return at(c.site, step === "road" ? N.wagon : N.wickCage, t.wagon);
    if (step === "sluice") return at(c.sluice, N.sluice, t.mouth);
    if (step === "sneak" && inSaggars(c, here)) return at(c.saggars, N.hearth, saggarsSpot(save, "hearth"));
    return at(c.sluice, N.sluice, t.mouth);
  }
  const near = nearestOuter(save, here); if (near) return outerTarget(save, near, here);
  if (inSaggars(c, here)) return at(c.saggars, N.hearth, saggarsSpot(save, "hearth"));
  return at(c.sluice, N.saggars, t.mouth);
}
// Sinter: from the city, the goal in hand (phase 3b, one at a time): the Gallery (in the Kept Streets, or once the Saggar child has
// told its way, from anywhere in the city; before that the nearest Kept Streets section), then the Assayer's hall, then the Kiln Door,
// then (in the Great Kiln) the bridge's top at the Mitre's foot. From the Saggars, the way out; elsewhere the nearest way in the journey
// holds (the Kiln Pass or the culvert at the Seam Wall, the line on the tall pylon's crown).
export function sinterTarget(save, here = null) {
  const c = save?.calcine, s = c?.sinter; if (!sinterOpen(c) || !s) return null; const N = SINTER.names, H = SINTER_HEART.names, seed = save.seed;
  const d = here ? sinterDistrict(seed, c.bearing, here.rx, here.ry, c.saggars) : null, inKiln = here && kilnWalkable(seed, c.bearing, here.rx, here.ry, c.saggars) && s.seal;
  const sec = (p, name, spotHere) => at(p, name, p && here && isSection(p, here.rx, here.ry) ? spotHere : null);
  if (here && c.mitre?.entered && isMitreSection(seed, here.rx, here.ry)) return mitreTarget(save); // phase 4a: inside the White Mitre, the floor's next thing (mitre.ts)
  if (c.mitre?.crown?.book && !c.mitre.crown.gone && !(here && isMitreSection(seed, here.rx, here.ry))) return inSaggars(c, here) ? at(c.saggars, CALCINE.names.saggars, null) : at(c.sluice, CALCINE.names.saggars, c.quests?.tithe?.mouth); // phase 4b: the firing book written: to the Saggars
  if (inKiln || (walkableDistrict(d) && s.seal)) {
    if (inKiln) { const B = bridgeSection(seed, c.bearing); return sec(B, H.foot, { x: 16, y: 16 }); }
    const D = kilnDoor(seed, c.bearing, c.saggars); return D ? sec(D.inner, H.door, null) : null;
  }
  if (walkableDistrict(d) && s.face) return sec(s.assay, H.assay, SINTER_HEART.assayer.at);
  if (walkableDistrict(d) && (s.child || d === "kept") && s.gallery) return sec(s.gallery, H.gallery, { x: 16, y: 13 });
  if (walkableDistrict(d)) { const h = homeworldCentre(seed), R = Math.ceil(MACHINE_HOMEWORLD.place.capital) + 1; let best = null, bd = Infinity;
    for (let y = h.ry - R; y <= h.ry + R; y++) for (let x = h.rx - R; x <= h.rx + R; x++) { if (sinterDistrict(seed, c.bearing, x, y, c.saggars) !== "kept") continue; const dd = Math.hypot(x - here.rx, y - here.ry); if (dd < bd - 1e-9) { bd = dd; best = { rx: x, ry: y }; } }
    return at(best, N.kept, d === "kept" && best && isSection(best, here.rx, here.ry) ? { x: 16, y: 16 } : null); }
  if (inSaggars(c, here)) return at(c.saggars, N.out, saggarsSpot(save, "outlet"));
  let best = null, bd = Infinity;
  for (const w of Object.keys(SINTER.ways)) { const e = s.entries?.[w]; if (!e) continue; const g = w === "roofs" ? at(e.outer, N.roofs, pylonsSpot(save, "lens:2")) : at(e.outer, N[w], e.out); const dd = here ? Math.hypot(g.rx - here.rx, g.ry - here.ry) : 0; if (dd < bd - 1e-9) { bd = dd; best = g; } }
  return best;
}
function sinterLead(save, here) {
  const c = save.calcine, s = c.sinter, N = SINTER.names, ways = Object.keys(SINTER.ways).filter((w) => s.entries?.[w]).map((w) => ({ gate: "the Kiln Pass", culvert: "the culvert", roofs: "the line from the tall pylon" })[w]);
  const detail = mitreLeadLine(save) || (!s.entered ? `A way into Sinter: ${ways.join(", ")}. Amos worked the kilns in the old quarter, where the houses are.`
    : s.bridge ? "You stood at the White Mitre's foot, over the Great Kiln. It has no stair on the outside; the firing book is kept somewhere inside."
    : s.seal ? "The Mitre Seal opens the Kiln Door. Cross the Great Kiln by its bridge to the Mitre's foot; mind the heat lanes and the sentinels."
    : s.face ? "Amos's face in the Gallery is blank and warm: he is not finished, and the firing book is kept in the Mitre. Take the Mitre Seal from the Assayer, in the Assay."
    : `Inside Sinter, keep to the roofs and out of the lamps. Find the Gallery of Kept Faces in the Kept Streets, the old quarter where the houses are${s.child ? "" : "; a Saggar child hiding in the Glaze Market knows the way"}. Being seen only rings the bells.`); // phase 4a: inside the White Mitre, its own line (mitre.ts)
  return { title: N.city, detail, at: sinterTarget(save, here), follow: { kind: "quest", id: CALCINE_FOLLOW("sinter"), name: N.city } };
}
// One open outer quest's Lead: { title, detail, at, follow }.
function outerLead(save, q, here) {
  const c = save.calcine, target = outerTarget(save, q, here), lead = (title, detail) => ({ title, detail, at: target, follow: { kind: "quest", id: CALCINE_FOLLOW(q), name: title } });
  if (q === "slip") { const s = c.quests.slip; return lead(SLIP_PITS.names.quest, { pits: "Slip out by the sluice and find the Slip Pits on the reach. Foul the white slip Sinter is cast from.", levigator: "The Levigator stirs the meres. Break its four sluices and stop it; never step on the white slip." }[s.step] || ""); }
  if (q === "mould") { const m = c.quests.mould; return lead(PATTERN_STORE.names.quest, { store: "Slip out by the sluice and find the Pattern Store on the reach. Take a warden's mould for Dorcas.", keeper: "The Mould-Keeper walks the store's middle aisle, pressing copies of you from wet clay. Bring it down; the copies crumble at a touch.", take: "The Keeper is down. Take the warden's mould from its peg.", home: "Take the warden's mould back to Dorcas at the Saggars, in by the slag sluice." }[m.step] || ""); }
  if (q === "seconds") { const e = c.quests.seconds, n = e.taken.length;
    return lead(THE_SECONDS.names.quest, e.step === "vault" ? "Slip out by the sluice and find the vault of seconds on the reach. Bring back what fired true of Wick's people."
      : e.step === "home" ? "Take the seconds back to Wick at the Saggars, in by the slag sluice."
      : `The Finisher glazes its half-made thralls as you fight: break them before the glaze takes. Seconds taken: ${n} of 3${e.finisher ? "; the Finisher is down" : ""}.`); }
  if (q === "toll") { const o = c.quests.toll;
    return lead(TOLLHOUSE.names.quest, o.step === "toll" ? "Slip out by the sluice and find the tollhouse on the Kiln Road. Take the gate pass from the toll."
      : o.step === "pass" ? "The Tollwarden is down. Take the gate pass from its post."
      : "The Tollwarden holds the gateway. Mind the portcullises; the steps on the towers' outer faces lead up out of its reach."); }
  const p = c.quests.pylons, n = p.lenses.length;
  return lead(SIGNAL_PYLONS.names.quest, p.step === "pylons" ? "Slip out by the sluice and find the three lamp-pylons on the reach. Turn their lenses away from the city."
    : p.linesman === "up" ? "The Linesman holds the tall pylon's crown. Bring it down, then turn the last lens. Mind the edge."
    : `Climb the pylons a rung at a time and turn each lens on its crown: ${n} of 3 turned. The tall one is kept.`);
}
// Every Lead the chain has now (main.js?v=r1262-3a1d02e150f8's Journal): the Tithe Road while it is open; then one for each open outer quest, or the way back
// in to the Saggars when none is open.
export function calcineLeads(save, here = null) {
  const c = save?.calcine; if (!c?.begun) return []; const t = c.quests?.tithe, N = CALCINE.names;
  if (t?.status !== "done") { const detail = { road: "A white cart on the ruts is taking caged creatures to Sinter. Stop it: break the crane, then the cart.", cages: "The cart is down. Open the cages; one holds a runner.", sluice: "Follow Wick to the slag sluice at the foot of the Seam Wall.", sneak: "Slip in along the runner's path, past the lamps, to the hearth in the Saggars." }[t?.step] || "";
    return [{ title: N.quest, detail, at: calcineTarget(save, here), follow: { kind: "quest", id: "calcine", name: N.quest } }]; }
  const open = openOuter(save), city = sinterOpen(c) ? [sinterLead(save, here)] : []; if (open.length) return [...open.map((q) => outerLead(save, q, here)), ...city];
  const detail = outerDone(c) ? (c.handoff ? "Every outer quest is done. Sinter waits beyond the backwater; Amos is somewhere in the old quarter." : "Every outer quest is done. Dorcas has something to say, at her hearth in the Saggars.") : "The Saggars: Dorcas's hearth inside Sinter. The way in is the slag sluice. Dorcas and Wick may have more to ask.";
  return [{ title: "The Saggars", detail, at: calcineTarget(save, here), follow: { kind: "quest", id: "calcine", name: "The Saggars" } }, ...city];
}
// The chain's first Lead (as before slice 4: one entry).
export function calcineLead(save, here = null) { return calcineLeads(save, here)[0] || null; }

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
