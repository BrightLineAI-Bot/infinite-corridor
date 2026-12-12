// The Cripple kit's two spells (Tim, 2026-11-29; the kit's step 2): Cripple Vortex and Kneecapper. Both scale with Finesse
// (stamina): their power is game.ts spellPower(spell, "stamina"), the spell formula with Finesse in Focus's place, so a Finesse
// build casts them as hard as a Focus build casts Cinder Dart. Both are free to cast, like the other spells (Tim 2026-11-29): a cooldown only. `stamina` stays as a hook (0).
//
// Cripple Vortex: a cast aura round the Wayfarer that moves with her for `duration` seconds. A recast while it runs refreshes it
// to the full duration (the light-weaving loop: its cooldown is shorter than its duration on purpose).
//   - Foes inside deal up to `cut` less damage, linear in their Cripple stacks: the full cut at that foe's stack cap. The cut is
//     a term of the skill layer of game.ts DAMAGE_LAYERS (damageTakenScale's `foeCut`), so it is summed with Veil Guard and the
//     other skill guards under `skillCap`, and the `floor` still holds: it never takes the reductions past their caps.
//   - The Wayfarer heals `leech` of the Cripple damage that ticks on foes inside (whatever laid it), at most `healCap` of her
//     maximum health in any one second (its own budget, beside the hit-heal budget of tesseracts.ts).
//   - Every `trickle.every` seconds it pulses (spell-cast.ts vortexPulse): a spell blow of `blow` of the cast's power on each foe
//     inside, which lays `trickle.stacks` Cripple stack on it (at most `trickle.foes` foes), its strength `perStack` of the
//     cast's power: one stack at a time where Kneecapper lays six. The pulse is an ordinary spell effect, so the spell's glyphs
//     ride on it (2026-12-05; before, the aura laid stacks and no glyph touched them).
// Kneecapper: a ball of crippling energy lobbed in a short arc (`arc` tiles high at its peak) to the lock, else the nearest foe
// in reach, else `reach` tiles ahead. It flies over foes and bursts where it lands (or on a wall): one blow of the cast's power
// in `radius`, and an intense Cripple, `stacks` stacks at once (over half the ordinary cap of 10, a boss's whole cap of 6) at
// `perStack` of the cast's power a stack. Its numbers are set so a cast and its DPS match Cinder Dart at equal level and stat
// (tests/cripple-spells.test.ts measures both in the combat harness).
//
// The tables are data; game.ts runs them (castCrippleVortex, tickCrippleVortex, vortexCut, castKneecapper), items.ts SPELLS
// takes their cooldowns and text, combat-visuals.ts draws (drawCrippleSpells), main.ts shows the cards. The aura is one small
// record (game.crippleVortex), saved in playerRuntime.crippleVortex for exact resume; nothing is allocated per frame, and the
// drawing is a fixed number of strokes and motes.
import { crippleCap, crippleStacks } from "./cripple.js?v=r1262-3a1d02e150f8";

export const CRIPPLE_VORTEX = Object.freeze({
  v: 1, id: "cripple-vortex", name: "Cripple Vortex",
  cooldown: 9, // seconds
  duration: 12, // seconds the aura lasts (a recast refreshes it)
  radius: 2.6, // tiles round the Wayfarer
  stamina: 0, // free, like the other spells (Tim 2026-11-29): a cooldown only; Essence Walk casts a recovering spell for stamina
  damage: 7, // its base power (as a spell's damage), for the strength of the stacks it lays
  cut: .05, // the most a foe inside deals less, at its stack cap (linear below)
  leech: .2, // share of the Cripple damage ticking on foes inside that heals the Wayfarer
  healCap: .02, // at most this share of maximum health a second
  // The trickle (spell fixes, Tim 2026-12-05: "route its hits through the normal spell blow"; boost: `every` 2 -> 1 s): every
  // `every` s the aura pulses, one spell blow (a short effect, game.ts updateEffects, so every on-hit glyph, Echo and Leech
  // ride on it) of `blow` of the cast's power on each foe inside that lays `stacks` Cripple on at most `foes` of them. The
  // spell's cooldown multipliers (Swift, Heavy, the Pairing, armor) scale `every` as they scale a cooldown, kept within
  // [`min`, `max`] s. `life`: how long a pulse's ring shows; `echoGap`: s after it that an Echo's pulse follows.
  trickle: Object.freeze({ every: 1, stacks: 1, foes: 16, min: .25, max: 4, life: .2, echoGap: .25 }),
  perStack: .075, // strength of each stack it lays: this share of the cast's power, a tick (.025 before the 2026-12-05 boost)
  blow: .1, // each pulse's blow: this share of the cast's power
  maxPower: 1e4, // a bound on a saved strength
  text: "An aura of rot turns round you for 12 s and goes where you go. Every second it pulses, striking foes inside and laying a stack of Cripple on each; they deal up to 5% less damage the more Cripple stacks they carry, and you heal from the Cripple damage ticking on them (at most 2% of your health a second). Glyphs ride on its pulses; Swift quickens them, Heavy slows them. Cast again to renew it.",
  // The look: a soft violet-green swirl on the ground. `arms` turning strokes and `motes` drifting points, fixed counts.
  look: Object.freeze({ arms: 3, motes: 8, spin: .9, ring: "#9b6ad0", glow: "#a6ec5c", deep: "#3a1660", floorWeight: 1.6 }),
});
export const KNEECAPPER = Object.freeze({
  id: "kneecapper", name: "Kneecapper",
  cooldown: 2.5, // seconds, Cinder Dart's
  stamina: 0, // free, like the other spells (Tim 2026-11-29)
  damage: 7, // base power, Cinder Dart's (the blast is one blow of it)
  radius: 1.1, // the blast's radius, tiles
  reach: 6, // how far it is lobbed at most
  speed: 9, // tiles a second over the ground
  arc: .9, // tiles high at the top of its arc
  minFlight: .22, // seconds in the air at least (a foe at its feet)
  stacks: 6, // Cripple stacks laid at once on each foe in the blast
  perStack: .038, // each stack's strength: this share of the cast's power, a tick
  blastLife: .32,
  text: "Lob a ball of crippling energy in a short arc. It flies over foes and bursts where it lands, striking everything near and laying an intense Cripple: six stacks at once.",
  look: Object.freeze({ core: "#e6ff9c", glow: "#a6ec5c", shell: "#5b2a8a", deep: "#2c0c45" }),
});
// Parity (Tim: "the Cripple kit must keep up with Might and the other builds"): the band the tests hold Kneecapper to against
// Cinder Dart, per cast (fresh foe, its whole Cripple run) and in DPS (casting on cooldown on one foe).
export const CRIPPLE_SPELL_PARITY = Object.freeze({ low: .85, high: 1.2, seconds: 20 });

const num = (v, lo, hi, d = 0) => { const n = Number(v); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d; };
const plain = (v) => !!v && typeof v === "object" && !Array.isArray(v);

// The share of a foe's blows the aura takes off: `cut` × its stacks / its cap (0 to `cut`).
export function vortexFoeCut(e, cls = null) {
  const n = crippleStacks(e); if (!(n > 0)) return 0;
  return CRIPPLE_VORTEX.cut * Math.min(1, n / crippleCap(cls));
}
// Whether the foe stands inside the aura centred on (cx, cy).
export function inVortex(e, cx, cy, radius = CRIPPLE_VORTEX.radius) {
  if (!e || e.dead || !Number.isFinite(e.x) || !Number.isFinite(e.y)) return false;
  const dx = e.x + .5 - cx, dy = e.y + .45 - cy; return dx * dx + dy * dy <= radius * radius;
}
// The aura's record made sound (null when it holds nothing). { v, left, dur, trickle, power, radius, healSec, healGiven }.
export function normalizeVortex(r) {
  if (!plain(r) || r.v !== CRIPPLE_VORTEX.v) return null;
  const V = CRIPPLE_VORTEX, dur = num(r.dur, 0, V.duration * 4, V.duration), left = num(r.left, 0, dur);
  if (!(left > 0)) return null;
  const every = r.every === undefined ? null : num(r.every, V.trickle.min, V.trickle.max, V.trickle.every); // a record from before 2026-12-05 has none: the table's
  return { ...r, v: V.v, left, dur, trickle: num(r.trickle, 0, every ?? V.trickle.max, V.trickle.every), power: num(r.power, 0, V.maxPower), radius: num(r.radius, .5, V.radius * 3, V.radius), ...(every === null ? {} : { every }) };
}
// The trickle's period for a cast whose cooldown multipliers come to `cdScale` (game.ts spellCooldownFor over the table's).
export const vortexEvery = (cdScale) => num(CRIPPLE_VORTEX.trickle.every * (Number.isFinite(Number(cdScale)) ? Number(cdScale) : 1), CRIPPLE_VORTEX.trickle.min, CRIPPLE_VORTEX.trickle.max, CRIPPLE_VORTEX.trickle.every);
// A pulse's blow for a record whose stacks are `power` strong, pulsing `every` s apart (both are shares of the same cast's power;
// the stacks carry the pulses' tempo, game.ts castCrippleVortex, which the blow does not: quicker pulses already strike more).
export const vortexBlow = (power, every = CRIPPLE_VORTEX.trickle.every) => Math.max(0, Number(power) || 0) * (Number(every) > 0 ? every / CRIPPLE_VORTEX.trickle.every : 1) * CRIPPLE_VORTEX.blow / CRIPPLE_VORTEX.perStack;
export const savedVortex = (r) => { const n = normalizeVortex(r); if (!n) return null; const { healSec, healGiven, ...keep } = n; return keep; }; // the per-second heal budget is not saved
// The Wayfarer's heal now: `leech` of the Cripple `dealt` inside, within what this second's budget has left. Updates the budget.
export function vortexHeal(r, dealt, maxHp, now) {
  if (!r || !(dealt > 0) || !(maxHp > 0)) return 0;
  const sec = Math.floor((Number(now) || 0) / 1000); if (r.healSec !== sec) { r.healSec = sec; r.healGiven = 0; }
  const n = Math.min(dealt * CRIPPLE_VORTEX.leech, maxHp * CRIPPLE_VORTEX.healCap - (r.healGiven || 0)); if (!(n > 0)) return 0;
  r.healGiven = (r.healGiven || 0) + n; return n;
}
// Kneecapper's flight: how long it takes to land `dist` tiles away, and its height `k` of the way (0..1).
export const kneecapFlight = (dist) => Math.max(KNEECAPPER.minFlight, Math.max(0, Number(dist) || 0) / KNEECAPPER.speed);
export const kneecapHeight = (k) => { const q = num(k, 0, 1); return 4 * KNEECAPPER.arc * q * (1 - q); };

// ---------------------------------------------------------------- drawing (both views: Close View lays it on its floor)
const PT = { x: 0, y: 0 };
// The aura, the ball in flight (its shadow on the ground, the ball over it; in Close View a lifted card) and the bursts.
export function drawCrippleSpells(ctx, game, toScreen, s, t, capture = null) {
  const r = game.crippleVortex, still = !!(game.presentation?.reduceMotion || game.presentation?.safeMode), low = game.presentation?.effectiveQuality === "low";
  ctx.save(); try {
    if (r && r.left > 0 && game.player) drawVortex(ctx, game.player, r, toScreen, s, t, still, low, !!capture);
    for (const p of game.projectiles) if (p.kneecap && !p.dead) drawKneecapShot(ctx, p, toScreen, s, t, still, capture);
    for (const fx of game.effects) if (fx.kneecap && fx.life > 0) drawKneecapBurst(ctx, fx, toScreen, s, still); else if (fx.vortexPulse && fx.life > 0 && !(fx.delay > 0)) drawVortexPulse(ctx, fx, toScreen, s, still);
  } finally { ctx.restore(); }
}
// `floor`: Close View, where it lies on the lit, textured floor and is drawn bolder (`floorWeight`) to read at the same strength.
function drawVortex(ctx, pl, r, toScreen, s, t, still, low, floor = false) {
  const V = CRIPPLE_VORTEX, L = V.look, k = floor ? L.floorWeight : 1; PT.x = pl.x + .5; PT.y = pl.y + .45; const [x, y] = toScreen(PT), R = (r.radius || V.radius) * s;
  const fade = Math.min(1, r.left / 1.2, (r.dur - r.left) / .25 + .2), spin = still ? 0 : t * L.spin;
  ctx.globalAlpha = Math.min(1, .16 * k) * fade; ctx.fillStyle = L.deep; ctx.beginPath(); ctx.arc(x, y, R, 0, 7); ctx.fill();
  ctx.globalAlpha = Math.min(1, .7 * k) * fade; ctx.strokeStyle = L.ring; ctx.lineWidth = Math.max(1.5, s * .05 * k); ctx.beginPath(); ctx.arc(x, y, R, 0, 7); ctx.stroke();
  ctx.globalAlpha = Math.min(1, .55 * k) * fade; ctx.strokeStyle = L.glow; ctx.lineWidth = Math.max(1, s * .035 * k);
  for (let k = 0; k < L.arms; k++) { ctx.beginPath(); const a0 = spin + k * Math.PI * 2 / L.arms; for (let i = 0; i <= 10; i++) { const q = i / 10, a = a0 + q * 2.2, rr = R * (.35 + .6 * q); i ? ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr) : ctx.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } ctx.stroke(); }
  if (!low) { ctx.fillStyle = L.glow; for (let i = 0; i < L.motes; i++) { const a = -spin * 1.4 + i * Math.PI * 2 / L.motes, rr = R * (.55 + .35 * Math.sin(i * 1.7 + (still ? 0 : t * 1.3))); ctx.globalAlpha = .6 * fade; ctx.beginPath(); ctx.arc(x + Math.cos(a) * rr, y + Math.sin(a) * rr, Math.max(1.2, s * .045), 0, 7); ctx.fill(); } }
  ctx.globalAlpha = 1;
}
// A pulse of the aura (2026-12-05): a violet ring that swells out to the aura's edge and fades.
function drawVortexPulse(ctx, fx, toScreen, s, still) {
  const L = CRIPPLE_VORTEX.look, k = 1 - Math.max(0, fx.life) / CRIPPLE_VORTEX.trickle.life; PT.x = fx.x; PT.y = fx.y; const [x, y] = toScreen(PT), R = fx.radius * s * (still ? 1 : .55 + .45 * k);
  ctx.globalAlpha = (fx.echo ? .35 : .6) * (1 - k); ctx.strokeStyle = L.glow; ctx.lineWidth = Math.max(1.5, s * .06); ctx.beginPath(); ctx.arc(x, y, R, 0, 7); ctx.stroke();
  ctx.globalAlpha = 1;
}
function drawBall(ctx, x, y, s, t, still) {
  const L = KNEECAPPER.look, r = s * .17, w = still ? 1 : 1 + .1 * Math.sin(t * 20);
  ctx.globalAlpha = .45; ctx.fillStyle = L.glow; ctx.beginPath(); ctx.arc(x, y, r * 1.9 * w, 0, 7); ctx.fill();
  ctx.globalAlpha = 1; ctx.fillStyle = L.shell; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  ctx.fillStyle = L.core; ctx.beginPath(); ctx.arc(x - r * .25, y - r * .25, r * .45, 0, 7); ctx.fill();
}
function drawKneecapShot(ctx, p, toScreen, s, t, still, capture) {
  const span = Number(p.lobSpan) || ((Number(p.age) || 0) + Math.max(0, Number(p.life) || 0)) || 1, k = (Number(p.age) || 0) / span, h = kneecapHeight(k);
  PT.x = p.x; PT.y = p.y; const [x, y] = toScreen(PT);
  ctx.globalAlpha = .35; ctx.fillStyle = KNEECAPPER.look.deep; ctx.beginPath(); ctx.ellipse(x, y, s * .2, s * .08, 0, 0, 7); ctx.fill(); ctx.globalAlpha = 1; // its shadow on the ground
  const captured = capture?.captureActor?.({ source: p, x: p.x, y: p.y, lift: h, height: .5, draw: (c, unit) => drawBall(c, p.x * unit, p.y * unit, unit, t, still), sample: () => null });
  if (!captured) drawBall(ctx, x, y - h * s, s, t, still); // Standard View: over its shadow by its arc's height
}
function drawKneecapBurst(ctx, fx, toScreen, s, still) {
  const L = KNEECAPPER.look, k = 1 - Math.max(0, fx.life) / KNEECAPPER.blastLife; PT.x = fx.x; PT.y = fx.y; const [x, y] = toScreen(PT), R = fx.radius * s * (still ? 1 : .45 + .65 * k);
  ctx.globalAlpha = .55 * (1 - k); ctx.fillStyle = L.shell; ctx.beginPath(); ctx.arc(x, y, R, 0, 7); ctx.fill();
  ctx.globalAlpha = .45 * (1 - k); ctx.fillStyle = L.glow; ctx.beginPath(); ctx.arc(x, y, R * .55, 0, 7); ctx.fill(); // the bright heart of the burst
  ctx.globalAlpha = .9 * (1 - k); ctx.strokeStyle = L.glow; ctx.lineWidth = Math.max(2, s * .07); ctx.beginPath(); ctx.arc(x, y, R, 0, 7); ctx.stroke();
  ctx.lineWidth = Math.max(1, s * .04); ctx.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + .3; ctx.moveTo(x + Math.cos(a) * R * .35, y + Math.sin(a) * R * .35); ctx.lineTo(x + Math.cos(a) * R * .9, y + Math.sin(a) * R * .9); } ctx.stroke();
  ctx.globalAlpha = 1;
}
