// Thunderbelly and the Aeromantle together (2026-12-19, the sky-and-sea release): the three pairings wired through the real game
// (sky-whale-hooks.ts skySeaTune, skySeaTick): one deterministic table for both; `released` (the whale's bay lets the octopus out as its
// ally), `calledIn` (the octopus's Signal Flare brings the whale in as its ally), `rivals` (the two fight each other above their floors,
// holding off her until she hurts one). Allies never strike each other; each pays its own rewards and Echo once; reloads stay sensible.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { WORLD_BEAST_IDS } from '../src/world-beasts.ts';
import { SKY_WHALE_KIND, SKY_WHALE_ID, SKY_WHALE_POWER, SKY_SEA, SKY_SEA_PAIRING, skySeaPairing, isSkyWhale } from '../src/sky-whale.ts';
import { OCTO_KIND, OCTO_PAIRING, octoPairingFor, octoPaid, isOctopus } from '../src/great-octopus.ts';
import { OCTO_RIVAL } from '../src/octopus-moves.ts';
import { skySeaHit, skySeaTune } from '../src/sky-whale-hooks.ts';

const input = { state: { x: 0, y: 0 }, consume: () => false, held: () => false };
// A wild overworld section with nothing else in it; her far from the fight unless a test moves her; no other world beast stirring.
function arena(seed) {
  const s: any = freshSave(); s.seed = seed; const g: any = new Game(s, 0);
  for (const id of WORLD_BEAST_IDS) { s.worldBeasts[id].cooldown = 1e9; s.worldBeasts[id].active = null; }
  for (let dy = 0; dy < 40; dy++) { g.rx = 40; g.ry = dy; g.loadArea('overworld', false); if (!g.map.settlement && !g.map.hamlet && !g.map.farDomain) break; }
  for (const t of g.map.tiles) { t.blocked = false; t.environment = false; t.structure = null; t.elev = 0; t.kind = 'yardGrass'; t.pit = false; t.water = false; t.hazard = false; }
  g.map.objects = []; g.enemies = []; g.projectiles = []; g.paused = false; s.session.paused = false; g.stalkerBarred = () => false;
  g.player.x = 3; g.player.y = 28; return { g, s };
}
function make(g, spawn) { const c = g.createEnemyFromSpawn({ traits: [], ...spawn }, 'overworld'); g.enemies.push(c); return c; }
const whaleHunt = (g, pairing, at = [16, 12]) => { const e = make(g, { id: 'world-beast:skyWhale:t', kind: SKY_WHALE_KIND, x: at[0], y: at[1], boss: true, worldBeast: SKY_WHALE_ID }); e.whalePairing = pairing; e.aggro = true; return e; };
const octoHunt = (g, pairing, at = [16, 14]) => { const e = make(g, { id: 'world-beast:greatOctopus:t', kind: OCTO_KIND, x: at[0], y: at[1], worldBeast: 'greatOctopus' }); e.octoPairing = pairing; e.aggro = true; return e; };
// Run the real game `sec` seconds; her health held up (she is a bystander here) unless `hurtHer`.
function run(g, sec, each = null, hurtHer = false) { let t = Number(g._t) || 10000; const n = Math.round(sec * 30);
  for (let i = 0; i < n; i++) { t += 1000 / 30; if (!hurtHer) g.player.hp = g.player.maxHp; g.update(1 / 30, input, t); each?.(g, t); } g._t = t; }
const byId = (g, id) => g.enemies.find((q) => q.id === id && !q.dead);

test('one table for both: rolled once a hunt (its side and spawn id), rare, the same across reloads', () => {
  assert.equal(SKY_SEA_PAIRING, OCTO_PAIRING); assert.equal(skySeaPairing, octoPairingFor);
  const P = SKY_SEA_PAIRING.perMille; let n = { released: 0, calledIn: 0, rivalsW: 0, rivalsO: 0 };
  for (let i = 0; i < 6000; i++) { const w = skySeaPairing('SS', `h${i}`, 'whale'), o = skySeaPairing('SS', `h${i}`, 'octopus');
    assert.equal(skySeaPairing('SS', `h${i}`, 'whale'), w); assert.ok(['released', 'rivals', 'alone'].includes(w)); assert.ok(['calledIn', 'rivals', 'alone'].includes(o));
    if (w === 'released') n.released++; if (w === 'rivals') n.rivalsW++; if (o === 'calledIn') n.calledIn++; if (o === 'rivals') n.rivalsO++; }
  assert.ok(Math.abs(n.released / 6 - P.released) < 12 && Math.abs(n.calledIn / 6 - P.calledIn) < 12 && Math.abs(n.rivalsW / 6 - P.rivals) < 12 && Math.abs(n.rivalsO / 6 - P.rivals) < 12, JSON.stringify(n));
  assert.ok(P.released + P.rivals <= 100 && P.calledIn + P.rivals <= 100, 'rare: about one hunt in twelve, either side');
  // as the game makes them: a pool whale's hunt rolls once; a guest never pairs
  const { g, s } = arena('SS-TUNE'), e = make(g, { id: 'world-beast:skyWhale:7', kind: SKY_WHALE_KIND, x: 16, y: 12, boss: true, worldBeast: SKY_WHALE_ID });
  assert.equal(e.whalePairing, skySeaPairing(s.seed, e.id, 'whale')); const o = make(g, { id: 'world-beast:greatOctopus:7', kind: OCTO_KIND, x: 16, y: 14, worldBeast: 'greatOctopus' });
  assert.equal(o.octoPairing, octoPairingFor(s.seed, o.id, 'octopus')); const guest: any = { kind: SKY_WHALE_KIND, id: 'x', whaleGuest: true }; skySeaTune(g, guest); assert.equal(guest.whalePairing, undefined);
});

test('released: the whale\'s bay opens and the Aeromantle slithers out as its ally; neither ever strikes the other; each pays once; a reload brings it back only while it lives', () => {
  const { g, s } = arena('SS-REL'), w = whaleHunt(g, 'released'); let opened = false;
  run(g, SKY_SEA.releaseAfter + 6, (g) => { if (w.whaleState === 'hatch') opened = true; });
  const id = `${w.id}:hatch`, o = byId(g, id); assert.ok(opened, 'the bay opened'); assert.ok(o && isOctopus(o) && o.octoAllyOf === w.id, 'the octopus came out of the hatch as its ally');
  assert.equal(o.octoPairing, 'alone', 'a hatch-born never pairs again'); assert.ok(Math.abs(o.maxHp - w.maxHp) / w.maxHp < .35, 'the Aeromantle at its own class');
  // allies: a long fight with her nearby, and neither loses health to the other
  g.player.x = w.x; g.player.y = w.y + 3; const wh = w.hp, oh = o.hp; run(g, 25);
  assert.equal(w.hp, wh, 'the octopus never strikes the whale'); assert.equal(o.hp, oh, 'the whale never strikes the octopus');
  assert.equal(skySeaHit(g, w, o, 999), 0); assert.equal(skySeaHit(g, o, w, 999), 0);
  // a reload while it lives: the whale opens its bay again and it comes back (same id)
  g.enemies = g.enemies.filter((q) => q !== o); w.whaleHatchOpen = false; run(g, 6); assert.ok(byId(g, id), 'back after a reload');
  // it falls: its spoils and Echo once; it never comes back
  const o2 = byId(g, id), cur = Number(s.currency) || 0; o2.hp = 0; o2.dead = true; g.defeatEnemy(o2);
  assert.ok(octoPaid(s, id) && s.echoes.owned.greatOctopus, 'spoils and Eight Minds'); const mats = JSON.stringify(s.materials);
  g.enemies = g.enemies.filter((q) => q.id !== id); w.whaleHatchOpen = false; run(g, 8); assert.equal(byId(g, id), undefined, 'never again'); assert.equal(JSON.stringify(s.materials), mats, 'paid once');
  // the whale itself: the pool's bounty and Payload Bay
  w.hp = 0; w.dead = true; g.defeatEnemy(w); assert.ok(s.echoes.owned[SKY_WHALE_ID] && Number(s.currency) > cur && s.worldBeasts.skyWhale.slain === 1);
  // a save round trip keeps the paid record
  const m: any = migrateSave(JSON.parse(JSON.stringify(s))); assert.ok(m.greatOctopus.paid.includes(id));
});

test('calledIn: the octopus\'s Signal Flare brings a guest whale in overhead as its ally; it never strikes the octopus; its salvage and Echo once; a fallen call is never answered again', () => {
  const { g, s } = arena('SS-CALL'), o = octoHunt(g, 'calledIn'); o.hp = Math.floor(o.maxHp * .5); o.packAttacks = ['octoFlare'];
  run(g, 8); const id = `${o.id}:call`, w = byId(g, id); assert.ok(o.octoFlared, 'it flared');
  assert.ok(w && isSkyWhale(w) && w.whaleGuest && w.whaleAllyOf === o.id && !w.worldBeast && w.whalePairing === 'alone', 'a guest whale, its ally');
  assert.ok(Math.abs(w.maxHp - o.maxHp) / o.maxHp < .35, 'tuned as the whale is'); o.packAttacks = o.packAttacks.filter((k) => k !== 'octoFlare');
  g.player.x = o.x + 3; g.player.y = o.y + 2; const oh = o.hp; run(g, 25); assert.equal(o.hp, oh, 'the whale never strikes its ally');
  // the guest falls: its salvage (by id, across reloads) and Payload Bay; the next flare goes unanswered
  const before = JSON.stringify(s.materials); w.hp = 0; w.dead = true; g.defeatEnemy(w); assert.notEqual(JSON.stringify(s.materials), before, 'its salvage');
  assert.ok(octoPaid(s, id) && s.echoes.owned[SKY_WHALE_ID]); assert.equal(s.worldBeasts.skyWhale.slain || 0, 0, 'not the pool\'s hunt');
  const again = JSON.stringify(s.materials); w.whaleSalvaged = false; g.defeatEnemy(w); assert.equal(JSON.stringify(s.materials), again, 'once');
  assert.equal(g.octoCallAlly(o), null, 'a fallen call is not answered again'); assert.equal(g.message, SKY_SEA.text.unanswered);
});

function rivalsFight(seed, hurt = false) {
  const { g, s } = arena(seed), w = whaleHunt(g, 'rivals', [14, 12]); let came = null, floorsHeld = true;
  run(g, 45, (g) => { const o = byId(g, `${w.id}:rival`); if (o) came = o; if (o && (o.hp < Math.ceil(o.maxHp * OCTO_RIVAL.hold) || o.dead)) floorsHeld = false; if (w.hp < Math.ceil(w.maxHp * SKY_WHALE_POWER.rival.floor) || w.dead) floorsHeld = false; });
  return { g, s, w, o: came, floorsHeld };
}
test('rivals: on a rivals hunt the other comes and they fight each other above their floors (the kill stays hers), holding off her; the one she hurts turns on her; deterministic', () => {
  const A = rivalsFight('SS-RIV'), { g, w, o } = A; assert.ok(o && isOctopus(o) && o.skySeaRival === w.id && w.whaleRival === o.id, 'the octopus came as its rival');
  assert.ok((Number(o.octoRivalTaken) || 0) > 0 && (Number(w.whaleRivalTaken) || 0) > 0, `they fought: ${o.octoRivalTaken} ${w.whaleRivalTaken}`); assert.ok(A.floorsHeld, 'neither below its floor');
  assert.equal(g.player.hp, g.player.maxHp); assert.ok(!o.aggro, 'the octopus holds off her');
  const B = rivalsFight('SS-RIV'); assert.deepEqual([B.w.hp, B.o.hp, B.o.x.toFixed(4), B.w.x.toFixed(4)], [w.hp, o.hp, o.x.toFixed(4), w.x.toFixed(4)], 'the same duel twice');
  // she hurts the octopus: it turns on her; the whale fights on at it
  o.hp -= Math.ceil(o.maxHp * .02); run(g, .2); assert.ok(o.skySeaProvoked && !o.skySeaRival && o.aggro, 'it turned on her'); assert.equal(w.whaleRival, o.id);
  // the octopus's hunt rolling rivals brings a guest whale as its rival
  const C = arena('SS-RIV-O'), oc = octoHunt(C.g, 'rivals'); run(C.g, SKY_SEA.rivalAfter + 1); const gw = byId(C.g, `${oc.id}:rival`);
  assert.ok(gw && gw.whaleGuest && gw.whaleRival === oc.id && oc.skySeaRival === gw.id, 'the whale came as its rival');
  // a rival's blow never takes either below its floor, and never kills
  const q: any = { kind: OCTO_KIND, id: 'Q', hp: 100, maxHp: 100 }; for (let i = 0; i < 20; i++) skySeaHit(C.g, gw, q, 1e6); assert.equal(q.hp, Math.ceil(100 * OCTO_RIVAL.hold)); assert.ok(!q.dead);
  const r: any = { kind: SKY_WHALE_KIND, id: 'R', hp: 100, maxHp: 100 }; for (let i = 0; i < 200; i++) skySeaHit(C.g, oc, r, 1e6); assert.equal(r.hp, Math.ceil(100 * SKY_WHALE_POWER.rival.floor)); assert.ok(!r.dead);
  const low: any = { kind: SKY_WHALE_KIND, id: 'L', hp: 5, maxHp: 100 }; skySeaHit(C.g, oc, low, 50); assert.equal(low.hp, 5, 'a rival never heals one she has already worn below the floor');
});
