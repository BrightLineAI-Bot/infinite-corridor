// The Sky Crash's and the Storm Winder's visual passes (Tim, 2026-12-02: "a AAA feel" in Close View and Standard View).
// Presentation only: the shield's throw pose (wind-up across the body, release, follow-through, catch), the hammer's veins lit and
// pulsing in Close View within the held hammer's budget, the spears, afterimages, shock ring, Starfall wave, portals, thrown
// shield and Mystical Armor lifted off Close View's floor as bounded, finite models on fixed records (no per-frame allocation),
// Standard View's weighted swing (a dip back, the fall onto the impact, a held contact) and its existing screen shake, which
// Options → Accessibility → Screen shake turns off (2026-12-02).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SKY_HAMMER, SKY_HAMMER_VIEW, skyHammerItem, skyHammerStdAngle, skyHammerVeinGlow, drawSkyHammerEffects, drawSkyHammerStd, liftedView } from '../src/sky-hammer.ts';
import { STORM_WINDER, STORM_WINDER_VIEW, stormWinderItem, sampleShieldThrow, drawStormWinder, drawStormWinderStd } from '../src/storm-winder.ts';
import { SKY_EFFECT_MODELS, SKY_EFFECT_TRIANGLES } from '../src/close-view-companion-models.ts';
import { writeCloseViewModel, writeCloseViewHeroGear, heroGearParts, LIT_ALPHA, MODEL_MAX_VERTICES, SKY_HAMMER_VEIN_GLOW, SKY_HAMMER_CRACKS, SKY_HAMMER_VEIN_UNIFORM } from '../src/close-view-models.ts';
import { CLOSE_VIEW_ACTOR_LOOK } from '../src/close-view-gl.ts';
import { SHIELD_THROW_POSE } from '../src/close-view-hero.ts';
import { shakeOffset, shakeQuiet } from '../src/spino-rex.ts';
import { DEFAULT_SETTINGS, normalizeSettings } from '../src/persistence.ts';
import { drawRangedEffects } from '../src/combat-visuals.ts';
import { freshSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { createCombatant } from '../src/combat.ts';
import { ensureLattice } from '../src/transit-lattice.ts';

const DT = .02, AWAKE = { resonance: 'wildfire', version: 1 };
function arena({ slot = 'primary', echoes = 0, crater = false } = {}) {
  const s: any = freshSave(); s.seed = 'SKY-AAA'; s.level = 20; s.stats = { Might: 8, Finesse: 1, Focus: 8, Vigor: 1, Resolve: 1 };
  s.equipment.primary = { ...skyHammerItem(s, 0), tier: 'relic', glyphs: [...Array(echoes).fill('echo'), null, null, null].slice(0, 3), awakened: { ...AWAKE } };
  s.equipment.secondary = { ...stormWinderItem(s, 0), glyphs: ['echo', 'echo', null], awakened: { ...AWAKE } }; s.activeWeaponSlot = slot;
  s.perception.aperture = 3255; s.farArray = { listeners: 1 }; ensureLattice(s); s.lattice.passives = crater ? ['field:impact-crater'] : [];
  const g: any = new Game(s, 0);
  g.map = { ...g.map, width: 32, height: 32, exits: null, objects: [], enemySpawns: [], tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'ash', blocked: false })) };
  g.area = 'dungeon'; Object.assign(g.player, { x: 10, y: 10, facing: 'right', invulnerableUntil: 1e15 }); s.lastAim = { x: 1, y: 0 };
  g.enemies = [[1.4, 0], [3, 1.5], [3.5, -1.5], [5, .5]].map(([fx, fy], i) => Object.assign(createCombatant('rootBrute', 10 + fx, 10 + fy), { id: `foe-${i}`, hp: 1e7, maxHp: 1e7, speedMultiplier: 1e-6, damage: 0, cooldown: 99, meleePatterns: [], unique: true }));
  return { s, g, clock: { t: 1000 } };
}
const frame = (g: any, clock: any, held: string | null = null) => { g.player.invulnerableUntil = clock.t + 1e6; g.update(DT, { state: { x: 0, y: 0 }, consume: () => false, held: (k: string) => k === held }, clock.t); clock.t += DT * 1000; };
const idle = (g: any, clock: any, n: number) => { for (let i = 0; i < n; i++) frame(g, clock); };
const slam = (g: any, clock: any) => { g.player.attackReadyAt = 0; g.primaryAttack(clock.t, { x: 1, y: 0 }); };
function recorder() {
  const calls = { nan: 0 }, noop = () => {}, grad = { addColorStop: noop }, check = (a: any[]) => { for (const v of a) if (typeof v === 'number' && !Number.isFinite(v)) calls.nan++; };
  return { calls, ctx: new Proxy({ canvas: { width: 800, height: 600 } } as any, { get(t, k) { if (k in t) return t[k]; if (k === 'createRadialGradient' || k === 'createLinearGradient') return () => grad; if (k === 'measureText') return () => ({ width: 10 }); return (...a: any[]) => check(a); }, set(t, k, v) { if (typeof v === 'number' && !Number.isFinite(v)) calls.nan++; t[k] = v; return true; } }) };
}
// Close View's floor pass: a capture that takes every lifted effect, as close-view.ts captureActor does (spec + sample).
function capture() { const specs: any[] = []; const set: any = new Set(); set.captureActor = (spec: any) => { specs.push(spec); return true; }; set.now = 0; return { set, specs }; }
const finite = (...v: number[]) => v.every(Number.isFinite);

test('the throw pose: drawn back across the body while held, flung out, carried through, reached out to catch; shares within 1; reduced motion holds the release', () => {
  const P = SHIELD_THROW_POSE; for (const k of P.keys) { assert.equal(P[k].hand.length, 3); assert.ok(P[k].hand.every((v: number) => Math.abs(v) <= 1.2)); }
  assert.ok(P.cock.hand[0] < -.3 && P.cock.twist < 0, 'the wind-up crosses her body, the chest turned away');
  assert.ok(P.release.hand[2] > .8 && P.release.twist > 0, 'the release reaches out at the foe');
  assert.ok(P.follow.hand[0] > P.release.hand[0] && P.follow.hand[1] < P.release.hand[1], 'the follow-through carries on past it, out and down');
  assert.ok(P.catch.hand[2] > .7, 'the catch reaches out ahead');
  const { g, clock } = arena({ slot: 'secondary' }), out: any = { cock: 0, release: 0, follow: 0, catch: 0, weight: 0, aim: 0 }, seen: any = { cock: 0, release: 0, follow: 0, catch: 0 };
  g.fireSecondary(clock.t, { x: 1, y: 0 }, 'tool'); // the press, held: the wind-up
  for (let i = 0; i < 7; i++) { frame(g, clock, 'tool'); assert.equal(sampleShieldThrow(g, out), out, 'one record, reused'); seen.cock = Math.max(seen.cock, out.cock); }
  assert.ok(seen.cock > .9 && out.release === 0, `the wind-up while held (${seen.cock})`);
  frame(g, clock, null); // let go: a tap, the shield thrown
  const order: string[] = [];
  for (let i = 0; i < 40; i++) { sampleShieldThrow(g, out); assert.ok(out.weight <= 1 + 1e-9 && out.weight >= 0 && finite(out.cock, out.release, out.follow, out.catch, out.aim));
    for (const k of ['cock', 'release', 'follow', 'catch']) { seen[k] = Math.max(seen[k], out[k]); if (out[k] > .5 && order.at(-1) !== k) order.push(k); } frame(g, clock); }
  assert.deepEqual(order.filter((k) => k !== 'cock'), ['release', 'follow', 'catch'], `release, follow-through, catch in turn (${order})`);
  assert.equal(sampleShieldThrow(g, out).weight, 0, 'home: the carry');
  const r: any = { ...out }; g.fireSecondary(clock.t, { x: 1, y: 0 }); idle(g, clock, 3); sampleShieldThrow(g, r, true);
  assert.ok(r.cock === 0 && r.follow === 0 && r.catch === 0 && r.release > 0 && r.release <= STORM_WINDER.pose.reduced, 'reduced motion: the release held still');
  const hero = readFileSync('src/close-view-hero.ts', 'utf8'), cv = readFileSync('src/close-view.ts', 'utf8');
  assert.match(hero, /shieldThrowPose\(state,state\.pose,input\.shieldThrow/); assert.match(cv, /input\.shieldThrow=.*sampleShieldThrow\(g,state\.shieldThrow\|\|/);
  assert.match(cv, /gear\.profile==='storm-winder'&&shieldOut\(g\)\)gear\.profile=''/, 'never in her hand while it flies');
});

test('the veins in Close View: cracks cut all through the stone by the model program over a core of light held inside it; nothing past the stone\'s outline; within the held hammer\'s budget', () => {
  const parts = heroGearParts('sky-hammer'); let tris = 0; for (const p of parts) tris += p.mesh.length / 27; assert.equal(tris, 96, 'within the largest held gear\'s 96: no raise');
  assert.equal(LIT_ALPHA, CLOSE_VIEW_ACTOR_LOOK.litAlpha); const FS = readFileSync('src/close-view-gl.ts', 'utf8');
  assert.match(FS, /float emit = litV;/, 'the model program lights a lit vertex');
  assert.match(FS, /float crackEdge\(vec3 x\)/, 'the crack pattern is the model program\'s'); assert.match(FS, /vec3 footprint = fwidth\(v_col\);[^]*if \(shellA > 0\.5\)/, 'the crack\'s pixel width taken before any branch');
  assert.match(FS, /edge < openW - fw \* 0\.5\) discard;/, 'open cracks show the light inside');
  assert.ok(SKY_HAMMER_CRACKS.band > CLOSE_VIEW_ACTOR_LOOK.litAlpha + 1 && SKY_HAMMER_CRACKS.bandDark > SKY_HAMMER_CRACKS.band + 1, 'the shells\' bands clear of the lit band');
  // no crack geometry: the only parts on the head are the two rock shells and the cores of light, every core vertex inside a shell
  const recipe = (p: any, i: number) => [p.mesh[i] + p.px, p.mesh[i + 1], p.mesh[i + 2] + p.pz];
  const rockParts = parts.filter((p: any) => Math.abs(p.mesh[6] * 255 - 0x4d) < .5 || Math.abs(p.mesh[6] * 255 - 0x2b) < .5), cores = parts.filter((p: any) => Math.abs(p.mesh[6] - 0x5a / 255) < 1e-3 && Math.abs(p.mesh[8] - 1) < 1e-3);
  assert.equal(rockParts.length, 2); assert.equal(cores.length, 3, 'three cores of light');
  const inside = (q: number[], shell: any) => { for (let t = 0; t < shell.mesh.length; t += 27) { const a = recipe(shell, t); if ((q[0] - a[0]) * shell.mesh[t + 3] + (q[1] - a[1]) * shell.mesh[t + 4] + (q[2] - a[2]) * shell.mesh[t + 5] > -.004) return false; } return true; };
  for (const c of cores) for (let i = 0; i < c.mesh.length; i += 9) assert.ok(rockParts.some((r: any) => inside(recipe(c, i), r)), 'a core of light wholly inside the stone');
  assert.equal(parts.length, 3 + 2 + 3, 'the haft, butt and band; the two shells; the three cores: no crack or vein slivers');
  const sock = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 5, 5, 1, 1], buf = new Float32Array(300 * 30);
  const write = (veinGlow: number, veinWrath = 0) => { const n = writeCloseViewHeroGear(buf, 0, { profile: 'sky-hammer', rightSocket: sock, leftSocket: sock, alpha: 1, veinGlow, veinWrath }); let lit = 0, sum = 0, red = 0, shell = 0, dark = 0; for (let o = 0; o < n; o += 10) { assert.ok(finite(buf[o], buf[o + 1], buf[o + 2], buf[o + 6], buf[o + 9])); const al = buf[o + 9]; if (al > SKY_HAMMER_CRACKS.band - .5) { shell++; if (al > SKY_HAMMER_CRACKS.bandDark - .5) dark++; for (let k = 6; k < 9; k++) assert.ok(buf[o + k] >= 0 && buf[o + k] <= 1, 'its place in the head, within the span'); } else if (al > 1.5) { lit++; sum += buf[o + 6] + buf[o + 7] + buf[o + 8]; red += buf[o + 6]; } } return { n, lit, sum, red, shell, dark, uniform: [...SKY_HAMMER_VEIN_UNIFORM] }; };
  const cold = write(.1), hot = write(1), gold = write(.6, 1), none = write(NaN);
  assert.equal(cold.n, 96 * 30); assert.equal(cold.lit, 24 * 3, 'the three cores (24 triangles) lit'); assert.equal(cold.shell, 44 * 3, 'both shells cracked'); assert.equal(cold.dark, 16 * 3, 'the darker lump in its own band');
  assert.equal(none.lit, 0); assert.equal(none.shell, 0, 'no heat given: written as plain rock');
  assert.ok(hot.sum > cold.sum + 15, 'brighter with heat'); assert.equal(hot.uniform[3], 1); assert.ok(Math.abs(cold.uniform[3] - .1) < 1e-6, 'the cracks take the same heat');
  assert.ok(gold.red > write(.6).red + 10 && gold.uniform[0] > write(.6).uniform[0] + .2, 'stored wrath turns the core and the cracks gold');
  assert.equal(SKY_HAMMER_VEIN_GLOW.lit, 0x5aa6ff);
  // the heat: a breath at rest (none under reduced motion), up through the raise to the impact, and with Impact Crater's charge
  const { g, clock } = arena(); idle(g, clock, 2); const rest = skyHammerVeinGlow(g, clock.t, true); assert.equal(rest, SKY_HAMMER_VIEW.veins.idle);
  assert.equal(skyHammerVeinGlow(g, 1234, true), skyHammerVeinGlow(g, 99999, true), 'still under reduced motion');
  slam(g, clock); idle(g, clock, 16); const impact = skyHammerVeinGlow(g, clock.t, true); assert.ok(impact > .85, `flared on the impact (${impact})`);
  assert.ok(skyHammerVeinGlow(g, clock.t, true, 1) <= 1 && skyHammerVeinGlow(arena().g, 0, true, 1) > rest + .4, 'the charge lights them');
});

test('lifted effects: every model within the 256-triangle budget, finite, its lit parts lit; reduced to floor drawings with no Close View', () => {
  for (const [k, parts] of Object.entries(SKY_EFFECT_MODELS)) {
    assert.ok(SKY_EFFECT_TRIANGLES[k] > 0 && SKY_EFFECT_TRIANGLES[k] <= 256, `${k} ${SKY_EFFECT_TRIANGLES[k]}`);
    const buf = new Float32Array(MODEL_MAX_VERTICES * 10), n = writeCloseViewModel(buf, 0, { kind: k, x: 3, y: 4, z: .5, yaw: 1, phase: 0, pace: 0, amount: 0, pose: 'idle', alpha: .8, scale: 1.4 });
    assert.equal(n, SKY_EFFECT_TRIANGLES[k] * 30, `${k} written`); let lit = 0; for (let o = 0; o < n; o++) assert.ok(Number.isFinite(buf[o])); for (let o = 9; o < n; o += 10) if (buf[o] > 1.5) lit++;
    assert.ok(lit > 0, `${k} glows`); assert.ok((parts as any[]).every((p) => p.mesh.every(Number.isFinite)));
  }
  assert.equal(liftedView(null, {}, 'skySpear', 0, 0, 0, 0, 1, 1), false, 'no capture: the floor');
});

test('lifted effects in play: spears rise out of the ground then fly at chest height, afterimages fall, shock rings spread, the wave stands, portals open, the shield spins through the air, the mantle turns, the Senses halo counts; bounded, finite, reused', () => {
  const { g, clock } = arena({ echoes: 2, crater: true }); const kinds = new Set<string>(), specs = new Set<any>(), samples = new Set<any>(); let peak = 0;
  const C = SKY_HAMMER_VIEW.close, lifts: Record<string, number[]> = {};
  const look = () => { const c = capture(); c.set.now = clock.t; drawRangedEffects(recorder().ctx, g, 800, 600, c.set); peak = Math.max(peak, c.specs.length);
    for (const s of c.specs) { if (!s.source) continue; specs.add(s); const a = s.sample(clock.t, false); if (!a) continue; samples.add(a); kinds.add(a.kind);
      assert.ok(finite(a.x, a.y, a.lift, a.yaw, a.scale ?? 1, a.alpha ?? 1), `${a.kind} finite`); assert.ok((a.alpha ?? 1) >= 0 && (a.alpha ?? 1) <= 1 && (a.scale ?? 1) > 0 && (a.scale ?? 1) <= 4);
      (lifts[a.kind] ||= []).push(a.lift);
      if (a.kind === 'sensesPips') { const lit = Object.values(a.paletteMap || {}).filter((c: any) => c === parseInt(SKY_HAMMER.look.senses.slice(1), 16)).length; assert.equal(lit, Math.min(8, g.skyHammer.senses.n), 'the halo lights one gold pip a stack'); } } };
  for (let round = 0; round < 4; round++) { slam(g, clock); for (let i = 0; i < 60; i++) { frame(g, clock); look(); } }
  g.save.activeWeaponSlot = 'secondary'; g.fireSecondary(clock.t, { x: 1, y: 0 }); for (let i = 0; i < 30; i++) { frame(g, clock); look(); }
  g.toolReadyAt = 0; g.fireSecondary(clock.t, { x: 1, y: 0 }, 'tool'); for (let i = 0; i < 22; i++) { frame(g, clock, 'tool'); look(); } for (let i = 0; i < 40; i++) { frame(g, clock); look(); }
  for (const k of ['skySpearRise', 'skySpear', 'skyHammerGhost', 'skyShock', 'starWave', 'stormPortal', 'thrownShield', 'mysticMantle', 'sensesPips']) assert.ok(kinds.has(k), `${k} lifted (${[...kinds]})`);
  assert.ok(Math.min(...lifts.skySpearRise) < 0 && Math.max(...lifts.skySpearRise) <= C.stand + 1e-9, 'a spear rises out of the ground');
  assert.ok(lifts.skySpear.every((z) => Math.abs(z - C.lift) < 1e-9), 'and flies at chest height');
  assert.ok(lifts.thrownShield.every((z) => z >= STORM_WINDER_VIEW.flight && z <= STORM_WINDER_VIEW.flight + STORM_WINDER.throw.lift + .35 + 1e-9), 'the shield through the air at her chest');
  assert.ok(lifts.skyHammerGhost.every((z) => z >= 0 && z <= C.fall + 1e-9), 'the afterimage falls onto the spot');
  // bounded: one capture a pooled record (and one a wave), each reused from frame to frame: no per-frame allocation
  const pools = SKY_HAMMER.pools, W = STORM_WINDER.pools; assert.ok(peak <= pools.spears + pools.hammers + pools.flashes + W.portals + W.throws + 2 + 4, `bounded (${peak})`);
  assert.ok(specs.size <= pools.spears + pools.hammers + pools.flashes + W.portals + W.throws + 2 + 8, `the captures are the records' own, reused (${specs.size})`);
  assert.ok(samples.size <= specs.size, 'each sample is its capture\'s one record');
  // reduced motion and safe mode: no NaN; Standard View: nothing captured, drawn finite
  g.presentation = { reduceMotion: true, safeMode: true }; look(); const r = recorder(); drawSkyHammerEffects(r.ctx, g, (p: any) => [p.x * 40, p.y * 40], 40, 3); drawStormWinder(r.ctx, g, (p: any) => [p.x * 40, p.y * 40], 40, 3); assert.equal(r.calls.nan, 0);
});

test('Standard View: the slam dips back, rises, falls accelerating onto the ground at the impact, holds with a rebound, goes home; the shake is the existing one and never under reduced motion', () => {
  const V = SKY_HAMMER_VIEW.std, down = 0, side = 1, rest = skyHammerStdAngle(-1, side, down);
  assert.ok(Math.abs(V.contact - SKY_HAMMER.slam.windupMs / SKY_HAMMER.slam.durationMs) < 1e-9, 'the head lands on the impact\'s own time');
  assert.ok(skyHammerStdAngle(V.dip, side, down) < rest - .3, 'anticipation: the head dips back first');
  assert.ok(Math.abs(skyHammerStdAngle(V.raise, side, down) + Math.PI / 2) < 1e-9, 'overhead at the top');
  assert.ok(Math.abs(skyHammerStdAngle(V.contact - 1e-9, side, down) - down) < 1e-3, 'down on the impact');
  const early = Math.abs(skyHammerStdAngle(V.raise + .02, side, down) - skyHammerStdAngle(V.raise, side, down)), late = Math.abs(skyHammerStdAngle(V.contact - 1e-6, side, down) - skyHammerStdAngle(V.contact - .02, side, down));
  assert.ok(late > early * 3, 'the fall accelerates');
  assert.ok(Math.abs(skyHammerStdAngle((V.contact + V.settle) / 2, side, down) - down) > .05, 'a rebound off the ground');
  assert.equal(skyHammerStdAngle(V.home, side, down), rest); assert.equal(skyHammerStdAngle(V.dip, side, down, true), rest, 'reduced motion: no dip');
  for (let k = -.1; k <= 1.1; k += .01) { const q = recorder(); drawSkyHammerStd(q.ctx, 100, 100, 40, k > .5 ? 'left' : 'right', k, { x: .3, y: .9 }, 0, 0, 1, k > .8); assert.equal(q.calls.nan, 0); }
  for (const f of ['left', 'right', 'up', 'down', 'downOff']) { const q = recorder(); const { g } = arena({ slot: 'secondary' }); drawStormWinderStd(q.ctx, 100, 100, 40, f, 1, false, false, 1, g); drawStormWinderStd(q.ctx, 100, 100, 40, f, 1, false, true, 1, g); assert.equal(q.calls.nan, 0); }
  const { g, clock } = arena(); slam(g, clock); idle(g, clock, 16); assert.ok(g.spinoShake && g.spinoShake.power >= SKY_HAMMER_VIEW.shake.power - 1e-9, 'the slam shakes Standard View');
  const at = g.spinoShake.at + 20; assert.ok(Math.hypot(shakeOffset(g.spinoShake, at).x, shakeOffset(g.spinoShake, at).y) > 0); assert.deepEqual(shakeOffset(g.spinoShake, at, true), { x: 0, y: 0 }, 'none under reduced motion');
  assert.ok(SKY_HAMMER_VIEW.shake.power < .5 && SKY_HAMMER_VIEW.shake.ms <= 200, 'a short, small shake');
});

test('presentation only: the numbers, hit areas and timing are the release\'s', () => {
  assert.deepEqual({ ...SKY_HAMMER.slam }, { ms: 1150, windupMs: 300, reach: .95, radius: 1.45, share: 2, stun: .4, knock: .3, durationMs: 640 });
  assert.deepEqual({ ...SKY_HAMMER.spears }, { count: 3, share: .7, ring: .7, rise: .16, speed: 12, turn: 9, seek: 7, radius: .34, maxHits: 6, after: 1.6, life: 1.6, stun: .06 });
  assert.deepEqual({ ...STORM_WINDER.tap }, { range: 7.5, empty: 3, radius: 1.1, share: 2.2, burstAt: .1, life: 1.3, cooldown: .55, cap: 6, stun: .15 });
  assert.deepEqual({ ...STORM_WINDER.hold }, { hold: .35, reach: 7.5, stop: .55, ring: .3, rings: 4, angles: 16, guardMs: 260, cooldown: 7 });
  assert.equal(STORM_WINDER.throw.out, STORM_WINDER.tap.burstAt);
});

test('Screen shake (Tim, 2026-12-02): an Options setting, on by default and kept per device; off, no shake is drawn, the Sky Crash\'s slam or any other; reduced motion and safe mode always turn it off', () => {
  assert.equal(DEFAULT_SETTINGS.screenShake, true); assert.equal(normalizeSettings({}).screenShake, true, 'on for a device that never set it');
  assert.equal(normalizeSettings({ screenShake: false }).screenShake, false); for (const junk of ['no', 0, null, 'false']) assert.equal(normalizeSettings({ screenShake: junk }).screenShake, true, String(junk));
  assert.equal(normalizeSettings(JSON.parse(JSON.stringify(normalizeSettings({ screenShake: false, someFutureField: 1 })))).screenShake, false, 'kept through a reload');
  assert.equal(shakeQuiet({ screenShake: true }), false); assert.equal(shakeQuiet(undefined), false, 'no presentation yet: as before');
  for (const p of [{ screenShake: false }, { screenShake: true, reduceMotion: true }, { screenShake: true, safeMode: true }]) assert.equal(shakeQuiet(p), true, JSON.stringify(p));
  const { g, clock } = arena(); slam(g, clock); idle(g, clock, 16); const at = g.spinoShake.at + 20;
  assert.ok(Math.hypot(shakeOffset(g.spinoShake, at, shakeQuiet({ screenShake: true })).x, shakeOffset(g.spinoShake, at, shakeQuiet({ screenShake: true })).y) > 0, 'on: the slam shakes');
  assert.deepEqual(shakeOffset(g.spinoShake, at, shakeQuiet({ screenShake: false })), { x: 0, y: 0 }, 'off: still');
  const R = readFileSync('src/renderer.ts', 'utf8'), M = readFileSync('src/main.ts', 'utf8');
  assert.match(R, /shakeOffset\(g\.spinoShake, now, shakeQuiet\(g\.presentation\)\)/, 'the one screen shake the renderer draws (the roar, the beasts\' blows, the slam) honours it');
  assert.equal((R.match(/shakeOffset\(/g) || []).length, 1, 'no other shake path in Standard View');
  assert.match(M, /settingRow\("Screen shake[^"]*",toggleSetting\("screenShake"\)\)/, 'Options → Accessibility');
});
