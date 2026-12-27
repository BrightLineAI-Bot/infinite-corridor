// Far Wayglasses on the zoomed-out Atlas (Tim, 2026-12-27: "I still can't [warp] to [Wayglasses] beyond 526"). To see a
// Wayglass hundreds of sections out the Atlas is in its world view, where a section is a pixel or three. A tap then had to
// land on the Wayglass's section or the one beside it (ATLAS_WAYGLASS_REACH), so a finger a few pixels off chose nothing,
// and the pointerup re-read the section at the map's centre, so the "Activated Wayglass" list snapped back to the Wayglass
// the Atlas opened on ("-157, -526 · Lighthouse Buoy"). ATLAS_WAYGLASS_TAP: in the world view a tap within a finger's
// width of a Wayglass marker chooses it, however far out; a plain tap or a drag no longer rewrites the list from the centre.
import test from "node:test";
import assert from "node:assert/strict";
import { freshSave } from "../src/types.ts";
import { ATLAS_WAYGLASS_TAP, ATLAS_ZOOM, sectionPixels, worldView, wayglassAtTap } from "../src/atlas-view.ts";
import { mainSource } from "./main-source.ts";

const main = mainSource();
const FAR = [[-157, -601], [-157, -698], [0, 800], [1000, 0], [-1000, -1000], [600, -600], [-1200, 40]];
const litSave = () => {
  const save = freshSave(); save.seed = "FAR-TAP";
  for (const [rx, ry] of FAR) save.checkpoints[`${rx},${ry}`] = { rx, ry, x: 16, y: 16, name: `Far ${rx},${ry}` };
  save.checkpoints["-157,-526"] = { rx: -157, ry: -526, x: 26, y: 13, name: "Lighthouse Buoy" };
  return save;
};
// The zoom ten presses of − from 1 reach: well inside the world view, ~2.6 px a section.
const zoom = 1 / ATLAS_ZOOM.step ** 10, cell = sectionPixels(zoom);
// The old rule, read from main.ts: the tapped section, else the nearest Wayglass within ATLAS_WAYGLASS_REACH sections.
const oldRule = (save) => new Function("save", "ATLAS_WAYGLASS_REACH", `${main.match(/function atlasWayglassNear\(rx, ry\)\{[^\n]*\}/)[0]}; return atlasWayglassNear;`)(save, 1);
const tapSection = (f) => Math.floor(f + 0.5); // main.ts: floor((offset + cell / 2) / cell)

test("a few pixels off a far Wayglass in the world view chose nothing before; now it chooses that Wayglass", () => {
  assert.ok(worldView(zoom) && cell < 3, `world view at ${cell.toFixed(2)} px a section`);
  const save = litSave(), near = oldRule(save);
  for (const [rx, ry] of FAR) for (const [dx, dy] of [[6, 0], [0, -7], [5, 5], [-9, 3]]) {
    const fx = rx + dx / cell, fy = ry + dy / cell;
    assert.equal(near(tapSection(fx), tapSection(fy)), null, `old rule misses ${rx},${ry} by (${dx},${dy}) px`);
    assert.deepEqual(wayglassAtTap(save.checkpoints, [], fx, fy, cell), { rx, ry }, `tap ${dx},${dy} px from ${rx},${ry}`);
  }
});

test("the tap chooses the nearest marker within ATLAS_WAYGLASS_TAP.px, lit or not, and nothing farther", () => {
  const save = litSave(), px = ATLAS_WAYGLASS_TAP.px;
  assert.ok(px >= 12 && px <= 24, "about a fingertip");
  // Just outside the reach: nothing.
  assert.equal(wayglassAtTap(save.checkpoints, [], 1000 + (px + 1) / cell, 0, cell), null);
  // Two lit Wayglasses close together: the nearer one.
  save.checkpoints["-157,-603"] = { rx: -157, ry: -603, x: 16, y: 16, name: "Neighbour" };
  assert.deepEqual(wayglassAtTap(save.checkpoints, [], -157, -601.8, cell), { rx: -157, ry: -601 });
  assert.deepEqual(wayglassAtTap(save.checkpoints, [], -157, -602.6, cell), { rx: -157, ry: -603 });
  // An unlit Wayglass marker nearer than a lit one means the unlit one (its section is shown; travel rules are unchanged).
  assert.deepEqual(wayglassAtTap(save.checkpoints, [{ rx: 1003, ry: 0 }], 1002.6, 0, cell), { rx: 1003, ry: 0 });
  // Bad input is refused.
  assert.equal(wayglassAtTap(save.checkpoints, [], NaN, 0, cell), null);
  assert.equal(wayglassAtTap(save.checkpoints, [], 0, 0, 0), null);
});

test("main.ts snaps world-view taps to the Wayglass and keeps the list off the map's centre after a tap or a drag", () => {
  // The click: in the world view the tapped section is the Wayglass the tap meant.
  assert.match(main, /snap = worldView\(mapView\.zoom\) \? wayglassAtTap\(save\.checkpoints, atlasWayglassSites\(\), fx, fy, cell\) : null,/);
  assert.match(main, /rx = snap \? snap\.rx : mapView\.x \+ Math\.floor\(\(e\.clientX - r\.left - r\.width \/ 2 \+ cell \/ 2\) \/ cell\)/);
  assert.match(main, /function atlasWayglassSites\(\)\{[^\n]*atlasWorldImage\(\)\?\.places[^\n]*p\.kind==="checkpoint"/);
  // The pointerup: a plain tap leaves the choosing to the click; a drag re-reads the centre without picking its Wayglass.
  const drag = main.match(/function finishAtlasDrag\(e\) \{[\s\S]*?\n\}/)[0];
  assert.match(drag, /tapped = !wasPinching && atlasDrag\?\.id === e\.pointerId && !atlasDrag\.moved/);
  assert.match(drag, /if \(!tapped\) showMapDetail\(mapView\.x, mapView\.y, false\);/);
  assert.doesNotMatch(drag, /\n  showMapDetail\(mapView\.x, mapView\.y\);/);
  assert.match(main, /function showMapDetail\(rx, ry, pick = true\)/);
  assert.match(main, /if\(pick&&save\.checkpoints\?\.\[key\]\)\$\("#mapWayglassSelect"\)\.value=key;/);
  // Choosing from the list still centres the Atlas on the Wayglass, however far, and Travel reads the list first.
  assert.match(main, /\$\("#mapWayglassSelect"\)\.onchange=\(\)=>\{[^\n]*mapView\.x=c\.rx;mapView\.y=c\.ry;showMapDetail\(c\.rx,c\.ry\);drawMap\(\)\};/);
  assert.match(main, /function selectedWayglassKey\(\)\{const explicit=\$\("#mapWayglassSelect"\)\?\.value;if\(save\.checkpoints\?\.\[explicit\]\)return explicit;/);
});
