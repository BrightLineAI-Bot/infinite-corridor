// Forestroke fills the Moon Phase gauge (Tim, 2026-12-28: "maybe one Forestroke fills your Moon Phase gauge partly, so two
// Forestrokes fill it up, and then you can transform"; moonbeam.ts MOONBEAM.forestroke, spell-cast.ts forestrokeMoves step 4).
// Before, a Forestroke with the Moon Phase in hand had nothing to release and was refused. Now, in its rapier form, a cast is one
// move paid as MOONBEAM.forestroke.swings swings that adds MOONBEAM.forestroke.gauge points (x Brimming); two fill it from empty and
// the full charge then takes the great form as ever. The great form refuses with Forestroke's own line. Also: Moonbeam and Moon
// Phase are exempt from the death drain (game.ts DEATH_EMPTIES), while the other gauges still empty.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/game.ts';
import { SPELLS } from '../src/items.ts';
import { moonbeamItem } from '../src/moonbeam-find.ts';
import { MOONBEAM, moonbeamState, moonbeamHud, moonbeamForestrokeReady, moonbeamPress, tickMoonbeam } from '../src/moonbeam.ts';
import { FORESTROKE, forestrokeCost } from '../src/brawler-spells.ts';
import { forestrokeMoves, forestrokeCostNow } from '../src/spell-cast.ts';
import { normalizeSockets, socketGlyph, meterFillScale } from '../src/glyphs.ts';
import { snapshotSave, splitSnapshot, assembleSave, validateJourney } from '../src/persistence.ts';
import { arena, run, frame } from './gourd-helpers.ts';

const ID = 'forestroke', KEY = 'spell:forestroke', MB = MOONBEAM.forestroke;
function room({ awakened = true, brimming = 0 } = {}) {
  const r = arena({ foeAt: 1.3, hp: 1e9 });
  r.s.equipment.primary = { ...moonbeamItem(r.s), ...(awakened ? { awakened: { resonance: 'wildfire', version: 1 } } : {}) };
  if (brimming) { r.s.equipment.primary = normalizeSockets(r.s.equipment.primary); for (let i = 0; i < brimming; i++) { r.s.glyphs.brimming = (r.s.glyphs.brimming || 0) + 1; assert.equal(socketGlyph(r.s, 'melee', i, 'brimming').ok, true); } }
  r.s.moonbeam = { v: 1, gauge: 0, uses: 0, daggers: 0 }; r.g.player.attackReadyAt = 0; r.g.player.stamina = r.s.maxStamina;
  return r;
}
const cast = (g: any, clock: any) => { g.lastUpdateNow = clock.t; return g.castSpell(ID); };
const cds = (s: any) => (s.magicSkills ||= {}).cooldowns ||= {};
const price = (s: any) => forestrokeCost(s.maxStamina, MB.swings);

test('one data table: half the gauge a cast, a move of three swings, so two casts fill it', () => {
  assert.ok(Object.isFrozen(MB)); assert.deepEqual({ ...MB }, { gauge: 50, swings: 3 });
  assert.equal(Math.ceil(MOONBEAM.gauge.max / MB.gauge), 2, 'two Forestrokes fill the gauge from empty');
  assert.match(SPELLS[ID].text, /Moon Phase in its rapier form it adds half the Moon Phase gauge/);
});

test('two Forestrokes fill the gauge from empty, each paying and cooling down as any Forestroke; then the full charge transforms', () => {
  const { g, s, clock } = room(), max = s.maxStamina;
  assert.ok(moonbeamForestrokeReady(g)); const dry = forestrokeMoves(g); assert.deepEqual([dry.moves, dry.swings], [1, MB.swings]);
  assert.equal(forestrokeCostNow(g), price(s), 'the HUD cost is the formula for three swings');
  assert.equal(cast(g, clock), true, g.message); assert.equal(s.moonbeam.gauge, MB.gauge); assert.equal(s.moonbeam.uses, 0, 'no transform on the cast');
  assert.equal(g.player.stamina, max - price(s)); assert.equal(cds(s)[KEY], g.spellCooldownFor(SPELLS[ID])); assert.ok(cds(s)[KEY] > 0);
  assert.match(g.message, /1 move released/); assert.match(g.message, /gauge stands at 50/);
  // recovering, no bypass state: refused, nothing changes
  const sta = g.player.stamina; assert.equal(cast(g, clock), false); assert.match(g.message, /recovers in/); assert.equal(s.moonbeam.gauge, MB.gauge); assert.equal(g.player.stamina, sta);
  cds(s)[KEY] = 0; g.player.stamina = max; assert.equal(cast(g, clock), true, g.message);
  assert.equal(s.moonbeam.gauge, MOONBEAM.gauge.max); assert.equal(s.moonbeam.uses, 0); assert.match(g.message, /gauge is full: hold a full charge/);
  // full: nothing to fill, so the cast is refused and costs nothing
  cds(s)[KEY] = 0; g.player.stamina = max; assert.equal(cast(g, clock), false); assert.equal(g.message, FORESTROKE.messages.none); assert.equal(g.player.stamina, max); assert.ok(!(cds(s)[KEY] > 0));
  // the existing full-charge path takes the great form
  frame(g, clock, 'attack', 'attack'); run(g, clock, 1500, 'attack'); frame(g, clock);
  assert.equal(s.moonbeam.uses, MOONBEAM.uses); assert.equal(s.moonbeam.gauge, 0); assert.equal(moonbeamHud(g).form, 'great');
});

test('the great form has no gauge to fill: refused with Forestroke\'s own line, nothing paid, no cooldown', () => {
  const { g, s, clock } = room(); s.moonbeam.uses = 4; s.moonbeam.gauge = 30; const max = s.maxStamina;
  assert.equal(moonbeamForestrokeReady(g), false); assert.equal(forestrokeMoves(g).moves, 0); assert.equal(forestrokeCostNow(g), 0);
  assert.equal(cast(g, clock), false); assert.equal(g.message, FORESTROKE.messages.none);
  assert.deepEqual([s.moonbeam.gauge, s.moonbeam.uses], [30, 4]); assert.equal(g.player.stamina, max); assert.ok(!(cds(s)[KEY] > 0));
  // not in hand (the tool slot active): nothing either
  const o = room(); o.s.activeWeaponSlot = 'secondary'; assert.equal(moonbeamForestrokeReady(o.g), false);
});

test('the bypass rules: under Essence Walk or Heavenly Pact a recovering cast fills for double the cost, the cooldown left as it was', () => {
  for (const st of ['essenceUntil', 'pactUntil']) {
    const { g, s, clock } = room(); assert.equal(cast(g, clock), true); const left = cds(s)[KEY]; g.player.stamina = s.maxStamina;
    g[st] = clock.t + 5000; assert.equal(cast(g, clock), true, `${st}: ${g.message}`);
    assert.equal(s.moonbeam.gauge, MOONBEAM.gauge.max, st); assert.equal(g.player.stamina, s.maxStamina - 2 * price(s), st); assert.equal(cds(s)[KEY], left, st);
    assert.match(g.message, /2x while recovering/);
  }
});

test('Brimming applies as to every gauge gain; an unawakened Moon Phase is refused (it cannot transform: nothing to fill for)', () => {
  const b = room({ brimming: 2 }), k = meterFillScale(b.s); assert.ok(k > 1);
  assert.equal(cast(b.g, b.clock), true); assert.ok(Math.abs(b.s.moonbeam.gauge - MB.gauge * k) < 1e-9, `${b.s.moonbeam.gauge}`);
  cds(b.s)[KEY] = 0; assert.equal(cast(b.g, b.clock), true); assert.equal(b.s.moonbeam.gauge, MOONBEAM.gauge.max, 'capped');
  // Tim, 2026-12-28: "there's no need to fill up the unawakened moon phase, that doesn't really do anything"
  const u = room({ awakened: false }), sta = u.g.player.stamina; assert.equal(moonbeamForestrokeReady(u.g), false);
  assert.equal(cast(u.g, u.clock), false); assert.equal(u.s.moonbeam.gauge, 0); assert.equal(u.g.player.stamina, sta, 'nothing paid'); assert.ok(!(cds(u.s)[KEY] > 0), 'no cooldown');
  assert.match(u.g.message, new RegExp(FORESTROKE.messages.none.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
});

// Tim, 2026-12-28: "a mild buff on the rapier damage if you're at full gauge but don't transform... like 5%... it's always a choice".
test('a full gauge held on an awakened rapier: its blows strike MOONBEAM.fullGauge.damage harder; not below full, not unawakened', () => {
  assert.equal(MOONBEAM.fullGauge.damage, .05); assert.ok(Object.isFrozen(MOONBEAM.fullGauge));
  const tap = (gauge: number, awakened: boolean) => {
    const g: any = { save: { equipment: { primary: { id: MOONBEAM.key, ...(awakened ? { awakened: { resonance: 'wildfire', version: 1 } } : {}) } }, activeWeaponSlot: 'primary', moonbeam: { v: 1, gauge, uses: 0, daggers: 0 } },
      player: { x: 0, y: 0, hp: 100, stamina: 100 }, enemies: [{ id: 'e0', x: 1, y: 0, hp: 1e9 }], area: 'test', map: { levelId: 'root' }, time: 0, dealt: 0,
      moonbeamPower: () => 100, moonbeamReach: (n: number) => n, moonbeamCooldownScale: () => 1, moonbeamAim: (d: any) => d || { x: 1, y: 0 }, moonbeamChargeScale: () => 1, moonbeamOpen: () => true,
      moonbeamMove() { return true; }, moonbeamBlow(e: any, n: number) { const a = Math.min(e.hp, n); e.hp -= a; this.dealt += a; return a; }, areaId: () => 'one' };
    assert.equal(moonbeamPress(g, 0, { x: 1, y: 0 }, 'attack'), true);
    for (let i = 0; i < 70; i++) { g.time += 10; tickMoonbeam(g, .01, g.time, { held: () => false }); }
    assert.ok(g.dealt > 0); return g.dealt;
  };
  const base = tap(0, true), held = tap(MOONBEAM.gauge.max, true), almost = tap(MOONBEAM.gauge.max - 1, true), sleeper = tap(MOONBEAM.gauge.max, false);
  assert.ok(Math.abs(held / base - (1 + MOONBEAM.fullGauge.damage)) < 1e-9, `${held / base}`);
  assert.equal(almost, base, 'short of full: no buff'); assert.equal(sleeper, base, 'unawakened: no buff');
});

test('a partial gauge saves and reloads; the second cast on the reloaded journey fills it', () => {
  const { g, s, clock } = room(); assert.equal(cast(g, clock), true); run(g, clock, 200);
  const { main, puts } = splitSnapshot(snapshotSave(g.exportSnapshot(clock.t)));
  const v = validateJourney(assembleSave(structuredClone(main), new Map(structuredClone(puts)))); assert.equal(v.health, 'healthy', v.error);
  assert.equal(v.save.moonbeam.gauge, MB.gauge); assert.equal(v.save.schemaVersion ?? 14, s.schemaVersion ?? 14);
  const h: any = new Game(v.save, 500000); h.player.stamina = h.save.maxStamina; cds(h.save)[KEY] = 0; h.lastUpdateNow = 500000;
  assert.equal(h.castSpell(ID), true, h.message); assert.equal(h.save.moonbeam.gauge, MOONBEAM.gauge.max);
});

test('Moonbeam and Moon Phase survive a death; the other gauges still empty', () => {
  const { g, s, clock } = room(); assert.equal(cast(g, clock), true);
  s.moonbeam.uses = 0; s.moonbeam.daggers = 1; moonbeamState(g).tapHits = 1; s.mageMeter = { pips: 2, hits: 1 };
  g.player.chopSwings = 2;
  g.resolveDeath(clock.t, { state: { x: 0, y: 0 }, consume: () => false, held: () => false });
  assert.deepEqual([s.moonbeam.gauge, s.moonbeam.uses, s.moonbeam.daggers], [MB.gauge, 0, 1], 'the Moon Phase kept');
  assert.equal(moonbeamState(g).tapHits, 1, 'the tap count kept');
  assert.equal(s.mageMeter.pips, 0, 'the Mage meter still empties'); assert.equal(Number(g.player.chopSwings) || 0, 0, 'Triceratops Chop still empties');
  // and the great form's uses survive the other death path too
  const o = room(); o.s.moonbeam.uses = 7; o.s.moonbeam.gauge = 40; o.g.player.hp = 0; o.g.recoverFromDeath(o.clock.t);
  assert.deepEqual([o.s.moonbeam.gauge, o.s.moonbeam.uses], [40, 7]);
});

test('60 s of casts with the cooldown wiped every frame: finite, the gauge in range, the pools fixed', () => {
  const { g, s, clock } = room(), k = moonbeamState(g), sizes = [k.shots.length, k.queue.length, k.flashes.length];
  let casts = 0, fills = 0;
  for (let i = 0; i < 3600; i++) {
    cds(s)[KEY] = 0; g.player.stamina = s.maxStamina; if (cast(g, clock)) casts++;
    if (s.moonbeam.gauge >= MOONBEAM.gauge.max) { fills++; s.moonbeam.gauge = 0; }
    frame(g, clock);
    assert.ok(Number.isFinite(s.moonbeam.gauge) && s.moonbeam.gauge >= 0 && s.moonbeam.gauge <= MOONBEAM.gauge.max);
    assert.ok(Number.isFinite(g.player.stamina) && g.player.stamina >= 0);
  }
  assert.ok(casts > 1000 && fills > 500, `${casts} casts, ${fills} fills`);
  assert.deepEqual([k.shots.length, k.queue.length, k.flashes.length], sizes);
  for (const v of Object.values(cds(s))) assert.ok(Number.isFinite(v as number));
});
