// Menus tighten (Tim, 2026-12-18, on his phone after 1314): Arcanum → Spells' slots as one compact row each with one ⋯ for the
// rarely used tools; drag a slot onto another (or tap two letters) to swap them; a "Skills" heading over the Aperture disciplines
// as the spells have theirs; "Set in A" in a row of its own; Pack → Forge's limit as a wrapping note, not a button that ran off
// the panel. Presentation only: a swap is one setSlot call (spell-slots.ts), the same path as "Set in A"; no save change.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { SLOT_DRAG, slotSwapPlan, slotDropIndex } from "../src/atlas-view.ts";
import { ensureSlots, setSlot, togglePreset, SLOTS, SLOT_ORDER, slotLabel, CASTABLES, activePairing, PAIRINGS, pairKey } from "../src/spell-slots.ts";
import { BRANCH_IDS, BRANCHES, learnRank } from "../src/constellation.ts";
import { SPELLS, APERTURE_SKILLS } from "../src/items.ts";
import { freshSave, migrateSave } from "../src/types.ts";
import { mainSource } from "./main-source.ts";

const read = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
const main = mainSource(), arcanum = read("../src/menu-arcanum.ts"), css = read("../styles.css");
const tighten = css.slice(css.indexOf("menus tighten (2026-12-18)"));
const fn = (src: string, name: string) => { const i = src.indexOf(`function ${name}(`); assert.ok(i >= 0, name); const m = /\n(?:export )?(?:function|const|let) /.exec(src.slice(i + 1)); return src.slice(i, m ? i + 1 + m.index : undefined); };

// A journey with every discipline learned and four slots filled (A Force Channel, B Cripple-free spells, C, D), both presets.
function journey() {
  const s: any = freshSave(); s.seed = "TIGHTEN"; s.level = 41; s.perception.aperture = 9000; s.constellation.bonus = 40; s.futureField = { keep: 1 };
  for (const bid of BRANCH_IDS) for (let i = 0; i < 3; i++) learnRank(s, bid);
  ensureSlots(s);
  assert.equal(setSlot(s, "d", "skill:force-channel").ok, true); assert.equal(setSlot(s, "a", "spell:ember-ring").ok, true);
  assert.equal(setSlot(s, "b", "skill:ember-form").ok, true); assert.equal(setSlot(s, "c", "spell:cinder-dart").ok, true);
  return s;
}
const swap = (s: any, from: string, to: string) => { let r: any = null; for (const [q, key] of slotSwapPlan(ensureSlots(s), from, to)) { r = setSlot(s, q, key); if (r.ok) break; } return r; };

test("slotSwapPlan: one setSlot call swaps a pair; an empty slot is a move; nothing to move is no call", () => {
  const slots = { a: "spell:ember-ring", b: "skill:ember-form", c: null, d: "build" };
  assert.deepEqual(slotSwapPlan(slots, "a", "b"), [["a", "skill:ember-form"], ["b", "spell:ember-ring"]]);
  assert.deepEqual(slotSwapPlan(slots, "a", "c"), [["c", "spell:ember-ring"]], "into an empty slot: the key moves there");
  assert.deepEqual(slotSwapPlan(slots, "c", "d"), [["c", "build"]], "from an empty slot: the other key moves into it");
  assert.deepEqual(slotSwapPlan(slots, "a", "a"), [], "onto itself");
  assert.deepEqual(slotSwapPlan({ a: null, b: null, c: null, d: null }, "a", "b"), [], "both empty");
  assert.deepEqual(slotSwapPlan(slots, "a", "z"), [], "an unknown slot");
  assert.deepEqual(slotSwapPlan(null, "a", "b"), []);
});

test("a swap through setSlot: the two trade places, the preset follows, nothing else moves", () => {
  for (const from of SLOTS) for (const to of SLOTS) {
    if (from === to) continue;
    const s = journey(), before = { ...s.magicSkills.slots }, other = JSON.stringify(s.magicSkills.presets[1]);
    const r = swap(s, from, to); assert.equal(r.ok, true, `${from}→${to}`);
    const after = s.magicSkills.slots;
    assert.equal(after[from], before[to]); assert.equal(after[to], before[from]);
    for (const q of SLOTS) if (q !== from && q !== to) assert.equal(after[q], before[q], `slot ${q} untouched`);
    const p = s.magicSkills.presets[s.magicSkills.preset]; for (const q of SLOTS) assert.equal(p[q], after[q], "the active preset holds the swap");
    assert.equal(JSON.stringify(s.magicSkills.presets[1]), other, "the other preset is untouched");
    assert.deepEqual(swap(s, from, to) && { ...s.magicSkills.slots }, before, "swapping back restores it");
  }
});

test("a swap moves into an empty slot, swaps a tool, keeps the Pairing rule and stays a schema-14 save", () => {
  const s = journey(); setSlot(s, "c", null);
  assert.equal(swap(s, "a", "c").ok, true); assert.equal(s.magicSkills.slots.c, "spell:ember-ring"); assert.equal(s.magicSkills.slots.a, null);
  assert.equal(swap(s, "d", "c").ok, true); assert.equal(s.magicSkills.slots.d, "spell:ember-ring"); assert.equal(s.magicSkills.slots.c, "skill:force-channel");
  setSlot(s, "a", "lantern"); assert.equal(swap(s, "a", "b").ok, true); assert.equal(s.magicSkills.slots.b, "lantern"); assert.equal(s.magicSkills.slots.a, "skill:ember-form");
  // the Pairing is the attributes of B and C (save keys a and b), so a swap that changes them changes it, as "Set in" does
  const t = journey(); swap(t, "a", "c");
  const k = pairKey(CASTABLES["spell:cinder-dart"].attr, CASTABLES["skill:ember-form"].attr);
  assert.equal(activePairing(t)?.key, PAIRINGS[k] ? k : undefined, "the Pairing now reads the swapped-in B");
  // the second preset swaps on its own once it is the active one
  togglePreset(t); const b2 = { ...t.magicSkills.slots }; swap(t, "a", "b"); assert.equal(t.magicSkills.slots.a, b2.b ?? null);
  const m = migrateSave(JSON.parse(JSON.stringify(s)));
  assert.equal(m.version, 14); assert.deepEqual(m.futureField, { keep: 1 }, "unknown fields kept");
  assert.deepEqual(m.magicSkills.slots, s.magicSkills.slots, "the swap survives a reload exactly");
});

test("slotDropIndex: the row under the finger, the nearest row just past the ends, and none farther out", () => {
  const spans: [number, number][] = [[100, 144], [146, 190], [192, 236], [238, 282]];
  assert.equal(slotDropIndex(spans, 120), 0); assert.equal(slotDropIndex(spans, 200), 2); assert.equal(slotDropIndex(spans, 282), 3);
  assert.equal(slotDropIndex(spans, 145), 0, "the 2 px between rows: the nearer");
  assert.equal(slotDropIndex(spans, 80), 0); assert.equal(slotDropIndex(spans, 300), 3);
  assert.equal(slotDropIndex(spans, 40), -1); assert.equal(slotDropIndex(spans, 400), -1); assert.equal(slotDropIndex([], 10), -1);
  assert.ok(Object.isFrozen(SLOT_DRAG) && SLOT_DRAG.longPressMs >= 300 && SLOT_DRAG.slopPx > 0 && SLOT_DRAG.slopPx <= 12);
});

test("the slot rows: one compact row each, the tools behind ⋯, the letter a handle; a swap is setSlot's path", () => {
  const sky = fn(arcanum, "openSkills");
  assert.match(sky, /el\('div','arc-slot-list'\)/);
  assert.match(sky, /grip=el\('button','slot-grip'\)/); assert.match(sky, /uiButton\('⋯',/); assert.match(sky, /more\.setAttribute\('aria-expanded'/);
  assert.match(sky, /if\(open\)\{const tools=el\('div','arc-slot-tools'\);/, "Build, Item, the Lantern, the Robot and Clear only under an open ⋯");
  assert.match(sky, /for\(const tool of \['build','item','lantern',\.\.\.FRAME_TOOLS\]\)/);
  assert.match(sky, /Pairing: \$\{pr\.name\}/, "the Pairing line stays");
  assert.match(sky, /slotDrag\(list\)/);
  const swapNow = fn(arcanum, "slotSwapNow");
  assert.match(swapNow, /slotSwapPlan\(ensureSlots\(save\),from,to\)/); assert.match(swapNow, /r=setSlot\(save,q,key\)/);
  assert.match(swapNow, /persist\(\)/); assert.match(swapNow, /menuSound\('confirm'\)/);
  const drag = fn(arcanum, "slotDrag");
  for (const ev of ["pointerdown", "pointermove", "pointerup", "pointercancel"]) assert.ok(drag.includes(`list.addEventListener('${ev}'`), ev);
  assert.match(drag, /setTimeout\(start,SLOT_DRAG\.longPressMs\)/, "the row drags after a long press");
  assert.match(drag, /if\(!d\.handle\)return end\(\)/, "moving first on the row is a scroll: the press ends");
  assert.match(drag, /addEventListener\('touchmove',\(e\)=>\{if\(d\?\.on&&e\.cancelable\)e\.preventDefault\(\)\},\{passive:false\}\)/);
  assert.ok(!/requestAnimationFrame|setInterval|document\.addEventListener|window\.addEventListener/.test(drag), "nothing runs between drags");
  assert.match(tighten, /dialog\[open\] \.arc-slot-list \.slot-grip \{[^}]*touch-action: none;/, "only the letter drags at once");
  assert.match(tighten, /\.arc-slot-list > \.arc-slot \{[^}]*-webkit-user-select: none;/);
  assert.match(tighten, /dialog\[open\] \.arc-slot-list \.slot-more \{[^}]*height: 40px;/, "one quiet control, 40 px (the menus' floor)");
  assert.ok(!/\.arc-slot \{/.test(tighten.replace(/\.arc-slot-list > \.arc-slot \{/g, "")), "the Lattice's slot rows keep their look");
});

test("Arcanum → Spells: a Spells heading over the spells and a Skills heading over the Aperture disciplines", () => {
  const sky = fn(arcanum, "openSkills"), spells = sky.indexOf("groupHead('Spells','spells'"), skills = sky.indexOf("groupHead('Skills','skills'"), branches = sky.indexOf("for(const bid of BRANCH_IDS){const b=BRANCHES[bid],skill=");
  assert.ok(spells > 0 && spells < sky.indexOf("const card=el('section','arc-branch spells')"), "Spells over the spell card");
  assert.ok(skills > spells && skills < branches, "Skills over the disciplines' branches");
  assert.match(fn(arcanum, "groupHead"), /el\('header',`arc-group-head \$\{kind\}`\)/);
  assert.match(tighten, /\.arc-group-head > h3 \{[^}]*text-transform: uppercase;/);
  // the real distinction: CASTABLES kind "skill" are the Aperture disciplines each branch is built on
  for (const bid of BRANCH_IDS) { const id = BRANCHES[bid].active; assert.equal(CASTABLES[`skill:${id}`].kind, "skill", bid); assert.ok(APERTURE_SKILLS[id] && !SPELLS[id], `${id} is a skill, not a spell`); }
  assert.match(fn(arcanum, "openSkills"), /slotButtons=\(key,after\)=>\{const row=el\('div','arc-slot-set'\);/, "Set in A… a row of its own");
  assert.ok(!arcanum.includes("...slotButtons("), "never spread into the paragraph's line");
  assert.match(tighten, /\.arc-detail small\.arc-hint, \.arc-detail small\.arc-why \{ display: block;/);
});

test("no overflow sources: the Forge's limit is a wrapping note, long action labels wrap, nothing tightened is nowrap", () => {
  assert.match(main, /cost\.eligible\?fixedWidth\(ctl\(uiButton\(upgradeLabel\(cost\),[^]*?\),'go'\)\):forgeLimitNote\(upgradeLabel\(cost\)\)/);
  assert.match(main, /function forgeLimitNote\(text\)\{const p=document\.createElement\('p'\);p\.className='forge-limit';/);
  assert.match(tighten, /\.forge-limit \{[^}]*max-width: 100%;[^}]*overflow-wrap: anywhere;/);
  assert.ok(!/text-transform: uppercase/.test(/\.forge-limit \{[^}]*\}/.exec(tighten)![0]), "sentence case");
  assert.match(tighten, /dialog \.item > button:not\(\[class\*="portrait"\]\) \{ max-width: 100%; white-space: normal;/);
  assert.match(tighten, /\.arc-branch-head \{ flex-wrap: wrap;/);
  assert.match(tighten, /\.arc-slot-list > \.arc-slot \.slot-name \{[^}]*min-width: 0;[^}]*overflow-wrap: anywhere;/);
  assert.ok(!/white-space: nowrap/.test(tighten), "no nowrap in the tightened rules");
  assert.ok(SLOT_ORDER.every((q) => /^[A-D]$/.test(slotLabel(q))));
});
