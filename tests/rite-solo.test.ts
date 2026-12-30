// A Rite of Ascendancy's beast is a solo fight (Tim, 2026-12-29: "The Joka and those other beasts will be solo fights in the Rites of
// Ascendancy"). While a rite beast (`riteBeast`) stands, no kin joiner comes: not the Joka to a Gnashmane or Lumenlynx rite, not either
// cat to a kin's rite, nor the cats' outrider tie-ins with the Stalker or the Questing Beast (gnashmane.ts gnashJoinPrey, lumen-lynx-join.ts
// lynxJoinPrey, kaiju-kin.ts isKaijuKinHost / kaijuMayJoin). The same beast met in the open world still draws its joiners. A runtime
// rule: nothing generated changes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave } from '../src/types.ts';
import { Game, characterStats } from '../src/game.ts';
import { RITE_ASCENT, saplingHere } from '../src/ascendancy.ts';
import { WORLD_BEASTS, NEW_BEAST_KIN, tuneWorldBeast } from '../src/world-beasts.ts';
import { GNASH_JOIN, gnashJoinPrey, gnashJoinRoll } from '../src/gnashmane.ts';
import { LYNX_JOIN, lynxJoinPrey, lynxJoinRoll } from '../src/lumen-lynx-join.ts';
import { KAIJU_JOIN } from '../src/kaiju.ts';
import { isKaijuKinHost, kaijuMayJoin, kaijuJoinRoll } from '../src/kaiju-kin.ts';

const SEED = 'RITE1', DT = 1 / 30;
const idle = { state: { x: 0, y: 0 }, consume: () => false, held: () => false, reset() {} };
const daisNear = (x0: number, y0: number) => { for (let r = 0; r < 40; r++) for (let dx = -r; dx <= r; dx++) for (const dy of [r - Math.abs(dx), -(r - Math.abs(dx))]) { const x = x0 + dx, y = y0 + dy; if (!saplingHere(SEED, x, y)) continue; const s: any = freshSave(); s.seed = SEED; const g: any = new Game(s, 0); g.rx = x; g.ry = y; g.loadArea('overworld', false); if (g.map.objects.some((o: any) => o.kind === 'saplingDais')) return [x, y]; } return null; };
const NEAR = daisNear(50, 0);
// Long enough for every joiner: Gnashmane at GNASH_JOIN.after, Lumenlynx at LYNX_JOIN.after, the Joka by KAIJU_JOIN.delay's end.
const LONG = Math.max(GNASH_JOIN.after, LYNX_JOIN.after, KAIJU_JOIN.delay[1]) + 6;
// A prey id every join's roll says yes to (so a joiner that does not come was held back by the rule, never by its roll).
const LUCKY = (() => { for (let i = 0; i < 20000; i++) { const id = `rite-solo:${i}`; if (gnashJoinRoll(SEED, id, 'kin') && lynxJoinRoll(SEED, id, 'kin') && kaijuJoinRoll(SEED, id, 0)) return id; } return null; })();
const save = () => { const s: any = freshSave(); s.seed = SEED; s.statPoints = 60; s.perception.aperture = 1e6; s.stats.Vigor += 5e6; return s; };

// A rite at NEAR, fed as fast as it goes, then its beast `id` called (as tests/rite-beasts-v5.test.ts does).
function riteWith(id: string) {
  const s = save(), g: any = new Game(s, 0); g.rx = NEAR![0]; g.ry = NEAR![1]; g.loadArea('overworld', false); g.paused = false; s.session.paused = false; g.enemies = [];
  const o = g.map.objects.find((q: any) => q.kind === 'saplingDais'), p = g.player; p.x = o.x; p.y = o.y + 1;
  let now = 1000; g.lastUpdateNow = now; assert.ok(g.interact('begin', o.id).ok);
  for (let t = 0; t < RITE_ASCENT.duration - 30 && g.rite && !g.rite.fed; t += .1) { now = 1000 + t * 1000; for (const e of g.enemies.filter((q: any) => q.riteFoe && !q.dead)) { e.hp = 0; e.dead = true; g.defeatEnemy(e); } p.hp = s.maxHp; g.lastUpdateNow = now; g.riteTick(.1, now); }
  assert.ok(g.rite?.fed, 'fed'); for (const e of g.enemies.filter((q: any) => q.riteFoe && !q.dead)) { e.hp = 0; e.dead = true; g.defeatEnemy(e); }
  now = g.rite.until + 1; g.riteBeastChoice = () => id; g.lastUpdateNow = now; g.riteTick(.1, now);
  const e = g.enemies.find((q: any) => q.id === g.rite.beast.eid); assert.ok(e && e.riteBeast === id && e.worldBeast === id, `${id}: the rite beast came`);
  e.id = LUCKY; g.rite.beast.eid = LUCKY; // a prey id every roll says yes to
  return { g, s, e, now };
}
// The same beast met in the open world, the same distance from her, roused.
function openWith(id: string) {
  const s = save(), g: any = new Game(s, 0); g.rx = NEAR![0]; g.ry = NEAR![1]; g.loadArea('overworld', false); g.paused = false; s.session.paused = false; g.enemies = [];
  const o = g.map.objects.find((q: any) => q.kind === 'saplingDais'), p = g.player; p.x = o.x; p.y = o.y + 1;
  const e: any = g.createEnemyFromSpawn({ id: LUCKY, kind: WORLD_BEASTS[id].kind, x: p.x + 4, y: p.y, boss: true, traits: [] }, 'overworld'); tuneWorldBeast(e, s, id, characterStats(s)); g.scaleToRegion(e); e.aggro = true; g.enemies.push(e);
  return { g, s, e, now: 1000 };
}
// `sec` s of fight: she stands by the ashes unharmed and idle, the beast never falls. Returns every joiner seen.
function fight(r: any, sec: number, each: () => void = () => {}) {
  const { g, s, e } = r, p = g.player, MX = s.maxHp = p.maxHp = characterStats(s).maxHp, seen = new Map();
  for (let i = 0; i < sec / DT; i++) { r.now += 1000 * DT; p.hp = MX; p.invulnerableUntil = 0; p.stunnedUntil = 0; e.hp = e.maxHp; g.update(DT, idle, r.now);
    for (const q of g.enemies) if (q.kinJoinOf) seen.set(q.id, q.kind); each(); }
  return seen;
}

test('the rule, pure: a standing rite beast holds back every join (its own fight, a kin\'s, the Stalker\'s and the Questing Beast\'s); the open world is unchanged', () => {
  assert.ok(LUCKY, 'a prey id every roll says yes to');
  const player = { x: 10, y: 10 }, near = (o: any) => ({ x: 12, y: 10, aggro: true, hp: 100, maxHp: 100, ...o });
  for (const id of NEW_BEAST_KIN) {
    const rite = near({ id: `rite-beast:${id}`, kind: WORLD_BEASTS[id].kind, worldBeast: id, riteBeast: id, riteFoe: true });
    assert.equal(gnashJoinPrey([rite], player, NEW_BEAST_KIN), null, `${id}: Gnashmane never joins a rite`);
    assert.equal(lynxJoinPrey([rite], player), null, `${id}: Lumenlynx never joins a rite`);
    assert.ok(!isKaijuKinHost(rite), `${id}: the Joka never answers a rite beast`);
    const open = { ...rite }; delete open.riteBeast; delete open.riteFoe;
    if (id !== 'gnashmane') assert.equal(gnashJoinPrey([open], player, NEW_BEAST_KIN)?.prey, open, `${id}: Gnashmane answers it in the open world`);
    if (id !== 'lumenLynx') assert.equal(lynxJoinPrey([open], player)?.prey, open, `${id}: Lumenlynx answers it in the open world`);
    if (id !== 'kaiju') assert.ok(isKaijuKinHost(open), `${id}: the Joka answers it in the open world`);
  }
  // the outrider tie-ins: the Stalker or the Questing Beast fought beside a standing rite beast draws neither cat, nor the Joka
  const rite = near({ id: 'rite-beast:x', kind: WORLD_BEASTS.sunTitan.kind, worldBeast: 'sunTitan', riteBeast: 'sunTitan', riteFoe: true });
  for (const tie of [near({ id: 'stalker-1-0', kind: 'stalker', stalker: true }), near({ id: 'qb-1', kind: 'questingBeast', questingBeast: true })]) {
    assert.ok(gnashJoinPrey([tie], player, NEW_BEAST_KIN) && lynxJoinPrey([tie], player), `${tie.id}: the cats answer it in the open world`);
    assert.equal(gnashJoinPrey([tie, rite], player, NEW_BEAST_KIN), null, `${tie.id} during a rite: no Gnashmane`); assert.equal(lynxJoinPrey([rite, tie], player), null, `${tie.id} during a rite: no Lumenlynx`);
  }
  const s = save(); assert.ok(kaijuMayJoin(s, []), 'the Joka may come in the open world'); assert.ok(!kaijuMayJoin(s, [rite]), 'never while a rite beast stands');
  const fallen = { ...rite, dead: true }; assert.equal(gnashJoinPrey([fallen, near({ id: 'stalker-1-0', kind: 'stalker', stalker: true })], player, NEW_BEAST_KIN)?.kind, 'stalker', 'a fallen rite beast holds nothing back');
});

for (const id of ['gnashmane', 'lumenLynx', 'kaiju']) {
  test(`a ${id} rite is a solo fight: ${LONG} s and no kin joiner comes, the beast stays in the rite; met in the open world, the same beast draws its joiner`, () => {
    const r = riteWith(id), { g, e } = r;
    const seen = fight(r, LONG, () => { assert.ok(g.rite && g.rite.beast?.eid === LUCKY, `${id}: the rite stands`); assert.ok(g.enemies.includes(e) && !e.dead && e.riteBeast === id && !e.kinJoinOf && !e.retreating && !e.fleeTo, `${id}: the rite beast stays in the rite`); });
    assert.equal(seen.size, 0, `${id}: no joiner (${[...seen.values()]})`); assert.ok(!e.jokaPlan, `${id}: no Joka plan rolled`);
    assert.ok(!g.save.lynxJoined?.includes(LUCKY) && !g.save.gnashmane?.joined?.includes?.(LUCKY), `${id}: no join noted`);
    // the open world: the same beast, the same prey id, draws its joiner
    const w = openWith(id), came = fight(w, LONG);
    assert.ok(came.size > 0, `${id}: in the open world a joiner comes`); assert.ok(![...came.values()].includes(WORLD_BEASTS[id].kind), `${id}: never itself`);
  });
}
