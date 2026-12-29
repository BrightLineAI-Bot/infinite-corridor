// Wards (Tim, 2026-12-28: "80–85% damage reduction won't be enough as we go further out, so actual defence is going to become very,
// very important"): protection that comes now and then or by chance, so it raises her defence without ever being a wall. Three of them:
//
//   Benison    an armor glyph (glyphs.ts WARD_GLYPH): one to three copies set in the equipped armor give a hashed chance that a
//              blow lands lighter, by WARD_GLYPH.levels (Tim: "pretty much identical to Divine Blessing").
//   Cloudward  a Lattice passive (lattice-fields.ts FIELD_PASSIVES): a ring of still cloud round her takes part of the next heavy blow,
//              then gathers again after `recharge` (Tim likes the cloud's protection round you).
//   Unbowed    a Lattice passive: while she is attacking, the first blow that would fell her or knock her flat does not: she keeps
//              `keep` health and her feet, and finishes the swing; then it rests (Tim: "a killing blow that would knock you down
//              doesn't, so you can finish your attack").
//
// What counts as a heavy blow: the health a frame takes from blows (after every older guard, plating, shield and parry, game.ts
// update's end-of-frame chain) of at least WARDS.blow of her maximum health. Burns, poison ticks and chip damage are below it, so they
// neither roll Benison nor break the Cloudward. Lava, voids, falls and drowning are never blows here.
//
// Determinism and exact resume: Benison's roll is hashed from the journey's seed and a count of rolls kept in the save
// (save.wards.n, additive at schema 14, normalised by ensureWards in freshSave and migrateSave); the Cloudward's and Unbowed's clocks
// are player clocks (game.ts PLAYER_CLOCKS / RESUME_PLAYER_CLOCKS: a pause shifts them, a reload keeps them as time left).
// No allocation per frame: the rules below read and write numbers only.
import { hashSeed } from "./random.js?v=r1521-7d7ad3ebce4d";
import { WARD_GLYPH, wardGlyphCount } from "./glyphs.js?v=r1521-7d7ad3ebce4d";
import { latticePassives } from "./transit-lattice.js?v=r1521-7d7ad3ebce4d";
// Neither passive is free (Tim, 2026-12-28: "they shouldn't just be free"): see wardOwned below.

export const WARDS = Object.freeze({
  version: 1,
  blow: .04, // a heavy blow: at least this share of maximum health taken in one frame
  cloudward: Object.freeze({ id: "cloudward", key: "field:cloudward", name: "Cloudward", cap: .3, recharge: 12000, rgb: "214,232,255", from: Object.freeze(["greatOctopus", "skyWhale"]) }), // `from`: offered once one of these world beasts (the Aeromantle, Thunderbelly) has been slain // it takes up to `cap` of her maximum health off one heavy blow, then gathers again `recharge` ms later
  unbowed: Object.freeze({ id: "unbowed", key: "field:unbowed", name: "Unbowed", keep: 1, guardMs: 400, rest: 30000, grace: 250, from: Object.freeze(["ankylo", "belfry"]) }), // `from`: offered once the Ancient Ankylosaurus or the Wandering Belfry has been slain // `keep` health, `guardMs` of no further blow, rests `rest` ms; "attacking" runs on `grace` ms past the swing
});
export const CLOUDWARD_TEXT = `A ring of still cloud circles you and takes up to ${Math.round(WARDS.cloudward.cap * 100)}% of your maximum health off the next heavy blow (one of at least ${Math.round(WARDS.blow * 100)}% of it). Then it scatters and gathers again ${WARDS.cloudward.recharge / 1000} s later.`;
export const UNBOWED_TEXT = `While you are attacking (swinging, charging, casting or shooting), the first blow that would fell you or knock you flat does not: you keep ${WARDS.unbowed.keep} health and your feet, nothing else touches you for ${WARDS.unbowed.guardMs / 1000} s, and you finish the attack. Then it rests ${WARDS.unbowed.rest / 1000} s.`;

// save.wards: { v, n, held } — `n` Benison rolls made so far on this journey; `held` the ward passives this journey keeps for good
// because they were already set in its Lattice when it loaded (release 1493's free picks: Tim, "old saves keep them"). Setting one
// now needs it owned (wardOwned), so `held` only ever grows from those. Additive at schema 14; unknown fields kept.
const WARD_KEYS = [WARDS.cloudward.key, WARDS.unbowed.key];
export function ensureWards(save) {
  const w = save.wards && typeof save.wards === "object" ? save.wards : {}, set = Array.isArray(save.lattice?.passives) ? save.lattice.passives : [];
  const held = WARD_KEYS.filter((k) => (Array.isArray(w.held) && w.held.includes(k)) || set.includes(k));
  save.wards = { ...w, v: WARDS.version, n: Math.max(0, Math.floor(Number(w.n) || 0)), held };
  return save.wards;
}
const has = (save, key) => latticePassives(save).includes(key);
export const cloudwardOn = (save) => has(save, WARDS.cloudward.key);
export const unbowedOn = (save) => has(save, WARDS.unbowed.key);
// Benison's level for this armor: { chance, cut } for the copies set (WARD_GLYPH.levels), or null with none.
export const benisonLevel = (save) => { const n = wardGlyphCount(save); return n > 0 ? WARD_GLYPH.levels[n - 1] : null; };
export const benisonChance = (save) => benisonLevel(save)?.chance || 0;
// How each ward passive is earned (progression.ts rows, own kind "ward", in either mode): by felling a world beast in its `from`
// (save.worldBeasts[id].slain): the Cloudward the Aeromantle or Thunderbelly, Unbowed the Ancient Ankylosaurus or the Wandering
// Belfry. Either is also owned when earned or kept by the progression records (save.feats.earned, save.progression.kept), or when
// a journey held it in the Lattice before release 1495 (save.wards.held: it keeps it).
export function wardOwned(save, key) {
  const set = Array.isArray(save?.wards?.held) && save.wards.held.includes(key), earned = !!save?.feats?.earned && Object.prototype.hasOwnProperty.call(save.feats.earned, key);
  const kept = Array.isArray(save?.progression?.kept) && save.progression.kept.includes(key); if (set || earned || kept) return true;
  const W = key === WARDS.cloudward.key ? WARDS.cloudward : key === WARDS.unbowed.key ? WARDS.unbowed : null;
  return !!W && W.from.some((id) => (Number(save?.worldBeasts?.[id]?.slain) || 0) > 0);
}
export const WARD_WHY = Object.freeze({ [WARDS.cloudward.key]: "Slay the Aeromantle or Thunderbelly first: the Cloudward is the sky's.", [WARDS.unbowed.key]: "Slay the Ancient Ankylosaurus or the Wandering Belfry first: Unbowed is learned standing against them." });
// The roll for Benison's `n`th heavy blow: true when it lands lighter. Pure.
export const benisonRoll = (seed, n, chance) => chance > 0 && hashSeed(`${seed}:ward:v${WARDS.version}:benison:${n}`) % 10000 < chance * 10000;
// Is she attacking now (or within `grace` of a swing): a swing or shot in motion, a melee strike, a cast, a held charge.
export function attacking(game, now) {
  const p = game.player, g = WARDS.unbowed.grace;
  return now < (Number(p.attackUntil) || 0) + g || now < (Number(p.meleeUntil) || 0) + g || now < (Number(p.castUntil) || 0) || !!game.fistCharge || !!game.weaponArts?.hold?.on;
}
// Unbowed's charge, taken by a knock-down (game.js?v=r1521-7d7ad3ebce4d's stun hook) or a felling blow (wardBlow). True when it stood her up. A knock-down
// and a felling blow in the same frame are one blow: the charge taken this frame covers both.
export function unbowedTake(game, now) {
  const p = game.player, U = WARDS.unbowed;
  if (!unbowedOn(game.save)) return false;
  if (p.unbowedAt === now) return true;
  if (now < (Number(p.unbowedReadyAt) || 0) || !attacking(game, now)) return false;
  p.unbowedAt = now; p.unbowedReadyAt = now + U.rest; p.invulnerableUntil = Math.max(Number(p.invulnerableUntil) || 0, now + U.guardMs);
  return true;
}
// The end-of-frame ward (game.ts update): `hpStart` the frame's health before its blows, `p.hp` what is left after every older
// guard. Cloudward first takes its share (a heavy blow), then Benison rolls (any blow past its floor), then Unbowed holds a felling blow (of any size). Returns what the wards gave back.
export function wardBlow(game, hpStart, now) {
  const p = game.player, save = game.save, max = Number(save.maxHp) || Number(p.maxHp) || 1, lost = hpStart - p.hp;
  if (!(lost > 0) || !(hpStart > 0)) return 0;
  let kept = 0;
  if (lost >= max * WARDS.blow && cloudwardOn(save) && now >= (Number(p.cloudwardReadyAt) || 0)) {
    const C = WARDS.cloudward, take = Math.min(lost, max * C.cap); kept += take; p.cloudwardReadyAt = now + C.recharge;
    (game.glyphVisuals ||= []).push({ kind: "burst", x: p.x + .5, y: p.y + .45, radius: 1.1, life: .35, max: .35, rgb: C.rgb });
  }
  const L = benisonLevel(save); // Benison: any blow of at least WARD_GLYPH.floor of her health
  if (L && lost >= max * WARD_GLYPH.floor) { const w = ensureWards(save), n = w.n++; if (benisonRoll(save.seed, n, L.chance)) { kept += (lost - kept) * L.cut; game.wardNote = "benison";
    (game.glyphVisuals ||= []).push({ kind: "burst", x: p.x + .5, y: p.y + .45, radius: .8, life: .3, max: .3 }); } }
  p.hp = Math.min(hpStart, p.hp + kept);
  if (p.hp <= 0 && unbowedTake(game, now)) { kept += WARDS.unbowed.keep - p.hp; p.hp = WARDS.unbowed.keep; game.message = "Unbowed: the blow should have felled you. You finish the swing."; }
  return kept;
}
