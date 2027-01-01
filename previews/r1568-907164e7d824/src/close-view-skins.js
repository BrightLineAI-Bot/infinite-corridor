// Close View skins (cosmetics.ts holds the table): each skin's held-gear mesh, baked once per skin and gear profile from the
// default mesh and cached, so drawing a skin costs a cache lookup a frame and nothing else (no per-frame recolouring). A bake
// never adds more triangles than the profile's cap (the caller's: the hero's held-gear share, HERO_EQUIPMENT_MAX_TRIANGLES less
// the suit's armour, halved for the gear drawn in both hands; a held tool's fixed share for the tool in the right hand).
//
// A recipe (cosmetics.ts COSMETICS[].close) is a `shape` (a mesh made for the skin by the caller, close-view-models.ts and
// close-view-sweep-gear.ts) and/or a `palette`. The Crystalline palette keeps every triangle of the weapon where it was and
// recolours it: the bright and steel parts become pale crystal shading from the grip to the tip and catching a faint prism on
// each facet; grips, hafts and dark metal become a frost-cured slate; the weapon's own glow (ember, coil, rift light) becomes the
// crystal's inner light, an emissive colour of the game's Close View (close-view-gl.ts CLOSE_VIEW_ACTOR_LOOK.emissive), so it
// glows in the dark. Where the cap leaves room, small three-faced crystal shards grow from the blade, haft or barrel, each with
// one lit face. Every skin is the same weapon in a different material: same grip, silhouette and reach.
// The Wraithsteel palette (step 3, `kind: 'iron'`) recolours the same way into blackened iron with smoked edges, and grows small
// hooked barbs with one lit seam face where the cap leaves room (the same baking, the same caps).
import { MESH_FLOATS } from './close-view-mesh.js?v=r1568-907164e7d824';
import { cosmetic } from './cosmetics.js?v=r1568-907164e7d824';

// The game's Close View emissive colours (close-view-gl.ts CLOSE_VIEW_ACTOR_LOOK.emissive; a test keeps the two equal). A part in
// one of these colours is the weapon's own glow.
export const CLOSE_VIEW_SKIN_EMISSIVE = Object.freeze([0xf3a55c, 0xefb15d, 0xd1e86a, 0x9dff8a, 0xffc35a, 0x7fe7ff, 0xff6b8a, 0xc58cff, 0xffd25a, 0xff9d4a,
  0x5aa6ff, 0x6ab4ff, 0xd88f80, 0xc18a63, 0xc09b58, 0xb896cf, 0xaab7aa]);
// The palettes. Crystalline: `low`→`high` the crystal from the grip end to the tip; `prism` the two pale tints a facet leans to
// by which way it faces (`prismShare` at most); `light` the inner light (an emissive colour); `dark` how a dark part is cooled:
// its luminance L becomes (L * mul + add) per channel; `shard`: the shards' two pale faces and their size (recipe units, the
// hero's .82 scale applies), `lean` (radians from straight out toward the tip), `inset` (how far the root sinks into the weapon).
// `crystalAt`/`steelAt`/`lightAt` classify a part's colour: crystal when its luminance reaches `crystalAt`, or `steelAt` with a
// saturation under `steelSat`; its own glow when it is emissive, or saturated past `lightSat` with luminance past `lightAt`.
export const CLOSE_VIEW_SKIN_PALETTES = Object.freeze({
  crystalline: Object.freeze({ low: 0xa9cbe2, high: 0xeef8fe, prism: Object.freeze([0xf1ddf6, 0xd6f4ff]), prismShare: .38, light: 0x7fe7ff,
    dark: Object.freeze({ mul: Object.freeze([.78, .9, 1.1]), add: Object.freeze([.05, .07, .11]) }),
    shard: Object.freeze({ faces: Object.freeze([0xdcedf9, 0xf4faff]), length: .11, radius: .02, lean: .62, inset: .004, spread: .6 }),
    crystalAt: .5, steelAt: .3, steelSat: .14, lightSat: .45, lightAt: .42 }),
  // Wraithsteel (step 3, Tim: "blackened iron with smoky edges and a faint cold glow along the seams"; the Wraith armour's match).
  // `kind: 'iron'`: the bright and steel parts become near-black iron, `low` at the grip end darkening to `high` toward the tip, a
  // facet turned toward the light leaning to the blue-grey `sheen` (`sheenShare` at most), and the vertices farthest from the
  // part's own centre line (its edges) smoked toward `edge` (`edgeShare` at most, more toward the tip); grips, hafts and dark metal
  // go blue-black by `dark`; the weapon's own glow becomes the seams' faint ghost-green (`light`, the Glass Mite's existing
  // emissive colour 0xaab7aa: no new shader colour, nothing added to the frame). Where the cap leaves room, small hooked barbs
  // (`shard`, a negative `lean` sweeps them back toward the grip) grow along the blade, haft or barrel: two blackened faces and
  // one lit seam face each. `tweaks`: per profile overrides of CLOSE_VIEW_SKIN_TWEAKS (how many barbs, and where).
  // Gnomon Glass (2026-12-28, the Gnomon's weapon skin, crafted from its Gnomon Glass): palette only, as Crystalline is: the weapon
  // turned to warm fused-sand glass, amber at the grip end to pale sun-gold at the tip, facets leaning to a sliver of violet shadow
  // (the shadow caught inside the lens) or to gold; its inner light the existing gold emissive (0xffd25a: no new shader colour);
  // dark parts warmed toward bronze; small glass slivers where the cap leaves room.
  gnomonGlass: Object.freeze({ low: 0xb47a36, high: 0xffe6b0, prism: Object.freeze([0x6a4a9a, 0xffd27a]), prismShare: .36, light: 0xffd25a,
    dark: Object.freeze({ mul: Object.freeze([.86, .7, .52]), add: Object.freeze([.07, .045, .03]) }),
    shard: Object.freeze({ faces: Object.freeze([0xf2c46a, 0xfff0c8]), length: .075, radius: .017, lean: .5, inset: .004, spread: .5 }),
    crystalAt: .5, steelAt: .3, steelSat: .14, lightSat: .45, lightAt: .42 }),
  // Sunglass (the Boss Forge, 2026-12-28, from Gnomon Glass): palette only: clear noon glass, pale straw at the grip end to near-white
  // at the tip, facets leaning to sky blue or rose; its inner light the existing warm emissive (0xffc35a: no new shader colour); dark
  // parts barely warmed; fine clear slivers where the cap leaves room.
  sunglass: Object.freeze({ low: 0xd9cfa8, high: 0xfffbea, prism: Object.freeze([0x9fd8ff, 0xffd6c8]), prismShare: .4, light: 0xffc35a,
    dark: Object.freeze({ mul: Object.freeze([.92, .88, .78]), add: Object.freeze([.08, .075, .06]) }),
    shard: Object.freeze({ faces: Object.freeze([0xfff4d0, 0xffffff]), length: .07, radius: .016, lean: .55, inset: .004, spread: .55 }),
    crystalAt: .5, steelAt: .3, steelSat: .14, lightSat: .45, lightAt: .42 }),
  // Gilt (the Boss Forge, phase 3, 2026-12-29, from the Errata's Gilt Leaf): palette only: beaten leaf-gold over a red bole, deep
  // old gold at the grip end to bright leaf at the tip, facets leaning to the bole's red or to white gold; its light the existing
  // gold emissive (0xffd25a: no new shader colour); dark parts warmed to the bole; small gold flakes where the cap leaves room.
  gilt: Object.freeze({ low: 0x9a6a22, high: 0xfff0b8, prism: Object.freeze([0x8a2a20, 0xffe6a0]), prismShare: .3, light: 0xffd25a,
    dark: Object.freeze({ mul: Object.freeze([.9, .62, .5]), add: Object.freeze([.08, .03, .02]) }),
    shard: Object.freeze({ faces: Object.freeze([0xe8c25a, 0xfff4cf]), length: .06, radius: .015, lean: .5, inset: .004, spread: .5 }),
    crystalAt: .5, steelAt: .3, steelSat: .14, lightSat: .45, lightAt: .42 }),
  wraithsteel: Object.freeze({ kind: 'iron', low: 0x353b45, high: 0x16181d, sheen: 0x6b7a8e, sheenShare: .42, edge: 0x08090b, edgeShare: .6, light: 0xaab7aa,
    dark: Object.freeze({ mul: Object.freeze([.46, .5, .58]), add: Object.freeze([.022, .026, .036]) }),
    shard: Object.freeze({ faces: Object.freeze([0x262b33, 0x1b1e24]), length: .085, radius: .017, lean: -.55, inset: .004, spread: .45 }),
    crystalAt: .5, steelAt: .3, steelSat: .14, lightSat: .45, lightAt: .42,
    tweaks: Object.freeze({ 'salvage-blade': Object.freeze({ crystal: Object.freeze([0x3f74d8, 0x5b8fe6]) }), melee: Object.freeze({ crystal: Object.freeze([0x3f74d8, 0x5b8fe6]) }), // the blue blade is iron; its pale edge the seam
      'cinder-pike': Object.freeze({ shards: 3, from: .72, to: .88, grow: null }), 'spark-coil': Object.freeze({ shards: 5 }), 'needle-caster': Object.freeze({ shards: 5 }),
      'lumen-spindle': Object.freeze({ shards: 4 }), emitter: Object.freeze({ shards: 4 }), hammer: Object.freeze({ shards: 4 }) }) }),
});
// Per gear profile (close-view-models.ts HERO_GEAR's keys, and the held tools' ':held'): `shards` the most to grow (fewer when
// the cap leaves less room), `from`/`to` the stretch of the weapon's length they grow along (0 the grip end of its longest axis,
// 1 the far end), `tip` which end is the tip (+1 the far end, -1 the near: the staff carries its head down the recipe axis), and
// colour role overrides: `crystal`, `dark`, `light` (authored colours, exact); `grow: 'any'` grows shards from any part (a haft as
// well as a blade), not only the crystal ones.
const T = (shards, from, to, extra = {}) => Object.freeze({ shards, from, to, tip: 1, ...extra });
export const CLOSE_VIEW_SKIN_TWEAKS = Object.freeze({
  'salvage-blade': T(2, .45, .95, { light: Object.freeze([0xa9c6f2]) }), melee: T(2, .45, .95, { light: Object.freeze([0xa9c6f2]) }),
  'cinder-pike': T(7, .08, .9, { grow: 'any' }), 'verge-cleaver': T(0, 0, 1, { crystal: Object.freeze([0x795c48]), light: Object.freeze([0xaaa69a]) }),
  fist: T(5, .1, .95), fistCharge: T(5, .1, .95), 'fourfold-daggers': T(1, .55, .8, { light: Object.freeze([0x2fc46a]) }),
  'quandrix-staff': T(1, .1, .3, { tip: -1, grow: 'any' }), emitter: T(6, .2, .95, { crystal: Object.freeze([0x3a4246]) }), hammer: T(6, 0, 1, { crystal: Object.freeze([0x3a4246]) }), mirage: T(4, .2, .9), 'orrery-tap': T(0, 0, 1), 'orrery-release': T(0, 0, 1),
  'rift-bombard': T(0, 0, 1, { crystal: Object.freeze([0x17191e]), light: Object.freeze([0x2f6fd8]) }), 'great-sweep': T(0, 0, 1, { light: Object.freeze([0xb9b5a6]) }), 'great-sweep:held': T(0, 0, 1, { light: Object.freeze([0xb9b5a6]) }),
  blunderbuss: T(1, .55, .8), 'lumen-spindle': T(6, .3, .95), 'spark-coil': T(8, .25, .95), 'needle-caster': T(8, .25, .95), carbine: T(1, .6, .85, { crystal: Object.freeze([0x3a4246]) }), 'orrery:held': T(0, 0, 1),
});
const DEFAULT_TWEAK = T(4, .2, .95);

const rgbOf = (c) => [(c >> 16) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255].map(Math.fround);
const same = (a, c) => { const b = rgbOf(c); return Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) < .006; };
export const triangleCount = (parts) => { let n = 0; for (const p of parts || []) n += p.mesh.length / MESH_FLOATS / 3; return n; };
// A part's role: 'light', 'crystal' or 'dark'.
function role(rgb, P, tweak) {
  if (tweak.light?.some((c) => same(rgb, c)) || CLOSE_VIEW_SKIN_EMISSIVE.some((c) => same(rgb, c))) return 'light';
  if (tweak.crystal?.some((c) => same(rgb, c))) return 'crystal';
  if (tweak.dark?.some((c) => same(rgb, c))) return 'dark';
  const L = .3 * rgb[0] + .59 * rgb[1] + .11 * rgb[2], sat = Math.max(...rgb) - Math.min(...rgb);
  if (sat > P.lightSat && L > P.lightAt) return 'light';
  return L >= P.crystalAt || (L >= P.steelAt && sat < P.steelSat) ? 'crystal' : 'dark';
}
// Recipe-space position of a part's vertex (the writer adds px, py, pz back).
const at = (p, i) => [p.mesh[i] + (p.px || 0), p.mesh[i + 1] + (p.py || 0), p.mesh[i + 2] + (p.pz || 0)];
function extent(parts) {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const p of parts) for (let i = 0; i < p.mesh.length; i += MESH_FLOATS) { const q = at(p, i); for (let k = 0; k < 3; k++) { if (q[k] < lo[k]) lo[k] = q[k]; if (q[k] > hi[k]) hi[k] = q[k]; } }
  const span = hi.map((h, k) => h - lo[k]), axis = span[2] >= span[0] && span[2] >= span[1] ? 2 : span[0] >= span[1] ? 0 : 1;
  return { lo, hi, axis, len: Math.max(1e-6, span[axis]) };
}
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const clamp01 = (v) => Math.max(0, Math.min(1, v));
// Wraithsteel's recolour: blackened iron (see the palette). Each part's own centre line and reach (in the two axes across the
// weapon's length) tell an edge vertex from a spine one.
function recolourIron(parts, P, tweak, E) {
  const low = rgbOf(P.low), high = rgbOf(P.high), sheen = rgbOf(P.sheen), edge = rgbOf(P.edge), light = rgbOf(P.light), a1 = (E.axis + 1) % 3, a2 = (E.axis + 2) % 3;
  return parts.map((p) => {
    const mesh = Float32Array.from(p.mesh), r = role([mesh[6], mesh[7], mesh[8]], P, tweak);
    let c1 = 0, c2 = 0, m = 0, reach = 1e-6;
    if (r === 'crystal') { for (let i = 0; i < mesh.length; i += MESH_FLOATS) { const q = at(p, i); c1 += q[a1]; c2 += q[a2]; m++; } c1 /= m; c2 /= m;
      for (let i = 0; i < mesh.length; i += MESH_FLOATS) { const q = at(p, i); reach = Math.max(reach, Math.hypot(q[a1] - c1, q[a2] - c2)); } }
    for (let i = 0; i < mesh.length; i += MESH_FLOATS) {
      let c;
      if (r === 'light') c = light;
      else if (r === 'dark') { const L = .3 * mesh[i + 6] + .59 * mesh[i + 7] + .11 * mesh[i + 8]; c = [0, 1, 2].map((k) => clamp01(L * P.dark.mul[k] + P.dark.add[k])); }
      else {
        const q = at(p, i), t = clamp01((q[E.axis] - E.lo[E.axis]) / E.len), u = tweak.tip < 0 ? 1 - t : t;
        const lit = clamp01(mesh[i + 3 + a1] * .6 + mesh[i + 3 + a2] * .8), out = Math.pow(clamp01(Math.hypot(q[a1] - c1, q[a2] - c2) / reach), 2);
        c = mix(mix(mix(low, high, Math.pow(u, 1.2)), sheen, P.sheenShare * lit), edge, P.edgeShare * out * (.45 + .55 * u));
      }
      mesh[i + 6] = c[0]; mesh[i + 7] = c[1]; mesh[i + 8] = c[2];
    }
    return Object.freeze({ ...p, mesh });
  });
}
function recolour(parts, P, tweak, E) {
  if (P.kind === 'iron') return recolourIron(parts, P, tweak, E);
  const low = rgbOf(P.low), high = rgbOf(P.high), light = rgbOf(P.light), prismA = rgbOf(P.prism[0]), prismB = rgbOf(P.prism[1]);
  return parts.map((p) => {
    const mesh = Float32Array.from(p.mesh), first = [mesh[6], mesh[7], mesh[8]], r = role(first, P, tweak);
    for (let i = 0; i < mesh.length; i += MESH_FLOATS) {
      let c;
      if (r === 'light') c = light;
      else if (r === 'dark') { const L = .3 * mesh[i + 6] + .59 * mesh[i + 7] + .11 * mesh[i + 8]; c = [0, 1, 2].map((k) => clamp01(L * P.dark.mul[k] + P.dark.add[k])); }
      else { // pale crystal along the length, each facet leaning to a pale tint by which way it faces
        const q = at(p, i), t = clamp01((q[E.axis] - E.lo[E.axis]) / E.len), u = tweak.tip < 0 ? 1 - t : t, n = [mesh[i + 3], mesh[i + 4], mesh[i + 5]];
        const side = n[(E.axis + 1) % 3] * .7 + n[(E.axis + 2) % 3] * .7;
        c = mix(mix(low, high, Math.pow(u, .8)), side >= 0 ? prismA : prismB, P.prismShare * Math.min(1, Math.abs(side)));
      }
      mesh[i + 6] = c[0]; mesh[i + 7] = c[1]; mesh[i + 8] = c[2];
    }
    return Object.freeze({ ...p, mesh });
  });
}
const v = { sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add: (a, b, s = 1) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s], dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit: (a) => { const l = Math.hypot(a[0], a[1], a[2]); return l > 1e-9 ? [a[0] / l, a[1] / l, a[2] / l] : [0, 0, 1]; } };
// Crystal shards grown along the weapon from its crystal (else any) vertices: `n` of them, three faces each (their open base sinks
// into the weapon), deterministic (no randomness: golden-ratio steps).
function shards(parts, P, tweak, E, n, roles) {
  if (n <= 0) return [];
  const S = P.shard, cands = [], seen = new Set();
  const pick = (want) => { for (let j = 0; j < parts.length; j++) { if (want && roles[j] !== want) continue; const p = parts[j]; for (let i = 0; i < p.mesh.length; i += MESH_FLOATS) {
    const q = at(p, i), t = (q[E.axis] - E.lo[E.axis]) / E.len, u = tweak.tip < 0 ? 1 - t : t, key = q.map((x) => Math.round(x * 2000)).join();
    if (u < tweak.from || u > tweak.to || seen.has(key)) continue; seen.add(key); cands.push({ q, u }); } } };
  pick(tweak.grow === 'any' ? null : 'crystal'); if (cands.length < n) pick(null);
  if (!cands.length) return [];
  cands.sort((a, b) => a.u - b.u || a.q[0] - b.q[0] || a.q[1] - b.q[1] || a.q[2] - b.q[2]);
  const axisDir = [0, 0, 0]; axisDir[E.axis] = tweak.tip < 0 ? -1 : 1;
  const faces = S.faces.map(rgbOf), light = rgbOf(P.light), out = [];
  for (let k = 0; k < n; k++) {
    // evenly along the stretch: the candidate nearest each station, slid along the axis to it (a haft has rings only at its ends)
    const want = tweak.from + (tweak.to - tweak.from) * (k + .5) / n; let c = cands[0]; for (const d of cands) if (Math.abs(d.u - want) < Math.abs(c.u - want)) c = d;
    const P0 = c.q.slice(); if (tweak.grow === 'any') P0[E.axis] = E.lo[E.axis] + E.len * (tweak.tip < 0 ? 1 - want : want);
    // the weapon's centre line near this point: the mean of the candidates within a band of it
    let cx = 0, cy = 0, cz = 0, m = 0; for (const d of cands) if (Math.abs(d.u - c.u) < .08) { cx += d.q[0]; cy += d.q[1]; cz += d.q[2]; m++; }
    const centre = [cx / m, cy / m, cz / m]; centre[E.axis] = P0[E.axis];
    let outward = v.sub(P0, centre); outward[E.axis] = 0;
    if (Math.hypot(...outward) < 1e-4) { const a = k * 2.39996; outward = [0, 0, 0]; outward[(E.axis + 1) % 3] = Math.cos(a); outward[(E.axis + 2) % 3] = Math.sin(a); }
    outward = v.unit(outward);
    const dir = v.unit(v.add(v.add([0, 0, 0], outward, Math.cos(S.lean)), axisDir, Math.sin(S.lean))), grow = .7 + S.spread * ((k * .618034 + .3) % 1);
    const root = v.add(P0, outward, -S.inset), tip = v.add(root, dir, S.length * grow), r = S.radius * (.8 + .4 * ((k * .381966 + .6) % 1));
    const u0 = v.unit(v.cross(dir, Math.abs(dir[2]) < .9 ? [0, 0, 1] : [1, 0, 0])), w0 = v.cross(dir, u0);
    const base = [0, 1, 2].map((i) => { const a = k * 1.3 + i * 2 * Math.PI / 3; return v.add(v.add(root, u0, r * Math.cos(a)), w0, r * Math.sin(a)); });
    const mid = v.add(root, dir, S.length * grow / 3), mesh = new Float32Array(9 * MESH_FLOATS); let o = 0;
    for (let i = 0; i < 3; i++) {
      let A = base[i], B = base[(i + 1) % 3]; let nrm = v.unit(v.cross(v.sub(B, A), v.sub(tip, A)));
      const centroid = [(A[0] + B[0] + tip[0]) / 3, (A[1] + B[1] + tip[1]) / 3, (A[2] + B[2] + tip[2]) / 3];
      if (v.dot(nrm, v.sub(centroid, mid)) < 0) { [A, B] = [B, A]; nrm = nrm.map((x) => -x); }
      const col = i === 2 ? light : faces[i];
      for (const q of [A, B, tip]) { mesh[o++] = q[0]; mesh[o++] = q[1]; mesh[o++] = q[2]; mesh[o++] = nrm[0]; mesh[o++] = nrm[1]; mesh[o++] = nrm[2]; mesh[o++] = col[0]; mesh[o++] = col[1]; mesh[o++] = col[2]; }
    }
    out.push(Object.freeze({ mesh, swing: -2, px: 0, py: 0, pz: 0 }));
  }
  return out;
}
// Bakes one skin for one profile (pure; the cache below calls it once).
export function bakeSkinnedGear(base, profile, skinId, cap, shapes = null) {
  const skin = cosmetic(skinId), recipe = skin?.close;
  if (!recipe || !Array.isArray(base) || !base.length) return base;
  let parts = recipe.shape && shapes?.[recipe.shape]?.[profile] ? shapes[recipe.shape][profile] : base;
  if (triangleCount(parts) > cap) parts = base; // a shape that would pass the cap is not used
  const P = recipe.palette ? CLOSE_VIEW_SKIN_PALETTES[recipe.palette] : null;
  if (!P) return parts === base ? base : Object.freeze([...parts]);
  const shared = Object.hasOwn(CLOSE_VIEW_SKIN_TWEAKS, profile) ? CLOSE_VIEW_SKIN_TWEAKS[profile] : DEFAULT_TWEAK, E = extent(parts);
  const tweak = P.tweaks && Object.hasOwn(P.tweaks, profile) ? { ...shared, ...P.tweaks[profile] } : shared;
  const roles = parts.map((p) => role([p.mesh[6], p.mesh[7], p.mesh[8]], P, tweak));
  const room = Math.floor((cap - triangleCount(parts)) / 3), grown = shards(parts, P, tweak, E, Math.max(0, Math.min(tweak.shards, room)), roles);
  return Object.freeze([...recolour(parts, P, tweak, E), ...grown]);
}
// skin -> profile -> baked parts. Bounded by the table: every skin times the profiles it is drawn on.
const BAKED = new Map();
export function skinnedGearParts(base, profile, skinId, cap, shapes = null) {
  if (!skinId || !base) return base;
  let bySkin = BAKED.get(skinId);
  if (bySkin === undefined) { bySkin = new Map(); BAKED.set(skinId, bySkin); }
  let parts = bySkin.get(profile);
  if (parts === undefined) { parts = bakeSkinnedGear(base, profile, skinId, cap, shapes); bySkin.set(profile, parts); }
  return parts;
}
export const skinBakeCount = () => { let n = 0; for (const m of BAKED.values()) n += m.size; return n; };
