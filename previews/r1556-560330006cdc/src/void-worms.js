// The Ink Wastes' creatures as worms of the Astral Worm's kind (Tim, 2026-12-30: "I'm in the inky blackness... there's like many
// astral worms like, you know, as enemies... they don't really do many of the astral worm's moves... they don't like launch balls...
// not even really a threat"; then: "update all the inky monsters in that area... more aggressive attacks... use these different
// tools... they don't all have to have the exact same attack... more aggressive and do more damage and actually try and fight you").
//
// Every creature the Ink Wastes paints black (game.ts sets `farInk` on each ordinary foe of an ink section; far-realms.ts FAR_INK)
// fights with a cut of the Worm's own kit (astral-worm.ts ASTRAL), varied by creature so each has an identity:
// - the five kin (inkPool, inkGriffin, inkWing, inkStrider, inkMaw): `kits`, their whole kit;
// - the painted pack creatures: their own kit plus `painted[kind]` (any other pack kind: `paintedDefault`);
// - the older creatures that do not run the pack's brain (combat.ts kinds): `rider`, a cast now and then beside their own blows.
// The Worm's moves at a creature's scale: the Ink Volley (its three ink balls, the inkWorm move), the Ink Rings (its rings), the
// Ink Beam (its flight beam, a pillar that hunts her), the Ink Mirage (its clones: short-lived harmless decoys), and its trample,
// pounce, stoop and pool as the pack's ramCharge, leapSlam, diveBomb and groundRupture.
// Damage is the creature's own (its regional scaling, game.ts regionalScale) times the module's share, times `damageScale` for the
// realm (monster-pack.ts damageOf; an older creature's damage once, `inkRide`); never the Worm's. Runtime only: no spawn, section
// or save field changes beyond the creature's own `inkKit` / `inkRide` marks.
// Bounded: balls, rings and beams are ordinary pack effects (monster-pack.ts PACK_EFFECT_CAP), each with an area air cap; decoys
// have an area cap and a short life; all go with their owner (a dead or missing creature's ink is gone the next tick). No Math.random.
import { hypot2 } from "./close-view-mesh.js?v=r1556-560330006cdc";
import { hashSeed } from "./random.js?v=r1556-560330006cdc";

const K = (a) => Object.freeze(a);
export const VOID_WORM = Object.freeze({
  version: 2, // 1: the five kin's first kit (release 1541); 2: every inky creature, varied kits, harder and quicker
  // The five kin (MONSTER_PACK[kind].attacks reads this): each one of the Worm's shapes with the moves that shape would have.
  kits: Object.freeze({
    inkPool: K(["inkRings", "groundRupture", "inkVolley", "bite"]), // the ring-caster: its resting pool, rings and the pool rising under her
    inkGriffin: K(["leapSlam", "diveBomb", "clawSweep"]), // the pouncer: the griffin's pounce, stoop and rake, again and again
    inkWing: K(["inkBeam", "diveBomb", "bite"]), // the beam-sweeper: the flight shape's beam, hunting her from above
    inkStrider: K(["ramCharge", "inkVolley", "bite"]), // the charger: the trample shape runs her down and spits as it turns
    inkMaw: K(["inkMirage", "leapSlam", "inkVolley", "bite"]), // the clone-maker: the biting shape and its mirages
  }),
  // The painted pack creatures: what each adds of the Worm's kit to its own (an identity each), and any other pack kind.
  painted: Object.freeze({
    thunderhorn: K(["inkRings"]), siegeBeetle: K(["inkVolley"]), cinderSeraph: K(["inkVolley"]), riftLynx: K(["leapSlam"]),
    graveLantern: K(["inkMirage"]), veilSpinner: K(["inkVolley"]), lumenWraith: K(["inkBeam"]), mirrorShade: K(["inkRings"]), duskBlob: K(["inkRings"]),
  }),
  paintedDefault: K(["inkVolley"]),
  // The older creatures (combat.ts kinds, their own brain): a cast beside their blows, from `kit` in turn, each `every` seconds.
  rider: Object.freeze({ kit: K(["inkVolley", "inkRings"]), every: 3.2, first: 1.1, range: 7, ringRange: 3 }),
  damageScale: 1.5, // the realm's blows: every inky creature's hits this much harder than its regional scaling alone
  cooldownScale: .55, // its moves come round this much sooner than an ordinary creature's (ATTACK_MODULES cooldowns times this)
  attackGap: .3, // the breath between two moves (an ordinary creature's is its recover * .6 + .45)
  sight: 9.5, // it notices her this far off (an ordinary creature: 7)
  prior: Object.freeze({ 1: Object.freeze({ cooldownScale: .7 }) }), // what an earlier kit set, undone before this one (never compounded)
  // The Ink Volley: three balls about her (astral-worm.ts ASTRAL inkCount, inkFan), the middle one led onto her.
  volley: Object.freeze({ share: .7, count: 3, fan: .34, spread: 1.45, minReach: 1.6, maxReach: 6, lead: .55, flight: .62, stagger: .09, radius: .55, pad: .3, splat: .32, airCap: 6 }),
  // The Ink Rings: bands round itself lit in turn, outward (ASTRAL ring*), one hit a band.
  rings: Object.freeze({ share: .8, count: 3, inner: .45, width: .8, spacing: 1.05, warn: .55, active: .16, gap: .18, airCap: 6 }),
  // The Ink Beam (ASTRAL beam*): a pillar from its mouth to the ground, marked where she stands, then hunting her at `track` tiles a
  // second for `life` seconds, a hit each `tick` while she is in it.
  beam: Object.freeze({ share: .35, radius: .7, pad: .25, warn: .6, life: 2.4, track: 2.2, tick: .4, airCap: 2 }),
  // The Ink Mirage (ASTRAL clone*): up to `count` decoys of itself, `life` seconds each, one hit breaks one (hp 1, the game's
  // illusions), only bites, at the creature's unscaled damage; no more than `areaCap` in the area, and none past `actorCap` foes.
  mirage: Object.freeze({ count: 2, life: 6, areaCap: 4, actorCap: 32, ring: 1.7 }),
});
export const VOID_WORM_KINDS = Object.freeze(Object.keys(VOID_WORM.kits));
export const VOID_WORM_MOVES = Object.freeze(["inkVolley", "inkRings", "inkBeam", "inkMirage"]);
export const VOID_WORM_EFFECTS = Object.freeze(["inkBall", "inkRing", "inkBeam"]);
export const isVoidWorm = (e) => !!e && Object.hasOwn(VOID_WORM.kits, e.kind);
// Specials keep their own fights (release 1543 review: the Hoopwarden, a graveLantern flagged `hoopwarden`, took the ink kit): any foe
// carrying one of these flags is never inky. The list follows blood-bus.ts BLOOD_EMPOWER.never, plus the Wayfarer-tuned and the Hoop.
export const VOID_WORM_NEVER = Object.freeze(["hoopwarden", "hoopOf", "wayfarerTuned", "boss", "worldBeast", "questingBeast", "stalker", "hitchcrown", "hitchHostOf",
  "eliteId", "elite", "domainBoss", "domainManifestation", "pentBoss", "farArrayBoss", "farArraySummon", "gatePredator", "fracWarden", "marginWarden",
  "mireHeart", "deepLair", "riteBeast", "hordeOf", "packGuardian", "apertureEncounter", "buildingGuardian", "keyKeeper", "objectiveId", "viewportHuntId",
  "huntInstanceId", "arenaId", "skyEcho", "dungeonRole", "kinJoinOf", "thrallReinforce", "watcherBoss", "listenerBoss"]);
const inkSpecial = (e) => { for (let i = 0; i < VOID_WORM_NEVER.length; i++) if (e[VOID_WORM_NEVER[i]]) return true; return false; };
export const inkyFoe = (e) => !!e && !inkSpecial(e) && (isVoidWorm(e) || !!e.farInk);
const isInk = (f) => f.kind === "inkBall" || f.kind === "inkRing" || f.kind === "inkBeam";

// An inky pack creature takes its kit on its first frame (and a creature of an older kit this one), once (`inkKit`). A decoy keeps
// only its close blows. Never a boss, a world beast, or one with its own runtime (the caller asks only on the ordinary path).
export function voidWormKit(e) {
  if (!inkyFoe(e) || e.inkKit === VOID_WORM.version || e.boss || e.worldBeast) return false;
  if (e.illusion) { e.packAttacks = (e.packAttacks || []).filter((id) => !VOID_WORM_MOVES.includes(id) && id !== "mirrorClones" && id !== "mirrorSwap"); if (!e.packAttacks.length) e.packAttacks = ["bite"]; e.inkKit = VOID_WORM.version; return true; }
  const was = VOID_WORM.prior[e.inkKit];
  if (isVoidWorm(e)) { const kit = VOID_WORM.kits[e.kind], extra = e.hybridAttack && !kit.includes(e.hybridAttack) ? [e.hybridAttack] : []; e.packAttacks = [...kit, ...extra]; }
  else { const add = VOID_WORM.painted[e.kind] || VOID_WORM.paintedDefault, own = e.packAttacks || []; e.packAttacks = [...own, ...add.filter((id) => !own.includes(id))]; }
  e.attackCooldownScale = (Number(e.attackCooldownScale) || 1) / (was?.cooldownScale || 1) * VOID_WORM.cooldownScale;
  e.attackGap = VOID_WORM.attackGap; e.inkKit = VOID_WORM.version;
  return true;
}
// Its blows in the realm (monster-pack.ts damageOf).
export const voidWormDamage = (e) => inkyFoe(e) && !e.illusion ? VOID_WORM.damageScale : 1;

// Room in the area for one more of `kind` (`need` more effects) under its air cap: its live effects, and those already promised by a
// creature winding up the same move (`enemies`, other than `self`). Counts in place (no allocation).
const CAP = { inkBall: ["volley", "inkVolley"], inkRing: ["rings", "inkRings"], inkBeam: ["beam", "inkBeam"] };
export function voidWormNeed(kind) { return kind === "inkBall" ? VOID_WORM.volley.count : kind === "inkRing" ? VOID_WORM.rings.count : 1; }
export function voidWormRoom(effects, kind, need, enemies = null, self = null) {
  const [table, move] = CAP[kind], cap = VOID_WORM[table].airCap, per = voidWormNeed(kind); let n = 0;
  for (let i = 0; i < (effects?.length || 0); i++) { const f = effects[i]; if (f.kind === kind && (f.arming > 0 || f.life > 0)) n++; }
  for (let i = 0; i < (enemies?.length || 0); i++) { const q = enemies[i]; if (q !== self && !q.dead && q.pack?.attack === move && q.pack.phase === "windup") n += per; }
  return n + need <= cap;
}
// Room for the mirage's decoys: the area's decoys under `areaCap`, its foes under `actorCap`. How many may come (0 when none).
export function voidMirageRoom(enemies, owner) {
  const M = VOID_WORM.mirage; let decoys = 0, mine = 0, alive = 0;
  for (let i = 0; i < (enemies?.length || 0); i++) { const q = enemies[i]; if (q.dead) continue; alive++; if (q.illusion && q.inkMirage) { decoys++; if (q.summonedBy === owner.id) mine++; } }
  return Math.max(0, Math.min(M.count - mine, M.areaCap - decoys, M.actorCap - alive));
}

// A decoy of the Ink Mirage outlives neither its life nor its maker (monster-pack.ts: it is gone at once). In place.
export function voidMirageSpent(e, enemies, now) {
  if (!e?.inkMirage) return false; if ((Number(now) || 0) - (Number(e.bornAt) || 0) > VOID_WORM.mirage.life * 1000) return true;
  for (let i = 0; i < (enemies?.length || 0); i++) { const q = enemies[i]; if (q.id === e.summonedBy) return !!q.dead || !(q.hp > 0); }
  return true;
}

// The volley's landing points: the middle ball on her (led by her motion, no farther than `maxReach`), the others either side of it
// across the line of fire, `fan` of the reach apart and never closer than `spread` (so one standing still is caught by one ball).
export function voidWormShells(e, target, v, seq) {
  const V = VOID_WORM.volley, lx = target.x + (Number(v?.x) || 0) * V.lead, ly = target.y + (Number(v?.y) || 0) * V.lead;
  const dx = lx - e.x, dy = ly - e.y, d = hypot2(dx, dy), a = d > 1e-6 ? Math.atan2(dy, dx) : ((hashSeed(`${e.id}:${seq}:ink`) % 628) / 100);
  const reach = Math.min(V.maxReach, d), ux = Math.cos(a), uy = Math.sin(a), mx = e.x + ux * reach, my = e.y + uy * reach;
  const side = Math.max(V.spread, Math.max(V.minReach, reach) * Math.tan(V.fan)), out = [];
  for (let i = 0; i < V.count; i++) { const k = i - (V.count - 1) / 2; out.push({ x: mx - uy * side * k, y: my + ux * side * k }); }
  return out;
}
// Loose the volley (each ball a pack effect: arming is its flight, then a splat that hits once).
export function voidWormVolley(e, shells, w, damage) {
  const V = VOID_WORM.volley;
  for (let i = 0; i < shells.length; i++) { const q = shells[i]; if (w.tileOpen && !w.tileOpen(q.x + .5, q.y + .5)) continue; const arm = V.flight + i * V.stagger;
    w.addEffect({ kind: "inkBall", owner: e.id, x: q.x, y: q.y, radius: V.radius, arming: arm, armTotal: arm, life: V.splat, total: V.splat, damage, from: { x: e.x, y: e.y } }); }
}
// The rings round it, lit outward one after another; each band is an effect that hits once while it is active.
export function voidWormRings(e, w, damage) {
  const R = VOID_WORM.rings, span = R.warn + R.active + R.gap;
  for (let i = 0; i < R.count; i++) { const inner = R.inner + i * R.spacing, arm = R.warn + i * span;
    w.addEffect({ kind: "inkRing", owner: e.id, x: e.x, y: e.y, inner, radius: inner + R.width, arming: arm, armTotal: arm, life: R.active, total: R.active, damage }); }
}
// The beam: marked where she stands (`warn`), then a pillar from its mouth that hunts her.
export function voidWormBeam(e, target, w, damage) {
  const B = VOID_WORM.beam;
  w.addEffect({ kind: "inkBeam", owner: e.id, x: target.x, y: target.y, ox: e.x, oy: e.y, radius: B.radius, arming: B.warn, armTotal: B.warn, life: B.life, total: B.life, damage, next: 0 });
}
// tickPackEffects' branch for the realm's ink (also during its arming). True when it is one of ours. Its owner gone: gone at once.
export function tickVoidWormEffect(f, w, p) {
  if (!isInk(f)) return false;
  let owner = null; const E = w.enemies || []; for (let i = 0; i < E.length; i++) { const q = E[i]; if (q.id === f.owner && !q.dead && q.hp > 0) { owner = q; break; } }
  if (!owner) { f.life = 0; f.arming = 0; f.damage = 0; return true; }
  if (f.kind === "inkBeam") { f.ox = owner.x; f.oy = owner.y; }
  if (f.arming > 0 || !(f.damage > 0)) return true;
  if (f.kind === "inkBeam") {
    const B = VOID_WORM.beam, dx = p.x - f.x, dy = p.y - f.y, d = hypot2(dx, dy), step = Math.min(d, B.track * (w.dt || 0));
    if (d > 1e-6) { const nx = f.x + dx / d * step, ny = f.y + dy / d * step; if (!w.tileOpen || w.tileOpen(nx + .5, ny + .5)) { f.x = nx; f.y = ny; } }
    f.next = (Number(f.next) || 0) - (w.dt || 0);
    if (f.next <= 0 && hypot2(p.x - f.x, p.y - f.y) <= f.radius + B.pad) { f.next = B.tick; w.hurt(owner, f.damage, { jumpable: false, source: "inkBeam", beam: true }); }
    return true;
  }
  if (f.hit) return true;
  const d = hypot2(p.x - f.x, p.y - f.y);
  const inside = f.kind === "inkBall" ? d <= f.radius + VOID_WORM.volley.pad : d >= f.inner - .25 && d <= f.radius + .25;
  if (inside) { f.hit = true; w.hurt(owner, f.damage, { jumpable: false, source: f.kind === "inkBall" ? "inkVolley" : "inkRings" }); }
  return true;
}
// A dead creature's ink, gone with it (monster-pack.ts packDeadFrame): every effect it owns is spent. In place.
export function clearVoidWormInk(e, effects) {
  for (let i = 0; i < (effects?.length || 0); i++) { const f = effects[i]; if (f.owner === e.id && isInk(f)) { f.life = 0; f.arming = 0; f.damage = 0; } }
}

// The older creatures' cast (game.ts, beside updateEnemyAI): an inky foe of the combat.ts kinds that is hunting her casts the next
// move of `rider.kit` each `every` seconds while she is in reach and in sight. Its damage takes the realm's scale once (`inkRide`).
// `w` is the game's pack world. Returns the move cast, or "".
export function voidWormRider(e, w) {
  const R = VOID_WORM.rider, dt = Number(w.dt) || 0;
  if (!e || e.dead || e.packKind || !e.farInk || e.boss || e.worldBeast || e.illusion || e.ambient || !(dt > 0)) return "";
  if (!e.inkRide) { e.inkRide = { v: VOID_WORM.version, cd: R.first, n: 0 }; e.damage = Math.max(1, Math.round((Number(e.damage) || 1) * VOID_WORM.damageScale)); }
  const r = e.inkRide; r.cd = Math.max(0, (Number(r.cd) || 0) - dt); if (!e.aggro || r.cd > 0) return "";
  const p = w.player, d = hypot2(p.x - e.x, p.y - e.y); if (d > R.range || (w.los && !w.los(e, p, true))) return "";
  let move = R.kit[(Number(r.n) || 0) % R.kit.length]; if (move === "inkRings" && d > R.ringRange) move = "inkVolley";
  const kind = move === "inkRings" ? "inkRing" : "inkBall", fx = typeof w.effects === "function" ? w.effects() : w.effects;
  if (!voidWormRoom(fx, kind, voidWormNeed(kind), w.enemies, e)) { r.cd = .5; return ""; }
  const share = move === "inkRings" ? VOID_WORM.rings.share : VOID_WORM.volley.share, damage = Math.max(1, Math.ceil((Number(e.damage) || 1) * share));
  if (move === "inkRings") voidWormRings(e, w, damage); else voidWormVolley(e, voidWormShells(e, p, w.playerVelocity, r.n), w, damage);
  r.n = (Number(r.n) || 0) + 1; r.cd = R.every; return move;
}

// Drawing (monster-render.ts drawPackEffects): flat fills, no gradients. A ball: a black ink drop arcing in, its landing marked in
// the danger pink; on landing, a splat. A ring: a pink dashed band while it warns, a black-and-pink band while it bites.
const TAU = Math.PI * 2;
export function drawVoidWormEffect(ctx, f, s, now, presentation = {}) {
  const x = (f.x + .5) * s, y = (f.y + .62) * s, r = (f.radius || .5) * s, quiet = !!(presentation?.reduceMotion || presentation?.safeMode);
  ctx.save();
  if (f.kind === "inkBall") {
    if (f.arming > 0) {
      const k = Math.max(0, Math.min(1, 1 - f.arming / (f.armTotal || 1)));
      ctx.fillStyle = `rgba(255,80,190,${.1 + .22 * k})`; ctx.strokeStyle = "rgba(255,130,210,.8)"; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.ellipse(x, y, r, r * .6, 0, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(x, y, r * k, r * .6 * k, 0, 0, TAU); ctx.fill();
      const fx = ((f.from?.x ?? f.x) + .5) * s, fy = ((f.from?.y ?? f.y) + .3) * s, bx = fx + (x - fx) * k, by = fy + (y - fy) * k - Math.sin(k * Math.PI) * s * 1.6, br = s * (.24 + .04 * Math.sin(k * 9));
      ctx.fillStyle = "rgba(0,0,0,.28)"; ctx.beginPath(); ctx.ellipse(fx + (x - fx) * k, fy + (y - fy) * k + s * .3, br, br * .45, 0, 0, TAU); ctx.fill(); // its shadow
      ctx.fillStyle = "rgba(196,186,255,.32)"; ctx.beginPath(); ctx.arc(bx, by, br * 1.7, 0, TAU); ctx.fill(); // a pale halo, so black ink reads on black ground
      ctx.fillStyle = "rgba(255,120,210,.3)"; ctx.beginPath(); ctx.arc(bx, by, br * 1.3, 0, TAU); ctx.fill();
      ctx.fillStyle = "#05070b"; ctx.beginPath(); ctx.ellipse(bx, by, br, br * 1.12, quiet ? 0 : k * 3, 0, TAU); ctx.fill();
      ctx.strokeStyle = "#c9c2ff"; ctx.lineWidth = Math.max(1.5, s * .05); ctx.stroke();
      ctx.fillStyle = "#eef2ff"; ctx.beginPath(); ctx.arc(bx - br * .35, by - br * .4, br * .2, 0, TAU); ctx.fill();
    } else {
      const k = Math.max(0, Math.min(1, 1 - (f.life || 0) / (f.total || 1))), rr = r * (1 + .35 * k);
      ctx.globalAlpha = Math.max(0, 1 - k * .8); ctx.fillStyle = "#05070b";
      ctx.beginPath(); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU, q = rr * (.78 + .22 * ((i * 37) % 5) / 4); i ? ctx.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q * .6) : ctx.moveTo(x + Math.cos(a) * q, y + Math.sin(a) * q * .6); } ctx.closePath(); ctx.fill();
      ctx.strokeStyle = "rgba(255,130,210,.85)"; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.fillStyle = "#05070b"; for (let i = 0; i < 5; i++) { const a = i * 1.26 + .4, q = rr * (1.15 + .3 * k); ctx.beginPath(); ctx.arc(x + Math.cos(a) * q, y + Math.sin(a) * q * .6 - s * .25 * (1 - k), s * .06, 0, TAU); ctx.fill(); }
    }
  } else if (f.kind === "inkBeam") {
    if (f.arming > 0) { const k = Math.max(0, Math.min(1, 1 - f.arming / (f.armTotal || 1))); ctx.fillStyle = `rgba(255,80,190,${.1 + .25 * k})`; ctx.strokeStyle = "rgba(255,130,210,.85)"; ctx.lineWidth = 1.5; ctx.setLineDash([s * .1, s * .08]);
      ctx.beginPath(); ctx.ellipse(x, y, r, r * .6, 0, 0, TAU); ctx.fill(); ctx.stroke(); ctx.setLineDash([]); ctx.beginPath(); ctx.ellipse(x, y, r * k, r * .6 * k, 0, 0, TAU); ctx.fill(); }
    else { const mx = ((f.ox ?? f.x) + .5) * s, my = ((f.oy ?? f.y) + .62) * s - s * 1.05, wob = quiet ? 0 : Math.sin(now / 70) * s * .03, wd = s * .2;
      ctx.fillStyle = "rgba(196,186,255,.3)"; ctx.beginPath(); ctx.moveTo(mx - wd * .8, my); ctx.lineTo(x - wd * 1.9, y); ctx.lineTo(x + wd * 1.9, y); ctx.lineTo(mx + wd * .8, my); ctx.closePath(); ctx.fill(); // its pale edge
      ctx.fillStyle = "#05070b"; ctx.beginPath(); ctx.moveTo(mx - wd * .45, my); ctx.lineTo(x - wd + wob, y); ctx.lineTo(x + wd + wob, y); ctx.lineTo(mx + wd * .45, my); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "rgba(255,80,190,.34)"; ctx.strokeStyle = "rgba(255,150,220,.95)"; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(x, y, r, r * .6, 0, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#05070b"; ctx.beginPath(); ctx.ellipse(x, y, r * .55, r * .33, 0, 0, TAU); ctx.fill(); }
  } else if (f.kind === "inkRing") {
    const armed = !(f.arming > 0), ri = Math.max(0, f.inner || 0) * s, ro = r, pulse = quiet ? .5 : .5 + .5 * Math.sin(now / 90);
    ctx.beginPath(); ctx.ellipse(x, y, ro, ro * .6, 0, 0, TAU); ctx.ellipse(x, y, ri, ri * .6, 0, TAU, 0, true);
    ctx.fillStyle = armed ? "rgba(255,80,190,.34)" : "rgba(255,80,190,.1)"; ctx.fill("evenodd");
    ctx.strokeStyle = armed ? "rgba(255,150,220,.95)" : "rgba(255,130,210,.6)"; ctx.lineWidth = armed ? 2 : 1.5; if (!armed) ctx.setLineDash([s * .12, s * .1]);
    ctx.beginPath(); ctx.ellipse(x, y, ro, ro * .6, 0, 0, TAU); ctx.stroke(); ctx.beginPath(); ctx.ellipse(x, y, ri, ri * .6, 0, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
    if (armed) { ctx.fillStyle = "#05070b"; ctx.globalAlpha = .7 + .3 * pulse; const n = 14, mid = (ri + ro) / 2; for (let i = 0; i < n; i++) { const a = i / n * TAU + (f.inner || 0); ctx.beginPath(); ctx.ellipse(x + Math.cos(a) * mid, y + Math.sin(a) * mid * .6 - s * .12, s * .09, s * .2, 0, 0, TAU); ctx.fill(); } }
  }
  ctx.restore();
}
