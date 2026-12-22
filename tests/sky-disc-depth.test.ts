// SKY_DISC_DEPTH (Tim, 2026-12-22): "the skyway platforms you jump across... you pop through them. When you're beneath them on the
// ground, they should be in the foreground. But once you jump and you're in the air at the right level, you should be in front. You
// should know where your character is going to land... like Super Mario would." Layering by height with hysteresis, and the jump's
// shadow on the surface it would land on. Presentation only: the jumps themselves are the game's (sky-discs-587, sky-hop-landing-759).
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { skylandSection } from '../src/skylands.ts';
import { LIFT_PER_LEVEL } from '../src/landscape.ts';
import { SKY_DISC_DEPTH, discAboveNext, discPlayerHeight, discLandingLevel, discPlayerSortY, discLift } from '../src/renderer.ts';

const key = (d) => d.y - .75 + d.r; // a disc's sort key: its front edge (renderer.ts draws.push)
const DISCS = [{ x: 10, y: 10, r: 1.15, level: 1 }, { x: 10, y: 7.4, r: 1.15, level: 2 }, { x: 7.4, y: 7.4, r: 1.15, level: 3 }];
const fake = (over = {}) => ({ map: { skyDiscs: DISCS }, skyLevel: 0, jumpUntil: 0, ...over });
const at = (fx, fy) => ({ x: fx - .5, y: fy - .75 });
const front = (g, p, h, d) => discPlayerSortY(g, p, h) > key(d); // is the Wayfarer drawn after (in front of) disc d?

test('the hysteresis step: in at the top less `enter`, out only below the top less `leave`', () => {
  const D = SKY_DISC_DEPTH; assert.ok(D.enter > 0 && D.leave > D.enter && D.leave < 1);
  assert.equal(discAboveNext(false, 1 - D.enter + 1e-9, 1), true);
  assert.equal(discAboveNext(false, 1 - D.enter - .01, 1), false);
  assert.equal(discAboveNext(true, 1 - D.enter - .01, 1), true, 'once above, a little under the top keeps her above');
  assert.equal(discAboveNext(true, 1 - D.leave - .01, 1), false);
  // a height wobbling across the top less `enter` (and back) never flips more than once
  let was = false, flips = 0; for (let i = 0; i < 200; i++) { const h = 1 - D.enter + Math.sin(i * 1.7) * (D.leave - D.enter) * .45; const now = discAboveNext(was, h, 1); if (now !== was) flips++; was = now; }
  assert.ok(flips <= 1, `flips ${flips}`);
});

test('on the ground beneath a disc, the disc is drawn in front of her', () => {
  const g = fake(), d = DISCS[0];
  for (const [fx, fy] of [[d.x, d.y], [d.x + .8, d.y + .5], [d.x - .9, d.y - .6]]) assert.equal(front(g, at(fx, fy), 0, d), false, `${fx},${fy}`);
  assert.equal(front(fake(), at(DISCS[2].x, DISCS[2].y), 1.24, DISCS[2]), false, 'a disc high above a ground jump (its peak) stays in front');
});

test('in the air at or above a disc top (rising to it, standing on it, hopping from it) she is drawn in front', () => {
  const d1 = DISCS[0], d2 = DISCS[1];
  // rising through disc 1 from beneath it, the feet inside its footprint
  const g = fake(); assert.equal(front(g, at(d1.x, d1.y), .5, d1), false);
  assert.equal(front(g, at(d1.x, d1.y), 1 - SKY_DISC_DEPTH.enter + .01, d1), true);
  // standing on disc 2, anywhere on it (the 587 rule)
  for (const [fx, fy] of [[d2.x, d2.y], [d2.x + 1.1, d2.y], [d2.x, d2.y - 1.1]]) assert.equal(front(fake({ skyLevel: 2 }), at(fx, fy), 2, d2), true);
  // a hop that leaves disc 2 sideways, over the gap at its height: still in front of the disc it left (it covered her before)
  const h = fake({ skyLevel: 2 }); front(h, at(d2.x, d2.y), 2, d2);
  for (const dx of [1.2, 1.4, 1.6]) assert.equal(front(h, at(d2.x + dx, d2.y), 2.3, d2), true, `dx ${dx}`);
  // leaving it northwards over the gap, still above disc 1 to the south and disc 2 behind her
  assert.equal(front(fake({ skyLevel: 1 }), at(d1.x, d1.y - 1.3), 1.4, d1), true);
});

test('falling below a disc top puts the disc in front again, and never flip-flops on the way', () => {
  const d = DISCS[0], g = fake(), p = at(d.x, d.y); const seen = [];
  for (let i = 0; i <= 40; i++) { const h = 1.4 - i * .04; seen.push(front(g, p, h, d)); } // 1.4 down to -0.2
  const changes = seen.filter((v, i) => i && v !== seen[i - 1]).length; assert.equal(changes, 1); assert.equal(seen[0], true); assert.equal(seen.at(-1), false);
  const out = seen.indexOf(false), hOut = 1.4 - out * .04; assert.ok(hOut < 1 - SKY_DISC_DEPTH.leave + 1e-9 && hOut > 1 - SKY_DISC_DEPTH.leave - .05, `out at ${hOut}`);
});

test('her own sort key is untouched away from the discs and in front of them; a new map forgets the old bits', () => {
  const g = fake(); assert.equal(discPlayerSortY(g, at(20, 20), 5), at(20, 20).y);
  assert.equal(discPlayerSortY(g, at(10, 14), 0), at(10, 14).y, 'south of a disc she is in front already');
  const one = { map: { skyDiscs: [DISCS[0]] } }, far = at(10, 10 - 1.15 - SKY_DISC_DEPTH.behind - .2); assert.equal(discPlayerSortY(one, far, 3), far.y, 'well behind it, nothing to overlap');
  assert.equal(discPlayerSortY({ map: { tiles: [] } }, at(10, 10), 3), at(10, 10).y, 'no discs, nothing changes');
  front(g, at(10, 10), 1, DISCS[0]); assert.ok(g._discAbove & 1); g.map = { skyDiscs: DISCS }; discPlayerSortY(g, at(10, 10), 0); assert.equal(g._discAbove & 1, 0);
});

test('the landing shadow: the disc top she would land on (at most one level over where the jump left), else the ground', () => {
  const [d1, d2, d3] = DISCS;
  assert.equal(discLandingLevel({ skyDiscs: DISCS }, d1.x, d1.y, 0), 1);
  assert.equal(discLandingLevel({ skyDiscs: DISCS }, d2.x, d2.y, 0), 0, 'a ground jump under disc 2 comes down on the ground');
  assert.equal(discLandingLevel({ skyDiscs: DISCS }, d2.x, d2.y, 1), 2);
  assert.equal(discLandingLevel({ skyDiscs: DISCS }, d3.x, d3.y, 2), 3);
  assert.equal(discLandingLevel({ skyDiscs: DISCS }, d3.x, d3.y, 1), 0, 'two levels up: not reached');
  assert.equal(discLandingLevel({ skyDiscs: DISCS }, (d1.x + d2.x) / 2, (d1.y + d2.y) / 2, 1), 0, 'over the gap: the ground');
  assert.equal(discLift(discLandingLevel({ skyDiscs: DISCS }, d2.x, d2.y, 2)), 2 * LIFT_PER_LEVEL, 'drawn at that surface height');
});

// The real skyway: section 38,0 of seed SKY (a chain north, then west).
function skyway() {
  const s = freshSave(); s.seed = 'SKY'; assert.ok(skylandSection('SKY', 38, 0)); const g = new Game(s, 0); g.rx = 38; g.ry = 0; g.loadArea('overworld');
  assert.ok(g.map.skyDiscs?.length >= 4); g.enemies = []; s.maxHp = 400; g.player.hp = 400; return g;
}
const inp = (x, y, jump) => { let j = jump; return { state: { x, y }, consume: (k) => k === 'jump' && j ? (j = false, true) : false, held: () => false }; };

test('a jump straight up from beneath the first disc: the disc in front, then her once she reaches its top, and the shadow on it', () => {
  const g = skyway(), p = g.player, d = g.map.skyDiscs[0]; Object.assign(p, at(d.x, d.y + .3)); let t = 1000;
  for (let i = 0; i < 3; i++) { t += 16; g.update(.016, inp(0, 0, false), t); } assert.equal(g.skyLevel, 0);
  const seen = [], shadows = []; let landedOn = null, predicted = null;
  const heights = [];
  for (let i = 0; i < 60; i++) { t += 16; g.update(.016, inp(0, 0, i === 0), t); const jumping = t < (g.jumpUntil || 0);
    const land = jumping ? discLandingLevel(g.map, p.x + .5, p.y + .75, Number.isFinite(g.discAir) ? g.discAir : g.skyLevel) : null, h = discPlayerHeight(g, t, land);
    heights.push(h); seen.push(discPlayerSortY(g, p, h) > key(d));
    if (jumping) { predicted = land; shadows.push(land); }
    else if (shadows.length && landedOn == null) landedOn = g.skyLevel; }
  assert.equal(seen[0], false, 'beneath it at the start'); assert.equal(seen.at(-1), true, 'in front once on it');
  assert.equal(seen.filter((v, i) => i && v !== seen[i - 1]).length, 1, `one switch, no flicker: ${seen.map(Number).join('')}`);
  assert.ok(shadows.length > 5 && shadows.every((v) => v === 1), 'the shadow sits on the disc top through the jump');
  const top = heights.indexOf(Math.max(...heights)); assert.ok(heights.slice(top).every((h) => h >= 1 - 1e-9), `drawn no lower than the top she comes down on: ${heights.map((h) => h.toFixed(2)).join(' ')}`);
  assert.equal(landedOn, predicted, 'and that is where she lands'); assert.equal(g.skyLevel, 1);
});

test('hopping from disc to disc: she stays in front of the disc she left, and the next one goes behind her as she lands', () => {
  const g = skyway(), p = g.player, D = g.map.skyDiscs; let t = 1000;
  const a = D[1], b = D[2]; g.skyLevel = a.level; const dir = Math.sign(b.x - a.x); assert.ok(dir && Math.abs(b.y - a.y) < .01, 'a sideways pair');
  Object.assign(p, at(a.x + dir * .6, a.y)); for (let i = 0; i < 3; i++) { t += 16; g.update(.016, inp(0, 0, false), t); } assert.equal(g.skyLevel, a.level);
  const left = [], next = [], shadow = [];
  for (let i = 0; i < 80 && (i < 2 || t < (g.jumpUntil || 0)); i++) { t += 16; g.update(.016, inp(dir, 0, i === 0), t);
    const land = t < (g.jumpUntil || 0) ? discLandingLevel(g.map, p.x + .5, p.y + .75, Number.isFinite(g.discAir) ? g.discAir : g.skyLevel) : null;
    const y = discPlayerSortY(g, p, discPlayerHeight(g, t, land)); left.push(y > key(a)); next.push(y > key(b)); if (land != null) shadow.push(land); }
  assert.equal(g.skyLevel, b.level, 'landed on the next disc');
  assert.ok(left.every(Boolean), `never behind the disc she left: ${left.map(Number).join('')}`);
  assert.ok(next.at(-1), 'in front of the disc she landed on');
  assert.ok(next.filter((v, i) => i && v !== next[i - 1]).length <= 1, `no flicker against the next: ${next.map(Number).join('')}`);
  assert.equal(shadow[0], a.level, 'the shadow starts on the disc she left'); assert.ok(shadow.every((v) => v === 0 || v === a.level || v === b.level), `shadow ${shadow.join(',')}`);
});
