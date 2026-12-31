// The lemur troupe's own themes (Tim, 2026-12-17: "Music. They can have their own donkey Kong esque theme", then "make the lemur theme
// more... fast paced... it can't do the same song that's always playing"): three grooves (soundtrack-songs.ts ENCOUNTER_SONGS), one picked
// per troupe meeting by the director (soundtrack-director.ts TROUPE, pickTroupeSong) while a lemur troupe is with the Wayfarer, played
// with the marimba and hand percussion (soundtrack.ts marimba, hand), with set A/B sections and fills.
import test from 'node:test';
import assert from 'node:assert/strict';
import { SONGS, ENCOUNTER_SONGS, LINER_NOTES, MUSIC_SELECTION, SONG_LIMITS, INSTRUMENTS, PERC_VOICES, validateSong } from '../src/soundtrack-songs.ts';
import { createSoundtrack, SOUNDTRACK } from '../src/soundtrack.ts';
import { MusicDirector, DIRECTOR, TROUPE, troupeWith, pickTroupeSong, sampleMusic, nowPlayingCue } from '../src/soundtrack-director.ts';

const FAMILY = TROUPE.songs, ID = FAMILY[0];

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
const barsOf = (song) => 240 / song.bpm;
const engine = (options = {}) => { const ctx = new FakeContext(), events = []; const eng = createSoundtrack(ctx, { timer: false, seed: 5, onEvent: (e) => events.push(e), ...options }); return { ctx, eng, events }; };
function run(ctx, eng, from, to, each = () => {}) { for (let t = from; t < to; t += .025) { ctx.advance(t); each(t); eng.tick(t); } ctx.advance(to); }

test('three troupe themes validate, run up-tempo inside the album limits, and are encounter themes, not boss themes or place songs', () => {
  assert.deepEqual(FAMILY, ['ringtailRumpus', 'canopyScramble', 'figThieves']);
  assert.deepEqual(Object.keys(ENCOUNTER_SONGS), FAMILY);
  assert.ok(INSTRUMENTS.arps.includes('marimba') && INSTRUMENTS.leads.includes('marimba'));
  const songs = FAMILY.map((id) => SONGS[id]);
  for (const song of songs) {
    const id = song.id;
    assert.ok(song && ENCOUNTER_SONGS[id] === song, `${id} merged into SONGS`);
    assert.deepEqual(validateSong(song), [], id);
    // Up-tempo: at the top of the album's range (its cap holds for every song), driven by double time.
    assert.ok(song.bpm >= 80 && song.bpm <= SONG_LIMITS.bpm[1], `${id}: ${song.bpm} BPM`);
    assert.ok([...song.arps.busy].filter((c) => c !== '.').length >= 12, `${id}: sixteenth-note arps in a fight`);
    assert.ok(song.bass.combat.length >= 8, `${id}: an eighth-note bass in a fight`);
    assert.ok([...song.perc.drive.shaker].filter((c) => c !== '.').length >= 12, `${id}: a sixteenth-note shaker when it drives`);
    assert.ok(song.encounter && !song.boss && !song.dark, `${id}: no boss flag, no menace`);
    assert.ok(!MUSIC_SELECTION.some(([, x]) => x === id), `${id} never rotates into a place`);
    assert.ok(song.leads.includes('marimba') && new Set(song.leads).size >= 3, `${id}: the hook passes between voices`);
    // Variation inside a song: A/B sections in a set order, and fills.
    assert.ok(song.sections.length >= 2 && new Set(song.sections.map((k) => song.forms[k].join())).size >= 2, `${id}: A and B sections`);
    assert.ok(song.fills.length >= 2, `${id}: fills in turn`);
    // A friendly troupe stays quiet: no bongo on the calm tier; the bongo comes in when the fight drives.
    assert.ok(!song.perc.calm.bongo && song.perc.drive.bongo, id);
    const note = LINER_NOTES.find((n) => n.id === id);
    assert.ok(note && note.title === song.name && note.troupe && note.story.length > 60 && !note.menace && !note.beast, id);
    // Its own lines: no other song shares its chords or any motif.
    for (const other of Object.values(SONGS)) {
      if (other === song) continue;
      assert.notDeepEqual(song.chords, other.chords, `${id} vs ${other.id}`);
      for (const notes of Object.values(song.motifs)) for (const theirs of Object.values(other.motifs)) assert.notDeepEqual(notes, theirs, `${id} vs ${other.id}`);
    }
  }
  // Each its own key or mode, and its own groove.
  assert.equal(new Set(songs.map((s) => `${s.root}:${s.mode}`)).size, 3);
  assert.equal(new Set(songs.map((s) => s.swing)).size, 3);
  assert.equal(new Set(songs.map((s) => s.arp)).size, 3);
  // The validator catches a bad hand-percussion layer, bad sections and fills, and an encounter theme marked as a boss.
  const song = SONGS[ID];
  assert.ok(validateSong({ ...song, perc: { calm: { cowbell: 'x...............' } } }).some((b) => /perc voice/.test(b)));
  assert.ok(validateSong({ ...song, perc: { calm: { shaker: 'x..' } } }).some((b) => /perc calm.shaker/.test(b)));
  assert.ok(validateSong({ ...song, perc: { loud: {} } }).some((b) => /perc loud/.test(b)));
  assert.ok(validateSong({ ...song, sections: [0, 9] }).some((b) => /sections/.test(b)));
  assert.ok(validateSong({ ...song, fills: [{ bongo: 'X' }] }).some((b) => /fill bongo/.test(b)));
  assert.ok(validateSong({ ...song, fills: [] }).some((b) => /fills/.test(b)));
  assert.ok(validateSong({ ...song, boss: true }).some((b) => /not a boss/.test(b)));
  assert.deepEqual(PERC_VOICES, ['shaker', 'block', 'bongo']);
});

test('pickTroupeSong: deterministic, never the last meeting\'s song, and different troupes and meetings get different songs', () => {
  for (const id of ['a', 'b', '12,4:troupe']) for (let n = 0; n < 5; n++) assert.equal(pickTroupeSong(id, n), pickTroupeSong(id, n));
  const seen = new Set();
  for (let k = 0; k < 30; k++) { const x = pickTroupeSong(`troupe-${k}`, 0); assert.ok(FAMILY.includes(x)); seen.add(x); }
  assert.equal(seen.size, 3, 'every theme comes up across troupes');
  for (let k = 0; k < 30; k++) for (const last of FAMILY) assert.notEqual(pickTroupeSong(`troupe-${k}`, k % 4, last), last);
  const one = new Set(); for (let n = 0; n < 12; n++) one.add(pickTroupeSong('same', n));
  assert.ok(one.size >= 2, 'one troupe met again and again does not always play the same song');
  assert.equal(pickTroupeSong('x', 0, null, {}), null, 'no songs, no pick');
  assert.equal(pickTroupeSong('x', 0, 'ringtailRumpus', { ringtailRumpus: SONGS.ringtailRumpus }), 'ringtailRumpus', 'with one song it repeats');
});

// A world with the Wayfarer at the origin and these foes.
const world = (enemies) => ({ area: 'overworld', rx: 3, ry: 4, map: { landscape: { biome: 'forest' } }, player: { x: 0, y: 0, hp: 90 }, save: { session: {} }, enemies });
const lemur = (extra = {}) => ({ id: `t:${extra.i ?? 0}`, kind: 'lemur', lemurTroupe: 't', hp: 40, maxHp: 40, x: 4, y: 0, aggro: true, lemurState: '', ...extra });

test('sampleMusic: a troupe is with her when a lemur near her fights, hangs out, chatters under her tree or climbs after her', () => {
  const yes = (enemies) => !!sampleMusic(world(enemies), {}).troupe;
  assert.equal(yes([]), false);
  assert.equal(sampleMusic(world([lemur({ lemurTroupe: 'far', x: 9 }), lemur({ lemurTroupe: 'near', x: 2 })]), {}).troupe, 'near', 'the nearest lemur names the troupe');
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
const snapOf = (troupe, extra = {}) => ({ ...base, troupe, ...extra });

const base = { context: 'day', chapter: 1, engaged: 0, near: 0, foeHp: 0, playerHp: 100, dead: false, boss: null, bossDefeated: false, duel: false, duelFall: null, troupe: false, checkpoint: null, region: null, atHome: false };

test('the director: the theme comes in after the lead-in, lingers, then the playlist goes on with its next track', () => {
  const d = new MusicDirector({ seed: 3 });
  let out = d.update(base, 0); const before = out.songId, nextUp = d.general.order[d.general.at + 1];
  assert.ok(!FAMILY.includes(before));
  // A lemur bounding past for less than the lead-in changes nothing.
  out = d.update({ ...base, troupe: true }, .25); assert.equal(out.songId, before); assert.equal(out.troupe, 'lead');
  out = d.update(base, .5); assert.equal(out.songId, before); assert.equal(out.troupe, 'off');
  // A troupe that stays.
  let t = 1;
  for (; t < 1 + TROUPE.leadIn + .5; t += .25) out = d.update({ ...base, troupe: true, engaged: 3, foeHp: 120 }, t);
  const ID = out.troupeSong;
  assert.ok(FAMILY.includes(ID)); assert.equal(out.songId, ID); assert.equal(out.change, 'troupe'); assert.equal(out.troupe, 'on');
  assert.deepEqual(out.stingers, [], 'no beast beat: a troupe is not a boss');
  for (; t < 12; t += .25) out = d.update({ ...base, troupe: true, engaged: 3, foeHp: 120 }, t);
  assert.equal(out.songId, ID);
  // It leaves her: the theme lingers, then the song from before.
  const gone = t;
  for (; t < gone + TROUPE.linger - .5; t += .25) { out = d.update(base, t); assert.equal(out.songId, ID, `lingers at ${t - gone}`); }
  assert.equal(out.troupe, 'tail');
  for (; t < gone + TROUPE.linger + 1; t += .25) out = d.update(base, t);
  assert.equal(out.troupe, 'off'); assert.equal(out.songId, nextUp, 'the playlist\'s next track (2026-12-30)'); assert.notEqual(out.songId, before);
  // Back within the linger, the theme simply goes on.
  const d2 = new MusicDirector({ seed: 3 });
  for (let s = 0; s < 4; s += .25) out = d2.update({ ...base, troupe: true }, s);
  out = d2.update(base, 4); out = d2.update(base, 6); assert.equal(out.troupe, 'tail');
  const kept = out.songId; assert.ok(FAMILY.includes(kept));
  out = d2.update({ ...base, troupe: true }, 6.25); assert.equal(out.troupe, 'on'); assert.equal(out.songId, kept, 'the same meeting keeps its song');
});

test('the director picks a song per troupe meeting: the same history gives the same songs, and the next meeting changes it', () => {
  const meet = (d, id, from) => { let out; for (let t = from; t < from + 3; t += .25) out = d.update(snapOf(id), t); const song = out.songId; for (let t = from + 3; t < from + 3 + TROUPE.linger + 1; t += .25) out = d.update(base, t); assert.equal(out.troupe, 'off'); return song; };
  const history = () => { const d = new MusicDirector({ seed: 3 }); d.update(base, 0); const songs = []; let t = .25; for (const id of ['t1', 't1', 't2', 't3', 't1', 't2']) { songs.push(meet(d, id, t)); t += 12; } return songs; };
  const a = history();
  assert.deepEqual(a, history(), 'deterministic');
  for (const x of a) assert.ok(FAMILY.includes(x));
  for (let i = 1; i < a.length; i++) assert.notEqual(a[i], a[i - 1], `meeting ${i} differs from the one before`);
  assert.ok(new Set(a).size >= 2);
  // Each meeting's song is the hashed pick for that troupe and meeting count, stepping past the last.
  const d = new MusicDirector({ seed: 3 }); d.update(base, 0);
  assert.equal(meet(d, 'solo-9', .25), pickTroupeSong('solo-9', 0, null));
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
  assert.ok(FAMILY.includes(out.songId)); assert.equal(out.songId, out.troupeSong);
  // A boss felled with the troupe about: the victory beat, and the troupe's theme at once (a fall ends the boss's linger).
  const g = new MusicDirector({ seed: 3 });
  g.update(base, 0);
  for (let s = .25; s < 3; s += .25) out = g.update({ ...base, troupe: true, boss, engaged: 2, foeHp: 900 }, s);
  assert.equal(out.songId, 'briarHunt');
  out = g.update({ ...base, troupe: true, bossDefeated: true }, 3);
  assert.ok(out.stingers.includes('victory')); assert.ok(FAMILY.includes(out.songId));
  // The duel: the score is hushed and the troupe's state stands down; no troupe theme starts during it.
  const e = new MusicDirector({ seed: 3 });
  out = e.update(base, 0); const before = out.songId;
  for (let s = .25; s < 6; s += .25) out = e.update({ ...base, troupe: true, duel: true }, s);
  assert.equal(out.hush, 0); assert.equal(out.songId, before); assert.equal(out.troupe, 'off');
  // The troupe's theme playing, then a duel starts: hushed, and after the duel the place's song.
  const f = new MusicDirector({ seed: 3 });
  f.update(base, 0);
  for (let s = .25; s < 4; s += .25) out = f.update({ ...base, troupe: true }, s);
  assert.ok(FAMILY.includes(out.songId));
  for (let s = 4; s < 10; s += .25) out = f.update({ ...base, troupe: true, duel: true }, s);
  assert.equal(out.hush, 0);
  // Calm only: still the troupe's theme, at its calm tier.
  const c = new MusicDirector({ seed: 3, calmOnly: true });
  c.update(base, 0);
  for (let s = .25; s < 4; s += .25) out = c.update({ ...base, troupe: true, engaged: 4, foeHp: 200 }, s);
  assert.ok(FAMILY.includes(out.songId)); assert.equal(out.intensity, 0);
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
  assert.ok(a.some((x) => FAMILY.some((id) => x.startsWith(`${id}|on`))) && !FAMILY.some((id) => a.at(-1).startsWith(id)), 'on while they were there, then back');
});

test('in the engine: the marimba and hand percussion play inside the voice budget, every note ends, and a render repeats exactly', () => {
  const render = (quality, songId = ID) => {
    const { ctx, eng, events } = engine({ quality });
    eng.setTarget({ songId, intensity: 0 }); eng.start();
    run(ctx, eng, 0, 60, (t) => eng.setTarget({ intensity: t < 20 ? 0 : t < 40 ? .5 : .9 }));
    run(ctx, eng, 60, 64, () => eng.setTarget({ songId: 'roadOut', change: 'context' }));
    return { ctx, eng, events };
  };
  for (const songId of FAMILY) for (const quality of ['balanced', 'low']) {
    const { ctx, eng } = render(quality, songId);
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
  for (const songId of FAMILY) assert.equal(sig(render('balanced', songId)), sig(render('balanced', songId)), songId);
  // The tiers: the calm groove has no bongo; the driving one does.
  for (const songId of FAMILY) {
    const tiers = (intensity) => { const r = engine(); const hits = []; const f = r.eng.hand.bind(r.eng); r.eng.hand = (dest, v, ...a) => { hits.push(v); return f(dest, v, ...a); }; r.eng.setTarget({ songId, intensity }); r.eng.start(); run(r.ctx, r.eng, 0, 15); return new Set(hits); };
    assert.ok(!tiers(0).has('bongo'), songId); assert.ok(tiers(.9).has('bongo'), songId);
  }
});

test('within a song: sections in a set A/B order, a fill on the last bar of each phrase in a fight, the hook passing between voices', () => {
  for (const songId of FAMILY) {
    const song = SONGS[songId], bars = barsOf(song), { ctx, eng, events } = engine();
    const fills = [], leads = [];
    const f = eng.hand.bind(eng); eng.hand = (dest, v, t, vel) => { const d = eng.current(); fills.push({ bar: d.bar, step: d.step, v }); return f(dest, v, t, vel); };
    eng.setTarget({ songId, intensity: .9 }); eng.start();
    run(ctx, eng, 0, 4 * bars * 8 + 1, () => { const d = eng.current(); if (d && leads.at(-1)?.phrase !== Math.floor(d.bar / 8)) leads.push({ phrase: Math.floor(d.bar / 8), kind: d.leadKind }); });
    const forms = events.filter((e) => e.type === 'phrase' && e.songId === songId).map((e) => e.form.join());
    assert.ok(forms.length >= 4, songId);
    forms.slice(0, 4).forEach((form, i) => assert.equal(form, song.forms[song.sections[i % song.sections.length]].join(), `${songId} phrase ${i}`));
    assert.ok(new Set(forms).size >= 2, `${songId}: the sections differ`);
    assert.ok(new Set(leads.map((l) => l.kind).filter(Boolean)).size >= 2, `${songId}: more than one lead voice over four phrases`);
  }
  // The fill: in a fight, bar 7 of each phrase plays the song's fills in turn instead of its pattern; not in calm.
  for (const songId of FAMILY) {
    const song = SONGS[songId];
    for (const [intensity, want] of [[.9, true], [0, false]]) {
      const { ctx, eng } = engine(), heard = new Map();
      const f = eng.hand.bind(eng);
      eng.setTarget({ songId, intensity }); eng.start();
      eng.hand = (dest, v, t, vel) => { const d = eng.current(); if (d.bar % 8 === 7 && d.bar >= 8) { const k = `${Math.floor(d.bar / 8)}:${v}`; heard.set(k, (heard.get(k) || 0) + 1); } return f(dest, v, t, vel); };
      run(ctx, eng, 0, 3 * 8 * barsOf(song) + 1);
      const phrase1 = song.fills[1 % song.fills.length], hits = (p) => Object.fromEntries(Object.entries(p).map(([v, pat]) => [v, [...pat].filter((c) => c !== '.').length]));
      const got = Object.fromEntries([...heard].filter(([k]) => k.startsWith('1:')).map(([k, n]) => [k.slice(2), n]));
      if (want) assert.deepEqual(got, hits(phrase1), `${songId}: phrase 1 ends with its second fill`);
      else assert.ok(!Object.keys(got).length || JSON.stringify(got) === JSON.stringify(hits(song.perc.calm)), `${songId}: no fill in calm`);
    }
  }
});

test('the now-playing label names the theme when it comes up, and muted music schedules nothing', () => {
  const memo = {};
  for (const id of FAMILY) assert.deepEqual(nowPlayingCue(memo, { level: 1 }, { type: 'switch', to: id }), { id, title: SONGS[id].name });
  const { ctx, eng } = engine();
  const before = ctx.sources.length;
  eng.setMuted(true); eng.setTarget({ songId: ID, intensity: .9 }); eng.start(); run(ctx, eng, 0, 5);
  assert.equal(ctx.sources.length, before, 'nothing is scheduled while muted');
});
