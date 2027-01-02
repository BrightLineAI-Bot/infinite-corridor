// The Atlas's first layer is the colour mosaic (Tim, 2027-01-01: the tattoo, between the colourful map and the star mural, was too
// jarring). The tattoo was an Options setting; since 2027-01-02 it lives only in the Cleaving Manual. The Ink button is gone.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DEFAULT_SETTINGS, normalizeSettings } from '../src/persistence.ts';
import { tierLook } from '../src/atlas-view.ts';

const MAIN = readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8'), HTML = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

test('the first layer is always the colour mosaic; the tattoo is the Cleaving Manual\'s alone, and the old setting is kept harmless', () => {
  assert.equal(tierLook(0), 'mosaic');
  assert.equal(DEFAULT_SETTINGS.atlasTattoo, false); assert.equal(normalizeSettings({}).atlasTattoo, false);
  assert.equal(normalizeSettings({ atlasTattoo: true }).atlasTattoo, true); assert.equal(normalizeSettings({ atlasTattoo: 'yes' }).atlasTattoo, false, 'only a real true');
  // the Cleaving Manual (Tim, 2027-01-02): the Atlas never draws the tattoo now, and the Options row is gone; the stored setting
  // is still normalised (above) and ignored
  assert.match(MAIN, /const atlasTattoo=\(\)=>false;/);
  assert.doesNotMatch(MAIN, /settingRow\("Atlas tattoo style"/);
});

test('no Ink button on the Atlas toolbar, and the old Ink key is no longer read', () => {
  assert.doesNotMatch(HTML, /id="mapInk"/); assert.doesNotMatch(MAIN, /mapInk|ATLAS_INK_KEY|atlasInk/);
  assert.match(HTML, /<div id="mapPageBar" class="map-pagebar" role="group" aria-label="Atlas pages">/, 'the page bar is still there');
});
