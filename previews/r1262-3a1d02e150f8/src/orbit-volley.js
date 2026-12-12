// Orbit Volley (release 487; Tim, 2026-10-27: "a spell that like rotates around the character. And then you hit it again, and
// it sends like a group of balls... at like whatever enemy it is... you can like, press it. And it starts going and then you
// charge it up, and then if you press it again, before... the timer runs out, it sends like a larger ball. If you just let it
// run out, it'll just send a regular ball... if you perfect time it... it does more damage... a series of balls that rotate
// around you, and then you can launch them, and it makes like a vortex swirl in front of you").
//
// The first press gathers orbs round the Wayfarer: `minOrbs` at once, one more every so often up to `maxOrbs` as the charge
// fills over `charge` s. The second press launches them as one ball at the aim (the lock, else auto target, else the way you
// face): `share` of the spell's power grows from 1 to 1 + `chargeBonus` with the charge. Pressed while the orbs glow gold
// (the charge between `perfectFrom` and `charge` s) it is perfect: `perfect` × the power, and a vortex opens where it lands
// (a small Gravity Well, `vortex`). Left alone past `window` s, the orbs go on their own as a plain ball. The ball flies at
// `speed` tiles a second, bursts on the first foe it reaches or at the aim, in `radius` (`bigRadius` when charged).
// Pure numbers and drawing; game.ts runs it (castOrbitVolley, tickOrbit).
export const ORBIT = { minOrbs: 3, maxOrbs: 7, charge: 2.4, perfectFrom: 2.0, window: 3.2, chargeBonus: 1, perfect: 3.5 /* 2.4 before the spell boosts (Tim, 2026-12-05) */, speed: 12, radius: 1.1, bigRadius: 1.6, reach: 7, orbitRadius: 1.15, spin: 3.2, vortex: { radius: 2.2, life: 1.6, pulse: .4, share: .15 } };

// How far the charge has come (0..1) after `held` seconds, and whether that is the perfect moment.
export const orbitCharge = (held) => Math.max(0, Math.min(1, held / ORBIT.charge));
export const orbitPerfect = (held) => held >= ORBIT.perfectFrom && held <= ORBIT.charge;
export const orbitCount = (held) => Math.min(ORBIT.maxOrbs, ORBIT.minOrbs + Math.floor(orbitCharge(held) * (ORBIT.maxOrbs - ORBIT.minOrbs + 1)));
// The launch: { share, radius, perfect } for a press after `held` seconds (null when `timedOut`: the plain ball).
export function orbitLaunch(held, timedOut = false) {
  if (timedOut) return { share: 1, radius: ORBIT.radius, perfect: false };
  const perfect = orbitPerfect(held), k = orbitCharge(held);
  return { share: perfect ? ORBIT.perfect : 1 + ORBIT.chargeBonus * k, radius: k >= .5 ? ORBIT.bigRadius : ORBIT.radius, perfect };
}

// Close View (close-view.ts captureActor; Tim, 2026-12-11: the orbs went round her "on the floor; they should be around waist
// height"): each gathered orb is a native orb circling her at her waist (its sample's `waist: "hero"`, close-view.ts
// CLOSE_VIEW_ORB_WAIST), round her drawn feet, from a fixed pool of slots made once; only its glow stays on the ground under it.
// Standard View draws them as before. Presentation only: the volley's rules never read where an orb is drawn.
const ORB_PALETTE = Object.freeze({ violet: Object.freeze({ [0xb9a6ff]: 0xb48cff }), gold: Object.freeze({ [0xb9a6ff]: 0xffd86a }) });
const ORB_SLOTS = Array.from({ length: ORBIT.maxOrbs }, () => {
  const src = { x: 0, y: 0, r: .12, gold: false }, out = { kind: "nativeOrb", x: 0, y: 0, lift: 0, radius: .12, waist: "hero", phase: 0, pace: 0, paletteMap: ORB_PALETTE.violet, pose: "idle", amount: 0 };
  const spec = { source: src, x: 0, y: 0, lift: 0, height: .5,
    draw: (c, unit) => { c.fillStyle = src.gold ? "#fff1b8" : "#e6d8ff"; c.beginPath(); c.arc(src.x * unit, src.y * unit, src.r * unit, 0, 7); c.fill(); },
    sample: () => { out.x = src.x; out.y = src.y; out.radius = src.r; out.paletteMap = src.gold ? ORB_PALETTE.gold : ORB_PALETTE.violet; return out; } };
  return { src, spec };
});
const ORB_AT = { x: 0, y: 0 };
export function drawOrbit(ctx, game, toScreen, s, t, projection = null) {
  const o = game.orbit, now = game.lastUpdateNow || 0;
  if (o && !o.flight) {
    const held = (now - o.start) / 1000, n = orbitCount(held), gold = orbitPerfect(held), [cx, cy] = toScreen({ x: game.player.x + .5, y: game.player.y + .45 }), R = ORBIT.orbitRadius * s;
    if (typeof projection?.captureActor === "function") for (let i = 0; i < n && i < ORB_SLOTS.length; i++) { // Close View: round her at her waist
      const a = t * ORBIT.spin + i * Math.PI * 2 / n, { src, spec } = ORB_SLOTS[i];
      src.x = spec.x = game.player.x + .5 + Math.cos(a) * ORBIT.orbitRadius; src.y = spec.y = game.player.y + .75 + Math.sin(a) * ORBIT.orbitRadius; src.r = .12 + .05 * orbitCharge(held); src.gold = gold;
      const held3d = projection.captureActor(spec); ORB_AT.x = src.x; ORB_AT.y = src.y; const [x, y] = toScreen(ORB_AT), r = src.r * s;
      ctx.fillStyle = gold ? (held3d ? "#ffd86a33" : "#ffd86a55") : held3d ? "#b48cff2a" : "#b48cff44"; ctx.beginPath(); ctx.arc(x, y, r * 2, 0, 7); ctx.fill(); // its glow on the ground
      if (!held3d) { ctx.fillStyle = gold ? "#fff1b8" : "#e6d8ff"; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); } // not taken: drawn on the ground as before
    }
    else for (let i = 0; i < n; i++) { const a = t * ORBIT.spin + i * Math.PI * 2 / n, x = cx + Math.cos(a) * R, y = cy + Math.sin(a) * R * .7, r = s * (.12 + .05 * orbitCharge(held));
      ctx.fillStyle = gold ? "#ffd86a55" : "#b48cff44"; ctx.beginPath(); ctx.arc(x, y, r * 2, 0, 7); ctx.fill();
      ctx.fillStyle = gold ? "#fff1b8" : "#e6d8ff"; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); }
    const left = Math.max(0, ORBIT.window - held) / ORBIT.window; ctx.strokeStyle = gold ? "#ffd86a" : "#b48cff88"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx, cy, R * 1.35, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * left); ctx.stroke(); // the time left
  }
  const f = o?.flight;
  if (f && projection?.orbit !== f) { const [x, y] = toScreen(f), r = s * (f.radius > ORBIT.radius ? .32 : .22); ctx.fillStyle = f.perfect ? "#ffd86a66" : "#b48cff55"; ctx.beginPath(); ctx.arc(x, y, r * 2, 0, 7); ctx.fill(); ctx.fillStyle = f.perfect ? "#fff1b8" : "#efe6ff"; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); }
}
