// Beast tells: the one warning system for world-beast attacks (2026-12-31; stage 1: the Unfolder, the Wandering Belfry, the Gnomon,
// the Lodestar Keel, the Errata, the Stormwheel, the Sidelong and the Joka; the Rendhorn; stage 2, 2027-01-01: the Aeromantle,
// Thunderbelly, Lumenlynx, the lemurs and the Foundry Bailiffs, and every ordinary monster's ground warning through tells-minor.ts). A
// world beast keeps its own moves, damage, hit tests and timing in its own module, but every warning it shows of where a blow will
// land is a TELL stored and aged here and drawn by beast-tells-draw.ts. This file is the contract a port copies: the vocabulary, the
// record, the timing rule and the geometry; it imports nothing.
//
// THE MODULES: beast-tells.ts (this: the contract, the pool, the covering test), beast-tells-draw.ts (the one drawing path: a pool, one
// tell, and a projectile's shot lane in the same palette and progress rules), tells-minor.ts (ordinary monsters and the pack's bosses:
// their `pack.tele` warnings and the legacy melee wind-ups read as tells, drawn by the same path).
//
// THE RECORD (freshTell; one pooled object, never allocated after its pool is made):
//   on        live or free
//   kind      the owning beast's own name for it ("cross", "lane", "seed"...): its moves find their tells by it; BEAST_TELL_KINDS
//             maps every kind to a shape and a severity, so the kind alone says how it is drawn
//   shape     one of TELL_SHAPES (below); sev one of TELL_SEV
//   x, y      the origin (tiles, as the creature's x / y)
//   a         heading (radians): a lane's or capsule's direction, a sector's centre line, a cells pattern's +u axis
//   span      a sector's half-angle (radians)
//   r, r0     outer and inner radius (circle, ring, sector); a band's radius; a cells pattern's cell side
//   len, from a lane's or capsule's extent along `a` (from `from` to `len`; `from` may be negative: a square is from -h to h)
//   half      a lane's, capsule's or band's half-width
//   clip      when > 0, nothing of a capsule lies farther than `clip` from the origin (its far end is cut by that circle)
//   cells     a cells pattern: a frozen list of [u, v] cell centres, in cells, round the origin
//   warn      seconds left until it lands (counts down to 0, then holds); total: its whole lead (warn when laid)
//   t         seconds since it was laid (a stray tell is dropped after its beast's `life`)
//   n, h, inner, net, src   the owner's bookkeeping (which bolt, which hour, which cube, which net; `src` the move it belongs to)
//
// THE SHAPES (point (px, py) is covered when; `pad` is the Wayfarer's body allowance a beast's hit test adds):
//   circle   dist <= r
//   ring     r0 <= dist <= r                                   (an annulus: a flail's swing outside its duck circle)
//   band     |dist - r| <= half                                (a travelling ring at its radius now)
//   lane     from <= along <= len and |across| <= half          (a box from the origin along `a`; a centred square or rectangle)
//   capsule  distance to the segment from..len along `a` <= half (a reach, a homing line, a charge's body sweep)
//   sector   r0 <= dist <= r and |angle - a| <= span          (a cone, an arc, a ring with a gap: a sector of an annulus)
//   cells    within half a cell of any cell centre (u * r, v * r) in the frame turned `a` (an unfolding net)
//
// THE TIMING RULE (Tim, 2027-01-01: "we're not changing the way the monsters move to make them less powerful or slower"): a tell
// changes no timing. Each beast's wind-ups and fixed leads are its own data's, however quick; a tell is laid for the lead its move
// really gives (its `warn`) and only shows it. There is no floor.
//
// THE LOOK (drawBeastTells, the one drawing path; both views: Close View captures the Standard View's ground pass into its floor, and
// the beasts pass `capture` so the floor copy reads at a distance): a damage tell is the game's one warning pink (monster-pack.ts
// DANGER, Tim 2026-10-24) whatever the beast; its fill strengthens at `strongAt` of its lead and its edge goes hot at `hotAt`, and a
// second fill grows from its root (a circle's centre, a lane's start, a sector's inner edge, a net's hub) to its whole shape as it
// lands; a heavy blow's edge is drawn wider and doubled. A pull or push is thin pale waves (FORCE_CUE), never pink; a safe spot is pale
// gold; a status that does no harm (the Errata's Mark) is pale violet; a zone is a dashed edge only (where the blows of a pattern will
// fall); an ordinary monster's blow (`minor`, tells-minor.ts) is the same pink with a thinner edge and no halo. Reduced motion
// (`quiet`): nothing moves with the clock (the force waves stand still); the growth toward impact stays, as information, like a timer
// ring. One exception, by kind: a kind whose row names a `style` (BEAST_TELLS.kindStyle) is drawn in that style's colours instead of the
// pink, with the same shape, growth and steps (the Rendhorn's storm bolts: Tim, 2027-01-02).
//
// Bounded for the phone: each beast holds one pool of BEAST_TELL_KINDS[beast].cap records on its effects record (made once; a saved
// pool of an older shape or size is made again, empty: a reload resumes no tell anyway); the ordinary monsters' tells are a fixed
// scratch pool in tells-minor.ts, never saved. Nothing here allocates per frame.
export const BEAST_TELLS = Object.freeze({
  version: 1,
  strongAt: .7, hotAt: .85, // of its lead: the fill strengthens, the edge goes hot
  line: .03, lineMin: 1, heavyLine: 1.5, captureLine: 1.8, // edge width (of a tile), at least 1 px; a heavy blow's, the Close View floor's
  rootLine: 1.6, // the growing fill's leading edge (of the edge width)
  minorLine: .8, // an ordinary monster's edge (of the edge width)
  dash: Object.freeze([6, 5]), none: Object.freeze([]),
  waves: Object.freeze({ count: 3, rate: 1.2 }), // a force tell's rings running in (per second), still under reduced motion
  style: Object.freeze({
    blow: Object.freeze({ fill: "rgba(255,80,190,.18)", strong: "rgba(255,80,190,.32)", edge: "rgba(255,130,210,.72)", hot: "rgba(255,230,245,.85)" }),
    heavy: Object.freeze({ fill: "rgba(255,80,190,.2)", strong: "rgba(255,80,190,.36)", edge: "rgba(255,130,210,.82)", hot: "rgba(255,238,248,.95)" }),
    force: Object.freeze({ fill: "rgba(226,230,242,.05)", strong: "rgba(226,230,242,.08)", edge: "rgba(226,230,242,.5)", hot: "rgba(240,244,255,.7)" }),
    safe: Object.freeze({ fill: "rgba(255,236,170,.2)", strong: "rgba(255,236,170,.32)", edge: "rgba(255,240,196,.8)", hot: "rgba(255,250,228,.95)" }),
    status: Object.freeze({ fill: "rgba(190,140,255,.14)", strong: "rgba(190,140,255,.24)", edge: "rgba(205,172,255,.72)", hot: "rgba(232,214,255,.9)" }),
    zone: Object.freeze({ fill: "rgba(0,0,0,0)", strong: "rgba(0,0,0,0)", edge: "rgba(255,130,210,.6)", hot: "rgba(255,130,210,.6)" }),
    minor: Object.freeze({ fill: "rgba(255,80,190,.18)", strong: "rgba(255,80,190,.32)", edge: "rgba(255,130,210,.72)", hot: "rgba(255,230,245,.85)" }),
  }),
  // a projectile's shot lane (beast-tells-draw.ts shotLanePaint): its fill and edge fade from the shooter's end to the tip in `bands`
  // steps (the share of the blow's fill and edge each keeps); past `strongAt` of the wind-up the strong set; every one the minor pink
  shotBands: Object.freeze([1, .55, .22]),
  // A kind's own style (BEAST_TELL_KINDS[beast].kinds[kind].style; beast-tells-draw.ts drawStyledTell), in place of the pink. Only the
  // colours are its own: the shape, the growth from the root and the `strongAt` / `hotAt` steps are the contract's. `storm` (Tim,
  // 2027-01-02, the Unreal design's section 3: the Rendhorn's storm form's bolts): a near-black outer ring `ringW` tiles wide just outside
  // the edge, the red line on the edge (hot past `hotAt`), `cracks` black cracks out from the centre to `crackR` of the radius, and a red
  // fill (`fill`, `strong` past `strongAt`) growing from the centre as the strike nears (`root`). By calculation on flat sample colours
  // the black ring stands out at 6:1 on grass, 13:1 on sand, 18:1 on snow (the pink edge 1.3, 1.4, 1.8); on dark ash the red line carries it.
  kindStyle: Object.freeze({
    storm: Object.freeze({ ring: "#0c0206", ringW: .1, line: "#ff3c46", hot: "#ffb4b8", crack: "#0c0206", crackW: .035, cracks: 5, crackR: .82,
      fill: "rgba(226,16,44,.12)", strong: "rgba(226,16,44,.22)", root: "rgba(226,16,44,.38)" }),
  }),
});
export const TELL_SHAPES = Object.freeze(["circle", "ring", "band", "lane", "capsule", "sector", "cells"]);
export const TELL_SEV = Object.freeze(["blow", "heavy", "force", "safe", "status", "zone", "minor"]);
const T_ = (shape, sev, out = false, style = "") => Object.freeze({ shape, sev, out, style }); // out: a push (its force waves run outward), not a pull; style: a kind drawn in its own style (BEAST_TELLS.kindStyle), "" the contract's
// Every kind of tell the stage-1 beasts lay: its shape and severity (the geometry is given when it is laid, from the beast's data).
// `cap`: its pool; `life`: a stray tell's longest stay (s); `oy`: where a tile's ground point sits (its centre +.5 across, +oy down;
// the Joka's and the Sidelong's body art stands at +.5); `steal`: a full pool reuses its oldest tell (else the new one is not laid).
export const BEAST_TELL_KINDS = Object.freeze({
  unfolder: Object.freeze({ cap: 24, life: 12, oy: .6, steal: false, kinds: Object.freeze({
    cross: T_("cells", "heavy"), arc: T_("sector", "blow"), hand: T_("capsule", "blow"), square: T_("lane", "blow"), cage: T_("lane", "heavy"), grid: T_("lane", "zone"), line: T_("capsule", "blow") }) }),
  belfry: Object.freeze({ cap: 12, life: 12, oy: .6, steal: false, kinds: Object.freeze({
    toll: T_("circle", "blow"), shadow: T_("circle", "heavy"), lane: T_("capsule", "blow"), inhale: T_("circle", "force"), door: T_("circle", "blow"), flail: T_("ring", "heavy"), stone: T_("circle", "blow") }) }),
  gnomon: Object.freeze({ cap: 26, life: 12, oy: .6, steal: false, kinds: Object.freeze({
    bite: T_("circle", "heavy"), disc: T_("circle", "blow"), hole: T_("circle", "safe"), line: T_("lane", "heavy"), tollWarn: T_("ring", "blow"), toll: T_("band", "blow"), hand: T_("circle", "heavy"),
    zone: T_("circle", "blow"), beam: T_("lane", "blow"), fuse: T_("circle", "blow"), bot: T_("circle", "blow") }) }),
  lodestarKeel: Object.freeze({ cap: 24, life: 12, oy: .6, steal: false, kinds: Object.freeze({
    pull: T_("circle", "blow"), clamp: T_("circle", "blow"), lane: T_("lane", "blow"), spot: T_("circle", "heavy"), shadow: T_("circle", "heavy"), hop: T_("circle", "blow"), hopRing: T_("ring", "blow"),
    rocket: T_("circle", "blow"), lance: T_("lane", "blow"), flyLine: T_("lane", "blow"), seed: T_("lane", "blow") }) }),
  errata: Object.freeze({ cap: 10, life: 12, oy: .6, steal: false, kinds: Object.freeze({
    cone: T_("sector", "blow"), gaze: T_("sector", "status"), ring: T_("sector", "blow"), collapse: T_("circle", "heavy"), whirl: T_("circle", "blow"), leaf: T_("circle", "blow"), paste: T_("lane", "blow"),
    arc: T_("sector", "blow"), lane: T_("lane", "blow") }) }),
  stormwheel: Object.freeze({ cap: 18, life: 12, oy: .6, steal: false, kinds: Object.freeze({
    crackle: T_("circle", "heavy"), hail: T_("circle", "blow"), arrow: T_("lane", "force", true), funnel: T_("circle", "heavy"), cage: T_("circle", "blow"), whirl: T_("circle", "blow"), kindle: T_("circle", "blow"),
    lane: T_("lane", "blow"), cbolt: T_("circle", "blow") }) }),
  sidelong: Object.freeze({ cap: 6, life: 10, oy: .5, steal: false, kinds: Object.freeze({
    lane: T_("capsule", "blow"), band: T_("lane", "heavy"), ring: T_("circle", "blow") }) }),
  kaiju: Object.freeze({ cap: 12, life: 8, oy: .5, steal: true, kinds: Object.freeze({
    sector: T_("sector", "blow"), edge: T_("capsule", "blow"), lane: T_("capsule", "heavy"), slash: T_("lane", "blow"), cone: T_("sector", "blow"), reach: T_("circle", "blow"), ring: T_("circle", "heavy"),
    shock: T_("ring", "blow"), arc: T_("sector", "blow"), aim: T_("circle", "zone"), zap: T_("circle", "blow") }) }),
  // The Rendhorn (2026-12-31; rendhorn.ts): its fists' arcs and circles, the wave's reach, its sword's cuts, its lanes (the charge, the
  // flight, the Rend's rush), the slam's spot and fissure, the rent under her (the Rend's grab) and the burning fist's target; and the ring
  // round a shifting beast (it or the Questing Beast becoming the other: rendhorn-hooks.ts), laid in the shift's own pool (e.rhShiftFx).
  // Its storm form's bolts (rendhorn.ts REND_STORM, 2027-01-02): `bolt` each Skyfall triple's, Storm Slash's and Black Rain's circle,
  // `skyBolt` the Skyfall's one great bolt; both in the storm style (BEAST_TELLS.kindStyle.storm). At most 14 are marked at once (a Storm
  // Slash's four rows), so the pool is 20 (it reuses its oldest when full: a full one would silently lose a bolt).
  // Dormant (rendhorn.ts REND_TEMPERED_MOVES: potential moves for a tempered Rendhorn, in no kit): the volley's circles, the Red Storm's
  // ground (a zone) and its bolts, the Thunder Cleave's cut and its bands (the Red Bolt's circle is `bolt`).
  rendhorn: Object.freeze({ cap: 20, life: 10, oy: .6, steal: true, kinds: Object.freeze({
    arc: T_("sector", "blow"), circle: T_("circle", "blow"), wave: T_("circle", "zone"), cleave: T_("sector", "heavy"), lane: T_("capsule", "heavy"),
    slam: T_("circle", "heavy"), fissure: T_("lane", "blow"), rent: T_("circle", "heavy"), fist: T_("circle", "heavy"),
    shift: T_("circle", "heavy") /* the shift between it and the Questing Beast (rendhorn.ts BEAST_SHIFT): the ring that heaves as the new form stands */,
    bolt: T_("circle", "blow", false, "storm"), skyBolt: T_("circle", "heavy", false, "storm"),
    volley: T_("circle", "blow"), storm: T_("circle", "zone"), sbolt: T_("circle", "blow"), tcut: T_("sector", "heavy"), twave: T_("sector", "blow") }) }),
  // The Elderthorn (2027-01-01; elderthorn.ts): Root Passage's rising ring, the brambles' lanes, the grove's bursts and fruit landings,
  // each bomblet's pop circle (riding with it), the swarm's cloud, the whip's sweep and lash, each tangle's head (riding with it), each
  // detonation blast, the cage's closing wall and its tendrils, autumn's gusts (a push), winter's frost (a harmless slow) and spring's
  // eruptions.
  elderthorn: Object.freeze({ cap: 32, life: 12, oy: .5, steal: true, kinds: Object.freeze({
    emerge: T_("circle", "heavy"), bramble: T_("lane", "blow"), tree: T_("circle", "blow"), fruit: T_("circle", "blow"), seed: T_("circle", "blow"),
    swarm: T_("circle", "blow"), sweep: T_("sector", "blow"), lash: T_("capsule", "heavy"), tangle: T_("circle", "blow"), blast: T_("circle", "blow"),
    cage: T_("ring", "blow"), tendril: T_("capsule", "blow"), gust: T_("lane", "force", true), frost: T_("circle", "status"), bloom: T_("circle", "blow") }) }),
  // Stage 2 (2027-01-01). The Aeromantle (octopus-moves.ts): its moves' own warnings are its pack telegraph (`pack.tele`, drawn as tells
  // by tells-minor.ts with the shape hints it gives); this pool holds the rest: each Rising Arm's and ink drop's circle (their hazards'
  // warning), the Maelstrom's stinging eye, the hatch drop's landing.
  octopus: Object.freeze({ cap: 14, life: 12, oy: .6, steal: true, kinds: Object.freeze({
    rise: T_("circle", "blow"), rain: T_("circle", "blow"), eye: T_("circle", "blow"), hatch: T_("circle", "heavy") }) }),
  // Thunderbelly (sky-whale-moves.ts): the strafe's and the swoop's capsules, every rocket's and bomb's ring (its `src` the move; a
  // heavy one laid `heavy`), the homing lock's reticle (where the rockets are aimed: a zone), the Hushfall's great ring.
  skyWhale: Object.freeze({ cap: 28, life: 12, oy: .6, steal: false, kinds: Object.freeze({
    lane: T_("capsule", "blow"), ring: T_("circle", "blow"), great: T_("circle", "heavy"), lock: T_("circle", "zone") }) }),
  // Lumenlynx (lumen-lynx-moves.ts): the rake's arc (where its lunge takes it), the rings (pounce, quills, the eruption, Starfall), the
  // afterimages' capsules, the gaze's two beams, the breath's and the drill's capsules, and each Starfall meteor's spot.
  lumenLynx: Object.freeze({ cap: 18, life: 12, oy: .72 /* its art's ground point (lumen-lynx-render.ts) */, steal: false, kinds: Object.freeze({
    arc: T_("sector", "blow"), ring: T_("circle", "blow"), lane: T_("capsule", "blow"), beam: T_("capsule", "blow"), breath: T_("capsule", "heavy"), drill: T_("capsule", "heavy"),
    meteor: T_("circle", "blow") }) }),
  // The lemurs (lemur-moves.ts; the pool e.lemurFx.tells: e.lemurFx.marks keeps what is no warning, a toss's arc and a reform's ring):
  // the berries' lanes, the leaves' fan, the spray's push, the snowball's ring, the boulder's path, the canopy drop's and the pile-on's
  // rings, the limb throw's and the tail spear's lanes, the Puppet Burst's ring; the rolling boulder's path. Its slap's arc and pounce's circle are its pack
  // telegraph (tells-minor.ts).
  lemur: Object.freeze({ cap: 8, life: 12, oy: .72 /* its art's ground point (lemur-render.ts) */, steal: true, kinds: Object.freeze({
    lane: T_("capsule", "blow"), cone: T_("sector", "blow"), spray: T_("sector", "force", true), snow: T_("circle", "blow"), ball: T_("capsule", "heavy"), drop: T_("circle", "heavy"),
    pile: T_("circle", "heavy"), throw: T_("capsule", "blow"), burst: T_("circle", "blow"), spear: T_("capsule", "heavy"),
    roll: T_("capsule", "heavy") /* the boulder's path while it rolls: the live blow, not a lead */ }) }),
  // The Foundry Bailiffs and their sentry (bruiser-moves.ts): each round's line of fire, the empowered ones' charged core and rocket
  // bursts, the Arc Link's lines, the Grave Quake's rings, a grenade's landing; their blades' arcs, lanes and circles are their pack
  // telegraph (tells-minor.ts).
  bruiser: Object.freeze({ cap: 10, life: 12, oy: .6, steal: true, kinds: Object.freeze({
    fire: T_("capsule", "blow"), orb: T_("capsule", "heavy"), rush: T_("capsule", "blow"), line: T_("capsule", "heavy"), quake: T_("circle", "blow"), nade: T_("circle", "blow") }) }),
  // Every ordinary monster and every pack boss (tells-minor.ts): its `pack.tele` read as one tell (or a few: tendrils), and a legacy
  // creature's melee wind-up; the severity is given as it is laid (minor; a boss's blow; a big blow heavy). A scratch pool, never saved.
  pack: Object.freeze({ cap: 6, life: 12, oy: .6, steal: true, kinds: Object.freeze({
    arc: T_("sector", "minor"), circle: T_("circle", "minor"), annulus: T_("ring", "minor"), lane: T_("lane", "minor"), capsule: T_("capsule", "minor"), reach: T_("circle", "zone"),
    pull: T_("circle", "force"), push: T_("circle", "force", true) }) }),
});

// ---------------------------------------------------------------- the record and the pool
export const freshTell = () => ({ on: false, tv: BEAST_TELLS.version, kind: "", shape: "", sev: "", x: 0, y: 0, a: 0, span: 0, r: 0, r0: 0, len: 0, from: 0, half: 0, clip: 0, cells: null,
  warn: 0, total: 0, t: 0, n: 0, h: -1, inner: false, net: 0, src: "" });
export function tellPool(n) { const a = new Array(n); for (let i = 0; i < n; i++) a[i] = freshTell(); return a; }
// Whether `pool` is a current tell pool of `n` (a saved pool of an older shape or size is not).
export function isTellPool(pool, n) { return Array.isArray(pool) && pool.length === n && pool[0]?.tv === BEAST_TELLS.version && pool[n - 1]?.tv === BEAST_TELLS.version; }
// The beast's pool on its effects record `Fx` (under `key`, "marks" for all eight), made again when it is not a current one.
export function ensureTells(Fx, beast, key = "marks") { const B = BEAST_TELL_KINDS[beast]; if (!isTellPool(Fx[key], B.cap)) Fx[key] = tellPool(B.cap); return Fx[key]; }
// Lay a tell of `kind` (its shape and severity from BEAST_TELL_KINDS[beast]) at (x, y): `o` gives its geometry and `warn` (its lead;
// `total` defaults to it), the owner's bookkeeping, and `sev` when the move gives its own (a heavy ring among rings). Returns its index, or -1 when the pool is full (or, for a `steal` beast, the
// oldest one's index, reused). An unknown kind is a programming error: it throws, so a test finds it.
export function layTell(pool, beast, kind, x, y, o) {
  const B = BEAST_TELL_KINDS[beast], K = B?.kinds[kind]; if (!K) throw new Error(`beast-tells: no ${beast} tell "${kind}"`);
  let i = -1, old = -1, ot = -1; for (let j = 0; j < pool.length; j++) { const q = pool[j]; if (!q.on) { i = j; break; } if (q.t > ot) { ot = q.t; old = j; } }
  if (i < 0) { if (!B.steal) return -1; i = old; }
  const q = pool[i]; q.on = true; q.kind = kind; q.shape = K.shape; q.sev = o.sev && TELL_SEV.includes(o.sev) ? o.sev : K.sev; q.x = x; q.y = y;
  q.a = o.a ?? 0; q.span = o.span ?? 0; q.r = o.r ?? 0; q.r0 = o.r0 ?? 0; q.len = o.len ?? 0; q.from = o.from ?? 0; q.half = o.half ?? 0; q.clip = o.clip ?? 0; q.cells = o.cells ?? null;
  q.warn = o.warn ?? 0; q.total = o.total ?? q.warn; q.t = 0; q.n = o.n ?? 0; q.h = o.h ?? -1; q.inner = !!o.inner; q.net = o.net ?? 0; q.src = o.src ?? ""; return i;
}
// Age every live tell: its lead counts down to 0 and holds; one older than its beast's `life` is dropped.
export function tickTells(pool, beast, dt) { const life = BEAST_TELL_KINDS[beast].life; for (const q of pool) { if (!q.on) continue; q.t += dt; if (q.warn > 0) q.warn = Math.max(0, q.warn - dt); if (q.t > life) q.on = false; } }
// Let go of every live tell, but those whose kind `keep` names (a falling stone's, a seed's: they outlive the move that laid them).
export function clearTells(pool, keep = null) { if (!Array.isArray(pool)) return; for (const q of pool) if (q.on && !(keep && keep.includes(q.kind))) q.on = false; }
// How far toward landing (0 when laid, 1 at impact and after).
export const tellProgress = (q) => q.total > 0 ? Math.max(0, Math.min(1, 1 - q.warn / q.total)) : 1;

// ---------------------------------------------------------------- the geometry (the contract's covering test; tests read it)
const TAU = Math.PI * 2;
const wrapA = (v) => { let d = (v + Math.PI) % TAU; if (d < 0) d += TAU; return d - Math.PI; };
// Whether (px, py) lies in tell `q` grown by `pad` (0: the drawn shape exactly).
export function tellCovers(q, px, py, pad = 0) {
  const dx = px - q.x, dy = py - q.y, d = Math.sqrt(dx * dx + dy * dy);
  switch (q.shape) {
    case "circle": return d <= q.r + pad;
    case "ring": return d <= q.r + pad && d >= q.r0 - pad;
    case "band": return Math.abs(d - q.r) <= q.half + pad;
    case "lane": case "capsule": { if (q.shape === "capsule" && q.clip > 0 && d > q.clip + pad) return false; const c = Math.cos(q.a), s = Math.sin(q.a), u = dx * c + dy * s, v = -dx * s + dy * c;
      if (q.shape === "lane") return u >= q.from - pad && u <= q.len + pad && Math.abs(v) <= q.half + pad;
      const uu = u < q.from ? q.from : u > q.len ? q.len : u; return Math.sqrt((u - uu) * (u - uu) + v * v) <= q.half + pad; }
    case "sector": { if (d > q.r + pad || d < q.r0 - pad) return false; if (d < 1e-6) return q.r0 <= pad; const off = Math.abs(wrapA(Math.atan2(dy, dx) - q.a)) - q.span; if (off <= 0) return true;
      return pad > 0 && d * Math.sin(Math.min(off, Math.PI / 2)) <= pad; }
    case "cells": { if (!Array.isArray(q.cells)) return false; const c = Math.cos(q.a), s = Math.sin(q.a), u = dx * c + dy * s, v = -dx * s + dy * c, h = q.r / 2 + pad;
      for (const cell of q.cells) if (Math.abs(u - cell[0] * q.r) <= h && Math.abs(v - cell[1] * q.r) <= h) return true; return false; }
  }
  return false;
}
