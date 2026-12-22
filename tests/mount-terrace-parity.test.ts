// Delta review of release 1366: a mounted fall must never cost more than a walker on the same line, and must never throw the rider where
// a walker takes only light damage. With riders under FALL (release 1365) a mount moved almost twice a walker's speed, so it left each
// terrace still more than FALL.stepDown above it and steps of 4 4 2 1 0 compounded into a death (seed ALPHA, -7,2 from (21,27) west), where
// the old rule and a walker cost 9 of 60. game.ts FALL_MODES.mount is false: a rider keeps the old rule. Every test fails on 1366.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { fallDamage } from '../src/landscape.ts';
import { stableMount } from '../src/beast-mounts.ts';

const W = 32, ROW = 27, HZ = 60, BEASTS = ['briarStag', 'triceratops'];
const inp = (x: number, y = 0, jump = false) => { let j = jump; return { state: { x, y }, consume: (k: string) => k === 'jump' && j ? (j = false, true) : false, held: () => false }; };
const deaths = (g: any) => g.save.worldFlags.deaths || 0;
function game(who: string, seed = 'ROOF', rx = -2, ry = 0, x = 16, y = 16) {
  const s: any = freshSave(); s.seed = seed; s.maxHp = 100; Object.assign(s.session, { area: 'overworld', rx, ry, x, y });
  const g: any = new Game(s, 0); g.enemies = []; g.map.enemySpawns = [];
  if (who !== 'foot') { stableMount(g.save, who); g.summonMount(); assert.ok(g.mountRide(), 'mounted'); }
  return g;
}
// A profile of tile heights, one a tile from x 1 eastward (the last repeated), the Wayfarer on its first tile.
function profile(g: any, hs: number[]) { for (let y = ROW - 2; y <= ROW + 1; y++) for (let x = 1; x <= 28; x++) Object.assign(g.map.tiles[y * W + x], { kind: 'ash', blocked: false, elev: hs[Math.min(hs.length - 1, x - 1)], slope: false, environment: undefined, structure: undefined, buildingId: undefined, chasm: undefined, canopy: undefined, skyPlatform: undefined }); g.player.x = 1.1; g.player.y = ROW - .25; }
function ride(g: any, dx: number, dy: number, leap = false, secs = 4) {
  g.update(1 / HZ, inp(0), 4000); g.enemies = []; g.player.hp = g.save.maxHp; const hp0 = g.player.hp, d0 = deaths(g); let t = 5000, low = hp0;
  for (let i = 0; i < HZ * secs; i++) { t += 1000 / HZ; g.update(1 / HZ, inp(dx, dy, leap && i === 2), t); g.enemies = []; low = Math.min(low, g.player.hp); if (deaths(g) > d0) return { dead: true, lost: Infinity, seated: false }; }
  return { dead: false, lost: hp0 - low, seated: !!g.mountRide?.() };
}

test('profiles 4 4 2 1 0 and 3 1 0 (one tile a height): riding or leaping costs what walking costs, and the rider stays seated', () => {
  for (const hs of [[4, 4, 2, 1, 0], [3, 1, 0]]) {
    const foot = ride((() => { const g = game('foot'); profile(g, hs); return g; })(), 1, 0);
    assert.equal(foot.dead, false); assert.ok(foot.lost > 0, 'a walker takes the two-level step\'s light damage');
    for (const beast of BEASTS) for (const leap of [false, true]) {
      const g = game(beast); profile(g, hs); const r = ride(g, 1, 0, leap);
      assert.equal(r.dead, false, `${hs.join(' ')} ${beast}${leap ? ' leap' : ''}: alive`);
      assert.ok(r.lost <= foot.lost, `${hs.join(' ')} ${beast}${leap ? ' leap' : ''}: ${r.lost} lost, a walker ${foot.lost}`); assert.equal(r.seated, true, 'still in the saddle');
    }
  }
});

test('a six-level cliff still kills a rider, and a three-level one costs the table', () => {
  for (const beast of BEASTS) { const g = game(beast); profile(g, [6, 6, 0]); assert.equal(ride(g, 1, 0).dead, true, `${beast}: six levels kill`);
    const k = game(beast); profile(k, [3, 3, 0]); assert.equal(ride(k, 1, 0).lost, fallDamage(3, k.save.maxHp)); }
});

test('the review\'s natural rides on seed ALPHA: mounted never worse than a walker on the same line, rider seated', () => {
  for (const [rx, ry, x, y, dx, dy] of [[-7, 2, 21, 27, -1, 0], [-2, 0, 15, 9, 0, 1], [5, -3, 3, 9, 1, 0], [9, 6, 21, 15, -1, 0]]) {
    const f = game('foot', 'ALPHA', rx, ry, x, y); f.player.x = x; f.player.y = y; const foot = ride(f, dx, dy, false, 2.5);
    for (const beast of BEASTS) { const g = game(beast, 'ALPHA', rx, ry, x, y); g.player.x = x; g.player.y = y; const r = ride(g, dx, dy, false, 2.5);
      assert.equal(r.dead, false, `${rx},${ry} ${beast}: alive (was dead or thrown on 1366)`); assert.ok(r.lost <= foot.lost, `${rx},${ry} ${beast}: ${r.lost} vs a walker's ${foot.lost}`); assert.equal(r.seated, true); }
  }
});
