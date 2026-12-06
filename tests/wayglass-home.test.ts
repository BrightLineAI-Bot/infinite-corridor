// Make home at the Wayglass (Tim, 2026-12-05: "add it to the Wayglass too"): a Listener town's lit Wayglass offers
// "Make <town> my home" (Game.wayglassHome / makeHomeAtWayglass; main.ts openInteraction draws the button), not an ordinary
// Wayglass and not a town that is already home. The Beast Hotel's door follows at once (Game.makeHome -> placeBeastHotel).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ensureHometowns, homeKey } from '../src/hometowns.ts';
import { relayCoordinate } from '../src/relay-network.ts';
import { Game } from '../src/game.ts';
import { freshSave, migrateSave } from '../src/types.ts';

const felled = () => { const s = freshSave(); s.seed = 'HOME'; s.relayNetwork = { version: 1, nodes: {}, fragments: 0, coordinate: relayCoordinate(s) }; s.farArray.listeners = 1; s.farArray.quiet = true; delete s.farArray.moves; delete s.farArray.atMouth; ensureHometowns(s); return s; };
const atTown = () => {
  const s = felled(), t = s.hometowns.towns[0], g = new Game(s, 0); g.rx = t.rx; g.ry = t.ry; g.loadArea('overworld');
  const glass = g.map.objects.find((o) => o.kind === 'checkpoint'); Object.assign(g.player, { x: glass.x, y: glass.y + 1 });
  return { s, t, g, glass, key: `${t.rx},${t.ry}` };
};

test('lighting a Listener town Wayglass opens the home choice; Act at it again does too', () => {
  const { s, t, g, glass, key } = atTown();
  assert.equal(g.wayglassHome(glass), null, 'not while unlit');
  const lit = g.interact(); assert.ok(s.checkpoints[key], 'Act lights it as before'); assert.match(lit.message, new RegExp(`${t.name} can be your home now`));
  assert.equal(g.interactionRequested, glass.id, 'the choice opens as it is lit');
  assert.deepEqual(g.wayglassHome(glass), { key, name: t.name });
  // Act at it again, from a spot by the glass where nothing else is in reach (the home choice comes last: release 1181 review).
  const spot = [[0, -1], [-1, 0], [1, 0], [0, 1], [-1, -1], [1, -1]].map(([dx, dy]) => ({ x: glass.x + dx, y: glass.y + dy })).find((p) => { Object.assign(g.player, p); return !g.nearestObject(); });
  assert.ok(spot, 'a free spot by the glass'); Object.assign(g.player, spot);
  g.interactionRequested = null; const again = g.interact();
  assert.equal(again.ok, true); assert.equal(g.interactionRequested, glass.id, 'a lit town Wayglass still answers Act'); assert.equal(homeKey(s), '0,0', 'opening the choice sets nothing');
});

test('an ordinary Wayglass offers no home, and the town that is home offers it no more', () => {
  const s = felled(), g = new Game(s, 0); let seen = 0;
  for (let i = 1; i <= 40 && seen < 3; i++) {
    const rx = i, ry = -i % 7; g.rx = rx; g.ry = ry; g.loadArea('overworld'); const glass = g.map.objects.find((o) => o.kind === 'checkpoint'); if (!glass) continue; seen++;
    s.checkpoints[`${rx},${ry}`] = { rx, ry, x: glass.x, y: glass.y, name: glass.name };
    assert.equal(g.wayglassHome(glass), null, `${rx},${ry}`);
    Object.assign(g.player, { x: glass.x, y: glass.y + 1 }); assert.equal(g.makeHomeAtWayglass(glass.id).ok, false); assert.equal(homeKey(s), '0,0');
  }
  assert.ok(seen >= 1, 'some ordinary Wayglasses were tried');
  const { s: s2, g: g2, glass, key } = atTown(); s2.checkpoints[key] = { rx: g2.rx, ry: g2.ry, x: glass.x, y: glass.y, name: glass.name }; s2.hometowns.home = key;
  assert.equal(g2.wayglassHome(glass), null); const r = g2.makeHomeAtWayglass(glass.id); assert.equal(r.ok, false); assert.match(r.message, /already home/);
});

test('Make <town> my home sets save.hometowns.home, survives a reload, and needs you at the Wayglass', () => {
  const { s, t, g, glass, key } = atTown(); g.interact(); g.interactionRequested = null;
  Object.assign(g.player, { x: glass.x + 6, y: glass.y }); assert.equal(g.makeHomeAtWayglass(glass.id).ok, false, 'from across the town'); assert.equal(homeKey(s), '0,0');
  Object.assign(g.player, { x: glass.x + 2, y: glass.y }); const r = g.makeHomeAtWayglass(glass.id);
  assert.equal(r.ok, true); assert.match(r.message, new RegExp(`${t.name} is home now`)); assert.equal(g.message, r.message);
  assert.equal(s.hometowns.home, key); assert.equal(migrateSave(JSON.parse(JSON.stringify(s))).hometowns.home, key);
  assert.equal(g.wayglassHome(glass), null, 'offered no more');
});

test('the Beast Hotel door appears in the new home at once, and leaves it when home goes elsewhere', () => {
  const { s, g, glass, key } = atTown(); g.interact();
  assert.equal(g.map.objects.some((o) => o.beastHotelDoor), false, 'no door before');
  g.makeHomeAtWayglass(glass.id);
  const door = g.map.objects.find((o) => o.beastHotelDoor); assert.ok(door, 'placed without a reload'); assert.equal(door.id, `beast-hotel-door:${key}`);
  assert.equal(g.enterBeastHotel(door).ok, true, 'and it opens');
  const h = new Game(s, 0); h.rx = g.rx; h.ry = g.ry; h.loadArea('overworld'); assert.equal(h.map.objects.filter((o) => o.beastHotelDoor).length, 1, 'one door after a load too');
  assert.equal(h.makeHome('0,0').ok, true); assert.equal(h.map.objects.some((o) => o.beastHotelDoor), false, 'no stale door once home is the Refuge');
});

test('the Wayglass panel draws the button; the Atlas button stays and moves the door too', () => {
  const main = readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8');
  assert.match(main, /game\.wayglassHome\(o\)/); assert.match(main, /wayglassSetHome/); assert.match(main, /makeHomeAtWayglass\(id\)/);
  assert.match(main, /b\.id = "mapSetHome"/); assert.match(main, /r = game\.makeHome\(k\)/);
});

test('the home choice never takes Act from what stands by the glass (the Deep shaft, the town cache, the Array Mouth)', () => {
  const { s, g, glass } = atTown(); g.interact(); g.interactionRequested = null; assert.ok(g.wayglassHome(glass));
  const snap = migrateSave(JSON.parse(JSON.stringify(g.exportSnapshot(5000)))); // a real save and resume, as a player has it
  let checked = 0;
  for (const o of g.map.objects) {
    if (o === glass || Math.hypot(o.x - glass.x, o.y - glass.y) >= 2.5) continue;
    for (const [dx, dy] of [[.6, 0], [-.6, 0], [0, .6], [0, -.6], [.4, .4], [-.4, -.4]]) {
      const h = new Game(structuredClone(snap), 6000); assert.equal(`${h.rx},${h.ry}`, `${g.rx},${g.ry}`);
      Object.assign(h.player, { x: o.x + dx, y: o.y + dy });
      h.sync(); const q = h.nearestObject(); if (!q || q.id !== o.id) continue; // stand where plain Act reached it before release 1181
      h.interact(); assert.notEqual(h.interactionRequested, glass.id, `${o.kind} keeps Act`); checked++;
    }
  }
  assert.ok(checked >= 3, `things by the glass were tried (${checked})`);
  assert.equal(homeKey(s), '0,0');
});

test('by a lit town Wayglass, a hold of Act still calls the hatchling and a tap opens the home choice (release 1183)', () => {
  const { s, g, glass } = atTown(); g.interact(); g.interactionRequested = null;
  s.mounts.hatchling.owned = true; s.mounts.hatchling.out = null; assert.equal(g.actCallable(), true);
  const spot = [[0, -1], [-1, 0], [1, 0], [0, 1], [-1, -1], [1, -1], [0, -2], [-2, 0], [2, 0]].map(([dx, dy]) => ({ x: glass.x + dx, y: glass.y + dy })).find((p) => { Object.assign(g.player, p); return !g.nearestObject() && !g.wayglassNear() && g.homeGlassNear()?.id === glass.id; });
  assert.ok(spot, 'a spot by the glass with nothing else in reach'); Object.assign(g.player, spot);
  // hold: the mountHold fills and calls him; the home choice does not open
  g.interact(); assert.ok(g.mountHold, 'Act arms the hold'); assert.equal(g.interactionRequested ?? null, null, 'not opened on the press');
  for (let t = 0; t < 1; t += .1) g.mountHoldTick(.1, true);
  assert.ok(s.mounts.hatchling.out, 'the hold called him'); assert.equal(g.interactionRequested ?? null, null, 'the home choice stayed shut');
  g.mountHoldTick(.1, false); assert.equal(g.interactionRequested ?? null, null, 'letting go of a finished hold opens nothing');
  // tap: let go before the hold fills, and the home choice opens
  g.interact(); g.mountHoldTick(.1, true); g.mountHoldTick(.1, false);
  assert.equal(g.interactionRequested, glass.id, 'a tap opens the home choice'); assert.match(g.message, /your home\?/);
  // with nothing to call, the press opens it at once
  s.mounts.hatchling.owned = false; g.interactionRequested = null; g.interact(); assert.equal(g.interactionRequested, glass.id);
});

test('at a dock town, whose Wayglass stands over deep water, Act still reaches the home choice (release 1184)', () => {
  const s = freshSave(); s.seed = 'S53'; s.relayNetwork = { version: 1, nodes: {}, fragments: 0, coordinate: relayCoordinate(s) }; s.farArray.listeners = 1; s.farArray.quiet = true; delete s.farArray.moves; delete s.farArray.atMouth; ensureHometowns(s);
  s.materials = { ...(s.materials || {}), wood: 99, stone: 99 };
  const t = s.hometowns.towns[0], g = new Game(s, 0); g.rx = t.rx; g.ry = t.ry; g.loadArea('overworld');
  const glass = g.map.objects.find((o) => o.kind === 'checkpoint'); Object.assign(g.player, { x: glass.x, y: glass.y + 1 }); g.interact(); g.interactionRequested = null;
  let shore = 0, opened = 0;
  for (let dy = -2.5; dy <= 2.5; dy += .5) for (let dx = -2.5; dx <= 2.5; dx += .5) {
    Object.assign(g.player, { x: glass.x + dx, y: glass.y + dy }); g.sync();
    if (g.nearestObject() || g.wayglassNear() || g.homeGlassNear()?.id !== glass.id || !g.shoreWater()) continue;
    shore++; g.interactionRequested = null; g.interact(); if (g.interactionRequested === glass.id) opened++;
  }
  assert.ok(shore >= 1, `S53's first town is a dock town (${t.name})`); assert.equal(opened, shore, 'every shore spot by the glass opens the home choice');
});
