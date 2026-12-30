// The Blood Bus (Tim, 2026-12-30): its rolls, its route across sections, the run-over, its climb, water, chasm and wander, the
// blood empowerment, the death bursts' bleed, blood gems and their quench, save and exact resume, and its budgets.
import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { freshSave, migrateSave } from "../src/types.ts";
import { Game } from "../src/game.ts";
import { createLabFixture, BLOOD_BUS_LAB, scenariosForLab } from "../src/proving-ground-labs.ts";
import { BLOOD_BUS, BLOOD_EMPOWER, BLOOD_GEM, SECTION, ensureBloodBus, bloodBusRoll, bloodBusBegin, bloodBusStep, planSection, wanderLegs, wanderPoint, sectionOf, underCab, bloodGemDrops, bloodQuench, bridgeLane } from "../src/blood-bus.ts";
import { bloodBusView, bloodBusDealt, bloodWaterShare, bloodBusTick } from "../src/blood-bus-hooks.ts";
import { BLOOD_BUS_TRIANGLES, bloodBusTriangles, bloodBusCloseFrame, writeBloodBusModel, bloodBusCloseState } from "../src/blood-bus-view.ts";
import { BEAST_SLOT } from "../src/close-view-beast-rig.ts";
import { BLEED } from "../src/bleed.ts";
import { bladeState } from "../src/trephining-blade.ts";
import { beastRun, mireUnder } from "../src/beast-passive-run.ts";

const idle = { state: { x: 0, y: 0 }, consume: () => false, held: () => false };
const lab = (scenario) => createLabFixture({ lab: "test-tile", scenario });
function run(g, frames, each = null, dt = .05) { let t = g._bbT || 1000; for (let i = 0; i < frames; i++) { t += dt * 1000; g.update(dt, idle, t); if (each && each(i, t) === false) break; } g._bbT = t; return t; }
const blankMap = () => ({ width: 32, height: 32, tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: "grass", elev: 0 })) });

test("the save record: fresh journeys have one, junk is cleaned, unknown fields are kept", () => {
  const s: any = freshSave(); assert.deepEqual({ v: s.bloodBus.v, pass: s.bloodBus.pass, bus: s.bloodBus.bus, stain: s.bloodBus.stain }, { v: 1, pass: 0, bus: null, stain: null });
  const old: any = freshSave(); delete old.bloodBus; const m: any = migrateSave(JSON.parse(JSON.stringify(old))); assert.equal(m.bloodBus.v, 1, "a journey from before gets one at schema 14"); assert.equal(m.version, 14);
  const raw: any = { ...freshSave(), bloodBus: { v: 1, pass: "x", cooldown: -4, keep: "me", bus: { gx: 1, gy: 2, hx: 0, hy: 0 }, stain: { rx: 1.5 } } };
  const b = ensureBloodBus(raw); assert.equal(b.pass, 0); assert.equal(b.cooldown, 0); assert.equal(b.keep, "me"); assert.equal(b.bus, null, "a bus with no heading is dropped"); assert.equal(b.stain, null);
});

test("spawn: seeded per seed, pass and section, only on ground entered for the first time, rare, with its cooldown", () => {
  const map = blankMap(), rate = (seed) => { const s: any = freshSave(); s.seed = seed; ensureBloodBus(s); let n = 0; for (let i = 0; i < 6000; i++) { const rx = 10 + (i % 80), ry = -40 + Math.floor(i / 80); if (bloodBusRoll(s, map, rx, ry, true)) { n++; s.bloodBus.bus = null; } } return { n, pass: s.bloodBus.pass, seen: s.bloodBus.seen }; };
  const a = rate("BUS-A"), b = rate("BUS-A"); assert.deepEqual(a, b, "the same seed: the same buses");
  // 6000 fresh sections, each spawn followed by `cooldown` sections without a roll
  const expected = 6000 / (1 / BLOOD_BUS.chance + BLOOD_BUS.cooldown); assert.ok(a.n > expected * .5 && a.n < expected * 1.6, `about ${expected.toFixed(0)} buses in 6000 new sections (got ${a.n})`);
  const s: any = freshSave(); s.seed = "BUS-A"; ensureBloodBus(s); for (let i = 0; i < 6000; i++) assert.equal(bloodBusRoll(s, map, 10 + (i % 80), -40 + Math.floor(i / 80), false), null, "never on ground already explored");
  const near: any = freshSave(); near.seed = "BUS-A"; for (let i = 0; i < 2000; i++) assert.equal(bloodBusRoll(near, map, i % 3, 0, true), null, "never inside the minimum ring");
  const town: any = freshSave(); town.seed = "BUS-A"; for (let i = 0; i < 2000; i++) assert.equal(bloodBusRoll(town, { ...map, settlement: true }, 20 + i, 20, true), null, "never in a settlement");
});

test("a loaded journey's sections generate exactly as before: the bus writes no tile and an explored section never rolls", () => {
  const s: any = freshSave(); s.seed = "BUS-MAP"; s.explored = { "0,0": true }; const g: any = new Game(s, 0); const before = JSON.stringify(g.map.tiles);
  bloodBusBegin(s, 0, 0, { side: "west", lane: 12, straight: true, sections: 1 }); g.player.invulnerableUntil = 1e15; run(g, 1600, () => !!s.bloodBus.bus);
  assert.equal(JSON.stringify(g.map.tiles), before, "the bus never changes the section's ground"); assert.equal(s.bloodBus.pass, 1);
  const again: any = new Game(migrateSave(JSON.parse(JSON.stringify(g.exportSnapshot(g._bbT)))), g._bbT); assert.equal(again.save.bloodBus.bus, null, "an explored section loaded again brings no bus");
});

test("it crosses sections in a straight line, section to section, and is gone after its sections", () => {
  const s: any = freshSave(); s.seed = "BUS-LINE"; ensureBloodBus(s); const bus = bloodBusBegin(s, 30, 40, { side: "west", lane: 9, straight: true, sections: 4 });
  const y0 = bus.gy, seen = new Set(); let x = bus.gx, steps = 0; while (s.bloodBus.bus && steps++ < 40000) { const st = bloodBusStep(s, .05); if (!s.bloodBus.bus) break; assert.ok(Math.abs(s.bloodBus.bus.gy - y0) < 1e-9, "its lane holds"); assert.ok(s.bloodBus.bus.gx >= x - 1e-9, "always east"); x = s.bloodBus.bus.gx; seen.add(sectionOf(x)); if (st.crossed) assert.ok(st.entered); }
  assert.deepEqual([...seen].sort((a, b) => a - b), [29, 30, 31, 32, 33], "from the edge beyond, through its own and three more"); assert.equal(s.bloodBus.bus, null); assert.equal(s.bloodBus.pass, 1);
  // a section takes it about 32 / drive speed seconds: slower than a walk (2.4), so it can be chased
  assert.ok(BLOOD_BUS.speed.drive < 2.4 && BLOOD_BUS.speed.wander < BLOOD_BUS.speed.drive);
});

test("wander: seeded, deterministic, pauses before each turn, then leaves the section on its heading", () => {
  const s: any = freshSave(); s.seed = "BUS-WANDER"; ensureBloodBus(s);
  let rx = 0; while (wanderLegs(s, rx, 5) === 0) rx++; const legs = wanderLegs(s, rx, 5); assert.ok(legs >= 2 && legs <= 3);
  const trace = () => { const t: any = freshSave(); t.seed = "BUS-WANDER"; ensureBloodBus(t); bloodBusBegin(t, rx, 5, { side: "north", lane: 10, sections: 2, back: 3 }); const out = []; let pauses = 0, left = false, was = 0, steps = 0;
    while (t.bloodBus.bus && steps++ < 20000) { const b = t.bloodBus.bus; if (b.wait > 0 && was === 0) pauses++; was = b.wait; const st = bloodBusStep(t, .05); if (steps % 50 === 0 && t.bloodBus.bus) out.push(+t.bloodBus.bus.gx.toFixed(4), +t.bloodBus.bus.gy.toFixed(4)); if (st.crossed && st.entered === `${rx},6`) { left = true; break; } }
    return { out, pauses, left }; };
  const a = trace(), b = trace(); assert.deepEqual(a, b, "the same wander twice"); assert.equal(a.pauses, legs, "a pause (its horn) at each turn"); assert.ok(a.left, "and then it leaves the section southward");
  const W = { x: 0, y: 0 }; wanderPoint(s, rx, 5, 0, W); assert.ok(W.x >= BLOOD_BUS.wander.margin && W.x <= SECTION - BLOOD_BUS.wander.margin);
});

test("the run-over: standing in its lane is an instant kill (the game's own death); a near miss beside it is not", () => {
  // the rule
  assert.ok(underCab(10.3, 5, 10, 5, 0)); assert.ok(!underCab(10, 5 + BLOOD_BUS.kill.half + .05, 10, 5, 0)); assert.ok(!underCab(12, 5, 10, 5, 0), "nothing ahead of the bumper");
  // in the game: the Standard Test Tile, the bus from the west on lane 21
  const hit: any = lab("blood-bus-empowered"); hit.game.enemies = []; hit.game.player.x = 14; hit.game.player.y = 21 - .75 + .0; let dead = false;
  const hp0 = hit.game.player.hp; run(hit.game, 700, () => { if (hit.game.bloodBusKill) { dead = true; return false; } });
  assert.ok(dead, "run down"); assert.ok(hp0 > 0); assert.equal(hit.game.bloodBusKill, 1); assert.ok(hit.game.fallen || hit.game.player.hp <= 0 || hit.game.rx !== 0 || hit.game.ry !== -1 || /Felled|Blood Bus/.test(hit.game.message), "the game's own death and recovery");
  const miss: any = lab("blood-bus-empowered"); miss.game.enemies = []; miss.game.player.x = 14; miss.game.player.y = 21 - .75 + 1.5; const hp = miss.game.player.hp; let passed = false;
  run(miss.game, 900, () => { if (miss.save.bloodBus.bus && miss.save.bloodBus.bus.gx > 18) passed = true; });
  assert.ok(passed, "it went by"); assert.equal(miss.game.player.hp, hp, "a step and a half to the side: untouched"); assert.ok(!miss.game.bloodBusKill);
  // a dodge through its bumper is a dodge
  const dodge: any = lab("blood-bus-empowered"); dodge.game.enemies = []; dodge.game.player.x = 14; dodge.game.player.y = 20.25; dodge.game.player.invulnerableUntil = 1e15; run(dodge.game, 700); assert.ok(dodge.game.player.hp > 0);
});

test("climbing: over the plateau one continuous body inches like an inchworm (reaches out, draws in with an arch), then is a bus again", () => {
  const f: any = lab("blood-bus"); f.game.player.invulnerableUntil = 1e15; let maxClimb = 0, maxSpan = 0, minLen = Infinity, maxLen = 0, maxArch = 0, maxGap = 0, flatLen = Infinity, flatArch = 1, onPlateau = false;
  const N = BLOOD_BUS.body.stations, L0 = BLOOD_BUS.body.length;
  run(f.game, 900, () => { const R = bloodBusView(f.game), b = f.save.bloodBus.bus; if (!b) return false; const lx = b.gx;
    for (let i = 0; i + 1 < N; i++) maxGap = Math.max(maxGap, Math.hypot(R.st[i * 4] - R.st[i * 4 + 4], R.st[i * 4 + 1] - R.st[i * 4 + 5]) - R.len / (N - 1));
    if (lx > 25 && lx < 29) { onPlateau = true; maxClimb = Math.max(maxClimb, R.climb); if (R.climb > .8) { maxSpan = Math.max(maxSpan, R.span); minLen = Math.min(minLen, R.len); maxLen = Math.max(maxLen, R.len); for (let i = 0; i < N; i++) maxArch = Math.max(maxArch, R.arch[i]); } }
    if (lx > 4 && lx < 12 && R.climb < .02) { flatLen = Math.min(flatLen, Math.abs(R.len - L0)); flatArch = Math.min(flatArch, Math.max(...R.arch)); } });
  assert.ok(onPlateau); assert.ok(maxClimb > .8, `inching over the plateau (${maxClimb.toFixed(2)})`);
  assert.ok(maxSpan > L0 * 1.35, `its body stretches (${maxSpan.toFixed(2)} against ${L0})`); assert.ok(maxLen > maxSpan * .95 && minLen < maxSpan * .8, `it reaches out (${maxLen.toFixed(2)}) and draws in (${minLen.toFixed(2)})`);
  assert.ok(maxArch > .4, `the arch (${maxArch.toFixed(2)} tiles)`); assert.ok(maxGap < .02, "one body: its stations evenly along it, never parted");
  assert.ok(flatLen < .05 && flatArch < .05, `a rigid bus on the flat (${flatLen}, ${flatArch})`);
});

test("water: it drives over the pond, leaves a red wake, and the water reddens from the side it came in, then fades", () => {
  const f: any = lab("blood-bus"); f.game.player.invulnerableUntil = 1e15; let onWater = false, wake = 0, mid = -1;
  run(f.game, 900, () => { const R = bloodBusView(f.game); if (R.terrain === 1) onWater = true; wake = Math.max(wake, R.nWake); const b = f.save.bloodBus.bus; if (b && b.gx > 17 && mid < 0) mid = bloodWaterShare(f.save, 19, 4, f.save.playSeconds); if (!b) return false; }); run(f.game, 3);
  assert.ok(onWater, "over the water"); assert.ok(wake >= 3, `a wake (${wake})`);
  const ps = f.save.playSeconds, west = bloodWaterShare(f.save, 15, 4, ps), east = bloodWaterShare(f.save, 19, 4, ps);
  assert.ok(west > .9, `the near side is red (${west.toFixed(2)})`); assert.ok(east >= mid, "the red spreads east, the way it came"); assert.equal(bloodWaterShare(f.save, 2, 2, ps) > 0, true, "the stain is a share by distance, any tile");
  const S = f.save.bloodBus.stain; assert.ok(S && S.left >= 0, "it has left");
  assert.equal(bloodWaterShare(f.save, 15, 4, S.left + BLOOD_BUS.water.linger + BLOOD_BUS.water.fade + 1), 0, "faded after its linger");
});

test("the chasm: a bridge near the lane is taken; with none, insect wings unfold and it hops over, never running anyone down in the air", () => {
  const br: any = lab("blood-bus-bridge"); br.game.player.invulnerableUntil = 1e15; let maxW = 0, xs = new Set();
  run(br.game, 900, () => { const b = br.save.bloodBus.bus; if (!b) return false; const ly = b.gy + SECTION; maxW = Math.max(maxW, bloodBusView(br.game).wings); if (ly > 15.5 && ly < 18.5) xs.add(b.gx.toFixed(2)); });
  assert.ok(maxW < .2, "no wings: it took the bridge"); assert.deepEqual([...xs], ["28.50"], "across the bridge's lane");
  assert.deepEqual(bridgeLane(br.game.map, 26.5, 2, 0, 1), [28.5, 14.5, 28.5, 19], "the detour: the nearest ground lane across");
  const wg: any = lab("blood-bus-chasm"); wg.game.player.invulnerableUntil = 1e15; let wmax = 0, overChasmWing = 1;
  run(wg.game, 900, () => { const b = wg.save.bloodBus.bus; if (!b) return false; const R = bloodBusView(wg.game), ly = b.gy + SECTION; wmax = Math.max(wmax, R.wings); if (ly > 16.2 && ly < 17.8) overChasmWing = Math.min(overChasmWing, R.wings); });
  assert.ok(wmax > .9, "the wings unfold"); assert.ok(overChasmWing > .5, "over the chasm it is on its wings");
  assert.equal(bridgeLane(wg.game.map, 26.5, 2, 0, 1), null, "no bridge within reach");
  const R = bloodBusView(wg.game); assert.ok(R.wings < .5, "and they fold away after");
});

test("empowerment applies only while it is in the section: harder blows, a shield, heals; then it is gone", () => {
  const f: any = lab("blood-bus-empowered"), g = f.game; g.player.invulnerableUntil = 1e15; g.player.x = 14; g.player.y = 12;
  const foes = g.enemies.filter((e) => !e.dead); assert.ok(foes.length >= 3);
  run(g, 10); assert.ok(foes.every((e) => !e.bloodEmpowered), "not before it comes in"); assert.equal(bloodBusDealt(foes[0]), 1);
  run(g, 400, () => !bloodBusView(g).here); run(g, 3); assert.ok(bloodBusView(g).here);
  const e = foes[0]; assert.ok(e.bloodEmpowered && e.bloodShield > 0 && e.bloodShield === Math.round(e.maxHp * BLOOD_EMPOWER.shield)); assert.equal(bloodBusDealt(e), BLOOD_EMPOWER.dealt);
  const hp = e.hp, shield = e.bloodShield; e.hp -= Math.floor(shield / 2); run(g, 1); assert.equal(e.hp, hp, "the shield soaks the blow"); assert.equal(e.bloodShield, shield - Math.floor(shield / 2));
  e.hp = Math.floor(e.maxHp / 2); e._bloodHp = e.hp; e.bloodShield = 0; const low = e.hp; run(g, Math.ceil(BLOOD_EMPOWER.heal.every / .05) + 2); assert.ok(e.hp > low, "a heal");
  assert.ok(bloodBusView(g).empowered >= 3);
  run(g, 900, () => !!f.save.bloodBus.bus); run(g, 2);
  assert.ok(foes.every((q) => !q.bloodEmpowered && !(q.bloodShield > 0)), "gone with it"); assert.equal(bloodBusDealt(e), 1);
  // the multiplier lands in packHurt
  const s2: any = lab("blood-bus-empowered"), g2 = s2.game, a = g2.enemies[0]; g2.player.invulnerableUntil = 0; const base = g2.player.hp; g2.packHurt(a, 10, {}, 5000); const plain = base - g2.player.hp;
  g2.player.hp = base; g2.player.invulnerableUntil = 0; a.bloodEmpowered = 1; g2.packHurt(a, 10, {}, 9000); const strong = base - g2.player.hp; assert.ok(strong > plain, `empowered ${strong} against ${plain}`);
});

test("eruptions are marked under her, then burst; an empowered foe's death bursts and makes her bleed", () => {
  const f: any = lab("blood-bus-empowered"), g = f.game; g.player.x = 14; g.player.y = 12; g.player.invulnerableUntil = 1e15;
  run(g, 400, () => !bloodBusView(g).here); run(g, 2);
  let marked = false; run(g, 200, () => { if (bloodBusView(g).erupt.some((q) => q.on && !q.burst)) { marked = true; return false; } }); assert.ok(marked, "an eruption marked under her");
  assert.ok(bloodBusView(g).erupt.filter((q) => q.on).length <= BLOOD_EMPOWER.erupt.max);
  const e = g.enemies.find((q) => q.bloodEmpowered && !q.dead); e.x = g.player.x + .6; e.y = g.player.y; g.player.invulnerableUntil = 0; for (const q of bloodBusView(g).erupt) q.on = false;
  const hp = g.player.hp; e.hp = 0; e.dead = true; g.defeatEnemy(e); assert.ok(!f.save.bleed.left);
  run(g, Math.ceil(BLOOD_EMPOWER.burst.fuse / .05) + 3); assert.ok(f.save.bleed.left > 0, "bleeding"); assert.ok(g.player.hp < hp, "the burst hurt");
  assert.ok(bloodBusView(g).bursts.filter((q) => q.on).length <= BLOOD_EMPOWER.burst.max); assert.equal(BLEED.seconds, 20, "the one bleed (bleed.ts)");
});

test("blood gems: seeded drops from empowered kills, capped a pass; Sela quenches them into spheres", () => {
  const s: any = freshSave(); s.seed = "BUS-GEM"; ensureBloodBus(s); bloodBusBegin(s, 8, 8, {}); const drops = []; for (let i = 0; i < 40; i++) drops.push(bloodGemDrops(s, `foe:${i}`));
  const t: any = freshSave(); t.seed = "BUS-GEM"; ensureBloodBus(t); bloodBusBegin(t, 8, 8, {}); const again = []; for (let i = 0; i < 40; i++) again.push(bloodGemDrops(t, `foe:${i}`));
  assert.deepEqual(drops, again); assert.equal(s.materials.bloodGem, BLOOD_EMPOWER.gem.cap, "at most the cap a pass"); assert.equal(s.bloodBus.bus.gems, BLOOD_EMPOWER.gem.cap);
  const sw = s.materials.weaponSphere || 0, sa = s.materials.armorSphere || 0; const r = bloodQuench(s); assert.ok(r.ok); assert.equal(s.materials.bloodGem, BLOOD_EMPOWER.gem.cap - BLOOD_GEM.quench.gems);
  assert.equal(s.materials.weaponSphere, sw + 1); assert.equal(s.materials.armorSphere, sa + 1); s.materials.bloodGem = 1; assert.equal(bloodQuench(s).ok, false); assert.equal(s.materials.bloodGem, 1);
  // in play: a felled empowered foe pays through the game's own reward (rewarded), once
  const f: any = lab("blood-bus-empowered"), g = f.game; g.player.invulnerableUntil = 1e15; g.player.x = 14; g.player.y = 12; run(g, 400, () => !bloodBusView(g).here); run(g, 2);
  for (const e of g.enemies.filter((q) => q.bloodEmpowered)) { e.hp = 0; e.dead = true; g.defeatEnemy(e); } run(g, 2);
  const n = f.save.materials.bloodGem || 0; assert.ok(n <= BLOOD_EMPOWER.gem.cap); run(g, 30); assert.equal(f.save.materials.bloodGem || 0, n, "each pays once");
});

test("save and exact resume: the bus's place, heading, plan and pause survive; resumed it drives on exactly as it would have", () => {
  const f: any = lab("blood-bus"), g = f.game; g.player.invulnerableUntil = 1e15; run(g, 160);
  const snap = JSON.parse(JSON.stringify(g.exportSnapshot(g._bbT))); const bus = snap.bloodBus.bus; assert.ok(bus && Number.isFinite(bus.gx));
  const back: any = new Game(migrateSave(snap), g._bbT); for (const k of ["gx", "gy", "hx", "hy", "wp", "wait", "left", "legs", "plan", "id"]) assert.deepEqual(back.save.bloodBus.bus[k], bus[k], k);
  // the pure route goes on identically from the saved record
  const a: any = migrateSave(JSON.parse(JSON.stringify(snap))), b: any = migrateSave(JSON.parse(JSON.stringify(snap))); for (let i = 0; i < 600; i++) { bloodBusStep(a, .05); bloodBusStep(b, .05); }
  assert.deepEqual(a.bloodBus, b.bloodBus);
  // and in the game: the original and the resumed reach the same place
  const back2: any = new Game(migrateSave(JSON.parse(JSON.stringify(snap))), g._bbT); back2._bbT = g._bbT; back2.player.invulnerableUntil = 1e15; run(g, 100); run(back2, 100);
  assert.ok(Math.abs(g.save.bloodBus.bus.gx - back2.save.bloodBus.bus.gx) < 1e-6 && Math.abs(g.save.bloodBus.bus.gy - back2.save.bloodBus.bus.gy) < 1e-6);
  // paused, it does not move
  const x = back2.save.bloodBus.bus.gx; back2.paused = true; run(back2, 50); assert.equal(back2.save.bloodBus.bus.gx, x);
});

test("budgets: the Close View model's triangles, the bounded pools, and no allocation per frame", () => {
  const T = bloodBusTriangles(); assert.equal(T.total, BLOOD_BUS_TRIANGLES); assert.ok(T.total <= BEAST_SLOT.triangles.low, `${T.total} triangles, inside even the low tier's beast budget`); assert.ok(T.letters >= 60, "the word on both sides");
  const f: any = lab("blood-bus"), g = f.game; g.player.invulnerableUntil = 1e15; run(g, 200);
  const R = bloodBusView(g); assert.equal(R.erupt.length, BLOOD_EMPOWER.erupt.max); assert.equal(R.bursts.length, BLOOD_EMPOWER.burst.max); assert.equal(R.wake.length, BLOOD_BUS.wake.points * 3); assert.ok(R.nPath <= 32);
  assert.ok(bloodBusCloseFrame(g, () => 0, 0, false)); const out = new Float32Array(BLOOD_BUS_TRIANGLES * 3 * 10 + 10); const n = writeBloodBusModel(out, 0); assert.ok(n > 0 && n <= out.length); assert.ok(bloodBusCloseState().on);
  assert.ok(BLOOD_BUS_LAB.every((q) => scenariosForLab("test-tile").some((s) => s.id === q.id)), "the Proving Ground's scenarios are listed");
  // allocation: the sampling heap profiler over many frames of the bus's tick, its Close View placement and write (wings and legs
  // out: the chasm scenario) and both decal passes, in a fresh process optimising on the main thread (as phone-perf-audit does);
  // only what is allocated inside the Blood Bus's own modules is counted (the harness's own numbers are not)
  const code = `import inspector from 'node:inspector/promises';
    const L = await import(${JSON.stringify(new URL("../src/proving-ground-labs.ts", import.meta.url).href)}), H = await import(${JSON.stringify(new URL("../src/blood-bus-hooks.ts", import.meta.url).href)}), V = await import(${JSON.stringify(new URL("../src/blood-bus-view.ts", import.meta.url).href)});
    const f = L.createLabFixture({ lab: 'test-tile', scenario: 'blood-bus-chasm' }), g = f.game; g.player.invulnerableUntil = 1e15; g.enemies.length = 0;
    const buf = new Float32Array(V.BLOOD_BUS_TRIANGLES * 30 + 10), zero = () => 0, room = () => {}, dv = () => {}; let clock = 0;
    const frame = () => { clock += 50; H.bloodBusTick(g, .0005, clock); if (V.bloodBusCloseFrame(g, zero, clock, false)) V.writeBloodBusModel(buf, 0); V.bloodBusDecalsBlend(g, room, dv, zero, clock); V.bloodBusDecalsGlow(g, room, dv, zero, clock, false); };
    for (let i = 0; i < 20000; i++) frame();
    const s = new inspector.Session(); s.connect(); await s.post('HeapProfiler.startSampling', { samplingInterval: 64 });
    const N = 20000; for (let i = 0; i < N; i++) frame();
    const { profile } = await s.post('HeapProfiler.stopSampling'); s.disconnect();
    let ours = 0; const walk = (n, inside) => { const here = inside || /blood-bus/.test(n.callFrame.url); if (here) ours += n.selfSize; for (const c of n.children) walk(c, here); }; walk(profile.head, false);
    console.log(JSON.stringify({ per: ours / N, on: H.bloodBusView(g).on, wings: H.bloodBusView(g).wings }));`;
  const r = JSON.parse(execFileSync(process.execPath, ["--no-concurrent-recompilation", "--input-type=module", "-e", code], { encoding: "utf8" }).trim().split("\n").pop());
  assert.ok(r.per < 16, `at most a boxed number or so a frame (${r.per.toFixed(2)} bytes)`); assert.ok(r.on);
});

// Review fixes (2026-12-30): the run-over is a fatal blow past every absorber; under the ground (Mire Walk) she is out of its way.
test("the run-over kills through the robot suit, the Strider Rig plating and the Trephining ward; a dodge and being underground still pass", () => {
  const lane = (setup, each = null) => { const L: any = lab("blood-bus-empowered"); L.game.enemies = []; L.game.player.x = 14; L.game.player.y = 21 - .75; setup?.(L.game, L.save); let hitAt = -1, frame = 0;
    run(L.game, 700, (_i, t) => { frame++; each?.(L.game, t); const b = L.save.bloodBus.bus; if (b && b.gx > 18) L.passed = true; if (L.game.bloodBusKill && hitAt < 0) hitAt = frame; if (hitAt >= 0 && frame > hitAt + 3) return false; }); return L; };
  const guards = {
    robot: (g, s) => { s.mech = { ...(s.mech || {}), built: true, active: true, mode: "walker", plate: 1e9 }; s.materials = { ...(s.materials || {}), cinderIron: 1e6 }; assert.ok(g.mechUp(), "the robot is up"); },
    strider: (g, s) => { s.striderRig = { ...(s.striderRig || {}), unlocked: true, riding: true, plate: 1 }; s.maxHp = 1e9; s.materials = { ...(s.materials || {}), cinderIron: 1e6 }; },
    ward: (g) => { const K = bladeState(g); K.ward.left = 1e6; K.ward.absorb = 1e12; K.overflow.ward = 1e12; },
  };
  for (const [name, setup] of Object.entries(guards)) {
    const L = lane(setup);
    assert.ok(L.game.bloodBusKill >= 1, `${name}: run down`);
    assert.equal(L.game.bloodBusKill, 1, `${name}: one kill, not a frame of cab hits after another`);
    assert.ok(L.game.fallen || L.game.player.hp <= 0 || L.game.rx !== 0 || L.game.ry !== -1, `${name}: the game's own death, nothing handed back`);
  }
  const dodge = lane((g) => { g.player.invulnerableUntil = 1e15; }); assert.ok(dodge.passed, "it went by"); assert.ok(!dodge.game.bloodBusKill && dodge.game.player.hp > 0, "a dodge's i-frames pass through it");
  const under = lane((g) => { const p = g.player; beastRun(g).dive = { ox: p.x, oy: p.y, level: 0, left: 1e9, still: 1e9, moved: 0, rung: 0, recasts: 0, under: 0, drained: 0, cueT: 0, area: g.area, areaId: g.areaId?.() ?? "", at: 0 }; }, (g, t) => { const D = g.beastPass.dive; if (D) { D.under = 0; D.left = 1e9; } g.player.invulnerableUntil = 0; bloodBusTick(g, 1e-6, t); });
  // kept under (the dive's own clocks held); the extra tick reads the run-over with no i-frames at all (a dive's own short guard lapsed), so only the ground keeps her
  assert.ok(under.passed, "it went over her");
  assert.ok(!under.game.bloodBusKill && under.game.player.hp > 0, "under the ground (Mire Walk) the bus passes over her");
  assert.ok(mireUnder(under.game), "still under the ground as it passed");
});
