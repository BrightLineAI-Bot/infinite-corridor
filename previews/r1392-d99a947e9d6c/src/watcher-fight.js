// The Watcher's arc, step 7: the eye and the fight, and the Lid ending (docs/narrative-bible.md section 9, "The eye and the fight",
// "The two endings", "After either ending"; Tim, 2026-12-08).
//
// Once the Tools are passed (watcher-tools.ts), the compass leads to the eye itself (save.watcher.target). Walking into the eye's
// section, the Wayfarer does not come onto its ground: they come into the eye's arena (`watcher-eye:<seed>:<rx>:<ry>:<n>`, laid from
// its id alone), the sigil mosaic of the Watcher's own dungeons (watcher.ts inlaySigil, `mosaic`) on a round floor over the dark,
// unfinished at its edges, where the stones fray out into nothing as if it were still being laid. The scene The Watcher Seen plays
// the first time. A way back at the entry leaves at any time; leaving, or dying, starts the fight afresh the next time (a save made in
// place keeps it exactly). Nothing is laid on the overworld: the eye's section, walked into after the eye is felled, is the ground the
// save always had, so no generation changes anywhere (swept).
//
// The fight (WATCHER_FIGHT): the Watcher (a listener-bodied actor flagged `watcherBoss`, drawn as an eye) holds the pupil and does
// not walk. Four phases by its health, one for each part of the sigil, each reusing what exists:
//   lid    darkness (the Gloomvast's Dark, game.ts gloomDarkness), the Watcher heard, not seen (a ring of sound each `sound`
//          seconds), pressure fields telegraphed round the Wayfarer then bursting, and now and then the lid falling over the whole
//          middle of the floor (a ring to leave or dodge through).
//   eye    the Listener's mirror (listener-mirror.ts MIRROR_FORM.freeze, at most 10): the Wayfarer's shots that come near it stop
//          in the air and come back; its gaze tracks the Wayfarer, locks, then cuts along the line; tears go out in a ring.
//   slash  the arena refolds between its quarters: the quarter the Wayfarer stands in is marked, then folded over to the opposite
//          one, with whoever is still in it; and the slash, a line across the floor through where they stood, telegraphed, then cut.
//   tools  it uses the Wayfarer's own kit as the mirror's reflections do: reflections of the Wayfarer step out of it (a sweep and a
//          lance always, a shockwave with a spell slotted, a shot with a tool), at most `reflections.max`; the gaze and the slash go
//          on, slower.
// In every phase, standing at its lid too long makes it blink: a ring round it, telegraphed, then a heavy blow. Infinite dodge and
// potions are design inputs: every heavy blow is telegraphed and dodged through or walked out of; the fields deny ground.
// The Listener's ending colours it (far-array.ts farArray.ending): "close the last line" darkens the Lid phase; "leave it open"
// lengthens the Eye phase.
//
// Caps (mobile): one Watcher; reflections at most `caps.reflections`; fields `caps.fields`; frozen shots `caps.frozen` (the mirror's
// 10); its own shots in the air `caps.shots`. Everything is counted down by the frame's dt (a paused frame changes nothing) and kept
// on the actor (`e.watcherFight`) and on its reflections, so a save made mid-fight resumes exactly (game.ts snapshotArea and
// loadArea); every choice is hashed from the actor's own sequence: nothing here uses Math.random. No Math.hypot per frame.
//
// The felling: the Lid Comes Down (watcherFelled): save.watcher.felled, `at` (the ring it fell at), three Watcher boons offered
// (WATCHER_ARC.boons, one chosen: chooseWatcherBoon), one more stage (stages.ts stageOf, the Watched stage), the world beasts catch up
// once (game.ts), the Threat Sigil's top step rises to 15 (stages.ts threatMax), and the Wayfarer wakes at Ember Refuge's Wayglass
// as after a death, everything kept; Through Your Own Eyes plays.
//
// Step 9 (2026-12-15), Through the Gate: watcherLastBreath asks the four hidden conditions (watcher-hidden.ts). With all four held,
// the blow that would fell it does not: it holds on its last breath (`breath` on its fight), shut of everything it was doing, at one
// point of health, the lid up, and a Touch is laid at the pupil (the game: watcherBreath, touchWatcher). Touched, it is Through the
// Gate (watcherFelled with "gate"): everything the Lid gives, and `ascended`. Struck instead (any blow once `breath.grace` has run;
// a blow already in the air when it began is held), it is the Lid, and nothing is lost. A save made on its last breath resumes it
// exactly (the breath is on the fight, the Touch on the arena's objects).
//
// Save (additive, schema 14; ensureWatcher): watcher.seen, .felled (the eyes ended, either way), .at, .offer, .offers (offers waiting
// behind .offer, 2026-12-16), .boons, .woke, .ending
// ("lid" | "gate", the last), .ascended (true once through the gate), .gates (how many of the endings were the gate). Pure rules: no DOM.
import { hashSeed } from "./random.js?v=r1392-d99a947e9d6c";
import { inlaySigil } from "./watcher.js?v=r1392-d99a947e9d6c";
import { MIRROR_FORM } from "./listener-mirror.js?v=r1392-d99a947e9d6c";
import { watcherFellings } from "./stages.js?v=r1392-d99a947e9d6c";
import { ensureWatcher, watcherBeat, WATCHER_ARC, watcherReopenedCount, watcherEyeTarget, watcherBoonOffer } from "./watcher-arc.js?v=r1392-d99a947e9d6c";
import { reopenScale } from "./watcher-reopen.js?v=r1392-d99a947e9d6c";
import { toolsPassed } from "./watcher-tools.js?v=r1392-d99a947e9d6c";
import { watcherGateAsked } from "./watcher-hidden.js?v=r1392-d99a947e9d6c";

const f = Object.freeze;
export const WATCHER_FIGHT = f({
  version: 1,
  arena: f({ size: 32, centre: f({ x: 16, y: 15 }), radius: 13.5, fray: f({ from: 11.2, chance: .75 }), entry: f({ x: 16, y: 27 }), floor: "dreamMarble", void: "starVoid" }),
  // Health: `hits` of the Wayfarer's own blow (weapon power and melee bonus, as the Listener's is: far-array.ts tuneArrayBoss) and
  // `level` per level, `perListener` more a Listener felled (to `listenerCap`). Damage: `share` of the Wayfarer's maximum health
  // after gear reduction; each move's blow is a multiple of it (two or three heavy blows fell even a strong build).
  tuning: f({ hits: 110, perListener: 2, listenerCap: 20, level: 15, share: .2, scale: 1.6 }),
  // The phases by health share: the lid down to `eye`, the eye to `slash`, the slash to `tools`, the tools to the end. "Leave it open"
  // moves the slash down to `openSlash` (the Eye phase lengthened). `turn`: the seconds it holds shut (untouchable) at each change.
  bands: f({ eye: .75, slash: .5, tools: .25, openSlash: .4 }), turn: 1.4,
  blink: f({ near: 2.4, after: 1.3, telegraph: .85, radius: 3.1, damage: 1.4, rest: 2.5 }),
  lid: f({
    light: f({ inner: 2.2, edge: 2.2, alpha: .86, color: "6,4,16", lowRes: .5 }),
    closed: f({ inner: 1.45, edge: 1.7, alpha: .92, color: "4,2,10", lowRes: .5 }), // "close the last line": darker
    sound: 1.6,
    fields: f({ every: 2.6, count: 3, spread: 3.2, radius: 1.45, arming: 1.15, damage: .55 }),
    fall: f({ every: 9, first: 5, telegraph: 1.5, radius: 5.5, damage: 2 }),
  }),
  eye: f({
    freeze: MIRROR_FORM.freeze, // the Listener's mirror, as it is: radius, at most 10, hold, every, share, speed, life
    gaze: f({ every: 5.2, first: 1.8, track: 1.25, lock: .45, width: .85, length: 22, damage: 2, follow: 3.5 }),
    tears: f({ every: 3.4, count: 10, speed: 4.2, life: 3.4, damage: .5 }),
  }),
  slash: f({
    fold: f({ every: 7, first: 2.5, telegraph: 1.3 }),
    cut: f({ every: 4.4, first: 4, telegraph: 1, width: 1, length: 26, damage: 2 }),
    tears: f({ every: 5.5 }),
  }),
  tools: f({
    reflections: f({ every: 3.2, first: 1, max: 4, hp: .04, life: 18, damage: .5, spread: .9, spreadSpeed: 3, shotEvery: f([1.6, 2.6]), shotRange: f([2.5, 7.5]), shotSpeed: 6.5, shotLife: 1.8, shotDamage: .6 }),
    gaze: f({ every: 8 }), cut: f({ every: 7.5 }),
  }),
  caps: f({ reflections: 4, fields: 6, frozen: MIRROR_FORM.freeze.max, shots: 24 }),
  // Step 9: its last breath (Through the Gate). `grace`: seconds a lethal blow is held again (a shot already in the air, a lingering
  // hurt); after it, a blow fells it (the Lid). `touch`: where the Touch lies, from the pupil (tiles). `hp`: the health it holds at.
  breath: f({ grace: 1.2, hp: 1, touch: f({ dx: 0, dy: 1 }) }),
  text: f({
    name: "The Watcher", arena: "The Eye", out: "The way back", outLore: "The stones you came in on. Beyond them the ground you walked here.",
    notice: "THE WATCHER", seen: "The sigil is laid out under you in small stones, wider than a field, unfinished at its edges. In the middle of it, the eye is open.",
    enter: "The eye is open.", again: "The eye is open. It has been waiting, the way it always waits.",
    leave: "You step back off the stones onto ground you walked. Behind you the eye does not close.",
    phase: f({ lid: "The lid is down. It is dark, and it is listening.", eye: "The eye opens.", slash: "The stroke runs through everything. The floor folds.", tools: "It takes up your tools." }),
    fold: "The floor folds, and you with it.",
    fell: "THE LID COMES DOWN", fellDetail: "Journal → Quests → Main arcs · choose its boon",
    breath: "It does not close. The lid stays up, and the eye is very near, and it is not asking to be struck.", breathNotice: "ITS LAST BREATH", breathDetail: "Touch it, or strike",
    touchName: "The open eye", touchLabel: "Touch the eye", touch: "You put out your hand, and touch it.",
    gate: "THROUGH THE GATE", gateDetail: "Journal → Quests → Main arcs · choose its boon",
    wake: "You wake at Ember Refuge, by the Wayglass, as after a death. Everything you carried is with you.",
  }),
});
const A = WATCHER_FIGHT.arena, TU = WATCHER_FIGHT.tuning;
export const WATCHER_PHASES = f(["lid", "eye", "slash", "tools"]);

// ------------------------------------------------------------------------------------------------ the arena's id and place
const ARENA_ID = /^watcher-eye:(.+):(-?\d+):(-?\d+):(\d+)$/;
export const watcherArenaId = (seed, rx, ry, n = 0) => `watcher-eye:${seed}:${rx}:${ry}:${n}`;
export const isWatcherArenaId = (id) => ARENA_ID.test(String(id || ""));
export function parseWatcherArenaId(id) { const m = String(id || "").match(ARENA_ID); return m ? { seed: m[1], rx: Number(m[2]), ry: Number(m[3]), n: Number(m[4]) } : null; }
const begun = (save) => save?.watcher?.begun === true;
// The eye stands open: the Tools are passed and every eye opened so far but this one has ended (step 10: it reopens farther out,
// watcher-reopen.ts; the first eye is open while none has ended).
export const watcherEyeOpen = (save) => begun(save) && toolsPassed(save) && watcherFellings(save) === watcherReopenedCount(save);
// Is (rx, ry) the eye's section while it stands open (walking into it, the Wayfarer comes into the arena)?
export function watcherEyeAt(save, rx, ry) { if (!watcherEyeOpen(save)) return false; const t = watcherEyeTarget(save); return !!t && t.rx === rx && t.ry === ry; }
// The arena the eye at the target opens on now.
export const watcherArenaFor = (save) => { const t = watcherEyeTarget(save); return watcherArenaId(save.seed, t.rx, t.ry, watcherFellings(save)); };
// A Wayfarer still in an arena whose eye has been felled since it opened wakes at the Refuge (game.ts; a save between the felling and
// the waking, or a load into it).
export function watcherWakeDue(save, id) { const P = parseWatcherArenaId(id); return !!P && watcherFellings(save) > P.n; }

// ------------------------------------------------------------------------------------------------ the arena
const W = A.size, CX = A.centre.x, CY = A.centre.y;
// Laid from its id alone: a round floor of marble over the dark, the sigil laid big in its middle (the pupil where the Watcher holds),
// the stones fraying out past `fray.from` (more often the farther out), then whatever the entry cannot walk to dropped into the dark.
export function generateWatcherArena(seed, id) {
  const P = parseWatcherArenaId(id); if (!P) return null;
  const u = (k) => (hashSeed(`${id}:watcher-arena:v${WATCHER_FIGHT.version}:${k}`) % 10000) / 10000, tiles = [];
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    const dx = x - CX, dy = y - CY, d = Math.sqrt(dx * dx + dy * dy), detail = hashSeed(`${id}:d:${x},${y}`) % 997;
    const keep = Math.abs(x - A.entry.x) <= 1 && y >= A.entry.y - 3 && y <= A.entry.y + 1;
    const frayed = d > A.fray.from && !keep && u(`f${x},${y}`) < A.fray.chance * (d - A.fray.from) / (A.radius - A.fray.from);
    tiles.push(d > A.radius || frayed ? { x, y, kind: A.void, blocked: true, landscape: "dream", detail } : { x, y, kind: A.floor, blocked: false, landscape: "dream", detail, elev: 0 });
  }
  // only what the entry walks to stays floor
  const seen = new Uint8Array(W * W), q = [A.entry.y * W + A.entry.x]; seen[q[0]] = 1;
  for (let k = 0; k < q.length; k++) { const i = q[k], x = i % W, y = (i - x) / W; for (const [ax, ay] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + ax, ny = y + ay, j = ny * W + nx; if (nx < 0 || ny < 0 || nx >= W || ny >= W || seen[j] || tiles[j].blocked) continue; seen[j] = 1; q.push(j); } }
  for (let i = 0; i < tiles.length; i++) if (!tiles[i].blocked && !seen[i]) Object.assign(tiles[i], { kind: A.void, blocked: true });
  const map = {
    id, seed, name: WATCHER_FIGHT.text.arena, identity: "the eye's own floor", recipe: "watcher-arena", arena: true, watcherPlaced: true, theme: "dream",
    width: W, height: W, tiles, entry: { ...A.entry }, exit: { ...A.entry }, layoutVersion: 1, themePool: 0,
    watcherArena: { version: WATCHER_FIGHT.version, rx: P.rx, ry: P.ry, n: P.n },
    objects: [{ id: "watcher-arena-out", kind: "exit", name: WATCHER_FIGHT.text.out, x: A.entry.x, y: A.entry.y, state: "open", actions: ["exit"], watcherArenaOut: true, lore: WATCHER_FIGHT.text.outLore }],
    enemySpawns: [{ id: `${id}:watcher`, kind: "listener", x: CX, y: CY, boss: true, watcherBoss: true, dungeonRole: "finalBoss" }],
  };
  inlaySigil(map, W, CX, CY, { mosaic: true });
  return map;
}

// ------------------------------------------------------------------------------------------------ tuning
// The Watcher tuned to the Wayfarer, last (game.ts loadArea, over the region's scaling; the Threat Sigil's health is laid on after): see
// `tuning`.
// Step 10: the eye reopened farther out (`n`, the arena's count) is one stage higher (watcher-reopen.ts reopenScale).
export function tuneWatcher(c, save, stats, n = 0) {
  const weapon = save.equipment?.[save.activeWeaponSlot], perHit = Math.max(6, (Number(weapon?.power) || 6) + (Number(stats?.weaponBonus ?? stats?.meleeBonus) || 0)), guard = Math.max(0, Math.min(.95, Number(stats?.damageReduction) || 0));
  const listeners = Math.min(TU.listenerCap, Math.max(0, Math.floor(Number(save?.farArray?.listeners) || 0)));
  const k = reopenScale(n);
  c.maxHp = c.hp = Math.max(1, Math.round((perHit * (TU.hits + TU.perListener * listeners) + TU.level * Math.max(1, Number(save.level) || 1)) * k.health));
  delete c.sigilHp; // the game lays the Threat Sigil's health over this (Game.applyThreatSigil)
  c.damage = Math.max(4, Math.round((Number(save.maxHp) || 60) * TU.share / (1 - guard) * k.damage));
  Object.assign(c, { name: WATCHER_FIGHT.text.name, foundryName: WATCHER_FIGHT.text.name, watcherBoss: true, worldBoss: true, aggro: true, scale: TU.scale, bodyRadius: .5 * TU.scale, noRewards: false, packAttacks: [], packBossAttacks: [] });
  return c;
}

// ------------------------------------------------------------------------------------------------ the phases
export function watcherBands(save) { const B = WATCHER_FIGHT.bands, open = save?.farArray?.ending === "open"; return { eye: B.eye, slash: open ? B.openSlash : B.slash, tools: B.tools }; }
export function watcherPhaseFor(share, save) { const b = watcherBands(save); return share > b.eye ? "lid" : share > b.slash ? "eye" : share > b.tools ? "slash" : "tools"; }
const phaseIndex = (p) => Math.max(0, WATCHER_PHASES.indexOf(p));
// A small deterministic sequence per Watcher (the mirror's way), so a fight plays the same from the same state.
const rand = (F, salt) => { F.seq = (Number(F.seq) || 0) + 1; const n = Math.sin(F.seq * 12.9898 + salt * 78.233) * 43758.5453; return n - Math.floor(n); };
const fresh = () => ({ v: WATCHER_FIGHT.version, phase: "lid", turn: 0, seq: 0, t: 0, near: 0, blinkRest: 0, blink: null, sound: 0, ping: 0,
  fieldsIn: WATCHER_FIGHT.lid.fields.every, fields: [], fallIn: WATCHER_FIGHT.lid.fall.first, fall: null,
  gazeIn: WATCHER_FIGHT.eye.gaze.first, gaze: null, tearsIn: WATCHER_FIGHT.eye.tears.every, frozen: [], throwIn: 0, throwing: false,
  foldIn: WATCHER_FIGHT.slash.fold.first, fold: null, cutIn: WATCHER_FIGHT.slash.cut.first, cut: null,
  reflectIn: WATCHER_FIGHT.tools.reflections.first, reflected: 0 });
// The fight's state on the actor (made once; a state from an older version, or none, starts afresh).
export function watcherFightOf(e) { const F = e.watcherFight; if (F && typeof F === "object" && F.v === WATCHER_FIGHT.version && WATCHER_PHASES.includes(F.phase)) return F; return (e.watcherFight = fresh()); }
// What the renderer darkens while the lid is down: { level, light } (one object per state, reused), or null.
export function watcherDarkness(e, save) {
  if (!e || e.dead) return null; const F = e.watcherFight; if (!F || F.phase !== "lid") return null;
  return save?.farArray?.ending === "close" ? DARK_CLOSED : DARK_OPEN;
}
const DARK_OPEN = f({ level: 1, light: WATCHER_FIGHT.lid.light }), DARK_CLOSED = f({ level: 1, light: WATCHER_FIGHT.lid.closed });

// ------------------------------------------------------------------------------------------------ every frame
// `w`: { dt, now, save, player, enemies, projectiles, open(x, y), hurt(source, amount, { jumpable }), say(text), kit: { tool, spell },
//   reflect(owner, x, y, i, fields) (makes a reflection: game.ts), fold(x, y) (sets the Wayfarer down on the open tile nearest) }.
// Moves itself every frame (the pack AI never runs for it). Allocates only when something is laid.
const C = { x: 0, y: 0 }, P = { x: 0, y: 0 };
const centreOf = (e, o) => { o.x = e.x + .5; o.y = e.y + .45; return o; };
const playerAt = (p, o) => { o.x = p.x + .5; o.y = p.y + .52; return o; };
const d2 = (ax, ay, bx, by) => (ax - bx) * (ax - bx) + (ay - by) * (ay - by);
// Distance squared from (px, py) to the segment (ax, ay)-(bx, by).
function segD2(px, py, ax, ay, bx, by) { const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l)); return d2(px, py, ax + dx * t, ay + dy * t); }
const blow = (e, k) => Math.max(1, Math.round((Number(e.damage) || 10) * k));
const shotsUp = (w, e) => { let n = 0; for (const q of w.projectiles) if (q.watcherShot && !q.dead) n++; return n; };

export function tickWatcher(e, w) {
  const dt = Math.max(0, Number(w.dt) || 0); if (!(dt > 0) || e.dead) return true;
  const F = watcherFightOf(e), X = WATCHER_FIGHT, c = centreOf(e, C), p = playerAt(w.player, P);
  F.t += dt;
  if (F.breath) { F.breath.t = (Number(F.breath.t) || 0) + dt; e.untargetable = false; return true; } // step 9: on its last breath it does nothing at all
  // The phase follows its health; a change holds it shut (untouchable) for `turn`, clears what was laid, and says so.
  const phase = watcherPhaseFor((Number(e.hp) || 0) / (Number(e.maxHp) || 1), w.save);
  if (phaseIndex(phase) > phaseIndex(F.phase)) { F.phase = phase; F.turn = X.turn; F.fields = []; F.fall = null; F.gaze = null; F.fold = null; F.cut = null; F.blink = null; w.say?.(X.text.phase[phase]); }
  if (F.turn > 0) { F.turn = Math.max(0, F.turn - dt); e.untargetable = F.turn > 0; if (F.turn > 0) return true; }
  e.untargetable = false;
  { const fc = e.facing && typeof e.facing === "object" ? e.facing : (e.facing = { x: 0, y: 0 }); fc.x = Math.sign(p.x - c.x) || 0; fc.y = Math.sign(p.y - c.y) || 0; } // turned toward the Wayfarer, in place
  // The blink: too long at its lid, and the lid comes down round it.
  const B = X.blink, near = d2(p.x, p.y, c.x, c.y) <= B.near * B.near;
  F.blinkRest = Math.max(0, F.blinkRest - dt); F.near = near ? F.near + dt : Math.max(0, F.near - dt * 2);
  if (!F.blink && F.near >= B.after && !(F.blinkRest > 0)) { F.blink = { left: B.telegraph, total: B.telegraph }; F.near = 0; }
  if (F.blink && (F.blink.left -= dt) <= 0) { if (d2(p.x, p.y, c.x, c.y) <= B.radius * B.radius) w.hurt(e, blow(e, B.damage), { jumpable: false }); F.blink = null; F.blinkRest = B.rest; }
  if (F.phase === "lid") lidTick(e, w, F, c, p, dt);
  if (F.phase === "eye") eyeTick(e, w, F, c, p, dt, true);
  if (F.phase === "slash") slashTick(e, w, F, c, p, dt, X.slash.cut.every, true);
  if (F.phase === "tools") toolsTick(e, w, F, c, p, dt);
  return true;
}
function lidTick(e, w, F, c, p, dt) {
  const L = WATCHER_FIGHT.lid, K = L.fields;
  if ((F.sound -= dt) <= 0) { F.sound = L.sound; F.ping = (Number(F.ping) || 0) + 1; } // a ring of sound from where it is (drawn)
  if ((F.fieldsIn -= dt) <= 0) {
    F.fieldsIn = K.every;
    for (let i = 0; i < K.count && F.fields.length < WATCHER_FIGHT.caps.fields; i++) {
      const a = rand(F, 1) * Math.PI * 2, r = i === 0 ? 0 : K.spread * (.45 + .55 * rand(F, 2)), x = p.x + Math.cos(a) * r, y = p.y + Math.sin(a) * r;
      if (w.open(x - .5, y - .52)) F.fields.push({ x, y, left: K.arming, total: K.arming });
    }
  }
  for (let i = F.fields.length - 1; i >= 0; i--) { const q = F.fields[i]; if ((q.left -= dt) > 0) continue; if (d2(p.x, p.y, q.x, q.y) <= K.radius * K.radius) w.hurt(e, blow(e, K.damage), { jumpable: false }); F.fields.splice(i, 1); }
  const Fa = L.fall;
  if (!F.fall && (F.fallIn -= dt) <= 0) { F.fallIn = Fa.every; F.fall = { left: Fa.telegraph, total: Fa.telegraph }; }
  if (F.fall && (F.fall.left -= dt) <= 0) { if (d2(p.x, p.y, c.x, c.y) <= Fa.radius * Fa.radius) w.hurt(e, blow(e, Fa.damage), { jumpable: false }); F.fall = null; }
}
// The gaze: it follows where the Wayfarer stands for `track` s (at `follow` tiles a second), holds for `lock`, then cuts along the line.
function gazeTick(e, w, F, c, p, dt, every) {
  const G = WATCHER_FIGHT.eye.gaze;
  if (!F.gaze && (F.gazeIn -= dt) <= 0) { F.gazeIn = every; F.gaze = { x: p.x, y: p.y, track: G.track, lock: G.lock }; }
  const g = F.gaze; if (!g) return;
  if (g.track > 0) { g.track -= dt; const dx = p.x - g.x, dy = p.y - g.y, m2 = dx * dx + dy * dy, step = G.follow * dt; if (m2 <= step * step) { g.x = p.x; g.y = p.y; } else { const m = Math.sqrt(m2); g.x += dx / m * step; g.y += dy / m * step; } return; }
  if ((g.lock -= dt) > 0) return;
  const dx = g.x - c.x, dy = g.y - c.y, m = Math.sqrt(dx * dx + dy * dy) || 1, ex = c.x + dx / m * G.length, ey = c.y + dy / m * G.length, r = G.width / 2 + .3;
  if (segD2(p.x, p.y, c.x, c.y, ex, ey) <= r * r) w.hurt(e, blow(e, G.damage), { jumpable: false });
  F.gaze = null;
}
function tearsTick(e, w, F, c, dt, every) {
  const T = WATCHER_FIGHT.eye.tears; if ((F.tearsIn -= dt) > 0) return; F.tearsIn = every;
  const room = WATCHER_FIGHT.caps.shots - shotsUp(w, e), n = Math.min(T.count, room), a0 = rand(F, 3) * Math.PI * 2;
  for (let i = 0; i < n; i++) { const a = a0 + i * Math.PI * 2 / T.count; w.projectiles.push({ id: `${e.id}:tear:${F.seq}:${i}`, x: c.x + Math.cos(a) * .7, y: c.y + Math.sin(a) * .7, dx: Math.cos(a), dy: Math.sin(a), speed: T.speed, life: T.life, damage: blow(e, T.damage), hostile: true, path: "straight", age: 0, hits: {}, watcherShot: true }); }
}
// The mirror: the Wayfarer's shots that come within `radius` stop in the air round it (at most `max`); after `hold` they come back one
// every `every` s, at `share` of their damage (listener-mirror.ts MIRROR_FORM.freeze, its numbers as they are).
function mirrorTick(e, w, F, c, p, dt) {
  const M = WATCHER_FIGHT.eye.freeze, R2 = M.radius * M.radius;
  if (!F.throwing) for (const q of w.projectiles) {
    if (q.hostile || q.dead || F.frozen.length >= WATCHER_FIGHT.caps.frozen || d2(q.x, q.y, c.x, c.y) > R2) continue;
    q.dead = true; F.frozen.push({ x: q.x, y: q.y, damage: Math.max(1, Number(q.damage) || 1) }); if (!(F.throwIn > 0)) F.throwIn = M.hold;
  }
  if (!F.frozen.length) { F.throwing = false; return; }
  if ((F.throwIn -= dt) > 0) return;
  F.throwing = true; const s = F.frozen.shift(), dx = p.x - s.x, dy = p.y - s.y, m = Math.sqrt(dx * dx + dy * dy) || 1;
  w.projectiles.push({ id: `${e.id}:mirror:${F.seq = (Number(F.seq) || 0) + 1}`, x: s.x, y: s.y, dx: dx / m, dy: dy / m, speed: M.speed, life: M.life, damage: Math.max(1, Math.round(s.damage * M.share)), hostile: true, path: "straight", age: 0, hits: {}, mirrored: true, watcherShot: true });
  F.throwIn = F.frozen.length ? M.every : 0; if (!F.frozen.length) F.throwing = false;
}
function eyeTick(e, w, F, c, p, dt, tears) { mirrorTick(e, w, F, c, p, dt); gazeTick(e, w, F, c, p, dt, WATCHER_FIGHT.eye.gaze.every); if (tears) tearsTick(e, w, F, c, dt, WATCHER_FIGHT.eye.tears.every); }
// The quarter of the floor (x, y) stands in: 0 north-west, 1 north-east, 2 south-west, 3 south-east of the pupil.
export const quarterOf = (x, y) => (x >= CX + .5 ? 1 : 0) + (y >= CY + .5 ? 2 : 0);
function slashTick(e, w, F, c, p, dt, cutEvery, fold) {
  const S = WATCHER_FIGHT.slash;
  if (fold) {
    if (!F.fold && (F.foldIn -= dt) <= 0) { F.foldIn = S.fold.every; F.fold = { q: quarterOf(p.x, p.y), left: S.fold.telegraph, total: S.fold.telegraph }; }
    if (F.fold && (F.fold.left -= dt) <= 0) { // whoever still stands in the marked quarter is folded over to the opposite one, mirrored through the pupil
      if (quarterOf(p.x, p.y) === F.fold.q && w.fold(2 * (CX + .5) - p.x - .5, 2 * (CY + .5) - p.y - .52)) w.say?.(WATCHER_FIGHT.text.fold);
      F.fold = null;
    }
  }
  if (!F.cut && (F.cutIn -= dt) <= 0) { F.cutIn = cutEvery; const a = rand(F, 4) * Math.PI; F.cut = { x: p.x, y: p.y, dx: Math.cos(a), dy: Math.sin(a), left: S.cut.telegraph, total: S.cut.telegraph }; }
  if (F.cut && (F.cut.left -= dt) <= 0) {
    const k = F.cut, L = S.cut.length / 2, r = S.cut.width / 2 + .3;
    if (segD2(p.x, p.y, k.x - k.dx * L, k.y - k.dy * L, k.x + k.dx * L, k.y + k.dy * L) <= r * r) w.hurt(e, blow(e, S.cut.damage), { jumpable: false });
    F.cut = null;
  }
  if (fold) tearsTick(e, w, F, c, dt, S.tears.every);
}
function toolsTick(e, w, F, c, p, dt) {
  const T = WATCHER_FIGHT.tools, R = T.reflections;
  if ((F.reflectIn -= dt) <= 0) {
    F.reflectIn = R.every; let mine = 0; for (const q of w.enemies) if (q.watcherReflection && !q.dead && q.summonedBy === e.id) mine++;
    if (mine < Math.min(R.max, WATCHER_FIGHT.caps.reflections)) {
      const i = (F.reflected = (Number(F.reflected) || 0) + 1), a = rand(F, 5) * Math.PI * 2;
      w.reflect(e, e.x, e.y, i, { hpShare: R.hp, life: R.life, spread: { x: Math.cos(a), y: Math.sin(a), left: R.spread }, packAttacks: ["clawSweep", "longStab", ...(w.kit?.spell ? ["shockwave"] : [])], archer: !!w.kit?.tool && rand(F, 6) < .5, shotIn: R.shotEvery[0] });
    }
  }
  gazeTick(e, w, F, c, p, dt, T.gaze.every); slashTick(e, w, F, c, p, dt, T.cut.every, false); mirrorTick(e, w, F, c, p, dt);
}
// A reflection's own turn (the mirror's reflections, counted down by dt so it resumes exactly). Returns true when it moved itself
// (the pack AI is skipped); otherwise its kit (the sweep, the lance, the shockwave) is the pack AI's.
export function tickWatcherReflection(q, w) {
  const R = WATCHER_FIGHT.tools.reflections, dt = Math.max(0, Number(w.dt) || 0), owner = w.enemies.find((o) => o.id === q.summonedBy);
  if (!owner || owner.dead || (q.life = (Number(q.life) || 0) - dt) <= 0) { q.dead = true; q.faded = true; q.noRewards = true; q.rewarded = true; return true; }
  const s = q.spread; if (s && s.left > 0) { s.left -= dt; const step = R.spreadSpeed * dt, x = q.x + s.x * step, y = q.y + s.y * step; if (w.open(x, y)) { q.x = x; q.y = y; } else s.left = 0; return true; }
  if (q.archer && (q.shotIn = (Number(q.shotIn) || 0) - dt) <= 0) {
    const pc = playerAt(w.player, P), qx = q.x + .5, qy = q.y + .45, dx = pc.x - qx, dy = pc.y - qy, m2 = dx * dx + dy * dy, r0 = R.shotRange[0], r1 = R.shotRange[1];
    if (m2 >= r0 * r0 && m2 <= r1 * r1 && shotsUp(w, owner) < WATCHER_FIGHT.caps.shots) { const m = Math.sqrt(m2) || 1; w.projectiles.push({ id: `${q.id}:shot:${Math.round((Number(q.life) || 0) * 1000)}`, x: qx + dx / m * .4, y: qy + dy / m * .4, dx: dx / m, dy: dy / m, speed: R.shotSpeed, life: R.shotLife, damage: Math.max(1, Math.round((Number(q.baseDamage) || 1) * R.shotDamage)), hostile: true, path: "straight", age: 0, hits: {}, watcherShot: true }); }
    q.shotIn = R.shotEvery[0] + (R.shotEvery[1] - R.shotEvery[0]) * ((hashSeed(`${q.id}:${Math.round(q.life * 10)}`) % 1000) / 1000);
  }
  return false;
}

// ------------------------------------------------------------------------------------------------ the felling: the Lid Comes Down
// What its last breath asks for: "gate" (Touch, not the killing blow) with all four hidden conditions held (watcher-hidden.ts), else
// "lid".
export function watcherLastBreath(save) { return watcherGateAsked(save) ? "gate" : "lid"; }
// A blow that would fell it (game.ts defeatEnemy, before anything is paid): on a journey whose last breath asks for Touch, it is held.
// The first such blow begins the breath (everything it had laid cleared, the lid up); within `grace` of it a blow is held again.
// Returns "begun", "held", or null (it falls: the Lid, or the Touch itself). Leaves it alive at `breath.hp` when held.
export function watcherBreathHold(e, save) {
  if (!e?.watcherBoss || e.watcherTouched || watcherLastBreath(save) !== "gate") return null;
  const F = watcherFightOf(e), B = WATCHER_FIGHT.breath;
  if (F.breath && (Number(F.breath.t) || 0) >= B.grace) return null;
  const begun = !F.breath;
  if (begun) { F.breath = { t: 0 }; F.turn = 0; F.fields = []; F.fall = null; F.gaze = null; F.fold = null; F.cut = null; F.blink = null; F.frozen = []; F.throwing = false; F.throwIn = 0; }
  e.dead = false; e.hp = B.hp; e.untargetable = false; e.hitFlash = 0;
  return begun ? "begun" : "held";
}
// The Touch laid at the pupil while it breathes (game.ts watcherBreath; kept on the arena's objects, so a save resumes it).
export function watcherTouchObject() {
  const B = WATCHER_FIGHT.breath, T = WATCHER_FIGHT.text;
  return { id: "watcher-touch", kind: "watcherTouch", name: T.touchName, x: CX + B.touch.dx, y: CY + B.touch.dy, state: "open", actions: ["touch"], actionLabels: { touch: T.touchLabel }, lore: T.breath };
}
export const watcherBreathing = (e) => !!(e?.watcherBoss && !e.dead && e.watcherFight?.breath);
// The arena first seen: `seen`, its line and The Watcher Seen (once). True the first time.
export function watcherSeen(save) {
  if (!save?.narrative || !begun(save)) return false; const w = ensureWatcher(save); if (w.seen === true) return false;
  w.seen = true; watcherBeat(save, "seen"); return true;
}
// The Watcher felled (the Lid): `felled` up, the ring it fell at, three boons offered; the beats (The Lid Comes Down, then Through
// Your Own Eyes, which waits behind it). Once per eye: false when this eye was already felled. `ring`: sections out, whole.
export function watcherFelled(save, ring, n = watcherFellings(save), ending = "lid") {
  if (!save?.narrative || !begun(save) || watcherFellings(save) > n) return false;
  const w = ensureWatcher(save), count = watcherFellings(save) + 1, offer = watcherBoonOffer(save.seed, count);
  w.felled = count; w.at = [...(Array.isArray(w.at) ? w.at : []), Math.max(0, Math.round(Number(ring) || 0))];
  if (Array.isArray(w.offer) && w.offer.length) w.offers = [...(Array.isArray(w.offers) ? w.offers : []), offer]; else w.offer = offer; // an unchosen boon is kept: this one waits behind it (2026-12-16)
  const gate = ending === "gate"; w.ending = gate ? "gate" : "lid"; // step 9: Through the Gate counts as an eye ended, as the Lid does
  if (gate) { w.ascended = true; w.gates = Math.max(0, Math.floor(Number(w.gates) || 0)) + 1; }
  watcherBeat(save, gate ? "gate" : "felled");
  return true;
}
// Waking at the Refuge (the game moves the Wayfarer, then calls this): `woke`, its line and Through Your Own Eyes (after the felling's).
export function watcherWoke(save) { if (!save?.narrative || watcherFellings(save) < 1) return false; const w = ensureWatcher(save), first = w.woke !== true; w.woke = true; watcherBeat(save, "woke"); return first; }
// One of the three offered, chosen: kept in `boons`, the offer gone. True when chosen.
export function chooseWatcherBoon(save, id) {
  const w = save?.watcher; if (!w || !Array.isArray(w.offer) || !w.offer.includes(id) || !Object.hasOwn(WATCHER_ARC.boons, id)) return false;
  w.boons = [...(Array.isArray(w.boons) ? w.boons : []), id];
  const next = Array.isArray(w.offers) ? w.offers.filter((o) => Array.isArray(o) && o.length) : []; w.offer = next.shift() || []; // the next waiting offer comes up
  if (next.length) w.offers = next; else delete w.offers; return true;
}
