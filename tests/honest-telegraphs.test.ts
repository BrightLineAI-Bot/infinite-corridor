// Honest telegraphs (Tim, 2026-11-30): "Some enemies generate large red threat areas, but then they only shoot single pellets...
// The pink threat area should only be projected on the things that are actually going to hurt you. It shouldn't be a large red
// circle around the enemy, that's just its area of sight... We only need to see incoming damage: the shots and the attacks."
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MONSTER_PACK, ATTACK_MODULES, DANGER, FORCE_CUE, GATE_REVENANT, updatePackMonster, tickPackEffects, addPackEffect, bodyHitFootprint, gateWarnLane } from '../src/monster-pack.ts';
import { createCombatant } from '../src/combat.ts';
import { buildEnemyProjectilePattern, nextEnemyShotPlan, ENEMY_SHOT, ENEMY_SHOT_PLANS } from '../src/enemy-patterns.ts';
import { updateProjectiles, enemyBlowByReach, legacyBrain, enemyDangerRadius, attackInRange } from '../src/game.ts';
import { shotLanes, shotLaneDrawn, SHOT_LANE_LOOK } from '../src/renderer.ts';
import { drawPackTelegraphs, harmlessPackMove } from '../src/monster-render.ts';

const src = (f) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');

// A floor 30 x 20 with a wall down column 18 (a blocked tile, as game.ts tileOpen reads it).
function floor(wallX = 18) {
  const width = 30, height = 20, tiles = [];
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) tiles.push(x === wallX || x === 0 || y === 0 || x === width - 1 || y === height - 1 ? { kind: 'wall', blocked: true } : { kind: 'floor' });
  return { width, height, tiles };
}
// How far a shot really flies (updateProjectiles, no Wayfarer in the way) before a wall or its life ends it.
function flight(shot, map) {
  const x0 = shot.x, y0 = shot.y; let list = [shot], last = { x: x0, y: y0 };
  for (let i = 0; i < 2000 && list.length; i++) { list = updateProjectiles(list, [], map, map.width, 1 / 60, () => {}, () => {}); if (list[0]) last = { x: list[0].x, y: list[0].y }; else break; }
  const end = shot.impact || last; return Math.hypot(end.x - x0, end.y - y0);
}
const SHOOTERS = ['sparkWarden', 'cinderWisp', 'voidSentinel', 'vesperwing', 'gravitantBell', 'mireApostle', 'knifeChoir', 'riftColossus'];

test('a shooter winding up shows one lane per shot of the volley it will fire: its direction, width and real flight', () => {
  const map = floor(), g = { map, area: 'dungeon' };
  for (const kind of [...SHOOTERS, 'foundry:threeShotCone', 'foundry:arcBurst', 'foundry:sweepingBeam'])
    for (const aim of [{ x: 1, y: 0 }, { x: .6, y: -.8 }, { x: -1, y: .2 }])
      for (let seq = 0; seq < 12; seq++) {
        const [k, foundry] = kind.split(':'), e = createCombatant(foundry ? 'sparkWarden' : k, 9.2, 9.6); e.id = `${kind}-a`; e.shotSequence = seq; e.telegraph = .5; e.attackAim = aim; if (foundry) e.foundryAttack = foundry;
        assert.ok(e.range >= 2.5 && !e.instantStrike, `${kind} shoots`);
        const lanes = shotLanes(g, e), plan = nextEnemyShotPlan(e), shots = buildEnemyProjectilePattern({ ...e }, aim, 0);
        assert.equal(lanes.n, shots.length, `${kind} #${seq + 1}: as many lanes as shots`); assert.equal(plan.angles.length, shots.length);
        for (let i = 0; i < shots.length; i++) {
          const q = shots[i]; assert.ok(Math.abs(lanes.dx[i] - q.dx) < 1e-6 && Math.abs(lanes.dy[i] - q.dy) < 1e-6, `${kind} lane ${i} follows its shot`);
          const flew = flight({ ...q }, map); assert.ok(Math.abs(lanes.len[i] - flew) <= .25, `${kind} #${seq + 1} lane ${i}: ${lanes.len[i].toFixed(2)} long, the shot flies ${flew.toFixed(2)}`);
          assert.ok(lanes.len[i] <= q.speed * q.life + 1e-6);
        }
        assert.equal(lanes.blast, shots[0].path === 'grenade' ? shots[0].blastRadius : 0, 'a grenade marks its burst');
      }
});

test("a lane is as wide as a shot's hit: inside it the shot lands, just outside it misses", () => {
  const map = floor(40), g = { map, area: 'dungeon' }, e = createCombatant('sparkWarden', 4, 9); e.id = 'w'; e.shotSequence = 1; e.attackAim = { x: 1, y: 0 }; e.telegraph = .4;
  const lanes = shotLanes(g, e); assert.equal(lanes.n, 1);
  for (const [off, lands] of [[ENEMY_SHOT.hit - .03, true], [ENEMY_SHOT.hit + .03, false]]) {
    const [shot] = buildEnemyProjectilePattern({ ...e }, e.attackAim, 0), player = { x: 9 - .5, y: 9 + .42 - .52 + off }; let hit = false, list = [shot];
    for (let i = 0; i < 400 && list.length; i++) list = updateProjectiles(list, [], map, map.width, 1 / 60, () => {}, () => {}, player, () => { hit = true; });
    assert.equal(hit, lands, `${off.toFixed(2)} off the lane's line`);
  }
  assert.ok(Object.values(ENEMY_SHOT_PLANS).every((P) => P.angles.length <= 8), 'a volley fits the cached lanes');
});

test('a lane is drawn only to just past the Wayfarer (or where the shot stops, if sooner), fading toward its tip', () => {
  const map = floor(40), e = createCombatant('cinderWisp', 3, 9); e.id = 'c'; e.shotSequence = 0; e.attackAim = { x: 1, y: 0 }; e.telegraph = .4;
  for (const d of [2, 4, 7, 20]) {
    const g = { map, area: 'dungeon', player: { x: 3 + .5 + d - .5, y: 9 + .42 - .52 } }, c = shotLanes(g, e), ox = e.x + .5, oy = e.y + .42;
    for (let i = 0; i < c.n; i++) {
      const L = shotLaneDrawn(g, ox, oy, c.len[i]), flight = c.len[i];
      assert.ok(Math.abs(L - Math.min(flight, d + SHOT_LANE_LOOK.past)) < 1e-6, `Wayfarer ${d} tiles off: lane ${L.toFixed(2)} (flight ${flight.toFixed(2)})`);
      if (i === 1) assert.ok(L >= Math.min(flight, d), 'it always reaches the Wayfarer when the shot does');
    }
  }
  const alpha = (c) => Number(/,(\.?\d+)\)$/.exec(c)[1]); const B = SHOT_LANE_LOOK.bands;
  for (let k = 1; k < B.length; k++) { assert.ok(alpha(B[k].fill) < alpha(B[k - 1].fill) && alpha(B[k].edge) < alpha(B[k - 1].edge), 'fainter toward the tip'); }
  assert.ok(alpha(B[0].fill) <= alpha(DANGER.fill), 'no heavier than the warning pink'); assert.ok(SHOT_LANE_LOOK.line < 1.5, 'a thin outline');
});

test('no circle round a creature for its reach to shoot or its sight: only a blow that lands by reach shows its radius', () => {
  const shooter = Object.assign(createCombatant('voidSentinel', 4, 4), { telegraph: .6, attackAim: { x: 1, y: 0 } });
  assert.equal(enemyBlowByReach(shooter), false, 'a shooter: its lanes, not a 6.5-tile ring');
  const lunger = Object.assign(createCombatant('ashling', 4, 4), { telegraph: .6, meleePhase: { id: 'lunge', stage: 0, aim: { x: 1, y: 0 } } });
  assert.equal(enemyBlowByReach(lunger), false, 'a patterned blow: its own shape');
  const moth = Object.assign(createCombatant('veilMoth', 4, 4), { telegraph: .6 }); assert.equal(moth.instantStrike, true);
  assert.equal(enemyBlowByReach(moth), true, 'the Veil Moth strikes everything in its danger radius');
  const r = enemyDangerRadius(moth); assert.equal(attackInRange(moth, { x: 4 + r - .01, y: 4 }), true); assert.equal(attackInRange(moth, { x: 4 + r + .01, y: 4 }), false);
  assert.equal(enemyBlowByReach({ ...moth, telegraph: 0 }), false, 'nothing while it is not winding up');
  for (const own of [{ packKind: true }, { seaKind: 'angler' }, { gatePredator: true }, { stalker: true }]) assert.equal(legacyBrain({ ...moth, ...own }), false, `${Object.keys(own)[0]} draws its own`);
  const main = src('main.ts'), at = main.indexOf('export function combatIndicatorGeometry('), body = main.slice(at, main.indexOf('\n}', at));
  assert.match(body, /enemyBlowByReach\(e\)/); assert.doesNotMatch(body, /e\.telegraph > 0 &&/);
  const truthful = main.slice(main.indexOf('function drawTruthfulCombatGeometry('), main.indexOf('drawDungeonSystems = drawTruthfulCombatGeometry'));
  assert.doesNotMatch(truthful, /#db866c/); assert.match(truthful, /DANGER\.edge/);
});

test('no wind-up rings: the elite gravity ring, the Close View feet ring and the legacy body pulse are gone', () => {
  const r = src('renderer.ts'), cv = src('close-view.ts');
  assert.doesNotMatch(r, /e\.eliteWindup>0&&visibleInCamera/); assert.doesNotMatch(r, /const pulse = e\.threatRange\|\|/);
  assert.doesNotMatch(cv, /Cu\.ring\b|Cu\.ringAlpha|CUE\.ring/); assert.doesNotMatch(cv, /gl\.ringWidth/);
});

// A recording canvas: which colours were filled or stroked.
function recorder() {
  const marks = []; let fill = '', stroke = '';
  const ctx = new Proxy({}, { get(_, k) { if (k === 'fill') return () => marks.push(['fill', fill]); if (k === 'stroke') return () => marks.push(['stroke', stroke]); if (k === 'fillStyle') return fill; if (k === 'strokeStyle') return stroke; if (k === 'createRadialGradient' || k === 'createLinearGradient') return () => ({ addColorStop() {} }); if (k === 'measureText') return () => ({ width: 1 }); if (k === 'getLineDash') return () => []; return () => {}; },
    set(_, k, v) { if (k === 'fillStyle') fill = v; else if (k === 'strokeStyle') stroke = v; return true; } });
  return { ctx, marks, pink: () => marks.some(([, c]) => [DANGER.fill, DANGER.fillStrong, DANGER.edge].includes(c) || String(c).startsWith(DANGER.hex)) };
}

test('a move that deals no damage shows no pink; a pull shows its bite in pink and its reach only as pale waves', () => {
  const foe = (kind, attack, tele) => ({ id: `${kind}-1`, kind, x: 5, y: 5, packKind: true, pack: { attack, phase: 'windup', t: .3, tele } });
  for (const [kind, attack, tele] of [['veilSpinner', 'webSpit', { type: 'spit', target: { x: 8, y: 5 } }], ['gloomvast', 'vastDark', { type: 'ring', radius: 2 }]]) {
    assert.equal(ATTACK_MODULES[attack].damage, 0); assert.equal(harmlessPackMove(attack), true);
    const R = recorder(); drawPackTelegraphs(R.ctx, [foe(kind, attack, tele)], 32, 500); assert.equal(R.pink(), false, `${attack}: no pink`);
  }
  assert.equal(harmlessPackMove('stagMire'), false, 'the mire can cost health: it keeps its warning');
  for (const id of Object.keys(ATTACK_MODULES)) if (ATTACK_MODULES[id].damage > 0) assert.equal(harmlessPackMove(id), false, id);
  const maw = foe('gnawingMaw', 'devourPull', { type: 'ring', radius: 6, inhale: true }), R = recorder(); drawPackTelegraphs(R.ctx, [maw], 32, 500);
  assert.ok(R.marks.some(([k, c]) => k === 'stroke' && c === FORCE_CUE.edge), 'the pull: pale waves');
  const pinkFills = R.marks.filter(([k, c]) => k === 'fill' && (c === DANGER.fill || c === DANGER.fillStrong)); assert.equal(pinkFills.length, 1, 'one pink: the bite round the maw');
  assert.equal(bodyHitFootprint(maw).radius, .38 + .9);
});

// The probe: the creature starts its move at a Wayfarer beside it; on the frame its telegraph appears she is set just inside its
// edge (along its aim, or from a ground mark's centre), or a little outside it, and stays there until the blow and anything it
// throws are done. Inside she is hurt; outside she is not. `edge` is the telegraph's reach; the hit tests add the Wayfarer's
// body (at most .45), so outside is .6 beyond it.
function packWorld() {
  const size = 40, open = (x, y) => { const tx = Math.floor(x + .5), ty = Math.floor(y + .5); return tx >= 0 && ty >= 0 && tx < size && ty < size; };
  const w = { player: { x: 11.2, y: 10, hp: 1e9 }, width: size, height: size, dt: 1 / 30, now: 0, enemies: [], effects: [], hurts: [], jumping: false, playerVelocity: { x: 0, y: 0 }, open, tileOpen: (x, y) => open(x - .5, y - .5),
    los: () => true, move(e, dx, dy) { e.x += dx; e.y += dy; return true; }, hurt(_, amount, opts = {}) { w.hurts.push({ amount, source: opts.source }); return true; },
    slow() {}, addEffect(f) { addPackEffect(w.effects, f, w.now); }, spawnIllusion: () => null, spawnMinion() {}, pull() {}, push() {}, confuse() {}, curse() {}, say() {} };
  return w;
}
function probe(kind, id, inside, edgeOf, start = 1.2) {
  const w = packWorld(); w.player.x = 10 + start; const e = createCombatant(kind, 10, 10); e.id = 'probe'; e.aggro = true; e.packAttacks = [id]; e.packBossAttacks = []; w.enemies.push(e);
  let placed = null, done = -1;
  for (let t = 0; t < 10; t += w.dt) {
    w.now += w.dt * 1000; updatePackMonster(e, w); w.effects = tickPackEffects(w.effects, w); const s = e.pack;
    if (!placed && s?.attack === id && s.tele && s.phase === 'windup') {
      const T = s.tele, ax = T.aim?.x ?? (w.player.x - e.x), ay = T.aim?.y ?? (w.player.y - e.y), m = Math.hypot(ax, ay) || 1, edge = edgeOf(T, e), r = inside ? Math.max(.05, edge - .15) : edge + .6;
      if (T.type === 'circle') { w.player.x = T.x + r; w.player.y = T.y; } else { w.player.x = e.x + ax / m * r; w.player.y = e.y + ay / m * r; }
      placed = { type: T.type, edge }; w.hurts.length = 0; e.packAttacks = [];
    }
    if (placed && done < 0 && s.attack !== id) done = t; if (done >= 0 && t > done + 2) break;
  }
  assert.ok(placed, `${kind} ${id} winds up`);
  return { ...placed, hurt: w.hurts.length > 0 };
}
const teleEdge = (T) => T.type === 'rect' || T.type === 'lane' ? T.length : T.radius;
// Every blow whose warning is a shape on the floor at its own reach (arcs, stabs, rings, ground marks), ordinary creatures first,
// then the beasts' that read the same way. Charges, beams, lanes of travel and thrown things warn with their own lanes and
// effects (drawPackEffects' footprints, release 427).
const SHAPED = [['lumenWraith', 'bite'], ['riftLynx', 'clawSweep'], ['mirrorShade', 'longStab'], ['veilSpinner', 'leapSlam'], ['sunderjaw', 'shockwave'], ['earthGolem', 'golemPunch'], ['triceratops', 'heavySweep'], ['lamplighter', 'poleThrust'], ['ridgeDemon', 'demonCleave'], ['roofColossus', 'stoneSlam'], ['gloomShade', 'shadeTouch'], ['knellkeeper', 'bellToll'], ['spindriftMedusa', 'membranePulse'], ['gloomwisp', 'wispBewilder'], ['gloomgorge', 'gorgeHowl'], ['gloomShade', 'shadePuff'], ['gloomvast', 'vastRake'], ['gloomvast', 'vastWail'], ['questingBeast', 'qbWave'], ['questingBeast', 'qbRend'], ['psychicCrystal', 'psyPush'], ['lightningGiant', 'giantArcs'], ['lightningGiant', 'giantShock'], ['lightningGiant', 'giantSwing'], ['mountainTurtle', 'turtleStomp'], ['crimsonTyrant', 'dragonClawSpin'], ['doomChaser', 'doomRoar'], ['spinoRex', 'spinoRoar']];

test('every shaped warning covers where its blow lands, and no more (within the Wayfarer\'s body)', () => {
  for (const [kind, id] of SHAPED) {
    assert.ok(ATTACK_MODULES[id]?.damage > 0, `${id} deals damage`);
    const a = probe(kind, id, true, teleEdge), b = probe(kind, id, false, teleEdge);
    assert.equal(a.hurt, true, `${kind} ${id}: just inside its ${a.type} (${a.edge.toFixed(2)}) it lands`);
    assert.equal(b.hurt, false, `${kind} ${id}: .6 outside its ${b.type} it misses`);
  }
});

test("a pull's pink is its bite: inside the maw's reach it lands, outside it does not", () => {
  for (const [kind, id] of [['gnawingMaw', 'devourPull'], ['tremorWorm', 'wormSuction'], ['psychicCrystal', 'psyPull']]) {
    const edge = (_, e) => bodyHitFootprint(e).radius;
    assert.equal(probe(kind, id, true, edge, 3).hurt, true, `${id}: inside its bite`); assert.equal(probe(kind, id, false, edge, 3).hurt, false, `${id}: outside its bite, only pulled`);
  }
});

test("the Gloomvast's Grave Lights warn with their launch lanes, one a light, not a ring round its body", () => {
  const w = packWorld(), e = createCombatant('gloomvast', 10, 10); e.id = 'v'; e.aggro = true; e.packAttacks = ['vastLights']; e.packBossAttacks = []; w.enemies.push(e); w.player.x = 14;
  let tele = null; for (let t = 0; t < 10 && !tele; t += w.dt) { w.now += w.dt * 1000; updatePackMonster(e, w); if (e.pack?.attack === 'vastLights' && e.pack.tele) tele = e.pack.tele; }
  assert.equal(tele.type, 'tendrils'); let motes = []; for (let t = 0; t < 3 && !motes.length; t += w.dt) { w.now += w.dt * 1000; updatePackMonster(e, w); motes = w.effects.filter((f) => f.kind === 'gloomMote'); }
  assert.equal(tele.dirs.length, motes.length);
  for (let i = 0; i < motes.length; i++) { const m = Math.hypot(motes[i].vx, motes[i].vy); assert.ok(Math.abs(motes[i].vx / m - tele.dirs[i].x) < 1e-9 && Math.abs(motes[i].vy / m - tele.dirs[i].y) < 1e-9); }
  assert.ok(Math.abs(tele.width - (motes[0].radius + .3)) < 1e-9, 'as wide as a light hits');
});

test("a Gate Revenant's fireballs and breath show their lane while it warns", () => {
  const e = { x: 4, y: 4, gatePredator: true, gateAttack: { move: 'burst', phase: 'warn', target: { x: 10, y: 4 }, left: .2 } };
  let L = gateWarnLane(e); assert.equal(L.dx, 1); assert.equal(L.length, GATE_REVENANT.burst.speed * GATE_REVENANT.burst.life); assert.equal(L.width, GATE_REVENANT.burst.radius + GATE_REVENANT.hitPad);
  e.gateAttack.move = 'breath'; L = gateWarnLane(e); assert.equal(L.length, GATE_REVENANT.breath.length); assert.equal(L.width, GATE_REVENANT.breath.width + GATE_REVENANT.hitPad);
  e.gateAttack.move = 'lob'; assert.equal(gateWarnLane(e), null, 'a lob warns with its own bombs'); e.gateAttack = { ...e.gateAttack, move: 'burst', phase: 'active' }; assert.equal(gateWarnLane(e), null);
});
