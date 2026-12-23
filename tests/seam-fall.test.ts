// A fall carried over a section's seam keeps its height above the ground (2026-12-22, found by the relic-hunt walker: stepping off a
// one-level ledge at a lane into a section four levels lower felled her with a fall counted from the old ground's height).
// game.ts transitionSection, SEAM_FALL.
import test from "node:test";
import assert from "node:assert/strict";
import { Game, SEAM_FALL } from "../src/game.ts";
import { freshSave } from "../src/types.ts";

function edge(seed = "SEAM-FALL") {
  const save: any = freshSave(); save.seed = seed; const g: any = new Game(save, 0); g.paused = false; save.session.paused = false;
  g.rx = 6; g.ry = 3; g.loadArea("overworld"); const y = g.map.exits.west; Object.assign(g.player, { x: .2, y, hp: g.player.maxHp });
  const w = g.map.width || 32, t = g.map.tiles[Math.floor(y + .72) * w + Math.floor(g.player.x + .5)]; return { g, save, t };
}

test("the data: one switch", () => { assert.ok(Object.isFrozen(SEAM_FALL)); assert.equal(SEAM_FALL.on, true); });

test("a fall under way at a lane keeps its height above the ground on the far side, not the old ground's height", () => {
  const { g, t } = edge(); t.elev = 6; const old = g.elevationHere(g.player.x, g.player.y); assert.equal(old, 6, "the ground she leaves, raised for the test");
  g.fall = { z: old + 1, vz: -1, from: old + 1, scale: 1, t: .1 };
  g.transitionSection(-1, 0); assert.equal(g.rx, 5, "crossed");
  const ground = g.elevationHere(g.player.x, g.player.y); assert.ok(ground < old, "lower ground beyond");
  assert.ok(g.fall, "the fall goes on"); assert.equal(g.fall.z, ground + 1, "one level above the new ground, as above the old"); assert.equal(g.fall.from, ground + 1);
  assert.equal(g.fall.vz, -1, "its speed is its own");
});

test("a great tree's fall is carried over the seam as it is", () => {
  const { g, t } = edge("SEAM-TREE"); t.elev = 6; g.fall = { z: 20, vz: -2, from: 23, scale: 1, t: .4, tree: true };
  g.transitionSection(-1, 0); assert.equal(g.rx, 5); assert.equal(g.fall.z, 20); assert.equal(g.fall.from, 23);
});

test("no fall: nothing begins at the seam", () => {
  const { g } = edge("SEAM-NONE"); g.fall = null; g.transitionSection(-1, 0); assert.equal(g.rx, 5); assert.equal(g.fall, null);
});
