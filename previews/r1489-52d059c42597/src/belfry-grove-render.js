// The fallen Wandering Belfry's hulk, drawn (Standard View): the Belfry's own body (belfry-render.ts drawBelfry, unchanged) in a pose
// of its own that no fight reaches (kneeling for good, its windows dark, the bell down on its chain in the grass), and over it the
// grove that has grown inside: vines climbing out of the door-mouth and up the nave, glowcaps at its foot, a green light in the door.
// No allocation per frame: one pose record, reused; the vines' places are a fixed hash of their index.
import { drawBelfry } from "./belfry-render.js?v=r1489-52d059c42597";
import { belfryPoseDefaults } from "./belfry-moves.js?v=r1489-52d059c42597";
import { BELFRY_GROVE } from "./belfry-grove-state.js?v=r1489-52d059c42597";

const HULK = { kind: "belfry", x: 0, y: 0, dead: true, ...belfryPoseDefaults() }; Object.assign(HULK, (({ vines, vine, leaf, cap, ...pose }) => pose)(BELFRY_GROVE.hulk));
const fx = (a, b) => { const v = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return v - Math.floor(v); };
const TAU = Math.PI * 2, P2 = [0, 0];
// (x, y): the middle of the footprint's front row (the door is the tile below); s: the tile size.
export function drawBelfryHulk(ctx, o, s, now, pres = null) {
  const K = BELFRY_GROVE.hulk, reduce = !!(pres?.reduceMotion || pres?.safeMode), t = reduce ? 0 : now / 1000;
  HULK.x = o.x; HULK.y = o.y - 1; drawBelfry(ctx, HULK, s, 0, 0, 0, { reduceMotion: true }); // still: no hover, no motes
  const cx = (o.x + .5) * s, base = (o.y + 1.05) * s;
  // the door's green light
  ctx.save(); ctx.globalAlpha = .28 + (reduce ? 0 : .08 * Math.sin(t * 1.3)); ctx.fillStyle = K.cap; ctx.beginPath(); ctx.ellipse(cx, base - s * .55, s * .42, s * .5, 0, 0, TAU); ctx.fill(); ctx.restore();
  // the vines: out of the door and up over the nave's face
  ctx.save(); ctx.lineCap = "round";
  for (let i = 0; i < K.vines; i++) { const a = fx(i, 1), b = fx(i, 2), x0 = cx + (a - .5) * s * 2.6, y0 = base - s * (.1 + b * .3), len = s * (1.4 + fx(i, 3) * 2.4), sway = reduce ? 0 : Math.sin(t * .8 + i) * s * .04, amp = s * (.12 + b * .14), ph = a * 6;
    const at = (q, out) => { out[0] = x0 + Math.sin(q * 5.5 + ph) * amp * q + sway * q + (b - .5) * s * .6 * q; out[1] = y0 - len * q; return out; }; // a winding climb, wider as it goes
    ctx.strokeStyle = K.vine; ctx.lineWidth = Math.max(1, s * (.04 + fx(i, 4) * .04)); ctx.beginPath(); ctx.moveTo(x0, y0); for (let k = 1; k <= 8; k++) { at(k / 8, P2); ctx.lineTo(P2[0], P2[1]); } ctx.stroke();
    ctx.fillStyle = K.leaf; for (let k = 1; k <= 5; k++) { at(k / 6, P2); const side = k & 1 ? 1 : -1; ctx.beginPath(); ctx.ellipse(P2[0] + side * s * .06, P2[1], s * .075, s * .035, side * .6, 0, TAU); ctx.fill(); } }
  // glowcaps at its foot
  for (let i = 0; i < 6; i++) { const x = cx + (fx(i, 7) - .5) * s * 4, y = base + s * (fx(i, 8) * .3 - .1), r = s * (.06 + fx(i, 9) * .06);
    ctx.fillStyle = "#d7cfb8"; ctx.fillRect(x - r * .25, y - r * 1.4, r * .5, r * 1.4); ctx.fillStyle = K.cap; ctx.beginPath(); ctx.ellipse(x, y - r * 1.4, r, r * .55, 0, Math.PI, TAU); ctx.fill(); }
  ctx.restore(); return true;
}
