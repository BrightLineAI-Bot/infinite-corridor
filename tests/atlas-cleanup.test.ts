// The Atlas cleanup (Tim, 2026-12-31): the overview shows only significant places, each by its own emblem. No chevron hooks on the
// frontier, no part-read arcs, open rings or hop rings on plain pages, no explored arc or Wayglass dot over the mural, a lit
// waypoint page is a fill (no ring, no pin); every emblem has one visible axis, its base toward the Ember Refuge; and the
// presence's spheres come in pairs mirrored across the Watcher's diagonal.
import test from 'node:test';
import assert from 'node:assert/strict';
import { drawAtlasMural, muralEmblemAngle, muralTraceMotif, muralSphere, MURAL, MURAL_MOTIFS } from '../src/atlas-mural.ts';
import { atlasPageModel, drawOverviewTargets, renderPageOverview } from '../src/atlas-view.ts';
import { freshSave } from '../src/types.ts';

function recorder() {
  const log: string[] = [], byName: Record<string, number> = {}, arcs: number[][] = [];
  const ctx: any = new Proxy({}, {
    get(t: any, k) { if (k in t) return t[k]; if (k === 'measureText') return (s: string) => ({ width: s.length * 6 });
      return (...a: any[]) => { byName[String(k)] = (byName[String(k)] || 0) + 1; if (k === 'arc') arcs.push(a); log.push(String(k)); }; },
    set(t: any, k, v) { t[k] = v; return true; },
  });
  return { ctx, log, byName, arcs };
}
const disc = (r: number, explored = 1) => { const o: any[] = []; for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (Math.hypot(x, y) <= r + .3) o.push({ px: x, py: y, explored }); return o; };

test('no chevron hooks on the frontier: no curve reaches out of the read ground', () => {
  // the roots of the deep order were small quadratic hooks out of every frontier side into ground not yet read: now every curve
  // the colour mural draws ends inside a read page
  const cell = 40, cells = disc(5, .9), on = new Set(cells.map((c) => `${c.px},${c.py}`)), ends: number[][] = [];
  const ctx: any = new Proxy({}, { get: (t: any, k) => k in t ? t[k] : (...a: number[]) => { if (k === 'quadraticCurveTo') ends.push([a[0], a[1]], [a[2], a[3]]); }, set: (t: any, k, v) => { t[k] = v; return true; } });
  drawAtlasMural(ctx, 0, 0, 800, 800, cells, { cell });
  assert.ok(ends.length > 0);
  for (const [x, y] of ends) { const px = Math.round((x - 400) / cell), py = Math.round((y - 400) / cell); assert.ok(on.has(`${px},${py}`), `a curve reaches out to ${px},${py}`); }
});

test('no noise marks on plain pages: every circle at a plain page\'s centre is a small node point', () => {
  const cell = 40, apo = cell * (.5 - MURAL.gap), cells = disc(4, .8);
  cells.push({ px: 8, py: 0, explored: 1 });   // a hop (no walked way home): lit, but a point, not a ring
  const rec = recorder(); drawAtlasMural(rec.ctx, 0, 0, 800, 800, cells, { cell });
  let checked = 0;
  for (const [x, y, r] of rec.arcs) { const px = (x - 400) / cell, py = (y - 400) / cell; if (Math.abs(px - Math.round(px)) > 1e-6 || Math.abs(py - Math.round(py)) > 1e-6) continue;
    if (!Math.round(px) && !Math.round(py)) continue;   // the Refuge
    checked++; assert.ok(r <= apo * MURAL.node * 1.25 + 1e-6, `a ring of ${r.toFixed(2)} px at page ${px},${py}`); }
  assert.ok(checked > 10, `node points checked: ${checked}`);
});

test('over the mural the Atlas adds no explored arc or Wayglass dot, and a lit waypoint page is a fill: no ring, no pin', () => {
  const s: any = freshSave(); s.seed = 'clean'; s.explored = {}; s.atlas = {}; s.checkpoints = {};
  for (let x = -20; x <= 20; x++) for (let y = -20; y <= 20; y++) { const k = `${x},${y}`; s.explored[k] = true; s.atlas[k] = { terrain: 'ash', color: '#51464a', sites: x === 3 && y === 3 ? [{ kind: 'checkpoint', name: 'Glass', x: 16, y: 16 }] : [] }; }
  s.checkpoints['3,3'] = { rx: 3, ry: 3, x: 16, y: 16, name: 'Glass' };
  const m = atlasPageModel(s, { quests: [{ rx: 1, ry: 1, kind: 'waypoint', label: 'Waypoint' }] });
  const over = recorder(); renderPageOverview(over.ctx, m, { cell: 40, ox: 200, oy: 200, width: 400, height: 400, mural: () => {}, marks: true });
  assert.ok(!over.byName.arc && !over.byName.stroke, 'labels only: no arc, no stroke');
  for (const quiet of [false, true]) { const t = recorder(); assert.equal(drawOverviewTargets(t.ctx, m, { x: 0, y: 0, cell: 30 } as any, 400, 400, 0, 0, { px: 0, py: 0 }, quiet), 1);
    assert.ok(t.byName.fill === 1 && !t.byName.stroke, `quiet ${quiet}: one fill (the page), no ring and no pin`); }
});

test('every emblem has one visible axis through its centre, its base toward the Ember Refuge at every bearing', () => {
  const pts: number[][] = [], ctx: any = new Proxy({}, { get: (_t, k) => (...a: number[]) => { if (k === 'moveTo' || k === 'lineTo') pts.push([a[0], a[1]]); else if (k === 'quadraticCurveTo') pts.push([a[2], a[3]]); else if (k === 'bezierCurveTo') pts.push([a[4], a[5]]); else if (k === 'arc') for (let i = 0; i <= 8; i++) { const t = a[3] + (a[4] - a[3]) * i / 8; pts.push([a[0] + a[2] * Math.cos(t), a[1] + a[2] * Math.sin(t)]); } }, set: () => true });
  for (const name of MURAL_MOTIFS) { pts.length = 0; assert.ok(muralTraceMotif(ctx, name, 0, 0, 0, 1));
    const cu = pts.reduce((s, p) => s + p[0], 0) / pts.length; assert.ok(Math.abs(cu) < .1, `${name}: its axis runs through its centre (${cu.toFixed(3)})`); }
  // the stair (the Deep): a stepped pyramid, its broad base at the bottom (toward the Refuge), its point at the top
  pts.length = 0; muralTraceMotif(ctx, 'stair', 0, 0, 0, 1);
  const width = (lo: number, hi: number) => { const us = pts.filter((p) => p[1] >= lo && p[1] < hi).map((p) => p[0]); return us.length ? Math.max(...us) - Math.min(...us) : 0; };
  assert.ok(width(.3, 1) > 3 * width(-1, -.3), 'broad base, narrow top');
  for (let p = 0; p < pts.length; p++) assert.ok(pts.some((q) => Math.abs(q[0] + pts[p][0]) < 1e-9 && Math.abs(q[1] - pts[p][1]) < 1e-9), 'mirror-symmetric about its axis');
  // at every bearing the emblem's local down (its base) points at the Refuge, within a degree
  for (let a = 0; a < 360; a += 15) { const px = Math.round(Math.cos(a * Math.PI / 180) * 40), py = Math.round(Math.sin(a * Math.PI / 180) * 40), ang = muralEmblemAngle(px, py);
    const bx = -Math.sin(ang), by = Math.cos(ang), d = Math.hypot(px, py), err = Math.acos(Math.max(-1, Math.min(1, (bx * -px + by * -py) / d))) * 180 / Math.PI;
    assert.ok(err < 1, `bearing ${a}: the base is ${err.toFixed(2)}° off the Refuge`); }
});

test('the presence\'s spheres come in pairs, mirrored across the Watcher\'s diagonal', () => {
  for (let by = -8; by <= 8; by++) for (let bx = -8; bx <= 8; bx++) {
    const a = muralSphere(bx, by), b = muralSphere(-by - 1, -bx - 1);
    assert.ok(Math.abs(a.x + b.y) < 1e-9 && Math.abs(a.y + b.x) < 1e-9 && a.r === b.r, `block ${bx},${by} and its mirror`);
    assert.equal(Math.floor(a.x / MURAL.spheres.block), bx); assert.equal(Math.floor(a.y / MURAL.spheres.block), by);
    if (bx + by === -1) assert.equal(a.x, -a.y, 'a block the diagonal halves keeps its sphere on the diagonal');
  }
  // the two spheres nearest the Refuge mirror each other: the same radius, the same distance
  const r = muralSphere(0, 0), l = muralSphere(-1, -1); assert.equal(r.r, l.r); assert.ok(Math.abs(Math.hypot(r.x, r.y) - Math.hypot(l.x, l.y)) < 1e-9);
});
