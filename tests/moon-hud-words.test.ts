// The Moon Phase's words on the HUD (Tim, 2026-12-23: "Moon Phase [words] are also kind of crowding the HUD. Maybe they should
// just be positioned below the bar"). Its meter leaves the right end of the message line for #weaponMeter under the HUD box, and
// its one callout (the perfect release) goes to the message line at most once every MOONBEAM_HUD.perfectEveryMs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MOONBEAM, MOONBEAM_HUD, moonbeamPress, tickMoonbeam } from '../src/moonbeam.ts';

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

test('the Moon Phase meter sits under the HUD bar, not over the message line', () => {
  const html = read('index.html'), main = read('src/main.ts'), css = read('styles.css');
  const vp = html.match(/<div id="messageViewport"[^>]*>([\s\S]*?)<\/div>/);
  assert.ok(vp, 'the message line'); assert.doesNotMatch(vp[1], /weaponMeter/, 'the meter is not inside the message line');
  assert.match(html, /<div id="messageViewport"[\s\S]*?<\/div>\s*<span id="weaponMeter" class="weapon-meter off" aria-hidden="true"><\/span>/, 'a child of the HUD box, after the line');
  const hud = html.slice(html.indexOf('<section id="hud">'), html.indexOf('</section>', html.indexOf('<section id="hud">')));
  assert.ok(hud.includes('id="weaponMeter"'), 'inside #hud, so it hides with it (Proving Ground, closed viewport)');
  // main.ts writes the Moon Phase's words to the meter, never to #fistStatus (the old place, over the line's right end)
  assert.match(main, /else if \(moon\) \{ hudSet\(mt,"text",\(moon\.form === "great" \? `Moonbeam · \$\{Math\.round\(moon\.uses \/ moon\.usesMax \* 100\)\}%`[\s\S]*?: `Moon Phase · \$\{Math\.floor\(moon\.gauge\)\}%`\)/); // 2026-12-28: the great form reads its hits left as a percentage
  assert.doesNotMatch(main, /hudSet\(el,"text",\(moon\.form/, 'not the old status row');
  assert.doesNotMatch(main, /hudSet\(el,"class:moonbeam"/, 'the old row no longer carries the meter');
  assert.match(main, /mt = hudEl\("#weaponMeter"\)/);
  assert.match(main, /if \(moon \|\| bow \|\| cmp \|\| tb \|\| rs\) \{ hudSet\(el,"class:off",true\);/, 'the message line is left whole while a meter shows');
  // below the box, right of the expand tab (34 px at left -1), and never animated
  const rule = css.match(/\.weapon-meter\{([^}]*)\}/); assert.ok(rule, 'the meter rule');
  assert.match(rule[1], /position:absolute/); assert.match(rule[1], /top:calc\(100% \+ \d+px\)/); assert.match(rule[1], /left:3[5-9]px/);
  assert.match(rule[1], /font-size:max\(10\.5px,[.\d]+rem\)/, 'Text scale grows it');
  assert.doesNotMatch(rule[1], /animation|transition/, 'nothing for Reduce motion to stop');
  assert.match(css, /\.weapon-meter\.off\{display:none\}/);
  assert.doesNotMatch(css, /#fistStatus\.moonbeam/, 'the old placement is gone');
  // Close View: below its compass ribbon (safe top + 84 px, 18 px tall), and the now-playing pill steps below the meter
  const ribbon = css.match(/\.compass-ribbon \{[^}]*top: calc\(env\(safe-area-inset-top\) \+ (\d+)px\);[^}]*height: (\d+)px;/); assert.ok(ribbon, 'the ribbon rule');
  const under = css.match(/\.weapon-meter\.under-ribbon\{top:max\(calc\(100% \+ \d+px\),(\d+)px\)\}/); assert.ok(under, 'the Close View placement');
  assert.ok(Number(under[1]) + 6 - 1 >= Number(ribbon[1]) + Number(ribbon[2]), 'clear of the ribbon (the HUD box starts 6 px down, inside a 1 px border)');
  assert.match(main, /hudSet\(mt,"class:under-ribbon",!compassRibbon\.el\.hidden\)/);
  assert.match(main, /bottom\(ribbon\), bottom\(\$\("#weaponMeter"\)\)/, 'the now-playing pill sits below the meter');
});

// Moon Phase on its own arena (moonbeam.ts is a leaf: Game supplies hooks), as tests/charge-ring.test.ts.
function moon() {
  const g: any = { save: { equipment: { primary: { id: MOONBEAM.key, awakened: null } }, activeWeaponSlot: 'primary', moonbeam: { v: 1, gauge: 0, uses: 0, daggers: 0 } },
    player: { x: 0, y: 0, hp: 100, stamina: 100 }, enemies: [], area: 'test', map: { levelId: 'root' }, time: 0, dealt: 0, message: '',
    moonbeamPower: () => 100, moonbeamReach: (n: number) => n, moonbeamCooldownScale: () => 1, moonbeamAim: (d: any) => d || { x: 1, y: 0 }, moonbeamChargeScale: () => 1, moonbeamRephraseOn: () => false,
    moonbeamOpen: () => true, moonbeamMove() { return true; }, moonbeamDrag() {}, moonbeamBlow(e: any, n: number) { const a = Math.min(e.hp, n); e.hp -= a; this.dealt += a; return a; }, moonbeamVisual() {}, chargedRelease: () => 1, areaId: () => 'one' };
  g.enemies.push({ id: 'e0', x: 1.5, y: 0, hp: 1e9 }); return g;
}
const run = (g: any, seconds: number, held: boolean) => { for (let left = seconds; left > 1e-9;) { const step = Math.min(.01, left); left -= step; g.time += step * 1000; tickMoonbeam(g, step, g.time, { held: () => held }); } };
// One perfect full release, then the move plays out; returns what the message line was set to.
function perfect(g: any) { g.message = ''; const before = g.dealt; assert.equal(moonbeamPress(g, g.time, { x: 1, y: 0 }, 'attack'), true); run(g, MOONBEAM.hold.grace + MOONBEAM.hold.full + .08, true); run(g, .01, false); run(g, 2.2, false); return { line: g.message, dealt: g.dealt - before }; }

test('the perfect release callout goes to the message line, throttled; the bonus never is', () => {
  assert.ok(MOONBEAM_HUD.perfectEveryMs >= 2000 && MOONBEAM_HUD.perfectEveryMs <= 8000, 'a few seconds');
  const g = moon(), a = perfect(g), b = perfect(g);
  assert.match(a.line, /^Moon Phase: A perfect release!/, 'the first goes to the line (game.message: the standard place)');
  assert.equal(b.line, '', 'a second perfect release inside the window does not restart the line');
  assert.ok(a.dealt > 0 && Math.abs(b.dealt - a.dealt) < 1e-6 * a.dealt, `the second still strikes with the bonus (${a.dealt} vs ${b.dealt})`);
  run(g, MOONBEAM_HUD.perfectEveryMs / 1000, false);
  assert.match(perfect(g).line, /A perfect release!/, 'after the window it shows again');
  // presentation only: the throttle's time is not part of the saved runtime
  assert.equal(JSON.stringify(g.save).includes('perfectSaidAt'), false);
});
