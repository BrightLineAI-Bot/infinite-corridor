// The Earth Apatosaurus's difficulty duel (as tests/wild-stego.test.ts stegoDuel): early, mid, late and endgame builds that stand and
// swing at it in the open world, through the real game loop. A big blow takes a big share of a full build's health, none all of it,
// and from the mid build on it falls in about a minute and a half (beast endurance; Tim's Dark Souls / Monster Hunter bar). Its clones, venom and coils included.
import { beastThreatReference, statPointTotal } from '../src/stages.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import { Game, characterStats } from '../src/game.ts';
import { tuneWorldBeast } from '../src/world-beasts.ts';
import { createCombatant } from '../src/combat.ts';
import { freshSave } from '../src/types.ts';

// Beast Torment (Tim, 2026-11-29): the beasts read the stat points a Wayfarer has earned, so each build is an even one at a point
// total its level can reach (a third each in Focus, the Salvage Blade's stat, Vigor and Resolve) with the gear and Aperture expected
// there (stages.ts BEAST_THREAT.reference), its health from characterStats.
const build = (level, points, power, armour, aperture) => { const s = freshSave(); s.perception.aperture = aperture; s.seed = 'STEGO-DUEL'; s.level = level; const t = Math.floor(points / 3); s.stats.Focus = 1 + t; s.stats.Vigor = 1 + t; s.stats.Resolve = 1 + points - 2 * t; s.equipment.primary.power = power; s.equipment.armor.power = armour; s.maxHp = s.hp = characterStats(s).maxHp; return s; };
const weaponShare = (s) => { const r = beastThreatReference(statPointTotal(s)); return r.hit / r.strike; };
const BUILDS = { early: build(10, 20, 12, 10, 400), mid: build(25, 110, 30, 30, 3255), late: build(60, 460, 69, 69, 39652), endgame: build(100, 900, 109, 100, 39652) };
export function apatoDuel(name) {
  const save = JSON.parse(JSON.stringify(BUILDS[name])), g = new Game(save, 0); g.rx = 9; g.ry = 3; g.loadArea('overworld'); const st = characterStats(g.save), p = g.player;
  g.enemies = []; const b = tuneWorldBeast(createCombatant('earthApato', p.x + 4, p.y, true, []), g.save, 'earthApato', st); Object.assign(b, { id: 'duel-apato', aggro: true }); b.maxHp = b.hp = Math.round(b.maxHp * weaponShare(g.save)); /* full-build health (2026-11-29): beast health is set for an average FULL build; this Wayfarer swings its weapon alone, so the beast keeps the share a weapon brings (BEAST_THREAT.reference hit / strike) */ delete b.worldBeast; g.enemies.push(b);
  g.player.invulnerableUntil = 0; let now = 1000, t = 0, worst = 0, taken = 0; const by = {};
  for (; t < 300 && !b.dead && b.hp > 0; t += 1 / 30) { now += 1000 / 30; const dx = b.x - p.x, dy = b.y - p.y, d = Math.hypot(dx, dy) || 1; p.facing = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
    const before = p.hp; g.update(1 / 30, { state: d > 1.8 ? { x: dx / d, y: dy / d } : { x: 0, y: 0 }, consume: (k) => k === 'attack', held: (k) => k === 'attack', reset() {} }, now);
    const lost = Math.max(0, before - p.hp); worst = Math.max(worst, lost); taken += lost; if (lost) { const k = b.pack?.attack || 'other'; by[k] = (by[k] || 0) + lost; } p.hp = g.save.maxHp; p.invulnerableUntil = 0; }
  return { name, seconds: t, dead: b.dead || b.hp <= 0, hp: b.maxHp, damage: b.damage, worst, share: worst / g.save.maxHp, taken, maxHp: g.save.maxHp, by };
}
test('the difficulty duel: early, mid, late and endgame builds; fights of about a minute and a half (beast endurance), blows that take a big share of health', { timeout: 400000 }, () => {
  const rows = []; for (const name of Object.keys(BUILDS)) { const r = apatoDuel(name); rows.push(r);
    assert.ok(r.worst >= r.maxHp * .12, `${name}: a blow of ${r.worst} of ${r.maxHp}`); assert.ok(r.worst < r.maxHp, `${name}: no blow takes all of a full build (${r.worst} of ${r.maxHp})`); }
  for (const r of rows.slice(1)) { assert.ok(r.dead, `${r.name}: it falls (${r.seconds.toFixed(1)} s)`); assert.ok(r.seconds > 45 && r.seconds < 180 /* beast endurance (Tim, 2026-11-29): about 90 s standing and swinging */, `${r.name}: ${r.seconds.toFixed(1)} s`); }
  console.log('earth apato duel', JSON.stringify(rows.map((r) => ({ build: r.name, s: +r.seconds.toFixed(1), dead: r.dead, hp: r.hp, dmg: r.damage, worstBlow: Math.round(r.worst), share: +r.share.toFixed(2), taken: Math.round(r.taken) }))));
});
