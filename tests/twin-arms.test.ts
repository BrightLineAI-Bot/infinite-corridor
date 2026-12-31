// Two Infinities (src/twin-arms.ts; Tim, 2026-12-29): the Infinite Trio's reward, a second weapon that releases its own move by itself.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { createCombatant } from '../src/combat.ts';
import { PRIMARY_PROFILES, WEAPON_SCALING, weaponKey, ensureTwinArms } from '../src/items.ts';
import { ensureLattice } from '../src/transit-lattice.ts';
import { EIGHT_MINDS } from '../src/great-octopus.ts';
import { weaponArtsState } from '../src/weapon-arts.ts';
import { TWIN_ARMS, twinMove, twinActive, twinWeapon, twinArmsOwned, setTwinWeapon, clearTwinWeapon, fireTwin, twinStatFactor, twinPower, tickTwinArms, liveTwinStrikes, drawTwinArms } from '../src/twin-arms.ts';

const DT = 1 / 30;
const KEYS = Object.keys(PRIMARY_PROFILES); // one item id a weapon
const idOf = (key: string) => KEYS.find((k) => k.replace(/^primary-/, '') === key)!;
let TAG = 0;
const weapon = (key: string, power = 40, extra = {}) => ({ id: idOf(key), name: key, slot: 'primary', power, basePower: power, property: 'x', upgradeRank: 0, tier: 'relic', affixes: [], glyphs: [], tag: `tw-${++TAG}`, ...extra });
const input = { state: { x: 0, y: 0 }, consume: () => false, held: () => false, reset() {} };

function world({ primary = 'salvage-blade', twin = 'verge-cleaver' as string | null, owned = true, foes = 1, stats = null as any, mutate = null as any } = {}) {
  const s: any = freshSave(); s.seed = 'TWIN'; s.level = 30; s.stats = stats || { Might: 20, Finesse: 10, Focus: 10, Vigor: 5, Resolve: 1 }; s.weaponLevel = 6;
  s.equipment.primary = weapon(primary); if (owned) s.twinArms = { v: 1, owned: true, weapon: twin ? weapon(twin) : null };
  ensureLattice(s); if (mutate) mutate(s);
  const g: any = new Game(s, 0); g.paused = false; s.session.paused = false;
  g.map = { ...g.map, width: 40, height: 40, exits: null, objects: [], enemySpawns: [], tiles: Array.from({ length: 1600 }, (_, i) => ({ x: i % 40, y: Math.floor(i / 40), kind: 'ash', blocked: false })) };
  g.area = 'dungeon'; Object.assign(g.player, { x: 18, y: 20, facing: 'right', hp: s.maxHp }); s.lastAim = { x: 1, y: 0 };
  const spots = [[21, 20], [21.6, 20.5], [21.4, 19.4], [22, 21], [20.8, 21.2], [22.4, 19.6]].slice(0, foes);
  g.enemies = spots.map(([x, y], i) => Object.assign(createCombatant('rootBrute', x, y), { id: `f-${i}`, hp: 1e9, maxHp: 1e9, damage: 0, cooldown: 1e9, speed: 0, speedMultiplier: 1e-6, aggro: true, meleePatterns: [] }));
  return { s, g, spots };
}
function play(g: any, secs: number, each: ((g: any, now: number) => void) | null = null, spots: any = null) {
  let now = 1000; for (let i = 0; i < Math.round(secs / DT); i++) { if (each) each(g, now); g.update(DT, input, now += DT * 1000); g.player.hp = g.save.maxHp;
    if (spots) for (let k = 0; k < g.enemies.length; k++) { g.enemies[k].x = spots[k][0]; g.enemies[k].y = spots[k][1]; } }
  return now;
}
const lost = (g: any) => g.enemies.reduce((n: number, e: any) => n + (1e9 - e.hp), 0);

test('infiniteTrioComplete grants Two Infinities once, and only once', () => {
  const s: any = freshSave(); s.seed = 'T'; const g: any = new Game(s, 0);
  assert.equal(twinArmsOwned(s), false);
  assert.equal(g.infiniteTrioComplete(), true); assert.equal(twinArmsOwned(s), true); assert.match(g.message, /Two Infinities/);
  assert.equal(g.infiniteTrioComplete(), false, 'a second call grants nothing'); assert.equal(g.infiniteTrioComplete(), false);
  assert.deepEqual(s.twinArms, { v: 1, owned: true, weapon: null });
});

test('without the passive there is no second weapon: nothing is set, nothing fires, and the Pack shows no slot', () => {
  const { s, g, spots } = world({ owned: false });
  s.twinArms = { v: 1, owned: false, weapon: weapon('verge-cleaver') }; // a weapon held while not owned (a hand-edited save) is inert
  assert.equal(twinWeapon(s), null); assert.equal(twinActive(s), null);
  s.inventory = [weapon('sky-hammer')]; assert.equal(setTwinWeapon(s, 0).ok, false); assert.equal(s.inventory.length, 1);
  play(g, 8, null, spots); assert.equal(lost(g), 0); assert.equal(g.twinArms?.fired || 0, 0);
  const pack = readFileSync(new URL('../src/menu-pack.ts', import.meta.url), 'utf8');
  assert.match(pack, /if \(twinArmsOwned\(save\)\) body\.append\(twinCard\(\)\)/, 'the card only once owned');
  assert.match(pack, /twinArmsOwned\(save\) && item\.slot === "primary" \? \[uiButton\("Second"/, 'the Set button only once owned, only on weapons');
});

test('setting and taking off the second weapon moves it between the pack and the slot', () => {
  const s: any = freshSave(); s.twinArms = { v: 1, owned: true, weapon: null }; const a = weapon('verge-cleaver'), b = weapon('sky-hammer');
  s.inventory = [a, b, { ...weapon('salvage-blade'), slot: 'armor' }];
  assert.equal(setTwinWeapon(s, 2).ok, false, 'only a weapon');
  assert.equal(setTwinWeapon(s, 0).ok, true); assert.equal(s.twinArms.weapon, a); assert.deepEqual(s.inventory.map((q: any) => q.tag), [b.tag, s.inventory[1].tag]);
  assert.equal(setTwinWeapon(s, 0).ok, true); assert.equal(s.twinArms.weapon, b); assert.ok(s.inventory.includes(a), 'the one it replaced goes back');
  assert.equal(clearTwinWeapon(s, s.inventory.length).ok, false, 'a full pack refuses');
  assert.equal(clearTwinWeapon(s).ok, true); assert.equal(s.twinArms.weapon, null); assert.ok(s.inventory.includes(b));
});

test('every weapon fires its own move periodically at the target, and never as the primary', () => {
  const keys = Object.keys(WEAPON_SCALING); assert.equal(keys.length, 18); // 2026-12-30: the Charnel Censer
  for (const key of keys) {
    assert.ok(TWIN_ARMS.moves[key], `${key} has its own row`);
    const primary = key === 'salvage-blade' ? 'verge-cleaver' : 'salvage-blade';
    const { g, s, spots } = world({ primary, twin: key, foes: 3 });
    assert.equal(weaponKey(twinActive(s)), key);
    play(g, 12, null, spots);
    assert.ok(g.twinArms.fired >= 2 && g.twinArms.fired <= 3, `${key}: fired ${g.twinArms.fired} times in 12 s (every ${TWIN_ARMS.every} s after ${TWIN_ARMS.first})`);
    assert.ok(lost(g) > 0, `${key} (${twinMove(s.twinArms.weapon).move}) struck`);
    assert.ok(Number.isFinite(lost(g)));
  }
});

test('no foe in range: the clock waits, then it releases as soon as one comes', () => {
  const { g, spots } = world({ foes: 1 }); spots[0] = [35, 20]; // 17 tiles off
  play(g, 8, null, spots); assert.equal(g.twinArms.fired, 0); assert.equal(g.twinArms.left, 0);
  spots[0] = [21, 20]; play(g, DT * 2, null, spots); assert.equal(g.twinArms.fired, 1);
});

test('the same weapon in both hands does nothing', () => {
  const { g, s, spots } = world({ primary: 'verge-cleaver', twin: 'verge-cleaver' });
  assert.equal(twinActive(s), null); play(g, 8, null, spots); assert.equal(g.twinArms?.fired || 0, 0);
});

test('a release leaves the primary weapon\'s art state, charge and pose untouched', () => {
  const { g, s, spots } = world({ primary: 'verge-cleaver', twin: 'cinder-pike', mutate: (s: any) => { s.lattice.passives = ['field:lava-slash']; } });
  play(g, .2, null, spots);
  const K = weaponArtsState(g); K.art = 'lava-slash'; K.presses = 2; K.armed = false; K.hold.on = true; K.hold.held = .7;
  const snap = () => JSON.stringify({ art: K.art, presses: K.presses, armed: K.armed, full: K.full, latch: K.latch, hold: K.hold, windup: K.windup, pikeOut: K.pikeOut, rr: K.rr, shots: K.shots.map((q: any) => q.on), streams: K.streams.map((q: any) => q.on), flashes: K.flashes.map((q: any) => q.life) });
  const before = snap(), vis = g.player.attackVisual, cds = JSON.stringify(s.magicSkills.cooldowns), stamina = g.player.stamina;
  for (const key of Object.keys(WEAPON_SCALING)) { if (key === 'verge-cleaver') continue; s.twinArms.weapon = weapon(key); assert.equal(fireTwin(g, 2000), true, key); }
  assert.equal(snap(), before); assert.equal(g.player.attackVisual, vis); assert.equal(JSON.stringify(s.magicSkills.cooldowns), cds); assert.equal(g.player.stamina, stamina);
});

test('scaling: its own stat by default; Eight Minds lifts a mismatched one through the existing scalingRanks path', () => {
  const focus = { Might: 1, Finesse: 10, Focus: 60, Vigor: 5, Resolve: 1 };
  const own = world({ primary: 'salvage-blade', twin: 'verge-cleaver', stats: focus }).g, wo = twinStatFactor(own, own.save.twinArms.weapon), hitOwn = own.twinHitBase(own.save.twinArms.weapon);
  const em = world({ primary: 'salvage-blade', twin: 'verge-cleaver', stats: focus, mutate: (s: any) => { s.echoes.owned[EIGHT_MINDS.id] = true; s.echoes.equipped = [EIGHT_MINDS.id]; } }).g;
  const we = twinStatFactor(em, em.save.twinArms.weapon), hitEm = em.twinHitBase(em.save.twinArms.weapon);
  assert.ok(wo < .5, `a Might weapon on a Focus build reads little (${wo.toFixed(2)})`);
  assert.ok(we > wo + .2 && we <= 1, `Eight Minds lifts it (${wo.toFixed(2)} -> ${we.toFixed(2)})`); assert.ok(hitEm > hitOwn * 1.5);
  const two = world({ primary: 'quandrix-staff', twin: 'salvage-blade', stats: focus }).g; assert.equal(twinStatFactor(two, two.save.twinArms.weapon), 1, 'two Focus weapons are fine together');
  const asc = world({ primary: 'salvage-blade', twin: 'ascetic-headdress', stats: focus }).g; assert.equal(twinStatFactor(asc, asc.save.twinArms.weapon), 1, 'the Headdress reads no stat: it follows her damage');
  // the release follows the factor once a rate is running
  for (const G of [own, em]) { G.twinArms = null; tickTwinArms(G, DT, 1000); G.twinArms.rate = 1000; G.twinArms.rateW = 1; }
  assert.ok(twinPower(em, em.save.twinArms.weapon) > twinPower(own, own.save.twinArms.weapon) * 1.5);
  assert.equal(twinPower(own, own.save.twinArms.weapon, twinMove(own.save.twinArms.weapon)), Math.max(hitOwn * twinMove(own.save.twinArms.weapon).share, 1000 * TWIN_ARMS.rateSecs * wo));
});

test('huge, never doubling: on a steady fight it adds about rateSecs / every of her own damage', () => {
  const { g, spots } = world({ primary: 'salvage-blade', twin: 'sky-hammer', foes: 1, stats: { Might: 30, Finesse: 10, Focus: 30, Vigor: 5, Resolve: 1 } });
  // her own damage: a steady 2,000 a second on the foe, by hand
  let own = 0; play(g, 30, (G) => { G.enemies[0].hp -= 2000 * DT; own += 2000 * DT; }, spots);
  const twin = lost(g) - own, share = twin / own;
  assert.ok(share > .15 && share < .45, `the second weapon added ${(share * 100).toFixed(0)}% of her damage`);
});

test('save: additive at schema 14, normalised, unknown fields kept, a later version opaque', () => {
  const f: any = freshSave(); assert.deepEqual(f.twinArms, { v: 1, owned: false, weapon: null });
  const old: any = freshSave(); delete old.twinArms; const m: any = migrateSave(JSON.parse(JSON.stringify(old))); assert.deepEqual(m.twinArms, { v: 1, owned: false, weapon: null }); assert.equal(m.version, 14);
  const w = weapon('sky-hammer'), raw: any = freshSave(); raw.twinArms = { v: 1, owned: true, weapon: w, extra: 'kept' };
  const back: any = migrateSave(JSON.parse(JSON.stringify(raw))); assert.equal(back.twinArms.owned, true); assert.equal(back.twinArms.weapon.tag, w.tag); assert.equal(back.twinArms.extra, 'kept');
  const bad: any = { twinArms: { v: 1, owned: 'yes', weapon: { slot: 'armor', name: 'x' } } }; ensureTwinArms(bad); assert.deepEqual(bad.twinArms, { v: 1, owned: false, weapon: null });
  const later: any = { twinArms: { v: 2, whatever: [1] } }; ensureTwinArms(later); assert.deepEqual(later.twinArms, { v: 2, whatever: [1] });
  const again = structuredClone(back); ensureTwinArms(again); assert.deepEqual(again.twinArms, back.twinArms, 'idempotent');
});

test('pause stops the clock; a reload keeps the weapon and starts the clock afresh with nothing in flight', () => {
  const { g, s, spots } = world({ twin: 'cinder-pike' });
  play(g, 1, null, spots); const left = g.twinArms.left; g.paused = true; s.session.paused = true;
  play(g, 10, null, spots); assert.equal(g.twinArms.left, left, 'paused: no time passes'); assert.equal(g.twinArms.fired, 0);
  g.paused = false; s.session.paused = false; play(g, 6, null, spots); assert.ok(g.twinArms.fired >= 1);
  const loaded: any = migrateSave(JSON.parse(JSON.stringify(s))); assert.equal(loaded.twinArms.weapon.tag, s.twinArms.weapon.tag);
  const g2: any = new Game(loaded, 0); assert.equal(g2.twinArms, undefined, 'runtime only: never saved');
});

test('soak: every weapon released every frame for 60 s stays bounded and finite, and draws in both views', () => {
  const keys = Object.keys(WEAPON_SCALING);
  const ctx: any = new Proxy({}, { get: (t: any, k) => k in t ? t[k] : (typeof k === 'string' && /^(globalAlpha|fillStyle|strokeStyle|lineWidth|lineCap)$/.test(k) ? undefined : () => ({ addColorStop() {} })), set: (t: any, k, v) => { t[k] = v; return true; } });
  const toScreen = (q: any) => [q.x * 32, q.y * 32];
  const { g, s, spots } = world({ foes: 6 }); let maxStrikes = 0, n = 0, drew = 0, captured = 0;
  const capture = { captureActor: (spec: any) => { captured++; assert.ok(Number.isFinite(spec.x) && Number.isFinite(spec.y)); assert.equal(spec.look, false, 'never a Look target'); assert.equal(spec.withHero, true, 'lifted with her'); assert.equal(spec.solid, true); assert.equal(spec.x, g.player.x + .5, 'the card stands where she does'); assert.ok(spec.height >= 1.5); spec.draw(ctx, 32); return true; } };
  play(g, 60, (G, now) => { const key = keys[n++ % keys.length]; s.twinArms.weapon = weapon(key); if (G.twinArms) { G.twinArms.key = key; G.twinArms.left = 0; } maxStrikes = Math.max(maxStrikes, liveTwinStrikes(G));
    if (n % 7 === 0) drew += drawTwinArms(ctx, G, toScreen, 32, now / 1000, n % 14 === 0 ? capture : null); }, spots);
  const K = g.twinArms; assert.ok(maxStrikes <= TWIN_ARMS.pools.strikes); assert.equal(K.strikes.length, TWIN_ARMS.pools.strikes); assert.equal(K.flashes.length, TWIN_ARMS.pools.flashes);
  for (const st of K.strikes) assert.equal(st.hit.length, TWIN_ARMS.pools.hits);
  assert.ok(Number.isFinite(K.rate) && Number.isFinite(K.rateW) && Number.isFinite(K.left) && Number.isFinite(K.dealt));
  for (const e of g.enemies) assert.ok(Number.isFinite(e.hp));
  assert.ok(K.fired > 1000, `fired ${K.fired}`); assert.ok(drew > 0); assert.ok(captured > 0, 'Close View lifts the ghost as a card');
  const reduced: any = world({}).g; reduced.presentation = { ...(reduced.presentation || {}), reduceMotion: true }; tickTwinArms(reduced, DT, 1000);
  assert.ok(drawTwinArms(ctx, reduced, toScreen, 32, 1) >= 1, 'reduced motion still shows the ghost, still');
});

test('a new area drops what is in flight', () => {
  const { g } = world({ twin: 'cinder-pike' }); tickTwinArms(g, DT, 1000); assert.equal(fireTwin(g, 1000), true); assert.equal(liveTwinStrikes(g), 1);
  g.area = 'overworld'; tickTwinArms(g, DT, 1033); assert.equal(liveTwinStrikes(g), 0);
});

test('Close View: the ghost card is never a Look tap target', () => {
  const cv = readFileSync(new URL('../src/close-view.ts', import.meta.url), 'utf8');
  assert.match(cv, /aux = !o && d\.nativeAux && d\.nativeAux\.look !== false/, 'the Look pick skips a captured body that sets look: false');
  assert.match(cv, /if \(d\.nativeAux\?\.withHero === true\) \{ const up = Number\(capturedPlayer\.lift\) \|\| 0; if \(interiorTerrain\(g\.map\)\) d\.lift = up; else \{ d\.canopyZ = up; d\.lift = 0; \} \}/, 'a body that rides with her stands at her height (a grove deck)');
});
