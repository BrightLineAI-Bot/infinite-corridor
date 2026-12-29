// Lumenlynx in Close View (2026-12-29; the dragon rework, Tim 2026-12-29: "it should have a dragon's face ... more muscular and defined,
// closer to the Questing Beast"): the same white dragon-cat as its Standard View art (lumen-lynx-render.ts), on the shared beast rig
// (close-view-beast-rig.ts). One continuous skinned hide, as the Questing Beast's: the trunk, neck and skull are one loft blended across
// their bones, each leg one loft through its three bones, the tail one loft through its four. A deep chest and heavy shoulders, a tucked
// waist, a heavy haunch, muscle masses over the shoulder blades, the forearms, the glutes, the thighs and the calves, a low feline-reptile
// crouch on digitigrade legs with dark hooked claws. The head is a dragon's: an angular skull, a heavy brow ridge over slit eyes, a long
// muzzle with flared nostrils and a ridge of nasal scale, cheek and jaw scale, fangs in both jaws, and the flat frill grown from the
// back of the skull as a crown of rays, white to violet (its own bone, so it flares when it bristles). Pearl scale across the flanks,
// ventral scutes under the chest and belly, the violet mane ridge from the nape to the tail's root, star-freckles over the shoulders and
// the tail's fan of violet quills.
// Its bones are root bones laid each frame along joints worked out here from its pose contract (lumen-lynx-moves.ts: e.lnxAct, lnxAir,
// lnxDrill, lnxHide, lnxGlow, lnxEyes, lnxMouth, lnxFaceA, lnxGait), each bound at its rest joint with its rest direction folded out
// (REST_AX), so a vertex blended between two bones follows both: 22 bones (the body, the neck, the head, the jaw, the frill, three tail
// bones and the tail's fan, three bones a leg, and the drill). The freckles and the mane's tips are emissive channel 2 (they light before
// the quills), the eyes channel 1 (the Twin Gaze), the drill channel 3. Its drill (Tim, 2026-12-29: no whole body turned over for a spin)
// is its own bone: a violet cone of spiral ridges with a white streak behind; while it drills the body tucks low behind it, and the
// drill's bone turns about its own long axis only (the whirl). Its afterimages, quills, beams and meteors stand up as cards
// (drawLynxCloseFx). Meshes are built once per tier and cached; a frame writes only the bones. No allocation per frame.
import { LYNX, LYNX_VIEW } from "./lumen-lynx.js?v=r1528-15bd09bdb2a1";
import { quillAt } from "./lumen-lynx-moves.js?v=r1528-15bd09bdb2a1";
import { defineSkeleton, createPose, resetPose, setWorldAxes, resolveBone, writeSkin, meshBuilder, clamp01, solveTwoBone, TIER_DETAIL } from "./close-view-beast-rig.js?v=r1528-15bd09bdb2a1";

const hex = (s) => parseInt(s.slice(1), 16);
const COL = Object.freeze({ white: hex("#f4f2fa"), lit: hex("#fbfaff"), shade: hex("#cfc9e0"), deep: hex("#9a93b2"), dusk: hex("#7d7598"), pearl: hex("#e2dcf6"), scute: hex("#e9e4f4"), scuteDark: hex("#c4bcd9"),
  violet: hex("#8a5cd6"), violetDeep: hex("#55339a"), violetLit: hex("#c3a2ff"), eye: hex("#d2b4ff"), freckle: hex("#e9dcff"), pupil: hex("#1e0c3c"), mouth: hex("#3b2060"),
  claw: hex("#3d3356"), tooth: hex("#fffdf6"), nostril: hex("#2a1d40"), glow: hex("#efe2ff") });
// Its budget (the beast slot's), its emissive channels, the death's length, its rest joints (tiles: forward, side, up; the near side's
// legs, mirrored for the far side), the pose's offsets, and the cards' sizes.
export const LYNX_CV = Object.freeze({ triangles: Object.freeze({ full: 5000, balanced: 3000, low: 1200 }), emit: Object.freeze({ eyes: 1, freckle: 2, drill: 3 }), deathMs: 2400,
  rest: Object.freeze({ rump: Object.freeze([-.8, 0, .94]), sh: Object.freeze([.5, 0, .98]), hb: Object.freeze([1.2, 0, 1.06]), nose: Object.freeze([1.92, 0, .96]),
    hinge: Object.freeze([1.24, 0, .96]), chin: Object.freeze([1.82, 0, .86]), frillA: Object.freeze([1.22, 0, 1.18]), frillB: Object.freeze([.68, 0, 1.32]),
    t1: Object.freeze([-1.4, 0, .78]), t2: Object.freeze([-1.96, 0, .88]), t3: Object.freeze([-2.26, 0, 1.3]), tip: Object.freeze([-2.18, 0, 1.76]),
    hind: Object.freeze([Object.freeze([-.76, .21, .84]), Object.freeze([-.52, .25, .52]), Object.freeze([-.86, .23, .25]), Object.freeze([-.76, .23, .03])]), // hip, knee, hock, paw
    fore: Object.freeze([Object.freeze([.46, .23, .8]), Object.freeze([.3, .26, .46]), Object.freeze([.47, .24, .14]), Object.freeze([.6, .24, .03])]) }), // shoulder, elbow, wrist, paw
  // the head's offset from where its skull and jaw are drawn (Tim, 2026-12-29: forward and down on a longer, lower neck, carried low and
  // level like a monitor lizard's), the drill's root (where it was), and the mouth's height for the beam's cards
  head: Object.freeze([.22, 0, -.18]), drillAt: Object.freeze([.83, 1.14]), mouthZ: .9,
  stride: .32, lift: .16, crouch: .25, bob: .03, glowBase: .55, eyeBase: .4, drillTuck: .35, frillFlare: .16 });
const RS = LYNX_CV.rest, HO = LYNX_CV.head, L = Object.freeze({ drill: 1.7 });
const NAMES = ["body", "neck", "head", "jaw", "frill", "tail1", "tail2", "tail3", "fan", "flU", "flL", "flP", "frU", "frL", "frP", "hlU", "hlL", "hlP", "hrU", "hrL", "hrP", "drill"];
const LEGS = Object.freeze([["flU", "flL", "flP", 1, -1], ["frU", "frL", "frP", 1, 1], ["hlU", "hlL", "hlP", 0, -1], ["hrU", "hrL", "hrP", 0, 1]]); // [upper, lower, paw, fore?, side]
// Each bone's rest segment (from, to) in model space: it is bound at `from`, and its rest direction is folded out each frame.
const legRest = (fore, side, j) => { const p = (fore ? RS.fore : RS.hind)[j]; return [p[0], p[1] * side, p[2]]; };
const SEG = Object.freeze({ body: [RS.rump, RS.sh], neck: [[RS.sh[0], 0, RS.sh[2]], RS.hb], head: [RS.hb, RS.nose], jaw: [RS.hinge, RS.chin], frill: [RS.frillA, RS.frillB],
  tail1: [RS.rump, RS.t1], tail2: [RS.t1, RS.t2], tail3: [RS.t2, RS.t3], fan: [RS.t3, RS.tip], drill: [[0, 0, 0], [L.drill, 0, 0]],
  ...Object.fromEntries(LEGS.flatMap(([u, l, p, fore, side]) => [[u, [legRest(fore, side, 0), legRest(fore, side, 1)]], [l, [legRest(fore, side, 1), legRest(fore, side, 2)]], [p, [legRest(fore, side, 2), legRest(fore, side, 3)]]])) });
export const LYNX_SKELETON = defineSkeleton(NAMES.map((name) => ({ name, parent: null, at: [...SEG[name][0]] })));
const BI = LYNX_SKELETON.index, E = LYNX_CV.emit, NB = NAMES.length;
// The rest frames (f along the bone, r the creature's right, u = f x r) and lengths, as layAlong builds them at yaw 0.
const REST_AX = new Float64Array(NB * 9), REST_LEN = new Float64Array(NB);
for (let i = 0; i < NB; i++) { const [a, b] = SEG[NAMES[i]]; let fx = b[0] - a[0], fy = b[1] - a[1], fz = b[2] - a[2]; const d = Math.sqrt(fx * fx + fy * fy + fz * fz) || 1e-6; fx /= d; fy /= d; fz /= d;
  let ux = fy * 0 - fz * 1, uy = fz * 0 - fx * 0, uz = fx * 1 - fy * 0; const m = Math.sqrt(ux * ux + uy * uy + uz * uz) || 1; ux /= m; uy /= m; uz /= m;
  const rx = uy * fz - uz * fy, ry = uz * fx - ux * fz, rz = ux * fy - uy * fx, o = i * 9; REST_AX.set([fx, fy, fz, rx, ry, rz, ux, uy, uz], o); REST_LEN[i] = d; }

// ---------------------------------------------------------------- the mesh (built once per tier; model space: f forward, r right, u up)
const lerpHex = (a, b, t) => { t = clamp01(t); const ch = (sh) => Math.round(((a >> sh) & 255) + ((((b >> sh) & 255) - ((a >> sh) & 255)) * t)); return (ch(16) << 16) | (ch(8) << 8) | ch(0); };
const hash = (i, k) => ((((i * 2654435761) ^ (k * 40503)) >>> 0) % 100) / 100;
// The trunk, neck and skull: [f, u, half width, half height, bone, bone b, weight b]. A heavy haunch, a tucked waist, a deep chest under
// heavy shoulders, a short thick neck carried forward (never an upright horse's), into the back of the skull.
const TRUNK = Object.freeze([
  [-1.14, .92, .1, .11, "body"], [-1.06, .91, .21, .2, "body"], [-.92, .9, .28, .26, "body"], [-.74, .89, .29, .26, "body"], [-.54, .94, .21, .16, "body"], [-.34, .93, .21, .18, "body"],
  [-.1, .88, .26, .29, "body"], [.12, .88, .3, .39, "body"], [.32, .9, .31, .4, "body"], [.5, .95, .28, .34, "body", "neck", .25], [.66, .99, .23, .26, "neck", "body", .25],
  [.82, .99, .2, .215, "neck"], [.96, 1.0, .175, .185, "neck"], [1.1, 1.03, .16, .165, "neck", "head", .45], [1.2, 1.06, .16, .16, "head", "neck", .2]]);
// The skull, on the head: [f, u, half width, half height]: broad behind the eyes, narrowing into a long muzzle, the nose's bulb.
const SKULL = Object.freeze([[.97, 1.27, .15, .15], [1.06, 1.29, .17, .155], [1.16, 1.285, .165, .14], [1.26, 1.265, .13, .12], [1.38, 1.24, .1, .1], [1.5, 1.21, .086, .085],
  [1.6, 1.185, .08, .072], [1.67, 1.165, .064, .058], [1.715, 1.15, .036, .036], [1.735, 1.14, 0, 0]]);
const JAWS = Object.freeze([[.98, 1.16, .13, .07], [1.1, 1.13, .125, .062], [1.28, 1.1, .095, .052], [1.46, 1.07, .072, .043], [1.58, 1.05, .052, .034], [1.635, 1.04, 0, 0]]);
// A point on a lofted surface at f, angle th (0: the right flank's equator, + up), its outward push `out` (0 on the hide).
function surf(T, f, th, side, out = 0) { let j = 0; while (j < T.length - 2 && T[j + 1][0] < f) j++; const a = T[j], b = T[j + 1], k = clamp01((f - a[0]) / (b[0] - a[0] || 1));
  const u = a[1] + (b[1] - a[1]) * k, rx = a[2] + (b[2] - a[2]) * k, rz = a[3] + (b[3] - a[3]) * k; return [f, side * Math.cos(th) * (rx + out), u + Math.sin(th) * (rz + out)]; }
function buildMesh(tier) {
  const mb = meshBuilder(LYNX_SKELETON, TIER_DETAIL[tier] ?? 1), full = tier === "full", low = tier === "low", bw = LYNX_SKELETON.bindWorld;
  const at = (bone, p) => { const i = BI[bone] * 3, o = bone === "head" || bone === "jaw" ? 1 : 0; return [p[0] + HO[0] * o - bw[i], p[1] - bw[i + 1], p[2] + HO[2] * o - bw[i + 2]]; }; // the skull's and jaw's parts are authored where they were, moved by HO
  const ell = (bone, p, r, F, U, c, e = 0, rings = low ? 3 : 4, seg = low ? 6 : 8) => mb.bone(bone).color(c, e).ellipsoid({ at: at(bone, p), radius: r, F, U, rings, seg, minSeg: 4 });
  // a flat blade (a fang, a claw, a frill ray, a mane fin, a quill): a profile in the (F, U) plane, `thick` across
  const blade = (bone, p, F, U, pts, thick, c, e = 0) => mb.bone(bone).color(c, e).slab({ at: at(bone, p), F, U, points: pts, thick, bevel: 0 });
  // ---- the trunk: white, lit along the back, shading to a lilac grey down the flanks; pearl scale mottled on the flanks; pale ventral
  // scutes banded under the chest and belly; the mane's violet root along the spine
  const trunkTone = (i, k, st) => { const m = hash(i + 3, k); let c = lerpHex(COL.white, COL.lit, Math.max(0, st) * .6); c = lerpHex(c, COL.shade, Math.max(0, -st + .1) * 1.4); if (st < -.55) c = lerpHex(c, COL.deep, (-st - .55) * 1.6);
    if (st > -.35 && st < .55 && i >= 2 && i <= 9 && (i + k) % 2 === 0) c = lerpHex(c, COL.pearl, .7); if (m > .82) c = lerpHex(c, COL.shade, .35);
    if (st < -.6 && i >= 5 && i <= 9) c = i % 2 ? COL.scute : COL.scuteDark; if (st > .93 && i <= 11) c = lerpHex(c, COL.violetDeep, .5); return c; };
  mb.color(COL.white).loft({ seg: low ? 8 : full ? 16 : 12, minSeg: low ? 6 : 7, sections: TRUNK.map(([f, u, rx, rz, a, b, w]) => ({ at: [f, 0, u], rx, rz, bones: [a, b ?? a, w || 0] })), tone: trunkTone, caps: false });
  // ---- muscle: masses proud of the hide on the bones that move them: the shoulder blades and the heavy deltoids, the pectorals, the
  // glutes over the haunch, the thighs, the calves and the forearms; ribs shadowed over the lean flank
  for (const s of [-1, 1]) {
    ell("body", [.36, s * .22, 1.06], [.19, .06, .13], [.55, 0, -.83], [.83, 0, .55], COL.white); // the shoulder blade
    ell("body", [-.82, s * .19, 1.04], [.24, .075, .15], [1, 0, -.25], [.25, 0, 1], COL.white); // the glute
    if (!low) ell("body", [.42, s * .13, .7], [.13, .1, .15], [.4, 0, -.9], [.9, 0, .4], COL.shade); // the pectoral
    if (!low) for (let r = 0; r < 3; r++) ell("body", surf(TRUNK, -.22 + r * .13, -.15, s, -.012), [.12, .02, .035], [0, 0, 1], [1, 0, 0], COL.shade, 0, 2, 5); // the ribs
    ell("neck", [.8, s * .11, .98], [.18, .06, .08], [.95, 0, .3], [-.3, 0, .95], COL.white); // a neck cord into the shoulder
  }
  // ---- star-freckles across the shoulders (channel 2: they light before the quills)
  for (let i = 0; i < (low ? 3 : 7); i++) for (const s of [-1, 1]) ell("body", surf(TRUNK, .2 + (i % 4) * .07, .55 + (i >> 2) * .25 + (i % 2) * .08, s, .005), [.026, .014, .026], [1, 0, 0], [0, 0, 1], COL.freckle, E.freckle, 2, 4);
  // ---- pearl scale plates down the flanks (full and balanced)
  if (!low) { const cols = full ? 8 : 4, rows = full ? 3 : 2; for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) for (const s of [-1, 1]) { const f = -.62 + c * (.84 / (cols - 1)) + (r % 2) * .05, th = -.2 + r * .3;
    ell("body", surf(TRUNK, f, th, s, .002), [.045, .012, .03], [1, 0, 0], [0, 0, 1], c % 2 ? COL.pearl : COL.scuteDark, 0, 2, 4); } }
  // ---- the skull: one loft on the head, its back blended into the neck
  const skullTone = (i, k, st) => st < -.5 ? COL.shade : (i >= 4 && i <= 7 && (i + k) % 2 === 0 ? COL.pearl : st > .4 ? COL.lit : COL.white);
  mb.color(COL.white).loft({ seg: low ? 5 : full ? 14 : 10, minSeg: 5, sections: SKULL.map(([f, u, rx, rz], i) => ({ at: [f + HO[0], 0, u + HO[2]], rx, rz, bones: ["head", "neck", i ? 0 : .3] })), tone: skullTone });
  for (const s of [-1, 1]) {
    // the brow ridge: a heavy shelf over each eye, angled in toward the muzzle, a backswept spur at its end
    ell("head", [1.2, s * .115, 1.395], [.15, .055, .04], [1, -s * .28, -.12], [0, 0, 1], COL.lit);
    if (!low) blade("head", [1.1, s * .13, 1.41], [-1, s * .25, .25], [0, 0, 1], [[0, -.03], [.16, -.004], [0, .02]], .03, COL.pearl);
    // the eye under the brow (channel 1: the Twin Gaze), its slit pupil, a dark socket round it
    if (!low) ell("head", [1.22, s * .128, 1.325], [.065, .02, .036], [1, -s * .3, 0], [0, 0, 1], COL.dusk, 0, 2, 6);
    ell("head", [1.225, s * .138, 1.328], [.052, .018, .028], [1, -s * .3, 0], [0, 0, 1], COL.eye, E.eyes, 2, 6);
    if (!low) ell("head", [1.232, s * .152, 1.328], [.009, .006, .024], [1, 0, 0], [0, 0, 1], COL.pupil, 0, 2, 4);
    // the cheek: a jaw muscle under scale at the hinge, and scale along the muzzle's side
    ell("head", [1.07, s * .15, 1.22], [.1, .05, .07], [1, 0, -.2], [0, 0, 1], COL.white);
    if (!low) for (let c = 0; c < (full ? 6 : 3); c++) ell("head", [1.02 + c * .05 + (c % 2) * .02, s * (.185 - c * .008), 1.21 + (c % 2) * .04], [.03, .01, .022], [1, 0, 0], [0, 0, 1], c % 2 ? COL.pearl : COL.scuteDark, 0, 2, 4);
    if (!low) for (let c = 0; c < (full ? 5 : 3); c++) { const f = 1.34 + c * .07; ell("head", surf(SKULL, f, .15, s, 0), [.03, .008, .018], [1, 0, 0], [0, 0, 1], c % 2 ? COL.scuteDark : COL.pearl, 0, 2, 4); }
    // the nostril: a flared rim and its dark opening on the nose's bulb
    ell("head", [1.665, s * .04, 1.202], [.035, .025, .02], [1, 0, .3], [0, 0, 1], COL.lit, 0, 2, 5);
    ell("head", [1.68, s * .048, 1.206], [.018, .012, .011], [1, s * .4, .2], [0, 0, 1], COL.nostril, 0, 2, 4);
    // the fangs: an upper row along the lip, the great fang forward; a lower row on the jaw
    const up = low ? [1.56] : [1.32, 1.4, 1.48, 1.56, 1.63];
    for (const f of up) { const big = f === 1.56, w = .07 - (f - 1.3) * .08, L = big ? .085 : .04; blade("head", [f, s * w, 1.14 - (f - 1.3) * .12], [.12, 0, -1], [1, 0, 0], [[0, -.016], [L, .004], [0, .014]], .014, COL.tooth); }
    const dn = low ? [1.48] : [1.2, 1.32, 1.42, 1.5];
    for (const f of dn) { const big = f === 1.48 || f === 1.5, w = .1 - (f - 1.1) * .12, L = big ? .07 : .035; blade("jaw", [f, s * w, 1.095 - (f - 1.1) * .1], [-.1, 0, 1], [1, 0, 0], [[0, -.014], [L, -.004], [0, .012]], .013, COL.tooth); }
  }
  // the nasal ridge: a row of scale plates down the muzzle's top
  if (!low) for (let c = 0; c < (full ? 6 : 3); c++) { const f = 1.3 + c * .065; ell("head", surf(SKULL, f, Math.PI / 2, 1, -.004), [.036, .02, .012], [1, 0, -.15], [0, 0, 1], c % 2 ? COL.pearl : COL.lit, 0, 2, 5); }
  // ---- the jaw: a lower jaw under the skull (it opens for the breath and the roar), the mouth's dark inside on its top
  mb.color(COL.shade).loft({ seg: low ? 6 : 10, minSeg: low ? 4 : 5, sections: JAWS.map(([f, u, rx, rz]) => ({ at: [f + HO[0], 0, u + HO[2]], rx, rz, bones: ["jaw", "jaw", 0] })), tone: (i, k, st) => st > .3 ? COL.white : st < -.4 ? (i % 2 ? COL.scute : COL.scuteDark) : COL.shade });
  mb.bone("jaw").color(COL.mouth).box({ at: at("jaw", [1.3, 0, 1.14]), size: [.28, .075, .012], bevel: 0 });
  if (!low) mb.bone("head").color(COL.mouth).box({ at: at("head", [1.32, 0, 1.145]), size: [.3, .08, .012], bevel: 0 });
  // ---- the frill: a crown of flat rays grown from the back of the skull, swept back, white at the root and violet to the rim, a
  // deep violet web between neighbouring rays; its own bone, so it flares when it bristles
  { const n = low ? 4 : 7, A = RS.frillA; for (let k = 0; k < n; k++) { const a = (k / (n - 1) - .5) * 2.7, sp = Math.sin(a), cp = Math.cos(a), dir = [-.85, sp * .72, .3 + cp * .4], Lr = .62 + .14 * (1 - Math.abs(a) / 1.35), m = Math.hypot(...dir), d = [dir[0] / m, dir[1] / m, dir[2] / m];
    const U = [0, -cp, sp * .5], root = [A[0] - .04, sp * .08, A[2] - .03 + cp * .03];
    blade("frill", root, d, U, [[0, -.075], [Lr, 0], [0, .068]], .026, COL.violet); // a straight-edged blade, root to point
    blade("frill", root, d, U, [[0, -.08], [Lr * .45, 0], [0, .072]], .034, COL.white); // its white root: a sharp spike, never a rounded lobe
    if (!low) blade("frill", [root[0] + d[0] * Lr * .75, root[1] + d[1] * Lr * .75, root[2] + d[2] * Lr * .75], d, U, [[0, -.01], [Lr * .22, 0], [0, .01]], .03, COL.violetLit, E.freckle);
    if (!low && k < n - 1) { const b = ((k + .5) / (n - 1) - .5) * 2.7, sb = Math.sin(b), cb = Math.cos(b), db = [-.85, sb * .72, .3 + cb * .4], mb2 = Math.hypot(...db), dd = [db[0] / mb2, db[1] / mb2, db[2] / mb2], Lw = .66;
      blade("frill", [A[0] - .04, sb * .08, A[2] - .03 + cb * .03], dd, [0, -cb, sb * .5], [[0, -.004], [Lw, -.13], [Lw * .66, 0], [Lw, .13], [0, .004]], .008, COL.violetDeep); } } } // the web, notched to a V between the rays
  // ---- the mane ridge: violet fins sunk into the spine from the nape to the tail's root, each leaning back, a darker root and a lit
  // tip that catches the freckles' glow (channel 2), two staggered rows for its volume
  { const n = low ? 4 : full ? 18 : 12; for (let i = 0; i < n; i++) { const u = i / (n - 1), f = .8 - u * 1.9, bone = f > .55 ? "neck" : "body", top = surf(TRUNK, Math.max(-1.1, f), Math.PI / 2, 1, -.03), h = (.11 + .05 * Math.sin(u * Math.PI)) * (i % 2 ? .8 : 1), s = i % 2 ? 1 : -1;
    blade(bone, [top[0], s * .03, top[2]], [-.82, s * .18, .55], [.55, 0, .82], [[0, -.08], [h * .55, -.07], [h, -.02], [h * .8, .03], [h * .3, .06], [0, .08]], .035, i % 3 === 0 ? COL.violetDeep : COL.violet);
    if (!low && i % 2 === 0) ell(bone, [top[0] - .82 * h * .85, s * .05, top[2] + .55 * h * .85], [.022, .02, .022], [1, 0, 0], [0, 0, 1], COL.violetLit, E.freckle, 2, 4); } }
  // ---- the tail: one loft out of the haunch, white, banded violet toward its end, a few dorsal fins, and its fan of quills
  { const T = [[-.98, .93, .17, .17, "body", "tail1", .15], [-1.2, .84, .125, .12, "tail1"], [-1.4, .78, .1, .095, "tail1", "tail2", .5], [-1.68, .8, .085, .082, "tail2"], [-1.96, .88, .072, .072, "tail2", "tail3", .5],
      [-2.16, 1.04, .058, .058, "tail3"], [-2.26, 1.3, .05, .05, "tail3", "fan", .5], [-2.25, 1.54, .044, .044, "fan"], [-2.19, 1.76, .032, .032, "fan"], [-2.17, 1.82, 0, 0, "fan"]];
    mb.color(COL.white).loft({ seg: low ? 5 : full ? 11 : 8, minSeg: low ? 4 : 5, sections: T.map(([f, u, rx, rz, a, b, w]) => ({ at: [f, 0, u], rx, rz, bones: [a, b ?? a, w || 0] })), tone: (i, k, st) => i >= 8 ? COL.violetDeep : i >= 7 ? COL.violet : i === 6 || i === 4 ? COL.violet : st < -.3 ? COL.shade : COL.white });
    const n = low ? 4 : 8, tip = RS.tip; for (let q = 0; q < n; q++) { const a = (q / (n - 1) - .5) * 2.4, d = [-.35 + .3 * Math.cos(a), Math.sin(a) * .75, .75 * Math.cos(a) + .2], m = Math.hypot(...d), dd = [d[0] / m, d[1] / m, d[2] / m], Lq = .42 + .08 * (q % 2);
      blade("fan", [tip[0], tip[1], tip[2] - .05], dd, [0, -Math.cos(a), Math.sin(a) * .5], [[0, -.035], [Lq * .5, -.04], [Lq, 0], [Lq * .5, .03], [0, .03]], .03, q % 2 ? COL.violet : COL.violetDeep); } }
  // ---- the legs: one loft each through the upper leg, the lower leg and the paw (digitigrade: the knee forward, the hock high behind;
  // the elbow back, the wrist low), muscle on the thigh, the calf and the forearm, a broad paw and four dark hooked claws
  for (const [u, l, p, fore, side] of LEGS) { const J = (j) => legRest(fore, side, j), j0 = J(0), j1 = J(1), j2 = J(2), j3 = J(3), mid = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
    const S = fore ? [[[j0[0], j0[1] * .8, j0[2] + .14], .24, .16, u], [mid(j0, j1, .45), .18, .13, u], [j1, .12, .1, u, l, .5], [mid(j1, j2, .4), .115, .095, l], [j2, .07, .07, l, p, .5], [mid(j2, j3, .5), .065, .075, p], [j3, .06, .072, p], [[j3[0] + .07, j3[1], j3[2]], 0, 0, p]]
      : [[[j0[0], j0[1] * .8, j0[2] + .12], .28, .17, u], [mid(j0, j1, .45), .23, .15, u], [j1, .13, .1, u, l, .5], [mid(j1, j2, .45), .105, .085, l], [j2, .068, .068, l, p, .5], [mid(j2, j3, .5), .055, .06, p], [j3, .065, .075, p], [[j3[0] + .08, j3[1], j3[2]], 0, 0, p]];
    mb.color(COL.white).loft({ seg: low ? 4 : full ? 9 : 7, minSeg: 4, up: [0, 1, 0], sections: S.map(([at0, rx, rz, a, b, w]) => ({ at: at0, rx, rz, bones: [a, b ?? a, w || 0] })), tone: (i, k, st) => { let c = hash(i, k) > .75 ? COL.pearl : COL.white; c = lerpHex(c, COL.shade, i / (S.length - 1) * .9); return i <= 1 ? lerpHex(c, COL.shade, .35) : c; } });
    if (low) { /* the low tier: the loft alone */ } else if (fore) { ell(u, mid(j0, j1, .3), [.2, .1, .15], [j1[0] - j0[0], 0, j1[2] - j0[2]], [1, 0, .3], COL.white, 0, 3, 7); ell(l, mid(j1, j2, .3), [.14, .08, .085], [j2[0] - j1[0], 0, j2[2] - j1[2]], [1, 0, 0], COL.white, 0, 3, 6); } // deltoid and forearm
    else { ell(u, mid(j0, j1, .35), [.24, .11, .19], [j1[0] - j0[0], 0, j1[2] - j0[2]], [1, 0, 0], COL.white, 0, 3, 7); ell(l, [mid(j1, j2, .3)[0] - .05, j1[1], mid(j1, j2, .3)[2]], [.15, .07, .075], [j2[0] - j1[0], 0, j2[2] - j1[2]], [1, 0, 0], COL.white, 0, 3, 6); } // thigh and calf
    ell(p, [j3[0] + .03, j3[1], j3[2] + .03], [.1, .08, .045], [1, 0, 0], [0, 0, 1], COL.white, 0, low ? 2 : 3, low ? 5 : 7); // the paw
    for (let c = 0; c < (low ? 0 : 4); c++) { const y = (c - 1.5) * .034; blade(p, [j3[0] + .07, j3[1] + y, j3[2] + .03], [1, y * 2, -.55], [.55, 0, 1], [[0, -.014], [.05, -.012], [.085, -.03], [.045, .006], [0, .016]], .016, COL.claw); } }
  // ---- the drill: a violet cone of spiral ridges, point forward, a white streak trailing (channel 3)
  mb.bone("drill").color(COL.violetDeep, E.drill).lathe({ at: [0, 0, 0], seg: full ? 12 : low ? 6 : 9, minSeg: 6, rings: [[0, .55], [L.drill * .5, .32], [L.drill, .02]] });
  for (let i = 0; i < (low ? 3 : full ? 7 : 6); i++) { const u = i / (low ? 3 : full ? 7 : 6); mb.color(COL.violetLit, E.drill).lathe({ at: [L.drill * u * .95, 0, 0], seg: full ? 12 : low ? 6 : 9, minSeg: 6, caps: false, phase: u * 2, rings: [[0, (.57 - .55 * u) * 1.02], [.06, (.57 - .55 * (u + .035)) * 1.02]] }); }
  mb.color(COL.glow, E.drill).lathe({ at: [-.1, 0, 0], F: [-1, 0, 0], seg: 8, minSeg: 5, rings: [[0, .42], [.9, .18], [1.8, .01]] });
  return mb.done();
}
const MESHES = new Map();
export function lynxMesh(tier = "full") { let m = MESHES.get(tier); if (!m) { m = buildMesh(tier); MESHES.set(tier, m); } return m; }

// ---------------------------------------------------------------- a frame
export function createLynxTrack() {
  return { pose: createPose(LYNX_SKELETON), deathAt: null, deathDir: 1, at: NaN, yaw: NaN, spin: 0,
    frame: { kind: "lumenLynx", tier: "full", mesh: null, skin: null, boneCount: LYNX_SKELETON.count, alpha: 1, hit: 0, emitK: new Float32Array(4), emitA: new Float32Array(4), x: 0, y: 0, z: 0, yaw: 0, scale: 1, shadow: 1, air: 0, phase: "", contact: 0, cloud: false } };
}
const T = { ox: 0, oy: 0, gz: 0, rx: 0, ry: 1 }; // this frame's offset from the creature's tiles to the scene, the ground, and the body's right
const BW = LYNX_SKELETON.bindWorld;
// Lay bone i from A to B: its frame (f along the bone, r the body's right, rolled by `roll`) with its rest frame folded out, scaled to
// the segment's length over its rest length, its origin at A.
function layAlong(P, i, ax, ay, az, bx, by, bz, roll = 0) {
  let fx = bx - ax, fy = by - ay, fz = bz - az; const d = Math.sqrt(fx * fx + fy * fy + fz * fz) || 1e-6; fx /= d; fy /= d; fz /= d;
  let rx = T.rx, ry = T.ry, rz = 0; if (roll) { const c = Math.cos(roll), s = Math.sin(roll); const ux0 = fy * rz - fz * ry, uy0 = fz * rx - fx * rz, uz0 = fx * ry - fy * rx; rx = rx * c + ux0 * s; ry = ry * c + uy0 * s; rz = rz * c + uz0 * s; }
  let ux = fy * rz - fz * ry, uy = fz * rx - fx * rz, uz = fx * ry - fy * rx; const m = Math.sqrt(ux * ux + uy * uy + uz * uz) || 1; ux /= m; uy /= m; uz /= m;
  rx = uy * fz - uz * fy; ry = uz * fx - ux * fz; rz = ux * fy - uy * fx;
  const o = i * 9, R = REST_AX; // world = aimed * rest^T: column c is f * f0[c] + r * r0[c] + u * u0[c]
  setWorldAxes(P, i, fx * R[o] + rx * R[o + 3] + ux * R[o + 6], fy * R[o] + ry * R[o + 3] + uy * R[o + 6], fz * R[o] + rz * R[o + 3] + uz * R[o + 6],
    fx * R[o + 1] + rx * R[o + 4] + ux * R[o + 7], fy * R[o + 1] + ry * R[o + 4] + uy * R[o + 7], fz * R[o + 1] + rz * R[o + 4] + uz * R[o + 7],
    fx * R[o + 2] + rx * R[o + 5] + ux * R[o + 8], fy * R[o + 2] + ry * R[o + 5] + uy * R[o + 8], fz * R[o + 2] + rz * R[o + 5] + uz * R[o + 8]);
  P.scl[i] = d / REST_LEN[i]; P.off[i * 3] = T.ox + ax - BW[i * 3]; P.off[i * 3 + 1] = T.oy + ay - BW[i * 3 + 1]; P.off[i * 3 + 2] = T.gz + az - BW[i * 3 + 2]; resolveBone(P, i);
}
function hide(P, i, x, y) { setWorldAxes(P, i, 1, 0, 0, 0, 1, 0, 0, 0, 1); P.scl[i] = 1e-4; P.off[i * 3] = T.ox + x - BW[i * 3]; P.off[i * 3 + 1] = T.oy + y - BW[i * 3 + 1]; P.off[i * 3 + 2] = T.gz + .5 - BW[i * 3 + 2]; resolveBone(P, i); }
// Joint scratch (world tiles, x y z), filled each frame.
const J = { rump: new Float64Array(3), sh: new Float64Array(3), nk: new Float64Array(3), hb: new Float64Array(3), nose: new Float64Array(3), hinge: new Float64Array(3), chin: new Float64Array(3), fa: new Float64Array(3), fb: new Float64Array(3),
  t1: new Float64Array(3), t2: new Float64Array(3), t3: new Float64Array(3), tip: new Float64Array(3) };
const H = new Float64Array(3), F = new Float64Array(3), K = new Float64Array(3), A2 = new Float64Array(3), POLE = new Float64Array(3);
let CF = 1, SF = 0, BX = 0, BY = 0, BZ = 0;
function at(out, f, side, up) { out[0] = BX + CF * f - SF * side; out[1] = BY + SF * f + CF * side; out[2] = BZ + up; return out; }
const lay = (P, name, A, B) => layAlong(P, BI[name], A[0], A[1], A[2], B[0], B[1], B[2]);
const LEG_LEN = Object.freeze(LEGS.map(([u, l]) => [REST_LEN[BI[u]], REST_LEN[BI[l]]]));
export function sampleLynx(tr, e, env) {
  const now = env.now, reduce = !!env.reduce, dead = !!env.dead || !!e.dead, C = LYNX_CV;
  if (dead && tr.deathAt == null) tr.deathAt = now; if (!dead) tr.deathAt = null; const death = tr.deathAt == null ? 0 : (now - tr.deathAt) / C.deathMs; if (death >= 1) return null;
  const dt = Number.isFinite(tr.at) ? Math.min(.1, Math.max(0, (now - tr.at) / 1000)) : 0; tr.at = now;
  const hideK = clamp01(Number(e.lnxHide) || 0), air = Math.max(0, Number(e.lnxAir) || 0); if (hideK > .9 && air < .5 && !dead) return null; // under the ground: only its ripple (the floor's marks)
  const t = reduce ? 0 : now / 1000, act = e.lnxAct || "prowl", P = tr.pose, gz = Number(env.z) || 0, drill = dead ? 0 : clamp01(Number(e.lnxDrill) || 0);
  let yaw = Number.isFinite(e.lnxFaceA) ? e.lnxFaceA : (e.facingX < 0 ? Math.PI : 0); if (!Number.isFinite(tr.yaw)) tr.yaw = yaw; tr.yaw += Math.atan2(Math.sin(yaw - tr.yaw), Math.cos(yaw - tr.yaw)) * Math.min(1, dt * 14); yaw = tr.yaw;
  CF = Math.cos(yaw); SF = Math.sin(yaw); T.ox = env.x - (Number(e.x) || 0); T.oy = env.y - (Number(e.y) || 0); T.gz = gz; T.rx = -SF; T.ry = CF;
  const crouch = (act === "crouch" || act === "dig" ? C.crouch : act === "quills" ? C.crouch * .4 : 0) + drill * C.drillTuck + (dead ? .6 * clamp01(death * 3) : 0), /* drilling, it tucks down behind its whirl */ gait = reduce ? 0 : (Number(e.lnxGait) || 0) / C.stride, moving = act === "prowl" || act === "dash" || act === "roar";
  BX = Number(e.x) || 0; BY = Number(e.y) || 0; BZ = air * LYNX_VIEW.lift + (moving ? C.bob * Math.abs(Math.sin(gait)) : 0) - crouch;
  resetPose(P);
  // the body's joints: the head carried low and forward; it rears its head for the roar, lowers it to dig, and the brow comes down as it aims
  const headUp = (act === "roar" ? .3 : act === "dig" ? -.4 : act === "breath" || act === "gaze" ? .08 : 0) - drill * .3, rk = act === "rake" || act === "erupt" ? Math.sin(Math.min(1, (Number(e.lnxK) || 0) * 1.2) * Math.PI) : 0;
  const dip = act === "dig" ? .2 : 0, bristle = act === "quills" ? .4 + .6 * clamp01(Number(e.lnxK) || 0) : act === "roar" ? .6 : act === "breath" ? .3 : 0, stab = moving ? -C.bob * Math.abs(Math.sin(gait)) * .7 : 0; // the head steadies against the bob
  at(J.rump, RS.rump[0], 0, RS.rump[2]); at(J.sh, RS.sh[0], 0, RS.sh[2]); at(J.nk, RS.sh[0], 0, RS.sh[2]);
  at(J.hb, RS.hb[0] + rk * .05, 0, RS.hb[2] + headUp + stab); at(J.nose, RS.nose[0] + rk * .12, 0, RS.nose[2] + headUp * 1.2 - dip + stab);
  const jaw = act === "breath" ? .25 + .35 * clamp01(Number(e.lnxMouth) || 0) : act === "roar" ? .5 : rk * .3;
  at(J.hinge, RS.hinge[0] + rk * .05, 0, RS.hinge[2] + headUp + stab); at(J.chin, RS.chin[0] + rk * .12 - jaw * .12, 0, RS.chin[2] + headUp * 1.2 - dip - jaw * .42 + stab);
  at(J.fa, RS.frillA[0] + rk * .05, 0, RS.frillA[2] + headUp + stab); at(J.fb, RS.frillB[0] + rk * .05 - bristle * C.frillFlare * .3, 0, RS.frillB[2] + headUp * .7 + stab + bristle * C.frillFlare);
  const sw = reduce ? 0 : Math.sin(t * 2.2) * (moving ? .25 : .12), sw2 = reduce ? 0 : Math.sin(t * 2.2 - .9) * (moving ? .25 : .12); // the tail's sway, its tip lagging
  at(J.t1, RS.t1[0], sw * .3, RS.t1[2]); at(J.t2, RS.t2[0], sw * .7, RS.t2[2]); at(J.t3, RS.t3[0], sw2, RS.t3[2]); at(J.tip, RS.tip[0], sw2 * 1.15, RS.tip[2]); // an S that rises to the flourish
  const bodyOn = hideK < .5; // drilling, its body stays: tucked low behind the whirl that leads from its head (the drill is never a floating cone)
  if (bodyOn) { lay(P, "body", J.rump, J.sh); lay(P, "neck", J.nk, J.hb); lay(P, "head", J.hb, J.nose); lay(P, "jaw", J.hinge, J.chin); lay(P, "frill", J.fa, J.fb);
    lay(P, "tail1", J.rump, J.t1); lay(P, "tail2", J.t1, J.t2); lay(P, "tail3", J.t2, J.t3); lay(P, "fan", J.t3, J.tip);
    // the legs: hips under the trunk, paws on the gait (a trot: diagonal pairs together), the forelegs reaching for a rake, tucked in the air;
    // a two-bone reach to the hock or wrist, then the paw down to its toes
    for (let k = 0; k < 4; k++) { const [u, l, p, fore, side] = LEGS[k], R = fore ? RS.fore : RS.hind, ph = gait + ((k === 0 || k === 3) ? 0 : Math.PI);
      at(H, R[0][0], R[0][1] * side, R[0][2]);
      const swing = moving ? Math.sin(ph) * C.stride : 0, lift = moving ? Math.max(0, Math.cos(ph)) * C.lift : 0, reach = fore && side > 0 ? rk * .55 : 0, tuck = air > .3 || drill > .3 ? .35 : 0;
      at(F, R[3][0] + swing + reach + (fore ? tuck : -tuck), R[3][1] * side * 1.05, R[3][2] + lift + reach * .6 + tuck - BZ + (air > .3 ? BZ * .6 : 0) + (dead ? .1 : 0));
      // the ankle over the toes: the hock high behind, the wrist low behind; reaching, the paw flattens forward with its claws out
      const ox = (R[2][0] - R[3][0]) * (1 - reach * .6) - reach * .12 - tuck * .1, oz = (R[2][2] - R[3][2]) * (1 - reach * .7) + tuck * .05 + lift * .3;
      A2[0] = F[0] + CF * ox; A2[1] = F[1] + SF * ox; A2[2] = F[2] + oz;
      POLE[0] = fore ? -CF : CF; POLE[1] = fore ? -SF : SF; POLE[2] = 0; solveTwoBone(H, A2, LEG_LEN[k][0], LEG_LEN[k][1], POLE, K);
      layAlong(P, BI[u], H[0], H[1], H[2], K[0], K[1], K[2]); layAlong(P, BI[l], K[0], K[1], K[2], A2[0], A2[1], A2[2]); layAlong(P, BI[p], A2[0], A2[1], A2[2], F[0], F[1], F[2]); } }
  else for (let i = 0; i < NB; i++) if (i !== BI.drill) hide(P, i, BX, BY);
  // the drill: point first along its facing, whirling about its own long axis only
  if (drill > .02 && hideK < .5) { tr.spin = reduce ? 0 : tr.spin + dt * 14; at(H, C.drillAt[0], 0, C.drillAt[1] - drill * .3); at(F, C.drillAt[0] + L.drill * (.4 + .6 * drill), 0, C.drillAt[1] - drill * .3); /* out of its head and frill, point first */ layAlong(P, BI.drill, H[0], H[1], H[2], F[0], F[1], F[2], tr.spin); }
  else hide(P, BI.drill, BX, BY);
  writeSkin(P);
  const Fr = tr.frame, tier = env.tier || "full", pulse = reduce ? 1 : .85 + .15 * Math.sin(t * 9);
  Fr.emitK[0] = dead ? 0 : C.eyeBase + clamp01(Number(e.lnxEyes) || 0) * 1.1; Fr.emitK[1] = dead ? 0 : C.glowBase + clamp01(Number(e.lnxGlow) || 0) * 1.1 * pulse; Fr.emitK[2] = .9 * drill * pulse; Fr.emitK[3] = 0; Fr.emitA.fill(1);
  Fr.kind = "lumenLynx"; Fr.tier = tier; Fr.mesh = lynxMesh(tier); Fr.skin = P.skin; Fr.hit = clamp01(Number(e.hitFlash) || 0) * .7;
  Fr.alpha = Math.max(.001, (1 - hideK) * (e.fleeFade != null ? clamp01(e.fleeFade) : 1) * (dead ? 1 - clamp01((death - .7) / .3) : 1));
  Fr.x = env.x; Fr.y = env.y; Fr.z = gz; Fr.yaw = yaw; Fr.scale = 1; Fr.shadow = 1 - Math.min(.7, air / 6); Fr.air = air; Fr.phase = act; Fr.contact = 0; Fr.cloud = false;
  return Fr;
}

// ---------------------------------------------------------------- cards
// Its afterimages (a violet silhouette of glows), its quills on their curving trails, its beams, Starfall's falling meteors and the drill's
// streak. `card(X, Y, z0, z1, hw, kind, alpha, colour, light)`: kind 11 a glow. No allocation.
export const LYNX_CARDS = Object.freeze({ img: 0xa77cf0, imgLit: 0xd8c2ff, quill: 0xefe2ff, quillTrail: 0xa070ff, beam: 0xc8a6ff, hot: 0xffffff, meteor: 0xb48cff, streak: 0xf4f2ff });
const QP = { x: 0, y: 0, z: 0 };
export function drawLynxCloseFx(enemies, card, reduce = false, now = 0) {
  const Cd = LYNX_CARDS, t = reduce ? 0 : now / 1000;
  for (const e of enemies || []) {
    if (e.kind !== "lumenLynx" || e.dead) continue; const Fx = e.lnxFx; if (!Fx) continue;
    for (const I of Fx.images) { if (!I.on || !(I.alpha > .02)) continue; const c = Math.cos(I.face), s = Math.sin(I.face), al = .5 * I.alpha * (reduce ? 1 : .85 + .15 * Math.sin(t * 14));
      for (let k = 0; k < 4; k++) { const f = -.9 + k * .7; card(I.x + .5 + c * f, I.y + .62 + s * f, .35, 1.15 + (k === 3 ? .3 : 0), .45, 11, al, k % 2 ? Cd.img : Cd.imgLit, 0); }
      card(I.x + .5 + c * 1.5, I.y + .62 + s * 1.5, 1.1, 1.6, .28, 11, al, Cd.imgLit, 0); }
    const R = e.lnxRun?.d, tx = Number(R?.cx) || e.x, ty = Number(R?.cy) || e.y;
    for (const u of Fx.quills) { if (!u.on || u.done) continue; for (let i = 0; i < 4; i++) { const tt = Math.max(0, u.t - i * .07); quillAt(u, tx, ty, tt, QP); card(QP.x + .5, QP.y + .62, QP.z * LYNX_VIEW.lift + .3 - .08, QP.z * LYNX_VIEW.lift + .3 + .08, i ? .09 : .14, 11, i ? .6 - i * .12 : 1, i ? Cd.quillTrail : Cd.quill, 0); } }
    if (e.lnxBeam) { const on = clamp01(Number(e.lnxBeamOn) || 0), two = e.lnxBeam === 1, n = two ? 2 : 1, len = two ? LYNX.gaze.length : LYNX.breath.length, w = two ? LYNX.gaze.half : LYNX.breath.half, x0 = Number(e.lnxBeamX) + .5, y0 = Number(e.lnxBeamY) + .62;
      for (let b = 0; b < n; b++) { const a = b ? e.lnxBeamB : e.lnxBeamA, c = Math.cos(a), s = Math.sin(a);
        for (let i = 0; i < 10; i++) { const d = (i + .5) / 10 * len, z = LYNX_CV.mouthZ * (1 - d / len); if (on < .5) { if (i % 2 === 0) card(x0 + c * d, y0 + s * d, z - .03, z + .03, .04, 11, .6, Cd.beam, 0); continue; }
          card(x0 + c * d, y0 + s * d, z - w * .6, z + w * .6, w * .8, 11, .7, Cd.beam, 0); card(x0 + c * d, y0 + s * d, z - w * .25, z + w * .25, w * .3, 11, 1, Cd.hot, 0); } } }
    for (const m of Fx.meteors) { if (!m.on || m.fell) continue; const left = (m.total || 1) - m.t; if (left > .5) continue; const h = left / .5 * 7; card(m.x + .5 + h * .2, m.y + .62, h, h + .7, .22, 11, .95, Cd.meteor, 0); card(m.x + .5 + h * .2, m.y + .62, h + .1, h + .4, .12, 11, 1, Cd.hot, 0); }
    if ((Number(e.lnxDrill) || 0) > .5 || e.lnxAct === "dash" || e.lnxAct === "pounce") for (let i = 0; i < Fx.streak.length; i++) { const q = Fx.streak[i]; if (!q.on) continue; const a = clamp01(1 - q.t / .4) * LYNX_VIEW.streakAlpha; card(q.x + .5, q.y + .62, .3, .9, .3 * a + .05, 11, a, Cd.streak, 0); }
    if (e.lnxAct === "rise" || e.lnxAct === "sky" || e.lnxAct === "land") { const z = (Number(e.lnxAir) || 0) * LYNX_VIEW.lift; if (z > .5) { card(e.x + .5, e.y + .62, z, z + 1.6, .5, 11, .9, Cd.meteor, 0); card(e.x + .5, e.y + .62, z + .2, z + 1.2, .25, 11, 1, Cd.hot, 0); } }
  }
}
