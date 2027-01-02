// The shift between the Questing Beast and the Rendhorn (Tim, 2026-12-31: "if you get the questing beast to 50% health, [it] will
// transform into the Red Horn ... and vice versa"; rendhorn.ts BEAST_SHIFT, rendhorn-hooks.ts beastShiftCheck / beastShiftFrame, the art
// rendhorn-render.ts drawBeastShift; "at most twice per fight"). Its table; each form-instance's one hashed roll (fires for one that rolls
// it, never for one that does not); at most two shifts a fight (there and back, never a third); a blow from above half to nothing fells it
// unshifted; the new form at full health, untargetable while it rises, the ring marked then heaving; the old form's pools,
// orbs, hold and marks swept; the kill credited to the form that falls, the old hunt ended as a beaten one's (its cooldown, nothing paid);
// never in a domain, a dungeon, or without a hunt; exact resume; determinism; both views draw it; and the Rendhorn is never caught.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { ensureWorldBeasts, WORLD_BEASTS } from '../src/world-beasts.ts';
import { QUESTING_BEAST } from '../src/questing-beast.ts';
import { BEAST_SHIFT, REND_ID, REND_KIND, REND_PROFILE, beastShiftRollKey } from '../src/rendhorn.ts';
import { beastShiftRolls, beastShiftCheck, beastShiftFrame, beastShiftToStorm } from '../src/rendhorn-hooks.ts';
import { researchKills } from '../src/bestiary-lore.ts';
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
// Open-world sections (no settlement) along rx = 20 whose hunt of `from` (cycle 0) rolls the shift (`want` true) or not, and whose second
// roll (the other form's, cycle 0, after one shift) is `then` (true, false, or undefined: either).
const SECTIONS = new Map();
const OTHER = { questingBeast: REND_KIND, [REND_KIND]: 'questingBeast' };
function sectionFor(seed, from, want, then = undefined) {
  const key = `${seed}:${from}:${want}:${then}`; if (SECTIONS.has(key)) return SECTIONS.get(key);
  for (let ry = 4; ry < 400; ry++) { if (beastShiftRolls(seed, from, 0, 20, ry) !== want) continue; if (then !== undefined && beastShiftRolls(seed, OTHER[from], 0, 20, ry, 1) !== then) continue;
    if (want && beastShiftToStorm(seed, from, 0, 20, ry)) continue; if (then && beastShiftToStorm(seed, OTHER[from], 0, 20, ry, 1)) continue; /* the storm form's 1 in 3 (rendhorn.ts REND_STORM, 2027-01-02): these fights are the normal forms' */ const s: any = freshSave(); s.seed = seed; const g: any = new Game(s, 0); g.rx = 20; g.ry = ry; g.loadArea('overworld', false); if (g.map.settlement || g.map.hamlet || g.map.farDomain) continue; SECTIONS.set(key, ry); return ry; }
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

test('the table: a frozen row (half its health, a chance, two shifts a fight); a short transition (1.2 to 1.8 s); its ring a beast tell; the roll hashed, near its chance', () => {
  assert.ok(Object.isFrozen(BEAST_SHIFT) && Object.isFrozen(BEAST_SHIFT.ring) && Object.isFrozen(SHIFT_LOOK));
  assert.equal(BEAST_SHIFT.at, .5); assert.equal(BEAST_SHIFT.perFight, 2); assert.ok(BEAST_SHIFT.chance > 0 && BEAST_SHIFT.chance < 1);
  const total = BEAST_SHIFT.time + BEAST_SHIFT.after; assert.ok(total >= 1.2 && total <= 1.8, `the transition ${total} s`); assert.ok(BEAST_SHIFT.time > 0, 'the ring is marked ahead of the heave'); /* (no tell floor: Tim, 2027-01-01) */
  assert.ok(BEAST_SHIFT.crack < BEAST_SHIFT.burst && BEAST_SHIFT.burst < 1);
  assert.equal(BEAST_SHIFT.forms.questingBeast, REND_KIND); assert.equal(BEAST_SHIFT.forms[REND_KIND], 'questingBeast');
  assert.equal(BEAST_TELL_KINDS.rendhorn.kinds.shift.shape, 'circle');
  assert.ok(SHIFT_LOOK.flash < FLASH_LIMITS.peak && (BEAST_SHIFT.burst - BEAST_SHIFT.crack) * BEAST_SHIFT.time * 1000 <= FLASH_LIMITS.ms, 'one flash inside FLASH_LIMITS');
  assert.equal(beastShiftRollKey('S', 'questingBeast', 3, 1, 2), 'S:beast-shift:v1:questingBeast:3:1:2'); assert.equal(beastShiftRollKey('S', 'questingBeast', 3, 1, 2, 0), 'S:beast-shift:v1:questingBeast:3:1:2', 'the first roll\'s key as it was');
  assert.equal(beastShiftRollKey('S', REND_KIND, 3, 1, 2, 1), `S:beast-shift:v1:${REND_KIND}:3:1:2:s1`, 'a later roll carries the shift count');
  noRandom(() => { let n = 0; for (let i = 0; i < 4000; i++) if (beastShiftRolls(`R${i}`, i % 2 ? 'questingBeast' : REND_KIND, i % 5, i % 17, i % 13)) n++; const f = n / 4000; assert.ok(Math.abs(f - BEAST_SHIFT.chance) < .03, `rolled ${f}`);
    for (let i = 0; i < 50; i++) assert.equal(beastShiftRolls('D', 'questingBeast', i, 4, 5), beastShiftRolls('D', 'questingBeast', i, 4, 5)); });
});

test('the Questing Beast at half: a hunt that rolls it becomes the Rendhorn at full health, untargetable as it rises; its old hunt ends as a beaten one; the banner; then the Rendhorn fights', () => noRandom(() => {
  const ry = sectionFor(SEED, 'questingBeast', true, false), { g, s, e, p } = hunt(SEED, 'questingBeast', ry); const id0 = e.id;
  // the old form mid-move: its telegraph and an orb of its in flight, its own pools
  e.pack = e.pack || {}; e.pack.tele = { type: 'lane' }; (g.packEffects ||= []).push({ kind: 'orb', owner: e.id, x: e.x, y: e.y, vx: 1, vy: 0, radius: .3, life: 3, damage: 9 });
  e.hp = Math.floor(e.maxHp * .6); let now = step(g, 1000, .2); assert.ok(g.enemies.includes(e) && !g.enemies.some((q) => q.kind === REND_KIND), 'above half: nothing');
  e.hp = Math.floor(e.maxHp * .49); const x0 = e.x, y0 = e.y; beastShiftCheck(g);
  const r = g.enemies.find((q) => q.kind === REND_KIND); assert.ok(r, 'it became the Rendhorn'); assert.ok(!g.enemies.includes(e) && e.dead && e.noRewards, 'the old form is gone, unpaid');
  assert.equal(r.id, `world-beast:${REND_ID}:0`); assert.equal(r.worldBeast, REND_ID); assert.equal(r.hp, r.maxHp, 'at full health'); assert.equal(r.maxHp, e.maxHp, 'its own vitals: the Questing Beast\'s own numbers'); assert.ok(r.x === x0 && r.y === y0, 'in place');
  assert.ok(r.untargetable && r.beastShift, 'untargetable while it rises'); assert.ok(r.rhShiftFx.marks.some((q) => q.on && q.kind === 'shift'), 'the ring marked');
  assert.ok(!g.packEffects.some((q) => q.owner === id0), 'its orbs went with it'); assert.equal(e.pack.tele, null, 'its telegraph swept');
  assert.equal(s.questingBeast.active, null); assert.equal(s.questingBeast.cycle, 1); assert.equal(s.questingBeast.cooldown, QUESTING_BEAST.cooldownSlain); assert.equal(s.questingBeast.slain, 0, 'no kill counted');
  const a = s.worldBeasts[REND_ID].active; assert.deepEqual([a.rx, a.ry, a.shifted, !!a.shiftAsked, a.shifts], [20, ry, 'questingBeast', false, 1], 'its hunt carries the count, not yet asked'); assert.equal(s.questingBeast.shiftedAway, 1); assert.ok(Number.isFinite(a.engagedAt), 'its hunt engaged');
  assert.equal(g.defeatNotice.detail, 'The Questing Beast becomes the Rendhorn!'); assert.ok(/full strength/.test(g.message));
  // the Wayfarer in the ring as it stands: thrown and hurt (her health held high; the blow measured)
  const hp0 = p.hp; let hurt = 0; const ph = g.packHurt.bind(g); g.packHurt = (src, n, o, t) => { if (o?.source === 'beastShift') hurt += n; return ph(src, n, o, t); };
  p.x = r.x; p.y = r.y + 1.5; const y1 = p.y; now = step(g, now, BEAST_SHIFT.time - DT * 2, () => { p.x = r.x; p.y = r.y + 1.5; });
  assert.ok(r.untargetable && r.beastShift, 'still rising'); now = step(g, now, DT * 4);
  assert.ok(hurt > 0 && hurt <= Math.ceil(r.damage * BEAST_SHIFT.ring.share), `the ring\'s blow ${hurt}`); assert.ok(Math.hypot(p.x - r.x, p.y - r.y) > 1.5 + .5, 'thrown back'); void hp0; void y1;
  now = step(g, now, BEAST_SHIFT.after + .1); assert.ok(!r.beastShift && !r.untargetable && !r.rhShiftFx, 'risen, it is itself'); now = step(g, now, 3); assert.ok(r.rhRun?.seq > 0 || r.rhMove, 'it fights');
  // brought to half itself it asks its own roll (here a miss), once: it stays the Rendhorn
  r.hp = Math.floor(r.maxHp * .4); now = step(g, now, .3); assert.ok(g.enemies.includes(r) && !g.enemies.some((q) => q.questingBeast && !q.dead), 'its own roll missed: it stays'); assert.equal(a.shiftAsked, true);
  // the kill is the Rendhorn's
  const cash = s.currency; r.hp = 0; r.dead = true; g.defeatEnemy(r);
  assert.equal(s.worldBeasts[REND_ID].slain, 1); assert.equal(s.questingBeast.slain, 0, 'the Questing Beast is not counted'); assert.equal(s.worldBeasts[REND_ID].active, null); assert.equal(s.worldBeasts[REND_ID].cooldown, REND_PROFILE.cooldownSlain);
  const paid = s.currency - cash, one = REND_PROFILE.rewardMarks + REND_PROFILE.rewardPerLevel * s.level; assert.ok(paid >= REND_PROFILE.rewardMarks && paid < one * 1.5, `one bounty, the Rendhorn's (${paid}), never two`);
}));

test('a hunt that does not roll it never shifts, and is asked once (the hunt remembers)', () => noRandom(() => {
  const ry = sectionFor(SEED, 'questingBeast', false), { g, s, e } = hunt(SEED, 'questingBeast', ry);
  e.hp = Math.floor(e.maxHp * .45); let now = step(g, 1000, 2); assert.ok(g.enemies.includes(e) && !e.dead && !g.enemies.some((q) => q.kind === REND_KIND)); assert.equal(s.questingBeast.active.shiftAsked, true);
  assert.equal(s.worldBeasts[REND_ID].active, null); e.hp = Math.floor(e.maxHp * .2); now = step(g, now, 1); assert.ok(g.enemies.includes(e));
}));

test('the Rendhorn at half: a hunt that rolls it becomes the Questing Beast at full health; its pools, its marks and its hold on her swept; the kill is the Questing Beast\'s', () => noRandom(() => {
  const ry = sectionFor(SEED, REND_KIND, true, false), { g, s, e, p } = hunt(SEED, REND_KIND, ry);
  let now = step(g, 1000, .5); const F = rendhornPools(e); Object.assign(F.lava[0], { on: true, x: e.x + 1, y: e.y, r: .8, t: 0, life: 9, kind: 0 }); Object.assign(F.orbs[0], { on: true, x: e.x, y: e.y + 1, a: 1, sp: 4, t: 0 }); F.marks[0].on = true;
  e.rhRun.hold.on = true; p.heldFirm = true; p.heldBy = e.id; p.heldUntil = now + 1e6;
  e.hp = Math.floor(e.maxHp * .5); now = step(g, now, DT);
  const q = g.enemies.find((m) => m.questingBeast && !m.dead); assert.ok(q, 'it became the Questing Beast'); assert.equal(q.id, 'questing-beast:0'); assert.equal(q.hp, q.maxHp); assert.ok(q.untargetable && q.beastShift);
  assert.equal(rendhornLive(e, 'lava') + rendhornLive(e, 'orbs') + rendhornLive(e, 'marks'), 0, 'its pools are swept'); assert.ok(!p.heldFirm && !(p.heldUntil > now), 'let go');
  assert.equal(s.worldBeasts[REND_ID].active, null); assert.equal(s.worldBeasts[REND_ID].cycle, 1); assert.equal(s.worldBeasts[REND_ID].cooldown, REND_PROFILE.cooldownSlain); assert.equal(s.worldBeasts[REND_ID].slain, 0);
  assert.equal(s.questingBeast.active.shifted, REND_KIND); assert.equal(g.defeatNotice.detail, 'The Rendhorn becomes the Questing Beast!');
  assert.equal(closeViewBeastEligible(q, g), false, 'Close View draws it on its card while it changes'); now = step(g, now, BEAST_SHIFT.time + BEAST_SHIFT.after + .1); assert.ok(!q.beastShift && !q.untargetable); assert.equal(closeViewBeastEligible(q, g), true, 'then its own body');
  q.hp = Math.floor(q.maxHp * .3); now = step(g, now, .3); assert.ok(!g.enemies.some((m) => m.kind === REND_KIND && !m.dead), 'its own roll missed: never back');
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

test('exact resume: a reload mid-rise keeps the new form and its count; its own missed roll is asked once; both deterministic', () => noRandom(() => {
  const ry = sectionFor(SEED, 'questingBeast', true, false), { g, s, e } = hunt(SEED, 'questingBeast', ry); e.hp = Math.floor(e.maxHp * .49); let now = step(g, 1000, .3);
  const r = g.enemies.find((q) => q.kind === REND_KIND); assert.ok(r?.beastShift); const snap = g.exportSnapshot(now); snap.unknownField = 'kept';
  const g2: any = new Game(deserializeSave(serializeSave(snap)), now + 100); g2.paused = false; g2.save.session.paused = false; g2.rx = 20; g2.ry = ry; g2.loadArea('overworld', false);
  const r2 = g2.enemies.find((q) => q.kind === REND_KIND && !q.dead); assert.ok(r2, 'the Rendhorn is there'); assert.ok(!g2.enemies.some((q) => q.questingBeast && !q.dead), 'no Questing Beast');
  assert.equal(g2.save.worldBeasts[REND_ID].active.shifted, 'questingBeast'); assert.equal(g2.save.worldBeasts[REND_ID].active.shifts, 1); assert.equal(g2.save.questingBeast.active, null); assert.equal(g2.save.unknownField, 'kept');
  let n2 = now + 100; for (let i = 0; i < 90; i++) { n2 += 33; g2.player.hp = 1e9; g2.update(DT, idle, n2); } assert.ok(!r2.beastShift && !r2.untargetable, 'the rise finishes');
  r2.hp = Math.floor(r2.maxHp * .3); for (let i = 0; i < 10; i++) { n2 += 33; g2.update(DT, idle, n2); } assert.ok(!g2.enemies.some((q) => q.questingBeast && !q.dead), 'its roll missed: it stays'); assert.equal(g2.save.worldBeasts[REND_ID].active.shiftAsked, true);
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

// ---------------------------------------------------------------- at most twice a fight (Tim, 2026-12-31: "it can be at most twice per fight")
// Brings the live beast of `kind` to `share` of its health and steps until the shift's rise is done; returns the form now standing.
// (Two blows, to .6 then to `share`: one blow of more than half its health would skip the roll, BEAST_SHIFT.skipBlow.)
function halve(g, now, share = .45) { const e = g.enemies.find((q) => !q.dead && (q.questingBeast || q.kind === REND_KIND)); e.hp = Math.floor(e.maxHp * .6); now = step(g, now, DT); e.hp = Math.floor(e.maxHp * share); now = step(g, now, DT * 2); return now; }
const live = (g) => g.enemies.filter((q) => !q.dead && (q.questingBeast || q.kind === REND_KIND));

test('the second roll is its own: keyed by the shift count, deterministic, independent of the first and near its chance', () => noRandom(() => {
  let both = 0, first = 0, second = 0, differ = 0; const N = 4000;
  for (let i = 0; i < N; i++) { const a = beastShiftRolls(`I${i}`, 'questingBeast', i % 7, i % 11, i % 13), b = beastShiftRolls(`I${i}`, REND_KIND, i % 7, i % 11, i % 13, 1), b0 = beastShiftRolls(`I${i}`, REND_KIND, i % 7, i % 11, i % 13, 0);
    if (a) first++; if (b) second++; if (a && b) both++; if (b !== b0) differ++;
    assert.equal(b, beastShiftRolls(`I${i}`, REND_KIND, i % 7, i % 11, i % 13, 1), 'the same roll twice'); }
  const c = BEAST_SHIFT.chance; assert.ok(Math.abs(second / N - c) < .03, `second ${second / N}`); assert.ok(Math.abs(both / N - c * c) < .025, `both ${both / N} ~ ${c * c}`);
  assert.ok(differ > N * .2, 'the count changes the roll');
}));

test('a round trip: Questing Beast -> Rendhorn -> Questing Beast, each at full health; never a third; one kill and one bounty, the form that falls; every record clean', () => noRandom(() => {
  const ry = sectionFor(SEED, 'questingBeast', true, true), { g, s } = hunt(SEED, 'questingBeast', ry); const cash = s.currency, kills0 = [researchKills(s, 'questingBeast'), researchKills(s, REND_KIND)];
  let now = halve(g, 1000); const r = live(g)[0]; assert.equal(r.kind, REND_KIND); assert.equal(r.hp, r.maxHp, 'the Rendhorn at full health');
  now = step(g, now, BEAST_SHIFT.time + BEAST_SHIFT.after + .1); assert.ok(!r.beastShift);
  assert.equal(s.worldBeasts[REND_ID].active.shifts, 1); assert.equal(s.questingBeast.active, null);
  now = halve(g, now); const q = live(g)[0]; assert.ok(q.questingBeast && r.dead && r.noRewards, 'back to the Questing Beast, the Rendhorn gone unpaid'); assert.equal(q.hp, q.maxHp, 'at full health');
  assert.ok(q.untargetable && q.beastShift, 'it rises'); assert.equal(q.id, 'questing-beast:1', 'a new cycle of the form the fight began with');
  // the records: both old hunts ended as beaten ones, the new one clean
  const Q = s.questingBeast, R = s.worldBeasts[REND_ID];
  assert.deepEqual([R.active, R.cycle, R.cooldown, R.slain, R.shiftedAway], [null, 1, REND_PROFILE.cooldownSlain, 0, 1]);
  assert.deepEqual([Q.cycle, Q.cooldown, Q.slain, Q.shiftedAway], [1, 0, 0, 1], 'its hunt out again: no cooldown while it hunts');
  assert.deepEqual([Q.active.rx, Q.active.ry, Q.active.shifted, Q.active.shifts, Q.active.tries, !!Q.active.shiftAsked], [20, ry, REND_KIND, 2, 0, false]);
  assert.equal(g.defeatNotice.detail, 'The Rendhorn becomes the Questing Beast!');
  now = step(g, now, BEAST_SHIFT.time + BEAST_SHIFT.after + .1); assert.ok(!q.beastShift && !q.untargetable);
  // a third time: nothing asks (the cap), even at a sliver
  q.hp = Math.floor(q.maxHp * .4); now = step(g, now, .3); q.hp = Math.floor(q.maxHp * .05); now = step(g, now, .3);
  assert.deepEqual(live(g), [q], 'never a third shift'); assert.equal(R.active, null); assert.equal(Q.active.shiftAsked, undefined, 'past the cap it is not even asked');
  assert.equal(g.enemies.filter((m) => m.questingBeast || m.kind === REND_KIND).length, 1, 'the old forms are not kept as actors');
  // its fall: one kill, one bounty, the Questing Beast's
  q.hp = 0; q.dead = true; g.defeatEnemy(q); const Q2 = s.questingBeast, R2 = s.worldBeasts[REND_ID]; // (the records are normalised anew on a fall)
  assert.deepEqual([Q2.slain, R2.slain, Q2.active, Q2.cycle, Q2.cooldown, R2.cycle, R2.cooldown], [1, 0, null, 2, QUESTING_BEAST.cooldownSlain, 1, REND_PROFILE.cooldownSlain]);
  assert.deepEqual([researchKills(s, 'questingBeast') - kills0[0], researchKills(s, REND_KIND) - kills0[1]], [1, 0], 'one codex kill, the form that fell'); assert.equal(s.codex.shiftFelled, true, 'a changed beast felled: the Rendhorn\'s last page opens (bestiary-lore.ts LORE_GATES)');
  const paid = s.currency - cash, one = QUESTING_BEAST.rewardMarks + QUESTING_BEAST.rewardPerLevel * s.level; assert.ok(paid >= QUESTING_BEAST.rewardMarks && paid < one * 1.5, `one bounty (${paid})`);
  // and a reload after it: nothing out, both cooling down (the next section entered counts both down)
  const g2: any = new Game(deserializeSave(serializeSave(g.exportSnapshot(now))), now + 50); assert.equal(g2.save.questingBeast.active, null); assert.equal(g2.save.worldBeasts[REND_ID].active, null);
  assert.equal(g2.save.questingBeast.shiftedAway, 1); assert.equal(g2.save.worldBeasts[REND_ID].shiftedAway, 1);
}));

test('the Rendhorn\'s round trip: Rendhorn -> Questing Beast -> Rendhorn, the kill and bounty the Rendhorn\'s', () => noRandom(() => {
  const ry = sectionFor(SEED, REND_KIND, true, true), { g, s } = hunt(SEED, REND_KIND, ry); const cash = s.currency;
  let now = step(g, 1000, .3); now = halve(g, now); const q = live(g)[0]; assert.ok(q.questingBeast); now = step(g, now, BEAST_SHIFT.time + BEAST_SHIFT.after + .1);
  now = halve(g, now); const r = live(g)[0]; assert.equal(r.kind, REND_KIND); assert.equal(r.hp, r.maxHp); assert.equal(r.id, `world-beast:${REND_ID}:1`); assert.equal(s.worldBeasts[REND_ID].active.shifts, 2);
  now = step(g, now, BEAST_SHIFT.time + BEAST_SHIFT.after + .1); r.hp = Math.floor(r.maxHp * .2); now = step(g, now, .3); assert.deepEqual(live(g), [r], 'never a third');
  r.hp = 0; r.dead = true; g.defeatEnemy(r); const R = s.worldBeasts[REND_ID], Q = s.questingBeast;
  assert.deepEqual([R.slain, Q.slain, R.active, Q.active, R.cooldown, Q.cooldown], [1, 0, null, null, REND_PROFILE.cooldownSlain, QUESTING_BEAST.cooldownSlain]);
  const paid = s.currency - cash, one = REND_PROFILE.rewardMarks + REND_PROFILE.rewardPerLevel * s.level; assert.ok(paid >= REND_PROFILE.rewardMarks && paid < one * 1.5, `one bounty (${paid})`);
}));

test('exact resume mid the second shift: the returning form, its count of two; the rise finishes; it never shifts a third time; deterministic', () => noRandom(() => {
  const ry = sectionFor(SEED, 'questingBeast', true, true);
  const run = (reload) => { const { g } = hunt(SEED, 'questingBeast', ry); let now = halve(g, 1000); now = step(g, now, BEAST_SHIFT.time + BEAST_SHIFT.after + .1); now = halve(g, now, .4);
    const q = live(g)[0]; assert.ok(q.questingBeast && q.beastShift, 'mid the second rise'); if (!reload) return JSON.stringify([g.save.questingBeast, g.save.worldBeasts[REND_ID]]);
    const snap = g.exportSnapshot(now); snap.unknownField = 'kept'; const g2: any = new Game(deserializeSave(serializeSave(snap)), now + 100); g2.paused = false; g2.save.session.paused = false; g2.rx = 20; g2.ry = ry; g2.loadArea('overworld', false);
    const s2 = g2.save, forms = live(g2); assert.equal(forms.length, 1, 'one beast'); const q2 = forms[0]; assert.ok(q2.questingBeast, 'the Questing Beast'); assert.equal(q2.id, 'questing-beast:1');
    assert.equal(s2.questingBeast.active.shifts, 2); assert.equal(s2.questingBeast.active.shifted, REND_KIND); assert.equal(s2.worldBeasts[REND_ID].active, null); assert.equal(s2.unknownField, 'kept');
    let n2 = now + 100; for (let i = 0; i < 90; i++) { n2 += 33; g2.player.hp = 1e9; g2.update(DT, idle, n2); } assert.ok(!q2.beastShift && !q2.untargetable, 'the rise finishes');
    q2.hp = Math.floor(q2.maxHp * .2); for (let i = 0; i < 10; i++) { n2 += 33; g2.player.hp = 1e9; g2.update(DT, idle, n2); } assert.equal(live(g2).length, 1); assert.ok(live(g2)[0] === q2, 'never a third');
    assert.equal(s2.worldBeasts[REND_ID].active, null); return null; };
  run(true); assert.equal(run(false), run(false), 'the same fight twice: the same records');
}));

test('the one-hit skip: a blow from above half straight to nothing fells it, no shift, its bounty paid; a blow past half that leaves it standing still asks', () => noRandom(() => {
  for (const from of ['questingBeast', REND_KIND]) {
    const ry = sectionFor(SEED, from, true, false), { g, s, e } = hunt(SEED, from, ry); let now = step(g, 1000, .2);
    e.hp = Math.floor(e.maxHp * .9); const dealt = g.mineBlow(e, e.maxHp * 50, now, false); assert.ok(dealt > e.maxHp * .5, 'more than half in one blow');
    assert.ok(e.dead && e.hp <= 0, 'felled'); assert.equal(beastShiftCheck(g), null, 'a dead beast never asks'); now = step(g, now, .5);
    assert.ok(!g.enemies.some((q) => !q.dead && (q.questingBeast || q.kind === REND_KIND)), `${from}: no other form rises, nothing revived`); assert.equal(e.hp <= 0 && e.dead, true);
    const own = from === 'questingBeast' ? s.questingBeast : s.worldBeasts[REND_ID], other = from === 'questingBeast' ? s.worldBeasts[REND_ID] : s.questingBeast;
    assert.deepEqual([own.slain, own.active, other.slain, other.active, own.shiftedAway || 0], [1, null, 0, null, 0]);
  }
  // from 90% to 20% in one blow (it lives): more than half its health in one blow, so it asks no roll and never shifts (Tim, 2027-01-01)
  { const ry = sectionFor(SEED, 'questingBeast', true, false), { g, s, e } = hunt(SEED, 'questingBeast', ry); let now = step(g, 1000, .2); e.hp = Math.floor(e.maxHp * .9); now = step(g, now, DT);
    g.mineBlow(e, e.hp - e.maxHp * .2, now, false); assert.ok(!e.dead && e.hp > 0); now = step(g, now, DT * 2); assert.ok(live(g)[0] === e, 'no shift'); assert.equal(s.questingBeast.active.shiftAsked, true); }
  // from 90% to 45% in one blow (less than half): it asks, and here shifts
  { const ry = sectionFor(SEED, 'questingBeast', true, false), { g, e } = hunt(SEED, 'questingBeast', ry); let now = step(g, 1000, .2); e.hp = Math.floor(e.maxHp * .9); now = step(g, now, DT);
    g.mineBlow(e, e.hp - e.maxHp * .45, now, false); assert.ok(!e.dead && e.hp > 0); now = step(g, now, DT * 2); assert.ok(live(g)[0]?.kind === REND_KIND, 'it shifts'); }
}));

// ---------------------------------------------------------------- the big-blow skip (Tim, 2027-01-01: "if you hit him with one hit and it
// takes him from 100 to like 48, that skips the transition ... from 90 to 40 it won't skip. In one hit it has to be more than fifty percent")
// The blow is the health lost between two checks (one frame): several hits in one frame count as one blow.
test('the big-blow skip: 100% to 48% in one blow asks no roll; 90% to 40% (exactly half) rolls; 100% to 49% in small blows rolls; deterministic', () => noRandom(() => {
  assert.equal(BEAST_SHIFT.skipBlow, .5);
  const fight = (from, path) => { const ry = sectionFor(SEED, from, true, false), { g, s, e } = hunt(SEED, from, ry); e.maxHp = 1000; e.hp = 1000; let now = step(g, 1000, .2);
    for (const hp of path) { e.hp = hp; now = step(g, now, DT); } now = step(g, now, .3);
    const own = from === 'questingBeast' ? s.questingBeast : s.worldBeasts[REND_ID];
    return { shifted: !live(g).includes(e), asked: !!(own.active?.shiftAsked || e.shiftAsked), skipped: !!e.shiftSkipped, g, s, e, rec: JSON.stringify([s.questingBeast, s.worldBeasts[REND_ID], g.enemies.map((q) => [q.id, q.kind, q.hp, q.dead])]) }; };
  for (const from of ['questingBeast', REND_KIND]) {
    const big = fight(from, [480]); assert.ok(!big.shifted && big.asked && big.skipped, `${from}: 100% to 48% in one blow skips the shift`); assert.ok(!big.e.dead && live(big.g)[0] === big.e, 'it fights on, unshifted');
    big.e.hp = 100; step(big.g, 5000, .3); assert.ok(live(big.g)[0] === big.e, 'asked once: lower still, it never shifts');
    const half = fight(from, [900, 400]); assert.ok(half.shifted && !half.skipped, `${from}: 90% to 40% is exactly half, not more: it rolls (and here shifts)`);
    const small = fight(from, [970, 940, 900, 860, 820, 780, 740, 700, 660, 620, 580, 540, 510, 490]); assert.ok(small.shifted && !small.skipped, `${from}: 100% to 49% in small blows rolls`);
    const notOne = fight(from, [700, 480]); assert.ok(notOne.shifted, `${from}: 100% to 70% then to 48%: no single blow past half, it rolls`);
    assert.equal(fight(from, [480]).rec, big.rec, 'deterministic'); assert.equal(fight(from, [900, 400]).rec, half.rec, 'deterministic');
  }
}));
