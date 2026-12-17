// The lemur troupe's own theme (Tim, 2026-12-17: "Music. They can have their own donkey Kong esque theme", then "downtempo ... not too
// over the top ... fit in the theme of Infinite Corridor"): Ringtail Rumpus (soundtrack-songs.ts ENCOUNTER_SONGS), chosen by the
// director (soundtrack-director.ts TROUPE) while a lemur troupe is with the Wayfarer, played with the marimba and hand percussion
// (soundtrack.ts marimba, hand).
import test from 'node:test';
import assert from 'node:assert/strict';
import { SONGS, ENCOUNTER_SONGS, LINER_NOTES, MUSIC_SELECTION, SONG_LIMITS, INSTRUMENTS, PERC_VOICES, validateSong } from '../src/soundtrack-songs.ts';
import { createSoundtrack, SOUNDTRACK } from '../src/soundtrack.ts';
import { MusicDirector, DIRECTOR, TROUPE, troupeWith, sampleMusic, nowPlayingCue } from '../src/soundtrack-director.ts';

const ID = TROUPE.song;

class FakeParam {
  constructor(ctx, value = 0) { this.ctx = ctx; this.value = value; }
  at(v, t) { if (!Number.isFinite(t) || !Number.isFinite(v)) throw new Error(`bad ${v} @ ${t}`); if (t < this.ctx.currentTime - 1e-9) this.ctx.pastParams++; return this; }
  setValueAtTime(v, t) { return this.at(v, t); }
  linearRampToValueAtTime(v, t) { return this.at(v, t); }
  exponentialRampToValueAtTime(v, t) { if (!(v > 0)) throw new Error('exponential ramp to zero'); return this.at(v, t); }
  setTargetAtTime(v, t) { return this.at(v, t); }
  cancelScheduledValues() { return this; }
}
class FakeNode { constructor(ctx, kind) { this.ctx = ctx; this.kind = kind; this.disconnected = false; } connect(n) { return n; } disconnect() { this.disconnected = true; } }
class FakeSource extends FakeNode {
  constructor(ctx, kind) { super(ctx, kind); this.startAt = null; this.stopAt = null; this.ended = false; this.onended = null; ctx.sources.push(this); }
  start(t = 0) { if (t < this.ctx.currentTime - 1e-9) this.ctx.pastStarts++; this.startAt = t; }
  stop(t = this.ctx.currentTime) { this.stopAt = t; }
}
class FakeContext {
  constructor() { this.currentTime = 0; this.sampleRate = 8000; this.sources = []; this.pastStarts = 0; this.pastParams = 0; this.destination = new FakeNode(this, 'destination'); }
  createGain() { const n = new FakeNode(this, 'gain'); n.gain = new FakeParam(this, 1); return n; }
  createOscillator() { const n = new FakeSource(this, 'osc'); n.frequency = new FakeParam(this, 440); n.detune = new FakeParam(this, 0); n.freq = 0; const set = n.frequency.setValueAtTime.bind(n.frequency); n.frequency.setValueAtTime = (v, t) => { if (!n.freq) n.freq = v; return set(v, t); }; return n; }
  createBiquadFilter() { const n = new FakeNode(this, 'filter'); n.frequency = new FakeParam(this, 350); n.Q = new FakeParam(this, 1); return n; }
  createDelay() { const n = new FakeNode(this, 'delay'); n.delayTime = new FakeParam(this, 0); return n; }
  createBufferSource() { return new FakeSource(this, 'buffer'); }
  createBuffer(channels, length) { const data = Array.from({ length: channels }, () => new Float32Array(length)); return { length, getChannelData: (c) => data[c] }; }
  createConvolver() { return new FakeNode(this, 'convolver'); }
  advance(t) { this.currentTime = t; for (const s of this.sources) if (!s.ended && s.stopAt != null && s.stopAt <= t) { s.ended = true; s.onended?.(); } }
}
const engine = (options = {}) => { const ctx = new FakeContext(), events = []; const eng = createSoundtrack(ctx, { timer: false, seed: 5, onEvent: (e) => events.push(e), ...options }); return { ctx, eng, events }; };
function run(ctx, eng, from, to, each = () => {}) { for (let t = from; t < to; t += .025) { ctx.advance(t); each(t); eng.tick(t); } ctx.advance(to); }

test('Ringtail Rumpus validates, stays downtempo inside the limits, and is an encounter theme, not a boss theme or a place song', () => {
  const song = SONGS[ID];
  assert.ok(song && ENCOUNTER_SONGS[ID] === song, 'merged into SONGS');
  assert.deepEqual(validateSong(song), []);
  assert.ok(song.bpm >= SONG_LIMITS.bpm[0] && song.bpm <= 76, `downtempo: ${song.bpm} BPM`);
  assert.ok(song.swing > 0 && song.swing <= SONG_LIMITS.swing[1], 'a relaxed swing');
  assert.ok(song.encounter && !song.boss && !song.dark, 'no boss flag, no menace');
  assert.ok(!MUSIC_SELECTION.some(([, id]) => id === ID), 'never rotates into a place');
  assert.ok(INSTRUMENTS.arps.includes('marimba') && INSTRUMENTS.leads.includes('marimba'));
  assert.equal(song.arp, 'marimba');
  // Sparse plucks: the hook leaves room (no more than 8 notes in any two-bar motif).
  for (const [name, notes] of Object.entries(song.motifs)) assert.ok(notes.length <= 8, `${name}: ${notes.length} notes`);
  // The bongo only when a fight drives; the calm (friendly) tier is a rattle and nothing louder.
  assert.deepEqual(Object.keys(song.perc.calm), ['shaker']);
  assert.ok(!song.perc.combat.bongo && song.perc.drive.bongo);
  const note = LINER_NOTES.find((n) => n.id === ID);
  assert.ok(note && note.title === song.name && note.troupe && note.story.length > 60 && !note.menace && !note.beast);
  // Its own lines: no other song shares its chords or any motif.
  for (const other of Object.values(SONGS)) {
    if (other === song) continue;
    assert.notDeepEqual(song.chords, other.chords, other.id);
    for (const notes of Object.values(song.motifs)) for (const theirs of Object.values(other.motifs)) assert.notDeepEqual(notes, theirs, other.id);
  }
  // The validator catches a bad hand-percussion layer and an encounter theme marked as a boss.
  assert.ok(validateSong({ ...song, perc: { calm: { cowbell: 'x...............' } } }).some((b) => /perc voice/.test(b)));
  assert.ok(validateSong({ ...song, perc: { calm: { shaker: 'x..' } } }).some((b) => /perc calm.shaker/.test(b)));
  assert.ok(validateSong({ ...song, perc: { loud: {} } }).some((b) => /perc loud/.test(b)));
  assert.ok(validateSong({ ...song, boss: true }).some((b) => /not a boss/.test(b)));
  assert.deepEqual(PERC_VOICES, ['shaker', 'block', 'bongo']);
});

// A world with the Wayfarer at the origin and these foes.
const world = (enemies) => ({ area: 'overworld', rx: 3, ry: 4, map: { landscape: { biome: 'forest' } }, player: { x: 0, y: 0, hp: 90 }, save: { session: {} }, enemies });
const lemur = (extra = {}) => ({ id: `t:${extra.i ?? 0}`, kind: 'lemur', lemurTroupe: 't', hp: 40, maxHp: 40, x: 4, y: 0, aggro: true, lemurState: '', ...extra });

test('sampleMusic: a troupe is with her when a lemur near her fights, hangs out, chatters under her tree or climbs after her', () => {
  const yes = (enemies) => sampleMusic(world(enemies), {}).troupe;
  assert.equal(yes([]), false);
  assert.equal(yes([lemur()]), true, 'fighting her');
  assert.equal(yes([lemur({ aggro: false, lemurState: 'hang' })]), true, 'sitting with her (a friendly troupe)');
  assert.equal(yes([lemur({ aggro: false, lemurState: 'below' })]), true, 'chattering under her tree');
  assert.equal(yes([lemur({ aggro: false, lemurClimb: { t: 0 } })]), true, 'climbing after her');
  assert.equal(yes([lemur({ x: TROUPE.range + 1 })]), false, 'out of range');
  assert.equal(yes([lemur({ dead: true })]), false);
  assert.equal(yes([lemur({ hp: 0 })]), false);
  assert.equal(yes([lemur({ aggro: false, lemurState: 'perch', hidden: true })]), false, 'hidden on its perch');
  assert.equal(yes([lemur({ aggro: false, lemurState: 'play' })]), false, 'playing at home');
  assert.equal(yes([lemur({ aggro: false, lemurState: 'brawl' })]), false, 'brawling with another creature');
  assert.equal(yes([lemur({ aggro: false, lemurState: 'flee' })]), false, 'run off');
  assert.equal(yes([lemur({ kind: 'wolf' })]), false, 'another creature');
  assert.equal(yes([lemur({ illusion: true })]), false);
  assert.equal(troupeWith(lemur(), 3), true);
  assert.equal(troupeWith(null, 0), false);
});

const base = { context: 'day', chapter: 1, engaged: 0, near: 0, foeHp: 0, playerHp: 100, dead: false, boss: null, bossDefeated: false, duel: false, duelFall: null, troupe: false, checkpoint: null, region: null, atHome: false };

test('the director: the theme comes in after the lead-in, lingers, then the song from before picks up', () => {
  const d = new MusicDirector({ seed: 3 });
  let out = d.update(base, 0); const before = out.songId;
  assert.notEqual(before, ID);
  // A lemur bounding past for less than the lead-in changes nothing.
  out = d.update({ ...base, troupe: true }, .25); assert.equal(out.songId, before); assert.equal(out.troupe, 'lead');
  out = d.update(base, .5); assert.equal(out.songId, before); assert.equal(out.troupe, 'off');
  // A troupe that stays.
  let t = 1;
  for (; t < 1 + TROUPE.leadIn + .5; t += .25) out = d.update({ ...base, troupe: true, engaged: 3, foeHp: 120 }, t);
  assert.equal(out.songId, ID); assert.equal(out.change, 'troupe'); assert.equal(out.troupe, 'on');
  assert.deepEqual(out.stingers, [], 'no beast beat: a troupe is not a boss');
  for (; t < 12; t += .25) out = d.update({ ...base, troupe: true, engaged: 3, foeHp: 120 }, t);
  assert.equal(out.songId, ID);
  // It leaves her: the theme lingers, then the song from before.
  const gone = t;
  for (; t < gone + TROUPE.linger - .5; t += .25) { out = d.update(base, t); assert.equal(out.songId, ID, `lingers at ${t - gone}`); }
  assert.equal(out.troupe, 'tail');
  for (; t < gone + TROUPE.linger + 1; t += .25) out = d.update(base, t);
  assert.equal(out.troupe, 'off'); assert.equal(out.songId, before, 'the song from before');
  // Back within the linger, the theme simply goes on.
  const d2 = new MusicDirector({ seed: 3 });
  for (let s = 0; s < 4; s += .25) out = d2.update({ ...base, troupe: true }, s);
  out = d2.update(base, 4); out = d2.update(base, 6); assert.equal(out.troupe, 'tail');
  out = d2.update({ ...base, troupe: true }, 6.25); assert.equal(out.troupe, 'on'); assert.equal(out.songId, ID);
});

test('priority: a boss and the dino duel come first; the troupe theme picks up after a boss if the troupe is still there', () => {
  const d = new MusicDirector({ seed: 3 });
  let out = d.update(base, 0);
  // A boss with a troupe about: the boss theme.
  const boss = { id: 'b1', kind: 'briarStag' };
  for (let t = .25; t < 5; t += .25) out = d.update({ ...base, troupe: true, boss, engaged: 2, foeHp: 900 }, t);
  assert.equal(out.songId, 'briarHunt'); assert.equal(out.change, 'boss');
  // The boss walks off (not felled), the troupe stays: after the boss linger, the troupe's theme.
  let t = 5;
  for (; t < 5 + DIRECTOR.bossLinger - .25; t += .25) { out = d.update({ ...base, troupe: true }, t); assert.equal(out.songId, 'briarHunt'); }
  for (; t < 5 + DIRECTOR.bossLinger + 1; t += .25) out = d.update({ ...base, troupe: true }, t);
  assert.equal(out.songId, ID);
  // A boss felled with the troupe about: the victory beat, and the troupe's theme at once (a fall ends the boss's linger).
  const g = new MusicDirector({ seed: 3 });
  g.update(base, 0);
  for (let s = .25; s < 3; s += .25) out = g.update({ ...base, troupe: true, boss, engaged: 2, foeHp: 900 }, s);
  assert.equal(out.songId, 'briarHunt');
  out = g.update({ ...base, troupe: true, bossDefeated: true }, 3);
  assert.ok(out.stingers.includes('victory')); assert.equal(out.songId, ID);
  // The duel: the score is hushed and the troupe's state stands down; no troupe theme starts during it.
  const e = new MusicDirector({ seed: 3 });
  out = e.update(base, 0); const before = out.songId;
  for (let s = .25; s < 6; s += .25) out = e.update({ ...base, troupe: true, duel: true }, s);
  assert.equal(out.hush, 0); assert.equal(out.songId, before); assert.equal(out.troupe, 'off');
  // The troupe's theme playing, then a duel starts: hushed, and after the duel the place's song.
  const f = new MusicDirector({ seed: 3 });
  f.update(base, 0);
  for (let s = .25; s < 4; s += .25) out = f.update({ ...base, troupe: true }, s);
  assert.equal(out.songId, ID);
  for (let s = 4; s < 10; s += .25) out = f.update({ ...base, troupe: true, duel: true }, s);
  assert.equal(out.hush, 0);
  // Calm only: still the troupe's theme, at its calm tier.
  const c = new MusicDirector({ seed: 3, calmOnly: true });
  c.update(base, 0);
  for (let s = .25; s < 4; s += .25) out = c.update({ ...base, troupe: true, engaged: 4, foeHp: 200 }, s);
  assert.equal(out.songId, ID); assert.equal(out.intensity, 0);
});

test('the director and sampleMusic are deterministic: the same game gives the same choices', () => {
  const runOnce = () => {
    const d = new MusicDirector({ seed: 8 }), memo = {}, outs = [];
    for (let t = 0; t < 40; t += .25) {
      const near = t > 5 && t < 25, foes = near ? [lemur({ i: 0 }), lemur({ i: 1, x: -3, aggro: false, lemurState: 'hang' })] : [];
      const o = d.update(sampleMusic(world(foes), memo), t); outs.push(`${o.songId}|${o.troupe}|${o.change}|${o.intensity.toFixed(5)}|${o.stingers}`);
    }
    return outs;
  };
  const a = runOnce(), b = runOnce();
  assert.deepEqual(a, b);
  assert.ok(a.some((x) => x.startsWith(`${ID}|on`)) && !a.at(-1).startsWith(ID), 'on while they were there, then back');
});

test('in the engine: the marimba and hand percussion play inside the voice budget, every note ends, and a render repeats exactly', () => {
  const render = (quality) => {
    const { ctx, eng, events } = engine({ quality });
    eng.setTarget({ songId: ID, intensity: 0 }); eng.start();
    run(ctx, eng, 0, 60, (t) => eng.setTarget({ intensity: t < 20 ? 0 : t < 40 ? .5 : .9 }));
    run(ctx, eng, 60, 64, () => eng.setTarget({ songId: 'roadOut', change: 'context' }));
    return { ctx, eng, events };
  };
  for (const quality of ['balanced', 'low']) {
    const { ctx, eng } = render(quality);
    assert.ok(eng.stats.peakVoices <= (quality === 'low' ? SOUNDTRACK.lowMaxVoices : SOUNDTRACK.maxVoices), `${quality} peak ${eng.stats.peakVoices}`);
    assert.equal(ctx.pastStarts, 0); assert.equal(ctx.pastParams, 0);
    run(ctx, eng, 64, 75);
    assert.ok(ctx.sources.filter((s) => s.stopAt != null && s.stopAt <= 75).every((s) => s.ended && s.disconnected !== undefined));
    assert.ok(ctx.sources.filter((s) => s.stopAt == null).length <= 2, 'only the tape-wow LFO and the hiss run on');
    assert.ok(eng.stats.liveNodes < 400, `live nodes ${eng.stats.liveNodes}`);
  }
  // The voices: a marimba strike is two oscillators and a knock; the shaker, block and bongo are one source each.
  const { ctx, eng } = engine();
  const count = (f) => { const n = ctx.sources.length; f(); return ctx.sources.length - n; };
  assert.equal(count(() => eng.marimba(eng.mix, 1, 72, 1)), 3);
  for (const v of ['shaker', 'block', 'bongo']) assert.equal(count(() => eng.hand(eng.mix, v, 1, 1)), 1, v);
  assert.equal(count(() => eng.hand(eng.mix, 'cowbell', 1, 1)), 0, 'unknown voices play nothing');
  assert.ok(count(() => eng.playLead(eng.mix, 1, 76, 2, 1, 'marimba')) >= 6, 'a long marimba note is struck twice');
  const low = engine({ quality: 'low' });
  assert.equal((() => { const n = low.ctx.sources.length; low.eng.hand(low.eng.mix, 'shaker', 1, 1); return low.ctx.sources.length - n; })(), 0, 'no shaker on the low tier');
  // Determinism: two renders schedule the same notes at the same times.
  const sig = (r) => r.ctx.sources.map((s) => `${s.kind}:${s.freq}:${s.startAt?.toFixed(6)}:${s.stopAt?.toFixed(6)}`).join('\n');
  assert.equal(sig(render('balanced')), sig(render('balanced')));
  // The tiers: the calm groove has no bongo; the driving one does.
  const tiers = (intensity) => { const r = engine(); const hits = []; const f = r.eng.hand.bind(r.eng); r.eng.hand = (dest, v, ...a) => { hits.push(v); return f(dest, v, ...a); }; r.eng.setTarget({ songId: ID, intensity }); r.eng.start(); run(r.ctx, r.eng, 0, 15); return new Set(hits); };
  assert.deepEqual([...tiers(0)], ['shaker']);
  assert.ok(tiers(.9).has('bongo'));
});

test('the now-playing label names the theme when it comes up, and muted music schedules nothing', () => {
  const memo = {};
  assert.deepEqual(nowPlayingCue(memo, { level: 1 }, { type: 'switch', to: ID }), { id: ID, title: 'Ringtail Rumpus' });
  const { ctx, eng } = engine();
  const before = ctx.sources.length;
  eng.setMuted(true); eng.setTarget({ songId: ID, intensity: .9 }); eng.start(); run(ctx, eng, 0, 5);
  assert.equal(ctx.sources.length, before, 'nothing is scheduled while muted');
});
