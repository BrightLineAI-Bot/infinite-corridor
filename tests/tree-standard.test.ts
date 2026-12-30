// TREE_STANDARD (Tim, 2026-12-29, the standard view on the great trees): "you can still see the tops of the canopies while you're on the
// floor in standard view... it makes a lot of visual clutter"; "I was just walking... it teleported me above the screen or above the tree,
// and then I just fell to my death"; "it's still pretty much impossible to climb a great tree in standard view".
// - STD_CANOPY_BANDS (renderer.ts): the standard view draws the tree's levels by her band, as Close View's CANOPY_BANDS do.
// - The teleport: a jump from the tree's wood beside its canopy layer (game.ts holdDeckJump: a deck hop, not a canopy launch) was drawn
//   at the ground's height the moment she left the wood, the camera with her, and snapped back up when the jump ended and she fell.
//   renderer.ts canopyHopDrawn takes such a hop now (treeWoodHop). UP_GUARD (game.ts) refuses any rise on a tree's map with no cause.
// - TREE_STEER (game.ts) reads the stick as the standard view draws the climb; CLIMB_CUE (renderer.ts) draws the way up.
// Fixtures are seeds (landscape pinned at 47); nothing generated changes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave } from '../src/types.ts';
import { Game, TREE_STEER, UP_GUARD } from '../src/game.ts';
import { CANOPY_LIFT, LIFT_PER_LEVEL } from '../src/landscape.ts';
import { roofDeckIndex, roofDeckNear, roofDecksOfTile } from '../src/roof-decks.ts';
import { treeClimbRoute } from '../src/trees.ts';
import { render, STD_BANDS, STD_CANOPY_BANDS, stdCanopyAlpha, stdCanopyBands, STANDARD_VIEW_LIFT, hudLevelOf, canopyHopDrawn } from '../src/renderer.ts';

const W = 32, DT = 1 / 60, UP = LIFT_PER_LEVEL * CANOPY_LIFT, N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const TREES = [{ seed: 'CLIMB18', x: 77, y: 14 }, { seed: 'SURVEY19', x: 58, y: 26 }];
const ctx2d = () => new Proxy({ canvas: { width: 400, height: 845 }, globalAlpha: 1, measureText: () => ({ width: 10 }), getTransform: () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }), createRadialGradient: () => ({ addColorStop() {} }), createLinearGradient: () => ({ addColorStop() {} }), createPattern: () => ({}) } as any,
  { get: (t: any, k: any) => k in t ? t[k] : () => {}, set: (t: any, k: any, v: any) => { t[k] = v; return true; } });
const load = ({ seed, x, y }: any) => { const s: any = freshSave(); s.seed = seed; s.maxHp = 400; s.hp = 400; s.glider = false; s.atlas = { [`${x},${y}`]: { landscapeVersion: 47 } };
  const g: any = new Game(s, 0); g.rx = x; g.ry = y; g.loadArea('overworld', false); g.map.enemySpawns = []; g.enemies = []; g.player.hp = g.player.maxHp = 400; g.paused = false; assert.ok(g.map.canopyDecks?.length && g.map.canopy?.top, `${seed}@${x},${y} grows a great tree with a canopy layer`); return g; };
const stick = (x: number, y: number, press: string[] = []) => { const p = new Set(press); return { state: { x, y }, consume: (k: string) => { const r = p.has(k); p.delete(k); return r; }, held: () => false }; };
const reset = (g: any, x: number, y: number, deck: any = null) => { const p = g.player; Object.assign(p, { x, y, jumping: false, hp: 400, dodgeUntil: 0 }); g.fall = null; g.glide = null; g.jumpUntil = 0; g.skyAir = null; g.deckHop = false; g.canopyLaunch = false; g.wallCling = null; g.wallKick = null; g.droneLift = null; g.fallen = null; g.crownHold = false; p.crownHold = false; g.keelLine = null; g.enemies = []; g.projectiles = []; g.setRoofDeck(deck); };
const lowDeck = (g: any) => roofDeckIndex(g.map).decks.filter((d: any) => d.canopy && !d.land && !(d.tier > 0)).sort((a: any, b: any) => b.cells.length - a.cells.length)[0];

test('the standard view: the canopy is not drawn from the ground, a hint of it from the climb, all of it at the top', () => {
  const g = load(TREES[0]), c = ctx2d(), d = lowDeck(g), i = d.cells[0], route = treeClimbRoute(g.map)!.route; let t = 1e6;
  // on the ground, far under the deck
  reset(g, 16, 29); render(c, g, 400, 845, t += 16);
  assert.equal(STD_BANDS.on, true, 'the bands run on a great tree\'s map'); assert.ok(STD_BANDS.w0 > .99, 'the ground band');
  assert.equal(stdCanopyAlpha(d.level), 0, 'the canopy layer is not drawn from the ground');
  assert.equal(stdCanopyAlpha(g.map.canopy.top), 0, 'nor the crown');
  assert.equal(stdCanopyAlpha(2), 1, 'what is at her height is');
  // on the climb, partway up: what is near her whole, the stretch past it a hint, the canopy far over her nothing
  const lo = Math.min(...g.map.canopyDecks.filter((q: any) => !q.land && !(q.tier > 0)).map((q: any) => q.level)), mid = [...route].find((q) => g.map.tiles[q].elev >= STD_CANOPY_BANDS.ground.to[1] + 1 && g.map.tiles[q].elev <= lo - STD_CANOPY_BANDS.top.from[0] - 1)!, L = g.map.tiles[mid].elev; // well clear of the ground and the canopy
  reset(g, mid % W, Math.floor(mid / W) - .25); render(c, g, 400, 845, t += 16);
  assert.ok(STD_BANDS.w0 > .5, 'eased: one frame on, the ground band still holds most of it');
  for (let k = 0; k < 240; k++) render(c, g, 400, 845, t += 16);
  assert.equal(g.playerLevel(), L); assert.ok(STD_BANDS.w1 > .99, 'the climbing band');
  assert.equal(stdCanopyAlpha(L + 3), 1, 'the next steps whole');
  const hint = stdCanopyAlpha(L + STD_CANOPY_BANDS.climb.hint[1] + .5); assert.ok(hint > .2 && hint < .5, `a hint of the next stretch (${hint})`);
  assert.equal(stdCanopyAlpha(L + STD_CANOPY_BANDS.climb.out[1] + 1), 0, 'nothing far over her');
  // up on the canopy layer
  reset(g, i % W, Math.floor(i / W) - .25, d); render(c, g, 400, 845, t += 16);
  for (let k = 0; k < 240; k++) render(c, g, 400, 845, t += 16); // eased in time
  assert.ok(STD_BANDS.w2 > .95, 'the top band'); assert.ok(stdCanopyAlpha(d.level) > .97, 'the canopy whole at the top'); assert.ok(stdCanopyAlpha(d.level + 5) > .97, 'and the tier over it');
  // eased, never popped: one frame after a band change the weights have moved only part of the way
  reset(g, 16, 29); render(c, g, 400, 845, t += 16); assert.ok(STD_BANDS.w2 > .5 && STD_BANDS.w0 < .5, 'eased from the top band');
  g.presentation = { ...(g.presentation || {}), reduceMotion: true }; render(c, g, 400, 845, t += 16); assert.ok(STD_BANDS.w0 > .99, 'at once with reduced motion');
  // a capture (Close View's, the world's) draws everything
  stdCanopyBands(g, t, false, true); assert.equal(STD_BANDS.on, false); assert.equal(stdCanopyAlpha(d.level), 1);
});

test('the teleport: a jump off the wood beside the canopy layer is drawn at its height the whole way, and the HUD says so', () => {
  const g = load(TREES[0]), c = ctx2d(), T = g.map.tiles; let found = 0, overGround = 0, t = 2e6;
  for (let i = 0; i < T.length; i++) { const u = T[i]; if (!u.canopy || u.blocked || u.kind === 'canopyTrunk' || !(u.elev > 8) || !roofDeckNear(g.map, i % W + .5, Math.floor(i / W) + .5, u.elev + 1, 1)) continue;
    for (const [dx, dy] of N4) { reset(g, i % W, Math.floor(i / W) - .25); let hop = false, worst = 0, ground = false;
      for (let k = 0; k < 90; k++) { g.update(DT, stick(dx, dy, k === 1 ? ['jump'] : []), t += 16.7); if (g.fallen) break; render(c, g, 400, 845, t);
        if (g.deckHop && g.canopyLaunch !== true && g.skyAirScale > 1 && t < g.jumpUntil) { hop = true; assert.ok(canopyHopDrawn(g), 'a wood hop is drawn as a canopy hop'); worst = Math.max(worst, g.skyAir * UP - STANDARD_VIEW_LIFT.lift); assert.equal(hudLevelOf(g, W), Math.floor(g.skyAir), 'the HUD names the hop\'s height, not GROUND');
          const o = T[Math.floor(g.player.y + .75) * W + Math.floor(g.player.x + .5)]; if (o && !o.canopy && !(o.elev > 0)) ground = true; }
        if (g.fall || (k > 3 && !(t < g.jumpUntil))) break; }
      if (hop) { found++; if (ground) overGround++; assert.ok(worst < 1, `drawn at the hop's height (${worst.toFixed(2)} tiles under it at worst; over the ground it was the whole height before)`); } } }
  assert.ok(found >= 1 && overGround >= 1, `wood hops beside the canopy layer checked (${found}, ${overGround} out over the ground)`);
});

test('the guard: no rise on a tree\'s map without a cause, across a fuzz of walking, jumping and dodging; a forced one is refused', () => {
  const by: Record<string, number> = {};
  for (const tr of TREES) { const g = load(tr), T = g.map.tiles, X = roofDeckIndex(g.map), starts: any[] = []; let n = 0, t = 3e6;
    for (const d of X.decks) if (d.canopy && !d.land) for (const i of d.cells) if (n++ % 9 === 0) starts.push({ i, d });
    for (let i = 0; i < T.length; i++) if (T[i].canopy && !T[i].blocked && T[i].kind !== 'canopyTrunk' && n++ % 5 === 0) starts.push({ i, d: null });
    for (const s of starts) for (const [k, [dx, dy]] of N4.entries()) { reset(g, s.i % W, Math.floor(s.i / W) - .25, s.d); g.riseLog = [];
      for (let f = 0; f < 90; f++) { g.update(DT, stick(dx, dy, f % 30 === 4 ? [k % 2 ? 'dodge' : 'jump'] : []), t += 16.7); if (g.fallen || !(g.player.hp > 0) || g.rx !== tr.x || g.ry !== tr.y) break; }
      for (const r of g.riseLog) by[r.cause] = (by[r.cause] || 0) + 1; } }
  console.log('rises over', UP_GUARD.log, 'levels by cause:', JSON.stringify(by));
  assert.equal(by.refused || 0, 0, 'every rise had a cause');
  // a frame that sets her on a deck far over her (the bug class: footing taken from a level she never reached) is put back
  const g = load(TREES[0]), d = lowDeck(g), i = d.cells[0]; reset(g, i % W, Math.floor(i / W) - .25); g.riseLog = []; const x0 = g.player.x, y0 = g.player.y;
  assert.ok(!g.standingDeck() && g.playerLevel() < d.level - 3, 'on the ground under the deck');
  const settle = g.settleRoofDeck; g.settleRoofDeck = function (...a: any[]) { const r = settle.apply(this, a); this.setRoofDeck(d); return d; };
  g.update(DT, stick(0, 0), 4e6); g.settleRoofDeck = settle;
  assert.equal(g.riseLog.at(-1)?.cause, 'refused', 'noted'); assert.equal(g.standingDeck(), null, 'not left on the deck'); assert.equal(g.player.x, x0); assert.equal(g.player.y, y0);
  // the same rise with a cause the game knows (a blink: landBlink marks it) stands, and is noted with it
  g.settleRoofDeck = function (...a: any[]) { const r = settle.apply(this, a); this._rise.cause = 'blink'; this.setRoofDeck(d); return d; };
  g.update(DT, stick(0, 0), 4e6 + 17); g.settleRoofDeck = settle;
  assert.equal(g.riseLog.at(-1)?.cause, 'blink'); assert.equal(g.standingDeck()?.id, d.id, 'a blink up onto the deck stands');
  assert.ok(UP_GUARD.rise >= 1 && UP_GUARD.rise <= 2, 'about a level: a walk across a ramp\'s corner is two');
});

// A thumb on the standard view: it pushes at the next step of the climb as the screen draws it (each level UP tiles up the screen), from
// the drawn centre of the step she is on, with a wander (`noise`, radians, eased), and never presses Jump.
function screenClimb(g: any, noise: number, seed = 7, secs = 70) {
  const R = treeClimbRoute(g.map)!, T = g.map.tiles, route = R.route, p = g.player, first = route[0], fx0 = first % W, fy0 = Math.floor(first / W);
  const foot = N4.map(([dx, dy]) => ({ x: fx0 + dx, y: fy0 + dy })).find((q) => { const u = T[q.y * W + q.x]; return u && !u.blocked && !u.canopy && !(u.elev > 0); })!;
  reset(g, foot.x, foot.y - .25); let r = seed, err = 0, t = 5e6 + seed * 1e5, falls = 0, wasFall = false; const top = T[route[route.length - 1]].elev;
  const rnd = () => { r = (r * 1103515245 + 12345) & 0x7fffffff; return r / 0x7fffffff; };
  for (let n = 0; n < secs * 60; n++) { const fx = p.x + .5, fy = p.y + .75, here = Math.floor(fy) * W + Math.floor(fx), k = R.at[here], lv = g.playerLevel();
    const a = k >= 0 ? route[k] : null, b = route[Math.min(route.length - 1, (k >= 0 ? k : -1) + 1)], ea = a != null ? T[a].elev : 0, eb = T[b].elev;
    const ax = a != null ? a % W + .5 : Math.floor(fx) + .5, ay = (a != null ? Math.floor(a / W) + .5 : Math.floor(fy) + .5) - ea * (a != null ? UP : LIFT_PER_LEVEL);
    let gx = b % W + .5 - ax, gy = Math.floor(b / W) + .5 - eb * UP - ay; const gn = Math.hypot(gx, gy) || 1; gx /= gn; gy /= gn;
    let sx = b % W + .5 + .6 * gx - fx, sy = Math.floor(b / W) + .5 - eb * UP + .6 * gy - (fy - lv * (a != null ? UP : LIFT_PER_LEVEL)); const sn = Math.hypot(sx, sy) || 1;
    err = err * .97 + (rnd() - .5) * 2 * noise * .245; const ang = Math.atan2(sy, sx) + err; g.update(DT, stick(Math.cos(ang), Math.sin(ang)), t += 16.7);
    if (g.fall && !wasFall) falls++; wasFall = !!g.fall;
    if (g.onCanopyLayer() || g.playerLevel() >= top) return { ok: true, falls, n };
    if (g.fallen || !(p.hp > 0)) return { ok: false, falls, dead: true }; }
  return { ok: false, falls };
}

test('the standard-view climb: a thumb pushing at the drawn steps, never pressing Jump, climbs from the ground to the canopy', () => {
  let ok = 0, runs = 0, falls = 0;
  for (const tr of TREES) for (const noise of [0, .3, .6]) for (const seed of [3, 11]) { const g = load(tr), r = screenClimb(g, noise, seed); runs++; if (r.ok) ok++; falls += r.falls; }
  console.log(`standard-view climbs: ${ok}/${runs} reached the canopy, ${falls} falls`);
  assert.equal(ok, runs, 'every climb reached the canopy'); assert.equal(falls, 0, 'with no fall on the way');
  // Close View's camera turns the stick itself: the steer is off there, the stick is left as it is
  const g = load(TREES[0]), T = g.map.tiles, route = treeClimbRoute(g.map)!.route, k = [...route].findIndex((i, n) => n + 1 < route.length && Math.abs(route[n + 1] - i) === 1 && T[route[n + 1]].elev === T[i].elev + 1); // a step east or west and up
  assert.ok(k >= 0, 'a sideways step up'); const a = route[k], b = route[k + 1], mid = a; reset(g, a % W, Math.floor(a / W) - .25);
  const drawn = { x: b - a, y: -UP }, n = Math.hypot(drawn.x, drawn.y), st = g.treeSteer(drawn.x / n, drawn.y / n, DT);
  assert.ok(st, 'standard view: a push at the step as drawn is steered'); assert.ok(Math.abs(st.x) > Math.abs(st.y) * 2, 'along the step in the world (it walked her off the side before)');
  assert.equal(g.treeSteer(b - a, 0, DT), null, 'a push straight at the step in the world is hers as it is'); g.stickYaw = () => 0; assert.equal(g.standardStick(), false, 'a camera\'s yaw: not the standard view');
  // pushed nowhere near a step (straight off the side the screen shows no step on), the stick is left alone
  delete g.stickYaw; let left = 0; for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1], [.7, .7], [-.7, .7], [.7, -.7], [-.7, -.7]]) if (g.treeSteer(x, y, DT) === null) left++;
  assert.ok(left >= 1 && left < 8, `some pushes are steered and some left alone (${left} of 8 left)`);
  assert.ok(TREE_STEER.cos > 0 && TREE_STEER.reach > 1, 'a forgiving cone and reach');
});
