// The sky and the sea's music (Tim, 2026-12-18): Thunderbelly's The Bombardier's March, the Aeromantle's Ink and Ether (with its sea and
// aloft forms) and their duet, Brass and Brine (soundtrack-songs.ts BOSS_SONGS), chosen by soundtrack-director.ts (BOSS_THEMES,
// SKY_SEA_MUSIC), and the Hushfall's swell (STINGERS.hushfall).
import test from 'node:test';
import assert from 'node:assert/strict';
import { SONGS, STINGERS, LINER_NOTES, validateSong, stingerSeconds } from '../src/soundtrack-songs.ts';
import { createSoundtrack, SOUNDTRACK } from '../src/soundtrack.ts';
import { MusicDirector, DIRECTOR, BOSS_THEMES, SKY_SEA_MUSIC, bossSongFor, sampleMusic } from '../src/soundtrack-director.ts';

const WHALE = 'ballastAndThunder', OCTO = 'farAboveTheTide', SEA = 'farAboveTheTideSea', SKY = 'farAboveTheTideAloft', DUET = 'brassAndBrine';

class FakeParam {
  constructor(ctx, value = 0) { this.ctx = ctx; this.value = value; }
  at(v, t) { if (!Number.isFinite(t) || !Number.isFinite(v)) throw new Error(`bad ${v} @ ${t}`); if (t < this.ctx.currentTime - 1e-9) this.ctx.pastParams++; return this; }
  setValueAtTime(v, t) { return this.at(v, t); }
  linearRampToValueAtTime(v, t) { return this.at(v, t); }
  exponentialRampToValueAtTime(v, t) { if (!(v > 0)) throw new Error('exponential ramp to zero'); return this.at(v, t); }
  setTargetAtTime(v, t) { return this.at(v, t); }
  cancelScheduledValues() { return this; }
}
class FakeNode { constructor(ctx, kind) { this.ctx = ctx; this.kind = kind; } connect(n) { return n; } disconnect() { this.disconnected = true; } }
class FakeSource extends FakeNode {
  constructor(ctx, kind) { super(ctx, kind); this.startAt = null; this.stopAt = null; this.ended = false; this.onended = null; ctx.sources.push(this); }
  start(t = 0) { if (t < this.ctx.currentTime - 1e-9) this.ctx.pastStarts++; this.startAt = t; }
  stop(t = this.ctx.currentTime) { this.stopAt = t; }
}
class FakeContext {
  constructor() { this.currentTime = 0; this.sampleRate = 8000; this.sources = []; this.pastStarts = 0; this.pastParams = 0; this.destination = new FakeNode(this, 'destination'); }
  createGain() { const n = new FakeNode(this, 'gain'); n.gain = new FakeParam(this, 1); return n; }
  createOscillator() { const n = new FakeSource(this, 'osc'); n.frequency = new FakeParam(this, 440); n.detune = new FakeParam(this, 0); return n; }
  createBiquadFilter() { const n = new FakeNode(this, 'filter'); n.frequency = new FakeParam(this, 350); n.Q = new FakeParam(this, 1); return n; }
  createDelay() { const n = new FakeNode(this, 'delay'); n.delayTime = new FakeParam(this, 0); return n; }
  createBufferSource() { return new FakeSource(this, 'buffer'); }
  createBuffer(channels, length) { const data = Array.from({ length: channels }, () => new Float32Array(length)); return { length, getChannelData: (c) => data[c] }; }
  createConvolver() { return new FakeNode(this, 'convolver'); }
  advance(t) { this.currentTime = t; for (const s of this.sources) if (!s.ended && s.stopAt != null && s.stopAt <= t) { s.ended = true; s.onended?.(); } }
}
const engine = (options = {}) => { const ctx = new FakeContext(); const eng = createSoundtrack(ctx, { timer: false, seed: 5, ...options }); return { ctx, eng }; };
function run(ctx, eng, from, to, each = () => {}) { for (let t = from; t < to; t += .025) { ctx.advance(t); each(t); eng.tick(t); } ctx.advance(to); }

test('the new themes validate, keep the ids their placeholders had, and carry their own titles and notes', () => {
  for (const id of [WHALE, OCTO, SEA, SKY, DUET]) {
    const song = SONGS[id];
    assert.ok(song?.boss, id); assert.deepEqual(validateSong(song), [], id);
    assert.ok(song.bpm <= 84 && song.bpm >= 58, id);
    const note = LINER_NOTES.find((n) => n.id === id);
    assert.ok(note && note.title === song.name && note.beast && note.story.length > 80 && note.menace, id);
    assert.ok(!/placeholder|provisional/i.test(note.story), `${id}: no longer a placeholder`);
  }
  assert.equal(SONGS[WHALE].name, "The Bombardier's March"); assert.equal(SONGS[OCTO].name, 'Ink and Ether'); assert.equal(SONGS[DUET].name, 'Brass and Brine');
  assert.equal(BOSS_THEMES.skyWhale, WHALE); assert.equal(BOSS_THEMES.greatOctopus, OCTO);
  assert.equal(bossSongFor('greatOctopus:sea'), SEA); assert.equal(bossSongFor('greatOctopus:sky'), SKY); assert.equal(bossSongFor('greatOctopus:land'), OCTO);
  assert.equal(bossSongFor(SKY_SEA_MUSIC.duetKey), DUET);
  // The medium forms keep the octopus's lines; the duet is its own song.
  for (const id of [SEA, SKY]) { assert.equal(SONGS[id].variantOf, OCTO); assert.deepEqual(SONGS[id].motifs, SONGS[OCTO].motifs); assert.deepEqual(SONGS[id].chords, SONGS[OCTO].chords); }
  assert.ok(!SONGS[DUET].variantOf);
  // A march for the whale (brass leads, timpani in every tier), low strings for the octopus.
  assert.ok(SONGS[WHALE].leads.filter((v) => v === 'horn').length >= 2);
  for (const tier of ['calm', 'combat', 'drive']) assert.ok(SONGS[WHALE].drums[tier].timp, tier);
  assert.ok(SONGS[OCTO].leads.includes('cello') && SONGS[OCTO].tremolo > 0);
  // The duet blends them: the whale's horn and the octopus's cello trade turns; its call opens with the march's dotted rhythm, and each
  // answer crawls by half steps in sixteenths, as the octopus does.
  assert.ok(SONGS[DUET].leads.includes('horn') && SONGS[DUET].leads.includes('cello'));
  const rhythm = (notes, lo, hi) => notes.filter(([at]) => at >= lo && at < hi).map(([at, , len]) => `${at}:${len}`).join();
  assert.equal(rhythm(SONGS[DUET].motifs.a, 0, 8), rhythm(SONGS[WHALE].motifs.a, 0, 8), 'the march\'s call');
  for (const m of ['a', 'a2', 'b']) { const notes = SONGS[DUET].motifs[m]; assert.ok(notes.some(([at, st, len], i) => len === 1 && notes[i + 1] && Math.abs(notes[i + 1][1] - st) === 1), `${m}: the crawl`); }
  // The Hushfall's swell: a 2-6 s story beat with no wind in it.
  const span = Math.max(...STINGERS.hushfall.events.map(([b, , , len]) => (b + len) * 60 / STINGERS.hushfall.bpm));
  assert.ok(span >= 2 && span <= 6, `${span}`);
  assert.ok(!STINGERS.hushfall.events.some(([, inst]) => ['flute', 'recorder', 'ney'].includes(inst)));
  assert.ok(stingerSeconds(STINGERS.hushfall) > 3);
});

// The creatures as the game makes them (fields sky-whale-hooks.ts skyWhaleEngaged and octopus-hooks.ts octoEngagement read).
const whaleFoe = (extra = {}) => ({ id: 'whale-1', kind: 'skyWhale', worldBeast: 'skyWhale', boss: true, aggro: true, hp: 900, maxHp: 900, x: 10, y: 0, whaleState: 'cruise', whaleMove: null, ...extra });
const octoFoe = (extra = {}) => ({ id: 'whale-1:hatch', kind: 'greatOctopus', boss: true, aggro: true, octoEngaged: true, octoMedium: 'land', octoAir: false, hp: 600, maxHp: 600, x: 6, y: 0, ...extra });
const world = (enemies) => ({ area: 'overworld', rx: 2, ry: 2, map: { landscape: { biome: 'forest' } }, player: { x: 0, y: 0, hp: 90 }, save: { session: {} }, enemies });

test('sampleMusic: each alone is its own theme; both engaged near her is the duet; the medium colours the octopus after a hold', () => {
  assert.equal(sampleMusic(world([whaleFoe()]), {}).boss.kind, 'skyWhale');
  assert.equal(sampleMusic(world([octoFoe()]), {}).boss.kind, 'greatOctopus');
  const both = sampleMusic(world([whaleFoe(), octoFoe()]), {});
  assert.deepEqual(both.boss, { id: SKY_SEA_MUSIC.duetKey, kind: SKY_SEA_MUSIC.duetKey });
  // Not a duet: one too far, the whale not roused (or retreating), the octopus not engaged.
  assert.equal(sampleMusic(world([whaleFoe({ x: SKY_SEA_MUSIC.duetRange + 2 }), octoFoe()]), {}).boss.kind, 'greatOctopus');
  assert.notEqual(sampleMusic(world([whaleFoe({ aggro: false }), octoFoe()]), {}).boss.kind, SKY_SEA_MUSIC.duetKey);
  assert.notEqual(sampleMusic(world([whaleFoe({ retreating: true }), octoFoe()]), {}).boss.kind, SKY_SEA_MUSIC.duetKey);
  assert.equal(sampleMusic(world([whaleFoe(), octoFoe({ octoEngaged: false, aggro: false })]), {}).boss.kind, 'skyWhale');
  // Rivals: each roused against the other (setWhaleRival rouses the whale) is still the duet near her.
  assert.equal(sampleMusic(world([whaleFoe({ whaleRival: 'whale-1:hatch' }), octoFoe()]), {}).boss.kind, SKY_SEA_MUSIC.duetKey);
  // The medium: an octopus first met aloft is coloured at once; a change waits mediumHold readings.
  const memo = {};
  assert.equal(sampleMusic(world([octoFoe({ octoMedium: 'sky', octoAir: true })]), memo).boss.kind, 'greatOctopus:sky');
  let kind;
  for (let i = 1; i < SKY_SEA_MUSIC.mediumHold; i++) { kind = sampleMusic(world([octoFoe({ octoMedium: 'sea' })]), memo).boss.kind; assert.equal(kind, 'greatOctopus:sky', `held ${i}`); }
  assert.equal(sampleMusic(world([octoFoe({ octoMedium: 'sea' })]), memo).boss.kind, 'greatOctopus:sea');
  // A short hop back to land is not long enough to change it.
  for (let i = 0; i < 3; i++) sampleMusic(world([octoFoe()]), memo);
  assert.equal(sampleMusic(world([octoFoe({ octoMedium: 'sea' })]), memo).boss.kind, 'greatOctopus:sea');
  // The bomb: a swell from the tell (the move) on.
  assert.equal(sampleMusic(world([whaleFoe()]), {}).swell, false);
  assert.equal(sampleMusic(world([whaleFoe({ whaleMove: 'whaleGreatBomb' })]), {}).swell, true);
});

const play = (d, memo, foes, t0, t1, extra = (w) => w) => { let out; for (let t = t0; t < t1; t += .25) out = d.update(extra(sampleMusic(world(foes), memo)), t); return out; };

test('the director: the whale\'s theme, the duet when the octopus joins, back to the whale\'s when it goes; the dino duel and the troupe keep their places', () => {
  const d = new MusicDirector({ seed: 2 }), memo = {}, whale = whaleFoe(), octo = octoFoe();
  let out = play(d, memo, [], 0, 1);
  const before = out.songId, nextUp = d.general.order[d.general.at + 1];
  out = play(d, memo, [whale], 1, 6); assert.equal(out.songId, WHALE); assert.equal(out.change, 'boss');
  out = play(d, memo, [whale, octo], 6, 12); assert.equal(out.songId, DUET, 'the duet takes over');
  // The octopus goes back into the bay (gone from the fight): the whale's own theme again.
  out = play(d, memo, [whale], 12, 18); assert.equal(out.songId, WHALE);
  // Both gone: the boss linger, then the playlist's next track (2026-12-30: not the one it left).
  out = play(d, memo, [], 18, 18 + DIRECTOR.bossLinger + 2); assert.equal(out.songId, nextUp); assert.notEqual(out.songId, before);
  // The dino duel's hush comes first: no duet theme starts while it runs.
  const e = new MusicDirector({ seed: 2 }), m2 = {};
  play(e, m2, [], 0, 1);
  out = play(e, m2, [whaleFoe(), octoFoe()], 1, 6, (s) => ({ ...s, duel: true }));
  assert.equal(out.hush, 0); assert.notEqual(out.songId, DUET);
  // A lemur troupe about: the duet (a boss theme) still wins.
  const f = new MusicDirector({ seed: 2 }), m3 = {};
  play(f, m3, [], 0, 1);
  out = play(f, m3, [whaleFoe(), octoFoe(), { id: 't:0', kind: 'lemur', lemurTroupe: 't', hp: 30, x: 3, y: 0, aggro: true, lemurState: '' }], 1, 8);
  assert.equal(out.songId, DUET);
  // Deterministic: the same fight twice chooses the same.
  const trace = () => { const g = new MusicDirector({ seed: 4 }), mm = {}, seen = []; const w = whaleFoe(), o = octoFoe(); for (let t = 0; t < 30; t += .25) { const foes = t < 5 ? [] : t < 15 ? [w] : t < 22 ? [w, o] : [o]; const r = g.update(sampleMusic(world(foes), mm), t); seen.push(`${r.songId}:${r.intensity.toFixed(4)}:${r.stingers}`); } return seen; };
  assert.deepEqual(trace(), trace());
});

test('the Hushfall swells the score: its beat once on the tell, the intensity driven, and a cooldown before the next', () => {
  const d = new MusicDirector({ seed: 2 }), memo = {}, whale = whaleFoe();
  let out = play(d, memo, [whale], 0, 4);
  const calm = out.intensity;
  whale.whaleMove = 'whaleGreatBomb';
  out = d.update(sampleMusic(world([whale]), memo), 4);
  assert.ok(out.stingers.includes('hushfall'), JSON.stringify(out.stingers));
  out = play(d, memo, [whale], 4.25, 6); assert.ok(!out.stingers.includes('hushfall'), 'once per bomb');
  assert.ok(out.intensity > calm && out.intensity > .9, `${calm} -> ${out.intensity}`);
  // The cloud clears; a second bomb within the cooldown has no second beat; one after it does.
  whale.whaleMove = null; play(d, memo, [whale], 6, 8);
  whale.whaleMove = 'whaleGreatBomb'; out = d.update(sampleMusic(world([whale]), memo), 8); assert.ok(!out.stingers.includes('hushfall'));
  whale.whaleMove = null; play(d, memo, [whale], 8.25, 4 + DIRECTOR.cooldowns.hushfall + 1);
  whale.whaleMove = 'whaleGreatBomb'; out = d.update(sampleMusic(world([whale]), memo), 4 + DIRECTOR.cooldowns.hushfall + 1.25); assert.ok(out.stingers.includes('hushfall'));
  // The bomb in the duet swells it too; never over the dino duel.
  const e = new MusicDirector({ seed: 2 }), m2 = {};
  out = play(e, m2, [whaleFoe({ whaleMove: 'whaleGreatBomb' })], 0, 2, (s) => ({ ...s, duel: true }));
  assert.ok(!out.stingers.includes('hushfall'));
});

test('in the engine: each theme and the Hushfall play inside the voice budget on both tiers, nothing in the past, every note ends', () => {
  for (const id of [WHALE, OCTO, SEA, SKY, DUET]) for (const quality of ['balanced', 'low']) {
    const { ctx, eng } = engine({ quality });
    eng.setTarget({ songId: id, intensity: .5 }); eng.start();
    run(ctx, eng, 0, 45, (t) => { eng.setTarget({ intensity: t < 15 ? .5 : .95 }); if (Math.abs(t - 20) < .013) eng.stinger('hushfall', t); });
    run(ctx, eng, 45, 49, () => eng.setTarget({ songId: 'roadOut', change: 'context' }));
    run(ctx, eng, 49, 60);
    assert.ok(eng.stats.peakVoices <= (quality === 'low' ? SOUNDTRACK.lowMaxVoices : SOUNDTRACK.maxVoices), `${id} ${quality} ${eng.stats.peakVoices}`);
    assert.equal(ctx.pastStarts, 0, id); assert.equal(ctx.pastParams, 0, id);
    assert.ok(ctx.sources.filter((s) => s.stopAt != null && s.stopAt <= 60).every((s) => s.ended), id);
    assert.ok(eng.stats.liveNodes < 400, `${id} live nodes ${eng.stats.liveNodes}`);
  }
  const { ctx, eng } = engine(); eng.setTarget({ songId: WHALE, intensity: .5 }); eng.start(); run(ctx, eng, 0, 2);
  const before = ctx.sources.length; assert.ok(eng.stinger('hushfall', 2) > 3); assert.ok(ctx.sources.length > before + 10, 'the swell plays');
});
