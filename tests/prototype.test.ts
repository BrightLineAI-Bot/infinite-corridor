import test from "node:test";
import { Script } from "node:vm";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { spawn } from "node:child_process";
import assert from "node:assert/strict";
import { renderScaleForViewport, visibleInCamera, presentationBudget } from "../src/renderer.ts";
import {
  generateRegion,
  generateDungeon,
  generateDeepDungeon,
  dungeonId,
  deepDungeonId,
  dungeonDescriptor,
  sectionExits,
  sectionSummary,
  sectionSites,
  regionalThreat,
  perceptionOverlay,
  apertureTier,
  apertureEncounterSpawns,
  perceived,
  wayfindingCues,
  wayfindingCacheStats,
  clearWayfindingCache,
  structureOccupancy,
  validateEnterableStructures,
  WAYGLASS_LATTICE_SIZE,
  wayglassLatticeAnchor,
} from "../src/world.ts";
import { freshSave, migrateSave, normalizeManualWaypoint, SAVE_VERSION } from "../src/types.ts";
import { foundryCandidate, foundryEncounter, validateFoundryCandidate, CREATURE_FOUNDRY_SCHEMA, VIEWPORT_SCHEMA, DOMAIN_SCHEMA, HUNT_INSTANCE_SCHEMA, ensureViewportState, acceptViewportHunt, archiveViewportHunt, completeViewportHunt, foundryTrialDecision, domainTopology, domainEncounterPlan, completeDomainBoss, manifestationMechanics, ensureHuntInstance, beginHuntInstance, abandonHuntInstance, completeHuntInstance, cleanupHuntInstance, recordPeoplePlace, selectHuntDestination, resolveHuntDestination, ordinaryHuntSuitability, huntIntegrationDiagnostics } from "../src/foundry.ts";
import { recordRevelationLead, completeRevelationArc, storySiteFor, recordSectionVisit, worldStewardReport, CORRIDOR_STORY_SCHEMA, STEWARD_SCHEMA } from "../src/story.ts";
import { serializeSave, deserializeSave, normalizeSettings, effectiveQuality, journeyMetadata, createSlotWriteCoordinator, slotKey, createExclusiveOperation, commitNewJourneyTransition } from "../src/persistence.ts";
import { dodge, createCombatant, CREATURE_TRAITS, CREATURE_FORMS, enemyBodyRadius, MELEE_PATTERNS } from "../src/combat.ts";
import { isPackKind } from "../src/monster-pack.ts";
import { generateItem, isValidItem, SPELLS, itemTier, itemScore, affixValue, compareItemStats, normalizeItemUpgrade, upgradeCost, upgradeEquipment, APERTURE_SKILLS, apertureBand, learnApertureSkill } from "../src/items.ts";
import{ELITE_DEFINITIONS,eliteVariant,eliteThreat,freshEliteState,ensureEliteState,recordPortalPrey,applyPoison,tickEliteStatus,cleansePoison,addEliteHazard,tickEliteHazards,completeElite}from'../src/elites.ts';
import {
  Game,
  moveAxis,
  updateEnemyAI,
  shouldSimulateEnemy,
  activeDungeonEnemies,
  alertEnemy,
  enemyProjectilePattern,
  settlementSanctuary,
  enforceSanctuary,
  attackInRange,
  enemyDangerRadius,
  selectMeleeAim,
  selectRangedAim,
  updateTraps,
  actionReadiness,
  settleProgression,
  awardExperience,
  characterStats,
  syncCharacterStats,
  footprintOpen,
  tileOpen,
  relocateIfStranded,
  footprintTouchesCanyon,
  footprintHazard,
  footprintInsideStructure,
  projectileTileOpen,
  updateProjectiles,
  updateEffects,
  EQUIPMENT_CAPACITY,
  grantMilestoneGear,
  storeInventoryItem,
  salvageInventoryItem,
  enemyDefeatNotice,
  mapWidth,
  mapHeight,
  deepDungeonProgress,
  applyDeepDungeonProgress,
  completeDeepStory,
  vendorShop,
} from "../src/game.ts";
import { SHELTER_FIXTURES, createShelterFixture, shelterFixtureReport } from "../src/proving-ground-fixtures.ts";
import { LABORATORIES, scenariosForLab, createLabFixture, labReport, teleportTargets } from "../src/proving-ground-labs.ts";
import { rng, pick, hashSeed } from "../src/random.ts";
import { DEEP_ARCHETYPE_IDS, DEEP_STORY_PACKAGES, deepV2Id, deepV2Levels, generateDeepV2Dungeon } from "../src/deep-dungeons.ts";
import { SCENE_DEFINITIONS,freshSceneState,ensureSceneState,sceneVariant,queueScene,commitScene,scenePlaybackPlan,recoverInterruptedScene,apertureRitualState,requestApertureRitual } from "../src/scenes.ts";
import { ARENA_FAMILIES,DUNGEON_ACTIVE_CAP,arenaEligible,generateBespokeArena,arenaDescriptor,generateVariedDungeon,generateUnifiedDungeon,populateDungeonHazards } from "../src/arenas.ts";
import { DUNGEON_CONTRACT_SCHEMA,ORDINARY_GENERATOR_VERSION,annotateDungeon,applyDungeonDiscovery,dungeonDiscoveryReport,dungeonPointDiscovered,dungeonTileVisibility,dungeonTopologyHash,normalizeDungeonDiscovery,revealDungeonAt } from "../src/dungeon-framework.ts";
import {
  normalizeVector,
  shapeStick,
  smoothAxis,
  dragVector,
} from "../src/input.ts";
import {
  CONTENT_PACK,
  validateContentPack,
  applyNarrative,
  applyInteraction,
  validActions,
  selectRecordVariant,
  preconditionsMet,
  currentObjective,
  commitRelay,
  dungeonHistory,
  abandonDungeon,
  resolveThread,
  gainAperture,
  progressLead,
} from "../src/interactions.ts";
const idle = () => ({ state: { x: 0, y: 0 }, consume: () => false });
test("regional threat is symmetric and leaves origin unchanged", () => {
  assert.deepEqual(regionalThreat(0, 0), {
    ring: 0,
    hpMultiplier: 1,
    damageMultiplier: 1,
    xpMultiplier: 1,
  });
  assert.deepEqual(regionalThreat(3, 4), regionalThreat(-3, -4));
  assert.ok(regionalThreat(3, 4).hpMultiplier > 1);
});
test("player power outgrows static early-region enemies instead of treadmill scaling",()=>{
  const low=freshSave(),high=freshSave();high.level=50;syncCharacterStats(high);
  const a=new Game(low,0),b=new Game(high,0),earlyA=a.enemies.filter(e=>!e.apertureEncounter).map(e=>[e.kind,e.maxHp,e.damage]),earlyB=b.enemies.filter(e=>!e.apertureEncounter).map(e=>[e.kind,e.maxHp,e.damage]);
  assert.deepEqual(earlyB,earlyA);
  assert.ok(characterStats(high).meleeBonus>characterStats(low).meleeBonus+20);
  assert.ok(characterStats(high).magicBonus>characterStats(low).magicBonus+15);
});
test("Aperture adds rare exceptional encounters without scaling the regular roster",()=>{
  const region=generateRegion("aperture-encounters",0,0,1),counts=[0,0,0,0];
  for(let i=0;i<200;i++)for(const[tier,value]of [[0,0],[1,6],[2,18],[3,36]])counts[tier]+=apertureEncounterSpawns("aperture-encounters",`overworld:${i}:0:g1`,value,region.tiles).length;
  assert.equal(counts[0],0);
  assert.ok(counts[1]>0&&counts[1]<=counts[2]&&counts[2]<=counts[3]);
  const high=Array.from({length:200},(_,i)=>apertureEncounterSpawns("aperture-encounters",`overworld:${i}:0:g1`,36,region.tiles)[0]).find(Boolean);
  assert.equal(high.apertureEncounter,true);assert.equal(high.apertureTier,3);assert.ok(high.threatMultiplier>2);
  assert.deepEqual(generateRegion("aperture-encounters",0,0,1).enemySpawns,region.enemySpawns);
});
test("Aperture overlay is deterministic independent and threshold gated", () => {
  const base = generateDungeon("s", "dungeon:s:g1"),
    a = perceptionOverlay("s", "dungeon:s:g1", base.tiles),
    b = perceptionOverlay("s", "dungeon:s:g1", base.tiles);
  assert.deepEqual(a, b);
  assert.equal(
    base.objects.some((o) => o.kind === "apertureDoor"),
    false,
  );
  const s = migrateSave(freshSave()),
    door = a.objects.find((o) => o.kind === "apertureDoor");
  assert.equal(perceived(door, s), false);
  s.perception.aperture = 18;
  s.session.activeDungeonId = "dungeon:s:g1";
  s.consequences.dungeons[s.session.activeDungeonId] = { resolved: true };
  assert.equal(perceived(door, s), true);
  assert.equal(apertureTier(18), 2);
});
test("completed dungeons reveal a persistent annex and return to the parent", () => {
  const s = freshSave(),
    g = new Game(s, 0),
    gate = g.map.objects.find((o) => o.kind === "dungeon");
  Object.assign(g.player, { x: gate.x, y: gate.y });
  g.interact("enter", gate.id);
  const parent = g.areaId();
  s.perception.aperture = 18;
  dungeonHistory(s, parent).resolved = true;
  g.loadArea("dungeon", false);
  const door = g.map.objects.find((o) => o.kind === "apertureDoor");
  assert.ok(door && perceived(door, s));
  Object.assign(g.player, { x: door.x, y: door.y });
  g.interact("enter", door.id);
  assert.match(g.areaId(), /aperture-annex$/);
  const exit = g.map.objects.find((o) => o.kind === "exit");
  Object.assign(g.player, { x: exit.x, y: exit.y });
  g.interact("exit", exit.id);
  assert.equal(g.areaId(), parent);
});
test("Aperture gains deduplicate and idle time never replaces exploration", () => {
  const s = freshSave(),
    g = new Game(s, 0);
  assert.equal(gainAperture(s, 2, "quest:x"), 2);
  assert.equal(gainAperture(s, 2, "quest:x"), 0);
  assert.equal(s.perception.aperture, 2);
  g.update(600, idle(), 1);
  assert.equal(s.perception.aperture, 2);
  g.setPaused(true, 2);
  g.update(600, idle(), 122);
  assert.equal(s.perception.aperture, 2);
  g.setPaused(false, 123);
  g.update(600, idle(), 724);
  assert.equal(s.perception.aperture, 2);
});
test("fresh outward encounters scale once and exact snapshots win on revisit", () => {
  const s = freshSave(),
    g = new Game(s, 0);
  g.transitionSection(3, 4);
  const e = g.enemies[0],
    scaled = e.maxHp;
  assert.equal(e.threatRing, 5);
  e.hp = 2;
  g.snapshotArea();
  g.loadArea("overworld", false);
  assert.equal(g.enemies[0].hp, 2);
  assert.equal(g.enemies[0].maxHp, scaled);
});
test("regions and dungeons are deterministic", () => {
  assert.deepEqual(generateRegion("s", -7, 9), generateRegion("s", -7, 9));
  assert.deepEqual(generateDungeon("s"), generateDungeon("s"));
});
test("neighbor passages match and are three tiles wide", () => {
  for (let x = -3; x < 4; x++)
    for (let y = -3; y < 4; y++) {
      const a = sectionExits("s", x, y);
      assert.equal(a.east, sectionExits("s", x + 1, y).west);
      assert.equal(a.south, sectionExits("s", x, y + 1).north);
      const r = generateRegion("s", x, y);
      for (let d = -1; d <= 1; d++)
        assert.equal(r.tiles[a.north + d].blocked, false);
    }
});
test("movement transition supports negative coordinates without row wrap", () => {
  const g = new Game(freshSave(), 0);
  g.player.x = 0.01;
  g.player.y = g.map.exits.west;
  g.update(0.1, { state: { x: -1, y: 0 }, consume: () => false }, 10);
  assert.deepEqual([g.rx, g.ry, g.player.x], [-1, 0, 30.75]);
  g.player.y = 0.01;
  g.player.x = g.map.exits.north;
  g.update(0.1, { state: { x: 0, y: -1 }, consume: () => false }, 20);
  assert.deepEqual([g.rx, g.ry], [-1, -1]);
});
test("ordinary movement crosses and returns through every section edge", () => {
  for (const [dx, dy, edge, axis] of [
    [1, 0, "east", "y"],
    [-1, 0, "west", "y"],
    [0, 1, "south", "x"],
    [0, -1, "north", "x"],
  ]) {
    const g = new Game(freshSave(), 0), input = { state: { x: dx, y: dy }, consume: () => false };
    g.player[axis] = g.map.exits[edge];
    if (dx) g.player.x = dx > 0 ? 30.5 : 0.5;
    if (dy) g.player.y = dy > 0 ? 30.5 : 0.5;
    for (let i = 0; i < 180 && g.rx === 0 && g.ry === 0; i++) g.update(1 / 60, input, i * 17);
    assert.deepEqual([g.rx, g.ry], [dx, dy], `failed ${edge} crossing`);
    input.state = { x: -dx, y: -dy };
    for (let i = 0; i < 180 && (g.rx !== 0 || g.ry !== 0); i++) g.update(1 / 60, input, 4000 + i * 17);
    assert.deepEqual([g.rx, g.ry], [0, 0], `failed ${edge} return`);
  }
});
test("wayfinding cues are deterministic and point toward real destinations", () => {
  const s = freshSave(), map = generateRegion(s.seed, 2, 0, s.worldGeneration),
    a = wayfindingCues(s.seed, 2, 0, s.worldGeneration, s, map),
    b = wayfindingCues(s.seed, 2, 0, s.worldGeneration, s, map),
    home = a.find((q) => q.signalKind === "beacon");
  assert.deepEqual(a, b);
  assert.ok(home);
  assert.equal(home.dirX, -1);
  assert.equal(map.tiles[home.y * 32 + home.x].blocked, false);
});
test("section encounter snapshots are independent and exact", () => {
  const g = new Game(freshSave(), 0);
  g.enemies[0].hp = 2;
  g.transitionSection(1, 0);
  g.enemies[0].dead = true;
  g.transitionSection(-1, 0);
  assert.equal(g.enemies[0].hp, 2);
  assert.equal(g.enemies[0].dead, false);
  g.transitionSection(1, 0);
  assert.equal(g.enemies[0].dead, true);
});
test("schema migrations preserve location and select legacy generation zero", () => {
  const s = migrateSave({
    version: 2,
    seed: "old",
    position: { area: "overworld", x: 4, y: 7 },
    session: {
      area: "overworld",
      x: 4,
      y: 7,
      playerRuntime: { hp: 22 },
      areas: {
        "overworld:0:0": { legacy: true },
        "dungeon:old": { dungeon: true },
      },
    },
    explored: {},
  });
  assert.equal(s.version, SAVE_VERSION);
  assert.equal(s.worldGeneration, 0);
  assert.deepEqual(
    [s.session.rx, s.session.ry, s.session.x, s.session.y],
    [0, 0, 4, 7],
  );
  assert.equal(s.session.areas["overworld:0:0:g0"].legacy, true);
  assert.equal(s.session.areas["dungeon:old:g0"].dungeon, true);
});
test("save roundtrip preserves stats equipment and manual waypoint", () => {
  const s = freshSave();
  s.stats.Might = 4;
  s.equipment.primary.power = 9;
  s.manualWaypoint = { kind:"section",area:"overworld",rx:-2,ry:5,label:"Quiet road" };
  const r = deserializeSave(serializeSave(s));
  assert.deepEqual(
    [r.stats.Might, r.equipment.primary.power, r.manualWaypoint.rx],
    [4, 9, -2],
  );
});
test("dungeon exit returns to exact entrance section and position", () => {
  const g = new Game(freshSave(), 0);
  g.rx = -2;
  g.ry = 3;
  g.player.x = 5;
  g.player.y = 5;
  g.interact("enter");
  assert.equal(g.area, "dungeon");
  const exit = g.map.objects.find((o) => o.kind === "exit");
  g.player.x = exit.x;
  g.player.y = exit.y;
  g.interact("exit");
  assert.deepEqual(
    [g.area, g.rx, g.ry, g.player.x, g.player.y],
    ["overworld", -2, 3, 5, 5],
  );
});
test("pause freezes simulation and action deadlines", () => {
  const g = new Game(freshSave(), 100);
  g.player.dodgeReadyAt = 600;
  g.setPaused(true, 200);
  const before = structuredClone(g.enemies);
  g.update(10, { state: { x: 1, y: 1 }, consume: () => false }, 5000);
  g.setPaused(false, 5200);
  assert.deepEqual(g.enemies, before);
  assert.equal(g.player.dodgeReadyAt, 5600);
});
test("exact resume retains section player and enemy state", () => {
  const g = new Game(freshSave(), 100);
  g.transitionSection(-1, 2);
  g.player.x = 12.5;
  g.player.y = 8.25;
  g.enemies[0].hp = 3;
  const r = new Game(
    deserializeSave(serializeSave(g.exportSnapshot(200))),
    900,
  );
  assert.deepEqual(
    [r.rx, r.ry, r.player.x, r.player.y, r.enemies[0].hp],
    [-1, 2, 12.5, 8.25, 3],
  );
});
test("death alone returns to active checkpoint", () => {
  const s = freshSave();
  s.activeCheckpoint = { rx: -4, ry: 6, x: 14, y: 12, name: "Beacon" };
  const g = new Game(s, 0);
  g.rx = 2;
  g.ry = 2;
  g.loadArea("overworld");
  g.player.hp = 0;
  g.update(0, idle(), 1);
  assert.deepEqual([g.rx, g.ry, g.player.x, g.player.y], [-4, 6, 14, 12]);
  assert.equal(s.worldFlags.deaths, 1);
});
test("item generation remains table-valid", () => {
  for (let i = 0; i < 80; i++)
    assert.equal(isValidItem(generateItem(`i${i}`, 2)), true);
});
test("atlas exploration set remains bounded to visited sections", () => {
  const g = new Game(freshSave(), 0);
  for (let i = 0; i < 5; i++) g.transitionSection(1, 0);
  assert.equal(Object.keys(g.save.explored).length, 6);
  assert.equal(g.save.explored["5,0"], true);
  assert.equal(g.save.explored["6,0"], undefined);
});
test("paused snapshot deadlines do not age with wall clock", () => {
  const g = new Game(freshSave(), 100);
  g.player.dodgeReadyAt = 700;
  g.setPaused(true, 200);
  g.exportSnapshot(50000);
  assert.equal(g.save.session.playerRuntime.dodgeCooldown, 500);
});
test("generation zero origin exactly matches the former tile algorithm", () => {
  const seed = "legacy-proof",
    r = rng(`${seed}:region:0:0`),
    expected = [];
  for (let y = 0; y < 32; y++)
    for (let x = 0; x < 32; x++) {
      const edge = r(),
        kind = edge < 0.16 ? "blocked" : pick(r, ["ash", "glass", "ember"]);
      expected.push({ x, y, kind, blocked: kind === "blocked" });
    }
  for (let y = 13; y < 20; y++)
    for (let x = 13; x < 20; x++)
      expected[y * 32 + x] = { x, y, kind: "refuge", blocked: false };
  assert.deepEqual(generateRegion(seed, 0, 0, 0).tiles, expected);
  assert.equal(generateRegion(seed, 0, 0, 0).objects[0].id, "tree-1");
});
test("structured sections use coherent ruins and every spawn or landmark is reachable", () => {
  for (const [rx, ry] of [
    [0, 0],
    [4, -3],
    [-8, 2],
  ]) {
    const r = generateRegion("paths", rx, ry, 1);
    assert.ok(r.ruinCount >= 2 && r.ruinCount <= 3);
    const seen = new Set(["16,16"]),
      q = [[16, 16]];
    while (q.length) {
      const [x, y] = q.shift();
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const a = x + dx,
          b = y + dy,
          k = `${a},${b}`;
        if (
          a >= 0 &&
          a < 32 &&
          b >= 0 &&
          b < 32 &&
          !seen.has(k) &&
          !r.tiles[b * 32 + a].blocked
        ) {
          seen.add(k);
          q.push([a, b]);
        }
      }
    }
    for (const e of [...r.objects, ...r.enemySpawns]) {
      assert.equal(r.tiles[e.y * 32 + e.x].blocked, false);
      assert.ok(
        seen.has(`${e.x},${e.y}`),
        `${e.kind} unreachable at ${rx},${ry}`,
      );
    }
  }
});
test("atlas section summary reports detail flags", () => {
  const s = freshSave();
  s.session.rx = 2;
  s.session.ry = -1;
  s.explored["2,-1"] = true;
  s.checkpoints["2,-1"] = {};
  s.manualWaypoint = { kind:"section",area:"overworld",rx:2,ry:-1,label:"Section 2, -1" };
  const d = sectionSummary(s.seed, 2, -1, s.worldGeneration, s);
  assert.deepEqual(
    [d.rx, d.ry, d.checkpoint, d.current, d.waypoint],
    [2, -1, true, true, true],
  );
  assert.ok(d.terrain && d.landmark);
  assert.ok(d.sites.some((q) => q.kind === "checkpoint"));
});
test("Atlas section sites expose discovered structures at their local coordinates", () => {
  const s=freshSave(),sites=sectionSites("weather-housing",1,1,1,s);
  assert.ok(sites.every((q)=>Number.isFinite(q.x)&&Number.isFinite(q.y)));
  const remembered=structuredClone(s);remembered.checkpoints["9,9"]={rx:9,ry:9,x:7,y:11,name:"Old Glass"};
  assert.ok(sectionSites(remembered.seed,9,9,remembered.worldGeneration,remembered).some((q)=>q.kind==="checkpoint"&&q.x===7&&q.y===11));
});
test("ordinary Wayglass generation is sparse, semantically distinct, and bounded by its deterministic lattice",()=>{
  let checkpoints=0,rests=0,total=0;const points=[];
  for(let y=-20;y<=20;y++)for(let x=-20;x<=20;x++){if(x===0&&y===0)continue;total++;const objects=generateRegion("sparse-wayglass",x,y,1).objects,wayglass=objects.find(o=>o.kind==="checkpoint"),rest=objects.find(o=>o.kind==="shrine");if(wayglass){checkpoints++;points.push({x,y});assert.deepEqual([wayglass.semanticRole,wayglass.spriteIdentity,wayglass.atlasIcon,wayglass.fastTravelEligible,wayglass.respawnEligible],["wayglass","wayglass-beacon","beacon",true,true])}if(rest){rests++;assert.deepEqual([rest.semanticRole,rest.spriteIdentity,rest.atlasIcon,rest.fastTravelEligible,rest.respawnEligible],["rest-point","singing-array","array",false,true])}}
  assert.ok(checkpoints/total>.045&&checkpoints/total<.09);assert.ok(rests>checkpoints*4);for(let my=-4;my<4;my++)for(let mx=-4;mx<4;mx++){const anchor=wayglassLatticeAnchor("sparse-wayglass",mx*WAYGLASS_LATTICE_SIZE,my*WAYGLASS_LATTICE_SIZE,1);assert.ok(generateRegion("sparse-wayglass",anchor.x,anchor.y,1).objects.some(o=>o.kind==="checkpoint"))}for(let y=-15;y<=15;y++)for(let x=-15;x<=15;x++)assert.ok(Math.min(...points.map(p=>Math.max(Math.abs(p.x-x),Math.abs(p.y-y))))<=WAYGLASS_LATTICE_SIZE-1);
});
test("Atlas details do not reveal unvisited generated terrain",()=>{
  const source=readFileSync(new URL("../src/main.ts",import.meta.url),"utf8");
  assert.match(source,/if \(!save\.explored\[key\]\)/);
  assert.match(source,/uncharted\. No terrain or landmark data has been recorded/);
  const guard=source.indexOf("if (!save.explored[key])"),summary=source.indexOf("sectionSummary(save.seed",guard);
  assert.ok(guard>=0&&summary>guard);
});
test("input math normalizes diagonals, shapes dead zone, and smooths", () => {
  const n = normalizeVector(1, 1);
  assert.ok(Math.abs(Math.hypot(n.x, n.y) - 1) < 1e-9);
  assert.deepEqual(shapeStick(0.05, 0.05), { x: 0, y: 0 });
  assert.ok(shapeStick(0.8, 0).x > 0.4);
  assert.ok(smoothAxis(0, 1, 0.1) > 0 && smoothAxis(0, 1, 0.1) < 1);
  assert.ok(dragVector(26, 0).x > 0.35);
  assert.ok(smoothAxis(0, 1, 1 / 60) > 0.35);
});
test("sprite-footprint movement slides along walls without visual overlap or tunneling", () => {
  const map = {
      tiles: Array.from({ length: 25 }, (_, i) => ({ blocked: i % 5 === 2 })),
    },
    e = { x: 1, y: 1 };
  moveAxis(e, 1, 0.4, map, 5);
  assert.ok(e.x <= 1.24, "right foot must stop at the wall face");
  assert.ok(e.y > 1.3, "free axis should continue sliding");
  const before = e.x;
  moveAxis(e, 3, 0, map, 5);
  assert.equal(
    e.x,
    before,
    "large dodge step must not tunnel through the wall",
  );
});
test("enemy patrol moves but never enters blocked tiles", () => {
  const map = {
      tiles: Array.from({ length: 25 }, (_, i) => ({ blocked: i % 5 === 4 })),
    },
    e = {
      id: "ashling-a",
      kind: "ashling",
      x: 2,
      y: 2,
      cooldown: 0,
      telegraph: 0,
      range: 0,
    };
  const p = { x: 20, y: 20 };
  for (let i = 0; i < 30; i++) updateEnemyAI(e, p, map, 5, 0.1, i * 100);
  assert.ok(Math.hypot(e.x - 2, e.y - 2) > 0);
  assert.equal(map.tiles[Math.floor(e.y) * 5 + Math.floor(e.x)].blocked, false);
});
test("enemy impact rechecks range after telegraph", () => {
  const map = {
      tiles: Array.from({ length: 100 }, () => ({ blocked: false })),
    },
    e = {
      id: "warden",
      kind: "sparkWarden",
      x: 2,
      y: 2,
      cooldown: 0,
      telegraph: 0.01,
      range: 3,
    },
    p = { x: 2, y: 2 };
  p.x = 9;
  assert.equal(updateEnemyAI(e, p, map, 10, 0.02, 100), false);
  assert.equal(attackInRange(e, p), false);
});

test("enemy hits apply brief capped stagger while bosses recover faster",()=>{
 const map={tiles:Array.from({length:100},()=>({kind:"ash",blocked:false}))},player={x:5,y:5};
 const ordinary=createCombatant("ashling",4,5),boss=createCombatant("riftColossus",4,5,true);
 ordinary.hitStun=.22;boss.hitStun=.12;const ox=ordinary.x,bx=boss.x;
 assert.equal(updateEnemyAI(ordinary,player,map,10,.1,100),false);assert.equal(ordinary.x,ox);assert.equal(ordinary.ai.mode,"stagger");
 assert.equal(updateEnemyAI(boss,player,map,10,.13,100),false);assert.notEqual(boss.x,bx);assert.equal(boss.hitStun,0);
});
test("narrative pack validates, selection is deterministic, and effects are one-time", () => {
  assert.equal(validateContentPack(CONTENT_PACK), true);
  const s = freshSave(),
    o = { id: "shrine-1", kind: "shrine" };
  const r = CONTENT_PACK.records[0];
  assert.equal(
    selectRecordVariant(r, "one", s),
    selectRecordVariant(r, "one", s),
  );
  const a = applyNarrative(o, "inspect", s, "shrine-1:inspect"),
    hp = s.hp,
    journal = s.narrative.journal.length,
    b = applyNarrative(o, "inspect", s, "shrine-1:inspect");
  assert.equal(a.ok, true);
  assert.equal(b.duplicate, true);
  assert.equal(s.hp, hp);
  assert.equal(s.narrative.journal.length, journal);
  assert.equal(s.narrative.facts["array.heard"], true);
});
test("v3 migration creates valid narrative state without losing progress", () => {
  const s = migrateSave({
    ...freshSave(),
    version: 3,
    narrative: undefined,
    xp: 44,
  });
  assert.equal(s.version, SAVE_VERSION);
  assert.equal(s.xp, 44);
  assert.ok(Array.isArray(s.narrative.journal));
  assert.equal(s.narrative.schema, "infinite-corridor-narrative/1.0.0");
});
test("narrative preconditions are explicit and deterministic", () => {
  const s = freshSave(),
    r = { when: { fact: "gate.ready", equals: true } };
  assert.equal(preconditionsMet(r, s), false);
  s.narrative.facts["gate.ready"] = true;
  assert.equal(preconditionsMet(r, s), true);
  assert.equal(
    preconditionsMet({ when: { factAbsent: "gate.ready" } }, s),
    false,
  );
});
test("Vela remains interactable after speech while narrative effects dedupe globally", () => {
  const s = freshSave(),
    vela = generateRegion(s.seed, 0, 0, 1).objects.find(
      (o) => o.id === "vendor-vela",
    );
  const first = applyInteraction(vela, "speak", s, "overworld:0:0:g1"),
    journal = s.narrative.journal.length,
    second = applyInteraction(vela, "speak", s, "overworld:0:0:g1");
  assert.equal(first.ok, true);
  assert.equal(second.duplicate, true);
  assert.equal(vela.state, "calm");
  assert.deepEqual(validActions(vela, s), ["speak", "trade"]); // Tim 2026-11-20: townsfolk cannot be attacked (was ["speak", "trade", "attack"])
  assert.equal(s.narrative.journal.length, journal);
  applyInteraction(vela, "speak", s, "overworld:1:0:g1");
  assert.equal(s.narrative.journal.length, journal);
});
test("stick shaping caps extreme cardinal and diagonal input", () => {
  for (const [x, y] of [
    [5, 0],
    [3, 4],
    [5, 5],
  ]) {
    const v = shapeStick(x, y);
    assert.ok(Math.hypot(v.x, v.y) <= 1 + 1e-12);
    assert.ok(Math.abs(v.x * y - v.y * x) < 1e-9);
  }
});
test("game defensively caps movement input and uses deliberate pacing", () => {
  const g = new Game(freshSave(), 0),
    x = g.player.x,
    y = g.player.y;
  g.map.tiles.fill({ blocked: false });
  g.update(1, { state: { x: 5, y: 0 }, consume: () => false }, 1);
  assert.ok(Math.abs(g.player.x - x - 2.4) < 1e-9);
  assert.equal(g.player.y, y);
  g.player.dodgeUntil = 1000;
  g.player.dodgeX = 1;
  g.player.dodgeY = 0;
  const before = g.player.x;
  g.update(0.5, { state: { x: 1, y: 0 }, consume: () => false }, 10);
  assert.ok(Math.abs(g.player.x - before - 2.4) < 1e-9);
});
test("enemy telegraph impacts once then respects recovery", () => {
  const map = {
      tiles: Array.from({ length: 100 }, () => ({ blocked: false })),
    },
    e = {
      id: "ash",
      kind: "ashling",
      x: 2,
      y: 2,
      cooldown: 0,
      telegraph: 0.01,
      range: 0,
    },
    p = { x: 2.5, y: 2 };
  assert.equal(updateEnemyAI(e, p, map, 10, 0.02, 10), true);
  assert.equal(e.telegraph, 0);
  assert.equal(e.cooldown, 1.9);
  for (let i = 0; i < 10; i++)
    assert.equal(updateEnemyAI(e, p, map, 10, 0.1, 20 + i), false);
});
test("legacy negative telegraph normalizes and wall rejects impact", () => {
  const map = { tiles: Array.from({ length: 25 }, () => ({ blocked: false })) },
    e = {
      id: "legacy",
      kind: "sparkWarden",
      x: 1.2,
      y: 2.2,
      cooldown: 0,
      telegraph: -4,
      range: 5,
    },
    p = { x: 3.2, y: 2.2 };
  map.tiles[2 * 5 + 2].blocked = true;
  updateEnemyAI(e, p, map, 5, 0, 0);
  assert.equal(e.telegraph, 0);
  e.telegraph = 0.01;
  assert.equal(updateEnemyAI(e, p, map, 5, 0.02, 10), false);
  assert.equal(e.telegraph, 0);
});
test("post-hit immunity prevents simultaneous burst and death grants protection", () => {
  const s = freshSave(),
    g = new Game(s, 0);
  g.map.tiles.fill({ blocked: false });
  g.enemies = [0, 1].map((i) => ({
    id: "e" + i,
    kind: "ashling",
    x: g.player.x + 0.2,
    y: g.player.y,
    hp: 1,
    maxHp: 1,
    damage: 5,
    range: 0,
    cooldown: 0,
    telegraph: 0.01,
    dead: false,
    ai: { homeX: g.player.x, homeY: g.player.y, phase: 0 },
  }));
  const hp = g.player.hp;
  g.update(0.02, idle(), 100);
  assert.equal(g.player.hp, hp - 5);
  g.player.hp = 0;
  let reset = false;
  g.update(
    0,
    {
      state: { x: 1, y: 1 },
      consume: () => false,
      reset: () => {
        reset = true;
      },
    },
    200,
  );
  assert.equal(reset, true);
  assert.equal(g.player.invulnerableUntil, 2200);
  assert.match(g.message, /Felled — recovered at .*protected briefly/);
});
test("v4 migration adds consumables without losing progress", () => {
  const old = freshSave();
  old.version = 4;
  old.xp = 77;
  delete old.consumables;
  const s = migrateSave(old);
  assert.equal(s.version, SAVE_VERSION);
  assert.equal(s.xp, 77);
  assert.deepEqual(s.consumables, {
    restorativeDraught: 3,
    ironbarkTonic: 1,
    lumenPhial: 1,
    crossingSigil: 0,
    clearrootAmpoule: 0,
  });
});
test("draught heals without waste and tonic persists remaining guard", () => {
  const s = freshSave(),
    g = new Game(s, 0);
  assert.equal(g.useConsumable("restorativeDraught"), false);
  assert.equal(s.consumables.restorativeDraught, 3);
  g.player.hp = 20;
  assert.equal(g.useConsumable("restorativeDraught"), true);
  assert.deepEqual([g.player.hp, s.consumables.restorativeDraught], [50, 2]);
  assert.equal(g.useConsumable("ironbarkTonic"), true);
  g.update(5, idle(), 10);
  const r = new Game(deserializeSave(serializeSave(g.exportSnapshot(10))), 100);
  assert.equal(r.guardRemaining, 40);
});
test("stationary dodge uses movement memory and moves immediately", () => {
  const g = new Game(freshSave(), 0);
  g.map.tiles.fill({ blocked: false });
  g.player.facing = "left";
  g.player.lastMoveVector = { x: 1, y: 0 };
  const x = g.player.x;
  let used = false;
  g.update(
    0.1,
    {
      state: { x: 0, y: 0 },
      consume: (k) => k === "dodge" && !used && (used = true),
    },
    10,
  );
  assert.ok(g.player.x > x);
  assert.equal(g.player.dodgeX, 1);
});
test("jump ignores melee impact while spark ranged attacks launch visible bolts", () => {
  const make = (kind) => {
    const g = new Game(freshSave(), 0);
    g.map.tiles.fill({ blocked: false });
    g.rx=2;
    g.enemies = [
      {
        id: kind,
        kind,
        x: g.player.x + 0.1,
        y: g.player.y,
        hp: 10,
        maxHp: 10,
        damage: 10,
        range: kind === "sparkWarden" ? 5 : 0,
        cooldown: 0,
        telegraph: 0.01,
        dead: false,
        ai: { homeX: g.player.x, homeY: g.player.y, phase: 0 },
      },
    ];
    g.jumpUntil = 1000;
    return g;
  };
  const melee = make("ashling"),
    hp = melee.player.hp;
  melee.update(0.02, idle(), 100);
  assert.equal(melee.player.hp, hp);
  const ranged = make("sparkWarden");
  ranged.update(0.02, idle(), 100);
  assert.equal(ranged.player.hp, hp);
  assert.equal(ranged.projectiles.length,1);
  ranged.update(0.02,idle(),120);
  assert.equal(ranged.player.hp,hp-10);
});
test("guard reduces damage then expires", () => {
  const s = freshSave(),
    g = new Game(s, 0);
  g.map.tiles.fill({ blocked: false });
  g.guardRemaining = 1;
  g.enemies = [
    {
      id: "e",
      kind: "ashling",
      x: g.player.x + 0.1,
      y: g.player.y,
      hp: 10,
      maxHp: 10,
      damage: 10,
      range: 0,
      cooldown: 0,
      telegraph: 0.01,
      dead: false,
      ai: { homeX: g.player.x, homeY: g.player.y, phase: 0 },
    },
  ];
  g.update(0.02, idle(), 10);
  assert.equal(g.player.hp, 53);
  g.player.invulnerableUntil = 0;
  g.enemies[0].telegraph = 0.01;
  g.update(1.1, idle(), 2000);
  assert.equal(g.player.hp, 43);
});
test("enemy strike is persisted as remaining-time state", () => {
  const g = new Game(freshSave(), 0),
    e = g.enemies[0];
  e.strike = 0.2;
  const restored = new Game(
    deserializeSave(serializeSave(g.exportSnapshot(10))),
    999,
  );
  assert.equal(restored.enemies[0].strike, 0.2);
});
test("player attack animation remains relative across pause and reload", () => {
  const g = new Game(freshSave(), 100);
  g.player.attackUntil = 340;
  g.setPaused(true, 200);
  assert.equal(g.exportSnapshot(9999).session.playerRuntime.attackMotion, 140);
  g.setPaused(false, 1200);
  assert.equal(g.player.attackUntil, 1340);
  const restored = new Game(
    deserializeSave(serializeSave(g.exportSnapshot(1250))),
    5000,
  );
  assert.equal(restored.player.attackUntil, 5090);
});
test("v5 to v8 retains explicit zero supplies and ranged state", () => {
  const old = freshSave();
  old.version = 5;
  old.consumables = { restorativeDraught: 0, ironbarkTonic: 0 };
  const s = migrateSave(old);
  assert.equal(s.version, SAVE_VERSION);
  assert.deepEqual(s.consumables, {
    restorativeDraught: 0,
    ironbarkTonic: 0,
    lumenPhial: 1,
    crossingSigil: 0,
    clearrootAmpoule: 0,
  });
  assert.equal(s.activeWeaponSlot, "primary");
  assert.deepEqual(s.lastAim, { x: 0, y: 1 });
});
test("death tops draughts to two without reducing larger stacks", () => {
  for (const [count, want] of [
    [0, 2],
    [1, 2],
    [2, 2],
    [3, 3],
  ]) {
    const s = freshSave(),
      g = new Game(s, 0);
    s.consumables.restorativeDraught = count;
    g.player.hp = 0;
    g.update(0, idle(), 1);
    assert.equal(s.consumables.restorativeDraught, want);
    assert.match(g.message, count < 2 ? /replenished to 2/ : /Felled/);
  }
});
test("projectile direction and swept collision are deterministic", async () => {
  const { projectileDirection, updateProjectiles } = await import(
    "../src/game.ts"
  );
  assert.deepEqual(projectileDirection(0, 0, "left"), { x: -1, y: 0 });
  const map = { tiles: Array.from({ length: 25 }, () => ({ blocked: false })) },
    enemy = { id: "e", x: 3, y: 2, hp: 5, maxHp: 5, dead: false };
  map.tiles[2 * 5 + 2].blocked = true;
  let rewards = 0,
    p = [{ x: 1.2, y: 2.45, dx: 1, dy: 0, speed: 20, life: 2, damage: 9 }];
  p = updateProjectiles(p, [enemy], map, 5, 0.2, () => rewards++);
  assert.equal(enemy.hp, 5);
  assert.equal(rewards, 0);
  assert.equal(p.length, 0);
  map.tiles[2 * 5 + 2].blocked = false;
  p = [{ x: 1.2, y: 2.45, dx: 1, dy: 0, speed: 20, life: 2, damage: 9 }];
  updateProjectiles(p, [enemy], map, 5, 0.2, () => rewards++);
  assert.equal(enemy.dead, true);
  assert.equal(rewards, 1);
});
test("tool profiles support distinct straight and boomerang flight paths", async()=>{
  const {rangedWeapon}=await import("../src/items.ts"),{updateProjectiles}=await import("../src/game.ts"),
    map={tiles:Array.from({length:49},()=>({blocked:false}))},
    enemy={id:"turn-target",x:1.7,y:2,hp:30,maxHp:30,dead:false},
    shot={x:1.2,y:2.45,dx:1,dy:0,speed:4,life:2,damage:6,path:"boomerang",turnAfter:.6,age:0,returning:false,hits:{}};
  assert.equal(rangedWeapon({id:"spark-coil"}).path,"straight");
  assert.equal(rangedWeapon({name:"Lumen Spindle"}).path,"boomerang");
  let active=updateProjectiles([shot],[enemy],map,7,.25);
  assert.equal(enemy.hp,24);
  assert.equal(active.length,1);
  assert.equal(active[0].returning,false);
  active=updateProjectiles(active,[enemy],map,7,.4);
  assert.equal(active[0].returning,true);
  assert.equal(active[0].dx,-1);
  assert.equal(enemy.hp,24);
});
test("Rift Bombard detonates once at its aimed endpoint with a localized blast",async()=>{
  const {rangedWeapon}=await import("../src/items.ts"),{updateProjectiles}=await import("../src/game.ts"),w=rangedWeapon({name:"Rift Bombard"}),map={tiles:Array.from({length:49},()=>({blocked:false}))};
  assert.equal(w.path,"grenade");let blasts=0,p=[{id:"g",x:1,y:2,dx:1,dy:0,speed:4,life:.25,damage:16,path:"grenade",blastRadius:w.radius}];
  p=updateProjectiles(p,[],map,7,.25,()=>{},shot=>{blasts++;assert.equal(shot.blastRadius,2.15)});
  assert.equal(p.length,0);assert.equal(blasts,1);
});
test("Rift Bombard detonates on the first enemy it collides with while a dodged shot continues",()=>{
  const map={tiles:Array.from({length:49},()=>({blocked:false}))},target={id:"impact-target",x:2,y:2,hp:40,maxHp:40,dead:false};
  let blasts=0,impact=null,shot={id:"bombard-hit",x:1,y:2.45,dx:1,dy:0,speed:8,life:1,damage:16,path:"grenade",blastRadius:2.15};
  let active=updateProjectiles([shot],[target],map,7,.25,()=>{},p=>{blasts++;impact={x:p.x,y:p.y}});
  assert.equal(active.length,0);assert.equal(blasts,1);assert.equal(target.hp,40);assert.equal(target.aggro,true);assert.ok(impact.x>1&&impact.x<3);
  const dodged={id:"dodged-target",x:2,y:4,hp:40,maxHp:40,dead:false};
  shot={id:"bombard-miss",x:1,y:2.45,dx:1,dy:0,speed:2,life:1,damage:16,path:"grenade",blastRadius:2.15};
  active=updateProjectiles([shot],[dodged],map,7,.25,()=>{},()=>blasts++);
  assert.equal(active.length,1);assert.equal(blasts,1);assert.equal(dodged.hp,40);
});
test("shop is deterministic, capped, affordable, and persisted", async () => {
  const { velaShop, buyFromVela } = await import("../src/game.ts"),
    s = freshSave(),
    a = structuredClone(velaShop(s));
  assert.deepEqual(a, velaShop(s));
  s.currency = 30;
  assert.equal(buyFromVela(s, "restorativeDraught", 5).quantity, 5);
  assert.deepEqual([s.currency, s.consumables.restorativeDraught], [15, 8]);
  s.consumables.restorativeDraught = 99;
  assert.equal(buyFromVela(s, "restorativeDraught").ok, false);
  s.currency = 100;
  const tonicStock=velaShop(s).limited.ironbarkTonic;
  assert.equal(buyFromVela(s, "ironbarkTonic", 99).quantity, tonicStock);
  assert.equal(buyFromVela(s, "ironbarkTonic").ok, false);
  const item = velaShop(s).equipment[0],
    r = buyFromVela(s, item.id);
  assert.equal(r.ok, true);
  assert.equal(buyFromVela(s, item.id).ok, false);
  const round = deserializeSave(serializeSave(s));
  assert.deepEqual(round.shop, s.shop);
});
test("vendor essentials remain while limited stock and equipment rotate with exploration",async()=>{
  const {velaShop}=await import("../src/game.ts"),s=freshSave(),first=structuredClone(velaShop(s));
  for(let i=0;i<4;i++)s.explored[`${i+1},0`]=true;
  const next=velaShop(s);
  assert.equal(next.rotation,1);assert.notDeepEqual(next.equipment.map(i=>i.id),first.equipment.map(i=>i.id));assert.ok(next.limited.ironbarkTonic>=1);assert.ok(next.limited.lumenPhial>=1);
});
test("activated sparse Wayglass is physically restored after generation changes",()=>{
  const s=freshSave();s.session.rx=11;s.session.ry=13;s.checkpoints["11,13"]={rx:11,ry:13,x:8,y:9,name:"Remembered Light"};const g=new Game(s,0);g.rx=11;g.ry=13;g.loadArea("overworld",false);const mark=g.map.objects.find(o=>o.kind==="checkpoint");assert.ok(mark);assert.equal(mark.name,"Remembered Light");assert.equal(g.map.tiles[9*32+8].blocked,false);
});
test("supply cache is stable, reachable, and collected once", () => {
  const s = freshSave(),
    r = generateRegion(s.seed, 4, -3, 1),
    o = r.objects.find(
      (x) => x.kind === "supplyCache" || x.kind === "weaponCache",
    );
  assert.ok(o);
  assert.equal(r.tiles[o.y * 32 + o.x].blocked, false);
  const g = new Game(s, 0);
  g.rx = 4;
  g.ry = -3;
  g.loadArea("overworld");
  const q = g.map.objects.find((x) => x.id === o.id);
  g.player.x = q.x;
  g.player.y = q.y;
  const first = g.interact("collect");
  assert.equal(first.ok, true);
  g.snapshotArea();
  g.loadArea("overworld", false);
  const restored = g.map.objects.find((x) => x.id === o.id);
  assert.equal(restored.state, "used");
  assert.deepEqual(validActions(restored, s), []);
});
test("primary profiles respect direction arc reach and walls", async () => {
  const { primaryAttackHits } = await import("../src/game.ts"),
    { primaryProfile } = await import("../src/items.ts"),
    map = { tiles: Array.from({ length: 49 }, () => ({ blocked: false })) },
    p = { x: 2, y: 3, facing: "right" },
    front = { id: "f", x: 3.3, y: 3, hp: 9 },
    side = { id: "s", x: 2, y: 4.4, hp: 9 },
    far = { id: "x", x: 4.1, y: 3, hp: 9 };
  assert.deepEqual(
    primaryAttackHits(
      p,
      [front, side, far],
      map,
      7,
      primaryProfile({ id: "salvage-blade" }),
      { x: 1, y: 0 },
    ).map((x) => x.id),
    ["f"],
  );
  const overlapping = { id: "overlap", x: 1.65, y: 3, hp: 9 };
  assert.deepEqual(
    primaryAttackHits(
      p,
      [overlapping],
      map,
      7,
      primaryProfile({ id: "salvage-blade" }),
      { x: 1, y: 0 },
    ).map((x) => x.id),
    ["overlap"],
  );
  assert.ok(
    primaryAttackHits(
      p,
      [far],
      map,
      7,
      primaryProfile({ name: "Cinder Pike" }),
      { x: 1, y: 0 },
    ).length,
  );
  assert.ok(
    primaryAttackHits(
      p,
      [side],
      map,
      7,
      primaryProfile({ name: "Verge Cleaver" }),
      { x: 1, y: 0 },
    ).length,
  );
  map.tiles[3 * 7 + 3].blocked = true;
  assert.equal(
    primaryAttackHits(
      p,
      [front],
      map,
      7,
      primaryProfile({ id: "salvage-blade" }),
      { x: 1, y: 0 },
    ).length,
    0,
  );
});
test("Tool toggles persistently and aimed taps can repeatedly fire", () => {
  const g = new Game(freshSave(), 0);
  assert.equal(g.fireSecondary(1), false);
  assert.equal(g.save.toolMode, true);
  assert.equal(g.save.aimMode, "tool");
  g.aimAt(g.player.x + 4, g.player.y);
  assert.equal(g.fireSecondary(2, { x: 1, y: 0 }), true);
  assert.equal(g.projectiles.length, 1);
  g.player.attackReadyAt = 0;
  g.aimAt(g.player.x, g.player.y + 4);
  assert.equal(g.fireSecondary(3, { x: 0, y: 1 }), true);
  assert.equal(g.projectiles.length, 2);
  assert.equal(g.save.toolMode, true);
});
test("Ember Ring lingers, pulses once per enemy per pulse, persists, and pauses", () => {
  const g = new Game(freshSave(), 0);
  g.map.tiles.fill({ blocked: false });
  g.enemies = [
    { id: "e", x: g.player.x, y: g.player.y, hp: 50, maxHp: 50, dead: false },
  ];
  assert.equal(g.castSpell(), true);
  g.update(0.1, idle(), 1);
  const hp = g.enemies[0].hp;
  g.update(0.1, idle(), 2);
  assert.equal(g.enemies[0].hp, hp);
  const r = new Game(deserializeSave(serializeSave(g.exportSnapshot(3))), 100);
  assert.equal(r.effects.length, 1);
  r.setPaused(true, 100);
  const life = r.effects[0].life;
  r.update(2, idle(), 200);
  assert.equal(r.effects[0].life, life);
});
test("equipment swaps primary secondary armor and charm safely", async () => {
  const { equipInventoryItem } = await import("../src/game.ts");
  for (const slot of ["primary", "secondary", "armor", "charm"]) {
    const s = freshSave(),
      prior = s.equipment[slot],
      item = {
        id: `new-${slot}`,
        name: `New ${slot}`,
        slot,
        power: 4,
        property: "guard",
      };
    s.inventory = [item];
    assert.equal(equipInventoryItem(s, 0), true);
    assert.equal(s.equipment[slot].id, item.id);
    if (prior) assert.equal(s.inventory[0].id, prior.id);
    else assert.equal(s.inventory.length, 0);
  }
});
test("snapshot immediately persists both timed buffs and deterministic spell ids", () => {
  const s = freshSave(),
    g = new Game(s, 0);
  g.magicBuffRemaining = 17;
  g.castSpell();
  const first = g.effects[0].id;
  g.spellCooldownRemaining = 0;
  g.castSpell();
  assert.notEqual(g.effects[1].id, first);
  const snap = g.exportSnapshot(1);
  assert.equal(snap.magicBuff, 17);
  assert.equal(snap.spellCooldown, 6);
  assert.equal(snap.effectCounter, 2);
});
test("v6 to v8 preserves location ranged aim snapshots and new defaults", () => {
  const o = freshSave();
  o.version = 6;
  o.session.x = 7;
  o.session.y = 9;
  o.pendingAim = { x: 3, y: 4 };
  o.session.areas.keep = { enemies: [] };
  delete o.toolMode;
  const s = migrateSave(o);
  assert.equal(s.version, SAVE_VERSION);
  assert.deepEqual([s.session.x, s.session.y], [7, 9]);
  assert.deepEqual(s.pendingAim, { x: 3, y: 4 });
  assert.ok(s.session.areas.keep);
  assert.equal(s.toolMode, false);
});
test("melee autoaim sees behind excludes walls and range and preserves ranged aim", () => {
  const s = freshSave(),
    g = new Game(s, 0);
  g.map = { tiles: Array.from({ length: 100 }, () => ({ blocked: false })) };
  g.player.x = g.player.y = 4;
  g.player.facing = "right";
  g.enemies = [
    { id: "b", x: 3, y: 4, hp: 99, maxHp: 99, dead: false },
    { id: "a", x: 3, y: 4, hp: 99, maxHp: 99, dead: false },
    { id: "far", x: 9, y: 4, hp: 99, maxHp: 99, dead: false },
  ];
  s.pendingAim = { x: 12, y: 12 };
  s.lastAim = { x: 1, y: 0 };
  const d = selectMeleeAim(g.player, g.enemies, g.map, 10, 2);
  assert.ok(d.x < 0);
  g.primaryAttack(1);
  assert.deepEqual(s.pendingAim, { x: 12, y: 12 });
  assert.deepEqual(s.lastAim, { x: 1, y: 0 });
  assert.equal(g.enemies[0].hp, g.enemies[1].hp);
  g.map.tiles[4 * 10 + 3].blocked = true;
  assert.equal(
    selectMeleeAim(
      g.player,
      [{ id: "w", x: 2, y: 4, dead: false }],
      g.map,
      10,
      3,
    ),
    null,
  );
});
// Tim 2026-11-20: townsfolk cannot be harmed. This test once killed Vela (two "attack"s) and expected the solitary Array
// route; now the strikes are refused, Vela lives and the story stays order-independent and completable.
test("story is global order-independent and remains completable when Vela cannot be attacked", () => {
  const s = freshSave(),
    v = {
      id: "vendor-vela",
      kind: "npc",
      state: "calm",
      actions: ["speak", "attack"],
    };
  assert.equal(applyInteraction(v, "attack", s).ok, false);
  assert.equal(applyInteraction(v, "attack", s).ok, false);
  assert.equal(s.consequences.npcs["vendor-vela"].status, "alive");
  assert.match(currentObjective(s), /question Vela/);
  const sh = { id: "x", kind: "shrine", state: "quiet", actions: ["inspect"] };
  applyInteraction(sh, "inspect", s, "one");
  const n = s.narrative.journal.length;
  applyInteraction({ ...sh, id: "y" }, "inspect", s, "two");
  assert.equal(s.narrative.journal.length, n);
  const chest = {
    id: "dungeon-chest",
    kind: "chest",
    state: "closed",
    actions: ["open"],
  };
  applyInteraction(chest, "open", s, "early");
  s.narrative.facts["crossing.marshal"] = true;
  assert.ok(!validActions(chest, s).includes("open"));
  const restored = commitRelay(
    s,
    "restore",
    dungeonId(s.seed, s.worldGeneration),
  );
  assert.equal(restored.ok, true);
  assert.equal(s.consequences.choices.relay, "restore");
});
test("entrances recipes dungeon identities and snapshots are deterministic and independent", () => {
  const a = generateRegion("S", 4, -3, 1),
    b = generateRegion("S", 4, -3, 1);
  assert.deepEqual(a, b);
  const ids = [
    dungeonId("S", 1, 1, 2, "a"),
    dungeonId("S", 1, 2, 2, "b"),
    dungeonId("S", 1, 3, 2, "c"),
  ];
  for (const id of ids)
    assert.deepEqual(generateDungeon("S", id), generateDungeon("S", id));
  const s = freshSave(),
    g = new Game(s, 0);
  s.session.activeDungeonId = ids[0];
  g.loadArea("dungeon");
  g.enemies[0].hp = 1;
  g.snapshotArea();
  s.session.activeDungeonId = ids[1];
  g.loadArea("dungeon", false);
  assert.notEqual(g.enemies[0].hp, 1);
});
test("trap phases use simulation time reload grace and jump evasion", () => {
  const t = {
      kind: "trap",
      trapType: "spikes",
      x: 1,
      y: 1,
      phase: "armed",
      timer: 0,
      hits: {},
    },
    p = { x: 1, y: 1, hp: 50 };
  updateTraps([t], p, 0.1, false);
  assert.equal(t.phase, "warning");
  assert.equal(t.timer, 0.7);
  const paused = t.timer;
  assert.equal(t.timer, paused);
  updateTraps([t], p, 0.7, true);
  updateTraps([t], p, 0.1, true);
  assert.equal(p.hp, 50);
  const active = {
    ...t,
    phase: "active",
    timer: 0.3,
    hits: {},
    loadGrace: undefined,
  };
  updateTraps([active], p, 0.05, false);
  assert.equal(p.hp, 50);
});
test("vine traversal persists pauses completes and clears safely on death return", () => {
  const s = freshSave();
  s.session.activeDungeonId = dungeonId(s.seed, 1, 2, 2, "vine");
  const g = new Game(s, 0);
  g.loadArea("dungeon", false);
  g.map.objects.push({
    id: "v",
    kind: "vine",
    x: g.player.x,
    y: g.player.y,
    toX: g.player.x + 3,
    toY: g.player.y,
    actions: ["swing"],
  });
  g.interact("swing");
  assert.ok(g.traversal);
  g.setPaused(true, 1);
  const t = g.traversal.t;
  g.update(0.5, idle(), 2);
  assert.equal(g.traversal.t, t);
  const snap = g.exportSnapshot(2);
  const r = new Game(deserializeSave(serializeSave(snap)), 10);
  assert.ok(r.traversal);
  r.setPaused(false, 10);
  r.update(0.8, idle(), 11);
  assert.equal(r.traversal, null);
  r.traversal = { kind: "swing", t: 0.5 };
  r.player.hp = 0;
  r.update(0.01, idle(), 12);
  assert.equal(r.traversal, null);
});
test("Attack and Tool are exclusive persistent aim modes", () => {
  const s = freshSave();
  s.toolMode = true;
  s.aimMode = "tool";
  s.activeWeaponSlot = "secondary";
  s.pendingAim = { x: 30, y: 16 };
  const g = new Game(s, 0);
  assert.equal(g.toggleAttackMode(), "attack");
  assert.equal(s.toolMode, false);
  g.primaryAttack(1);
  assert.equal(s.toolMode, false);
  assert.equal(g.projectiles.length, 1);
  assert.equal(s.pendingAim, null);
  g.fireSecondary(2);
  assert.equal(s.aimMode, "tool");
  assert.equal(s.toolMode, true);
});
test("Attack and Tool buttons execute immediately and keep their selected mode",()=>{
  const g=new Game(freshSave(),0),press=(action)=>({state:{x:0,y:0},consume:key=>key===action});
  g.enemies=[];g.map.tiles.forEach(t=>t.blocked=false);g.save.lastAim={x:1,y:0};
  g.update(.016,press("attack"),1000);
  assert.equal(g.save.aimMode,"attack");assert.ok(g.player.meleeStrike);
  g.player.attackReadyAt=0;g.update(.016,press("tool"),2000);
  assert.equal(g.save.aimMode,"tool");assert.equal(g.save.toolMode,true);assert.equal(g.projectiles.length,1);
  g.player.attackReadyAt=0;g.update(.016,press("tool"),3000);
  assert.equal(g.save.aimMode,"tool");assert.equal(g.projectiles.length,2);
  g.player.attackReadyAt=0;g.update(.016,press("attack"),4000);
  assert.equal(g.save.aimMode,"attack");assert.equal(g.save.toolMode,false);
});
test("constellation combat presses automatically face the nearest valid enemy",()=>{
  const g=new Game(freshSave(),0),press=(action)=>({state:{x:0,y:0},consume:key=>key===action});
  g.map.tiles.forEach(t=>t.blocked=false);Object.assign(g.player,{x:10,y:10,attackReadyAt:0});
  g.save.equipment.primary={id:"primary-cinder-pike",name:"Cinder Pike",slot:"primary",power:1};
  g.enemies=[{id:"far",kind:"ashling",x:14,y:10,hp:30,maxHp:30},{id:"near",kind:"ashling",x:10,y:13,hp:30,maxHp:30}];
  assert.deepEqual(selectRangedAim(g.player,g.enemies,g.map,32,20),{x:0,y:1});
  g.update(.016,press("tool"),1000);assert.equal(g.projectiles.length,1);assert.deepEqual({x:g.projectiles[0].dx,y:g.projectiles[0].dy},{x:0,y:1});
  g.enemies[1].y=11;g.player.attackReadyAt=0;g.update(.016,press("attack"),2000);assert.ok(g.enemies[1].hp<30);assert.equal(g.enemies[0].hp,30);
  g.player.attackReadyAt=0;g.enemies[1].dead=true;g.update(.016,press("tool"),3000);const shot=g.projectiles.at(-1);assert.deepEqual({x:shot.dx,y:shot.dy},{x:1,y:0});
});
test("Act executes immediately stays selected and supports targeted world taps",()=>{
  const g=new Game(freshSave(),0),press=(action)=>({state:{x:0,y:0},consume:key=>key===action});
  g.update(.016,press("interact"),1000);
  assert.equal(g.save.aimMode,"act");assert.equal(g.save.toolMode,false);assert.ok(g.interactionRequested);
  const vela=g.map.objects.find(o=>o.id==="vendor-vela");
  g.interactionRequested=null;const result=g.interactAt(vela.x,vela.y);
  assert.equal(result.ok,true);assert.equal(g.interactionRequested,"vendor-vela");
  g.update(.016,press("attack"),2000);assert.equal(g.save.aimMode,"attack");
});
test("dodge preserves a normalized live diagonal instead of cardinalizing", () => {
  const p = { stamina: 50, facing: "right", lastMoveVector: { x: 0, y: 1 } };
  assert.equal(dodge(p, 10, 0.8, -0.6).ok, true);
  assert.ok(p.dodgeX > 0 && p.dodgeY < 0);
  assert.ok(Math.abs(Math.hypot(p.dodgeX, p.dodgeY) - 1) < 1e-9);
  assert.deepEqual(p.lastMoveVector, { x: p.dodgeX, y: p.dodgeY });
});
test("released-stick dodge falls back to persisted diagonal movement memory", () => {
  const s = freshSave();
  s.session.playerRuntime.lastMoveVector = { x: Math.SQRT1_2, y: Math.SQRT1_2 };
  const g = new Game(s, 0);
  assert.equal(dodge(g.player, 1, 0, 0).ok, true);
  assert.ok(g.player.dodgeX > 0 && g.player.dodgeY > 0);
  assert.ok(Math.abs(g.player.dodgeX - g.player.dodgeY) < 1e-9);
  const snap = g.exportSnapshot(2),
    r = new Game(deserializeSave(serializeSave(snap)), 10);
  r.player.dodgeReadyAt = 0;
  r.player.stamina = 50;
  assert.equal(dodge(r.player, 11, 0.01, 0.01).ok, true);
  assert.ok(r.player.dodgeX > 0 && r.player.dodgeY > 0);
  assert.ok(Math.abs(Math.hypot(r.player.dodgeX, r.player.dodgeY) - 1) < 1e-9);
});
test("procedural score uses evolving harmony filtered ambience restrained percussion and safe mute", async () => {
  const { readFileSync } = await import("node:fs"),
    src = readFileSync(new URL("../src/main.ts", import.meta.url), "utf8");
  assert.match(src, /addEventListener\(["']pointerdown["'],\s*startAmbience/);
  assert.match(src, /chords\s*=\s*\[\s*\[55,\s*82\.41,\s*110,\s*130\.81\]/);
  assert.match(src, /createDynamicsCompressor/);
  assert.match(src, /delay\.delayTime\.value\s*=\s*0?\.37/);
  assert.match(src, /game\.paused/);
  assert.match(src, /linearRampToValueAtTime\(muted\s*\?\s*0\s*:\s*AUDIO_MIX\.master/); // release 327: the louder mix (Tim)
  assert.doesNotMatch(src, /type\s*=\s*["']square["']/);
});
test("enemy danger radius exactly matches attack threshold for melee ranged and bosses", () => {
  for (const e of [{ range: 0 }, { range: 3 }, { range: 8, boss: true }]) {
    const r = enemyDangerRadius(e);
    assert.equal(
      attackInRange({ ...e, x: 0, y: 0 }, { x: r - 0.001, y: 0 }),
      true,
    );
    assert.equal(attackInRange({ ...e, x: 0, y: 0 }, { x: r, y: 0 }), false);
    assert.equal(
      attackInRange({ ...e, x: 0, y: 0 }, { x: r + 0.001, y: 0 }),
      false,
    );
  }
});
test("enemy telegraph duration persists until the exact impact update", () => {
  const map = {
      tiles: Array.from({ length: 100 }, () => ({ blocked: false })),
    },
    e = {
      id: "readable",
      kind: "sparkWarden",
      x: 2,
      y: 2,
      cooldown: 0,
      telegraph: 0.9,
      range: 3,
    },
    p = { x: 3, y: 2 };
  assert.equal(updateEnemyAI(e, p, map, 10, 0.3, 1), false);
  assert.ok(Math.abs(e.telegraph - 0.6) < 1e-9);
  assert.equal(updateEnemyAI(e, p, map, 10, 0.59, 2), false);
  assert.ok(e.telegraph > 0);
  let launched=false;
  assert.equal(updateEnemyAI(e, p, map, 10, 0.02, 3,null,()=>launched=true), false);
  assert.equal(launched,true);
  assert.equal(e.telegraph, 0);
  assert.equal(e.strike, 0.24);
});
test("three identifiable refuge residents and deliberate Act choice preserve neutral state", () => {
  const g = new Game(freshSave(), 0),
    n = g.map.objects.filter((o) => o.kind === "npc");
  assert.equal(n.length, 3);
  for (const o of n) {
    assert.ok(o.name && o.role);
    assert.equal(o.maxHp, 36);
  }
  const v = n.find((o) => o.id === "vendor-vela");
  Object.assign(g.player, { x: v.x, y: v.y });
  g.interact();
  assert.equal(g.interactionRequested, v.id);
  assert.equal(g.save.consequences.npcs[v.id].hp, 36);
  assert.equal(g.shopRequested, undefined);
});
// Tim 2026-11-20: townsfolk cannot be harmed. The four tests here once pinned the old harm system (an "attack" choice
// wounding Vela to 18, Stand down, death, a closed shop and lost reputation; the Refuge falling to occupation monsters on its
// last resident's death; melee collateral killing Vela; projectiles and spell pulses wounding her to 20). They now pin the
// opposite: no source harms a resident, nothing is closed or occupied, and no rewards or journal deaths appear.
test("residents cannot be attacked: no wound, no stand down, the shop stays open, no rewards", async () => {
  const { buyFromVela } = await import("../src/game.ts");
  const s = freshSave(),
    g = new Game(s, 0),
    v = g.map.objects.find((o) => o.id === "vendor-vela");
  Object.assign(g.player, { x: v.x, y: v.y });
  s.currency = 100;
  const xp = s.xp,
    drops = s.dropCounter;
  assert.equal(g.interact("attack", v.id).ok, false);
  assert.equal(g.interact("standDown", v.id).ok, false);
  assert.deepEqual(s.consequences.npcs[v.id], { hp: 36, status: "alive", disposition: "neutral" });
  assert.equal(buyFromVela(s, "restorativeDraught").ok, true);
  assert.equal(s.xp, xp);
  assert.equal(s.dropCounter, drops);
  assert.equal(s.consequences.settlements["ember-refuge"].reputation, 0);
  assert.ok(!s.narrative.journal.some((j) => /^(death|spared):/.test(j.recordId)));
  for (const o of g.map.objects.filter((q) => q.kind === "npc")) assert.ok(!validActions(o, s).some((a) => a === "attack" || a === "standDown"), o.id);
});
test("the refuge never falls and no occupation monsters appear", () => {
  const g = new Game(freshSave(), 0);
  g.reconcileConsequences();
  assert.equal(g.save.consequences.settlements["ember-refuge"].status, "standing");
  assert.equal(g.enemies.filter((e) => String(e.id).startsWith("occupation-")).length, 0);
  assert.equal(g.map.objects.filter((o) => o.kind === "npc" && !o.dead).length, 3);
});
test("melee never harms a neutral resident", () => {
  const g = new Game(freshSave(), 0),
    v = g.map.objects.find((o) => o.id === "vendor-vela");
  g.enemies = [];
  g.map.tiles.fill({ blocked: false });
  Object.assign(g.player, { x: v.x - 1, y: v.y });
  g.save.lastAim = { x: 1, y: 0 };
  g.save.stats.Focus = 30;
  g.primaryAttack(1);
  assert.equal(g.save.consequences.npcs[v.id].status, "alive");
  assert.equal(g.save.consequences.npcs[v.id].hp, 36);
  assert.equal(g.save.xp, 0);
  assert.equal(g.save.dropCounter, 0);
});
test("projectiles and spell pulses never harm residents, across a paused reload", () => {
  for (const cause of ["projectile", "spell"]) {
    const g = new Game(freshSave(), 0),
      v = g.map.objects.find((o) => o.id === "vendor-vela");
    g.enemies = [];
    g.map.tiles.fill({ blocked: false });
    if (cause === "projectile")
      g.projectiles = [{ id: "collateral", x: v.x - 1, y: v.y + 0.45, dx: 1, dy: 0, speed: 20, life: 2, damage: 18 }];
    else
      g.effects = [{ id: "collateral", kind: "ember-ring", x: v.x + 0.5, y: v.y + 0.45, life: 3, radius: 0.5, pulse: 1, untilPulse: 0, damage: 18, pulseIndex: 0, hits: {} }];
    g.update(0.1, idle(), 1);
    assert.equal(g.save.consequences.npcs[v.id].hp, 36);
    g.setPaused(true, 2);
    const r = new Game(deserializeSave(serializeSave(g.exportSnapshot(2))), 100);
    r.update(20, idle(), 200);
    assert.equal(r.save.consequences.npcs[v.id].hp, 36);
    assert.equal(r.save.consequences.npcs[v.id].status, "alive");
    assert.equal(r.save.xp, 0);
  }
});
test("action enumeration never switches dungeon identity", () => {
  const s = freshSave(),
    g = new Game(s, 0),
    before = s.session.activeDungeonId,
    gate = g.map.objects.find((o) => o.kind === "dungeon");
  validActions(gate, s);
  Object.assign(g.player, { x: gate.x, y: gate.y });
  g.nearestObject();
  assert.equal(s.session.activeDungeonId, before);
});
test("bypass enter abandonment resume death and resolution retain per-visit history", () => {
  const s = freshSave(),
    g = new Game(s, 0),
    gate = g.map.objects.find((o) => o.kind === "dungeon"),
    id = dungeonId(s.seed, s.worldGeneration);
  Object.assign(g.player, { x: gate.x, y: gate.y });
  g.interact("bypass", gate.id);
  assert.equal(s.consequences.dungeons[id].bypassed, true);
  assert.equal(s.consequences.dungeons[id].visits, 0);
  g.interact("enter", gate.id);
  g.enemies[0].hp = 3;
  g.interact("exit", "dungeon-exit");
  assert.equal(s.consequences.dungeons[id].abandoned, 1);
  abandonDungeon(s, id);
  assert.equal(s.consequences.dungeons[id].abandoned, 1);
  g.interact("enter", gate.id);
  assert.equal(g.enemies[0].hp, 3);
  g.player.hp = 0;
  g.update(0, idle(), 1);
  assert.equal(g.area, "dungeon");
  assert.deepEqual([g.player.x, g.player.y], [4, 5]);
  assert.equal(s.consequences.dungeons[id].abandoned, 1);
  assert.notEqual(g.enemies[0].hp, 3);
  g.interact("exit", "dungeon-exit");
  Object.assign(g.player, { x: gate.x, y: gate.y });
  g.interact("enter", gate.id);
  s.narrative.facts["crossing.marshal"] = true;
  commitRelay(s, "restore", id);
  g.interact("exit", "dungeon-exit");
  assert.equal(s.consequences.dungeons[id].abandoned, 2);
  assert.equal(s.consequences.dungeons[id].visits, 3);
  assert.equal(s.consequences.dungeons[id].resolved, true);
});
test("Relay endings are exclusive idempotent and story progress is order independent", () => {
  for (const choice of ["restore", "sever"]) {
    const s = freshSave(),
      id = dungeonId(s.seed, s.worldGeneration);
    assert.equal(commitRelay(s, choice, id).ok, false);
    s.narrative.facts["crossing.marshal"] = true;
    const before = s.consumables.restorativeDraught,
      dust = s.materials.lumenDust;
    assert.equal(commitRelay(s, choice, id).ok, true);
    assert.equal(
      commitRelay(s, choice === "restore" ? "sever" : "restore", id).ok,
      false,
    );
    assert.equal(commitRelay(s, choice, id).ok, false);
    assert.equal(
      s.consumables.restorativeDraught,
      before + (choice === "restore" ? 2 : 0),
    );
    assert.equal(s.materials.lumenDust, dust + (choice === "sever" ? 3 : 0));
    applyInteraction(
      { id: "shrine-1", kind: "shrine", actions: ["inspect"] },
      "inspect",
      s,
    );
    assert.equal(s.consequences.choices.relay, choice);
    const r = deserializeSave(serializeSave(s));
    assert.equal(r.consequences.choices.relay, choice);
    assert.equal(r.consequences.dungeons[id].resolved, true);
  }
});
test("procedural Marshal and chest cannot progress the main Relay story", () => {
  const s = freshSave(),
    g = new Game(s, 0),
    id = dungeonId(s.seed, s.worldGeneration, 2, 2, "other");
  s.session.activeDungeonId = id;
  g.loadArea("dungeon");
  // The procedural crossing guardian may be any creature from the guardian pool.
  const boss = g.enemies.find((e) => e.boss && (!e.dungeonRole || e.dungeonRole === "gateWarden"));
  boss.dead = true;
  g.defeatEnemy(boss);
  assert.equal(s.narrative.facts["crossing.marshal"], undefined);
  assert.equal(s.consequences.dungeons[id].resolved, true);
  assert.equal(
    g.map.objects.some((o) => o.kind === "relayTerminal"),
    false,
  );
  const chest = g.map.objects.find((o) => o.kind === "chest");
  Object.assign(g.player, { x: chest.x, y: chest.y });
  g.interact("open", chest.id);
  assert.equal(s.narrative.facts["crossing.restored"], undefined);
  const drops = s.dropCounter;
  g.interact("open", chest.id);
  assert.equal(s.dropCounter, drops);
  assert.equal(commitRelay(s, "restore", id).ok, false);
});
test("canonical Marshal unlocks a reachable explicit Relay terminal and retains one ending", () => {
  const s = freshSave(),
    g = new Game(s, 0);
  s.session.activeDungeonId = dungeonId(s.seed, s.worldGeneration);
  g.loadArea("dungeon");
  const boss = g.enemies.find((e) => e.kind === "hollowMarshal");
  boss.dead = true;
  g.defeatEnemy(boss);
  assert.equal(s.narrative.facts["crossing.marshal"], true);
  const terminal = g.map.objects.find((o) => o.kind === "relayTerminal");
  assert.ok(terminal);
  assert.equal(g.map.tiles[terminal.y * 24 + terminal.x].blocked, false);
  Object.assign(g.player, { x: terminal.x, y: terminal.y });
  g.interact();
  assert.equal(g.interactionRequested, terminal.id);
  assert.equal(g.interact("sever", terminal.id).ok, true);
  assert.equal(g.interact("restore", terminal.id).ok, false);
  assert.equal(s.consequences.choices.relay, "sever");
});
// Tim 2026-11-20: townsfolk cannot be harmed. An old save's dead Vela is restored on load (her old flag kept, unhonoured);
// this test once expected her to stay dead.
test("v7 migration preserves old Relay completion, restores a dead Vela and keeps unrelated exact runtime", () => {
  const old = freshSave();
  old.version = 7;
  delete old.consequences;
  old.worldFlags["vendor-vela:dead"] = true;
  old.narrative.facts["crossing.restored"] = true;
  old.narrative.facts["crossing.complete"] = true;
  old.session.x = 7.25;
  old.session.playerRuntime.attackCooldown = 77;
  old.session.areas.keep = { enemies: [{ id: "retain", hp: 3 }] };
  old.currency = 47;
  const s = migrateSave(old);
  assert.equal(s.version, SAVE_VERSION);
  assert.equal(s.consequences.choices.relay, "restore");
  assert.equal(s.consequences.npcs["vendor-vela"].status, "alive");
  assert.equal(s.consequences.npcs["vendor-vela"].retired.deadFlag, true);
  assert.equal(s.worldFlags["vendor-vela:dead"], true, "the old flag is kept in place, not honoured");
  assert.equal(s.consequences.settlements["ember-refuge"].status, "standing");
  assert.equal(s.session.x, 7.25);
  assert.equal(s.session.playerRuntime.attackCooldown, 77);
  assert.deepEqual(s.session.areas.keep, old.session.areas.keep);
  assert.equal(s.currency, 47);
});
test("v8 paused save roundtrip retains wounds choices active visit and effect dedupe exactly", () => {
  const s = freshSave(),
    g = new Game(s, 0),
    v = g.map.objects.find((o) => o.id === "vendor-vela");
  // Tim 2026-11-20: townsfolk cannot be harmed; this test once wounded Vela by 5 first (recordNpcDamage is removed)
  g.effects = [
    {
      id: "pulse",
      life: 2,
      untilPulse: 0.4,
      pulse: 1,
      hits: { "1:vendor-vela": true },
      pulseIndex: 1,
    },
  ];
  g.setPaused(true, 20);
  g.player.attackReadyAt = 220;
  const snapshot = structuredClone(g.exportSnapshot(999));
  const restored = deserializeSave(serializeSave(snapshot));
  snapshot.consequences.dungeons["dungeon:CINDER-VERGE-47:g1"].discovery = { schema: 1, levels: {} };
  const expectedConsequences=structuredClone(snapshot.consequences);for(const history of Object.values(expectedConsequences.dungeons))history.layoutVersion??=0;
  assert.deepEqual(restored.consequences, expectedConsequences);
  const r = new Game(restored, 500);
  assert.equal(r.player.attackReadyAt, 700);
  assert.deepEqual(r.effects, g.effects);
  assert.equal(r.paused, true);
});

// Tim 2026-11-20: townsfolk cannot be harmed. This test once killed every resident first and expected a fallen Refuge and its
// closed thread; now the Refuge stays standing and its thread open, and the Array route and both endings remain available.
test("the refuge stays standing while the Array route and both chapter endings remain available", () => {
  for (const ending of ["restore", "sever"]) {
    const s = freshSave(),
      g = new Game(s, 0);
    for (const o of g.map.objects.filter((o) => o.kind === "npc"))
      assert.equal(g.interact("attack", o.id).ok, false);
    g.reconcileConsequences();
    assert.deepEqual(s.consequences.threads["ember-refuge"], {
      status: "open",
      ending: null,
    });
    assert.equal(s.consequences.threads["missing-crossing"].status, "open");
    const array = g.map.objects.find((o) => o.kind === "shrine");
    Object.assign(g.player, { x: array.x, y: array.y });
    g.interact("inspect", array.id);
    assert.equal(s.narrative.facts["crossing.objective"], true);
    const gate = g.map.objects.find((o) => o.kind === "dungeon");
    Object.assign(g.player, { x: gate.x, y: gate.y });
    g.interact("enter", gate.id);
    const boss = g.enemies.find((e) => e.kind === "hollowMarshal");
    boss.dead = true;
    g.defeatEnemy(boss);
    const terminal = g.map.objects.find((o) => o.kind === "relayTerminal");
    Object.assign(g.player, { x: terminal.x, y: terminal.y });
    assert.equal(g.interact(ending, terminal.id).ok, true);
    assert.deepEqual(s.consequences.threads["missing-crossing"], {
      status: "resolved",
      ending,
    });
    assert.match(currentObjective(s), /resolved.*Explore further crossings/);
    assert.equal(s.consequences.settlements["ember-refuge"].status, "standing");
    const exit = g.map.objects.find((o) => o.kind === "exit");
    Object.assign(g.player, { x: exit.x, y: exit.y });
    g.interact("exit", exit.id);
    g.transitionSection(1, 0);
    assert.equal(g.area, "overworld");
    assert.equal(g.rx, 1);
    assert.equal(g.map.tiles.length, 1024);
    g.transitionSection(-1, 0);
    Object.assign(g.player, { x: gate.x, y: gate.y });
    assert.equal(g.interact("enter", gate.id).ok, true);
    assert.equal(g.area, "dungeon");
    assert.equal(s.consequences.threads["missing-crossing"].ending, ending);
  }
});
test("finite thread endings cannot overwrite incompatible outcomes and remain reusable for future threads", () => {
  const s = freshSave();
  assert.equal(resolveThread(s, "future-crossing", "bypassed"), true);
  assert.equal(resolveThread(s, "future-crossing", "bypassed"), true);
  assert.equal(resolveThread(s, "future-crossing", "cleared"), false);
  assert.deepEqual(
    deserializeSave(serializeSave(s)).consequences.threads["future-crossing"],
    { status: "resolved", ending: "bypassed" },
  );
});

test("death preserves the complete carried build and progression", () => {
  const s = freshSave(),
    g = new Game(s, 0);
  s.inventory = [generateItem("kept", 3)];
  s.currency = 41;
  s.materials = { cinderIron: 7, lumenDust: 4 };
  s.xp = 23;
  s.level = 2;
  s.statPoints = 1;
  s.consumables = { restorativeDraught: 5, ironbarkTonic: 3, lumenPhial: 2 };
  const before = structuredClone({
    inventory: s.inventory,
    currency: s.currency,
    materials: s.materials,
    xp: s.xp,
    level: s.level,
    statPoints: s.statPoints,
    consumables: s.consumables,
    equipment: s.equipment,
  });
  g.player.hp = 0;
  g.update(0, idle(), 100);
  assert.deepEqual(
    {
      inventory: s.inventory,
      currency: s.currency,
      materials: s.materials,
      xp: s.xp,
      level: s.level,
      statPoints: s.statPoints,
      consumables: s.consumables,
      equipment: s.equipment,
    },
    before,
  );
  assert.match(g.message, /No items, marks, equipment, or XP were lost/);
});
test("action readiness reports local cooldowns and potion availability", () => {
  const s = freshSave(),
    g = new Game(s, 100);
  g.player.attackReadyAt = 520;
  g.player.dodgeReadyAt = 983;
  g.jumpUntil = 620;
  g.spellCooldownRemaining = 3;
  s.consumables.restorativeDraught = 2;
  g.player.hp = 30;
  const r = actionReadiness(g, 100);
  assert.deepEqual(
    [
      r.attack.remaining,
      r.tool.remaining,
      r.dodge.remaining,
      r.dodge.available,
      r.dodge.cost,
      r.jump.remaining,
      r.spell.remaining,
      r.potion.count,
      r.potion.available,
    ],
    [0.42, 0.42, 0, true, 15, 0.52, 3, 2, true],
  );
  g.player.hp = s.maxHp;
  assert.equal(actionReadiness(g, 100).potion.available, false);
});

test("experience rolls over, preserves excess, and grants one stat point per level", () => {
  const s = freshSave();
  s.xp = 60;
  assert.equal(settleProgression(s), 1);
  assert.deepEqual([s.level, s.xp, s.nextXp, s.statPoints], [2, 30, 51, 1]);
  assert.equal(awardExperience(s, 21), 1);
  assert.deepEqual([s.level, s.xp, s.nextXp, s.statPoints], [3, 0, 79, 2]);
});
test("loading an overfilled legacy XP bar settles progression immediately", () => {
  const s = freshSave();
  s.xp = 60;
  const g = new Game(s, 0);
  assert.deepEqual(
    [g.save.level, g.save.xp, g.save.nextXp, g.save.statPoints],
    [2, 30, 51, 1],
  );
});

test("levels and allocated stats visibly improve survivability", () => {
  const s = freshSave();
  s.level = 6;
  syncCharacterStats(s);
  assert.deepEqual([s.maxHp, s.maxStamina], [90, 55]);
  const g = new Game(s, 0);
  g.save.statPoints = 2;
  assert.equal(g.allocate("Vigor"), true);
  assert.equal(g.save.maxHp, 98);
  assert.equal(g.allocate("Finesse"), true);
  assert.equal(g.save.maxStamina, 58);
  g.save.equipment.armor = { name: "Ward Plate", power: 4 };
  assert.equal(characterStats(g.save).damageReduction, 0.1);
});

test("direct drag movement is radial and the old joystick is absent", () => {
  assert.deepEqual(dragVector(0, 0), { x: 0, y: 0 });
  const diagonal = dragVector(100, 100);
  assert.ok(diagonal.x > 0.6 && diagonal.y > 0.6);
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const source = readFileSync(
    new URL("../src/input.ts", import.meta.url),
    "utf8",
  );
  assert.doesNotMatch(html, /id="stick"/);
  assert.match(source, /worldtap/);
  assert.match(source, /setPointerCapture/);
  assert.match(source, /pointers = new Map/);
  assert.match(source, /movementPointer/);
});

test("ordinary enemies and guardians advance Aperture once per identity", () => {
  const s = freshSave(),
    g = new Game(s, 0),
    enemy = g.enemies.find((e) => !e.boss);
  g.defeatEnemy(enemy);
  assert.equal(s.perception.aperture, 1);
  g.defeatEnemy(enemy);
  assert.equal(s.perception.aperture, 1);
  const guardian = { id: "test-guardian", kind: "hollowMarshal", boss: true };
  g.defeatEnemy(guardian);
  assert.equal(s.perception.aperture, 5);
  g.defeatEnemy(guardian);
  assert.equal(s.perception.aperture, 5);
});

test("explicit melee direction overrides closer automatic targets", () => {
  const g = new Game(freshSave(), 0);
  g.map.tiles.fill({ blocked: false });
  Object.assign(g.player, { x: 10, y: 10 });
  g.save.equipment.primary = {
    id: "primary-cinder-pike",
    name: "Cinder Pike",
    slot: "primary",
    power: 1,
  };
  g.enemies = [
    { id: "east", kind: "ashling", x: 11, y: 10, hp: 30, maxHp: 30 },
    { id: "west", kind: "ashling", x: 9, y: 10, hp: 30, maxHp: 30 },
  ];
  g.primaryAttack(1, { x: -1, y: 0 });
  for (let t = 9; g.pendingMeleeContact && t < 2000; t += 8) g.tickMeleeSwing(t); // 2026-11-14: the pike's thrust lands after its draw-back (melee-swing.ts)
  assert.equal(g.enemies[0].hp, 30);
  assert.ok(g.enemies[1].hp < 30);
});

test("dodge is limited by stamina rather than a separate cooldown", () => {
  const p = {
    stamina: 45,
    dodgeReadyAt: 99999,
    lastMoveVector: { x: 1, y: 0 },
  };
  assert.equal(dodge(p, 100, 1, 0).ok, true);
  assert.equal(dodge(p, 101, 1, 0).ok, true);
  assert.equal(dodge(p, 102, 1, 0).ok, true);
  assert.equal(p.stamina, 0);
  assert.deepEqual(dodge(p, 100000, 1, 0), { ok: false, reason: "stamina" });
});
test("equippable spells expose distinct power and cooldown profiles", () => {
  const spells = Object.values(SPELLS);
  assert.ok(spells.length >= 3);
  assert.ok(new Set(spells.map((s) => s.cooldown)).size >= 3);
  assert.ok(
    Math.max(...spells.map((s) => s.damage)) >
      Math.min(...spells.map((s) => s.damage)),
  );
  const s = freshSave(),
    g = new Game(s, 0);
  s.equippedSpell = "grave-sun";
  assert.equal(g.castSpell(), true);
  assert.equal(g.spellCooldownRemaining, SPELLS["grave-sun"].cooldown);
});

test("compact HUD markup retains ticker viewport and left Map Pack utilities", () => {
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  assert.match(html, /id="messageViewport"/);
  assert.match(html, /class="utility-buttons"/);
  assert.match(html, /data-action="map">Map/);
  assert.match(html, /data-action="menu">Pack/);
  assert.doesNotMatch(html, /combat-pad[^<]*[\s\S]*class="aux pack"/);
});
test("HUD ticker speed remains readable and scales with overflow", async () => {
  const source = readFileSync(
    new URL("../src/main.ts", import.meta.url),
    "utf8",
  );
  assert.match(source, /function tickerSeconds\(distance\)/);
  assert.match(source, /distance\)\s*\/\s*45\s*\+\s*6/);
  assert.match(source, /prefers-reduced-motion|ticker/);
});

test("action diamond is separate from the bottom utility row", () => {
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8"),
    style = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
  assert.match(html, /class="quick-row buttons"/);
  assert.match(html, /class="action-diamond buttons"/);
  assert.match(style, /\.action-diamond\s*\{[\s\S]*?position:\s*absolute;[\s\S]*?right:/);
  assert.match(style, /\.quick-row\s*\{[\s\S]*?position:\s*absolute;[\s\S]*?left:/);
});

test("checkpoint travel returns without death or carried losses", () => {
  const s = freshSave(),
    g = new Game(s, 0);
  g.transitionSection(2, -1);
  g.player.hp = 19;
  s.currency = 33;
  s.consumables.restorativeDraught = 7;
  s.inventory = [generateItem("travel-kept", 2)];
  const carried = structuredClone({
    hp: g.player.hp,
    currency: s.currency,
    consumables: s.consumables,
    inventory: s.inventory,
    xp: s.xp,
  });
  assert.equal(g.returnToCheckpoint(), true);
  assert.deepEqual(
    [g.area, g.rx, g.ry, g.player.x, g.player.y],
    ["overworld", 0, 0, 16, 16],
  );
  assert.deepEqual(
    {
      hp: g.player.hp,
      currency: s.currency,
      consumables: s.consumables,
      inventory: s.inventory,
      xp: s.xp,
    },
    carried,
  );
  assert.match(g.message, /Nothing carried was lost/);
});
test("atlas travel accepts activated Wayglass destinations and keeps respawn choice", () => {
  const s = freshSave(), g = new Game(s, 0), active = { ...s.activeCheckpoint };
  s.checkpoints["2,-1"] = { rx: 2, ry: -1, x: 16, y: 16, name: "Far Wayglass" };
  assert.equal(g.travelToCheckpoint("2,-1"), true);
  assert.deepEqual([g.rx, g.ry, g.player.x, g.player.y], [2, -1, 16, 16]);
  assert.deepEqual(s.activeCheckpoint, active);
  assert.equal(g.travelToCheckpoint("99,99"), false);
  assert.equal(g.returnHome(), true);
  assert.deepEqual([g.rx, g.ry], [0, 0]);
});
test("HUD keeps compact vitals and ticker while details expand on demand", () => {
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8"),
    style = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
  assert.match(html, /class="health-row"/);
  assert.match(html, /id="healthBar"/);
  assert.match(html, /id="healthText"/);
  assert.match(html, /id="staminaBar"[^>]*aria-label="Stamina"/);
  assert.match(html, /id="hudExpand"[^>]*aria-controls="hudDetails"/);
  assert.match(html, /id="hudDetails" hidden/);
  assert.match(html, /id="loadout"/);
  assert.match(html, /id="attackInfo"/);
  assert.match(html, /id="spellInfo"/);
  assert.match(html, /id="toolInfo"/);
  assert.match(html, /id="mapTravel"/);
  assert.match(style, /#hudDetails\[hidden\]\s*\{\s*display:\s*none/);
});
test("closing temporary overlays resumes play without reopening Pause",()=>{
  const source=readFileSync(new URL("../src/main.ts",import.meta.url),"utf8");
  assert.match(source,/function pauseForOverlay\(\)[\s\S]*overlayPause = true;[\s\S]*pause\(false\)/);
  assert.match(source,/if \(overlayPause\) resume\(\);\s*else pausePanel\.showModal\(\)/);
  assert.match(source,/\$\("#mapClose"\)\.onclick = \(\) => atlas\.close\(\)/);
  assert.doesNotMatch(source,/\$\("#mapClose"\)[\s\S]{0,100}pause\(\)/);
});
test("atlas supports direct pointer panning without sacrificing tap selection", () => {
  const source = readFileSync(new URL("../src/main.ts", import.meta.url), "utf8"),
    style = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
  assert.match(source, /pointerdown/);
  assert.match(source, /pointermove/);
  assert.match(source, /pointerup/);
  assert.match(source, /suppressMapClick/);
  assert.match(source, /mapView\.x\s*-=\s*Math\.round/);
  assert.match(source, /atlasPointers\.size === 2/);
  assert.match(source, /atlasPinch\.zoom \* distance \/ atlasPinch\.distance/);
  assert.match(source, /clampZoom\(atlasPinch\.zoom \* distance \/ atlasPinch\.distance\)/); // release 205: pinch zoom is clamped by ATLAS_ZOOM (atlas-view.ts), far wider than 0.6–3.2
  assert.match(style, /#mapCanvas\s*\{[\s\S]*?touch-action:\s*none/);
});
test("expanded creature ecology is deterministic and recorded in the field codex", () => {
  const kinds=new Set();
  for(let y=-4;y<=4;y++)for(let x=-4;x<=4;x++)for(const e of generateRegion("ecology",x,y,1).enemySpawns)kinds.add(e.kind);
  for(const kind of ["ashenHound","veilMoth","rootBrute","coilStalker","cinderWisp"])assert.ok(kinds.has(kind),kind);
  const s=freshSave(),g=new Game(s,0);
  assert.equal(s.version,SAVE_VERSION);
  assert.ok(Object.keys(s.codex.creatures).length>=1);
  assert.equal(s.codex.places["terrain:"+g.map.dominant],true);
  const migrated=migrateSave({...freshSave(),version:8,codex:undefined});
  assert.equal(migrated.version,SAVE_VERSION);
  assert.deepEqual(migrated.codex,{creatures:{},places:{},features:{},variants:{},peoplePlaces:{}});
});
test("journal exposes encounter codex sections and an always-available symbol guide",()=>{
  const source=readFileSync(new URL("../src/main.ts",import.meta.url),"utf8");
  assert.match(source,/Creatures/);assert.match(source,/Places/);assert.match(source,/Features/);assert.match(source,/Map symbols and controls/);/* menus phase 5: World → Map key */assert.match(source,/Open ring — Wayglass/);
});

test("defeat banners stay rare while distinguishing breaches elites guardians bosses and singular threats",()=>{
  assert.equal(enemyDefeatNotice({kind:"ashling"}),null);
  assert.equal(enemyDefeatNotice({kind:"glassMite"}),null);
  assert.equal(enemyDefeatNotice({kind:"sparkWarden",apertureEncounter:true}).title,"BREACH STILLED");
  assert.equal(enemyDefeatNotice({kind:"vesperwing",eliteId:"vesperwing",eliteName:"The Vesperwing"}).title,"ELITE SLAIN");
  const guardian=enemyDefeatNotice({kind:"hollowMarshal",boss:true},"dungeon");
  assert.equal(guardian.title,"GUARDIAN CLEARED");assert.match(guardian.detail,/crossing cleared/);
  assert.equal(enemyDefeatNotice({kind:"riftColossus",boss:true}).title,"COLOSSUS FELLED");
  assert.equal(enemyDefeatNotice({kind:"gateRevenant",boss:true}).title,"REVENANT REPULSED");
  assert.equal(enemyDefeatNotice({kind:"singular",boss:true,defeatTitle:"THE BUTCHER ENDED"}).title,"THE BUTCHER ENDED");
});

test("five distinct cleared crossing guardians explain and awaken the relay chain once",()=>{
  const s=freshSave(),g=new Game(s,0);
  for(let i=0;i<5;i++){s.session.activeDungeonId=`dungeon:${s.seed}:g1:chain-${i}`;g.area="dungeon";g.defeatEnemy({...createCombatant("hollowMarshal",10,18,true),id:`marshal-${i}`});}
  assert.equal(s.worldFlags["relay-chain.count"],5);assert.equal(s.narrative.facts["relay.networkAnswered"],true);assert.equal(s.consumables.crossingSigil,1);const record=s.narrative.journal.find(e=>e.title==="The Far Signal");assert.match(record.text,/Restoring a relay opens/);assert.match(record.text,/Severing a relay closes/);
  g.defeatEnemy({...createCombatant("hollowMarshal",10,18,true),id:"marshal-repeat"});assert.equal(s.worldFlags["relay-chain.count"],5);
});

test("origin dungeons never inherit the overworld refuge sanctuary that suppressed monster aggro",()=>{
  const s=freshSave(),g=new Game(s,0);s.session.activeDungeonId=dungeonId(s.seed,s.worldGeneration);g.loadArea("dungeon");const guardian=g.enemies.find(e=>e.kind==="hollowMarshal");g.player.x=guardian.x+1;g.player.y=guardian.y;g.update(.1,idle(),100);assert.equal(guardian.aggro,true);
});
test("journal and pack expose illustrated field-card hooks",()=>{
  const main=readFileSync(new URL("../src/main.ts",import.meta.url),"utf8"),css=readFileSync(new URL("../styles.css",import.meta.url),"utf8");
  assert.match(main,/CREATURE_PORTRAITS/);assert.match(main,/creature-painting/);/* menus phase 5: the Bestiary's painting replaced the codex card's portrait */assert.match(main,/dataset\.slot = slot/);assert.match(css,/bestiary-atlas-v1\.png/);assert.match(css,/\.codex-card/);
});
test("production build packages offline image assets",()=>{
  const build=readFileSync(new URL("../scripts/build.mjs",import.meta.url),"utf8");
  assert.match(build,/new URL\('\.\.\/assets\//);assert.match(build,/recursive:true/);
});
test("compatible procedural traits create deterministic mechanical creature variants",()=>{
  const a=generateRegion("traits",8,-3,1),b=generateRegion("traits",8,-3,1);
  assert.deepEqual(a.enemySpawns,b.enemySpawns);
  assert.ok(a.enemySpawns.some(e=>e.traits.length));
  for(const e of a.enemySpawns){assert.ok(!(e.traits.includes("feral")&&e.traits.includes("plated")));for(const t of e.traits)assert.ok(CREATURE_TRAITS[t]);}
  const base=createCombatant("ashling",1,1),plated=createCombatant("ashling",1,1,false,["plated"]),swift=createCombatant("ashling",1,1,false,["swift"]);
  assert.ok(plated.maxHp>base.maxHp);assert.ok(swift.speedMultiplier>base.speedMultiplier);
  const s=freshSave(),g=new Game(s,0);g.transitionSection(8,-3);assert.ok(Object.keys(s.codex.variants).length);
});

test("creature classes vary scale independently of strength and limit segmented forms",()=>{
  const mite=createCombatant("glassMite",1,1),warden=createCombatant("sparkWarden",2,2),brute=createCombatant("rootBrute",3,3),marshal=createCombatant("hollowMarshal",4,4,true),coil=createCombatant("coilStalker",5,5),colossus=createCombatant("riftColossus",6,6,true),renderer=readFileSync(new URL("../src/renderer.ts",import.meta.url),"utf8");
  assert.ok(mite.scale<1);assert.ok(warden.damage>mite.damage&&warden.scale<1.1);assert.ok(brute.scale>1.2);assert.ok(marshal.scale>=1.6);assert.ok(colossus.scale>2);assert.equal(coil.segments,3);assert.equal(colossus.segments,4);assert.equal(Object.entries(CREATURE_FORMS).filter(([id,f])=>!isPackKind(id)&&f.segments>1).length,3);assert.ok(Object.entries(CREATURE_FORMS).filter(([id,f])=>isPackKind(id)&&f.segments>1).length<=3);assert.ok(enemyBodyRadius(colossus)>enemyBodyRadius(mite));
  assert.match(renderer,/segments > 1/);assert.match(renderer,/segmentSpacing/);assert.match(renderer,/e\.scale/);assert.match(renderer,/ctx\.ellipse\(cx, cy/);
});

test("large creature warnings use one truthful outer boundary without an obscuring inner barrier",()=>{
  const main=readFileSync(new URL("../src/main.ts",import.meta.url),"utf8"),renderer=readFileSync(new URL("../src/renderer.ts",import.meta.url),"utf8");
  assert.match(main,/large: \(Number\(e\.scale\) \|\| 1\) > 1\.25/);assert.match(main,/if \(!q\.large\) ctx\.fill\(\)/);assert.match(main,/radius: enemyDangerRadius\(e\)/);assert.doesNotMatch(renderer,/r \* 0\.72/);assert.doesNotMatch(renderer,/enemyDangerRadius/);
});

test("rotating creature wards are a rare explicit trait and scale outside the body",()=>{
  const main=readFileSync(new URL("../src/main.ts",import.meta.url),"utf8"),common=createCombatant("riftColossus",4,4,true),warded=createCombatant("riftColossus",4,4,true,["orbital"]);
  assert.equal(common.traits.includes("orbital"),false);assert.equal(warded.traits.includes("orbital"),true);assert.equal(CREATURE_TRAITS.orbital.name,"Orbital");assert.match(main,/e\.traits\?\.includes\("orbital"\)/);assert.match(main,/Math\.max\(\.68,\(Number\(e\.scale\)\|\|1\)\*\.62\)/);assert.doesNotMatch(main,/!e\.dead && e\.visualTier\) \{/);
});

test("dungeon seals checkpoint travel and Crossing Sigil exits without losing carried state", () => {
  const s = freshSave(),
    g = new Game(s, 0),
    gate = g.map.objects.find((o) => o.kind === "dungeon");
  Object.assign(g.player, { x: gate.x, y: gate.y });
  g.interact("enter", gate.id);
  const id = g.areaId(),
    before = structuredClone({ currency: s.currency, explored: s.explored });
  assert.equal(g.returnToCheckpoint(), false);
  assert.equal(g.area, "dungeon");
  assert.match(g.message, /sealed inside a dungeon/);
  s.consumables.crossingSigil = 1;
  assert.equal(g.useCrossingSigil(), true);
  assert.equal(g.area, "overworld");
  assert.equal(s.consumables.crossingSigil, 0);
  assert.deepEqual({ currency: s.currency, explored: s.explored }, before);
  assert.equal(s.consequences.dungeons[id].abandoned, 1);
});
test("named sparse settlements are inhabited and special dungeons expose mechanical identities", () => {
  for (const [rx, ry, name, vendor] of [
    [4, -2, "Glasshaven", "vendor-iona"],
    [-5, 3, "Coilmarket", "vendor-mora"],
  ]) {
    const r = generateRegion("CINDER-VERGE-47", rx, ry, 1);
    assert.equal(r.settlement.name, name);
    assert.ok(r.objects.some((o) => o.id === vendor && o.kind === "npc"));
    assert.ok(r.objects.some((o) => o.kind === "checkpoint"));
  }
  const seen = new Set();
  for (let x = -8; x <= 8; x++)
    for (let y = -8; y <= 8; y++) {
      const r = generateRegion("CINDER-VERGE-47", x, y, 1),
        gate = r.objects.find((o) => o.kind === "dungeon");
      if (gate) {
        const d = generateDungeon(
          "CINDER-VERGE-47",
          dungeonId("CINDER-VERGE-47", 1, x, y, gate.id),
        );
        seen.add(d.identity);
        assert.ok(d.objects.find((o) => o.kind === "chest").rewardSource);
        if (d.identity === "salvage vault")
          assert.ok(d.objects.some((o) => o.id === "vault-cache"));
        if (d.identity === "sentinel den") assert.ok(d.enemySpawns.length > 3);
      }
    }
  assert.ok(seen.size >= 2);
});
test("standing settlements enforce a nine-tile sanctuary around residents",()=>{
  const s=freshSave(),g=new Game(s,0),z=settlementSanctuary(g.map,0,0,s),e=g.enemies[0];
  assert.equal(z.radius,9);Object.assign(e,{x:16,y:16,telegraph:1});assert.equal(enforceSanctuary(e,z),true);assert.ok(Math.hypot(e.x-16,e.y-16)>9);assert.equal(e.telegraph,0);
  s.consequences.settlements['ember-refuge'].status='fallen';assert.equal(settlementSanctuary(g.map,0,0,s).radius,9,'Tim 2026-11-20: the Refuge can no longer fall; a stray old status is not honoured (it once removed the sanctuary)');
});
test("Viewport is reachable at Ember Refuge and tracking leads persist",()=>{
  const s=freshSave(),board=generateRegion(s.seed,0,0,1).objects.find(o=>o.kind==='viewport');
  assert.ok(board);assert.equal(board.name,'Viewport');assert.equal(applyInteraction(board,'inspect',s).transition,'viewport');
  const accepted=acceptViewportHunt(s,'viewport-tracking-lattice');assert.equal(accepted.ok,true);s.narrative.facts['leads.active']=true;
  progressLead(s,'distance');progressLead(s,'hunt');progressLead(s,'guardian');
  assert.equal(s.narrative.facts['leads.complete'],true);assert.equal(s.viewport.contracts['viewport-tracking-lattice'].status,'target-located');assert.match(currentObjective(s),/Tracks in the Lattice/);
});
test("Viewport has a distinct physical Refuge rendering",()=>{const renderer=readFileSync(new URL('../src/renderer.ts',import.meta.url),'utf8');assert.match(renderer,/viewport:\s*\[/);assert.match(renderer,/o\.kind === "viewport"/);assert.match(renderer,/VIEWPORT/)});
test("combat indicators use the exact snapshotted damage geometry and ranged fire clears it", () => {
  const main = readFileSync(new URL("../src/main.ts", import.meta.url), "utf8"),
    game = readFileSync(new URL("../src/game.ts", import.meta.url), "utf8");
  assert.match(
    game,
    /function meleeAttackGeometry\(player,\s*profile,\s*direction\)/,
  );
  assert.match(game, /meleeStrike\s*=\s*\{\s*\.\.\.geometry\s*\}/);
  assert.match(
    game,
    /meleeUntil\s*=\s*0;[\s\S]*?this\.player\.meleeStrike\s*=\s*null;[\s\S]*?this\.projectiles\.push/,
  );
  assert.match(main, /game\.player\.meleeStrike/);
  assert.match(main, /radius:\s*enemyDangerRadius\(e\)/);
  assert.match(main, /ctx\.arc\(cx,\s*cy,\s*r\s*\*\s*0?\.9/);
  assert.doesNotMatch(main, /ctx\.moveTo\(cx,\s*cy\);\s*ctx\.arc\(cx,\s*cy,\s*q\.range\s*\*\s*s/);
  assert.match(main, /drawDungeonSystems\s*=\s*drawTruthfulCombatGeometry/);
});
test("Fold cover portrait and unfolded landscape layouts use safe areas and resize observers", () => {
  const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8"),
    main = readFileSync(new URL("../src/main.ts", import.meta.url), "utf8");
  assert.match(css, /@media\s*\(orientation:\s*portrait\)/);
  assert.match(css, /orientation:\s*portrait\) and \(max-width:\s*390px/);
  assert.match(css, /orientation:\s*landscape\) and \(max-height:\s*540px/);
  assert.match(css, /safe-area-inset-left/);
  assert.match(css, /safe-area-inset-right/);
  assert.match(main, /visualViewport\?\.addEventListener\(["']resize["']/);
  assert.match(main, /new ResizeObserver\(resize\)/);
  assert.match(main, /screen\.orientation\?\.addEventListener\(["']change["']/);
  assert.match(main, /input\.reset\(\)/);
});

test("regional environment is deterministic, dense, and keeps a safe bridge", () => {
  let found = null;
  for (let y = -6; y <= 6 && !found; y++) {
    const region = generateRegion("environment-network", 2, y, 1);
    if (region.environment) found = region;
  }
  assert.ok(found, "expected a river or canyon within the sampled world bands");
  assert.deepEqual(found, generateRegion("environment-network", found.rx, found.ry, 1));
  assert.ok(found.objects.filter(o => o.kind === "tree").length >= 8);
  assert.ok(found.objects.filter(o => o.kind === "rock").length >= 3);
  const obstacle = found.tiles.filter(t => t.environment && t.kind !== "bridge");
  const bridge = found.tiles.filter(t => t.kind === "bridge" && t.bridgeOver);
  assert.ok(obstacle.length > 0);
  assert.ok(obstacle.every(t => t.blocked));
  assert.ok(bridge.length >= 3);
  assert.ok(bridge.every(t => !t.blocked));
});

test("cutting a designated bank tree creates and preserves a real log crossing",()=>{
  const s=freshSave();let region,tree;for(let y=-8;!tree&&y<=8;y++)for(let x=-8;!tree&&x<=8;x++){const q=generateRegion(s.seed,x,y,1),t=q.objects.find(o=>o.crossingTiles?.length);if(t){region=q;tree=t}}assert.ok(tree);Object.assign(s.session,{area:"overworld",rx:region.rx,ry:region.ry,x:tree.x,y:tree.y});s.position={area:"overworld",rx:region.rx,ry:region.ry,x:tree.x,y:tree.y};const g=new Game(s,0),live=g.map.objects.find(o=>o.id===tree.id);assert.equal(g.interact("cut",live.id).ok,true);assert.ok(live.crossingTiles.every(p=>{const t=g.map.tiles[p.y*32+p.x];return t.kind==="logBridge"&&!t.blocked}));g.exportSnapshot(0);const resumed=new Game(s,0),again=resumed.map.objects.find(o=>o.id===tree.id);assert.equal(again.state,"fallen");assert.ok(again.crossingTiles.every(p=>resumed.map.tiles[p.y*32+p.x].kind==="logBridge"));
});

test("environment interactions persist distinct tree and boulder states", () => {
  const save = freshSave(), tree = {id:"env-tree-test",kind:"tree",state:"standing",actions:["cut","ignite"],environmental:true};
  assert.equal(applyInteraction(tree,"ignite",save).ok,true);
  assert.equal(tree.state,"charred");
  assert.equal(save.worldFlags["env-tree-test:ignite"],true);
  const rock = {id:"env-rock-test",kind:"rock",state:"sealed",actions:["move","break"],environmental:true};
  save.stats.Might=3;
  assert.equal(applyInteraction(rock,"break",save).ok,true);
  assert.equal(rock.state,"broken");
  assert.equal(save.worldFlags["env-rock-test:break"],true);
  assert.equal(save.worldFlags["rock-1:opened"],undefined);
});

test("Pack spell cards do not reference an undefined inventory item", () => {
  const source=readFileSync(new URL("../src/main.ts",import.meta.url),"utf8");
  assert.doesNotMatch(source,/row\.dataset\.slot\s*=\s*item\.slot/);
  assert.match(source,/row\.dataset\.slot\s*=\s*["']spell["']/);
});

test("combat grants repeatable marks with larger exceptional rewards", () => {
  const ordinary=freshSave(),g=new Game(ordinary,0),before=ordinary.currency,e=g.enemies[0];g.defeatEnemy(e);assert.ok(ordinary.currency>before);
  const bossSave=freshSave(),bossGame=new Game(bossSave,0),boss={...bossGame.enemies[0],id:"reward-boss",boss:true,rewarded:false},bossBefore=bossSave.currency;bossGame.defeatEnemy(boss);assert.equal(bossSave.currency-bossBefore,6);/* release 663: boss marks halved (was 12) */
});

test("weather and open-world shacks are deterministic bounded environment features", () => {
  const weather=new Set(),shacks=[];
  for(let y=-8;y<=8;y++)for(let x=-8;x<=8;x++){const a=generateRegion("weather-housing",x,y,1),b=generateRegion("weather-housing",x,y,1);assert.equal(a.weather,b.weather);weather.add(a.weather);shacks.push(...a.objects.filter(o=>o.kind==="shack"));}
  assert.ok(weather.has("rain"));assert.ok(weather.has("snow"));assert.ok(weather.has("sunbreak"));assert.ok(shacks.length>0);assert.ok(shacks.every(o=>o.bounds?.w>=6&&o.bounds?.w<=9&&o.bounds?.h>=5&&o.bounds?.h<=7));assert.ok(new Set(shacks.map(o=>`${o.bounds.w}x${o.bounds.h}`)).size>3);assert.ok(new Set(shacks.map(o=>o.facadeStyle)).size>=6);assert.ok(new Set(shacks.map(o=>o.condition)).size>=5);assert.ok(shacks.every(o=>o.schemaVersion===2&&o.family&&o.theme&&o.shape&&o.footprint.length&&o.door?.side==="south"&&o.roofProfile&&o.entrances?.length));assert.ok(shacks.some(o=>o.door.width===2));assert.ok(shacks.some(o=>o.entrances.length>1));
});

test("shelter schema deterministically covers six families, multiple footprints, and eight regional themes",()=>{
 const families=new Set(),shapes=new Set(),themes=new Set();let shelters=0;
 for(let y=-30;y<=30;y++)for(let x=-30;x<=30;x++){const a=generateRegion("shelter-schema-audit",x,y,1),b=generateRegion("shelter-schema-audit",x,y,1);assert.deepEqual(a,b);for(const o of a.objects.filter(q=>q.kind==="shack")){shelters++;families.add(o.family);shapes.add(o.shape);themes.add(o.theme);const floor=o.footprint.filter(c=>a.tiles[c.y*32+c.x].structure==="shackInterior");assert.ok(floor.length>0);assert.ok(o.entrances.every(e=>a.tiles[e.y*32+e.x].structure==="shackDoor"));}}
 assert.ok(shelters>100);assert.deepEqual([...families].sort(),["alienGeometric","biomechanical","cyberRelay","masonry","ruinedGatehouse","timber"]);assert.ok(shapes.size>=6);assert.deepEqual([...themes].sort(),["ash-road","canyon-rim","ember-steppe","glass-marsh","living-lattice","old-kingdom","river-verge","signal-waste"]);
});

test("field shelters fully conceal interiors and use continuous architectural facades",()=>{
  const renderer=readFileSync(new URL("../src/renderer.ts",import.meta.url),"utf8");assert.match(renderer,/t\.structure === "shackWall"/);assert.match(renderer,/activeBuildingId === t\.buildingId/);assert.match(renderer,/inside=insideShelter\(o,p,map\)/);assert.match(renderer,/structureOccupancy\(map,32,p\.x,p\.y,o\.id\)/);assert.match(renderer,/if\(inside\).*strokeStyle/);assert.match(renderer,/frontY=y\+h-s\*3\.12/);assert.match(renderer,/facadeStyle/);assert.match(renderer,/roofProfile/);assert.match(renderer,/condition===\"collapsed\"/);assert.match(renderer,/condition===\"overgrown\"/);assert.match(renderer,/quadraticCurveTo/);assert.match(renderer,/function shelterSigil/);assert.match(renderer,/backY=y\+s\*\.16/);assert.doesNotMatch(renderer,/inside=p\.x>=b\.x\+1/);assert.match(renderer,/const windows=Math\.max/);
});

test("shelter walls use thin physical edges and reveal only from true interior floor",()=>{
  let region,shelter;for(let y=-12;!shelter&&y<=12;y++)for(let x=-12;!shelter&&x<=12;x++){const q=generateRegion("thin-shelter",x,y,1),o=q.objects.find(v=>v.kind==="shack");if(o){region=q;shelter=o}}
  assert.ok(shelter);const b=shelter.bounds,west=region.tiles[(b.y+2)*32+b.x],interior=region.tiles[(b.y+2)*32+b.x+1];assert.equal(west.structure,"shackWall");assert.equal(west.blocked,false);assert.deepEqual(west.wallSides,["west"]);assert.equal(interior.structure,"shackInterior");assert.equal(tileOpen(region,32,b.x+.12,b.y+2.5),false);assert.equal(tileOpen(region,32,b.x+.32,b.y+2.5),true);
});

test("player remains foregrounded while approaching a shelter entrance",()=>{
  const renderer=readFileSync(new URL("../src/renderer.ts",import.meta.url),"utf8");assert.match(renderer,/const frontShelter=objectLists\.shelters\.find/);assert.match(renderer,/p\.y>=o\.bounds\.y\+o\.bounds\.h-1/);assert.match(renderer,/if\(frontShelter\)actor\(ctx,p\.x,p\.y-lift\/s/);
});

test("shelter cutaway remains active beside every thin interior wall",()=>{
  const renderer=readFileSync(new URL("../src/renderer.ts",import.meta.url),"utf8");assert.match(renderer,/function insideShelter/);assert.match(renderer,/structureOccupancy\(map,32,p\.x,p\.y,o\.id\)/);assert.match(renderer,/activeBuildingId=structureOccupancy\(g\.map\.tiles,mw,p\.x,p\.y\)/);assert.doesNotMatch(renderer,/t\?\.buildingId===o\.id&&t\?\.structure==='shackInterior'/);
});

test("post-generation structure validation gives every shelter a real exterior approach",()=>{
 const families=new Set();let structures=0;
 for(let ry=-14;ry<=14;ry++)for(let rx=-14;rx<=14;rx++){const a=generateRegion("structure-entry-audit",rx,ry,1),b=generateRegion("structure-entry-audit",rx,ry,1);assert.deepEqual(a,b);for(const o of a.objects.filter(q=>q.kind==="shack"||q.kind==="architecturalBuilding")){structures++;if(o.family)families.add(o.family);assert.equal(o.enterable,true);assert.equal(o.geometryVersion,1);assert.ok(o.entrances.length);assert.equal(o.entranceApproaches.length,o.entrances.length);for(let i=0;i<o.entrances.length;i++){const e=o.entrances[i],approach=o.entranceApproaches[i],door=a.tiles[e.y*32+e.x],outside=a.tiles[approach.y*32+approach.x];assert.equal(door.buildingId,o.id);assert.match(door.structure,/Door$/);assert.equal(door.blocked,false);assert.equal(outside.blocked,false);assert.equal(outside.buildingId,undefined)}}}
 assert.ok(structures>100);assert.deepEqual([...families].sort(),["alienGeometric","biomechanical","cyberRelay","masonry","ruinedGatehouse","timber"]);
});

test("authoritative door spans and body occupancy keep roofs open on thresholds and thin walls",()=>{
 let region,shelter;for(let ry=-20;!shelter&&ry<=20;ry++)for(let rx=-20;!shelter&&rx<=20;rx++){const q=generateRegion("door-span-audit",rx,ry,1),o=q.objects.find(v=>v.kind==="shack"&&v.door?.width===2);if(o){region=q;shelter=o}}
 assert.ok(shelter);const span=shelter.entrances.filter(e=>e.side===shelter.door.side).sort((a,b)=>a.x-b.x||a.y-b.y).slice(0,shelter.door.width);assert.equal(shelter.door.x,span[0].x);assert.equal(shelter.door.y,span[0].y);for(const e of span)assert.equal(region.tiles[e.y*32+e.x].structure,"shackDoor");
 const door=span[0];assert.equal(structureOccupancy(region.tiles,32,door.x,door.y-.2,shelter.id),shelter.id);const wall=shelter.boundary.find(c=>{for(let oy=-.15;oy<=.2;oy+=.05)for(let ox=-.15;ox<=.2;ox+=.05)if(footprintOpen(region,32,c.x+ox,c.y+oy)&&structureOccupancy(region.tiles,32,c.x+ox,c.y+oy,shelter.id)===shelter.id)return true;return false});assert.ok(wall);
});

test("structure repair stays at generation boundaries and shared occupancy drives gameplay",()=>{
 const world=readFileSync(new URL("../src/world.ts",import.meta.url),"utf8"),game=readFileSync(new URL("../src/game.ts",import.meta.url),"utf8"),main=readFileSync(new URL("../src/main.ts",import.meta.url),"utf8");assert.match(world,/validateEnterableStructures\(region\);return region/);assert.match(game,/footprintInsideStructure[\s\S]*structureOccupancy/);assert.doesNotMatch(main,/validateEnterableStructures/);const r=generateRegion("legacy-geometry-repair",3,-38,1),before=JSON.stringify(r.objects.map(o=>[o.id,o.state]));validateEnterableStructures(r);assert.equal(JSON.stringify(r.objects.map(o=>[o.id,o.state])),before);
});

test("journal renders the same minimalist trail marks used on the floor",()=>{
  const source=readFileSync(new URL("../src/main.ts",import.meta.url),"utf8"),html=readFileSync(new URL("../index.html",import.meta.url),"utf8");
  assert.match(source,/function trailMark/);assert.match(source,/Open ring — Wayglass/);assert.match(source,/Open chevron — Skyway/);assert.match(source,/Hollow triangle — World boss/);assert.match(source,/Open spiral — Watcher's Shrine/);assert.match(source,/MAJOR THREAT/);assert.match(source,/SITE REACHED/);assert.match(html,/id="eventBanner"/);
});

test("world discovery banners identify their destination and suppress activated Wayglasses",()=>{
  const main=readFileSync(new URL("../src/main.ts",import.meta.url),"utf8");assert.match(main,/WAYGLASS REACHED/);assert.match(main,/CROSSING REACHED/);assert.match(main,/CORRIDOR BREACH/);assert.match(main,/SITE REACHED/);assert.match(main,/q\.kind===\"checkpoint\"&&activatedHere/);assert.doesNotMatch(main,/UNUSUAL SITE REACHED/);
});

test("Atlas shows unresolved distant signals without revealing intervening terrain",()=>{
  const main=readFileSync(new URL("../src/main.ts",import.meta.url),"utf8");assert.match(main,/signalBySection=new Map/);assert.match(main,/!seen && !frontier && !signal/);assert.match(main,/drawWaymarkIcon\(mctx,signal\.signalKind/);assert.match(main,/UNRESOLVED SIGNAL/);assert.match(main,/signals\.length} unresolved signals/);
});

test("rare architectural sites provide deterministic wards arcologies cloisters and fortress ruins",()=>{
  const districts=[],styles=new Set(),shapes=new Set(),sizes=new Set(),uses=new Set(),profiles=new Set();
  for(let y=-22;y<=22;y++)for(let x=-22;x<=22;x++){const a=generateRegion("architectural-texture",x,y,1),b=generateRegion("architectural-texture",x,y,1);if(a.district){assert.deepEqual(a,b);districts.push(a);styles.add(a.district.style);}}
  assert.ok(districts.length>8&&districts.length<160);assert.deepEqual([...styles].sort(),["arcology","city","cloister","fortress"]);
  for(const region of districts.slice(0,30)){const buildings=region.objects.filter(o=>o.kind==="architecturalBuilding");assert.ok(buildings.length>=2);for(const building of buildings){assert.equal(region.tiles[building.door.y*32+building.door.x].blocked,false);assert.equal(region.tiles[building.door.y*32+building.door.x].structure,"districtDoor");assert.ok(building.entrances?.length>=1);for(const entrance of building.entrances){assert.equal(region.tiles[entrance.y*32+entrance.x].blocked,false);assert.equal(region.tiles[entrance.y*32+entrance.x].structure,"districtDoor")}assert.ok(building.bounds.w>=7&&building.bounds.h>=6);assert.ok(building.footprint.length>20);shapes.add(building.shape);sizes.add(`${building.bounds.w}x${building.bounds.h}`);uses.add(building.buildingUse);profiles.add(building.roofProfile)}assert.ok(sectionSites(region.seed,region.rx,region.ry,1).some(o=>o.kind==="architecturalDistrict"));}
  for(const shape of ["courtyard","cross","hshape","lshape","rect"])assert.ok(shapes.has(shape));assert.ok(sizes.size>=8);assert.ok(uses.size>=10);assert.deepEqual([...profiles].sort(),["flat","gable","spire","stepped"]);
});

test("building roofs conceal contents outside and cut away only in their own interior",()=>{
  const renderer=readFileSync(new URL("../src/renderer.ts",import.meta.url),"utf8");assert.match(renderer,/structureOccupancy\(map,32,p\.x,p\.y,o\.id\)/);assert.match(renderer,/if\(inside\).*return/);assert.match(renderer,/for\(const o of objectLists\.structures\).*architecturalBuilding/);assert.match(renderer,/roofs render after actors so exterior views conceal contents/);assert.match(renderer,/facadeRhythm/);assert.match(renderer,/roofProfile/);assert.match(renderer,/districtDoor/);
});

test("Atlas pans from compact discovery records and details only current or selected sections",()=>{
  const main=readFileSync(new URL("../src/main.ts",import.meta.url),"utf8"),game=readFileSync(new URL("../src/game.ts",import.meta.url),"utf8"),renderer=readFileSync(new URL("../src/renderer.ts",import.meta.url),"utf8");assert.match(game,/this\.save\.atlas \|\|=/);assert.match(game,/terrain: this\.map\.dominant/);assert.match(main,/save\.atlas\?\.\[key\]/);assert.match(main,/w \/ \(2 \* cell\)/);assert.match(main,/detailed\?sites:compact/);assert.doesNotMatch(main,/const region = generateRegion\(save\.seed, rx, ry/);assert.match(renderer,/ctx\.beginPath\(\);for\(const c of cells\)ctx\.rect/);assert.match(renderer,/function structureRenderMeta\(o\)/);assert.equal((renderer.match(/new Set\(cells\.map/g)||[]).length,1);
});

test("Atlas detail labels choose non-overlapping offsets and elide text that cannot fit",()=>{
  const main=readFileSync(new URL("../src/main.ts",import.meta.url),"utf8");assert.match(main,/function drawAtlasLabels\(labels,bounds,fontSize\)/);assert.match(main,/candidates=\[\[label\.x\+7,label\.y-5\]/);assert.match(main,/!placed\.some\(p=>overlap\(p,q\)\)/);assert.match(main,/text=text\.slice\(0,-2\)\+"…"/);assert.match(main,/if\(!spot\)continue/);
});

test("district streets and every walk-in building remain reachable from the section hub",()=>{
  let region;for(let y=-30;!region&&y<=30;y++)for(let x=-30;!region&&x<=30;x++){const q=generateRegion("district-reachability",x,y,1);if(q.district)region=q}assert.ok(region);
  const seen=new Set(["16,16"]),queue=[[16,16]];while(queue.length){const [x,y]=queue.shift();for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const a=x+dx,b=y+dy,k=`${a},${b}`;if(a>=0&&a<32&&b>=0&&b<32&&!seen.has(k)&&!region.tiles[b*32+a].blocked){seen.add(k);queue.push([a,b])}}}
  for(const building of region.objects.filter(o=>o.kind==="architecturalBuilding")){assert.ok(seen.has(`${building.door.x},${building.door.y}`));assert.ok(seen.has(`${building.x},${building.y}`));}
});

test("architectural doors cross thin boundary walls into visible usable interiors",()=>{
  let checked=0;
  for(let y=-20;y<=20&&checked<24;y++)for(let x=-20;x<=20&&checked<24;x++){
    const region=generateRegion("district-interior-regression",x,y,1);if(!region.district)continue;
    for(const building of region.objects.filter(o=>o.kind==="architecturalBuilding")){
      assert.ok(building.entrances.length>=1);assert.ok(building.footprint.some(c=>region.tiles[c.y*32+c.x].structure==="districtInterior"));
      for(const entrance of building.entrances){const door=region.tiles[entrance.y*32+entrance.x];assert.equal(door.structure,"districtDoor");assert.equal(door.blocked,false)}
      for(const c of building.footprint){const t=region.tiles[c.y*32+c.x];if(t.structure==="districtWall"){assert.equal(t.blocked,false);assert.ok(t.wallSides.length>=1)}}
      checked++;
    }
  }
  assert.ok(checked>=24);
  const game=readFileSync(new URL("../src/game.ts",import.meta.url),"utf8"),renderer=readFileSync(new URL("../src/renderer.ts",import.meta.url),"utf8");assert.match(game,/\["shackWall",\s*"districtWall"\]/);assert.match(renderer,/structureOccupancy\(map,32,p\.x,p\.y,o\.id\)/);assert.match(renderer,/districtWall[\s\S]*s\*\.22/);
});

test("resume safety accepts newly thinned district walls without carving changed world geometry",()=>{
  let q;for(let y=-25;!q&&y<=25;y++)for(let x=-25;!q&&x<=25;x++){const r=generateRegion("CINDER-VERGE-47",x,y,1);if(r.district)q=r}assert.ok(q);const wall=q.tiles.find(t=>t.structure==="districtWall"),s=freshSave();Object.assign(s.session,{rx:q.rx,ry:q.ry,x:wall.x+.3,y:wall.y+.1});s.position={area:"overworld",rx:q.rx,ry:q.ry,x:wall.x+.3,y:wall.y+.1};const g=new Game(s,0);assert.equal(g.map.tiles[wall.y*32+wall.x].blocked,false);assert.equal(footprintOpen(g.map,32,g.player.x,g.player.y),true);assert.doesNotMatch(g.message,/nearest stable ground/);
});

test("resume safety preserves valid positions exactly and handles any blocked terrain",()=>{
  const map={tiles:Array.from({length:25},(_,i)=>({x:i%5,y:Math.floor(i/5),blocked:false}))},valid={x:2.125,y:2.25};assert.equal(relocateIfStranded(valid,map,5),false);assert.deepEqual(valid,{x:2.125,y:2.25});map.tiles[2*5+2].blocked=true;const stranded={x:2.125,y:2.25};assert.equal(relocateIfStranded(stranded,map,5),true);assert.equal(footprintOpen(map,5,stranded.x,stranded.y),true);assert.notDeepEqual(stranded,{x:2.125,y:2.25});
});

test("pausing repairs only an invalid player footprint without resetting the current journey",()=>{
  const s=freshSave(),g=new Game(s,0),width=32,projectiles=[{id:"saved-shot"}],effects=[{id:"saved-effect"}],enemies=g.enemies,area=g.area,rx=g.rx,ry=g.ry,inventory=structuredClone(s.inventory),hp=g.player.hp,stamina=g.player.stamina,valid={x:g.player.x,y:g.player.y},message=g.message;
  g.projectiles=projectiles;g.effects=effects;g.setPaused(true,100);
  assert.deepEqual({x:g.player.x,y:g.player.y},valid);assert.equal(g.message,message);assert.equal(g.paused,true);
  g.setPaused(false,125);const blockedIndex=Math.floor(g.player.y+.7)*width+Math.floor(g.player.x+.5);g.map.tiles[blockedIndex]={...g.map.tiles[blockedIndex],blocked:true};g.setPaused(true,200);
  assert.equal(footprintOpen(g.map,width,g.player.x,g.player.y),true);assert.notDeepEqual({x:g.player.x,y:g.player.y},valid);assert.equal(g.area,area);assert.equal(g.rx,rx);assert.equal(g.ry,ry);assert.equal(g.enemies,enemies);assert.equal(g.projectiles,projectiles);assert.equal(g.effects,effects);assert.deepEqual(s.inventory,inventory);assert.equal(g.player.hp,hp);assert.equal(g.player.stamina,stamina);assert.match(g.message,/nearby stable ground/);assert.deepEqual(s.position,{area:g.area,rx:g.rx,ry:g.ry,x:g.player.x,y:g.player.y});
});

test("district inspection records optional architectural lore",()=>{
  const s=freshSave(),o={id:"district-test",kind:"architecturalDistrict",name:"Hollow Ward",districtStyle:"city",state:"unread",actions:["inspect"]},result=applyInteraction(o,"inspect",s,"overworld:8,8:g1");assert.equal(result.ok,true);assert.equal(result.transition,"district");assert.ok(s.narrative.journal.some(j=>j.title==="Hollow Ward"));
});

test("equipped gear uses deterministic family silhouettes elemental accents and power marks",()=>{
  const main=readFileSync(new URL("../src/main.ts",import.meta.url),"utf8"),css=readFileSync(new URL("../styles.css",import.meta.url),"utf8");
  assert.match(main,/function itemIconDescriptor/);assert.match(main,/"pike"/);assert.match(main,/"cleaver"/);assert.match(main,/"sword"/);assert.match(main,/"bombard"/);assert.match(main,/"spindle"/);assert.match(main,/"caster"/);assert.match(main,/"mantle"/);assert.match(main,/"coat"/);assert.match(main,/gearIcon\(item,slot\)/);assert.match(main,/dataset\.family/);assert.match(main,/Math\.ceil\(q\.power\/3\)/);assert.match(css,/\.gear-icon/);assert.doesNotMatch(css,/\.gear-card::before/);
});

test("journal trail examples invoke the exact ground-waymark drawing function",()=>{
  const main=readFileSync(new URL("../src/main.ts",import.meta.url),"utf8"),renderer=readFileSync(new URL("../src/renderer.ts",import.meta.url),"utf8");
  assert.match(renderer,/export function drawWaymarkIcon/);assert.match(renderer,/drawWaymarkIcon\(ctx,o\.signalKind,s\)/);assert.match(main,/import \{ screenToWorld, drawWaymarkIcon, rendererDiagnostics \}/);assert.match(main,/drawWaymarkIcon\(ctx,signal,82\)/);assert.doesNotMatch(main,/M 13 0 A 13 13/);
});

test("rare shelters host deterministic merchants creatures and displacement thresholds",()=>{
  const kinds=new Set();for(let y=-30;y<=30;y++)for(let x=-30;x<=30;x++){const a=generateRegion("shelter-surprises",x,y,1),b=generateRegion("shelter-surprises",x,y,1),q=a.objects.find(o=>["shelterMerchant","shelterCreature","displacementDevice"].includes(o.kind));assert.deepEqual(a,b);if(q){kinds.add(q.kind);assert.equal(a.tiles[Math.floor(q.y)*32+Math.floor(q.x)].structure,"shackInterior")}}
  assert.deepEqual([...kinds].sort(),["displacementDevice","shelterCreature","shelterMerchant"]);
});

test("shelter hazards and concealed displacement traps are rare deterministic interior-only events",()=>{
 let shelters=0,hazards=0,hidden=0,signaled=0;
 for(let y=-35;y<=35;y++)for(let x=-35;x<=35;x++){const a=generateRegion("shelter-trap-audit",x,y,1),b=generateRegion("shelter-trap-audit",x,y,1);assert.deepEqual(a,b);const shelter=a.objects.find(o=>o.kind==="shack");if(!shelter)continue;shelters++;for(const o of a.objects.filter(o=>["shelterHazard","displacementTrap","displacementDevice"].includes(o.kind))){const tile=a.tiles[o.y*32+o.x];assert.equal(tile.structure,"shackInterior");assert.ok(shelter.entrances.every(e=>Math.hypot(o.x-e.x,o.y-e.y)>=2));if(o.kind==="shelterHazard")hazards++;else if(o.kind==="displacementTrap"){hidden++;assert.equal(o.hidden,true);assert.deepEqual(o.actions,[])}else signaled++;}}
 assert.ok(hazards/shelters>.12&&hazards/shelters<.24);assert.ok(hidden/shelters>.006&&hidden/shelters<.025);assert.ok(signaled/shelters>.035&&signaled/shelters<.075);
 const game=readFileSync(new URL("../src/game.ts",import.meta.url),"utf8"),renderer=readFileSync(new URL("../src/renderer.ts",import.meta.url),"utf8");assert.match(game,/startDisplacement\(trap,true\)/);assert.match(game,/structureOccupancy\(this\.map\.tiles,width,p\.x,p\.y\)/);assert.match(game,/o\.shelterId===insideId/);assert.match(game,/relocateIfStranded\(this\.player,this\.map/);assert.match(renderer,/o\.kind===\"displacementTrap\"&&o\.state!==\"used\"/);
});

test("shelter creature gifts are once-only and displacement travel is explicitly guarded",()=>{
  const s=freshSave(),c={id:"gift",kind:"shelterCreature",name:"Hearth Moth",gift:"aperture",state:"watching",actions:["commune"]};assert.equal(applyInteraction(c,"commune",s,"overworld:2:3:g1").ok,true);const value=s.perception.aperture;applyInteraction(c,"commune",s,"overworld:2:3:g1");assert.equal(s.perception.aperture,value);
  const game=readFileSync(new URL("../src/game.ts",import.meta.url),"utf8")+readFileSync(new URL("../src/atlas.ts",import.meta.url),"utf8");assert.match(game,/activeDisplacement/);assert.match(game,/displacementJourney/);assert.match(game,/guardian lives/);assert.match(game,/Reach a physical Wayglass/);
});

test("canyons kill grounded wayfarers but do not block either side's projectiles",()=>{
  const map={tiles:Array.from({length:25},(_,i)=>({x:i%5,y:Math.floor(i/5),kind:"ash",blocked:false}))};map.tiles[2*5+2]={x:2,y:2,kind:"canyon",blocked:true,environment:"canyon"};
  assert.equal(projectileTileOpen(map,5,2.5,2.5),true);assert.equal(tileOpen(map,5,2.5,2.5),false);assert.equal(footprintTouchesCanyon(map,5,1.5,1.5),true);
  const enemy=createCombatant("ashling",3,2),shots=[{id:"cross",x:1.2,y:2.45,dx:1,dy:0,speed:5,life:1,damage:9,path:"straight",hits:{}}];
  updateProjectiles(shots,[enemy],map,5,.45);assert.ok(enemy.hp<enemy.maxHp);
  const s=freshSave(),g=new Game(s,0);g.map.tiles=Array.from({length:1024},(_,i)=>({x:i%32,y:Math.floor(i/32),kind:"ash",blocked:false}));g.player.x=1;g.player.y=1;g.map.tiles[1*32+2]={x:2,y:1,kind:"canyon",blocked:true,environment:"canyon"};g.update(.3,{state:{x:1,y:0},consume:()=>false},100);assert.equal(s.worldFlags.deaths,1);assert.match(g.message,/Lost to the canyon/);
});

test("void sentinels are rare deterministic deep-region creatures with animated appendages",()=>{
  let found=null,count=0;for(let y=-25;y<=25;y++)for(let x=-25;x<=25;x++){const a=generateRegion("sentinel-ecology",x,y,1),b=generateRegion("sentinel-ecology",x,y,1);assert.deepEqual(a,b);for(const e of a.enemySpawns)if(e.kind==="voidSentinel"){found=e;count++;assert.ok(Math.abs(x)+Math.abs(y)>7)}}assert.ok(found);assert.ok(count<300);
  const c=createCombatant("voidSentinel",4,4);assert.equal(c.tentacles,7);assert.ok(c.range>=6);const renderer=readFileSync(new URL("../src/renderer.ts",import.meta.url),"utf8");assert.match(renderer,/kind==="voidSentinel"/);assert.match(renderer,/Math\.sin\(Number\(frame\)\*\.18/);
});

test("Atlas imports its wayfinding dependency and frame errors cannot terminate animation",()=>{
  const main=readFileSync(new URL("../src/main.ts",import.meta.url),"utf8");assert.match(main,/wayfindingCues,\s*\} from "\.\/world\.ts"/);assert.match(main,/function frame\(now\) \{\s*try \{/);assert.match(main,/finally \{\s*requestAnimationFrame\(frame\)/);
});

test("full-footprint shelter collision prevents doorway wall pockets",()=>{
  const map={tiles:Array.from({length:25},(_,i)=>({x:i%5,y:Math.floor(i/5),kind:"ash",blocked:false}))};map.tiles[2*5+2]={x:2,y:2,kind:"ash",blocked:false,structure:"shackWall",wallSides:["south"]};const p={x:1,y:2.2};moveAxis(p,1,0,map,5);assert.ok(p.x<2,"cannot slide sideways into the thin south-wall pocket");
  map.tiles[2*5+2]={...map.tiles[2*5+2],structure:"shackDoor",wallSides:[]};const door={x:1,y:2.2};moveAxis(door,1,0,map,5);assert.ok(door.x>1.8,"the actual doorway remains passable");
});

test("ranged ecology mixes visible bolts with uncanny instant strikes",()=>{
  const bolt=createCombatant("sparkWarden",2,2),instant=createCombatant("veilMoth",2,2),map={tiles:Array.from({length:100},()=>({kind:"ash",blocked:false}))},p={x:3,y:2};bolt.telegraph=instant.telegraph=.01;let shots=0;assert.equal(updateEnemyAI(bolt,p,map,10,.02,1,null,()=>shots++),false);assert.equal(shots,1);assert.equal(instant.instantStrike,true);assert.equal(updateEnemyAI(instant,p,map,10,.02,1,null,()=>shots++),true);assert.equal(shots,1);
});

test("release 1310 loads normal play and the isolated Proving Ground coherently",()=>{
  const html=readFileSync(new URL("../index.html",import.meta.url),"utf8"),sw=readFileSync(new URL("../sw.js",import.meta.url),"utf8");
  const build=readFileSync(new URL("../scripts/build.mjs",import.meta.url),"utf8");
  assert.match(html,/const release = "1310"/);assert.match(html,/styles\.css\?v=1310/);assert.match(html,/params\.get\("dev"\) === "proving-ground"/);assert.match(html,/import\(\`\$\{entry\}\?v=\$\{release\}\`\)/);
  assert.match(sw,/CACHE_PREFIX = "infinite-corridor-"/);assert.match(sw,/`\$\{CACHE_PREFIX\}v1310`/);assert.match(sw,/styles\.css\?v=1310/);assert.match(sw,/proving-ground-labs\.js\?v=1310/);assert.match(sw,/dungeon-framework\.js\?v=1310/);assert.match(sw,/renderer\.js\?v=1310/);
  assert.match(build,/release='1310'/);assert.match(build,/proving-ground-labs/);assert.match(build,/\.js\?v=\$\{release\}/);
  assert.doesNotThrow(()=>new Script(sw),"normal-play service worker parses");
  assert.doesNotThrow(()=>new Script(readFileSync(new URL("../proving-ground/sw.js",import.meta.url),"utf8")),"Proving Ground service worker parses");
});

test("Shelter Gallery uses six deterministic production shelter families",()=>{
  assert.equal(SHELTER_FIXTURES.length,6);
  for(const spec of SHELTER_FIXTURES){
    const fixture=createShelterFixture(spec.id,0),report=shelterFixtureReport(fixture);
    assert.equal(report.family,spec.family);
    assert.equal(report.enterable,true);
    assert.ok(report.entrances>0);
    assert.ok(report.interiorTiles>0);
    assert.deepEqual(report.section,[spec.rx,spec.ry]);
  }
});

test("Proving Ground resets scratch state and cannot import persistence",()=>{
  const first=createShelterFixture("timber",0),second=createShelterFixture("timber",0);
  first.save.currency=999;
  assert.notEqual(first.save,second.save);
  assert.notEqual(second.save.currency,999);
  const source=readFileSync(new URL("../src/proving-ground.ts",import.meta.url),"utf8");
  assert.doesNotMatch(source,/persistence|saveGame|loadSave|main\.ts/);
  assert.match(source,/visibilitychange/);
  assert.match(source,/scratch state; only explicit candidate recovery checkpoints persist/);
});

test("Proving Ground exposes every production diagnostic laboratory and direct scenario",()=>{
  assert.equal(LABORATORIES.length,25);assert.ok(LABORATORIES.some(q=>q.id==="combat-assets"));assert.ok(LABORATORIES.some(q=>q.id==="creature-assets"));assert.ok(LABORATORIES.every(q=>q.status==="implemented"));
  for(const {id} of LABORATORIES){const scenarios=scenariosForLab(id);assert.ok(scenarios.length>0,id);const first=createLabFixture({lab:id,scenario:scenarios[0].id,seed:"all-labs",variant:1,now:0});assert.equal(labReport(first).scratch,true)}
});

test("Wayglass lab exposes independent travel, rest, manual, guidance, migration, and drought fixtures",()=>{for(const scenario of scenariosForLab("wayglass")){const a=createLabFixture({lab:"wayglass",scenario:scenario.id,seed:"nav-lab",now:0}),b=createLabFixture({lab:"wayglass",scenario:scenario.id,seed:"nav-lab",now:0});assert.equal(a.scenario,scenario.id);assert.deepEqual(labReport(a).diagnostics,labReport(b).diagnostics)}const rest=createLabFixture({lab:"wayglass",scenario:"activated-rest-point",seed:"nav-lab",now:0});assert.equal(Object.keys(rest.save.checkpoints).length,0);assert.equal(rest.save.activeCheckpoint.name,"Singing Array");const pair=createLabFixture({lab:"wayglass",scenario:"travel-pair",seed:"nav-lab",now:0});assert.equal(Object.keys(pair.save.checkpoints).length,2);const dual=createLabFixture({lab:"wayglass",scenario:"dual-compass",seed:"nav-lab",now:0});assert.ok(dual.save.manualWaypoint);assert.ok(dual.save.viewport.activeHuntId)});

test("vendor comparisons expose every positive negative and empty-slot delta",()=>{const candidate={id:'candidate',name:'Cinder Pike',slot:'primary',power:8,property:'reach',affixes:[{id:'attack',value:2},{id:'reach',value:.1}]},equipped={id:'old',name:'Verge Cleaver',slot:'primary',power:9,property:'impact',affixes:[{id:'attack',value:1}]};const deltas=compareItemStats(candidate,equipped);assert.equal(deltas.find(q=>q.id==='power').direction,'down');assert.equal(deltas.find(q=>q.id==='reach').direction,'up');assert.ok(deltas.some(q=>q.id==='attackArc'));assert.ok(compareItemStats(candidate,null).every(q=>q.direction==='empty'))});

test("sphere upgrades are ranked persistent bounded and cannot refund spheres through salvage",()=>{const save=freshSave();save.materials.weaponSphere=10;const before={...save.equipment.primary};let r=upgradeEquipment(save,'primary');assert.equal(r.ok,true);assert.equal(save.equipment.primary.upgradeRank,1);assert.equal(save.equipment.primary.basePower,before.power);assert.equal(save.materials.weaponSphere,9);const round=deserializeSave(serializeSave(save));assert.equal(round.equipment.primary.upgradeRank,1);const cost=upgradeCost(round.equipment.primary);assert.equal(cost.amount,2);round.materials.weaponSphere=0;assert.equal(upgradeEquipment(round,'primary').ok,false);round.inventory=[round.equipment.primary];const iron=salvageInventoryItem(round,0).iron;assert.ok(iron>=1);assert.equal(round.materials.weaponSphere,0)});

test("Aperture disciplines unlock by threshold and active traversal state survives roundtrip",()=>{const save=freshSave();assert.equal(apertureBand(0).id,'dormant');assert.equal(apertureBand(18).id,'open');assert.equal(learnApertureSkill(save,'ember-form').ok,false);save.perception.aperture=36;for(const id of Object.keys(APERTURE_SKILLS))assert.equal(learnApertureSkill(save,id).ok,true);save.magicSkills.active={id:'aerial-step',rank:1,remaining:2.5};const round=deserializeSave(serializeSave(save));assert.equal(round.magicSkills.active.remaining,2.5);assert.equal(round.apertureBand,'resonant')});

test("dynamic melee patterns commit readable wall-safe movement and recovery",()=>{const map={tiles:Array.from({length:100},(_,i)=>({x:i%10,y:Math.floor(i/10),kind:'floor',blocked:i%10===6})),width:10},player={x:5,y:5},enemy=createCombatant('ashenHound',2,5,false,[]);enemy.aggro=true;enemy.meleePatterns=['zigzag'];enemy.cooldown=0;for(let i=0;i<30;i++)updateEnemyAI(enemy,player,map,10,.1,i*100);assert.ok(enemy.x<6);assert.ok(enemy.cooldown>=0);assert.ok(MELEE_PATTERNS.zigzag.stages===2)});

test("magic inventory and melee-pattern scenarios are directly reproducible",()=>{for(const lab of ['magic','inventory','combat']){const scenarios=scenariosForLab(lab);assert.ok(scenarios.length>=5);for(const scenario of scenarios.slice(0,8)){const fixture=createLabFixture({lab,scenario:scenario.id,seed:'progression-lab',now:0});assert.equal(fixture.lab,lab);assert.equal(labReport(fixture).scratch,true)}}});

test("Proving Ground dungeon and combat recipes instantiate production maps deterministically",()=>{
  const cases=[["ordinary-dungeon","kiln"],["deep-dungeon","fortress"],["threefold","threefold"],["combat","vesperwing"]];
  for(const [lab,scenario] of cases){
    const a=createLabFixture({lab,scenario,seed:"lab-proof",variant:2,now:0}),b=createLabFixture({lab,scenario,seed:"lab-proof",variant:2,now:0});
    const ar=labReport(a),br=labReport(b);
    assert.equal(ar.lab,lab);assert.equal(ar.production,true);assert.equal(ar.identity,br.identity);assert.equal(ar.recipe,br.recipe);
    assert.deepEqual(a.game.map.tiles,b.game.map.tiles);assert.ok(a.game.map.tiles.some(q=>!q.blocked));assert.ok(a.game.enemies.length>0);
    if(lab!=="combat")assert.ok(teleportTargets(a).length>1);
  }
});

test("Proving Ground v2 keeps scratch saves independent and URL-addressable",()=>{
  const a=createLabFixture({lab:"ordinary-dungeon",scenario:"cistern",seed:"isolation",variant:4,now:0}),b=createLabFixture({lab:"ordinary-dungeon",scenario:"cistern",seed:"isolation",variant:4,now:0});
  a.save.currency=777;assert.notEqual(b.save.currency,777);assert.notEqual(a.save,b.save);
  const source=readFileSync(new URL("../src/proving-ground.ts",import.meta.url),"utf8");
  assert.doesNotMatch(source,/persistence|saveGame|loadSave|main\.ts/);assert.match(source,/history\.replaceState/);assert.match(source,/scratch state; only explicit candidate recovery checkpoints persist/);
});

test("boot imports the game independently of best-effort service-worker updates",()=>{
  const html=readFileSync(new URL("../index.html",import.meta.url),"utf8");
  const importAt=html.indexOf('import(`${entry}?v=${release}`)');
  const updateAt=html.indexOf("void updateServiceWorker()");
  assert.ok(importAt>0&&updateAt>importAt,"the game import starts before the optional cache update");
  assert.match(html,/registration\.update\(\)\.catch/);
  assert.match(html,/continuing without offline caching/);
  // Release 185: the only reload is the "new release ready" button's tap handler; the page never reloads itself.
  assert.equal((html.match(/location\.reload\(\)/g)||[]).length,(html.match(/onclick = \(\) => location\.reload\(\)/g)||[]).length);
  assert.doesNotMatch(html,/await registration\.update\(\)/);
});

test("service-worker activation deletes only obsolete Infinite Corridor caches",()=>{
  const sw=readFileSync(new URL("../sw.js",import.meta.url),"utf8");
  assert.match(sw,/k\.startsWith\(CACHE_PREFIX\) && k !== CACHE/);
  assert.doesNotMatch(sw,/ks\.filter\(\(k\) => k !== CACHE\)/);
});

test("development server serves versioned assets and rejects traversal",async(t)=>{
  const child=spawn(process.execPath,["scripts/dev.mjs"],{cwd:new URL("..",import.meta.url),env:{...process.env,HOST:"127.0.0.1",PORT:"0"},stdio:["ignore","pipe","pipe"]});
  t.after(()=>child.kill());
  const address=await new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(new Error("development server did not start")),5000);
    child.once("error",reject);
    child.stdout.on("data",chunk=>{const match=chunk.toString().match(/http:\/\/127\.0\.0\.1:(\d+)/);if(match){clearTimeout(timer);resolve(`http://127.0.0.1:${match[1]}`)}});
  });
  for(const path of ["/?v=90","/?dev=proving-ground","/styles.css?v=90","/sw.js?v=90","/src/main.js?v=90","/src/proving-ground.ts","/src/proving-ground-labs.ts"]){const response=await fetch(`${address}${path}`);assert.equal(response.status,200,path)}
  for(const path of ["/%2e%2e%2fpackage.json","/%2e%2e%5cpackage.json"]){const response=await fetch(`${address}${path}`);assert.equal(response.status,404,path)}
});

test("Atlas opening tap cannot immediately activate travel controls",()=>{
  const main=readFileSync(new URL("../src/main.ts",import.meta.url),"utf8");
  assert.equal((main.match(/\$\("#mapTravel"\)\.onclick/g)||[]).length,1);
  assert.match(main,/atlasOpenedAt = performance\.now\(\)/);
  assert.match(main,/performance\.now\(\) - atlasOpenedAt < 500/);
});

test("distance scaling softens beyond ring ten while exceptional breaches stay uncommon",()=>{
  assert.deepEqual(regionalThreat(6,8),{ring:10,hpMultiplier:1.8,damageMultiplier:1.5,xpMultiplier:1.6});
  assert.deepEqual(regionalThreat(12,16),{ring:20,hpMultiplier:2.2,damageMultiplier:1.75,xpMultiplier:2.2});
  const tiles=Array.from({length:32*32},(_,i)=>({x:i%32,y:Math.floor(i/32),blocked:false}));
  let count=0,max=1;for(let i=0;i<500;i++){const q=apertureEncounterSpawns("balance",`area:${i}`,36,tiles);if(q[0]){count++;max=Math.max(max,q[0].threatMultiplier)}}
  assert.ok(count>90&&count<190);assert.equal(max,2.2);
});

test("established wayfarers receive weapon milestones and can reinforce with ordinary iron",()=>{
  const s=freshSave();s.level=10;s.inventory=Array.from({length:6},(_,i)=>({id:"old-"+i,name:"Glassweave Coat",slot:"armor",power:3,property:"stamina"}));
  assert.deepEqual(grantMilestoneGear(s),["Cinder Pike","Needle Caster"]);
  assert.equal(s.inventory.length,8);assert.equal(EQUIPMENT_CAPACITY,60);
  assert.deepEqual(grantMilestoneGear(s),[]);
  const g=new Game(s,0);s.materials.cinderIron=3;assert.equal(g.upgrade(),true);assert.equal(s.weaponLevel,1);assert.equal(s.materials.cinderIron,0);
});

test("tiered inventory affixes are visible mechanical sortable and auto-salvage only at capacity",()=>{
  const epic=Array.from({length:100},(_,i)=>generateItem("affix:"+i,12)).find(q=>q.affixes?.some(a=>a.id==="reach"));
  assert.ok(epic);assert.ok(["rare","epic","relic"].includes(itemTier(epic)));assert.ok(affixValue(epic,"reach")>0);assert.ok(itemScore(epic)>epic.power*10);
  const s=freshSave();s.inventory=Array.from({length:EQUIPMENT_CAPACITY},(_,i)=>({...generateItem("full:"+i,1),power:1,tier:"common",affixes:[]}));
  const strong={...generateItem("strong",15),power:20,tier:"relic",affixes:[{id:"attack",value:7}]},iron=s.materials.cinderIron;
  const stored=storeInventoryItem(s,strong);assert.equal(stored.stored,true);assert.equal(s.inventory.length,EQUIPMENT_CAPACITY);assert.ok(s.inventory.some(q=>q.id===strong.id));assert.equal(stored.iron,1);assert.equal(s.materials.cinderIron,iron+1);/* tool rounds (2026-11-11): a full pack's salvage pays the tier's iron again (a common piece: 1); release 663 paid none */
  const n=s.inventory.length,manual=salvageInventoryItem(s,0);assert.ok(manual.iron>=1);assert.equal(s.inventory.length,n-1);
  const main=readFileSync(new URL("../src/main.ts",import.meta.url),"utf8");assert.match(main,/inventoryView[\s\S]*slotFilter[\s\S]*tierFilter[\s\S]*sortFilter/);assert.match(main,/describeAffixes/);
});

test("inventory comparisons mark every improved and reduced equipped stat independently",()=>{
  const equipped={slot:"charm",power:6,affixes:[{id:"movement",value:.12},{id:"reach",value:.08}]},candidate={slot:"charm",power:8,affixes:[{id:"movement",value:.05},{id:"ward",value:.09}]},stats=compareItemStats(candidate,equipped),byId=Object.fromEntries(stats.map(q=>[q.id,q]));
  assert.equal(byId.power.direction,"up");assert.equal(byId.movement.direction,"down");assert.equal(byId.reach.direction,"down");assert.equal(byId.ward.direction,"up");assert.equal(byId.ward.formatted,"9%");
  const main=readFileSync(new URL("../src/main.ts",import.meta.url),"utf8"),css=readFileSync(new URL("../styles.css",import.meta.url),"utf8");assert.match(main,/compareItemStats\(item,save\.equipment\[item\.slot\]\)/);assert.match(main,/↑ /);assert.match(main,/↓ /);assert.match(css,/\.stat-up[\s\S]*#91d79a/);assert.match(css,/\.stat-down[\s\S]*#e58c87/);
});

test("manual waypoint and guidance share one compact compass without replacing each other",()=>{
  const html=readFileSync(new URL("../index.html",import.meta.url),"utf8"),main=readFileSync(new URL("../src/main.ts",import.meta.url),"utf8"),style=readFileSync(new URL("../styles.css",import.meta.url),"utf8");
  assert.match(html,/id="navCompass"[\s\S]*id="navGuidanceArrow"[\s\S]*id="navManualArrow"/);
  assert.match(main,/function navigationTargets\(\)[\s\S]*activeHuntId[\s\S]*save\.manualWaypoint[\s\S]*guidance[\s\S]*manual/);
  assert.match(html,/id="mapWaypoint"/);assert.match(main,/\$\("#mapWaypoint"\)\.onclick/);assert.match(main,/save\.manualWaypoint=same\?null:\{kind:"section",area:"overworld"/);
  assert.match(main,/Math\.atan2\(dy,dx\)[\s\S]*updateNavigationCompass\(\)/);
  assert.match(style,/\.nav-compass\s*\{[\s\S]*position:\s*absolute[\s\S]*border-radius:\s*50%/);
  assert.match(style,/\.guidance-arrow\s*\{[^}]*#c8a8e1/);assert.match(style,/\.manual-arrow\s*\{[^}]*#5fe7ee/);
});

test("legacy waypoints normalize safely while hunt waypoints do not become manual destinations",()=>{
  const oldManual=freshSave();delete oldManual.manualWaypoint;oldManual.waypoint={rx:4,ry:-3,name:"Old marker"};const manual=migrateSave(oldManual);assert.deepEqual(manual.manualWaypoint,{kind:"section",area:"overworld",rx:4,ry:-3,label:"Old marker"});assert.equal("waypoint" in manual,false);
  const oldHunt=freshSave();delete oldHunt.manualWaypoint;oldHunt.waypoint={rx:7,ry:8,source:"viewport",huntId:"hunt"};const hunt=migrateSave(oldHunt);assert.equal(hunt.manualWaypoint,null);
  assert.equal(normalizeManualWaypoint({area:"dungeon",rx:1,ry:2}),null);assert.equal(normalizeManualWaypoint({rx:Infinity,ry:2}),null);
});

test("elite definitions preserve class identity while deterministic aspects vary",()=>{assert.equal(Object.keys(ELITE_DEFINITIONS).length,4);for(const d of Object.values(ELITE_DEFINITIONS)){assert.ok(d.stableModules.length>=2);assert.ok(d.variantModules.length>=3);assert.ok(d.threatCost>=8)}const a=eliteVariant('A','vesperwing','5,-2'),again=eliteVariant('A','vesperwing','5,-2'),b=eliteVariant('B','vesperwing','5,-2');assert.deepEqual(a,again);assert.notEqual(a.variantId,b.variantId);assert.ok(a.modules.includes('dive'));assert.ok(a.variantModules.length>=1);assert.ok(eliteThreat(a,8,1)>a.threatCost)});

test("elite poison hazards and cleansing are bounded persistent and deterministic",()=>{const s=freshSave(),status=ensureEliteState(s).status;applyPoison(status,3);let damage=0;tickEliteStatus(status,1.1,n=>damage+=n);assert.equal(damage,2);assert.ok(status.poison>1.8);s.consumables.clearrootAmpoule=1;assert.equal(cleansePoison(s),true);assert.equal(s.elites.status.poison,0);const hazards=[];for(let i=0;i<12;i++)addEliteHazard(hazards,{owner:'mire',kind:'ooze',life:5+i,radius:1,damage:4},8);assert.equal(hazards.length,8);assert.equal(tickEliteHazards(hazards,20).length,0);const round=deserializeSave(serializeSave(s));assert.equal(round.elites.status.poison,0)});

test("portal prerequisite and elite rewards are one-time",()=>{const s=freshSave();for(let i=0;i<4;i++)recordPortalPrey(s,'ashling');assert.equal(s.elites.contracts.knifeChoir.state,'available');const reward=completeElite(s,'knifeChoir'),marks=s.currency;assert.equal(reward.material,'weaponSphere');assert.equal(s.materials.weaponSphere,1);assert.equal(completeElite(s,'knifeChoir'),null);assert.equal(s.currency,marks)});

test("elite combatants are genuinely boss-scale but remain below Gate Revenant terror",()=>{for(const id of Object.keys(ELITE_DEFINITIONS)){const e=createCombatant(id,8,8);assert.equal(e.boss,true);assert.ok(e.maxHp>=230);assert.ok(e.damage>=17);assert.ok(e.eliteModules.length>=3);assert.ok(e.damage<22)}});

test("save v11 migration preserves old progress and initializes elite contracts",()=>{const old=freshSave();old.version=9;delete old.elites;old.currency=77;const s=migrateSave(old);assert.equal(s.version,SAVE_VERSION);assert.equal(s.currency,77);assert.equal(s.elites.contracts.vesperwing.state,'available');assert.equal(s.materials.weaponSphere,0);assert.equal(s.viewport.schema,VIEWPORT_SCHEMA)});

test("elite journal art is bundled and release build includes the elite module",()=>{const main=readFileSync(new URL('../src/main.ts',import.meta.url),'utf8'),css=readFileSync(new URL('../styles.css',import.meta.url),'utf8'),build=readFileSync(new URL('../scripts/build.mjs',import.meta.url),'utf8'),sw=readFileSync(new URL('../sw.js',import.meta.url),'utf8');assert.match(main,/ELITE_PORTRAITS/);assert.match(css,/elite-bestiary-atlas-v1-wide\.png/);assert.match(build,/'elites'/);assert.match(sw,/elite-bestiary-atlas-v1-wide\.png/)});

test("rare gate predators alone can carry aggro through a dungeon exit",()=>{
  const s=freshSave();let id=null;
  for(let i=0;i<5000&&!id;i++){const q=`dungeon:${s.seed}:g1:rare:${i}`;if(hashSeed(`${s.seed}:gate-predator:v1:${q}`)%1000<12)id=q;}
  assert.ok(id);const g=new Game(s,0);g.save.session.activeDungeonId=id;g.save.session.dungeonReturn={rx:2,ry:3,x:9,y:10};g.loadArea("dungeon",false);
  const predator=g.enemies.find(e=>e.gatePredator);assert.ok(predator);assert.equal(predator.maxHp,659);/* Beast Torment: a fresh Wayfarer's reference blow (16), not their own (12) */assert.equal(predator.damage,40);assert.ok(predator.scale>1.8);predator.aggro=true;
  assert.equal(g.leaveDungeon(),true);assert.equal(g.area,"overworld");const escaped=g.enemies.find(e=>e.gatePredator&&!e.dead);assert.ok(escaped);assert.equal(escaped.aggro,true);assert.match(g.message,/GATE REMAINS OPEN/);
  g.transitionSection(1,0);const crossing=g.enemies.find(e=>e.gatePredator&&!e.dead);assert.ok(crossing);assert.equal(crossing.aggro,true);
  const shelterMap={tiles:Array.from({length:16},(_,i)=>({x:i%4,y:Math.floor(i/4),kind:"ash",blocked:false}))};shelterMap.tiles[5].structure="shackInterior";assert.equal(footprintInsideStructure(shelterMap,4,.8,.4),true);shelterMap.tiles[5].structure="shackDoor";assert.equal(footprintInsideStructure(shelterMap,4,.8,.4),false);
});

test("water is lethal to footprints but transparent to projectiles",()=>{
  const map={tiles:Array.from({length:16},(_,i)=>({x:i%4,y:Math.floor(i/4),kind:"ash",blocked:false}))};
  map.tiles[5]={x:1,y:1,kind:"river",blocked:true,environment:"river"};
  assert.equal(footprintHazard(map,4,.8,.4),"river");
  assert.equal(footprintHazard(map,4,.49,.4),null,"brushing the water edge does not kill until the grounded center enters");
  assert.equal(projectileTileOpen(map,4,1.5,1.5),true);
  map.tiles[5]={...map.tiles[5],kind:"bridge",blocked:false,bridgeOver:"river"};
  assert.equal(footprintHazard(map,4,.8,.4),null);
});

test("hazard kill boxes use the grounded center and respect narrow bridge edges",()=>{
  const map={tiles:Array.from({length:25},(_,i)=>({x:i%5,y:Math.floor(i/5),kind:"ash",blocked:false}))};
  map.tiles[2*5+1]={x:1,y:2,kind:"canyon",blocked:true,environment:"canyon"};
  map.tiles[2*5+2]={x:2,y:2,kind:"bridge",blocked:false,bridgeOver:"canyon"};
  map.tiles[2*5+3]={x:3,y:2,kind:"canyon",blocked:true,environment:"canyon"};
  assert.equal(footprintHazard(map,5,1.51,1.3),null,"sprite may overlap the rim while its grounded center remains on the bridge");
  assert.equal(footprintHazard(map,5,2.49,1.3),null,"the opposite bridge edge remains safe");
  assert.equal(footprintHazard(map,5,2.51,1.3),"canyon","crossing the grounded center into the canyon is lethal");
});

test("ambient fauna stay sparse, deterministic, passive, and recognizable",()=>{
  let found=null;
  for(let y=-12;y<=12&&!found;y++)for(let x=-12;x<=12&&!found;x++){const a=generateRegion("quiet-ecology",x,y,1),b=generateRegion("quiet-ecology",x,y,1);assert.deepEqual(a,b);found=a.enemySpawns.find(e=>e.ambient);}
  assert.ok(found);assert.ok(["graze","follow","vanish"].includes(found.passiveBehavior));assert.ok(["mossGrazer","lanternDoe","hushling"].includes(found.kind));
  const e=createCombatant(found.kind,3,3);e.ambient=true;e.passiveBehavior=found.passiveBehavior;const map={tiles:Array.from({length:100},()=>({kind:"ash",blocked:false}))},p={x:3.5,y:3.5};assert.equal(updateEnemyAI(e,p,map,10,.1,1,null,()=>assert.fail("passive fauna cannot fire")),false);
});

test("danger waymarks fill only their forward corner while other silhouettes point naturally",()=>{
  const main=readFileSync(new URL("../src/main.ts",import.meta.url),"utf8"),renderer=readFileSync(new URL("../src/renderer.ts",import.meta.url),"utf8");
  assert.match(renderer,/if\(signalKind==='danger'\).*lineTo\(s\*\.07,-s\*\.09\).*lineTo\(s\*\.07,s\*\.09\)/);assert.doesNotMatch(renderer,/lineTo\(s\*\.43,0\)/);assert.match(main,/open side of the ring faces the route/);assert.match(main,/vertex where the two lines meet points toward the crossing/);assert.match(main,/corner filled with a red wedge faces the route/);assert.match(main,/open end of the spiral faces the route/);assert.match(main,/canvas\.width=canvas\.height=96/);
});

test("Map defaults to a bounded dungeon floor plan and toggles simply to the Corridor Atlas",()=>{
  const main=readFileSync(new URL("../src/main.ts",import.meta.url),"utf8"),html=readFileSync(new URL("../index.html",import.meta.url),"utf8");
  assert.match(html,/id="mapTitle"/);assert.match(html,/id="mapModeToggle"/);assert.match(html,/id="mapLegend"/);
  assert.match(main,/function drawDungeonMap/);assert.match(main,/cols=game\.map\.width\|\|24/);assert.match(main,/rows=game\.map\.height/);assert.match(main,/game\.map\.tiles/);assert.match(main,/game\.map\.objects/);assert.match(main,/game\.player\.x/);assert.match(main,/mapMode = game\.area === "dungeon" \? "dungeon" : "atlas"/);assert.match(main,/mapMode=mapMode==="dungeon"\?"atlas":"dungeon"/);assert.match(main,/local\?"Atlas":"Dungeon Map"/);assert.match(main,/if\(mapMode==="dungeon"\)return/);
});

test("provoked enemies pursue to the section gate regardless of their old home leash",()=>{
  const map={tiles:Array.from({length:32*32},(_,i)=>({x:i%32,y:Math.floor(i/32),kind:'ash',blocked:false}))};
  const enemy=createCombatant('ashling',2,16),player={x:29,y:16};
  alertEnemy(enemy);const before=enemy.x;updateEnemyAI(enemy,player,map,32,1,1000);
  assert.equal(enemy.aggro,true);assert.equal(enemy.ai.mode,'chase');assert.ok(enemy.x>before);
});

test("roadside shelters vary from timber shacks to masonry houses and miniature ruins",()=>{
  const forms=new Set(),names=new Set();let sharedSection=false;
  for(let y=-18;y<=18;y++)for(let x=-18;x<=18;x++){
    const region=generateRegion('roadside-architecture',x,y,1),shelter=region.objects.find(o=>o.kind==='shack');
    if(shelter){forms.add(shelter.facadeStyle);names.add(shelter.name);if(region.district)sharedSection=true;}
  }
  assert.ok(['stoneCottage','ruinedKeep','gatehouse','shrineHouse'].some(q=>forms.has(q)));
  assert.ok(names.has('Dilapidated Keep'));assert.ok(names.has('Abandoned Stone House'));assert.equal(sharedSection,true);
});

test("Vela sells the Crossing Sigil and trade failures remain visible in the shop",async()=>{
  const {buyFromVela}=await import('../src/game.ts'),s=freshSave();s.currency=100;
  const result=buyFromVela(s,'crossingSigil');assert.equal(result.ok,true);assert.equal(s.consumables.crossingSigil,1);
  const main=readFileSync(new URL('../src/main.ts',import.meta.url),'utf8');assert.match(main,/game\.message \? ` \$\{game\.message\}`/);
});

test("ranged creatures use restrained deterministic projectile patterns",()=>{
 const aim={x:1,y:0},sentinel=createCombatant('voidSentinel',4,4),wisp=createCombatant('cinderWisp',4,4),warden=createCombatant('sparkWarden',4,4);
 assert.equal(enemyProjectilePattern(sentinel,aim,1).length,3);assert.equal(enemyProjectilePattern(sentinel,aim,2).length,3);assert.equal(enemyProjectilePattern(sentinel,aim,3).length,3);
 const blast=enemyProjectilePattern(sentinel,aim,4);assert.equal(blast.length,1);assert.equal(blast[0].path,'grenade');assert.ok(blast[0].blastRadius>1);
 assert.equal(enemyProjectilePattern(wisp,aim,1).length,3);enemyProjectilePattern(warden,aim,1);enemyProjectilePattern(warden,aim,2);const arc=enemyProjectilePattern(warden,aim,3);assert.equal(arc[0].path,'arc');assert.equal(arc[0].jumpable,true);
});

test("Atlas exposes every activated Wayglass as an explicit fast-travel destination",()=>{
 const html=readFileSync(new URL('../index.html',import.meta.url),'utf8'),main=readFileSync(new URL('../src/main.ts',import.meta.url),'utf8');
 assert.match(html,/id="mapWayglassSelect"/);assert.match(main,/Object\.entries\(save\.checkpoints\|\|\{\}\)/);assert.match(main,/function selectedWayglassKey/);assert.match(main,/mapWayglassSelect"\)\.onchange/);assert.match(main,/game\.travelToCheckpoint\(save\.checkpoints\?\.\[key\] \? key : null\)/);
});

test("supply caches cannot masquerade as Wayglass travel points",()=>{
 const region=generateRegion("CINDER-VERGE-47",0,-2,1),cache=region.objects.find(o=>o.kind==="supplyCache");assert.ok(cache);assert.equal(region.objects.some(o=>o.kind==="checkpoint"),false);
 const sites=sectionSites("CINDER-VERGE-47",0,-2,1);assert.ok(sites.some(o=>o.kind==="supplyCache"&&o.name==="Supply Cache"));assert.equal(sites.some(o=>o.kind==="checkpoint"),false);
 const renderer=readFileSync(new URL("../src/renderer.ts",import.meta.url),"utf8"),main=readFileSync(new URL("../src/main.ts",import.meta.url),"utf8");assert.match(renderer,/kind === "chest" \|\| kind === "cache" \|\| kind === "supplyCache"/);assert.match(main,/kind==="supplyCache"\?"cache"/);assert.match(main,/cache:"#d7b96f"/);
});

test("Singing Arrays are intermediate rest points without becoming fast-travel Wayglasses",()=>{
 const main=readFileSync(new URL("../src/main.ts",import.meta.url),"utf8");
 assert.match(main,/o\.kind==="shrine"[\s\S]*REST POINT REACHED[\s\S]*save\.activeCheckpoint=/);
 assert.match(main,/respawn updated; no fast travel/);
 assert.doesNotMatch(main,/save\.checkpoints\[.*shrine/);
});

test("Atlas and Journal share the exact landmark symbol vocabulary",()=>{
 const main=readFileSync(new URL("../src/main.ts",import.meta.url),"utf8"),html=readFileSync(new URL("../index.html",import.meta.url),"utf8");
 for(const label of ["Wayglass","Singing Array","Crossing / Glass Kiln","Town","District / Ruin","Major Danger","Unusual Site"])assert.match(main,new RegExp(label.replace("/","\\/"))); // release 213: supply caches and shelters are no longer Atlas symbols (Tim); towns are
 assert.match(main,/function drawAtlasGlyph/);assert.match(main,/function atlasMark/);assert.match(main,/renderAtlasLegend/);assert.match(html,/id="mapLegend"/);
});

test("district roofs cut away only on true interior tiles and door sigils center on the door",()=>{
 const renderer=readFileSync(new URL("../src/renderer.ts",import.meta.url),"utf8");
 assert.match(renderer,/structureOccupancy\(map,32,p\.x,p\.y,o\.id\)/);
 assert.match(renderer,/const gx=\(o\.door\.x\+\.5\)\*s/);
 assert.match(renderer,/q\?ctx\.lineTo\(px,py\):ctx\.moveTo\(px,py\)/);
});

test("Reach is a build-wide melee and projectile distance stat",()=>{
 const s=freshSave();s.equipment.primary.affixes=[{id:"reach",value:.1}];s.equipment.secondary={id:"spark-coil",name:"Spark Coil",slot:"secondary",power:3,affixes:[{id:"reach",value:.25}]};s.equipment.charm={name:"Quiet Compass",slot:"charm",power:1,affixes:[{id:"reach",value:.15}]};
 assert.equal(characterStats(s).attackReach,.5);
 const g=new Game(s,0);assert.equal(g.fireSecondary(100,{x:1,y:0}),true);assert.ok(Math.abs(g.projectiles[0].life-2.4)<1e-9);
 const items=readFileSync(new URL("../src/items.ts",import.meta.url),"utf8"),main=readFileSync(new URL("../src/main.ts",import.meta.url),"utf8");assert.match(items,/secondary:\['attack','reach'\]/);assert.match(items,/labels=\{power:'Power',attack:'Attack',reach:'Reach'/);assert.match(main,/Reach does not enlarge explosions or spell areas/);
});

test("Journal groups encountered variants by creature and opens a large portrait viewer",()=>{
 const html=readFileSync(new URL("../index.html",import.meta.url),"utf8"),main=readFileSync(new URL("../src/main.ts",import.meta.url),"utf8");
 assert.match(html,/id="creatureViewer"[\s\S]*id="creatureViewerCanvas"/);assert.match(main,/function creatureVariants\(kind,baseName\)/);assert.match(main,/filter\(v=>v\.kind===kind/);assert.match(main,/trait-badge trait-/);assert.match(main,/function openCreatureViewer/);assert.match(main,/imageSmoothingEnabled=false/);assert.doesNotMatch(main,/if\(mode==="creatures"\)for\(const \[id,v\]/);
});

test("Journal glossary explains Power Attack Reach and area terminology",()=>{
 const main=readFileSync(new URL("../src/main.ts",import.meta.url),"utf8");
 for(const term of ["Power","Attack","Reach","Blast radius","Spell radius","Resistance"])assert.ok(main.includes(`["${term}"`));
 assert.match(readFileSync(new URL("../src/atlas-view.ts",import.meta.url),"utf8"),/glossary: Object\.freeze\(\{ sub: "key", focus: "glossary" \}\)/);/* menus phase 5: under World → Map key */assert.match(main,/Combat and equipment terms/);
});

test("encountered places carry bounded visual sigils and expandable Corridor lore",()=>{
 const main=readFileSync(new URL("../src/main.ts",import.meta.url),"utf8");
 assert.match(main,/const PLACE_LORE=/);assert.match(main,/Root-Sunk Cistern stored coolant and drinking water/);assert.match(main,/function placeMark\(id\)/);assert.match(main,/function placeDetails\(id,entry\)/);assert.match(main,/mode==="places"[\s\S]*placeMark\(id\)[\s\S]*placeDetails\(id,entry\)/);
});

test("Features and Symbols tabs have distinct scopes without duplicated presentation",()=>{
 const main=readFileSync(new URL("../src/main.ts",import.meta.url),"utf8");
 assert.match(main,/"Encountered features"/);assert.match(main,/"Map symbols and controls"/);/* menus phase 5: World → Regions & places and World → Map key, not Journal tabs */assert.match(main,/A universal reference for reading the Atlas/);assert.match(main,/FIELD FUNCTION —/);assert.match(main,/VISUAL CUE —/);assert.match(main,/CORRIDOR RECORD —/);assert.match(main,/const FEATURE_LORE=/);assert.match(main,/const FEATURE_VISUAL=/);assert.match(main,/id==="trap:fire"/);assert.match(main,/id==="trap:spikes"/);assert.match(main,/id==="bossCue"/);assert.match(main,/function featureDetails\(id,entry\)/);
});

function reachableDungeonCells(map,start){
 const seen=new Set([`${start.x},${start.y}`]),queue=[start];
 for(let i=0;i<queue.length;i++){const p=queue[i];for(const[dx,dy]of[[1,0],[-1,0],[0,1],[0,-1]]){const x=p.x+dx,y=p.y+dy,key=`${x},${y}`,tile=map.tiles[y*map.width+x];if(tile&&!tile.blocked&&!seen.has(key)){seen.add(key);queue.push({x,y})}}}
 return seen;
}

test("deep-v1 dungeon generation is deterministic and preserves ordinary dungeon bytes",()=>{
 const id=deepDungeonId("DEEP-SEED",3,-8,11),a=generateDeepDungeon("DEEP-SEED",id),b=generateDungeon("DEEP-SEED",id);
 assert.deepEqual(a,b);assert.deepEqual(a,generateDeepDungeon("DEEP-SEED",id));assert.equal(id,"dungeon:DEEP-SEED:g3:-8:11:deep-v1");
 assert.deepEqual(dungeonDescriptor(id),{recipe:"deep-v1",name:"The Threefold Deep",identity:"sealed deep dungeon",danger:"three wing wardens",depth:"deep"});
 for(const[ordinary,expected]of[["dungeon:S:g1","7f287b6e420b87e06926ab172389778ae6b8d5063989fbf703080251a87380c1"],["dungeon:S:g1:1:2:a","d4f3e0b43e0e00ac5f535e771ecd098f73f4f7bb81dbd5af9aafdaf52b7b1094"]])assert.equal(createHash("sha256").update(JSON.stringify(generateDungeon("S",ordinary))).digest("hex"),expected);
});

test("deep-v1 authored graph exposes stable wings anchors hazards and sealed finale metadata",()=>{
 const map=generateDeepDungeon("GRAPH",deepDungeonId("GRAPH",1,2,-4));assert.equal(map.width,64);assert.equal(map.height,64);assert.equal(map.tiles.length,4096);assert.deepEqual(map.entry,{x:31,y:59});assert.deepEqual(map.hub,{x:32,y:33});
 assert.deepEqual(map.wings.map(q=>q.id),["west","east","south"]);assert.equal(map.objects.filter(q=>q.kind==="deepReturn").length,3);assert.ok(map.objects.filter(q=>q.kind==="deepReturn").every(q=>q.state==="dormant"&&q.toX===map.hub.x&&q.toY===map.hub.y));
 const minibosses=map.enemySpawns.filter(q=>q.dungeonRole==="wingMiniboss");assert.deepEqual(minibosses.map(q=>q.id),["deep-v1-miniboss-west","deep-v1-miniboss-east","deep-v1-miniboss-south"]);assert.deepEqual(minibosses.map(q=>q.wingId),["west","east","south"]);assert.ok(map.enemySpawns.some(q=>q.id==="deep-v1-final-boss"&&q.dungeonRole==="finalBoss"));
 assert.equal(map.finalGateId,"deep-v1-final-gate");assert.equal(map.finalGateTiles.length,5);assert.deepEqual(map.finalEnemyIds,[...minibosses.map(q=>q.id),"deep-v1-final-boss"]);assert.deepEqual(map.finalGate.requires,minibosses.map(q=>q.id));
 const pits=map.tiles.filter(q=>q.pit);const bridges=map.tiles.filter(q=>q.kind==="bridge"&&q.bridgeOver==="canyon");assert.ok(pits.length>=30);assert.ok(pits.every(q=>q.environment==="canyon"&&q.blocked));assert.ok(bridges.length>=9);assert.ok(bridges.every(q=>q.permanent&&!q.blocked));
});

test("deep-v1 exit hub and minibosses are reachable while its final arena obeys the gate",()=>{
 const id=deepDungeonId("LOCK",1,7,7),closed=generateDeepDungeon("LOCK",id),open=generateDeepDungeon("LOCK",id,{gateOpen:true}),closedReach=reachableDungeonCells(closed,closed.entry),openReach=reachableDungeonCells(open,open.entry),key=q=>`${q.x},${q.y}`;
 assert.ok(closedReach.has(key(closed.hub)));assert.ok(closedReach.has(key(closed.objects.find(q=>q.kind==="exit"))));for(const q of closed.enemySpawns.filter(q=>q.dungeonRole==="wingMiniboss"))assert.ok(closedReach.has(key(q)),q.id);
 const finalBoss=closed.enemySpawns.find(q=>q.dungeonRole==="finalBoss");assert.equal(closedReach.has(key(finalBoss)),false);assert.equal(openReach.has(key(finalBoss)),true);assert.equal(closed.finalGate.state,"sealed");assert.equal(open.finalGate.state,"open");
});

test("deep-v1 entrances are sparse eligible deterministic additions independent of ordinary entrance IDs",()=>{
 let eligible=0,deep=0,ordinary=0;for(let y=-30;y<=30;y++)for(let x=-30;x<=30;x++){if(x===0&&y===0||x===4&&y===-2||x===-5&&y===3)continue;eligible++;const a=generateRegion("DEEP-FREQUENCY",x,y,1),b=generateRegion("DEEP-FREQUENCY",x,y,1);assert.deepEqual(a,b);const gates=a.objects.filter(q=>q.kind==="dungeon");if(gates.some(q=>q.dungeonType==="deep-v1")){deep++;assert.ok(gates.find(q=>q.dungeonType==="deep-v1").id.includes("deep-v1"))}if(gates.some(q=>q.dungeonType!=="deep-v1"))ordinary++}
 const rate=deep/eligible;assert.ok(rate>.025&&rate<.055,`deep entrance rate ${rate}`);assert.ok(ordinary>700);assert.equal(generateRegion("DEEP-FREQUENCY",0,0,1).objects.some(q=>q.dungeonType==="deep-v1"),false);for(const[rx,ry]of[[4,-2],[-5,3]])assert.equal(generateRegion("DEEP-FREQUENCY",rx,ry,1).objects.some(q=>q.dungeonType==="deep-v1"),false);
});

test("deep dungeon runtime opens seals, activates shortcuts, and records internal recovery anchors",()=>{
 const s=freshSave(),id=deepDungeonId(s.seed,s.worldGeneration,6,-4);s.session.activeDungeonId=id;s.session.dungeonReturn={rx:6,ry:-4,x:12,y:12};
 const g=new Game(s,0);g.loadArea("dungeon",false);assert.equal(mapWidth(g.map,g.area),64);assert.equal(mapHeight(g.map,g.area),64);assert.equal(g.map.recipe,"deep-v1");
 const bosses=g.enemies.filter(e=>e.dungeonRole==="wingMiniboss");assert.equal(bosses.length,3);assert.ok(bosses.every(e=>e.id.startsWith("deep-v1-miniboss-")));assert.equal(g.map.objects.find(o=>o.kind==="sealedGate").state,"sealed");
 for(let i=0;i<bosses.length;i++){bosses[i].dead=true;g.defeatEnemy(bosses[i]);const progress=deepDungeonProgress(s,id);assert.equal(progress.defeatedWingIds.length,i+1);assert.equal(progress.gateOpened,i===2);assert.equal(g.map.objects.find(o=>o.kind==="deepReturn"&&o.wingId===bosses[i].wingId).state,"active")}
 const progress=applyDeepDungeonProgress(s,id,g.map),last=progress.activeAnchor;assert.ok(last);assert.equal(g.map.objects.find(o=>o.kind==="sealedGate").state,"open");assert.ok(g.map.finalGateTiles.every(p=>!g.map.tiles[p.y*64+p.x].blocked));
 const shortcut=g.map.objects.find(o=>o.id===last.id);Object.assign(g.player,{x:shortcut.x,y:shortcut.y});assert.equal(g.interact("return",shortcut.id).ok,true);assert.deepEqual([g.player.x,g.player.y],[g.map.hub.x,g.map.hub.y]);
});

test("deep dungeon death preserves cleared wings and resumes at the latest internal anchor",()=>{
 const s=freshSave(),id=deepDungeonId(s.seed,2,-7,5);s.session.activeDungeonId=id;s.session.dungeonReturn={rx:-7,ry:5,x:10,y:10};const g=new Game(s,0);g.loadArea("dungeon",false);const boss=g.enemies.find(e=>e.dungeonRole==="wingMiniboss");
 boss.dead=true;g.defeatEnemy(boss);const anchor={...deepDungeonProgress(s,id).activeAnchor};g.snapshotArea();g.recoverFromDeath(500);assert.equal(g.area,"dungeon");assert.deepEqual([g.player.x,g.player.y],[anchor.x,anchor.y]);assert.ok(deepDungeonProgress(s,id).defeatedWingIds.includes(boss.wingId));assert.equal(g.enemies.some(e=>e.id===boss.id),false);assert.match(g.message,/Cleared wings, shortcuts/);
});

test("deep final guardian after all wings resolves the expedition and grants its one-time paired reward",()=>{
 const s=freshSave(),id=deepDungeonId(s.seed,1,9,9);s.session.activeDungeonId=id;s.session.dungeonReturn={rx:9,ry:9,x:8,y:8};const g=new Game(s,0);g.loadArea("dungeon",false);const progress=deepDungeonProgress(s,id);
 for(const boss of g.enemies.filter(e=>e.dungeonRole==="wingMiniboss")){boss.dead=true;g.defeatEnemy(boss)}applyDeepDungeonProgress(s,id,g.map);const final=g.enemies.find(e=>e.dungeonRole==="finalBoss"),weapon=s.materials.weaponSphere,armor=s.materials.armorSphere;final.dead=true;g.defeatEnemy(final);
 assert.equal(progress.completed,true);assert.equal(dungeonHistory(s,id).resolved,true);assert.equal(s.materials.weaponSphere,weapon+1);assert.equal(s.materials.armorSphere,armor+1);assert.equal(g.defeatNotice.title,"DEEP GUARDIAN FELLED");
 const copy={...final,id:"deep-v1-final-boss-return",rewarded:false};g.defeatEnemy(copy);assert.equal(s.materials.weaponSphere,weapon+1);assert.equal(s.materials.armorSphere,armor+1);
});

test("deep-v2 schema produces five deterministic mechanically distinct playable archetypes",()=>{
 const signatures=new Set();
 for(const archetype of DEEP_ARCHETYPE_IDS){const id=`dungeon:SCHEMA:g1:3:-4:deep-v2:${archetype}`,a=generateDeepV2Dungeon("SCHEMA",id),b=generateDeepV2Dungeon("SCHEMA",id);assert.deepEqual(a,b);assert.equal(a.schemaVersion,3);assert.equal(a.deepDungeon,true);assert.equal(a.archetype,archetype);assert.ok(a.zones.length>=3);assert.ok(a.objectives.length>=2);assert.ok(a.objects.some(o=>o.kind==="sealedGate"));assert.ok(a.enemySpawns.some(e=>e.dungeonRole==="finalBoss"));signatures.add(JSON.stringify([a.width,a.height,a.zones.map(z=>z.id),a.objectives.map(o=>o.type),a.tiles.filter(t=>t.kind==="dungeonWater").length,a.objects.some(o=>o.kind==="shelterMerchant")]))}
 assert.equal(signatures.size,5);
});

test("every deep-v2 class has its own material identity, card discovery, and deterministic optional terrain packages",()=>{
 const identities=new Set(),terrain=new Map(DEEP_ARCHETYPE_IDS.map(q=>[q,{hazard:false,bridge:false}]));
 for(const archetype of DEEP_ARCHETYPE_IDS)for(let i=0;i<40;i++){const seed=`MATERIAL-${i}`,map=generateDeepV2Dungeon(seed,deepV2Id(seed,1,i,-i,archetype));identities.add(`${map.floorKind}/${map.wallKind}`);assert.equal(map.dungeonContract.discoveryEnabled,true);assert.ok(map.tiles.some(t=>t.kind===map.floorKind));assert.ok(map.tiles.some(t=>t.kind===map.wallKind));const state=terrain.get(archetype);state.hazard||=map.tiles.some(t=>["canyon","dungeonWater"].includes(t.kind));state.bridge||=map.tiles.some(t=>t.kind==="bridge")}
 assert.equal(identities.size,DEEP_ARCHETYPE_IDS.length);for(const [archetype,state] of terrain){assert.equal(state.hazard,true,`${archetype} hazard package`);assert.equal(state.bridge,true,`${archetype} bridge package`)}
});

test("dungeon relic brokers are optional, deterministic, and sell elevated equipment instead of routine supplies",()=>{
 let found=null,absent=false;for(let i=0;i<200&&(!found||!absent);i++){const seed=`BROKER-${i}`,map=generateDeepV2Dungeon(seed,deepV2Id(seed,1,i,i,"loop")),merchant=map.objects.find(o=>o.kind==="shelterMerchant");if(merchant)found={seed,map,merchant};else absent=true}assert.ok(found);assert.equal(absent,true);const repeat=generateDeepV2Dungeon(found.seed,found.map.id).objects.find(o=>o.kind==="shelterMerchant");assert.deepEqual(repeat,found.merchant);const save=freshSave();save.seed=found.seed;const shop=vendorShop(save,found.merchant.id);assert.equal(shop.profile,"dungeon-relics");assert.deepEqual(shop.limited,{});assert.equal(shop.equipment.length,4);assert.ok(shop.equipment.every(q=>q.power>=8));assert.ok(shop.equipment.every(q=>["rare","epic","relic"].includes(q.tier)));
});

test("every deep-v2 mandatory objective is reachable while each final arena begins sealed",()=>{
 for(const archetype of DEEP_ARCHETYPE_IDS){const map=generateDeepV2Dungeon("ROUTES",`dungeon:ROUTES:g1:8:8:deep-v2:${archetype}`),closed=reachableDungeonCells(map,map.entry),key=q=>`${q.x},${q.y}`;for(const objective of map.objectives){const target=objective.type==="guardian"?map.enemySpawns.find(e=>e.objectiveId===objective.id):map.objects.find(o=>o.objectiveId===objective.id);assert.ok(closed.has(key(target)),`${archetype}:${objective.id}`)}const final=map.enemySpawns.find(e=>e.dungeonRole==="finalBoss");assert.equal(closed.has(key(final)),false,`${archetype} final arena must be sealed`);for(const p of map.finalGateTiles)map.tiles[p.y*map.width+p.x]={...map.tiles[p.y*map.width+p.x],blocked:false,kind:map.floorKind};assert.equal(reachableDungeonCells(map,map.entry).has(key(final)),true,`${archetype} final arena must open`) }
});

test("deep-v2 story assignment is deterministic and includes storyless and all three playable packages",()=>{
 const found=new Set(),archetypes=["threefold","flooded","fortress"];for(let i=0;i<300&&found.size<4;i++){const seed=`STORY-${i}`,id=deepV2Id(seed,1,i,-i,archetypes[i%archetypes.length]),a=generateDeepV2Dungeon(seed,id),b=generateDeepV2Dungeon(seed,id);assert.deepEqual(a.storyPackage,b.storyPackage);found.add(a.storyPackage?.id||"none")}
 assert.deepEqual(found,new Set(["none",DEEP_STORY_PACKAGES.boundSpirit.id,DEEP_STORY_PACKAGES.resonantDead.id,DEEP_STORY_PACKAGES.lostBearer.id]));
});

function gameForStory(storyId){const archetypes=storyId==="resonant-dead-v1"?["flooded","threefold"]:["fortress","threefold","flooded"];for(let i=0;i<500;i++){const seed=`QUEST-${i}`,archetype=archetypes[i%archetypes.length],id=deepV2Id(seed,1,5,-6,archetype),map=generateDeepV2Dungeon(seed,id);if(map.storyPackage?.id===storyId){const s=freshSave();s.seed=seed;s.session.activeDungeonId=id;s.session.dungeonReturn={rx:5,ry:-6,x:12,y:12};const g=new Game(s,0);g.loadArea("dungeon",false);return{s,g,id}}}assert.fail(`story package ${storyId} not found`) }

test("bound-spirit quest starts from a ghost and rewards Aperture only after an objective guardian",()=>{
 const{s,g,id}=gameForStory("bound-spirit-v1"),ghost=g.map.objects.find(o=>o.kind==="storyGhost");Object.assign(g.player,{x:ghost.x,y:ghost.y});assert.equal(g.interact("listen",ghost.id).ok,true);assert.equal(deepDungeonProgress(s,id).story.completed,false);const guardian=g.enemies.find(e=>e.dungeonRole==="objectiveGuardian");guardian.dead=true;g.defeatEnemy(guardian);const beforeReward=s.perception.aperture;Object.assign(g.player,{x:ghost.x,y:ghost.y});g.interact("listen",ghost.id);assert.equal(deepDungeonProgress(s,id).story.completed,true);assert.equal(s.perception.aperture,beforeReward+3);g.interact("listen",ghost.id);assert.equal(s.perception.aperture,beforeReward+3);
});

test("resonant and lost-bearer stories resolve through mechanisms and reunion with one-time rewards",()=>{
 {const{s,g,id}=gameForStory("resonant-dead-v1"),before=s.materials.armorSphere;for(const tone of g.map.objects.filter(o=>o.kind==="storyTone")){Object.assign(g.player,{x:tone.x,y:tone.y});g.interact("sound",tone.id)}const p=deepDungeonProgress(s,id);assert.equal(p.story.completed,true);assert.equal(p.story.scenesWitnessed.includes("resolution"),true);assert.equal(s.materials.armorSphere,before+1);const restored=deserializeSave(serializeSave(s)),map=generateDeepV2Dungeon(restored.seed,id);applyDeepDungeonProgress(restored,id,map);assert.ok(map.objects.filter(o=>o.kind==="storyTone").every(o=>o.state==="sounded"));assert.equal(completeDeepStory(restored,id,map),false);assert.equal(restored.materials.armorSphere,before+1)}
 {const{s,g,id}=gameForStory("lost-bearer-v1"),before=s.materials.weaponSphere,relic=g.map.objects.find(o=>o.kind==="storyRelic"),ghost=g.map.objects.find(o=>o.kind==="storyGhost");Object.assign(g.player,{x:relic.x,y:relic.y});g.interact("collect",relic.id);Object.assign(g.player,{x:ghost.x,y:ghost.y});g.interact("listen",ghost.id);assert.equal(deepDungeonProgress(s,id).story.completed,true);assert.equal(s.materials.weaponSphere,before+1);assert.match(g.message,/reunite/)}
});

test("deep expedition journal and build expose schema records without revealing undiscovered stories",()=>{const main=readFileSync(new URL("../src/main.ts",import.meta.url),"utf8"),build=readFileSync(new URL("../scripts/build.mjs",import.meta.url),"utf8"),sw=readFileSync(new URL("../sw.js",import.meta.url),"utf8");assert.match(main,/Deep expeditions/);assert.match(main,/No formal story has been discovered here/);assert.match(main,/completedObjectiveIds/);assert.match(build,/deep-dungeons/);assert.match(sw,/deep-dungeons\.js/) });

test("descent and fortress expose deterministic stable playable level maps",()=>{
 for(const archetype of ["descent","fortress"]){const id=deepV2Id("LEVELS",1,7,-9,archetype),levels=deepV2Levels(id);assert.ok(levels.length>=2);assert.equal(new Set(levels.map(q=>q.stableId)).size,levels.length);for(const level of levels){const a=generateDeepV2Dungeon("LEVELS",id,{levelId:level.id}),b=generateDeepV2Dungeon("LEVELS",id,{levelId:level.id});assert.deepEqual(a,b);assert.equal(a.levelId,level.id);assert.equal(a.levelStableId,level.stableId);assert.equal(a.multiLevel,true);assert.ok(reachableDungeonCells(a,a.entry).size>100)}}
});

test("multi-level transitions preserve exact destinations and separate level snapshots",()=>{
 const s=freshSave(),id=deepV2Id(s.seed,1,4,-8,"descent");s.session.activeDungeonId=id;s.session.activeDungeonLevelId="mouth";s.session.dungeonReturn={rx:4,ry:-8,x:8,y:8};const g=new Game(s,0);g.loadArea("dungeon",false);const down=g.map.objects.find(o=>o.kind==="deepTransition"&&o.toLevelId==="pressure");Object.assign(g.player,{x:down.x,y:down.y});assert.equal(g.interact("travel",down.id).ok,true);assert.equal(s.session.activeDungeonLevelId,"pressure");assert.deepEqual([g.player.x,g.player.y],[down.toX,down.toY]);assert.ok(s.session.areas[`${id}:level:mouth`]);assert.ok(deepDungeonProgress(s,id).discoveredLevelIds.includes("pressure"));
});

test("multi-level objectives open only the final floor gate and death returns to its level anchor",()=>{
 const s=freshSave(),id=deepV2Id(s.seed,1,2,-5,"descent");s.session.activeDungeonId=id;s.session.activeDungeonLevelId="mouth";s.session.dungeonReturn={rx:2,ry:-5,x:8,y:8};const g=new Game(s,0);g.loadArea("dungeon",false);const guardian=g.enemies.find(e=>e.objectiveId==="survey-warden");guardian.dead=true;g.defeatEnemy(guardian);let down=g.map.objects.find(o=>o.toLevelId==="pressure");Object.assign(g.player,{x:down.x,y:down.y});g.interact("travel",down.id);const engine=g.map.objects.find(o=>o.objectiveId==="depth-engine");Object.assign(g.player,{x:engine.x,y:engine.y});g.interact("activate",engine.id);const anchor=g.map.objects.find(o=>o.kind==="deepAnchor"&&o.unlockObjectiveId==="depth-engine");Object.assign(g.player,{x:anchor.x,y:anchor.y});g.interact("recover",anchor.id);down=g.map.objects.find(o=>o.toLevelId==="lowest");Object.assign(g.player,{x:down.x,y:down.y});g.interact("travel",down.id);assert.equal(g.map.objects.find(o=>o.kind==="sealedGate").state,"open");g.recoverFromDeath(900);assert.equal(s.session.activeDungeonLevelId,"pressure");assert.deepEqual([g.player.x,g.player.y],[anchor.x,anchor.y]);
});

test("physical shortcuts reveal open collision and persist without exposing mandatory finales",()=>{
 const s=freshSave(),id=deepV2Id(s.seed,1,3,-3,"threefold");s.session.activeDungeonId=id;s.session.dungeonReturn={rx:3,ry:-3,x:8,y:8};const g=new Game(s,0);g.loadArea("dungeon",false);const door=g.map.objects.find(o=>o.kind==="deepShortcut"),guardian=g.enemies.find(e=>e.objectiveId===door.unlockObjectiveId);assert.equal(door.state,"hidden");guardian.dead=true;g.defeatEnemy(guardian);assert.equal(door.state,"revealed");Object.assign(g.player,{x:door.x,y:door.y});assert.equal(g.interact("open",door.id).ok,true);assert.equal(g.map.tiles[door.cells[0].y*g.map.width+door.cells[0].x].blocked,false);g.snapshotArea();g.loadArea("dungeon",false);assert.equal(g.map.objects.find(o=>o.id===door.id).state,"open");assert.equal(g.map.objects.find(o=>o.kind==="sealedGate").state,"sealed");
});

test("all deep-v2 archetypes provide a dormant post-boss return that activates after completion",()=>{
 for(const archetype of DEEP_ARCHETYPE_IDS){const id=deepV2Id("RETURN",1,5,5,archetype),map=generateDeepV2Dungeon("RETURN",id),s=freshSave(),portal=map.objects.find(o=>o.kind==="deepPortal"&&o.unlockOnCompletion);assert.ok(portal,archetype);assert.equal(portal.state,"dormant");deepDungeonProgress(s,id).completed=true;applyDeepDungeonProgress(s,id,map);assert.equal(portal.state,"active",archetype)}
});

test("story selection preserves storyless runs and includes five playable packages with scene metadata",()=>{
 const found=new Set();for(let i=0;i<1200&&found.size<6;i++){const archetype=DEEP_ARCHETYPE_IDS[i%DEEP_ARCHETYPE_IDS.length],seed=`SCENES-${i}`,id=deepV2Id(seed,1,i,-i,archetype),map=generateDeepV2Dungeon(seed,id);found.add(map.storyPackage?.id||"none")}assert.deepEqual(found,new Set(["none",...Object.values(DEEP_STORY_PACKAGES).filter(Boolean).map(q=>q.id)]));assert.equal(DEEP_STORY_PACKAGES.lastPatrol.scenes.length,3);assert.equal(DEEP_STORY_PACKAGES.emberWitness.scenes.length,3);
});

function gameForNewScene(storyId,archetype){for(let i=0;i<600;i++){const seed=`NEW-SCENE-${i}`,id=deepV2Id(seed,1,6,-7,archetype),map=generateDeepV2Dungeon(seed,id);if(map.storyPackage?.id===storyId){const s=freshSave();s.seed=seed;s.session.activeDungeonId=id;s.session.dungeonReturn={rx:6,ry:-7,x:8,y:8};const g=new Game(s,0);g.loadArea("dungeon",false);return{s,g,id}}}assert.fail(`new scene ${storyId} not found`)}

test("new actor and environmental scene packages stage persist and reward exactly once",()=>{
 {const{s,g,id}=gameForNewScene("last-patrol-v1","threefold"),actor=g.map.objects.find(o=>o.kind==="storyActor"),before=s.perception.aperture;Object.assign(g.player,{x:actor.x,y:actor.y});g.interact("witness",actor.id);assert.equal(actor.state,"manifest");const guardian=g.enemies.find(e=>e.dungeonRole==="objectiveGuardian");guardian.dead=true;g.defeatEnemy(guardian);g.interact("witness",actor.id);assert.equal(deepDungeonProgress(s,id).story.completed,true);assert.equal(s.perception.aperture,before+3);assert.equal(actor.state,"departed");assert.equal(completeDeepStory(s,id,g.map),false)}
 {const{s,g,id}=gameForNewScene("ember-witness-v1","flooded"),before=s.materials.armorSphere,echoes=g.map.objects.filter(o=>o.kind==="storyScene");assert.equal(echoes.length,2);for(const echo of echoes){Object.assign(g.player,{x:echo.x,y:echo.y});g.interact("witness",echo.id)}const story=deepDungeonProgress(s,id).story;assert.equal(story.completed,true);assert.equal(story.scenesWitnessed.length,3);assert.equal(s.materials.armorSphere,before+1);assert.ok(echoes.every(o=>o.state==="witnessed"));assert.equal(completeDeepStory(s,id,g.map),false)}
});

test("Cartographer's Echo accepts independent lead orders and rewards exactly once",()=>{
 for(const order of [["signal","hunt"],["hunt","displacement"],["displacement","signal"]]){
  const s=freshSave();assert.equal(s.story.schema,CORRIDOR_STORY_SCHEMA);
  for(const lead of order)assert.equal(recordRevelationLead(s,lead,lead+"-context"),true);
  const arc=s.story.arcs.cartographersEcho;assert.equal(arc.status,"site-revealed");assert.ok(arc.site);
  assert.equal(storySiteFor(s,arc.site.rx,arc.site.ry).kind,"storyEcho");
  const before=s.materials.weaponSphere,first=completeRevelationArc(s),second=completeRevelationArc(s);
  assert.equal(first.ok,true);assert.equal(second.ok,true);assert.equal(s.materials.weaponSphere,before+1);
  assert.equal(s.inventory.filter(q=>q.id==="echo-compass").length,1);
 }
});

test("Cartographer's Echo produces a delayed consequence after further exploration",()=>{
 const s=freshSave();recordRevelationLead(s,"signal");recordRevelationLead(s,"hunt");completeRevelationArc(s);
 for(let i=1;i<=4;i++){s.explored[`${i},0`]=true;recordSectionVisit(s,i,0,{objects:[]});}
 assert.equal(s.story.arcs.cartographersEcho.delayed,true);
 assert.equal(s.story.tendencies.visibility,1);
 assert.ok(s.narrative.journal.some(q=>q.recordId==="cartographers-echo:delayed"));
});

test("Creature Foundry output is stable validated rare and role-diverse",()=>{
 const seen=new Set(),ids=new Set();let admitted=0,total=0;
 for(let x=-80;x<=80;x++)for(let y=-80;y<=80;y++){if(Math.abs(x)+Math.abs(y)<5)continue;total++;const a=foundryEncounter("FOUNDRY-AUDIT",x,y,1),b=foundryEncounter("FOUNDRY-AUDIT",x,y,1);assert.deepEqual(a,b);if(!a)continue;admitted++;assert.equal(a.schema,CREATURE_FOUNDRY_SCHEMA);assert.equal(validateFoundryCandidate(a).ok,true);assert.equal(ids.has(a.foundryId),false);ids.add(a.foundryId);seen.add(a.foundryRole)}
 assert.ok(admitted/total>.004&&admitted/total<.014,`rate ${admitted}/${total}`);
 assert.deepEqual(seen,new Set(["passive","hostile","boss"]));
 const candidate=foundryCandidate("FOUNDRY-AUDIT",9,-11,1);assert.deepEqual(candidate,foundryCandidate("FOUNDRY-AUDIT",9,-11,1));
});

test("Viewport contracts are deterministic bounded and preserve hunt decisions",()=>{
 const a=freshSave(),b=freshSave();assert.deepEqual(ensureViewportState(a),ensureViewportState(b));const v=ensureViewportState(a);assert.equal(v.schema,VIEWPORT_SCHEMA);assert.equal(Object.keys(v.contracts).length,5);a.manualWaypoint={kind:'section',area:'overworld',rx:2,ry:3,label:'My marker'};const marker=structuredClone(a.manualWaypoint);
 const accepted=acceptViewportHunt(a,'viewport-foundry-trial');assert.equal(accepted.ok,true);assert.equal(a.viewport.activeHuntId,'viewport-foundry-trial');assert.deepEqual(a.manualWaypoint,marker);const before=a.currency;assert.equal(completeViewportHunt(a,'viewport-foundry-trial'),true);assert.deepEqual(a.manualWaypoint,marker);assert.ok(a.currency>before);assert.equal(completeViewportHunt(a,'viewport-foundry-trial'),false);assert.equal(foundryTrialDecision(a,'viewport-foundry-trial','rare'),true);assert.equal(a.worldFlags['foundry-rare:viewport-foundry-trial'],true);
});

test("active frontier hunt creates a bounded lazy Sentinel domain at one loaded section",()=>{
 const s=freshSave();acceptViewportHunt(s,'viewport-frontier-manufactory');const q=s.viewport.contracts['viewport-frontier-manufactory'],g=new Game(s,0);g.rx=q.target.rx;g.ry=q.target.ry;g.loadArea('overworld',false);assert.equal(g.map.domain?.family,'sentinel');assert.equal(g.map.domain?.role,'approach');assert.ok(g.enemies.filter(e=>e.domainReinforcement&&!e.dead).length<=5);assert.equal(Object.keys(s.session.areas).filter(id=>id.startsWith('overworld:')).length,0);
});

test("domain topology is deterministic connected and distinct for Sentinel and Rootbound",()=>{
 const s=freshSave(),v=ensureViewportState(s),a=v.contracts['viewport-frontier-manufactory'],b=v.contracts['viewport-frontier-rootbound'],sa=domainTopology(s.seed,a.domain,a.target),sb=domainTopology(s.seed,b.domain,b.target);assert.deepEqual(sa,domainTopology(s.seed,a.domain,a.target));assert.equal(sa.schema,DOMAIN_SCHEMA);assert.notEqual(sa.id,sb.id);assert.deepEqual(sa.sections.map(q=>q.role),['approach','assembly','proving','recovery','command']);assert.deepEqual(sb.sections.map(q=>q.role),['verge','thicket','heartways','recovery','rootheart']);for(const topology of[sa,sb])for(let i=1;i<topology.sections.length;i++)assert.ok(topology.sections.slice(0,i).some(q=>Math.abs(q.rx-topology.sections[i].rx)+Math.abs(q.ry-topology.sections[i].ry)===1));
});

test("Sentinel and Rootbound domain plans remain bounded and expose real boss sections",()=>{
 for(const id of['viewport-frontier-manufactory','viewport-frontier-rootbound']){const s=freshSave();acceptViewportHunt(s,id);const q=s.viewport.contracts[id],top=domainTopology(s.seed,q.domain,q.target),boss=top.sections.at(-1),plan=domainEncounterPlan(s,boss.rx,boss.ry);assert.ok(plan.spawns.length<=5);assert.ok(plan.spawns.some(e=>e.domainBoss&&e.viewportHuntId===id));assert.equal(plan.topology.family,id.includes('rootbound')?'rootbound':'sentinel');}
});

test("domain victory transforms persistent state and higher Aperture changes mechanics",()=>{
 const s=migrateSave(freshSave());acceptViewportHunt(s,'viewport-frontier-rootbound');const q=s.viewport.contracts['viewport-frontier-rootbound'],top=domainTopology(s.seed,q.domain,q.target),boss=top.sections.at(-1),first=domainEncounterPlan(s,boss.rx,boss.ry).spawns.find(e=>e.domainBoss);assert.equal(completeDomainBoss(s,first).kind,'first');completeViewportHunt(s,q.id);const state=Object.values(s.viewport.domains)[0];assert.equal(state.transformed,true);s.perception.aperture=top.manifestationAperture;const rematch=domainEncounterPlan(s,boss.rx,boss.ry);assert.equal(rematch.manifestation,1);const enemy=rematch.spawns.find(e=>e.domainManifestation);assert.ok(enemy.rootGroundAttack);assert.deepEqual(manifestationMechanics('rootbound',1).attack,'groundRoots');const before=s.materials.weaponSphere;assert.equal(completeDomainBoss(s,enemy).kind,'manifestation');assert.equal(s.materials.weaponSphere,before+1);assert.equal(completeDomainBoss(s,enemy),null);
});

test("hunt instance enter abandon resume complete and cleanup lifecycle is idempotent",()=>{
 const s=freshSave();acceptViewportHunt(s,'viewport-foundry-trial');const i=ensureHuntInstance(s,'viewport-foundry-trial');assert.equal(i.schema,HUNT_INSTANCE_SCHEMA);assert.equal(beginHuntInstance(s,'viewport-foundry-trial',{rx:2,ry:3,x:4,y:5}).id,i.id);s.session.areas[i.id]={enemies:[]};assert.equal(abandonHuntInstance(s,i.id),true);assert.equal(i.abandoned,1);assert.ok(beginHuntInstance(s,'viewport-foundry-trial',{rx:2,ry:3,x:4,y:5}));assert.equal(completeHuntInstance(s,i.id),true);assert.equal(completeHuntInstance(s,i.id),false);cleanupHuntInstance(s,i.id);assert.equal(s.session.areas[i.id],undefined);assert.equal(i.scar,true);
});

test("People and Places records are discovered-only bounded and survive migration",()=>{
 const s=freshSave();assert.deepEqual(s.codex.peoplePlaces,{});for(let n=0;n<10;n++)recordPeoplePlace(s,'domain:test',{type:'domain',name:'Test Domain',facts:['fact '+n],crossRefs:['hunt '+n]});assert.equal(s.codex.peoplePlaces['domain:test'].facts.length,6);assert.equal(s.codex.peoplePlaces['domain:test'].crossRefs.length,6);const migrated=migrateSave(JSON.parse(JSON.stringify(s)));assert.equal(migrated.codex.peoplePlaces['domain:test'].name,'Test Domain');assert.equal(migrated.viewport.schema,VIEWPORT_SCHEMA);
});

test("playable runtime completes both domains an instance and a higher manifestation",()=>{
 for(const id of['viewport-frontier-manufactory','viewport-frontier-rootbound']){
  const s=migrateSave(freshSave());acceptViewportHunt(s,id);const q=s.viewport.contracts[id],top=domainTopology(s.seed,q.domain,q.target),arena=top.sections.at(-1),g=new Game(s,0);g.rx=arena.rx;g.ry=arena.ry;g.loadArea('overworld',false);const boss=g.enemies.find(e=>e.domainBoss&&!e.domainManifestation);assert.ok(boss);boss.dead=true;g.defeatEnemy(boss);assert.equal(q.status,'completed');assert.equal(Object.values(s.viewport.domains)[0].transformed,true);if(id.includes('rootbound')){s.perception.aperture=top.manifestationAperture;g.loadArea('overworld',false);const higher=g.enemies.find(e=>e.domainManifestation===1);assert.ok(higher);assert.equal(higher.domainMechanics.attack,'groundRoots');higher.dead=true;g.defeatEnemy(higher);assert.equal(Object.values(s.viewport.domains)[0].manifestations[1].defeated,true)}
 }
 const s=migrateSave(freshSave());acceptViewportHunt(s,'viewport-foundry-trial');const q=s.viewport.contracts['viewport-foundry-trial'],g=new Game(s,0);g.rx=q.target.rx;g.ry=q.target.ry;g.loadArea('overworld',false);const gate=g.map.objects.find(o=>o.kind==='huntInstance');assert.ok(gate);g.player.x=gate.x;g.player.y=gate.y;assert.equal(g.interact(null,gate.id).ok,true);assert.equal(g.area,'dungeon');const boss=g.enemies.find(e=>e.huntInstanceId);assert.ok(boss);boss.dead=true;g.defeatEnemy(boss);const instance=Object.values(s.viewport.instances)[0];assert.equal(instance.completed,true);g.leaveDungeon();assert.equal(g.area,'overworld');assert.equal(Object.keys(s.session.areas).some(key=>key.startsWith(instance.id)),false);assert.ok(g.map.objects.some(o=>o.kind==='huntScar'));const reloaded=migrateSave(JSON.parse(JSON.stringify(s)));assert.equal(reloaded.viewport.instances[instance.id].scar,true);assert.ok(Object.keys(reloaded.codex.peoplePlaces).length>=0);
});

test("steward telemetry stays bounded and reports recommendations without mutating play",()=>{
 const s=freshSave();for(let i=0;i<50;i++){s.explored[`${i},0`]=true;recordSectionVisit(s,i,0,{objects:[{kind:i%5?"shrine":"checkpoint"}],environment:i%2?{kind:"river"}:{kind:"canyon"}})}
 const report=worldStewardReport(s);assert.equal(report.schema,STEWARD_SCHEMA);assert.ok(report.recommendations.length<=4);assert.ok(Object.keys(s.worldSteward.creatureKinds).length<=32);assert.ok(Object.keys(s.worldSteward.foundryCandidates).length<=32);
});

test("version 11 migration initializes additive story foundry steward and Viewport state without reset",()=>{
 const raw=freshSave();raw.level=17;raw.currency=499;raw.story=undefined;raw.worldSteward=undefined;raw.codex.foundry={"retained-test":{name:"Retained Witness"}};
 const s=migrateSave(raw);assert.equal(s.version,SAVE_VERSION);assert.equal(s.level,17);assert.equal(s.currency,499);assert.equal(s.story.schema,CORRIDOR_STORY_SCHEMA);assert.equal(s.worldSteward.schema,STEWARD_SCHEMA);assert.equal(s.viewport.schema,VIEWPORT_SCHEMA);assert.equal(s.codex.foundry["retained-test"].name,"Retained Witness");
});

test("foundry runtime integration observes by proximity preserves saved candidates and ships offline modules",()=>{
 const game=readFileSync(new URL("../src/game.ts",import.meta.url),"utf8"),build=readFileSync(new URL("../scripts/build.mjs",import.meta.url),"utf8"),sw=readFileSync(new URL("../sw.js",import.meta.url),"utf8");
 assert.match(game,/foundry-observed:/);assert.match(game,/if\s*\(e\.foundryValidated\) continue/);assert.match(game,/saved\.foundryId/);assert.match(build,/'story','foundry'/);assert.match(sw,/src\/story\.js/);assert.match(sw,/src\/foundry\.js/);
});

test("foundry attack modules map to bounded distinct projectile mechanics",()=>{
 const base={id:"foundry-test",x:2,y:2,damage:12,shotSequence:0},aim={x:1,y:0};
 assert.equal(enemyProjectilePattern({...base,foundryAttack:"threeShotCone"},aim,1).length,3);
 const arcs=enemyProjectilePattern({...base,foundryAttack:"arcBurst"},aim,1);assert.equal(arcs.length,2);assert.ok(arcs.every(q=>q.path==="arc"&&q.jumpable));
 const sweep=enemyProjectilePattern({...base,foundryAttack:"sweepingBeam"},aim,1);assert.equal(sweep.length,5);assert.ok(sweep.every(q=>q.damage<=5));
});

test("mobile render scaling bounds high-DPI canvas cost without changing layout",()=>{
  assert.equal(renderScaleForViewport(390,844,3),2);
  assert.equal(renderScaleForViewport(844,390,2.75),2);
  assert.equal(renderScaleForViewport(1280,800,3),2);
  assert.equal(renderScaleForViewport(390,844,1),1);
  assert.equal(renderScaleForViewport(390,844,3,"low"),1);
});

test("journey slots validate metadata and remain independently keyed",()=>{
  const first=freshSave(),second=freshSave();second.name="Second Path";second.level=9;
  assert.equal(slotKey(1),"journey:1");assert.equal(slotKey(3),"journey:3");
  assert.equal(journeyMetadata(first,1).health,"healthy");assert.equal(journeyMetadata(second,2).level,9);
  assert.equal(journeyMetadata(null,3).health,"empty");assert.equal(journeyMetadata("damaged",2).health,"damaged");
});

test("slot write coordinator never crosses snapshots between slots",async()=>{
  const writes=[],coordinator=createSlotWriteCoordinator(async(slot,snapshot)=>writes.push([slot,snapshot.name]));
  coordinator.enqueue(1,{name:"one"});coordinator.enqueue(2,{name:"two"});await coordinator.flush();
  assert.deepEqual(writes.sort((a,b)=>a[0]-b[0]),[[1,"one"],[2,"two"]]);
});
test("new journey transition saves only the prior occupied journey and activates after durable creation",async()=>{const calls=[],activate=[],create=async(slot,options)=>{calls.push(["create",slot,options.name]);return{slot}},saveCurrent=async()=>calls.push(["save-current"]),flush=async()=>calls.push(["flush"]);await commitNewJourneyTransition({activeSlot:1,targetSlot:2,targetEmpty:true,options:{name:"Second"},saveCurrent,flush,create,activate:slot=>activate.push(slot)});assert.deepEqual(calls,[["save-current"],["flush"],["create",2,"Second"]]);assert.deepEqual(activate,[2]);calls.length=0;activate.length=0;await commitNewJourneyTransition({activeSlot:2,targetSlot:2,targetEmpty:true,options:{name:"Fresh"},saveCurrent,flush,create,activate:slot=>activate.push(slot)});assert.deepEqual(calls,[["flush"],["create",2,"Fresh"]]);assert.deepEqual(activate,[2])});
test("failed journey persistence never changes the active slot",async()=>{let active=1;await assert.rejects(()=>commitNewJourneyTransition({activeSlot:1,targetSlot:2,targetEmpty:true,options:{},saveCurrent:async()=>{},flush:async()=>{},create:async()=>{throw new Error("storage denied")},activate:slot=>{active=slot}}),/storage denied/);assert.equal(active,1)});
test("rapid journey creation is single-flight and releases after completion",async()=>{const gate=createExclusiveOperation();let release;const held=new Promise(resolve=>{release=resolve}),first=gate.run(async()=>{await held;return"created"}),second=await gate.run(async()=>"duplicate");assert.equal(second.busy,true);release();assert.deepEqual(await first,{ok:true,value:"created"});assert.equal(gate.busy,false)});
test("journey creation and rename use in-panel forms without native prompt or stale-slot overwrite",()=>{const main=readFileSync(new URL("../src/main.ts",import.meta.url),"utf8");assert.match(main,/function renderJourneyCreator/);assert.match(main,/function renderJourneyRename/);assert.match(main,/commitNewJourneyTransition/);assert.match(main,/targetEmpty:meta\.empty/);assert.doesNotMatch(main,/prompt\(/);assert.match(main,/confirmInput\.onchange/);assert.match(main,/New journey was not created/);assert.match(main,/Journey switch failed/)});

test("global settings normalize safe mobile quality without touching saves",()=>{
  const settings=normalizeSettings({quality:"nonsense",controlSensitivity:99,safeMode:true});
  assert.equal(settings.quality,"auto");assert.equal(settings.controlSensitivity,1.8);
  assert.equal(effectiveQuality(settings,{width:1400,height:900,deviceMemory:8,hardwareConcurrency:8}),"low");
  assert.equal(effectiveQuality(normalizeSettings({quality:"auto"}),{width:390,height:844,deviceMemory:4,hardwareConcurrency:4}),"low");
});

test("overworld compass reuses active-section waymarks instead of regenerating neighboring regions per frame",()=>{
  const main=readFileSync(new URL("../src/main.ts",import.meta.url),"utf8"),body=main.slice(main.indexOf("function navigationTargets()"),main.indexOf("function updateNavigationArrow("));
  assert.doesNotMatch(body,/wayfindingCues\(|generateRegion\(|drawMap\(|persist\(/);assert.match(body,/navigationCache\.map===game\.map&&navigationCache\.key===key/);assert.match(body,/game\.map\.objects\.filter\(q=>q\.kind==="wayfindingCue"\)/);assert.match(main,/source: "cached-dual-targets"/);
});

test("adjacent wayfinding scans reuse a bounded immutable signal cache without changing cues",()=>{
  const save=freshSave();clearWayfindingCache();const first=wayfindingCues(save.seed,3,-2,save.worldGeneration,save),cold=wayfindingCacheStats();
  const exact=wayfindingCues(save.seed,3,-2,save.worldGeneration,save),warm=wayfindingCacheStats();assert.deepEqual(exact,first);assert.ok(warm.hits>cold.hits);
  for(let x=-8;x<=8;x++)wayfindingCues(save.seed,x,4,save.worldGeneration,save);
  const bounded=wayfindingCacheStats();assert.ok(bounded.size<=bounded.limit);assert.equal(bounded.limit,96);
  clearWayfindingCache();assert.deepEqual(wayfindingCues(save.seed,3,-2,save.worldGeneration,save),first);
});

test("presentation tiers reduce actual overworld weather and ambient work",()=>{
  assert.deepEqual(presentationBudget({effectiveQuality:"low",weather:true},"overworld"),{quality:"low",weather:false,ambientMotes:0});
  assert.deepEqual(presentationBudget({effectiveQuality:"balanced",weather:true},"overworld"),{quality:"balanced",weather:true,ambientMotes:6});
  assert.deepEqual(presentationBudget({effectiveQuality:"full",weather:true},"overworld"),{quality:"full",weather:true,ambientMotes:16});
  assert.equal(presentationBudget({effectiveQuality:"full",weather:true},"dungeon").weather,false);
});

test("deleting the active journey switches slots and reloads before another autosave",()=>{
  const main=readFileSync(new URL("../src/main.ts",import.meta.url),"utf8");
  assert.match(main,/await flushSaves\(\);await deleteJourney\(meta\.slot\)/);
  assert.match(main,/if\(meta\.slot===active\)\{setActiveSlot\([\s\S]+?location\.reload\(\);return\}/);
});

test("camera culling includes visible actors and intersecting structures only",()=>{
  assert.equal(visibleInCamera({x:10,y:10},5,5,15,15),true);
  assert.equal(visibleInCamera({x:30,y:30},5,5,15,15),false);
  assert.equal(visibleInCamera({x:30,y:30,bounds:{x:14,y:9,w:8,h:5}},5,5,15,15),true);
  assert.equal(visibleInCamera({x:30,y:30,bounds:{x:22,y:22,w:4,h:4}},5,5,15,15),false);
});

test("mobile frame work uses one loop while smooth HUD values remain full-rate",()=>{
  const main=readFileSync(new URL("../src/main.ts",import.meta.url),"utf8");
  assert.equal((main.match(/requestAnimationFrame\(frame\)/g)||[]).length,2);
  assert.doesNotMatch(main,/requestAnimationFrame\(loop\)/);
  assert.match(main,/nextSlowUiRefresh = now \+ 100/);
  assert.match(main,/if \(game\.paused\) return/);
  assert.match(main,/renderScaleForViewport\(w, h, devicePixelRatio \|\| 1, currentQuality\(\)\)/);
  assert.match(main,/measured\("hud", \(\) => \{\s*updateHud\(now\);\s*updateNavigationCompass\(\);\s*\}\);\s*if \(now >= nextSlowUiRefresh\)/);
  assert.match(main,/if \(now >= nextSlowUiRefresh\)[\s\S]+?measured\(\"notices\",updateWorldNotices\)/);
  assert.match(main,/render\(ctx, game, innerWidth, innerHeight, now\);\s*drawDungeonSystems\(\);\s*drawRangedEffects\(\)/);
});

test("district generation never leaves tiles owned by a removed shelter",()=>{
  for(const [seed,rx,ry] of [["AUDIT",-15,-3],["CINDER-VERGE-47",-15,-3],["DISTRICT-INTEGRITY",8,-11]]){
    const region=generateRegion(seed,rx,ry,1),ids=new Set(region.objects.filter(o=>o.kind==="shack"||o.kind==="architecturalBuilding").map(o=>o.id));
    for(const tile of region.tiles)if(tile.buildingId)assert.ok(ids.has(tile.buildingId),`${seed} ${rx},${ry} orphaned ${tile.buildingId}`);
  }
});

test("district roof ownership uses the grounded player body center and hides undiscovered shortcuts",()=>{
  const renderer=readFileSync(new URL("../src/renderer.ts",import.meta.url),"utf8");
  assert.match(renderer,/activeBuildingId=structureOccupancy\(g\.map\.tiles,mw,p\.x,p\.y\)/);
  assert.match(renderer,/o\.kind==="deepShortcut"&&o\.state==="hidden"/);
});

test("walking into water, deep ocean or canyon triggers death consistently without widening the shore kill box",()=>{
  for(const [kind,dt] of [["river",1/60],["dungeonWater",1/60],["ocean",1/60],["canyon",1/20]]){
    const s=freshSave(),g=new Game(s,0);g.map={...g.map,width:8,height:8,exits:null,objects:[],enemySpawns:[],tiles:Array.from({length:64},(_,i)=>{const x=i%8,y=Math.floor(i/8),hazard=x>=4;return{x,y,kind:hazard?kind:"ash",environment:hazard?kind:undefined,blocked:hazard}})};g.area="dungeon";g.player.x=2;g.player.y=2;
    const input={state:{x:1,y:0},consume:()=>false};for(let i=0;i<180&&!s.worldFlags.deaths;i++)g.update(dt,input,i*dt*1000);
    assert.equal(s.worldFlags.deaths,1,`${kind} should be enterable and lethal at ${dt}s`);
  }
});

test("multifloor snapshots restore partial health and identical enemy scaling",()=>{
  const s=freshSave(),id=deepV2Id(s.seed,1,4,-8,"descent");s.session.activeDungeonId=id;s.session.activeDungeonLevelId="mouth";s.session.dungeonReturn={rx:4,ry:-8,x:8,y:8};const g=new Game(s,0);g.rx=4;g.ry=-8;g.loadArea("dungeon",false);const enemy=g.enemies.find(e=>e.objectiveId==="survey-warden"),before={maxHp:enemy.maxHp,damage:enemy.damage};enemy.hp=10;g.snapshotArea();g.loadArea("dungeon",false);const restored=g.enemies.find(e=>e.id===enemy.id);assert.deepEqual({hp:restored.hp,maxHp:restored.maxHp,damage:restored.damage},{hp:10,...before});g.loadArea("dungeon",false);const twice=g.enemies.find(e=>e.id===enemy.id);assert.deepEqual({hp:twice.hp,maxHp:twice.maxHp,damage:twice.damage},{hp:10,...before});
});

test("every story assigned to a multifloor entrance installs a reachable initiator",()=>{
  const expected={ghost:["storyGhost"],relic:["storyRelic","storyGhost"],mechanism:["storyTone"],actor:["storyActor"],scene:["storyScene"]},seen=new Set();
  for(let i=0;i<900;i++)for(const archetype of["descent","fortress"]){const seed=`MULTISTORY-${i}`,rx=i%17-8,ry=Math.floor(i/17)%17-8,id=deepV2Id(seed,1,rx,ry,archetype),level=deepV2Levels(id)[0].id,map=generateDeepV2Dungeon(seed,id,{levelId:level}),kind=map.storyPackage?.initiator;if(!kind)continue;seen.add(kind);const reach=reachableDungeonCells(map,map.entry);for(const objectKind of expected[kind]){const objects=map.objects.filter(o=>o.kind===objectKind);assert.ok(objects.length,`${archetype} ${kind} missing ${objectKind}`);assert.ok(objects.some(o=>reach.has(`${o.x},${o.y}`)),`${archetype} ${kind} initiator unreachable`)}}assert.ok(seen.has("ghost")&&seen.has("relic")&&seen.has("actor")&&seen.has("scene"));for(const kind of seen)assert.ok(expected[kind]);
});

test("deep physical shortcuts seal and open complete traversable cuts",()=>{
  const id=deepV2Id("SHORTCUT-CUT",1,3,-3,"threefold"),map=generateDeepV2Dungeon("SHORTCUT-CUT",id),door=map.objects.find(o=>o.kind==="deepShortcut");assert.ok(door.cells.length>3);assert.ok(door.cells.every(p=>map.tiles[p.y*map.width+p.x].blocked));const s=freshSave();deepDungeonProgress(s,id).completedObjectiveIds.push(door.unlockObjectiveId);deepDungeonProgress(s,id).openedShortcutIds.push(door.id);applyDeepDungeonProgress(s,id,map);assert.ok(door.cells.every(p=>!map.tiles[p.y*map.width+p.x].blocked));assert.ok(reachableDungeonCells(map,{x:16,y:35}).has("29,35"));
});

test("pause escape, Viewport metadata, render restoration, and failed travel have explicit safe paths",()=>{
  const main=readFileSync(new URL("../src/main.ts",import.meta.url),"utf8");
  assert.match(main,/pausePanel\.addEventListener\("cancel",\(event\)=>event\.preventDefault\(\)\)/);
  assert.doesNotMatch(main,/meta\.textContent=q\.kind==='hunt'\?q\.kind/);
  assert.match(main,/function render\([\s\S]*?renderObjectPredicate \|\|=[\s\S]*?baseRender[\s\S]*?\} finally \{/);
  assert.doesNotMatch(main,/game\.map\.objects = objects\.filter/);
  assert.match(main,/const travelled=game\.area === "dungeon"[\s\S]*?if\(travelled\)resume\(\)/);
});

test("dead temporary summons are culled while authored defeated enemies persist",()=>{
  const s=freshSave(),g=new Game(s,0),summon=createCombatant("ashling",10,10);summon.dead=true;summon.noRewards=true;summon.summonedBy="elite";summon.id="temporary-summon";const authored=createCombatant("ashling",11,10);authored.dead=true;authored.id="authored-spawn";g.enemies=[summon,authored];g.update(.016,idle(),16);assert.equal(g.enemies.some(e=>e.id==="temporary-summon"),false);assert.equal(g.enemies.some(e=>e.id==="authored-spawn"),true);
});

test("provoked enemies detour around a straight blocking wall",()=>{
  const map={tiles:Array.from({length:100},(_,i)=>{const x=i%10,y=Math.floor(i/10),wall=x===5&&y<8;return{x,y,kind:wall?"wall":"floor",blocked:wall}})},enemy=createCombatant("ashling",3,5),player={x:7,y:5};enemy.id="detour-test";enemy.aggro=true;for(let i=0;i<900;i++)updateEnemyAI(enemy,player,map,10,1/60,i*16);assert.ok(enemy.x>5,`enemy stalled at ${enemy.x},${enemy.y}`);
});

test("renderer culls section actors roofs hazards and ambient markers to the camera",()=>{
  const renderer=readFileSync(new URL("../src/renderer.ts",import.meta.url),"utf8");
  assert.match(renderer,/visibleInCamera\(o,l,t,r,b\)/);
  assert.match(renderer,/visibleInCamera\(e,l,t,r,b,2\)/);
  assert.match(renderer,/visibleInCamera\(h,l,t,r,b,h\.radius\|\|2\)/);
  assert.match(renderer,/render\.vignette = \{ ctx, w, h, gradient: v \}/);
});

test("phone diagnostics are opt-in and report frame pacing rather than average FPS alone",()=>{
  const main=readFileSync(new URL("../src/main.ts",import.meta.url),"utf8");
  assert.match(main,/new URLSearchParams\(location\.search\)\.has\("perf"\)/);
  assert.match(main,/globalThis\.corridorPerfReport/);
  assert.match(main,/median: percentile\(values, \.5\)/);
  assert.match(main,/p95: percentile\(values, \.95\)/);
  assert.match(main,/p99: percentile\(values, \.99\)/);
  assert.match(main,/over25: values\.filter/);
});

test("overworld simulation keeps nearby and dangerous enemies active while dormant ordinary actors sleep",()=>{
  const player={x:1,y:1},ordinary=createCombatant("ashling",20,20),aggro=createCombatant("ashling",20,20),boss=createCombatant("riftColossus",20,20,true),near=createCombatant("ashling",5,5);
  aggro.aggro=true;
  assert.equal(shouldSimulateEnemy(ordinary,player,"overworld"),false);
  assert.equal(shouldSimulateEnemy(aggro,player,"overworld"),true);
  assert.equal(shouldSimulateEnemy(boss,player,"overworld"),true);
  assert.equal(shouldSimulateEnemy(near,player,"overworld"),true);
  assert.equal(shouldSimulateEnemy(ordinary,player,"dungeon"),false);
});

test("overworld performance caches structure geometry and failed chase retries",()=>{
  const renderer=readFileSync(new URL("../src/renderer.ts",import.meta.url),"utf8"),game=readFileSync(new URL("../src/game.ts",import.meta.url),"utf8"),main=readFileSync(new URL("../src/main.ts",import.meta.url),"utf8");
  assert.match(renderer,/const structureRenderCache = new WeakMap/);
  assert.match(renderer,/function mapObjectLists\(map\)/);
  assert.match(game,/ai\.pathRetryAt=now\+350/);
  assert.match(game,/activeEnemySet\.has\(e\)/);
  assert.match(main,/const pending=save\.scenes\?\.pending/);
  assert.match(main,/if \(autosaveDue\(clock \+= dt, saveWanted, fightNow\)\) persist\(\);/); // the Briar Stag fight stutter: the 8 s autosave is persistence.ts AUTOSAVE.every (30 s in a fight)
});

test("story scenes are deterministic bounded and commit exactly once",()=>{const a=freshSave(),b=freshSave();assert.equal(sceneVariant(a,"rift-arrival","one"),sceneVariant(b,"rift-arrival","one"));assert.equal(Object.keys(SCENE_DEFINITIONS).length,30);/* the Watcher's arc, step 9: Through the Gate */assert.equal(queueScene(a,"rift-arrival","one"),true);const full=scenePlaybackPlan(a,"rift-arrival",{quality:"high"}),low=scenePlaybackPlan(a,"rift-arrival",{quality:"low",reduceMotion:true});assert.ok(full.shots.length>=2);assert.equal(low.layers,1);assert.ok(low.shots.every(q=>q.camera==="still"));assert.equal(commitScene(a,"rift-arrival"),true);assert.equal(commitScene(a,"rift-arrival"),false);assert.deepEqual(scenePlaybackPlan(a,"rift-arrival"),null);assert.equal(a.narrative.facts["scene.riftArrival"],true)});

test("unified ordinary dungeons are deterministic larger and meaningfully variant",()=>{
  for(const recipe of["hollow","cistern","kiln"]){const legacy=generateVariedDungeon("UNIFIED",`legacy:${recipe}`,recipe),a=generateUnifiedDungeon("UNIFIED",`new:${recipe}`,recipe,{sizeProfile:"standard",variant:4}),b=generateUnifiedDungeon("UNIFIED",`new:${recipe}`,recipe,{sizeProfile:"standard",variant:4}),other=generateUnifiedDungeon("UNIFIED",`new:${recipe}`,recipe,{sizeProfile:"standard",variant:5});assert.deepEqual(a,b);assert.equal(a.generatorVersion,ORDINARY_GENERATOR_VERSION);assert.equal(a.dungeonContract.schema,DUNGEON_CONTRACT_SCHEMA);assert.equal(a.diagnostic.traversalValidation,"pass");assert.ok(a.dungeonContract.traversableTiles>=legacy.dungeonContract.traversableTiles*1.6);assert.equal(dungeonTopologyHash(a),dungeonTopologyHash(b));assert.notEqual(dungeonTopologyHash(a),dungeonTopologyHash(other));assert.ok(a.enemySpawns.every(e=>!a.tiles[e.y*a.width+e.x].blocked))}
});

test("all reachable dungeon generator families expose the common contract",()=>{
  const maps=[generateDungeon("CONTRACT","dungeon:CONTRACT:g1"),generateVariedDungeon("CONTRACT","dungeon:CONTRACT:g1:1:1:hollow","hollow"),generateUnifiedDungeon("CONTRACT","dungeon:CONTRACT:g1:2:2:kiln","kiln"),generateDeepDungeon("CONTRACT",deepDungeonId("CONTRACT",1,3,3)),generateBespokeArena("CONTRACT","hunt-instance:CONTRACT:test",{kind:"temporary"})];
  for(const archetype of DEEP_ARCHETYPE_IDS)maps.push(generateDeepV2Dungeon("CONTRACT",deepV2Id("CONTRACT",1,4,4,archetype)));
  for(const map of maps){assert.equal(map.dungeonContract.schema,DUNGEON_CONTRACT_SCHEMA);assert.ok(map.dungeonContract.graph.chunks.length>0);assert.ok(map.dungeonContract.topologyHash);assert.equal(map.diagnostic.traversalValidation,"pass")}
  assert.equal(maps.find(q=>q.arena)?.dungeonContract.classification,"bounded-arena");assert.equal(maps.find(q=>q.arena)?.dungeonContract.discoveryEnabled,false);
});

test("dungeon discovery reveals bounded chunks and hides distant objectives",()=>{
  const map=generateUnifiedDungeon("FOG","fog:kiln","kiln",{sizeProfile:"extended",variant:2}),start=revealDungeonAt(map,[],map.entry.x,map.entry.y);applyDungeonDiscovery(map,start);const boss=map.enemySpawns.find(q=>q.boss);assert.equal(start.length,1,"only the entered card is revealed");assert.ok(start.length<map.dungeonContract.graph.chunks.length);assert.equal(dungeonTileVisibility(map,map.entry.x,map.entry.y),"visible");assert.equal(dungeonPointDiscovered(map,boss),false);const adjacent=map.dungeonContract.graph.chunks.find(q=>q.neighbours.includes(start[0]));assert.ok(adjacent);assert.equal(dungeonTileVisibility(map,adjacent.x,adjacent.y),"unseen","the next cardinal card stays concealed until entry");const stepped=revealDungeonAt(map,start,adjacent.x,adjacent.y);assert.equal(stepped.length,2);applyDungeonDiscovery(map,start,"full");assert.equal(dungeonPointDiscovered(map,boss),true);assert.deepEqual(normalizeDungeonDiscovery({levels:{root:["a","a",4]}}),{schema:1,levels:{root:["a","4"]}});assert.equal(dungeonDiscoveryReport(map).unexploredChunks,0)
});

test("save schema 14 preserves dungeon discovery and schema-12 progress",()=>{
  const old=freshSave();old.version=12;old.level=19;old.currency=222;old.consequences.dungeons.demo={resolved:false,discovery:{schema:1,levels:{root:["root:0,0","root:0,0","root:1,0"]}}};const migrated=migrateSave(JSON.parse(JSON.stringify(old)));assert.equal(SAVE_VERSION,14);assert.equal(migrated.version,SAVE_VERSION);assert.equal(migrated.level,19);assert.equal(migrated.currency,222);assert.deepEqual(migrated.consequences.dungeons.demo.discovery.levels.root,["root:0,0","root:1,0"])
});

test("new dungeon histories use generator v5 while old v2, v3 and v4 histories retain their generators",()=>{
  const s=freshSave(),id="dungeon:CINDER-VERGE-47:g1:8:9:hollow";s.session.activeDungeonId=id;s.session.dungeonReturn={rx:8,ry:9,x:10,y:10};const g=new Game(s,0);g.loadArea("dungeon",false);assert.equal(s.consequences.dungeons[id].generatorVersion,5);assert.equal(g.map.generatorVersion,5);const v4="dungeon:CINDER-VERGE-47:g1:7:9:hollow";s.consequences.dungeons[v4]={generatorVersion:4};s.session.activeDungeonId=v4;g.loadArea("dungeon",false);assert.equal(g.map.generatorVersion,4);const v3="dungeon:CINDER-VERGE-47:g1:9:9:hollow";s.consequences.dungeons[v3]={generatorVersion:3};s.session.activeDungeonId=v3;g.loadArea("dungeon",false);assert.equal(g.map.generatorVersion,3);const canonical=dungeonId(s.seed,s.worldGeneration);s.consequences.dungeons[canonical]={generatorVersion:2};s.session.activeDungeonId=canonical;g.loadArea("dungeon",false);assert.equal(g.map.generatorVersion,2)
});

test("runtime discovery persists per level and Proving Ground exposes safe dungeon diagnostics",()=>{
  const fixture=createLabFixture({lab:"ordinary-dungeon",scenario:"hollow",seed:"LAB-FOG",variant:3,sizeProfile:"extended",revealMode:"normal",now:0}),before=labReport(fixture);assert.equal(before.sizeProfile,"extended");assert.ok(before.topologyHash);assert.equal(before.discovery.revealedChunks,1);const far=teleportTargets(fixture).find(q=>q.label==="gateWarden");fixture.game.player.x=far.x;fixture.game.player.y=far.y;fixture.game.updateDungeonDiscovery(true);const after=labReport(fixture);assert.ok(after.discovery.revealedChunks>before.discovery.revealedChunks);const copy=migrateSave(JSON.parse(JSON.stringify(fixture.save))),history=copy.consequences.dungeons[fixture.game.areaId()];assert.ok(Object.values(history.discovery.levels)[0].length>=after.discovery.revealedChunks);const source=readFileSync(new URL("../src/proving-ground.ts",import.meta.url),"utf8"),labs=readFileSync(new URL("../src/proving-ground-labs.ts",import.meta.url),"utf8");assert.match(source,/Compare same seed/);assert.match(source,/Full diagnostic topology/);assert.match(source,/worldtap/);assert.match(source,/screenToWorld/);assert.doesNotMatch(labs,/from "\.\/persistence\.ts"/)
});

test("ordinary dungeon death returns to its real entrance on traversable ground",()=>{const s=freshSave(),id="dungeon:CINDER-VERGE-47:g1:8:9:hollow";s.session.activeDungeonId=id;s.session.dungeonReturn={rx:8,ry:9,x:10,y:10};const g=new Game(s,0);g.loadArea("dungeon",false);assert.equal(g.map.generatorVersion,5);g.player.hp=0;g.update(.016,idle(),1000);assert.equal(g.area,"dungeon");assert.deepEqual([g.player.x,g.player.y],[g.map.entry.x,g.map.entry.y]);assert.equal(footprintOpen(g.map,g.map.width,g.player.x,g.player.y),true);assert.equal(dungeonTileVisibility(g.map,g.player.x,g.player.y),"visible")});

test("dungeon renderer and Atlas suppress undiscovered tiles objects and enemies",()=>{const renderer=readFileSync(new URL("../src/renderer.ts",import.meta.url),"utf8"),main=readFileSync(new URL("../src/main.ts",import.meta.url),"utf8");assert.match(renderer,/dungeonTileVisibility/);assert.match(renderer,/discoveredInDungeon\(g,e\)/);assert.match(renderer,/discoveredInDungeon\(g,o\)/);assert.match(main,/dungeonTileVisibility\(map,tile\.x,tile\.y\)/);assert.match(main,/dungeonPointDiscovered\(map,o\)/)});
test("dungeon overlay geometry does not leak silhouettes from unrevealed cards",()=>{const main=readFileSync(new URL("../src/main.ts",import.meta.url),"utf8");assert.match(main,/dungeonPointDiscovered\(game\.map,e\)/);assert.match(main,/dungeonPointDiscovered\(game\.map,o\)/);const effects=readFileSync(new URL("../src/combat-visuals.ts",import.meta.url),"utf8");assert.match(effects,/dungeonPointDiscovered\(game\.map,p\)/);assert.doesNotMatch(activeDungeonEnemies.toString(),/dungeonPointDiscovered/,"undiscovered enemies may still roam into a revealed card")});
test("deterministic dungeon hazards vary while preserving safe critical spaces",()=>{const types=new Set();for(const recipe of ["hollow","cistern","kiln"])for(let variant=0;variant<12;variant++){const a=generateUnifiedDungeon("TRAP-PACK",`trap:${recipe}:${variant}`,recipe,{sizeProfile:"standard",variant}),b=generateUnifiedDungeon("TRAP-PACK",`trap:${recipe}:${variant}`,recipe,{sizeProfile:"standard",variant}),hazards=a.objects.filter(o=>o.kind==="trap");assert.deepEqual(hazards,b.objects.filter(o=>o.kind==="trap"));assert.ok(hazards.length>=3&&hazards.length<=5,`${recipe}:${variant} hazards ${hazards.length}`);for(const trap of hazards){types.add(trap.trapType);assert.ok(!a.tiles[trap.y*a.width+trap.x].blocked);assert.ok(Math.hypot(trap.x-a.entry.x,trap.y-a.entry.y)>=6||!trap.id.includes(":hazard:"));for(const point of [...(a.objectives||[]),...a.enemySpawns.filter(e=>e.boss)])assert.ok(Math.hypot(trap.x-point.x,trap.y-point.y)>=3||!trap.id.includes(":hazard:"))}}assert.deepEqual([...types].sort(),["fire","spikes"])});
test("ordinary dungeon recipes have distinct masonry and floor identities",()=>{const renderer=readFileSync(new URL("../src/renderer.ts",import.meta.url),"utf8"),pairs=[];for(const recipe of ["hollow","cistern","kiln"]){for(const generator of [(r)=>generateVariedDungeon("IDENTITY",`identity:v3:${r}`,r),(r)=>generateUnifiedDungeon("IDENTITY",`identity:v4:${r}`,r,{sizeProfile:"standard",variant:2})]){const map=generator(recipe),kinds=new Set(map.tiles.map(t=>t.kind));assert.ok(kinds.has(`${recipe}Wall`),`${recipe} wall`);assert.ok(kinds.has(`${recipe}Floor`),`${recipe} floor`);assert.equal(map.diagnostic.visualIdentity,`${recipe}-masonry`);pairs.push(`${recipe}Wall:${recipe}Floor`)}}assert.equal(new Set(pairs).size,3);for(const kind of ["hollowWall","hollowFloor","cisternWall","cisternFloor","kilnWall","kilnFloor"])assert.match(renderer,new RegExp(`t\\.kind===\\"${kind}\\"`))});
test("Hollow Relay walls retain a strong luminance separation from floors",()=>{const renderer=readFileSync(new URL("../src/renderer.ts",import.meta.url),"utf8");assert.match(renderer,/hollowFloor: \["#46575a", "#53666a"\]/);assert.match(renderer,/hollowWall: \["#101619", "#20292d"\]/);assert.match(renderer,/t\.kind==="hollowWall"[^\n]+#05090b55/)});
test("ordinary dungeons sparsely add visible lethal terrain without cutting critical routes",()=>{let withTerrain=0,withoutTerrain=0;for(const recipe of ["hollow","kiln"])for(let variant=0;variant<100;variant++){const map=generateUnifiedDungeon("TERRAIN",`terrain:${recipe}:${variant}`,recipe,{sizeProfile:"standard",variant}),hazards=map.tiles.filter(t=>["canyon","dungeonWater"].includes(t.kind));if(hazards.length)withTerrain++;else withoutTerrain++;assert.equal(map.diagnostic.terrainHazardTiles,hazards.length);assert.ok(hazards.every(t=>t.blocked&&t.environment&&t.kind!=="wall"));const reach=reachableDungeonCells(map,map.entry);for(const point of [...map.objects,...map.enemySpawns])assert.ok(reach.has(`${point.x},${point.y}`),`${recipe}:${variant}:${point.id||point.kind} route`)}assert.ok(withTerrain>70,`terrain variants ${withTerrain}`);assert.ok(withoutTerrain>20,`clear variants ${withoutTerrain}`);const cistern=generateUnifiedDungeon("TERRAIN","terrain:cistern","cistern",{sizeProfile:"standard",variant:0});assert.ok(cistern.tiles.some(t=>t.kind==="dungeonWater"&&t.blocked&&t.environment==="river"))});
test("variable fire traps respect cardinal direction timing and damage",()=>{for(const [dirX,dirY]of [[1,0],[0,1],[-1,0],[0,-1]]){const trap={kind:"trap",trapType:"fire",x:5,y:5,dirX,dirY,range:4,warningDuration:.2,activeDuration:.6,recoveryDuration:.9,damage:19,phase:"armed",timer:0,hits:{},loadGrace:0},player={x:5,y:5,hp:50};updateTraps([trap],player,.01,false);assert.equal(trap.phase,"warning");player.x=5+dirX*2;player.y=5+dirY*2;updateTraps([trap],player,.21,false);assert.equal(trap.phase,"active");updateTraps([trap],player,.01,false);assert.equal(player.hp,31);updateTraps([trap],player,.61,false);assert.equal(trap.phase,"recovery");assert.equal(trap.timer,.9)}});
test("interrupted scenes recover at a shot boundary and replay stays consequence-free",()=>{const s=freshSave();queueScene(s,"relay-awakening","relay");s.scenes.pending.shot=99;s.scenes.pending.elapsed=1200;const p=recoverInterruptedScene(s);assert.equal(p.shot,SCENE_DEFINITIONS["relay-awakening"].shots.length-1);assert.equal(p.elapsed,0);commitScene(s,"relay-awakening");const before=structuredClone(s.narrative.facts),replay=scenePlaybackPlan(s,"relay-awakening",{replay:true});assert.equal(replay.replay,true);assert.deepEqual(s.narrative.facts,before)});
test("bespoke arena families are deterministic sparse bounded and traversable",()=>{for(const family of ARENA_FAMILIES){const a=generateBespokeArena("S","arena:"+family,{family}),b=generateBespokeArena("S","arena:"+family,{family});assert.deepEqual(arenaDescriptor(a),arenaDescriptor(b));assert.equal(a.diagnostic.reachable,true);assert.ok(a.tiles.length<=36*30);assert.ok(a.enemySpawns.every(e=>!a.tiles[e.y*a.width+e.x].blocked))}let eligible=0;for(let x=0;x<500;x++)eligible+=arenaEligible("S",x,-x)?1:0;assert.ok(eligible>0&&eligible<15)});
test("temporary and persistent arenas obey lifecycle output",()=>{const active=generateBespokeArena("S","hunt-arena:test",{kind:"temporary"}),cleared=generateBespokeArena("S","arena:test",{kind:"persistent",cleared:true});assert.equal(active.arenaKind,"temporary");assert.equal(active.enemySpawns.length,1);assert.equal(cleared.arenaKind,"persistent");assert.equal(cleared.enemySpawns.length,0);assert.ok(active.objects.some(o=>o.kind==="exit"))});
test("Viewport selects and persists all four restrained hunt destination modes",()=>{const s=freshSave();for(const id of Object.keys(s.viewport.contracts))acceptViewportHunt(s,id);assert.equal(selectHuntDestination(s,"viewport-direct-vesperwing").kind,"ordinary-overworld");assert.equal(selectHuntDestination(s,"viewport-tracking-lattice").kind,"existing-dungeon");assert.equal(selectHuntDestination(s,"viewport-foundry-trial").kind,"temporary-arena");assert.equal(selectHuntDestination(s,"viewport-frontier-rootbound").kind,"persistent-domain");const copy=migrateSave(JSON.parse(JSON.stringify(s)));assert.deepEqual(copy.viewport.contracts["viewport-tracking-lattice"].destination,s.viewport.contracts["viewport-tracking-lattice"].destination);assert.equal(huntIntegrationDiagnostics(copy).destinations.length,5)});
test("ordinary hunt suitability rejects protected or obstructed sites and records deterministic fallback",()=>{const q={id:"hunt-safe"},open={width:12,height:12,tiles:Array.from({length:144},(_,i)=>({x:i%12,y:Math.floor(i/12),kind:"ash",blocked:false})),objects:[]};assert.equal(ordinaryHuntSuitability(open,q).ok,true);assert.equal(ordinaryHuntSuitability({...open,settlement:{id:"safe"}},q).reason,"protected-settlement");const s=freshSave();s.viewport.contracts["viewport-direct-vesperwing"].target={rx:9,ry:9};selectHuntDestination(s,"viewport-direct-vesperwing");const blocked={width:12,height:12,tiles:open.tiles.map(t=>({...t,blocked:true})),objects:[]},d=resolveHuntDestination(s,"viewport-direct-vesperwing",blocked);assert.equal(d.kind,"temporary-arena");assert.equal(d.fallbackReason,"no-safe-combat-clearing")});
test("temporary hunt uses a bespoke arena and death recovers on its valid entry",()=>{const s=freshSave();acceptViewportHunt(s,"viewport-foundry-trial");const q=s.viewport.contracts["viewport-foundry-trial"],g=new Game(s,0);g.rx=q.target.rx;g.ry=q.target.ry;g.loadArea("overworld",false);const gate=g.map.objects.find(o=>o.kind==="huntInstance");assert.ok(gate);g.player.x=gate.x;g.player.y=gate.y;assert.equal(g.interact(null,gate.id).ok,true);assert.equal(g.map.arena,true);assert.equal(g.map.arenaKind,"temporary");g.player.hp=0;g.recoverFromDeath(100);assert.equal(g.player.x,g.map.entry.x);assert.equal(g.player.y,g.map.entry.y)});
test("rare persistent arenas expose stable entrances and remain cleared on revisit",()=>{let region,entrance;for(let y=-60;!entrance&&y<=60;y++)for(let x=-60;!entrance&&x<=60;x++){if(!arenaEligible("persistent-arena-audit",x,y,"persistent"))continue;const q=generateRegion("persistent-arena-audit",x,y,1),o=q.objects.find(v=>v.kind==="arenaEntrance");if(o){region=q;entrance=o}}assert.ok(entrance);const again=generateRegion("persistent-arena-audit",region.rx,region.ry,1).objects.find(v=>v.kind==="arenaEntrance");assert.deepEqual(again,entrance);assert.ok(sectionSites("persistent-arena-audit",region.rx,region.ry,1).some(o=>o.kind==="arenaEntrance"));const arena=generateBespokeArena("persistent-arena-audit",entrance.dungeonId,{kind:"persistent"});assert.equal(arena.diagnostic.reachable,true)});
test("archiving a temporary hunt removes its runtime area and instance record",()=>{const s=migrateSave(freshSave());acceptViewportHunt(s,"viewport-foundry-trial");const instance=ensureHuntInstance(s,"viewport-foundry-trial");s.session.areas[instance.id]={enemies:[{id:"temporary"}]};assert.equal(archiveViewportHunt(s,"viewport-foundry-trial"),true);assert.equal(s.session.areas[instance.id],undefined);assert.equal(s.viewport.instances[instance.id],undefined);assert.equal(s.viewport.activeHuntId,null)});
test("Aperture rite is retry-safe exactly-once and choreography degrades to still tableaux",()=>{const s=migrateSave(freshSave());assert.equal(apertureRitualState(s).ready,false);s.perception.aperture=12;s.narrative.facts["crossing.complete"]=true;s.viewport.contracts["viewport-direct-vesperwing"].status="completed";assert.equal(apertureRitualState(s).ready,true);assert.equal(requestApertureRitual(s).queued,true);s.scenes.pending.shot=1;const full=scenePlaybackPlan(s,"aperture-rite",{quality:"high"}),low=scenePlaybackPlan(s,"aperture-rite",{quality:"low",reduceMotion:true});assert.equal(full.startShot,1);assert.ok(full.shots.some(q=>q.choreography.some(c=>c.cue!=="hold")));assert.ok(low.shots.every(q=>q.camera==="still"&&q.choreography.every(c=>c.cue==="hold")));assert.equal(commitScene(s,"aperture-rite"),true);const before=s.narrative.journal.length;assert.equal(commitScene(s,"aperture-rite"),false);assert.equal(s.narrative.journal.length,before);assert.equal(s.narrative.facts["scene.apertureRite"],true)});
test("ordinary v3 families expose materially different deterministic topologies",()=>{for(const family of ["hollow","cistern","kiln"]){const signatures=new Set;for(let i=0;i<20;i++){const m=generateVariedDungeon("S",`dungeon:S:g1:${i}:2:${family}`,family);assert.equal(m.diagnostic.traversalValidation,"pass");assert.ok(m.enemySpawns.every(e=>!m.tiles[e.y*m.width+e.x].blocked));signatures.add(`${m.diagnostic.layoutGrammar}:${m.diagnostic.branchCount}:${m.diagnostic.loopCount}`)}assert.ok(signatures.size>=3)}});
test("ordinary dungeon ecologies are deterministic populated themed and spawn-safe",()=>{const themes={hollow:new Set(["ashling","veilMoth","coilStalker","rootBrute","hollowMarshal"]),cistern:new Set(["rootBrute","coilStalker","veilMoth","ashling","hollowMarshal"]),kiln:new Set(["ashling","glassMite","sparkWarden","cinderWisp","ashenHound","hollowMarshal"])};for(const family of Object.keys(themes)){const id=`dungeon:DENSITY:g1:7:-3:${family}`,a=generateVariedDungeon("DENSITY",id,family),b=generateVariedDungeon("DENSITY",id,family);assert.deepEqual(a,b);assert.ok(a.enemySpawns.length>=8&&a.enemySpawns.length<=16);assert.ok(a.enemySpawns.every(e=>themes[family].has(e.kind)));for(const e of a.enemySpawns){assert.equal(a.tiles[e.y*a.width+e.x].blocked,false);assert.ok(Math.hypot(e.x-a.entry.x,e.y-a.entry.y)>=4)}}});
test("infested dungeons remain rare and obey population and active simulation caps",()=>{let infested=0,example=null;for(let i=0;i<1000;i++){const m=generateVariedDungeon("MOB",`dungeon:MOB:g1:${i}:0:kiln`,"kiln");if(m.encounterProfile==="infested"){infested++;example||=m}}assert.ok(infested>=55&&infested<=105,`infested count ${infested}`);assert.ok(example.enemySpawns.length<=16);const actors=example.enemySpawns.map(e=>({...createCombatant(e.kind,e.x,e.y,e.boss,e.traits),id:e.id,encounterGroup:e.encounterGroup,aggro:true})),active=activeDungeonEnemies(actors,{x:14,y:14},example);assert.ok(active.length<=DUNGEON_ACTIVE_CAP.infested)});
test("deep dungeon levels carry bounded ambient populations and reachable pre-shortcut objectives",()=>{for(const archetype of DEEP_ARCHETYPE_IDS){const id=deepV2Id("DEEP-POP",1,4,-5,archetype),maps=["descent","fortress"].includes(archetype)?deepV2Levels(id).map(level=>generateDeepV2Dungeon("DEEP-POP",id,{levelId:level.id})):[generateDeepV2Dungeon("DEEP-POP",id)];for(const map of maps){assert.ok(map.enemySpawns.length>=12&&map.enemySpawns.length<=24,`${archetype}:${map.levelId} population ${map.enemySpawns.length}`);assert.equal(map.activeEnemyCap,map.encounterProfile==="infested"?9:7);const reach=reachableDungeonCells(map,map.entry);for(const objective of map.objectives||[]){const target=objective.type==="guardian"?map.enemySpawns.find(e=>e.objectiveId===objective.id):map.objects.find(o=>o.objectiveId===objective.id);assert.ok(reach.has(`${target.x},${target.y}`),`${archetype}:${map.levelId}:${objective.id}`)}}}});
test("dungeon combat profiles wake on all damage paths and strengthen final revenants",()=>{const s=freshSave(),id=deepV2Id(s.seed,s.worldGeneration,3,-4,"threefold");s.session.activeDungeonId=id;s.session.dungeonReturn={rx:3,ry:-4,x:8,y:8};const g=new Game(s,0);g.loadArea("dungeon",false);const revenant=g.enemies.find(e=>e.kind==="gateRevenant"&&e.dungeonRole==="finalBoss");assert.ok(revenant.maxHp>=532);assert.ok(revenant.damage>=26);const target=g.enemies.find(e=>e.encounterSpawn);target.aggro=false;alertEnemy(target);assert.equal(target.aggro,true);const fx={id:"test",kind:"spell",x:target.x,y:target.y,life:1,radius:1,pulse:.1,untilPulse:0,damage:1,hits:{}};updateEffects([fx],[target],.2);assert.equal(target.aggro,true)});
test("last death captures pre-respawn dungeon identity and remains independent",()=>{const s=freshSave(),g=new Game(s,0);s.manualWaypoint={kind:"section",area:"overworld",rx:3,ry:4,label:"Mine"};s.session.dungeonReturn={rx:0,ry:0,x:5,y:5};s.session.activeDungeonId=dungeonId(s.seed,s.worldGeneration);g.loadArea("dungeon");g.player.x=11.25;g.player.y=8.75;const record=g.captureLastDeath("trap");assert.equal(record.areaKind,"dungeon");assert.equal(record.x,11.25);assert.equal(record.dungeonId,s.session.activeDungeonId);assert.equal(s.manualWaypoint.rx,3);g.area="overworld";g.rx=2;g.ry=-3;g.player.x=6;g.player.y=7;const second=g.captureLastDeath("water");assert.equal(second.sequence,2);assert.equal(second.rx,2);assert.equal(s.activeCheckpoint.rx,0)});

test("standalone Proving Ground PWA has isolated identity scope cache and diagnostics",()=>{const html=readFileSync(new URL("../proving-ground/index.html",import.meta.url),"utf8"),manifest=JSON.parse(readFileSync(new URL("../proving-ground/manifest.webmanifest",import.meta.url),"utf8")),worker=readFileSync(new URL("../proving-ground/sw.js",import.meta.url),"utf8"),mobile=readFileSync(new URL("../src/proving-ground-mobile.ts",import.meta.url),"utf8"),productionWorker=readFileSync(new URL("../sw.js",import.meta.url),"utf8");assert.equal(manifest.name,"Infinite Corridor — Proving Ground");assert.equal(manifest.scope,"./");assert.match(manifest.start_url,/dev=proving-ground/);assert.match(html,/proving-ground-mobile\.js/);assert.match(html,/Experimental · isolated scratch state/);assert.match(worker,/PREFIX="ic-proving-ground-"/);assert.doesNotMatch(worker,/CACHE_PREFIX = "infinite-corridor-"/);assert.doesNotMatch(productionWorker,/ic-proving-ground-/);assert.match(mobile,/ic-proving-ground-scratch-v1/);assert.match(mobile,/Reset only Proving Ground scratch data/);assert.doesNotMatch(mobile,/loadSave|saveGame|local-save/)});

test("production and Proving Ground manifests and workers remain separate build outputs",()=>{const build=readFileSync(new URL("../scripts/build.mjs",import.meta.url),"utf8"),productionManifest=JSON.parse(readFileSync(new URL("../manifest.webmanifest",import.meta.url),"utf8")),labManifest=JSON.parse(readFileSync(new URL("../proving-ground/manifest.webmanifest",import.meta.url),"utf8"));assert.notEqual(productionManifest.name,labManifest.name);assert.notEqual(productionManifest.start_url,labManifest.start_url);assert.match(build,/proving-ground-mobile/);assert.match(build,/proving-ground\/\$\{f\}/);assert.match(build,/PG-1/)});
