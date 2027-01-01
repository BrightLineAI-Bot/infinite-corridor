// The Shatterstar: the Rendhorn's call (Tim, 2027-01-01: "if you beat the fight in this specific order, Rendhorn, Questing Beast,
// Rendhorn ... you can call the Rendhorn. He won't come immediately ... he'll come and walk with you and fight with you for like a minute,
// and then he'll fly off"; "we're kill brothers now ... you call me, I'm here. I'll come when I can"; "you don't know when he's going to
// come, he's just coming"; "he won't come into a Rite, but he can fight with you in a boss fight in the world ... he lives for that";
// "he won't fight himself"; "if he's following you ... and you go into a town ... he'll come with you. He doesn't care").
//
// 1. EARNED. Once, when a single fight began as the Rendhorn, shifted to the Questing Beast, shifted back to the Rendhorn, and that Rendhorn
//    fell (rendhorn.ts beastShiftForms reads the hunt's `forms`, written at each shift: REND_CALL.sequence exactly; a fight of
//    Questing Beast -> Rendhorn -> Questing Beast, or of one shift, or none, never earns it). A key item (save.consumables[REND_CALL.item],
//    never spent), with a banner and a Journal line.
// 2. BLOWN (Pack -> Supplies, or a preset slot set to Item: game.ts useConsumable): "The horn note cleaves the heavens." An answer is set
//    for a seeded delay of REND_CALL.answer.min to .max s of play (rendCallDelay: the journey's seed and the count of calls; no
//    Math.random): never at once, never at a time she can count to. It refuses, spending nothing, where he will not answer
//    (callPlaceOk): anywhere but the open world (a dungeon, in or out of a building, is indoors and scripted), a town, a Rite, a scripted
//    boss fight (scriptedFight: the Calcine's and the White Mitre's generals, the Crown's arena, the Foundry, the Watcher, a Deep's lair,
//    the Far Array), and while the Questing Beast or a hostile Rendhorn fights her ("he won't fight himself"); also while he is coming or
//    with her, and while the horn is cold (REND_CALL.cooldown s from the end of his last visit). Far regions and far domains are open
//    world; any other fight there, a world boss's or a world beast's included, is his to join.
// 3. THE ANSWER. When the delay is up and she stands where he can answer, he flies in from far off and lands beside her with a shockwave
//    ("Violence"): it throws dust and hurts her foes near him, never her. An answer due while she is somewhere he cannot answer waits,
//    the time kept in the save, until she is.
// 4. THE VISIT. REND_CALL.visit s of play: he walks with her and fights her foes with his own moves (rendhorn-moves.ts rendhornFrame,
//    its world here: its "player" the foe he has chosen, its blows landing on foes through game.rendCallBlow, REND_CALL.power of her
//    reference strike; a boss, an elite or a world beast takes REND_CALL.power.boss of it, so he helps and never wins it for her). He is no
//    creature of the section: never in game.enemies, so she cannot strike or target him, nothing of hers is his to harm (his blows, his
//    lava and his orbs strike only the foe he fights and the foes round it, which game.miteFoeOk keeps to hostile creatures), no foe hunts
//    him, and no world beast's roll or claim sees him. Into a town with her he comes along and only walks (no moves, no pools, no blow:
//    nobody there is his to strike). Into a dungeon, the Pentagon or a Rite he will not follow (groundOk):
//    his visit ends there (the open-air dungeons excepted: the Skylands and the grove dungeons, openAirDungeon): he does not wait, he is gone (the horn's cold time from then; nothing pending). Once a scripted fight or his own
//    kind's begins he lifts and flies off, as at its end.
// 4a. RIDE OR DIE (Tim, 2027-01-01). TRAVEL: any travel that moves her (a Wayglass, a checkpoint, the Transit Lattice, a relay, a
//    Crossing Sigil, a far gate, a section's edge: every one loads its area through game.ts loadArea, which calls rendCallMoved) takes
//    him with her: on the next frame he stands beside her where she arrived, his visit's time intact, if that is somewhere he may be
//    (groundOk); a dungeon or a Rite ends the visit there, a scripted fight or his own kind's sends him off, as a walk in would.
//    THE CROWN SLING (crown-sling.ts looseCrownSling: rendCallMoved(g, "fly")): he is slung with her; the flight scene shows his
//    silhouette beside her (crown-sling-scene.ts crownSlingSequence(true)), and on the far crown he comes down beside her with his own
//    landing (the arrive phase again, its shockwave harmless to her; his visit's time intact; a reload mid-sling lands him again).
//    HER DEATH: he stays. While she is down (her health at none, or game.fallen) his visit is frozen: no time counted, no move, no foe,
//    nothing of his drawn in motion; nothing of the death flow waits on him. Woken (resolveDeath calls rendCallMoved) he is beside her
//    at the respawn point with the rest of his visit, if that is somewhere he may be; else his visit ends there, as a teleport's would.
// 5. BOUNDED. One visit at a time; one actor made once per game (game.rendAlly), its pools the Rendhorn's own, made once (REND.caps);
//    one proxy for his foe and one world record, both made once; nothing allocated per frame.
// 6. EXACT RESUME (save.rendCall, additive at schema 14; ensureRendCall in freshSave/migrateSave). A pending answer is its play-time
//    (answerAt) and survives a reload as it is. A visit under way resumes: its time left, where he stood (on the same section; else beside
//    her); a reload during his landing lands him again; a reload as he leaves ends the visit there (its cold time from then). His move in
//    hand, his marks, lava and orbs are not kept (as the hunted Rendhorn's: resetRendhornRuntime).
// 7. REDUCED MOTION or safe mode: he fades in where he lands and fades out where he stands, no flight, no shake; his drawing holds still
//    (rendhorn-render.ts `quiet`).
import { REND_KIND, REND_ID, REND_NAME, REND, isRendhorn, beastShiftForms } from "./rendhorn.js?v=r1571-0d14eaace995";
import { rendhornFrame, rendhornPools, rendhornPoseDefaults, resetRendhornRuntime, rendhornRunOf, clearRendhornPools } from "./rendhorn-moves.js?v=r1571-0d14eaace995";
import { hashSeed } from "./random.js?v=r1571-0d14eaace995";

// ---------------------------------------------------------------- the numbers (every one here, for tuning after a phone try)
export const REND_CALL = Object.freeze({
  version: 1,
  item: "shatterstar", name: "Shatterstar", // the key item (Tim, 2027-01-01: "the horn will be called Shatterstar"); its id stable forever (saves hold it)
  sequence: Object.freeze([REND_KIND, "questingBeast", REND_KIND]), // the one fight that earns it, form by form
  answer: Object.freeze({ min: 45, max: 120, resolution: 1000 }), // s of play from the horn to his coming, hashed in the range (Tim: "45 seconds to 2 minutes")
  visit: 60, // s of play he fights beside her
  cooldown: 480, // s of play from the end of his visit before the horn will sound again
  // his coming: `time` s through the air from `from` tiles off and `height` up; reduced motion: a `fade` s fade where he lands
  arrive: Object.freeze({ time: 1.8, from: 11, height: 6.5, fade: .6 }),
  // the shockwave he lands with: `r` tiles; her foes inside take `share` of his blow; dust for `time` s; a shake of `shake` for `shakeFor` s
  shock: Object.freeze({ r: 3.2, share: .8, time: .55, shake: .16, shakeFor: .35 }),
  // his going: `time` s up and away, `to` tiles off, `height` up, fading over the last `fade` of it
  leave: Object.freeze({ time: 2.4, to: 12, height: 8, fade: .4 }),
  // walking with her: he keeps to `heel` tiles from her (at `speed`), takes a foe within `seek` tiles of her (chosen again every `pick` s),
  // and past `leash` tiles from her he flies to her side at `fly` tiles a second
  walk: Object.freeze({ heel: 2.1, near: .6, speed: 2.6, seek: 8.5, pick: .3, leash: 11, fly: 10 }),
  // flying with her (Tim, 2027-01-01: "if you're climbing a great tree, he'll just fly ... gliding ... over water ... any obstacles ...
  // he'll just fly over them"): he takes wing whenever she is aloft, climbing, swimming or aboard (game.ts rendCallKit aloft), stands
  // more than `ledge` levels above the ground under him, or the ground under him is not open; or when his walk to her side has made
  // under `stall` of its step for `stuck` s (a wall, rocks, a gap). Aloft he flies straight to her side at `speed` tiles a second
  // over anything, drawn at her height (renderer.ts: `ease` a second to rise or settle) and hovering `hover` up in his flying pose;
  // once flown he keeps the air at least `hold` s, then lands again (a short settle, no shockwave) where the ground under him is open
  // and she is back on it. In the air he fights from the air ("he'll just be attacking in the air"), his blows as heavy as ever, with
  // `airMoves`: the sword and the fists, the pounce as a dive; never the ground wave or the moves that lay lava (no land for it).
  fly: Object.freeze({ ledge: 1.5, stall: .25, stuck: .45, speed: 7.5, hover: 1.1, hold: .8, ease: 2.5 }),
  airMoves: Object.freeze(["rhRake", "rhFlurry", "rhPounce", "rhCleave"]),
  // his blow: `strikes` of her reference strike (stages.ts beastThreatReference `strike`: one blow of an average full build at her points),
  // times each move's own share (rendhorn.ts REND_ATTACKS `damage`). On ordinary foes, times the region's health (so it keeps pace with what
  // she fights: game.ts rendCallPower); on a boss, an elite or a world beast, `boss` of it times the beasts' health tier at her farthest ring
  // (game.ts rendCallBossPower: so he helps a boss fight by about a tenth, and never wins it for her); the foes round his foe (within
  // `splashR` tiles) take `splash` of each blow
  power: Object.freeze({ strikes: .35, boss: .8, splash: .5, splashR: 1.6 }),
  // the moves he uses for her: his fists and his sword. Never the Rend (its hold is for her, not her foes), nor the two that fling
  // blood-fire orbs every way (the Blood Spiral, the Burning Charge): a spray of them round her reads as fire she must dodge.
  moves: Object.freeze(["rhRake", "rhFlurry", "rhPounce", "rhWave", "rhCleave", "rhFlight", "rhOverhead"]),
  // a scripted boss fight's marks (a foe awake with any of these): he will not answer into one, and leaves if one begins
  scripted: Object.freeze(["calcine", "mitreGeneral", "crownArena", "crownQueen", "foundryId", "watcherBoss", "watcherReflection", "pentFinaleBeast", "farArrayBoss", "deepLair", "riteFoe"]),
  note: 1.4, // s the horn's note rings round her (rendhorn-render.ts drawCallNote)
  sounds: Object.freeze({ horn: "hornCall", land: "slamBig", roar: "roarBig", leave: "whooshHeavy" }), // battle-sfx.ts, through game.stormCues
  cues: 4, // cues waiting for main.ts at most (the newest kept)
  get text() { return CALL_TEXT; },
});
const mid = () => REND_NAME.replace(/^The /, "the ");
const CALL_TEXT = Object.freeze({
  blown: "The horn note cleaves the heavens.", // Tim's words, exactly
  landed: "Violence", // no full stop (Tim: "for him the violence never ends") // Tim's words, exactly: his banner as he lands
  get earnedTitle() { return REND_CALL.name.toUpperCase(); },
  get earned() { return `Where ${mid()} fell, a horn lies in the ash: the tip of one of its own, broken off and hollowed, still warm. It fought you as itself, as the beast it was hunted into, and as itself again, and you beat all three. Blow it, and it will come. Not at once. When it can.`; },
  get earnedDetail() { return `a horn that calls ${mid()} · Pack → Supplies`; },
  get journal() { return `${REND_NAME} fell as itself, after the Questing Beast and back. It left a horn: the Shatterstar. Blown in the open, it answers when it will, and fights beside you a while.`; },
  get describe() { return `${REND_NAME}'s own horn, hollowed. Blow it in the open world and, somewhere between ${Math.round(REND_CALL.answer.min)} seconds and ${Math.round(REND_CALL.answer.max / 60)} minutes later, it comes down beside you and fights with you for about a minute, world bosses and world beasts included, then flies off. It will not answer in a dungeon (the Skylands and the grove dungeons excepted), the Pentagon, a town, a Rite or a set-piece boss fight, and never against the Questing Beast or its own kind. Rests ${Math.round(REND_CALL.cooldown / 60)} minutes after each visit. Not spent: set it on a preset (below) and press a slot set to Item.`; },
  get deaf() { return `The note goes nowhere here. ${REND_NAME} will not answer.`; },
  get kin() { return `The note dies in the horn. ${REND_NAME} will not come to fight itself.`; },
  get coming() { return `The note is still out there. ${REND_NAME} is coming, when it can.`; },
  get here() { return `${REND_NAME} is already at your side.`; },
  cold: (s) => `The horn is still cold. It will sound again in ${s >= 90 ? `${Math.ceil(s / 60)} minutes` : `${Math.max(1, Math.ceil(s))} seconds`}.`,
  get gone() { return `${REND_NAME} lifts on its wings, looks back once, and is gone into the sky.`; },
  get stays() { return `${REND_NAME} will not follow you in there, and is gone.`; }, // Tim 2027-01-01: he does not wait; he just leaves
});

// ---------------------------------------------------------------- the save (save.rendCall; additive at schema 14)
// { v, won, calls, answerAt: play-seconds | null, readyAt: play-seconds, visit: null | { phase, t, left, x, y, at } }. Absent stays absent
// (a journey that never earned the horn carries nothing). Unknown fields are kept. The horn itself is save.consumables[item] = 1 while won.
const num = (v, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d);
const PHASES = ["arrive", "fight", "leave"];
export function ensureRendCall(save) {
  if (!save || typeof save !== "object") return save; const R = save.rendCall; if (R == null) return save;
  if (typeof R !== "object" || Array.isArray(R)) { delete save.rendCall; return save; }
  R.v = 1; R.won = R.won === true; R.calls = Math.max(0, Math.floor(num(R.calls)));
  R.answerAt = R.answerAt == null || !Number.isFinite(Number(R.answerAt)) ? null : Math.max(0, Number(R.answerAt));
  R.readyAt = Math.max(0, num(R.readyAt));
  const v = R.visit; if (v && typeof v === "object" && PHASES.includes(v.phase)) R.visit = { ...v, phase: v.phase, t: Math.max(0, num(v.t)), left: Math.max(0, Math.min(REND_CALL.visit, num(v.left, REND_CALL.visit))), x: num(v.x, NaN), y: num(v.y, NaN), at: typeof v.at === "string" ? v.at : "" }; else R.visit = null;
  if (R.visit) R.answerAt = null; // one at a time: a visit under way has answered
  if (R.won) (save.consumables && typeof save.consumables === "object" ? save.consumables : (save.consumables = {}))[REND_CALL.item] = 1;
  return save;
}
export const hornWon = (save) => save?.rendCall?.won === true;
const rec = (save) => { const R = save.rendCall; if (R.v !== 1) ensureRendCall(save); return save.rendCall; }; // whole before it is read (a journey loaded through migrateSave already is)

// ---------------------------------------------------------------- earning it (game.ts defeatEnemy, before the world beast's fall is paid)
// `e` the Rendhorn that fell, its hunt still open: true when this fall earns the horn (granted here, once).
export function rendCallEarned(save, e, area = "overworld") {
  if (!save || !e || !isRendhorn(e) || e.worldBeast !== REND_ID || e.noRewards || e.rendAlly || area !== "overworld") return false;
  if (hornWon(save)) return false; // once
  const q = save.worldBeasts?.[REND_ID], a = q?.active; if (!a || e.id !== `world-beast:${REND_ID}:${q.cycle}`) return false;
  const f = beastShiftForms(a, REND_KIND), S = REND_CALL.sequence; if (f.length !== S.length || f.some((k, i) => k !== S[i])) return false;
  const R = (save.rendCall && typeof save.rendCall === "object") ? save.rendCall : (save.rendCall = {}); R.won = true; ensureRendCall(save);
  return true;
}

// ---------------------------------------------------------------- where he answers
export const rendCallDelay = (seed, calls) => { const A = REND_CALL.answer; return A.min + (hashSeed(`${seed}:rend-call:v${REND_CALL.version}:${calls}`) % A.resolution) / A.resolution * (A.max - A.min); };
const awake = (e) => !e.dead && e.hp > 0 && e.aggro && !e.retreating && !e.fleeTo && !e.passingBeast && !e.qbLeaving && !e.rendAlly;
// His own kind: the Questing Beast or a hostile Rendhorn, awake and fighting her. He will not come to fight himself.
export const kinBeast = (e) => !!e && !e.rendAlly && (!!e.questingBeast || e.kind === "questingBeast" || isRendhorn(e));
export function kinFightOn(game) { for (const e of game?.enemies || []) if (kinBeast(e) && awake(e)) return true; return false; }
// A scripted boss fight under way (REND_CALL.scripted), or a set-piece arena on this ground.
export function scriptedFight(game) {
  const m = game?.map; if (m?.crownArena || m?.pentArena || m?.watcherArena) return true;
  const S = REND_CALL.scripted; for (const e of game?.enemies || []) { if (!awake(e)) continue; for (let i = 0; i < S.length; i++) if (e[S[i]]) return true; }
  return false;
}
// The ground itself: the open world (far regions and far domains included, a keep's or a castle's outdoor ground too), the Skylands
// included (Tim 2027-01-01), never a dungeon (every interior: a building's floors, the Stillworks, a Deep, a keep's or a castle's
// halls), a Rite, or the Pentagon (Tim 2027-01-01: "a dungeon or a Pentagon ... he's just gonna leave"; its courts and roofs are
// open-world sections marked map.pentagon, its halls are dungeons); `town` whether a town counts (he is never called into one, but
// walks into one with her).
// The open-air dungeons he goes into (Tim 2027-01-01: "he can come with you in grove dungeons ... the walking bell tower"): the Skylands
// (map.skyland), a great tree's Grove Ascent (map.groveAscent) and the Wandering Belfry's grove tiers (map.belfryGrove; not its shrine,
// the enclosed treasure annex of root and stone under it). Every other dungeon is enclosed.
export const openAirDungeon = (m) => !!(m?.skyland || m?.groveAscent || (m?.belfryGrove && !m.belfryGrove.shrine));
export const rendBannedGround = (m) => !!(m?.pentagon || m?.greatBuilding?.pentagon);
function groundOk(game, town) {
  const m = game?.map; if (!game || !m || game.rite) return false;
  if (game.area !== "overworld" && !(game.area === "dungeon" && openAirDungeon(m))) return false; // Tim 2027-01-01: the Skylands too ("he can wreck the Skylands with you"), and the grove dungeons
  if (rendBannedGround(m)) return false;
  if (m.settlement && !town) return false;
  return game.player?.hp > 0;
}
// Where he answers the horn now: the open world, not a town, no scripted fight, none of his own kind.
export const callPlaceOk = (game) => groundOk(game, false) && !scriptedFight(game) && !kinFightOn(game);
// Where a visit under way may go on: the same, but a town is fine.
export const visitPlaceOk = (game) => groundOk(game, true) && !scriptedFight(game) && !kinFightOn(game);

// ---------------------------------------------------------------- blowing it
// The horn blown (game.ts useConsumable): { ok, message }. A refusal spends nothing.
export function blowRendHorn(game, now = 0) {
  const save = game?.save, T = REND_CALL.text; if (!hornWon(save)) return { ok: false, message: "You carry no such horn." };
  const R = rec(save), t = num(save.playSeconds);
  if (R.visit || game.rendAlly?.on) return { ok: false, message: T.here };
  if (R.answerAt != null) return { ok: false, message: T.coming };
  if (t < R.readyAt) return { ok: false, message: T.cold(R.readyAt - t) };
  if (kinFightOn(game)) return { ok: false, message: T.kin };
  if (!callPlaceOk(game)) return { ok: false, message: T.deaf };
  R.calls++; R.answerAt = t + rendCallDelay(save.seed, R.calls);
  const p = game.player; cue(game, REND_CALL.sounds.horn, p.x, p.y);
  game.rendNote = { x: p.x, y: p.y, t: 0 }; // the note round her (drawn for REND_CALL.note s; runtime only)
  (game.questNotices ||= []).push({ title: REND_CALL.name.toUpperCase(), detail: T.blown, kind: "rendhorn" }); // the horn's own banner: its one line
  return { ok: true, message: T.blown };
}

// ---------------------------------------------------------------- the actor and its world (made once per game)
function cue(game, sound, x, y) { const q = (game.stormCues ||= []); if (q.length >= REND_CALL.cues) q.shift(); q.push({ sound, x: Number(x) || 0, y: Number(y) || 0 }); }
function actorOf(game) {
  let A = game.rendAlly; if (A) return A;
  A = game.rendAlly = { id: "rend-call", kind: REND_KIND, rendAlly: true, on: false, x: 0, y: 0, hp: 1, maxHp: 1, damage: 1, aggro: false, packAttacks: REND_CALL.moves, bodyRadius: REND.radius, facingX: 1, hitFlash: 0,
    map: null, moved: false, down: false, flying: false, flyK: 0, flyHold: 0, stuck: 0, kit: null, alpha: 1, shock: null, foe: null, pickIn: 0, sx: 0, sy: 0, lx: 0, ly: 0, dealt: 0, ...rendhornPoseDefaults() };
  rendhornPools(A);
  const proxy = A.proxy = { x: 0, y: 0, hp: 0 }; // the foe he fights, as his moves read "her" (rendhorn-moves.ts)
  A.world = { dt: 0, width: 32, height: 32, player: proxy,
    move: (e, dx, dy) => (A.flying ? flyBy(A, dx, dy) : game.moveGrounded(e, dx, dy) !== false), // aloft, over anything
    hurt: (e, amount) => strike(game, A, amount), // only ever the foe he fights (and the foes round it)
    shake: () => {}, say: () => {}, throwPlayer: () => {}, release: () => {}, held: () => false, spinoHold: () => false, moveSeen: () => {} };
  return A;
}
// His foes: hers, hostile and in reach of a blow (game.miteFoeOk: never townsfolk, a friend, a summon of hers or a mount), never his own
// kind; none at all in a town.
export const callFoeOk = (game, e) => !!e && !e.dead && e.hp > 0 && !kinBeast(e) && !e.rendAlly && !game?.map?.settlement && (typeof game.miteFoeOk === "function" ? game.miteFoeOk(e) : !e.untargetable);
export const bigFoe = (e) => !!(e.boss || e.eliteId || e.worldBeast);
// `amount` is his blow at the ordinary scale (A.damage × the move's share); a big foe takes it at the beasts' scale (A.bossScale) × `boss`.
let BOSS_SCALE = 1;
const blowOn = (e, amount) => Math.max(1, amount * (bigFoe(e) ? REND_CALL.power.boss * BOSS_SCALE : 1));
// In the air: straight on, over walls, water and gaps, kept inside the section.
function flyBy(A, dx, dy) { const k = A.kit, w = Number(k?.width?.()) || 32, h = Number(k?.height?.()) || 32; A.x = Math.max(.5, Math.min(w - 1.5, A.x + dx)); A.y = Math.max(.5, Math.min(h - 1.5, A.y + dy)); return true; }
function strike(game, A, amount) {
  const f = A.foe, P = REND_CALL.power, now = game.lastUpdateNow || 0; if (!f || !callFoeOk(game, f)) return false;
  A.dealt += game.rendCallBlow?.(f, blowOn(f, amount), now) || 0;
  for (const e of game.enemies) { if (e === f || !callFoeOk(game, e)) continue; const dx = e.x - f.x, dy = e.y - f.y; if (dx * dx + dy * dy <= P.splashR * P.splashR) A.dealt += game.rendCallBlow?.(e, blowOn(e, amount * P.splash), now) || 0; }
  return true;
}
function pickFoe(game) {
  const p = game.player, W = REND_CALL.walk; let best = null, d0 = W.seek * W.seek;
  for (const e of game.enemies) { if (!callFoeOk(game, e)) continue; const dx = e.x - p.x, dy = e.y - p.y, d = dx * dx + dy * dy; if (d <= d0) { d0 = d; best = e; } }
  return best;
}
// Beside her: at `heel` tiles, on open ground (the kit's `open`), at her side (east or west, hashed from the call so it is always the same
// for a call), else ahead of her at an angle, else straight ahead; never between her and the camera (south of her: Close View looks north
// over her shoulder, and a beast that size there would hide her).
const SIDES = Object.freeze([0, Math.PI, -Math.PI / 4, -Math.PI * 3 / 4, -Math.PI / 2, Math.PI / 6, Math.PI * 5 / 6]);
function besideHer(game, A, kit, key) {
  const p = game.player, W = REND_CALL.walk, flip = hashSeed(key) % 2;
  for (let i = 0; i < SIDES.length; i++) { const a = flip && i < 4 ? SIDES[i ^ 1] : SIDES[i], x = p.x + Math.cos(a) * W.heel, y = p.y + Math.sin(a) * W.heel; if (!kit?.open || kit.open(x, y)) { A.lx = x; A.ly = y; return; } }
  A.lx = p.x; A.ly = p.y - W.heel * .5;
}
const sectionKey = (game) => `${game.rx},${game.ry}`;
const quietOf = (game) => !!(game.presentation?.reduceMotion || game.presentation?.safeMode);
const blowOf = (kit) => Math.max(1, Number(kit?.power?.()) || 1);
const bossScaleOf = (kit, blow) => Math.max(0, Number(kit?.bossPower?.()) || blow) / blow;

// ---------------------------------------------------------------- every frame (game.ts update, in every area)
// `kit`: { open(x, y), width(), height(), power() } from the game (made once). Returns the actor while a visit is under way, else null.
export function tickRendCall(game, dt, now, kit) {
  const save = game?.save; if (!hornWon(save)) return null; const R = rec(save), T = REND_CALL.text, t = num(save.playSeconds);
  if (game.rendNote) { game.rendNote.t += dt; if (game.rendNote.t >= REND_CALL.note) game.rendNote = null; }
  const A = actorOf(game), p = game.player;
  if (!R.visit) { if (A.on) endActor(A);
    if (R.answerAt != null && t >= R.answerAt && callPlaceOk(game)) begin(game, A, R, kit, "arrive");
    return R.visit ? A : null; }
  // a visit under way. She down (dead, or lying fallen): he stays, his visit frozen (rendCallMoved brings him to her when she wakes).
  if (!(p?.hp > 0) || game.fallen) { if (A.on) holdStill(A); return A.on ? A : null; }
  // after a reload: its actor is made again from the save
  if (!A.on) { const v = R.visit; if (v.phase === "leave" || !groundOk(game, true)) { finish(game, A, R, null); return null; } // a reload as he left, or somewhere he cannot be: the visit ends cleanly
    begin(game, A, R, kit, v.phase, v); }
  if (A.map !== game.map || A.moved) { // she walked on, travelled or woke: he comes along, into the open world, a town or the Skylands; nowhere else
    A.moved = false; A.down = false;
    if (groundOk(game, true) && R.visit.phase !== "leave") {
      if (R.visit.phase === "arrive") begin(game, A, R, kit, "arrive", R.visit); // slung with her (or landing still): he comes down beside her again
      else { A.map = game.map; besideHer(game, A, kit, `${save.seed}:rend-call:heel:${R.calls}:${sectionKey(game)}`); clearRendhornPools(A); resetRendhornRuntime(A); A.foe = null; A.damage = blowOf(kit); A.bossScale = bossScaleOf(kit, A.damage); R.visit.at = sectionKey(game); toFight(A, R); } }
    else { finish(game, A, R, R.visit.phase === "leave" ? null : T.stays); return null; } }
  if (A.down) A.down = false;
  const v = R.visit, quiet = quietOf(game); v.t += dt; BOSS_SCALE = Number(A.bossScale) || 1; A.kit = kit; A.world.dt = dt; A.world.width = kit?.width?.() || 32; A.world.height = kit?.height?.() || 32;
  if (A.shock) { A.shock.t += dt; if (A.shock.t >= REND_CALL.shock.time) A.shock = null; }
  if (v.phase !== "leave" && !visitPlaceOk(game)) toLeave(game, A, R); // she fell, or a scripted fight or his own kind's began: he goes
  if (v.phase === "arrive") arriveFrame(game, A, R, quiet);
  else if (v.phase === "fight") { v.left = Math.max(0, v.left - dt); fightFrame(game, A, dt, kit); if (v.left <= 0) toLeave(game, A, R); }
  if (v.phase === "leave" && leaveFrame(game, A, R, quiet)) { finish(game, A, R, T.gone); return null; }
  v.x = Math.round(A.x * 100) / 100; v.y = Math.round(A.y * 100) / 100; // where he stands (v.at: the section, written as he comes onto it)
  return A;
}
function begin(game, A, R, kit, phase, kept = null) {
  const save = game.save, p = game.player, C = REND_CALL;
  A.on = true; A.map = game.map; A.dead = false; A.flying = false; A.flyK = 0; A.flyHold = 0; A.stuck = 0; A.kit = kit; A.alpha = 1; A.shock = null; A.foe = null; A.pickIn = 0; A.aggro = false; A.damage = blowOf(kit); A.bossScale = bossScaleOf(kit, A.damage);
  Object.assign(A, rendhornPoseDefaults()); rendhornPools(A); resetRendhornRuntime(A); rendhornRunOf(A).gap = REND.first;
  besideHer(game, A, kit, `${save.seed}:rend-call:heel:${R.calls}`);
  if (!kept) { R.answerAt = null; R.visit = { phase: "arrive", t: 0, left: C.visit, x: A.lx, y: A.ly, at: sectionKey(game) }; }
  const v = R.visit;
  const here = sectionKey(game);
  if (phase === "fight") { const same = v.at === here && Number.isFinite(v.x) && Number.isFinite(v.y); A.x = same ? v.x : A.lx; A.y = same ? v.y : A.ly; v.at = here; A.rhYaw = Math.atan2(p.y - A.y, p.x - A.x); return; }
  // arriving (a reload mid-landing lands him again): from far off, high up, along a hashed bearing
  v.phase = "arrive"; v.t = 0; v.at = here; const b = (hashSeed(`${save.seed}:rend-call:from:${R.calls}`) % 628) / 100;
  A.sx = A.lx + Math.cos(b) * C.arrive.from; A.sy = A.ly + Math.sin(b) * C.arrive.from - C.arrive.from * .3; A.x = A.sx; A.y = A.sy; A.rhYaw = Math.atan2(A.ly - A.sy, A.lx - A.sx);
  if (!quietOf(game)) cue(game, C.sounds.roar, A.lx, A.ly);
}
function toFight(A, R) { const v = R.visit; v.phase = "fight"; v.t = 0; A.x = A.lx; A.y = A.ly; A.rhAir = 0; A.rhWings = 0; A.alpha = 1; }
function arriveFrame(game, A, R, quiet) {
  const C = REND_CALL, v = R.visit, dur = quiet ? C.arrive.fade : C.arrive.time, k = Math.min(1, v.t / dur);
  if (quiet) { A.x = A.lx; A.y = A.ly; A.alpha = k; A.rhAir = 0; A.rhWings = 0; }
  else { const e = 1 - (1 - k) * (1 - k); A.x = A.sx + (A.lx - A.sx) * e; A.y = A.sy + (A.ly - A.sy) * e; A.rhAir = C.arrive.height * (1 - k) * (1 - k); A.rhWings = 1 - Math.max(0, (k - .85) / .15) * .6; A.rhCrouch = k > .9 ? (k - .9) * 8 : 0; A.alpha = Math.min(1, k * 4); }
  A.facingX = Math.cos(A.rhYaw) < 0 ? -1 : 1;
  if (k < 1) return;
  // down: the shockwave, harmless to her, a blow to her foes near him
  toFight(A, R); A.rhCrouch = .9; A.shock = { x: A.x, y: A.y, t: 0 };
  const rb = C.shock.r * C.shock.r, amt = A.damage * C.shock.share;
  for (const e of game.enemies) { if (!callFoeOk(game, e)) continue; const dx = e.x - A.x, dy = e.y - A.y; if (dx * dx + dy * dy <= rb) A.dealt += game.rendCallBlow?.(e, blowOn(e, amt), game.lastUpdateNow || 0) || 0; }
  cue(game, C.sounds.land, A.x, A.y);
  if (!quiet) { const now = game.lastUpdateNow || 0; game.spinoShake = { at: now, until: now + C.shock.shakeFor * 1000, power: C.shock.shake }; }
  game.message = C.text.landed; (game.questNotices ||= []).push({ title: REND_NAME.toUpperCase(), detail: C.text.landed, kind: "rendhorn" });
}
// Whether he must take wing now (REND_CALL.fly): she aloft, climbing, swimming or aboard; she above him by more than a ledge; the ground
// under him not open; a walk stalled; or the air kept for its hold. A foe on open ground at his level while she is up high he meets on
// foot (he lands to it); anywhere else he fights it from the air.
function wantsAir(A, kit, f, dt) {
  const F = REND_CALL.fly; A.flyHold = Math.max(0, (Number(A.flyHold) || 0) - dt);
  if (A.flyHold > 0 || (kit?.open && !kit.open(A.x, A.y))) return true;
  const up = !!kit?.aloft?.() || (kit?.level && kit?.herLevel ? kit.herLevel() - kit.level(A.x, A.y) > F.ledge : false);
  if (!up) return false;
  return !(f && !A.flying && (!kit?.open || kit.open(f.x, f.y)) && !(kit?.level && Math.abs(kit.level(f.x, f.y) - kit.level(A.x, A.y)) > F.ledge));
}
function fightFrame(game, A, dt, kit = null) {
  const W = REND_CALL.walk, F = REND_CALL.fly, p = game.player, P = A.proxy, town = !!game.map?.settlement;
  A.pickIn -= dt; if (A.pickIn <= 0 || !callFoeOk(game, A.foe)) { A.foe = town ? null : pickFoe(game); A.pickIn = W.pick; }
  const f = A.foe; if (f) { P.x = f.x; P.y = f.y; P.hp = 1; } else { P.x = p.x; P.y = p.y; P.hp = 0; }
  A.aggro = !!f; A.dead = false;
  const air = wantsAir(A, kit, f, dt);
  if (air !== A.flying) { A.flying = air; A.stuck = 0; if (air) { A.flyHold = Math.max(A.flyHold, F.hold); const m = rendhornRunOf(A).move; if (m && !REND_CALL.airMoves.includes(m)) resetRendhornRuntime(A); } } // a ground move in hand is dropped as he takes off
  A.packAttacks = A.flying ? REND_CALL.airMoves : REND_CALL.moves;
  A.flyK = A.flying ? Math.min(1, (Number(A.flyK) || 0) + dt * F.ease) : Math.max(0, (Number(A.flyK) || 0) - dt * F.ease);
  const busy = !town && !!rendhornRunOf(A).move, dx = p.x - A.x, dy = p.y - A.y, far = Math.sqrt(dx * dx + dy * dy);
  if (far > W.leash && !busy) { // too far from her: up and over to her side
    const go = Math.min(far - W.heel, W.fly * dt); A.x += dx / far * go; A.y += dy / far * go; A.rhYaw = Math.atan2(dy, dx); A.rhWings = Math.min(1, (Number(A.rhWings) || 0) + dt * 4); A.rhAir = Math.min(1.2, (Number(A.rhAir) || 0) + dt * 3); A.rhWalk = 0; A.facingX = dx < 0 ? -1 : 1; return; }
  if (!town) rendhornFrame(A, null, A.world); // in a town he only walks: no move, no pool, nothing to strike
  else { A.rhAir = Math.max(0, (Number(A.rhAir) || 0) - dt * 3); A.rhWings = Math.max(0, (Number(A.rhWings) || 0) - dt * 2); }
  if (A.flying) { A.rhAir = Math.max(Number(A.rhAir) || 0, F.hover * (f ? .6 : 1)); A.rhWings = Math.max(Number(A.rhWings) || 0, .85); A.rhWalk = 0; } // aloft: wings spread, beating
  if (f || busy) return;
  // no foe: to her side (the side he is on: east or west of her, never trailing between her and the camera); on foot, or aloft over anything
  const hx = p.x + (A.x >= p.x ? W.heel : -W.heel), hy = p.y, ex = hx - A.x, ey = hy - A.y, gap = Math.sqrt(ex * ex + ey * ey);
  if (gap > W.near) { const go = Math.min(gap, (A.flying ? F.speed : W.speed * (far > W.heel * 2 ? 1.6 : 1)) * dt), x0 = A.x, y0 = A.y;
    A.rhYaw = turnToward(A.rhYaw, Math.atan2(ey, ex), dt * 6); A.world.move(A, ex / gap * go, ey / gap * go); const mx = A.x - x0, my = A.y - y0, moved = Math.sqrt(mx * mx + my * my);
    if (!A.flying) { A.rhGait = ((Number(A.rhGait) || 0) + moved / REND.walk.stride) % 4096; A.rhWalk = Math.min(1, (Number(A.rhWalk) || 0) + dt * 5);
      A.stuck = moved < go * F.stall ? (Number(A.stuck) || 0) + dt : 0; if (A.stuck >= F.stuck) { A.flyHold = F.hold; A.stuck = 0; } } } // a wall, rocks or a gap: over it
  else { A.rhYaw = turnToward(A.rhYaw, Math.atan2(dy, dx), dt * 2); A.rhWalk = Math.max(0, (Number(A.rhWalk) || 0) - dt * 4); A.stuck = 0; }
  if (!A.flying && !town) A.rhAir = Math.max(0, (Number(A.rhAir) || 0) - dt * 3); // a short settle as he lands, no shockwave
  A.facingX = Math.cos(A.rhYaw) < 0 ? -1 : 1;
}
function turnToward(a, b, st) { const from = Number.isFinite(a) ? a : b; let d = b - from; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return from + Math.max(-st, Math.min(st, d)); }
function toLeave(game, A, R) {
  const v = R.visit; if (!v || v.phase === "leave") return; v.phase = "leave"; v.t = 0; v.left = 0; A.foe = null; A.aggro = false; resetRendhornRuntime(A);
  const p = game.player, b = Math.atan2(A.y - (p?.y ?? A.y), A.x - (p?.x ?? A.x)) || 0, L = REND_CALL.leave; A.sx = A.x; A.sy = A.y; A.lx = A.x + Math.cos(b) * L.to; A.ly = A.y + Math.sin(b) * L.to - L.to * .4;
  if (!quietOf(game)) cue(game, REND_CALL.sounds.leave, A.x, A.y);
}
function leaveFrame(game, A, R, quiet) {
  const L = REND_CALL.leave, v = R.visit, k = Math.min(1, v.t / L.time);
  if (quiet) { A.alpha = 1 - k; A.rhAir = 0; A.rhWings = .4; }
  else { const e = k * k; A.x = A.sx + (A.lx - A.sx) * e; A.y = A.sy + (A.ly - A.sy) * e; A.rhAir = L.height * e; A.rhWings = 1; A.rhWalk = 0; A.rhYaw = Math.atan2(A.ly - A.sy, A.lx - A.sx); A.alpha = k > 1 - L.fade ? (1 - k) / L.fade : 1; }
  A.facingX = Math.cos(A.rhYaw) < 0 ? -1 : 1;
  return k >= 1;
}
// The visit over (flown off, or ended where he would not go): the horn's cold time from now.
function finish(game, A, R, message) { R.visit = null; R.readyAt = num(game.save.playSeconds) + REND_CALL.cooldown; endActor(A); if (message) game.message = message; }
function endActor(A) { A.moved = false; A.down = false; A.flying = false; A.flyK = 0; A.flyHold = 0; A.stuck = 0; A.packAttacks = REND_CALL.moves; A.on = false; A.foe = null; A.aggro = false; A.shock = null; A.proxy.hp = 0; clearRendhornPools(A); resetRendhornRuntime(A); A.map = null; }

// She is down: he stands still beside where she fell (his move in hand dropped, his pools emptied once), fights nothing, counts nothing.
function holdStill(A) { if (A.down) return; A.down = true; A.foe = null; A.aggro = false; A.proxy.hp = 0; A.shock = null; resetRendhornRuntime(A); }
// Travel (game.ts loadArea and resolveDeath; crown-sling.ts looseCrownSling with "fly"): she has been moved. His visit, if one is under
// way, goes with her: placed beside her on the next frame (after the traveller has set her down), or, slung with her ("fly"), landing
// beside her again. Nothing is placed here: where she ends up is only known once the travel is done. Returns whether he is coming.
export function rendCallMoved(game, how = "walk") {
  const R = game?.save?.rendCall, v = R?.visit; if (!v || v.phase === "leave") return false;
  const A = game.rendAlly; if (A?.on) A.moved = true;
  if (how === "fly" && v.phase === "fight") { v.phase = "arrive"; v.t = 0; } // kept in the save: a reload mid-sling lands him again
  return true;
}
// Whether he would fly with her now (main.ts, before the Crown Sling's flight: the scene with his silhouette beside hers).
export const rendCallWithHer = (game) => { const v = game?.save?.rendCall?.visit; return !!v && v.phase !== "leave" && !!game.rendAlly?.on; };

// ---------------------------------------------------------------- for the art and the tests
// The called Rendhorn to draw this frame, or null (renderer.ts: its body in depth with the actors, its ground under them).
export const rendCallShown = (game) => { const A = game?.rendAlly; return A?.on && !A.moved && A.map === game.map ? A : null; };
export const rendCallState = (save) => { const R = save?.rendCall; return { won: hornWon(save), pending: R?.answerAt != null, visiting: !!R?.visit, phase: R?.visit?.phase || null, answerAt: R?.answerAt ?? null, readyAt: R?.readyAt ?? 0, calls: R?.calls || 0 }; };
