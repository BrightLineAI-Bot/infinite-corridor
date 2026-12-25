// Relic armour (Tim, 2026-12-24: "a couple of relic armor pieces... maybe none of these armors should really be huge boons...
// the only thing we're really moving is defense"). Eleven chest pieces, each found once a world (relic-armor-find.ts: its own site,
// sensed and led to by the Relic Hunter), then rolled with ordinary armour drops and as a strong foe's relic drop. This module is
// the data and the pure reads over the save: every number is in RELIC_ARMOR; game.ts, glyphs.ts, spell-cast.ts and spell-aegis.ts
// call the reads below. Light on purpose (no imports), so types.ts, items.ts and glyphs.ts can read it without a cycle.
//
// THE ITEM: an ordinary armour item (slot "armor": power, tier, affixes, sockets, ranks, refinement all as any armour) that carries
// `relicArmor: "<id>"`, one of RELIC_ARMOR_IDS. That field is the piece's identity: its effects, its Pack lines, and the worn look
// (save.equipment.armor.relicArmor, read by the renderers' looks table). An unknown id is no relic armour (plain armour).
//
// THE EFFECTS, only while the piece is worn (save.equipment.armor), each through the path that stat already takes:
//   guard   the share of the armour's own resistance (power × 2.5%) it gives: 1 is ordinary armour, below 1 thinner, above 1
//           heavier (game.ts characterStats). The trade-off of most pieces is here, as Tim asked.
//   bonus   added to game.ts armorGlyphBonus (the meals', marginalia's and glyphs' path): attackDamage (blows: melee and physical
//           tool shots), spellDamage (all magic: spells and magic tool shots), attackSpeed, spellCooldown (spells and Aperture
//           skills), move, staminaRegen, dodgeCost, reach, hp (maximum health ×), damageTaken. A positive speed, recovery or
//           movement share never lifts the sum past the Aperture board's ceilings (aperture-board.ts SPEED_CEILING, MOVE_CEILING);
//           a negative one (the Adamant Plate's slower swings) is taken as it is.
//   spell   spells only (spell-cast.ts: every cast's damage, the payload, Imbue Weapon), on top of the magic bonus.
//   tool    every tool attack (glyphs.ts hostLoadout "tool": the same multiple a tool glyph's damage takes).
//   melee   every weapon attack, physical or magic (glyphs.ts hostLoadout "melee": the multiple a weapon glyph's damage takes).
//   poise   the Adamant Plate's Steadfast: a stun or knockdown lasts `stun` as long, a knockback or pull carries `push` as far.
//   heal    the Apothecary's Coat: `share` of maximum health every `every` s while hurt and alive (game.ts update).
//   status  the Timemaster's Garb (Tim, 2026-12-24: "any damage over time or any lingering effect that's placed on an enemy"):
//           `damage` on every damage over time she lays (burns, Cripple, the Greatbow's and the Trephining Blade's bleeds, the Skull
//           Clamp's ember burn) and every damaging field she lays on the ground, `duration` on every lingering effect she lays on a foe
//           and every field that is not a spell's, once per new laying (RELIC_STATUS_REACH).
//   time    the Timemaster's Garb: her own spells' fields, buffs and clone, and her Aperture skills, last this much longer.
// Save: save[id] = { v, unlocked, find } for each piece (as save.greatbow; additive at schema 14; ensureRelicArmor from freshSave
// and migrateSave; unknown fields kept; a later version is kept as it is).
const f = Object.freeze;
export const RELIC_ARMOR_VERSION = 1;
export const RELIC_ARMOR = f({
  // ALL magic up (spells, magic weapon blows, magic tool shots, magic procs: the spellDamage path), armour thin: the glass mage's
  // cloak. Tim said 12% "could be smaller": 9%. Broad, so smaller than the Spellshaper's Vestments' spells-only 14% (a pure caster
  // picks the Vestments, a mixed magic build the cloak).
  spiderSilkCloak: f({ name: "Spider Silk Cloak", property: "silk", guard: .5, bonus: f({ spellDamage: .09, damageTaken: .05, dodgeCost: .08 }),
    flavour: "Grey silk spun by something patient. It drinks the light of a spell and gives it back brighter, and stops almost nothing.",
    site: "a silk-hung hollow", siteName: "Silk-hung hollow", found: "Silk strung between dead branches; the cloak hangs in the web, light as breath." }),
  // A pretty good defence boost, slower swings, and one modest perk of its own (Steadfast).
  adamantPlate: f({ name: "Adamant Plate", property: "adamant", guard: 1.4, bonus: f({ attackSpeed: -.1 }), poise: f({ stun: .6, push: .6 }),
    flavour: "Plate that rings like a bell and will not dent. It turns blows aside and holds you on your feet, and every swing comes heavier.",
    site: "a cold anvil", siteName: "Cold anvil", found: "An anvil gone cold under a fallen lean-to; the plate laid on it has never taken a mark." }),
  // More from every blow, little armour; a hardier body under it.
  berserkerEmblem: f({ name: "Berserker's Emblem", property: "fury", guard: .55, bonus: f({ attackDamage: .1, hp: .05 }),
    flavour: "A chain of dark links across the chest and a winged beast-crest at its heart. It asks you to fight with nothing to hide behind.",
    site: "a war-camp's ashes", siteName: "War-camp ashes", found: "A ring of burnt stakes round a cold fire; the crest hangs from the centre post on its chain." }),
  // Steady healing, modest armour, nothing else.
  apothecaryCoat: f({ name: "Apothecary's Coat", property: "remedy", guard: .8, bonus: null, heal: f({ share: .012, every: 3 }),
    flavour: "A field medic's white coat, its pockets still full of folded remedies. Your wounds close a little at a time while you wear it.",
    site: "an abandoned field tent", siteName: "Field tent", found: "A torn medic's tent, cots overturned; the coat on its peg still smells of clean herbs." }),
  // Quicker on your feet and with your hands (Tim, 2026-12-24: no damage drawback).
  pressureSuit: f({ name: "Pressure Suit", property: "pressure", guard: .9, bonus: f({ move: .08, attackSpeed: .08 }),
    flavour: "A close-fitting suit of riveted seams that hums when you move. Everything comes faster.",
    site: "a sealed diver's locker", siteName: "Sealed locker", found: "A riveted locker half sunk in the earth; the suit inside hisses as the seal breaks." }),
  // Cooldowns, nothing else.
  tacticalBodyArmor: f({ name: "Tactical Body Armor", property: "tactical", guard: .9, bonus: f({ spellCooldown: .1 }),
    flavour: "Strapped plates and a dozen pouches, every buckle where your hand expects it. Spells and skills come back sooner.",
    site: "a collapsed watch-bunker", siteName: "Watch-bunker", found: "Sandbags and a cracked steel door; the vest still hangs buckled on its rack inside." }),
  // Spells only, more than the cloak's magic; thin.
  spellshaperVestments: f({ name: "Spellshaper's Vestments", property: "script", guard: .6, bonus: null, spell: .14,
    flavour: "Layered vestments threaded with a faint, moving script. They shape a spell as it leaves you; a tool's shot they leave alone.",
    site: "a reader's lectern", siteName: "Reader's lectern", found: "A stone lectern in the open, its book long gone; the vestments lie folded beneath it." }),
  // Stamina back faster, a little quicker on the road.
  marathonGambeson: f({ name: "Marathon Gambeson", property: "stride", guard: .85, bonus: f({ staminaRegen: .25, move: .03 }),
    flavour: "A quilted courier's gambeson, worn thin at the shoulders by a thousand roads. Your breath comes back before you miss it.",
    site: "a runner's waystation", siteName: "Runner's waystation", found: "A courier's waystation by a dry trough; the gambeson hangs by the door, ready for the road." }),
  // Tool attacks hit harder and reach a little further.
  trickShotMantle: f({ name: "Trick Shot Mantle", property: "trick", guard: .75, bonus: f({ reach: .05 }), tool: .12,
    flavour: "A short mantle with a dozen loops for spare shot. It steadies the hand that holds the tool.",
    site: "an old target range", siteName: "Target range", found: "Straw targets riddled with old shots; the mantle is draped over the last of them." }),
  // Every lingering effect you lay on a foe lasts longer and every damage over time bites harder, and your own spells and skills last a little longer; thin. Two parts, so each small.
  // `time` (your spells' and skills' durations) is its own field so it can move to another piece if Tim decides.
  timemastersGarb: f({ name: "Timemaster's Garb", property: "hourglass", guard: .6, bonus: null, status: f({ damage: .08, duration: .12 }), time: .08,
    flavour: "A long coat stitched with hour-marks that never quite line up. What you set in motion keeps going a little after it should stop.",
    site: "a stopped clocktower", siteName: "Stopped clocktower", found: "A squat clocktower whose hands stand still; the garb hangs folded in the works behind the face." }),
  // Every attack made with the weapon, of any damage type (swings, punches, weapon arts, a magic weapon's blows), and nothing else;
  // near-ordinary armour. Narrower than the Berserker's Emblem (all physical blows, tools too, thin armour), so its share is larger
  // (Tim: a pure weapon-swinger should have a real reason to pick it): 14% against the Emblem's 10%.
  soldiersUniform: f({ name: "Soldier's Uniform", property: "drill", guard: .9, bonus: null, melee: .14,
    flavour: "The fitted coat of a star-legion long disbanded, its drill-braid still bright. It remembers the forms, and your weapon follows them.",
    site: "a fallen legion's drop-pod", siteName: "Drop-pod", found: "A scorched drop-pod split on landing; the uniform is still racked inside, pressed and buttoned." }),
});
export const RELIC_ARMOR_IDS = f(Object.keys(RELIC_ARMOR));
// The ordinary armour drops (items.ts generateItem from game.ts obtainDrop): once any piece is found, `share` of armour drops are a
// found piece (uniform among those found), from its own stream, rolled last, so no older roll moves and a journey with none
// found drops exactly as before.
export const RELIC_ARMOR_LOOT = f({ share: .12, stream: "relic-armor-loot:v1" });

const plain = (v) => !!v && typeof v === "object" && !Array.isArray(v);
export const isRelicArmorId = (id) => typeof id === "string" && Object.prototype.hasOwnProperty.call(RELIC_ARMOR, id);
export const relicArmorOf = (item) => (item && item.slot === "armor" && isRelicArmorId(item.relicArmor) ? item.relicArmor : null);
export const wornRelicArmor = (save) => relicArmorOf(save?.equipment?.armor);
export const relicArmorSpec = (id) => (isRelicArmorId(id) ? RELIC_ARMOR[id] : null);

// ---------------------------------------------------------------- the reads (no allocation: table objects or constants)
export const relicArmorGuard = (item) => { const id = relicArmorOf(item); return id ? RELIC_ARMOR[id].guard : 1; };
export const relicArmorBonus = (save) => { const id = wornRelicArmor(save); return id ? RELIC_ARMOR[id].bonus : null; };
export const relicSpellScale = (save) => { const id = wornRelicArmor(save); return id ? 1 + (RELIC_ARMOR[id].spell || 0) : 1; };
export const relicMeleeScale = (save) => { const id = wornRelicArmor(save); return id ? 1 + (RELIC_ARMOR[id].melee || 0) : 1; };
export const relicToolScale = (save) => { const id = wornRelicArmor(save); return id ? 1 + (RELIC_ARMOR[id].tool || 0) : 1; };
// The Timemaster's Garb: every lingering effect the Wayfarer lays on a foe (RELIC_STATUS_REACH lists them and where each is laid),
// how hard those that deal damage over time hit and how long a newly laid one runs; and her own spells' and skills' durations
// (spell-cast.ts, spell-aegis.ts, spell-clone.ts, spell-skills.ts). Exactly 1 without it.
// A duration is stretched where the effect is laid (its full time x the stretch, so a refresh sets it again and never compounds), or
// for burns and slows, which many sources write straight onto the foe, once per new end (glyphs.ts tickGlyphStatus). A saved
// effect's normaliser allows its full time x RELIC_STATUS_STRETCH_MAX, so a reload keeps the stretch (never more than that bound).
export const RELIC_STATUS_STRETCH_MAX = 2;
export const relicStatusDamage = (save) => { const id = wornRelicArmor(save); return id && RELIC_ARMOR[id].status ? 1 + RELIC_ARMOR[id].status.damage : 1; };
export const relicStatusDuration = (save) => { const id = wornRelicArmor(save); return id && RELIC_ARMOR[id].status ? Math.min(RELIC_STATUS_STRETCH_MAX, 1 + RELIC_ARMOR[id].status.duration) : 1; };
// What the Garb's `status` reaches (words and the tests' inventory; `dot` true: it deals damage over time and takes `damage` too).
export const RELIC_STATUS_REACH = f([
  f({ id: "burn", name: "burns", dot: true, where: "glyphs.ts tickGlyphStatus (every source's e.glyphBurn)" }),
  f({ id: "cripple", name: "Cripple", dot: true, where: "cripple.ts applyCripple / game.ts tickCripples" }),
  f({ id: "greatbowBleed", name: "the Greatbow's bleed", dot: true, where: "greatbow.ts bleedFoe" }),
  f({ id: "searingBleed", name: "Searing Bleed", dot: true, where: "trephining-blade.ts searingBleed" }),
  f({ id: "clampBurn", name: "the Skull Clamp's ember burn", dot: true, where: "skull-clamp.ts (BURN)" }),
  f({ id: "slow", name: "slows", where: "glyphs.ts tickGlyphStatus (every source's e.glyphSlow)" }),
  f({ id: "encumbered", name: "Encumbered", where: "hit-cast-passives.ts pullBuild" }),
  f({ id: "tempo", name: "Tempo's mark", where: "hit-cast-passives.ts tempoCount" }),
  f({ id: "dusk", name: "Arcane Edge's dusk weakness", where: "hit-cast-passives.ts edgeTouch" }),
  f({ id: "plague", name: "the Plague Mines' gas mark", where: "plague-mines.js?v=r1426-f456f7887cf4" }),
  f({ id: "soaked", name: "Soaked", where: "cloudfront.ts soak / soakFoe" }),
  f({ id: "shocked", name: "Shocked and Electrified", where: "cloudfront.ts shock / shockFoe" }),
  f({ id: "huntersMark", name: "the Greatbow's Hunter's Mark", where: "greatbow.ts markFoe" }),
  f({ id: "clampTide", name: "the Skull Clamp's tide", where: "skull-clamp.ts (TIDE)" }),
  f({ id: "queenEtch", name: "the Queen's Etching", where: "machine-queen.ts queenEtch" }),
  f({ id: "limbs", name: "Borrowed Limbs' plucked arm", where: "lemur-echo.js?v=r1426-f456f7887cf4" }),
  f({ id: "ankyloDaze", name: "the Eyes' confusion", where: "ankylo-calm.ts ankyloPulse" }),
  f({ id: "freeze", name: "the Great Sweep's freeze", where: "great-sweep.ts sweepFreezeTouch" }),
  f({ id: "spellRune", name: "Spell Runes", where: "awakened-arts.js?v=r1426-f456f7887cf4" }),
  // the ground she lays (Tim, 2026-12-24): a damaging field takes `damage` on its ticks; a field that is not a spell's lives its life x
  // `duration`, once as it is laid (a spell's field takes `time` instead: never both)
  f({ id: "plagueGas", name: "the Plague Mines' gas cloud", dot: true, ground: true, where: "plague-mines.ts explodeMine / tickPlagueMines" }),
  f({ id: "riftVoid", name: "the Rift Mine void", dot: true, ground: true, where: "hit-cast-passives.ts riftLink / tickRiftVoid" }),
  f({ id: "electroshock", name: "Electroshock's patches", dot: true, ground: true, where: "beast-passive-run.ts layPatch / tickPatches" }),
  f({ id: "taintedGround", name: "Tainted Ground (its eruptions)", dot: true, ground: true, where: "ascetic-headdress.ts asceticWave / erupt" }),
  f({ id: "greatbowFire", name: "the Greatbow's fire patches", dot: true, ground: true, where: "greatbow.ts fire / tickFire" }),
  f({ id: "greatbowRain", name: "the Greatbow's rain", dot: true, ground: true, where: "greatbow.ts rain / tickGreatbow" }),
  f({ id: "swathes", name: "the Pyromancer's burning swathes", dot: true, ground: true, where: "pyromancer.ts pyroSwing / tickPyro" }),
  f({ id: "lavaCrack", name: "the Fissure's lava crack", dot: true, ground: true, where: "awakened-arts.js?v=r1426-f456f7887cf4" }),
  f({ id: "transposeSeal", name: "Transpose's seal (its burn)", dot: true, ground: true, where: "weapon-arts.ts placeSeal / sealBurn" }),
  f({ id: "winderPortal", name: "the Storm Winder's lasting portal", dot: true, ground: true, where: "storm-winder.ts openPortal" }),
  f({ id: "spellFields", name: "your spells' lingering fields (damage only)", dot: true, ground: true, where: "spell-cast.ts / spell-aegis.ts `dot`, game.ts updateEffects" }),
  f({ id: "injectorPuddles", name: "the Injector's puddles", ground: true, where: "trephining-blade.ts injectorBurst" }),
  f({ id: "echoPatches", name: "the Echoes' slowing patches", ground: true, where: "echoes.ts (flesh, web)" }),
]);
export const relicSpellDuration = (save) => { const id = wornRelicArmor(save); return id ? 1 + (RELIC_ARMOR[id].time || 0) : 1; };
const NO_POISE = f({ stun: 1, push: 1 });
export const relicArmorPoise = (save) => { const id = wornRelicArmor(save); return (id && RELIC_ARMOR[id].poise) || NO_POISE; };
// The Apothecary's Coat: `state` a small runtime record ({ t }) the caller keeps (never saved: a reload restarts the few seconds).
// Heals the player record in place; returns the health given this call.
export function relicArmorHealTick(save, player, maxHp, dt, state) {
  const id = wornRelicArmor(save), H = id ? RELIC_ARMOR[id].heal : null;
  if (!H || !state || !player || !(player.hp > 0) || !(dt > 0)) { if (state) state.t = 0; return 0; }
  const max = Number(maxHp) || 0; if (!(max > 0) || player.hp >= max) { state.t = 0; return 0; }
  state.t = (Number(state.t) || 0) + Math.min(dt, H.every);
  if (state.t < H.every) return 0;
  state.t -= H.every; const n = Math.min(max - player.hp, Math.max(1, Math.round(max * H.share))); player.hp += n; return n;
}

// ---------------------------------------------------------------- words (from the table)
const pct = (v) => `${v > 0 ? "+" : ""}${Math.round(v * 1000) / 10}%`;
const BONUS_WORDS = f({ attackDamage: "blow damage (melee and physical tool shots)", spellDamage: "magic damage (spells and magic shots)", attackSpeed: "attack speed",
  spellCooldown: "spell and skill recovery", move: "movement speed", staminaRegen: "stamina recovery", dodgeCost: "dodge stamina cost", reach: "reach", hp: "maximum health", damageTaken: "damage taken" });
// The piece's effect lines, as the Pack and the Arcanum show them.
export function relicArmorLines(id) {
  const A = relicArmorSpec(id); if (!A) return [];
  const out = [`Armour ${Math.round(A.guard * 100)}% of ordinary resistance`];
  if (A.spell) out.push(`${pct(A.spell)} spell damage (spells only)`);
  if (A.tool) out.push(`${pct(A.tool)} tool attack damage`);
  if (A.melee) out.push(`${pct(A.melee)} weapon attack damage (any damage type)`);
  if (A.bonus) for (const k of Object.keys(A.bonus)) out.push(`${pct(k === "dodgeCost" ? -A.bonus[k] : A.bonus[k])} ${BONUS_WORDS[k] || k}`);
  if (A.poise) out.push(`Steadfast: stuns ${Math.round((1 - A.poise.stun) * 100)}% shorter, knockback ${Math.round((1 - A.poise.push) * 100)}% weaker`);
  if (A.status) out.push(`Lingering effects you lay on foes and the ground last ${Math.round(A.status.duration * 100)}% longer`, `Those that deal damage over time hit ${Math.round(A.status.damage * 100)}% harder`);
  if (A.time) out.push(`${pct(A.time)} duration of your spells and skills`);
  if (A.heal) out.push(`Heals ${Math.round(A.heal.share * 1000) / 10}% of maximum health every ${A.heal.every} s while hurt`);
  return out;
}

// ---------------------------------------------------------------- the save
// Each piece keeps the record every once-a-world relic keeps, under its own id: save[id] = { v: 1, unlocked, find } (find: null
// until chosen, then { v, i, rx, ry, state, x?, y?, place?, home? }), so the Relic Hunter, re-homing, annexes and the drop tables
// read it as they read save.greatbow. Additive at schema 14; unknown fields kept; a later version kept as it is.
function findRec(q) {
  if (!plain(q) || !Number.isInteger(q.rx) || !Number.isInteger(q.ry) || !["waiting", "opened"].includes(q.state)) return null;
  const out = { ...q, v: 1, i: Math.max(0, Math.floor(Number(q.i) || 0)) };
  if (!(Number.isFinite(out.x) && Number.isFinite(out.y))) { delete out.x; delete out.y; }
  return out;
}
export function ensureRelicArmorPiece(save, id) {
  if (!save || typeof save !== "object" || !isRelicArmorId(id)) return null;
  const raw = plain(save[id]) ? save[id] : {};
  if (Number.isInteger(raw.v) && raw.v > RELIC_ARMOR_VERSION) return raw;
  const find = findRec(raw.find);
  save[id] = { ...raw, v: RELIC_ARMOR_VERSION, unlocked: raw.unlocked === true || find?.state === "opened", find };
  return save[id];
}
export function ensureRelicArmor(save) { if (save && typeof save === "object") { for (const id of RELIC_ARMOR_IDS) ensureRelicArmorPiece(save, id); ensureGoldenNeedle(save); } return save; }
// The pieces this journey has found (in table order): the pool its armour drops roll from.
export const relicArmorFound = (save) => RELIC_ARMOR_IDS.filter((id) => save?.[id]?.v === RELIC_ARMOR_VERSION && save[id].unlocked === true);

// ---------------------------------------------------------------- the Golden Needle (Tim, 2026-12-24)
// A once-a-world relic with nothing to equip. Without it the Wayfarer looks like the armour she wears. Found, it lets her choose the
// look to show whatever she wears: Classic (no relic armour look) or the look of any relic armour piece she has found. Stats always
// come from the worn armour alone. Save: save.goldenNeedle = { v, unlocked, find, look } (look: null, "classic" or a piece id), as
// every once-a-world record (relic-armor-find.ts lays its site and gives it; the Relic Hunter senses and leads to it). It is never
// rolled or dropped. The Ascetic's Headdress's own look still wins over all of this (the renderers' looks decide that).
export const GOLDEN_NEEDLE = f({ id: "goldenNeedle", name: "Golden Needle", classic: "classic", classicName: "Classic",
  flavour: "A needle of soft gold that never dulls. With it any coat you have worn can be made to look like any other.",
  site: "a weaver's shrine", siteName: "Weaver's shrine", found: "A small shrine hung with threads of every colour; a golden needle is pushed through the topmost." });
export function ensureGoldenNeedle(save) {
  if (!save || typeof save !== "object") return null;
  const raw = plain(save.goldenNeedle) ? save.goldenNeedle : {};
  if (Number.isInteger(raw.v) && raw.v > RELIC_ARMOR_VERSION) return raw;
  const find = findRec(raw.find), look = raw.look === GOLDEN_NEEDLE.classic || isRelicArmorId(raw.look) ? raw.look : null;
  save.goldenNeedle = { ...raw, v: RELIC_ARMOR_VERSION, unlocked: raw.unlocked === true || find?.state === "opened", find, look };
  return save.goldenNeedle;
}
export const needleOwned = (save) => save?.goldenNeedle?.v === RELIC_ARMOR_VERSION && save.goldenNeedle.unlocked === true;
// The looks she may choose with the Needle: Classic, then every piece found (table order). [] without the Needle.
export function relicArmorLooks(save) {
  if (!needleOwned(save)) return [];
  return [{ id: GOLDEN_NEEDLE.classic, name: GOLDEN_NEEDLE.classicName }, ...relicArmorFound(save).map((id) => ({ id, name: RELIC_ARMOR[id].name }))];
}
// The look to render: a piece id, or null (the ordinary look of the armour worn). With the Needle and a chosen look: Classic gives
// null, a found piece its id; otherwise (no Needle, no choice, or a choice no longer found) the worn armour's own relic look.
export function relicArmorShown(save) {
  const look = needleOwned(save) ? save.goldenNeedle.look : null;
  if (look === GOLDEN_NEEDLE.classic) return null;
  if (isRelicArmorId(look) && save?.[look]?.unlocked === true) return look;
  return wornRelicArmor(save);
}
// Chooses the look (null: follow the armour worn). { ok, message }.
export function setRelicArmorLook(save, look) {
  if (!needleOwned(save)) return { ok: false, message: `Find the ${GOLDEN_NEEDLE.name} first.` };
  if (look !== null && look !== GOLDEN_NEEDLE.classic && !(isRelicArmorId(look) && save[look]?.unlocked === true)) return { ok: false, message: "That look is not yours yet." };
  save.goldenNeedle.look = look;
  return { ok: true, message: look === null ? "You look like the armour you wear." : look === GOLDEN_NEEDLE.classic ? "Classic: no relic armour look." : `You now look as though you wear the ${RELIC_ARMOR[look].name}.` };
}
