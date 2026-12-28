// The AAA refinement pass on the Kitefather and the Wallwright (Tim, 2026-12-28: "make sure everything's tight and presentable").
// Presentation only: the Kitefather's health bar over its finial, its Close View Bite rearing its face over her head, its lamp's halo
// and Stuck's silk bands, kites near her shrunk; the Wallwright's boxes crowned in Close View (a tube, a cabin, a helm) from a bounded
// pool, a barracks box's tiles dressed as timber, its charges drawn as a hot glow (a dark light card drew nothing).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { kiteBarY, KITE_FORM } from '../src/kite-render.ts';
import { KITE, KITE_KIND, kitePools } from '../src/kitefather.ts';
import { createKiteTrack, sampleKite, drawKiteCloseFx, KITE_CV, KITE_SKELETON } from '../src/close-view-beast-kite.ts';
import { wallWorkDraws, WALL_TOP } from '../src/wallwright-render.ts';
import { WALL_KIND, wallPools } from '../src/wallwright.ts';
import { drawWallCloseFx } from '../src/close-view-beast-wall.ts';
import { OUTDOOR, outdoorTerrainData } from '../src/close-view-outdoor.ts';
import { ATLAS_TILE_COLORS } from '../src/atlas-colors.ts';

const kite = (o: any = {}) => { const e: any = { id: 'k1', kind: KITE_KIND, x: 10, y: 10, hp: 100, maxHp: 100, kiteLamp: 0, kiteFace: 0, kiteGrounded: 0, kiteStep: 0, kiteFlail: 0, pack: {}, ...o }; kitePools(e); return e; };

test('the Kitefather\'s health bar sits over its finial, not across the tower', () => {
  const e = kite(); const top = e.y + .62 - (KITE.body.lamp * KITE_FORM.zk + .4); // the lantern room and cap over its feet
  assert.ok(kiteBarY(e) < top, `bar ${kiteBarY(e)} over the cap ${top}`);
  const R = readFileSync(new URL('../src/renderer.ts', import.meta.url), 'utf8');
  assert.match(R, /function foeBarY\(e, crystalLift\) \{ return e\.kind === "kitefather" \? kiteBarY\(e\)/);
});

test('Close View: the Bite rears its face up, kites near her shrink, the lamp has a halo, Stuck winds bands round her', () => {
  const env = (o: any = {}) => ({ x: 10, y: 10, z: 0, scale: 1, now: 1000, reduce: false, tier: 'full', target: { x: 10, y: 12 }, dead: false, ...o });
  const faceZ = (face: number) => { const tr = createKiteTrack(), e = kite({ kiteFace: face }); sampleKite(tr, e, env()); sampleKite(tr, e, env({ now: 1100 })); const i = 4 /* face bone */; return tr.pose.wp[i * 3 + 2]; };
  assert.ok(faceZ(1) - faceZ(0) > KITE_CV.face.rear, 'the face rises as it opens');
  const tr = createKiteTrack(), e = kite(); e.kiteFx.kites[0].x = 10; e.kiteFx.kites[0].y = 12.2; e.kiteFx.kites[1].x = 16; e.kiteFx.kites[1].y = 4; for (const k of e.kiteFx.kites) { k.st = 'fly'; k.z = 2; }
  sampleKite(tr, e, env()); const nearK = tr.pose.scl[KITE_SKELETON.index.kite0], farK = tr.pose.scl[KITE_SKELETON.index.kite1];
  assert.ok(nearK < farK && nearK >= KITE_CV.near.min - 1e-9, `a kite at her shrinks (${nearK} vs ${farK})`);
  const cards: any[] = []; drawKiteCloseFx([e], (...a: any[]) => cards.push(a), false, 0, null);
  assert.ok(cards.some((c) => c[7] === KITE_CV.cards.halo), 'the lamp\'s halo');
  const grounded = kite({ kiteGrounded: 3 }), g2: any[] = []; drawKiteCloseFx([grounded], (...a: any[]) => g2.push(a), false, 0, null); assert.ok(!g2.some((c) => c[7] === KITE_CV.cards.halo), 'dark when grounded');
  const stuck = kite(); stuck.kiteWeb = { n: 4, stuck: 2, immune: 0, x: 10, y: 12, flash: 0 }; const s3: any[] = []; drawKiteCloseFx([stuck], (...a: any[]) => s3.push(a), false, 0, null);
  const bands = s3.filter((c) => c[4] >= KITE_CV.cards.bandW * .8 && c[7] === KITE_CV.cards.silk); assert.equal(bands.length, KITE_CV.cards.bands, 'its bands, wider than her');
});

test('Close View: the Wallwright\'s whole boxes get a crown card on their tops, from a bounded pool, only while capturing', () => {
  const e: any = { id: 'w1', kind: WALL_KIND, x: 5, y: 5, hp: 10, maxHp: 10, pack: {} }; const F = wallPools(e);
  const kinds = ['mortarbox', 'hive', 'pillbox', 'course'];
  for (const [i, W] of F.works.entries()) { if (i >= kinds.length) break; W.on = true; W.kind = kinds[i]; W.cells[0].on = true; W.cells[0].x = 3 + i * 3; W.cells[0].y = 8; W.cells[0].level = 2; }
  const g: any = { enemies: [e], presentation: {} };
  assert.equal(wallWorkDraws(null, g, 32, 0, false).length, 0, 'nothing in Standard View');
  const d = wallWorkDraws(null, g, 32, 0, true); assert.equal(d.length, 3, 'a course has no crown');
  for (const q of d) { assert.equal(q.nativeSupportX, q.x + .5); assert.equal(q.nativeSupportY, q.y + .32 + .5); assert.equal(typeof q.fn, 'function'); }
  const again = wallWorkDraws(null, g, 32, 0, true); assert.equal(again[0], d[0], 'the same records every frame (no allocation)');
  wallWorkDraws(null, g, 32, 0, false);
  assert.ok(WALL_TOP.draws >= 6 && Object.isFrozen(WALL_TOP.tube) && Object.isFrozen(WALL_TOP.cabin));
});

test('Close View: a barracks box\'s tiles are timber (kind 8 faces); its charges glow', () => {
  const base = { kind: 'grass', elev: 2, build: 'stone', perch: true, wallwright: 'w:1' };
  const map: any = { width: 2, height: 1, tiles: [{ ...base, wallKind: 'hive' }, { ...base, wallKind: 'mortarbox' }] };
  const d = outdoorTerrainData(map).data, hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  assert.deepEqual([d[0], d[1], d[2]], hex(ATLAS_TILE_COLORS.dock)); assert.deepEqual([d[4], d[5], d[6]], hex(ATLAS_TILE_COLORS.battlement));
  assert.ok(OUTDOOR.timber.planks > 0 && Object.isFrozen(OUTDOOR.timber));
  const S = readFileSync(new URL('../src/close-view-outdoor.ts', import.meta.url), 'utf8'); assert.match(S, /t\?\.wallKind === "hive" && t\?\.wallwright \? 8 :/);
  const e: any = { id: 'w2', kind: WALL_KIND, x: 5, y: 5, hp: 10, maxHp: 10, pack: {} }; const F = wallPools(e); Object.assign(F.blasts[0], { on: true, kind: 'sticky', x: 6, y: 6, lit: true, warn: .5, total: 2, stuck: true, air: 0 });
  const cards: any[] = []; drawWallCloseFx([e], (...a: any[]) => cards.push(a), false, 0); assert.ok(cards.some((c) => c[7] === 0xff5a32 && c[6] > .5), 'a hot glow, brighter as the fuse runs down');
});
