// The new world beasts' rewards (Tim, 2026-12-29): the Joka's walking tremor negated by a dodge's i-frames; a kin joiner she fells pays as
// its own hunt's fall (its Echo once, its material, half its bounty, codex.kills), once a body; each beast's boss material and the Stalker's
// and the Questing Beast's; their Boss Forge recipes in the 250/500 tiers (an armour look, a trophy, a round or coating each); the three
// armour looks; Titan Tread, the Joka's new Echo (cadence, Momentum, its reset, the Quake, bounded visuals, the shake setting, and a DPS
// comparison against Starquill and the Bristling Mane); the Lynx Engine (recipe gate, moves, indoor rules, Beastmaster, save and resume,
// both views, every blow at or under the Triceratops's); and the progression rows.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game, characterStats } from '../src/game.ts';
import { serializeSave, deserializeSave } from '../src/persistence.ts';
import { createCombatant, dodge, DODGE_GUARD } from '../src/combat.ts';
import { KAIJU, TITAN_TREAD, TITAN_TREAD_ECHO_ID } from '../src/kaiju.ts';
import { kaijuQuake, dodgeIFrames, titanTreadTick, treadState } from '../src/kaiju-hooks.ts';
import { drawTitanTread } from '../src/kaiju-render.ts';
import { lynxDodge } from '../src/lumen-lynx-hooks.ts';
import { ECHOES, echoEvent, tickEchoes } from '../src/echoes.ts';
import { WORLD_BEASTS, KIN_REWARD, kinJoinerSpoils, ensureWorldBeasts } from '../src/world-beasts.ts';
import { BOSS_MATERIALS, bossMaterialDrop, bossOf } from '../src/boss-skins.ts';
import { FORGE_RECIPES, BOSS_TROPHIES, TROPHY_MAX_ADD, COATINGS, ROUND_TEXT, ART_ARMOUR, ensureBossForge, craftForge, forgeMissing, cardRecipes, recipeTier, recipeTierGate, applyRoundStatus, applyCoat, killsByText, FORGE_MATERIALS } from '../src/boss-forge.ts';
import { ROUND_KINDS, ROUND_DAMAGE_MAX, roundDamage } from '../src/tool-forms.ts';
import { cosmetic, ownsSkin, wornSkin, bodyLook, FORGE_ARMOUR_LOOKS, FORGE_ARMOUR_IDS, FORGE_SKIN_SHADE_FROM } from '../src/cosmetics.ts';
import { forgeSkinGlsl } from '../src/forge-skin-looks.ts';
import { wardrobeSkinRows } from '../src/wardrobe.ts';
import { MOUNT_BEASTS, MOUNT_IDS, FORGED_MOUNT_IDS, INDOOR_MOUNT_IDS, BEASTMASTER, TRICERATOPS_ATTACKS, TRICERATOPS_INDOOR, stableMount, startRide, ridingMount, beastmasterMount, indoorMount, mountById } from '../src/beast-mounts.ts';
import { FORGE_MOUNTS, ensureForgedRecord, forgeRiding, forgeReadiness, FORGE_POSE, forgeState } from '../src/forge-mounts.ts';
import { FORGE_MOUNT_MODELS, FORGE_MOUNT_TRIANGLES, FORGE_VIEW_COLOURS, forgeMountKind, forgeMountFrame } from '../src/forge-mounts-view.ts';
import { drawMount, drawMountFront } from '../src/beast-mounts-render.ts';
import { modelTriangleCount } from '../src/close-view-models.ts';
import { shakeOffset, shakeQuiet } from '../src/spino-rex.ts';
import { PROGRESSION_ROWS, ROW_BY_ID, stateV0 } from '../src/progression.ts';

const journey = (seed = 'BEAST-REWARDS') => { const s: any = freshSave(); s.seed = seed; return s; };
const deep = () => { const s = journey(); s.explored['600,0'] = true; ensureBossForge(s); return s; }; // past ring 500: both tiers open
const tier1 = () => { const s = journey(); s.explored['300,0'] = true; ensureBossForge(s); return s; }; // past ring 250 only
const BOSSES = ['gnashmane', 'kaiju', 'lumenLynx', 'stalker', 'questingBeast'];
const NEW_MATS = { gnashmane: 'gnashQuill', kaiju: 'jokaIron', lumenLynx: 'lumenFur', stalker: 'stalkerSilver', questingBeast: 'questingHorn' };
const rich = (s: any, kills = 9) => { Object.assign(s.materials, { cinderIron: 999, lumenDust: 999, wood: 999, stone: 999 }); for (const k of Object.keys(BOSS_MATERIALS)) s.materials[k] = 99; s.codex.kills = Object.fromEntries(Object.values(BOSS_MATERIALS).map((m: any) => [m.boss, kills])); return s; };
const flat = () => ({ width: 32, height: 32, exits: { west: 16, east: 16, north: 16, south: 16 }, tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'savannaGrass', elev: 0, blocked: false })), objects: [] as any[], enemySpawns: [] });
function pad() { const held = new Set<string>(), pressed = new Set<string>(); return { held, pressed, input: { state: { x: 0, y: 0 }, consume: (k: string) => pressed.delete(k), held: (k: string) => held.has(k) } }; }
const foe = (g: any, id: string, x: number, y: number, extra = {}) => { const e = Object.assign(createCombatant('rootBrute', x, y), { id, hp: 5000, maxHp: 5000, speedMultiplier: 1e-6, damage: 0, cooldown: 99, meleePatterns: [], aggro: false }, extra); g.enemies.push(e); return e; };
function riding(beast = 'lynxEngine', map: any = flat()) {
  const save = journey(); const g: any = new Game(save, 0); g.map = map; g.enemies = []; g.builds = []; g.projectiles = []; g.tickWorldBeasts = () => {};
  Object.assign(g.player, { x: 10, y: 10, facing: 'right', hp: save.maxHp, stamina: save.maxStamina }); save.lastAim = { x: 1, y: 0 };
  const m = stableMount(save, beast).mount; ensureForgedRecord(m); startRide(save, m.id); g._mountHp = g.player.hp;
  return { g, m, save, ...pad(), t: { now: 1000 } };
}
const run = (W: any, ms: number) => { for (let i = 0; i < ms; i += 50) { W.t.now += 50; W.g.update(.05, W.input, W.t.now); } };
function mockCtx() { const ops: string[] = []; return { ops, ctx: new Proxy({}, { get: (o: any, k: string) => (k in o ? o[k] : typeof k === 'string' ? (...a: any[]) => { ops.push(k); } : undefined), set: (o: any, k, v) => { o[k] = v; return true; } }) as any }; }

// ------------------------------------------------------------------------------------------------ the Joka's tremor and a dodge
test('the Joka\'s walking tremor: a dodge\'s i-frames negate it (the dash and its guard window); an unguarded dash, a jump or a ward do not', () => {
  const s = journey('TREMOR-DODGE'); const g: any = new Game(s, 0); const p = g.player, max = s.maxHp; p.hp = max; p.stamina = 999;
  const share = KAIJU.tremor.share, want = Math.max(1, Math.round(max * share));
  g.lastUpdateNow = 1000; dodge(p, 1000, 1, 0, 0, 260); assert.equal(dodgeIFrames(p, 1100), true);
  assert.equal(kaijuQuake(g, { id: 'J' }, share, p.x, p.y, null), 0, 'mid-dash: nothing'); assert.equal(p.hp, max);
  assert.ok(g.stormCues.some((c: any) => c.sound === 'footApato'), 'still heard');
  g.lastUpdateNow = 1000 + DODGE_GUARD.ms - 20; assert.equal(kaijuQuake(g, { id: 'J' }, share, p.x, p.y, null), 0, 'the guard window after the dash');
  g.lastUpdateNow = 1000 + DODGE_GUARD.ms + 20; assert.equal(kaijuQuake(g, { id: 'J' }, share, p.x, p.y, null), want, 'once the i-frames end, it lands'); p.hp = max;
  // a dash inside the guard's recharge is unguarded (DODGE_GUARD): no i-frames, the tremor lands
  g.lastUpdateNow = 1500; dodge(p, 1500, 1, 0, 0, 260); assert.equal(p.dodgeUnguarded, true); assert.equal(kaijuQuake(g, { id: 'J' }, share, p.x, p.y, null), want, 'an unguarded dash'); p.hp = max;
  // a ward's invulnerability (not a dodge) and a jump still never turn it
  const h: any = new Game(journey('TREMOR-WARD'), 0); h.lastUpdateNow = 5000; h.player.hp = max; h.player.invulnerableUntil = 1e12; h.jumpUntil = 1e12;
  assert.equal(kaijuQuake(h, { id: 'J' }, share, 0, 0, null), want, 'a ward or a jump: it lands');
});

// ------------------------------------------------------------------------------------------------ kin joiners pay, once a body
function joiner(g: any, kind: string, id = `host:kin:${kind}`) { const e: any = createCombatant(kind, g.player.x + 2, g.player.y, false, []); Object.assign(e, { id, kinJoinOf: 'host', noRewards: true, boss: false, hp: 0, dead: true }); g.enemies.push(e); return e; }
test('a kin joiner she fells: the same credit as a full fight (its Echo once, its material, codex.kills) and half its bounty; never twice for one body', () => {
  for (const kind of ['gnashmane', 'kaiju', 'lumenLynx']) {
    const s = journey(`KIN-PAY-${kind}`); s.level = 20; const g: any = new Game(s, 0); g.enemies = [];
    const B = WORLD_BEASTS[kind], half = Math.round((B.rewardMarks + B.rewardPerLevel * 20) * KIN_REWARD.bounty);
    const c0 = s.currency || 0, e = joiner(g, kind); g.defeatEnemy(e, 1000);
    assert.equal(s.echoes.owned[kind], true, `${kind}: its Echo`); assert.equal(s.materials[NEW_MATS[kind]], 1, `${kind}: its material`);
    assert.equal(s.codex.kills[kind], 1, `${kind}: counted (research, Beastmaster, the Forge's kill gates)`);
    assert.ok((s.currency || 0) - c0 >= half, `${kind}: half its bounty (${(s.currency || 0) - c0} of ${half}+)`); const c1 = s.currency;
    assert.equal(s.worldBeasts[kind].kinSlain, 1); assert.deepEqual(s.worldBeasts[kind].kinPaid, [e.id]); assert.equal(s.worldBeasts[kind].slain, 0, 'its own hunt untouched');
    g.defeatEnemy(e, 1100); assert.equal(s.currency, c1, 'the same body again: nothing'); assert.equal(s.materials[NEW_MATS[kind]], 1);
    // the same body back after a reload (its id in the ledger): nothing; a new body pays its material and bounty, never a second Echo
    const r: any = new Game(deserializeSave(serializeSave(s)), 0); r.enemies = []; const back = joiner(r, kind); const cr = r.save.currency; r.defeatEnemy(back, 2000);
    assert.equal(r.save.materials[NEW_MATS[kind]], 1, 'a ledgered body pays nothing'); assert.ok(r.save.currency - cr < half, 'no bounty');
    const fresh = joiner(r, kind, `other:kin:${kind}`); r.defeatEnemy(fresh, 2100); assert.equal(r.save.materials[NEW_MATS[kind]], 2, 'a new joiner: its material'); assert.equal(r.save.worldBeasts[kind].kinSlain, 2);
  }
  // not a joiner (no kinJoinOf), or a summon: noRewards still pays nothing
  const s = journey('KIN-NOT'); const g: any = new Game(s, 0); g.enemies = []; const e: any = createCombatant('gnashmane', 5, 5, false, []); Object.assign(e, { id: 'n', noRewards: true, hp: 0, dead: true }); g.defeatEnemy(e, 1000);
  assert.ok(!s.materials.gnashQuill && !s.echoes.owned.gnashmane); assert.equal(kinJoinerSpoils(s, { kind: 'gnashmane', id: 'x', kinJoinOf: 'h', summonedBy: 'y' }), null);
  // the ledger is bounded and normalised on load
  const L: any = journey('KIN-LEDGER'); ensureWorldBeasts(L); L.worldBeasts.kaiju.kinPaid = [...Array.from({ length: 20 }, (_, i) => `b${i}`), 7, '']; L.worldBeasts.kaiju.kinSlain = '3.7';
  const m = migrateSave(JSON.parse(JSON.stringify(L))); assert.equal(m.worldBeasts.kaiju.kinPaid.length, KIN_REWARD.ledger); assert.equal(m.worldBeasts.kaiju.kinSlain, 3); assert.equal(m.version, 14);
  assert.equal(freshSave().worldBeasts?.kaiju?.kinPaid, undefined, 'absent until one falls');
});

// ------------------------------------------------------------------------------------------------ the materials
test('each new beast leaves its material on every kill (the first too), and so do the Stalker and the Questing Beast; never a summon, a Stalker copy or a no-reward foe', () => {
  for (const b of BOSSES) { const k = NEW_MATS[b], M: any = BOSS_MATERIALS[k]; assert.ok(M && M.boss === b && M.every === 1 && M.first === 1, b); assert.ok(FORGE_MATERIALS.includes(k), `${k} on the Forge's list`); }
  const s = journey('MATS'), body = (o: any) => ({ id: Math.random().toString(36), ...o });
  for (const [b, o] of [['gnashmane', { kind: 'gnashmane', worldBeast: 'gnashmane' }], ['kaiju', { kind: 'kaiju', worldBeast: 'kaiju' }], ['lumenLynx', { kind: 'lumenLynx', worldBeast: 'lumenLynx' }], ['stalker', { kind: 'stalker', stalker: true }], ['questingBeast', { kind: 'questingBeast', questingBeast: true }]] as any) {
    assert.equal(bossOf(o), b); const first = bossMaterialDrop(s, body(o), true); assert.equal(first.count, 1, `${b}: the first kill`); const later = bossMaterialDrop(s, body(o), false); assert.equal(later.count, 1, `${b}: a later kill`);
    assert.equal(s.materials[NEW_MATS[b]], 2); assert.match(later.detail, /Boss Forge/); }
  assert.equal(bossMaterialDrop(s, { kind: 'stalker', stalker: true, stalkerOf: 'x' }), null, 'a Stalker copy'); assert.equal(bossMaterialDrop(s, { kind: 'kaiju', summonedBy: 'q' }), null, 'a summon');
  assert.equal(bossMaterialDrop(s, { kind: 'kaiju', noRewards: true }), null, 'no rewards (not a joiner)'); assert.equal(bossMaterialDrop(s, { kind: 'kaiju', noRewards: true, kinJoinOf: 'h' }), null, 'a joiner only through its own reward');
  const paid: any = { kind: 'lumenLynx' }; bossMaterialDrop(s, paid); assert.equal(bossMaterialDrop(s, paid), null, 'one body, once');
});

// ------------------------------------------------------------------------------------------------ the recipes and their tiers
test('the Forge recipes: each beast\'s armour and trophy at tier 1, its round or coating and the Lynx Engine at tier 2; trophies at most +2; the Lynx Engine gated on all four cats\' kills', () => {
  const T1 = ['quillmane:armour', 'forgeback:armour', 'lumenpelt:armour', 'trophy:quillClasp', 'trophy:treadStone', 'trophy:moonClaw'], T2 = ['rot-coating', 'conduit-rounds', 'lightspike-rounds', 'lynx-engine'];
  for (const id of T1) { assert.ok(FORGE_RECIPES[id], id); assert.equal(recipeTier(id), 1, id); } for (const id of T2) { assert.ok(FORGE_RECIPES[id], id); assert.equal(recipeTier(id), 2, id); }
  assert.equal(FORGE_RECIPES['rot-coating'].material, 'gnashQuill'); assert.equal(FORGE_RECIPES['conduit-rounds'].material, 'jokaIron'); assert.equal(FORGE_RECIPES['lightspike-rounds'].material, 'lumenFur');
  for (const id of ['quillClasp', 'treadStone', 'moonClaw']) { const T: any = BOSS_TROPHIES[id]; assert.equal(Object.values(T.adds).reduce((a: number, b: any) => a + b, 0), T.add); assert.ok(T.add <= TROPHY_MAX_ADD, id); }
  // the tiers: past ring 250 the armour and trophies are made; the deeper recipes greyed out until ring 500
  const a = rich(tier1()); for (const id of T1) { const r = craftForge(a, id); assert.equal(r.ok, true, `${id}: ${r.message}`); }
  for (const id of T2) { assert.match(recipeTierGate(a, id), /Opens past ring 500/); assert.equal(craftForge(a, id).ok, false, id); }
  assert.ok(cardRecipes(a, 'gnashQuill').some((r: any) => r.id === 'rot-coating' && r.tierGate), 'greyed on its card');
  // the Lynx Engine: K2 Lumenlynx, K2 Gnashmane, K2 Stalker, K1 Questing Beast
  const R: any = FORGE_RECIPES['lynx-engine']; assert.deepEqual({ ...R.killsBy }, { lumenLynx: 2, gnashmane: 2, stalker: 2, questingBeast: 1 }); assert.equal(R.group, 'mount'); assert.equal(R.mount, 'lynxEngine');
  for (const k of ['lumenFur', 'gnashQuill', 'stalkerSilver', 'questingHorn']) assert.ok(R.cost[k] > 0, `costs ${k}`);
  const b = rich(deep(), 0); b.codex.kills = { lumenLynx: 2, gnashmane: 1, stalker: 2 };
  assert.deepEqual(forgeMissing(b, 'lynx-engine').filter((w) => /kill/.test(w)), ['1 more Gnashmane kill', '1 more Questing Beast kill']); assert.equal(craftForge(b, 'lynx-engine').ok, false); assert.equal(b.materials.lumenFur, 99, 'nothing spent');
  b.codex.kills.gnashmane = 2; b.codex.kills.questingBeast = 1; b.codex.kills.kaiju = 1; const made = craftForge(b, 'lynx-engine'); assert.equal(made.ok, true, made.message);
  assert.ok(b.mounts.stable.some((m: any) => m.beast === 'lynxEngine')); assert.equal(b.materials.lumenFur, 99 - R.cost.lumenFur); assert.equal(craftForge(b, 'lynx-engine').ok, false, 'one only');
  for (const k of R.cards) assert.ok(cardRecipes(b, k).some((r: any) => r.id === 'lynx-engine' && r.owned), `on the ${k} card`);
  assert.equal(killsByText(R.killsBy), '2 Lumenlynx, 2 Gnashmane, 2 Stalker and 1 Questing Beast kills');
  // the rounds and coating: made at tier 2, within the round damage guardrail
  for (const id of ['conduit-rounds', 'lightspike-rounds', 'rot-coating']) { const r = craftForge(b, id); assert.equal(r.ok, true, `${id}: ${r.message}`); }
  for (const k of ['lightspike', 'conduit']) { assert.ok(roundDamage(k) <= ROUND_DAMAGE_MAX); assert.ok(ROUND_TEXT[k].length > 30); } assert.equal(b.bossForge.coat.kind, 'rot');
});

test('the new rounds and the Rot Coating on a foe: Lightspike spikes the lane behind, Conduit arcs to two and smoulders, Rot lays cracks (bosses half)', () => {
  const struck: any[] = [], W = { strike: (q: any, n: number) => struck.push([q.id, n]), enemies: [] as any[] };
  const e: any = { id: 'e', x: 5, y: 5, hp: 100 }, behind: any = { id: 'b', x: 6.5, y: 5.2, hp: 100 }, side: any = { id: 's', x: 5, y: 7, hp: 100 }, far: any = { id: 'f', x: 9, y: 5, hp: 100 }; W.enemies.push(e, behind, side, far);
  assert.equal(applyRoundStatus(e, { round: 'lightspike', dx: 1, dy: 0 }, 1000, 'normal', W, 100), 'spike'); assert.deepEqual(struck, [['b', 35]], 'only the foe in the lane behind'); assert.ok(e.hitStun >= ROUND_KINDS.lightspike.lightspike.stagger);
  struck.length = 0; assert.equal(applyRoundStatus(e, { round: 'conduit', dx: 1, dy: 0 }, 1000, 'normal', W, 100), 'arc'); assert.equal(struck.length, 2, 'two arcs'); assert.deepEqual(struck.map((q) => q[0]).sort(), ['b', 's']); assert.ok(e.glyphBurn?.until > 1000, 'smouldering');
  const s: any = journey('ROT'); s.bossForge = { ...s.bossForge, coat: { kind: 'rot', hits: 40 } }; ensureBossForge(s);
  const f: any = { id: 'r', x: 0, y: 0, hp: 99 }; for (let i = 0; i < 7; i++) applyCoat(s, f, 10, 1000 + i, 'normal', null); assert.equal(f.fracture.n, COATINGS.rot.rot.max); assert.ok(Math.abs(f.fracture.per - COATINGS.rot.rot.taken) < 1e-9);
  const boss: any = { id: 'B', x: 0, y: 0, hp: 99, boss: true }; applyCoat(s, boss, 10, 2000, 'boss', null); assert.ok(Math.abs(boss.fracture.per - COATINGS.rot.rot.taken * COATINGS.rot.rot.bossShare) < 1e-9); assert.equal(s.bossForge.coat.hits, 32);
});

// ------------------------------------------------------------------------------------------------ the cosmetics
test('the cosmetics: Quillmane, Forgeback and Lumenpelt armour, palette and accent only, made at the Forge, hidden until made, worn through the shader\'s body look', () => {
  const ids = ['quillmane:armour', 'forgeback:armour', 'lumenpelt:armour'], from = ['gnashmane', 'kaiju', 'lumenLynx'];
  ids.forEach((id, i) => { const c: any = cosmetic(id); assert.ok(c, id); assert.equal(c.type, 'armour'); assert.equal(c.from, from[i]); assert.equal(c.close.kit, '', 'no triangle added'); assert.equal(c.close.shade, FORGE_SKIN_SHADE_FROM + 3 + i); assert.ok(c.std.armour.suit.body && c.std.armour.suit.band); });
  assert.deepEqual(FORGE_ARMOUR_IDS.slice(0, 3), ['gilt', 'masonsHod', 'lamplighter'], 'the earlier three keep their shades');
  const glsl = forgeSkinGlsl(); for (const k of ['23.5', '24.5', '25.5']) assert.ok(glsl.includes(`u_body>${k}`), k);
  for (const k of ['quillmane', 'forgeback', 'lumenpelt']) { const L: any = FORGE_ARMOUR_LOOKS[k]; assert.deepEqual({ ...FORGE_RECIPES[L.id].cost }, { ...(ART_ARMOUR as any)[k].cost }); assert.equal(FORGE_RECIPES[L.id].material, L.material); }
  const s = rich(tier1()); assert.ok(!wardrobeSkinRows(s).some((r: any) => r.skins?.some((k: any) => ids.includes(k.id))), 'hidden until made');
  for (const id of ids) { const r = craftForge(s, id); assert.equal(r.ok, true, r.message); assert.ok(ownsSkin(s, id)); }
  assert.equal(wornSkin(s, 'armour'), 'lumenpelt:armour'); assert.equal(bodyLook(s).shade, FORGE_SKIN_SHADE_FROM + 5); assert.equal(craftForge(s, ids[0]).ok, false, 'already yours');
  const k = rich(tier1(), 2); assert.equal(craftForge(k, ids[1]).ok, false, 'its kills first (3)');
  // each keeps its unique Echo
  assert.equal(ECHOES.gnashmane.name, 'Bristling Mane'); assert.equal(ECHOES.kaiju.name, 'Titan Tread'); assert.equal(ECHOES.lumenLynx.name, 'Starquill');
});

// ------------------------------------------------------------------------------------------------ Titan Tread
const STAGE = { 110: [25, 30, 30, 3255], 460: [60, 69, 69, 39652] };
function treadWorld(echo = 'kaiju', points = 110, foes = 1, seed = 'TREAD') {
  const [level, power, arm, aperture] = STAGE[points], s: any = freshSave(); s.seed = `${seed}-${points}`; s.level = level; s.perception.aperture = aperture;
  const D = Math.round(points * .5), V = Math.round(points * .25); s.stats = { Might: 1, Finesse: 1, Focus: 1 + D, Vigor: 1 + V, Resolve: 1 + points - D - V };
  s.equipment.primary = { id: 'salvage-blade', name: 'Salvage Blade', slot: 'primary', property: 'steady', power, basePower: power, upgradeRank: 0, affixes: [] }; s.equipment.armor = { ...s.equipment.armor, power: arm }; s.maxHp = s.hp = characterStats(s).maxHp;
  if (echo) { s.echoes.owned[echo] = true; s.echoes.equipped = [echo]; }
  const g: any = new Game(s, 0); g.paused = false; s.session.paused = false; g.map = flat(); g.area = 'overworld'; g.enemies = [];
  for (let i = 0; i < foes; i++) foe(g, `f${i}`, 16 + (i % 2) * .6, 16 + (i >> 1) * .6, { hp: 1e9, maxHp: 1e9 });
  const p = g.player; p.x = 18.3; p.y = 16.3; p.hp = s.maxHp; return { g, s, p, now: 1000, a: 0 };
}
// One frame: she walks round the foes (2 tiles out, 1.9 tiles a second), or stands; `tick` false skips the Echo (a comparison's own).
function step(T: any, dt: number, walk = true, tick = true) { T.now += dt * 1000; T.g.lastUpdateNow = T.now; if (walk) { T.a += dt * 1.9 / 2; T.p.x = 16.3 + Math.cos(T.a) * 2; T.p.y = 16.3 + Math.sin(T.a) * 2; } const mv = walk ? { x: -Math.sin(T.a), y: Math.cos(T.a) } : { x: 0, y: 0 }; if (tick) titanTreadTick(T.g, dt, T.now, mv); return mv; }
test('Titan Tread: a tremor each step-beat of a real walk; none standing, mounted, or without the Echo', () => {
  const T = treadWorld(); const dt = 1 / 30; for (let t = 0; t < 10; t += dt) step(T, dt); const S = treadState(T.g);
  assert.ok(Math.abs(S.fired - 10 / TITAN_TREAD.cadence) <= 1, `about one each ${TITAN_TREAD.cadence} s (${S.fired} in 10 s)`); assert.ok(T.g.enemies[0].hp < 1e9, 'it struck');
  const n = S.fired; for (let t = 0; t < 5; t += dt) step(T, dt, false); assert.equal(S.fired, n, 'standing: none');
  // the stick held into a wall (her feet not moving): not a walk
  for (let t = 0; t < 3; t += dt) { T.now += dt * 1000; titanTreadTick(T.g, dt, T.now, { x: 1, y: 0 }); } assert.equal(S.fired, n, 'pushing a wall is not walking');
  const off = treadWorld(''); for (let t = 0; t < 5; t += dt) step(off, dt); assert.equal(off.g._titanTread, undefined, 'without the Echo: nothing');
  const M = treadWorld(); const m = stableMount(M.s, 'stalker').mount; startRide(M.s, m.id); M.g.mountRide = () => m; for (let t = 0; t < 5; t += dt) step(M, dt); assert.equal(treadState(M.g).fired, 0, 'riding: the mount walks, not she');
});
test('Titan Tread: Momentum climbs 15% a tremor to ×1.9 after six; a dodge, a dash or a hard hit resets it, a light hit does not, nor a short stand; every 4th tremor at full is a wider Quake that knocks ordinary foes down; bosses only take the blow', () => {
  const T = treadWorld('kaiju', 110, 1), dt = 1 / 30, S = treadState(T.g), mults: number[] = [];
  const far = foe(T.g, 'far', 16.3 + 2 + TITAN_TREAD.radius + .9, 16.3, { hp: 1e9, maxHp: 1e9 }); // beyond the ring, inside a Quake's
  const boss = foe(T.g, 'boss', 16.6, 16, { hp: 1e9, maxHp: 1e9, boss: true }); let farHits = 0, quakeKnock = false, ordinaryStagger = false;
  for (let t = 0; t < 14; t += dt) { const f0 = S.fired, fh = far.hp; far.x = T.p.x + TITAN_TREAD.radius + .9; far.y = T.p.y; for (const e of T.g.enemies) e.hitStun = 0; step(T, dt);
    if (S.fired > f0) { mults.push(+S.mult.toFixed(2)); if (far.hp < fh) farHits++; const e0 = T.g.enemies[0]; if (e0.hitStun >= TITAN_TREAD.quake.knock - 1e-9) quakeKnock = true; else if (e0.hitStun >= TITAN_TREAD.stagger - 1e-9) ordinaryStagger = true; assert.equal(boss.hitStun || 0, 0, 'a boss is never staggered by it'); } }
  assert.deepEqual(mults.slice(0, 8), [1, 1.15, 1.3, 1.45, 1.6, 1.75, 1.9, 1.9], `Momentum ${mults}`); assert.ok(boss.hp < 1e9, 'a boss takes the blow');
  assert.ok(S.quakes >= 2 && farHits === S.quakes, `a Quake reaches ${TITAN_TREAD.quake.radius}× as far (${farHits} of ${S.quakes} quakes)`); assert.ok(quakeKnock && ordinaryStagger, 'a knockdown on a Quake, a stagger otherwise');
  // a light hit keeps it; a hard one resets it
  T.p.hp -= Math.round(T.s.maxHp * .04); step(T, dt); assert.ok(S.n >= 7, 'a light hit: kept'); T.p.hp = T.s.maxHp;
  step(T, dt); T.p.hp -= Math.round(T.s.maxHp * (TITAN_TREAD.hard + .05)); step(T, dt); assert.equal(S.n, 0, 'a hard hit: reset'); assert.equal(S.mult, 1); T.p.hp = T.s.maxHp;
  for (let t = 0; t < 4; t += dt) step(T, dt); assert.ok(S.n >= 3); T.p.dodgeUntil = T.now + 260; step(T, dt); assert.equal(S.n, 0, 'a dodge: reset');
  for (let t = 0; t < 4; t += dt) step(T, dt); const k = S.n; for (let t = 0; t < TITAN_TREAD.idle - .5; t += dt) step(T, dt, false); assert.equal(S.n, k, 'a short stand holds it');
  for (let t = 0; t < 1; t += dt) step(T, dt, false); assert.equal(S.n, 0, `${TITAN_TREAD.idle} s still: reset`);
  for (let t = 0; t < 4; t += dt) step(T, dt); assert.ok(S.n > 0); T.p.x += 3; step(T, dt, false); assert.equal(S.n, 0, 'a dash (a jump of tiles in a frame): reset');
});
test('Titan Tread for 60 s, every frame: bounded (4 rings, one shake object), no NaN; its shake respects the setting; its rings drawn under reduced motion', () => {
  const T = treadWorld('kaiju', 460, 6), dt = 1 / 60; const S = treadState(T.g), rings = S.rings; let shake: any = null;
  for (let t = 0; t < 60; t += dt) { step(T, dt); shake ||= T.g.spinoShake; assert.equal(T.g.spinoShake, shake, 'one shake object, reused'); const { ctx } = mockCtx(); drawTitanTread(ctx, S.rings, 32, T.now, false); }
  assert.equal(S.rings, rings); assert.equal(S.rings.length, TITAN_TREAD.rings); for (const e of T.g.enemies) assert.ok(Number.isFinite(e.hp) && e.hp < 1e9);
  assert.ok(Number.isFinite(S.mult) && S.fired > 55); assert.equal((T.g.stormCues || []).length <= 4, true, 'its sound queue bounded');
  const sh = { at: 0, until: 300, power: TITAN_TREAD.quake.shake }; assert.equal(shakeQuiet({ screenShake: false }), true); assert.deepEqual(shakeOffset(sh, 100, true), { x: 0, y: 0 }, 'Screen shake off: none'); const live = shakeOffset(sh, 100, false); assert.ok(live.x || live.y);
  const { ops, ctx } = mockCtx(); rings[0].on = true; rings[0].at = 0; rings[0].r = 3; assert.ok(drawTitanTread(ctx, rings, 32, 100, true)); assert.ok(ops.includes('ellipse'));
});
// DPS (per foe, per second, as a share of her weapon's hit) at par builds (the duel harness's average build at statPoints 110 and 460):
// standing and swinging (no walk: Titan Tread holds still), walking among the foes (light hits every 2 s), and dodge-heavy play (a dodge
// every 2 s, light hits every 6 s), for Titan Tread, Starquill, the Bristling Mane and, for reference, the Void Walker's Echo.
function dps(echo: string, style: string, points: number) {
  const T = treadWorld(echo, points, 3, 'DPS'), dt = 1 / 30, H = T.g.artPower(T.now), before = T.g.enemies.map((e: any) => e.hp); let lastDodge = 0, lastHurt = 0;
  for (let t = 0; t < 60; t += dt) {
    for (const e of T.g.enemies) e.hitStun = 0;
    if (style === 'dodge' && T.now - lastDodge >= 2000) { lastDodge = T.now; T.p.dodgeUntil = T.now + 260; if (echo === 'lumenLynx') lynxDodge(T.g, T.now); if (echo === 'voidWalker') echoEvent(T.g, 'dodge', T.now); }
    if (T.now - lastHurt >= (style === 'dodge' ? 6000 : 2000)) { lastHurt = T.now; T.p.hp -= Math.round(T.s.maxHp * .03); if (echo === 'gnashmane') echoEvent(T.g, 'hurt', T.now); T.p.hp = T.s.maxHp; }
    const mv = step(T, dt, style !== 'stand', echo === 'kaiju'); if (echo === 'voidWalker') { T.g._echoLastHp = T.p.hp; tickEchoes(T.g, dt, T.now, mv); } }
  return T.g.enemies.reduce((n: number, e: any, i: number) => n + before[i] - e.hp, 0) / 60 / 3 / H;
}
test('Titan Tread\'s payoff: walking, it out-hits Starquill and the Bristling Mane many times over; dodge-heavy it is a fraction of that, and not the top dodge Echo at mid rank; standing still it does nothing', () => {
  const rows: string[] = [];
  for (const points of [110, 460]) {
    const tt = { stand: dps('kaiju', 'stand', points), walk: dps('kaiju', 'walk', points), dodge: dps('kaiju', 'dodge', points) };
    const sq = { walk: dps('lumenLynx', 'walk', points), dodge: dps('lumenLynx', 'dodge', points) }, bm = { walk: dps('gnashmane', 'walk', points), dodge: dps('gnashmane', 'dodge', points) }, vw = dps('voidWalker', 'dodge', points);
    rows.push(`  statPoints ${points}: Titan Tread stand ${tt.stand.toFixed(2)} / walk ${tt.walk.toFixed(2)} / dodge ${tt.dodge.toFixed(2)}; Starquill walk ${sq.walk.toFixed(2)} / dodge ${sq.dodge.toFixed(2)}; Bristling Mane walk ${bm.walk.toFixed(2)} / dodge ${bm.dodge.toFixed(2)}; Void Walker dodge ${vw.toFixed(2)} (weapon hits a second, per foe)`);
    assert.equal(tt.stand, 0, 'standing: nothing'); assert.ok(tt.walk > 1 && tt.walk < 1.6, `walking: a big payoff, bounded (${tt.walk})`);
    assert.ok(tt.walk > 5 * Math.max(sq.dodge, bm.walk), 'walking, far past the others'); assert.ok(tt.dodge < tt.walk * .35, 'dodge-heavy: a fraction');
    if (points === 110) assert.ok(tt.dodge < vw, 'dodge-heavy at mid rank the Void Walker\'s Echo does more');
  }
  console.log(rows.join('\n'));
});

// ------------------------------------------------------------------------------------------------ the Lynx Engine
test('the Lynx Engine: a forged mount like the Hodback and the Little Keel (kept for good, ridden in the open world only, Beastmaster keeps it), a sidegrade by its walk and jump, every blow at or under the Triceratops\'s', () => {
  assert.ok(FORGED_MOUNT_IDS.includes('lynxEngine') && !INDOOR_MOUNT_IDS.includes('lynxEngine') && BEASTMASTER.mounts.includes('lynxEngine')); assert.equal(indoorMount({ beast: 'lynxEngine' }), false); assert.equal(beastmasterMount({ beast: 'lynxEngine' }), true);
  assert.ok(!MOUNT_IDS.includes('lynxEngine'), 'never caught'); const B = MOUNT_BEASTS.lynxEngine, caught = MOUNT_IDS.map((id) => MOUNT_BEASTS[id]);
  assert.ok(B.forged && B.speed <= Math.min(...caught.map((q) => q.speed)) + .05 && B.jump <= Math.min(...caught.map((q) => q.jump)));
  for (const M of Object.values(FORGE_MOUNTS.lynxEngine.moves) as any[]) if (M.damage) { assert.ok(M.damage <= TRICERATOPS_ATTACKS.bash.damage && M.damage <= FORGE_MOUNTS.sidegrade.blow, `${M.id} ≤ the Bash`); if (M.radius || M.range > 1.9 || M.dist) assert.ok(M.damage <= FORGE_MOUNTS.sidegrade.area, `${M.id} ≤ the Stomp`); }
  // indoors: refused even in a big hall (2026-12-29: no mounts in the dungeon; beast-mounts.ts MOUNT_PLACES)
  const width = 24, tiles: any[] = []; for (let y = 0; y < 16; y++) for (let x = 0; x < width; x++) { const hall = x >= 1 && x <= 10 && y >= 1 && y <= 12, door = x === 11 && y === 6, way = x >= 12 && x <= 22 && y >= 5 && y <= 7; tiles.push({ x, y, kind: hall || door || way ? 'dungeonFloor' : 'dungeonWall', elev: 0, blocked: !(hall || door || way), ...(door ? { doorway: true } : {}) }); }
  const s = journey('LYNX-IN'), g: any = new Game(s, 0); g.area = 'dungeon'; g.map = { width, height: 16, tiles, objects: [], enemySpawns: [], exits: {} }; g.enemies = []; s.session.activeDungeonId = 'keep-test'; Object.assign(g.player, { x: 5, y: 6, facing: 'right', hp: s.maxHp });
  const m = stableMount(s, 'lynxEngine').mount; ensureForgedRecord(m); g.player.x = 15; assert.match(g.summonMount(m.id).message, /Mounts cannot be ridden in here/); g.player.x = 5; assert.equal(g.summonMount(m.id).ok, false); assert.equal(s.mounts.riding, null); assert.equal(forgeRiding(g), null); void TRICERATOPS_INDOOR;
});
test('the Lynx Engine\'s moves: Lightspike Volley fans along the aim (never behind, cut by a wall); Silver Dash carries her through foes, each struck once, a wall stops it; Quill Shake rings her (a boss never knocked); Horn Pounce lands; the HUD shows them', () => {
  const W = riding(), { g, m } = W; const front = foe(g, 'front', 14, 10), fan = foe(g, 'fan', 14, 11), behind = foe(g, 'behind', 7, 10);
  run(W, 50); W.pressed.add('spell'); run(W, 50); assert.ok(front.hp < 5000 && fan.hp < 5000, 'the fan strikes ahead'); assert.equal(behind.hp, 5000, 'never behind'); assert.ok(m.cd.volley > 0);
  const R = forgeReadiness(g); assert.equal(R.spell.mount, 'volley'); assert.equal(R.spell2.mount, 'silverDash'); assert.equal(R.spell3.mount, 'shake'); assert.equal(R.spell.available, false);
  // a wall two tiles ahead stops the volley's lanes
  const wm = flat(); for (const t of wm.tiles) if (t.x === 12) t.blocked = true; const V = riding('lynxEngine', wm); const past = foe(V.g, 'past', 14, 10); V.g.artOpen = (x: number, y: number) => !wm.tiles[Math.floor(y) * 32 + Math.floor(x)]?.blocked; run(V, 50); V.pressed.add('spell'); run(V, 50); assert.equal(past.hp, 5000, 'behind a wall: untouched');
  // the dash
  g.enemies = []; const a = foe(g, 'a', 11.5, 10), b = foe(g, 'b', 12.8, 10); const x0 = g.player.x; W.pressed.add('spell2'); run(W, 600);
  assert.ok(g.player.x - x0 > FORGE_MOUNTS.lynxEngine.moves.silverDash.dist * .7, `carried along the aim (${(g.player.x - x0).toFixed(2)})`); assert.ok(a.hp < 5000 && b.hp < 5000);
  assert.equal(5000 - a.hp, 5000 - b.hp, 'each struck once, the same blow'); assert.equal(forgeState(g).dash.on, false); assert.ok(forgeState(g).dash.hits.every((q: any) => q === null), 'its record let go');
  const D = riding('lynxEngine', wm); D.g.player.x = 9.5; const dx0 = D.g.player.x; D.pressed.add('spell2'); run(D, 600); assert.ok(D.g.player.x < 11.6 && D.g.player.x - dx0 < 2.2, `a wall stops it (${D.g.player.x})`);
  // the shake: a ring, knocks ordinary foes, never a boss
  g.enemies = []; const o = foe(g, 'o', g.player.x + 1.5, g.player.y), boss = foe(g, 'boss', g.player.x - 1.5, g.player.y, { boss: true }); const ox = o.x, bx = boss.x; W.pressed.add('spell3'); run(W, 100);
  assert.ok(o.hp < 5000 && boss.hp < 5000); assert.ok(o.x > ox + .1, 'knocked'); assert.ok(Math.abs(boss.x - bx) < .01, 'a boss stands');
  // the pounce: its landing
  g.enemies = []; const l = foe(g, 'l', g.player.x + 1.2, g.player.y); W.pressed.add('jump'); run(W, 50); assert.equal(m.hop, 'pounce'); run(W, 1500); assert.equal(m.hop, null); assert.ok(l.hp < 5000, 'Horn Pounce');
});
test('the Lynx Engine: save (additive, normalised, unknown fields kept), exact resume of its clocks while ridden, a death clears them', () => {
  const s = rich(deep()); assert.equal(craftForge(s, 'lynx-engine').ok, true); const m = s.mounts.stable.find((q: any) => q.beast === 'lynxEngine');
  Object.assign(m, { cd: { volley: 99, silverDash: 1.5, nope: 3 }, fuel: 4, hop: 'drop', future: 7 }); const r = migrateSave(JSON.parse(JSON.stringify(s))), q = r.mounts.stable.find((o: any) => o.beast === 'lynxEngine');
  assert.equal(q.cd.volley, FORGE_MOUNTS.lynxEngine.moves.volley.cooldown); assert.equal(q.cd.silverDash, 1.5); assert.equal(q.cd.nope, undefined); assert.equal(q.fuel, undefined); assert.equal(q.hop, null); assert.equal(q.future, 7); assert.equal(r.version, 14);
  const lost = JSON.parse(JSON.stringify(s)); lost.mounts.stable = []; assert.ok(migrateSave(lost).mounts.stable.some((o: any) => o.beast === 'lynxEngine'), 'made, so put back');
  const W = riding(); run(W, 50); W.pressed.add('spell3'); run(W, 100); const left = W.m.cd.shake; assert.ok(left > 0);
  const back: any = new Game(deserializeSave(serializeSave(W.g.exportSnapshot(W.t.now))), W.t.now); const rm = ridingMount(back.save); assert.equal(rm.beast, 'lynxEngine'); assert.ok(Math.abs(rm.cd.shake - left) < 1e-9, 'its clock');
  W.g.setPaused(true, W.t.now); W.t.now += 30000; W.g.setPaused(false, W.t.now); assert.equal(W.m.cd.shake, left, 'a pause stops it');
  W.g.player.hp = 0; W.g.resolveDeath(W.t.now + 20, W.input); assert.ok(Object.values(mountById(W.save, W.m.id).cd).every((v) => v === 0));
});
test('the Lynx Engine in both views: Standard View art under the rider astride (nothing cut) and its saddle\'s near flap over her leg; Close View models within budget, its gait and its moves\' poses and effects', () => {
  const { ops, ctx } = mockCtx(), seat = drawMount(ctx, { id: 'x', beast: 'lynxEngine' }, { x: 5, y: 5, facing: 'right', walkPhase: 0 }, 32, 0, 0, true);
  assert.ok(ops.length > 40, `drawn (${ops.length} ops)`); assert.equal(seat.up, MOUNT_BEASTS.lynxEngine.seat * 32); const R: any = FORGE_MOUNTS.lynxEngine.rider; assert.ok(R.astride && !Number.isFinite(seat.clip), 'astride: all of her drawn'); // (2026-12-30: astride, was cut at the cradle's rim)
  const n = ops.length; drawMountFront(ctx); assert.ok(ops.length > n + 4, 'the saddle\'s near flap and stirrup');
  for (const mv of ['volley', 'silverDash', 'shake', 'pounce']) { FORGE_POSE.move = mv; FORGE_POSE.t = .1; const c = mockCtx(); drawMount(c.ctx, { id: 'x', beast: 'lynxEngine' }, { x: 5, y: 5, facing: 'left', walkPhase: 0 }, 32, 0, 0, true); assert.ok(c.ops.length > 40, mv); } FORGE_POSE.move = '';
  assert.ok(FORGE_MOUNT_TRIANGLES.lynxEngine <= 256 && FORGE_MOUNT_TRIANGLES.lynxEngineLo < FORGE_MOUNT_TRIANGLES.lynxEngine * .6, `${FORGE_MOUNT_TRIANGLES.lynxEngine} / ${FORGE_MOUNT_TRIANGLES.lynxEngineLo}`);
  for (const k of ['lynxEngine', 'lynxEngineLo', 'forgeSpike', 'forgeQuills']) assert.equal(modelTriangleCount(k), FORGE_MOUNT_TRIANGLES[k], `${k} registered`);
  assert.equal(forgeMountKind('lynxEngine', 'full'), 'lynxEngine'); assert.equal(forgeMountKind('lynxEngine', 'low'), 'lynxEngineLo');
  for (const [k, v] of Object.entries(FORGE_VIEW_COLOURS.lynxEngine)) assert.equal(v, parseInt((FORGE_MOUNTS.lynxEngine.view as any)[k].slice(1), 16), k);
  const legs = (FORGE_MOUNT_MODELS as any).lynxEngine.filter((p: any) => Math.abs(p.swing) === 1); assert.equal(new Set(legs.map((p: any) => `${p.px},${Math.sign(p.mesh[1])}`)).size, 4, 'four legs (each an upper and a lower on one hip)'); assert.ok(legs.every((p: any) => (p.swing === 1) === (p.px > 0)), 'the bound: the fore pair swings together, the hind pair against it'); // (2026-12-30: the bound, was the diagonal trot)
  const k: any = { kind: 'lynxEngine', x: 0, y: 0, z: 0, yaw: 0, phase: 0, pace: 0, pose: 'idle', amount: 0, turn: 0, scale: 1, alpha: 1, reduceMotion: false, lx: NaN, ly: NaN, dx: 0, dy: 0, dz: 0 };
  const fx = [0, 1, 2].map(() => ({ on: false, kind: '', x: 0, y: 0, z: 0, zo: 0, yaw: 0, scale: 1, alpha: 1 })), I = (o: any = {}) => ({ beast: 'lynxEngine', x: 5, y: 5, dt: 1 / 60, move: '', t: 0, dur: 0, ax: 1, ay: 0, air: -1, fly: false, lift: false, reduce: false, size: 1.1, facing: 0, ...o });
  forgeMountFrame(k, fx, I()); let x = 5; for (let i = 0; i < 30; i++) { x += 3 / 60; forgeMountFrame(k, fx, I({ x })); } assert.equal(k.pose, 'walk');
  forgeMountFrame(k, fx, I({ x, move: 'volley', t: .05, dur: .3 })); assert.equal(k.pose, 'cast'); assert.equal(fx[0].kind, 'forgeSpike');
  forgeMountFrame(k, fx, I({ x, move: 'silverDash', t: .15, dur: .3, ax: 0, ay: 1 })); assert.ok(Math.abs(k.yaw - Math.PI / 2) < 1e-9 && k.dy > 0 && k.dz < 0, 'stretched forward and low along the dash');
  forgeMountFrame(k, fx, I({ x, move: 'shake', t: .1, dur: .36 })); assert.equal(fx[0].kind, 'forgeQuills');
  forgeMountFrame(k, fx, I({ x, move: 'pounce', t: .1, dur: .34 })); assert.equal(k.pose, 'jump'); assert.equal(fx[0].kind, 'forgeDust');
  const q: any = { ...k, lx: NaN }; forgeMountFrame(q, fx, I({ reduce: true })); for (let i = 0; i < 10; i++) assert.equal(forgeMountFrame(q, fx, I({ reduce: true })), 0, 'still under reduced motion');
});

// ------------------------------------------------------------------------------------------------ progression rows
test('progression: the Lynx Engine\'s row (owned once forged), and Titan Tread\'s Echo row', () => {
  const row = ROW_BY_ID['mount:lynxEngine']; assert.ok(row && row.group === 'mounts'); assert.match(row.obtained, /Boss Forge/);
  const s = journey(); assert.equal(stateV0(s, row), 'locked'); stableMount(s, 'lynxEngine'); assert.equal(stateV0(s, row), 'owned');
  const echo = ROW_BY_ID['echo:kaiju']; assert.ok(echo); assert.equal(echo.name, 'Titan Tread'); assert.ok(PROGRESSION_ROWS.filter((r: any) => r.id === 'mount:lynxEngine').length === 1);
  assert.equal(TITAN_TREAD_ECHO_ID, 'kaiju');
});
