// The Flesh Giant (Tim, 2026-12-30: "collect corpses and make a corpse golem... long lived, big and hulking, he'll follow you around
// and he'll do damage... you can explode him... when he dies, he leaves corpses... he consumes corpses to stay alive... smoke him and
// he's empowered, a wraith... four fucking arms... left left, then right right... spews bile... a really good companion... one big ass
// axe... an axe and a cleaver").
// The Charnel Censer's Transit Lattice passive CHARNEL COLOSSUS (`field:charnel-colossus`, lattice-fields.ts TOOL_FORMS) raises him;
// this module holds every rule and number (CORPSE_GOLEM below); corpse-golem-view.ts draws him in both views. He is built from the
// heaps of remains.ts and spends and sheds them as heaps; game.ts supplies the hooks (remainsHitBase, remainsBlow, corpseScale,
// lockedTarget, miteCanStand, miteFoeOk, friendlySummonCount) and lures foes onto him through the Stego Bait's lure (game.ts golemLure).
//
// 1. FORMING. With the passive set and no golem out, a Requiem Slam (the full charge; charnel-censer.ts castSlam) that finds at least
//    `form.need` heaps' weight within `form.reach` tiles (a Grave Bomb counts its weight) pulls those heaps together into him instead
//    of bursting them; the Slam's own blow, husks and Requiem still happen. He rises over `form.seconds` s as the bones fly in, beside
//    her. Never in a town, never past the friendly-summon budget (`summons`, drivers-whip.ts CRIPPLE_CLONE.summons: he counts as one), one at most.
// 2. HIS LIFE. `life.min` s from the least formation, `life.perWeight` s more a heap's weight past it, at most `life.max` (20 s from
//    4, 60 s from 8). It runs down. Health: `hp.base` + `hp.perWeight` × weight of her maximum health; foes' blows on him take
//    `hp.armor` of their damage. EATING keeps him up (as the Force Channeler's kills do): a heap within `feed.reach` tiles of him is
//    pulled in and eaten (`feed.full` s a full heap, `feed.husk` a husk, `feed.perBomb` a bomb's weight) once he is hungry (at
//    most `feed.hungry` s left; a sated golem leaves her heaps to her), and only while its time fits under `feed.cap` s left. With no foe near he walks to a heap within `feed.seek` tiles
//    of him (and `feed.herRange` of her) to eat it. He never eats the husks he sheds himself (`own` heaps), so without kills he
//    starves. No limit on his whole life: as long as corpses come, he stays.
// 3. HIS FIGHTING (all corpse damage: game.corpseScale's Incense and Requiem scale it; never a hit, so no on-hit glyph or Echo).
//    TARGETS: her locked target within `move.hunt` tiles of her, else a foe on her (within `move.guard`), else the nearest to her. He
//    stands between her and it, a heavy slow walk (`move.speed`); stuck `stuck.side` s he sidesteps, `stuck.hop` s (or farther than
//    `move.leash` from her) he strides back to her side.
//    PUNCHES (four arms): a beat every `punch.beat` s, one side at a time, LEFT-LEFT then RIGHT-RIGHT: the upper fist, then the
//    lower `punch.gap` s after, each `punch.share` (+ `punch.perWeight` a weight past the need) of a hit to every foe within
//    `punch.radius` of the fist. Every `slam.every` s a HEAVY: all four fists overhead, then down: `slam.share` within `slam.radius`.
//    BILE: every `bile.every` s at the soonest, when `bile.cluster` foes stand within `bile.reach` of him (or `bile.force` s have gone
//    by with a foe near), he rears back `bile.windup` s and spews a `bile.degrees`° cone `bile.reach` long (`bile.share` to each foe
//    in it) that leaves `bile.pools` pools (a fixed pool of `pools.bile`); each burns `bile.tick.share` every `bile.tick.every` s to
//    foes within `bile.tick.radius`, for `bile.life` s.
//    GROOMING (idle, presentation with its clock here): with no foe near and nothing to eat, every `groom.every` s (± `groom.jitter`)
//    his upper hands groom for `groom.seconds` s: he wipes his face, scratches at his stitching, or picks a bone off himself and flicks
//    it away. His upper arms are `view.upper` of the lower ones: a little finer, still beast arms.
//    SHEDDING: every `shed.every` s he sheds a husk at his feet (his own: he never eats it back; she may burst it).
//    TANK: up to `taunt.max` ordinary foes within `taunt.radius` of him go for him instead of her (the Stego Bait's lure rule: never a
//    dungeon boss or a set piece).
// 4. HIS BOND (the aura): while she stands within `aura.radius` tiles of him her corpse damage is × `aura.corpse`, her other blows
//    (her swings, the Orbit Spin, the sweep) × `aura.attacks`, and the Incense she lays lasts `aura.incense` s longer (charnel-censer.ts reads golemAuraMul / golemIncenseBonus). An ember tether joins them.
// 5. WRAITH FORM. Her Incense lands on him and smokes him, never hurts him: an Orbit Spin tick whose reach takes him in, or a chain
//    swing whose arc does. `wraith.stacks` stacks (each refresh lasting `wraith.stackLife` s) and he becomes a wraith for
//    `wraith.seconds` s: more smoke refreshes it, but one form lasts `wraith.most` s at most, and after it ends smoke slides off him for
//    `wraith.cooldown` s. A wraith walks `wraith.speed` × as fast. His LOWER (work) hands take up blades of wraith steel, a great AXE in
//    his left and a CLEAVER in his right: the same side-by-side beat, `blade.beat` × as long, opens with the lower arm's chop (the axe
//    overhead, the cleaver across his body; `blade.share` to every foe in a `blade.degrees`° arc `blade.reach` tiles out), and after each swing a SMOKE WISP flies off at his foe (`wisp.range` tiles, `wisp.share` to each foe it
//    passes once; a fixed pool of `pools.wisps`); his UPPER (personal) hands stay free: the beat's second blow is the upper fist's
//    punch, every `grab.every` s an upper hand GRABS an ordinary foe in reach (never a boss, world beast or elite), holds it
//    `grab.hold` s and slams it down (`grab.share`), and the heavy slam is both upper fists. He adds SMOKE DASHES: every `dash.every` s at a foe `dash.min` to `dash.range` tiles
//    away he lunges `dash.length` tiles through it in `dash.time` s (`dash.share` to each foe along the line, once), then a burst of
//    speed, × `dash.burst` for `dash.burstFor` s.
// 6. DETONATING HIM: an Ossein Lances (the medium charge) released while he stands (after its own lances fly) bursts him as a giant
//    Grave Bomb: weight his formed weight × his health left (at least `detonate.min`, at most `detonate.maxWeight`), `detonate.share` ×
//    weight^`detonate.exp` of a hit within `detonate.radius` + `detonate.perWeight` a weight (at most `detonate.maxRadius`); he leaves
//    `detonate.heaps` full heaps where he stood (one more from weight `detonate.more`). DYING (slain or starved) he falls apart into
//    `death.heaps` full heaps.
//
// Bounded: one golem (game.corpseGolem, made once), fixed pools for the gathering bones, feeding streams, flashes, wisps (each with a
// fixed hit list), the dash's hit list, bile pools and the lure's scratch; nothing allocates per frame. A new area, a town or her death
// ends him (no heaps). Saved for exact resume at playerRuntime.corpseGolem (savedGolem / restoreGolem, additive at schema 14) with his
// bile pools; wisps in flight and flashes end on a reload.
import { remainsLay, remainsTake, remainsTown, REMAINS_KINDS as KIND } from './remains.js?v=r1570-653ebd4d7280';
import { latticePassives } from './transit-lattice.js?v=r1570-653ebd4d7280';
import { unharmablePerson } from './townsfolk.js?v=r1570-653ebd4d7280';

const f = Object.freeze;
// Records are made with fractional numbers so their fields hold doubles in place (no box a write), then zeroed.
const zeroed = (o) => { for (const k in o) if (typeof o[k] === 'number') o[k] = 0; return o; };
export const CORPSE_GOLEM = f({
  id: 'charnel-colossus', field: 'field:charnel-colossus', name: 'Charnel Colossus', golem: 'Flesh Giant', weapon: 'charnel-censer', version: 1,
  summons: 8, // the friendly-summon budget he counts against (drivers-whip.ts CRIPPLE_CLONE.summons; game.ts friendlySummonCount)
  form: f({ need: 4, reach: 5, maxWeight: 10, seconds: .9, side: 1.3 }),
  life: f({ min: 20, perWeight: 10, max: 60 }),
  feed: f({ reach: 2, full: 6, husk: 3, perBomb: 6, cap: 60, hungry: 20, seek: 4, herRange: 7, gulp: .45, flash: 1.2 }),
  hp: f({ base: .5, perWeight: .1, armor: .6 }),
  move: f({ speed: 1.9, hunt: 6, guard: 1.8, follow: 1.9 /* at her side, a little off: Close View's camera frames them both */, flank: .7, leash: 10, stand: .9 }),
  stuck: f({ side: .7, hop: 2 }),
  punch: f({ beat: .9, gap: .16, reach: 1.25, radius: .8, ahead: .75, share: .035, perWeight: .006, stun: .08, knock: .08, pose: .3 }),
  slam: f({ every: 6, windup: .55, recover: .4, radius: 1.3, ahead: .6, share: .8, perWeight: .07, stun: .25, knock: .25 }),
  bile: f({ every: 9, force: 14, cluster: 3, windup: .7, spray: .5, reach: 3, degrees: 110, share: 1.12, pools: 2, life: 3, tick: f({ every: .5, share: .32, radius: 1 }) }),
  shed: f({ every: 8 }),
  groom: f({ every: 5, jitter: 2.5, seconds: 1.4, kinds: 3 }),
  taunt: f({ radius: 3.5, max: 4 }),
  aura: f({ radius: 5, corpse: 1.06, attacks: 1.02, incense: 1.5 }), // the bond: her corpse damage, her other blows (her swings, the Orbit Spin, the sweep) and her Incense's time, within `radius` of him
  wraith: f({ stacks: 5, stackLife: 5, seconds: 9, most: 15, cooldown: 6, speed: 1.35, arc: 140,
    blade: f({ beat: .7, gap: .14, reach: 1.45, degrees: 150, share: .23, stun: .08, pose: .26 }),
    grab: f({ every: 4.5, reach: 1.4, hold: .45, share: .2, stun: .7, knock: .5 }),
    wisp: f({ speed: 7, range: 3.2, width: .8, share: .35, hits: 6, stun: .05 }),
    dash: f({ every: 3.2, min: 1.5, range: 5, length: 3.4, time: .26, width: .7, share: .3, hits: 8, stun: .2, burst: 1.8, burstFor: .7 }) }),
  detonate: f({ min: 2, maxWeight: 8, share: 1, exp: .85, radius: 1.6, perWeight: .25, maxRadius: 3.4, heaps: 3, more: 6, ring: .9, stun: .4, knock: .5 }),
  death: f({ heaps: 3, ring: .8 }),
  pools: f({ gathers: 10, streams: 4, flashes: 8, wisps: 6, bile: 4, lure: 4 }),
  view: f({ height: 1.8 /* × her height */, upper: .85 /* the upper arms' length and girth over the lower (Tim: a little finer, still brutal) */, flash: f({ form: .9, blast: .8, fall: 1.1, slam: .4, punch: .18, swing: .22, grab: .35, flick: .7, wraith: .6, bile: .5, hop: .5 }) }),
  // one material language for both views: mismatched skins (rose-grey, sallow, bruised), raw meat in the seams, wet highlights, dark crevices
  look: f({ skinA: '#7e5a50', skinB: '#76694c', skinC: '#5a3e4c', skinLit: '#a8806e', meat: '#7a2622', meatDark: '#4e1416', organ: '#7a2a44', gut: '#c47a7a', wet: '#fff0e8', crevice: '#1c0d0c', staple: '#a8a49a',
    flesh: '#8c5a52', fleshDark: '#5a3330', fleshLit: '#b07a6c', stitch: '#2a1712', bone: '#e9dfc6', boneShade: '#b9a989', ash: '#4a443b', ember: '#ffb34a', emberHot: '#fff1b8',
    smoke: '#3c3a3f', smokeLit: '#6a666c', wraith: '#2a2830', wraithEdge: '#ff8a2a', wraithWhite: '#fff4e6', steel: '#2d2b33', steelEdge: '#ff9a3c', bile: '#9fbf3a', bileDark: '#5c7a1c', tether: '#ffb34a',
    // the polish pass (2027-01): a pallid corpse's patch, raw meat at the joins, the butcher's leather and iron, a bile glow
    pallid: '#b29d8a', raw: '#93433a', leather: '#3d2b22', leatherLit: '#5c4331', blood: '#4a1010', iron: '#4b4744', rust: '#7a4a2c', haft: '#3a2a1e', steelLit: '#5a5762', bileLit: '#d8ef7a' }),
  messages: f({ formed: 'The dead stand up: a Flesh Giant rises from the heaps.', fell: 'The Flesh Giant falls apart into heaps.', faded: 'The Flesh Giant crumbles, starved.', blast: 'The Flesh Giant bursts!', town: 'The Flesh Giant will not enter the town: it falls to ash.', wraith: 'Smoke takes the giant: Wraith form!', full: 'No room for another summon.' }),
});
const G0 = CORPSE_GOLEM;

// ---------------------------------------------------------------- state (one record, fixed pools)
const newWisp = () => zeroed({ on: false, x: .5, y: .5, dx: .5, dy: .5, dist: .5, hits: new Array(G0.wraith.wisp.hits).fill(null), n: 0, age: .5, seed: .5 });
const newBile = () => zeroed({ on: false, x: .5, y: .5, left: .5, tick: .5, seed: .5 });
const newFx = () => zeroed({ life: .5, max: .5, kind: '', x: .5, y: .5, r: .5, w: .5, a: .5 });
export function golemState(game) {
  if (game.corpseGolem) return game.corpseGolem;
  const G = {
    on: false, where: '', map: null, area: '', x: .5, y: .5, dx: 1, dy: .5, w: .5, hp: .5, maxHp: .5, left: .5, life: .5, age: .5, forming: .5,
    shedIn: .5, beat: .5, side: 1, second: .5, slamCd: .5, slamT: .5, slamHit: false, bileCd: .5, bileT: .5, bileHit: false, bileAx: 1, bileAy: .5,
    punchT: .5, punchArm: .5, punchMax: 1, walk: .5, moving: false, near: false, fed: .5, fedAmt: .5, stuckT: .5, sideSign: 1, targetId: '', target: null,
    smoke: .5, smokeLeft: .5, wraith: .5, wraithTotal: .5, wraithCd: .5, dashCd: .5, dashT: .5, dashVx: .5, dashVy: .5, dashN: .5, burst: .5, seq: .5,
    grabCd: .5, grabT: .5, grabE: null, grabX: .5, grabY: .5, groomIn: .5, groomT: .5, groomKind: .5, groomFlicked: false,
    dashHits: new Array(G0.wraith.dash.hits).fill(null),
    gathers: Array.from({ length: G0.pools.gathers }, () => ({ on: false, x: .5, y: .5, w: 1 })), streams: Array.from({ length: G0.pools.streams }, () => ({ life: .5, x: .5, y: .5 })),
    fx: Array.from({ length: G0.pools.flashes }, newFx), wisps: Array.from({ length: G0.pools.wisps }, newWisp), bile: Array.from({ length: G0.pools.bile }, newBile),
    base: .5, baseAt: .5, dt: .5, now: .5, ks: .5, kst: .5, kk: .5, kx: .5, ky: .5, hx: .5, hy: .5, gx: .5, gy: .5, step: .5, lure: new Array(G0.pools.lure).fill(null), lureD: new Float64Array(G0.pools.lure),
    stats: { formed: .5, eaten: .5, gained: .5, punches: .5, swings: .5, grabs: .5, grooms: .5, slams: .5, biles: .5, bileTicks: .5, shed: .5, dashes: .5, wisps: .5, wraiths: .5, smoked: .5, detonations: .5, deaths: .5, fades: .5, taken: .5, hops: .5, dealt: .5 },
  };
  zeroed(G); zeroed(G.stats); G.dx = 1; G.side = 1; G.sideSign = 1; G.punchMax = 1; G.baseAt = -1e9; return (game.corpseGolem = G);
}
const hyp = (x, y) => Math.sqrt(x * x + y * y); // small: inlined (no boxed result)
const whereOf = (game) => (typeof game?.orreryWhere === 'function' ? game.orreryWhere() : '');
const fx = (e) => e.x + .5, fy = (e) => e.y + .45;
const bodyR = (e) => Math.max(.28, Number(e?.bodyRadius) || .38);
const hittable = (game, e) => !!e && !e.dead && !e.untargetable && !e.hidden && !e.friendly && !unharmablePerson(e) && Number(e.hp) > 0 && (typeof game.miteFoeOk !== 'function' || game.miteFoeOk(e));
const stand = (game, x, y) => (typeof game.miteCanStand === 'function' ? game.miteCanStand(x - .5, y - .45) : true);
const hitBase = (game, now) => Math.max(0, Number(typeof game.remainsHitBase === 'function' ? game.remainsHitBase(now) : 0) || 0);
export const golemAlive = (game) => !!game?.corpseGolem?.on;
export const golemStanding = (game) => { const G = game?.corpseGolem; return !!G?.on && !(G.forming > 0); };
export const colossusHeld = (save) => latticePassives(save).includes(G0.field);
export const golemLifeFor = (w) => Math.max(G0.life.min, Math.min(G0.life.max, G0.life.min + G0.life.perWeight * (Math.max(G0.form.need, Number(w) || 0) - G0.form.need)));
export const golemHpShare = (w) => G0.hp.base + G0.hp.perWeight * Math.max(0, Math.min(G0.form.maxWeight, Number(w) || 0));
export const golemDetonateWeight = (w, hpFrac) => Math.max(G0.detonate.min, Math.min(G0.detonate.maxWeight, Math.round((Number(w) || 0) * Math.max(0, Math.min(1, Number(hpFrac) || 0)))));
export const golemDetonateShare = (w) => G0.detonate.share * Math.pow(Math.max(1, Math.min(G0.detonate.maxWeight, w)), G0.detonate.exp);
export const golemDetonateRadius = (w) => Math.min(G0.detonate.maxRadius, G0.detonate.radius + G0.detonate.perWeight * (Math.max(1, Math.min(G0.detonate.maxWeight, w)) - 1));
export const golemHeapValue = (h) => (h.kind === KIND.bomb ? G0.feed.perBomb * Math.max(1, h.weight) : h.kind === KIND.husk ? G0.feed.husk : G0.feed.full);
function fxAt(G, kind, x, y, r, life, w = 1, a = 0) { let s = G.fx[0]; for (let i1 = 0, i1n = G.fx.length; i1 < i1n; i1++) { const q = G.fx[i1]; if (!(q.life > 0)) { s = q; break; } if (q.life < s.life) s = q; } s.life = life; s.max = life; s.kind = kind; s.x = x; s.y = y; s.r = r; s.w = w; s.a = a; }
const auraOn = (game) => { const G = game?.corpseGolem; return !!G?.on && !(G.forming > 0) && G.near; };
// Her corpse damage multiple from the bond (charnel-censer.ts corpseScale), and the Incense time it adds (addIncense).
export const golemAuraMul = (game) => (auraOn(game) ? G0.aura.corpse : 1);
export const golemIncenseBonus = (game) => (auraOn(game) ? G0.aura.incense : 0);
// Her other blows near him (game.ts melee strikes, charnel-censer.ts spin and sweep): × `aura.attacks`.
export const golemAttackMul = (game) => (auraOn(game) ? G0.aura.attacks : 1);
// His own blows: corpse damage at her Incense and Requiem, never at the bond's multiple (he does not boost himself).
const ownScale = (game, e) => { const k = typeof game.corpseScale === 'function' ? Number(game.corpseScale(e)) : 1; return (Number.isFinite(k) && k > 0 ? k : 1) / golemAuraMul(game); };
// One hit of the source, read at most every `baseEvery` ms (game.ts plungeBase allocates; it changes slowly).
const baseEvery = 500;
const baseOf = (game, G, now) => { if (!(Math.abs(now - G.baseAt) < baseEvery)) { G.baseAt = now; G.base = hitBase(game, now); } return G.base; };
// One blow of his on `e`: its share, stun, knock and origin on the record (G.ks, G.kst, G.kk, G.kx, G.ky) at G.now.
function strike(game, G, e) {
  const now = G.now, base = baseOf(game, G, now); if (!(base > 0)) return 0; const amt = base * G.ks * ownScale(game, e);
  G.stats.dealt += amt; return Number(typeof game.remainsBlow === 'function' ? game.remainsBlow(e, amt, now, G.kst, G.kx, G.ky, G.kk) : 0) || 0;
}
const weightShare = (G, share, per) => share + per * Math.max(0, Math.min(G0.form.maxWeight, G.w) - G0.form.need);

// ---------------------------------------------------------------- forming (charnel-censer.ts castSlam, before its husks rise)
// With the passive set and no golem out: every heap within `form.reach` of (x, y) is gathered into him when their weight reaches
// `form.need`. Returns the weight that formed him (0: nothing formed; the Slam bursts its heaps as ever).
export function golemTryForm(game, x, y) {
  if (!game?.save || !colossusHeld(game.save) || golemAlive(game) || remainsTown(game, x, y)) return 0;
  const K = game.remains; if (!K) return 0;
  let w = 0; for (let i = 0; i < K.heaps.length; i++) { const h = K.heaps[i]; if (h.on && hyp(h.x - x, h.y - y) <= G0.form.reach) w += h.kind === KIND.bomb ? Math.max(1, h.weight) : 1; }
  if (w < G0.form.need) return 0;
  if (typeof game.friendlySummonCount === 'function' && game.friendlySummonCount() >= G0.summons) { game.message = G0.messages.full; return 0; }
  const G = golemState(game), p = game.player, aim = game.save.lastAim, ax = Number(aim?.x) || 1, ay = Number(aim?.y) || 0, am = hyp(ax, ay) || 1;
  let gx = x - ay / am * G0.form.side, gy = y + ax / am * G0.form.side; if (!stand(game, gx, gy)) { gx = x + ay / am * G0.form.side; gy = y - ax / am * G0.form.side; } if (!stand(game, gx, gy)) { gx = x; gy = y; } // beside her
  for (const q of G.gathers) q.on = false; let gi = 0;
  for (let i2 = 0, i2n = K.heaps.length; i2 < i2n; i2++) { const h = K.heaps[i2]; if (!h.on || hyp(h.x - x, h.y - y) > G0.form.reach) continue; if (gi < G.gathers.length) { const q = G.gathers[gi++]; q.on = true; q.x = h.x; q.y = h.y; q.w = h.kind === KIND.bomb ? h.weight : 1; } remainsTake(game, h); }
  w = Math.min(G0.form.maxWeight, w);
  const maxHp = Math.max(1, (Number(game.save.maxHp) || Number(p?.maxHp) || 100) * golemHpShare(w));
  Object.assign(G, { on: true, where: whereOf(game), map: game.map, area: game.area, x: gx, y: gy, dx: ax / am, dy: ay / am, w, hp: maxHp, maxHp, life: golemLifeFor(w), age: 0, forming: G0.form.seconds,
    shedIn: G0.shed.every, beat: .3, side: 1, second: 0, slamCd: G0.slam.every * .5, slamT: 0, slamHit: false, bileCd: G0.bile.every * .5, bileT: 0, bileHit: false, punchT: 0, punchArm: 0, walk: 0, moving: false, near: true, fed: 0, fedAmt: 0, stuckT: 0,
    targetId: '', target: null, smoke: 0, smokeLeft: 0, wraith: 0, wraithTotal: 0, wraithCd: 0, dashCd: 0, dashT: 0, dashN: 0, burst: 0, grabCd: 0, grabT: 0, grabE: null, groomIn: G0.groom.every, groomT: 0, groomKind: 0, seq: G.seq + 1 });
  G.left = G.life; for (const s of G.wisps) s.on = false; G.stats.formed++;
  fxAt(G, 'form', gx, gy, 1.2, G0.view.flash.form, w); game.message = G0.messages.formed; return w;
}

// ---------------------------------------------------------------- ending
function layRing(game, x, y, n, ring) { for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + i * Math.PI * 2 / n; remainsLay(game, x + Math.cos(a) * ring, y + Math.sin(a) * ring, 'full'); } }
function end(G) { G.on = false; G.target = null; G.targetId = ''; G.forming = 0; G.wraith = 0; G.smoke = 0; G.dashT = 0; G.slamT = 0; G.bileT = 0; G.grabT = 0; G.grabE = null; G.groomT = 0;
  for (let i3 = 0, i3n = G.wisps.length; i3 < i3n; i3++) { const s = G.wisps[i3]; s.on = false; for (let i = 0; i < s.n; i++) s.hits[i] = null; s.n = 0; } for (let i = 0; i < G.dashHits.length; i++) G.dashHits[i] = null; G.dashN = 0; G.lure.fill(null); }
// He falls (slain, or starved): `death.heaps` full heaps where he stood.
function fall(game, G, starved) { const x = G.x, y = G.y; end(G); if (starved) G.stats.fades++; else G.stats.deaths++; layRing(game, x, y, G0.death.heaps, G0.death.ring); fxAt(G, 'fall', x, y, 1.1, G0.view.flash.fall); game.message = starved ? G0.messages.faded : G0.messages.fell; }
// Ends him with no heaps (a town, a new area, her death).
export function clearGolem(game) { const G = game?.corpseGolem; if (!G) return; end(G); for (const b of G.bile) b.on = false; for (const q of G.fx) q.life = 0; for (const q of G.streams) q.life = 0; for (const q of G.gathers) q.on = false; }
// The Ossein Lances (charnel-censer.ts castLances, after its own lances fly): he bursts as a giant Grave Bomb. True when he did.
export function golemDetonate(game, now = Number(game?.lastUpdateNow) || 0) {
  const G = game?.corpseGolem; if (!G?.on || G.forming > 0) return false;
  const w = golemDetonateWeight(G.w, G.hp / G.maxHp), share = golemDetonateShare(w), r = golemDetonateRadius(w), x = G.x, y = G.y, E = game.enemies || [], len = E.length;
  end(G); G.stats.detonations++; G.now = Number(now) || 0;
  for (let i = 0; i < len && i < E.length; i++) { const e = E[i]; if (!hittable(game, e)) continue; if (hyp(fx(e) - x, fy(e) - y) > r + bodyR(e) * .5) continue; (G.ks = share, G.kst = G0.detonate.stun, G.kk = G0.detonate.knock, G.kx = x, G.ky = y, strike(game, G, e)); }
  layRing(game, x, y, G0.detonate.heaps + (w >= G0.detonate.more ? 1 : 0), G0.detonate.ring);
  fxAt(G, 'blast', x, y, r, G0.view.flash.blast, w); game.message = G0.messages.blast; return true;
}
// A lured foe's blow on him (game.ts biteStegoBait while his lure holds). True when it landed.
export function golemBite(game, source, amount) {
  const G = game?.corpseGolem; if (!G?.on || G.forming > 0 || source?.illusion) return false; const a = Math.max(0, Number(amount) || 0) * G0.hp.armor; if (!Number.isFinite(a)) return false;
  G.hp -= a; G.stats.taken += a; if (G.hp <= 0) { G.hp = 0; fall(game, G, false); } return true;
}

// ---------------------------------------------------------------- Wraith form (her Incense on him)
// `n` stacks of her smoke on him (an Orbit Spin tick or a chain swing that takes him in). Returns his stacks (0: he takes none now).
export function golemSmoke(game, n = 1) {
  const G = game?.corpseGolem, W = G0.wraith; if (!G?.on || G.forming > 0 || G.wraithCd > 0 || !(n > 0)) return 0;
  G.stats.smoked += n; G.smokeLeft = W.stackLife;
  if (G.wraith > 0) { G.wraith = Math.max(G.wraith, Math.min(W.seconds, W.most - G.wraithTotal)); return G.smoke; } // a refresh, never past the form's most
  G.smoke = Math.min(W.stacks, G.smoke + Math.floor(n));
  if (G.smoke >= W.stacks) { G.wraith = W.seconds; G.wraithTotal = 0; G.dashCd = .3; G.grabCd = 1; G.stats.wraiths++; fxAt(G, 'wraith', G.x, G.y, 1.3, G0.view.flash.wraith); game.message = G0.messages.wraith; }
  return G.smoke;
}
export const golemWraith = (game) => !!game?.corpseGolem?.on && (Number(game.corpseGolem.wraith) || 0) > 0;
// Whether a reach `r` round (cx, cy) takes him in (an Orbit Spin tick's ring), or the cone along (ax, ay) with `cosH` (> -1: walking, a swing).
export function golemInReach(game, cx, cy, r, ax = 0, ay = 0, cosH = -2) {
  const G = game?.corpseGolem; if (!G?.on || G.forming > 0) return false; const dx = G.x - cx, dy = G.y - cy, d = hyp(dx, dy); if (d > r + .5) return false;
  if (cosH > -1 && d > .3) { const am = hyp(ax, ay) || 1; if ((dx * ax + dy * ay) / (d * am) < cosH) return false; } return true;
}

// ---------------------------------------------------------------- the frame
function pickTarget(game, G) { // her centre on G.hx, G.hy (numbers pass through the record, never boxed into a call)
  const M = G0.move, E = game.enemies || [], cx = G.hx, cy = G.hy;
  const lock = typeof game.lockedTarget === 'function' ? game.lockedTarget() : null;
  if (hittable(game, lock) && hyp(fx(lock) - cx, fy(lock) - cy) <= M.hunt) return lock; // her target first
  let on = null, od = Infinity, near = null, nd = Infinity;
  for (let i = 0; i < E.length; i++) { const e = E[i]; if (!hittable(game, e)) continue; const d = hyp(fx(e) - cx, fy(e) - cy); if (d > M.hunt) continue;
    if (d <= M.guard + bodyR(e) && d < od) { od = d; on = e; } if (d < nd) { nd = d; near = e; } }
  return on || near; // a foe on her, else the nearest to her
}
// Steps him toward (gx, gy) by `dist`; a wall: along one axis, else not at all. Returns the distance moved.
function stepTo(game, G) { const gx = G.gx, gy = G.gy, dist = G.step; // the goal and the stride on the record
  const dx = gx - G.x, dy = gy - G.y, d = hyp(dx, dy); if (!(d > 1e-6) || !(dist > 0)) return 0;
  const k = Math.min(dist, d) / d, nx = G.x + dx * k, ny = G.y + dy * k, ox = G.x, oy = G.y;
  if (stand(game, nx, ny)) { G.x = nx; G.y = ny; } else if (stand(game, nx, G.y)) G.x = nx; else if (stand(game, G.x, ny)) G.y = ny;
  return hyp(G.x - ox, G.y - oy);
}
function face(G) { const dx = G.gx - G.x, dy = G.gy - G.y, m = hyp(dx, dy); if (m > 1e-4) { G.dx = dx / m; G.dy = dy / m; } } // toward G.gx, G.gy
function nearestFood(game, G) {
  const cx = G.hx, cy = G.hy, K = game.remains; if (!K || G.left > G0.feed.hungry) return null; let best = null, bd = G0.feed.seek; // he goes looking only when hungry
  for (let i4 = 0, i4n = K.heaps.length; i4 < i4n; i4++) { const h = K.heaps[i4]; if (!h.on || h.own || G.left + golemHeapValue(h) > G0.feed.cap) continue; const d = hyp(h.x - G.x, h.y - G.y); if (d > bd || hyp(h.x - cx, h.y - cy) > G0.feed.herRange) continue; bd = d; best = h; }
  return best;
}
export function tickCorpseGolem(game, dt, now) {
  const G = game.corpseGolem; if (!G) return;
  if (!(dt >= 0) || !Number.isFinite(dt)) dt = 0; dt = Math.min(dt, .25); G.dt = dt; G.now = Number(now) || 0; // the frame's numbers on the record (the parts read them; none boxed into a call)
  for (let i = 0; i < G.fx.length; i++) { const q = G.fx[i]; if (q.life > 0) q.life = Math.max(0, q.life - dt); }
  for (let i = 0; i < G.streams.length; i++) { const q = G.streams[i]; if (q.life > 0) q.life = Math.max(0, q.life - dt); }
  if (G.fed > 0) G.fed = Math.max(0, G.fed - dt);
  if (G.map !== game.map || G.area !== game.area) { G.map = game.map; G.area = game.area; if (G.where !== whereOf(game)) { clearGolem(game); G.where = whereOf(game); } } // a new area: he stays behind (no heaps)
  tickBile(game, G);
  tickWisps(game, G);
  if (!G.on) return;
  const p = game.player; if (!(p?.hp > 0)) { clearGolem(game); return; }
  const cx = p.x + .5, cy = p.y + .45; G.hx = cx; G.hy = cy;
  if (game.area === 'overworld' && (remainsTown(game, cx, cy) || remainsTown(game, G.x, G.y))) { const x = G.x, y = G.y; clearGolem(game); fxAt(G, 'fall', x, y, 1, G0.view.flash.fall); game.message = G0.messages.town; return; }
  G.age += dt; G.near = hyp(G.x - cx, G.y - cy) <= G0.aura.radius;
  if (G.forming > 0) { G.forming = Math.max(0, G.forming - dt); if (!(G.forming > 0)) for (let i = 0; i < G.gathers.length; i++) G.gathers[i].on = false; return; }
  G.left -= dt; if (G.left <= 0) { G.left = 0; fall(game, G, true); return; }
  // Wraith form's clocks
  const W = G0.wraith;
  if (G.wraithCd > 0) G.wraithCd = Math.max(0, G.wraithCd - dt);
  if (G.smoke > 0 && !(G.wraith > 0)) { G.smokeLeft -= dt; if (G.smokeLeft <= 0) { G.smoke = 0; G.smokeLeft = 0; } }
  if (G.wraith > 0) { G.wraith -= dt; G.wraithTotal += dt; if (G.wraith <= 0 || G.wraithTotal >= W.most) { G.wraith = 0; G.wraithCd = W.cooldown; G.smoke = 0; G.smokeLeft = 0; G.burst = 0; } }
  if (G.burst > 0) G.burst = Math.max(0, G.burst - dt);
  // he sheds a husk of his own
  G.shedIn -= dt; if (G.shedIn <= 0) { G.shedIn += G0.shed.every; const a = G.seq * 1.7 + G.age; const h = remainsLay(game, G.x + Math.cos(a) * .5, G.y + .25 + Math.sin(a) * .2, 'husk'); if (h) { h.own = true; G.stats.shed++; } }
  golemEat(game, G);
  // the dash in flight (Wraith form) carries him
  if (G.dashT > 0) { tickDash(game, G); return; }
  golemAct(game, G);
}
// He eats: one heap within his reach a frame, when its time fits under the cap.
function golemEat(game, G) {
  if (G.left > G0.feed.hungry) return; // sated: her heaps stay hers
  { const K = game.remains; if (K) for (let i5 = 0, i5n = K.heaps.length; i5 < i5n; i5++) { const h = K.heaps[i5]; if (!h.on || h.own || hyp(h.x - G.x, h.y - G.y) > G0.feed.reach) continue; const v = golemHeapValue(h); if (G.left + v > G0.feed.cap) continue;
    let s = G.streams[0]; for (let i6 = 0, i6n = G.streams.length; i6 < i6n; i6++) { const q = G.streams[i6]; if (!(q.life > 0)) { s = q; break; } if (q.life < s.life) s = q; } s.life = G0.feed.gulp; s.x = h.x; s.y = h.y;
    remainsTake(game, h); G.left = Math.min(G0.feed.cap, G.left + v); G.fed = G0.feed.flash; G.fedAmt = v; G.stats.eaten++; G.stats.gained += v; break; } }
}
// His target, where he stands, and his blows (split from the frame so each part is optimised on its own).
function golemAct(game, G) { const dt = G.dt, now = G.now;
  const W = G0.wraith, wraith = G.wraith > 0;
  if (golemMove(game, G)) return;
  golemFight(game, G, wraith, W);
}
function golemMove(game, G) { const dt = G.dt;
  const cx = G.hx, cy = G.hy, W = G0.wraith, wraith = G.wraith > 0;
  const busy = G.slamT > 0 || G.bileT > 0 || G.grabT > 0;
  let e = G.target && hittable(game, G.target) && hyp(fx(G.target) - cx, fy(G.target) - cy) <= G0.move.hunt * 1.2 ? G.target : null;
  if (!e || (G.beat <= 0 && !busy && !(G.second > 0))) e = pickTarget(game, G); // re-chosen between blows
  G.target = e; G.targetId = e ? String(e.id) : '';
  if (hyp(G.x - cx, G.y - cy) > G0.move.leash) { hop(game, G, cx, cy); return true; }
  const speed = G0.move.speed * (wraith ? W.speed : 1) * (G.burst > 0 ? W.dash.burst : 1);
  let gx = G.x, gy = G.y, want = false;
  if (e) G.groomT = 0; // a foe breaks it off (a step or two while grooming does not)
  if (e) { const ex = fx(e), ey = fy(e), vx = ex - cx, vy = ey - cy, vm = hyp(vx, vy) || 1, stop = bodyR(e) * .6 + (wraith ? W.blade.reach : G0.punch.reach) * .8; // between her and it: on her side of it
    gx = ex - vx / vm * stop - vy / vm * G0.move.flank * G.sideSign; gy = ey - vy / vm * stop + vx / vm * G0.move.flank * G.sideSign; /* on her side of it and a step to the flank (Close View's camera behind her sees past him); still in reach */ want = hyp(gx - G.x, gy - G.y) > .15; G.gx = ex; G.gy = ey; face(G); }
  else { const food = nearestFood(game, G);
    if (food) { gx = food.x; gy = food.y; want = true; G.gx = gx; G.gy = gy; face(G); }
    else { tickGroom(G); const aim = game.save?.lastAim, ax = Number(aim?.x) || 0, ay = Number(aim?.y) || 1, am = hyp(ax, ay) || 1, F = G0.move.follow; gx = cx + ax / am * F * .6 + ay / am * F * .8 * G.sideSign; gy = cy + ay / am * F * .6 - ax / am * F * .8 * G.sideSign; // at her shoulder, a little ahead (in sight of Close View's camera behind her)
      want = hyp(gx - G.x, gy - G.y) > G0.move.stand; if (want) { G.gx = gx; G.gy = gy; face(G); } } }
  G.moving = false;
  if (want && !busy) { G.gx = gx; G.gy = gy; G.step = speed * dt; const moved = stepTo(game, G); G.walk += moved; G.moving = moved > 1e-4;
    if (moved < speed * dt * .25 && hyp(gx - G.x, gy - G.y) > .3) { G.stuckT += dt; if (G.stuckT >= G0.stuck.hop) { hop(game, G, cx, cy); return true; }
      if (G.stuckT >= G0.stuck.side) { const sx = -G.dy * G.sideSign, sy = G.dx * G.sideSign; G.gx = G.x + sx; G.gy = G.y + sy; G.step = speed * dt; if (!(stepTo(game, G) > 0)) G.sideSign = -G.sideSign; } }
    else G.stuckT = 0; }
  else G.stuckT = 0;
  return false;
}
function golemFight(game, G, wraith, W) { const dt = G.dt, now = G.now;
  const e = G.target;
  G.beat = Math.max(0, G.beat - dt); G.slamCd = Math.max(0, G.slamCd - dt); G.bileCd -= dt; G.dashCd = Math.max(0, G.dashCd - dt); G.grabCd = Math.max(0, G.grabCd - dt);
  if (G.punchT > 0) G.punchT = Math.max(0, G.punchT - dt);
  if (G.slamT > 0) { tickSlam(game, G); return; }
  if (G.bileT > 0) { tickBileCast(game, G); return; }
  if (G.grabT > 0) { tickGrab(game, G); return; }
  if (G.bileCd < -G0.bile.force) G.bileCd = -G0.bile.force;
  if (!e) { G.second = 0; return; }
  const gap = hyp(fx(e) - G.x, fy(e) - G.y) - bodyR(e), reach = wraith ? W.blade.reach : G0.punch.reach;
  if (wraith && G.dashCd <= 0 && gap >= W.dash.min && gap <= W.dash.range) { startDash(G, e); return; }
  if (G.bileCd <= 0 && gap <= G0.bile.reach && !(G.second > 0)) { const n = countNear(game, G);
    if (n >= G0.bile.cluster || G.bileCd <= -(G0.bile.force - G0.bile.every)) { G.bileT = G0.bile.windup + G0.bile.spray; G.bileHit = false; G.bileAx = G.dx; G.bileAy = G.dy; G.bileCd = G0.bile.every; return; } }
  if (gap > reach) { G.second = 0; return; }
  if (wraith && G.grabCd <= 0 && G.beat <= 0 && grabbable(e) && gap <= W.grab.reach) { G.grabT = W.grab.hold; G.grabE = e; G.grabX = fx(e); G.grabY = fy(e); G.grabCd = W.grab.every; G.stats.grabs++; G.side = -G.side;
    (G.ks = 0, G.kst = W.grab.stun, G.kk = 0, G.kx = G.x, G.ky = G.y, strike(game, G, e)); fxAt(G, 'grab', fx(e), fy(e), .5, G0.view.flash.grab, 1, G.side); return; } // an upper hand takes it (the stun holds it)
  if (G.slamCd <= 0 && G.beat <= 0) { G.slamT = G0.slam.windup + G0.slam.recover; G.slamHit = false; G.slamCd = G0.slam.every; G.beat = G0.slam.windup + G0.slam.recover; return; }
  // the four arms: LEFT-LEFT, then RIGHT-RIGHT (the upper arm, then the lower a moment after); fists, or in Wraith form the axe and the cleavers
  const gapT = wraith ? W.blade.gap : G0.punch.gap;
  if (G.beat <= 0) { G.beat = wraith ? G0.punch.beat * W.blade.beat : G0.punch.beat; G.side = -G.side; G.second = gapT; blowArm(game, G, e, 0, now, wraith); }
  else if (G.second > 0) { G.second -= dt; if (G.second <= 0) { G.second = 0; blowArm(game, G, e, 1, now, wraith); } }
}
function hop(game, G, cx, cy) { G.stats.hops++; const ox = G.x, oy = G.y; let x = cx - .9 * G.sideSign, y = cy + .3; if (!stand(game, x, y)) { x = cx + .9 * G.sideSign; if (!stand(game, x, y)) { x = cx; y = cy; } } G.x = x; G.y = y; G.stuckT = 0; G.slamT = 0; G.bileT = 0; fxAt(G, 'hop', ox, oy, .8, G0.view.flash.hop); fxAt(G, 'hop', x, y, .8, G0.view.flash.hop); }
function countNear(game, G) { const x = G.x, y = G.y, r = G0.bile.reach; let n = 0; const E = game.enemies || []; for (let i = 0; i < E.length; i++) { const e = E[i]; if (hittable(game, e) && hyp(fx(e) - x, fy(e) - y) <= r + bodyR(e) * .5) n++; } return n; }
// Grooming (idle): a wipe, a scratch or a bone picked off and flicked away, on its own clock (`groom`).
function tickGroom(G) { const dt = G.dt;
  const Gr = G0.groom; if (G.groomT > 0) { G.groomT = Math.max(0, G.groomT - dt); if (G.groomKind === 3 && !G.groomFlicked && G.groomT <= Gr.seconds * .35) { G.groomFlicked = true; fxAt(G, 'flick', G.x - G.dy * G.side * .4, G.y + G.dx * G.side * .4, .6, G0.view.flash.flick, 1, G.side); } return; }
  G.groomIn -= dt; if (G.groomIn > 0) return; G.stats.grooms++; G.groomKind = 1 + (G.stats.grooms + G.seq) % Gr.kinds; G.groomT = Gr.seconds; G.groomFlicked = false; G.side = -G.side;
  G.groomIn = Gr.every + Gr.jitter * (((G.stats.grooms * 7 + G.seq * 3) % 5) / 4 - .5) * 2;
}
// Who an upper hand may grab: an ordinary foe (never a boss, a world beast, an elite or a set piece's anchor).
const grabbable = (e) => !!e && !e.boss && !e.worldBeast && !e.elite && !e.questingBeast && !e.pentBoss && !e.farArrayBoss && !e.anchored && bodyR(e) <= .6;
function tickGrab(game, G) { const dt = G.dt, now = G.now;
  const W = G0.wraith.grab, e = G.grabE; G.grabT = Math.max(0, G.grabT - dt);
  if (!hittable(game, e)) { G.grabT = 0; G.grabE = null; return; }
  if (G.grabT > 0) return;
  (G.ks = W.share, G.kst = .25, G.kk = W.knock, G.kx = G.x, G.ky = G.y, strike(game, G, e)); fxAt(G, 'slam', fx(e), fy(e), .8, G0.view.flash.slam); G.grabE = null; // slammed down
}
// One arm's blow: the upper (`arm` 0) or the lower (1) of the side whose beat it is. A fist (a point before him); in Wraith form the
// beat opens with the lower arm's chop (the axe or the cleaver) (an arc, and its smoke wisp) and the upper fist follows with a punch.
function blowArm(game, G, e, arm, now, wraith) {
  const E = game.enemies || [], len = E.length; G.punchArm = arm; let hit = false;
  if (wraith && arm === 0) { const T = G0.wraith.blade, cosH = Math.cos(T.degrees / 2 * Math.PI / 180); G.punchT = T.pose; G.punchMax = T.pose; G.stats.swings++;
    for (let i = 0; i < len && i < E.length; i++) { const q = E[i]; if (!hittable(game, q)) continue; const dx = fx(q) - G.x, dy = fy(q) - G.y, d = hyp(dx, dy); if (d > T.reach + bodyR(q) * .5 || (d > .3 && (dx * G.dx + dy * G.dy) / d < cosH)) continue; (G.ks = T.share, G.kst = T.stun, G.kk = .08, G.kx = G.x, G.ky = G.y, strike(game, G, q)); hit = true; }
    fxAt(G, 'swing', G.x, G.y, T.reach, G0.view.flash.swing, arm, G.side); fireWisp(G, e); return hit; }
  const P = G0.punch, sx = -G.dy * G.side, sy = G.dx * G.side, x = G.x + G.dx * P.ahead + sx * .25, y = G.y + G.dy * P.ahead + sy * .25, share = weightShare(G, P.share, P.perWeight);
  G.punchT = P.pose; G.punchMax = P.pose; G.stats.punches++;
  for (let i = 0; i < len && i < E.length; i++) { const q = E[i]; if (!hittable(game, q)) continue; if (q !== e && hyp(fx(q) - x, fy(q) - y) > P.radius + bodyR(q) * .5) continue; (G.ks = share, G.kst = P.stun, G.kk = P.knock, G.kx = G.x, G.ky = G.y, strike(game, G, q)); hit = true; }
  if (hit) fxAt(G, 'punch', x, y, .35, G0.view.flash.punch, arm, G.side);
  return hit;
}
function tickSlam(game, G) { const dt = G.dt, now = G.now;
  const S = G0.slam; G.slamT = Math.max(0, G.slamT - dt);
  if (!G.slamHit && G.slamT <= S.recover) { G.slamHit = true; G.stats.slams++; const x = G.x + G.dx * S.ahead, y = G.y + G.dy * S.ahead, share = weightShare(G, S.share, S.perWeight), E = game.enemies || [], len = E.length;
    for (let i = 0; i < len && i < E.length; i++) { const e = E[i]; if (!hittable(game, e) || hyp(fx(e) - x, fy(e) - y) > S.radius + bodyR(e) * .5) continue; (G.ks = share, G.kst = S.stun, G.kk = S.knock, G.kx = x, G.ky = y, strike(game, G, e)); }
    fxAt(G, 'slam', x, y, S.radius, G0.view.flash.slam); }
}
function tickBileCast(game, G) { const dt = G.dt, now = G.now;
  const B = G0.bile; G.bileT = Math.max(0, G.bileT - dt);
  if (!G.bileHit && G.bileT <= B.spray) { G.bileHit = true; G.stats.biles++; const cosH = Math.cos(B.degrees / 2 * Math.PI / 180), E = game.enemies || [], len = E.length;
    for (let i = 0; i < len && i < E.length; i++) { const e = E[i]; if (!hittable(game, e)) continue; const dx = fx(e) - G.x, dy = fy(e) - G.y, d = hyp(dx, dy); if (d > B.reach + bodyR(e) * .5 || (d > .3 && (dx * G.bileAx + dy * G.bileAy) / d < cosH)) continue; (G.ks = B.share, G.kst = .1, G.kk = 0, G.kx = G.x, G.ky = G.y, strike(game, G, e)); }
    for (let k = 0; k < B.pools; k++) { let q = G.bile[0]; for (let i7 = 0, i7n = G.bile.length; i7 < i7n; i7++) { const b = G.bile[i7]; if (!b.on) { q = b; break; } if (b.left < q.left) q = b; } const a = Math.atan2(G.bileAy, G.bileAx) + (k - (B.pools - 1) / 2) * .6, d = B.reach * (.45 + .3 * (k % 2));
      q.on = true; q.x = G.x + Math.cos(a) * d; q.y = G.y + Math.sin(a) * d; q.left = B.life; q.tick = B.tick.every; q.seed = (G.stats.biles * 1.37 + k) % 6.283; }
    fxAt(G, 'bile', G.x, G.y, B.reach, G0.view.flash.bile, 1, Math.atan2(G.bileAy, G.bileAx)); }
}
function tickBile(game, G) { const dt = G.dt, now = G.now;
  const T = G0.bile.tick; let any = false; for (let i = 0; i < G.bile.length; i++) if (G.bile[i].on) { any = true; break; } if (!any) return; const E = game.enemies || [], len = E.length;
  for (let i8 = 0, i8n = G.bile.length; i8 < i8n; i8++) { const b = G.bile[i8]; if (!b.on) continue; b.left -= dt; if (b.left <= 0) { b.on = false; continue; } b.tick -= dt; if (b.tick > 0) continue; b.tick += T.every;
    for (let i = 0; i < len && i < E.length; i++) { const e = E[i]; if (!hittable(game, e) || hyp(fx(e) - b.x, fy(e) - b.y) > T.radius + bodyR(e) * .5) continue; (G.ks = T.share, G.kst = 0, G.kk = 0, G.kx = b.x, G.ky = b.y, strike(game, G, e)); G.stats.bileTicks++; } }
}
function startDash(G, e) {
  const D = G0.wraith.dash, dx = fx(e) - G.x, dy = fy(e) - G.y, d = hyp(dx, dy) || 1, len = Math.min(D.length, d + .8);
  G.dashT = D.time; G.dashVx = dx / d * len / D.time; G.dashVy = dy / d * len / D.time; G.dx = dx / d; G.dy = dy / d; G.dashN = 0; for (let i = 0; i < G.dashHits.length; i++) G.dashHits[i] = null; G.dashCd = D.every; G.stats.dashes++;
}
function tickDash(game, G) { const dt = G.dt, now = G.now;
  const D = G0.wraith.dash, step = Math.min(dt, G.dashT), ox = G.x, oy = G.y; G.dashT = Math.max(0, G.dashT - dt);
  const nx = G.x + G.dashVx * step, ny = G.y + G.dashVy * step; if (stand(game, nx, ny)) { G.x = nx; G.y = ny; } else G.dashT = 0; // a wall ends it
  G.walk += hyp(G.x - ox, G.y - oy); const E = game.enemies || [], len = E.length;
  for (let i = 0; i < len && i < E.length && G.dashN < G.dashHits.length; i++) { const e = E[i]; if (!hittable(game, e)) continue; let seen = false; for (let k = 0; k < G.dashN; k++) if (G.dashHits[k] === e) { seen = true; break; } if (seen) continue;
    if (segDist(fx(e), fy(e), ox, oy, G.x, G.y) > D.width / 2 + bodyR(e)) continue; G.dashHits[G.dashN++] = e; (G.ks = D.share, G.kst = D.stun, G.kk = .2, G.kx = G.x, G.ky = G.y, strike(game, G, e)); }
  if (!(G.dashT > 0)) { for (let k = 0; k < G.dashHits.length; k++) G.dashHits[k] = null; G.dashN = 0; G.burst = D.burstFor; }
}
function fireWisp(G, e) {
  let s = null; for (let i = 0; i < G.wisps.length; i++) if (!G.wisps[i].on) { s = G.wisps[i]; break; } if (!s) return false; // the pool is full: no wisp this swing
  const dx = fx(e) - G.x, dy = fy(e) - G.y, d = hyp(dx, dy) || 1, sx = -G.dy * G.side * .35, sy = G.dx * G.side * .35;
  s.on = true; s.x = G.x + dx / d * .5 + sx; s.y = G.y + dy / d * .5 + sy; s.dx = dx / d; s.dy = dy / d; s.dist = 0; s.age = 0; s.seed = (G.stats.wisps * 2.399) % 6.283; for (let i = 0; i < s.n; i++) s.hits[i] = null; s.n = 0; G.stats.wisps++; return true;
}
function tickWisps(game, G) { const dt = G.dt, now = G.now;
  const S = G0.wraith.wisp, E = game.enemies || [], len = E.length;
  for (let i9 = 0, i9n = G.wisps.length; i9 < i9n; i9++) { const s = G.wisps[i9]; if (!s.on) continue; s.age += dt; const step = S.speed * dt; s.x += s.dx * step; s.y += s.dy * step; s.dist += step;
    if (s.dist >= S.range || !stand(game, s.x, s.y)) { s.on = false; for (let i = 0; i < s.n; i++) s.hits[i] = null; s.n = 0; continue; }
    for (let i = 0; i < len && i < E.length && s.n < s.hits.length; i++) { const e = E[i]; if (!hittable(game, e)) continue; let seen = false; for (let k = 0; k < s.n; k++) if (s.hits[k] === e) { seen = true; break; } if (seen) continue;
      if (hyp(fx(e) - s.x, fy(e) - s.y) > S.width / 2 + bodyR(e)) continue; s.hits[s.n++] = e; (G.ks = S.share, G.kst = S.stun, G.kk = .05, G.kx = s.x, G.ky = s.y, strike(game, G, e)); } }
}
function segDist(px, py, ax, ay, bx, by) { const vx = bx - ax, vy = by - ay, l2 = vx * vx + vy * vy, t = l2 > 1e-12 ? Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / l2)) : 0; return hyp(px - ax - vx * t, py - ay - vy * t); }

// ---------------------------------------------------------------- the lure (game.ts golemLure: the Stego Bait's lure with him as its bait)
// Fills `ids` (cleared) with up to `taunt.max` foes within `taunt.radius` of him that `lures(e)` allows, nearest first. Returns how many.
export function golemLurePick(game, ids, lures) {
  const G = game?.corpseGolem; if (!ids) return 0; ids.clear(); if (!G?.on || G.forming > 0) return 0; const L = G.lure, D = G.lureD, T = G0.taunt, E = game.enemies || []; let n = 0;
  for (let i = 0; i < E.length; i++) { const e = E[i], d = hyp(fx(e) - G.x, fy(e) - G.y); if (d > T.radius || !hittable(game, e) || (lures && !lures(e))) continue; // the cheap test first
    if (n < L.length) { L[n] = e; D[n] = d; n++; continue; } let far = 0; for (let k = 1; k < n; k++) if (D[k] > D[far]) far = k; if (d < D[far]) { L[far] = e; D[far] = d; } }
  for (let k = 0; k < n; k++) { ids.add(L[k].id); L[k] = null; } return n;
}

// ---------------------------------------------------------------- the HUD (charnel-censer-view.ts censerHud appends its text)
const HUD = { on: false, left: 0, life: 0, cap: G0.feed.cap, fed: 0, fedAmt: 0, hp: 0, wraith: 0, smoke: 0, cd: 0, forming: false, text: '' };
export function golemHud(game) {
  const G = game?.corpseGolem; HUD.on = !!G?.on; if (!HUD.on) { HUD.text = ''; return HUD; }
  HUD.left = G.left; HUD.life = G.life; HUD.fed = G.fed; HUD.fedAmt = G.fedAmt; HUD.hp = G.maxHp > 0 ? G.hp / G.maxHp : 0; HUD.wraith = Math.max(0, G.wraith); HUD.smoke = G.smoke; HUD.cd = G.wraithCd; HUD.forming = G.forming > 0;
  HUD.text = ` · GIANT ${Math.ceil(G.left)}s${G.fed > 0 ? ` +${Math.round(G.fedAmt)}s` : ''}${G.wraith > 0 ? ` · WRAITH ${Math.ceil(G.wraith)}s` : G.smoke > 0 ? ` · smoke ${G.smoke}/${G0.wraith.stacks}` : ''}`;
  return HUD;
}

// ---------------------------------------------------------------- exact resume (playerRuntime.corpseGolem)
const r3 = (n) => Math.round((Number(n) || 0) * 1000) / 1000;
const num = (v, lo, hi, d = lo) => { const n = Number(v); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d; };
export function savedGolem(game) {
  const G = game?.corpseGolem; if (!G) return null; const bile = []; for (const b of G.bile) if (b.on) bile.push([r3(b.x), r3(b.y), r3(b.left), r3(b.tick)]);
  if (!G.on && !bile.length) return null;
  return { v: 1, where: G.where || whereOf(game), on: G.on ? 1 : 0, x: r3(G.x), y: r3(G.y), dx: r3(G.dx), dy: r3(G.dy), w: G.w, hp: r3(G.hp), maxHp: r3(G.maxHp), left: r3(G.left), life: r3(G.life), age: r3(G.age), forming: r3(G.forming),
    shedIn: r3(G.shedIn), beat: r3(G.beat), side: G.side, slamCd: r3(G.slamCd), bileCd: r3(G.bileCd), smoke: G.smoke, smokeLeft: r3(G.smokeLeft), wraith: r3(G.wraith), wraithTotal: r3(G.wraithTotal), wraithCd: r3(G.wraithCd), dashCd: r3(G.dashCd), burst: r3(G.burst), seq: G.seq | 0, bile };
}
export function restoreGolem(game, raw) {
  if (game.corpseGolem) clearGolem(game);
  if (!raw || typeof raw !== 'object' || raw.v !== 1 || typeof raw.where !== 'string' || raw.where !== whereOf(game)) return null;
  const G = golemState(game), W = G0.wraith; G.where = raw.where; G.map = game.map; G.area = game.area;
  const bl = Array.isArray(raw.bile) ? raw.bile.slice(0, G.bile.length) : []; let bi = 0;
  for (let i10 = 0, i10n = bl.length; i10 < i10n; i10++) { const a = bl[i10]; if (!Array.isArray(a) || !Number.isFinite(Number(a[0])) || !Number.isFinite(Number(a[1]))) continue; Object.assign(G.bile[bi], { on: true, x: Number(a[0]), y: Number(a[1]), left: num(a[2], 0, G0.bile.life), tick: num(a[3], 0, G0.bile.tick.every), seed: bi }); bi++; }
  const x = Number(raw.x), y = Number(raw.y); if (raw.on !== 1 || !Number.isFinite(x) || !Number.isFinite(y)) return G;
  const w = Math.floor(num(raw.w, G0.form.need, G0.form.maxWeight)), maxHp = num(raw.maxHp, 1, 1e9, 1);
  Object.assign(G, { on: true, x, y, dx: num(raw.dx, -1, 1, 1), dy: num(raw.dy, -1, 1, 0), w, maxHp, hp: num(raw.hp, 0, maxHp, maxHp), life: num(raw.life, 0, G0.feed.cap), left: num(raw.left, 0, G0.feed.cap), age: num(raw.age, 0, 1e7), forming: num(raw.forming, 0, G0.form.seconds),
    shedIn: num(raw.shedIn, 0, G0.shed.every, G0.shed.every), beat: num(raw.beat, 0, G0.slam.windup + G0.slam.recover), side: raw.side === -1 ? -1 : 1, second: 0, slamCd: num(raw.slamCd, 0, G0.slam.every), slamT: 0, slamHit: false, bileCd: num(raw.bileCd, -G0.bile.force, G0.bile.every), bileT: 0, bileHit: false,
    smoke: Math.floor(num(raw.smoke, 0, W.stacks)), smokeLeft: num(raw.smokeLeft, 0, W.stackLife), wraith: num(raw.wraith, 0, W.seconds), wraithTotal: num(raw.wraithTotal, 0, W.most), wraithCd: num(raw.wraithCd, 0, W.cooldown), dashCd: num(raw.dashCd, 0, W.dash.every), burst: num(raw.burst, 0, W.dash.burstFor),
    dashT: 0, dashN: 0, punchT: 0, walk: 0, moving: false, near: false, fed: 0, stuckT: 0, target: null, targetId: '', seq: Math.floor(num(raw.seq, 0, 1e9)) });
  if (!(G.left > 0) || !(G.hp > 0)) G.on = false;
  return G;
}
// Live counts (tests and the bounds check).
export function liveGolem(game) {
  const G = game?.corpseGolem, n = { golem: 0, wisps: 0, bile: 0, fx: 0, streams: 0, gathers: 0, dashHits: 0 }; if (!G) return n;
  n.golem = G.on ? 1 : 0; for (const s of G.wisps) if (s.on) n.wisps++; for (const b of G.bile) if (b.on) n.bile++; for (const q of G.fx) if (q.life > 0) n.fx++; for (const q of G.streams) if (q.life > 0) n.streams++; for (const q of G.gathers) if (q.on) n.gathers++; n.dashHits = G.dashN;
  return n;
}
