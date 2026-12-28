// The Gnomon's shared pose (both views read it: gnomon-render.ts and close-view-beast-gnomon.ts, so they agree). From the creature's
// pose contract (gnomon-moves.ts) it lays the obelisk-blade (a lower shaft and an upper blade, bent a little), its sun or two and its
// twelve hour stones, in tiles: x and y on the ground (tile centres), z up. Presentation only: no timing, damage or reach is read here.
// One record per caller, made once (createGnomonPose); a frame writes into it and allocates nothing.
import { GNOMON } from "./gnomon.ts";
import { stoneAt, stoneBroken } from "./gnomon-moves.ts";

const TAU = Math.PI * 2, U = GNOMON;
// The form (tiles): the shaft is `shaft` of the length, its feet `foot` across; the blade tapers to `tip`; the upper blade bends `bend`
// radians further along its lean; the dial's plinth `plinth` across; an hour stone `stoneW` across, `stoneH` tall; the sun `sunR` round.
export const GNOMON_FORM = Object.freeze({ shaft: .55, foot: 1.5, mid: 1.05, tip: .18, bend: .1, plinth: 3.2, stoneW: .62, stoneH: 1.25, sunR: .55, lie: .35 });
export function createGnomonPose() {
  return { x: 0, y: 0, az: 0, tilt: 0, midX: 0, midY: 0, midZ: 0, topX: 0, topY: 0, topZ: 0, tip: 0,
    sun: [{ x: 0, y: 0, z: 0, k: 1 }, { x: 0, y: 0, z: 0, k: 0 }], stones: Array.from({ length: U.dial.stones }, () => ({ x: 0, y: 0, broken: false, flare: 0 })), dark: 0, noon: 0, hide: 0, stall: 0, sunA: 0, sun2A: 0, two: 0 };
}
const lerpAngle = (a, b, k) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return a + d * k; };
const smooth = (k) => { k = k < 0 ? 0 : k > 1 ? 1 : k; return k * k * (3 - 2 * k); };
const PT = { x: 0, y: 0 };
// `t` seconds (0 under reduced motion), `size` the section's width (the stones' clamp).
export function gnomonPose(e, t, P, size = U.dial.size) {
  const F = GNOMON_FORM, tip = Number(e.gnoTip) || 0, k = smooth(Math.max(0, tip)), leanA = Number.isFinite(e.gnoLeanA) ? e.gnoLeanA : -2.2;
  P.x = (Number(e.x) || 0) + .5; P.y = (Number(e.y) || 0) + .5; P.tip = tip;
  P.az = lerpAngle(leanA, Number(e.gnoTipA) || 0, smooth(Math.max(0, tip) * 3)); // it turns to its line while still nearly upright, then falls (and stands before it turns back)
  const lie = Math.PI / 2 - Math.asin(Math.min(1, F.lie / U.height)); // lying along its shadow, its top a little off the ground
  P.tilt = tip < 0 ? U.lean * (1 + tip * 2.5) : U.lean + (lie - U.lean) * k;
  const H = U.height, ca = Math.cos(P.az), sa = Math.sin(P.az), L1 = H * F.shaft, t2 = P.tilt + F.bend * (1 - k);
  P.midX = P.x + ca * Math.sin(P.tilt) * L1; P.midY = P.y + sa * Math.sin(P.tilt) * L1; P.midZ = Math.cos(P.tilt) * L1;
  P.topX = P.midX + ca * Math.sin(t2) * (H - L1); P.topY = P.midY + sa * Math.sin(t2) * (H - L1); P.topZ = Math.max(.2, P.midZ + Math.cos(t2) * (H - L1));
  // the suns: on their orbit round the foot, drawn in overhead at Noon, behind the blade at Midnight
  const noon = Number(e.gnoNoon) || 0, hide = Number(e.gnoHide) || 0, bob = Math.sin(t * 1.7) * U.sun.bob;
  P.noon = noon; P.hide = hide; P.dark = Number(e.gnoDark) || 0; P.stall = Number(e.gnoStall) || 0; P.two = Number(e.gnoTwo) || 0; P.sunA = Number(e.gnoSunA) || 0; P.sun2A = Number(e.gnoSun2A) || 0;
  for (let i = 0; i < 2; i++) { const a = i ? P.sun2A : P.sunA, r = U.sun.orbit * (1 - Math.max(noon, hide * .9)), S = P.sun[i];
    // behind the blade: toward its far side from the sun's own place
    S.x = P.x + Math.cos(a) * r; S.y = P.y + Math.sin(a) * r; S.z = U.sun.alt + bob * (i ? -1 : 1) + noon * (U.noon.alt - U.sun.alt) + hide * (P.midZ * .6 - U.sun.alt);
    S.k = i ? P.two : 1; }
  const flare = Number(e.gnoFlare) || 0; // the stones (static: placed from the foot)
  for (let i = 0; i < U.dial.stones; i++) { stoneAt(e, i, PT, size); const q = P.stones[i]; q.x = PT.x + .5; q.y = PT.y + .5; q.broken = stoneBroken(e, i); q.flare = flare & (1 << i) ? 1 : 0; }
  return P;
}
