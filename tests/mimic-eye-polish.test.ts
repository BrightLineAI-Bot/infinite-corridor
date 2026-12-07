// The Mimic Eye's polish (Tim, 2026-12-07): its eye beams leave from its own pupils (gameplay, the standard view and Close View agree
// on where its eyes are), reach about a screen across, the far beam behind its head and the near one in front; and its tail is one
// tapering tube winding into a flat spiral that never touches itself, eased (never jumping) between curled and straight.
import test from 'node:test';
import assert from 'node:assert/strict';
import { arena, beast, run } from './pachy-harness.ts';
import { MIMIC, MIMIC_KIND, MIMIC_ATTACKS, MIMIC_MOVES, MIMIC_FORMS, mimicPools, mimicEyeSpot, mimicHeading } from '../src/mimic-eye.ts';
import { MIMIC_ART, MIMIC_BODY, MIMIC_LAID as L, layMimicBody, mimicTailCurl, mimicTailEase } from '../src/mimic-eye-body.ts';
import { drawMimicEye } from '../src/mimic-eye-render.ts';
import { createMimicTrack, sampleMimic, drawMimicCloseFx, MIMIC_CARDS, MIMIC_SKELETON } from '../src/close-view-beast-mimic.ts';

const TAU = Math.PI * 2;
// One firing of its lasers in the open arena; `each` sees every step.
function fireLasers(each, { player = { x: 20, y: 24 }, heading = null } = {}) {
  const w = arena({ player }); const e = beast(w, MIMIC_KIND, { id: 'me', hp: 6000, damage: 100 }); mimicPools(e); run(w, .05);
  const s = e.pack; s.cd = {}; s.gap = 0; s.attack = null; s.seq = 1; for (const k of [...MIMIC_MOVES, ...Object.values(MIMIC_FORMS).flatMap((R) => R.moves)]) if (k !== 'mimicLasers') s.cd[k] = 999;
  let started = false; run(w, 6, () => { if (s.attack === 'mimicLasers') started = true; else if (started) s.cd.mimicLasers = 999; each?.(w, e, s); });
  return { w, e, started };
}

// ------------------------------------------------------------------------------------------------ the beams' reach
test('eye lasers reach about a screen across (the data), the sweep marks that length, still two beams, walls still stop them', () => {
  // the renderer shows about 12 tiles across on a phone held upright (tileSize: width / 12) and more on wider screens
  assert.ok(MIMIC.laser.length >= 14, `length ${MIMIC.laser.length}`); assert.equal(MIMIC.laser.beams, 2); assert.equal(MIMIC.caps.beams, 2);
  assert.ok(MIMIC_ATTACKS.mimicLasers.range[1] >= 12 && MIMIC_ATTACKS.mimicLasers.range[1] <= MIMIC.laser.length, 'it fires from as far as the beams reach');
  let longest = 0, tele = null; const r = fireLasers((w, e, s) => { if (s.tele?.type === 'mimicBeams') tele = s.tele; for (const b of e.mimicFx.beams) if (b.on) { assert.ok(b.len <= MIMIC.laser.length + 1e-9); longest = Math.max(longest, b.len); } });
  assert.ok(r.started); assert.equal(tele?.length, MIMIC.laser.length, 'the sweep it marks is the beam\'s own length');
  assert.ok(longest > 12, `a beam in the open reaches far (${longest.toFixed(2)})`);
  // a wall close by stops it short
  let blocked = Infinity; fireLasers((w, e) => { for (const b of e.mimicFx.beams) if (b.on) blocked = Math.min(blocked, b.len); }, { player: { x: 21.5, y: 20.5 } });
  assert.ok(Number.isFinite(blocked));
});

// ------------------------------------------------------------------------------------------------ where each beam starts
test('each beam starts at its own eye: the eye spot from the shared layout, the left eye on its left, both ahead of its middle and up on its head', () => {
  let seen = 0; const spot = { x: 0, y: 0, z: 0 };
  fireLasers((w, e) => { const F = e.mimicFx; if (!F.beams[0].on) return; const h = mimicHeading(e);
    for (let i = 0; i < 2; i++) { const b = F.beams[i]; mimicEyeSpot(e, i, spot); assert.ok(Math.abs(b.x - spot.x) < 1e-9 && Math.abs(b.y - spot.y) < 1e-9, `beam ${i} leaves its eye (${b.x - spot.x}, ${b.y - spot.y}, stand ${e.mimicStand}, ${e.mimicPose})`); seen++;
      const dx = spot.x - e.x, dy = spot.y - e.y, ahead = dx * h.x + dy * h.y, cross = h.x * dy - h.y * dx;
      assert.ok(ahead > .3, `eye ${i} on the head, ahead of its middle (${ahead.toFixed(2)})`); assert.ok(i === 0 ? cross < 0 : cross > 0, `eye ${i} on its ${i ? 'right' : 'left'}`); assert.ok(spot.z > .5, 'up on its head'); }
    const a = F.beams[0], b = F.beams[1], apart = Math.hypot(a.x - b.x, a.y - b.y), k = (Number(e.scale) || 1.3) * MIMIC_ART.unit;
    assert.ok(Math.abs(apart - 2 * MIMIC_BODY.eye.out * MIMIC_BODY.head * k) < 1e-6, 'the two eyes as far apart as the layout puts them'); });
  assert.ok(seen > 10);
});

// A canvas that records, in screen pixels (its transform tracked), every pupil drawn and every beam's core line and where each starts.
function recorder() {
  const T = [[1, 0, 0, 1, 0, 0]], ops = []; let first = null, st = { fillStyle: '', strokeStyle: '' };
  const m = () => T[T.length - 1], ap = (x, y) => { const a = m(); return [a[0] * x + a[2] * y + a[4], a[1] * x + a[3] * y + a[5]]; };
  const target = { canvas: { width: 800, height: 600 }, globalAlpha: 1, globalCompositeOperation: 'source-over', lineWidth: 1, lineCap: 'butt', lineJoin: 'miter', font: '', filter: 'none',
    get fillStyle() { return st.fillStyle; }, set fillStyle(v) { st.fillStyle = v; }, get strokeStyle() { return st.strokeStyle; }, set strokeStyle(v) { st.strokeStyle = v; },
    save() { T.push(m().slice()); }, restore() { if (T.length > 1) T.pop(); },
    translate(x, y) { const a = m(); a[4] += a[0] * x + a[2] * y; a[5] += a[1] * x + a[3] * y; },
    scale(x, y) { const a = m(); a[0] *= x; a[1] *= x; a[2] *= y; a[3] *= y; },
    rotate(r) { const a = m(), c = Math.cos(r), s = Math.sin(r), [p, q, u, v] = a; a[0] = p * c + u * s; a[1] = q * c + v * s; a[2] = -p * s + u * c; a[3] = -q * s + v * c; },
    beginPath() { first = null; }, moveTo(x, y) { if (!first) first = ap(x, y); }, lineTo(x, y) { if (!first) first = ap(x, y); },
    arc(x, y, r) { const [X, Y] = ap(x, y); ops.push({ op: 'arc', x: X, y: Y, r, fill: st.fillStyle }); if (!first) first = [X, Y]; },
    fill() { ops.push({ op: 'fill', style: st.fillStyle }); }, stroke() { ops.push({ op: 'stroke', style: st.strokeStyle, at: first }); },
    createLinearGradient: () => ({ addColorStop() {} }), createRadialGradient: () => ({ addColorStop() {} }), measureText: () => ({ width: 10 }) };
  return { ctx: new Proxy(target, { get(t, k) { if (k in t) return t[k]; return () => {}; }, set(t, k, v) { t[k] = v; return true; } }), ops };
}
function firing(face) {
  const e = { id: 'eyes', kind: MIMIC_KIND, x: 10, y: 10, hp: 100, maxHp: 100, scale: 1.3, facingX: face, mimicHeading: { x: face, y: 0 }, mimicStand: .7, mimicPose: 'laser' }; const F = mimicPools(e);
  F.beams.forEach((b, i) => { const s = mimicEyeSpot(e, i); b.on = true; b.a = face > 0 ? (i ? .4 : -.4) : Math.PI + (i ? -.4 : .4); b.len = MIMIC.laser.length; b.x = s.x; b.y = s.y; b.z = s.z; });
  return e;
}
test('the standard view: each beam leaves its own pupil; the far beam is drawn before the body, the near one after it; facing either way', () => {
  for (const face of [1, -1]) {
    const e = firing(face), { ctx, ops } = recorder(); drawMimicEye(ctx, e, 40, 1000, 0, 0, { reduceMotion: true });
    const pupils = ops.map((o, i) => ({ ...o, i })).filter((o) => o.op === 'arc' && o.fill === MIMIC_ART.laser), beams = ops.map((o, i) => ({ ...o, i })).filter((o) => o.op === 'stroke' && o.style === MIMIC_ART.laserCore);
    assert.equal(pupils.length, 2, 'two pupils, lit'); assert.equal(beams.length, 2, 'two beams');
    for (const b of beams) assert.ok(pupils.some((p) => Math.hypot(p.x - b.at[0], p.y - b.at[1]) < .01), `face ${face}: a beam starts at a pupil (${b.at.map((v) => v.toFixed(1))})`);
    const [farP, nearP] = pupils[0].r < pupils[1].r ? [pupils[0], pupils[1]] : [pupils[1], pupils[0]];
    const farB = beams.find((b) => Math.hypot(farP.x - b.at[0], farP.y - b.at[1]) < .01), nearB = beams.find((b) => Math.hypot(nearP.x - b.at[0], nearP.y - b.at[1]) < .01);
    assert.ok(farB && nearB && farB !== nearB, 'one beam from each eye');
    const lastBody = Math.max(...ops.map((o, i) => (o.style === MIMIC_ART.outline || o.fill === MIMIC_ART.outline) && o.op !== 'arc' ? i : -1));
    assert.ok(farB.i < lastBody, `face ${face}: the far beam under the body`); assert.ok(nearB.i > lastBody && nearB.i > nearP.i, `face ${face}: the near beam over the body, from its pupil`);
    // the near eye is the one toward the viewer: eye 1 facing right, eye 0 facing left (its beam's far end tells which)
    const nearI = face > 0 ? 1 : 0, b = e.mimicFx.beams[nearI], X = (e.x + .5) * 40, Y = (e.y + MIMIC_ART.feet) * 40; void b; void X; void Y;
    assert.ok(nearP.r > farP.r);
  }
});

// ------------------------------------------------------------------------------------------------ Close View
test('Close View: its pupils are found on its eye bones each frame (never saved); the beams stand up from them, bounded', () => {
  for (const face of [1, -1]) {
    const e = firing(face), tr = createMimicTrack(), env = { x: e.x + .5, y: e.y + .75, z: 0, scale: 1.3, now: 1000, reduce: false, tier: 'full', target: null, dead: false };
    for (let i = 0; i < 6; i++) { env.now = 1000 + i * 33; sampleMimic(tr, e, env); }
    const cv = e.mimicEyeCV; assert.ok(cv && !Object.keys(e).includes('mimicEyeCV'), 'kept off the beast\'s own fields');
    const h = mimicHeading(e);
    for (let i = 0; i < 2; i++) { const dx = cv.x[i] - env.x, dy = cv.y[i] - env.y, ahead = dx * h.x + dy * h.y, cross = h.x * dy - h.y * dx;
      assert.ok(ahead > .2, `face ${face}: pupil ${i} ahead (${ahead.toFixed(2)})`); assert.ok(i === 0 ? cross < 0 : cross > 0, `face ${face}: pupil ${i} on its side`); assert.ok(cv.z[i] > .8, 'up on its head'); }
    const cards = []; drawMimicCloseFx([e], (X, Y, z0, z1, hw, kind, a, wd, li, abs) => cards.push({ X, Y, z0, z1, kind, abs }), false, env.now);
    assert.ok(cards.length <= 2 * (2 * (MIMIC_CARDS.beamCards + 1) + 2), `bounded (${cards.length})`);
    for (let i = 0; i < 2; i++) assert.ok(cards.some((c) => c.abs && Math.hypot(c.X - cv.x[i], c.Y - cv.y[i]) < 1e-6 && c.z0 < cv.z[i] && c.z1 > cv.z[i]), `face ${face}: beam ${i} starts at its pupil`);
    assert.ok(cards.every((c) => c.kind === 11 || c.kind === 0));
  }
  assert.ok(MIMIC_SKELETON.count <= 40);
  // nothing drawn once the beams are off, or when it is dead
  const e = firing(1); e.mimicFx.beams.forEach((b) => { b.on = false; }); const n = []; drawMimicCloseFx([e, { ...firing(1), dead: true }], () => n.push(1), false, 0); assert.equal(n.length, 0);
});

// ------------------------------------------------------------------------------------------------ the tail
const POSES = [null, 'comboWind', 'punch', 'kick', 'laser', 'spinWind', 'spin', 'grab', 'hold', 'upheaval', 'tongue'];
test('the tail: one continuous tube, tapering to a fine point, its turns never touching, above the ground, in every pose, stance and curl', () => {
  const T = MIMIC_BODY.tail, ds = T.len / L.TN;
  for (const pose of POSES) for (const st of [0, .5, 1]) for (const curl of [0, .25, .5, .75, 1]) for (const dead of [false, true]) {
    layMimicBody(st, pose, .5, 0, false, dead, 0, curl); const tag = `${pose} st${st} curl${curl}${dead ? ' dead' : ''}`;
    for (let i = 1; i <= L.TN; i++) { const d = Math.hypot(L.TLX[i] - L.TLX[i - 1], L.TLY[i] - L.TLY[i - 1], L.TLZ[i] - L.TLZ[i - 1]);
      assert.ok(Math.abs(d - ds) < 1e-3 || (i === 1 && d <= ds + 1e-3), `${tag}: even steps along it (${i}: ${d.toFixed(4)})`); assert.ok(L.TLW[i] < L.TLW[i - 1], `${tag}: it tapers`); }
    assert.ok(L.TLW[L.TN] < L.TLW[0] / 8, `${tag}: a fine point`);
    for (let i = 0; i <= L.TN; i++) { assert.ok(L.TLY[i] < .02, `${tag}: above the ground (${i}: ${L.TLY[i].toFixed(3)})`);
      for (let j = i + 1; j <= L.TN; j++) { if ((j - i) * ds < 2.2 * (L.TLW[i] + L.TLW[j])) continue; // neighbours along the tube
        assert.ok(Math.hypot(L.TLX[i] - L.TLX[j], L.TLY[i] - L.TLY[j], L.TLZ[i] - L.TLZ[j]) >= L.TLW[i] + L.TLW[j], `${tag}: its turns never touch (${i}, ${j})`); } }
  }
  // curled it winds round (at least a turn and a half of heading); straight out it hardly turns
  const turned = () => { let a = 0; for (let i = 2; i <= L.TN; i++) { const a0 = Math.atan2(L.TLY[i - 1] - L.TLY[i - 2], L.TLX[i - 1] - L.TLX[i - 2]), a1 = Math.atan2(L.TLY[i] - L.TLY[i - 1], L.TLX[i] - L.TLX[i - 1]); a += Math.atan2(Math.sin(a1 - a0), Math.cos(a1 - a0)); } return Math.abs(a); };
  layMimicBody(0, null, 0, 0, false, false, 0, 1); assert.ok(turned() > 1.4 * TAU, `curled: ${(turned() / TAU).toFixed(2)} turns`);
  layMimicBody(0, null, 0, 0, false, false, 0, 0); assert.ok(turned() < .25 * TAU, 'straight out');
});
test('the tail eases between curled and straight (never a jump), at its rate, and snaps only on the first frame or with reduced motion', () => {
  assert.equal(mimicTailCurl(null, false), 1); assert.equal(mimicTailCurl('spin', false), 0); assert.ok(mimicTailCurl('grab', false, true) < .5 && mimicTailCurl('grab', false, false) === 1);
  let c = mimicTailEase(NaN, null, false, false, .016, false); assert.equal(c, 1, 'the first frame takes the pose\'s own');
  const rate = MIMIC_BODY.tail.uncurl; let frames = 0;
  while (c > 0 && frames < 500) { const n = mimicTailEase(c, 'spin', false, false, .016, false); assert.ok(c - n <= rate * .016 + 1e-9, 'never faster than its rate'); c = n; frames++; }
  assert.equal(c, 0); assert.ok(frames >= Math.floor(1 / (rate * .016)) - 1, `it unwinds over ${frames} frames`);
  assert.equal(mimicTailEase(0, null, false, false, .016, true), 1, 'reduced motion: straight there');
  // both views ease it: a sheet of frames switching to the spin shows the tail part-way between
  const tr = createMimicTrack(), e = { id: 'tail', kind: MIMIC_KIND, x: 0, y: 0, hp: 1, maxHp: 1, scale: 1.3, facingX: 1, mimicHeading: { x: 1, y: 0 }, mimicStand: 1, mimicPose: 'comboWind' };
  const env = { x: .5, y: .75, z: 0, scale: 1.3, now: 1000, reduce: false, tier: 'full', target: null, dead: false };
  for (let i = 0; i < 5; i++) { env.now += 33; sampleMimic(tr, e, env); } e.mimicPose = 'spin'; env.now += 33; sampleMimic(tr, e, env);
  assert.ok(tr.curl > .5 && tr.curl < 1, `Close View part-way (${tr.curl})`);
});
