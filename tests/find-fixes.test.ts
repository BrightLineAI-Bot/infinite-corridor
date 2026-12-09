// Find and milestone fixes (docs/HERMES_PROJECT_FIELD_GUIDE.md "Unreleased — Find and milestone fixes"): a killing blow on the
// beat counts for beatKills; a world find stands only on reachable ground (FIND_PLACE.v 2), an old one in a walled pocket moves
// once and an old reachable one never moves; the Moon Phase scent works from the section alone; no flavour line hides a find's
// scent; the Infinite III gifts are told after the area loads.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game, updateEffects, BRAWLER_GEAR } from '../src/game.ts';
import { startJourney } from '../src/progression.ts';
import { createCombatant } from '../src/combat.ts';
import { fistOnBeat } from '../src/brawler-spells.ts';
import { hashSeed } from '../src/random.ts';
import { FIND_PLACE, findReach, reachableFindTile, settleFindSpot } from '../src/landscape.ts';
import { chooseWhipFind, layWhipFind, whipScent, DRIVERS_WHIP_FIND } from '../src/drivers-whip.ts';
import { chooseMinesFind, layMinesFind, minesScent } from '../src/plague-mines.ts';
import { chooseNunchakuFind, layNunchakuFind, nunchakuScent } from '../src/tool-nunchaku.ts';
import { chooseGourdFind, layGourdFind, gourdScent } from '../src/benders-gourd.ts';
import { chooseMoonbeamFind, layMoonbeamFind, moonbeamScent } from '../src/moonbeam-find.ts';
import { chooseTierFinds, laySkyHammerFinds, SKY_HAMMER_FIND } from '../src/sky-hammer.ts';
import { arena } from './nunchaku-helpers.ts';

const DT = 1 / 60;
// ---------------------------------------------------------------- 1. beatKills
function rhythm(hp: number, onBeat: boolean, frames = 60 * 8) {
  const { g, clock } = arena({ foes: 3, hp }); let n = 0, last = -1e9, base: any = null;
  const killed = () => n + 3 - g.enemies.filter((e: any) => !e.dead && e.hp > 0).length, beats = () => g.save.feats?.counts?.beatKills || 0;
  const respawn = () => { g.enemies = g.enemies.filter((e: any) => !e.dead && e.hp > 0); while (g.enemies.length < 3) g.enemies.push(Object.assign(createCombatant('ashling', 11.2, 10 + (n % 3 - 1) * .3), { id: `r${n++}`, hp, maxHp: hp, damage: 0, cooldown: 99, meleePatterns: [] })); };
  for (let f = 0; f < frames; f++) {
    const on = fistOnBeat(g.fistBeat, clock.t), press = onBeat ? ((on || (!g.fistBeat && clock.t - last > 900)) ? 'attack' : null) : (!on && clock.t - last > 700 ? 'attack' : null);
    if (on && !base) base = { k: killed(), b: beats() }; // from the first press on the beat: the opening press only starts the beat
    if (press) last = clock.t;
    g.player.invulnerableUntil = clock.t + 1e6; for (const e of g.enemies) e.speedMultiplier = 1e-6;
    let used = false; g.update(DT, { state: { x: 0, y: 0 }, consume: (k: string) => k === press && !used && (used = true), held: () => false }, clock.t); clock.t += DT * 1000;
    if (f % 20 === 0) respawn();
  }
  return { kills: killed() - base.k, beat: beats() - base.b };
}
test('beatKills: a single-blow kill on the beat counts, once; a multi-blow kill still counts once', () => {
  for (const hp of [8, 60]) {
    const r = rhythm(hp, true);
    assert.ok(r.kills > 10, `foes of ${hp} HP fell (${r.kills})`);
    assert.equal(r.beat, r.kills, `every kill on the beat counts once (${hp} HP): ${r.beat} of ${r.kills}`);
  }
});
test('updateEffects hands the killing blow to onDefeat before onHit, so its beat is read before the kill is counted', () => {
  const blow = (extra: any = {}) => ({ id: 'fx', x: .5, y: .45, radius: 1, pulse: 99, untilPulse: 0, life: 1, damage: 1e4, hits: {}, onBeat: true, ...extra });
  const e: any = { id: 'e', x: 0, y: 0, hp: 5, maxHp: 5 }, order: string[] = [], fx: any = blow();
  updateEffects([fx], [e], DT, (who: any, blow: any) => { order.push(`defeat:${blow?.id}`); }, (q: any) => q.damage, () => { order.push('hit'); });
  assert.deepEqual(order, ['defeat:fx', 'hit']);
  // the Game's onDefeat marks a beat kill: defeatEnemy → featKill counts it once, and onHit's landHit does not count again
  const { g, clock } = arena({ foes: 1, hp: 5 }); g.lastUpdateNow = clock.t; const foe = g.enemies[0];
  g.effects = [blow({ x: foe.x + .5, y: foe.y + .45, brawler: true, glyphHost: 'melee' })];
  g.update(DT, { state: { x: 0, y: 0 }, consume: () => false, held: () => false }, clock.t);
  assert.equal(foe.dead, true); assert.equal(g.save.feats.counts.beatKills, 1);
  const { g: off, clock: c2 } = arena({ foes: 1, hp: 5 }); const f2 = off.enemies[0];
  off.effects = [blow({ onBeat: undefined, x: f2.x + .5, y: f2.y + .45, brawler: true, glyphHost: 'melee' })];
  off.update(DT, { state: { x: 0, y: 0 }, consume: () => false, held: () => false }, c2.t);
  assert.equal(f2.dead, true); assert.equal(off.save.feats?.counts?.beatKills || 0, 0, 'a kill off the beat is not counted');
});

// ---------------------------------------------------------------- 2. reachable finds
// A flat 32×32 section whose lower right is a walled pocket (a ring of rock round x 18..29, y 18..29).
function pocketMap() {
  const tiles = Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'grass', blocked: false } as any));
  for (const t of tiles) if (((t.x === 17 || t.x === 30) && t.y >= 17 && t.y <= 30) || ((t.y === 17 || t.y === 30) && t.x >= 17 && t.x <= 30)) Object.assign(t, { kind: 'rock', blocked: true });
  return { width: 32, height: 32, entry: { x: 4, y: 4 }, objects: [] as any[], tiles };
}
const inPocket = (x: number, y: number) => x >= 18 && x <= 29 && y >= 18 && y <= 29;
const FINDS: any[] = [
  { name: 'whip', field: 'driversWhip', choose: chooseWhipFind, lay: layWhipFind },
  { name: 'mines', field: 'plagueMines', choose: chooseMinesFind, lay: layMinesFind },
  { name: 'nunchaku', field: 'nunchaku', choose: chooseNunchakuFind, lay: layNunchakuFind },
  { name: 'gourd', field: 'bendersGourd', choose: chooseGourdFind, lay: layGourdFind },
  { name: 'moon', field: 'moonbeam', choose: chooseMoonbeamFind, lay: layMoonbeamFind },
];
test('findReach: the pocket is unreachable, open ground joined to an edge is reachable', () => {
  const m = pocketMap(), r = findReach(m);
  assert.equal(r[20 * 32 + 20], 0); assert.equal(r[5 * 32 + 5], 1); assert.equal(r[0], 1); assert.equal(r[17 * 32 + 17], 0, 'rock');
});
test('reachableFindTile keeps the hash tile when it is reachable and otherwise picks only reachable ground', () => {
  const m = pocketMap(), open = m.tiles.filter((t: any) => !t.blocked), reach = findReach(m);
  let kept = 0, moved = 0;
  for (let k = 0; k < 400; k++) {
    const h = hashSeed(`pick:${k}`), old = open[h % open.length], at: any = reachableFindTile(m, open, h, reach);
    assert.equal(inPocket(at.x, at.y), false);
    if (!inPocket(old.x, old.y)) { assert.equal(at, old, 'a reachable hash tile is kept'); kept++; } else moved++;
  }
  assert.ok(kept > 0 && moved > 0);
  assert.equal(reachableFindTile(m, open.filter((t: any) => inPocket(t.x, t.y)), 7, reach), null, 'no reachable tile: none');
});
test('every one-a-world find and the tiered finds are laid on reachable ground (FIND_PLACE.v 2 recorded)', () => {
  for (const F of FINDS) for (let k = 0; k < 40; k++) {
    const s: any = freshSave(); s.seed = `REACH-${F.name}-${k}`; const f = F.choose(s), m = pocketMap();
    const o = F.lay(m, s, f.rx, f.ry, true); assert.ok(o, `${F.name} ${k} laid`);
    assert.equal(inPocket(o.x, o.y), false, `${F.name} ${k} at ${o.x},${o.y}`); assert.equal(s[F.field].find.place, FIND_PLACE.v);
  }
  for (let k = 0; k < 40; k++) {
    const s: any = freshSave(); s.seed = `REACH-tier-${k}`; const rec = chooseTierFinds(s, 'skyHammer', SKY_HAMMER_FIND, 0), f = rec.finds[0], m = pocketMap();
    assert.equal(laySkyHammerFinds(m, s, 0, f.rx, f.ry, true), 1); const o = m.objects.at(-1);
    assert.equal(inPocket(o.x, o.y), false, `tier ${k} at ${o.x},${o.y}`); assert.equal(f.place, FIND_PLACE.v);
  }
});
test('old saves: a laid find on reachable ground stays exactly where it is; one waiting in a pocket moves once, deterministically', () => {
  for (const F of FINDS) {
    const s: any = freshSave(); s.seed = `OLD-${F.name}`; const f = F.choose(s);
    // reachable: kept to the tile, whatever the new rule would choose
    Object.assign(f, { x: 3, y: 12 }); const m1 = pocketMap(), o1 = F.lay(m1, s, f.rx, f.ry, false);
    assert.deepEqual([o1.x, o1.y, f.x, f.y], [3, 12, 3, 12], `${F.name} reachable spot kept`); assert.equal(f.place, FIND_PLACE.v); assert.equal(f.from, undefined);
    // waiting in the pocket: moved to the nearest reachable tile its rule allows, the old tile kept as `from`
    delete f.place; Object.assign(f, { x: 20, y: 21 }); const m2 = pocketMap(), o2 = F.lay(m2, s, f.rx, f.ry, false);
    assert.equal(inPocket(o2.x, o2.y), false); assert.deepEqual(f.from, { x: 20, y: 21 }); assert.deepEqual([o2.x, o2.y], [16, 21], `${F.name}: the nearest reachable tile (ties: lower row, then left)`);
    // never again: the next load lays it where it now is, and a second save from the same old record moves it the same way
    const again = F.lay(pocketMap(), s, f.rx, f.ry, false); assert.deepEqual([again.x, again.y], [16, 21]);
    const twin: any = { x: 20, y: 21, state: 'waiting' }; settleFindSpot(pocketMap(), twin, pocketMap().tiles.filter((t: any) => !t.blocked && Math.hypot(t.x - 4, t.y - 4) >= 5 && t.x >= 2 && t.y >= 2 && t.x < 30 && t.y < 30));
    assert.deepEqual([twin.x, twin.y], [16, 21]);
    // opened in a pocket: left alone (nothing to take there), marked so it is never weighed again
    const s3: any = freshSave(); s3.seed = `OLD3-${F.name}`; const f3 = F.choose(s3); Object.assign(f3, { x: 20, y: 21, state: 'opened' });
    const o3 = F.lay(pocketMap(), s3, f3.rx, f3.ry, false); assert.deepEqual([o3.x, o3.y], [20, 21]); assert.equal(f3.place, FIND_PLACE.v);
  }
  // the tiered finds keep and move the same way
  const s: any = freshSave(); s.seed = 'OLD-tier'; const f = chooseTierFinds(s, 'skyHammer', SKY_HAMMER_FIND, 0).finds[0];
  Object.assign(f, { x: 3, y: 12 }); let m = pocketMap(); laySkyHammerFinds(m, s, 0, f.rx, f.ry, false); assert.deepEqual([m.objects.at(-1).x, m.objects.at(-1).y], [3, 12]);
  delete f.place; Object.assign(f, { x: 20, y: 21 }); m = pocketMap(); laySkyHammerFinds(m, s, 0, f.rx, f.ry, false); assert.deepEqual([m.objects.at(-1).x, m.objects.at(-1).y], [16, 21]); assert.deepEqual(f.from, { x: 20, y: 21 });
});
test('the new fields survive a save round trip (migrateSave) and a find at FIND_PLACE.v 2 is never moved', () => {
  const s: any = freshSave(); s.seed = 'ROUND'; const f = chooseWhipFind(s); Object.assign(f, { x: 20, y: 21 }); layWhipFind(pocketMap(), s, f.rx, f.ry, false);
  const back: any = migrateSave(JSON.parse(JSON.stringify(s))); assert.deepEqual(back.driversWhip.find, s.driversWhip.find);
  const pinned: any = { x: 20, y: 21, state: 'waiting', place: FIND_PLACE.v }; assert.equal(settleFindSpot(pocketMap(), pinned, pocketMap().tiles), false); assert.deepEqual([pinned.x, pinned.y], [20, 21]);
});

// ---------------------------------------------------------------- 3 and 4. scents
function journey(seed: string) { let s: any = freshSave(); s.seed = seed; startJourney(s, {}); s = migrateSave(structuredClone(s)); return new Game(s, 0) as any; }
const visit = (g: any, rx: number, ry: number) => { g.rx = rx; g.ry = ry; g.message = ''; g.loadArea('overworld', false); };
test('the Moon Phase scent is told from the section alone, before the shrine section has been loaded', () => {
  const s: any = freshSave(); s.seed = 'MOON-SCENT'; const f = chooseMoonbeamFind(s); assert.equal(f.x, undefined);
  assert.match(moonbeamScent(s, f.rx - 1, f.ry) || '', /east/); assert.match(moonbeamScent(s, f.rx, f.ry + 1) || '', /north/);
  assert.equal(moonbeamScent(s, f.rx, f.ry), null); assert.equal(moonbeamScent(s, f.rx - 2, f.ry), null);
  const g = journey('MOON-SCENT-G'); visit(g, 0, 0); const m = g.save.moonbeam.find; assert.equal(m.x, undefined, 'not yet laid');
  visit(g, m.rx - 1, m.ry); assert.equal(g.save.moonbeam.find.x, undefined); assert.ok(String(g.message).includes(moonbeamScent(g.save, m.rx - 1, m.ry)), g.message);
});
test('a find scent is never hidden by a flavour line: the Nunchaku, Gourd and Moon Phase scents have the whip scent\'s say', () => {
  const g = journey('SCENT-SAY'); visit(g, 0, 0);
  for (const [field, scent] of [['nunchaku', nunchakuScent], ['bendersGourd', gourdScent], ['moonbeam', moonbeamScent]] as any[]) {
    const f = g.save[field].find;
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, 1]]) {
      const rx = f.rx + dx, ry = f.ry + dy; visit(g, rx, ry);
      const later = [moonbeamScent, gourdScent, nunchakuScent].map((q) => q(g.save, rx, ry)), want = later.find(Boolean); // a later find's scent may follow it, never a flavour line
      assert.ok(scent(g.save, rx, ry), `${field} scent due at ${rx},${ry}`);
      assert.ok(String(g.message).includes(want), `${field} at ${rx},${ry}: ${g.message}`);
    }
  }
  // and the whip's, as before
  const w = g.save.driversWhip.find; visit(g, w.rx - 1, w.ry); assert.ok(whipScent(g.save, w.rx - 1, w.ry));
  assert.ok([whipScent, minesScent, nunchakuScent, gourdScent, moonbeamScent].some((q) => { const t = q(g.save, w.rx - 1, w.ry); return t && String(g.message).includes(t); }), g.message);
});

// ---------------------------------------------------------------- 5. the Infinite III gifts
test('the Infinite III gift notice survives loadArea\'s find scents: shown, queued and written in the Journal', () => {
  const s: any = freshSave(); s.seed = 'GIFT-SCENT'; startJourney(s, {}); const save: any = migrateSave(structuredClone(s)); save.perception.aperture = 3255;
  for (const { flag } of BRAWLER_GEAR) delete save.worldFlags[flag];
  const f = chooseWhipFind(save); Object.assign(save.session, { area: 'overworld', rx: f.rx - 1, ry: f.ry }); save.message = '';
  const g: any = new Game(save, 0); assert.ok(whipScent(save, f.rx - 1, f.ry), 'a scent is due where the journey resumes');
  assert.match(g.message, /In your pack: Iron Fists, Hammerfall, Great Sweep/); assert.match(g.glyphNotice, /In your pack: Iron Fists/);
  assert.ok(save.narrative.journal.some((j: any) => j.recordId === 'gift:brawler-gear' && /Iron Fists/.test(j.text)), 'a Journal line');
  g.update(DT, { state: { x: 0, y: 0 }, consume: () => false, held: () => false }, 16);
  assert.match(g.message, /In your pack: Iron Fists/, 'still shown after the first frame');
  const n = save.narrative.journal.length; const again: any = new Game(save, 0); assert.doesNotMatch(String(again.message), /In your pack: Iron Fists/, 'given once');
  assert.equal(save.narrative.journal.length, n);
});
