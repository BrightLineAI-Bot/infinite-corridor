// The Karst Jungle's tall towers (landscape version 33; Tim 2026-12-02: "taller towers... about 4x4... climbable from the ground by
// ordinary jumps... tiered tops... gaps that invite Aerial Step and Rift Step... lethal falls... some high liana bridges with rails and
// some without... don't take over the fenland... its own place... uneven, varied"). Towers of four or five tiles a side climbed by a
// switchback of one-level steps to a tiered mossy summit 12 to 25 levels up; liana bridges strung between them at height, about half
// railed; falls off the top kill under the game's own fall rule (4+ levels). Ground first seen at version 32 or older regenerates byte for byte.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game, footprintOpen } from '../src/game.ts';
import { generateRegion, sectionExits } from '../src/world.ts';
import { KARST_V33, REGIONS_V33, REGIONS, applyLandscape, applyDream, DREAM_VERSION, dreamsHere, sectionRegion, trappedTiles, coherenceCore, joinsCore, cohereSection, canStep, LETHAL_KINDS,
  fallDamage, LANDSCAPE_VERSION, DEEP_WATER, creatureRegions, COHERENCE, karstCell, karstOrdinaryReach, KARST_CROWN_CACHE } from '../src/landscape.ts';
import { ATLAS_TILE_COLORS } from '../src/atlas-colors.ts';
import { drawLandscapeTile, karstHidden, drawKarstBehind, KARST_SEE } from '../src/landscape-render.ts';
import { outdoorFloating } from '../src/close-view-outdoor.ts';
import { APERTURE_BANDS } from '../src/items.ts';
import { ALT_UNLOCK_TIER, learnRank, riftStepTo, riftReachOf, RIFT_AIM } from '../src/constellation.ts';

const SEED = 'KARST32', W = 32, idx = (x, y) => y * W + x, N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const make = (x, y, version = 33, opts = {}, seed = SEED) => { const m = generateRegion(seed, x, y); applyLandscape(m, seed, x, y, { version, ...opts }); return m; };
const walk = (t) => !!t && !t.blocked && !LETHAL_KINDS.has(t.kind);
const inside = (x, y) => x >= 0 && y >= 0 && x < W && y < W;
// the same fingerprint as the Karst Jungle's (version 32) test
const fp = (m) => createHash('sha1').update(JSON.stringify({ tiles: m.tiles, objects: m.objects, spawns: m.enemySpawns || null, canopy: m.canopy || null, mushrooms: m.mushrooms || null, weather: m.weather || null, landscape: m.landscape?.biome === 'dream' ? { ...m.landscape, version: 0 } : m.landscape || null })).digest('hex').slice(0, 16);
const pinned = (seed, x, y, v) => { const m = generateRegion(seed, x, y); applyLandscape(m, seed, x, y, { version: v, coherence: 1 }); applyDream(m, seed, x, y, DREAM_VERSION); cohereSection(m); return m; };
const visit = (seed, x, y, atlas = null) => { const s = freshSave(); s.seed = seed; if (atlas) s.atlas = atlas; const g = new Game(s, 0); g.rx = x; g.ry = y; g.loadArea('overworld'); return { g, s }; };
// the real movement rules: a jump climbs one level, any drop is allowed by canStep but a drop of four or more kills (fallDamage), the player's box fits
function solve(m, from, reverse = false) {
  const go = new Uint8Array(1024), q = [idx(from.x, from.y)]; go[q[0]] = 1;
  for (let h = 0; h < q.length; h++) { const i = q[h], x = i % W, y = (i - x) / W;
    for (const [dx, dy] of N4) { const nx = x + dx, ny = y + dy, j = idx(nx, ny); if (!inside(nx, ny) || go[j] || !walk(m.tiles[j])) continue;
      const [a, b] = reverse ? [j, i] : [i, j], ax = a % W, ay = (a - ax) / W, bx = b % W, by = (b - bx) / W;
      if (!canStep({ isPlayer: true, jumping: true }, m, W, ax, ay, bx, by)) continue; if (fallDamage((m.tiles[a].elev || 0) - (m.tiles[b].elev || 0), 100) === Infinity) continue;
      if (![.25, .5, .75].every((f) => footprintOpen(m, W, ax + (bx - ax) * f, ay + (by - ay) * f, true))) continue; go[j] = 1; q.push(j); } }
  return go;
}
// a tower's switchback: a chain over every tile from a level-1 step, each next one level up or a landing level with it (backtracking; 25 tiles at most)
const chain = (tiles, from) => { const path = [from], used = new Set(path); const go = (cur) => { if (path.length === tiles.length) return true;
  for (const q of tiles) if (!used.has(q) && Math.abs(q.x - cur.x) + Math.abs(q.y - cur.y) === 1 && (q.elev === cur.elev + 1 || q.elev === cur.elev)) { used.add(q); path.push(q); if (go(q)) return true; used.delete(q); path.pop(); } return false; };
  return go(from) ? path : null; };
const towersOf = (m) => { const by = new Map(); for (const t of m.tiles) if (t.karstTower) { const a = by.get(t.karstTower) || []; a.push(t); by.set(t.karstTower, a); } return [...by.values()]; };
let found = null;
const sections = () => found ||= (() => { const out = []; for (const seed of [SEED, 'AUDIT-A', 'LUNA25']) { let n = 0; for (let x = 48; x < 400 && n < 12; x += 3) for (let y = 48; y < 400 && n < 12; y += 5) { const r = sectionRegion(seed, x, y, 33); if (r.type !== 'karst' || r.hold < .5) continue; const m = make(x, y, 33, { coherence: 1 }, seed); if (!m.karst) continue; cohereSection(m); out.push({ seed, x, y, m }); n++; } } return out; })();

test('version 33: the Karst Jungle has a place of its own, uneven and patchy, out of four region types instead of half the far fenland; nothing near the Refuge', () => {
  assert.equal(LANDSCAPE_VERSION, 47); assert.equal(KARST_V33.version, 33); assert.equal(REGIONS_V33.to, 'karst');
  assert.deepEqual(Object.keys(REGIONS_V33.chance).sort(), ['alien', 'desert', 'lakes', 'swamp']); assert.ok(REGIONS_V33.minRing > REGIONS.heartland + REGIONS.fadeIn);
  const POOL = new Set(Object.keys(REGIONS_V33.chance));
  for (const seed of [SEED, 'AUDIT-A', 'WG-K1']) {
    let far = 0, k33 = 0, swamp = 0, fen32 = 0, fen33 = 0, changed = 0, from = new Set(); const S = 4, blocks = new Map(), grid = new Set();
    for (let x = -300; x <= 300; x += S) for (let y = -300; y <= 300; y += S) { const d = Math.hypot(x, y);
      const a = sectionRegion(seed, x, y, 31).type, b = sectionRegion(seed, x, y, 33).type, c = sectionRegion(seed, x, y, 32).type;
      if (d < 40) { assert.notEqual(b, 'karst', `${seed} ${x},${y}: karst jungle near the Refuge`); continue; } far++;
      if (b === 'karst') { k33++; grid.add(`${x / S},${y / S}`); from.add(a); assert.ok(POOL.has(a), `${seed} ${x},${y}: karst out of ${a}`); } else if (b !== a) changed++;
      if (a === 'swamp') { swamp++; if (c === 'karst') fen32++; if (b === 'karst') fen33++; }
      const k = `${Math.floor(x / 100)},${Math.floor(y / 100)}`, e = blocks.get(k) || [0, 0]; e[0]++; if (b === 'karst') e[1]++; blocks.set(k, e); }
    assert.equal(changed, 0, `${seed}: every other section keeps its version 31 type`);
    const share = k33 / far, shares = [...blocks.values()].map(([n, k]) => k / n);
    assert.ok(share > .015 && share < .06, `${seed}: ${(share * 100).toFixed(2)}% of far sections`);
    assert.ok(fen33 / swamp < .3 && fen32 / swamp > fen33 / swamp * 1.6, `${seed}: fenland turned ${(fen33 / swamp * 100).toFixed(1)}% (version 32: ${(fen32 / swamp * 100).toFixed(1)}%)`);
    assert.ok(from.size >= 3, `${seed}: out of ${[...from]}`);
    assert.ok(shares.filter((s) => s === 0).length >= 3 && Math.max(...shares) > share * 2.5, `${seed}: uneven (${shares.filter((s) => s === 0).length} empty blocks, max ${(Math.max(...shares) * 100).toFixed(1)}%)`);
    // expanses: 4-connected on the sample grid, some a section or two and some large
    const seen = new Set(), sizes = []; for (const k of grid) { if (seen.has(k)) continue; let n = 0; const q = [k]; seen.add(k); while (q.length) { const [cx, cy] = q.pop().split(',').map(Number); n++; for (const [dx, dy] of N4) { const kk = `${cx + dx},${cy + dy}`; if (grid.has(kk) && !seen.has(kk)) { seen.add(kk); q.push(kk); } } } sizes.push(n); }
    sizes.sort((a, b) => a - b); assert.ok(sizes[0] <= 2 && sizes[sizes.length - 1] >= 12, `${seed}: expanses ${sizes.slice(0, 3)} ... ${sizes.slice(-3)} (samples of ${S}x${S})`);
    console.log(`  ${seed}: ${(share * 100).toFixed(2)}% of far sections; fenland turned ${(fen33 / swamp * 100).toFixed(1)}% (v32 ${(fen32 / swamp * 100).toFixed(1)}%); ${sizes.length} expanses up to ${sizes[sizes.length - 1] * S * S} sections; ${shares.filter((s) => s === 0).length} of ${shares.length} blocks without`);
  }
});

// a tower's own design: its lattice cell (karstCell) and where its corner landed in the section
const designOf = (seed, rx, ry, tiles, v = 33) => { const x0 = Math.min(...tiles.map((t) => t.x)), y0 = Math.min(...tiles.map((t) => t.y)), CS = KARST_V33.tower.cell;
  return { x0, y0, c: karstCell(seed, Math.floor((rx * W + x0) / CS), Math.floor((ry * W + y0) / CS), v) }; }; // landscape 47: new ground rolls the forms with KARST_V47's shares (pass the ground's version)
const MOB = new Set(['lift', 'leap', 'chain']);

test('the towers: as designed, step for step; the switchbacks and the spirals climbed by one-level steps from a ground-level foot to a tiered mossy summit 12 to 25 levels up; the mobility towers broken only where their chain goes', () => {
  const T = KARST_V33.tower; let n = 0, tall = 0, maxTop = 0; const forms = {};
  for (const { seed, x, y, m } of sections()) for (const tiles of towersOf(m)) { n++;
    const { x0, y0, c } = designOf(seed, x, y, tiles), at = `${seed} ${x},${y} tower ${tiles[0].karstTower} (${c.form})`; forms[c.form] = (forms[c.form] || 0) + 1;
    assert.equal(c.kind, 'tower', at); assert.equal(tiles.length, c.path.length, `${at}: every step laid`);
    c.path.forEach(([px, py], k) => { const t = m.tiles[idx(x0 + px, y0 + py)]; assert.equal(t.karstTower, tiles[0].karstTower, `${at}: step ${k}`); assert.equal(t.elev, c.levels[k], `${at}: step ${k} at level ${c.levels[k]}`); });
    const xs = tiles.map((t) => t.x), ys = tiles.map((t) => t.y), w = Math.max(...xs) - x0 + 1, d = Math.max(...ys) - y0 + 1;
    if (c.form === 'leap' || c.form === 'chain') { assert.ok(w === T.leap.strip * 2 + T.leap.gap && T.leap.depths.includes(d) && tiles.length === T.leap.strip * 2 * d, `${at}: two strips ${w}x${d}`);
      for (let gx = x0 + T.leap.strip; gx < x0 + T.leap.strip + T.leap.gap; gx++) for (let gy = y0; gy < y0 + d; gy++) assert.ok(!m.tiles[idx(gx, gy)].karstTower && !m.tiles[idx(gx, gy)].karstSpan, `${at}: the gap ${gx},${gy}`); }
    else assert.ok([4, 5].includes(w) && [4, 5].includes(d) && tiles.length === w * d, `${at}: ${w}x${d}, ${tiles.length} tiles`);
    assert.ok(x0 >= 1 && y0 >= 1 && Math.max(...xs) <= 30 && Math.max(...ys) <= 30, `${at}: off the border`);
    const top = Math.max(...tiles.map((t) => t.elev)); maxTop = Math.max(maxTop, top); if (top >= 20) tall++;
    assert.ok(top >= T.minTop && top <= KARST_V33.maxLevel, `${at}: top ${top}`); assert.equal(c.levels[c.levels.length - 1], top, `${at}: the path ends on the summit`);
    assert.equal(tiles.filter((t) => t.elev === top).length, 1, `${at}: one summit tile`);
    // the foot: the first step is level 1 with open ground beside it
    const foot = m.tiles[idx(x0 + c.path[0][0], y0 + c.path[0][1])]; assert.equal(foot.elev, 1, `${at}: the foot`);
    assert.ok(N4.some(([dx, dy]) => { const q = m.tiles[idx(foot.x + dx, foot.y + dy)]; return !q.karstTower && walk(q) && !(q.elev || 0); }), `${at}: the foot on the floor`);
    // each step from the last: beside it one level up or level (a landing); a mobility tower's own breaks: a two-level step beside it, or a gap of `leap.gap` tiles to a level one up
    let landings = 0; for (let k = 1; k < c.path.length; k++) { const [ax, ay] = c.path[k - 1], [bx, by] = c.path[k], dist = Math.abs(bx - ax) + Math.abs(by - ay), rise = c.levels[k] - c.levels[k - 1];
      if (c.jumps.includes(k)) { assert.ok(MOB.has(c.form), `${at}: a break in a ${c.form}`);
        assert.ok((dist === 1 && rise === T.lift.rise && c.form !== 'leap') || (dist === T.leap.gap + 1 && ay === by && rise === 1 && c.form !== 'lift'), `${at}: break ${k}: ${dist} tiles, +${rise}`); }
      else { assert.equal(dist, 1, `${at}: step ${k} beside the last`); assert.ok(rise === 0 || rise === 1, `${at}: step ${k} +${rise}`); if (!rise) landings++; } }
    if (MOB.has(c.form)) { assert.ok(c.jumps.length >= 1 && c.mob, `${at}: the chain's breaks`); assert.ok(landings === 0 || c.path.length + c.jumps.length > KARST_V33.maxLevel, `${at}: ${landings} landings only where it would stand too tall`); }
    else { assert.equal(c.jumps.length, 0); assert.ok(landings <= tiles.length - T.minTop, `${at}: ${landings} landings`);
      const levels = new Set(tiles.map((t) => t.elev)); for (let L = 1; L <= top; L++) assert.ok(levels.has(L), `${at}: level ${L} is a step`);
      const path = chain(tiles, foot); assert.ok(path && path[path.length - 1].elev === top, `${at}: one path over every tile to the summit`); }
    for (const t of tiles) assert.equal(t.kind, t.elev > top - T.mossTiers ? 'karstMoss' : 'karstStone', `${at}: moss on the top tiers`);
    // Standard View: a switchback never hides a step behind a taller one of its own (its south neighbour stands no more than a level above it; a taller tower to the south may); a spiral's back is hidden behind its core
    const hidden = tiles.filter((t) => karstHidden(m.tiles, W, t)).length;
    if (c.form === 'rows' || c.form === 'cols') { for (const t of tiles) { const s = m.tiles[idx(t.x, t.y + 1)]; if (s.karstTower === t.karstTower) assert.ok(s.elev <= t.elev + 1, `${at}: ${t.x},${t.y} hidden behind ${s.elev}`); } }
    if (c.form === 'spiral') assert.ok(hidden >= 2, `${at}: the spiral's back (${hidden} tiles) behind its core`);
    for (let L = top - 3; L <= top; L++) assert.ok(tiles.some((t) => t.elev === L && t.kind === 'karstMoss'), `${at}: tier ${L}`);
  }
  console.log(`  ${n} towers in ${sections().length} sections (${Object.entries(forms).map(([k, v]) => `${v} ${k}`).join(', ')}); ${tall} with a summit 20 or more levels up; the highest ${maxTop}`);
  assert.ok(n >= 60, `${n} towers`); assert.ok(tall >= 10, `${tall} tall towers`); assert.ok(maxTop >= 23, `highest ${maxTop}`);
  // the three kinds mixed: switchbacks, spirals and every mobility form
  assert.ok(forms.rows + forms.cols >= 30 && forms.spiral >= 20 && forms.lift >= 4 && forms.leap >= 2 && forms.chain >= 2, JSON.stringify(forms));
});

test('the falls kill: every summit stands four or more levels over open ground beside the tower; under the game\'s fall rule a step off is lethal', () => {
  let summits = 0, edges = 0;
  for (const { m } of sections()) for (const tiles of towersOf(m)) { const top = tiles.reduce((a, b) => (b.elev > a.elev ? b : a)); summits++;
    assert.equal(fallDamage(top.elev, 100), Infinity, `summit ${top.elev}`);
    for (const t of tiles) for (const [dx, dy] of N4) { const q = m.tiles[idx(t.x + dx, t.y + dy)]; if (q.karstTower || q.karstSpan || !walk(q)) continue; if (t.elev - (q.elev || 0) >= 4 && canStep({ isPlayer: true }, m, W, t.x, t.y, q.x, q.y)) edges++; } }
  assert.ok(summits >= 60 && edges >= summits * 4, `${summits} summits, ${edges} lethal edges`);
  assert.equal(fallDamage(3, 100) < 100, true, 'three levels hurt but do not kill (the rule is the game\'s, unchanged)');
});

test('the bridges: liana spans at height between towers, about half with rails; a railed span keeps the walker on it, an open one lets them fall', () => {
  let bridges = 0, railed = 0, open = 0, sideOpen = 0, sideRailed = 0;
  for (const { seed, x, y, m } of sections()) { const spans = m.tiles.filter((t) => t.karstSpan); bridges += m.karstBridges || 0; railed += m.karstRails || 0;
    for (const t of spans) { const at = `${seed} ${x},${y} ${t.x},${t.y}`; assert.equal(t.kind, 'lianaSkyBridge'); assert.ok(t.elev >= KARST_V33.bridge.minLevel - 1 && !t.blocked, at); assert.ok(outdoorFloating(t), `${at}: floats in Close View`);
      const along = t.bridgeAxis === 'x' ? [[1, 0], [-1, 0]] : [[0, 1], [0, -1]], across = t.bridgeAxis === 'x' ? [[0, 1], [0, -1]] : [[1, 0], [-1, 0]];
      for (const [dx, dy] of along) { const q = m.tiles[idx(t.x + dx, t.y + dy)]; assert.ok(q.karstSpan || q.karstTower, `${at}: joined along its axis`); assert.ok(Math.abs((q.elev || 0) - t.elev) <= 1, `${at}: a step along it`); }
      for (const [dx, dy] of across) { const q = m.tiles[idx(t.x + dx, t.y + dy)]; if (q.karstSpan || q.karstTower || !walk(q)) continue; const can = canStep({ isPlayer: true }, m, W, t.x, t.y, q.x, q.y);
        if (t.karstRail) { assert.equal(can, false, `${at}: the rail holds`); sideRailed++; } else { assert.equal(can, true, `${at}: no rail`); assert.equal(fallDamage(t.elev - (q.elev || 0), 100), Infinity, `${at}: a lethal drop`); sideOpen++; } } }
    open += (m.karstBridges || 0) - (m.karstRails || 0); }
  console.log(`  ${bridges} bridges, ${railed} railed, ${open} open; ${sideRailed} railed sides, ${sideOpen} open sides`);
  assert.ok(bridges >= 6 && railed >= 2 && open >= 3, `${bridges} bridges, ${railed} railed`); // fewer than the switchbacks alone strung (25 here): a mobility tower takes no bridge assert.ok(sideOpen > 0 && sideRailed > 0);
});

test('leaps: towers stand two to four tiles apart, face to face at height, for an Aerial Step or a Rift Step across', () => {
  let leaps = 0; for (const { m } of sections()) { const seen = new Set();
    for (const t of m.tiles) { if (!t.karstTower || t.elev < 4) continue;
      for (const [dx, dy] of [[1, 0], [0, 1]]) { let k = 1, q; while (inside(t.x + dx * k, t.y + dy * k) && !(q = m.tiles[idx(t.x + dx * k, t.y + dy * k)]).karstTower && !q.karstSpan && k <= 5) k++;
        const gap = k - 1; if (!q || !q.karstTower || q.karstTower === t.karstTower || gap < 2 || gap > 4 || q.elev < 4) continue; const key = `${Math.min(t.karstTower, q.karstTower)}:${Math.max(t.karstTower, q.karstTower)}`; if (!seen.has(key)) { seen.add(key); leaps++; } } } }
  console.log(`  ${leaps} tower pairs face each other across a two-to-four-tile gap at height`);
  assert.ok(leaps >= 15, `${leaps}`);
});

test('traversable (solver): no trap; every exit, the summit cache and every summit but a mobility tower\'s joins the plaza both ways; the towers and the bridges cut nothing off', () => {
  let exits = 0, summits = 0, caches = 0;
  for (const { seed, x, y, m } of sections()) {
    assert.equal(trappedTiles(m, W, W, { x: 16, y: 16 }, true).length, 0, `${seed} ${x},${y}: a trap`);
    const core = coherenceCore(m), ex = sectionExits(seed, x, y), go = solve(m, { x: 16, y: 16 }), back = solve(m, { x: 16, y: 16 }, true);
    for (const [ex_, ey] of [[ex.north, 0], [ex.south, 31], [0, ex.west], [31, ex.east]]) { const t = m.tiles[idx(ex_, ey)]; if (!walk(t)) continue; assert.ok(joinsCore(m, { x: ex_, y: ey }, core), `${seed} ${x},${y}: exit ${ex_},${ey}`); assert.ok(go[idx(ex_, ey)] && back[idx(ex_, ey)], `${seed} ${x},${y}: exit ${ex_},${ey} and back`); exits++; }
    for (const o of m.objects.filter((q) => String(q.id).startsWith('karst-cache'))) { assert.ok(go[idx(o.x, o.y)] && back[idx(o.x, o.y)], `${seed} ${x},${y}: to the cache and back`); assert.ok(m.tiles[idx(o.x, o.y)].elev >= KARST_V33.tower.minTop, 'on a summit'); caches++; }
    for (const tiles of towersOf(m)) { const top = tiles.reduce((a, b) => (b.elev > a.elev ? b : a));
      if (designOf(seed, x, y, tiles).c.mob) { assert.ok(!go[idx(top.x, top.y)], `${seed} ${x},${y}: a mobility summit ${top.x},${top.y} walked to`); continue; } // (its own test: its chain)
      assert.ok(go[idx(top.x, top.y)] && back[idx(top.x, top.y)], `${seed} ${x},${y}: summit ${top.x},${top.y} and back`); summits++; }
    // the same ground without the towers and the bridges reaches no more than it does with them
    const plain = structuredClone(m); for (const t of plain.tiles) if (t.karstTower || t.karstSpan) { t.elev = 0; t.kind = 'rainLoam'; delete t.karstRail; }
    const pg = solve(plain, { x: 16, y: 16 }), pb = solve(plain, { x: 16, y: 16 }, true); for (let i = 0; i < 1024; i++) if (pg[i] && pb[i] && walk(m.tiles[i]) && !m.tiles[i].karstTower && !m.tiles[i].karstSpan) assert.ok(go[i] && back[i], `${seed} ${x},${y}: ${i % 32},${i >> 5} cut off by a tower`);
  }
  console.log(`  ${exits} exits, ${summits} summits, ${caches} caches reached both ways`);
  assert.ok(exits >= 80 && summits >= 60 && caches >= 8, `${exits} exits, ${summits} summits, ${caches} caches`);
});

// A move set's reach over the tiles, under the real rules (canStep, the player's box, never a lethal drop), plus what the set adds:
// a Rift Step of up to `rift` tiles (an aimed one rises RIFT_AIM.rise levels to the tile beside her, RIFT_AIM.longStepRise farther:
// constellation.ts), Aerial Step (held in the air across up to five open tiles, then a jump from the held air one level up: measured in
// the game, the in-game test below). Every landing is short of a lethal fall.
function reachWith(m, from, { rift = 0, aerial = false } = {}) {
  const go = solve(m, from), q = []; for (let i = 0; i < 1024; i++) if (go[i]) q.push(i);
  const far = Math.max(rift, aerial ? 6 : 0);
  for (let h = 0; h < q.length; h++) { const i = q[h], x = i % W, y = (i - x) / W, L = m.tiles[i].elev || 0; const next = [];
    for (const [dx, dy] of N4) for (let n = 1; n <= far; n++) { const nx = x + dx * n, ny = y + dy * n; if (!inside(nx, ny)) break; const j = idx(nx, ny), t = m.tiles[j]; if (go[j] || !walk(t)) continue;
      const rise = (t.elev || 0) - L; if (fallDamage(-rise, 100) === Infinity) continue;
      if ((n <= rift && rise <= (n === 1 ? RIFT_AIM.rise : RIFT_AIM.longStepRise)) || (aerial && n >= 2 && rise <= 1)) next.push(j); }
    for (const j of next) { if (go[j]) continue; const more = solve(m, { x: j % W, y: (j - j % W) / W }); for (let k = 0; k < 1024; k++) if (more[k] && !go[k]) { go[k] = 1; q.push(k); } } }
  return go;
}
const mobTowers = () => { const out = []; for (const { seed, x, y, m } of sections()) for (const tiles of towersOf(m)) { const d = designOf(seed, x, y, tiles); if (d.c.mob) out.push({ seed, x, y, m, tiles, ...d, top: tiles.reduce((a, b) => (b.elev > a.elev ? b : a)) }); } return out; };
// what each kind is built round: the move sets that climb it (the Rift Step's reach by rank: constellation.ts riftReachOf, 2 + rank)
const CHAINS = { lift: [{ rift: 3 }], leap: [{ aerial: true }, { rift: 4 }], chain: [{ rift: 4 }, { rift: 3, aerial: true }] };

test('mobility towers: no walk or ordinary running jump reaches the summit; the chain each is built round climbs it and comes back down (solver), and most hold a cache on top', () => {
  const plaza = { x: 16, y: 16 }; let n = 0, crowns = 0; const by = {}, sets = {};
  for (const { seed, x, y, m, c, top, tiles } of mobTowers()) { n++; by[c.form] = (by[c.form] || 0) + 1; const at = `${seed} ${x},${y} ${c.form} tower ${tiles[0].karstTower}`, S = idx(top.x, top.y);
    assert.ok(!solve(m, plaza)[S], `${at}: walked to`); assert.ok(!karstOrdinaryReach(m, plaza, true)[S], `${at}: an ordinary running jump reaches it`);
    for (const set of CHAINS[c.form]) { const key = `${c.form} ${JSON.stringify(set)}`; assert.ok(reachWith(m, plaza, set)[S], `${at}: ${key} climbs it`); assert.ok(reachWith(m, { x: top.x, y: top.y }, set)[idx(16, 16)], `${at}: ${key} comes back`); sets[key] = (sets[key] || 0) + 1; }
    // the falls stay lethal: off the summit is four or more levels to the floor
    assert.equal(fallDamage(top.elev, 100), Infinity, `${at}: a lethal fall`);
    const cache = m.objects.find((o) => String(o.id).startsWith(KARST_CROWN_CACHE) && o.x === top.x && o.y === top.y);
    if (cache) { crowns++; assert.equal(cache.kind, 'chest'); assert.equal(cache.name, KARST_V33.cache.crownName); } }
  // every crown cache stands on a mobility tower's summit
  for (const { m } of sections()) for (const o of m.objects.filter((q) => String(q.id).startsWith(KARST_CROWN_CACHE))) { const t = m.tiles[idx(o.x, o.y)]; assert.ok(t.karstTower && t.elev >= KARST_V33.tower.minTop, `${o.id}`); }
  console.log(`  ${n} mobility towers (${Object.entries(by).map(([k, v]) => `${v} ${k}`).join(', ')}), ${crowns} with a crown cache; climbed by ${Object.entries(sets).map(([k, v]) => `${k}: ${v}`).join('; ')}`);
  assert.ok(n >= 15 && by.lift >= 4 && by.leap >= 2 && by.chain >= 2, JSON.stringify(by)); assert.ok(crowns >= n * .5, `${crowns} crown caches`);
  // a mobility tower stands `tower.clear` tiles from any other, and no bridge is strung to it
  for (const { m, tiles } of mobTowers()) for (const t of tiles) for (let dy = -KARST_V33.tower.clear + 1; dy < KARST_V33.tower.clear; dy++) for (let dx = -KARST_V33.tower.clear + 1; dx < KARST_V33.tower.clear; dx++) {
    if (!inside(t.x + dx, t.y + dy)) continue; const q = m.tiles[idx(t.x + dx, t.y + dy)]; assert.ok(!q.karstSpan && (!q.karstTower || q.karstTower === t.karstTower), `${t.x},${t.y}: another tower or a bridge beside a mobility tower`); }
});

test('Standard View: on the hidden back of a spiral the tower tiles round the Wayfarer are painted again over its core (a bounded few); nowhere else', () => {
  const ctx = { fillStyle: '', fillRect() {} }; let spirals = 0, max = 0;
  for (const { seed, x, y, m } of sections()) for (const tiles of towersOf(m)) { if (designOf(seed, x, y, tiles).c.form !== 'spiral') continue; spirals++;
    for (const t of tiles) { const drawn = []; const n = drawKarstBehind(ctx, m.tiles, W, 32, t.x, t.y, (q) => drawn.push(q)); assert.equal(n, drawn.length);
      if (!karstHidden(m.tiles, W, t)) { assert.equal(n, 0, `${t.x},${t.y}: in plain sight, nothing redrawn`); continue; }
      max = Math.max(max, n); assert.ok(drawn.includes(t), 'her own step'); assert.ok(n <= (KARST_SEE.across * 2 + 1) * (KARST_SEE.back + KARST_SEE.ahead + 1));
      for (const q of drawn) { assert.equal(q.karstTower, t.karstTower, 'only her own tower'); assert.ok(Math.abs(q.x - t.x) <= KARST_SEE.across && q.y - t.y <= KARST_SEE.ahead && t.y - q.y <= KARST_SEE.back); } } }
  const { m } = sections()[0], floor = m.tiles.find((t) => !t.karstTower && walk(t)); assert.equal(drawKarstBehind(ctx, m.tiles, W, 32, floor.x, floor.y, () => assert.fail('drawn')), 0);
  console.log(`  ${spirals} spirals; at most ${max} tiles painted again round her`); assert.ok(spirals >= 20 && max >= 2);
});

test('in the game: each mobility tower climbed by its chain (an aimed Rift Step up a two-level break, Aerial Step across the gap and a jump onto the crown, a rank-2 Rift Step across it), and not by walking', () => {
  const inp = (x, y, jump = false) => ({ state: { x, y }, consume: (k) => k === 'jump' && jump, held: () => false });
  const skilled = (seed, x, y, rift) => { const s = freshSave(); s.seed = seed; s.maxHp = 100; s.perception.aperture = Math.max(3255, APERTURE_BANDS[ALT_UNLOCK_TIER].threshold);
    s.magicSkills.learned = { quickening: 3, 'aerial-step': 1 }; s.constellation.mods['light-feet'] = true; s.constellation.caps.motion = 'aerial-step'; for (let i = 0; i < rift; i++) learnRank(s, 'rift');
    s.atlas = { [`${x},${y}`]: { landscapeVersion: 46 } }; // landscape 47 rolls the karst's forms anew (KARST_V47): the towers of sections() are 46's and older
    const g = new Game(s, 0); g.rx = x; g.ry = y; g.loadArea('overworld'); g.enemies = []; g.map.enemySpawns = []; g.player.hp = g.player.maxHp = 100; return g; };
  const done = new Set();
  for (const [form, how, rank] of [['lift', 'rift', 1], ['leap', 'aerial', 0], ['chain', 'rift', 2]]) {
    const T = mobTowers().find((q) => q.c.form === form && !q.m.hamlet); assert.ok(T, form); const g = skilled(T.seed, T.x, T.y, rank), p = g.player, d0 = g.save.worldFlags?.deaths || 0;
    assert.equal(riftReachOf(g.save), rank ? 2 + rank : 0); const at = `${T.seed} ${T.x},${T.y} ${form}`;
    const tiles = towersOf(g.map).find((q) => q.some((t) => t.karstTower === T.tiles[0].karstTower && t.x === T.tiles[0].x && t.y === T.tiles[0].y)); assert.ok(tiles, `${at}: the same tower in the game`);
    const steps = T.c.path.map(([px, py]) => g.map.tiles[idx(T.x0 + px, T.y0 + py)]), foot = N4.map(([dx, dy]) => g.map.tiles[idx(steps[0].x + dx, steps[0].y + dy)]).find((t) => !t.karstTower && walk(t) && !t.elev);
    p.x = foot.x; p.y = foot.y; let t = 5000; const tick = (dx = 0, dy = 0, jump = false) => { g.lastUpdateNow = t; g.update(.05, inp(dx, dy, jump), t); t += 50; g.enemies = []; p.hp = p.maxHp; };
    const on = (st) => Math.round(p.x) === st.x && Math.round(p.y) === st.y && Math.abs(g.playerLevel() - st.elev) < .3 && t - 50 >= (g.jumpUntil || 0);
    for (let k = 0; k < steps.length; k++) { const st = steps[k], prev = steps[k - 1];
      if (T.c.jumps.includes(k)) {
        if (how === 'aerial' && Math.abs(st.x - prev.x) > 1) { const sx = Math.sign(st.x - prev.x); for (let i = 0; i < 4; i++) tick(); assert.ok(g.activateApertureSkill('aerial-step'), `${at}: Aerial Step`);
          for (let i = 0; i < 80 && Math.abs(st.x - p.x) > 1.2; i++) tick(sx, 0); tick(sx, 0, true); for (let i = 0; i < 30 && !on(st); i++) tick(Math.abs(st.x - p.x) > .08 ? Math.sign(st.x - p.x) : 0, Math.abs(st.y - p.y) > .08 ? Math.sign(st.y - p.y) : 0); }
        else if (how === 'aerial') { assert.fail(`${at}: no aerial chain up a two-level break`); }
        else { let ok = false; for (let i = 0; i < 80 && !ok; i++) { g.lastUpdateNow = t; ok = riftStepTo(g, t, { x: st.x + .5 - .4 * Math.sign(st.x - prev.x), y: st.y + .75 }); /* aimed at the near side of the step, as a player taps it */ if (!ok) tick(); } assert.ok(ok, `${at}: the Rift Step to step ${k} ${st.x},${st.y} from ${p.x.toFixed(2)},${p.y.toFixed(2)} (${g.message})`); }
        for (let i = 0; i < 60 && !on(st); i++) tick(); assert.ok(on(st), `${at}: landed on step ${k} level ${st.elev} (at ${p.x.toFixed(2)},${p.y.toFixed(2)} level ${g.playerLevel()})`); continue; }
      let ok = on(st); for (let i = 0; i < 160 && !ok; i++) { const dx = st.x - p.x, dy = st.y - p.y; tick(Math.abs(dx) > .08 ? Math.sign(dx) : 0, Math.abs(dy) > .08 ? Math.sign(dy) : 0, i % 3 === 0); ok = on(st); }
      assert.ok(ok, `${at}: stuck below step ${st.x},${st.y} level ${st.elev} (at ${p.x.toFixed(2)},${p.y.toFixed(2)} level ${g.playerLevel()})`); }
    assert.equal(Math.round(g.playerLevel()), T.top.elev, `${at}: on the summit`); assert.equal(g.save.worldFlags?.deaths || 0, d0, `${at}: alive`); done.add(form);
    console.log(`  ${at}: climbed ${steps.length} steps to level ${T.top.elev} with ${how}${rank ? ` (Rift Step rank ${rank}, reach ${2 + rank})` : ''}`);
  }
  assert.equal(done.size, 3);
  // and without it: from the leap's stair top a plain running jump at the crown falls short (to the floor, a lethal fall)
  { const T = mobTowers().find((q) => q.c.form === 'leap' && !q.m.hamlet), g = skilled(T.seed, T.x, T.y, 0), p = g.player, d0 = g.save.worldFlags?.deaths || 0, k = T.c.jumps[0];
    const [ax, ay] = T.c.path[k - 1], [bx] = T.c.path[k], sx = Math.sign(bx - ax), crown = T.c.levels[k]; p.x = T.x0 + ax; p.y = T.y0 + ay; let t = 5000, best = 0;
    const tick = (dx = 0, jump = false) => { g.lastUpdateNow = t; g.update(.05, inp(dx, 0, jump), t); t += 50; g.enemies = []; };
    for (let i = 0; i < 4; i++) tick(); for (let i = 0; i < 20 && Math.abs(p.x - (T.x0 + ax)) < .3; i++) tick(sx); tick(sx, true);
    for (let i = 0; i < 80; i++) { tick(sx); if (Math.round(p.x) === T.x0 + bx && Math.abs(g.playerLevel() - crown) < .3) best = 1; }
    assert.equal(best, 0, 'a plain jump lands on the crown'); assert.ok((g.save.worldFlags?.deaths || 0) > d0, 'falling short of the crown kills');
    console.log(`  a plain running jump at the leap's crown (${T.c.leap ?? KARST_V33.tower.leap.gap} tiles across) falls short and kills`); }
});

test('in the game: a tower climbed from the ground by ordinary jumps, one step at a time, to the summit; a step off the summit is a lethal fall', () => {
  const inp = (x, y, jump = false) => ({ state: { x, y }, consume: (k) => k === 'jump' && jump, held: () => false });
  let climbed = 0;
  for (const { seed, x, y } of sections()) { if (climbed >= 2) break;
    const { g } = visit(seed, x, y); if (!g.map.karstTowers || g.map.hamlet) continue; g.enemies = []; g.map.enemySpawns = [];
    const tiles = towersOf(g.map).filter((q) => !designOf(seed, x, y, q, LANDSCAPE_VERSION).c.mob).sort((a, b) => b.length - a.length)[0], path /* landscape 47: a mobility tower is no walk */ = tiles.filter((t) => t.elev === 1).map((f) => chain(tiles, f)).find(Boolean);
    const top = path[path.length - 1]; assert.equal(top.elev, Math.max(...tiles.map((t) => t.elev)), 'the path runs to the summit');
    const foot = N4.map(([dx, dy]) => g.map.tiles[idx(path[0].x + dx, path[0].y + dy)]).find((t) => !t.karstTower && walk(t) && !t.elev); const p = g.player; p.x = foot.x; p.y = foot.y;
    let t = 5000;
    for (const st of path) { let at = false;
      for (let i = 0; i < 160 && !at; i++) { const dx = st.x - p.x, dy = st.y - p.y; g.lastUpdateNow = t; g.update(.05, inp(Math.abs(dx) > .08 ? Math.sign(dx) : 0, Math.abs(dy) > .08 ? Math.sign(dy) : 0, i % 3 === 0), t); t += 50; g.enemies = []; p.hp = p.maxHp;
        at = Math.round(p.x) === st.x && Math.round(p.y) === st.y && Math.abs(g.playerLevel() - st.elev) < .3 && t - 50 >= (g.jumpUntil || 0); }
      assert.ok(at, `${seed} ${x},${y}: stuck below step ${st.x},${st.y} level ${st.elev} (at ${p.x.toFixed(2)},${p.y.toFixed(2)} level ${g.playerLevel()})`); }
    assert.equal(Math.round(g.playerLevel()), top.elev, 'on the summit');
    const out = N4.find(([dx, dy]) => { const q = g.map.tiles[idx(top.x + dx, top.y + dy)]; return q && !q.karstTower && !q.karstSpan && walk(q); });
    if (!out) continue; const d0 = g.save.worldFlags?.deaths || 0; let dead = false;
    for (let i = 0; i < 120 && !dead; i++) { g.lastUpdateNow = t; g.update(.05, inp(out[0], out[1]), t); t += 50; g.enemies = []; dead = (g.save.worldFlags?.deaths || 0) > d0 || g.player.hp <= 0 || g._fatalFall === true; }
    assert.ok(dead, `${seed} ${x},${y}: a fall of ${top.elev} levels kills`); climbed++;
    console.log(`  ${seed} ${x},${y}: climbed ${path.length} steps to level ${top.elev}; stepping off killed`);
  }
  assert.equal(climbed, 2);
});

test('world coherence through the game on many seeds (WG-02, WG-08): every land exit reaches every other and the plaza, no creature on a pad it cannot leave; no tower where the Far Sleep dreams', () => {
  const step = (map, x, y, dx, dy) => { const nx = x + dx, ny = y + dy; if (!inside(nx, ny)) return false; const a = map.tiles[idx(x, y)], b = map.tiles[idx(nx, ny)];
    if (!walk(b) || !canStep({ isPlayer: true, jumping: true }, map, W, x, y, nx, ny)) return false; if ((a.elev || 0) - (b.elev || 0) >= 4 && !(a.slope || b.slope)) return false;
    return [.25, .5, .75].every((f) => footprintOpen(map, W, x + dx * f, y + dy * f, true)); };
  const reach = (map, x, y) => { const seen = new Uint8Array(1024), q = [idx(x, y)]; seen[q[0]] = 1; for (let h = 0; h < q.length; h++) { const i = q[h], cx = i % W, cy = (i - cx) / W; for (const [dx, dy] of N4) { const j = idx(cx + dx, cy + dy); if (!inside(cx + dx, cy + dy) || seen[j] || !step(map, cx, cy, dx, dy)) continue; seen[j] = 1; q.push(j); } } return seen; };
  let loaded = 0, creatures = 0, towers = 0, dreaming = 0;
  for (const seed of ['KARST32', 'WG-K1', 'WG-K2', 'WG-K3', 'WG-K4', 'WG-K5']) { let n = 0;
    for (let x = 49; x < 500 && n < 3; x += 7) for (let y = 51; y < 500 && n < 3; y += 9) { const r = sectionRegion(seed, x, y, 33); if (r.type !== 'karst' || r.hold < .5) continue;
      const { g, s } = visit(seed, x, y); if (!g.map.karst || g.map.tiles.some((t) => t.pentagon)) continue; assert.equal(s.atlas[`${x},${y}`].landscapeVersion, 47);
      if (dreamsHere(seed, x, y, DREAM_VERSION, 33)) { dreaming++; assert.ok(!g.map.tiles.some((t) => t.karstTower || t.karstSpan), `${seed} ${x},${y}: a tower under the dream`); continue; }
      n++; loaded++; towers += g.map.karstTowers || 0;
      const ex = g.map.exits, lands = [[ex.north, 0], [ex.south, 31], [0, ex.west], [31, ex.east]].filter(([ax, ay]) => walk(g.map.tiles[idx(ax, ay)]) && !DEEP_WATER.includes(g.map.tiles[idx(ax, ay)].kind));
      const hub = reach(g.map, 16, 16); for (const a of lands) { assert.ok(hub[idx(...a)], `${seed} ${x},${y}: exit ${a} from the plaza`); const rr = reach(g.map, ...a); for (const b of lands) assert.ok(rr[idx(...b)], `${seed} ${x},${y}: exit ${a} to exit ${b}`); }
      for (const o of g.map.objects.filter((q) => String(q.id).startsWith('karst-cache'))) assert.ok(hub[idx(o.x, o.y)], `${seed} ${x},${y}: the cache from the plaza`);
      for (const tiles of towersOf(g.map)) { const top = tiles.reduce((a, b) => (b.elev > a.elev ? b : a)); if (designOf(seed, x, y, tiles, LANDSCAPE_VERSION).c.mob) { assert.ok(!hub[idx(top.x, top.y)], `${seed} ${x},${y}: a mobility summit walked to`); continue; } assert.ok(hub[idx(top.x, top.y)] && reach(g.map, top.x, top.y)[idx(16, 16)], `${seed} ${x},${y}: summit ${top.x},${top.y} and back`); }
      const R = creatureRegions(g.map); for (const e of g.map.enemySpawns) { if (!/^pack-overworld/.test(e.id || '') && !e.settled) continue; creatures++; assert.ok(R.at(e.x, e.y) >= COHERENCE.creatureRegion, `${seed} ${x},${y}: ${e.id || e.kind} has ${R.at(e.x, e.y)} tiles`); } } }
  // a seam of the Far Sleep through the jungle (KARST32 54,73): applyDream paves it flat, so no tower is laid to leave its flags on the marble
  assert.equal(sectionRegion(SEED, 54, 73, 33).type, 'karst'); assert.ok(dreamsHere(SEED, 54, 73, DREAM_VERSION, 33));
  { const { g } = visit(SEED, 54, 73); dreaming++; assert.equal(g.map.landscape.biome, 'dream'); assert.ok(!g.map.tiles.some((t) => t.karstTower || t.karstSpan) && !g.map.karstTowers, 'no tower under the dream'); }
  console.log(`  ${loaded} sections loaded through the game with ${towers} towers, ${creatures} creatures checked; ${dreaming} dreaming sections without towers`);
  assert.ok(loaded >= 12 && towers >= 30, `${loaded} sections, ${towers} towers`);
});

test('neighbours agree on their shared edge: no tower or bridge on the border row; the exits open at ground level on both sides', () => {
  for (const { m } of sections()) for (const t of m.tiles) if (t.karstTower || t.karstSpan) assert.ok(t.x > 0 && t.y > 0 && t.x < 31 && t.y < 31, `${t.x},${t.y}`);
  let pair = null; for (let x = 48; x < 400 && !pair; x += 2) for (let y = 48; y < 400 && !pair; y += 3) { const r = sectionRegion(SEED, x, y, 33), q = sectionRegion(SEED, x + 1, y, 33); if (r.type !== 'karst' || q.type !== 'karst' || r.hold < 1 || q.id !== r.id) continue;
    const e = sectionExits(SEED, x, y).east, a = make(x, y, 33, { coherence: 1 }), b = make(x + 1, y, 33, { coherence: 1 }); cohereSection(a); cohereSection(b); if (a.karstTowers && walk(a.tiles[idx(31, e)]) && walk(b.tiles[idx(0, e)])) pair = [x, y, a, b]; }
  assert.ok(pair); const [x, y, a, b] = pair, e = sectionExits(SEED, x, y).east; assert.equal(sectionExits(SEED, x + 1, y).west, e);
  assert.deepEqual([a.tiles[idx(31, e)].elev || 0, b.tiles[idx(0, e)].elev || 0], [0, 0]); assert.ok(joinsCore(a, { x: 31, y: e }) && joinsCore(b, { x: 0, y: e }));
  for (let yy = 1; yy < 31; yy++) { const p = a.tiles[idx(31, yy)], q = b.tiles[idx(0, yy)]; if (walk(p) && walk(q)) assert.ok(Math.abs((p.elev || 0) - (q.elev || 0)) <= 1, `row ${yy}: a cliff at the border`); }
  // the tower cells are one world field: a cell is the same whichever section asks
  for (let cx = 0; cx < 6; cx++) assert.deepEqual(karstCell(SEED, 30 + cx, 40), karstCell(SEED, 30 + cx, 40));
});

test('deterministic: two fresh generations and two fresh game loads match; a hamlet stays flat; v33 alone sets the tower flags and the rails', () => {
  for (const { seed, x, y, m } of sections().slice(0, 8)) { const again = make(x, y, 33, { coherence: 1 }, seed); cohereSection(again); assert.equal(fp(again), fp(m), `${x},${y}`); }
  const { x, y, seed } = sections()[1], one = visit(seed, x, y), two = visit(seed, x, y);
  assert.equal(JSON.stringify(one.g.map.tiles), JSON.stringify(two.g.map.tiles)); assert.deepEqual(one.g.map.objects.map((o) => o.id), two.g.map.objects.map((o) => o.id));
  assert.equal(one.s.atlas[`${x},${y}`].landscapeVersion, 47); assert.equal(one.s.schemaVersion ?? 14, 14);
  const h = make(x, y, 33, { hamlet: true }, seed); assert.ok(h.tiles.some((t) => t.landscape === 'karst')); assert.ok(h.tiles.filter((t) => t.landscape === 'karst').every((t) => !t.elev && !t.blocked && !t.karstTower));
  for (const { seed: s2, x: x2, y: y2 } of sections().slice(0, 6)) { const old = make(x2, y2, 32, {}, s2); assert.ok(!old.tiles.some((t) => t.karstTower || t.karstSpan || t.karstRail || t.kind === 'lianaSkyBridge') && !old.karstTowers, `${x2},${y2}: version 32 has none`); }
});

test('save and resume: a journey saved on a karst summit resumes on the same ground and the same spot; a version 32 save keeps its version 32 jungle', () => {
  const { x, y, seed } = sections().find(({ m }) => m.karstTowers), { g } = visit(seed, x, y);
  const top = towersOf(g.map)[0].reduce((a, b) => (b.elev > a.elev ? b : a)); g.player.x = top.x; g.player.y = top.y; const now = 4000;
  const saved = JSON.parse(JSON.stringify(g.exportSnapshot(now))); assert.equal(saved.atlas[`${x},${y}`].landscapeVersion, 47); assert.equal(saved.schemaVersion ?? 14, 14);
  const g2 = new Game(migrateSave(saved), now); assert.equal(g2.rx, x); assert.equal(g2.ry, y);
  assert.equal(JSON.stringify(g2.map.tiles), JSON.stringify(g.map.tiles), 'the same ground'); assert.ok(Math.abs(g2.player.x - g.player.x) < 1e-9 && Math.abs(g2.player.y - g.player.y) < 1e-9, 'standing where it stood');
  assert.equal(Math.round(g2.playerLevel()), top.elev, 'on the summit');
  const old = visit(seed, x, y, { [`${x},${y}`]: { landscapeVersion: 32 } }), saved3 = JSON.parse(JSON.stringify(old.g.exportSnapshot(now))), g4 = new Game(migrateSave(saved3), now);
  assert.equal(g4.save.atlas[`${x},${y}`].landscapeVersion, 32); assert.ok(!g4.map.tiles.some((t) => t.karstTower || t.karstSpan)); assert.equal(JSON.stringify(g4.map.tiles), JSON.stringify(old.g.map.tiles));
});

test('older ground regenerates byte for byte: sections fingerprinted on main (c25075c25, release 1138) before this change, versions 1 to 32', () => {
  for (const [seed, v, x, y, hash] of PINS) assert.equal(fp(pinned(seed, x, y, v)), hash, `${seed} v${v} ${x},${y}`);
  assert.ok(PINS.some(([s, v, x, y]) => v === 32 && sectionRegion(s, x, y, 32).type === 'karst'), 'version 32 karst jungle among them');
  assert.ok(PINS.some(([s, , x, y]) => sectionRegion(s, x, y, 33).type === 'karst' && sectionRegion(s, x, y, 32).type !== 'karst'), 'ground that turns karst only at 33');
});

test('Atlas and drawing: the high bridge has its own readable colour, draws as a span with or without rails, and floats in Close View; the towers keep the jungle\'s stone and moss', () => {
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const c = ATLAS_TILE_COLORS.lianaSkyBridge; assert.match(c, /^#[0-9a-f]{6}$/i);
  for (const k of ['rainLoam', 'karstStone', 'karstMoss', 'jungleRiver']) assert.ok(dist(hex(c), hex(ATLAS_TILE_COLORS[k])) > 30, `${k} vs the bridge`);
  const { m } = sections().find(({ m }) => m.karstBridges); const span = m.tiles.find((t) => t.karstSpan);
  let calls = 0; const ctx = new Proxy({}, { get: (o, k) => (k in o ? o[k] : (typeof k === 'string' && /^(fill|stroke|save|restore|beginPath|moveTo|lineTo|rect|fillRect|arc|closePath|translate|rotate|scale|ellipse|quadraticCurveTo|bezierCurveTo|setTransform|clip|strokeRect|createLinearGradient|createRadialGradient)/.test(k) ? (...a) => { calls++; return { addColorStop() {} }; } : undefined)), set: (o, k, v) => { o[k] = v; return true; } });
  for (const rail of [true, false]) { calls = 0; const t = { ...span, karstRail: rail || undefined }; drawLandscapeTile(ctx, t, 0, 0, 32, m.tiles, W, 0, 0, 0, 0, 8); assert.ok(calls > 4, `drawn (${rail ? 'railed' : 'open'})`); }
  assert.equal(outdoorFloating({ ...span }), true); assert.equal(outdoorFloating({ ...span, elev: 0 }), false);
});

test('cost: generation only, within the cost of the Magma Rivers on this machine; nothing per frame', () => {
  const pick = (type) => { const out = []; for (let x = 48; x < 600 && out.length < 12; x += 3) for (let y = 48; y < 600 && out.length < 12; y += 5) { const r = sectionRegion(SEED, x, y, 33); if (r.type === type && r.hold >= .5) out.push([x, y]); } return out; };
  const time = (list, v) => { let best = Infinity; for (let k = 0; k < 2; k++) { let ms = 0; for (const [x, y] of list) { const m = generateRegion(SEED, x, y); const t0 = performance.now(); applyLandscape(m, SEED, x, y, { version: v }); ms += performance.now() - t0; } best = Math.min(best, ms / list.length); } return best; };
  const karst = pick('karst'), magma = pick('magma'); assert.ok(karst.length >= 10 && magma.length >= 10);
  time(karst, 33); const a = time(karst, 33), b = time(magma, 33), c = time(karst, 32);
  console.log(`  karst towers (v33) ${a.toFixed(1)} ms a section; magma rivers ${b.toFixed(1)} ms; the same ground at v32 ${c.toFixed(1)} ms`);
  assert.ok(a < b * 2.5 + 15, `karst towers ${a.toFixed(1)} ms vs magma ${b.toFixed(1)} ms a section`);
});

// Fingerprints taken on main (c25075c25, release 1138) before this change, with the fingerprint above (generation, the dream pass and the
// coherence pass), at versions 1, 5, 21, 31 and 32: the karst jungle, the four region types the jungle now draws on, and other ground
// (the comment is the region type at 33 / at 32).
const PINS = [
  ['KARST32', 1, -330, -278, '3c6a95462758ba23'], // desert/desert
  ['KARST32', 5, -330, -278, '3b6b8cf3bcfdf688'], // desert/desert
  ['KARST32', 21, -330, -278, '756d57f5d3c5685a'], // desert/desert
  ['KARST32', 31, -330, -278, '400bb331efc32ad0'], // desert/desert
  ['KARST32', 32, -330, -278, 'ae0e1e875201b9bd'], // desert/desert
  ['KARST32', 1, -330, -252, '072497b4ebcfeda5'], // dream/dream
  ['KARST32', 5, -330, -252, 'c7534ac86589793b'], // dream/dream
  ['KARST32', 21, -330, -252, 'c7534ac86589793b'], // dream/dream
  ['KARST32', 31, -330, -252, 'c7534ac86589793b'], // dream/dream
  ['KARST32', 32, -330, -252, 'c7534ac86589793b'], // dream/dream
  ['KARST32', 1, -330, 112, '827d6f1a784aa795'], // karst/desert
  ['KARST32', 5, -330, 112, '6c66f5e16a2e96a5'], // karst/desert
  ['KARST32', 21, -330, 112, 'b8c4adf33477245f'], // karst/desert
  ['KARST32', 31, -330, 112, '3e37f765058c6e9a'], // karst/desert
  ['KARST32', 32, -330, 112, '7437a4dcd4fedfc2'], // karst/desert
  ['KARST32', 1, -317, -148, '044d93f3fbe10540'], // karst/karst
  ['KARST32', 5, -317, -148, '12419fbd7497242a'], // karst/karst
  ['KARST32', 21, -317, -148, '79243cf9e4eafc6e'], // karst/karst
  ['KARST32', 31, -317, -148, '4fc7cfdaaa78994d'], // karst/karst
  ['KARST32', 32, -317, -148, '3583c754e101d24a'], // karst/karst
  ['KARST32', 1, -317, 112, '22584468411dd7c6'], // swamp/swamp
  ['KARST32', 5, -317, 112, '8e5c32d4ecd1a9b8'], // swamp/swamp
  ['KARST32', 21, -317, 112, '94135900250c4464'], // swamp/swamp
  ['KARST32', 31, -317, 112, '9e8ae208934c0c74'], // swamp/swamp
  ['KARST32', 32, -317, 112, '81f9e19300c4d6ff'], // swamp/swamp
  ['KARST32', 1, -317, 164, '19b2ab449d4256ae'], // karst/swamp
  ['KARST32', 5, -317, 164, 'b2f00b56db00aef3'], // karst/swamp
  ['KARST32', 21, -317, 164, '5bd432e6d31d701e'], // karst/swamp
  ['KARST32', 31, -317, 164, '45d72b5de6ff594e'], // karst/swamp
  ['KARST32', 32, -317, 164, '8ccdab6e716daeb5'], // karst/swamp
  ['KARST32', 1, -304, -226, '03a5d1b405e151f7'], // karst/lakes
  ['KARST32', 5, -304, -226, '01794cba96680322'], // karst/lakes
  ['KARST32', 21, -304, -226, 'c2b521fe85b9dd58'], // karst/lakes
  ['KARST32', 31, -304, -226, 'a38e64d750288092'], // karst/lakes
  ['KARST32', 32, -304, -226, '381d44680be0b3ef'], // karst/lakes
  ['KARST32', 1, -278, 346, 'fd91dc941a1cc250'], // karst/alien
  ['KARST32', 5, -278, 346, '445feca18cbcf0eb'], // karst/alien
  ['KARST32', 21, -278, 346, '445feca18cbcf0eb'], // karst/alien
  ['KARST32', 31, -278, 346, 'd85b555859acf37e'], // karst/alien
  ['KARST32', 32, -278, 346, 'd85b555859acf37e'], // karst/alien
  ['KARST32', 1, -5, -5, '2d4843f4378a2514'], // wild/wild
  ['KARST32', 5, -5, -5, 'be5a17bd6dd14fd5'], // wild/wild
  ['KARST32', 21, -5, -5, '66ec44d8708830c2'], // wild/wild
  ['KARST32', 31, -5, -5, '2f5b03316afbe4cd'], // wild/wild
  ['KARST32', 32, -5, -5, '4ebcf6a12dfe303f'], // wild/wild
  ['AUDIT-A', 1, -330, -304, '1d708e94e356ca96'], // swamp/swamp
  ['AUDIT-A', 5, -330, -304, '98bc01387817d0a7'], // swamp/swamp
  ['AUDIT-A', 21, -330, -304, '1eaeda3152882fa9'], // swamp/swamp
  ['AUDIT-A', 31, -330, -304, 'c2828d75523d957c'], // swamp/swamp
  ['AUDIT-A', 32, -330, -304, 'e310c2aa9e66c294'], // swamp/swamp
  ['AUDIT-A', 1, -330, -291, '888efea560a746c1'], // dream/dream
  ['AUDIT-A', 5, -330, -291, '5cc968d1f47a6674'], // dream/dream
  ['AUDIT-A', 21, -330, -291, '5cc968d1f47a6674'], // dream/dream
  ['AUDIT-A', 31, -330, -291, '5b55b727d57c5221'], // dream/dream
  ['AUDIT-A', 32, -330, -291, '5b55b727d57c5221'], // dream/dream
  ['AUDIT-A', 1, -330, -161, 'faf6027f7c1c867b'], // desert/desert
  ['AUDIT-A', 5, -330, -161, '6671a1f5477dc6b6'], // desert/desert
  ['AUDIT-A', 21, -330, -161, '72bbb34a11c9a104'], // desert/desert
  ['AUDIT-A', 31, -330, -161, '6b6b992843aa1199'], // desert/desert
  ['AUDIT-A', 32, -330, -161, '7eb0d17734c4c876'], // desert/desert
  ['AUDIT-A', 1, -330, 112, '37a949c5fed1a1d7'], // karst/alien
  ['AUDIT-A', 5, -330, 112, 'e62ba441f18600f5'], // karst/alien
  ['AUDIT-A', 21, -330, 112, '6a752eaacf9e97c0'], // karst/alien
  ['AUDIT-A', 31, -330, 112, '45f6e14601b3efd6'], // karst/alien
  ['AUDIT-A', 32, -330, 112, '4b3ca04555d32333'], // karst/alien
  ['AUDIT-A', 1, -317, -44, 'f499cebfa72b4add'], // karst/desert
  ['AUDIT-A', 5, -317, -44, '39a378d6e8aeb795'], // karst/desert
  ['AUDIT-A', 21, -317, -44, 'ea639b00d65adc91'], // karst/desert
  ['AUDIT-A', 31, -317, -44, '6adca3a6c0637030'], // karst/desert
  ['AUDIT-A', 32, -317, -44, '85c08f2e84ee75e9'], // karst/desert
  ['AUDIT-A', 1, -317, -31, 'ce6aaea6d7255afb'], // karst/swamp
  ['AUDIT-A', 5, -317, -31, 'c4c75f1a95220b9f'], // karst/swamp
  ['AUDIT-A', 21, -317, -31, 'c4c75f1a95220b9f'], // karst/swamp
  ['AUDIT-A', 31, -317, -31, 'c4c75f1a95220b9f'], // karst/swamp
  ['AUDIT-A', 32, -317, -31, 'c4c75f1a95220b9f'], // karst/swamp
  ['AUDIT-A', 1, -304, -226, '58674110078fc42a'], // karst/karst
  ['AUDIT-A', 5, -304, -226, '30a0595ad5cc02e8'], // karst/karst
  ['AUDIT-A', 21, -304, -226, '830367f6bc10d396'], // karst/karst
  ['AUDIT-A', 31, -304, -226, '729dd8a14e3c8ec4'], // karst/karst
  ['AUDIT-A', 32, -304, -226, 'fd6eb328f449fa15'], // karst/karst
  ['AUDIT-A', 1, -304, 190, '54bd54f57d7b8939'], // karst/lakes
  ['AUDIT-A', 5, -304, 190, 'c93361c64e258800'], // karst/lakes
  ['AUDIT-A', 21, -304, 190, '8598bc54f52c130c'], // karst/lakes
  ['AUDIT-A', 31, -304, 190, '6304dfb139b3e6b8'], // karst/lakes
  ['AUDIT-A', 32, -304, 190, '459dab5cd6147050'], // karst/lakes
  ['AUDIT-A', 1, -5, -5, '5c6ea19989f5ee96'], // wild/wild
  ['AUDIT-A', 5, -5, -5, '9c5819f8c5005c70'], // wild/wild
  ['AUDIT-A', 21, -5, -5, 'f6aa18f36ffb432b'], // wild/wild
  ['AUDIT-A', 31, -5, -5, 'd866096f62c1fb93'], // wild/wild
  ['AUDIT-A', 32, -5, -5, '1323632e37cb686d'], // wild/wild
];
