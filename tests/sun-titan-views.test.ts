// The Sun Titan's two views (Tim, 2026-12-06): the standard view's art draws every pose, the lionesses, the dead and the void-touched
// without throwing; its ground, dark, the Nova Lion's flame and the void's HUD icon draw; Close View's lion and lioness stay inside the
// beast and minion allowances at every tier, skin finitely through every pose, and its cards draw.
import test from 'node:test';
import assert from 'node:assert/strict';
import { BEAST_SLOT } from '../src/close-view-beast-rig.ts';
import { CLOSE_VIEW_BEASTS, closeViewBeastAllowance, closeViewBeastEligible } from '../src/close-view-beasts.ts';
import { SUN_SKELETON, LIONESS_SKELETON, sunMesh, lionessMesh, createSunTrack, sampleSun, createLionessTrack, sampleLioness, drawSunCloseFx, sunVoidShown, SUN_RIG } from '../src/close-view-beast-sun.ts';
import { SUN_POSES, drawSunTitan, drawSunGround, drawSunDark, drawNovaFlame, drawSunVoidIcon } from '../src/sun-titan-render.ts';
import { SUN, sunPools, doseSunVoid, ensureSunTitanState } from '../src/sun-titan.ts';
import { freshSave } from '../src/types.ts';

const ctx2d = (calls) => new Proxy({}, { get: (_, k) => k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : (...a) => { calls.n++; for (const v of a) if (typeof v === 'number' && !Number.isFinite(v)) calls.bad++; }, set: () => true });
const TIERS = ['full', 'balanced', 'low'];
const titan = (extra = {}) => { const e = { id: 7, kind: 'sunTitan', x: 10, y: 10, scale: 1.4, facingX: 1, hp: 100, maxHp: 100, sunHeading: { x: 1, y: 0 }, ...extra }; sunPools(e); return e; };

test('standard view: every pose, the lioness, the void-touched, the comet, the dead; its ground, its dark, the Nova Lion and the void icon', () => {
  const calls = { n: 0, bad: 0 }, ctx = ctx2d(calls);
  for (const pose of [...Object.keys(SUN_POSES), null]) for (const facingX of [1, -1]) {
    const e = titan({ sunPose: pose, facingX, sunGlow: pose === 'orbs' ? 1 : 0, sunAir: pose === 'pounce' ? 1.2 : 0, sunMove: pose ? 0 : 1 });
    assert.equal(drawSunTitan(ctx, e, 32, 1234), true, String(pose));
    assert.equal(drawSunTitan(ctx, e, 32, 1234, 0, 0, { reduceMotion: true }), true);
  }
  drawSunTitan(ctx, titan({ sunVoid: 10, sunVoidMax: 16 }), 32, 1000); drawSunTitan(ctx, titan({ sunComet: .6, sunPose: 'comet' }), 32, 1000);
  drawSunTitan(ctx, titan({ dead: true }), 32, 1000); drawSunTitan(ctx, { id: 9, kind: 'sunLioness', x: 3, y: 3, hp: 5, maxHp: 5, facingX: -1, pack: { attack: 'leapSlam', phase: 'windup' } }, 32, 1000);
  assert.equal(drawSunTitan(ctx, titan({ sunHidden: true }), 32, 1000), true, 'in its dark: drawn as nothing');
  const e = titan(), F = e.sunFx; Object.assign(F.dark, { on: true, x: 10, y: 10, r: SUN.dark.r, t: 2, life: SUN.dark.life, grow: 1 });
  for (const k of Object.keys(SUN.caps)) Object.assign(F[k][0], { on: true, x: 11, y: 10, x0: 10, y0: 10, x1: 12, y1: 10, t: .3, life: 1, r: .5, warn: .5, live: .3, armed: true, rise: 0, total: .5, kind: 1, wait: 0 });
  drawSunGround(ctx, e, 32, 1000); drawSunGround(ctx, e, 32, 1000, { capture: true, quiet: true });
  assert.equal(drawSunDark(ctx, e, 32, 1000), true);
  assert.equal(drawNovaFlame(ctx, { x: 5, y: 5, ax: 1, ay: 0 }, 32, 1000), true); assert.equal(drawNovaFlame(ctx, null, 32, 1000), false);
  const s = freshSave(); ensureSunTitanState(s); assert.equal(drawSunVoidIcon(ctx, 10, 10, 32, s, 0), false, 'no icon without the void');
  doseSunVoid(s, 3, 100); assert.equal(drawSunVoidIcon(ctx, 10, 10, 32, s, 0), true);
  assert.ok(calls.n > 500); assert.equal(calls.bad, 0, 'no non-finite coordinates');
});

test('Close View: the lion and its void-touched hide in the beast allowance, the lioness in the minion allowance, at every tier', () => {
  assert.ok(SUN_SKELETON.count <= BEAST_SLOT.maxBones, `${SUN_SKELETON.count} bones`);
  assert.ok(LIONESS_SKELETON.count <= BEAST_SLOT.minion.maxBones, `${LIONESS_SKELETON.count} lioness bones`);
  for (const tier of TIERS) {
    for (const m of [sunMesh(tier), sunMesh(tier, { sunVoid: 10, sunVoidMax: 16 })]) { assert.ok(m.triangles <= BEAST_SLOT.triangles[tier], `${tier}: ${m.triangles}`); for (const v of m.skin) assert.ok(Number.isFinite(v)); }
    assert.ok(lionessMesh(tier).triangles <= BEAST_SLOT.minion.triangles[tier], `lioness ${tier}: ${lionessMesh(tier).triangles}`);
  }
  assert.ok(sunMesh('full').triangles > sunMesh('balanced').triangles && sunMesh('balanced').triangles > sunMesh('low').triangles);
  assert.notEqual(sunMesh('full', { sunVoid: 10, sunVoidMax: 16 }), sunMesh('full'), 'void-touched: its own mesh'); assert.equal(sunMesh('full'), sunMesh('full'), 'meshes cached');
  assert.equal(sunVoidShown({ sunVoid: 0, sunVoidMax: 16 }), false);
  // orb and corona glow (two emit channels in use), and no emit channel past the allowance
  const ch = new Set(); const m = sunMesh('full'); for (let i = 1; i < m.skin.length; i += 4) ch.add(m.skin[i]); assert.ok(ch.has(1) && ch.has(2)); for (const c of ch) assert.ok(c < BEAST_SLOT.emitChannels);
  assert.equal(closeViewBeastAllowance('sunTitan'), 'beast'); assert.equal(closeViewBeastAllowance('sunLioness'), 'minion');
  assert.equal(CLOSE_VIEW_BEASTS.sunTitan.scale, SUN_RIG.closeViewScale);
  assert.equal(closeViewBeastEligible(titan()), true); assert.equal(closeViewBeastEligible(titan({ hidden: true })), false, 'in its dark it keeps the billboard (which draws nothing)');
});

test('Close View: every pose skins finitely, walking, leaping, turning, hit and dying; reduced motion holds still; no allocation of frames', () => {
  const tr = createSunTrack(), e = titan(); let f0 = null, n = 0, now = 1000;
  const check = (F) => { assert.ok(F); for (const v of F.skin) assert.ok(Number.isFinite(v)); assert.ok(F.alpha >= 0 && F.alpha <= 1); n++; if (!f0) f0 = F; else assert.equal(F, f0, 'one frame object, reused'); };
  for (const pose of Object.keys(SUN_POSES)) {
    e.sunPose = pose; e.sunAir = pose === 'pounce' || pose === 'hop' ? 1 : 0; e.sunGlow = pose.startsWith('orbs') ? 1 : 0; e.sunComet = pose === 'comet' ? .5 : 0; e.sunTail = pose === 'lash' ? 1 : 0;
    for (let i = 0; i < 12; i++) { now += 33; e.x += .04; e.y += (i % 3) * .02; if (i === 6) e.hp -= 3; check(sampleSun(tr, e, { now, x: e.x, y: e.y, z: 0, scale: 1.4 * SUN_RIG.closeViewScale, tier: 'full', target: { x: e.x + 3, y: e.y + 1 } })); }
  }
  e.sunPose = null; e.sunAir = 0; e.sunComet = 0;
  for (let i = 0; i < 6; i++) { now += 33; check(sampleSun(tr, e, { now, x: e.x, y: e.y, z: 0, scale: 2, tier: 'low', reduce: true })); }
  let dead = null; for (let i = 0; i < 200 && (dead = sampleSun(tr, e, { now: now += 33, x: e.x, y: e.y, z: 0, scale: 2, tier: 'balanced', dead: true })); i++) check(dead);
  assert.equal(dead, null, 'gone once it has fallen'); assert.ok(n > 280);
  const lt = createLionessTrack(), L = { id: 3, kind: 'sunLioness', hp: 5, x: 2, y: 2, pack: null };
  for (let i = 0; i < 30; i++) { L.pack = i > 15 ? { attack: 'bite', phase: i > 22 ? 'strike' : 'windup' } : null; const F = sampleLioness(lt, L, { now: 1000 + i * 33, x: 2 + i * .03, y: 2, z: 0, scale: 1, tier: 'full', target: { x: 5, y: 2 } }); for (const v of F.skin) assert.ok(Number.isFinite(v)); }
});

test('Close View cards: its suns, marks, crescents, eruptions, flames, the flamethrower, the comet, the dark and the Nova Lion, all finite', () => {
  const e = titan({ sunPose: 'breath', sunComet: .4 }), F = e.sunFx; Object.assign(F.dark, { on: true, x: 10, y: 10, r: SUN.dark.r, t: 2, life: SUN.dark.life, grow: 1 });
  for (const k of Object.keys(SUN.caps)) Object.assign(F[k][0], { on: true, x: 11, y: 10, x0: 10, y0: 10, x1: 12, y1: 10, t: .9, life: 1, r: .5, warn: .5, live: .3, armed: true, rise: 0 });
  let cards = 0, dark = 0; const card = (X, Y, z0, z1, hw, kind, alpha) => { for (const v of [X, Y, z0, z1, hw, alpha]) assert.ok(Number.isFinite(v)); cards++; if (kind === 0) dark++; };
  drawSunCloseFx([e, { kind: 'kingCobra' }], card, false, 1500, { x: 3, y: 3, ax: 0, ay: 1 });
  assert.ok(cards > 30); assert.equal(dark, 5, 'the dark: stacked solid cards across the zone');
  let quiet = 0; drawSunCloseFx([titan()], () => { quiet++; }, true, 0, null); assert.equal(quiet, 0, 'nothing out, nothing drawn');
});
