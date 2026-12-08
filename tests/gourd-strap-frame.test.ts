// The Bender's Gourd's sling and the frames round its writing (Tim, 2026-12-08, after r1200): the sling runs from her left
// shoulder down to her right hip across the torso and never over her head (every facing; clipped out of the head's box); each
// writing group (溺れ神, 通路) sits in a thin yellow frame aligned with the column, an outline when large, a faint box or nothing
// at sprite sizes. Numbers in GOURD_LOOK.
import test from 'node:test';
import assert from 'node:assert/strict';
import { GOURD_LOOK, drawGourdBack, gourdStrapPoints } from '../src/benders-gourd-view.ts';
import { STD_FEMALE } from '../src/renderer.ts';

const C = GOURD_LOOK.colors, T = GOURD_LOOK.strap, BASE = .37; // renderer.ts actor: the sprite's base is 0.37 tiles below the body centre
// A canvas stub that records each stroked path's points with its stroke colour, every clip, and rect strokes and fills.
function recorder() {
  const st: any = { strokeStyle: '', fillStyle: '', lineWidth: 1, globalAlpha: 1 }, paths: any[] = [], clips: any[] = [], rects: any[] = [], fills: any[] = [];
  let pts: number[][] = [], subRects: number[][] = [];
  const ctx: any = new Proxy(st, { get: (t, k) => {
    if (k in t) return t[k];
    if (k === 'beginPath') return () => { pts = []; subRects = []; };
    if (k === 'moveTo' || k === 'lineTo') return (x: number, y: number) => pts.push([x, y]);
    if (k === 'rect') return (x: number, y: number, w: number, h: number) => subRects.push([x, y, w, h]);
    if (k === 'stroke') return () => paths.push({ color: t.strokeStyle, pts: pts.slice() });
    if (k === 'clip') return (rule: string) => clips.push({ rule, rects: subRects.slice() });
    if (k === 'strokeRect') return (...a: number[]) => rects.push({ color: t.strokeStyle, a });
    if (k === 'fillRect') return (...a: number[]) => fills.push({ color: t.fillStyle, alpha: t.globalAlpha, a });
    if (k === 'fill') return () => fills.push({ color: t.fillStyle, alpha: t.globalAlpha, a: [], pts: pts.slice() });
    return () => {};
  }, set: (t, k, v) => { t[k] = v; return true; } });
  return { ctx, paths, clips, rects, fills };
}

test('the head box covers both sprite heads; the torso box starts at the torso\'s top', () => {
  const heads = [STD_FEMALE.head, [-0.18, -0.76, 0.36, 0.28]]; // hers (renderer.ts STD_FEMALE) and the plain body's (renderer.ts actor)
  for (const [x, y, w, h] of heads) {
    assert.ok(T.head[0] <= x && T.head[0] + T.head[2] >= x + w, `wide enough (${x}, ${w})`);
    assert.ok(T.head[1] <= y + BASE && T.head[1] + T.head[3] >= y + h + BASE - 1e-9, `tall enough (${y + BASE} to ${y + h + BASE})`);
  }
  assert.ok(Math.abs(T.torso[1] - (-0.57 + BASE)) < .02, 'the torso box starts at the torso\'s top (-0.57 tiles from the base)');
});

test('in every facing the sling is drawn on the torso, below its top, and clipped out of her head', () => {
  const s = 100, cx = 500, cy = 500;
  for (const facing of ['down', 'up', 'left', 'right']) {
    const P = gourdStrapPoints(facing); assert.ok(P[1] >= T.torso[1] - 1e-9 && P[3] >= T.torso[1], `${facing}: both ends at or below the torso's top`);
    assert.ok(P[3] > P[1], `${facing}: it runs down`);
    if (facing === 'down') assert.ok(P[0] > 0 && P[2] < 0, 'facing the camera: her left shoulder (screen right) to her right hip (screen left)');
    if (facing === 'up') assert.ok(P[0] < 0 && P[2] > 0, 'from behind: her left shoulder is screen left');
    const R = recorder(); drawGourdBack(R.ctx, cx, cy, s, facing, 'back', true); drawGourdBack(R.ctx, cx, cy, s, facing, 'front', true);
    const sling = R.paths.filter((q) => q.color === C.sling || q.color === C.slingDark);
    assert.ok(sling.length >= 2, `${facing}: the sling is drawn`);
    for (const q of sling) for (const [, y] of q.pts) assert.ok(y >= cy + T.torso[1] * s - 1e-6, `${facing}: a point above the torso's top (${y})`);
    const clip = R.clips.at(-1); assert.ok(clip && clip.rule === 'evenodd' && clip.rects.length === 2, `${facing}: clipped`);
    const [, head] = clip.rects; assert.deepEqual(head.map((v: number) => Math.round(v)), [cx + T.head[0] * s, cy + T.head[1] * s, T.head[2] * s, T.head[3] * s].map(Math.round), `${facing}: the head is cut out`);
  }
});

test('a frame round each writing group, slanted with its column (溺れ神 by its tilt, 通路 upright) and wrapped round the lobe: an outline when large; at sprite size a faint box or nothing', () => {
  // the frame is a closed path of 4 x paint.segs pieces in gourdBody's own frame (x along the gourd toward the spout, y the characters' right)
  const big = recorder(), m = GOURD_LOOK.paint.segs; drawGourdBack(big.ctx, 300, 300, 330, 'down', 'back', true);
  const frames = big.paths.filter((q: any) => q.color === C.mark && q.pts.length === 4 * m + 1); assert.equal(frames.length, GOURD_LOOK.writing.length, 'one outline a group');
  for (const [i, w] of GOURD_LOOK.writing.entries()) { const P = frames[i].pts, k = w.size * 330, p = k * GOURD_LOOK.frame.pad, len = w.text.length * k + 2 * p, wid = k + 2 * p;
    let per = 0; for (let j = 1; j < P.length; j++) per += Math.hypot(P[j][0] - P[j - 1][0], P[j][1] - P[j - 1][1]);
    assert.ok(per <= 2 * (len + wid) + 1e-6 && per > .85 * 2 * (len + wid), `${w.text.join('')}: the column and its padding, a little narrowed by the wrap (${per.toFixed(1)} of ${(2 * (len + wid)).toFixed(1)})`);
    const side = Math.atan2(P[m][1] - P[0][1], P[m][0] - P[0][0]) * 180 / Math.PI; // its first long side runs up the column
    assert.ok(Math.abs(side - w.tilt) < 8, `${w.text.join('')}: the frame slanted ${side.toFixed(1)}° with its column (tilt ${w.tilt}°)`); }
  const small = recorder(); drawGourdBack(small.ctx, 300, 300, 48, 'down', 'back', true);
  assert.equal(small.paths.filter((q: any) => q.color === C.mark && q.pts.length === 4 * m + 1).length, 0, 'no outline at sprite size');
  assert.ok(small.fills.some((q) => q.color === C.mark), 'a faint box behind the large group\'s marks');
  for (const f of small.fills.filter((q) => q.color === C.mark)) assert.ok(f.alpha <= GOURD_LOOK.frame.faint + 1e-9, 'only faint');
  const tiny = recorder(); drawGourdBack(tiny.ctx, 300, 300, 24, 'down', 'back', true); assert.equal(tiny.fills.filter((q) => q.color === C.mark).length, 0, 'left out when tiny');
  assert.ok(Object.isFrozen(GOURD_LOOK.frame) && GOURD_LOOK.frame.pad > 0 && GOURD_LOOK.frame.line > 0);
});
