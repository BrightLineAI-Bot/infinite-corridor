// The Trephining Blade's and the Injector's presentation (trephining-blade.ts holds the rules). Presentation only: bake-once meshes,
// the Standard View's canvas drawing of the blade (carried and swinging), the Injector, every effect, the charge ring, the shrine and
// the icon. Close View holds the blade and the Injector as hero gear (close-view-models.ts HERO_GEAR) and draws every effect on its
// floor (combat-visuals.ts drawRangedEffects; the puddles through the renderer's ground pass). Nothing here allocates per frame.
//
// THE BLADE (original): a slender, slightly curved single-edged blade of dark garnet steel, its edge honed pale; along the spine
// near the guard a short toothed crown, a trephine's ring of teeth turned into the blade's back; a fuller that glows pale rose
// while it holds blood; a round toothed guard like the crown seen end-on; a bone grip bound in wine cord and a garnet pommel stone.
// Kindled Blood lights the edge and the fuller ember-orange.
// THE INJECTOR (original): a compact hand crossbow, a dark wood stock with a bone grip, short recurved limbs of blackened steel, and
// a magazine of three garnet glass ampoules riding over the stock; the loaded ampoule sits in the groove.
// EFFECTS: wine-red slashes (the shared swing sweep in the Blade's colours) and blood crescents with a rose core; the Clotted Ward,
// dark clots orbiting her inside a pale rose rim; the Red Undertow, branching veins that crawl out from her to each foe and burst up
// as tendrils; Kindled Blood, ember sparks off the blade and a warm halo; Heartstring, a fine rose thread drawn taut to its foe
// that snaps; Searing Bleed, ember drops off the foe; ampoules in flight; puddles of wine on the ground. Reduced motion holds every
// pulse, orbit and spark still; the low tier drops the second layers.
import { TREPHINING_BLADE as B, bladeBand, bladeBands, bladeShield, inPuddle } from './trephining-blade.js?v=r1571-0d14eaace995';
import { bloodFlameCharges, BLOODSTORM } from './bloodstorm.js?v=r1571-0d14eaace995'; // the Bloodstorm's blood-flame charges (1541): the blade coated, ember-hot
import { chargeRingSpec, ringFromBands, drawChargeRing, windowOf, CHARGE_RING_PASS } from './charge-ring.js?v=r1571-0d14eaace995';

const f = Object.freeze, L = B.look;
const TAU = Math.PI * 2;
const clamp = (x, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, Number.isFinite(x) ? x : lo));
const quiet = (game) => !!(game?.presentation?.reduceMotion || game?.presentation?.safeMode);
const low = (game) => game?.presentation?.effectiveQuality === 'low';
export const BLADE_LOOK = f({
  // Standard View sizes (tiles): the blade's length from the hand, its width, the crown's teeth; the Injector's size.
  std: f({ length: .74, width: .095, grip: .15, crown: .12, teeth: 5, guard: .075, injector: .3 }),
  // The swing sweep in the Blade's colours (melee-swing.ts drawSwingSweep's look; `blade` null: this module draws its own).
  swing: f({ wedge: '#5c0a24', cue: '#f4c6cf', glow: 'rgba(163,23,59,1)', edge: '#f4c6cf', blade: null, shaft: '#5c0a24', head: '#f4c6cf', lane: 0, laneFromHilt: false }),
  kindledSwing: f({ wedge: '#7d1233', cue: '#ffd2a0', glow: 'rgba(255,122,58,1)', edge: '#ffd2a0', blade: null, shaft: '#7d1233', head: '#ffd2a0', lane: 0, laneFromHilt: false }),
  crescent: f({ width: .16, arc: 1.2, trail: 3, radius: .72, drops: 4 }),
  ward: f({ radius: .8, clots: 9, spin: 1.4 }),
  vein: f({ branches: 3, segs: 5, jitter: .22 }),
});
const V = BLADE_LOOK;

// ---------------------------------------------------------------- the blade, drawn (Standard View; tiles scaled by `s` px)
// The blade along angle `a` from the hand at (hx, hy): grip behind, guard, blade out to `len` tiles. `kind`: 0 rest, 1 swinging,
// `hot` Kindled Blood (0..1).
// `edge` +1 puts the cutting edge on the side the angle turns toward (+n), -1 on the other: on a swing it is the stroke's own
// direction, so the curved, serrated edge leads and the spine trails (Tim, 2026-12-18).
export function drawBladeShape(ctx, hx, hy, a, s, len = V.std.length, hot = 0, glow = 0, still = false, t = 0, edgeSide = 1) {
  const c = Math.cos(a), sn = Math.sin(a), f = edgeSide < 0 ? -1 : 1, nx = -sn * f, ny = c * f, W = V.std.width * s, Lp = len * s, G = V.std.grip * s;
  const P = (u, w) => [hx + c * u + nx * w, hy + sn * u + ny * w];
  // grip and pommel
  ctx.lineCap = 'round'; ctx.strokeStyle = L.bone; ctx.lineWidth = Math.max(2, W * .7); ctx.beginPath(); ctx.moveTo(...P(-G, 0)); ctx.lineTo(...P(0, 0)); ctx.stroke();
  ctx.strokeStyle = L.wine; ctx.lineWidth = Math.max(1, W * .28); for (let i = 1; i < 4; i++) { const u = -G * i / 4; ctx.beginPath(); ctx.moveTo(...P(u - W * .2, -W * .35)); ctx.lineTo(...P(u + W * .2, W * .35)); ctx.stroke(); }
  ctx.fillStyle = L.garnet; ctx.beginPath(); ctx.arc(...P(-G - W * .25, 0), Math.max(1.5, W * .42), 0, TAU); ctx.fill();
  // the blade: a slight curve back, single edge on the +n side, the spine on -n
  ctx.fillStyle = L.garnet; ctx.beginPath();
  const edge = (u) => W * (.55 - .45 * u * u), bend = (u) => -W * .9 * u * u;
  ctx.moveTo(...P(0, -W * .5)); for (let i = 1; i <= 6; i++) { const u = i / 6; ctx.lineTo(...P(Lp * u, bend(u) - W * .5 * (1 - u))); }
  for (let i = 6; i >= 0; i--) { const u = i / 6; ctx.lineTo(...P(Lp * u, bend(u) + edge(u))); }
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = hot > 0 ? L.emberHot : L.rose; ctx.globalAlpha *= .9; ctx.lineWidth = Math.max(1, W * .22); ctx.beginPath(); // the honed edge
  for (let i = 0; i <= 6; i++) { const u = i / 6, q = P(Lp * u, bend(u) + edge(u) * .92); i ? ctx.lineTo(...q) : ctx.moveTo(...q); } ctx.stroke();
  const fl = clamp(glow + hot); if (fl > 0) { // the fuller, holding blood: pale rose, or ember while Kindled Blood burns
    ctx.strokeStyle = hot > 0 ? L.ember : L.roseGlow; ctx.lineWidth = Math.max(1, W * .2); ctx.globalAlpha = .4 + .5 * fl * (still ? 1 : .8 + .2 * Math.sin(t * 9)); ctx.beginPath();
    for (let i = 1; i <= 5; i++) { const u = .1 + .65 * i / 5, q = P(Lp * u, bend(u) + W * .05); i > 1 ? ctx.lineTo(...q) : ctx.moveTo(...q); } ctx.stroke(); ctx.globalAlpha = 1; }
  // the trephine crown on the spine near the guard: a short run of teeth
  ctx.fillStyle = L.steel; const T = V.std.teeth; for (let i = 0; i < T; i++) { const u0 = .04 + .26 * i / T, u1 = u0 + .26 / T, um = (u0 + u1) / 2, b = bend(um) - W * .5 * (1 - um);
    ctx.beginPath(); ctx.moveTo(...P(Lp * u0, b)); ctx.lineTo(...P(Lp * um, b - W * .55)); ctx.lineTo(...P(Lp * u1, b)); ctx.closePath(); ctx.fill(); }
  // the round toothed guard
  ctx.fillStyle = L.steelDark; ctx.beginPath(); const gr = V.std.guard * s; for (let i = 0; i < 12; i++) { const q = i * TAU / 12, r = i % 2 ? gr * .7 : gr; const x = hx + Math.cos(q) * r, y = hy + Math.sin(q) * r * .6; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.closePath(); ctx.fill();
  ctx.fillStyle = L.blood; ctx.beginPath(); ctx.arc(hx, hy, gr * .32, 0, TAU); ctx.fill();
}
// The blade carried, or on its swing (the live weighted swing's angle), or raised for a ritual. (x, y) her centre in px.
const SW = {};
export function drawBladeHeld(ctx, x, y, s, facing, game, now, swing = null) {
  const K = game?.blade, still = quiet(game), t = (Number(now) || 0) / 1000, coat = bloodFlameCharges(game), hot = K?.kindled > 0 || coat > 0 ? 1 : 0, glow = K && (K.owed > 0 || K.ward?.left > 0) ? .6 : .25;
  ctx.save(); try {
    if (swing && swing.weight > .02 && swing.phase !== 'recover') { // on the swing: the blade along its drawn angle from the hand
      const hx = x + Math.cos(swing.angle) * swing.hilt * s * .6, hy = y + Math.sin(swing.angle) * swing.hilt * s * .6;
      ctx.globalAlpha = clamp(swing.weight); drawBladeShape(ctx, hx, hy, swing.angle, s, Math.max(V.std.length, swing.tip * .82), hot, Math.max(glow, .5), still, t, swing.to >= swing.from ? 1 : -1); return;
    }
    const v = game?.player?.attackVisual, ritual = v?.weaponKind === 'trephining-blade' && v.bladeRitual && (Number(now) || 0) < (game.player.attackUntil || 0);
    const side = facing === 'left' ? -1 : 1, up = facing === 'up';
    const a = ritual ? -Math.PI / 2 + side * .25 : side > 0 ? .9 : Math.PI - .9; // raised for a ritual, else carried low and back
    const hx = x + side * s * .26, hy = y + s * (ritual ? -.05 : .02);
    if (up) ctx.globalAlpha = .85;
    drawBladeShape(ctx, hx, hy, a, s, V.std.length, hot, glow, still, t);
    if (hot && !still && !low(game)) { ctx.fillStyle = L.ember; for (let i = 0; i < 4; i++) { const u = .3 + .18 * i, q = (t * 3 + i * .37) % 1; ctx.globalAlpha = 1 - q; ctx.fillRect(hx + Math.cos(a) * V.std.length * s * u - 1, hy + Math.sin(a) * V.std.length * s * u - q * s * .4 - 1, 2.5, 2.5); } }
  } finally { ctx.restore(); }
}
export const bladeSwingLook = (game) => (game?.blade?.kindled > 0 ? V.kindledSwing : V.swing);
// The renderer's weighted swing for the Blade: the sweep in its colours, then its own blade along the swing.
export function drawBladeSwing(ctx, q, sx, sy, s, game, now, sweep) {
  sweep(ctx, q, sx, sy, s, bladeSwingLook(game));
  drawBladeHeld(ctx, sx(q.x), sy(q.y), s, game?.player?.facing, game, now, q);
}

// The Injector in her hand (Standard View; (x, y) her centre in px).
// `shot`: the shot's progress 0..1 (-1 when not firing): the bow kicks back and up (INJECTOR_STD_FIRE) and its string snaps
// forward to the limbs, with a pale flash at the groove; `load`: the next shot is an ampoule, seated from the magazine late in
// the shot. `still`: reduced motion (the kick halved, no flash).
export const INJECTOR_STD_FIRE = f({ kickAt: .07, recover: .42, back: .14, lift: .07, flash: .12, load: f([.42, .86]) });
export function drawInjectorHeld(ctx, x, y, s, facing, firing = false, shot = -1, load = false, still = false) {
  const F = INJECTOR_STD_FIRE, k = Number.isFinite(shot) && shot >= 0 && shot <= 1 ? shot : -1;
  const kick = k < 0 ? 0 : (k < F.kickAt ? k / F.kickAt : 1 - Math.min(1, (k - F.kickAt) / (F.recover - F.kickAt))) * (still ? .5 : 1);
  const side = facing === 'left' ? -1 : 1, S = V.std.injector * s, hx = x + side * s * .28 - side * S * F.back * kick, hy = y + s * .02 - (firing ? s * .05 : 0) - S * F.lift * kick;
  ctx.save(); try {
    ctx.fillStyle = L.bone; ctx.fillRect(hx + side * S * .05 - S * .06, hy + S * .05, S * .13, S * .3); // the grip, under the stock
    ctx.fillStyle = '#6a4a36'; ctx.fillRect(hx - (side < 0 ? S : 0), hy - S * .12, S, S * .24); ctx.fillStyle = '#3b2a22'; ctx.fillRect(hx - (side < 0 ? S : 0), hy + S * .06, S, S * .06); // the stock
    ctx.strokeStyle = '#2a262c'; ctx.lineWidth = Math.max(2, S * .08); ctx.beginPath(); // the limbs, recurved (flexing forward as the string snaps)
    const lx = hx + side * S * .8, flex = kick * S * .06; ctx.moveTo(lx - side * S * .12 + side * flex, hy - S * .5); ctx.quadraticCurveTo(lx + side * S * .1, hy, lx - side * S * .12 + side * flex, hy + S * .5); ctx.stroke();
    const nock = k >= 0 && k < F.recover ? lx - side * S * .04 : hx + side * S * .3; // loosed: the string runs straight to the limbs; drawn: back to the nut
    ctx.strokeStyle = L.rose; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(lx - side * S * .12 + side * flex, hy - S * .5); ctx.lineTo(nock, hy); ctx.lineTo(lx - side * S * .12 + side * flex, hy + S * .5); ctx.stroke(); // the string
    if (k >= 0 && k < F.flash && !still) { ctx.globalAlpha = 1 - k / F.flash; ctx.fillStyle = L.roseGlow; ctx.fillRect(lx + side * S * (side > 0 ? .1 : -.55), hy - S * .04, S * .45, S * .08); ctx.globalAlpha = 1; } // the loosing flash
    const seat = load && k >= 0 ? Math.max(0, Math.min(1, (k - F.load[0]) / (F.load[1] - F.load[0]))) : 0;
    for (let i = 0; i < 3; i++) { const ax = hx + side * S * (.15 + .18 * i), ay = hy - S * .25 + (i === 0 ? seat * S * .2 : 0); ctx.fillStyle = L.glass; ctx.fillRect(ax - S * .05, ay - S * .12, S * .1, S * .2); ctx.fillStyle = i === 0 && seat > 0 ? L.blood : L.roseGlow; ctx.fillRect(ax - S * .02, ay - S * .1, S * .03, S * .08); } // the ampoules (the first seated into the groove)
  } finally { ctx.restore(); }
}

// ---------------------------------------------------------------- the ground (renderer.ts ground pass; Close View captures it)
// The Injector's puddles in world pixels (`s` px a tile). Returns how many were drawn.
// The puddle's spread (2026-12-18 polish): it grows out over `grow` s from a third of its size with a small `overshoot`, over a dark
// `shadow` halo so it reads on every ground.
export const PUDDLE_STD = f({ grow: .3, overshoot: .25, shadow: .35 });
export function drawBladeGround(ctx, game, s, now = 0) {
  const K = game?.blade; if (!K || !(s > 0)) return 0; let n = 0; const still = quiet(game), t = now / 1000;
  for (const p of K.puddles) { if (!p.on) continue; n++;
    const k = Math.min(1, p.age / PUDDLE_STD.grow), fade = Math.min(1, p.left / .8), ease = still ? 1 : 1 + PUDDLE_STD.overshoot * Math.sin(Math.PI * k) * (1 - k), R = p.r * s * (still ? 1 : .3 + .7 * Math.sqrt(k)) * ease, x = p.x * s, y = p.y * s;
    ctx.save(); try {
      ctx.globalAlpha = PUDDLE_STD.shadow * fade; ctx.fillStyle = '#12020a'; ctx.beginPath(); ctx.ellipse(x, y + R * .04, R * 1.08, R * .68, 0, 0, TAU); ctx.fill(); // a dark halo: it reads on pale sand and snow as on dark loam
      ctx.globalAlpha = .7 * fade; ctx.fillStyle = L.wineDeep; ctx.beginPath(); // a lobed puddle, its shape fixed by its seed
      for (let i = 0; i <= 10; i++) { const q = i * TAU / 10, r = R * (.82 + .18 * Math.sin(q * 3 + p.seed)); const px = x + Math.cos(q) * r, py = y + Math.sin(q) * r * .62; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
      ctx.closePath(); ctx.fill();
      ctx.globalAlpha = .9 * fade; ctx.strokeStyle = '#2a0410'; ctx.lineWidth = Math.max(1, s * .03); ctx.stroke(); // the dark rim
      ctx.globalAlpha = .55 * fade; ctx.fillStyle = L.wine; ctx.beginPath(); ctx.ellipse(x - R * .1, y - R * .05, R * .62, R * .36, 0, 0, TAU); ctx.fill();
      if (p.age < .6 && !still) { const q = p.age / .6; ctx.globalAlpha = .6 * (1 - q); ctx.strokeStyle = L.rose; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(x, y, R * (.6 + .7 * q), R * (.6 + .7 * q) * .62, 0, 0, TAU); ctx.stroke(); } // the splash
      ctx.globalAlpha = .5 * fade * (still ? 1 : .7 + .3 * Math.sin(t * 2 + p.seed)); ctx.fillStyle = L.rose; ctx.beginPath(); ctx.ellipse(x - R * .3, y - R * .16, R * .14, R * .06, -.3, 0, TAU); ctx.fill(); // the sheen
      if (!low(game)) { ctx.globalAlpha = .8 * fade; ctx.strokeStyle = L.glass; ctx.lineWidth = Math.max(1, s * .02); for (let i = 0; i < 3; i++) { const q = p.seed + i * 2.1, r = R * .55; ctx.beginPath(); ctx.moveTo(x + Math.cos(q) * r, y + Math.sin(q) * r * .6); ctx.lineTo(x + Math.cos(q) * r + s * .06, y + Math.sin(q) * r * .6 - s * .03); ctx.stroke(); } } // glass shards
    } finally { ctx.restore(); }
  }
  return n;
}

// ---------------------------------------------------------------- effects (combat-visuals.ts drawRangedEffects; both views)
// `capture` (Close View's floor pass, combat-visuals.ts projectedShots): Close View draws these as models (trephining-blade-cv.ts), so
// only the "no blood" ring is left for the floor here.
export function drawBladeEffects(ctx, game, toScreen, s, t, capture = null) {
  const K = game?.blade; if (!K) return; const p = game.player, still = quiet(game), lo = low(game), hot = K.kindled > 0;
  ctx.save(); try {
    const [px, py] = toScreen({ x: p.x + .5, y: p.y + .45 });
    if (capture) { if (K.noBlood > 0) { ctx.globalAlpha = .6 * K.noBlood; ctx.strokeStyle = '#8b8490'; ctx.lineWidth = 2; ctx.setLineDash([3, 4]); ctx.beginPath(); ctx.arc(px, py, s * .5, 0, TAU); ctx.stroke(); ctx.setLineDash([]); } return; }
    // Kindled Blood: a warm halo at her feet and rising sparks
    if (hot) { const k = Math.min(1, K.kindled / 1.5); ctx.globalAlpha = .28 * k; ctx.fillStyle = L.ember; ctx.beginPath(); ctx.ellipse(px, py + s * .32, s * .6, s * .24, 0, 0, TAU); ctx.fill();
      // ember tongues licking up round her (a ring of flame shapes), and rising sparks
      for (let i = 0; i < (lo ? 5 : 9); i++) { const a = i * TAU / (lo ? 5 : 9) + (still ? 0 : t * .8), fl = still ? .8 : .7 + .3 * Math.sin(t * 11 + i * 2.1), bx = px + Math.cos(a) * s * .42, by = py + s * .3 + Math.sin(a) * s * .16, h = s * (.32 + .12 * (i % 3)) * fl;
        ctx.globalAlpha = .55 * k; ctx.fillStyle = i % 2 ? L.ember : L.blood; ctx.beginPath(); ctx.moveTo(bx - s * .06, by); ctx.quadraticCurveTo(bx - s * .05, by - h * .6, bx, by - h); ctx.quadraticCurveTo(bx + s * .05, by - h * .6, bx + s * .06, by); ctx.closePath(); ctx.fill(); }
      if (!lo) for (let i = 0; i < 8; i++) { const q = still ? i / 8 : (t * .9 + i / 8) % 1, a = i * 1.7; ctx.globalAlpha = (1 - q) * .95 * k; ctx.fillStyle = i % 2 ? L.ember : L.emberHot; ctx.fillRect(px + Math.cos(a) * s * .38 - 1.5, py + s * .2 - q * s * 1.1, 3, 3); } }
    // the Clotted Ward: clots orbiting inside a pale rose rim
    if (K.ward.left > 0 && K.ward.absorb > 0) { const W = V.ward, R = W.radius * s, k = Math.min(1, K.ward.left / .5), full = clamp(K.ward.absorb / Math.max(1, (game.save?.maxHp || 60) * B.ward.cost * B.ward.absorb));
      ctx.globalAlpha = .13 * k; ctx.fillStyle = L.wine; ctx.beginPath(); ctx.ellipse(px, py, R, R * .8, 0, 0, TAU); ctx.fill(); // the clotted membrane
      ctx.globalAlpha = .7 * k; ctx.strokeStyle = L.garnet; ctx.lineWidth = Math.max(3, s * .09); ctx.stroke();
      ctx.globalAlpha = .85 * k; ctx.strokeStyle = L.rose; ctx.lineWidth = Math.max(1.5, s * .03); ctx.beginPath(); ctx.ellipse(px, py, R * 1.02, R * .82, 0, 0, TAU); ctx.stroke();
      const n = Math.max(2, Math.round(W.clots * (.4 + .6 * full))); for (let i = 0; i < n; i++) { const a = i * TAU / W.clots + (still ? 0 : t * W.spin), r = R * .78;
        const cx = px + Math.cos(a) * r, cy = py + Math.sin(a) * r * .8, cr = s * (.075 + .025 * (i % 3)); ctx.globalAlpha = .95 * k; ctx.fillStyle = L.wineDeep; ctx.beginPath(); // an irregular clot
        for (let j = 0; j < 6; j++) { const b = j * TAU / 6 + i, rr = cr * (.75 + .25 * Math.sin(j * 2.3 + i)); j ? ctx.lineTo(cx + Math.cos(b) * rr, cy + Math.sin(b) * rr) : ctx.moveTo(cx + Math.cos(b) * rr, cy + Math.sin(b) * rr); } ctx.closePath(); ctx.fill();
        ctx.fillStyle = L.garnet; ctx.beginPath(); ctx.arc(cx, cy, cr * .6, 0, TAU); ctx.fill();
        if (!lo) { ctx.fillStyle = L.blood; ctx.beginPath(); ctx.arc(px + Math.cos(a) * r - s * .015, py + Math.sin(a) * r * .8 - s * .015, s * .025, 0, TAU); ctx.fill(); } } }
    // Overflow: a pale rose shell, thicker the more it holds
    if (K.overflow.ward > 0) { const k = clamp(K.overflow.ward / Math.max(1, (game.save?.maxHp || 60) * B.injector.overflow.cap)), pulse = still ? 1 : .85 + .15 * Math.sin(t * 3);
      ctx.globalAlpha = (.08 + .14 * k) * pulse; ctx.fillStyle = L.roseGlow; ctx.beginPath(); ctx.ellipse(px, py - s * .15, s * .52, s * .66, 0, 0, TAU); ctx.fill(); // the brimming shell
      ctx.globalAlpha = (.35 + .45 * k) * pulse; ctx.strokeStyle = L.roseGlow; ctx.lineWidth = Math.max(1, s * .02 + s * .04 * k); ctx.stroke();
      if (!lo) { ctx.globalAlpha = .5 * k; ctx.fillStyle = L.rose; for (let i = 0; i < 3; i++) { const a = (still ? 0 : t * 1.3) + i * 2.1; ctx.beginPath(); ctx.arc(px + Math.cos(a) * s * .48, py - s * .15 + Math.sin(a) * s * .6, s * .035, 0, TAU); ctx.fill(); } } } // droplets brimming over
    // the veins of the Red Undertow: branching lines from her to each foe, then tendrils bursting up
    for (const v of K.veins) { if (!v.on) continue; const [vx, vy] = toScreen(v), rise = v.erupted ? 1 : clamp(v.t / Math.max(.05, B.undertow.rise));
      ctx.strokeStyle = L.blood; ctx.lineCap = 'round';
      for (let b = 0; b < V.vein.branches; b++) { let x0 = px, y0 = py + s * .25; // tapering segments, each a little thinner, with a twig off every other joint
        for (let i = 1; i <= V.vein.segs; i++) { const u = i / V.vein.segs * rise, j = Math.sin(v.seed + b * 2.3 + i * 1.9) * V.vein.jitter * s * (1 - Math.abs(u - .5) * 2 * .5);
          const x = px + (vx - px) * u + j * (b - 1), y = py + s * .25 + (vy - py - s * .25 + s * .2) * u + j * .5;
          ctx.globalAlpha = .9; ctx.strokeStyle = b ? L.wine : L.blood; ctx.lineWidth = Math.max(1, s * (.075 - .016 * b) * (1 - .55 * i / V.vein.segs)); ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x, y); ctx.stroke();
          if (!lo && i % 2 === 0 && i < V.vein.segs) { const tw = Math.sin(v.seed * 3 + i + b) > 0 ? 1 : -1; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - (vy - py) / Math.max(1, Math.hypot(vx - px, vy - py)) * s * .18 * tw, y + (vx - px) / Math.max(1, Math.hypot(vx - px, vy - py)) * s * .18 * tw); ctx.stroke(); }
          x0 = x; y0 = y; } }
      if (v.erupted) { const k = v.ticks === 0 ? 1 - clamp(v.t / .3) * .5 : .45; ctx.strokeStyle = L.wine; ctx.lineWidth = Math.max(2, s * .07);
        for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + (i - 2) * .38 + Math.sin(v.seed + i) * .1, h = s * (.55 + .2 * (i % 2)) * k; ctx.globalAlpha = .9 * k; ctx.beginPath(); ctx.moveTo(vx + (i - 2) * s * .06, vy + s * .2); ctx.quadraticCurveTo(vx + Math.cos(a) * h * .4, vy + s * .2 + Math.sin(a) * h * .5, vx + Math.cos(a) * h * .7, vy + s * .2 + Math.sin(a) * h); ctx.stroke(); }
        ctx.fillStyle = L.rose; ctx.globalAlpha = .7 * k; ctx.beginPath(); ctx.arc(vx, vy + s * .2, s * .07, 0, TAU); ctx.fill(); } }
    // Heartstring's threads: a fine taut line, tightening as the snap nears
    for (const th of K.threads) { if (!th.on || !th.foe) continue; const [ex, ey] = toScreen({ x: th.foe.x + .5, y: th.foe.y + .45 }), k = 1 - clamp(th.left / B.awakened.delay);
      ctx.globalAlpha = .45 + .5 * k; ctx.strokeStyle = L.roseGlow; ctx.lineWidth = 1 + k * 1.5; ctx.beginPath(); ctx.moveTo(px, py - s * .1); ctx.quadraticCurveTo((px + ex) / 2, (py + ey) / 2 - s * .4 * (1 - k), ex, ey); ctx.stroke();
      ctx.fillStyle = L.blood; ctx.beginPath(); ctx.arc(ex, ey, s * (.06 + .04 * k), 0, TAU); ctx.fill(); }
    // Searing Bleed: ember drops off the foe
    for (const b of K.bleeds) { if (!b.on || !b.foe) continue; const [ex, ey] = toScreen({ x: b.foe.x + .5, y: b.foe.y + .45 });
      ctx.globalAlpha = .35 * (still ? 1 : .75 + .25 * Math.sin(t * 13 + b.left * 7)); ctx.strokeStyle = L.ember; ctx.lineWidth = Math.max(1.5, s * .04); ctx.beginPath(); ctx.ellipse(ex, ey + s * .25, s * .34, s * .13, 0, 0, TAU); ctx.stroke(); // seared: an ember ring at its feet
      for (let i = 0; i < (lo ? 1 : 3); i++) { const q = still ? .5 : (t * 1.4 + i / 3 + b.left) % 1; ctx.globalAlpha = (1 - q) * .95; ctx.fillStyle = i === 1 ? L.emberHot : i ? L.ember : L.blood; ctx.beginPath(); ctx.ellipse(ex + (i - 1) * s * .14, ey - s * .25 + q * s * .55, s * .045, s * .075, 0, 0, TAU); ctx.fill(); } }
    // crescents: a wine crescent with a rose core (ember while Kindled Blood burns), trailing
    for (const c of K.crescentPool) { if (!c.on) continue; const [cx, cy] = toScreen(c), a = Math.atan2(c.dy, c.dx), C = V.crescent, R = s * C.radius;
      if (!lo) for (let d = 0; d < C.drops; d++) { const back = (d + 1) * .22 * s, sd = ((d * 37) % 7 - 3) * .08 * s; ctx.globalAlpha = .7 - d * .15; ctx.fillStyle = hot ? L.ember : L.blood; ctx.beginPath(); ctx.arc(cx - c.dx * back - c.dy * sd, cy - c.dy * back + c.dx * sd, s * (.05 - d * .008), 0, TAU); ctx.fill(); } // the blood it sheds
      for (let k = lo ? 0 : C.trail - 1; k >= 0; k--) { const bx = cx - c.dx * s * .18 * k, by = cy - c.dy * s * .18 * k; ctx.globalAlpha = k ? .25 / k : 1;
        ctx.fillStyle = hot ? L.ember : L.blood; ctx.beginPath(); ctx.arc(bx, by, R, a - C.arc, a + C.arc); ctx.arc(bx - c.dx * R * .45, by - c.dy * R * .45, R * .85, a + C.arc * .9, a - C.arc * .9, true); ctx.closePath(); ctx.fill(); }
      ctx.globalAlpha = 1; ctx.strokeStyle = L.wineDeep; ctx.lineWidth = Math.max(1.5, s * .03); ctx.beginPath(); ctx.arc(cx, cy, R, a - C.arc, a + C.arc); ctx.stroke(); // the dark outer edge
      ctx.globalAlpha = .95; ctx.strokeStyle = hot ? L.emberHot : L.rose; ctx.lineWidth = Math.max(1.5, s * .045); ctx.beginPath(); ctx.arc(cx - c.dx * R * .08, cy - c.dy * R * .08, R * .9, a - C.arc * .7, a + C.arc * .7); ctx.stroke(); }
    // the Injector's shots (in the shared shot list): a bolt (a dark shaft, a steel head, pale fletching) or a garnet ampoule
    for (const q of game.projectiles || []) { if (!q.injector || q.dead) continue; const [ax, ay] = toScreen(q), m = Math.hypot(q.dx, q.dy) || 1, ux = q.dx / m, uy = q.dy / m, lift = s * .25, gx = ax, gy = ay - lift;
      if (q.ampoule) { const a = Math.atan2(uy, ux) + (still ? 0 : (q.age || 0) * 14);
        ctx.globalAlpha = .35; ctx.strokeStyle = L.blood; ctx.lineWidth = Math.max(1.5, s * .04); ctx.beginPath(); ctx.moveTo(ax - ux * s * .6, ay - s * .2 - uy * s * .6); ctx.lineTo(gx, gy); ctx.stroke(); // its streak
        if (!still && !lo) for (let d = 0; d < 2; d++) { const back = (d + 1) * s * .2, fall = (((q.age || 0) * 2.2 + d * .37) % 1) * s * .22; ctx.globalAlpha = .85 - d * .3; ctx.fillStyle = L.blood; ctx.beginPath(); ctx.ellipse(gx - ux * back, gy - uy * back + fall, s * .03, s * .045, 0, 0, TAU); ctx.fill(); } // garnet drips falling away
        ctx.save(); ctx.translate(gx, gy); ctx.rotate(a); ctx.globalAlpha = 1; ctx.fillStyle = L.wineDeep; ctx.fillRect(-s * .13, -s * .065, s * .26, s * .13); ctx.fillStyle = L.garnet; ctx.fillRect(-s * .09, -s * .055, s * .18, s * .11); ctx.fillStyle = L.glass; ctx.fillRect(-s * .12, -s * .055, s * .03, s * .11); ctx.fillRect(s * .09, -s * .055, s * .02, s * .11); ctx.fillStyle = L.steel; ctx.fillRect(s * .11, -s * .045, s * .04, s * .09); ctx.fillStyle = L.roseGlow; ctx.fillRect(-s * .07, -s * .04, s * .1, s * .022); ctx.restore(); } // tumbling garnet glass
      else { const L2 = s * .56, tx = gx + ux * L2 * .5, ty = gy + uy * L2 * .5, bx = gx - ux * L2 * .5, by = gy - uy * L2 * .5, nx = -uy * s * .05, ny = ux * s * .05;
        const tl = s * Math.min(.95, (q.age || 0) * 14); ctx.globalAlpha = .6; ctx.strokeStyle = '#fbe3e6'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(bx - ux * tl, by - uy * tl); ctx.lineTo(bx, by); ctx.stroke(); ctx.globalAlpha = .25; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(bx - ux * tl * .5, by - uy * tl * .5); ctx.lineTo(bx, by); ctx.stroke(); // its thin pale trail
        ctx.globalAlpha = 1; ctx.strokeStyle = '#4a3326'; ctx.lineWidth = Math.max(2.5, s * .06); ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(tx, ty); ctx.stroke(); // the shaft
        ctx.fillStyle = L.steel; ctx.beginPath(); ctx.moveTo(tx + ux * s * .12, ty + uy * s * .12); ctx.lineTo(tx + nx, ty + ny); ctx.lineTo(tx - nx, ty - ny); ctx.closePath(); ctx.fill(); // the head
        ctx.fillStyle = L.rose; ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx - ux * s * .1 + nx * 1.6, by - uy * s * .1 + ny * 1.6); ctx.lineTo(bx + ux * s * .05, by + uy * s * .05); ctx.lineTo(bx - ux * s * .1 - nx * 1.6, by - uy * s * .1 - ny * 1.6); ctx.closePath(); ctx.fill(); } } // the fletching
    // flashes: the ward setting, the undertow's pulse, Kindled Blood's ignition, a crescent's end, a snap, an ampoule breaking
    for (const q of K.flashes) { if (!(q.life > 0)) continue; const k = q.life / q.max, [x, y] = toScreen(q), R = q.r * s * (still ? 1 : 1.25 - .25 * k);
      const col = q.kind === 'kindled' ? L.ember : q.kind === 'ward' || q.kind === 'snap' ? L.rose : L.blood;
      ctx.globalAlpha = .7 * k; ctx.strokeStyle = col; ctx.lineWidth = Math.max(2, s * .06 * k); ctx.beginPath(); ctx.ellipse(x, y, R, R * .75, 0, 0, TAU); ctx.stroke();
      if (q.kind === 'ampoule') { const tau = (1 - k) * q.max, zl = (q.z || 0) * s; // (2026-12-18 polish) glass flung and falling, a crown of blood; on a foe or wall it sprays up
        if (zl > s * .2 && !still) { ctx.globalAlpha = .8 * k; ctx.fillStyle = L.blood; ctx.beginPath(); ctx.ellipse(x, y - zl, s * (.12 + .3 * (1 - k)), s * (.18 + .35 * (1 - k)), 0, 0, TAU); ctx.fill(); }
        if (!lo) for (let i = 0; i < 6; i++) { const a = i * 1.05 + .3 + i * .3, v = s * (1.1 + .5 * ((i * .618) % 1)), hz = Math.max(0, zl + s * (1.1 * tau - 4.5 * tau * tau)), r = still ? R * .8 : v * tau;
          ctx.globalAlpha = Math.min(1, k * 2.5); ctx.fillStyle = i % 2 ? L.glass : L.roseGlow; ctx.save(); ctx.translate(x + Math.cos(a) * r, y + Math.sin(a) * r * .7 - hz); ctx.rotate(still ? a : tau * 14 + i); ctx.fillRect(-s * .05, -s * .015, s * .1, s * .03); ctx.restore(); }
        if (!still) for (let i = 0; i < 5; i++) { const a = i * 1.26 + .2, r = s * .9 * tau, hz = Math.max(0, zl + s * (1.6 * tau - 5.5 * tau * tau)); ctx.globalAlpha = Math.min(1, k * 2); ctx.fillStyle = L.blood; ctx.beginPath(); ctx.ellipse(x + Math.cos(a) * r, y + Math.sin(a) * r * .7 - hz, s * .04, s * .06, 0, 0, TAU); ctx.fill(); } }
      if (q.kind === 'drink') { const [hx2, hy2] = toScreen({ x: p.x + .5, y: p.y + .45 }); for (let d = 0; d < 5; d++) { const w = still ? (d + 1) / 6 : Math.max(0, Math.min(1, (1 - k) * 1.5 - d * .12)); if (!(w > 0) || w >= 1) continue;
          ctx.globalAlpha = Math.min(1, k * 2); ctx.fillStyle = d % 2 ? L.roseGlow : L.blood; ctx.beginPath(); ctx.arc(x + (hx2 - x) * w, y + (hy2 - s * .35 - y) * w - Math.sin(Math.PI * w) * s * .5, s * .05, 0, TAU); ctx.fill(); } } } // Overflow's drink, flowing to her
    // (2026-12-18 polish) a foe standing in a puddle pulses at its feet; Frenzy's stacks as garnet pips over her head
    if (K.puddles.some((q) => q.on)) for (const e of game.enemies || []) { if (!e || e.dead || !inPuddle(game, e)) continue; const [ex2, ey2] = toScreen({ x: e.x + .5, y: e.y + .45 }), w = still ? .5 : .5 + .5 * Math.sin(t * 5 + e.x * 3.1);
      ctx.globalAlpha = .5 + .4 * w; ctx.strokeStyle = L.glass; ctx.lineWidth = Math.max(1.5, s * .04); ctx.beginPath(); ctx.ellipse(ex2, ey2 + s * .25, s * (.3 + .08 * w), s * (.12 + .03 * w), 0, 0, TAU); ctx.stroke(); }
    { const n = Math.max(0, Math.min(B.injector.frenzy.stacks, Number(K.frenzy?.stacks) || 0)); if (n > 0) { const [fx2, fy2] = toScreen({ x: p.x + .5, y: p.y + .45 }); for (let i = 0; i < B.injector.frenzy.stacks; i++) { ctx.globalAlpha = i < n ? 1 : .25; ctx.fillStyle = i < n ? L.blood : L.wineDeep; ctx.beginPath(); ctx.arc(fx2 + (i - 2) * s * .12, fy2 - s * .95, s * .045, 0, TAU); ctx.fill(); } } }
    // "no blood": a brief grey ring where she stands
    if (K.noBlood > 0) { ctx.globalAlpha = .6 * K.noBlood; ctx.strokeStyle = '#8b8490'; ctx.lineWidth = 2; ctx.setLineDash([3, 4]); ctx.beginPath(); ctx.arc(px, py, s * .5, 0, TAU); ctx.stroke(); ctx.setLineDash([]); }
    if (!CHARGE_RING_PASS.deferred) drawBladeRing(ctx, game, toScreen, s, t);
  } finally { ctx.restore(); }
}
// The Blade's charge ring (combat-visuals.ts draws every ring last). The full band greys while Kindled Blood is on cooldown.
const RING = chargeRingSpec({ small: L.ring.small, medium: L.ring.medium, full: L.ring.full, track: L.ring.track });
export function drawBladeRing(ctx, game, toScreen, s, t) {
  const H = game?.weaponArts?.hold, K = game?.blade, p = game?.player; if (!H?.on || !p || !game.bladeLadder?.()) return null;
  const k = typeof game.chargeQuicken === 'function' ? Number(game.chargeQuicken(B.breath.span)) || 1 : 1, b = bladeBands(k);
  ringFromBands(RING, b, H.held, k, windowOf(game), true); RING.flash = K ? K.bandFlash / .35 : 0; RING.fullOff = !!(K && K.cd.kindled > 0);
  const [x, y] = toScreen({ x: p.x + .5, y: p.y + .45 });
  ctx.save(); try { return drawChargeRing(ctx, x, y, .66 * s, RING, quiet(game), t); } finally { ctx.restore(); }
}

// ---------------------------------------------------------------- the HUD (main.ts updateHud)
export function bladeHud(game) {
  const K = game?.blade, max = Math.max(1, Number(game?.save?.maxHp) || 60), H = game?.weaponArts?.hold;
  const k = typeof game?.chargeQuicken === 'function' ? Number(game.chargeQuicken(B.breath.span)) || 1 : 1;
  return {
    holding: !!H?.on, band: H?.on ? bladeBand(H.held, k) : '', armed: !!game?.weaponArts?.armed, presses: Number(game?.weaponArts?.presses) || 0,
    owed: K ? K.owed / max : 0, shield: bladeShield(game) / max, kindled: K ? K.kindled : 0, blood: !!game && (game.player?.hp || 0) > max * B.blood.floor,
    cost: Math.round(B.blood.slash * (K?.kindled > 0 ? B.kindled.costMul : 1) * 1000) / 10, frenzy: K ? K.frenzy.stacks : 0,
    cd: K ? K.cd : null, flame: bloodFlameCharges(game), bank: BLOODSTORM.viscera.bank, // the Bloodstorm's banked blood-flame charges (1541)
  };
}

// ---------------------------------------------------------------- the shrine and the icon
export function drawBladeShrine(ctx, o, s) {
  const x = (o.x + .5) * s, y = (o.y + .5) * s, open = o.state === 'opened';
  ctx.save(); try {
    ctx.fillStyle = '#3b3438'; ctx.fillRect(x - s * .34, y - s * .05, s * .68, s * .3); ctx.fillStyle = '#524950'; ctx.fillRect(x - s * .3, y - s * .1, s * .6, s * .08); // the stone table
    ctx.fillStyle = open ? L.wineDeep : L.wine; ctx.beginPath(); ctx.ellipse(x, y - s * .1, s * .22, s * .07, 0, 0, TAU); ctx.fill(); // the basin
    if (!open) { drawBladeShape(ctx, x - s * .25, y - s * .18, -.12, s, .5, 0, .6); ctx.fillStyle = L.glass; ctx.fillRect(x + s * .12, y - s * .32, s * .07, s * .16); } // the blade laid across it, an ampoule standing
  } finally { ctx.restore(); }
}
// The Injector's overturned infirmary cart (injector-find.ts; Standard View, a top-down tile): a wooden cart tipped on its side, one
// wheel up, a wine cloth hanging off it and blood-glass ampoules spilled across the grass; the hand crossbow lies among them
// until taken. Wood and spilled glass, where the reliquary is stone and a basin.
export function drawInjectorCart(ctx, o, s) {
  const x = (o.x + .5) * s, y = (o.y + .5) * s, open = o.state === 'opened';
  ctx.save(); try {
    ctx.fillStyle = '#3b2a22'; ctx.fillRect(x - s * .36, y - s * .16, s * .58, s * .3); // the cart bed, on its side
    ctx.fillStyle = '#6a4a36'; for (let i = 0; i < 3; i++) ctx.fillRect(x - s * .34, y - s * .14 + i * s * .09, s * .54, s * .06); // its planks
    ctx.strokeStyle = '#2a1d18'; ctx.lineWidth = Math.max(1.5, s * .05); ctx.beginPath(); ctx.arc(x + s * .26, y - s * .12, s * .13, 0, TAU); ctx.stroke(); // the wheel, up
    ctx.beginPath(); for (let k = 0; k < 3; k++) { const a = k * Math.PI / 3; ctx.moveTo(x + s * .26 - Math.cos(a) * s * .13, y - s * .12 - Math.sin(a) * s * .13); ctx.lineTo(x + s * .26 + Math.cos(a) * s * .13, y - s * .12 + Math.sin(a) * s * .13); } ctx.stroke();
    ctx.fillStyle = open ? L.wineDeep : L.wine; ctx.beginPath(); if (open) { ctx.moveTo(x - s * .36, y - s * .16); ctx.lineTo(x + s * .02, y - s * .16); ctx.lineTo(x - s * .02, y - s * .3); ctx.lineTo(x - s * .38, y - s * .28); } else { ctx.moveTo(x - s * .36, y - s * .16); ctx.lineTo(x - s * .1, y - s * .16); ctx.lineTo(x - s * .16, y + s * .24); ctx.lineTo(x - s * .4, y + s * .2); } ctx.closePath(); ctx.fill(); // the cloth (emptied: thrown back over the bed)
    for (let i = 0; i < (open ? 2 : 4); i++) { const ax = x - s * .2 + i * s * .13, ay = y + s * .26 + (i % 2) * s * .05; ctx.fillStyle = L.glass; ctx.fillRect(ax - s * .03, ay - s * .06, s * .06, s * .1); ctx.fillStyle = L.blood; ctx.fillRect(ax - s * .02, ay - s * .01, s * .04, s * .04); } // spilled ampoules
    if (!open) { ctx.fillStyle = '#2a262c'; ctx.fillRect(x + s * .02, y + s * .2, s * .3, s * .05); ctx.strokeStyle = L.rose; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x + s * .3, y + s * .12); ctx.lineTo(x + s * .22, y + s * .22); ctx.lineTo(x + s * .3, y + s * .32); ctx.stroke(); } // the Injector, waiting
  } finally { ctx.restore(); }
}
export function drawInjectorCartIcon(ctx, x, y, size) { drawInjectorCart(ctx, { x: x / size - .5, y: y / size - .5, state: 'closed' }, size); }
export function drawBladeIcon(ctx, x, y, size) {
  ctx.save(); try { drawBladeShape(ctx, x - size * .32, y + size * .3, -Math.PI / 4, size * 1.25, .62, 0, .7); } finally { ctx.restore(); }
}

// ---------------------------------------------------------------- Close View meshes (bake once; 9 floats a vertex: position, normal, rgb)
const hex = (h) => parseInt(h.slice(1), 16);
const rgb = (h) => [(h >> 16 & 255) / 255, (h >> 8 & 255) / 255, (h & 255) / 255];
function tri(out, a, b, c, col) { const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz); if (!(l > 1e-12)) return; nx /= l; ny /= l; nz /= l;
  const k = rgb(col); for (const p of [a, b, c]) out.push(p[0], p[1], p[2], nx, ny, nz, k[0], k[1], k[2]); }
const quad = (o, a, b, c, d, col) => { tri(o, a, b, c, col); tri(o, a, c, d, col); };
const mesh = (list) => ({ mesh: Float32Array.from(list), px: 0, py: 0, pz: 0, swing: 0 });
// The blade in recipe space (the hero's held gear: grip at (.17, -.25, .79), +Z up the blade). 94 triangles (inside held gear's 96).
export const BLADE_MESH = f({ base: .86, tip: 1.62, width: .055, thick: .012, bend: .05, grip: f([.6, .8]), gripR: .02 });
function bladeParts() {
  const X = .17, Y = -.25, M = BLADE_MESH, steel = [], edge = [], hilt = [], glow = [];
  const N = 6, st = (i) => { const u = i / N, z = M.base + (M.tip - M.base) * u, w = M.width * (1 - .7 * u * u), b = -M.bend * u * u; return { z, w, b, t: M.thick * (1 - .6 * u) }; };
  // the blade: a wedge section (spine thick, edge thin) lofted through N stations, curving back toward the spine; 4 faces a span
  for (let i = 0; i < N; i++) { const a = st(i), c = st(i + 1);
    const A = [[X + a.t, Y + a.b - a.w * .45, a.z], [X - a.t, Y + a.b - a.w * .45, a.z], [X, Y + a.b + a.w, a.z]], C = [[X + c.t, Y + c.b - c.w * .45, c.z], [X - c.t, Y + c.b - c.w * .45, c.z], [X, Y + c.b + c.w, c.z]];
    quad(steel, A[0], C[0], C[2], A[2], hex(L.garnet)); quad(steel, A[2], C[2], C[1], A[1], hex(L.garnet)); quad(steel, A[1], C[1], C[0], A[0], hex(L.steelDark));
    // the honed edge: a thin pale strip along the edge line
    quad(edge, [X + .002, Y + a.b + a.w * .82, a.z], [X + .002, Y + c.b + c.w * .82, c.z], [X + .002, Y + c.b + c.w, c.z], [X + .002, Y + a.b + a.w, a.z], hex(L.rose)); }
  { const a = st(N); tri(steel, [X + a.t, Y + a.b - a.w * .45, a.z], [X, Y + a.b + a.w, a.z], [X, Y + a.b + .01, M.tip + .06], hex(L.garnet)); tri(steel, [X, Y + a.b + a.w, a.z], [X - a.t, Y + a.b - a.w * .45, a.z], [X, Y + a.b + .01, M.tip + .06], hex(L.garnet)); }
  // the fuller's glow: a strip down the blade's face (lit pale rose)
  for (let i = 1; i < 4; i++) { const a = st(i), c = st(i + 1); quad(glow, [X + a.t + .001, Y + a.b, a.z], [X + c.t + .001, Y + c.b, c.z], [X + c.t + .001, Y + c.b + c.w * .25, c.z], [X + a.t + .001, Y + a.b + a.w * .25, a.z], hex(L.roseGlow)); }
  // the trephine crown: five teeth on the spine near the guard
  for (let i = 0; i < 5; i++) { const z0 = M.base + .02 + i * .035, s0 = st(0); tri(edge, [X, Y + s0.b - s0.w * .45, z0], [X, Y + s0.b - s0.w * .45, z0 + .03], [X, Y + s0.b - s0.w * .9, z0 + .015], hex(L.steel)); tri(edge, [X, Y + s0.b - s0.w * .45, z0 + .03], [X, Y + s0.b - s0.w * .45, z0], [X, Y + s0.b - s0.w * .9, z0 + .015], hex(L.steel)); }
  // the round toothed guard: a ring of 8 teeth (16)
  for (let i = 0; i < 8; i++) { const q0 = i * TAU / 8, q1 = (i + 1) * TAU / 8, qm = (q0 + q1) / 2, r = .07, z = M.base - .01;
    tri(hilt, [X, Y, z], [X + Math.cos(q0) * r * .7, Y + Math.sin(q0) * r * .7, z], [X + Math.cos(qm) * r, Y + Math.sin(qm) * r, z], hex(L.steelDark)); tri(hilt, [X, Y, z], [X + Math.cos(qm) * r, Y + Math.sin(qm) * r, z], [X + Math.cos(q1) * r * .7, Y + Math.sin(q1) * r * .7, z], hex(L.steelDark)); }
  // the bone grip (a 4-sided tube, 8) and the garnet pommel (4)
  const R = M.gripR, ring = (z, t) => [0, 1, 2, 3].map((i) => [X + Math.cos(i * TAU / 4 + t) * R, Y + Math.sin(i * TAU / 4 + t) * R, z]), g0 = ring(M.grip[0], 0), g1 = ring(M.grip[1], .4);
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; quad(hilt, g0[i], g0[j], g1[j], g1[i], i % 2 ? hex(L.bone) : hex(L.wine)); }
  { const top = [X, Y, M.grip[0] - .05]; for (let i = 0; i < 4; i++) tri(hilt, g0[(i + 1) % 4], g0[i], top, hex(L.garnet)); }
  return f([mesh(steel), mesh(edge), mesh(hilt), mesh(glow)]);
}
export const BLADE_HERO_GEAR = bladeParts();
// The Injector in recipe space (grip at (.17, -.25, .79), +Z forward along the bolt groove when held): a stock, limbs, three ampoules. 52 triangles.
function injectorParts() {
  const X = .17, Y = -.25, Z = .79, wood = [], steel = [], glass = [];
  const box = (o, x0, x1, y0, y1, z0, z1, col) => { quad(o, [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], col); quad(o, [x1, y1, z0], [x0, y1, z0], [x0, y1, z1], [x1, y1, z1], col);
    quad(o, [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1], col); quad(o, [x0, y1, z0], [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], col); quad(o, [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], col); }; // 10 triangles (no bottom)
  box(wood, X - .02, X + .02, Y - .025, Y + .025, Z - .04, Z + .26, hex('#6a4a36'));
  box(steel, X - .008, X + .008, Y - .15, Y + .15, Z + .2, Z + .23, hex(L.steelDark));
  for (let i = 0; i < 3; i++) box(glass, X + .025, X + .055, Y - .015, Y + .015, Z + .02 + i * .065, Z + .075 + i * .065, hex(L.glass));
  return f([mesh(wood), mesh(steel), mesh(glass)]);
}
export const INJECTOR_HERO_GEAR = injectorParts();
// The bloodletter's reliquary (a prop: trephining-blade-find.ts): a low stone table, a wine basin, the blade laid across it.
export const BLADE_SHRINE_MODEL = (() => { const a = [], b = [], c = [];
  const box = (o, x0, x1, y0, y1, z0, z1, col) => { quad(o, [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], col); quad(o, [x1, y1, z0], [x0, y1, z0], [x0, y1, z1], [x1, y1, z1], col);
    quad(o, [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1], col); quad(o, [x0, y1, z0], [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], col); quad(o, [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], col); };
  box(a, -.34, .34, -.22, .22, 0, .3, hex('#3b3438')); box(b, -.2, .2, -.14, .14, .3, .34, hex(L.wine));
  box(c, -.28, .2, -.02, .02, .36, .38, hex(L.garnet)); box(c, .2, .27, -.03, .03, .35, .39, hex(L.bone)); box(c, .1, .14, .1, .14, .3, .46, hex(L.glass));
  return f([mesh(a), mesh(b), mesh(c)]); })();
// The overturned cart in Close View (+x along the cart, +z up; tile units): tipped on its side, its floor stands up as a wall of
// planks, its two side boards lie one on the ground and one up top, an open box facing -y whose load has spilled out: a wine cloth
// over the top board, blood-glass ampoules in the grass and the Injector among them; a spoked wheel stands off the far side and the
// shafts stick out behind. Wood and spilled glass, where the reliquary is a stone table and a basin.
// (2026-12-18 polish) The wheel now lies flat on the upturned side, where the Close View camera, looking down, always sees it:
// a pale-rimmed ring with a dark hub and three spokes. Emptied (INJECTOR_CART_OPEN_MODEL): the cloth thrown back over the top,
// the crossbow gone, two ampoules left.
function cartModel(open) { const a = [], b = [], c = [], d = [], K = 1.3;
  const box = (o, x0, x1, y0, y1, z0, z1, col) => { [x0, x1, y0, y1, z0, z1] = [x0 * K, x1 * K, y0 * K, y1 * K, z0 * K, z1 * K]; quad(o, [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], col); quad(o, [x1, y1, z0], [x0, y1, z0], [x0, y1, z1], [x1, y1, z1], col);
    quad(o, [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1], col); quad(o, [x0, y1, z0], [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], col); quad(o, [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], col); };
  const W = hex('#6a4a36'), D = hex('#3b2a22'), I = hex('#2a1d18'), RIM = hex('#b58a5a');
  box(a, -.4, .3, -.02, .03, 0, .42, D); box(b, -.39, .29, -.035, -.02, .2, .215, I); // the floor, standing, and a plank seam
  box(a, -.4, .3, -.34, -.02, 0, .03, W); box(a, -.4, .3, -.34, -.02, .39, .42, W); box(a, -.4, -.37, -.34, -.02, .03, .39, W); // the side boards and the tail
  { const cx = .02 * K, cy = .1 * K, cz = .435 * K, r = .2 * K, w = .05 * K; for (let k = 0; k < 8; k++) { const a0 = k * Math.PI / 4, a1 = (k + 1) * Math.PI / 4, p = (aa, rr, z) => [cx + Math.cos(aa) * rr, cy + Math.sin(aa) * rr, z];
      quad(c, p(a0, r, cz), p(a1, r, cz), p(a1, r - w, cz), p(a0, r - w, cz), RIM); quad(c, p(a0, r - w, cz - .01), p(a1, r - w, cz - .01), p(a1, r, cz - .01), p(a0, r, cz - .01), I); } } // the wheel, lying flat on the upturned side
  for (const [x0, x1, y0, y1] of [[-.15, .19, .09, .11], [.01, .03, -.05, .25], [-.1, .14, .02, .04]]) box(c, x0, x1, y0, y1, .43, .45, I); box(c, -.02, .06, .06, .14, .43, .47, I); // spokes and hub
  box(c, .3, .72, -.01, .02, .06, .09, W); box(c, .3, .72, -.01, .02, .32, .35, W); // the shafts
  if (!open) { quad(d, [-.3, -.36, .43], [.2, -.36, .43], [.24, -.52, .0], [-.32, -.5, .0], hex(L.wine)); quad(d, [.2, -.36, .43], [-.3, -.36, .43], [-.32, -.5, .0], [.24, -.52, .0], hex(L.wine)); } // the cloth, hanging, both faces
  else { quad(d, [-.32, -.3, .46], [.2, -.3, .46], [.24, .02, .47], [-.34, .02, .46], hex(L.wineDeep)); quad(d, [.2, -.3, .46], [-.32, -.3, .46], [-.34, .02, .46], [.24, .02, .47], hex(L.wineDeep)); } // thrown back over the top
  const n = open ? 2 : 4; for (let i = 0; i < n; i++) { const x = -.28 + i * .13, y = -.6 - (i % 2) * .08; box(d, x, x + .06, y, y + .06, 0, .11, hex(L.glass)); box(d, x + .01, x + .05, y + .01, y + .05, .02, .07, hex(L.blood)); } // spilled ampoules
  if (!open) { box(d, .02, .32, -.78, -.72, 0, .05, hex('#2a262c')); box(d, .26, .29, -.9, -.6, .01, .04, hex(L.rose)); } // the Injector on the grass
  return f([mesh(a), mesh(b), mesh(c), mesh(d)]); }
export const INJECTOR_CART_MODEL = cartModel(false);
export const INJECTOR_CART_OPEN_MODEL = cartModel(true);
export const meshTriangles = (parts) => { let n = 0; for (const p of parts) n += p.mesh.length / 27; return n; };
