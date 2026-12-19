// Thunderbelly's shared pose (both views read it; neither feeds back into the game). The hull in its own body frame (tiles at scale 1;
// +f forward to the nose, +r its right, +u up), its sections and landmarks, and one transform from that frame to the world: the hull's
// yaw (its heading), pitch (+ nose down), roll (its bank plus a sag's list), the spine's bend behind the bay (following the fluke's
// beat), the fluke's own angle, and its altitude. sky-whale-render.ts projects these points for the Standard View; close-view-beast-
// sky-whale.ts lays its bones on them. Pure; scratch objects are reused (no allocation per frame).
import { whaleHeading } from "./sky-whale-moves.ts";

// The hull's sections, tail to nose: [f, half width, half height, centre height]. A plump whale whose back is a gas envelope: a blunt
// rounded head (the forehead high, the jaw low), the widest girth over the bay, tapering to a narrow tail stock and the fluke's root.
export const WHALE_SECTIONS = Object.freeze([
  [-2.62, .12, .1, .08], [-2.4, .24, .2, .06], [-2.1, .42, .36, .04], [-1.7, .68, .6, .02], [-1.2, .95, .88, 0], [-.6, 1.14, 1.08, 0], [0, 1.24, 1.18, 0],
  [.6, 1.26, 1.2, .02], [1.2, 1.2, 1.14, .04], [1.75, 1.06, 1.02, .02], [2.2, .86, .86, -.04], [2.52, .6, .62, -.08], [2.72, .3, .36, -.12], [2.8, .02, .04, -.14],
].map((q) => Object.freeze(q)));
// Where the parts sit (body frame): the eye (low on the head, heavy-lidded), the jaw's hinge and its tip, the bay's gondola keel under
// the girth, the pectoral fins' roots and tips (a ducted fan at each tip), the fluke's root and half span, the two tail guns, the four
// gasbag panels along the back (each burst one torn open), the blowhole.
export const WHALE_MARKS = Object.freeze({
  eye: Object.freeze([1.95, .84, -.3]), jawHinge: Object.freeze([1.3, 0, -.5]), jawTip: Object.freeze([2.74, 0, -.32]),
  keel: Object.freeze({ f0: -1.05, f1: 1.15, u: -1.18, half: .36, depth: .3 }), bay: Object.freeze({ f0: -.55, f1: .75, half: .3 }),
  finRoot: Object.freeze([1.05, .95, -.55]), finTip: Object.freeze([.3, 2.05, -.85]), fan: .26,
  fluke: Object.freeze({ f: -2.58, span: 1.35, chord: .55 }), gun: Object.freeze([-2.0, .56, .2]), gunLen: .55,
  panels: Object.freeze([1.25, .15, -.95]), blowhole: Object.freeze([1.85, 0, 1]),
  rail: .3, // the pewter rail along each flank: the height (share of the half height) where the envelope meets the hide
});
// The pose for drawing (never game state): the rig's numbers, filled by whalePose.
export function createWhalePose() { return { x: 0, y: 0, alt: 0, yaw: 0, cy: 1, sy: 0, pitch: 0, roll: 0, bend: 0, fluke: 0, bay: 0, cradle: 0, gun: 0, gunAim: 0, fire: 0, jaw: 0, eye: 1, fans: 0, panels: 0, dead: 0, cp: 1, sp: 0, cr: 1, sr: 0, cb: 1, sb: 0, scale: 1 }; }
const clamp01 = (v) => { v = Number(v) || 0; return v < 0 ? 0 : v > 1 ? 1 : v; };
// A slow, heavy blink now and then (every few seconds, its own rhythm): the lid comes down and lifts again.
export const WHALE_BLINK = Object.freeze({ every: 4.7, shut: .22 });
function blink(t, seed) { const ph = ((t + seed * .37) % WHALE_BLINK.every) / WHALE_BLINK.shut; return ph >= 1 ? 1 : .12 + .88 * Math.abs(1 - 2 * ph); }
// From the whale's pose contract. `t` seconds (0 for reduced motion: the fluke and fans held still), `deathK` 0..1 through its fall.
export function whalePose(e, t, deathK, P, scale = 1) {
  const h = whaleHeading(e), yaw = Math.atan2(h.y, h.x), still = !(t > 0);
  P.x = e.x + .5; P.y = e.y + .5; P.scale = scale; P.yaw = yaw; P.cy = Math.cos(yaw); P.sy = Math.sin(yaw);
  P.alt = Math.max(0, Number(e.whaleAlt) || 0); P.pitch = (Number(e.whalePitch) || 0) + deathK * .22; P.roll = (Number(e.whaleBank) || 0) * .8 + (Number(e.whaleList) || 0) + deathK * .3;
  const tail = still ? 0 : Number(e.whaleTail) || 0; P.fluke = Math.sin(tail) * (.46 - deathK * .36); P.bend = Math.sin(tail - .7) * .1;
  P.bay = clamp01(e.whaleBay); P.cradle = clamp01(e.whaleCradle); P.gun = clamp01(e.whaleGun); P.gunAim = Number.isFinite(e.whaleGunAim) && P.gun > .05 ? e.whaleGunAim : yaw + Math.PI; P.fire = clamp01(e.whaleFire);
  P.jaw = clamp01(e.whaleJaw); P.eye = e.dead ? .08 : clamp01(e.whaleEye ?? 1) * (still ? 1 : blink(t, Number(e.whaleHomeX) || 0)); P.fans = still ? .3 : Number(e.whaleFans) || 0; P.panels = Math.max(0, Math.min(WHALE_MARKS.panels.length, Math.floor(Number(e.whalePanels) || 0))); P.dead = deathK;
  P.cp = Math.cos(P.pitch); P.sp = Math.sin(P.pitch); P.cr = Math.cos(P.roll); P.sr = Math.sin(P.roll); P.cb = Math.cos(P.bend); P.sb = Math.sin(P.bend);
  return P;
}
// A body-frame point (f, r, u) to the world: x, y (tiles, absolute: the tile's centre is +.5) and z (tiles up). Behind f = -1 the tail
// stock bends with the fluke's beat (+bend lifts the tail).
export function bodyToWorld(P, f, r, u, out) {
  if (f < -1) { const df = f + 1, du = u; f = -1 + df * P.cb + du * P.sb; u = du * P.cb - df * P.sb; }
  return place(P, f, r, u, out);
}
function place(P, f, r, u, out) {
  const k = P.scale, f1 = f * P.cp + u * P.sp, uu = u * P.cp - f * P.sp; // pitch: + nose down
  const r2 = r * P.cr + uu * P.sr, u2 = uu * P.cr - r * P.sr; // roll: + right side down
  out.x = P.x + (f1 * P.cy - r2 * P.sy) * k; out.y = P.y + (f1 * P.sy + r2 * P.cy) * k; out.z = P.alt + u2 * k; return out;
}
// A direction in the body frame to the world (no translation, no bend, no scale).
export function bodyDir(P, f, r, u, out) {
  const f1 = f * P.cp + u * P.sp, uu = u * P.cp - f * P.sp, r2 = r * P.cr + uu * P.sr, u2 = uu * P.cr - r * P.sr;
  out.x = f1 * P.cy - r2 * P.sy; out.y = f1 * P.sy + r2 * P.cy; out.z = u2; return out;
}
// The shadow on the ground: wider and fainter the higher it flies.
export const WHALE_SHADOW = Object.freeze({ base: .95, grow: .14, alpha: .42, fade: .07 });
// The section half sizes at `f` (linear between the sections), into `out` { rr, ru, uc }.
export function sectionAt(f, out) {
  const W = WHALE_SECTIONS; if (f <= W[0][0]) { out.rr = W[0][1]; out.ru = W[0][2]; out.uc = W[0][3]; return out; }
  for (let i = 1; i < W.length; i++) if (f <= W[i][0]) { const a = W[i - 1], b = W[i], k = (f - a[0]) / (b[0] - a[0]); out.rr = a[1] + (b[1] - a[1]) * k; out.ru = a[2] + (b[2] - a[2]) * k; out.uc = a[3] + (b[3] - a[3]) * k; return out; }
  const L = W[W.length - 1]; out.rr = L[1]; out.ru = L[2]; out.uc = L[3]; return out;
}
