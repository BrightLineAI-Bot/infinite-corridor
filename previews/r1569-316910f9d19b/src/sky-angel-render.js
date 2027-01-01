// The Skylands' host in the standard view (sky-angels.ts; monster-pack.ts sixfoldHerald, fourfacedWarden, vigilWheel, lotusVotary,
// cloudbearer: the Vane Lantern, the Mask Totem, the Crooked Orrery, the Threadwright and the Carillon Strider). Seen from above and a
// little in front, as every creature is: gold, ivory and light, strange rather than sacred, with eyes and lenses that blink and turn to
// follow the Wayfarer.
//
// Cost: each body is painted once per kind, pose (idle, winding up, striking), facing, drawn size and frame of its cycle (`frames`, a
// few a cycle) into a small canvas (cachedAngel, bounded by `max`, as monster-render.ts cachedHaunt does) and stamped every frame. Their
// glows are one cached radial sprite per colour and size (no gradient is made per frame). Each picture gets a dark rim (ANGEL_SPRITE.rim)
// so pale bodies read on pale marble: made with the picture, from a second body-only paint into one reused scratch canvas. Only the eyes are drawn live: an almond (or a
// round lens), a pupil turned toward her and a lid (or a shutter) when it blinks, from per-kind tables built once at load (no allocation
// per frame). Reduced Motion holds the blades, hoops, arms and legs still and the eyes open; they still turn. Without a DOM canvas
// (tests) everything paints directly.
import { SKY_ANGELS } from "./sky-angels.js?v=r1569-316910f9d19b";

const TAU = Math.PI * 2;
export const ANGEL_SPRITE = Object.freeze({
  max: 96, // cached body pictures at most (oldest dropped first)
  glowMax: 24,
  fps: Object.freeze({ sixfoldHerald: 5, fourfacedWarden: 2.5, vigilWheel: 5, lotusVotary: 4, cloudbearer: 4 }),
  frames: Object.freeze({ sixfoldHerald: 4, fourfacedWarden: 8, vigilWheel: 8, lotusVotary: 4, cloudbearer: 4 }),
  box: Object.freeze({ sixfoldHerald: Object.freeze({ w: 3.2, h: 3, foot: 2.75 }), fourfacedWarden: Object.freeze({ w: 3, h: 2.9, foot: 2.6 }), vigilWheel: Object.freeze({ w: 3.4, h: 3.3, foot: 2.95 }), lotusVotary: Object.freeze({ w: 3.2, h: 3.1, foot: 2.8 }), cloudbearer: Object.freeze({ w: 2.7, h: 2.95, foot: 2.7 }) }),
  bob: Object.freeze([1.3, .03]),
  // the dark rim round each cached picture, so a pale body reads on pale marble: its share of the body unit (at least `rimMin` px)
  // and its strength; painted once with the picture (a body-only pass, tinted, stamped round it), never per frame
  rim: Object.freeze({ w: .022, rimMin: 1.1, alpha: .78 }),
  // how each kind's eyes are drawn: an almond with a slit ("eye") or a round lens with a shutter ("lens")
  look: Object.freeze({ sixfoldHerald: "lens", fourfacedWarden: "eye", vigilWheel: "lens", lotusVotary: "lens", cloudbearer: "eye" }),
  // whether its picture is mirrored to face the way it faces: none of the five has a front that reads (the eyes still turn), so each
  // keeps one set of pictures, half the cache a facing would take
  mirror: Object.freeze({ sixfoldHerald: false, fourfacedWarden: false, vigilWheel: false, lotusVotary: false, cloudbearer: false }),
});
let quietNow = false; // Reduced Motion or safe mode, as the frame's telegraphs and effects were told (monster-render.ts)
export function noteAngelQuiet(v) { quietNow = !!v; }
const sprites = new Map(), glows = new Map();
export const angelSpriteCount = () => sprites.size + glows.size;
let bodyOnly = false; // set while the rim's body-only pass paints: glows and faint lines stay out of it
const canMake = () => typeof document !== "undefined" && typeof document.createElement === "function";

// ---------------------------------------------------------------- shared strokes
function cachedGlow(ctx, x, y, r, color, alpha) {
  if (!(r > 0) || bodyOnly) return;
  if (!canMake()) { ctx.save(); ctx.globalAlpha *= alpha; ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, r * .55, 0, TAU); ctx.fill(); ctx.restore(); return; }
  const size = Math.max(4, Math.round(r / 4) * 4), key = `${color}:${size}`;
  let c = glows.get(key);
  if (!c) {
    c = document.createElement("canvas"); c.width = c.height = size * 2; const g = c.getContext("2d"); if (!g) return;
    const grad = g.createRadialGradient(size, size, 0, size, size, size); grad.addColorStop(0, color); grad.addColorStop(.35, color + "88"); grad.addColorStop(1, color + "00");
    g.fillStyle = grad; g.fillRect(0, 0, size * 2, size * 2); glows.set(key, c); if (glows.size > ANGEL_SPRITE.glowMax) glows.delete(glows.keys().next().value);
  }
  const prior = ctx.globalAlpha; ctx.globalAlpha = prior * alpha; ctx.drawImage(c, x - r, y - r, r * 2, r * 2); ctx.globalAlpha = prior;
}
function ellipseStroke(ctx, x, y, rx, ry, rot, color, width) { ctx.strokeStyle = color; ctx.lineWidth = width; ctx.beginPath(); ctx.ellipse(x, y, Math.max(.5, rx), Math.max(.5, ry), rot, 0, TAU); ctx.stroke(); }
const shadow = (ctx, k, b, rx, ry, a = .32) => { if (bodyOnly) return; for (const [s, f] of [[1, .5], [.62, .55]]) { ctx.fillStyle = `rgba(40,26,8,${a * f})`; ctx.beginPath(); ctx.ellipse(k, b, rx * s, ry * s, 0, 0, TAU); ctx.fill(); } }; // a soft wide shade, a firmer core
// A stroke drawn twice, a dark line under a lighter one (a rod, a limb, a stilt).
function rod(ctx, pts, under, over, w) { for (const [c, lw] of [[under, w], [over, w * .62]]) { ctx.strokeStyle = c; ctx.lineWidth = Math.max(1, lw); ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.beginPath(); ctx.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]); ctx.stroke(); } }

// ---------------------------------------------------------------- geometry (body units: x right of centre, y up from the feet)
// Built once: for each kind, frame and pose (0 idle, 1 windup, 2 attack), a flat table of eyes [x, y, r, ...] read off the same
// geometry the paint uses, so the live eyes sit where the picture put them.
const POSES = ["idle", "windup", "attack"];
const cycle = (kind, frame) => frame / ANGEL_SPRITE.frames[kind] * TAU;
const TILT = .3; // how much of a point's depth (toward the viewer, +) shows as a drop on screen (the view is from above and in front)

// The Vane Lantern: twelve blades hinged at a cap, closing into a cage round the lens (`open` 0) or springing out like a fan (1).
const LANTERN = Object.freeze({ blades: 12, top: 2.28, lens: 1.38, low: .5, mid: .62 });
function lanternGeometry(frame, pose) {
  const L = LANTERN, br = Math.sin(cycle("sixfoldHerald", frame)), open = pose === 1 ? .55 : pose === 2 ? 1 : .1 + .1 * br, blades = [];
  for (let i = 0; i < L.blades; i++) {
    const phi = (i + .5) / L.blades * TAU, sx = Math.sin(phi), d = Math.cos(phi), mid = L.mid + .32 * open, tipR = .05 + .95 * open, tipY = L.low + .62 * open, midY = 1.42 + .2 * open;
    blades.push({ d, w: .05 + .09 * Math.abs(d), top: [sx * .1, L.top - d * .1 * TILT], mid: [sx * mid, midY - d * mid * TILT], tip: [sx * tipR, tipY - d * tipR * TILT] });
  }
  blades.sort((a, b) => a.d - b.d); // back to front
  return { open, blades };
}
const onCurve = (B, t) => { const a = 1 - t; return [a * a * B.top[0] + 2 * a * t * B.mid[0] + t * t * B.tip[0], a * a * B.top[1] + 2 * a * t * B.mid[1] + t * t * B.tip[1]]; };

// The Mask Totem: a square stone prism turning on its point, a mask on each side, two stone hands circling it.
const TOTEM = Object.freeze({ half: .3, base: .62, top: 2.02, hands: .8, hand: 1.28, mask: 1.22, masks: Object.freeze(["moon", "keyhole", "shell", "bell"]) });
function totemGeometry(frame, pose) {
  const T = TOTEM, th = cycle("fourfacedWarden", frame) + Math.PI / 4 + .2, faces = [];
  for (let i = 0; i < 4; i++) { const phi = th + i * Math.PI / 2, c = Math.cos(phi); if (c > .02) faces.push({ i, c, x: Math.sin(phi) * T.half, d: c * T.half, tx: c, mask: T.masks[i] }); }
  faces.sort((a, b) => a.d - b.d);
  const lift = pose === 1 ? .18 : pose === 2 ? .05 : 0, reach = pose === 1 ? 1.12 : pose === 2 ? .92 : 1, hands = [];
  for (let h = 0; h < 2; h++) { const a = -th * 1.5 + h * Math.PI + (pose === 2 ? .5 : 0), d = Math.cos(a); hands.push({ x: Math.sin(a) * T.hands * reach, y: 1.12 + h * .42 + lift - d * T.hands * TILT, d, s: .9 + .12 * d, side: h ? -1 : 1 }); }
  return { th, faces, hands };
}
// Where each mask keeps its eyes, in the mask's own frame (x across the face, y up from its centre).
const MASK_EYES = Object.freeze({ moon: Object.freeze([[-.09, .05, .045], [.07, .05, .04]]), keyhole: Object.freeze([[0, .08, .05]]), shell: Object.freeze([[-.05, .1, .028], [.08, .02, .03], [-.03, -.08, .034]]), bell: Object.freeze([]) });
const MASK_Y = 1.5, TALLY_Y = .98; // a mask's centre on its face, and its tally of three small eyes under it

// The Crooked Orrery: three mismatched hoops round a white core, each turning on its own axes at its own speed.
const ORRERY = Object.freeze({ c: Object.freeze([0, 1.36]),
  hoops: Object.freeze([
    Object.freeze({ shape: "square", r: .78, spin: 1, tilt: .5, rock: 1, yaw: .4 }),
    Object.freeze({ shape: "triangle", r: .9, spin: -1, tilt: 1.15, rock: -1, yaw: -.7 }),
    Object.freeze({ shape: "oval", r: 1, spin: 2, tilt: -.35, rock: 2, yaw: 1.2 }),
  ]) });
function hoopOutline(shape, r) { // its local points (u, v) and, for each, whether a lens sits there
  if (shape === "oval") return Array.from({ length: 24 }, (_, i) => { const a = i / 24 * TAU; return [Math.cos(a) * r, Math.sin(a) * r * .46, i % 6 === 0]; });
  const n = shape === "square" ? 4 : 3, out = [], corner = (k) => { const a = k / n * TAU + (n === 4 ? Math.PI / 4 : -Math.PI / 2); return [Math.cos(a) * r, Math.sin(a) * r]; };
  for (let k = 0; k < n; k++) { const A = corner(k), B = corner(k + 1); for (let s = 0; s < 4; s++) { const t = s / 4; out.push([A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, s === 0 || (n === 3 && s === 2)]); } }
  return out;
}
const HOOP_LOCAL = ORRERY.hoops.map((h) => hoopOutline(h.shape, h.r));
function orreryGeometry(frame, pose) {
  const ph = cycle("vigilWheel", frame), flare = pose === 2 ? 1.08 : pose === 1 ? 1.03 : 1, c = ORRERY.c;
  return ORRERY.hoops.map((h, j) => {
    const sp = ph * h.spin, tl = h.tilt + Math.sin(ph * h.rock) * .35, yw = h.yaw + ph * .25 * (j - 1), cs = Math.cos(sp), ss = Math.sin(sp), ct = Math.cos(tl), st = Math.sin(tl), cy = Math.cos(yw), sy = Math.sin(yw);
    const pts = HOOP_LOCAL[j].map(([u0, v0, lens]) => { const u = (u0 * cs - v0 * ss) * flare, v = (u0 * ss + v0 * cs) * flare, y1 = v * ct, z1 = v * st, x = u * cy + z1 * sy, z = -u * sy + z1 * cy; return [c[0] + x, c[1] + y1 - z * TILT, z, lens]; });
    const arm = pts[Math.floor(pts.length * (.15 + .3 * j)) % pts.length], ax = arm[0] - c[0], ay = arm[1] - c[1], m = Math.hypot(ax, ay) || 1, reach = pose === 2 ? .6 : pose === 1 ? .46 : .32, dir = [ax / m, ay / m];
    const elbow = [arm[0] + (dir[0] * .6 - dir[1] * .5 * (j % 2 ? 1 : -1)) * reach, arm[1] + (dir[1] * .6 + dir[0] * .5 * (j % 2 ? 1 : -1)) * reach], hand = [elbow[0] + dir[0] * reach * .9, elbow[1] + dir[1] * reach * .9];
    return { pts, arm: [arm[0], arm[1], elbow[0], elbow[1], hand[0], hand[1]], armZ: arm[2] };
  });
}

// The Threadwright: a spindle with no face; eight jointed arms (the right four, the left mirror them), each with its tool.
const THREAD_ARMS = Object.freeze([[1.25, "blades"], [.68, "bow"], [.1, "lamp"], [-.48, "noose"]]);
const SPINDLE = Object.freeze({ low: .48, top: 2.12, waist: 1.3, w: .32, shoulder: Object.freeze([.15, 1.52]), upper: .46, fore: .5, lift: Object.freeze([.36, .16, 0, 0]) });
function weaverGeometry(frame, pose) {
  const S = SPINDLE, sway = Math.sin(cycle("lotusVotary", frame)) * .1, lift = pose ? 1 : 0;
  return { hands: THREAD_ARMS.map(([a, what], i) => { const ang = a + sway * (i % 2 ? 1 : -1) + lift * S.lift[i], sh = [S.shoulder[0], S.shoulder[1] - i * .07], up = ang + .55, el = [sh[0] + Math.cos(up) * S.upper, sh[1] + Math.sin(up) * S.upper], fa = ang - .5, hd = [el[0] + Math.cos(fa) * S.fore, el[1] + Math.sin(fa) * S.fore];
    return { sh, el, hd, ang: fa, what }; }) };
}

// The Carillon Strider: three ivory bells stacked, six stilt legs round the great one's lip, clapper-arms hanging from its mouth.
const CARILLON = Object.freeze({ size: .84, lip: 1.42, legs: 6, hip: .5, knee: 1.05, foot: 1.12, kneeY: 2.05 });
function carillonGeometry(frame, pose) {
  const C = CARILLON, step = cycle("cloudbearer", frame), rise = pose === 1 ? .1 : pose === 2 ? -.05 : 0, legs = [];
  for (let i = 0; i < C.legs; i++) { const a = (i + .5) / C.legs * TAU, sx = Math.sin(a), d = Math.cos(a), lift = Math.max(0, Math.sin(step + (i % 2) * Math.PI)) * .14, swing = Math.cos(step + (i % 2) * Math.PI) * .06;
    legs.push({ d, hip: [sx * C.hip, C.lip + rise + .08 - d * C.hip * TILT], knee: [sx * C.knee, C.kneeY + rise - d * C.knee * TILT], foot: [sx * C.foot + swing, lift - d * C.foot * TILT * .8] }); }
  legs.sort((a, b) => a.d - b.d);
  const swingK = pose === 1 ? -.5 : pose === 2 ? .7 : Math.sin(step) * .08, clappers = [-1, 0, 1].map((s) => { const top = [s * .24, C.lip + rise + .02], a = -Math.PI / 2 + s * .25 + swingK * (s || .6), mid = [top[0] + Math.cos(a) * .36, top[1] + Math.sin(a) * .36], b = a + swingK * .6, end = [mid[0] + Math.cos(b) * .3, mid[1] + Math.sin(b) * .3]; return { top, mid, end }; });
  return { rise, legs, clappers };
}

function eyeTable(kind, frame, pose) {
  const out = [];
  if (kind === "sixfoldHerald") {
    const G = lanternGeometry(frame, pose); for (const B of G.blades) if (B.d > -.1) for (const t of [.5, .82]) { const [x, y] = onCurve(B, t); out.push(x, y, .042 + .018 * B.d); }
    out.push(0, LANTERN.lens, .15 + .03 * G.open); // the lens
  } else if (kind === "fourfacedWarden") {
    const G = totemGeometry(frame, pose);
    for (const F of G.faces) if (F.c > .3) { for (const [mx, my, r] of MASK_EYES[F.mask]) out.push(F.x + mx * TOTEM.mask * F.tx, MASK_Y + my * TOTEM.mask - F.d * TILT, r * TOTEM.mask); for (let k = -1; k <= 1; k++) out.push(F.x + k * .09 * F.tx, TALLY_Y - F.d * TILT, .028); }
    for (const H of G.hands) { const z = H.s * TOTEM.hand; out.push(H.x, H.y, .05 * z, H.x - H.side * .07 * z, H.y + .13 * z, .03 * z); } // an eye in each palm, a smaller one on its heel
  } else if (kind === "vigilWheel") {
    for (const H of orreryGeometry(frame, pose)) for (const [x, y, z, lens] of H.pts) if (lens) out.push(x, y, .07 + .025 * z);
    out.push(ORRERY.c[0], ORRERY.c[1], .15); // the core's lens
  } else if (kind === "lotusVotary") {
    const G = weaverGeometry(frame, pose); for (const side of [-1, 1]) for (const H of G.hands) out.push(side * H.hd[0], H.hd[1], .05); // a lens at every wrist
    for (const y of [1.74, 1.34, 1.02]) out.push(0, y, y === 1.34 ? .07 : .05); // three down the spindle
  } else if (kind === "cloudbearer") {
    const G = carillonGeometry(frame, pose), z = CARILLON.size; for (const x of [-.3, 0, .3]) out.push(x * z, (1.82 + G.rise - Math.abs(x) * .12) * z, .055 * z); // round the great bell's waist
    out.push(0, (2.3 + G.rise) * z, .045 * z, -.13 * z, (CARILLON.lip + G.rise - .1) * z, .045 * z, .13 * z, (CARILLON.lip + G.rise - .1) * z, .045 * z); // the middle bell, and two in the great bell's mouth
  }
  return Float32Array.from(out);
}
const EYES = Object.fromEntries(["sixfoldHerald", "fourfacedWarden", "vigilWheel", "lotusVotary", "cloudbearer"].map((kind) => [kind, POSES.map((_, pose) => Array.from({ length: ANGEL_SPRITE.frames[kind] }, (__, f) => eyeTable(kind, f, pose)))]));
export const angelEyeCount = (kind) => (EYES[kind]?.[0]?.[0]?.length || 0) / 3;
// The eyes, live: an almond, iris and slit pupil turned toward her (or a round lens: a gold rim, glass, a dark aperture turned toward
// her), a glint; a lid (or a shutter) when this one blinks.
function drawEyes(ctx, q, kind, frame, pose, quiet, bob = 0) {
  const T = EYES[kind]?.[pose]?.[frame]; if (!T) return;
  const { k, u, flip, e } = q, by = q.b + bob, lx = (Number(e.angelLookX) || 0) * flip, ly = Number(e.angelLookY) || 0, E = SKY_ANGELS.eyes, t = quiet ? 0 : q.t, seed = (e.id?.length || 3) * 1.37;
  const [ivory, deep, gold, light] = q.p, hot = pose > 0, lens = ANGEL_SPRITE.look[kind] === "lens";
  for (let i = 0, n = 0; i < T.length; i += 3, n++) {
    const x = k + flip * T[i] * u, y = by - T[i + 1] * u, r = T[i + 2] * u, ph = (t + seed + n * .73) % E.every, lid = !quiet && ph < E.blink ? 1 - Math.abs(ph / E.blink * 2 - 1) : 0;
    if (lens) {
      ctx.fillStyle = gold; ctx.beginPath(); ctx.arc(x, y, r * 1.12, 0, TAU); ctx.fill();
      ctx.fillStyle = hot ? "#ffffff" : light; ctx.beginPath(); ctx.arc(x, y, r * .84, 0, TAU); ctx.fill();
      if (lid > .1) { ctx.fillStyle = gold; ctx.beginPath(); ctx.arc(x, y, r * .84 * lid, 0, TAU); ctx.fill(); if (lid > .6) continue; }
      ctx.fillStyle = deep; ctx.beginPath(); ctx.arc(x + lx * r * .32, y + ly * r * .22, r * (hot ? .22 : .32), 0, TAU); ctx.fill(); // the aperture: narrower as it gathers itself
      ctx.fillStyle = "#ffffff"; ctx.fillRect(x - r * .4, y - r * .45, Math.max(1, r * .22), Math.max(1, r * .22));
      continue;
    }
    ctx.fillStyle = hot ? light : ivory; ctx.beginPath(); ctx.ellipse(x, y, r * 1.35, r * (1 - lid * .9), 0, 0, TAU); ctx.fill();
    if (lid > .6) continue;
    ctx.fillStyle = gold; ctx.beginPath(); ctx.arc(x + lx * r * .35, y + ly * r * .2, r * .62, 0, TAU); ctx.fill();
    ctx.fillStyle = deep; ctx.beginPath(); ctx.ellipse(x + lx * r * .45, y + ly * r * .28, r * (hot ? .2 : .13), r * .5, 0, 0, TAU); ctx.fill(); // a slit, wider as it gathers itself
    ctx.fillStyle = light; ctx.fillRect(x - r * .25, y - r * .35, Math.max(1, r * .2), Math.max(1, r * .2));
  }
}

// ---------------------------------------------------------------- the bodies (painted once a frame of their cycle)
// The Vane Lantern: no body at all; a gold cap it hangs from (from nothing), twelve long blades like folded feathers curving from the
// cap round the lens to a point below, the far ones in shade; a lens on every near blade and the great one inside (drawn live).
// Breathing, the cage opens a little and shuts; winding up, the blades spring half open on a blaze of light; striking, wide as a fan.
function paintLantern(ctx, q, frame, pose) {
  const { k, b, u, p } = q, f = q.flip, [ivory, deep, gold, light] = p, G = lanternGeometry(frame, pose), X = (x) => k + f * x * u, Y = (y) => b - y * u, L = LANTERN, ol = Math.max(1, u * .016);
  ctx.save(); shadow(ctx, k, b, u * (.45 + .35 * G.open), u * .13);
  cachedGlow(ctx, X(0), Y(L.lens), u * (1.1 + .5 * G.open), gold, pose ? .6 : .42);
  if (!bodyOnly) { ctx.strokeStyle = gold; ctx.lineWidth = ol; ctx.globalAlpha = .55; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(X(0), Y(L.top + .2 + i * .1), u * .012, 0, TAU); ctx.stroke(); } ctx.globalAlpha = 1; } // a hanging thread of beads that ends on nothing
  const blade = (B, back) => {
    const nx = (B.mid[1] - B.top[1]), ny = -(B.mid[0] - B.top[0]), m = Math.hypot(nx, ny) || 1, w = B.w * (.85 + .55 * G.open), ox = nx / m * w, oy = ny / m * w;
    ctx.fillStyle = back ? "#c2a676" : ivory; ctx.strokeStyle = back ? deep : "#8a6a32"; ctx.lineWidth = ol; // (the rim round the whole keeps the dark edge; inside, a softer line)
    ctx.beginPath(); ctx.moveTo(X(B.top[0]), Y(B.top[1])); ctx.quadraticCurveTo(X(B.mid[0] + ox), Y(B.mid[1] + oy), X(B.tip[0]), Y(B.tip[1])); ctx.quadraticCurveTo(X(B.mid[0] - ox), Y(B.mid[1] - oy), X(B.top[0]), Y(B.top[1])); ctx.fill(); ctx.stroke();
    if (!back) { const out = Math.sign(B.mid[0]) * ox >= 0 ? 1 : -1; ctx.fillStyle = "#dcc391"; ctx.beginPath(); ctx.moveTo(X(B.top[0]), Y(B.top[1])); ctx.quadraticCurveTo(X(B.mid[0] + ox * out), Y(B.mid[1] + oy * out), X(B.tip[0]), Y(B.tip[1])); ctx.quadraticCurveTo(X(B.mid[0]), Y(B.mid[1]), X(B.top[0]), Y(B.top[1])); ctx.fill(); } // the outer half in shade, the inner half lit by the lens
    ctx.strokeStyle = back ? "#a8874c" : gold; ctx.lineWidth = Math.max(1, u * .02); ctx.beginPath(); ctx.moveTo(X(B.top[0]), Y(B.top[1])); ctx.quadraticCurveTo(X(B.mid[0]), Y(B.mid[1]), X(B.tip[0]), Y(B.tip[1])); ctx.stroke(); // its spine
    if (!back) { ctx.strokeStyle = "#d9c08e"; ctx.lineWidth = Math.max(1, u * .008); for (const t of [.3, .62]) { const [x, y] = onCurve(B, t); ctx.beginPath(); ctx.moveTo(X(x - ox * .8), Y(y - oy * .8)); ctx.lineTo(X(x + ox * .8), Y(y + oy * .8)); ctx.stroke(); } } // barbs
  };
  for (const B of G.blades) if (B.d < 0) blade(B, true);
  // the lens's housing: a ring of gold on fine spokes from the cap, and the light it holds
  ctx.strokeStyle = gold; ctx.lineWidth = Math.max(1, u * .012); for (const sx of [-.12, 0, .12]) { ctx.beginPath(); ctx.moveTo(X(sx * .4), Y(L.top - .05)); ctx.lineTo(X(sx), Y(L.lens + .2)); ctx.stroke(); }
  // the light the cage holds: a warm body of it behind the near blades, white-hot as it gathers itself
  const pulse = pose ? 1 : 1 + .14 * Math.sin(cycle("sixfoldHerald", frame)); // (idle, the light swells and sinks with the breath)
  for (const [col, sc, a] of [[gold, pulse, .6], [pose ? "#ffffff" : "#fff0c0", .6 * pulse, .95]]) { ctx.fillStyle = col; ctx.globalAlpha = a; ctx.beginPath(); ctx.ellipse(X(0), Y(L.lens - .05 * sc), u * (.2 + .38 * G.open) * sc, u * (.6 - .3 * G.open) * sc, 0, 0, TAU); ctx.fill(); } ctx.globalAlpha = 1;
  cachedGlow(ctx, X(0), Y(L.lens), u * .5, light, .8); if (pose) cachedGlow(ctx, X(0), Y(L.lens), u * .7, "#ffffff", .7);
  ellipseStroke(ctx, X(0), Y(L.lens), u * .25, u * .25, 0, deep, Math.max(1.5, u * .05)); ellipseStroke(ctx, X(0), Y(L.lens), u * .25, u * .25, 0, gold, Math.max(1, u * .03));
  for (const B of G.blades) if (B.d >= 0) blade(B, false);
  if (pose) for (const B of G.blades) if (B.d >= -.2) { cachedGlow(ctx, X(B.tip[0]), Y(B.tip[1]), u * .16, light, pose === 2 ? .9 : .65); ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.arc(X(B.tip[0]), Y(B.tip[1]), Math.max(1, u * .028), 0, TAU); ctx.fill(); } // every blade's point alight
  // the cap and the drop below
  ctx.fillStyle = gold; ctx.strokeStyle = deep; ctx.lineWidth = ol; ctx.beginPath(); ctx.ellipse(X(0), Y(L.top), u * .16, u * .07, 0, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(X(-.09), Y(L.top + .02)); ctx.lineTo(X(0), Y(L.top + .2)); ctx.lineTo(X(.09), Y(L.top + .02)); ctx.closePath(); ctx.fill(); ctx.stroke();
  const dropY = L.low + .1 - .2 * G.open; ctx.fillStyle = gold; ctx.beginPath(); ctx.moveTo(X(-.06), Y(dropY + .14)); ctx.lineTo(X(0), Y(dropY - .1)); ctx.lineTo(X(.06), Y(dropY + .14)); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
}
// The Mask Totem: a prism of pale stone with a stepped cap, turning on a point; whichever of its four sides face you carry their masks,
// squashed as they turn away (a moon disc, a keyhole, a spiral shell, a bell with a cracked mouth), three small eyes under each; two
// great stone hands circle it, the far one behind. Winding up, the hands rise and spread; striking, they shove forward.
function paintTotem(ctx, q, frame, pose) {
  const { k, b, u, p } = q, f = q.flip, [ivory, deep, gold, light] = p, G = totemGeometry(frame, pose), X = (x) => k + f * x * u, Y = (y) => b - y * u, T = TOTEM, ol = Math.max(1, u * .016), R = T.half * Math.SQRT2;
  ctx.save(); shadow(ctx, k, b, u * .5, u * .13);
  cachedGlow(ctx, X(0), Y(1.35), u * 1.2, gold, pose ? .5 : .32);
  const hand = (H) => { const s = H.s * T.hand * u, x = X(H.x), y = Y(H.y), sd = H.side * f;
    if (pose === 1) { cachedGlow(ctx, x, y, s * .7, gold, .75); cachedGlow(ctx, x, y, s * .4, "#ffffff", .8); } // the palms gather light as they rise
    ctx.fillStyle = H.d < 0 ? "#bca679" : "#e8d8b2"; ctx.strokeStyle = "#7a5a2a"; ctx.lineWidth = ol * 1.1; // (the rim gives the hand its dark edge)
    ctx.beginPath(); ctx.moveTo(x - s * .16, y + s * .2); ctx.lineTo(x - s * .18, y - s * .08); ctx.lineTo(x + s * .17, y - s * .1); ctx.lineTo(x + s * .15, y + s * .2); ctx.closePath(); ctx.fill(); ctx.stroke(); // the palm
    for (let i = 0; i < 4; i++) { const fx = x - s * .14 + i * s * .095; ctx.beginPath(); ctx.rect(fx, y - s * (.3 + (i === 1 || i === 2 ? .05 : 0)), s * .08, s * .22); ctx.fill(); ctx.stroke(); } // blunt fingers
    ctx.beginPath(); ctx.ellipse(x - sd * s * .22, y + s * .02, s * .06, s * .12, sd * .6, 0, TAU); ctx.fill(); ctx.stroke(); // the thumb
    ctx.fillStyle = "rgba(90,66,30,.22)"; ctx.fillRect(x + sd * s * .02 - (sd > 0 ? 0 : s * .15), y - s * .08, s * .15, s * .27); // the side of the palm away from the light
    ctx.fillStyle = gold; ctx.fillRect(x - s * .17, y + s * .17, s * .32, s * .07); ctx.strokeRect(x - s * .17, y + s * .17, s * .32, s * .07); }; // a gold cuff
  for (const H of G.hands) if (H.d < 0) hand(H);
  const corner = (ang, y) => { const x = Math.sin(ang) * R, d = Math.cos(ang) * R; return [X(x), Y(y - d * TILT)]; };
  // the point it turns on, the faces, the stepped cap
  for (const F of G.faces) { const a0 = G.th + F.i * Math.PI / 2 - Math.PI / 4, a1 = a0 + Math.PI / 2, lit = F.c * .55 + Math.max(0, -F.x / T.half) * .45 * f, shade = lit > .62 ? "#f3ead2" : lit > .45 ? "#e2d4b0" : lit > .28 ? "#cbb98f" : "#ad9a70"; // lit from the upper left
    const [x0, y0] = corner(a0, T.base), [x1, y1] = corner(a1, T.base), [x2, y2] = corner(a1, T.top), [x3, y3] = corner(a0, T.top);
    ctx.fillStyle = F.c > .5 ? "#cdb98d" : "#a8946a"; ctx.strokeStyle = deep; ctx.lineWidth = ol; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.lineTo(X(0), Y(.3)); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = shade; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = gold; ctx.lineWidth = Math.max(1, u * .025); ctx.beginPath(); ctx.moveTo(x0 + (x3 - x0) * .08, y0 + (y3 - y0) * .08); ctx.lineTo(x1 + (x2 - x1) * .08, y1 + (y2 - y1) * .08); ctx.stroke(); }
  ctx.fillStyle = gold; ctx.strokeStyle = deep; ctx.lineWidth = ol; for (const [y, s] of [[T.top, 1.1], [T.top + .1, .75], [T.top + .18, .4]]) { ctx.beginPath(); for (let i = 0; i < 4; i++) { const [x0, y0] = corner(G.th + i * Math.PI / 2 - Math.PI / 4, 0); const cx = k + (x0 - k) * s, cy = Y(y) + (y0 - Y(0)) * s; i ? ctx.lineTo(cx, cy) : ctx.moveTo(cx, cy); } ctx.closePath(); ctx.fill(); ctx.stroke(); }
  // the masks, each squashed by how far its side has turned away
  for (const F of G.faces) {
    ctx.save(); ctx.translate(X(F.x), Y(MASK_Y - F.d * TILT)); ctx.scale(f * F.tx, 1); const m = u * T.mask;
    if (F.mask === "moon") { ctx.fillStyle = "#f7f0dc"; ctx.beginPath(); ctx.arc(0, 0, m * .2, 0, TAU); ctx.fill(); ctx.strokeStyle = deep; ctx.lineWidth = Math.max(1.2, m * .045); ctx.stroke(); ctx.strokeStyle = gold; ctx.lineWidth = Math.max(1, m * .025); ctx.stroke(); ctx.fillStyle = "#d8c79e"; ctx.beginPath(); ctx.arc(m * .07, -m * .02, m * .16, -1.2, 1.9); ctx.arc(m * .12, 0, m * .12, 1.9, -1.2, true); ctx.fill(); }
    else if (F.mask === "keyhole") { ctx.fillStyle = gold; ctx.beginPath(); ctx.moveTo(-m * .16, -m * .22); ctx.lineTo(m * .16, -m * .22); ctx.lineTo(m * .16, m * .2); ctx.lineTo(-m * .16, m * .2); ctx.closePath(); ctx.fill(); ctx.strokeStyle = deep; ctx.lineWidth = Math.max(1, m * .016); ctx.stroke();
      ctx.fillStyle = deep; ctx.beginPath(); ctx.arc(0, -m * .08, m * .08, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.moveTo(-m * .05, -m * .04); ctx.lineTo(m * .05, -m * .04); ctx.lineTo(m * .08, m * .15); ctx.lineTo(-m * .08, m * .15); ctx.closePath(); ctx.fill(); }
    else if (F.mask === "shell") { ctx.fillStyle = "#efe2c2"; ctx.strokeStyle = deep; ctx.lineWidth = Math.max(1, m * .02); ctx.beginPath(); ctx.ellipse(0, 0, m * .18, m * .22, 0, 0, TAU); ctx.fill(); ctx.stroke(); ctx.strokeStyle = gold; ctx.lineWidth = Math.max(1, m * .022); ctx.beginPath(); for (let i = 0; i <= 28; i++) { const a = i * .42, r = m * .015 + i * m * .0058; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r * 1.15); } ctx.stroke(); }
    else { ctx.fillStyle = "#e6d2a0"; ctx.strokeStyle = deep; ctx.lineWidth = Math.max(1, m * .016); ctx.beginPath(); ctx.moveTo(-m * .07, -m * .2); ctx.quadraticCurveTo(-m * .11, m * .05, -m * .2, m * .17); ctx.lineTo(m * .2, m * .17); ctx.quadraticCurveTo(m * .11, m * .05, m * .07, -m * .2); ctx.closePath(); ctx.fill(); ctx.stroke(); // a bell
      ctx.fillStyle = deep; ctx.beginPath(); ctx.ellipse(0, m * .14, m * .16, m * .035, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = pose ? "#ffffff" : light; ctx.lineWidth = Math.max(1, m * .02); ctx.beginPath(); ctx.moveTo(-m * .02, -m * .17); ctx.lineTo(m * .03, -m * .06); ctx.lineTo(-m * .02, m * .02); ctx.lineTo(m * .02, m * .12); ctx.stroke(); } // its mouth, and the crack that glows
    ctx.restore();
  }
  for (const H of G.hands) if (H.d >= 0) hand(H);
  if (pose) cachedGlow(ctx, X(0), Y(MASK_Y), u * .55, "#ffffff", pose === 2 ? .6 : .4);
  ctx.restore();
}
// The Crooked Orrery: three hoops of gold, each its own shape (a square, a triangle, a long oval), each turning on its own axes at its
// own speed round a white core; the far half of each behind the core; thin jointed arms with callipers reach out from their rims.
// Lenses stud the corners (drawn live). Winding up the hoops flare; striking, the arms reach out.
function paintOrrery(ctx, q, frame, pose) {
  const { k, b, u, p } = q, f = q.flip, [ivory, deep, gold, light] = p, G = orreryGeometry(frame, pose), X = (x) => k + f * x * u, Y = (y) => b - y * u, c = ORRERY.c;
  ctx.save(); shadow(ctx, k, b, u * .6, u * .15, .3);
  cachedGlow(ctx, X(c[0]), Y(c[1]), u * 1.25, gold, pose ? .5 : .28);
  if (!bodyOnly) { ctx.strokeStyle = light; ctx.globalAlpha = .35; ctx.lineWidth = Math.max(1, u * .01); for (const r of [1.22, 1.38]) { ctx.beginPath(); ctx.ellipse(X(c[0]), Y(c[1]), u * r, u * r * .9, 0, .3, 1.9); ctx.stroke(); ctx.beginPath(); ctx.ellipse(X(c[0]), Y(c[1]), u * r, u * r * .9, 0, 3.4, 4.6); ctx.stroke(); } ctx.globalAlpha = 1; } // faint arcs, as if marked off
  const hoops = (front) => { for (const H of G) { const P = H.pts, n = P.length;
    for (const [col, w] of front ? [[deep, .1], [gold, .07], [ivory, .022]] : [[deep, .075], ["#b58a34", .05]]) { ctx.strokeStyle = col; ctx.lineWidth = Math.max(1, u * w); ctx.lineCap = "round"; ctx.beginPath(); // the far half thinner and in shade
      for (let i = 0; i < n; i++) { const A = P[i], B = P[(i + 1) % n]; if ((A[2] + B[2] >= 0) !== front) continue; ctx.moveTo(X(A[0]), Y(A[1])); ctx.lineTo(X(B[0]), Y(B[1])); } ctx.stroke(); } } };
  const arms = (front) => { for (const H of G) { if ((H.armZ >= 0) !== front) continue; const A = H.arm; rod(ctx, [X(A[0]), Y(A[1]), X(A[2]), Y(A[3]), X(A[4]), Y(A[5])], deep, gold, u * .035);
    ctx.fillStyle = gold; ctx.beginPath(); ctx.arc(X(A[2]), Y(A[3]), u * .03, 0, TAU); ctx.fill(); const dx = A[4] - A[2], dy = A[5] - A[3], m = Math.hypot(dx, dy) || 1;
    ctx.strokeStyle = gold; ctx.lineWidth = Math.max(1, u * .018); for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(X(A[4]), Y(A[5])); ctx.lineTo(X(A[4] + (dx / m - s * dy / m * .7) * .12), Y(A[5] + (dy / m + s * dx / m * .7) * .12)); ctx.stroke(); }
    if (pose) cachedGlow(ctx, X(A[4]), Y(A[5]), u * .2, light, pose === 2 ? .95 : .7); } }; // a calliper at its end, alight as it takes aim
  arms(false); hoops(false);
  // the core: a faceted white stone, alight
  cachedGlow(ctx, X(c[0]), Y(c[1]), u * .7, "#ffffff", pose ? .95 : .75);
  const gem = (z) => { ctx.beginPath(); ctx.moveTo(X(c[0]), Y(c[1] + .36 * z)); ctx.lineTo(X(c[0] + .25 * z), Y(c[1] + .03 * z)); ctx.lineTo(X(c[0]), Y(c[1] - .32 * z)); ctx.lineTo(X(c[0] - .25 * z), Y(c[1] + .03 * z)); ctx.closePath(); };
  ctx.fillStyle = gold; ctx.strokeStyle = deep; ctx.lineWidth = Math.max(1, u * .022); gem(1); ctx.fill(); ctx.stroke(); // a gold setting
  ctx.fillStyle = light; gem(.8); ctx.fill(); ctx.fillStyle = "#f3dfa6"; ctx.beginPath(); ctx.moveTo(X(c[0]), Y(c[1] - .32 * .8)); ctx.lineTo(X(c[0] + .2), Y(c[1] + .024)); ctx.lineTo(X(c[0]), Y(c[1] + .024)); ctx.closePath(); ctx.fill(); // its lower right facet in shade
  ctx.strokeStyle = gold; ctx.lineWidth = Math.max(1, u * .014); ctx.beginPath(); ctx.moveTo(X(c[0] - .2), Y(c[1] + .024)); ctx.lineTo(X(c[0] + .2), Y(c[1] + .024)); ctx.stroke();
  hoops(true); arms(true);
  ctx.restore();
}
// The Threadwright: an upright spindle wound in gold thread, no face, a whorl round its lower half; eight long arms jointed like a
// spider's, elbows high, a lens at every wrist (drawn live), glowing threads strung taut from hand to hand and across its front; each
// hand holds its tool (shears, a thread-shot shuttle, an ember knot, a snaring loop). Winding up, the arm whose turn it is lifts.
function paintWeaver(ctx, q, frame, pose) {
  const { k, b, u, p } = q, [ivory, deep, gold, light] = p, G = weaverGeometry(frame, pose), X = (x) => k + q.flip * x * u, Y = (y) => b - y * u, S = SPINDLE, ol = Math.max(1, u * .016), limb = "#dcc08a";
  ctx.save(); shadow(ctx, k, b, u * .5, u * .12, .3);
  cachedGlow(ctx, X(0), Y(1.3), u * 1.25, gold, pose ? .5 : .3);
  for (const side of [-1, 1]) for (const H of G.hands) { // the arms, behind the spindle
    rod(ctx, [X(side * H.sh[0]), Y(H.sh[1]), X(side * H.el[0]), Y(H.el[1]), X(side * H.hd[0]), Y(H.hd[1])], deep, limb, u * .09);
    ctx.fillStyle = gold; ctx.beginPath(); ctx.arc(X(side * H.el[0]), Y(H.el[1]), u * .042, 0, TAU); ctx.fill(); ctx.strokeStyle = deep; ctx.lineWidth = ol; ctx.stroke(); // the elbow
  }
  // the threads: hand to hand down each side, across the front, and up to the spindle's tip
  if (!bodyOnly) { ctx.beginPath(); // (a gold line under a light one, so they read on pale stone; brighter as it gathers itself)
    for (const side of [-1, 1]) { for (let i = 0; i < 3; i++) { ctx.moveTo(X(side * G.hands[i].hd[0]), Y(G.hands[i].hd[1])); ctx.lineTo(X(side * G.hands[i + 1].hd[0]), Y(G.hands[i + 1].hd[1])); } ctx.moveTo(X(side * G.hands[0].hd[0]), Y(G.hands[0].hd[1])); ctx.lineTo(X(0), Y(S.top)); }
    for (const [a, c] of [[1, 2], [2, 1], [0, 3]]) { ctx.moveTo(X(-G.hands[a].hd[0]), Y(G.hands[a].hd[1])); ctx.lineTo(X(G.hands[c].hd[0]), Y(G.hands[c].hd[1])); }
    for (const [col, w, a] of [["#c8902a", .03, pose ? .7 : .55], [pose ? "#ffffff" : light, .013, 1]]) { ctx.strokeStyle = col; ctx.globalAlpha = a; ctx.lineWidth = Math.max(1, u * w); ctx.stroke(); } ctx.globalAlpha = 1; }
  // the spindle: a long double point, wound in thread, a whorl round it
  ctx.fillStyle = ivory; ctx.strokeStyle = deep; ctx.lineWidth = ol; ctx.beginPath(); ctx.moveTo(X(0), Y(S.top)); ctx.quadraticCurveTo(X(S.w * 1.25), Y(S.waist + .3), X(0), Y(S.low)); ctx.quadraticCurveTo(X(-S.w * 1.25), Y(S.waist + .3), X(0), Y(S.top)); ctx.fill(); ctx.stroke();
  ctx.save(); ctx.beginPath(); ctx.moveTo(X(0), Y(S.top)); ctx.quadraticCurveTo(X(S.w * 1.25), Y(S.waist + .3), X(0), Y(S.low)); ctx.quadraticCurveTo(X(-S.w * 1.25), Y(S.waist + .3), X(0), Y(S.top)); ctx.clip();
  ctx.fillStyle = "#d4b882"; ctx.fillRect(X(.06), Y(S.top), u * .4, u * (S.top - S.low)); // its right side in shade
  ctx.strokeStyle = gold; ctx.lineWidth = Math.max(1, u * .024); ctx.beginPath(); for (let i = 0; i < 9; i++) { const y = S.low + .2 + i * .15; ctx.moveTo(X(-.35), Y(y)); ctx.lineTo(X(.35), Y(y + .12)); } ctx.stroke(); ctx.restore(); // thread wound on it
  ctx.strokeStyle = deep; ctx.lineWidth = ol * 1.4; ctx.beginPath(); ctx.moveTo(X(0), Y(S.top)); ctx.quadraticCurveTo(X(S.w * 1.25), Y(S.waist + .3), X(0), Y(S.low)); ctx.quadraticCurveTo(X(-S.w * 1.25), Y(S.waist + .3), X(0), Y(S.top)); ctx.stroke();
  ellipseStroke(ctx, X(0), Y(.94), u * .26, u * .07, 0, deep, Math.max(2, u * .05)); ellipseStroke(ctx, X(0), Y(.94), u * .26, u * .07, 0, gold, Math.max(1.5, u * .03)); // the whorl
  // the tools
  for (const side of [-1, 1]) for (const H of G.hands) { const hx = side * H.hd[0], hy = H.hd[1], dx = Math.cos(H.ang) * side * 1.35, dy = Math.sin(H.ang) * 1.35; ctx.strokeStyle = deep; ctx.lineWidth = ol;
    if (H.what === "blades") for (const s of [-1, 1]) { ctx.fillStyle = light; ctx.beginPath(); ctx.moveTo(X(hx), Y(hy)); ctx.lineTo(X(hx + dx * .3 - dy * s * .07), Y(hy + dy * .3 + dx * s * .07)); ctx.lineTo(X(hx + dx * .05 + dy * s * .03), Y(hy + dy * .05 - dx * s * .03)); ctx.closePath(); ctx.fill(); ctx.stroke(); } // open shears
    else if (H.what === "bow") { ctx.fillStyle = gold; ctx.beginPath(); ctx.moveTo(X(hx - dy * .02), Y(hy + dx * .02)); ctx.lineTo(X(hx + dx * .14 - dy * .05), Y(hy + dy * .14 + dx * .05)); ctx.lineTo(X(hx + dx * .3), Y(hy + dy * .3)); ctx.lineTo(X(hx + dx * .14 + dy * .05), Y(hy + dy * .14 - dx * .05)); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.strokeStyle = light; ctx.beginPath(); ctx.moveTo(X(hx + dx * .14), Y(hy + dy * .14)); ctx.lineTo(X(hx + dx * .42), Y(hy + dy * .42)); ctx.stroke(); } // a shuttle, its thread running on
    else if (H.what === "lamp") { cachedGlow(ctx, X(hx), Y(hy + .12), u * .26, "#ffb347", .75); ctx.fillStyle = "#ffcf6a"; ctx.beginPath(); ctx.arc(X(hx), Y(hy + .12), u * .085, 0, TAU); ctx.fill(); ctx.strokeStyle = "#ff9a2e"; ctx.lineWidth = Math.max(1, u * .014); for (let i = 0; i < 3; i++) { const a = i * TAU / 3 + .4; ctx.beginPath(); ctx.ellipse(X(hx + Math.cos(a) * .08), Y(hy + .12 + Math.sin(a) * .08), u * .06, u * .036, a, 0, TAU); ctx.stroke(); } } // a knot of ember thread
    else for (const [col, w] of [[deep, .045], [gold, .026], [light, .01]]) { ctx.strokeStyle = col; ctx.lineWidth = Math.max(1, u * w); ctx.beginPath(); ctx.ellipse(X(hx + dx * .16), Y(hy + dy * .16), u * .13, u * .1, 0, .5, TAU - .2); ctx.stroke(); } // the snaring loop, a gold wire
  }
  if (pose) { cachedGlow(ctx, X(0), Y(1.4), u * .55, "#ffffff", .45); for (const side of [-1, 1]) { const H = G.hands[0]; cachedGlow(ctx, X(side * H.hd[0]), Y(H.hd[1]), u * .3, gold, .8); cachedGlow(ctx, X(side * H.hd[0]), Y(H.hd[1]), u * .16, "#ffffff", pose === 2 ? .95 : .75); } } // the raised shears flash
  ctx.restore();
}
// The Carillon Strider: a great ivory bell with a middle and a small one stacked on it, banded in gold, a knob on top; six stilt legs from
// round its lip, knees high, the far three behind; three clapper-arms jointed under its mouth, heavy clappers swinging. Eyes look out
// of round holes about its waist and from the dark of its mouth (drawn live). Winding up it rears and its clappers swing back; striking,
// it drops and they swing out.
function paintCarillon(ctx, q, frame, pose) {
  const { k, b, p } = q, u = q.u * CARILLON.size, [ivory, deep, gold, light] = p, G = carillonGeometry(frame, pose), X = (x) => k + q.flip * x * u, Y = (y) => b - y * u, C = CARILLON, ol = Math.max(1, u * .016), r0 = G.rise;
  ctx.save(); shadow(ctx, k, b, u * 1.05, u * .24, .2);
  cachedGlow(ctx, X(0), Y(2), u * .9, gold, .3);
  const leg = (L, far) => { rod(ctx, [X(L.hip[0]), Y(L.hip[1]), X(L.knee[0]), Y(L.knee[1]), X(L.foot[0]), Y(L.foot[1])], deep, far ? "#cbb58a" : ivory, u * .075);
    ctx.strokeStyle = gold; ctx.lineWidth = Math.max(1, u * .05); ctx.lineCap = "butt"; ctx.beginPath(); ctx.moveTo(X(L.knee[0] + (L.foot[0] - L.knee[0]) * .82), Y(L.knee[1] + (L.foot[1] - L.knee[1]) * .82)); ctx.lineTo(X(L.knee[0] + (L.foot[0] - L.knee[0]) * .86), Y(L.knee[1] + (L.foot[1] - L.knee[1]) * .86)); ctx.stroke(); ctx.lineCap = "round"; // a gold collar above the point
    ctx.fillStyle = gold; ctx.beginPath(); ctx.arc(X(L.knee[0]), Y(L.knee[1]), u * .045, 0, TAU); ctx.fill(); ctx.strokeStyle = deep; ctx.lineWidth = ol; ctx.stroke();
    ctx.fillStyle = gold; ctx.beginPath(); ctx.moveTo(X(L.foot[0] - .05), Y(L.foot[1] + .12)); ctx.lineTo(X(L.foot[0]), Y(L.foot[1] - .02)); ctx.lineTo(X(L.foot[0] + .05), Y(L.foot[1] + .12)); ctx.closePath(); ctx.fill(); ctx.stroke(); }; // a gold point for a foot
  for (const L of G.legs) shadow(ctx, X(L.foot[0]), Y(Math.min(L.foot[1], 0) + .02), u * .1, u * .035, .35); // where each stilt meets the stone
  for (const L of G.legs) if (L.d < 0) leg(L, true);
  const clapper = (K, small) => { rod(ctx, [X(K.top[0]), Y(K.top[1]), X(K.mid[0]), Y(K.mid[1]), X(K.end[0]), Y(K.end[1])], deep, gold, u * (small ? .03 : .04));
    ctx.fillStyle = ivory; ctx.strokeStyle = deep; ctx.lineWidth = ol; ctx.beginPath(); ctx.ellipse(X(K.end[0]), Y(K.end[1] - .05), u * (small ? .06 : .09), u * (small ? .08 : .12), 0, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = gold; ctx.beginPath(); ctx.ellipse(X(K.end[0]), Y(K.end[1] - .05), u * (small ? .06 : .09), u * .025, 0, 0, TAU); ctx.stroke(); };
  for (const K of G.clappers) clapper(K, false);
  // the great bell: shoulder to flared lip, its dark mouth under it
  const bell = (y0, y1, w0, w1, band) => { ctx.fillStyle = ivory; ctx.strokeStyle = deep; ctx.lineWidth = ol; const outline = () => { ctx.beginPath(); ctx.moveTo(X(-w0), Y(y0)); ctx.quadraticCurveTo(X(-w0 * 1.15), Y((y0 + y1) / 2), X(-w1 * .82), Y(y1 + (y0 - y1) * .2)); ctx.quadraticCurveTo(X(-w1), Y(y1 + .04), X(-w1 * 1.04), Y(y1));
    ctx.lineTo(X(w1 * 1.04), Y(y1)); ctx.quadraticCurveTo(X(w1), Y(y1 + .04), X(w1 * .82), Y(y1 + (y0 - y1) * .2)); ctx.quadraticCurveTo(X(w0 * 1.15), Y((y0 + y1) / 2), X(w0), Y(y0)); ctx.quadraticCurveTo(X(0), Y(y0 + w0 * .5), X(-w0), Y(y0)); ctx.closePath(); }; outline(); ctx.fill();
    ctx.save(); ctx.clip(); ctx.fillStyle = "#dccaa0"; ctx.beginPath(); ctx.ellipse(X(w1 * .95), Y((y0 + y1) / 2), u * w1 * .6, u * (y0 - y1) * .9, 0, 0, TAU); ctx.fill(); // the side away from the light
    ctx.fillStyle = "#c9b483"; ctx.beginPath(); ctx.ellipse(X(w1 * 1.15), Y((y0 + y1) / 2), u * w1 * .3, u * (y0 - y1) * .9, 0, 0, TAU); ctx.fill(); ctx.restore(); outline(); ctx.stroke();
    ctx.fillStyle = "#fffaf0"; ctx.beginPath(); ctx.ellipse(X(-w0 * .45), Y((y0 + y1) / 2 + .02), u * w1 * .1, u * (y0 - y1) * .3, -.1, 0, TAU); ctx.fill(); // a sheen down its side
    for (const t of band) { const y = y1 + (y0 - y1) * t, w = w1 + (w0 - w1) * Math.sqrt(t); ctx.strokeStyle = pose === 1 ? "#ffe08a" : gold; ctx.lineWidth = Math.max(1.5, u * .035); ctx.beginPath(); ctx.ellipse(X(0), Y(y), u * w * 1.02, u * w * .18, 0, .1, Math.PI - .1); ctx.stroke(); } };
  ctx.fillStyle = deep; ctx.beginPath(); ctx.ellipse(X(0), Y(C.lip + r0), u * .66, u * .15, 0, 0, TAU); ctx.fill(); // the mouth, from a little above
  bell(2.06 + r0, C.lip + r0, .3, .64, [.06, .22, .72]);
  bell(2.48 + r0, 2.02 + r0, .17, .34, [.1, .7]);
  bell(2.8 + r0, 2.44 + r0, .08, .19, [.15]);
  ctx.fillStyle = gold; ctx.strokeStyle = deep; ctx.lineWidth = ol; ctx.beginPath(); ctx.arc(X(0), Y(2.88 + r0), u * .05, 0, TAU); ctx.fill(); ctx.stroke(); ellipseStroke(ctx, X(0), Y(2.95 + r0), u * .045, u * .06, 0, gold, Math.max(1, u * .02)); // its knob, and a loop on it that holds nothing
  for (const s of [-1, 1]) clapper({ top: [s * .3, 2.06 + r0], mid: [s * .4, 1.92 + r0], end: [s * .42, 1.78 + r0 + (pose === 1 ? .08 : 0)] }, true); // two small clappers hanging from the middle bell's rim
  ctx.fillStyle = deep; for (const x of [-.3, 0, .3]) { ctx.beginPath(); ctx.arc(X(x), Y(1.82 + r0 - Math.abs(x) * .12), u * .075, 0, TAU); ctx.fill(); } ctx.beginPath(); ctx.arc(X(0), Y(2.3 + r0), u * .06, 0, TAU); ctx.fill(); // the holes its eyes look out of
  for (const L of G.legs) if (L.d >= 0) leg(L, false);
  if (pose) cachedGlow(ctx, X(0), Y(C.lip + r0 - .05), u * (pose === 2 ? .75 : .55), pose === 2 ? light : gold, pose === 2 ? .6 : .5); // the mouth rings with light: gathering, then struck
  ctx.restore();
}
// The rim: the body painted again without its glows into a scratch canvas, tinted dark, and stamped round the picture beneath it (once,
// when the picture is made). One scratch canvas is kept and reused.
let rimCanvas = null;
function rimUnder(g, sprite, paint, at, frame, pose) {
  const R = ANGEL_SPRITE.rim; if (!rimCanvas) rimCanvas = document.createElement("canvas");
  const c = rimCanvas; c.width = sprite.width; c.height = sprite.height; const h = c.getContext("2d"); if (!h) return;
  bodyOnly = true; try { paint(h, at, frame, pose); } finally { bodyOnly = false; }
  h.globalCompositeOperation = "source-in"; h.fillStyle = at.p[1]; h.fillRect(0, 0, c.width, c.height); h.globalCompositeOperation = "source-over";
  const w = Math.max(R.rimMin, at.u * R.w), d = w * .7071;
  g.save(); g.globalCompositeOperation = "destination-over"; g.globalAlpha = R.alpha;
  for (const [ox, oy] of [[w, 0], [-w, 0], [0, w], [0, -w], [d, d], [-d, d], [d, -d], [-d, -d]]) g.drawImage(c, ox, oy);
  g.restore();
}
const PAINT = { sixfoldHerald: paintLantern, fourfacedWarden: paintTotem, vigilWheel: paintOrrery, lotusVotary: paintWeaver, cloudbearer: paintCarillon };
const poseIndex = (state) => state === "windup" ? 1 : state === "attack" ? 2 : 0;
// One of the host: its body stamped from the cache (bobbing gently), then its eyes.
function drawAngel(ctx, q) {
  const kind = q.e.kind, paint = PAINT[kind]; if (!paint) return;
  const quiet = quietNow || !!q.e.reduceMotion, pose = poseIndex(q.state), n = ANGEL_SPRITE.frames[kind], frame = quiet ? 0 : Math.floor(Math.max(0, q.t) * ANGEL_SPRITE.fps[kind]) % n, box = ANGEL_SPRITE.box[kind];
  if (ANGEL_SPRITE.mirror[kind] === false) q.flip = 1; // (q is this frame's own record: monster-render.ts makes one per draw)
  const bob = quiet || kind === "cloudbearer" ? 0 : Math.sin(q.t * ANGEL_SPRITE.bob[0]) * q.u * ANGEL_SPRITE.bob[1];
  if (!canMake()) { paint(ctx, q, frame, pose); drawEyes(ctx, q, kind, frame, pose, quiet); return; }
  const u = Math.max(4, Math.round(q.u)), key = `${kind}:${pose}:${q.flip}:${u}:${frame}`;
  let sprite = sprites.get(key);
  if (!sprite) {
    sprite = document.createElement("canvas"); sprite.width = Math.ceil(u * box.w); sprite.height = Math.ceil(u * box.h);
    const g = sprite.getContext("2d"); if (!g) { paint(ctx, q, frame, pose); drawEyes(ctx, q, kind, frame, pose, quiet); return; }
    const at = { ...q, u, k: sprite.width / 2, b: u * box.foot, t: 0 };
    paint(g, at, frame, pose); rimUnder(g, sprite, paint, at, frame, pose);
    sprites.set(key, sprite); if (sprites.size > ANGEL_SPRITE.max) sprites.delete(sprites.keys().next().value);
  }
  const scale = q.u / u;
  ctx.drawImage(sprite, q.k - sprite.width * scale / 2, q.b - u * box.foot * scale + bob, sprite.width * scale, sprite.height * scale);
  drawEyes(ctx, q, kind, frame, pose, quiet, bob);
}
export const ANGEL_BODIES = { sixfoldHerald: drawAngel, fourfacedWarden: drawAngel, vigilWheel: drawAngel, lotusVotary: drawAngel, cloudbearer: drawAngel };

// ---------------------------------------------------------------- telegraphs (monster-render.ts drawPackTelegraphs) and effects
export const ANGEL_TELE = new Set(["angelGaze", "angelRays", "angelAura"]);
const PINK = { fill: "rgba(255,80,190,.18)", strong: "rgba(255,80,190,.3)", edge: "rgba(255,130,210,.72)" };
export function drawAngelTele(ctx, e, tele, cx, cy, s, now, palette) {
  const gold = palette?.[2] || "#ffd36a", light = palette?.[3] || "#ffffff", quiet = quietNow, pulse = quiet ? .7 : .55 + Math.sin(now / 90) * .25;
  if (tele.type === "angelGaze") {
    const half = tele.arc * Math.PI / 360, L = tele.length * s;
    ctx.fillStyle = tele.charging ? PINK.fill : "rgba(255,220,130,.22)"; ctx.strokeStyle = PINK.edge; ctx.lineWidth = 2; if (tele.charging) ctx.setLineDash([s * .18, s * .1]);
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, L, tele.angle - half, tele.angle + half); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.setLineDash([]);
    if (!tele.charging) { ctx.strokeStyle = gold; ctx.globalAlpha = .5 * pulse; ctx.lineWidth = Math.max(1, s * .05); for (let i = 1; i <= 3; i++) { ctx.beginPath(); ctx.arc(cx, cy, L * i / 3.2, tele.angle - half, tele.angle + half); ctx.stroke(); } ctx.globalAlpha = 1; }
  } else if (tele.type === "angelRays") {
    for (let i = 0; i < tele.n; i++) {
      const a = tele.fan ? tele.angle + (i - (tele.n - 1) / 2) * tele.fan : tele.angle + (tele.halo ? (i + .5) : i) * TAU / tele.n, ex = cx + Math.cos(a) * tele.length * s, ey = cy + Math.sin(a) * tele.length * s;
      if (tele.charging) { ctx.strokeStyle = PINK.edge; ctx.lineWidth = Math.max(1, s * .05); ctx.setLineDash([s * .2, s * .12]); ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(ex, ey); ctx.stroke(); ctx.setLineDash([]); }
      else for (const [w, c] of [[tele.width * 1.6, gold + "44"], [tele.width, gold + "aa"], [tele.width * .35, light]]) { ctx.strokeStyle = c; ctx.lineWidth = Math.max(1, s * w * (.9 + pulse * .2)); ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(ex, ey); ctx.stroke(); }
    }
  } else if (tele.type === "angelAura") {
    const R = tele.radius * s; ctx.fillStyle = tele.charging ? PINK.fill : "rgba(255,220,130,.2)"; ctx.strokeStyle = PINK.edge; ctx.lineWidth = 2; if (tele.charging) ctx.setLineDash([s * .15, s * .1]);
    ctx.beginPath(); ctx.ellipse(cx, cy + s * .15, R, R * .62, 0, 0, TAU); ctx.fill(); ctx.stroke(); ctx.setLineDash([]);
    if (!tele.charging) { ctx.strokeStyle = gold; ctx.globalAlpha = .55 * pulse; ctx.lineWidth = Math.max(1, s * .05); ctx.beginPath(); ctx.ellipse(cx, cy + s * .15, R * .7, R * .43, 0, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1; }
  }
}
// A lance of light in flight (drawn at the height it was thrown from), or a ring of white fire rolling out.
export function drawAngelEffect(ctx, f, s, now, presentation = {}) {
  const quiet = !!(presentation.reduceMotion || presentation.safeMode) || quietNow, x = (f.x + .5) * s, y = (f.y + .62) * s;
  ctx.save(); ctx.lineCap = "round";
  if (f.kind === "angelLance") {
    const a = Math.atan2(f.vy || 0, f.vx || 1), L = s * .9, ly = y - s * .85, tx = x - Math.cos(a) * L, ty = ly - Math.sin(a) * L;
    cachedGlow(ctx, x, ly, s * .45, "#ffd36a", .6);
    for (const [w, c] of [[.22, "#ffd36a88"], [.11, "#fff4c8"], [.045, "#ffffff"]]) { ctx.strokeStyle = c; ctx.lineWidth = Math.max(1, s * w); ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(x, ly); ctx.stroke(); }
    ctx.fillStyle = "rgba(255,80,190,.25)"; ctx.beginPath(); ctx.ellipse(x, y, s * (f.radius + .3), s * (f.radius + .3) * .6, 0, 0, TAU); ctx.fill(); // where it would strike, on the floor
  } else if (f.kind === "angelRing") {
    if (f.arming > 0) { ctx.strokeStyle = PINK.edge; ctx.lineWidth = 1.5; ctx.setLineDash([s * .15, s * .12]); ctx.beginPath(); ctx.ellipse(x, y, f.radius * s, f.radius * s * .6, 0, 0, TAU); ctx.stroke(); ctx.setLineDash([]); }
    else {
      const r = Math.max(.05, Number(f.ring) || 0) * s, alpha = Math.max(.25, Math.min(1, (f.life ?? 0) * 3)); ctx.globalAlpha = alpha;
      for (const [w, c] of [[.34, "rgba(255,190,80,.35)"], [.16, "#ffd36a"], [.06, "#ffffff"]]) { ctx.strokeStyle = c; ctx.lineWidth = Math.max(1, s * w); ctx.beginPath(); ctx.ellipse(x, y, r, r * .6, 0, 0, TAU); ctx.stroke(); }
      ctx.fillStyle = "#fff4c8"; const n = 14, spin = quiet ? 0 : now / 400;
      for (let i = 0; i < n; i++) { const a = i * TAU / n + spin, fx = x + Math.cos(a) * r, fy = y + Math.sin(a) * r * .6, h = s * (.22 + .08 * ((i * 7) % 3)); ctx.beginPath(); ctx.moveTo(fx - s * .05, fy); ctx.lineTo(fx, fy - h); ctx.lineTo(fx + s * .05, fy); ctx.fill(); }
      ctx.strokeStyle = PINK.edge; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(x, y, r, r * .6, 0, 0, TAU); ctx.stroke();
    }
  }
  ctx.restore();
}
