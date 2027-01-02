// The empowered Rendhorn (Tim, 2027-01-01; rendhorn.ts REND_EMPOWERED): the same creature (kind `rendhorn`) in the Questing Beast's skin
// with red and black lightning. Its table and kit; its spawn roll (deterministic, per hunt cycle, only new hunts); the rise at half health
// (the shift's rise, the same hunt, no shift counted); the Questing Beast's change into it (a second roll, inside the cap of two); its four
// lightning moves, each marked before it lands and landing on a stander (the tell is the hit); damage in line with the plain Rendhorn (a
// stand-and-swing duel at four stages); identity (the codex kill, the Shatterstar unlock, the lore gate, the Bestiary note, the ally stays
// plain); bounded pools; exact resume; both views and reduced motion.
import test from 'node:test';
import assert from 'node:assert/strict';
import { arena, beast, run } from './pachy-harness.ts';
import { goldenSweep, GOLDEN } from './world-bosses-helpers.ts';
import { REND, REND_ID, REND_KIND, REND_ATTACKS, REND_MOVES, REND_EMPOWERED, REND_LORE, BEAST_SHIFT, REND_PROFILE, rendEmpoweredRollKey, rendSpawnsEmpowered, rendhornHunt, beastShiftVariants } from '../src/rendhorn.ts';
import { rendhornRunOf, rendhornPools, resetRendhornRuntime, rendhornPoseDefaults, rendhornLive, empowerRendhorn, thunderWave } from '../src/rendhorn-moves.ts';
import { beastShiftRolls, beastShiftCheck, rendRises, rendShiftEmpowered } from '../src/rendhorn-hooks.ts';
import { drawRendhorn, drawRendhornGround, drawBeastShift, drawBeastShiftGround, REND_INK_EMPOWERED, REND_INK, REND_BOLT_LOOK } from '../src/rendhorn-render.ts';
import { rendCallEarned } from '../src/rendhorn-call.ts';
import { ATTACK_MODULES, MONSTER_PACK } from '../src/monster-pack.ts';
import { BEAST_TELL_KINDS, tellCovers } from '../src/beast-tells.ts';
import { ensureWorldBeasts, WORLD_BEASTS, worldBeastFor, tuneWorldBeast } from '../src/world-beasts.ts';
import { ensureQuestingBeast, tuneQuestingBeast } from '../src/questing-beast.ts';
import { researchKills, bestiaryLoreTiers, LORE_GATES } from '../src/bestiary-lore.ts';
import { FLASH_LIMITS } from '../src/pixel-scene.ts';
import { serializeSave, deserializeSave } from '../src/persistence.ts';
import { createCombatant } from '../src/combat.ts';
import { freshSave } from '../src/types.ts';
import { Game, characterStats, regionalScale } from '../src/game.ts';
import { regionalThreat } from '../src/world.ts';
import { beastThreatReference, statPointTotal } from '../src/stages.ts';
import { hashSeed } from '../src/random.ts';

const E = REND_EMPOWERED, LIGHTNING = ['rhBolt', 'rhVolley', 'rhStorm', 'rhThunder'];
const noRandom = (fn) => { const r = Math.random; Math.random = () => { throw new Error('Math.random in the empowered Rendhorn'); }; try { return fn(); } finally { Math.random = r; } };
function world(o: any = {}) { const w: any = arena({ size: 32, player: o.player || { x: 15, y: 20 }, dodge: o.dodge }); w.width = 32; w.height = 32; w.throwPlayer = () => {}; return w; }
function rend(w, o: any = {}) { const e: any = beast(w, REND_KIND, { id: o.id || 'R', x: o.x ?? 15, y: o.y ?? 12, hp: o.hp ?? 1e6, damage: o.damage ?? 100 }); e.worldBeast = REND_ID; empowerRendhorn(e); if (o.moves) e.packAttacks = o.moves; e.rhYaw = Math.PI / 2; rendhornRunOf(e).gap = 0; return e; }
const by = (w, id) => w.hurts.filter((h) => h.source === id);
const TELL = { rhBolt: 'bolt', rhVolley: 'volley', rhStorm: 'sbolt', rhThunder: 'tcut' };
function rec() { const ops: any[] = []; const c: any = new Proxy({ globalAlpha: 1 }, { get(t, k) { if (k in t) return t[k]; if (k === 'createLinearGradient' || k === 'createRadialGradient') return () => ({ addColorStop() {} }); return (...a) => { ops.push(`${String(k)}:${a.map((v) => typeof v === 'number' ? v.toFixed(1) : '').join(',')}`); }; }, set(t, k, v) { t[k] = v; ops.push(`${String(k)}=${v}`); return true; } }); return { c, ops }; }

// ------------------------------------------------------------------------------------------------ the table
test('the table: frozen; its kit is the Rendhorn\'s fists and sword with lightning in place of the blood-fire; the plain kit is unchanged; every lightning row in the data, with its tells', () => {
  assert.ok(Object.isFrozen(E) && Object.isFrozen(E.kit) && Object.isFrozen(E.storm) && Object.isFrozen(E.thunder));
  assert.equal(REND_MOVES.length, 10, 'the plain kit: its ten moves'); assert.deepEqual(MONSTER_PACK.rendhorn.attacks, [...REND_MOVES]);
  for (const id of LIGHTNING) { const a = REND_ATTACKS[id]; assert.ok(a && a.empowered && ATTACK_MODULES[id] === a, id); assert.ok(!REND_MOVES.includes(id)); assert.ok(E.kit.includes(id));
    for (const k of ['windup', 'recover', 'cooldown', 'damage']) assert.ok(a[k] > 0, `${id} ${k}`); assert.ok(a.text.length > 30); }
  for (const id of ['rhRake', 'rhFlurry', 'rhPounce', 'rhCleave', 'rhOverhead', 'rhRend']) assert.ok(E.kit.includes(id), `it keeps its ${id}`);
  assert.ok(!E.kit.includes('rhSpiral') && !E.kit.includes('rhBarrage'), 'the lightning replaces the blood-fire');
  for (const id of E.kit) assert.ok(E.weights[id] > 0, id);
  for (const k of ['bolt', 'volley', 'storm', 'sbolt', 'tcut', 'twave']) assert.ok(BEAST_TELL_KINDS.rendhorn.kinds[k], k);
  assert.ok(E.spawn > 0 && E.spawn < 1 && E.rise > 0 && E.rise < 1 && E.fromQuest > 0 && E.fromQuest < 1);
  // the Thunder Cleave's waves: each farther out and wider than the last
  let last = null; for (let k = 0; k < E.thunder.waves; k++) { const W = { ...thunderWave(k) }; if (last) { assert.ok(W.r0 > last.r && W.span > last.span, `wave ${k}`); } last = W; }
  assert.ok(last.r <= REND_ATTACKS.rhThunder.range[1] + .2, 'its range reaches its last wave');
});

// ------------------------------------------------------------------------------------------------ the spawn roll
test('the spawn: a seeded roll per hunt cycle, near its chance; written on the hunt only when it rolls; a hunt without it is the plain form; the golden digests hold', () => noRandom(() => {
  let n = 0; const N = 4000; for (let i = 0; i < N; i++) { const a = rendSpawnsEmpowered(`S${i}`, i % 9); assert.equal(a, rendSpawnsEmpowered(`S${i}`, i % 9)); if (a) n++; }
  assert.ok(Math.abs(n / N - E.spawn) < .03, `rate ${n / N}`);
  assert.equal(rendEmpoweredRollKey('X', 3), 'X:rendhorn-empowered:v1:3');
  for (let c = 0; c < 40; c++) { const h: any = rendhornHunt('HUNT', c, 4, 5); assert.deepEqual([h.rx, h.ry, h.tries], [4, 5, 0]); assert.equal(!!h.empowered, rendSpawnsEmpowered('HUNT', c)); if (!h.empowered) assert.ok(!('empowered' in h), 'nothing written for a plain hunt'); }
  // claimed in the world: the hunt's flag is its cycle's roll
  const s: any = freshSave(); s.seed = 'EMP-CLAIM'; s.perception.aperture = 1e6; ensureWorldBeasts(s); ensureQuestingBeast(s);
  const map = { width: 32, tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'grass', blocked: false })), objects: [], enemySpawns: [] };
  let claims = 0; for (let x = 10; x < 6000 && claims < 6; x++) { s.beastGap.fresh = 99; s.worldBeasts.rendhorn.cooldown = 0; const sp = worldBeastFor(s, map, x, 3);
    if (sp?.worldBeast === REND_ID) { const q = s.worldBeasts.rendhorn; assert.equal(!!q.active.empowered, rendSpawnsEmpowered(s.seed, q.cycle)); claims++; q.active = null; q.cycle++; } else for (const id of Object.keys(WORLD_BEASTS)) s.worldBeasts[id].active = null; }
  assert.ok(claims >= 3, `claims ${claims}`);
  assert.deepEqual(goldenSweep(2), GOLDEN[2]); assert.deepEqual(goldenSweep(3), GOLDEN[3]); assert.deepEqual(goldenSweep(4), { n: 6858, digest: 1444109505 });
}));

// ------------------------------------------------------------------------------------------------ the lightning moves (the pack arena)
const AT = { rhBolt: 17, rhVolley: 17, rhStorm: 16, rhThunder: 14.5 };
test('every lightning move: marked first (its own tell, a lead), then it lands on a Wayfarer standing still, at its own share; deterministic', () => noRandom(() => {
  for (const id of LIGHTNING) { const w = world({ player: { x: 15, y: AT[id] } }), e = rend(w, { moves: [id] }); let firstMark = -1, lead = 0;
    run(w, 5, () => { for (const q of e.rhFx.marks) if (q.on && q.kind === TELL[id] && firstMark < 0) { firstMark = w.now; lead = q.total; } });
    const hits = by(w, id); assert.ok(firstMark >= 0 && lead > 0, `${id} marks its ${TELL[id]} with a lead`); assert.ok(hits.length >= 1, `${id} lands`); assert.ok(hits[0].t > firstMark, `${id}: marked before it lands`);
    const share = REND_ATTACKS[id].damage; assert.equal(hits[0].amount, Math.ceil(100 * share), `${id} at its share`); }
  const fight = () => { const w = world({ player: { x: 15, y: 17 } }), e = rend(w, { moves: [...E.kit] }); run(w, 25, () => { w.player.x = Math.max(3, Math.min(28, w.player.x)); w.player.y = Math.max(3, Math.min(28, w.player.y)); w.heldId = null; }); return w.hurts.map((h) => `${h.source}@${h.t.toFixed(0)}`).join(' '); };
  assert.equal(fight(), fight());
}));
test('the Red Storm: bolt after bolt over its marked ground, each marked before it falls; several fall on a stander; the volley strikes once; the Thunder Cleave\'s waves strike in turn, farther each time', () => noRandom(() => {
  { const w = world({ player: { x: 15, y: 16 } }), e = rend(w, { moves: ['rhStorm'] }); const laid = new Map(), gone = new Map(); let zone = false;
    run(w, 4, () => { const on = new Set(); for (const q of e.rhFx.marks) if (q.on && q.kind === 'sbolt') { on.add(q.n); if (!laid.has(q.n)) laid.set(q.n, w.now); } else if (q.on && q.kind === 'storm') zone = true;
      for (const [n] of laid) if (!on.has(n) && !gone.has(n)) gone.set(n, w.now); });
    assert.ok(zone, 'its ground is marked'); assert.equal(laid.size, E.storm.bolts, 'every bolt marked'); assert.ok(by(w, 'rhStorm').length >= 2, `a stander is struck again and again (${by(w, 'rhStorm').length})`);
    for (const [n, t] of laid) assert.ok(gone.get(n) - t >= E.storm.lead * 1000 - 40, `bolt ${n}: marked its whole lead before it falls`);
    for (const h of by(w, 'rhStorm')) assert.ok([...laid.values()].some((t) => h.t >= t + E.storm.lead * 1000 - 40), 'each blow after a mark\'s lead'); }
  { const w = world({ player: { x: 15, y: 15 } }), e = rend(w, { moves: ['rhVolley'] }); let marks = 0; run(w, 2, () => { marks = Math.max(marks, e.rhFx.marks.filter((q) => q.on && q.kind === 'volley').length); });
    assert.equal(marks, E.volley.n, 'its circles at once'); assert.equal(by(w, 'rhVolley').length, 1, 'one blow at most'); }
  { const W2 = thunderWave(1), mid = (W2.r0 + W2.r) / 2, w = world({ player: { x: 15, y: 12 + mid } }), e = rend(w, { moves: ['rhThunder'] }); run(w, 3);
    const hits = by(w, 'rhThunder'); assert.equal(hits.length, 1, 'only its own band strikes her'); assert.equal(hits[0].amount, Math.ceil(100 * REND_ATTACKS.rhThunder.damage * E.thunder.waveShare)); }
}));
// the tell is the hit: on the wind-up's last frame she is placed just inside a damage tell (the blow lands) or outside all of them (nothing)
function probe(id, place, player = { x: 15, y: 17 }) { const w = world({ player }), e = rend(w, { moves: [id] }); let tells = null, at = -1;
  run(w, 5, () => { const r = rendhornRunOf(e); if (tells === null && r.move === id && r.phase === 'windup' && r.mt <= w.dt * 1.5) { tells = e.rhFx.marks.filter((q) => q.on).map((q) => ({ ...q })); at = w.hurts.length; const p = place?.(tells); if (p) { w.player.x = p[0]; w.player.y = p[1]; } } });
  return { tells, after: at >= 0 ? by({ hurts: w.hurts.slice(at) }, id).length : 0 }; }
test('the tell is the hit: just inside each lightning move\'s damage tell the blow lands; outside every one of them, nothing', () => noRandom(() => {
  for (const id of ['rhBolt', 'rhVolley', 'rhThunder']) { const base = probe(id, null); assert.ok(base.tells?.length, id); const dmg = base.tells.filter((q) => q.sev === 'blow' || q.sev === 'heavy');
    for (const q of dmg) { const p = q.shape === 'circle' ? [q.x + q.r * .5, q.y] : [q.x + Math.cos(q.a) * (q.r + q.r0) / 2, q.y + Math.sin(q.a) * (q.r + q.r0) / 2]; assert.ok(probe(id, () => p).after > 0, `${id}: inside its ${q.kind}`); }
    for (const p of [[3, 3], [27, 3], [4, 27]]) { if (base.tells.some((t) => tellCovers(t, p[0], p[1], .8))) continue; assert.equal(probe(id, () => p).after, 0, `${id}: outside at ${p}`); } }
  // the storm's bolts: each lands only inside its own circle (a stander far from every one of them is never struck)
  const w = world({ player: { x: 15, y: 16 } }), e = rend(w, { moves: ['rhStorm'] }); let moved = false;
  run(w, 4, () => { if (!moved && e.rhFx.marks.some((m) => m.on && m.kind === 'storm')) { w.player.x = 28; w.player.y = 28; moved = true; } });
  assert.ok(moved); assert.equal(by(w, 'rhStorm').length, 0, 'out from under the storm: nothing lands');
}));

// ------------------------------------------------------------------------------------------------ bounded, resumable
test('bounded pools that never grow; a stagger mid-storm takes its unfallen bolts with their marks (no unmarked bolt lands); exact resume: a reload resumes no move, the lightning pools empty', () => noRandom(() => {
  const w = world({ player: { x: 15, y: 17 } }), e = rend(w); const sizes = () => ['marks', 'lava', 'orbs', 'bursts', 'strikes', 'bolts'].map((k) => e.rhFx[k].length).join(',');
  run(w, 1); const s0 = sizes(), seen = new Set(); let most = 0;
  run(w, 80, () => { const r = rendhornRunOf(e); if (r.move) seen.add(r.move); most = Math.max(most, rendhornLive(e, 'bolts')); if (w.player.y > 28 || w.player.y < 3) w.player.y = 17; w.player.x = Math.max(3, Math.min(28, w.player.x)); w.heldId = null; });
  assert.equal(sizes(), s0); assert.deepEqual([e.rhFx.strikes.length, e.rhFx.bolts.length], [E.caps.strikes, E.caps.bolts]); assert.ok(most <= E.caps.bolts);
  assert.ok(LIGHTNING.filter((id) => seen.has(id)).length >= 3, `its lightning in a fight: ${[...seen].join(', ')}`); assert.ok(!seen.has('rhSpiral') && !seen.has('rhBarrage'), 'never the blood-fire');
  // a stagger mid-storm: the move ends; no bolt falls after it
  const w2 = world({ player: { x: 15, y: 16 } }), e2 = rend(w2, { moves: ['rhStorm'] }); let cut = -1;
  run(w2, 4, () => { const r = rendhornRunOf(e2); if (cut < 0 && r.move === 'rhStorm' && r.phase === 'active' && rendhornLive(e2, 'strikes') >= 2) { cut = w2.hurts.length; r.mt = 0; r.phase = 'recover'; } });
  assert.ok(cut >= 0); assert.equal(rendhornLive(e2, 'strikes'), 0, 'its falling bolts went with the move'); assert.equal(e2.rhFx.marks.filter((q) => q.on && q.kind === 'sbolt').length, 0, 'and their marks');
  // a reload
  const r = rendhornRunOf(e); r.move = 'rhStorm'; r.phase = 'active'; e.rhFx.strikes[0].on = true; e.rhFx.bolts[0].on = true; e.rhCall = 1;
  const copy = JSON.parse(JSON.stringify(e)); copy.unknownField = 'kept'; resetRendhornRuntime(copy); rendhornPools(copy);
  assert.equal(rendhornRunOf(copy).move, null); assert.equal(rendhornLive(copy, 'strikes') + rendhornLive(copy, 'bolts'), 0); assert.equal(copy.rhCall, 0); assert.equal(copy.rendEmpowered, true, 'still empowered'); assert.deepEqual(copy.packAttacks, [...E.kit]); assert.equal(copy.unknownField, 'kept');
  // a saved record without the lightning pools gains them, empty
  const old = JSON.parse(JSON.stringify(e)); delete old.rhFx.strikes; delete old.rhFx.bolts; rendhornPools(old); assert.equal(old.rhFx.strikes.length, E.caps.strikes);
}));

// ------------------------------------------------------------------------------------------------ the game: the rise, the Questing Beast's change, the cap
const idle = { state: { x: 0, y: 0 }, consume: () => false, held: () => false, reset() {} };
const DT = 1 / 30;
function step(g, now, seconds) { const n = Math.round(seconds / DT); for (let i = 0; i < n; i++) { now += 1000 * DT; g.player.hp = 1e9; g.update(DT, idle, now); } return now; }
const SEED = 'EMP-0';
function sectionWhere(test_) { for (let ry = 4; ry < 400; ry++) { if (!test_(ry)) continue; const s: any = freshSave(); s.seed = SEED; const g: any = new Game(s, 0); g.rx = 20; g.ry = ry; g.loadArea('overworld', false); if (g.map.settlement || g.map.hamlet || g.map.farDomain) continue; return ry; } throw new Error('no section'); }
function hunt(from, ry, o: any = {}) {
  const s: any = freshSave(); s.seed = SEED; s.level = 30; s.perception.aperture = 1e6; ensureWorldBeasts(s);
  s.questingBeast = { v: 1, cycle: 0, cooldown: 0, active: from === 'questingBeast' ? { rx: 20, ry, tries: 0 } : null, slain: 0, escaped: 0 };
  for (const id of Object.keys(WORLD_BEASTS)) { s.worldBeasts[id].active = null; s.worldBeasts[id].cooldown = 1e9; }
  if (from === REND_KIND) s.worldBeasts[REND_ID].active = { rx: 20, ry, tries: 0, ...(o.empowered ? { empowered: true } : {}) };
  const g: any = new Game(s, 0); g.paused = false; s.session.paused = false; g.rx = 20; g.ry = ry; g.loadArea('overworld', false);
  const e = g.enemies.find((q) => from === 'questingBeast' ? q.questingBeast : q.kind === REND_KIND); g.enemies = g.enemies.filter((q) => q === e); e.aggro = true; const p = g.player; p.x = e.x; p.y = e.y + 2; p.hp = s.maxHp = 1e9; return { g, s, e, p };
}
function halve(g, now, share = .45) { const e = g.enemies.find((q) => !q.dead && (q.questingBeast || q.kind === REND_KIND)); e.hp = Math.floor(e.maxHp * .6); now = step(g, now, DT); e.hp = Math.floor(e.maxHp * share); now = step(g, now, DT * 2); return now; }
const live = (g) => g.enemies.filter((q) => !q.dead && (q.questingBeast || q.kind === REND_KIND));
const RISE = BEAST_SHIFT.time + BEAST_SHIFT.after + .1;

test('an empowered hunt shows the empowered form; her codex keeps that she met it; a plain hunt is the plain form', () => noRandom(() => {
  const ry = sectionWhere(() => true);
  { const { g, s, e } = hunt(REND_KIND, ry, { empowered: true }); assert.ok(!s.codex.rendEmpowered); step(g, 1000, .2); assert.equal(e.rendEmpowered, true); assert.deepEqual(e.packAttacks, [...E.kit]); assert.equal(s.codex.rendEmpowered, true); }
  { const { g, e } = hunt(REND_KIND, ry); step(g, 1000, .2); assert.ok(!e.rendEmpowered); assert.deepEqual(e.packAttacks, [...REND_MOVES]); }
}));

test('the rise: a plain Rendhorn at half whose shift roll missed rises empowered, the same actor, hunt and health; untargetable while it rises, the ring marked; no shift counted; it asks once; a reload keeps it empowered', () => noRandom(() => {
  const ry = sectionWhere((ry) => !beastShiftRolls(SEED, REND_KIND, 0, 20, ry) && rendRises(SEED, 0, 20, ry)), { g, s, e } = hunt(REND_KIND, ry);
  let now = step(g, 1000, .3); e.hp = Math.floor(e.maxHp * .6); now = step(g, now, DT); e.hp = Math.floor(e.maxHp * .45); const hp = e.hp; now = step(g, now, DT);
  assert.ok(live(g)[0] === e, 'the same actor'); assert.ok(e.rendEmpowered && e.beastShift?.rise && e.untargetable, 'it rises, untargetable'); assert.equal(e.hp, hp, 'at the same health');
  assert.ok(e.rhShiftFx.marks.some((q) => q.on && q.kind === 'shift'), 'the ring marked'); assert.ok(e.shiftGhost && !e.shiftGhost.rendEmpowered && !Object.keys(e).includes('shiftGhost'), 'the plain form for the art only, never saved');
  const a = s.worldBeasts[REND_ID].active; assert.deepEqual([a.empowered, a.rose, a.shiftAsked, a.shifts || 0, 'forms' in a], [true, true, true, 0, false]); assert.equal(g.defeatNotice.title, E.text.banner);
  for (const quiet of [false, true]) for (const k of [.1, .5, .9]) { e.beastShift.t = k * BEAST_SHIFT.time; assert.equal(drawBeastShift(rec().c, e, 32, 1000, 0, 0, { reduceMotion: quiet }), true); assert.equal(drawBeastShiftGround(rec().c, e, 32, 1000, { quiet }), true); }
  e.beastShift.t = 0; now = step(g, now, RISE); assert.ok(!e.beastShift && !e.untargetable, 'risen'); now = step(g, now, 4); assert.ok(rendhornRunOf(e).seq > 0, 'it fights');
  e.hp = Math.floor(e.maxHp * .2); now = step(g, now, .3); assert.deepEqual(live(g), [e], 'asked once: nothing more');
  // a reload: the hunt is empowered, so the form is
  const g2: any = new Game(deserializeSave(serializeSave(g.exportSnapshot(now))), now + 100); g2.paused = false; g2.save.session.paused = false; g2.rx = 20; g2.ry = ry; g2.loadArea('overworld', false);
  let n2 = now + 100; for (let i = 0; i < 5; i++) { n2 += 33; g2.player.hp = 1e9; g2.update(DT, idle, n2); } const r2 = live(g2)[0]; assert.ok(r2?.rendEmpowered, 'empowered after a reload'); assert.equal(g2.save.worldBeasts[REND_ID].active.empowered, true);
  // its kill: one, the Rendhorn's
  const kills = researchKills(s, REND_KIND); e.hp = 0; e.dead = true; g.defeatEnemy(e); assert.equal(s.worldBeasts[REND_ID].slain, 1); assert.equal(researchKills(s, REND_KIND), kills + 1, 'the codex kill is the Rendhorn\'s');
}));

test('the Questing Beast\'s change: its shift roll, then a second roll makes the Rendhorn it becomes the empowered one; the same shift (the count, forms, full health); the cap of two holds; one kill, the form that falls', () => noRandom(() => {
  const ry = sectionWhere((ry) => beastShiftRolls(SEED, 'questingBeast', 0, 20, ry) && rendShiftEmpowered(SEED, 0, 20, ry) && beastShiftRolls(SEED, REND_KIND, 0, 20, ry, 1)), { g, s } = hunt('questingBeast', ry);
  let now = halve(g, 1000); const r = live(g)[0]; assert.equal(r.kind, REND_KIND); assert.ok(r.rendEmpowered, 'the empowered Rendhorn'); assert.equal(r.hp, r.maxHp);
  const a = s.worldBeasts[REND_ID].active; assert.deepEqual([a.shifts, a.empowered, a.forms, a.formsEmpowered], [1, true, ['questingBeast', REND_KIND], [false, true]]);
  now = step(g, now, RISE); now = halve(g, now); const q = live(g)[0]; assert.ok(q.questingBeast, 'back to the Questing Beast (its second shift)'); assert.equal(s.questingBeast.active.shifts, 2); assert.deepEqual(s.questingBeast.active.formsEmpowered, [false, true, false]);
  now = step(g, now, RISE); q.hp = Math.floor(q.maxHp * .3); now = step(g, now, .3); assert.deepEqual(live(g), [q], 'never a third');
  // a plain Rendhorn past the cap never rises either
  const ry2 = sectionWhere((ry) => beastShiftRolls(SEED, REND_KIND, 0, 20, ry) && beastShiftRolls(SEED, 'questingBeast', 0, 20, ry, 1) && !rendShiftEmpowered(SEED, 1, 20, ry, 2));
  const H = hunt(REND_KIND, ry2); let n = step(H.g, 1000, .2); n = halve(H.g, n); n = step(H.g, n, RISE); n = halve(H.g, n); const last = live(H.g)[0]; assert.equal(last.kind, REND_KIND); assert.equal(H.s.worldBeasts[REND_ID].active.shifts, 2);
  n = step(H.g, n, RISE); last.hp = Math.floor(last.maxHp * .3); n = step(H.g, n, .3); assert.ok(!last.rendEmpowered && !last.beastShift, 'past the cap nothing asks: no rise');
}));

test('identity: the Shatterstar is earned by Rendhorn, Questing Beast, Rendhorn whichever Rendhorn was empowered; the lore gate opens; the Bestiary note once met; the ally stays plain', () => {
  const s: any = freshSave(); s.seed = 'EMP-ID'; ensureWorldBeasts(s); s.worldBeasts[REND_ID].cycle = 1; s.worldBeasts[REND_ID].active = { rx: 3, ry: 4, tries: 0, shifted: 'questingBeast', shifts: 2, forms: [REND_KIND, 'questingBeast', REND_KIND], formsEmpowered: [true, false, true], empowered: true };
  const e: any = { kind: REND_KIND, worldBeast: REND_ID, id: `world-beast:${REND_ID}:1`, rendEmpowered: true }; assert.equal(rendCallEarned(s, e), true, 'the Shatterstar');
  assert.deepEqual(beastShiftVariants(s.worldBeasts[REND_ID].active, s.worldBeasts[REND_ID].active.forms), [true, false, true]); assert.deepEqual(beastShiftVariants({ empowered: true }, [REND_KIND]), [true]); assert.deepEqual(beastShiftVariants({ formsEmpowered: [true, true] }, [REND_KIND, 'questingBeast']), [false, false], 'an inconsistent record read back');
  assert.equal(LORE_GATES.rendhorn.deepest({ codex: { shiftFelled: true } }), true);
  const tier = (codex) => bestiaryLoreTiers(REND_KIND, 0, false, { gated: { codex } })[0].text; assert.ok(!tier({}).includes(REND_LORE.empowered)); assert.ok(tier({ rendEmpowered: true }).endsWith(REND_LORE.empowered)); assert.ok(!/damn|hell|bastard/i.test(REND_LORE.empowered));
  const ally: any = { kind: REND_KIND, rendAlly: true }; empowerRendhorn(ally); assert.ok(!ally.rendEmpowered, 'the ally is never empowered');
  const w = world(), A: any = beast(w, REND_KIND, { id: 'ally' }); A.rendAlly = true; A.rendEmpowered = true; rendhornRunOf(A).gap = 0; run(w, 8); assert.ok(!LIGHTNING.some((id) => by(w, id).length), 'an ally uses the plain kit');
});

// ------------------------------------------------------------------------------------------------ the art, both views, reduced motion
test('the art: the empowered figure in the Questing Beast\'s skin, every pose and facing; lightning on the ground in red and black with one short flash; Close View\'s floor its discharge; reduced motion still and flash-free', () => {
  const fills = (e) => { const R = rec(); drawRendhorn(R.c, e, 32, 1000); return R.ops.filter((o) => o.startsWith('fillStyle=') || o.startsWith('strokeStyle=')).join(' '); };
  const base = (o = {}) => { const e: any = { kind: REND_KIND, id: 'R', x: 10, y: 10, hp: 1, maxHp: 1, ...rendhornPoseDefaults(), rhYaw: 1.2, ...o }; rendhornPools(e); return e; };
  const emp = fills(base({ rendEmpowered: true })), plain = fills(base());
  assert.ok(emp.includes(REND_INK_EMPOWERED.fur.base) && emp.includes(REND_INK_EMPOWERED.vein) && !emp.includes(REND_INK.fur.base), 'the Questing Beast\'s skin and its veins'); assert.ok(plain.includes(REND_INK.fur.base) && !plain.includes(REND_INK_EMPOWERED.vein), 'the plain form unchanged');
  for (const p of [{}, { rhCall: 1 }, { rhCharge: 1, rhSwing: -1, rhMove: 'rhThunder' }, { rhCall: .5, rhWings: .8 }]) for (let a = 0; a < 8; a++) assert.equal(drawRendhorn(rec().c, base({ rendEmpowered: true, rhYaw: a * Math.PI / 4, ...p }), 32, 1000), true);
  const quietFig = (now) => { const R = rec(); drawRendhorn(R.c, base({ rendEmpowered: true, rhCall: 1, rhCharge: 1 }), 32, now, 0, 0, { reduceMotion: true }); return R.ops.join(';'); }; assert.equal(quietFig(1000), quietFig(4321), 'reduced motion: the crackle holds still');
  // the ground: bolts, their wash and scorch
  const ground = (t, o) => { const e = base({ rendEmpowered: true }); Object.assign(e.rhFx.bolts[0], { on: true, x: 10, y: 12, t, life: E.look.scorch, seed: 7, kind: 0 }); Object.assign(e.rhFx.bolts[1], { on: true, x: 12, y: 12, t, life: E.look.scorch, seed: 9, kind: 1 }); const R = rec(); drawRendhornGround(R.c, e, 32, 1000 + t * 1000, o); return R.ops; };
  const lit = ground(.02, {}); assert.ok(lit.includes(`fillStyle=${REND_BOLT_LOOK.wash}`) && lit.includes(`strokeStyle=${REND_BOLT_LOOK.body}`) && lit.includes(`strokeStyle=${REND_BOLT_LOOK.edge}`), 'a red edge, its one bright core, and a flash'); // house-style pass (2027-01-02): two colours a bolt, no third pass
  assert.ok(!ground((REND_BOLT_LOOK.washMs + 20) / 1000, {}).includes(`fillStyle=${REND_BOLT_LOOK.wash}`), 'the flash is short'); assert.ok(REND_BOLT_LOOK.washPeak < FLASH_LIMITS.peak && REND_BOLT_LOOK.washMs <= FLASH_LIMITS.ms, 'inside FLASH_LIMITS');
  const q1 = ground(.02, { quiet: true }), q2 = ground(.2, { quiet: true }); assert.ok(!q1.includes(`fillStyle=${REND_BOLT_LOOK.wash}`), 'reduced motion: no flash'); assert.ok(q1.includes(`strokeStyle=${REND_BOLT_LOOK.body}`), 'reduced motion: the bolt shown');
  assert.deepEqual(q1.filter((o) => o.startsWith('lineTo')), q2.filter((o) => o.startsWith('lineTo')), 'reduced motion: its shape held still'); assert.ok(ground(E.look.quietLife - .05, { quiet: true }).includes(`strokeStyle=${REND_BOLT_LOOK.body}`) && !ground(E.look.quietLife + .05, { quiet: true }).includes(`strokeStyle=${REND_BOLT_LOOK.body}`), 'shown briefly');
  const cap = ground(.05, { capture: true }); assert.ok(cap.includes(`strokeStyle=${REND_BOLT_LOOK.body}`), 'Close View\'s floor: its discharge');
});

// ------------------------------------------------------------------------------------------------ power: a stand-and-swing duel, early to endgame
// As tests/rendhorn.test.ts: a Wayfarer swings her weapon alone, never dodging, healed each frame; the empowered Rendhorn against the plain
// one (the same vitals: so about the same time), its lightning no heavier than the plain one's heaviest big blow.
const STAGE = { 20: [10, 12, 10, 400], 110: [25, 30, 30, 3255], 460: [60, 69, 69, 39652], 900: [100, 109, 100, 39652] };
function wayfarer(points) { const [level, power, arm, aperture] = STAGE[points], s: any = freshSave(); s.seed = `EMP-DUEL-${points}`; s.level = level; s.perception.aperture = aperture;
  const D = Math.round(points * .7), V = Math.round(points * .3), R = points - D - V; s.stats = { Might: 1, Finesse: 1, Focus: 1 + D, Vigor: 1 + V, Resolve: 1 + R };
  s.equipment.primary = { id: 'salvage-blade', name: 'Salvage Blade', slot: 'primary', property: 'steady', power, basePower: power, upgradeRank: 0, affixes: [] }; s.equipment.armor = { ...s.equipment.armor, power: arm }; s.maxHp = s.hp = characterStats(s).maxHp; return s; }
function duel(points, ring, empowered, max = 240) {
  const s = wayfarer(points), g: any = new Game(s, 0); g.paused = false; s.session.paused = false;
  for (let dy = 0; dy < 40; dy++) { g.rx = ring; g.ry = dy; g.loadArea('overworld', false); if (!g.map.settlement && !g.map.hamlet && !g.map.farDomain) break; }
  for (const t of g.map.tiles) { t.blocked = false; t.environment = false; t.structure = null; t.elev = 0; t.kind = 'yardGrass'; t.pit = false; t.water = false; t.hazard = false; }
  g.map.objects = []; g.enemies = []; g.projectiles = []; g.stalkerBarred = () => false; const p = g.player; p.x = 10; p.y = 18;
  s.worldBeasts[REND_ID].active = null; // no hunt of its own here (a claimed hunt's roll would decide its form): the duel's flag alone
  const c: any = createCombatant(REND_KIND, 18, 12, true, []); c.id = 'world-beast:rendhorn:0'; tuneWorldBeast(c, s, REND_ID, characterStats(s)); regionalScale(c, regionalThreat(g.rx, g.ry)); if (empowered) empowerRendhorn(c);
  const r = beastThreatReference(statPointTotal(s)); c.maxHp = c.hp = Math.round(c.maxHp * r.hit / r.strike); c.aggro = true; g.enemies.push(c);
  let now = 1000, t = 0; const maxHp = s.maxHp, dt = 1 / 30, ph = g.packHurt.bind(g), blow: any = {};
  g.packHurt = (src, a, o, n) => { const before = p.hp, res = ph(src, a, o, n), lost = Math.max(0, before - p.hp); if (lost > 0) blow[o?.source] = Math.max(blow[o?.source] || 0, lost / maxHp); return res; };
  for (; t < max && !c.dead && c.hp > 0; t += dt) { now += 1000 * dt; p.hp = 1e9; p.stunnedUntil = 0;
    const dx = c.x - p.x, dy = c.y - p.y, d = Math.hypot(dx, dy) || 1; p.facing = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'); s.lastAim = { x: dx / d, y: dy / d };
    g.update(dt, { state: d > 1.8 ? { x: dx / d, y: dy / d } : { x: 0, y: 0 }, consume: (k) => k === 'attack', held: () => false, reset() {} }, now); s.rot = 0; p.x = Math.max(3, Math.min(28, p.x)); p.y = Math.max(3, Math.min(28, p.y)); }
  return { t, dead: c.dead || c.hp <= 0, blow, hp: c.maxHp, damage: c.damage };
}
for (const [points, ring, stage] of [[20, 12, 'early'], [110, 60, 'mid'], [460, 150, 'late'], [900, 190, 'endgame']] as any) {
  test(`power, ${stage} (statPoints ${points}, ring ${ring}): the empowered Rendhorn has the plain one's vitals and about its fight; its lightning no heavier than the plain one's heaviest; never a kill from full health`, { timeout: 300000 }, () => {
    const Em = duel(points, ring, true), P = duel(points, ring, false); const fmt = (R) => Object.entries(R.blow).map(([k, v]: any) => `${k} ${(v * 100).toFixed(0)}%`).join(', ');
    console.log(`  empowered ${stage} ${points}/${ring}: health ${Em.hp} (plain ${P.hp}); ${Em.t.toFixed(1)} s (${fmt(Em)}); plain ${P.t.toFixed(1)} s (${fmt(P)})`);
    assert.ok(Em.dead && P.dead); assert.equal(Em.hp, P.hp, 'the same health'); assert.equal(Em.damage, P.damage, 'the same blow'); assert.ok(Em.t >= P.t * .6 && Em.t <= P.t * 1.4, `about the same fight: ${Em.t.toFixed(1)} s against ${P.t.toFixed(1)} s`);
    const heaviest = Math.max(...['rhCleave', 'rhOverhead', 'rhFlight', 'rhPounce', 'rhBarrage'].map((k) => P.blow[k] || 0), (REND_ATTACKS.rhOverhead.damage / REND_ATTACKS.rhRake.damage) * (P.blow.rhRake || 0));
    for (const id of LIGHTNING) if (Em.blow[id]) assert.ok(Em.blow[id] <= heaviest * 1.05 + 1e-9 && Em.blow[id] < .85, `${id} ${(Em.blow[id] * 100).toFixed(0)}% against the plain one's heaviest ${(heaviest * 100).toFixed(0)}%`);
    assert.ok(LIGHTNING.some((id) => Em.blow[id] > 0), 'its lightning landed'); assert.ok(!LIGHTNING.some((id) => P.blow[id] > 0), 'the plain one has none');
  });
}
void hashSeed; void tuneQuestingBeast; void REND; void REND_PROFILE;
