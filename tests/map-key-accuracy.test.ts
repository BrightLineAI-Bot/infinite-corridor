// World → Map key accuracy (2026-12-18, Tim: "the symbol [listed] for the linked crossing is actually used multiple times in
// the maps section... to indicate your last death... this whole section, the symbols and the language isn't actually
// accurate"). The key's last death and linked crossing were drawn with the Atlas's violet "other site" hook, which the map
// never uses for either. Now every mark the maps draw is enumerated here from the map's own code and tables, and:
//   1. each mark has a key entry, and each key entry explains marks the maps really draw;
//   2. each key icon is drawn by the same drawer, in the same colours and shape, as the mark it explains;
//   3. where the map draws one glyph for several things, one entry names them all.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  MAP_KEY, MAP_KEY_GROUPS, MAP_KEY_ICON, drawMapKeyIcon, atlasLegendEntries, atlasSiteSignal, ATLAS_GLYPH_COLORS,
  drawAtlasGlyph, drawDeathGlyph, drawLinkedPair, DEATH_MARK, LINKED_COLOR, DUNGEON_MAP_COLORS, DUNGEON_DOOR_COLOR, drawDungeonMapMark,
  drawDungeonDoorMark, drawDungeonBossMark, ATLAS_PIN_COLORS, ATLAS_FRAMES, ATLAS_DOTS, drawAtlasDot, drawSectionFrame, drawAtlasPin,
} from '../src/atlas-view.ts';

const read = (f: string) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');
const MAIN = read('main.ts'), GAME = read('game.ts'), WORLD = read('world.ts'), RENDERER = read('renderer.ts'), JOURNAL = read('menu-journal.ts');
function lift(src: string, name: string) {
  const at = src.indexOf(`function ${name}(`); assert.ok(at >= 0, `has ${name}`);
  let depth = 0; for (let j = src.indexOf('{', src.indexOf(')', at)); j < src.length; j++) { if (src[j] === '{') depth++; else if (src[j] === '}' && --depth === 0) return src.slice(at, j + 1); }
  throw new Error(name);
}
// A canvas context that records every call and every property set, numbers rounded.
function recorder() {
  const ops: any[] = [], state: any = {};
  const ctx: any = new Proxy(state, {
    get(t, k) { if (k === 'ops') return ops; if (k in t) return t[k]; return (...a: any[]) => { ops.push([k, ...a.map((v) => typeof v === 'number' ? Math.round(v * 1000) / 1000 : Array.isArray(v) ? [...v] : v)]); }; },
    set(t, k, v) { ops.push(['=', k, Array.isArray(v) ? [...v] : v]); t[k] = v; return true; },
  });
  return ctx;
}
const opsOf = (draw: (c: any) => unknown) => { const c = recorder(); draw(c); return c.ops; };
const colours = (ops: any[]) => new Set(ops.filter((o) => o[0] === '=' && (o[1] === 'strokeStyle' || o[1] === 'fillStyle')).map((o) => o[2]));

// ---------------------------------------------------------------- the marks the maps draw, from their own code
const UNMARKED = new Set(JSON.parse(MAIN.match(/UNMARKED_SITES=new Set\((\[[^\]]*\])\)/)![1]));
const RECORDED = JSON.parse(GAME.match(/\.filter\(\(o\) => (\[[^\]]*\])\.includes\(o\.kind\)\) \/\/ release 465/)![1]);
const SITE_KINDS = [...RECORDED.filter((k: string) => !UNMARKED.has(k)), 'town', 'canyonCrater'];
const FLOOR_KINDS = [...JSON.parse(WORLD.match(/for\(const kind of (\[[^\]]*\])\)\{\s*const matches=targets/)![1].replace(/'/g, '"')), ...(GAME.includes('signalKind: "wonder"') ? ['wonder'] : [])];
const PIN_KINDS = [...new Set([...lift(MAIN, 'drawAtlasPins').matchAll(/pins\.push\(\{kind:"(\w+)"/g)].map((m) => m[1]))];
const FRAME_KINDS = [...new Set([...MAIN.matchAll(/drawSectionFrame\(mctx, ?"(\w+)"/g)].map((m) => m[1]))];
const DOT_KINDS = [...new Set([...MAIN.matchAll(/ATLAS_DOTS\.(\w+)/g)].map((m) => m[1]))];
function mapMarks() {
  const marks = new Set<string>();
  for (const k of SITE_KINDS) marks.add(`site:${k}`);
  for (const k of Object.keys(DUNGEON_MAP_COLORS)) marks.add(`dungeon:${k}`);
  for (const k of Object.keys(DUNGEON_DOOR_COLOR)) marks.add(`door:${k}`);
  for (const k of FLOOR_KINDS) marks.add(`floor:${k}`);
  if (/function pentagonSigilMark/.test(RENDERER)) marks.add('floor:pentagonSigil');
  for (const k of PIN_KINDS) marks.add(`pin:${k}`);
  for (const k of FRAME_KINDS) marks.add(`frame:${k}`);
  for (const k of DOT_KINDS) marks.add(`dot:${k}`);
  const calls: [string, RegExp][] = [['death', /drawDeathGlyph\(mctx,x,y,5,/], ['death:dungeon', /function drawDungeonDeathMarker[^\n]*drawDeathGlyph\(mctx,/], ['linked', /drawLinkedPair\(mctx,/],
    ['pentagon:open', /drawAtlasPentagonShape\(mctx,P,S\)/], ['pentagon:done', /S=q\.complete\?ATLAS_PENTAGONS\.done:ATLAS_PENTAGONS\.open/], ['relay:waiting', /drawRelayWaiting\(mctx,/],
    ['relay:restore', /drawRelayNode\(mctx,p\.x,p\.y,r,n\.choice\)/], ['relay:sever', /drawRelayNode\(mctx,px,py,3\.5,n\.choice,false\)/], ['zone', /drawAtlasZone\(w,h,cell,zone\)/],
    ['edgeArrow', /drawAtlasEdgeArrow\(mctx,p\.color,S\)/], ['chain', /drawSurveyorChain\(mctx,/], ['you', /drawYouMark\(mctx,x,y,"world"\)/], ['worldCrossing', /drawWorldCrossing\(mctx,/],
    ['dungeon:boss', /drawDungeonBossMark\(mctx,x,y,r\)/], ['dungeon:arrival', /drawDungeonArrival\(mctx,x,y\)/]];
  for (const [mark, re] of calls) { assert.match(MAIN, re, `main.ts draws ${mark}`); marks.add(mark); }
  return marks;
}

test('the inventory reads the map code it should (site list, unmarked sites, floor kinds, pins, frames, dots)', () => {
  assert.ok(SITE_KINDS.includes('ruinMarker') && SITE_KINDS.includes('deepShaft') && !SITE_KINDS.includes('shack') && !SITE_KINDS.includes('supplyCache'));
  assert.deepEqual(FLOOR_KINDS, ['story', 'beacon', 'crossing', 'danger', 'event', 'wonder']);
  assert.deepEqual(PIN_KINDS.sort(), ['compassTarget', 'crown', 'hatchling', 'mark', 'retreat', 'seedHunt', 'stalker', 'statue', 'waypoint']);
  assert.deepEqual(FRAME_KINDS.sort(), ['charted', 'compassTarget', 'openChallenge', 'waypoint']);
  assert.deepEqual(DOT_KINDS.sort(), ['district', 'selected', 'signal', 'town', 'wayglass']);
  assert.match(lift(MAIN, 'drawDungeonMap'), /const colors=DUNGEON_MAP_COLORS;[\s\S]*drawDungeonMapMark\(mctx,o\.kind,x,y,cell\)/, 'the dungeon map marks exactly the table\'s kinds, with the shared drawer');
  assert.match(lift(MAIN, 'drawDungeonDoorPins'), /drawDungeonDoorMark\(mctx,x,y,r,door\.mark,door\.slot\)/);
});

test('every mark the maps draw has a Map key entry, and every key entry explains a real mark', () => {
  const real = mapMarks(), keyed = new Map<string, any>();
  for (const e of MAP_KEY) for (const m of e.marks) { assert.ok(!keyed.has(m), `${m} is explained once`); keyed.set(m, e); }
  for (const m of real) assert.ok(keyed.has(m), `the Map key explains ${m}`);
  for (const [m, e] of keyed) assert.ok(real.has(m), `${e.id}: ${m} is a mark the maps really draw`);
});

test('each key icon is the mark it explains: same drawer, same colour, same shape', () => {
  const B = MAP_KEY_ICON;
  for (const e of MAP_KEY) {
    const icon: any = e.icon;
    for (const m of e.marks) {
      const [kind, id] = m.split(':');
      if (kind === 'site') assert.equal(atlasSiteSignal(icon.kind), atlasSiteSignal(id), `${e.id}: ${id} is drawn with the ${atlasSiteSignal(id)} glyph, and so is its key icon`);
      if (kind === 'dungeon' && id in DUNGEON_MAP_COLORS) {
        const shape = (k: string) => k === 'exit' || k === 'deepShortcut' ? 'bar' : k === 'trap' ? 'triangle' : k === 'warpDais' ? 'dais' : 'dot';
        assert.equal(icon.draw, 'dungeon'); assert.equal((DUNGEON_MAP_COLORS as any)[icon.kind], (DUNGEON_MAP_COLORS as any)[id], `${e.id}: ${id}'s colour`); assert.equal(shape(icon.kind), shape(id), `${e.id}: ${id}'s shape`);
      }
      if (kind === 'floor') assert.equal(icon.kind ?? 'pentagonSigil', id === 'pentagonSigil' ? 'pentagonSigil' : id);
      if (kind === 'door') assert.equal(icon.mark, id);
      if (kind === 'frame' && !(icon.draw === 'pin')) assert.equal(icon.kind, id);
      if (kind === 'pin' && icon.draw === 'pin') assert.equal(icon.kind, id);
    }
    // the icon's drawing is exactly the shared drawer's, at the key's size
    const got = opsOf((c) => drawMapKeyIcon(c, icon));
    if (icon.draw === 'waymark' || icon.draw === 'sigil') { assert.deepEqual(got, [], 'floor marks are drawn by renderer.ts, as on the ground'); continue; }
    assert.ok(got.length > 0, `${e.id} draws`);
    if (icon.draw === 'site') assert.deepEqual(got, opsOf((c) => drawAtlasGlyph(c, icon.kind, B.c, B.c, B.size)), e.id);
    if (icon.draw === 'death') assert.deepEqual(got, opsOf((c) => drawDeathGlyph(c, B.c, B.c, B.size)), e.id);
    if (icon.draw === 'dungeon') assert.deepEqual(got, opsOf((c) => drawDungeonMapMark(c, icon.kind, B.c, B.c, B.cell)), e.id);
    if (icon.draw === 'door') assert.deepEqual(got, opsOf((c) => drawDungeonDoorMark(c, B.c, B.c, 8, icon.mark, 0)), e.id);
    if (icon.draw === 'boss') assert.deepEqual(got, opsOf((c) => drawDungeonBossMark(c, B.c, B.c, 10)), e.id);
    if (icon.draw === 'dot' && icon.kind !== 'selected') assert.ok(colours(got).has((ATLAS_DOTS as any)[icon.kind]), e.id);
    if (icon.draw === 'frame') assert.deepEqual(got.filter((o: any) => o[0] === '=' && o[1] === 'strokeStyle').map((o: any) => o[2]), [(ATLAS_FRAMES as any)[icon.kind]], e.id);
    if (icon.draw === 'pin' && icon.kind in ATLAS_PIN_COLORS) assert.ok(colours(got).has((ATLAS_PIN_COLORS as any)[icon.kind]), e.id);
    if (icon.draw === 'pin' && icon.kind === 'compassTarget') assert.ok(colours(got).has(ATLAS_FRAMES.compassTarget));
  }
  // the map's pins use the same colour table as the key
  const pins = lift(MAIN, 'drawAtlasPins');
  for (const k of ['statue', 'hatchling', 'stalker', 'retreat', 'waypoint']) assert.match(pins, new RegExp(`kind:"${k}"[^}]*color:ATLAS_PIN_COLORS\\.${k}`), k);
  assert.match(pins, /drawAtlasPin\(mctx,x,y,p,S\)/);
});

test('the last death and the linked crossing are no longer drawn as the violet "other site" hook', () => {
  const by = (id: string) => MAP_KEY.find((e) => e.id === id)!;
  const death = opsOf((c) => drawMapKeyIcon(c, by('lastDeath').icon)), linked = opsOf((c) => drawMapKeyIcon(c, by('linkedDungeon').icon)), hook = ATLAS_GLYPH_COLORS.event;
  assert.ok(colours(death).has(DEATH_MARK.color) && !colours(death).has(hook), 'a rose ring crossed through');
  assert.ok(colours(linked).has(LINKED_COLOR) && !colours(linked).has(hook), 'green rings joined in green');
  assert.deepEqual(linked, opsOf((c) => drawLinkedPair(c, 10, 33, 33, 10, 6)));
  // main.ts has no drawer of its own for them, and the key builds every icon through the shared one
  for (const own of [/function drawDeathGlyph/, /function drawAtlasGlyph/, /LINKED_COLOR="/, /function linkMark/, /function deathMark/, /const ATLAS_SYMBOLS/]) assert.doesNotMatch(MAIN, own);
  assert.match(lift(JOURNAL, 'mapKeyIcon'), /drawMapKeyIcon\(context,icon\)/);
  assert.match(lift(JOURNAL, 'trailMark'), /drawPentagonSigilIcon\(ctx,82\)[\s\S]*drawWaymarkIcon\(ctx,icon\.kind,82\)/);
  assert.match(lift(MAIN, 'renderAtlasLegend'), /atlasLegendEntries\(\)[\s\S]*mapKeyIcon\(entry\)/, 'the Atlas fold draws the same icons');
});

test('one glyph for several things: a single entry names every kind that shares it', () => {
  const bySignal = new Map<string, string[]>();
  for (const k of SITE_KINDS) { const s = atlasSiteSignal(k); bySignal.set(s, [...(bySignal.get(s) || []), k]); }
  for (const [signal, kinds] of bySignal) {
    const entries = new Set(kinds.map((k) => MAP_KEY.find((e) => e.marks.includes(`site:${k}`))!.id));
    assert.equal(entries.size, 1, `the ${signal} glyph (${kinds.join(', ')}) is explained by one entry`);
  }
  const other = MAP_KEY.find((e) => e.id === 'otherSite')!;
  assert.ok(other.marks.length === 6 && /draws them all alike: tap the section/.test(other.text));
  // the waymarks whose meaning depends on the ground's age say so
  for (const id of ['chevron', 'spiral']) assert.match(MAP_KEY.find((e) => e.id === id)!.text, /on newer ground[\s\S]*On older ground/);
});

test('the key is grouped, searchable and complete in its words', () => {
  const groups = new Set(MAP_KEY_GROUPS.map((g) => g.id)), ids = new Set<string>();
  assert.deepEqual([...groups], ['places', 'world', 'travel', 'marks', 'dangers', 'quests', 'relays', 'floor', 'dungeon', 'controls']);
  for (const g of MAP_KEY_GROUPS) { assert.ok(g.title && g.short); if (g.id !== 'controls') assert.ok(MAP_KEY.some((e) => e.group === g.id), `${g.id} has entries`); }
  for (const e of MAP_KEY) { assert.ok(groups.has(e.group) && !ids.has(e.id) && e.label && e.text.length > 8, e.id); ids.add(e.id); }
  assert.ok(atlasLegendEntries().length >= 20 && atlasLegendEntries().every((e) => e.group !== 'dungeon' && e.group !== 'floor'));
  const key = lift(JOURNAL, 'renderMapKey'), symbols = lift(JOURNAL, 'renderKeySymbols');
  assert.match(key, /listSearch\("key",out,\{rows:"\.codex-card"[^}]*groups:"\.key-group"/, 'search hides groups with nothing left');
  assert.match(symbols, /for\(const g of MAP_KEY_GROUPS\)[\s\S]*MAP_KEY\.filter\(e=>e\.group===g\.id\)[\s\S]*jumpChips\(journal,parts\)/);
  assert.match(lift(JOURNAL, 'renderCodexCards'), /if\(mode==="rules"\)return renderKeySymbols\(out\);/);
  // drawing a key icon needs no DOM and allocates nothing lasting: the drawers run on any context
  const c = recorder(); drawAtlasDot(c, 1, 1, 1, '#fff'); drawSectionFrame(c, 'waypoint', 0, 0, 10); drawAtlasPin(c, 0, 0, { kind: 'mark', color: '#fff' }); assert.ok(c.ops.length > 5);
});
