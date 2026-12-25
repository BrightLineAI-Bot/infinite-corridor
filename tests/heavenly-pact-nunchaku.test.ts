// Heavenly Pact and the fist kit's tools (Tim, 2026-12-24: "the nunchaku should count under Heavenly Pact... it'll take stamina
// to swing the nunchaku, so it's a high-risk high-reward thing"; "a big weapon in one hand and... in your off hand you just have
// a nunchaku"): while the window is open each Nunchaku press, beside any weapon, pays its own class (brawler-spells.ts
// HEAVENLY_PACT.tools / classes.nunchaku), is refused without the stamina (before Shadow Boxing's carry), and its main slash
// carries a strike of pactShare x the plain slash onto the first foe it reaches. Every other tool stays outside. No cap (Tim:
// "just let it play out"); the measured loop on his build is a sanity band, not a target.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game, characterStats, regionalScale } from '../src/game.ts';
import { regionalThreat } from '../src/world.ts';
import { HEAVENLY_PACT as P, pactCost, pactShare, pactToolClass, pactWeaponSource } from '../src/brawler-spells.ts';
import { BRAWLER, IRON_FISTS } from '../src/brawler-spells.ts';
import { NUNCHAKU, nunchakuState, nunchakuItem } from '../src/tool-nunchaku.ts';
import { activeSkill } from '../src/constellation.ts';
import { wayfarerDamage } from '../src/combat.ts';
import { arena, frame, run } from './nunchaku-helpers.ts';
import { moonbeamItem } from '../src/moonbeam-find.ts';
import { moonbeamCancelTap } from '../src/moonbeam.ts';

const S = NUNCHAKU.slash;
const cleaver = () => ({ id: 'primary-verge-cleaver', name: 'Verge Cleaver', slot: 'primary', power: 10, property: 'impact', tier: 'rare', affixes: [] });
const press = (g: any, t: number, dir: any = { x: 1, y: 0 }) => { g.lastUpdateNow = t; return g.brawlerTool('nunchaku', t, dir); };
const pact = (g: any, t: number) => { g.pactUntil = t + P.seconds * 1000; };
const full = (g: any) => { g.player.stamina = g.save.maxStamina; };
const ncost = (g: any) => pactCost(g.save.maxStamina, 'nunchaku');
// One press at `t` and what the foe lost by the end of its slash.
function slash(g: any, clock: any, dir: any = { x: 1, y: 0 }) { const e = g.enemies[0], hp = e.hp; g.toolReadyAt = 0; g.fistRecoverUntil = 0; const ok = press(g, clock.t, dir); run(g, clock, 200); return { ok, lost: hp - e.hp }; }

test('the table: the Nunchaku is the fist kit\'s one tool, in a class of its own; every other tool is outside', () => {
  assert.deepEqual(JSON.parse(JSON.stringify(P.tools)), { nunchaku: 'nunchaku' });
  assert.equal(pactToolClass('nunchaku'), 'nunchaku'); for (const k of ['hammerfall', 'great-sweep', 'skull-clamp', 'orrery', undefined, 'nonsense']) assert.equal(pactToolClass(k as any), null, String(k));
  assert.equal(pactCost(310, 'nunchaku'), 16); assert.ok(Math.abs(pactShare(310, 'nunchaku') - 24) < 1e-9); assert.ok(Math.abs(pactShare(310, 'nunchaku', true) - 56) < 1e-9, 'woven with the fists: fistsPerPoint'); assert.equal(pactShare(310, 'light', true), pactShare(310, 'light'), 'a class without fistsPerPoint reads perPoint'); assert.equal(pactShare(1e9, 'nunchaku'), P.max, 'bounded by max');
  assert.equal(pactWeaponSource({ glyphHost: 'tool', brawler: true }), false, 'the slash itself never spends the weapon\'s strike');
});

test('with the fists: a press pays its class and carries the strike only inside the window; outside it is free', () => {
  const plain = (() => { const { g, clock } = arena(); full(g); const r = slash(g, clock); assert.equal(g.player.stamina, g.save.maxStamina, 'no window: free'); assert.equal(g.pactSwings || 0, 0); return r.lost; })();
  const { g, clock } = arena(); pact(g, clock.t); full(g); const st = g.player.stamina, want = wayfarerDamage(g.pactToolStrikePower(g.toolPower() * S.share, 'nunchaku', true)); assert.equal(P.classes.nunchaku.fistsPerPoint, 3.5);
  g.toolReadyAt = 0; g.fistRecoverUntil = 0; const e = g.enemies[0], hp0 = e.hp; assert.equal(press(g, clock.t), true); assert.ok(Math.abs(st - g.player.stamina - ncost(g)) < 1e-6, 'one press, one cost');
  run(g, clock, 200); const r = { lost: hp0 - e.hp }; assert.equal(g.pactSwings, 1);
  assert.ok(Math.abs(r.lost - plain - want) <= 2, `plain ${plain}, under the pact ${r.lost} (strike ${want})`);
  assert.equal(nunchakuState(g).strikes.some((k: any) => k.on), false);
  // past the window: free again
  g.pactUntil = clock.t - 1; full(g); const r2 = slash(g, clock); assert.equal(g.pactSwings, 1); assert.ok(Math.abs(r2.lost - plain) <= 2);
});

test('without the stamina a press is refused outright: no slash, no gate taken, no Shadow Boxing carry', () => {
  const { g, clock } = arena({ foeAt: 3.5 }); g.boxingUntil = 1e12; pact(g, clock.t); g.player.stamina = ncost(g) - 1;
  const x0 = g.player.x, ready = g.toolReadyAt || 0, hp = g.enemies[0].hp;
  g.toolReadyAt = 0; g.fistRecoverUntil = 0; assert.equal(press(g, clock.t, null), false); assert.equal(g.player.x, x0, 'not carried'); assert.equal(g.toolReadyAt || 0, 0, 'the gate untouched'); void ready;
  assert.match(g.message, /Heavenly Pact/); for (let i = 0; i < 12; i++) { g.player.stamina = Math.min(g.player.stamina, ncost(g) - 1); frame(g, clock); } assert.equal(g.enemies[0].hp, hp); assert.equal(g.pactSwings || 0, 0);
  g.player.stamina = ncost(g); g.toolReadyAt = 0; assert.equal(press(g, clock.t, null), true); assert.ok(g.player.x > x0 + 1, 'with the stamina it carries'); run(g, clock, 200); assert.ok(g.enemies[0].hp < hp); assert.equal(g.pactSwings, 1);
});

test('the fists\' own strike and the nunchaku\'s never spend each other; each punch and press pays its own', () => {
  const { g, clock } = arena({ foeAt: 25 }); pact(g, clock.t); full(g); frame(g, clock, 'attack'); run(g, clock, 200); const armed = g.pactArmed; assert.ok(armed, 'a punch thrown at nothing keeps its strike');
  g.enemies[0].x = 11.2; g.toolReadyAt = 0; g.fistRecoverUntil = 0; const before = g.pactSwings; press(g, clock.t); run(g, clock, 60);
  assert.equal(g.pactSwings, before + 1); assert.equal(g.pactArmed, armed, 'the slash did not spend the fist\'s strike');
});

test('other tools stay outside: Hammerfall and the Great Sweep pay nothing and strike nothing under the pact', () => {
  for (const key of ['secondary-hammerfall', 'secondary-great-sweep']) {
    const { g, clock } = arena(); g.save.equipment.secondary = { id: key, name: key === 'secondary-hammerfall' ? 'Hammerfall' : 'Great Sweep', slot: 'secondary', power: 10, tier: 'rare', affixes: [] };
    pact(g, clock.t); full(g); g.toolReadyAt = 0; frame(g, clock, 'tool'); run(g, clock, 600);
    assert.equal(g.player.stamina, g.save.maxStamina, `${key}: free`); assert.equal(g.pactSwings || 0, 0, key);
  }
});

test('as a sidearm (a Verge Cleaver in hand): Shadow Boxing carries the press, the pact pays and strikes, and it keeps a beat of its own', () => {
  const { g, clock } = arena({ primary: cleaver(), foeAt: 3.5 }); assert.equal(g.fistsEquipped(), false);
  g.boxingUntil = 1e12; pact(g, clock.t); full(g); const x0 = g.player.x, hp = g.enemies[0].hp, st = g.player.stamina;
  g.toolReadyAt = 0; assert.equal(press(g, clock.t, null), true); assert.ok(g.player.x > x0 + 1, `carried from ${x0} to ${g.player.x}`); assert.ok(Math.abs(st - g.player.stamina - ncost(g)) < 1e-6, 'paid the nunchaku\'s class, not the cleaver\'s');
  const fx = g.effects.filter((f: any) => f.kind === 'nunchaku').pop(); assert.equal(fx.damage, Math.round(g.toolPower() * S.share * (1 + BRAWLER['shadow-boxing'].damage)), 'Shadow Boxing\'s share'); assert.equal(fx.healShare, BRAWLER['shadow-boxing'].heal);
  run(g, clock, 200); assert.equal(g.pactSwings, 1);
  const strike = wayfarerDamage(g.pactToolStrikePower(g.toolPower() * S.share, 'nunchaku')), woven = wayfarerDamage(g.pactToolStrikePower(g.toolPower() * S.share, 'nunchaku', true));
  assert.ok(hp - g.enemies[0].hp >= strike && hp - g.enemies[0].hp < woven, `${hp - g.enemies[0].hp}: the sidearm's strike (${strike}), never the fists' woven one (${woven})`);
  // its own beat: a press as it comes back is on the beat (x beatShare)
  const B = g.fistBeat; assert.ok(B && B.opens >= g.toolReadyAt - 1, 'the beat opens as the nunchaku comes back');
  while (clock.t < B.opens + 5) frame(g, clock); full(g); assert.equal(press(g, clock.t), true); assert.match(g.message, /Perfect timing/);
  const on = g.effects.filter((f: any) => f.kind === 'nunchaku').pop(); assert.equal(on.onBeat, true); assert.equal(on.damage, Math.round(g.toolPower() * S.share * IRON_FISTS.beatShare * (1 + BRAWLER['shadow-boxing'].damage)));
  assert.equal(nunchakuState(g).links, 0, 'no links beside the cleaver');
  // the cleaver keeps its own: its swing pays its heavy class
  run(g, clock, 600); g.enemies[0].x = g.player.x + 1.2; g.enemies[0].y = g.player.y; full(g); g.boxingUntil = 0; g.player.attackReadyAt = 0; g.lastUpdateNow = clock.t; const n = g.pactSwings, s0 = g.player.stamina;
  g.primaryAttack(clock.t, { x: 1, y: 0 }); assert.equal(g.pactSwings, n + 1); assert.equal(g.pactClass(), 'heavy'); assert.ok(Math.abs(s0 - g.player.stamina - pactCost(g.save.maxStamina, 'heavy')) < 1e-6);
  // a dodge or cast clears the sidearm's beat
  g.cancelFists(clock.t); assert.equal(g.fistBeat, null);
});

// The animation cancel (Tim, 2026-12-24, in and outside the pact): a Nunchaku press that interrupts the weapon's pending blow lands
// it at once instead of dropping it (it used to be cancelled and lost), and the weapon is ready again at once (light-weaving).
function cancelRun(mode: 'alone' | 'cancel' | 'nun', withPact = false) {
  const { g, clock } = arena({ primary: cleaver(), foeAt: 1.2 }); run(g, clock, 100); const e = g.enemies[0], hp = e.hp; if (withPact) { pact(g, clock.t); full(g); }
  if (mode !== 'nun') { g.lastUpdateNow = clock.t; g.primaryAttack(clock.t, { x: 1, y: 0 }); assert.equal(g.pendingMeleeContact?.v, 3, 'a weighted swing pending'); }
  frame(g, clock); const r: any = { g, clock, e, hp };
  if (mode !== 'alone') { g.toolReadyAt = 0; g.lastUpdateNow = clock.t; g._toolInputUpdate = true; r.ok = g.brawlerTool('nunchaku', clock.t, { x: 1, y: 0 }); g._toolInputUpdate = false; r.now = hp - e.hp; r.ready = (g.player.attackReadyAt || 0) - clock.t; r.pending = g.pendingMeleeContact; }
  run(g, clock, 1500); r.total = hp - e.hp; return r;
}
test('the animation cancel: the weapon\'s pending blow lands once, at once; no double hit; light-weaving: the weapon swings again at once, paced by the Nunchaku\'s cooldown', () => {
  assert.deepEqual({ ...NUNCHAKU.cancelResolvesBlow }, { pact: true, outside: true });
  const alone = cancelRun('alone'), nun = cancelRun('nun'), c = cancelRun('cancel');
  assert.ok(alone.total > 0 && nun.total > 0); assert.equal(c.ok, true); assert.equal(c.pending, null, 'the swing record is spent');
  assert.ok(c.now >= alone.total, `the cleaver's blow landed at the press: ${c.now} of ${alone.total}`);
  assert.equal(c.total, alone.total + nun.total, 'the blow once and the slash once: nothing lands twice');
  assert.ok(!(c.ready > 0), `light-weaving: the cleaver is ready at once (${c.ready} ms)`);
  // light-weaving (Tim, 2026-12-24): after the cancel the weapon swings again at once; without one its gate holds; the weave is
  // paced by the Nunchaku's own cooldown
  { const { g: h, clock: k } = arena({ primary: cleaver(), foeAt: 1.2 }); run(h, k, 100); h.lastUpdateNow = k.t; h.primaryAttack(k.t, { x: 1, y: 0 }); const first = h.pendingMeleeContact; frame(h, k);
    h.lastUpdateNow = k.t; h.primaryAttack(k.t, { x: 1, y: 0 }); assert.equal(h.pendingMeleeContact, first, 'without a cancel the swing holds its own gate');
    h.toolReadyAt = 0; h._toolInputUpdate = true; h.lastUpdateNow = k.t; assert.equal(h.brawlerTool('nunchaku', k.t, { x: 1, y: 0 }), true); h._toolInputUpdate = false;
    assert.ok(!((h.player.attackReadyAt || 0) > k.t), 'ready at once'); assert.equal(h.pendingMeleeContact, null);
    h.lastUpdateNow = k.t + 1; h.primaryAttack(k.t + 1, { x: 1, y: 0 }); const second = h.pendingMeleeContact; assert.equal(second?.v, 3, 'the next swing starts straight after the cancel'); assert.notEqual(second, first);
    const nunReady = h.toolReadyAt; assert.ok(nunReady - k.t <= NUNCHAKU.slash.cooldown * 1000 * h.toolCooldownScale() + 1e-6 && nunReady > k.t + 1, 'the Nunchaku keeps its own clock');
    h._toolInputUpdate = true; h.lastUpdateNow = k.t + 2; assert.equal(h.brawlerTool('nunchaku', k.t + 2, { x: 1, y: 0 }), false); h._toolInputUpdate = false; assert.equal(h.pendingMeleeContact, second, 'inside the Nunchaku\'s cooldown there is no second cancel: the weave is paced by it'); }
});
test('the animation cancel under the pact: the paid swing\'s strike lands with its blow; outside it there is no strike', () => {
  const plain = cancelRun('cancel'), paid = cancelRun('cancel', true), alone = cancelRun('alone'); assert.equal(plain.g.pactSwings || 0, 0, 'outside the pact nothing is paid');
  assert.ok(paid.now > plain.now + 1, `the paid cleaver's strike landed at the cancel: ${paid.now} vs ${plain.now}`); assert.ok(paid.g.pactSwings >= 2, 'the swing and the press both paid');
  assert.equal(paid.g.pactArmed, null, 'the strike was spent'); assert.ok(paid.total > alone.total);
});

// The Moon Phase's plain light swing (Tim, 2026-12-24: "you still literally swing the blade"): a rapier tap still on its way lands
// at the Nunchaku press and its cadence is skipped; holds, the step, the empowered tap and Guiding Moonlight are never touched.
function moonRun(mode: 'alone' | 'cancel' | 'nun') {
  const { g, s, clock } = arena({ foeAt: 1.2 }); s.equipment.primary = { ...moonbeamItem(s), power: 10 }; s.moonbeam = { ...(s.moonbeam || {}), uses: 0 };
  run(g, clock, 100); const e = g.enemies[0], hp = e.hp, r: any = { g, clock, e, hp };
  if (mode !== 'nun') { frame(g, clock, 'attack'); frame(g, clock); r.queued = g.moonbeam.queue.filter((q: any) => q.on && q.what === 'tap').length; r.readyBefore = g.moonbeam.ready; }
  if (mode !== 'alone') { g.toolReadyAt = 0; g.lastUpdateNow = clock.t; g._toolInputUpdate = true; r.ok = g.brawlerTool('nunchaku', clock.t, { x: 1, y: 0 }); g._toolInputUpdate = false; r.now = hp - e.hp; r.ready = g.moonbeam?.ready; r.at = (g.player.attackReadyAt || 0) - clock.t; }
  run(g, clock, 1500); r.total = hp - e.hp; return r;
}
test('the Moon Phase: a light tap lands once, at once, at the cancel; the next tap is ready straight after; its other moves are untouched', () => {
  const alone = moonRun('alone'), nun = moonRun('nun'), c = moonRun('cancel');
  assert.equal(c.queued, 1, 'a rapier tap on its way'); assert.ok(c.readyBefore > 0);
  assert.equal(c.ok, true); assert.equal(c.now, alone.total, 'the tap landed at the press'); assert.equal(c.total, alone.total + nun.total, 'once: no double hit');
  assert.equal(c.ready, 0, 'its cadence skipped'); assert.ok(!(c.at > 0), 'ready at once');
  { const { g, clock } = c; frame(g, clock, 'attack'); frame(g, clock); assert.equal(g.moonbeam.queue.filter((q: any) => q.on && q.what === 'tap').length, 1, 'the next tap goes straight after'); }
  // a hold (a charge, the step, the counter's stance) and the empowered form are never cancelled
  { const { g, s, clock } = arena({ foeAt: 1.2 }); s.equipment.primary = { ...moonbeamItem(s), power: 10 }; run(g, clock, 100);
    frame(g, clock, 'attack', 'attack'); for (let i = 0; i < 6; i++) frame(g, clock, null, 'attack'); assert.ok(g.moonbeam.hold, 'a hold');
    const hold = g.moonbeam.hold; assert.equal(moonbeamCancelTap(g, clock.t), false); assert.equal(g.moonbeam.hold, hold);
    g.moonbeam.hold = null; g.moonbeam.lightTap = false; g.moonbeam.ready = .5; assert.equal(moonbeamCancelTap(g, clock.t), false, 'after a move that is not the light tap, its recovery stands'); assert.equal(g.moonbeam.ready, .5);
    const q = g.moonbeam.queue[0]; Object.assign(q, { on: true, what: 'tap', wait: .05, a: { ...(q.a || {}), form: 'great' } }); g.moonbeam.lightTap = true; assert.equal(moonbeamCancelTap(g, clock.t), false); assert.equal(q.on, true, 'the empowered tap is not a light swing: it lands on its own'); assert.equal(g.moonbeam.ready, .5); }
});

test('bounds: 60 s of presses under the pact, every weapon: finite, one strike a press, the pools fixed', () => {
  for (const primary of [null, cleaver()]) {
    const { g, clock } = arena({ primary, foes: 3 }); frame(g, clock); const N = nunchakuState(g), pools = [N.strikes, N.crescents, N.slashes, N.bursts].map((a: any) => a.length); let maxFx = 0;
    for (let i = 0; i < 3600; i++) { if (!(clock.t < (g.pactUntil || 0))) pact(g, clock.t); if (i % 3 === 0) full(g); g.toolReadyAt = 0; g.fistRecoverUntil = 0; frame(g, clock, i % 2 ? 'tool' : 'attack', i % 7 ? null : 'tool'); maxFx = Math.max(maxFx, g.effects.length); }
    for (const e of g.enemies) assert.ok(Number.isFinite(e.hp)); assert.ok(Number.isFinite(g.player.stamina) && g.player.stamina >= 0);
    assert.deepEqual([N.strikes, N.crescents, N.slashes, N.bursts].map((a: any) => a.length), pools); assert.ok(maxFx < 60, `${maxFx} effects`); assert.equal(g.pactFlares.length, P.flares);
  }
});

// ---------------------------------------------------------------- Tim's build (tests/fixtures/heavenly-pact-build.json)
const FIX = JSON.parse(readFileSync(new URL('./fixtures/heavenly-pact-build.json', import.meta.url), 'utf8'));
// His caster as he is, or with his Focus points in Might, the Iron Fists and Heavenly Pact (slot B), and the Nunchaku made
// from his own tool's power, rank and glyphs when `nun`.
function timBuild(fists = false, nun = false) {
  const s: any = freshSave(); Object.assign(s, structuredClone(FIX)); s.perception.aperture = FIX.aperture; delete s.aperture; s.seed = 'HEAVENLY-PACT-NUNCHAKU';
  const m: any = migrateSave(s);
  if (fists) {
    m.stats = { ...m.stats, Might: m.stats.Might + m.stats.Focus - 1, Focus: 1 }; m.equipment.primary = { ...m.equipment.primary, id: 'primary-iron-fists', name: 'iron-fists' };
    m.magicSkills.slots.b = 'spell:heavenly-pact'; m.spellGlyphs['heavenly-pact'] = [...m.spellGlyphs['essence-walk']];
    if (nun) { const o = m.equipment.secondary; m.equipment.secondary = { ...nunchakuItem(m), power: o.power, basePower: o.basePower, upgradeRank: o.upgradeRank, tier: o.tier, glyphs: [...o.glyphs], extraSockets: o.extraSockets, masterwork: o.masterwork, affixes: o.affixes }; }
  }
  return m;
}
function dps(s: any, policy: any, secs: number, ring: [number, number], dist: number) {
  const st0 = characterStats(s); s.maxHp = st0.maxHp; s.maxStamina = st0.maxStamina; s.hp = s.maxHp; s.stamina = s.maxStamina; s.session = { ...s.session, paused: false };
  const g: any = new Game(s, 0); g.rx = ring[0]; g.ry = ring[1]; g.loadArea('overworld'); g.setPaused(false, 0); g.enemies = []; g.projectiles = [];
  for (const t of g.map.tiles) if (Math.abs(t.x - 16) < 10 && Math.abs(t.y - 15) < 8) Object.assign(t, { blocked: false, kind: 'grass', structure: null, environment: null, elev: 0 });
  const e = g.createEnemyFromSpawn({ id: 'world-beast:spinoRex:0', kind: 'spinoRex', x: 15 + dist, y: 15, boss: true, worldBeast: 'spinoRex', traits: [] }, 'overworld');
  regionalScale(e, regionalThreat(ring[0], ring[1])); e.hp = e.maxHp = 1e13; e.aggro = true; e.damage = 0; g.enemies.push(e);
  const dt = 1 / 30, st: any = {}; let now = 1000;
  for (let i = 0; i < Math.round(secs / dt); i++) {
    e.sweepFreeze = { build: 0, left: 30, hold: 30, guard: 0, tier: 0, idle: 0, calm: 0, fill: 0 }; e.x = 15 + dist; e.y = 15;
    const a = policy(g, now, i, st), set = new Set(a.press), held = new Set(a.held || []), mv = a.move || [0, 0];
    g.update(dt, { state: { x: mv[0], y: mv[1] }, consume: (k: string) => set.has(k) ? (set.delete(k), true) : false, held: (k: string) => held.has(k), reset() {} }, now += dt * 1000);
    g.player.x = 15; g.player.y = 15; g.player.hp = s.maxHp; s.lastAim = { x: 1, y: 0 }; g.player.facing = 'right';
  }
  return (1e13 - e.hp) / secs;
}
// The heavenly-pact.test.ts loop: the window spell up, Force Channel beside Quickening, Quickening dodges when stamina runs low.
const loop = (window: string, attack: (i: number) => string[], lo: number, hi: number, low: (g: any) => number) => (g: any, now: number, i: number, st: any) => {
  const s = g.save, cd = s.magicSkills.cooldowns, p = g.player, press: string[] = []; let move = [0, 0];
  const on = now < (g[window === 'spell:essence-walk' ? 'essenceUntil' : 'pactUntil'] || 0), quick = activeSkill(s, 'quickening') !== null;
  if (!on && !(cd[window] > 0)) press.push('spell2');
  if (activeSkill(s, 'force-channel') === null && !(cd['force-channel'] > 0) && (quick || cd.quickening > 0)) press.push('utility');
  if (st.refill && p.stamina >= s.maxStamina * hi) st.refill = false;
  if (!st.refill && p.stamina < Math.max(s.maxStamina * lo, low(g))) st.refill = true;
  if (st.refill) { if (!quick && !(cd.quickening > 0)) press.push('spell'); if (quick && i % 2 === 0) { press.push('dodge'); move = [i % 4 === 0 ? 1 : -1, 0]; } if (window === 'spell:essence-walk' && !(cd['spell:fire-burst'] > 0)) press.push('spell3'); return { press, move }; }
  const a = attack(i); return { press: [...press, ...a], held: a, move };
};
const low = (g: any) => Math.max(pactCost(g.save.maxStamina, g.pactClass()), pactCost(g.save.maxStamina, 'nunchaku'));

test('Tim\'s build: fists woven with the Nunchaku under the pact (and Shadow Boxing) beat the fists alone and the Trephining Blade; finite, sane', () => {
  // Measured 60 s, rings 280 and 1000 alike (the report's table): caster 86.7k; fists mashed 108%; woven with the Nunchaku 176%
  // (fistsPerPoint 3.5; 111% at the sidearm's 1.5, 100% while it was free); with Shadow Boxing 177%. Above the Trephining Blade
  // (~155%), as Tim wants: more commitment than one weapon and one spell. No cap (Tim: "just let it play out"); the band only catches a runaway or a break.
  const ring: [number, number] = [0, 280], secs = 60, c = dps(timBuild(), loop('spell:essence-walk', () => ['spell3'], .1, .9, () => 0), secs, ring, 2.6);
  const fists = dps(timBuild(true), loop('spell:heavenly-pact', (i) => i % 2 === 0 ? ['attack'] : [], 0, .4, low), secs, ring, 2.2);
  const weave = (i: number) => i % 2 === 0 ? [i % 4 === 2 ? 'tool' : 'attack'] : [];
  const woven = dps(timBuild(true, true), loop('spell:heavenly-pact', weave, 0, .4, low), secs, ring, 2.2);
  const boxedLoop = loop('spell:heavenly-pact', weave, 0, .4, low), boxed = dps(timBuild(true, true), (g: any, n: number, i: number, st: any) => { g.boxingUntil = 1e15; return boxedLoop(g, n, i, st); }, secs, ring, 2.2);
  const say = `caster ${(c / 1000).toFixed(1)}k; fists ${(fists / c).toFixed(2)}, + nunchaku ${(woven / c).toFixed(2)}, + Shadow Boxing ${(boxed / c).toFixed(2)}`;
  for (const v of [fists, woven, boxed]) assert.ok(Number.isFinite(v) && v > 0, say);
  assert.ok(woven > fists, `the nunchaku adds: ${say}`); assert.ok(boxed >= woven * .98, `Shadow Boxing keeps it: ${say}`);
  assert.ok(woven / c >= 1.6 && boxed / c <= 4, `above the Blade, a sanity band, no cap: ${say}`);
});
