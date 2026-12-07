// The Shadow Clone's Driver's Whip swing lashes and cracks like hers (Tim, 2026-12-07): with the whip in hand the clone's copy of
// a press (spell-clone.ts cloneSwing) and its own Echo copies (glyphTimers "cloneStrike") cast a real lash from where the clone
// stands (drivers-whip.ts castLash into game.cloneLashes, a pool of DRIVERS_WHIP.lash.clonePool): the same S of her press's step,
// lingering, and the crack at its tip (DRIVERS_WHIP.crack: `share` of the clone's blow), so a foe at the clone's sweet spot takes
// the clone's swing plus the crack. Only her own original lash's sweet spot shakes the view: never an Echo copy's, never the
// clone's. Every other weapon's clone swing is as before.
import test from 'node:test';
import assert from 'node:assert/strict';
import { DRIVERS_WHIP, whipItem, lashOut, lashesLive, cloneLashesLive } from '../src/drivers-whip.ts';
import { SHADOW_CLONE } from '../src/late-spells.ts';
import { FIELD_PASSIVES } from '../src/lattice-fields.ts';
import { BRAWLER_ECHO } from '../src/brawler-spells.ts';
import { shakeOffset, shakeQuiet } from '../src/spino-rex.ts';
import { freshSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { primaryProfile } from '../src/items.ts';
import { createCombatant, wayfarerDamage } from '../src/combat.ts';
import { snapshotSave, splitSnapshot, assembleSave, validateJourney } from '../src/persistence.ts';

const DT = .02, C = DRIVERS_WHIP.crack, S = DRIVERS_WHIP.lash, CLONE_OY = 3;
function arena(foes: number[][] = [], o: any = {}) {
  const s: any = freshSave(); s.seed = 'CLONE-WHIP-LASH'; s.level = 15;
  if (o.whip !== false) { s.equipment.primary = whipItem(s); s.equipment.primary.glyphs = (o.glyphs || [null, null, null]).slice(); }
  if (o.cloneGlyphs) s.spellGlyphs = { ...(s.spellGlyphs || {}), 'shadow-clone': o.cloneGlyphs.slice() };
  const g: any = new Game(s, 0);
  g.map = { ...g.map, width: 32, height: 32, exits: null, objects: [], enemySpawns: [], tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'ash', blocked: false })) };
  g.area = 'dungeon'; Object.assign(g.player, { x: 10, y: 10, facing: 'right', invulnerableUntil: 1e15 }); s.lastAim = { x: 1, y: 0 };
  g.presentation = o.presentation || { screenShake: true }; g.lockedTarget = () => null; // aim straight along the press (no lock)
  g.enemies = foes.map(([fx, fy], i) => Object.assign(createCombatant('rootBrute', fx, fy), { id: `foe-${i}`, hp: 1e7, maxHp: 1e7, speedMultiplier: 1e-6, damage: 0, cooldown: 99, meleePatterns: [] }));
  const clock = { t: 1000 }; if (o.clone !== false) g.shadowClone = { ox: 0, oy: CLONE_OY, until: clock.t + 1e9 }; g.lastUpdateNow = clock.t;
  return { s, g, clock };
}
const frame = (g: any, clock: any) => { g.player.invulnerableUntil = clock.t + 1e6; g.update(DT, { state: { x: 0, y: 0 }, consume: () => false, held: () => false }, clock.t); clock.t += DT * 1000; };
const idle = (g: any, clock: any, n: number) => { for (let i = 0; i < n; i++) frame(g, clock); };
const press = (g: any, clock: any) => g.primaryAttack(clock.t, { x: 1, y: 0 });
const lost = (e: any) => 1e7 - e.hp;
const place = (e: any, x: number, y: number) => { e.x = x - .5; e.y = y - .45; };
const tip = (L: any) => ({ x: L.xs[L.n - 1], y: L.ys[L.n - 1] });
function cloneTip() { const { g, clock } = arena(); press(g, clock); return tip(g.cloneLashes.lashes.find((q: any) => q.on)); }
function playerTip() { const { g, clock } = arena([], { clone: false }); press(g, clock); return tip(g.whipLashes.lashes.find((q: any) => q.on)); }
function spy(g: any) {
  const log: any = { lash: [], crack: [], player: [] };
  const lf = g.cloneLashFoe.bind(g); g.cloneLashFoe = (e: any, H: any, now: number) => { const b = lost(e); lf(e, H, now); log.lash.push({ id: e.id, H, dealt: lost(e) - b, at: now }); };
  const cb = g.cloneCrackBlow.bind(g); g.cloneCrackBlow = (e: any, amount: number, now: number, x: number, y: number, echo: boolean) => { const r = cb(e, amount, now, x, y, echo); log.crack.push({ id: e.id, amount, echo, dealt: r, at: now }); return r; };
  const wb = g.whipCrackBlow.bind(g); g.whipCrackBlow = (e: any, ...rest: any[]) => { log.player.push({ id: e.id, echo: rest[4] }); return wb(e, ...rest); };
  return log;
}
const shookAround = (g: any, from: number) => { for (let t = from; t < from + C.shakeMs; t += 7) { const o = shakeOffset(g.spinoShake, t, shakeQuiet(g.presentation)); if (Math.hypot(o.x, o.y) > 0) return true; } return false; };
// The clone's swing blow as cloneSwing has always worked it out (the S hit; before 2026-12-07 its whole damage on a foe).
function swingBlow(g: any, now: number, scale = 1) {
  const glyphs = g.glyphLoadout('melee'), share = SHADOW_CLONE.share * scale, mult = (1 + g.armorBonus().attackDamage) * (g.spellbladeOn(now) ? 1 + FIELD_PASSIVES.spellblade.damage : 1) * g.emberScale();
  const base = Math.max(1, Math.round((primaryProfile(g.save.equipment.primary).damage * glyphs.mods.damage + g.weaponBonus() * glyphs.mods.damage) * mult * share));
  return { base, imbue: Math.round(g.imbueBonus(now) * share) };
}

test('the clone\'s whip swing casts a lash from the clone, of her press\'s step, in a pool of its own; her lash and hand stay hers', () => {
  const { g, clock } = arena();
  press(g, clock);
  assert.equal(lashesLive(g), 1, 'her lash'); assert.equal(cloneLashesLive(g), 1, 'and the clone\'s');
  assert.equal(g.cloneLashes.lashes.length, S.clonePool, 'a fixed pool'); assert.ok(S.clonePool > 0 && S.clonePool <= S.pool);
  const L = g.cloneLashes.lashes.find((q: any) => q.on), P = g.whipLashes.lashes.find((q: any) => q.on);
  assert.ok(Math.abs(L.ox - 10.5) < 1e-9 && Math.abs(L.oy - (10.45 + CLONE_OY)) < 1e-9, 'from the clone\'s place');
  assert.equal(L.step, P.step, 'the same step'); assert.equal(L.range, P.range, 'the same reach'); assert.equal(L.n, P.n, 'the same S');
  for (let i = 0; i < L.n; i++) assert.ok(Math.abs(L.xs[i] - P.xs[i]) < 1e-9 && Math.abs(L.ys[i] - P.ys[i] - CLONE_OY) < 1e-9 && L.ws[i] === P.ws[i]);
  assert.equal(L.hit.clone, true); assert.equal(L.hit.isEcho, false);
  assert.equal(lashOut(g), P, 'her hand follows her own lash, never the clone\'s');
  // the combo's steps carry to the clone
  idle(g, clock, 3); g.player.attackReadyAt = 0; press(g, clock); idle(g, clock, 3); g.player.attackReadyAt = 0; press(g, clock);
  const steps = g.cloneLashes.lashes.filter((q: any) => q.on).map((q: any) => q.step).sort(); assert.deepEqual(steps, [1, 2, 3]);
  // the clone's tick: the crack fires on its lashes once the hide is out
  idle(g, clock, Math.ceil(S.unfurl / DT) + 1); assert.ok(g.cloneLashes.lashes.filter((q: any) => q.on).every((q: any) => q.cracked));
});

test('a foe at the clone\'s sweet spot takes the clone\'s swing and the crack (share of that swing); off the S only the crack', () => {
  const t = cloneTip(), { g, clock } = arena([[0, 0], [0, 0]]), log = spy(g);
  place(g.enemies[0], t.x - .25, t.y); place(g.enemies[1], t.x + .6, t.y + .3); // the sweet spot; past the tip, in the crack's radius
  const want = swingBlow(g, clock.t);
  press(g, clock); idle(g, clock, Math.ceil(S.unfurl / DT) + 2);
  const sweet = g.enemies[0], past = g.enemies[1];
  assert.equal(log.lash.length, 1, 'the S struck the sweet-spot foe only'); assert.equal(log.lash[0].id, sweet.id);
  assert.equal(log.lash[0].H.base, want.base, 'the swing\'s blow, as cloneSwing has always worked it out');
  const swing = wayfarerDamage(want.base + want.imbue), crack = wayfarerDamage(Math.max(1, Math.round(want.base * C.share)));
  assert.equal(log.lash[0].dealt, swing);
  assert.equal(log.crack.length, 2); assert.ok(log.crack.every((q: any) => Math.abs(q.amount - want.base * C.share) < 1e-9 && q.echo === false));
  assert.equal(lost(sweet), swing + crack, `the sweet spot: the swing (${swing}) plus the crack (${crack})`);
  assert.equal(lost(past), crack, 'the crack alone');
  assert.ok(crack > 0 && crack < swing);
  assert.equal(log.player.length, 0, 'her own lash struck nothing there');
  // the crack's light stun (a quarter on a boss or elite), as hers
  const b = arena([[0, 0], [0, 0]]), boss = Object.assign(b.g.enemies[0], { boss: true, hitStun: 0 }), foe = Object.assign(b.g.enemies[1], { hitStun: 0 });
  b.g.cloneCrackBlow(boss, 5, b.clock.t, 0, 0, false); b.g.cloneCrackBlow(foe, 5, b.clock.t, 0, 0, false);
  assert.ok(Math.abs(boss.hitStun - C.stun * C.bossStun) < 1e-12, 'a boss: a quarter'); assert.ok(Math.abs(foe.hitStun - C.stun) < 1e-12);
  foe.hitStun = 0; b.g.cloneCrackBlow(foe, 5, b.clock.t, 0, 0, true); assert.equal(foe.hitStun, 0, 'an Echo copy\'s crack: no stun');
});

test('the clone\'s own Echo copies lash from the clone and crack too, at the Echo\'s share, with no stun', () => {
  const t = cloneTip(), { g, clock } = arena([[0, 0]], { cloneGlyphs: ['echo', null] }), log = spy(g); place(g.enemies[0], t.x - .25, t.y);
  const want = swingBlow(g, clock.t);
  press(g, clock);
  const timer = (g.glyphTimers || []).find((q: any) => q.kind === 'cloneStrike'); assert.ok(timer, 'the clone\'s Echo queued'); assert.equal(timer.step, 1, 'with her press\'s step');
  idle(g, clock, Math.ceil(.6 / DT));
  assert.equal(cloneLashesLive(g), 2, 'the clone\'s lash and its Echo copy\'s');
  const echoes = log.crack.filter((q: any) => q.echo), own = log.crack.filter((q: any) => !q.echo);
  assert.equal(own.length, 1); assert.equal(echoes.length, 1, 'the copy cracked');
  const copy = log.lash.find((q: any) => q.H.isEcho); assert.ok(copy, 'the copy\'s S struck');
  assert.equal(copy.H.base, swingBlow(g, clock.t, timer.scale).base, 'the copy\'s blow at the Echo share');
  assert.ok(Math.abs(echoes[0].amount - copy.H.base * C.share) < 1e-9, 'the crack: share of the copy\'s blow');
  assert.ok(want.base > copy.H.base);
  // an echoed copy is never echoed again
  assert.equal((g.glyphTimers || []).filter((q: any) => q.kind === 'cloneStrike').length, 0);
});

test('the clone\'s cracks and its Echo copies\' never shake the view; her own sweet spot still does (never with Screen shake off)', () => {
  const ct = cloneTip(), pt = playerTip();
  { // a foe at the clone's sweet spot only (her lash misses it), clone Echo and her own Echo glyphs: no shake at all
    const { g, clock } = arena([[0, 0]], { cloneGlyphs: ['echo', 'echo'], glyphs: ['echo', 'echo', null] }), log = spy(g); place(g.enemies[0], ct.x - .25, ct.y);
    const before = g.spinoShake; press(g, clock); idle(g, clock, Math.ceil(.9 / DT));
    assert.ok(log.crack.some((q: any) => q.echo) && log.crack.some((q: any) => !q.echo), 'the clone and its copy cracked');
    assert.ok(g.cloneLashes.lashes.some((q: any) => q.sweet > 0) || log.lash.length > 0, 'on the sweet spot');
    assert.equal(g.spinoShake, before, 'no shake written');
  }
  { // her own Echo copy alone on the sweet spot: no shake
    const { g, clock } = arena([[0, 0]], { clone: false }); place(g.enemies[0], pt.x - .25, pt.y);
    const before = g.spinoShake; g.primaryStrike(clock.t, null, { share: .5 }); idle(g, clock, Math.ceil(S.unfurl / DT) + 1);
    assert.equal(g.whipLashes.lashes.find((q: any) => q.on).sweet, 1); assert.equal(g.spinoShake, before, 'an Echo copy never shakes');
  }
  { // her own lash on the sweet spot, the clone out: shakes, at the table's power and time
    const { g, clock } = arena([[0, 0]]); place(g.enemies[0], pt.x - .25, pt.y); press(g, clock); const t0 = clock.t; idle(g, clock, Math.ceil(S.unfurl / DT) + 1);
    assert.ok(g.spinoShake && Math.abs(g.spinoShake.power - C.shake) < 1e-12 && Math.abs(g.spinoShake.until - g.spinoShake.at - C.shakeMs) < 1e-9);
    assert.ok(shookAround(g, g.spinoShake.at), 'the view shakes'); assert.ok(g.spinoShake.at >= t0);
  }
  for (const quiet of [{ screenShake: false }, { reduceMotion: true }, { safeMode: true }]) { // Screen shake off, Reduce motion, Safe mode: none
    const { g, clock } = arena([[0, 0]], { presentation: quiet }); place(g.enemies[0], pt.x - .25, pt.y); const before = g.spinoShake; press(g, clock); idle(g, clock, Math.ceil(S.unfurl / DT) + 1);
    assert.equal(g.spinoShake, before, `${JSON.stringify(quiet)}: no shake`);
  }
  assert.ok(C.shake === .18 && C.shakeMs === 110, 'the shake\'s data unchanged');
});

test('other weapons: the clone\'s swing is as before (no lash, the same blow); an arc swing with the whip in hand is no lash', () => {
  const { g, clock } = arena([[0, 0]], { whip: false }); place(g.enemies[0], 11.5, 10.45 + CLONE_OY);
  const p = g.save.equipment.primary; assert.ok(p && primaryProfile(p).shape !== 'lash', `the default primary (${p?.name})`);
  const want = swingBlow(g, clock.t); g.player.attackReadyAt = 0; const hits = press(g, clock);
  assert.equal(g.cloneLashes, undefined, 'no clone lash pool'); assert.equal(g.whipLashes, undefined);
  assert.equal(lost(g.enemies[0]), wayfarerDamage(want.base + want.imbue), 'the clone\'s blow, unchanged'); assert.equal(hits.length, 0, 'her own swing did not reach it');
  // with the whip in hand, the clone's arc (a fist chain, Hammerfall, Great Sweep, a tool's swing) stays an arc
  const w = arena([[0, 0]]); place(w.g.enemies[0], 11.2, 10.45 + CLONE_OY);
  w.g.cloneSwing({ ...BRAWLER_ECHO.cloneArc, damage: primaryProfile(w.g.save.equipment.primary).damage }, { x: 1, y: 0 }, w.clock.t, 1, true);
  assert.equal(w.g.cloneLashes, undefined, 'no lash'); assert.ok(lost(w.g.enemies[0]) > 0, 'the arc struck');
});

test('bounded: 60 s of whip presses with the clone and Echo glyphs in both, cooldowns wiped each frame: fixed pools, finite, timers bounded', () => {
  const ct = cloneTip(), R = Math.hypot(ct.x - 10.5, ct.y - 10.45 - CLONE_OY), { g, clock } = arena(Array.from({ length: 16 }, () => [0, 0]), { glyphs: ['echo', 'echo', null], cloneGlyphs: ['echo', 'echo'] }), log = spy(g);
  let rec: any = undefined;
  for (let i = 0; i < 60 / DT; i++) {
    g.player.attackReadyAt = 0; const a = i * .3; if (i < 30 / DT || i % 8 === 0) g.primaryAttack(clock.t, { x: Math.cos(a), y: Math.sin(a) }); frame(g, clock);
    g.enemies.forEach((e: any, j: number) => { e.hp = 1e7; e.dead = false; const b = a + j * Math.PI / 8, c = j % 2 ? CLONE_OY : 0; place(e, 10.5 + Math.cos(b) * R, 10.45 + c + Math.sin(b) * R); });
    Object.assign(g.player, { x: 10, y: 10, hp: Math.max(1, g.player.hp) });
    assert.equal(g.cloneLashes.lashes.length, S.clonePool); assert.equal(g.whipLashes.lashes.length, S.pool);
    assert.ok(g.cloneLashes.lashes.every((L: any) => L.nh <= S.maxHits && L.cn <= C.maxFoes && [L.age, L.tx, L.ty, L.crackAge].every(Number.isFinite)));
    assert.ok((g.glyphTimers || []).length <= 96, 'Echo copies queued are bounded');
    if (g.spinoShake) { if (rec === undefined) rec = g.spinoShake; assert.equal(g.spinoShake, rec, 'one shake record'); }
  }
  idle(g, clock, 60);
  assert.ok(log.crack.length > 0 && log.crack.some((q: any) => q.echo), 'the clone and its copies cracked');
  assert.ok(log.crack.every((q: any) => Number.isFinite(q.amount) && q.amount > 0) && log.lash.every((q: any) => Number.isFinite(q.dealt)));
  assert.ok(g.enemies.every((e: any) => Number.isFinite(e.hp) && Number.isFinite(e.x) && Number.isFinite(e.y)));
  assert.equal(cloneLashesLive(g), 0, 'every lash ends after its linger');
});

test('the clone\'s lashes end with it; a pause freezes them mid-lash; exact resume keeps nothing of them (runtime only)', () => {
  const t = cloneTip();
  { // the clone's time runs out mid-lash: its lash ends at once and never cracks
    const { g, clock } = arena([[0, 0]]), log = spy(g); place(g.enemies[0], t.x + .6, t.y);
    press(g, clock); g.shadowClone.until = clock.t + 1; idle(g, clock, Math.ceil(S.unfurl / DT) + 2);
    assert.equal(cloneLashesLive(g), 0); assert.equal(log.crack.length, 0, 'no crack after the clone has gone'); assert.equal(lost(g.enemies[0]), 0);
  }
  { // stepping into the clone ends its lash too
    const { g, clock } = arena([[0, 0]]); press(g, clock); assert.equal(cloneLashesLive(g), 1); g.shadowClone = null; frame(g, clock); assert.equal(cloneLashesLive(g), 0);
  }
  { // pause mid-lash: nothing moves while paused, the crack lands after resuming
    const { g, clock } = arena([[0, 0]]), log = spy(g); place(g.enemies[0], t.x + .6, t.y);
    press(g, clock); frame(g, clock); const L = g.cloneLashes.lashes.find((q: any) => q.on), age = L.age; assert.ok(age > 0 && age < S.unfurl);
    g.setPaused(true, clock.t); const until = g.shadowClone.until; g.setPaused(false, clock.t + 60000); clock.t += 60000;
    assert.equal(g.shadowClone.until, until + 60000, 'the clone\'s clock shifted by the pause'); assert.equal(L.age, age, 'the lash held still'); assert.equal(log.crack.length, 0);
    idle(g, clock, Math.ceil(S.unfurl / DT) + 1); assert.equal(log.crack.length, 1, 'cracks after resuming'); assert.ok(lost(g.enemies[0]) > 0);
  }
  { // exact resume with the clone mid-lash: the Shadow Clone itself is runtime (a reload does not bring it back), and so are its
    // lashes and pending Echo copies: nothing new is saved, the resumed game lashes as before, and a new clone lashes afresh
    const { g, clock } = arena([[0, 0]], { cloneGlyphs: ['echo', null] }); press(g, clock); frame(g, clock); assert.equal(cloneLashesLive(g), 1);
    const { main, puts } = splitSnapshot(snapshotSave(g.exportSnapshot(clock.t)));
    const v = validateJourney(assembleSave(structuredClone(main), new Map(structuredClone(puts)))); assert.equal(v.health, 'healthy', v.error);
    assert.equal(JSON.stringify(v.save).includes('cloneLashes'), false, 'never saved');
    const h: any = new Game(v.save, 5000); assert.equal(h.cloneLashes, undefined, 'its lashes do not resume'); assert.ok(!h.shadowCloneActive(5000), 'nor the clone');
    h.map = g.map; h.area = g.area; h.enemies = []; h.lockedTarget = () => null; Object.assign(h.player, { x: 10, y: 10, invulnerableUntil: 1e15 });
    const c2 = { t: 5000 }; h.lastUpdateNow = c2.t; h.player.attackReadyAt = 0; h.primaryAttack(c2.t, { x: 1, y: 0 }); assert.equal(cloneLashesLive(h), 0, 'no clone, no clone lash'); assert.equal(lashesLive(h), 1);
    idle(h, c2, 30); h.shadowClone = { ox: 0, oy: CLONE_OY, until: c2.t + 1e6 }; h.player.attackReadyAt = 0; h.primaryAttack(c2.t, { x: 1, y: 0 });
    assert.equal(cloneLashesLive(h), 1, 'a new clone lashes'); idle(h, c2, Math.ceil(1.4 / DT)); assert.equal(cloneLashesLive(h), 0);
  }
});
