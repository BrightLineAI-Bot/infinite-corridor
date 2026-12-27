// DODGE_GUARD (Tim, 2026-12-27: "It's too stupid to dodge infinitely and also be infinitely invulnerable... a slight cooldown...
// on invulnerability"; src/combat.ts). Dodging stays free to spam: every dodge moves the same and costs the same, but its
// invulnerability is granted only once DODGE_GUARD.recharge s have passed since the last guarded dodge's guard ended. Sooner, the
// dodge is a plain dash (p.dodgeUnguarded) and shots, blows, grabs and statuses land. Integration tests on a full Game.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { freshSave } from '../src/types.ts';
import { snapshotSave, splitSnapshot, assembleSave, validateJourney } from '../src/persistence.ts';
import { Game, PLAYER_CLOCKS, RESUME_PLAYER_CLOCKS, shiftClocks } from '../src/game.ts';
import { DODGE_GUARD, dodge, dodgeGuarded, extendDodgeGuard } from '../src/combat.ts';
import { PLAIN_DASH, shadowDashGhosts } from '../src/brawler-spells.ts';
import { STRIDER_RIG } from '../src/strider-rig.ts';

const DT = 1 / 60, MS = DT * 1000;
const idle = { state: { x: 0, y: 0 }, consume: () => false, held: () => false, reset() {} };
const press = (x: number, y: number, ...presses: string[]) => { const p = new Set(presses); return { state: { x, y }, consume: (a: string) => p.delete(a), held: () => false, reset() {} }; };
function arena(seed = 'DODGE-GUARD') {
  const s: any = freshSave(); s.seed = seed; const g: any = new Game(s, 0);
  g.map = { ...g.map, width: 32, height: 32, exits: null, objects: [], enemySpawns: [], tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'ash', blocked: false })) };
  g.area = 'dungeon'; Object.assign(g.player, { x: 6, y: 10, facing: 'right', hp: 100, stamina: 1000, invulnerableUntil: 0 }); s.maxHp = 100; s.maxStamina = 1000; g.player.maxStamina = 1000;
  g.enemies = []; g.projectiles = []; g.effects = [];
  return g;
}
// Steps the game from t to `until` (ms) with no input; returns the clock reached.
function run(g: any, t: number, until: number) { while (t < until) { t += MS; g.update(DT, idle, t); } return t; }
const shotAt = (g: any) => ({ id: 'shot-' + Math.random(), hostile: true, x: g.player.x + .5, y: g.player.y + .52, dx: -1, dy: 0, speed: 1, life: 2, damage: 7 });

test('DODGE_GUARD: the numbers live in a frozen table, and the rule is the one in combat.ts', () => {
  assert.ok(Object.isFrozen(DODGE_GUARD)); assert.equal(DODGE_GUARD.ms, 420); assert.equal(DODGE_GUARD.recharge, .33);
  const p: any = { stamina: 100, lastMoveVector: { x: 1, y: 0 } };
  const a = dodge(p, 1000, 1, 0); assert.deepEqual([a.ok, a.guarded], [true, true]); assert.equal(p.invulnerableUntil, 1420); assert.equal(p.dodgeGuardReadyAt, 1750); assert.equal(dodgeGuarded(p, 1100), true);
  const b = dodge(p, 1500, 1, 0); assert.deepEqual([b.ok, b.guarded], [true, false], 'within the recharge: a plain dash'); assert.equal(p.dodgeUntil, 1760, 'the same dash'); assert.equal(p.invulnerableUntil, 1420, 'no new i-frames'); assert.equal(dodgeGuarded(p, 1600), false); assert.equal(p.dodgeGuardReadyAt, 1750, 'a plain dash does not push the recharge back');
  assert.equal(p.stamina, 70, 'both cost the same stamina');
  const c = dodge(p, 1750, 1, 0); assert.equal(c.guarded, true, 'recharged: guarded again'); assert.equal(p.dodgeUnguarded, false);
  assert.equal(extendDodgeGuard(p, 2500), true); assert.equal(p.invulnerableUntil, 2500); assert.equal(p.dodgeGuardReadyAt, 2830, 'an extension moves the recharge with it');
  dodge(p, 2600, 1, 0); assert.equal(extendDodgeGuard(p, 3000), false, 'a plain dash is never extended'); assert.equal(p.invulnerableUntil, 2500);
  assert.equal(extendDodgeGuard(p, 3000, true), true, 'forced (the Strider burst) it is guarded'); assert.equal(dodgeGuarded(p, 2700), true);
  assert.equal(dodgeGuarded({ dodgeUntil: 5000 }, 4000), true, 'a player record from before the guard counts as guarded');
});

test('mashing: before, every dodge was covered; now at most 420 ms in 750 ms (56%), and a dodge every 0.75 s or slower is always guarded', () => {
  const cover = (every: number) => { const p: any = { stamina: 1e9, lastMoveVector: { x: 1, y: 0 } }; let guarded = 0, n = 0;
    for (let t = 0; t < 20000; t += every) { const r = dodge(p, t, 1, 0); n++; if (r.guarded) guarded++; }
    return { guarded: guarded / n };
  };
  const timeCovered = (every: number) => { const p: any = { stamina: 1e9, lastMoveVector: { x: 1, y: 0 } }; let on = 0, steps = 0, next = 0;
    for (let t = 0; t < 20000; t += 10) { if (t >= next) { dodge(p, t, 1, 0); next += every; } steps++; if (t < (p.invulnerableUntil || 0)) on++; }
    return on / steps; };
  for (const every of [100, 200, 300]) { const share = timeCovered(every); assert.ok(share <= DODGE_GUARD.ms / (DODGE_GUARD.ms + DODGE_GUARD.recharge * 1000) + .02, `${every} ms mash: ${share}`); assert.ok(share > .3, `still some cover (${share})`); }
  for (const every of [750, 920, 1670]) assert.equal(cover(every).guarded, 1, `${every} ms: every dodge guarded`);
  assert.ok(cover(100).guarded < .15 && cover(300).guarded < .55, 'mashed, most dodges are plain dashes');
});

test('a shot lands during an unguarded dash, and not during a guarded one; the dash itself is unchanged', () => {
  const g = arena(); let t = 1000; g.update(DT, idle, t);
  t += MS; g.update(DT, press(1, 0, 'dodge'), t); const p = g.player; assert.equal(p.dodgeUnguarded, false, 'the first dodge is guarded'); const x0 = p.x;
  g.projectiles = [shotAt(g)]; t += MS; g.update(DT, idle, t); assert.equal(p.hp, 100, 'guarded: the shot passes through');
  t = run(g, t, p.dodgeUntil + 20); const d1 = p.x - x0; g.projectiles = [];
  t = run(g, t, p.invulnerableUntil + 5); assert.ok(t < p.dodgeGuardReadyAt, 'its i-frames are over, the recharge is not');
  // a second dodge at once (within the recharge)
  const hp = p.hp; t += MS; g.update(DT, press(1, 0, 'dodge'), t); assert.equal(p.dodgeUnguarded, true, 'too soon: a plain dash'); assert.ok(t < p.dodgeUntil); const x1 = p.x;
  g.projectiles = [shotAt(g)]; t += MS; g.update(DT, idle, t); assert.ok(p.hp < hp, `the shot lands on the plain dash (${hp} -> ${p.hp})`);
  t = run(g, t, p.dodgeUntil + 20); assert.ok(Math.abs((p.x - x1) - d1) < .2, `the plain dash goes as far (${p.x - x1} vs ${d1})`);
  // after the recharge, guarded again
  t = run(g, t, Math.max(p.invulnerableUntil, p.dodgeGuardReadyAt) + 20); t += MS; g.update(DT, press(1, 0, 'dodge'), t); assert.equal(p.dodgeUnguarded, false, 'recharged: guarded');
  const hp2 = p.hp; g.projectiles = [shotAt(g)]; t += MS; g.update(DT, idle, t); assert.equal(p.hp, hp2, 'guarded again');
});

test('contact: a pack blow, a grab and the statuses refuse only a guarded dodge', () => {
  const g = arena(), p = g.player, src = { id: 'foe', x: p.x + .6, y: p.y, damage: 9 };
  Object.assign(p, { dodgeUntil: 2000, dodgeUnguarded: false, invulnerableUntil: 1420 });
  assert.equal(g.packHurt(src, 9, {}, 1100), false, 'guarded: the blow misses'); assert.equal(p.hp, 100);
  assert.deepEqual(g.layHauntCurses(src, 2, 1100), [], 'guarded: no curse');
  Object.assign(p, { dodgeUnguarded: true, invulnerableUntil: 0 });
  assert.notEqual(g.packHurt(src, 9, {}, 1600), false, 'a plain dash is hit'); assert.ok(p.hp < 100);
  p.invulnerableUntil = 0; assert.ok(g.layHauntCurses(src, 2, 1700).length > 0, 'and cursed');
  // the real game's hooks (pull, grab, poison, ignite, confuse) read the same helper
  const src2 = readFileSync(new URL('../src/game.ts', import.meta.url), 'utf8');
  for (const hook of ['pull(source, step, radius, brink = false)', 'grab(source)', 'push(source, step, radius)', 'spinoHold(source, seconds)', 'apatoLatch(clone)', 'confuse(seconds)', 'ignite(seconds, dps)', 'poison(seconds, dps)']) {
    const line = src2.split('\n').find((l) => l.includes(hook + ' {')) || ''; assert.ok(line.includes('dodgeGuarded(p, now)'), hook); assert.ok(!line.includes('now < (p.dodgeUntil'), hook);
  }
  for (const f of ['astral-worm.ts', 'crown-hooks.ts', 'king-cobra-hooks.ts']) assert.ok(readFileSync(new URL('../src/' + f, import.meta.url), 'utf8').includes('DODGE_GUARD'), f);
});

test('a real foe\'s body blow lands on a plain dash through the game loop', () => {
  const g = arena(), p = g.player; let t = 1000; g.update(DT, idle, t);
  t += MS; g.update(DT, press(0, 1, 'dodge'), t); t = run(g, t, p.invulnerableUntil + 5); // the guarded one, spent
  t += MS; g.update(DT, press(0, 1, 'dodge'), t); assert.equal(p.dodgeUnguarded, true);
  const hp = p.hp; assert.notEqual(g.packHurt({ id: 'x', x: p.x, y: p.y, damage: 6 }, 6, {}, t), false); assert.ok(p.hp < hp);
});

test('a pause shifts the recharge, and a reload mid-dash keeps the plain dash and the recharge exactly', () => {
  assert.ok(PLAYER_CLOCKS.includes('dodgeGuardReadyAt')); assert.ok(RESUME_PLAYER_CLOCKS.includes('dodgeGuardReadyAt'));
  const g = arena(); let t = 1000; g.update(DT, idle, t);
  t += MS; g.update(DT, press(1, 0, 'dodge'), t); t = run(g, t, g.player.invulnerableUntil + 5);
  t += MS; g.update(DT, press(1, 0, 'dodge'), t); const p = g.player; assert.equal(p.dodgeUnguarded, true);
  const ready = p.dodgeGuardReadyAt, left = ready - t; shiftClocks(g, 5000); assert.equal(p.dodgeGuardReadyAt, ready + 5000, 'a pause moves it'); p.dodgeGuardReadyAt = ready; for (const k of PLAYER_CLOCKS) if (k !== 'dodgeGuardReadyAt' && p[k]) p[k] -= 5000;
  // exact resume: save mid-dash and load into a new Game at another clock
  const snap = g.exportSnapshot(t); assert.equal(snap.session.playerRuntime.dodgeUnguarded, true); assert.ok(Math.abs(snap.session.playerRuntime.clocks.dodgeGuardReadyAt - left) < 1e-6);
  const { main, puts } = splitSnapshot(snapshotSave(snap)), v = validateJourney(assembleSave(structuredClone(main), new Map(structuredClone(puts)))); assert.equal(v.health, 'healthy', v.error);
  const h: any = new Game(v.save, 50000); const q = h.player;
  assert.equal(q.dodgeUnguarded, true, 'still a plain dash'); assert.ok(Math.abs(q.dodgeGuardReadyAt - 50000 - left) <= 1, `the recharge resumes (${q.dodgeGuardReadyAt - 50000} vs ${left})`);
  assert.ok(Math.abs((q.dodgeUntil - 50000) - (p.dodgeUntil - t)) <= 1, 'the dash resumes'); assert.equal(dodgeGuarded(q, 50001), false);
  assert.deepEqual([snap.position.x, snap.position.y], [p.x, p.y], 'saved where she is mid-dash (the synthetic arena floor is not reloaded, so the loaded spot is the real floor\'s)');
  // death clears it
  h.player.hp = 0; h.recoverFromDeath(50020); assert.equal(h.player.dodgeGuardReadyAt, 0, 'death clears the recharge'); assert.equal(h.player.dodgeUntil, 0);
});

test('the cue: a plain dash leaves dimmer afterimages (both views share shadowDashGhosts), at PLAIN_DASH.alpha', () => {
  assert.ok(PLAIN_DASH.alpha > 0 && PLAIN_DASH.alpha < 1);
  const ghosts = (g: any) => { const out = new Float64Array(24), n = shadowDashGhosts(g, out); let a = 0; for (let i = 0; i < n; i++) a = Math.max(a, out[i * 3 + 2]); return a; };
  const g = arena(); let t = 1000; g.update(DT, idle, t);
  t += MS; g.update(DT, press(1, 0, 'dodge'), t); for (let i = 0; i < 6; i++) { t += MS; g.update(DT, idle, t); } const guarded = ghosts(g);
  t = run(g, t, g.player.invulnerableUntil + 5); t += MS; g.update(DT, press(1, 0, 'dodge'), t); for (let i = 0; i < 6; i++) { t += MS; g.update(DT, idle, t); } const plain = ghosts(g);
  assert.ok(guarded > 0, 'a guarded dodge draws its trail'); assert.ok(Math.abs(plain - guarded * PLAIN_DASH.alpha) < 1e-6, `dimmer (${plain} vs ${guarded})`);
  g.presentation = { ...(g.presentation || {}), reduceMotion: true }; assert.equal(ghosts(g), 0, 'reduced motion: no trail (the standard view\'s single ghost dims instead)');
  assert.ok(readFileSync(new URL('../src/renderer.ts', import.meta.url), 'utf8').includes('PLAIN_DASH.alpha'));
});

test('variants: the Strider burst is always guarded; Eel\'s Phase lengthens only a guarded dodge; the submersible dives only guarded', () => {
  const p: any = { stamina: 1e9, lastMoveVector: { x: 1, y: 0 } };
  dodge(p, 0, 1, 0); dodge(p, 300, 1, 0); assert.equal(p.dodgeUnguarded, true); extendDodgeGuard(p, 300 + STRIDER_RIG.dodge.burstIframes, true); assert.equal(p.invulnerableUntil, 300 + STRIDER_RIG.dodge.burstIframes);
  const src = (f: string) => readFileSync(new URL('../src/' + f, import.meta.url), 'utf8');
  assert.ok(src('strider-rig.ts').includes('game.extendDodgeGuard(now + D.burstIframes, true)'));
  assert.ok(src('echoes.ts').includes('game.extendDodgeGuard((p.dodgeUntil || now) + 250)'));
  assert.ok(src('game.ts').includes('submersible(this.save) && extendDodgeGuard(p, now + BOAT.sub.dive * 1000)'));
  assert.ok(src('game.ts').includes('dodging: dodgeGuarded(p, now) || now < (this.subDiveUntil || 0)'), 'the open sea\'s waves');
});
