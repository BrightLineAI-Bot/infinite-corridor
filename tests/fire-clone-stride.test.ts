// The Fire Lord's flame clones read the hero's static vertex buffer (uv, layer) with the hero's own stride, never a literal.
// Release 1331 widened that buffer to 7 floats a vertex (the Ascetic's bind positions); the clones still read 16 bytes and their
// painted detail turned to noise (caught by the release review before publishing).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { HERO_STATIC_FLOATS } from '../src/close-view-hero-gl.ts';

test('flame clones bind the hero static buffer at HERO_STATIC_FLOATS * 4 bytes, with uv at 0 and layer at 8', () => {
  const src = readFileSync(new URL('../src/fire-clone-hero.ts', import.meta.url), 'utf8');
  const line = src.split('\n').find((l) => l.includes('gl.bindBuffer(gl.ARRAY_BUFFER, hero.static)')) || '';
  assert.match(line, /\['a_uv', 2, 0\], \['a_layer', 1, 8\]/, 'uv then layer');
  assert.match(line, /vertexAttribPointer\(k, z, gl\.FLOAT, false, HERO_STATIC_FLOATS \* 4, o\)/, 'the stride follows the hero layout');
  assert.doesNotMatch(line, /false, 16, o/, 'no literal stride');
  assert.ok(HERO_STATIC_FLOATS >= 4);
  const hero = readFileSync(new URL('../src/close-view-hero-gl.ts', import.meta.url), 'utf8');
  assert.match(hero, /attr\('a_uv',2,F\*4,0\);attr\('a_layer',1,F\*4,8\)/, 'the hero writes uv at 0 and layer at 8 with the same stride');
});
