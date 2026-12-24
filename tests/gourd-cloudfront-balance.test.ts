// The Bender's Gourd with the Cloudfront (Tim, 2026-12-08): Conductive (a Cloudfront bolt on a Soaked foe hits harder) and
// Storm Hands (a gourd water hit on a foe the Cloudfront just electrified charges her water fists with lightning for a while).
// Measured on the real Game the way tests/gourd-balance.test.ts measures the gourd: a Wayfarer at level 15 with every point in
// Focus, the same relic gear on every primary, the Cloudfront the game would hand her at level 15 (power 17), 30 fps, 12 s,
// against a held world beast and against a pack of five. Every magic primary is measured with the same Cloudfront beside it
// (the comparable weapon-plus-tool setup), tapping Attack; the gourd also with its vortex in the rotation (the vortex is what
// Soaks). The table is printed; every number lives in benders-gourd.ts GOURD_STORM and cloudfront.ts CLOUDFRONT.soaked.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave } from '../src/types.ts';
import { Game, regionalScale, characterStats } from '../src/game.ts';
import { regionalThreat, APERTURE_THRESHOLDS } from '../src/world.ts';
import { normalizeItemUpgrade } from '../src/items.ts';
import { normalizeSockets } from '../src/glyphs.ts';
import { createCombatant } from '../src/combat.ts';
import { BENDERS_GOURD } from '../src/benders-gourd.ts';
import { cloudItem } from '../src/cloudfront.ts';

const DT = 1 / 30, SECS = 12;
const weapon = (name: string, property: string) => normalizeItemUpgrade(normalizeSockets({ id: `primary-${name.length}0915`, name, slot: 'primary', power: 30, basePower: 24, upgradeRank: 6, property, tier: 'relic', affixes: [{ id: 'attack', value: 3 }] }));
const PRIMARIES: Record<string, () => any> = {
  'Quandrix Staff': () => weapon('Quandrix Staff', 'arcane'), 'Salvage Blade': () => weapon('Salvage Blade', 'keen'),
  'Sky Crash': () => weapon('Sky Crash', 'star'), "Bender's Gourd": () => weapon("Bender's Gourd", 'tide'),
};
type Script = (i: number) => { tap: boolean; held: boolean };
// `cloud`: 0 none, 1 the Cloudfront, 2 the Cloudfront awakened (its rain Soaks). `pack`: five ordinary foes instead of the beast.
export function measure(primary: any, script: Script, { cloud = 1, pack = false, secs = SECS, awake = false } = {}) {
  const s: any = freshSave(); s.seed = 'GOURD-CLOUD-BALANCE'; s.level = 15; s.stats.Focus = 15; s.weaponLevel = 6; s.perception.aperture = APERTURE_THRESHOLDS[16];
  s.maxHp = characterStats(s).maxHp; s.hp = s.maxHp; s.equipment.primary = awake ? { ...primary, awakened: { resonance: 'wildfire', version: 1 } } : primary; s.activeWeaponSlot = 'primary';
  s.equipment.secondary = cloud ? { ...cloudItem(s, 0), ...(cloud === 2 ? { awakened: { resonance: 'wildfire', version: 1 } } : {}) } : null;
  const g: any = new Game(s, 0); g.rx = 40; g.ry = 0; g.loadArea('overworld'); g.setPaused(false, 0); g.enemies = []; g.projectiles = [];
  for (const t of g.map.tiles) if (Math.abs(t.x - 16) < 9 && Math.abs(t.y - 15) < 6) Object.assign(t, { blocked: false, kind: 'grass', structure: null, environment: null, elev: 0 });
  const p = g.player, big = 1e12, at: [number, number][] = [];
  if (pack) for (let i = 0; i < 5; i++) { const e = Object.assign(createCombatant('ashling', 17.4 + (i % 2) * .5, 14 + i * .5), { id: `pack${i}`, hp: big, maxHp: big, speedMultiplier: 1e-6, damage: 0, cooldown: 99, meleePatterns: [] }); g.enemies.push(e); at.push([e.x, e.y]); }
  else { const e = g.createEnemyFromSpawn({ id: 'world-beast:spinoRex:0', kind: 'spinoRex', x: 17.2, y: 15, boss: true, worldBeast: 'spinoRex', traits: [] }, 'overworld'); regionalScale(e, regionalThreat(40, 0)); e.hp = e.maxHp = big; e.aggro = true; g.enemies.push(e); at.push([e.x, e.y]); }
  p.x = 15; p.y = 15; s.lastAim = { x: 1, y: 0 }; p.facing = 'right'; // she stands where she is measured from the first frame (the spawn is a tile and a half off)
  let now = 1000, storm = 0; const frames = Math.round(secs / DT);
  for (let i = 0; i < frames; i++) {
    let { tap, held } = script(i);
    g.enemies.forEach((e: any, k: number) => { e.sweepFreeze = { build: 0, left: 30, hold: 30, guard: 0, tier: 0, idle: 0, calm: 0, fill: 0 }; e.x = at[k][0]; e.y = at[k][1]; });
    g.update(DT, { state: { x: 0, y: 0 }, consume: (k: string) => (k === 'attack' && tap ? !(tap = false) : false), held: (k: string) => k === 'attack' && held, aimDrag: () => null }, now += DT * 1000);
    p.x = 15; p.y = 15; p.hp = s.maxHp; s.lastAim = { x: 1, y: 0 }; p.facing = 'right';
    if (now < (Number(g.gourdStormUntil) || 0)) storm++;
  }
  return { dps: g.enemies.reduce((n: number, e: any) => n + (big - e.hp), 0) / secs, storm: storm / frames };
}
export const taps: Script = (i) => ({ tap: i % 3 === 0, held: false });
// The gourd's rotation: the vortex held from the press into the clap's perfect band, then taps until its cooldown is over.
const C = BENDERS_GOURD.clap, holdS = BENDERS_GOURD.hold.grace + BENDERS_GOURD.tiers.full + (C.perfect[0] + C.perfect[1]) / 2 + DT;
const holdF = Math.ceil(holdS / DT), cycleF = holdF + Math.ceil(BENDERS_GOURD.vortex.cooldown / DT) + 3;
export const rotation: Script = (i) => { const k = i % cycleF; return k < holdF ? { tap: k === 0, held: true } : { tap: k > holdF + 1 && (k - holdF) % 3 === 0, held: false }; };

test('the gourd with the Cloudfront against every magic primary with it, level 15 (a printed table)', () => {
  const rows: [string, number, number][] = [], res: Record<string, number> = {}, storm: Record<string, number> = {};
  for (const pack of [false, true]) {
    const where = pack ? 'pack of five' : 'world beast', put = (k: string, r: { dps: number; storm: number }) => { res[`${k}|${pack}`] = r.dps; storm[`${k}|${pack}`] = r.storm; rows.push([`${k}, ${where}`, r.dps, r.storm]); };
    for (const [n, w] of Object.entries(PRIMARIES)) if (n !== "Bender's Gourd") { put(`${n} taps + Cloudfront`, measure(w(), taps, { pack })); }
    put('Quandrix Staff taps + Cloudfront (awakened)', measure(PRIMARIES['Quandrix Staff'](), taps, { pack, cloud: 2 }));
    const G = PRIMARIES["Bender's Gourd"];
    put('Gourd taps alone', measure(G(), taps, { pack, cloud: 0 }));
    put('Gourd rotation alone', measure(G(), rotation, { pack, cloud: 0 }));
    put('Gourd taps + Cloudfront', measure(G(), taps, { pack }));
    put('Gourd rotation + Cloudfront', measure(G(), rotation, { pack }));
    put('Gourd awakened taps alone', measure(G(), taps, { pack, cloud: 0, awake: true }));
    put('Gourd awakened taps + Cloudfront', measure(G(), taps, { pack, awake: true }));
    put('Gourd rotation + Cloudfront (awakened)', measure(G(), rotation, { pack, cloud: 2 }));
  }
  console.log(`\n${'measure (level 15 Focus, 12 s)'.padEnd(62)} ${'dmg/s'.padStart(9)}  storm\n${rows.map(([n, v, st]) => `${n.padEnd(62)} ${v.toFixed(1).padStart(9)}  ${(st * 100).toFixed(0).padStart(3)}%`).join('\n')}`);
  for (const [, v] of rows) assert.ok(Number.isFinite(v) && v > 0);
  const at = (k: string, pack: boolean) => res[`${k}|${pack}`], fmt = (v: number) => v.toFixed(3);
  for (const pack of [false, true]) {
    // the best comparable pairing: any other magic primary with the same Cloudfront (like for like: awakened against awakened)
    const best = Math.max(at('Quandrix Staff taps + Cloudfront', pack), at('Salvage Blade taps + Cloudfront', pack), at('Sky Crash taps + Cloudfront', pack));
    const pair = Math.max(at('Gourd taps + Cloudfront', pack), at('Gourd rotation + Cloudfront', pack)), alone = Math.max(at('Gourd taps alone', pack), at('Gourd rotation alone', pack));
    const wet = at('Gourd rotation + Cloudfront (awakened)', pack) / at('Quandrix Staff taps + Cloudfront (awakened)', pack);
    assert.ok(pair / alone >= 1.25, `the pair is clearly above the gourd alone (${fmt(pair / alone)}, pack ${pack})`);
    assert.ok(pair / best >= 1 && pair / best <= 1.2, `the pair is in the top band of the comparable pairings, never far past it (${fmt(pair / best)}, pack ${pack})`);
    assert.ok(wet >= .95 && wet <= 1.2, `with the Cloudfront awakened, the pair against the staff with it (${fmt(wet)}, pack ${pack})`);
    console.log(`${pack ? 'pack of five' : 'world beast'}: the pair ${fmt(pair / alone)}x the gourd alone, ${fmt(pair / best)}x the best comparable pairing; awakened cloud ${fmt(wet)}x the staff's`);
    for (const k of ['Gourd taps alone', 'Gourd rotation alone', 'Gourd awakened taps alone']) assert.equal(storm[`${k}|${pack}`], 0, `no Storm Hands without the Cloudfront (${k})`);
    assert.ok(storm[`Gourd taps + Cloudfront|${pack}`] > .9, 'with the Cloudfront striking beside her fists, Storm Hands stays up');
  }
});
