// The Listener's mirror form, reworked (release 369; Tim, 2026-10-23, "Far away wanderer"): "the version that mirrors you...
// shouldn't use like copy magic... spawn multiple versions of himself that run around and attack... not all of them will
// have the same amount of health... they'll die off after a while... he'll have a mirror attack... similar to the
// psychic crystal's... if you're doing projectile attacks... all of the attacks will just freeze in space and get
// collected... around him... he'll freeze up to 10, and then he'll launch up to 10 back at you... in rapid succession...
// they'll be able to use... the tools or... attacks or spells that your character has unlocked... frequently spawning
// these clones... one will just walk in a different direction... up to eight... they like rush towards you all swinging
// their swords... like a phalanx... another where they... use the spells and... get bigger... the smart AI where they
// try and avoid your attacks and... position themselves". The grotesque (walled) form became the Morphling in release 385 (listener-morph.ts).
//
// Version 2 (Tim, 2026-12-29): "if... restore the relays then you get the listener who's... mostly just kind of the kept together
// creature... who does moves that are similar to yours. So he can do like Dodge pops... a combination of some of your attacks... that
// are like the most powerful moves that you do... he makes clones... these clones can be different builds... like swords... the Verge
// Cleaver with different fields, like lava... focus builds, strength, finesse... the clones are weaker and they die quicker... he uses
// the weapons and the tools that are available to the Wayfarer".
//
// The Listener in its open (mirror) form, every frame (tickMirrorListener):
// - Its own kit (MIRROR_FORM.kit), the Wayfarer's strongest moves, each telegraphed: the Dodge Pop (her dodge: a sidestep out of a
//   blow, untouchable while it lasts, then a counter cut), the Fissure (the Verge Cleaver's awakened art: a marked line that erupts
//   and leaves lava), the Lance (the Cinder Pike's: a long marked thrust), Returning Blades (the Fourfold Daggers': four blades out
//   and back) and the Convergence (below three quarters of its health: a dodge, a lance and a fissure in one chain).
// - Reflections step out of it every `spawnEvery` seconds, up to `maxClones`, each walking off its own way for a moment before it
//   fights. Each carries a build rolled from MIRROR_BUILDS (a lean, a weapon, a tool and a field: the Wayfarer's own gear), its own
//   share of the Listener's health (`cloneHp`, weaker than before), a share of its blow, and fades after `cloneLife` seconds.
// - Phalanx: with `phalanx.min` or more reflections, they form a line between it and you, hold, then rush you together.
// - Swell: they grow, hit harder and each cast a shockwave, for a few seconds.
// - Mirror: the Wayfarer's shots that come within `freeze.radius` stop in the air around it (up to `freeze.max`); after
//   `freeze.hold` seconds it throws them back at you, one every `freeze.every` seconds, at `freeze.share` of their damage.
// Exact resume (version 2): every clock is the fight's own (`e.mirror.clock`, counted by the frame's dt, so a pause moves nothing) and
// all of it is kept on the actor and its reflections, so a save made mid-fight resumes exactly (game.ts snapshotArea, loadArea).
// Bounded: at most `maxClones` reflections, `blades.count` blades, `lava.max` lava strips, `freeze.max` held shots. Every choice is
// hashed from the actor's own sequence (no Math.random); no Math.hypot.
import { hashSeed } from "./random.js?v=r1567-d9fe405364f0";

const f = Object.freeze;
export const MIRROR_FORM = {
  version: 2,
  maxClones: 6, spawnEvery: [2.2, 3.4], cloneLife: [12, 18], cloneHp: [.035, .08], cloneDamage: .45, cloneScale: .78, spreadTime: .9, spreadSpeed: 3,
  archerEvery: [1.6, 2.6], archerRange: [2.5, 7.5], shotSpeed: 6.5, shotLife: 1.8, shotDamage: .6,
  phalanx: { min: 4, every: 14, size: 6, distance: 4.5, spacing: 1.1, form: 1.1, rush: 1.1, rushSpeed: 7, hitRange: .9, damage: 1 },
  swell: { every: 17, time: 5, scale: 1.35, damage: 1.4, shockRadius: 2.6, shockDamage: .8 },
  freeze: { radius: 2.2, max: 10, hold: 1.2, every: .12, share: .8, speed: 7.5, life: 2.2 },
  // Its own moves: one every `every` s (never the same twice running; the Convergence only below `convergence.below` of its health and
  // once every `convergence.cooldown` s), by weight. A blow already under way in its plain kit (the pack AI) finishes first.
  kit: { every: [1.4, 2.2], first: 1.4, weights: { fissure: 1.2, lance: 1.2, blades: 1, dodge: .7, convergence: .9 } },
  // The Dodge Pop: when a blow of hers is in the air within `near` tiles (and its cooldown is spent), or as a move, it sidesteps
  // `dist` tiles over `time` s, untouchable while it lasts (her dodge's own frames), then cuts back: an arc of `counter.radius`
  // tiles marked for `counter.telegraph` s.
  dodge: { near: 2.6, cooldown: 3.2, dist: 2.6, time: .22, counter: { telegraph: .42, radius: 1.9, arc: 140, damage: .7, step: 1.6 } }, // `step`: it closes in this far through the counter's mark
  // The Fissure: a line `length` tiles long toward her, marked for `telegraph` s, erupts (`damage`, a heavy blow) and leaves lava
  // along it for `lava.life` s (`lava.damage` each `lava.every` s while she stands in it).
  fissure: { length: 7.5, width: .7, telegraph: .8, damage: 1.3, after: .35, lava: { life: 2.6, damage: .22, every: .5 } },
  // The Lance: a narrow line `length` tiles long, marked for `telegraph` s, then struck at once.
  lance: { length: 8, width: .45, telegraph: .55, damage: 1, after: .3 },
  // Returning Blades: `count` blades fanned over `spread` radians fly `out` tiles and come back to it; each strikes once each way.
  blades: { count: 4, spread: .6, out: 5.5, speed: 9, radius: .42, damage: .45, telegraph: .35 },
  convergence: { below: .75, cooldown: 14, gap: .16 },
  lava: { max: 6, radius: .5 },
};
// The reflections' builds (Tim: "different versions of the builds that are available to the character... roll together... mix and
// match... focus builds, strength, finesse"). A roll takes a lean, then a weapon, a tool and a field from that lean's pools, each by
// hash of the reflection's seed: the same Listener's nth reflection is always the same build. `moves`: the creature moves (monster-pack
// ATTACK_MODULES) that stand in for the weapon's swings and art; the tool is the reflection's own shot pattern (tickReflection); the
// field adds a move and what it leaves when it fades or falls. A lean scales its share of health, its blow, its pace and its size.
// Names are the Wayfarer's own gear (items.ts, lattice-fields.ts). Never stronger than its owner: the shares stay small.
export const MIRROR_BUILDS = f({
  version: 1,
  leans: f({
    might: f({ name: "Might", weight: 1, hp: 1.3, damage: 1.15, speed: .9, scale: 1.06, tools: f(["riftBombard", "carbine", "none"]), fields: f(["pyromancer", "spellblade", "none"]) }),
    finesse: f({ name: "Finesse", weight: 1, hp: .8, damage: .95, speed: 1.25, scale: .94, tools: f(["carbine", "needleCaster", "none"]), fields: f(["chargedAir", "spellblade", "none"]) }),
    focus: f({ name: "Focus", weight: 1, hp: .85, damage: 1.05, speed: 1, scale: 1, tools: f(["lumenSpindle", "needleCaster", "riftBombard"]), fields: f(["pyromancer", "chargedAir", "graveSun"]) }),
  }),
  weapons: f({
    salvageBlade: f({ name: "Salvage Blade", look: "sword", leans: f(["might", "finesse", "focus"]), moves: f(["clawSweep", "longStab"]) }),
    vergeCleaver: f({ name: "Verge Cleaver", look: "cleaver", leans: f(["might"]), moves: f(["heavySweep", "leapSlam"]) }),
    cinderPike: f({ name: "Cinder Pike", look: "pike", leans: f(["might", "finesse"]), moves: f(["poleThrust", "phaseCharge"]) }),
    fourfoldDaggers: f({ name: "Fourfold Daggers", look: "daggers", leans: f(["finesse"]), moves: f(["qbRend", "blinkStrike"]) }),
    ironFists: f({ name: "Iron Fists", look: "fists", leans: f(["might", "finesse"]), moves: f(["qbFlurry", "shockwave"]) }),
    quandrixStaff: f({ name: "Quandrix Staff", look: "staff", leans: f(["focus"]), moves: f(["sigilScatter", "longStab"]) }),
  }),
  // Shot patterns: `rounds` a volley `gap` s apart over `spread` radians, `speed`, `damage` (× the reflection's blow), `homing` turn.
  tools: f({
    none: f({ name: "", rounds: 0 }),
    carbine: f({ name: "Carbine", rounds: 3, gap: .1, spread: 0, speed: 9, life: 1.1, damage: .3, homing: 0 }),
    needleCaster: f({ name: "Needle Caster", rounds: 1, gap: 0, spread: 0, speed: 11, life: 1, damage: .55, homing: 0 }),
    riftBombard: f({ name: "Rift Bombard", rounds: 1, gap: 0, spread: 0, speed: 4.6, life: 2, damage: .8, homing: 0, big: true }),
    lumenSpindle: f({ name: "Lumen Spindle", rounds: 2, gap: .25, spread: .35, speed: 5.2, life: 2, damage: .4, homing: 1.1 }),
  }),
  // `move`: a creature move it adds; `fade`: left where it fades or falls ("lava": a lava strip from the owner's pool; "shock": a
  // jumpable ring); `tint`: its glow; `shots`: × its tool's damage (Charged Air's bigger shots).
  fields: f({
    none: f({ name: "", move: null, fade: null, tint: "#cfc6ff", shots: 1 }),
    pyromancer: f({ name: "Pyromancer", move: "slagPour", fade: "lava", tint: "#ff7a2a", shots: 1 }),
    spellblade: f({ name: "Spellblade", move: "shockwave", fade: "shock", tint: "#8fdcff", shots: 1 }),
    chargedAir: f({ name: "Charged Air", move: null, fade: "shock", tint: "#e2f27a", shots: 1.3 }),
    graveSun: f({ name: "Grave Sun", move: "groundRupture", fade: "lava", tint: "#ffcf5a", shots: 1 }),
  }),
});
const hyp = (x, y) => Math.sqrt(x * x + y * y);
const between = (r, [a, b]) => a + (b - a) * r;
const unitInto = (x, y, out) => { const m = hyp(x, y) || 1; out.x = x / m; out.y = y / m; return out; };
const unit = (x, y) => unitInto(x, y, { x: 0, y: 0 });
// A small deterministic sequence per Listener, so a fight plays the same way from the same state.
const rand = (e, salt) => { const n = Math.sin((e.mirror.seq = (e.mirror.seq || 0) + 1) * 12.9898 + salt * 78.233) * 43758.5453; return n - Math.floor(n); };
const segDist = (px, py, ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l)); return hyp(px - ax - dx * t, py - ay - dy * t); };
export const isMirror = (e) => e?.farArrayBoss === "listener" && !e.dead && (e.listenerPhase || "open") === "open";
export const reflectionsOf = (enemies, e) => enemies.filter((q) => q.mirrorClone && !q.dead && q.summonedBy === e.id);
const countReflections = (enemies, e) => { let n = 0; for (const q of enemies) if (q.mirrorClone && !q.dead && q.summonedBy === e.id) n++; return n; };
// The fight's own clock (ms), on the actor: counted by dt, saved with it.
export const mirrorClock = (e) => Number(e?.mirror?.clock) || 0;

// The build of a reflection seeded `seed` (deterministic): { id, lean, weapon, tool, field, name, moves, archer }.
export function rollMirrorBuild(seed) {
  const B = MIRROR_BUILDS, h = (k) => hashSeed(`${seed}:build:v${B.version}:${k}`), leans = Object.keys(B.leans);
  let total = 0; for (const k of leans) total += B.leans[k].weight; let r = (h("lean") % 10000) / 10000 * total, lean = leans[0];
  for (const k of leans) { r -= B.leans[k].weight; if (r < 0) { lean = k; break; } }
  const L = B.leans[lean], weapons = Object.keys(B.weapons).filter((k) => B.weapons[k].leans.includes(lean));
  const weapon = weapons[h("weapon") % weapons.length], tool = L.tools[h("tool") % L.tools.length], field = L.fields[h("field") % L.fields.length];
  const W = B.weapons[weapon], T = B.tools[tool], F = B.fields[field], moves = [...W.moves]; if (F.move && !moves.includes(F.move)) moves.push(F.move);
  const name = ["A Reflection", W.name, T.name, F.name].filter(Boolean).join(" · ");
  return { id: `${lean}:${weapon}:${tool}:${field}`, lean, weapon, tool, field, name, moves, archer: T.rounds > 0 };
}

function freshState(now) {
  const M = MIRROR_FORM;
  return { v: M.version, clock: now, seq: 0, nextSpawn: now + 1500, nextPhalanx: now + M.phalanx.every * 1000, nextSwell: now + M.swell.every * 1000, frozen: [], fireAt: 0, firing: false, spawned: 0,
    next: now + M.kit.first * 1000, move: null, last: null, t0: 0, mv: null, combo: null, comboAt: 0, convergeAt: 0, dodgeReady: 0, dodging: false,
    blades: Array.from({ length: M.blades.count }, () => ({ on: false, x: 0, y: 0, dx: 0, dy: 0, back: false, gone: 0, hitOut: false, hitBack: false, spin: 0 })),
    lava: Array.from({ length: M.lava.max }, () => ({ on: false, x0: 0, y0: 0, x1: 0, y1: 0, until: 0, hitAt: 0, born: 0 })) };
}
// The mirror state, made (or, from a version-1 save, made afresh) on its first frame.
export function mirrorState(e) { if (!e.mirror || e.mirror.v !== MIRROR_FORM.version || !Array.isArray(e.mirror.lava)) e.mirror = freshState(0); return e.mirror; }
export function layLava(e, x0, y0, x1, y1, life) {
  const st = mirrorState(e), now = st.clock; let q = null, old = null;
  for (const L of st.lava) { if (!L.on || L.until <= now) { q = L; break; } if (!old || L.born < old.born) old = L; }
  q ||= old; Object.assign(q, { on: true, x0, y0, x1, y1, until: now + life * 1000, hitAt: 0, born: now }); return q;
}
const pc = (w, out) => { out.x = w.player.x + .5; out.y = w.player.y + .52; return out; };
const P = { x: 0, y: 0 }, U = { x: 0, y: 0 }, EC = { x: 0, y: 0 };

// `w`: { enemies, projectiles, player, kit, open(x, y), spawn(owner, x, y, i, fields), hurt(source, amount), hurtAs(source, amount, o),
// shock(source, radius, damage), attacking(), cue(name, x, y), dt }. Returns true while one of its own moves holds it (the pack AI waits).
export function tickMirrorListener(e, w) {
  const M = MIRROR_FORM, st = mirrorState(e), now = (st.clock += Math.max(0, Number(w.dt) || 0) * 1000), dmg = (k) => Math.max(1, Math.round((Number(e.damage) || 10) * k));
  pc(w, P); const ec = EC; ec.x = e.x + .5; ec.y = e.y + .45; // module scratch: nothing allocated a frame
  // Reflections step out.
  if (now >= st.nextSpawn && countReflections(w.enemies, e) < M.maxClones) {
    const i = (st.spawned = (st.spawned || 0) + 1), a = rand(e, 1) * Math.PI * 2, build = rollMirrorBuild(`${e.id}:clone:${i}`), L = MIRROR_BUILDS.leans[build.lean];
    w.spawn(e, e.x, e.y, i, { hpShare: between(rand(e, 2), M.cloneHp) * L.hp, lifeUntil: now + between(rand(e, 3), M.cloneLife) * 1000, spread: { x: Math.cos(a), y: Math.sin(a), until: now + M.spreadTime * 1000 },
      packAttacks: build.moves, archer: build.archer, build, damageMul: L.damage, speedMul: L.speed, scaleMul: L.scale, nextShot: now + 1200 });
    st.nextSpawn = now + between(rand(e, 5), M.spawnEvery) * 1000;
  }
  // Fallen or faded reflections leave their field behind (once each).
  for (const c of w.enemies) if (c.mirrorClone && c.dead && !c.fieldLeft && c.summonedBy === e.id) { c.fieldLeft = true; const F = MIRROR_BUILDS.fields[c.mirrorField]; if (F?.fade === "lava") layLava(e, c.x + .2, c.y + .45, c.x + .8, c.y + .45, M.fissure.lava.life); else if (F?.fade === "shock") w.shock(c, 1.6, Math.max(1, Math.round((c.baseDamage || 1) * .6))); }
  // Phalanx: a line between it and you, then all at once.
  if (!st.phalanx && now >= st.nextPhalanx && countReflections(w.enemies, e) >= M.phalanx.min) {
    const mine = reflectionsOf(w.enemies, e), p = w.player, back = unit(e.x - p.x, e.y - p.y), side = { x: -back.y, y: back.x }, line = mine.slice(0, M.phalanx.size), mid = (line.length - 1) / 2;
    line.forEach((c, k) => { const sx = p.x + back.x * M.phalanx.distance + side.x * (k - mid) * M.phalanx.spacing, sy = p.y + back.y * M.phalanx.distance + side.y * (k - mid) * M.phalanx.spacing; c.phalanx = { slot: { x: sx, y: sy }, dir: { x: -back.x, y: -back.y }, hit: false }; });
    st.phalanx = { until: now + (M.phalanx.form + M.phalanx.rush) * 1000, rushAt: now + M.phalanx.form * 1000, ids: line.map((c) => c.id) };
    st.nextPhalanx = now + M.phalanx.every * 1000;
  }
  if (st.phalanx && now >= st.phalanx.until) { for (const c of w.enemies) if (st.phalanx.ids.includes(c.id)) delete c.phalanx; st.phalanx = null; }
  // Swell: bigger, harder, and a shockwave from each.
  if (now >= st.nextSwell && countReflections(w.enemies, e)) {
    for (const c of w.enemies) if (c.mirrorClone && !c.dead && c.summonedBy === e.id) { c.swellUntil = now + M.swell.time * 1000; c.scale = (c.baseScale || c.scale) * M.swell.scale; w.shock(c, M.swell.shockRadius, Math.max(1, Math.round((c.baseDamage || c.damage) * M.swell.shockDamage))); }
    st.nextSwell = now + M.swell.every * 1000;
  }
  // Mirror: your shots stop around it, then come back.
  for (const q of w.projectiles) {
    if (st.firing || q.hostile || q.dead || st.frozen.length >= M.freeze.max || hyp(q.x - (e.x + .5), q.y - (e.y + .45)) > M.freeze.radius) continue;
    q.dead = true; st.frozen.push({ x: q.x, y: q.y, damage: Math.max(1, Number(q.damage) || 1) });
    if (!st.fireAt) st.fireAt = now + M.freeze.hold * 1000;
  }
  if (st.fireAt && now >= st.fireAt && st.frozen.length) { // once it starts throwing, it holds nothing new until all are thrown
    st.firing = true;
    const fz = st.frozen.shift(), d = unit(w.player.x + .5 - fz.x, w.player.y + .52 - fz.y);
    w.projectiles.push({ id: `${e.id}:mirror:${Math.round(now)}:${st.frozen.length}`, x: fz.x, y: fz.y, dx: d.x, dy: d.y, speed: M.freeze.speed, life: M.freeze.life, damage: Math.max(1, Math.round(fz.damage * M.freeze.share)), hostile: true, path: "straight", age: 0, hits: {}, mirrored: true });
    st.fireAt = st.frozen.length ? now + M.freeze.every * 1000 : 0; if (!st.frozen.length) st.firing = false;
  }
  // Lava strips (the Fissure's, a fallen Pyromancer's): chip while she stands in them.
  for (const L of st.lava) { if (!L.on) continue; if (now >= L.until) { L.on = false; continue; }
    if (now >= L.hitAt && segDist(P.x, P.y, L.x0, L.y0, L.x1, L.y1) <= M.lava.radius && w.hurtAs(e, dmg(M.fissure.lava.damage), { src: "listenerLava" })) L.hitAt = now + M.fissure.lava.every * 1000; }
  // Returning blades fly on whatever it is doing.
  tickBlades(e, w, st, now, dmg);
  // Its own moves.
  return tickKit(e, w, st, now, ec, dmg);
}

function tickBlades(e, w, st, now, dmg) {
  const B = MIRROR_FORM.blades, dt = Math.max(0, Number(w.dt) || 0);
  for (const b of st.blades) { if (!b.on) continue; b.spin += dt * 14;
    if (!b.back) { const step = B.speed * dt; b.x += b.dx * step; b.y += b.dy * step; b.gone += step; if (b.gone >= B.out || !w.open(b.x - .5, b.y - .45)) b.back = true; }
    else { const hx = e.x + .5 - b.x, hy = e.y + .45 - b.y, d = hyp(hx, hy); if (d < .5 || e.dead) { b.on = false; continue; } const step = Math.min(d, B.speed * dt); b.x += hx / d * step; b.y += hy / d * step; }
    if (hyp(P.x - b.x, P.y - b.y) <= B.radius + .3) { if (!b.back && !b.hitOut) { b.hitOut = true; w.hurtAs(e, dmg(B.damage), { src: "listenerBlades" }); } else if (b.back && !b.hitBack) { b.hitBack = true; w.hurtAs(e, dmg(B.damage), { src: "listenerBlades" }); } }
  }
}
const KIT_MOVES = ["fissure", "lance", "blades", "dodge", "convergence"];
function startMove(e, w, st, now, move, ec) {
  const M = MIRROR_FORM; st.move = move; st.t0 = now; st.last = move === "dodge" && st.combo ? st.last : move;
  unitInto(P.x - ec.x, P.y - ec.y, U);
  if (move === "fissure") { st.mv = { a: { x: ec.x, y: ec.y }, b: { x: ec.x + U.x * M.fissure.length, y: ec.y + U.y * M.fissure.length }, hitAt: now + M.fissure.telegraph * 1000, hit: false }; w.cue?.("listenerFissure", ec.x, ec.y); }
  if (move === "lance") { st.mv = { a: { x: ec.x, y: ec.y }, b: { x: ec.x + U.x * M.lance.length, y: ec.y + U.y * M.lance.length }, hitAt: now + M.lance.telegraph * 1000, hit: false }; w.cue?.("listenerLance", ec.x, ec.y); }
  if (move === "blades") { st.mv = { throwAt: now + M.blades.telegraph * 1000, thrown: false, aim: Math.atan2(U.y, U.x) }; }
  if (move === "dodge") { const side = rand(e, 11) < .5 ? -1 : 1, dx = -U.y * side, dy = U.x * side; let dist = M.dodge.dist; while (dist > .4 && !w.open(e.x + dx * dist, e.y + dy * dist)) dist -= .4;
    st.mv = { from: { x: e.x, y: e.y }, to: { x: e.x + dx * dist, y: e.y + dy * dist }, landAt: now + M.dodge.time * 1000, cutAt: now + (M.dodge.time + M.dodge.counter.telegraph) * 1000, cut: false, aim: { x: 0, y: 0 } };
    st.dodging = true; e.untargetable = true; e.mirrorDodge = true; st.dodgeReady = now + M.dodge.cooldown * 1000; w.cue?.("listenerDodge", ec.x, ec.y); }
}
function endMove(e, st, now, gap = null) {
  const M = MIRROR_FORM; if (st.dodging) { st.dodging = false; e.untargetable = false; e.mirrorDodge = false; }
  st.move = null; st.mv = null;
  if (st.combo && st.combo.length) { st.comboAt = now + M.convergence.gap * 1000; return false; }
  st.combo = null; st.next = now + (gap ?? between(rand(e, 7), M.kit.every)) * 1000; return false;
}
function tickKit(e, w, st, now, ec, dmg) {
  const M = MIRROR_FORM;
  if (!st.move) {
    // the Convergence's next link
    if (st.combo && st.combo.length && now >= st.comboAt) startMove(e, w, st, now, st.combo.shift(), ec);
    // her blow in the air close by: pop out of it
    else if (!st.combo && now >= st.dodgeReady && w.attacking?.() && hyp(P.x - ec.x, P.y - ec.y) <= M.dodge.near && !e.pack?.attack) startMove(e, w, st, now, "dodge", ec);
    else if (!st.combo && now >= st.next && !e.pack?.attack) {
      const share = (Number(e.hp) || 0) / Math.max(1, Number(e.maxHp) || 1), W = M.kit.weights; let total = 0;
      for (const m of KIT_MOVES) if (m !== st.last && !(m === "convergence" && (share > M.convergence.below || now < st.convergeAt))) total += W[m];
      let r = rand(e, 9) * total, pick = "lance";
      for (const m of KIT_MOVES) { if (m === st.last || m === "convergence" && (share > M.convergence.below || now < st.convergeAt)) continue; r -= W[m]; if (r < 0) { pick = m; break; } }
      if (pick === "convergence") { st.combo = ["lance", "fissure"]; st.convergeAt = now + M.convergence.cooldown * 1000; st.last = "convergence"; startMove(e, w, st, now, "dodge", ec); w.cue?.("listenerConverge", ec.x, ec.y); }
      else startMove(e, w, st, now, pick, ec);
    }
    if (!st.move) return false;
  }
  const mv = st.mv;
  switch (st.move) {
    case "fissure": case "lance": { const R = st.move === "fissure" ? M.fissure : M.lance;
      if (!mv.hit && now >= mv.hitAt) { mv.hit = true;
        if (segDist(P.x, P.y, mv.a.x, mv.a.y, mv.b.x, mv.b.y) <= R.width / 2 + .3) w.hurtAs(e, dmg(R.damage), { src: st.move === "fissure" ? "listenerFissure" : "listenerLance" });
        if (st.move === "fissure") { layLava(e, mv.a.x, mv.a.y, mv.b.x, mv.b.y, M.fissure.lava.life); w.shake?.(.12, .2); } w.cue?.(st.move === "fissure" ? "listenerErupt" : "listenerThrust", mv.b.x, mv.b.y); }
      if (now >= mv.hitAt + R.after * 1000) return endMove(e, st, now);
      return true; }
    case "blades": { if (!mv.thrown && now >= mv.throwAt) { mv.thrown = true; const B = M.blades;
        for (let i = 0; i < B.count; i++) { const b = st.blades[i], a = mv.aim + (i - (B.count - 1) / 2) * B.spread / Math.max(1, B.count - 1); Object.assign(b, { on: true, x: ec.x, y: ec.y, dx: Math.cos(a), dy: Math.sin(a), back: false, gone: 0, hitOut: false, hitBack: false, spin: 0 }); }
        w.cue?.("listenerBlades", ec.x, ec.y); return endMove(e, st, now); }
      return true; }
    case "dodge": { const k = Math.min(1, (now - st.t0) / (M.dodge.time * 1000)), x = mv.from.x + (mv.to.x - mv.from.x) * k, y = mv.from.y + (mv.to.y - mv.from.y) * k; if (st.dodging && w.open(x, y)) { e.x = x; e.y = y; }
      if (now >= mv.landAt && st.dodging) { st.dodging = false; e.untargetable = false; e.mirrorDodge = false; unitInto(P.x - (e.x + .5), P.y - (e.y + .45), U); mv.aim.x = U.x; mv.aim.y = U.y; e.facing = { x: U.x, y: U.y }; }
      if (st.combo && now >= mv.landAt) return endMove(e, st, now); // in the Convergence, the dodge leads straight into the lance
      if (!mv.cut && now >= mv.landAt) { const C = M.dodge.counter, dx = P.x - (e.x + .5), dy = P.y - (e.y + .45), d = hyp(dx, dy), step = Math.min(Math.max(0, d - 1), C.step / C.telegraph * (Number(w.dt) || 0)); // stepping in through the mark
        if (step > 0 && d > 0) { const x = e.x + dx / d * step, y = e.y + dy / d * step; if (w.open(x, y)) { e.x = x; e.y = y; } } }
      if (!mv.cut && now >= mv.cutAt) { mv.cut = true; const C = M.dodge.counter, dx = P.x - (e.x + .5), dy = P.y - (e.y + .45), d = hyp(dx, dy);
        if (d <= C.radius + .3 && (d < .3 || (dx * mv.aim.x + dy * mv.aim.y) / d >= Math.cos(C.arc * Math.PI / 360))) w.hurtAs(e, dmg(C.damage), { src: "listenerCounter" }); w.cue?.("listenerCut", e.x + .5, e.y + .45); }
      if (now >= mv.cutAt + 250) return endMove(e, st, now);
      return true; }
  }
  return endMove(e, st, now);
}

// A reflection's own turn. Returns true when it moved itself this frame (the pack AI is skipped). Its clock is its owner's.
export function tickReflection(c, w) {
  const M = MIRROR_FORM, owner = w.enemies.find((q) => q.id === c.summonedBy), now = mirrorClock(owner);
  if (!owner || owner.dead || now >= c.lifeUntil) { c.dead = true; c.faded = true; return true; }
  if (c.swellUntil && now >= c.swellUntil) { c.scale = c.baseScale; delete c.swellUntil; }
  if (c.swellUntil) c.damage = Math.round(c.baseDamage * M.swell.damage); else c.damage = c.baseDamage;
  if (c.spread && now < c.spread.until) { const step = M.spreadSpeed * w.dt, x = c.x + c.spread.x * step, y = c.y + c.spread.y * step; if (w.open(x, y)) { c.x = x; c.y = y; } else c.spread.until = 0; return true; }
  if (c.phalanx) {
    const st = owner.mirror?.phalanx, p = w.player;
    if (!st) { delete c.phalanx; return false; }
    if (now < st.rushAt) { const s = c.phalanx.slot, dx = s.x - c.x, dy = s.y - c.y, d = hyp(dx, dy), step = Math.min(d, M.phalanx.rushSpeed * w.dt); if (d > .05) { const x = c.x + dx / d * step, y = c.y + dy / d * step; if (w.open(x, y)) { c.x = x; c.y = y; } } c.facing = c.phalanx.dir; return true; }
    const step = M.phalanx.rushSpeed * w.dt, x = c.x + c.phalanx.dir.x * step, y = c.y + c.phalanx.dir.y * step;
    if (w.open(x, y)) { c.x = x; c.y = y; }
    if (!c.phalanx.hit && hyp(p.x - c.x, p.y - c.y) <= M.phalanx.hitRange) { c.phalanx.hit = true; w.hurt(c, Math.max(1, Math.round(c.damage * M.phalanx.damage))); }
    return true;
  }
  if (c.archer) { // its build's tool (MIRROR_BUILDS.tools), mirrored
    const T = MIRROR_BUILDS.tools[c.mirrorTool] || MIRROR_BUILDS.tools.needleCaster, F = MIRROR_BUILDS.fields[c.mirrorField] || MIRROR_BUILDS.fields.none;
    if (c.volley > 0 && now >= (c.volleyAt || 0)) { c.volley--; c.volleyAt = now + T.gap * 1000; fireShot(c, w, T, F, now, T.rounds - c.volley); }
    else if (!(c.volley > 0) && now >= (c.nextShot || 0)) {
      const p = w.player, dx = p.x + .5 - (c.x + .5), dy = p.y + .52 - (c.y + .45), d = hyp(dx, dy);
      if (d >= M.archerRange[0] && d <= M.archerRange[1]) { c.volley = Math.max(0, T.rounds - 1); c.volleyAt = now + T.gap * 1000; fireShot(c, w, T, F, now, 0); }
      c.nextShot = now + between(((c.seed = (c.seed || 7) * 16807 % 2147483647) % 1000) / 1000, M.archerEvery) * 1000;
    }
  }
  return false;
}
function fireShot(c, w, T, F, now, k) {
  const p = w.player, dx = p.x + .5 - (c.x + .5), dy = p.y + .52 - (c.y + .45), u = unit(dx, dy), off = T.spread ? (k % 2 ? 1 : -1) * T.spread / 2 : 0, a = Math.atan2(u.y, u.x) + off;
  w.projectiles.push({ id: `${c.id}:shot:${Math.round(now)}:${k}`, x: c.x + .5 + u.x * .4, y: c.y + .45 + u.y * .4, dx: Math.cos(a), dy: Math.sin(a), speed: T.speed, life: T.life, damage: Math.max(1, Math.round(c.baseDamage * T.damage * F.shots)), hostile: true, path: "straight", age: 0, hits: {},
    ...(T.homing ? { homingTurnRate: T.homing, homingUntil: .9 } : {}), mirrorShot: c.mirrorTool, ...(T.big ? { radius: .4 } : {}) });
  w.cue?.("listenerShot", c.x + .5, c.y + .45);
}
