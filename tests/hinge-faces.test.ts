// The Hinge Pair's faces and moves (Tim, 2026-12-27, faces rework): neutral porcelain masks that take on faces from a table, each move
// telegraphed by its face (and a glow) in its windup, the partner mirroring, opposing or keeping its own; passing faces between moves;
// the two halves joined into one two-faced head (Close the Book's hang, Heads and Tails); the new moves (Scream, Swarm Breath, Blob Lob,
// Thunder Glare, Frost Sigh, Gravity Well) with their counters; the elemental statuses through the Cloudfront's Soaked and Shocked and the
// game's burn, chill and freeze (Soaked then a fork hits harder and Shocks; burn, then frost puts it out and chills, then fire again;
// the well slows); fixed pools; a reload shows a neutral face; both views draw every face.
import test from 'node:test';
import assert from 'node:assert/strict';
import { arena, beast, run } from './pachy-harness.ts';
import { HINGE, HINGE_KIND, HINGE_ATTACKS, HINGE_MOVES, HINGE_SOLO, HINGE_TORN, HINGE_CAPS, HINGE_FACES, HINGE_FACE_KEYS, HINGE_OPPOSITE, HINGE_FACE, HINGE_FACE_PARAMS,
  hingeFaceParams, hingeFaceVec, hingeSetFace, hingePools, hingeLive, tuneHinge, resetHingeRuntime, hingeBeamOn, inCone } from '../src/hinge-pair.ts';
import { drawHinge, drawHingeGround, drawFace } from '../src/hinge-render.ts';
import { hingeMesh, createHingeTrack, sampleHinge, drawHingeCloseFx, HINGE_CV } from '../src/close-view-beast-hinge.ts';
import { CLOUDFRONT, soakFoe, soaked, shockFoe, shocked } from '../src/cloudfront.ts';

const noRandom = (fn: () => any) => { const r = Math.random; Math.random = () => { throw new Error('Math.random in the Hinge Pair'); }; try { return fn(); } finally { Math.random = r; } };
// a headless room whose world carries the game's status hooks: the Cloudfront's Soaked and Shocked on her, a burn (as game.playerFire),
// slows and stuns recorded
function room(o: any = {}) {
  const w: any = arena({ player: o.player || { x: 20, y: 26 } }); w.status = { fire: null, slows: [], stuns: [], ignites: 0, quenched: 0 };
  Object.assign(w, {
    hingeSoak: (s: number) => soakFoe(w.player, w.now, s), hingeWet: () => soaked(w.player, w.now), hingeShock: () => shockFoe(w.player, w.now), hingeQuench: () => { const was = !!w.status.fire; if (was) w.status.quenched++; w.status.fire = null; return was; },
    ignite: (s: number, dps: number) => { w.status.ignites++; w.status.fire = { left: s, dps }; }, slow: (f: number, s: number) => w.status.slows.push([f, s, w.now]), stun: (s: number) => w.status.stuns.push([s, w.now]),
  });
  return w;
}
function pair(w: any, o: any = {}) {
  const make = (side: number, x: number, y: number) => { const e: any = beast(w, HINGE_KIND, { id: `${o.id || 'p'}:${side ? 'weep' : 'smile'}`, x, y, hp: 1e5, damage: 100 }); tuneHinge(e, 'hall', side); e.hp = e.maxHp = 1e5; e.damage = 100; e.aggro = true; e.hingePartner = `${o.id || 'p'}:${side ? 'smile' : 'weep'}`; e.hingeOf = o.id || 'p'; hingePools(e); return e; };
  return [make(0, o.ax ?? 18, o.ay ?? 20), make(1, o.bx ?? 22, o.by ?? 20)];
}
// only `keep` may be chosen; `mover` (a mask) the one that makes a solo move
function only(a: any, b: any, keep: string[], mover: any = null) {
  for (const e of [a, b]) { e.pack.cd ||= {}; e.pack.opened = true; for (const id of HINGE_MOVES) e.pack.cd[id] = keep.includes(id) && (!mover || e === mover || !HINGE_SOLO.includes(id)) ? 0 : 1e9; }
}
// make one move (with `mover`), from its start to its end, then `after` s more
function doMove(w: any, a: any, b: any, id: string, mover: any = a, after = .3) { only(a, b, [id], mover); mover.pack.last = null; let began = false;
  for (let i = 0; i < 400; i++) { run(w, w.dt); if (mover.pack.attack === id) began = true; else if (began && !mover.pack.attack) break; } assert.ok(began, `${id} made`); run(w, after); }
const by = (w: any, id: string) => w.hurts.filter((h: any) => h.source === id);
const moving = (a: any, b: any) => (a.pack.attack ? a : b.pack.attack ? b : null);

test('the faces: a frozen table of eleven, neutral at rest, each with its opposite; every move has its own telling face', () => {
  assert.ok(Object.isFrozen(HINGE_FACES) && Object.isFrozen(HINGE_FACE) && Object.isFrozen(HINGE_OPPOSITE));
  assert.deepEqual([...HINGE_FACE_KEYS], ['neutral', 'smiling', 'laughing', 'sad', 'angry', 'apathetic', 'wicked', 'demonic', 'screaming', 'serene', 'hollow']);
  for (const k of HINGE_FACE_KEYS) { assert.ok(HINGE_FACES[HINGE_OPPOSITE[k]], `${k}'s opposite`); assert.equal(hingeFaceVec(k).length, HINGE_FACE_PARAMS); }
  assert.equal(HINGE_FACES.neutral.glow, null); assert.equal(HINGE_FACES.neutral.open, 0);
  assert.deepEqual([HINGE_OPPOSITE.smiling, HINGE_OPPOSITE.sad, HINGE_OPPOSITE.angry, HINGE_OPPOSITE.apathetic], ['sad', 'smiling', 'apathetic', 'angry'], 'one happy and one sad; one angry and one apathetic');
  const pairs: any = {}; for (const id of [...HINGE_MOVES, 'hingeBeam']) { const M: any = HINGE_ATTACKS[id]; assert.ok(HINGE_FACES[M.face], id); if (id !== 'hingeBeam' && id !== 'hingeHeads') { assert.equal(pairs[M.face], undefined, `${M.face} tells one move only`); pairs[M.face] = id; } }
  assert.deepEqual([HINGE_ATTACKS.hingeScream.face, HINGE_ATTACKS.hingeSwarm.face, HINGE_ATTACKS.hingeBlob.face, HINGE_ATTACKS.hingeThunder.face, HINGE_ATTACKS.hingeFrost.face, HINGE_ATTACKS.hingeWell.face, HINGE_ATTACKS.hingeRain.face],
    ['screaming', 'demonic', 'wicked', 'angry', 'apathetic', 'serene', 'sad']);
  assert.deepEqual([HINGE_ATTACKS.hingeHeads.face, HINGE_ATTACKS.hingeHeads.partnerFace], ['screaming', 'demonic'], 'Heads and Tails: one side screams, the other breathes the swarm');
  assert.equal(HINGE.thunder.wet, CLOUDFRONT.soaked.damage, 'the Cloudfront\'s own Soaked multiple');
  assert.deepEqual([...HINGE_TORN[0], ...HINGE_TORN[1]].sort(), [...HINGE_SOLO].sort(), 'torn, the solo moves split between them');
  assert.doesNotMatch(JSON.stringify([HINGE_FACES, HINGE_ATTACKS]), /janus|persona|phantom|opera|zelda|souls/i);
});

test('a change of face morphs: from the face it had to the new one over the morph, each at its strength over neutral', () => {
  const e: any = { hingeExpr: 'neutral', hingeExprAmt: 1, hingeExprT: 99 }, N = hingeFaceVec('neutral'), S = hingeFaceVec('screaming');
  assert.ok(hingeSetFace(e, 'screaming', 1)); assert.equal(e.hingeExprWas, 'neutral'); assert.equal(hingeSetFace(e, 'screaming', 1), false, 'the same face: no change');
  e.hingeExprT = 0; assert.deepEqual([...hingeFaceParams(e)], [...N], 'it starts from the old face');
  e.hingeExprT = HINGE_FACE.morph / 2; const mid = hingeFaceParams(e)[11]; assert.ok(mid > .2 && mid < .8, `half way the mouth half open: ${mid}`);
  e.hingeExprT = HINGE_FACE.morph; assert.deepEqual([...hingeFaceParams(e)], [...S]);
  hingeSetFace(e, 'sad', .5); e.hingeExprT = 99; const v = hingeFaceParams(e), Sd = hingeFaceVec('sad'); for (let i = 0; i < HINGE_FACE_PARAMS; i++) assert.ok(Math.abs(v[i] - (N[i] + (Sd[i] - N[i]) * .5)) < 1e-9, 'half strength: half way from neutral');
});

test('each move shows its face in its windup, glowing, and the face goes back to neutral after; the partner mirrors, opposes or keeps its own', () => {
  for (const id of HINGE_SOLO) {
    const w = room({ player: { x: 20, y: 24.5 } }), [a, b] = pair(w); only(a, b, [id], a); let seen = false, glow = 0, ended = false;
    run(w, 6, () => { if (a.pack.attack === id && a.pack.phase === 'windup') { seen = true; assert.equal(a.hingeExpr, HINGE_ATTACKS[id].face, `${id}: its face`); glow = Math.max(glow, a.hingeGlow); } if (seen && !a.pack.attack && !ended) { ended = true; assert.equal(a.hingeExpr, 'neutral', `${id}: neutral after`); } });
    assert.ok(seen, `${id} made`); assert.ok(glow > .5, `${id}: it glows in its windup (${glow.toFixed(2)})`); }
  const kinds = new Set<string>();
  for (let i = 0; i < 40 && kinds.size < 3; i++) { const w = room({ player: { x: 20, y: 24.5 } }), [a, b] = pair(w, { id: `seed${i}` }); only(a, b, ['hingeScream'], a);
    run(w, 1.5, () => { if (a.pack.attack === 'hingeScream' && a.pack.phase === 'windup' && a.pack.t < HINGE_ATTACKS.hingeScream.windup - .25) { const f = b.hingeExpr; kinds.add(f === 'screaming' ? 'mirror' : f === HINGE_OPPOSITE.screaming ? 'opposite' : f === 'neutral' ? 'own' : `other:${f}`); assert.ok(!(b.hingeGlow > .05), 'the partner never glows for a solo move'); } }); }
  assert.deepEqual([...kinds].sort(), ['mirror', 'opposite', 'own'], 'mirror, opposite and its own');
});

test('between moves: neutral for the most part, with passing faces at half strength (the same, opposite or unrelated), never glowing', () => {
  const w = room(), [a, b] = pair(w); for (const e of [a, b]) { e.pack.gap = 1e9; } let neutral = 0, n = 0, same = 0, opp = 0; const faces = new Set();
  run(w, 60, () => { n++; if (a.hingeExpr === 'neutral') neutral++; else { faces.add(a.hingeExpr); assert.equal(a.hingeExprAmt, HINGE_FACE.idleAmt); if (b.hingeExpr === a.hingeExpr) same++; if (b.hingeExpr === HINGE_OPPOSITE[a.hingeExpr]) opp++; } assert.ok(a.hingeGlow < .01 && b.hingeGlow < .01); });
  assert.ok(neutral / n > .5, `mostly neutral ${(neutral / n).toFixed(2)}`); assert.ok(faces.size >= 3, [...faces].join()); assert.ok(same > 0 && opp > 0, `mirrored ${same}, opposite ${opp}`);
});

test('joined: Close the Book closes the halves into one head that turns; one blow on both lands paired; the beam is off while joined', () => {
  const w = room({ player: { x: 20, y: 25 } }), [a, b] = pair(w); only(a, b, ['hingeBook']); let joined = 0, spin0: any = null, spun = 0, beamOff = true, both = false;
  run(w, 4, () => { if (a.pack.attack === 'hingeBook' && a.pack.phase === 'recover' && a.hingeJoin > .5) { joined++; assert.ok(Math.hypot(a.x - b.x, a.y - b.y) < 1e-6, 'one head: both at one point'); assert.ok(Math.abs(Math.cos(b.hingeSpin - a.hingeSpin) + 1) < 1e-6, 'back to back');
    spin0 ??= a.hingeSpin; spun = Math.abs(a.hingeSpin - spin0); beamOff &&= !hingeBeamOn(a, b); if (!both && joined === 5) { a.hp -= 50; b.hp -= 50; } if (a.hingeBoth < .1) both = true; } });
  assert.ok(joined > 10 && spun > .2 && beamOff, `joined ${joined}, turned ${spun.toFixed(2)}`); assert.ok(both, 'one blow on both: "both!"');
});

test('Heads and Tails: the head turns; the screaming face staggers her once as it passes, the demonic face bites behind; right under it she is safe', () => {
  { const w = room({ player: { x: 20, y: 25 } }), [a, b] = pair(w); only(a, b, ['hingeHeads']); let act = 0, a0: any = null, a1 = 0, faces = '';
    run(w, 5, () => { if (a.pack.attack === 'hingeHeads' && a.pack.phase === 'active') { act++; assert.equal(a.hingeJoin, 1); assert.ok(Math.hypot(a.x - b.x, a.y - b.y) < 1e-6); a0 ??= a.hingeSpin; a1 = a.hingeSpin; faces = `${a.hingeExpr}/${b.hingeExpr}`; } });
    assert.ok(act > 30); assert.ok(Math.abs(a1 - a0) > Math.PI * 1.4, 'it turns most of the way round'); assert.equal(faces, 'screaming/demonic');
    assert.equal(by(w, 'hingeHeads').filter((h: any) => h.by === a.id).length, 1, 'the scream once'); assert.ok(by(w, 'hingeHeads').filter((h: any) => h.by === b.id).length >= 1, 'the swarm behind'); assert.ok(w.status.stuns.length >= 1, 'staggered'); }
  { const w = room({ player: { x: 20, y: 25 } }), [a, b] = pair(w); only(a, b, ['hingeHeads']);
    run(w, 5, () => { if (a.pack.attack === 'hingeHeads' && a.pack.phase !== 'windup') { w.player.x = a.x + .2; w.player.y = a.y + .2; } }); assert.equal(by(w, 'hingeHeads').length, 0, 'under the head'); }
});

test('Scream: rings of sound over the marked cone; the first to catch her staggers her; out of the cone, nothing; at most three rings', () => {
  const go = (step: boolean) => { const w = room({ player: { x: 20, y: 24 } }), [a, b] = pair(w); only(a, b, ['hingeScream'], a); let cone = false, rings = 0;
    run(w, 2.5, () => { const m = a.hingeFx.marks.find((q: any) => q.on && q.kind === 'cone'); cone ||= !!m; rings = Math.max(rings, hingeLive(a, 'rings'));
      if (step && a.pack.attack === 'hingeScream' && a.pack.phase === 'windup' && a.pack.t < .2) { const d = a.pack.data; w.player.x = a.x - d.ay * 3.5; w.player.y = a.y + d.ax * 3.5; } });
    return { w, cone, rings }; };
  const hit = go(false); assert.ok(hit.cone); assert.equal(by(hit.w, 'hingeScream').length, 1, 'one ring lands'); assert.ok(hit.w.status.stuns.some((s: any) => s[0] === HINGE.scream.stagger)); assert.ok(hit.rings >= 2 && hit.rings <= HINGE_CAPS.rings);
  const out = go(true); assert.equal(by(out.w, 'hingeScream').length, 0, 'stepped out of the cone');
});

test('Swarm Breath: a stream of crawlers from mouth and eyes over the cone, biting while she stands in it; stepped aside, nothing; the swarm is a fixed pool', () => {
  const w = room({ player: { x: 20, y: 23.5 } }), [a, b] = pair(w); only(a, b, ['hingeSwarm'], a); let most = 0, demonic = false;
  run(w, 3.2, () => { most = Math.max(most, hingeLive(a, 'swarm')); demonic ||= a.hingeExpr === 'demonic' && a.pack.phase === 'windup'; });
  assert.ok(demonic); assert.ok(by(w, 'hingeSwarm').length >= 4, `bites ${by(w, 'hingeSwarm').length}`); assert.ok(most >= 8 && most <= HINGE_CAPS.swarm, `crawlers ${most}`); assert.equal(a.hingeFx.swarm.length, HINGE_CAPS.swarm);
  const v = room({ player: { x: 20, y: 23.5 } }), [c, d] = pair(v); only(c, d, ['hingeSwarm'], c);
  run(v, 3.2, () => { if (c.pack.attack === 'hingeSwarm' && c.pack.phase === 'active') { const q = c.pack.data; v.player.x = c.x - q.ay * 4.8; v.player.y = c.y + q.ax * 4.8; } });
  assert.ok(by(v, 'hingeSwarm').length <= 1, 'out to the side (the breath turns slowly after her)');
});

test('Blob Lob: blobs arc onto their rings and burst, setting her alight; one a lob leaves a lava puddle; at most three blobs and three puddles', () => {
  const w = room({ player: { x: 20, y: 25 } }), [a, b] = pair(w); only(a, b, ['hingeBlob'], a); let blobs = 0, puddles = 0;
  run(w, 3, () => { blobs = Math.max(blobs, hingeLive(a, 'blobs')); puddles = Math.max(puddles, hingeLive(a, 'puddles')); });
  assert.ok(by(w, 'hingeBlob').length >= 1, 'a burst lands'); assert.ok(w.status.ignites >= 1 && w.status.fire, 'set alight'); assert.equal(blobs, HINGE.blob.blobs); assert.equal(puddles, 1, 'a lava puddle');
  for (let i = 0; i < 6; i++) { a.pack.cd.hingeBlob = 0; a.pack.last = null; run(w, 2.5, () => { puddles = Math.max(puddles, hingeLive(a, 'puddles')); }); }
  assert.ok(puddles <= HINGE_CAPS.puddles && a.hingeFx.puddles.length === HINGE_CAPS.puddles, `puddles ${puddles}`);
  // standing in a puddle burns again; it is a jumpable hazard on the floor
  const u = a.hingeFx.puddles.find((q: any) => q.on); if (u) { w.player.x = u.x; w.player.y = u.y; const n = by(w, 'hingeBlob').length; a.pack.cd.hingeBlob = 1e9; run(w, 1.2); assert.ok(by(w, 'hingeBlob').length > n && by(w, 'hingeBlob').at(-1).jumpable); }
});

test('water then lightning: the rain Soaks her (the Cloudfront\'s Soaked); a fork on a Soaked Wayfarer hits 1.5 times as hard and Shocks her; dry, neither', () => {
  const fork = (wet: boolean) => { const w = room({ player: { x: 20, y: 25 } }), [a, b] = pair(w);
    if (wet) { doMove(w, a, b, 'hingeRain', a, 0); assert.ok(by(w, 'hingeRain').length >= 1); assert.ok(soaked(w.player, w.now), 'Soaked'); assert.ok(a.hingeFx.wet > 0); }
    doMove(w, a, b, 'hingeThunder', a, 0); return { w, a }; };
  const dry = fork(false), wet = fork(true), d0 = by(dry.w, 'hingeThunder')[0], d1 = by(wet.w, 'hingeThunder')[0];
  assert.ok(d0 && d1, 'the first fork lands where she stands'); assert.equal(d1.amount, Math.ceil(d0.amount * HINGE.thunder.wet)); assert.ok(shocked(wet.w.player, wet.w.now) || wet.a.hingeFx.shock >= 0, 'Shocked');
  assert.ok(!shocked(dry.w.player, dry.w.now), 'dry: not Shocked');
  // shocked was laid at the strike (the Cloudfront's Shock runs a short while): check right at it
  const w = room({ player: { x: 20, y: 25 } }), [a, b] = pair(w); soakFoe(w.player, 0, 60); only(a, b, ['hingeThunder'], a); let shockSeen = false; run(w, 2.2, () => { shockSeen ||= shocked(w.player, w.now); }); assert.ok(shockSeen, 'Shocked on the strike');
});

test('fire, then ice, then fire: a blob burns her, the frost puts the burn out and chills her (slowed), frost again while chilled freezes her, and fire burns her again', () => {
  const w = room({ player: { x: 20, y: 24.5 } }), [a, b] = pair(w);
  doMove(w, a, b, 'hingeBlob', a, 0); assert.ok(w.status.fire, 'burning'); for (const u of a.hingeFx.puddles) u.on = false; // she steps off the lava
  doMove(w, a, b, 'hingeFrost', a, 0); assert.equal(w.status.fire, null, 'put out'); assert.ok(w.status.quenched >= 1); assert.ok(w.status.slows.some((s: any) => s[0] === HINGE.frost.slow), 'chilled'); assert.ok(a.hingeFx.chill > 0);
  assert.equal(w.status.stuns.length, 0, 'not frozen the first time');
  a.pack.gap = 0; doMove(w, a, b, 'hingeFrost', a, 0); assert.ok(w.status.stuns.some((s: any) => s[0] === HINGE.frost.freeze), 'chilled already: frozen'); assert.ok(a.hingeFx.frozen > 0 || w.status.stuns.length);
  doMove(w, a, b, 'hingeBlob', a, 0); assert.ok(w.status.fire, 'and burning again');
});

test('Gravity Well: inside it she is slowed hard and crushed when it closes; walked out, only the slow', () => {
  const stay = room({ player: { x: 20, y: 25 } }), [a, b] = pair(stay); only(a, b, ['hingeWell'], a); run(stay, 3.4);
  assert.ok(stay.status.slows.filter((s: any) => s[0] === HINGE.well.slow).length > 20, 'slowed each frame inside'); assert.equal(by(stay, 'hingeWell').length, 1, 'crushed');
  const go = room({ player: { x: 20, y: 25 } }), [c, d] = pair(go); only(c, d, ['hingeWell'], c);
  run(go, 3.4, () => { if (c.pack.attack === 'hingeWell' && c.pack.phase === 'active') go.player.x = Math.min(30, go.player.x + 3.5 * go.dt); });
  assert.equal(by(go, 'hingeWell').length, 0, 'walked out'); assert.ok(go.status.slows.length > 0);
});

test('bounded and deterministic over a long fight with every move: fixed pools, never over their caps, no Math.random, faces alike run to run', () => {
  const fight = () => noRandom(() => { const w = room(), [a, b] = pair(w); const log: any[] = []; const F = [a.hingeFx, b.hingeFx];
    run(w, 120, (t: number) => { for (const e of [a, b]) for (const k of Object.keys(HINGE_CAPS)) { assert.equal(e.hingeFx[k].length, (HINGE_CAPS as any)[k]); assert.ok(hingeLive(e, k) <= (HINGE_CAPS as any)[k]); }
      if (Math.round(t * 30) % 20 === 0) log.push([a.x.toFixed(3), b.y.toFixed(3), a.hingeExpr, b.hingeExpr, a.pack.attack, b.pack.attack, a.hingeJoin.toFixed(2)]); });
    assert.equal(a.hingeFx, F[0]); const made = new Set(log.map((q) => q[4]).concat(log.map((q) => q[5])).filter(Boolean)); return [log, w.hurts.map((h: any) => [h.source, h.t]), made.size]; });
  const one = fight(), two = fight(); assert.deepEqual(one[0], two[0]); assert.deepEqual(one[1], two[1]); assert.ok((one[2] as number) >= 7, `moves made ${one[2]}`);
});

test('a reload resumes no move and shows a neutral face, unjoined, unlit; the statuses it drew are gone', () => {
  const w = room(), [a, b] = pair(w); only(a, b, ['hingeHeads']); run(w, 1.6); assert.ok(a.hingeJoin > 0);
  hingeSetFace(a, 'demonic', 1); a.hingeGlow = 1; a.hingeFx.wet = 3; resetHingeRuntime(a);
  assert.deepEqual([a.hingeExpr, a.hingeJoin, a.hingeGlow, a.hingeFx.wet], ['neutral', 0, 0, 0]); for (const k of Object.keys(HINGE_CAPS)) assert.equal(hingeLive(a, k), 0);
});

function ctxStub() { const calls = { n: 0 }; const fn = () => { calls.n++; }; return new Proxy({}, { get: (_t, k) => k === 'calls' ? calls : typeof k === 'string' && /^create(Linear|Radial)Gradient$/.test(k) ? () => ({ addColorStop() {} }) : fn, set: () => true }) as any; }
test('both views: every face draws, alone, glowing and joined, at every tier; Close View moves the features and lights the eyes only for a glowing face; cards stay bounded', () => {
  const w = room(), [a, b] = pair(w); run(w, .2); const P = new Float64Array(HINGE_FACE_PARAMS);
  for (const k of HINGE_FACE_KEYS) { a.hingeExpr = k; a.hingeExprT = 99; a.hingeGlow = 1; for (const pres of [null, { quality: 'low' }, { reduceMotion: true }]) { const c = ctxStub(); assert.ok(drawHinge(c, a, 40, 1000, 0, 0, pres, w.enemies)); assert.ok(c.calls.n > 20, k); }
    drawFace(ctxStub(), hingeFaceParams(a, P), 20, 30, 40, 1, false); }
  a.hingeJoin = b.hingeJoin = 1; b.x = a.x; b.y = a.y; for (const sp of [0, 1, 2, 3, 4, 5]) { a.hingeSpin = sp; assert.ok(drawHinge(ctxStub(), a, 40, 1000, 0, 0, null, w.enemies)); assert.ok(drawHinge(ctxStub(), b, 40, 1000, 0, 0, null, w.enemies)); }
  // the Close View face: each face its own skin; the eyes' channels lit only as a glowing face asks
  const skins = new Set<string>(); a.hingeJoin = 0;
  for (const k of HINGE_FACE_KEYS) { a.hingeExpr = k; a.hingeExprT = 99; a.hingeGlow = 1; const tr = createHingeTrack(), F = sampleHinge(tr, a, { x: a.x, y: a.y, z: 0, now: 1000, scale: 1, tier: 'full', target: w.player, reduce: true });
    skins.add(Array.from(F.skin.slice(24, 240), (v: number) => v.toFixed(4)).join()); const G = HINGE_FACES[k].glow;
    assert.equal(F.emitA[1] > .5, G === 'ember', `${k} ember`); assert.equal(F.emitA[2] > .5, G === 'cold', `${k} cold`); }
  assert.equal(skins.size, HINGE_FACE_KEYS.length, 'every face moves the features its own way');
  for (const t of ['full', 'balanced', 'low']) assert.ok(hingeMesh(t, a).triangles <= (HINGE_CV.triangles as any)[t]);
  // every pool full: the cards stay bounded
  for (const e of [a, b]) for (const k of Object.keys(HINGE_CAPS)) for (const q of e.hingeFx[k]) Object.assign(q, { on: true, t: .1, warn: 0, total: 0, life: 1, flight: 1, r: 1, reach: 3, half: .5, kind: q.kind ?? 0 });
  let cards = 0; drawHingeCloseFx(w.enemies, () => { cards++; }, false, 1000); const per = HINGE_CAPS.drops * 2 + HINGE_CAPS.blobs + HINGE_CAPS.puddles + HINGE_CAPS.rings * HINGE_CV.cards.maxRing + HINGE_CAPS.swarm * 2;
  assert.ok(cards <= 2 * per + 2 * HINGE_CV.cards.maxBeam, `${cards}`); assert.ok(drawHingeGround(ctxStub(), a, 40, 1000, {}));
  assert.ok(inCone(3, 0, 0, 0, 1, 0, 4, .4) && !inCone(0, 3, 0, 0, 1, 0, 4, .4) && !inCone(5, 0, 0, 0, 1, 0, 4, .4, 0) && !inCone(.5, 0, 0, 0, 1, 0, 4, .4, .75));
});

// Review note (other session, 2026-12-27): an untorn mask whose partner is missing from the enemy list must not bank every hit forever.
test('a mask whose partner is missing takes its hits and can fall (no endless banking)', async () => {
  const { hingeReconcile, hingeSpare } = await import('../src/hinge-pair.ts');
  const e: any = { id: 'x:smile', kind: 'hingePair', hingePair: true, hingePartner: 'x:weep', maxHp: 1000, hp: 1000, hingeHp: 1000 };
  e.hp = 900; hingeReconcile(e, null, 0, null); assert.equal(e.hp, 900); assert.equal(e.hingeHp, 900, 'the hit landed');
  e.hp = 0; const game: any = { enemies: [e], lastUpdateNow: 0 }; assert.equal(hingeSpare(game, e), false, 'no partner: it may die');
});
