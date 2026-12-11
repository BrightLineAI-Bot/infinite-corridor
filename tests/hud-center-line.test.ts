// 2026-12-11 (Tim): Act moved to the left row and slot C took its circle in the action cluster. C, Jump and Dodge share one
// horizontal centre line (Jump's), C keeps Act's old circle size, and D keeps its place under C. Read from styles.css's last
// rule for each button (the cascade's winner at equal specificity), in --button units.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../styles.css', import.meta.url), 'utf8');
const last = (sel: string, prop: string) => {
  const esc = sel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), re = new RegExp(`${esc} \\{[^}]*?(?:^|[ ;{])${prop}: calc\\(var\\(--button\\) \\* (-?[\\d.]+)\\)`, 'g');
  let m, v = null; while ((m = re.exec(css))) v = Number(m[1]); assert.ok(v !== null, `${sel} ${prop}`); return v as number;
};

test('C, Jump and Dodge share Jump\'s horizontal centre line; C is round; D keeps its place', () => {
  const centre = (k: string) => last(`.action-diamond button.core.${k}`, 'top') + last(`.action-diamond button.core.${k}`, 'height') / 2;
  const jump = centre('jump');
  assert.ok(Math.abs(centre('spell-b') - jump) < 1e-9, 'C level with Jump');
  assert.ok(Math.abs(centre('dodge') - jump) < 1e-9, 'Dodge level with Jump');
  assert.equal(last('.action-diamond button.core.spell-b', 'width'), last('.action-diamond button.core.spell-b', 'height'), 'C is a circle');
  assert.equal(last('.action-diamond button.core.spell-b', 'width'), .85, 'C keeps Act\'s old size');
  assert.doesNotMatch(css, /\.action-diamond button\.core\.spell-c \{/, 'D is not moved');
  assert.match(css, /\.action-diamond \.spell-c \{ left: 0; top: calc\(var\(--button\) \* 2\.52\); \}/, 'D keeps its place');
});

test('Act leads the left row in both HUDs; C sits in the cluster', () => {
  for (const file of ['../index.html', '../proving-ground/index.html']) {
    const html = readFileSync(new URL(file, import.meta.url), 'utf8');
    const left = html.slice(html.indexOf('class="left-controls'), html.indexOf('class="action-diamond')), diamond = html.slice(html.indexOf('class="action-diamond'));
    assert.match(left, /class="act-slot buttons"><button class="act" data-action="interact">[\s\S]*data-slot="A"[\s\S]*data-slot="B"/, file);
    assert.doesNotMatch(left, /data-slot="C"/, file);
    assert.match(diamond.slice(0, diamond.indexOf('</div>')), /class="core spell spell-b" data-action="spell2" data-slot="C"/, file);
    assert.doesNotMatch(diamond.slice(0, diamond.indexOf('</div>')), /data-action="interact"/, file);
  }
});
