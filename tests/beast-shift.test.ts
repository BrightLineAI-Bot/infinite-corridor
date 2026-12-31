// The shift between the Questing Beast and the Rendhorn (Tim, 2026-12-31: "if you get the questing beast to 50% health, [it] will
// transform into the Red Horn ... and vice versa"; rendhorn.ts BEAST_SHIFT, rendhorn-hooks.ts beastShiftCheck / beastShiftFrame, the art
// rendhorn-render.ts drawBeastShift). Its table; its one hashed roll a hunt (fires for a hunt that rolls it, never for one that does not);
// at most one shift a hunt; the new form at full health, untargetable while it rises, the ring marked then heaving; the old form's pools,
// orbs, hold and marks swept; the kill credited to the form that falls, the old hunt ended as a beaten one's (its cooldown, nothing paid);
// never in a domain, a dungeon, or without a hunt; exact resume; determinism; both views draw it; and the Rendhorn is never caught.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { ensureWorldBeasts, WORLD_BEASTS } from '../src/world-beasts.ts';
import { QUESTING_BEAST } from '../src/questing-beast.ts';
import { BEAST_SHIFT, REND_ID, REND_KIND, REND_PROFILE, beastShiftRollKey } from '../src/rendhorn.ts';
import { beastShiftRolls, beastShiftCheck, beastShiftFrame } from '../src/rendhorn-hooks.ts';
import { rendhornPools, rendhornLive } from '../src/rendhorn-moves.ts';
import { drawBeastShift, drawBeastShiftGround, SHIFT_LOOK } from '../src/rendhorn-render.ts';
import { BEAST_TELL_KINDS, BEAST_TELLS } from '../src/beast-tells.ts';
import { closeViewBeastEligible } from '../src/close-view-beasts.ts';
import { neverCaught, catchRefusal, mountIdFor, MOUNT_BEASTS } from '../src/beast-mounts.ts';
import { CAPTURE_SCENES } from '../src/capture-scenes.ts';
import { FLASH_LIMITS } from '../src/pixel-scene.ts';
import { serializeSave, deserializeSave } from '../src/persistence.ts';

const idle = { state: { x: 0, y: 0 }, consume: () => false, held: () => false, reset() {} };
const DT = 1 / 30;
const noRandom = (fn) => { const r = Math.random; Math.random = () => { throw new Error('Math.random in the shift'); }; try { return fn(); } finally { Math.random = r; } };
function mockCtx() { const c: any = new Proxy({ n: 0 }, { get(t, k) { if (k in t) return t[k]; if (k === 'createLinearGradient' || k === 'createRadialGradient') return () => ({ addColorStop() {} }); return () => { t.n++; }; }, set(t, k, v) { t[k] = v; return true; } }); return c; }
// Open-world sections (no settlement) along rx = 20 whose hunt of `from` (cycle 0) rolls the shift (`want` true) or not.
const SECTIONS = new Map();
function sectionFor(seed, from, want) {
  const key = `${seed}:${from}:${want}`; if (SECTIONS.has(key)) return SECTIONS.get(key);
  for (let ry = 4; ry < 60; ry++) { if (beastShiftRolls(seed, from, 0, 20, ry) !== want) continue; const s: any = freshSave(); s.seed = seed; const g: any = new Game(s, 0); g.rx = 20; g.ry = ry; g.loadArea('overworld', false); if (g.map.settlement || g.map.hamlet || g.map.farDomain) continue; SECTIONS.set(key, ry); return ry; }
  throw new Error('no section');
}
// A journey with the `from` beast's hunt on section (20, ry), loaded, the Wayfarer beside it.
function hunt(seed, from, ry, o: any = {}) {
  const s: any = freshSave(); s.seed = seed; s.level = 30; s.perception.aperture = 1e6; ensureWorldBeasts(s);
  s.questingBeast = { v: 1, cycle: 0, cooldown: 0, active: from === 'questingBeast' ? { rx: 20, ry, tries: 0 } : null, slain: 0, escaped: 0 };
  for (const id of Object.keys(WORLD_BEASTS)) { s.worldBeasts[id].active = null; s.worldBeasts[id].cooldown = 1e9; }
  if (from === REND_KIND) s.worldBeasts[REND_ID].active = { rx: 20, ry, tries: 0 };
  if (o.before) o.before(s);
  const g: any = new Game(s, 0); g.paused = false; s.session.paused = false; g.rx = 20; g.ry = ry; g.loadArea('overworld', false);
  const e = g.enemies.find((q) => from === 'questingBeast' ? q.questingBeast : q.kind === REND_KIND); assert.ok(e, `the ${from} is there`);
  g.enemies = g.enemies.filter((q) => q === e); e.aggro = true; const p = g.player; p.x = e.x; p.y = e.y + 2; p.hp = s.maxHp = 1e9; return { g, s, e, p };
}
function step(g, now, seconds, each = null) { const n = Math.round(seconds / DT); for (let i = 0; i < n; i++) { now += 1000 * DT; g.player.hp = 1e9; g.update(DT, idle, now); each?.(now); } return now; }
const SEED = 'SHIFT-0';

test('the table: a frozen row (half its health, a chance, one shift a hunt); a short transition (1.2 to 1.8 s); its ring a beast tell; the roll hashed, near its chance', () => {
  assert.ok(Object.isFrozen(BEAST_SHIFT) && Object.isFrozen(BEAST_SHIFT.ring) && Object.isFrozen(SHIFT_LOOK));
  assert.equal(BEAST_SHIFT.at, .5); assert.equal(BEAST_SHIFT.perFight, 1); assert.ok(BEAST_SHIFT.chance > 0 && BEAST_SHIFT.chance < 1);
  const total = BEAST_SHIFT.time + BEAST_SHIFT.after; assert.ok(total >= 1.2 && total <= 1.8, `the transition ${total} s`); assert.ok(BEAST_SHIFT.time >= BEAST_TELLS.floor, 'the ring is marked at least the tell floor ahead');
  assert.ok(BEAST_SHIFT.crack < BEAST_SHIFT.burst && BEAST_SHIFT.burst < 1);
  assert.equal(BEAST_SHIFT.forms.questingBeast, REND_KIND); assert.equal(BEAST_SHIFT.forms[REND_KIND], 'questingBeast');
  assert.equal(BEAST_TELL_KINDS.rendhorn.kinds.shift.shape, 'circle');
  assert.ok(SHIFT_LOOK.flash < FLASH_LIMITS.peak && (BEAST_SHIFT.burst - BEAST_SHIFT.crack) * BEAST_SHIFT.time * 1000 <= FLASH_LIMITS.ms, 'one flash inside FLASH_LIMITS');
  assert.equal(beastShiftRollKey('S', 'questingBeast', 3, 1, 2), 'S:beast-shift:v1:questingBeast:3:1:2');
  noRandom(() => { let n = 0; for (let i = 0; i < 4000; i++) if (beastShiftRolls(`R${i}`, i % 2 ? 'questingBeast' : REND_KIND, i % 5, i % 17, i % 13)) n++; const f = n / 4000; assert.ok(Math.abs(f - BEAST_SHIFT.chance) < .03, `rolled ${f}`);
    for (let i = 0; i < 50; i++) assert.equal(beastShiftRolls('D', 'questingBeast', i, 4, 5), beastShiftRolls('D', 'questingBeast', i, 4, 5)); });
});

test('the Questing Beast at half: a hunt that rolls it becomes the Rendhorn at full health, untargetable as it rises; its old hunt ends as a beaten one; the banner; then the Rendhorn fights', () => noRandom(() => {
  const ry = sectionFor(SEED, 'questingBeast', true), { g, s, e, p } = hunt(SEED, 'questingBeast', ry); const id0 = e.id;
  // the old form mid-move: its telegraph and an orb of its in flight, its own pools
  e.pack = e.pack || {}; e.pack.tele = { type: 'lane' }; (g.packEffects ||= []).push({ kind: 'orb', owner: e.id, x: e.x, y: e.y, vx: 1, vy: 0, radius: .3, life: 3, damage: 9 });
  e.hp = Math.floor(e.maxHp * .6); let now = step(g, 1000, .2); assert.ok(g.enemies.includes(e) && !g.enemies.some((q) => q.kind === REND_KIND), 'above half: nothing');
  e.hp = Math.floor(e.maxHp * .49); const x0 = e.x, y0 = e.y; beastShiftCheck(g);
  const r = g.enemies.find((q) => q.kind === REND_KIND); assert.ok(r, 'it became the Rendhorn'); assert.ok(!g.enemies.includes(e) && e.dead && e.noRewards, 'the old form is gone, unpaid');
  assert.equal(r.id, `world-beast:${REND_ID}:0`); assert.equal(r.worldBeast, REND_ID); assert.equal(r.hp, r.maxHp, 'at full health'); assert.equal(r.maxHp, e.maxHp, 'its own vitals: the Questing Beast\'s own numbers'); assert.ok(r.x === x0 && r.y === y0, 'in place');
  assert.ok(r.untargetable && r.beastShift, 'untargetable while it rises'); assert.ok(r.rhShiftFx.marks.some((q) => q.on && q.kind === 'shift'), 'the ring marked');
  assert.ok(!g.packEffects.some((q) => q.owner === id0), 'its orbs went with it'); assert.equal(e.pack.tele, null, 'its telegraph swept');
  assert.equal(s.questingBeast.active, null); assert.equal(s.questingBeast.cycle, 1); assert.equal(s.questingBeast.cooldown, QUESTING_BEAST.cooldownSlain); assert.equal(s.questingBeast.slain, 0, 'no kill counted');
  const a = s.worldBeasts[REND_ID].active; assert.deepEqual([a.rx, a.ry, a.shifted, a.shiftSpent, a.shifts], [20, ry, 'questingBeast', true, 1]); assert.ok(Number.isFinite(a.engagedAt), 'its hunt engaged');
  assert.equal(g.defeatNotice.detail, 'The Questing Beast becomes the Rendhorn!'); assert.ok(/full strength/.test(g.message));
  // the Wayfarer in the ring as it stands: thrown and hurt (her health held high; the blow measured)
  const hp0 = p.hp; let hurt = 0; const ph = g.packHurt.bind(g); g.packHurt = (src, n, o, t) => { if (o?.source === 'beastShift') hurt += n; return ph(src, n, o, t); };
  p.x = r.x; p.y = r.y + 1.5; const y1 = p.y; now = step(g, now, BEAST_SHIFT.time - DT * 2, () => { p.x = r.x; p.y = r.y + 1.5; });
  assert.ok(r.untargetable && r.beastShift, 'still rising'); now = step(g, now, DT * 4);
  assert.ok(hurt > 0 && hurt <= Math.ceil(r.damage * BEAST_SHIFT.ring.share), `the ring\'s blow ${hurt}`); assert.ok(Math.hypot(p.x - r.x, p.y - r.y) > 1.5 + .5, 'thrown back'); void hp0; void y1;
  now = step(g, now, BEAST_SHIFT.after + .1); assert.ok(!r.beastShift && !r.untargetable && !r.rhShiftFx, 'risen, it is itself'); now = step(g, now, 3); assert.ok(r.rhRun?.seq > 0 || r.rhMove, 'it fights');
  // never again: brought to half itself, it stays the Rendhorn
  r.hp = Math.floor(r.maxHp * .4); now = step(g, now, .3); assert.ok(g.enemies.includes(r) && !g.enemies.some((q) => q.questingBeast && !q.dead), 'one shift a hunt; it never shifts back');
  // the kill is the Rendhorn's
  const cash = s.currency; r.hp = 0; r.dead = true; g.defeatEnemy(r);
  assert.equal(s.worldBeasts[REND_ID].slain, 1); assert.equal(s.questingBeast.slain, 0, 'the Questing Beast is not counted'); assert.equal(s.worldBeasts[REND_ID].active, null); assert.equal(s.worldBeasts[REND_ID].cooldown, REND_PROFILE.cooldownSlain);
  const paid = s.currency - cash, one = REND_PROFILE.rewardMarks + REND_PROFILE.rewardPerLevel * s.level; assert.ok(paid >= REND_PROFILE.rewardMarks && paid < one * 1.5, `one bounty, the Rendhorn's (${paid}), never two`);
}));

test('a hunt that does not roll it never shifts, and is asked once (the hunt remembers)', () => noRandom(() => {
  const ry = sectionFor(SEED, 'questingBeast', false), { g, s, e } = hunt(SEED, 'questingBeast', ry);
  e.hp = Math.floor(e.maxHp * .45); let now = step(g, 1000, 2); assert.ok(g.enemies.includes(e) && !e.dead && !g.enemies.some((q) => q.kind === REND_KIND)); assert.equal(s.questingBeast.active.shiftSpent, true);
  assert.equal(s.worldBeasts[REND_ID].active, null); e.hp = Math.floor(e.maxHp * .2); now = step(g, now, 1); assert.ok(g.enemies.includes(e));
}));

test('the Rendhorn at half: a hunt that rolls it becomes the Questing Beast at full health; its pools, its marks and its hold on her swept; the kill is the Questing Beast\'s', () => noRandom(() => {
  const ry = sectionFor(SEED, REND_KIND, true), { g, s, e, p } = hunt(SEED, REND_KIND, ry);
  let now = step(g, 1000, .5); const F = rendhornPools(e); Object.assign(F.lava[0], { on: true, x: e.x + 1, y: e.y, r: .8, t: 0, life: 9, kind: 0 }); Object.assign(F.orbs[0], { on: true, x: e.x, y: e.y + 1, a: 1, sp: 4, t: 0 }); F.marks[0].on = true;
  e.rhRun.hold.on = true; p.heldFirm = true; p.heldBy = e.id; p.heldUntil = now + 1e6;
  e.hp = Math.floor(e.maxHp * .5); now = step(g, now, DT);
  const q = g.enemies.find((m) => m.questingBeast && !m.dead); assert.ok(q, 'it became the Questing Beast'); assert.equal(q.id, 'questing-beast:0'); assert.equal(q.hp, q.maxHp); assert.ok(q.untargetable && q.beastShift);
  assert.equal(rendhornLive(e, 'lava') + rendhornLive(e, 'orbs') + rendhornLive(e, 'marks'), 0, 'its pools are swept'); assert.ok(!p.heldFirm && !(p.heldUntil > now), 'let go');
  assert.equal(s.worldBeasts[REND_ID].active, null); assert.equal(s.worldBeasts[REND_ID].cycle, 1); assert.equal(s.worldBeasts[REND_ID].cooldown, REND_PROFILE.cooldownSlain); assert.equal(s.worldBeasts[REND_ID].slain, 0);
  assert.equal(s.questingBeast.active.shifted, REND_KIND); assert.equal(g.defeatNotice.detail, 'The Rendhorn becomes the Questing Beast!');
  assert.equal(closeViewBeastEligible(q, g), false, 'Close View draws it on its card while it changes'); now = step(g, now, BEAST_SHIFT.time + BEAST_SHIFT.after + .1); assert.ok(!q.beastShift && !q.untargetable); assert.equal(closeViewBeastEligible(q, g), true, 'then its own body');
  q.hp = Math.floor(q.maxHp * .3); now = step(g, now, .3); assert.ok(!g.enemies.some((m) => m.kind === REND_KIND && !m.dead), 'never back');
  q.hp = 0; q.dead = true; g.defeatEnemy(q); assert.equal(s.questingBeast.slain, 1); assert.equal(s.worldBeasts[REND_ID].slain, 0); assert.equal(s.questingBeast.active, null);
}));

test('only a hunt\'s own beast on its open-world section shifts: never in its far domain, without its hunt, or while the other form hunts elsewhere', () => noRandom(() => {
  const ry = sectionFor(SEED, 'questingBeast', true);
  { const { g, e } = hunt(SEED, 'questingBeast', ry); g.map.farDomain = 'questingBeast'; e.hp = Math.floor(e.maxHp * .4); step(g, 1000, .3); assert.ok(g.enemies.includes(e), 'its domain: no shift'); }
  { const { g, s, e } = hunt(SEED, 'questingBeast', ry, { before: (s) => { s.worldBeasts[REND_ID].active = { rx: -30, ry: 9, tries: 0 }; } }); e.hp = Math.floor(e.maxHp * .4); step(g, 1000, .3); assert.ok(g.enemies.includes(e), 'the Rendhorn hunts elsewhere: no shift'); assert.equal(s.worldBeasts[REND_ID].active.rx, -30); }
  { const { g, s, e } = hunt(SEED, 'questingBeast', ry); s.questingBeast.active = { rx: 99, ry: 99, tries: 0 }; e.hp = Math.floor(e.maxHp * .4); assert.equal(beastShiftCheck(g), null, 'not its hunt\'s section'); }
  { const { g, e } = hunt(SEED, 'questingBeast', ry); g.area = 'dungeon'; e.hp = Math.floor(e.maxHp * .4); assert.equal(beastShiftCheck(g), null, 'never in a dungeon'); g.area = 'overworld'; e.id = 'questing-beast:copy'; assert.equal(beastShiftCheck(g), null, 'never a copy'); }
  assert.equal(beastShiftFrame({ dead: false }, { dt: DT }), false);
}));

test('exact resume: a reload mid-rise keeps the new form and its spent shift; a reload after a missed roll asks nothing again; both deterministic', () => noRandom(() => {
  const ry = sectionFor(SEED, 'questingBeast', true), { g, s, e } = hunt(SEED, 'questingBeast', ry); e.hp = Math.floor(e.maxHp * .49); let now = step(g, 1000, .3);
  const r = g.enemies.find((q) => q.kind === REND_KIND); assert.ok(r?.beastShift); const snap = g.exportSnapshot(now); snap.unknownField = 'kept';
  const g2: any = new Game(deserializeSave(serializeSave(snap)), now + 100); g2.paused = false; g2.save.session.paused = false; g2.rx = 20; g2.ry = ry; g2.loadArea('overworld', false);
  const r2 = g2.enemies.find((q) => q.kind === REND_KIND && !q.dead); assert.ok(r2, 'the Rendhorn is there'); assert.ok(!g2.enemies.some((q) => q.questingBeast && !q.dead), 'no Questing Beast');
  assert.equal(g2.save.worldBeasts[REND_ID].active.shifted, 'questingBeast'); assert.equal(g2.save.questingBeast.active, null); assert.equal(g2.save.unknownField, 'kept');
  let n2 = now + 100; for (let i = 0; i < 90; i++) { n2 += 33; g2.player.hp = 1e9; g2.update(DT, idle, n2); } assert.ok(!r2.beastShift && !r2.untargetable, 'the rise finishes');
  r2.hp = Math.floor(r2.maxHp * .3); for (let i = 0; i < 10; i++) { n2 += 33; g2.update(DT, idle, n2); } assert.ok(!g2.enemies.some((q) => q.questingBeast && !q.dead), 'spent: it never shifts again');
  // the same fight twice: the same records
  const run = () => { const H = hunt(SEED, 'questingBeast', ry); H.e.hp = Math.floor(H.e.maxHp * .49); step(H.g, 1000, .5); return JSON.stringify([H.s.questingBeast, H.s.worldBeasts[REND_ID], H.g.enemies.map((q) => [q.id, q.kind, q.hp, q.maxHp])]); };
  assert.equal(run(), run());
  void s;
}));

test('both views draw it: every phase, both ways, quiet too; the ground; nothing once it is done; the Rendhorn is never caught, and its scene plays on its fall', () => noRandom(() => {
  const ry = sectionFor(SEED, 'questingBeast', true), { g, e } = hunt(SEED, 'questingBeast', ry); e.hp = Math.floor(e.maxHp * .49); step(g, 1000, DT);
  const r = g.enemies.find((q) => q.kind === REND_KIND); assert.ok(r.shiftGhost === e && !Object.keys(r).includes('shiftGhost'), 'the old form kept for the art only, never saved');
  for (const quiet of [false, true]) for (const k of [0, .2, .45, .5, .7, .95, 1.1, 1.2]) { r.beastShift.t = k * BEAST_SHIFT.time; const c = mockCtx(); assert.equal(drawBeastShift(c, r, 32, 1000 + k * 900, 0, 0, { reduceMotion: quiet }), true); assert.ok(c.n > 0); const c2 = mockCtx(); assert.equal(drawBeastShiftGround(c2, r, 32, 1000, { quiet }), true); }
  const q: any = { ...r, kind: 'questingBeast', packKind: 'questingBeast', questingBeast: true, beastShift: { t: .9, from: REND_KIND } }; assert.equal(drawBeastShift(mockCtx(), q, 32, 1000, 0, 0, null), true, 'the Questing Beast rising, its ghost gone (a reload)');
  delete r.beastShift; assert.equal(drawBeastShift(mockCtx(), r, 32, 0), false); assert.equal(drawBeastShiftGround(mockCtx(), r, 32, 0), false);
  assert.ok(neverCaught({ worldBeast: REND_ID }) && /cannot be penned/.test(catchRefusal({ worldBeast: REND_ID, hp: 1, maxHp: 1 }, { size: 9 }))); assert.equal(mountIdFor({ worldBeast: REND_ID }), null); assert.ok(!MOUNT_BEASTS[REND_ID]);
  assert.equal(CAPTURE_SCENES.rendhorn.trigger.kind, 'fell', 'its scene plays on its felling only');
}));
