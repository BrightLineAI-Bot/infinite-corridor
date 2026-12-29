// Release 793: Close View's version 4 leaves the ordinary view alone. The overworld with Close View off (Ember Refuge and a
// Pentagon's section, its courts) draws exactly as it did on main before release 793: a digest of every draw call, pinned from
// origin/main (release 791) and checked to match on the release 793 branch. Its own file, so nothing run before it can change
// the renderer's caches; the clock the renderer reads for its pulses is held still while it draws.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { freshSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { render } from '../src/renderer.ts';
import { findLabPentagon } from '../src/proving-ground-labs.ts';
const W = 390, H = 844;
test('the overworld with Close View off draws exactly as main did before release 793 (a pinned digest of every draw call)', () => {
  const s = freshSave(); s.seed = 'CINDER-VERGE-47'; const g = new Game(s, 0), c = findLabPentagon(s.seed), sums = [], was = performance.now; performance.now = () => 4321;
  try {
  for (const [rx, ry] of [[0, 0], [c.cx, c.cy]]) { g.rx = rx; g.ry = ry; g.loadArea('overworld', false); g.save.closeView = false; const r = plainRecorder(); render(r.ctx, g, W, H, 5000); render(r.ctx, g, W, H, 5000); sums.push(createHash('sha256').update(r.log.join('\n')).digest('hex').slice(0, 16)); } } finally { performance.now = was; }
  assert.deepEqual(sums, OVERWORLD_DIGESTS, `digests ${JSON.stringify(sums)}`);
});
// a recorder that logs every call as it comes (it never throws: the ordinary renderer's own handling is part of what is pinned)
function plainRecorder() { const r = { log: [] }; r.ctx = new Proxy({ canvas: null, measureText: () => ({ width: 10 }), getTransform: () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }), createRadialGradient: () => ({ addColorStop() {} }), createLinearGradient: () => ({ addColorStop() {} }), createPattern: () => ({}) }, {
  get: (o, k) => k in o ? o[k] : (...a) => { r.log.push(`${String(k)}(${a.map((v) => typeof v === 'number' ? Math.round(v * 100) / 100 : typeof v === 'string' ? v : typeof v).join(',')})`); },
  set: (o, k, v) => { o[k] = v; if (typeof v !== 'object') r.log.push(`${String(k)}=${v}`); return true; } }); return r; }
// Re-pinned 2026-11-18 (Tim's direction: creatures out of the Wayfarer's sight, here the Pentagon section's Ashling and Mirror Shade
// past the open overworld's reach of sight, labyrinths.ts SIGHT_LINES.outdoor.range, are drawn only as faint neutral silhouettes).
// The first section (every creature in sight) is unchanged.
// Re-pinned 2026-11-25 (Tim: the Salvage Blade is "a blue forked blade, with one of the forks broken off halfway up"): the
// starting Wayfarer's sprite draws the forked blade (renderer.ts SALVAGE_BLADE_STD) in place of the plain blade rect; with that
// one draw switched back, both sections match the old pins ('fef8a0f6b94d39a1', '9d8b4665d77e2e68') exactly.
// Re-pinned 2026-11-26 (Tim: the Salvage Blade is two curved blades in a violin's outline, one snapped about a third of the way):
// the starting Wayfarer's sprite draws the violin blade; with that one draw (and SALVAGE_BLADE_STD) switched back, both sections
// match the previous pins ('503b8782bff56b5e', '33198e1c77d758bd') exactly.
// Re-pinned 2026-11-26 (Tim: in Standard View the violin read badly at sprite size; draw it as a jitte, a thin rod with a
// short snapped hook beside it): only the starting Wayfarer's blade draw changed from the previous pins
// ('0ea5fc3a3ee543fe', 'f26d56a827d21972').
// Re-pinned 2026-11-28 (Tim, cosmetics step 2: the jitte is now a findable skin, and a new Salvage Blade is the plain bar every
// weapon shares): the starting Wayfarer's blade is the plain bar again, so both sections are the pre-2026-11-25 pins exactly;
// the previous pins were ('0131f7d95063862f', '0e7d94acf67a4e19').
// Re-pinned 2026-12-27 (Tim: Immersion, immersion.ts): the Ember Refuge now holds the Shrine of Immersion, placed last at load;
// with that one object left out the Refuge draws exactly the previous pin ('fef8a0f6b94d39a1'), and the Pentagon section is unchanged.
const OVERWORLD_DIGESTS = ['c007992fc9c8de8b' /* 1507: the Boss Forge's table beside Sela in the Refuge (checked: with the table taken out the digest is 1478's 5c995d68fc00c872, so nothing else moved) */, '9d8b4665d77e2e68']; // Re-pinned again 2026-11-15 (approved by Tim): the other ordinary creatures drawn by actor() (Root Brute, Spark Warden, Cinder Wisp, Veil Moth, Void Sentinel, Rift Colossus and the quiet Moss Grazer, Lantern Doe and Hushling) gained jointed limbs too, which moves the 0,0 section; was ['38feac3793bf50c8', '02ea472204588c58']. Before that, re-pinned 2026-11-15 (creature visual pass, approved by Tim): the Pentagon section's core creatures draw their arms, jaws, halberd and tail as jointed blocks with a slow idle sway (renderer.ts actor(), monster-render.ts coreLimbPose); the 0,0 section is unchanged. Was ['38feac3793bf50c8', 'e20a4c045af0fb72']. Earlier: computed on origin/main (release 791) and on this branch: the same. Re-pinned 2026-11-12 (compass-objective): before any world beast wakes, a red waymark leads to the nearest crossing; the only change in both sections is that red mark (0,0 gains one; the Pentagon section's points at a crossing, not the great enemy). Was ['62fb65e1cdaeb88a', 'f86d6f463d0b8308'].
