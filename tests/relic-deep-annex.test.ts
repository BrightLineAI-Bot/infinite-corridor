// Relics below the floors of a Starfield Deep Annex (Tim, 2026-12-23: "A dungeon with maybe 3 levels. Each level has a little
// annex... In this annex there's a treasure cache and a reliquary. I could have missed this reliquary if I hadn't gone through that
// secondary annex... That's peak." and "Some of these dungeons could have boss monsters... you might have to defeat them to get to
// the treasure annex"). From rehome v 3 a seeded share of relic placements (RELIC_LEADS.deep.share; "not all relics and dungeons
// have to be this way") prefer an untouched Starfield Deep Annex within today's bounds: the relic is the prize of a treasure annex
// forced in the side level (the floor's Unseen Crossing, its starburst) of floor 2 or 3; a share of those keep a lair beast of the
// Deep as that floor's guardian, and its fall opens the starburst.
// relic-hunter.ts RELIC_LEADS.deep, deepHome, deepRelicFor, annexStep (deepStep), relicStep (deepPart); region-leads.ts crossingTest,
// dungeonNear, homeCrossing; game.ts deepRelicPlan, generatePinnedDungeon (relicBoss), relicRift, defeatEnemy; world.ts perceived.
import test from "node:test";
import assert from "node:assert/strict";
import { Game, generatePinnedDungeon, deepRelicPlan, chasmRoll } from "../src/game.ts";
import { crossingRolled, CROSSING_ROLLS, dungeonId } from "../src/world.ts";
import { rng } from "../src/random.ts";
import { annexRecord } from "../src/deep-annex.ts";
import { starPlaceOfId } from "../src/wonders.ts";
import { relicRuntime, relicPickList, pickRelicHunt } from "../src/relic-hunter-run.ts";
import { freshSave, migrateSave } from "../src/types.ts";
import { serializeSave, deserializeSave } from "../src/save-codec.ts";
import { RELIC_LEADS, RELIC_GUIDE, findRecord, annexStep, relicStep, deepHome } from "../src/relic-hunter.ts";
import { regionRecord, dungeonPass, dungeonNear } from "../src/region-leads.ts";
import { annexFloorId, DEEP_ANNEX } from "../src/deep-annex.ts";
import { perceived } from "../src/world.ts";
import { DEEP_SPECIALS } from "../src/the-deep.ts";

const D = RELIC_LEADS.deep, idle = { state: { x: 0, y: 0 }, consume: () => false, held: () => false };
const FIELDS = ["driversWhip", "plagueMines", "greatbow", "nunchaku", "bendersGourd", "moonbeam", "architectsCompass", "infectorMite", "striderRig"];
const cheb = (a, b, x, y) => Math.max(Math.abs(a - x), Math.abs(b - y));
function farGame(seed, v = RELIC_LEADS.rehome.v) {
  let save: any = freshSave(); save.seed = seed; save = migrateSave(save) || save; save.seed = seed;
  save.explored = {}; for (let x = 0; x <= 200; x++) save.explored[`${x},0`] = true; Object.assign(save.relicHunt.spider, { owned: true, out: true, xp: 900, level: 6 }); save.level = 30; // the exact route is level 6 (release 1385)
  regionRecord(save).welcome = "done"; save.relicHunt.leads.at = Object.keys(save.explored).length;
  const g: any = new Game(save, 0); g.paused = false; save.session.paused = false; g.questNotices = []; g.rx = 200; g.ry = 0; g.loadArea("overworld");
  save.relicHunt.rehome.v = v; return { g, save };
}
// Records set waiting round section 200 one by one and moved by dungeonPass, until one is kept below a Deep Annex (`boss`: a
// boss-guarded one). Deterministic: the same seed finds the same record.
function deepRecord(seed, boss = null) {
  const { g, save } = farGame(seed);
  for (let j = 0; j < 90; j++) { const f = FIELDS[j % FIELDS.length], q = findRecord(save, f, -1); if (!q || deepHome(q)) continue;
    Object.assign(q, { rx: 190 + (j * 3) % 21, ry: -10 + (j * 7) % 21, state: "waiting" }); delete q.home; delete q.x; delete q.y; dungeonPass(save, 200, 0);
    if (deepHome(q) && (boss === null || !!q.home.deep.boss === boss)) return { g, save, f, q }; }
  return null;
}
const H = (save, id) => save.consequences.dungeons[id];
const fell = (g) => { const L = g.enemies.filter((e) => e.dungeonRole === "gateWarden" && !e.dead); assert.ok(L.length, "the floor's guardian stands"); for (const e of L) { if (e.hingePair) e.hingeTorn = true; /* the Hinge Pair as the floor's guardian (hinge-pair.ts): both masks, each its own life once torn */ e.hp = 0; e.dead = true; g.defeatEnemy(e); } return L[0]; };
const at = (g, o) => { g.player.x = o.x; g.player.y = o.y; };
// In at the door, floor by floor down to the relic's floor (felling each guardian), the guardian there, through the starburst.
function down(g, save, q, { boss = null, stop = 0 } = {}) {
  g.rx = q.rx; g.ry = q.ry; g.loadArea("overworld"); const door = g.map.objects.find((o) => o.id === q.home.door); assert.ok(door, "the crossing's door is on its section");
  at(g, door); assert.ok(g.interact(door.actions?.[0] || "enter", door.id)?.ok); const d = q.home.deep, steps = [];
  for (let f = 1; f <= d.floor; f++) {
    const id = g.areaId(); assert.equal(id, annexFloorId(d.base, f)); assert.equal(H(save, id).deepAnnex.floor, f);
    const st = annexStep(save, g.map, q); steps.push(st.step); assert.equal(st.floor, f);
    if (f < d.floor) { assert.equal(st.step, "guardian"); assert.ok(!H(save, id).relicBoss, "no lair beast above the relic's floor"); fell(g); const stair = g.map.objects.find((o) => o.kind === "annexStair"); assert.ok(stair); assert.equal(annexStep(save, g.map, q).step, "stair"); at(g, stair); assert.ok(g.interact("descend", stair.id)?.ok); continue; }
    if (boss) boss(g, save, id, st); else { assert.equal(st.step, "guardian"); fell(g); }
    if (stop === f) return steps;
    const rift = g.map.objects.find((o) => o.kind === "apertureDoor"); assert.ok(rift && perceived(rift, save), "the starburst shows once the guardian has fallen, whatever her Aperture");
    assert.equal(annexStep(save, g.map, q).step, "rift"); at(g, rift); assert.equal(g.interact("enter", rift.id)?.transition, "apertureDoor");
  }
  assert.equal(g.areaId(), q.home.in, "in the side level that keeps it"); return steps;
}
// The annex's own steps, then the relic: { prize, again } (the second take changes nothing).
function claim(g, save, q, f) {
  let t = 5000; const plan = g.map.treasureAnnex; assert.ok(plan && plan.id === q.home.in, "a treasure annex was forced in the side level"); assert.equal(g.map.annexRelic?.field, f);
  for (let k = 0; k < 16; k++) { const st = annexStep(save, g.map, q); assert.ok(st && st.floor === q.home.deep.floor && st.n > q.home.deep.floor + 1);
    if (st.step === "wall") { g.player.x = st.x; g.player.y = st.y + 1; g.player.meleeAim = { x: 0, y: -1 }; g.player.attackUntil = t + 300; for (let i = 0; i < 20; i++) g.update(.05, idle, (t += 50)); continue; }
    g.player.x = st.x; g.player.y = st.y; for (let i = 0; i < 4; i++) g.update(.05, idle, (t += 50));
    if (st.step === "lamp") { const l = g.map.objects.find((o) => o.kind === "annexLamp" && Math.abs(o.x - st.x) < .6 && Math.abs(o.y - st.y) < .6); g.interact(null, l.id); continue; }
    if (st.step === "altar") { const o = g.map.objects.find((o) => Math.abs(o.x - st.x) < .6 && Math.abs(o.y - st.y) < .6 && (o.actions || []).length && o.kind !== "annexAltar"); assert.ok(o, "the relic's own object on the dais");
      const r = g.interact(null, o.id); assert.ok(r?.ok); const after = JSON.stringify([save.inventory, save.equipment, save.currency, save.materials]); g.interact(null, o.id);
      return { prize: o.kind, again: after === JSON.stringify([save.inventory, save.equipment, save.currency, save.materials]) }; }
  }
  assert.fail("never reached the dais");
}

test("the data: a Starfield Deep Annex may keep a relic; a share of placements look for one; a share of those are boss-guarded", () => {
  assert.ok(RELIC_LEADS.dungeon.allow.includes("starfield-deep-annex") && !RELIC_LEADS.dungeon.never.includes("starfield-deep-annex"));
  for (const k of ["labyrinth", "archaeology", "pentagon", "castle", "dream", "deep-v1", "deep-v2"]) assert.ok(RELIC_LEADS.dungeon.never.includes(k), k);
  assert.ok(Object.isFrozen(D) && D.share > 0 && D.share < 1 && D.boss.share > 0 && D.boss.share < 1, "shares are data");
  assert.ok(D.floors.every((f) => f >= 2 && f <= DEEP_ANNEX.floors) , "always a deeper floor");
  assert.ok(D.rings <= RELIC_LEADS.dungeon.near, "never past today's bound");
  for (const id of D.boss.rows) { const row = DEEP_SPECIALS.rows.find((r) => r.id === id); assert.ok(row && !row.heart, `${id}: a lair beast of the Deep that needs no crypt of its own`); }
  assert.equal(RELIC_LEADS.rehome.v, D.v); const { save } = farGame("DEEP-DATA"); assert.equal(save.relicHunt.rehome.v, D.v);
});

test("a relic kept below an untouched Deep Annex: the prize of the side level's treasure annex on floor 2 or 3, led floor by floor, granted once", () => {
  const hit = deepRecord("MEASURE-C", false); assert.ok(hit, "a deep placement"); const { g, save, f, q } = hit, d = q.home.deep;
  assert.ok(D.floors.includes(d.floor)); assert.equal(q.home.in, `${annexFloorId(d.base, d.floor)}:aperture-annex`); assert.ok(cheb(q.rx, q.ry, q.home.ox, q.home.oy) <= RELIC_LEADS.dungeon.near);
  assert.equal(relicStep(save, f, -1).n, 1, "outside: the door");
  const steps = down(g, save, q); assert.deepEqual(steps, [...Array(d.floor - 1).fill("guardian"), "guardian"]);
  const other = H(save, `${annexFloorId(d.base, 1)}:aperture-annex`); assert.equal(other, undefined, "the floors above keep their own side levels as they roll, untouched");
  const r = claim(g, save, q, f); assert.equal(q.state, "opened"); assert.ok(r.again, "taken once: a second take gives nothing");
});

test("boss-guarded: the floor's guardian is a lair beast of the Deep; the starburst stays sealed until it falls, opens on its record, and stays open after a reload", () => {
  const hit = deepRecord("MEASURE-B", true); assert.ok(hit, "a boss-guarded placement"); const { g, save, f, q } = hit, d = q.home.deep;
  assert.ok(D.floors.includes(d.floor)); assert.ok(D.boss.rows.includes(d.boss));
  let reloaded = null;
  down(g, save, q, { boss: (g2, s2, id, st) => {
    assert.equal(st.step, "seal"); assert.ok(st.sealed); assert.match(relicStep(s2, f, -1).text, /sealed by a guardian/);
    assert.deepEqual({ ...H(s2, id).relicBoss }, { v: D.v, row: d.boss }); const e = g2.enemies.find((x) => x.dungeonRole === "gateWarden");
    assert.equal(e.kind, DEEP_SPECIALS.rows.find((r) => r.id === d.boss).beast); assert.equal(e.deepLair, d.boss); assert.ok(e.boss);
    const rift = g2.map.objects.find((o) => o.kind === "apertureDoor"); assert.ok(!perceived(rift, s2), "sealed while it stands");
    // it leaves (despawned, never felled): still sealed, on a reload too
    g2.enemies = g2.enemies.filter((x) => x !== e); g2.snapshotArea(); let back: any = new Game(deserializeSave(serializeSave(s2)), 0);
    assert.ok(!perceived(back.map.objects.find((o) => o.kind === "apertureDoor"), back.save), "a boss gone without falling opens nothing");
    assert.ok(back.enemies.some((x) => x.deepLair === d.boss && !x.dead), "it stands again on the reload");
    g2.enemies.push(e); fell(g2); assert.equal(H(s2, id).relicBoss.open, true, "its fall is recorded once");
    g2.snapshotArea(); back = new Game(deserializeSave(serializeSave(s2)), 0); reloaded = back;
    assert.ok(perceived(back.map.objects.find((o) => o.kind === "apertureDoor"), back.save), "open after a reload");
    assert.ok(!back.enemies.some((x) => x.deepLair && !x.dead), "and it does not come back");
    // its defeat record alone opens it (the floor's clear lost, the boss's record kept)
    const h = { ...H(back.save, id) }; back.save.consequences.dungeons[id] = { ...h, resolved: false }; assert.ok(perceived(back.map.objects.find((o) => o.kind === "apertureDoor"), back.save)); back.save.consequences.dungeons[id] = h;
  } });
  const r = claim(g, save, q, f); assert.ok(r.again); assert.equal(q.state, "opened");
  assert.ok(reloaded);
});

test("the fallback: a placement that looks for no Deep Annex, or finds none in range, keeps 1379's plain crossing exactly", () => {
  for (const seed of ["MEASURE-A", "MEASURE-B", "MEASURE-C"]) {
    const a = farGame(seed, 2).save, b = farGame(seed).save; let plain = 0, deep = 0;
    for (let j = 0; j < 40; j++) { const f = FIELDS[j % FIELDS.length], ox = 170 + ((j * 7) % 61), oy = -30 + ((j * 13) % 61);
      const was = dungeonNear(a, f, j, ox, oy, 0, null), now = dungeonNear(b, f, j, ox, oy, 0, null);
      if (now?.deep) { deep++; assert.ok(cheb(now.rx, now.ry, ox, oy) <= RELIC_LEADS.dungeon.near, "never past today's bound"); assert.ok(!was?.deep); continue; }
      plain++; assert.deepEqual(now, was, `${seed} ${f}: the plain crossing, as before`); }
    assert.ok(plain > deep, `${seed}: most placements stay plain (${plain} plain, ${deep} deep)`);
  }
});

test("an entered or generated crossing is never chosen or changed; a probe writes nothing; old floors regenerate byte for byte", () => {
  const { save } = farGame("MEASURE-B"); const hit = deepRecord("MEASURE-B", true); const base = hit.q.home.deep.base;
  const before = JSON.stringify(save.consequences); const plan = deepRelicPlan(save, base); assert.ok(plan); assert.equal(JSON.stringify(save.consequences), before, "the probe pins nothing");
  assert.deepEqual(deepRelicPlan(save, base), plan, "the same answer");
  // entered: never chosen again
  const s2 = farGame("MEASURE-B").save; s2.consequences.dungeons[base] = { discovered: true, visits: 1, generatorVersion: 5 };
  for (let j = 0; j < 40; j++) { const c = dungeonNear(s2, FIELDS[j % FIELDS.length], j, 180 + j % 21, -10 + (j * 7) % 21); assert.ok(!c || c.deep?.base !== base); }
  // a floor generated with no relic below it, at v 2 and v 3: the same map and history
  const gen = (v) => { const s = farGame("MEASURE-B", v).save, out = []; for (const id of [base, annexFloorId(base, 2), annexFloorId(base, 3), `${annexFloorId(base, 3)}:aperture-annex`]) { out.push(JSON.stringify(generatePinnedDungeon(s, id))); out.push(JSON.stringify(s.consequences.dungeons[id])); } return out; };
  assert.deepEqual(gen(3), gen(2), "no relic placed: every floor and side level as before");
  // a floor already generated never gains the boss: its history has no relicBoss and keeps none
  const { g, save: s3, q } = hit; const f3 = annexFloorId(q.home.deep.base, q.home.deep.floor); s3.consequences.dungeons[f3] = { discovered: true, visits: 1, generatorVersion: 5, deepAnnex: { version: 1, floor: q.home.deep.floor, base: q.home.deep.base } };
  generatePinnedDungeon(s3, f3); assert.equal(s3.consequences.dungeons[f3].relicBoss, undefined); assert.ok(g);
});

test("distances: deep placements stay inside today's bounds, and the plain share is unchanged by them; determinism", () => {
  const run = (seed) => { const { save } = farGame(seed), out = []; for (let j = 0; j < 30; j++) { const f = FIELDS[j % FIELDS.length], ox = 170 + ((j * 11) % 61), oy = -30 + ((j * 5) % 61), c = dungeonNear(save, f, j, ox, oy, 0, null); if (c) { assert.ok(cheb(c.rx, c.ry, ox, oy) <= RELIC_LEADS.dungeon.near); out.push(JSON.stringify(c)); } } return out; };
  assert.deepEqual(run("MEASURE-A"), run("MEASURE-A"), "the same journey places the same way");
  const a = deepRecord("MEASURE-C", false), b = deepRecord("MEASURE-C", false); assert.deepEqual(a.q.home, b.q.home);
});

test("a crossing foreseen as a Deep Annex that is not one on its first generation passes the relic on before anything is laid", () => {
  const hit = deepRecord("MEASURE-C", false); const { save, q } = hit, plain = dungeonNear(farGame("MEASURE-C", 2).save, "plagueMines", 7, 200, 3, 0, null);
  assert.ok(plain && !plain.deep && plain.in !== q.home.deep.base); const was = JSON.stringify(q.home); q.home.deep = { ...q.home.deep, base: plain.in };
  generatePinnedDungeon(save, plain.in); assert.equal(save.consequences.dungeons[plain.in].deepAnnex, false, "a plain crossing");
  assert.notEqual(JSON.stringify(q.home), was, "passed on"); assert.equal(q.state, "waiting"); assert.ok(!Number.isFinite(q.x), "nothing laid");
});

// (2026-12-23, Tim: "the guardians can be on floor 2 or floor 3... the actual relics can be on floor 2 or floor 3... so that you
// don't know where it is") the Deep Annexes round section 200 on one seed, by world.ts's and deep-annex.ts's own hashes
function deepBases(seed, n) {
  const out = [];
  for (let rx = 180; rx <= 230 && out.length < n; rx++) for (let ry = -25; ry <= 25 && out.length < n; ry++) {
    if (!crossingRolled(seed, rx, ry, 1)) continue; const C = CROSSING_ROLLS[0], r = rng(`${seed}:${C.key}:g1:${rx}:${ry}`); if (r() >= C.chance) continue; r();
    const id = dungeonId(seed, 1, rx, ry, `dungeon-g1-${rx}-${ry}-${Math.floor(r() * 1e6)}`); if (annexRecord(seed, id, chasmRoll(seed, id, starPlaceOfId({ seed, atlas: {} }, id)))) out.push({ id, rx, ry });
  }
  return out;
}
test("boss-guarded relics land on floor 2 and on floor 3, rolled per crossing", () => {
  const floors = { 2: 0, 3: 0 }, boss = { 2: 0, 3: 0 }, { save } = farGame("BOSS-FLOORS");
  for (const b of deepBases("BOSS-FLOORS", 60)) { const p = deepRelicPlan(save, b.id); if (!p) continue; floors[p.floor]++; if (p.boss) boss[p.floor]++; assert.deepEqual(deepRelicPlan(save, b.id), p, "the same answer"); }
  assert.ok(floors[2] > 0 && floors[3] > 0, `relics on both floors (${JSON.stringify(floors)})`); assert.ok(boss[2] > 0 && boss[3] > 0, `bosses on both floors (${JSON.stringify(boss)})`);
});
test("a relic's lair beast on a Starfield floor that comes to rest over the stars is set back on a walkway", () => {
  const b = deepBases("BOSS2", 1)[0]; let save: any = freshSave(); save.seed = "BOSS2"; save = migrateSave(save) || save; save.seed = "BOSS2"; save.level = 30;
  const fid = b.id + ":annex2"; save.consequences.dungeons[fid] = { discovered: true, bypassed: false, visits: 1, abandoned: 0, guardianDefeated: false, resolved: false, visitOpen: true, relicBoss: { v: D.v, row: "mountainTurtle" } };
  Object.assign(save.session, { activeDungeonId: fid, area: "dungeon", dungeonReturn: { rx: b.rx, ry: b.ry, x: 16, y: 16 } }); save.position = { area: "dungeon", rx: b.rx, ry: b.ry, x: 4, y: 4 };
  const g: any = new Game(save, 0); g.rx = b.rx; g.ry = b.ry; g.area = "dungeon"; g.loadArea("dungeon", false); assert.equal(H(save, fid).deepAnnex.floor, 2); assert.ok(g.map.tiles.some((t) => t.chasm), "a Starfield floor");
  const e = g.enemies.find((x) => x.deepLair === "mountainTurtle"); assert.ok(e, "the lair beast is the floor's guardian"); const W = g.map.width;
  const star = g.map.tiles.find((t) => t.chasm && g.map.tiles.some((u) => !u.chasm && !u.blocked && Math.max(Math.abs(u.x - t.x), Math.abs(u.y - t.y)) <= 3)); e.x = star.x + .5; e.y = star.y + .5; Object.assign(e, { aloft: false, untargetable: false });
  g.containDeepLair(); const under = g.map.tiles[Math.floor(e.y) * W + Math.floor(e.x)]; assert.ok(under && !under.chasm && !under.blocked, "back on a walkway");
});
test("below level 6 inside a Deep Annex the spider still speaks: in this dungeon at first, then the floor and the way to its stair or starburst", () => {
  const hit = deepRecord("MEASURE-C", false); const { g, save, f, q } = hit, sp = save.relicHunt.spider; let t = 1000;
  save.relicHunt.rehome.charges = 3; const row = relicPickList(g, 1e4).rows.find((r) => r.field === f); assert.ok(row, "in the picker"); assert.ok(pickRelicHunt(g, row.id).ok, "picked");
  g.rx = q.rx; g.ry = q.ry; g.loadArea("overworld"); const door = g.map.objects.find((o) => o.id === q.home.door); at(g, door); assert.ok(g.interact(door.actions?.[0] || "enter", door.id)?.ok);
  const look = (level) => { Object.assign(sp, { level }); const S = relicRuntime(g); S.guideSaid = ""; g.message = ""; for (let i = 0; i < 30; i++) { t += 50; g.enemies = []; g.update(.05, idle, t); } return S; };
  let S = look(1); assert.equal(S.guideLine, "dungeon", "level 1: in this dungeon"); assert.match(RELIC_GUIDE.words.dungeon, /in this dungeon/); assert.equal(S.target, null);
  S = look(5); assert.equal(S.guideLine, "deepFloor", "level 5: the floor it lies below and a way"); assert.equal(S.guideFloor, q.home.deep.floor); assert.ok(S.target, "it points");
  assert.match(RELIC_GUIDE.words.deepFloor(S.guideFloor, S.guideWay), new RegExp(`below, off floor ${q.home.deep.floor} of this dungeon`));
  const st = annexStep(save, g.map, q); assert.equal(st.step, "guardian"); const a = Math.atan2(S.target.y - g.player.y, S.target.x - g.player.x), b = Math.atan2(st.y - g.player.y, st.x - g.player.x);
  assert.ok(Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))) <= Math.PI / 8 + 1e-6, "toward the way on, within its eight ways");
  S = look(6); assert.equal(S.target.x, st.x); assert.equal(S.target.y, st.y);
});
test("the starburst's Aperture is lifted on the areaId() overlay path too; an area load closes a latched aim mode", () => {
  const hit = deepRecord("MEASURE-C", false); const { g, save, q } = hit, d = q.home.deep;
  down(g, save, q, { stop: d.floor });
  g.map.objects = g.map.objects.filter((o) => !/^aperture-/.test(String(o.id))); g.areaId(); const rift = g.map.objects.find((o) => o.kind === "apertureDoor");
  assert.ok(rift, "laid again by the fallback"); assert.equal(rift.apertureRequired, 0); assert.ok(perceived(rift, save));
  g.riftAim = { latched: true }; g.cloneLook = { x: 0, y: 0 }; assert.ok(g.aimLatched()); g.loadArea("dungeon", false); assert.ok(!g.aimLatched(), "closed on a dungeon load");
  g.cloneLook = { x: 0, y: 0 }; g.leaveDungeon(); assert.ok(!g.aimLatched(), "and on the overworld's");
});
test("the Annex Stair sets her at the floor's way in, never at the floor above's spot (where the floor below may have its void)", () => {
  const hit = deepRecord("MEASURE-C", false); const { g, save, q } = hit; g.rx = q.rx; g.ry = q.ry; g.loadArea("overworld"); const door = g.map.objects.find((o) => o.id === q.home.door); at(g, door); g.interact(door.actions?.[0] || "enter", door.id);
  fell(g); const stair = g.map.objects.find((o) => o.kind === "annexStair"); at(g, stair); g.player.x = 28.5; g.player.y = 4.2; const deaths = save.worldFlags?.deaths || 0;
  assert.ok(g.descendAnnex(stair).ok); assert.deepEqual([g.player.x, g.player.y].map(Math.round), [Math.round(g.map.entry.x), Math.round(g.map.entry.y)].map((v, i) => v), "at the way in");
  let t = 9000; for (let i = 0; i < 10; i++) { t += 50; g.update(.05, idle, t); } assert.equal(save.worldFlags?.deaths || 0, deaths, "no fall");
});
