// Release review 2026-12-13: a Rift Step from the top of the Architect's Compass's Great Spire measures from real ground
// (game.playerLevel(true)): never a fall, never a death, and never a step up onto ground the spire alone would reach.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { createCombatant } from '../src/combat.ts';
import { compassItem } from '../src/architects-compass-find.ts';
import { compassFooting } from '../src/architects-compass.ts';
import * as C from '../src/constellation.ts';
const DT = 1 / 60;
function mk(baseElev = 2, lowEast: number | null = null, highEast: number | null = null) {
  const s: any = freshSave(); s.seed = 'REVIEW-1289'; s.level = 15; s.perception.aperture = 90; s.materials.lumenDust = 50;
  for (let i = 0; i < 6; i++) try { C.learnRank(s, 'rift'); } catch {}
  s.magicSkills.selected = 'rift-step';
  s.equipment.primary = { ...compassItem(s, false), power: 10 }; s.activeWeaponSlot = 'primary';
  Object.assign(s.session, { area: 'overworld', rx: 3, ry: 2, x: 16, y: 16 }); const g: any = new Game(s, 0); const w = g.map.width || 32; g.map.landscape ||= true;
  const px = 12, py = 12;
  for (let y = 6; y <= 18; y++) for (let x = 4; x <= 26; x++) { const t = g.map.tiles[y * w + x]; Object.assign(t, { kind: 'ash', blocked: false, elev: x >= 15 ? (lowEast ?? highEast ?? baseElev) : baseElev, slope: false, environment: undefined, structure: undefined, buildingId: undefined, chasm: undefined }); }
  g.map.objects = (g.map.objects || []).filter((o: any) => !(o.x >= 3 && o.x <= 27 && o.y >= 5 && o.y <= 19)); g.enemies = [];
  Object.assign(g.player, { x: px, y: py - .25, invulnerableUntil: 0 }); s.lastAim = { x: 1, y: 0 };
  return { s, g, clock: { t: 1000 }, w };
}
function frame(g: any, clock: any, press: string | null = null, held: string | null = null, move: any = null) {
  let used = false; for (const e of g.enemies) e.speedMultiplier = 1e-6;
  g.update(DT, { state: move || { x: 0, y: 0 }, consume: (k: string) => k === press && !used && (used = true), held: (k: string) => k === held, aimDrag: () => null }, clock.t); clock.t += DT * 1000;
}
const run = (g: any, c: any, ms: number, held: string | null = null, move: any = null) => { const end = c.t + ms; while (c.t < end - 1e-6) frame(g, c, null, held, move); };
function spireUnder(r: any) {
  const { g, clock } = r; const e = Object.assign(createCombatant('ashling', g.player.x + .2, g.player.y), { id: 'f0', hp: 1e9, maxHp: 1e9, speedMultiplier: 1e-6, damage: 0, cooldown: 99, meleePatterns: [] }); g.enemies = [e];
  frame(g, clock, 'attack', 'attack'); run(g, clock, 1000, 'attack'); frame(g, clock); run(g, clock, 2500); g.enemies = [];
  return compassFooting(g);
}

test('a Rift Step off her own spire is no fall: no damage onto level ground, none onto lower ground, no climb onto higher', () => {
  { const r = mk(2); const foot = spireUnder(r); assert.ok(foot > 2, `on the spire (${foot})`); const { g, clock } = r, hp0 = g.player.hp;
    g.player.lastMoveVector = { x: 1, y: 0 }; assert.ok(C.riftStep(g, clock.t)); run(g, clock, 3000); assert.equal(g.player.hp, hp0, 'no damage onto level ground'); }
  { const r = mk(2, 1); spireUnder(r); const { g, clock } = r, hp0 = g.player.hp;
    assert.ok(C.riftStepTo(g, clock.t, { x: 16.2, y: 12.5 })); run(g, clock, 3000); assert.equal(g.player.hp, hp0, 'no damage a level lower'); assert.ok(!g.save.worldFlags?.deaths, 'never a death'); }
  { const r = mk(1, null, 4); spireUnder(r); const { g, clock } = r, x0 = g.player.x;
    C.riftStepTo(g, clock.t, { x: 16.2, y: 12.5 }); assert.ok(g.elevationHere(g.player.x, g.player.y) < 4, 'no step up three levels from the spire'); void x0; }
});
