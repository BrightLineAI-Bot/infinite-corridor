// The Skull Clamp (Tim, 2026-12-18/19; src/skull-clamp.ts): the Rampart Staff's companion tool, worn on the head. Psychic moves,
// notes, Perform and the Litany (tiers, pins), Harmonies and the Canticle book, the Codas, the Clamp alone (small refrains, half
// shield), the Ascetic's Headdress (spells are ◆), its find and leads, saves, the Close View head, bounds, and the two Lattice
// passives that came with it: Afterthought (the Clamp's) and Fault Line (the staff's, any Psionic Shield source).
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game, characterStats } from '../src/game.ts';
import { createCombatant } from '../src/combat.ts';
import { SKULL_CLAMP as C0, REFRAINS, HARMONIES, CANTICLE_BITS, clampHud, notesText, liveClamp, savedClamp, restoreClamp, clampBand, noteRefrain, tierSeconds, afterthoughtOn, clampBuff } from '../src/skull-clamp.ts';
import { RAMPART_STAFF as R, SHIELD_SOURCES, shieldStrength, shieldMax, faultLineOn, faultPressure, chargeFull, savedRampart, restoreRampart } from '../src/rampart-staff.ts';
import { RAMPART_ITEM, CLAMP_ITEM, isSkullClamp, isValidItem, rangedWeapon, toolScaling, ensureRampartStaff } from '../src/items.ts';
import { ASCETIC } from '../src/ascetic-headdress.ts';
import { CLAMP_FIND, CLAMP_RECIPE, chooseClampFind, layClampFind, openClampChair, forgeClamp, clampItem, clampRecipeOpen, leadAfterStaff, leadAfterClamp, mindLeadLive, MIND_LEADS } from '../src/skull-clamp-find.ts';
import { chooseRampartFind, RAMPART_FIND } from '../src/rampart-staff-find.ts';
import { CLOSE_VIEW_CLAMP_HEAD, CLAMP_HEAD_TRIANGLES, CLAMP_EYE_PART, CLAMP_CHAIR_MODEL } from '../src/skull-clamp-model.ts';
import { TOOL_FORMS, TOOL_FORM_KEYS } from '../src/lattice-fields.ts';
import { HERO_BODY_KITS } from '../src/close-view-hero.ts';
import { PERFECT_BONUS } from '../src/charge-ring.ts';

const staff = () => ({ id: RAMPART_ITEM.key, name: RAMPART_ITEM.name, slot: 'primary', power: 47, basePower: 47, upgradeRank: 0, property: RAMPART_ITEM.property, tier: 'rare', affixes: [] });
const clampTool = () => ({ id: CLAMP_ITEM.key, name: CLAMP_ITEM.name, slot: 'secondary', power: 47, basePower: 47, upgradeRank: 0, property: CLAMP_ITEM.property, tier: 'rare', affixes: [] });
const fists = () => ({ id: 'primary-iron-fists', name: 'Iron Fists', slot: 'primary', power: 47, basePower: 47, property: 'brawler', tier: 'rare', affixes: [] });
const headdress = () => ({ id: 'primary-ascetic-headdress', name: ASCETIC.name, slot: 'primary', power: 47, basePower: 47, property: ASCETIC.property, tier: 'rare', affixes: [] });
function arena(o = {}) {
  const s = freshSave(); s.seed = 'CLAMP-TEST'; s.level = 40; s.stats = { Might: 1, Finesse: 1, Focus: 11, Vigor: 11, Resolve: o.resolve ?? 31 };
  s.equipment.primary = o.primary === undefined ? staff() : o.primary; s.equipment.secondary = o.secondary === undefined ? clampTool() : o.secondary;
  s.equipment.armor = { id: 'a', name: 'Armor', slot: 'armor', power: 47, affixes: [] };
  if (o.passives) { s.perception.aperture = 3255; s.farArray = { listeners: 1 }; s.lattice = { ...(s.lattice || {}), passives: o.passives }; }
  s.maxHp = characterStats(s).maxHp; s.hp = s.maxHp;
  const g = new Game(s, 0);
  g.map = { ...g.map, width: 32, height: 32, exits: null, objects: [], enemySpawns: [], tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'ash', blocked: false })) };
  g.area = 'dungeon'; Object.assign(g.player, { x: 10, y: 10, facing: 'right', hp: s.maxHp }); s.lastAim = { x: 1, y: 0 }; g.enemies = [];
  const clock = { now: 1000 }, io = { want: null, held: null };
  const step = (dt = .02) => { const w = io.want; io.want = null; g.update(dt, { state: { x: 0, y: 0 }, consume: (k) => k === w, held: (k) => k === io.held, aimDrag: () => null }, clock.now += dt * 1000); };
  const run = (t) => { for (let x = 0; x < t - 1e-9; x += .02) step(); };
  const tool = (hold = 0) => { io.want = 'tool'; io.held = 'tool'; step(); for (let x = 0; x < hold - 1e-9; x += .02) step(); io.held = null; step(); run(.5); };
  const attack = () => { io.want = 'attack'; step(); run(.6); };
  return { g, s, clock, step, run, tool, attack };
}
const foe = (g, dx = 1.5, dy = 0, hp = 1e9) => { const e = Object.assign(createCombatant('rootBrute', g.player.x + dx, g.player.y + dy), { id: `f${g.enemies.length}`, hp, maxHp: hp, damage: 0 }); g.enemies.push(e); return e; };
const lost = (g) => g.enemies.reduce((n, e) => n + (e.maxHp - Math.max(0, e.hp)), 0);
const litany = (g) => clampHud(g).litany.filter((x) => x.on).map((x) => `${REFRAINS[x.ref].id}:${x.tier}${x.pinned ? 'P' : ''}`);
const spell3 = (k, notes) => { for (const n of notes) n === 'A' ? k.attack() : k.tool(); }; // play notes: A a weapon press, T a Clamp tap
const PERFORM = .22 + .3; // past the grace, inside the Perform band

test('one frozen table; the item, its tool row, its scaling and the refrain table', () => {
  assert.ok(Object.isFrozen(C0) && Object.isFrozen(C0.lance) && Object.isFrozen(REFRAINS) && Object.isFrozen(HARMONIES));
  const c = clampTool(); assert.ok(isSkullClamp(c) && isValidItem(c)); assert.equal(rangedWeapon(c).brawlerTool, 'skull-clamp'); assert.equal(toolScaling(c), 'resolve+focus');
  assert.ok(isSkullClamp({ id: `${CLAMP_ITEM.key}-forged-2`, name: 'x' }));
  assert.equal(REFRAINS.length, 8); assert.deepEqual(REFRAINS.map((r) => r.notes), ['AAA', 'AAT', 'ATA', 'ATT', 'TAA', 'TAT', 'TTA', 'TTT']);
  assert.equal(new Set(REFRAINS.map((r) => r.id)).size, 8); for (const r of REFRAINS) assert.ok(r.v.length === 3 && r.v.every(Number.isFinite));
  assert.equal(CANTICLE_BITS, 15); for (const h of HARMONIES) assert.ok(REFRAINS.some((r) => r.id === h.a) && REFRAINS.some((r) => r.id === h.b));
  assert.ok(C0.lance.pierce > 0 && C0.quake.cooldown > 0 && C0.cyclops.cooldown > 0 && C0.press.cooldown > 0, 'every move is gated');
});

test('psychic moves: Mind Lance from rest, Recoil Wave after ◆, Ring Pulse after ○ (a pull); each writes ○', () => {
  const k = arena(), { g } = k; const e = foe(g, 2.5), far = foe(g, 8);
  k.tool(); assert.equal(g.clamp.stats.lances, 1); assert.ok(e.hp < e.maxHp, 'the lance strikes along her aim'); assert.equal(far.hp, far.maxHp, 'not past its range');
  assert.equal(notesText(clampHud(g)), '○··');
  k.attack(); assert.equal(notesText(clampHud(g)), '○◆·', 'an accepted staff swing is ◆');
  const x0 = e.x; k.tool(); assert.equal(g.clamp.stats.waves, 1, 'after ◆: the wave'); assert.ok(e.x > x0, 'the wave pushes back');
  e.x = g.player.x + 2; const x1 = e.x; k.tool(); assert.equal(g.clamp.stats.pulses, 1, 'after ○: the pulse'); assert.ok(e.x < x1, 'the pulse pulls in');
  assert.equal(notesText(clampHud(g)), '◆○○', 'a rolling record of three');
});

test('psychic moves are full strength with any primary; the moves share a gate', () => {
  const a = arena(), b = arena({ primary: fists() }); const ea = foe(a.g, 2), eb = foe(b.g, 2);
  a.tool(); b.tool(); assert.ok(Math.abs((ea.maxHp - ea.hp) - (eb.maxHp - eb.hp)) < 1e-6, 'the same lance with or without the staff');
  const c = arena(); foe(c.g, 2); c.g.toolReadyAt = c.clock.now + 5000; c.tool(); assert.equal(c.g.clamp.stats.lances, 0, 'gated: refused, no note'); assert.equal(c.g.clamp.count, 0);
});

test('Perform: the Tool hold\'s first band plays the refrain the notes spell and clears them; too few notes fizzle quietly', () => {
  const k = arena(), { g } = k; foe(g, 2);
  k.tool(PERFORM); assert.equal(g.clamp.stats.fizzles, 1); assert.equal(litany(g).length, 0);
  spell3(k, 'TAT'); assert.equal(noteRefrain(g.clamp), 5); assert.equal(clampHud(g).refrain, 5, 'the HUD previews it');
  k.tool(PERFORM); assert.deepEqual(litany(g), ['hollow:0']); assert.equal(g.clamp.count, 0, 'notes cleared');
  assert.ok((clampBuff(g.save)?.spellDamage || 0) > 0, 'Hollow lifts spell damage');
  k.tool(); k.attack(); const H = clampHud(g); assert.deepEqual([...H.pair], [4, 5], 'two notes: the two it can still become');
  assert.equal(clampBand(.1), 'perform'); assert.equal(clampBand(1), 'medium'); assert.equal(clampBand(2), 'full');
});

test('the Litany: tiers rise, unpinned run down and are refreshed by hits; four slots, oldest unpinned gives way', () => {
  const k = arena(), { g } = k; foe(g, 2);
  for (let i = 0; i < 2; i++) { spell3(k, 'TTT'); k.tool(PERFORM); } assert.deepEqual(litany(g), ['ironmind:1']);
  const s = g.clamp.litany.find((q) => q.on); s.left = 2; g.landHit(g.enemies[0], 10, k.clock.now); assert.ok(Math.abs(s.left - (2 + C0.litany.refresh)) < 1e-9, 'a hit gives back time');
  s.left = C0.tiers[1].seconds; g.landHit(g.enemies[0], 10, k.clock.now); assert.equal(s.left, C0.tiers[1].seconds, 'never past its tier\'s time');
  for (const n of ['TAT', 'TTA', 'ATT', 'AAA']) { spell3(k, n); k.tool(PERFORM); }
  assert.equal(litany(g).length, 4); assert.ok(!litany(g).includes('ironmind:1'), 'the oldest unpinned gave way');
  g.enemies.length = 0; k.run(C0.tiers[0].seconds + 1); assert.equal(litany(g).length, 0, 'unrefreshed, they run out');
});

test('pins: large pins with the staff (no hit refresh), at most two; a third stays medium; an expired pin drops to medium', () => {
  const k = arena(), { g } = k; foe(g, 2);
  const play = (n, times) => { for (let i = 0; i < times; i++) { spell3(k, n); k.tool(PERFORM); } };
  play('TTT', 3); assert.deepEqual(litany(g), ['ironmind:2P']); const pin = g.clamp.litany.find((q) => q.pinned);
  assert.ok(pin.left > 0 && pin.left <= C0.litany.pin, 'its own timer, from the note that made it large');
  const was = pin.left; g.landHit(g.enemies[0], 10, k.clock.now); assert.equal(pin.left, was, 'a pin is not refreshed by hits');
  play('AAA', 3); play('ATA', 3); assert.deepEqual(litany(g).sort(), ['ironmind:2P', 'stone-hum:2P', 'storm:1'].sort(), 'a third would go large: it stays medium');
  for (const q of g.clamp.litany) if (q.pinned) q.left = C0.litany.pin; // long plays: keep the pins' time for this check
  for (const n of ['TAT', 'TTA', 'AAT']) play(n, 1); assert.ok(litany(g).includes('ironmind:2P') && litany(g).includes('stone-hum:2P'), 'pins are never cycled out');
  pin.left = .01; k.run(.1); assert.ok(litany(g).includes('ironmind:1'), 'an expired pin drops to medium'); assert.equal(pin.pinned, false);
});

test('the Clamp alone: refrains stay small, half the Psionic Shield; with the staff the whole of it', () => {
  const a = arena({ primary: fists() }), b = arena();
  for (let i = 0; i < 3; i++) { spell3(a, 'TTT'); a.tool(PERFORM); } assert.deepEqual(litany(a.g), ['ironmind:0']);
  assert.equal(shieldStrength(a.s), SHIELD_SOURCES.clampAlone); assert.equal(shieldStrength(b.s), SHIELD_SOURCES.staff);
  a.run(6); b.run(6); assert.ok(a.g.rampart.shield.max > 0, 'the Clamp alone runs the shield');
  const full = shieldMax(a.s, a.g.derivedStats().damageReduction, a.s.maxHp, 1); assert.ok(Math.abs(a.g.rampart.shield.max - full * .5) < 1e-6, 'half');
  const n = arena({ primary: fists(), secondary: null }); n.run(1); assert.equal(n.g.rampart?.shield?.max || 0, 0, 'no source: no shield');
});

test('Harmonies sound at small and are written in the Canticle book once', () => {
  const k = arena({ primary: fists() }), { g, s } = k; foe(g, 2);
  spell3(k, 'ATA'); k.tool(PERFORM); spell3(k, 'ATT'); k.tool(PERFORM);
  const T = HARMONIES.find((h) => h.id === 'thunderhead'); assert.ok(g.clamp.harmony & T.bit); assert.equal(s.rampartStaff.canticles & T.bit, T.bit); assert.match(g.message, /Thunderhead/);
  assert.equal(g.clamp.stats.harmonies, 1);
});

test('the refrains\' on-hit effects: Storm chains, Ember burns, Tide soaks, Withering Cripples, Ironmind cuts the damage taken', () => {
  const k = arena(), { g } = k; const a = foe(g, 2), b = foe(g, 2.6, .3), c = foe(g, 3, -.3);
  for (const n of ['ATA', 'AAT', 'ATT', 'TTA']) { spell3(k, n); k.tool(PERFORM); }
  for (let i = 0; i < 8; i++) g.landHit(a, 50, k.clock.now);
  assert.ok(g.clamp.stats.chains > 0 && (b.hp < b.maxHp || c.hp < c.maxHp), 'the storm chains to others'); assert.ok(g.clamp.stats.cripples > 0);
  k.run(1.2); assert.ok(g.clamp.stats.burnTicks > 0, 'the ember burns over time');
  const m = arena({ primary: fists() }); for (let i = 0; i < 1; i++) { spell3(m, 'TTT'); m.tool(PERFORM); } m.run(.1);
  const { rampartTakenScale } = await_import; assert.ok(rampartTakenScale(m.s, 0) < 1, 'Ironmind: less damage taken');
});
const await_import = await import('../src/rampart-staff.ts');

test('Codas: Thoughtquake spends the whole Litany (more for every tier); Cyclops Lance is a beam, perfect in the window', () => {
  const k = arena(), { g } = k; const e = foe(g, 1.5);
  k.tool(1.2); assert.equal(g.clamp.stats.quakes, 0, 'nothing to spend: it fizzles');
  for (let i = 0; i < 2; i++) { spell3(k, 'AAA'); k.tool(PERFORM); } spell3(k, 'TAT'); k.tool(PERFORM);
  const before = e.hp; g.rampart.ballast = 0; k.tool(1.2); assert.equal(g.clamp.stats.quakes, 1); assert.equal(litany(g).length, 0, 'the Litany is spent'); const q1 = before - e.hp;
  assert.ok(q1 > 0); assert.ok(g.clamp.cd.quake > 0, 'its cooldown');
  const b0 = e.hp; k.tool(C0.press.grace + C0.bands.full + .02); k.run(C0.cyclops.seconds + .2); assert.equal(g.clamp.stats.cyclops, 1); assert.equal(g.clamp.stats.perfects, 1, 'let go at the band\'s start: perfect'); const perfect = b0 - e.hp;
  g.clamp.cd.cyclops = 0; const b1 = e.hp; k.tool(C0.press.grace + C0.bands.max - .05); k.run(C0.cyclops.seconds + .2); const late = b1 - e.hp;
  assert.ok(Math.abs(perfect / late - PERFECT_BONUS) < .08, `perfect ${perfect.toFixed(0)} / late ${late.toFixed(0)}`);
  assert.equal(liveClamp(g).beam, 0, 'the beam ends');
});

test('the Ascetic\'s Headdress: accepted spells are ◆ (one a cast); with other primaries spells write nothing', () => {
  const h = arena({ primary: headdress() }), { g } = h; h.s.equippedSpell = 'cinder-dart';
  const castA = () => { g.save.magicSkills.cooldowns = {}; g.spellCooldownRemaining = 0; return g.castKey ? g.castSlot('a', h.clock.now) : false; };
  const ok = g.castSpell('cinder-dart'); void ok; assert.equal(g.clamp?.count || 0, 0, 'a raw cast (no press) writes nothing');
  g.clampSpellNote(h.clock.now); assert.equal(notesText(clampHud(g)), '◆··', 'the press hook writes ◆');
  const f = arena(); f.g.clampSpellNote(f.clock.now); assert.equal(f.g.clamp?.count || 0, 0, 'with the staff, spells write nothing');
  h.attack(); assert.equal(g.clamp.count, 1, 'the Headdress has no attack to write');
  void castA;
});

test('the find: a trepanner\'s chair on first-seen ground, never beside the watch-wall; leads both ways; the forge', () => {
  const s = freshSave(); s.seed = 'CHAIR-1'; const wall = chooseRampartFind(s), chair = chooseClampFind(s);
  assert.ok(chair && wall); assert.ok(Math.max(Math.abs(chair.rx - wall.rx), Math.abs(chair.ry - wall.ry)) >= RAMPART_FIND.apart);
  const d = Math.abs(chair.rx) + Math.abs(chair.ry); assert.ok(d >= CLAMP_FIND.ring.min && d <= CLAMP_FIND.ring.max);
  const map = { width: 32, height: 32, entry: { x: 2, y: 2 }, objects: [], tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'grass', blocked: false })) };
  assert.equal(layClampFind(map, s, chair.rx, chair.ry, false), null, 'ground already seen never gains it');
  const s2 = freshSave(); s2.seed = 'CHAIR-1'; const c2 = chooseClampFind(s2); const o = layClampFind(map, s2, c2.rx, c2.ry, true); assert.ok(o && o.kind === 'clampChair');
  const again = freshSave(); again.seed = 'CHAIR-1'; assert.deepEqual({ ...chooseClampFind(again) }, { v: 1, i: chair.i, rx: chair.rx, ry: chair.ry, state: 'waiting' }, 'deterministic');
  const lead = leadAfterStaff(s2, 0, 0); assert.ok(lead && lead.kind === MIND_LEADS.kind && mindLeadLive(s2, lead));
  const got = []; const r = openClampChair(s2, o, (it) => { got.push(it); return true; }); assert.ok(r.ok && r.first && got[0].name === CLAMP_ITEM.name); assert.ok(clampRecipeOpen(s2));
  assert.equal(mindLeadLive(s2, lead), false, 'the lead ends once the Clamp is taken'); assert.ok(leadAfterClamp(s2, 0, 0), 'and points to the wall while the staff waits');
  s2.materials = { cinderIron: CLAMP_RECIPE.cinderIron, lumenDust: CLAMP_RECIPE.lumenDust }; const f = forgeClamp(s2, () => true); assert.ok(f.ok && isValidItem(f.item) && isSkullClamp(f.item)); assert.equal(s2.rampartStaff.clampForged, 1);
  assert.ok(isValidItem(clampItem(s2)));
});

test('saves: additive at schema 14; the runtime survives a reload, clamped on restore', () => {
  const s = freshSave(); assert.deepEqual({ clampUnlocked: s.rampartStaff.clampUnlocked, clampForged: s.rampartStaff.clampForged, clampFind: s.rampartStaff.clampFind, canticles: s.rampartStaff.canticles }, { clampUnlocked: false, clampForged: 0, clampFind: null, canticles: 0 });
  const odd = JSON.parse(JSON.stringify(s)); odd.rampartStaff = { v: 1, canticles: 999, clampForged: -2, mystery: 1 }; const m = migrateSave(odd); assert.equal(m.version, 14); assert.equal(m.rampartStaff.canticles, 15); assert.equal(m.rampartStaff.clampForged, 0); assert.equal(m.rampartStaff.mystery, 1);
  const k = arena(), { g } = k; foe(g, 2);
  for (let i = 0; i < 3; i++) { spell3(k, 'TTT'); k.tool(PERFORM); } k.tool(); k.attack();
  const saved = JSON.parse(JSON.stringify(savedClamp(g))); assert.equal(saved.v, 1);
  const b = arena(); restoreClamp(b.g, saved); assert.deepEqual(litany(b.g), litany(g)); assert.equal(notesText(clampHud(b.g)), notesText(clampHud(g)));
  const bad = { v: 1, notes: [1, 2, 7, 2, 1], litany: [{ id: 'ironmind', tier: 9, left: 1e9, pinned: true }, { id: 'nope' }, { id: 'ember', tier: 2, left: 3, pinned: true }, { id: 'storm', tier: 2, left: 3, pinned: true }], cd: { quake: 1e9, cyclops: -4 } };
  const c = arena(); restoreClamp(c.g, bad); const L = c.g.clamp.litany.filter((q) => q.on);
  assert.ok(L.length <= C0.litany.slots && L.filter((q) => q.pinned).length <= C0.litany.pins, 'at most two pins'); assert.ok(L.every((q) => q.left <= C0.litany.pin * C0.afterthought.seconds));
  assert.ok(c.g.clamp.count <= 3); assert.equal(c.g.clamp.cd.quake, C0.quake.cooldown); assert.equal(c.g.clamp.cd.cyclops, 0);
  const alone = arena({ primary: fists() }); restoreClamp(alone.g, bad); assert.ok(alone.g.clamp.litany.every((q) => !q.on || q.tier === 0), 'without the staff: small only');
});

test('Close View: the head is its own ~60-triangle overlay on the Head bone, the eyes last; the Ascetic\'s bare kit drops its mask', () => {
  assert.ok(CLAMP_HEAD_TRIANGLES >= 50 && CLAMP_HEAD_TRIANGLES <= 70, `${CLAMP_HEAD_TRIANGLES}`); assert.ok(CLOSE_VIEW_CLAMP_HEAD.every((p) => p.node === 3 && p.vertices.length % 3 === 0));
  assert.equal(CLOSE_VIEW_CLAMP_HEAD[CLAMP_EYE_PART].role, 'eyes'); assert.ok(CLOSE_VIEW_CLAMP_HEAD.some((p) => p.role === 'glass' && p.glow > 1));
  for (const k of ['asceticBare', 'asceticFBare']) { assert.ok(HERO_BODY_KITS[k].length > 0); assert.ok(HERO_BODY_KITS[k].every((p) => p.node !== 3)); }
  assert.ok(CLAMP_CHAIR_MODEL.length >= 2 && CLAMP_CHAIR_MODEL.every((m) => m.mesh.length % 27 === 0));
});

test('bounded: every move and Coda with cooldowns wiped each frame for 60 s: no NaN, fixed pools', () => {
  const k = arena({ passives: ['field:afterthought', 'field:fault-line'] }), { g } = k; for (let i = 0; i < 6; i++) foe(g, 1 + i * .5, (i % 3 - 1) * .5, 1e12);
  const pattern = ['T', 'A', 'T', 'P', 'T', 'T', 'A', 'Q', 'A', 'A', 'T', 'P', 'C'];
  for (let t = 0, i = 0; t < 60; i++) { const n = pattern[i % pattern.length]; g.toolReadyAt = 0; if (g.clamp) { g.clamp.cd.quake = g.clamp.cd.cyclops = g.clamp.cd.mending = 0; } g.player.attackReadyAt = 0;
    const hold = n === 'P' ? PERFORM : n === 'Q' ? 1.2 : n === 'C' ? 2.1 : 0; if (n === 'A') { k.attack(); t += .62; } else { k.tool(hold); t += hold + .54; }
    g.player.hp = g.save.maxHp; const L = liveClamp(g);
    assert.ok(L.flashes <= C0.pools.flashes && L.chains <= C0.pools.chains && L.litany <= C0.litany.slots && L.notes <= 3);
    assert.ok(Number.isFinite(g.clamp.stats.dealt) && g.enemies.every((e) => Number.isFinite(e.hp) && Number.isFinite(e.x)));
    assert.equal(g.clamp.flashes.length, C0.pools.flashes); assert.equal(g.clamp.chains.length, C0.pools.chains); }
  assert.ok(g.clamp.stats.performs > 3 && g.clamp.stats.quakes > 0 && g.clamp.stats.cyclops > 0 && g.clamp.stats.afterthoughts > 0);
});

test('Afterthought: a landed Perform fires the free move its last note answers; no note, no gate; refrains last x1.3', () => {
  assert.ok(TOOL_FORMS.afterthought?.text.includes(C0.name)); assert.ok(TOOL_FORM_KEYS.includes('field:afterthought') && TOOL_FORM_KEYS.includes('field:fault-line'));
  const k = arena({ passives: ['field:afterthought'] }), { g, s } = k; foe(g, 1.6); assert.ok(afterthoughtOn(s));
  spell3(k, 'TAA'); const w0 = g.clamp.stats.waves; g.toolReadyAt = k.clock.now + 60000; k.tool(PERFORM);
  assert.equal(g.clamp.stats.waves, w0 + 1, '◆ last: a free Recoil Wave, through the gate'); assert.equal(g.clamp.count, 0, 'no note'); assert.equal(g.clamp.stats.afterthoughts, 1);
  g.toolReadyAt = 0; spell3(k, 'ATT'); const p0 = g.clamp.stats.pulses; k.tool(PERFORM); assert.equal(g.clamp.stats.pulses, p0 + 1, '○ last: a free Ring Pulse');
  assert.ok(Math.abs(tierSeconds(s, 0) - C0.tiers[0].seconds * 1.3) < 1e-9 && Math.abs(tierSeconds(s, 2, true) - C0.litany.pin * 1.3) < 1e-9);
  const sl = g.clamp.litany.find((q) => q.on && REFRAINS[q.ref].id === 'tide'); assert.ok(sl.left > C0.tiers[0].seconds, 'longer than without');
  spell3(k, 'TTT'); k.tool(.05); // a fizzled Perform (not held) fires nothing free
  const n = arena(); foe(n.g, 2); spell3(n, 'TAA'); const w1 = n.g.clamp.stats.waves; n.tool(PERFORM); assert.equal(n.g.clamp.stats.waves, w1, 'without the passive: nothing free');
});

test('Fault Line: Pressure rises as the shield empties; a natural break Shatters; the charge fills; Detonate and Reforge', () => {
  assert.ok(TOOL_FORMS['fault-line']?.text.includes(R.name)); const F = R.faultLine;
  const k = arena({ passives: ['field:fault-line'] }), { g, s } = k; const e = foe(g, 1.4); k.run(8); const S = g.rampart.shield;
  assert.ok(faultLineOn(s) && S.max > 0, `max ${S.max}`); S.hp = S.max; k.run(.04); assert.equal(faultPressure(s), 0, 'a full shield: no Pressure');
  S.hp = S.max / 2; S.idle = 99; k.run(.04); assert.ok(Math.abs(faultPressure(s) - F.pressure / 2) < .01, 'half: half');
  // the charge: what the shield absorbs (fill x its max, cumulative)
  S.hp = S.max; g.rampart.charge = 0; const blow = (n) => { const hp = g.player.hp; g.player.hp -= n; return hp; };
  { const { rampartAbsorb } = await_import; rampartAbsorb(g, S.max * .4, k.clock.now); assert.ok(Math.abs(g.rampart.charge - .4 / F.charge.fill) < 1e-6); }
  // a natural break shatters for the shield's max x factor
  const h0 = e.hp; { const { rampartAbsorb } = await_import; rampartAbsorb(g, S.max * 2, k.clock.now); } assert.ok(S.broken > 0); assert.equal(g.rampart.stats.shatters, 1);
  assert.ok(Math.abs((h0 - e.hp) - 0) > 0, 'the shatter struck'); k.run(.04); assert.ok(Math.abs(faultPressure(s) - F.pressure) < 1e-9, 'broken: the whole Pressure');
  assert.ok(chargeFull(g), 'the shield absorbed its whole max: the charge is full');
  // broken + full: Ironwood Guard reforges it at once
  assert.equal(g.rampartRelease(k.clock.now, .1), true); assert.equal(g.rampart.stats.reforges, 1); assert.equal(S.broken, 0); assert.ok(Math.abs(S.hp - S.max) < 1e-9); assert.equal(g.rampart.charge, 0);
  // up + full: it detonates, a blast as big as the shield is full, then the break
  g.rampart.charge = 1; S.hp = S.max * .5; const h1 = e.hp; g.rampart.cd.stance = 0; g.rampartRelease(k.clock.now, .1); const half = h1 - e.hp;
  assert.equal(g.rampart.stats.detonates, 1); assert.ok(S.broken > 0); assert.equal(g.rampart.stats.shatters, 2, 'one burst, not two');
  S.broken = 0; S.hp = S.max; g.rampart.charge = 1; const h2 = e.hp; g.rampartRelease(k.clock.now, .1); const whole = h2 - e.hp; assert.ok(whole > half * 1.6, `a fuller shield, a bigger blast (${whole.toFixed(0)} vs ${half.toFixed(0)})`);
  // not full: the guard as before
  S.broken = 0; S.hp = S.max; g.rampart.charge = .5; g.rampart.cd.stance = 0; g.rampartRelease(k.clock.now, .1); assert.ok(g.rampart.stance > 0, 'the Ironwood Guard'); assert.equal(g.rampart.stats.detonates, 2);
  // the charge is saved and clamped
  g.rampart.charge = .7; const sv = savedRampart(g); assert.equal(sv.charge, .7); const b = arena({ passives: ['field:fault-line'] }); restoreRampart(b.g, { ...sv, charge: 9 }); assert.equal(b.g.rampart.charge, 1);
  // the Clamp alone: half shield, and a Perform with nothing spelled spends the charge
  const c = arena({ primary: fists(), passives: ['field:fault-line'] }); foe(c.g, 1.4); c.run(8); assert.ok(faultLineOn(c.s)); c.g.rampart.charge = 1; c.tool(PERFORM); assert.equal(c.g.rampart.stats.detonates, 1);
  void blow;
});

test('Fault Line\'s HUD: the charge on the shield bar (main.ts), the Shatter drawn in both views', async () => {
  const { readFileSync } = await import('node:fs'); const main = readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8'), css = readFileSync(new URL('../styles.css', import.meta.url), 'utf8');
  assert.ok(main.includes('psi-charge') && main.includes('"--charge"') && main.includes('DETONATE') && main.includes('REFORGE'));
  assert.ok(css.includes('.psi-charge') && css.includes('.mind-chip'));
  const v = readFileSync(new URL('../src/rampart-staff-view.ts', import.meta.url), 'utf8'), cv = readFileSync(new URL('../src/rampart-staff-cv.ts', import.meta.url), 'utf8');
  assert.ok(v.includes("q.kind === 'shatter'") && cv.includes("q.kind === 'shatter'"));
  void ensureRampartStaff;
});

test('her eyes glow in the thoughtglass\'s own hue (Tim, 2026-12-19), dimmer than the glass; the Ascetic\'s head keeps the body\'s skin', async () => {
  const { CLAMP_HEAD_LOOK } = await import('../src/skull-clamp-model.ts'); const { CLAMP_VIEW } = await import('../src/skull-clamp-view.ts');
  const C = CLAMP_HEAD_LOOK.colors, G = CLAMP_HEAD_LOOK.glow;
  assert.equal(C.eye, C.glass, 'Close View: the eyes are the glass\'s colour'); assert.ok(G.eye > 1 && G.eye < G.glass, 'they glow, but the glass stays the brightest thing on the head');
  assert.equal(C0.look.eye, C0.look.glass, 'Standard View: the same'); assert.equal(parseInt(C0.look.glass.slice(1), 16), C.glass, 'both views share one hue');
  assert.ok(CLAMP_VIEW.eyePulseMs > 0);
  const { readFileSync } = await import('node:fs'); const gl = readFileSync(new URL('../src/close-view-hero-gl.ts', import.meta.url), 'utf8');
  assert.match(gl, /u_body>5\.5\) return v_class==4\?[^;]*asceticHeadSkin\(\)/, 'u_body 6: the head and hair in the body\'s tone, the lenses dark');
});
