// The remains' presentation (remains.ts holds the rules). Standard View canvas drawing, presentation only; nothing here allocates
// per frame.
//
// ON THE GROUND (drawRemainsGround, the renderer's ground pass; Close View captures that pass into its floor, so these are its floor
// decals too): a FULL HEAP is a low pile of pale bones round a skull, on a dark stain; a HUSK a smaller, greyer ribcage and two
// bones; a GRAVE BOMB a larger pile bound in gold cords that glow and pulse, one gold pip a heap it holds. Each fades over its last
// seconds. A GRAVE MARK is a ring of gold runes round a dark sigil, closing as it nears its rising. A burst leaves a scorched disc
// under an expanding gold ring (a bomb's wider and brighter); a rising a ring of dust.
// IN THE AIR (drawRemainsEffects, Standard View only: Close View draws these as models, remains-cv.ts): LANCES, bone spears with a gold
// trail; KICKED HEAPS, a tumbling knot of bones with a streak behind it (a bomb glowing gold); the bones flung up by a burst, a
// rising and a crack. Reduced motion holds the spin and pulse still; the low tier drops the second layers.
import { REMAINS as R, REMAINS_KINDS as KIND } from './remains.js?v=r1554-8045d416e34a';

const L = R.look, TAU = Math.PI * 2;
const clamp = (x, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, Number.isFinite(x) ? x : lo));
const quiet = (game) => !!(game?.presentation?.reduceMotion || game?.presentation?.safeMode);
const low = (game) => game?.presentation?.effectiveQuality === 'low';
export const REMAINS_LOOK = Object.freeze({ feet: .22, squash: .62, heap: Object.freeze({ full: .42, husk: .33, bomb: .5, perWeight: .05 }) });
const V = REMAINS_LOOK;

// One bone (px): a shaft with a knob at each end.
function bone(ctx, x, y, a, len, w, col, shade) {
  const c = Math.cos(a) * len / 2, d = Math.sin(a) * len / 2 * V.squash;
  ctx.strokeStyle = shade; ctx.lineWidth = w + 1.5; ctx.beginPath(); ctx.moveTo(x - c, y - d); ctx.lineTo(x + c, y + d); ctx.stroke();
  ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x - c, y - d); ctx.lineTo(x + c, y + d); ctx.stroke();
  ctx.fillStyle = col; const k = w * .62;
  ctx.beginPath(); ctx.arc(x - c - Math.sin(a) * k * .5, y - d + Math.cos(a) * k * .3, k, 0, TAU); ctx.arc(x - c + Math.sin(a) * k * .5, y - d - Math.cos(a) * k * .3, k, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.arc(x + c - Math.sin(a) * k * .5, y + d + Math.cos(a) * k * .3, k, 0, TAU); ctx.arc(x + c + Math.sin(a) * k * .5, y + d - Math.cos(a) * k * .3, k, 0, TAU); ctx.fill();
}
function skull(ctx, x, y, r, col, shade) {
  ctx.fillStyle = shade; ctx.beginPath(); ctx.ellipse(x, y + r * .15, r * 1.08, r * .95, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(x, y, r, r * .86, 0, 0, TAU); ctx.fill(); ctx.fillRect(x - r * .55, y + r * .4, r * 1.1, r * .45);
  ctx.fillStyle = '#2a241c'; ctx.beginPath(); ctx.ellipse(x - r * .38, y + r * .08, r * .24, r * .2, 0, 0, TAU); ctx.ellipse(x + r * .38, y + r * .08, r * .24, r * .2, 0, 0, TAU); ctx.fill();
}
// A heap at (x, y) px, `size` px across, of `kind`, at `alpha`; `pulse` (0..1) lights a bomb's cords.
export function drawHeapShape(ctx, x, y, size, kind, weight, alpha, seed, pulse = 1, lo = false) {
  const husk = kind === KIND.husk, bomb = kind === KIND.bomb, col = husk ? L.husk : L.bone, shade = husk ? L.huskShade : L.boneShade, r = size / 2;
  ctx.globalAlpha = alpha * .5; ctx.fillStyle = '#1e1a14'; ctx.beginPath(); ctx.ellipse(x, y + r * .15, r * 1.15, r * 1.15 * V.squash, 0, 0, TAU); ctx.fill(); // the stain
  if (bomb) { ctx.globalAlpha = alpha * .35 * pulse; ctx.fillStyle = L.gold; ctx.beginPath(); ctx.ellipse(x, y, r * 1.35, r * 1.35 * V.squash, 0, 0, TAU); ctx.fill(); }
  ctx.globalAlpha = alpha * .7; ctx.fillStyle = L.ash; for (let i = 0; i < (lo ? 4 : 9); i++) { const a = seed * 3 + i * 2.399, d = r * (.35 + .75 * ((i * 53 + 7) % 10) / 10); ctx.beginPath(); ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d * V.squash + r * .1, Math.max(1, size * (.025 + .02 * (i % 3))), 0, TAU); ctx.fill(); } // ash scattered round the pile
  ctx.globalAlpha = alpha; ctx.lineCap = 'round';
  const n = husk ? 2 : bomb ? 6 : 4, w = Math.max(1.6, size * (husk ? .07 : .085));
  for (let i = 0; i < n; i++) { const a = seed + i * 2.399, d = r * (.25 + .45 * ((i * 37 + 11) % 10) / 10); bone(ctx, x + Math.cos(a) * d * .7, y + Math.sin(a) * d * .45, a * 1.7, size * (husk ? .55 : .62), w, col, shade); }
  if (husk) { // a ribcage: a spine and three ribs
    ctx.strokeStyle = shade; ctx.lineWidth = w * .8; ctx.beginPath(); ctx.moveTo(x - r * .5, y - r * .05); ctx.lineTo(x + r * .5, y - r * .05); ctx.stroke();
    ctx.strokeStyle = col; for (let i = 0; i < 3; i++) { const u = -.3 + i * .3; ctx.beginPath(); ctx.ellipse(x + u * r, y - r * .05, r * .14, r * .32, 0, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke(); }
  } else skull(ctx, x + r * .08, y - r * .12, r * (bomb ? .42 : .36), col, shade);
  if (bomb) { // gold cords round the pile, a pip a heap it holds
    ctx.globalAlpha = alpha * (.55 + .45 * pulse); ctx.strokeStyle = L.gold; ctx.lineWidth = Math.max(1.5, size * .05);
    ctx.beginPath(); ctx.ellipse(x, y, r * .9, r * .9 * V.squash, 0, 0, TAU); ctx.stroke();
    if (!lo) { ctx.strokeStyle = L.goldLit; ctx.lineWidth = Math.max(1, size * .025); ctx.beginPath(); ctx.ellipse(x, y - r * .1, r * .62, r * .62 * V.squash, .4, 0, TAU); ctx.stroke(); }
    ctx.fillStyle = L.goldLit; for (let i = 0; i < weight; i++) { const a = -Math.PI / 2 + (i - (weight - 1) / 2) * .42; ctx.beginPath(); ctx.arc(x + Math.cos(a) * r * 1.12, y + Math.sin(a) * r * 1.12 * V.squash, Math.max(1.5, size * .045), 0, TAU); ctx.fill(); }
  }
  ctx.globalAlpha = 1;
}
export function drawRemainsGround(ctx, game, s, now = 0) {
  const K = game?.remains; if (!K || !(s > 0)) return 0; let n = 0; const still = quiet(game), lo = low(game), t = now / 1000;
  ctx.save(); try {
    // burst and rising marks on the ground (under the heaps); several at once: one ring each, lighter, so the field stays legible
    let many = 0; for (const q of K.flashes) if (q.life > 0 && (q.kind === 'burst' || q.kind === 'bomb')) many++; const crowd = many > 3, lite = crowd ? .6 : 1;
    for (const q of K.flashes) { if (!(q.life > 0)) continue; const u = 1 - q.life / q.max, x = q.x * s, y = (q.y + V.feet) * s, r = q.r * s, k = still ? .8 : u;
      if (q.kind === 'burst' || q.kind === 'bomb') { const big = q.kind === 'bomb';
        ctx.globalAlpha = .45 * (1 - u) * lite; ctx.fillStyle = L.ash; ctx.beginPath(); ctx.ellipse(x, y, r * .8, r * .8 * V.squash, 0, 0, TAU); ctx.fill();
        if (!lo && !crowd) { ctx.fillStyle = '#7a7266'; for (let i = 0; i < (big ? 8 : 5); i++) { const a = i * 2.399 + q.x * 3, d = r * (.3 + .6 * k); ctx.globalAlpha = .4 * (1 - u); ctx.beginPath(); ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d * V.squash, s * (.12 + .1 * k) * (big ? 1.3 : 1), 0, TAU); ctx.fill(); } } // the ash cloud rolling out
        ctx.globalAlpha = .95 * (1 - u); ctx.strokeStyle = big ? L.goldLit : L.burst; ctx.lineWidth = Math.max(2, s * (big ? .16 : .1) * (1 - u * .6)); ctx.beginPath(); ctx.ellipse(x, y, r * (.3 + .7 * k), r * (.3 + .7 * k) * V.squash, 0, 0, TAU); ctx.stroke();
        if (!lo && !crowd) { ctx.globalAlpha = .5 * (1 - u); ctx.strokeStyle = L.burstDeep; ctx.lineWidth = Math.max(1, s * .04); ctx.beginPath(); ctx.ellipse(x, y, r * (.15 + .55 * k), r * (.15 + .55 * k) * V.squash, 0, 0, TAU); ctx.stroke(); } n++; }
      else if (q.kind === 'rise' || q.kind === 'merge') { ctx.globalAlpha = .7 * (1 - u); ctx.strokeStyle = q.kind === 'merge' ? L.gold : L.boneShade; ctx.lineWidth = Math.max(1.5, s * .06); ctx.beginPath(); ctx.ellipse(x, y, r * (.5 + .6 * k), r * (.5 + .6 * k) * V.squash, 0, 0, TAU); ctx.stroke(); n++; }
    }
    // Grave Marks: a ring of runes closing on its sigil
    for (const m of K.marks) { if (!m.on) continue; n++; const u = clamp(1 - m.left / m.max), x = m.x * s, y = (m.y + V.feet) * s, r = R.mark.radius * s * (1 - .35 * u), spin = still ? 0 : t * .8;
      ctx.globalAlpha = .35 + .3 * u; ctx.fillStyle = L.markDeep; ctx.beginPath(); ctx.ellipse(x, y, r * .55, r * .55 * V.squash, 0, 0, TAU); ctx.fill();
      ctx.globalAlpha = .75 + .25 * u; ctx.strokeStyle = L.mark; ctx.lineWidth = Math.max(1.5, s * .05); ctx.beginPath(); ctx.ellipse(x, y, r, r * V.squash, 0, 0, TAU); ctx.stroke();
      ctx.lineWidth = Math.max(1.2, s * .035); for (let i = 0; i < 8; i++) { const a = spin + m.seed + i * TAU / 8, cx = x + Math.cos(a) * r * .8, cy = y + Math.sin(a) * r * .8 * V.squash, h = s * .07;
        ctx.beginPath(); ctx.moveTo(cx, cy - h); ctx.lineTo(cx, cy + h * .6); if (i % 2) { ctx.moveTo(cx - h * .5, cy - h * .3); ctx.lineTo(cx + h * .5, cy - h * .3); } else { ctx.moveTo(cx - h * .45, cy + h * .2); ctx.lineTo(cx + h * .45, cy - h * .5); } ctx.stroke(); }
      ctx.strokeStyle = L.goldLit; ctx.lineWidth = Math.max(1.5, s * .045); const h = r * .32; ctx.beginPath(); ctx.moveTo(x, y - h * V.squash * 1.3); ctx.lineTo(x, y + h * V.squash); ctx.moveTo(x - h * .6, y - h * V.squash * .4); ctx.lineTo(x + h * .6, y - h * V.squash * .4); ctx.stroke(); // the sigil: a grave cross
      if (u > .45) { const k = (u - .45) / .55, rise = s * .32 * k; // the corpse: two bony hands clawing up out of the sigil
        for (const sd of [-1, 1]) { const hx = x + sd * s * .13, hy = y + s * .02, sway = still ? 0 : Math.sin(t * 9 + m.seed + sd) * s * .03, wx = hx + sway, wy = hy - rise;
          ctx.globalAlpha = .95; ctx.strokeStyle = L.boneShade; ctx.lineWidth = Math.max(2, s * .06); ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(wx, wy); ctx.stroke();
          ctx.strokeStyle = L.bone; ctx.lineWidth = Math.max(1.2, s * .03); for (let f = 0; f < 4; f++) { const a = -Math.PI / 2 + sd * .2 + (f - 1.5) * .35; ctx.beginPath(); ctx.moveTo(wx, wy); ctx.lineTo(wx + Math.cos(a) * s * .08, wy + Math.sin(a) * s * .08); ctx.lineTo(wx + Math.cos(a + sd * .7) * s * .12, wy + Math.sin(a + sd * .7) * s * .1 + s * .02); ctx.stroke(); } }
        ctx.globalAlpha = .5 * k; ctx.fillStyle = L.ash; ctx.beginPath(); ctx.ellipse(x, y + s * .03, s * .3 * k, s * .12 * k, 0, 0, TAU); ctx.fill(); } // the earth heaving
    }
    // the heaps
    for (const h of K.heaps) { if (!h.on) continue; n++; const fade = clamp((R.heap.life - h.age) / R.heap.fade) * clamp(.3 + h.age / .15), /* it settles in (no pop) */ size = s * (h.kind === KIND.bomb ? V.heap.bomb + V.heap.perWeight * h.weight : h.kind === KIND.husk ? V.heap.husk : V.heap.full) * 2;
      const pulse = still ? 1 : .6 + .4 * Math.sin(t * (4 + h.weight) + h.seed), grow = h.kind === KIND.bomb ? 1 + .04 * h.weight * pulse : 1; drawHeapShape(ctx, h.x * s, (h.y + V.feet) * s, size * grow, h.kind, h.weight, fade, h.seed, pulse, lo); } // a Grave Bomb swells and beats faster as it grows
  } finally { ctx.restore(); }
  return n;
}
export function drawRemainsEffects(ctx, game, toScreen, s, t, capture = null) {
  const K = game?.remains; if (!K || capture) return 0; // Close View draws these as models (remains-cv.ts)
  const still = quiet(game), lo = low(game); let n = 0;
  ctx.save(); try { ctx.lineCap = 'round';
    for (const L0 of K.lances) { if (!L0.on) continue; n++; const [x, y] = toScreen(L0), z = L0.z * s, a = Math.atan2(L0.dy, L0.dx), len = s * .55, c = Math.cos(a), d = Math.sin(a), hx = x + c * len * .5, hy = y - z + d * len * .5, tx = x - c * len * .5, ty = y - z - d * len * .5;
      if (!lo) { ctx.globalAlpha = .6; ctx.strokeStyle = L.lanceTrail; ctx.lineWidth = Math.max(3, s * .12); ctx.beginPath(); ctx.moveTo(tx - c * len * .6, ty - d * len * .6); ctx.lineTo(hx, hy); ctx.stroke(); }
      ctx.globalAlpha = 1; ctx.strokeStyle = L.boneShade; ctx.lineWidth = Math.max(2.5, s * .085); ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(hx, hy); ctx.stroke();
      ctx.strokeStyle = L.lance; ctx.lineWidth = Math.max(1.5, s * .05); ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(hx, hy); ctx.stroke();
      ctx.fillStyle = L.lance; ctx.beginPath(); ctx.moveTo(hx + c * s * .16, hy + d * s * .16); ctx.lineTo(hx - d * s * .06, hy + c * s * .06); ctx.lineTo(hx + d * s * .06, hy - c * s * .06); ctx.closePath(); ctx.fill(); }
    for (const q of K.kicked) { if (!q.on) continue; n++; const [x, y] = toScreen(q), bomb = q.kind === KIND.bomb, sz = s * (bomb ? V.heap.bomb + V.heap.perWeight * q.weight : V.heap.full) * 1.7, sp = Math.hypot(q.vx, q.vy) || 1, ux = q.vx / sp, uy = q.vy / sp, z = s * .3;
      if (!lo) { ctx.globalAlpha = .45; ctx.strokeStyle = bomb ? L.gold : L.boneShade; ctx.lineWidth = sz * .5; ctx.beginPath(); ctx.moveTo(x - ux * sz * 1.3, y - z - uy * sz * 1.3); ctx.lineTo(x, y - z); ctx.stroke(); }
      ctx.globalAlpha = .4; ctx.fillStyle = '#1e1a14'; ctx.beginPath(); ctx.ellipse(x, y + s * .2, sz * .5, sz * .5 * V.squash, 0, 0, TAU); ctx.fill();
      ctx.save(); ctx.translate(x, y - z); ctx.rotate(still ? 0 : q.spin); drawHeapShape(ctx, 0, 0, sz, q.kind, q.weight, 1, q.spin * .1, 1, lo); ctx.restore(); }
    for (const q of K.flashes) { if (!(q.life > 0)) continue; const u = 1 - q.life / q.max, [x, y] = toScreen(q);
      if (q.kind === 'burst' || q.kind === 'bomb' || q.kind === 'rise' || q.kind === 'crack') { n++; const m = q.kind === 'bomb' ? 12 : q.kind === 'crack' ? 5 : 8, rr = q.r * s * (q.kind === 'rise' ? .5 : .7), up = s * (q.kind === 'rise' ? 1.1 : .8);
        ctx.globalAlpha = .95 * (1 - u); ctx.strokeStyle = q.kind === 'bomb' ? L.goldLit : L.bone; ctx.lineWidth = Math.max(1.5, s * .05);
        for (let i = 0; i < (lo ? m / 2 : m); i++) { const a = i * 2.399 + q.x, d = rr * (still ? .7 : u), hz = up * (still ? .6 : Math.sin(Math.min(1, u * 1.4) * Math.PI)), bx = x + Math.cos(a) * d, by = y + Math.sin(a) * d * V.squash - hz;
          ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx + Math.cos(a * 3) * s * .1, by + Math.sin(a * 3) * s * .1); ctx.stroke(); } }
    }
  } finally { ctx.restore(); }
  return n;
}
