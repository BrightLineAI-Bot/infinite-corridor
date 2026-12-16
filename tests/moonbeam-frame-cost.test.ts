// Moon Phase frame cost (2026-12-11): moonbeam.ts tests distance before eligibility, builds a contact's credit key once a hit and
// remembers the foes a shot is inside of. None of it may change which foes are struck, in what order, or for how much.
// LOG_DIGEST is the digest of this scenario log made with the code before that change (release 1254's moonbeam.ts): 763 hits
// over taps, echoes and clones, every charge tier, both forms, Rephrase returns, counter swords, a thinned and refilled foe list,
// ineligible foes of every kind, a numeric id, and an exact resume mid-flight.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { MOONBEAM as M, moonbeamPress, tickMoonbeam, moonbeamCounter, savedMoonbeamRuntime, restoreMoonbeamRuntime } from '../src/moonbeam.ts';

// 2026-12-16 (charge-ring.ts): the scenario's full charges are let go 0.1 s into the full tier, inside the new perfect window, so
// they strike PERFECT_BONUS times as hard and the thinned foes fall sooner (763 hits -> 750). With the window set to zero width the
// old digest is reproduced exactly (checked when this was changed); this is that log with the perfect releases.
const LOG_DIGEST = 'e8bb08bcbf8855a869a3f9de2d69f622a27b897a5d04852a5c45d304304dc3ea';
function moonScenarioLog() {
  const log: string[] = [];
  function arena(o: any = {}) {
    const g: any = { save: { equipment: { primary: { id: M.key, awakened: o.awake ? { resonance: 'lunar', version: 1 } : null } }, activeWeaponSlot: 'primary',
      moonbeam: { v: 1, gauge: o.gauge || 0, uses: o.uses || 0, daggers: 0 } },
      player: { x: 0, y: 0, hp: 100, stamina: 100 }, enemies: [], area: 'test', map: { levelId: 'root' }, time: 0, wall: o.wall ?? Infinity, tag: o.tag,
      moonbeamPower: () => 100, moonbeamReach: (n: number) => n, moonbeamCooldownScale: () => 1, moonbeamAim: (d: any) => d || { x: 1, y: 0 },
      moonbeamChargeScale: () => o.scale || 1, moonbeamRephraseOn: () => !!o.rephrase,
      moonbeamOpen(x: number) { return x < this.wall; },
      moonbeamMove(dx: number, dy: number) { if (this.player.x + .5 + dx >= this.wall) return false; this.player.x += dx; this.player.y += dy; return true; },
      moonbeamDrag(e: any, dx: number, dy: number) { e.x += dx; e.y += dy; },
      moonbeamBlow(e: any, n: number, now: number, c: any) { const actual = Math.min(e.hp, n); e.hp -= actual; if (e.hp <= 0) e.dead = true;
        log.push(`${this.tag}|${Math.round(now)}|${e.id}|${actual.toFixed(6)}|${c.phase}|${c.origin}|${c.direct}|${c.proc}`); return actual; },
      moonbeamVisual() {}, chargedRelease() { return 1; }, areaId: () => 'one' };
    if (o.echo) { g.moonbeamEchoPlan = () => ({ copies: [{ delay: .05, share: .5 }, { delay: .1, share: .25 }] }); g.moonbeamClone = () => ({ x: .5, y: 1.45, share: .5 }); }
    return g;
  }
  // a ring of foes, some of them never eligible (dead, hidden, untargetable, a townsperson, hp 0), one large, two far off
  function crowd(g: any, hp = 1e6) {
    const at = [[1, 0], [1.6, .4], [2.2, -.3], [.6, .9], [-.8, .2], [3.1, 0], [4.4, .2], [1.2, -1.1], [5.5, -.4], [2.8, 1.3], [7, 0], [-3, -2]];
    at.forEach(([x, y], i) => g.enemies.push({ id: `f${i}`, x, y, hp, ...(i === 2 ? { dead: true } : i === 4 ? { hidden: true } : i === 6 ? { untargetable: true } : i === 7 ? { townsfolk: true } : i === 9 ? { bodyRadius: 1.2 } : {}) }));
    g.enemies.push({ id: 'zero', x: 1.4, y: .1, hp: 0 }, { id: 9, x: 2.5, y: .2, hp }); // a numeric id
  }
  const run = (g: any, s: number, held = false, dt = .01) => { for (let left = s; left > 1e-9;) { const st = Math.min(dt, left); left -= st; g.time += st * 1000; tickMoonbeam(g, st, g.time, { held: () => held }); } };
  const hold = (g: any, s: number, aim = { x: 1, y: 0 }) => { moonbeamPress(g, g.time, aim, 'attack'); run(g, s, true); };
  const release = (g: any) => tickMoonbeam(g, 0, g.time, { held: () => false });
  const full = M.hold.grace + M.hold.full;
  const cases: [string, any, (g: any) => void][] = [
    ['taps', {}, g => { for (let i = 0; i < 6; i++) { moonbeamPress(g, g.time, { x: 1, y: 0 }); run(g, .31); } }],
    ['taps-echo', { echo: true }, g => { for (let i = 0; i < 4; i++) { moonbeamPress(g, g.time, { x: 1, y: .2 }); run(g, .4); } }],
    ['light', {}, g => { hold(g, .45); release(g); run(g, .8); }],
    ['medium', {}, g => { hold(g, .9); release(g); run(g, 1); }],
    ['auger', {}, g => { hold(g, full + .1); release(g); run(g, 4); }],
    ['auger-rephrase', { rephrase: true }, g => { hold(g, full + .1); release(g); run(g, 4); }],
    ['counter-swords', { rephrase: true }, g => { hold(g, full + .05); moonbeamCounter(g, g.time); run(g, 1.5); }],
    ['great-taps', { uses: 6, wall: 6 }, g => { for (let i = 0; i < 4; i++) { moonbeamPress(g, g.time, { x: 1, y: 0 }); run(g, .7); } run(g, 2); }],
    ['great-light', { uses: 6, echo: true }, g => { hold(g, .45); release(g); run(g, 2); }],
    ['great-medium', { uses: 6, rephrase: true }, g => { hold(g, .9); release(g); run(g, 2); }],
    ['great-full', { uses: 6, rephrase: true, echo: true }, g => { hold(g, full + .1); release(g); run(g, 4); }],
    ['great-full-low-hp', { uses: 6 }, g => { for (const e of g.enemies) e.hp = Math.min(e.hp, 150); hold(g, full + .1); release(g); run(g, 4); }],
    ['waves-thinned', { uses: 6, rephrase: true }, g => { moonbeamPress(g, g.time, { x: 1, y: 0 }); run(g, .5); g.enemies = g.enemies.filter((e: any) => e.id !== 'f5'); run(g, .3); g.enemies.push({ id: 'late', x: 4, y: 0, hp: 1e6 }); run(g, 2); }],
  ];
  for (const [tag, o, act] of cases) { const g = arena({ ...o, tag }); crowd(g); act(g); }
  // an exact resume mid-flight: the shots' inside lists come back as ids and resolve again
  const a = arena({ uses: 6, rephrase: true, tag: 'resume-a' }); crowd(a); hold(a, full + .1); release(a); run(a, .7);
  const b = arena({ uses: 6, rephrase: true, tag: 'resume-a' }); b.save = structuredClone(a.save); b.player = structuredClone(a.player); b.enemies = structuredClone(a.enemies); b.time = a.time;
  restoreMoonbeamRuntime(b, JSON.parse(JSON.stringify(savedMoonbeamRuntime(a))));
  const mark = log.length; run(a, 3); const tail = log.slice(mark); log.length = mark; run(b, 3); const resumed = log.slice(mark);
  log.push(`resume-equal|${JSON.stringify(tail) === JSON.stringify(resumed)}|${tail.length}`);
  return log;
}

test('every Moon Phase contact strikes the same foes, in the same order, for the same damage as before', () => {
  const log = moonScenarioLog();
  assert.equal(log.length, 750);
  assert.equal(log.at(-1), 'resume-equal|true|110', 'a resumed fight lands exactly the hits the live one does');
  assert.equal(createHash('sha256').update(log.join('\n')).digest('hex'), LOG_DIGEST);
});
test('a resumed shot keeps only ids in its saved record and resolves them again', () => {
  const g: any = { save: { equipment: { primary: { id: M.key } }, activeWeaponSlot: 'primary', moonbeam: { v: 1, gauge: 0, uses: 4, daggers: 0 } }, player: { x: 0, y: 0, hp: 100, stamina: 100 },
    enemies: [{ id: 'a', x: 1.5, y: 0, hp: 1e6 }, { id: 'b', x: 2.5, y: 0, hp: 1e6 }], area: 'test', map: { levelId: 'root' }, time: 0,
    moonbeamPower: () => 100, moonbeamReach: (n: number) => n, moonbeamAim: (d: any) => d || { x: 1, y: 0 }, moonbeamOpen: () => true, moonbeamMove: () => true,
    moonbeamBlow: (e: any, n: number) => n, moonbeamVisual() {}, areaId: () => 'one' };
  moonbeamPress(g, 0, { x: 1, y: 0 }); for (let t = 0; t < 70; t++) tickMoonbeam(g, .01, (g.time += 10), { held: () => false });
  const raw = JSON.parse(JSON.stringify(savedMoonbeamRuntime(g))), inside = raw.shots.filter((q: any) => q.on).flatMap((q: any) => q.inside);
  assert.ok(inside.length > 0, 'a wave is inside a foe'); assert.ok(inside.every((id: any) => typeof id === 'string'), 'saved as ids');
});
