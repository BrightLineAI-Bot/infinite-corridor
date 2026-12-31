// The Stormwheel's shared pose (both views read it: stormwheel-render.ts and close-view-beast-stormwheel.ts, so they agree). From the
// creature's pose contract (stormwheel-moves.ts) it lays the ring of cloud (24 puffs on a turning ring round the eye), the Hailheart over
// the eye and its six hailstones, in tiles: x and y on the ground (tile centres), z up. Presentation only: no timing, damage or reach is
// read here. One record per caller, made once (createStormwheelPose); a frame writes into it and allocates nothing.
import { STORMWHEEL, STORMWHEEL_CAPS } from "./stormwheel.js?v=r1557-6197d377ab1a";
import { hailAt, hailBroken } from "./stormwheel-moves.js?v=r1557-6197d377ab1a";

const TAU = Math.PI * 2, U = STORMWHEEL;
// The form (tiles): the cloud ring's height (`cloudZ`), each puff's radius (`puff`, more or less by `puffVar`), the ring drawn in by
// `tighten` of its radius once The Eye Closes; the heart's radius (`heart`) and its float over its altitude (`lift`); a hailstone `hail`.
// 2026-12-28 rework: the heart a little larger (.62 to .72: the first design's gem, cut in more detail), bigger hailstones; `arcs` hailstones (of six) lit by an arc of lightning from the core at
// once, re-chosen `arcRate` times a second; `glow` puffs (of the ring's) lit from inside by lightning at once, `glowRate` a second.
export const STORMWHEEL_FORM = Object.freeze({ cloudZ: 3.4, puff: 1.25, puffVar: .45, tighten: .3, heart: .72, lift: 1, hail: .27, bob: .18, arcs: 2, arcRate: 6, glow: 2, glowRate: 1.6 });
export function createStormwheelPose() {
  return { x: 0, y: 0, eyeR: U.eye.radius, ringR: U.ring, close: 0, spin: 0, shearA: 0, shearK: 0, fade: 1, stun: 0,
    heart: { x: 0, y: 0, z: 0, r: STORMWHEEL_FORM.heart, spin: 0 },
    puffs: Array.from({ length: STORMWHEEL_CAPS.puffs }, () => ({ x: 0, y: 0, z: 0, r: 0, shade: 0, glow: 0 })),
    hail: Array.from({ length: U.stones.count }, () => ({ x: 0, y: 0, z: 0, on: true, broken: false, arc: false })) };
}
const PT = { x: 0, y: 0, z: 0 };
// `t` seconds (0 under reduced motion).
export function stormwheelPose(e, t, P) {
  const F = STORMWHEEL_FORM, close = Number(e.swClose) || 0, ex = Number(e.x) || 0, ey = Number(e.y) || 0;
  P.x = ex + .5; P.y = ey + .5; P.close = close; P.eyeR = Number.isFinite(e.swEyeR) ? e.swEyeR : U.eye.radius; P.ringR = U.ring * (1 - F.tighten * close);
  P.spin = Number(e.swSpin) || 0; P.shearA = Number(e.swShearA) || 0; P.shearK = Number(e.swShearK) || 0; P.fade = Number.isFinite(e.swFade) ? e.swFade : 1; P.stun = Number(e.swStun) || 0;
  const n = P.puffs.length;
  for (let i = 0; i < n; i++) { const q = P.puffs[i], a = P.spin + i * TAU / n, wob = Math.sin(t * .7 + i * 1.7), lean = P.shearK * .8;
    q.r = F.puff * (1 + F.puffVar * Math.sin(i * 2.3)) * (1 - .15 * close); q.x = P.x + Math.cos(a) * P.ringR + Math.cos(P.shearA) * lean; q.y = P.y + Math.sin(a) * P.ringR * .92 + Math.sin(P.shearA) * lean;
    q.z = F.cloudZ + .35 * wob - .6 * close; q.shade = (i % 3) / 2; q.glow = 0; }
  // lightning inside the ring: `glow` puffs lit at once, each flickering out (presentation: a hash of the moment, never Math.random)
  if (t > 0) { const g = Math.floor(t * F.glowRate), k = 1 - (t * F.glowRate - g); for (let j = 0; j < F.glow; j++) { const q = P.puffs[(g * 7 + j * 11) % n]; q.glow = Math.max(q.glow, k * k * (Math.sin(t * 40 + j) > -.3 ? 1 : .3)); } }
  const alt = Number(e.swAlt) || 0, bob = Math.sin(t * 1.3) * F.bob * (alt > .2 ? 1 : .3);
  P.heart.x = P.x; P.heart.y = P.y; P.heart.z = alt + F.lift * (1 - .35 * close) + bob; P.heart.spin = t * .6 + P.spin * .5; P.heart.r = F.heart * (1 + .08 * close);
  const out = Number(e.swOut) || 0;
  const ga = Math.floor(t * F.arcRate);
  for (let i = 0; i < P.hail.length; i++) { hailAt(e, i, PT); const h = P.hail[i]; h.x = PT.x + .5; h.y = PT.y + .5; h.z = P.heart.z + (PT.z - alt - .35); h.broken = hailBroken(e, i); h.on = !h.broken && !(out & (1 << i)); h.arc = false; }
  for (let j = 0; j < F.arcs; j++) { const h = P.hail[(ga * 5 + j * 3) % P.hail.length]; if (h.on) h.arc = true; }
  return P;
}
