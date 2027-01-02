// The Shatterstar: the Rendhorn's call (Tim, 2027-01-01; rendhorn-call.ts REND_CALL). Earned only by the fight Rendhorn -> Questing Beast
// -> Rendhorn ending in the Rendhorn's fall (never Q->R->Q, R->Q, a single shift or none), once; blown, it answers once after a seeded
// 45-120 s (never at once), lands with a harmless shockwave and "Violence", fights her foes (world beasts included, at a share) and
// never harms her, then flies off after 60 s; its cold time; refusals that spend nothing (a dungeon, a town, a Rite, a scripted boss
// fight, the Questing Beast or a hostile Rendhorn fighting her); far domains answer; a pending call waits until she is somewhere it can
// answer; he walks with her into a town, and a dungeon ends his visit; ride or die: he travels with her (Wayglass, any teleport, the
// Crown Sling, his silhouette in its flight) and stays through her death, his visit frozen; exact resume; determinism; reduced motion; bounded; old saves.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { ensureWorldBeasts, WORLD_BEASTS } from '../src/world-beasts.ts';
import { REND_ID, REND_KIND, REND, beastShiftForms } from '../src/rendhorn.ts';
import { beastShiftRolls, beastShiftCheck, beastShiftToStorm } from '../src/rendhorn-hooks.ts';
import { REND_CALL, rendCallEarned, rendCallDelay, rendCallState, ensureRendCall, blowRendHorn, callPlaceOk, rendCallShown, kinFightOn, scriptedFight, rendCallMoved, rendCallWithHer } from '../src/rendhorn-call.ts';
import { crownSpot } from '../src/game.ts';
import { looseCrownSling } from '../src/crown-sling.ts';
import { crownSlingSequence, slingRendPath, slingArcPath, SLING_REND, SLING_SCENE } from '../src/crown-sling-scene.ts';
import { renderSequence, sequenceStats } from '../src/pixel-scene.ts';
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
  const seed = 'CALL-EARN'; let ry = 4; while (!(beastShiftRolls(seed, REND_KIND, 0, 20, ry) && !beastShiftToStorm(seed, REND_KIND, 0, 20, ry) && beastShiftRolls(seed, 'questingBeast', 0, 20, ry, 1))) ry++; // its first shift to the Questing Beast, not the storm form (REND_STORM)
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

// ---------------------------------------------------------------- ride or die (Tim, 2027-01-01): travel, the Crown Sling, her death
const near = (A, p, d = REND_CALL.walk.heel + 1.5) => Math.hypot(A.x - p.x, A.y - p.y) < d;
function visiting(o: any = {}) { const J = journey(o); keepHer(J.g); J.s.rendCall.answerAt = 0; let now = until(J.g, 1000, () => rendCallState(J.s).phase === 'fight', 10); now = step(J.g, now, 6, () => keepHer(J.g)); return { ...J, now }; }
const reloadGame = (s) => { const s2: any = migrateSave(deserializeSave(serializeSave(s))); const g2: any = new Game(s2, 0); g2.paused = false; s2.session.paused = false; return g2; };

test('a Wayglass teleport takes him with her: beside her where she arrives, his visit intact; the same section too; a reload mid-teleport agrees', () => {
  const { g, s, p } = visiting(); let now = 0; const left = s.rendCall.visit.left, A = g.rendAlly;
  assert.ok(rendCallWithHer(g)); assert.equal(g.travelToCheckpoint(), true, 'to the Ember Refuge'); assert.deepEqual([g.rx, g.ry], [0, 0]);
  assert.equal(rendCallShown(g), null, 'not drawn at his old place on the new ground');
  const mid = serializeSave(s); // saved mid-teleport
  g.update(DT, idle, (now = 3000)); assert.equal(rendCallShown(g), A, 'he came'); assert.ok(near(A, g.player), 'beside her at the Wayglass');
  assert.equal(s.rendCall.visit.at, '0,0'); assert.ok(Math.abs(s.rendCall.visit.left - (left - DT)) < .05, 'his minute kept, not restarted'); assert.ok(!g.enemies.includes(A));
  // a travel that lands on the same section (the section loaded again where she stands): still placed beside her where she is now
  g.player.x = 6; g.player.y = 20; g.loadArea('overworld', false); g.player.x = 6; g.player.y = 20; g.update(DT, idle, (now += 33)); assert.ok(near(A, g.player), 'beside her after a same-section travel');
  const g2 = reloadGame(deserializeSave(mid)); g2.update(DT, idle, 5000); const A2 = rendCallShown(g2); assert.ok(A2 && near(A2, g2.player), 'a reload mid-teleport: beside her where she arrived'); assert.equal(rendCallState(g2.save).phase, 'fight');
});

test('a teleport into a dungeon ends the visit (he will not follow, and is gone); into a scripted fight he flies off', () => {
  { const { g, s } = visiting(); g.area = 'dungeon'; g.map = { ...g.map, skyland: false }; rendCallMoved(g); g.update(DT, idle, 9000);
    assert.equal(rendCallState(s).visiting, false, 'ended'); assert.equal(rendCallShown(g), null); assert.match(g.message, /will not follow you in there, and is gone/); assert.doesNotMatch(g.message, /wait/); assert.equal(s.rendCall.answerAt, null, 'nothing pending to bring him back'); assert.ok(rendCallState(s).readyAt > s.playSeconds); }
  { const { g, s } = visiting(); g.area = 'dungeon'; g.map = { ...g.map, skyland: true }; rendCallMoved(g); g.update(DT, idle, 9000); assert.equal(rendCallState(s).phase, 'fight', 'the Skylands: he comes along'); }
  { const { g, s } = visiting(); g.enemies.push({ id: 'gen', kind: 'calcineKeeper', calcine: true, aggro: true, hp: 10, maxHp: 10, x: 5, y: 5 }); rendCallMoved(g); g.update(DT, idle, 9000); assert.equal(rendCallState(s).phase, 'leave', 'a scripted fight: he goes'); }
});

test('the Crown Sling slings him with her: he comes down beside her with his own landing, harmless to her, his visit intact; a reload mid-sling lands him again', () => {
  const sling = (o: any = {}) => { const s: any = freshSave(); s.seed = 'brine-77'; Object.assign(s.session, { area: 'overworld', rx: 7, ry: 9, x: 16, y: 16, activeDungeonId: null, activeDungeonLevelId: null });
    s.watcher = { ...(s.watcher || {}), felled: 1 }; s.skylands.viscera = 100; ensureWorldBeasts(s); for (const id of Object.keys(WORLD_BEASTS)) { s.worldBeasts[id].active = null; s.worldBeasts[id].cooldown = 1e9; } s.questingBeast.cooldown = 1e9;
    s.rendCall = { won: true, answerAt: 0 }; ensureRendCall(s); const g: any = new Game(s, 0); g.paused = false; s.session.paused = false; g.enemies = [];
    const spot = crownSpot(g.map); Object.assign(g.player, { x: spot.x, y: spot.y }); g.player.hp = s.maxHp; let now = until(g, 1000, () => rendCallState(s).phase === 'fight', 10); now = step(g, now, 4); return { g, s, now }; };
  const { g, s } = sling(); let now = 20000; const left = s.rendCall.visit.left, hp = g.player.hp, A = g.rendAlly;
  const hurtBy = []; const packHurt = g.packHurt.bind(g); g.packHurt = (src, ...a) => { if (src?.rendAlly) hurtBy.push(src); return packHurt(src, ...a); };
  assert.ok(rendCallWithHer(g), 'main.ts plays the flight with him');
  const r = looseCrownSling(g, { mode: 'dir', dir: 'N', steps: 100 }); assert.equal(r.ok, true, r.message); assert.equal(r.rend, true); assert.equal(g.slingFlight.rend, true);
  assert.equal(rendCallState(s).phase, 'arrive', 'slung with her: he will land again'); const mid = serializeSave(s);
  now = until(g, now, () => rendCallState(s).phase === 'fight', 10); assert.ok(near(A, g.player), 'down beside her on the far crown'); assert.equal(g.message, 'Violence');
  assert.ok(Math.abs(s.rendCall.visit.left - left) < .05, 'his visit intact (the landing counts nothing)'); assert.equal(g.player.hp, hp, 'no harm to her'); assert.equal(hurtBy.length, 0);
  assert.equal(s.rendCall.visit.at, `${g.rx},${g.ry}`);
  const g2 = reloadGame(deserializeSave(mid)); g2.update(DT, idle, 40000); assert.equal(rendCallState(g2.save).phase, 'arrive', 'a reload mid-sling lands him again');
  until(g2, 40000, () => rendCallState(g2.save).phase === 'fight', 10); assert.ok(near(g2.rendAlly, g2.player), 'beside her');
  // the flight: his silhouette beside hers through both shots; the plain flight unchanged without him
  const seq = crownSlingSequence(true), plain = crownSlingSequence(false); assert.notEqual(seq, plain); assert.equal(crownSlingSequence(true), seq, 'built once');
  assert.ok(!plain.scenes.loose.layers.some((L) => String(L.id).startsWith('rendhorn')), 'no Rendhorn without him');
  const his = seq.scenes.loose.layers.findIndex((L) => L.id === 'rendhorn'), hers = seq.scenes.loose.layers.findIndex((L) => String(L.id).startsWith('wayfarer')); assert.ok(his >= 0 && his < hers, 'drawn behind her (farther off)');
  const P = slingRendPath(), W = slingArcPath(); for (let i = 0; i < W.two.length; i++) assert.ok(Math.abs(P.two[i].x - W.two[i].x) < SLING_SCENE.w * .6 && P.two[i].px <= P.two[Math.max(0, i - 1)].px + 1e-9, 'beside her, shrinking into the distance with her');
  const at = (q) => seq.scenes.loose.layers.find((L) => L.id === 'rendhorn').keys.find((k) => k.t >= q); const still = at(.3), her0 = W.one[0]; assert.ok(Math.hypot(still.x - her0.x, still.y - her0.y) < 90, 'the still frame: he hovers beside her at the crown');
  assert.ok(new Set(seq.scenes.beyond.layers.find((L) => L.id === 'rendhornFar').keys.map((k) => k.pose.replace(/^\d+/, ''))).size === SLING_REND.wing.length, 'his wings beat through every pose');
  const st = sequenceStats(seq), frame = (t, q) => { const tg = { width: st.w, height: st.h, data: new Uint8ClampedArray(st.w * st.h * 4) }; renderSequence(q, t, tg); return Buffer.from(tg.data).toString('base64'); };
  for (const t of [.3, 1.0, 2.2]) { assert.equal(frame(t, seq), frame(t, seq), 'deterministic'); assert.notEqual(frame(t, seq), frame(t, plain), `t ${t}: he is in the frame`); }
});

test('her death: he stays, his visit frozen while she is down, doing nothing; he is beside her where she wakes with the rest of his visit; a reload mid-death agrees', () => {
  const { g, s, now: t0 } = visiting({ foes: true }); let now = t0; const A = g.rendAlly; g.deathBeat = 2; const left = s.rendCall.visit.left;
  const blows = []; const blow = g.rendCallBlow.bind(g); g.rendCallBlow = (e, ...a) => { blows.push(e); return blow(e, ...a); };
  g.player.hp = 0; g.update(DT, idle, (now += 33)); assert.ok(g.fallen, 'she is down (the death beat)');
  assert.equal(rendCallState(s).phase, 'fight', 'he does not go'); const mid = serializeSave(s); const n0 = blows.length;
  now = step(g, now, 1); assert.ok(g.fallen); assert.equal(rendCallShown(g), A, 'he stays with her body'); assert.equal(A.foe, null, 'fighting nothing'); assert.equal(A.rhRun?.move ?? null, null, 'no move');
  assert.equal(blows.length, n0, 'no blow while she is down'); assert.ok(Math.abs(s.rendCall.visit.left - left) < DT * 1.5, 'his time frozen');
  now = until(g, now, () => !g.fallen && g.player.hp > 0, 5); g.update(DT, idle, (now += 33));
  assert.deepEqual([g.rx, g.ry], [0, 0], 'woken at the checkpoint'); assert.equal(rendCallShown(g), A); assert.ok(near(A, g.player), 'beside her where she wakes');
  assert.ok(Math.abs(s.rendCall.visit.left - left) < DT * 3, 'the rest of his visit'); assert.equal(g.fallen, null, 'the death flow ran through');
  const g2 = reloadGame(deserializeSave(mid)); for (let i = 0; i < 90 && !(g2.player.hp > 0 && !g2.fallen && rendCallShown(g2)); i++) g2.update(DT, idle, 50000 + i * 33);
  assert.ok(rendCallShown(g2) && near(g2.rendAlly, g2.player), 'a reload mid-death: beside her where she woke'); assert.equal(rendCallState(g2.save).phase, 'fight'); assert.ok(g2.save.rendCall.visit.left > left - 1, 'his time kept');
});

test('a respawn somewhere he may not be ends the visit there', () => {
  const { g, s } = visiting(); let now = 60000; const rd = g.resolveDeath.bind(g);
  g.resolveDeath = (...a) => { const r = rd(...a); g.area = 'dungeon'; g.map = { ...g.map, skyland: false }; return r; }; // woken in a dungeon (a building's floor, a Waystone)
  g.player.hp = 0; g.update(DT, idle, (now += 33)); g.update(DT, idle, (now += 33));
  assert.equal(rendCallState(s).visiting, false, 'ended'); assert.equal(rendCallShown(g), null); assert.ok(!g.enemies.includes(g.rendAlly));
});

// Tim 2027-01-01: "if you go into a place where he can't go like a dungeon or a Pentagon, then he's just gonna leave".
test('the Pentagon is a place he cannot go: its open-world courts and roofs, its halls (dungeons) and the Stillworks; outdoor keep ground, towns and the Skylands are fine', () => {
  const at = (area: string, map: any) => ({ area, map, rite: null, player: { hp: 100, x: 5, y: 5 }, enemies: [] });
  assert.ok(!callPlaceOk(at('overworld', { pentagon: { V: 9 } })), 'a Pentagon section: never answered into');
  assert.ok(!callPlaceOk(at('overworld', { greatBuilding: { pentagon: true } })), 'the Pentagon as a great building');
  assert.ok(!callPlaceOk(at('dungeon', { building: { pentagon: true, adventure: true } })), 'its halls');
  assert.ok(!callPlaceOk(at('dungeon', { pentArena: true, stillworks: {} })), 'the Stillworks');
  assert.ok(!callPlaceOk(at('dungeon', { building: { id: 'keep' }, keep: {} })), 'a keep\'s halls');
  assert.ok(callPlaceOk(at('overworld', { keep: {}, greatBuilding: { castle: true } })), 'a keep\'s or a castle\'s outdoor ground: the open world');
  const { g, s } = visiting(); g.map = { ...g.map, pentagon: { V: 9 } }; g.update(DT, idle, 9000);
  assert.equal(rendCallState(s).visiting, false, 'she walks into the Pentagon: he is gone at once'); assert.match(g.message, /will not follow you in there, and is gone/);
  assert.ok(Math.abs(rendCallState(s).readyAt - (s.playSeconds + REND_CALL.cooldown)) < .1, 'the cold time as at a normal end'); assert.equal(rendCallState(s).pending, false, 'nothing pending');
  g.map = { ...g.map, pentagon: null }; step(g, 9000, 5); assert.equal(rendCallState(s).visiting, false, 'and he does not come back');
});

// Tim 2027-01-01: "he can come with you in grove dungeons ... if you enter the walking bell tower dungeon ... he can come with you in that".
test('the grove dungeons are open air: the Belfry\'s grove and a Grove Ascent let him in and answer; an ordinary dungeon does not', async () => {
  const { visitPlaceOk } = await import('../src/rendhorn-call.ts');
  const at = (map: any) => ({ area: 'dungeon', map, rite: null, player: { hp: 100, x: 5, y: 5 }, enemies: [] });
  assert.ok(callPlaceOk(at({ belfryGrove: { floor: 1, of: 3, base: 'b' } })) && visitPlaceOk(at({ belfryGrove: { floor: 2, of: 3 } })), 'the Wandering Belfry\'s grove');
  assert.ok(callPlaceOk(at({ groveAscent: { v: 1 } })), 'a Grove Ascent');
  assert.ok(!callPlaceOk(at({ belfryGrove: { shrine: true } })), 'not the enclosed shrine under it');
  assert.ok(!callPlaceOk(at({})) && !visitPlaceOk(at({ building: { id: 'x' } })), 'an ordinary dungeon: no');
  assert.ok(!callPlaceOk({ ...at({ belfryGrove: { floor: 1 } }), rite: { key: 'x' } }), 'a Rite is never his');
  const { g, s } = visiting(); g.area = 'dungeon'; g.map = { ...g.map, belfryGrove: { floor: 1, of: 3 } }; g.update(DT, idle, 9000);
  assert.equal(rendCallState(s).phase, 'fight', 'into the Belfry\'s grove with her'); assert.ok(near(g.rendAlly, g.player));
  g.map = { ...g.map, belfryGrove: null }; g.update(DT, idle, 9033); assert.equal(rendCallState(s).visiting, false, 'on into an enclosed dungeon: he is gone');
});

// ---------------------------------------------------------------- he can always fly (Tim, 2027-01-01: "he'll just fly ... even if there's any obstacles")
import { DEEP_WATER } from '../src/landscape.ts';
// A journey with its own copy of the section's tiles (the kept terrain is shared), a visit under way, `fix` applied to the copy first.
function flyVisit(fix, o: any = {}) {
  const J = journey(o); const m = J.g.map; J.g.map = { ...m, tiles: m.tiles.map((t) => ({ ...t })) }; fix(J.g); keepHer(J.g); J.s.rendCall.answerAt = 0;
  const now = until(J.g, 1000, () => rendCallState(J.s).phase === 'fight', 10, () => keepHer(J.g)); return { ...J, now, A: J.g.rendAlly };
}
const tileAt = (g, x, y) => g.map.tiles[y * 32 + x];

test('aloft with her: gliding, climbing or on the water he flies at her side (wings spread), and lands again on open ground with no shockwave', () => {
  const { g, s, now: t0 } = visiting(); const A = g.rendAlly; let now = t0; const kit = g.rendCallKit(), aloft = kit.aloft; let up = false; kit.aloft = () => up || aloft();
  try {
    up = true; now = step(g, now, 1.5, () => keepHer(g)); assert.equal(A.flying, true, 'she glides: he takes wing'); assert.ok(A.flyK > .9, 'at her height'); assert.ok(A.rhAir >= REND_CALL.fly.hover - 1e-9 && A.rhWings >= .85, 'the flying pose');
    g.player.x = Math.min(28, g.player.x + 6); now = step(g, now, 2, () => keepHer(g)); assert.ok(near(A, g.player), 'he keeps up with her through the air');
    up = false; const shock0 = g.spinoShake; now = step(g, now, 3, () => keepHer(g)); assert.equal(A.flying, false, 'she lands: so does he'); assert.ok(A.flyK < .05 && A.rhAir < .05, 'settled'); assert.equal(A.shock, null, 'no shockwave'); assert.equal(g.spinoShake, shock0);
  } finally { kit.aloft = aloft; }
  assert.equal(rendCallState(s).phase, 'fight'); assert.ok(!g.enemies.includes(A));
});

test('up a great tree she cannot be walked to: he flies up to her on the crown', () => {
  const s: any = freshSave(); s.seed = 'brine-77'; Object.assign(s.session, { area: 'overworld', rx: 7, ry: 9, x: 16, y: 16, activeDungeonId: null, activeDungeonLevelId: null });
  ensureWorldBeasts(s); for (const id of Object.keys(WORLD_BEASTS)) { s.worldBeasts[id].active = null; s.worldBeasts[id].cooldown = 1e9; } s.questingBeast.cooldown = 1e9; s.rendCall = { won: true, answerAt: 0 }; ensureRendCall(s);
  const g: any = new Game(s, 0); g.paused = false; s.session.paused = false; g.enemies = []; const kit = g.rendCallKit();
  let now = until(g, 1000, () => rendCallState(s).phase === 'fight', 10); const A = g.rendAlly;
  const spot = crownSpot(g.map); Object.assign(g.player, { x: spot.x, y: spot.y }); const her = kit.herLevel();
  let low = null; for (let y = 2; y < 30 && !low; y++) for (let x = 2; x < 30 && !low; x++) if (kit.open(x, y) && her - kit.level(x, y) > REND_CALL.fly.ledge + 2) low = { x, y };
  assert.ok(low, 'ground far below the crown'); A.x = low.x; A.y = low.y; now = step(g, now, 4);
  assert.equal(A.flying, true, 'she is up the tree: he flies'); assert.ok(near(A, g.player), 'beside her up there');
});

test('over water with a foe near, he fights it from the air, never landing, his blows as heavy as on land; no lava on the water', () => {
  let foe = null;
  const { g, p, A, now: t0 } = flyVisit((g) => { const p = g.player; p.x = 8; p.y = 16; for (let y = 4; y < 29; y++) for (let x = 11; x < 29; x++) Object.assign(tileAt(g, x, y), { kind: DEEP_WATER[0], blocked: false, elev: 0 }); }, { foes: true });
  let now = t0; foe = g.enemies.find((e) => !e.dead && !e.worldBeast); assert.ok(foe); g.enemies = [foe]; A.x = 14; A.y = 16;
  const park = () => { keepHer(g); p.x = 8; p.y = 16; foe.x = 13.5; foe.y = 16; foe.hp = Math.max(foe.hp, 1); foe.aggro = true; foe.hitStun = 5; foe.attackCooldown = 5; };
  assert.ok(!g.rendCallKit().open(14, 16), 'water under him'); const hp0 = (park(), foe.hp); let landed = 0, blows = 0, lava = 0;
  const blow = g.rendCallBlow.bind(g); g.rendCallBlow = (e, amount, ...a) => { blows++; return blow(e, amount, ...a); };
  now = step(g, now, 12, () => { park(); if (!A.flying && !g.rendCallKit().open(A.x, A.y)) landed++; for (const q of A.rhFx.lava) if (q.on) lava++; assert.ok(!A.rhRun?.move || REND_CALL.airMoves.includes(A.rhRun.move), `an air move (${A.rhRun?.move})`); });
  assert.ok(blows > 0 && foe.hp < hp0 + 1e-9 && A.dealt > 0, 'he dealt damage from the air'); assert.equal(landed, 0, 'never stood on the water'); assert.equal(lava, 0, 'no lava laid');
  assert.ok(!('air' in REND_CALL.fly), 'no air factor: the same damage everywhere');
  for (const m of REND_CALL.airMoves) assert.ok(REND_CALL.moves.includes(m)); for (const m of ['rhWave', 'rhFlight', 'rhOverhead']) assert.ok(!REND_CALL.airMoves.includes(m), `${m}: needs land`);
});

test('a wall with no way round: he flies over it to her, then walks again beside her', () => {
  const { g, p, A, now: t0 } = flyVisit((g) => { for (let y = 0; y < 32; y++) Object.assign(tileAt(g, 14, y), { blocked: true }); g.player.x = 18; g.player.y = 16; });
  let now = t0; A.x = 10; A.y = 16; A.flying = false; A.flyHold = 0; A.flyK = 0; const kit = g.rendCallKit(); assert.ok(!kit.open(14, 16), 'the wall');
  const keep = () => { keepHer(g); p.x = 18; p.y = 16; }; let flew = false;
  now = step(g, now, 5, () => { keep(); flew ||= A.flying; }); assert.ok(flew, 'stalled at the wall: he took wing'); assert.ok(A.x > 14.5 && near(A, p), 'over it and beside her');
  now = step(g, now, 3, keep); assert.equal(A.flying, false, 'down again on her side'); assert.ok(kit.open(A.x, A.y));
});
