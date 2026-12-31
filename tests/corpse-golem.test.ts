// The Flesh Giant (Tim, 2026-12-30; src/corpse-golem.ts): the Charnel Censer's Charnel Colossus passive. A Requiem Slam on four heaps
// raises a four-armed golem that eats corpses to live on, fights beside her, sheds husks, is smoked into Wraith form, and bursts or
// falls back into heaps.
import test from 'node:test';
import assert from 'node:assert/strict';
import v8 from 'node:v8';
import vm from 'node:vm';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game, characterStats } from '../src/game.ts';
import { createCombatant } from '../src/combat.ts';
import { ensureLattice } from '../src/transit-lattice.ts';
import { CENSER_ITEM } from '../src/items.ts';
import { censerRelease, censerBands, corpseScale, addIncense, incenseOn, CHARNEL_CENSER as C } from '../src/charnel-censer.ts';
import { REMAINS_KINDS as KIND, remainsState, remainsLay, liveRemains, tickRemains } from '../src/remains.ts';
import { CORPSE_GOLEM as G0, golemState, golemTryForm, golemDetonate, golemBite, golemSmoke, tickCorpseGolem, savedGolem, restoreGolem, liveGolem, golemHud, golemLifeFor, golemAuraMul, clearGolem } from '../src/corpse-golem.ts';
import { TOOL_FORMS, TOOL_FORM_KEYS, fieldForm } from '../src/lattice-fields.ts';
import { PROGRESSION_ROWS } from '../src/progression.ts';
import { friendlySummons } from '../src/drivers-whip.ts';
import { golemPlan, GOLEM_CV_TRIANGLES, drawCorpseGolem } from '../src/corpse-golem-view.ts';
import { remainsCvBegin, remainsCvCount, REMAINS_CV } from '../src/remains-cv.ts';

const censer = (power = 47) => ({ id: CENSER_ITEM.key, name: CENSER_ITEM.name, slot: 'primary', power, basePower: power, upgradeRank: 0, property: CENSER_ITEM.property, tier: 'rare', affixes: [] });
function arena(o: any = {}) {
  const s: any = freshSave(); s.seed = 'GOLEM-TEST'; s.level = 40; s.stats = { Might: 1, Finesse: 1, Focus: 21, Vigor: 11, Resolve: 1 };
  s.equipment.primary = censer(); s.maxHp = characterStats(s).maxHp; s.hp = s.maxHp;
  s.perception.aperture = 3255; s.farArray = { listeners: 1 }; ensureLattice(s); s.lattice.passives = o.passive === false ? [] : [G0.field];
  const g: any = new Game(s, 0);
  g.map = { ...g.map, width: 32, height: 32, exits: null, objects: [], enemySpawns: [], tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'ash', blocked: false })) };
  g.area = o.area ?? 'dungeon'; Object.assign(g.player, { x: 10, y: 10, facing: 'right', hp: s.maxHp, invulnerableUntil: 1e15 }); s.lastAim = { x: 1, y: 0 };
  g.enemies = []; remainsState(g);
  return { g, s, p: g.player, clock: { now: 1000 } };
}
let nid = 0;
const foe = (g, dx = 2, dy = 0, o: any = {}) => { const e: any = Object.assign(createCombatant('rootBrute', g.player.x + dx, g.player.y + dy), { id: `gfoe-${nid++}`, hp: o.hp ?? 1e9, maxHp: o.hp ?? 1e9, damage: o.damage ?? 0, speedMultiplier: o.still === false ? 1 : 1e-6 }, o.extra || {}); g.enemies.push(e); return e; };
const step = (g, clock, dt = .02) => g.update(dt, { state: { x: 0, y: 0 }, consume: () => false, held: () => false, aimDrag: () => null }, clock.now += dt * 1000);
const run = (g, clock, sec, dt = .02, each: any = null) => { for (let t = 0; t < sec - 1e-9; t += dt) { step(g, clock, dt); each?.(); } };
const fullHeld = () => censerBands(1).full + .05;
const slam = (g, clock) => { g.censer && (g.censer.cd.full = 0); return censerRelease(g, clock.now, fullHeld()); };
const lances = (g, clock) => { g.censer.cd.medium = 0; return censerRelease(g, clock.now, (C.ladder.bands.small + C.ladder.bands.full) / 2); };
const heaps = (g, n, kind = 'full', r = 2) => { for (let i = 0; i < n; i++) { const a = i * 2.2; remainsLay(g, g.player.x + .5 + Math.cos(a) * r, g.player.y + .45 + Math.sin(a) * r, kind); } };
function formed(o: any = {}) { const A = arena(o); heaps(A.g, o.n ?? 4, o.kind ?? 'full'); slam(A.g, A.clock); run(A.g, A.clock, G0.form.seconds + .05); return A; }

test('the table, the passive and its row', () => {
  assert.ok(Object.isFrozen(G0) && Object.isFrozen(G0.wraith) && Object.isFrozen(G0.wraith.blade));
  assert.equal(G0.id, 'charnel-colossus'); assert.ok(TOOL_FORMS[G0.id] && TOOL_FORM_KEYS.includes(G0.field)); assert.equal(fieldForm(G0.field).name, G0.name);
  assert.match(TOOL_FORMS[G0.id].text, /Flesh Giant/); assert.equal(TOOL_FORM_KEYS[TOOL_FORM_KEYS.length - 1], 'field:extinction', 'Extinction stays last');
  const row = PROGRESSION_ROWS.find((r) => r.id === G0.field); assert.ok(row && row.v1.route === 'F', 'drawn in once the Lattice opens, as the Blade\'s passives');
  assert.deepEqual([golemLifeFor(4), golemLifeFor(6), golemLifeFor(8), golemLifeFor(10)], [20, 40, 60, 60], '20 s from 4 heaps, 60 s from 8');
  assert.ok(G0.view.upper >= .8 && G0.view.upper <= .9, 'the upper arms a little finer');
});

test('he forms only with the passive and four heaps; the Slam still lands, husks rise and Requiem opens', () => {
  { const { g, clock } = arena({ passive: false }); heaps(g, 6); slam(g, clock); assert.ok(!g.corpseGolem?.on, 'no passive: no golem'); }
  { const { g, clock } = arena(); heaps(g, 3); slam(g, clock); assert.ok(!g.corpseGolem?.on, 'three heaps: no golem'); }
  { const { g, clock } = arena(); remainsLay(g, 11.5, 10.45, 'bomb', 4); slam(g, clock); assert.ok(g.corpseGolem?.on, 'a Grave Bomb counts its weight'); }
  const { g, clock } = arena(), e = foe(g, 1.2, 0), hp0 = e.hp; heaps(g, 4); const before = liveRemains(g).full; assert.equal(before, 4);
  assert.ok(slam(g, clock)); const G = g.corpseGolem; assert.ok(G.on && G.forming > 0 && G.w === 4, 'formed from four');
  assert.equal(liveRemains(g).full, 0, 'his heaps went into him, not into bursts'); assert.ok(e.hp < hp0, "the Slam's blow landed"); assert.ok(g.censer.requiem > 0, 'Requiem opened');
  assert.ok(g.remains.stats.rises >= C.ladder.full.husks, 'its husks rose');
  assert.equal(G.life, 20); assert.ok(G.maxHp > 0 && Math.abs(G.maxHp / g.save.maxHp - (G0.hp.base + G0.hp.perWeight * 4)) < 1e-9);
  // one at most: a second Slam on four more heaps bursts them as ever
  run(g, clock, 1); heaps(g, 4, 'full', 3); const seq = G.seq; slam(g, clock); assert.equal(G.seq, seq, 'still the same golem'); assert.equal(liveGolem(g).golem, 1);
});

test('none in towns, and a town ends him', () => {
  const t = arena({ area: 'overworld' }); t.g.rx = 0; t.g.ry = 0; heaps(t.g, 4); // Ember Refuge: no heaps are laid at all
  assert.equal(golemTryForm(t.g, 10.5, 10.45), 0); assert.ok(!t.g.corpseGolem?.on);
  const { g, clock } = formed(); assert.ok(g.corpseGolem.on); g.area = 'overworld'; g.rx = 0; g.ry = 0; g.corpseGolem.area = 'overworld'; g.corpseGolem.map = g.map; tickCorpseGolem(g, .02, clock.now); assert.ok(!g.corpseGolem.on, 'he will not enter a town');
});

test('he counts against the friendly-summon budget of 8', () => {
  const { g } = formed(); assert.equal(friendlySummons(g), 1, 'one summon');
  const b = arena(); b.g.friendlySummonCount = () => G0.summons; heaps(b.g, 4); slam(b.g, b.clock); assert.ok(!b.g.corpseGolem?.on, 'a full budget: no golem'); assert.equal(liveRemains(b.g).full, 0, 'the heaps burst as ever');
});

test('his life: it runs out with no corpses; his own husks every 8 s never feed him; he leaves three heaps', () => {
  const { g, clock } = formed({ n: 8 }); const G = g.corpseGolem; assert.equal(G.life, 60);
  let shed = 0; run(g, clock, 8.05); shed = G.stats.shed; assert.equal(shed, 1, 'a husk every 8 s'); const own = g.remains.heaps.filter((h) => h.on && h.own); assert.equal(own.length, 1, 'his own');
  run(g, clock, 30); assert.equal(G.stats.eaten, 0, 'his own husks never feed him');
  run(g, clock, 22.5); assert.ok(!G.on, 'he starved'); assert.equal(G.stats.fades, 1);
  const full = g.remains.heaps.filter((h) => h.on && h.kind === KIND.full); assert.equal(full.length, G0.death.heaps, 'three full heaps where he fell');
});

test('eating corpses adds time once he is hungry, the cap holds, eaten heaps are gone, and he walks to food when no foe is near', () => {
  const { g, clock } = formed(); const G = g.corpseGolem; G.left = 10;
  remainsLay(g, G.x + .8, G.y, 'full'); step(g, clock); assert.ok(Math.abs(G.left - (10 + G0.feed.full - .02)) < 1e-6, `a corpse adds ${G0.feed.full} s`); assert.equal(G.stats.eaten, 1); assert.ok(G.fed > 0, 'the HUD flashes');
  assert.equal(g.remains.heaps.filter((h) => h.on && !h.own).length, 0, 'the eaten heap is gone'); assert.match(golemHud(g).text, /\+6s/);
  remainsLay(g, G.x + .8, G.y, 'husk'); step(g, clock); assert.equal(G.stats.gained, G0.feed.full + G0.feed.husk, 'a husk adds 3 s');
  G.left = G0.feed.hungry + 5; remainsLay(g, G.x + .8, G.y, 'full'); step(g, clock); assert.equal(G.stats.eaten, 2, 'sated: he leaves it for her');
  for (const h of g.remains.heaps) h.on = false; G.left = 15; remainsLay(g, G.x + .3, G.y, 'bomb', 3); step(g, clock); assert.ok(Math.abs(G.left - (15 + 3 * G0.feed.perBomb - .02)) < 1e-6, 'a bomb: its weight × 6 s');
  for (let i = 0; i < 40; i++) { G.left = G0.feed.hungry; remainsLay(g, G.x + .5, G.y, i % 2 ? 'bomb' : 'full', 6); step(g, clock); assert.ok(G.left <= G0.feed.cap, 'never past the cap'); }
  // with no foe near he walks over to a corpse to eat it when hungry
  for (const h of g.remains.heaps) h.on = false; G.left = 12; const n = G.stats.eaten; remainsLay(g, G.x + 3.3, G.y, 'full'); run(g, clock, 2.5); assert.equal(G.stats.eaten, n + 1, 'he went to it');
});

test('without kills, nothing keeps him up for ever: an hour of his own husks starves him', () => {
  const { g, clock } = formed({ n: 10 }); const G = g.corpseGolem; let t = 0; while (G.on && t < 3600) { step(g, clock, .1); t += .1; }
  assert.ok(!G.on && t <= G0.life.max + 1, `he starved at ${t.toFixed(1)} s`);
});

test('Ossein Lances detonates him as a giant Grave Bomb; he leaves heaps for her', () => {
  const { g, clock } = formed({ n: 6 }); const G = g.corpseGolem, e = foe(g, G.x - 10.5 + 1, G.y - 10.45), hp0 = e.hp; const x = G.x, y = G.y;
  assert.ok(lances(g, clock)); assert.ok(!G.on, 'he burst'); assert.ok(e.hp < hp0, 'his blast struck'); assert.equal(G.stats.detonations, 1);
  const left = g.remains.heaps.filter((h) => h.on && h.kind === KIND.full && Math.hypot(h.x - x, h.y - y) < 1.2); assert.equal(left.length, G0.detonate.heaps + 1, 'weight 6: four heaps where he stood');
  assert.ok(!golemDetonate(g, clock.now), 'nothing to detonate now');
  // killed: three heaps
  const b = formed(); golemBite(b.g, {}, b.g.corpseGolem.maxHp * 10); assert.ok(!b.g.corpseGolem.on); assert.equal(b.g.corpseGolem.stats.deaths, 1);
  assert.equal(b.g.remains.heaps.filter((h) => h.on && h.kind === KIND.full).length, G0.death.heaps);
});

test('he fights with four arms: left-left, right-right; a heavy now and then; bile on a cluster', () => {
  const { g, clock } = formed(); const G = g.corpseGolem; const e = foe(g, G.x - 10.5 + 1.2, G.y - 10.45);
  const log: any[] = []; const orig = g.remainsBlow.bind(g); g.remainsBlow = (q, amt, ...r) => { log.push([G.side, G.punchArm, G.stats.punches]); return orig(q, amt, ...r); };
  run(g, clock, 4); assert.ok(G.stats.punches >= 6, `${G.stats.punches} punches`); assert.ok(G.stats.slams >= 1, 'a heavy');
  const seq = log.filter((q, i) => i === 0 || q[2] !== log[i - 1][2]).map((q) => q[0]); // the side of each punch, in order
  const pairs = []; for (let i = 0; i + 1 < seq.length; i += 2) pairs.push(seq[i] === seq[i + 1]); assert.ok(pairs.filter(Boolean).length >= pairs.length - 1, 'two fists a side a beat');
  assert.ok(new Set(seq).size === 2, 'both sides'); void e;
  const b = formed(); const H = b.g.corpseGolem; for (let i = 0; i < 4; i++) foe(b.g, H.x - 10.5 + 1 + (i % 2) * .4, H.y - 10.45 + (i - 1.5) * .4);
  run(b.g, b.clock, G0.bile.every + 2); assert.ok(H.stats.biles >= 1, 'he spews on a crowd'); assert.ok(liveGolem(b.g).bile <= G0.pools.bile);
});

test("he picks her target first, stands between her and a foe on her, and draws foes onto himself", () => {
  const { g, clock, p } = formed(); const G = g.corpseGolem, near = foe(g, 1.5, 0), far = foe(g, -4, 0);
  g.lockedTarget = () => far; run(g, clock, .1); assert.equal(G.target, far, 'her locked target first');
  g.lockedTarget = () => null; run(g, clock, 1.5); assert.equal(G.target, near, 'then the foe on her');
  run(g, clock, 3); const dh = Math.hypot(near.x + .5 - (p.x + .5), near.y - p.y), dg = Math.hypot(G.x - (p.x + .5), G.y - (p.y + .45)); assert.ok(dg < dh, 'he stands between');
  const L = g.golemLure(); assert.ok(L && L.has(near), 'the foe near him goes for him'); const hp = G.hp; g.biteStegoBait(near, 10); assert.ok(G.hp < hp, 'its blow lands on him');
});

test('his bond: her corpse damage near him and her Incense longer', () => {
  const { g, clock } = formed(); const G = g.corpseGolem, e = foe(g, 3, 0); G.near = true; addIncense(g, e, 1);
  assert.ok(Math.abs(golemAuraMul(g) - G0.aura.corpse) < 1e-12); const near = corpseScale(g, e); G.near = false; const far = corpseScale(g, e); assert.ok(Math.abs(near / far - G0.aura.corpse) < 1e-9);
  G.near = true; addIncense(g, e, 1); const rec = g.censer.incense.find((q) => q.on && q.foe === e); assert.equal(rec.left, C.incense.seconds + G0.aura.incense); void clock; void incenseOn;
});

test('Wraith form: smoke never hurts him, five stacks wake it, it times out and cools down', () => {
  const { g, clock } = formed(); const G = g.corpseGolem, hp = G.hp;
  for (let i = 0; i < 4; i++) golemSmoke(g, 1); assert.equal(G.smoke, 4); assert.ok(!(G.wraith > 0), 'four stacks: not yet'); assert.equal(G.hp, hp, 'smoke never hurts him');
  golemSmoke(g, 1); assert.ok(G.wraith > 0, 'five: Wraith form'); assert.equal(G.wraith, G0.wraith.seconds);
  for (let t = 0; t < 60; t++) { golemSmoke(g, 1); step(g, clock, .5); if (!(G.wraith > 0)) break; } assert.ok(!(G.wraith > 0) && G.wraithCd > 0, 'refreshing it holds it at most 15 s');
  assert.ok(G.stats.wraiths === 1); assert.equal(golemSmoke(g, 5), 0, 'smoke slides off while it cools'); G.left = 50; run(g, clock, G0.wraith.cooldown + .1); assert.ok(golemSmoke(g, 1) > 0, 'cooled');
  // her spin smokes him in her reach and does him no harm
  const b = formed(); const H = b.g.corpseGolem; H.x = b.p.x + 1.2; H.y = b.p.y + .45; const hp2 = H.hp;
  for (let i = 0; i < 70; i++) b.g.update(.02, { state: { x: 0, y: 0 }, consume: (k) => k === 'attack' && i === 0, held: (k) => k === 'attack', aimDrag: () => null }, b.clock.now += 20);
  assert.ok(H.stats.smoked >= 3, `her spin smoked him (${H.stats.smoked})`); assert.ok(H.hp >= hp2, 'unhurt');
});

test('Wraith form: an axe and a cleaver in his lower hands throw smoke wisps; dashes; grabs; all pools bounded', () => {
  const { g, clock } = formed({ n: 8 }); const G = g.corpseGolem; for (let i = 0; i < 6; i++) foe(g, 2 + (i % 3) * 1.3, (i - 2.5) * .7);
  for (let i = 0; i < 5; i++) golemSmoke(g, 1); let most = { wisps: 0, bile: 0, dashHits: 0 };
  run(g, clock, 9, .02, () => { const L = liveGolem(g); for (const k in most) most[k] = Math.max(most[k], L[k]); });
  assert.ok(G.stats.swings >= 6 && G.stats.wisps >= 4, `${G.stats.swings} swings, ${G.stats.wisps} wisps`); assert.ok(G.stats.dashes >= 1 || G.stats.grabs >= 1, 'dashes or grabs');
  assert.ok(most.wisps <= G0.pools.wisps && most.bile <= G0.pools.bile && most.dashHits <= G0.wraith.dash.hits, JSON.stringify(most));
});

test('save and exact resume of the golem (and his Wraith form)', () => {
  const { g, s, clock } = formed({ n: 6 }); run(g, clock, 2); for (let i = 0; i < 5; i++) golemSmoke(g, 1); run(g, clock, .5); const raw = savedGolem(g); assert.ok(raw && raw.on === 1 && raw.wraith > 0);
  const json = JSON.parse(JSON.stringify(raw)); const b = arena(); restoreGolem(b.g, json); assert.deepEqual(savedGolem(b.g), raw, 'round-trips exactly');
  const m: any = migrateSave(JSON.parse(JSON.stringify({ ...s, session: { ...(s.session || {}), playerRuntime: { corpseGolem: raw } } }))); assert.deepEqual(m.session.playerRuntime.corpseGolem, raw, 'kept through migrateSave');
  b.g.orreryWhere = () => 'elsewhere'; restoreGolem(b.g, json); assert.ok(!b.g.corpseGolem.on, 'saved in another area: not here');
  restoreGolem(b.g, { v: 1, where: 'x', on: 1, x: NaN }); restoreGolem(b.g, null); clearGolem(b.g); assert.ok(!b.g.corpseGolem.on);
  // through the game's own snapshot
  g.sync?.(); const snap = g.save.session?.playerRuntime?.corpseGolem; if (snap) assert.equal(snap.on, 1);
});

test('60 s with every cooldown wiped each frame: finite, bounded', () => {
  const { g, clock } = formed({ n: 10 }); const G = g.corpseGolem; for (let i = 0; i < 8; i++) foe(g, 1.5 + (i % 4) * .8, (i - 3.5) * .6, { hp: 1e7 });
  let bad = false, most = { wisps: 0, bile: 0, fx: 0, streams: 0, golem: 0 };
  run(g, clock, 60, .02, () => { G.beat = 0; G.slamCd = 0; G.bileCd = 0; G.dashCd = 0; G.grabCd = 0; G.wraithCd = 0; G.left = 50; if (!(G.wraith > 0)) for (let i = 0; i < 5; i++) golemSmoke(g, 1);
    if (!G.on) { heaps(g, 6); slam(g, clock); } const L = liveGolem(g); for (const k in most) most[k] = Math.max(most[k], L[k]);
    for (const k of ['x', 'y', 'hp', 'left', 'wraith']) if (!Number.isFinite(G[k])) bad = true; for (const e of g.enemies) if (!Number.isFinite(e.hp)) bad = true; });
  assert.ok(!bad, 'no NaN'); assert.ok(most.golem <= 1 && most.wisps <= G0.pools.wisps && most.bile <= G0.pools.bile && most.fx <= G0.pools.flashes && most.streams <= G0.pools.streams, JSON.stringify(most));
  assert.ok(g.effects.length < 400 && g.projectiles.length < 200);
});

test('Close View: the four-armed model inside the summon budget; Standard View draws him', () => {
  const T = GOLEM_CV_TRIANGLES; console.log(`# golem Close View triangles: ${JSON.stringify(T)}`);
  assert.ok(T.body <= 256, `the body ${T.body} within one summon model (256)`); assert.ok(T.wraith + T.wisps <= REMAINS_CV.golem.low, `with Wraith trappings and every wisp ${T.wraith + T.wisps} within the low tier's ${REMAINS_CV.golem.low}`);
  const { g, clock } = formed(); remainsCvBegin(false, 'low'); golemPlan(g, false, 'low', clock.now, false); assert.ok(remainsCvCount() >= 14, 'his parts planned');
  const calls = { n: 0 }; const ctx: any = new Proxy({}, { get: (t, k) => (k in t ? t[k] : typeof k === 'string' && /^(fill|stroke|line|move|arc|ellipse|begin|close|save|restore|translate|rotate|scale|quadratic|bezier|set|rect|fillRect|clip|createLinearGradient|createRadialGradient)/.test(k) ? (...a) => { calls.n++; return k.startsWith('create') ? { addColorStop() {} } : undefined; } : undefined), set: (t, k, v) => { t[k] = v; return true; } });
  drawCorpseGolem(ctx, g, (q) => [q.x * 32, q.y * 32], 32, clock.now / 1000, null); assert.ok(calls.n > 40, 'drawn');
});

test("Close View's skinned body: each tier inside the beast budget, posed to finite bones from the shared pose", async () => {
  const { giantTriangles, createGiantTrack, sampleGiant, GIANT_SKELETON } = await import('../src/corpse-golem-beast.ts');
  const { BEAST_SLOT } = await import('../src/close-view-beast-rig.ts');
  const T = { full: giantTriangles('full'), balanced: giantTriangles('balanced'), low: giantTriangles('low') }; console.log(`# the Flesh Giant's skinned body: ${JSON.stringify(T)} triangles, ${GIANT_SKELETON.count} bones`);
  for (const k of ['full', 'balanced', 'low']) assert.ok(T[k] <= BEAST_SLOT.triangles[k], `${k}: ${T[k]}`); assert.ok(GIANT_SKELETON.count <= BEAST_SLOT.maxBones);
  const { g, clock } = formed({ n: 6 }); const G = g.corpseGolem, tr = createGiantTrack(); foe(g, 1.5, 0);
  for (let i = 0; i < 400; i++) { step(g, clock); if (i === 200) for (let k = 0; k < 5; k++) golemSmoke(g, 1); const F = sampleGiant(tr, G, { x: G.x, y: G.y + .37, z: 0, now: clock.now, reduce: false, tier: 'low' }); for (let j = 0; j < GIANT_SKELETON.count * 12; j++) assert.ok(Number.isFinite(F.skin[j])); }
});
