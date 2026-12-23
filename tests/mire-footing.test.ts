// 2026-12-20 (Tim: "make the swamp a little bit more crossable"): the Mire Heart's lair in the Poison Crypt was mire wall to wall
// but for the causeway in and a ring of 1.5 tiles round the Heart's place. Its footing (underlands.ts MIRE_CRYPT.footing, laid by
// mireFooting over the generated crypt and pinned on the crypt's record as `mire.footing`) gives a dry fighting ring and dry
// causeways through the mire. The generator itself is unchanged, a crypt pinned with footing 0 is the crypt it was, and a crypt
// found before (its record has no footing) is given the footing on its next load, with nothing but lair mire changed.
import test from 'node:test';
import assert from 'node:assert/strict';
import { generateExpeditionDungeon, mireFooting, MIRE_CRYPT, rollMireCrypt } from '../src/underlands.ts';
import { Game, generatePinnedDungeon, pinDungeonLayout } from '../src/game.ts';
import { dungeonHistory } from '../src/interactions.ts';
import { freshSave } from '../src/types.ts';
import { hashSeed } from '../src/random.ts';
import { shaftHere, floorSpecial } from '../src/the-deep.ts';

const F = MIRE_CRYPT.footing, N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const lairDist = (m, t) => Math.hypot(t.x - m.mireLair.x, t.y - m.mireLair.y);
const inLair = (m) => m.tiles.filter((t) => !t.blocked && lairDist(m, t) <= m.mireLair.radius);
const mireShare = (m) => { const open = inLair(m); return open.filter((t) => t.kind === 'toxicMire').length / open.length; };
// Base movement only (a step of one up, any drop), never through mire, walls or the lethal kinds.
function dryReach(m) {
  const w = m.width, h = m.height || m.tiles.length / w, seen = new Uint8Array(w * h), q = [m.entry.y * w + m.entry.x]; seen[q[0]] = 1;
  for (let k = 0; k < q.length; k++) { const c = q[k], a = m.tiles[c], x = c % w, y = (c - x) / w;
    for (const [dx, dy] of N4) { const nx = x + dx, ny = y + dy, n = ny * w + nx, b = m.tiles[n]; if (nx < 0 || ny < 0 || nx >= w || ny >= h || seen[n] || !b || b.blocked || b.kind === 'toxicMire' || ['abyss', 'lava', 'dungeonWater'].includes(b.kind) || (b.elev || 0) - (a.elev || 0) > 1) continue; seen[n] = 1; q.push(n); } }
  return seen;
}
const crypt = (i) => generateExpeditionDungeon(`MF${i % 11}`, `dungeon:MF${i % 11}:g1:${i}:2:x`, ['hollow', 'cistern', 'kiln'][i % 3], { theme: 'poisonCrypt', layoutPool: 5, ...(i % 4 === 0 ? { sizeProfile: 'compact' } : {}) });

test('the footing: a dry way from the entrance to a dry fighting ring round the Heart, and far less mire in the lair', () => {
  let n = 0, before = 0, after = 0, worst = 1;
  for (let i = 0; i < 600; i++) {
    const m = crypt(i); assert.ok(m.mireLair, `${i}: a lair`); n++;
    const old = JSON.parse(JSON.stringify(m)), b = mireShare(m);
    mireFooting(m, F.version); const a = mireShare(m); before += b; after += a; worst = Math.min(worst, 1 - a);
    // only mire inside the lair changed, and only to the crypt's dry floor; nothing else about the crossing moved
    for (let k = 0; k < m.tiles.length; k++) { const o = old.tiles[k], t = m.tiles[k]; if (JSON.stringify(o) === JSON.stringify(t)) continue;
      assert.equal(o.kind, 'toxicMire', `${i}: only mire changes`); assert.equal(t.kind, 'toxicBog'); assert.ok(lairDist(m, t) <= m.mireLair.radius, `${i}: inside the lair`);
      assert.deepEqual({ ...t, kind: o.kind }, o, `${i}: nothing but the kind`); }
    assert.equal(JSON.stringify({ ...m, tiles: null }), JSON.stringify({ ...old, tiles: null }), `${i}: objects, spawns and pools as generated`);
    for (const p of m.seepPools) assert.equal(m.tiles[p.y * m.width + p.x].kind, 'toxicMire', `${i}: a seep pool is still a pool`);
    // a dry ring to fight on, reached dry from the entrance
    const seen = dryReach(m), ring = inLair(m).filter((t) => lairDist(m, t) < F.ring);
    assert.ok(ring.length >= 9, `${i}: ring ${ring.length}`);
    for (const t of ring) { assert.notEqual(t.kind, 'toxicMire', `${i}: the ring is dry`); assert.ok(seen[t.y * m.width + t.x], `${i}: the ring is reached dry from the entrance (${t.x},${t.y})`); }
    assert.ok(1 - a >= .4, `${i}: dry ground in the lair (${(1 - a).toFixed(2)})`); assert.ok(a > 0 || b === 0, `${i}: still a mire`);
    // idempotent: a second lay changes nothing
    const once = JSON.stringify(m.tiles); mireFooting(m, F.version); assert.equal(JSON.stringify(m.tiles), once);
  }
  before /= n; after /= n;
  assert.ok(before > .65 && after < .45 && after > .2, `mire in the lair ${before.toFixed(3)} -> ${after.toFixed(3)}`);
  assert.ok(worst >= .4, `worst dry share ${worst}`);
});

// the dungeon carries the landscape version it was made under (a label only); the golden hashes are of release 1337's crypts at landscape 37
const at37 = (m) => JSON.stringify(m && m.landscape ? { ...m, landscape: { ...m.landscape, version: 37 } } : m);
test('the generator is unchanged, and a crypt pinned with footing 0 regenerates byte for byte as before', () => {
  // golden hashes of the generator's own crypts and of whole pinned crypts at release 1337 (before the footing)
  const gen = []; for (let i = 0; i < 6; i++) gen.push(hashSeed(at37(generateExpeditionDungeon('MFG', `dungeon:MFG:g1:${i}:2:x`, ['hollow', 'cistern', 'kiln'][i % 3], { theme: 'poisonCrypt', layoutPool: 5, ...(i % 2 ? { sizeProfile: 'compact' } : {}) }))));
  assert.deepEqual(gen, [2074500363, 115004968, 1226573180, 1489595958, 2377191309, 1666832145]);
  const want = { MFP1: ['dungeon:MFP1:g1:216:3:x', 1109030774], MFP2: ['dungeon:MFP2:g1:4:3:x', 3989608160], MFP3: ['dungeon:MFP3:g1:1:3:x', 2393774622] };
  for (const [seed, [id, hash]] of Object.entries(want)) {
    assert.ok(rollMireCrypt(seed, id, 5));
    const s = freshSave(seed); s.seed = seed; s.level = 30; const h = dungeonHistory(s, id); h.ladder = { version: 1, tier: 13 }; pinDungeonLayout(s, id);
    const laid = generatePinnedDungeon(s, id); assert.deepEqual(h.mire, { version: 1, merged: 0, found: false, footing: F.version }, 'a new crypt pins the footing');
    assert.notEqual(hashSeed(at37(laid)), hash, 'and has it');
    h.mire.footing = 0; assert.equal(hashSeed(at37(generatePinnedDungeon(s, id))), hash, `${seed}: footing 0 is the crypt as it was`);
  }
});

test('a crypt found before the footing (its record has none, as in a journey under way) is given it on its next load', () => {
  const seed = 'MFP2', id = 'dungeon:MFP2:g1:4:3:x', s = freshSave(seed); s.seed = seed; s.level = 30;
  const g = new Game(s, 0); g.rx = 3; g.ry = 0; s.session.activeDungeonId = id; s.session.dungeonReturn = { rx: 3, ry: 0, x: 16, y: 16 };
  const h = dungeonHistory(s, id); h.ladder = { version: 1, tier: 13 }; pinDungeonLayout(s, id); h.visits++; h.visitOpen = true;
  generatePinnedDungeon(s, id); h.mire = { version: 1, merged: 2, found: true }; /* as release 1337 left it */
  g.loadArea('dungeon');
  assert.deepEqual(h.mire, { version: 1, merged: 2, found: true, footing: F.version }, 'its own state kept, the footing added');
  const m = g.map, ring = inLair(m).filter((t) => lairDist(m, t) < F.ring); assert.ok(ring.length && ring.every((t) => t.kind !== 'toxicMire'), 'the dry ring is there');
  assert.ok(mireShare(m) < .5, `less mire (${mireShare(m).toFixed(2)})`);
  const heart = g.enemies.find((e) => e.mireHeart); assert.ok(heart, 'the Heart still waits in its lair');
});

test('a Mire Heart lair in the Deep has its footing too', () => {
  for (let rx = 6; rx < 90; rx++) for (let ry = -30; ry < 30; ry++) if (shaftHere('DEEP677', rx, ry)) {
    const s = freshSave(); s.seed = 'DEEP677'; s.level = 30; const g = new Game(s, 0); g.rx = rx; g.ry = ry; g.loadArea('overworld', false);
    const o = g.map.objects.find((q) => q.kind === 'deepShaft'); if (!o) continue; g.player.x = o.x; g.player.y = o.y; assert.ok(g.interact('descend:1', o.id).ok);
    const id = g.areaId(); let f = 2; while (floorSpecial('DEEP677', id, f)?.id !== 'poisonCrypt') f++;
    g.map.deepFloor = f - 1; assert.ok(g.descendDeep({}).ok); assert.equal(g.map.deepLair.id, 'poisonCrypt');
    assert.equal(dungeonHistory(s, id).mire.footing, F.version);
    const m = g.map, ring = inLair(m).filter((t) => lairDist(m, t) < F.ring); assert.ok(ring.length && ring.every((t) => t.kind !== 'toxicMire'));
    return;
  }
  assert.fail('no shaft');
});
