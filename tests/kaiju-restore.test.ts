// The Joka joiner across a reload (release review of 1527): a Joka that came into its kin's fight and is alive at a reload comes back as
// it was (kaiju-kin.ts kaijuRestore, beside lynxRestore and gnashRestore), its wounds and joiner marks kept. Its host's plan has already
// `came`, so before this it was dropped and never came again. Felled after the reload, it pays once (world-beasts.ts kinJoinerSpoils).
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave } from '../src/types.ts';
import { Game, characterStats } from '../src/game.ts';
import { serializeSave, deserializeSave } from '../src/persistence.ts';
import { KAIJU_JOIN, KAIJU_KIND } from '../src/kaiju.ts';
import { kaijuKinTick, kaijuRestore } from '../src/kaiju-kin.ts';
import { WORLD_BEAST_IDS } from '../src/world-beasts.ts';

const idle = { state: { x: 0, y: 0 }, consume: () => false, held: () => false, reset() {} };
function fight() {
  // a real Gnashmane hunt (its kin host), claimed on this section, so a reload lays it again from its hunt
  let g: any = null, s: any = null, host: any = null;
  for (let ry = 3; ry < 40 && !host; ry++) { s = freshSave(); s.seed = 'JOKA-RESTORE'; s.level = 30; s.perception.aperture = 1e6; g = new Game(s, 0); g.paused = false; s.session.paused = false;
    for (const k of WORLD_BEAST_IDS) { s.worldBeasts[k].cooldown = 1e9; s.worldBeasts[k].active = null; } s.worldBeasts.gnashmane.cooldown = 0; s.worldBeasts.gnashmane.active = { rx: 20, ry, tries: 0 };
    g.rx = 20; g.ry = ry; g.loadArea('overworld', false); host = g.map.settlement ? null : g.enemies.find((q: any) => q.worldBeast === 'gnashmane') || null; }
  assert.ok(host, 'a Gnashmane hunt'); g.enemies = [host]; host.aggro = true; g.player.x = Math.max(3, Math.min(28, host.x)); g.player.y = Math.max(3, Math.min(28, host.y + 6));
  host.jokaPlan = { v: KAIJU_JOIN.version, t: 0, at: 3, warned: false, came: false, x: null, y: null };
  for (let i = 0; i < 30 * 4; i++) kaijuKinTick(g, 1 / 30, i * 33, characterStats);
  const j = g.enemies.find((q: any) => q.kind === KAIJU_KIND && q.kinJoinOf === host.id); assert.ok(j && j.kaijuJoin && j.noRewards && host.jokaPlan.came, 'the Joka came');
  return { g, s, host, j };
}
const reload = (g: any, now: number) => new Game(deserializeSave(serializeSave(g.exportSnapshot(now))), now);

test('a Joka joiner alive at a reload is there again: its health, its joiner marks, its host\'s plan; mid-move it resumes no move; one Joka, never two', () => {
  const { g, host, j } = fight(); let now = 5000;
  for (let i = 0; i < 30 * 3; i++) { now += 1000 / 30; g.player.hp = g.save.maxHp; host.hp = host.maxHp; g.update(1 / 30, idle, now); } // it fights a little
  j.hp = Math.round(j.maxHp * .55); const want = { hp: j.hp, maxHp: j.maxHp, damage: j.damage, id: j.id };
  const back: any = reload(g, now), k = back.enemies.find((q: any) => q.id === want.id);
  assert.ok(k, 'kept across a reload'); assert.equal(k.kind, KAIJU_KIND); assert.equal(k.hp, want.hp, 'its wounds'); assert.equal(k.maxHp, want.maxHp); assert.equal(k.damage, want.damage);
  assert.ok(k.kaijuJoin && k.kinJoinOf === host.id && k.noRewards && !k.worldBeast && !k.dead && !k.untargetable, 'its joiner marks');
  const h = back.enemies.find((q: any) => q.id === host.id); assert.ok(h && h.jokaPlan?.came, 'its host\'s plan stays came: no second Joka');
  assert.equal(back.enemies.filter((q: any) => q.kind === KAIJU_KIND && !q.dead).length, 1, 'one Joka');
  // it fights on after the reload, and a second reload keeps it again
  let t = now; for (let i = 0; i < 30 * 2; i++) { t += 1000 / 30; back.player.hp = back.save.maxHp; h.hp = h.maxHp; back.update(1 / 30, idle, t); }
  assert.ok(back.enemies.includes(k) && !k.dead, 'it stays while its kin fights'); const again: any = reload(back, t); assert.ok(again.enemies.some((q: any) => q.id === want.id && q.kaijuJoin && !q.dead), 'and through a second reload');
  // bounded: never past maxKin, never a second Joka, never a dead one
  const r: any = { enemies: [] }, J = (id: string, o: any = {}) => ({ id, kind: KAIJU_KIND, kaijuJoin: true, kinJoinOf: 'h', ai: {}, ...o });
  assert.equal(kaijuRestore(r, [J('a'), J('b'), J('c')], () => {}), 1, 'one Joka'); assert.equal(kaijuRestore({ enemies: [] }, [J('d', { dead: true }), J('e', { kinJoinOf: null }), { id: 'f', kind: 'gnashmane', kinJoinOf: 'h', ai: {} }], () => {}), 0, 'never a dead one, a non-joiner or another kind');
  const fade: any = { enemies: [] }; kaijuRestore(fade, [J('g', { fleeFade: .4, untargetable: true, kinLeft: 2 })], () => {}); assert.ok(fade.enemies[0].fleeFade == null && !fade.enemies[0].untargetable && fade.enemies[0].kinLeft === 0, 'one fading comes back whole (its host is judged afresh)');
});

test('felled after a reload, the Joka joiner pays exactly once; felled, it is not made again by a later reload', () => {
  const { g, j } = fight(); const now = 6000; j.hp = Math.round(j.maxHp * .3);
  const back: any = reload(g, now), k = back.enemies.find((q: any) => q.id === j.id); assert.ok(k);
  const m0 = back.save.currency, slain0 = Number(back.save.worldBeasts.kaiju.kinSlain) || 0;
  k.hp = 0; k.dead = true; back.defeatEnemy(k);
  assert.ok(back.save.currency > m0, 'it pays'); assert.equal(back.save.worldBeasts.kaiju.kinSlain, slain0 + 1, 'once'); assert.ok(back.save.worldBeasts.kaiju.kinPaid.includes(j.id));
  const m1 = back.save.currency; back.defeatEnemy(k); assert.equal(back.save.currency, m1, 'a second fall pays nothing');
  const later: any = reload(back, now + 500); assert.ok(!later.enemies.some((q: any) => q.id === j.id && !q.dead), 'felled: not made again');
  // the same body, reloaded from a save before it fell, pays nothing again (the ledger)
  const before: any = reload(g, now), k2 = before.enemies.find((q: any) => q.id === j.id); before.save.worldBeasts.kaiju.kinPaid = [...back.save.worldBeasts.kaiju.kinPaid]; const m2 = before.save.currency;
  k2.hp = 0; k2.dead = true; before.defeatEnemy(k2); assert.equal(before.save.currency, m2, 'the ledger: once a body');
});
