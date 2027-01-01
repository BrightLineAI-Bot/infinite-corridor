// The Atlas's first layer defaults to the colour mosaic (Tim, 2027-01-01: the tattoo, between the colourful map and the star
// mural, was too jarring). The tattoo is an Options setting, per device and off by default; the Ink button is gone.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DEFAULT_SETTINGS, normalizeSettings } from '../src/persistence.ts';
import { tierLook } from '../src/atlas-view.ts';

const MAIN = readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8'), HTML = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

test('the first layer is the colour mosaic by default; the tattoo is an Options setting, per device, off unless turned on', () => {
  assert.equal(tierLook(0), 'mosaic');
  assert.equal(DEFAULT_SETTINGS.atlasTattoo, false); assert.equal(normalizeSettings({}).atlasTattoo, false);
  assert.equal(normalizeSettings({ atlasTattoo: true }).atlasTattoo, true); assert.equal(normalizeSettings({ atlasTattoo: 'yes' }).atlasTattoo, false, 'only a real true');
  // the overview draws the tattoo only on the first layer and only with the setting on
  assert.match(MAIN, /const atlasTattoo=\(\)=>!!atlasMural&&atlasLook\(\)==="mosaic"&&settings\.atlasTattoo===true;/);
  // the Options row, in Accessibility, a plain per-device toggle
  assert.match(MAIN, /if\(category==="Accessibility"\)grid\.append\(settingRow\("Atlas tattoo style",toggleSetting\("atlasTattoo"\),"Off by default: /);
});

test('no Ink button on the Atlas toolbar, and the old Ink key is no longer read', () => {
  assert.doesNotMatch(HTML, /id="mapInk"/); assert.doesNotMatch(MAIN, /mapInk|ATLAS_INK_KEY|atlasInk/);
  assert.match(HTML, /<div id="mapPageBar" class="map-pagebar" role="group" aria-label="Atlas pages">/, 'the page bar is still there');
});
