// The Ascetic's Headdress worn in the power suit, Standard View (Tim, 2026-12-26: "a little bit sloppy around the edges... some
// weird white space around the helmet"): her gaunt body is drawn bare-headed and the suit's round helmet over it
// (suit-looks-view.ts drawHeadLookStd). The bare head's square white hair and head rects were wider than the helmet's dome, so
// their corners showed round it and its anti-aliased rim blended into white. Covered by the helmet, no head is drawn at all.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave } from '../src/types.ts';
import { asceticItem, ASCETIC_BODY } from '../src/ascetic-headdress.ts';
import { frameHeadLook } from '../src/suit-looks.ts';
import { SUIT_LOOKS_STD } from '../src/suit-looks-view.ts';
import { drawAsceticStd, STD_ASCETIC } from '../src/renderer.ts';

const R = ASCETIC_BODY.std.ascetic, A = STD_ASCETIC, M = SUIT_LOOKS_STD.helmet;
// the helmet's dome in body units, as drawHeadLookStd places it over STD_ASCETIC.head
const dome = { cx: A.head[0] + A.head[2] / 2, cy: A.head[1] + A.head[3] / 2 - A.head[3] * M.lift, rx: A.head[2] / 2 * M.grow, ry: A.head[3] / 2 * M.grow };
const inDome = (x: number, y: number) => ((x - dome.cx) / dome.rx) ** 2 + ((y - dome.cy) / dome.ry) ** 2 <= 1;
const ctx: any = new Proxy({}, { get: (t: any, k: string) => (k in t ? t[k] : () => ({ addColorStop() {} })), set: (t: any, k: string, v: any) => ((t[k] = v), true) });
function draw(female: boolean, facing: string, bare: boolean, covered: boolean) {
  const rects: [string, number, number, number, number][] = [];
  drawAsceticStd(ctx, (c: string, x: number, y: number, w: number, h: number) => rects.push([c, x, y, w, h]), (a: number, b: number) => [a, b], R, female, facing, false, 0, bare, covered);
  return rects;
}

test('the cause: the bare head\'s hair and head rects reach past the helmet\'s dome', () => {
  for (const H of [A.hair, A.head]) assert.ok(!inDome(H[0], H[1]) && !inDome(H[0] + H[2], H[1]), `a top corner of [${H}] lies outside the dome`);
});

test('under the suit\'s helmet: no hair, face or head drawn; the body below the neck unchanged', () => {
  for (const female of [false, true]) for (const facing of ['down', 'up', 'left', 'right']) {
    const covered = draw(female, facing, true, true), bare = draw(female, facing, true, false);
    assert.ok(!covered.some(([c]) => c === R.hair), 'no white hair');
    assert.ok(covered.every(([, , y]) => y >= A.neck[1] - 1e-9), 'nothing above the neck: the dome covers it');
    assert.deepEqual(covered, bare.slice(0, covered.length), 'the body is drawn exactly as before');
    assert.ok(bare.some(([c]) => c === R.hair), 'bare-headed (the Skull Clamp, the crystal mask) keeps her white hair');
  }
});

test('the helmet is drawn only for the Headdress in the suit (the flag the renderer passes)', () => {
  const s: any = freshSave(); s.seed = 'HELMET-EDGE'; s.equipment.primary = asceticItem(s);
  assert.equal(frameHeadLook(s, 'suit').head, 'helmet');
  assert.notEqual(frameHeadLook(s, '').head, 'helmet');
});
