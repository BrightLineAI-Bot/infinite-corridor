// Two small changes (Tim, 2026-12-30).
// 1. Black mages keep the Salvage Blade's glyphs ("mages should keep your Salvage Blade glyphs... if you had Echoes, it'll add more
//    shots to them"): each mage takes a snapshot of the blade's glyphs as it is summoned (mage-master.ts `gl`, game.ts mageGlyphSnap),
//    for its damage and its Echo copies, so a preset swap to the Atlas Stone changes nothing for the mages already out. The snapshot
//    is saved with the mages (additive `glyphs`); an older saved mage without it reads the primary in hand, as before.
// 3. The Storm Winder clacks the Atlas Stone from under the ground ("if you're underground, you can stay there for like four
//    seconds and walk around, and still use the Storm Winder to clack"): under Mire Walk the Winder's tap is let through only as the
//    stone's clack (game.ts winderBelow; storm-winder.ts tap): no portal, no shield blow; a throw off the stone knocks it on and it
//    strikes the foes above as it does above ground (game.ts atlasFoeOk). Heavenly Pact pays for a clack below and arms its strike.
//    Attack, the hold's step, the dodge and other casts stay refused. Above ground nothing changes.
// 2. Titan Tread works under Mire Walk ("go underground and pop back up"): walking under the ground is walking for the tremor, which
//    keeps its cadence round where she is below; diving and surfacing never reset Momentum; standing still below counts toward the
//    3 s idle reset; mounted, still nothing.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { createCombatant } from '../src/combat.ts';
import { ensureLattice } from '../src/transit-lattice.ts';
import { ensurePresetGear } from '../src/build-presets.ts';
import { atlasItem } from '../src/atlas-stone.ts';
import { hostLoadout, echoPlan } from '../src/glyphs.ts';
import { mageForestroke, savedMageMaster, restoreMageMaster, clearMageMaster, MAGE_GLYPH_LIMITS } from '../src/mage-master.ts';
import { ensureEchoState, hasEcho } from '../src/echoes.ts';
import { TITAN_TREAD } from '../src/kaiju.ts';
import { treadState, titanTreadTick } from '../src/kaiju-hooks.ts';
import { MIRE_WALK } from '../src/beast-passives.ts';
import { mireUnder } from '../src/beast-passive-run.ts';
import { stableMount, startRide } from '../src/beast-mounts.ts';
import { serializeSave, deserializeSave } from '../src/persistence.ts';
import { stormWinderItem } from '../src/storm-winder.ts';
import { pactCost } from '../src/brawler-spells.ts';

const DT = 1 / 60;
const TILES = () => Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'ash', blocked: false }));
const NOIN = { state: { x: 0, y: 0 }, consume: () => false, held: () => false, reset() {} };

// ------------------------------------------------------------------------------------------------ 1. the mages and the blade's glyphs
// The swap combo (Tim's): preset 1 the Salvage Blade with Mage Master, preset 2 the Atlas Stone; mages summoned with the blade, then
// a swap to the stone. The blade holds two Echoes; the stone two Heavy glyphs (more damage in hand, no Echo).
function combo(blade = ['echo', 'echo', null], atlas = ['heavy', 'heavy', null]) {
  const s: any = freshSave(); s.seed = 'MAGE-GLYPHS'; s.level = 40; s.stats.Might = 39; s.stats.Focus = 1;
  s.perception.aperture = 3255; s.farArray = { listeners: 1 }; ensureLattice(s);
  const B = { ...s.equipment.primary, power: 40, basePower: 40, tag: 'blade', glyphs: blade };
  const A = { ...atlasItem(s, 0), tag: 'atlas', glyphs: atlas };
  s.mageMeter = { pips: 3, hits: 0 }; s.equipment.primary = B; s.lattice.passives = ['field:mage-master', 'field:transpose'];
  const g: any = new Game(s, 0);
  ensurePresetGear(s); const ms = s.magicSkills, other = ms.preset === 1 ? 0 : 1;
  s.presetGear[other] = { primary: A, secondary: s.equipment.secondary };
  ms.presets[other].build = { glyphs: {}, alt: {}, lattice: { passives: ['field:supple-wrist', 'field:wrecking-ball'], echoes: [] }, gear: {} };
  g.map = { ...g.map, width: 32, height: 32, exits: null, objects: [], enemySpawns: [], tiles: TILES() };
  Object.assign(g.player, { x: 10, y: 10, facing: 'right', invulnerableUntil: 1e15 }); s.lastAim = { x: 1, y: 0 };
  g.enemies = [Object.assign(createCombatant('rootBrute', 14, 10), { id: 'dummy', hp: 1e9, maxHp: 1e9, speedMultiplier: 1e-6, damage: 0, cooldown: 99, meleePatterns: [], unique: true })];
  const clock = { t: 1000 }; g.lastUpdateNow = clock.t;
  return { s, g, clock, B, A };
}
const frame = (g: any, clock: any) => { g.player.invulnerableUntil = clock.t + 1e6; g.update(DT, NOIN, clock.t); clock.t += DT * 1000; g.lastUpdateNow = clock.t; };
const live = (g: any) => (g.mageMaster?.mages || []).filter((m: any) => m.on);

test('mages summoned with Echo glyphs on the Salvage Blade keep the blade\'s power and Echo copies after a swap to an Atlas Stone with other glyphs', () => {
  const { s, g, clock, B, A } = combo();
  const bladeL = hostLoadout(s, 'melee'), bladePlan: any = echoPlan(bladeL), bladePower = g.magePower();
  for (let i = 0; i < 3; i++) { assert.equal(mageForestroke(g, clock.t), true, g.message); frame(g, clock); }
  assert.equal(live(g).length, 3, 'three mages');
  for (const m of live(g)) { assert.equal(m.gl.set, true, 'a snapshot'); assert.deepEqual(m.gl.ids, ['echo', 'echo']); assert.equal(m.gl.n, bladePlan.copies.length); assert.ok(m.gl.n >= 1 && m.gl.n <= MAGE_GLYPH_LIMITS.copies); }
  g.switchPreset(clock.t); assert.equal(s.equipment.primary.tag, A.tag, 'the Atlas Stone in hand'); assert.notEqual(B.tag, A.tag);
  const handPower = g.magePower(); assert.ok(handPower > bladePower * 1.5, `the stone's Heavy glyphs read in hand: ${handPower} vs ${bladePower}`);
  assert.equal(g.mageEchoPlan(), null, 'the stone has no Echo');
  const handL = hostLoadout(s, 'melee'); assert.ok(handL.mods.damage > bladeL.mods.damage * 1.5);
  for (const m of live(g)) { assert.ok(Math.abs(m.gl.damage - bladeL.mods.damage) < 1e-12, 'each mage keeps the blade\'s glyph damage');
    assert.ok(Math.abs(g.magePower(m.gl) / handPower - bladeL.mods.damage / handL.mods.damage) < 1e-9, 'its power is the blade\'s, not the stone\'s'); assert.equal(m.gl.n, bladePlan.copies.length, 'and its Echo copies'); }
  const K = g.mageMaster, e0 = K.stats.echoes, o0 = K.stats.orbs, gl0 = live(g).map((m: any) => m.gl);
  for (let t = 0; t < 6; t += DT) frame(g, clock);
  assert.ok(K.stats.orbs > o0, 'the mages cast'); assert.ok(K.stats.echoes > e0, `after the swap their orbs still make Echo copies (${K.stats.echoes - e0})`);
  assert.deepEqual(live(g).map((m: any) => m.gl), gl0, 'the snapshot records are reused, never replaced');
  // a blade with no Echo: its mages make none, even with an Echo stone in hand after the swap
  const N = combo([null, null, null], ['echo', 'echo', null]);
  for (let i = 0; i < 2; i++) { mageForestroke(N.g, N.clock.t); frame(N.g, N.clock); }
  N.g.switchPreset(N.clock.t); assert.ok(N.g.mageEchoPlan(), 'the stone in hand has Echoes');
  for (let t = 0; t < 6; t += DT) frame(N.g, N.clock);
  assert.ok(N.g.mageMaster.stats.orbs > 0); assert.equal(N.g.mageMaster.stats.echoes, 0, 'no Echo copies from the stone\'s glyphs');
});

test('the snapshot survives a save and reload; an older saved mage without one reads the primary in hand, as before', () => {
  const { s, g, clock } = combo();
  const bladeD = hostLoadout(s, 'melee').mods.damage;
  for (let i = 0; i < 2; i++) { mageForestroke(g, clock.t); frame(g, clock); }
  g.switchPreset(clock.t); frame(g, clock);
  const snap = g.exportSnapshot(clock.t), rec = snap.session.playerRuntime.mageMaster;
  assert.equal(rec.mages.length, 2); for (const q of rec.mages) assert.deepEqual(q.glyphs, ['echo', 'echo'], 'the glyph ids saved with each mage');
  const back = deserializeSave(serializeSave(snap));
  const saved = back.session.playerRuntime.mageMaster; assert.deepEqual(saved.mages.map((q: any) => q.glyphs), [['echo', 'echo'], ['echo', 'echo']], 'through the save file');
  // restored (the same area: the mages stand where they were) with the Atlas Stone in hand
  clearMageMaster(g); assert.equal(restoreMageMaster(g, saved), true); assert.equal(live(g).length, 2);
  for (const m of live(g)) { assert.equal(m.gl.set, true); assert.ok(Math.abs(m.gl.damage - bladeD) < 1e-12 && Math.abs(g.magePower(m.gl) / g.magePower() - bladeD / hostLoadout(s, 'melee').mods.damage) < 1e-9, 'the blade\'s power, not the stone\'s'); assert.ok(m.gl.n >= 1, 'its Echo copies'); }
  assert.ok(s.equipment.primary.tag === 'atlas');
  // a fresh Game from the file restores the same
  const r: any = new Game(back, clock.t + 10); if (r.mageMaster && live(r).length) for (const m of live(r)) assert.deepEqual(m.gl.ids, ['echo', 'echo']);
  // an older record (no glyphs): today's behaviour, the hand's glyphs
  const old = JSON.parse(JSON.stringify(saved)); for (const q of old.mages) delete q.glyphs;
  clearMageMaster(g); restoreMageMaster(g, old); for (const m of live(g)) { assert.equal(m.gl.set, false); assert.ok(Math.abs(g.magePower(m.gl.set ? m.gl : null) - g.magePower()) < 1e-9); }
  // junk ids are dropped, a long list is capped, nothing throws
  const junk = JSON.parse(JSON.stringify(saved)); junk.mages[0].glyphs = ['nope', 7, null, ...Array(20).fill('heavy')];
  clearMageMaster(g); restoreMageMaster(g, junk); const m0 = live(g)[0]; assert.equal(m0.gl.set, true); assert.ok(m0.gl.ids.length <= MAGE_GLYPH_LIMITS.ids); assert.ok(m0.gl.ids.every((id: string) => id === 'heavy'));
  assert.ok(Number.isFinite(g.magePower(m0.gl)));
});

// ------------------------------------------------------------------------------------------------ 2. Titan Tread under Mire Walk
// Open ash, both Echoes held (the Loamwake's Mire Walk, the Joka's Titan Tread), a still foe beside her path.
function tread({ mire = true } = {}) {
  const s: any = freshSave(); s.seed = 'TREAD-MIRE'; s.maxHp = 1e6; s.level = 25; s.perception.aperture = 3255;
  ensureEchoState(s); s.echoes.owned.kaiju = true; s.echoes.owned.mireCroc = true; s.echoes.equipped = [];
  const g: any = new Game(s, 0); g.rx = 5; g.ry = 5; g.loadArea('overworld', false); g.enemies = [];
  for (const t of g.map.tiles) { for (const f of ['structure', 'buildingId', 'encSides', 'wallSides', 'perch', 'canopy', 'skyPlatform', 'environment', 'rising', 'magma', 'volcanic', 'chasm']) delete t[f]; Object.assign(t, { kind: 'ash', blocked: false, elev: 0 }); }
  g.map.objects = []; g.map.enemySpawns = []; g.player.hp = s.maxHp; g.player.stamina = 1e3; s.maxStamina = 1e3;
  s.echoes.equipped = mire ? ['kaiju', 'mireCroc'] : ['kaiju']; // both set (the notch count is not what is tested here)
  g.player.x = 8; g.player.y = 16;
  const e: any = createCombatant('ashling', 10, 17, false, []); Object.assign(e, { id: 'f0', hp: 1e9, maxHp: 1e9, aggro: false, speedMultiplier: 0, damage: 0, baseDamage: 0 }); g.enemies.push(e);
  assert.ok(hasEcho(s, 'kaiju') && hasEcho(s, 'mireCroc') === mire);
  return { s, g, e, c: { t: 1000 } };
}
function run(g: any, c: any, seconds: number, x = 0, y = 0) {
  const input = { state: { x, y }, consume: () => false, held: () => false, reset() {} };
  for (let i = 0, n = Math.max(1, Math.round(seconds / DT)); i < n; i++) { g.update(DT, input, c.t); c.t += DT * 1000; }
}
const dive = (g: any, c: any) => { g.save.magicSkills.cooldowns ||= {}; for (const k of Object.keys(g.save.magicSkills.cooldowns)) g.save.magicSkills.cooldowns[k] = 0; g.lastUpdateNow = c.t; return g.castSpell('aegis'); };

test('Titan Tread under Mire Walk: tremors fire on their cadence round her below, Momentum builds and holds through the dive and the surfacing', () => {
  const { g, e, c } = tread(); const S = treadState(g);
  // on foot first: walk east and back past the foe for a few tremors
  for (let k = 0; k < 4; k++) run(g, c, .8, k % 2 ? -.5 : .5, 0);
  const n0 = S.n; assert.ok(n0 >= 2, `Momentum on foot: ${n0}`);
  assert.equal(dive(g, c), true, g.message); assert.ok(mireUnder(g), 'under the ground'); assert.equal(S.n, n0, 'the dive keeps Momentum');
  // under: a slow stick (4 tiles stretch over the 4 s clock), back and forth near the foe
  const f0 = S.fired, hp0 = e.hp, x0 = g.player.x; let underFrames = 0, ringAtHer = false;
  for (let i = 0; i < 8 / DT && mireUnder(g); i++) { const r0 = S.fired; run(g, c, DT, .3, 0); underFrames++;
    if (S.fired > r0 && mireUnder(g)) { const q = S.rings.reduce((a: any, b: any) => (b.at > a.at ? b : a)); ringAtHer = ringAtHer || Math.hypot(q.x - (g.player.x + .5), q.y - (g.player.y + .45)) < .2; } }
  const secs = underFrames * DT;
  assert.ok(g.player.x > x0 + 1, 'she moved under the ground'); assert.ok(secs >= MIRE_WALK.seconds - .5, `under for ${secs.toFixed(2)} s`);
  const firedUnder = S.fired - f0; assert.ok(firedUnder >= Math.floor(secs / TITAN_TREAD.cadence) - 1, `tremors below: ${firedUnder} in ${secs.toFixed(2)} s`);
  assert.ok(ringAtHer, 'each ring centred where she is below'); assert.ok(e.hp < hp0, 'the foe beside her path took them');
  assert.ok(!mireUnder(g), 'surfaced'); assert.ok(S.n >= n0 + firedUnder, `Momentum kept building and the surfacing kept it (${S.n})`);
  run(g, c, .5, .5, 0); assert.ok(S.n >= n0 + firedUnder, 'walking on after surfacing: still building');
  assert.ok(Number.isFinite(S.mult) && S.mult <= 1 + TITAN_TREAD.ramp.max + 1e-9);
});

test('Titan Tread under Mire Walk: standing still below for 3 s resets as usual; a short stand below does not', () => {
  const { g, c } = tread(); const S = treadState(g);
  for (let k = 0; k < 4; k++) run(g, c, .8, k % 2 ? -.5 : .5, 0); const n0 = S.n; assert.ok(n0 >= 2);
  assert.equal(dive(g, c), true); run(g, c, TITAN_TREAD.idle - .6); assert.ok(mireUnder(g)); assert.equal(S.n, n0, 'a short stand below holds it');
  run(g, c, .8); assert.ok(mireUnder(g), 'still below (standing holds the dive\'s clock)'); assert.equal(S.n, 0, `${TITAN_TREAD.idle} s still below: reset`);
});

test('Titan Tread: mounted, still no tremors; without Mire Walk the Aegis is the Aegis and the walk is as before', () => {
  const { g, s, c } = tread(); const m = stableMount(s, 'stalker').mount; startRide(s, m.id); g.mountRide = () => m;
  for (let k = 0; k < 6; k++) run(g, c, .8, k % 2 ? -.5 : .5, 0); assert.equal(treadState(g).fired, 0, 'riding: none');
  dive(g, c); assert.ok(!mireUnder(g), 'no dive while riding');
  for (let i = 0; i < 300; i++) titanTreadTick(g, DT, c.t += DT * 1000, { x: 1, y: 0 }); assert.equal(treadState(g).fired, 0);
  const P = tread({ mire: false }); for (let k = 0; k < 4; k++) run(P.g, P.c, .8, k % 2 ? -.5 : .5, 0); assert.ok(treadState(P.g).fired >= 2, 'on foot, as before');
});

test('Titan Tread under Mire Walk, 60 s of dives with every cooldown wiped: bounded, no NaN', () => {
  const { g, e, c } = tread(); const S = treadState(g), rings = S.rings;
  for (let t = 0; t < 60; t += .25) { if (!mireUnder(g)) dive(g, c); run(g, c, .25, Math.sin(t) >= 0 ? .4 : -.4, Math.cos(t * .7) * .2); }
  assert.equal(S.rings, rings); assert.equal(S.rings.length, TITAN_TREAD.rings); assert.ok((g.stormCues || []).length <= 4);
  assert.ok(Number.isFinite(S.mult) && Number.isFinite(e.hp) && Number.isFinite(g.player.x) && Number.isFinite(g.player.y)); assert.ok(S.fired > 30, `${S.fired}`);
});

// ------------------------------------------------------------------------------------------------ 3. the Storm Winder's clack below
// Open ash, the Atlas Stone and the Storm Winder, Mire Walk set, a still foe 4 tiles east. The stone is sent east above ground; then
// (dive) she goes under. `clackFrame` taps when the stone, still rolling, lies on her throw toward the foe.
function stoneWorld(seed = 'CLACK') {
  const s: any = freshSave(); s.seed = seed; s.maxHp = 1e6; s.level = 25; s.perception.aperture = 3255; ensureEchoState(s); s.echoes.owned.mireCroc = true;
  s.equipment.primary = { ...atlasItem(s, 0) }; s.equipment.secondary = { ...stormWinderItem(s, 0) };
  const g: any = new Game(s, 0); g.rx = 5; g.ry = 5; g.loadArea('overworld', false); g.enemies = [];
  for (const t of g.map.tiles) { for (const f of ['structure', 'buildingId', 'encSides', 'wallSides', 'perch', 'canopy', 'skyPlatform', 'environment', 'rising', 'magma', 'volcanic', 'chasm']) delete t[f]; Object.assign(t, { kind: 'ash', blocked: false, elev: 0 }); }
  g.map.objects = []; g.map.enemySpawns = []; g.player.hp = s.maxHp; s.echoes.equipped = ['mireCroc']; g.player.x = 10; g.player.y = 16; s.lastAim = { x: 1, y: 0 };
  const e: any = createCombatant('ashling', 14, 16, false, []); Object.assign(e, { id: 'f', hp: 1e9, maxHp: 1e9, aggro: false, speedMultiplier: 0, damage: 0, baseDamage: 0 }); g.enemies.push(e);
  const c = { t: 1000 }; run(g, c, 3 * DT); return { s, g, e, c };
}
function sendStone(W: any, under: boolean) { const { g, c } = W; g.atlasPress(c.t, { x: 1, y: 0 }); run(g, c, 20 * DT); if (under) { g.lastUpdateNow = c.t; assert.equal(dive(g, c), true, g.message); assert.ok(mireUnder(g)); } }
const onLine = (W: any) => { const { g, e, c } = W, S = g.atlas.stone, K = g.atlas; return c.t >= (g.toolReadyAt || 0) && (S.mode === 'out' || S.mode === 'turn' || S.mode === 'back') && c.t >= K.rehitAt && S.x > g.player.x + .5 && S.x < e.x + .5 && Math.abs(S.y - (e.y + .45)) < .3; };
function clackFrame(W: any, max = 120) { const { g, c } = W; for (let i = 0; i < max; i++) { if (onLine(W)) { g.lastUpdateNow = c.t; return g.fireSecondary(c.t, { x: 1, y: 0 }); } run(g, c, DT); } return false; }
const portalsOn = (g: any) => (g.stormWinder?.portals || []).filter((q: any) => q.on).length;

test('Storm Winder under Mire Walk: a tap that clacks the stone sends it on and the stone strikes the foe above; no portal opens', () => {
  const W = stoneWorld(); sendStone(W, true); const { g, e, c } = W, K = g.atlas;
  let fromStone = 0, fromWinder = 0; const ab = g.atlasBlow.bind(g), wb = g.winderBlow.bind(g); g.atlasBlow = (...a: any[]) => { const r = ab(...a); fromStone += r > 0 ? r : 0; return r; }; g.winderBlow = (...a: any[]) => { const r = wb(...a); fromWinder += r > 0 ? r : 0; return r; };
  const r0 = K.rehits; assert.equal(clackFrame(W), true, 'the tap is taken from below'); assert.ok(mireUnder(g));
  assert.equal(K.rehits, r0 + 1, 'the clack'); assert.equal(K.stone.mode, 'out', 're-launched'); assert.equal(portalsOn(g), 0, 'no portal from below');
  const hp = e.hp; run(g, c, 1); assert.ok(e.hp < hp && fromStone > 0, 'the stone strikes the foe above her'); assert.equal(fromWinder, 0, 'the Winder\'s own blow: none');
  // without clacking, the stone comes home and follows her under the ground
  const N = stoneWorld(); sendStone(N, true); run(N.g, N.c, 2.5); assert.equal(N.g.atlas.stone.mode, 'follow'); assert.ok(Math.hypot(N.g.atlas.stone.x - N.g.player.x - .5, N.g.atlas.stone.y - N.g.player.y - .45) < 2, 'it follows her below');
});

test('Storm Winder under Mire Walk: a tap that misses the stone deals nothing; Attack and the hold\'s step stay refused', () => {
  const W = stoneWorld(); sendStone(W, true); const { g, e, c } = W; run(g, c, 2.4); assert.equal(g.atlas.stone.mode, 'follow', 'the stone is home');
  const hp = e.hp, r0 = g.atlas.rehits; g.lastUpdateNow = c.t; assert.equal(g.fireSecondary(c.t, { x: 1, y: 0 }), true, 'the tap is taken (its cooldown runs)');
  assert.ok(g.toolReadyAt > c.t); run(g, c, 1); assert.equal(e.hp, hp, 'a miss from below: 0 damage'); assert.equal(portalsOn(g), 0); assert.equal(g.atlas.rehits, r0);
  // Attack: refused, the stone stays home
  g.lastUpdateNow = c.t; const out = g.primaryAttack(c.t, { x: 1, y: 0 }); assert.ok(!out || (Array.isArray(out) && !out.length)); assert.equal(g.atlas.stone.mode, 'follow', 'Attack does not send the stone from below');
  assert.equal(g.penned(c.t), true); assert.equal(g.winderBlinkBlocked(c.t), true, 'no step through a portal from below');
  // without the Atlas Stone in hand the Winder stays refused below
  const B = stoneWorld(); B.s.equipment.primary = { ...freshSave().equipment.primary }; B.g.lastUpdateNow = B.c.t; dive(B.g, B.c); assert.ok(mireUnder(B.g)); assert.equal(B.g.winderBelow(), false); assert.equal(B.g.fireSecondary(B.c.t, { x: 1, y: 0 }), false);
});

test('Storm Winder above ground: unchanged (a tap opens its portal under the foe and strikes it; a clack is not paid by Heavenly Pact)', () => {
  const W = stoneWorld(); sendStone(W, false); const { g, e, c } = W; assert.ok(!mireUnder(g)); assert.equal(g.winderBelow(), false);
  g.pactUntil = c.t + 30000; g.player.stamina = g.save.maxStamina; let fromWinder = 0; const wb = g.winderBlow.bind(g); g.winderBlow = (...a: any[]) => { const r = wb(...a); fromWinder += r > 0 ? r : 0; return r; };
  const r0 = g.atlas.rehits, st = g.player.stamina; assert.equal(clackFrame(W), true); assert.equal(g.atlas.rehits, r0 + 1, 'the clack, as ever'); assert.ok(portalsOn(g) >= 1, 'its portal opens');
  assert.equal(g.player.stamina, st, 'no Pact stamina for a clack above ground'); assert.ok(!g.pactSwings);
  run(g, c, 1); assert.ok(fromWinder > 0 && e.hp < 1e9, 'the portal strikes');
});

test('Storm Winder under Mire Walk with Heavenly Pact: a clack spends the Pact\'s stamina and its stone hit carries the Pact strike an Attack press would above ground', () => {
  const hit = (pact: boolean) => { const W = stoneWorld('PACT'); sendStone(W, true); const { g, e, c } = W; if (pact) g.pactUntil = c.t + 30000; g.player.stamina = g.save.maxStamina;
    const st = g.player.stamina, hp = e.hp; assert.equal(clackFrame(W), true); const spent = st - g.player.stamina, armed = g.pactArmed ? g.pactArmed.amount : 0, power = g.pactStrikePower(c.t);
    run(g, c, 1.2); return { W, spent, armed, power, dealt: hp - e.hp, swings: g.pactSwings || 0, left: g.pactArmed }; };
  const P = hit(true), N = hit(false), cost = pactCost(P.W.g.save.maxStamina, P.W.g.pactClass());
  assert.equal(P.swings, 1, 'one paid clack'); assert.ok(Math.abs(P.spent - cost) < 1e-9, `the Pact's cost: ${P.spent} of ${cost}`); assert.equal(N.spent, 0, 'no Pact: no stamina');
  assert.ok(P.armed > 0 && Math.abs(P.armed - P.power) < 1e-9, 'the strike armed is the Pact\'s strike power'); assert.equal(P.left, null, 'it landed with the stone\'s blow');
  // the same strike above ground: the Pact's strike landed on a twin foe there (pactLand, as pactStrike lands an Attack press's)
  const A = stoneWorld('PACT'); A.g.pactUntil = A.c.t + 30000; const twin = A.e, h0 = twin.hp; A.g.pactLand(twin, P.power, A.c.t); const above = h0 - twin.hp;
  assert.ok(above > 0 && Math.abs((P.dealt - N.dealt) - above) <= Math.max(1, above * 1e-6), `the Pact's share below equals above ground: ${P.dealt - N.dealt} vs ${above}`);
});
