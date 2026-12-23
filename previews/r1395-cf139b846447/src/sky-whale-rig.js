// Thunderbelly's shared pose (both views read it; neither feeds back into the game). The hull in its own body frame (tiles at scale 1;
// +f forward to the nose, +r its right, +u up), its sections and landmarks, and one transform from that frame to the world: the hull's
// yaw (its heading), pitch (+ nose down), roll (its bank plus a sag's list), the tail stock's slight sway behind the bay, the rudder's
// angle, and its altitude. sky-whale-render.ts projects these points for the Standard View; close-view-beast-
// sky-whale.ts lays its bones on them. Pure; scratch objects are reused (no allocation per frame).
import { whaleHeading } from "./sky-whale-moves.js?v=r1395-cf139b846447";

// Its form (Tim, 2026-12-18): a long airship hull that is also a whale. The BODY: sections tail to nose, [f, half width, half height,
// centre height]. A long, near-cylindrical hull (its sides run flat and level for most of its length), a rounded bullet nose where every
// gore meets at one point, and a tail stock narrowing to an airship's tail. The upper hull is the gasbag: alternating gores (ribs) radiating
// from the nose point back to `envelopeEnd`, above the `envelopeLow` line (the sine of its ring angle); below that line it is whale
// (slate hide, a cream belly cut by long grooves) and a pewter harness belt runs along the seam. No mouth: the bomb bay under its belly
// is the nearest thing it has to one (Tim: "how it eats stays a mystery"). Fittings: a gondola keel faired into the belly with
// clamshell bay doors, rocket racks either side of it, two gun sponsons on the flanks, long flippers with a ducted fan at each tip.
export const WHALE_SECTIONS = Object.freeze([
  [-3.22, .06, .06, .1], [-3.0, .16, .15, .09], [-2.62, .34, .32, .06], [-2.12, .6, .57, .03], [-1.56, .83, .79, .01], [-.96, .94, .89, 0], [-.2, .98, .92, 0],
  [.6, .99, .93, 0], [1.4, .98, .93, .01], [2.0, .94, .9, .02], [2.46, .84, .82, .02], [2.82, .67, .66, .02], [3.06, .44, .44, .02], [3.2, .17, .17, .02], [3.25, .02, .02, .02],
].map((q) => Object.freeze(q)));
// The gores lie on the body itself (no separate envelope any more): the same table (sky-whale-render.ts and the Close View read it).
export const ENVELOPE_SECTIONS = WHALE_SECTIONS;
// Where the parts sit (body frame): the eye (big, on the side of the nose below the gores, heavy-lidded), the gondola keel faired into
// the belly and its bay, the short pectoral stabilisers held in close to the hull (a ducted fan in a nacelle at each tip), the tail
// (Tim, 2026-12-19: body, then a big ducted fan, then a cross of fins: a vertical fin above and below and a horizontal one either side),
// the gun sponsons on the flanks (their barrels stowed pointing forward along the hull), the rocket racks, the rigging girths, the three
// gasbag panels along the crown (each burst one torn open), and the brass steam valve on the crown just behind the head, where a
// whale's blowhole would be.
export const WHALE_MARKS = Object.freeze({
  eye: Object.freeze([2.3, .83, -.22]), eyeSize: .3,
  keel: Object.freeze({ f0: -1.45, f1: 1.25, u: -.78, half: .34, depth: .22 }), bay: Object.freeze({ f0: -.55, f1: .55, half: .24 }),
  finRoot: Object.freeze([.95, .84, -.42]), finTip: Object.freeze([.35, 1.78, -.7]), finChord: .5, fan: .26,
  // the tail: the fan's station and radius; the cross fins' root, span (each), chord; the rudder's sway
  tail: Object.freeze({ fan: -3.02, fanR: .58, f: -3.2, span: .74, chord: .66, rudder: .14 }), gun: Object.freeze([-.55, 1.0, .06]), gunLen: .95,
  racks: Object.freeze({ f0: -.15, f1: 1.0, r: .66, u: -.76, n: 3 }), straps: Object.freeze([-1.7, -.6, .5, 1.6]),
  panels: Object.freeze([1.0, .1, -.9]), valve: Object.freeze([1.55, 0, .92]), // the steam valve on the crown, just behind the head
  rail: .02, // the harness belt along each flank, on the seam where gores meet hide: the height (share of the half height) it runs at
  envelopeLow: .02, // the gores' lower edge (the sine of the ring angle): above it gasbag, below it whale
  envelopeEnd: -2.4, // the gores run from the nose back to here; behind it the tail stock is all whale
});
// The pose for drawing (never game state): the rig's numbers, filled by whalePose.
export function createWhalePose() { return { x: 0, y: 0, alt: 0, yaw: 0, cy: 1, sy: 0, pitch: 0, roll: 0, bend: 0, rudder: 0, tailFan: 0, vent: 0, bay: 0, cradle: 0, gun: 0, gunAim: 0, fire: 0, eye: 1, fans: 0, panels: 0, dead: 0, cp: 1, sp: 0, cr: 1, sr: 0, cb: 1, sb: 0, scale: 1 }; }
const clamp01 = (v) => { v = Number(v) || 0; return v < 0 ? 0 : v > 1 ? 1 : v; };
// A slow, heavy blink now and then (every few seconds, its own rhythm): the lid comes down and lifts again.
export const WHALE_BLINK = Object.freeze({ every: 4.7, shut: .22 });
function blink(t, seed) { const ph = ((t + seed * .37) % WHALE_BLINK.every) / WHALE_BLINK.shut; return ph >= 1 ? 1 : .12 + .88 * Math.abs(1 - 2 * ph); }
// From the whale's pose contract. `t` seconds (0 for reduced motion: the rudder and fans held still), `deathK` 0..1 through its fall.
export function whalePose(e, t, deathK, P, scale = 1) {
  const h = whaleHeading(e), yaw = Math.atan2(h.y, h.x), still = !(t > 0);
  P.x = e.x + .5; P.y = e.y + .5; P.scale = scale; P.yaw = yaw; P.cy = Math.cos(yaw); P.sy = Math.sin(yaw);
  P.alt = Math.max(0, Number(e.whaleAlt) || 0); P.pitch = (Number(e.whalePitch) || 0) + deathK * .22; P.roll = (Number(e.whaleBank) || 0) * .8 + (Number(e.whaleList) || 0) + deathK * .3;
  const tail = still ? 0 : Number(e.whaleTail) || 0; P.rudder = Math.sin(tail) * WHALE_MARKS.tail.rudder * (1 - deathK * .8); P.bend = Math.sin(tail - .7) * .03; P.tailFan = still ? .5 : (Number(e.whaleFans) || 0) * .7; P.vent = Math.max(0, Math.min(1, Number(e.whaleVent) || 0));
  P.bay = clamp01(e.whaleBay); P.cradle = clamp01(e.whaleCradle); P.gun = clamp01(e.whaleGun); P.gunAim = Number.isFinite(e.whaleGunAim) && P.gun > .05 ? e.whaleGunAim : yaw + Math.PI; P.fire = clamp01(e.whaleFire);
  P.eye = e.dead ? .08 : clamp01(e.whaleEye ?? 1) * (still ? 1 : blink(t, Number(e.whaleHomeX) || 0)); P.fans = still ? .3 : Number(e.whaleFans) || 0; P.panels = Math.max(0, Math.min(WHALE_MARKS.panels.length, Math.floor(Number(e.whalePanels) || 0))); P.dead = deathK;
  P.cp = Math.cos(P.pitch); P.sp = Math.sin(P.pitch); P.cr = Math.cos(P.roll); P.sr = Math.sin(P.roll); P.cb = Math.cos(P.bend); P.sb = Math.sin(P.bend);
  return P;
}
// A body-frame point (f, r, u) to the world: x, y (tiles, absolute: the tile's centre is +.5) and z (tiles up). Behind f = -1 the tail
// stock sways a little with the rudder (+bend lifts the tail).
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
// The section half sizes at `f` (linear between the sections), into `out` { rr, ru, uc }; `table` the body's by default.
export function sectionAt(f, out, table = WHALE_SECTIONS) {
  const W = table; if (f <= W[0][0]) { out.rr = W[0][1]; out.ru = W[0][2]; out.uc = W[0][3]; return out; }
  for (let i = 1; i < W.length; i++) if (f <= W[i][0]) { const a = W[i - 1], b = W[i], k = (f - a[0]) / (b[0] - a[0]); out.rr = a[1] + (b[1] - a[1]) * k; out.ru = a[2] + (b[2] - a[2]) * k; out.uc = a[3] + (b[3] - a[3]) * k; return out; }
  const L = W[W.length - 1]; out.rr = L[1]; out.ru = L[2]; out.uc = L[3]; return out;
}
