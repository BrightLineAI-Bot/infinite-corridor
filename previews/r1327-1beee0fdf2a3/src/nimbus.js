// The Nimbus (Tim, 2026-12-18: "There's a new passive called the Nimbus. You just get to ride around on the nimbus. It makes your
// dodges faster and travel farther. It increases your movement speed also."). A Transit Lattice passive (key `field:nimbus`, held in
// save.lattice.passives like every field passive: no new save record), in the Lattice's General group. Release 515 made the Lattice
// the home of "the passives that modify the Dodge" (Tim's words then); Relay Step, the other plain speed passive, is a Far Gate boon
// and adds to characterStats' moveSpeed, which is where the Nimbus's speed goes too.
//
// Rules and numbers (all in NIMBUS; game.ts reads them):
//   - speed: `move` is added to characterStats' moveSpeed while the passive is held (everywhere, as Relay Step's boon is), but it
//     never lifts the movement bonuses past `moveCeiling` (the Bender's Gourd's Slipstream ceiling): at or over it, it adds nothing.
//   - dodges: a dodge begun while she rides the cloud (nimbusRiding: on her own feet, not sailing, swimming, diving, gliding, lifted
//     by the drone, mounted, on the Strider Rig, in the robot or under the ground) lasts `dodge.ms` (the Wayfarer's dodge is 260 ms)
//     at `dodge.speed` x the dodge's pace, so it is quicker and goes farther. Its stamina cost, i-frames (420 ms) and every refusal
//     rule are the dodge's own, unchanged; the infinite dodge stays infinite. Other dodges (the Strider Rig's burst, a mount's dash,
//     the skiff's oar burst, the submersible's dive) are untouched.
//   - exact resume: the flag `player.nimbusDodge` (saved as playerRuntime.nimbusDodge only while a Nimbus dodge runs) keeps a dodge
//     resumed mid-flight on its own pace and length.
// The look (nimbus-view.ts): a low pale storm-grey cloud under her feet that drifts, trails wisps when she moves and puffs on a
// dodge. The pools here are presentation only (never saved), made once and reused; nothing is allocated per frame.
import { latticePassives } from "./transit-lattice.js?v=r1327-1beee0fdf2a3";
import { aboard } from "./boats.js?v=r1327-1beee0fdf2a3";
import { striderRiding } from "./strider-rig.js?v=r1327-1beee0fdf2a3";

const f = Object.freeze;
export const NIMBUS_BASE_DODGE = f({ ms: 260, speed: 4.8 }); // combat.ts dodge and game.ts movement, restated for the text and tests
export const NIMBUS = f({
  id: "nimbus", key: "field:nimbus", name: "The Nimbus",
  // Where it is found (the progression table's row reads this): a Transit Lattice pick, open once the Lattice is (Infinite III and
  // one Listener felled), in either mode. No new acquisition system.
  unlock: f({ via: "lattice", how: "A Transit Lattice pick: Infinite III and one Listener felled", v1: "Drawn in once the Lattice opens" }),
  move: .12, // +12% movement speed (Relay Step is +5%, Quickening +12% at rank 0, a Fleet Hand margin +20%)
  moveCeiling: .6, // its part never lifts the movement bonuses past this (benders-gourd.ts slipstream.ceiling)
  dodge: f({ ms: 215, speed: 1.45 }), // 17% quicker, 1.2x as far (and its +12% carries it farther still)
  // The look, in tiles (a tile = 1) and seconds. `hover`: she stands this high on it; `bob` its slow rise and fall (`bobHz`).
  // Wisps: shed behind her feet every `wisp.every` s while she moves faster than `wisp.minSpeed` tiles a second, each living
  // `wisp.life` s. Puffs: `puff.n` thrown out round her feet as a dodge begins, each living `puff.life` s. Pools: `wisp.pool` and
  // `puff.pool`; the quality tiers draw fewer (`tiers`). Reduced motion and safe mode: a still cloud, no wisps, no puffs.
  look: f({
    hover: .16, bob: .022, bobHz: .55, drift: .35, width: .5, depth: .22, thick: .17,
    wisp: f({ pool: 8, every: .07, life: .5, minSpeed: .6, size: .13, grow: 1.6, back: .2 }),
    puff: f({ pool: 6, n: 6, life: .36, size: .12, spread: 1.7 }),
    tiers: f({ low: f({ wisps: 3, puffs: 3, every: .14 }), balanced: f({ wisps: 6, puffs: 4, every: .09 }), full: f({ wisps: 8, puffs: 6, every: .07 }) }),
    flicker: f({ every: 2.6, len: .12 }), // the faint inner lightning: a short flicker once in a while (none under reduced motion)
    colors: f({ belly: "#5d6a82", shade: "#8391a8", body: "#a9b5c6", lit: "#d2dae6", rim: "#eef3f9", sheen: "#8fb1de", spark: "#d6e6ff", shadow: "#0a0f18", wisp: "#c9d3e0" }),
    // Close View's models are lit by the scene (and the torch warms them), so they take a darker slate: the same cloud on screen.
    close: f({ belly: "#46536a", shade: "#68778f", body: "#8593a9", lit: "#a9b5c7", rim: "#c4cedc", wisp: "#9aa7ba" }),
  }),
});
const pct = (v) => Math.round(v * 100);
// The Arcanum's and the How-to's text (lattice-fields.ts FIELD_PASSIVES.nimbus reads it), its numbers from the table.
export function nimbusText() {
  const D = NIMBUS.dodge, far = D.speed * D.ms / NIMBUS_BASE_DODGE.ms;
  return `A low cloud bears you: where the Corridor thins to vapour, a Wayfarer in another history learned to stand on it. You move ${pct(NIMBUS.move)}% faster (never past +${pct(NIMBUS.moveCeiling)}% in all). Riding it, your dodges take ${D.ms / 1000} s, not ${NIMBUS_BASE_DODGE.ms / 1000} s, and go ${pct(far - 1)}% farther, more with its speed; their stamina and guard are unchanged. You step off it to sail, swim, glide, ride a mount, the Strider Rig or the robot; its speed still counts there, as Relay Step's does.`;}

export const nimbusHeld = (save) => latticePassives(save).includes(NIMBUS.key);
// Its part of the movement bonus, given the rest of it (`base`): `move`, cut so the sum stays at or under `moveCeiling`.
export function nimbusMove(save, base) {
  if (!nimbusHeld(save)) return 0;
  const b = Number(base) || 0; return Math.max(0, Math.min(NIMBUS.move, NIMBUS.moveCeiling - b));
}
// Is she riding the cloud now (on her own feet, nothing else carrying her)?
export function nimbusRiding(game) {
  const s = game?.save, p = game?.player; if (!s || !p || !nimbusHeld(s) || !(Number(p.hp) > 0)) return false;
  if ((game.area === "overworld" && aboard(s)) || striderRiding(s) || game.mountRide?.() || game.mechUp?.() || game.droneUp?.()) return false;
  if (game.glide || game.droneLift || game.swimming === true || game.map?.underwater || game.beastPass?.dive) return false;
  return true;
}
// The dodge's length (ms) and pace for one begun now.
export const nimbusDodgeMs = (riding) => (riding ? NIMBUS.dodge.ms : NIMBUS_BASE_DODGE.ms);
export const nimbusDodgeScale = (p, now) => (p?.nimbusDodge === true && now < (Number(p.dodgeUntil) || 0) ? NIMBUS.dodge.speed : 1);

// ---------------------------------------------------------------- the look's pools (presentation only)
const quiet = (game) => !!(game?.presentation?.reduceMotion || game?.presentation?.safeMode);
export const nimbusTier = (game) => { const q = game?.presentation?.effectiveQuality; return NIMBUS.look.tiers[q === "low" ? "low" : q === "balanced" ? "balanced" : "full"]; };
function nimbusState(game) {
  if (game.nimbus) return game.nimbus; const L = NIMBUS.look;
  const rec = () => ({ on: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, max: 1, r: 0, seq: 0 });
  return (game.nimbus = { wisps: Array.from({ length: L.wisp.pool }, rec), puffs: Array.from({ length: L.puff.pool }, rec), every: 0, px: NaN, py: NaN, speed: 0, dx: 0, dy: 1, seq: 0, riding: false, flash: 0, drawLift: L.hover, drawJump: 0, rec: null }); // drawLift, drawJump: noted by renderer.ts as it draws her (tiles); rec: Close View's lifted record (nimbus-view.ts)
}
// Each step: the wisps shed and fade, the puffs spread. Cheap when the passive is not held (nothing exists, or the pools go quiet).
export function tickNimbus(game, dt, now) {
  const K = game.nimbus; if (!K && !nimbusHeld(game?.save)) return;
  const S = nimbusState(game), L = NIMBUS.look, p = game.player, d = Math.max(0, Math.min(.1, Number(dt) || 0)), riding = nimbusRiding(game), still = quiet(game), tier = nimbusTier(game);
  S.riding = riding; S.flash = Math.max(0, S.flash - d);
  const mx = Number.isFinite(S.px) ? p.x - S.px : 0, my = Number.isFinite(S.py) ? p.y - S.py : 0, m = Math.sqrt(mx * mx + my * my); S.px = p.x; S.py = p.y;
  S.speed = d > 0 && m < 2 ? m / d : 0; if (m > 1e-4 && m < 2) { S.dx = mx / m; S.dy = my / m; }
  for (const w of S.wisps) if (w.on) { w.life -= d; w.x += w.vx * d; w.y += w.vy * d; if (w.life <= 0) w.on = false; }
  for (const q of S.puffs) if (q.on) { q.life -= d; q.x += q.vx * d; q.y += q.vy * d; q.vx *= 1 - Math.min(1, 5 * d); q.vy *= 1 - Math.min(1, 5 * d); if (q.life <= 0) q.on = false; }
  if (!riding || still) { S.every = 0; for (const w of S.wisps) w.on = false; if (!riding) for (const q of S.puffs) q.on = false; return; }
  if (S.speed < L.wisp.minSpeed) { S.every = 0; return; }
  if ((S.every -= d) > 0) return; S.every = tier.every;
  let live = 0; for (const w of S.wisps) if (w.on) live++; if (live >= tier.wisps) return;
  let w = null; for (const q of S.wisps) if (!q.on) { w = q; break; } if (!w) return; // bounded: a full pool sheds nothing more
  const side = ((S.seq++ % 3) - 1) * .12;
  w.on = true; w.x = p.x + .5 - S.dx * L.wisp.back - S.dy * side; w.y = p.y + .82 - S.dy * L.wisp.back + S.dx * side; w.vx = -S.dx * .5; w.vy = -S.dy * .5;
  w.life = w.max = L.wisp.life; w.r = L.wisp.size; w.seq = S.seq;
}
// A dodge begun on the cloud: a ring of puffs where she left (none under reduced motion or safe mode).
export function nimbusDodgePuff(game, dx = 0, dy = 1) {
  if (!nimbusRiding(game) || quiet(game)) return 0;
  const S = nimbusState(game), L = NIMBUS.look.puff, p = game.player, n = Math.min(L.n, nimbusTier(game).puffs); let made = 0;
  for (const q of S.puffs) q.on = false;
  for (let i = 0; i < n; i++) { const q = S.puffs[i], a = Math.atan2(-dy, -dx) + (i - (n - 1) / 2) * (Math.PI * 1.3 / Math.max(1, n - 1)), v = L.spread * (.8 + .2 * (i % 2));
    q.on = true; q.x = p.x + .5; q.y = p.y + .82; q.vx = Math.cos(a) * v; q.vy = Math.sin(a) * v * .6; q.life = q.max = L.life; q.r = L.size * (1 + .2 * (i % 3)); q.seq = i; made++; }
  S.flash = .18; return made;
}
// How high she stands (tiles), for both views: the hover and its slow bob (still under reduced motion and safe mode).
export function nimbusLift(game, now) {
  if (!nimbusRiding(game)) return 0;
  const L = NIMBUS.look; return quiet(game) ? L.hover : L.hover + L.bob * Math.sin((Number(now) || 0) / 1000 * Math.PI * 2 * L.bobHz);
}
