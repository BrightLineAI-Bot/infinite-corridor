// The Calcine's towns (landscape version 36; Tim 2026-12-10: "here and there they can be normal towns, they're like refugees...
// pretty rare though, more rare than in other places"). Inside the Machine Homeworld a section keeps the world's ordinary hamlet
// roll only MACHINE_HOMEWORLD.hamlets.keep of the time; a town that stands there is refugees' (its label and its folk's talk).
// Ground first seen at version 35 keeps its hamlets byte for byte; outside the homeworld nothing changes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { freshSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { generateRegion } from '../src/world.ts';
import { LANDSCAPE_VERSION, applyLandscape, applyDream, DREAM_VERSION, cohereSection } from '../src/landscape.ts';
import { hamletSection, hamletStands, applyHamlet, HAMLET } from '../src/settlements.ts';
import { MACHINE_HOMEWORLD, homeworldCentre, homeworldZone, homeworldDistance, homeworldHamletKept } from '../src/machine-homeworld.ts';

const H = MACHINE_HOMEWORLD.hamlets;
const h = (v) => createHash('sha1').update(JSON.stringify(v)).digest('hex').slice(0, 16);
const fp = (m) => h({ tiles: m.tiles, objects: m.objects, spawns: m.enemySpawns || null, settlement: m.settlement || null, weather: m.weather || null, landscape: m.landscape || null });
const town = (seed, x, y, v) => { const m = generateRegion(seed, x, y); applyLandscape(m, seed, x, y, { version: v, coherence: 1, hamlet: hamletSection(seed, x, y) }); applyHamlet(m, seed, x, y); return m; };
const visit = (seed, x, y, atlas = null) => { const s = freshSave(); s.seed = seed; if (atlas) s.atlas = atlas; const g = new Game(s, 0); g.rx = x; g.ry = y; g.loadArea('overworld'); return { g, s }; };
const inner = (seed) => { const c = homeworldCentre(seed), out = []; for (let y = c.ry - 23; y <= c.ry + 23; y++) for (let x = c.rx - 23; x <= c.rx + 23; x++) if (homeworldZone(seed, x, y) === 'reach' && homeworldDistance(seed, x + .5, y + .5) < MACHINE_HOMEWORLD.place.radius - .5) out.push([x, y]); return out; };
// fingerprinted on main (r1226, 91e0982c7) before this change: sections of the Calcine at version 35, generated (with their hamlets)
// and loaded in the game with an atlas pin of 35 (wandering reciters left out: their stay is drawn at random each load)
const PINS = {"MH1:-1290,-340:v35":"fa615d5fa6d434f8","MH1:-1290,-340:game35":"3bf06705916749ac","MH1:-1295,-338:v35":"755fe29b18b14c01","MH1:-1295,-338:game35":"1b275eaf95d88cee","MH1:-1300,-340:v35h":"6d432dec33fb81c8","MH1:-1300,-340:game35":"c60fe9a692af0bcc","MH1:-1303,-346:v35h":"4e3479a2e7a17eb9","MH1:-1303,-346:game35":"ff286d5c909f0c9f","MH1:-1303,-350:v35h":"08073810720f9cc5","MH1:-1303,-350:game35":"ef1b0eba2810835a","MH1:-1285,-347:v35h":"4f7a328fa56180a0","MH1:-1285,-347:game35":"30fa17040c7402c7","MH1:-1295,-356:v35h":"4f5c01ee46a3ab5d","MH1:-1295,-356:game35":"3f66caef844fb1e5","CINDER-VERGE-47:1333,-544:v35":"ae39d228f134034a","CINDER-VERGE-47:1333,-544:game35":"c67265c53e8bc657","CINDER-VERGE-47:1328,-542:v35":"199d49192a234d46","CINDER-VERGE-47:1328,-542:game35":"7a52ce5d0385995b","CINDER-VERGE-47:1323,-554:v35h":"ed596df72ae6b747","CINDER-VERGE-47:1323,-554:game35":"4972b0f46d0fc854","CINDER-VERGE-47:1335,-549:v35h":"939fca85d278e748","CINDER-VERGE-47:1335,-549:game35":"4fbe60bad5b45d12","CINDER-VERGE-47:1327,-541:v35h":"45bb4b27a0b5906c","CINDER-VERGE-47:1327,-541:game35":"415b822f5c1821fb","CINDER-VERGE-47:1330,-539:v35h":"03beaf7e7ea872dc","CINDER-VERGE-47:1330,-539:game35":"56274cf23046b02d","CINDER-VERGE-47:1323,-541:v35h":"804e887deb33d76a","CINDER-VERGE-47:1323,-541:game35":"186a147b2549a8a6"};

test('version 36: the Calcine keeps a share of the hamlet roll, in data; the radius is one constant', () => {
  assert.equal(LANDSCAPE_VERSION, 36); assert.equal(H.version, 36); assert.ok(H.keep > 0 && H.keep < .5); assert.equal(H.label, 'Refugee'); assert.ok(H.lines.length >= 4);
  assert.equal(typeof MACHINE_HOMEWORLD.place.radius, 'number');
  const seed = 'MH1', c = homeworldCentre(seed), far = { rx: c.rx + 60, ry: c.ry };
  assert.equal(homeworldHamletKept(seed, c.rx + 10, c.ry, 35), true, 'version 35 ground keeps every roll'); assert.equal(homeworldHamletKept(seed, far.rx, far.ry, 36), true, 'outside: every roll');
  let rolls = 0, kept = 0; for (const [x, y] of inner(seed)) if (hamletSection(seed, x, y)) { rolls++; if (homeworldHamletKept(seed, x, y, 36)) kept++; }
  assert.ok(rolls > 100 && kept > 0 && kept / rolls < H.keep * 1.6 && kept / rolls > H.keep * .5, `${kept} of ${rolls} rolls kept`);
  // the Atlas's town marker follows the section's pin
  const [x, y] = inner(seed).find(([x, y]) => hamletSection(seed, x, y) && !homeworldHamletKept(seed, x, y, 36));
  assert.equal(hamletStands(seed, x, y, 35), true); assert.equal(hamletStands(seed, x, y, 36), false);
});

test('rarer than anywhere else: towns raised on new ground inside the Calcine against the land round it', () => {
  let inN = 0, inT = 0, outN = 0, outT = 0;
  for (const seed of ['MH1', 'CINDER-VERGE-47']) { const c = homeworldCentre(seed);
    for (const [x, y] of inner(seed).filter(([x, y]) => (x + y) % 3 === 0)) { inT++; const m = town(seed, x, y, 36); if (m.settlement) { inN++; assert.equal(m.settlement.refugees, true); assert.match(m.settlement.label, /^Refugee /); } }
    for (let k = 0; k < 360; k++) { const a = k / 360 * Math.PI * 2, r = 28 + (k % 8), x = c.rx + Math.round(Math.cos(a) * r), y = c.ry + Math.round(Math.sin(a) * r); outT++; const m = town(seed, x, y, 36); if (m.settlement) { outN++; assert.ok(!m.settlement.refugees); } } }
  const inside = inN / inT, outside = outN / outT; console.log(`  towns: inside ${inN}/${inT} (${(inside * 100).toFixed(1)}%), round it ${outN}/${outT} (${(outside * 100).toFixed(1)}%)`);
  assert.ok(inN > 0, 'here and there a town still stands'); assert.ok(inside < outside / 2, 'at most half as common as round it');
});

test('a refugees\' town: its label and its folk\'s talk; a section whose roll lapses keeps the Calcine\'s own forms, never a flat hamlet patch', () => {
  const seed = 'MH1', spots = inner(seed).filter(([x, y]) => hamletSection(seed, x, y));
  const kept = spots.map(([x, y]) => [x, y, town(seed, x, y, 36)]).find(([, , m]) => m.settlement);
  assert.ok(kept, 'a kept town'); const [, , m] = kept;
  const folk = m.objects.filter((o) => o.kind === 'villager' && !o.guard); assert.ok(folk.length > 0); for (const o of folk) assert.ok(H.lines.includes(o.line), o.line);
  const [lx, ly] = spots.find(([x, y]) => !homeworldHamletKept(seed, x, y, 36)), lapsed = town(seed, lx, ly, 36);
  assert.equal(lapsed.settlement, undefined); assert.equal(lapsed.hamlet, undefined); assert.ok(lapsed.homeworld && lapsed.homeworld.forms + lapsed.homeworld.plants > 0, 'its forms and plants');
  // in the game: no town on that section, the atlas pinned at 36
  const { g, s } = visit(seed, lx, ly); assert.equal(s.atlas[`${lx},${ly}`].landscapeVersion, 36); assert.ok(!g.map.settlement, 'no town');
  const old = visit(seed, lx, ly, { [`${lx},${ly}`]: { landscapeVersion: 35, hamletVersion: 2 } }); assert.ok(old.g.map.settlement || !hamletSection(seed, lx, ly), 'version 35 ground keeps its town where one stood');
});

test('ground first seen at version 35 regenerates byte for byte, its hamlets included (fingerprinted on main r1226)', () => {
  let n = 0;
  for (const [key, hash] of Object.entries(PINS)) { const [seed, xy, what] = key.split(':'), [x, y] = xy.split(',').map(Number);
    if (what.startsWith('v35')) { const hm = what === 'v35h'; assert.equal(hamletSection(seed, x, y), hm); const m = generateRegion(seed, x, y); applyLandscape(m, seed, x, y, { version: 35, coherence: 1, hamlet: hm }); applyDream(m, seed, x, y, DREAM_VERSION); applyHamlet(m, seed, x, y); cohereSection(m); assert.equal(fp(m), hash, key); n++; continue; }
    const { g } = visit(seed, x, y, { [`${x},${y}`]: { landscapeVersion: 35, hamletVersion: 2 } });
    assert.equal(h({ tiles: g.map.tiles, objects: g.map.objects.filter((o) => o.kind !== 'traveler'), settlement: g.map.settlement || null, enemies: g.enemies.map((e) => [e.kind, e.x, e.y, e.maxHp, e.damage, !!e.thrall]) }), hash, key); n++; }
  assert.equal(n, 28); assert.ok(Object.keys(PINS).filter((k) => k.endsWith(':v35h')).some((k) => { const [seed, xy] = k.split(':'), [x, y] = xy.split(',').map(Number); return !homeworldHamletKept(seed, x, y, 36); }), 'a version 35 town the version 36 roll would not raise stays');
});
