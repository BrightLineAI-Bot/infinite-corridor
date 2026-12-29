// Aperture Constellation + Awakenings (release 100): itemization phase 3.
//
// Constellation: five branches (Form, Motion, Veil, Force, Rift). Each has its active discipline (ranks), one modifier
// node and two capstones. Release 109 (Tim, 2026-10-16): a mastered branch may take both capstones, one after the
// other (2 points each); the second is kept in `caps2`. Points come from Aperture (one per POINT_EVERY); ranks and
// modifiers cost 1, a capstone 2. Saves that learned ranks before this release keep them: any overspend becomes
// grandfathered bonus points. Respec happens only at shrines and costs lumen dust (operator decision 2026-10-14).
//
// Awakenings: a primary or tool at its upgrade cap whose sockets light a Resonance can be awakened at Sela's forge
// for lumen dust. An awakened weapon keeps its Resonance name and gains a new attack shape.
import { unharmablePerson } from "./townsfolk.js?v=r1512-e8f3cd6b89a0"; // Tim (2026-11-20): no non-hostile person can be harmed
import { GREATBOW } from "./greatbow.js?v=r1512-e8f3cd6b89a0";
import { ARCHITECTS_COMPASS } from "./architects-compass.js?v=r1512-e8f3cd6b89a0"; // the Architect's Compass's awakening (2026-12-12) // the Greatbow's awakening (2026-12-09)
import { BENDERS_GOURD } from "./benders-gourd.js?v=r1512-e8f3cd6b89a0"; // the Bender's Gourd's awakening (2026-12-08)
import { APERTURE_SKILLS, skillRank, activeSkill, liveSkill, UPGRADE_CAPS, itemTier, normalizeItemUpgrade, APERTURE_BANDS, apertureBand, isQuandrixStaff, weaponKey, rangedWeapon, explorationGateOpen } from "./items.js?v=r1512-e8f3cd6b89a0";
import { HAMMER_CLAP } from "./brawler-spells.js?v=r1512-e8f3cd6b89a0"; // the awakened Hammerfall's clap (2026-11-14)
import { resonancesOf, RESONANCES, normalizeSockets, AWAKENED_SOCKETS, skillGlyphMods, skillInfusion, SKILL_INFUSE_AFTER_STEP, armorGlyphBonus } from "./glyphs.js?v=r1512-e8f3cd6b89a0";
import { pairingMods } from "./spell-slots.js?v=r1512-e8f3cd6b89a0";
import { latticePassives, toggleLatticeSlot } from "./transit-lattice.js?v=r1512-e8f3cd6b89a0";
import { fieldForm, FIELD_KEYS, TOOL_FORM_KEYS, DOUBLE_MAJOR, GENERAL_FIELD_KEYS } from "./lattice-fields.js?v=r1512-e8f3cd6b89a0";
import { ensureApertureBoard, boardSpent } from "./aperture-board.js?v=r1512-e8f3cd6b89a0"; // the Aperture board (2026-12-20): it spends the same points
import { NIMBUS, nimbusOffered } from "./nimbus.js?v=r1512-e8f3cd6b89a0";
import { WARD_WHY, wardOwned } from "./wards.js?v=r1512-e8f3cd6b89a0"; // the ward passives' routes (2026-12-28)
import { BEASTMASTER, beastmasterOffered } from "./beast-mounts.js?v=r1512-e8f3cd6b89a0"; // Beastmaster: a Lattice pick once a persistent Triceratops is in the stable (2026-12-27)
import { ASCETIC, spikesOffered } from "./ascetic-headdress.js?v=r1512-e8f3cd6b89a0"; // Viscera Spikes: a Lattice pick once a Headdress is found (2026-12-24) // the Nimbus: a Lattice pick unlocked by its find (2026-12-19)
import { AWAKENED_ARTS, AWAKENED_IDS } from "./weapon-arts.js?v=r1512-e8f3cd6b89a0"; // awakened arts: each primary's own move (2026-11-13)
import { TESSERACTS } from "./tesseracts.js?v=r1512-e8f3cd6b89a0";
import { PASSIVE_TEXT } from "./hit-cast-passives.js?v=r1512-e8f3cd6b89a0"; // the on-cast nodes (Tim, 2026-11-19)
import { EXPLORATION, exploring } from "./journey-start.js?v=r1512-e8f3cd6b89a0"; // progression Phase 3: Exploration's Aerial Step and Long Quickening
import { formFound, formWithheld, worldWithheld } from "./world-routes.js?v=r1512-e8f3cd6b89a0"; // progression Phase 6: milestones and reliquaries
// Release 335: Rift Step recovers faster with the same reductions as every other skill (the pairing and armor Chain).
const riftCooldown = (save, rank, gm) => (APERTURE_SKILLS["rift-step"].cooldown - rank) * gm.cooldown * (altOn(save, "fold") ? ALT_PASSIVES.fold.cooldown : 1) * (1 - pairingMods(save).cooldown) * (1 - armorGlyphBonus(save).spellCooldown);

export const CONSTELLATION_VERSION = 1;
export const POINT_EVERY = 6;
export const AWAKEN_COST = 6; // lumen dust
// Rift Step distances in tiles: base reach (plus its rank), and the Long Step capstone's extra (release 259).
export const RIFT = { reach: 2, longStep: 2 };
// Sanctuary (Tim, 2026-11-18; replaces its flat mend of 20% of health over Veil Guard): while Veil Guard holds, each of the Wayfarer's
// hits (game.ts landHit) heals `leech` of the health it took, and heals from hits on elites and stronger may reach
// TESSERACTS.hitHealCapElite of maximum health a second; all of it from the one heal-on-hit budget (game.ts grantHitHeal).
export const SANCTUARY = { leech: .12 };
// The skills' melee buffs (Tim, 2026-11-19: "whatever melee damage buffs, they should also work with the tools that do melee
// damage"): [base, per rank] while the skill's buff runs. `melee` adds to the melee bonus (game.ts characterStats meleeBonus:
// weapon swings and arts, the Iron Fists, Hammerfall and the Great Sweep, and as before a physical tool shot, which reads the
// same stat); `reach` stretches every melee source (a swing's range, a punch's, Hammerfall's and the Great Sweep's reach) by that
// share, and as before a tool shot's range (attackReach). game.ts characterStats skillMelee / skillReach. Tim (2026-11-19) left
// the shots as they are; hit-cast-passives.ts isMeleeSource draws the melee line for the on-hit buffs.
// Ember Form's melee part (Tim, 2026-11-29: "it should synergize with all melee hits"; it was a flat +2 + 2 x rank on the melee
// bonus, worthless late) is now a share on every melee blow while it holds: EMBER_FORM_MELEE, x (1 + base + perRank x rank) on
// weapon swings and their Echo copies, weapon arts and awakened moves, the Iron Fists (afterimages included), the held Cyclone
// Heel, Hammerfall, the Great Sweep (Mirage of Blades too), the Ki Blast item and the Shadow Clone's swing (game.ts
// emberScale). The Driver's Whip's Cripple clones keep their own link (drivers-whip.ts CRIPPLE_CLONE.ember), never both; the
// Quandrix Staff (magic) and tool shots take none. Its reach part stays here.
export const SKILL_MELEE = { "ember-form": { reach: [.12, .06] }, "force-channel": { melee: [0, 2] } };
export const EMBER_FORM_MELEE = Object.freeze({ base: .08, perRank: .03 });
export function emberMeleeScale(save) {
  if (!activeSkill(save, "ember-form")) return 1; // either active slot (Double Major)
  const rank = Math.max(1, Math.min(APERTURE_SKILLS["ember-form"].maxRank, skillRank(save, "ember-form") || 1));
  return 1 + EMBER_FORM_MELEE.base + EMBER_FORM_MELEE.perRank * rank;
}
const skillPart = (active, rank, key) => { const q = active && SKILL_MELEE[active.id]?.[key]; return q ? q[0] + q[1] * (Number(rank) || 0) : 0; };
export const skillMeleeBonus = (active, rank) => skillPart(active, rank, "melee");
export const skillReachBonus = (active, rank) => skillPart(active, rank, "reach");
const pct = (v) => `${Math.round(v * 100)}%`;
export const BRANCHES = {
  form: { name: "Form", active: "ember-form", mod: { id: "ember-skin", name: "Ember Skin", text: "While Ember Form holds, your melee hits (weapon swings and arts, the Iron Fists, Hammerfall, the Great Sweep and your Shadow Clone's swings) set foes burning." }, caps: [
    { id: "colossus", name: "Colossus", text: "Ember Form lasts 50% longer, and while it holds you take less damage (15% of what your gear lets through; your skill guards together take at most 50%)." },
    { id: "cinder-heart", name: "Cinder Heart", text: "When Ember Form runs out, it bursts, scorching everything around you. Another skill cutting it short skips the burst." }] },
  motion: { name: "Motion", active: "quickening", mod: { id: "light-feet", name: "Light Feet", text: "Dodges cost 3 less stamina." }, caps: [
    { id: "aerial-step", name: "Aerial Step", text: "Learn Aerial Step: briefly cross water, canyons and pits." },
    { id: "slipstream", name: "Slipstream", text: "While Quickening holds, each dodge gives back stamina." }] },
  veil: { name: "Veil", active: "veil-guard", mod: { id: "thorned-veil", name: "Thorned Veil", text: "While Veil Guard holds, the nearest foe takes back 30% of each blow." }, caps: [
    { id: "sanctuary", name: "Sanctuary", text: `While Veil Guard holds, your hits heal ${pct(SANCTUARY.leech)} of the damage they deal, and health from hits on elites, bosses, guardians and great beasts may reach ${pct(TESSERACTS.hitHealCapElite)} of your maximum a second instead of ${pct(TESSERACTS.hitHealCap)}.` }, // Tim 2026-11-18: SANCTUARY; was a flat 20% mend over the guard
    { id: "mirror-veil", name: "Mirror Veil", text: "The first blow during Veil Guard is undone entirely." }] },
  force: { name: "Force", active: "force-channel", mod: { id: "overflow", name: "Overflow", text: "While Force Channel holds, spells recover 25% faster." }, caps: [
    { id: "amplifier", name: "Amplifier", text: "While Force Channel holds, Echo and glyph strikes deal 50% more. Echoes that add to your own hit (Tentacle Ember, Triceratops gore) are not amplified." },
    { id: "resonant-force", name: "Resonant Force", text: "Kills during Force Channel extend it by 1 s." }] },
  rift: { name: "Rift", active: "rift-step", mod: { id: "rift-wake", name: "Rift Wake", text: "Rift Step tears a line that wounds foes you pass through." }, caps: [
    { id: "fold", name: "Fold", text: "Rift Step holds two charges." },
    // Release 259 (Tim: "it should not recall you back to a point... disable that"): the old Anchor recall is gone; the
    // capstone keeps its id (saves that took it keep it) and now lengthens the step instead.
    { id: "anchor", name: "Long Step", text: `Rift Step reaches ${RIFT.longStep} tiles farther. It still stops short of walls, ledges and ground it cannot stand on.` }] },
};
export const BRANCH_IDS = Object.keys(BRANCHES);
// On-cast and on-hit nodes (Tim's batch, 2026-11-19; rules and numbers: hit-cast-passives.ts). One more node a branch, beside its
// modifier: learned for a point once the discipline has a rank, kept in save.constellation.mods like the modifier (nothing new is
// saved; a respec refunds it). Always on, whatever is active. They have no secondary form and are not Lattice passives.
const EXTRA_NODES = { form: "arcane-edge", motion: "casting-wind", veil: "pocket-time", force: "echoing-cast", rift: "glyph-mine" };
const EXTRA_NAMES = { "arcane-edge": "Arcane Edge", "casting-wind": "Casting Wind", "pocket-time": "Pocket Time", "echoing-cast": "Echoing Cast", "glyph-mine": "Glyph Mine" };
for (const [bid, id] of Object.entries(EXTRA_NODES)) BRANCHES[bid].extras = [{ id, name: EXTRA_NAMES[id], text: PASSIVE_TEXT[id] }];
// How each modifier and capstone works (release 157, for the Arcanum's labels): "cast" is a new ability for slot A or B;
// "while" works only while the branch's discipline is active; "changes" alters how the discipline behaves; "always" is
// a permanent passive. `spells` names a node that also changes your spells (or the glyphs set in them).
export const NODE_EFFECTS = {
  "ember-skin": { kind: "while" }, colossus: { kind: "while" }, "cinder-heart": { kind: "changes" },
  "light-feet": { kind: "always" }, "aerial-step": { kind: "cast" }, slipstream: { kind: "while" },
  "thorned-veil": { kind: "while" }, sanctuary: { kind: "while" }, "mirror-veil": { kind: "while" },
  overflow: { kind: "while", spells: "Spells recover 25% faster." }, amplifier: { kind: "while", spells: "Echo and glyph strikes (your spells' glyphs too) deal 50% more; not Echoes that add to your own hit." }, "resonant-force": { kind: "changes" },
  "rift-wake": { kind: "changes" }, fold: { kind: "changes" }, anchor: { kind: "changes" },
  "arcane-edge": { kind: "always", spells: "Each spell (or skill) empowers your next three melee attacks." }, "casting-wind": { kind: "always", spells: "Each spell gives back stamina." }, "pocket-time": { kind: "always" },
  "echoing-cast": { kind: "always", spells: "Every fourth spell repeats at half power." }, "glyph-mine": { kind: "always", spells: "Each spell leaves a sigil where it lands (at your feet for a spell centred on you) that bursts on a foe, in time, or when your next spell goes off; Rift Steps leave mines that link into a wounding void." },
};

// Secondary passives (release 359; Tim, 2026-10-23: "develop an additional passive for each one that you can select...
// a button... it'll show the secondary passive... whenever you select this button, it'll just show whatever the opposite
// one is... available in infinite 3 and beyond"). Every modifier and capstone has a secondary form. From Infinite III
// (`ALT_UNLOCK_TIER`) a learned node can be switched between its primary and secondary form, freely; only the chosen
// form works. The choice is save.constellation.alt[nodeId] (additive). Numbers are data, read by the runtime hooks below.
export const ALT_UNLOCK_TIER = 13;
export const ALT_PASSIVES = {
  "ember-skin": { name: "Ember Ward", kind: "while", text: "While Ember Form holds, a foe that wounds you is set burning.", burnMs: 2500, burnDps: 3, burnPerLevel: .5, reach: 3 },
  colossus: { name: "Ember Mend", kind: "while", text: "Ember Form lasts 50% longer and mends 15% of your health over its duration.", duration: 1.5, mend: .15 },
  "cinder-heart": { name: "Kindling", kind: "changes", text: "When Ember Form begins it bursts, scorching everything around you.", radius: 2.6, damage: 10, perLevel: 2 },
  "light-feet": { name: "Second Wind", kind: "always", text: "Each dodge restores 3 health.", heal: 3 },
  "aerial-step": { name: "Long Quickening", kind: "changes", text: "Quickening lasts 50% longer. (Aerial Step cannot be cast while this is chosen.)", duration: 1.5 },
  // 2026-11-15 (Tim): the Quickening discipline's own secondary form, mirroring Long Quickening on Aerial Step: chosen, Quickening
  // is no longer cast and Aerial Step holds `charges` more (APERTURE_SKILLS["aerial-step"].charges + this). Keyed by the discipline.
  quickening: { name: "Quickened Stride", kind: "changes", text: "Aerial Step holds a second charge. (Quickening cannot be cast while this is chosen.)", charges: 1, discipline: true, affects: "aerial-step" },
  slipstream: { name: "Afterimage", kind: "while", text: "While Quickening holds, each dodge leaves a burst where you started.", radius: 1.6, damage: 6, perLevel: 1 },
  "thorned-veil": { name: "Veil Pulse", kind: "while", text: "While Veil Guard holds, each blow you take pulses back at every foe within 2 tiles for 15% of it.", share: .15, reach: 2 },
  sanctuary: { name: "Long Veil", kind: "changes", text: "Veil Guard lasts 50% longer.", duration: 1.5 },
  "mirror-veil": { name: "Stillwater", kind: "while", text: "During Veil Guard you take less damage (20% of what your gear lets through; your skill guards together take at most 50%).", guard: .2 },
  overflow: { name: "Wellspring", kind: "while", text: "While Force Channel holds, your Aperture skills recover 25% faster.", rate: .25 },
  amplifier: { name: "Bulwark Channel", kind: "while", text: "While Force Channel holds, you take less damage (15% of what your gear lets through; your skill guards together take at most 50%).", guard: .15 },
  "resonant-force": { name: "Harvest", kind: "while", text: "Kills during Force Channel restore 4 health.", heal: 4 },
  "rift-wake": { name: "Rift Ward", kind: "changes", text: "After a Rift Step nothing can touch you for 0.6 s (instead of 0.15 s).", guardMs: 600 },
  fold: { name: "Quick Fold", kind: "changes", text: "Rift Step recovers 30% faster.", cooldown: .7 },
  anchor: { name: "Rift Echo", kind: "changes", text: "Rift Step leaves a burst where you stood, scorching foes there.", radius: 1.8, damage: 8, perLevel: 1 },
};
export const altUnlocked = (save) => APERTURE_BANDS.indexOf(apertureBand(save?.perception?.aperture || 0)) >= ALT_UNLOCK_TIER;
// Progression Phase 6 (world-routes.ts): a secondary form whose Exploration route is a milestone or a reliquary is shut until it is
// found; a form found (earned or kept) opens its switch once its node is learned, before Infinite III too, in either mode.
// Paths part 1: no pointer to the Journal's Leads, which never list a hidden reward or a thread's before it begins; the Arcanum
// shows the precise reason (paths.ts pathsReason) where it can.
export const WORLD_WAIT = "Not found yet: it waits out in the world.";
export const altOpen = (save, id) => (altUnlocked(save) || formFound(save, id)) && !formWithheld(save, id);
// Is the secondary form chosen (and open) for a learned node?
export const altChosen = (save, id) => !!save?.constellation?.alt?.[id] && !!ALT_PASSIVES[id] && altOpen(save, id);
// The primary form works: the node is learned and its secondary is not chosen, or the Transit Lattice holds it (release 363).
export const nodeOn = (save, id) => hasNode(save, id) && (!altChosen(save, id) || latticePassives(save).includes(id));
// The secondary form works: chosen, or held in the Transit Lattice.
export const altOn = (save, id) => hasNode(save, id) && (altChosen(save, id) || latticePassives(save).includes(`${id}:alt`));
// Release 363: a passive form for the Transit Lattice. `key` is a node id (its primary form) or `id:alt` (its secondary).
export function passiveForm(key) {
  if (String(key).startsWith("field:")) return fieldForm(key); // release 515: Lattice-only field passives
  const [id, alt] = String(key).split(":"), node = Object.values(BRANCHES).flatMap((b) => [b.mod, ...b.caps]).find((q) => q.id === id);
  if (!node || (alt && alt !== "alt")) return null;
  return alt ? { id, alt: true, name: ALT_PASSIVES[id].name, text: ALT_PASSIVES[id].text } : { id, alt: false, name: node.name, text: node.text };
}
export const PASSIVE_KEYS = Object.values(BRANCHES).flatMap((b) => [b.mod, ...b.caps]).flatMap((n) => [n.id, `${n.id}:alt`]);
// Release 575 (Tim: the Lattice's passives "based on the skill that they benefit... underneath it... the passives for spells...
// for skills... the general passives"): every Lattice passive key in one group. Each skill holds its discipline's modifier and
// capstones (both forms); Spells holds the field passives, Tools the tool forms, General whatever is always on.
export function latticePassiveGroups() {
  const general = [], groups = BRANCH_IDS.map((bid) => { const b = BRANCHES[bid], keys = [];
    for (const n of [b.mod, ...b.caps]) for (const key of [n.id, `${n.id}:alt`]) ((key.endsWith(":alt") ? ALT_PASSIVES[n.id]?.kind : NODE_EFFECTS[n.id]?.kind) === "always" ? general : keys).push(key);
    return { id: bid, skill: true, title: APERTURE_SKILLS[b.active].name, sub: "", keys }; });
  return [...groups, { id: "spells", title: "Spells", sub: "While your spells run or linger", keys: FIELD_KEYS.filter((k) => !GENERAL_FIELD_KEYS.includes(k)) }, { id: "tools", title: "Tools", sub: "Tool forms", keys: TOOL_FORM_KEYS }, { id: "general", title: "General", sub: "Always on", keys: [...general, ...GENERAL_FIELD_KEYS] }]; // the Nimbus (2026-12-18): a general field passive
}
export function toggleLatticePassive(save, key) {
  const f = passiveForm(key); if (!f) return { ok: false, message: "That is not a passive." };
  if (worldWithheld(save, key) && !(save.lattice?.passives || []).includes(key)) return { ok: false, message: WORLD_WAIT }; // Phase 6: not found yet (one set before stays clearable)
  if (key === NIMBUS.key && !nimbusOffered(save)) return { ok: false, message: WORLD_WAIT };
  if (WARD_WHY[key] && !wardOwned(save, key) && !(save.lattice?.passives || []).includes(key)) return { ok: false, message: WARD_WHY[key] }; // wards.ts: the Cloudward and Unbowed are earned (2026-12-28)
  if (key === BEASTMASTER.key && !beastmasterOffered(save)) return { ok: false, message: "Earn a Triceratops of your own first: Beastmaster is its passive." };
  if (key === ASCETIC.spikes.key && !spikesOffered(save)) return { ok: false, message: `Find the ${ASCETIC.name} first: Viscera Spikes is its passive.` }; // the Nimbus (nimbus.ts, 2026-12-19): offered only once found in the world
  if (f.field) return toggleLatticeSlot(save, "passive", key, f.name); // release 515: nothing to learn first
  if (f.id === "aerial-step" && aerialDiscipline(save) && !(save.lattice?.passives || []).includes(key)) return { ok: false, message: `In Exploration ${EXPLORATION.aerialStep.cap.name} is the Motion capstone itself, and Aerial Step a discipline: neither has a form to draw into the Lattice.` };
  return toggleLatticeSlot(save, "passive", key, f.name, () => !hasNode(save, f.id) ? `Learn ${passiveForm(f.id).name} first: the Lattice draws in a form of a passive you know.` : f.alt === altChosen(save, f.id) ? `${f.name} already works: it is the form you have chosen.` : "");
}
export function toggleAlt(save, id) {
  const alt = ALT_PASSIVES[id];
  if (!alt) return { ok: false, message: "That entry has no secondary form." };
  if (id === "aerial-step" && aerialDiscipline(save)) return { ok: false, message: `${EXPLORATION.aerialStep.cap.name} has no secondary form in Exploration: it is the Motion capstone itself.` };
  if (formWithheld(save, id)) return { ok: false, message: WORLD_WAIT }; // Phase 6: found in the world first
  if (!altOpen(save, id)) return { ok: false, message: `Secondary passives open at the ${APERTURE_BANDS[ALT_UNLOCK_TIER].name} band of the Aperture.` };
  if (!(alt.discipline ? skillRank(save, id) > 0 : hasNode(save, id))) return { ok: false, message: "Learn it first." }; // a discipline's own form (Quickened Stride): once it has a rank
  const c = save.constellation; c.alt ||= {};
  if (c.alt[id]) delete c.alt[id]; else c.alt[id] = true;
  const primary = alt.discipline ? APERTURE_SKILLS[id] : Object.values(BRANCHES).flatMap((b) => [b.mod, ...b.caps]).find((q) => q.id === id);
  return { ok: true, message: c.alt[id] ? `${alt.name} (secondary) replaces ${primary.name}.` : `${primary.name} (primary) is back in place of ${alt.name}.` };
}

// ---------------------------------------------------------------- state and points
export function ensureConstellation(save) {
  ensureApertureBoard(save); // the Aperture board first: its spend counts against the same points (aperture-board.ts)
  save.magicSkills ||= { schema: 1, learned: {}, selected: null, active: null, cooldowns: {}, lastSafe: null };
  const c = save.constellation && typeof save.constellation === "object" ? save.constellation : {};
  const caps = Object.fromEntries(Object.entries(c.caps || {}).filter(([b, id]) => BRANCHES[b]?.caps.some((q) => q.id === id)));
  const caps2 = Object.fromEntries(Object.entries(c.caps2 || {}).filter(([b, id]) => caps[b] && caps[b] !== id && BRANCHES[b]?.caps.some((q) => q.id === id)));
  const alt = Object.fromEntries(Object.keys(c.alt || {}).filter((id) => c.alt[id] === true && ALT_PASSIVES[id]).map((id) => [id, true])); // release 359
  save.constellation = { ...c, version: CONSTELLATION_VERSION, mods: { ...c.mods }, caps, caps2, bonus: Math.max(0, Math.floor(Number(c.bonus) || 0)), ...(Object.keys(alt).length ? { alt } : {}) }; if (!Object.keys(alt).length) delete save.constellation.alt; // release 736 (review S7): unknown fields kept
  // Reconciled on every load, so saves from before this release (or merged with fresh defaults) keep what they learned:
  // a learned Aerial Step claims the Motion capstone, and any overspend becomes grandfathered bonus points.
  if (save.constellation.aerial !== true) delete save.constellation.aerial; // progression Phase 3: Aerial Step learned as Exploration's discipline (learnAerialStep)
  if (skillRank(save, "aerial-step") > 0 && !hasNode(save, "aerial-step") && !save.constellation.aerial) { if (!save.constellation.caps.motion) save.constellation.caps.motion = "aerial-step"; else save.constellation.caps2.motion = "aerial-step"; }
  save.constellation.bonus = Math.max(save.constellation.bonus, pointsSpent(save) + boardSpent(save) - pointsEarned(save)); // the board's points too: free never below zero
  return save;
}
export const pointsEarned = (save) => Math.floor(Math.max(0, Number(save.perception?.aperture) || 0) / POINT_EVERY);
export function pointsSpent(save) {
  const c = save.constellation || { mods: {}, caps: {} };
  let n = 0;
  for (const b of Object.values(BRANCHES)) n += skillRank(save, b.active);
  n += Object.values(c.mods || {}).filter(Boolean).length + 2 * (Object.keys(c.caps || {}).length + Object.keys(c.caps2 || {}).length);
  if (c.aerial === true && skillRank(save, "aerial-step") > 0) n += EXPLORATION.aerialStep.cost; // Exploration's Aerial Step discipline
  return n;
}
export const pointsFree = (save) => pointsEarned(save) + (save.constellation?.bonus || 0) - pointsSpent(save) - boardSpent(save); // the Aperture board spends the same pool (aperture-board.ts)
export const hasNode = (save, id) => !!save.constellation && (!!save.constellation.mods[id] || Object.values(save.constellation.caps || {}).includes(id) || Object.values(save.constellation.caps2 || {}).includes(id));
// Capstones a branch holds (first, then second).
export const branchCaps = (save, branch) => [save.constellation?.caps?.[branch], save.constellation?.caps2?.[branch]].filter(Boolean);

export function learnRank(save, branch) {
  const b = BRANCHES[branch], skill = APERTURE_SKILLS[b?.active];
  if (!skill) return { ok: false, message: "Unknown branch." };
  const rank = skillRank(save, skill.id);
  if ((save.perception?.aperture || 0) < skill.threshold) return { ok: false, message: `${skill.name} opens at Aperture ${skill.threshold}.` };
  if (rank >= skill.maxRank) return { ok: false, message: `${skill.name} is fully learned.` };
  if (pointsFree(save) < 1) return { ok: false, message: `No constellation points free (one per ${POINT_EVERY} Aperture).` };
  save.magicSkills.learned[skill.id] = rank + 1;
  if (!save.magicSkills.selected) save.magicSkills.selected = skill.id;
  return { ok: true, message: `${skill.name} rank ${rank + 1} learned.` };
}
export function learnMod(save, branch) {
  const b = BRANCHES[branch];
  if (!b) return { ok: false, message: "Unknown branch." };
  if (save.constellation.mods[b.mod.id]) return { ok: false, message: `${b.mod.name} is already yours.` };
  if (skillRank(save, b.active) < 1) return { ok: false, message: `Learn ${APERTURE_SKILLS[b.active].name} first.` };
  if (pointsFree(save) < 1) return { ok: false, message: "No constellation points free." };
  save.constellation.mods[b.mod.id] = true;
  return { ok: true, message: `${b.mod.name} joins the constellation.` };
}
export function chooseCap(save, branch, capId) {
  const b = BRANCHES[branch], cap = b?.caps.find((q) => q.id === capId);
  if (!cap) return { ok: false, message: "Unknown capstone." };
  if (branchCaps(save, branch).includes(capId)) return { ok: false, message: `${cap.name} already crowns the ${b.name} branch.` };
  if (!save.constellation.mods[b.mod.id]) return { ok: false, message: `Take ${b.mod.name} first.` };
  if (skillRank(save, b.active) < APERTURE_SKILLS[b.active].maxRank) return { ok: false, message: `Master ${APERTURE_SKILLS[b.active].name} first.` };
  if (pointsFree(save) < 2) return { ok: false, message: "A capstone needs 2 free points." };
  save.constellation.caps2 ||= {};
  if (save.constellation.caps[branch]) save.constellation.caps2[branch] = capId; else save.constellation.caps[branch] = capId;
  if (capId === "aerial-step" && !aerialDiscipline(save)) { save.magicSkills.learned["aerial-step"] = 1; } // in Exploration this slot is Long Quickening
  return { ok: true, message: `${cap.name} crowns the ${b.name} branch.` };
}
// An extra node (EXTRA_NODES): a point, once the branch's discipline has a rank.
export function learnExtra(save, branch, id) {
  const b = BRANCHES[branch], node = b?.extras?.find((q) => q.id === id);
  if (!node) return { ok: false, message: "Unknown node." };
  if (save.constellation.mods[id]) return { ok: false, message: `${node.name} is already yours.` };
  if (worldWithheld(save, id)) return { ok: false, message: WORLD_WAIT }; // Phase 6: Casting Wind is a milestone's
  if (skillRank(save, b.active) < 1) return { ok: false, message: `Learn ${APERTURE_SKILLS[b.active].name} first.` };
  if (pointsFree(save) < 1) return { ok: false, message: "No constellation points free." };
  save.constellation.mods[id] = true;
  return { ok: true, message: `${node.name} joins the constellation.` };
}
// ---------------------------------------------------------------- Exploration's Aerial Step and Long Quickening (progression Phase 3)
// In Exploration (journey-start.ts exploring) Aerial Step is a discipline of its own: one point once Aperture reaches
// EXPLORATION.aerialStep.aperture, nothing else first. It is recorded as today's learned rank (magicSkills.learned["aerial-step"])
// and save.constellation.aerial (additive; its point, which pointsSpent counts and a respec refunds). The Motion capstone keeps
// its save id `aerial-step` and is Long Quickening (EXPLORATION.aerialStep.cap: Quickening lasts half again as long), with no
// secondary form, so a journey that crowned Motion with Aerial Step under Classic holds both in Exploration. Classic is untouched.
export const aerialDiscipline = (save) => exploring(save);
export function learnAerialStep(save) {
  const A = EXPLORATION.aerialStep, name = APERTURE_SKILLS["aerial-step"].name;
  if (!aerialDiscipline(save)) return { ok: false, message: `${name} crowns the Motion branch under Classic rules.` };
  if (skillRank(save, "aerial-step") > 0) return { ok: false, message: `${name} is already yours.` };
  if ((save.perception?.aperture || 0) < A.aperture) return { ok: false, message: `${name} opens at Aperture ${A.aperture}.` };
  if (pointsFree(save) < A.cost) return { ok: false, message: "No constellation points free." };
  save.magicSkills.learned["aerial-step"] = 1; save.constellation.aerial = true;
  return { ok: true, message: `${name} learned: walk on the air.` };
}
// The Motion capstone as the journey reads it: Exploration's Long Quickening in the slot `aerial-step`, else the node itself.
export function capstoneOf(save, cap) {
  return cap?.id === "aerial-step" && aerialDiscipline(save) ? { ...cap, name: EXPLORATION.aerialStep.cap.name, text: EXPLORATION.aerialStep.cap.text, kind: "changes" } : cap;
}
// Long Quickening holds: chosen as Aerial Step's secondary form (Classic), the Motion capstone in Exploration, or kept from an
// Exploration capstone (save.progression.kept "aerial-step:alt") when the journey went Classic.
export const longQuickeningOn = (save) => altOn(save, "aerial-step") || (hasNode(save, "aerial-step") && (aerialDiscipline(save) || (Array.isArray(save?.progression?.kept) && save.progression.kept.includes("aerial-step:alt"))));
// Under Classic a chosen Long Quickening stands in for Aerial Step (release 359); in Exploration they are separate and both hold.
export const aerialStepBlocked = (save) => !aerialDiscipline(save) && altOn(save, "aerial-step");
export const respecCost = (save) => 2 + Math.ceil(pointsSpent(save) / 2);
// Only at shrines (the UI offers it there). Refunds every rank, modifier and capstone; grandfathered bonus stays.
export function respec(save) {
  const cost = respecCost(save), dust = save.materials?.lumenDust || 0;
  if (pointsSpent(save) === 0) return { ok: false, message: "Nothing to unlearn." };
  if (dust < cost) return { ok: false, message: `Respec needs ${cost} lumen dust (you have ${dust}).` };
  save.materials.lumenDust = dust - cost;
  save.magicSkills.learned = {}; save.magicSkills.selected = null; save.magicSkills.active = null; save.magicSkills.active2 = null;
  save.constellation.mods = {}; save.constellation.caps = {}; save.constellation.caps2 = {}; delete save.constellation.alt; delete save.constellation.aerial;
  return { ok: true, message: `The shrine takes ${cost} lumen dust. Your constellation is unwritten.` };
}

// ---------------------------------------------------------------- runtime hooks (called by Game)
// Double Major (Tim, 2026-12-12; lattice-fields.ts DOUBLE_MAJOR): the skills active. magicSkills.active is the newer (the only one
// without Double Major, as ever); magicSkills.active2 the older, held only while Double Major is (null otherwise). Each record
// keeps its own id, rank, remaining, duration and fields (Aerial Step's hold, Kindling's kindled, Mirror Veil's mirrored, Pocket
// Time's pocket); cooldowns are kept per id already. Every "while <skill> holds" rule reads activeSkill, so it holds in either slot.
export const doubleMajorHeld = (save) => latticePassives(save).includes(DOUBLE_MAJOR.field);
export const maxActiveSkills = (save) => (doubleMajorHeld(save) ? DOUBLE_MAJOR.maxActive : 1);
export { activeSkill, liveSkill }; // items.ts (beside skillRank, so the readers need no new import cycle): either slot's running record
// Called as skill `id` is used, before its new record is set as magicSkills.active (spell-skills.ts activateApertureSkillEffect).
// Without Double Major: nothing (the new record replaces the old one, as ever). With it: the running other skill moves to the
// older slot; a third gives way (the older of the two). Recasting either of the two refreshes it and keeps the other. Returns
// the id that gave way, or null; its caller ends it through game.ts skillEnded (Tim, 2026-12-12: its end effects fire, as when
// its time runs out: Ember Form's Cinder Heart bursts). Without Double Major the replaced skill still fires none, as ever.
export function makeRoomForSkill(save, id) {
  const m = save?.magicSkills; if (!m) return null;
  if (maxActiveSkills(save) < 2) { if (m.active2) m.active2 = null; return null; }
  const newer = liveSkill(save, 0), older = liveSkill(save, 1);
  const keep = newer && newer.id !== id ? newer : older && older.id !== id ? older : null;
  const gone = newer && newer.id !== id && older && older.id !== id ? older.id : null;
  m.active2 = keep; return gone;
}
// Each frame (game.ts, the skill tick): Double Major set aside while two hold ends the newer one; the older stays as the one.
// Returns the id that ended (game.ts runs its ending), or null.
export function settleDoubleMajor(save) {
  const m = save?.magicSkills; if (!m?.active2 || doubleMajorHeld(save)) return null;
  const ended = m.active?.id || null; m.active = m.active2; m.active2 = null; return ended;
}
const activeIs = (save, id) => activeSkill(save, id) !== null;
// Sanctuary holds (SANCTUARY): Veil Guard active and the node working. A save that took it before simply gets the new effect.
export const sanctuaryOn = (save) => activeIs(save, "veil-guard") && nodeOn(save, "sanctuary");
export function skillDurationScale(save, id) {
  if (id === "ember-form") return nodeOn(save, "colossus") ? 1.5 : altOn(save, "colossus") ? ALT_PASSIVES.colossus.duration : 1;
  if (id === "quickening" && longQuickeningOn(save)) return ALT_PASSIVES["aerial-step"].duration; // release 359; Phase 3: Exploration's capstone
  if (id === "veil-guard" && altOn(save, "sanctuary")) return ALT_PASSIVES.sanctuary.duration;
  return 1;
}
export function extraReduction(save) {
  return (activeIs(save, "ember-form") && nodeOn(save, "colossus") ? .15 : 0) + (activeIs(save, "veil-guard") && altOn(save, "mirror-veil") ? ALT_PASSIVES["mirror-veil"].guard : 0) + (activeIs(save, "force-channel") && altOn(save, "amplifier") ? ALT_PASSIVES.amplifier.guard : 0); // release 359: Stillwater, Bulwark Channel
}
export function strikeAmplifier(save) { return activeIs(save, "force-channel") && nodeOn(save, "amplifier") ? 1.5 : 1; }
export function onConstellationDodge(game) {
  const s = game.save, p = game.player;
  if (nodeOn(s, "light-feet")) p.stamina = Math.min(s.maxStamina, p.stamina + 3);
  if (altOn(s, "light-feet") && p.hp > 0) p.hp = Math.min(s.maxHp, p.hp + ALT_PASSIVES["light-feet"].heal); // release 359: Second Wind
  if (activeIs(s, "quickening") && nodeOn(s, "slipstream")) p.stamina = Math.min(s.maxStamina, p.stamina + 15);
  // Afterimage's pop is thrown by game.ts fireDodgePops (DODGE_BURST, afterimageBurst below), with the shared dodge-pop bonus.
}
// Afterimage (release 481): while Quickening holds with the Slipstream alt on, every dodge throws this pop (game.ts DODGE_BURST)
// gains this source: { radius, damage, perLevel } (ALT_PASSIVES.slipstream), or null.
export const afterimageBurst = (save) => activeIs(save, "quickening") && altOn(save, "slipstream") ? ALT_PASSIVES.slipstream : null;
export function onConstellationMelee(game, e, now) {
  if (activeIs(game.save, "ember-form") && nodeOn(game.save, "ember-skin")) e.glyphBurn = { until: Math.max(e.glyphBurn?.until || 0, now + 2500), dps: Math.max(e.glyphBurn?.dps || 0, 3 + Math.round((game.save.level || 1) * .5)), tick: e.glyphBurn?.tick || 0 };
}
export function onConstellationKill(game) {
  const fc = activeSkill(game.save, "force-channel"); // either slot (Double Major)
  if (fc && nodeOn(game.save, "resonant-force")) fc.remaining = Math.min(fc.remaining + 1, 20);
  if (activeIs(game.save, "force-channel") && altOn(game.save, "resonant-force") && game.player.hp > 0) game.player.hp = Math.min(game.save.maxHp, game.player.hp + ALT_PASSIVES["resonant-force"].heal); // release 359: Harvest
}
export function onSkillEnded(game, id, now) {
  if (id === "ember-form" && nodeOn(game.save, "cinder-heart")) game.glyphWorld(now).blast(game.player.x + .5, game.player.y + .45, 2.6, 10 + 2 * (game.save.level || 1));
}
// Per frame: veil nodes react to wounds, Overflow speeds spells (Sanctuary heals on hits: SANCTUARY).
export function tickConstellation(game, dt, now) {
  const s = game.save, p = game.player, lost = game._cLastHp !== undefined ? game._cLastHp - p.hp : 0;
  const near = (r) => game.enemies.filter((e) => !e.dead && !e.untargetable && !unharmablePerson(e) && Math.hypot(e.x - p.x, e.y - p.y) < r);
  if (activeIs(s, "ember-form")) { // release 359: Kindling (when it begins), Ember Ward, Ember Mend
    const st = activeSkill(s, "ember-form");
    if (altOn(s, "cinder-heart") && !st.kindled) { st.kindled = true; const A = ALT_PASSIVES["cinder-heart"]; game.glyphWorld(now).blast(p.x + .5, p.y + .45, A.radius, A.damage + A.perLevel * (s.level || 1)); }
    if (lost > 0 && p.hp > 0 && altOn(s, "ember-skin")) { const A = ALT_PASSIVES["ember-skin"], foe = near(A.reach).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0]; if (foe) foe.glyphBurn = { until: Math.max(foe.glyphBurn?.until || 0, now + A.burnMs), dps: Math.max(foe.glyphBurn?.dps || 0, A.burnDps + Math.round((s.level || 1) * A.burnPerLevel)), tick: foe.glyphBurn?.tick || 0 }; }
    if (altOn(s, "colossus")) { const skill = APERTURE_SKILLS["ember-form"], span = (skill.duration + Math.max(0, skillRank(s, "ember-form") - 1)) * ALT_PASSIVES.colossus.duration; game._cEmber = (game._cEmber || 0) + s.maxHp * ALT_PASSIVES.colossus.mend / span * dt; const whole = Math.floor(game._cEmber); if (whole) { game._cEmber -= whole; const was = p.hp; p.hp = Math.min(s.maxHp, p.hp + whole); game.shareMountHeal?.(p.hp - was, now); } } // the ridden Triceratops takes a share (beast-mounts.ts MOUNT_HEAL)
  }
  if (activeIs(s, "veil-guard")) {
    if (lost > 0 && p.hp > 0) {
      if (altOn(s, "thorned-veil")) { const A = ALT_PASSIVES["thorned-veil"]; for (const foe of near(A.reach)) game.glyphWorld(now).damage(foe, Math.max(1, Math.round(lost * A.share))); } // release 359: Veil Pulse
      if (nodeOn(s, "mirror-veil") && !activeSkill(s, "veil-guard").mirrored) { activeSkill(s, "veil-guard").mirrored = true; p.hp += lost; game.message = "Mirror Veil turns the blow aside."; }
      else if (nodeOn(s, "thorned-veil")) { const foe = game.enemies.filter((e) => !e.dead && !e.untargetable && !unharmablePerson(e)).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0]; if (foe && Math.hypot(foe.x - p.x, foe.y - p.y) < 3) game.glyphWorld(now).damage(foe, Math.max(2, Math.round(lost * .3))); }
    }
  }
  if (activeIs(s, "force-channel") && altOn(s, "overflow")) for (const k of Object.keys(s.magicSkills?.cooldowns || {})) if (!k.startsWith("spell:") && k !== "force-channel") s.magicSkills.cooldowns[k] = Math.max(0, s.magicSkills.cooldowns[k] - dt * ALT_PASSIVES.overflow.rate); // release 359: Wellspring
  if (activeIs(s, "force-channel") && nodeOn(s, "overflow")) { game.spellCooldownRemaining = Math.max(0, game.spellCooldownRemaining - dt * .25); for (const k of Object.keys(s.magicSkills?.cooldowns || {})) if (k.startsWith("spell:")) s.magicSkills.cooldowns[k] = Math.max(0, s.magicSkills.cooldowns[k] - dt * .25); }
  game._cLastHp = p.hp;
}
// Rift Step aimed (Tim, 2026-11-12: "Rift Step aimed at a point, which can kill you by falling"; 2026-11-13: one rule in both views:
// tap steps, hold aims): a tap of the Rift Step button (let go within `hold` seconds) is the plain step along the way you move;
// holding it `hold` seconds arms the aim for `window` seconds, in Close View and the standard view alike (keyboard: tap F/G/C to step,
// hold to aim, then click the point); the next tap picks the point and the step goes there (game.ts pressSlot, armRiftAim and
// placeRiftAim, main.ts worldtap). The point must lie within the step's reach (flat distance), no more than `rise` levels above
// where the Wayfarer stands (`longStepRise` more with Long Step), on ground or a roof they can stand on, with no wall and no
// forbidden air (vehicle-gates.ts droneForbiddenAt) on the way (at most `samples` points tested). An invalid point is refused
// without a cast (the target ring shows red for `mark` seconds). Every Rift Step, aimed or not, falls by the ordinary rule.
// RIFT_AIM.levelTiles / airCap (Tim, 2026-12-22: "aiming into the air should take you as high as your Rift Step can take you"): in
// Close View's aim mode the step's reach is a distance along the aim line, not a flat one: one level of height costs `levelTiles`
// tiles of reach (the open world's drawn level, close-view-outdoor.ts OUTDOOR.terrain.level), so straight up rises reach /
// levelTiles levels and a slant shares the reach between height and distance (riftUpReach). `airCap` levels over where she stands
// is the most it ever rises; an interior's ceiling (game.interiorLiftCeiling) caps it lower. A ledge or a roof that high is a
// footing too. The standard view keeps `rise`.
export const RIFT_AIM = { levelTiles: 1.2, airCap: 10, rise: 2, longStepRise: 1, window: 4, samples: 40, mark: .7, hold: .3, armed: "Rift Step: tap where to step, or drag from the button (tap Rift Step to step to the mark).", armedLook: "Rift Step: drag from the button to look, let go to step to the crosshair (or tap Rift Step, or tap where to step)." }; // RIFT_AIM_PLAY (2026-12-02): the mark is the reticle
// The charges, rank and glyph mods of a step about to be taken, or null (with the message why).
function riftReady(game) {
  const s = game.save, st = s.magicSkills, rank = skillRank(s, "rift-step");
  if (!rank) { game.message = "Rift Step has not been learned."; return null; }
  if (st.riftAnchor) delete st.riftAnchor; // release 259: no recall; a recall point left by an older release is dropped
  const gm = skillGlyphMods(s, "rift-step"), charges = (nodeOn(s, "fold") ? 2 : 1) + gm.charges; // release 297: glyphs (Echo: a charge)
  st.riftCharges = Math.min(charges, st.riftCharges ?? charges);
  if (st.riftCharges < 1) { game.message = `Rift Step recovers in ${Math.ceil(st.cooldowns["rift-step"] || 0)}s.`; return null; }
  return { rank, gm, reach: RIFT.reach + rank + (nodeOn(s, "anchor") ? RIFT.longStep : 0) + gm.reach };
}
export function riftStepReady(game) { return !!riftReady(game); }
// The step's reach in tiles (no side effects), for the aim ring.
export function riftReachOf(save) { const rank = skillRank(save, "rift-step"); return rank ? RIFT.reach + rank + (nodeOn(save, "anchor") ? RIFT.longStep : 0) + skillGlyphMods(save, "rift-step").reach : 0; }
// The height a step leaves from: the roof stood on, a hop's held height, or the ground (levels).
function riftFrom(game) {
  const p = game.player, ground = game.elevationHere ? game.elevationHere(p.x, p.y) : 0, level = game.playerLevel ? game.playerLevel(true) : ground; /* never from the compass's spire (release review 2026-12-13) */
  return Math.max(Number.isFinite(level) ? level : ground, game.skyAir != null && game.jumpUntil > (game.lastUpdateNow || 0) ? game.skyAir : -Infinity);
}
// Where the step stands at (x, y) arriving from `level` (game.blinkFooting: roofs too), or the plain rule without it.
function riftFooting(game, world, x, y, level, rise = 0) {
  if (game.blinkFooting) return game.blinkFooting(x, y, level, rise);
  if (!world.canStand(x, y)) return null; const e = game.elevationHere ? game.elevationHere(x, y) : 0; return e <= level + rise ? { level: e, deck: null } : null;
}
// The step itself, once its end is chosen: wake, visuals, the move, the fall (game.landBlink), the charge and the cooldown.
function riftCommit(game, now, R, from, best, fromLevel) {
  const s = game.save, st = s.magicSkills, p = game.player, world = game.glyphWorld(now), len = Math.hypot(best.x - from.x, best.y - from.y), dx = len ? (best.x - from.x) / len : 0, dy = len ? (best.y - from.y) / len : 0;
  if (altOn(s, "anchor")) { const A = ALT_PASSIVES.anchor; world.blast(from.x + .5, from.y + .45, A.radius, A.damage + A.perLevel * (s.level || 1)); } // release 359: Rift Echo
  if (nodeOn(s, "rift-wake")) { const hit = new Set(); for (let t = 0; t <= len; t += .4) for (const e of game.enemies) if (!e.dead && !e.untargetable && !unharmablePerson(e) && !hit.has(e.id) && Math.hypot(e.x - (from.x + dx * t), e.y - (from.y + dy * t)) < .8) { hit.add(e.id); world.damage(e, 6 + Math.round(1.5 * (s.level || 1))); } }
  (game.glyphVisuals ||= []).push({ kind: "arc", x: from.x + .5, y: from.y + .45, tx: best.x + .5, ty: best.y + .45, color: "#b48cff", life: .3, max: .3 });
  game.chainInto?.("rift", now); // game.ts CHAIN: out of the air the step keeps her carried speed (eased out after it, on the ground it lands on too); a glide carries on
  p.x = best.x; p.y = best.y; p.invulnerableUntil = Math.max(p.invulnerableUntil || 0, now + (altOn(s, "rift-wake") ? ALT_PASSIVES["rift-wake"].guardMs : 150));
  st.riftCharges -= 1; st.cooldowns["rift-step"] = Math.max(st.cooldowns["rift-step"] || 0, riftCooldown(s, R.rank, R.gm));
  game.riftStepMine?.(from, best, st.riftCharges, now); // Glyph Mine × Rift Step (hit-cast-passives.ts RIFT_MINE): a mine where it began and where it lands
  if (skillInfusion({ magicSkills: { riftInfuse: 1 }, spellGlyphs: s.spellGlyphs }).length) st.riftInfuse = SKILL_INFUSE_AFTER_STEP; // release 297: its glyphs ride on hits for a while
  game.message = "Rift Step.";
  // Tim (2026-11-12): every Rift Step falls. An open glide or the drone's lift carries on in the air; anything else lands where it
  // arrived. A step taken while falling steps out of the fall (game.ts FALL_RESCUE.rift, Tim 2026-11-18).
  if (best.footing && game.landBlink && !(game.glide && game.glide.open !== false) && !game.droneLift) game.landBlink(best.footing, fromLevel, now); // FALL_RESCUE.rift: a great tree's closed freefall is stepped out of too
  game.sync();
  return true;
}
// Rift Step: an instant blink along the move (or aim) direction, stopping before walls, hazards and climbs. On a roof it goes on
// over the roof (and off its edge, a fall); it never rises.
export function riftStep(game, now) {
  const s = game.save, p = game.player, world = game.glyphWorld(now), R = riftReady(game); if (!R) return false;
  const d = p.lastMoveVector || s.lastAim || { x: 0, y: 1 }, m = Math.hypot(d.x, d.y) || 1, dx = d.x / m, dy = d.y / m;
  const startLevel = riftFrom(game), from = { x: p.x, y: p.y };
  let best = null;
  for (let t = .25; t <= R.reach + 1e-6; t += .25) {
    const x = from.x + dx * t, y = from.y + dy * t, footing = riftFooting(game, world, x, y, startLevel); // never blink up a ledge (or onto a higher roof)
    if (!footing && game.blinkInProp?.(x, y)) continue; // 926 bug 5: a solid prop is stepped through, never ended in
    if (!footing) break;
    best = { x, y, footing };
  }
  if (!best) { game.message = "There is no room to step through."; return false; }
  return riftCommit(game, now, R, from, best, startLevel);
}
// An aimed step whose point is inside a solid prop (game.blinkInProp; Close View play-through of 926, bug 5: it stood the Wayfarer
// inside the Watcher's tomb) lands at the nearest open spot beside it instead: rings `ring` tiles apart out to `out`, `angles`
// points each: on the first ring with a footing (clear of every prop, within reach), the point nearest the Wayfarer. Bounded.
export const RIFT_PROP_SNAP = Object.freeze({ ring: .25, out: 1.5, angles: 16 });
function riftBesideProp(game, world, at, fx, fy, reach, startLevel, rise) {
  const S = RIFT_PROP_SNAP;
  for (let r = S.ring; r <= S.out + 1e-6; r += S.ring) {
    let found = null, bestD = Infinity;
    for (let k = 0; k < S.angles; k++) { const a = k / S.angles * Math.PI * 2, x = at.x + Math.cos(a) * r, y = at.y + Math.sin(a) * r;
      if (Math.hypot(x + .5 - fx, y + .75 - fy) > reach + 1e-6 || game.blinkInProp(x, y)) continue;
      const footing = riftFooting(game, world, x, y, startLevel, rise); if (!footing) continue;
      const d = Math.hypot(x + .5 - fx, y + .75 - fy); if (d < bestD) { bestD = d; found = { x, y, footing }; } } // on a ring, the spot nearest the Wayfarer (the side they came from)
    if (found) return found;
  }
  return null;
}
// The aimed step to a point (the feet's point, as a tap gives it). False, and nothing spent, when the point is not one it can reach.
// AIM_SURFACE (Tim, 2026-12-25, climbing a great tree on his phone: "the reticle just needs to be where it is, and when I hit Rift Step
// it should take me to where the reticle is... if there's an available platform, it should place me on that platform"). An aim
// names a surface: Close View's crosshair meets a deck, a bough, a roof or the ground (close-view.ts AIM_POINT.level), and the
// standard view's reticle or tap is picked on the surface drawn under it (game.ts standardAimPick, each deck at its drawn height).
// The step stands on that surface (`tol` levels either way: a slope, a step's ease), or the point is refused; a point walked back
// from a refused one, or met at the reach (RIFT_AIM_PLAY), never ends in a drop of more than `walkDrop` levels under both where she
// stands and the surface aimed at (no fall to the ground under a deck she pointed at, nor off a deck's edge she did not point past). `pickRows`: the most tile rows the standard view's pick reads.
// `seeThrough`: a canopy deck that many levels or more over her (`off` the canopy layer, `on` it) is drawn faint so the climb under it
// shows (renderer.ts CANOPY_LAYER_DRAW.gap and .overhead, the same numbers): the pick looks through it to the wood or deck drawn
// under it, and takes it only when nothing else is drawn there.
export const RIFT_AIM_SURFACE = Object.freeze({ tol: .6, walkDrop: 1, pickRows: 64, seeThrough: Object.freeze({ off: 2, on: 3 }) });
// The footing of the surface at `want` levels at (x, y), or null when that surface is not there (or cannot be stood on).
function namedFooting(game, world, x, y, want) { const T = RIFT_AIM_SURFACE.tol, f = riftFooting(game, world, x, y, want, T); return f && f.level >= want - T - 1e-6 ? f : null; }
// The levels an aimed step may rise at `flat` tiles out with `reach` tiles of reach (RIFT_AIM.levelTiles, airCap). Pure.
export function riftUpReach(reach, flat) { const A = RIFT_AIM, r = Number(reach) || 0, f = Math.max(0, Number(flat) || 0); return f >= r ? 0 : Math.min(A.airCap, Math.sqrt(r * r - f * f) / A.levelTiles); }
export function riftAimCheck(game, target, now = game.lastUpdateNow || 0, up = 0, want = null) {
  const s = game.save, p = game.player, world = game.glyphWorld(now), R = riftReady(game); if (!R) return { ok: false, why: "charges" };
  const tx = Number(target?.x), ty = Number(target?.y); if (!Number.isFinite(tx) || !Number.isFinite(ty)) return { ok: false, why: "point" };
  const fx = p.x + .5, fy = p.y + .75, dist = Math.hypot(tx - fx, ty - fy);
  if (dist > R.reach + 1e-6) return { ok: false, why: "reach", reach: R.reach };
  const startLevel = riftFrom(game), rise = Math.max(RIFT_AIM.rise + (nodeOn(s, "anchor") ? RIFT_AIM.longStepRise : 0), Number(up) || 0), best = { x: tx - .5, y: ty - .75 }; // `up`: Close View's aim (riftUpReach), a ledge that high
  // AIM_SURFACE: `want` is the level of the surface the aim names (a deck, a bough, a roof or the ground under the reticle): the step
  // stands on that surface or on nothing (it never drops through to the ground under a deck it cannot reach), and only within rise.
  const named = want != null && Number.isFinite(Number(want)), T = RIFT_AIM_SURFACE.tol;
  if (named && Number(want) > startLevel + rise + T) return { ok: false, why: "high" };
  let footing = named ? namedFooting(game, world, best.x, best.y, Number(want)) : riftFooting(game, world, best.x, best.y, startLevel, rise);
  if (!footing && game.blinkInProp?.(best.x, best.y)) { const near = riftBesideProp(game, world, best, fx, fy, R.reach, startLevel, rise); if (near) { best.x = near.x; best.y = near.y; footing = near.footing; } } // 926 bug 5
  if (!footing) return { ok: false, why: "footing" };
  if (game.blinkPathClear && !game.blinkPathClear(p.x, p.y, best.x, best.y, RIFT_AIM.samples, Math.max(startLevel, footing.level))) return { ok: false, why: "path" };
  best.footing = footing; return { ok: true, R, best, startLevel, level: footing.level };
}
export function riftStepTo(game, now, target) {
  const c = riftAimCheck(game, target, now);
  if (!c.ok) { if (c.why !== "charges") game.message = c.why === "reach" ? `Rift Step reaches ${c.reach} tiles.` : c.why === "path" ? "Something on the way turns the step aside." : "Rift Step cannot stand there."; return false; }
  return riftCommit(game, now, c.R, { x: game.player.x, y: game.player.y }, c.best, c.startLevel);
}
// The player's aim (Tim, 2026-12-02: "the aim mode for Rift Step doesn't let you go into the air or make the reticle... it
// doesn't let you aim in any direction"; the same for Shadow Clone). riftAimCheck above stays the exact rule for one point
// (solvers and tests use it); the aimed step a player takes goes through RIFT_AIM_PLAY instead:
// - any direction: a point past the reach is taken at the reach along the same line (no refusal), and a point the step cannot
//   take (a wall, a cliff higher than `rise`, a hazard, forbidden air) is walked back toward the Wayfarer, `back` tiles at a
//   time (bounded by the reach), to the farthest point riftAimCheck accepts. Only a line with no such point is refused (red).
// - into the air: an aimed height (`air`, levels: Close View's tap on the sky or a wall face, closeViewAimPick) puts the arrival
//   that high over its footing, never above where the Wayfarer stands plus `rise` (`longStepRise` more with Long Step), and only
//   where falls apply (game.fallApplies); the step then falls from there by the ordinary rule (game.landBlink, fallDamage).
// - the reticle: while the aim is armed, the point a step would take now (riftAimPreview) is drawn in both views; it follows the
//   way the Wayfarer moves or faces, or a drag from the held button (`dragPx` CSS px of drag is the whole reach; under `dragDead`
//   px is no drag), and is worked out again at most every `previewEvery` seconds (bounded: at most reach / back points).
export const RIFT_AIM_PLAY = Object.freeze({ back: .25, dragPx: 90, dragDead: 14, previewEvery: .1 });
// The point an aimed step would take toward `target` ({ x, y }, the feet's point), with an optional aimed height `air` (levels):
// { ok, R, best, startLevel, arrive, point: { x, y } (the feet's point it lands on), air (the arrival height, or null) } or
// { ok: false, why }. No side effects but riftReady's message when no charge is left.
export function riftAimResolve(game, target, now = game.lastUpdateNow || 0, air = null, up = null) {
  up = up ?? !!game.riftAimWanted?.(); // Close View aims along the aim line (RIFT_AIM.levelTiles); the standard view keeps `rise`
  const s = game.save, p = game.player, R = riftReady(game); if (!R) return { ok: false, why: "charges" };
  let tx = Number(target?.x), ty = Number(target?.y); if (!Number.isFinite(tx) || !Number.isFinite(ty)) return { ok: false, why: "point" };
  const fx = p.x + .5, fy = p.y + .75; let dx = tx - fx, dy = ty - fy, dist = Math.hypot(dx, dy);
  const clamped = dist > R.reach + 1e-6; if (clamped) { const k = R.reach / dist; dx *= k; dy *= k; dist = R.reach; tx = fx + dx; ty = fy + dy; } // any direction: the reach along the line
  const B = RIFT_AIM_PLAY.back, n = Math.min(Math.ceil(dist / B), Math.ceil(R.reach / B) + 1);
  const want = target?.level != null && Number.isFinite(Number(target.level)) ? Number(target.level) : null, from0 = riftFrom(game), floor = Math.min(from0, want ?? from0) - RIFT_AIM_SURFACE.walkDrop; // AIM_SURFACE: a walked-back (or reach-met) point never ends in a drop she did not aim at
  let c = null, walked = false;
  for (let i = 0; i <= n; i++) { const k = n ? 1 - i / n : 1; if (dist * k < B * .5 && i > 0) break; // never the Wayfarer's own spot
    const q = riftAimCheck(game, { x: fx + dx * k, y: fy + dy * k }, now, up ? riftUpReach(R.reach, dist * k) : 0, i === 0 && !clamped ? want : null); if (q.ok && (i === 0 && !clamped || q.level >= floor - 1e-6)) { c = q; walked = i > 0; break; } if (q.why === "charges") return q; }
  if (!c) return { ok: false, why: "footing" };
  const startLevel = c.startLevel, rise = RIFT_AIM.rise + (nodeOn(s, "anchor") ? RIFT_AIM.longStepRise : 0);
  let top = startLevel + (up ? Math.max(rise, riftUpReach(R.reach, Math.hypot(c.best.x + .5 - fx, c.best.y + .75 - fy))) : rise);
  if (up && game.area === "dungeon" && game.interiorLiftCeiling) { const ceil = Number(game.interiorLiftCeiling(c.best.x, c.best.y)); if (Number.isFinite(ceil)) top = Math.min(top, ceil); } // an interior's ceiling
  let arrive = startLevel, lifted = null;
  if (Number.isFinite(air) && (!game.fallApplies || game.fallApplies())) { const a = Math.min(Number(air), top); if (a > Math.max(startLevel, c.level) + 1e-6) { arrive = a; lifted = a; } }
  if (lifted != null && game.blinkPathClear && !game.blinkPathClear(p.x, p.y, c.best.x, c.best.y, RIFT_AIM.samples, Math.max(arrive, c.level))) { arrive = startLevel; lifted = null; } // the air height's own way (a roof's walls under it)
  return { ok: true, R: c.R, best: c.best, startLevel, arrive, level: c.level, deck: c.best.footing?.deck?.id ?? null, air: lifted, point: { x: c.best.x + .5, y: c.best.y + .75 }, missed: (walked || clamped) && (want != null || !game.riftAimWanted?.()) }; // missed (AIM_SURFACE): the surface aimed at is not where the step goes
}
// The aimed step a player takes (placeRiftAim, the button let go after a drag): riftAimResolve, then the step. Refused with the
// message why (nothing spent).
export function riftStepAimed(game, now, target, air = null) {
  const c = riftAimResolve(game, target, now, air);
  if (!c.ok) { if (c.why !== "charges") game.message = c.why === "point" ? "Rift Step: no point to step to." : "Rift Step cannot stand anywhere that way."; return false; }
  return riftCommit(game, now, c.R, { x: game.player.x, y: game.player.y }, c.best, c.arrive);
}
// Aerial Step's charges (Tim, 2026-11-15): APERTURE_SKILLS["aerial-step"].charges, and Quickened Stride's (Quickening's secondary
// form, chosen and open) on top. The count is save.magicSkills.aerialCharges (additive; absent reads as full, or one short while the
// old single cooldown still runs); each spent charge comes back on cooldowns["aerial-step"], one at a time, as Rift Step's do.
export const quickenedStride = (save) => skillRank(save, "quickening") > 0 && altChosen(save, "quickening");
export const aerialChargeMax = (save) => Math.max(1, Math.floor(Number(APERTURE_SKILLS["aerial-step"].charges) || 1)) + (quickenedStride(save) ? ALT_PASSIVES.quickening.charges : 0);
export function aerialChargesNow(save) {
  const st = save.magicSkills, max = aerialChargeMax(save); if (!st) return max;
  const n = Number(st.aerialCharges), have = Number.isFinite(n) ? Math.max(0, Math.floor(n)) : (st.cooldowns?.["aerial-step"] || 0) > 0 ? max - 1 : max;
  return Math.min(max, have);
}
// One frame of recharge (after the cooldowns have ticked): a finished cooldown returns a charge and starts the next while one is missing.
export function tickAerialCharges(save, cooldown) {
  const st = save.magicSkills; if (!st || !skillRank(save, "aerial-step")) return;
  const max = aerialChargeMax(save); let n = aerialChargesNow(save);
  if (n < max && (st.cooldowns["aerial-step"] || 0) <= 0) { n += 1; if (n < max) st.cooldowns["aerial-step"] = cooldown; }
  st.aerialCharges = n;
}
export function tickRiftCharges(save) {
  const st = save.magicSkills; if (!st || !skillRank(save, "rift-step")) return;
  const gm = skillGlyphMods(save, "rift-step"), charges = (nodeOn(save, "fold") ? 2 : 1) + gm.charges;
  if ((st.cooldowns["rift-step"] || 0) <= 0 && (st.riftCharges ?? charges) < charges) { st.riftCharges = (st.riftCharges ?? 0) + 1; if (st.riftCharges < charges) st.cooldowns["rift-step"] = riftCooldown(save, skillRank(save, "rift-step"), gm); }
}

// ---------------------------------------------------------------- awakenings
export function awakenCheck(save, slot) {
  const item = save.equipment?.[slot];
  if (!item || (slot !== "primary" && slot !== "secondary")) return { ok: false, message: "Only a primary weapon or a tool can awaken." };
  if (item.awakened) return { ok: false, message: `${item.name} is already awakened.` };
  if (!explorationGateOpen(save, "awakened:awakening")) return { ok: false, message: `${AWAKEN_WAIT} (Exploration: awakening opens at the ${APERTURE_BANDS[EXPLORATION.gates["awakened:awakening"].tier].name} band of the Aperture.)` };
  const n = normalizeItemUpgrade(item), cap = UPGRADE_CAPS[itemTier(n)];
  if ((n.upgradeRank || 0) < cap) return { ok: false, message: `Strengthen ${item.name} to +${cap} first (now +${n.upgradeRank || 0}).` };
  const reso = resonancesOf(item.glyphs || []);
  if (!reso.length) return { ok: false, message: `${item.name} must hold a Resonance in its sockets.` };
  return { ok: true, resonance: reso[0], message: `${item.name} can awaken in ${RESONANCES[reso[0]].name}.` };
}
// Sela's line while Exploration holds awakening back (design 3.6: it opens at Infinite II).
export const AWAKEN_WAIT = "Sela turns the piece over. \"Something in your steel is asleep, not dead. Not yet, though.\"";
export function awaken(save, slot) {
  const check = awakenCheck(save, slot);
  if (!check.ok) return check;
  if ((save.materials.lumenDust || 0) < AWAKEN_COST) return { ok: false, message: `Awakening needs ${AWAKEN_COST} lumen dust.` };
  save.materials.lumenDust -= AWAKEN_COST;
  const item = save.equipment[slot];
  item.awakened = { resonance: check.resonance, version: CONSTELLATION_VERSION }; normalizeSockets(item); // 2026-11-25: and opens AWAKENED_SOCKETS more glyph sockets (glyphs.ts socketCount)
  return { ok: true, message: `${item.name} awakens in ${RESONANCES[check.resonance].name}, and opens ${AWAKENED_SOCKETS === 1 ? "a new glyph socket" : `${AWAKENED_SOCKETS} new glyph sockets`}. ${slot === "primary" ? isQuandrixStaff(item) ? "Hold Attack to slam your last hand down; let go in the ring's gold window for a perfect burst. Let go early and it stays, working, until its charge runs out." : `${awakenedMove(item).name}: ${awakenedMove(item).text}.` : awakenedToolText(item, true)}` };
}
// An awakened tool: the Hammerfall claps (brawler-spells.ts HAMMER_CLAP), the Great Sweep freezes what its blades touch (great-sweep.ts SWEEP_FREEZE); every other tool fans its shots.
function awakenedToolText(item, sentence = false) {
  if (rangedWeapon(item)?.brawlerTool === "great-sweep") return sentence ? "Whatever its blade touches now freezes (with Mirage of Blades, whatever the blades cut); bosses freeze after many touches." : "whatever its blade touches freezes (with Mirage of Blades, the blades too); bosses after many touches";
  if (rangedWeapon(item)?.nunchaku) return sentence ? "Prismatic Burst: every third slash that lands implodes at the first foe it struck; linked with the Iron Fists, in its element with all three of the Chromatic statuses." : "Prismatic Burst: every third slash that lands implodes at its first foe (linked: every Chromatic status)"; // tool-nunchaku.ts NUNCHAKU.prismatic
  if (rangedWeapon(item)?.brawlerTool === "hammerfall") return sentence ? `Clap: ${HAMMER_CLAP.text}.` : `Clap: ${HAMMER_CLAP.text}`;
  if (rangedWeapon(item)?.cloudfront) return sentence ? "Your own cloud now rains: foes under it are Soaked (lightning chains farther and hits harder on them), puddles carry a bolt to every foe in them, and each tool press also sends a wave of water." : "Rain cloud: your own cloud rains and Soaks foes, puddles carry its bolts, and each tool press also sends a wave";
  return sentence ? "Every shot now fans into three." : "every shot fans into three";
}
// The Quandrix Staff's awakening is its own (quandrix-staff.ts QUANDRIX.slam): the held slam replaces the crescent. Every
// other primary has its own move (weapon-arts.ts AWAKENED_ARTS, run by awakened-arts.ts), found by the weapon it belongs to.
// The Bender's Gourd's awakening is its own too (benders-gourd.ts BENDERS_GOURD.crash): Tide Crash, run by its own press.
const GOURD_AWAKE = Object.freeze({ name: "Tide Crash", text: `every ${BENDERS_GOURD.crash.every}rd fist is brought down by both hands, striking all within ${BENDERS_GOURD.crash.radius} tiles and leaving a tide pool that Soaks; Slipstream grows faster (+${Math.round(BENDERS_GOURD.slipstream.awakenedPer * 100)}% a stack)` });
// The Architect's Compass's awakening is its own (architects-compass.ts ARCHITECTS_COMPASS.awakened): Grinding Tiles.
const COMPASS_AWAKE = Object.freeze({ name: "Grinding Tiles", get text() { const A = ARCHITECTS_COMPASS.awakened; return `every third Raise sets the top tiles of your blocks spinning in place for ${A.seconds} s, grinding foes within ${A.radius} tiles`; } });
// The Greatbow's awakening is its own (greatbow.ts GREATBOW.awakened): Spiral Volley, run by its full draw.
const BOW_AWAKE = Object.freeze({ name: "Spiral Volley", get text() { return `the full draw's side arrows spiral around the great arrow, cutting what they pass (up to ${GREATBOW.awakened.cap} times a foe), then drill the foe it stops on`; } });
// The Trephining Blade's awakening is its own (trephining-blade.ts TREPHINING_BLADE.awakened): Heartstring.
const BLADE_AWAKE = Object.freeze({ name: "Heartstring", text: "every third blood slash threads its foe; a moment later the thread snaps for a share of a hit and wins back Owed blood at double the rate" });
// The Rampart Staff's awakening is its own (rampart-staff.ts RAMPART_STAFF.keynote): the Keynote.
const RAMPART_AWAKE = Object.freeze({ name: "Keynote", text: "every third slam rings out from you, striking every foe close round you with a short stagger" });
// The Ascetic's Headdress's awakening is its own (ascetic-headdress.ts ASCETIC.awakened): by mode (Tim, 2026-12-25).
const HEADDRESS_AWAKE = Object.freeze({ name: "Viscera Rite", get text() { const A = ASCETIC.awakened, U = A.aura, P = A.puddle;
  return `Tainted Ground draws foes in and a Viscera Eruption bursts in it every ${A.every} s; with Viscera Spikes set, a burning Viscera Aura grows round you with the gauge (up to ${U.radius} tiles), burning the foes inside and banking heat that your next Smite Pop releases, each spike leaves a Tainted Puddle for ${P.secs} s (foes in it take +${Math.round(ASCETIC.ground.taken * 100)}% and are slowed), and Smite Pop hits ${Math.round((ASCETIC.pop.awake - 1) * 100)}% harder`; } });
function awakenedMove(item) {
  const key = weaponKey(item); if (key === "ascetic-headdress") return HEADDRESS_AWAKE; if (key === "moonbeam") return { name: "Moonbeam", text: "fill the moon with landed Moon Phase rapier attacks, then fully charge to transform for ten attack uses; a completed full spin/dash refunds two uses; the jagged moonblade casts piercing crescents" }; if (key === "benders-gourd") return GOURD_AWAKE; if (key === "rampart-staff") return RAMPART_AWAKE; if (key === "greatbow") return BOW_AWAKE; if (key === "architects-compass") return COMPASS_AWAKE; if (key === "trephining-blade") return BLADE_AWAKE; for (const id of AWAKENED_IDS) if (AWAKENED_ARTS.moves[id].weapon === key) return AWAKENED_ARTS.moves[id];
  return { name: "Crescent", text: "every third swing releases a piercing crescent" };
}
export const awakenedText = (item) => item?.awakened ? `Awakened · ${RESONANCES[item.awakened.resonance]?.name || "Resonance"} · ${item.slot === "primary" ? isQuandrixStaff(item) ? "hold Attack to slam the last hand down (with Mage's Hand it becomes a suction cup that yanks foes in hard, then keeps drawing them), while every other hand flies to your target and claps; a perfect release bursts strongest" : `${awakenedMove(item).name}: ${awakenedMove(item).text}` : awakenedToolText(item)}` : "";
