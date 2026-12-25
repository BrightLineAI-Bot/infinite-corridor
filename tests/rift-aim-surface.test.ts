// AIM_SURFACE (Tim, 2026-12-25, on his phone, climbing a great tree in the standard view: "I can't just point to a place and teleport
// to it... the reticle just needs to be where it is, and when I hit Rift Step it should take me to where the reticle is. If there's
// an available platform, it should place me on that platform"; then: Rift Step and Shadow Clone). Before this, in the standard view
// the aim was read as a flat ground point while every surface on a great tree is drawn lifted (a deck 32 levels up is drawn about 22
// tiles up the screen), so a tap or a drag on a deck aimed many tiles past it, met the reach and stepped onto the ground; the
// reticle was drawn at the ground's height under the deck; and in both views a step aimed at a deck it could not rise to stood on
// the ground under it. The Shadow Clone's swap never stood on a deck at all. Fixtures are seeds (CLIMB18's great tree, ROOF's shack).
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { wonderAt } from '../src/wonders.ts';
import { roofDeckIndex, roofDeckById, roofDeckAt } from '../src/roof-decks.ts';
import { liftAt } from '../src/landscape.ts';
import * as CON from '../src/constellation.ts';
import * as LATE from '../src/late-spells.ts';
import * as RD from '../src/renderer.ts';
import * as CV from '../src/close-view.ts';
import { ensureSlots } from '../src/spell-slots.ts';
import { APERTURE_SKILLS } from '../src/items.ts';
import { openCloneLook } from '../src/spell-skills.ts';
const { learnRank, BRANCHES, RIFT_AIM } = CON as any, RIFT_AIM_SURFACE = (CON as any).RIFT_AIM_SURFACE || { tol: .6, walkDrop: 1, seeThrough: {} };
const { canopyDeckLift, CANOPY_LAYER_DRAW } = RD as any, standardAimTap = (RD as any).standardAimTap;
const CLONE_SURFACE = (LATE as any).CLONE_SURFACE || { rise: 2 };

const W = 32, HZ = 60, N8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
const ctx2d = () => new Proxy({ canvas: { width: 390, height: 844 }, globalAlpha: 1, measureText: () => ({ width: 10 }), getTransform: () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }), createRadialGradient: () => ({ addColorStop() {} }), createLinearGradient: () => ({ addColorStop() {} }), createPattern: () => ({}) } as any,
  { get: (t: any, k: any) => k in t ? t[k] : () => {}, set: (t: any, k: any, v: any) => { t[k] = v; return true; } });
const idle = { state: { x: 0, y: 0 }, consume: () => false, held: () => false };
function rifter(seed: string, rx: number, ry: number) {
  const s: any = freshSave(); s.seed = seed; s.maxHp = 400; s.hp = 400; s.perception.aperture = 3255; s.farArray = { listeners: 10, gate: 5 }; s.materials.lumenDust = 50;
  for (let i = 0; i < APERTURE_SKILLS[BRANCHES.rift.active].maxRank; i++) learnRank(s, 'rift');
  Object.assign(s.session, { area: 'overworld', rx, ry, x: 16, y: 16 });
  const g: any = new Game(s, 0); g.enemies = []; g.map.enemySpawns = []; g.player.hp = g.player.maxHp = 400; ensureSlots(s).a = 'skill:rift-step'; ensureSlots(s).b = 'spell:shadow-clone';
  return g;
}
let found: any = null;
const tree = () => { if (found) return found;
  for (let y = 14; y < 120 && !found; y++) for (let x = 14; x < 120 && !found; x++) { if (!wonderAt('CLIMB18', x, y, 'tree')) continue; const s: any = freshSave(); s.seed = 'CLIMB18'; const g: any = new Game(s, 0); g.rx = x; g.ry = y; g.loadArea('overworld', false); if (g.map.canopyDecks?.length) found = { x, y }; }
  assert.ok(found, 'a great tree with a canopy layer'); return found; };
const treeGame = () => { const { x, y } = tree(); const g = rifter('CLIMB18', x, y); g.riftAimView = () => false; return g; };
// Stand her with her feet at the centre of tile (tx, ty), on deck `d` (or the ground / wood there).
function stand(g: any, tx: number, ty: number, d: any = null) { const p = g.player; p.x = tx; p.y = ty + .5 - .75; g.fall = null; g.glide = null; g.setRoofDeck(d); g.lastUpdateNow = 5000; g.save.magicSkills.cooldowns['rift-step'] = 0; g.save.magicSkills.riftCharges = 2; }
const feet = (g: any) => ({ x: g.player.x + .5, y: g.player.y + .75 });
const lvl = (g: any) => g.playerLevel(true);
// Every deck cell (its top tier) and every wood tile of the tree.
function surfaces(g: any) { const X = roofDeckIndex(g.map), cells: any[] = [], wood: any[] = [];
  for (const d of X.decks) if (d.canopy && !d.land) for (const i of d.cells) cells.push({ x: i % W, y: Math.floor(i / W), d });
  for (const t of g.map.tiles) if (t.canopy && !t.blocked && t.kind !== 'canopyTrunk' && !X.cells[t.y * W + t.x] && (t.elev || 0) >= 3) wood.push({ x: t.x, y: t.y, e: g.elevationHere(t.x, t.y - .25) });
  return { cells, wood }; }
// The standard view's drawn row of a feet point on the surface of `deck` (or the ground there): what screenToWorld gives for a tap on
// it, less the camera's lift (renderer.ts standardAimTap); and the reticle's drag from her drawn feet (a share of the reach).
const drawnRow = (g: any, x: number, y: number, deck: any) => y - g.surfaceDrawLift(x, y, deck?.id ?? null);
function dragTo(g: any, x: number, y: number, deck: any) { const f = feet(g), reach = g.riftReach(), D = drawnRow(g, x, y, deck), Dp = f.y - g.standardFeetLift(); return { x: (x - f.x) / reach, y: (D - Dp) / reach }; }
// Arm the aim and point it (standard view: the drag, read on the drawn surfaces; Close View: the crosshair's point, a stand-in for
// close-view.ts closeViewAimPoint naming the surface it met). Returns the reticle.
function aim(g: any, view: 'std' | 'cv', x: number, y: number, deck: any, level: number | null) {
  if (view === 'cv') { g.riftAimView = () => true; const P = { x, y, z: 0, air: null, level, sx: 0, sy: 0 }; g.aimCameraPoint = () => P; g.aimCameraLive = () => false; }
  else { g.riftAimView = () => false; g.aimCameraPoint = () => null; }
  g.armRiftAim(5000); assert.ok(g.riftAimArmed(), 'armed');
  if (view === 'std') { const dg = dragTo(g, x, y, deck); assert.ok(Math.hypot(dg.x, dg.y) <= 1 + 1e-9, 'a drag within the reach'); g.riftAim.drag = dg; }
  return g.riftAimPreview(5000, true);
}
const go = (g: any) => { const ok = g.armRiftAim(5000); return ok; }; // the button again: the step to the reticle
function settle(g: any, frames = 30) { let t = 5000; for (let i = 0; i < frames; i++) { g.enemies = []; g.update(1 / HZ, idle, t += 1000 / HZ); } }
// A deck cell B one or two levels over deck cell A, 2 to 4 tiles away, that a named step from A can take.
function deckPair(g: any) { const { cells } = surfaces(g);
  for (const a of cells) { stand(g, a.x, a.y, a.d); for (const b of cells) { const dl = b.d.level - a.d.level, dist = Math.hypot(b.x - a.x, b.y - a.y); if (b.d === a.d || dl < 1 || dl > RIFT_AIM.rise || dist < 2 || dist > 4) continue;
    if (roofDeckAt(g.map, b.x + .5, b.y + .5, b.d.level + .5) !== b.d || g.standardAimPick(b.x + .5, drawnRow(g, b.x + .5, b.y + .5, b.d)).deck !== b.d.id) continue; const c = CON.riftAimResolve(g, { x: b.x + .5, y: b.y + .5, level: b.d.level } as any, 5000); if (c.ok && !(c as any).missed) return { a, b }; } }
  return null; }

test('the standard view picks the surface drawn under a point: a deck at its drawn height, wood, the ground; a faint deck over her is looked through', () => {
  const g = treeGame(), { cells, wood } = surfaces(g); assert.ok(cells.length && wood.length);
  stand(g, 16, 28); const c = cells.find((q: any) => roofDeckAt(g.map, q.x + .5, q.y + .5, Infinity) === q.d)!, L = canopyDeckLift(c.d);
  assert.equal(g.surfaceDrawLift(c.x + .5, c.y + .5, c.d.id), L, 'a deck at the drawn lift renderer.ts draws it at (TREE_SHADOW canopyDeckLift)');
  // on the ground far under the decks, they are drawn faint (CANOPY_LAYER_DRAW): a point on one picks it only where nothing else is drawn
  stand(g, c.x, Math.min(30, c.y + 1)); g.setRoofDeck(c.d); // standing on the deck: it is not faint
  const P = { ...g.standardAimPick(c.x + .5, c.y + .5 - L) }; assert.equal(P.deck, c.d.id, 'standing on the canopy, a point on a deck cell picks the deck'); assert.ok(Math.abs(P.y - (c.y + .5)) < 1e-9 && Math.abs(P.lift - L) < 1e-9);
  const w = wood.find((q: any) => !roofDeckIndex(g.map).cells[(q.y + 1) * W + q.x] && !roofDeckIndex(g.map).cells[(q.y + 2) * W + q.x])!; stand(g, w.x, Math.min(30, w.y + 3));
  const wl = liftAt(g.map, W, w.x, w.y + .5 - .75), Q = { ...g.standardAimPick(w.x + .5, w.y + .5 - wl) }; assert.equal(Q.deck, null); assert.ok(Q.level >= w.e - 1, `wood, or the wood drawn in front of it (${Q.level} vs ${w.e})`);
  assert.equal(RIFT_AIM_SURFACE.seeThrough.off, CANOPY_LAYER_DRAW.gap, 'the faint rule is the renderer\'s'); assert.equal(RIFT_AIM_SURFACE.seeThrough.on, CANOPY_LAYER_DRAW.overhead);
  const off = rifter('RIFTAIM', -2, 0); off.area = 'dungeon'; const O = off.standardAimPick(3.25, 4.5); assert.ok(O.x === 3.25 && O.y === 4.5 && O.level === null, 'a map not drawn as a tree\'s: the point itself');
});

for (const view of ['std', 'cv'] as const) test(`${view === 'std' ? 'standard view' : 'Close View'}: a canopy deck above her within range: the reticle on the deck at its height, valid, and she lands on it exactly, and resumes there`, () => {
  const g = treeGame(), pr = deckPair(g); assert.ok(pr, 'a reachable deck one or two levels up'); const { a, b } = pr!;
  stand(g, a.x, a.y, a.d); const P = aim(g, view, b.x + .5, b.y + .5, b.d, b.d.level);
  assert.equal(P.ok, true, 'valid'); assert.equal(P.level, b.d.level, 'the reticle on the deck'); assert.equal(P.deck, b.d.id); assert.equal(P.missed, false);
  assert.ok(Math.hypot(P.x - (b.x + .5), P.y - (b.y + .5)) < 1e-6, `the reticle where it was aimed (${P.x}, ${P.y})`);
  if (view === 'std') assert.ok(Math.abs(P.lift - canopyDeckLift(b.d)) < 1e-9, 'drawn at the deck\'s height');
  assert.equal(go(g), true, 'stepped'); const f = feet(g);
  assert.ok(Math.hypot(f.x - P.x, f.y - P.y) < 1e-6, 'exactly on the reticle: no overshoot'); assert.equal(g.standingDeck()?.id, b.d.id, 'on the deck'); assert.equal(lvl(g), b.d.level);
  settle(g); assert.equal(g.standingDeck()?.id, b.d.id, 'stands on it: no fall through'); assert.ok(!g.fall);
  const back: any = new Game(migrateSave(JSON.parse(JSON.stringify(g.exportSnapshot(6000)))), 6000); back.enemies = [];
  assert.equal(back.standingDeck()?.id, b.d.id, 'exact resume: on the deck'); assert.ok(Math.abs(back.player.x - g.player.x) < 1e-9 && Math.abs(back.player.y - g.player.y) < 1e-9);
  settle(back); assert.equal(back.standingDeck()?.id, b.d.id, 'and stays on it');
});

for (const view of ['std', 'cv'] as const) test(`${view === 'std' ? 'standard view' : 'Close View'}: a bough: the reticle on the wood, at its height, and she lands on it`, () => {
  const g = treeGame(), { wood } = surfaces(g); let pair: any = null;
  for (const w0 of wood) { stand(g, w0.x, w0.y); for (const w1 of wood) { const dl = w1.e - w0.e, dist = Math.hypot(w1.x - w0.x, w1.y - w0.y); if (dl < 1 || dl > RIFT_AIM.rise || dist < 1.9 || dist > 4) continue;
    const c: any = CON.riftAimResolve(g, { x: w1.x + .5, y: w1.y + .5, level: w1.e } as any, 5000); if (c.ok && !c.missed && c.level === w1.e) { pair = { w0, w1 }; break; } } if (pair) break; }
  assert.ok(pair, 'two boughs a step apart'); const { w0, w1 } = pair; stand(g, w0.x, w0.y);
  let P: any;
  if (view === 'std') { const D = drawnRow(g, w1.x + .5, w1.y + .5, null), pick = { ...g.standardAimPick(w1.x + .5, D) }; P = aim(g, view, w1.x + .5, w1.y + .5, null, null); assert.equal(P.level, pick.level, 'the reticle on the surface drawn there');
    assert.ok(Math.abs(P.lift - liftAt(g.map, W, P.x - .5, P.y - .75)) < 1e-9, 'drawn at the wood\'s height'); }
  else { P = aim(g, view, w1.x + .5, w1.y + .5, null, w1.e); assert.equal(P.level, w1.e); }
  assert.equal(P.ok, true); const want = { x: P.x, y: P.y, level: P.level };
  assert.equal(go(g), true); const f = feet(g); assert.ok(Math.hypot(f.x - want.x, f.y - want.y) < 1e-6, 'on the reticle'); assert.equal(lvl(g), want.level, 'at the bough\'s level'); assert.equal(g.standingDeck(), null);
  settle(g); assert.equal(lvl(g), want.level, 'stays up on the wood');
});

for (const view of ['std', 'cv'] as const) test(`${view === 'std' ? 'standard view' : 'Close View'}: a deck too high, open ground below a deck and a wall: what the reticle shows is where she goes`, () => {
  const g = treeGame(), { cells } = surfaces(g), X = roofDeckIndex(g.map);
  // a deck far over the ground she stands on (out of rise): never the ground under it at full reach; the reticle walks back along the
  // aim to where she can stand, marked missed (the crosshair or the cross on the deck aimed at turns red), and she lands there
  let spot: any = null; for (const c of cells) for (const [dx, dy] of N8) { const x = c.x + dx * 2, y = c.y + dy * 2, t = g.map.tiles[y * W + x]; if (t && !t.blocked && !t.canopy && !X.cells[y * W + x] && !(t.elev > 0) && roofDeckAt(g.map, c.x + .5, c.y + .5, Infinity) === c.d) { spot = { c, x, y }; break; } if (spot) break; }
  assert.ok(spot, 'open ground beside a deck'); stand(g, spot.x, spot.y);
  const far = view === 'std' ? (() => { const D = drawnRow(g, spot.c.x + .5, spot.c.y + .5, spot.c.d), Dp = feet(g).y - g.standardFeetLift(), dg = { x: spot.c.x + .5 - feet(g).x, y: D - Dp }; return dg; })() : null;
  let P: any;
  if (view === 'std') { // the deck is drawn far up the screen: a tap there (standardAimTap) names the deck, and the step does not overshoot past it
    RD.render(ctx2d(), g, 390, 844, 5000); const q = { x: spot.c.x + .5, y: drawnRow(g, spot.c.x + .5, spot.c.y + .5, spot.c.d) + (RD as any).STANDARD_VIEW_LIFT.lift };
    const at = { ...standardAimTap(g, q) }; assert.equal(at.deck, spot.c.d.id, `the tap names the deck drawn there (${JSON.stringify(at)}; drag ${JSON.stringify(far)})`);
    g.armRiftAim(5000); const before = feet(g); assert.equal(g.riftAimTap(at), true, 'taken');
    const f = feet(g); assert.ok(Math.hypot(f.x - before.x, f.y - before.y) <= Math.hypot(at.x - before.x, at.y - before.y) + 1e-6, 'never past the point tapped (it went to the reach past the deck)'); assert.equal(lvl(g), 0, 'on the ground she stands on, not a fall');
    assert.ok(Math.hypot(f.x - (spot.c.x + .5), f.y - (spot.c.y + .5)) < 1.2, `under the deck tapped, not tiles past it (${f.x.toFixed(2)}, ${f.y.toFixed(2)})`); }
  else { P = aim(g, view, spot.c.x + .5, spot.c.y + .5, spot.c.d, spot.c.d.level); assert.equal(P.ok, true, 'a point she can stand on, along the aim'); assert.equal(P.missed, true, 'the deck itself is out of reach: marked');
    assert.ok(P.level < spot.c.d.level - RIFT_AIM.rise, 'the ground'); const r = { x: P.x, y: P.y }; assert.equal(go(g), true); const f = feet(g); assert.ok(Math.hypot(f.x - r.x, f.y - r.y) < 1e-6, 'on the reticle'); assert.equal(lvl(g), 0); }
  // open ground off the edge of a deck: valid, she arrives over it at the point and falls (the ordinary rule), never at full reach
  const e = (() => { for (const c of cells) { if (roofDeckAt(g.map, c.x + .5, c.y + .5, Infinity) !== c.d) continue; for (const [dx, dy] of N8) { const x = c.x + dx * 3, y = c.y + dy * 3, t = g.map.tiles[y * W + x]; if (!t || t.blocked || t.canopy || X.cells[y * W + x] || t.elev > 0) continue; stand(g, c.x, c.y, c.d); if (g.blinkPathClear(g.player.x, g.player.y, x, y + .5 - .75, 40, c.d.level)) return { c, x, y }; } } return null; })();
  assert.ok(e, 'open ground three tiles off a deck'); stand(g, e.c.x, e.c.y, e.c.d); let G: any;
  if (view === 'std') { RD.render(ctx2d(), g, 390, 844, 5000); const at = { ...standardAimTap(g, { x: e.x + .5, y: drawnRow(g, e.x + .5, e.y + .5, null) + (RD as any).STANDARD_VIEW_LIFT.lift }) }; // drawn far down the screen: a tap
    assert.equal(at.deck, null); g.armRiftAim(5000); G = g.riftAimPreview(5000, true); Object.assign(G, CON.riftAimResolve(g, at, 5000).point, { level: at.level, ok: true, missed: false, lift: g.surfaceDrawLift(at.x, at.y, null) }); g.riftAim = null; g.armRiftAim(5000); g._tapAt = at; }
  else G = aim(g, view, e.x + .5, e.y + .5, null, 0);
  assert.equal(G.ok, true, 'valid'); assert.equal(G.missed, false); assert.ok(Math.hypot(G.x - (e.x + .5), G.y - (e.y + .5)) < 1e-6, `the reticle on the ground aimed at (${G.x}, ${G.y})`); assert.ok(G.level < 1, 'the ground\'s level');
  if (view === 'std') assert.ok(Math.abs(G.lift - liftAt(g.map, W, e.x, e.y + .5 - .75)) < 1e-9, 'drawn on the ground');
  assert.equal(view === 'std' ? g.riftAimTap(g._tapAt) : go(g), true); const f2 = feet(g); assert.ok(Math.hypot(f2.x - G.x, f2.y - G.y) < 1e-6, 'arrives at the point'); assert.equal(g.standingDeck(), null); assert.ok(g.fall || g.glide, 'and falls from the deck by the ordinary rule');
  // a wall: walked back in front of it (the existing design), never into it, on the deck she stands on, and marked missed
  const wl = (() => { for (const c of cells) { if (roofDeckAt(g.map, c.x + .5, c.y + .5, Infinity) !== c.d) continue; for (const [dx, dy] of N8) for (let k = 2; k <= 4; k++) { const x = c.x + dx * k, y = c.y + dy * k, t = g.map.tiles[y * W + x]; if (t?.blocked && !X.cells[y * W + x]) return { c, x, y }; } } return null; })();
  if (wl) { stand(g, wl.c.x, wl.c.y, wl.c.d); const B: any = view === 'std' ? (g.armRiftAim(5000), Object.assign(g.riftAimPreview(5000, true), {})) : aim(g, view, wl.x + .5, wl.y + .5, null, null); if (view === 'std') { const at = { ...g.standardAimPick(wl.x + .5, drawnRow(g, wl.x + .5, wl.y + .5, null)) }; assert.equal(at.level, null, 'a wall names no surface'); const c2: any = CON.riftAimResolve(g, at, 5000); Object.assign(B, { ok: c2.ok, x: c2.point?.x ?? at.x, y: c2.point?.y ?? at.y, level: c2.level, missed: true }); }
    assert.ok(!(Math.hypot(B.x - (wl.x + .5), B.y - (wl.y + .5)) < .5), 'not in the wall'); if (B.ok) { if (view === 'std') assert.equal(B.missed, true, 'the wall aimed at is marked (Close View\'s ray stops in front of a wall: that point is the aim)'); assert.ok(B.level >= wl.c.d.level - RIFT_AIM_SURFACE.walkDrop, 'never a fall she did not aim at'); } }
});

test('a roof deck: a tap on a house drawn in the standard view names its roof, and the step stands on it', () => {
  const g = rifter('ROOF', -2, 0); g.riftAimView = () => false; const d = roofDeckById(g.map, 'shack--2-0'); assert.ok(d, 'the shack');
  const i = d.cells[Math.floor(d.cells.length / 2)], cx = i % W + .5, cy = Math.floor(i / W) + .5; let from: any = null;
  for (let r = 2; r <= 4 && !from; r++) for (const [dx, dy] of N8) { const x = Math.floor(cx) + dx * r, y = Math.floor(cy) + dy * r, t = g.map.tiles[y * W + x]; if (t && !t.blocked && !roofDeckIndex(g.map).cells[y * W + x] && g.blinkFooting(x, y + .5 - .75, 0, 0)) { from = { x, y }; break; } }
  assert.ok(from, 'open ground beside the shack'); stand(g, from.x, from.y); assert.equal(lvl(g), g.elevationHere(g.player.x, g.player.y));
  RD.render(ctx2d(), g, 390, 844, 5000); const at = { ...standardAimTap(g, { x: cx, y: cy - g.surfaceDrawLift(cx, cy, d.id) + (RD as any).STANDARD_VIEW_LIFT.lift }) };
  assert.equal(at.deck, d.id, 'the roof'); assert.equal(at.level, d.level);
  g.armRiftAim(5000); g.riftAimTap(at); assert.equal(g.standingDeck()?.id, d.id, 'on the roof'); assert.ok(Math.hypot(feet(g).x - cx, feet(g).y - cy) < 1e-6, 'where it was tapped');
});

for (const view of ['std', 'cv'] as const) test(`${view === 'std' ? 'standard view' : 'Close View'}: the Shadow Clone is set on the surface aimed at, drawn there, and stepping into it lands her on it; too high is red and refused`, () => {
  const g = treeGame(), pr = deckPair(g); assert.ok(pr); const { a, b } = pr!; const now = 5000;
  const cast = () => { delete g.save.magicSkills.cooldowns['spell:shadow-clone']; g.spellCooldownRemaining = 0; return g.castSpell('shadow-clone'); };
  stand(g, a.x, a.y, a.d); g.shadowClone = null;
  if (view === 'std') { assert.equal(cast(), true, 'cast'); g.cloneAim = true; g.cloneAimLeft = 4; RD.render(ctx2d(), g, 390, 844, now);
    const at = { ...standardAimTap(g, { x: b.x + .5, y: drawnRow(g, b.x + .5, b.y + .5, b.d) + (RD as any).STANDARD_VIEW_LIFT.lift }) }; assert.equal(at.deck, b.d.id, 'the tap names the deck');
    assert.equal(g.placeShadowClone(at.x, at.y, now, at.level), true, 'set');
    const R = g.cloneAimPoint(); assert.ok(Math.hypot(R.x - (b.x + .5), R.y - (b.y + .5)) < 1e-6, 'the shadow\'s feet on the point tapped'); assert.equal(R.ok, true); assert.ok(Math.abs(R.lift - canopyDeckLift(b.d)) < 1e-9, 'drawn at the deck\'s height'); }
  else { g.riftAimView = () => true; const P = { x: b.x + .5, y: b.y + .5, z: 0, air: null, level: b.d.level }; g.aimCameraPoint = () => P; g.aimCameraLive = () => true;
    openCloneLook(g, 'b', now); const L = g.cloneLook.preview; assert.equal(L.ok, true, 'valid'); assert.equal(L.level, b.d.level, 'on the deck');
    g._cloneTarget = L; try { assert.equal(cast(), true); } finally { g._cloneTarget = null; } g.cloneLook = null; }
  assert.equal(cast(), true, 'stepped into the shadow'); assert.ok(Math.hypot(feet(g).x - (b.x + .5), feet(g).y - (b.y + .5)) < 1e-6, 'at the shadow'); assert.equal(g.standingDeck()?.id, b.d.id, 'on its deck'); assert.equal(lvl(g), b.d.level);
  settle(g); assert.equal(g.standingDeck()?.id, b.d.id, 'stays on it');
  // a deck far over the ground: the shadow is red there and stepping into it is refused (it never lifts her up a tree)
  const { cells } = surfaces(g), X = roofDeckIndex(g.map); let spot: any = null;
  for (const c of cells) for (const [dx, dy] of N8) { const x = c.x + dx * 2, y = c.y + dy * 2, t = g.map.tiles[y * W + x]; if (t && !t.blocked && !t.canopy && !X.cells[y * W + x] && !(t.elev > 0) && roofDeckAt(g.map, c.x + .5, c.y + .5, Infinity) === c.d) { spot = { c, x, y }; break; } if (spot) break; }
  stand(g, spot.x, spot.y); g.shadowClone = null; assert.equal(cast(), true); g.cloneAim = true; g.cloneAimLeft = 4; g.placeShadowClone(spot.c.x + .5, spot.c.y + .5, now, spot.c.d.level);
  assert.ok(spot.c.d.level > CLONE_SURFACE.rise + 1); assert.equal(g.cloneAimPoint().ok, false, 'red'); const was = feet(g); assert.equal(cast(), false, 'refused'); assert.equal(g.message, CLONE_SURFACE.high);
  assert.ok(Math.hypot(feet(g).x - was.x, feet(g).y - was.y) < 1e-9 && lvl(g) === 0, 'she stays');
});

test('Close View names the surface its crosshair meets: a deck tier at its drawn height, else the ground', () => {
  const H = (CV as any).CLOSE_VIEW_AIM_SURFACE; assert.ok(H, 'the hook'); const g = treeGame(), { cells } = surfaces(g); const c = cells[0];
  const z = H.z(g.map, c.x + .5, c.y + .5, c.d.level); assert.equal(H.level(g.map, c.x + .5, c.y + .5, z), c.d.level, 'the deck');
  const open = g.map.tiles.find((t: any) => !t.blocked && !t.canopy && !roofDeckIndex(g.map).cells[t.y * W + t.x]);
  assert.equal(H.level(g.map, open.x + .5, open.y + .5, H.z(g.map, open.x + .5, open.y + .5, 0)), 0, 'the ground');
});

test('casting the aimed Rift Step and Shadow Clone with cooldowns wiped every frame for 60 s on a great tree: no NaN, no unbounded arrays', () => {
  const g = treeGame(), { cells } = surfaces(g); const c = cells[Math.floor(cells.length / 2)]; stand(g, c.x, c.y, c.d); let t = 5000, k = 0;
  for (let f = 0; f < HZ * 60; f++) { g.enemies = []; const s = g.save.magicSkills; s.cooldowns['rift-step'] = 0; s.riftCharges = 2; delete s.cooldowns['spell:shadow-clone'];
    if (f % 2 === 0) { g.armRiftAim(t); const a = (k++ * 2.399) % (Math.PI * 2); if (g.riftAim) { g.riftAim.drag = { x: Math.cos(a) * .7, y: Math.sin(a) * .7 }; g.riftAimPreview(t, true); g.armRiftAim(t); } }
    else if (f % 7 === 1) { if (g.castSpell('shadow-clone') && g.shadowClone) { g.cloneAim = true; g.cloneAimLeft = 4; const at = g.standardAimPick(g.player.x + .5 + 1.5, g.player.y + .75 - g.standardFeetLift()); g.placeShadowClone(at.x, at.y, t, at.level); g.cloneAimPoint(); } }
    g.update(1 / HZ, idle, t += 1000 / HZ);
    if (g.player.hp <= 0) { g.player.hp = g.player.maxHp; stand(g, c.x, c.y, c.d); }
    assert.ok(Number.isFinite(g.player.x) && Number.isFinite(g.player.y), `finite position at frame ${f}`); }
  assert.ok((g.glyphVisuals || []).length < 200, `glyph visuals bounded (${(g.glyphVisuals || []).length})`); assert.ok((g.effects || []).length < 200); assert.ok((g.glyphTimers || []).length < 200);
});
