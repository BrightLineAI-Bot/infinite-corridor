// Tim's bug report (2026-12-02): "the aim mode for Rift Step doesn't let you go into the air or doesn't make the reticle...
// the same thing for a shadow step or for shadow clones... It doesn't let you jump into the air. It doesn't let you aim in any
// direction." The held (aimed) mode of Rift Step and of Shadow Clone (constellation.ts RIFT_AIM_PLAY, late-spells.ts CLONE_AIM):
// - a reticle shows where the step would land while the aim is armed, in both views;
// - any direction: a tap past the reach is met at the reach along its line; a point the step cannot take is walked back to
//   the farthest point it can; a drag from the held button steers the reticle and letting go steps there;
// - into the air: an aimed height (Close View's tap on the sky) puts the arrival up to `rise` levels over where the Wayfarer
//   stands, and the step then falls by the ordinary rule (fallDamage), resumable from a save mid-fall;
// - Shadow Clone: a drag steers the travelling shadow, and a hold arms the tap that sets it anywhere in range;
// - the Proving Ground's world tap now reaches both aims (it never routed them).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game, FALL } from '../src/game.ts';
import { fallDamage } from '../src/landscape.ts';
import * as CON from '../src/constellation.ts';
import { ensureSlots, setSlot } from '../src/spell-slots.ts';
import { APERTURE_SKILLS, APERTURE_BANDS } from '../src/items.ts';
import * as LATE from '../src/late-spells.ts';
// namespace imports, so each test fails by itself on a build without the fix (not the whole file at import)
const { learnRank, learnMod, chooseCap, BRANCHES, RIFT_AIM, riftAimCheck } = CON as any, RIFT_AIM_PLAY = (CON as any).RIFT_AIM_PLAY || {}, riftAimResolve = (CON as any).riftAimResolve;
const { SHADOW_CLONE } = LATE as any, CLONE_AIM = (LATE as any).CLONE_AIM || {};

const W = 32, ROW = 16;
const idle = { state: { x: 0, y: 0 }, consume: () => false, held: () => false };
// An input whose `action` button is held with a drag of (dx, dy) CSS px (null: no drag), pressed on the first read when `press`.
const held = (action: string, hold: boolean, drag: { x: number, y: number } | null = null, press = false) => { let p = press; return { state: { x: 0, y: 0 }, consume: (k: string) => k === action && p ? (p = false, true) : false, held: (k: string) => k === action && hold, aimDrag: (k: string) => (k === action && hold && drag ? drag : null) }; };
const open = (g: any, x: number, y: number, elev: number) => Object.assign(g.map.tiles[y * W + x], { kind: 'ash', blocked: false, elev, slope: false, environment: undefined, structure: undefined, buildingId: undefined, canopy: false, skyPlatform: false, towerAir: undefined });
function rifter(field = (g: any) => { for (let y = 4; y <= 28; y++) for (let x = 4; x <= 28; x++) open(g, x, y, 0); }, long = false) {
  const s: any = freshSave(); s.seed = 'RIFTAIM'; s.maxHp = 100; s.perception.aperture = 3255; s.farArray = { listeners: 10, gate: 5 };
  s.materials.lumenDust = 50; for (let i = 0; i < APERTURE_SKILLS[BRANCHES.rift.active].maxRank; i++) learnRank(s, 'rift');
  if (long) { learnMod(s, 'rift'); assert.equal(chooseCap(s, 'rift', 'anchor').ok, true, 'Long Step'); }
  Object.assign(s.session, { area: 'overworld', rx: -2, ry: 0, x: 16, y: 16 });
  const g: any = new Game(s, 0); g.enemies = []; g.map.enemySpawns = []; g.player.hp = g.player.maxHp = s.maxHp;
  g.update(1 / 60, idle, 4000); g.enemies = []; g.player.hp = g.player.maxHp;
  field(g); ensureSlots(s).a = 'skill:rift-step'; g.riftAimView = () => false; g.player.x = 16; g.player.y = ROW; g.player.lastMoveVector = { x: 1, y: 0 }; g.lastUpdateNow = 5000; g.fall = null;
  return g;
}
const feet = (g: any) => ({ x: g.player.x + .5, y: g.player.y + .75 });
// Hold the slot button until the aim arms (game.update: pressSlot, riftPress, aimRiftStep).
function armByHold(g: any, t = 5000, drag: any = null) { g.update(1 / 60, held('spell', true, drag, true), t += 1000 / 60); for (let i = 0; i < 60 && !g.riftAimArmed(); i++) g.update(1 / 60, held('spell', true, drag), t += 1000 / 60); assert.ok(g.riftAimArmed(), 'armed by the hold'); return t; }

test('the reticle: an armed aim shows where the step would land, ahead of the way the Wayfarer moves, and follows it', () => {
  const g = rifter(); const t = armByHold(g); const P = g.riftAim.preview, f = feet(g), reach = g.riftReach();
  assert.ok(P && P.ok, 'a reticle, on a point the step can take'); assert.ok(Math.abs(P.x - (f.x + reach)) < .01 && Math.abs(P.y - f.y) < .01, `at the reach ahead (${P.x}, ${P.y})`);
  g.player.lastMoveVector = { x: 0, y: -1 }; for (let i = 0, u = t; i < 12; i++) g.update(1 / 60, held('spell', true), u += 1000 / 60); // within previewEvery
  assert.ok(Math.abs(g.riftAim.preview.y - (f.y - reach)) < .01 && Math.abs(g.riftAim.preview.x - f.x) < .01, 'it swings with the move');
  assert.ok(RIFT_AIM_PLAY.previewEvery > 0 && RIFT_AIM_PLAY.previewEvery <= .25, 'worked out again a few times a second, not every frame');
});

test('any direction: a tap past the reach is met at the reach along its line, all the way round', () => {
  for (let k = 0; k < 16; k++) {
    const g = rifter(), a = k / 16 * Math.PI * 2, f = feet(g), reach = g.riftReach(); g.aimRiftStep(5000); assert.ok(g.riftAimArmed());
    assert.equal(g.riftAimTap({ x: f.x + Math.cos(a) * 30, y: f.y + Math.sin(a) * 30 }), true, 'the tap is taken');
    const e = feet(g); assert.equal(g.riftAimMark.ok, true, `stepped at ${k}`); assert.ok(Math.abs(Math.hypot(e.x - f.x, e.y - f.y) - reach) < .05, `the whole reach (${Math.hypot(e.x - f.x, e.y - f.y)})`);
    assert.ok(Math.abs(Math.atan2(e.y - f.y, e.x - f.x) - Math.atan2(Math.sin(a), Math.cos(a))) < .02 || Math.abs(Math.abs(Math.atan2(e.y - f.y, e.x - f.x) - Math.atan2(Math.sin(a), Math.cos(a))) - Math.PI * 2) < .02, 'along the line tapped');
    assert.ok(Math.abs(g.riftAimMark.x - e.x) < 1e-9 && Math.abs(g.riftAimMark.y - e.y) < 1e-9, 'the ring marks where it landed');
  }
  // the exact rule for one point (riftAimCheck, the solvers' rule) is unchanged: past the reach it is refused
  const g = rifter(), f = feet(g); assert.equal(riftAimCheck(g, { x: f.x + 30, y: f.y }).ok, false);
});

test('a point the step cannot take is walked back to the farthest point it can; nothing that way at all is refused, nothing spent', () => {
  // a cliff three levels up (past `rise`) two tiles ahead: the step lands at its foot
  const g = rifter((q) => { for (let y = 4; y <= 28; y++) for (let x = 4; x <= 28; x++) open(q, x, y, x >= 19 ? 3 : 0); }), f = feet(g), st = g.save.magicSkills;
  g.aimRiftStep(5000); g.riftAimTap({ x: f.x + 4, y: f.y }); assert.equal(g.riftAimMark.ok, true); assert.ok(g.player.x > 16.5 && g.player.x < 18.6, `at the cliff's foot (${g.player.x})`); assert.equal(g.elevationHere(g.player.x, g.player.y), 0);
  // two levels up is within the rise: it goes up
  const u = rifter((q) => { for (let y = 4; y <= 28; y++) for (let x = 4; x <= 28; x++) open(q, x, y, x >= 19 ? 2 : 0); }), fu = feet(u); u.aimRiftStep(5000); u.riftAimTap({ x: fu.x + 4, y: fu.y }); assert.equal(u.riftAimMark.ok, true); assert.equal(u.elevationHere(u.player.x, u.player.y), 2, 'up onto the ledge');
  // boxed in by walls: refused, red, no charge spent
  const b = rifter((q) => { for (let y = 4; y <= 28; y++) for (let x = 4; x <= 28; x++) { open(q, x, y, 0); if (Math.max(Math.abs(x - 16), Math.abs(y - ROW)) === 1) Object.assign(q.map.tiles[y * W + x], { kind: 'wall', blocked: true }); } });
  b.aimRiftStep(5000); const c0 = b.save.magicSkills.riftCharges; assert.equal(c0, 1); assert.equal(b.riftAimTap({ x: feet(b).x + 4, y: feet(b).y }), true); assert.equal(b.riftAimMark.ok, false, 'red'); assert.equal(b.player.x, 16); assert.equal(b.save.magicSkills.riftCharges, c0, 'nothing spent'); void st;
});

test('into the air: an aimed height lifts the arrival (never past the rise) and the step falls from there by the ordinary rule', () => {
  const g = rifter(), f = feet(g), reach = g.riftReach(), hp0 = g.player.hp; g.aimRiftStep(5000);
  assert.equal(g.riftAimTap({ x: f.x + 3, y: f.y, air: 9 }), true); assert.equal(g.riftAimMark.ok, true);
  assert.ok(g.fall, 'in the air'); assert.equal(g.fall.z, RIFT_AIM.rise, 'as high as the rise allows'); assert.ok(Math.abs(g.player.x - 19) < .01, 'over the point');
  let t = 5000; for (let i = 0; i < 240 && g.fall; i++) g.update(1 / 60, idle, t += 1000 / 60);
  assert.equal(g.fall, null, 'landed'); assert.equal(g.player.hp, hp0 - fallDamage(RIFT_AIM.rise, g.save.maxHp), 'the ordinary fall damage'); assert.ok(fallDamage(RIFT_AIM.rise, g.save.maxHp) > 0);
  // a lower aimed height is kept as aimed; under half a level (FALL.minDrop) it is no air at all
  const k = rifter(), fk = feet(k); k.aimRiftStep(5000); k.riftAimTap({ x: fk.x + 2, y: fk.y, air: 1.25 }); assert.equal(k.fall?.z, 1.25);
  const n = rifter(), fn = feet(n); n.aimRiftStep(5000); n.riftAimTap({ x: fn.x + 2, y: fn.y, air: FALL.minDrop * .5 }); assert.equal(n.fall ?? null, null);
  // Long Step rises one more
  const L = rifter(undefined, true); const fl = feet(L); L.aimRiftStep(5000); L.riftAimTap({ x: fl.x + 2, y: fl.y, air: 9 }); assert.equal(L.fall?.z, RIFT_AIM.rise + RIFT_AIM.longStepRise);
  assert.ok(reach > 3);
});

test('into the air resumes exactly: a save mid-fall reloads at the same place, height and speed', () => {
  const g = rifter(), f = feet(g); g.aimRiftStep(5000); g.riftAimTap({ x: f.x + 3, y: f.y - 1, air: 9 }); let t = 5000; for (let i = 0; i < 6; i++) g.update(1 / 60, idle, t += 1000 / 60);
  assert.ok(g.fall && g.fall.z < RIFT_AIM.rise && g.fall.z > 0, 'mid-fall');
  const back: any = new Game(migrateSave(JSON.parse(JSON.stringify(g.exportSnapshot(t)))), t);
  assert.equal(back.player.x, g.player.x); assert.equal(back.player.y, g.player.y); assert.ok(back.fall, 'still falling'); assert.equal(back.fall.z, g.fall.z); assert.equal(back.fall.vz, g.fall.vz); assert.equal(back.fall.from, g.fall.from);
});

test('the drag from the held button steers the reticle, and letting go steps there (both views: Close View turns with the camera)', () => {
  for (const close of [false, true]) {
    const g = rifter(); g.riftAimView = () => close; if (close) g.riftAimYaw = () => Math.PI; // the camera looks west (-x): screen up is -x
    const f = feet(g), reach = g.riftReach(), drag = { x: 0, y: -RIFT_AIM_PLAY.dragPx }; // straight up the screen, the full drag
    let t = armByHold(g, 5000, drag); g.update(1 / 60, held('spell', true, drag), t += 1000 / 60);
    const P = g.riftAim.preview, want = close ? { x: f.x - reach, y: f.y } : { x: f.x, y: f.y - reach };
    assert.ok(P.ok && Math.abs(P.x - want.x) < .01 && Math.abs(P.y - want.y) < .01, `${close ? 'Close View' : 'standard'}: the reticle where the drag points (${P.x}, ${P.y})`);
    g.update(1 / 60, held('spell', false), t += 1000 / 60);
    assert.equal(g.riftAimArmed(), false, 'let go: stepped'); assert.ok(Math.abs(feet(g).x - want.x) < .01 && Math.abs(feet(g).y - want.y) < .01, 'there');
  }
  // half the drag is half the reach; a let-go with no drag keeps the aim for a tap (as before)
  const h = rifter(), fh = feet(h), half = { x: RIFT_AIM_PLAY.dragPx / 2, y: 0 }; let t = armByHold(h, 5000, half); h.update(1 / 60, held('spell', true, half), t += 1000 / 60);
  assert.ok(Math.abs(h.riftAim.preview.x - (fh.x + h.riftReach() / 2)) < .01);
  const n = rifter(); t = armByHold(n); n.update(1 / 60, held('spell', false), t += 1000 / 60); assert.equal(n.riftAimArmed(), true, 'no drag: still armed for the tap'); assert.equal(n.player.x, 16);
  // dragged out and back to the button: no drag, so the let-go keeps the aim for a tap
  const c = rifter(); t = armByHold(c, 5000, { x: 0, y: -80 }); c.update(1 / 60, held('spell', true, { x: 0, y: -80 }), t += 1000 / 60); assert.ok(c.riftAim.drag);
  c.update(1 / 60, held('spell', true, { x: 3, y: -2 }), t += 1000 / 60); assert.equal(c.riftAim.drag, null, 'back on the button'); c.update(1 / 60, held('spell', false), t += 1000 / 60);
  assert.equal(c.riftAimArmed(), true); assert.equal(c.player.x, 16);
  // Close View, standing still: the reticle is where the camera looks (in front of it), and Rift Step pressed again steps to it
  const v = rifter(); v.riftAimView = () => true; v.riftAimYaw = () => -Math.PI / 2; v.player.lastMoveVector = { x: 0, y: 1 }; const fv = feet(v); v.aimRiftStep(5000);
  assert.ok(Math.abs(v.riftAim.preview.y - (fv.y - v.riftReach())) < .01 && Math.abs(v.riftAim.preview.x - fv.x) < .01, 'north, ahead of the camera');
  assert.equal(v.activateApertureSkill('rift-step'), true); assert.ok(Math.abs(feet(v).y - (fv.y - v.riftReach())) < .01, 'pressed again: to the reticle'); assert.equal(v.riftAimArmed(), false);
});

test('Shadow Clone aims the same way: a drag steers the travelling shadow anywhere; a hold arms the tap that sets it anywhere in range', () => {
  const ready = () => { const s: any = freshSave(); s.seed = 'CLONEAIM'; s.perception.aperture = APERTURE_BANDS[13].threshold; const g: any = new Game(s, 0); g.rx = 2; g.ry = 2; g.loadArea('overworld'); g.enemies = [];
    s.lastAim = { x: 0, y: 1 }; Object.assign(g.player, { x: 15, y: 15 }); g.lastUpdateNow = 1000; g.riftAimView = () => false; setSlot(s, 'a', 'spell:shadow-clone'); return g; };
  // the drag: west (-x), whatever the facing (the release-417 hold sends it to the side or behind)
  const g = ready(), drag = { x: -CLONE_AIM.dragPx, y: 0 }; let t = 1000; g.update(1 / 60, held('spell', true, drag, true), t += 1000 / 60);
  assert.ok(g.shadowClone?.charging, 'the hold carries the shadow'); for (let i = 0; i < 90; i++) g.update(1 / 60, held('spell', true, drag), t += 1000 / 60);
  g.update(1 / 60, held('spell', false), t += 1000 / 60); assert.equal(g.shadowClone.charging, undefined);
  assert.ok(Math.abs(g.shadowClone.ox + SHADOW_CLONE.distance) < 1e-6 && Math.abs(g.shadowClone.oy) < 1e-6, `west, the full distance (${g.shadowClone.ox}, ${g.shadowClone.oy})`);
  assert.equal(g.cloneAimArmed(), false, 'a dragged hold is placed already');
  // a hold with no drag: the tap is armed; a tap sets it anywhere within placeRange; the reticle is on the clone
  const k = ready(); t = 1000; k.update(1 / 60, held('spell', true, null, true), t += 1000 / 60); for (let i = 0; i < 30; i++) k.update(1 / 60, held('spell', true), t += 1000 / 60);
  k.update(1 / 60, held('spell', false), t += 1000 / 60); assert.equal(k.cloneAimArmed(), true, 'armed'); assert.equal(k.message, CLONE_AIM.armed);
  const r = k.cloneAimPoint(); assert.ok(r && r.range === SHADOW_CLONE.placeRange);
  assert.equal(k.placeShadowClone(15.5 - 3, 15.45 - 2), true); assert.ok(Math.abs(k.shadowClone.ox + 3) < 1e-9 && Math.abs(k.shadowClone.oy + 2) < 1e-9, 'north-west, where tapped');
  assert.equal(k.cloneAimArmed(), false, 'one tap');
  // the armed tap lapses after its window
  const q = ready(); t = 1000; q.update(1 / 60, held('spell', true, null, true), t += 1000 / 60); for (let i = 0; i < 30; i++) q.update(1 / 60, held('spell', true), t += 1000 / 60); q.update(1 / 60, held('spell', false), t += 1000 / 60);
  for (let i = 0; i < (CLONE_AIM.window + .2) * 60; i++) q.update(1 / 60, idle, t += 1000 / 60); assert.equal(q.cloneAimArmed(), false, 'lapsed'); assert.equal(q.placeShadowClone(10, 10), false);
  // a quick tap of the button still sets it beside you with no tap armed (release 417)
  const n = ready(); t = 1000; n.update(1 / 60, held('spell', true, null, true), t += 1000 / 60); n.update(1 / 60, held('spell', false), t += 1000 / 60); assert.equal(n.cloneAimArmed(), false);
});

test('both world taps route the aims: the game and the Proving Ground (its tap never reached them), with the sky pick in Close View', () => {
  const main = readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8'), pg = readFileSync(new URL('../src/proving-ground.ts', import.meta.url), 'utf8');
  assert.match(main, /game\.riftAimTap\(at \|\| q\)/); assert.match(main, /closeViewAimPick\(game,/); assert.match(main, /game\.placeShadowClone\?\.\(q\.x, q\.y\)/);
  assert.match(pg, /game\.riftAimTap\(closeViewAimPick\(game,/); assert.match(pg, /game\.placeShadowClone\?\.\(point\.x,point\.y\)/);
  const cv = readFileSync(new URL('../src/close-view.ts', import.meta.url), 'utf8'), rd = readFileSync(new URL('../src/renderer.ts', import.meta.url), 'utf8');
  assert.match(cv, /aimReticle\(ctx, g, P\.x, P\.y/); assert.match(rd, /drawAimReticleStd\(ctx, P\.x/); // the reticle in both views
  const g = rifter(); assert.equal(riftAimResolve(g, { x: NaN, y: 0 }).ok, false);
});
