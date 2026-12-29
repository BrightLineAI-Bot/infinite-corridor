// The Gnomon's shared pose (both views read it: gnomon-render.ts and close-view-beast-gnomon.ts, so they agree). From the creature's
// pose contract (gnomon-moves.ts) it lays the obelisk-blade (a lower shaft and an upper blade, bent a little) on its dial, leaning by
// its own lean plus the tilt its broken stones give (toward them), rocked by the Toll and laid flat by the Sundial Strike; the gold arm
// that holds its captive sun (or two) out from the blade; the master's hand coming down out of the sky; its twelve hour stones; and its
// clockwork. In tiles: x and y on the ground (tile centres), z up. Presentation only: no timing, damage or reach is read here.
// One record per caller, made once (createGnomonPose); a frame writes into it and allocates nothing.
import { GNOMON, GNOMON_CAPS, HOURS } from "./gnomon.js?v=r1523-cec14b3e4e87";
import { stoneAt, stoneBroken } from "./gnomon-moves.js?v=r1523-cec14b3e4e87";

const TAU = Math.PI * 2, U = GNOMON;
// The form (tiles): the shaft is `shaft` of the length, its foot `foot` across; the blade tapers to `tip`; the upper blade bends
// `bend` radians further along its lean; the dial's plinth `plinth` across, its bronze rim `rim` high; an hour stone `stoneW` across,
// `stoneH` tall; the sun `sunR` round, held on the gold arm from `armAt` up the blade; the hand's palm `palm` across, `finger` long.
export const GNOMON_FORM = Object.freeze({ shaft: .56, foot: 2.5, mid: 1.6, tip: .22, bend: .08, plinth: 5.6, rim: .35, stoneW: .85, stoneH: 1.8, sunR: .7, armAt: .42, lie: .35,
  palm: 3.4, finger: 3.2, rock: .12, jolt: .05, bot: .45, guard: .95, drum: .5, kerb: .9 }); // drum: the plinth's height, the blade stands on it; kerb: the dial's outer rim (tiles beyond the stones' ring)
export function createGnomonPose() {
  return { footZ: 0, x: 0, y: 0, az: 0, tilt: 0, midX: 0, midY: 0, midZ: 0, topX: 0, topY: 0, topZ: 0, armX: 0, armY: 0, armZ: 0, tip: 0,
    sun: [{ x: 0, y: 0, z: 0, k: 1 }, { x: 0, y: 0, z: 0, k: 0 }], stones: Array.from({ length: U.dial.stones }, (_, i) => ({ x: 0, y: 0, broken: false, flare: 0, hour: false, kind: HOURS[i] })),
    hand: { x: 0, y: 0, z: 0, k: 0, up: 0, yaw: 0 }, bots: Array.from({ length: GNOMON_CAPS.bots }, () => ({ on: false, kind: 0, x: 0, y: 0, face: 0, step: 0, wind: 0, h: -1 })),
    dark: 0, noon: 0, hide: 0, stall: 0, sunA: 0, sun2A: 0, two: 0, rage: 0, tier: 0, wild: false, walk: 0 };
}
const lerpAngle = (a, b, k) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return a + d * k; };
const smooth = (k) => { k = k < 0 ? 0 : k > 1 ? 1 : k; return k * k * (3 - 2 * k); };
const PT = { x: 0, y: 0 };
// `t` seconds (0 under reduced motion), `size` the section's width (the stones' clamp).
export function gnomonPose(e, t, P, size = U.dial.size) {
  const F = GNOMON_FORM, tip = Number(e.gnoTip) || 0, k = smooth(Math.max(0, tip)), leanA = Number.isFinite(e.gnoLeanA) ? e.gnoLeanA : -2.2;
  P.x = (Number(e.x) || 0) + .5; P.y = (Number(e.y) || 0) + .5; P.tip = tip;
  // its lean: its own, plus the tilt its broken stones give toward them; the Toll rocks it back (away) and jolts it forward
  const tl = Number(e.gnoTilt) || 0, ta = Number(e.gnoTiltA) || 0, toll = Number(e.gnoToll) || 0, rk = toll < 0 ? toll * F.rock : toll * F.jolt;
  let lx = Math.cos(leanA) * (U.lean + rk) + Math.cos(ta) * tl, ly = Math.sin(leanA) * (U.lean + rk) + Math.sin(ta) * tl; if (tip < 0) { lx *= 1 + tip * 2.5; ly *= 1 + tip * 2.5; }
  const leanMag = Math.hypot(lx, ly), restA = leanMag > 1e-4 ? Math.atan2(ly, lx) : leanA;
  P.az = lerpAngle(restA, Number(e.gnoTipA) || 0, smooth(Math.max(0, tip) * 3)); // it turns to its line while still nearly upright, then falls (and stands before it turns back)
  const lie = Math.PI / 2 - Math.asin(Math.min(1, F.lie / U.height)); // lying along its shadow, its top a little off the ground
  P.tilt = leanMag + (lie - leanMag) * k;
  const H = U.height, ca = Math.cos(P.az), sa = Math.sin(P.az), L1 = H * F.shaft, t2 = P.tilt + F.bend * (1 - k);
  const Z0 = F.drum * (1 - k); P.footZ = Z0; // the blade stands on its plinth (lying flat, it comes down off it)
  P.midX = P.x + ca * Math.sin(P.tilt) * L1; P.midY = P.y + sa * Math.sin(P.tilt) * L1; P.midZ = Z0 + Math.cos(P.tilt) * L1;
  P.topX = P.midX + ca * Math.sin(t2) * (H - L1); P.topY = P.midY + sa * Math.sin(t2) * (H - L1); P.topZ = Math.max(.2, P.midZ + Math.cos(t2) * (H - L1));
  const aL = H * F.armAt; P.armX = P.x + ca * Math.sin(P.tilt) * aL; P.armY = P.y + sa * Math.sin(P.tilt) * aL; P.armZ = Z0 + Math.cos(P.tilt) * aL; // where the sun's gold arm leaves the blade
  // the suns: on their orbit round the foot, drawn in overhead at Noon, behind the blade at Midnight
  const noon = Number(e.gnoNoon) || 0, hide = Number(e.gnoHide) || 0, bob = Math.sin(t * 1.7) * U.sun.bob;
  P.noon = noon; P.hide = hide; P.dark = Number(e.gnoDark) || 0; P.stall = Number(e.gnoStall) || 0; P.two = Number(e.gnoTwo) || 0; P.sunA = Number(e.gnoSunA) || 0; P.sun2A = Number(e.gnoSun2A) || 0;
  P.rage = Number(e.gnoRage) || 0; P.tier = Number(e.gnoTier) || 0; P.wild = P.tier >= 2; P.walk = Number(e.gnoWalk) || 0;
  for (let i = 0; i < 2; i++) { const a = i ? P.sun2A : P.sunA, r = U.sun.orbit * (1 - Math.max(noon, hide * .9)), S = P.sun[i];
    S.x = P.x + Math.cos(a) * r; S.y = P.y + Math.sin(a) * r; S.z = U.sun.alt + bob * (i ? -1 : 1) + noon * (U.noon.alt - U.sun.alt) + hide * (P.midZ * .6 - U.sun.alt);
    S.k = i ? P.two : 1; }
  // the master's hand: out of the sky over its spot, then (righting) up along the blade's low side, then away
  const Hd = P.hand, hk = Number(e.gnoHandK) || 0, up = Number(e.gnoHandUp) || 0, hx = Number(e.gnoHandX) || P.x - .5, hy = Number(e.gnoHandY) || P.y - .5;
  Hd.k = hk; Hd.up = up; const gx = hx + .5, gy = hy + .5, drop = smooth(hk), grip = smooth(Math.min(1, up * 1.6));
  Hd.x = gx + (P.armX - gx) * grip * .55; Hd.y = gy + (P.armY - gy) * grip * .55; Hd.z = .7 + (U.hand.alt * (1 - drop)) + grip * P.armZ * .5; Hd.yaw = Math.atan2(P.y - gy, P.x - gx);
  const flare = Number(e.gnoFlare) || 0, hour = Number(e.gnoHour) || 0; // the stones (placed from the foot)
  for (let i = 0; i < U.dial.stones; i++) { stoneAt(e, i, PT, size); const q = P.stones[i]; q.x = PT.x + .5; q.y = PT.y + .5; q.broken = stoneBroken(e, i); q.flare = flare & (1 << i) ? 1 : 0; q.hour = i === hour && !q.broken; }
  const B = e.gnoFx?.bots; for (let j = 0; j < P.bots.length; j++) { const q = P.bots[j], b = Array.isArray(B) ? B[j] : null; q.on = !!b?.on; if (!q.on) continue; q.kind = b.kind; q.x = b.x + .5; q.y = b.y + .5; q.face = b.face; q.step = b.step; q.wind = b.wind >= 0 ? 1 : 0; q.h = b.h; }
  return P;
}
