// The Stormwheel's 2026-12-28 rework (Tim's wave-2 feedback): the storm as a system (stormwheel.ts STORM_FRONT, stormwheel-hooks.ts
// stormFrontTick: its weather wandering round a claim that never moves, the hail's sting rising toward it, never in the eye, never in a
// town, never below a floor; its thunder heard up to three sections off; its cloud on the Atlas), and its five new moves (stormwheel-moves.ts:
// Thunderhead, Hailcage, Kindling Strike, Debris Gale, Firewhirl): telegraphed, bounded, deterministic, cleared on a reload, and no blow
// of theirs as heavy as the Funnel Drop. Headless fights in the pack arena (tests/pachy-harness.ts); the storm in the Game.
import test from 'node:test';
import assert from 'node:assert/strict';
import { arena, beast, run } from './pachy-harness.ts';
import { STORMWHEEL, STORMWHEEL_ATTACKS, STORMWHEEL_CHOSEN, STORMWHEEL_CAPS, STORMWHEEL_KIND, STORMWHEEL_ID, STORM_FRONT } from '../src/stormwheel.ts';
import { resetStormwheelRuntime, stormFrontCentre, stormwheelPools } from '../src/stormwheel-moves.ts';
import { stormwheelTick, stormFrontTick, stormHeardLine, stormFrontActive } from '../src/stormwheel-hooks.ts';
import { drawStormAtlas, drawStormWeather, drawStormwheel, drawStormwheelGround } from '../src/stormwheel-render.ts';
import { createStormwheelTrack, sampleStormwheel } from '../src/close-view-beast-stormwheel.ts';
import { WORLD_BEAST_IDS } from '../src/world-beasts.ts';
import { freshSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { serializeSave, deserializeSave } from '../src/persistence.ts';

const noRandom = (fn) => { const r = Math.random; Math.random = () => { throw new Error('Math.random in the Stormwheel'); }; try { return fn(); } finally { Math.random = r; } };
function world(o: any = {}) { const w: any = arena({ size: 32, player: o.player || { x: 15, y: 15 }, dodge: o.dodge }); w.width = 32; w.slow = () => {}; w.throwPlayer = (src, d, m) => { w.player.x += d.x * m; w.player.y += d.y * m; w.thrown = (w.thrown || 0) + 1; };
  w.burns = []; w.ignite = (sec, dps) => { w.burns.push(dps); }; w.frozen = []; w.cobraFreeze = (sec) => { w.frozen.push(sec); }; return w; }
function swIn(w, o: any = {}) { const e: any = beast(w, STORMWHEEL_KIND, { id: o.id || 'SW', x: o.x ?? 15, y: o.y ?? 15, hp: o.hp ?? 1e6, damage: o.damage ?? 100 }); if (o.moves) e.packAttacks = o.moves; return e; }
const by = (w, id) => w.hurts.filter((h) => h.source === id);
const live = (e, k) => e.swFx[k].filter((q) => q.on).length;
const mockCtx = () => { const n = () => {}; return new Proxy({ globalAlpha: 1, setLineDash: n }, { get: (o, k) => (k in o ? o[k] : n), set: (o, k, v) => { o[k] = v; return true; } }); };

// ------------------------------------------------------------------------------------------------ the moves
test('the rework\'s moves: five new, lightning-heavy, each telegraphed (0.9 s or more paced), none big, none as heavy as the Funnel Drop; Firewhirl only once The Eye Closes', () => {
  const NEW = ['swCloud', 'swCage', 'swKindle', 'swDebris', 'swWhirl'];
  for (const id of NEW) { const a = STORMWHEEL_ATTACKS[id]; assert.ok(STORMWHEEL_CHOSEN.includes(id), id); assert.ok(!a.big, id); assert.ok(a.damage < STORMWHEEL_ATTACKS.swFunnel.damage * .6, id); assert.ok(a.windup * 1.4 >= .9, id); assert.ok(a.text.length > 40, id); }
  assert.ok(NEW.filter((id) => STORMWHEEL_ATTACKS[id].tags.includes('lightning')).length >= 2, 'lightning-heavy'); assert.ok(STORMWHEEL_ATTACKS.swBurn.passive && STORMWHEEL_ATTACKS.swBurn.damage <= .1, 'its fires chip');
  const w = world(), e = swIn(w, { moves: ['swWhirl'] }); run(w, 6); assert.equal(e.swRun.seq, 0, 'no Firewhirl while the eye is open');
});
test('Thunderhead: two clouds (three once closed) sink from the ring and chase her, striking the ground under themselves after a crackle mark; slower than she runs; gone after their life; one flight at a time', () => noRandom(() => {
  const w = world({ player: { x: 15, y: 19 } }), e = swIn(w, { moves: ['swCloud'] }); let peak = 0, fastest = 0; const at: any = {};
  let marked = false; run(w, 5.5, () => { e.x = 15; e.y = 15; marked ||= e.swFx.marks.some((q) => q.on && q.kind === 'cbolt'); peak = Math.max(peak, live(e, 'clouds')); for (const q of e.swFx.clouds) if (q.on && q.st === 1) { const p = at[q.i]; if (p) fastest = Math.max(fastest, Math.hypot(q.x - p.x, q.y - p.y) * 30); at[q.i] = { x: q.x, y: q.y }; } });
  assert.equal(peak, STORMWHEEL.cloud.count); assert.ok(fastest <= STORMWHEEL.cloud.speed + 1e-6, `${fastest}`); assert.ok(marked, 'marked under itself');
  run(w, 2, () => { e.x = 15; e.y = 15; }); assert.ok(by(w, 'swCloud').length >= 1, 'standing still, she is struck'); const seq = e.swRun.seq;
  run(w, STORMWHEEL.cloud.life + STORMWHEEL.cloud.rise + 1, () => { e.x = 15; e.y = 15; }); assert.ok(live(e, 'clouds') <= STORMWHEEL.cloud.count);
  const w2 = world({ player: { x: 15, y: 19 } }), e2 = swIn(w2, { moves: ['swCloud'], hp: 1000 }); e2.hp = 300; run(w2, 5, () => { e2.x = 15; e2.y = 15; }); assert.equal(live(e2, 'clouds'), STORMWHEEL.cloud.closed, 'three once closed');
  // she keeps moving: they never catch her
  const w3 = world({ player: { x: 15, y: 19 } }), e3 = swIn(w3, { moves: ['swCloud'] }); run(w3, 10, (t) => { e3.x = 15; e3.y = 15; w3.player.x = 15 + Math.cos(t * .9) * 6; w3.player.y = 15 + Math.sin(t * .9) * 6; });
  assert.ok(by(w3, 'swCloud').length <= 1, `a moving target: ${by(w3, 'swCloud').length}`); void seq;
}));
test('Hailcage: a white circle tracked on her then committed; caught, she takes a chip and is frozen a moment (never twice within its guard); out of it, nothing; ice where it falls', () => noRandom(() => {
  const w = world({ player: { x: 15, y: 18 } }), e = swIn(w, { moves: ['swCage'] }); run(w, 3.4, () => { e.x = 15; e.y = 15; });
  assert.ok(by(w, 'swCage').length >= 1); assert.deepEqual(w.frozen.slice(0, 1), [STORMWHEEL.cage.freeze]); assert.ok(w.fx.some((f) => f.kind === 'iceSlick'));
  run(w, STORMWHEEL.cage.guard - 1.5, () => { e.x = 15; e.y = 15; }); assert.equal(w.frozen.length, 1, 'not frozen again within the guard'); assert.ok(STORMWHEEL.cage.freeze <= .7, 'briefly');
  const w2 = world({ player: { x: 15, y: 18 } }), e2 = swIn(w2, { moves: ['swCage'] }); let moved = false;
  run(w2, 3.4, () => { e2.x = 15; e2.y = 15; const m = e2.swFx.marks.find((q) => q.on && q.kind === 'cage'); if (m && m.warn < m.total * .3 && !moved) { w2.player.x += 3; moved = true; } });
  assert.equal(by(w2, 'swCage').length, 0, 'stepped out after it committed'); assert.equal(w2.frozen.length, 0);
}));
test('Kindling Strike: four bolts in a line walking onto her (the last on her), striking far end first; each lights a fire; standing in fire burns her (the Burn, a chip a second); fires bounded', () => noRandom(() => {
  const w = world({ player: { x: 15, y: 18 } }), e = swIn(w, { moves: ['swKindle'] }); let lineSeen = false;
  run(w, 2.1, () => { e.x = 15; e.y = 15; const m = e.swFx.marks.filter((q) => q.on && q.kind === 'kindle'); if (m.length === STORMWHEEL.kindle.bolts) { lineSeen = true; const last = m.find((q) => q.n === m.length - 1); assert.ok(Math.hypot(last.x - w.player.x, last.y - w.player.y) < .01, 'the last on her'); } });
  assert.ok(lineSeen); run(w, 1.6, () => { e.x = 15; e.y = 15; });
  assert.ok(by(w, 'swKindle').length >= 1); assert.ok(live(e, 'fires') >= 2, 'fires lit'); assert.ok(w.burns.length > 0 && w.burns[0] > 0, 'she burns');
  run(w, 40, () => { e.x = 15; e.y = 15; }); assert.ok(e.swFx.fires.length === STORMWHEEL_CAPS.fires, 'the pool never grows');
  const w2 = world({ player: { x: 15, y: 18 } }), e2 = swIn(w2, { moves: ['swKindle'] }); run(w2, 12, () => { e2.x = 15; e2.y = 15; }); assert.ok(w2.burns.every((d) => d <= Math.ceil(100 * STORMWHEEL_ATTACKS.swBurn.damage * 2)), 'a chip');
}));
test('Debris Gale: marked lanes across her (four once closed), one through her; each piece strikes once and knocks her along its lane; between the lanes, nothing', () => noRandom(() => {
  const w = world({ player: { x: 15, y: 18 } }), e = swIn(w, { moves: ['swDebris'] }); let lanes = 0;
  run(w, 3.4, () => { e.x = 15; e.y = 15; lanes = Math.max(lanes, e.swFx.marks.filter((q) => q.on && q.kind === 'lane').length); });
  assert.equal(lanes, STORMWHEEL.debris.lanes); assert.equal(by(w, 'swDebris').length, 1, 'struck once'); assert.ok(w.thrown >= 1);
  // she steps half a gap off her lane once they are marked: no lane under her
  const w2 = world({ player: { x: 15, y: 18 } }), e2 = swIn(w2, { moves: ['swDebris'] }); let stepped = false;
  run(w2, 3.4, () => { e2.x = 15; e2.y = 15; const d = e2.swRun.d; if (!stepped && e2.swRun.move === 'swDebris') { stepped = true; w2.player.x += -d.ly * STORMWHEEL.debris.gap / 2; w2.player.y += d.lx * STORMWHEEL.debris.gap / 2; } });
  assert.equal(by(w2, 'swDebris').length, 0, 'between the lanes');
  const w3 = world({ player: { x: 15, y: 18 } }), e3 = swIn(w3, { moves: ['swDebris'], hp: 1000 }); e3.hp = 300; let l3 = 0; run(w3, 3.4, () => { e3.x = 15; e3.y = 15; l3 = Math.max(l3, e3.swFx.marks.filter((q) => q.on && q.kind === 'lane').length); }); assert.equal(l3, STORMWHEEL.debris.closed);
}));
test('Firewhirl (once closed): rises on the fire nearest her, stalks her slower than she runs, drinks fires and grows (never past its most), its touch burns and throws her, at most once a second; gone after its life', () => noRandom(() => {
  const w = world({ player: { x: 15, y: 19 } }), e = swIn(w, { moves: ['swWhirl'], hp: 1000 }); e.hp = 300; const Fx = stormwheelPools(e);
  for (let i = 0; i < 3; i++) Object.assign(Fx.fires[i], { on: true, x: 15 + i, y: 21, r: .8, t: 0, life: 30, trail: false });
  let spawn = null, peakR = 0, hits = 0; run(w, 2.7, () => { e.x = 15; e.y = 15; const q = e.swFx.whirls.find((x) => x.on); if (q && !spawn) spawn = { x: q.x, y: q.y }; });
  assert.ok(spawn && Math.hypot(spawn.x - 15, spawn.y - 21) < .01, 'on the fire nearest her');
  run(w, 8, () => { e.x = 15; e.y = 15; for (const q of e.swFx.whirls) if (q.on) peakR = Math.max(peakR, q.r); hits = by(w, 'swWhirl').length; });
  assert.ok(peakR > STORMWHEEL.whirl.radius && peakR <= STORMWHEEL.whirl.max + 1e-9, `${peakR}`); assert.ok(hits >= 1 && hits <= 8, `${hits}`); assert.ok(w.burns.length > 0);
  run(w, 4, () => { e.x = 15; e.y = 15; }); assert.ok(live(e, 'whirls') <= STORMWHEEL_CAPS.whirls);
}));
test('a whole fight with every move: deterministic, its new pools bounded at their caps, cleared by a reload (no cloud, fire, debris or whirl resumes)', () => {
  const one = () => noRandom(() => { const w = world(), e = swIn(w, { hp: 1e6 }); const log = []; const peaks: any = {};
    run(w, 90, (t) => { w.player.x = 15 + Math.sin(t * .5) * 5; w.player.y = 15 + Math.cos(t * .35) * 5; if (t > 30 && t < 30.05) e.hp = 3e5; const R = e.swRun; if (R.move && log.at(-1) !== `${R.move}${R.seq}`) log.push(`${R.move}${R.seq}`);
      for (const k of ['clouds', 'fires', 'debris', 'whirls', 'strikes', 'marks']) peaks[k] = Math.max(peaks[k] || 0, live(e, k)); });
    return { log, peaks, e, sizes: ['clouds', 'fires', 'debris', 'whirls'].map((k) => e.swFx[k].length), hurts: w.hurts.map((h) => h.source).join() }; });
  const a = one(), b = one(); assert.deepEqual(a.log, b.log); assert.equal(a.hurts, b.hurts);
  const kinds = new Set(a.log.map((x) => x.replace(/\d+$/, ''))); for (const id of ['swCloud', 'swCage', 'swKindle', 'swDebris', 'swWhirl']) assert.ok(kinds.has(id), `${id} in ${[...kinds]}`);
  assert.deepEqual(a.sizes, [STORMWHEEL_CAPS.clouds, STORMWHEEL_CAPS.fires, STORMWHEEL_CAPS.debris, STORMWHEEL_CAPS.whirls]); for (const k of Object.keys(a.peaks)) assert.ok(a.peaks[k] <= STORMWHEEL_CAPS[k], k);
  const back = JSON.parse(JSON.stringify(a.e)); resetStormwheelRuntime(back); for (const k of ['clouds', 'fires', 'debris', 'whirls']) assert.equal(back.swFx[k].filter((q) => q.on).length, 0, k);
  // both views draw it all (and Close View's frame is reused)
  const tr = createStormwheelTrack(), env = { now: 5000, x: 15.5, y: 15.5, z: 0, scale: 1, tier: 'full' }; const f = sampleStormwheel(tr, a.e, env); assert.equal(sampleStormwheel(tr, a.e, env), f);
  assert.equal(drawStormwheel(mockCtx(), a.e, 48, 5000, 0, 0, {}), true); drawStormwheelGround(mockCtx(), a.e, 48, 5000, { player: { x: 15, y: 18 } });
});

// ------------------------------------------------------------------------------------------------ the storm front
test('the storm front: its claim never moves; its centre walks a hashed path within one section of it, a step each 40 s of play, gliding between; the same at the same play time (a reload finds it where it was)', () => {
  const F = STORM_FRONT, o: any = {}, seen = new Set(); let prev = null, maxStep = 0;
  for (let t = 0; t < F.step * 40; t += 2) { stormFrontCentre('SEED', 1, 30, -4, t, o, F); assert.ok(Math.abs(o.x - 30) <= F.wander + 1e-9 && Math.abs(o.y + 4) <= F.wander + 1e-9, `${o.x},${o.y}`); seen.add(`${Math.round(o.x)},${Math.round(o.y)}`);
    if (prev) maxStep = Math.max(maxStep, Math.hypot(o.x - prev.x, o.y - prev.y)); prev = { x: o.x, y: o.y }; }
  assert.ok(seen.size >= 5, `it wanders: ${seen.size}`); assert.ok(maxStep < .5, 'it glides');
  const a: any = {}, b: any = {}; stormFrontCentre('SEED', 1, 30, -4, 1234.5, a, F); stormFrontCentre('SEED', 1, 30, -4, 1234.5, b, F); assert.deepEqual(a, b);
  stormFrontCentre('SEED', 2, 30, -4, 1234.5, b, F); stormFrontCentre('OTHER', 1, 30, -4, 1234.5, o, F); assert.ok(a.x !== b.x || a.y !== b.y || a.x !== o.x || a.y !== o.y, 'its own walk per claim');
  const s: any = freshSave(); s.seed = 'S'; assert.equal(stormFrontActive(s), null); s.worldBeasts.stormwheel.active = { rx: 3, ry: 4, tries: 0 }; assert.ok(stormFrontActive(s)); s.worldBeasts.stormwheel.active.retreat = true; assert.equal(stormFrontActive(s), null, 'no storm on a retreat');
});
// a Game on an open, non-town section `d` sections east of a Stormwheel claim
function stormGame(seed, d) {
  for (let rx = 30; rx < 200; rx++) { const s: any = freshSave(); s.seed = seed; s.perception.aperture = 39652; s.playSeconds = 0; const g: any = new Game(s, 0);
    for (const id of WORLD_BEAST_IDS) { s.worldBeasts[id].cooldown = 1e9; s.worldBeasts[id].active = null; }
    g.rx = rx + d; g.ry = 0; g.loadArea('overworld', false); if (g.map.settlement || g.map.hamlet) continue; s.worldBeasts.stormwheel.active = { rx, ry: 0, tries: 0 }; g.enemies = g.enemies.filter((q) => q.kind !== STORMWHEEL_KIND); return { g, s }; }
  return null;
}
function soak(g, seconds) { let now = 1000; const max = g.save.maxHp; g.player.hp = max; for (let t = 0; t < seconds; t += 1 / 30) { now += 33; stormwheelTick(g, 1 / 30, now); } return { lost: (max - g.player.hp) / max, hp: g.player.hp, max }; }
test('storm weather (Tim\'s follow-up): about 2% of her health a tick, more often as she nears the claim; no floor: out in it long enough it kills; three off, only thunder; in a town or under a roof, nothing', () => {
  const B = STORM_FRONT.bands; for (const b of B) { assert.equal(b.sting, .02); assert.ok(!('floor' in b)); } assert.ok(B[0].every < B[1].every && B[1].every < B[2].every, 'nearer, more often');
  const one = stormGame('SW-FRONT', 1); assert.ok(one); one.g.stalkerBarred = () => false; const r1 = soak(one.g, 16); assert.ok(one.g._storm.on && one.g._storm.band === 1);
  const ticks = Math.floor(16 / B[1].every); assert.ok(r1.lost >= .02 * (ticks - 1) - 1e-6 && r1.lost <= .02 * (ticks + 1) + 1e-6, `next door: ${r1.lost}`);
  { let now = 1000; one.g.player.hp = one.g.save.maxHp; for (let i = 0; i < 30 * 120 && one.g.player.hp > 0; i++) { now += 33; stormwheelTick(one.g, 1 / 30, now); } assert.equal(one.g.player.hp, 0, 'left out in it, it kills'); }
  const two = stormGame('SW-FRONT', 2); two.g.stalkerBarred = () => false; let hit = null; for (let t = 0; t < 3000 && hit == null; t += STORM_FRONT.step) { two.s.playSeconds = t; stormFrontTick(two.g, 1 / 30, 0); if (two.g._storm.on) hit = t; }
  assert.ok(hit != null, 'it wanders over two off now and then'); two.s.playSeconds = hit; const r2 = soak(two.g, 16); assert.ok(r2.lost > 0 && r2.lost < r1.lost, `${r2.lost} < ${r1.lost}`);
  const far = stormGame('SW-FRONT', 3); const r3 = soak(far.g, 16); assert.equal(r3.lost, 0, 'three off: no weather'); assert.ok(!far.g._storm.on && far.g._storm.heard);
  one.g.map.settlement = true; assert.equal(soak(one.g, 16).lost, 0, 'a town keeps the hail off'); one.g.map.settlement = false;
  one.g.stalkerBarred = (x, y) => true; const roof = soak(one.g, 16); assert.equal(roof.lost, 0, 'under a roof (a building or shack interior), nothing'); assert.ok(one.g._storm.shelter);
  delete one.g.stalkerBarred; one.s.worldBeasts.stormwheel.active = null; const r5 = soak(one.g, 16); assert.equal(r5.lost, 0, 'no claim, no storm'); assert.ok(!one.g._storm.on);
});
test('storm weather at the claim: outside the eye it stings most often; inside the calm eye none; a retreat stings no more; its thunder heard one, two and three sections off, with the way to it', () => {
  const at = stormGame('SW-EYE', 0); const g = at.g; g.stalkerBarred = () => false; const e: any = { kind: STORMWHEEL_KIND, id: 'SW', x: 15, y: 15, hp: 10, maxHp: 10, swEyeR: STORMWHEEL.eye.radius }; g.enemies.push(e);
  g.player.x = 15; g.player.y = 16; const calm = soak(g, 12); assert.equal(calm.lost, 0, 'the calm eye'); assert.ok(g._storm.calm);
  g.player.x = 15; g.player.y = 23; const out = soak(g, 6); assert.ok(out.lost >= .02 * (Math.floor(6 / STORM_FRONT.bands[0].every) - 1), `${out.lost}`);
  e.retreating = true; g.player.hp = g.save.maxHp; const gone = soak(g, 6); assert.equal(gone.lost, 0, 'a retreating storm stings no more');
  assert.equal(stormHeardLine(1, 1, 0), STORM_FRONT.text.heard[1].replace('{dir}', 'east')); assert.ok(stormHeardLine(2, 0, -2).includes('north')); assert.ok(stormHeardLine(3, -3, 3).includes('south-west')); assert.equal(stormHeardLine(4, 4, 0), '');
  for (const d of [1, 2, 3, 4]) { const G = stormGame('SW-HEAR', d); G.g.message = ''; G.g.stormCues = []; stormwheelTick(G.g, 1 / 30, 1000); assert.equal(G.g.message.includes('west') && G.g.message.length > 20, d <= 3, `${d}: ${G.g.message}`);
    assert.equal(G.g.stormCues.length, d <= 3 ? 1 : 0, `thunder heard ${d} off`); if (d <= 3) { assert.equal(G.g.stormCues[0].sound, d <= 1 ? 'thunderNear' : 'thunderFar'); assert.ok(G.g.stormCues[0].x < G.g.player.x, 'panned toward it (west)'); } }
});
test('thunder: a cue with each flash, the queue bounded (the newest kept); battle-sfx.ts plays it on the effects bus, muted as the rest', async () => {
  const G = stormGame('SW-THUNDER', 1); G.g.stalkerBarred = () => true; let now = 1000; for (let i = 0; i < 30 * 40; i++) { now += 33; stormwheelTick(G.g, 1 / 30, now); }
  assert.ok(G.g._storm.flashes >= 5); assert.equal(G.g.stormCues.length, STORM_FRONT.cues, 'never more than its cap waiting');
  const { BATTLE_SFX } = await import('../src/battle-sfx.ts'); for (const k of ['thunderNear', 'thunderFar']) assert.ok(BATTLE_SFX.sounds[k], k);
});
test('the wind pushes her (a steady drift and gusts, down the storm\'s wind) through the ground mover with the brink guard; a dodge moves through it; none in the eye, under a roof or at sea aboard', () => {
  const G = stormGame('SW-WIND', 1), g = G.g; g.stalkerBarred = () => false; const moves = []; const mg = g.moveGrounded.bind(g); g.moveGrounded = (p, dx, dy, lethal) => { moves.push(lethal); return mg(p, dx, dy, lethal); };
  const x0 = g.player.x, y0 = g.player.y; soak(g, 8); assert.ok(g._storm.pushed > 8 * STORM_FRONT.bands[1].drift * .9, `${g._storm.pushed}`); assert.ok(moves.length > 0 && moves.every((l) => l === false), 'never onto lethal ground');
  assert.ok(Math.hypot(g.player.x - x0, g.player.y - y0) > 0 || g._storm.pushed > 0); assert.ok(g._storm.gusts >= 1, 'gusts blow');
  const before = g._storm.pushed; let now = 1000; for (let i = 0; i < 60; i++) { now += 33; g.player.dodgeUntil = now + 500; stormwheelTick(g, 1 / 30, now); } assert.equal(g._storm.pushed, before, 'a dodge moves through it');
  g.player.dodgeUntil = 0; g.stalkerBarred = () => true; soak(g, 3); assert.equal(g._storm.pushed, before, 'under a roof, still air');
  assert.ok(STORM_FRONT.bands[0].gust > STORM_FRONT.bands[2].gust && STORM_FRONT.bands[0].drift < 1, 'a push she can walk against');
});
test('the Atlas: before she has slain a Stormwheel its cloud shows only over ground she has seen; after, anywhere', () => {
  const s: any = freshSave(); s.seed = 'SW-ATLAS'; s.worldBeasts.stormwheel.active = { rx: 40, ry: 0, tries: 0 }; s.explored = {}; const view = { x: 40, y: 0, panX: 0, panY: 0, zoom: 1 };
  assert.equal(drawStormAtlas(mockCtx(), s, 475, 661, 80, view, 1000), false, 'nothing seen near it, nothing drawn');
  let clipped = 0; const ctx: any = mockCtx(); ctx.clip = () => { clipped++; }; s.explored['40,0'] = { t: 1 }; assert.equal(drawStormAtlas(ctx, s, 475, 661, 80, view, 1000), true); assert.equal(clipped, 1, 'clipped to the seen sections');
  s.worldBeasts.stormwheel.slain = 1; s.explored = {}; clipped = 0; assert.equal(drawStormAtlas(ctx, s, 475, 661, 80, view, 1000), true); assert.equal(clipped, 0, 'after a kill: over unseen ground too');
});
test('the storm in the save: nothing new is saved (its centre is a function of the claim and save.playSeconds); after a save and load it stands where it stood', () => {
  const G = stormGame('SW-RELOAD', 1); G.s.playSeconds = 777; stormFrontTick(G.g, 1 / 30, 0); const before = { x: G.g._storm.cx, y: G.g._storm.cy, band: G.g._storm.band };
  const back = deserializeSave(serializeSave(G.s)); const g2: any = new Game(back, 0); g2.rx = G.g.rx; g2.ry = G.g.ry; g2.area = 'overworld'; g2.map = G.g.map; stormFrontTick(g2, 1 / 30, 0);
  assert.deepEqual({ x: g2._storm.cx, y: g2._storm.cy, band: g2._storm.band }, before); assert.equal(JSON.stringify(back).includes('_storm'), false);
});
test('the storm drawn: over the screen where it is (rain, hail, the flash), its far flashes where it is heard; the Atlas cloud only for a claim on the land (not a retreat)', () => {
  const G = stormGame('SW-DRAW', 1); stormFrontTick(G.g, 1 / 30, 0); for (const q of ['full', 'balanced', 'low']) assert.equal(drawStormWeather(mockCtx(), G.g, 475, 661, 40, 5000, q), true);
  G.g._storm.on = false; G.g._storm.heard = true; G.g._storm.flash = 0; assert.equal(drawStormWeather(mockCtx(), G.g, 475, 661, 40, 5000), false); G.g._storm.flash = .8; assert.equal(drawStormWeather(mockCtx(), G.g, 475, 661, 40, 5000), true);
  const view = { x: G.s.worldBeasts.stormwheel.active.rx, y: 0, panX: 0, panY: 0, zoom: 1 }; G.s.worldBeasts.stormwheel.slain = 1; assert.equal(drawStormAtlas(mockCtx(), G.s, 475, 661, 80, view, 1000), true);
  G.s.worldBeasts.stormwheel.active.retreat = true; assert.equal(drawStormAtlas(mockCtx(), G.s, 475, 661, 80, view, 1000), false); G.s.worldBeasts.stormwheel.active = null; assert.equal(drawStormAtlas(mockCtx(), G.s, 475, 661, 80, view, 1000), false);
  assert.equal(drawStormWeather(mockCtx(), { }, 475, 661, 40, 5000), false);
});
