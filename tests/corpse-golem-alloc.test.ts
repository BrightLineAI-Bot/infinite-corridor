// The Flesh Golem's allocation (src/corpse-golem.ts, src/corpse-golem-view.ts), in a process of its own (other tests' shapes would
// make the measure noisy): the calm frame and the Close View plan allocate next to nothing; a fight allocates only what each blow
// hands the game.
import test from 'node:test';
import assert from 'node:assert/strict';
import v8 from 'node:v8';
import vm from 'node:vm';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game, characterStats } from '../src/game.ts';
import { createCombatant } from '../src/combat.ts';
import { ensureLattice } from '../src/transit-lattice.ts';
import { CENSER_ITEM } from '../src/items.ts';
import { censerRelease, censerBands, corpseScale, addIncense, incenseOn, CHARNEL_CENSER as C } from '../src/charnel-censer.ts';
import { REMAINS_KINDS as KIND, remainsState, remainsLay, liveRemains, tickRemains } from '../src/remains.ts';
import { CORPSE_GOLEM as G0, golemState, golemTryForm, golemDetonate, golemBite, golemSmoke, tickCorpseGolem, savedGolem, restoreGolem, liveGolem, golemHud, golemLifeFor, golemAuraMul, clearGolem } from '../src/corpse-golem.ts';
import { TOOL_FORMS, TOOL_FORM_KEYS, fieldForm } from '../src/lattice-fields.ts';
import { PROGRESSION_ROWS } from '../src/progression.ts';
import { friendlySummons } from '../src/drivers-whip.ts';
import { golemPlan, GOLEM_CV_TRIANGLES, drawCorpseGolem } from '../src/corpse-golem-view.ts';
import { remainsCvBegin, remainsCvCount, REMAINS_CV } from '../src/remains-cv.ts';

const censer = (power = 47) => ({ id: CENSER_ITEM.key, name: CENSER_ITEM.name, slot: 'primary', power, basePower: power, upgradeRank: 0, property: CENSER_ITEM.property, tier: 'rare', affixes: [] });
function arena(o: any = {}) {
  const s: any = freshSave(); s.seed = 'GOLEM-TEST'; s.level = 40; s.stats = { Might: 1, Finesse: 1, Focus: 21, Vigor: 11, Resolve: 1 };
  s.equipment.primary = censer(); s.maxHp = characterStats(s).maxHp; s.hp = s.maxHp;
  s.perception.aperture = 3255; s.farArray = { listeners: 1 }; ensureLattice(s); s.lattice.passives = o.passive === false ? [] : [G0.field];
  const g: any = new Game(s, 0);
  g.map = { ...g.map, width: 32, height: 32, exits: null, objects: [], enemySpawns: [], tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'ash', blocked: false })) };
  g.area = o.area ?? 'dungeon'; Object.assign(g.player, { x: 10, y: 10, facing: 'right', hp: s.maxHp, invulnerableUntil: 1e15 }); s.lastAim = { x: 1, y: 0 };
  g.enemies = []; remainsState(g);
  return { g, s, p: g.player, clock: { now: 1000 } };
}
let nid = 0;
const foe = (g, dx = 2, dy = 0, o: any = {}) => { const e: any = Object.assign(createCombatant('rootBrute', g.player.x + dx, g.player.y + dy), { id: `gfoe-${nid++}`, hp: o.hp ?? 1e9, maxHp: o.hp ?? 1e9, damage: o.damage ?? 0, speedMultiplier: o.still === false ? 1 : 1e-6 }, o.extra || {}); g.enemies.push(e); return e; };
const step = (g, clock, dt = .02) => g.update(dt, { state: { x: 0, y: 0 }, consume: () => false, held: () => false, aimDrag: () => null }, clock.now += dt * 1000);
const run = (g, clock, sec, dt = .02, each: any = null) => { for (let t = 0; t < sec - 1e-9; t += dt) { step(g, clock, dt); each?.(); } };
const fullHeld = () => censerBands(1).full + .05;
const slam = (g, clock) => { g.censer && (g.censer.cd.full = 0); return censerRelease(g, clock.now, fullHeld()); };
const lances = (g, clock) => { g.censer.cd.medium = 0; return censerRelease(g, clock.now, (C.ladder.bands.small + C.ladder.bands.full) / 2); };
const heaps = (g, n, kind = 'full', r = 2) => { for (let i = 0; i < n; i++) { const a = i * 2.2; remainsLay(g, g.player.x + .5 + Math.cos(a) * r, g.player.y + .45 + Math.sin(a) * r, kind); } };
function formed(o: any = {}) { const A = arena(o); heaps(A.g, o.n ?? 4, o.kind ?? 'full'); slam(A.g, A.clock); run(A.g, A.clock, G0.form.seconds + .05); return A; }

test('near-zero allocation: following, eating and the Close View plan allocate next to nothing; fighting only its blows', () => {
  v8.setFlagsFromString('--expose-gc'); const gc = vm.runInNewContext('gc');
  const measure = (fr, warm = 20000, n = 4000) => { for (let i = 0; i < warm; i++) fr(); gc(); const a0 = process.memoryUsage().heapUsed; for (let i = 0; i < n; i++) fr(); return (process.memoryUsage().heapUsed - a0) / n; };
  // calm: he follows her about, grooms, walks to a corpse and eats it; Close View plans his parts every frame
  { const { g, clock, p } = formed({ n: 8 }); const G = g.corpseGolem; let k = 0;
    const per = measure(() => { clock.now += 20; G.left = 40; G.hp = G.maxHp; if (++k % 200 === 0) { p.x = 10 + (k / 200 % 2) * 2; remainsLay(g, G.x + 1.5, G.y, 'full'); } tickRemains(g, .02, clock.now); tickCorpseGolem(g, .02, clock.now); remainsCvBegin(false, 'low'); golemPlan(g, false, 'low', clock.now); });
    console.log(`# calm: ${per.toFixed(0)} bytes a frame`); assert.ok(per < 256, `calm: about ${per.toFixed(0)} bytes a frame`); assert.ok(G.stats.eaten > 10 && G.stats.grooms > 0, 'he ate and groomed'); }
  // fighting in Wraith form among six foes: his own work allocates only the numbers each blow hands the game (the hook's arguments)
  { const { g, clock } = formed({ n: 8 }); const G = g.corpseGolem; for (let i = 0; i < 6; i++) foe(g, 2 + i * .3, (i - 2.5) * .5);
    let blows = 0; g.remainsBlow = () => { blows++; return 0; }; // the game's own blow (damage numbers, hit effects) is not his
    const per = measure(() => { clock.now += 20; G.left = 40; G.hp = G.maxHp; if (!(G.wraith > 0)) { G.wraithCd = 0; for (let i = 0; i < 5; i++) golemSmoke(g, 1); } tickCorpseGolem(g, .02, clock.now); g.golemLure(); remainsCvBegin(false, 'low'); golemPlan(g, false, 'low', clock.now); });
    const perBlow = per * 4000 / Math.max(1, blows / 6); console.log(`# fighting: ${per.toFixed(0)} bytes a frame, ${(blows / 24000).toFixed(2)} blows a frame`);
    assert.ok(per < 1536, `fighting: about ${per.toFixed(0)} bytes a frame`); assert.ok(blows > 1000, 'he fought'); void perBlow; }
  // and nothing is kept
  { const { g, clock } = formed({ n: 8 }); const G = g.corpseGolem; for (let i = 0; i < 4; i++) foe(g, 2 + i * .3, 0); g.remainsBlow = () => 0;
    const fr = () => { clock.now += 20; G.left = 40; G.hp = G.maxHp; tickCorpseGolem(g, .02, clock.now); }; for (let i = 0; i < 4000; i++) fr();
    gc(); const r0 = process.memoryUsage().heapUsed; for (let i = 0; i < 3000; i++) fr(); gc(); const kept = process.memoryUsage().heapUsed - r0; assert.ok(kept < 64 * 1024, `3000 frames kept ${(kept / 1024).toFixed(0)} KiB`); }
});

