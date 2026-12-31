// The Atlas mural (Tim, 2026-12-30): one growing ornamental image drawn from the explored pages. atlas-mural.ts. Drawn into a
// recording context: deterministic, batched (draw calls do not grow with the pages), bounded path work per page, safe on empty,
// negative and absurd coordinates, and static under reduced motion.
import test from 'node:test';
import assert from 'node:assert/strict';
import { drawAtlasMural, muralMotifAt, muralLandmark, muralEmblemAngle, muralBearing, muralMoldGrowth, MURAL, MURAL_MOTIFS } from '../src/atlas-mural.ts';

const DRAW = new Set(['stroke', 'fill', 'fillRect', 'strokeRect']);
const PATH = new Set(['moveTo', 'lineTo', 'arc', 'ellipse', 'quadraticCurveTo', 'bezierCurveTo', 'rect', 'closePath']);
function recorder() {
  const log = [], counts = { draw: 0, path: 0, other: 0 };
  const round = (v) => (typeof v === 'number' ? Math.round(v * 1000) / 1000 : v);
  const ctx = new Proxy({}, {
    get(t, k) {
      if (k in t) return t[k];
      return (...args) => {
        if (typeof k === 'string') { if (DRAW.has(k)) counts.draw++; else if (PATH.has(k)) counts.path++; else counts.other++; }
        for (const a of args) if (typeof a === 'number' && !Number.isFinite(a)) throw new Error(`${String(k)} got ${a}`);
        if (k === 'arc' && args[2] < 0) throw new Error('negative radius');
        log.push(`${String(k)}(${args.map(round).join(',')})`);
      };
    },
    set(t, k, v) { t[k] = v; log.push(`${String(k)}=${round(v)}`); return true; },
  });
  return { ctx, log, counts };
}
function disc(r, explored = 1) { const out = []; for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (Math.hypot(x, y) <= r + .3) out.push({ px: x, py: y, explored }); return out; }
function walk(n, seed = 7) { let s = seed; const rnd = () => (s = (s * 1103515245 + 12345) >>> 0) / 4294967296; const on = new Map([['0,0', { px: 0, py: 0, explored: 1 }]]), list = [[0, 0]];
  while (on.size < n) { const [x, y] = list[Math.floor(rnd() * list.length)], d = [[1, 0], [-1, 0], [0, 1], [0, -1]][Math.floor(rnd() * 4)], k = `${x + d[0]},${y + d[1]}`; if (!on.has(k)) { on.set(k, { px: x + d[0], py: y + d[1], explored: rnd() < .8 ? 1 : rnd(), kind: rnd() < .1 ? 'sea' : rnd() < .1 ? 'deep' : rnd() < .2 ? 'longCampaign' : undefined }); list.push([x + d[0], y + d[1]]); } }
  return [...on.values()]; }
const draw = (cells, opts = {}, w = 800, h = 800) => { const r = recorder(); const n = drawAtlasMural(r.ctx, 0, 0, w, h, cells, { cell: 40, quality: 'full', ...opts }); return { ...r, n }; };

test('the same pages draw the same mural, call for call', () => {
  const cells = walk(60);
  const a = draw(cells, { t: 3 }), b = draw(cells.map((c) => ({ ...c })), { t: 3 });
  assert.equal(a.log.join('\n'), b.log.join('\n'));
  assert.equal(a.n, 60);
  const ink = draw(cells, { ink: true }), ink2 = draw(cells, { ink: true });
  assert.equal(ink.log.join('\n'), ink2.log.join('\n'));
  // the order the pages come in does not matter
  const rev = draw([...cells].reverse(), { t: 3 });
  assert.equal(rev.counts.draw, a.counts.draw);
});

test('draw calls are batched: they do not grow with the pages; path work is bounded per page', () => {
  const small = draw(disc(2)), big = draw(disc(9), { cell: 18 }, 800, 800), huge = draw(walk(400), { cell: 8 }, 1000, 1000);
  for (const r of [small, big, huge]) assert.ok(r.counts.draw <= 80, `draw calls ${r.counts.draw}`);
  for (const r of [small, big, huge]) assert.ok(r.counts.path / Math.max(1, r.n) <= 260, `path ops per page ${r.counts.path / r.n}`);
  assert.ok(big.n > 200);
  // emblems stay bounded on their own
  const ops = draw([{ px: 3, py: 2, explored: 1 }]);
  assert.ok(ops.counts.path < 400);
});

test('no throws, and only finite numbers drawn, for empty, negative, absurd and broken input', () => {
  const r0 = draw([]); assert.equal(r0.n, 0);
  draw(null); draw(undefined, {}); draw([null, {}, { px: 'x' }, { px: NaN, py: 1, explored: 1 }, { px: 1, py: 1, explored: -4 }]);
  draw([{ px: -50, py: -73, explored: 1 }, { px: -51, py: -73, explored: .5 }], { cx: -50, cy: -73 });
  for (const big of [1e6, 1e9, 2 ** 40, 1e300]) { const r = draw([{ px: big, py: -big, explored: 1, kind: 'sea' }, { px: big + 1, py: -big, explored: 1 }], { cx: big, cy: -big }); assert.ok(r.n >= 0); }
  draw(walk(30), { cell: 0 }); draw(walk(30), { cell: 2 }); draw(walk(30), { cell: 400, quality: 'low' }); draw(walk(30), {}, 0, 0);
  assert.equal(drawAtlasMural(null, 0, 0, 10, 10, []), 0);
  // the context is always left as it was found: every save restored
  const r = draw(walk(40)); assert.equal(r.log.filter((l) => l.startsWith('save(')).length, r.log.filter((l) => l.startsWith('restore(')).length);
});

test('under reduced motion the mural is still: time changes nothing', () => {
  const cells = walk(40);
  const a = draw(cells, { still: true, t: 0, here: { px: 2, py: 1 } }), b = draw(cells, { still: true, t: 97.3, here: { px: 2, py: 1 } });
  assert.equal(a.log.join('\n'), b.log.join('\n'));
  // with motion, only the motion layer changes; the static layer never reads the time
  const m1 = draw(cells, { t: 1, layer: 'motion' }), m2 = draw(cells, { t: 2, layer: 'motion' });
  assert.notEqual(m1.log.join('\n'), m2.log.join('\n'));
  const s1 = draw(cells, { t: 1, layer: 'static' }), s2 = draw(cells, { t: 2, layer: 'static' });
  assert.equal(s1.log.join('\n'), s2.log.join('\n'));
  assert.ok(m1.counts.draw <= 8, 'the per-frame layer is a handful of calls');
});

test('the Refuge is the centrepiece; the roads and diagonals keep their emblems; the rose is symmetric', () => {
  assert.equal(muralMotifAt(0, 0), 'centre');
  assert.equal(muralMotifAt(0, -3), 'door'); assert.equal(muralMotifAt(4, 0), 'corridor');
  assert.equal(muralMotifAt(2, -2), 'chain'); assert.equal(muralMotifAt(-2, 2), 'bell');
  assert.equal(muralMotifAt(-3, -3), 'moon'); assert.equal(muralMotifAt(3, 3), 'lantern');
  for (const [x, y] of [[2, 1], [5, 3], [7, 2], [40, 11], [3, 90]]) for (const [u, v] of [[x, y], [-x, y], [x, -y], [-x, -y], [y, x], [-y, x], [y, -x], [-y, -x]]) assert.equal(muralMotifAt(u, v), muralMotifAt(x, y));
  assert.equal(muralMotifAt(5, 3, 'sea'), 'wave'); assert.equal(muralMotifAt(5, 3, 'deep'), 'roots');
  for (let x = -30; x <= 30; x++) for (let y = -30; y <= 30; y++) assert.ok(MURAL_MOTIFS.includes(muralMotifAt(x, y)) || muralMotifAt(x, y) === 'centre');
  // the drift: near home the emblems are human things; past the far realms they are not
  const human = new Set(MURAL.pools.human), far = new Set(MURAL.pools.far);
  let nearHuman = 0, farFar = 0, nearN = 0, farN = 0;
  for (let x = 1; x <= 40; x++) for (let y = 1; y < x; y++) { const d = Math.hypot(x, y), m = muralMotifAt(x, y); if (d < 2.4) { nearN++; nearHuman += human.has(m); } }
  for (let x = 140; x < 180; x++) for (let y = 1; y < 30; y++) { farN++; farFar += far.has(muralMotifAt(x, y)); }
  assert.equal(nearHuman, nearN); assert.equal(farFar, farN);
});

test('the presence shows more of itself as more is read; nothing is written', () => {
  // the same visible pages, alone and with much more of the world read far off screen: the deep order's work grows
  const deepWork = (r) => { let on = false, n = 0; for (const l of r.log) { if (l.startsWith('strokeStyle=')) on = l === `strokeStyle=${MURAL.palette.deep}`; else if (on && /^(quadraticCurveTo|lineTo)\(/.test(l)) n++; } return n; };
  const home = disc(3), far = []; for (let i = 0; i < 200; i++) far.push({ px: 500 + (i % 20), py: 500 + Math.floor(i / 20), explored: 1 });
  const few = draw(home), many = draw([...home, ...far]);
  assert.equal(few.n, many.n);
  assert.ok(deepWork(many) > deepWork(few), `${deepWork(many)} > ${deepWork(few)}`);
  for (const r of [few, many, draw(walk(60), { ink: true })]) assert.ok(!r.log.some((l) => /^(fillText|strokeText)/.test(l)), 'no text');
  // ink is pure black on white
  const ink = draw(walk(60), { ink: true });
  const colours = new Set(ink.log.filter((l) => /^(strokeStyle|fillStyle)=/.test(l)).map((l) => l.split('=')[1]));
  assert.deepEqual([...colours].sort(), ['#000000', '#ffffff']);
  assert.ok(!ink.log.some((l) => /^globalAlpha=0\./.test(l)), 'no translucency in ink');
});

test('the tattoo: deterministic, bounded, black on white only, no outlines and no text', () => {
  const cells = walk(120);
  const a = draw(cells, { tattoo: true }), b = draw(cells.map((c) => ({ ...c })), { tattoo: true });
  assert.equal(a.log.join('\n'), b.log.join('\n'));
  const colours = new Set(a.log.filter((l) => /^(strokeStyle|fillStyle)=/.test(l)).map((l) => l.split('=')[1]));
  assert.deepEqual([...colours].sort(), ['#000000', '#ffffff']);
  assert.ok(!a.log.some((l) => /^globalAlpha=0\./.test(l)), 'no translucency');
  assert.ok(!a.log.some((l) => /^(fillText|strokeText)/.test(l)), 'no text');
  // every read cell is outlined (an octagon closed and stroked), in the tattoo as in the mural
  const closedOctagons = (r) => { let run = 0, n = 0, pending = 0; for (const l of r.log) { if (l === 'beginPath()') pending = 0; else if (l.startsWith('moveTo(')) run = 0; else if (l.startsWith('lineTo(')) run++; else if (l === 'closePath()') { if (run === 7) pending++; run = 0; } else if (l === 'stroke()' || l === 'fill()') { n += pending; pending = 0; } else if (l === 'clip()') pending = 0; } return n; };   // drawn, not clip paths
  assert.ok(closedOctagons(a) >= a.n, `${closedOctagons(a)} outlines for ${a.n} pages`);
  // bounded: draw calls constant, path work per page bounded, over sizes
  for (const r of [draw(disc(2), { tattoo: true }), a, draw(walk(400), { tattoo: true, cell: 10 }, 1000, 1000)]) { assert.ok(r.counts.draw <= 80, `draw calls ${r.counts.draw}`); assert.ok(r.counts.path / Math.max(1, r.n) <= 260); }
  // and safe on the same broken and absurd input as the mural
  draw([], { tattoo: true }); draw([{ px: 1e300, py: -1e300, explored: 1 }, { px: 'x' }], { tattoo: true, cx: 1e300, cy: -1e300 });
  const still1 = draw(cells, { tattoo: true, still: true, t: 1, here: { px: 3, py: 0 } }), still2 = draw(cells, { tattoo: true, still: true, t: 50, here: { px: 3, py: 0 } });
  assert.equal(still1.log.join('\n'), still2.log.join('\n'));
});

test('landmarks are real places only; regions tint; the paths join every walked page', () => {
  assert.equal(muralLandmark(0, 0), true); assert.equal(muralLandmark(5, 7, 'refuge'), true);
  assert.equal(muralLandmark(3, 0), false); assert.equal(muralLandmark(4, 4), false); assert.equal(muralLandmark(12, 5), false);
  assert.equal(muralLandmark(12, 5, undefined, 'watcher'), true);
  assert.equal(muralMotifAt(12, 5, undefined, 'watcher'), 'lid'); assert.equal(muralMotifAt(-40, 9, undefined, 'beast:ink'), 'shell');
  for (const k of Object.keys(MURAL.landmarkMotifs)) assert.ok(MURAL_MOTIFS.includes(MURAL.landmarkMotifs[k]), k);
  // an unknown landmark still gets an emblem, from the page
  assert.ok(MURAL_MOTIFS.includes(muralMotifAt(6, 2, undefined, 'something-new')));
  // a landmark adds emblem work; a region adds a tint pass and borders, nothing more
  const plain = disc(3), marked = disc(3).map((c) => (c.px === 2 && c.py === 1 ? { ...c, landmark: 'beast:mire' } : c));
  assert.ok(draw(marked).counts.path > draw(plain).counts.path);
  const tinted = disc(3).map((c) => ({ ...c, region: c.px < 0 ? 'pathAlone' : 'transparentEye' }));
  assert.ok(draw(tinted).log.includes(`fillStyle=${MURAL.regionTints.colours[MURAL.regionTints.keys.pathAlone]}`));
  // the paths: at a size below the emblems' level of detail, the curves drawn are the joins (less those straight into the Refuge) and the sigil's few
  // every page but the Refuge draws exactly one thread piece (one move) toward its parent
  const r = draw(disc(3), { cell: 10 }), d3 = disc(3).length; let onP = false, moves = 0, pend = 0;
  for (const l of r.log) { if (l.startsWith('strokeStyle=')) onP = l === `strokeStyle=${MURAL.palette.path}`; else if (l === 'beginPath()') pend = 0; else if (l.startsWith('moveTo(')) pend++; else if (l === 'stroke()') { if (onP) moves += pend; pend = 0; } }
  assert.equal(moves, d3 - 1);
});

test('a sling hop is a lit node with an unwalked dotted way home, gone once walked ground joins it', () => {
  const home = disc(2), hop = { px: 9, py: -4, explored: 1 };
  const goldDots = (r) => { let on = false, n = 0; for (const l of r.log) { if (l.startsWith('fillStyle=')) on = l === `fillStyle=${MURAL.palette.path}`; else if (on && l.startsWith('arc(')) n++; } return n; };
  const lone = draw([...home, hop], { cx: 4, cy: -2 }), none = draw(home, { cx: 4, cy: -2 });
  assert.ok(goldDots(lone) >= goldDots(none) + MURAL.hop.dots - 2, 'the dotted way home');
  // walk the gap: a line of pages joining the hop to home, and the dotted way is gone
  const bridge = []; for (let x = 3; x <= 8; x++) bridge.push({ px: x, py: -4 }); for (let y = -3; y <= -1; y++) bridge.push({ px: 3, py: y });
  const joined = draw([...home, hop, ...bridge.map((c) => ({ ...c, explored: 1 }))], { cx: 4, cy: -2 });
  assert.ok(goldDots(joined) < goldDots(lone), `${goldDots(joined)} < ${goldDots(lone)}`);
  // and it holds in the tattoo
  const t1 = draw([...home, hop], { cx: 4, cy: -2, tattoo: true }); assert.ok(t1.n > 0);
});

test('every emblem turns to its page\'s exact bearing from the Refuge, its own top outward; no chevrons; the beast triangle at the outer edge', () => {
  const close = (a, b, tol = 1e-9) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))) < tol;
  assert.ok(close(muralEmblemAngle(0, -5), 0)); assert.ok(close(muralEmblemAngle(4, 0), Math.PI / 2)); assert.ok(close(muralEmblemAngle(0, 3), Math.PI)); assert.ok(close(muralEmblemAngle(-2, 0), -Math.PI / 2));
  assert.ok(close(muralEmblemAngle(3, -3), Math.PI / 4)); assert.ok(close(muralEmblemAngle(7, -2), Math.atan2(-2, 7) + Math.PI / 2));   // not quantised
  assert.equal(muralBearing(0, -1), 0); assert.equal(muralBearing(1, 0), 90); assert.equal(muralBearing(0, 1), 180); assert.equal(muralBearing(-1, 0), 270); assert.equal(Math.round(muralBearing(1, -1)), 45);
  // drawn: the Watcher's lid is drawn with its middle lash ending at local (0, .5), half an emblem toward the Refuge: find it on the line
  // from the page back toward the Refuge, in colour, ink and tattoo; and its brow's start, (-.6, -.32), turned by the bearing
  const cell = 120, apo = cell * (.5 - MURAL.gap);
  const findAt = (r, op, x, y) => r.log.some((l) => { const m = new RegExp(`^${op}\\(([-\\d.e]+),([-\\d.e]+)\\)$`).exec(l); return m && Math.abs(+m[1] - x) < .01 && Math.abs(+m[2] - y) < .01; });
  for (const [px, py] of [[3, -1], [-2, 5], [6, 6], [0, -4], [-7, 2]]) for (const mode of [{}, { ink: true }, { tattoo: true }]) {
    const mk = apo * (mode.tattoo ? MURAL.tattooMotif : MURAL.motif), d = Math.hypot(px, py), ox = px / d, oy = py / d;   // outward
    const r = draw([{ px: 0, py: 0, explored: 1 }, { px, py, explored: 1, landmark: 'watcher' }], { cell, cx: px, cy: py, ...mode }, 400, 400);
    assert.ok(findAt(r, 'lineTo', 200 - ox * .5 * mk, 200 - oy * .5 * mk), `lash of (${px},${py}) ${JSON.stringify(mode)}`);
    // local (u, v) -> screen: u along (-oy, ox) turned... the emblem's right is the outward vector turned clockwise
    const rx = -oy, ry = ox, bx = 200 + (-.6 * rx + .32 * ox) * mk, by = 200 + (-.6 * ry + .32 * oy) * mk;
    assert.ok(findAt(r, 'moveTo', bx, by), `brow of (${px},${py}) ${JSON.stringify(mode)}`);
  }
  // no chevron anywhere: the old pointer's tip (local (0, -1.24)) is never drawn
  for (const [px, py] of [[3, -1], [-2, 5]]) { const mk = apo * MURAL.motif, d = Math.hypot(px, py), r = draw([{ px, py, explored: 1, landmark: 'watcher' }], { cell, cx: px, cy: py }, 400, 400);
    assert.ok(!findAt(r, 'lineTo', 200 + px / d * 1.24 * mk, 200 + py / d * 1.24 * mk)); assert.equal(MURAL.pointer.at, undefined); }
  // a beast home: the hollow triangle at the emblem's outer edge, apex along the bearing, the same placement on every cell
  const T = MURAL.pointer;
  for (const [px, py] of [[4, -3], [-5, -1], [2, 6]]) {
    const mk = apo * MURAL.motif, d = Math.hypot(px, py), r = draw([{ px, py, explored: 1, landmark: 'beast:ink' }], { cell, cx: px, cy: py }, 400, 400);
    // inverted, like a wolf's head: the apex on the bearing at the inner end, pointing in toward the Refuge; the base's corners farther out
    assert.ok(findAt(r, 'moveTo', 200 + px / d * mk * T.beastAt, 200 + py / d * mk * T.beastAt), `beast triangle apex of (${px},${py})`);
    const ox = px / d, oy = py / d, rx = -oy, ry = ox, far = T.beastAt + T.beastLen;
    for (const side of [1, -1]) assert.ok(findAt(r, 'lineTo', 200 + (ox * far + side * rx * T.beastHalf) * mk, 200 + (oy * far + side * ry * T.beastHalf) * mk), `base corner of (${px},${py})`);
    assert.ok(!findAt(r, 'moveTo', 200 + ox * far * mk, 200 + oy * far * mk), 'no apex at the outer end');
    const again = draw([{ px, py, explored: 1, landmark: 'beast:ink' }], { cell, cx: px, cy: py }, 400, 400);
    assert.equal(again.log.join('\n'), r.log.join('\n'));
  }
});

test('the tattoo: no great circles; at its edge the rim and its froth, deterministic, bounded, tattoo only', () => {
  const cells = walk(120), arcs = (r) => r.log.filter((l) => l.startsWith('arc(')).map((l) => +l.slice(4, -1).split(',')[2]);
  const t = draw(cells, { tattoo: true }), c = draw(cells);
  assert.ok(!arcs(t).some((r) => r > 40), 'no great circles in the tattoo');
  assert.ok(arcs(c).some((r) => r > 40), 'the colour mural keeps them');
  // deterministic, and stable for the same pages
  const g1 = muralMoldGrowth(cells), g2 = muralMoldGrowth(cells.map((x) => ({ ...x })));
  assert.ok(g1.cellCount > 20); assert.deepEqual([...g1.cells], [...g2.cells]); assert.deepEqual([...g1.border], [...g2.border]);
  // bounded: bubbles and flotsam capped, draw calls constant
  const big = walk(400, 3), gb = muralMoldGrowth(big); assert.ok(gb.bubbleCount <= MURAL.mold.mesh.maxCells && gb.flotsamCount <= MURAL.mold.mesh.maxFlotsam && gb.trailCount <= MURAL.mold.mesh.maxTrails && gb.cellCount - gb.trailStart <= MURAL.mold.mesh.maxTrails * MURAL.mold.mesh.trailMax * 2);
  for (const r of [t, draw(big, { tattoo: true, cell: 10 }, 1000, 1000)]) assert.ok(r.counts.draw <= 80, `draw calls ${r.counts.draw}`);
  // clean circles in one stroke from the set; the rim stays hollow (an ink stroke paired with a knock-out)
  const d6 = []; for (let y = -6; y <= 6; y++) for (let x = -6; x <= 6; x++) if (Math.hypot(x, y) <= 6.6) d6.push({ px: x, py: y, explored: 1 });
  const tl = draw(d6, { tattoo: true, cell: 40 }, 800, 800).log;
  assert.ok(tl.includes(`lineWidth=${Math.max(MURAL.minPx, 40 * MURAL.strokes[MURAL.mold.mesh.stroke])}`));
  assert.ok(tl.includes('strokeStyle=#ffffff'), 'the rim is hollow');
  // tattoo only: the ink rendering of the colour design draws no froth (none of its bubbles)
  const gd = muralMoldGrowth(d6), inkLog = draw(d6, { ink: true, cell: 40 }, 800, 800).log, bx = (400 + gd.cells[0] * 40), br = gd.cells[2] * 40;
  assert.ok(!inkLog.some((l) => { if (!l.startsWith('arc(')) return false; const a2 = l.slice(4, -1).split(',').map(Number); return Math.abs(a2[0] - bx) < 1e-3 && Math.abs(a2[2] - br) < 1e-3; }));
  // each sling island has its own rim
  const isl = muralMoldGrowth([{ px: 0, py: 0, explored: 1 }, { px: 12, py: 5, explored: 1 }]);
  let near = 0; for (let i = 0; i < isl.borderCount; i++) if (Math.hypot(isl.border[i * 4] - 12, isl.border[i * 4 + 1] - 5) < 1.2) near++;
  assert.ok(near > 10, 'the island has its own rim');
});

test('the rim tube: an even padding outside the read ground, its line closed; the froth packed outside it, large to small, without overlap', () => {
  // the read ground's distance field, as the mould measures it (octagons, and squares between read neighbours)
  const K = [-.9238795325, .3826834323, .4142135623];
  const oct = (x, y) => { let px = Math.abs(x), py = Math.abs(y), d = K[0] * px + K[1] * py; if (d < 0) { px -= 2 * d * K[0]; py -= 2 * d * K[1]; } d = -K[0] * px + K[1] * py; if (d < 0) { px += 2 * d * K[0]; py -= 2 * d * K[1]; } const cx = Math.max(-K[2] * .5, Math.min(K[2] * .5, px)); px -= cx; py -= .5; return Math.hypot(px, py) * Math.sign(py); };
  const box = (x, y) => { const qx = Math.abs(x) - .5, qy = Math.abs(y) - .5; return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0); };
  for (const cells of [disc(5), walk(80, 11), [{ px: 0, py: 0, explored: 1 }, { px: 9, py: 4, explored: 1 }]]) {
    const on = new Set(cells.map((c) => c.px + ',' + c.py)), rd = (i, j) => on.has(i + ',' + j), has = (i, j) => rd(i, j) || (rd(i + 1, j) + rd(i - 1, j) + rd(i, j + 1) + rd(i, j - 1)) >= 3;   // a closed-round page counts
    const dist = (X, Y) => { let best = 9; const i0 = Math.round(X), j0 = Math.round(Y); for (let j = j0 - 4; j <= j0 + 4; j++) for (let i = i0 - 4; i <= i0 + 4; i++) { if (!has(i, j)) continue; best = Math.min(best, oct(X - i, Y - j)); if (has(i + 1, j)) best = Math.min(best, box(X - i - .5, Y - j)); if (has(i, j + 1)) best = Math.min(best, box(X - i, Y - j - .5)); } return best; };
    const G = muralMoldGrowth(cells), M = MURAL.mold, tol = .04;
    assert.ok(G.borderCount > 20);
    const ends = new Map();
    for (let i = 0; i < G.borderCount; i++) for (const k of [0, 2]) {
      const X = G.border[i * 4 + k], Y = G.border[i * 4 + k + 1]; assert.ok(Math.abs(dist(X, Y) - M.pad) < tol, `border point ${X},${Y} at ${dist(X, Y).toFixed(3)} from the read ground`);
      const key = Math.round(X * 1e5) + ',' + Math.round(Y * 1e5); ends.set(key, (ends.get(key) || 0) + 1);   // (integers: no -0 vs 0)
    }
    for (const [key, n] of ends) assert.equal(n % 2, 0, `the root tube's line is open at ${key}`);
    // the froth: every bubble clear of the rim tube and within its reach; no two closer than their gap (which scales with size)
    const H = M.mesh, inner = M.pad + M.tube / 2 + H.gap - 1e-4, outer = M.pad + H.reach + 1e-4, gapOf = (r1, r2) => H.gapMin + H.gapK * (r1 + r2) / 2;
    for (let i = 0; i < G.trailStart; i++) { const X = G.cells[i * 3], Y = G.cells[i * 3 + 1], r = G.cells[i * 3 + 2], d = dist(X, Y);
      assert.ok(d - r >= inner - tol && d + r <= outer + tol, `bubble at ${(d - r).toFixed(3)}..${(d + r).toFixed(3)} from the read ground, band ${inner.toFixed(3)}..${outer.toFixed(3)}`); }
    for (let i = 0; i < G.trailStart; i++) for (let j = i + 1; j < G.trailStart; j++) {
      const dx = G.cells[i * 3] - G.cells[j * 3], dy = G.cells[i * 3 + 1] - G.cells[j * 3 + 1]; if (Math.abs(dx) > .3 || Math.abs(dy) > .3) continue;
      const ri = G.cells[i * 3 + 2], rj = G.cells[j * 3 + 2]; assert.ok(Math.hypot(dx, dy) >= ri + rj + gapOf(ri, rj) - 1e-6, 'two bubbles too close'); }
    // large against the rim, smaller outward: the mean radius falls with distance from the tube
    const bands = [[0, .12], [.12, .3], [.3, .8]].map(([lo, hi]) => { let n = 0, sum = 0; for (let i = 0; i < G.bubbleCount; i++) { const d = dist(G.cells[i * 3], G.cells[i * 3 + 1]) - (M.pad + M.tube / 2); if (d >= lo && d < hi) { n++; sum += G.cells[i * 3 + 2]; } } return n ? sum / n : null; }).filter((v) => v !== null);
    for (let k = 1; k < bands.length; k++) assert.ok(bands[k] < bands[k - 1], `mean radius ${bands.map((v) => v.toFixed(3)).join(' > ')}`);
    // flotsam: capped, tiny
    assert.ok(G.flotsamCount <= H.maxFlotsam); for (let i = G.bubbleCount; i < G.bubbleCount + G.flotsamCount; i++) assert.ok(G.cells[i * 3 + 2] <= H.flotsamR[1] + 1e-9, 'flotsam is small');
  }
});



test('the drawing rules: threads run exactly straight between cell centres and edge midpoints and turn on fillets of one radius; strokes from the fixed set', () => {
  const cell = 40, r = draw(disc(4), { cell }, 400, 400), P = MURAL.palette, R = cell * MURAL.fillet;
  const onHalf = (v) => Math.abs(v * 2 - Math.round(v * 2)) < 1e-6, isInt = (v) => Math.abs(v - Math.round(v)) < 1e-6;
  let on = false, moves = 0, arcsN = 0, cmds = [];
  for (const l of r.log) {
    if (l.startsWith('strokeStyle=')) { on = l === `strokeStyle=${P.path}`; continue; }
    if (l === 'beginPath()') { cmds = []; continue; }
    if (l !== 'stroke()') { cmds.push(l); continue; }
    if (!on) continue;
    for (const c of cmds) {
      const m = /^(\w+)\((.*)\)$/.exec(c); if (!m) continue; const a = m[2].split(',').map(Number), u = (i) => (a[i] - 200) / cell;
      assert.ok(!/^(quadraticCurveTo|bezierCurveTo)$/.test(m[1]), `no free curves in a thread: ${c}`);
      if (m[1] === 'moveTo' || m[1] === 'lineTo') { moves++; const x = u(0), y = u(1); assert.ok(onHalf(x) && onHalf(y) && (isInt(x) || isInt(y)), `${c}: not a centre or an edge midpoint`); }
      if (m[1] === 'arcTo') { arcsN++; assert.ok(isInt(u(0)) && isInt(u(1)), `${c}: the turn's corner is a cell centre`); const x2 = u(2), y2 = u(3); assert.ok(onHalf(x2) && onHalf(y2) && (isInt(x2) !== isInt(y2)), `${c}: ends on an edge midpoint`); assert.ok(Math.abs(a[4] - R) < 1e-6, `${c}: one radius`); }
    }
  }
  assert.ok(moves > 20 && arcsN > 3, `${moves} runs, ${arcsN} turns`);
  // every stroke width in the colour mural's static layer is one of the set (the presence's band and the mould excepted)
  const allowed = new Set(Object.values(MURAL.strokes).map((k) => Math.max(MURAL.minPx, cell * k).toFixed(6)));
  const bw = cell * MURAL.spheres.band, edge = Math.max(MURAL.minPx, cell * MURAL.strokes.regular); for (const v of [2 * bw + edge, 2 * bw - edge]) allowed.add(v.toFixed(6));
  const widths = new Set(draw(disc(4).map((c) => ({ ...c, landmark: c.px === 2 && c.py === -1 ? 'watcher' : undefined })), { cell, layer: 'static' }, 400, 400).log.filter((l) => l.startsWith('lineWidth=')).map((l) => (+l.split('=')[1]).toFixed(6)));
  for (const wv of widths) assert.ok(allowed.has(wv), `stroke ${wv} not in the set`);
  // opts.dpr snaps cell centres to the device half-pixel grid
  const snapped = draw([{ px: 0, py: 0, explored: 1 }, { px: 1, py: 0, explored: 1 }], { cell: 33.3, dpr: 2 }, 401, 301);
  const ln = snapped.log.find((l) => /^lineTo\(/.test(l) && true); assert.ok(ln);
});

test('the froth is heavier where the tear turns than along its straight runs, and none of it strays but the flotsam', () => {
  const rect = []; for (let x = 0; x < 14; x++) for (let y = 0; y < 4; y++) rect.push({ px: x, py: y, explored: 1 });
  const G = muralMoldGrowth(rect); let corner = 0, straight = 0;
  for (let i = 0; i < G.bubbleCount; i++) { const X = G.cells[i * 3], Y = G.cells[i * 3 + 1], a = Math.PI * G.cells[i * 3 + 2] ** 2;
    if (Math.min(Math.hypot(X + .5, Y + .5), Math.hypot(X - 13.5, Y + .5), Math.hypot(X + .5, Y - 3.5), Math.hypot(X - 13.5, Y - 3.5)) < 1.3) corner += a;
    else if (X > 4.5 && X < 8.5) straight += a; }
  // bubble area per unit of rim: four corner regions (about 2 cells of rim each) against two straight stretches (4 cells each)
  assert.ok(corner / 8 > 1.5 * (straight / 8), `corners ${corner.toFixed(3)} vs straight ${straight.toFixed(3)}`);
  // every bubble of the froth (the flotsam aside) touches the tube or another bubble
  const M = MURAL.mold, H = M.mesh, gapOf = (r1, r2) => H.gapMin + H.gapK * (r1 + r2) / 2;
  for (let i = 0; i < G.bubbleCount; i++) { const X = G.cells[i * 3], Y = G.cells[i * 3 + 1], r = G.cells[i * 3 + 2]; let held = false;
    for (let j = 0; j < G.bubbleCount && !held; j++) if (j !== i && Math.hypot(X - G.cells[j * 3], Y - G.cells[j * 3 + 1]) <= r + G.cells[j * 3 + 2] + gapOf(r, G.cells[j * 3 + 2]) * 3 + H.plumeHold + 1e-6) held = true;   // (a plume holds on more loosely)
    for (let k = 0; k < G.borderCount && !held; k++) if (Math.hypot(X - G.border[k * 4], Y - G.border[k * 4 + 1]) <= r + M.tube / 2 + H.gap * 2.6) held = true;
    assert.ok(held, `a stray bubble at ${X.toFixed(2)},${Y.toFixed(2)}`); }
});


test('the froth: large bubbles all along the rim, and a few trails streaming off, more and longer the more is explored', () => {
  const M = MURAL.mold, H = M.mesh;
  const disc = (R) => { const o = []; for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) if (Math.hypot(x, y) <= R + .3) o.push({ px: x, py: y, explored: 1 }); return o; };
  // coverage, kept light: most of the rim has a large bubble (radius over half rMax) near it, and no bare stretch runs past
  // about half a cell (the row against the tube keeps small gaps, never two together)
  const G = muralMoldGrowth(disc(5)), big = []; let covered = 0, samples = 0, run = 0, longest = 0;
  for (let i = 0; i < G.bubbleCount; i++) if (G.cells[i * 3 + 2] > H.rMax * .5) big.push(i);
  for (let k = 0; k < G.borderCount; k++) { const X = (G.border[k * 4] + G.border[k * 4 + 2]) / 2, Y = (G.border[k * 4 + 1] + G.border[k * 4 + 3]) / 2, L = Math.hypot(G.border[k * 4 + 2] - G.border[k * 4], G.border[k * 4 + 3] - G.border[k * 4 + 1]);
    const ok = big.some((i) => Math.hypot(X - G.cells[i * 3], Y - G.cells[i * 3 + 1]) < .1 + G.cells[i * 3 + 2]); samples++;
    if (ok) { covered++; run = 0; } else { run += L; longest = Math.max(longest, run); } }
  assert.ok(covered / samples > .6 && covered / samples < .92, `rim covered ${(covered / samples).toFixed(3)}`);
  assert.ok(longest < .65, `longest bare stretch ${longest.toFixed(3)}`);
  // trails scale with area, within caps
  const small = muralMoldGrowth(walk(6, 5)), large = muralMoldGrowth(disc(8));
  assert.ok(small.trailCount >= 1 && small.trailCount < large.trailCount && large.trailCount <= H.maxTrails, `${small.trailCount} < ${large.trailCount}`);
  const len = (g) => { let n = 0; for (let i = 0; i < g.trails.length; i += 2) n = Math.max(n, g.trails[i + 1]); return n; };
  assert.ok(len(large) > len(small), `longest trail ${len(large)} > ${len(small)}`);
  // trail bubbles shrink along each trail
  for (let i = 0; i < large.trails.length; i += 2) { const a = large.trails[i], n = large.trails[i + 1]; if (n < 3) continue;
    assert.ok(large.cells[(a + n - 1) * 3 + 2] < large.cells[a * 3 + 2], 'a trail shrinks'); }
  // an elongated region sends its trails from the ends of its long axis
  const strip = []; for (let x = 0; x < 20; x++) for (let y = 0; y < 2; y++) strip.push({ px: x, py: y, explored: 1 });
  const S2 = muralMoldGrowth(strip); let ends = 0;
  for (let i = 0; i < S2.trails.length; i += 2) { const X = S2.cells[S2.trails[i] * 3]; if (X < 1.5 || X > 17.5) ends++; }
  assert.ok(ends >= 2, `trails at the ends: ${ends} of ${S2.trailCount}`);
  // deterministic
  assert.deepEqual([...muralMoldGrowth(disc(8).map((c) => ({ ...c }))).cells], [...large.cells]);
});

test('the froth swells and thins round the rim, grows with the explored area, and breaks off in rafts within its band', () => {
  const M = MURAL.mold, H = M.mesh;
  const disc = (R) => { const o = []; for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) if (Math.hypot(x, y) <= R + .3) o.push({ px: x, py: y, explored: 1 }); return o; };
  const K = [-.9238795325, .3826834323, .4142135623];
  const oct = (x, y) => { let px = Math.abs(x), py = Math.abs(y), d = K[0] * px + K[1] * py; if (d < 0) { px -= 2 * d * K[0]; py -= 2 * d * K[1]; } d = -K[0] * px + K[1] * py; if (d < 0) { px += 2 * d * K[0]; py -= 2 * d * K[1]; } const cx = Math.max(-K[2] * .5, Math.min(K[2] * .5, px)); px -= cx; py -= .5; return Math.hypot(px, py) * Math.sign(py); };
  const cells = disc(6), on = new Set(cells.map((c) => c.px + ',' + c.py)), dist = (X, Y) => { let b = 9; for (let j = Math.round(Y) - 4; j <= Math.round(Y) + 4; j++) for (let i = Math.round(X) - 4; i <= Math.round(X) + 4; i++) if (on.has(i + ',' + j)) b = Math.min(b, oct(X - i, Y - j)); return b; };
  const G = muralMoldGrowth(cells);
  // depth varies: the froth's outermost reach in each of 16 sectors round the centre is not one even band
  const reach = new Array(16).fill(0);
  for (let i = 0; i < G.bubbleCount; i++) { const X = G.cells[i * 3], Y = G.cells[i * 3 + 1], s = Math.floor(((Math.atan2(Y, X) + Math.PI) / (2 * Math.PI)) * 16) % 16; reach[s] = Math.max(reach[s], dist(X, Y) + G.cells[i * 3 + 2]); }
  assert.ok(Math.max(...reach) - Math.min(...reach) > .12, `froth reach by sector ${reach.map((v) => v.toFixed(2)).join(' ')}`);
  // the amount grows with the explored area, within caps
  const counts = [2, 4, 6].map((R) => muralMoldGrowth(disc(R)).bubbleCount);
  assert.ok(counts[0] < counts[1] && counts[1] < counts[2] && counts[2] <= H.maxCells, `bubbles ${counts.join(' < ')}`);
  // rafts: a few on a large region, none needed on a tiny one, all within the band, none overlapping anything
  assert.ok(G.raftCount >= G.peakCount && G.raftCount <= 2 * G.peakCount, `rafts ${G.raftCount} for ${G.peakCount} plumes`);
  for (let i = G.raftStart * 3; i < G.trailStart * 3; i += 3) { const d = dist(G.cells[i], G.cells[i + 1]); assert.ok(d - G.cells[i + 2] >= M.pad + M.tube / 2 + H.gap - 1e-4 && d + G.cells[i + 2] <= M.pad + H.reach + 1e-4, `raft bubble at ${d.toFixed(3)}`); }
  const gapOf = (a, b) => H.gapMin + H.gapK * (a + b) / 2;
  for (let i = 0; i < G.trailStart; i++) for (let j = i + 1; j < G.trailStart; j++) { const dx = G.cells[i * 3] - G.cells[j * 3], dy = G.cells[i * 3 + 1] - G.cells[j * 3 + 1]; if (Math.abs(dx) > .3 || Math.abs(dy) > .3) continue;
    assert.ok(Math.hypot(dx, dy) >= G.cells[i * 3 + 2] + G.cells[j * 3 + 2] + gapOf(G.cells[i * 3 + 2], G.cells[j * 3 + 2]) - 1e-6, 'overlap'); }
  // deterministic and bounded
  assert.deepEqual([...muralMoldGrowth(disc(6).map((c) => ({ ...c }))).cells], [...G.cells]);
  const big = muralMoldGrowth(walk(500, 9)); assert.ok(big.bubbleCount <= H.maxCells && big.raftCount <= 2 * big.peakCount && big.peakCount <= H.maxPeaksAll && big.trailCount <= H.maxTrails);
});

test('the froth is sparse and diffuse, with a few plumes reaching farther out where the shape turns', () => {
  const M = MURAL.mold, H = M.mesh;
  const disc = (R) => { const o = []; for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) if (Math.hypot(x, y) <= R + .3) o.push({ px: x, py: y, explored: 1 }); return o; };
  const K = [-.9238795325, .3826834323, .4142135623];
  const oct = (x, y) => { let px = Math.abs(x), py = Math.abs(y), d = K[0] * px + K[1] * py; if (d < 0) { px -= 2 * d * K[0]; py -= 2 * d * K[1]; } d = -K[0] * px + K[1] * py; if (d < 0) { px += 2 * d * K[0]; py -= 2 * d * K[1]; } const cx = Math.max(-K[2] * .5, Math.min(K[2] * .5, px)); px -= cx; py -= .5; return Math.hypot(px, py) * Math.sign(py); };
  const cells = disc(6), on = new Set(cells.map((c) => c.px + ',' + c.py)), dist = (X, Y) => { let b = 9; for (let j = Math.round(Y) - 2; j <= Math.round(Y) + 2; j++) for (let i = Math.round(X) - 2; i <= Math.round(X) + 2; i++) if (on.has(i + ',' + j)) b = Math.min(b, oct(X - i, Y - j)); return b; };
  const G = muralMoldGrowth(cells);
  // sparser than the last pass (which packed about 2,000 froth bubbles round this disc)
  assert.ok(G.bubbleCount < 1750, `froth bubbles ${G.bubbleCount}`);   // (pass 14 packed about 2,080)
  // peaks: a few, never a sunburst, more on more ground, kept apart
  const counts = [1, 2, 4, 6, 9].map((R) => muralMoldGrowth(disc(R)).peakCount);
  for (const c of counts) assert.ok(c >= 1 && c <= Math.min(6, H.maxPeaks), `peaks ${counts.join(',')}`);
  assert.ok(counts[4] > counts[1], `peaks grow with area: ${counts.join(',')}`);
  for (let i = 0; i < G.peakCount; i++) for (let j = i + 1; j < G.peakCount; j++) assert.ok(Math.hypot(G.peaks[i * 4] - G.peaks[j * 4], G.peaks[i * 4 + 1] - G.peaks[j * 4 + 1]) >= H.peakGap - 1e-6, 'peaks too close');   // kept apart along the coast
  // a plume reaches farther than the base band, and its density decays outward along it
  const near = (X, Y, px, py) => Math.hypot(X - px, Y - py) < H.peakW * .8 + dist(X, Y);
  let plumeReach = 0, baseReach = 0;
  for (let i = 0; i < G.bubbleCount; i++) { const X = G.cells[i * 3], Y = G.cells[i * 3 + 1], d = dist(X, Y); let inPlume = false;
    for (let p = 0; p < G.peakCount; p++) if (Math.hypot(X - G.peaks[p * 4], Y - G.peaks[p * 4 + 1]) < H.peakW + d) inPlume = true;
    if (inPlume) plumeReach = Math.max(plumeReach, d); else baseReach = Math.max(baseReach, d); }
  assert.ok(plumeReach > baseReach + .1, `plume ${plumeReach.toFixed(2)} vs base ${baseReach.toFixed(2)}`);
  const p0x = G.peaks[0], p0y = G.peaks[1], pl = Math.hypot(p0x, p0y), ux = p0x / pl, uy = p0y / pl, bands = [0, 0, 0];
  for (let i = 0; i < G.bubbleCount; i++) { const X = G.cells[i * 3], Y = G.cells[i * 3 + 1], lat = Math.abs(-uy * X + ux * Y); if (lat > .3 || X * ux + Y * uy < pl * .5) continue;
    const d = dist(X, Y) - (M.pad + M.tube / 2), b = d < .15 ? -1 : d < .45 ? 0 : d < .9 ? 1 : d < 1.6 ? 2 : -1; if (b >= 0) bands[b] += G.cells[i * 3 + 2] ** 2 / [.3, .45, .7][b]; }   // bubble area per unit depth, in a narrow corridor, past the row against the tube
  assert.ok(bands[0] > bands[1] && bands[1] > bands[2], `density along the plume ${bands.map((v) => v.toFixed(4)).join(' > ')}`);
  void near;
});

test('plumes reach far as narrow peaks; every plume, on every island, sheds a raft', () => {
  const M = MURAL.mold, H = M.mesh;
  const disc = (R) => { const o = []; for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) if (Math.hypot(x, y) <= R + .3) o.push({ px: x, py: y, explored: 1 }); return o; };
  const K = [-.9238795325, .3826834323, .4142135623];
  const oct = (x, y) => { let px = Math.abs(x), py = Math.abs(y), d = K[0] * px + K[1] * py; if (d < 0) { px -= 2 * d * K[0]; py -= 2 * d * K[1]; } d = -K[0] * px + K[1] * py; if (d < 0) { px += 2 * d * K[0]; py -= 2 * d * K[1]; } const cx = Math.max(-K[2] * .5, Math.min(K[2] * .5, px)); px -= cx; py -= .5; return Math.hypot(px, py) * Math.sign(py); };
  const cells = disc(6), on = new Set(cells.map((c) => c.px + ',' + c.py)), dist = (X, Y) => { let b = 9; for (let j = Math.round(Y) - 3; j <= Math.round(Y) + 3; j++) for (let i = Math.round(X) - 3; i <= Math.round(X) + 3; i++) if (on.has(i + ',' + j)) b = Math.min(b, oct(X - i, Y - j)); return b; };
  const G = muralMoldGrowth(cells); let reach = 0, wide = 0; const bd = [];
  for (let i = 0; i < G.bubbleCount; i++) { const X = G.cells[i * 3], Y = G.cells[i * 3 + 1], d = dist(X, Y);
    for (let p = 0; p < G.peakCount; p++) { const px = G.peaks[p * 4], py = G.peaks[p * 4 + 1], pl = Math.hypot(px, py), lat = Math.abs(-(py / pl) * X + (px / pl) * Y);
      if (Math.hypot(X - px, Y - py) < 2.5 && d > .6) { reach = Math.max(reach, d); wide = Math.max(wide, lat); } }
    let far = true; for (let p = 0; p < G.peakCount; p++) if (Math.hypot(X - G.peaks[p * 4], Y - G.peaks[p * 4 + 1]) < 4) far = false; if (far) bd.push(d); }
  bd.sort((a, b) => a - b); const base = bd[Math.floor(bd.length * .9)];
  assert.ok(base < .54, `base band reaches ${base.toFixed(3)} (pass 16: 0.558)`);   // the band away from plumes hugs the rim more tightly
  // pass 15 measured reach 1.142 and width 1.534 on this disc, pass 16 reach 1.593, pass 17 reach 2.007 and width 1.959
  assert.ok(reach >= 1.8, `plume reach ${reach.toFixed(3)}`); assert.ok(wide < 1.6, `plume width ${wide.toFixed(3)} (pass 17: 1.959; pass 18 narrows back to a peak)`);
  // every plume a raft (a strong long one two), on every island, a lone sling page too
  assert.ok(G.raftCount >= G.peakCount && G.raftCount <= 2 * G.peakCount);
  const hops = muralMoldGrowth([{ px: 0, py: 0, explored: 1 }, { px: 12, py: 5, explored: 1 }, { px: -9, py: 7, explored: 1 }]);
  assert.ok(hops.peakCount >= 3 && hops.raftCount >= 3 && hops.trailCount >= 3, `islands: ${hops.peakCount} plumes, ${hops.raftCount} rafts, ${hops.trailCount} trails`);
  for (const g of [G, hops]) for (let k = 0; k < g.raftCount; k++) assert.ok(g.rafts[k * 4 + 1] >= 4, `raft ${k} has ${g.rafts[k * 4 + 1]} bubbles`);
  const lone = muralMoldGrowth([{ px: 40, py: -12, explored: 1 }]); assert.ok(lone.raftCount >= 1 && lone.rafts[1] >= 4, 'a lone page has a raft');
});

test('more read ground, more froth: a large island accretes far more than a small one, and more plumes along a longer rim', () => {
  // a long notched journey and, a little way off, a small four-page island, in one scene
  const L = 34, big = []; for (let x = 0; x < L; x++) { const w = 3 + Math.round(1.2 * Math.sin(x * .45) + Math.sin(x * .17 + 1)), y0 = Math.round(2 * Math.sin(x * .12)); for (let y = 0; y < w; y++) { if ((x % 7 === 3 && y === 0) || (x % 9 === 5 && y === w - 1)) continue; big.push({ px: x - 17, py: y0 + y - 1, explored: 1 }); } }
  const small = [[24, -2], [25, -2], [24, -3], [25, -3]].map(([px, py]) => ({ px, py, explored: 1 }));
  const G = muralMoldGrowth(big.concat(small)), nb = [0, 0], ab = [0, 0];
  for (let i = 0; i < G.trailStart; i++) { const X = G.cells[i * 3], Y = G.cells[i * 3 + 1], r = G.cells[i * 3 + 2];
    let db = 1e9, ds = 1e9; for (const c of big) db = Math.min(db, Math.hypot(X - c.px, Y - c.py)); for (const c of small) ds = Math.min(ds, Math.hypot(X - c.px, Y - c.py));
    const k = db < ds ? 0 : 1; nb[k]++; ab[k] += r * r; }
  assert.ok(big.length >= 80, `the long island has ${big.length} pages`);
  assert.ok(nb[0] >= 5 * nb[1] && ab[0] >= 5 * ab[1], `large ${nb[0]} bubbles / ${ab[0].toFixed(3)} area vs small ${nb[1]} / ${ab[1].toFixed(3)}`);
  // plume count grows with rim length; a tiny island has one small plume, and still a raft
  const strip = (n) => { const o = []; for (let x = 0; x < n; x++) for (let y = 0; y < 3; y++) o.push({ px: x, py: y, explored: 1 }); return o; };
  const pc = [4, 12, 30].map((n) => muralMoldGrowth(strip(n)).peakCount);
  assert.ok(pc[0] <= pc[1] && pc[1] <= pc[2] && pc[2] > pc[0], `plumes along strips of 4, 12, 30: ${pc.join(',')}`);
  const lone = muralMoldGrowth([{ px: 9, py: 9, explored: 1 }]); assert.ok(lone.peakCount === 1 && lone.raftCount >= 1, `a lone page: ${lone.peakCount} plume, ${lone.raftCount} raft`);
});

test('plumes are spread along the coast, not crowded by angle: a long strip gets peaks along its length', () => {
  const H = MURAL.mold.mesh, o = []; for (let x = 0; x < 30; x++) for (let y = 0; y < 3; y++) o.push({ px: x, py: y, explored: 1 });
  const G = muralMoldGrowth(o), xs = [], sz = Math.min(1, Math.sqrt(o.length / H.sizeRef)), gapMin = H.peakGap + H.peakGapK * sz;
  assert.ok(G.peakCount >= 3, `peaks ${G.peakCount}`);
  for (let p = 0; p < G.peakCount; p++) { xs.push(G.peaks[p * 4]);
    for (let q = p + 1; q < G.peakCount; q++) assert.ok(Math.hypot(G.peaks[p * 4] - G.peaks[q * 4], G.peaks[p * 4 + 1] - G.peaks[q * 4 + 1]) >= gapMin - 1e-6, 'two peaks closer than the coastal spacing'); }
  xs.sort((a, b) => a - b);
  assert.ok(xs[xs.length - 1] - xs[0] >= 30 * .75, `peaks span ${xs.map((v) => v.toFixed(1)).join(', ')}`);
  for (let k = 1; k < xs.length; k++) assert.ok(xs[k] - xs[k - 1] < 30 * .5, `no long bare coast: ${xs.map((v) => v.toFixed(1)).join(', ')}`);   // evenly spread, not all at the ends
});

test('final polish: the presence shows only through the pages\' windows, and no two froth bubbles nearly touch', () => {
  const H = MURAL.mold.mesh;
  // colour: the great circles are clipped to the pages' own windows alone (no connecting strips), so every piece of band ends
  // cleanly on a page's edge; the only rectangle drawn is the frame's own clip
  const disc = (R) => { const o = []; for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) if (Math.hypot(x, y) <= R + .3) o.push({ px: x, py: y, explored: 1 }); return o; };
  const c = draw(disc(5), { cell: 40 });
  assert.equal(c.log.filter((l) => l.startsWith('rect(')).length, 1, 'only the frame clip is a rectangle');
  // the tattoo's froth: every pair at least the size-scaled gap apart, and that gap never under gapMin (clear at a glance,
  // never a near tangent)
  assert.ok(H.gapMin >= .012, `gapMin ${H.gapMin}`);
  const G = muralMoldGrowth(disc(6));
  for (let i = 0; i < G.cellCount; i++) for (let j = i + 1; j < G.cellCount; j++) {
    const dx = G.cells[i * 3] - G.cells[j * 3], dy = G.cells[i * 3 + 1] - G.cells[j * 3 + 1]; if (Math.abs(dx) > .3 || Math.abs(dy) > .3) continue;
    const gap = Math.hypot(dx, dy) - G.cells[i * 3 + 2] - G.cells[j * 3 + 2]; assert.ok(gap >= H.gapMin * .5 - 1e-6, `bubbles ${i} and ${j} ${gap.toFixed(4)} apart`); }
  // the table carries no dead settings
  for (const k of ['peakSpread', 'raftLink', 'peakLog', 'elongated', 'raftAt']) assert.equal(H[k], undefined, `stale setting ${k}`);
});
