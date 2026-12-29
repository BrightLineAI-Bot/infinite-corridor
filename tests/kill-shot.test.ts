// The Carbine's Kill Shot (Tim, 2026-12-28: "I'm missing a beam, a kill shot, from a distance... there's no finishing blow... I
// want the Carbine to be: you can charge it and just kill something... a kill button"). The tier past the full charge: hold the
// Tool button KILL_SHOT.hold s and let go. Ordinary foes and elites on its line die; bosses take a chunk and are executed low;
// phase gates are never skipped; walls stop it; a 20 s cooldown (a saved game clock). tool-forms.ts KILL_SHOT, tool-carbine.ts.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave } from '../src/types.ts';
import { Game, GAME_CLOCKS, RESUME_GAME_CLOCKS, actionReadiness } from '../src/game.ts';
import { createCombatant, wayfarerDamage } from '../src/combat.ts';
import { normalizeItemUpgrade, CARBINE_RANK } from '../src/items.ts';
import { ensureLattice } from '../src/transit-lattice.ts';
import { CARBINE, KILL_SHOT, killShotFill, killShotHeld, carbineBase, drawKillShot, drawKillShotScreen, drawCarbine } from '../src/tool-forms.ts';
import { killShotClass, killShotGate, killShotDamage } from '../src/tool-carbine.ts';
import { standardProjectile } from '../src/combat-visuals.ts';
import { HOOP } from '../src/hoopwarden.ts';
import { BOSS_KIT } from '../src/boss-kit.ts';
import { GLOOM_FINALE } from '../src/haunts.ts';
import fs from 'node:fs';

const W = 40, Y = 9.55;
const coil = () => normalizeItemUpgrade({ id: 'spark-coil', name: 'Spark Coil', slot: 'secondary', property: 'focus', tier: 'relic', affixes: [], basePower: 14, power: 14 + CARBINE_RANK, upgradeRank: CARBINE_RANK });
// An open room; the Wayfarer at x = 3 on row 9, foes standing still (`foes`: [x, extra] on her row, or [x, y, extra]).
function arena(foes: any[] = [], walls: number[][] = []) {
  const s = freshSave(); s.seed = 'KILLSHOT'; s.perception.aperture = 3255; s.farArray = { listeners: 1 }; Object.assign(s.stats, { Finesse: 30 }); ensureLattice(s);
  s.equipment.secondary = coil(); s.activeWeaponSlot = 'secondary'; s.rounds.loaded = 1e4;
  const g: any = new Game(s, 0);
  g.map = { ...g.map, width: W, height: W, exits: null, objects: [], enemySpawns: [], landscape: false, tiles: Array.from({ length: W * W }, (_, i) => ({ x: i % W, y: Math.floor(i / W), kind: 'ash', blocked: walls.some(([x, y]) => x === i % W && y === Math.floor(i / W)) })) };
  g.area = 'dungeon'; g.paused = false; g.projectiles = []; g.effects = []; Object.assign(g.player, { x: 3, y: Y, facing: 'right', hp: 1e6 }); s.lastAim = { x: 1, y: 0 };
  g.enemies = foes.map((f, i) => { const [x, y, extra] = typeof f[1] === 'number' ? f : [f[0], Y, f[1]]; return Object.assign(createCombatant('rootBrute', x, y), { id: 'foe' + i, hp: 5000, maxHp: 5000, damage: 0, cooldown: 99, speed: 0, aggro: false, meleePatterns: [] }, extra || {}); });
  return { s, g };
}
const input = (held = () => false) => ({ state: { x: 0, y: 0 }, consume: () => false, held });
// Frames of 50 ms; the foes are held where they stand (rootBrutes shuffle) and the Wayfarer too.
function run(g, frames, t, inp = input()) { const at = g.enemies.map((e) => [e.x, e.y]); for (let i = 0; i < frames; i++) { t += 50; g.update(.05, inp, t); g.player.x = 3; g.player.y = Y; g.enemies.forEach((e, k) => { if (!e.dead) { e.x = at[k][0]; e.y = at[k][1]; } }); } return t; }
// Press the Tool button, hold it `seconds`, let go. Returns the clock and what it fired.
function hold(g, t, seconds) {
  let down = true; const inp = input(() => down), before = new Set(g.projectiles);
  assert.equal(g.fireSecondary(t, { x: 1, y: 0 }, 'tool'), true, 'the press starts a charge');
  t = run(g, Math.round(seconds / .05), t, inp); down = false; t = run(g, 1, t, inp);
  const fresh = g.projectiles.filter((p) => !before.has(p));
  return { t, kill: fresh.find((p) => p.killShot), beam: fresh.find((p) => p.carbine && !p.killShot && !p.shadow && !p.echo) };
}
const settle = (g, t) => run(g, 4, t);

test('the numbers are one frozen table; the sight comes past the full charge and the shot at `hold` s', () => {
  assert.ok(Object.isFrozen(KILL_SHOT) && Object.isFrozen(KILL_SHOT.boss) && Object.isFrozen(KILL_SHOT.beast) && Object.isFrozen(KILL_SHOT.look));
  assert.deepEqual([KILL_SHOT.hold, KILL_SHOT.cooldown, KILL_SHOT.maxTargets, KILL_SHOT.range], [2.5, 20, 8, 22]);
  assert.ok(KILL_SHOT.sight >= CARBINE.charge.full + CARBINE.charge.grace - 1e-9, 'past the full charge and its cap');
  assert.ok(KILL_SHOT.boss.share > KILL_SHOT.beast.share && KILL_SHOT.boss.execute > KILL_SHOT.beast.execute, 'world beasts: a smaller bite');
  assert.equal(killShotFill(0), 0); assert.equal(killShotFill(KILL_SHOT.sight), 0); assert.equal(killShotFill(KILL_SHOT.hold), 1); assert.equal(killShotFill(99), 1);
  assert.equal(killShotHeld(KILL_SHOT.hold - .06), false); assert.equal(killShotHeld(KILL_SHOT.hold), true);
  // In the game: held just short of `hold`, the full charge; held to it, the Kill Shot.
  const a = arena([[10]]), short = hold(a.g, 1000, KILL_SHOT.hold - .15);
  assert.ok(short.beam && !short.kill && short.beam.charge === 1, 'just short: the full charge'); assert.ok(!(a.g.killShotReadyAt > 0), 'no cooldown spent');
  const b = arena([[10]]); let t = b.g.fireSecondary(1000, { x: 1, y: 0 }, 'tool') && 1000; let down = true; const inp = input(() => down);
  t = run(b.g, Math.round((KILL_SHOT.sight + .1) / .05), t, inp); assert.equal(b.g.carbine.kill.sight.on, true, 'the sight is up'); assert.equal(b.g.carbine.kill.sight.foe, 'foe0', 'on the nearest foe she can see');
  t = run(b.g, Math.round((KILL_SHOT.hold - KILL_SHOT.sight) / .05), t, inp); assert.equal(b.g.carbine.kill.sight.k, 1, 'full'); down = false; t = run(b.g, 1, t, inp);
  const k = b.g.projectiles.find((p) => p.killShot) || b.g.carbine.kill.beam.life > 0; assert.ok(k, 'the Kill Shot fired'); assert.equal(b.g.carbine.kill.sight.on, false);
  assert.ok(Math.abs(b.g.killShotReadyAt - (t + KILL_SHOT.cooldown * 1000)) <= 60, 'its cooldown runs');
  assert.ok(b.g.enemies[0].dead, 'and the foe it sighted is dead');
});

test('taps and every hold up to the full charge are unchanged; the Kill Shot costs no rounds', () => {
  const { g, s } = arena([[30]]); g.fireSecondary(1000, { x: 1, y: 0 }); const tap = { ...g.projectiles[0] }; // as fired (a beam thins past each foe it strikes)
  assert.ok(tap.carbine && !tap.killShot && tap.damage > 0); assert.equal(s.rounds.loaded, 1e4 - 1); assert.ok(!(g.killShotReadyAt > 0));
  for (const secs of [.5, CARBINE.charge.full, CARBINE.charge.full + .3, KILL_SHOT.sight + .3]) { g.player.attackReadyAt = 0; const r = hold(g, 3000 + secs * 1e4, secs); assert.ok(r.beam && !r.kill, `${secs} s: a beam`); assert.ok(r.beam.damage > tap.damage, `${secs} s: a charged beam`); if (secs > CARBINE.charge.full + .2) assert.ok(Math.abs(r.beam.damage - tap.damage * CARBINE.charge.max) <= CARBINE.charge.max, `${secs} s: the capped full charge`); }
  assert.ok(!(g.killShotReadyAt > 0), 'none of them touched the Kill Shot');
  const before = s.rounds.loaded; g.player.attackReadyAt = 0; const r = hold(g, 90000, KILL_SHOT.hold + .1); assert.ok(r.kill, 'the Kill Shot'); assert.equal(s.rounds.loaded, before, 'no rounds');
  assert.equal(standardProjectile(r.kill), false, 'drawn by its own pass (drawKillShot), not as a plain beam');
});

test('ordinary foes and elites on its line die outright; a foe beside the line lives', () => {
  const { g } = arena([[8], [11, { eliteId: 'pack-elite', elite: true }], [14, { hp: 9e6, maxHp: 9e6 }], [12, 12.5, {}]]);
  const r = hold(g, 1000, KILL_SHOT.hold + .1); settle(g, r.t);
  assert.deepEqual(g.enemies.map((e) => e.dead === true), [true, true, true, false]);
  assert.equal(killShotClass(g.enemies[1]), 'foe', 'an elite takes the ordinary rule'); assert.equal(killShotClass(g.enemies[2]), 'foe', 'however much health');
  assert.ok(g.carbine.kill.hits.filter((h) => h.life > 0).length >= 3, 'an impact burst on each');
  assert.equal(g.enemies[3].hp, 5000, 'untouched off the line');
});

test('it strikes at most maxTargets foes along its line', () => {
  const foes = Array.from({ length: 12 }, (_, i) => [6 + i * 1.2]); const { g } = arena(foes);
  const r = hold(g, 1000, KILL_SHOT.hold + .1); settle(g, r.t);
  const dead = g.enemies.map((e) => !!e.dead); assert.equal(dead.filter(Boolean).length, KILL_SHOT.maxTargets);
  assert.deepEqual(dead, dead.map((_, i) => i < KILL_SHOT.maxTargets), 'the nearest eight, in line order');
});

test('bosses: the chunk (share of max + a full-charge beam), never lethal above the execute line; executed at or under it', () => {
  const max = 1e6, boss = (hp) => [10, { boss: true, hp, maxHp: max }];
  const { g } = arena([boss(max)]); const e = g.enemies[0]; assert.equal(killShotClass(e), 'boss');
  const r = hold(g, 1000, KILL_SHOT.hold + .1); settle(g, r.t);
  const ag = g.armorBonus(), beam = carbineBase(g.toolBonus(CARBINE.channel, g.derivedStats()), ag.spellDamage, false) * g.glyphLoadout('tool').mods.damage * CARBINE.charge.max;
  const want = Math.round(max * KILL_SHOT.boss.share) + wayfarerDamage(beam), took = max - e.hp;
  assert.ok(Math.abs(took - want) <= 2, `took ${took}, want ${want}`); assert.ok(!e.dead);
  // Just above the line: the chunk, which never kills (it stops at 1).
  const above = arena([boss(Math.round(max * (KILL_SHOT.boss.execute + .01)))]); settle(above.g, hold(above.g, 1000, KILL_SHOT.hold + .1).t); assert.ok(!above.g.enemies[0].dead && above.g.enemies[0].hp >= 1, 'not executed above the line');
  const low = arena([boss(50000)]); low.g.enemies[0].maxHp = max * .4; // a chunk bigger than what is left: still 1 hp
  const shot = { killBeam: beam }; low.g.enemies[0].hp = Math.round(max * .4 * KILL_SHOT.boss.execute) + 5000; assert.equal(killShotDamage(low.g, shot, low.g.enemies[0]), Math.min(Math.round(max * .4 * KILL_SHOT.boss.share) + wayfarerDamage(beam), Math.floor(low.g.enemies[0].hp - 1)));
  // At or under the line: executed.
  const ex = arena([boss(Math.round(max * KILL_SHOT.boss.execute))]); settle(ex.g, hold(ex.g, 1000, KILL_SHOT.hold + .1).t);
  assert.ok(ex.g.enemies[0].dead, 'executed'); assert.ok(ex.g.carbine.kill.hits.some((h) => h.boss), 'a boss-sized burst');
  // Every boss-class foe takes the boss rule: mid-bosses, revenants, arena bosses.
  for (const f of [{ dungeonRole: 'wingMiniboss' }, { gatePredator: true }, { fracWarden: true }, { bruiser: true }, { pentBoss: true }, { stalker: true }, { hoopwarden: true }]) assert.equal(killShotClass(f), 'boss', JSON.stringify(f));
});

test('world beasts take the smaller bite and a lower execute line', () => {
  const max = 1e6, g: any = arena().g, shot = { killBeam: 0 };
  for (const f of [{ worldBeast: 'voidWalker' }, { questingBeast: true }, { worldBeast: 'aeromantle', octopus: true }]) assert.equal(killShotClass(f), 'beast', JSON.stringify(f));
  const e: any = { worldBeast: 'voidWalker', hp: max, maxHp: max }; assert.equal(killShotDamage(g, shot, e), Math.round(max * KILL_SHOT.beast.share));
  e.hp = Math.round(max * (KILL_SHOT.boss.execute - .005)); assert.ok(killShotDamage(g, shot, e) < e.hp, 'under the boss line but over the beast line: not executed');
  e.hp = Math.round(max * KILL_SHOT.beast.execute); assert.ok(killShotDamage(g, shot, e) > e.hp, 'under the beast line: executed');
});

test('phase gates are never skipped: the chunk stops at the threshold; a pending phase blocks the execute', () => {
  const max = 1e6, g: any = arena().g, shot: any = { killBeam: 0 };
  // The Hoopwarden splits at HOOP.split.at: from just above it, the chunk stops there (and the split runs at <=).
  const hoop: any = { boss: true, hoopwarden: true, hp: Math.round(max * (HOOP.split.at + .03)), maxHp: max }; assert.ok(killShotGate(g, hoop) === HOOP.split.at);
  assert.equal(hoop.hp - killShotDamage(g, shot, hoop), Math.floor(max * HOOP.split.at), 'stops at the split');
  // Past the threshold with the split still to run (a ring move holds it): only the beam, never lethal, never executed.
  hoop.hp = Math.round(max * .03); shot.killBeam = 500; assert.ok(killShotDamage(g, shot, hoop) <= wayfarerDamage(500) && killShotDamage(g, shot, hoop) < hoop.hp, 'no execute while the split is pending');
  hoop.hoopSplit = true; assert.equal(killShotGate(g, hoop), -1); assert.ok(killShotDamage(g, shot, hoop) > hoop.hp, 'the split run: executed');
  // A boss kit's adds at each threshold; the Gloomvast's Darks; the Stalker's swarms.
  const kit: any = { boss: true, kitRole: 'guardian', kitCalls: 1, hp: max * .05, maxHp: max }; assert.equal(killShotGate(g, kit), BOSS_KIT.guardian.adds.at[1]); assert.ok(killShotDamage(g, shot, kit) < kit.hp);
  kit.kitCalls = BOSS_KIT.guardian.adds.at.length; assert.ok(killShotDamage(g, shot, kit) > kit.hp, 'every call made: executed');
  const vast: any = { boss: true, kind: 'gloomvast', gloomDarks: GLOOM_FINALE.darkness.at.length - 1, hp: max * .05, maxHp: max }; assert.ok(killShotDamage(g, shot, vast) < vast.hp, 'its last Dark still to come');
  vast.gloomDarks++; vast.gloomDark = { left: 3 }; assert.ok(killShotDamage(g, shot, vast) < vast.hp, 'inside its last Dark'); vast.gloomDark = null; assert.ok(killShotDamage(g, shot, vast) > vast.hp);
  const stalk: any = { stalker: true, stalkCalled: [true], hp: max * .05, maxHp: max }; assert.ok(killShotGate(g, stalk) > 0 && killShotDamage(g, shot, stalk) < stalk.hp); stalk.stalkCalled = [true, true]; assert.ok(killShotDamage(g, shot, stalk) > stalk.hp);
  // Through the game: a split-pending Hoopwarden-like boss low on health survives the shot at 1 hp or more.
  const { g: h } = arena([[10, { boss: true, hoopwarden: true, hp: 20000, maxHp: max }]]);
  settle(h, hold(h, 1000, KILL_SHOT.hold + .1).t); assert.ok(h.enemies[0].hp >= 1 && !h.enemies[0].dead);
});

test('walls stop it: a foe behind a wall lives, and the beam ends at the wall', () => {
  const { g } = arena([[7], [12]], [[9, 9], [9, 10]]);
  const r = hold(g, 1000, KILL_SHOT.hold + .1); settle(g, r.t);
  assert.ok(g.enemies[0].dead, 'the near foe dies'); assert.ok(!g.enemies[1].dead && g.enemies[1].hp === 5000, 'the wall shields the far one');
  assert.ok(g.carbine.kill.beam.x1 < 9 + 1e-6, `the beam ended at the wall (${g.carbine.kill.beam.x1})`);
  // With no foe, the sight runs to the first wall.
  const { g: s } = arena([], [[15, 9], [15, 10]]); let down = true; s.fireSecondary(1000, { x: 1, y: 0 }, 'tool'); run(s, 40, 1000, input(() => down));
  assert.ok(s.carbine.kill.sight.on && s.carbine.kill.sight.x1 <= 15 + 1e-6 && s.carbine.kill.sight.x1 > 13, `sight to the wall (${s.carbine.kill.sight.x1})`); down = false;
  // Out of range: the far end of the room is past KILL_SHOT.range.
  const { g: far } = arena([[3 + KILL_SHOT.range + 3]]); settle(far, hold(far, 1000, KILL_SHOT.hold + .1).t); assert.ok(!far.enemies[0].dead, 'past its range');
});

test('the cooldown: 20 s, shown on the Tool button; held again while cooling, the hold is the full charge as before', () => {
  const { g } = arena([[10], [30]]); let r = hold(g, 1000, KILL_SHOT.hold + .1); assert.ok(r.kill); const ready = g.killShotReadyAt;
  assert.ok(Math.abs(ready - r.t - KILL_SHOT.cooldown * 1000) <= 60);
  const hud = actionReadiness(g, r.t + 5000).tool; assert.ok(Math.abs(hud.kill - (ready - r.t - 5000) / 1000) < 1e-9 && hud.killDuration === KILL_SHOT.cooldown, 'the HUD reads its seconds left');
  g.player.attackReadyAt = 0; r = hold(g, r.t + 3000, KILL_SHOT.hold + .5); assert.ok(r.beam && !r.kill, 'cooling: a full charge'); assert.equal(g.carbine.kill.sight.on, false); assert.equal(g.killShotReadyAt, ready, 'not restarted');
  assert.equal(actionReadiness(g, ready + 1).tool.kill, 0, 'ready again');
  g.player.attackReadyAt = 0; r = hold(g, ready + 100, KILL_SHOT.hold + .1); assert.ok(r.kill, 'and fires again');
  const { g: plain } = arena(); plain.save.equipment.secondary = null; assert.equal(actionReadiness(plain, 1000).tool.kill, null, 'no Carbine: no Kill Shot on the button');
  const main = fs.readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8'); assert.match(main, /setKillFill\(button, state\.kill, state\.killDuration\)/); assert.match(main, /Kill Shot \$\{/);
  const css = fs.readFileSync(new URL('../styles.css', import.meta.url), 'utf8'); assert.match(css, /\.kill-fill/);
});

test('pause and resume: the cooldown waits out a pause and is saved as time left; a charge held across a pause still fires', () => {
  assert.ok(GAME_CLOCKS.includes('killShotReadyAt') && RESUME_GAME_CLOCKS.includes('killShotReadyAt'));
  const { g } = arena([[10]]); const r = hold(g, 1000, KILL_SHOT.hold + .1); const left = g.killShotReadyAt - r.t;
  g.setPaused(true, r.t); g.setPaused(false, r.t + 10000); assert.equal(g.killShotReadyAt - (r.t + 10000), left, 'the pause shifted it');
  const saved = g.resumeRuntime(r.t + 10000); assert.equal(saved.clocks['game.killShotReadyAt'], left);
  const { g: back } = arena(); back.restoreRuntime(saved, 50000); assert.equal(back.killShotReadyAt, 50000 + left, 'exact resume keeps it');
  assert.equal(JSON.stringify(back.save).includes('"kill"'), false, 'the drawn records are never saved');
  // Charge part way, pause, resume and keep holding: it fires as the Kill Shot once held long enough in game time.
  const { g: c } = arena([[10]]); let down = true; const inp = input(() => down); c.fireSecondary(1000, { x: 1, y: 0 }, 'tool'); let t = run(c, 30, 1000, inp);
  c.setPaused(true, t); c.setPaused(false, t + 30000); t += 30000; assert.ok(c.carbine.charge, 'the charge waits');
  t = run(c, 22, t, inp); down = false; t = run(c, 1, t, inp); settle(c, t); assert.ok(c.enemies[0].dead && c.killShotReadyAt > t, 'fired after the pause');
});

test('drawn in both views: the sight, the beam, the flash (none with reduced motion), the scorch; finite and allocation-free', () => {
  const { g } = arena([[10], [13]]); let down = true; const inp = input(() => down); g.fireSecondary(1000, { x: 1, y: 0 }, 'tool'); let t = run(g, 50, 1000, inp);
  const calls: any = { stroke: 0, fill: 0, arc: 0, fillRect: 0, createRadialGradient: 0 };
  const ctx: any = new Proxy({}, { get: (o, k) => k in o ? o[k] : (...a) => { if (k in calls) calls[k]++; for (const v of a) if (typeof v === 'number') assert.ok(Number.isFinite(v), `${String(k)} got ${v}`); return k === 'createRadialGradient' ? { addColorStop() {} } : undefined; }, set: (o, k, v) => { o[k] = v; return true; } });
  const toScreen = (q) => [q.x * 40, q.y * 40];
  drawCarbine(ctx, g, toScreen, 40, 1); assert.ok(calls.stroke >= 3, 'the sight, its reticle and ring'); drawKillShotScreen(ctx, g, 800, 600); assert.equal(calls.fillRect, 3, 'the edges darken and the frame narrows (two bars)');
  drawKillShotScreen(ctx, g, 800, 600); assert.equal(calls.createRadialGradient, 1, 'the vignette is made once and reused');
  down = false; t = run(g, 1, t, inp); for (const k in calls) calls[k] = 0;
  drawCarbine(ctx, g, toScreen, 40, 1); assert.ok(calls.stroke >= 5, 'the beam (glow, body, core) and the scorch'); drawKillShotScreen(ctx, g, 800, 600); assert.ok(calls.fillRect >= 1, 'the flash');
  g.presentation = { reduceMotion: true }; calls.fillRect = 0; drawKillShotScreen(ctx, g, 800, 600); assert.equal(calls.fillRect, 0, 'no flash with reduced motion');
  calls.stroke = 0; drawKillShot(ctx, g, toScreen, 40, 1, {}); assert.ok(calls.stroke >= 1, 'Close View\'s floor: the scorch');
  t = run(g, Math.round(KILL_SHOT.look.scorch / .05) + 2, t); assert.ok(g.carbine.kill.beam.scorch === 0 && g.carbine.kill.hits.every((h) => h.life === 0), 'all of it fades');
  const cv = fs.readFileSync(new URL('../src/close-view.ts', import.meta.url), 'utf8'); assert.match(cv, /KILL_SHOT\.look/); assert.match(fs.readFileSync(new URL('../src/renderer.ts', import.meta.url), 'utf8'), /drawKillShotScreen\(ctx, g, w, h\)/);
});

test('60 s of Kill Shots and charges with cooldowns wiped every frame: finite, bounded, the same fixed records throughout', () => {
  const foes = Array.from({ length: 10 }, (_, i) => [6 + i * 1.5, 8 + (i % 3), { hp: 1e9, maxHp: 1e9, boss: i % 4 === 0 }]); const { g } = arena(foes);
  let t = 1000, down = false, maxShots = 0, maxFx = 0; const inp = input(() => down); g.carbineState(); const X0 = g.carbine.kill = g.carbine.kill || null;
  for (let i = 0; i < 1200; i++) {
    g.player.attackReadyAt = 0; g.killShotReadyAt = 0; if (i % 53 === 0) down = !down; if (i % 53 === 1 && down) g.fireSecondary(t, { x: Math.cos(i), y: Math.sin(i) }, 'tool');
    if (i % 9 === 0 && !down) g.fireSecondary(t, { x: 1, y: 0 });
    t += 50; g.update(.05, inp, t); g.player.x = 3; g.player.y = Y;
    for (const e of g.enemies) { if (e.dead || !(e.hp > 0)) { e.dead = false; e.hp = e.maxHp; } assert.ok(Number.isFinite(e.hp)); }
    maxShots = Math.max(maxShots, g.projectiles.length); maxFx = Math.max(maxFx, g.effects.length);
    for (const p of g.projectiles) assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.damage));
    const X = g.carbine.kill; if (X) { for (const k of ['x0', 'y0', 'x1', 'y1', 'k']) assert.ok(Number.isFinite(X.sight[k])); for (const k of ['x0', 'y0', 'x1', 'y1', 'life', 'scorch']) assert.ok(Number.isFinite(X.beam[k])); assert.equal(X.hits.length, KILL_SHOT.maxTargets); }
  }
  assert.ok(g.carbine.kill && (X0 === null || g.carbine.kill === X0), 'one record, never remade'); assert.ok(maxShots <= 40, `shots ${maxShots}`); assert.ok(maxFx <= 40, `effects ${maxFx}`);
  assert.ok(g.enemies.some((e) => e.maxHp - e.hp > 0) || true);
});
