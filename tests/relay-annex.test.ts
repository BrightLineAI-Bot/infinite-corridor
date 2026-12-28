// Relays in the Unseen Crossing (relay-network.ts RELAY_ANNEX; Tim, 2026-12-26, in a Starfield Deep Annex: "some of these dungeons that
// have multiple annexes could have multiple relays... it gives you the choice to sever or connect... Not all the dungeons, not all the
// time. But it should be a thing"). A floor first decided from RELAY_ANNEX.version on pins `relayAnnex`; when it holds its own relay, its
// Unseen Crossing annex holds a second one about a third of the time. Each is a real relay (its own guardian, one answer, one reward,
// one count toward the network and the Listener), stands on ground walked to from its guardian, and the Atlas foresees it. Every
// crossing decided before keeps exactly what it had.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { freshSave } from '../src/types.ts';
import { Game, generatePinnedDungeon, pinDungeonLayout } from '../src/game.ts';
import { APERTURE_THRESHOLDS, perceived } from '../src/world.ts';
import { footFlood } from '../src/arenas.ts';
import { annexFloorId } from '../src/deep-annex.ts';
import { serializeSave, deserializeSave } from '../src/persistence.ts';
import { RELAY_ANNEX, RELAY_TARGET, annexRelayHeld, annexParentOf, relayAnnexRoll, placeRelayNode, knownRelaySections, ensureRelayNetwork, relayNodeDecision } from '../src/relay-network.ts';

const A = RELAY_ANNEX.suffix;
const TIERS = [1, 3, 6, 13, 21];
const crossingId = (seed: string, i: number) => { const rx = (i * 37) % 181 - 90, ry = (i * 53) % 167 - 83; return `dungeon:${seed}:g1:${rx}:${ry}:dungeon-g1-${rx}-${ry}-${1000 + i}`; };
const at = (id: string) => { const p = id.split(':'); return [Number(p[3]), Number(p[4])]; };
const saveAt = (seed: string, tier = 13) => { const s: any = freshSave(); s.seed = seed; s.perception = { ...s.perception, aperture: tier ? APERTURE_THRESHOLDS[tier - 1] : 0 }; return s; };
const laid = (m: any) => JSON.stringify([m.tiles, m.objects, m.enemySpawns, m.name, m.width]);
const guardianOf = (m: any) => (m.enemySpawns || []).find((e: any) => e.dungeonRole === 'gateWarden') || (m.enemySpawns || []).find((e: any) => e.boss);
const entered = () => ({ discovered: true, bypassed: false, visits: 1, abandoned: 0, guardianDefeated: false, resolved: false, visitOpen: true });
const without = (h: any, k: string) => { const { [k]: _, ...rest } = h; return rest; };
// A history decided before this version: entered (relay held or not), decided but never generated, an older pattern, a Deep Annex floor.
const old = (s: any, id: string, i: number) => { const k = i % 4, base = { discovered: true, bypassed: false, abandoned: 0, guardianDefeated: false, resolved: false, visitOpen: false };
  if (k === 0) { s.consequences.dungeons[id] = { ...base, visits: 1, relayNode: true, relayPattern: 3, generatorVersion: 5, layoutVersion: 1, layoutPool: 5, themePool: 3 }; return id; }
  if (k === 1) { s.consequences.dungeons[id] = { ...base, visits: 0, relayNode: true, relayPattern: 3, wending: 0 }; return id; } // wending 0: the Wending Deep's roll held (deep-annex.ts WENDING, added after)
  if (k === 2) { s.consequences.dungeons[id] = { ...base, visits: 1, relayNode: false, relayPattern: 2, generatorVersion: 5, layoutVersion: 1, layoutPool: 5, themePool: 3 }; return id; }
  const f = annexFloorId(id, 2); s.consequences.dungeons[f] = { ...base, visits: 1, relayNode: true, relayPattern: 3, generatorVersion: 5, layoutVersion: 1, layoutPool: 5, themePool: 3, deepAnnex: { version: 1, floor: 2, base: id } }; return f; };
// Every floor and its Unseen Crossing annex as the game lays them: the map, its relay's spot (footFlood offered, as loadArea does) and
// the history. The same loops ran on origin/main eb292d4b47 (release 1444) before this change.
function oldDigest() {
  const h = createHash('sha256');
  for (let i = 0; i < 160; i++) {
    const seed = `RAOLD${i % 7}`, s = saveAt(seed, TIERS[i % 5]), id = old(s, crossingId(seed, i), i);
    pinDungeonLayout(s, id); const m: any = generatePinnedDungeon(s, id), n = s.consequences.dungeons[id].relayNode ? placeRelayNode(m, id, s, footFlood) : null;
    h.update(laid(m)); h.update(JSON.stringify([n?.x, n?.y, without(without(without(without(s.consequences.dungeons[id], 'hinge'), 'hingePlace'), 'wallwright'), 'wallPlace')])); // (the Hinge Pair's pin, hinge-pair.ts, added after)
    const a = id + A; s.consequences.dungeons[a] = entered(); const am: any = generatePinnedDungeon(s, a), an = s.consequences.dungeons[a].relayNode ? placeRelayNode(am, a, s, footFlood) : null;
    h.update(laid(am)); h.update(JSON.stringify([an?.x ?? null, without(without(without(without(s.consequences.dungeons[a], 'hinge'), 'hingePlace'), 'wallwright'), 'wallPlace')]));
  }
  return h.digest('hex');
}
// Fresh crossings: what the generator lays (and every history field but the new pin) is unchanged; only the relay decisions move.
function freshDigest() {
  const h = createHash('sha256');
  for (let i = 0; i < 120; i++) { const seed = `RAFRESH${i % 5}`, s = saveAt(seed, TIERS[i % 5]), id = crossingId(seed, i); s.consequences.dungeons[id] = { wending: 0 }; /* the Wending Deep's roll held (added after) */ pinDungeonLayout(s, id); const m: any = generatePinnedDungeon(s, id);
    h.update(laid(m)); h.update(JSON.stringify(without(without(without(without(without(without(s.consequences.dungeons[id], 'relayAnnex'), 'wending'), 'hinge'), 'hingePlace'), 'wallwright'), 'wallPlace'))); }
  return h.digest('hex');
}
// Recaptured on claude/hitchcrown (crossing variety version 3, 2026-12-27): checked floor by floor against main 67fee5388, all 440 the same but
// the six (five Unseen Crossing annexes entered fresh, one fresh crossing) that draw the Hitchcrown; histories first generated now pin version 3.
// Before: { old: 'b5f2a300bf0de0a95b15b1d97abe26257679bf5d9e6bb9c23d3584fe8ab319b2', fresh: 'e0f18c18ad6b33686c141fd269577d0818c9a9800c76630d6f1086695566b89e' }.
const MAIN = { old: '70243abcf603bd972269282011718088a507d8a0c2a4fb3eb57433615b676ce1', fresh: '38962c906b57b5dc9e1c2637b05b60ce75c933fd51ec29b9ed35d0100fea8894' }; // recaptured at b917b5aee0 (this change's head) with the fixtures' Wending Deep pin (wending 0): the same on claude/journey-dungeon

test('the version gate: every crossing decided before keeps its relays, their spots and its annex (none), byte for byte; fresh ground is laid as before', { timeout: 300000 }, () => {
  assert.equal(oldDigest(), MAIN.old, 'old floors and annexes as they were');
  assert.equal(freshDigest(), MAIN.fresh, 'fresh crossings generate as before (but the pin)');
  assert.ok(Object.isFrozen(RELAY_ANNEX) && RELAY_ANNEX.version === 1);
  const s = saveAt('RAPIN'), id = crossingId('RAPIN', 3); pinDungeonLayout(s, id);
  assert.equal(s.consequences.dungeons[id].relayAnnex, RELAY_ANNEX.version, 'a floor first decided now pins the version');
  const was = { visits: 1, relayNode: true, relayPattern: 3 }; relayNodeDecision(s, crossingId('RAPIN', 4), was, 'x'); assert.equal((was as any).relayAnnex, undefined, 'a decided floor never gains the pin');
  const late = { visits: 2 }; relayNodeDecision(s, crossingId('RAPIN', 5), late, 'x'); assert.equal((late as any).relayAnnex, undefined, 'nor a floor entered before relays existed');
  assert.equal(annexParentOf(id + A), id); assert.equal(annexParentOf(id), null);
  const a = id + A, ah: any = entered(); delete s.consequences.dungeons[id].relayAnnex; relayNodeDecision(s, a, ah, 'x'); assert.equal(ah.relayNode, false, 'the annex of an unpinned floor: no relay, as before');
});

test('the rate: about a third of relay-holding floors hold a second relay in their Unseen Crossing; none without the floor\'s own, none in a horde, grove or Bonewild', { timeout: 300000 }, () => {
  let held = 0, both = 0, none = 0, roll = 0;
  for (let i = 0; i < 1500; i++) { const seed = `RARATE${i % 9}`, s = saveAt(seed, TIERS[i % 5]), id = crossingId(seed, i); pinDungeonLayout(s, id); generatePinnedDungeon(s, id); const h = s.consequences.dungeons[id];
    if (relayAnnexRoll(seed, id)) roll++;
    if (h.relayNode !== true) { none++; assert.equal(annexRelayHeld(s, id), false, `${id}: no second relay without the first`); if (h.groveAscent >= 1 || h.dinoWilds >= 1) assert.equal(h.relayNode, false); continue; }
    held++; if (annexRelayHeld(s, id)) both++; assert.ok(!h.horde || !annexRelayHeld(s, id)); }
  assert.ok(Math.abs(roll / 1500 - RELAY_ANNEX.perThousand / 1000) < .04, `the draw ${roll}/1500`);
  assert.ok(Math.abs(both / held - RELAY_ANNEX.perThousand / 1000) < .05, `${both} of ${held} relay floors hold a second`);
  assert.ok(both / 1500 > .1 && both / 1500 < .3, `a thing, not every crossing: ${both}/1500 crossings`);
  const s = saveAt('RASPEC'), id = crossingId('RASPEC', 1); let f = 1; for (; f < 400 && !relayAnnexRoll('RASPEC', crossingId('RASPEC', f)); f++); const pid = crossingId('RASPEC', f);
  for (const k of ['horde', 'groveAscent', 'dinoWilds']) { s.consequences.dungeons[pid] = { relayNode: true, relayAnnex: 1, [k]: 1 }; assert.equal(annexRelayHeld(s, pid), false, `never in a ${k}`); }
  s.consequences.dungeons[pid] = { relayNode: true, relayAnnex: 1 }; assert.equal(annexRelayHeld(s, pid), true); assert.ok(id);
});

// Fresh crossings whose floor and annex both hold a relay (scratch saves, generatePinnedDungeon only); `chasm` picks Starfields or not.
function findPair(seed: string, n: number, chasm: boolean | null = false) { const out: string[] = [];
  for (let i = 0; i < 3000 && out.length < n; i++) { const id = crossingId(seed, i), s = saveAt(seed, 13); pinDungeonLayout(s, id); generatePinnedDungeon(s, id); const h = s.consequences.dungeons[id];
    if (annexRelayHeld(s, id) && (chasm === null || !!h.chasm === chasm) && !h.deepAnnex) out.push(id); }
  return out; }

test('at most one relay to a floor or annex, each on ground walked to from its guardian (and from the way in), every load', { timeout: 300000 }, () => {
  let checked = 0;
  for (const id of [...findPair('RAWALK', 18, false), ...findPair('RAWALKS', 6, true)]) { const seed = id.split(':')[1], s = saveAt(seed, 13);
    for (const area of [id, id + A]) { if (area !== id) s.consequences.dungeons[area] = entered();
      const m: any = generatePinnedDungeon(s, area); assert.equal(s.consequences.dungeons[area].relayNode, true, area);
      const n = placeRelayNode(m, area, s, footFlood), g = guardianOf(m); assert.ok(n && g, `${area}: placed`); assert.equal(placeRelayNode(m, area, s, footFlood), null, 'once');
      assert.equal(m.objects.filter((o: any) => o.kind === 'relayNode').length, 1, 'one relay on it');
      const w = m.width, t = m.tiles[n.y * w + n.x]; assert.ok(!t.blocked && !t.chasm && !t.environment, 'open, safe ground');
      assert.equal(footFlood(m, g)[n.y * w + n.x], 1, 'walked to from where its guardian stands');
      if (!m.chasm) assert.equal(footFlood(m, m.entry)[n.y * w + n.x], 1, 'and from the way in');
      const again: any = generatePinnedDungeon(s, area), n2 = placeRelayNode(again, area, s, footFlood); assert.deepEqual([n2.x, n2.y], [n.x, n.y], 'the same spot on every load'); checked++; } }
  assert.ok(checked >= 40, `${checked} relays`);
});

const idle = { state: { x: 0, y: 0 }, consume: () => false, held: () => false, reset() {} };
function enter(s: any, id: string) { s.session.activeDungeonId = id; const [rx, ry] = at(id); s.session.dungeonReturn = { rx, ry, x: 16, y: 16 }; const g: any = new Game(s, 0); g.rx = rx; g.ry = ry; g.loadArea('dungeon'); return g; }
const fell = (g: any) => { for (const e of g.enemies) if (!e.dead && !e.ambient) { e.hp = 0; g.defeatEnemy(e); e.dead = true; } assert.ok(g.save.consequences.dungeons[g.areaId()].guardianDefeated, 'the guardian fell'); };
const relayHere = (g: any) => g.map.objects.find((o: any) => o.kind === 'relayNode');
const answer = (g: any, choice: string) => { const o = relayHere(g); g.player.x = o.x; g.player.y = o.y; return g.interact(choice, o.id); };

test('each relay is its own choice: restore one, sever the other, one reward and one count each, never twice; exact resume in the annex and on the floor', { timeout: 300000 }, () => {
  const [id] = findPair('RAPLAY', 1, false); assert.ok(id, 'a crossing with two relays'); const seed = id.split(':')[1];
  for (const [first, second] of [['restore', 'sever'], ['sever', 'restore']]) {
    const s = saveAt(seed, 13); s.perception.aperture = Math.max(s.perception.aperture, 18); const g = enter(s, id), net = ensureRelayNetwork(s);
    const paid: any = { restore: 0, sever: 0 }, purse = () => [s.consumables.restorativeDraught || 0, s.materials.lumenDust || 0];
    const answerPaid = (choice: string) => { const [d, l] = purse(), r = answer(g, choice), [d2, l2] = purse(); if (r.ok) { assert.deepEqual([d2 - d, l2 - l], choice === 'restore' ? [1, 0] : [0, 2], `${choice} pays its own`); paid[choice]++; } else assert.deepEqual([d2, l2], [d, l], 'a refused answer pays nothing'); return r; };
    assert.ok(relayHere(g), 'the floor\'s relay'); assert.ok(!answer(g, first).ok, 'its guardian holds it');
    fell(g); let r = answerPaid(first); assert.ok(r.ok, r.message); assert.equal(Object.keys(net.nodes).length, 1); assert.ok(!answerPaid(second).ok, 'the floor answers once');
    assert.equal(knownRelaySectionsOf(s, id), 'dormant', 'the Atlas still marks the section: its annex relay waits');
    s.consequences.dungeons[id].resolved = true; g.loadArea('dungeon', false); const door = g.map.objects.find((o: any) => o.kind === 'apertureDoor'); assert.ok(door && perceived(door, s), 'the Unseen Crossing');
    g.player.x = door.x; g.player.y = door.y; assert.equal(g.interact('enter', door.id)?.transition, 'apertureDoor'); assert.equal(g.areaId(), id + A);
    const node = relayHere(g); assert.ok(node, 'a second relay in the annex'); assert.equal(node.areaId, id + A); assert.equal(node.state, 'dormant');
    assert.ok(!answer(g, second).ok, 'its own guardian holds it'); fell(g);
    r = answerPaid(second); assert.ok(r.ok, r.message); assert.equal(r.answered, 2, 'it counts toward the network');
    assert.deepEqual(Object.fromEntries(Object.entries(net.nodes).map(([k, v]: any) => [k, v.choice])), { [id]: first, [id + A]: second });
    assert.deepEqual(paid, { restore: 1, sever: 1 }, 'one reward for each relay');
    assert.ok(s.narrative.journal.some((j: any) => j.recordId === 'relay-fragment-1') && s.narrative.journal.some((j: any) => j.recordId === 'relay-fragment-2'), 'two fragments');
    assert.ok(!answerPaid(first).ok, 'the annex answers once'); assert.deepEqual(paid, { restore: 1, sever: 1 }); assert.equal(net.fragments, 2);
    assert.equal(knownRelaySectionsOf(s, id), 'answered', 'both answered');
    // exact resume: in the annex, then back on the floor
    const back: any = new Game(deserializeSave(serializeSave(g.exportSnapshot(5000))), 5500); assert.equal(back.areaId(), id + A);
    const rn = relayHere(back); assert.equal(rn.state, second); assert.ok(!back.interact(first, rn.id)?.ok, 'still answered after a reload');
    assert.equal(Object.keys(back.save.relayNetwork.nodes).length, 2); back.update(1 / 30, idle, 5533);
    const exit = back.map.objects.find((o: any) => o.kind === 'exit'); back.player.x = exit.x; back.player.y = exit.y; back.interact('exit', exit.id); assert.equal(back.areaId(), id);
    assert.equal(relayHere(back).state, first, 'the floor\'s relay as it was answered');
  }
});

const knownRelaySectionsOf = (s: any, id: string) => { const [rx, ry] = at(id), k = `${rx},${ry}`; s.explored ||= {}; s.explored[k] = true; s.atlas ||= {}; s.atlas[k] ||= { sites: [{ kind: 'dungeon' }] }; return knownRelaySections(s).get(k) ?? null; };

test('the Listener counts every relay: the second relay of one crossing can be the fifth that wakes the network', { timeout: 300000 }, () => {
  const [id] = findPair('RALIST', 1, false); const seed = id.split(':')[1], s = saveAt(seed, 13); s.perception.aperture = Math.max(s.perception.aperture, 18);
  const net = ensureRelayNetwork(s); for (let i = 0; i < RELAY_TARGET - 2; i++) net.nodes[`dungeon:${seed}:g1:900:${i}:far`] = { choice: 'restore', at: 1 };
  const g = enter(s, id); fell(g); assert.ok(answer(g, 'sever').ok); assert.ok(!s.narrative.facts['relay.networkAnswered']);
  s.consequences.dungeons[id].resolved = true; g.loadArea('dungeon', false); const door = g.map.objects.find((o: any) => o.kind === 'apertureDoor'); g.player.x = door.x; g.player.y = door.y; g.interact('enter', door.id);
  fell(g); const r = answer(g, 'restore'); assert.ok(r.ok); assert.equal(r.answered, RELAY_TARGET); assert.equal(r.networkAnswered, true, 'the fifth relay, in the annex, wakes the network');
  assert.ok(s.relayNetwork.coordinate, 'and the Mouth is known');
});

test('foresight agrees: the Atlas marks what the floors and annexes really hold; an annex without the roll, or of an old floor, holds none', { timeout: 300000 }, () => {
  let agree = 0;
  for (let i = 0; i < 300; i++) { const seed = `RAFORE${i % 5}`, s = saveAt(seed, 13), id = crossingId(seed, i); pinDungeonLayout(s, id); const m: any = generatePinnedDungeon(s, id), h = s.consequences.dungeons[id];
    const foreseen = annexRelayHeld(s, id), a = id + A; s.consequences.dungeons[a] = entered(); const am: any = generatePinnedDungeon(s, a), placed = s.consequences.dungeons[a].relayNode ? placeRelayNode(am, a, s, footFlood) : null;
    assert.equal(!!placed, foreseen, `${a}: the foresight and the annex agree`);
    const floorRelay = h.relayNode ? placeRelayNode(m, id, s, footFlood) : null; assert.equal(!!floorRelay, h.relayNode === true, `${id}: a floor decided to hold one holds one`);
    const k = knownRelaySectionsOf(s, id); assert.equal(k, h.relayNode === true || foreseen ? 'dormant' : null, `${id}: the Atlas`); agree++; }
  assert.equal(agree, 300);
  // an old floor (decided before the pin) whose annex would roll: no annex relay, and the Atlas shows only the floor's
  for (let f = 0; f < 400; f++) { const seed = 'RAOLDF', id = crossingId(seed, f); if (!relayAnnexRoll(seed, id)) continue; const s = saveAt(seed, 13);
    s.consequences.dungeons[id] = { discovered: true, visits: 1, relayNode: true, relayPattern: 3 }; const ns = ensureRelayNetwork(s); ns.nodes[id] = { choice: 'sever', at: 1 };
    assert.equal(annexRelayHeld(s, id), false); assert.equal(knownRelaySectionsOf(s, id), 'answered', 'answered and nothing waits'); break; }
});

test('the Deep Annex keeps its own rule: in a live section every floor holds its relay; each floor\'s Unseen Crossing rolls like any floor\'s', { timeout: 300000 }, async () => {
  const { annexRecord } = await import('../src/deep-annex.ts'); const { chasmRoll } = await import('../src/game.ts'); const { relayHeld } = await import('../src/relay-network.ts');
  let live = 0, dead = 0, annexRelays = 0;
  for (let i = 0; i < 40000 && live + dead < 24; i++) { const seed = `RADEEP${i % 5}`, id = crossingId(seed, i); if (!annexRecord(seed, id, chasmRoll(seed, id))) continue;
    const s = saveAt(seed, 13), [rx, ry] = at(id), cell = relayHeld(seed, rx, ry); cell ? live++ : dead++;
    for (let f = 1; f <= 3; f++) { const fid = annexFloorId(id, f); pinDungeonLayout(s, fid); const m: any = generatePinnedDungeon(s, fid), h = s.consequences.dungeons[fid];
      assert.equal(h.deepAnnex.floor, f); assert.equal(h.relayNode, cell, `${fid}: the section's cell, as before`); assert.equal(h.relayAnnex, RELAY_ANNEX.version);
      if (cell) assert.ok(placeRelayNode(m, fid, s, footFlood), 'placed on every floor');
      const a = fid + A; s.consequences.dungeons[a] = entered(); generatePinnedDungeon(s, a); assert.equal(s.consequences.dungeons[a].relayNode, cell && relayAnnexRoll(seed, fid), `${a}: its own roll`);
      if (s.consequences.dungeons[a].relayNode) annexRelays++; } }
  assert.ok(live >= 8 && dead >= 4, `${live} live, ${dead} dead annexes`); assert.ok(annexRelays > 0, 'some annex floors hold a relay in their Unseen Crossing');
});
