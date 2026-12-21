// Save and load through Drive or any folder (Tim, 2026-12-21): "Save journey to…" hands the Export file to the share sheet
// (Web Share Level 2) or downloads it; "Load journey from…" reads a picked file through the same path as Import
// (persistence.ts readJourneyFile + importJourney), shows it, and puts it in an empty slot or, after a confirmation, replaces
// a slot whose journey is kept first (recovery:<slot>:1, or damaged:<slot>:<time>). No network, no Proving Ground.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { freshSave, migrateSave } from '../src/types.ts';
import { shareJourneyText, journeyFileName, SHARE_SAVES } from '../src/menu-options.ts';

const src = (f) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');
const plain = (seed = 'SHARE-1', extra = {}) => { const s = freshSave(); s.seed = seed; Object.assign(s, extra); return JSON.parse(JSON.stringify(s)); };

// A small in-memory IndexedDB and localStorage (as tests/safety-734.test.ts), with every fetch counted.
function fakeStorage() {
  const data = new Map(), ls = new Map(), ctl = { data, ls, failPut: null };
  const inRange = (k, r) => r && typeof r === 'object' ? k >= r.lower && k <= r.upper : k === r;
  const keysIn = (r) => [...data.keys()].filter((k) => inRange(k, r)).sort();
  function transaction() {
    const tx = { pending: 0, settled: false };
    const settle = () => setTimeout(() => { if (tx.pending || tx.settled) return; tx.settled = true; tx.oncomplete?.(); }, 0);
    const request = (fn, fail) => { const q = {}; tx.pending++; setTimeout(() => { if (fail) { q.error = tx.error = Object.assign(new Error('fake quota'), { name: 'QuotaExceededError' }); q.onerror?.(); tx.onerror?.(); return; } q.result = fn(); q.onsuccess?.(); tx.pending--; settle(); }, 0); return q; }; // ctl.failPut(key) fails that put and its transaction
    tx.objectStore = () => ({
      get: (k) => request(() => structuredClone(data.get(k))),
      put: (v, k) => { const gate = ctl.gate?.(k); if (!gate) return request(() => { data.set(k, structuredClone(v)); }, ctl.failPut?.(k)); const q = {}; tx.pending++; gate.then(() => { tx.pending--; const r = request(() => { data.set(k, structuredClone(v)); }); r.onsuccess = () => q.onsuccess?.(); r.onerror = () => q.onerror?.(); }); return q; }, // ctl.gate(key) may return a promise that holds that put back
      delete: (k) => request(() => { for (const key of keysIn(k)) data.delete(key); }),
      getAllKeys: (r) => request(() => keysIn(r)),
      getAll: (r) => request(() => keysIn(r).map((k) => structuredClone(data.get(k)))),
    });
    return tx;
  }
  globalThis.IDBKeyRange = { bound: (lower, upper) => ({ lower, upper }) };
  globalThis.indexedDB = { open: () => { const q = {}; setTimeout(() => { q.result = { objectStoreNames: { contains: () => true }, createObjectStore() {}, transaction }; q.onsuccess?.(); }, 0); return q; } };
  globalThis.localStorage = { getItem: (k) => ls.has(k) ? ls.get(k) : null, setItem: (k, v) => { ls.set(k, String(v)); }, removeItem: (k) => { ls.delete(k); } };
  return ctl;
}
let instance = 0;
const freshPersistence = () => import(`../src/persistence.ts?share-saves=${++instance}`);
const exportText = (save) => JSON.stringify({ format: 'infinite-corridor-journey', formatVersion: 1, slot: 1, exportedAt: 5, save }, null, 2);

// A stub navigator/File: canShare accepts the listed types; share resolves, or rejects with the given error.
class FakeFile { constructor(parts, name, opts) { this.parts = parts; this.name = name; this.type = opts?.type; } }
function stubNav({ types = ['application/json'], fail = null } = {}) {
  const nav = { checked: [], shared: [], canShare: ({ files }) => { nav.checked.push(files[0].type); return types.includes(files[0].type); }, share: async (data) => { nav.shared.push(data); if (fail) throw fail; } };
  return nav;
}
const downloads = () => { const list = []; const fn = (name, text) => list.push({ name, text }); fn.list = list; return fn; };

test('Save journey to…: with file sharing, the Export file goes to the share sheet as a dated .json; nothing downloads', async () => {
  const nav = stubNav(), download = downloads(), text = exportText(plain());
  const name = journeyFileName(2, new Date(2026, 11, 21, 9));
  assert.equal(name, 'infinite-corridor-2-2026-12-21.json');
  assert.equal(await shareJourneyText(name, text, { navigator: nav, File: FakeFile, download }), 'shared');
  assert.equal(nav.shared.length, 1); const [file] = nav.shared[0].files;
  assert.equal(file.name, name); assert.equal(file.type, 'application/json'); assert.equal(file.parts[0], text, 'the same text Export makes');
  assert.equal(nav.shared[0].title, SHARE_SAVES.title); assert.equal(download.list.length, 0);
});

test('Save journey to…: a share sheet that refuses JSON (Chrome) is offered the same text as .txt; Load accepts both', async () => {
  const nav = stubNav({ types: ['text/plain'] }), download = downloads(), text = exportText(plain());
  assert.equal(await shareJourneyText('infinite-corridor-1-2026-12-21.json', text, { navigator: nav, File: FakeFile, download }), 'shared');
  assert.deepEqual(nav.checked, ['application/json', 'text/plain']);
  assert.equal(nav.shared[0].files[0].name, 'infinite-corridor-1-2026-12-21.txt'); assert.equal(nav.shared[0].files[0].parts[0], text);
  for (const kind of ['.json', '.txt', 'application/json', 'text/plain']) assert.ok(SHARE_SAVES.accept.split(',').includes(kind), kind);
});

test('Save journey to…: without file sharing (desktop) it falls back to the existing download', async () => {
  const text = exportText(plain());
  for (const env of [{ navigator: {} }, { navigator: null }, { navigator: stubNav({ types: [] }) }, { navigator: stubNav(), File: null }]) {
    const download = downloads();
    assert.equal(await shareJourneyText('j.json', text, { File: FakeFile, ...env, download }), 'downloaded');
    assert.deepEqual(download.list, [{ name: 'j.json', text }]);
  }
  const download = downloads(), failed = Object.assign(new Error('no activation'), { name: 'NotAllowedError' });
  assert.equal(await shareJourneyText('j.json', text, { navigator: stubNav({ fail: failed }), File: FakeFile, download }), 'downloaded', 'a share that fails (not cancelled) still saves');
  assert.equal(download.list.length, 1);
  const menu = src('menu-options.ts');
  assert.match(menu, /downloadText\(name,text\)\{const a=document\.createElement\("a"\)/, 'the download is the existing Export download');
});

test('Save journey to…: a cancelled share is silent (no download, no message)', async () => {
  const download = downloads(), cancelled = Object.assign(new Error('Share canceled'), { name: 'AbortError' });
  assert.equal(await shareJourneyText('j.json', '{}', { navigator: stubNav({ fail: cancelled }), File: FakeFile, download }), 'cancelled');
  assert.equal(download.list.length, 0);
  const body = src('menu-options.ts').match(/async function saveJourneyTo[^\n]*/)[0];
  assert.match(body, /if\(how==="downloaded"\)optionMessage\([^)]*\);else if\(how==="shared"\)optionMessage/, 'only a download or a share speaks');
  assert.doesNotMatch(body, /cancelled/);
});

test('Load journey from…: a file is read and shown without touching storage, then loaded into a new slot', async () => {
  const ctl = fakeStorage(), P = await freshPersistence();
  const save = plain('LOAD-NEW', { name: 'Drive copy', level: 23, playSeconds: 7200, updatedAt: 1766300000000, futureTopLevel: { kept: true } });
  const text = exportText(save), read = P.readJourneyFile(text);
  assert.deepEqual({ ...read.summary, bytes: 0 }, { name: 'Drive copy', seed: 'LOAD-NEW', level: 23, playSeconds: 7200, updatedAt: 1766300000000, explored: 1, bytes: 0 });
  assert.equal(read.summary.bytes, text.length); assert.equal(ctl.data.size, 0, 'reading writes nothing');
  // A diagnostics file (journey under .save with a release) reads the same way, as Import always did.
  assert.equal(P.readJourneyFile(JSON.stringify({ release: 1342, save })).summary.name, 'Drive copy');
  await P.importJourney(2, read, false);
  const stored = ctl.data.get('journey:2');
  assert.equal(stored.seed, 'LOAD-NEW'); assert.equal(stored.level, 23); assert.deepEqual(stored.futureTopLevel, { kept: true }, 'unknown fields survive');
  assert.equal([...ctl.data.keys()].some((k) => k.startsWith('recovery:')), false, 'an empty slot has nothing to keep');
  P.setActiveSlot(2); const back = await P.loadSave(); assert.equal(back.name, 'Drive copy'); assert.equal(back.level, 23);
  await assert.rejects(P.importJourney(2, P.readJourneyFile(text), false), /explicitly replace/, 'an occupied slot is never overwritten without replace');
});

test('Load journey from…: replacing a slot keeps its journey as the recovery copy, and Recover brings it back', async () => {
  const ctl = fakeStorage(), P = await freshPersistence();
  await P.importJourney(1, exportText(plain('OLD-ONE', { name: 'Phone journey', level: 40 })));
  await P.importJourney(1, P.readJourneyFile(exportText(plain('FROM-DRIVE', { name: 'PC journey', level: 41 }))), true);
  assert.equal(ctl.data.get('journey:1').seed, 'FROM-DRIVE');
  assert.equal(ctl.data.get('recovery:1:1').seed, 'OLD-ONE', 'the replaced journey is recovery copy 1');
  await P.importJourney(1, P.readJourneyFile(exportText(plain('THIRD', { level: 2 }))), true);
  assert.equal(ctl.data.get('recovery:1:1').seed, 'FROM-DRIVE'); assert.equal(ctl.data.get('recovery:1:2').seed, 'OLD-ONE', 'the older copy moves to 2');
  await P.recoverJourney(1); assert.equal(ctl.data.get('journey:1').seed, 'FROM-DRIVE');
  // A damaged slot is replaced only after its record is copied to damaged:<slot>:<time> (the recovery copies hold healthy ones).
  ctl.data.set('journey:3', { seed: 'BROKEN', version: 99, position: {} });
  await P.importJourney(3, P.readJourneyFile(exportText(plain('FIX'))), true);
  const kept = [...ctl.data.keys()].filter((k) => k.startsWith('damaged:3:'));
  assert.equal(kept.length, 1); assert.equal(ctl.data.get(kept[0]).seed, 'BROKEN'); assert.equal(ctl.data.get('journey:3').seed, 'FIX');
});

test('Load journey from…: replacing the slot in play holds this page\'s autosave until the reload', async () => {
  const ctl = fakeStorage(), P = await freshPersistence();
  await P.importJourney(1, exportText(plain('IN-PLAY', { level: 5 }))); P.setActiveSlot(1);
  const playing = await P.loadSave();
  await P.importJourney(1, P.readJourneyFile(exportText(plain('LOADED', { level: 30 }))), true, { hold: true });
  playing.level = 6; await P.saveGame(playing); await P.flushSaves();
  assert.equal(ctl.data.get('journey:1').seed, 'LOADED', 'the journey in memory never writes over the loaded one');
  assert.equal(ctl.data.get('recovery:1:1').seed, 'IN-PLAY');
  const menu = src('menu-options.ts').match(/async function commitLoad[^]*?\n\}/)[0];
  assert.match(menu, /if\(inPlay\)\{await persist\(\);await flushSaves\(\)\}await importJourney\(meta\.slot,read,!meta\.empty,\{hold:inPlay\}\)/);
  assert.match(menu, /if\(inPlay\)\{location\.reload\(\);return\}/);
});

test('Load journey from…: an invalid or corrupt file is refused with a plain message and journeys are untouched', async () => {
  const ctl = fakeStorage(), P = await freshPersistence();
  await P.importJourney(1, exportText(plain('KEEP-ME', { level: 9 })));
  const before = structuredClone([...ctl.data]);
  const good = exportText(plain('X'));
  for (const [bad, why] of [['not json at all', /could not be read/], [good.slice(0, good.length / 2), /could not be read/], ['', /could not be read/], ['null', /could not be read/], ['[1,2]', /not a journey/], [JSON.stringify({ hello: 'world' }), /not a journey/], [exportText({ ...plain('FUTURE'), version: 15 }), /newer release/], [exportText({ ...plain('NOSEED'), seed: 7 }), /not a journey/]]) {
    assert.throws(() => P.readJourneyFile(bad), why, bad.slice(0, 30));
    await assert.rejects(P.importJourney(1, bad, true), why);
  }
  assert.deepEqual([...ctl.data], before, 'nothing written, nothing kept, nothing replaced');
  const pick = src('menu-options.ts').match(/function pickJourneyFile[^\n]*/)[0];
  assert.match(pick, /catch\(error\)\{return optionMessage\(`Nothing was loaded: \$\{error\?\.message\|\|error\} Your journeys are unchanged\.`,true\)\}await renderLoadChoice\(read\)/, 'the file is read before any screen offers a slot');
});

test('Options → Journeys: Save journey to… beside Export on healthy slots, Load journey from… and the one-line hint', () => {
  const menu = src('menu-options.ts');
  assert.match(menu, /uiButton\("Export",[^\n]*?\),uiButton\("Save journey to…",function\(\)\{saveJourneyTo\(meta\.slot,this\)\}\)\);/);
  assert.match(menu, /optionsBody\.append\(renderProgressionToggle\(\)\);optionsBody\.append\(shareSection\(\)\);/);
  assert.equal(SHARE_SAVES.line, 'Save to Google Drive (or any folder) on one device, then Load from it on another.');
  assert.match(menu, /exportJourney\(slot,\{validate:true\}\)/, 'only a journey that loads is sent');
  // Replace needs its own screen naming the slot; Load on an empty slot goes straight in.
  assert.match(menu, /if\(meta\.empty\)return commitLoad\(read,meta,active\);renderReplaceConfirm\(read,meta,active\)/);
  assert.match(menu, /heading\.textContent=`Replace \$\{meta\.name\} in slot \$\{meta\.slot\}\?`/);
  assert.match(menu, /uiButton\(`Replace slot \$\{meta\.slot\}`/);
});

test('Save and load use no network and never reach the Proving Ground', () => {
  const menu = src('menu-options.ts'), persistence = src('persistence.ts');
  const block = menu.slice(menu.indexOf('// Save and load through Drive'), menu.indexOf('async function renderJourneys'));
  const persistenceBlock = persistence.slice(persistence.indexOf('// Save and load through Drive'), persistence.indexOf('export async function recoverJourney'));
  for (const code of [block, persistenceBlock]) for (const net of [/fetch\(/, /XMLHttpRequest/, /sendBeacon/, /WebSocket/, /https?:\/\//, /googleapis/, /gapi/]) assert.doesNotMatch(code, net);
  const pg = readdirSync(new URL('../src/', import.meta.url)).filter((f) => /^proving-ground.*\.ts$/.test(f));
  assert.ok(pg.length > 3);
  for (const f of pg) { const code = src(f); assert.doesNotMatch(code, /menu-options|shareJourneyText|readJourneyFile|importJourney|Save journey to|Load journey from/, f); }
  const page = readFileSync(new URL('../proving-ground/index.html', import.meta.url), 'utf8');
  assert.doesNotMatch(page, /saveJourneyTo|loadJourneyFrom|menu-options/);
});

test('a large journey (about 12 MB): exported, read, loaded over a slot and read back intact, with timings', { timeout: 120000 }, async () => {
  const ctl = fakeStorage(), P = await freshPersistence();
  const big = freshSave(); big.seed = 'BIG-SHARE'; big.name = 'Big';
  const area = (i) => ({ encounterVersion: 2, leftAt: i, enemies: Array.from({ length: 12 }, (_, n) => ({ id: `e-${i}-${n}`, kind: 'ashling', x: n + .25, y: 7.5, hp: 12, maxHp: 30, dead: n % 3 === 0, traits: ['keen'], ai: { homeX: 3, homeY: 7, mode: 'patrol' }, futureField: { kept: [1, 2] } })), objects: Object.fromEntries(Array.from({ length: 16 }, (_, n) => [`env-tree-${i}-${n}`, { state: n % 3 ? 'standing' : 'felled', hits: {} }])), projectiles: [], effects: [], eliteHazards: [] });
  big.session.areas = Object.fromEntries(Array.from({ length: 1500 }, (_, i) => [`overworld:${i % 60}:${Math.floor(i / 60)}:g1`, area(i)]));
  const want = migrateSave(structuredClone(big));
  await P.importJourney(1, exportText(want)); await P.importJourney(2, exportText(plain('OTHER')));
  let t = performance.now(); const text = await P.exportJourney(1, { validate: true }); const exportMs = performance.now() - t;
  assert.ok(text.length > 11e6, `about 12 MB of JSON (${(text.length / 1e6).toFixed(1)} MB)`);
  t = performance.now(); const read = P.readJourneyFile(text); const readMs = performance.now() - t;
  t = performance.now(); await P.importJourney(2, read, true); const writeMs = performance.now() - t;
  P.setActiveSlot(2); const back = await P.loadSave();
  assert.equal(Object.keys(back.session.areas).length, 1500);
  assert.deepEqual(back.session.areas['overworld:7:3:g1'], want.session.areas['overworld:7:3:g1']);
  assert.equal(ctl.data.get('recovery:2:1').seed, 'OTHER');
  console.log(`# share-saves big journey: ${(text.length / 1e6).toFixed(1)} MB JSON; export (read + validate + stringify) ${Math.round(exportMs)} ms; read file (parse + validate) ${Math.round(readMs)} ms; write into the slot ${Math.round(writeMs)} ms`);
});

// ---------------------------------------------------------------- Restore previous (Tim, 2026-12-21)
const strip = (s) => ({ ...s, updatedAt: 0, session: { ...s.session, mainStamp: 0 } }); // the write stamp changes with every write
test('Restore previous: shown only when the slot has a healthy recovery copy; reading it writes nothing', async () => {
  const ctl = fakeStorage(), P = await freshPersistence();
  await P.importJourney(1, exportText(plain('ONLY', { name: 'Only', level: 3 })));
  assert.equal(await P.previousJourney(1), null, 'a fresh slot has no copy'); assert.equal(await P.previousJourney(2), null);
  await P.importJourney(1, exportText(plain('NEWER', { name: 'Newer', level: 8 })), true);
  const before = structuredClone([...ctl.data]);
  const prev = await P.previousJourney(1);
  assert.deepEqual({ ...prev, updatedAt: 0 }, { name: 'Only', seed: 'ONLY', level: 3, playSeconds: 0, updatedAt: 0, ident: `ONLY|${prev.updatedAt}` }); assert.ok(prev.updatedAt > 0);
  assert.deepEqual([...ctl.data], before, 'the card reads the copy without writing');
  ctl.data.set('recovery:1:1', { seed: 'BAD', version: 99 }); ctl.data.delete('recovery-summary:1'); assert.equal(await P.previousJourney(1), null, 'a damaged copy offers no button');
  const menu = src('menu-options.ts');
  assert.match(menu, /const prev=await previousJourney\(meta\.slot\);if\(prev\)\{[^\n]*uiButton\("Restore previous",\(\)=>renderRestoreConfirm\(meta,prev,active\)\)/, 'the button only with a copy, on healthy cards');
  assert.match(menu, /`Previous: \$\{previousText\(prev\)\}`/);
});

test('Restore previous: a swap keeps both journeys, and restoring twice gives the original back', async () => {
  const ctl = fakeStorage(), P = await freshPersistence();
  const a = plain('JOURNEY-A', { name: 'A', level: 10, futureTopLevel: { kept: 1 } }), b = plain('JOURNEY-B', { name: 'B', level: 20 });
  await P.importJourney(1, exportText(a)); await P.importJourney(1, exportText(b), true);
  const wantA = strip(ctl.data.get('recovery:1:1')), wantB = strip(ctl.data.get('journey:1'));
  await P.restorePreviousJourney(1);
  assert.equal(ctl.data.get('journey:1').seed, 'JOURNEY-A'); assert.equal(ctl.data.get('recovery:1:1').seed, 'JOURNEY-B');
  assert.deepEqual(ctl.data.get('journey:1').futureTopLevel, { kept: 1 }, 'unknown fields survive the swap');
  assert.equal(ctl.data.has('restoring:1'), false, 'the in-between copy is removed once both are stored');
  await P.restorePreviousJourney(1);
  assert.deepEqual(strip(ctl.data.get('journey:1')), wantB, 'restoring twice: the original is back'); assert.deepEqual(strip(ctl.data.get('recovery:1:1')), wantA);
  P.setActiveSlot(1); assert.equal((await P.loadSave()).name, 'B');
  // A slot with no copy, or a damaged current journey, refuses and changes nothing.
  await P.importJourney(2, exportText(plain('LONE'))); const before = structuredClone([...ctl.data]);
  await assert.rejects(P.restorePreviousJourney(2), /no previous journey/); assert.deepEqual([...ctl.data], before);
  ctl.data.set('journey:3', { seed: 'BROKEN', version: 99 }); ctl.data.set('recovery:3:1', structuredClone(a)); const before3 = structuredClone([...ctl.data]);
  await assert.rejects(P.restorePreviousJourney(3), /Recover/); assert.deepEqual([...ctl.data], before3);
});

test('Restore previous: the slot in play is flushed, its autosave held, then the page reloads', async () => {
  const ctl = fakeStorage(), P = await freshPersistence();
  await P.importJourney(1, exportText(plain('OLDER', { level: 4 }))); await P.importJourney(1, exportText(plain('PLAYING', { level: 9 })), true);
  P.setActiveSlot(1); const playing = await P.loadSave();
  await P.restorePreviousJourney(1, { hold: true });
  playing.level = 99; await P.saveGame(playing); await P.flushSaves();
  assert.equal(ctl.data.get('journey:1').seed, 'OLDER', 'the journey in memory never writes over the restored one');
  assert.equal(ctl.data.get('recovery:1:1').seed, 'PLAYING');
  const confirm = src('menu-options.ts').match(/function renderRestoreConfirm[^]*?\n\}/)[0];
  assert.match(confirm, /if\(inPlay\)\{await persist\(\);await flushSaves\(\)\}await restorePreviousJourney\(meta\.slot,\{hold:inPlay,expect:prev\.ident\}\)\}\);[^\n]*if\(inPlay\)\{location\.reload\(\);return\}/);
  assert.match(confirm, /`Restore \$\{previousText\(prev\)\} into slot \$\{meta\.slot\}\? The current journey \(\$\{meta\.name\}, lvl \$\{meta\.level\}\) is kept as the recovery copy\./);
  // Cancel only goes back to the list: no storage call on that path.
  assert.match(confirm, /uiButton\("Cancel",\(\)=>renderOptions\("Journeys"\)\)/);
  for (const f of readdirSync(new URL('../src/', import.meta.url)).filter((f) => /^proving-ground.*\.ts$/.test(f))) assert.doesNotMatch(src(f), /restorePreviousJourney|previousJourney|Restore previous/, f);
});

// ---------------------------------------------------------------- Journey safety (pre-publish review of 1343)
const where = (ctl, seed) => [...ctl.data].filter(([k, v]) => (v?.seed ?? v?.previous?.seed) === seed && !k.includes('::') && !k.startsWith('recovery-summary:')).map(([k]) => k).sort();
async function swapPair(seedA = 'A', seedB = 'B') {
  const ctl = fakeStorage(), P = await freshPersistence();
  await P.importJourney(1, exportText(plain(seedA, { name: seedA, level: 3 }))); await P.importJourney(1, exportText(plain(seedB, { name: seedB, level: 7 })), true);
  return { ctl, P };
}
test('journey safety: a restore stopped after the slot write is finished on the next load; one stopped before it is rolled back', async () => {
  { // the copy (A) reached the slot; writing B as the recovery copy failed
    const { ctl, P } = await swapPair();
    ctl.failPut = (k) => k === 'recovery:1:1';
    await P.restorePreviousJourney(1, { hold: true }); // the slot write landed: the page reloads and the next load finishes it
    ctl.failPut = null;
    assert.deepEqual(where(ctl, 'A'), ['journey:1', 'recovery:1:1']); assert.deepEqual(where(ctl, 'B'), ['restoring:1'], 'B is only staged');
    const Q = await freshPersistence(); Q.setActiveSlot(1); const back = await Q.loadSave();
    assert.equal(back.seed, 'A'); assert.deepEqual(where(ctl, 'B'), ['recovery:1:1']); assert.equal(ctl.data.has('restoring:1'), false);
    assert.equal((await Q.previousJourney(1)).seed, 'B', 'the card shows B as the copy');
  }
  { // the slot write failed: nothing moved, the staging record goes, the error is reported
    const { ctl, P } = await swapPair();
    ctl.failPut = (k) => k === 'journey:1';
    await assert.rejects(P.restorePreviousJourney(1), /quota/); ctl.failPut = null;
    assert.deepEqual(where(ctl, 'B'), ['journey:1']); assert.deepEqual(where(ctl, 'A'), ['recovery:1:1']); assert.equal(ctl.data.has('restoring:1'), false);
  }
  { // the staging write failed: nothing changed at all
    const { ctl, P } = await swapPair(); const before = structuredClone([...ctl.data]);
    ctl.failPut = (k) => k === 'restoring:1';
    await assert.rejects(P.restorePreviousJourney(1)); ctl.failPut = null;
    assert.deepEqual([...ctl.data], before);
  }
  { // a 1343 staging record (the bare journey) whose slot no longer holds it: B is kept aside, never dropped
    const { ctl, P } = await swapPair();
    const b = ctl.data.get('journey:1'); ctl.data.set('restoring:1', structuredClone(b));
    ctl.data.set('journey:1', { ...structuredClone(ctl.data.get('recovery:1:1')), updatedAt: 12345 });
    await P.listJourneySlots();
    assert.equal(ctl.data.has('restoring:1'), false); assert.equal(where(ctl, 'B').filter((k) => k.startsWith('damaged:1:')).length, 1, 'kept as damaged:1:<time>');
    assert.deepEqual(where(ctl, 'A').sort(), ['journey:1', 'recovery:1:1']);
  }
});

test('journey safety: a second Restore with a swap pending finishes that swap first and loses nothing', async () => {
  const { ctl, P } = await swapPair();
  ctl.failPut = (k) => k === 'recovery:1:1';
  await P.restorePreviousJourney(1); ctl.failPut = null; // pending: A in the slot, B staged
  await P.restorePreviousJourney(1); // settles (B becomes the copy) and swaps back
  assert.deepEqual(where(ctl, 'B'), ['journey:1']); assert.deepEqual(where(ctl, 'A'), ['recovery:1:1']); assert.equal(ctl.data.has('restoring:1'), false);
  await P.restorePreviousJourney(1);
  assert.deepEqual(where(ctl, 'A'), ['journey:1']); assert.deepEqual(where(ctl, 'B'), ['recovery:1:1']);
  // A copy that changed since the card showed it is refused.
  await assert.rejects(P.restorePreviousJourney(1, { expect: 'B|1' }), /changed/); assert.deepEqual(where(ctl, 'A'), ['journey:1']);
});

for (const kind of ['Load', 'Restore']) test(`journey safety: a failed in-play ${kind} releases the autosave hold, and autosave works after`, async () => {
  const { ctl, P } = await swapPair('OLDER', 'PLAYING'); P.setActiveSlot(1); const playing = await P.loadSave();
  ctl.failPut = (k) => k === 'journey:1';
  const op = kind === 'Load' ? P.importJourney(1, P.readJourneyFile(exportText(plain('FILE'))), true, { hold: true }) : P.restorePreviousJourney(1, { hold: true });
  assert.match(P.saveBlocked(1), /reloading/, 'held before the first await');
  await assert.rejects(op, /quota/); ctl.failPut = null;
  assert.equal(P.saveBlocked(1), null, 'the hold is released');
  assert.equal(ctl.data.get('journey:1').seed, 'PLAYING');
  playing.level = 77; await P.saveGame(playing); await P.flushSaves();
  assert.equal(ctl.data.get('journey:1').level, 77, 'autosave writes again');
  assert.equal(ctl.data.has('restoring:1'), false);
  const menu = src('menu-options.ts');
  assert.match(menu, new RegExp(`Nothing was ${kind === 'Load' ? 'loaded' : 'restored'}: \\$\\{error\\?\\.message\\|\\|error\\} Slot \\$\\{meta\\.slot\\} is unchanged\\$\\{inPlay&&!saveBlocked\\(\\)\\?" and autosave is on":""\\}\\.`));
});

test('journey safety: the hold is set before any await, and a refused Load (occupied slot, bad file) releases it', async () => {
  const { P } = await swapPair(); P.setActiveSlot(1);
  const pending = P.importJourney(1, exportText(plain('X')), false, { hold: true });
  assert.ok(P.saveBlocked(1)); await assert.rejects(pending, /explicitly replace/); assert.equal(P.saveBlocked(1), null);
  await assert.rejects(P.importJourney(1, 'not json', true, { hold: true }), /could not be read/); assert.equal(P.saveBlocked(1), null);
  const src1 = src('persistence.ts');
  assert.match(src1, /export async function importJourney\(slot,text,replace=false,options=\{\}\)\{const hold=holdSlot\(/);
  assert.match(src1, /export async function restorePreviousJourney\(slot,options=\{\}\)\{const hold=holdSlot\(/);
});

test('journey safety: the Journeys card reads a small summary, not the whole recovery copy', async () => {
  const { ctl, P } = await swapPair();
  assert.equal(ctl.data.get('recovery-summary:1').ident, `A|${ctl.data.get('recovery:1:1').updatedAt}`);
  const before = structuredClone([...ctl.data]); const prev = await P.previousJourney(1);
  assert.equal(prev.seed, 'A'); assert.deepEqual([...ctl.data], before);
  ctl.data.delete('recovery:1:1'); assert.equal((await P.previousJourney(1)).seed, 'A', 'answered from the summary alone');
});

// ---------------------------------------------------------------- Restore race (pre-publish review of 1348)
// The slot write is held back after the staging record is stored, so another caller runs while B is staged and still in the slot.
function holdSlotWrite(ctl) {
  let release = null, reached; const atSlot = new Promise((r) => { reached = r; });
  ctl.gate = (k) => { if (release || !k.startsWith('journey:1') || !ctl.data.has('restoring:1')) return null; reached(); return new Promise((r) => { release = r; }); };
  return { atSlot, release: () => release() };
}
test('journey safety: the Journeys list and card read mid-restore leave the swap alone, and B ends as recovery copy 1', async () => {
  const { ctl, P } = await swapPair(); const held = holdSlotWrite(ctl);
  const restore = P.restorePreviousJourney(1);
  await held.atSlot;
  await P.listJourneySlots(); const prev = await P.previousJourney(1); // what Cancel or an Options tab does (renderJourneys)
  assert.equal(prev.seed, 'A', 'the card still shows the copy');
  assert.equal(ctl.data.get('restoring:1')?.previous?.seed, 'B', 'the staging record is not settled from under the restore');
  held.release(); await restore;
  assert.deepEqual(where(ctl, 'A'), ['journey:1']); assert.deepEqual(where(ctl, 'B'), ['recovery:1:1']); assert.equal(ctl.data.has('restoring:1'), false);
  assert.equal((await P.previousJourney(1)).seed, 'B', 'the card offers B back');
  await assert.rejects(Promise.all([P.restorePreviousJourney(1), P.restorePreviousJourney(1)]), /already running/, 'one restore per slot at a time');
});

test('journey safety: another page settling the staging record away mid-restore still leaves B as recovery copy 1', async () => {
  const { ctl, P } = await swapPair(); const held = holdSlotWrite(ctl);
  const restore = P.restorePreviousJourney(1);
  await held.atSlot;
  const other = await freshPersistence(); await other.listJourneySlots(); // a second tab loading: B is still in the slot, so it rolls back
  assert.equal(ctl.data.has('restoring:1'), false, 'the other page deleted the staging record');
  held.release(); await restore;
  assert.deepEqual(where(ctl, 'A'), ['journey:1']); assert.deepEqual(where(ctl, 'B'), ['recovery:1:1'], 'B is kept, not lost');
  assert.equal(ctl.data.get('recovery-summary:1').ident, `B|${ctl.data.get('recovery:1:1').updatedAt}`, 'the summary matches the copy');
  assert.equal(ctl.data.has('restoring:1'), false);
  const Q = await freshPersistence(); Q.setActiveSlot(1); assert.equal((await Q.loadSave()).seed, 'A'); assert.equal((await Q.previousJourney(1)).seed, 'B');
  // a copy 1 that is neither journey is kept aside, never overwritten
  { const { ctl, P } = await swapPair(); const held = holdSlotWrite(ctl);
    const restore = P.restorePreviousJourney(1); await held.atSlot;
    const other = await freshPersistence(); await other.listJourneySlots(); ctl.data.set('recovery:1:1', plain('STRANGER'));
    held.release(); await restore;
    assert.deepEqual(where(ctl, 'B'), ['recovery:1:1']); assert.equal(where(ctl, 'STRANGER').filter((k) => k.startsWith('damaged:1:')).length, 1); }
});

test('journey safety: mid-restore the Journeys screen cannot be re-rendered from a tab or Cancel', () => {
  const menu = src('menu-options.ts'), confirm = menu.match(/function renderRestoreConfirm[^]*?\n\}/)[0];
  assert.match(menu, /uiButton\(OPTION_LABELS\[name\]\|\|name,\(\)=>journeyOperation\.busy\?optionMessage\([^)]*\):renderOptions\(name\)\)/);
  assert.match(confirm, /async\(\)=>\{yes\.disabled=true;cancel\.disabled=true;/);
  assert.match(src('persistence.ts'), /async function settleRestore\(slot,own=false\)\{if\(!own&&restoringSlots\.has\(slot\)\)return"busy";/);
});
