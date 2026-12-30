// The Bloodstorm (bloodstorm.ts; Tim, 2026-12-30): its cost in blood gems, its saved flags, its small bounded tick, the Trephining
// Blade's burning blood, its cosmetics' bounded pools and allocation; and, beside it, the Blood Bus on the Atlas and the foes it
// never empowers.
import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { freshSave, migrateSave } from "../src/types.ts";
import { Game } from "../src/game.ts";
import { createLabFixture } from "../src/proving-ground-labs.ts";
import { BLOODSTORM, craftBloodstorm, toggleBloodstorm, bloodstormOwned, bloodstormOn, bloodstormView, bloodstormBladeHit } from "../src/bloodstorm.ts";
import { BLOOD_GEM, BLOOD_BUS, ensureBloodBus, bloodBusBegin, bloodQuench, bloodAtlasMarks, BLOOD_ATLAS } from "../src/blood-bus.ts";
import { bloodBusView } from "../src/blood-bus-hooks.ts";
import { bladeHit, bladeState } from "../src/trephining-blade.ts";

const idle = { state: { x: 0, y: 0 }, consume: () => false, held: () => false };
function run(g, frames, input = idle, dt = .05) { let t = g._bsT || 1000; for (let i = 0; i < frames; i++) { t += dt * 1000; g.update(dt, input, t); } g._bsT = t; return t; }
const storm = () => createLabFixture({ lab: "test-tile", scenario: "blood-bus-storm" });

test("the cost: a long road of blood gems (in the table), made once at Sela's forge; the quench is unchanged", () => {
  assert.ok(BLOODSTORM.cost.bloodGem >= 60 && BLOODSTORM.cost.bloodGem <= 80, "in the second weapon's tier: dozens of buses");
  const s: any = freshSave(); s.materials.bloodGem = BLOODSTORM.cost.bloodGem - 1; assert.equal(craftBloodstorm(s).ok, false); assert.ok(!bloodstormOwned(s)); assert.equal(s.materials.bloodGem, BLOODSTORM.cost.bloodGem - 1);
  s.materials.bloodGem = BLOODSTORM.cost.bloodGem + 3; const r = craftBloodstorm(s); assert.ok(r.ok, r.message); assert.equal(s.materials.bloodGem, 3); assert.ok(bloodstormOwned(s) && bloodstormOn(s));
  s.materials.bloodGem = 500; assert.equal(craftBloodstorm(s).ok, false, "once"); assert.equal(s.materials.bloodGem, 500);
  assert.equal(BLOOD_GEM.quench.gems, 2); const q: any = freshSave(); q.materials.bloodGem = 2; assert.ok(bloodQuench(q).ok);
});

test("its flags save and resume (additive at schema 14), the switch holds, and junk is cleaned", () => {
  const f: any = storm(), g = f.game; run(g, 5); assert.ok(bloodstormOn(f.save));
  assert.ok(toggleBloodstorm(f.save)); assert.equal(bloodstormOn(f.save), false);
  const back: any = new Game(migrateSave(JSON.parse(JSON.stringify(g.exportSnapshot(g._bsT)))), g._bsT); assert.ok(bloodstormOwned(back.save)); assert.equal(bloodstormOn(back.save), false, "still off");
  toggleBloodstorm(back.save); const again: any = migrateSave(JSON.parse(JSON.stringify(back.save))); assert.ok(bloodstormOn(again));
  const junk: any = { ...freshSave(), bloodBus: { v: 1, storm: { owned: "yes", keep: 1 } } }; ensureBloodBus(junk); assert.equal(junk.bloodBus.storm, undefined, "not owned: no record");
  const kept: any = { ...freshSave(), bloodBus: { v: 1, storm: { owned: true, keep: 1 } } }; ensureBloodBus(kept); assert.deepEqual(kept.bloodBus.storm, { owned: true, on: true, keep: 1 });
  const fresh: any = freshSave(); assert.equal(fresh.bloodBus.storm, undefined); assert.ok(!bloodstormOwned(fresh));
});

test("the tick: small and bounded (a share of one hit, the nearest few foes in reach, once a second), nothing when off", () => {
  const f: any = storm(), g = f.game, p = g.player; p.invulnerableUntil = 1e15;
  g.enemies.forEach((e, i) => { e.x = p.x + (i - 1) * .9; e.y = p.y + .9; e.aggro = false; e.damage = 0; e.maxHp = e.hp = 1e6; });
  for (let i = 0; i < 3; i++) { const e = g.scaleToRegion(g.createEnemyFromSpawn({ id: `bs:extra:${i}`, kind: "ashling", x: Math.round(p.x) + i - 1, y: Math.round(p.y) - 1 }, "overworld")); e.maxHp = e.hp = 1e6; e.damage = 0; g.enemies.push(e); }
  const hit = Math.max(1, Math.round(g.artPower() * BLOODSTORM.tick.share)), before = g.enemies.map((e) => e.hp);
  run(g, 200); // 10 s
  const lost = g.enemies.map((e, i) => before[i] - e.hp), total = lost.reduce((a, b) => a + b, 0), K = bloodstormView(g);
  assert.ok(hit >= 1 && hit <= g.artPower() * .1 + 1, `a tick is a sliver of a hit (${hit} of ${g.artPower()})`);
  assert.ok(total > 0 && total <= 11 * BLOODSTORM.tick.foes * hit, `bounded: ${total} over 10 s, at most ${11 * BLOODSTORM.tick.foes * hit}`);
  { const hp = g.enemies.map((e) => e.hp); run(g, 20); const struck = g.enemies.filter((e, i) => e.hp < hp[i]).length; assert.ok(struck >= 1 && struck <= BLOODSTORM.tick.foes, `a tick strikes only the nearest few (${struck})`); }
  assert.ok(K.dealt >= total * .99);
  toggleBloodstorm(f.save); const mid = g.enemies.map((e) => e.hp); run(g, 60); assert.deepEqual(g.enemies.map((e) => e.hp), mid, "off: nothing");
});

test("the Trephining Blade in the rain: burning blood (its own Searing Bleed) and a spray off the foe; nothing without the storm", () => {
  const f: any = storm(), g = f.game, e = g.enemies[0]; run(g, 2);
  const share = bloodstormBladeHit(g, e, 100); assert.equal(share, 100 * BLOODSTORM.blade.share); assert.ok(Array.from(bloodstormView(g).sprays).some((v, i) => i % 3 === 2 && v > 0));
  bladeState(g); bladeHit(g, e, 100, g._bsT); assert.ok(g.blade.bleeds.some((b) => b.on && b.foe === e), "the blade's Searing Bleed, laid by the rain");
  const s2: any = freshSave(); const g2: any = new Game(s2, 0); assert.equal(bloodstormBladeHit(g2, g2.enemies[0] || { x: 1, y: 1 }, 100), 0);
});

test("the cosmetics: puddles where she dashes and ripples where she walks, in fixed pools; under a small per-frame allocation", () => {
  const f: any = storm(), g = f.game, p = g.player; p.invulnerableUntil = 1e15; g.enemies.length = 0; run(g, 2);
  let walk = 0; const moving = { state: { x: 1, y: 0 }, consume: (k) => k === "dodge" && (walk++ % 25 === 0), held: () => false };
  run(g, 120, moving); const K = bloodstormView(g), ps = g.save.playSeconds;
  assert.equal(K.puddles.length, BLOODSTORM.dash.puddles * 3); assert.equal(K.ripples.length, BLOODSTORM.wake.ripples * 3); assert.equal(K.sprays.length, BLOODSTORM.blade.sprays * 3);
  assert.ok(Array.from(K.puddles).some((v, i) => i % 3 === 2 && ps - v < BLOODSTORM.dash.life), "puddles from her dashes"); assert.ok(Array.from(K.ripples).some((v, i) => i % 3 === 2 && ps - v < BLOODSTORM.wake.life), "a wake as she walks");
  const code = `import inspector from 'node:inspector/promises';
    const L = await import(${JSON.stringify(new URL("../src/proving-ground-labs.ts", import.meta.url).href)}), S = await import(${JSON.stringify(new URL("../src/bloodstorm.ts", import.meta.url).href)}), V = await import(${JSON.stringify(new URL("../src/blood-bus-view.ts", import.meta.url).href)});
    const f = L.createLabFixture({ lab: 'test-tile', scenario: 'blood-bus-storm' }), g = f.game, p = g.player; g.enemies.length = 0; const zero = () => 0, room = () => {}, dv = () => {}; let clock = 0, k = 0;
    const frame = () => { clock += 50; g.save.playSeconds = clock / 1000; k++; p.x = 10 + (k % 200) * .02; p.dodgeUntil = (k % 40) < 4 ? clock + 100 : 0; S.bloodstormTick(g, .05, clock, true); V.bloodstormDecalsBlend(g, room, dv, zero, p.x + .5, p.y + .75); V.bloodstormDecalsGlow(g, room, dv, zero, p.x + .5, p.y + .75); };
    for (let i = 0; i < 20000; i++) frame();
    const s = new inspector.Session(); s.connect(); await s.post('HeapProfiler.startSampling', { samplingInterval: 64 });
    const N = 20000; for (let i = 0; i < N; i++) frame();
    const { profile } = await s.post('HeapProfiler.stopSampling'); s.disconnect();
    let ours = 0; const walk = (n, inside) => { const here = inside || /bloodstorm|blood-bus/.test(n.callFrame.url); if (here) ours += n.selfSize; for (const c of n.children) walk(c, here); }; walk(profile.head, false);
    console.log(JSON.stringify({ per: ours / N }));`;
  const r = JSON.parse(execFileSync(process.execPath, ["--no-concurrent-recompilation", "--input-type=module", "-e", code], { encoding: "utf8" }).trim().split("\n").pop());
  assert.ok(r.per < 16, `at most a boxed number or so a frame (${r.per.toFixed(2)} bytes)`);
});

test("the Atlas: a red haze on the bus's section while it is there (only ground she has explored), a fainter one where its red fades", () => {
  const s: any = freshSave(); s.seed = "BUS-ATLAS"; ensureBloodBus(s); s.explored = { "5,5": true, "6,5": true }; bloodBusBegin(s, 5, 5, { side: "west", lane: 10, back: -3, straight: true });
  let m = bloodAtlasMarks(s); assert.equal(m.length, 1); assert.deepEqual([m[0].rx, m[0].ry, m[0].k, m[0].bus], [5, 5, 1, true]);
  s.bloodBus.bus.gx = 7 * 32 + 4; m = bloodAtlasMarks(s); assert.equal(m.length, 0, "never on ground she has not explored");
  s.bloodBus.bus.gx = 6 * 32 + 4; s.bloodBus.stain = { rx: 5, ry: 5, ax: 0, sgn: 1, front: 20, left: 100 }; s.playSeconds = 110; m = bloodAtlasMarks(s);
  assert.equal(m.length, 2); assert.deepEqual([m[0].rx, m[1].rx], [6, 5]); assert.ok(Math.abs(m[1].k - BLOOD_ATLAS.faint) < 1e-9, "the stain, faint");
  s.playSeconds = 100 + BLOOD_BUS.water.linger + BLOOD_BUS.water.fade + 1; assert.equal(bloodAtlasMarks(s).length, 1, "faded away");
  s.bloodBus.bus = null; s.bloodBus.stain = null; assert.equal(bloodAtlasMarks(s).length, 0);
});

test("the bus never empowers a fight tuned for her: a Hitchcrown, its hosts, bosses, nor any foe the game tunes to her", () => {
  const f: any = createLabFixture({ lab: "test-tile", scenario: "blood-bus-empowered" }), g = f.game; g.player.invulnerableUntil = 1e15; g.player.x = 14; g.player.y = 12;
  const [a, b, c, d] = g.enemies; a.hitchcrown = true; b.hitchHostOf = "x"; c.worldBeast = "gnomon"; // d stays ordinary
  let t = 1000; for (let i = 0; i < 500 && !bloodBusView(g)?.here; i++) { t += 50; g.update(.05, idle, t); } for (let i = 0; i < 3; i++) { t += 50; g.update(.05, idle, t); }
  assert.ok(bloodBusView(g).here); assert.ok(!a.bloodEmpowered && !b.bloodEmpowered && !c.bloodEmpowered, "the tuned fight is left as it was"); assert.ok(d.bloodEmpowered, "an ordinary foe drinks the exhaust");
});
