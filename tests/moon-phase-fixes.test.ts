// Moon Phase fixes (Tim, 2026-12-11): (1) "It's not being animated, so I can't see it... I can do the charge attacks, but it's not
// showing any of the moves": in the robot and the power suit the Moon Phase was never drawn (Standard View: renderer.ts left it out
// of every mech form, and it draws no generic arc; Close View: the forms held nothing for it). (2) "I can't upgrade it past level 8...
// after some infinite level": the Moon Phase's ascent (items.ts MOON_PHASE_ASCENT). (3) "I should be able to upgrade it to like 4
// sockets": a relic's three sockets (glyphs.ts SIGNATURE_SOCKETS), so the smith's makes four. Synthetic journeys only.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/game.ts';
import { freshSave, migrateSave } from '../src/types.ts';
import { moonbeamItem } from '../src/moonbeam-find.ts';
import { MOONBEAM_GIFT, isMoonbeam, upgradeCost, upgradeEquipment, upgradedItem, normalizeItemUpgrade, itemCap, upgradeLimit, lateUpgradeOpen, refinementOpen, MOON_PHASE_ASCENT, rankPower, ascentCost, APERTURE_BANDS, LATE_UPGRADE, REFINEMENT, isValidItem } from '../src/items.ts';
import { socketCount, socketsShown, socketGlyph, normalizeSockets, SIGNATURE_SOCKETS, SOCKET_MAX } from '../src/glyphs.ts';
import { addSocket } from '../src/smithy.ts';
import { playerFormPresentation, playerFormModelKey } from '../src/close-view-player-presentation.ts';
import { modelTriangleCount } from '../src/close-view-models.ts';
import { render } from '../src/renderer.ts';

const RAPIER = '#cceef0', HILT = '#d9b45c', MOONBEAM_EDGE = '#29d5ce';
const ctx = (styles: Set<string>) => new Proxy({ canvas: null, globalAlpha: 1, measureText: () => ({ width: 10 }), getTransform: () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }), createRadialGradient: () => ({ addColorStop() {} }), createLinearGradient: () => ({ addColorStop() {} }), createPattern: () => ({}), getImageData: () => ({ data: new Uint8ClampedArray(4) }) } as any, { get: (o, k) => (k in o ? o[k] : () => {}), set: (o, k, v) => { o[k] = v; if (k === 'fillStyle' || k === 'strokeStyle') styles.add(v); return true; } });
// A journey in a flat dungeon room with the Moon Phase (the gift's id, un-awakened) in hand, Standard View.
function room(form: 'none' | 'playerRobot' | 'playerPowerSuit', uses = 0) {
  const s: any = freshSave(); s.seed = 'MOON-PHASE-FIX'; s.level = 30; s.closeView = false;
  s.equipment.primary = { ...moonbeamItem(s), id: MOONBEAM_GIFT.id }; s.activeWeaponSlot = 'primary'; s.moonbeam.uses = uses;
  const g: any = new Game(s, 100000); g.paused = false; s.session.paused = false;
  g.map = { ...g.map, width: 40, height: 40, exits: null, objects: [], enemySpawns: [], tiles: Array.from({ length: 1600 }, (_, i) => ({ x: i % 40, y: Math.floor(i / 40), kind: 'ash', blocked: false })) };
  g.map.name = 'Moon Hall'; g.area = 'dungeon'; Object.assign(g.player, { x: 20, y: 20, facing: 'right', hp: 100 }); s.lastAim = { x: 1, y: 0 }; g.enemies = [];
  if (form !== 'none') s.mech = { built: true, active: true, plate: 15, fuel: 3, cooldown: 0, empowered: form === 'playerPowerSuit' }; // the robot called (empowered: the power suit), as a journey keeps it
  assert.equal(playerFormPresentation(g)?.kind ?? 'none', form);
  return g;
}
const frame = (g: any, now: number) => { const styles = new Set<string>(); render(ctx(styles), g, 390, 844, now); return styles; };

test('Standard View draws the Moon Phase, idle and through a swing, on foot, in the robot and in the power suit (awakened or not)', () => {
  for (const form of ['none', 'playerRobot', 'playerPowerSuit'] as const) for (const awake of [false, true]) {
    const g = room(form); if (awake) g.save.equipment.primary.awakened = { resonance: 'wildfire', version: 1 };
    const idle = frame(g, 100020); assert.ok(idle.has(RAPIER) && idle.has(HILT), `${form}${awake ? ' awakened' : ''}: idle in hand`);
    g.player.attackReadyAt = 0; g.primaryAttack(100030, { x: 1, y: 0 }); assert.equal(g.player.attackVisual?.weaponKind, 'moonbeam');
    for (const dt of [40, 120, 260]) { const st = frame(g, 100030 + dt); assert.ok(st.has(RAPIER) && st.has(HILT), `${form}: mid-swing (+${dt} ms)`); }
  }
  // Moonbeam (uses left) shows its own blade in the suit too.
  const m = room('playerPowerSuit', 10); assert.ok(frame(m, 100020).has(MOONBEAM_EDGE), 'Moonbeam in the suit');
  // With the tool in hand it stays put away, as before.
  const t = room('playerPowerSuit'); t.save.activeWeaponSlot = 'secondary'; assert.ok(!frame(t, 100020).has(RAPIER), 'not drawn while the tool is out');
});

test('Close View: the robot and the power suit hold the form blade for either Moon Phase form (it held nothing before)', () => {
  for (const kind of ['playerRobot', 'playerPowerSuit']) for (const held of ['moonbeam', 'moonphase']) {
    const key = playerFormModelKey({ kind }, held); assert.equal(key, `${kind}:melee`);
    assert.ok(modelTriangleCount(key) > modelTriangleCount(kind) && modelTriangleCount(key) <= 256, `${key}: a blade in hand, inside the actor budget`);
  }
  assert.equal(playerFormModelKey({ kind: 'playerPowerSuit' }, 'greatbow'), 'playerPowerSuit', 'other weapons unchanged');
  assert.equal(playerFormModelKey(null, 'moonbeam'), null, 'no form: the hero draws the Moon Phase itself, as before');
});

test('four usable sockets: the Moon Phase starts from a relic\'s three, the smith adds the fourth, an awakening the (gated) fifth', () => {
  const s: any = freshSave(); s.seed = 'MOON-SOCKETS';
  for (const id of ['primary-moonbeam', MOONBEAM_GIFT.id, 'primary-moonbeam-forged-3']) {
    const item: any = normalizeSockets({ ...moonbeamItem(s), id }); assert.equal(socketCount(item), 3, id); assert.equal(item.glyphs.length, 3);
    assert.equal(socketCount({ ...item, extraSockets: 1 }), 4); assert.equal(socketCount({ ...item, extraSockets: 1, awakened: { resonance: 'x', version: 1 } }), SOCKET_MAX);
    assert.equal(socketsShown(s, { ...item, extraSockets: 1, awakened: { resonance: 'x', version: 1 } }), 4, 'the fifth still waits for 1,000 sections out');
  }
  // Matched exactly as isMoonbeam matches a primary; other gear keeps its tier's count.
  const others = [{ id: 'primary-verge-cleaver', name: 'Verge Cleaver', slot: 'primary', tier: 'rare' }, { id: 'x', name: 'Moonbeam', slot: 'primary', tier: 'rare' }, { id: 'y', name: 'Moon Phase', slot: 'primary', tier: 'common' }, { id: 'z', name: 'Glassweave Coat', slot: 'armor', tier: 'rare' }, { id: 'primary-moonbeam-gift', name: 'Moon Phase', slot: 'secondary', tier: 'rare' }];
  for (const q of others) assert.equal(socketCount(q) >= 3 && q.slot === 'primary', isMoonbeam(q) && q.slot === 'primary', `${q.name} ${q.slot}`);
  assert.equal(socketCount(others[0]), 2); assert.equal(SIGNATURE_SOCKETS.length, 1);
  // A journey like Tim's (rare, smith's socket, three glyphs set) opens a fourth on load, every glyph kept; a glyph sets in it.
  const j: any = freshSave(); j.seed = 'MOON-SOCKET-LOAD'; j.equipment.primary = { ...moonbeamItem(j), id: MOONBEAM_GIFT.id, extraSockets: 1, masterwork: true, glyphs: ['echo', 'leech', 'gathered-breath'], mystery: 'kept' };
  j.glyphs.pierce = 1;
  const m: any = migrateSave(JSON.parse(JSON.stringify(j))); assert.deepEqual(m.equipment.primary.glyphs, ['echo', 'leech', 'gathered-breath', null]); assert.equal(m.equipment.primary.mystery, 'kept');
  assert.equal(socketGlyph(m, 'melee', 3, 'pierce').ok, true); assert.deepEqual(m.equipment.primary.glyphs, ['echo', 'leech', 'gathered-breath', 'pierce']);
  const back: any = migrateSave(JSON.parse(JSON.stringify(m))); assert.deepEqual(back.equipment.primary.glyphs, m.equipment.primary.glyphs, 'idempotent through a save round trip');
  // Before the smith: three; the smith's socket makes four (and is still once only).
  const k: any = freshSave(); k.seed = 'MOON-SMITH'; k.equipment.primary = normalizeSockets({ ...moonbeamItem(k) }); k.farArray = { listeners: 3 }; k.materials.cinderIron = 99; k.materials.lumenDust = 99;
  assert.equal(addSocket(k, 'primary').ok, true); assert.equal(k.equipment.primary.glyphs.length, 4); assert.equal(addSocket(k, 'primary').ok, false);
});

// A journey past Infinite IV with the second Gate open (lateUpgradeOpen), holding a Moon Phase like Tim's: rare, masterwork, +8.
function late(rank = 8) {
  const s: any = freshSave(); s.seed = 'MOON-ASCENT'; s.level = 35;
  s.perception.aperture = APERTURE_BANDS[1 + LATE_UPGRADE.tier].threshold; s.farArray = { listeners: 6, gate: 1 + LATE_UPGRADE.gates + 1 };
  const base = moonbeamItem(s); s.equipment.primary = normalizeSockets(normalizeItemUpgrade({ ...base, id: MOONBEAM_GIFT.id, masterwork: true, extraSockets: 1, upgradeRank: rank, power: base.basePower + rank }));
  s.materials.cinderIron = 1e7; s.materials.weaponSphere = 0; return s;
}

test('the ascent: past +8 (the rare masterwork\'s late limit), with no ceiling, for cinder iron, with ever smaller gains', () => {
  const s = late(); assert.ok(lateUpgradeOpen(s)); assert.ok(!refinementOpen(s)); const item = s.equipment.primary;
  assert.equal(itemCap(item, s), 8); assert.equal(upgradeLimit(item, s), 8, 'the limit every other piece of its kind stops at');
  const c = upgradeCost(item, s); assert.equal(c.eligible, true); assert.equal(c.ascent, true); assert.equal(c.kind, 'cinderIron'); assert.equal(c.amount, 45);
  const base = item.basePower; let iron = s.materials.cinderIron, last = 0;
  for (let r = 9; r <= 75; r++) {
    const cost = upgradeCost(s.equipment.primary, s); assert.equal(cost.amount, ascentCost(r)); assert.ok(cost.amount > last, `+${r} costs more than +${r - 1}`); last = cost.amount;
    const res = upgradeEquipment(s, 'primary'); assert.equal(res.ok, true, res.message); iron -= cost.amount; assert.equal(s.materials.cinderIron, iron);
    const q = s.equipment.primary; assert.equal(q.upgradeRank, r); assert.equal(q.power, base + rankPower(q, r)); assert.equal(q.basePower, base); assert.ok(isValidItem(q), `+${r} is a valid item`);
    assert.deepEqual(q.glyphs, item.glyphs); assert.equal(q.masterwork, true); assert.equal(q.extraSockets, 1); assert.equal(q.id, MOONBEAM_GIFT.id);
  }
  // The table: +1 a rank to +20, then 10 power a band, one every 2, then every 3, then every 4 ranks...
  const P = (r: number) => rankPower({ id: MOONBEAM_GIFT.id, name: 'Moon Phase' }, r);
  assert.deepEqual([8, 10, 20, 22, 30, 40, 43, 70, 110, 160, 1000, 100000].map(P), [8, 10, 20, 21, 25, 30, 31, 40, 50, 60, 145, 1419]);
  for (let r = 1; r < 2000; r++) { const d = P(r + 1) - P(r); assert.ok(d === 0 || d === 1); }
  let prevGap = 1; for (let r = 21, since = 0; r < 600; r++) { since++; if (P(r) > P(r - 1)) { assert.ok(since >= prevGap, `gains never come faster (+${r})`); prevGap = since; since = 0; } }
  assert.equal(rankPower({ id: 'primary-verge-cleaver', name: 'Verge Cleaver' }, 15), 15, 'every other piece: +1 a rank');
  assert.deepEqual([9, 10, 20, 30, 40, 50].map(ascentCost), [45, 50, 311, 1447, 5992, 23263]);
  assert.ok(ascentCost(1e5) === MOON_PHASE_ASCENT.cost.most && Number.isSafeInteger(ascentCost(1e5)), 'a cost past reach stays a safe whole number');
  // Not enough iron: refused, nothing paid.
  s.materials.cinderIron = 3; const before = structuredClone(s.equipment.primary); const no = upgradeEquipment(s, 'primary'); assert.equal(no.ok, false); assert.match(no.message, /cinder iron/); assert.deepEqual(s.equipment.primary, before); assert.equal(s.materials.cinderIron, 3);
  // Saved and loaded: rank and power kept exactly.
  const m: any = migrateSave(JSON.parse(JSON.stringify(s))); assert.deepEqual(m.equipment.primary, s.equipment.primary);
});

test('the ascent waits for Infinite IV and the second Gate; other gear and refinement are unchanged', () => {
  const s = late(); s.farArray.gate = 1; assert.ok(!lateUpgradeOpen(s));
  const early = upgradeCost(s.equipment.primary, s); assert.equal(early.eligible, false); assert.equal(early.ascent, false); assert.equal(early.limit, 5, 'the rare masterwork cap');
  const r = upgradeEquipment(s, 'primary'); assert.equal(r.ok, false); assert.match(r.message, /keeps strengthening past every limit/);
  // Another rare masterwork at +8 still stops at +8.
  const o = late(); o.equipment.primary = normalizeItemUpgrade({ id: 'primary-verge-cleaver', name: 'Verge Cleaver', slot: 'primary', property: 'impact', tier: 'rare', affixes: [], masterwork: true, basePower: 30, power: 38, upgradeRank: 8 });
  const oc = upgradeCost(o.equipment.primary, o); assert.equal(oc.eligible, false); assert.equal(oc.ascent, false);
  assert.deepEqual(normalizeItemUpgrade({ ...o.equipment.primary, upgradeRank: 40, power: 70 }).upgradeRank, 8, 'other gear is still trimmed to its late cap');
  // Refinement open: the Moon Phase refines to +20 for Divine Viscera as every piece does, then ascends for iron.
  const f = late(12); f.refinement = { unlocked: true }; f.skylands = { ...(f.skylands || {}), viscera: 999 };
  const rc = upgradeCost(f.equipment.primary, f); assert.equal(rc.refine, true); assert.equal(rc.kind, 'viscera'); assert.equal(rc.limit, REFINEMENT.max);
  f.equipment.primary = normalizeItemUpgrade({ ...f.equipment.primary, upgradeRank: 20, power: f.equipment.primary.basePower + 20, refined: true });
  const ac = upgradeCost(f.equipment.primary, f); assert.equal(ac.ascent, true); assert.equal(ac.amount, ascentCost(21));
  // Ascent open from refinement alone, too.
  const g = late(); g.farArray.gate = 1; g.refinement = { unlocked: true }; g.equipment.primary = normalizeItemUpgrade({ ...g.equipment.primary, upgradeRank: 20, power: g.equipment.primary.basePower + 20 });
  assert.equal(upgradeCost(g.equipment.primary, g).ascent, true);
});

test('existing pieces are untouched: every Moon Phase up to +20 keeps its power, and a forge preview reads the real next rank', () => {
  const s: any = freshSave(); s.seed = 'MOON-KEEP'; const base = moonbeamItem(s);
  for (let r = 0; r <= 20; r++) { const q = { ...base, upgradeRank: r, power: base.basePower + r, refined: r > 10 }; assert.deepEqual(normalizeItemUpgrade(q), { ...q }); }
  const tim = { ...base, id: MOONBEAM_GIFT.id, power: 45, basePower: 37, upgradeRank: 8, masterwork: true, extraSockets: 1, glyphs: ['echo', 'leech', 'gathered-breath'] };
  assert.deepEqual(normalizeItemUpgrade(tim), tim);
  const at40 = { ...base, upgradeRank: 40, basePower: 37, power: 67 }; assert.deepEqual(normalizeItemUpgrade(at40), at40);
  const next = upgradedItem(at40, late()); assert.equal(next.upgradeRank, 41); assert.equal(next.power, 37 + rankPower(at40, 41)); assert.equal(next.basePower, 37);
  const legacyPower = { ...base, upgradeRank: 30, power: 99 }; delete (legacyPower as any).basePower; const n = normalizeItemUpgrade(legacyPower); assert.equal(n.power, 99); assert.equal(n.basePower, 99 - rankPower(n, 30), 'a power with no recorded base is kept and its base inferred');
});
// Feel and controls (Tim, 2026-12-11): the tap's crescent in Standard View, the travelling light step, and stale directions.
test('Standard View: a rapier tap draws its crescent over the hit arc, in the robot and the suit too', () => {
  for (const form of ['none', 'playerRobot', 'playerPowerSuit'] as const) {
    const g = room(form); g.player.attackReadyAt = 0; g.primaryAttack(100030, { x: 1, y: 0 }); g.update(.016, { state: { x: 0, y: 0 }, consume: () => false, held: () => false } as any, 100046);
    assert.ok(frame(g, 100030 + 110).has('#d8fffb'), `${form}: the crescent after contact`);
  }
});
test('a Moon Phase press follows the stick, not another weapon\'s stale swing aim; its steps are her last movement', () => {
  const g = room('none'); g.player.meleeAim = { x: -1, y: 0 }; g.save.lastAim = { x: 0, y: 1 }; g.player.attackReadyAt = 0;
  g.primaryAttack(100030); assert.deepEqual(g.player.attackVisual.aim, { x: 0, y: 1 }, 'the stick\'s direction, not the old meleeAim');
  g.player.lastMoveVector = { x: 0, y: -1 }; assert.equal(g.moonbeamMove(.1, 0), true); assert.deepEqual(g.player.lastMoveVector, { x: 1, y: 0 }, 'a dodge with the stick at rest follows the step');
  assert.ok(g.moonbeamAimNow()); g.moonbeam.action = { mode: 'step' }; assert.equal(g.moonbeamBodyLocked(), true, 'walking does not add to the step');
});
