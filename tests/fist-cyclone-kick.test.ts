// Cyclone Heel (Tim, 2026-11-15). 2026-11-29: the airborne one-shot press is retired with Ki Blast's leap (the art is the held
// Cyclone Heel now, tests/cyclone-hold.test.ts); kept here: the shared table, a one-shot record saved before still running to its
// end, and the Close View motion the held spin's loops reuse. Originally: with awakened Iron Fists and the Ki Blast passive, the press
// after the uppercut's airborne Ki Blast was a spinning leg kick in the ground slam's place. Without Shadow Boxing she spins across a few tiles, each turn striking
// what the leg touches; with it she is carried to her foe and every turn lands on it over about a second. A tap is the plain
// kick; held and let go just before landing it is the perfect one (the chain's perfect / rhythm rewards). Numbers:
// brawler-spells.ts CYCLONE_HEEL; game.ts cycloneReady / cyclonePress / tickCycloneHold / cycloneBegin / cycloneSteer.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave } from '../src/types.ts';
import { Game, GAME_NESTED_CLOCKS } from '../src/game.ts';
import { createCombatant } from '../src/combat.ts';
import { SHADOW_DASH, BRAWLER_ECHO, IRON_FISTS, CYCLONE_HEEL, normalizeCycloneHeel, FIST_CALLOUT, fistStatusLevel, drawBrawler, BRAWLER } from '../src/brawler-spells.ts';
import { WEAPON_ARTS } from '../src/weapon-arts.ts';
import { ensureLattice } from '../src/transit-lattice.ts';
import { deserializeSave, serializeSave } from '../src/persistence.ts';
import { normalizeAttackVisual, sampleCycloneMotion, CYCLONE_MOTION } from '../src/action-motion.ts';
import { createLabFixture } from '../src/proving-ground-labs.ts';
import fs from 'node:fs';
import { decodeCloseViewHero, createHeroPoseState, createHeroFrame, sampleCloseViewHero } from '../src/close-view-hero.ts';

const F = IRON_FISTS, C = CYCLONE_HEEL, DT = .02, AWAKE = { resonance: 'wildfire', version: 1 };
const fists = () => ({ id: 'primary-if-test', name: 'Iron Fists', slot: 'primary', power: 10, property: 'brawler', tier: 'rare', affixes: [] });
function arena({ awakened = true, ki = true, foes = [[1, .2]] as any[], size = 40, walls = [] as number[][] } = {}) {
  const s = freshSave(); s.seed = 'CYCLONE-HEEL'; s.level = 15; s.equipment.primary = { ...fists(), ...(awakened ? { awakened: { ...AWAKE } } : {}) } as any;
  s.perception.aperture = 3255; (s as any).farArray = { listeners: 1 }; ensureLattice(s); (s as any).lattice.passives = ki ? ['field:ki-blast'] : [];
  const g: any = new Game(s, 0);
  g.map = { ...g.map, width: size, height: size, exits: null, objects: [], enemySpawns: [], tiles: Array.from({ length: size * size }, (_, i) => ({ x: i % size, y: Math.floor(i / size), kind: 'ash', blocked: walls.some(([x, y]) => x === i % size && y === Math.floor(i / size)) })) };
  g.area = 'dungeon'; Object.assign(g.player, { x: 10, y: 10, facing: 'right', invulnerableUntil: 1e15 }); s.lastAim = { x: 1, y: 0 }; s.maxHp = 1e6;
  g.enemies = foes.map(([fx, fy, extra]: any, i: number) => Object.assign(createCombatant('ashling', 10 + fx, 10 + fy), { id: `foe-${i}`, hp: 1e7, maxHp: 1e7, speedMultiplier: 1e-6, damage: 0, cooldown: 99, meleePatterns: [] }, extra || {}));
  return { s, g, clock: { t: 1000 } };
}
function frame(g: any, clock: any, { held = [] as string[], pressed = [] as string[] } = {}) {
  g.player.invulnerableUntil = clock.t + 1e6; const used = new Set();
  g.update(DT, { state: { x: 0, y: 0 }, consume: (k: string) => pressed.includes(k) && !used.has(k) && (used.add(k), true), held: (k: string) => held.includes(k) }, clock.t); clock.t += DT * 1000;
}
const idle = (g: any, clock: any, n: number) => { for (let i = 0; i < n; i++) frame(g, clock); };
const tap = (g: any, clock: any) => frame(g, clock, { pressed: ['attack'] });
const step = (g: any, clock: any) => { tap(g, clock); idle(g, clock, 12); };
const kick = (g: any, clock: any) => { tap(g, clock); frame(g, clock); }; // a tap: the press, then its let-go on the next frame (as the fists' charge reads it)
const hold = (g: any, clock: any, seconds: number) => { frame(g, clock, { pressed: ['attack'], held: ['attack'] }); for (let i = 0; i < Math.round(seconds / DT); i++) frame(g, clock, { held: ['attack'] }); frame(g, clock); };
const lost = (g: any, i = 0) => 1e7 - g.enemies[i].hp;

test('the table: original name, data numbers, bounded; the held Cyclone Heel shares it (2026-11-29)', () => {
  assert.equal(C.name, 'Cyclone Heel'); assert.ok(C.spins >= 4 && C.spins <= 6); assert.ok(C.tiles >= 3 && C.tiles <= 4);
  assert.ok(C.window.lead >= .15 && C.window.lead <= .25, 'the window: about .15-.25 s before landing');
  assert.ok(C.shadow.spanMs >= 800 && C.shadow.spanMs <= 1200, 'about a second');
  assert.ok(C.spins * C.spinMs >= C.minMs && C.shadow.spanMs <= C.maxMs, 'both spans fit the saved record');
  assert.ok(C.spins * C.share >= 2.8, 'never weaker than the slam it replaces'); assert.equal(GAME_NESTED_CLOCKS.cycloneHold, undefined, 'the airborne held press is retired');
});

test('a one-shot spin saved before 2026-11-29 still loads and runs to its end on its ticks; nothing begins a new one', () => {
  const { g, clock } = arena({ foes: [[2, 0]] }); assert.equal(typeof g.cycloneBegin, 'undefined'); assert.equal(typeof g.cyclonePress, 'undefined');
  const rec = { v: 1, area: g.area, areaId: g.areaId(), levelId: 'root', foe: '', mode: 'travel', fromX: 10, fromY: 10, toX: 13.5, toY: 10, dirX: 1, dirY: 0, stop: 0, limit: C.tiles,
    durationMs: C.windupMs + C.spins * C.spinMs + C.recoverMs, windupMs: C.windupMs, recoverMs: C.recoverMs, enter: 0, elapsedMs: 200, travelled: 0, arrived: false, spins: C.spins, spun: 0, power: 50, splash: 0, level: 0, perfect: false };
  g.cycloneHeel = normalizeCycloneHeel(rec); assert.ok(g.cycloneHeel, 'a valid legacy record');
  const hp = g.enemies[0].hp; idle(g, clock, 60); assert.equal(g.cycloneHeel, null, 'it ends'); assert.ok(g.player.x > 10.5, 'it travelled'); assert.ok(g.enemies[0].hp < hp, 'its turns struck');
  assert.equal(normalizeCycloneHeel({ ...rec, mode: 'sideways' }), null); assert.deepEqual(normalizeCycloneHeel({ v: 2, anything: [1] }), { v: 2, anything: [1] });
});

const meta = JSON.parse(fs.readFileSync(new URL('../assets/wayfarer/rogue-v2.json', import.meta.url), 'utf8')), raw = fs.readFileSync(new URL('../assets/wayfarer/rogue-v2.bin', import.meta.url)), asset = decodeCloseViewHero(meta, raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength));
test('Close View: one leg held out while the body turns once a spin; finite, the record\'s own pose at both ends; reduced motion keeps the leg, not the turn', () => {
  const sample = (action: any, reducedMotion = false) => { const st = createHeroPoseState(asset), f = createHeroFrame(asset); assert.ok(sampleCloseViewHero(asset, st, { nowMs: 2000, reducedMotion, x: 0, y: 0, groundZ: 0, liftZ: 0, yaw: 0, height: 1.3776, speed: 0, gaitPhase: 0, heldProfile: null, handProfile: 'fist', action, alpha: 1, tint: [1, 1, 1], hitFlash: 0 }, f)); return { st, f }; };
  const act = (phase: number, art: any = 'cyclone-heel') => ({ kind: 'melee', profile: 'fist', awakenedArt: art, phase, durationMs: 550, poseMs: 2000, fistStep: 4, fistLead: 'right' });
  const low = (f: any) => { let n = 0; for (let i = 0; i < f.positionsNormals.length; i += 6) if (f.positionsNormals[i + 2] < .08) n++; return n; };
  const still = sample(null).f;
  for (const reducedMotion of [false, true]) {
    for (const phase of [0, .05, .3, .5, .7, .95, 1]) { const a = sample(act(phase), reducedMotion); assert.ok(a.f.positionsNormals.every(Number.isFinite), `${phase}`); if (phase > 0 && phase < 1) assert.equal(a.st.clip, 'derived-cyclone-heel'); }
    for (const phase of [0, 1]) { const a = sample(act(phase), reducedMotion).f, b = sample(act(phase, undefined), reducedMotion).f; for (let i = 0; i < a.positionsNormals.length; i++) assert.ok(Math.abs(a.positionsNormals[i] - b.positionsNormals[i]) < 1e-6, `at ${phase}: the record's own pose`); }
    const mid = sample(act(.5), reducedMotion).f; assert.ok(low(mid) < low(still) * .8, `a foot off the floor (${low(mid)} vs ${low(still)})`);
  }
  // turning: the body faces a different way a tenth of a spin apart (not with reduced motion)
  const facing = (f: any) => { let x = 0, y = 0; for (let i = 0; i < f.positionsNormals.length; i += 6) { x += f.positionsNormals[i]; y += f.positionsNormals[i + 1]; } return [x, y]; };
  const [a, b] = [sample(act(.5)).f, sample(act(.52)).f].map(facing), [c, d] = [sample(act(.5), true).f, sample(act(.52), true).f].map(facing);
  assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) > Math.hypot(c[0] - d[0], c[1] - d[1]) + 1e-3, 'it turns');
});

// Frame sequences (Tim, 2026-11-15: "AAA feel... eased wind-up and recovery, readable spins with follow-through, smooth Shadow
// Boxing teleport-in, clean landing blend"): measured at 60 fps in both views; nothing may pop.
test('frame sequence, Close View: an eased wind-up, continuous spin speed, follow-through to rest on the heading; no body pop', () => {
  const st = createHeroPoseState(asset), f = createHeroFrame(asset), M: any = { stage: '', turn: 0, chamber: 0, extend: 0, weight: 0 };
  const pose = (action: any) => { sampleCloseViewHero(asset, st, { nowMs: 2000, reducedMotion: false, x: 0, y: 0, groundZ: 0, liftZ: 0, yaw: 0, height: 1.3776, speed: 0, gaitPhase: 0, heldProfile: null, handProfile: 'fist', action, alpha: 1, tint: [1, 1, 1], hitFlash: 0 }, f); return Float64Array.from(f.positionsNormals); };
  for (const [windup, span, enter] of [[C.windupMs, C.spins * C.spinMs, 0], [C.windupMs, C.shadow.spanMs, 0], [C.windupMs, C.shadow.spanMs, C.shadow.enter], [SHADOW_DASH.maxMs, C.spins * C.spinMs, 0]]) {
    const D = windup + span + C.recoverMs, w = windup / D, r = C.recoverMs / D, n = Math.ceil(D / (1000 / 60)); let prev: any = null, prevStep = 0, prevTurn = 0, prevSpeed = 0;
    for (let i = 0; i <= n; i++) {
      const p = i / n, m = sampleCycloneMotion(p, w, r, M, undefined, enter), pos = pose({ kind: 'melee', profile: 'fist', awakenedArt: 'cyclone-heel', cycloneWindup: w, cycloneRecover: r, cycloneEnter: enter || undefined, phase: p, durationMs: D, poseMs: 2000, fistStep: 4, fistLead: 'right' });
      const c = Math.cos(-2 * Math.PI * m.turn), s = Math.sin(-2 * Math.PI * m.turn); for (let k = 0; k < pos.length; k += 6) { const x = pos[k], y = pos[k + 1]; pos[k] = x * c - y * s; pos[k + 1] = x * s + y * c; }
      if (prev) { let d = 0; for (let k = 0; k < pos.length; k += 6) d = Math.max(d, Math.hypot(pos[k] - prev[k], pos[k + 1] - prev[k + 1], pos[k + 2] - prev[k + 2]));
        assert.ok(d < .25, `${windup}/${span} at ${p.toFixed(2)}: the body moves ${d.toFixed(3)} m in a frame`); assert.ok(Math.abs(d - prevStep) < .12, `${windup}/${span} at ${p.toFixed(2)}: no jolt (${prevStep.toFixed(3)} -> ${d.toFixed(3)})`); prevStep = d; }
      const speed = m.turn - prevTurn; if (i > 1) assert.ok(Math.abs(speed - prevSpeed) < .06, `${windup}/${span} at ${p.toFixed(2)}: the spin's speed is continuous`); prevSpeed = speed; prevTurn = m.turn; prev = pos;
      if (i === n || (i === 0 && !enter)) assert.ok(Math.abs(m.turn - (i ? CYCLONE_MOTION.turns : 0)) < 1e-9 && Math.abs(speed) < .02, 'starts and ends at rest, on whole turns (her heading)');
      if (i === 0 && enter) assert.ok(m.chamber > .5 && m.weight >= enter - 1e-9, 'the blink arrives already chambered');
    }
  }
});
