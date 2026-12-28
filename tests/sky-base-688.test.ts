// Release 688 (Tim, 2026-11-01: "the base level skyland should be a lower level... pretty basic... scales based on your character...
// starting [at] the level that your character is... every addition or modification increases the difficulty... over and above"):
// every Skyland foe starts from the Wayfarer's level by role; Ascension, the viscera pact and the annex multiply from there; every
// round is set the same way (no regional threat in the sky).
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave } from '../src/types.ts';
import { Game, characterStats, bailiffReference } from '../src/game.ts';
import { SKY_BASE, skyVitals, SKY_MODES, rollSkylandMode, skylandSection, ensureSkylands, skylandScale, skyBailiffFloor, skylandStairOf } from '../src/skylands.ts';
// 2026-12-28 (Tim: "each one of them needs to be at least as strong as one of the foundry bailiffs"): the role's own numbers, then the
// Foundry Bailiffs' floor (skylands.ts SKY_BAILIFF, at the ring tiers of the stair: game.ts bailiffReference), then the Ascension.
const refOf = (s, g) => bailiffReference(s, characterStats(s), skylandStairOf(g.areaId())); // (read before a round is fought: the rounds' experience grows her)
const floored = (role, ref, kind, v) => { const f = skyBailiffFloor(role, ref, SKY_ANGELS.vitals[kind]); return { hp: Math.max(Math.max(1, Math.round(v.hp * share({ kind }).hp)), f.hp), damage: Math.max(Math.max(1, Math.round(v.damage * share({ kind }).damage)), f.damage) }; };
import { SKY_ANGELS } from '../src/sky-angels.ts'; // the Skylands' angels (2026-12-26): set from the same role, times their own share
const share = (e) => SKY_ANGELS.vitals[e.kind] || { hp: 1, damage: 1 }, lead = (e) => SKY_ANGELS.lead.kinds.includes(e.kind);

const SEED = 'VISCERA', beasts = { tremorWorm: { slain: 1 }, morphingBlob: { slain: 1 }, mountainTurtle: { slain: 1 }, lightningGiant: { slain: 1 } };
const idle = { state: { x: 0, y: 0 }, consume: () => false, held: () => false };
let stairAt = null; const stair = () => { for (let r = 6; r < 60 && !stairAt; r++) for (let x = -r; x <= r && !stairAt; x++) { const y = r - Math.abs(x); if (!skylandSection(SEED, x, y, 2)) continue; const s = freshSave(); s.seed = SEED; const g = new Game(s, 0); g.rx = x; g.ry = y; g.loadArea('overworld'); const st = g.map.objects.find((o) => o.kind === 'skyStair'); if (st && !st.skyAnnex) stairAt = [x, y]; } return stairAt; };
function climb(mode, { level = 1, tier = 0, build = 0 } = {}) {
  const [rx, ry] = stair(), s = freshSave(); s.seed = SEED; s.level = level; if (build) { s.stats = { Might: 1, Finesse: 1, Focus: 1 + build, Vigor: 1 + build, Resolve: 1 + build }; s.equipment.primary = { id: 'salvage-blade', name: 'Salvage Blade', slot: 'primary', property: 'steady', power: 6 + build, basePower: 6 + build, upgradeRank: 0, affixes: [] }; s.maxHp = s.hp = characterStats(s).maxHp; } /* a grown Wayfarer: her stat points and her weapon */ s.worldBeasts = JSON.parse(JSON.stringify(beasts)); const k = ensureSkylands(s); k.best = 19; // 2026-11-30: no sigils (held ones become viscera)
  let run = k.runs + 1; while (rollSkylandMode(SEED, { rx, ry }, run) !== mode) run++; k.runs = run - 1;
  const g = new Game(s, 0); g.rx = rx; g.ry = ry; g.loadArea('overworld'); const st = g.map.objects.find((o) => o.kind === 'skyStair');
  g.player.x = st.x; g.player.y = st.y; if (st.disc) g.skyLevel = st.elev; assert.ok(g.interact(`ascend:${tier}`, st.id).ok); return { g, s };
}
// 2026-11-30: the sigils retired; a run is raised to Ascension `tier` at the dais by its way out, a tier at a time (RERUN).
function atTier(r, tier) { const { g, s } = r; for (let t = 0; t < tier; t++) { s.consequences.dungeons[g.areaId()].resolved = true; ensureSkylands(s).viscera = 99; assert.ok(g.rerunSkyland().ok); } return { g, s }; } // marked cleared, not fought (a fight's experience would raise the level)
function rounds(g, s) { let t = 1000; g.player.invulnerableUntil = 1e15; const id = g.areaId(), out = []; for (let k = 0; k < 14 && !s.consequences.dungeons[id]?.resolved; k++) { const live = g.enemies.filter((e) => !e.dead); if (live.length) out.push(live.map((e) => ({ kind: e.kind, role: e.skyRole, n: e.skyEchoes, hp: e.maxHp, damage: e.damage }))); for (const e of g.enemies) { e.hp = 0; e.dead = true; g.defeatEnemy(e); } for (let i = 0; i < 60; i++) { t += 50; g.update(.05, idle, t); } } return out; }

test('every foe is set from the Wayfarer by its role, at least the Foundry Bailiffs\' floor (the stair\'s ring tiers, as the Bailiffs\'): the first round as every other', () => {
  const { g, s } = climb('cloud'), v = skyVitals('winged', s, characterStats(s)), ref = refOf(s, g), byRound = rounds(g, s), all = byRound.flat(); // killing them earns experience, so later rounds may be set from a higher level
  assert.ok(all.length > 6); for (const e of byRound[0]) { if (lead(e)) continue; assert.equal(e.role, 'winged'); const want = floored('winged', ref, e.kind, v); assert.equal(e.hp, want.hp, 'the first round from the Wayfarer, at least the floor'); assert.equal(e.damage, want.damage); }
  for (const e of all) { if (lead(e)) { assert.equal(e.role, 'keeper', 'the lead (the Vigil Wheel or the Cloudbearer) as a keeper'); continue; } assert.equal(e.role, 'winged'); assert.ok(e.hp >= v.hp && e.damage >= v.damage); }
  const d = climb('rush'), ev = skyVitals('echo', d.s, characterStats(d.s)), eref = refOf(d.s, d.g), echoes = rounds(d.g, d.s), solo = echoes[0][0];
  assert.equal(solo.role, 'echo'); assert.equal(solo.hp, floored('echo', eref, null, ev).hp); assert.ok(echoes.at(-1).every((e) => e.n === echoes.at(-1).length), 'the last round shares out among all of them');
});

test('base foes are basic: a few hits each, and a modest share of your health a blow', () => {
  const s = freshSave(), st = characterStats(s);
  for (const [role, most] of [['winged', 6], ['keeper', 12], ['echo', 20]]) { const v = skyVitals(role, s, st), hits = v.hp / ((s.equipment?.[s.activeWeaponSlot]?.power || 6) + (st.meleeBonus || 0)); assert.ok(hits <= most, `${role}: ${hits.toFixed(1)} hits`); assert.ok(v.damage <= s.maxHp * SKY_BASE[role].damageShare / (1 - Math.min(.75, st.damageReduction || 0)) + 1); assert.ok(v.damage < s.maxHp / 5, `${role} hits for ${v.damage} of ${s.maxHp}`); }
});

test('it scales with the Wayfarer\'s level, and each Ascension tier rises over and above it', () => {
  const low = rounds(...Object.values(climb('cloud', { level: 1 })))[0][0].hp, high = rounds(...Object.values(climb('cloud', { level: 30, build: 30 })))[0][0].hp; // (2026-12-28: the floor follows her build, the Bailiffs' reference, so a level alone with no points spent moves nothing)
  assert.ok(high > low, `level 1: ${low}, level 30: ${high}`);
  const t0 = rounds(...Object.values(climb('cloud', { level: 10, tier: 0 })))[0][0], t5 = rounds(...Object.values(atTier(climb('cloud', { level: 10, tier: 0 }), 5)))[0][0]; // 2026-11-30: Ascension is raised inside (the run, one tier up at a time, at the dais by the way out)
  const base = (e) => e.hp / share(e).hp; assert.ok(Math.abs(base(t5) - base(t0) * skylandScale(5).hp) <= 3 * skylandScale(5).hp, `${t5.kind} ${t5.hp} against ${t0.kind} ${t0.hp}`); // each foe's own share (the angels'), then the Ascension
});
