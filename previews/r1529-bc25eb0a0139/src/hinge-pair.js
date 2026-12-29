// The Hinge Pair (Tim, 2026-12-27: "Okay, keep going with the bosses"; his catalogue's M5). A mid-boss of two porcelain masks, each the
// half of one head: a deep face of white glaze with a lacquered hollow behind it, brass hinge knuckles on its rim. They float apart, a
// beam of light strung between them, and they share one life: only a hit on both within `pair.window` s of each other wounds it. A lone
// hit rings off the glaze ("ting") and is held on that mask (its crack glows) until the window passes; strike the other in time and both
// land together ("both!").
//
// Their faces (Tim, 2026-12-27, faces rework: "they're generally neutral, and they take on a wicked face, a demonic face, a smiling face,
// an angry face ... two sides of a coin"): each mask is neutral by default and takes on faces from HINGE_FACES (smiling, laughing, sad,
// angry, apathetic, wicked, demonic, screaming, serene, hollow), each its own, morphing over HINGE_FACE.morph s. The face a mask shows in
// a move's windup is that move's (HINGE_ATTACKS[id].face) and it glows, so the face tells the move. Its partner answers it, hashed from
// the pair's mood: it mirrors the face, shows the opposite one (HINGE_OPPOSITE) or keeps its own. Between moves they drift through
// passing faces of their own (mirrored, opposite or unrelated, at half strength, never glowing). Joined (Close the Book's hang, Heads and
// Tails) the two halves close rim to rim into one head with a face on each side that turns (e.hingeJoin, e.hingeSpin).
//
// Where (pinned once, on ground first generated from this version on; HINGE_PLACES): a Pentagon grand hall, a crossing that holds a
// treasure annex (the pair keeps its threshold) and, as the guardian, a floor below the first of a Deep Annex, each from ring HINGE.ring.
// A place generated before has no pin and never gains one; the pair is laid at load over the place as laid (hingeLayInto), after every
// other creature, so no other spawn changes.
//
// Its moves (each marked on the ground a beat before it lands; every one in HINGE_ATTACKS with its face, its numbers in HINGE):
//   hingeBeam    Bridge Beam (passive): the beam between them burns what it crosses, a tick at a time.
//   hingeScissor Scissor (laughing, both): they fly round past each other and the beam sweeps the marked circle. Jump it or dodge through.
//   hingeCharge  Charge (smiling): a lunge along a marked lane. Step off it.
//   hingeBook    Close the Book (hollow, both): they swing out to either side of her and slam shut across the marked strip, then hang
//                joined as one head, turning, open to one blow on both. Step out of the strip, forward or back.
//   hingeRain    Weeping Rain (sad; water): tears mark five tiles round her, then fall; a tear that lands leaves her Soaked (the
//                Cloudfront's status, cloudfront.ts soakFoe through the game's hingeSoak) and puts out a burn.
//   hingeScream  Scream (screaming; sound): the mouth gapes and three rings of sound run out over the marked cone; the first to catch
//                her staggers her. Step out of the cone, or dodge the ring.
//   hingeSwarm   Swarm Breath (demonic): a stream of crawling things pours from its mouth and eyes over the marked cone, turning after
//                her slowly. A breath: nothing is left crawling after. Step out to the side.
//   hingeBlob    Blob Lob (wicked; fire): three molten blobs arc onto marked rings round her and burst, setting her alight; one of them
//                leaves a lava puddle that burns whoever stands in it (at most HINGE_CAPS.puddles a mask).
//   hingeThunder Thunder Glare (angry; lightning): forks mark where she is and where she is going, then strike; on a Soaked Wayfarer a
//                fork hits `thunder.wet` times harder (the Cloudfront's Soaked multiple) and leaves her Shocked (cloudfront.ts shockFoe).
//   hingeFrost   Frost Sigh (apathetic; ice): a cold breath over the marked cone: chilled (slowed), a burn put out; chilled already,
//                frozen a moment. Fire sets her alight again after.
//   hingeWell    Gravity Well (serene; gravity): a well marked round her; inside it she is slowed hard, and it crushes what is still in
//                it when it closes. Walk out.
//   hingeHeads   Heads and Tails (screaming and demonic, joined): the two close into one head that turns; its screaming face throws
//                sound before it, its demonic face breathes the swarm behind. Stand under it or beyond its reach.
// Torn Hinge (at `torn.at` of the life): the beam breaks and each mask has its own health (half the rest each) and its own half of the
//   solo moves (HINGE_TORN). The one left standing when the other falls takes up every solo move and moves `torn.speed` faster.
//
// Bounded for the phone: two actors; per mask fixed pools allocated once (HINGE_CAPS); no per-frame allocation (the particles hash by
// arithmetic); every choice hashed from stable ids (no Math.random). A reload resumes no move, holds no banked hit and shows a neutral
// face (resetHingeRuntime); the torn state, its halves and a survivor stay.
//
// Pure: imports random.ts only, so the pack, the game, both views and the tests may import it. The Wayfarer's statuses come through the
// world: w.hurt, w.ignite (burn), w.slow (chill, the well), w.stun (freeze, the scream's stagger) and the game's hingeSoak / hingeWet /
// hingeShock / hingeQuench (the Cloudfront's Soaked and Shocked on her, and her burn put out); without them it keeps its own clocks.
//
// The pose contract the art reads (never timing): e.hingeSide (0 or 1), e.hingeAlt (tiles over the floor), e.hingeOpen (0 .. 1), e.hingeWind
// (0 .. 1, a windup's gather), e.hingeFace { x, y } (its facing), e.hingeExpr / e.hingeExprWas (face keys), e.hingeExprT (s since the
// face changed), e.hingeExprAmt / e.hingeExprAmtWas (its strength), e.hingeGlow (0 .. 1), e.hingeJoin (0 .. 1), e.hingeSpin (radians),
// e.hingeTorn, e.hingeAlone, e.hingeTing / e.hingeBoth (s since the last lone or paired hit), e.hingeCrack (0 .. 1), e.hingeArmed (s left
// on its window), e.hingeFx (pools); hingeFaceParams blends a face for both views.
import { hashSeed } from "./random.js?v=r1529-bc25eb0a0139";

const TAU = Math.PI * 2;
export const HINGE_KIND = "hingePair";
export const isHinge = (e) => e?.kind === HINGE_KIND;
const hyp = (x, y) => Math.sqrt(x * x + y * y);
const frac = (key) => (hashSeed(key) % 1000) / 1000;
const clamp01 = (x) => x < 0 ? 0 : x > 1 ? 1 : x;
const smooth = (x) => { x = clamp01(x); return x * x * (3 - 2 * x); };
// an arithmetic hash in [0, 1) (no strings: the particles and moods call it every frame)
export function hingeHash(a, b) { let x = Math.imul((a | 0) ^ Math.imul(b | 0, 0x9e3779b1), 0x85ebca6b); x ^= x >>> 13; x = Math.imul(x, 0xc2b2ae35); x ^= x >>> 16; return (x >>> 0) / 4294967296; }
const f = (o) => { for (const v of Object.values(o)) if (v && typeof v === "object" && !Object.isFrozen(v)) f(v); return Object.freeze(o); };

// ---------------------------------------------------------------- the numbers (every one here; the moves' own in HINGE_ATTACKS)
export const HINGE = f({
  version: 1,
  ring: 8, // from this ring out (the ring of the place's section: world.ts regionalThreat)
  profile: { name: "The Hinge Pair", names: ["The Obverse Mask", "The Reverse Mask"], attackGap: 1.15, staggerResistance: .9 },
  // its base vitals by place (one life, both masks hold it): the place's own scaling then takes them as it takes every creature there
  // (game.ts createEnemyFromSpawn: a crossing's dungeon threat and boost, a Pentagon chamber's floor, a Deep Annex floor's scale and its
  // guardian's share; regionalScale's ordinary threat)
  // (Tim, 2026-12-27: "they go down too quickly... at least the level of the Foundry Bailiffs"): every place's hp × 49 and damage × 1.1
  // (hall 590/37, annex 530/36, guard 390/30, field 800/60 before), early 3.5 until 300 → 1.3 until 400 (tests/hinge-pair.test.ts duels)
  vitals: { hall: { hp: 28900, damage: 41 }, annex: { hp: 25970, damage: 40 }, guard: { hp: 19110, damage: 33 }, field: { hp: 39200, damage: 66 } },
  // near the Refuge its life is `early.hp` times as much, the boost fading to nothing by ring `early.until` (the regional ramp is gentle there)
  early: { hp: 1.3, until: 400 },
  // a mask: `hit` the radius blows use, `alt` its hover over the floor (tiles; the art's too), `bob` its hover's sway
  body: { hit: .62, alt: .95, bob: .06 },
  sight: 9,
  // the paired rule: a hit counts when the other mask was struck within `window` s; a lone hit is held on its mask (at most `bank` of the
  // life) until then; the cues last `ting` and `both` s
  pair: { window: 1, bank: .08, ting: .45, both: .7 },
  // between moves: the pair hangs `near`..`far` off her, side by side, `gap` apart (it breathes between the two over `breathe` s), its
  // bearing round her turning `turn` radians a second; a mask flies `speed` tiles a second (a move's gather `rush`); torn, one closer than
  // `close` (inside its moves' reach) drifts back at `backOff` of its speed, slower than she walks
  drift: { speed: 2.3, rush: 9, near: 3.1, far: 4.3, close: 2.1, backOff: .6, gap: [2.6, 3.8], breathe: 5.5, turn: .22, follow: 6 },
  // Bridge Beam: `width` either side of the line between them, a tick every `tick` s; none longer than `maxLen`
  beam: { width: .3, tick: .5, maxLen: 8 },
  scissor: { radius: 3.6, minRadius: 1.8, width: .45 },
  charge: { speed: 9, reach: 6, hit: .5, width: .55 },
  // Close the Book: the strip `band` wide, `reach` either side of her; joined after the slam, the head turns `turn` radians a second
  book: { reach: 2.7, band: 1.5, meet: .62, turn: .9 },
  // Weeping Rain: `tears` tears within `spread` of her, `r` each, falling over the last `fall` s, `stagger` apart; one that lands Soaks
  // her for `soak` s
  rain: { tears: 5, spread: 1.9, r: .6, fall: .5, stagger: .14, soak: 5.5 },
  // Scream: rings of sound over a cone `half` radians either side, `reach` long, `rings` of them `every` s apart running `speed` tiles a
  // second from its mouth; the first to catch her staggers her `stagger` s
  scream: { reach: 6, half: .55, rings: 3, every: .18, speed: 9, stagger: .35 },
  // Swarm Breath: a cone `half` either side, `reach` long, a bite every `tick` s she stands in it, turning after her `turn` radians a second;
  // a crawler born every `emit` s lives `life` s, spread `spread` radians about the breath
  swarm: { reach: 5, half: .42, tick: .25, turn: .8, emit: .028, life: .6, spread: .55 },
  // Blob Lob: `blobs` blobs on rings within `spread` of her, `stagger` s apart, each `flight` s in the air (an arc `arc` tiles high),
  // bursting `r` round where it lands and setting her alight (`burn.s` s at `burn.dps` of its blow a second); one a lob leaves a puddle
  // `r` round for `life` s that bites (`damage` of its blow) every `tick` s and sets her alight again
  blob: { blobs: 3, spread: 1.6, stagger: .12, flight: .75, arc: 1.6, r: .95, burn: { s: 3, dps: .05 }, puddle: { r: .85, life: 4.5, tick: .5, damage: .18 } },
  // Thunder Glare: `forks` forks: on her, then where she is going (`lead` s of her pace, at most `leadMax` tiles, scattered `scatter`),
  // `stagger` s apart, `r` round each, the strike seen `strike` s; Soaked she takes `wet` times the blow (cloudfront.ts
  // CLOUDFRONT.soaked.damage) and is Shocked (`shock` s, drawn)
  thunder: { forks: 3, lead: .5, leadMax: 1.6, scatter: 1.2, r: .75, stagger: .16, strike: .3, wet: 1.5, shock: .9 },
  // Frost Sigh: a cone `half` either side, `reach` long; struck, she is slowed to `slow` of her pace for `chill` s and her burn goes out;
  // struck again while still chilled, frozen `freeze` s
  frost: { reach: 4.5, half: .5, slow: .55, chill: 2.5, freeze: .7 },
  // Gravity Well: `r` round where she stood; inside it she moves at `slow` of her pace (`hold` s at a time, laid each frame), and when
  // it closes whatever is within `crush` of its radius is crushed
  well: { r: 2.3, slow: .45, hold: .25, crush: 1 },
  // Heads and Tails: the head forms `approach` tiles off her toward where the pair was and turns `turn` of a full turn while active, its
  // faces' cones `half` either side and `reach` long, none within `safe` of the head; the demonic side bites `tail` of the blow every
  // `tick` s; sound rings thrown every `ring` s
  heads: { approach: 2.2, turn: .85, reach: 4.2, half: .38, safe: .75, tick: .3, tail: .28, ring: .3 },
  torn: { at: .5, share: .5, speed: 1.3, gap: .7 },
  // the joined moves wait this long (s) after the pair first wakes: the fight opens on single faces
  opening: { hingeHeads: 9, hingeBook: 4 },
  // what each mask pays on its fall (game.ts defeatEnemy): × a creature's experience and this many more drops (the pair: twice that)
  rewards: { xp: 3, drops: 1 },
  text: {
    ting: "Ting! The glaze rings hollow: strike the other mask within a second.",
    both: "Both!",
    torn: "The hinge tears! The beam breaks, and each mask goes its own way.",
    alone: "Its partner shattered, the last mask takes up both their parts, and quickens.",
  },
});

// ---------------------------------------------------------------- the faces
// A face (every number a share): `brow` [tilt, raise] for the left brow then the right (tilt + lifts the inner end: sorrow; - drops it:
// anger), `lid` [left, right] how far each upper lid has closed and `slant` (+ the inner corner low: a glare; - high: grief), `low` the
// lower lids risen (a smile's squint), `mouth` [left corner, right corner] (+ up), its `width` and how far it gapes (`open`), `teeth`
// bared, painted `tears`, a `glow` in the eyes ("ember" red, "cold" white-blue, "violet" a gem on the brow) and `hollow` sockets (no
// whites: a black void). Neutral is the mask at rest: calm, a little heavy-lidded, a thin closed mouth.
export const HINGE_FACES = f({
  neutral:   { name: "neutral",   brow: [0, 0, 0, 0],             lid: [.22, .22], slant: 0,    low: 0,   mouth: [0, 0], width: .78, open: 0,    teeth: 0, tears: 0, glow: null,     hollow: 0 },
  smiling:   { name: "smiling",   brow: [.15, .25, .15, .25],     lid: [0, 0],     slant: 0,    low: .6,  mouth: [1, 1], width: 1.05, open: .1,  teeth: 0, tears: 0, glow: null,     hollow: 0 },
  laughing:  { name: "laughing",  brow: [.3, .38, .3, .38],       lid: [.45, .45], slant: -.1,  low: .55, mouth: [1, 1], width: 1.15, open: .7,  teeth: 1, tears: 0, glow: null,     hollow: 0 },
  sad:       { name: "sad",       brow: [.65, .12, .65, .12],     lid: [.38, .38], slant: -.5,  low: 0,   mouth: [-1, -1], width: .82, open: .05, teeth: 0, tears: 1, glow: null,     hollow: 0 },
  angry:     { name: "angry",     brow: [-.75, -.15, -.75, -.15], lid: [.28, .28], slant: .65,  low: .15, mouth: [-.55, -.55], width: 1, open: .35, teeth: 1, tears: 0, glow: "cold", hollow: 0 },
  apathetic: { name: "apathetic", brow: [0, -.22, 0, -.22],       lid: [.64, .64], slant: 0,    low: .12, mouth: [-.12, -.12], width: .58, open: 0, teeth: 0, tears: 0, glow: "cold", hollow: 0 },
  wicked:    { name: "wicked",    brow: [-.65, 0, .35, .38],      lid: [.38, .18], slant: .45,  low: .28, mouth: [.25, 1], width: 1, open: .12,     teeth: 0, tears: 0, glow: "ember",  hollow: 0 },
  demonic:   { name: "demonic",   brow: [-.95, -.05, -.95, -.05], lid: [0, 0],     slant: .85,  low: 0,   mouth: [.9, .9], width: 1.3, open: .85,   teeth: 1, tears: 0, glow: "ember",  hollow: 1 },
  screaming: { name: "screaming", brow: [.75, .45, .75, .45],     lid: [0, 0],     slant: -.25, low: 0,   mouth: [0, 0], width: .78, open: 1,       teeth: 0, tears: 0, glow: null,     hollow: 0 },
  serene:    { name: "serene",    brow: [.22, .15, .22, .15],     lid: [1, 1],     slant: 0,    low: 0,   mouth: [.35, .35], width: .6, open: 0,     teeth: 0, tears: 0, glow: "violet", hollow: 0 },
  hollow:    { name: "hollow",    brow: [0, -.05, 0, -.05],       lid: [0, 0],     slant: 0,    low: 0,   mouth: [0, 0], width: .95, open: .05,     teeth: 0, tears: 0, glow: null,     hollow: 1 },
});
export const HINGE_FACE_KEYS = Object.freeze(Object.keys(HINGE_FACES));
// the opposite of each face (an answering mask's "one happy and one sad")
export const HINGE_OPPOSITE = f({ neutral: "neutral", smiling: "sad", laughing: "sad", sad: "smiling", angry: "apathetic", apathetic: "angry", wicked: "serene", demonic: "serene", screaming: "apathetic", serene: "wicked", hollow: "hollow" });
// `morph` s a change of face takes; between moves a passing face every `idle` s (hashed), held `hold` s, at `idleAmt` strength, from
// `idleFaces`; an answering mask mirrors at `mirror` strength or shows the opposite at `opposite`; the glow comes and goes at `glowRate`
export const HINGE_FACE = f({ morph: .2, idle: [2.4, 5.2], hold: [1.1, 2], idleAmt: .5, idleFaces: ["smiling", "sad", "angry", "apathetic", "wicked", "serene"], mirror: .6, opposite: .75, glowRate: 8 });
// A face as numbers (the views blend them): brow tilt L, raise L, tilt R, raise R; lid L, lid R, slant; low; corner L, corner R; width;
// open; teeth; tears; ember; cold; violet; hollow.
export const HINGE_FACE_PARAMS = 18;
const FACE_VEC = (() => { const o = {}; for (const k of HINGE_FACE_KEYS) { const F = HINGE_FACES[k], v = new Float64Array(HINGE_FACE_PARAMS);
  v.set([F.brow[0], F.brow[1], F.brow[2], F.brow[3], F.lid[0], F.lid[1], F.slant, F.low, F.mouth[0], F.mouth[1], F.width, F.open, F.teeth, F.tears, F.glow === "ember" ? 1 : 0, F.glow === "cold" ? 1 : 0, F.glow === "violet" ? 1 : 0, F.hollow]); o[k] = v; } return Object.freeze(o); })();
export const hingeFaceVec = (key) => FACE_VEC[key] || FACE_VEC.neutral;
const FACE_SCRATCH = new Float64Array(HINGE_FACE_PARAMS);
// The face a mask shows this frame, blended (from the face it had to the one it is taking, each at its strength over neutral), into `out`.
export function hingeFaceParams(e, out = FACE_SCRATCH) {
  const N = FACE_VEC.neutral, A = hingeFaceVec(e?.hingeExpr), B = hingeFaceVec(e?.hingeExprWas), a1 = clamp01(Number.isFinite(e?.hingeExprAmt) ? e.hingeExprAmt : 1), a0 = clamp01(Number.isFinite(e?.hingeExprAmtWas) ? e.hingeExprAmtWas : 1);
  const k = smooth((Number.isFinite(e?.hingeExprT) ? e.hingeExprT : 99) / HINGE_FACE.morph);
  for (let i = 0; i < HINGE_FACE_PARAMS; i++) { const v1 = N[i] + (A[i] - N[i]) * a1, v0 = N[i] + (B[i] - N[i]) * a0; out[i] = v0 + (v1 - v0) * k; }
  return out;
}
// how far through a change of face it is (0 just begun .. 1 settled): the views' flinch
export const hingeMorph = (e) => clamp01((Number.isFinite(e?.hingeExprT) ? e.hingeExprT : 99) / HINGE_FACE.morph);
export function hingeSetFace(e, key, amt = 1) {
  if (!e || !HINGE_FACES[key]) return false; const a = clamp01(amt);
  if (e.hingeExpr === key && Math.abs((Number(e.hingeExprAmt) || 0) - a) < 1e-6) return false;
  e.hingeExprWas = HINGE_FACES[e.hingeExpr] ? e.hingeExpr : "neutral"; e.hingeExprAmtWas = Number.isFinite(e.hingeExprAmt) ? e.hingeExprAmt : 1; e.hingeExpr = key; e.hingeExprAmt = a; e.hingeExprT = 0; return true;
}

export const HINGE_ATTACKS = {
  hingeBeam: { id: "hingeBeam", name: "Bridge Beam", range: [0, 0], cooldown: 0, windup: 0, active: 0, recover: 0, damage: .35, face: "neutral", tags: ["beam"], text: "The beam of light between the masks burns whatever crosses it. Go round it, never through." },
  hingeScissor: { id: "hingeScissor", name: "Scissor", range: [0, 7], cooldown: 9, windup: .8, active: .55, recover: .6, damage: 1.3, face: "laughing", tags: ["beam", "sweep"], text: "Both masks laugh; they fly round past each other and the beam sweeps the marked circle. Jump it, or dodge through it." },
  hingeCharge: { id: "hingeCharge", name: "Charge", range: [2, 8], cooldown: 7, windup: .7, active: .7, recover: .55, damage: 1, face: "smiling", tags: ["melee", "charge"], text: "A mask smiles and leans back, then lunges down the marked lane. Step off the lane." },
  hingeBook: { id: "hingeBook", name: "Close the Book", range: [0, 6], cooldown: 12, windup: 1.2, active: .3, recover: .8, damage: 1.5, face: "hollow", tags: ["melee", "joined"], text: "Their eyes go hollow; they swing out to either side of you and slam shut across the marked strip. Step out of it, forward or back; then strike the head they close into, both faces at once." },
  hingeRain: { id: "hingeRain", name: "Weeping Rain", range: [2, 8], cooldown: 7, windup: .75, active: .9, recover: .5, damage: .45, element: "water", face: "sad", tags: ["ranged", "water"], text: "A mask weeps; its tears mark five tiles round you, then fall. A tear that lands leaves you Soaked, and puts out a burn. Stand clear of the marks." },
  hingeScream: { id: "hingeScream", name: "Scream", range: [0, 6], cooldown: 8, windup: .75, active: .75, recover: .6, damage: 1, face: "screaming", tags: ["sound", "cone"], text: "A mask's mouth gapes; rings of sound run out over the marked cone and the first to catch you staggers you. Step out of the cone, or dodge the ring." },
  hingeSwarm: { id: "hingeSwarm", name: "Swarm Breath", range: [0, 5.5], cooldown: 9, windup: .85, active: 1.5, recover: .6, damage: .28, face: "demonic", tags: ["breath", "cone"], text: "A mask's face turns demonic; crawling things pour from its mouth and eyes over the marked cone, turning after you. Step out to the side." },
  hingeBlob: { id: "hingeBlob", name: "Blob Lob", range: [2.5, 8.5], cooldown: 8, windup: .75, active: 1.05, recover: .5, damage: .7, element: "fire", face: "wicked", tags: ["ranged", "fire"], text: "A wicked grin; it spits molten blobs onto the marked rings. They burst and set you alight, and one leaves a lava puddle. Stand clear of the rings and the puddles." },
  hingeThunder: { id: "hingeThunder", name: "Thunder Glare", range: [0, 9], cooldown: 8, windup: .8, active: .8, recover: .5, damage: .75, element: "lightning", face: "angry", tags: ["ranged", "lightning"], text: "An angry glare, eyes white-hot; forks mark where you are and where you are going, then strike. Soaked, they hit you harder and shock you. Keep moving, and stay dry." },
  hingeFrost: { id: "hingeFrost", name: "Frost Sigh", range: [0, 5], cooldown: 8, windup: .8, active: .45, recover: .6, damage: .9, element: "ice", face: "apathetic", tags: ["breath", "cone", "ice"], text: "A bored, heavy-lidded sigh of frost over the marked cone: it chills you and puts out a burn; chilled already, it freezes you a moment. Step out to the side." },
  hingeWell: { id: "hingeWell", name: "Gravity Well", range: [0, 8], cooldown: 11, windup: .7, active: 1.8, recover: .6, damage: 1.25, element: "gravity", face: "serene", tags: ["ground", "gravity"], text: "A mask shuts its eyes; a well opens round you, dragging at your steps, and crushes what is still inside when it closes. Walk out." },
  hingeHeads: { id: "hingeHeads", name: "Heads and Tails", range: [0, 6], cooldown: 18, windup: 1, active: 2.1, recover: .8, damage: .9, face: "screaming", partnerFace: "demonic", tags: ["joined", "sound", "breath"], text: "The masks close into one head that turns: the screaming face throws sound before it, the demonic face breathes the swarm behind. Stand right under it, or beyond its reach." },
};
export const HINGE_MOVES = ["hingeScissor", "hingeRain", "hingeCharge", "hingeBook", "hingeScream", "hingeSwarm", "hingeBlob", "hingeThunder", "hingeFrost", "hingeWell", "hingeHeads"];
const SHARED = Object.freeze(["hingeScissor", "hingeBook", "hingeHeads"]);
export const HINGE_SOLO = Object.freeze(["hingeCharge", "hingeRain", "hingeScream", "hingeSwarm", "hingeBlob", "hingeThunder", "hingeFrost", "hingeWell"]);
// torn, each mask keeps half of the solo moves (by side); the survivor takes them all
export const HINGE_TORN = f([["hingeCharge", "hingeScream", "hingeThunder", "hingeFrost"], ["hingeRain", "hingeSwarm", "hingeBlob", "hingeWell"]]);

// Where it is laid (pinned on the place's history at its first generation: `hinge` the version, `hingePlace` the place). `perThousand` of
// the eligible places, each its own hashed roll. The pair stands on floor walked to from the way in (never lethal ground, a doorway, a
// stair, water, a plate, a shaft or its rail), its masks `gap` apart on one level, each with `space` of the 9 tiles round it open, at least `fromEntry`
// from the way in, `clearOf` from every object and `apart` from every other creature. By a treasure annex it keeps the threshold:
// `near` tiles off it. As a Deep Annex floor's guardian the first mask takes the guardian's place and the second stands `partner`
// tiles from it.
export const HINGE_PLACES = f({
  version: 1, stream: "hinge-pair:v1",
  hall: { perThousand: 200 }, annex: { perThousand: 330, near: [2, 10] }, guard: { perThousand: 200, floors: [2, 3] },
  gap: 3.2, fromEntry: 6, clearOf: 1.6, apart: 1.5, space: 7, partner: [2.4, 7],
  lethal: /^(lava|abyss|void|chasm|canyon|river|pit|ocean|sea|deepWater|dungeonWater|toxicWater|swampWater|mireWater|acidPool|lavaPool|slip|whiteSlip|hallVoid)$|Lava$|Abyss$|Void$|Chasm$|Pit$|Water$/,
});

// ---------------------------------------------------------------- the pools (one allocation per mask, on first sight)
export const HINGE_CAPS = f({ marks: 4, drops: 6, blobs: 3, puddles: 3, rings: 3, swarm: 24, bursts: 5 });
export const HINGE_FX_VERSION = 2;
function pool(n, make) { const a = new Array(n); for (let i = 0; i < n; i++) a[i] = make(); return a; }
export function hingePools(e) {
  const F = e.hingeFx; if (F && F.v === HINGE_FX_VERSION && Object.keys(HINGE_CAPS).every((k) => Array.isArray(F[k]) && F[k].length === HINGE_CAPS[k])) return F;
  e.hingeFx = {
    v: HINGE_FX_VERSION, clock: 0, seed: hashSeed(String(e.id || "hinge")) | 0, bearing: NaN, hx: NaN, hy: NaN, axis: 0, beamT: 0, a0: 0, cx: 0, cy: 0, r: 0, ax: 1, ay: 0, prev: 0, said: 0,
    // the passing faces between moves; the swarm's and the rings' clocks; her place (the statuses drawn at her feet) and the clocks of
    // the statuses this mask laid on her (s left: Soaked, chilled, Shocked, frozen; a burn put out)
    moodT: 1, moodOn: false, moodSeq: 0, emitT: 0, emitSeq: 0, tick: 0, ringHit: false, px: 0, py: 0, wet: 0, chill: 0, shock: 0, frozen: 0, quench: 0,
    // a mark on the ground: "lane" (from x, y along ax, ay `len` tiles, `w` either side), "disc" (the Scissor's circle, `r` round x, y),
    // "strip" (Close the Book: `len` either side of x, y along ax, ay, `w` across), "cone" (from x, y along ax, ay, `len` long, `w`
    // radians either side, none within `r`), "well" (`r` round x, y); `warn` s until it lands, `total`, `t` its age, `life`, `tone` its colour
    marks: pool(HINGE_CAPS.marks, () => ({ on: false, kind: "", tone: 0, x: 0, y: 0, ax: 1, ay: 0, len: 0, w: 0, r: 0, warn: 0, total: 0, t: 0, life: 0 })),
    // a drop from above: kind 0 a tear (Soaks), 1 a fork of lightning; its mark at (x, y), `warn` s until it lands (`total` its warning)
    drops: pool(HINGE_CAPS.drops, () => ({ on: false, kind: 0, x: 0, y: 0, r: 0, warn: 0, total: 0, t: 0, life: 0, dmg: 0, fell: false })),
    // a molten blob: from (x0, y0) to (x1, y1), `t` its age (in the air from 0 to `flight`), `r` its burst; `puddle` whether it leaves one
    blobs: pool(HINGE_CAPS.blobs, () => ({ on: false, x0: 0, y0: 0, x1: 0, y1: 0, t: 0, flight: 1, r: 0, dmg: 0, puddle: false })),
    // a lava puddle `r` round (x, y), `t` its age of `life`, `tick` s to its next bite
    puddles: pool(HINGE_CAPS.puddles, () => ({ on: false, x: 0, y: 0, r: 0, t: 0, life: 0, tick: 0, dmg: 0 })),
    // a ring of sound from (x, y) along (ax, ay), `half` radians either side, out to `reach`; `r` how far it has run; `dmg` 0 drawn only
    rings: pool(HINGE_CAPS.rings, () => ({ on: false, x: 0, y: 0, ax: 1, ay: 0, half: 0, r: 0, reach: 0, dmg: 0, t: 0 })),
    // a crawler of the breath (kind 0) or a mote of frost (kind 1): drawn only; it flies (vx, vy) and is gone after `life`
    swarm: pool(HINGE_CAPS.swarm, () => ({ on: false, kind: 0, x: 0, y: 0, vx: 0, vy: 0, t: 0, life: 0, seed: 0 })),
    // drawn only: 0 a ceramic ting, 1 both (a paired hit), 2 the clash of the halves, 3 the hinge's tear / a shattering, 4 a molten burst,
    // 5 a lightning strike, 6 the well's crush, 7 frost, 8 a splash / steam (a burn put out)
    bursts: pool(HINGE_CAPS.bursts, () => ({ on: false, kind: 0, x: 0, y: 0, r: 0, t: 0, life: 0 })),
  };
  return e.hingeFx;
}
export function hingeLive(e, k, kind = -1) { let n = 0; for (const q of e.hingeFx?.[k] || []) if (q.on && (kind < 0 || q.kind === kind)) n++; return n; }
const oldest = (list) => { let q = list[0]; for (const c of list) { if (!c.on) return c; if (c.t > q.t) q = c; } return q; };
function mark(e, kind, x, y, o) { const q = oldest(hingePools(e).marks); q.on = true; q.kind = kind; q.tone = o.tone || 0; q.x = x; q.y = y; q.ax = o.ax ?? 1; q.ay = o.ay ?? 0; q.len = o.len || 0; q.w = o.w || 0; q.r = o.r || 0; q.warn = o.warn || 0; q.total = o.warn || 0; q.t = 0; q.life = o.life ?? (o.warn || 0) + .25; return q; }
function burst(e, kind, x, y, r, life) { const q = oldest(hingePools(e).bursts); q.on = true; q.kind = kind; q.x = x; q.y = y; q.r = r; q.t = 0; q.life = life; return q; }
function clearMarks(e, kind = null) { for (const q of hingePools(e).marks) if (q.on && (!kind || q.kind === kind)) q.on = false; }
function allOff(F) { if (F) for (const k of Object.keys(HINGE_CAPS)) for (const q of F[k] || []) q.on = false; }

// ---------------------------------------------------------------- the pose contract's defaults; a reload's reset
const faceDefaults = () => ({ hingeExpr: "neutral", hingeExprWas: "neutral", hingeExprT: 99, hingeExprAmt: 1, hingeExprAmtWas: 1, hingeGlow: 0, hingeGlowOn: false, hingeJoin: 0, hingeSpin: 0 });
export function hingePoseDefaults() { return { hingeAlt: HINGE.body.alt, hingeOpen: .15, hingeWind: 0, hingeTing: 99, hingeBoth: 99, hingeCrack: 0, hingeArmed: 0, hingeBank: 0, hingeHitAt: null, hingeTorn: false, hingeAlone: false, ...faceDefaults() }; }
export function hingeFace(e) { const h = e.hingeFace; if (!h || !Number.isFinite(h.x) || !Number.isFinite(h.y) || !(h.x || h.y)) e.hingeFace = { x: e.facingX < 0 ? -1 : 1, y: 0 }; return e.hingeFace; }
function face(e, x, y) { const m = hyp(x, y); if (!(m > 1e-9)) return; const h = hingeFace(e); h.x = x / m; h.y = y / m; if (Math.abs(h.x) > .05) e.facingX = h.x >= 0 ? 1 : -1; }
// A reload (monster-pack.ts resetPackRuntime): no move resumes, no lone hit stays held, the face is neutral. What it is stays: torn, alone, its life.
export function resetHingeRuntime(e) {
  if (!isHinge(e)) return e;
  const keep = { hingeTorn: e.hingeTorn === true, hingeAlone: e.hingeAlone === true, hingeSide: e.hingeSide === 1 ? 1 : 0 };
  Object.assign(e, hingePoseDefaults(), keep); if (Number.isFinite(e.hp)) e.hingeHp = e.hp;
  const F = e.hingeFx; if (F) { allOff(F); F.beamT = 0; F.wet = F.chill = F.shock = F.frozen = F.quench = 0; F.moodOn = false; F.moodT = 1; F.ringHit = false; }
  return e;
}

// ---------------------------------------------------------------- its power
// `place`: "hall" | "annex" | "guard" (HINGE.vitals), `ring` its section's (HINGE.early); the place's scaling takes it from there.
export const hingeEarly = (ring) => 1 + (HINGE.early.hp - 1) * Math.max(0, 1 - Math.max(0, Number(ring) || 0) / HINGE.early.until);
export function tuneHinge(c, place = "hall", side = 0, ring = HINGE.early.until) {
  const P = HINGE.profile, v = HINGE.vitals[place] || HINGE.vitals.hall, hp = Math.max(1, Math.round(v.hp * hingeEarly(ring))), damage = Math.max(1, Math.round(v.damage));
  Object.assign(c, { hingePair: true, hingeSide: side === 1 ? 1 : 0, hp, maxHp: hp, damage, baseDamage: damage, staggerResistance: P.staggerResistance, attackGap: P.attackGap, attackCooldownScale: 1, telegraphScale: 1,
    packName: P.names[side === 1 ? 1 : 0], aggro: false, bodyRadius: HINGE.body.hit, packAttacks: [...HINGE_MOVES] });
  if (c.hingeOpen === undefined) Object.assign(c, hingePoseDefaults()); else if (c.hingeExpr === undefined) Object.assign(c, faceDefaults());
  return c;
}
// A mask laid alone (its partner fell before, save.hingePairs): already torn, the survivor, its own half.
export function hingeLone(c) { const hp = Math.max(1, Math.round((Number(c.maxHp) || 1) * HINGE.torn.at * HINGE.torn.share)); Object.assign(c, { hp, maxHp: hp, hingeTorn: true, hingeAlone: true }); return c; }
export const hingeDmg = (e, id) => Math.max(1, Math.ceil((Number(e.damage) || 1) * (HINGE_ATTACKS[id]?.damage ?? 1) * (Number(e.strikeScale) || 1)));

// ---------------------------------------------------------------- the pair
export function hingePartnerOf(e, list) { const id = e?.hingePartner; if (!id) return null; for (const q of list || []) if (q.id === id) return q.dead || !(q.hp > 0) ? null : q; return null; }
// The paired rule. A mask's hit this frame (`drop`, already taken back off it): it lands, with both masks' held hits, when its partner
// was struck within the window; else it is held on this mask (its crack glows) and rings off the glaze. The life never falls past the
// Torn Hinge in one go (the tear comes there). `now` in ms.
export function hingeStrike(e, q, drop, now, w = null) {
  const P = HINGE.pair, max = Number(e.maxHp) || 1, floor = Math.ceil(max * HINGE.torn.at);
  e.hingeHitAt = now; e.hingeArmed = P.window; e.aggro = true; if (q) q.aggro = true;
  const qArmed = !!q && Number.isFinite(q.hingeHitAt) && now - q.hingeHitAt <= P.window * 1000 && q.hingeArmed > 0;
  if (!qArmed) { e.hingeBank = Math.min(max * P.bank, (Number(e.hingeBank) || 0) + drop); e.hingeTing = 0; e.hingeCrack = Math.min(1, e.hingeBank / (max * P.bank)); burst(e, 0, e.x, e.y, .7, P.ting);
    const F = hingePools(e); if (w?.say && F.said < 1) { F.said++; w.say(HINGE.text.ting); } return 0; }
  const land = drop + (Number(e.hingeBank) || 0) + (Number(q.hingeBank) || 0), life = Number(e.hingeHp) || 0, next = Math.max(Math.min(life, floor), life - land), dealt = life - next;
  e.hingeBank = 0; q.hingeBank = 0; e.hingeCrack = 0; q.hingeCrack = 0; e.hingeBoth = 0; q.hingeBoth = 0; e.hingeTing = 99; q.hingeTing = 99;
  const pending = Math.max(0, (Number(q.hingeHp) || 0) - (Number(q.hp) || 0)); // its own hit this frame, not yet taken back (its frame comes after)
  e.hingeHp = e.hp = next; q.hingeHp = next; q.hp = next - pending;
  burst(e, 1, (e.x + q.x) / 2, (e.y + q.y) / 2, 1.2, P.both); e.hitFlash = .18; q.hitFlash = .18;
  return dealt;
}
// Each frame, before its moves: the health it lost since last frame is a hit (by any path: blades, shots, spells, burns); taken back and
// routed through the paired rule. Torn, each mask's health is its own.
export function hingeReconcile(e, q, now, w = null) {
  if (e.hingeTorn) { e.hingeHp = e.hp; return 0; }
  if (!Number.isFinite(e.hingeHp)) { if (q && !q.hingeTorn && Number.isFinite(q.hingeHp)) { e.maxHp = q.maxHp; e.hp = q.hingeHp; } e.hingeHp = e.hp; return 0; } // first sight: one life (the partner's, if it has looked already)
  if (!q) { e.hingeHp = e.hp; return 0; } // its partner is gone (felled, unloaded or never laid): no pair to wait for, so its hits land as they fall
  const drop = e.hingeHp - (Number(e.hp) || 0); if (!(drop > 1e-6)) { if (e.hp > e.hingeHp) e.hingeHp = e.hp; return 0; }
  e.hp = e.hingeHp; return hingeStrike(e, q, drop, now, w);
}
// The Torn Hinge: the beam breaks, each mask takes half the life left as its own.
export function hingeTear(e, q, w = null) {
  for (const m of [e, q]) { if (!m) continue; const hp = Math.max(1, Math.round((Number(m.hingeHp ?? m.hp) || 1) * HINGE.torn.share)); m.hingeTorn = true; m.maxHp = hp; m.hp = hp; m.hingeHp = hp; m.hingeBank = 0; m.hingeCrack = 0; m.hingeArmed = 0;
    const s = m.pack; if (s?.attack) { s.attack = null; s.phase = null; s.state = "move"; s.data = null; s.t = 0; } if (s) s.gap = .8; m.hingeWind = 0; m.hingeJoin = 0; m.hingeGlowOn = false; hingeSetFace(m, "neutral", 1); clearMarks(m); burst(m, 3, m.x, m.y, 1.1, .7); }
  w?.shake?.(.1, .25); w?.say?.(HINGE.text.torn);
}

// ---------------------------------------------------------------- the Wayfarer's statuses (through the world; its own clocks drawn)
const isWet = (w, F) => typeof w.hingeWet === "function" ? !!w.hingeWet() : F.wet > 0;
function quench(w, F) { if (w.hingeQuench?.()) F.quench = .6; } // steam only where a burn went out
function soakHer(w, F, secs) { F.wet = Math.max(F.wet, secs); w.hingeSoak?.(secs); quench(w, F); }
function burnHer(e, w, S) { w.ignite?.(S.s, Math.max(1, Math.round((Number(e.damage) || 1) * S.dps))); }
function chillHer(w, F) { const C = HINGE.frost, frozen = F.chill > 0; quench(w, F); w.slow?.(C.slow, C.chill); if (frozen) { w.stun?.(C.freeze); F.frozen = C.freeze; } F.chill = C.chill; return frozen; }
function shockHer(w, F) { w.hingeShock?.(); F.shock = HINGE.thunder.shock; }
// whether (px, py) is inside the cone from (ox, oy) along (ax, ay), `half` radians either side, out to `reach`, beyond `min`
export function inCone(px, py, ox, oy, ax, ay, reach, half, min = 0) { const dx = px - ox, dy = py - oy, d = hyp(dx, dy); if (d > reach + .3 || d < min) return false; if (d < .45) return true; return (dx * ax + dy * ay) / d >= Math.cos(half); }

// ---------------------------------------------------------------- its moves
const A = (id) => HINGE_ATTACKS[id];
function hurt(e, w, n, id, opts = null) { return !!w.hurt?.(e, n, opts ? { ...opts, source: id } : { source: id }); }
const open = (w, x, y) => !w.open || w.open(x, y);
const speedOf = (e) => (Number(e.speedMultiplier) || 1) * (e.hingeAlone ? HINGE.torn.speed : 1);
// fly toward (tx, ty) at `v` tiles a second (never into closed ground: it slides along it)
function flyTo(e, w, tx, ty, v) {
  const dx = tx - e.x, dy = ty - e.y, d = hyp(dx, dy); if (!(d > .02)) return; const st = Math.min(d, v * w.dt), ux = dx / d * st, uy = dy / d * st;
  if (open(w, e.x + ux, e.y + uy)) w.move(e, ux, uy); else if (open(w, e.x + ux, e.y)) w.move(e, ux, 0); else if (open(w, e.x, e.y + uy)) w.move(e, 0, uy);
}
function place(e, x, y) { e.x = x; e.y = y; }
const pairKey = (e) => hashSeed(String(e.hingeOf || e.id || "hinge")) | 0;
// The faces a move shows: its own on the mover (glowing), and its partner's answer: a shared move's own face; else (hashed on the pair's
// mood) the same face weaker (mirror), the opposite face, or its own neutral. A torn partner busy with its own move keeps its face.
function showMove(e, q, id, s) {
  const M = A(id), P = HINGE_FACE; hingeSetFace(e, M.face, 1); e.hingeGlowOn = true; for (const m of q ? [e, q] : [e]) { const F = hingePools(m); F.moodOn = false; F.moodT = P.idle[0]; }
  if (!q || (q.pack?.attack && !SHARED.includes(id))) return;
  if (SHARED.includes(id)) { hingeSetFace(q, M.partnerFace || M.face, 1); q.hingeGlowOn = true; return; }
  const r = Math.floor(hingeHash(pairKey(e), (Number(s.seq) || 0) * 7 + 3) * 3); q.hingeGlowOn = false;
  if (r === 0) hingeSetFace(q, M.face, P.mirror); else if (r === 1) hingeSetFace(q, HINGE_OPPOSITE[M.face] || "neutral", P.opposite); else hingeSetFace(q, "neutral", 1);
}
function begin(e, s, w, id, data = null, q = null) {
  const p = w.player, M = A(id);
  s.attack = id; s.phase = "windup"; s.t = M.windup; s.seq = (Number(s.seq) || 0) + 1; s.state = "attack"; s.last = id; s.hitOnce = false; s.tele = null;
  s.cd = s.cd || {}; s.cd[id] = M.cooldown;
  const dx = p.x - e.x, dy = p.y - e.y, m = hyp(dx, dy) || 1; s.data = data || { ax: dx / m, ay: dy / m, left: 0, k: 0, fired: false, spin: 1, spin0: 0, hx: 0, hy: 0 };
  showMove(e, q || hingePartnerOf(e, w.enemies), id, s);
  START[id](e, s, w); w.moveSeen?.(e, id);
}
const toPhase = (s, phase, t) => { s.phase = phase; s.t = t; };
const gapOf = (e) => (Number(e.attackGap) || HINGE.profile.attackGap) * (e.hingeAlone ? HINGE.torn.gap : 1);
function endMove(e, s, gap, q = null) {
  if (e.hingeFx) e.hingeFx.bearing = NaN; /* the pair's centre is taken again from where they are */ s.attack = null; s.phase = null; s.state = "move"; s.data = null; s.tele = null; s.t = 0; s.gap = gap; e.hingeWind = 0; e.hingeGlowOn = false; hingeSetFace(e, "neutral", 1); clearMarks(e);
  if (q) { q.hingeWind = 0; q.hingeGlowOn = false; hingeSetFace(q, "neutral", 1); if (q.pack) q.pack.gap = Math.max(Number(q.pack.gap) || 0, gap); }
}
// the nearest open spot to (x, y) along the line from (cx, cy), at most `r` out and at least `r0`
function openAlong(w, cx, cy, ux, uy, r, r0) { for (let k = r; k >= r0; k -= .3) { const x = cx + ux * k, y = cy + uy * k; if (open(w, x, y)) return k; } return r0; }
function turnToward(d, tx, ty, step) { const a = Math.atan2(d.ay, d.ax), b = Math.atan2(ty, tx); const k = Math.max(-step, Math.min(step, Math.atan2(Math.sin(b - a), Math.cos(b - a)))); d.ax = Math.cos(a + k); d.ay = Math.sin(a + k); }
// one crawler (kind 0) or frost mote (kind 1) from (x, y) along (ax, ay), `spread` either side, `reach` in `life` s
function emitMote(F, kind, x, y, ax, ay, spread, reach, life) {
  const q = oldest(F.swarm), n = ++F.emitSeq, h1 = hingeHash(F.seed, n), h2 = hingeHash(F.seed ^ 0x5bd1e995, n), a = Math.atan2(ay, ax) + (h1 * 2 - 1) * spread, v = reach / life * (.75 + .4 * h2);
  q.on = true; q.kind = kind; q.x = x + (h2 - .5) * .3; q.y = y + (h1 - .5) * .2; q.vx = Math.cos(a) * v; q.vy = Math.sin(a) * v; q.t = 0; q.life = life * (.8 + .3 * h1); q.seed = n;
}
const START = {
  hingeCharge(e, s, w) { const C = HINGE.charge, d = s.data, p = w.player; d.left = Math.min(C.reach, hyp(p.x - e.x, p.y - e.y) + 1); face(e, d.ax, d.ay); mark(e, "lane", e.x, e.y, { ax: d.ax, ay: d.ay, len: d.left + .3, w: C.width, warn: A("hingeCharge").windup, life: A("hingeCharge").windup + A("hingeCharge").active }); },
  hingeRain(e, s, w) {
    const R = HINGE.rain, F = hingePools(e), p = w.player, turn = frac(`${e.id}:hinge-rain:${s.seq}`) * TAU, M = A("hingeRain"); face(e, p.x - e.x, p.y - e.y);
    for (let i = 0; i < R.tears; i++) { const q = F.drops[i], a = turn + (i - 1) * TAU / (R.tears - 1), r = i === 0 ? 0 : R.spread * (.55 + .45 * frac(`${e.id}:hinge-tear:${s.seq}:${i}`));
      q.on = true; q.kind = 0; q.x = p.x + Math.cos(a) * r; q.y = p.y + Math.sin(a) * r; q.r = R.r; q.warn = q.total = M.windup + R.fall + i * R.stagger; q.t = 0; q.life = q.warn + .35; q.dmg = hingeDmg(e, "hingeRain"); q.fell = false; }
  },
  hingeThunder(e, s, w) {
    const T = HINGE.thunder, F = hingePools(e), p = w.player, v = w.playerVelocity || { x: 0, y: 0 }, M = A("hingeThunder"); face(e, p.x - e.x, p.y - e.y);
    let lx = (Number(v.x) || 0) * T.lead, ly = (Number(v.y) || 0) * T.lead; const lm = hyp(lx, ly); if (lm > T.leadMax) { lx *= T.leadMax / lm; ly *= T.leadMax / lm; }
    const turn = frac(`${e.id}:hinge-thunder:${s.seq}`) * TAU; let n = 0;
    for (const q of F.drops) { if (n >= T.forks) break; if (q.on && q.kind === 0) continue; const k = n === 0 ? 0 : n / (T.forks - 1), sc = n === 0 ? 0 : T.scatter * (.5 + .5 * frac(`${e.id}:hinge-fork:${s.seq}:${n}`)), a = turn + n * 2.4;
      q.on = true; q.kind = 1; q.x = p.x + lx * k + Math.cos(a) * sc; q.y = p.y + ly * k + Math.sin(a) * sc; q.r = T.r; q.warn = q.total = M.windup + .1 + n * T.stagger; q.t = 0; q.life = q.warn + T.strike; q.dmg = hingeDmg(e, "hingeThunder"); q.fell = false; n++; }
  },
  hingeBlob(e, s, w) {
    const B = HINGE.blob, F = hingePools(e), p = w.player, M = A("hingeBlob"), turn = frac(`${e.id}:hinge-blob:${s.seq}`) * TAU, wet = (Number(s.seq) || 0) % B.blobs; face(e, p.x - e.x, p.y - e.y);
    for (let i = 0; i < B.blobs; i++) { const q = F.blobs[i], a = turn + i * TAU / B.blobs, r = i === 0 ? 0 : B.spread * (.6 + .4 * frac(`${e.id}:hinge-blob:${s.seq}:${i}`));
      q.on = true; q.x0 = e.x; q.y0 = e.y; q.x1 = p.x + Math.cos(a) * r; q.y1 = p.y + Math.sin(a) * r; if (!open(w, q.x1, q.y1)) { q.x1 = p.x; q.y1 = p.y; }
      q.t = -(M.windup + i * B.stagger); q.flight = B.flight; q.r = B.r; q.dmg = hingeDmg(e, "hingeBlob"); q.puddle = i === wet; }
  },
  hingeScream(e, s, w) { const S = HINGE.scream, d = s.data, M = A("hingeScream"); face(e, d.ax, d.ay); mark(e, "cone", e.x, e.y, { ax: d.ax, ay: d.ay, len: S.reach, w: S.half, warn: M.windup, life: M.windup + M.active, tone: 1 }); },
  hingeSwarm(e, s, w) { const S = HINGE.swarm, d = s.data, M = A("hingeSwarm"); face(e, d.ax, d.ay); mark(e, "cone", e.x, e.y, { ax: d.ax, ay: d.ay, len: S.reach, w: S.half, warn: M.windup, life: M.windup + M.active, tone: 2 }); },
  hingeFrost(e, s, w) { const C = HINGE.frost, d = s.data, M = A("hingeFrost"); face(e, d.ax, d.ay); mark(e, "cone", e.x, e.y, { ax: d.ax, ay: d.ay, len: C.reach, w: C.half, warn: M.windup, life: M.windup + M.active, tone: 3 }); },
  hingeWell(e, s, w) { const W = HINGE.well, p = w.player, d = s.data, M = A("hingeWell"); d.hx = p.x; d.hy = p.y; face(e, p.x - e.x, p.y - e.y); mark(e, "well", p.x, p.y, { r: W.r, warn: M.windup, life: M.windup + M.active, tone: 4 }); },
  hingeScissor(e, s, w) {
    const S = HINGE.scissor, d = s.data, q = hingePartnerOf(e, w.enemies), p = w.player, F = hingePools(e); if (!q) return;
    let ax = e.x - q.x, ay = e.y - q.y; const m = hyp(ax, ay) || 1; ax /= m; ay /= m;
    const r = Math.min(openAlong(w, p.x, p.y, ax, ay, S.radius, S.minRadius), openAlong(w, p.x, p.y, -ax, -ay, S.radius, S.minRadius));
    F.cx = p.x; F.cy = p.y; F.r = r; F.a0 = Math.atan2(ay, ax); F.prev = F.a0; d.spin = hashSeed(`${e.id}:hinge-scissor:${s.seq}`) & 1 ? 1 : -1;
    mark(e, "disc", p.x, p.y, { r: r + S.width, warn: A("hingeScissor").windup, life: A("hingeScissor").windup + A("hingeScissor").active });
  },
  hingeBook(e, s, w) {
    const B = HINGE.book, q = hingePartnerOf(e, w.enemies), p = w.player, F = hingePools(e); if (!q) return;
    let ax = e.x - q.x, ay = e.y - q.y; const m = hyp(ax, ay) || 1; ax /= m; ay /= m;
    F.cx = p.x; F.cy = p.y; F.ax = ax; F.ay = ay; F.r = Math.min(openAlong(w, p.x, p.y, ax, ay, B.reach, 1.2), openAlong(w, p.x, p.y, -ax, -ay, B.reach, 1.2));
    s.data.spin = hashSeed(`${e.id}:hinge-book:${s.seq}`) & 1 ? 1 : -1;
    mark(e, "strip", p.x, p.y, { ax, ay, len: F.r + .3, w: B.band / 2, warn: A("hingeBook").windup + A("hingeBook").active * .5, life: A("hingeBook").windup + A("hingeBook").active });
  },
  hingeHeads(e, s, w) {
    const H = HINGE.heads, q = hingePartnerOf(e, w.enemies), p = w.player, d = s.data, M = A("hingeHeads"); if (!q) return;
    let ux = (e.x + q.x) / 2 - p.x, uy = (e.y + q.y) / 2 - p.y; const m = hyp(ux, uy); if (m > 1e-6) { ux /= m; uy /= m; } else { ux = 0; uy = -1; }
    const k = openAlong(w, p.x, p.y, ux, uy, H.approach, 1.2); d.hx = p.x + ux * k; d.hy = p.y + uy * k; d.spin = hashSeed(`${e.id}:hinge-heads:${s.seq}`) & 1 ? 1 : -1;
    d.spin0 = Math.atan2(p.y - d.hy, p.x - d.hx) - d.spin * Math.PI / 2; // the screaming face starts a quarter turn off her and turns toward her
    const ax = Math.cos(d.spin0), ay = Math.sin(d.spin0);
    mark(e, "cone", d.hx, d.hy, { ax, ay, len: H.reach, w: H.half, r: H.safe, warn: M.windup, life: M.windup + M.active, tone: 1 });
    mark(e, "cone", d.hx, d.hy, { ax: -ax, ay: -ay, len: H.reach, w: H.half, r: H.safe, warn: M.windup, life: M.windup + M.active, tone: 2 });
  },
};
// the windup's gather (true when it has just ended)
function gather(e, s, M) { e.hingeWind = Math.min(1, 1 - s.t / M.windup); if (s.t <= 0) { e.hingeWind = 0; toPhase(s, "active", M.active); return true; } return false; }
function coneMark(e, tone, x, y, ax, ay) { for (const m of hingePools(e).marks) if (m.on && m.kind === "cone" && m.tone === tone) { m.x = x; m.y = y; m.ax = ax; m.ay = ay; } }
const RUN = {
  hingeCharge(e, s, w) {
    const C = HINGE.charge, d = s.data, M = A("hingeCharge"), p = w.player;
    if (s.phase === "windup") { gather(e, s, M); return; }
    if (s.phase === "active") {
      let step = Math.min(d.left, C.speed * speedOf(e) * w.dt); while (step > 1e-6) { const st = Math.min(.25, step); step -= st; if (!open(w, e.x + d.ax * st, e.y + d.ay * st) || !w.move(e, d.ax * st, d.ay * st)) { d.left = 0; break; } d.left -= st; }
      e.hingeOpen = .6;
      if (!s.hitOnce && p.hp > 0 && hyp(p.x - e.x, p.y - e.y) <= HINGE.body.hit + C.hit) { s.hitOnce = true; if (hurt(e, w, hingeDmg(e, "hingeCharge"), "hingeCharge", { jumpable: false })) { burst(e, 2, p.x, p.y, .6, .3); w.shake?.(.06, .12); } }
      if (d.left <= 1e-6 || s.t <= 0) { clearMarks(e, "lane"); toPhase(s, "recover", M.recover); }
      return; }
    if (s.t <= 0) endMove(e, s, gapOf(e));
  },
  hingeRain(e, s, w) { const M = A("hingeRain"); if (s.phase === "windup") { gather(e, s, M); return; } if (s.phase === "active") { if (s.t <= 0) toPhase(s, "recover", M.recover); return; } if (s.t <= 0) endMove(e, s, gapOf(e)); },
  hingeThunder(e, s, w) { const M = A("hingeThunder"); if (s.phase === "windup") { gather(e, s, M); return; } if (s.phase === "active") { if (s.t <= 0) toPhase(s, "recover", M.recover); return; } if (s.t <= 0) endMove(e, s, gapOf(e)); },
  hingeBlob(e, s, w) { const M = A("hingeBlob"); if (s.phase === "windup") { gather(e, s, M); return; } if (s.phase === "active") { e.hingeOpen = .4; if (s.t <= 0) toPhase(s, "recover", M.recover); return; } if (s.t <= 0) endMove(e, s, gapOf(e)); },
  hingeScream(e, s, w) {
    const S = HINGE.scream, M = A("hingeScream"), d = s.data, F = hingePools(e);
    if (s.phase === "windup") { if (gather(e, s, M)) { F.ringHit = false; d.k = 0; } return; }
    if (s.phase === "active") { const el = M.active - Math.max(0, s.t);
      while (d.k < S.rings && el >= d.k * S.every) { const q = oldest(F.rings); q.on = true; q.x = e.x; q.y = e.y; q.ax = d.ax; q.ay = d.ay; q.half = S.half; q.r = .3; q.reach = S.reach; q.dmg = hingeDmg(e, "hingeScream"); q.t = 0; d.k++; }
      if (s.t <= 0) { clearMarks(e, "cone"); toPhase(s, "recover", M.recover); } return; }
    if (s.t <= 0) endMove(e, s, gapOf(e));
  },
  hingeSwarm(e, s, w) {
    const S = HINGE.swarm, M = A("hingeSwarm"), d = s.data, F = hingePools(e), p = w.player;
    if (s.phase === "windup") { turnToward(d, p.x - e.x, p.y - e.y, S.turn * 1.5 * w.dt); face(e, d.ax, d.ay); coneMark(e, 2, e.x, e.y, d.ax, d.ay); if (gather(e, s, M)) F.tick = 0; return; }
    if (s.phase === "active") { turnToward(d, p.x - e.x, p.y - e.y, S.turn * w.dt); face(e, d.ax, d.ay); coneMark(e, 2, e.x, e.y, d.ax, d.ay); e.hingeOpen = .5;
      F.emitT -= w.dt; while (F.emitT <= 0) { F.emitT += S.emit; emitMote(F, 0, e.x, e.y - .1, d.ax, d.ay, S.spread * .5, S.reach, S.life); }
      F.tick -= w.dt; if (F.tick <= 0) { F.tick += S.tick; if (p.hp > 0 && inCone(p.x, p.y, e.x, e.y, d.ax, d.ay, S.reach, S.half)) hurt(e, w, hingeDmg(e, "hingeSwarm"), "hingeSwarm", { jumpable: false }); }
      if (s.t <= 0) { clearMarks(e, "cone"); toPhase(s, "recover", M.recover); } return; }
    if (s.t <= 0) endMove(e, s, gapOf(e));
  },
  hingeFrost(e, s, w) {
    const C = HINGE.frost, M = A("hingeFrost"), d = s.data, F = hingePools(e), p = w.player;
    if (s.phase === "windup") { gather(e, s, M); return; }
    if (s.phase === "active") {
      if (!d.fired) { d.fired = true; for (let i = 0; i < 10; i++) emitMote(F, 1, e.x, e.y - .1, d.ax, d.ay, C.half * .8, C.reach, .5); burst(e, 7, e.x + d.ax * C.reach * .5, e.y + d.ay * C.reach * .5, C.reach * .45, .5);
        if (!s.hitOnce && p.hp > 0 && inCone(p.x, p.y, e.x, e.y, d.ax, d.ay, C.reach, C.half)) { s.hitOnce = true; if (hurt(e, w, hingeDmg(e, "hingeFrost"), "hingeFrost", { jumpable: false })) chillHer(w, F); } }
      if (s.t <= 0) { clearMarks(e, "cone"); toPhase(s, "recover", M.recover); } return; }
    if (s.t <= 0) endMove(e, s, gapOf(e));
  },
  hingeWell(e, s, w) {
    const W = HINGE.well, M = A("hingeWell"), d = s.data, p = w.player;
    if (s.phase === "windup") { gather(e, s, M); return; }
    if (s.phase === "active") { const inside = p.hp > 0 && hyp(p.x - d.hx, p.y - d.hy) <= W.r; if (inside) w.slow?.(W.slow, W.hold);
      if (s.t <= 0) { burst(e, 6, d.hx, d.hy, W.r, .55); w.shake?.(.08, .16); if (p.hp > 0 && hyp(p.x - d.hx, p.y - d.hy) <= W.r * W.crush) hurt(e, w, hingeDmg(e, "hingeWell"), "hingeWell", { jumpable: false }); clearMarks(e, "well"); toPhase(s, "recover", M.recover); }
      return; }
    if (s.t <= 0) endMove(e, s, gapOf(e));
  },
  hingeScissor(e, s, w) {
    const S = HINGE.scissor, d = s.data, M = A("hingeScissor"), q = hingePartnerOf(e, w.enemies), F = hingePools(e), p = w.player;
    if (!q || e.hingeTorn) { endMove(e, s, gapOf(e), q); return; }
    if (s.phase === "windup") { // gather: both fly to either end of the circle's diameter along the beam
      const k = 1 - Math.exp(-w.dt * 9), ux = Math.cos(F.a0), uy = Math.sin(F.a0);
      place(e, e.x + (F.cx + ux * F.r - e.x) * k, e.y + (F.cy + uy * F.r - e.y) * k); place(q, q.x + (F.cx - ux * F.r - q.x) * k, q.y + (F.cy - uy * F.r - q.y) * k);
      e.hingeWind = q.hingeWind = Math.min(1, 1 - s.t / M.windup); face(e, -ux, -uy); face(q, ux, uy);
      if (s.t <= 0) { place(e, F.cx + ux * F.r, F.cy + uy * F.r); place(q, F.cx - ux * F.r, F.cy - uy * F.r); e.hingeWind = q.hingeWind = 0; F.prev = F.a0; toPhase(s, "active", M.active); }
      return; }
    if (s.phase === "active") { // round past each other: the beam turns half a turn about the circle's middle
      const k = Math.min(1, 1 - Math.max(0, s.t) / M.active), ease = k * k * (3 - 2 * k), a = F.a0 + d.spin * Math.PI * ease, ux = Math.cos(a), uy = Math.sin(a);
      place(e, F.cx + ux * F.r, F.cy + uy * F.r); place(q, F.cx - ux * F.r, F.cy - uy * F.r); e.hingeOpen = q.hingeOpen = .9;
      if (!s.hitOnce && p.hp > 0) { const px = p.x - F.cx, py = p.y - F.cy, r = hyp(px, py);
        if (r <= F.r + S.width) { const c0 = Math.cos(F.prev) * py - Math.sin(F.prev) * px, c1 = ux * py - uy * px, onLine = Math.abs(c1) <= S.width;
          if (onLine || (c0 > 0) !== (c1 > 0) || r < S.width) { s.hitOnce = true; if (hurt(e, w, hingeDmg(e, "hingeScissor"), "hingeScissor", { jumpable: true })) { burst(e, 1, p.x, p.y, .7, .35); w.shake?.(.08, .14); } } } }
      F.prev = a;
      if (s.t <= 0) { clearMarks(e, "disc"); toPhase(s, "recover", M.recover); }
      return; }
    if (s.t <= 0) endMove(e, s, gapOf(e), q);
  },
  hingeBook(e, s, w) {
    const B = HINGE.book, M = A("hingeBook"), q = hingePartnerOf(e, w.enemies), F = hingePools(e), p = w.player;
    if (!q) { endMove(e, s, gapOf(e)); return; }
    if (s.phase === "windup") { // out to either side of the strip's middle, halves swinging open
      const k = 1 - Math.exp(-w.dt * 7); place(e, e.x + (F.cx + F.ax * F.r - e.x) * k, e.y + (F.cy + F.ay * F.r - e.y) * k); place(q, q.x + (F.cx - F.ax * F.r - q.x) * k, q.y + (F.cy - F.ay * F.r - q.y) * k);
      const g = Math.min(1, 1 - s.t / M.windup); e.hingeWind = q.hingeWind = g; e.hingeOpen = q.hingeOpen = .15 + .85 * g; face(e, -F.ax, -F.ay); face(q, F.ax, F.ay);
      if (s.t <= 0) { e.hingeWind = q.hingeWind = 0; toPhase(s, "active", M.active); }
      return; }
    if (s.phase === "active") { // slam: both rush to the middle; what stands between them in the strip is struck
      const k = Math.min(1, 1 - Math.max(0, s.t) / M.active), half = F.r + (B.meet / 2 - F.r) * k * k; place(e, F.cx + F.ax * half, F.cy + F.ay * half); place(q, F.cx - F.ax * half, F.cy - F.ay * half);
      e.hingeOpen = q.hingeOpen = 1 - k; e.hingeJoin = q.hingeJoin = k * k; e.hingeSpin = Math.atan2(-F.ay, -F.ax); q.hingeSpin = e.hingeSpin + Math.PI;
      if (!s.hitOnce && p.hp > 0 && k >= .5) { const px = p.x - F.cx, py = p.y - F.cy, along = px * F.ax + py * F.ay, across = -px * F.ay + py * F.ax;
        if (Math.abs(across) <= B.band / 2 && Math.abs(along) <= half + HINGE.body.hit) { s.hitOnce = true; if (hurt(e, w, hingeDmg(e, "hingeBook"), "hingeBook", { jumpable: false })) { w.shake?.(.12, .2); } } }
      if (s.t <= 0) { clearMarks(e, "strip"); burst(e, 2, F.cx, F.cy, 1, .45); w.shake?.(.06, .1); place(e, F.cx, F.cy); place(q, F.cx, F.cy); e.hingeJoin = q.hingeJoin = 1; toPhase(s, "recover", M.recover); }
      return; }
    // joined: one head with a face on each side, turning, both open to one blow
    place(e, F.cx, F.cy); place(q, F.cx, F.cy); e.hingeOpen = q.hingeOpen = 0; e.hingeJoin = q.hingeJoin = Math.min(1, s.t / .25);
    e.hingeSpin += (s.data?.spin || 1) * B.turn * w.dt; q.hingeSpin = e.hingeSpin + Math.PI; face(e, Math.cos(e.hingeSpin), Math.sin(e.hingeSpin)); face(q, -Math.cos(e.hingeSpin), -Math.sin(e.hingeSpin));
    if (s.t <= 0) endMove(e, s, gapOf(e), q);
  },
  hingeHeads(e, s, w) {
    const H = HINGE.heads, M = A("hingeHeads"), q = hingePartnerOf(e, w.enemies), d = s.data, F = hingePools(e), p = w.player;
    if (!q || e.hingeTorn) { endMove(e, s, gapOf(e), q); return; }
    const G = hingePools(q);
    if (s.phase === "windup") { // both fly to where the head forms and close into it
      const k = 1 - Math.exp(-w.dt * 8), g = Math.min(1, 1 - s.t / M.windup); place(e, e.x + (d.hx - e.x) * k, e.y + (d.hy - e.y) * k); place(q, q.x + (d.hx - q.x) * k, q.y + (d.hy - q.y) * k);
      e.hingeWind = q.hingeWind = g; e.hingeJoin = q.hingeJoin = smooth((g - .35) / .55); e.hingeSpin = d.spin0; q.hingeSpin = d.spin0 + Math.PI; face(e, Math.cos(d.spin0), Math.sin(d.spin0)); face(q, -Math.cos(d.spin0), -Math.sin(d.spin0));
      if (s.t <= 0) { place(e, d.hx, d.hy); place(q, d.hx, d.hy); e.hingeWind = q.hingeWind = 0; e.hingeJoin = q.hingeJoin = 1; F.tick = 0; F.emitT = 0; G.emitT = 0; d.k = 0; toPhase(s, "active", M.active); }
      return; }
    if (s.phase === "active") {
      const k = Math.min(1, 1 - Math.max(0, s.t) / M.active), a = d.spin0 + d.spin * H.turn * TAU * k, ax = Math.cos(a), ay = Math.sin(a);
      place(e, d.hx, d.hy); place(q, d.hx, d.hy); e.hingeSpin = a; q.hingeSpin = a + Math.PI; e.hingeJoin = q.hingeJoin = 1; face(e, ax, ay); face(q, -ax, -ay); e.hingeOpen = q.hingeOpen = .5;
      coneMark(e, 1, d.hx, d.hy, ax, ay); coneMark(e, 2, d.hx, d.hy, -ax, -ay);
      // the screaming face: sound before it (drawn rings), the first pass over her staggers her
      const el = M.active - Math.max(0, s.t); while (el >= d.k * H.ring) { const r = oldest(F.rings); r.on = true; r.x = d.hx; r.y = d.hy; r.ax = ax; r.ay = ay; r.half = H.half; r.r = H.safe; r.reach = H.reach; r.dmg = 0; r.t = 0; d.k++; }
      if (!s.hitOnce && p.hp > 0 && inCone(p.x, p.y, d.hx, d.hy, ax, ay, H.reach, H.half, H.safe)) { s.hitOnce = true; if (hurt(e, w, hingeDmg(e, "hingeHeads"), "hingeHeads", { jumpable: false })) w.stun?.(HINGE.scream.stagger); }
      // the demonic face: the swarm behind, a bite every tick she stands in it
      G.emitT -= w.dt; while (G.emitT <= 0) { G.emitT += HINGE.swarm.emit; emitMote(G, 0, d.hx - ax * H.safe, d.hy - ay * H.safe, -ax, -ay, H.half * .6, H.reach, HINGE.swarm.life); }
      F.tick -= w.dt; if (F.tick <= 0) { F.tick += H.tick; if (p.hp > 0 && inCone(p.x, p.y, d.hx, d.hy, -ax, -ay, H.reach, H.half, H.safe)) hurt(q, w, Math.max(1, Math.ceil(hingeDmg(e, "hingeHeads") * H.tail / A("hingeHeads").damage)), "hingeHeads", { jumpable: false }); }
      if (s.t <= 0) { clearMarks(e, "cone"); toPhase(s, "recover", M.recover); }
      return; }
    e.hingeJoin = q.hingeJoin = Math.max(0, s.t / M.recover); if (s.t <= 0) endMove(e, s, gapOf(e), q);
  },
};

// ---------------------------------------------------------------- the beam and the pools
// The Bridge Beam's ends this frame (the masks' places), or false: torn, or one is gone, or a shared move holds them otherwise.
export function hingeBeamOn(e, q) { if (!e || !q || e.hingeTorn || q.hingeTorn || e.dead || q.dead) return false; const s = e.pack?.attack ? e.pack : q.pack; return !(s?.attack === "hingeScissor" && s.phase === "windup") && !(s?.attack === "hingeBook" && s.phase !== "windup") && s?.attack !== "hingeHeads" && (Number(e.hingeJoin) || 0) < .05 && hyp(e.x - q.x, e.y - q.y) <= HINGE.beam.maxLen; }
// a point's distance from the segment (ax, ay)-(bx, by)
export function segDist(px, py, ax, ay, bx, by) { const vx = bx - ax, vy = by - ay, L = vx * vx + vy * vy, k = L > 0 ? Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / L)) : 0; return hyp(px - ax - vx * k, py - ay - vy * k); }
function tickPools(e, w, F) {
  const dt = w.dt, p = w.player, B = HINGE.blob;
  F.wet = Math.max(0, F.wet - dt); F.chill = Math.max(0, F.chill - dt); F.shock = Math.max(0, F.shock - dt); F.frozen = Math.max(0, F.frozen - dt); F.quench = Math.max(0, F.quench - dt); F.px = p.x; F.py = p.y;
  for (const q of F.marks) if (q.on) { q.t += dt; if (q.warn > 0) q.warn = Math.max(0, q.warn - dt); if (q.t >= q.life) q.on = false; }
  for (const q of F.bursts) if (q.on) { q.t += dt; if (q.t >= q.life) q.on = false; }
  for (const q of F.drops) { if (!q.on) continue; q.t += dt;
    if (q.warn > 0) { q.warn = Math.max(0, q.warn - dt);
      if (q.warn <= 0 && !q.fell) { q.fell = true; const near = p.hp > 0 && hyp(p.x - q.x, p.y - q.y) <= q.r;
        if (q.kind === 0) { burst(e, 8, q.x, q.y, q.r, .35); if (near && hurt(e, w, q.dmg, "hingeRain", { jumpable: false, element: "water" })) soakHer(w, F, HINGE.rain.soak); }
        else { burst(e, 5, q.x, q.y, q.r, HINGE.thunder.strike); if (near) { const wet = isWet(w, F), n = wet ? Math.ceil(q.dmg * HINGE.thunder.wet) : q.dmg; if (hurt(e, w, n, "hingeThunder", { jumpable: false, element: "lightning", soaked: wet })) { if (wet) shockHer(w, F); w.shake?.(.05, .1); } } } } }
    if (q.t >= q.life) q.on = false; }
  for (const q of F.blobs) { if (!q.on) continue; const was = q.t; q.t += dt; if (was < 0 && q.t >= 0) { q.x0 = e.x; q.y0 = e.y - .1; }
    if (q.t >= q.flight) { q.on = false; burst(e, 4, q.x1, q.y1, q.r, .45);
      if (p.hp > 0 && hyp(p.x - q.x1, p.y - q.y1) <= q.r && hurt(e, w, q.dmg, "hingeBlob", { jumpable: false, element: "fire" })) burnHer(e, w, B.burn);
      if (q.puddle) { const u = oldest(F.puddles); u.on = true; u.x = q.x1; u.y = q.y1; u.r = B.puddle.r; u.t = 0; u.life = B.puddle.life; u.tick = B.puddle.tick; u.dmg = Math.max(1, Math.ceil(q.dmg * B.puddle.damage / A("hingeBlob").damage)); } } }
  for (const u of F.puddles) { if (!u.on) continue; u.t += dt; u.tick -= dt;
    if (u.tick <= 0) { u.tick += B.puddle.tick; if (p.hp > 0 && hyp(p.x - u.x, p.y - u.y) <= u.r && hurt(e, w, u.dmg, "hingeBlob", { jumpable: true, element: "fire", puddle: true })) burnHer(e, w, B.burn); }
    if (u.t >= u.life) u.on = false; }
  for (const r of F.rings) { if (!r.on) continue; const was = r.r; r.t += dt; r.r += HINGE.scream.speed * dt;
    if (r.dmg > 0 && !F.ringHit && p.hp > 0) { const d = hyp(p.x - r.x, p.y - r.y); if (d > was - .2 && d <= r.r + .2 && inCone(p.x, p.y, r.x, r.y, r.ax, r.ay, r.reach, r.half)) { F.ringHit = true; if (hurt(e, w, r.dmg, "hingeScream", { jumpable: false, sound: true })) w.stun?.(HINGE.scream.stagger); } }
    if (r.r >= r.reach) r.on = false; }
  for (const m of F.swarm) { if (!m.on) continue; m.t += dt; m.x += m.vx * dt; m.y += m.vy * dt; if (m.t >= m.life) m.on = false; }
}

// ---------------------------------------------------------------- the passing faces between moves
// The lead keeps both masks' moods while the hinge holds (torn, each its own): neutral for `idle` s, then a passing face held `hold` s,
// at half strength: both the same (mirror), opposite, or each its own, then neutral again.
function mood(e, q, F, dt) {
  F.moodT -= dt; if (F.moodT > 0) return;
  const P = HINGE_FACE, n = ++F.moodSeq, h1 = hingeHash(F.seed, n * 3 + 1), h2 = hingeHash(F.seed, n * 3 + 2), L = P.idleFaces;
  if (F.moodOn) { F.moodOn = false; F.moodT = P.idle[0] + (P.idle[1] - P.idle[0]) * h1; hingeSetFace(e, "neutral", 1); if (q && !q.pack?.attack) hingeSetFace(q, "neutral", 1); return; }
  F.moodOn = true; F.moodT = P.hold[0] + (P.hold[1] - P.hold[0]) * h2;
  const a = L[Math.floor(h1 * L.length) % L.length], b = L[Math.floor(h2 * L.length) % L.length], kind = Math.floor(hingeHash(F.seed, n * 3) * 3);
  hingeSetFace(e, a, P.idleAmt); if (q && !q.pack?.attack) hingeSetFace(q, kind === 0 ? a : kind === 1 ? (HINGE_OPPOSITE[a] || "neutral") : b, P.idleAmt);
}

// ---------------------------------------------------------------- its frame (monster-pack.ts updatePackMonster hands it every frame)
// Everything is its own: it returns true, so the pack's own brain never moves it.
export function hingeFrame(e, s, w) {
  const dt = Number(w.dt) || 0; if (!(dt > 0)) return true;
  const F = hingePools(e), p = w.player, now = Number(w.now) || 0, D = HINGE.drift; F.clock += dt; if (e.hingeOpen === undefined) Object.assign(e, hingePoseDefaults()); else if (e.hingeExpr === undefined) Object.assign(e, faceDefaults());
  tickPools(e, w, F);
  e.hitFlash = Math.max(0, (Number(e.hitFlash) || 0) - dt); e.recoil = 0; e.hitStun = 0; // glazed ceramic: never flinched
  e.hingeTing = Math.min(99, (Number(e.hingeTing) || 0) + dt); e.hingeBoth = Math.min(99, (Number(e.hingeBoth) || 0) + dt); e.hingeExprT = Math.min(99, (Number(e.hingeExprT) || 0) + dt);
  e.hingeArmed = Math.max(0, (Number(e.hingeArmed) || 0) - dt); if (e.hingeArmed <= 0 && e.hingeBank > 0) { e.hingeBank = 0; } e.hingeCrack = e.hingeArmed > 0 ? Math.min(1, (Number(e.hingeBank) || 0) / Math.max(1, (Number(e.maxHp) || 1) * HINGE.pair.bank)) * Math.min(1, e.hingeArmed * 3) : 0;
  s.cd = s.cd || {}; for (const id in s.cd) if (s.cd[id] > 0) s.cd[id] = Math.max(0, s.cd[id] - dt);
  s.gap = Math.max(0, (Number(s.gap) || 0) - dt);
  const q = hingePartnerOf(e, w.enemies);
  hingeReconcile(e, q, now, w);
  if (!e.hingeTorn && e.maxHp > 0 && (Number(e.hingeHp) || 0) <= Math.ceil(e.maxHp * HINGE.torn.at)) hingeTear(e, q, w);
  if (e.hingeTorn && !q && !e.hingeAlone) { e.hingeAlone = true; w.say?.(HINGE.text.alone); burst(e, 3, e.x, e.y, 1, .6); }
  // the glow of a move's face: up through its windup and strike, gone in its recovery
  const qs = q?.pack, held = !!(q && qs?.attack && SHARED.includes(qs.attack)), ph = held ? qs.phase : s.phase, glowTo = e.hingeGlowOn && (held || s.attack) && ph !== "recover" ? 1 : 0;
  e.hingeGlow = (Number(e.hingeGlow) || 0) + (glowTo - (Number(e.hingeGlow) || 0)) * Math.min(1, dt * HINGE_FACE.glowRate);
  // hover (a gentle bob, the alt the art reads)
  e.hingeAlt = HINGE.body.alt + Math.sin(F.clock * 1.7 + (e.hingeSide ? 1.6 : 0)) * HINGE.body.bob;
  const dx = p.x - e.x, dy = p.y - e.y, d = hyp(dx, dy);
  if (!e.aggro && p.hp > 0 && (d <= HINGE.sight || q?.aggro)) { e.aggro = true; if (q) q.aggro = true; }
  // held by its partner's shared move: the lead moves both
  const lead = !q || e.hingeSide === 0;
  if (held) return true;
  if (s.attack) { s.t -= dt; RUN[s.attack]?.(e, s, w); if (!s.attack && q && !q.pack?.attack) { q.hingeGlowOn = false; hingeSetFace(q, "neutral", 1); } return true; } // a solo move ended: its answering partner goes back to neutral
  e.hingeOpen += (.15 - e.hingeOpen) * Math.min(1, dt * 4); e.hingeJoin = Math.max(0, (Number(e.hingeJoin) || 0) - dt * 3);
  if (!e.aggro) return true;
  if ((lead || e.hingeTorn) && !(q && !e.hingeTorn && qs?.attack)) mood(e, e.hingeTorn ? null : q, F, dt);
  // between moves: side by side about a centre that comes to her when she is far and holds when she closes (it never backs away),
  // the pair turning slowly about it like a wheel, the beam sweeping as it turns (alone or torn: on its own, the same)
  if (q && !e.hingeTorn) {
    const L = lead ? F : hingePools(q);
    if (lead) { if (!Number.isFinite(F.bearing)) { F.bearing = 1; F.hx = (e.x + q.x) / 2; F.hy = (e.y + q.y) / 2; F.axis = Math.atan2(e.y - q.y, e.x - q.x); }
      const cx = p.x - F.hx, cy = p.y - F.hy, dc = hyp(cx, cy), Dm = (D.near + D.far) / 2; if (dc > D.far) { const st = Math.min(dc - Dm, D.speed * speedOf(e) * dt); F.hx += cx / dc * st; F.hy += cy / dc * st; }
      F.axis += D.turn * dt * (hashSeed(`${e.id}:hinge-turn`) & 1 ? 1 : -1); }
    if (Number.isFinite(L.hx)) { const gap = D.gap[0] + (D.gap[1] - D.gap[0]) * (.5 + .5 * Math.sin(L.clock * TAU / D.breathe)), side = e.hingeSide === 0 ? 1 : -1, ux = Math.cos(L.axis) * side * gap / 2, uy = Math.sin(L.axis) * side * gap / 2;
      flyTo(e, w, L.hx + ux, L.hy + uy, D.speed * speedOf(e)); }
    face(e, dx, dy);
  } else {
    const side = e.hingeSide === 0 ? 1 : -1, v = D.speed * speedOf(e), k = d > D.far ? 1 : d < D.close ? -1 : 0, ox = -dy / (d || 1) * side * .45, oy = dx / (d || 1) * side * .45;
    flyTo(e, w, e.x + dx / (d || 1) * k * 2 + ox, e.y + dy / (d || 1) * k * 2 + oy, d > D.far ? v : d < D.close ? v * D.backOff : v * .35); face(e, dx, dy);
  }
  // Bridge Beam (the lead keeps its clock): a tick when she stands in it
  if (lead && q && hingeBeamOn(e, q)) { F.beamT = Math.max(0, F.beamT - dt);
    if (F.beamT <= 0 && p.hp > 0 && segDist(p.x, p.y, e.x, e.y, q.x, q.y) <= HINGE.beam.width + .25) { F.beamT = HINGE.beam.tick; hurt(e, w, hingeDmg(e, "hingeBeam"), "hingeBeam", { jumpable: false, beam: true }); } }
  if (s.gap > 0 || p.hp <= 0) return true;
  // one move at a time for the pair: the lead picks for both while the hinge holds; torn, each its own
  if (q && (qs?.attack || (Number(qs?.gap) || 0) > 0)) return true;
  if (q && !e.hingeTorn) { if (lead) { if (!s.opened) { s.opened = true; for (const id in HINGE.opening) s.cd[id] = Math.max(Number(s.cd[id]) || 0, HINGE.opening[id]); } pairPick(e, s, q, w); } return true; }
  const list = e.hingeAlone || !q ? HINGE_SOLO : lead ? [...HINGE_TORN[e.hingeSide], "hingeBook"] : HINGE_TORN[e.hingeSide];
  pick(e, s, w, list, d, q);
  return true;
}
function ready(e, s, id, d) { const M = A(id); return !(s.cd?.[id] > 0) && d >= M.range[0] && d <= M.range[1] && !(id === "hingeRain" && hingeLive(e, "drops", 0)) && !(id === "hingeThunder" && hingeLive(e, "drops", 1)) && !(id === "hingeBlob" && hingeLive(e, "blobs")); }
// While the hinge holds, the lead picks the pair's next move (never the last one when another is ready), and for a solo move which mask
// makes it (hashed between those in reach); a move's cooldown is the pair's (the lead's) and its mover's.
function pairPick(e, s, q, w) {
  const p = w.player, qs = q.pack || (q.pack = { cd: {} }); qs.cd ||= {};
  const opts = []; for (const id of HINGE_MOVES) { if (s.cd[id] > 0) continue;
    if (SHARED.includes(id)) { if (ready(e, s, id, hyp(p.x - e.x, p.y - e.y))) opts.push(id); continue; }
    if (ready(e, s, id, hyp(p.x - e.x, p.y - e.y)) || ready(q, qs, id, hyp(p.x - q.x, p.y - q.y))) opts.push(id); }
  if (!opts.length) return false; let n = 0; for (const id of opts) if (id !== s.last) n++;
  const skip = n > 0, total = skip ? n : opts.length; let k = hashSeed(`${e.id}:hinge-pick:${s.seq || 0}:${qs.seq || 0}`) % total;
  for (const id of opts) { if (skip && id === s.last) continue; if (k-- !== 0) continue;
    let m = e, ms = s; if (!SHARED.includes(id)) { const okE = ready(e, s, id, hyp(p.x - e.x, p.y - e.y)), okQ = ready(q, qs, id, hyp(p.x - q.x, p.y - q.y)); if (okE && okQ ? hashSeed(`${e.id}:hinge-who:${s.seq || 0}`) & 1 : okQ) { m = q; ms = qs; } }
    begin(m, ms, w, id, null, m === e ? q : e); s.last = id; s.cd[id] = A(id).cooldown; if (m !== e) s.gap = gapOf(e) + A(id).windup + A(id).active; return true; }
  return false;
}
function pick(e, s, w, list, d, q = null) {
  let n = 0, other = 0; for (const id of list) { if (!ready(e, s, id, d)) continue; n++; if (id !== s.last) other++; }
  if (!n) return false; const skipLast = other > 0, total = skipLast ? other : n; let k = hashSeed(`${e.id}:hinge-pick:${s.seq || 0}`) % total;
  for (const id of list) { if (!ready(e, s, id, d) || (skipLast && id === s.last)) continue; if (k-- === 0) { begin(e, s, w, id, null, q); return true; } }
  return false;
}


// ---------------------------------------------------------------- where it is laid (pure, pinned per place)
const RING = (x, y) => Math.floor(Math.hypot(Number(x) || 0, Number(y) || 0));
// Whether a place first generated now holds the pair: `kind` "hall" | "annex" | "guard", `ring` its section's, `floor` (a Deep Annex floor).
export function hingeRoll(seed, id, kind, ring, floor = 0) {
  const P = HINGE_PLACES, T = P[kind]; if (!T || (Number(ring) || 0) < HINGE.ring) return false;
  if (kind === "guard" && !T.floors.includes(Number(floor))) return false;
  return hashSeed(`${seed}:${P.stream}:${kind}:${id}`) % 1000 < T.perThousand;
}
export const hingePairId = (seed, id) => `${seed}:${HINGE_PLACES.stream}:${id}`;
// The pair's spawns on `map` (as loaded, with every other creature and object in place), or []. `kind` the pinned place; `slain(id)`:
// a mask felled before (save.hingePairs), never laid again (its partner alone, as the survivor). For "guard" the smiling mask takes the
// floor's guardian's place and id (so the floor's clear still names it); the guardian spawn is returned changed in place.
export function hingeSpawns(map, seed, id, kind, slain = null) {
  const P = HINGE_PLACES; if (!map?.tiles?.length || !P[kind]) return [];
  const w = map.width, h = map.height || Math.floor(map.tiles.length / w), T = map.tiles, entry = map.entry || { x: 1, y: 1 }, pid = hingePairId(seed, id);
  const reach = new Uint8Array(w * h), st = [], e0 = Math.floor(entry.y) * w + Math.floor(entry.x); const walkable = (t) => !!t && !t.blocked && !t.hole && !t.hallVoid && !P.lethal.test(String(t.kind || ""));
  if (e0 >= 0 && e0 < w * h && walkable(T[e0])) { reach[e0] = 1; st.push(e0); }
  while (st.length) { const i = st.pop(), x = i % w, y = (i - x) / w; for (let k = 0; k < 4; k++) { const nx = x + (k === 0 ? 1 : k === 1 ? -1 : 0), ny = y + (k === 2 ? 1 : k === 3 ? -1 : 0), j = ny * w + nx; if (nx < 0 || ny < 0 || nx >= w || ny >= h || reach[j] || !walkable(T[j])) continue; reach[j] = 1; st.push(j); } }
  const floor = (x, y) => { if (x < 1 || y < 1 || x >= w - 1 || y >= h - 1) return null; const t = T[y * w + x]; return t && reach[y * w + x] && !t.doorway && !t.hazard && !t.environment && !t.water && !t.pit && !t.chasm && !t.slope && !t.plate && !t.pentFinaleClear && !t.balcony && !t.stair && !t.trap && !["bridge", "sealedGate", "dungeonWater", "canyon"].includes(t.kind) ? t : null; };
  const roomy = (x, y) => { let n = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (floor(x + dx, y + dy)) n++; return n >= P.space && !!floor(x, y); };
  const things = (map.objects || []).filter((o) => Number.isFinite(o?.x) && Number.isFinite(o?.y)), guardian = kind === "guard" ? (map.enemySpawns || []).find((q) => q.dungeonRole === "gateWarden" && !q.hingePair) : null, others = (map.enemySpawns || []).filter((q) => q !== guardian && Number.isFinite(q?.x) && Number.isFinite(q?.y));
  let loose = 0; const clear = (x, y) => Math.hypot(x - entry.x, y - entry.y) >= P.fromEntry && things.every((o) => Math.hypot(x - o.x, y - o.y) >= P.clearOf * (loose ? .65 : 1)) && others.every((q) => Math.hypot(x - q.x, y - q.y) >= P.apart * (loose ? .7 : 1)); // a second pass a little looser (a crowded guardian's room)
  const lone = (k) => slain?.(`${pid}:${k}`) || (k === "smile" && guardian && slain?.(guardian.id));
  const make = (side, x, y, extra = {}) => ({ id: side === 0 ? `${pid}:smile` : `${pid}:weep`, kind: HINGE_KIND, x, y, hingePair: true, hingeSide: side, hingeOf: pid, hingePlace: kind, boss: false, traits: [], ...extra });
  const key = `${seed}:${P.stream}:spot:${id}`, order = [];
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) if (floor(x, y)) order.push([hashSeed(`${key}:${x}:${y}`), x, y]);
  order.sort((a, b) => a[0] - b[0] || a[2] - b[2] || a[1] - b[1]);
  const pair = (smile, weep) => { const a = smile, b = weep; a.hingePartner = b.id; b.hingePartner = a.id; const out = []; if (!lone("smile")) out.push(a); if (!lone("weep")) out.push(b); if (out.length === 1) out[0].hingeLone = true; return out; };
  if (kind === "guard") {
    if (!guardian) return [];
    const gx = Math.round(guardian.x), gy = Math.round(guardian.y), [r0, r1] = P.partner;
    for (loose = 0; loose < 2; loose++) for (const [, x, y] of order) { const d = Math.hypot(x - gx, y - gy); if (d < r0 || d > r1 || !roomy(x, y) || !clear(x, y) || (Number(floor(x, y).elev) || 0) !== (Number(T[gy * w + gx]?.elev) || 0)) continue;
      const smile = make(0, guardian.x, guardian.y, { id: guardian.id, boss: true, dungeonRole: guardian.dungeonRole }), weep = make(1, x, y, { boss: true, dungeonRole: guardian.dungeonRole });
      return pair(smile, weep); }
    return [];
  }
  const th = kind === "annex" ? map.treasureAnnex?.threshold : null; if (kind === "annex" && !th) return [];
  const turn = frac(`${key}:turn`) * TAU, ux = Math.cos(turn) * P.gap / 2, uy = Math.sin(turn) * P.gap / 2;
  for (const [, cx, cy] of order) {
    if (th) { const d = Math.hypot(cx - th.x, cy - th.y); if (d < P.annex.near[0] || d > P.annex.near[1]) continue; }
    const ax = Math.round(cx + ux), ay = Math.round(cy + uy), bx = Math.round(cx - ux), by = Math.round(cy - uy), A0 = floor(ax, ay), B0 = floor(bx, by);
    if (!A0 || !B0 || (Number(A0.elev) || 0) !== (Number(B0.elev) || 0) || !roomy(ax, ay) || !roomy(bx, by) || !clear(ax, ay) || !clear(bx, by) || (ax === bx && ay === by)) continue;
    return pair(make(0, ax, ay), make(1, bx, by));
  }
  return [];
}
// Lays the pinned pair into `map.enemySpawns` (game.ts loadArea, last before the creatures are made).
// `history`: the place's dungeon history ({ hinge, hingePlace }); `save` for the fallen. Returns the spawns laid.
export function hingeLayInto(map, save, id, history) {
  if (!(history?.hinge >= 1) || !HINGE_PLACES[history.hingePlace] || !map) return [];
  const list = (map.enemySpawns ||= []); if (list.some((q) => q.hingePair)) return [];
  const laid = hingeSpawns(map, save.seed, id, history.hingePlace, (k) => hingeSlainBefore(save, k));
  if (history.hingePlace === "guard" && laid.length) { const g = list.findIndex((q) => q.dungeonRole === "gateWarden" && !q.hingePair); const smile = laid.find((q) => q.hingeSide === 0);
    if (g >= 0) { if (smile) list[g] = { ...list[g], ...smile, kind: HINGE_KIND }; else list.splice(g, 1); } for (const q of laid) if (q !== smile) list.push(q); return laid; }
  for (const q of laid) if (!list.some((o) => o.id === q.id)) list.push(q);
  return laid;
}

// ---------------------------------------------------------------- on the overworld (Tim, 2026-12-27: not only in special places)
// New ground in any biome from ring HINGE.ring (an Atlas pin, `hingeVersion`, set only on a section first seen from this version on), at
// `perThousand` of those sections. Laid last of all the section's creatures (game.ts loadArea), so no other spawn changes, and never on a
// section that already holds a lesser beast, the Foundry Bailiffs, a lemur troupe, the Hoopwarden or the Hitchcrown. Never in a town, far
// domain, great building, keep, Pentagon, underwater, the sky or a seed realm (on a great tree's section, on the ground, never its decks). Its spot: open, safe, level ground joined to at
// least `room` such tiles, `fromEdge` in from the section's edge, the masks HINGE_PLACES.gap apart, each with `space` of its 9 tiles open,
// `clearOf` from every object and creature.
export const HINGE_SPAWN = f({ version: 1, key: "hinge-pair", perThousand: 50, fromEdge: 4, room: 40, space: 8, clearOf: 2.5,
  avoid: /water|lava|abyss|void|chasm|canyon|river|pit|toxic|acid|mire|bog|slip|sea|ocean|ice|rail/i });
const FIELD_NEAR = Object.freeze([[1, 0], [-1, 0], [0, 1], [0, -1]]);
const NOT_BESIDE = Object.freeze(["landCrab", "mireCroc", "ironCroc", "hoopwarden", "hitchcrown", "lemur", "unfolder", "belfry", "gnomon", "lodestarKeel", "errata", "stormwheel", "sidelong", "kaiju"]);
export function hingeFieldSpawns(map, seed, rx, ry, V = 0, slain = null) {
  const T = HINGE_SPAWN; if (V !== T.version || !map || RING(rx, ry) < HINGE.ring) return [];
  if (map.settlement || map.hamlet || map.farDomain || map.greatBuilding || map.building || map.keep || map.pentagon || map.underwater || map.skyland || map.seedRealm) return [];
  if ((map.enemySpawns || []).some((q) => NOT_BESIDE.includes(q.kind) || q.landCrab || q.croc || q.bruiser || q.lemurTroupe || q.hoopwarden || q.hitchcrown || q.hingePair || q.worldBeast)) return [];
  const key = `${seed}:${T.key}:v${T.version}:${rx}:${ry}`; if (hashSeed(key) % 1000 >= T.perThousand) return [];
  const W = 32, tiles = map.tiles || [], busy = [...(map.objects || []), ...(map.enemySpawns || [])].filter((o) => Number.isFinite(o?.x) && Number.isFinite(o?.y));
  const ok = (x, y) => { if (x < 0 || y < 0 || x >= W || y >= W) return false; const t = tiles[y * W + x]; return !!t && !t.blocked && !t.structure && !t.buildingId && !t.canopy && !t.environment && !t.hazard && !t.stair && !t.door && !t.water && !t.pit && !t.slope && !T.avoid.test(String(t.kind || "")); };
  const elev = (x, y) => Number(tiles[y * W + x]?.elev) || 0;
  const region = new Int16Array(W * W).fill(-1), sizes = [], stack = [];
  for (let i = 0; i < W * W; i++) { if (region[i] >= 0 || !ok(i % W, (i / W) | 0)) continue; const id = sizes.length; let n = 0; region[i] = id; stack.push(i);
    while (stack.length) { const j = stack.pop(), x = j % W, y = (j / W) | 0; n++;
      for (const [ex, ey] of FIELD_NEAR) { const nx = x + ex, ny = y + ey, k = ny * W + nx; if (nx < 0 || ny < 0 || nx >= W || ny >= W || region[k] >= 0 || !ok(nx, ny) || elev(nx, ny) !== elev(x, y)) continue; region[k] = id; stack.push(k); } }
    sizes.push(n); }
  const fits = (x, y, r) => { if (x < T.fromEdge || y < T.fromEdge || x > W - 1 - T.fromEdge || y > W - 1 - T.fromEdge || !ok(x, y) || region[y * W + x] !== r) return false;
    let n = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (ok(x + dx, y + dy) && region[(y + dy) * W + x + dx] === r) n++; return n >= T.space && busy.every((o) => Math.hypot(o.x - x, o.y - y) >= T.clearOf); };
  const turn = frac(`${key}:turn`) * TAU, ux = Math.cos(turn) * HINGE_PLACES.gap / 2, uy = Math.sin(turn) * HINGE_PLACES.gap / 2, order = [];
  for (let y = T.fromEdge; y < W - T.fromEdge; y++) for (let x = T.fromEdge; x < W - T.fromEdge; x++) if (ok(x, y) && sizes[region[y * W + x]] >= T.room) order.push([hashSeed(`${key}:${x}:${y}`), x, y]);
  order.sort((a, b) => a[0] - b[0] || a[2] - b[2] || a[1] - b[1]);
  for (const [, cx, cy] of order) { const r = region[cy * W + cx], ax = Math.round(cx + ux), ay = Math.round(cy + uy), bx = Math.round(cx - ux), by = Math.round(cy - uy);
    if ((ax === bx && ay === by) || !fits(ax, ay, r) || !fits(bx, by, r)) continue;
    const pid = key, make = (side, x, y) => ({ id: `${pid}:${side ? "weep" : "smile"}`, kind: HINGE_KIND, x, y, hingePair: true, hingeSide: side, hingeOf: pid, hingePlace: "field", hingePartner: `${pid}:${side ? "smile" : "weep"}`, boss: false, traits: [] });
    const out = [make(0, ax, ay), make(1, bx, by)].filter((q) => !slain?.(q.id)); if (out.length === 1) out[0].hingeLone = true; return out; }
  return [];
}
// Lays a section's pinned pair into `map.enemySpawns` (game.ts loadArea, last before the creatures are made); `V` the Atlas pin.
export function hingeFieldInto(map, save, rx, ry, V) {
  if (!V || !map) return []; const list = (map.enemySpawns ||= []); if (list.some((q) => q.hingePair)) return [];
  const laid = hingeFieldSpawns(map, save.seed, rx, ry, V, (k) => hingeSlainBefore(save, k)); for (const q of laid) list.push(q); return laid;
}

// ---------------------------------------------------------------- the save record
// save.hingePairs (additive at schema 14, normalised in freshSave and migrateSave; unknown fields kept): { v: 1, slain: [mask ids] } — the
// fallen masks (each pays once), so none is laid again however its place is reloaded; a mask whose partner fell comes back alone.
export const HINGE_SAVE = f({ keep: 400 });
export function ensureHingeState(save) {
  if (!save || typeof save !== "object") return null;
  const raw = save.hingePairs && typeof save.hingePairs === "object" && !Array.isArray(save.hingePairs) ? save.hingePairs : {};
  const slain = Array.isArray(raw.slain) ? [...new Set(raw.slain.filter((q) => typeof q === "string" && q && q.length <= 260))].slice(-HINGE_SAVE.keep) : [];
  save.hingePairs = { ...raw, v: 1, slain };
  return save.hingePairs;
}
export function noteHingeSlain(save, id) { const S = ensureHingeState(save); if (!S || typeof id !== "string" || !id || S.slain.includes(id)) return false; S.slain.push(id); if (S.slain.length > HINGE_SAVE.keep) S.slain.splice(0, S.slain.length - HINGE_SAVE.keep); return true; }
export const hingeSlainBefore = (save, id) => Array.isArray(save?.hingePairs?.slain) && save.hingePairs.slain.includes(id);

// ---------------------------------------------------------------- Pairing (its Echo: beast-passives.ts PAIRING)
// A hit on a foe other than the last one struck, within `window` s of that hit, deals `bonus` more. Runtime only (game.pairingLast).
export function pairingExtra(game, e, actual, now, P) {
  if (!P || !e || !(actual > 0)) return 0; const L = game.pairingLast || (game.pairingLast = { id: null, at: -Infinity });
  const extra = L.id && L.id !== e.id && now - L.at <= P.window * 1000 ? Math.round(actual * P.bonus) : 0; L.id = e.id; L.at = now; return extra;
}

// ---------------------------------------------------------------- the game's hooks (game.ts calls only these, each one line)
// A blow that took a mask to nothing (game.ts defeatEnemy, first): while the hinge holds, the life is shared and the blow goes through
// the paired rule; the mask stands on (returns true: not felled).
export function hingeSpare(game, e) {
  if (!isHinge(e) || e.hingeTorn || !Number.isFinite(e.hingeHp) || !(e.hingeHp > 0)) return false;
  const q = hingePartnerOf(e, game.enemies); if (!q) return false; // no living partner: nothing to share the life with, so it may fall
  e.dead = false;
  hingeReconcile(e, q, Number(game.lastUpdateNow) || 0, { say: (t) => { game.message = t; } });
  if (!(e.hp > 0)) e.hp = e.hingeHp = Math.max(1, Number(e.hingeHp) || 1);
  return true;
}
// A mask falls (game.ts defeatEnemy, the paying one): its pools go and it is noted (save.hingePairs), so its place never lays it again.
export function hingeSlain(game, e) {
  if (!isHinge(e)) return false;
  const F = e.hingeFx; if (F) for (const k of Object.keys(HINGE_CAPS)) for (const q of F[k] || []) q.on = false;
  if (e.pack?.attack) { e.pack.attack = null; e.pack.phase = null; }
  return typeof e.id === "string" ? noteHingeSlain(game.save, e.id) : false;
}
// What the health bar and the damage numbers read: the shared life while the hinge holds (a lone hit is taken back next frame).
export const hingeShownHp = (e) => isHinge(e) && !e.hingeTorn && Number.isFinite(e.hingeHp) ? e.hingeHp : e.hp;
