// The Watcher's arc, step 10 (docs/narrative-bible.md section 9, "The two endings", "After either ending"; 2026-12-15): the Watcher's
// Mantle, Through the Gate's gift (a form: its sight, its freeze and its fold, their caps, its time and rest; its body in both views and in
// the Wardrobe), and the eye reopening at 2500 and then 4000 on unexplored ground with new Lidwarden sites (watch-keeps), one stage
// higher; exact resume with the Mantle on and mid-fight at a reopened eye; migration; and the sweep: no ground generates differently
// but a reopened eye's keeps.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { travelerPlan } from '../src/travelers.ts';
import { READING_ORDER, hearLine } from '../src/lore.ts';
import { RECITATIONS } from '../src/recitations.ts';
import { SECOND_WAYFARER } from '../src/second-wayfarer.ts';
import { stageOf, STAGES } from '../src/stages.ts';
import { MANTLE_SKIN, bodyLook, ownsSkin, cosmetic, giftSkin, COSMETIC_GIFTS } from '../src/cosmetics.ts';
import { wardrobeArmourRows } from '../src/wardrobe.ts';
import { HERO_BODY_KITS } from '../src/close-view-hero.ts';
import { CLOSE_VIEW_MANTLE_KIT, CLOSE_VIEW_MANTLE_KIT_TRIANGLES, CLOSE_VIEW_CALLOW_KIT_TRIANGLES, CLOSE_VIEW_WAYFARER_KIT_TRIANGLES, CLOSE_VIEW_MANTLE } from '../src/close-view-player-forms.ts';
import { ensureWatcher, uncutKey, watcherKnown, WATCHER_ARC, watcherReopenedCount, watcherEyeTarget } from '../src/watcher-arc.ts';
import { eyeWayMessage } from '../src/watcher-eye.ts';
import { passWatcherSlash } from '../src/watcher-slash.ts';
import { passWatcherTools } from '../src/watcher-tools.ts';
import { wayToEye, bearingWord } from '../src/watcher-lid.ts';
import { watcherQuestTarget, watcherLead } from '../src/watcher-gate.ts';
import { immersionMax } from '../src/immersion.ts';
import { WATCHER_FIGHT, WATCHER_LIVES, watcherEyeOpen, watcherArenaFor, tuneWatcher, generateWatcherArena } from '../src/watcher-fight.ts';
import { WATCHER_MANTLE, grantMantle, takeUpMantle, tickMantle, mantleOn, mantleHeld, mantleResting, mantleFoldTo } from '../src/watcher-mantle.ts';
import { WATCHER_REOPEN, watcherReopenDue, chooseReopen, settleReopen, reopenKeepSite, reopenScale } from '../src/watcher-reopen.ts';

import { mainSource } from "./main-source.ts";
const A = WATCHER_ARC.mantle, Wm = WATCHER_MANTLE, src = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const fresh = (seed) => { const s = freshSave(); s.seed = seed; return s; };
const copy = (s) => JSON.parse(JSON.stringify(s));
const load = (s, rx, ry) => { const g = new Game(s, 0); g.rx = rx; g.ry = ry; g.loadArea('overworld', false); return g; };
const idle = { state: { x: 0, y: 0 }, consume: () => false, held: () => false, reset() {} };
const out = (q) => Math.sqrt(q.rx * q.rx + q.ry * q.ry);
function atEye(seed) {
  const s = fresh(seed); s.lore.bells = '1'; uncutKey(s, 'bells'); s.farArray.listeners = 3;
  let g = null; for (let k = 0; k < 400 && !g; k++) { const rx = 1000 + k, ry = 200 + (k % 5); if (travelerPlan(seed, rx, ry, false)) g = load(s, rx, ry); }
  assert.equal(g.beginWatcherQuest(), true);
  s.calcine = { ...(s.calcine || {}), mitre: { stair: true, crown: { felled: true, lens: true } } }; g.holdQueensLens();
  g.watcherEyeWay(eyeWayMessage(s, 'sewer', null)); assert.equal(passWatcherSlash(s, 'seam'), true); assert.equal(passWatcherTools(s, 'dig'), true);
  s.scenes.pending = null; s.scenes.waiting = [];
  return s;
}
const hidden = (s) => { s.lore.pages = Object.fromEntries(READING_ORDER.map((id) => [id, 'x'])); s.farArray.ending = 'open';
  s.lore.second = { begun: 'x', trail: Array.from({ length: SECOND_WAYFARER.sightings }, (_, i) => ({ rx: 20 + i * 4, ry: 3 + i })), found: SECOND_WAYFARER.sightings, passed: [], suit: true };
  for (let i = 0; i < RECITATIONS.silverkey.length; i++) hearLine(s, 'silverkey', i); return s; };
function walkTo(s, T) { const k = load(s, T.rx - 1, T.ry); k.enemies = []; k.player.x = 31; k.player.y = 16; k.transitionSection(1, 0); return k; }
const boss = (g) => g.enemies.find((q) => q.watcherBoss);
function run(g, seconds, now = { t: 5000 }, at = { x: 16, y: 25 }) {
  for (let i = 0; i < Math.round(seconds * 30); i++) { now.t += 1000 / 30; if (at) { g.player.x = at.x; g.player.y = at.y; } g.player.invulnerableUntil = now.t + 1e6; /* the Watcher at the Questing Beast's strength (Tim, 2026-12-30) fells a fresh Wayfarer this far out with one blow */ g.update(1 / 30, idle, now.t); g.player.hp = 1e7; g.player.invulnerableUntil = 0; }
  return now;
}
// Struck down on every life (Tim, 2026-12-30: three lives; a blow that would end life I or II is held, watcher-fight.ts watcherLifeHold).
const fellAll = (g, e) => { for (let k = 0; k < WATCHER_LIVES; k++) { e.hp = 0; e.dead = true; g.defeatEnemy(e); } };
// Fell the eye open now (struck) and wake at the Refuge; then Immersion one deeper, so the next eye opens (Tim, 2026-12-30: "if you
// want to kill him again, you have to at least raise the immersion level by one"; watcher-depth.ts).
function fell(s) { const g = walkTo(s, watcherEyeTarget(s)); assert.equal(g.area, 'dungeon'); s.scenes.pending = null; s.scenes.waiting = []; const e = boss(g); fellAll(g, e); run(g, 2 / 30, { t: 9000 }, null); assert.equal(g.area, 'overworld'); s.scenes.pending = null; s.scenes.waiting = []; const n = s.watcher.felled; s.immersion = { unlocked: n, level: n }; return g; }
// A Wayfarer with the Mantle, standing at (x, y) with nothing round them (the pure tick's world).
function bench(save, { at = { x: 10, y: 10 } } = {}) {
  const w = { dt: 1 / 30, player: { x: at.x, y: at.y }, projectiles: [], enemies: [], objects: [], marks: Object.assign([], { n: 0 }) };
  const tick = (seconds) => { for (let i = 0; i < Math.round(seconds * 30); i++) { const r = tickMantle(save, w); if (r === 'off') w.off = true; for (const q of w.projectiles) { q.x += q.dx * q.speed / 30; q.y += q.dy * q.speed / 30; } w.projectiles = w.projectiles.filter((q) => !q.dead); } };
  return { w, tick };
}
const shot = (x, y, damage = 20) => ({ id: `h${x},${y}`, x, y, dx: 0, dy: 0, speed: 0, life: 9, damage, hostile: true, path: 'straight', age: 0, hits: {} });

test('the tables: the Mantle is the bible\'s first draft; the eye reopens at 2500 and 4000; the record\'s cap matches', () => {
  assert.deepEqual({ ...A }, { duration: 20, cooldown: 120, sight: 6, freeze: 10, fold: 4, foldEvery: 6 });
  assert.deepEqual([...WATCHER_ARC.reopen.at], [2500, 4000]); assert.ok(WATCHER_ARC.reopen.stage.health > 0 && WATCHER_ARC.reopen.stage.damage > 0);
  // Tim, 2026-12-30: past the two reopenings, each re-fight at a deeper Immersion settles its own moved eye (watcher-depth.ts), so the
  // count is capped at the reopenings plus Immersion's top level, no longer at the reopenings alone.
  assert.equal(watcherReopenedCount({ watcher: { reopened: Array(20).fill(1) } }), WATCHER_ARC.reopen.at.length + immersionMax(), 'the count is capped');
  assert.deepEqual(reopenScale(0), { health: 1, damage: 1 }); assert.ok(reopenScale(1).health > 1 && reopenScale(2).health > reopenScale(1).health);
  assert.equal(Wm.caps.marks >= 8 && Wm.caps.marks <= 32, true); assert.ok(A.freeze === WATCHER_FIGHT.caps.frozen, 'the Listener\'s mirror\'s 10');
  for (const f of ['src/watcher-mantle.ts', 'src/watcher-reopen.ts', 'src/watcher-fight-render.ts']) assert.equal(/Math\.hypot\(|Math\.random\(/.test(src(f)), false, f);
});

test('Through the Gate gives the Mantle and its skin; it joins the Wardrobe; struck, the Lid gives neither', () => {
  const lid = atEye('W10-LID'); fell(lid); assert.equal(mantleHeld(lid), false); assert.equal(ownsSkin(lid, MANTLE_SKIN), false);
  const s = hidden(atEye('W10-GIFT')), g = walkTo(s, s.watcher.target), e = boss(g); s.scenes.pending = null;
  fellAll(g, e); const t = g.map.objects.find((o) => o.kind === 'watcherTouch'); /* its last breath comes on its last life (Tim, 2026-12-30) */ g.player.x = t.x; g.player.y = t.y; assert.equal(g.interact(null, t.id).gate, true);
  assert.equal(mantleHeld(s), true); assert.deepEqual(s.watcher.mantle, { ready: true, left: 0, rest: 0, frozen: [], throwIn: 0, foldIn: 0, seq: 0 }); assert.equal(ownsSkin(s, MANTLE_SKIN), true);
  assert.ok(g.questNotices.some((n) => n.title === Wm.text.name.toUpperCase())); assert.equal(grantMantle(s), false, 'once');
  const c = cosmetic(MANTLE_SKIN); assert.ok(giftSkin(MANTLE_SKIN) && COSMETIC_GIFTS.includes(c)); assert.equal(c.from, 'watcher'); assert.equal(c.type, 'armour');
  assert.ok(wardrobeArmourRows(s)[0].skins.some((q) => q.id === MANTLE_SKIN && q.owned)); assert.ok(!wardrobeArmourRows(lid)[0].skins.some((q) => q.id === MANTLE_SKIN), 'a gift is listed only once owned');
  // its body: Callow's cut and plate, recoloured (no new triangles); the face dark, the slit lit as the eye
  assert.equal(HERO_BODY_KITS.mantle, CLOSE_VIEW_MANTLE_KIT); assert.equal(CLOSE_VIEW_MANTLE_KIT_TRIANGLES, CLOSE_VIEW_CALLOW_KIT_TRIANGLES); assert.ok(CLOSE_VIEW_MANTLE_KIT_TRIANGLES <= CLOSE_VIEW_WAYFARER_KIT_TRIANGLES);
  const face = CLOSE_VIEW_MANTLE_KIT.filter((p) => p.node === 3); assert.ok(face.some((p) => p.color === CLOSE_VIEW_MANTLE.colors.eye && p.glow > 1)); assert.ok(face.every((p) => p.color === CLOSE_VIEW_MANTLE.colors.eye || p.color === CLOSE_VIEW_MANTLE.colors.dark));
  assert.match(mainSource(), /WATCHER_MANTLE\.text\.take/, 'taken up from the Wardrobe');
});

test('the form: taken up for its time, its body drawn over anything worn, then it rests; refused inside the suit', () => {
  const s = fresh('W10-FORM'); assert.equal(takeUpMantle(s).ok, false); s.watcher.ascended = true; s.watcher.felled = 1; ensureWatcher(s); assert.equal(mantleHeld(s), true, 'given on load to one through the gate');
  assert.equal(ownsSkin(s, MANTLE_SKIN), true); assert.equal(bodyLook(s).kit, '', 'not worn: the plain body');
  assert.equal(takeUpMantle(s, true).message, Wm.text.suited);
  const r = takeUpMantle(s); assert.equal(r.ok, true); assert.equal(r.message, Wm.text.on); assert.equal(s.watcher.mantle.left, A.duration); assert.equal(mantleOn(s), true);
  assert.equal(bodyLook(s).kit, 'mantle'); assert.equal(bodyLook(s).std.suit.eye, '#ece6ff'); assert.equal(takeUpMantle(s).message, Wm.text.already);
  const B = bench(s); B.tick(A.duration - .5); assert.equal(mantleOn(s), true); B.tick(.6); assert.equal(B.w.off, true); assert.equal(mantleOn(s), false);
  assert.ok(Math.abs(mantleResting(s) - A.cooldown) < .2, `${mantleResting(s)}`); assert.match(takeUpMantle(s).message, /resting/); assert.equal(bodyLook(s).kit, '');
  B.tick(A.cooldown + .1); assert.equal(mantleResting(s), 0); assert.equal(takeUpMantle(s).ok, true);
  // in the Game: the frame counts it down, a paused frame does not
  const g = load(s, 3, 3), left = s.watcher.mantle.left; g.paused = true; g.update(1 / 30, idle, 5000); assert.equal(s.watcher.mantle.left, left); g.paused = false; g.update(1 / 30, idle, 5033); assert.ok(s.watcher.mantle.left < left);
});

test('freeze: shots that come near stop round the Wayfarer, at most ten; they go back at the nearest foe at their share; held while there is none', () => {
  const s = fresh('W10-FREEZE'); grantMantle(s); takeUpMantle(s); const B = bench(s), p = { x: 10.5, y: 10.52 };
  for (let i = 0; i < 14; i++) B.w.projectiles.push(shot(p.x + Math.cos(i) * .5, p.y + Math.sin(i) * .5));
  B.w.projectiles.push(shot(p.x + 3, p.y), { ...shot(p.x, p.y), hostile: false, id: 'mine' });
  B.tick(1 / 30); const m = s.watcher.mantle; assert.equal(m.frozen.length, A.freeze); assert.equal(B.w.projectiles.filter((q) => q.hostile).length, 5, 'four past the cap and the far one fly on'); assert.ok(B.w.projectiles.some((q) => q.id === 'mine'), 'its own shots untouched');
  B.tick(Wm.hold + 1); assert.equal(m.frozen.length, A.freeze, 'no one to give them back to: held');
  B.w.enemies.push({ id: 'foe', x: 14, y: 10, hp: 10 }); B.tick(Wm.hold + Wm.every * 2.5);
  const back = B.w.projectiles.filter((q) => q.mantleShot); assert.ok(back.length >= 2 && back.length <= A.freeze, `${back.length}`); assert.ok(back.every((q) => !q.hostile && q.damage === Math.round(20 * Wm.share) && q.dx > .9));
  B.w.enemies[0].dead = true; const before = m.frozen.length; B.tick(1); assert.equal(m.frozen.length, before, 'a fallen foe takes none');
  B.tick(A.duration); assert.deepEqual(s.watcher.mantle.frozen, [], 'when the form ends the rest fall away');
});

test('sight: foes within six tiles, hidden ones too, and hidden ways, into one pool made once; at most its cap', () => {
  const s = fresh('W10-SIGHT'); grantMantle(s); takeUpMantle(s); const B = bench(s);
  B.w.enemies.push({ id: 'near', x: 14, y: 10, hp: 5 }, { id: 'hid', x: 10, y: 14, hp: 5, hidden: true }, { id: 'far', x: 20, y: 10, hp: 5 }, { id: 'dead', x: 11, y: 10, hp: 0, dead: true }, { id: 'friend', x: 11, y: 11, hp: 5, friendly: true });
  B.w.objects.push({ id: 'secret', x: 12, y: 8, secretDoor: true }, { id: 'short', x: 8, y: 12, state: 'hidden' }, { id: 'door', x: 9, y: 9, state: 'open' }, { id: 'far-way', x: 30, y: 30, state: 'hidden' });
  B.tick(1 / 30); const M = B.w.marks; assert.equal(M.n, 4); assert.deepEqual(M.slice(0, 4).map((q) => q.kind).sort(), ['foe', 'foe', 'way', 'way']);
  const first = M[0]; for (let i = 0; i < 40; i++) B.w.enemies.push({ id: `pack${i}`, x: 10 + (i % 5), y: 10 + (i % 3), hp: 5 }); B.tick(1 / 30);
  assert.equal(M.n, Wm.caps.marks); assert.equal(M.length, Wm.caps.marks, 'the pool never grows past its cap'); assert.equal(M[0], first, 'the same records, reused');
  B.tick(A.duration); assert.equal(M.n, 0, 'nothing sensed once it ends');
});

test('fold: a dodge folds up to four tiles along it, never through what cannot be stood on, once every six seconds', () => {
  const s = fresh('W10-FOLD'); grantMantle(s); assert.equal(mantleFoldTo(s, 5, 5, 1, 0, () => true), null, 'only while the form is on'); takeUpMantle(s);
  assert.deepEqual(mantleFoldTo(s, 5, 5, 1, 0, () => true), { x: 5 + A.fold, y: 5 });
  assert.deepEqual(mantleFoldTo(s, 5, 5, 1, 0, (x) => x < 7.6), { x: 7.5, y: 5 }, 'stops short of the wall, never through it');
  assert.equal(mantleFoldTo(s, 5, 5, 1, 0, (x) => x < 5.6), null, 'less than a short way: no fold');
  // in the Game: the dodge with the Mantle on folds, and the next within six seconds does not
  const g = load(s, 3, 3), p = g.player, w = g.map.width || 32;
  let at = null; for (let y = 4; y < 28 && !at; y++) for (let x = 3; x < 20 && !at; x++) { let ok = true; for (let k = 0; k <= 6; k++) { const t = g.map.tiles[y * w + x + k]; if (!t || t.blocked || t.environment || t.structure || /water|lava|pit|chasm|void/i.test(String(t.kind)) || Number(t.elev) > 0) ok = false; } if (ok) at = { x, y }; }
  assert.ok(at, 'open ground');
  const press = (t) => { let n = 1; g.update(1 / 30, { state: { x: 1, y: 0 }, consume: (k) => k === 'dodge' && n-- > 0, held: () => false, reset() {} }, t); };
  p.x = at.x; p.y = at.y; p.stamina = 999; g.enemies = []; press(6000); assert.equal(g.message, Wm.text.fold); assert.ok(p.x - at.x >= A.fold - .6, `${p.x - at.x}`); assert.equal(s.watcher.mantle.foldIn > A.foldEvery - .1, true);
  const x1 = p.x; p.x = at.x; p.y = at.y; p.dodgeUntil = 0; g.message = ''; press(7000); assert.notEqual(g.message, Wm.text.fold, 'not again so soon'); void x1;
});

test('exact resume with the Mantle on: its time, its rest, the shots it holds, its fold\'s wait', () => {
  const s = fresh('W10-RESUME'); grantMantle(s); takeUpMantle(s); const B = bench(s); for (let i = 0; i < 4; i++) B.w.projectiles.push(shot(10.5 + i * .1, 10.6)); B.tick(.2); s.watcher.mantle.foldIn = 3.3;
  const m0 = copy(s.watcher.mantle); assert.equal(m0.frozen.length, 4);
  const s2 = migrateSave(copy(s)); assert.deepEqual(s2.watcher.mantle, m0);
  const B2 = bench(s2); B.tick(2); B2.tick(2); assert.deepEqual(s2.watcher.mantle, s.watcher.mantle, 'and runs on alike');
  // damaged records normalise; unknown fields kept
  const d = copy(s); d.watcher.felled = 1; d.watcher.ascended = true; d.watcher.mantle = { ready: 'x', left: 999, rest: -4, frozen: [{ x: 'a' }, { x: 1, y: 2, damage: 0 }], foldIn: 99, kept: 7 }; const m = migrateSave(d).watcher.mantle;
  assert.deepEqual(m, { ready: true, left: A.duration, rest: 0, frozen: [{ x: 1, y: 2, damage: 1 }], throwIn: 0, foldIn: A.foldEvery, seq: 0, kept: 7 });
  assert.ok(!('mantle' in migrateSave(fresh('W10-RESUME2')).watcher), 'absent stays absent');
  const e = fresh('W10-RESUME3'); e.watcher.mantle = { ready: 'yes', left: 5 }; assert.ok(!('mantle' in migrateSave(e).watcher), 'never held without being given');
});

test('the eye reopens at 2500, then 4000, on unexplored ground with new keeps, one stage higher; after the third, it stays shut', () => {
  const s = atEye('W10-REOPEN'), T1 = { ...s.watcher.target };
  let g = walkTo(s, T1); const hp0 = boss(g).maxHp; assert.equal(watcherReopenDue(s), false);
  fell(s); const R1 = s.watcher.reopened[0]; assert.equal(watcherReopenedCount(s), 1); assert.equal(R1.at, 2500); assert.ok(out(R1.target) >= 2500 && out(R1.target) <= 2500 + WATCHER_REOPEN.span + 10, `${out(R1.target)}`);
  assert.equal(R1.sites.length, WATCHER_REOPEN.keeps.length); for (const q of [R1.target, ...R1.sites]) assert.ok(!s.atlas[`${q.rx},${q.ry}`] && !s.explored?.[`${q.rx},${q.ry}`], 'unexplored ground');
  assert.equal(watcherEyeOpen(s), true); assert.deepEqual(watcherQuestTarget(s), R1.target); assert.equal(watcherLead(s).detail, 'It is open again, farther out. The fires run out to it.');
  assert.ok(s.narrative.journal.some((j) => j.recordId === 'watcher-reopen:1' && j.title === WATCHER_ARC.heading)); assert.ok(watcherKnown(s).some((k) => k.journal === WATCHER_REOPEN.text.lines[0]));
  assert.equal(walkTo(s, T1).area, 'overworld', 'the first eye\'s section is ground now');
  // each site holds a tended shrine, pinned, its line once; no Dig there (that was the first eye's way)
  for (const S of R1.sites) { const k = load(s, S.rx, S.ry), t = k.map.objects.find((o) => o.kind === 'watcherTomb' && o.where === 'shrine'); assert.ok(t, 'a shrine at the site'); assert.equal(s.atlas[`${S.rx},${S.ry}`].lidSite, 'tended'); assert.ok(!(t.actions || []).some((a) => /dig/i.test(a))); }
  assert.equal(s.narrative.journal.filter((j) => j.recordId === 'watcher-reopen:tended').length, 1); assert.ok(WATCHER_REOPEN.text.tended.length > 40);
  // a keep stands up beside a site where one fits (never on it), pinned; its fires point out to the reopened eye
  let keep = null, at = -1;
  for (let j = 0; j < R1.sites.length && !keep; j++) { const S = R1.sites[j]; for (let dy = -WATCHER_REOPEN.ring; dy <= WATCHER_REOPEN.ring && !keep; dy++) for (let dx = -WATCHER_REOPEN.ring; dx <= WATCHER_REOPEN.ring && !keep; dx++) { if (!dx && !dy) continue; const k = load(s, S.rx + dx, S.ry + dy); if (k.map.watchKeep) { keep = { rx: S.rx + dx, ry: S.ry + dy }; at = j; } } }
  assert.ok(keep, 'a keep stood up beside a site'); assert.deepEqual(s.watcher.reopened[0].keeps[at], keep); assert.equal(s.atlas[`${keep.rx},${keep.ry}`].lidSite, 'keep');
  assert.equal(reopenKeepSite(s, keep.rx + 1, keep.ry), -1, 'one keep a site'); assert.ok(load(s, keep.rx, keep.ry).map.watchKeep, 'it stands from its pin');
  assert.equal(wayToEye(s, keep.rx, keep.ry), bearingWord(Math.atan2(R1.target.ry - keep.ry, R1.target.rx - keep.rx)));
  // the reopened eye: its own arena, one stage higher
  g = walkTo(s, R1.target); assert.equal(g.areaId(), watcherArenaFor(s)); assert.equal(g.map.watcherArena.n, 1); assert.ok(boss(g).maxHp > hp0, `${boss(g).maxHp} > ${hp0}`);
  const st = stageOf(s); fell(s); assert.equal(stageOf(s), st + STAGES.watched); const R2 = s.watcher.reopened[1]; assert.equal(R2.at, 4000); assert.ok(out(R2.target) >= 4000);
  assert.deepEqual(watcherQuestTarget(s), R2.target); assert.ok(s.narrative.journal.some((j) => j.recordId === 'watcher-reopen:2'));
  fell(s); assert.equal(s.watcher.felled, 3); assert.equal(watcherReopenedCount(s), 2); assert.equal(watcherReopenDue(s), true, 'Tim, 2026-12-30: fell() went one Immersion deeper, so the next eye, a re-fight\'s, is due'); s.immersion.level = 2; assert.equal(watcherReopenDue(s), false);
  // Tim, 2026-12-30: past the reopenings the next eye is a re-fight's: settled only at a deeper Immersion than the last fell at, and moved
  // beyond her farthest ground (watcher-depth.ts, tests/watcher-three.test.ts); before, it stayed shut for good after the third.
  s.immersion.level = 2; assert.equal(watcherEyeOpen(s), false); assert.equal(watcherQuestTarget(s), null); assert.equal(walkTo(s, R2.target).area, 'overworld');
  s.immersion.level = 3; load(s, 5, 5); assert.equal(watcherReopenedCount(s), 3); assert.equal(watcherEyeOpen(s), true); assert.notDeepEqual(watcherQuestTarget(s), R2.target); assert.equal(watcherArenaFor(s).endsWith(':3'), true);
  // tuned from its arena's count
  const t0 = tuneWatcher({}, s, {}, 0), t2 = tuneWatcher({}, s, {}, 2); assert.ok(t2.maxHp > t0.maxHp && t2.damage >= t0.damage);
});

test('a journey that ended before this step reopens on its next section; the choice is fixed for the seed and never re-rolled', () => {
  const s = atEye('W10-LATE'); s.watcher.felled = 1; s.watcher.woke = true; assert.equal(watcherReopenDue(s), true);
  const pred = { explored: () => false, section: () => true }; const a = chooseReopen(s, 0, pred), b = chooseReopen(copy(s), 0, pred); assert.deepEqual(a, b);
  load(s, 5, 5); assert.equal(watcherReopenedCount(s), 1); const R = copy(s.watcher.reopened[0]); load(s, 6, 5); assert.deepEqual(s.watcher.reopened[0], R, 'kept');
  assert.equal(settleReopen(s, pred), null, 'not again');
  // explored ground is never chosen: the eye walks out past it
  const t = atEye('W10-LATE'); t.watcher.felled = 1; const first = chooseReopen(t, 0, pred).target; const walked = chooseReopen(t, 0, { explored: (rx, ry) => rx === first.rx && ry === first.ry, section: () => true }).target;
  assert.notDeepEqual(walked, first); assert.ok(out(walked) > out(first));
});

// Tim, 2026-12-30 ("you can't save mid-fight, you have to complete the full fight"): a save made mid-fight no longer resumes it; it
// loads a fresh fight at the same eye, its own stage, on the floor as laid (tests/watcher-three.test.ts covers every life).
test('mid-fight at a reopened eye, a save loads a fresh fight at that eye, one stage higher', () => {
  const s = atEye('W10-MID'); fell(s); const R = s.watcher.reopened[0].target, g = walkTo(s, R), e = boss(g); s.scenes.pending = null;
  run(g, 2); e.hp = Math.round(e.maxHp * .45); run(g, WATCHER_FIGHT.turn + 3, { t: 20000 }, { x: 12, y: 22 });
  g.snapshotArea(false); const s2 = migrateSave(copy(s)), g2 = new Game(s2, 0); g2.rx = g.rx; g2.ry = g.ry; g2.loadArea('dungeon', false);
  const e2 = boss(g2); assert.equal(g2.map.watcherArena.n, 1); assert.equal(e2.hp, e2.maxHp); assert.equal(e2.watcherFight.life, 1); assert.equal(e2.watcherFight.total, e.watcherFight.total, 'its health as the eye was tuned'); assert.equal(e2.watcherRing, e.watcherRing);
  assert.equal(JSON.stringify(g2.map.tiles), JSON.stringify(generateWatcherArena(s2.seed, g2.areaId()).tiles));
});

test('migration: the reopenings normalised (a broken one cuts the list there), absent stays absent, unknown fields kept', () => {
  const s = fresh('W10-MIG'); assert.ok(!('reopened' in migrateSave(copy(s)).watcher));
  s.watcher = { ...s.watcher, reopened: [{ at: '2500', target: { rx: 3, ry: 4 }, sites: [{ rx: 1, ry: 1 }, { rx: 'x' }], keeps: [{ rx: 1, ry: 2 }, 5], extra: 1 }, { target: null }, { target: { rx: 9, ry: 9 }, sites: [] }] };
  const m = migrateSave(copy(s)).watcher.reopened; assert.equal(m.length, 1); assert.deepEqual(m[0], { at: 2500, target: { rx: 3, ry: 4 }, sites: [{ rx: 1, ry: 1 }], keeps: [{ rx: 1, ry: 2 }], extra: 1 });
});

test('the sweep: with an eye reopened, every section generates as it would without, but a reopened eye\'s keeps', () => {
  const s = atEye('W10-SWEEP'); fell(s); const R = s.watcher.reopened[0];
  const none = copy(s); none.watcher.reopened = [{ ...copy(R), keeps: R.sites.map(() => ({ rx: 0, ry: 0 })) }]; // every keep already stood elsewhere: nothing to lay
  const hash = (g) => JSON.stringify({ t: g.map.tiles, o: g.map.objects.map((o) => (o.reciter ? { id: o.id, reciter: o.reciter, x: o.x, y: o.y } : { ...o, talk: undefined })), e: g.map.enemySpawns });
  const list = []; for (const S of R.sites) for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) list.push({ rx: S.rx + dx, ry: S.ry + dy });
  for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) list.push({ rx: R.target.rx + dx, ry: R.target.ry + dy });
  for (let i = 0; i < 30; i++) list.push({ rx: 900 + i * 11, ry: -300 + i * 23 });
  const a = copy(s), b = copy(none); let same = 0, keeps = 0;
  for (const q of list) { const ha = hash(load(a, q.rx, q.ry)), hb = hash(load(b, q.rx, q.ry)), pin = a.atlas[`${q.rx},${q.ry}`]?.lidSite; if (pin === 'keep') { keeps++; assert.notEqual(ha, hb); continue; } if (pin === 'tended') { assert.equal(hb, ha, 'the tended shrine is in both: the sites are the same'); continue; } assert.equal(ha, hb, `${q.rx},${q.ry}`); same++; }
  assert.ok(keeps >= 1 && keeps <= R.sites.length, `${keeps} keeps`); assert.ok(same >= 180, `${same}`);
  // the reopened eye's own section: walked into, the arena; after it ends, the ground it always was
  assert.equal(walkTo(copy(s), R.target).map.recipe, 'watcher-arena');
});
