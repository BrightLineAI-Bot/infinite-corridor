// Plague Mines' gas raises damage "of every kind" (Tim's Cripple-kit design; plague-mines.ts PLAGUE_GAS.taken). A hit takes it in
// game.ts landHit (hit-cast-passives.ts passiveHit); damage over time, procs and bites take it through vulnScale; a blow that is
// no new hit (an Echo copy of a swing, shot or pulse, a sunburst shard, a minor bolt, an afterimage's slam, an Orrery pulse) takes
// it where its damage is reckoned. Each sampled source deals ×(1 + taken) on a foe in gas, once (never twice).
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { createCombatant } from '../src/combat.ts';
import { PLAGUE_GAS, gasTakenScale, plagued, layMine, explodeMine, clearPlagueMines, minesItem } from '../src/plague-mines.ts';

const DT = .02, HP = 1e7;
const idle = { state: { x: 0, y: 0 }, consume: () => false, held: () => false, reset() {} };
function arena(inGas: boolean) {
  const s: any = freshSave(); s.seed = 'GAS-EVERY'; s.level = 20; s.stats = { Might: 14, Finesse: 14, Focus: 14, Vigor: 1, Resolve: 1 };
  s.equipment.secondary = minesItem(s); s.rounds = { v: 1, empowered: 0, loaded: 99999 };
  const g: any = new Game(s, 0);
  g.map = { ...g.map, width: 32, height: 32, exits: null, objects: [], enemySpawns: [], tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'ash', blocked: false })) };
  g.area = 'dungeon'; Object.assign(g.player, { x: 10, y: 10, facing: 'right', invulnerableUntil: 1e15 }); s.lastAim = { x: 1, y: 0 };
  const e = Object.assign(createCombatant('rootBrute', 11, 10), { id: 'foe-0', hp: HP, maxHp: HP, speedMultiplier: 1e-6, damage: 0, cooldown: 99, meleePatterns: [], aggro: true });
  g.enemies = [e]; const clock = { t: 1000 };
  if (inGas) { // a real cloud marks it; then the cloud goes and the mark is held, so only the sampled source deals damage
    const q = layMine(g, clock.t, { x: 1, y: 0 }, 1, 0); explodeMine(g, q, clock.t); g.update(DT, idle, clock.t); clock.t += DT * 1000;
    const sym = Object.getOwnPropertySymbols(e).find((k) => String(k) === 'Symbol(plagueGas)')!; (e as any)[sym].until = Infinity;
    clearPlagueMines(g); e.cripple = null; e.hp = HP;
  }
  return { g, e, clock };
}
const tick = (g: any, clock: any, n = 1) => { for (let i = 0; i < n; i++) { g.player.invulnerableUntil = clock.t + 1e6; g.lastUpdateNow = clock.t; g.update(DT, idle, clock.t); clock.t += DT * 1000; } };
const pulse = (e: any, extra: any = {}) => ({ id: `fx-${Math.random()}`, kind: 'cinder-dart', x: e.x + .5, y: e.y + .45, life: .3, radius: 1.2, pulse: 99, untilPulse: 0, damage: 200, pulseIndex: 0, hits: {}, ...extra });
const shot = (g: any, extra: any = {}) => ({ id: `shot-${Math.random()}`, x: g.player.x + .5, y: g.player.y + .45, dx: 1, dy: 0, speed: 8, life: .6, damage: 200, damageType: 'magic', age: 0, hits: {}, ...extra });
// Each source: what it does to the foe once (and any frames it needs to land).
const SOURCES: Record<string, (g: any, e: any, clock: any) => void> = {
  'a weapon swing': (g, e, c) => { g.lastUpdateNow = c.t; g.primaryAttack(c.t, { x: 1, y: 0 }); tick(g, c, 20); },
  "a swing's Echo copy": (g, e, c) => { g.lastUpdateNow = c.t; g.primaryAttack(c.t, { x: 1, y: 0 }, { share: .5 }); tick(g, c, 20); },
  'a weapon art blow (Breach, a Cripple clone lash)': (g, e, c) => { g.artBlow(e, 200, c.t); },
  'a spell pulse': (g, e, c) => { g.effects.push(pulse(e, { glyphHost: 'spell', glyphSpell: 'cinder-dart' })); tick(g, c, 3); },
  "a spell Echo's pulse": (g, e, c) => { g.effects.push(pulse(e, { glyphHost: 'spell', glyphSpell: 'cinder-dart', echo: true })); tick(g, c, 3); },
  "an afterimage's slam": (g, e, c) => { g.effects.push(pulse(e, { afterimage: true, brawler: true })); tick(g, c, 3); },
  'a tool shot': (g, e, c) => { g.projectiles.push(shot(g, { glyphHost: 'tool' })); tick(g, c, 15); },
  "a tool shot's Echo copy": (g, e, c) => { g.projectiles.push(shot(g, { glyphHost: 'tool', echo: true })); tick(g, c, 15); },
  'a sunburst shard': (g, e, c) => { g.projectiles.push(shot(g, { shard: true })); tick(g, c, 15); },
  'a minor bolt': (g, e, c) => { g.projectiles.push(shot(g, { glyphHost: 'tool', minor: true })); tick(g, c, 15); },
  'a full Orrery strike': (g, e, c) => { g.orreryStrike(e, 200, c.t, true); },
  'an Orrery pulse': (g, e, c) => { g.orreryStrike(e, 200, c.t, false); },
  "a mine's blast": (g, e, c) => { g.mineBlow(e, 200, c.t, true); },
  "a gas tick's share": (g, e, c) => { g.mineBlow(e, 200, c.t, false); },
  "a mite's bite": (g, e, c) => { g.miteBite({ bite: 200, power: 0 }, e, c.t); },
  'a Triceratops Chop spike': (g, e, c) => { g.chopBlow(e, 200, c.t); },
  'a glyph proc': (g, e, c) => { g.glyphWorld(c.t).damage(e, 200); },
};
function dealt(name: string, inGas: boolean) {
  const { g, e, clock } = arena(inGas); if (inGas) assert.ok(plagued(e, clock.t) && gasTakenScale(e, clock.t) === 1 + PLAGUE_GAS.taken, 'marked');
  const before = e.hp; SOURCES[name](g, e, clock); return before - e.hp;
}

test('every sampled source deals exactly ×1.15 on a foe in the gas (to the whole point), never ×1.15²', () => {
  assert.equal(PLAGUE_GAS.taken, .15);
  const rows: string[] = [];
  for (const name of Object.keys(SOURCES)) {
    const plain = dealt(name, false), gassed = dealt(name, true); rows.push(`${name}: ${plain} -> ${gassed}`);
    assert.ok(plain >= 40, `${name} lands (${plain})`);
    assert.ok(Math.abs(gassed - plain * (1 + PLAGUE_GAS.taken)) <= 1.5, `${name}: ${plain} -> ${gassed} (×${(gassed / plain).toFixed(3)})`);
  }
});

test("Cripple's ticks take the gas once", () => {
  const run = (inGas: boolean) => { const { g, e, clock } = arena(inGas); g.crippleFoe(e, 10, 400); const before = e.hp; tick(g, clock, 100); return before - e.hp; };
  const plain = run(false), gassed = run(true);
  assert.ok(plain > 40, `ticks land (${plain})`); assert.ok(Math.abs(gassed / plain - (1 + PLAGUE_GAS.taken)) < .02, `${plain} -> ${gassed}`);
});
