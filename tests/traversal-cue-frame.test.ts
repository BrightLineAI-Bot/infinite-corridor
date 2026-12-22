// TRAVERSAL_CUE_FRAME (2026-12-22, Tim on live r1374 in Close View: "it's just kind of chopping up"). A headless replay of his journey
// (r1360 against r1374, Node and headless Chrome) found no new per-frame cost; it did find the ledge and slope cues
// (landscape-render.ts drawTraversalCues, drawn every frame, in Close View into its ground) making about 60 KB of garbage a frame on
// his ground: an edge list per tile, a colour string per edge, iterators, and a list and closure per slope. These hold that it now
// draws exactly as before (every call, every argument, every style, in order) while allocating next to nothing.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { drawTraversalCues } from '../src/landscape-render.ts';
import { LIFT_PER_LEVEL, safeVoidScarTransition, tileLiftScale } from '../src/landscape.ts';

function rng(seed: number) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const edgePrompt = () => { throw new Error('no brink hint in these maps'); };
// the cues before 2026-12-22, verbatim
// @ts-nocheck
function oldTraversalCues(ctx, map, w, player, s, now, hint, visible = () => true) {
  if (!player) return;
  // A pre-blast ledge hint can outlive the ledge. Match the movement rule without clearing game state.
  const hintSafe = hint && safeVoidScarTransition(map?.tiles?.[Math.floor(player.y+.75)*w+Math.floor(player.x+.5)],map?.tiles?.[hint.y*w+hint.x]);
  if (!map?.landscape) { if (hint?.kind === "brink" && now < hint.until && !hintSafe) edgePrompt(ctx, hint, s, 0, .55 + .35 * Math.sin(now / 160)); return; }
  const px = Math.floor(player.x + .5), py = Math.floor(player.y + .75), at = (x, y) => map.tiles[y * w + x], h = Math.floor(map.tiles.length / w), pulse = .55 + .35 * Math.sin(now / 160);
  for (let y = Math.max(0, py - 5); y <= Math.min(h - 1, py + 5); y++) for (let x = Math.max(0, px - 6); x <= Math.min(w - 1, px + 6); x++) {
    const t = at(x, y);
    if (!t || t.blocked || t.canopy || !visible(x, y)) continue; // release 637: the great tree wears no markers: its edges are plain to see
    const lift = Math.max(0, (t.elev || 0) - (t.slope ? .5 : 0)) * LIFT_PER_LEVEL * tileLiftScale(t) * s, tx = x * s, ty = y * s - lift;
    for (const [dx, dy, side] of [[0, 1, "s"], [0, -1, "n"], [1, 0, "e"], [-1, 0, "w"]]) {
      const n = at(x + dx, y + dy), drop = (t.elev || 0) - (n && !n.blocked ? (n.elev || 0) : (t.elev || 0));
      if (drop < 2 || safeVoidScarTransition(t,n) || Math.hypot(x - px, y - py) > 4.5) continue;
      ctx.fillStyle = drop >= 4 ? `rgba(230,40,40,${pulse})` : `rgba(255,150,40,${pulse * .85})`;
      const band = Math.max(2, s * .1);
      for (let k = 0; k < 4; k++) { // hazard stripes along the edge
        if (side === "s") ctx.fillRect(tx + k * s / 4, ty + s - band, s / 8, band); else if (side === "n") ctx.fillRect(tx + k * s / 4, ty, s / 8, band);
        else if (side === "e") ctx.fillRect(tx + s - band, ty + k * s / 4, band, s / 8); else ctx.fillRect(tx, ty + k * s / 4, band, s / 8);
      }
    }
    if (!t.slope && Math.hypot(x - px, y - py) <= 3.5) for (const [dx, dy] of N4) { // what rises beside you: jumpable (+1) or too high (+2)
      const n = at(x + dx, y + dy), up = n && !n.blocked && !n.slope ? (n.elev || 0) - (t.elev || 0) : 0;
      if (up < 1 || safeVoidScarTransition(t,n)) continue;
      const ex = tx + s / 2 + dx * s * .36, ey = ty + s / 2 + dy * s * .36;
      if (up === 1) { ctx.strokeStyle = "rgba(130,232,255,.85)"; ctx.lineWidth = Math.max(1.5, s * .05); ctx.beginPath(); ctx.moveTo(ex - s * .1 - dy * 0, ey + s * .06); ctx.lineTo(ex, ey - s * .06); ctx.lineTo(ex + s * .1, ey + s * .06); ctx.stroke(); }
      else { ctx.strokeStyle = "rgba(255,95,80,.85)"; ctx.lineWidth = Math.max(1.5, s * .05); ctx.beginPath(); ctx.moveTo(ex - s * .08, ey - s * .08); ctx.lineTo(ex + s * .08, ey + s * .08); ctx.moveTo(ex + s * .08, ey - s * .08); ctx.lineTo(ex - s * .08, ey + s * .08); ctx.stroke(); }
    }
    if (t.slope && Math.hypot(x - px, y - py) <= 6) { // chevrons point uphill
      const up = [[1, 0], [-1, 0], [0, 1], [0, -1]].find(([dx, dy]) => { const n = at(x + dx, y + dy); return n && !n.blocked && (n.elev || 0) > (t.elev || 0) - (t.slope ? 0 : 1) && (n.elev || 0) >= (t.elev || 0); }) || [0, -1];
      if(safeVoidScarTransition(t,at(x+up[0],y+up[1])))continue;
      ctx.strokeStyle = "rgba(255,244,214,.65)"; ctx.lineWidth = Math.max(1.5, s * .05); ctx.beginPath();
      const cx = tx + s / 2, cy = ty + s / 2, ux = up[0] * s * .18, uy = up[1] * s * .18, vx = -up[1] * s * .16, vy = up[0] * s * .16;
      ctx.moveTo(cx - ux + vx, cy - uy + vy); ctx.lineTo(cx + ux, cy + uy); ctx.lineTo(cx - ux - vx, cy - uy - vy); ctx.stroke();
    }
  }
  if (hint && now < hint.until && !hintSafe) {
    const t = at(hint.x, hint.y), lift = t ? Math.max(0, (t.elev || 0)) * LIFT_PER_LEVEL * tileLiftScale(t) * s : 0, cx = hint.x * s + s / 2, cy = hint.y * s - lift + s / 2;
    if (hint.kind === "brink") return edgePrompt(ctx, hint, s, lift, pulse);
    ctx.fillStyle = hint.kind === "climb" ? `rgba(120,230,255,${pulse})` : `rgba(255,120,80,${pulse})`;
    ctx.beginPath(); ctx.moveTo(cx, cy - s * .38); ctx.lineTo(cx + s * .22, cy - s * .08); ctx.lineTo(cx + s * .08, cy - s * .08); ctx.lineTo(cx + s * .08, cy + s * .2); ctx.lineTo(cx - s * .08, cy + s * .2); ctx.lineTo(cx - s * .08, cy - s * .08); ctx.lineTo(cx - s * .22, cy - s * .08); ctx.closePath(); ctx.fill();
    ctx.font = `bold ${Math.max(9, Math.round(s * .26))}px system-ui, sans-serif`; ctx.textAlign = "center"; ctx.fillStyle = "#ffffff"; ctx.strokeStyle = "#000000aa"; ctx.lineWidth = 3;
    const label = hint.kind === "climb" ? "JUMP" : "TOO HIGH"; ctx.strokeText(label, cx, cy - s * .48); ctx.fillText(label, cx, cy - s * .48);
  }
}


// A recording context: every call and every style assignment, in order.
function recorder() {
  const log: any[] = [];
  const ctx: any = new Proxy({}, { get: (_o, k) => (...a: any[]) => { log.push([k, ...a]); }, set: (_o, k, v) => { log.push(['=' + String(k), v]); return true; } });
  return { ctx, log };
}
function randomMap(R: () => number, w: number, h: number) {
  const kinds = ['grass', 'stone', 'void', 'sealedGate', 'sand'], tiles: any[] = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) tiles.push({ x, y, kind: kinds[Math.floor(R() * kinds.length)], landscape: 'plains', elev: Math.floor(R() * 7) - (R() < .1 ? 1 : 0), slope: R() < .18,
    blocked: R() < .07, canopy: R() < .03, voidScar: R() < .08, pit: R() < .03, roofLift: R() < .05 ? 1.6 : undefined, ...(R() < .3 ? {} : { elev: Math.floor(R() * 3) }) });
  return { landscape: R() < .95, tiles };
}

test('the ledge and slope cues draw exactly what they drew before, call for call, on any ground', () => {
  const R = rng(1374); let calls = 0;
  for (let k = 0; k < 500; k++) {
    const w = 8 + Math.floor(R() * 20), h = 8 + Math.floor(R() * 20), map = randomMap(R, w, h), player = { x: R() * w - .5, y: R() * h - .75 }, s = [16, 24, 32, 37.5][k % 4], now = 1000 + R() * 1e6;
    const hint = R() < .3 ? { kind: R() < .5 ? 'climb' : 'tooHigh', x: Math.floor(R() * w), y: Math.floor(R() * h), until: now + (R() < .8 ? 500 : -1) } : null;
    const seen = R() < .2 ? (x: number, y: number) => (x + y) % 3 !== 0 : undefined;
    const a = recorder(), b = recorder();
    drawTraversalCues(a.ctx, map, w, player, s, now, hint, seen);
    oldTraversalCues(b.ctx, map, w, player, s, now, hint, seen);
    assert.equal(a.log.length, b.log.length, `map ${k}: as many calls`);
    for (let i = 0; i < a.log.length; i++) assert.deepEqual(a.log[i], b.log[i], `map ${k}, call ${i}`);
    calls += a.log.length;
  }
  assert.ok(calls > 20000, `cues drawn (${calls} calls)`);
});

test('allocation budget: the cues over a hilly 24 x 24 ground allocate almost nothing a frame (were about 118 KB)', () => {
  const code = `import v8 from 'node:v8'; const L = await import(${JSON.stringify(new URL('../src/landscape-render.ts', import.meta.url).href)});
    let a = 7; const R = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const w = 24, h = 24, tiles = []; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) tiles.push({ x, y, kind: 'grass', landscape: 'plains', elev: Math.floor(R() * 6), slope: R() < .15, blocked: R() < .05 });
    const map = { landscape: true, tiles }, player = { x: 11.5, y: 11.25 }, NO = () => {}, vis = () => true;
    const ctx = { fillStyle: '', strokeStyle: '', lineWidth: 1, font: '', textAlign: '', fillRect: NO, beginPath: NO, moveTo: NO, lineTo: NO, stroke: NO, fill: NO, closePath: NO, strokeText: NO, fillText: NO };
    for (let i = 0; i < 400; i++) L.drawTraversalCues(ctx, map, w, player, 32, 1000 + i * 16, null, vis);
    const runs = []; for (let r = 0; r < 7; r++) { const a0 = v8.getHeapStatistics().used_heap_size; for (let i = 0; i < 60; i++) L.drawTraversalCues(ctx, map, w, player, 32, 1000 + i * 16, null, vis); runs.push((v8.getHeapStatistics().used_heap_size - a0) / 60); }
    runs.sort((x, y) => x - y); console.log(JSON.stringify({ bytes: runs[3] }));`;
  const r = JSON.parse(execFileSync(process.execPath, ['--min-semi-space-size=128', '--max-semi-space-size=128', '--no-concurrent-recompilation', '--input-type=module', '-e', code], { encoding: 'utf8' }).trim().split('\n').pop()!);
  // before: about 118,000 bytes a call on this ground (r1374); after: a few hundred (the one closure and two colour strings)
  assert.ok(r.bytes < 4000, `drawTraversalCues: ${r.bytes} bytes a call`);
});

test('the cue loop builds no edge list, colour per edge, iterator or slope closure', () => {
  const text = readFileSync(new URL('../src/landscape-render.ts', import.meta.url), 'utf8'), i = text.indexOf('export function drawTraversalCues('), body = text.slice(i, text.indexOf('\n}\n', i));
  assert.ok(i > 0);
  assert.doesNotMatch(body, /for \(const \[/, 'no destructuring for-of');
  assert.doesNotMatch(body, /\.find\(|Math\.hypot\(/, 'no slope list or closure; squared whole-tile distances');
  assert.doesNotMatch(body, /\[\[0, 1, "s"\]/, 'the edges are a module table');
});
