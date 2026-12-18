// Menus phase 2, the words pass (Tim, 2026-12-17: "make sure all the words and language is actually relevant to the tasks that
// we performed"). Text and labels only: the Chronicle in plain sentences, the renamed tabs and titles, no machinery in the
// fiction (shop stock cycles, the spider's request and money counts), Supplies held at ×0 folded away, a Scene Theatre of
// witnessed scenes with unique titles, greetings that know a settled Wayfarer from a new one, rules as short lines, and compare
// chips that show only what differs. No gameplay or save change.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { freshSave } from '../src/types.ts';
import { chronicleLines, CHRONICLE_WORDS } from '../src/interactions.ts';
import { compareItemStats, compareSplit } from '../src/items.ts';
import { storyMenuTitle, witnessedTheatreEntries, theatreEntries } from '../src/pixel-story.ts';
import { SCENE_DEFINITIONS } from '../src/scenes.ts';
import { FIRST_JOURNEY, SETTLED_LINES, newcomer, settledLine, firstJourneyLine, rumourTurn, leadCount, LEADS } from '../src/leads.ts';
import { startJourney } from '../src/progression.ts';
import { TALK_HEAD } from '../src/hunter-chat.ts';
import { Game } from '../src/game.ts';

import { mainSource } from "./main-source.ts";
const read = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const main = mainSource(), html = read('../index.html'), pgHtml = read('../proving-ground/index.html'), chat = read('../src/hunter-chat.ts');
const v1Save = (seed = 'MENU-WORDS') => { const s = freshSave(); s.seed = seed; return startJourney(s, {}); };

test('the Chronicle speaks in sentences: no thread ids, raw statuses or counters', () => {
  const s = freshSave(); s.seed = 'MENU-WORDS-CHRON';
  s.consequences.choices.relay = 'restored';
  s.consequences.threads = { 'ember-refuge': { status: 'open', ending: null }, 'missing-crossing': { status: 'resolved', ending: 'restored' }, 'hollow-relay': { status: 'resolved', ending: 'restored' }, 'cistern-roots': { status: 'active' } };
  s.consequences.dungeons = {
    [`dungeon:${s.seed}:g1`]: { resolved: true, visits: 4, abandoned: 1 },
    [`dungeon:${s.seed}:g1:9:9:x`]: { resolved: false, visits: 2, abandoned: 1 },
    [`dungeon:${s.seed}:g1:3:-2:x`]: { resolved: true, visits: 1, abandoned: 0 },
    [`dungeon:${s.seed}:g1:5:5:x`]: { resolved: false, visits: 0, abandoned: 0, bypassed: true },
  };
  s.story.arcs.cartographersEcho = { ...s.story.arcs.cartographersEcho, status: 'discovered', leads: { a: {} } };
  const lines = chronicleLines(s), text = lines.join('\n');
  assert.ok(lines.includes('Ember Refuge stands open.'));
  assert.ok(lines.includes(CHRONICLE_WORDS.relay.restore), 'the relay and the Missing Crossing in one sentence');
  assert.ok(lines.includes('Hollow Relay is resolved: restored.'), 'an unknown thread is named from its words');
  assert.ok(lines.includes('Cistern Roots is under way.'));
  assert.ok(lines.includes('The Hollow Relay: cleared, after 4 visits.'));
  assert.ok(lines.includes('A buried crossing at 9, 9: not yet cleared (2 visits; you left it unfinished once).'));
  assert.ok(lines.includes('A buried crossing at 5, 5: you passed it by.'));
  assert.ok(lines.includes('Buried crossings cleared: 1.'), 'cleared crossings fold into one count');
  assert.ok(lines.includes('The Cartographer’s Echo: you have found one trace of two.'));
  for (const raw of [/ember-refuge/, /missing-crossing/, /: open\b/, /: resolved ·/, /ending:/, /visits \d/, /left unfinished \d/, /traces \d\/\d/, /undecided/, /dormant/]) assert.doesNotMatch(text, raw);
  // A new journey: the Missing Crossing waits, and a dormant Echo is not mentioned at all.
  const f = freshSave(), fresh = chronicleLines(f);
  assert.ok(fresh.includes(CHRONICLE_WORDS.relay.open)); assert.ok(fresh.includes('Ember Refuge stands open.')); assert.doesNotMatch(fresh.join(' '), /Cartographer/);
  const sev = freshSave(); sev.consequences.choices.relay = 'sever'; assert.ok(chronicleLines(sev).includes(CHRONICLE_WORDS.relay.sever));
  assert.match(main, /for \(const line of chronicleLines\(save\)\)/, 'the Journal prints these lines');
  assert.doesNotMatch(main, /"Relay: " \+/); assert.doesNotMatch(main, /Unresolved pattern/);
});

test('renames: Quests, Stories, The Listener, Atlas, Forge, Glyphs, Echoes, Resume, Set waypoint, the brass spider', () => {
  // menus phase 3: Stories and The Listener live inside the Quests page now (a sub-tab, and a main arc under the Listener's name)
  assert.match(read('../src/atlas-view.ts'), /\["quests", "Quests", "pausedJournal"\]/); // menus phase 5: the Journal's tab row went; Quests is a hub tile assert.match(read('../src/atlas-view.ts'), /\["stories", "Stories"\]/); assert.match(main, /arc\("listener",LISTENER_LEAD,/);
  for (const old of ['["quests","Leads"]', '["arcana","Arcana"]', '["gate","The Far Gate"]', "Return to world", "Sphere forge", "Glyphs & Resonances", "`Creature Echoes`", "Set manual waypoint", "Use sphere forge", '"Corridor Atlas"', 'h.textContent="The Far Gate"', 'add("The Far Array"']) assert.ok(!main.includes(old), old);
  assert.match(main, /h\.textContent='Forge';who\.className='panel-subtitle';who\.textContent='Sela’s'/);
  assert.match(main, /arcanumShell\('glyphs','Glyphs',/); assert.match(main, /arcanumShell\('echoes',`Echoes`,/);
  for (const page of [html, pgHtml]) { assert.match(page, /<h2 id="mapTitle">Atlas<\/h2>/); assert.match(page, /id="mapWaypoint" type="button">Set waypoint</); assert.doesNotMatch(page, /Return to (active checkpoint|Ember Refuge)/); assert.doesNotMatch(page, /Corridor Atlas/); }
  assert.match(main, /`Travel home · \$\{homeName\(save\)\}`/, 'one Travel verb in the Atlas');
  assert.match(main, /const OPTION_LABELS=\{Companion:"Brass spider"\}/); assert.match(main, /const SPIDER_NAME="The brass spider"/);
  // The Listener's lead keeps its saved pin name, so a compass already pointed at it still matches.
  assert.match(main, /const LISTENER_LEAD="The Listener",MOUTH_PIN="The Far Array"/); assert.match(main, /pin:\{rx:e\.at\.rx,ry:e\.at\.ry,name:e\.pin\|\|e\.title\}/); // menus phase 3: the Quests page's one matcher
  assert.match(read('../src/atlas-view.ts'), /name: String\(q\.pin \|\| q\.title\)/);
  // Words elsewhere that send you to a tab use its new name.
  for (const f of ['quest-run', 'hidden-deeds-run', 'quest-places', 'progression', 'paths', 'far-array', 'game']) { const src = read(`../src/${f}.ts`); assert.doesNotMatch(src, /Journal → Leads|Journal's Leads say|Journal's Far Gate|\(Journal → Arcana\)/, f); }
});

test('no machinery in the fiction: no stock cycle, no request or money count in the Talk header', () => {
  assert.doesNotMatch(main, /Stock cycle/);
  assert.doesNotMatch(chat, /meta\.textContent = `[^`]*allowanceText/); assert.doesNotMatch(chat, /this talk \$\{usdText/);
  for (const line of Object.values(TALK_HEAD)) { assert.doesNotMatch(line, /\$|request|cents|usd/i); assert.match(line, /memory/); }
  assert.match(chat, /meta\.hidden = !meta\.textContent/, 'with a key and a connection the header says nothing');
});

test('Supplies: what you hold none of folds under "Not carried"', () => {
  assert.match(main, /notCarried\.className = "not-carried"/);
  assert.match(main, /carriedOr\(save\.consumables\[type\], row, type === "restorativeDraught"\)/);
  assert.match(main, /carriedOr\(save\.consumables\.crossingSigil, row\)/); assert.match(main, /ncSum\.textContent = `Not carried \(\$\{n\}\)`/);
});

test('the Scene Theatre lists only what was witnessed, every title unique', () => {
  const titles = Object.keys(SCENE_DEFINITIONS).map(storyMenuTitle);
  assert.equal(new Set(titles).size, titles.length, 'no two story scenes share a menu title');
  assert.equal(storyMenuTitle('watcher-lid-crypt'), 'The Lid · the crypt'); assert.equal(storyMenuTitle('watcher-eye-window'), 'The Eye · the window');
  assert.equal(storyMenuTitle('rift-arrival'), SCENE_DEFINITIONS['rift-arrival'].title, 'a title of its own is kept as it is');
  assert.deepEqual(witnessedTheatreEntries({}), [], 'nothing witnessed, nothing listed (no spoilers)');
  const seen = witnessedTheatreEntries({ stories: ['watcher-lid-crypt', 'rift-arrival'], sequences: ['glimpseSky'] });
  assert.deepEqual(seen.map((e) => e.key).sort(), ['sequence:glimpseSky', 'story:rift-arrival', 'story:watcher-lid-crypt']);
  assert.ok(seen.find((e) => e.id === 'watcher-lid-crypt').title === 'The Lid · the crypt');
  assert.ok(theatreEntries().length > seen.length, 'the full list stays for tests and tools');
  assert.match(main, /witnessedTheatreEntries\(\{stories:replayableScenes\(save\)/); assert.match(main, /Replay · \$\{storyMenuTitle\(scene\.id\)\}/); assert.match(main, /Replay · \$\{storyMenuTitle\(sc\.id\)\}/);
});

test('greetings: a newcomer is sent to Maud; a settled Wayfarer hears settled lines in each voice', () => {
  const s = v1Save('MENU-WORDS-NEW'); assert.equal(newcomer(s), true);
  const late = v1Save('MENU-WORDS-OLD'); late.level = 41; late.playSeconds = 61 * 3600;
  assert.equal(newcomer(late), false); assert.equal(firstJourneyLine(late, 'vendor-vela'), null, 'no "New? Go and see Maud" at level 41');
  const lvl = v1Save('MENU-WORDS-LVL'); lvl.level = FIRST_JOURNEY.newcomer.level; assert.equal(newcomer(lvl), false, 'past the level alone');
  const hrs = v1Save('MENU-WORDS-HRS'); hrs.playSeconds = FIRST_JOURNEY.newcomer.seconds; assert.equal(newcomer(hrs), false, 'past the hours alone');
  assert.equal(settledLine(s, 'warden-oren'), null, 'a newcomer keeps the first-day words');
  for (const id of Object.keys(SETTLED_LINES.lines)) { const line = settledLine(late, id); assert.ok(SETTLED_LINES.lines[id].includes(line), id); assert.doesNotMatch(line, /Maud|New\?/); }
  assert.equal(settledLine(late, 'resident-tarn'), null);
  // It turns with play time, never by writing to the save.
  const before = JSON.stringify(late), a = settledLine(late, 'keeper-sela'); late.playSeconds += SETTLED_LINES.rotateSeconds; const b = settledLine(late, 'keeper-sela');
  assert.notEqual(a, b); late.playSeconds -= SETTLED_LINES.rotateSeconds; assert.equal(JSON.stringify(late), before);
  // In the game: Oren greets a settled Wayfarer with one of his settled lines (leads enough, so no rumour takes the line).
  const g = new Game(late, 0); g.rx = 0; g.ry = 0; g.loadArea('overworld', false);
  for (let i = 0; leadCount(late) < LEADS.floor && i < 6; i++) rumourTurn(late, 'keeper-sela');
  const o = g.map.objects.find((q) => q.id === 'warden-oren'); Object.assign(g.player, { x: o.x, y: o.y + .6 }); g.interact('speak', o.id);
  assert.ok(SETTLED_LINES.lines['warden-oren'].some((line) => g.message === `Oren Vale: “${line}”`), g.message);
});

test('rules as short lines: the Listener page, the Constellation and the stat gear lists fold their long text', () => {
  const far = main.slice(main.indexOf('function renderFarGate('), main.indexOf('function renderFarGate(') + 6000);
  assert.match(far, /infoFold\("How the Gate works"/); assert.match(far, /ruleLines\(out,\[\.\.\.wRest,`Gate \$\{f\.gate\} pieces/); assert.match(far, /ruleLines\(coords,sentences\(`\$\{latticeCountLine\(save\)\}/);
  assert.match(main, /\["How points work",\[`You gain one point for every \$\{POINT_EVERY\} Aperture/);
  assert.match(main, /infoFold\(`\$\{gear\.length\} weapons and tools scale with \$\{stat\}`/);
  assert.doesNotMatch(main, /per rank with Might gear: \$\{scaledGearNames/);
});

test('compare chips show only what differs from what is worn; the rest wait behind "+N more"', () => {
  const worn = { slot: 'charm', power: 6, affixes: [{ id: 'movement', value: .12 }, { id: 'reach', value: .08 }] };
  const better = { slot: 'charm', power: 8, affixes: [{ id: 'movement', value: .12 }, { id: 'ward', value: .09 }] };
  const { shown, rest } = compareSplit(compareItemStats(better, worn));
  assert.deepEqual(shown.map((q) => q.id).sort(), ['power', 'reach', 'ward']); assert.ok(rest.map((q) => q.id).includes('movement')); assert.ok(rest.every((q) => q.direction === 'same'));
  const same = compareSplit(compareItemStats(worn, worn)); assert.equal(same.shown.length, 0); assert.ok(same.rest.length > 0);
  const empty = compareSplit(compareItemStats(better, null)); assert.ok(empty.shown.every((q) => q.direction === 'empty' && q.value !== 0));
  assert.match(main, /more\.textContent=`\+\$\{rest\.length\} more`/); assert.match(main, /same\.textContent="Same as worn"/);
  assert.equal((main.match(/compareChips\(comparison,compareItemStats\(item,save\.equipment\[item\.slot\]\)/g) || []).length, 2, 'the gear cards and the shop');
});
