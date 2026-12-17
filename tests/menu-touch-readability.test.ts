// Menu phase 1, touch and readability (2026-12-17): the menus' touch targets, close button, tab rows, banner placement,
// hover and font plan. CSS and small markup only; no gameplay or save change.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
const main = readFileSync(new URL("../src/main.ts", import.meta.url), "utf8");
const phase = css.slice(css.indexOf("/* Menu phase 1, touch and readability"));
const fn = (name: string) => { const at = main.indexOf(`function ${name}(`); assert.ok(at >= 0, name); return main.slice(at, main.indexOf("\n}", at) + 2); };

test("every menu button, tab and disclosure row is at least 44 px and grows with Text scale and Interface scale", () => {
  assert.ok(phase.length > 200, "the phase 1 block is in styles.css");
  assert.match(phase, /--tap:\s*max\(44px,\s*calc\(2\.75rem \* var\(--ui-scale, 1\)\)\)/, "44 px floor; rem follows Text scale, --ui-scale follows Interface scale");
  assert.match(main, /style\.setProperty\("--ui-scale",String\(settings\.uiScale\)\)/, "main.ts still publishes the Interface scale");
  assert.match(main, /style\.fontSize=`\$\{16\*settings\.textScale\}px`/, "and the Text scale as the root font size");
  assert.match(phase, /dialog\[open\] button \{ min-height: var\(--tap\); min-width: var\(--tap\); \}/);
  assert.match(phase, /\.codex-tabs button, \.options-tabs button \{ min-height: var\(--tap\); \}/);
  assert.match(phase, /dialog summary \{ min-height: var\(--tap\);/);
  assert.match(phase, /dialog\[open\] select \{ min-height: var\(--tap\); \}/);
  assert.match(phase, /dialog button \{ font-family: var\(--font-ui\);[^}]*font-size: \.875rem;/, "buttons scale with text (rem), not the browser's fixed 13.3 px");
});

test("action buttons sit on their own row, 8 px apart", () => {
  // menu phase 3: the row is a wrapping flex line at the card's right edge (gap 6 px 8 px) instead of margins on each button
  assert.match(phase, /\.item:has\(> button:not\(\[class\*="portrait"\]\)\) \{ display: flex; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: 6px 8px; \}/);
  assert.match(phase, /\.item:has\(> button:not\(\[class\*="portrait"\]\)\) > :not\(button\) \{ flex: 1 1 100%;/, "the text takes its own line");
  assert.match(phase, /\.item > button:not\(\[class\*="portrait"\]\) \{ margin: 0; flex: none; \}/);
  assert.match(phase, /#panelBody > button, \.arcana-card > button \{ margin: 0 8px 8px 0; \}/);
  assert.match(phase, /\.slot-actions \{ gap: 8px; justify-content: flex-end; \}/);
});

test("one close button: a 44 px X pinned to the panel's top right, in the controls' quiet look (menu phase 3)", () => {
  const rule = phase.match(/dialog > \.close, \.hunter-chat-head \.close \{([^}]*)\}/)?.[1] || "";
  for (const want of ["position: sticky", "float: right", "width: var(--tap)", "height: var(--tap)"]) assert.ok(rule.includes(want), want);
  const look = [...phase.matchAll(/dialog > \.close, \.hunter-chat-head \.close \{([^}]*)\}/g)].map((m) => m[1]).join(";");
  for (const want of ["border: 1px solid var(--ctl-line)", "border-radius: var(--ctl-r)", "background-color: var(--ctl-bg)"]) assert.ok(look.includes(want), want);
  assert.doesNotMatch(look, /#e0574f|#3a1412|#ff6a5e/, "no longer the loud red block");
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  for (const id of ["close", "optionsClose", "journalClose", "mapClose", "creatureViewerClose"]) assert.match(html, new RegExp(`<button id="${id}" class="close"`), id);
  assert.match(readFileSync(new URL("../src/hunter-chat.ts", import.meta.url), "utf8"), /btn\("✕", \(\) => dlg\.close\(\), "close"\)/, "the spider's talk keeps its close");
});

test("tab rows: Options, the Journal, the Pack and the Arcanum scroll sideways with a fade and the open tab in view", () => {
  // menu phase 3 (Tim: "For Corridor Options I like the horizontally scrolling bar. Keep it."): Options is one row again
  assert.match(phase, /#journalBody > \.codex-tabs, \.pack-tabs, #optionsTabs \{ flex-wrap: nowrap; overflow-x: auto;/);
  assert.doesNotMatch(phase, /#optionsTabs \{ flex-wrap: wrap;/);
  assert.doesNotMatch(css, /\.options-tabs\{margin-right:25px\}/, "no clipped Options row");
  assert.match(phase, /\.codex-tabs\.arc-subtabs \{ margin-top: \.2rem; flex-wrap: nowrap; overflow-x: auto;/, "the Arcanum's sub-tabs too");
  assert.match(phase, /\.pack-tabs button \{ flex: 1 0 auto; overflow: visible; text-overflow: clip;/, "Pack labels are never cut");
  // the fade is a pinned shadow over the edge that has more, not a mask (a mask let the page show through the sticky bar)
  assert.doesNotMatch(phase, /mask-image/);
  assert.match(phase, /\.arc-subtabs\)::before, :is\([^)]*\)::after \{ content: ""; position: sticky;/);
  assert.match(phase, /\.more-left::before, :is\([^)]*\)\.more-right::after \{ opacity: 1; \}/);
  assert.match(main, /out\.append\(nav\);tabRowHints\(nav\);/, "the Journal's row");
  assert.match(fn("packTabBar"), /tabRowHints\(bar\);/, "the Pack's row");
  assert.match(fn("renderOptions"), /tabs\.append\(b\)\}tabRowHints\(tabs\);/, "Options' row");
  assert.match(main, /body\.append\(tabs,h,sub\);tabRowHints\(tabs\);/, "the Arcanum's row (menus phase 4: under the header, then the page's title)");
  const hints = fn("tabRowHints");
  assert.match(hints, /if \(!row\.tabHints\) \{ row\.tabHints = true; row\.addEventListener\("scroll", sync, \{ passive: true \}\); \}/, "one listener per row (Options keeps its row across renders)");
  assert.match(hints, /requestAnimationFrame\(/, "measured after layout, never in the game loop");
});

test("tabRowHints marks the sides that have more and centres the open tab", () => {
  const make = new Function("requestAnimationFrame", `${fn("tabRowHints")}; return tabRowHints;`);
  const frames: Array<() => void> = [];
  const tabRowHints = make((f: () => void) => frames.push(f));
  const classes = new Set<string>(); let onScroll: (() => void) | null = null;
  const cur = { offsetLeft: 600, offsetWidth: 100 };
  const row: any = { scrollWidth: 1200, clientWidth: 300, scrollLeft: 0, classList: { toggle: (c: string, on: boolean) => on ? classes.add(c) : classes.delete(c) }, addEventListener: (_: string, f: () => void) => { onScroll = f; }, querySelector: () => cur };
  tabRowHints(row); frames.shift()!();
  assert.equal(row.scrollLeft, 500, "the open tab is centred");
  assert.ok(classes.has("more-left") && classes.has("more-right"));
  row.scrollLeft = 900; onScroll!(); assert.ok(classes.has("more-left") && !classes.has("more-right"), "at the end: fade on the left only");
  row.scrollLeft = 0; onScroll!(); assert.ok(!classes.has("more-left") && classes.has("more-right"), "at the start: fade on the right only");
  // menu phase 3: a second render of the same row binds no second listener, and an open tab already in view stays put
  let bound = 0; row.addEventListener = () => { bound++; }; cur.offsetLeft = 50; row.scrollLeft = 0;
  tabRowHints(row); frames.shift()!(); assert.equal(bound, 0, "no second scroll listener"); assert.equal(row.scrollLeft, 0, "an open tab in view is not moved");
});

test("an event banner sits below the expanded HUD instead of over its buttons", () => {
  const place = fn("placeEventBanner");
  assert.match(fn("showEventBanner"), /banner\.className = kind;\s*placeEventBanner\(\);/);
  assert.match(fn("setHudExpanded"), /placeEventBanner\(\);/);
  const make = new Function("document", `${place}; return placeEventBanner;`);
  const banner: any = { style: { top: "" } }, hud: any = { classList: { contains: () => true }, getBoundingClientRect: () => ({ bottom: 288.4 }) };
  const placeEventBanner = make({ getElementById: (id: string) => (id === "eventBanner" ? banner : hud) });
  placeEventBanner(); assert.equal(banner.style.top, "296px", "8 px under the HUD");
  hud.classList.contains = () => false; placeEventBanner(); assert.equal(banner.style.top, "", "collapsed: back to its own place");
});

test("hover glows only with a mouse; a tapped tab keeps no glow", () => {
  assert.doesNotMatch(css, /\.codex-tabs button:focus,\.codex-tabs button:hover/);
  assert.match(css, /@media \(hover:hover\)\{\.codex-tabs button:hover\{/);
  assert.match(css, /@media \(hover:hover\)\{\.creature-portrait-button:hover\{/);
  for (const m of css.matchAll(/([^{}]*):hover[^{]*\{/g)) {
    if (m[0].includes("@media")) continue; // the query itself
    const before = css.slice(0, m.index); const open = before.lastIndexOf("@media (hover:hover)");
    assert.ok(open >= 0 && before.slice(open).split("{").length - before.slice(open).split("}").length >= 1, `hover rule inside @media (hover:hover): ${m[0].trim().slice(0, 60)}`);
  }
});

test("one font plan: serif titles and names, one UI face for buttons and tabs, the monospace body kept", () => {
  assert.match(css, /:root \{\s*color-scheme: dark;\s*font:\s*14px ui-monospace,\s*monospace;/, "body face unchanged");
  assert.match(phase, /--font-ui: system-ui,/); assert.match(phase, /--font-title: serif;/);
  assert.match(phase, /dialog h2 \{ font-family: var\(--font-title\);/);
  assert.match(phase, /\.codex-card h3 \{ font-family: var\(--font-title\); \}/);
});

test("panels keep one height across their tabs; the pause menu stays hidden in the Proving Ground", () => {
  assert.match(phase, /#journal\[open\], #optionsPanel\[open\], #panel\[open\]:has\(\.pack-tabs\) \{ height: min\(/);
  assert.match(readFileSync(new URL("../src/proving-ground.ts", import.meta.url), "utf8"), /document\.querySelectorAll\("#hud, dialog, #eventBanner, \.story-scene"\)\.forEach\(element=>element\.hidden=true\)/);
  const phases12 = phase.slice(0, phase.indexOf("menus phase 3: one control system"));
  assert.doesNotMatch(phases12, /animation|transition/, "phases 1 and 2: nothing new moves (Reduce motion and Safe mode untouched)");
});
