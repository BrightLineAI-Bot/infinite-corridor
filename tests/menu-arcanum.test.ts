// Menus phase 6, the Arcanum (Tim, 2026-12-17; the name stays "Arcanum"): the Wayfarer (level, readouts, attributes) moved in from
// the Pack as the first tab, the How-tos for what the Arcanum holds, the Lattice tab hidden until the Lattice opens, and one card
// for Echoes, glyphs, Tesseracts and the Lattice's choices. Presentation and routing only: no save change.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ARCANUM_PAGE, arcanumTabs, arcanumTabShown, arcanumHowtoGroups, wayfarerDials } from "../src/atlas-view.ts";
import { GROUPS, compendium } from "../src/progression.ts";
import { latticeOpen, TRANSIT_LATTICE } from "../src/transit-lattice.ts";
import { APERTURE_BANDS } from "../src/items.ts";
import { freshSave } from "../src/types.ts";
import { mainSource } from "./main-source.ts";

const read = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
const main = mainSource(), arcanum = read("../src/menu-arcanum.ts"), pack = read("../src/menu-pack.ts"), css = read("../styles.css");
const phase6 = css.slice(css.indexOf("menus phase 6: the Arcanum"));
// a top-level function of menu-arcanum.ts, up to the next top-level declaration
const fn = (name: string) => { const i = arcanum.indexOf(`function ${name}(`); assert.ok(i >= 0, name); const m = /\n(?:export )?(?:function|const|let) /.exec(arcanum.slice(i + 1)); return arcanum.slice(i, m ? i + 1 + m.index : undefined); };
const journey = () => { const s: any = freshSave(); s.seed = "ARCANUM6"; return s; };

test("the tabs: Wayfarer first, then Spells, the Aperture board, Glyphs, Echoes, the Lattice, Paths and How-tos", () => {
  assert.deepEqual(ARCANUM_PAGE.tabs.map(([id]) => id), ["wayfarer", "constellation", "board", "glyphs", "echoes", "lattice", "paths", "howto"]); // the Aperture board (2026-12-20)
  assert.deepEqual(ARCANUM_PAGE.tabs.map(([, l]) => l), ["Wayfarer", "Spells", "Aperture", "Glyphs", "Echoes", "Lattice", "Paths", "How-tos"]);
  assert.ok(Object.isFrozen(ARCANUM_PAGE) && Object.isFrozen(ARCANUM_PAGE.tabs));
});

test("no Lattice tab until the Lattice opens (the Infinite III band and a Listener felled)", () => {
  assert.deepEqual(arcanumTabs().map(([id]) => id), ["wayfarer", "constellation", "glyphs", "echoes", "paths", "howto"]);
  assert.ok(!arcanumTabShown("lattice") && arcanumTabShown("lattice", { lattice: true }) && arcanumTabShown("wayfarer"));
  const s = journey(); assert.equal(latticeOpen(s), false);
  s.perception.aperture = APERTURE_BANDS[TRANSIT_LATTICE.openTier].threshold; assert.equal(latticeOpen(s), false, "the band alone does not open it");
  s.farArray.listeners = 1; assert.equal(latticeOpen(s), true);
  assert.ok(arcanumTabs({ lattice: latticeOpen(s) }).some(([id]) => id === "lattice"));
  // the shell draws only the tabs shown, and a Lattice remembered before it opened falls back to the Wayfarer
  assert.match(fn("arcanumShell"), /for\(const\[id,label\]of arcanumTabs\(\{lattice:latticeOpen\(save\),board:boardOpen\(save\)\}\)\)/); // and the Aperture board's tab once it opens (2026-12-20)
  assert.match(fn("openLattice"), /^function openLattice\(view=latticeView\)\{if\(!latticeOpen\(save\)\)return openWayfarer\(\);/);
  assert.match(arcanum, /export function openArcanum\(\)\{return\(ARCANUM_OPEN\[menuTabs\.arcanum\]\|\|ARCANUM_OPEN\[menuTabs\.build\]\|\|ARCANUM_OPEN\.wayfarer\)\(\)\}/);
  assert.match(arcanum, /arcanumShell\('lattice','Transit Lattice',latticeCountLine\(save\)\)/, "the page keeps its title and count line");
});

test("the Wayfarer moved from the Pack: its readouts, the five attributes with Increase, the journey's figures", () => {
  assert.ok(!pack.includes("'wayfarer'") && !pack.includes('"wayfarer"'), "the Pack has no Wayfarer tab");
  assert.ok(!pack.includes("game.allocate"), "and raises no attribute");
  const w = fn("openWayfarer");
  assert.match(w, /arcanumShell\('wayfarer',/);
  assert.match(w, /wayfarerDials\(\{maxHp:save\.maxHp,maxStamina:save\.maxStamina,reduction:d\.damageReduction,/);
  assert.match(w, /for\(const stat of STATS\)/);
  assert.match(w, /uiButton\('Increase',\(\)=>\{game\.allocate\(stat\);persist\(\);openWayfarer\(\)\}\);up\.className='ctl-go wf-up'/);
  assert.match(w, /if\(pts\)\{const up=uiButton\('Increase'/, "Increase only while points wait");
  assert.match(w, /journeyStats\(save\)/);
  for (const stat of ["Might", "Finesse", "Focus", "Vigor", "Resolve"]) assert.match(arcanum, new RegExp(`\\b${stat}:"`), stat);
  // the level-up note and the hub's tile point at the Arcanum now
  const game = read("../src/game.ts");
  assert.ok(!game.includes("available in Pack."), "no pointer to the Pack");
  assert.equal(game.split("stat point${this.save.statPoints === 1 ? \"\" : \"s\"} to spend in Menu → Arcanum.").length - 1, 4); // the hunt board's reward (huntReward) is the third; a cold area's re-laid foe (coldReward, COLD_AREAS) the fourth
  assert.match(main, /f\.free=pointsFree\(save\)\+Math\.max\(0,Number\(save\.statPoints\)\|\|0\)/);
});

test("the readouts: plain words, whole numbers, only what counts", () => {
  const base = { maxHp: 625, maxStamina: 123, reduction: .6712, toughness: 1876, melee: 113, magic: 77 };
  const rows = wayfarerDials(base);
  assert.deepEqual(rows.map((r) => r.label), ["Health", "Stamina", "Resistance", "Melee", "Spells & shots"]);
  assert.deepEqual(rows.map((r) => r.value), ["625", "123", "67%", "+113", "+77"]);
  assert.equal(rows[2].note, "toughness 1,876");
  const all = wayfarerDials({ ...base, weapon: { name: "Verge Cleaver", bonus: 113, scaling: "Might" }, reach: .51, speed: .1, threat: { step: 2, max: 10, damage: .1, health: .15 } });
  assert.deepEqual(all.slice(5).map((r) => [r.label, r.value, r.note]), [["Verge Cleaver", "+113", "scales with Might"], ["Reach", "+51%", "melee and shots"], ["Speed", "+10%", "on foot"], ["Threat Sigil", "2 of 10", "foes +20% damage, +30% health"]]);
  assert.equal(wayfarerDials({ ...base, reach: .004, speed: 0, threat: { step: 0, max: 10, damage: .1, health: .1 }, weapon: null }).length, 5, "nothing for zero reach, speed or Sigil, or no weapon");
  assert.equal(wayfarerDials({ ...base, melee: -3 })[3].value, "−3");
  for (const r of wayfarerDials({ maxHp: NaN, melee: "x" as any, threat: { step: 1 } })) assert.ok(!/NaN|undefined/.test(r.value + r.note), JSON.stringify(r));
});

test("How-tos: the Tome's entries for what the Arcanum holds; the Tome keeps everything and the elders' pointer", () => {
  const ids = GROUPS.map((g) => g.id);
  for (const g of ARCANUM_PAGE.howtoGroups) assert.ok(ids.includes(g), g);
  for (const g of ["gear", "supplies", "mounts", "marginalia"]) assert.ok(!ARCANUM_PAGE.howtoGroups.includes(g), `${g} stays in the Tome`);
  assert.ok(!arcanumHowtoGroups().includes("lattice") && arcanumHowtoGroups({ lattice: true }).includes("lattice"), "no Lattice group before it opens");
  const c = compendium(journey()), spells = c.groups.find((g) => g.id === "spells");
  assert.ok(spells && spells.entries.length > 0, "a new journey already knows a spell to read about");
  const h = fn("openHowtos");
  assert.match(h, /const c=compendium\(save\),wanted=arcanumHowtoGroups\(\{lattice:latticeOpen\(save\)\}\)/);
  assert.match(h, /if\(e\.state==='rumoured'\)\{d\.append\(el\('p','howto-rumour'/, "a rumour is named, no more");
  assert.match(h, /const fill=\(\)=>\{if\(d\.dataset\.built\)return;d\.dataset\.built='1';/, "a group's entries are built when it first opens");
  assert.match(h, /openJournal\('taught'\)/, "the whole compendium is one tap away");
  assert.match(main, /function renderTome\(out\)\{/, "the Tome stays under World → Lore, where the elders point (tests/elders.test.ts)");
  assert.match(main, /function renderHowTo\(out,id\)\{/, "with each ability's full page");
  // nothing of the Arcanum runs per frame
  const frame = main.slice(main.indexOf("function frame("), main.indexOf("function frame(") + 6000);
  assert.doesNotMatch(frame, /compendium\(|wayfarerDials|openWayfarer|openHowtos/);
});

test("one card for Echoes, glyphs, Tesseracts and the Lattice; the control system's gold for advance buttons", () => {
  assert.match(fn("arcCard"), /const c=el\(tag,`arc-card \$\{cls\}`\);if\(tag==='button'\)c\.type='button';/);
  assert.match(fn("openEchoes"), /arcCard\(owned\?'button':'div','echo-card'/);
  assert.match(fn("openEchoes"), /\.\.\.ECHO_IDS\.filter\(q=>save\.echoes\.owned\[q\]\),\.\.\.ECHO_IDS\.filter\(q=>!save\.echoes\.owned\[q\]\)/, "held Echoes first");
  assert.match(fn("openGlyphs"), /arcCard\('div','glyph-card'/); assert.match(fn("openGlyphs"), /arcCard\('div','tess-card'/);
  assert.ok(!arcanum.includes("'arc-tile'") && !arcanum.includes("className='arc-go'"), "no old tile, no plain advance button");
  assert.match(phase6, /dialog \.arc-card, \.arc-host \{[^}]*border-radius: var\(--ctl-r\);[^}]*letter-spacing: 0; text-transform: none;/, "a card that is a button reads as a card, not a label");
  assert.match(phase6, /dialog \.arc-card\.on, \.arc-host\.resonant \{ border-color: var\(--ctl-gold\);[^}]*box-shadow: inset 3px 0 #d4b062/);
  assert.match(phase6, /dialog \.arc-socket \{ width: var\(--tap\); height: var\(--tap\); \}/, "sockets are 44 px or more");
  assert.match(phase6, /\.arc-altar \{ grid-template-columns: minmax\(0, 1fr\);/, "a host's sockets never overflow its card");
  assert.ok(!/glow|gradient/.test(phase6.replace(/nothing glows/g, "")), "quiet: nothing glows, no gradients");
});

test("the menu modules keep their shape: the Arcanum imports no other menu and never main.ts", () => {
  for (const m of arcanum.matchAll(/from "\.\/([\w-]+)\.ts"/g)) assert.ok(m[1] === "menu-shell" || !m[1].startsWith("menu-"), m[1]);
  assert.ok(!/from "\.\/main\.ts"/.test(arcanum));
  assert.match(main, /bindMenuArcanum\(\{[^}]*openPack, openJournal \}\);/);
});
