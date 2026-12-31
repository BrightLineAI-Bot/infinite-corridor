// Glyphs v1 (release 98): minimal, rule-changing itemization.
//
// A glyph is a small rule socketed into a host: the primary weapon ("melee"), the secondary tool ("tool") or a spell
// ("spell"). The same glyph behaves differently in each host (Noita / support-gem idea), so ten glyphs give about
// thirty behaviours. Two glyphs in the same host can light up a named Resonance (runeword / duo-boon idea); the first
// time one lights it is recorded in the codex. Weapons carry 1-3 sockets by tier; every spell carries two.
//
// Everything balance-related is data in GLYPHS and RESONANCES. The Game calls hostLoadout() when it attacks and
// glyphHit() after each hit lands; world-side effects go through a small adapter so this file stays testable.
import { relicToolScale, relicMeleeScale } from "./relic-armor.js?v=r1548-729951ee5e9b"; // relic armour (2026-12-24)
import { unharmablePerson } from "./townsfolk.js?v=r1548-729951ee5e9b"; // Tim (2026-11-20): no non-hostile person can be harmed
import { hashSeed } from "./random.js?v=r1548-729951ee5e9b";
import { tesseractBonus, TESSERACT_LINES } from "./tesseracts.js?v=r1548-729951ee5e9b";

export const GLYPH_VERSION = 1;
export const HOSTS = ["melee", "tool", "spell"];
export const SOCKETS_BY_TIER = { common: 1, rare: 2, epic: 2, relic: 3 };
// Weapons that carry a relic's sockets whatever their tier (Tim, 2026-12-11: the Moon Phase "I should be able to upgrade it to like 4
// sockets"). The Moon Phase is rare (2) and the smith's socket made it 3; it starts from `base` instead, so the smith's makes 4 and an
// awakening 5 (the fifth waits behind FIFTH_SOCKET, as every fifth does). Matched as items.ts isMoonbeam matches it (its stable id or an
// id `${key}-...`, its name or its legacy name), restated here because items.ts imports this module.
export const SIGNATURE_SOCKETS = Object.freeze([Object.freeze({ key: "primary-moonbeam", names: Object.freeze(["Moon Phase", "Moonbeam"]), slot: "primary", base: 3 })]);
const signatureSockets = (item) => { for (const q of SIGNATURE_SOCKETS) if (item.slot === q.slot && (item.id === q.key || String(item.id || "").startsWith(`${q.key}-`) || q.names.includes(item.name))) return q.base; return 0; };
// Awakened sockets (Tim, 2026-11-25): an awakened weapon or tool (constellation.ts awaken) carries this many more, on top of its tier's
// and the smith's (smithy.ts). Derived from the item (socketCount), so an item awakened before is opened on load (ensureGlyphState,
// ensurePresetGear) with every glyph it holds kept. At most: a relic's 3 + the smith's 1 + this 1 = SOCKET_MAX.
export const AWAKENED_SOCKETS = 1;
export const SOCKET_MAX = SOCKETS_BY_TIER.relic + 1 + AWAKENED_SOCKETS;
// The fifth socket (Tim, 2026-11-30: "the FIFTH slot only becomes available once you've been past 1,000 sections out... That
// applies to armour as well. Four slots before 1,000 is fine"). A weapon or tool reaches five (a relic's 3, the smith's 1 and an
// awakening's 1); armor, which never awakens, gains a fifth (`armorFrom`) once it holds four (a relic's 3 and the smith's 1). The
// socket at `index` and past it is locked (shown, never set) until the same far test that opens refinement past the cap is met
// (items.ts refinementOpen: a town reached more than 1,000 sections out, save.refinement.unlocked; read here directly, since
// items.ts imports this module). A glyph already set there in a save from before stays set and keeps working; it may be taken out.
export const FIFTH_SOCKET = Object.freeze({ index: 4, armorFrom: 4, hint: "The fifth socket opens once you have reached a town more than 1,000 sections out (as refinement does)." });
export const socketOpen = (save, index) => Number(index) < FIFTH_SOCKET.index || save?.refinement?.unlocked === true;
// Tim (2026-11-30, his answer: a locked socket "clutters the window"): the sockets shown and counted for `item` now. Before the gate
// a fifth is not shown at all, unless a glyph already sits in it (a save from before): that one is shown, so it can be taken out.
export const socketShown = (save, item, index) => socketOpen(save, index) || !!item?.glyphs?.[index];
export const socketsShown = (save, item) => { const n = socketCount(item); let k = 0; for (let i = 0; i < n; i++) if (socketShown(save, item, i)) k++; return k; };
export const SPELL_SOCKETS = 2; // release 531: back to two (Tim); triads come from three-socket items (relic tier or a smith socket)
export const DUST_PER_GLYPH = 6;

// Brimming (Tim, 2026-12-24: "I think we should have just maybe a new glyph that makes meter or gauge... go quicker... a meter or
// gauge increase glyph is probably appropriate"; Gathered Breath keeps its meaning, the charge time). Every copy set in the equipped
// weapon, tool or armor (`hosts`; at most `max` count) makes every gauge or meter that fills from what she does fill `per` faster
// (added: one 1.15, two 1.3, three 1.45; meterFillScale). The meters it reaches (`meters`, each reading game.meterFill()): the
// Ascetic's Headdress's Viscera gauge (ascetic-headdress.ts headdressFillSeconds: with the Headdress's Echo glyphs and Swift, never
// past ASCETIC.gauge.fastCap), the Moon Phase's gauge (moonbeam.ts), the Mage meter (mage-master.ts mageSwing: each landed swing
// counts `1 x scale` of a hit, the part kept in save.mageMeter.part) and the Rampart Staff's Ballast (rampart-staff.ts gainBallast:
// what she gains and the second's rate). Not a charge (Gathered Breath's), a foe's status build-up (Encumbered, the freeze, Severed:
// Tether's and Still's), a stack count or a cooldown. Like Gathered Breath it lights no pair or triad, changes no hit, is rarer
// (`drop` of the kills that leave neither, on its own v3 stream, never a guardian's) and takes `dust` to inscribe.
export const METER_GLYPH = Object.freeze({ id: "brimming", name: "Brimming", sigil: "▤", color: "#e27ad8", per: .15, max: 3, dust: 12, drop: .01,
  hosts: Object.freeze(["melee", "tool", "armor"]), meters: Object.freeze(["the Headdress's Viscera gauge", "the Moon Phase's gauge", "the Mage meter", "the Rampart Staff's Ballast"]) });
// Benison (Tim, 2026-12-28: "Divine Blessing... slot it up to 3 times, each slot adds about a 10% chance (up to 30%) to reduce
// incoming damage"; wards.ts carries it out). Armor only (`hosts`): the copies set in the equipped armor (at most `max` count) give
// the chance that a blow lands lighter, by `levels` below. The roll is
// hashed (wards.ts benisonRoll), never Math.random. Like Brimming it lights no pair or triad and changes no hit of hers; it is rarer
// (`drop` of the kills that leave no other glyph, on its own v4 stream, never a guardian's) and takes `dust` to inscribe.
// Tim, 2026-12-28 (after release 1493): "it should be similar to [Divine Blessing], since it's such a big commitment... pretty much
// identical". `levels[k - 1]` is what k copies give: { chance, cut } (one 15% / 15%, two 25% / 30%, three 35% / 50%); `floor` is the
// least share of maximum health a frame's loss must be to roll, so burn and poison ticks and chip damage do not.
export const WARD_GLYPH = Object.freeze({ id: "benison", name: "Benison", sigil: "✧", color: "#f3e3a2", max: 3, floor: .02, dust: 12, drop: .02, hosts: Object.freeze(["armor"]),
  levels: Object.freeze([Object.freeze({ chance: .15, cut: .15 }), Object.freeze({ chance: .25, cut: .3 }), Object.freeze({ chance: .35, cut: .5 })]) });
const WARD_PCT = (v) => `${Math.round(v * 100)}%`, WARD_TEXT = `In armor, a chance that a blow lands lighter: ${WARD_GLYPH.levels.map((l, i) => `${i + 1} cop${i ? "ies" : "y"} ${WARD_PCT(l.chance)} to take ${WARD_PCT(l.cut)} off`).join("; ")}.`, WARD_NONE = "Does nothing here: set it in armor.";
const METER_TEXT = `Gauges and meters fill ${Math.round(METER_GLYPH.per * 100)}% faster a copy in your weapon, tool or armor, up to ${METER_GLYPH.max}: ${METER_GLYPH.meters.join(", ")}. Charge times are Gathered Breath's.`;
// mods: multipliers applied when the host fires. hit: per-host numbers used by glyphHit.
export const GLYPHS = {
  ignite: { name: "Ignite", sigil: "🜂", color: "#ff8a3d", text: { melee: "Hits set foes burning for 3 s.", tool: "Shots set foes burning for 2 s.", spell: "Each pulse sets foes burning for 1.5 s." }, hit: { melee: 3, tool: 2, spell: 1.5 } },
  chain: { name: "Chain", sigil: "ϟ", color: "#8fd8ff", text: { melee: "A swing arcs to one more foe for 50%.", tool: "Hits arc on through two more foes for 45%.", spell: "Each pulse zaps one foe outside it for 40%." }, hit: { melee: [1, .5], tool: [2, .45], spell: [1, .4] } },
  pierce: { name: "Pierce", sigil: "➶", color: "#e8e2c8", text: { melee: "+30% reach.", tool: "Shots pass through up to three foes.", spell: "+30% radius." }, mods: { melee: { range: 1.3 }, tool: { pierce: 3 }, spell: { radius: 1.3 } } },
  echo: { name: "Echo", sigil: "◎", color: "#c9a7ff", text: { melee: "Every swing repeats a moment later for 50%; with two Echo glyphs a third follows for 25%.", tool: "A second shot (or hammer, or sweep) follows for 60%; with two Echo glyphs a third follows for 25%.", spell: "The spell recasts where it ended for 50% (75% with two Echo glyphs)." }, echo: { melee: [250, .5], tool: [150, .6], spell: [0, .5] }, double: { spell: .75 }, third: { tool: .25, melee: .25 } }, // weapon fixes (Tim, 2026-12-05): `third.melee`, two Echo glyphs in a swung weapon add a third copy as on a tool (a second Echo added nothing on the blades, the whip, the pike, the daggers and the staff); the fists, Sky Crash, the Rig and the stone keep their own Echo rules. // release 507: `third`, a second Echo glyph on the tool adds another copy at this share // release 481: `double`, the echo's share with two Echo glyphs on one host
  leech: { name: "Leech", sigil: "♁", color: "#d4495a", text: { melee: "Heal 12% of damage dealt (at least 2% of max health a hit).", tool: "Heal 8% of damage dealt (at least 1.2% of max health a hit).", spell: "Heal 5% of damage dealt (at least 0.8% of max health a hit)." }, hit: { melee: .12, tool: .08, spell: .05 }, floor: { melee: .02, tool: .012, spell: .008 } }, // release 281: floor = share of max health per hit (Tim: "I'm not getting health")
  heavy: { name: "Heavy", sigil: "▼", color: "#b9a37a", text: { melee: "+35% damage, 25% slower, staggers.", tool: "+35% damage, 25% slower, staggers.", spell: "+35% damage, 25% longer recovery." }, mods: { melee: { damage: 1.35, cooldown: 1.25 }, tool: { damage: 1.35, cooldown: 1.25 }, spell: { damage: 1.35, cooldown: 1.25 } } },
  swift: { name: "Swift", sigil: "»", color: "#7fe0a8", text: { melee: "25% faster, -15% damage.", tool: "25% faster, -15% damage.", spell: "30% faster recovery, -15% damage." }, mods: { melee: { damage: .85, cooldown: .75 }, tool: { damage: .85, cooldown: .75 }, spell: { damage: .85, cooldown: .7 } } },
  volatile: { name: "Volatile", sigil: "✶", color: "#ffd25c", text: { melee: "Kills burst for 6 + 40% of the blow.", tool: "Shots burst on impact for 35%.", spell: "Kills inside the spell burst for 6 + 40%." }, hit: { melee: [1.6, .4], tool: [1.2, .35], spell: [1.6, .4] } }, // tool share .5 -> .35 (tool balance pass, 2026-12-04: it was in every best tool loadout; strong, no longer mandatory)
  tether: { name: "Tether", sigil: "⊸", color: "#6fd0c4", text: { melee: "Hits slow foes by 40% for 2 s.", tool: "Hits slow foes by 40% for 1.5 s.", spell: "Pulses drag foes toward the centre." }, hit: { melee: 2, tool: 1.5, spell: .35 } },
  still: { name: "Still", sigil: "▢", color: "#cfd6e0", text: { melee: "Hits freeze foes for 0.5 s.", tool: "Hits freeze foes for 0.6 s.", spell: "Pulses freeze foes for 0.4 s." }, hit: { melee: .5, tool: .6, spell: .4 } },
  // 2026-11-14 (CHARGE_GLYPH below): the same rule in every gear host; nothing in a spell or skill.
  "gathered-breath": { name: "Gathered Breath", sigil: "≋", color: "#9fd9e6", text: { melee: "Every charged attack you have fills 30% sooner once the hold begins, and its perfect-timing window is 25% wider; each copy in your weapon, tool or armor compounds (two: about half the time and a window half again as wide; three: about a third, nearly twice as wide, at most double). The charge ring shows a bead for each.", tool: "Every charged attack you have fills 30% sooner once the hold begins, and its perfect-timing window is 25% wider; each copy in your weapon, tool or armor compounds (two: about half the time and a window half again as wide; three: about a third, nearly twice as wide, at most double). The charge ring shows a bead for each.", spell: "Does nothing in a spell: set it in a weapon, tool or armor.", armor: "Every charged attack you have fills 30% sooner once the hold begins, and its perfect-timing window is 25% wider; each copy in your weapon, tool or armor compounds (two: about half the time and a window half again as wide; three: about a third, nearly twice as wide, at most double). The charge ring shows a bead for each." } },
  // 2026-12-24 (Tim: "a meter or gauge increase glyph"; METER_GLYPH above): the same rule in every gear host; nothing in a spell or skill.
  brimming: { name: METER_GLYPH.name, sigil: METER_GLYPH.sigil, color: METER_GLYPH.color, text: { melee: METER_TEXT, tool: METER_TEXT, spell: "Does nothing in a spell: set it in a weapon, tool or armor.", armor: METER_TEXT } },
  // 2026-12-28 (WARD_GLYPH above): armor only; nothing in a weapon, tool, spell or skill.
  benison: { name: WARD_GLYPH.name, sigil: WARD_GLYPH.sigil, color: WARD_GLYPH.color, text: { melee: WARD_NONE, tool: WARD_NONE, spell: WARD_NONE, armor: WARD_TEXT } },
};
export const GLYPH_IDS = Object.keys(GLYPHS);
// Duplicate glyphs (tool balance pass, 2026-12-04): these rules only ask whether a host holds the glyph (glyphHit's `has`), so a
// second copy in the same weapon, tool, spell or skill adds nothing. The Arcanum's host card and the socketing message say so.
// Pierce is not here: its reach, radius and pierce count do add up per copy (hostLoadout). Armor is not a host here: its bonuses add.
export const DUPLICATE_GLYPH_NOTE = Object.freeze({ ids: Object.freeze(["ignite", "chain", "volatile", "tether", "still"]), hosts: Object.freeze(["melee", "tool", "spell", "skill"]), text: (name) => `A second ${name} adds nothing.` });
// The notes for a host's glyph list (ids, nulls allowed): one per glyph set more than once that adds nothing again. `host`: "melee",
// "tool", "spell" (or a spell's id), "skill", "armor". Pure.
export function duplicateGlyphNotes(glyphs, host) {
  const D = DUPLICATE_GLYPH_NOTE, h = HOSTS.includes(host) || host === "skill" || host === "armor" ? host : String(host || "").startsWith("skill:") ? "skill" : "spell";
  if (!D.hosts.includes(h) || !Array.isArray(glyphs)) return [];
  return D.ids.filter((id) => glyphs.filter((q) => q === id).length > 1).map((id) => D.text(GLYPHS[id].name));
}
// The first ten glyphs: the pool ordinary drops have always drawn from (glyphDrop's v1 stream). Frozen, so a seed's drops
// stay what they were however many glyphs are added after them.
export const GLYPH_V1_IDS = Object.freeze(["ignite", "chain", "pierce", "echo", "leech", "heavy", "swift", "volatile", "tether", "still"]);
// Gathered Breath (Tim, 2026-11-14: "a glyph you slot that reduces charge time for the fists, the Carbine, or whatever charged
// weapon you have... It should cost you to take it, but reduce the charge time pretty significantly — with three of them
// slotted, your charge time should be pretty small"). Every copy set in the equipped weapon, tool or armor (`hosts`) makes
// every hold-to-charge fill `per` times as long, compounding: one .7, two .49, three .343. The time a charge takes to reach
// its key point (the perfect window's start, or full) never drops below `floor` s however many are set. Each attack passes
// its own span (chargeScale). What it costs: a socket (the Echoes the fists need to charge, a resonance, an armor bonus) and
// no rule of its own: it lights no pair or triad and changes no hit. It is rarer than the first ten (`drop` of the kills that
// leave no other glyph, on its own v2 stream, and never from a guardian's guaranteed glyph) and takes `dust` to inscribe.
// Why .7: one copy is a felt change (the fists' rhythm 15% faster, the Carbine's full charge in .94 s rather than 1.25 s);
// three bring every key point to about a third (the fists' perfect window from .8 s to .27 s of charge, under four
// frames' slip at 60 fps of it lost), so the charge stays a decision rather than vanishing; a fourth is past the point
// where the floor starts to matter on the shortest charges.
// The window (Tim, 2026-12-03: "it should also increase the perfect timing window... make it easier for you to get perfect
// timing"): every charged attack with a perfect window (the Iron Fists' charge, every weapon art's charge, the Quandrix slam)
// has it `window.per` times as wide a copy, compounding (one 1.25, two 1.56, three 1.95), never past `window.cap`; centred where
// it sat in the fill (perfectLo / perfectHi below), so its middle comes no sooner or later than before.
export const CHARGE_GLYPH = Object.freeze({ id: "gathered-breath", per: .7, floor: .15, dust: 12, drop: .01, hosts: Object.freeze(["melee", "tool", "armor"]),
  window: Object.freeze({ per: 1.25, cap: 2 }) });
const CHARGE_HOST_SLOTS = { melee: "primary", tool: "secondary", armor: "armor" }; // Brimming's too (METER_GLYPH.hosts)
// How many Gathered Breath glyphs are set in the equipped gear.
export function chargeGlyphCount(save) {
  let n = 0; const eq = save?.equipment; if (!eq) return 0;
  for (const h of CHARGE_GLYPH.hosts) { const list = eq[CHARGE_HOST_SLOTS[h]]?.glyphs; if (Array.isArray(list)) for (const g of list) if (g === CHARGE_GLYPH.id) n++; }
  return n;
}
// The multiplier on a charge's time for one whose key point is `span` s of holding (1 with none set).
export function chargeScale(save, span = 1) {
  const n = chargeGlyphCount(save); if (!n) return 1;
  return Math.min(1, Math.max(CHARGE_GLYPH.per ** n, CHARGE_GLYPH.floor / Math.max(1e-6, Number(span) || 1)));
}
// How many times as wide a perfect window is with the Gathered Breath set (1 with none; CHARGE_GLYPH.window).
export function chargeWindowScale(save) { const n = chargeGlyphCount(save), W = CHARGE_GLYPH.window; return n ? Math.min(W.cap, W.per ** n) : 1; }
// A perfect window [lo, hi] (s of charge) widened `k` times about its middle (k clamped to 1..CHARGE_GLYPH.window.cap; never
// below 0). Pure; no allocation.
const windowK = (k) => Math.max(1, Math.min(CHARGE_GLYPH.window.cap, Number(k) || 1));
export const perfectLo = (lo, hi, k = 1) => { const w = windowK(k); return w === 1 ? lo : Math.max(0, (lo + hi) / 2 - (hi - lo) / 2 * w); }; // none set: the table's own edges, exactly
export const perfectHi = (lo, hi, k = 1) => { const w = windowK(k); return w === 1 ? hi : (lo + hi) / 2 + (hi - lo) / 2 * w; };
// Whether glyph `id` may be set in `host` ("melee", "tool", "armor", a spell's id or "skill:<id>"). Gathered Breath works only in
// gear (CHARGE_GLYPH.hosts): a spell or skill socket is not offered it (spell fixes, Tim 2026-12-05: "if it is not meant for
// spells... stop offering it in spell sockets"); one a save already holds there stays and may be taken out. Pure.
export const glyphFitsHost = (id, host) => id === CHARGE_GLYPH.id ? CHARGE_GLYPH.hosts.includes(host) : id === METER_GLYPH.id ? METER_GLYPH.hosts.includes(host) : id === WARD_GLYPH.id ? WARD_GLYPH.hosts.includes(host) : true; // Brimming too (METER_GLYPH.hosts); Benison armor only (WARD_GLYPH.hosts)
// Glyph dust to inscribe a glyph.
export const glyphDustCost = (id) => id === CHARGE_GLYPH.id ? CHARGE_GLYPH.dust : id === METER_GLYPH.id ? METER_GLYPH.dust : id === WARD_GLYPH.id ? WARD_GLYPH.dust : DUST_PER_GLYPH;
// Benison (WARD_GLYPH): the copies set in the equipped armor, at most `max`.
export function wardGlyphCount(save) {
  let n = 0; const list = save?.equipment?.armor?.glyphs; if (Array.isArray(list)) for (const g of list) if (g === WARD_GLYPH.id) n++;
  return Math.min(WARD_GLYPH.max, n);
}
// Brimming (METER_GLYPH): the copies set in the equipped weapon, tool and armor (all of them; meterFillScale counts at most `max`).
export function meterGlyphCount(save) {
  let n = 0; const eq = save?.equipment; if (!eq) return 0;
  for (const h of METER_GLYPH.hosts) { const list = eq[CHARGE_HOST_SLOTS[h]]?.glyphs; if (Array.isArray(list)) for (const g of list) if (g === METER_GLYPH.id) n++; }
  return n;
}
// How many times as fast a gauge or meter fills with Brimming set (1 with none): 1 + `per` a copy, at most `max` copies.
export const meterFillBonus = (n) => METER_GLYPH.per * Math.min(METER_GLYPH.max, Math.max(0, Math.floor(Number(n) || 0)));
export const meterFillScale = (save) => 1 + meterFillBonus(meterGlyphCount(save));
// Release 295 (Tim, 2026-10-22: "a glyph setting for the armor... movement or traversal... attack speed... dodges... cost less
// stamina... stamina increases more rapidly... spell cool down... defense and health... spell... duration"; "we could just use
// the existing glyphs... they'll just have new attributes when slotted into the armor"). Armor carries sockets by tier like a
// weapon; each glyph set in it gives one steady bonus. Bonuses of the same kind add, up to ARMOR_GLYPH_CAP.
export const ARMOR_GLYPHS = {
  swift: { move: .08, text: "+8% move speed." },
  heavy: { defense: .05, text: "+5% damage reduction." },
  leech: { hp: .1, text: "+10% maximum health." },
  echo: { spellDuration: .2, text: "Aperture skills last 20% longer." },
  chain: { spellCooldown: .12, burstChain: .6, text: "Spells and skills recover 12% faster; a dodge burst erupts again around the first foe it hits, for 60%." }, // release 481: burstChain
  pierce: { attackSpeed: .12, text: "Attacks and shots ready 12% sooner." },
  tether: { staminaRegen: .25, text: "Stamina returns 25% faster." },
  still: { dodgeCost: .2, text: "Dodges cost 20% less stamina." },
  ignite: { spellDamage: .12, text: "+12% magic damage." },
  volatile: { attackDamage: .1, burstRadius: .3, text: "+10% melee damage; dodge bursts 30% wider." }, // release 481: burstRadius
};
// Release 297 (Tim, 2026-10-22: "a lot of times I'm using the rift step or some other constellation in my spell slot instead of
// a spell... the glyphs should modify the constellation you have active"). An Aperture skill slotted in A or B has two glyph
// sockets of its own (save.spellGlyphs["skill:<id>"]). Swift, Heavy, Echo and Pierce shape the skill itself; the others,
// while the skill is active (or for SKILL_INFUSE_AFTER_STEP s after a Rift Step), ride on every weapon and tool hit.
export const SKILL_GLYPHS = {
  swift: { cooldown: .75, text: "Recovers 25% faster." },
  heavy: { duration: 1.35, reach: 1, text: "Lasts 35% longer (Rift Step: +1 tile)." },
  echo: { duration: 1.25, charges: 1, text: "Lasts 25% longer (Rift Step: one more charge)." },
  pierce: { reach: 2, cooldown: .9, text: "Recovers 10% faster (Rift Step: +2 tiles)." },
  ignite: { infuse: true, text: "While active, your weapon and tool hits set foes burning." },
  chain: { infuse: true, text: "While active, your weapon and tool hits arc to more foes." },
  leech: { infuse: true, text: "While active, your weapon and tool hits heal you." },
  volatile: { infuse: true, text: "While active, your kills and shots burst." },
  tether: { infuse: true, text: "While active, your hits slow foes." },
  still: { infuse: true, text: "While active, your hits freeze foes briefly." },
  "gathered-breath": { text: "Does nothing in a skill: set it in a weapon, tool or armor." },
  brimming: { text: "Does nothing in a skill: set it in a weapon, tool or armor." },
  benison: { text: WARD_NONE },
};
export const SKILL_INFUSE_AFTER_STEP = 4;
for (const [id, k] of Object.entries(SKILL_GLYPHS)) GLYPHS[id].text.skill = k.text;
export const skillGlyphKey = (id) => `skill:${id}`;
export const skillGlyphs = (save, id) => (save?.spellGlyphs?.[skillGlyphKey(id)] || []).filter((g) => GLYPHS[g]);
// How a skill's glyphs shape it: { cooldown ×, duration ×, reach +, charges + }.
export function skillGlyphMods(save, id) {
  const m = { cooldown: 1, duration: 1, reach: 0, charges: 0 };
  for (const g of skillGlyphs(save, id)) { const k = SKILL_GLYPHS[g]; if (k.cooldown) m.cooldown *= k.cooldown; if (k.duration) m.duration *= k.duration; if (k.reach) m.reach += k.reach; if (k.charges) m.charges += k.charges; }
  return m;
}
// The infusing glyphs riding on weapon hits now: from the active timed skill, or from a recent Rift Step.
export function skillInfusion(save) {
  const ms = save?.magicSkills; if (!ms) return [];
  const id = ms.active?.remaining > 0 ? ms.active.id : (ms.riftInfuse > 0 ? "rift-step" : null);
  const out = id ? skillGlyphs(save, id).filter((g) => SKILL_GLYPHS[g]?.infuse) : [];
  // Double Major (2026-12-12): the older of two active skills infuses too (a glyph socketed in both rides once).
  if (id && ms.active?.remaining > 0 && ms.active2?.remaining > 0) for (const g of skillGlyphs(save, ms.active2.id)) if (SKILL_GLYPHS[g]?.infuse && !out.includes(g)) out.push(g);
  return out;
}
export const ARMOR_GLYPH_CAP = { move: .24, defense: .15, hp: .3, spellDuration: .6, spellCooldown: .36, attackSpeed: .36, staminaRegen: .75, dodgeCost: .6, spellDamage: .36, attackDamage: .3, burstRadius: .6, burstChain: .6 }; // release 481: dodge-burst radius and chain (Tim: "increase the radius... if it hits one enemy... a burst explodes around... that enemy")
for (const [id, a] of Object.entries(ARMOR_GLYPHS)) GLYPHS[id].text.armor = a.text; // Gathered Breath keeps its own (no armor stat: it works on charges)
// The bonuses from the glyphs set in the equipped armor: { move, defense, hp, ... } (each 0 when absent).
// Frame cost (2026-12-11): the bonus is asked for many times a frame (characterStats, every swing and hit), and building it made
// ~10 KB of short-lived arrays a frame. It is remembered against everything it reads (ARMOR_GLYPH_INPUTS: the armor's glyphs, and
// each Tesseract slot's glyph and lines, compared value by value, so an in-place change is seen) and handed out as a fresh copy,
// so a caller that changes its copy changes nothing else. The tables it reads (ARMOR_GLYPHS, TRIADS, TESSERACTS) are constants.
const ARMOR_MEMO = { inputs: [], scratch: [], out: null };
function armorGlyphInputs(save, sig) {
  let n = 0; const G = save?.equipment?.armor?.glyphs || [];
  sig[n++] = G.length; for (let i = 0; i < G.length; i++) sig[n++] = G[i];
  const T = save?.tesseracts, owned = T?.owned;
  if (!owned?.length) sig[n++] = 0;
  else { const slots = T.slots || []; sig[n++] = 1; sig[n++] = slots.length;
    for (let i = 0; i < slots.length; i++) { const uid = slots[i]; let g = null; if (uid) for (let j = 0; j < owned.length; j++) if (owned[j].uid === uid) { g = owned[j]; break; }
      sig[n++] = uid; if (!g) { sig[n++] = -1; continue; } const L = g.lines; sig[n++] = L.length;
      for (let j = 0; j < L.length; j++) { const l = L[j]; sig[n++] = l.k; sig[n++] = l.v; sig[n++] = l.bad; } } }
  sig.length = n; return sig;
}
export function armorGlyphBonus(save) {
  const M = ARMOR_MEMO, sig = armorGlyphInputs(save, M.scratch), was = M.inputs;
  let same = M.out !== null && sig.length === was.length; for (let i = 0; same && i < sig.length; i++) same = Object.is(sig[i], was[i]);
  if (!same) { M.out = armorGlyphBonusFresh(save); M.inputs = sig; M.scratch = was; }
  return { ...M.out };
}
export function armorGlyphBonusFresh(save) {
  const out = Object.fromEntries(Object.keys(ARMOR_GLYPH_CAP).map((k) => [k, 0]));
  for (const id of save?.equipment?.armor?.glyphs || []) { const a = ARMOR_GLYPHS[id]; if (a) for (const k of Object.keys(ARMOR_GLYPH_CAP)) if (a[k]) out[k] += a[k]; }
  for (const k of Object.keys(out)) out[k] = Math.min(out[k], ARMOR_GLYPH_CAP[k]);
  for (const id of triadsOf(save?.equipment?.armor?.glyphs || [])) for (const [k, v] of Object.entries(TRIADS[id].armor)) out[k] = (out[k] || 0) + v; // release 529: armor triads, past the caps
  const tb = tesseractBonus(save); for (const k of Object.keys(ARMOR_GLYPH_CAP)) if (tb[k]) out[k] = (out[k] || 0) + tb[k]; for (const k of TESSERACT_LINES) out[k] = tb[k]; // release 729: Tesseract glyphs, past the caps, costs and all (and roll 3's own lines)
  return limitTesseractLines(out);
}
// Roll 3's own Tesseract lines, totalled over three glyphs, stay inside these [lowest, highest] (three cursed glyphs together).
// Every stat that existed before roll 3 stacks without limit, as it always has (Tim, 2026-11-05: "I need infinite dodge"); where
// a stacked value is used, game.ts keeps it sane (a dodge never costs less than DODGE_COST.min, 0: free, never a refund).
export const TESSERACT_LINE_LIMITS = { castHarm: [0, .1], dodgeHarm: [0, .12], staminaDrain: [0, .25], damageTaken: [0, .5], meleeHeal: [0, .08], spellHeal: [0, .08], hitHeal: [0, .05] };
export function limitTesseractLines(out) { for (const k in TESSERACT_LINE_LIMITS) if (out[k] !== undefined) { const L = TESSERACT_LINE_LIMITS[k]; out[k] = Math.min(L[1], Math.max(L[0], Number(out[k]) || 0)); } return out; }

export const RESONANCES = {
  "ember-choir": { name: "Ember Choir", pair: ["ignite", "echo"], text: "Echoes deal double damage to burning foes." },
  wildfire: { name: "Wildfire", pair: ["ignite", "chain"], text: "Arcs carry the fire: chained foes ignite." },
  "storm-lattice": { name: "Storm Lattice", pair: ["chain", "volatile"], text: "Every arc ends in a small burst." },
  afterimage: { name: "Afterimage", pair: ["pierce", "echo"], text: "Echoes strike at full strength." },
  "grave-tether": { name: "Grave Tether", pair: ["tether", "still"], text: "Hitting a slowed foe freezes it for 1 s." },
  comet: { name: "Comet", pair: ["heavy", "volatile"], text: "Bursts are 60% wider and 50% stronger." },
  "blood-tide": { name: "Blood Tide", pair: ["leech", "heavy"], text: "Leech heals twice as much." },
  quickstep: { name: "Quickstep", pair: ["swift", "leech"], text: "Kills restore 8 stamina." },
};

// Triads (release 529; Tim, 2026-10-28: "three part resonances, where if you have three different glyphs, you can get
// resonances for those as well... spells and skills... armor can resonate with three slot resonances, so if you want your
// armor to resonate, you have to resonate with three glyphs"). Three different glyphs in one host. Release 531 (Tim: "don't
// add a third socket for spells, only some items... three sockets, get the three socket resonance"): spells and skills keep
// two sockets, so triads come from three-socket items (relic tier or a smith socket). In a weapon or tool (with a skill's
// infusing glyphs) a triad changes hits (glyphHit); in armor
// it adds `armor`, on top of the usual armor caps. Pairs still never resonate in armor. Discovered like pairs; armor triads
// when socketed. Kept apart from RESONANCES so the pair rules and counts stay as they were.
export const TRIADS = {
  inferno: { name: "Inferno", pair: ["ignite", "chain", "volatile"], text: "A burning foe that dies erupts in a wide blaze.", armor: { burstRadius: .3, spellDamage: .1 }, armorText: "Dodge bursts 30% wider; spells deal 10% more." },
  maelstrom: { name: "Maelstrom", pair: ["tether", "chain", "pierce"], text: "Every arc drags the foe it reaches toward the one you struck.", armor: { move: .1, burstChain: .3 }, armorText: "+10% move speed; dodge bursts arc on 30% further." },
  requiem: { name: "Requiem", pair: ["echo", "still", "heavy"], text: "Echo strikes freeze foes for a second.", armor: { defense: .1 }, armorText: "Take 10% less damage." },
  "sanguine-storm": { name: "Sanguine Storm", pair: ["leech", "swift", "chain"], text: "Every arc heals you for 6% of what it deals.", armor: { hp: .15, staminaRegen: .25 }, armorText: "+15% maximum health; stamina returns 25% faster." },
  starfall: { name: "Starfall", pair: ["volatile", "pierce", "echo"], text: "Echo strikes burst where they land.", armor: { spellDamage: .15, attackDamage: .1 }, armorText: "Spells deal 15% more; blows 10% more." },
  undertow: { name: "Undertow", pair: ["tether", "still", "leech"], text: "Killing a foe heals 5% of your maximum health.", armor: { defense: .06, hp: .1 }, armorText: "Take 6% less damage; +10% maximum health." },
};
// A pair or a triad by id (messages and the codex).
export const resonanceInfo = (id) => RESONANCES[id] || TRIADS[id] || null;
const triadsOf = (glyphs) => { const set = new Set(glyphs.filter(Boolean)); return Object.entries(TRIADS).filter(([, r]) => r.pair.every((g) => set.has(g))).map(([id]) => id); };
// The triads lit in the equipped armor, and any new ones written into the codex. Returns { ids, fresh }.
export function armorTriads(save) {
  const ids = triadsOf(save?.equipment?.armor?.glyphs || []), fresh = save?.glyphCodex ? ids.filter((id) => !save.glyphCodex.resonances[id]) : [];
  for (const id of fresh) save.glyphCodex.resonances[id] = true;
  return { ids, fresh };
}

// ---------------------------------------------------------------- save state
export const awakenedHost = (item) => !!item && (item.slot === "primary" || item.slot === "secondary") && !!item.awakened && typeof item.awakened === "object";
export function socketCount(item) { if (!(item && (item.slot === "primary" || item.slot === "secondary" || item.slot === "armor"))) return 0; const n = Math.max(SOCKETS_BY_TIER[item.tier] || 1, signatureSockets(item)) /* the Moon Phase: a relic's three */ + (item.extraSockets === 1 ? 1 : 0) + (awakenedHost(item) ? AWAKENED_SOCKETS : 0); return item.slot === "armor" && n >= FIFTH_SOCKET.armorFrom ? n + 1 : n; } // 2026-11-30: armor's fifth (FIFTH_SOCKET) // release 395: the town smith may add one socket // release 295: armor too
export function normalizeSockets(item) {
  if (!item) return item;
  const n = socketCount(item);
  if (!n) { if (item.glyphs) delete item.glyphs; return item; }
  const g = Array.isArray(item.glyphs) ? item.glyphs.map((q) => (GLYPHS[q] ? q : null)) : [];
  item.glyphs = Array.from({ length: n }, (_, i) => g[i] || null);
  return item;
}
// Opens sockets an item has gained (an awakening) and never closes one: for gear kept aside (build-presets.ts ensurePresetGear).
export function growSockets(item) { if (item && typeof item === "object" && socketCount(item) > (Array.isArray(item.glyphs) ? item.glyphs.length : 0)) normalizeSockets(item); return item; }
// Idempotent; runs in migrateSave and freshSave. One-time starter grant so the system is visible from the start.
export function ensureGlyphState(save) {
  const counts = save.glyphs && typeof save.glyphs === "object" ? save.glyphs : {};
  save.glyphs = { ...counts, ...Object.fromEntries(GLYPH_IDS.map((id) => [id, Math.max(0, Math.floor(Number(counts[id]) || 0))])) }; // release 736 (review S7): glyphs a newer release added are kept
  save.glyphDust = Math.max(0, Math.floor(Number(save.glyphDust) || 0));
  const spells = save.spellGlyphs && typeof save.spellGlyphs === "object" ? save.spellGlyphs : {};
  save.spellGlyphs = Object.fromEntries(Object.entries(spells).map(([id, list]) => [id, Array.from({ length: SPELL_SOCKETS }, (_, i) => (GLYPHS[list?.[i]] ? list[i] : null))]));
  const gc = save.glyphCodex && typeof save.glyphCodex === "object" ? save.glyphCodex : {}; save.glyphCodex = { ...gc, glyphs: { ...gc.glyphs }, resonances: { ...gc.resonances } };
  for (const item of [...Object.values(save.equipment || {}), ...(save.inventory || [])]) normalizeSockets(item);
  // Release 295: saved glyph layouts per gear host (additive): { melee: [id|null...], tool: [...], armor: [...] }.
  const lay = save.glyphLayouts && typeof save.glyphLayouts === "object" ? save.glyphLayouts : {};
  save.glyphLayouts = Object.fromEntries(Object.entries(lay).filter(([h, v]) => !LAYOUT_HOSTS.includes(h) || Array.isArray(v)).map(([h, v]) => [h, LAYOUT_HOSTS.includes(h) ? v.slice(0, SOCKET_MAX).map((q) => (GLYPHS[q] ? q : null)) : v])); // release 736 (review S7): a host a newer release added is kept as it is // release 397: 4, for a relic with the smith's extra socket; 2026-11-25: SOCKET_MAX (5), with an awakened item's
  if (!save.glyphGrant) { save.glyphGrant = GLYPH_VERSION; for (const id of ["ignite", "chain", "echo"]) { save.glyphs[id] += 1; save.glyphCodex.glyphs[id] = true; } }
  return save;
}

// ---------------------------------------------------------------- loadouts
function socketsFor(save, host, spellId = null) {
  if (host === "melee") return save.equipment?.primary?.glyphs || [];
  if (host === "tool") return save.equipment?.secondary?.glyphs || [];
  if (host === "armor") return save.equipment?.armor?.glyphs || [];
  return save.spellGlyphs?.[spellId || save.equippedSpell || "ember-ring"] || []; // release 335: a cast keeps its own spell's glyphs
}
export function resonancesOf(glyphs) {
  const set = new Set(glyphs.filter(Boolean));
  return [...Object.entries(RESONANCES).filter(([, r]) => r.pair.every((g) => set.has(g))).map(([id]) => id), ...triadsOf(glyphs)]; // release 529: and triads
}
export function hostLoadout(save, host, spellId = null) {
  // Release 297: a weapon or tool also carries the glyphs infused by an active Aperture skill (skillInfusion).
  return loadoutOf(save, host, [...socketsFor(save, host, spellId).filter(Boolean), ...(host === "melee" || host === "tool" ? skillInfusion(save) : [])]);
}
// A loadout from a list of glyph ids already gathered (hostLoadout's sockets and infusion, or a black mage's saved snapshot of the
// Salvage Blade's: mage-master.ts). Unknown ids are dropped.
export function loadoutOf(save, host, list) {
  const glyphs = (Array.isArray(list) ? list : []).filter((id) => typeof id === "string" && Object.prototype.hasOwnProperty.call(GLYPHS, id)), resonances = resonancesOf(glyphs), mods = { damage: host === "tool" ? relicToolScale(save) /* relic-armor.ts: the Trick Shot Mantle, every tool attack */ : host === "melee" ? relicMeleeScale(save) /* the Soldier's Uniform, every weapon attack */ : 1, cooldown: 1, range: 1, radius: 1, pierce: 0 };
  for (const id of glyphs) { const m = GLYPHS[id].mods?.[host]; if (!m) continue; for (const [k, v] of Object.entries(m)) mods[k] = k === "pierce" ? mods[k] + v : mods[k] * v; }
  return { host, glyphs, has: (id) => glyphs.includes(id), count: (id) => glyphs.filter((q) => q === id).length, resonances, resonant: (id) => resonances.includes(id), mods };
}
// First time a resonance lights in play, the codex records it (the Game shows a message).
// Release 527 (Tim: "just unlock all those resonances... I've already tried all the combinations... do it one time"): a
// journey already under way (past level 1) when it is first opened in this release has every resonance written into its
// codex, once. A new journey is only marked (its first Game is made at level 1) and discovers them in play as before. Run
// by the Game constructor, not the save normalisers, so a missing mark is never filled in from fresh-save defaults.
// State: save.resonanceGift (additive). Returns the ids it wrote.
export function giftResonances(save) {
  if (!save?.glyphCodex || save.resonanceGift) return [];
  save.resonanceGift = 1;
  if (!((Number(save.level) || 1) > 1)) return [];
  const added = Object.keys(RESONANCES).filter((id) => !save.glyphCodex.resonances[id]);
  for (const id of added) save.glyphCodex.resonances[id] = true;
  return added;
}
// Unreleased (Tim: triads should "just be unlocked for current saves"): the same one-time gift for the six triads. A journey
// already under way (past level 1) when it is first opened in this release has every triad written into its codex, once; a new
// journey is only marked and discovers them in play. Triads always worked by socketing; this only fills the codex.
// State: save.triadGift (additive). Returns the ids it wrote.
export function giftTriads(save) {
  if (!save?.glyphCodex || save.triadGift) return [];
  save.triadGift = 1;
  if (!((Number(save.level) || 1) > 1)) return [];
  const added = Object.keys(TRIADS).filter((id) => !save.glyphCodex.resonances[id]);
  for (const id of added) save.glyphCodex.resonances[id] = true;
  return added;
}
export function discoverResonances(save, loadout) {
  const fresh = loadout.resonances.filter((id) => !save.glyphCodex.resonances[id]);
  for (const id of fresh) save.glyphCodex.resonances[id] = true;
  return fresh;
}
export function echoPlan(loadout) {
  if (!loadout.has("echo")) return null;
  const [delay, share] = GLYPHS.echo.echo[loadout.host], double = loadout.count("echo") >= 2 ? GLYPHS.echo.double[loadout.host] || 0 : 0; // release 481 (Tim: "if you have two... echo gliffs on a [spell]... the echo shot does seventy five percent damage, instead of fifty percent")
  const full = loadout.resonant("afterimage"), plan = { delay, share: full ? 1 : Math.max(share, double) }, third = loadout.count("echo") >= 2 ? GLYPHS.echo.third[loadout.host] || 0 : 0;
  // Release 507 (Tim: "each time you do an echo, it should do another hammer... The second echo should just make another shot
  // that does twenty five percent damage"): `copies`, each echo in order ({ delay, share }); a third on the tool host.
  plan.copies = [{ delay, share: plan.share }, ...(third ? [{ delay: delay * 2, share: full ? 1 : third }] : [])];
  return plan;
}

// ---------------------------------------------------------------- hits
// world: { enemies, now, maxHp, damage(e, amount, ctx), heal(amount), stamina(amount), blast(x, y, radius, amount, ctx), arc(from, to, color) }
// ctx: { echo?: true, chained?: true, origin?: {x,y} (spell centre) }. Call after `dealt` damage has been applied.
export function glyphDamage(loadout, e, base, ctx = {}, now = 0) {
  let amount = base;
  if (ctx.echo && loadout.resonant("ember-choir") && (e.glyphBurn?.until || 0) > now) amount *= 2;
  return Math.max(1, Math.round(amount));
}
export function glyphHit(world, loadout, e, dealt, ctx = {}) {
  const host = loadout.host, now = world.now, boss = e.boss || e.eliteId ? .5 : 1;
  const burn = (target, seconds) => { const dps = Math.max(1, Math.round(dealt * .25)); target.glyphBurn = { until: Math.max(target.glyphBurn?.until || 0, now + seconds * 1000), dps: Math.max(target.glyphBurn?.dps || 0, dps), tick: target.glyphBurn?.tick || 0 }; };
  if (loadout.has("ignite")) burn(e, GLYPHS.ignite.hit[host]);
  // Release 281: a share of damage dealt, but never less than `floor` of max health per landed hit, so Leech still shows at high level.
  // The Trephining Blade (2026-12-18): with it as her primary, Leech-type healing on melee and tool hosts (Leech with its minimum,
  // Blood Tide, Sanguine Storm, Undertow) goes through world.bloodLeech (trephining-blade.ts bladeLeech: wounds first, then Owed at
  // half); every other weapon, and spells, heal as ever.
  const leech = (n) => (host !== "spell" && typeof world.bloodLeech === "function" ? world.bloodLeech(n) : world.heal(n));
  if (loadout.has("leech") && dealt > 0) leech(Math.max(dealt * GLYPHS.leech.hit[host], (world.maxHp || 0) * GLYPHS.leech.floor[host]) * loadout.count("leech") * (loadout.resonant("blood-tide") ? 2 : 1));
  if (loadout.has("heavy") && host !== "spell") e.hitStun = Math.max(e.hitStun || 0, .12 * boss + .1);
  if (loadout.has("tether")) {
    if (host === "spell" && ctx.origin) { const dx = ctx.origin.x - (e.x + .5), dy = ctx.origin.y - (e.y + .45), m = Math.hypot(dx, dy) || 1, pull = Math.min(m, GLYPHS.tether.hit.spell); world.nudge?.(e, dx / m * pull, dy / m * pull); if (!ctx.pulled) world.pull?.(e, dealt); /* Encumbered (hit-cast-passives.ts): a pull's damage, counted once when the pulse pulls already */ }
    else { if (loadout.resonant("grave-tether") && (e.glyphSlow?.until || 0) > now) e.hitStun = Math.max(e.hitStun || 0, 1 * boss); e.glyphSlow = { until: now + GLYPHS.tether.hit[host] * 1000, factor: .6 }; }
  }
  if (loadout.has("still")) e.hitStun = Math.max(e.hitStun || 0, GLYPHS.still.hit[host] * boss);
  if (loadout.has("chain") && !ctx.chained) {
    const [jumps, share] = GLYPHS.chain.hit[host], hit = new Set([e.id]);
    let from = e;
    for (let j = 0; j < jumps; j++) {
      const next = world.enemies.filter((q) => !q.dead && !q.untargetable && !unharmablePerson(q) && !hit.has(q.id) && Math.hypot(q.x - from.x, q.y - from.y) < 2.6).sort((a, b) => Math.hypot(a.x - from.x, a.y - from.y) - Math.hypot(b.x - from.x, b.y - from.y))[0];
      if (!next) break;
      hit.add(next.id); world.arc?.(from, next, GLYPHS.chain.color);
      const amount = Math.max(1, Math.round(dealt * share));
      world.damage(next, amount, { chained: true });
      if (loadout.resonant("wildfire")) burn(next, GLYPHS.ignite.hit[host] || 2);
      if (loadout.resonant("maelstrom")) { const dx = e.x - next.x, dy = e.y - next.y, m = Math.hypot(dx, dy) || 1, pull = Math.max(0, Math.min(1.2, m - .8)); if (pull > 0) world.nudge?.(next, dx / m * pull, dy / m * pull); world.pull?.(next, amount); /* Encumbered: the dragging arc's damage */ } // release 529
      if (loadout.resonant("sanguine-storm")) leech(amount * .06); // release 529
      if (loadout.resonant("storm-lattice")) world.blast(next.x + .5, next.y + .45, 1, Math.max(1, Math.round(dealt * .4)), { chained: true });
      from = next;
    }
  }
  const volatile = loadout.has("volatile"), comet = loadout.resonant("comet");
  if (volatile && (host === "tool" || e.dead) && !ctx.burst) {
    const [radius, share] = GLYPHS.volatile.hit[host], amount = Math.round((host === "tool" ? dealt * share : 6 + dealt * share) * (comet ? 1.5 : 1));
    world.blast(e.x + .5, e.y + .45, radius * (comet ? 1.6 : 1), Math.max(1, amount), { burst: true, chained: true });
  }
  if (e.dead && loadout.resonant("quickstep")) world.stamina(8);
  // Release 529: triads.
  if (e.dead && !ctx.burst && loadout.resonant("inferno") && (e.glyphBurn?.until || 0) > now) world.blast(e.x + .5, e.y + .45, 1.9, Math.max(1, Math.round(6 + dealt * .8)), { burst: true, chained: true });
  if (ctx.echo && loadout.resonant("requiem")) e.hitStun = Math.max(e.hitStun || 0, 1 * boss);
  if (ctx.echo && !ctx.burst && loadout.resonant("starfall")) world.blast(e.x + .5, e.y + .45, 1, Math.max(1, Math.round(dealt * .5)), { burst: true, chained: true });
  if (e.dead && loadout.resonant("undertow")) leech((world.maxHp || 0) * .05);
}
// Burn and slow, ticked by the Game every frame. Returns enemies killed by burning.
// `extend` (relic-armor.ts relicStatusDuration: the Timemaster's Garb, exactly 1 without it): a burn or slow newly laid (an end later
// than any this foe's status was last given) runs that much longer, once; a refresh that changes nothing is never lengthened again.
const extendStatus = (e, q, key, now, extend) => { if (!q || !(q.until > now) || !(q.until > (e[key] || 0))) return; q.until = now + (q.until - now) * extend; e[key] = q.until; };
export function tickGlyphStatus(enemies, dt, now, onBurnDeath = () => {}, scale = 1, scaleOf = null, extend = 1, onBurn = null) { // onBurn(e, n): health a burn took (the Ascetic's Headdress's Smite: her own damage) // scaleOf(e, now): a foe's own damage multiple (hit-cast-passives.ts vulnScale: Tempo) // scale: the Wayfarer's damage scale (WAYFARER_DAMAGE), burns being the Wayfarer's
  for (const e of enemies) {
    if (e.dead) continue;
    if (extend > 1) { extendStatus(e, e.glyphSlow, "_slowExt", now, extend); extendStatus(e, e.glyphBurn, "_burnExt", now, extend); }
    const slowed = (e.glyphSlow?.until || 0) > now;
    if (slowed) { if (e.glyphBaseSpeed === undefined) e.glyphBaseSpeed = e.speedMultiplier || 1; e.speedMultiplier = e.glyphBaseSpeed * e.glyphSlow.factor; } // release 467 (Codex audit I003): a stronger slow takes hold at once
    else if (!slowed && e.glyphBaseSpeed !== undefined) { e.speedMultiplier = e.glyphBaseSpeed; delete e.glyphBaseSpeed; delete e.glyphSlow; }
    const b = e.glyphBurn;
    if (!b) continue;
    if (b.until <= now) { delete e.glyphBurn; continue; }
    b.tick = (b.tick || 0) + b.dps * dt * scale * (scaleOf ? scaleOf(e, now) : 1);
    const whole = Math.floor(b.tick);
    if (whole > 0) { b.tick -= whole; const before = Math.max(0, e.hp); e.hp -= whole; if (onBurn) onBurn(e, before - Math.max(0, e.hp)); e.hitFlash = Math.max(e.hitFlash || 0, .06); if (e.hp <= 0) { e.dead = true; onBurnDeath(e); } }
  }
}

// ---------------------------------------------------------------- socketing, drops, dust
export function socketGlyph(save, host, index, glyphId) {
  const list = host === "melee" ? save.equipment?.primary?.glyphs : host === "tool" ? save.equipment?.secondary?.glyphs : host === "armor" ? save.equipment?.armor?.glyphs : (save.spellGlyphs[host] ||= Array(SPELL_SOCKETS).fill(null));
  if (!list || index < 0 || index >= list.length) return { ok: false, message: "That socket does not exist." };
  if (glyphId && !GLYPHS[glyphId]) return { ok: false, message: "Unknown glyph." };
  if (glyphId && (host === "melee" || host === "tool" || host === "armor") && !socketOpen(save, index)) return { ok: false, locked: true, message: FIFTH_SOCKET.hint }; // 2026-11-30: the fifth socket waits for 1,000 sections out
  if (glyphId && !glyphFitsHost(glyphId, host)) return { ok: false, message: `${GLYPHS[glyphId].name}: ${GLYPHS[glyphId].text[String(host).startsWith("skill:") ? "skill" : "spell"]}` }; // glyphFitsHost
  if (glyphId && !(save.glyphs[glyphId] > 0)) return { ok: false, message: `No ${GLYPHS[glyphId].name} glyph to set.` };
  const prior = list[index];
  if (prior) save.glyphs[prior] += 1; // glyphs always come back out intact
  if (glyphId) save.glyphs[glyphId] -= 1;
  list[index] = glyphId || null;
  const lit = host === "armor" ? armorTriads(save).fresh : []; // release 529: an armor triad is discovered as it is set
  const twice = glyphId && DUPLICATE_GLYPH_NOTE.ids.includes(glyphId) && list.filter((q) => q === glyphId).length > 1 ? duplicateGlyphNotes([glyphId, glyphId], host) : []; // DUPLICATE_GLYPH_NOTE
  return { ok: true, message: (glyphId ? `${GLYPHS[glyphId].name} set.` : prior ? `${GLYPHS[prior].name} returned to your pack.` : "Socket already empty.") + (twice.length ? ` ${twice[0]}` : "") + (lit.length ? ` Triad discovered: ${TRIADS[lit[0]].name}. ${TRIADS[lit[0]].armorText}` : "") };
}
// Release 295 (Tim: "a preset... so that you can save the glyphs that you have on your current... equipment. And then when
// you get a new piece of gear, you can just apply the preset"): remember a gear host's layout, and set it on whatever is
// equipped now. Applying returns the item's glyphs to the pouch first, then sets the saved ones it has, socket by socket.
export const LAYOUT_HOSTS = ["melee", "tool", "armor"];
export function saveGlyphLayout(save, host) {
  const list = socketsFor(save, host); if (!LAYOUT_HOSTS.includes(host) || !list.length) return { ok: false, message: "Nothing equipped there to remember." };
  (save.glyphLayouts ||= {})[host] = list.map((q) => q || null); return { ok: true, message: "Glyph layout saved." };
}
export function applyGlyphLayout(save, host) {
  const want = save.glyphLayouts?.[host], list = socketsFor(save, host);
  if (!want) return { ok: false, message: "No saved layout for that." }; if (!list.length) return { ok: false, message: "That has no sockets." };
  for (let i = 0; i < list.length; i++) if (list[i] && socketOpen(save, i)) socketGlyph(save, host, i, null); // a glyph in a locked fifth socket (set before 2026-11-30) stays where it is
  const missing = [];
  let locked = false;
  for (let i = 0; i < list.length && i < want.length; i++) if (want[i] && !socketOpen(save, i)) locked = list[i] !== want[i] || locked; else if (want[i]) { const r = socketGlyph(save, host, i, want[i]); if (!r.ok) missing.push(GLYPHS[want[i]].name); }
  return { ok: true, message: (missing.length ? `Layout applied; missing: ${missing.join(", ")}.` : "Saved layout applied.") + (locked ? ` ${FIFTH_SOCKET.hint}` : "") };
}
// Weapons swapped out of a slot keep their glyphs; the glyphs travel with the item.
export function glyphDrop(save, source, n, guaranteed = false) {
  const h = hashSeed(`${save.seed}:glyph-drop:v${GLYPH_VERSION}:${source}:${n}`);
  if (!guaranteed && h % 100 >= 12) { // no glyph from the first stream: the v2 stream may leave a Gathered Breath (CHARGE_GLYPH)
    if (hashSeed(`${save.seed}:glyph-drop:v2:${source}:${n}`) % 10000 >= CHARGE_GLYPH.drop * 10000) { // neither: the v3 stream may leave a Brimming (METER_GLYPH); every drop the first two streams gave is as it was
      if (hashSeed(`${save.seed}:glyph-drop:v3:${source}:${n}`) % 10000 >= METER_GLYPH.drop * 10000) { // none of the three: the v4 stream may leave a Benison (WARD_GLYPH); every older drop is as it was
        if (hashSeed(`${save.seed}:glyph-drop:v4:${source}:${n}`) % 10000 >= WARD_GLYPH.drop * 10000) return null;
        save.glyphs[WARD_GLYPH.id] = (save.glyphs[WARD_GLYPH.id] || 0) + 1; save.glyphCodex.glyphs[WARD_GLYPH.id] = true;
        return WARD_GLYPH.id; }
      save.glyphs[METER_GLYPH.id] = (save.glyphs[METER_GLYPH.id] || 0) + 1; save.glyphCodex.glyphs[METER_GLYPH.id] = true;
      return METER_GLYPH.id; }
    save.glyphs[CHARGE_GLYPH.id] = (save.glyphs[CHARGE_GLYPH.id] || 0) + 1; save.glyphCodex.glyphs[CHARGE_GLYPH.id] = true;
    return CHARGE_GLYPH.id;
  }
  const id = GLYPH_V1_IDS[Math.floor(h / 100) % GLYPH_V1_IDS.length];
  save.glyphs[id] += 1; save.glyphCodex.glyphs[id] = true;
  return id;
}
export function salvageDust(item) { return 1 + Math.max(0, ["common", "rare", "epic", "relic"].indexOf(item?.tier)); }
export function craftGlyph(save, id) {
  if (!GLYPHS[id]) return { ok: false, message: "Unknown glyph." };
  if (!save.glyphCodex.glyphs[id]) return { ok: false, message: "You have never found that glyph; its pattern is unknown." };
  const cost = glyphDustCost(id);
  if (save.glyphDust < cost) return { ok: false, message: `Inscribing needs ${cost} glyph dust (you have ${save.glyphDust}).` };
  save.glyphDust -= cost; save.glyphs[id] = (save.glyphs[id] || 0) + 1;
  return { ok: true, message: `You inscribe a ${GLYPHS[id].name} glyph.` };
}
export function describeHost(save, host) {
  const l = hostLoadout(save, host);
  // Pairs never resonate in armor, but armor triads do (armorGlyphBonus), so the armor card lists those with their armor text.
  // Unreleased (Tim's log: triads read "✦ undefined: undefined"): entries resolve through resonanceInfo, which knows triads.
  const resonances = host === "armor" ? triadsOf(l.glyphs).map((id) => ({ id, name: TRIADS[id].name, pair: TRIADS[id].pair, text: TRIADS[id].armorText }))
    : l.resonances.map((id) => resonanceInfo(id) && { id, ...resonanceInfo(id) }).filter(Boolean);
  return { glyphs: l.glyphs.map((id) => ({ id, name: GLYPHS[id].name, text: GLYPHS[id].text[host] })), resonances, notes: duplicateGlyphNotes(socketsFor(save, host), host) /* DUPLICATE_GLYPH_NOTE: the host's own sockets */ };
}
