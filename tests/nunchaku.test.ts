// The Nunchaku (Tim, 2026-12-07; tool-nunchaku.ts): the item row and its Might scaling, the slash's shape, damage, cooldown and
// walls, the shared gate with the Iron Fists, the beat, the fist chain, and the plain slash without fists.
import test from 'node:test';
import assert from 'node:assert/strict';
import { rangedWeapon, toolScaling, toolKey, isValidItem, generateItem, TOOL_SCALING, isNunchaku } from '../src/items.ts';
import { NUNCHAKU, nunchakuItem, linkTier, enemyBodyRadius } from '../src/tool-nunchaku.ts';
import { enemyBodyRadius as combatBodyRadius } from '../src/combat.ts';
import { IRON_FISTS, FIST_CALLOUT } from '../src/brawler-spells.ts';
import { simpleToolAppearanceKind, importedEmitterAppearance } from '../src/action-motion.ts';
import { CLOSE_VIEW_HELD_GEAR } from '../src/close-view-player-presentation.ts';
import { heroGearParts } from '../src/close-view-models.ts';
import { arena, frame, run, lost, DT } from './nunchaku-helpers.ts';

const S = NUNCHAKU.slash;
const press = (g: any, t: number, dir: any = null) => { g.lastUpdateNow = t; return g.brawlerTool('nunchaku', t, dir); };
const slashFx = (g: any) => g.effects.filter((f: any) => f.kind === 'nunchaku');

test('the item: a secondary found and forged, never rolled; Might scaling; its row routes to the nunchaku press', () => {
  const s: any = { level: 12, nunchaku: { v: 1, unlocked: true, forged: 0, find: null } };
  for (const item of [nunchakuItem(s, false), nunchakuItem(s, true)]) {
    assert.equal(item.slot, 'secondary'); assert.equal(isNunchaku(item), true); assert.equal(isValidItem(item), true, item.id);
    const w = rangedWeapon(item); assert.equal(w.brawlerTool, 'nunchaku'); assert.equal(w.nunchaku, true); assert.equal(w.damageType, 'physical');
    assert.equal(toolKey(item), 'nunchaku'); assert.equal(toolScaling(item), 'might');
  }
  assert.equal(TOOL_SCALING.nunchaku, 'might');
  assert.equal(nunchakuItem(s, false).power, 12 + NUNCHAKU.item.above); assert.equal(nunchakuItem(s, false).tier, NUNCHAKU.item.tier);
  for (let i = 0; i < 4000; i++) assert.equal(isNunchaku(generateItem(`NUN-ROLL:${i}`, 20)), false, 'never rolled');
  // Might: the slash grows with Might (Might Mastery and the melee bonus, as Hammerfall)
  const hit = (might: number) => { const { g, s: sv } = arena(); sv.stats.Might = might; press(g, 1000); return slashFx(g)[0].damage; };
  const low = hit(1), high = hit(31); assert.ok(high > low * 1.5, `Might 31 ${high} vs 1 ${low}`);
  // Close View: the pair in hand (the simple-tool appearance path)
  const w = rangedWeapon(nunchakuItem(s)); assert.equal(simpleToolAppearanceKind(w), 'nunchaku');
  assert.equal(importedEmitterAppearance({ profile: 'emitter', toolAppearance: { v: 1, kind: 'nunchaku' } }, null, true), 'nunchaku');
  assert.ok(CLOSE_VIEW_HELD_GEAR.nunchaku); const parts: any = heroGearParts('nunchaku'); assert.ok(Array.isArray(parts) && parts.length >= 3);
});

test('the slash: a capsule ahead along the aim, toolPower x share, the cooldown, cut at a wall', () => {
  const at = (x: number, y: number, wall = false) => {
    const { g } = arena({ withFists: false }); g.enemies[0].x = 10 + x; g.enemies[0].y = 10 + y;
    if (wall) g.map.tiles[10 * 32 + 11].blocked = true;
    const before = g.enemies[0].hp; assert.equal(press(g, 1000, { x: 1, y: 0 }), true); /* aimed along +x: auto aim would turn to the foe */ const fx = slashFx(g);
    return { hit: fx.length === 1 && fx[0].only.includes(g.enemies[0]), fx: fx[0], g, before };
  };
  assert.equal(at(1.2, 0).hit, true, 'straight ahead');
  assert.equal(at(S.far - .1, 0).hit, true, 'near the far end');
  assert.equal(at(S.far + .8, 0).hit, false, 'past the far end');
  assert.equal(at(1.2, S.half + .5).hit, false, 'off to the side');
  assert.equal(at(-1.2, 0).hit, false, 'behind');
  assert.equal(at(1.8, 0, true).hit, false, 'a wall between cuts the slash');
  const r = at(1.2, 0), g = r.g;
  assert.equal(r.fx.damage, Math.max(1, Math.round(g.toolPower() * S.share)), 'toolPower x share');
  assert.equal(r.fx.glyphHost, 'tool'); assert.equal(r.fx.brawler, true);
  assert.ok(Math.abs(g.toolReadyAt - (1000 + S.cooldown * 1000 * g.toolCooldownScale())) < 1e-6, 'the cooldown, shortened as any tool');
  assert.equal(press(g, 1100), false, 'refused on cooldown');
  // the damage lands through the effect pipeline on the next update
  const clock = { t: 1000 + DT * 1000 }; frame(g, clock); assert.ok(g.enemies[0].hp < r.before, 'it lands');
});

test('the shared gate: weaving Attack and Tool never strikes more often than the fists alone', () => {
  const count = (mode: string) => {
    const { g, clock } = arena(); let n = 0; const fp = g.fistPunch.bind(g), bt = g.brawlerTool.bind(g);
    g.fistPunch = (...a: any[]) => { const r = fp(...a); if (r) n++; return r; }; g.brawlerTool = (...a: any[]) => { const r = bt(...a); if (r) n++; return r; };
    const end = clock.t + 10000; let i = 0;
    while (clock.t < end) { frame(g, clock, mode === 'fists' ? 'attack' : mode === 'weave' ? (i % 2 ? 'attack' : 'tool') : (i % 3 ? 'attack' : 'tool')); i++; }
    return n;
  };
  const fistsOnly = count('fists'), weave = count('weave'), uneven = count('uneven');
  assert.ok(fistsOnly > 30, `fists alone: ${fistsOnly}`);
  assert.ok(weave <= fistsOnly + 1, `woven ${weave} vs fists ${fistsOnly}`); assert.ok(uneven <= fistsOnly + 1, `uneven ${uneven}`);
  // a nunchaku press closes the fists' gate; a press in its last `buffer` s is held over and thrown as it opens (never on the beat)
  const { g, clock } = arena(); frame(g, clock, 'attack'); run(g, clock, 150);
  const gate = g.fistRecoverUntil; assert.ok(gate > clock.t);
  assert.equal(press(g, gate - IRON_FISTS.buffer * 1000 + 20), false); assert.equal(g.nunchaku.queued.on, true, 'held over');
  run(g, clock, 200); assert.equal(g.nunchaku.queued.on, false); assert.ok(g.fistRecoverUntil > gate, 'thrown as the gate opened, closing it again');
  // refused while a fist charge holds the gate
  const b = arena(); b.g.fistCharge = { action: 'attack', start: 1000, step: 1, scale: 1 }; assert.equal(press(b.g, 1000), false);
});

test('on the beat: x beatShare, the Perfect Timing meter; every strike writes the next beat, so the fist after it can be on it', () => {
  const one = (offBeat: boolean) => {
    const { g, clock } = arena(); frame(g, clock, 'attack'); run(g, clock, 120);
    const b = g.fistBeat, t = offBeat ? b.closes + 30 : b.opens + 5; while (clock.t < t - DT * 1000) frame(g, clock);
    g.toolReadyAt = 0; assert.equal(press(g, t), true); return { g, clock, t, fx: slashFx(g).pop() };
  };
  const on = one(false), off = one(true);
  assert.equal(on.fx.damage, Math.round(on.g.toolPower() * S.share * IRON_FISTS.beatShare)); assert.equal(off.fx.damage, Math.round(off.g.toolPower() * S.share));
  assert.match(on.g.message, /Perfect timing/); assert.equal(on.g.fistCombo.level, FIST_CALLOUT.timing); assert.equal(off.g.fistCombo.level, 0);
  const B = on.g.fistBeat; assert.equal(B.at, on.t, 'the nunchaku writes the next beat'); assert.equal(B.opens, on.g.fistRecoverUntil);
  // the next fist press, fresh inside that window, is on the beat (and a charge begun there carries it: a rhythm blow can follow)
  const { g, clock } = on; while (clock.t < B.opens + 5) frame(g, clock); g.lastUpdateNow = clock.t;
  assert.equal(g.fistPress(clock.t, { x: 1, y: 0 }, null), true); assert.match(g.message, /Perfect timing/);
  const c = arena(); frame(c.g, c.clock, 'tool'); run(c.g, c.clock, 30); const B2 = c.g.fistBeat; while (c.clock.t < B2.opens + 5) frame(c.g, c.clock);
  c.g.lastUpdateNow = c.clock.t; assert.equal(c.g.fistPress(c.clock.t, { x: 1, y: 0 }, 'attack'), true); assert.equal(c.g.fistCharge?.onBeat, true, 'a charge begun on the nunchaku\'s beat carries it');
});

test('the fist chain: a nunchaku press keeps it alive without moving its step, and the finisher flags hold', () => {
  const { g, clock } = arena();
  frame(g, clock, 'attack'); run(g, clock, 300); assert.equal(g.fistCombo.step, 1);
  frame(g, clock, 'tool'); run(g, clock, 300); assert.equal(g.fistCombo.step, 1, 'the cross still');
  frame(g, clock, 'attack'); run(g, clock, 300); assert.equal(g.fistCombo.step, 2, 'then the jab');
  frame(g, clock, 'tool'); run(g, clock, 300); assert.deepEqual(g.fistCombo.landed, [true, true], 'the flags kept');
  frame(g, clock, 'attack'); run(g, clock, 300); assert.equal(g.fistCombo.step, 3); assert.match(g.message, /All three landed/, 'the finisher');
  // a nunchaku press refreshes the chain's window
  const until = g.fistCombo.until; frame(g, clock, 'tool'); assert.ok(g.fistCombo.until > until);
});

test('without the fists: a sidearm slash tool (no links, no crescents, no Torrent; its own beat, SIDEARM)', () => {
  const { g, clock } = arena({ withFists: false });
  for (let i = 0; i < 30; i++) { frame(g, clock, 'tool', 'tool'); run(g, clock, 450); }
  assert.ok(lost(g) > 0); assert.equal(g.nunchaku.links, 0); assert.ok(g.fistBeat && g.fistBeat.opens >= g.fistBeat.at, 'a sidearm keeps a beat of its own (2026-12-24; was none)');
  assert.equal(g.nunchaku.crescents.some((c: any) => c.on || c.seq > 0), false); assert.equal(g.nunchaku.hold.on, false);
  assert.equal(linkTier(99), NUNCHAKU.link.tiers.length);
  for (const e of [{}, { bodyRadius: .1 }, { bodyRadius: .9 }, null]) assert.equal(enemyBodyRadius(e), combatBodyRadius(e), 'the body radius as combat.ts');
});

test('a nunchaku blow on the beat marks its foe for the beat-kill feat (Tim, 2026-12-07); off the beat it does not', () => {
  const one = (offBeat: boolean) => {
    const { g, clock } = arena(); frame(g, clock, 'attack'); run(g, clock, 120);
    const b = g.fistBeat, t = offBeat ? b.closes + 30 : b.opens + 5; while (clock.t < t - DT * 1000) frame(g, clock);
    g.toolReadyAt = 0; assert.equal(press(g, t), true); const fx = slashFx(g).pop(); run(g, clock, 300); return { g, fx };
  };
  const on = one(false), off = one(true);
  assert.equal(on.fx.onBeat, true, 'the on-beat slash carries the beat'); assert.ok(!off.fx.onBeat, 'an off-beat slash does not');
  assert.ok(Number.isFinite(on.g.enemies[0]._beatAt), 'landHit marked the foe struck on the beat');
  assert.ok(!Number.isFinite(off.g.enemies[0]._beatAt), 'no mark off the beat');
});
