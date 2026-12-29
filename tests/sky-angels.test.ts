// The Skylands' angels (Tim, 2026-12-26: "cherub-type and seraphim-type angels... six eyes, six wings, the heads of different beasts...
// majestic and terrifying at the same time. Let's add some of those in the Skylands"): the Sixfold Herald, the Fourfaced Warden and the
// Vigil Wheel (sky-angels.ts). A Skyland run whose history carries SKY_ANGELS' pin takes them; every other run regenerates exactly as it
// always did. Each move works and is bounded; a reload resumes no move; both views draw finite numbers; the Close View bodies fit the
// budget; and against par mid and late builds they fall in a few hits more than the sky's other foes, never in one blow of theirs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { freshSave } from '../src/types.ts';
import { Game, characterStats, skyRoundSpawns } from '../src/game.ts';
import { serializeSave, deserializeSave } from '../src/persistence.ts';
import { skylandSection, rollSkylandMode, ensureSkylands, skylandPlan, skylandWave, SKY_BASE, SKY_MODES, SKY_GRAND, SKY_ANGELS as SKY_ROSTER, skyIslesOf } from '../src/skylands.ts';
import { SKY_ANGELS, ANGEL_ATTACKS, SKY_HOST_KINDS as ANGEL_KINDS, ANGEL_MOVES, ANGEL_ROSTER, angelPlan, angelPinned, angelLeadRound, angelOpen, leadKindOf, rosterKinds, stampSkyAngels } from '../src/sky-angels.ts';
import { HOST_CV, HOST_CV_KINDS, hostMesh, createHostTrack, sampleHost } from '../src/close-view-beast-host.ts';
import { CLOSE_VIEW_BEASTS, SKY_HOST_SLOT } from '../src/close-view-beasts.ts';
import { MONSTER_PACK, ATTACK_MODULES, PACK_EFFECT_CAP, updatePackMonster, tickPackEffects, addPackEffect, resetPackRuntime } from '../src/monster-pack.ts';
import { createCombatant } from '../src/combat.ts';
import { drawPackMonster, drawPackTelegraphs, drawPackEffects } from '../src/monster-render.ts';
import { ANGEL_SPRITE, angelEyeCount } from '../src/sky-angel-render.ts';
import { CLOSE_VIEW_ANGEL_KINDS, angelModelTriangles, ANGEL_BODY_BUDGET } from '../src/close-view-angel-models.ts';
import { writeCloseViewModel, modelTriangleCount, modelSupportsAttachments, creaturePoseFamily, MODEL_MAX_VERTICES, MODEL_FLOATS } from '../src/close-view-models.ts';
import { PACK_ACTION_FAMILIES, actorProfile } from '../src/actor-presentation.ts';
import { BESTIARY_LORE } from '../src/bestiary-lore.ts';
import { LETHAL_KINDS } from '../src/landscape.ts';
import { beastThreatReference, statPointTotal } from '../src/stages.ts';

// ------------------------------------------------------------------------------------------------ the fixture: a Skyland, pinned
const SEED = 'VISCERA';
let stairAt: any = null;
const stair = () => { for (let r = 6; r < 60 && !stairAt; r++) for (let x = -r; x <= r && !stairAt; x++) { const y = r - Math.abs(x); if (!skylandSection(SEED, x, y, 2)) continue; const s = freshSave(); s.seed = SEED; const g: any = new Game(s, 0); g.rx = x; g.ry = y; g.loadArea('overworld'); const st = g.map.objects.find((o: any) => o.kind === 'skyStair'); if (st && !st.skyAnnex) stairAt = [x, y]; } return stairAt; };
// Climb a Skyland of `mode` with save `s` (a fresh one by default): a run begun today, on the grand islands (`:v3`), where the angels come.
function climb(mode: string, { s = null as any, level = 20 } = {}) {
  const [rx, ry] = stair(); if (!s) { s = freshSave(); s.seed = SEED; s.level = level; } const k = ensureSkylands(s);
  let run = k.runs + 1; while (rollSkylandMode(SEED, { rx, ry }, run) !== mode) run++; k.runs = run - 1;
  const g: any = new Game(s, 0); g.rx = rx; g.ry = ry; g.loadArea('overworld'); const st = g.map.objects.find((o: any) => o.kind === 'skyStair');
  g.player.x = st.x; g.player.y = st.y; if (st.disc) g.skyLevel = st.elev; assert.ok(g.interact('ascend:0', st.id).ok, 'the climb');
  return { g, s };
}
const idle = { state: { x: 0, y: 0 }, consume: () => false, held: () => false };
// On to the first round with an angel standing in it.
function toAngels(g: any, s: any) { let t = 1000; g.player.invulnerableUntil = 1e15; const live = () => g.enemies.filter((e: any) => !e.dead && ANGEL_KINDS.includes(e.kind));
  for (let k = 0; k < 6 && !live().length; k++) { for (const e of g.enemies) { e.hp = 0; e.dead = true; g.defeatEnemy(e); } for (let i = 0; i < 60; i++) { t += 50; g.update(.05, idle, t); } }
  assert.ok(live().length && !s.consequences.dungeons[g.areaId()].resolved, 'a round with angels'); return t; }
// Every round of the run: its foes as they stand, then all struck down and the next round let in.
function rounds(g: any, s: any) { let t = 1000; g.player.invulnerableUntil = 1e15; const id = g.areaId(), out: any[] = []; for (let k = 0; k < 14 && !s.consequences.dungeons[id]?.resolved; k++) { const live = g.enemies.filter((e: any) => !e.dead); if (live.length) out.push(live.map((e: any) => ({ id: e.id, kind: e.kind, x: e.x, y: e.y, role: e.skyRole, boss: !!e.boss, hp: e.maxHp, damage: e.damage, lead: !!e.skyAngelLead }))); for (const e of g.enemies) { e.hp = 0; e.dead = true; g.defeatEnemy(e); } for (let i = 0; i < 60; i++) { t += 50; g.update(.05, idle, t); } } return out; }

// ------------------------------------------------------------------------------------------------ spawn and pin
test('spawn and pin: a run begun today (`:v3`) takes the host (four in six of its winged; one lead, the Vigil Wheel or the Cloudbearer, on a perch), hashed, on open safe ground', () => {
  for (const mode of ['cloud', 'gauntlet', 'rush']) {
    const { g, s } = climb(mode), id = g.areaId(), plan = g.map.skyPlan;
    assert.ok(angelPinned(id) && skyIslesOf(id) >= SKY_GRAND.version, `${mode}: a grand-islands run`);
    assert.equal(plan.filter((w: any) => w.lead).length, 1, `${mode}: one Wheel a run`); assert.equal(plan.findIndex((w: any) => w.lead), angelLeadRound(plan.length));
    for (const w of plan) { assert.ok(w.count + (w.lead ? 1 : 0) <= SKY_ANGELS.maxRound, 'no round past the cap'); if (!w.boss && !w.echoes?.length) assert.deepEqual(w.kinds, [...SKY_MODES.winged, ...ANGEL_ROSTER.flatMap((a: any) => Array(a.weight).fill(a.kind))], 'the roster: three in five winged'); }
    // the islands as laid, and what the arrival point reaches on foot
    const W = g.map.width, tile = (x: number, y: number) => g.map.tiles[y * W + x], seen = new Set([`${Math.round(g.player.x)},${Math.round(g.player.y)}`]), q = [[Math.round(g.player.x), Math.round(g.player.y)]];
    while (q.length) { const [x, y] = q.pop() as any; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const t = tile(x + dx, y + dy), k = `${x + dx},${y + dy}`; if (t && !t.blocked && !LETHAL_KINDS.has(t.kind) && !seen.has(k)) { seen.add(k); q.push([x + dx, y + dy]); } } }
    // where every round is laid (the spawns as made, before anyone moves)
    const laid = plan.flatMap((_: any, w: number) => g.map.skyIsles ? skyRoundSpawns(g.map, id, w, g.map.skyBoss) : skylandWave(id, w, g.map.skyOpen, g.map.objective || { x: 18, y: 11 }, g.map.skyBoss, plan, g.map.objects));
    for (const e of laid.filter((q: any) => ANGEL_KINDS.includes(q.kind))) { const t = tile(Math.round(e.x), Math.round(e.y)); assert.ok(t && !t.blocked && !LETHAL_KINDS.has(t.kind) && !t.doorway && !t.stairs, `${e.id} laid on open safe ground`); assert.ok(seen.has(`${Math.round(e.x)},${Math.round(e.y)}`), `${e.id} reachable`);
      if (!e.perched) for (const o of g.map.objects) assert.ok(!(Math.abs(o.x - e.x) < SKY_ANGELS.clear && Math.abs(o.y - e.y) < SKY_ANGELS.clear), `${e.id} clear of ${o.kind}`); }
    const all = rounds(g, s).flat(), angels = all.filter((e: any) => ANGEL_KINDS.includes(e.kind));
    assert.ok(angels.length >= (mode === 'rush' ? 1 : 2), `${mode}: ${angels.length} angels`); // a Divine Challenge has no winged round: its lead
    assert.equal(all.filter((e: any) => e.lead).length, 1, 'the lead comes once');
    const wheel = all.find((e: any) => e.lead); assert.equal(wheel.kind, leadKindOf(id)); assert.ok(SKY_ANGELS.lead.kinds.includes(wheel.kind)); assert.equal(wheel.role, 'keeper'); assert.ok(wheel.boss);
    const ll = laid.find((q: any) => q.skyAngelLead); assert.ok(ll && ll.perched, `${mode}: the lead stands on one of the island's perches`);
    // the same run laid twice is the same
    const again = climb(mode), b = rounds(again.g, again.s).flat(); assert.deepEqual(b.map((e: any) => [e.kind, e.x, e.y]), all.map((e: any) => [e.kind, e.x, e.y]), `${mode}: hashed`);
  }
  // they can move: a winged angel flies off its spot toward her
  const { g, s } = climb('cloud'), t0 = toAngels(g, s), a = g.enemies.find((e: any) => !e.dead && ANGEL_KINDS.includes(e.kind)); const x0 = a.x, y0 = a.y; g.player.x = a.x + 6; g.player.y = a.y;
  for (let i = 0; i < 60; i++) g.update(1 / 30, idle, t0 + 2000 + i * 33); assert.ok(Math.hypot(a.x - x0, a.y - y0) > .2, 'it moves');
});

test('old Skylands unchanged: every run named before (`:v2`, the single arena, the annex) plans and spawns byte for byte as before; saves unchanged', () => {
  // the plans and every round's spawns of 48 runs over every mode, islands or not, three Ascensions, with and without a pact (hashed on
  // origin/main before the angels: the same code path with no pin must give the same bytes)
  const s: any = freshSave(); s.seed = 'ANGELGOLD'; s.worldBeasts = { tremorWorm: { slain: 1 }, morphingBlob: { slain: 1 }, lightningGiant: { slain: 2 } };
  const open: any[] = []; for (let y = 2; y < 30; y++) for (let x = 2; x < 34; x++) if ((x * 7 + y * 3) % 5) open.push({ x, y });
  const out: string[] = [], ids: string[] = [];
  for (const mode of ['rush', 'cloud', 'gauntlet', 'annexa', 'annexb', 'annexc']) for (const v of ['', ':v2']) for (const t of [0, 3, 7]) for (const r of [1, 2, 9, 40]) {
    const id = `skyland:ANGELGOLD:${r},${-r}:m${mode}${mode.startsWith('annex') ? '' : v}:t${t}:r${r}`; ids.push(id);
    s.consequences.dungeons[id] = { visits: 1, skyWave: 0 };
    const plan = skylandPlan(id, s, 'hollowMarshal', r % 2 ? { might: 1, round: 1 } : null); out.push(JSON.stringify(plan));
    for (let w = 0; w < plan.length; w++) out.push(JSON.stringify(skylandWave(id, w, open, { x: 16, y: 12 }, 'hollowMarshal', plan)));
  }
  assert.equal(out.length, 672); assert.equal(createHash('sha256').update(out.join('\n')).digest('hex'), '9e439cb09aefd0c469bb1f748463a5b751ae1f322154feb00d3a8885599b9c6e');
  // the same runs named on the grand islands take the angels, the same way every time
  for (const id of ids.slice(0, 12).filter((q) => q.includes(':v2'))) { const v3 = id.replace(':v2:', ':v3:'), before = JSON.stringify(skylandPlan(id, s)), a = JSON.stringify(skylandPlan(v3, s)); assert.notEqual(a, before); assert.equal(JSON.stringify(skylandPlan(v3, s)), a); assert.ok(!angelPinned(id) && angelPinned(v3)); }
  assert.deepEqual(SKY_ROSTER.roster.map((r: any) => r.kind), ANGEL_ROSTER.map((r: any) => r.kind), 'the Skylands\' roster carries the Herald and the Warden');
  assert.equal(angelPlan(null, 'x', s), null); assert.deepEqual(angelOpen([{ x: 1, y: 1 }], [{ x: 1, y: 1 }]), [{ x: 1, y: 1 }], 'never leaves a round no ground');
  // saves: nothing new is stored (the run's name is its pin); a save and reload keeps the run and unknown fields (schema 14)
  const { s: s3, g: g3 } = climb('cloud'); s3.futureField = { keep: 1 }; const back = deserializeSave(serializeSave(s3));
  assert.equal(back.session.activeDungeonId, g3.areaId()); assert.ok(angelPinned(back.session.activeDungeonId)); assert.deepEqual(back.futureField, { keep: 1 }); assert.ok(!('skyAngels' in back.consequences.dungeons[g3.areaId()]));
});

// ------------------------------------------------------------------------------------------------ each move
function moveWorld(e: any, player: any) {
  const fx: any[] = [], log = { hurt: [] as any[], slow: 0 };
  const w: any = { player, enemies: [e], dt: 1 / 30, now: 0, area: 'dungeon', effects: () => fx,
    addEffect: (f: any) => addPackEffect(fx, f, w.now), hurt: (src: any, n: number, o: any) => { log.hurt.push({ n, source: o?.source, jumpable: !!o?.jumpable, src }); return true; }, slow: () => { log.slow++; },
    move: (q: any, dx: number, dy: number) => { q.x += dx; q.y += dy; return true; }, los: () => true, open: () => true, tileOpen: () => true };
  return { w, fx, log };
}
const SOURCES: any = { heraldLance: ['heraldLance'], lanceHalo: ['lanceHalo'], kindlingRing: ['kindlingRing'], cleansingFire: ['cleansingFire'] };
const MIXED = new Set(['votaryArms']); // its hands take turns: a blade, a shaft, a lotus of fire (jumped), a noose (it slows)
function runMove(kind: string, id: string, frames = 300, { stay = true, spam = false } = {}) {
  const e: any = createCombatant(kind, 10, 10, kind === 'vigilWheel'); e.id = `${kind}:${id}`; e.packAttacks = [id]; e.packBossAttacks = []; e.aggro = true;
  const A = ANGEL_ATTACKS[id], d = Math.max(A.range[0] + .2, Math.min(A.range[1] - .5, 2)), player = { x: 10 + d, y: 10 }, { w, fx, log } = moveWorld(e, player);
  let started = 0, maxLances = 0, maxRings = 0, maxFx = 0, finite = true;
  for (let i = 0; i < frames; i++) { w.now = i * 33; const ex = e.x, ey = e.y; if (spam) { e.pack && (e.pack.cd = {}); if (e.pack) e.pack.gap = 0; }
    updatePackMonster(e, w); if (stay && id !== 'wheelCharge' && id !== 'tuskCharge') { e.x = ex; e.y = ey; }
    const kept = tickPackEffects(fx, w); fx.length = 0; fx.push(...kept);
    if (e.pack?.attack === id && e.pack.phase === 'windup' && e.pack.t > (A.windup || .5) - .05) started++;
    maxLances = Math.max(maxLances, fx.filter((f) => f.kind === 'angelLance').length); maxRings = Math.max(maxRings, fx.filter((f) => f.kind === 'angelRing').length); maxFx = Math.max(maxFx, fx.length);
    for (const f of fx) if (![f.x, f.y, f.life ?? 0, f.radius ?? 0].every(Number.isFinite)) finite = false;
    if (![e.x, e.y, e.angelLookX, e.angelLookY].every(Number.isFinite)) finite = false; }
  return { e, log, started, maxLances, maxRings, maxFx, finite };
}
test('each move works: telegraphed, it lands on her standing in it, from its own source, and slows where it says so', () => {
  const own: any = {}; for (const k of ANGEL_KINDS) for (const id of [...MONSTER_PACK[k].attacks, ...MONSTER_PACK[k].bossAttacks]) (own[id] ||= k);
  assert.deepEqual(Object.keys(own).sort(), [...ANGEL_MOVES].sort(), 'every move belongs to an angel');
  for (const id of ANGEL_MOVES) {
    const kind = own[id], A = ANGEL_ATTACKS[id], r = runMove(kind, id);
    assert.ok(ATTACK_MODULES[id] === A, `${id} in the pack's modules`); assert.ok(A.windup >= .5, `${id}: a tell`); assert.ok(PACK_ACTION_FAMILIES[id], `${id}: a Close View action family`);
    assert.ok(r.started > 0, `${id} begins`); assert.ok(r.log.hurt.length > 0, `${id} lands`); assert.ok(r.finite, `${id}: finite`);
    for (const h of r.log.hurt) { assert.ok((SOURCES[id] || [id]).includes(h.source), `${id}: source ${h.source}`); assert.ok(h.n >= 1 && Number.isFinite(h.n)); }
    if (MIXED.has(id)) continue;
    if (A.jumpable) assert.ok(r.log.hurt.every((h) => h.jumpable), `${id}: a ring can be jumped`); else assert.ok(r.log.hurt.every((h) => !h.jumpable), `${id}: not a jump`);
    if (A.tags.includes('control')) assert.ok(r.log.slow > 0, `${id} slows`); else assert.equal(r.log.slow, 0, `${id} does not slow`);
  }
  // a Light Lance flies down the lane marked at its windup: step out of the lane and it misses; a ring outside its reach misses too
  for (const [kind, id, away, x0] of [['sixfoldHerald', 'heraldLance', { x: 13, y: 13 }, 13], ['sixfoldHerald', 'kindlingRing', { x: 10, y: 16 }, 12]] as any) {
    const e: any = createCombatant(kind, 10, 10); e.id = `dodge:${id}`; e.packAttacks = [id]; e.aggro = true;
    const player = { x: x0, y: 10 }, { w, fx, log } = moveWorld(e, player); let moved = false;
    for (let i = 0; i < 120; i++) { w.now = i * 33; updatePackMonster(e, w); e.x = 10; e.y = 10; if (!moved && e.pack?.attack === id) { moved = true; Object.assign(player, away); } const kept = tickPackEffects(fx, w); fx.length = 0; fx.push(...kept); if (moved && !e.pack?.attack) break; }
    assert.ok(moved, `${id} began`); assert.equal(log.hurt.length, 0, `${id}: out of its reach, nothing lands`);
  }
  // the Wheel's boss moves open only as it is hurt (the pack's boss phases)
  const wh: any = createCombatant('vigilWheel', 0, 0, true); assert.deepEqual(wh.packBossAttacks, MONSTER_PACK.vigilWheel.bossAttacks);
});

test('bounded: lances and rings an angel may have up are capped, inside the shared effect budget, however fast it casts', () => {
  for (const [kind, id] of [['vigilWheel', 'lanceHalo'], ['sixfoldHerald', 'heraldLance'], ['vigilWheel', 'cleansingFire'], ['sixfoldHerald', 'kindlingRing']]) {
    const r = runMove(kind, id, 600, { spam: true });
    assert.ok(r.maxLances <= SKY_ANGELS.caps.lances, `${id}: ${r.maxLances} lances`); assert.ok(r.maxRings <= SKY_ANGELS.caps.rings, `${id}: ${r.maxRings} rings`); assert.ok(r.maxFx <= PACK_EFFECT_CAP);
  }
  const halo = runMove('vigilWheel', 'lanceHalo', 600, { spam: true }); assert.ok(halo.maxLances >= SKY_ANGELS.moves.halo.lances, `a halo's lances fly (${halo.maxLances})`);
  for (const f of Object.values(SKY_ANGELS.moves.lance)) assert.ok(Number.isFinite(f));
  assert.ok(SKY_ANGELS.moves.lance.life * SKY_ANGELS.moves.lance.speed <= 14, 'a lance flies a bounded way');
});

// ------------------------------------------------------------------------------------------------ exact resume
test('exact resume mid-move: health, cooldowns and the pin kept; the move, its marks and its lances are not resumed; it fights on', () => {
  const { g, s } = climb('cloud'), p = g.player; p.invulnerableUntil = 1e15; g.paused = false; s.session.paused = false;
  const live = () => g.enemies.filter((e: any) => !e.dead && ANGEL_KINDS.includes(e.kind));
  let mid: any = null, t = toAngels(g, s);
  for (let i = 0; i < 900 && !mid; i++) { const a = live()[0]; p.x = a.x + 2.2; p.y = a.y; t += 33; g.update(1 / 30, idle, t); mid = live().find((e: any) => e.pack?.attack && e.pack.phase !== 'recover'); }
  assert.ok(mid, 'an angel mid-move'); const id = mid.pack.attack, cd = { ...mid.pack.cd }; mid.hp = Math.round(mid.maxHp * .6);
  g.snapshotArea(false); const r: any = new Game(deserializeSave(serializeSave(g.exportSnapshot(t))), t + 500), back = r.enemies.find((q: any) => q.id === mid.id);
  assert.ok(back, 'it is there again'); assert.equal(back.hp, mid.hp); assert.equal(back.kind, mid.kind); assert.equal(back.pack.attack, null, `${id} not resumed`); assert.equal(back.pack.tele, null);
  assert.ok((back.pack.cd[id] ?? 0) > 0 && back.pack.cd[id] <= cd[id] + 1e-9, 'its cooldown kept'); assert.equal(back.angelLookX, 0); assert.equal(back.angelLookY, 1);
  assert.ok(!(r.packEffects || []).some((f: any) => f.kind === 'angelLance' || f.kind === 'angelRing'), 'no lance or ring comes back');
  assert.ok(angelPinned(r.areaId()), 'the same run');
  // and it fights on, all finite
  let again = false; const rp = r.player; rp.invulnerableUntil = 1e15; r.paused = false; r.save.session.paused = false;
  for (let i = 0; i < 300; i++) { rp.x = back.x + 2.2; rp.y = back.y; r.update(1 / 30, idle, t + 600 + i * 33); if (back.pack?.attack) again = true; assert.ok([back.x, back.y, back.hp].every(Number.isFinite)); }
  assert.ok(again, 'it attacks again');
  // resetPackRuntime by itself: what the art reads starts afresh
  const e: any = createCombatant('fourfacedWarden', 1, 1); e.angelLookX = .5; e.pack.attack = 'eyeBeam'; e.pack.phase = 'active'; resetPackRuntime(e); assert.equal(e.pack.attack, null); assert.equal(e.angelLookX, 0);
});

// ------------------------------------------------------------------------------------------------ drawing
// A canvas that throws on any non-finite number it is given (and records how many calls a frame takes).
function strictCtx() {
  const calls = { n: 0 }, bad: string[] = [];
  const ctx: any = new Proxy({ globalAlpha: 1, lineWidth: 1, globalCompositeOperation: 'source-over', fillStyle: '#000', strokeStyle: '#000' }, { get(t: any, k) { if (k in t) return t[k]; if (k === 'getTransform' || k === 'drawImage') return undefined;
      if (k === 'createRadialGradient' || k === 'createLinearGradient') return (...a: any[]) => { for (const v of a) if (typeof v === 'number' && !Number.isFinite(v)) bad.push(String(k)); return { addColorStop() {} }; };
      if (k === 'measureText') return () => ({ width: 10 });
      return (...a: any[]) => { calls.n++; for (const v of a) if (typeof v === 'number' && !Number.isFinite(v)) bad.push(`${String(k)}(${a.join(',')})`); }; },
    set(t: any, k, v) { if (typeof v === 'number' && !Number.isFinite(v)) bad.push(`${String(k)}=${v}`); t[k] = v; return true; } });
  return { ctx, calls, bad };
}
test('the standard view: each angel idle, winding up and striking, both ways, every telegraph and effect, draws only finite numbers; eyes track and blink', () => {
  const { ctx, calls, bad } = strictCtx();
  for (const kind of ANGEL_KINDS) {
    assert.ok(angelEyeCount(kind) >= (kind === 'cloudbearer' ? 4 : 10), `${kind}: many eyes (${angelEyeCount(kind)})`);
    for (const id of [null, ...MONSTER_PACK[kind].attacks]) for (const phase of ['windup', 'active', 'recover']) for (const fx of [1, -1]) for (const t of [0, 400, 1234, 9876]) {
      const e: any = createCombatant(kind, 5, 5, kind === 'vigilWheel'); e.id = `${kind}:draw`; e.facingX = fx; e.angelLookX = fx * .6; e.angelLookY = .8;
      if (id) { const s: any = e.pack; s.attack = id; s.phase = phase; s.t = .2; s.data = { aim: { x: 1, y: 0 }, angle: .3, target: { x: 8, y: 5 } }; }
      const before = calls.n; drawPackMonster(ctx, e, 32, t); assert.ok(calls.n > before, `${kind} draws`);
      e.reduceMotion = t > 5000; drawPackMonster(ctx, e, 32, t);
    }
  }
  // telegraphs: the gaze, the rays, the aura (charging and live), and the shared ones the angels use
  const teles = [{ type: 'angelGaze', angle: .4, length: 6.5, arc: 56, charging: true }, { type: 'angelGaze', angle: .4, length: 6.5, arc: 56, charging: false }, { type: 'angelRays', angle: .2, n: 3, length: 7.5, width: .45, charging: false }, { type: 'angelRays', angle: .2, n: 6, length: 2, width: .2, charging: true, halo: true }, { type: 'angelAura', radius: 4.6, charging: false }, { type: 'lane', aim: { x: 1, y: 0 }, length: 9, width: .32 }, { type: 'beam', angle: .1, length: 8, charging: false }];
  for (const tele of teles) { const e: any = createCombatant('vigilWheel', 6, 6, true); e.id = 'tele'; e.pack.attack = 'rimBeams'; e.pack.phase = 'active'; e.pack.tele = tele; drawPackTelegraphs(ctx, [e], 32, 1000, () => true, { reduceMotion: false }); drawPackTelegraphs(ctx, [e], 32, 1000, () => true, { reduceMotion: true }); }
  const effects = [{ kind: 'angelLance', owner: 'x', x: 4, y: 4, vx: 12, vy: 0, radius: .3, life: .5, damage: 5 }, { kind: 'angelRing', owner: 'x', x: 4, y: 4, radius: 4.2, ring: 2, life: .4, total: .9, damage: 5, arming: 0 }, { kind: 'angelRing', owner: 'x', x: 4, y: 4, radius: 5.4, life: 1.1, total: 1.1, damage: 5, arming: .4 }];
  drawPackEffects(ctx, effects, 32, 1000, () => true, () => 0, {}); drawPackEffects(ctx, effects, 32, 1000, () => true, () => 0, { reduceMotion: true });
  assert.deepEqual(bad.slice(0, 8), [], 'only finite numbers');
  // cost: a body is a bounded number of canvas calls (its eyes the live part)
  for (const kind of ANGEL_KINDS) { const e: any = createCombatant(kind, 5, 5); e.id = 'cost'; const n0 = calls.n; drawPackMonster(ctx, e, 32, 100); assert.ok(calls.n - n0 < 900, `${kind}: ${calls.n - n0} calls painted directly (the game stamps a cached picture)`); }
  assert.ok(ANGEL_SPRITE.max <= 96 && ANGEL_SPRITE.glowMax <= 24, 'the caches are bounded');
});

test('Close View: authored bodies inside the budget at every quality tier, posed through every move, finite, held calm with Reduced Motion', () => {
  assert.deepEqual([...CLOSE_VIEW_ANGEL_KINDS].sort(), [...ANGEL_KINDS].sort());
  const out = new Float32Array(MODEL_MAX_VERTICES * MODEL_FLOATS);
  for (const kind of ANGEL_KINDS) {
    const n = angelModelTriangles(kind); assert.ok(n <= ANGEL_BODY_BUDGET, `${kind}: ${n} triangles`); assert.equal(modelTriangleCount(kind), n); assert.ok(modelSupportsAttachments(kind, 3), 'room for three attachments (256 in all)');
    assert.equal(creaturePoseFamily(kind), kind === 'cloudbearer' ? 'quadruped' : 'floating'); assert.ok(actorProfile({ kind }), 'a presentation profile');
    for (const id of [...MONSTER_PACK[kind].attacks, ...MONSTER_PACK[kind].bossAttacks]) for (const phase of ['windup', 'active', 'recover']) for (const reduce of [false, true]) {
      const end = writeCloseViewModel(out, 0, { kind, x: 3, y: 4, z: .4, yaw: .7, phase: 1.3, pace: .5, pose: 'semantic', amount: .5, action: id, actionFamily: PACK_ACTION_FAMILIES[id], actionPhase: phase, actionProgress: .6, attackReach: 3, effectTime: 4321, reduceMotion: reduce });
      assert.equal(end, n * 3 * MODEL_FLOATS, `${kind}/${id} writes its triangles`);
      for (let i = 0; i < end; i++) if (!Number.isFinite(out[i])) assert.fail(`${kind}/${id}/${phase}: float ${i} is ${out[i]}`);
    }
  }
});

// ------------------------------------------------------------------------------------------------ strength
const STAGE: any = { 460: [60, 69, 69, 39652], 1400: [140, 160, 150, 39652] };
function parSave(points: number) { const [level, power, arm, aperture] = STAGE[points], s: any = freshSave(); s.seed = SEED; s.level = level; s.perception.aperture = aperture;
  const D = Math.round(points * .5), V = Math.round(points * .25), R = points - D - V; s.stats = { Might: 1, Finesse: 1, Focus: 1 + D, Vigor: 1 + V, Resolve: 1 + R };
  s.equipment.primary = { id: 'salvage-blade', name: 'Salvage Blade', slot: 'primary', property: 'steady', power, basePower: power, upgradeRank: 0, affixes: [] }; s.equipment.armor = { ...s.equipment.armor, power: arm }; s.maxHp = s.hp = characterStats(s).maxHp; return s; }
// A duel up in the sky with the island opened flat: par gear, she swings at it and never dies; what it measures is how long it stands
// (set as every Skyland foe is: game.ts scaleSkyFoe) and the biggest single blow it lands.
function duel(points: number, kind: string, boss: boolean) {
  const s = parSave(points), { g } = climb('cloud', { s }), p = g.player; g.paused = false; s.session.paused = false;
  const floor = g.map.tiles.find((t: any) => !t.blocked)?.kind; for (const t of g.map.tiles) { t.blocked = false; t.environment = undefined; t.elev = 0; t.pit = false; t.kind = floor; t.slope = undefined; }
  g.map.objects = g.map.objects.filter((o: any) => o.kind === 'exit'); g.projectiles = []; g.packEffects = []; g.tickSkyland = () => {};
  const W = g.map.width, H = g.map.height, cx = W >> 1, cy = H >> 1; p.x = cx - 4; p.y = cy;
  const c = g.createEnemyFromSpawn({ id: `duel:${kind}`, kind, x: cx, y: cy, traits: [], skyWave: 0, dungeonRole: 'skyland', ...(boss ? { boss: true } : {}) }, 'dungeon'); g.scaleSkyFoe(c); const dmg0 = c.damage, ref = beastThreatReference(statPointTotal(s)); c.maxHp = c.hp = Math.max(1, Math.round(c.maxHp * ref.hit / ref.strike)); c.aggro = true; g.enemies = [c]; // 2026-12-28: at the Foundry Bailiffs' floor, health at a full build's share (tests/foundry-bailiffs.test.ts), so this swing-only Wayfarer stands for a full build
  let now = 1000, t = 0, big = 0; const max = s.maxHp, dt = 1 / 30, ph = g.packHurt.bind(g), hp = c.maxHp;
  g.packHurt = (src: any, a: any, o: any, n: any) => { const b = p.hp, r = ph(src, a, o, n), lost = Math.max(0, b - p.hp); if (lost > 0) big = Math.max(big, lost); return r; };
  for (; t < 300 && !c.dead && c.hp > 0; t += dt) { now += 1000 * dt; p.hp = 1e9; p.stunnedUntil = 0;
    const dx = c.x - p.x, dy = c.y - p.y, d = Math.hypot(dx, dy) || 1; p.facing = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'); s.lastAim = { x: dx / d, y: dy / d };
    g.update(dt, { state: d > 1.6 ? { x: dx / d, y: dy / d } : { x: 0, y: 0 }, consume: (k: string) => k === 'attack', held: () => false, reset() {} }, now); s.rot = 0; p.x = Math.max(3, Math.min(W - 4, p.x)); p.y = Math.max(3, Math.min(H - 4, p.y)); }
  return { t, dead: !!(c.dead || c.hp <= 0), big: big / max, hp, damage: dmg0, maxHp: max, guard: Number(characterStats(s).damageReduction) || 0 };
}
for (const [points, label] of [[460, 'a mid build'], [1400, 'a late build']] as any) {
  test(`time to kill, ${label} (statPoints ${points}): a few hits more than the sky's other foes, the Wheel a mini-boss; nothing one-shots`, { timeout: 240000 }, () => {
    const moth = duel(points, 'veilMoth', false), keeper = duel(points, 'hollowMarshal', true), herald = duel(points, 'sixfoldHerald', false), warden = duel(points, 'fourfacedWarden', false), wheel = duel(points, 'vigilWheel', true), votary = duel(points, 'lotusVotary', false), bearer = duel(points, 'cloudbearer', true);
    const pc = (r: any) => `${r.t.toFixed(1)} s (biggest blow ${(r.big * 100).toFixed(0)}%)`;
    console.log(`  ${label}: Veil Moth ${moth.t.toFixed(1)} s | Herald ${pc(herald)} | Warden ${pc(warden)} | Votary ${pc(votary)} | Hollow Marshal ${keeper.t.toFixed(1)} s | Vigil Wheel ${pc(wheel)} | Cloudbearer ${pc(bearer)}`);
    for (const r of [moth, keeper, herald, warden, wheel, votary, bearer]) assert.ok(r.dead, 'all fall');
    assert.ok(bearer.t >= keeper.t * 1.4 && bearer.t <= keeper.t * 2.8, `the Cloudbearer ×${(bearer.t / keeper.t).toFixed(2)} of a keeper`);
    for (const [r, k] of [[herald, 'sixfoldHerald'], [warden, 'fourfacedWarden'], [votary, 'lotusVotary']] as any) { assert.ok(r.t >= moth.t * 1.15 && r.t <= moth.t * 2, `${k} ×${(r.t / moth.t).toFixed(2)} of the moth`); } // (2026-12-28: no longer torn through in seconds: each stands at least a Foundry Bailiff, tests/skylands-bailiff-floor.test.ts)
    assert.ok(wheel.t >= keeper.t * 1.25 && wheel.t <= keeper.t * 2.5, `the Wheel ×${(wheel.t / keeper.t).toFixed(2)} of a keeper`);
    for (const r of [herald, warden, wheel, votary, bearer]) assert.ok(r.big < .35, `no blow takes a third of a par Wayfarer (${(r.big * 100).toFixed(0)}%)`);
    // the heaviest move each could land, at its full multiplier and before her armour: never a one-shot either
    for (const [r, k] of [[herald, 'sixfoldHerald'], [warden, 'fourfacedWarden'], [wheel, 'vigilWheel'], [votary, 'lotusVotary'], [bearer, 'cloudbearer']] as any) { const most = Math.max(...[...MONSTER_PACK[k].attacks, ...MONSTER_PACK[k].bossAttacks].map((id) => ANGEL_ATTACKS[id].damage)); const blow = r.damage * most * (1 - r.guard); assert.ok(blow < r.maxHp * .35, `${k}: ${Math.round(blow)} of ${r.maxHp} through her armour`); }
  });
}
test('the numbers are data: the angels\' vitals ride the sky\'s roles; lore for each, in the Bestiary', () => {
  for (const k of ANGEL_KINDS) { const d = MONSTER_PACK[k]; assert.ok(d.angelKin && d.prototypeOnly && d.noEcho); assert.ok(SKY_ANGELS.vitals[k].hp >= 1); assert.ok(BESTIARY_LORE[k]?.met && BESTIARY_LORE[k].deeper && BESTIARY_LORE[k].deepest); assert.ok(d.tags.includes('angel') || ['lotusVotary', 'cloudbearer'].includes(k)); }
  assert.equal(SKY_ANGELS.vitals.sixfoldHerald.damage, 1.3, 'Tim: thirty per cent harder'); assert.equal(SKY_ANGELS.vitals.fourfacedWarden.damage, 1.3); assert.ok(Math.abs(SKY_ANGELS.vitals.vigilWheel.damage - .9 * 1.3) < 1e-9);
  for (const k of ['lotusVotary', 'cloudbearer']) assert.ok(!/ganesh|krishna|shiva|vishnu|kali|durga|brahma|deity|god/i.test(MONSTER_PACK[k].name + MONSTER_PACK[k].lore + JSON.stringify(BESTIARY_LORE[k])), `${k}: an original being, named and told as one`);
  assert.ok(SKY_BASE.winged && SKY_BASE.keeper);
});

// ------------------------------------------------------------------------------------------------ the Deep Annex's skyways
test('the Deep Annex: a chain is pinned on its history (runs begun before stay byte for byte); pinned floors take the roster; the lead on the floor before last', () => {
  const s: any = freshSave(); s.seed = 'ANNEX'; s.worldBeasts = { tremorWorm: { slain: 1 } };
  const ids = (t: number, r: number) => ['annexa', 'annexb', 'annexc'].map((m) => `skyland:ANNEX:4,-2:m${m}:t${t}:r${r}`);
  const before = (id: string) => JSON.stringify(skylandPlan(id, s));
  for (const [t, r] of [[0, 1], [3, 7]]) { const chain = ids(t, r), old = chain.map(before);
    for (const id of chain) { s.consequences.dungeons[id] = { visits: 1, skyWave: 0 }; assert.equal(before(id), old[chain.indexOf(id)], 'unpinned: as before'); assert.ok(!angelPinned(id, s)); }
    for (const id of chain) stampSkyAngels(s.consequences.dungeons[id]);
    const plans = chain.map((id) => skylandPlan(id, s)); chain.forEach((id) => assert.ok(angelPinned(id, s)));
    for (const w of [...plans[0], ...plans[1]]) if (!w.boss) for (const k of rosterKinds('winged')) assert.ok(w.kinds.includes(k), 'the roster in a pinned skyway');
    assert.equal(plans[0].filter((w: any) => w.lead).length, 0); assert.equal(plans[1].filter((w: any) => w.lead).length, 1, 'one lead, on the floor before last'); assert.equal(plans[2].filter((w: any) => w.lead).length, 0);
    assert.equal(plans[1].find((w: any) => w.lead).lead, leadKindOf(chain[1])); assert.equal(leadKindOf(chain[0]), leadKindOf(chain[2]), 'one lead kind for the whole chain');
  }
  // the game stamps an annex chain where it begins and carries it up only from a pinned floor (game.ts)
  const src = readFileSync(new URL('../src/game.ts', import.meta.url), 'utf8');
  assert.match(src, /if\(b\.annex\)stampSkyAngels\(h\)/); assert.match(src, /if \(angelPinned\(was, this\.save\)\) stampSkyAngels\(h\)/);
});

// ------------------------------------------------------------------------------------------------ the Lotus Votary's hands
test('the Votary\'s hands take their turn: blades when she is close, else bow, lamp and noose in order; every offering lands from its own source', () => {
  const seen = new Set(); let slowed = 0, jumped = 0;
  for (const dist of [1.4, 5]) { const e: any = createCombatant('lotusVotary', 10, 10); e.id = `votary:${dist}`; e.aggro = true; const player = { x: 10 + dist, y: 10 }, { w, fx, log } = moveWorld(e, player);
    for (let i = 0; i < 600; i++) { w.now = i * 33; updatePackMonster(e, w); e.x = 10; e.y = 10; if (e.pack?.attack === 'votaryArms' && e.pack.data?.arm) seen.add(`${dist}:${e.pack.data.arm}`); const kept = tickPackEffects(fx, w); fx.length = 0; fx.push(...kept); }
    slowed += log.slow; jumped += log.hurt.filter((h) => h.jumpable).length; assert.ok(log.hurt.length > 3, 'its hands land'); assert.ok(log.hurt.every((h) => h.source === 'votaryArms')); }
  assert.ok(seen.has('1.4:blades')); for (const a of ['bow', 'lamp', 'noose']) assert.ok(seen.has(`5:${a}`), `${a} at range`); assert.ok(!seen.has('5:blades'), 'no blades out of reach');
  assert.ok(slowed > 0, 'the noose slows'); assert.ok(jumped > 0, 'the lotus of fire can be jumped');
});

// ------------------------------------------------------------------------------------------------ Close View, reworked
test('Close View: skinned bodies in the host\'s own slots, inside the budget at every tier; glowing eyes, halo cards, tori; posed by every move; still with Reduced Motion', () => {
  assert.deepEqual([...HOST_CV_KINDS].sort(), [...ANGEL_KINDS].sort());
  for (const t of ['full', 'balanced', 'low']) assert.ok(SKY_HOST_SLOT.maxBodies[t] >= 1 && SKY_HOST_SLOT.maxBodies[t] * HOST_CV.triangles[t] <= 16000, 'a round of them stays bounded');
  for (const kind of ANGEL_KINDS) {
    assert.ok(CLOSE_VIEW_BEASTS[kind]?.host, `${kind}: a body in the host's slots`);
    for (const tier of ['full', 'balanced', 'low']) { const m: any = hostMesh(kind, tier); assert.ok(m.triangles <= HOST_CV.triangles[tier], `${kind} ${tier}: ${m.triangles}`);
      const emit = new Set(); for (let i = 1; i < m.skin.length; i += 4) emit.add(m.skin[i]); assert.ok(emit.has(1), `${kind} ${tier}: glowing eyes`); if (tier !== 'low' || kind !== 'fourfacedWarden') assert.ok(emit.has(2) || emit.has(3), `${kind}: fire or a halo`); }
    const moves = [null, ...MONSTER_PACK[kind].attacks, ...MONSTER_PACK[kind].bossAttacks];
    for (const id of moves) for (const phase of id ? ['windup', 'active', 'recover'] : ['']) for (const reduce of [false, true]) {
      const tr = createHostTrack(kind), e: any = { kind, id: 'cv', hp: 10, angelLookX: .6, angelLookY: .8, pack: id ? { attack: id, phase, t: .2, data: { aim: { x: 1, y: 0 }, arm: 'lamp' } } : null };
      for (const now of [1000, 1400, 2300]) { const f: any = sampleHost(tr, e, { now, x: 3, y: 4, z: .5, scale: 1.4, tier: 'full', reduce }); assert.ok(f, 'a frame'); for (const v of f.skin) assert.ok(Number.isFinite(v)); for (const v of f.emitK) assert.ok(Number.isFinite(v)); }
    }
    // idle: it moves (wings breathe, rings turn), and with Reduced Motion it holds still
    const live = createHostTrack(kind), calm = createHostTrack(kind), e: any = { kind, id: 'idle', hp: 10, angelLookX: 1, angelLookY: 0, pack: null }, at = (tr: any, now: number, reduce: boolean) => Float32Array.from(sampleHost(tr, e, { now, x: 0, y: 0, z: 0, scale: 1, tier: 'balanced', reduce }).skin);
    const a = at(live, 1000, false), b = at(live, 1700, false); assert.ok(a.some((v, i) => Math.abs(v - b[i]) > 1e-4), `${kind}: idle motion`);
    const c = at(calm, 1000, true), d = at(calm, 1700, true); assert.ok(c.every((v, i) => Math.abs(v - d[i]) < 1e-9), `${kind}: still with Reduced Motion`);
    const dead = sampleHost(createHostTrack(kind), e, { now: 1, x: 0, y: 0, z: 0, scale: 1, tier: 'low', dead: true }); assert.ok(dead && dead.alpha <= 1);
  }
});
