// The crocodiles' shared burrow (Tim, 2026-12-11): two lesser world beasts that take the ground for water. The Loamwake (mire-croc.ts),
// a living crocodile, swims through soft ground with only its eyes, snout and a ridge of scutes showing above a moving V-wake; the
// Augerjaw (iron-croc.ts), its engine-built counterpart, drills through it behind a spark wake and hovers on its folded tail. Both run
// on this module: which ground each may move under (CROC_GROUND), the burrow's states (under, rising, up, diving, stunned, flipped),
// the strikes that drive them (an eye hit under the ground surfaces it stunned; a charged hit flips the Loamwake onto its back or knocks
// the hovering Augerjaw down, opening a damage window; any other hit up top sends it under again), the pools both share (marked
// hazards, the collapsing tunnels, the wake, furrows, bursts, the laser), the grab both use (mash-out only), their basic moves, the
// spawner and the save record. Each crocodile's own moves, numbers and art live in its module; game.ts calls only croc-hooks.ts.
//
// The burrow (each kind's `burrow` row):
//   under  submerged: fast (`underSpeed`), only on ground its kind may move under (the Loamwake soft ground; the Augerjaw soft ground
//          and rock) or inside a patch of its own mud. Ground ahead it may not cross, or `maxUnder` s down, and it rises.
//   rise   `rise` s coming up (no move, no step).
//   up     on the surface: slower (`upSpeed`) and exposed. After `minUp` s, on ground it may go under, it dives when struck (after
//          `hitDive` s) or `maxUp` s up.
//   dive   `dive` s going under.
//   stun   surfaced by an eye hit: `stun` s it does nothing (hit it).
//   flip   the damage window: the Loamwake on its back (a charged hit to its head), the Augerjaw knocked down and stalled (a charged hit
//          to its thruster while it hovers or lands); blows land × `windowMult` (croc-hooks.ts crocLandHit) for `flip` s, then
//   right  `right` s getting up.
//
// Bounded for the phone: every pool is allocated once on the crocodile (e.crocFx, CROC_CAPS); nothing per frame. Every choice is hashed
// from stable ids (its id, its move count): no Math.random. A reload resumes no move (resetCrocRuntime): it is up, its hazards gone, a
// held Wayfarer let go on its next frame. Pure: imports random.ts only (types.ts, the pack and both crocodiles import it).
//
// The pose contract the art reads (never timing): e.crocState, e.crocPose (the move's pose or null), e.crocJaw (0 shut .. 1 wide),
// e.crocAir (tiles up: a breach's leap, a hover), e.crocFold (0 .. 1: the Augerjaw's tail folded under it), e.crocHeading { x, y },
// e.crocWalk (tiles walked: the gait), e.crocDisguise ("" | "log" | "rock" | "decoy"), e.crocRoll (radians: the death roll),
// e.crocFx (the pools; its clock drives the blinks and pulses).
import { hashSeed } from "./random.js?v=r1453-6861577b291f";

const TAU = Math.PI * 2;
export const MIRE_KIND = "mireCroc";
export const IRON_KIND = "ironCroc";
export const CROC_KINDS = Object.freeze([MIRE_KIND, IRON_KIND]);
export const isCroc = (e) => e?.kind === MIRE_KIND || e?.kind === IRON_KIND;
// The lesser world beasts: a section holds one family of them at most (the Land Crab is laid first, then the Loamwake, then the Augerjaw).
export const LESSER_BEASTS = Object.freeze(["landCrab", MIRE_KIND, IRON_KIND]);

// ---------------------------------------------------------------- the ground (Tim: "for the croc, the ground is water")
// Each tile is one of: soft (loam, sand, grass, moss, mud, bog, ash, shallows: the Loamwake swims it), rock (stone, crag, scree, glass,
// basalt, machine plating: only the Augerjaw's drill goes through), built (roads, trails, bridges, docks, courts, floors, stairs,
// platforms, and any built tile) and frozen (ice, snow, firn); neither swims built or frozen ground. None: walls, deep water, pits,
// lava. The kinds come from the world's own tile kinds (landscape.ts and its regions); a kind not named falls to its words, then soft.
export const CROC_GROUND = Object.freeze({
  soft: Object.freeze(["forestFloor", "jungleFloor", "craterFloor", "craterBowl", "rilleFloor", "moonDust", "regolith", "ejectaRay", "ash", "sleepMeadow", "sand", "beach", "rainLoam", "bogGround", "toxicBog",
    "shallows", "mireWater", "toxicMire", "jungleMire", "reedFen", "peatHag", "sinkSand", "slipDune", "wadiClay", "duneFace", "duneCrest", "duneRidge", "ergSand", "sporeLoam", "sporeBed", "alienMoss", "fernMoss",
    "orchidMoss", "cloudMoss", "karstMoss", "sensorMoss", "slipClay", "savannaGrass", "alpineGrass", "alpineMeadow", "fellGrass", "foothillGrass", "pillarGround", "cityGrass", "springFringe", "springMat"]),
  rock: Object.freeze(["glass", "ember", "mountainRock", "snowRock", "karstStone", "moraine", "screeSlope", "talusSlope", "fellCrag", "rangeRock", "crystalShale", "mareBasalt", "lunarRim", "craterRim", "cenoteRim",
    "mesaTop", "ribCrest", "stoneLitter", "marrowPlate", "marrowGutter", "porcelainPlate", "silverPlate", "sinewVein", "clinkerYard", "sinterRim", "ruleSlate", "ruleCell", "ruleNode", "dreamMarble"]),
  built: Object.freeze(["bridge", "dock", "castleCourt", "refuge", "sinterTerrace", "dreamStair", "arcFloor", "mountainTrail", "colTrail", "alienPlatform", "skyPlatform", "lianaBridge", "lianaSkyBridge", "skyBridge",
    "snowBridge", "canalBridge", "sinewBridge", "rilleBridge", "cloisterFloor", "cityFlags", "cityFloor", "cityCobble", "arcologyFloor", "vertebraWay", "battlement", "porcelainCourt", "porcelainTerrace"]),
  frozen: Object.freeze(["glacierIce", "snowField", "floeIce", "snowPeak", "sastrugiSnow", "lakeIce", "firn", "hummockIce", "blackIce", "ridgeIce", "bergIce", "nilasIce", "bergSnow", "rangeSnow", "summitSnow", "shadowIce"]),
  none: Object.freeze(["abyss", "lava", "ocean", "deepOcean", "lakeWater", "swampWater", "toxicWater", "river", "starVoid"]),
  // a kind named nowhere above: its words decide (built before frozen before rock), else soft
  builtWords: "road|trail|path|cobble|flag|court|wall|stair|bridge|dock|platform|battlement|causeway|pavement|paved|plank|deck",
  frozenWords: "ice|snow|firn|frost|frozen|glacier|serac|rime|permafrost|floe",
  rockWords: "stone|rock|crag|scree|talus|boulder|basalt|granite|slate|shale|marble|obsidian|plate|plating|metal|steel|iron",
  // a tile flagged as any of these is built ground, whatever its kind
  builtFlags: Object.freeze(["structure", "trail", "causeway", "wayglassPath", "bridgeOver", "courtyard", "greatBuilding", "buildingId", "pentagon", "road", "laneBridge", "build", "keep", "keepPart"]),
  frozenFlags: Object.freeze(["seaIce"]),
});
let GROUND = null;
function groundSets() {
  if (GROUND) return GROUND; const G = CROC_GROUND;
  GROUND = { soft: new Set(G.soft), rock: new Set(G.rock), built: new Set(G.built), frozen: new Set(G.frozen), none: new Set(G.none), bw: new RegExp(G.builtWords, "i"), fw: new RegExp(G.frozenWords, "i"), rw: new RegExp(G.rockWords, "i"), cache: new Map() };
  return GROUND;
}
// The class of a tile: "soft" | "rock" | "built" | "frozen" | "none".
export function crocGround(t) {
  if (!t || t.blocked || t.pit || t.chasm || t.water || t.magma) return "none";
  const S = groundSets(); for (const f of CROC_GROUND.builtFlags) if (t[f]) return "built"; for (const f of CROC_GROUND.frozenFlags) if (t[f]) return "frozen";
  const k = String(t.kind || ""); let c = S.cache.get(k); if (c) return c;
  c = S.none.has(k) ? "none" : S.soft.has(k) ? "soft" : S.built.has(k) ? "built" : S.frozen.has(k) ? "frozen" : S.rock.has(k) ? "rock" : S.bw.test(k) ? "built" : S.fw.test(k) ? "frozen" : S.rw.test(k) ? "rock" : "soft";
  if (S.cache.size < 512) S.cache.set(k, c); return c;
}
// The kinds of ground a crocodile of `kind` may move under (its table's `burrow.ground`).
const SPECS = {};
export function registerCroc(kind, spec) { SPECS[kind] = spec; }
export const crocSpec = (e) => SPECS[e?.kind] || null;
const groundOf = (kind) => SPECS[kind]?.table?.burrow?.ground || ["soft"];
export const crocMayBurrow = (kind, t) => groundOf(kind).includes(crocGround(t));
// Whether a crocodile of `kind` standing at (x, y) has only ground it may move under beneath its footprint (the footprint game.ts
// footprintOpen uses, as the Land Crab's); its own mud counts (`mud`: its pools, or null).
export function crocBurrowAt(map, width, x, y, kind, mud = null) {
  const tiles = map?.tiles; if (!tiles || !Number.isFinite(x) || !Number.isFinite(y)) return false;
  if (mud && inMud(mud, x, y)) return true;
  const height = tiles.length / width, x0 = Math.floor(x + .24), x1 = Math.floor(x + .76 - 1e-6), y0 = Math.floor(y + .5), y1 = Math.floor(y + .88 - 1e-6);
  for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) { if (tx < 0 || ty < 0 || tx >= width || ty >= height) return false; if (!crocMayBurrow(kind, tiles[ty * width + tx])) return false; }
  return true;
}
function inMud(F, x, y) { for (const q of F.hz || []) if (q.on && q.kind === "mud" && q.warn <= 0 && Math.hypot(x - q.x, y - q.y) <= q.r) return true; return false; }
// The game's step test for a crocodile (game.ts move; the headless arena's too): under the ground only onto ground it may burrow.
export function crocStepOk(e, map, width, x, y) { return e.crocState !== "under" || crocBurrowAt(map, width, x, y, e.kind, e.crocFx); }

// ---------------------------------------------------------------- the shared helpers monster-pack.ts hands over
let K = null;
export function installCrocKit(kit) { K = kit; }
export const crocKit = () => K;
export const hyp = (x, y) => Math.sqrt(x * x + y * y);
export const wrapAngle = (a) => ((a % TAU) + TAU * 1.5) % TAU - Math.PI;
export const crocFrac = (key) => (hashSeed(key) % 1000) / 1000;
export function crocHeading(e) { const h = e.crocHeading; if (!h || !Number.isFinite(h.x) || !Number.isFinite(h.y) || !(h.x || h.y)) e.crocHeading = { x: e.facingX < 0 ? -1 : 1, y: 0 }; return e.crocHeading; }
export function crocFace(e, x, y) { const m = hyp(x, y); if (!(m > 1e-9)) return; const h = crocHeading(e); h.x = x / m; h.y = y / m; if (Math.abs(h.x) > .05) e.facingX = h.x >= 0 ? 1 : -1; }
export function crocTurn(e, x, y, rate, dt) { const h = crocHeading(e), cur = Math.atan2(h.y, h.x), diff = wrapAngle(Math.atan2(y - e.y, x - e.x) - cur), a = cur + Math.max(-rate * dt, Math.min(rate * dt, diff)); crocFace(e, Math.cos(a), Math.sin(a)); }
export const crocRadius = (e) => K ? K.bodyRadius(e) : Math.max(.28, Number(e?.bodyRadius) || .38);
const attacksOf = (e) => SPECS[e?.kind]?.attacks || {};
export const crocDmg = (e, id, share = 1) => Math.max(1, Math.ceil((K ? K.damageOf(e, id) : (Number(e.damage) || 1) * (attacksOf(e)[id]?.damage ?? 1)) * share));
export function crocHit(e, w, n, id, opts = null) { return !!w.hurt(e, n, opts ? { ...opts, source: id } : { source: id }); }
export function segDist(px, py, ax, ay, bx, by) { const vx = bx - ax, vy = by - ay, l = vx * vx + vy * vy || 1, t = Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / l)); return hyp(px - (ax + vx * t), py - (ay + vy * t)); }
export function laneDist(px, py, x, y, ux, uy, len) { const along = (px - x) * ux + (py - y) * uy; if (along < -.3 || along > len + .3) return Infinity; return Math.abs((px - x) * -uy + (py - y) * ux); }
// A step it may take: open, and under the ground only onto ground it may burrow (the world's own move decides the rest).
const stepOk = (e, w, x, y) => (!w.open || w.open(x, y)) && (e.crocState !== "under" || !w.crocBurrow || w.crocBurrow(e, x, y));
export function crocLurch(e, w, ux, uy, dist) { const n = Math.max(1, Math.ceil(dist / .25)); for (let i = 0; i < n; i++) { const dx = ux * dist / n, dy = uy * dist / n; if (!stepOk(e, w, e.x + dx, e.y + dy) || !w.move(e, dx, dy)) return false; } return true; }
// Whether it may go under where it stands (headless: everywhere unless the world says).
export const crocCanBurrowHere = (e, w) => !w.crocBurrow || w.crocBurrow(e, e.x, e.y);

// ---------------------------------------------------------------- the pools (one allocation, on first sight)
export const CROC_CAPS = Object.freeze({ hz: 10, cracks: 6, wake: 8, furrows: 8, bursts: 10 });
export const CROC_FX_VERSION = 1;
function pool(n, make) { const a = new Array(n); for (let i = 0; i < n; i++) a[i] = make(); return a; }
export function crocPools(e) {
  if (e.crocFx && e.crocFx.v === CROC_FX_VERSION && e.crocFx.beam) return e.crocFx;
  const C = CROC_CAPS;
  e.crocFx = {
    v: CROC_FX_VERSION, clock: 0, fight: 0, lx: Number(e.x) || 0, ly: Number(e.y) || 0, moving: 0, crackWalk: 0, wakeAt: 0, cracksLaid: 0, hp: Number(e.hp) || 0,
    // the strike the game reported this frame (croc-hooks.ts crocStruck), and when an eye hit last surfaced it
    struck: 0, charged: false, sx: 0, sy: 0, eyeAt: -1e9, diveAsk: false, hitAt: -1e9,
    // a marked hazard: kind "ring" (marked, then bursts once), "mud" (marked, then a patch of mud), "sink" (a funnel that pulls, the jaws
    // bursting up at its middle), "trap" (jaws buried open: the tongue sets it off), "column" (the thrust column under a hover),
    // "wave" (a shockwave running out), "lane" (a marked lane: drawn only, its move hits); `warn` s of its mark left, `t` its age after,
    // `life` how long it stands; `seq` the move it is of
    hz: pool(C.hz, () => ({ on: false, kind: "", x: 0, y: 0, r: 0, r2: 0, ax: 1, ay: 0, len: 0, w: 0, warn: 0, total: 0, t: 0, life: 0, dmg: 0, hit: false, tickAt: -1e9, seq: 0, src: "", armed: false, fuse: 0 })),
    // a collapsing tunnel: a crack laid along its route (`a` its line), quiet `delay` s, then marked `warn` s, then it caves in once
    cracks: pool(C.cracks, () => ({ on: false, x: 0, y: 0, a: 0, len: 0, t: 0, delay: 0, warn: 0, r: 0, dmg: 0, down: false })),
    // its wake: where its snout passed under the ground (drawn only)
    wake: pool(C.wake, () => ({ on: false, x: 0, y: 0, a: 0, t: 0, life: 0 })),
    // a furrow gouged by the death roll or the drill (drawn only)
    furrows: pool(C.furrows, () => ({ on: false, x: 0, y: 0, a: 0, t: 0, life: 0 })),
    // drawn only: 0 an impact, 1 earth thrown up, 2 sparks, 3 mud, 4 a blast
    bursts: pool(C.bursts, () => ({ on: false, x: 0, y: 0, r: 0, t: 0, total: 0, kind: 0 })),
    // the Augerjaw's laser: from its eyes (x, y), marked `warn` s across the wedge a0 .. a1, then swept over `sweep` s; `a` the beam now
    beam: { on: false, x: 0, y: 0, a0: 0, a1: 0, a: 0, len: 0, w: 0, warn: 0, total: 0, t: 0, sweep: 0, hit: false, dmg: 0, seq: 0 },
  };
  return e.crocFx;
}
export function crocTake(list) { for (let i = 0; i < list.length; i++) if (!list[i].on) return list[i]; return null; }
export function crocLive(e, kind, sub = null) { const L = e?.crocFx?.[kind]; if (!Array.isArray(L)) return 0; let n = 0; for (let i = 0; i < L.length; i++) if (L[i].on && (!sub || L[i].kind === sub)) n++; return n; }
export function clearCrocPools(e) { const F = e.crocFx; if (!F) return; for (const k of ["hz", "cracks", "wake", "furrows", "bursts"]) for (const q of F[k] || []) q.on = false; F.beam.on = false; }
export function crocBurst(e, x, y, r, kind, total = .45) { const q = crocTake(crocPools(e).bursts); if (!q) return; q.on = true; q.x = x; q.y = y; q.r = r; q.t = 0; q.total = total; q.kind = kind; }
// A marked hazard (or null when its pool is full: the move goes without it).
export function crocHazard(e, kind, x, y, o = {}) { const q = crocTake(crocPools(e).hz); if (!q) return null; Object.assign(q, { on: true, kind, x, y, r: 0, r2: 0, ax: 1, ay: 0, len: 0, w: 0, warn: 0, total: 0, t: 0, life: 0, dmg: 0, hit: false, tickAt: -1e9, seq: 0, src: "", armed: false, fuse: 0 }, o); if (!q.total) q.total = q.warn; return q; }
export function crocFurrow(e, x, y, a, life = 2.4) { const F = crocPools(e), q = crocTake(F.furrows) || F.furrows[(F.cracksLaid + Math.floor(F.clock * 10)) % F.furrows.length]; q.on = true; q.x = x; q.y = y; q.a = a; q.t = 0; q.life = life; }

// ---------------------------------------------------------------- the pose contract's resting values; a reload
export const crocPoseDefaults = () => ({ crocState: "up", crocT: 0, crocPose: null, crocJaw: 0, crocAir: 0, crocFold: 0, crocWalk: 0, crocDisguise: "", crocRoll: 0, crocHolding: false, crocGrabLeft: 0, crocGrabTotal: 0, crocMash: 0, crocLift: 0 });
export function resetCrocRuntime(e) {
  const walk = Number(e.crocWalk) || 0; Object.assign(e, crocPoseDefaults(), { crocWalk: walk }); clearCrocPools(e);
  if (e.crocFx) { const F = e.crocFx; F.lx = Number(e.x) || 0; F.ly = Number(e.y) || 0; F.struck = 0; F.charged = false; F.diveAsk = false; F.hp = Number(e.hp) || 0; F.eyeAt = -1e9; }
  e.untargetable = false; restoreSpeed(e); return e;
}
function restoreSpeed(e) { if (Number(e.crocBaseSpeed) > 0) e.speedMultiplier = e.crocBaseSpeed; }
export function crocSetState(e, state) { e.crocState = state; e.crocT = 0; }
// The pose a move sets (its jaw too).
export function crocPose(e, name, jaw = e.crocJaw) { e.crocPose = name; e.crocJaw = jaw; }

// ---------------------------------------------------------------- the strike (croc-hooks.ts crocStruck): what the game reports
// A blow landed: `charged` (a charged release: the Moon Phase, a weapon art, a charged punch, the Carbine's beam, a heavy horn), from
// (x, y) (where the Wayfarer stood). Its frame reads it (crocReact). Pure: no damage here.
export function crocStruck(e, charged, x, y) { const F = crocPools(e); F.struck++; F.charged = F.charged || !!charged; F.sx = Number(x) || 0; F.sy = Number(y) || 0; F.hp = Number(e.hp) || 0; }
// Whether (x, y) is before its head (the snout, the eyes): within the kind's `headArc` either side of its heading.
export function crocHeadOn(e, x, y) { const T = SPECS[e.kind]?.table?.burrow, h = crocHeading(e), dx = x - e.x, dy = y - e.y, m = hyp(dx, dy); if (!(m > 1e-6)) return true; return (dx * h.x + dy * h.y) / m >= Math.cos(T?.headArc ?? 1.1); }
// The extra a blow takes in its damage window (the game's blow `actual` × (windowMult - 1)); 0 outside it.
export function crocWindowExtra(e, actual) { if (e?.crocState !== "flip" || !(actual > 0)) return 0; const T = SPECS[e.kind]?.table?.burrow; return Math.max(0, Math.round(actual * ((T?.windowMult ?? 1) - 1))); }

// ---------------------------------------------------------------- every frame (before the shared brain)
// Its pools, the strike, the burrow's clocks, the grab's guard, its speed. True when its frame is spent.
export function crocFrame(e, s, w) {
  if (!(w.dt > 0)) return false;
  const spec = SPECS[e.kind]; if (!spec) return false;
  const F = crocPools(e), holding = !!(s && spec.grabs.includes(s.attack) && s.data?.caught && !s.data.done);
  if (w.held?.(e) && (!holding || e.dead || !(w.player.hp > 0))) crocLetGo(e, s, w); // never held without its grab
  else if (holding && w.held && !w.held(e)) crocLetGo(e, s, w); // and no grab without its hold (she fell, the game let her go): its blows stop
  if (e.dead) { if (e.crocHolding) crocLetGo(e, s, w); clearCrocPools(e); e.crocJaw = 0; e.crocAir = 0; e.untargetable = false; F.clock += w.dt; return true; }
  if (!holding && e.crocHolding) e.crocHolding = false;
  if (!e.crocHeading) crocFace(e, w.player.x - e.x, w.player.y - e.y);
  F.clock += w.dt; if (e.aggro) F.fight += w.dt; e.crocT = (Number(e.crocT) || 0) + w.dt;
  // a blow the game did not report (a hit outside landHit): an uncharged strike from where she stands
  const hp = Number(e.hp) || 0; if (hp < F.hp - 1e-9 && !F.struck) crocStruck(e, false, w.player.x, w.player.y); F.hp = hp;
  if (F.struck) { crocReact(e, s, w, F, spec); F.struck = 0; F.charged = false; }
  tickWalk(e, w, F, spec); tickPools(e, w, F, spec);
  const B = spec.table.burrow;
  if (e.crocState === "rise" && e.crocT >= B.rise) crocSetState(e, "up");
  else if (e.crocState === "dive" && e.crocT >= B.dive) crocSetState(e, "under");
  else if (e.crocState === "stun" && e.crocT >= B.stun) crocSetState(e, "up");
  else if (e.crocState === "flip" && e.crocT >= B.flip) { crocSetState(e, "right"); crocBurst(e, e.x, e.y, .9, 1, .4); }
  else if (e.crocState === "right" && e.crocT >= B.right) crocSetState(e, "up");
  if (!(Number(e.crocBaseSpeed) > 0)) e.crocBaseSpeed = Number(e.speedMultiplier) > 0 ? Number(e.speedMultiplier) : 1; // (untuned: its own speed, once; never compounded)
  const base = e.crocBaseSpeed, muddy = inMud(F, e.x, e.y) ? B.mudSpeed : 1;
  e.speedMultiplier = base * (e.crocState === "under" ? B.underSpeed * muddy : B.upSpeed);
  return false;
}
// A strike: under the ground it surfaces stunned (an eye hit; charged, the Loamwake comes up on its back); in a disguise it is startled;
// hovering or landing, a charged hit to its thruster knocks the Augerjaw down; up top, a charged hit to the Loamwake's head flips it,
// and any other blow sends it under again (crocTick, when it can).
function crocReact(e, s, w, F, spec) {
  const B = spec.table.burrow, st = e.crocState, a = s?.attack, charged = F.charged; F.hitAt = F.clock;
  if (st === "flip" || st === "right" || st === "stun" || st === "rise") return;
  if (a && spec.disguises?.includes(a) && s.data && !s.data.sprung) { endIt(e, s, w); crocSetState(e, "stun"); e.crocDisguise = ""; crocBurst(e, e.x, e.y, .8, 1, .4); w.say?.(spec.table.text.startled); return; }
  if (a && spec.windowOn && spec.windowOn(e, s) && charged) { endIt(e, s, w); knockDown(e, w, spec); return; }
  if (st === "under" || st === "dive") {
    if (F.clock - F.eyeAt < B.eyeGap) return; F.eyeAt = F.clock; endIt(e, s, w);
    if (charged && B.flipFromEye) { knockDown(e, w, spec); return; }
    crocSetState(e, "stun"); crocBurst(e, e.x, e.y, 1, 1, .45); w.shake?.(.06, .12); w.say?.(spec.table.text.surfaced); return;
  }
  if (st === "up" && charged && B.flipFromHead && crocHeadOn(e, F.sx, F.sy) && !(a && s.data?.caught)) { endIt(e, s, w); knockDown(e, w, spec); return; }
  if (st === "up") F.diveAsk = true;
}
function endIt(e, s, w) { if (s?.attack) { if (s.data?.caught) crocLetGo(e, s, w); K?.endAttack(e, s); } crocEndAttack(e, s); }
function knockDown(e, w, spec) { crocSetState(e, "flip"); e.crocAir = 0; e.crocFold = 0; e.crocDisguise = ""; crocBurst(e, e.x, e.y, 1.1, spec.table.burrow.flipBurst ?? 1, .5); w.shake?.(.12, .2); w.say?.(spec.table.text.flipped); }
// Its walk: the gait, and under the ground its wake and the cracks of its tunnels.
function tickWalk(e, w, F, spec) {
  const moved = hyp(e.x - F.lx, e.y - F.ly); F.lx = e.x; F.ly = e.y; F.moving = moved;
  if (!(moved > 1e-6 && moved < 2)) return; e.crocWalk = (Number(e.crocWalk) || 0) + moved;
  if (e.crocState !== "under") return;
  const T = spec.table, h = crocHeading(e);
  if (F.clock - F.wakeAt >= T.wake.every) { F.wakeAt = F.clock; const q = crocTake(F.wake) || oldest(F.wake); q.on = true; q.x = e.x + h.x * crocRadius(e); q.y = e.y + h.y * crocRadius(e); q.a = Math.atan2(h.y, h.x); q.t = 0; q.life = T.wake.life; }
  F.crackWalk += moved; const Cr = T.crack;
  if (Cr && F.crackWalk >= Cr.every) { F.crackWalk = 0;
    const cap = Math.min(CROC_CAPS.cracks, Cr.base + Math.floor(F.fight / Cr.grow)); if (crocLive(e, "cracks") >= cap) return;
    const q = crocTake(F.cracks); if (!q) return; const n = F.cracksLaid++;
    Object.assign(q, { on: true, x: e.x, y: e.y, a: Math.atan2(h.y, h.x) + (crocFrac(`${e.id}:croc-crack-a:${n}`) - .5) * .6, len: Cr.len, t: 0, delay: Cr.delay[0] + crocFrac(`${e.id}:croc-crack:${n}`) * (Cr.delay[1] - Cr.delay[0]), warn: Cr.warn, r: Cr.r, dmg: crocDmg(e, spec.crackMove, Cr.share), down: false }); }
}
function oldest(list) { let q = list[0]; for (const z of list) if (z.t > q.t) q = z; return q; }
function tickPools(e, w, F, spec) {
  const dt = w.dt, p = w.player, alive = p.hp > 0, T = spec.table;
  for (const q of F.wake) { if (!q.on) continue; q.t += dt; if (q.t >= q.life) q.on = false; }
  for (const q of F.furrows) { if (!q.on) continue; q.t += dt; if (q.t >= q.life) q.on = false; }
  for (const q of F.bursts) { if (!q.on) continue; q.t += dt; if (q.t >= q.total) q.on = false; }
  // the collapsing tunnels: quiet, then marked a beat, then caving in once
  for (const q of F.cracks) { if (!q.on) continue; q.t += dt;
    if (!q.down && q.t >= q.delay + q.warn) { q.down = true; crocBurst(e, q.x, q.y, q.r, 1, .55); if (alive && hyp(p.x - q.x, p.y - q.y) <= q.r + .2) crocHit(e, w, q.dmg, spec.crackMove); }
    if (q.down && q.t >= q.delay + q.warn + .6) q.on = false; }
  for (const q of F.hz) { if (!q.on) continue;
    if (q.warn > 0) { q.warn -= dt; if (q.warn > 0) continue; q.warn = 0; q.t = 0; onArm(e, w, q, spec); continue; }
    q.t += dt; const d = hyp(p.x - q.x, p.y - q.y);
    if (q.kind === "ring") { q.on = false; continue; } // (bursts on arming)
    if (q.kind === "mud") { if (alive && d <= q.r) w.slow?.(T.mud.slow, .3); if (q.t >= q.life) q.on = false; continue; }
    if (q.kind === "wave") { const front = q.t * T.wave.speed; if (!q.hit && alive && Math.abs(d - front) <= T.wave.width) { q.hit = true; crocHit(e, w, q.dmg, q.src); } if (front > q.r) q.on = false; continue; }
    if (q.kind === "column") { q.x = e.x; q.y = e.y; if (alive && d <= q.r + .2 && F.clock - q.tickAt >= T.hover.column.tick) { q.tickAt = F.clock; if (crocHit(e, w, q.dmg, q.src)) crocBurst(e, p.x, p.y, .4, 2, .25); } if (q.t >= q.life) q.on = false; continue; }
    if (q.kind === "sink") { const S = T.sinkhole; if (alive && d <= q.r && d > .15) w.pull?.(q, S.pull * dt, q.r);
      if (!q.hit && q.t >= q.life) { q.hit = true; crocBurst(e, q.x, q.y, q.r2, 1, .5); w.shake?.(.12, .2); if (alive && d <= q.r2 + .2) crocHit(e, w, q.dmg, q.src); q.on = false; } continue; }
    if (q.kind === "trap") { const Tr = T.trap; if (!q.armed && alive && d <= q.r2 + .15) { q.armed = true; q.fuse = Tr.beat; }
      if (q.armed) { q.fuse -= dt; if (q.fuse <= 0) { crocBurst(e, q.x, q.y, q.r, 1, .45); w.shake?.(.12, .2); if (alive && d <= q.r + .2) crocHit(e, w, q.dmg, q.src); q.hit = true; q.on = false; } }
      else if (q.t >= q.life) q.on = false; continue; }
    if (q.kind === "lane") { if (q.t >= q.life) q.on = false; continue; }
    if (q.t >= (q.life || 0)) q.on = false; }
  tickBeam(e, w, F);
}
// A hazard's mark runs out: a ring bursts (once), the others come live.
function onArm(e, w, q, spec) {
  const p = w.player;
  if (q.kind === "ring") { crocBurst(e, q.x, q.y, q.r, q.src && spec.table.blast?.includes(q.src) ? 4 : 1, .45); if (p.hp > 0 && hyp(p.x - q.x, p.y - q.y) <= q.r + .2) crocHit(e, w, q.dmg, q.src); q.on = false; return; }
  if (q.kind === "mud") crocBurst(e, q.x, q.y, q.r, 3, .5);
}
// The laser: marked across its wedge, then the beam sweeps it once; it hurts once if it passes over her.
function tickBeam(e, w, F) {
  const b = F.beam; if (!b.on) return; const p = w.player, dt = w.dt;
  if (b.warn > 0) { b.warn -= dt; b.a = b.a0; return; }
  b.t += dt; const u = Math.min(1, b.t / b.sweep), a = b.a0 + (b.a1 - b.a0) * u; b.a = a;
  if (!b.hit && p.hp > 0 && segDist(p.x, p.y, b.x, b.y, b.x + Math.cos(a) * b.len, b.y + Math.sin(a) * b.len) <= b.w + .2) { b.hit = true; if (crocHit(e, w, b.dmg, "ironLaser")) crocBurst(e, p.x, p.y, .5, 2, .3); }
  if (u >= 1) b.on = false;
}
// Lay a laser: from its eyes, centred on (tx, ty), across `spread` radians (its turn hashed), marked `warn` s.
export function crocLaser(e, w, tx, ty, L, seq, dmg) {
  const F = crocPools(e), b = F.beam, h = crocHeading(e), r = crocRadius(e), x = e.x + h.x * r, y = e.y + h.y * r, mid = Math.atan2(ty - y, tx - x), dir = hashSeed(`${e.id}:croc-laser:${seq}`) % 2 ? 1 : -1;
  const len = K ? K.rayLength(w, { x, y }, { x: Math.cos(mid), y: Math.sin(mid) }, L.len) : L.len;
  Object.assign(b, { on: true, x, y, a0: mid - dir * L.spread / 2, a1: mid + dir * L.spread / 2, a: mid - dir * L.spread / 2, len: Math.max(L.len * .6, len), w: L.width, warn: L.warn, total: L.warn, t: 0, sweep: L.sweep, hit: false, dmg, seq });
  return b;
}

// ---------------------------------------------------------------- the grab (both: mash-out only, no prompt)
// Its hold: `e.crocGrabLeft` s left of `e.crocGrabTotal`; each attack or dodge press the game counts while she is held (croc-hooks.ts
// crocGrabInput, into `e.crocMash`) takes `G.mash` s off, down to `G.floor`. It always lets go: on its death, her fall, a reload (the
// frame's guard) or the hold's end.
export function crocGrabStart(e, seconds) { e.crocGrabLeft = seconds; e.crocGrabTotal = seconds; e.crocMash = 0; e.crocHolding = true; }
export function crocGrabTick(e, dt, G) {
  const n = Math.max(0, Math.floor(Number(e.crocMash) || 0)); e.crocMash = 0; let left = Number(e.crocGrabLeft) || 0;
  if (n > 0) left = Math.max(Math.min(left, G.floor), left - n * G.mash);
  e.crocGrabLeft = left = Math.max(0, left - Math.max(0, Number(dt) || 0)); return left;
}
export function crocLetGo(e, s, w, push = 0) {
  w.release?.(e); if (s?.data) s.data.done = true;
  if (push > 0 && w.player.hp > 0) { const p = w.player, dx = p.x - e.x, dy = p.y - e.y, m = hyp(dx, dy) || 1; w.throwPlayer?.(e, { x: dx / m, y: dy / m }, push); }
  e.crocHolding = false; e.crocGrabLeft = 0; e.crocMash = 0; e.crocLift = 0; e.crocRoll = 0;
}
export const crocGrabHold = (G) => G.lift + G.ticks * G.every + .05;
// The grab, shared: a marked lane before its jaws; the jaws shoot out over `lunge` s; caught, she is held `lift` s, then struck `ticks`
// times `every` s apart (`share` each); `style` "roll" (the Loamwake rolls along its heading, `roll` tiles, gouging furrows: the death
// roll) or "press" (the Augerjaw lifts her and drives its drill in). Then let go: `end` share and knocked down `knock` s. Mashed free before
// the last blow, she slips out (no end blow).
export function crocGrabBegin(e, s, G, pose) {
  const d = s.data, r = crocRadius(e); crocFace(e, d.aim.x, d.aim.y); d.from = { x: e.x + d.aim.x * r * .6, y: e.y + d.aim.y * r * .6 }; d.caught = false; d.done = false; d.lunge = 0; d.n = 0; d.t = 0;
  s.windupTotal = s.t; s.tele = { type: "lane", aim: d.aim, length: G.reach + r * .6 + .3, width: G.width }; crocPose(e, pose, .9);
}
export function crocGrabRun(e, s, w, G, id, style, text) {
  const d = s.data, p = w.player, A = attacksOf(e)[id];
  if (s.phase === "windup") { if (s.t <= 0) { s.tele = null; crocPose(e, style === "roll" ? "rollLunge" : "clampLunge", 1); K.toPhase(s, "active", A.active); } return; }
  if (s.phase === "recover") { if (s.t <= 0) crocPose(e, null, 0); return; }
  if (!d.caught) {
    d.lunge += w.dt; const u = Math.min(1, d.lunge / G.lunge), tx = d.from.x + d.aim.x * G.reach * u, ty = d.from.y + d.aim.y * G.reach * u;
    if (p.hp > 0 && segDist(p.x, p.y, d.from.x, d.from.y, tx, ty) <= G.width && w.spinoHold?.(e, crocGrabHold(G) + G.guard)) { d.caught = true; d.t = 0; crocGrabStart(e, crocGrabHold(G)); crocPose(e, style === "roll" ? "roll" : "clamp", .25); w.say?.(text.grab); w.shake?.(.1, .15); return; }
    if (d.lunge > G.lunge + .1) { crocPose(e, null, 0); K.toPhase(s, "recover", A.recover + G.whiff); }
    return; }
  if (d.done) { if (s.phase === "active") K.toPhase(s, "recover", A.recover); return; }
  if (!(p.hp > 0)) { crocLetGo(e, s, w); K.toPhase(s, "recover", A.recover); return; }
  d.t += w.dt; const h = crocHeading(e), r = crocRadius(e), left = crocGrabTick(e, w.dt, G);
  if (style === "roll") { // the death roll: it rolls along its heading, carrying her, gouging a furrow
    if (d.t >= G.lift) { const step = G.roll / (G.ticks * G.every) * w.dt; crocLurch(e, w, h.x, h.y, step); e.crocRoll = (Number(e.crocRoll) || 0) + G.spin * w.dt; if ((d.t * 10 | 0) !== ((d.t - w.dt) * 10 | 0)) crocFurrow(e, e.x, e.y, Math.atan2(h.y, h.x)); }
    w.carry?.(e.x + h.x * (r + .35), e.y + h.y * (r + .35)); e.crocLift = 0;
  } else { w.carry?.(e.x + h.x * (r + .45), e.y + h.y * (r + .45)); e.crocLift = Math.min(1, d.t / G.lift); }
  if (d.t >= G.lift && d.n < G.ticks && d.t >= G.lift + d.n * G.every) { d.n++; crocHit(e, w, crocDmg(e, id, G.share), id, { piercing: true, grab: true }); crocBurst(e, p.x, p.y, .5, style === "roll" ? 1 : 2, .25); e.crocJaw = d.n % 2 ? .35 : .15; }
  if (!(left > 0) || s.t <= 0) {
    if (d.n < G.ticks) { crocLetGo(e, s, w, .8); w.say?.(text.slipped); crocPose(e, null, 0); K.toPhase(s, "recover", A.recover); return; } // mashed free: no end blow
    crocLetGo(e, s, w); crocHit(e, w, crocDmg(e, id, G.end), id, { piercing: true, grab: true }); w.stun?.(G.knock); w.shake?.(.12, .2); crocBurst(e, p.x, p.y, .8, 1, .4); w.say?.(text.thrown); crocPose(e, null, 0); K.toPhase(s, "recover", A.recover); }
}

// ---------------------------------------------------------------- the basic moves (both: a bite, a tail sweep, a short lunge)
// Bite: a circle `reach` before its snout, `r` round. Tail: an arc `radius` round behind it, `arc` degrees wide. Lunge: a lane `dist`
// long, `width` either side, run in `time` s, its body hitting once. Each marked from its wind-up.
export function crocBiteStart(e, s, B) { const d = s.data, h = crocHeading(e); crocFace(e, d.aim.x, d.aim.y); const f = crocRadius(e) + B.reach; d.spot = { x: e.x + h.x * f, y: e.y + h.y * f }; s.windupTotal = s.t; s.tele = { type: "circle", x: d.spot.x, y: d.spot.y, radius: B.r }; crocPose(e, "biteWind", .8); }
export function crocBiteRun(e, s, w, B, id) {
  const d = s.data, p = w.player, A = attacksOf(e)[id];
  if (s.phase === "windup") { if (s.t <= 0) { s.tele = null; crocPose(e, "bite", .05); if (p.hp > 0 && hyp(p.x - d.spot.x, p.y - d.spot.y) <= B.r + .15) crocHit(e, w, crocDmg(e, id), id); crocBurst(e, d.spot.x, d.spot.y, B.r * .8, 0, .25); K.toPhase(s, "active", A.active); } return; }
  if (s.phase === "active") { if (s.t <= 0) { crocPose(e, null, 0); K.toPhase(s, "recover", A.recover); } return; }
  if (s.t <= 0) crocPose(e, null, 0);
}
export function crocTailStart(e, s, B) { const d = s.data, h = crocHeading(e); d.side = hashSeed(`${e.id}:croc-tail:${s.seq}`) % 2 ? 1 : -1; s.windupTotal = s.t; s.tele = { type: "arc", aim: { x: -h.x, y: -h.y }, radius: crocRadius(e) + B.radius, arc: B.arc }; crocPose(e, "tailWind", 0); }
export function crocTailRun(e, s, w, B, id) {
  const d = s.data, p = w.player, A = attacksOf(e)[id];
  if (s.phase === "windup") { if (s.t <= 0) { s.tele = null; crocPose(e, d.side > 0 ? "tailR" : "tailL", 0); const h = crocHeading(e), dx = p.x - e.x, dy = p.y - e.y, m = hyp(dx, dy);
      if (p.hp > 0 && m <= crocRadius(e) + B.radius + .25 && (m < .3 || (dx * -h.x + dy * -h.y) / m >= Math.cos(B.arc / 2 * Math.PI / 180))) { if (crocHit(e, w, crocDmg(e, id), id)) w.throwPlayer?.(e, { x: dx / (m || 1), y: dy / (m || 1) }, B.push); }
      crocBurst(e, e.x - h.x * (crocRadius(e) + B.radius * .6), e.y - h.y * (crocRadius(e) + B.radius * .6), .7, 1, .3); K.toPhase(s, "active", A.active); } return; }
  if (s.phase === "active") { if (s.t <= 0) { crocPose(e, null, 0); K.toPhase(s, "recover", A.recover); } return; }
  if (s.t <= 0) crocPose(e, null, 0);
}
export function crocLungeStart(e, s, w, B) { const d = s.data; crocFace(e, d.aim.x, d.aim.y); const len = Math.min(B.dist, K ? K.rayLength(w, e, d.aim, B.dist) : B.dist); d.len = len; d.left = 0; d.hit = false; s.windupTotal = s.t; s.tele = { type: "lane", aim: d.aim, length: len + crocRadius(e), width: B.width }; crocPose(e, "lungeWind", .7); }
export function crocLungeRun(e, s, w, B, id) {
  const d = s.data, p = w.player, A = attacksOf(e)[id];
  if (s.phase === "windup") { if (s.t <= 0) { s.tele = null; d.left = B.time; crocPose(e, "lunge", 1); K.toPhase(s, "active", A.active); } return; }
  if (s.phase === "recover") { if (s.t <= 0) crocPose(e, null, 0); return; }
  if (d.left > 0) { d.left -= w.dt; const ok = crocLurch(e, w, d.aim.x, d.aim.y, d.len / B.time * w.dt);
    if (!d.hit && p.hp > 0 && hyp(p.x - e.x, p.y - e.y) <= crocRadius(e) + B.hitR) { d.hit = true; if (crocHit(e, w, crocDmg(e, id), id)) crocBurst(e, p.x, p.y, .55, 0, .3); }
    if (!ok) d.left = 0; if (d.left <= 0) crocPose(e, "lungeEnd", .2); }
  if (s.t <= 0) { crocPose(e, null, 0); K.toPhase(s, "recover", A.recover); }
}

// ---------------------------------------------------------------- the disguise (both: lie still; come close unstruck and it springs)
// The Loamwake lies as a log or a rock (hashed per move), its eyes blinking (the tell); the Augerjaw powers down as a decoy, its core
// light pulsing (the tell). Within `near` tiles of it, unstruck, it springs: its strike is marked `beat` s first (`spring` the move's own:
// the Loamwake's snap, the Augerjaw's reboot shockwave). Struck first, it is startled (crocReact: stunned). After `hold` s it gets up.
export function crocDisguiseStart(e, s, D, look) { const d = s.data; d.sprung = false; d.held = 0; d.look = look; s.windupTotal = s.t; s.tele = null; crocPose(e, "settle", 0); }
export function crocDisguiseRun(e, s, w, D, id, spring) {
  const d = s.data, p = w.player, A = attacksOf(e)[id];
  if (s.phase === "windup") { if (s.t <= 0) { e.crocDisguise = d.look; crocPose(e, "disguise", 0); K.toPhase(s, "active", A.active); } return; }
  if (s.phase === "recover") { if (s.t <= 0) crocPose(e, null, 0); return; }
  d.held += w.dt;
  if (!d.sprung && p.hp > 0 && hyp(p.x - e.x, p.y - e.y) <= D.near + crocRadius(e)) { d.sprung = true; d.k = 0; spring.mark(e, s, w, d); }
  if (d.sprung) { d.k += w.dt; if (d.k >= D.beat && !d.done) { d.done = true; e.crocDisguise = ""; spring.strike(e, s, w, d); K.toPhase(s, "recover", A.recover); } return; }
  if (d.held >= D.hold || s.t <= 0) { e.crocDisguise = ""; crocPose(e, null, 0); K.toPhase(s, "recover", A.recover); }
}

// ---------------------------------------------------------------- readiness, the turn between moves, a move broken off
export function crocCan(e, s, w, id) {
  const spec = SPECS[e.kind], A = spec?.attacks?.[id]; if (!A) return true; if (A.scheduled) return false;
  const st = e.crocState || "up"; if (st !== "under" && st !== "up") return false;
  if (A.from === "under" && st !== "under") return false; if (A.from === "up" && st !== "up") return false;
  if (spec.grabs.includes(id)) return !(w.player?.hp <= 0) && !(w.held?.(e)) && !(Number(w.player?.heldUntil) > (Number(w.now) || 0) && w.player?.heldBy != null);
  return spec.can ? spec.can(e, s, w, id) : true;
}
// In a crossing's rooms (a dungeon creature, crossing-variety.ts CROSSING_VARIETY.kin) it dives only where the ground ahead of it may be
// burrowed too, else it would come straight up again against a wall or a chasm (the rule that brings it up, below).
const crocAheadOk = (e, w, B) => { if (!w.crocBurrow) return true; const h = crocHeading(e), ahead = crocRadius(e) + B.probe; return w.crocBurrow(e, e.x + h.x * ahead, e.y + h.y * ahead); };
export function crocTick(e, s, w, p) {
  const spec = SPECS[e.kind]; if (!spec) return false; const st = e.crocState || "up", B = spec.table.burrow, F = crocPools(e);
  if (st === "rise" || st === "dive" || st === "stun" || st === "flip" || st === "right") return true; // (its frame's clocks bring it back)
  if (s.attack || s.broken > 0 || e.hitStun > 0) return false;
  crocTurn(e, p.x, p.y, spec.table.turn, w.dt);
  if (!e.aggro) return false;
  if (st === "under") { const h = crocHeading(e), ahead = crocRadius(e) + B.probe;
    if (e.crocT >= B.maxUnder || !crocCanBurrowHere(e, w) || (w.crocBurrow && !w.crocBurrow(e, e.x + h.x * ahead, e.y + h.y * ahead))) { crocSetState(e, "rise"); crocBurst(e, e.x, e.y, .9, 1, .4); F.diveAsk = false; return true; } }
  else if (st === "up" && e.crocT >= B.minUp && crocCanBurrowHere(e, w) && (F.diveAsk && F.clock - F.hitAt >= B.hitDive || e.crocT >= B.maxUp) && (!e.dungeonKin || crocAheadOk(e, w, B))) { F.diveAsk = false; crocSetState(e, "dive"); crocBurst(e, e.x, e.y, .9, 1, .4); return true; }
  return false;
}
// A move broken off (monster-pack.ts endAttack; a strike): its pose and its air end with it; a disguise drops; a hold is let go on its
// next frame (crocFrame: the grab's guard). Hazards already laid stay their course (each was marked).
export function crocEndAttack(e, s) { e.crocPose = null; e.crocJaw = 0; e.crocAir = 0; e.crocFold = 0; e.crocDisguise = ""; e.crocRoll = 0; e.crocLift = 0; if (s) s.windupTotal = 0;
  const F = e.crocFx; if (F) { for (const q of F.hz) if (q.on && (q.kind === "column" || q.kind === "lane")) q.on = false; } }

// ---------------------------------------------------------------- its power: a Margin Warden's (game.ts hands the reference)
// `rev`: a Gate Revenant tuned for this Wayfarer; `wardenShare`: the Margin Wardens' share of it (marginalia.ts). As the Land Crab: no
// hunt, no tries, no retreat; felled it is noted (save.crocs.slain) and never laid again, so it pays once.
export function tuneCroc(c, rev, wardenShare = .5) {
  const P = SPECS[c.kind]?.table?.profile; if (!P) return c;
  const k = Number(wardenShare) > 0 ? Number(wardenShare) : .5, hp = Math.max(1, Math.round((Number(rev?.maxHp) || 1) * k * P.hpShare)), damage = Math.max(1, Math.round((Number(rev?.damage) || 1) * k * P.damageShare));
  const speed = (Number(c.speedMultiplier) || 1) * P.speed;
  Object.assign(c, { croc: true, boss: false, hp, maxHp: hp, damage, baseDamage: damage, staggerResistance: P.staggerResistance, attackGap: P.attackGap, attackCooldownScale: 1, telegraphScale: 1, speedMultiplier: speed, crocBaseSpeed: speed, packName: P.name, aggro: false });
  return c;
}
// In a crossing (crossing-variety.ts CROSSING_VARIETY.kin, version 2): the Augerjaw as a dungeon creature: `v` the table's base
// { hp, damage }, which the crossing's own scaling then takes (game.ts createEnemyFromSpawn, regionalScale's ordinary threat; never
// a Margin Warden's power). Its moves, poise and burrow are its own; its base speed is taken by the burrow once the crossing's pace
// is applied (crocFrame: `crocBaseSpeed`, once).
export function tuneCrossingCroc(c, v) {
  const P = SPECS[c.kind]?.table?.profile; if (!P) return c;
  const hp = Math.max(1, Math.round(Number(v?.hp) || 1)), damage = Math.max(1, Math.round(Number(v?.damage) || 1));
  Object.assign(c, { croc: true, dungeonKin: true, boss: false, hp, maxHp: hp, damage, staggerResistance: P.staggerResistance, attackGap: P.attackGap, speedMultiplier: (Number(c.speedMultiplier) || 1) * P.speed, packName: P.name, aggro: false });
  return c;
}

// ---------------------------------------------------------------- the spawner (lightweight, pinned per section)
const NEIGH = Object.freeze([[1, 0], [-1, 0], [0, 1], [0, -1]]);
// The crocodiles of one kind a section first seen at version `V` holds (0, 1 or rarely 2), deterministic per seed and section. `T` its
// spawn table: `version`, `perThousand` (`machinePerThousand` where `machine` says), `secondPerThousand`, `minDepth`, `fromEdge`,
// `apart`, `clearOf`, `room` (a stretch of ground it may burrow at least this big). Never a second lesser beast in a section (LESSER_BEASTS
// already among its spawns), never in a town, far domain, great building, keep, Pentagon, underwater or the sky.
export function crocSpawns(kind, T, map, seed, rx, ry, V = 0, machine = false) {
  if (V !== T.version || !map || Math.abs(rx) + Math.abs(ry) < T.minDepth) return [];
  if (map.settlement || map.hamlet || map.farDomain || map.canopy || map.greatBuilding || map.building || map.keep || map.pentagon || map.underwater || map.skyland || map.seedRealm) return [];
  if ((map.enemySpawns || []).some((q) => LESSER_BEASTS.includes(q.kind))) return [];
  const key = `${seed}:${T.key}:v${T.version}:${rx}:${ry}`, h = hashSeed(key); if (h % 1000 >= (machine ? T.machinePerThousand ?? T.perThousand : T.perThousand)) return [];
  const want = (hashSeed(`${key}:second`) % 1000) < T.secondPerThousand ? 2 : 1, width = 32, tiles = map.tiles || [], busy = [...(map.objects || []), ...(map.enemySpawns || [])];
  const ok = (x, y) => { const t = tiles[y * width + x]; if (!t || t.structure || t.buildingId || t.canopy || t.environment) return false; const g = crocGround(t); return g === "soft" || (!!T.rockToo && g === "rock"); };
  const region = new Int16Array(width * width).fill(-1), sizes = [], stack = [];
  for (let i = 0; i < width * width; i++) { if (region[i] >= 0 || !ok(i % width, (i / width) | 0)) continue; const id = sizes.length; let n = 0; region[i] = id; stack.push(i);
    while (stack.length) { const j = stack.pop(), x = j % width, y = (j / width) | 0; n++;
      for (const [dx, dy] of NEIGH) { const nx = x + dx, ny = y + dy, k = ny * width + nx; if (nx < 0 || ny < 0 || nx >= width || ny >= width || region[k] >= 0 || !ok(nx, ny)) continue; region[k] = id; stack.push(k); } }
    sizes.push(n); }
  const spots = [];
  for (const t of tiles) { if (!t || !(sizes[region[t.y * width + t.x]] >= T.room)) continue; if (t.x < T.fromEdge || t.y < T.fromEdge || t.x > width - 1 - T.fromEdge || t.y > width - 1 - T.fromEdge) continue;
    let fine = true; for (let dy = -1; dy <= 1 && fine; dy++) for (let dx = -1; dx <= 1 && fine; dx++) { const q = tiles[(t.y + dy) * width + t.x + dx]; fine = ok(t.x + dx, t.y + dy) && (Number(q.elev) || 0) === (Number(t.elev) || 0); }
    if (fine && busy.every((o) => hyp(o.x - t.x, o.y - t.y) >= T.clearOf)) spots.push(t); }
  spots.sort((a, b) => hashSeed(`${key}:${a.x}:${a.y}`) - hashSeed(`${key}:${b.x}:${b.y}`) || a.y - b.y || a.x - b.x);
  const out = [];
  for (const t of spots) { if (out.some((o) => hyp(o.x - t.x, o.y - t.y) < T.apart)) continue; out.push({ id: `${key}:${out.length}`, kind, x: t.x, y: t.y, croc: true, boss: false }); if (out.length >= want) break; }
  return out;
}

// ---------------------------------------------------------------- the save record
// save.crocs (additive at schema 14, normalised in freshSave and migrateSave; unknown fields kept): { v: 1, slain: [spawn ids] } — both
// kinds' fallen, so none is laid again however its ground is reloaded (each pays once). At most `keep`, the newest last.
export const CROC_SAVE = Object.freeze({ keep: 400 });
export function ensureCrocState(save) {
  if (!save || typeof save !== "object") return null;
  const raw = save.crocs && typeof save.crocs === "object" && !Array.isArray(save.crocs) ? save.crocs : {};
  const slain = Array.isArray(raw.slain) ? [...new Set(raw.slain.filter((q) => typeof q === "string" && q && q.length <= 240))].slice(-CROC_SAVE.keep) : [];
  save.crocs = { ...raw, v: 1, slain };
  return save.crocs;
}
export function noteCrocSlain(save, id) { const S = ensureCrocState(save); if (!S || typeof id !== "string" || !id || S.slain.includes(id)) return false; S.slain.push(id); if (S.slain.length > CROC_SAVE.keep) S.slain.splice(0, S.slain.length - CROC_SAVE.keep); return true; }
export const crocSlainBefore = (save, id) => Array.isArray(save?.crocs?.slain) && save.crocs.slain.includes(id);

// ---------------------------------------------------------------- what both views read (pure; from the pose contract and its clocks)
// How far under the ground it is: 0 up on its feet .. 1 swimming under (going under and coming up between).
export function crocSinkOf(e) {
  const B = SPECS[e?.kind]?.table?.burrow, st = e?.crocState, t = Number(e?.crocT) || 0; if (!B || e.dead) return 0;
  if (st === "under") return e.crocDisguise ? 0 : 1; if (st === "dive") return Math.min(1, t / B.dive); if (st === "rise") return Math.max(0, 1 - t / B.rise); return 0;
}
// How far on its back it is: 0 belly down .. 1 belly up (the flip and getting up; the death roll's turn).
export function crocBellyOf(e) {
  const B = SPECS[e?.kind]?.table?.burrow, st = e?.crocState, t = Number(e?.crocT) || 0; if (!B || e.dead) return 0;
  if (st === "flip") return e.kind === IRON_KIND ? 0 : Math.min(1, t / .25); if (st === "right") return e.kind === IRON_KIND ? 0 : Math.max(0, 1 - t / B.right);
  const r = Number(e.crocRoll) || 0; return r ? (1 - Math.cos(r)) / 2 : 0;
}
