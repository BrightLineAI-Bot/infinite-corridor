// The Atlas Stone (Tim, 2026-12-03): a Might primary, a great round stone about the Wayfarer's height across. It is never held:
// equipped, it rolls along behind her wherever she goes (no chain), and Attack bowls it out. This module holds its numbers (ATLAS),
// its rare finds (one at every Infinite tier, through sky-hammer.ts's shared tiered-find helpers), the stone's runtime (the follow,
// the roll, the moon, the rings, the shards, Titan's Hunger), its saved runtime and the drawings; game.ts, weapon-arts.ts (Titan's
// Hunger is the stone's weapon art), awakened-arts.ts (the ring volley) and the renderers call it.
//
// THE FOLLOW (ATLAS.stone): at rest the stone rolls `gap` tiles behind her along the way she last moved, catching up faster the
// further it lags, turning over as it goes (its roll angle is the distance it travelled over its radius). Too far (`snap`: a
// teleport, a new area) it is simply there. It strikes nothing while it follows.
//
// THE ROLL (ATLAS.roll; Tim, 2026-12-03): one stone. Attack bowls it out along the aim from just ahead of her, `range` tiles (her
// melee reach lengthens it: characterStats attackReach and the glyphs' range, as every melee reach; its width, the stone, never
// changes) at `out` tiles a second; at the end it stands `turn` s turning about and rolls home at `back`, caught within `catch`.
// Attack while it rolls out recalls it: it turns about at once if it has rolled `minRecall` tiles, else when it reaches them. Attack
// while it turns or comes home does nothing, except in the perfect window. Every foe it rolls through takes a blow once a pass (a
// per-pass hit list cleared at the turn): out, and again home, recalled or not. A wall on the way out turns it about; a wall on
// the way home and it rematerialises at her side. A blow is game.ts atlasBlow -> artBlow (the weapon's glyphs, on-hit Echoes, the
// stagger; a MELEE source, so every melee-scoped buff reads it). Once caught, the next plain send waits `recoverMs`.
// THE PERFECT CATCH (ATLAS.perfect): Attack from `before` ms before it reaches her to `after` ms after relaunches it at once (no
// wait, no turn) and adds a stack of `per` power, up to `cap`; the launch carries it into all it makes (roll, moon, shard, rings,
// volley; never the nuke). A plain send or the stone coming to rest (`after` passing with no press) loses the stacks.
// ECHO GLYPHS (Tim: Echo 1 a moon, Echo 2 three Saturn rings):
// - THE MOON (ATLAS.moon; one Echo glyph or more): a small moon orbits the stone. Rolling, when it touches a foe it explodes
//   (`blast`, every foe within its radius) and throws a meteor shard (ATLAS.shard) straight out from the stone through that foe:
//   it pierces `pierce` foes, flies `range` tiles and bursts where it ends (walls end it). The moon reforms `reform` s later.
// - THE RINGS (ATLAS.rings; two Echo glyphs or more): three rings round the stone. Rolling, they widen with its distance from
//   her (from `rest` to `max` at full range) and narrow as it comes home, the stone itself never changing size; every foe inside
//   them takes a ring blow once a pass. Ring blows are ice: physical damage as the Great Sweep's (not melee: the full hit route
//   with glyphHost "melee"), and each touches the Great Sweep's freeze meter (game.ts sweepFreezeHit, `freeze`), stacking as it.
// AWAKENED (the ring volley, weapon-arts.ts AWAKENED_ARTS.moves["ring-volley"]): the awakened stone always wears its three rings,
// and each launch throws them off in three directions (the aim and `spread` either side) instead of widening them: each flies
// `range` tiles, piercing `pierce` foes, and never comes back; the stone grows a new set `reform` s later. Ice, as the rings'.
// With Echo 2 too each volley ring is `echoUp` stronger; with Titan's Hunger selected, `up.share` more.
//
// TITAN'S HUNGER (ATLAS.hunger; the stone's weapon art, a Lattice passive: "field:titans-hunger"): selected, the stone's hits fill
// a hunger (`roll` a foe the stone itself strikes, `other` for the moon, shards and rings; at most `perRoll` a roll) instead of the
// three presses every other art is armed by. Full, holding Attack past the grace consumes the stone (weapon-arts.ts tickWeaponArts
// -> game.ts atlasConsumeBegin, the held art's convention, as Technomancer's Broil): the stone sinks into her for `windup` s, then
// a great blast (`nuke`, a weapon art's blow: melee, a charged release) round her, the three rings fly at her target (the lock,
// else the nearest foe within `seek`), the moon shatters into `meteors` meteors falling one each `gap` s on her targets (the lock,
// else the nearest `spread`), and then stone, rings and moon rematerialise round her.
//
// FINDS (ATLAS_FIND): rare world finds, one at every Infinite tier the Wayfarer reaches (sky-hammer.ts tiered finds, own key and
// ring); once one is taken it joins the drops (items.ts FOUND_LOOT, share .1). Never a milestone, never forged.
//
// Save: save.atlasStone (the finds; additive at schema 14, ensureAtlasStone in freshSave and migrateSave) and
// playerRuntime.atlasStone (savedAtlas / restoreAtlas): the stone where it is (following, mid-roll with its hit list), the moon,
// the rings, every shard, volley ring and meteor in flight, the hunger and a consume under way, in its own area, so a reload
// resumes mid-roll or mid-consume exactly. Bounds: one runtime record per Game, fixed pools made once (shards, flying rings,
// meteors, flashes, hit lists), reused. No per-frame allocation.
import { hashSeed } from "./random.ts";
import { SWEEP_FREEZE } from "./great-sweep.ts"; // the rings' ice: the Great Sweep's own freeze build-up (Tim, 2026-12-03)
import { ensureTierFinds, layTierFinds, tierFindScent, openTierFind, chooseTierFinds, liftedView, liftedRecord } from "./sky-hammer.ts";

export const ATLAS = Object.freeze({
  name: "Atlas Stone", key: "primary-atlas-stone", property: "titan",
  text: "A great round stone of weathered granite, carved with faint gold star-lines. It rolls along behind you, and Attack bowls it out through your foes and back again.",
  // items.ts PRIMARY_PROFILES["primary-atlas-stone"]: `range` is the roll's reach (the Reach row), `damage` the base of a hit.
  profile: Object.freeze({ shape: "roll", range: 5, arc: 30, damage: 12 }),
  // The stone: its `radius` (Tim: about her height across), the follow's `gap` behind her, its pace (`follow` tiles a second and
  // `catchUp` more a tile of lag), `snap` (farther than this it is simply there) and `born` (s: a new stone grows in).
  stone: Object.freeze({ radius: .62, gap: 1.05, follow: 3.4, catchUp: 4, snap: 6, born: .35 }),
  // The roll: `range` tiles out at `out`, home at `back`, caught within `catch`; `share` of a normal hit each pass; `step` the
  // sweep's sub-step (no foe is jumped); `maxBack` s at most homing; `hits` the per-pass list (and its cap); `poseMs` her heave.
  // Control (Tim, 2026-12-03): one stone. A press sends it out; a press while it rolls out recalls it, but never before it has
  // rolled `minRecall` tiles (an early press waits for it); it then stands `turn` s turning about and comes home. A press while it
  // comes home does nothing. Steady tapping is therefore out `minRecall`, the turn, and home (see the report's cadence table).
  roll: Object.freeze({ range: 5, minRecall: 2.4, turn: .12, out: 9, back: 11, catch: .7, recoverMs: 160, share: .8, stun: .25, knock: .2, step: .2, maxBack: 3, hits: 12, poseMs: 320 }),
  // The perfect catch (Tim, 2026-12-03): a press from `before` ms before the stone reaches her to `after` ms after relaunches it at
  // once; each in a row adds `per` to the launch's power, up to `cap` stacks; lost when it comes to rest at her side.
  perfect: Object.freeze({ before: 150, after: 100, per: .1, cap: 3 }),
  moon: Object.freeze({ orbit: 1.02, radius: .2, spin: 5.5, tilt: .55, reform: .7, blast: Object.freeze({ radius: .85, share: .4, stun: .15 }) }),
  shard: Object.freeze({ speed: 12, range: 4, radius: .25, pierce: 2, share: .3, stun: .08, burst: Object.freeze({ radius: .95, share: .3 }) }),
  // The rings: `rest` (round the stone at rest) to `max` at full range; `share` a ring blow; `freeze` each blow's touch on the
  // Great Sweep's freeze meter (great-sweep.ts SWEEP_FREEZE: the Mirage blades' touch, as often-striking as they are).
  rings: Object.freeze({ count: 3, rest: .95, max: 2.3, spacing: .14, share: .35, stun: .06, freeze: SWEEP_FREEZE.touch.mirage }),
  volley: Object.freeze({ spread: .55, speed: 11, range: 5.5, radius: .5, pierce: 4, share: .45, echoUp: .15, reform: .9, life: 1, up: Object.freeze({ share: .1 }) }),
  hunger: Object.freeze({ need: 16, perRoll: 4, roll: 1, other: .5, windup: .35, seek: 8, remat: .3, poseMs: 520,
    nuke: Object.freeze({ radius: 3, share: 3, stun: .6, knock: .5 }),
    rings: Object.freeze({ share: .8, speed: 10, turn: 7, life: 1.6, radius: .5, pierce: 4 }),
    meteors: Object.freeze({ count: 10, gap: .07, fall: .3, radius: .75, share: .3, spread: 3, stun: .1 }) }),
  pools: Object.freeze({ shards: 6, rings: 3, meteors: 10, flashes: 10 }),
  item: Object.freeze({ tier: "epic", above: 2 }), // a found stone: its tier and its power `above` the Wayfarer's level
  // Weathered grey granite with faint gold carved star-lines (Atlas bearing the heavens), a pale silver cratered moon, icy
  // blue-white rings; the hunger and the nuke in the star-lines' gold.
  look: Object.freeze({ granite: "#7d7a76", graniteHi: "#a9a59e", graniteDark: "#45423f", speck: "#5c5955", gold: "#e8c25a", goldCore: "#fff1bf", goldDim: "#8a6f2c",
    moon: "#d4d8de", moonHi: "#f4f6f8", moonDark: "#8c929b", ring: "#bfe6ff", ringCore: "#f2fbff", ringGlow: "#6cc4ff", ice: "#9fdcff",
    nuke: "#ffd36b", nukeCore: "#fff6d8", hunger: "#e8c25a", hungerOff: "#3a3428" }),
});

// The look's motion (presentation only: no hit area or timing reads it). `close`: Close View's lifted models (close-view.ts
// captureActor; close-view-companion-models.ts ATLAS_MODELS): the stone's roll frames (`frames` of `frameRad` each, the star-lines'
// period), the rings' lift and the meteors' drop. `shake`: Standard View's screen shake on the nuke (none under reduced motion or
// safe mode: renderer.ts).
export const ATLAS_VIEW = Object.freeze({
  close: Object.freeze({ frames: 4, frameRad: Math.PI / 12, ringLift: 1, meteorHeight: 3.2, shardLift: .55, scale: 1 }),
  shake: Object.freeze({ power: .35, ms: 220 }),
  hungerArc: 1.15,
});

// The rare finds: sky-hammer.ts's tiered-find rules on their own versioned key and ring (a new placement rule takes a new key).
export const ATLAS_FIND = Object.freeze({
  v: 1, key: "atlas-stone-find:v1", kind: "titanPlinth", tiers: 40,
  ring: Object.freeze({ min: 4, max: 11, perTier: 1, perTier2: 2, cap: 60 }),
  tries: 48, scent: 1, away: 5, edge: 2,
  name: "A titan's plinth", opened: "An empty titan's plinth", action: "Roll the stone off its plinth", drawn: 1.2,
  scentText: (way) => `The ground hums under your feet, slow and heavy, as if something vast once stood to the ${way}, a section off.`,
});

const plain = (v) => !!v && typeof v === "object" && !Array.isArray(v);
const num = (v, lo, hi, d = 0) => { const n = Number(v); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d; };
export const isAtlasStone = (item) => !!item && (item.id === ATLAS.key || item.name === ATLAS.name || String(item.id || "").startsWith(`${ATLAS.key}-`));
export const atlasWorn = (save) => isAtlasStone(save?.equipment?.primary);

// ---------------------------------------------------------------- the save and the item
export const ensureAtlasStone = (save) => ensureTierFinds(save, "atlasStone", ATLAS_FIND);
export function atlasItem(save, t = 0) {
  const T = ATLAS.item, level = Math.max(1, Math.floor(Number(save?.level) || 1)), power = level + T.above;
  return { id: `${ATLAS.key}-t${Math.max(0, Math.floor(Number(t) || 0))}`, name: ATLAS.name, slot: "primary", power, basePower: power, upgradeRank: 0, property: ATLAS.property, tier: T.tier, affixes: [] };
}
export const chooseAtlasFinds = (save, tier) => chooseTierFinds(save, "atlasStone", ATLAS_FIND, tier);
export const layAtlasFinds = (map, save, tier, rx, ry, firstSeen) => layTierFinds(map, save, "atlasStone", ATLAS_FIND, tier, rx, ry, firstSeen);
export const atlasScent = (save, rx, ry) => tierFindScent(save, "atlasStone", ATLAS_FIND, rx, ry);
export const openTitanPlinth = (save, o, store) => openTierFind(save, "atlasStone", ATLAS_FIND, o, atlasItem, store,
  (t) => `A titan's plinth, worn smooth: on it rests a great round stone traced with faint gold star-lines (Infinite tier ${t}). It rolls down after you: the ${ATLAS.name} is yours.`);

// ---------------------------------------------------------------- pure rules
export const atlasEchoes = (game) => Math.max(0, Math.floor(Number(typeof game?.atlasEchoes === "function" ? game.atlasEchoes() : 0) || 0));
export const moonOn = (game) => atlasEchoes(game) >= 1;
export const awakenedStone = (game) => !!game?.save?.equipment?.primary?.awakened && atlasWorn(game.save);
export const ringsOn = (game) => atlasEchoes(game) >= 2 || awakenedStone(game);
// The rings' radius with the stone `d` tiles from her, the roll `range` long (Echo 2: widening out, narrowing home).
export const ringRadius = (d, range = ATLAS.roll.range) => { const R = ATLAS.rings, k = Math.max(0, Math.min(1, (Number(d) || 0) / Math.max(.5, Number(range) || ATLAS.roll.range))); return R.rest + (R.max - R.rest) * k; };
// The seconds a roll of `range` takes out and home (a still Wayfarer).
export const rollSeconds = (range = ATLAS.roll.range) => { const R = ATLAS.roll, L = Math.max(0, Number(range) || 0); return L / R.out + Math.max(0, L + .55 - R.catch) / R.back; };

// ---------------------------------------------------------------- the runtime (game.atlas)
const hitList = () => new Array(ATLAS.roll.hits).fill(null);
const freshShard = () => liftedRecord({ on: false, seq: 0, x: 0, y: 0, dx: 1, dy: 0, left: 0, power: 0, n: 0, hits: hitList() });
const freshRing = () => liftedRecord({ on: false, seq: 0, hunger: false, x: 0, y: 0, dx: 1, dy: 0, left: 0, life: 0, power: 0, target: null, tid: "", spin: 0, n: 0, hits: hitList() });
const freshMeteor = () => liftedRecord({ on: false, seq: 0, wait: 0, fall: 0, x: 0, y: 0, target: null, tid: "", power: 0 });
const freshFlash = () => liftedRecord({ life: 0, max: 1, x: 0, y: 0, r: 0, kind: "" });
export function createAtlasState(where = "") {
  const P = ATLAS.pools;
  return { where, seq: 0, launches: 0, hunger: 0, gain: 0, hx: 1, hy: 0, lx: NaN, ly: NaN, perfect: 0, rest: 1e3, caughtFresh: false, readyAt: 0,
    stone: liftedRecord({ mode: "follow", x: NaN, y: NaN, dx: 1, dy: 0, left: 0, trav: 0, recall: false, turnT: 0, range: ATLAS.roll.range, roll: 0, power: 0, backT: 0, born: 0, n: 0, hits: hitList() }),
    moon: liftedRecord({ on: true, a: 0, cool: 0, x: 0, y: 0, z: 0 }),
    rings: liftedRecord({ r: ATLAS.rings.rest, cool: 0, spin: 0, n: 0, hits: hitList() }),
    queue: { on: false, dx: 1, dy: 0, power: 0, range: ATLAS.roll.range }, // a perfect press made before it reached her, held for the catch
    consume: { on: false, t: 0, x: 0, y: 0, power: 0, rr: 0, nuked: false, fired: 0, next: 0, tid: "", target: null },
    shards: Array.from({ length: P.shards }, freshShard), flying: Array.from({ length: P.rings }, freshRing),
    meteors: Array.from({ length: P.meteors }, freshMeteor), flashes: Array.from({ length: P.flashes }, freshFlash),
    foes: [null, null, null], std: null };
}
const whereOf = (game) => (typeof game.orreryWhere === "function" ? game.orreryWhere() : "");
export const atlasState = (game) => (game.atlas ||= createAtlasState(whereOf(game)));
export const atlasHunger = (game) => Math.max(0, Math.min(1, (Number(game?.atlas?.hunger) || 0) / ATLAS.hunger.need));
export const hungerSelected = (game) => typeof game?.atlasHungerOn === "function" && !!game.atlasHungerOn();
export const consuming = (game) => !!game?.atlas?.consume?.on;
export const stoneOut = (game) => { const m = game?.atlas?.stone?.mode; return m === "out" || m === "turn" || m === "back"; };
export const liveAtlas = (game) => { const K = game?.atlas; let shards = 0, rings = 0, meteors = 0, flashes = 0; if (K) { for (const q of K.shards) if (q.on) shards++; for (const q of K.flying) if (q.on) rings++; for (const q of K.meteors) if (q.on) meteors++; for (const q of K.flashes) if (q.life > 0) flashes++; } return { shards, rings, meteors, flashes }; };

const foeOk = (game, e) => !!e && !e.dead && !e.untargetable && !e.hidden && !e.friendly && Number(e.hp) > 0 && (typeof game.miteFoeOk !== "function" || game.miteFoeOk(e));
const bodyR = (e) => Math.max(.28, Number(e?.bodyRadius) || .38);
const pad = (e) => Math.max(0, bodyR(e) - .38);
const fx = (e) => e.x + .5, fy = (e) => e.y + .45;
const open = (game, x, y) => typeof game.artOpen !== "function" || game.artOpen(x, y);
const seen = (q, id) => { for (let i = 0; i < q.n; i++) if (q.hits[i] === id) return true; return false; };
const mark = (q, id) => { if (q.n < q.hits.length) q.hits[q.n++] = id; };
const clearHits = (q) => { q.n = 0; q.hits.fill(null); };
function oldest(list, live) { let o = list[0]; for (const q of list) { if (!live(q)) return q; if (q.seq < o.seq) o = q; } return o; }
function flash(K, kind, x, y, r, life) { let f = K.flashes[0]; for (const q of K.flashes) { if (!(q.life > 0)) { f = q; break; } if (q.life < f.life) f = q; } f.kind = kind; f.x = x; f.y = y; f.r = r; f.life = life; f.max = life; }
// Her centre, and the spot behind her the stone follows to.
const cx = (p) => p.x + .5, cy = (p) => p.y + .45;
function restSpot(K, p) { const S = ATLAS.stone; return [cx(p) - K.hx * S.gap, cy(p) - K.hy * S.gap]; }

// The hunger (Titan's Hunger selected): `amount` from a stone hit, at most `perRoll` a roll; full arms the art.
function feed(game, K, amount) {
  if (!hungerSelected(game) || K.consume.on || !(amount > 0)) return;
  const H = ATLAS.hunger, add = Math.min(amount, Math.max(0, H.perRoll - K.gain)); if (!(add > 0)) return;
  K.gain += add; K.hunger = Math.min(H.need, K.hunger + add);
}
// A blow of the stone's (game.ts hooks): "roll" (artBlow: melee, glyphs, on-hit Echoes), "ring" (ice: physical, the full hit
// route, not melee, the Great Sweep's freeze), "nuke" (the art's own blow: artBlow, a charged release) or "plain" (the moon, shards, meteors: a plain blow).
function strike(game, K, e, amount, now, kind, stun = 0, x = e.x + .5, y = e.y + .45, knock = 0) {
  const a = typeof game.atlasBlow === "function" ? Number(game.atlasBlow(e, amount, now, kind, stun, x, y, knock)) || 0 : 0;
  if (kind === "ring" && typeof game.sweepFreezeHit === "function") game.sweepFreezeHit(e, ATLAS.rings.freeze); // ice: the Great Sweep's freeze, stacking as it does
  if (a > 0 && kind !== "nuke") feed(game, K, kind === "roll" ? ATLAS.hunger.roll : ATLAS.hunger.other);
  return a;
}
function blast(game, K, x, y, r, amount, now, stun, kind = "plain") {
  let n = 0; for (const e of game.enemies || []) if (foeOk(game, e) && Math.hypot(fx(e) - x, fy(e) - y) <= r + pad(e)) { strike(game, K, e, amount, now, kind, stun, x, y); n++; }
  return n;
}

// ---------------------------------------------------------------- Attack (game.ts atlasPress): send, recall, the perfect catch
// The press, by where the one stone is (Tim, 2026-12-03):
// - at her side: sent out (once the catch's `recoverMs` has passed); inside the perfect window after it was caught, a perfect
//   relaunch (no wait);
// - rolling out: recalled (it turns about once it has rolled `minRecall` tiles; an earlier press waits for that);
// - turning about, or coming home outside the perfect window: nothing (and nothing is spoiled: a later press may still be perfect);
// - coming home within `perfect.before` ms of reaching her: the perfect relaunch, held until it reaches her (so it still rolls home
//   through its foes) and then sent straight back out along the aim of the press, with no turn and no wait.
// A perfect relaunch adds a stack of the perfect buff (ATLAS.perfect: `per` more power a stack, up to `cap` stacks), carried by
// that launch into everything it makes (the roll, the moon, the shards, the rings, the volley); the stacks are lost when the stone
// comes to rest at her side (the window after its catch passes with no press). Returns what the press did.
export function pressStone(game, now, d, power, range = ATLAS.roll.range) {
  const K = atlasState(game), S = K.stone, R = ATLAS.roll, P = ATLAS.perfect, p = game.player; if (K.where !== whereOf(game)) resetArea(game, K);
  if (!p || K.consume.on || S.mode === "gone") return "none";
  if (S.mode === "out") { if (S.trav >= R.minRecall - 1e-9) turnAbout(K); else S.recall = true; return "recall"; }
  if (S.mode === "turn") return "none";
  if (S.mode === "back") {
    const eta = Math.max(0, Math.hypot(cx(p) - S.x, cy(p) - S.y) - R.catch) / R.back * 1000;
    if (eta > P.before) return "none"; // too early: ignored (Tim: it must not spoil a perfect press to come)
    if (K.queue.on) return "none"; // already caught in time
    // In the window: the relaunch is held until it reaches her (it still rolls home through its foes), then goes at once.
    const Q = K.queue, dx = Number(d?.x) || 0, dy = Number(d?.y) || 0, m = Math.hypot(dx, dy) || 1;
    Q.on = true; Q.dx = dx / m; Q.dy = dy / m; Q.power = Math.max(0, Number(power) || 0); Q.range = Math.max(1, Number(range) || R.range); return "perfect";
  }
  const fresh = K.caughtFresh && K.rest * 1000 <= P.after; // mode follow
  if (fresh) return launch(game, K, now, d, power, range, true) ? "perfect" : "none";
  if (now < K.readyAt) return "none";
  return launch(game, K, now, d, power, range, false) ? "launch" : "none";
}
function launch(game, K, now, d, power, range, perfect) {
  const S = K.stone, p = game.player, P = ATLAS.perfect;
  K.perfect = perfect ? Math.min(P.cap, K.perfect + 1) : 0; K.caughtFresh = false; K.rest = 0;
  const dx = Number(d?.x) || 0, dy = Number(d?.y) || 0, m = Math.hypot(dx, dy) || 1;
  S.mode = "out"; S.dx = dx / m; S.dy = dy / m; S.x = cx(p) + S.dx * .55; S.y = cy(p) + S.dy * .55; S.range = Math.max(1, Number(range) || ATLAS.roll.range); S.left = S.range; S.trav = 0; S.recall = false; S.turnT = 0;
  S.power = Math.max(0, Number(power) || 0) * perfectScale(K.perfect); S.backT = 0; S.born = 0; clearHits(S); clearHits(K.rings); K.gain = 0; K.launches++;
  if (perfect) flash(K, "perfect", S.x, S.y, ATLAS.stone.radius * 1.6, .32);
  if (awakenedStone(game) && K.rings.cool <= 0) volley(game, K, now);
  return true;
}
// The held perfect relaunch, the moment it reaches her.
function relaunch(game, K, now) { const Q = K.queue; Q.on = false; PD.x = Q.dx; PD.y = Q.dy; launch(game, K, now, PD, Q.power, Q.range, true); }
const PD = { x: 1, y: 0 };
export const perfectScale = (n) => 1 + ATLAS.perfect.per * Math.max(0, Math.min(ATLAS.perfect.cap, Math.floor(Number(n) || 0)));
export const perfectStacks = (game) => Math.max(0, Math.floor(Number(game?.atlas?.perfect) || 0));
// Bowls the stone out along `d` (tests and the harness: a plain send from rest, whatever the catch's wait).
export function launchStone(game, now, d, power, range = ATLAS.roll.range) {
  const K = atlasState(game); if (K.where !== whereOf(game)) resetArea(game, K);
  if (K.consume.on || K.stone.mode !== "follow" || !game.player) return false;
  return launch(game, K, now, d, power, range, false);
}
function turnAbout(K) { const S = K.stone; S.mode = "turn"; S.turnT = ATLAS.roll.turn; S.recall = false; clearHits(S); clearHits(K.rings); K.gain = Math.min(K.gain, ATLAS.hunger.perRoll); }
// The awakened ring volley: the three rings thrown off along the aim and `spread` either side; they never come back.
function volley(game, K, now) {
  const V = ATLAS.volley, S = K.stone, up = typeof game.atlasVolleyUp === "function" && game.atlasVolleyUp(), share = V.share * (1 + (atlasEchoes(game) >= 2 ? V.echoUp : 0) + (up ? V.up.share : 0)), a0 = Math.atan2(S.dy, S.dx);
  for (let i = 0; i < ATLAS.pools.rings; i++) {
    const q = oldest(K.flying, (o) => o.on), a = a0 + (i - 1) * V.spread; K.seq = (K.seq + 1) % 1e9;
    Object.assign(q, { on: true, seq: K.seq, hunger: false, x: S.x, y: S.y, dx: Math.cos(a), dy: Math.sin(a), left: V.range, life: V.life, power: S.power * share, target: null, tid: "", spin: i * 2.1 }); clearHits(q);
  }
  K.rings.cool = V.reform;
}

// ---------------------------------------------------------------- Titan's Hunger (weapon-arts.ts -> game.ts atlasConsumeBegin)
export const hungerFull = (game) => (Number(game?.atlas?.hunger) || 0) >= ATLAS.hunger.need - 1e-9;
// Her targets: the lock (every one of them), else up to `n` nearest foes within `seek` of (x, y), into K.foes. Returns how many.
function targets(game, K, x, y, n) {
  for (let i = 0; i < K.foes.length; i++) K.foes[i] = null; const seek = ATLAS.hunger.seek;
  const lock = typeof game.reachLock === "function" ? game.reachLock() : null;
  if (lock && foeOk(game, lock) && Math.hypot(fx(lock) - x, fy(lock) - y) <= seek * 1.5) { K.foes[0] = lock; return 1; }
  let m = 0; const cap = Math.min(n, K.foes.length);
  for (const e of game.enemies || []) {
    if (!foeOk(game, e)) continue; const d = Math.hypot(fx(e) - x, fy(e) - y); if (d > seek + bodyR(e)) continue;
    if (m < cap) { K.foes[m++] = e; continue; }
    let far = 0, fd = -1; for (let i = 0; i < m; i++) { const q = K.foes[i], qd = Math.hypot(fx(q) - x, fy(q) - y); if (qd > fd) { fd = qd; far = i; } }
    if (d < fd) K.foes[far] = e;
  }
  for (let i = 0; i < m; i++) for (let j = i + 1; j < m; j++) if (Math.hypot(fx(K.foes[j]) - x, fy(K.foes[j]) - y) < Math.hypot(fx(K.foes[i]) - x, fy(K.foes[i]) - y)) { const t = K.foes[i]; K.foes[i] = K.foes[j]; K.foes[j] = t; } // nearest first
  return m;
}
// Begins the consume: the hunger full, the stone home or out (it is drawn in either way). `power`: a normal hit; `rr` the
// charged release (hit-cast-passives.ts Rapid Reload). True when it begins.
export function consumeStone(game, now, power, rr = 0) {
  const K = atlasState(game), p = game.player; if (K.where !== whereOf(game)) resetArea(game, K);
  if (!p || !(p.hp > 0) || K.consume.on || !hungerFull(game)) return false;
  const C = K.consume, m = targets(game, K, cx(p), cy(p), 1);
  Object.assign(C, { on: true, t: 0, x: cx(p), y: cy(p), power: Math.max(0, Number(power) || 0), rr: Number(rr) || 0, nuked: false, fired: 0, next: 0, target: m ? K.foes[0] : null, tid: m ? String(K.foes[0].id ?? "") : "" });
  const S = K.stone; if (S.mode !== "gone") flash(K, "absorb", S.x, S.y, ATLAS.stone.radius, ATLAS.hunger.windup);
  S.mode = "gone"; clearHits(S); K.moon.on = false; K.hunger = 0; K.gain = 0; K.queue.on = false;
  return true;
}
function consumeTick(game, K, t, now) {
  const C = K.consume, H = ATLAS.hunger, M = H.meteors, p = game.player; C.t += t;
  if (p) { C.x = cx(p); C.y = cy(p); }
  if (!C.nuked && C.t >= H.windup) {
    C.nuked = true; const N = H.nuke; blast(game, K, C.x, C.y, N.radius, C.power * N.share, now, N.stun, "nuke");
    if (typeof game.atlasShake === "function") game.atlasShake(now);
    flash(K, "nuke", C.x, C.y, N.radius, .9);
    if (C.target && !foeOk(game, C.target)) C.target = null;
    if (!C.target) { const m = targets(game, K, C.x, C.y, 1); C.target = m ? K.foes[0] : null; C.tid = C.target ? String(C.target.id ?? "") : ""; }
    const R = H.rings; // the three rings at her target
    for (let i = 0; i < ATLAS.pools.rings; i++) {
      const q = oldest(K.flying, (o) => o.on), a = (C.target ? Math.atan2(fy(C.target) - C.y, fx(C.target) - C.x) : Math.atan2(K.hy, K.hx)) + (i - 1) * 1.1; K.seq = (K.seq + 1) % 1e9;
      Object.assign(q, { on: true, seq: K.seq, hunger: true, x: C.x + Math.cos(a) * .6, y: C.y + Math.sin(a) * .6, dx: Math.cos(a), dy: Math.sin(a), left: R.speed * R.life, life: R.life, power: C.power * R.share, target: C.target, tid: C.tid, spin: i * 2.1 }); clearHits(q);
    }
    C.next = 0;
  }
  if (C.nuked && C.fired < M.count) { // the moon's shards, one each `gap` s, on her targets in turn
    C.next -= t;
    while (C.fired < M.count && C.next <= 0) {
      C.next += M.gap; const m = targets(game, K, C.x, C.y, M.spread), e = m ? K.foes[C.fired % m] : null, q = oldest(K.meteors, (o) => o.on);
      const j = (hashSeed(`atlas-meteor:${K.launches}:${C.fired}`) % 1000) / 1000, ang = j * Math.PI * 2, off = e ? .25 * j : 1.2 + 1.5 * j; K.seq = (K.seq + 1) % 1e9;
      Object.assign(q, { on: true, seq: K.seq, wait: 0, fall: M.fall, x: (e ? fx(e) : C.x + K.hx * 2.5) + Math.cos(ang) * off, y: (e ? fy(e) : C.y + K.hy * 2.5) + Math.sin(ang) * off, target: e, tid: e ? String(e.id ?? "") : "", power: C.power * M.share });
      C.fired++;
    }
  }
  if (C.nuked && C.fired >= M.count && C.t >= H.windup + M.count * M.gap + M.fall + H.remat) remat(game, K);
}
// Stone, rings and moon come back round her.
function remat(game, K) {
  const p = game.player, S = K.stone; K.consume.on = false; K.consume.target = null;
  if (p) { const [x, y] = restSpot(K, p); S.x = x; S.y = y; }
  S.mode = "follow"; S.born = ATLAS.stone.born; S.left = 0; clearHits(S); K.moon.on = true; K.moon.cool = 0; K.rings.cool = 0;
  flash(K, "remat", S.x, S.y, ATLAS.stone.radius * 2.2, .55);
}

// ---------------------------------------------------------------- the frame
const segDist = (px, py, ax, ay, bx, by) => { const vx = bx - ax, vy = by - ay, L = vx * vx + vy * vy, k = L > 1e-9 ? Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / L)) : 0; return Math.hypot(px - ax - vx * k, py - ay - vy * k); };
// The stone's sweep at its new place (x, y): every foe it touches not yet struck this pass; then the moon and the rings.
function sweep(game, K, now, x, y) {
  const S = K.stone, R = ATLAS.roll, p = game.player;
  for (const e of game.enemies || []) {
    if (!foeOk(game, e) || seen(S, e.id)) continue;
    if (Math.hypot(fx(e) - x, fy(e) - y) > ATLAS.stone.radius + bodyR(e)) continue;
    mark(S, e.id); strike(game, K, e, S.power * R.share, now, "roll", R.stun, x, y, R.knock);
  }
  const Mo = K.moon;
  if (moonOn(game) && Mo.on && Mo.cool <= 0) for (const e of game.enemies || []) {
    if (!foeOk(game, e) || Math.hypot(fx(e) - Mo.x, fy(e) - Mo.y) > ATLAS.moon.radius + bodyR(e)) continue;
    const B = ATLAS.moon.blast; blast(game, K, Mo.x, Mo.y, B.radius, S.power * B.share, now, B.stun); flash(K, "moon", Mo.x, Mo.y, B.radius, .45);
    let dx = Mo.x - x, dy = Mo.y - y; const m = Math.hypot(dx, dy) || 1; dx /= m; dy /= m;
    const q = oldest(K.shards, (o) => o.on); K.seq = (K.seq + 1) % 1e9;
    Object.assign(q, { on: true, seq: K.seq, x: Mo.x, y: Mo.y, dx, dy, left: ATLAS.shard.range, power: S.power }); clearHits(q);
    Mo.on = false; Mo.cool = ATLAS.moon.reform; break;
  }
  if (ringsOn(game) && !awakenedStone(game) && p) {
    const r = K.rings.r, Ri = ATLAS.rings;
    for (const e of game.enemies || []) {
      if (!foeOk(game, e) || seen(K.rings, e.id)) continue;
      const d = Math.hypot(fx(e) - x, fy(e) - y); if (d > r + pad(e) + .15) continue;
      mark(K.rings, e.id); strike(game, K, e, S.power * Ri.share, now, "ring", Ri.stun);
    }
  }
}
function tickStone(game, K, t, now) {
  const S = K.stone, R = ATLAS.roll, p = game.player, Mo = K.moon, St = ATLAS.stone;
  if (S.born > 0) S.born = Math.max(0, S.born - t);
  if (Mo.cool > 0) { Mo.cool = Math.max(0, Mo.cool - t); if (Mo.cool <= 0) Mo.on = true; }
  if (K.rings.cool > 0) K.rings.cool = Math.max(0, K.rings.cool - t);
  Mo.a = (Mo.a + ATLAS.moon.spin * t) % (Math.PI * 2); K.rings.spin = (K.rings.spin + 1.3 * t) % (Math.PI * 2);
  if (S.mode === "gone") return;
  if (!Number.isFinite(S.x) || !Number.isFinite(S.y)) { const [x, y] = restSpot(K, p); S.x = x; S.y = y; }
  if (S.mode === "follow") {
    const [tx, ty] = restSpot(K, p), vx = tx - S.x, vy = ty - S.y, d = Math.hypot(vx, vy);
    if (d > St.snap) { S.x = tx; S.y = ty; }
    else if (d > 1e-4) { const step = Math.min(d, (St.follow + St.catchUp * d) * t); S.x += vx / d * step; S.y += vy / d * step; S.dx = vx / d; S.dy = vy / d; S.roll += step / St.radius; }
    K.rings.r = ATLAS.rings.rest;
    K.rest += t; if (K.rest * 1000 > ATLAS.perfect.after) { K.caughtFresh = false; K.perfect = 0; } // at rest at her side: the perfect stacks are lost
    return;
  }
  if (S.mode === "turn") { S.turnT -= t; S.roll += t * 2; if (S.turnT <= 0) { S.mode = "back"; S.turnT = 0; } moonAt(K); return; } // turning about where it stopped
  const dist = (S.mode === "out" ? R.out : R.back) * t; let left = dist;
  while (left > 1e-9 && (S.mode === "out" || S.mode === "back")) {
    if (S.mode === "out") {
      const d = Math.min(R.step, left, Math.max(1e-3, S.left), S.recall ? Math.max(1e-3, R.minRecall - S.trav) : Infinity); left -= d;
      const nx = S.x + S.dx * d, ny = S.y + S.dy * d;
      if (!open(game, nx, ny)) { turnAbout(K); break; } // a wall turns it home
      S.x = nx; S.y = ny; S.left -= d; S.trav += d; S.roll += d / St.radius; moonAt(K); ringAt(game, K, p);
      sweep(game, K, now, S.x, S.y);
      if (S.left <= 1e-6 || (S.recall && S.trav >= R.minRecall - 1e-9)) { turnAbout(K); break; } // full range, or a recall once it may
    } else {
      const d = Math.min(R.step, left); left -= d;
      const hx = cx(p) - S.x, hy = cy(p) - S.y, hd = Math.hypot(hx, hy);
      if (hd <= R.catch) { caught(game, K, now); if (K.queue.on) relaunch(game, K, now); break; }
      S.dx = hx / hd; S.dy = hy / hd; const nx = S.x + S.dx * Math.min(d, hd), ny = S.y + S.dy * Math.min(d, hd);
      if (!open(game, nx, ny)) { caught(game, K, now, true); break; } // a wall on the way home: it rematerialises at her side
      S.x = nx; S.y = ny; S.roll += d / St.radius; moonAt(K); ringAt(game, K, p);
      sweep(game, K, now, S.x, S.y);
    }
  }
  if (S.mode === "back" && (S.backT += t) > R.maxBack) caught(game, K, now, true);
  moonAt(K);
}
const moonAt = (K) => { const M = ATLAS.moon, S = K.stone, a = K.moon.a; K.moon.x = S.x + Math.cos(a) * M.orbit; K.moon.y = S.y + Math.sin(a) * M.orbit * Math.cos(M.tilt); K.moon.z = ATLAS.stone.radius + Math.sin(a) * M.orbit * Math.sin(M.tilt); };
function ringAt(game, K, p) { const S = K.stone; K.rings.r = ringsOn(game) && !awakenedStone(game) ? ringRadius(Math.hypot(S.x - cx(p), S.y - cy(p)), S.range) : ATLAS.rings.rest; }
function caught(game, K, now, remade = false) {
  const S = K.stone, p = game.player; S.mode = "follow"; S.left = 0; S.backT = 0; S.trav = 0; S.recall = false; clearHits(S); clearHits(K.rings); K.rings.r = ATLAS.rings.rest;
  K.rest = 0; K.caughtFresh = !remade; K.readyAt = now + ATLAS.roll.recoverMs * (typeof game.atlasRecoverScale === "function" ? game.atlasRecoverScale() : 1);
  if (remade && p) { const [x, y] = restSpot(K, p); S.x = x; S.y = y; S.born = ATLAS.stone.born; K.perfect = 0; K.queue.on = false; flash(K, "remat", x, y, ATLAS.stone.radius * 1.8, .4); }
}
function tickShard(game, K, q, t, now) {
  const Sh = ATLAS.shard, step = Sh.speed * t, n = Math.max(1, Math.ceil(step / ATLAS.roll.step)), d = Math.min(q.left, step) / n;
  for (let i = 0; i < n && q.on; i++) {
    const x1 = q.x + q.dx * d, y1 = q.y + q.dy * d;
    if (!open(game, x1, y1)) { endShard(game, K, q, now); return; }
    for (const e of game.enemies || []) {
      if (q.n >= Sh.pierce) break; if (!foeOk(game, e) || seen(q, e.id)) continue;
      if (segDist(fx(e), fy(e), q.x, q.y, x1, y1) > Sh.radius + bodyR(e)) continue;
      mark(q, e.id); strike(game, K, e, q.power * Sh.share, now, "plain", Sh.stun);
    }
    q.x = x1; q.y = y1; q.left -= d;
    if (q.left <= 1e-6) { endShard(game, K, q, now); return; }
  }
}
function endShard(game, K, q, now) { const B = ATLAS.shard.burst; q.on = false; blast(game, K, q.x, q.y, B.radius, q.power * B.share, now, ATLAS.shard.stun); flash(K, "shard", q.x, q.y, B.radius, .4); clearHits(q); }
function tickRing(game, K, q, t, now) {
  const V = q.hunger ? ATLAS.hunger.rings : ATLAS.volley, speed = V.speed, radius = V.radius, pierce = V.pierce; q.spin = (q.spin + 9 * t) % (Math.PI * 2);
  q.life -= t; if (!(q.life > 0)) { endRing(K, q); return; }
  if (q.hunger) {
    if (q.target && !foeOk(game, q.target)) { q.target = null; q.tid = ""; }
    if (q.target) { const e = q.target, want = Math.atan2(fy(e) - q.y, fx(e) - q.x), have = Math.atan2(q.dy, q.dx); let da = want - have; while (da > Math.PI) da -= Math.PI * 2; while (da < -Math.PI) da += Math.PI * 2;
      const a = have + Math.max(-V.turn * t, Math.min(V.turn * t, da)); q.dx = Math.cos(a); q.dy = Math.sin(a); }
  }
  const step = speed * t, n = Math.max(1, Math.ceil(step / ATLAS.roll.step)), d = Math.min(q.left, step) / n;
  for (let i = 0; i < n && q.on; i++) {
    const x1 = q.x + q.dx * d, y1 = q.y + q.dy * d;
    if (!open(game, x1, y1)) { endRing(K, q); return; }
    for (const e of game.enemies || []) {
      if (q.n >= pierce) break; if (!foeOk(game, e) || seen(q, e.id)) continue;
      if (segDist(fx(e), fy(e), q.x, q.y, x1, y1) > radius + bodyR(e)) continue;
      mark(q, e.id); strike(game, K, e, q.power, now, "ring", ATLAS.rings.stun);
      if (q.hunger && e === q.target) { q.x = x1; q.y = y1; endRing(K, q); return; } // home on her target: it shatters there
    }
    q.x = x1; q.y = y1; q.left -= d;
    if (q.left <= 1e-6 || q.n >= pierce) { endRing(K, q); return; }
  }
}
function endRing(K, q) { if (q.on) flash(K, "ring", q.x, q.y, .55, .35); q.on = false; q.target = null; q.tid = ""; clearHits(q); }
function tickMeteor(game, K, q, t, now) {
  const M = ATLAS.hunger.meteors;
  if (q.target && foeOk(game, q.target)) { q.x += (fx(q.target) - q.x) * Math.min(1, 10 * t); q.y += (fy(q.target) - q.y) * Math.min(1, 10 * t); } // tracking its foe as it falls
  q.fall -= t; if (q.fall > 0) return;
  q.on = false; blast(game, K, q.x, q.y, M.radius, q.power, now, M.stun); flash(K, "meteor", q.x, q.y, M.radius, .38); q.target = null; q.tid = "";
}
function resetArea(game, K) { // a new area: everything in flight goes; the stone is simply at her side; the hunger is kept
  for (const q of K.shards) { q.on = false; clearHits(q); } for (const q of K.flying) { q.on = false; q.target = null; clearHits(q); } for (const q of K.meteors) { q.on = false; q.target = null; }
  for (const f of K.flashes) f.life = 0; K.consume.on = false; K.consume.target = null;
  const S = K.stone; S.mode = "follow"; S.x = NaN; S.y = NaN; S.trav = 0; S.recall = false; S.turnT = 0; clearHits(S); K.caughtFresh = false; K.rest = 1e3; K.perfect = 0; K.queue.on = false; clearHits(K.rings); K.moon.on = true; K.moon.cool = 0; K.rings.cool = 0; K.rings.r = ATLAS.rings.rest; K.lx = NaN; K.ly = NaN;
  K.where = whereOf(game);
}
// Every frame (game.ts update). Runs on dt; nothing is allocated.
export function tickAtlas(game, dt, now) {
  const worn = atlasWorn(game.save); let K = game.atlas; if (!K && !worn) return;
  K = atlasState(game); const t = num(dt, 0, .25), p = game.player;
  if (K.where !== whereOf(game)) resetArea(game, K);
  if (!worn || !p) { if (K.consume.on || stoneOut(game)) resetArea(game, K); K.stone.x = NaN; return; } // put away: nothing in play
  if (!(p.hp > 0)) { resetArea(game, K); return; }
  // her heading: the way she last moved (the follow trails behind it)
  const mx = cx(p) - K.lx, my = cy(p) - K.ly, mm = Math.hypot(mx, my);
  if (Number.isFinite(mm) && mm > 1e-3 && mm < 2) { K.hx = mx / mm; K.hy = my / mm; } K.lx = cx(p); K.ly = cy(p);
  for (const f of K.flashes) if (f.life > 0) f.life = Math.max(0, f.life - t);
  tickStone(game, K, t, now);
  for (const q of K.shards) if (q.on) tickShard(game, K, q, t, now);
  for (const q of K.flying) if (q.on) tickRing(game, K, q, t, now);
  for (const q of K.meteors) if (q.on) tickMeteor(game, K, q, t, now);
  if (K.consume.on) consumeTick(game, K, t, now);
  if (!game.weaponArts && hungerSelected(game) && typeof game.atlasArtReady === "function") game.atlasArtReady(); // the art's state, for its hold
  if (game.weaponArts && game.weaponArts.art === "titans-hunger") game.weaponArts.armed = hungerFull(game) && !K.consume.on; // the HUD's armed glint
}
// A death, or a journey reset: everything in flight goes; the hunger is kept unless `all`.
export function clearAtlas(game, all = false) { const K = game?.atlas; if (!K) return; resetArea(game, K); if (all) { K.hunger = 0; K.gain = 0; } }

// ---------------------------------------------------------------- exact resume (playerRuntime.atlasStone)
const r3 = (v) => Math.round((Number(v) || 0) * 1e6) / 1e6;
const ids = (q) => q.hits.slice(0, q.n).map(String);
export function savedAtlas(game, now = Number(game?.lastUpdateNow) || 0) {
  const K = game?.atlas; if (!K || !atlasWorn(game.save)) return null; const S = K.stone, C = K.consume;
  const out = { v: 1, where: K.where, launches: K.launches, hunger: r3(K.hunger), gain: r3(K.gain), hx: r3(K.hx), hy: r3(K.hy), perfect: K.perfect, rest: r3(Math.min(K.rest, 1e3)), fresh: K.caughtFresh, queue: K.queue.on ? { dx: r3(K.queue.dx), dy: r3(K.queue.dy), power: r3(K.queue.power), range: r3(K.queue.range) } : null, ready: r3(Math.max(0, K.readyAt - (Number(now) || 0))),
    stone: { mode: S.mode, x: Number.isFinite(S.x) ? r3(S.x) : null, y: Number.isFinite(S.y) ? r3(S.y) : null, dx: r3(S.dx), dy: r3(S.dy), left: r3(S.left), trav: r3(S.trav), recall: S.recall, turnT: r3(S.turnT), range: r3(S.range), roll: r3(S.roll % (Math.PI * 2)), power: r3(S.power), backT: r3(S.backT), born: r3(S.born), hits: ids(S) },
    moon: { on: K.moon.on, a: r3(K.moon.a), cool: r3(K.moon.cool) }, rings: { r: r3(K.rings.r), cool: r3(K.rings.cool), spin: r3(K.rings.spin), hits: ids(K.rings) },
    shards: K.shards.filter((q) => q.on).map((q) => ({ x: r3(q.x), y: r3(q.y), dx: r3(q.dx), dy: r3(q.dy), left: r3(q.left), power: r3(q.power), hits: ids(q) })),
    flying: K.flying.filter((q) => q.on).map((q) => ({ hunger: q.hunger, x: r3(q.x), y: r3(q.y), dx: r3(q.dx), dy: r3(q.dy), left: r3(q.left), life: r3(q.life), power: r3(q.power), tid: q.tid, spin: r3(q.spin), hits: ids(q) })),
    meteors: K.meteors.filter((q) => q.on).map((q) => ({ fall: r3(q.fall), x: r3(q.x), y: r3(q.y), tid: q.tid, power: r3(q.power) })),
    consume: C.on ? { t: r3(C.t), x: r3(C.x), y: r3(C.y), power: r3(C.power), rr: r3(C.rr), nuked: C.nuked, fired: C.fired, next: r3(C.next), tid: C.tid } : null };
  return out;
}
const foeById = (game, id) => { if (!id) return null; for (const e of game.enemies || []) if (String(e.id) === id && foeOk(game, e)) return e; return null; };
function fillHits(q, list) { clearHits(q); if (Array.isArray(list)) for (const id of list.slice(0, q.hits.length)) if (typeof id === "string") mark(q, id); }
export function restoreAtlas(game, r, now = Number(game?.lastUpdateNow) || 0) {
  if (!plain(r) && !game.atlas) return null;
  const K = atlasState(game); resetArea(game, K); K.hunger = 0; K.gain = 0;
  if (!plain(r) || r.v !== 1) return K;
  K.hunger = num(r.hunger, 0, ATLAS.hunger.need); K.gain = num(r.gain, 0, ATLAS.hunger.perRoll); K.launches = Math.floor(num(r.launches, 0, 1e9));
  const hm = Math.hypot(Number(r.hx) || 0, Number(r.hy) || 0); if (hm > 1e-6) { K.hx = r.hx / hm; K.hy = r.hy / hm; }
  if (r.where !== K.where) return K; // another area: only the hunger comes along
  K.perfect = Math.floor(num(r.perfect, 0, ATLAS.perfect.cap)); K.rest = num(r.rest, 0, 1e3, 1e3); K.caughtFresh = r.fresh === true;
  if (plain(r.queue) && Number.isFinite(r.queue.dx) && Number.isFinite(r.queue.dy)) Object.assign(K.queue, { on: true, dx: r.queue.dx, dy: r.queue.dy, power: num(r.queue.power, 0, 1e9), range: num(r.queue.range, 1, ATLAS.roll.range * 4, ATLAS.roll.range) }); K.readyAt = (Number(now) || 0) + num(r.ready, 0, ATLAS.roll.recoverMs * 3);
  const s = plain(r.stone) ? r.stone : {}, S = K.stone, R = ATLAS.roll;
  if (["follow", "out", "turn", "back", "gone"].includes(s.mode) && Number.isFinite(s.x) && Number.isFinite(s.y)) {
    S.mode = s.mode; S.x = s.x; S.y = s.y; const m = Math.hypot(Number(s.dx) || 0, Number(s.dy) || 0) || 1; S.dx = (Number(s.dx) || 1) / m; S.dy = (Number(s.dy) || 0) / m;
    S.range = num(s.range, 1, R.range * 4, R.range); S.left = num(s.left, 0, S.range); S.trav = num(s.trav, 0, S.range); S.recall = s.recall === true; S.turnT = num(s.turnT, 0, R.turn); S.roll = num(s.roll, -1e3, 1e3); S.power = num(s.power, 0, 1e9); S.backT = num(s.backT, 0, R.maxBack); S.born = num(s.born, 0, ATLAS.stone.born); fillHits(S, s.hits);
  }
  if (plain(r.moon)) { K.moon.on = r.moon.on !== false; K.moon.a = num(r.moon.a, 0, Math.PI * 2); K.moon.cool = num(r.moon.cool, 0, ATLAS.moon.reform); }
  if (plain(r.rings)) { K.rings.r = num(r.rings.r, 0, ATLAS.rings.max, ATLAS.rings.rest); K.rings.cool = num(r.rings.cool, 0, ATLAS.volley.reform); K.rings.spin = num(r.rings.spin, 0, Math.PI * 2); fillHits(K.rings, r.rings.hits); }
  for (const [i, q] of (Array.isArray(r.shards) ? r.shards : []).slice(0, K.shards.length).entries()) { if (!plain(q) || ![q.x, q.y, q.dx, q.dy].every(Number.isFinite)) continue; const o = K.shards[i]; Object.assign(o, { on: true, seq: ++K.seq, x: q.x, y: q.y, dx: q.dx, dy: q.dy, left: num(q.left, 0, ATLAS.shard.range), power: num(q.power, 0, 1e9) }); fillHits(o, q.hits); }
  for (const [i, q] of (Array.isArray(r.flying) ? r.flying : []).slice(0, K.flying.length).entries()) { if (!plain(q) || ![q.x, q.y, q.dx, q.dy].every(Number.isFinite)) continue; const o = K.flying[i], tid = typeof q.tid === "string" ? q.tid : "";
    Object.assign(o, { on: true, seq: ++K.seq, hunger: q.hunger === true, x: q.x, y: q.y, dx: q.dx, dy: q.dy, left: num(q.left, 0, 50), life: num(q.life, 0, ATLAS.hunger.rings.life), power: num(q.power, 0, 1e9), tid, target: foeById(game, tid), spin: num(q.spin, 0, Math.PI * 2) }); fillHits(o, q.hits); }
  for (const [i, q] of (Array.isArray(r.meteors) ? r.meteors : []).slice(0, K.meteors.length).entries()) { if (!plain(q) || !Number.isFinite(q.x) || !Number.isFinite(q.y)) continue; const o = K.meteors[i], tid = typeof q.tid === "string" ? q.tid : "";
    Object.assign(o, { on: true, seq: ++K.seq, wait: 0, fall: num(q.fall, 0, ATLAS.hunger.meteors.fall), x: q.x, y: q.y, tid, target: foeById(game, tid), power: num(q.power, 0, 1e9) }); }
  const c = r.consume; if (plain(c) && Number.isFinite(c.x) && Number.isFinite(c.y)) { const H = ATLAS.hunger, C = K.consume, tid = typeof c.tid === "string" ? c.tid : "";
    Object.assign(C, { on: true, t: num(c.t, 0, 10), x: c.x, y: c.y, power: num(c.power, 0, 1e9), rr: num(c.rr, 0, 1e3), nuked: c.nuked === true, fired: Math.floor(num(c.fired, 0, H.meteors.count)), next: num(c.next, -1, 1), tid, target: foeById(game, tid) }); S.mode = "gone"; K.moon.on = false; }
  moonAt(K);
  return K;
}
// The HUD's buff line: the hunger, or ready.
export function hungerLabel(game) { if (!hungerSelected(game) || !atlasWorn(game?.save)) return null; if (consuming(game)) return "TITAN'S HUNGER!"; return hungerFull(game) ? "TITAN'S HUNGER: HOLD ATTACK" : `TITAN'S HUNGER ${Math.floor(atlasHunger(game) * 100)}%`; }

// ---------------------------------------------------------------- drawing (both views)
// Standard View's camera: the stone's 3D points (x east, y south, z up, tiles) seen from above and the south at `VIEW_A` from
// straight down: screen x = x, screen y = y cos A - z sin A; a point faces the camera when y sin A + z cos A > 0.
const VIEW_A = .6, VC = Math.cos(VIEW_A), VS = Math.sin(VIEW_A);
// The star-lines: three meridians round the roll's axle (every `MER` rad) and the band over the top along the roll, and a small
// constellation of stars (unit vectors in the stone's own frame: x forward, y the axle, z up) joined by carved lines.
const MER = Math.PI / 3;
const STARS = [[.62, .3, .72], [.2, .55, .81], [-.3, .42, .86], [-.7, .2, .68], [.48, -.5, .72], [-.1, -.62, .78], [.85, -.15, .5]];
const LINKS = [[0, 1], [1, 2], [2, 3], [4, 5], [0, 6], [6, 4]];
const SPECKS = [[.35, -.2, .3], [-.25, .3, .22], [.1, .4, -.35], [-.45, -.25, .4], [.5, .3, -.1], [-.1, -.5, .2], [.2, .05, .55]];
const P3 = { x: 0, y: 0, z: 0, vis: 0 };
// A point of the stone's frame (u forward, v axle, w up; unit sphere), turned by `roll` about the axle and `h` (hx, hy) to the
// world, into P3 (screen offsets in radii and its facing).
function stonePoint(u, v, w, roll, hx, hy) {
  const c = Math.cos(roll), s = Math.sin(roll), u1 = u * c + w * s, w1 = -u * s + w * c; // about the axle: the top rolls forward
  const X = u1 * hx - v * hy, Y = u1 * hy + v * hx, Z = w1; // the axle (v) lies across the heading
  P3.x = X; P3.y = Y * VC - Z * VS; P3.vis = Y * VS + Z * VC; return P3;
}
// The stone at screen (x, y) (its centre), radius `r` px; `roll`, heading (hx, hy); `scale` (0..1 as a new stone grows in);
// `glow` (0..1) the star-lines' light (the hunger, the consume).
export function drawAtlasStoneStd(ctx, x, y, r, roll, hx, hy, glow = 0, scale = 1, still = false) {
  const L = ATLAS.look; if (!(r > 0) || !(scale > 0)) return; r *= scale;
  ctx.save(); ctx.lineCap = "round"; ctx.lineJoin = "round";
  ctx.globalAlpha = .3; ctx.fillStyle = "#000"; ctx.beginPath(); ctx.ellipse(x, y + r * VS * 1.25, r * 1.02, r * .38, 0, 0, 7); ctx.fill(); ctx.globalAlpha = 1; // its shadow
  if (glow > .02) { ctx.globalAlpha = .12 + .25 * glow; ctx.fillStyle = L.gold; ctx.beginPath(); ctx.arc(x, y, r * (1.18 + .12 * glow), 0, 7); ctx.fill(); ctx.globalAlpha = 1; }
  ctx.fillStyle = L.graniteDark; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  ctx.fillStyle = L.granite; ctx.beginPath(); ctx.arc(x - r * .1, y - r * .12, r * .86, 0, 7); ctx.fill();
  ctx.fillStyle = L.graniteHi; ctx.globalAlpha = .55; ctx.beginPath(); ctx.ellipse(x - r * .34, y - r * .4, r * .36, r * .24, -.5, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
  ctx.fillStyle = L.speck; for (const [u, v, w] of SPECKS) { const n = Math.hypot(u, v, w) || 1, q = stonePoint(u / n, v / n, w / n, roll, hx, hy); if (q.vis > .05) { ctx.globalAlpha = Math.min(1, q.vis * 1.5) * .8; ctx.beginPath(); ctx.arc(x + q.x * r * .97, y + q.y * r * .97, r * .07, 0, 7); ctx.fill(); } } ctx.globalAlpha = 1;
  // the star-lines: each drawn segment by segment where it faces us, a dim carved groove under a gold line
  const seg = (u0, v0, w0, u1, v1, w1, lw) => { const a = stonePoint(u0, v0, w0, roll, hx, hy), ax = a.x, ay = a.y, av = a.vis, b = stonePoint(u1, v1, w1, roll, hx, hy); if (av <= 0 || b.vis <= 0) return; ctx.globalAlpha = Math.min(1, Math.min(av, b.vis) * 2.2) * (.55 + .45 * glow); ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(x + ax * r, y + ay * r); ctx.lineTo(x + b.x * r, y + b.y * r); ctx.stroke(); };
  for (const [col, lw] of [[L.goldDim, Math.max(1.6, r * .085)], [glow > .5 ? L.goldCore : L.gold, Math.max(.9, r * .04)]]) {
    ctx.strokeStyle = col; const N = 18;
    for (let k = 0; k < 3; k++) { const ph = k * MER, cp = Math.cos(ph), sp = Math.sin(ph); for (let i = 0; i < N; i++) { const a0 = i * Math.PI * 2 / N, a1 = (i + 1) * Math.PI * 2 / N; seg(Math.cos(a0) * cp, Math.sin(a0), Math.cos(a0) * sp, Math.cos(a1) * cp, Math.sin(a1), Math.cos(a1) * sp, lw); } } // meridians through the axle
    for (let i = 0; i < N; i++) { const a0 = i * Math.PI * 2 / N, a1 = (i + 1) * Math.PI * 2 / N; seg(Math.cos(a0), 0, Math.sin(a0), Math.cos(a1), 0, Math.sin(a1), lw); } // the band over the top along the roll
    for (const [i, j] of LINKS) { const A = STARS[i], B = STARS[j], na = Math.hypot(...A), nb = Math.hypot(...B); seg(A[0] / na, A[1] / na, A[2] / na, B[0] / nb, B[1] / nb, B[2] / nb, lw * .8); }
  }
  ctx.fillStyle = L.goldCore; for (const S of STARS) { const n = Math.hypot(...S), q = stonePoint(S[0] / n, S[1] / n, S[2] / n, roll, hx, hy); if (q.vis > .05) { ctx.globalAlpha = Math.min(1, q.vis * 2) * (.7 + .3 * glow); ctx.beginPath(); ctx.arc(x + q.x * r, y + q.y * r, Math.max(1, r * (.055 + .03 * glow)), 0, 7); ctx.fill(); } }
  ctx.globalAlpha = 1; ctx.strokeStyle = "#2a2826"; ctx.lineWidth = Math.max(1, r * .045); ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.stroke(); // a crisp edge
  void still; ctx.restore();
}
export function drawAtlasMoonStd(ctx, x, y, r) {
  const L = ATLAS.look; ctx.save(); ctx.fillStyle = L.moonDark; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  ctx.fillStyle = L.moon; ctx.beginPath(); ctx.arc(x - r * .12, y - r * .12, r * .86, 0, 7); ctx.fill();
  ctx.fillStyle = L.moonHi; ctx.globalAlpha = .7; ctx.beginPath(); ctx.arc(x - r * .38, y - r * .38, r * .3, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
  ctx.fillStyle = L.moonDark; for (const [u, v, w] of [[.3, .1, .2], [-.2, .35, .15], [.05, -.35, .12]]) { ctx.beginPath(); ctx.arc(x + u * r, y + v * r, r * w, 0, 7); ctx.fill(); } // craters
  ctx.restore();
}
// One ring of radius `R` px round (x, y), tipped `tilt` (its ellipse's squash), half `half` (-1 the far half, 1 the near, 0 all).
function ringArc(ctx, x, y, R, squash, rot, half) { ctx.beginPath(); if (half === 0) ctx.ellipse(x, y, R, R * squash, rot, 0, Math.PI * 2); else if (half > 0) ctx.ellipse(x, y, R, R * squash, rot, 0, Math.PI); else ctx.ellipse(x, y, R, R * squash, rot, Math.PI, Math.PI * 2); }
export function drawAtlasRingsStd(ctx, x, y, R, s, half, alpha = 1, spin = 0, still = false) {
  const L = ATLAS.look, Ri = ATLAS.rings; ctx.save(); ctx.lineCap = "round";
  for (let i = 0; i < Ri.count; i++) { const rr = R * (1 - i * Ri.spacing), rot = (still ? 0 : .06 * Math.sin(spin + i * 2.1)) + (i - 1) * .12, sq = .34 + .05 * i;
    ctx.globalAlpha = .28 * alpha; ctx.strokeStyle = L.ringGlow; ctx.lineWidth = Math.max(3, s * .13); ringArc(ctx, x, y, rr, sq, rot, half); ctx.stroke();
    ctx.globalAlpha = .9 * alpha; ctx.strokeStyle = L.ring; ctx.lineWidth = Math.max(1.6, s * .05); ringArc(ctx, x, y, rr, sq, rot, half); ctx.stroke();
    ctx.globalAlpha = alpha; ctx.strokeStyle = L.ringCore; ctx.lineWidth = Math.max(.8, s * .018); ringArc(ctx, x, y, rr, sq, rot, half); ctx.stroke(); }
  ctx.restore();
}
// The stone with its moon and rings (Standard View's y-sorted draw: renderer.ts pushes atlasStdDraw's record with the actors).
function drawStoneGroup(ctx, game, s, toPx, t) {
  const K = game.atlas, S = K?.stone; if (!S || S.mode === "gone" || !Number.isFinite(S.x)) return;
  const still = !!(game.presentation?.reduceMotion || game.presentation?.safeMode), St = ATLAS.stone, scale = S.born > 0 ? 1 - S.born / St.born : 1;
  const [x, y] = toPx(S.x, S.y), r = St.radius * s, cyS = y - St.radius * s * VS * .95; // the stone's centre stands its radius up
  const glow = hungerSelected(game) ? (hungerFull(game) ? .75 + (still ? 0 : .25 * Math.sin(t * 5)) : atlasHunger(game) * .5) : 0;
  const rings = ringsOn(game) && K.rings.cool <= 0, R = K.rings.r * s, ringK = awakenedStone(game) && K.rings.cool > 0 ? 0 : 1;
  const moon = moonOn(game) && K.moon.on, M = ATLAS.moon;
  const mx = x + Math.cos(K.moon.a) * M.orbit * s, my = cyS + Math.sin(K.moon.a) * M.orbit * s * Math.cos(M.tilt) * VC - Math.sin(K.moon.a) * M.orbit * Math.sin(M.tilt) * s * VS, mBehind = Math.sin(K.moon.a) < 0;
  if (rings && ringK) drawAtlasRingsStd(ctx, x, cyS, R, s, -1, scale, K.rings.spin, still);
  if (moon && mBehind) drawAtlasMoonStd(ctx, mx, my, M.radius * s * scale);
  drawAtlasStoneStd(ctx, x, cyS, r, S.roll, S.dx, S.dy, glow, scale, still);
  if (rings && ringK) drawAtlasRingsStd(ctx, x, cyS, R, s, 1, scale, K.rings.spin, still);
  if (moon && !mBehind) drawAtlasMoonStd(ctx, mx, my, M.radius * s * scale);
}
// Standard View's draw record (renderer.ts: pushed into the y-sorted actors), made once and refilled. Null when nothing to draw.
export function atlasStdDraw(game, ctx, s, now) {
  const K = game?.atlas, S = K?.stone; if (!K || !S || S.mode === "gone" || !Number.isFinite(S.x) || !atlasWorn(game.save)) return null;
  const D = (K.std ||= { x: 0, y: 0, lift: 0, ctx: null, s: 1, t: 0, fn: null });
  D.x = S.x - .5; D.y = S.y - .45 + .2; D.ctx = ctx; D.s = s; D.t = (Number(now) || 0) / 1000;
  D.fn ||= () => drawStoneGroup(D.ctx, game, D.s, (px, py) => [px * D.s, py * D.s], D.t);
  return D;
}
// The hunger round her feet (Titan's Hunger selected): an arc of gold segments filling as it grows, bright and pulsing when full.
function drawHunger(ctx, game, x, y, s, t, still) {
  const L = ATLAS.look, k = atlasHunger(game), full = hungerFull(game), N = 16, A = ATLAS_VIEW.hungerArc;
  ctx.save(); ctx.lineCap = "round";
  for (let i = 0; i < N; i++) { const a0 = Math.PI / 2 + A - (i + .12) * 2 * A / N, a1 = Math.PI / 2 + A - (i + .88) * 2 * A / N, lit = (i + 1) / N <= k + 1e-9;
    ctx.globalAlpha = lit ? (full && !still ? .75 + .25 * Math.sin(t * 6 + i * .4) : .9) : .45; ctx.strokeStyle = lit ? L.hunger : L.hungerOff; ctx.lineWidth = Math.max(2, s * (lit ? .07 : .05));
    ctx.beginPath(); ctx.ellipse(x, y, s * .62, s * .26, 0, Math.min(a0, a1), Math.max(a0, a1)); ctx.stroke(); }
  ctx.restore();
}
// The shards, flying rings, meteors, flashes and the hunger (Standard View; Close View's floor through the same pass, `floor` set:
// the stone, its moon and rings, the shards, rings and meteors lifted off the floor as models, liftedView, the floor keeping their
// shadows). One pass over the fixed pools; no allocation. Reduced motion and safe mode hold the pulsing and the spin still.
const PT = { x: 0, y: 0 };
export function drawAtlasEffects(ctx, game, toScreen, s, t, floor = null) {
  const K = game.atlas; if (!K) return; const L = ATLAS.look, V = ATLAS_VIEW.close, still = !!(game.presentation?.reduceMotion || game.presentation?.safeMode), p = game.player, up = floor ? 0 : 1, worn = atlasWorn(game.save);
  ctx.save(); try {
    const S = K.stone;
    if (floor && worn && S.mode !== "gone" && Number.isFinite(S.x)) { // Close View: the stone itself, lifted as a model with its moon and rings
      PT.x = S.x; PT.y = S.y; const [x, y] = toScreen(PT), St = ATLAS.stone, scale = S.born > 0 ? 1 - S.born / St.born : 1, frame = ((Math.floor((((S.roll % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) / V.frameRad) % V.frames) + V.frames) % V.frames;
      ctx.globalAlpha = .32; ctx.fillStyle = "#000"; ctx.beginPath(); ctx.ellipse(x, y, St.radius * s * 1.05, St.radius * s * .5, 0, 0, 7); ctx.fill(); ctx.globalAlpha = 1; // its shadow on the floor
      const lifted = liftedView(floor, S, `atlasStone${frame}`, S.x, S.y, 0, Math.atan2(S.dy, S.dx), scale, 1, t);
      if (!lifted) drawAtlasStoneStd(ctx, x, y - St.radius * s * .5, St.radius * s, S.roll, S.dx, S.dy, 0, scale, still);
      if (moonOn(game) && K.moon.on) liftedView(floor, K.moon, "atlasMoon", K.moon.x, K.moon.y, K.moon.z - ATLAS.moon.radius, K.moon.a, scale, 1, t);
      if (ringsOn(game) && K.rings.cool <= 0) liftedView(floor, K.rings, "atlasRings", S.x, S.y, St.radius * V.ringLift, still ? 0 : K.rings.spin * .3, K.rings.r * scale, 1, t);
    }
    for (const f of K.flashes) { if (!(f.life > 0)) continue; PT.x = f.x; PT.y = f.y; const [x, y] = toScreen(PT), k = f.life / f.max, e = 1 - k;
      if (f.kind === "nuke") { const R = f.r * s * (still ? 1 : .35 + .75 * Math.sqrt(e));
        if (floor) liftedView(floor, f, "skyShock", f.x, f.y, 0, f.x * 2, f.r * (.3 + .8 * Math.sqrt(e)), 1, t);
        ctx.globalAlpha = .4 * k; ctx.fillStyle = L.nuke; ctx.beginPath(); ctx.ellipse(x, y, R, R * .62, 0, 0, 7); ctx.fill();
        ctx.globalAlpha = .9 * k; ctx.strokeStyle = L.nukeCore; ctx.lineWidth = Math.max(3, s * .16 * k); ctx.beginPath(); ctx.ellipse(x, y, R, R * .62, 0, 0, 7); ctx.stroke();
        ctx.strokeStyle = L.gold; ctx.lineWidth = Math.max(1.5, s * .05); ctx.beginPath(); for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6 + .13, r0 = R * .2, r1 = R * (i % 2 ? .7 : 1.05); ctx.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0 * .62); ctx.lineTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1 * .62); } ctx.stroke(); // star-lines thrown out
        if (e < .25) { ctx.globalAlpha = 1 - e * 4; ctx.fillStyle = L.nukeCore; ctx.beginPath(); ctx.arc(x, y - s * .5 * up, f.r * s * .45, 0, 7); ctx.fill(); } // the white-gold flash at its heart
        continue; }
      const col = f.kind === "moon" || f.kind === "shard" || f.kind === "meteor" ? L.moonHi : f.kind === "ring" ? L.ring : L.gold, R = f.r * s * (still ? 1 : .5 + .6 * e);
      ctx.globalAlpha = .45 * k; ctx.fillStyle = f.kind === "ring" ? L.ice : f.kind === "remat" || f.kind === "absorb" ? L.gold : f.kind === "meteor" ? "#ffb35a" : L.moon; ctx.beginPath(); ctx.ellipse(x, y, R, R * .62, 0, 0, 7); ctx.fill();
      ctx.globalAlpha = k; ctx.strokeStyle = col; ctx.lineWidth = Math.max(1.5, s * .06 * k); ctx.beginPath(); ctx.ellipse(x, y, R, R * .62, 0, 0, 7); ctx.stroke();
      if (f.kind === "remat" || f.kind === "absorb") { ctx.fillStyle = L.goldCore; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + t * (still ? 0 : 2), d = f.kind === "remat" ? R * (1.4 - e) : R * (.4 + e); ctx.globalAlpha = k; ctx.beginPath(); ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d * .62 - s * .4 * up, Math.max(1, s * .05), 0, 7); ctx.fill(); } } }
    for (const q of K.shards) { if (!q.on) continue; PT.x = q.x; PT.y = q.y; const [x, y] = toScreen(PT), a = Math.atan2(q.dy, q.dx);
      if (liftedView(floor, q, "atlasShard", q.x, q.y, V.shardLift, a, 1, 1, t)) { ctx.globalAlpha = .25; ctx.fillStyle = "#000"; ctx.beginPath(); ctx.ellipse(x, y, s * .14, s * .05, 0, 0, 7); ctx.fill(); continue; }
      const lift = s * .45 * up, len = s * .7; ctx.globalAlpha = .35; ctx.strokeStyle = L.ringGlow; ctx.lineWidth = Math.max(3, s * .12); ctx.beginPath(); ctx.moveTo(x - q.dx * len, y - q.dy * len - lift); ctx.lineTo(x, y - lift); ctx.stroke();
      ctx.globalAlpha = .9; ctx.strokeStyle = L.moonHi; ctx.lineWidth = Math.max(1.5, s * .05); ctx.stroke();
      ctx.save(); ctx.translate(x, y - lift); ctx.rotate(a); ctx.globalAlpha = 1; ctx.fillStyle = L.moon; ctx.beginPath(); ctx.moveTo(s * .16, 0); ctx.lineTo(0, s * .09); ctx.lineTo(-s * .12, s * .02); ctx.lineTo(-s * .05, -s * .08); ctx.closePath(); ctx.fill(); ctx.strokeStyle = L.moonDark; ctx.lineWidth = 1; ctx.stroke(); ctx.restore(); }
    for (const q of K.flying) { if (!q.on) continue; PT.x = q.x; PT.y = q.y; const [x, y] = toScreen(PT), sc = q.hunger ? .55 : .48;
      if (liftedView(floor, q, "atlasRing", q.x, q.y, .55, still ? 0 : q.spin, sc, 1, t)) { ctx.globalAlpha = .2; ctx.fillStyle = L.ringGlow; ctx.beginPath(); ctx.ellipse(x, y, s * sc, s * sc * .4, 0, 0, 7); ctx.fill(); continue; }
      const lift = s * .5 * up; ctx.globalAlpha = .3; ctx.strokeStyle = L.ringGlow; ctx.lineWidth = Math.max(2, s * .1); ctx.beginPath(); ctx.moveTo(x - q.dx * s * .9, y - q.dy * s * .9 - lift); ctx.lineTo(x, y - lift); ctx.stroke(); // its trail of frost
      drawAtlasRingsStd(ctx, x, y - lift, s * sc, s, 0, 1, q.spin, still); }
    for (const q of K.meteors) { if (!q.on) continue; PT.x = q.x; PT.y = q.y; const [x, y] = toScreen(PT), M = ATLAS.hunger.meteors, k = Math.max(0, q.fall / M.fall), h = V.meteorHeight * k;
      ctx.globalAlpha = .25 + .4 * (1 - k); ctx.strokeStyle = "#ffb35a"; ctx.lineWidth = Math.max(1, s * .04); ctx.beginPath(); ctx.ellipse(x, y, M.radius * s * (.4 + .6 * (1 - k)), M.radius * s * .62 * (.4 + .6 * (1 - k)), 0, 0, 7); ctx.stroke(); // where it lands
      if (liftedView(floor, q, "atlasMeteor", q.x, q.y, h, 0, 1, 1, t)) continue;
      const hx = x + s * .6 * h * .5, hy = y - s * h * up - s * .2; ctx.globalAlpha = .5; ctx.strokeStyle = "#ffb35a"; ctx.lineWidth = Math.max(3, s * .14); ctx.beginPath(); ctx.moveTo(hx + s * .7, hy - s * 1.1); ctx.lineTo(hx, hy); ctx.stroke();
      ctx.globalAlpha = .95; ctx.strokeStyle = L.goldCore; ctx.lineWidth = Math.max(1.5, s * .05); ctx.stroke(); drawAtlasMoonStd(ctx, hx, hy, s * .12); }
    if (p && p.hp > 0 && worn && hungerSelected(game)) { PT.x = p.x + .5; PT.y = p.y + .82; const [x, y] = toScreen(PT); drawHunger(ctx, game, x, y, s, t, still); }
  } finally { ctx.restore(); }
}
// The find in the world: a squat plinth of old stone with the Atlas Stone on it, its star-lines glinting; taken, the plinth alone.
export function drawTitanPlinth(ctx, o, s, now = 0) {
  const L = ATLAS.look, cxp = (o.x + .5) * s, cyp = (o.y + .7) * s, taken = o.state === "opened", pulse = taken ? 0 : .5 + .5 * Math.sin(now / 600 + o.x);
  ctx.save(); ctx.translate(cxp, cyp); ctx.scale(ATLAS_FIND.drawn, ATLAS_FIND.drawn); ctx.translate(-cxp, -cyp);
  ctx.fillStyle = "#3d3a36"; ctx.fillRect(cxp - s * .42, cyp - s * .22, s * .84, s * .24); ctx.fillStyle = "#5e5a54"; ctx.fillRect(cxp - s * .42, cyp - s * .3, s * .84, s * .1); // the plinth
  ctx.strokeStyle = L.goldDim; ctx.lineWidth = Math.max(1, s * .02); ctx.beginPath(); ctx.moveTo(cxp - s * .3, cyp - s * .1); ctx.lineTo(cxp + s * .3, cyp - s * .1); ctx.stroke();
  if (!taken) { ctx.globalAlpha = .12 + .12 * pulse; ctx.fillStyle = L.gold; ctx.beginPath(); ctx.arc(cxp, cyp - s * .62, s * .55, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
    drawAtlasStoneStd(ctx, cxp, cyp - s * .62, s * .34, .5, .7, .7, .3 + .5 * pulse, 1, false); }
  ctx.restore();
}
