// The soundtrack plays as a playlist (Tim, 2026-12-30: "the music is getting a little bit repetitive ... we should just be rotating
// through the songs ... a playlist"). Ordinary play shuffles every song that is not a dedicated theme, without repeats until all have
// played, never the same song twice running; boss, beast and troupe themes and the dino duel's hush take over as before, and the
// playlist goes on with its next track after them. soundtrack-director.ts PLAYLIST, Playlist, shuffleOrder, MusicDirector.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SONGS, TOWN_SONGS, ENCOUNTER_SONGS, barSeconds } from '../src/soundtrack-songs.ts';
import { MusicDirector, PLAYLIST, DIRECTOR, TROUPE, BOSS_THEMES, Playlist, shuffleOrder, playlistSongs, townPlaylistSongs, townOnlySongs, dedicatedSong, readPlaylistState, nowPlayingCue } from '../src/soundtrack-director.ts';
import { seededRandom, createSoundtrack } from '../src/soundtrack.ts';

const base = { context: 'day', chapter: 1, engaged: 0, near: 0, foeHp: 0, playerHp: 100, dead: false, boss: null, bossDefeated: false, duel: false, duelFall: null, troupe: false, checkpoint: null, region: null, atHome: false };
const GENERAL = playlistSongs();
const TOWN = ['wellSquare', 'lanternCross', 'lamplighter', 'hearthsmoke'];
// Every song the director chose, in order, from `from` to `to` s, reading `snap(t)` four times a second.
function walk(d, from, to, snap = () => base, log = []) {
  for (let t = from; t < to; t += .25) { const out = d.update(snap(t), t); if (out.songId !== log.at(-1)?.id) log.push({ id: out.songId, t, change: out.change }); }
  return log;
}

test('the lists: the playlist is every song that is not a dedicated theme; towns keep their own rotation', () => {
  for (const id of GENERAL) assert.ok(SONGS[id] && !SONGS[id].boss && !SONGS[id].encounter, id);
  for (const song of Object.values(SONGS)) if (!dedicatedSong(song) && !TOWN_SONGS[song.id]) assert.ok(GENERAL.includes(song.id), `${song.id} is in the playlist`);
  for (const id of Object.values(BOSS_THEMES)) assert.ok(!GENERAL.includes(id) && dedicatedSong(SONGS[id]), `${id} is a boss's own`);
  for (const id of [...TROUPE.songs, ...Object.keys(ENCOUNTER_SONGS), 'boss']) assert.ok(!GENERAL.includes(id), `${id} is dedicated`);
  assert.deepEqual(townOnlySongs().sort(), ['lamplighter', 'wellSquare'], 'the two songs written for towns alone');
  assert.equal(GENERAL.length, 21);
  assert.deepEqual(townPlaylistSongs().sort(), TOWN.slice().sort());
  assert.deepEqual(playlistSongs(SONGS, { townTheme: false }).length, 23, 'without a town theme the town songs join the playlist');
  assert.equal(PLAYLIST.story, false, 'the playlist is the default');
});

test('shuffleOrder: a permutation, deterministic by seed, and never opening on the song that just played', () => {
  const ids = ['a', 'b', 'c', 'd', 'e'];
  for (let seed = 1; seed < 200; seed++) {
    const o = shuffleOrder(ids, seededRandom(seed), 'c');
    assert.deepEqual(o.slice().sort(), ids); assert.notEqual(o[0], 'c', `seed ${seed}`);
    assert.deepEqual(shuffleOrder(ids, seededRandom(seed), 'c'), o);
  }
  // A rand that leaves the order as it is (always the top index) would open on `last`: the opener trades places.
  assert.notEqual(shuffleOrder(['x', 'y', 'z'], () => .999999, 'x')[0], 'x');
  assert.deepEqual(shuffleOrder(['solo'], seededRandom(1), 'solo'), ['solo'], 'one song can only follow itself');
});

test('the playlist covers every non-dedicated song before any repeats, and never repeats back to back across reshuffles', () => {
  for (const seed of [1, 7, 42]) {
    const d = new MusicDirector({ seed }), n = GENERAL.length;
    // Long enough for five full passes; dungeons, the sea and the sky change nothing (only a town has its own rotation).
    const contexts = ['day', 'dungeon', 'sea', 'dusk', 'deep', 'sky', 'halls'];
    const log = walk(d, 0, 6 * n * 200, (t) => ({ ...base, context: contexts[Math.floor(t / 500) % contexts.length] }));
    const ids = log.map((e) => e.id);
    assert.ok(ids.length >= 5 * n, `${ids.length} tracks`);
    for (let pass = 0; pass + 1 <= Math.floor(ids.length / n); pass++) assert.deepEqual(ids.slice(pass * n, pass * n + n).sort(), GENERAL.slice().sort(), `seed ${seed} pass ${pass}: every song once`);
    for (let i = 1; i < ids.length; i++) assert.notEqual(ids[i], ids[i - 1], `seed ${seed}: no back-to-back repeat at ${i}`);
    for (const e of log.slice(1)) assert.equal(e.change, 'rotate');
    // Each track plays its length (PLAYLIST.bars of its own bars), then the next comes in.
    for (let i = 1; i < log.length - 1; i++) { const want = barSeconds(SONGS[log[i].id]) * PLAYLIST.bars, got = log[i + 1].t - log[i].t; assert.ok(got >= want && got <= want + .5, `${log[i].id}: ${got} s for ${want}`); }
  }
  assert.deepEqual(walk(new MusicDirector({ seed: 3 }), 0, 3000), walk(new MusicDirector({ seed: 3 }), 0, 3000), 'the same seed, the same order');
  assert.notDeepEqual(walk(new MusicDirector({ seed: 3 }), 0, 3000).map((e) => e.id), walk(new MusicDirector({ seed: 4 }), 0, 3000).map((e) => e.id), 'the seed matters');
});

test('a track that has run its length waits for a calm moment, at most PLAYLIST.patience s', () => {
  const d = new MusicDirector({ seed: 2 }); d.update(base, 0);
  const first = d.songId, len = barSeconds(SONGS[first]) * PLAYLIST.bars, fight = { ...base, engaged: 5, foeHp: 500 };
  walk(d, .25, len + 10, () => fight);
  assert.equal(d.songId, first, 'mid-fight past its length: still the same track');
  walk(d, len + 10, len + PLAYLIST.patience + 1, () => fight);
  assert.notEqual(d.songId, first, 'after the patience it moves on anyway');
  const e = new MusicDirector({ seed: 2 }); e.update(base, 0);
  walk(e, .25, len + 1);
  assert.notEqual(e.songId, first, 'calm: at its length');
});

test('dedicated themes take over, and the playlist resumes with its next track, not the one it left', () => {
  const d = new MusicDirector({ seed: 5 });
  walk(d, 0, 30);
  const before = d.songId, at = d.general.at, nextUp = d.general.order[at + 1];
  // A world beast.
  walk(d, 30, 50, () => ({ ...base, boss: { id: 'b', kind: 'briarStag' }, engaged: 1, foeHp: 500 }));
  assert.equal(d.songId, 'briarHunt'); assert.equal(d.general.at, at, 'the playlist waits under the theme');
  walk(d, 50, 50 + DIRECTOR.bossLinger + 1);
  assert.equal(d.songId, nextUp); assert.notEqual(d.songId, before); assert.equal(d.general.at, at + 1);
  // A lemur troupe.
  const after = d.general.order[d.general.at + 1];
  walk(d, 60, 70, () => ({ ...base, troupe: 't1' }));
  assert.ok(TROUPE.songs.includes(d.songId));
  walk(d, 70, 70 + TROUPE.linger + 1);
  assert.equal(d.songId, after, 'after the troupe, the next track');
  // The dino duel: hushed, and the playlist does not move under the hush, however long it lasts.
  const held = d.songId, place = d.general.at;
  walk(d, 80, 80 + 400, () => ({ ...base, duel: true }));
  assert.equal(d.songId, held); assert.equal(d.general.at, place); assert.equal(d.update({ ...base, duel: true }, 481).hush, 0);
  // A town: its own rotation, and leaving it goes on with the general playlist's next track.
  const g = d.general.order[d.general.at + 1];
  walk(d, 500, 520, () => ({ ...base, context: 'town' }));
  assert.ok(TOWN.includes(d.songId), d.songId);
  walk(d, 520, 530);
  assert.equal(d.songId, g);
  // With townTheme off a town plays the playlist like anywhere.
  const n = new MusicDirector({ seed: 5, townTheme: false });
  walk(n, 0, 10, () => ({ ...base, context: 'town' }));
  assert.ok(playlistSongs(SONGS, { townTheme: false }).includes(n.songId)); assert.equal(n.list, n.general);
});

test('Next track: moves the playlist on within a bar; nothing while a theme holds the music or in story mode', () => {
  const d = new MusicDirector({ seed: 6 }); walk(d, 0, 10);
  const first = d.songId, nextUp = d.general.order[d.general.at + 1];
  assert.equal(d.skip(10), nextUp); assert.equal(d.songId, nextUp);
  const out = d.update(base, 10.25); assert.equal(out.songId, nextUp); assert.equal(out.change, 'skip'); assert.notEqual(out.songId, first);
  walk(d, 11, 20, () => ({ ...base, boss: { id: 'b', kind: 'ashenMoth' }, engaged: 1, foeHp: 9 }));
  assert.equal(d.skip(20), null, 'a boss theme holds'); assert.equal(d.songId, BOSS_THEMES.ashenMoth);
  assert.equal(new MusicDirector({ story: true }).skip(0), null);
});

test('story mode (PLAYLIST.story) brings back the place-and-chapter choice', () => {
  const d = new MusicDirector({ seed: 1, story: true });
  assert.equal(d.update(base, 0).songId, 'roadOut', 'a journey opens on The Road Out');
  assert.equal(d.update({ ...base, context: 'dungeon' }, 1).songId, 'underhollow', 'a place picks its own opener');
});

test('the playlist survives a reload: the stored record goes on with the next track; a stale record reshuffles', () => {
  let stored = null;
  const d = new MusicDirector({ seed: 8, onPlaylist: (r) => { stored = JSON.stringify(r); } });
  walk(d, 0, 2000);
  const heard = d.songId, rec = readPlaylistState(stored);
  assert.equal(rec.v, 1); assert.equal(rec.general.last, heard);
  // A new session (any seed) goes on where the last left off: the next track, then the rest of the same order.
  const e = new MusicDirector({ seed: 99, playlist: rec });
  e.update(base, 0);
  assert.equal(e.songId, rec.general.order[rec.general.at + 1]); assert.notEqual(e.songId, heard);
  assert.deepEqual(e.general.order, rec.general.order);
  // At the end of a pass the reload reshuffles, never opening on the song that played last.
  const end = { v: 1, general: { order: GENERAL.slice(), at: GENERAL.length - 1, last: GENERAL.at(-1) }, town: null };
  for (let seed = 1; seed < 40; seed++) { const f = new MusicDirector({ seed, playlist: end }); f.update(base, 0); assert.notEqual(f.songId, GENERAL.at(-1)); }
  // A record from another release (a song added or gone) or a broken one starts a fresh shuffle, still past its last known song.
  const stale = { v: 1, general: { order: GENERAL.slice(1), at: 3, last: GENERAL[4] } };
  for (let seed = 1; seed < 40; seed++) { const f = new MusicDirector({ seed, playlist: stale }); f.update(base, 0); assert.notEqual(f.songId, GENERAL[4]); assert.equal(f.general.order.length, GENERAL.length); }
  for (const bad of ['', 'nope', '{"v":2}', 'null', '[1,2]']) assert.equal(readPlaylistState(bad), null, bad);
  const p = new Playlist(['a', 'b'], seededRandom(1), { order: ['a', 'zz'], at: 0, last: 'zz' });
  assert.equal(p.at, -1); assert.equal(p.last, null, 'unknown ids are dropped');
  // main.ts keeps it on the device under PLAYLIST.storeKey, not in the save.
  const src = readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8');
  assert.match(src, /readPlaylistState\(localStorage\.getItem\(PLAYLIST\.storeKey\)\)/);
  assert.match(src, /localStorage\.setItem\(PLAYLIST\.storeKey, JSON\.stringify\(record\)\)/);
});

// The engine end to end, through a small fake AudioContext (as tests/town-music.test.ts builds it).
class FakeParam { constructor(ctx, value = 0) { this.ctx = ctx; this.value = value; } setValueAtTime() { return this; } linearRampToValueAtTime() { return this; } exponentialRampToValueAtTime() { return this; } setTargetAtTime() { return this; } cancelScheduledValues() { return this; } }
class FakeNode { constructor(ctx) { this.ctx = ctx; } connect(n) { return n; } disconnect() {} }
class FakeSource extends FakeNode { constructor(ctx) { super(ctx); this.stopAt = null; this.ended = false; this.onended = null; ctx.made++; ctx.sources.push(this); } start() {} stop(t = this.ctx.currentTime) { this.stopAt = t; } }
class FakeContext {
  constructor() { this.currentTime = 0; this.sampleRate = 8000; this.sources = []; this.made = 0; this.destination = new FakeNode(this); }
  createGain() { const n = new FakeNode(this); n.gain = new FakeParam(this, 1); return n; }
  createOscillator() { const n = new FakeSource(this); n.frequency = new FakeParam(this, 440); n.detune = new FakeParam(this, 0); return n; }
  createBiquadFilter() { const n = new FakeNode(this); n.frequency = new FakeParam(this, 350); n.Q = new FakeParam(this, 1); return n; }
  createDelay() { const n = new FakeNode(this); n.delayTime = new FakeParam(this, 0); return n; }
  createBufferSource() { return new FakeSource(this); }
  createBuffer(channels, length) { const data = Array.from({ length: channels }, () => new Float32Array(length)); return { length, getChannelData: (c) => data[c] }; }
  createConvolver() { return new FakeNode(this); }
  advance(t) { this.currentTime = t; for (const s of this.sources) if (!s.ended && s.stopAt != null && s.stopAt <= t) { s.ended = true; s.onended?.(); } this.sources = this.sources.filter((s) => !s.ended); }
}

test('in the engine: each track is heard and titled once, with a crossfade; muted, nothing plays and the playlist waits', () => {
  const ctx = new FakeContext(), titles = [], switches = [], memo = {}, on = { muted: false, level: .5, enabled: true, duel: 'off', paused: false };
  const eng = createSoundtrack(ctx, { timer: false, seed: 5, onEvent: (e) => { if (e.type === 'switch') switches.push(e); if (e.type === 'start' || e.type === 'switch') { const cue = nowPlayingCue(memo, on, e); if (cue) titles.push(cue.title); } } });
  const d = new MusicDirector({ seed: 3 });
  let started = false, muted = false;
  // As main.ts directMusic: muted, the director is not read at all and the engine schedules nothing.
  const play = (from, to) => { for (let t = from; t < to; t += .25) { ctx.advance(t); if (!muted) { eng.setTarget(d.update(base, t)); if (!started) { eng.start(); started = true; } } eng.tick(t); } };
  play(0, 700);
  assert.ok(switches.length >= 2, `${switches.length} switches`);
  for (const s of switches) { assert.equal(s.change, 'rotate'); assert.notEqual(s.from, s.to); }
  assert.equal(new Set(titles).size, titles.length, 'every title once');
  assert.ok(eng.decks.length <= 3);
  // Muted: not one note, and the playlist does not move on, however long.
  const at = d.general.at, song = d.songId; muted = true; eng.setMuted(true);
  const made = ctx.made; play(700, 1400);
  assert.equal(ctx.made, made, 'muted: nothing scheduled'); assert.equal(d.general.at, at); assert.equal(d.songId, song);
  // The director never touches the volume: its output names a song and an intensity, nothing of the mix.
  const out = d.update(base, 1400);
  for (const k of ['volume', 'gain', 'level', 'muted']) assert.ok(!(k in out), k);
  const src = readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8');
  assert.match(src, /if \(!soundtrack \|\| !director \|\| muted \|\| !audio\) return;/, 'muted, the director is not run');
  assert.match(src, /musicBus\.gain\.value = AUDIO_MIX\.music \* settings\.musicVolume;/, 'Music volume still sets the bus');
});
