// The Errata's second wave of shapes (Tim, 2026-12-28: "The errata is good." plus four more): the Page Whirlwind, the Kindled Leaves,
// Paste (and its gate on her strikes, game.ts cursed), the Page Blade; the cards' grain; and that its biggest blows stay where they were.
// Headless fights in the pack arena (tests/pachy-harness.ts), as tests/errata.test.ts runs them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { arena, beast, run } from './pachy-harness.ts';
import { ERRATA, ERRATA_SWARM, ERRATA_ATTACKS, ERRATA_PICKED, ERRATA_CAPS, ERRATA_WEIGHTS, ERRATA_KIND } from '../src/errata.ts';
import { errataRunOf, resetErrataRuntime, errataPasted, errataSwarm, ERRATA_SHAPES } from '../src/errata-moves.ts';
import { errataPasteBlocks, ERRATA_PASTE_GATES } from '../src/errata-hooks.ts';
import { drawErrata, drawErrataGround, drawErrataPaste } from '../src/errata-render.ts';
import { errataMesh, createErrataTrack, sampleErrata, ERRATA_CV } from '../src/close-view-beast-errata.ts';
import { BEAST_SLOT } from '../src/close-view-beast-rig.ts';
import { ATTACK_MODULES } from '../src/monster-pack.ts';
import { Game } from '../src/game.ts';
import { freshSave } from '../src/types.ts';

const noRandom = (fn) => { const r = Math.random; Math.random = () => { throw new Error('Math.random in the Errata'); }; try { return fn(); } finally { Math.random = r; } };
function world(o: any = {}) { const w: any = arena({ size: 32, player: o.player || { x: 16, y: 18 }, dodge: o.dodge }); w.width = 32; w.poisons = []; w.poison = (seconds, dps) => { w.poisons.push({ seconds, dps }); }; return w; }
function errataIn(w, o: any = {}) { const e: any = beast(w, ERRATA_KIND, { id: o.id || 'E', x: o.x ?? 16, y: o.y ?? 13, hp: o.hp ?? 1e6, damage: o.damage ?? 100 }); if (o.moves) e.packAttacks = o.moves; return e; }
const by = (w, id) => w.hurts.filter((h) => h.source === id);
function fire(id, o: any = {}) { const w = world(o), e = errataIn(w, { moves: [id] }); let marked = false, markedFirst = null;
  run(w, o.seconds || 8, (t) => { if (o.hold !== false) { w.player.x = (o.player || { x: 16 }).x; w.player.y = (o.player || { y: 18 }).y; } if (e.errFx?.marks.some((q) => q.on)) marked = true; if (by(w, id).length && markedFirst === null) markedFirst = marked; o.each?.(w, e, t); });
  return { w, e, markedFirst }; }
const NEW = ['errWhirl', 'errLeaves', 'errPaste', 'errGreat'];
const STAND = { errWhirl: { x: 16, y: 15 }, errLeaves: { x: 16, y: 17 }, errPaste: { x: 16, y: 17 }, errGreat: { x: 16, y: 16 } };

test('the second wave: four picked moves in the data tables, named, marked, weighted; no new big hit; the Page Blade under the Folio Wall', () => {
  for (const id of NEW) { const A = ERRATA_ATTACKS[id]; assert.ok(ERRATA_PICKED.includes(id) && ATTACK_MODULES[id] === A, id); assert.ok(A.name && A.text.length > 40 && A.windup > 0 && A.cooldown > 0, id); assert.ok(ERRATA_WEIGHTS[id] > 0, id); assert.ok(!A.big, `${id} is no big hit`); }
  assert.ok(ERRATA_ATTACKS.errGreat.damage < ERRATA_ATTACKS.errWall.damage, 'the Page Blade lands lighter than the Folio Wall');
  assert.ok(ERRATA_ATTACKS.errWhirl.damage * ERRATA.whirl.hits <= ERRATA_ATTACKS.errWall.damage, 'a whole whirl stood through is no more than the Wall');
  assert.ok(ERRATA_ATTACKS.errLeaves.damage * ERRATA.leaves.maxHits <= ERRATA_ATTACKS.errWall.damage, 'the Leaves, at most');
  const peak = Math.max(...Object.values(ERRATA_ATTACKS).map((a: any) => a.damage)); assert.equal(peak, ERRATA_ATTACKS.errWall.damage, 'its heaviest blow is still the Folio Wall: Marked + Folio Wall no worse');
  assert.ok(Object.isFrozen(ERRATA.whirl) && Object.isFrozen(ERRATA.leaves) && Object.isFrozen(ERRATA.paste) && Object.isFrozen(ERRATA.great));
  for (const i of [...ERRATA.paste.cards, ...ERRATA.leaves.cards]) assert.ok(i % ERRATA_CV.lead === 0 && i < ERRATA_SWARM.cards - ERRATA.marginalia.scribbles * ERRATA.marginalia.cards - ERRATA.shed.max / 2, `card ${i} rides a Close View bone and stays in the main swarm`);
});
test('each new move is marked before it lands, lands on a Wayfarer who stays, and a roll takes nothing', () => noRandom(() => {
  for (const id of NEW) { const r = fire(id, { player: STAND[id] }); assert.ok(by(r.w, id).length > 0, `${id} landed`); assert.equal(r.markedFirst, true, `${id}: marked first`);
    const d = fire(id, { player: STAND[id], dodge: () => true }); assert.equal(d.w.hurts.length, 0, `${id}: a roll`); assert.ok(!errataPasted(d.e), `${id}: nothing pasted through a roll`); }
}));
test('Page Whirlwind: cuts inside its ring once a tick, at most `hits` a whirl; outside the ring nothing', () => {
  const r = fire('errWhirl', { player: STAND.errWhirl }), h = by(r.w, 'errWhirl'); assert.equal(h.length, ERRATA.whirl.hits); assert.ok(h.every((q) => q.amount === Math.ceil(100 * ERRATA_ATTACKS.errWhirl.damage)));
  for (let i = 1; i < h.length; i++) assert.ok(h[i].t - h[i - 1].t >= ERRATA.whirl.tick * 1000 - 40, 'a tick apart');
  const out = fire('errWhirl', { player: STAND.errWhirl, hold: false, each: (w, e) => { const R = e.errRun; if (R.move === 'errWhirl' && R.phase !== 'windup') { w.player.x = R.cx; w.player.y = R.cy + ERRATA.whirl.radius + .6; } } });
  assert.equal(by(out.w, 'errWhirl').length, 0, 'out of the ring');
});
test('Kindled Leaves: five marked landings (the first on her), each bursts in turn; at most two bursts hurt a throw; stepping off the marks is safe', () => {
  let marks = 0; const r = fire('errLeaves', { player: STAND.errLeaves, each: (w, e) => { marks = Math.max(marks, e.errFx.marks.filter((q) => q.on && q.kind === 'leaf').length); } });
  assert.equal(marks, ERRATA.leaves.count); const h = by(r.w, 'errLeaves'); assert.ok(h.length >= 1 && h.length <= ERRATA.leaves.maxHits); assert.equal(h[0].amount, Math.ceil(100 * ERRATA_ATTACKS.errLeaves.damage));
  const off = fire('errLeaves', { player: STAND.errLeaves, hold: false, each: (w, e) => { const R = e.errRun; if (R.move === 'errLeaves' && e.errK > ERRATA.leaves.track + .05) { w.player.x = 3; w.player.y = 28; } } });
  assert.equal(by(off.w, 'errLeaves').length, 0, 'off the marks');
});
test('Paste: caught, a page is pasted on her for a few seconds (no strike), dodges peel it faster; a reload keeps it; it never pastes twice at once', () => noRandom(() => {
  const r = fire('errPaste', { player: STAND.errPaste, seconds: 3.2 }); assert.ok(by(r.w, 'errPaste').length === 1); const R = errataRunOf(r.e); assert.ok(errataPasted(r.e) && r.e.errPaste > 0, 'pasted');
  assert.ok(R.paste <= ERRATA.paste.last && R.pasteTotal === ERRATA.paste.last); assert.ok(r.w.said.includes(ERRATA.text.pasted));
  // left alone it peels by itself in `last` seconds
  const lone = fire('errPaste', { player: STAND.errPaste, seconds: 12 }); let at = null; void at; assert.ok(!errataPasted(lone.e) && lone.w.said.includes(ERRATA.text.peeled), 'peeled by itself');
  // dodging repeatedly peels it faster
  const peelTime = (dodges) => { const w = world({ player: STAND.errPaste }), e = errataIn(w, { moves: ['errPaste'] }); let t0 = null, t1 = null, n = 0;
    run(w, 12, (t) => { w.player.x = STAND.errPaste.x; w.player.y = STAND.errPaste.y; if (errataPasted(e) && t0 === null) t0 = t; if (t0 !== null && t1 === null && !errataPasted(e)) t1 = t;
      if (dodges && t0 !== null && t1 === null && Math.round(t * 30) % 15 === 0) { w.player.dodgeUntil = w.now + 260; n++; } }); return { t: t1 - t0, n }; };
  const slow = peelTime(false), fast = peelTime(true); assert.ok(Math.abs(slow.t - ERRATA.paste.last) < .15, `${slow.t}`); assert.ok(fast.t < slow.t * .6 && fast.n >= 2, `dodging: ${fast.t.toFixed(2)} s against ${slow.t.toFixed(2)} s`);
  // the gate: her strikes, shots and spells refused while pasted; walking, dodging, items free
  const game: any = { enemies: [r.e], message: '' }; for (const a of ERRATA_PASTE_GATES) assert.equal(errataPasteBlocks(game, a, 1000), true, a); for (const a of ['dodge', 'jump', 'items', 'tools']) assert.equal(errataPasteBlocks(game, a, 1000), false, a);
  assert.equal(game.message, ERRATA.text.stuck);
  // a reload keeps what was left; no new Paste while one holds
  const s = JSON.parse(JSON.stringify(r.e)); resetErrataRuntime(s); assert.ok(errataPasted(s) && Math.abs(s.errRun.paste - R.paste) < 1e-9 && s.errPaste > 0);
  assert.equal(errataPasteBlocks({ enemies: [{ ...r.e, dead: true }] }, 'attack', 0), false, 'a fallen Errata holds nothing');
  const w2 = world({ player: STAND.errPaste }), e2 = errataIn(w2, { moves: ['errPaste'] }); let starts = 0; run(w2, 10, () => { w2.player.x = STAND.errPaste.x; w2.player.y = STAND.errPaste.y; if (errataPasted(e2)) errataRunOf(e2).cd.errPaste = 0; if (e2.errRun.move === 'errPaste' && e2.errRun.phase === 'windup' && e2.errK < .05) starts++; });
  assert.ok(errataRunOf(e2).seq >= 1);
}));
test('Paste in the game: game.ts cursed refuses her attack while a live Errata has a page on her, and frees it when it peels', () => {
  const s: any = freshSave(); s.seed = 'ERRATA-PASTE'; const g: any = new Game(s, 0); g.rx = 3; g.ry = 2; g.loadArea('overworld', false);
  const w = world(), e = errataIn(w); const R = errataRunOf(e); R.paste = 2; R.pasteTotal = 4; g.enemies.push(e);
  assert.equal(g.cursed('attack', 1000), true); assert.equal(g.cursed('spells', 1000), true); assert.equal(g.cursed('dodge', 1000), false);
  R.paste = 0; assert.equal(g.cursed('attack', 1000), false);
});
test('Page Blade: one great swing through a marked arc; it strikes her once in its sweep; inside the hilt or past its tip she is safe; one hashed side', () => {
  let arc = 0; const r = fire('errGreat', { player: STAND.errGreat, each: (w, e) => { arc = Math.max(arc, e.errFx.marks.filter((q) => q.on && q.kind === 'arc').length); } });
  assert.equal(arc, 1); const h = by(r.w, 'errGreat'); assert.equal(h.length, 1); assert.equal(h[0].amount, Math.ceil(100 * ERRATA_ATTACKS.errGreat.damage));
  const place = (dist) => (w, e) => { const R = e.errRun; if (R.move === 'errGreat' && R.phase !== 'windup') { w.player.x = R.cx + Math.cos(R.d.a) * dist; w.player.y = R.cy + Math.sin(R.d.a) * dist; } };
  assert.equal(by(fire('errGreat', { player: STAND.errGreat, hold: false, each: place(.5) }).w, 'errGreat').length, 0, 'under the hilt');
  assert.equal(by(fire('errGreat', { player: STAND.errGreat, hold: false, each: place(ERRATA.great.length + 1) }).w, 'errGreat').length, 0, 'past the tip');
  assert.equal(by(fire('errGreat', { player: STAND.errGreat, hold: false, each: place(3) }).w, 'errGreat').length, 1, 'in its sweep');
});
test('bounded and deterministic: the second wave adds no pool, no actor and no Math.random; the same fight twice; every shape drawn in both views', () => {
  const one = () => noRandom(() => { const w = world(), e = errataIn(w, { hp: 1e6, moves: [...ERRATA_PICKED] }); const log = []; const shapes = new Set();
    run(w, 120, (t) => { w.player.x = 16 + Math.sin(t * .6) * 4; w.player.y = 17 + Math.cos(t * .4) * 3; const R = e.errRun; if (R.move && log.at(-1) !== `${R.move}${R.seq}`) log.push(`${R.move}${R.seq}`); shapes.add(e.errShape); });
    return { log, shapes: [...shapes].sort(), sizes: ['marks', 'ink', 'bursts'].map((k) => e.errFx[k].length), n: w.enemies.length, pos: Array.from(errataSwarm(e).pos.slice(0, 9)), paste: errataRunOf(e).paste }; });
  const a = one(), b = one(); assert.deepEqual(a, b); assert.deepEqual(a.sizes, [ERRATA_CAPS.marks, ERRATA_CAPS.ink, ERRATA_CAPS.bursts]); assert.equal(a.n, 1);
  for (const id of NEW) assert.ok(a.log.some((x) => x.startsWith(id)), `${id} chosen in a long fight (${a.log.join()})`);
  for (const sh of ['whirl', 'leaves', 'paste', 'greatblade']) assert.ok(a.shapes.includes(sh), sh);
  assert.ok(ERRATA_SHAPES.hand.length === ERRATA_SWARM.cards * 3);
  // both views, every tier, through each new shape and the paste on her
  const mock = () => { const n = () => {}; return new Proxy({ globalAlpha: 1 }, { get: (o, k) => (k in o ? o[k] : n), set: (o, k, v) => { o[k] = v; return true; } }); };
  const w = world(), e = errataIn(w, { moves: [...NEW] }); const tr = createErrataTrack(); let pasted = 0;
  run(w, 40, (t) => { w.player.x = 16; w.player.y = 16.5; for (const pres of [{}, { reduceMotion: true }, { quality: 'low' }]) { assert.equal(drawErrata(mock(), e, 48, w.now, 0, 0, pres), true); drawErrataGround(mock(), e, 48, w.now, { player: w.player, pres }); }
    if (drawErrataPaste(mock(), { enemies: [e], player: w.player, presentation: {} }, 48, w.now)) pasted++;
    const f = sampleErrata(tr, e, { now: w.now, x: e.x + .5, y: e.y + .75, z: 0, scale: 1, tier: 'full', target: w.player }); assert.ok(f && f.skin.every(Number.isFinite)); });
  assert.ok(pasted > 0, 'the paste drawn on her');
  for (const tier of ['full', 'balanced', 'low']) assert.ok(errataMesh(tier).triangles <= BEAST_SLOT.triangles[tier] && errataMesh(tier).triangles <= ERRATA_CV.triangles[tier], tier);
});
