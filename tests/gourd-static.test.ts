// Static Tide and Conduit (Tim, 2026-12-29; gourd-static.ts): Movement Mastery's affinity for the Bender's Gourd. Pops Soak and
// charge foes, her water blows charge Soaked foes, a full foe discharges through the Soaked foes near it (drying them), and Conduit
// leaves a lingering field on the foes a discharge struck, longest on a lone foe.
import test from 'node:test';
import assert from 'node:assert/strict';
import { GOURD_STATIC, conduitLife, conduitStrength, staticCharge, staticField, staticState, liveMarks, liveFields, liveArcs, staticHit } from '../src/gourd-static.ts';
import { MOVEMENT_MASTERY, masteryAffinity, MASTERY_TEXT } from '../src/movement-mastery.ts';
import { TOOL_FORMS, TOOL_FORM_KEYS } from '../src/lattice-fields.ts';
import { ensureLattice } from '../src/transit-lattice.ts';
import { BOSS_ECHO } from '../src/echoes.ts';
import { cloudItem, soaked, soakFoe, CLOUDFRONT } from '../src/cloudfront.ts';
import { gourdItem, clearGourd } from '../src/benders-gourd.ts';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { createCombatant } from '../src/combat.ts';
import { SPELLS } from '../src/items.ts';
import { drawGourdStatic, GOURD_STATIC_VIEW } from '../src/gourd-static-view.ts';

const S = GOURD_STATIC, D = S.discharge, C = S.charge, M = MOVEMENT_MASTERY, B = BOSS_ECHO;
const OWN = { echo: false, tick: false, imbue: true, rr: 0 };
const idle = { state: { x: 0, y: 0 }, consume: () => false, held: () => false };
function arena({ passives = [M.key], gourd = true, cloud = false, foes = [[11.4, 10], [11.6, 10.6]], boss = false, echoes = [B.caveIn.id], hp = 1e9 } = {}) {
  const s: any = freshSave(); s.seed = 'STATIC'; s.level = 30; s.stats = { ...s.stats, Might: 30, Focus: 2, Finesse: 2 };
  if (gourd) s.equipment.primary = { ...gourdItem(s), power: 40 };
  if (cloud) s.equipment.secondary = cloudItem(s);
  s.perception.aperture = 3255; s.farArray = { listeners: 1 }; ensureLattice(s); s.lattice.extra = { passive: 4, echo: 0 }; s.lattice.passives = [...passives];
  for (const id of echoes) s.echoes.owned[id] = true; s.echoes.equipped = [...echoes];
  const g: any = new Game(s, 0);
  g.map = { ...g.map, width: 32, height: 32, exits: null, objects: [], enemySpawns: [], tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'ash', blocked: false })) };
  g.area = 'dungeon'; Object.assign(g.player, { x: 10, y: 10, facing: 'right', stamina: 60, hp: 80 }); s.maxStamina = 60; s.lastAim = { x: 1, y: 0 };
  g.enemies = foes.map(([x, y], i) => Object.assign(createCombatant('rootBrute', x, y), { id: `foe-${i}`, hp, maxHp: hp, damage: 0, cooldown: 1e9, speed: 0, aggro: true }, boss && i === 0 ? { boss: true, bodyRadius: .7 } : {}));
  g.update(.05, idle, 900); // the first frame settles the gourd's area (benders-gourd.ts tickGourd clears its water once)
  return { s, g, p: g.player };
}
const run = (g, ms, from, input: any = idle) => { for (let t = 0; t < ms; t += 50) g.update(.05, input, from + t); return from + ms; };
const once = (key, x = 1, y = 0) => { let done = false; return { state: { x, y }, held: () => false, consume: (k) => k === key && !done && (done = true) }; };
// Fills `e`'s charge to full with her own water blows (the foe Soaked first). Returns the time.
function fill(g, e, now) { soakFoe(e, now, 5); let n = 0; while (staticCharge(g, e) < C.max && n++ < 40) staticHit(g, e, now, OWN); return now; }
const tick = (g, now) => { g.update(1 / 30, idle, now); return now + 1000 / 30; };

test('the tables: numbers in GOURD_STATIC, the affinity before Storm, Conduit a gourd passive, the text names it', () => {
  assert.ok(Object.isFrozen(S) && Object.isFrozen(C) && Object.isFrozen(D) && Object.isFrozen(S.conduit) && Object.isFrozen(S.pools));
  assert.ok(M.order.indexOf('static') >= 0 && M.order.indexOf('static') < M.order.indexOf('storm'), 'Static Tide is tried before Storm (the Cloudfront)');
  assert.equal(M.names.static, S.name); assert.ok(M.notes.static); assert.match(MASTERY_TEXT.mastery, /Static Tide/);
  assert.ok(TOOL_FORM_KEYS.includes(S.conduitKey)); assert.equal(TOOL_FORMS.conduit.name, 'Conduit'); assert.match(TOOL_FORMS.conduit.text, /Bender's Gourd/);
  assert.equal(conduitLife(1), 3); assert.equal(conduitLife(6), .75); assert.equal(conduitLife(12), .75); assert.equal(conduitLife(0), 3);
  for (let n = 1; n < 8; n++) assert.ok(conduitLife(n + 1) <= conduitLife(n) && conduitStrength(n + 1) <= conduitStrength(n), `fewer foes, longer and stronger (${n})`);
  assert.ok(D.arcs > 0 && D.gapMs > 0 && D.everyMs > 0 && D.range > 0 && D.reach >= D.range && C.max > 0 && C.pop > 0 && C.hit > 0);
});

test('the affinity: the gourd in hand; none without it; nothing fed without Movement Mastery', () => {
  const s: any = freshSave(); s.stats = { ...s.stats, Might: 30, Focus: 2, Finesse: 2 };
  assert.equal(masteryAffinity(s), 'none'); s.equipment.primary = gourdItem(s); assert.equal(masteryAffinity(s), 'static');
  s.equipment.primary = { ...gourdItem(s, true), id: 'primary-benders-gourd-forged-3' }; assert.equal(masteryAffinity(s), 'static', 'a forged gourd');
  s.equipment.secondary = cloudItem(s); assert.equal(masteryAffinity(s), 'static', 'the gourd with the Cloudfront: Static Tide (it Soaks, and lays Storm\'s puddle)');
  s.equipment.primary = null; assert.equal(masteryAffinity(s), 'storm', 'the Cloudfront alone: Storm');
  { const { g } = arena({ passives: [] }); g.update(.05, once('dodge'), 1000); const end = run(g, 600, 1050);
    assert.ok(g.enemies.some((e) => e.hp < e.maxHp), 'the pop struck'); assert.ok(g.enemies.every((e) => !soaked(e, end) && staticCharge(g, e) === 0), 'no Movement Mastery: no Soak, no charge'); assert.equal(g.gourdStaticOn(end), false); }
  { const { g } = arena({ gourd: false }); g.update(.05, once('dodge'), 1000); const end = run(g, 600, 1050);
    assert.ok(g.enemies.some((e) => e.hp < e.maxHp)); assert.ok(g.enemies.every((e) => !soaked(e, end) && staticCharge(g, e) === 0), 'no gourd: no Soak, no charge'); assert.ok(!g.gourdStatic); }
});

test('a pop Soaks the foes it strikes and charges them; her water charges Soaked foes, never dry ones; Echo copies and the clone add none', () => {
  const { g } = arena(); g.update(.05, once('dodge'), 1000); const end = run(g, 300, 1050);
  for (const e of g.enemies) { assert.ok(soaked(e, end), 'Soaked by the pop'); assert.equal(staticCharge(g, e), C.pop, 'one pop: its charge'); }
  const [a, b] = g.enemies; staticHit(g, a, end, OWN); assert.equal(staticCharge(g, a), C.pop + C.hit, 'a water blow');
  staticHit(g, a, end, { ...OWN, tick: true }); assert.equal(staticCharge(g, a), C.pop + C.hit + C.tick, 'a vortex tick');
  staticHit(g, a, end, { ...OWN, echo: true }); staticHit(g, a, end, { ...OWN, clone: true }); assert.equal(staticCharge(g, a), C.pop + C.hit + C.tick, 'Echo copies and the clone add none');
  // through the real blow: game.gourdBlow on a Soaked foe charges it
  g.gourdBlow(b, 10, end, 0, b.x + .5, b.y + .45, OWN); assert.equal(staticCharge(g, b), C.pop + C.hit, 'game.gourdBlow charges');
  const { g: h } = arena(); h.gourdBlow(h.enemies[0], 10, 1000, 0, 11, 10, OWN); assert.equal(staticCharge(h, h.enemies[0]), 0, 'a dry foe builds nothing');
});

test('discharge at full: the pulse strikes the foe, its charge and Soak are spent; it waits its gap', () => {
  const { g } = arena({ foes: [[12, 10]] }), e = g.enemies[0]; let now = fill(g, e, 1000);
  assert.equal(staticCharge(g, e), C.max); assert.equal(staticState(g).discharges, 0, 'never inside the blow that filled it');
  const hp = e.hp; now = tick(g, now);
  assert.equal(staticState(g).discharges, 1); assert.ok(e.hp < hp, 'the pulse struck'); assert.equal(staticCharge(g, e), 0); assert.ok(!soaked(e, now), 'the Soak is spent');
  assert.ok(liveArcs(g) === 0, 'a lone foe: no arcs'); assert.ok(staticState(g).burst.life > 0, 'its burst');
  // filled again at once: it waits out its gap (the per-foe gap; the shared wait is shorter)
  fill(g, e, now); for (let t = 0; t < D.gapMs - 200; t += 1000 / 30) now = tick(g, now);
  assert.equal(staticState(g).discharges, 1, 'inside its gap'); soakFoe(e, now, 5); for (let t = 0; t < 400; t += 1000 / 30) now = tick(g, now); assert.equal(staticState(g).discharges, 2, 'after its gap');
  // charge left unfed drains away
  const { g: h } = arena({ foes: [[12, 10]] }), f = h.enemies[0]; soakFoe(f, 1000, 20); staticHit(h, f, 1000, OWN); let t2 = 1000;
  for (let i = 0; i < (C.keep + 1) * 30; i++) { soakFoe(f, t2, 20); t2 = tick(h, t2); } assert.equal(staticCharge(h, f), 0, 'drained'); assert.equal(liveMarks(h), 0);
});

test('the arcs reach only Soaked foes in range, conduit to conduit, and dry every foe they strike; conduits keep part of their charge', () => {
  // A: the source; B within range of A; C within range of B only (a second hop); E Soaked but beyond range of all; F dry beside A
  const { g } = arena({ foes: [[12, 10], [12 + D.range * .8, 10], [12 + D.range * 1.6, 10], [12, 10 + D.range * 2.5], [12, 11]] });
  const [A, Bf, Cf, E, F] = g.enemies; let now = 1000; for (const e of [Bf, Cf, E]) { soakFoe(e, now, 5); staticHit(g, e, now, OWN); }
  fill(g, A, now); const hp = g.enemies.map((e) => e.hp); now = tick(g, now);
  assert.ok(A.hp < hp[0] && Bf.hp < hp[1] && Cf.hp < hp[2], 'the source, its conduit and the next conduit on');
  assert.equal(E.hp, hp[3], 'a Soaked foe out of range: untouched'); assert.equal(F.hp, hp[4], 'a dry foe beside it: untouched');
  assert.ok(hp[0] - A.hp > hp[1] - Bf.hp, 'the source takes the larger share');
  for (const e of [A, Bf, Cf]) assert.ok(!soaked(e, now), 'dried'); assert.ok(soaked(E, now), 'the far foe keeps its Soak');
  assert.equal(staticCharge(g, Bf), C.hit * D.conduitKeep, 'a conduit keeps its share'); assert.equal(liveArcs(g), 2, 'two arcs drawn');
  staticHit(g, Bf, now, OWN); assert.equal(staticCharge(g, Bf), C.hit * D.conduitKeep, 'dry: no charge until it is Soaked again');
  // bosses take the arcs but are never moved
  const { g: h } = arena({ foes: [[12, 10], [13, 10]], boss: true }), [bs, o] = h.enemies, at = [bs.x, bs.y]; soakFoe(bs, 1000, 5); fill(h, o, 1000); const bhp = bs.hp; tick(h, 1000);
  assert.ok(bs.hp < bhp, 'the boss took the arc'); assert.deepEqual([bs.x, bs.y], at, 'never moved');
});

test('the chain is bounded: at most `arcs` + 1 foes a discharge, fixed pools, one discharge per shared wait', () => {
  const foes = Array.from({ length: 14 }, (_, i) => [11 + (i % 4) * .6, 9 + Math.floor(i / 4) * .6]);
  const { g } = arena({ foes }); let now = 1000; for (const e of g.enemies) fill(g, e, now);
  const hp = g.enemies.map((e) => e.hp); now = tick(g, now);
  const struck = g.enemies.filter((e, i) => e.hp < hp[i]).length; assert.equal(struck, D.arcs + 1, `struck ${struck}`); assert.equal(staticState(g).discharges, 1, 'one discharge in the shared wait');
  const K = staticState(g); assert.equal(K.marks.length, S.pools.marks); assert.equal(K.fields.length, S.pools.fields); assert.equal(K.arcs.length, S.pools.arcs); assert.equal(K.picks.length, D.arcs + 1);
  assert.ok(K.picks.every((q) => q === null), 'the pick list is let go'); assert.ok(liveMarks(g) <= S.pools.marks);
});

test('the Cloudfront benefits: the Soak is its own Soaked (its bolts strike harder); Storm\'s puddle is still laid', () => {
  const { g } = arena({ cloud: true }); assert.equal(masteryAffinity(g.save), 'static');
  g.update(.05, once('dodge'), 1000); const end = run(g, 300, 1050);
  assert.ok(g.enemies.every((e) => soaked(e, end)), 'Soaked: the Cloudfront reads it as its rain\'s'); assert.ok(CLOUDFRONT.soaked.damage > 1);
  assert.equal(g.cloudfront.puddles.filter((d) => d.on && d.storm).length, 1, 'Storm\'s puddle');
  assert.ok(g.enemies.every((e) => staticCharge(g, e) === C.pop), 'and charged');
});

test('Conduit: a lingering field on the struck foes, longer and stronger with fewer foes; none without it', () => {
  const field = (n, conduit) => { const foes = Array.from({ length: n }, (_, i) => [12 + (i % 3) * .5, 10 + Math.floor(i / 3) * .5]); const { g } = arena({ foes, passives: conduit ? [M.key, S.conduitKey] : [M.key] }); let now = 1000;
    for (const e of g.enemies) soakFoe(e, now, 5); fill(g, g.enemies[0], now); now = tick(g, now); const K = staticState(g); return { g, now, f: K.fields.find((q) => q.foe === g.enemies[0]) }; };
  { const { g, f } = field(1, false); assert.equal(liveFields(g), 0, 'no Conduit, no field'); assert.ok(!f); }
  const one = field(1, true), six = field(6, true);
  assert.ok(Math.abs(staticField(one.g, one.g.enemies[0]) - (3 - 1 / 30)) < 1e-6, 'a lone foe: 3 s'); assert.ok(Math.abs(six.f.max - .75) < 1e-9, 'six foes: .75 s'); assert.equal(liveFields(six.g), 6);
  assert.ok(Math.abs(six.f.power / one.f.power - .25) < 1e-9, 'six foes: a quarter as strong');
  // it ticks: damage over time, then it ends
  let { g, now } = one; const e = g.enemies[0], hp = e.hp; for (let i = 0; i < 30; i++) now = tick(g, now); assert.ok(e.hp < hp, 'the field strikes');
  for (let i = 0; i < 90; i++) now = tick(g, now); assert.equal(liveFields(g), 0, 'and lingers no longer than its life');
  // refreshing never stacks
  const r = field(1, true), q = staticState(r.g).fields.filter((x) => x.foe === r.g.enemies[0]); assert.equal(q.length, 1);
});

test('pause and resume: a pause holds every charge and field; the state is runtime only (a reload starts afresh); clearGourd drops it', () => {
  const { g, s } = arena({ passives: [M.key, S.conduitKey], foes: [[12, 10], [13, 10]] }); let now = 1000; const [a, b] = g.enemies;
  soakFoe(b, now, 30); staticHit(g, b, now, OWN); fill(g, a, now); now = tick(g, now); const left = staticField(g, a), cb = staticCharge(g, b);
  assert.ok(left > 0 && cb > 0); g.setPaused(true, now); for (let i = 0; i < 90; i++) g.update(1 / 30, idle, now + i * 33);
  g.setPaused(false, now + 60000); assert.equal(staticField(g, a), left, 'the field held'); assert.equal(staticCharge(g, b), cb, 'the charge held');
  const saved = migrateSave(structuredClone(s)); const h: any = new Game(saved, now); assert.ok(!h.gourdStatic, 'never saved'); assert.equal(JSON.stringify(saved).includes('gourdStatic'), false);
  clearGourd(g); assert.equal(liveMarks(g) + liveFields(g) + liveArcs(g), 0, 'clearGourd clears it');
});

test('drawing: both views and reduced motion, no throw, nothing grows', () => {
  const { g } = arena({ passives: [M.key, S.conduitKey], foes: [[12, 10], [13, 10], [12.5, 11]] }); let now = 1000; for (const e of g.enemies) { soakFoe(e, now, 5); staticHit(g, e, now, OWN); } fill(g, g.enemies[0], now); now = tick(g, now);
  const calls: any = { n: 0 }, ctx: any = new Proxy({}, { get: (t, k) => (k in t ? t[k] : (calls.n++, () => {})), set: (t, k, v) => { t[k] = v; return true; } });
  const toScreen = (q) => [q.x * 40, q.y * 40]; let captured = 0; const floor = { captureActor: () => (captured++, true) };
  for (const reduce of [false, true]) { g.presentation = { ...(g.presentation || {}), reduceMotion: reduce }; drawGourdStatic(ctx, g, toScreen, 40, now / 1000); drawGourdStatic(ctx, g, toScreen, 40, now / 1000, floor); }
  assert.ok(calls.n > 0 && captured > 0, 'drawn, and the arcs lifted in Close View'); assert.ok(Object.isFrozen(GOURD_STATIC_VIEW));
});

test('60 s soak: every spell cast with cooldowns wiped, a dodge and a fist every frame, the Cloudfront and Conduit: no NaN, bounded', () => {
  const pops = [B.caveIn.id, B.shear.id, B.gloam.id, 'tremorWorm', 'voidWalker', 'briarStag'];
  const foes = [[11, 10], [12, 10.5], [11.5, 9.4], [13, 10], [10, 11.5], [12.4, 11.2], [11.2, 8.6]];
  const { s, g, p } = arena({ passives: [M.key, S.conduitKey], cloud: true, echoes: pops, foes }); s.maxStamina = 5000; s.maxHp = 1e6;
  const spells = Object.keys(SPELLS); let now = 1000, maxDis = 0;
  for (let i = 0; i < 60 * 30; i++) {
    now += 1000 / 30; p.hp = 1e6; p.stamina = 5000; p.dodgeReadyAt = 0; p.dodgeUntil = Math.min(p.dodgeUntil || 0, now); p.masteryBurstAt = 0; p.attackReadyAt = 0;
    for (const k of ['echoCaveReadyAt', 'echoShearReadyAt', 'echoGloamReadyAt', 'echoVoidReadyAt']) p[k] = 0;
    s.equippedSpell = spells[i % spells.length]; const cds = (s.magicSkills ||= {}).cooldowns ||= {}; for (const k of Object.keys(cds)) cds[k] = 0;
    g.update(1 / 30, { state: { x: i % 2 ? 1 : -1, y: .3 }, held: (k) => k === 'attack' && i % 40 < 30, reset() {}, consume: (k) => k === 'dodge' || k === 'spell' || k === 'attack' }, now);
    for (const e of g.enemies) { assert.ok(Number.isFinite(e.hp) && Number.isFinite(e.x) && Number.isFinite(e.y), `NaN at frame ${i}`); e.hp = Math.max(e.hp, 1e8); }
    const K = g.gourdStatic; if (K) { assert.equal(K.marks.length, S.pools.marks); assert.equal(K.fields.length, S.pools.fields); assert.equal(K.arcs.length, S.pools.arcs); for (const m of K.marks) assert.ok(Number.isFinite(m.charge) && m.charge >= 0 && m.charge <= C.max); for (const f of K.fields) assert.ok(Number.isFinite(f.left + f.power + f.tick)); }
    maxDis = Math.max(maxDis, K?.discharges || 0);
  }
  assert.ok(maxDis > 20, `it discharged (${maxDis})`); assert.ok(maxDis <= 60 * 1000 / D.everyMs + 1, 'never past the shared wait');
  assert.equal(g.cloudfront.puddles.length, 8, 'the puddle pool never grows');
});
