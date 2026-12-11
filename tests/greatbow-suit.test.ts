// The Greatbow in the robot and the power suit (Tim, 2026-12-11): Standard View drew it only on foot (renderer.ts STD_GREATBOW
// asked for neither form to be up), the same gap the Moon Phase had (r1241). It is now drawn in both, raised with the form, and
// over the robot pod's front. Synthetic journeys only.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/game.ts';
import { freshSave } from '../src/types.ts';
import { greatbowItem } from '../src/greatbow-find.ts';
import { playerFormPresentation } from '../src/close-view-player-presentation.ts';
import { render } from '../src/renderer.ts';

const BOW_WOOD = '#7a5236';
const ctx = (styles: Set<string>) => new Proxy({ canvas: null, globalAlpha: 1, measureText: () => ({ width: 10 }), getTransform: () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }), createRadialGradient: () => ({ addColorStop() {} }), createLinearGradient: () => ({ addColorStop() {} }), createPattern: () => ({}), getImageData: () => ({ data: new Uint8ClampedArray(4) }) } as any, { get: (o, k) => (k in o ? o[k] : () => {}), set: (o, k, v) => { o[k] = v; if (k === 'fillStyle' || k === 'strokeStyle') styles.add(v); return true; } });
const cleaver = () => ({ id: 'primary-verge-cleaver', name: 'Verge Cleaver', slot: 'primary', power: 10, basePower: 10, upgradeRank: 0, property: 'impact', tier: 'rare', affixes: [] });
function room(form: 'none' | 'playerRobot' | 'playerPowerSuit', primary: (s: any) => any, slot = 'primary') {
  const s: any = freshSave(); s.seed = 'GREATBOW-SUIT'; s.level = 30; s.closeView = false; s.equipment.primary = primary(s); s.activeWeaponSlot = slot;
  const g: any = new Game(s, 100000); g.paused = false; s.session.paused = false;
  g.map = { ...g.map, width: 40, height: 40, exits: null, objects: [], enemySpawns: [], tiles: Array.from({ length: 1600 }, (_, i) => ({ x: i % 40, y: Math.floor(i / 40), kind: 'ash', blocked: false })) };
  g.map.name = 'Bow Hall'; g.area = 'dungeon'; Object.assign(g.player, { x: 20, y: 20, facing: 'right', hp: 100 }); s.lastAim = { x: 1, y: 0 }; g.enemies = [];
  if (form !== 'none') s.mech = { built: true, active: true, plate: 15, fuel: 3, cooldown: 0, empowered: form === 'playerPowerSuit' }; // the robot called (empowered: the power suit)
  assert.equal(playerFormPresentation(g)?.kind ?? 'none', form);
  return g;
}
const frame = (g: any, now = 100020) => { const styles = new Set<string>(); render(ctx(styles), g, 390, 844, now); return styles; };

test('Standard View draws the Greatbow on foot, in the robot and in the power suit', () => {
  for (const form of ['none', 'playerRobot', 'playerPowerSuit'] as const) {
    const bow = frame(room(form, (s) => greatbowItem(s))), other = frame(room(form, cleaver));
    assert.ok(bow.has(BOW_WOOD) && !other.has(BOW_WOOD), `${form}: the bow is drawn`);
  }
});

test('with the tool in hand the Greatbow stays put away, in the suit as on foot', () => {
  for (const form of ['none', 'playerPowerSuit'] as const) assert.ok(!frame(room(form, (s) => greatbowItem(s), 'secondary')).has(BOW_WOOD), form);
});
