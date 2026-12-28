// The relic armour's Close View kits (relic-armor-looks.ts): what each look adds off the body, drawn in place of the standard kit by
// close-view-hero.js?v=r1494-d9547952c8fa's overlay loop (HERO_BODY_KITS), at no more triangles than the standard kit (RELIC_KIT_MAX_TRIANGLES: the
// kit buffer and close-view-models.js?v=r1494-d9547952c8fa's kit reservation are unchanged). Bind space as the standard kit is authored (the male fit;
// her body re-fits every part once, close-view-hero.ts sculptOverlays). One bone a piece, or two a vertex for cloth that swings
// with the legs or the arms (`blend`: [x, y, z, boneA, boneB, weightB], the Wraith coat's rule), so nothing needs a clock or
// state: the pose's own, and every frame resumes exactly. Colours are per part (kit colour x glow; close-view-models.ts
// KIT_SETS), and a part may carry a shade per vertex (darker toward a hem).
// Reused, to save building them again: the standard kit's pack (its own pieces, so the Bender's Gourd still lifts it off), the
// Wraith armour's hood (the Spider Silk Cloak's) and its coat and back drape (the Spellshaper's robe: close-view-hero.ts fits
// it to each body as it does the Wraith's), recoloured here.
import { CLOSE_VIEW_WAYFARER_KIT, CLOSE_VIEW_WRAITH_KIT, CLOSE_VIEW_WRAITH_ARMOR } from './close-view-player-forms.js?v=r1494-d9547952c8fa';
import { RELIC_ARMOR_LOOKS } from './relic-armor-looks.js?v=r1494-d9547952c8fa';
import { BOSS_KITS, BOSS_HOODED_KITS } from './boss-skin-kits.js?v=r1494-d9547952c8fa'; // the boss armour skins' kits (2026-12-27), drawn by the same loop: merged into RELIC_KITS below

export const RELIC_KIT_MAX_TRIANGLES = 132; // the standard kit's (close-view-player-forms.ts CLOSE_VIEW_WAYFARER_KIT_TRIANGLES; a test keeps them equal)
// The rig's nodes: 3 Head, 24 Torso, 27 Abdomen, 28 Hips, 12/22 UpperArm L/R, 13/23 Shoulder L/R, 30/32 UpperLeg L/R, 29/31 LowerLeg L/R
const N = Object.freeze({ head: 3, torso: 24, abdomen: 27, hips: 28, upperArm: Object.freeze([12, 22]), shoulder: Object.freeze([13, 23]), thigh: Object.freeze([30, 32]), shin: Object.freeze([29, 31]) });
const side = (s) => (s > 0 ? 0 : 1); // +x is her left: the .L bones
const F = Object.freeze, A = (...v) => Object.freeze(v);
// Every kit's numbers and colours (0xRRGGBB) live here; the builders below only lay them out.
export const RELIC_KIT = F({
  spiderSilkCloak: F({
    colors: F({ hood: 0xdedde3, brim: 0xc9c8d2, cape: A(0xe9e8ee, 0xd9dde9, 0xeae0e8), clasp: 0x9aa3c0 }), claspGlow: 1.3,
    // the cape: columns (degrees round from the front), rows [y, halfWidth, depth, cz, boneA, boneB, weightB] ('own': the thigh on
    // the column's side; the back centre's hem hangs half on each thigh), a softly uneven hem (`tatter`)
    cape: F({ columns: A(116, 138, 159, 180, 201, 222, 244),
      rows: A(A(2.0, .24, .25, -.05, 'torso', 'torso', 0), A(1.72, .33, .31, -.035, 'torso', 'torso', 0), A(1.3, .33, .37, -.06, 'torso', 'hips', .5), A(.95, .34, .35, -.06, 'hips', 'hips', 0), A(.58, .35, .34, -.04, 'hips', 'own', .5)),
      shade: A(1.06, 1, .92, .84, .72), tatter: .03 }),
    clasp: A(0, 1.985, .19, .028) }),
  adamantPlate: F({
    colors: F({ plate: 0x444b56, rim: 0x9db4cf, cop: 0x5a6370, pauldron: 0x4c5460, inlay: 0x7fb4ff }), rimGlow: 1.2, inlayGlow: 1.9,
    breast: F({ rows: A(A(1.97, 0, -.02, .2, .205, .8), A(1.77, 0, -.02, .228, .21, 1), A(1.5, 0, -.02, .208, .2, .88)), angles: A(-62, -21, 21, 62), stand: .034, thick: .03, bump: A(0, .012, .012, 0) }),
    pauldron: F({ rows: A(A(1.97, .3, -.01, .085, .11), A(1.86, .37, -.01, .115, .135), A(1.68, .39, -.01, .125, .145)), angles: A(-55, 35, 125), stand: .035, thick: .026 }),
    tasset: F({ rows: A(A(1.17, .165, -.03, .11, .145), A(.86, .17, -.03, .102, .135)), angles: A(-25, 40, 105), stand: .028, thick: .024 }),
    greave: F({ rows: A(A(.58, .19, -.01, .118, .128), A(.29, .185, -.01, .104, .114)), angles: A(-70, 8, 86), bump: A(.006, .04, .012), stand: .036, thick: .024 }), // stops above the boot's top, as the standard greave does; bowed out in front over the boot's laces (rigid: they would poke through)
    cop: F({ y: .61, z: .135, r: .062, out: .042 }) }),
  berserkerEmblem: F({
    colors: F({ chain: 0xc9952f, chainDark: 0x8a6016, gold: 0xe6b64a, goldDark: 0x7d5414, beast: 0x5e3c10, gem: 0xc0141f, fur: 0x7c6856, furDark: 0x4a3b2e }), glow: 1.25, gemGlow: 1.6,
    // the chain: a path from the back of the neck down the +x side to the medallion (mirrored), links of half width `link`
    chain: F({ male: A(A(0, 2.03, -.11), A(.1, 2.03, -.08), A(.155, 1.985, .04), A(.14, 1.9, .155), A(.095, 1.8, .205), A(.04, 1.73, .222)),
      female: A(A(0, 2.03, -.11), A(.1, 2.03, -.08), A(.15, 1.98, .045), A(.115, 1.92, .16), A(.045, 1.875, .2)), link: .013 }),
    // the medallion: its centre per body, radius, depth, sides
    medal: F({ male: A(0, 1.655, .236), female: A(0, 1.81, .218), r: F({ male: .085, female: .07 }), depth: .016, sides: 8 }),
    // the fur pauldron on the left shoulder (Shoulder.L): rows [y, cx, cz, rx, rz]
    // the fur collar over the shoulders and round the back of the neck (open at the front, where the chain hangs): rings [y, rx, rz] down from the neck, columns (degrees from the front), its ragged lower edge `tufts` deep
    fur: F({ cz: -.04, rings: A(A(2.03, .15, .16), A(1.96, .3, .25), A(1.86, .36, .3)), columns: A(55, 85, 115, 148, 180, 212, 245, 275, 305), tufts: .045 }) }),
  apothecaryCoat: F({
    colors: F({ coat: 0xe9e8e2, collar: 0xe2e1db }),
    tails: F({ columns: A(62, 92, 122, 151, 180, 209, 238, 268, 298),
      rows: A(A(1.1, .305, .245, -.035, 'hips', 'hips', 0), A(.92, .33, .29, -.035, 'hips', 'own', .3), A(.72, .345, .3, -.03, 'hips', 'own', .6)), shade: A(1, .95, .88) }),
    collar: F({ y: 1.96, h: .085, rx: .145, rz: .16, cz: -.01, sides: 8, open: 1, flare: 1.12 }) }),
  pressureSuit: F({
    colors: F({ seal: 0x1c2026, module: 0x15181d, core: 0x58b8ff }), coreGlow: 2.2,
    seal: F({ y: 1.955, h: .07, rx: .14, rz: .155, cz: -.01, sides: 8, flare: 1.1 }),
    module: A(0, 1.7, -.255, .1, .15, .035), core: A(0, 1.72, -.293, .04) }),
  tacticalBodyArmor: F({
    colors: F({ plate: 0x414c2f, back: 0x3a4329, cummer: 0x37402a, strap: 0x23261c, pouch: 0x6e6147, pad: 0x262825, thigh: 0x6a5d44 }),
    front: A(0, 1.6, .215, .185, .215, .04), back: A(0, 1.62, -.285, .19, .225, .04),
    cummer: F({ x: .215, y0: 1.36, y1: 1.6, front: .17, back: -.25, out: .03 }),
    pouches: A(A(-.115, 1.47, .278), A(0, 1.47, .278), A(.115, 1.47, .278)), pouch: A(.05, .065, .025),
    pads: F({ y: .61, z: .16, size: A(.075, .07, .028) }), thigh: A(-.3, .95, -.01, .032, .085, .06), radio: A(.13, 1.79, .262, .03, .05, .022) }),
  spellshaperVestments: F({
    colors: F({ robe: 0x1b1740, edge: 0x2c2462, stole: 0x3a2470, drape: 0x211b48, collar: 0x3b2459, mantle: 0x2a2258, mantleRim: 0x7d64c8 }), edgeGlow: 1.1, rimGlow: 1.7,
    collar: F({ y: 1.97, h: .15, rx: .15, rz: .165, cz: -.02, sides: 8, open: 1, flare: 1.35 }),
    mantle: F({ rows: A(A(1.96, .3, -.01, .09, .12), A(1.8, .38, -.01, .12, .145)), angles: A(-50, 40, 130), stand: .03, thick: .02 }) }),
  marathonGambeson: F({
    colors: F({ collar: 0xcbb994, peplum: A(0xc2b08a, 0xb9a782), band: 0x9a3218, flask: 0x6b7a84, pack: 0x7e6c52, strap: 0x5a4a37 }),
    collar: F({ y: 1.955, h: .06, rx: .15, rz: .165, cz: -.012, sides: 8, flare: 1.08 }),
    peplum: F({ y0: 1.13, y1: .97, rx0: .3, rz0: .21, rx1: .345, rz1: .255, cz: -.04, sides: 12 }),
    band: F({ y: 2.285, h: .042, rx: .172, rz: .205, cz: -.065, sides: 8, tail: A(-.215, .12, .035) }),
    flask: A(.29, 1.0, .06, .035, .06, .035), pack: A(0, 1.72, -.27, .1, .12, .045) }),
  trickShotMantle: F({
    colors: F({ mantle: A(0x5a3e28, 0x52381f), collar: 0x4a3322, scarf: 0x9a2a22, holster: 0x3a2618, grip: 0x2a2a2e }),
    // the mantle: columns (degrees from the front; open at the front), rows [y, halfWidth, depth, cz], the hem's side columns
    // leaning up to `arm` toward the upper arm on their side
    mantle: F({ columns: A(42, 74, 106, 138, 180, 222, 254, 286, 318), rows: A(A(2.0, .17, .18, -.03), A(1.93, .41, .3, -.035), A(1.68, .455, .345, -.04)), backDrop: .13, arm: .45, shade: A(1.05, 1, .86) }),
    collar: F({ y: 1.99, h: .09, rx: .155, rz: .17, cz: -.025, columns: A(70, 115, 160, 200, 245, 290) }),
    scarf: A(0, 1.96, .17, .07, .14), holster: A(-.315, .98, 0, .03, .085, .05) }),
  timemastersGarb: F({
    colors: F({ tails: A(0x251c20, 0x2b2125), edge: 0xd2a04a, collar: 0x2a2024, brass: 0xa8792c, brassDark: 0x7d5a22 }), edgeGlow: 1.2,
    tails: F({ columns: A(58, 86, 114, 142, 166, 194, 218, 246, 274, 302), rows: A(A(1.16, .305, .245, -.035, 'hips', 'hips', 0), A(.9, .335, .3, -.035, 'hips', 'own', .35), A(.62, .35, .31, -.03, 'hips', 'own', .65)), shade: A(1, .92, .84) }),
    collar: F({ y: 1.95, h: .14, rx: .15, rz: .165, cz: -.02, sides: 8, open: 1, flare: 1.28 }),
    epaulette: F({ rows: A(A(1.975, .3, -.01, .075, .1), A(1.925, .37, -.01, .1, .12), A(1.875, .4, -.01, .11, .13)), angles: A(-35, 30, 95, 160), stand: .024, thick: .016 }),
    chain: A(A(.02, 1.42, .2), A(.1, 1.36, .205), A(.17, 1.4, .19)) }),
  soldiersUniform: F({
    colors: F({ collar: 0x1e2740, collarRim: 0xc9ccd4, ivory: 0xe6dfcf, ivoryRim: 0xc4bcac, greaveRim: 0x2a3550, skirt: A(0x1c2438, 0x202a40), light: 0x6ff0d0 }), lightGlow: 2.0,
    collar: F({ y: 1.95, h: .12, rx: .148, rz: .162, cz: -.015, sides: 8, open: 1, flare: 1.05 }),
    // the pauldrons: three stacked lames a side, each a short shell on the upper arm, the lower ones a little wider and lower
    lames: A(A(1.985, .3, .075, .105), A(1.935, .345, .1, .125), A(1.88, .385, .115, .14)), lameAngles: A(-50, 55, 160), lameDrop: .06, lameStand: .03, lameThick: .016,
    greave: F({ rows: A(A(.57, .19, -.01, .116, .126), A(.3, .185, -.01, .104, .114)), angles: A(-55, 20, 95), bump: A(.006, .04, .012), stand: .036, thick: .02 }), // above the boot's top; bowed out over the laces
    rank: A(-.13, 1.855, .222, .02), // above the rank-bars, clear of her braid
    // the coat's short skirt, split at the back and open at the front: below the hem's piping to mid-thigh
    skirt: F({ columns: A(60, 95, 130, 165, 195, 230, 265, 300), rows: A(A(1.04, .3, .235, -.035, 'hips', 'hips', 0), A(.8, .335, .275, -.035, 'hips', 'own', .5)), shade: A(1, .86) }) }),
});

// ---------------------------------------------------------------- builders
const quad = (v, a, b, c, d) => v.push(a, b, c, a, c, d);
// outward winding about `core` (every face away from its piece's centre, as close-view-player-forms.ts orients the standard kit);
// `sh` (a shade per vertex) follows its vertices
function orient(v, core, sh = null) {
  for (let i = 0; i < v.length; i += 3) { const a = v[i], b = v[i + 1], d = v[i + 2], ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], wx = d[0] - a[0], wy = d[1] - a[1], wz = d[2] - a[2];
    const nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx, mx = (a[0] + b[0] + d[0]) / 3 - core[0], my = (a[1] + b[1] + d[1]) / 3 - core[1], mz = (a[2] + b[2] + d[2]) / 3 - core[2];
    if (nx * mx + ny * my + nz * mz < 0) { v[i + 1] = d; v[i + 2] = b; if (sh) { const t = sh[i + 1]; sh[i + 1] = sh[i + 2]; sh[i + 2] = t; } } }
  return v;
}
// a part: { node, color, glow, vertices, blend?, shade? }
const part = (node, color, core, vertices, o = {}) => ({ node, color, glow: o.glow || 1, vertices: orient(vertices, core, o.shade || null), ...(o.blend ? { blend: true } : {}), ...(o.shade ? { shade: o.shade } : {}) });
// a curved shell (close-view-player-forms.ts kitShell's shape): rows [y, cx, cz, rx, rz, spread?], columns at angles from the front
// toward `s`'s side; the outer face, and the rim (the bottom and both sides; the top tucks under), as two parts
function shell(node, s, rows, angles, stand, thick, bump, color, rimColor, o = {}) {
  const outer = [], inner = [];
  for (const [y, cx, cz, rx, rz, spread = 1] of rows) { const a = [], b = []; angles.forEach((deg, k) => { const t = deg * spread * Math.PI / 180, x = Math.sin(t) * s, z = Math.cos(t), up = bump ? bump[k] : 0; a.push([cx + x * (rx + stand + up), y, cz + z * (rz + stand + up)]); b.push([cx + x * (rx + stand - thick), y, cz + z * (rz + stand - thick)]); }); outer.push(a); inner.push(b); }
  const mid = rows[rows.length >> 1], am = (angles[0] + angles.at(-1)) / 2 * Math.PI / 180, core = [mid[1] + Math.sin(am) * s * mid[3] * .2, (rows[0][0] + rows.at(-1)[0]) / 2, mid[2] + Math.cos(am) * mid[4] * .2];
  const face = [], rim = [], L = outer.length - 1, E = angles.length - 1;
  for (let r = 0; r < L; r++) for (let i = 0; i < E; i++) quad(face, outer[r][i], outer[r][i + 1], outer[r + 1][i + 1], outer[r + 1][i]);
  for (let i = 0; i < E; i++) quad(rim, outer[L][i], outer[L][i + 1], inner[L][i + 1], inner[L][i]);
  for (let r = 0; r < L; r++) { quad(rim, outer[r][0], outer[r + 1][0], inner[r + 1][0], inner[r][0]); quad(rim, outer[r][E], outer[r + 1][E], inner[r + 1][E], inner[r][E]); }
  return [part(node, color, core, face, { glow: o.glow }), part(node, rimColor, core, rim, { glow: o.rimGlow })];
}
// a box without its hidden faces (skip: 'front' | 'back' | 'top' | 'bottom')
function box(node, color, [cx, cy, cz, hx, hy, hz], skip = [], o = {}) {
  const p = (x, y, z) => [cx + x * hx, cy + y * hy, cz + z * hz], v = [];
  if (!skip.includes('top')) quad(v, p(-1, 1, -1), p(1, 1, -1), p(1, 1, 1), p(-1, 1, 1)); if (!skip.includes('bottom')) quad(v, p(-1, -1, -1), p(1, -1, -1), p(1, -1, 1), p(-1, -1, 1));
  quad(v, p(1, -1, -1), p(1, 1, -1), p(1, 1, 1), p(1, -1, 1)); quad(v, p(-1, -1, -1), p(-1, 1, -1), p(-1, 1, 1), p(-1, -1, 1));
  if (!skip.includes('back')) quad(v, p(-1, -1, -1), p(1, -1, -1), p(1, 1, -1), p(-1, 1, -1)); if (!skip.includes('front')) quad(v, p(-1, -1, 1), p(1, -1, 1), p(1, 1, 1), p(-1, 1, 1));
  return part(node, color, [cx, cy, cz], v, o);
}
// a band round the neck or the head: two rings (y and y + h, the upper one flared) of `sides`; `open` columns either side of the front left out
function band(node, color, { y, h, rx, rz, cz, sides, open = 0, flare = 1 }, o = {}) {
  const ring = (yy, k) => Array.from({ length: sides }, (_, i) => { const a = i * Math.PI * 2 / sides; return [Math.sin(a) * rx * k, yy, cz + Math.cos(a) * rz * k]; });
  const lo = ring(y, 1), hi = ring(y + h, flare), v = [];
  for (let i = 0; i < sides; i++) { if (open && (i < open || i >= sides - open)) continue; const j = (i + 1) % sides; quad(v, lo[i], lo[j], hi[j], hi[i]); }
  return part(node, color, [0, y + h / 2, cz], v, o);
}
const boneBy = (a, s) => a === 'hips' ? N.hips : a === 'own' ? N.thigh[side(s || 1)] : N.torso;
// cloth hanging in rows over columns (degrees from the front), two bones a vertex; one strip a column pair (colours alternate
// through `color` when it is a list), a shade per row; the back centre's lower rows hang half on each thigh, so a stride never
// shears them
function drape(columns, rows, color, core, o = {}) {
  const grid = rows.map(([y, hw, d, cz, a, b, w]) => columns.map((deg) => { const t = deg * Math.PI / 180, s = Math.abs(Math.sin(t)) < 1e-6 ? 0 : Math.sign(Math.sin(t));
    if (s === 0 && b === 'own') return [0, y, cz + Math.cos(t) * d, N.thigh[0], N.thigh[1], .5];
    return [Math.sin(t) * hw, y, cz + Math.cos(t) * d, boneBy(a, s), boneBy(b, s), w]; }));
  const out = [];
  for (let k = 0; k + 1 < columns.length; k++) { const v = [], sh = [];
    for (let r = 0; r + 1 < rows.length; r++) { quad(v, grid[r][k], grid[r][k + 1], grid[r + 1][k + 1], grid[r + 1][k]); const a = o.shade?.[r] ?? 1, b = o.shade?.[r + 1] ?? 1; sh.push(a, a, b, a, b, b); }
    out.push(part(N.hips, Array.isArray(color) ? color[k % color.length] : color, core, v, { blend: true, shade: sh, glow: o.glow })); }
  return out;
}
const mirror = (p, s) => [p[0] * s, p[1], p[2]];
// a chain of links along a path: alternate links flat (facing out) and edge-on, so it reads as links, not a rope; two parts
function chain(node, path, link, colors, glow) {
  const flat = [], edge = [];
  for (let i = 0; i + 1 < path.length; i++) { const a = path[i], b = path[i + 1], d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], len = Math.hypot(d[0], d[1], d[2]), u = d.map((x) => x / len);
    for (const [f, list] of [[.25, flat], [.75, edge]]) { const c = [a[0] + d[0] * f, a[1] + d[1] * f, a[2] + d[2] * f], half = len * .26, w = list === flat ? link : link * .55;
      const ac = list === flat ? (() => { const x = -u[2], z = u[0], l = Math.hypot(x, z) || 1; return [x / l * w, 0, z / l * w]; })() : [0, w, 0];
      const P = (sa, sb) => [c[0] + u[0] * half * sa + ac[0] * sb, c[1] + u[1] * half * sa + ac[1] * sb, c[2] + u[2] * half * sa + ac[2] * sb];
      quad(list, P(-1, -1), P(1, -1), P(1, 1), P(-1, 1)); } }
  const core = [0, 1.8, -.06]; return [part(node, colors[0], core, flat, { glow }), part(node, colors[1], core, edge, { glow })];
}

const kits = {};
// 1 the Spider Silk Cloak: the Wraith hood (its own parts, so its fitted copies are its own), a cape from the shoulders to below the knee, a clasp
{ const K = RELIC_KIT.spiderSilkCloak, C = K.colors, list = [];
  for (const p of CLOSE_VIEW_WRAITH_KIT) if (p.node === N.head) list.push({ ref: p, color: p.color === CLOSE_VIEW_WRAITH_ARMOR.colors.hood ? C.hood : C.brim });
  const cape = drape(K.cape.columns, K.cape.rows, C.cape, [0, 1.3, .1], { shade: K.cape.shade });
  const last = K.cape.rows.at(-1)[0]; for (const p of cape) for (const v of p.vertices) if (v[1] === last) v[1] += (Math.round(Math.abs(v[0]) * 40) & 1 ? -1 : 1) * K.cape.tatter * .5; // a softly uneven hem (each grid point once: the shared point arrays)
  const [cx, cy, cz, r] = K.clasp, P = [[cx, cy + r, cz], [cx + r, cy, cz], [cx, cy - r, cz], [cx - r, cy, cz]], tip = [cx, cy, cz + r * .7], clasp = [];
  for (let i = 0; i < 4; i++) clasp.push(P[i], P[(i + 1) % 4], tip);
  list.push(...cape, part(N.torso, C.clasp, [cx, cy, cz - .1], clasp, { glow: K.claspGlow }));
  kits.relicSpiderSilkCloak = list; }
// 2 Adamant Plate: a deep breastplate to the faulds, heavy pauldrons, tassets, greaves and knee cops (the rims the adamant's pale edge)
{ const K = RELIC_KIT.adamantPlate, C = K.colors, list = [], o = { rimGlow: K.rimGlow }, at = (rows, s) => rows.map(([y, cx, cz, rx, rz]) => [y, cx * s, cz, rx, rz]);
  list.push(...shell(N.torso, 1, K.breast.rows, K.breast.angles, K.breast.stand, K.breast.thick, K.breast.bump, C.plate, C.rim, o));
  for (const s of [1, -1]) list.push(...shell(N.upperArm[side(s)], s, at(K.pauldron.rows, s), K.pauldron.angles, K.pauldron.stand, K.pauldron.thick, null, C.pauldron, C.rim, o));
  for (const s of [1, -1]) { list.push(...shell(N.thigh[side(s)], s, at(K.tasset.rows, s), K.tasset.angles, K.tasset.stand, K.tasset.thick, null, C.plate, C.rim, o));
    list.push(...shell(N.shin[side(s)], s, at(K.greave.rows, s), K.greave.angles, K.greave.stand, K.greave.thick, K.greave.bump, C.plate, C.rim, o)); }
  for (const s of [1, -1]) { const Q = K.cop, kx = s * .19, cop = [[kx - Q.r, Q.y, Q.z - .02], [kx, Q.y + Q.r, Q.z - .025], [kx + Q.r, Q.y, Q.z - .02], [kx, Q.y - Q.r * .9, Q.z - .015]], tip = [kx, Q.y + .005, Q.z + Q.out], v = [];
    for (let i = 0; i < 4; i++) v.push(cop[i], cop[(i + 1) % 4], tip); list.push(part(N.shin[side(s)], C.cop, [kx, Q.y, Q.z - .08], v)); }
  // the inlay: a pale line of adamant down the breastplate's ridge and a chevron across its top, standing just proud of it
  // on the plate's own faceted face (its rows' polylines, lerped between rows), so it lies on it wherever her re-fit moves the rows
  { const Bp = K.breast, row = (r, x) => { const [y, cx, cz, rx, rz, spread = 1] = Bp.rows[r], pts = Bp.angles.map((d, k) => { const t = d * spread * Math.PI / 180, u = Bp.bump[k]; return [cx + Math.sin(t) * (rx + Bp.stand + u), cz + Math.cos(t) * (rz + Bp.stand + u)]; });
      for (let k = 0; k + 1 < pts.length; k++) if (x >= pts[k][0] && x <= pts[k + 1][0]) { const f = (x - pts[k][0]) / (pts[k + 1][0] - pts[k][0]); return pts[k][1] + (pts[k + 1][1] - pts[k][1]) * f; } return pts[0][1]; };
    const P = (x, y) => { let r = 0; while (r + 2 < Bp.rows.length && y < Bp.rows[r + 1][0]) r++; const f = (Bp.rows[r][0] - y) / (Bp.rows[r][0] - Bp.rows[r + 1][0]); return [x, y, row(r, x) + (row(r + 1, x) - row(r, x)) * f + .014]; }, w = .006, v = [];
    for (const [y0, y1] of [[1.95, Bp.rows[1][0]], [Bp.rows[1][0], 1.53]]) quad(v, P(-w, y0), P(w, y0), P(w, y1), P(-w, y1)); // the ridge, broken at the plate's middle row so it follows the bend
    for (const s of [1, -1]) quad(v, P(s * .15, 1.93), P(s * .15, 1.905), P(0, 1.8), P(0, 1.825));
    list.push(part(N.torso, C.inlay, [0, 1.75, -.1], v, { glow: K.inlayGlow })); }
  kits.relicAdamantPlate = list; }
// 3 the Berserker's Emblem: the heavy chain round the neck, the medallion and its winged beast (our own: a griffin-like beast with
// its wings swept up, a beaked head, a red gem at its heart), a fur pauldron on the left shoulder. His medallion hangs on his bare
// chest; hers sits higher, at the top of her chain-link top (the shader's).
function berserker(sex) {
  const K = RELIC_KIT.berserkerEmblem, C = K.colors, list = [], M = K.medal[sex], r = K.medal.r[sex];
  for (const s of [1, -1]) list.push(...chain(N.torso, [...K.chain[sex].map((p) => mirror(p, s)), [M[0], M[1] + r, M[2]]], K.chain.link, [C.chain, C.chainDark], K.glow));
  const n = K.medal.sides, dz = K.medal.depth, [mx, my, mz] = M, rim = (z) => Array.from({ length: n }, (_, i) => { const a = (i + .5) * Math.PI * 2 / n; return [mx + Math.sin(a) * r, my + Math.cos(a) * r, z]; });
  const f = rim(mz + dz), b = rim(mz - dz * .2), face = [], edge = [], ctr = [mx, my, mz + dz * 1.35], core = [mx, my, mz - .05];
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; face.push(f[i], f[j], ctr); quad(edge, f[i], f[j], b[j], b[i]); }
  list.push(part(N.torso, C.gold, core, face, { glow: K.glow }), part(N.torso, C.goldDark, core, edge, { glow: K.glow }));
  const z = mz + dz * 1.35 + .006, P = (x, y, zz = z) => [mx + x * r, my + y * r, zz], beast = [];
  beast.push(P(0, .55), P(.16, .05), P(0, -.6), P(0, .55), P(0, -.6), P(-.16, .05)); // the body, head to tail
  for (const s of [1, -1]) beast.push(P(.08 * s, .18), P(.85 * s, .62), P(.5 * s, -.05), P(.5 * s, -.05), P(.85 * s, .62), P(.92 * s, .05, z - .002)); // the wings, swept up and out, forked at the tips
  beast.push(P(-.1, .5), P(.1, .5), P(0, .82)); // the beaked head
  list.push(part(N.torso, C.beast, core, beast, { glow: K.glow * 1.08 }));
  const g = .16; list.push(part(N.torso, C.gem, core, [P(0, g, z + .004), P(g, 0, z + .006), P(0, -g, z + .004), P(0, g, z + .004), P(0, -g, z + .004), P(-g, 0, z + .006)], { glow: K.gemGlow }));
  { const U = K.fur, at = (r, deg, dy = 0) => { const t = deg * Math.PI / 180, [y, rx, rz] = U.rings[r]; return [Math.sin(t) * rx, y + dy, U.cz + Math.cos(t) * rz]; }, a = [], b = [];
    for (let k = 0; k + 1 < U.columns.length; k++) { const c0 = U.columns[k], c1 = U.columns[k + 1], m = (c0 + c1) / 2; quad(k & 1 ? a : b, at(0, c0), at(0, c1), at(1, c1), at(1, c0));
      (k & 1 ? b : a).push(at(1, c0), at(1, c1), at(2, m, -U.tufts * (k & 1 ? .6 : 1))); } // the pelt's lie; each strip ending in one ragged tuft
    list.push(part(N.torso, C.fur, [0, 1.9, -.02], a), part(N.torso, C.furDark, [0, 1.9, -.02], b)); }
  return list;
}
kits.relicBerserkerEmblem = berserker('male'); kits.relicBerserkerEmblemF = berserker('female');
// 4 the Apothecary's Coat: its tails behind and at the sides, a stand collar, the Wayfarer's own pack
{ const K = RELIC_KIT.apothecaryCoat, C = K.colors;
  kits.relicApothecaryCoat = [...CLOSE_VIEW_WAYFARER_KIT.slice(6, 12).map((p) => ({ ref: p })), ...drape(K.tails.columns, K.tails.rows, C.coat, [0, .95, .05], { shade: K.tails.shade }), band(N.torso, C.collar, K.collar)]; }
// 5 the Pressure Suit: a neck seal, a slim dorsal module and its glowing core
{ const K = RELIC_KIT.pressureSuit, C = K.colors, [x, y, z, r] = K.core, ring = Array.from({ length: 6 }, (_, i) => { const a = i * Math.PI / 3; return [x + Math.sin(a) * r, y + Math.cos(a) * r, z]; }), v = [];
  for (let i = 0; i < 6; i++) v.push(ring[i], ring[(i + 1) % 6], [x, y, z - .006]);
  kits.relicPressureSuit = [band(N.torso, C.seal, K.seal), box(N.torso, C.module, K.module, ['front']), part(N.torso, C.core, [x, y, z + .1], v, { glow: K.coreGlow })]; }
// 6 Tactical Body Armor: the plate carrier (front and back plates, the cummerbund, the shoulder straps), three magazine pouches,
// knee pads and a drop-leg pouch on the right thigh
{ const K = RELIC_KIT.tacticalBodyArmor, C = K.colors, list = [box(N.torso, C.plate, K.front, ['back']), box(N.torso, C.back, K.back, ['front'])], Q = K.cummer, mz = (Q.front + Q.back) / 2;
  for (const s of [1, -1]) { const v = [], x0 = s * Q.x, x1 = s * (Q.x + Q.out); quad(v, [x0 * .9, Q.y0, Q.front], [x1, Q.y0, mz], [x1, Q.y1, mz], [x0 * .9, Q.y1, Q.front]); quad(v, [x1, Q.y0, mz], [x0 * .95, Q.y0, Q.back], [x0 * .95, Q.y1, Q.back], [x1, Q.y1, mz]); list.push(part(N.torso, C.cummer, [0, (Q.y0 + Q.y1) / 2, -.04], v)); }
  for (const s of [1, -1]) { const w = .028, off = (p) => [[p[0] - w, p[1], p[2]], [p[0] + w, p[1], p[2]]], [a0, a1] = off([s * .11, 1.83, -.25]), [b0, b1] = off([s * .135, 2.04, -.045]), [c0, c1] = off([s * .125, 1.82, .25]), v = [];
    quad(v, a0, a1, b1, b0); quad(v, b0, b1, c1, c0); list.push(part(N.torso, C.strap, [s * .12, 1.78, -.02], v)); }
  const [pw, ph, pd] = K.pouch; for (const [x, y, z] of K.pouches) list.push(box(N.torso, C.pouch, [x, y, z, pw, ph, pd], ['back', 'bottom']));
  for (const s of [1, -1]) { const [w, h, d] = K.pads.size; list.push(box(N.shin[side(s)], C.pad, [s * .195, K.pads.y, K.pads.z, w, h, d], ['back'])); }
  list.push(box(N.thigh[1], C.thigh, K.thigh, ['top']), box(N.torso, C.strap, K.radio, ['back'])); // the drop-leg pouch; a radio pouch high on the left of the plate
  kits.relicTacticalBodyArmor = list; }
// 7 the Spellshaper's Vestments: the Wraith armour's coat and back drape as a robe (its two front-edge strips the trim), a high
// collar and small shoulder mantles
export const RELIC_COAT_PARTS = Object.freeze(CLOSE_VIEW_WRAITH_KIT.filter((p) => p.vertices[0].length >= 8)); // the coat's strips, then the drape over the back: the order close-view-hero.js?v=r1494-d9547952c8fa's coat fit and normals expect
{ const K = RELIC_KIT.spellshaperVestments, C = K.colors, n = RELIC_COAT_PARTS.length, list = RELIC_COAT_PARTS.map((p, i) => { const edge = i === 0 || i === n - 2, stole = i === 5 || i === 6; return { ref: p, color: edge ? C.edge : stole ? C.stole : i === n - 1 ? C.drape : C.robe, glow: edge ? K.edgeGlow : stole ? 1.15 : 1 }; }); // the two strips either side of the back centre: the stole falling down the back
  list.push(band(N.torso, C.collar, K.collar));
  for (const s of [1, -1]) list.push(...shell(N.upperArm[side(s)], s, K.mantle.rows.map(([y, cx, cz, rx, rz]) => [y, cx * s, cz, rx, rz]), K.mantle.angles, K.mantle.stand, K.mantle.thick, null, C.mantle, C.mantleRim, { rimGlow: K.rimGlow }));
  kits.relicSpellshaperVestments = list; }
// 8 the Marathon Gambeson: a padded collar roll, a short quilted peplum, a headband with its tails, a flask on the hip, a small pack
{ const K = RELIC_KIT.marathonGambeson, C = K.colors, P = K.peplum, list = [band(N.torso, C.collar, K.collar)];
  const ring = (y, rx, rz) => Array.from({ length: P.sides }, (_, i) => { const a = i * Math.PI * 2 / P.sides; return [Math.sin(a) * rx, y, P.cz + Math.cos(a) * rz]; }), top = ring(P.y0, P.rx0, P.rz0), bot = ring(P.y1, P.rx1, P.rz1);
  for (let k = 0; k < 2; k++) { const v = []; for (let i = k; i < P.sides; i += 2) { const j = (i + 1) % P.sides; quad(v, top[i], top[j], bot[j], bot[i]); } list.push(part(N.hips, C.peplum[k], [0, (P.y0 + P.y1) / 2, P.cz], v)); } // quilted panels, alternate shades
  const Bd = K.band, [tx, ty, tz] = Bd.tail, y = Bd.y + Bd.h * .5, zb = Bd.cz - Bd.rz;
  list.push(band(N.head, C.band, Bd), part(N.head, C.band, [0, y, Bd.cz], [[-.03, y + .015, zb], [.03, y + .015, zb], [tx * .2 + .02, y - ty, zb - tz], [-.03, y - .01, zb], [.03, y - .01, zb], [-tx * .2 + .03, y - ty * .8, zb - tz * .8]]));
  list.push(box(N.hips, C.flask, K.flask, ['top']), box(N.torso, C.pack, K.pack, ['front']));
  for (const s of [1, -1]) { const w = .02, off = (p) => [[p[0] - w, p[1], p[2]], [p[0] + w, p[1], p[2]]], [a0, a1] = off([s * .085, 1.82, -.225]), [b0, b1] = off([s * .12, 2.03, -.045]), [c0, c1] = off([s * .115, 1.86, .19]), v = []; quad(v, a0, a1, b1, b0); quad(v, b0, b1, c1, c0); list.push(part(N.torso, C.strap, [s * .12, 1.78, -.02], v)); }
  kits.relicMarathonGambeson = list; }
// 9 the Trick Shot Mantle: the shoulder mantle (open at the front, its sides leaning with the upper arms), a stand collar, a
// neckerchief and a holster low on the right thigh
{ const K = RELIC_KIT.trickShotMantle, C = K.colors, M = K.mantle, list = [];
  const grid = M.rows.map(([y, hw, d, cz], r) => M.columns.map((deg) => { const t = deg * Math.PI / 180, s = Math.sin(t), sd = Math.abs(s) < 1e-6 ? 0 : Math.sign(s), lean = r === M.rows.length - 1 ? M.arm * Math.max(0, Math.abs(s) - .55) / .45 : 0;
    return [s * hw, y - (r === M.rows.length - 1 ? M.backDrop * Math.max(0, -Math.cos(t)) : 0), cz + Math.cos(t) * d, N.torso, sd ? N.upperArm[side(sd)] : N.torso, lean]; })); // the back falls lower, a cape's
  for (let k = 0; k + 1 < M.columns.length; k++) { const v = [], sh = []; for (let r = 0; r + 1 < M.rows.length; r++) { quad(v, grid[r][k], grid[r][k + 1], grid[r + 1][k + 1], grid[r + 1][k]); const a = M.shade[r], b = M.shade[r + 1]; sh.push(a, a, b, a, b, b); }
    list.push(part(N.torso, C.mantle[k & 1], [0, 1.6, -.02], v, { blend: true, shade: sh })); }
  const Q = K.collar, ring = (y, k) => Q.columns.map((deg) => { const t = deg * Math.PI / 180; return [Math.sin(t) * Q.rx * k, y, Q.cz + Math.cos(t) * Q.rz * k]; }), lo = ring(Q.y, 1), hi = ring(Q.y + Q.h, 1.12), cv = [];
  for (let i = 0; i + 1 < lo.length; i++) quad(cv, lo[i], lo[i + 1], hi[i + 1], hi[i]); list.push(part(N.torso, C.collar, [0, Q.y, Q.cz], cv));
  const [sx, sy, sz, sw, sh] = K.scarf; list.push(part(N.torso, C.scarf, [sx, sy, sz - .1], [[sx - sw, sy, sz], [sx + sw, sy, sz], [sx, sy - sh, sz + .025]]));
  const H = K.holster; list.push(box(N.thigh[1], C.holster, H, ['top']), box(N.thigh[1], C.grip, [H[0], H[1] + H[4] + .03, H[2] + .01, .018, .03, .025], ['bottom']));
  kits.relicTrickShotMantle = list; }
// 10 the Timemaster's Garb: frock-coat tails to the knee (their hem in brass), a high collar, brass epaulettes, a watch chain
// from a waistcoat button to its pocket
{ const K = RELIC_KIT.timemastersGarb, C = K.colors, list = drape(K.tails.columns, K.tails.rows, C.tails, [0, .95, .05], { shade: K.tails.shade });
  list.push(band(N.torso, C.collar, K.collar));
  for (const s of [1, -1]) list.push(...shell(N.upperArm[side(s)], s, K.epaulette.rows.map(([y, cx, cz, rx, rz]) => [y, cx * s, cz, rx, rz]), K.epaulette.angles, K.epaulette.stand, K.epaulette.thick, null, C.brass, C.edge, { glow: 1.15, rimGlow: K.edgeGlow }));
  list.push(...chain(N.torso, K.chain, .009, [C.brass, C.brassDark], 1.2));
  // the tails' hem: a brass band (its own strip along the lowest row)
  const T = K.tails, [y1, hw1, d1, cz1] = T.rows.at(-1), hem = [], at = (deg, dy) => { const t = deg * Math.PI / 180, s = Math.sign(Math.sin(t)) || 0; return s === 0 ? [0, y1 + dy, cz1 + Math.cos(t) * d1 * 1.01, N.thigh[0], N.thigh[1], .5] : [Math.sin(t) * hw1 * 1.01, y1 + dy, cz1 + Math.cos(t) * d1 * 1.01, N.hips, N.thigh[side(s)], T.rows.at(-1)[6]]; };
  for (let k = 0; k + 1 < T.columns.length; k++) quad(hem, at(T.columns[k], 0), at(T.columns[k + 1], 0), at(T.columns[k + 1], .03), at(T.columns[k], .03));
  list.push(part(N.hips, C.edge, [0, .9, -.03], hem, { blend: true, glow: K.edgeGlow }));
  kits.relicTimemastersGarb = list; }

// 11 the Soldier's Uniform: a high collar, ivory ceramic pauldrons of three lames, slim ceramic greaves, a rank-light on the left breast
{ const K = RELIC_KIT.soldiersUniform, C = K.colors, list = [band(N.torso, C.collar, K.collar)];
  for (const s of [1, -1]) for (const [y, cx, rx, rz] of K.lames) list.push(...shell(N.upperArm[side(s)], s, [[y, cx * s, -.01, rx, rz], [y - K.lameDrop, (cx + .02) * s, -.01, rx * 1.08, rz * 1.06]], K.lameAngles, K.lameStand, K.lameThick, null, C.ivory, C.ivoryRim));
  for (const s of [1, -1]) list.push(...shell(N.shin[side(s)], s, K.greave.rows.map(([y, cx, cz, rx, rz]) => [y, cx * s, cz, rx, rz]), K.greave.angles, K.greave.stand, K.greave.thick, K.greave.bump, C.ivory, C.greaveRim)); // two-tone: midnight edges
  list.push(...drape(K.skirt.columns, K.skirt.rows, C.skirt, [0, .95, .05], { shade: K.skirt.shade }));
  const [x, y, z, r] = K.rank; list.push(part(N.torso, C.light, [x, y, z - .1], [[x - r, y + r * .6, z], [x + r, y + r * .6, z], [x, y - r, z + .004]], { glow: K.lightGlow })); // a delta of light
  kits.relicSoldiersUniform = list; }

// Frozen. Each part is reused (`ref`: drawn as the same object, so its fitted copies, its coat fit and the pack's lift-off are its
// own) or one of these; `colors` / `glows` per part (this kit's look), `shade` per vertex.
function freeze(list) {
  const parts = [], colors = [], glows = [], shade = [];
  for (const p of list) { const src = p.ref || p;
    parts.push(p.ref ? p.ref : Object.freeze({ node: p.node, color: p.color, glow: p.glow, ...(p.blend ? { blend: true } : {}), vertices: Object.freeze(p.vertices.map((v) => Object.freeze(v.slice()))) }));
    colors.push(p.color ?? src.color); glows.push(p.glow ?? src.glow ?? 1);
    for (let i = 0; i < src.vertices.length; i++) shade.push(p.shade ? p.shade[i] : p.ref && src.vertices[i].length >= 8 ? CLOSE_VIEW_WRAITH_ARMOR.coat.shade[src.vertices[i][7]] : 1); }
  return Object.freeze({ list: Object.freeze(parts), colors: Object.freeze(colors), glows: Object.freeze(glows), shade: Float32Array.from(shade), triangles: parts.reduce((n, q) => n + q.vertices.length / 3, 0) });
}
// RELIC_KITS[name]: { list (the parts the overlay loop samples), colors, glows, shade, triangles }; named as relic-armor-looks.js?v=r1494-d9547952c8fa's `kit`
export const RELIC_KITS = Object.freeze({ ...Object.fromEntries(Object.entries(kits).map(([k, v]) => [k, freeze(v)])), ...BOSS_KITS });
export const RELIC_KIT_LISTS = Object.freeze(Object.fromEntries(Object.entries(RELIC_KITS).map(([k, v]) => [k, v.list]))); // close-view-hero.ts HERO_BODY_KITS
export const RELIC_HOODED_KITS = Object.freeze(['relicSpiderSilkCloak', ...BOSS_HOODED_KITS]); // her braid tucked under the hood (close-view-hero.ts HERO_HOODED_KITS)
export const RELIC_COAT_KITS = Object.freeze(new Set([RELIC_KITS.relicSpellshaperVestments.list])); // fitted as the Wraith coat is (close-view-hero.ts wraithCoatFit), its coat parts leading
export const RELIC_KIT_PARTS = Object.freeze([...new Set(Object.values(RELIC_KITS).flatMap((k) => k.list))]); // every part, for her re-fit (sculptOverlays)
for (const id of Object.keys(RELIC_ARMOR_LOOKS)) for (const sex of ['male', 'female']) if (!RELIC_KITS[RELIC_ARMOR_LOOKS[id].kit[sex]]) throw new Error(`relic kit missing: ${RELIC_ARMOR_LOOKS[id].kit[sex]}`);
