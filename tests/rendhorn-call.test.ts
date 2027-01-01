// The Shatterstar: the Rendhorn's call (Tim, 2027-01-01; rendhorn-call.ts REND_CALL). Earned only by the fight Rendhorn -> Questing Beast
// -> Rendhorn ending in the Rendhorn's fall (never Q->R->Q, R->Q, a single shift or none), once; blown, it answers once after a seeded
// 45-120 s (never at once), lands with a harmless shockwave and "Violence", fights her foes (world beasts included, at a share) and
// never harms her, then flies off after 60 s; its cold time; refusals that spend nothing (a dungeon, a town, a Rite, a scripted boss
// fight, the Questing Beast or a hostile Rendhorn fighting her); far domains answer; a pending call waits until she is somewhere it can
// answer; he walks with her into a town, and a dungeon ends his visit; exact resume; determinism; reduced motion; bounded; old saves.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { ensureWorldBeasts, WORLD_BEASTS } from '../src/world-beasts.ts';
import { REND_ID, REND_KIND, REND, beastShiftForms } from '../src/rendhorn.ts';
import { beastShiftRolls, beastShiftCheck } from '../src/rendhorn-hooks.ts';
import { REND_CALL, rendCallEarned, rendCallDelay, rendCallState, ensureRendCall, blowRendHorn, callPlaceOk, rendCallShown, kinFightOn, scriptedFight } from '../src/rendhorn-call.ts';
import { BUTTON_ITEMS } from '../src/spell-slots.ts';
import { BATTLE_SFX, SFX_NAMES } from '../src/battle-sfx.ts';
import { serializeSave, deserializeSave } from '../src/persistence.ts';

const idle = { state: { x: 0, y: 0 }, consume: () => false, held: () => false, reset() {} };
const DT = 1 / 30;
const noRandom = (fn) => { const r = Math.random; Math.random = () => { throw new Error('Math.random in the call'); }; try { return fn(); } finally { Math.random = r; } };
// A journey that has earned the horn, on an open-world section with no world beast about; `foes` of its own kept (else none).
function journey(o: any = {}) {
  const s: any = freshSave(); s.seed = o.seed || 'CALL-1'; s.level = 30; s.perception.aperture = 1e6; ensureWorldBeasts(s);
  for (const id of Object.keys(WORLD_BEASTS)) { s.worldBeasts[id].active = null; s.worldBeasts[id].cooldown = 1e9; } s.questingBeast.cooldown = 1e9;
  if (o.won !== false) { s.rendCall = { won: true }; ensureRendCall(s); }
  o.before?.(s);
  const g: any = new Game(o.save || s, 0); g.paused = false; g.save.session.paused = false; g.rx = o.rx ?? 20; g.ry = o.ry ?? 5; g.loadArea('overworld', false);
  if (!o.foes) g.enemies = g.enemies.filter((e) => e.worldBeast || e.questingBeast); else g.enemies = g.enemies.filter((e) => !e.dead);
  if (o.presentation) g.presentation = o.presentation;
  return { g, s: g.save, p: g.player };
}
function step(g, now, seconds, each = null) { const n = Math.round(seconds / DT); for (let i = 0; i < n; i++) { now += 1000 * DT; g.update(DT, idle, now); each?.(now); } return now; }
const keepHer = (g) => { g.player.hp = g.save.maxHp = 1e9; };
// Step until the visit's phase is `phase` (or give up after `max` s).
function until(g, now, test, max = 200, each = null) { const n = Math.round(max / DT); for (let i = 0; i < n; i++) { if (test()) return now; now += 1000 * DT; g.update(DT, idle, now); each?.(now); } assert.fail('never came'); }

test('the table: frozen; the horn is the Shatterstar; Tim\'s words exactly; a 45 s to 2 min answer, a minute\'s visit, a cold time; a key item on the Item slots; its sound', () => {
  assert.ok(Object.isFrozen(REND_CALL) && Object.isFrozen(REND_CALL.answer) && Object.isFrozen(REND_CALL.power) && Object.isFrozen(REND_CALL.moves));
  assert.equal(REND_CALL.name, 'Shatterstar'); assert.equal(REND_CALL.item, 'shatterstar');
  assert.equal(REND_CALL.text.blown, 'The horn note cleaves the heavens.'); assert.equal(REND_CALL.text.landed, 'Violence');
  assert.deepEqual([REND_CALL.answer.min, REND_CALL.answer.max], [45, 120]); assert.equal(REND_CALL.visit, 60); assert.ok(REND_CALL.cooldown >= 300);
  assert.deepEqual([...REND_CALL.sequence], [REND_KIND, 'questingBeast', REND_KIND]);
  assert.ok(!REND_CALL.moves.includes('rhRend'), 'never the Rend: its hold is for her'); assert.ok(!REND_CALL.moves.includes('rhSpiral') && !REND_CALL.moves.includes('rhBarrage'), 'no orbs flung round her');
  assert.ok(BUTTON_ITEMS.includes(REND_CALL.item), 'set on a preset\'s Item slot');
  assert.ok(SFX_NAMES.includes('hornCall') && BATTLE_SFX.sounds.hornCall); for (const k of Object.values(REND_CALL.sounds)) assert.ok(BATTLE_SFX.sounds[k], k);
  const main = readFileSync('src/main.ts', 'utf8'); assert.match(main, /shatterstar: '<svg/); assert.match(main, /shatterstar: "Shatterstar"/);
  for (const f of ['scripts/build.mjs', 'sw.js', 'proving-ground/sw.js']) assert.match(readFileSync(f, 'utf8'), /rendhorn-call/, f);
});

// ---------------------------------------------------------------- earning it
const fell = (cycle = 0) => ({ kind: REND_KIND, worldBeast: REND_ID, id: `world-beast:${REND_ID}:${cycle}` });
function huntSave(a) { const s: any = freshSave(); ensureWorldBeasts(s); s.worldBeasts[REND_ID].active = a; return s; }
test('earned only by Rendhorn -> Questing Beast -> Rendhorn ending in the Rendhorn\'s fall', () => {
  const R = REND_KIND, Q = 'questingBeast';
  assert.equal(rendCallEarned(huntSave({ rx: 1, ry: 1, tries: 0, shifts: 2, forms: [R, Q, R] }), fell()), true, 'R -> Q -> R');
  assert.equal(rendCallEarned(huntSave({ rx: 1, ry: 1, tries: 0, shifts: 2 }), fell()), true, 'a hunt saved before `forms`: read from its count (the forms alternate)');
  assert.equal(rendCallEarned(huntSave({ rx: 1, ry: 1, tries: 0 }), fell()), false, 'no shift');
  assert.equal(rendCallEarned(huntSave({ rx: 1, ry: 1, tries: 0, shifts: 1, forms: [Q, R] }), fell()), false, 'Q -> R: a single shift');
  // Q -> R -> Q and R -> Q end in the Questing Beast: its fall is never the Rendhorn's
  const sq: any = huntSave(null); sq.questingBeast = { cycle: 0, active: { rx: 1, ry: 1, shifts: 2, forms: [Q, R, Q] } };
  assert.equal(rendCallEarned(sq, { kind: 'questingBeast', questingBeast: true, id: 'questing-beast:0' }), false, 'Q -> R -> Q');
  assert.equal(rendCallEarned(sq, { kind: 'questingBeast', questingBeast: true, id: 'questing-beast:0' }), false, 'R -> Q');
  assert.deepEqual(beastShiftForms({ shifts: 1 }, Q), [R, Q]); assert.deepEqual(beastShiftForms({ shifts: 2 }, Q), [Q, R, Q]);
  assert.deepEqual(beastShiftForms({ shifts: 2, forms: [Q, Q, R] }, R), [R, Q, R], 'an inconsistent record is read from the count');
  assert.equal(rendCallEarned(huntSave({ rx: 1, ry: 1, shifts: 2, forms: [R, Q, R] }), { ...fell(), noRewards: true }), false, 'a fall that pays nothing');
  assert.equal(rendCallEarned(huntSave({ rx: 1, ry: 1, shifts: 2, forms: [R, Q, R] }), fell(3)), false, 'another hunt\'s beast');
  assert.equal(rendCallEarned(huntSave({ rx: 1, ry: 1, shifts: 2, forms: [R, Q, R] }), fell(), 'dungeon'), false, 'not in a dungeon');
});

test('the real fight: the Rendhorn shifts to the Questing Beast and back, and its fall gives the Shatterstar once, with a banner and a Journal line', () => noRandom(() => {
  const seed = 'CALL-EARN'; let ry = 4; while (!(beastShiftRolls(seed, REND_KIND, 0, 20, ry) && beastShiftRolls(seed, 'questingBeast', 0, 20, ry, 1))) ry++;
  const { g, s, p } = journey({ seed, won: false, ry, before: (s) => { s.worldBeasts[REND_ID].active = { rx: 20, ry, tries: 0 }; s.worldBeasts[REND_ID].cooldown = 0; s.questingBeast.cooldown = 0; } });
  let e = g.enemies.find((q) => q.kind === REND_KIND); assert.ok(e, 'the Rendhorn');
  g.enemies = [e]; e.aggro = true; p.x = e.x; p.y = e.y + 2; keepHer(g); let now = 1000;
  const shift = (x) => { x.hp = Math.floor(x.maxHp * .6); beastShiftCheck(g); x.hp = Math.floor(x.maxHp * .49); return beastShiftCheck(g); };
  const q = shift(e); assert.ok(q?.questingBeast, 'it became the Questing Beast'); now = step(g, now, 2, () => keepHer(g));
  assert.deepEqual(s.questingBeast.active.forms, [REND_KIND, 'questingBeast']);
  const r = shift(q); assert.ok(r && r.kind === REND_KIND, 'and the Rendhorn again'); now = step(g, now, 2, () => keepHer(g));
  assert.deepEqual(s.worldBeasts[REND_ID].active.forms, [REND_KIND, 'questingBeast', REND_KIND]);
  assert.equal(s.consumables[REND_CALL.item], undefined, 'not yet');
  r.hp = 0; r.dead = true; g.defeatEnemy(r);
  assert.equal(rendCallState(s).won, true); assert.equal(s.consumables[REND_CALL.item], 1, 'the horn, in the Pack');
  assert.ok(g.questNotices.some((n) => n.title === 'SHATTERSTAR'), 'its banner'); assert.ok(JSON.stringify(s.journal || s).includes('Shatterstar'), 'a Journal line');
  // once: a second such fall gives nothing more
  s.worldBeasts[REND_ID].active = { rx: 20, ry, tries: 0, shifts: 2, forms: [REND_KIND, 'questingBeast', REND_KIND] }; const n = g.questNotices.length;
  assert.equal(rendCallEarned(s, fell(s.worldBeasts[REND_ID].cycle)), false, 'granted once'); assert.equal(g.questNotices.length, n);
}));

// ---------------------------------------------------------------- blowing it
test('blown: one answer, a seeded 45 s to 2 min later (never at once), the same for the same journey and call; the note and its sound', () => noRandom(() => {
  for (let i = 0; i < 400; i++) { const d = rendCallDelay(`S${i}`, 1 + i % 5); assert.ok(d >= 45 && d <= 120, `${d}`); assert.equal(d, rendCallDelay(`S${i}`, 1 + i % 5)); }
  const spread = new Set(); for (let i = 0; i < 60; i++) spread.add(Math.round(rendCallDelay('SPREAD', i))); assert.ok(spread.size > 20, 'you never know when');
  const { g, s } = journey(); s.playSeconds = 500;
  const r = g.useButtonItem(REND_CALL.item, 1000); assert.equal(r, true); assert.equal(g.message, 'The horn note cleaves the heavens.');
  const st = rendCallState(s); assert.equal(st.pending, true); assert.equal(st.calls, 1); assert.equal(st.answerAt, 500 + rendCallDelay(s.seed, 1));
  assert.equal(s.consumables[REND_CALL.item], 1, 'never spent'); assert.ok(g.stormCues.some((c) => c.sound === 'hornCall'), 'the horn\'s sound'); assert.ok(g.rendNote, 'its note round her');
  assert.equal(g.useButtonItem(REND_CALL.item, 1000), false); assert.match(g.message, /coming/, 'one answer at a time'); assert.equal(rendCallState(s).calls, 1);
  let now = step(g, 1000, rendCallDelay(s.seed, 1) - 1); assert.equal(rendCallState(s).visiting, false, 'not before its time');
  now = until(g, now, () => rendCallState(s).visiting, 3); assert.ok(Math.abs(s.playSeconds - (500 + rendCallDelay(s.seed, 1))) < .1, 'when its time came');
}));

test('refused where he will not answer, spending nothing: a dungeon, a town, a Rite, a scripted boss fight, his own kind; a far domain and a world beast\'s fight answer', () => {
  const check = (fix, re) => { const { g, s } = journey(); s.playSeconds = 50; fix(g); const before = JSON.stringify(s.rendCall);
    const r = blowRendHorn(g); assert.equal(r.ok, false); assert.match(r.message, re); assert.equal(JSON.stringify(s.rendCall), before, 'nothing spent: no call, no cold time'); };
  check((g) => { g.area = 'dungeon'; }, /will not answer/);
  check((g) => { g.map.settlement = true; }, /will not answer/);
  check((g) => { g.rite = { key: 'x' }; }, /will not answer/);
  check((g) => { g.enemies.push({ id: 'gen', kind: 'calcineKeeper', calcine: true, aggro: true, hp: 10, maxHp: 10, x: 5, y: 5 }); }, /will not answer/);
  check((g) => { g.enemies.push({ id: 'questing-beast:0', kind: 'questingBeast', questingBeast: true, aggro: true, hp: 10, maxHp: 10, x: 5, y: 5 }); }, /fight itself/);
  check((g) => { g.enemies.push({ id: 'world-beast:rendhorn:0', kind: REND_KIND, worldBeast: REND_ID, aggro: true, hp: 10, maxHp: 10, x: 5, y: 5 }); }, /fight itself/);
  { const { g } = journey(); g.map.farDomain = 'questingBeast'; assert.equal(callPlaceOk(g), true, 'a far domain is open world'); }
  { const { g } = journey(); g.enemies.push({ id: 'world-beast:lightningGiant:0', kind: 'lightningGiant', worldBeast: 'lightningGiant', boss: true, aggro: true, hp: 10, maxHp: 10, x: 5, y: 5 });
    assert.equal(kinFightOn(g), false); assert.equal(scriptedFight(g), false); assert.equal(blowRendHorn(g).ok, true, 'a world beast\'s fight: he lives for it'); }
  { const { g, s } = journey({ won: false }); assert.equal(blowRendHorn(g).ok, false); assert.equal(s.rendCall, undefined); }
});

test('a pending answer waits while she is where he cannot come (a town, a dungeon), its time kept, and comes when she is out', () => {
  const { g, s } = journey(); let now = 1000; assert.equal(blowRendHorn(g).ok, true); const due = rendCallState(s).answerAt;
  g.map.settlement = true; now = step(g, now, due - s.playSeconds + 5); assert.equal(rendCallState(s).visiting, false, 'not into a town'); assert.equal(rendCallState(s).answerAt, due, 'the time kept');
  delete g.map.settlement; const a = g.area; g.area = 'dungeon'; now = step(g, now, 2); assert.equal(rendCallState(s).visiting, false, 'not into a dungeon'); g.area = a;
  now = step(g, now, DT * 2); assert.equal(rendCallState(s).visiting, true, 'out again: he comes');
});

// ---------------------------------------------------------------- the visit
test('he lands with a harmless shockwave ("Violence"), fights her foes, never harms her, is never a foe; after 60 s he flies off; the cold time', () => noRandom(() => {
  const { g, s, p } = journey({ foes: true }); const foes = g.enemies.filter((e) => !e.dead && !e.worldBeast); assert.ok(foes.length >= 2, 'foes about');
  const park = () => { foes.forEach((e, i) => { if (e.dead) return; e.x = p.x + 2.6 + (i % 3) * .5; e.y = p.y + (i % 2) - .5; e.aggro = true; e.hitStun = 5; e.attackCooldown = 5; }); };
  keepHer(g); let now = 1000; assert.equal(blowRendHorn(g).ok, true);
  const guard = () => { park(); keepHer(g); };
  const struck = []; const blow = g.rendCallBlow.bind(g); g.rendCallBlow = (e, ...a) => { struck.push({ e, among: g.enemies.includes(e) }); return blow(e, ...a); };
  const hurtBy = []; const packHurt = g.packHurt.bind(g); g.packHurt = (src, ...a) => { if (src?.rendAlly) hurtBy.push(src); return packHurt(src, ...a); };
  now = until(g, now, () => rendCallState(s).phase === 'fight', 200, guard);
  assert.equal(g.message, 'Violence'); assert.ok(g.questNotices.some((n) => n.detail === 'Violence'), 'his banner');
  assert.ok(g.stormCues.length <= REND_CALL.cues);
  const A = rendCallShown(g); assert.ok(A && A.rendAlly && A.kind === REND_KIND); assert.ok(!g.enemies.includes(A), 'never one of the section\'s creatures: not hers to strike or target, not a world beast\'s spawn');
  const d = Math.hypot(A.x - p.x, A.y - p.y); assert.ok(d < REND_CALL.walk.heel + 1.5, `beside her (${d.toFixed(2)})`);
  const t0 = s.playSeconds; now = until(g, now, () => rendCallState(s).phase === 'leave', 80, guard);
  assert.ok(Math.abs(s.playSeconds - t0 - REND_CALL.visit) < .2, `about a minute (${(s.playSeconds - t0).toFixed(2)} s)`);
  assert.ok(A.dealt > 0, 'he fought her foes'); assert.ok(foes.some((e) => e.dead || e.hp < e.maxHp), 'her foes took it');
  now = until(g, now, () => !rendCallState(s).visiting, 10, guard); assert.equal(rendCallShown(g), null, 'flown off'); assert.match(g.message, /gone into the sky/);
  assert.ok(struck.length > 0 && struck.every(({ e, among }) => among && e !== g.player && !e.rendAlly && !e.friendly && !e.townsfolk && !e.astralAllyOf), 'his blows only ever landed on her foes (the section\'s own hostile creatures, their summons included)'); assert.equal(hurtBy.length, 0, 'none of his blows, lava or orbs ever reached her');
  const end = s.playSeconds; assert.ok(Math.abs(rendCallState(s).readyAt - (end + REND_CALL.cooldown)) < .1, 'the cold time from the end of his visit');
  assert.equal(blowRendHorn(g).ok, false); assert.match(blowRendHorn(g).message, /still cold/); assert.equal(rendCallState(s).answerAt, null, 'cold: nothing spent');
  s.playSeconds = rendCallState(s).readyAt + 1; assert.equal(blowRendHorn(g).ok, true, 'warm again'); assert.equal(rendCallState(s).calls, 2);
  for (const k of ['lava', 'orbs', 'bursts']) assert.equal(A.rhFx[k].length, REND.caps[k], `${k}: its fixed pool`);
}));

test('a boss takes a share: he helps a world beast\'s fight, never wins it (about a tenth of its health in a visit)', () => {
  const s0: any = freshSave(); s0.seed = 'DUEL'; s0.level = 30; s0.perception.aperture = 1e6; ensureWorldBeasts(s0); s0.stats = { Might: 56, Finesse: 1, Focus: 1, Vigor: 28, Resolve: 28 };
  for (const id of Object.keys(WORLD_BEASTS)) { s0.worldBeasts[id].active = null; s0.worldBeasts[id].cooldown = 1e9; } s0.questingBeast.cooldown = 1e9; s0.worldBeasts.lightningGiant.active = { rx: 60, ry: 5, tries: 0 };
  s0.rendCall = { won: true, answerAt: 0 }; ensureRendCall(s0);
  const g: any = new Game(s0, 0); g.paused = false; s0.session.paused = false; g.rx = 60; g.ry = 5; g.loadArea('overworld', false);
  const e = g.enemies.find((q) => q.worldBeast === 'lightningGiant'); assert.ok(e); g.enemies = [e]; const p = g.player; e.x = p.x + 3; e.y = p.y; e.aggro = true;
  let now = 1000; for (let i = 0; i < 30 * 70 && (i < 60 || rendCallState(s0).visiting); i++) { now += 1000 * DT; keepHer(g); e.x = Math.max(2, Math.min(28, e.x)); g.update(DT, idle, now); }
  const share = (e.maxHp - Math.max(0, e.hp)) / e.maxHp; assert.ok(share > .04 && share < .2, `${(share * 100).toFixed(1)}% of its health`);
});

test('into a town with her he walks along, harming nothing; into a dungeon he will not go, and his visit ends cleanly', () => {
  const { g, s, p } = journey(); keepHer(g); let now = 1000; s.rendCall.answerAt = 0; now = until(g, now, () => rendCallState(s).phase === 'fight', 10);
  const A = g.rendAlly, left = s.rendCall.visit.left;
  const folk = { id: 'folk', kind: 'villager', townsfolk: true, friendly: true, hp: 30, maxHp: 30, x: p.x + 1, y: p.y + 1, aggro: false };
  g.map = { ...g.map, settlement: true }; g.enemies = [folk];
  now = step(g, now, 5, () => keepHer(g)); assert.equal(rendCallState(s).phase, 'fight', 'he came with her'); assert.equal(rendCallShown(g), A);
  assert.ok(s.rendCall.visit.left < left && s.rendCall.visit.left > left - 6, 'his minute runs on'); assert.equal(folk.hp, 30, 'nobody in town is his to strike'); assert.equal(A.rhRun?.move ?? null, null, 'no moves in town');
  assert.equal(blowRendHorn(g).ok, false);
  g.area = 'dungeon'; g.map = { ...g.map, settlement: false }; now = step(g, now, DT * 2); assert.equal(rendCallState(s).visiting, false, 'not into a dungeon: his visit ends');
  assert.ok(rendCallState(s).readyAt > s.playSeconds, 'its cold time from then'); assert.equal(rendCallShown(g), null);
});

test('exact resume: a pending answer and a visit under way survive a reload; a reload as he leaves ends it cleanly; unknown fields kept', () => {
  { const { g, s } = journey(); s.playSeconds = 100; blowRendHorn(g); s.rendCall.mystery = 7; const due = s.rendCall.answerAt;
    const back: any = deserializeSave(serializeSave(s)); assert.equal(back.rendCall.answerAt, due); assert.equal(back.rendCall.mystery, 7); assert.equal(back.consumables[REND_CALL.item], 1); }
  const { g, s } = journey(); keepHer(g); let now = 1000; s.rendCall.answerAt = 0; now = until(g, now, () => rendCallState(s).phase === 'fight', 10); now = step(g, now, 12, () => keepHer(g));
  const v = { ...s.rendCall.visit };
  const s2: any = deserializeSave(serializeSave(s)); assert.equal(s2.rendCall.visit.phase, 'fight');
  const g2: any = new Game(s2, 0); g2.paused = false; s2.session.paused = false; g2.rx = 20; g2.ry = 5; g2.loadArea('overworld', false); g2.enemies = g2.enemies.filter((e) => e.worldBeast);
  g2.update(DT, idle, 2000); const A2 = rendCallShown(g2); assert.ok(A2, 'he is back beside her');
  assert.ok(Math.abs(s2.rendCall.visit.left - (v.left - DT)) < .05, 'his time left'); assert.ok(Math.abs(A2.x - v.x) < .3 && Math.abs(A2.y - v.y) < .3, 'where he stood');
  const s3: any = deserializeSave(serializeSave(s)); s3.rendCall.visit.phase = 'leave'; ensureRendCall(s3);
  const g3: any = new Game(s3, 0); g3.rx = 20; g3.ry = 5; g3.loadArea('overworld', false); g3.update(DT, idle, 2000);
  assert.equal(s3.rendCall.visit, null, 'ended'); assert.ok(s3.rendCall.readyAt >= s3.playSeconds + REND_CALL.cooldown - .1);
  const s4: any = deserializeSave(serializeSave(s)); s4.rendCall.visit.phase = 'arrive'; const g4: any = new Game(s4, 0); g4.rx = 20; g4.ry = 5; g4.loadArea('overworld', false); g4.update(DT, idle, 2000);
  assert.equal(s4.rendCall.visit.phase, 'arrive', 'a reload mid-landing lands him again');
});

test('determinism: the same journey and call give the same answer, the same landing and the same fight', () => noRandom(() => {
  const run = () => { const { g, s, p } = journey({ foes: true, seed: 'DET-1' }); keepHer(g); let now = 1000; blowRendHorn(g); const out = [];
    for (let i = 0; i < 30 * 140; i++) { now += 1000 * DT; keepHer(g); g.update(DT, idle, now); if (i % 90 === 0) { const A = g.rendAlly; out.push(rendCallState(s).phase, A ? [Math.round(A.x * 100), Math.round(A.y * 100), Math.round(A.dealt)].join() : '-'); } } return out.join('|'); };
  assert.equal(run(), run());
}));

test('reduced motion: he fades in where he lands and out where he stands, no flight and no shake', () => {
  const { g, s } = journey({ presentation: { reduceMotion: true } }); keepHer(g); let now = 1000; s.rendCall.answerAt = 0; g.spinoShake = null;
  let maxAir = 0; now = until(g, now, () => rendCallState(s).phase === 'fight', 10, () => { maxAir = Math.max(maxAir, g.rendAlly?.rhAir || 0); });
  assert.equal(maxAir, 0, 'no flight'); assert.equal(g.spinoShake, null, 'no shake'); assert.ok(REND_CALL.arrive.fade < REND_CALL.arrive.time);
});

test('old saves: a journey without the horn carries nothing; migrateSave keeps a record whole, its unknown fields too; bad records are dropped', () => {
  const f: any = freshSave(); assert.equal(f.rendCall, undefined); assert.equal(f.consumables[REND_CALL.item], undefined);
  const raw: any = JSON.parse(JSON.stringify(freshSave())); raw.rendCall = { won: true, calls: '3', answerAt: 'x', readyAt: -5, visit: { phase: 'bogus' }, extra: { keep: 1 } };
  const m: any = migrateSave(raw); assert.deepEqual([m.rendCall.won, m.rendCall.calls, m.rendCall.answerAt, m.rendCall.readyAt, m.rendCall.visit], [true, 3, null, 0, null]); assert.deepEqual(m.rendCall.extra, { keep: 1 }); assert.equal(m.consumables[REND_CALL.item], 1);
  const bad: any = JSON.parse(JSON.stringify(freshSave())); bad.rendCall = 'nonsense'; assert.equal(migrateSave(bad).rendCall, undefined);
  const none: any = JSON.parse(JSON.stringify(freshSave())); assert.equal(migrateSave(none).rendCall, undefined);
});

// Tim 2027-01-01: "he can come into the Skylands... he's allowed to wreck the Skylands with you"; still never a dungeon or a Rite.
test('the Skylands answer the horn; a dungeon and a Rite do not', async () => {
  const { callPlaceOk, visitPlaceOk } = await import('../src/rendhorn-call.ts');
  const at = (area: string, map: any, rite = false) => ({ area, map, rite, player: { hp: 100, x: 5, y: 5 }, enemies: [] });
  assert.ok(callPlaceOk(at('dungeon', { skyland: true })), 'the Skylands: he answers');
  assert.ok(visitPlaceOk(at('dungeon', { skyland: true })), 'and a visit goes on there');
  assert.ok(!callPlaceOk(at('dungeon', {})), 'a dungeon: no');
  assert.ok(!callPlaceOk(at('overworld', {}, true)), 'a Rite: no');
  assert.ok(callPlaceOk(at('overworld', {})), 'the open world: yes');
});
