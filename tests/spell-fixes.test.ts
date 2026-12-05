// Spell fixes and boosts (Tim, 2026-12-05, after the spell survey): Echo works on Fire Burst, Kneecapper and Cripple Vortex;
// Pierce widens Orbit Volley; Cripple Vortex's pulses are spell blows that carry its glyphs, and Swift quickens them; Echo in the
// Shadow Clone echoes its swings and shots; Gathered Breath is not offered to spell or skill sockets; the field passives name the
// lingering spells; the weakest spells are lifted (data tables).
import test from 'node:test';
import assert from 'node:assert/strict';
import { CRIPPLE_VORTEX, KNEECAPPER, normalizeVortex, savedVortex, vortexEvery, vortexBlow } from '../src/cripple-spells.ts';
import { CRIPPLE, crippleStacks, crippleCap } from '../src/cripple.ts';
import { ORBIT, orbitLaunch } from '../src/orbit-volley.ts';
import { FIRE_BURST } from '../src/tool-forms.ts';
import { IMBUE } from '../src/brawler-spells.ts';
import { SHADOW_CLONE, cloneEchoes } from '../src/late-spells.ts';
import { FIELD_PASSIVES, LINGERING_NOTE } from '../src/lattice-fields.ts';
import { GLYPHS, CHARGE_GLYPH, socketGlyph, glyphFitsHost, normalizeSockets, ensureGlyphState, hostLoadout } from '../src/glyphs.ts';
import { SPELLS } from '../src/items.ts';
import { Game } from '../src/game.ts';
import { createCombatant } from '../src/combat.ts';
import { freshSave, migrateSave } from '../src/types.ts';

const DT = 1 / 30;
const idle = { state: { x: 0, y: 0 }, consume: () => false, held: () => false, reset() {} };
const tiles = () => Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'ash', blocked: false }));
// A flat, open arena; still foes that never swing. `glyphs`: { spellId: [g, g] }.
function arena({ stat = 'Focus', val = 20, level = 30, foes = [[1, 0]], glyphs = {} as any, hp = 1e7 }: any = {}) {
  const s: any = freshSave(); s.seed = 'SPELL-FIXES'; s.level = level; s.stats.Focus = 1; s.stats.Finesse = 1; s.stats.Might = 1; s.stats[stat] = val; s.perception.aperture = 3255; s.maxHp = 300;
  s.spellGlyphs = { ...glyphs };
  const g: any = new Game(s, 0);
  g.map = { ...g.map, width: 32, height: 32, exits: null, objects: [], enemySpawns: [], tiles: tiles() };
  g.area = 'dungeon'; Object.assign(g.player, { x: 10, y: 10, facing: 'right', hp: 300, invulnerableUntil: 1e15 }); s.lastAim = { x: 1, y: 0 };
  g.enemies = foes.map(([fx, fy]: number[], i: number) => Object.assign(createCombatant('ashling', 10 + fx, 10 + fy), { id: `foe-${i}`, hp, maxHp: hp, speedMultiplier: 1e-6, damage: 0, cooldown: 99, meleePatterns: [], rangedPatterns: [], aggro: true }));
  return g;
}
function run(g: any, seconds: number, now: { t: number }, each: (t: number) => void = () => {}) { for (let t = 0; t < seconds - 1e-9; t += DT) { now.t += DT * 1000; g.lastUpdateNow = now.t; each(t); g.update(DT, idle, now.t); } }
const cast = (g: any, id: string, now: { t: number }) => { g.lastUpdateNow = now.t; return g.castSpell(id); };
const dealt = (g: any) => g.enemies.reduce((a: number, e: any) => a + (e.maxHp - e.hp), 0);
// Damage on the arena's foes casting `id` on cooldown for `seconds`.
function onCooldown(id: string, opts: any, seconds: number) { const g = arena(opts), now = { t: 1000 }; g.update(DT, idle, now.t); run(g, seconds, now, () => { cast(g, id, now); }); return dealt(g); }

test('the numbers: the boosts live in the data tables', () => {
  assert.equal(CRIPPLE_VORTEX.perStack, .075); assert.equal(CRIPPLE_VORTEX.trickle.every, 1); assert.equal(CRIPPLE_VORTEX.blow, .1);
  assert.ok(CRIPPLE_VORTEX.trickle.min > 0 && CRIPPLE_VORTEX.trickle.min < CRIPPLE_VORTEX.trickle.every && CRIPPLE_VORTEX.trickle.max > CRIPPLE_VORTEX.trickle.every);
  assert.equal(ORBIT.perfect, 3.5); assert.equal(orbitLaunch((ORBIT.perfectFrom + ORBIT.charge) / 2).share, 3.5); assert.match(SPELLS['orbit-volley'].text, /350%/);
  assert.equal(SPELLS.stillpoint.pulse, .6); assert.equal(SPELLS.stillpoint.damage, 4); assert.equal(SPELLS['gravity-well'].pulse, .55); assert.equal(SPELLS['gravity-well'].damage, 6); assert.equal(IMBUE.gate, 20);
  // the top spells are not touched by the boosts
  assert.equal(SPELLS['cinder-dart'].damage, 7); assert.equal(SPELLS['ember-ring'].damage, 5); assert.equal(SPELLS['fire-burst'].damage, 9); assert.equal(KNEECAPPER.damage, 7); assert.equal(KNEECAPPER.perStack, .038);
  assert.ok(CRIPPLE_VORTEX.cooldown < CRIPPLE_VORTEX.duration, 'the light-weaving loop: recast before it ends');
  assert.match(CRIPPLE_VORTEX.text, /Every second it pulses/);
});

test('Echo on Fire Burst: the fan is thrown again once it has landed, at the Echo share; two Echoes 75%', () => {
  for (const [glyphs, share] of [[['echo', null], GLYPHS.echo.echo.spell[1]], [['echo', 'echo'], GLYPHS.echo.double.spell]] as any) {
    const g = arena({ glyphs: { 'fire-burst': glyphs } }), now = { t: 1000 }; g.update(DT, idle, now.t); g.glyphTimers = [];
    assert.equal(cast(g, 'fire-burst', now), true);
    const shells = g.projectiles.filter((p: any) => p.fireBomb), echoes = g.glyphTimers.filter((t: any) => t.kind === 'shot' && t.shot.fireBomb);
    assert.equal(shells.length, FIRE_BURST.count); assert.equal(echoes.length, FIRE_BURST.count, 'one echo a shell');
    for (const t of echoes) { assert.equal(t.shot.echo, true); assert.equal(t.shot.damage, Math.max(1, Math.round(shells[0].damage * share))); assert.ok(Math.abs(t.at - (now.t + shells[0].life * 1000)) < 1e-6, 'once it has flown its course'); assert.equal(t.shot.glyphSpell, 'fire-burst'); }
  }
  const none = arena(), now = { t: 1000 }; none.update(DT, idle, now.t); none.glyphTimers = []; cast(none, 'fire-burst', now); assert.equal(none.glyphTimers.length, 0, 'no Echo, no copy');
  const without = onCooldown('fire-burst', {}, 6), withEcho = onCooldown('fire-burst', { glyphs: { 'fire-burst': ['echo', null] } }, 6);
  assert.ok(withEcho > without * 1.2, `Echo deals more on a foe at 1 tile (${withEcho} vs ${without})`);
});

test('Echo on Kneecapper: the ball is lobbed again once it has burst, laying its Cripple at the Echo share', () => {
  const g = arena({ stat: 'Finesse', foes: [[3, 0]], glyphs: { kneecapper: ['echo', null] } }), now = { t: 1000 }; g.update(DT, idle, now.t); g.glyphTimers = [];
  assert.equal(cast(g, 'kneecapper', now), true);
  const ball = g.projectiles.find((p: any) => p.kneecap), [t] = g.glyphTimers;
  assert.equal(g.glyphTimers.length, 1); assert.equal(t.shot.echo, true); assert.equal(t.shot.damage, Math.max(1, Math.round(ball.damage * .5)));
  assert.ok(Math.abs(t.shot.kneecap.power - ball.kneecap.power * .5) < 1e-9 && t.shot.kneecap.stacks === KNEECAPPER.stacks); assert.ok(Math.abs(t.at - (now.t + ball.life * 1000)) < 1e-6);
  run(g, 1.5, now); assert.ok(!g.glyphTimers.length, 'it flew'); assert.ok(crippleStacks(g.enemies[0]) >= Math.min(crippleCap(null), KNEECAPPER.stacks * 2) - 1e-9, 'both balls laid their stacks');
  const without = onCooldown('kneecapper', { stat: 'Finesse', foes: [[3, 0]] }, 6), withEcho = onCooldown('kneecapper', { stat: 'Finesse', foes: [[3, 0]], glyphs: { kneecapper: ['echo', null] } }, 6);
  assert.ok(withEcho > without * 1.05, `Echo deals more (${withEcho} vs ${without})`);
});

test('Pierce on Orbit Volley: +30% radius on the ball and on the perfect volley\'s vortex', () => {
  const launch = (glyphs: any) => { const g = arena({ foes: [[5, 0]], glyphs: { 'orbit-volley': glyphs } }), now = { t: 1000 }; g.update(DT, idle, now.t);
    cast(g, 'orbit-volley', now); run(g, 2.2, now); cast(g, 'orbit-volley', now); const f = { ...g.orbit.flight }; let vortex: any = null; run(g, 1, now, () => { vortex ||= g.effects.find((e: any) => String(e.id).endsWith('-vortex')); }); return { f, vortex }; };
  const a = launch([null, null]), b = launch(['pierce', null]);
  assert.equal(a.f.perfect, true); assert.ok(Math.abs(b.f.radius - a.f.radius * 1.3) < 1e-9, `${b.f.radius} vs ${a.f.radius}`);
  assert.ok(a.vortex && b.vortex && Math.abs(b.vortex.radius - ORBIT.vortex.radius * 1.3) < 1e-9 && a.vortex.radius === ORBIT.vortex.radius);
  assert.ok(Math.abs(a.f.damage / Math.round(a.f.damage / ORBIT.perfect) - ORBIT.perfect) < .2, 'the perfect volley at its share');
});

test('Cripple Vortex: each pulse is a spell blow that lays the stacks and carries the glyphs (Ignite burns, Chain arcs, Echo pulses again)', () => {
  const g = arena({ stat: 'Finesse', foes: [[1, 0], [3.5, 0]], glyphs: { 'cripple-vortex': ['ignite', 'chain'] } }), now = { t: 1000 }; g.update(DT, idle, now.t);
  assert.equal(cast(g, 'cripple-vortex', now), true); assert.equal(g.crippleVortex.every, CRIPPLE_VORTEX.trickle.every);
  run(g, DT * 2, now); const pulse = g.effects.find((e: any) => e.vortexPulse);
  assert.ok(pulse && pulse.glyphHost === 'spell' && pulse.glyphSpell === 'cripple-vortex' && pulse.damage === Math.max(1, Math.round(vortexBlow(g.crippleVortex.power))));
  run(g, .2, now);
  assert.equal(crippleStacks(g.enemies[0]), 1, 'the pulse laid a stack'); assert.ok(g.enemies[0].glyphBurn?.until > now.t, 'Ignite rides on the pulse'); assert.ok(g.enemies[0].hp < g.enemies[0].maxHp);
  assert.ok(g.enemies[1].hp < g.enemies[1].maxHp, 'Chain arcs to the foe outside'); assert.equal(crippleStacks(g.enemies[1]), 0, 'which is not inside: no stack');
  assert.equal(g.ownSpellFx().filter((e: any) => e.vortexPulse).length, 0, 'a pulse is no field and no spell running');
  // the stacks keep the trickle's rhythm: one at once, then one a pulse
  const t = arena({ stat: 'Finesse', foes: [[1, 0], [6, 0]] }), tn = { t: 1000 }; t.update(DT, idle, tn.t); cast(t, 'cripple-vortex', tn); run(t, CRIPPLE_VORTEX.trickle.every * 2.5, tn);
  assert.equal(crippleStacks(t.enemies[0]), 3 * CRIPPLE_VORTEX.trickle.stacks); assert.equal(crippleStacks(t.enemies[1]), 0);
  // Echo: a second pulse echoGap s later at the share, laying stacks of that share's strength
  const e = arena({ stat: 'Finesse', glyphs: { 'cripple-vortex': ['echo', null] } }), en = { t: 1000 }; e.update(DT, idle, en.t); cast(e, 'cripple-vortex', en); run(e, DT * 2, en);
  const echo = e.effects.find((q: any) => q.vortexPulse && q.echo), main = e.effects.find((q: any) => q.vortexPulse && !q.echo);
  assert.ok(echo && main); assert.ok(echo.delay > CRIPPLE_VORTEX.trickle.echoGap - DT * 2 && echo.delay <= CRIPPLE_VORTEX.trickle.echoGap); assert.equal(echo.damage, Math.max(1, Math.round(main.damage * .5)));
  assert.ok(Math.abs(echo.cripple.power - main.cripple.power * .5) < 1e-9 && echo.cripple !== main.cripple);
  run(e, .4, en); assert.equal(crippleStacks(e.enemies[0]), 2, 'the echo laid a second stack');
  for (const [glyphs, more] of [[['ignite', null], 1.0], [['echo', null], 1.1]] as any) { const a = onCooldown('cripple-vortex', { stat: 'Finesse' }, 12), b = onCooldown('cripple-vortex', { stat: 'Finesse', glyphs: { 'cripple-vortex': glyphs } }, 12); assert.ok(b > a * more, `${glyphs}: ${b} vs ${a}`); }
});

test('Cripple Vortex: Swift quickens its pulses and their stacks (no longer a loss); Heavy slows them; the clock stays bounded', () => {
  const rec = (glyphs: any) => { const g = arena({ stat: 'Finesse', glyphs: { 'cripple-vortex': glyphs } }), now = { t: 1000 }; g.update(DT, idle, now.t); cast(g, 'cripple-vortex', now); return { r: g.crippleVortex, g }; };
  const plain = rec([null, null]).r, swift = rec(['swift', null]).r, heavy = rec(['heavy', null]).r, two = rec(['swift', 'swift']).r;
  assert.ok(Math.abs(swift.every - CRIPPLE_VORTEX.trickle.every * .7) < 1e-9 && Math.abs(heavy.every - 1.25) < 1e-9 && Math.abs(two.every - .49) < 1e-9);
  assert.ok(Math.abs(swift.power / plain.power - .85 / .7) < 1e-9, 'the stacks: -15% damage, at 1/.7 the tempo');
  assert.ok(Math.abs(heavy.power / plain.power - 1.35 / 1.25) < 1e-9);
  assert.ok(Math.abs(vortexBlow(swift.power, swift.every) / vortexBlow(plain.power, plain.every) - .85) < 1e-9, 'a pulse\'s blow keeps its own -15% (the pulses come quicker)');
  assert.equal(vortexEvery(.01), CRIPPLE_VORTEX.trickle.min); assert.equal(vortexEvery(100), CRIPPLE_VORTEX.trickle.max); assert.equal(vortexEvery(NaN), CRIPPLE_VORTEX.trickle.every);
  const a = onCooldown('cripple-vortex', { stat: 'Finesse' }, 20), b = onCooldown('cripple-vortex', { stat: 'Finesse', glyphs: { 'cripple-vortex': ['swift', null] } }, 20);
  assert.ok(b > a * 1.05, `Swift is a gain now (${b} vs ${a})`);
});

test('Cripple Vortex: saves stay additive; a record from before (no `every`) resumes on the table\'s clock', () => {
  const old = normalizeVortex({ v: 1, left: 4, dur: 12, trickle: .7, power: 3 }); assert.equal(old.every, undefined); assert.equal(old.trickle, .7);
  const s: any = freshSave(); s.seed = 'VORTEX-OLD'; s.session.playerRuntime = { crippleVortex: { v: 1, left: 4, dur: 12, trickle: .5, power: 3, mine: 'kept' } };
  const m: any = new Game(migrateSave(JSON.parse(JSON.stringify(s))), 0); assert.equal(m.crippleVortex.mine, 'kept'); assert.equal(m.crippleVortex.every, undefined);
  const g = arena({ stat: 'Finesse' }); g.crippleVortex = m.crippleVortex; const now = { t: 1000 }; let pulsed = 0; run(g, 1.2, now, () => { pulsed += g.effects.filter((e: any) => e.vortexPulse && e.untilPulse === 0).length; }); assert.ok(pulsed >= 1 && crippleStacks(g.enemies[0]) >= 1, 'it pulsed'); assert.ok(g.crippleVortex.trickle <= CRIPPLE_VORTEX.trickle.every);
  const kept = savedVortex({ v: 1, left: 2, dur: 12, trickle: .3, power: 2, every: .7 }); assert.equal(kept.every, .7); assert.equal(normalizeVortex({ v: 1, left: 2, dur: 12, trickle: 9, power: 2, every: 1e9 }).every, CRIPPLE_VORTEX.trickle.max);
  assert.equal(normalizeVortex({ v: 1, left: 2, dur: 12, trickle: 9, power: 2, every: .3 }).trickle, .3, 'never past its own clock');
});

test('Echo in the Shadow Clone: its swings and shots echo at the Echo\'s share after her own Echo\'s delays; one echo a blow; none for a Shadow Boxing echo', () => {
  assert.deepEqual(cloneEchoes(hostLoadout({ spellGlyphs: { 'shadow-clone': ['echo', null] } } as any, 'spell', 'shadow-clone'), 'melee'), [{ delay: GLYPHS.echo.echo.melee[0], share: .5 }]);
  assert.deepEqual(cloneEchoes(hostLoadout({ spellGlyphs: { 'shadow-clone': ['echo', 'echo'] } } as any, 'spell', 'shadow-clone'), 'tool'), [{ delay: GLYPHS.echo.echo.tool[0], share: .75 }]);
  assert.equal(cloneEchoes(hostLoadout({ spellGlyphs: { 'shadow-clone': [null, null] } } as any, 'spell', 'shadow-clone'), 'melee'), null);
  const swing = (glyphs: any, boxing = false) => { const g = arena({ foes: [[1, 2]], glyphs: { 'shadow-clone': glyphs } }), now = { t: 1000 }; g.update(DT, idle, now.t); g.glyphTimers = [];
    g.shadowClone = { ox: 0, oy: 2, until: now.t + 1e6, ...(boxing ? { boxing: true } : {}) }; g.lastUpdateNow = now.t;
    g.cloneSwing({ shape: 'arc', range: 1.75, arc: 180, damage: 10 }, { x: 1, y: 0 }, now.t); const first = g.enemies[0].maxHp - g.enemies[0].hp, timers = g.glyphTimers.map((t: any) => ({ ...t }));
    run(g, .4, now); return { first, total: g.enemies[0].maxHp - g.enemies[0].hp, timers, after: g.glyphTimers.length }; };
  const none = swing([null, null]), one = swing(['echo', null]), boxing = swing(['echo', null], true);
  assert.ok(none.first > 0 && none.total === none.first && none.timers.length === 0);
  assert.equal(one.timers.length, 1); assert.equal(one.timers[0].kind, 'cloneStrike'); assert.equal(one.timers[0].scale, .5); assert.equal(one.timers[0].at, 1000 + GLYPHS.echo.echo.melee[0]);
  assert.ok(one.total > one.first * 1.3, `the echo swing landed (${one.total} vs ${one.first})`); assert.equal(one.after, 0, 'an echo is never echoed');
  assert.equal(boxing.timers.length, 0, 'a Shadow Boxing echo takes none');
  // a shot: queued from the clone's shot, fired from where the clone stands then
  const g = arena({ foes: [], glyphs: { 'shadow-clone': ['echo', null] } }), now = { t: 1000 }; g.update(DT, idle, now.t); g.glyphTimers = []; g.shadowClone = { ox: 0, oy: 2, until: now.t + 1e6 }; g.lastUpdateNow = now.t;
  g.cloneEchoShot({ id: 'shot-1-shadow', x: 10.85, y: 12.45, dx: 1, dy: 0, damage: 9, hits: {}, shadow: true, glyphHost: null, life: 1, speed: 8 }, now.t);
  assert.equal(g.glyphTimers.length, 1); assert.equal(g.glyphTimers[0].kind, 'cloneShot'); assert.equal(g.glyphTimers[0].shot.damage, 5); assert.equal(g.glyphTimers[0].at, now.t + GLYPHS.echo.echo.tool[0]);
  g.player.x = 12; run(g, .2, now); const q = g.projectiles.find((p: any) => p.id === 'shot-1-shadow-echo'); assert.ok(q && q.echo && Math.abs(q.x - (12.5 + q.dx * .35)) < .5 && Math.abs(q.y - (12.45 + q.dy * .35)) < .5, 'from the clone, wherever it went');
  const gone = arena({ foes: [], glyphs: { 'shadow-clone': ['echo', null] } }); gone.glyphTimers = []; gone.cloneEchoShot({ id: 'x', dx: 1, dy: 0, damage: 9 }, 1000); assert.equal(gone.glyphTimers.length, 0, 'no clone out, nothing');
});

test('Gathered Breath is not offered to a spell or a skill socket; one a save already holds there stays and comes out', () => {
  const ID = CHARGE_GLYPH.id;
  for (const h of ['melee', 'tool', 'armor']) assert.equal(glyphFitsHost(ID, h), true);
  for (const h of ['ember-ring', 'cinder-dart', 'skill:rift-step']) assert.equal(glyphFitsHost(ID, h), false);
  for (const id of ['echo', 'ignite']) assert.equal(glyphFitsHost(id, 'ember-ring'), true);
  const s: any = freshSave(); s.glyphs[ID] = 2; s.spellGlyphs['ember-ring'] = [null, null]; s.spellGlyphs['skill:rift-step'] = [null, null];
  const r = socketGlyph(s, 'ember-ring', 0, ID); assert.equal(r.ok, false); assert.match(r.message, /nothing in a spell/i); assert.equal(s.glyphs[ID], 2); assert.deepEqual(s.spellGlyphs['ember-ring'], [null, null]);
  const k = socketGlyph(s, 'skill:rift-step', 0, ID); assert.equal(k.ok, false); assert.match(k.message, /nothing in a skill/i);
  s.equipment.armor = normalizeSockets({ id: 'a', name: 'Coat', slot: 'armor', power: 5, tier: 'relic', affixes: [] }); assert.equal(socketGlyph(s, 'armor', 0, ID).ok, true);
  const old: any = freshSave(); old.spellGlyphs = { 'ember-ring': [ID, 'echo'] }; ensureGlyphState(old); assert.deepEqual(old.spellGlyphs['ember-ring'], [ID, 'echo'], 'kept');
  const out = socketGlyph(old, 'ember-ring', 0, null); assert.equal(out.ok, true); assert.equal(old.glyphs[ID], 1, 'and it comes back out');
});

test('Wellspring Ground and Sanctum name the spells that leave a field to stand in (quick spells leave none)', () => {
  for (const id of ['wellspring', 'sanctum']) { const t = FIELD_PASSIVES[id].text; assert.ok(t.includes(LINGERING_NOTE)); for (const n of ['Ember Ring', 'Grave Sun', 'Gravity Well', 'Stillpoint', 'Cinder Dart', 'Fire Burst', 'Kneecapper']) assert.ok(t.includes(n), `${id}: ${n}`); }
  for (const n of ['Ember Ring', 'Grave Sun', 'Gravity Well', 'Stillpoint']) { const sp = Object.values(SPELLS).find((q: any) => q.name === n) as any; assert.ok(sp.lifetime >= 1 && sp.radius > 0, n); }
  for (const n of ['Cinder Dart', 'Fire Burst', 'Kneecapper']) { const sp = Object.values(SPELLS).find((q: any) => q.name === n) as any; assert.ok(sp.lifetime < 1, n); }
});

test('stress: every spell with Echo x2 (and Swift on the vortex), cooldowns wiped every frame for 60 s, a Shadow Clone out: no NaN, nothing unbounded', () => {
  const glyphs: any = {}; for (const id of Object.keys(SPELLS)) glyphs[id] = ['echo', 'echo']; glyphs['cripple-vortex'] = ['echo', 'swift'];
  const g = arena({ stat: 'Focus', foes: [[1.5, 0], [-1.5, 0], [0, 2], [3, 3], [5, 0]], glyphs }), ids = Object.keys(SPELLS); g.save.stats.Finesse = 20;
  let t = 1000, maxFx = 0, maxShots = 0, maxTimers = 0;
  for (let f = 0; f < 60 * 30; f++) {
    t += 1000 / 30; g.lastUpdateNow = t; g.save.magicSkills.cooldowns = {}; g.spellCooldownRemaining = 0; g.player.stamina = g.save.maxStamina; g.player.hp = Math.max(g.player.hp, 50);
    if (!g.shadowCloneActive(t)) g.shadowClone = { ox: 0, oy: 2, until: t + 1e5 };
    for (const e of g.enemies) if (e.dead || e.hp < 1000) Object.assign(e, { dead: false, hp: 50000 });
    for (const id of ['fire-burst', 'kneecapper', 'cripple-vortex', ids[f % ids.length]]) { if (id === 'shadow-clone') continue; try { g.castSpell(id); } catch (err: any) { assert.fail(`${id}: ${err.message}`); } }
    if (f % 6 === 0) g.cloneSwing({ shape: 'arc', range: 1.75, arc: 180, damage: 5 }, { x: 1, y: 0 }, t);
    g.update(1 / 30, idle, t);
    maxFx = Math.max(maxFx, g.effects.length); maxShots = Math.max(maxShots, g.projectiles.length); maxTimers = Math.max(maxTimers, g.glyphTimers.length);
    assert.ok(Number.isFinite(g.player.hp) && Number.isFinite(g.player.stamina), `frame ${f}`);
    for (const e of g.enemies) { assert.ok(Number.isFinite(e.hp), `foe hp, frame ${f}`); assert.ok(crippleStacks(e) <= crippleCap(null)); if (e.cripple) assert.ok(Number.isFinite(e.cripple.power) && e.cripple.power <= CRIPPLE.maxPower); }
    if (g.crippleVortex) assert.ok(Number.isFinite(g.crippleVortex.power) && g.crippleVortex.every >= CRIPPLE_VORTEX.trickle.min);
    for (const fx of g.effects) assert.ok(Number.isFinite(fx.damage) && Number.isFinite(fx.radius), `effect ${fx.id}`);
  }
  assert.ok(maxFx < 400 && maxShots < 400 && maxTimers < 200, `bounded: ${maxFx} effects, ${maxShots} shots, ${maxTimers} timers`);
});
