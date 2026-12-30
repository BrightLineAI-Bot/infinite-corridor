// The Bloodstorm in town and the Trephining Blade's viscera (bloodstorm.ts, release 1541; Tim, 2026-12-30): clear skies inside a
// town's footprint; a blood-soaked foe felled while the blade's Searing Bleed burns leaves a viscera pile; walking over one banks a
// blood-flame charge (at most 3); an armed swing's hit spends one for viscera.damage (the most a hit gets) and a volatile ring.
import test from "node:test";
import assert from "node:assert/strict";
import { createLabFixture } from "../src/proving-ground-labs.ts";
import { BLOODSTORM, bloodstormView, bloodstormActive, bloodstormClear, bloodstormBladeScale, bloodFlameCharges, bloodstormFoeFell, bloodSoak, toggleBloodstorm, bloodWater } from "../src/bloodstorm.ts";
import { bladeState, searingBleed, bladeHit, bladeContact, bladeDamageScale } from "../src/trephining-blade.ts";
import { soakFoe } from "../src/cloudfront.ts";
import { bladeHud } from "../src/trephining-blade-view.ts";
import { HAMLET } from "../src/settlements.ts";

const idle = { state: { x: 0, y: 0 }, consume: () => false, held: () => false };
function run(g, frames, dt = .05) { let t = g._bsT || 1000; for (let i = 0; i < frames; i++) { t += dt * 1000; g.update(dt, idle, t); } g._bsT = t; return t; }
const storm = () => { const f: any = createLabFixture({ lab: "test-tile", scenario: "blood-bus-storm" }), g = f.game, p = g.player; p.invulnerableUntil = 1e15;
  g.enemies.forEach((e, i) => { e.x = p.x + (i - 1) * .8; e.y = p.y + .8; e.aggro = false; e.damage = 0; e.maxHp = e.hp = 1e7; e.speedMultiplier = 1e-6; }); return f; };
const fell = (g, e) => { e.hp = 0; e.dead = true; g.defeatEnemy(e); };
const piles = (g) => { const K = bloodstormView(g), ps = g.save.playSeconds; let n = 0; for (let i = 0; i < K.piles.length; i += 3) if (K.piles[i + 2] > -90 && ps - K.piles[i + 2] <= BLOODSTORM.viscera.life) n++; return n; };

test("clear skies in town: a hamlet's square stops the rain (no tick, wake or puddles), its edges and the open road keep it; a one-section town is clear", () => {
  const f: any = storm(), g = f.game, p = g.player; run(g, 4); assert.ok(bloodstormActive(g));
  g.map.settlement = { id: "t", procedural: true, x: Math.round(p.x), y: Math.round(p.y), radius: 9 }; run(g, 2); assert.equal(bloodstormClear(g), true); assert.equal(bloodstormActive(g), false); assert.equal(bloodWater(g), false);
  const K = bloodstormView(g), hp = g.enemies.map((e) => e.hp), rip = Array.from(K.ripples); let w = 0;
  const walk = { state: { x: .4, y: 0 }, consume: (k) => k === "dodge" && (w++ % 25 === 0), held: () => false };
  let t = g._bsT; for (let i = 0; i < 60; i++) { t += 50; g.update(.05, walk, t); p.x = g.map.settlement.x; } g._bsT = t;
  assert.deepEqual(g.enemies.map((e) => e.hp), hp, "no tick in town"); assert.equal(K.on, false); assert.deepEqual(Array.from(K.ripples), rip, "no wake"); assert.ok(K.rain < .5, "the rain thins away");
  p.x = g.map.settlement.x + HAMLET.halfW + 3; run(g, 30); assert.equal(bloodstormClear(g), false); assert.ok(bloodstormActive(g), "just outside the square: rain");
  delete g.map.settlement; run(g, 2); assert.ok(bloodstormActive(g));
  g.map.settlement = { id: "old" }; run(g, 2); assert.equal(bloodstormClear(g), true, "a town of one section: all of it clear"); delete g.map.settlement;
  g.save.hometowns = { towns: [{ rx: g.rx, ry: g.ry }] }; run(g, 2); assert.equal(bloodstormClear(g), true, "a hometown's section"); g.save.hometowns = { towns: [] }; run(g, 2); assert.ok(bloodstormActive(g));
});

test("a viscera pile: only from a blood-soaked foe felled while the blade's Searing Bleed burns; off without the storm", () => {
  const f: any = storm(), g = f.game; run(g, 45); bladeState(g); const [a, b, c] = g.enemies;
  assert.ok(bloodSoak(g, a) > 0 && bloodSoak(g, b) > 0, "the rain soaked them");
  fell(g, b); assert.equal(piles(g), 0, "blood-soaked but not burning: none");
  searingBleed(g, a, 10); fell(g, a); assert.equal(piles(g), 1, "blood-soaked and burning: a pile");
  const d = { ...c, id: "dry", dead: false, hp: 10, x: c.x + 40 }; g.enemies.push(d); searingBleed(g, d, 10); assert.equal(bloodstormFoeFell(g, d, true, g.lastUpdateNow), false, "burning but dry: none");
  soakFoe(d, g.lastUpdateNow, 2); assert.equal(bloodstormFoeFell(g, d, true, g.lastUpdateNow), true, "a Soaked foe counts as blood-soaked");
  toggleBloodstorm(f.save); searingBleed(g, c, 10); const n = piles(g); fell(g, c); assert.equal(piles(g), n, "off: none"); assert.equal(bloodstormFoeFell(g, d, true, g.lastUpdateNow), false);
});

test("banked charges: walking over a pile coats the blade (one charge, at most 3); a swing's first landed hit spends one, buffed once", () => {
  const f: any = storm(), g = f.game, p = g.player, V = BLOODSTORM.viscera; run(g, 2); bladeState(g); const K = bloodstormView(g), ps = () => g.save.playSeconds;
  for (let i = 0; i < 5; i++) { K.piles[i * 3] = p.x + .5; K.piles[i * 3 + 1] = p.y + .75; K.piles[i * 3 + 2] = ps(); }
  run(g, 2); assert.equal(K.charges, V.bank, "capped at 3"); assert.equal(piles(g), 2, "the rest wait"); assert.equal(bladeHud(g).flame, V.bank);
  const plain = bladeDamageScale(g, true); assert.ok(Math.abs(bloodstormBladeScale(g) - (1 + BLOODSTORM.blade.damage)) < 1e-12);
  bladeContact(g, g._bsT, 1, 1, 0, 10); const armed = bladeDamageScale(g, true);
  assert.ok(Math.abs(armed / plain - (1 + V.damage) / (1 + BLOODSTORM.blade.damage)) < 1e-9, "the charge's share in place of the edge, never on top"); assert.ok(V.damage <= .1);
  const e = g.enemies[0], waved = K.waved; bladeHit(g, e, 100, g._bsT); assert.equal(K.charges, V.bank - 1, "spent"); assert.equal(K.waved, waved + 1, "and its ring");
  bladeHit(g, e, 100, g._bsT); assert.equal(K.charges, V.bank - 1, "once a swing"); assert.ok(Math.abs(bladeDamageScale(g, true) - plain) < 1e-9, "the buff is gone");
  for (let i = 0; i < 6; i++) { bladeContact(g, g._bsT, 1, 1, 0, 10); g.player.hp = g.save.maxHp; bladeHit(g, e, 100, g._bsT); } assert.equal(K.charges, 0, "never below none"); assert.equal(K.spent, V.bank);
  bladeContact(g, g._bsT, 1, 1, 0, 10); assert.ok(Math.abs(bladeDamageScale(g, true) - plain) < 1e-9, "no charge: the edge alone");
});

test("piles fade after their life, the pool holds 8 (oldest gives way), and a switch-off dries the coating", () => {
  const f: any = storm(), g = f.game, V = BLOODSTORM.viscera; run(g, 45); bladeState(g); const K = bloodstormView(g);
  for (let i = 0; i < 20; i++) { const e = { ...g.enemies[0], id: `v${i}`, dead: false, hp: 5, x: 3 + i * .1, y: 3 }; soakFoe(e, g.lastUpdateNow, 2); assert.ok(bloodstormFoeFell(g, e, true, g.lastUpdateNow)); }
  assert.equal(K.piles.length, V.piles * 3); assert.equal(piles(g), V.piles); assert.equal(K.viscera, 20);
  g.save.playSeconds += V.life + 1; run(g, 2); assert.equal(piles(g), 0, "faded");
  K.charges = 2; assert.equal(bloodFlameCharges(g), 2); toggleBloodstorm(f.save); run(g, 1); assert.equal(K.charges, 0); assert.equal(bloodFlameCharges(g), 0); assert.equal(bloodstormBladeScale(g), 1);
});
