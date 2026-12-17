// Menu phase 3, one control system (2026-12-17): three button tiers, one radius, a bevel, a pressed state, a focus ring and a
// disabled look for every menu control; quiet tabs with a gold rule; aligned action rows. CSS and class hooks only.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
const main = readFileSync(new URL("../src/main.ts", import.meta.url), "utf8");
const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const at = css.indexOf("menus phase 3: one control system");
const block = css.slice(at);
const rule = (selector: string) => { const i = block.indexOf(`${selector} {`); assert.ok(i >= 0, selector); return block.slice(i, block.indexOf("}", i) + 1); };

test("the phase 3 block is the last word in styles.css, with its tokens", () => {
  assert.ok(at > 0 && block.length > 2000);
  for (const token of ["--ctl-r: 5px", "--ctl-line:", "--ctl-bg:", "--ctl-bevel:", "--ctl-gold:", "--ctl-gold-bg:", "--ctl-red:", "--ctl-focus:"]) assert.ok(block.includes(token), token);
});

test("every menu button keeps a tap target of at least 44 px (40 px for the inline +N more chip)", () => {
  assert.match(css, /--tap: max\(44px, calc\(2\.75rem \* var\(--ui-scale, 1\)\)\)/);
  assert.match(css, /dialog\[open\] button \{ min-height: var\(--tap\); min-width: var\(--tap\); \}/);
  assert.doesNotMatch(block, /min-height: (?:[0-3]?\d)px/, "nothing in phase 3 lowers a button under 40 px");
  assert.match(rule(".item-comparison .compare-more"), /min-height: 40px;/, "the chip's hit area is 40 px; only its dashed outline is chip sized");
  assert.match(rule(".item-comparison .compare-more"), /margin-block: -10px;/, "and it does not push its line apart");
  assert.match(block, /\.item-comparison \.compare-more::before \{ content: ""; position: absolute;[^}]*pointer-events: none;/);
});

test("three tiers: quiet secondary by default, gold advance, muted red danger that warms only on press", () => {
  const base = rule("dialog button");
  for (const want of ["border-radius: var(--ctl-r)", "text-transform: uppercase", "letter-spacing: .07em", "font-size: .78rem"]) assert.ok(base.includes(want), want);
  assert.match(block, /dialog button \{ border-color: var\(--ctl-line\); background-color: var\(--ctl-bg\); color: var\(--ctl-ink\); box-shadow: var\(--ctl-bevel\); \}/, "a hairline and a fine bevel");
  assert.match(block, /dialog \.ctl-go \{ border-color: var\(--ctl-gold\); background-color: var\(--ctl-gold-bg\); color: var\(--ctl-gold-ink\);/);
  assert.match(block, /dialog \.ctl-danger, dialog button\.options-danger \{ border-color: var\(--ctl-red\) !important;/);
  assert.match(block, /dialog \.ctl-danger:active:not\(:disabled\), dialog button\.options-danger:active:not\(:disabled\) \{ border-color: #c4574b !important;/, "red warms only under the thumb");
  assert.doesNotMatch(block, /dialog button\s*\{[^}]*background(?:-image)?:\s*(?:linear|radial)-gradient/, "no gradients on controls");
  assert.doesNotMatch(block, /text-shadow|drop-shadow/, "no glows");
});

test("pressed, focus and disabled states; the press eases briefly and not at all under Reduce motion or Safe mode", () => {
  assert.match(block, /dialog button:active:not\(:disabled\) \{ background-color: #161512; box-shadow: inset 0 2px 4px #000000a0; transform: translateY\(1px\); \}/);
  assert.match(block, /dialog button:focus-visible, dialog summary:focus-visible \{ outline: 2px solid var\(--ctl-focus\); outline-offset: 2px; \}/);
  assert.match(block, /dialog button:disabled \{ opacity: \.42;/);
  assert.match(block, /transition: background-color \.08s, border-color \.08s, box-shadow \.08s, transform \.08s;/);
  assert.doesNotMatch(block, /animation/);
  assert.match(block, /body\.reduce-motion dialog button \{ transition: none; \}/, "the setting (and Safe mode, which sets reduce-motion)");
  assert.match(block, /@media \(prefers-reduced-motion: reduce\) \{ dialog button \{ transition: none; \} \}/, "and the device's");
  assert.match(main, /classList\.toggle\("reduce-motion",settings\.reduceMotion\|\|settings\.safeMode\)/);
  assert.match(block, /@media \(hover:hover\) \{ dialog button:not\(:disabled\):hover \{/, "hover only with a mouse");
});

test("tabs: quiet labels on a hairline, the open one with a slim gold rule, the same for Options, Journal, Pack and Arcanum", () => {
  assert.match(block, /\.codex-tabs button, \.options-tabs button, \.pack-tabs button \{ flex: none; border: 0;[^}]*background-color: transparent; box-shadow: none;/);
  assert.match(block, /\.codex-tabs button\[aria-current\], \.codex-tabs button\[aria-selected="true"\], \.options-tabs button\[aria-selected="true"\] \{ border: 0; color: var\(--ctl-gold-ink\);[^}]*box-shadow: inset 0 -2px 0 #d4b062; \}/);
  assert.match(block, /\.codex-tabs, \.options-tabs \{ gap: 2px; border-bottom: 1px solid/);
});

test("the close X is the same quiet control, still 44 px and pinned", () => {
  const x = rule("dialog > .close, .hunter-chat-head .close");
  for (const want of ["border: 1px solid var(--ctl-line)", "border-radius: var(--ctl-r)", "background-color: var(--ctl-bg)"]) assert.ok(x.includes(want), want);
  assert.match(css, /dialog > \.close, \.hunter-chat-head \.close \{ position: sticky;[^}]*width: var\(--tap\); height: var\(--tap\);/);
  for (const id of ["close", "optionsClose", "journalClose", "mapClose", "creatureViewerClose"]) assert.match(html, new RegExp(`<button id="${id}" class="close"`), id);
});

test("tier hooks: Resume, Equip, Buy, an object's actions, Strengthen, Continue and Travel advance; Salvage is danger", () => {
  assert.match(main, /function ctl\(b, tier\) \{ b\.classList\.add\(`ctl-\$\{tier\}`\); return b; \}/);
  assert.match(html, /<button id="resume" class="ctl-go">Resume<\/button>/);
  assert.match(html, /<button id="mapTravel" type="button" class="ctl-go">/);
  const gear = main.slice(main.indexOf('row.append( // menu phase 3: Salvage (danger)'), main.indexOf('body.append(row);', main.indexOf('row.append( // menu phase 3: Salvage (danger)')));
  assert.ok(gear.indexOf('uiButton("Salvage"') < gear.indexOf('uiButton("To sling"') && gear.indexOf('uiButton("To sling"') < gear.indexOf('uiButton("Equip"'), "Salvage · To sling · Equip, Equip at the thumb's edge");
  assert.match(gear, /\}\), "danger"\),/); assert.match(gear, /\}\), "go"\)\),/); // menus phase 5: Equip in one fixed width (fixedWidth)
  assert.match(main, /ctl\(uiButton\("Buy 1", \(\) => buy\(1\)\), "go"\)/);
  assert.match(main, /ctl\(uiButton\("Buy", \(\) => \{/);
  assert.match(main, /body\.append\(ctl\( \/\/ menu phase 3: an object's actions advance; Resume stays quiet/);
  assert.match(main, /ctl\(uiButton\(upgradeLabel\(cost\),/);
  assert.match(main, /ctl\(uiButton\(meta\.slot===active\?"Continue":"Continue here"/);
  assert.match(main, /go\.disabled = !n; ctl\(go, "danger"\);/, "Salvage selected");
});

test("action rows sit at the card's right edge; one button rides beside its text when it fits", () => {
  assert.match(block, /\.item:has\(> button:not\(\[class\*="portrait"\]\):only-of-type\) > :not\(button\):first-child \{ flex-basis: 12rem; \}/);
  assert.match(block, /\.item:has\(> button\) > \.item-comparison \{ align-items: center;[^}]*border-bottom: 1px solid/, "a hairline between the stats and the controls");
  assert.match(main, /row\.className = "item shop-offer";/); assert.match(block, /\.shop-offer > \.item-comparison \{ order: 1;/, "a shop card's Buy sits beside the item's name");
});
