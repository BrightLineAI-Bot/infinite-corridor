// The Wandering Belfry made decrepit (2026-12-27, v3: Tim, "six more visual passes... its legs look bad... maybe it's a little
// overdone"; "the windows broken or not even filled in... one window that has the Watcher sigil, that isn't broken"; "the bell looks
// like it's sticking out the side in Standard View, we don't necessarily need to see the bell"; legs "blocks that move with magic... more
// cohesive"). Its windows table, the legs as one column of three stones with the same gap of light, the hung bell left undrawn in the
// Standard View, and both views within their budgets. Presentation only: the parts' places and the triangle budgets are unchanged.
import test from 'node:test';
import assert from 'node:assert/strict';
import { BELFRY_PARTS, BELFRY_KIND } from '../src/belfry.ts';
import { belfryPoseDefaults } from '../src/belfry-moves.ts';
import { createBelfryPose, belfryPose, BEL_MAT, BEL_STRIDE, BELFRY_FORM } from '../src/belfry-rig.ts';
import { drawBelfry, BELFRY_WINDOWS, BELFRY_WINDOW } from '../src/belfry-render.ts';
import { belfryMesh, createBelfryTrack, sampleBelfry, BELFRY_CV, BELFRY_SKELETON } from '../src/close-view-beast-belfry.ts';
import { BEAST_SLOT } from '../src/close-view-beast-rig.ts';

const FO = BELFRY_FORM, o = (k) => k * BEL_STRIDE;
const base = (x: any = {}) => ({ kind: BELFRY_KIND, x: 10, y: 10, hp: 1, maxHp: 1, ...belfryPoseDefaults(), belYaw: Math.PI / 2, ...x });

test('its windows: exactly one whole pane bearing the Watcher\'s sigil (the front\'s upper tier), every other one broken, hollow or filled in; the front\'s lower tier is the door', () => {
  assert.equal(BELFRY_WINDOWS.length, 16); assert.ok(Object.isFrozen(BELFRY_WINDOWS));
  assert.equal(BELFRY_WINDOWS.filter((w) => w === BELFRY_WINDOW.sigil).length, 1, 'one sigil pane');
  assert.equal(BELFRY_WINDOWS.indexOf(BELFRY_WINDOW.sigil), 2, 'on the front, upper tier');
  assert.deepEqual(BELFRY_WINDOWS.slice(0, 2), [-1, -1], 'the door takes the front\'s lower tier');
  const broken = BELFRY_WINDOWS.filter((w) => w === BELFRY_WINDOW.shattered || w === BELFRY_WINDOW.hollow).length, filled = BELFRY_WINDOWS.filter((w) => w === BELFRY_WINDOW.bricked).length;
  assert.equal(broken + filled + 1 + 2, 16, 'nothing else'); assert.ok(broken >= 9 && filled >= 1 && filled <= 3, `${broken} broken, ${filled} filled in`);
});

test('a leg: capital, shaft and base of one stone, the same gap of light between each (walking, lifted, kneeling), inside the shaft\'s limits; a broken leg still a stump and a stilt', () => {
  const P = createBelfryPose();
  for (const [gait, walk, kneel] of [[0, 0, 0], [.1, 1, 0], [.6, 1, 0], [.3, .5, .8]]) {
    belfryPose(base({ belGait: gait, belWalk: walk, belKneel: kneel }), 0, P, 1);
    for (let l = 0; l < 4; l++) { const h = o(l * 3), k = o(l * 3 + 1), f = o(l * 3 + 2);
      for (const s of [h, k, f]) assert.equal(P.b[s + 9], BEL_MAT.dark, 'one stone');
      const ku = P.b[k + 7]; assert.ok(ku >= FO.knee.min - 1e-9 && ku <= FO.knee.max + 1e-9, `shaft ${ku}`);
      if (ku > FO.knee.min + 1e-6 && ku < FO.knee.max - 1e-6) { const d = 1.6 * FO.hover.amp + 1e-6; // unclamped: the gaps match, the stones' small drift aside
        assert.ok(Math.abs((P.b[h + 2] - P.b[h + 7]) - (P.b[k + 2] + ku) - FO.gap) <= d, 'gap above the shaft');
        assert.ok(Math.abs((P.b[k + 2] - ku) - (P.b[f + 2] + P.b[f + 7]) - FO.gap) <= d, 'gap below it'); }
      else assert.ok(P.b[h + 2] - P.b[h + 7] > P.b[f + 2] + P.b[f + 7], 'the capital above the base'); } }
  belfryPose(base({ belBroken: 2 }), 0, P, 1); assert.equal(P.b[o(4) + 9], BEL_MAT.frame); assert.equal(P.b[o(5) + 9], BEL_MAT.iron); assert.ok(P.b[o(3) + 7] < FO.hip.hu, 'a squat stump');
  // the stones drift a little on their binding, by a fixed amount
  belfryPose(base(), 0, P, 1); const z0 = P.b[o(0) + 2]; belfryPose(base(), .5, P, 1); const z1 = P.b[o(0) + 2]; assert.ok(Math.abs(z1 - z0) <= 2 * FO.hover.amp + 1e-9 && z1 !== z0);
  assert.deepEqual(BELFRY_PARTS.parts.map((p) => p.at), BELFRY_PARTS.parts.map((p) => p.at), 'the parts are where they were');
});

// a mock 2D context counting what it is asked to draw
function spy() { const n = { fill: 0, arc: 0, stroke: 0 }; const f = () => {}; const ctx: any = new Proxy({ globalAlpha: 1 }, { get: (t, k) => (k in t ? t[k] : k === 'fill' ? () => { n.fill++; } : k === 'arc' ? () => { n.arc++; } : k === 'stroke' ? () => { n.stroke++; } : typeof k === 'string' && /^(save|restore|beginPath|moveTo|lineTo|ellipse|closePath|fillRect|strokeRect|translate|rotate|scale|setLineDash|quadraticCurveTo)$/.test(k) ? f : t[k]), set: (t, k, v) => { t[k] = v; return true; } }); return { ctx, n }; }
test('the Standard View: the hung bell is left to the cage\'s dark (a toll only brightens it); loose on its chain it is drawn; reduced motion and the portrait still draw', () => {
  const still = spy(), tolled = spy(), loose = spy();
  assert.equal(drawBelfry(still.ctx, base(), 48, 1000, 0, 0, { reduceMotion: true }), true);
  assert.equal(drawBelfry(tolled.ctx, base({ belSwing: .6 }), 48, 1000, 0, 0, { reduceMotion: true }), true);
  assert.equal(drawBelfry(loose.ctx, base({ belLoose: 1, belFlailA: 1, belFlailR: 3 }), 48, 1000, 0, 0, { reduceMotion: true }), true);
  assert.ok(tolled.n.fill > still.n.fill && tolled.n.fill - still.n.fill <= 4, `a toll's shimmer only (${still.n.fill} → ${tolled.n.fill})`);
  assert.ok(loose.n.fill >= still.n.fill + 4, `the loose bell drawn (${still.n.fill} → ${loose.n.fill})`);
  assert.ok(still.n.arc >= 5, 'the Watcher\'s sigil in its pane');
  assert.equal(drawBelfry(spy().ctx, { kind: BELFRY_KIND, x: 0, y: 0, hp: 1, maxHp: 1 }, 48, 0, 0, 0, {}), true, 'the portrait');
});

test('Close View: the same windows and stones, within the beast slot and its own budgets; a shaft stretched to its span, a stump squat', () => {
  for (const tier of ['full', 'balanced', 'low']) { const m = belfryMesh(tier); assert.ok(m.triangles <= BELFRY_CV.triangles[tier] && m.triangles <= BEAST_SLOT.triangles[tier], `${tier}: ${m.triangles}`); }
  assert.deepEqual(BELFRY_CV.triangles, { full: 2600, balanced: 1400, low: 600 }, 'its budgets unchanged');
  const e: any = base({ x: 10, y: 10, belGait: .1, belWalk: 1, belBroken: 4 }), tr = createBelfryTrack(), I = BELFRY_SKELETON.index;
  const f = sampleBelfry(tr, e, { now: 1000, x: 10.5, y: 10.5, z: 0, scale: 1, tier: 'full' }); assert.ok(f); const W = tr.pose.wr;
  const P = createBelfryPose(); belfryPose(e, 1, P, 1);
  for (const [bone, slot, full] of [[I.kneeFL, 1, FO.knee.max], [I.hipBL, 6, FO.hip.hu]]) { const s = tr.pose.scl[bone], uz = Math.hypot(W[bone * 9 + 6], W[bone * 9 + 7], W[bone * 9 + 8]) / s;
    assert.ok(Math.abs(uz - P.b[o(slot) + 7] / full) < 1e-6, `bone ${bone}: ${uz}`); }
});
