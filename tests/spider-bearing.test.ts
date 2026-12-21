// The Relic Hunter's station and bearing (Tim, 2026-12-16: "he keeps floating around my character and not really staying in one
// direction ... he's supposed to maintain himself in the direction of whatever relic he's hunting or is nearest"). Leading, it
// holds a station beside her on the true bearing to its target and faces it while she walks and turns; with no target it climbs
// back onto the pack; several relics in range get slow, deliberate glances that settle; its hops are short cues, not constant;
// both views read the same facing; and a resumed journey takes the same station with nothing new in the save.
import test from "node:test";
import assert from "node:assert/strict";
import { Game } from "../src/game.ts";
import { freshSave } from "../src/types.ts";
import { serializeSave, deserializeSave } from "../src/save-codec.ts";
import { RELIC_HUNTER } from "../src/relic-hunter.ts";
import { relicSpiderPresentation, relicSpiderJump } from "../src/relic-hunter-render.ts";
import { relicSpiderCloseFrame, relicSpiderCloseState } from "../src/relic-spider-view.ts";

const T = RELIC_HUNTER.station, DEG = Math.PI / 180;
const idle = { state: { x: 0, y: 0 }, consume: () => false, held: () => false };
const flat = () => ({ width: 32, height: 32, exits: { west: 16, east: 16, north: 16, south: 16 }, tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: "savannaGrass", elev: 0, blocked: false })), objects: [], enemySpawns: [] });
const relic = (id, x, y, kind = "fallenStar") => ({ id, kind, name: id, x, y, state: "closed", actions: ["open"] });
function world(seed = "SPIDER-BEARING", level = 1) {
  const save: any = freshSave(); save.seed = seed;
  const g: any = new Game(save, 0); g.map = flat(); g.enemies = []; g.builds = []; g.projectiles = [];
  Object.assign(g.player, { x: 16, y: 16, facing: "up", hp: 100, stamina: 100, lastMoveVector: { x: 0, y: -1 } });
  Object.assign(save.relicHunt.spider, { owned: true, out: true, perched: true, xp: RELIC_HUNTER.levels[level - 1].xp, level, lock: null });
  g.relicHunt = null; return { g, save, sp: save.relicHunt.spider };
}
// 2026-12-21 (the spider follows one focus, at any distance): a journey whose every find is spoken for, so nothing waits anywhere.
function noSites(save) {
  for (const k of Object.keys(save)) { const r = save[k]; if (!r || typeof r !== "object" || Array.isArray(r)) continue; if ("find" in r) r.find = null; if (Array.isArray(r.finds)) r.finds = []; if ("injectorFind" in r) r.injectorFind = null; if ("clampFind" in r) r.clampFind = null; }
  if (save.relicHunt?.region) save.relicHunt.region.sites = [];
}
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const off = (a, b) => Math.abs(wrap(a - b));
function run(g, ms, t, each = null) { const end = t + ms; while (t < end) { t += 50; g.update(.05, idle, t); if (each) each(t); } return t; }

test("the station's tuning is one frozen data table", () => {
  for (const o of [T, T.glance, T.cue, T.cue.change, T.cue.near, T.excite]) assert.ok(Object.isFrozen(o));
  for (const k of ["turn", "turnMax", "out", "share", "hold", "face", "faceMax", "linger", "moving"]) assert.ok(T[k] > 0, k);
  assert.ok(T.glance.turn < T.faceMax, "a glance turns slower than its ordinary facing");
  assert.ok(T.glance.hold >= .8 && T.glance.again > T.glance.max * T.glance.hold, "glances are held, then not repeated at once");
  assert.ok(T.cue.change.len <= .6 && T.cue.near.len <= .6, "a cue's hop is short");
  assert.ok(T.excite.exit > T.excite.tiles, "the excited stance has hysteresis");
});

test("while she walks and turns, its station and its facing stay on the bearing to the target, with no side-to-side drift", () => {
  const { g } = world("SPIDER-BEARING", 3); g.map.objects.push(relic("star", 26, 6)); let t = run(g, 1500, 1000);
  const S = g.relicHunt, p = g.player; assert.equal(S.mode, "lead"); assert.equal(S.target.name, "star");
  // a walk with turns: down, east, north-east and back west, 3 tiles a second, her facing following her steps
  const legs = [[0, 1], [1, 0], [.7, -.7], [-1, 0], [0, -1]]; let worstStation = 0, worstFace = 0, worstDist = 0, cues = 0, lastJump = 0, n = 0;
  for (const [vx, vy] of legs) {
    p.lastMoveVector = { x: vx, y: vy }; p.facing = Math.abs(vx) > Math.abs(vy) ? (vx < 0 ? "left" : "right") : vy < 0 ? "up" : "down";
    for (let i = 0; i < 30; i++) {
      p.x += vx * 3 * .05; p.y += vy * 3 * .05; t = run(g, 50, t); n++;
      const bear = Math.atan2(S.ty - p.y, S.tx - p.x), at = Math.atan2(S.y - p.y, S.x - p.x), face = Math.atan2(S.ty - S.y, S.tx - S.x);
      worstStation = Math.max(worstStation, off(at, bear)); worstFace = Math.max(worstFace, off(S.head, face)); worstDist = Math.max(worstDist, Math.abs(Math.hypot(S.x - p.x, S.y - p.y) - RELIC_HUNTER.walk.offset));
      if (S.jump > lastJump + 1e-9) cues++; lastJump = S.jump;
      assert.equal(S.mode, "lead");
    }
  }
  assert.ok(n >= 150, "many frames");
  assert.ok(worstStation < 8 * DEG, `its station kept within ${(worstStation / DEG).toFixed(1)}° of the bearing`);
  assert.ok(worstFace < 8 * DEG, `its facing kept within ${(worstFace / DEG).toFixed(1)}° of the target`);
  assert.ok(worstDist < .05, "it keeps its distance from her");
  assert.equal(cues, 0, "the same target far off: no hopping at all");
});

test("the target turning round her walks the station round her at a bounded rate, and its hop is one short cue", () => {
  const { g } = world(); g.map.objects.push(relic("east", 22, 16)); let t = run(g, 1500, 1000); const S = g.relicHunt, p = g.player;
  const before = Math.atan2(S.y - p.y, S.x - p.x); assert.ok(off(before, 0) < 2 * DEG, "east of her");
  // a hunt locked on a relic to the west: its target changes (the senses' own rule), and it walks round to the west
  g.map.objects.push(relic("west", 10, 16)); t = run(g, 600, t); g.relicOffer = { lock: { id: `${g.areaStateId()}|west`, src: "object", area: g.areaStateId(), object: "west", name: "west", cls: "relic" }, name: "west" };
  g.huntRelic(); let prev = Math.atan2(S.y - p.y, S.x - p.x), fastest = 0, cues = 0, lastJump = S.jump;
  t = run(g, 3000, t, () => { const a = Math.atan2(S.y - p.y, S.x - p.x); fastest = Math.max(fastest, off(a, prev) / .05); prev = a; if (S.jump > lastJump + 1e-9) cues++; lastJump = S.jump; });
  assert.equal(S.target.name, "west"); assert.ok(off(Math.atan2(S.y - p.y, S.x - p.x), Math.PI) < 2 * DEG, "now west of her");
  assert.ok(Math.hypot(S.x - p.x, S.y - p.y) > RELIC_HUNTER.walk.offset * .95, "round her, never through her");
  assert.ok(fastest <= T.turnMax + 1e-6, `its bearing turned at most ${fastest.toFixed(2)} rad/s`);
  assert.equal(cues, 1, "one hop when the target changed");
  assert.ok(relicSpiderJump({ jump: 0 }) === 0 && relicSpiderJump({ jump: T.cue.change.len / 2, jumpLen: T.cue.change.len, jumpH: T.cue.change.height, jumpN: 1 }) > T.cue.change.height * .9, "the hop's height");
});

test("no target: it climbs back onto the pack and stays there, never wandering", () => {
  const { g, sp, save } = world(); noSites(save); // nothing waits elsewhere either (else it would turn to the nearest find: tests/spider-significant.test.ts)
  const star = relic("star", 23, 14); g.map.objects.push(star); let t = run(g, 1500, 1000); const S = g.relicHunt, p = g.player;
  assert.equal(S.mode, "lead");
  g.map.objects.splice(g.map.objects.indexOf(star), 1); t = run(g, 600, t); // gone (not by her): its target is lost
  assert.equal(S.target, null);
  t = run(g, (T.linger + RELIC_HUNTER.every) * 1000 + 100, t);
  assert.equal(S.mode, "perch"); assert.equal(sp.perched, true);
  for (let i = 0; i < 60; i++) { p.x += .05; t = run(g, 50, t); assert.equal(S.mode, "perch"); assert.ok(S.x === p.x && S.y === p.y, "on her, wherever she goes"); }
});

test("several relics in range: slow glances to each in turn, then it settles on its target and stays", () => {
  const { g } = world(); g.map.objects.push(relic("near", 21, 16), relic("north", 19, 10), relic("south", 19, 22)); const p = g.player;
  let t = 1000, fastest = 0, prev = NaN; const seen = { north: false, south: false }, samples = [];
  t = run(g, 9000, t, (now) => {
    const S = g.relicHunt; if (S.mode !== "lead" || !Number.isFinite(S.head)) return;
    if (Number.isFinite(prev) && now > 1000 + 600) fastest = Math.max(fastest, off(S.head, prev) / .05); prev = S.head;
    if (off(S.head, Math.atan2(10 - S.y, 19 - S.x)) < 10 * DEG) seen.north = true;
    if (off(S.head, Math.atan2(22 - S.y, 19 - S.x)) < 10 * DEG) seen.south = true;
    samples.push(S.head);
  });
  const S = g.relicHunt; assert.equal(S.target.name, "near", "the nearest is its target");
  assert.ok(seen.north && seen.south, "it looked at each of the others");
  assert.ok(fastest <= T.glance.turn + 1e-6, `glances turned at most ${fastest.toFixed(2)} rad/s (cap ${T.glance.turn})`);
  // settled: on its target, and it stays there (no new relic, no glance again inside `again` seconds)
  for (let i = 0; i < 160; i++) { t = run(g, 50, t); assert.ok(off(S.head, Math.atan2(S.ty - S.y, S.tx - S.x)) < 2 * DEG, "settled on its target"); }
  assert.ok(off(Math.atan2(S.y - p.y, S.x - p.x), 0) < 2 * DEG, "its station never left the target's bearing");
  // Reduced Motion: no glances at all
  const { g: r } = world("SPIDER-BEARING-RM"); r.presentation = { reduceMotion: true }; r.map.objects.push(relic("near", 21, 16), relic("north", 19, 10), relic("south", 19, 22));
  let worst = 0; run(r, 7000, 1000, () => { const R = r.relicHunt; if (R.mode === "lead" && Number.isFinite(R.head)) worst = Math.max(worst, off(R.head, Math.atan2(R.ty - R.y, R.tx - R.x))); });
  assert.ok(worst < 2 * DEG, "Reduced Motion: it only ever faces its target");
});

test("coming close to the target: one quick excited hop, then a tapping stance; no hops under Reduced Motion", () => {
  for (const reduce of [false, true]) {
    const { g } = world(reduce ? "SPIDER-NEAR-RM" : "SPIDER-NEAR"); g.presentation = { reduceMotion: reduce }; g.map.objects.push(relic("star", 26, 16)); let t = run(g, 1500, 1000);
    const S = g.relicHunt, p = g.player; let cues = 0, lastJump = 0, lift = 0; p.lastMoveVector = { x: 1, y: 0 }; p.facing = "right";
    for (let i = 0; i < 120; i++) { p.x = Math.min(24.5, p.x + .1); t = run(g, 50, t); if (S.jump > lastJump + 1e-9) cues++; lastJump = S.jump; lift = Math.max(lift, relicSpiderPresentation(g).jump); }
    assert.equal(S.excited, true, "near it");
    if (reduce) { assert.equal(cues, 0); assert.equal(lift, 0); assert.equal(S.moving, 0, "no tapping"); }
    else { assert.equal(cues, 1, "one excited hop"); assert.ok(lift > 0, "drawn"); assert.equal(S.moving, 1, "its feet tap while it stands"); }
    assert.ok(Math.hypot(S.x - p.x, S.y - p.y) <= Math.hypot(S.tx - p.x, S.ty - p.y), "never past the target");
  }
});

test("both views read the same facing; Close View lifts its cue hop and not under Reduced Motion", () => {
  const { g } = world(); g.map.objects.push(relic("star", 20, 12)); run(g, 1500, 1000); const S = g.relicHunt;
  const pr = relicSpiderPresentation(g); assert.equal(pr.perched, false); assert.equal(pr.head, S.head);
  assert.ok(relicSpiderCloseFrame(g, null, null, .3, 5000, false, "full")); const V: any = relicSpiderCloseState();
  assert.ok(off(V.yaw, S.head) < 1e-9, "Close View faces where the runtime faces");
  assert.ok(off(Math.atan2(V.Fy, V.Fx), Math.atan2(12 - S.y, 20 - S.x)) < 3 * DEG, "toward the target");
  const z0 = V.Oz; S.jump = S.jumpLen = .4; S.jumpH = .14; S.jumpN = 1; S.jump = .2; relicSpiderCloseFrame(g, null, null, .3, 5016, false, "full"); assert.ok(V.Oz > z0 + .1, "a cue's hop lifts it");
  relicSpiderCloseFrame(g, null, null, .3, 5032, true, "full"); assert.ok(Math.abs(V.Oz - z0) < 1e-9, "Reduced Motion: no hop");
});

test("exact resume: a resumed spider takes the same station and facing, and the save holds nothing new", () => {
  const { g, save } = world("SPIDER-RESUME", 3); g.map.objects.push(relic("star", 22, 11)); let t = run(g, 2000, 1000);
  const keys = Object.keys(save.relicHunt.spider).sort();
  const copy = deserializeSave(serializeSave(g.save)); assert.deepEqual(copy.relicHunt, JSON.parse(JSON.stringify(save.relicHunt)));
  assert.deepEqual(Object.keys(copy.relicHunt.spider).sort(), keys);
  for (const k of ["bear", "rad", "head", "gl", "jump", "excited"]) assert.ok(!(k in copy.relicHunt.spider) && !(k in copy.relicHunt), `${k} is runtime only`);
  const loaded: any = new Game(copy, t); loaded.map = g.map; Object.assign(loaded.player, { x: g.player.x, y: g.player.y, facing: g.player.facing, lastMoveVector: { ...g.player.lastMoveVector } }); loaded.relicHunt = null;
  for (let i = 0; i < 40; i++) { t += 50; g.update(.05, idle, t); loaded.update(.05, idle, t); }
  const A = g.relicHunt, B = loaded.relicHunt; assert.equal(B.mode, "lead"); assert.equal(B.target.o.id, "star");
  assert.ok(Math.hypot(A.x - B.x, A.y - B.y) < .02, "the same station"); assert.ok(off(A.head, B.head) < 1 * DEG, "the same facing");
});
