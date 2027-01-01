// Fracture pacing (Tim, 2026-12-31: "I might kill monsters, and then there's just nothing on screen... wait for a minute... or
// walk around, or stop moving... and then more monsters will come... I don't really have a consistent way to make the fracture
// continue"). A strong build, killing everything in sight at once, played with the real Game: standing still, attacking all the
// time, dodging, walking, running section after section, and in a dungeon. Whatever it does, once a wave is broken the next
// wave (or the Warden) comes within the breath (FRACTURED.flow), kills never stop for long, the meter fills, the Warden falls
// and the fracture seals; and the caps on wave creatures and on everything alive hold.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { dungeonId } from '../src/world.ts';
import { mapWidth } from '../src/tool-kit.ts';
import { FRACTURED, FRACTURE_WARDEN, waveRest } from '../src/fractured.ts';

const L = FRACTURED.flow, DT = .05, SIGHT = FRACTURED.sight;
const hostile = (e) => !e.dead && !e.ambient && !e.passiveBehavior && !e.retreating && !e.astralAllyOf && e.kind !== 'npc';
const fracLive = (g) => g.enemies.some((e) => !e.dead && (e.fracReinforcement || e.fracWarden));
function section(mode, rx, ry, seed = 'FRACTURE') { const s = freshSave(); s.seed = seed; s.fractured = mode; const g = new Game(s, 0); g.rx = rx; g.ry = ry; g.loadArea('overworld'); return g; }
function wild(mode, seed = 'FRACTURE', from = 4) { for (let x = from; x < from + 60; x++) { const g = section(mode, x, 4, seed); if (g.fracturedHere()) return g; } throw new Error('no Fractured section'); }
function hop(g) { do { g.rx++; g.loadArea('overworld', false); } while (!g.fracturedHere() && g.rx < 400); }
function dungeon(mode, seed = 'FRACTURE') {
  for (let rx = 3; rx < 30; rx++) for (let ry = -6; ry < 6; ry++) {
    const g = section(mode, rx, ry, seed), d = g.map.objects.find((o) => o.kind === 'dungeon' && !o.dungeonType); if (!d) continue;
    const s = g.save; s.session.dungeonReturn = { rx, ry, x: d.x, y: d.y + 1 }; s.session.activeDungeonId = dungeonId(s.seed, s.worldGeneration, rx, ry, d.id); g.loadArea('dungeon');
    if (g.fracturedHere() && !g.map.multiLevel) return g;
  }
  throw new Error('no Fractured dungeon');
}

// Plays `secs` s: every frame whatever is in sight dies at once (the Warden in about a second). `act` is stand, attack, dodge or
// walk; `travel` hops to the next section every `travel` s; a sealed section is left for the next. Returns what it measured.
function play(g, secs, act = 'stand', travel = 0) {
  const mode = g.fracturedHere(), pressed = new Set(), W = FRACTURE_WARDEN;
  const input = { state: { x: 0, y: 0 }, consume: (a) => pressed.delete(a), held: (a) => act === 'attack' && a === 'attack' };
  const out = { kills: 0, seals: 0, sections: 1, maxKillGap: 0, maxSpawnGap: 0, maxWave: 0, maxAdds: 0, overCap: 0 };
  let now = 1000, sinceKill = 0, sinceFrac = 0, inSection = 0, own = g.enemies.filter(hostile).length;
  for (let f = 0; f < secs / DT; f++) {
    now += DT * 1000; inSection += DT; const p = g.player; p.hp = g.save.maxHp; p.invulnerableUntil = now + 1e6;
    if (act === 'walk') input.state = { x: Math.cos(f * DT * .6), y: Math.sin(f * DT * .6) };
    if (act === 'attack' && f % 4 === 0) pressed.add('attack');
    if (act === 'dodge' && f % 20 === 0) { pressed.add('dodge'); input.state = { x: f % 40 ? 1 : -1, y: 0 }; }
    g.update(DT, input, now); const came = fracLive(g); // before the kills: a wave in sight dies the frame it comes
    let killed = false;
    for (const e of g.enemies) {
      if (!hostile(e) || Math.hypot(e.x - p.x, e.y - p.y) > SIGHT) continue;
      if (e.fracWarden && (e.hp -= e.maxHp * .05) > 0) continue;
      e.hp = 0; e.dead = true; g.defeatEnemy(e); out.kills++; killed = true;
    }
    const on = !!g.fracturedHere();
    // the caps: wave creatures under the mode's cap at the top pace, the Warden's calls under theirs, and nothing added past hardCap
    const live = g.enemies.filter(hostile), wave = live.filter((e) => e.fracReinforcement && !e.fracWardenAdd).length, adds = live.filter((e) => e.fracWardenAdd).length;
    out.maxWave = Math.max(out.maxWave, wave); out.maxAdds = Math.max(out.maxAdds, adds);
    if (wave > mode.cap + FRACTURED.pace.cap * FRACTURED.pace.max || adds > W.adds.cap || live.length > Math.max(mode.hardCap, own) + W.adds.cap + 1) out.overCap++;
    sinceKill = killed || !on ? 0 : sinceKill + DT; out.maxKillGap = Math.max(out.maxKillGap, sinceKill);
    sinceFrac = came || !on ? 0 : sinceFrac + DT; out.maxSpawnGap = Math.max(out.maxSpawnGap, sinceFrac); // nothing of the fracture alive: the breath, or a doorway's grace
    if (g.area === 'dungeon') { if (!on) { out.seals++; break; } continue; }
    if (!on || (travel && inSection >= travel)) { if (!on) out.seals++; hop(g); out.sections++; inSection = 0; sinceKill = sinceFrac = 0; own = g.enemies.filter(hostile).length; }
  }
  return out;
}

const SPAWN_GAP = Math.max(FRACTURED.grace, ...Object.values(FRACTURED.modes).map((m) => waveRest(m, 0))) + .2; // at most the longer of a doorway's grace and the breath
const KILL_GAP = 3 + 3.5; // s with nothing killed: the 3 s breath (or a doorway's 3 s grace) plus the walk in from just out of sight (measured at most 5.5; before: 30 to 60 s)

test('the breath between waves is exactly 3 s in both modes at every pace (Tim: "a three second breath between waves")', () => {
  for (const m of Object.values(FRACTURED.modes)) for (let k = 0; k <= FRACTURED.pace.max; k++) assert.equal(waveRest(m, k), 3, `${m.name} pace ${k}`);
  assert.equal(L.minRest, 3, 'a wave broken by withdrawing its stragglers waits the same breath');
  assert.ok(FRACTURED.grace <= 3, 'a doorway gives a short grace');
});

for (const [act, travel] of [['stand', 0], ['attack', 0], ['dodge', 0], ['walk', 0], ['stand', 8]]) test(`Fractured, a strong build that ${act}s${travel ? `, running on every ${travel} s` : ''}: the fracture never stalls, seals, and holds its caps`, () => {
  const r = play(wild('fractured'), 90, act, travel); if (process.env.FRAC_REPORT) console.log(act, travel, JSON.stringify(r));
  assert.ok(r.maxSpawnGap <= SPAWN_GAP, `nothing of the fracture alive for ${r.maxSpawnGap.toFixed(2)} s`);
  assert.ok(r.maxKillGap <= KILL_GAP, `no kill for ${r.maxKillGap.toFixed(2)} s`);
  assert.equal(r.overCap, 0, 'never past a cap'); assert.ok(r.maxWave > 0);
  if (!travel) assert.ok(r.seals >= 3, `${r.seals} seals in 90 s (before: about one a minute and a half standing)`);
  assert.ok(r.kills > 200, `${r.kills} kills`);
});

test('Frenzied, standing and running section after section: the same', () => {
  for (const travel of [0, 6]) { const r = play(wild('frenzied'), 60, 'stand', travel); if (process.env.FRAC_REPORT) console.log('frenzied', travel, JSON.stringify(r)); assert.ok(r.maxSpawnGap <= SPAWN_GAP && r.maxKillGap <= KILL_GAP && r.overCap === 0, JSON.stringify(r)); }
});

test('in a dungeon, standing and dodging: the same, under the dungeon\'s caps', () => {
  for (const act of ['stand', 'dodge']) { const r = play(dungeon('fractured'), 150, act); if (process.env.FRAC_REPORT) console.log('dungeon', act, JSON.stringify(r)); assert.ok(r.maxSpawnGap <= SPAWN_GAP && r.maxKillGap <= KILL_GAP && r.overCap === 0, `${act}: ${JSON.stringify(r)}`); assert.equal(r.seals, 1, `${act}: sealed`); }
});

// The causes, one by one.
const idle = { state: { x: 0, y: 0 }, consume: () => false, held: () => false };
function waveUp(mode = 'fractured') { const g = wild(mode); let now = 1000; g.update(DT, idle, now); for (let i = 0; i < (FRACTURED.grace + .5) / DT; i++) g.update(DT, idle, now += DT * 1000); return { g, now }; }
const waveOf = (g) => g.enemies.filter((e) => e.fracReinforcement && !e.fracWardenAdd && !e.dead);

test('a wave creature left off the screen is withdrawn (no reward, no meter, never saved), and the next wave comes after the breath', () => {
  let { g, now } = waveUp(); const p = g.player, w = waveOf(g); assert.ok(w.length > 1, 'a wave came');
  const [kept, ...rest] = w; for (const e of rest) { e.dead = true; e.hp = 0; e.rewarded = true; }
  kept.x = p.x + 20; kept.y = p.y; kept.aggro = true; kept.fracAge = L.arrive; // a kiter holding back across the section
  const meter = g.fractureMeter().kills, marks = g.save.currency;
  let t = 0; while (!kept.dead && t < 5) { kept.x = p.x + 20; kept.y = p.y; g.tickFractured(now += DT * 1000); t += DT; }
  assert.ok(kept.dead && kept.fracWithdrawn && kept.noRewards, `withdrawn after ${t.toFixed(2)} s`); assert.ok(t <= L.straggle + .2);
  assert.equal(g.fractureMeter().kills, meter, 'no meter'); assert.equal(g.save.currency, marks, 'no reward');
  let more = 0; while (!waveOf(g).length && more < 5) { g.tickFractured(now += DT * 1000); more += DT; }
  assert.ok(waveOf(g).length && more <= L.minRest + .1, `the next wave ${more.toFixed(2)} s after`);
  g.snapshotArea(); assert.ok(!(g.save.session.areas[g.areaStateId()].enemies || []).some((e) => e.fracReinforcement), 'reinforcements are never saved');
});

test('one caught behind a wall (no nearer for a while) is withdrawn; a kiter holding its range nearer by is not', () => {
  let { g, now } = waveUp(); const p = g.player, [stuck, kiter] = waveOf(g);
  for (const e of waveOf(g)) if (e !== stuck && e !== kiter) { e.dead = true; e.rewarded = true; }
  for (let t = 0; t < L.stuck.for + L.arrive + 1; t += DT) { stuck.x = p.x + L.stuck.beyond + 1; stuck.y = p.y; kiter.x = p.x + L.stuck.beyond - 2; kiter.y = p.y; g.tickFractured(now += DT * 1000); }
  assert.ok(stuck.dead && stuck.fracWithdrawn, 'the stuck one'); assert.ok(!kiter.dead, 'the kiter stays');
});

test('a pause or a long jump of the clock never counts as time off the screen', () => {
  let { g, now } = waveUp(); const p = g.player, e = waveOf(g)[0]; e.x = p.x + 20; e.y = p.y;
  g.tickFractured(now += 600000); g.tickFractured(now += 600000); assert.ok(!e.dead, 'two frames, however far apart, are at most two steps');
});

test('waves come in only on floor the Wayfarer can walk to; walled in, the nearest such floor is taken', () => {
  const g = wild('fractured'), p = g.player, w = mapWidth(g.map, g.area), R = 7;
  for (const t of g.map.tiles) if (Math.hypot(t.x - p.x, t.y - p.y) > R) t.blocked = true; // a room of radius 7: nothing at the usual 10–15 tiles
  g.enemies = g.enemies.filter((e) => Math.hypot(e.x - p.x, e.y - p.y) <= R && !e.seaKind);
  g.tickFractured(0); g.tickFractured((FRACTURED.grace + .1) * 1000);
  const came = waveOf(g); assert.ok(came.length >= FRACTURED.modes.fractured.pack[0], `${came.length} came`);
  const B = g.fracReach();
  for (const e of came) { const t = g.map.tiles[e.y * w + e.x]; assert.ok(Math.hypot(e.x - p.x, e.y - p.y) <= R + .01 && B.mark[e.y * w + e.x] === B.gen && !t.doorway && !t.blocked, `${e.id} at ${e.x},${e.y}`); }
  assert.equal(new Set(came.map((e) => `${e.x},${e.y}`)).size, came.length, 'no two on one tile');
});

test('never a sea creature on land; a crowded area sends its own creatures in when the waves have no room', () => {
  const g = wild('fractured'), M = FRACTURED.modes.fractured;
  g.tickFractured(0); g.tickFractured((FRACTURED.grace + .1) * 1000); assert.ok(!waveOf(g).some((e) => e.seaKind), 'no sea kind');
  for (const e of waveOf(g)) { e.dead = true; e.rewarded = true; }
  g.tickFractured((FRACTURED.grace + .2) * 1000); // the wave is broken
  for (let i = 0; g.enemies.filter(hostile).length < M.hardCap; i++) { const c = g.createEnemyFromSpawn({ id: `crowd-${i}`, kind: 'ashling', x: 2 + (i % 10), y: 2 + (i / 10 | 0), traits: [] }); c.aggro = false; g.enemies.push(c); }
  const calm = g.enemies.filter((e) => hostile(e) && !e.aggro && !e.seaKind && !e.fracWarden);
  g.fracState.nextAt = 0; g.tickFractured(1e6);
  assert.equal(waveOf(g).length, 0, 'no room: no wave'); assert.equal(calm.filter((e) => e.aggro).length, Math.min(L.rouse, calm.length), 'the nearest of the crowd come');
  assert.ok(g.enemies.filter(hostile).length <= M.hardCap, 'hardCap holds');
});

test('a Fracture Warden left far off is brought back to the Wayfarer, on floor she can reach', () => {
  const g = wild('fractured'), p = g.player, key = g.fractureAreaKey(); g.save.fractureSeals = { [key]: { kills: 999, sealed: false } };
  let now = 1000; for (let i = 0; i < 80; i++) g.update(DT, idle, now += DT * 1000);
  const warden = g.enemies.find((e) => e.fracWarden && !e.dead); assert.ok(warden, 'it steps through');
  for (let t = 0; t < L.arrive + L.straggle + 1 && Math.hypot(warden.x - p.x, warden.y - p.y) > L.far; t += DT) { if (t < L.arrive + L.straggle - .5) { warden.x = 1; warden.y = 1; } g.tickFractured(now += DT * 1000); }
  const d = Math.hypot(warden.x - p.x, warden.y - p.y); assert.ok(d <= FRACTURE_WARDEN.spawnDistance[1] + 1, `back at ${d.toFixed(1)} tiles`); assert.ok(!warden.dead);
});
