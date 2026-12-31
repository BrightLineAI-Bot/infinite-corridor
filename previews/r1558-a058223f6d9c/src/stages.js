// Creature stages (release 275; Tim, 2026-10-21): "all these creatures are aperture stage one... after you beat the
// listener you get access to stage 2, and you... go up to another 24... each time you beat the gate... unlock the different
// tier... maybe it'll be like two or three [Listeners] required for the next... stage"; "cap the strength of the stage one
// monsters... they'll be capped at... tier 13, until... you've beaten the listener maybe like 3 times and then... start
// increasing again to start matching your power level".
//
// Stage 1 is Aperture tiers 1–12; every creature in the game as of release 273 is Stage 1. The first Listener kill opens
// Stage 2 (tiers up to 24); each later stage takes `killsPerStage` more. Aperture stops growing at the last point of the
// current stage's top tier (a save already past it keeps what it has). Stage 1 world beasts (and the Questing Beast) match
// the Wayfarer until they reach tier `freezeTier`; their strength is then held at that moment's measure until the Wayfarer
// has felled the Listener `thawKills` times, when it catches up; from then on it catches up once per Listener kill (331).
// State: save.farArray.listeners (the Listener kills, far-array.ts) and save.beastCeiling (additive; set once, when frozen).
import { apertureTier, APERTURE_THRESHOLDS } from "./world.js?v=r1558-a058223f6d9c";

// `watched` (the Watcher's arc, step 7; watcher-fight.ts): the Watched stage, the stages each felling of the Watcher adds.
export const STAGES = { tiersPerStage: 12, firstKills: 1, killsPerStage: 2, freezeTier: 13, thawKills: 3, watched: 1, watchedEyes: 3 }; // watchedEyes (Tim, 2026-12-30): only the first eye and the two reopened ones add the Watched stage (watcher-depth.ts WATCHER_DEPTH.full); a re-fight adds none

export const listenerKills = (save) => Math.max(0, Math.floor(Number(save?.farArray?.listeners) || 0));
// The times the Watcher has been felled (save.watcher.felled; watcher-fight.ts). Read here, not imported, so this leaf stays a leaf.
export const watcherFellings = (save) => Math.max(0, Math.floor(Number(save?.watcher?.felled) || 0));
// Stage 1 until the first Listener falls; then one stage more for every `killsPerStage` kills, and `watched` more each Watcher felled.
export function stageOf(save) {
  const k = listenerKills(save);
  return (k < STAGES.firstKills ? 1 : 2 + Math.floor((k - STAGES.firstKills) / STAGES.killsPerStage)) + Math.min(watcherFellings(save), STAGES.watchedEyes) * STAGES.watched;
}
export const tierCap = (save) => stageOf(save) * STAGES.tiersPerStage;
// The most Aperture the current stage allows: one short of the next stage's first tier.
export function apertureCeiling(save) {
  const next = APERTURE_THRESHOLDS[tierCap(save)];
  return Number.isFinite(next) ? next - 1 : Infinity;
}
// What an Aperture gain leaves: never past the stage's ceiling, never below what the save already holds.
export function cappedAperture(save, value) {
  const have = Math.max(0, Number(save?.perception?.aperture) || 0);
  return Math.max(have, Math.min(Math.max(0, Number(value) || 0), apertureCeiling(save)));
}

// The Stage 1 beasts' strength: `ref` is the live tuning reference (world-beasts.ts beastTuningReference). From
// `freezeTier` it is held at a measure taken once (save.beastCeiling). Release 331 (Tim, 2026-10-23: "when you get to
// infinite 3, they'll stop scaling with you... until you've beaten 3 listeners... every time you beat the listener... the
// world bosses will catch up to your strength... and they'll stay capped there until you beat the listener again"): from
// the `thawKills`-th Listener on, each Listener kill retakes the measure (beastCatchUp, at the kill; or, for a kill this
// save made before 331, at the next tuning), and the beasts hold there until the next kill. `kills` on the measure is the
// Listener count it was taken at (absent on measures taken before 331).
const FIELDS = ["level", "perHit", "maxHp", "guard"];
export function ensureBeastCeiling(save) {
  const c = save?.beastCeiling;
  if (c === undefined) return null;
  if (!c || typeof c !== "object" || !FIELDS.every((k) => Number.isFinite(Number(c[k])))) { delete save.beastCeiling; return null; }
  for (const k of FIELDS) c[k] = Number(c[k]);
  if (c.points !== undefined && !(Number.isFinite(Number(c.points)) && Number(c.points) >= 0)) delete c.points; else if (c.points !== undefined) c.points = Number(c.points); // Beast Torment: additive
  if (c.kills !== undefined) { if (Number.isFinite(Number(c.kills))) c.kills = Math.max(0, Math.floor(Number(c.kills))); else delete c.kills; }
  return c;
}
const measure = (ref, kills) => ({ ...Object.fromEntries(FIELDS.map((k) => [k, ref[k]])), ...(Number.isFinite(ref.points) ? { points: ref.points } : null), kills });
// Balance pack (Tim, 2026-11-04): damage reduction now climbs past its old 0.45 cap (game.ts DAMAGE_REDUCTION), and nothing
// tuned to hurt the Wayfarer may get easier for it. A held measure whose guard sat at the old cap therefore follows the
// Wayfarer's live reduction above it (beasts, the Questing Beast, the Stalker, the Gate Revenant and the Wardens made from
// it all read this), so what they deal after reduction is unchanged; below the old cap the hold is as before.
export const BEAST_GUARD_HOLD = { oldCap: .45 };
// The gear damage-reduction curve (game.ts reductionCurve reads it; kept here, a leaf every beast reference already imports,
// so the references clamp to the same ceiling without importing game.ts). Balance pack (Tim, 2026-11-04): linear to `soft`,
// then diminishing returns toward `cap` (x / (x + knee) of the room left). Defence pack (Tim, 2026-11-26): cap .75 → .80 and
// knee .6 → 1.0, a higher ceiling that is never reached (raw 3.1 still gives about .70; raw 6 .74; raw 12 .77).
export const DAMAGE_REDUCTION = { soft: .45, cap: .8, knee: 1 };
// A gear reduction as every reference and hit reads it: never below 0, never past DAMAGE_REDUCTION.cap.
export const reductionGuard = (r) => Math.max(0, Math.min(DAMAGE_REDUCTION.cap, Number(r) || 0));
// Beast Torment (Tim, 2026-11-29: "their hits are a percentage of your health. That negates your build... look at how elites
// and monsters are damaged... with a Torment rating"). The beasts no longer measure the Wayfarer's health, guard or weapon: they
// measure the stat points the Wayfarer has earned (statPointTotal: every point allocated plus every point unspent, so a weapon
// swap or a retrain changes nothing), and read from `reference` what an AVERAGE build at that total stands at (a third of the
// points each in Might, Vigor and Resolve, with the gear expected there): `level`, `hp`, `guard` (gear damage reduction) and
// `hit` (one melee blow). Rows are [points, level, hp, guard, hit]; between rows the values are interpolated, past the last row
// level, hp and hit grow at the last row's slope and guard holds. A beast's blow is `lethality` × its profile's damageShare ×
// BEAST_BALANCE.damage × the reference's toughness (hp / (1 − guard)), so a heavy blow (weight 1.5, after BOSS_PACE) takes
// about 40% of an average build's health: it dies on the third, and an ordinary blow takes four. The Wayfarer's own defences
// then apply as they do to every foe (game.ts damageTakenScale), so a tank lasts longer and a glass build less. Its health is
// hitsToKill of the reference's blow (plus hpPerLevel × the reference's level), so a damage build fells it sooner.
// Distance from the Ember Refuge adds `torment` on top of a beast's blows ([ring, multiplier], interpolated, `tormentPast`
// more a ring past the last row); its health keeps the regional ramp (game.ts beastRegionalThreat). `version` stamps tuned
// combatants (beastTuningVersion, gateTuningVersion) so a beast saved under the old tuning re-tunes when it is restored.
// Beast endurance (Tim, 2026-11-29, after release 1114: "tanks should stand out more"; "it should still be a 2–3 minute fight where
// you have to dodge... they should have enough health to soak up damage for a little while. If you can pound them down quickly that's
// fine"): the average build is half damage, a quarter Vigor and a quarter Resolve (an even third put its guard near the cap, so a
// tank's extra defence barely showed), so a tank (two thirds Vigor, a third Resolve, heavier armour) has about twice its toughness
// and takes about twice the blows; `lethality` keeps the average at three heavy blows. `endurance` multiplies every beast's health
// (world beasts, the Questing Beast, the Stalker, the room and lair beasts, the Stillworks finale) so the average build needs about
// 90 s of standing and swinging (2–3 minutes with dodging). `version` 3 re-tunes beasts saved before; `gateVersion` stamps the Gate
// Revenant and its Wardens, whose tuning (gateTuningVersion 2) this does not change.
// Beast trim (Tim, 2026-11-30, after release 1120: "Their health is too high — take it down by about a third"; "The world bosses can
// hit slightly harder, about 10% harder"; "monster damage is good"): `endurance` 4 → 8/3, a third off every beast's health with their
// relative toughness kept; `force` multiplies every beast's blow (beastProfileVitals, pentagonArenaVitals: the world beasts, the
// Questing Beast, the Stalker, the room and lair beasts, the Stillworks finale), never an ordinary monster's or an elite's, and never
// the Gate Revenant's or its Wardens'. `lethality` stays the measure the Stillworks' row factors are read against. `version` 5
// re-tunes beasts saved before, keeping their wounds as a share (game.ts retuneRestored).
export const BEAST_THREAT = Object.freeze({
  version: 5, gateVersion: 2,
  // Measured with game.ts characterStats on half Might, a quarter Vigor and a quarter Resolve, Iron Fists and stage gear: a fresh
  // Wayfarer (its blow at BEAST_BASELINE.starterHit, the floor the beasts read before);
  // level 10, rare gear (power 12, armour 10); level 25, epic (30, 30); level 60, relic (69, 69, Aperture tier 19); level 100 (109, 100).
  // Full-build health (Tim, 2026-11-29, after release 1119): `strike` (the sixth column) is what beast health is built from (in place of
  // `hit`, the weapon's own blow, which the Gate Revenant still reads): one blow's worth of an AVERAGE FULL build's sustained damage
  // (weapon, tool, two spells and an Aperture skill, the stage's Lattice and glyphs, half the points in the weapon's stat), measured
  // as the mean over Might, Finesse and Focus loadouts, so that build needs about 90 s standing and hitting to fell a beast.
  reference: Object.freeze([[0, 1, 60, .025, 16, 240], [20, 10, 199, .35, 55, 1056], [110, 25, 634, .61, 197, 4770], [460, 60, 2116, .723, 646, 17500], [900, 100, 3774, .754, 1178, 35300]]),
  lethality: 1.35, endurance: 8 / 3, force: 1.1, // beast trim (2026-11-30): endurance 4 → 8/3 (health ×2/3); force: blows ×1.1
  torment: Object.freeze([[0, 1], [100, 1], [150, 1.5], [190, 1.7], [300, 2.2], [500, 3], [1000, 4.5]]), tormentPast: .003,
  // Beast endurance: a beast's health takes its own, gentler tier by ring (it took the regional ramp, x19 by ring 190 and x100 by 1000:
  // a 90 s fight at home would have been half an hour at ring 190). [ring, multiplier], `healthPast` more a ring past the last row.
  health: Object.freeze([[0, 1], [100, 1], [150, 1.2], [190, 1.3], [300, 1.5], [500, 1.8], [1000, 2.4]]), healthPast: .001,
});
// Every stat point the Wayfarer has earned: the unspent ones and every point above 1 in each stat (as interactions.ts retrainStats
// counts them back). Levels and attuned relics are the only sources, and spending or retraining never changes the sum.
export function statPointTotal(save) {
  let n = Math.max(0, Math.floor(Number(save?.statPoints) || 0));
  for (const v of Object.values(save?.stats || {})) n += Math.max(0, Math.floor(Number(v) || 1) - 1);
  return n;
}
// The average build at `points` (BEAST_THREAT.reference): { points, level, hp, guard, hit, toughness }.
export function beastThreatReference(points) {
  const R = BEAST_THREAT.reference, p = Math.max(0, Number(points) || 0), last = R.length - 1;
  let i = 1; while (i < last && p > R[i][0]) i++;
  const a = R[i - 1], b = R[i], t = (p - a[0]) / (b[0] - a[0]), past = p > b[0], at = (k) => a[k] + (b[k] - a[k]) * t;
  const guard = reductionGuard(past ? b[3] : at(3)), hp = at(2);
  return { points: p, level: Math.max(1, at(1)), hp, guard, hit: at(4), strike: at(5), toughness: hp / (1 - guard) };
}
// The Torment tier of a ring (its distance from the Ember Refuge, world.ts regionalThreat).
export function beastTorment(ring, T = BEAST_THREAT.torment, past = BEAST_THREAT.tormentPast) {
  const r = Math.max(0, Number(ring) || 0), last = T[T.length - 1];
  if (r >= last[0]) return last[1] + past * (r - last[0]);
  for (let i = 1; i < T.length; i++) if (r <= T[i][0]) { const [a, x] = T[i - 1], [b, y] = T[i]; return x + (y - x) * (r - a) / (b - a); }
  return 1;
}
// Beast endurance: the ring's tier on a beast's health (BEAST_THREAT.health).
export const beastHealthTier = (ring) => beastTorment(ring, BEAST_THREAT.health, BEAST_THREAT.healthPast);
// The Threat Sigil (Tim, 2026-11-26: "you can just make the whole world a threat"): an opt-in difficulty dial set at any
// Wayglass, steps 0 to `max`, 0 by default. Each step: foes deal `damage` more (game.ts damageTakenScale) and carry `health`
// more (Game.applyThreatSigil), for `loot` more gear drops (a second roll on its own seeded `stream`) and `aperture` more
// Aperture (interactions.ts gainAperture). It holds for the whole world while set and can be changed at any Wayglass;
// difficulty otherwise stays tied to distance, and Aperture never drives it. save.threatSigil { step, carry } (additive,
// normalised by ensureThreatSigil in freshSave and migrateSave; `carry` holds the part of an Aperture point not yet paid).
// `watched` (the Watcher's arc, step 7: the Lid Comes Down): the top step once the Watcher has been felled (threatMax).
export const THREAT_SIGIL = Object.freeze({ max: 10, watched: 15, damage: .1, health: .15, loot: .1, aperture: .1, stream: "threat-sigil:loot:v1",
  messages: Object.freeze({ up: "The Threat Sigil burns brighter", down: "The Threat Sigil dims", top: "The Threat Sigil burns as bright as it can.", off: "The Threat Sigil is dark.", away: "The Threat Sigil is set at a Wayglass: stand beside one." }) });
// The Threat Sigil's top step on this journey: `max`, or `watched` once the Watcher has fallen.
export const threatMax = (save) => (watcherFellings(save) > 0 ? THREAT_SIGIL.watched : THREAT_SIGIL.max);
export const threatStep = (save) => Math.max(0, Math.min(threatMax(save), Math.floor(Number(save?.threatSigil?.step) || 0)));
export function ensureThreatSigil(save) {
  const t = save.threatSigil && typeof save.threatSigil === "object" && !Array.isArray(save.threatSigil) ? save.threatSigil : (save.threatSigil = {});
  t.step = threatStep(save); const c = Number(t.carry); t.carry = Number.isFinite(c) && c > 0 ? Math.min(.999, c) : 0;
  return t;
}
export function stageOneBeastReference(save, ref) {
  if (apertureTier(save?.perception?.aperture || 0) < STAGES.freezeTier) return ref;
  const k = listenerKills(save); let c = ensureBeastCeiling(save);
  if (!c || (k >= STAGES.thawKills && (c.kills ?? -1) < k)) c = save.beastCeiling = measure(ref, k);
  const held = { ...ref, ...Object.fromEntries(FIELDS.map((f) => [f, Math.min(ref[f], c[f])])) }, live = Number(ref.guard) || 0;
  if (c.guard >= BEAST_GUARD_HOLD.oldCap && live > held.guard) held.guard = live;
  held.guard = reductionGuard(held.guard); // defence pack: the same ceiling as every hit (DAMAGE_REDUCTION.cap)
  // Beast Torment: the stat-point total is held with the rest. A measure taken before it was recorded takes today's total once
  // (the hold on it starts now: points earned before cannot be told apart from points earned since).
  if (Number.isFinite(ref.points)) { if (!Number.isFinite(c.points)) c.points = ref.points; held.points = Math.min(ref.points, c.points); }
  return held;
}
// A Listener just fell (game.ts): from the `thawKills`-th kill, the beasts catch up to the Wayfarer as they stand now.
// `ref` is the unheld reference (world-beasts.ts liveBeastReference).
export function beastCatchUp(save, ref) {
  const k = listenerKills(save);
  if (apertureTier(save?.perception?.aperture || 0) < STAGES.freezeTier || k < STAGES.thawKills) return false;
  save.beastCeiling = measure(ref, k); return true;
}
