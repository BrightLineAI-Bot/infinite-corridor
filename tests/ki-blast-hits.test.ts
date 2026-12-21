// The Ki beam's and shockwave's hit lists (2026-12-21 review): foes struck are kept by identity in fixed arrays (no key built per foe
// per sub-step), each struck once a beam or wave, and a spent beam or wave keeps no foe. ki-blast.ts tickBeam / tickWave.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { createCombatant } from '../src/combat.ts';
import { KI_BLAST_ITEM } from '../src/ki-blast.ts';
import { assignPresetItem, setSlot, ensureSlots } from '../src/spell-slots.ts';

const C = KI_BLAST_ITEM.charge, DT = .02;
const foe = (id: string, x: number, y: number, hp = 1e8) => Object.assign(createCombatant('rootBrute', x, y), { id, hp, maxHp: hp, speedMultiplier: 1e-6, damage: 0, cooldown: 99, meleePatterns: [] });
function arena(foes: any[]) {
  const s: any = freshSave(); s.seed = 'KI-HITS'; s.level = 20; s.stats = { Might: 21, Finesse: 1, Focus: 1, Vigor: 1, Resolve: 1 };
  s.equipment.primary = { id: 'primary-iron-fists', name: 'Iron Fists', slot: 'primary', power: 10, tier: 'rare', affixes: [] };
  s.kiBlast = { v: 1, unlocked: true, granted: true }; s.consumables.kiBlast = 5;
  ensureSlots(s); setSlot(s, 'a', 'item'); assignPresetItem(s, s.magicSkills.preset || 0, 'kiBlast');
  const g: any = new Game(s, 0);
  g.map = { ...g.map, width: 40, height: 30, exits: null, objects: [], enemySpawns: [], tiles: Array.from({ length: 1200 }, (_, i) => ({ x: i % 40, y: Math.floor(i / 40), kind: 'ash', blocked: false })) };
  g.area = 'dungeon'; Object.assign(g.player, { x: 10, y: 10, facing: 'right', invulnerableUntil: 1e15 }); s.lastAim = { x: 1, y: 0 };
  g.enemies = foes; return g;
}
function input() { const I: any = { pressed: false, down: false, state: { x: 0, y: 0 }, consume: (a: string) => a === 'spell' && I.pressed ? (I.pressed = false, true) : false, held: (a: string) => a === 'spell' && I.down, reset: () => {} }; return I; }

test('the beam and the shockwave keep the foes they struck by identity, once each, and let them go when spent', () => {
  // one behind her (the wave only), one down the aim (the beam; the wave does not reach it)
  const near = foe('near', 9, 11), line = foe('line', 16, 10), g = arena([near, line]);
  const struck = new Map(); const ks = g.kiStrike.bind(g); g.kiStrike = (e: any, ...rest: any[]) => { const src = rest[3] === g.kiCharge.waves[0].x && rest[4] === g.kiCharge.waves[0].y ? 'wave' : 'beam'; struck.set(`${src}:${e.id}`, (struck.get(`${src}:${e.id}`) || 0) + 1); return ks(e, ...rest); };
  const I = input(); I.pressed = true; I.down = true; let t = 1000; const frames = Math.round((C.grace + C.full + .1) / DT);
  for (let i = 0; i < frames; i++) { g.update(DT, I, t); t += DT * 1000; } I.down = false;
  let sawRef = false;
  for (let i = 0; i < 120; i++) {
    g.update(DT, I, t); t += DT * 1000;
    for (const q of [...g.kiCharge.beams, ...g.kiCharge.waves]) { for (let j = 0; j < q.hit.length; j++) { const h = q.hit[j]; assert.ok(h === null || typeof h === 'object', 'no id strings kept'); if (j < q.n) { assert.ok(g.enemies.includes(h)); sawRef = true; } } }
  }
  assert.ok(sawRef, 'foes were held while the beam and wave ran');
  assert.equal(struck.get('wave:near'), 1, 'the shockwave strikes once'); assert.equal(struck.get('beam:line'), 1, 'the beam pierces once'); assert.equal(struck.get('beam:near'), undefined); assert.equal(struck.get('wave:line'), undefined);
  for (const q of [...g.kiCharge.beams, ...g.kiCharge.waves]) { assert.equal(q.on, false); assert.equal(q.n, 0); assert.ok(q.hit.every((h: any) => h === null), 'a spent beam or wave keeps no foe'); }
  assert.equal(g.kiCharge.beams[0].hit.length, C.beam.pierce); assert.equal(g.kiCharge.waves[0].hit.length, C.shockwave.hits);
});
