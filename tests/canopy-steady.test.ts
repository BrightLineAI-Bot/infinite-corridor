// Great trees, steady footing (Tim, 2026-12-24: "When I walk around on the great tree, I just fall through the canopy, or if I jump it
// does something weird. We need to do some consistency and reliability tuning on the great trees"). Replayed headlessly from his copy
// (r1402, a rite's broad tree of version 29 on a coast section, landscape 45, standing at the Crown Rest in the robot with its power
// suit on): every deck, limb and feature cell walked, jumped, tap-jumped, dodged and turned back from in eight directions.
//
// What let her through, or did something odd, and what changed (game.ts unless named):
// 1. In the robot or the power suit the canopy layer was open air (decksApply refused every deck while mechUp, the rule for a house's
//    roof): any step off the trunk onto a deck was a fall to the ground. CANOPY_LAYER.robot: the robot stands on a great tree's decks.
//    Mounted it was a death (a rider's instant fall rule): CANOPY_LAYER.mount, the deck catches a rider, who is set down on it (no mount
//    is ridden on a deck, as on a roof). A house's roof is still neither's.
// 2. The frame a held jump ends (off a deck, a branch or a sky platform) the ground's water, lava and murk were judged at the ground's
//    height: over the sea a 29-level hop ended in a swim, a rogue wave shoved her three tiles and hurt her; over lava or deep water
//    without the Tidemantle it would kill. The held height is kept for that frame, so the fall takes it.
// 3. A jump high over a bog rotted her (the murk was read under a jump as if she stood in it): highOverGround.
// 4. Branch-era rules read the wood 20 levels under a deck: a jump from a deck over wood was the long sky hop (1.5 s with Quickening)
//    and over the ground the base jump (0.9 s); a diagonal hop was turned square over open ground (TREE_FOOTING.straightHop), a dodge
//    turned to an axis (dodgeAxes) and the stick pulled toward a limb below (TREE_KEEL). onCanopyFloor: on a deck, or in a jump
//    from one, off (a hop from wood keeps them).
// 5. The worst on foot: Jump pressed again in a jump from a deck over the tree's wood, with the glider found (anyone who has stood on a
//    crown), opened the glider measured from the ground 20 levels down; it came down at once on the deck, but the jump went on and hopped
//    her onto the wood under the deck (459 of 1504 double jumps on his tree at r1402, 701 of 2208 on three others). The glider's drop is
//    measured from the floor under her (landSupport), and a glide that lands ends the jump it opened from.
// 6. After a wake at the Crown Rest the crown's hold stood her in an invisible wall at the edge of the crown deck all round it
//    (landscape.ts crownHeld counted the deck as a drop); a deck within a level of the crown is now its floor.
// No generator, tile or deck change: ground first seen at any landscape keeps its trees byte for byte. The save gains one additive
// field at schema 14, jumpAir.canopyLaunch (a jump saved in the air from a deck resumes exactly).
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave, migrateSave } from '../src/types.ts';
import { createHash } from 'node:crypto';
import { Game, CANOPY_LAYER, JUMP } from '../src/game.ts';
import { wonderAt } from '../src/wonders.ts';
import { roofDeckIndex, roofDeckAt, roofDecksOfTile, roofDeckById } from '../src/roof-decks.ts';
import { ensureMech } from '../src/vehicle-gates.ts';
import { stableMount } from '../src/beast-mounts.ts';
import { outdoorRelief, outdoorRoofZ, OUTDOOR } from '../src/close-view-outdoor.ts';

const W = 32, HZ = 30, K = OUTDOOR.terrain.canopyLevel, N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const D8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [.7071, .7071], [.7071, -.7071], [-.7071, .7071], [-.7071, -.7071]];
const harmless = (g: any) => { if (!g.lifeHarmless) { const hurt = g.packHurt.bind(g); g.packHurt = (src: any, ...rest: any[]) => src?.canopyActor ? false : hurt(src, ...rest); g.lifeHarmless = true; } g.enemies = (g.enemies || []).filter((e: any) => e.canopyActor); };
function loadAt(seed: string, x: number, y: number, pin = 45, { robot = false, glider = false, unlock = false } = {}) {
  const s: any = freshSave(); s.seed = seed; s.maxHp = 400; s.atlas = { [`${x},${y}`]: { landscapeVersion: pin } }; if (glider) s.glider = true;
  if (robot || unlock) { s.mech = { built: true, active: robot, fuel: 3, cooldown: 0, plate: 3 }; ensureMech(s); s.perception.aperture = 3255; s.farArray = { listeners: 10, gate: 5 }; }
  const g: any = new Game(s, 0); g.rx = x; g.ry = y; g.loadArea('overworld', false); harmless(g); g.map.enemySpawns = []; g.player.hp = g.player.maxHp = g.save.maxHp; return g;
}
const inp = (x: number, y: number, jump = false, dodge = false, held = false) => { let j = jump, d = dodge; return { state: { x, y }, consume: (k: string) => k === 'jump' && j ? (j = false, true) : k === 'dodge' && d ? (d = false, true) : false, held: (k: string) => k === 'jump' && held }; };
const drive = (g: any, t0 = 5000) => { let t = t0; return { go(x = 0, y = 0, n = 1, jump = false, dodge = false) { for (let i = 0; i < n; i++) { harmless(g); g.update(1 / HZ, inp(x, y, jump && i === 0, dodge && i === 0), t += 1000 / HZ); } }, now: () => t }; };
const tileAt = (g: any) => g.map.tiles[Math.floor(g.player.y + .75) * W + Math.floor(g.player.x + .5)];
const deaths = (g: any) => g.save.worldFlags.deaths || 0;
const onDeck = (g: any) => { const d = g.standingDeck(); return d ? roofDeckById(g.map, d.id) : null; }; // the full deck stood on
// layered trees at landscape 45 (tree version 29), four journeys
let layered: any[] | null = null;
const trees = () => { if (layered) return layered; layered = [];
  for (const seed of ['CLIMB18', 'GROVE-3', 'SURVEY19']) { let n = 0; for (let y = 14; y < 120 && n < 2; y++) for (let x = 14; x < 120 && n < 2; x++) { if (!wonderAt(seed, x, y, 'tree')) continue; const g = loadAt(seed, x, y); if (!g.map.canopyDecks?.length) continue; n++; layered.push({ seed, x, y }); } }
  return layered; };
// a crown tile with a canopy deck cell beside it at the crown's level, and the way onto it
function crownEdge(g: any) { const m = g.map, c = m.canopy;
  for (const d of roofDeckIndex(m).decks) if (d.canopy && d.level === c.top) for (const i of d.cells) { const x = i % W, y = Math.floor(i / W);
    for (const [dx, dy] of N4) { const t = m.tiles[(y - dy) * W + x - dx]; if (t?.kind === 'canopyTrunk' && t.elev === c.top) return { x, y, dx, dy, deck: d }; } }
  return null; }
// a canopy deck cell at the crown's level with open air (no cell, no wood) two cells out on one side
function openEdge(g: any, over: (t: any) => boolean = () => true) { const m = g.map, X = roofDeckIndex(m), lv = new Map<number, any>(); for (const d of X.decks) if (d.canopy) for (const i of d.cells) lv.set(i, d);
  for (const [i, d] of lv) { const cx = i % W, cy = Math.floor(i / W); for (const [dx, dy] of N4) { let ok = true; for (let k = 1; k <= 5 && ok; k++) { const X2 = cx + dx * k, Y2 = cy + dy * k; if (X2 < 1 || Y2 < 1 || X2 > W - 2 || Y2 > W - 2) { ok = false; break; } const j = Y2 * W + X2, t = m.tiles[j]; ok = !!t && !lv.has(j) && !t.canopy && !t.blocked && !(t.elev > 0) && over(t); } if (ok) return { cx, cy, dx, dy, deck: d }; } }
  return null; }

test('the tables: the robot and a mount stand on a great tree\'s canopy layer', () => {
  assert.equal(CANOPY_LAYER.robot, true); assert.equal(CANOPY_LAYER.mount, true); assert.equal(CANOPY_LAYER.step, 1);
});

test('in the robot: off the crown onto the canopy deck she stands on it, walks along it, and only its open edge is a fall', () => {
  let n = 0;
  for (const { seed, x, y } of trees().slice(0, 4)) { const g = loadAt(seed, x, y, 45, { robot: true, glider: true }), c = g.map.canopy, e = crownEdge(g); assert.equal(g.mechUp(), true); assert.ok(e, `${seed} ${x},${y}: a deck beside the crown`);
    g.player.x = e.x - e.dx; g.player.y = e.y - e.dy - .25; const d = drive(g); d.go(0, 0, 3); assert.equal(tileAt(g).kind, 'canopyTrunk');
    for (let i = 0; i < HZ * 2 && !g.standingDeck() && !g.fall; i++) d.go(e.dx, e.dy);
    assert.equal(g.fall, null, `${seed} ${x},${y}: no fall through the deck`); assert.ok(onDeck(g)?.canopy, 'on the deck, in the robot'); assert.equal(g.playerLevel(), c.top);
    d.go(e.dx, e.dy, 4); assert.ok(g.standingDeck() || g.fall || tileAt(g).canopy, 'on along it, or off its edge'); assert.equal(deaths(g), 0); n++;
    // and off a real edge it is the great tree's fall from the deck's height, as on foot
    const h = loadAt(seed, x, y, 45, { robot: true, glider: true }), o = openEdge(h); if (!o) continue; h.player.x = o.cx; h.player.y = o.cy - .25; h.setRoofDeck(o.deck); const q = drive(h); q.go(0, 0, 2); assert.ok(h.standingDeck());
    for (let i = 0; i < HZ * 2 && !h.fall && !h.glide; i++) q.go(o.dx, o.dy); assert.ok(h.fall || h.glide, 'off the open edge: a fall'); assert.ok((h.fall ? h.fall.from : h.glide.fallFrom) >= o.deck.level - 1e-6, 'from the deck\'s height'); }
  assert.ok(n >= 4, `${n} trees`);
});

test('in the robot the Wayfarer\'s r1402 repro: waking on the crown (the hold), then walking every way off the trunk, never drops her', () => {
  for (const { seed, x, y } of trees().slice(0, 3)) { const g0 = loadAt(seed, x, y, 45, { robot: true }), c = g0.map.canopy;
    for (let ty = c.y0; ty < c.y0 + c.size; ty++) for (let tx = c.x0; tx < c.x0 + c.size; tx++) for (const [dx, dy] of N4) { const j = (ty + dy) * W + tx + dx; if (!roofDecksOfTile(g0.map, j).some((q: any) => Math.abs(q.level - c.top) <= 1)) continue;
      const g = loadAt(seed, x, y, 45, { robot: true }); g.player.x = tx; g.player.y = ty - .25; g.holdCrown(); const d = drive(g); d.go(0, 0, 2);
      for (let i = 0; i < HZ && !g.standingDeck() && !g.fall; i++) d.go(dx, dy); assert.equal(g.fall, null, `${seed} ${x},${y} (${tx},${ty}) toward (${dx},${dy}): no fall`); assert.ok(g.standingDeck(), `(${tx},${ty}) toward (${dx},${dy}): out onto the deck past the hold`); }
  }
});

test('the robot unfolds on a canopy deck and folds away on it (never on a house roof); a save in the robot on the deck resumes exactly', () => {
  const { seed, x, y } = trees()[0], g = loadAt(seed, x, y, 45, { unlock: true }), d0 = roofDeckIndex(g.map).decks.find((q: any) => q.canopy && q.cells.length > 4), i = d0.cells[Math.floor(d0.cells.length / 2)];
  g.player.x = i % W; g.player.y = Math.floor(i / W) - .25; g.setRoofDeck(d0); const d = drive(g); d.go(0, 0, 2); assert.ok(g.standingDeck());
  assert.equal(g.toggleMech(), true, g.message); assert.equal(g.mechUp(), true); assert.equal(g.standingDeck()?.id, d0.id, 'still on the deck');
  d.go(0, 0, 3); assert.equal(g.standingDeck()?.id, d0.id); assert.equal(g.playerLevel(), d0.level); assert.equal(g.fall, null);
  const snap = JSON.parse(JSON.stringify(g.exportSnapshot(d.now()))); assert.deepEqual(snap.session.playerRuntime.roofDeck, { id: d0.id, level: d0.level });
  const r: any = new Game(migrateSave(snap), 20000); harmless(r); assert.equal(r.mechUp(), true); assert.deepEqual(r.standingDeck(), g.standingDeck()); assert.deepEqual([r.player.x, r.player.y], [g.player.x, g.player.y]);
  let t = 20000; for (let k = 0; k < 6; k++) { harmless(r); r.update(1 / HZ, inp(0, 0), t += 1000 / HZ); } assert.ok(r.standingDeck(), 'still up there after the reload'); assert.equal(r.fall, null); assert.equal(r.player.hp, g.player.hp);
  assert.equal(g.toggleMech(), true); assert.equal(g.mechUp(), false); assert.equal(g.standingDeck()?.id, d0.id, 'folded away, still on it');
  assert.equal(g.roofRefused('robot'), false); g.setRoofDeck({ id: 'a-house', level: 3 }); assert.equal(g.roofRefused('robot'), true, 'a deck that is not the canopy\'s refuses it');
});

test('in the robot, the deck under her feet is the one Close View draws there, at its level', () => {
  const { seed, x, y } = trees()[1], g = loadAt(seed, x, y, 45, { robot: true }), e = crownEdge(g); g.player.x = e.x - e.dx; g.player.y = e.y - e.dy - .25; const d = drive(g); d.go(0, 0, 2);
  for (let i = 0; i < HZ && !g.standingDeck(); i++) d.go(e.dx, e.dy); d.go(e.dx, e.dy, 3); const on = onDeck(g); assert.ok(on);
  const fx = g.player.x + .5, fy = g.player.y + .75; assert.equal(roofDeckAt(g.map, fx, fy)?.id, on.id); assert.equal(outdoorRoofZ(on, fx, fy, outdoorRelief(g.map)), g.map.canopy.top * K);
});

test('mounted, from the crown onto the canopy deck: caught by it and set down there alive (no mount on a deck), never a death', () => {
  let n = 0;
  for (const { seed, x, y } of trees().slice(0, 4)) { const g = loadAt(seed, x, y), e = crownEdge(g); g.player.x = e.x - e.dx; g.player.y = e.y - e.dy - .25; g.player.footLevel = g.map.canopy.top;
    stableMount(g.save, 'briarStag'); const r = g.summonMount(); assert.ok(r.ok, r.message); const d = drive(g); d.go(0, 0, 2);
    for (let i = 0; i < HZ && !g.standingDeck() && deaths(g) === 0; i++) d.go(e.dx * .5, e.dy * .5);
    assert.equal(deaths(g), 0, `${seed} ${x},${y}: alive`); assert.ok(onDeck(g)?.canopy, 'caught by the deck'); d.go(0, 0, 4);
    assert.equal(deaths(g), 0); assert.ok(onDeck(g)?.canopy, 'still on the deck'); assert.equal(g.mountRide(), null, 'set down there: no mount up on a deck'); assert.equal(g.fall, null); n++;
    stableMount(g.save, 'briarStag'); const r2 = g.summonMount(); assert.equal(r2.ok, false); assert.match(r2.message, /roof/); }
  assert.ok(n >= 4);
});

test('a wake on the crown (the Crown Rest\'s hold): she walks out onto the crown deck; a real rim still holds her', () => {
  for (const { seed, x, y } of trees().slice(0, 3)) { const g = loadAt(seed, x, y), e = crownEdge(g); g.player.x = e.x - e.dx; g.player.y = e.y - e.dy - .25; g.holdCrown(); const d = drive(g); d.go(0, 0, 2); assert.equal(g.crownHold, true);
    for (let i = 0; i < HZ && !g.standingDeck(); i++) d.go(e.dx, e.dy); assert.ok(g.standingDeck(), `${seed} ${x},${y}: out onto the deck`); assert.equal(g.fall, null);
    // the same tile with that deck cell taken away (a test-only change): the rim holds as before
    const h = loadAt(seed, x, y), cell = e.y * W + e.x; h.map.canopyDecks = h.map.canopyDecks.map((q: any) => ({ ...q, cells: q.cells.filter((i: number) => i !== cell) })); const t = h.map.tiles[cell];
    if (t.canopy || (t.elev || 0) >= h.map.canopy.top - 1) continue; h.player.x = e.x - e.dx; h.player.y = e.y - e.dy - .25; h.holdCrown(); const q = drive(h); q.go(0, 0, 2); q.go(e.dx, e.dy, HZ);
    assert.equal(h.fall, null, 'held at the rim'); assert.equal(tileAt(h).kind, 'canopyTrunk'); }
});

// Finding 2: the frame a held jump ends is still at its height. Test-only change to the map: the ground beyond an open deck edge laid as
// lava (without the robot, lava is death at once) or deep water (a swim, and the sea's waves).
for (const kind of ['lava', 'ocean']) test(`a jump off a deck that ends over ${kind} far below: the fall takes it from the jump's height (no ${kind === 'lava' ? 'death in the lava' : 'swim'} at the jump's end)`, () => {
  let n = 0;
  for (const { seed, x, y } of trees().slice(0, 4)) { const g = loadAt(seed, x, y, 45, { glider: true }), o = openEdge(g); if (!o) continue;
    for (let k = 1; k <= 5; k++) Object.assign(g.map.tiles[(o.cy + o.dy * k) * W + o.cx + o.dx * k], { kind, elev: 0, slope: false, environment: undefined, structure: undefined });
    for (const [px, py] of [[o.dx === 0 ? 1 : 0, o.dx === 0 ? 0 : 1], [o.dx === 0 ? -1 : 0, o.dx === 0 ? 0 : -1]]) for (let k = 1; k <= 5; k++) { const t = g.map.tiles[(o.cy + o.dy * k + py) * W + o.cx + o.dx * k + px]; if (t && !t.canopy && !(t.elev > 0) && !roofDecksOfTile(g.map, (o.cy + o.dy * k + py) * W + o.cx + o.dx * k + px).length) Object.assign(t, { kind, elev: 0 }); }
    g.player.x = o.cx; g.player.y = o.cy - .25; g.setRoofDeck(o.deck); const d = drive(g); d.go(0, 0, 2); d.go(o.dx, o.dy, 1, true); assert.ok(g.player.jumping, 'a jump');
    for (let i = 0; i < HZ * 3 && g.player.jumping; i++) d.go(o.dx, o.dy); d.go(o.dx, o.dy);
    const at = `${seed} ${x},${y}`; assert.equal(deaths(g), 0, `${at}: alive (${g.message})`); assert.equal(g.swimming, false, `${at}: no swim from up there`); assert.ok(g.fall || g.glide, `${at}: in the air, falling from the jump's height`);
    assert.ok((g.fall ? g.fall.from : g.glide.fallFrom) >= o.deck.level - 1e-6); assert.equal(g.player.hp, g.save.maxHp); n++; }
  assert.ok(n >= 3, `${n} edges`);
});

test('a jump high over a bog never rots her (the murk is far below)', () => {
  let n = 0;
  for (const { seed, x, y } of trees().slice(0, 4)) { const g = loadAt(seed, x, y), o = openEdge(g); if (!o) continue;
    for (let k = 1; k <= 5; k++) Object.assign(g.map.tiles[(o.cy + o.dy * k) * W + o.cx + o.dx * k], { kind: 'mireWater', elev: 0 });
    g.player.x = o.cx; g.player.y = o.cy - .25; g.setRoofDeck(o.deck); const d = drive(g); d.go(0, 0, 2); d.go(o.dx, o.dy, 1, true);
    for (let i = 0; i < HZ * 3 && g.player.jumping; i++) { d.go(o.dx, o.dy); assert.equal(g.save.rot || 0, 0, `${seed} ${x},${y}: no rot ${o.deck.level} levels up`); } n++; }
  assert.ok(n >= 3);
});

// Finding 4: what lies 20 levels under the deck no longer shapes a jump or a dodge on it.
function deckCells(g: any, wood: boolean) { const out: any[] = []; for (const d of roofDeckIndex(g.map).decks) if (d.canopy) for (const i of d.cells) { const t = g.map.tiles[i]; if (!!(t.canopy && t.skyPlatform) === wood && !(t.canopy && !t.skyPlatform) && (t.elev || 0) < d.level - 3) { let ring = true; for (const [dx, dy] of D8) { const j = (Math.floor(i / W) + Math.round(dy * 1.5)) * W + i % W + Math.round(dx * 1.5); if (!roofDecksOfTile(g.map, j).some((q: any) => q.level === d.level)) ring = false; } out.push({ i, d, ring }); } } return out; }
test('jumps from a deck: the deck\'s own length whatever is under it, the stick\'s way kept; a dodge on a deck goes where the stick points', () => {
  let wood = 0, ground = 0, diag = 0, dodges = 0;
  for (const { seed, x, y } of trees()) { const g0 = loadAt(seed, x, y);
    for (const over of [true, false]) { const c = deckCells(g0, over).find((q: any) => q.ring); if (!c) continue;
      const g = loadAt(seed, x, y); g.player.x = c.i % W; g.player.y = Math.floor(c.i / W) - .25; g.setRoofDeck(c.d); const d = drive(g); d.go(0, 0, 2); d.go(0, 0, 1, true);
      assert.ok(g.player.jumping); assert.equal(g.jumpDur, JUMP.base, `${seed} ${x},${y}: the base jump from a deck over ${over ? 'wood' : 'the ground'}`); if (over) wood++; else ground++;
      // a diagonal hop across the deck: both axes move alike all the way
      const h = loadAt(seed, x, y); h.player.x = c.i % W - .6; h.player.y = Math.floor(c.i / W) - .25 - .6; h.setRoofDeck(roofDeckAt(h.map, h.player.x + .5, h.player.y + .75) || c.d); const q = drive(h); q.go(0, 0, 2); const x0 = h.player.x, y0 = h.player.y; q.go(.7071, .7071, 1, true);
      for (let k = 0; k < 12 && h.player.jumping; k++) q.go(.7071, .7071); const mx = h.player.x - x0, my = h.player.y - y0; assert.ok(mx > .4 && Math.abs(mx - my) < .05, `${seed} ${x},${y}: a diagonal hop over ${over ? 'wood' : 'the ground'} stays diagonal (${mx.toFixed(2)}, ${my.toFixed(2)})`); diag++;
      const u = loadAt(seed, x, y); u.player.x = c.i % W - .4; u.player.y = Math.floor(c.i / W) - .25 - .4; u.setRoofDeck(roofDeckAt(u.map, u.player.x + .5, u.player.y + .75) || c.d); const v = drive(u); v.go(0, 0, 2); v.go(.7071, .7071, 1, false, true);
      assert.ok(Math.abs(u.player.dodgeX) > .3 && Math.abs(u.player.dodgeY) > .3, `${seed} ${x},${y}: the dodge keeps the diagonal (${u.player.dodgeX}, ${u.player.dodgeY})`); dodges++; } }
  assert.ok(wood >= 2 && ground >= 2 && diag >= 4 && dodges >= 4, `${wood} over wood, ${ground} over ground, ${diag}, ${dodges}`);
});

test('Jump again in a jump from a deck over the tree\'s wood, the glider found: she stays up on the canopy (never hopped onto the wood beneath)', () => {
  let n = 0; const bad: string[] = []; let T = 5000;
  for (const { seed, x, y } of trees().slice(0, 3)) { const g = loadAt(seed, x, y, 45, { glider: true });
    for (const d of roofDeckIndex(g.map).decks) if (d.canopy) for (const i of d.cells) { if (!g.map.tiles[i].canopy) continue;
      for (const [dx, dy] of D8) for (const k of [3, 6, 9, 12]) { if ((i + k) % 2) continue; n++; Object.assign(g, { fall: null, glide: null, jumpUntil: 0, skyAir: null, deckHop: false }); g.clearMoveFeel(); g.player.jumping = false; g.player.x = i % W; g.player.y = Math.floor(i / W) - .25; g.setRoofDeck(d); g.player.hp = g.player.maxHp = g.save.maxHp;
        for (let f = 0; f < 24; f++) { harmless(g); g.update(1 / HZ, inp(dx, dy, f === 0 || f === k), T += 1000 / HZ); const p = g.player, lv = Math.max(g.playerLevel(), p.jumping && g.skyAir != null ? g.skyAir : -Infinity), under = roofDecksOfTile(g.map, Math.floor(p.y + .75) * W + Math.floor(p.x + .5)).filter((q: any) => q.level <= d.level + 1);
          if (!g.fall && !g.glide && under.length && lv < Math.max(...under.map((q: any) => q.level)) - 1.5) { bad.push(`${seed} ${x},${y} (${i % W},${Math.floor(i / W)})@${d.level} way (${dx},${dy}) again at ${k}: at ${lv} under the deck`); break; } } } } }
  assert.ok(n >= 400, `${n} double jumps`); assert.deepEqual(bad.slice(0, 6), [], `${bad.length} of ${n}`);
});

test('a diagonal jump from a deck saved mid-air resumes exactly: the same path, the same landing, on the deck', () => {
  const { seed, x, y } = trees()[0], g0 = loadAt(seed, x, y), c = deckCells(g0, false).find((q: any) => q.ring) || deckCells(g0, true).find((q: any) => q.ring); assert.ok(c);
  const g = loadAt(seed, x, y); g.player.x = c.i % W - .6; g.player.y = Math.floor(c.i / W) - .25 - .6; g.setRoofDeck(roofDeckAt(g.map, g.player.x + .5, g.player.y + .75) || c.d); const d = drive(g); d.go(0, 0, 2); d.go(.7071, .7071, 1, true); d.go(.7071, .7071, 4);
  assert.ok(g.player.jumping && g.canopyLaunch === true); const snap = JSON.parse(JSON.stringify(g.exportSnapshot(d.now()))); assert.equal(snap.session.playerRuntime.jumpAir.canopyLaunch, true, 'saved');
  const r: any = new Game(migrateSave(snap), d.now()); harmless(r); assert.equal(r.canopyLaunch, true, 'restored'); assert.deepEqual([r.player.x, r.player.y], [g.player.x, g.player.y]);
  let t = d.now(); for (let k = 0; k < 20; k++) { t += 1000 / HZ; harmless(g); harmless(r); g.update(1 / HZ, inp(.7071, .7071), t); r.update(1 / HZ, inp(.7071, .7071), t); assert.deepEqual([r.player.x.toFixed(6), r.player.y.toFixed(6), r.player.jumping], [g.player.x.toFixed(6), g.player.y.toFixed(6), g.player.jumping], `frame ${k}`); }
  assert.equal(r.standingDeck()?.id ?? null, g.standingDeck()?.id ?? null); assert.equal(r.playerLevel(), g.playerLevel());
});

// ---- the sweep: every tree generation (22 to 29) ----
// From standable cells (every deck cell of every tier, and the wood up in the tree), in turn walking, a standing jump, a running jump,
// a tap jump, a dodge, a turn-back, a dodge into a jump, a coyote jump off an edge, and a buffered jump, each along one of eight ways.
// Flagged: her body passing down through a floor her feet are over (a deck or wood at or under her reach), a fall that begins over a
// floor within a step, harm or death before any real fall, a jump in position, and a jump landing that leaves her under a floor she
// should stand on. Mantle, coyote time, the jump buffer, the air budget and CHAIN are live as in play.
const MODES = ['walk', 'jump', 'runjump', 'tap', 'dodge', 'back', 'dodgejump', 'coyote', 'buffer', 'double'];
function support(g: any, x: number, y: number, reach: number) { const fx = x + .5, fy = y + .75, tx = Math.floor(fx), ty = Math.floor(fy); if (tx < 0 || ty < 0 || tx >= W || ty >= W) return { lv: -Infinity, deck: false };
  const i = ty * W + tx, t = g.map.tiles[i]; let lv = -Infinity, deck = false; for (const d of roofDecksOfTile(g.map, i)) if (d.canopy && d.level <= reach + 1e-6 && d.level > lv) { lv = d.level; deck = true; }
  const e = Number(t?.elev) || 0; if (t?.canopy && !t.blocked && e <= reach + 1e-6 && e > lv) { lv = e; deck = false; } return { lv, deck }; }
function sweepTree(make: () => any, rot: number, share = 1) {
  let g = make(); const starts: any[] = [], stacked = roofDeckIndex(g.map).stack.size > 0;
  for (const d of roofDeckIndex(g.map).decks) if (d.canopy) for (const i of d.cells) starts.push({ i, deck: d, level: d.level });
  for (let i = 0; i < W * W; i++) { const t = g.map.tiles[i]; if (t?.canopy && !t.blocked && (t.elev || 0) >= 4 && (t.skyPlatform || t.kind === 'canopyTrunk') && !roofDecksOfTile(g.map, i).some((d: any) => d.level <= (t.elev || 0) + 1)) starts.push({ i, deck: null, level: t.elev }); }
  let T = 5000; const bad: string[] = []; let trials = 0;
  const tick = (sx: number, sy: number, jump: boolean, dodge: boolean, held: boolean) => { harmless(g); g.update(1 / HZ, inp(sx, sy, jump, dodge, held), T += 1000 / HZ); };
  for (let k = 0; k < starts.length; k++) { if ((k + rot) % share) continue; const s = starts[k], dir = D8[(k * 3 + rot) % 8], mode = MODES[(k + rot * 5) % MODES.length], [dx, dy] = dir;
    Object.assign(g, { fall: null, glide: null, glideHome: null, jumpUntil: 0, skyAir: null, deckHop: false, crownHold: false, wallCling: null, wallKick: null, plunge: null, droneLift: null, keelLine: null, fallLanded: null });
    g.clearMoveFeel(); g.save.rot = 0; g.wallHolds = 0; g.aerialCasts = 0; g.airAuger = 0; const p = g.player; p.jumping = false; p.crownHold = false; p.x = s.i % W; p.y = Math.floor(s.i / W) - .25; p.footLevel = s.level; p.hp = p.maxHp = g.save.maxHp; p.stamina = p.maxStamina || p.stamina; g.setRoofDeck(s.deck);
    tick(0, 0, false, false, false); tick(0, 0, false, false, false); trials++;
    const d0 = deaths(g), rx = g.rx, ry = g.ry, label = `${mode} from (${s.i % W},${Math.floor(s.i / W)})@${s.level}${s.deck ? ` tier ${s.deck.tier || 0}` : ' wood'} way (${dx},${dy})`;
    let legit = false, wasFall = false, reach = s.level, px = p.x, py = p.y, prev = s.level, why = '', coyote = -1;
    for (let f = 0; f < 70 && !why; f++) {
      let sx = dx, sy = dy, jp = false, dg = false, held = false;
      if (mode === 'jump' && f === 0) jp = true; if (mode === 'runjump' && f === 6) jp = true; if (mode === 'tap' && f === 4) { jp = true; held = true; }
      if (mode === 'dodge' && f === 3) dg = true; if (mode === 'dodgejump') { dg = f === 3; jp = f === 7; } if (mode === 'back' && f >= 8) { sx = -dx; sy = -dy; }
      if (mode === 'buffer') jp = f === 0 || f === 12 || f === 13; if (mode === 'double') jp = f === 0 || f === 3 + (k % 4) * 3; if (mode === 'coyote' && coyote < 0 && g.fall && !legit) { coyote = f; jp = true; }
      if (f >= 30) { sx = 0; sy = 0; if (!g.fall && !p.jumping && !g.glide) break; }
      if (g.glide || (legit && f > 30)) break;
      tick(sx, sy, jp, dg, held);
      if (g.rx !== rx || g.ry !== ry) { if (!(legit || p.jumping || g.fall || g.glide)) why = 'left the section on foot'; g = make(); break; }
      const body = Math.max(g.playerLevel(), p.jumping && g.skyAir != null ? g.skyAir : -Infinity); if (g.glide) legit = true;
      if (!g.fall && !p.jumping && !g.glide) reach = body; else if (p.jumping) reach = Math.max(reach, Math.min(body, s.level + 1));
      const S = support(g, p.x, p.y, reach);
      if (g.fall && !wasFall && !legit) { const from = Number(g.fall.from); if (!p.jumping && coyote < 0 && Number.isFinite(S.lv) && S.lv >= Math.min(from, body) - (S.deck ? CANOPY_LAYER.step : .5) - 1e-6) why = `a fall began over a floor at ${S.lv} (from ${from})`; else legit = true; }
      wasFall = !!g.fall;
      if (!why && Number.isFinite(S.lv) && prev >= S.lv - .05 && body < S.lv - .3) why = `through the floor at ${S.lv} (${prev.toFixed(2)} -> ${body.toFixed(2)}) at (${p.x.toFixed(2)},${p.y.toFixed(2)})`;
      if (!why && !g.fall && !g.glide && !legit && prev - body > 1.5) { const S0 = support(g, p.x, p.y, prev); if (Number.isFinite(S0.lv) && S0.lv >= prev - 1 - 1e-6) why = `dropped ${prev} -> ${body} over a floor at ${S0.lv}`; else legit = true; }
      if (!why && !legit && Math.hypot(p.x - px, p.y - py) > 1) why = `moved ${Math.hypot(p.x - px, p.y - py).toFixed(2)} in a frame`;
      if (!why && !legit && (p.hp < p.maxHp || deaths(g) > d0)) why = `hurt (${p.maxHp - p.hp}) before any fall: ${g.message}`;
      px = p.x; py = p.y; prev = body;
    }
    if (why) { bad.push(`${label}: ${why}`); if (deaths(g) > d0 || g.player.hp <= 0) g = make(); } }
  return { bad, trials, starts: starts.length, stacked };
}
const byVersion = () => { const out: any[] = [];
  for (let v = 22; v <= 29; v++) { const pin = v + 16; let n = 0; const seen = new Set<string>();
    for (const seed of ['CLIMB18', 'GROVE-3', 'SURVEY19', 'REV-X']) { for (let y = 14; y < 150 && n < 5; y++) for (let x = 14; x < 150 && n < 5; x++) { if ((x + y) % 2 || !wonderAt(seed, x, y, 'tree') || seen.has(`${x},${y}`)) continue; const g = loadAt(seed, x, y, pin); if (g.map.canopy?.version !== v) continue; seen.add(`${x},${y}`); n++; out.push({ seed, x, y, pin, v }); } if (n >= 5) break; }
  }
  // and trees with upper tiers stacked over the crown deck (TREES_V25 on: the biggest), so the landings under and onto a tier are swept
  let t = 0; for (const seed of ['CLIMB18', 'GROVE-3', 'SURVEY19', 'REV-X']) { for (let y = 14; y < 200 && t < 4; y++) for (let x = 14; x < 200 && t < 4; x++) { if (!wonderAt(seed, x, y, 'tree') || out.some((q) => q.seed === seed && q.x === x && q.y === y)) continue; const pin = 41 + ((x + y) % 5), g = loadAt(seed, x, y, pin); if (!roofDeckIndex(g.map).stack.size) continue; t++; out.push({ seed, x, y, pin, v: g.map.canopy.version }); } if (t >= 4) break; }
  return out; };
test('the sweep: 40 trees of every generation (versions 22 to 29), every way of moving, on foot and in the robot: never through a floor, landings on the tier under her', () => {
  const S = byVersion(); assert.ok(S.length >= 40, `${S.length} trees`); const vs = new Set(S.map((q) => q.v)); assert.equal(vs.size, 8, 'every generation');
  const all: string[] = []; let trials = 0, robot = 0, tiers = 0;
  S.forEach(({ seed, x, y, pin, v }, k) => { const inRobot = k % 4 === 3, r = sweepTree(() => loadAt(seed, x, y, pin, { robot: inRobot, glider: k % 3 !== 0 }), k, 2); trials += r.trials; if (inRobot) robot += r.trials;
    if (r.stacked) tiers++; for (const b of r.bad) all.push(`v${v} ${seed} ${x},${y}${inRobot ? ' robot' : ''}: ${b}`); });
  assert.ok(trials >= 1500, `${trials} trials`); assert.ok(robot >= 300, `${robot} in the robot`); assert.ok(tiers >= 4, `${tiers} trees with stacked tiers`);
  assert.deepEqual(all.slice(0, 8), [], `${all.length} of ${trials}`);
});

// Fingerprints taken on main before this change (r1415's source), over the tiles, the tree, its decks and its paths.
const FP: Record<string, string> = { 'CLIMB18 70,14@39': '92526be5923c0cd2', 'CLIMB18 75,15@42': 'daba911799182d42', 'GROVE-3 14,14@44': '9b023bd3f2c83889', 'SURVEY19 0,0@45': '65c8f41531ed2d44' };
test('generation is untouched: sections at landscape 39 to 45 grow the same tiles, trees, decks and paths as before (fingerprints)', () => {
  for (const [key, want] of Object.entries(FP)) { const [seed, xy, pin] = key.split(/[ @]/), [x, y] = xy.split(',').map(Number), m = loadAt(seed, x, y, Number(pin)).map;
    assert.equal(createHash('sha256').update(JSON.stringify([m.canopy || null, m.canopyDecks || null, m.canopyPaths || null, m.tiles.map((t: any) => [t.kind, t.elev, t.canopy, t.walk, t.bridge, t.leaves])])).digest('hex').slice(0, 16), want, key); }
});
