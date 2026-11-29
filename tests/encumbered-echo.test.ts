// Encumbered reaches Echo casts (Tim, 2026-11-29: "they should still get the Encumbered status on the Echo casts"). A blow that is
// no new hit (an Echo's pulse, a tool shot's Echo copy, a swing's Echo copy, an afterimage's slam, an Orrery pulse) takes Encumbered's
// damage-taken multiple where its damage is reckoned (hit-cast-passives.ts echoTakenScale), as a hit takes it in passiveHit; an Echo
// copy of a pull (the Gravity Well) still fills the pull meter. Tempo's window raises them too, but they never count toward its hits.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { createCombatant } from '../src/combat.ts';
import { ensureLattice } from '../src/transit-lattice.ts';
import { ENCUMBERED, TEMPO, pullBuild, encumberedLeft, pullMeterOf, echoTakenScale, passiveMarkOf, vulnerableUntil } from '../src/hit-cast-passives.ts';

const DT = .02, HP = 1e7;
const idle = { state: { x: 0, y: 0 }, consume: () => false, held: () => false, reset() {} };
function arena(enc: boolean) {
  const s: any = freshSave(); s.seed = 'ENC-ECHO'; s.level = 20; s.stats = { Might: 14, Finesse: 14, Focus: 14, Vigor: 1, Resolve: 1 };
  s.rounds = { v: 1, empowered: 0, loaded: 99999 };
  const g: any = new Game(s, 0);
  g.map = { ...g.map, width: 32, height: 32, exits: null, objects: [], enemySpawns: [], tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'ash', blocked: false })) };
  g.area = 'dungeon'; Object.assign(g.player, { x: 10, y: 10, facing: 'right', invulnerableUntil: 1e15 }); s.lastAim = { x: 1, y: 0 };
  const e = Object.assign(createCombatant('rootBrute', 11, 10), { id: 'foe-0', hp: HP, maxHp: HP, speedMultiplier: 1e-6, damage: 0, cooldown: 99, meleePatterns: [], aggro: true });
  g.enemies = [e]; const clock = { t: 1000 };
  if (enc) { assert.equal(pullBuild(g, e, HP * 10, clock.t, 'ordinary'), true, 'Encumbered'); e.hp = HP; }
  return { g, e, clock };
}
const tick = (g: any, clock: any, n = 1) => { for (let i = 0; i < n; i++) { g.player.invulnerableUntil = clock.t + 1e6; g.lastUpdateNow = clock.t; g.update(DT, idle, clock.t); clock.t += DT * 1000; } };
const pulse = (e: any, extra: any = {}) => ({ id: `fx-${Math.random()}`, kind: 'cinder-dart', x: e.x + .5, y: e.y + .45, life: .3, radius: 1.2, pulse: 99, untilPulse: 0, damage: 400, pulseIndex: 0, hits: {}, ...extra });
const shot = (g: any, extra: any = {}) => ({ id: `shot-${Math.random()}`, x: g.player.x + .5, y: g.player.y + .45, dx: 1, dy: 0, speed: 8, life: .6, damage: 400, damageType: 'magic', age: 0, hits: {}, ...extra });
const SOURCES: Record<string, (g: any, e: any, c: any) => void> = {
  'a spell pulse (a hit)': (g, e, c) => { g.effects.push(pulse(e, { glyphHost: 'spell', glyphSpell: 'cinder-dart' })); tick(g, c, 3); },
  "a spell Echo's pulse": (g, e, c) => { g.effects.push(pulse(e, { glyphHost: 'spell', glyphSpell: 'cinder-dart', echo: true })); tick(g, c, 3); },
  "an afterimage's slam": (g, e, c) => { g.effects.push(pulse(e, { afterimage: true, brawler: true })); tick(g, c, 3); },
  "a tool shot's Echo copy": (g, e, c) => { g.projectiles.push(shot(g, { glyphHost: 'tool', echo: true })); tick(g, c, 15); },
  "a swing's Echo copy": (g, e, c) => { g.lastUpdateNow = c.t; g.primaryAttack(c.t, { x: 1, y: 0 }, { share: .5 }); tick(g, c, 20); },
  'an Orrery pulse': (g, e, c) => { g.orreryStrike(e, 400, c.t, false); },
};
function dealt(name: string, enc: boolean) { const { g, e, clock } = arena(enc); const before = e.hp; SOURCES[name](g, e, clock); return { d: before - e.hp, e }; }

test('Echo casts and the other blows that are no new hit take Encumbered damage, once', () => {
  for (const name of Object.keys(SOURCES)) {
    const plain = dealt(name, false).d, r = dealt(name, true);
    assert.ok(encumberedLeft(r.e) > 0, `${name}: still Encumbered`);
    assert.ok(plain >= 40, `${name} lands (${plain})`);
    assert.ok(Math.abs(r.d - plain * ENCUMBERED.takenMul) <= 1.5, `${name}: ${plain} -> ${r.d} (×${(r.d / plain).toFixed(3)})`);
  }
});

test("an Echo of the Gravity Well fills the pull meter, as the cast does", () => {
  const fill = (echo: boolean) => { const { g, e, clock } = arena(false); g.effects.push(pulse(e, { kind: 'gravity-well', echo })); tick(g, clock, 3); return pullMeterOf(e); };
  const cast = fill(false), copy = fill(true);
  assert.ok(cast > 0, `the cast fills it (${cast})`); assert.ok(copy > 0 && Math.abs(copy - cast) / cast < .02, `the Echo fills it the same (${cast} vs ${copy})`);
});

test('echoTakenScale: 1 on a plain foe, the Encumbered multiple on an Encumbered one, and Tempo\'s on a marked one', () => {
  const a = arena(false), b = arena(true);
  assert.equal(echoTakenScale(a.e, a.clock.t), 1); assert.equal(echoTakenScale(b.e, b.clock.t), ENCUMBERED.takenMul);
  const c = arena(false); const m: any = passiveMarkOf(c.e) || (pullBuild(c.g, c.e, 1, c.clock.t, 'ordinary'), passiveMarkOf(c.e)); m.vuln = c.clock.t + 1e6;
  assert.ok(vulnerableUntil(c.e) > c.clock.t); assert.equal(echoTakenScale(c.e, c.clock.t), 1 + TEMPO.vuln);
});

test("Tempo (Tim, 2026-11-29): an Echo on a marked foe takes the +25%; Echoes never count toward the mark's hits", () => {
  const withTempo = (g: any) => { const s = g.save; s.perception.aperture = 3255; s.farArray = { listeners: 1 }; ensureLattice(s); s.lattice.extra.passive = 3; s.lattice.passives = ['field:tempo']; };
  for (const name of ["a spell Echo's pulse", "a tool shot's Echo copy"]) {
    const p = arena(false); const plain = (() => { const b = p.e.hp; SOURCES[name](p.g, p.e, p.clock); return b - p.e.hp; })();
    const q = arena(false); const m: any = (pullBuild(q.g, q.e, 1, q.clock.t, 'ordinary'), passiveMarkOf(q.e)); m.pull = 0; m.vuln = Infinity;
    const b = q.e.hp; SOURCES[name](q.g, q.e, q.clock); const marked = b - q.e.hp;
    assert.ok(Math.abs(marked - plain * (1 + TEMPO.vuln)) <= 1.5, `${name}: ${plain} -> ${marked}`);
  }
  // Echo copies alone, many more than TEMPO.hits, with Tempo held: no mark opens
  const r = arena(false); withTempo(r.g);
  for (let i = 0; i < TEMPO.hits * 3; i++) { SOURCES["a spell Echo's pulse"](r.g, r.e, r.clock); tick(r.g, r.clock, 5); }
  assert.equal(vulnerableUntil(r.e), 0, 'Echoes built no Tempo mark');
  // the control: the same number of real pulses with Tempo held opens one
  const h = arena(false); withTempo(h.g);
  for (let i = 0; i < TEMPO.hits; i++) { SOURCES['a spell pulse (a hit)'](h.g, h.e, h.clock); tick(h.g, h.clock, 5); }
  assert.ok(vulnerableUntil(h.e) > 0, 'real hits open the mark');
});
