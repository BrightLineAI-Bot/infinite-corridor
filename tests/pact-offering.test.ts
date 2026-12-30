// Burnt Offering (Tim, 2026-12-30; brawler-spells.ts HEAVENLY_PACT.offering): a rule of the Heavenly Pact for every charge
// weapon. While the Pact is open and an armed hold charges, the Pact pays a swing every `every` s and banks its strike (at most
// `max`); the release lands the bank in full on its first foe and `splash` of it on up to `splashFoes` others struck in that
// moment; a release that strikes nothing gives the stamina back, as a dodge does; death, a new area or a swap lose it. Never saved.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave } from '../src/types.ts';
import { Game, characterStats } from '../src/game.ts';
import { HEAVENLY_PACT, pactCost, pactOfferTick, pactOfferHit, pactOfferHold, pactOfferBanked, drawPactOffering } from '../src/brawler-spells.ts';
import { TREPHINING_ITEM } from '../src/items.ts';
import { bladeBands } from '../src/trephining-blade.ts';
import { drawChargeRings } from '../src/combat-visuals.ts';
import { ASCETIC, asceticItem, restoreAscetic } from '../src/ascetic-headdress.ts';
import { ensureLattice } from '../src/transit-lattice.ts';
import { createCombatant } from '../src/combat.ts';
import { pactReaches } from '../src/brawler-spells.ts';

const O = HEAVENLY_PACT.offering, DT = 1 / 30;

test('one data table: every .43 s, 6 banked, .35 splash on up to 4 other foes', () => {
  assert.deepEqual({ every: O.every, max: O.max, splash: O.splash, splashFoes: O.splashFoes }, { every: .43, max: 6, splash: .35, splashFoes: 4 });
  assert.ok(O.landMs > 0 && O.landMs <= HEAVENLY_PACT.windowMs, 'the bank waits no longer than a paid swing\'s strike');
  assert.ok(O.grace > 0 && O.burstLife > 0 && O.pip > 0);
});

// ---------------------------------------------------------------- the rule on a bare game (every hook it reads, nothing else)
function bare(o: any = {}) {
  const foes: any[] = [], landed: any[] = [];
  const g: any = { save: { maxStamina: 310, equipment: { primary: { id: 'w' } } }, player: { x: 0, y: 0, hp: 100, stamina: 310, dodgeUntil: 0, stunnedUntil: 0, heldUntil: 0 },
    weaponArts: { armed: true, hold: { on: true, held: 0 } }, pactUntil: 1e12, pactSwings: 0, area: 'a', lastUpdateNow: 0,
    pactOn(now: number) { return now < this.pactUntil; }, pactClass: () => 'medium', pactStrikePower: () => 100, orreryWhere: () => g.area,
    pactPay(now: number, arm: boolean) { assert.equal(arm, false, 'a banked strike never arms pactArmed'); const c = pactCost(310, 'medium'); if (this.player.stamina < c) return false; this.player.stamina -= c; this.pactSwings++; return true; },
    pactLand(e: any, amount: number) { landed.push([e.id, amount]); e.hp -= amount; return amount; }, ...o };
  for (let i = 0; i < 7; i++) foes.push({ id: `f${i}`, hp: 1e6 });
  return { g, foes, landed, cost: pactCost(310, 'medium') };
}
const run = (g: any, secs: number, t0: number) => { let t = t0; for (let i = 0; i < Math.round(secs / DT); i++) { t += DT * 1000; g.lastUpdateNow = t; pactOfferTick(g, DT, t); } return t; };

test('the bank fills one swing every .43 s while the armed hold charges, stops at 6, and pays as a swing pays', () => {
  const { g, cost } = bare(); let t = run(g, .4, 0); assert.equal(pactOfferBanked(g), 0, 'nothing before the first .43 s');
  t = run(g, .1, t); assert.equal(pactOfferBanked(g), 1); assert.equal(g.player.stamina, 310 - cost);
  t = run(g, 2.2, t); assert.equal(pactOfferBanked(g), 6); t = run(g, 3, t);
  assert.equal(pactOfferBanked(g), 6, 'the cap'); assert.equal(g.pactOffer.paid, 6 * cost); assert.equal(g.player.stamina, 310 - 6 * cost); assert.equal(g.pactOffer.amount, 600);
  // short of the stamina: nothing more is banked
  const s = bare(); s.g.player.stamina = cost * 2 + 1; run(s.g, 3, 0); assert.equal(pactOfferBanked(s.g), 2); assert.ok(s.g.player.stamina >= 0);
  // an unarmed hold, or a hold with the Pact shut, banks nothing
  const u = bare(); u.g.weaponArts.armed = false; run(u.g, 2, 0); assert.equal(pactOfferBanked(u.g), 0); assert.equal(u.g.player.stamina, 310);
  const n = bare({ pactUntil: 0 }); run(n.g, 2, 0); assert.equal(n.g.pactOffer, undefined, 'without the Pact nothing is made'); assert.equal(n.g.player.stamina, 310);
});

test('the release lands the bank in full on its first foe and .35 of it on at most 4 others struck in that moment', () => {
  const { g, foes, landed } = bare(); let t = run(g, 3, 0); assert.equal(pactOfferBanked(g), 6);
  g.weaponArts.hold.on = false; // let go: the release's blows come in the same moment
  for (const e of foes) pactOfferHit(g, e, t);
  pactOfferHit(g, foes[0], t); // the first foe again: nothing more
  assert.deepEqual(landed, [['f0', 600], ['f1', 210], ['f2', 210], ['f3', 210], ['f4', 210]]);
  assert.equal(g.pactOffer.burst.n, 6, 'the gold burst of the release');
  t = run(g, DT, t); pactOfferHit(g, foes[5], t + 1); assert.equal(landed.length, 5, 'spent: a later blow takes nothing'); assert.equal(g.pactOffer.land.first, null, 'no foe is held on to');
  // a late first blow (a lunge, a thrown art) inside landMs still takes it
  const b = bare(); let u = run(b.g, 1, 0); b.g.weaponArts.hold.on = false; u = run(b.g, .5, u); assert.equal(b.g.pactOffer.land.on, true);
  pactOfferHit(b.g, b.foes[3], u); assert.deepEqual(b.landed, [['f3', 200]]);
});

test('a release that strikes nothing gives the stamina back; a dodge or stun refunds; death, a new area or a swap lose it', () => {
  const miss = bare(); let t = run(miss.g, 3, 0); miss.g.weaponArts.hold.on = false; t = run(miss.g, O.landMs / 1000 + .1, t);
  assert.equal(miss.g.player.stamina, 310, 'refunded'); assert.equal(miss.landed.length, 0); assert.equal(miss.g.pactOffer.land.on, false);
  pactOfferHit(miss.g, miss.foes[0], t); assert.equal(miss.landed.length, 0, 'too late: the strikes are gone');
  const dodge = bare(); t = run(dodge.g, 1.5, 0); assert.ok(dodge.g.player.stamina < 310); dodge.g.player.dodgeUntil = t + 300; dodge.g.weaponArts.hold.on = false; run(dodge.g, DT, t);
  assert.equal(dodge.g.player.stamina, 310, 'a dodge refunds'); assert.equal(dodge.g.pactOffer.land.on, false, 'and lands nothing'); assert.equal(pactOfferBanked(dodge.g), 0);
  const stun = bare(); t = run(stun.g, 1.5, 0); stun.g.player.stunnedUntil = t + 300; stun.g.weaponArts.hold.on = false; run(stun.g, DT, t); assert.equal(stun.g.player.stamina, 310);
  for (const lose of [(g: any) => { g.player.hp = 0; }, (g: any) => { g.area = 'b'; }, (g: any) => { g.save.equipment.primary = { id: 'x' }; }]) {
    const L = bare(); t = run(L.g, 1.5, 0); const left = L.g.player.stamina; lose(L.g); L.g.weaponArts.hold.on = false; run(L.g, 1.5, t);
    assert.equal(L.g.player.stamina, left, 'lost: no refund'); assert.equal(L.g.pactOffer.land.on, false); assert.equal(pactOfferBanked(L.g), 0);
  }
});

test('the holds it reads: the arts\' armed hold and the armed Compass past its grace; never the Headdress\'s charged Pop', () => {
  assert.equal(pactOfferHold({ weaponArts: { armed: false, hold: { on: true } } }), null);
  const H = { on: true }; assert.equal(pactOfferHold({ weaponArts: { armed: true, hold: H } }), H);
  assert.equal(pactOfferHold({ ascetic: { hold: { on: true, t: 1.5, level: 3 } } }), null, 'the Headdress is outside the Pact (HEAVENLY_PACT.exempt)');
  const C = { elapsed: .5 }; assert.equal(pactOfferHold({ compass: { armed: false, hold: C } }), null, 'unarmed: never its full band'); assert.equal(pactOfferHold({ compass: { armed: true, hold: C } }), C);
});

// ---------------------------------------------------------------- the real Game: the Trephining Blade's ladder
const bladeItem = () => ({ id: TREPHINING_ITEM.key, name: TREPHINING_ITEM.name, slot: 'primary', power: 20, basePower: 20, upgradeRank: 0, property: TREPHINING_ITEM.property, tier: 'rare', affixes: [] });
function arena() {
  const s: any = freshSave(); s.seed = 'PACT-OFFERING'; s.level = 20; s.stats.Vigor = 20; s.equipment.primary = bladeItem(); s.activeWeaponSlot = 'primary';
  const st = characterStats(s); s.maxHp = st.maxHp; s.hp = s.maxHp; s.maxStamina = st.maxStamina;
  const g: any = new Game(s, 0); g.loadArea('overworld'); g.setPaused(false, 0); g.enemies = []; g.projectiles = [];
  const p = g.player; p.hp = s.maxHp; p.stamina = s.maxStamina; for (const t of g.map.tiles) if (Math.abs(t.x - p.x) < 8 && Math.abs(t.y - p.y) < 6) Object.assign(t, { blocked: false, kind: 'grass', structure: null, environment: null, elev: 0 });
  return { g, p, s, clock: { now: 1000 } };
}
function foe(g: any, dx: number, dy = 0, id = 'f') { const p = g.player, e = g.createEnemyFromSpawn({ id, kind: 'ashling', x: p.x + dx, y: p.y + dy, traits: [] }, 'overworld'); e.hp = e.maxHp = 1e7; e.damage = 0; e.speed = 0; e.speedMultiplier = 1e-6; g.enemies.push(e); return e; }
const input = (o: any = {}) => { let tap = !!o.tap; return { state: { x: 0, y: 0 }, consume: (k: string) => (k === 'attack' && tap ? !(tap = false) : false), held: (k: string) => !!o.held && k === 'attack', aimDrag: () => null }; };
function step(g: any, clock: any, n = 1, o: any = {}) { for (let i = 0; i < n; i++) g.update(DT, input(i === 0 ? o : { held: o.held }), clock.now += DT * 1000); }
function armed(pact: boolean) {
  const A = arena(), { g, p, clock } = A; if (pact) g.pactUntil = 1e12;
  const landed: number[] = [], land = g.pactLand.bind(g); g.pactLand = (e: any, a: number, n: number) => { landed.push(a); return land(e, a, n); };
  for (let i = 0; i < 3; i++) { step(g, clock, 1, { tap: true }); step(g, clock, 18); p.stamina = A.s.maxStamina; p.hp = A.s.maxHp; }
  assert.equal(g.weaponArts?.armed, true, 'three presses arm the ladder'); return { ...A, landed };
}

test('the real Game: a Trephining Blade hold banks under the Pact, and its Red Undertow lands the bank and its splash', () => {
  const { g, p, s, clock, landed } = armed(true); const foes = [foe(g, 1.4), foe(g, -1.6, 0, 'b'), foe(g, 0, 1.5, 'c')];
  const n0 = g.pactSwings || 0, st0 = p.stamina, b = bladeBands(1), hold = (b.small + b.full) / 2; // the medium band: the Red Undertow
  step(g, clock, Math.round((hold + .2) / DT), { held: true });
  assert.equal(g.weaponArts.hold.on, true, 'still charging'); const n = pactOfferBanked(g);
  const h = g.weaponArts.hold.held; assert.ok(n >= Math.floor(h / O.every) && n <= Math.floor((h + DT) / O.every + 1e-9), `one swing every .43 s of the charge: ${n} in ${h.toFixed(2)} s`); assert.ok(n >= 2);
  assert.equal(g.pactSwings - n0, n, 'each banked strike paid one swing'); assert.equal(g.pactOffer.paid, n * pactCost(s.maxStamina, g.pactClass())); assert.ok(p.stamina < st0, 'paid from the stamina');
  const bank = g.pactOffer.amount; assert.ok(bank > 0);
  const before = landed.length; step(g, clock, Math.round(1 / DT)); // let go: the Undertow rises under the foes
  const off = landed.slice(before).filter((a) => Math.abs(a - bank) < 1e-6 || Math.abs(a - bank * O.splash) < 1e-6); // (a paid tap's own strike may land too)
  assert.ok(off.length >= 2 && Math.abs(off[0] - bank) < 1e-6, `the bank in full first: ${landed.join(', ')} of ${bank}`);
  assert.equal(off.filter((a) => Math.abs(a - bank) < 1e-6).length, 1, 'the bank lands once');
  for (const a of off.slice(1)) assert.ok(Math.abs(a - bank * O.splash) < 1e-6, 'the others take the splash');
  assert.ok(off.length <= 1 + O.splashFoes); assert.ok(foes.every((e) => e.hp < 1e7));
  assert.equal(g.weaponArts.presses, 0, 'banked strikes are no presses: the ladder is not re-armed'); assert.equal(g.weaponArts.armed, false);
});

test('the real Game: a dodge mid-charge gives the bank\'s stamina back; without the Pact a hold costs nothing and nothing is banked', () => {
  const A = armed(true); foe(A.g, 1.4); A.p.stamina = A.s.maxStamina * .5; step(A.g, A.clock, Math.round(1.3 / DT), { held: true }); assert.ok(pactOfferBanked(A.g) >= 2); const paid = A.g.pactOffer.paid, st = A.p.stamina;
  A.p.dodgeUntil = A.clock.now + 400; step(A.g, A.clock, 2, { held: true }); assert.equal(A.g.weaponArts.hold.on, false, 'the dodge cancels the charge');
  assert.ok(A.p.stamina >= Math.min(A.s.maxStamina, st + paid) - 1e-6, `refunded ${A.p.stamina - st} of ${paid}`); assert.equal(A.landed.length, 0); assert.equal(pactOfferBanked(A.g), 0);
  const B = armed(false), e = foe(B.g, 1.4), st1 = B.p.stamina; step(B.g, B.clock, Math.round(1.3 / DT), { held: true }); assert.equal(B.g.weaponArts.hold.on, true);
  assert.equal(B.p.stamina, st1, 'no Pact: the hold is free'); assert.equal(B.g.pactOffer, undefined); step(B.g, B.clock, 30); assert.equal(B.landed.length, 0); assert.ok(e.hp < 1e7, 'the Undertow itself still strikes');
});

test('never saved: a snapshot taken mid-charge carries no bank, and a resumed game has none', () => {
  const A = armed(true); foe(A.g, 1.4); step(A.g, A.clock, Math.round(1.3 / DT), { held: true }); assert.ok(pactOfferBanked(A.g) > 0);
  const snap = JSON.stringify(A.g.exportSnapshot(A.clock.now)); assert.ok(!/pactOffer|"offering"/.test(snap), 'runtime only');
  const h: any = new Game(JSON.parse(snap).save || A.g.save, A.clock.now + 1000); assert.equal(h.pactOffer, undefined);
});

test('bounded: 60 s of charges and releases with cooldowns wiped, the bank never past 6, the pips at most 6, nothing NaN', () => {
  const A = armed(true), { g, p, s, clock } = A; for (let i = 0; i < 6; i++) foe(g, 1.2 + (i % 3) * .3, (i % 2 ? 1 : -1) * .5 * Math.floor(i / 2), `f${i}`);
  let maxBank = 0, maxIds = 0; const ctx: any = new Proxy({ n: 0 }, { get: (t: any, k) => (k in t ? t[k] : () => { t.n++; }), set: (t: any, k, v) => { t[k] = v; return true; } });
  for (let i = 0; i < Math.round(60 / DT); i++) {
    const phase = i % 150, o = phase === 0 ? { tap: true } : phase < 30 ? {} : phase < 140 ? { held: true } : {};
    if (phase < 30 && phase % 9 === 0) Object.assign(o, { tap: true });
    step(g, clock, 1, o); p.stamina = s.maxStamina; p.hp = s.maxHp; if (g.blade?.cd) for (const k in g.blade.cd) g.blade.cd[k] = 0;
    for (const k in s.magicSkills.cooldowns) s.magicSkills.cooldowns[k] = 0;
    maxBank = Math.max(maxBank, g.pactOffer?.n || 0); maxIds = Math.max(maxIds, g.pactOffer?.land?.ids.length || 0);
    if (i % 10 === 0) { const d = drawPactOffering(ctx, g, (q: any) => [q.x * 40, q.y * 40], 40, i * DT); assert.ok(d <= O.max + 1); }
  }
  assert.ok(maxBank > 0 && maxBank <= O.max); assert.equal(maxIds, O.splashFoes); assert.ok(A.landed.length > 0, 'releases landed banks');
  assert.ok(A.landed.every((a) => Number.isFinite(a) && a >= 0)); assert.ok(g.enemies.every((e: any) => Number.isFinite(e.hp)));
  assert.ok(Number.isFinite(p.stamina) && p.stamina >= 0); assert.ok(g.effects.length < 80 && g.projectiles.length < 80);
  assert.equal(g.pactFlares.length, HEAVENLY_PACT.flares, 'the flares stay a fixed ring');
});

test('drawn in both views\' charge-ring pass: gold pips while banked, a burst on release, nothing without a bank', () => {
  const calls: string[] = [], ctx: any = new Proxy({}, { get: (t: any, k: any) => (k in t ? t[k] : (...a: any[]) => { calls.push(String(k)); }), set: (t: any, k, v) => { t[k] = v; return true; } });
  const { g } = bare(); g.lastUpdateNow = 0; assert.equal(drawPactOffering(ctx, g, (q: any) => [q.x, q.y], 40, 0), 0, 'no record yet: nothing');
  run(g, 1.3, 0); g.lastUpdateNow = 1300; assert.equal(drawPactOffering(ctx, g, (q: any) => [q.x, q.y], 40, 0), 3, 'three pips lit');
  g.weaponArts.hold.on = false; run(g, DT, 1300); g.lastUpdateNow = 1340; assert.equal(drawPactOffering(ctx, g, (q: any) => [q.x, q.y], 40, 0), 1, 'the burst');
  g.lastUpdateNow = 1340 + O.burstLife * 1000 + 10; assert.equal(drawPactOffering(ctx, g, (q: any) => [q.x, q.y], 40, 0), 0, 'gone');
  // the shared pass draws it (Standard View last; Close View the same pass on its floor)
  const A = armed(true); foe(A.g, 1.4); step(A.g, A.clock, Math.round(1.3 / DT), { held: true }); calls.length = 0;
  const c2: any = new Proxy({ canvas: { width: 800, height: 600 } }, { get: (t: any, k: any) => (k in t ? t[k] : (...a: any[]) => { calls.push(String(k)); }), set: (t: any, k, v) => { t[k] = v; return true; } });
  drawChargeRings(c2, A.g, 800, 600); assert.ok(calls.filter((k) => k === 'arc').length >= O.max, 'the ring and its pips');
});

// ---------------------------------------------------------------- the Ascetic's Headdress is outside the Pact (Tim, 2026-12-30)
function headdress(pact: boolean) {
  const s: any = freshSave(); s.seed = 'PACT-HEADDRESS'; s.level = 30; s.stats = { Might: 6, Finesse: 4, Focus: 16, Vigor: 4, Resolve: 2 };
  s.equipment.primary = { ...asceticItem(s, 0), glyphs: [null, null, null] };
  s.perception.aperture = 3255; s.farArray = { listeners: 1 }; ensureLattice(s); s.lattice.extra = { passive: 3, echo: 0 };
  s.asceticHeaddress = { v: 1, unlocked: true, finds: [] }; s.lattice.passives = [ASCETIC.spikes.key];
  const st = characterStats(s); s.maxHp = st.maxHp; s.maxStamina = st.maxStamina;
  const g: any = new Game(s, 0); g.paused = false; s.session.paused = false;
  g.map = { ...g.map, width: 32, height: 32, exits: null, objects: [], enemySpawns: [], tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'ash', blocked: false })) };
  g.area = 'dungeon'; Object.assign(g.player, { x: 10, y: 10, facing: 'right', invulnerableUntil: 1e15, stamina: s.maxStamina, hp: s.maxHp }); s.lastAim = { x: 1, y: 0 };
  g.enemies = [[1.4, 0], [1.6, .9], [.9, -1.2]].map(([fx, fy], i) => Object.assign(createCombatant('rootBrute', 10 + fx, 10 + fy), { id: `foe-${i}`, hp: 1e9, maxHp: 1e5, speedMultiplier: 1e-6, damage: 0, cooldown: 99, meleePatterns: [], aggro: true, unique: true }));
  if (pact) g.pactUntil = 1e12;
  const landed: number[] = [], land = g.pactLand.bind(g); g.pactLand = (e: any, a: number, n: number) => { landed.push(a); return land(e, a, n); };
  let t = 1000; const frame = (o: any = {}) => { let tap = !!o.tap; g.update(DT, { state: { x: 0, y: 0 }, consume: (k: string) => (k === 'attack' && tap ? !(tap = false) : false), held: (k: string) => !!o.held && k === 'attack', reset() {} }, t += DT * 1000); g.player.invulnerableUntil = t + 1e6; };
  const fill = () => restoreAscetic(g, { v: 1, gauge: 1, rate: 1000, rateW: 1, calm: 0, fighting: true, waves: 0, zone: null });
  // taps at a full gauge (Smite Pops), then a charged Pop held to its top level
  for (let k = 0; k < 4; k++) { fill(); frame({ tap: true }); for (let i = 0; i < 20; i++) frame(); }
  fill(); frame({ tap: true, held: true }); for (let i = 0; i < Math.round(2 / DT); i++) frame({ held: true }); for (let i = 0; i < 20; i++) frame();
  return { g, landed, dealt: g.enemies.map((e: any) => 1e9 - e.hp), stamina: g.player.stamina };
}

test('the Headdress under the Pact: no stamina paid, no strike, no bank, and the same damage as without the Pact', () => {
  assert.equal(pactReaches('ascetic-headdress'), false); assert.equal(pactReaches('trephining-blade'), true); assert.deepEqual(HEAVENLY_PACT.exempt, ['ascetic-headdress']);
  const on = headdress(true), off = headdress(false);
  assert.ok(off.dealt.some((d: number) => d > 0), 'the Pops struck'); assert.ok(off.g.ascetic.charged >= 1 && on.g.ascetic.charged >= 1, 'a charged Pop went off');
  assert.equal(on.g.pactSwings || 0, 0, 'no press paid'); assert.equal(on.landed.length, 0, 'no strike'); assert.equal(on.g.pactArmed || null, null);
  assert.equal(on.stamina, off.stamina, 'the stamina is as without the Pact'); assert.equal(pactOfferBanked(on.g), 0); assert.ok(!on.g.pactOffer || on.g.pactOffer.burst.n === 0, 'Burnt Offering ignores its charged Pop');
  for (let i = 0; i < off.dealt.length; i++) assert.ok(Math.abs(on.dealt[i] - off.dealt[i]) < 1e-6, `foe ${i}: ${on.dealt[i]} vs ${off.dealt[i]}`);
});
