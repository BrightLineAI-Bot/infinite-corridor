// Blood and water (bloodstorm.ts, release 1541; Tim, 2026-12-30): only while the Bloodstorm rains. The Trephining Blade's edge and
// its volatile blood flame; the weaker blood-soak (never a full Soaked by itself, but it stretches a real one) and the gourd's
// faint tingle (never a stop); the one colour switch (red water, black-and-gold lightning) in both views; the Greatbow's larger
// gouts (presentation only); save and resume; bounded pools and near-zero allocation.
import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { migrateSave } from "../src/types.ts";
import { Game } from "../src/game.ts";
import { createLabFixture } from "../src/proving-ground-labs.ts";
import { BLOODSTORM, BLOOD_WATER, bloodWater, bloodstormView, bloodstormTick, bloodstormVolatile, bloodstormBladeScale, bloodSoak, bloodSpark, toggleBloodstorm } from "../src/bloodstorm.ts";
import { bladeHit, bladeState, bladeDamageScale } from "../src/trephining-blade.ts";
import { soaked, soakFoe, soakLeft, CLOUDFRONT } from "../src/cloudfront.ts";
import { gourdWaterColors, gourdWaterPlan, GOURD_WATER_SLOTS, GOURD_PALETTES, GOURD_LOOK } from "../src/benders-gourd-view.ts";
import { cloudLook, cloudKinds, CLOUD_MODELS } from "../src/cloudfront-view.ts";
import { staticLook, GOURD_STATIC_VIEW } from "../src/gourd-static-view.ts";
import { greatbowEffectPlan, GREATBOW_EFFECT_SLOTS } from "../src/greatbow-view.ts";
import { GREATBOW as M } from "../src/greatbow.ts";
import { CLOSE_VIEW_EFFECT_MODELS } from "../src/close-view-companion-models.ts";
import { arena as gourdArena, run as gourdRun } from "./gourd-helpers.ts";
import { arena as bowArena, hold as bowHold, run as bowRun } from "./greatbow-helpers.ts";

const idle = { state: { x: 0, y: 0 }, consume: () => false, held: () => false };
function run(g, frames, dt = .05) { let t = g._bsT || 1000; for (let i = 0; i < frames; i++) { t += dt * 1000; g.update(dt, idle, t); } g._bsT = t; return t; }
const storm = () => createLabFixture({ lab: "test-tile", scenario: "blood-bus-storm" });
const own = (s, on = true) => { s.bloodBus = { ...(s.bloodBus || { v: 1 }), storm: { owned: true, on } }; };
const near = (g, n = 3) => { const p = g.player; g.enemies.slice(0, n).forEach((e, i) => { e.x = p.x + (i - 1) * .8; e.y = p.y + .8; e.aggro = false; e.damage = 0; e.maxHp = e.hp = 1e7; e.speedMultiplier = 1e-6; }); };

test("the Trephining Blade's edge: blade.damage more in the rain (a modest share, in the table); nothing without it", () => {
  assert.ok(BLOODSTORM.blade.damage > 0 && BLOODSTORM.blade.damage <= .1 && BLOODSTORM.viscera.damage <= .1, "Tim: 5-10% at most");
  const f: any = storm(), g = f.game; run(g, 2); bladeState(g);
  const on = bladeDamageScale(g, true); assert.equal(bloodstormBladeScale(g), 1 + BLOODSTORM.blade.damage);
  toggleBloodstorm(f.save); const off = bladeDamageScale(g, true); assert.equal(bloodstormBladeScale(g), 1);
  assert.ok(Math.abs(on / off - (1 + BLOODSTORM.blade.damage)) < 1e-9, `${on} / ${off}`);
});

test("volatile blood flame: a bleeding foe struck again throws a ring (a sliver of the hit to a few foes), gapped, pooled, off without the storm", () => {
  const f: any = storm(), g = f.game; near(g, 3); run(g, 2); bladeState(g); const V = BLOODSTORM.volatile, [a, b, c] = g.enemies;
  const K = bloodstormView(g); g.enemies.forEach((e) => { e.hp = e.maxHp; }); const hp0 = b.hp + c.hp;
  bladeHit(g, a, 1000, g._bsT); assert.equal(K.waved, 0, "the first hit only sets the burning blood");
  bladeHit(g, a, 1000, g._bsT); assert.equal(K.waved, 1, "struck again while it burns: a ring");
  const took = hp0 - (b.hp + c.hp); assert.ok(took > 0 && took <= V.foes * Math.round(1000 * V.share), `small: ${took}`);
  bladeHit(g, a, 1000, g._bsT); assert.equal(K.waved, 1, "at most one ring each `every` s");
  // 60 s of rings asked for every frame: the pool never grows, nothing is NaN
  for (let i = 0; i < 1200; i++) { g.save.playSeconds += .05; bloodstormVolatile(g, a, 500); }
  assert.equal(K.waves.length, V.waves * 3); assert.ok(Array.from(K.waves).every(Number.isFinite)); assert.ok(g.enemies.every((e) => Number.isFinite(e.hp)));
  assert.ok(K.waved <= Math.ceil(60 / V.every) + 2, `${K.waved} rings in 60 s`);
  toggleBloodstorm(f.save); const n = K.waved; assert.equal(bloodstormVolatile(g, a, 500), 0); g.save.playSeconds += 1; assert.equal(bloodstormVolatile(g, a, 500), 0); assert.equal(K.waved, n, "off: no ring");
});

test("blood-soak: the rain builds it only partway (never Soaked by itself), drains, and stretches a real Soaked never past one full Soak", () => {
  const f: any = storm(), g = f.game; near(g, 3); const Sk = BLOODSTORM.soak; assert.ok(Sk.cap > 0 && Sk.cap < 1);
  let wet = false, top = 0; for (let i = 0; i < 1200; i++) { run(g, 1); for (const e of g.enemies) { top = Math.max(top, bloodSoak(g, e)); if (soaked(e, g.lastUpdateNow)) wet = true; } }
  assert.ok(top > 0 && top <= Sk.cap + 1e-9, `built to ${top}, capped at ${Sk.cap}`); assert.equal(wet, false, "60 s in the rain alone: never Soaked");
  const K = bloodstormView(g); assert.equal(K.soakFoes.length, Sk.marks); assert.ok(Array.from(K.soakLv).every((v) => Number.isFinite(v) && v >= 0 && v <= Sk.cap));
  // a real Soak: the blood-soak stretches it, within one full Soak
  const e = g.enemies[0], now = g.lastUpdateNow; soakFoe(e, now, 1.5); const before = soakLeft(e, now); run(g, 21);
  const after = soakLeft(e, g.lastUpdateNow), full = CLOUDFRONT.rain.soak;
  assert.ok(K.stretched > 0, "spent on the Soaked it found"); assert.ok(after > 0 && after <= full + 1e-6, `${before} -> ${after} (at most ${full})`);
  assert.ok(after > before - 1.05 + .1, `it lasted longer than it would have (${after})`);
  // the regular Soak alone still works as ever
  const g2: any = new Game(migrateSave(JSON.parse(JSON.stringify(f.save))), 0); const x = { x: 0, y: 0, hp: 5 }; soakFoe(x, 1000); assert.equal(soaked(x, 2000), true); assert.equal(bloodSoak(g2, x), 0);
  toggleBloodstorm(f.save); run(g, 2); assert.ok(g.enemies.every((q) => bloodSoak(g, q) === 0), "off: none");
});

test("the gourd's tingle on blood-soaked foes: a faint spark on the tick, a sliver of damage, never a stun, a slow or a stop", () => {
  const { s, g, clock } = gourdArena({ foes: 3, foeAt: 1.2 }); own(s);
  const speeds = g.enemies.map((e) => e.speedMultiplier), stun = g.enemies.map((e) => [e.stunUntil, e.stunnedUntil, e.frozenUntil]);
  gourdRun(g, clock, 4000, null, { pin: false }); const K = bloodstormView(g), ps = g.save.playSeconds;
  assert.ok(g.enemies.some((e) => bloodSpark(g, e) > 0 && ps - bloodSpark(g, e) < 1.2), "a tingle on the tick");
  g.enemies.forEach((e, i) => { assert.equal(e.speedMultiplier, speeds[i], "never slowed"); assert.deepEqual([e.stunUntil, e.stunnedUntil, e.frozenUntil], stun[i], "never stunned or frozen"); });
  assert.equal(K.soakSpark.length, BLOODSTORM.soak.marks);
  const tingle = Math.max(1, Math.round(g.artPower() * BLOODSTORM.soak.tingle.share)); assert.ok(tingle <= g.artPower() * .05 + 1, "a sliver");
});

test("the one colour switch: red water and black-and-gold lightning only while it rains, both views", () => {
  const { s, g, clock } = gourdArena({ foes: 2, foeAt: 1.5 }); gourdRun(g, clock, 200);
  const off = { gourd: gourdWaterColors(g), cloud: cloudLook(g), stat: staticLook(g), kinds: cloudKinds(g) };
  assert.equal(bloodWater(g), false); assert.equal(off.gourd.water, GOURD_LOOK.colors.water); assert.equal(off.stat, GOURD_STATIC_VIEW); assert.equal(off.kinds.wave, "cloudfrontWave");
  own(s); assert.equal(bloodWater(g), true);
  const on = { gourd: gourdWaterColors(g), cloud: cloudLook(g), stat: staticLook(g), kinds: cloudKinds(g) };
  assert.equal(on.gourd.water, BLOOD_WATER.gourd.water); assert.equal(on.gourd.shell, GOURD_LOOK.colors.shell, "the gourd itself keeps its colours");
  assert.equal(on.cloud.water, BLOOD_WATER.cloud.water); assert.equal(on.cloud.puddle, BLOOD_WATER.cloud.puddle); assert.equal(on.cloud.boltGlow, BLOOD_WATER.lightning.glow); assert.equal(on.cloud.bolt, BLOOD_WATER.lightning.spark);
  assert.equal(on.stat.sheen, BLOOD_WATER.sheen); assert.equal(on.stat.glow, BLOOD_WATER.lightning.glow); assert.equal(on.stat.core, BLOOD_WATER.lightning.spark);
  for (const k of [...on.kinds.bolt, ...on.kinds.arc, ...on.kinds.rain, on.kinds.wave, on.kinds.clap, ...on.stat.arcKinds]) { assert.ok(CLOUD_MODELS[k] && CLOSE_VIEW_EFFECT_MODELS[k], `${k} registered`); }
  // Close View: the gourd's water slots take the blood palettes, the crackle the black-and-gold one
  const plan = () => { const n = gourdWaterPlan(g, g.player.x + .5, g.player.y + .8, 0, 0, clock.t, false, "full"); return GOURD_WATER_SLOTS.slice(0, n).map((q) => q.palette); };
  g.gourd.pools[0] && Object.assign(g.gourd.pools[0], { on: true, x: 12, y: 10, left: 2 });
  for (const e of g.enemies) soakFoe(e, clock.t, 2);
  const red = plan(); assert.ok(red.length > 0 && red.every((p) => p >= GOURD_PALETTES.blood), `blood palettes ${red}`);
  toggleBloodstorm(s); assert.equal(bloodWater(g), false); const blue = plan(); assert.ok(blue.every((p) => p < GOURD_PALETTES.blood), `own palettes ${blue}`);
  assert.equal(gourdWaterColors(g).water, GOURD_LOOK.colors.water); assert.equal(cloudLook(g).water, CLOUDFRONT.look.water); assert.equal(staticLook(g), GOURD_STATIC_VIEW);
});

test("the Greatbow's trail fire in the rain: larger gouts, the same patches and damage", () => {
  const FULL = (M.hold.grace + M.hold.full + .05) * 1000;
  const shoot = (on) => { const r: any = bowArena({ foeAt: 5 }); if (on) own(r.s); bowHold(r.g, r.clock, FULL); bowRun(r.g, r.clock, 1500);
    const fires = r.g.greatbow.fires.filter((q) => q.on).map((q) => [q.x, q.y, q.r, q.power, q.life].map((v) => Math.round(v * 1e6))); return { r, fires, lost: r.g.enemies.reduce((n, e) => n + e.maxHp - e.hp, 0) }; };
  const a = shoot(false), b = shoot(true); assert.ok(a.fires.length > 0, "the trail burns");
  assert.deepEqual(b.fires, a.fires, "the same patches"); assert.equal(b.lost, a.lost, "the same damage");
  const sizes = (r) => { const n = greatbowEffectPlan(r.g, false, "full", r.clock.t); return GREATBOW_EFFECT_SLOTS.slice(0, n).filter((q) => q.kind === "fire").map((q) => [q.scale, q.sz]); };
  const sa = sizes(a.r), sb = sizes(b.r); assert.equal(sa.length, sb.length); assert.ok(sa.length > 0);
  sa.forEach((q, i) => { assert.ok(Math.abs(sb[i][0] / q[0] - BLOODSTORM.bow.spread) < 1e-9); assert.ok(Math.abs(sb[i][1] / q[1] - BLOODSTORM.bow.gout) < 1e-9); });
  assert.ok(!/bloodstorm/.test(readFileSync(new URL("../src/greatbow.ts", import.meta.url), "utf8")), "the bow's rules never read the storm");
});

test("save and resume: only the owned/on flags are saved; a reload starts the blood-soak and rings afresh", () => {
  const f: any = storm(), g = f.game; near(g, 3); run(g, 80); bladeState(g); bladeHit(g, g.enemies[0], 100, g._bsT); bladeHit(g, g.enemies[0], 100, g._bsT);
  const snap = g.exportSnapshot(g._bsT), text = JSON.stringify(snap); assert.ok(!/soakLv|soakFoes|waves"|volAt/.test(text), "no runtime in the save");
  assert.deepEqual(snap.save?.bloodBus?.storm ?? f.save.bloodBus.storm, { owned: true, on: true });
  const back: any = new Game(migrateSave(JSON.parse(text)), g._bsT); assert.equal(bloodWater(back), true); assert.equal(back._bloodstorm, undefined);
  run(back, 30); assert.ok(Array.from(bloodstormView(back).soakLv).every((v) => v <= BLOODSTORM.soak.cap));
});

test("near-zero allocation: the tick, blood-soak, rings and their drawing in both views", () => {
  const code = `import inspector from 'node:inspector/promises';
    const L = await import(${JSON.stringify(new URL("../src/proving-ground-labs.ts", import.meta.url).href)}), S = await import(${JSON.stringify(new URL("../src/bloodstorm.ts", import.meta.url).href)}), V = await import(${JSON.stringify(new URL("../src/blood-bus-view.ts", import.meta.url).href)});
    const f = L.createLabFixture({ lab: 'test-tile', scenario: 'blood-bus-storm' }), g = f.game, p = g.player; g.enemies.forEach((e, i) => { e.x = p.x + (i - 1) * .8; e.y = p.y + .8; e.maxHp = e.hp = 1e12; });
    const zero = () => 0, room = () => {}, dv = () => {};
    let clock = 1000, k = 0; const a = g.enemies[0];
    const frame = () => { clock += 50; g.save.playSeconds = clock / 1000; k++; S.bloodstormTick(g, .05, clock, true); if (k % 7 === 0) S.bloodstormVolatile(g, a, 100);
      V.bloodstormDecalsBlend(g, room, dv, zero, p.x + .5, p.y + .75); V.bloodstormDecalsGlow(g, room, dv, zero, p.x + .5, p.y + .75); };
    for (let i = 0; i < 20000; i++) frame();
    const s = new inspector.Session(); s.connect(); await s.post('HeapProfiler.startSampling', { samplingInterval: 64 });
    const N = 20000; for (let i = 0; i < N; i++) frame();
    const { profile } = await s.post('HeapProfiler.stopSampling'); s.disconnect();
    let ours = 0; const walk = (n, inside) => { const here = inside || /bloodstorm|blood-bus-view/.test(n.callFrame.url); if (here) ours += n.selfSize; for (const c of n.children) walk(c, here); }; walk(profile.head, false);
    console.log(JSON.stringify({ per: ours / N }));`;
  const r = JSON.parse(execFileSync(process.execPath, ["--no-concurrent-recompilation", "--input-type=module", "-e", code], { encoding: "utf8" }).trim().split("\n").pop());
  assert.ok(r.per < 16, `at most a boxed number or so a frame (${r.per.toFixed(2)} bytes)`);
});
