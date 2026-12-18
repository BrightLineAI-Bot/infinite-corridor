// The hunt board (hunts.ts; Tim, 2026-12-18): past the thousandth crossing a creature researched in the Bestiary can be called and
// hunted at a nearby section. Its gates, its place, the creatures laid for it, what it pays (and never pays), its cooldown, calling it
// off, exact resume, the save's migration and the Proving Ground's scratch saves.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { freshSave, migrateSave } from "../src/types.ts";
import { Game, characterStats } from "../src/game.ts";
import { serializeSave, deserializeSave } from "../src/persistence.ts";
import { HUNTS, huntBoardOpen, huntGate, huntable, huntPost, huntPlace, huntSiteOk, huntCandidates, huntCancel, activeHunt, ensureHunts } from "../src/hunts.ts";
import { RESEARCH, researchRank, researchKills, researchGreat } from "../src/bestiary-lore.ts";
import { WORLD_BEASTS } from "../src/world-beasts.ts";
import { FAR_REALMS } from "../src/far-realms.ts";
import { createShelterFixture } from "../src/proving-ground-fixtures.ts";

const SEED = "HUNT1";
const deep = (s) => { s.explored = { "0,0": true, [`${FAR_REALMS.start + 1},0`]: true }; return s; };
function journey({ far = true, kills = { riftLynx: 3, lightningGiant: 4 } } = {}) {
  const s = freshSave(); s.seed = SEED; s.level = 30; if (far) deep(s);
  for (const [k, n] of Object.entries(kills)) { s.codex.creatures[k] = true; (s.codex.kills ||= {})[k] = n; }
  const g = new Game(s, 0); g.rx = 2; g.ry = 1; g.loadArea("overworld");
  return { s, g };
}
const go = (g, a, at = { x: 1, y: 16 }) => { g.rx = a.rx; g.ry = a.ry; Object.assign(g.player, at); g.loadArea("overworld"); return g.enemies.find((e) => e.huntTarget); };
const fell = (g, e) => g.defeatEnemy(Object.assign(e, { hp: 0, dead: true }));

test("the board opens only beyond the thousandth crossing (the Bestiary's deepest-lore gate)", () => {
  assert.equal(HUNTS.reach, RESEARCH.deep.reach); assert.equal(HUNTS.reach, FAR_REALMS.start);
  const { s } = journey({ far: false });
  assert.equal(huntBoardOpen(s), false);
  s.explored[`${FAR_REALMS.start - 1},0`] = true; assert.equal(huntBoardOpen(s), false);
  const g = huntGate(s, "riftLynx"); assert.equal(g.ok, false); assert.equal(g.why, "locked"); assert.equal(g.text, HUNTS.text.locked);
  assert.equal(huntPost(s, "riftLynx", { rx: 0, ry: 0 }).ok, false); assert.equal(s.hunts, undefined, "nothing written before the board opens");
  deep(s); assert.equal(huntBoardOpen(s), true); assert.equal(huntGate(s, "riftLynx").ok, true);
});

test("rank gates live in the table: rank 1 for a creature, a higher rank for a major threat; the sea, elites and one-offs never", () => {
  assert.ok(HUNTS.rank.major > HUNTS.rank.ordinary && HUNTS.rank.ordinary >= 1);
  const { s } = journey({ kills: { riftLynx: 0, lightningGiant: 3 } });
  s.codex.creatures.riftLynx = true;
  assert.equal(huntGate(s, "riftLynx").why, "rank");
  s.codex.kills.riftLynx = 1; assert.equal(researchRank(researchKills(s, "riftLynx"), false), 1); assert.equal(huntGate(s, "riftLynx").ok, true);
  const giant = huntGate(s, "lightningGiant"); assert.equal(giant.major, true); assert.equal(giant.rank, 2); assert.equal(giant.why, "rank"); assert.match(giant.text, /rank 3/);
  s.codex.kills.lightningGiant = 4; assert.equal(huntGate(s, "lightningGiant").ok, true);
  for (const k of HUNTS.major) assert.ok(huntable(k) && WORLD_BEASTS[k], k);
  for (const k of ["lanceeel", "vesperwing", "listener", "stalker", "questingBeast", "morphingBlob", "doomChaser", "mossGrazer", "gateRevenant", "titheWagon", "nonsense"]) assert.equal(huntable(k), false, k);
  for (const k of ["ashling", "riftLynx", "siegeBeetle", "graveLantern", "lumenWraith"]) assert.equal(huntable(k), true, k);
  const list = huntCandidates(s).map((c) => c.kind); assert.deepEqual(list, ["riftLynx", "lightningGiant"], "researched kinds only, ordinary first");
});

test("posting: one hunt at a time, a nearby section the seed and the hunt's index choose, never a town or the Refuge; the compass points at it", () => {
  const { s, g } = journey();
  const r = g.postHunt("riftLynx"); assert.ok(r.ok, r.message);
  const a = activeHunt(s); assert.equal(a.id, "hunt:0"); assert.equal(a.kind, "riftLynx"); assert.equal(a.v, HUNTS.version); assert.deepEqual(a.from, { rx: 2, ry: 1 });
  const d = Math.hypot(a.rx - 2, a.ry - 1); assert.ok(d >= HUNTS.place.min - 1 && d <= HUNTS.place.max + 1, `distance ${d}`);
  assert.ok(huntSiteOk(s, a.rx, a.ry));
  assert.deepEqual(s.guidance.pin, { rx: a.rx, ry: a.ry, name: "Hunt: Rift Lynx" });
  assert.equal(huntGate(s, "lightningGiant").why, "active"); assert.equal(g.postHunt("lightningGiant").ok, false);
  assert.equal(s.hunts.n, 1);
  // the Quests page lists it as a hunt with its pin (menu-journal.ts activeQuests reads activeHunt and huntPin)
  const src = readFileSync(new URL("../src/menu-journal.ts", import.meta.url), "utf8");
  assert.match(src, /activeHunt\(save\);if\(h\)\{const pin=huntPin\(h\);add\(pin\.name,huntDetail/);
});

test("the place is deterministic: the same seed, index and origin give the same section; world generation is untouched", () => {
  const s = deep(freshSave()); s.seed = SEED;
  const t = deep(freshSave()); t.seed = SEED;
  for (let n = 0; n < 20; n++) assert.deepEqual(huntPlace(s, n, { rx: 5, ry: -3 }), huntPlace(t, n, { rx: 5, ry: -3 }));
  const spread = new Set(Array.from({ length: 20 }, (_, n) => JSON.stringify(huntPlace(s, n, { rx: 5, ry: -3 })))); assert.ok(spread.size > 5, "indices spread over the ground");
  const u = deep(freshSave()); u.seed = "OTHER"; assert.notDeepEqual(Array.from({ length: 6 }, (_, n) => huntPlace(u, n, { rx: 5, ry: -3 })), Array.from({ length: 6 }, (_, n) => huntPlace(s, n, { rx: 5, ry: -3 })));
  // a section loads the same with or without a (finished) hunt record: no hunt, no change to what is generated
  const plain = journey(), kept = journey(); kept.s.hunts = { n: 4, active: null, done: { riftLynx: 2 }, cool: {}, recent: [] }; ensureHunts(kept.s);
  for (const j of [plain, kept]) { j.g.rx = 9; j.g.ry = -4; j.g.loadArea("overworld"); }
  const sig = (g) => JSON.stringify(g.enemies.map((e) => [e.id, e.kind, e.maxHp, e.damage, e.x, e.y]));
  assert.equal(sig(kept.g), sig(plain.g)); assert.equal(JSON.stringify(kept.g.map.objects.map((o) => o.id)), JSON.stringify(plain.g.map.objects.map((o) => o.id)));
});

test("calling: the target and its own kind are laid once, on open safe reachable ground, regionally scaled; a major threat is an echo, not the beast", () => {
  const { s, g } = journey(); const r = g.postHunt("riftLynx");
  g.rx = 0; g.ry = 0; g.loadArea("overworld"); assert.equal(g.enemies.some((e) => e.huntOf), false, "nowhere but its section");
  const t = go(g, r.hunt); assert.ok(t, "laid on arrival");
  assert.equal(t.kind, "riftLynx"); assert.equal(t.id, "hunt:0"); assert.ok(t.threatRing != null, "its region taken once"); assert.equal(t.calcineScaled, true);
  const tile = g.map.tiles[Math.round(t.y) * 32 + Math.round(t.x)]; assert.ok(tile && !tile.blocked && !tile.structure && !tile.environment && !tile.buildingId);
  assert.ok(g.openFoot(g.map, 32, t.x, t.y) && !g.hazardFoot(g.map, 32, t.x, t.y));
  assert.ok(g.map.objects.every((o) => Math.hypot(o.x - t.x, o.y - t.y) >= HUNTS.spot.clear), "clear of doors, stairs and chests");
  const escorts = g.enemies.filter((e) => e.huntEscort); assert.ok(escorts.length <= HUNTS.escort.ordinary); assert.ok(escorts.every((e) => e.kind === "riftLynx" && e.threatRing != null));
  assert.ok(Number.isFinite(activeHunt(s).foundAt)); assert.deepEqual(activeHunt(s).at, { x: t.x, y: t.y });
  // laid once: entering again restores rather than adds
  const n = g.enemies.filter((e) => e.huntOf).length; g.snapshotArea?.(); g.loadArea("overworld"); assert.equal(g.enemies.filter((e) => e.huntOf).length, n);
  // never one-shots: a blow takes well under half of a level-appropriate Wayfarer
  const stats = characterStats(s); assert.ok(t.damage < (s.maxHp || stats.maxHp || 60) * .5, `${t.damage} vs ${s.maxHp}`);
  // a major threat
  const m = journey(); m.s.codex.kills.lightningGiant = 4; const before = JSON.stringify(m.s.worldBeasts?.lightningGiant ?? null);
  const rm = m.g.postHunt("lightningGiant"); assert.ok(rm.ok, rm.message); const b = go(m.g, rm.hunt);
  assert.ok(b && b.kind === WORLD_BEASTS.lightningGiant.kind); assert.equal(b.worldBeast, undefined); assert.equal(b.huntBeast, "lightningGiant"); assert.ok(b.threatRing != null);
  assert.equal(m.g.enemies.filter((e) => e.huntOf).length, 1, "a major threat comes alone");
  assert.equal(JSON.stringify(m.s.worldBeasts?.lightningGiant ?? null), before, "the beast's own hunt is untouched");
});

test("rewards: research (the kill and the hunt's bonus), marks and items; nothing once-only, nothing lasting", () => {
  const { s, g } = journey(); const r = g.postHunt("riftLynx"); const t = go(g, r.hunt);
  s.echoes ||= {}; s.echoes.owned ||= {};
  const was = { marks: s.currency, kills: researchKills(s, "riftLynx"), drops: s.dropCounter, aperture: s.perception.aperture, echoes: JSON.stringify(s.echoes.owned), sigils: s.consumables?.crossingSigil || 0, flags: Object.keys(s.worldFlags || {}).length, awarded: Object.keys(s.perception.awarded || {}).length };
  fell(g, t);
  assert.equal(researchKills(s, "riftLynx"), was.kills + 1 + HUNTS.reward.research.ordinary);
  assert.ok(s.currency - was.marks >= HUNTS.reward.marks.ordinary);
  assert.ok(s.dropCounter - was.drops >= HUNTS.reward.drops.ordinary);
  assert.equal(s.perception.aperture, was.aperture, "no Aperture"); assert.equal(Object.keys(s.perception.awarded || {}).length, was.awarded);
  assert.equal(JSON.stringify(s.echoes.owned), was.echoes, "no Echo"); assert.equal(s.consumables?.crossingSigil || 0, was.sigils, "no Sigil");
  assert.equal(Object.keys(s.worldFlags || {}).length, was.flags, "no kill ledger or flag");
  assert.equal(g.defeatNotice.title, "HUNT COMPLETE"); assert.equal(activeHunt(s), null); assert.equal(s.hunts.done.riftLynx, 1); assert.equal(s.guidance.pin, null, "the compass rests");
  // a second hunt of the same kind writes no second journal line
  s.playSeconds = (s.playSeconds || 0) + HUNTS.cooldown.done + 1; const r2 = g.postHunt("riftLynx"); fell(g, go(g, r2.hunt));
  assert.equal(s.narrative.journal.filter((j) => /The hunt for Rift Lynx is done/.test(j.text)).length, 1); assert.equal(s.hunts.done.riftLynx, 2);
  // a major threat keeps its first spoils, bounty, slain count and cooldown its own
  const m = journey(); const wb = JSON.stringify(m.s.worldBeasts?.lightningGiant ?? null), echoes = JSON.stringify(m.s.echoes?.owned || {});
  const rm = m.g.postHunt("lightningGiant"), b = go(m.g, rm.hunt), k0 = researchKills(m.s, "lightningGiant"), c0 = m.s.currency; fell(m.g, b);
  assert.equal(JSON.stringify(m.s.worldBeasts?.lightningGiant ?? null), wb); assert.equal(JSON.stringify(m.s.echoes?.owned || {}), echoes);
  assert.equal(researchKills(m.s, "lightningGiant"), k0 + 1 + HUNTS.reward.research.major);
  const B = WORLD_BEASTS.lightningGiant; assert.ok(m.s.currency - c0 >= Math.round(HUNTS.reward.marks.majorShare * (B.rewardMarks + B.rewardPerLevel * m.s.level)));
  assert.ok(researchGreat("lightningGiant"));
});

test("cooldown: the same creature waits HUNTS.cooldown after a hunt; another creature does not", () => {
  const { s, g } = journey(); fell(g, go(g, g.postHunt("riftLynx").hunt));
  assert.equal(huntGate(s, "riftLynx").why, "cooling"); assert.equal(huntGate(s, "lightningGiant").ok, true);
  s.playSeconds = (s.playSeconds || 0) + HUNTS.cooldown.done - 1; assert.equal(huntGate(s, "riftLynx").why, "cooling");
  s.playSeconds += 2; assert.equal(huntGate(s, "riftLynx").ok, true);
});

test("calling off: its creatures here leave without a reward, the compass rests, the short cooldown starts", () => {
  const { s, g } = journey(); const r = g.postHunt("riftLynx"); go(g, r.hunt);
  const marks = s.currency; assert.ok(g.enemies.some((e) => e.huntOf));
  const c = g.cancelHunt(); assert.ok(c.ok);
  assert.equal(g.enemies.some((e) => e.huntOf), false); assert.equal(s.currency, marks); assert.equal(activeHunt(s), null); assert.equal(s.guidance.pin, null);
  assert.equal(s.hunts.cool.riftLynx, (s.playSeconds || 0) + HUNTS.cooldown.cancel); assert.equal(huntCancel(s).ok, false);
  g.loadArea("overworld"); assert.equal(g.enemies.some((e) => e.huntOf), false, "not laid again");
});

test("exact resume: a wounded target and the hunt come back as they were after a reload", () => {
  const { s, g } = journey(); const r = g.postHunt("riftLynx"); const t = go(g, r.hunt);
  t.hp = Math.round(t.maxHp * .4); t.x += .25; const at = { x: t.x, y: t.y, hp: t.hp, max: t.maxHp, dmg: t.damage };
  const back = new Game(deserializeSave(serializeSave(g.exportSnapshot(5000))), 9000);
  const u = back.enemies.filter((e) => e.huntTarget); assert.equal(u.length, 1, "once");
  assert.deepEqual({ x: u[0].x, y: u[0].y, hp: u[0].hp, max: u[0].maxHp, dmg: u[0].damage }, at);
  assert.deepEqual(activeHunt(back.save), activeHunt(s));
  fell(back, u[0]); assert.equal(back.save.hunts.done.riftLynx, 1);
});

test("migration: additive at schema 14, absent until the first hunt, normalised, unknown fields kept", () => {
  const old = freshSave(); assert.equal(old.hunts, undefined);
  assert.equal(migrateSave(JSON.parse(JSON.stringify(old))).hunts, undefined);
  const raw = JSON.parse(JSON.stringify(old)); raw.hunts = { n: "2", keep: 7, active: { kind: "riftLynx", n: 5, rx: 3, ry: -2, mine: "x", at: { x: 9, y: 9 } }, cool: { riftLynx: 30, bad: "no" }, done: { riftLynx: 3, nope: -1 }, recent: [{ kind: "riftLynx", n: 1, marks: 40 }, null, 5] };
  const m = migrateSave(raw);
  assert.equal(m.version, 14); assert.equal(m.hunts.keep, 7); assert.equal(m.hunts.active.mine, "x"); assert.equal(m.hunts.active.id, "hunt:5"); assert.equal(m.hunts.n, 6, "the next index is past the active hunt");
  assert.deepEqual(m.hunts.cool, { riftLynx: 30 }); assert.deepEqual(m.hunts.done, { riftLynx: 3 }); assert.equal(m.hunts.recent.length, 1);
  const bad = JSON.parse(JSON.stringify(old)); bad.hunts = { active: { kind: 3, rx: "a" } }; assert.equal(migrateSave(bad).hunts.active, null);
  assert.deepEqual(migrateSave(JSON.parse(JSON.stringify(m))).hunts, m.hunts, "idempotent");
});

test("Proving Ground isolation: scratch saves hold no hunts; the board's modules never touch storage or production journeys", () => {
  const fx = createShelterFixture("timber", 0), save = fx.game?.save || fx.save;
  assert.ok(save); assert.equal(save.hunts, undefined); assert.equal(huntBoardOpen(save), false);
  for (const f of ["../src/hunts.ts", "../src/menu-hunts.ts"]) { const src = readFileSync(new URL(f, import.meta.url), "utf8"); assert.doesNotMatch(src, /localStorage|indexedDB|persistence\.ts|proving-ground/, f); }
  const build = readFileSync(new URL("../scripts/build.mjs", import.meta.url), "utf8"), sw = readFileSync(new URL("../sw.js", import.meta.url), "utf8"), pg = readFileSync(new URL("../proving-ground/sw.js", import.meta.url), "utf8");
  for (const mod of ["hunts", "menu-hunts"]) { assert.match(build, new RegExp(`'${mod}'`)); assert.match(sw, new RegExp(`/src/${mod}\\.js\\?v=`)); assert.match(pg, new RegExp(`/src/${mod}\\.js\\?v=`)); }
});

test('a hand-edited active hunt naming no real creature (or an Object key) is dropped, not laid', async () => {
  const { ensureHunts } = await import('../src/hunts.ts');
  const { freshSave } = await import('../src/types.ts');
  for (const kind of ['__proto__', 'constructor', 'toString', 'hasOwnProperty', 'noSuchCreature']) {
    const s = freshSave(); s.hunts = { v: 1, n: 1, active: { n: 0, kind, rx: 3, ry: 4, v: 1 }, cool: {}, done: {}, recent: [] };
    ensureHunts(s); assert.equal(s.hunts.active ?? null, null, kind);
  }
});
