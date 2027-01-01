// The soundtrack's songs (Tim, 2026-11-14: "a soundtrack... different songs play at different points... it kicks up when
// there are more enemies... bosses get their own music"; style, the same day: "Mirror that album over all else", slow
// atmospheric dungeon synth in the manner of a lone stone tower above moonlit snow). Every piece here is ORIGINAL: modal
// minor melodies over drones and slow chord changes, written for this game. Nothing quotes or paraphrases any record.
//
// Pure data and music theory, no audio. soundtrack.ts plays it; soundtrack-director.ts chooses what plays.
//
// Notation (all of it checked by validateSong, tests/soundtrack.test.ts):
// - root: MIDI note of the tonic (the bass and pad octave); mode: a key of MODES.
// - chords: 8 bars, one chord per bar, each "degree[:shape]" built diatonically from the mode (degree 1-7, CHORD_SHAPES).
// - bass / drums / arps / lead are laid on a 16-step grid per bar (sixteenth notes); swing delays the odd steps.
// - bass: [step, tone, length] with tone R (root), 3, 5, 7, 8 (root an octave up), P (the tonic pedal), or, where the song
//   lists the dissonance, T (tritone) and b (minor 2nd).
// - drums: 16-character strings per voice ("X" accent, "x" normal, "o" soft, "." rest). Only the genre's drums:
//   frame (frame drum; X is the low dum, x and o the edge), tom (low tom) and timp (timpani, tuned to the tonic).
// - arps: 16 characters, a digit picks the n-th note of the pad voicing an octave up (wrapping a further octave).
// - motifs: two-bar lead phrases, [start step 0-31, scale step from the lead tonic, length in steps].
// - forms: four motifs per eight-bar phrase; leadPlan says which phrases the lead sings (the rest is air).
// - leads: the voice that sings each phrase in turn (phrase n: leads[n % length]). A wind (flute, recorder, ney) is never
//   the main voice: at most one turn in four, and in a fight its turn passes to the strings.
// - tiers: 0 calm, 1 combat, 2 driving combat. drums.calm / combat / drive and bass.calm / combat choose by tier.
// - dissonance (boss themes, Tim 2026-11-15: "darker and unsafe"): semitones above a chord's root a song leans on on purpose.
//   6 allows diminished chords and the bass tone T (the tritone over the chord root); 1 allows the bass tone b (a minor 2nd up).
//   Strong-beat melody notes on a listed interval pass the chord-tone rule. Nothing else is loosened.
// - dark: the theme's menace devices (MENACE_DEVICES), played by soundtrack.ts; LINER_NOTES `menace` names its tier.

export const MODES = {
  dorian: [0, 2, 3, 5, 7, 9, 10],
  phrygian: [0, 1, 3, 5, 7, 8, 10],
  aeolian: [0, 2, 3, 5, 7, 8, 10],
  // Hijaz (Phrygian dominant): the travelling scholar's colour, its augmented second between steps 1 and 2.
  hijaz: [0, 1, 4, 5, 7, 8, 10],
};

// Chord shapes as scale steps above the degree.
export const CHORD_SHAPES = { "": [0, 2, 4], "7": [0, 2, 4, 6], add9: [0, 2, 4, 8], sus2: [0, 1, 4], sus4: [0, 3, 4] };
export const DRUM_VOICES = ["frame", "tom", "timp"];
// Hand percussion (Tim, 2026-12-17: the lemur troupe's own theme): a song's optional `perc` layer, kept apart from `drums` so the album's
// ritual drums stay as they are. shaker (a seed rattle), block (a hollow wood block), bongo (a small high hand drum).
export const PERC_VOICES = ["shaker", "block", "bongo"];
export const INSTRUMENTS = {
  // marimba: a wooden bar, struck (the lemur troupe's theme).
  pads: ["strings", "choir", "both"],
  arps: ["harpsichord", "lute", "dulcimer", "bell", "marimba"],
  // Lead voices: the genre's choir, strings, cello, horn, plucks and bells carry most melodies; winds are an occasional answer.
  leads: ["choir", "strings", "cello", "horn", "harpsichord", "lute", "dulcimer", "bell", "celesta", "flute", "recorder", "ney", "marimba"],
};
// What the song table must stay within (the brief: slow and spacious, about 60-84 BPM).
export const SONG_LIMITS = { bpm: [58, 84], swing: [0, .3], bars: 8, steps: 16 };

// Menace (Tim, 2026-11-15: "make them darker and unsafe ... some of the disturbance understated, some more overt"). Each boss
// theme's `dark` holds its devices; LINER_NOTES `menace` holds its tier: overt, understated or calm.
// - every theme: shade (0-1, pads lose their top and bells turn colder) and sub (0-1, a low sine under the drone).
// - understated: shadow (semitones over the chord root: a hidden dissonant tone low in the pad), beat (Hz: two drone voices
//   beating), toll (a sparse, off-kilter cold bell figure: every n bars, on these steps, these semitones over the root), sag
//   (the chance a held lead note sags in pitch), skip (the chance a soft pulse hit is skipped), vowel (a darker choir: oh, oo).
// - overt: cluster (2-3 notes in minor 2nds under each chord), tritone (bass tone T), pont (Hz: thin, bright sul-ponticello
//   tremolo in a fight), growl (0-1: a low choir in minor 2nds in a fight), dive (every n bars, a falling glissando swell), lurch
//   (16 steps of off-meter tom accents in a fight), drop (every n phrases the last bar falls to near silence, then a hit),
//   rumble (0-1, low noise), heart (0-1, a lub-dub timpani on the bar).
export const MENACE_TIERS = ["overt", "understated", "calm"];
export const MENACE_DEVICES = {
  every: ["shade", "sub"],
  understated: ["shadow", "beat", "toll", "sag", "skip", "vowel"],
  overt: ["cluster", "tritone", "pont", "growl", "dive", "lurch", "drop", "rumble", "heart"],
};
export const CHOIR_VOWELS = ["aah", "oh", "oo"];
// Numeric devices: [low, high]; DARK_WHOLE ones are whole numbers.
const DARK_RANGES = { shade: [0, 1], sub: [0, 1], beat: [.2, 3], sag: [0, 1], skip: [0, .4], cluster: [2, 3], pont: [6, 16], growl: [0, 1], dive: [1, 8], drop: [1, 4], rumble: [0, 1], heart: [0, 1] };
const DARK_WHOLE = ["cluster", "dive", "drop"];
// The devices a song uses: the keys of its `dark`, and "tritone" when its bass walks to T.
export function menaceDevices(song) {
  const k = song?.dark || {}, used = Object.keys(k).filter((x) => k[x] != null && k[x] !== 0 && !(Array.isArray(k[x]) && !k[x].length));
  if (["calm", "combat"].some((tier) => (song.bass?.[tier] || []).some(([, tone]) => tone === "T"))) used.push("tritone");
  return used;
}
function darkProblems(song) {
  const k = song.dark, id = song.id || "?", bad = [], ints = (a, lo, hi) => Array.isArray(a) && a.length > 0 && a.every((x) => Number.isInteger(x) && x >= lo && x <= hi);
  if (!k || typeof k !== "object" || Array.isArray(k)) return [`${id}: dark`];
  const known = new Set([...MENACE_DEVICES.every, ...MENACE_DEVICES.understated, ...MENACE_DEVICES.overt]);
  for (const key of Object.keys(k)) if (!known.has(key) || key === "tritone") bad.push(`${id}: dark.${key} unknown`);
  for (const [key, [lo, hi]] of Object.entries(DARK_RANGES)) if (k[key] != null && !(k[key] >= lo && k[key] <= hi && (!DARK_WHOLE.includes(key) || Number.isInteger(k[key])))) bad.push(`${id}: dark.${key} ${k[key]}`);
  if (k.shadow != null && !ints(k.shadow, 1, 11)) bad.push(`${id}: dark.shadow`);
  if (k.vowel != null && !CHOIR_VOWELS.includes(k.vowel)) bad.push(`${id}: dark.vowel ${k.vowel}`);
  if (k.lurch != null && (typeof k.lurch !== "string" || k.lurch.length !== SONG_LIMITS.steps || /[^Xxo.]/.test(k.lurch))) bad.push(`${id}: dark.lurch`);
  if (k.toll != null && !(Number.isInteger(k.toll.every) && k.toll.every >= 2 && k.toll.every <= 8 && ints(k.toll.steps, 0, 15) && ints(k.toll.ints, 1, 24))) bad.push(`${id}: dark.toll`);
  return bad;
}

export const stepToSemi = (mode, s) => { const m = MODES[mode], o = Math.floor(s / 7), i = ((s % 7) + 7) % 7; return o * 12 + m[i]; };
export const pc = (n) => ((n % 12) + 12) % 12;
export function parseChord(spec) {
  const [d, q = ""] = String(spec).split(":");
  return { degree: Number(d) - 1, shape: CHORD_SHAPES[q] };
}
// The chord's tones as scale steps (root first).
export function chordSteps(spec) { const c = parseChord(spec); return c.shape ? c.shape.map((x) => c.degree + x) : []; }
// Semitones above the song root.
export const chordSemis = (song, spec) => chordSteps(spec).map((s) => stepToSemi(song.mode, s));
export const chordPcs = (song, spec) => new Set(chordSemis(song, spec).map((s) => pc(song.root + s)));
export const barSeconds = (song) => 240 / song.bpm;

// Shared bass figures. "P" holds the tonic pedal under every chord; `pedal` is silence, for songs whose drone already holds
// the tonic (a doubled pedal pumps against the drone).
const B = {
  pedal: [],
  held: [[0, "P", 16]],
  roots: [[0, "R", 16]],
  breath: [[0, "R", 10], [12, "5", 4]],
  halves: [[0, "R", 8], [8, "5", 8]],
  pulse: [[0, "R", 2], [4, "R", 2], [8, "R", 2], [12, "5", 2]],
  ostinato: [[0, "R", 2], [2, "R", 2], [4, "8", 2], [6, "R", 2], [8, "R", 2], [10, "5", 2], [12, "8", 2], [14, "5", 2]],
  tread: [[0, "R", 3], [3, "R", 1], [4, "5", 4], [8, "R", 3], [11, "R", 1], [12, "7", 4]],
};
// Shared ritual pulses (frame drum, low toms, timpani). No kit drums: the genre has none.
const D = {
  none: {},
  heartbeat: { frame: "X.......o......." },
  procession: { frame: "X.......x.......", tom: "............o..." },
  ritual: { frame: "X.....x.X.......", tom: "..........o...o." },
  rising: { frame: "X.....x.X...x...", tom: "......o...x...x.", timp: "X..............." },
  war: { frame: "X.x...x.X.x...x.", tom: "....x.....x.x.x.", timp: "X.......X......." },
  march: { frame: "X...x...X...x...", tom: "......o.......x.", timp: "X..............." },
  siege: { frame: "X.x.x.x.X.x.x.xo", tom: "..x...x...x.x.xx", timp: "X.......X...x..." },
};

export const SONGS = {
  // The departure: the Refuge behind, the first miles over pale hills; lute, strings and a horn sing, a recorder answers.
  roadOut: {
    id: "roadOut", name: "The Road Out", mood: "torpid and open, the first miles in thin morning light",
    bpm: 66, swing: .08, root: 50, mode: "dorian", leadOct: 2, pedal: false,
    pad: "strings", arp: "lute", leads: ["lute", "strings", "horn", "recorder"],
    chords: ["1:add9", "1:add9", "7", "7", "4", "3:7", "5:sus4", "5:7"],
    bass: { calm: B.breath, combat: B.pulse },
    drums: { calm: D.heartbeat, combat: D.ritual, drive: D.war },
    arps: { calm: "0...2...1...3...", busy: "0.2.1.3.2.4.1.3." },
    motifs: {
      a: [[0, 4, 8], [8, 2, 4], [12, 1, 4], [16, 0, 12], [28, 1, 4]],
      av: [[0, 4, 8], [8, 2, 4], [12, 1, 4], [16, 0, 6], [22, 2, 2], [24, 4, 8]],
      a2: [[0, 1, 8], [8, -1, 4], [12, 0, 4], [16, 3, 12], [28, 2, 4]],
      b: [[0, 5, 6], [6, 4, 2], [8, 3, 8], [16, 4, 8], [24, 1, 8]],
      c: [[0, 0, 8], [8, 1, 8], [16, -1, 8], [24, -3, 8]],
      cv: [[0, 0, 8], [8, 1, 8], [16, 4, 16]],
    },
    forms: [["a", "a2", "b", "c"], ["av", "a2", "b", "cv"]],
    leadPlan: [1, 1, 0],
    mix: { bed: .9, groove: .8, motion: .7, lead: .8 }, echo: .35, reverb: .45,
  },
  // Overworld at dusk and night: the closest to the reference. A choir over strings, a harpsichord turning slowly, a
  // string line over an A pedal, distant bells. i-VII-VI-iv, a chord every two bars.
  moonlitTower: {
    id: "moonlitTower", name: "The Moonlit Tower", mood: "nocturnal and meditative, a lone tower in moonlit snow",
    bpm: 64, swing: 0, root: 57, mode: "aeolian", leadOct: 1, pedal: true,
    pad: "both", arp: "harpsichord", leads: ["choir", "strings", "bell"],
    chords: ["1:add9", "1:add9", "7", "7", "6:7", "6:7", "4:7", "4:7"],
    bass: { calm: B.pedal, combat: B.pulse },
    drums: { calm: D.none, combat: D.procession, drive: D.rising },
    arps: { calm: "0.......2...1...", busy: "0...2...1...3.2." },
    motifs: {
      a: [[0, 4, 12], [12, 3, 2], [14, 2, 2], [16, 1, 8], [24, 0, 8]],
      av: [[0, 4, 12], [12, 3, 2], [14, 2, 2], [16, 1, 4], [20, 2, 4], [24, 4, 8]],
      a2: [[0, 3, 8], [8, 1, 4], [12, 2, 4], [16, -1, 12], [28, 0, 4]],
      b: [[0, 5, 10], [10, 4, 2], [12, 3, 4], [16, 2, 8], [24, 4, 8]],
      c: [[0, 3, 8], [8, 5, 8], [16, 4, 6], [22, 3, 2], [24, 0, 8]],
      cv: [[0, 3, 8], [8, 5, 8], [16, 2, 8], [24, 0, 8]],
    },
    forms: [["a", "a2", "b", "c"], ["av", "a2", "b", "cv"]],
    leadPlan: [1, 0, 1, 1, 0],
    mix: { bed: 1, groove: .8, motion: .6, lead: .8 }, echo: .45, reverb: .6,
  },
  // Dungeons: E Phrygian, a low cello, long silences, the bells far off, a dark flute now and then.
  underhollow: {
    id: "underhollow", name: "Underhollow", mood: "dark and sparse, dripping stone",
    bpm: 62, swing: 0, root: 52, mode: "phrygian", leadOct: 1, pedal: true,
    pad: "choir", arp: "bell", leads: ["cello", "bell", "choir", "flute", "bell"],
    chords: ["1", "1", "2:7", "2:7", "1:7", "1:7", "7", "1:sus4"],
    bass: { calm: B.pedal, combat: B.tread },
    drums: { calm: D.none, combat: D.ritual, drive: D.war },
    arps: { calm: "0...............", busy: "0.......2.......", motionCalm: false },
    motifs: {
      a: [[0, 4, 12], [12, 5, 4], [16, 4, 8], [24, 2, 8]],
      av: [[0, 4, 12], [12, 5, 4], [16, 2, 8], [24, 0, 8]],
      a2: [[0, 5, 8], [8, 3, 8], [16, 1, 16]],
      b: [[0, 7, 8], [8, 6, 4], [12, 5, 4], [16, 4, 12], [28, 2, 4]],
      c: [[0, 3, 8], [8, 1, 8], [16, 0, 8], [24, 3, 8]],
      cv: [[0, 3, 8], [8, 1, 8], [16, 4, 16]],
    },
    forms: [["a", "a2", "b", "c"], ["av", "a2", "b", "cv"]],
    leadPlan: [0, 1, 1, 0],
    mix: { bed: 1, groove: .85, motion: .55, lead: .75 }, echo: .5, reverb: .65,
  },
  // The Deep: B Aeolian at 60, bells over a drone and almost nothing else.
  deepbell: {
    id: "deepbell", name: "The Deep Bell", mood: "vast, cold and still, far below",
    bpm: 60, swing: 0, root: 47, mode: "aeolian", leadOct: 2, pedal: true,
    pad: "strings", arp: "bell", leads: ["bell", "choir", "celesta", "bell"],
    chords: ["1:add9", "1:add9", "1:add9", "1:add9", "6:7", "6:7", "4:7", "5:sus4"],
    bass: { calm: B.pedal, combat: B.pulse },
    drums: { calm: D.none, combat: D.procession, drive: D.rising },
    arps: { calm: "................", busy: "0.......1.......", motionCalm: false },
    motifs: {
      a: [[0, 4, 8], [8, 2, 8], [16, 1, 16]],
      a2: [[0, 7, 8], [8, 4, 8], [16, 2, 12], [28, 3, 4]],
      b: [[0, 5, 8], [8, 4, 8], [16, 0, 16]],
      c: [[0, 3, 8], [8, 2, 8], [16, 1, 8], [24, 0, 8]],
    },
    forms: [["a", "a2", "b", "c"], ["a2", "a", "b", "c"]],
    leadPlan: [1, 0, 1],
    mix: { bed: 1, groove: .85, motion: .5, lead: .6 }, echo: .55, reverb: .7,
  },
  // The open sea, boating and swimming: G Dorian, dulcimer ripples in the echo, dulcimer, strings and horn riding over them.
  saltwind: {
    id: "saltwind", name: "Saltwind", mood: "rolling and wistful, grey water to the horizon",
    bpm: 70, swing: .08, root: 55, mode: "dorian", leadOct: 1, pedal: false,
    pad: "strings", arp: "dulcimer", leads: ["dulcimer", "strings", "flute", "horn"],
    chords: ["1:add9", "1:add9", "4", "4", "7:add9", "7:add9", "3:7", "5:sus4"],
    bass: { calm: B.halves, combat: B.ostinato },
    drums: { calm: D.none, combat: D.ritual, drive: D.war },
    arps: { calm: "0..2..1..3..2...", busy: "0.2.1.3.2.4.1.3." },
    motifs: {
      a: [[0, 4, 6], [6, 5, 2], [8, 4, 4], [12, 2, 4], [16, 1, 8], [24, 0, 8]],
      av: [[0, 4, 6], [6, 5, 2], [8, 4, 4], [12, 2, 4], [16, 1, 6], [22, 2, 2], [24, 4, 8]],
      a2: [[0, 5, 8], [8, 3, 4], [12, 4, 4], [16, 7, 12], [28, 5, 4]],
      b: [[0, 6, 8], [8, 8, 4], [12, 7, 4], [16, 3, 8], [24, 1, 8]],
      c: [[0, 6, 6], [6, 5, 2], [8, 4, 8], [16, 1, 8], [24, 0, 8]],
      cv: [[0, 6, 6], [6, 5, 2], [8, 4, 8], [16, 4, 16]],
    },
    forms: [["a", "a2", "b", "c"], ["av", "a2", "b", "cv"]],
    leadPlan: [1, 1, 0],
    mix: { bed: .9, groove: .8, motion: .75, lead: .8 }, echo: .6, reverb: .55,
  },
  // The Pentagon, castles and keeps: C Aeolian, a stately harpsichord procession under strings and choir.
  fiveHalls: {
    id: "fiveHalls", name: "Five Halls", mood: "stately and mysterious, torchlit stone",
    bpm: 68, swing: 0, root: 48, mode: "aeolian", leadOct: 2, pedal: false,
    pad: "both", arp: "harpsichord", leads: ["harpsichord", "horn", "strings", "horn"],
    chords: ["1:7", "6:7", "4:7", "5:sus4", "1:7", "6:7", "3:7", "5:7"],
    bass: { calm: B.roots, combat: B.tread },
    drums: { calm: D.none, combat: D.march, drive: D.siege },
    arps: { calm: "0...1...2...1...", busy: "0.1.2.3.2.1.3.2." },
    motifs: {
      a: [[0, 4, 8], [8, 2, 4], [12, 1, 4], [16, 0, 8], [24, 2, 8]],
      a2: [[0, 3, 8], [8, 5, 4], [12, 4, 4], [16, 1, 12], [28, 0, 4]],
      b: [[0, 7, 6], [6, 6, 2], [8, 4, 8], [16, 5, 8], [24, 4, 8]],
      c: [[0, 6, 6], [6, 4, 2], [8, 2, 8], [16, 1, 8], [24, -1, 4], [28, 1, 4]],
    },
    forms: [["a", "a2", "b", "c"], ["b", "a2", "a", "c"]],
    leadPlan: [1, 1, 0],
    mix: { bed: .95, groove: .8, motion: .7, lead: .75 }, echo: .3, reverb: .55,
  },
  // The far realms and skylands: the travelling scholar's road. E Hijaz over an E pedal, a little ney shared with the dulcimer, and a
  // soft frame drum walking even in calm.
  astrolabe: {
    id: "astrolabe", name: "The Astrolabe", mood: "strange and airy, a scholar's road east under foreign stars",
    bpm: 72, swing: .12, root: 52, mode: "hijaz", leadOct: 2, pedal: true,
    pad: "strings", arp: "dulcimer", leads: ["ney", "dulcimer", "strings", "dulcimer", "strings"],
    chords: ["1", "1", "2", "1", "7", "4", "2", "1"],
    bass: { calm: B.pedal, combat: B.ostinato },
    drums: { calm: { frame: "X.....o...x....." }, combat: D.ritual, drive: D.war },
    arps: { calm: "0...2.1.....2...", busy: "0.2.1.2.0.2.1.3." },
    motifs: {
      a: [[0, 4, 6], [6, 3, 2], [8, 2, 6], [14, 1, 2], [16, 0, 12], [28, 1, 4]],
      av: [[0, 4, 6], [6, 3, 2], [8, 2, 6], [14, 1, 2], [16, 2, 4], [20, 1, 4], [24, 0, 8]],
      a2: [[0, 3, 8], [8, 1, 4], [12, 2, 4], [16, 0, 8], [24, -3, 8]],
      b: [[0, 6, 8], [8, 3, 4], [12, 5, 4], [16, 0, 8], [24, 3, 8]],
      c: [[0, 5, 6], [6, 4, 2], [8, 3, 8], [16, 2, 6], [22, 1, 2], [24, 0, 8]],
      cv: [[0, 5, 6], [6, 4, 2], [8, 3, 8], [16, 4, 12], [28, 2, 4]],
    },
    forms: [["a", "a2", "b", "c"], ["av", "a2", "b", "cv"]],
    leadPlan: [1, 1, 0, 1],
    mix: { bed: .9, groove: .85, motion: .7, lead: .8 }, echo: .45, reverb: .6,
  },
  // A second walking song for the overworld: F Dorian, horn and lute, a pilgrim's steady pace.
  pilgrimsWay: {
    id: "pilgrimsWay", name: "Pilgrim's Way", mood: "steady and hopeful, a long road between shrines",
    bpm: 72, swing: .1, root: 53, mode: "dorian", leadOct: 1, pedal: false,
    pad: "strings", arp: "lute", leads: ["horn", "lute", "strings", "lute"],
    chords: ["1:7", "4", "1:7", "4", "3:7", "7:add9", "2:7", "5:sus4"],
    bass: { calm: B.halves, combat: B.ostinato },
    drums: { calm: D.heartbeat, combat: D.ritual, drive: D.war },
    arps: { calm: "0...2...1...2...", busy: "0.2.1.2.3.2.1.2." },
    motifs: {
      a: [[0, 4, 6], [6, 6, 2], [8, 4, 4], [12, 2, 4], [16, 5, 8], [24, 3, 8]],
      a2: [[0, 7, 6], [6, 6, 2], [8, 6, 4], [12, 4, 4], [16, 5, 12], [28, 4, 4]],
      b: [[0, 8, 6], [6, 7, 2], [8, 6, 8], [16, 3, 8], [24, 7, 8]],
      c: [[0, 5, 8], [8, 3, 4], [12, 4, 4], [16, 4, 8], [24, 1, 8]],
      cv: [[0, 5, 8], [8, 3, 4], [12, 4, 4], [16, 7, 16]],
    },
    forms: [["a", "a2", "b", "c"], ["a", "a2", "b", "cv"]],
    leadPlan: [1, 1, 0],
    mix: { bed: .9, groove: .8, motion: .7, lead: .8 }, echo: .35, reverb: .5,
  },
  // Later chapters on the overworld: the weather turns, a harpsichord ostinato and frame drum push even in calm.
  stormPass: {
    id: "stormPass", name: "Storm on the Pass", mood: "urgent and rising, sleet and wind on the high road",
    bpm: 80, swing: 0, root: 55, mode: "aeolian", leadOct: 1, pedal: false,
    pad: "strings", arp: "harpsichord", leads: ["strings", "horn", "harpsichord"], arpOct: 0,
    chords: ["1", "7", "6:7", "7", "1", "4:7", "6:7", "5:sus4"],
    bass: { calm: B.pulse, combat: B.ostinato },
    drums: { calm: { frame: "X.......x...o..." }, combat: D.war, drive: D.siege },
    arps: { calm: "0.1.2.1.0.1.2.1.", busy: "0.1.2.3.2.1.2.3." },
    motifs: {
      a: [[0, 4, 6], [6, 5, 2], [8, 4, 4], [12, 2, 4], [16, 3, 8], [24, 1, 8]],
      a2: [[0, 2, 8], [8, 0, 4], [12, 2, 4], [16, 1, 8], [24, 3, 8]],
      b: [[0, 7, 6], [6, 6, 2], [8, 4, 8], [16, 5, 8], [24, 3, 8]],
      c: [[0, 6, 6], [6, 5, 2], [8, 4, 8], [16, 1, 8], [24, 0, 8]],
      cv: [[0, 6, 6], [6, 5, 2], [8, 4, 8], [16, 4, 16]],
    },
    forms: [["a", "a2", "b", "c"], ["a", "a2", "b", "cv"]],
    leadPlan: [1, 1, 1, 0],
    mix: { bed: .9, groove: .85, motion: .75, lead: .75 }, echo: .3, reverb: .45,
  },
  // Later chapters below ground and in the halls: F Phrygian, a slow tread rising toward something opening.
  gateOpens: {
    id: "gateOpens", name: "The Gate Opens", mood: "urgent and rising, stone grinding on stone",
    bpm: 72, swing: 0, root: 53, mode: "phrygian", leadOct: 1, pedal: false,
    pad: "both", arp: "harpsichord", leads: ["horn", "cello", "choir"], arpOct: 0,
    chords: ["1", "1", "2:7", "1", "7", "6:7", "2:7", "1:sus4"],
    bass: { calm: B.pulse, combat: B.tread },
    drums: { calm: D.procession, combat: D.war, drive: D.siege },
    arps: { calm: "0...1...2...1...", busy: "0.1.2.1.0.1.2.3." },
    motifs: {
      a: [[0, 4, 8], [8, 2, 8], [16, 0, 12], [28, 1, 4]],
      av: [[0, 4, 8], [8, 2, 8], [16, 2, 8], [24, 0, 8]],
      a2: [[0, 5, 8], [8, 3, 8], [16, 4, 8], [24, 2, 8]],
      b: [[0, 6, 8], [8, 3, 4], [12, 4, 4], [16, 5, 8], [24, 4, 8]],
      c: [[0, 1, 8], [8, 3, 8], [16, 4, 8], [24, 0, 8]],
    },
    forms: [["a", "a2", "b", "c"], ["av", "a2", "b", "c"]],
    leadPlan: [1, 0, 1, 1],
    mix: { bed: .95, groove: .85, motion: .7, lead: .75 }, echo: .35, reverb: .55,
  },
  // Revelation: the skylands and the late road, a choir and bells over F# Dorian, nearly still.
  observatory: {
    id: "observatory", name: "Observatory of Still Stars", mood: "awe, wide and slow, the sky turning overhead",
    bpm: 62, swing: 0, root: 54, mode: "dorian", leadOct: 2, pedal: true,
    pad: "both", arp: "dulcimer", leads: ["choir", "celesta", "strings", "bell"],
    chords: ["1:add9", "1:add9", "4", "4", "3:7", "3:7", "7:add9", "5:sus4"],
    bass: { calm: B.pedal, combat: B.pulse },
    drums: { calm: D.none, combat: D.procession, drive: D.rising },
    arps: { calm: "0.......2.......", busy: "0...2...1...3..." },
    motifs: {
      a: [[0, 4, 8], [8, 2, 8], [16, 1, 16]],
      a2: [[0, 3, 8], [8, -2, 8], [16, 0, 16]],
      b: [[0, 2, 8], [8, 1, 8], [16, -1, 16]],
      c: [[0, 1, 8], [8, 0, 8], [16, -3, 8], [24, 0, 8]],
      cv: [[0, 1, 8], [8, 0, 8], [16, 4, 16]],
    },
    forms: [["a", "a2", "b", "c"], ["a", "a2", "b", "cv"]],
    leadPlan: [1, 1, 0],
    mix: { bed: 1, groove: .8, motion: .6, lead: .6 }, echo: .55, reverb: .75,
  },
  // The shared boss track: D Phrygian, still slow, timpani and a low ostinato under an ominous choir. A world beast's own
  // theme (BOSS_THEMES in soundtrack-director.ts) is any further entry here with boss: true.
  boss: {
    id: "boss", name: "The Old Beasts Wake", mood: "heavy and ominous, the ground itself answering",
    bpm: 76, swing: 0, root: 50, mode: "phrygian", leadOct: 2, pedal: false, boss: true, intensityFloor: .72,
    pad: "both", arp: "harpsichord", leads: ["choir", "horn", "cello"], arpOct: 0,
    chords: ["1", "1", "2:7", "1", "6:7", "7:7", "1:sus4", "1"],
    bass: { calm: B.ostinato, combat: B.ostinato },
    drums: { calm: D.rising, combat: D.war, drive: D.siege },
    arps: { calm: "0.1.2.1.0.1.2.1.", busy: "0.1.2.1.0.1.2.3." },
    motifs: {
      a: [[0, 0, 6], [6, 1, 2], [8, 2, 8], [16, 4, 12], [28, 5, 4]],
      a2: [[0, 3, 8], [8, 5, 8], [16, 4, 8], [24, 2, 8]],
      b: [[0, 4, 8], [8, 2, 8], [16, 1, 8], [24, -1, 8]],
      c: [[0, 3, 8], [8, 4, 8], [16, 0, 16]],
    },
    forms: [["a", "a2", "b", "c"], ["a", "a2", "b", "c"]],
    leadPlan: [1, 1, 1, 0],
    mix: { bed: .9, groove: .8, motion: .75, lead: .75 }, echo: .3, reverb: .5,
  },
};

// ---- Ten more tracks (Tim, 2026-11-27: "come up with 10 more tracks ... so that we can just hear more songs"). Every one is
// ORIGINAL and in the album's house style: downtempo, modal minor (and one more Hijaz), drones, plucks and bells, frame drum, toms
// and timpani only, adaptive by tier like the songs above. None is a boss theme. MUSIC_SELECTION adds them, at a lower weight
// than each place's opener, to the places that had the fewest songs, so a journey's rotation (every 2-4 minutes) reaches them.
export const MORE_SONGS = {
  // The towns and the Refuge by day: A Dorian, a lute and harpsichord trading a market tune under lantern strings.
  lanternCross: {
    id: "lanternCross", name: "Lanterns at the Market Cross", mood: "warm and unhurried, stalls and lanterns at a crossroads",
    bpm: 70, swing: .14, root: 57, mode: "dorian", leadOct: 1, pedal: false,
    pad: "strings", arp: "lute", leads: ["lute", "harpsichord", "strings", "lute"],
    chords: ["1", "4:7", "1", "5:sus4", "3", "4", "2:7", "5:sus4"],
    bass: { calm: B.halves, combat: B.ostinato },
    drums: { calm: { frame: "X.......o...o..." }, combat: D.ritual, drive: D.war },
    arps: { calm: "0..2..1.0..3..2.", busy: "0.2.1.3.0.2.1.3." },
    motifs: {
      a: [[0, 4, 6], [6, 3, 2], [8, 2, 8], [16, 3, 4], [20, 5, 4], [24, 7, 8]],
      a2: [[0, 2, 8], [8, 0, 4], [12, 1, 4], [16, 4, 12], [28, 3, 4]],
      b: [[0, 6, 6], [6, 5, 2], [8, 4, 8], [16, 5, 8], [24, 3, 6], [30, 2, 2]],
      c: [[0, 3, 8], [8, 1, 4], [12, 2, 4], [16, 4, 8], [24, 1, 8]],
      cv: [[0, 5, 8], [8, 3, 8], [16, 4, 12], [28, 3, 4]],
    },
    forms: [["a", "a2", "b", "c"], ["a", "a2", "b", "cv"]],
    leadPlan: [1, 1, 0],
    mix: { bed: .9, groove: .8, motion: .75, lead: .8 }, echo: .35, reverb: .45,
  },
  // Open meadows by day: C Dorian, dulcimer seeds blowing over strings, a choir far off, a recorder now and then.
  thistledown: {
    id: "thistledown", name: "Thistledown Meadow", mood: "light and drifting, seed heads on a long wind",
    bpm: 64, swing: .06, root: 48, mode: "dorian", leadOct: 2, pedal: false,
    pad: "strings", arp: "dulcimer", leads: ["strings", "dulcimer", "choir", "recorder"],
    chords: ["1:add9", "7", "4:add9", "1", "3:7", "7", "4", "5:sus2"],
    bass: { calm: B.breath, combat: B.pulse },
    drums: { calm: D.none, combat: D.procession, drive: D.rising },
    arps: { calm: "0...1...2.....1.", busy: "0.1.2.1.3.2.1.2." },
    motifs: {
      a: [[0, 2, 8], [8, 4, 6], [14, 3, 2], [16, 1, 12], [28, 0, 4]],
      a2: [[0, 5, 8], [8, 3, 4], [12, 4, 4], [16, 2, 8], [24, 0, 8]],
      b: [[0, 4, 4], [4, 6, 4], [8, 2, 8], [16, 3, 10], [26, 1, 6]],
      c: [[0, 0, 8], [8, 3, 4], [12, 2, 4], [16, 1, 8], [24, 4, 8]],
      cv: [[0, 5, 12], [12, 3, 4], [16, 4, 16]],
    },
    forms: [["a", "a2", "b", "c"], ["a", "a2", "b", "cv"]],
    leadPlan: [1, 0, 1, 1],
    mix: { bed: .95, groove: .75, motion: .7, lead: .75 }, echo: .5, reverb: .6,
  },
  // Dusk and dark country: Bb Aeolian, low and warm; a cello by the fire, a lute turning, the strings like smoke going up.
  hearthsmoke: {
    id: "hearthsmoke", name: "Hearthsmoke", mood: "low and warm, a fire banked against the dark country",
    bpm: 60, swing: 0, root: 46, mode: "aeolian", leadOct: 2, pedal: true,
    pad: "strings", arp: "lute", leads: ["cello", "lute", "choir", "strings"],
    chords: ["1:sus2", "1", "6:add9", "3", "4:7", "4", "7:sus4", "1"],
    bass: { calm: B.pedal, combat: B.tread },
    drums: { calm: D.heartbeat, combat: D.ritual, drive: D.war },
    arps: { calm: "0.......1...2...", busy: "0...1.2.0...1.2.", motionCalm: false },
    motifs: {
      a: [[0, 4, 8], [8, 1, 4], [12, 2, 4], [16, 0, 12], [28, -1, 4]],
      a2: [[0, 7, 8], [8, 5, 4], [12, 6, 4], [16, 4, 8], [24, 2, 8]],
      b: [[0, 5, 6], [6, 4, 2], [8, 3, 8], [16, 2, 2], [18, 3, 2], [20, 5, 4], [24, 7, 8]],
      c: [[0, 3, 8], [8, 2, 8], [16, 0, 16]],
      cv: [[0, 6, 8], [8, 2, 4], [12, 1, 4], [16, 0, 16]],
    },
    forms: [["a", "a2", "b", "c"], ["a", "a2", "b", "cv"]],
    leadPlan: [1, 1, 0],
    mix: { bed: 1, groove: .8, motion: .6, lead: .75 }, echo: .4, reverb: .6,
  },
  // Fens, mires and fog at dusk: C# Phrygian, cold bells and a celesta like marsh lights over a choir drone.
  fenLights: {
    id: "fenLights", name: "Lights over the Fen", mood: "eerie and gentle, small lights drifting over black water",
    bpm: 66, swing: 0, root: 49, mode: "phrygian", leadOct: 2, pedal: true,
    pad: "choir", arp: "bell", leads: ["bell", "choir", "celesta", "strings"],
    chords: ["1", "2", "7", "1", "6:7", "2", "4:7", "1:sus4"],
    bass: { calm: B.pedal, combat: B.pulse },
    drums: { calm: D.none, combat: D.procession, drive: D.rising },
    arps: { calm: "0.....2.......1.", busy: "0...2...1.3...2.", motionCalm: false },
    motifs: {
      a: [[0, 2, 8], [8, 4, 4], [12, 3, 4], [16, 1, 8], [24, 3, 8]],
      a2: [[0, 6, 8], [8, 3, 8], [16, 4, 8], [24, 2, 4], [28, 1, 4]],
      b: [[0, 7, 10], [10, 5, 2], [12, 4, 4], [16, 3, 12], [28, 1, 4]],
      c: [[0, 5, 8], [8, 2, 8], [16, 0, 16]],
      cv: [[0, 3, 8], [8, 0, 8], [16, 4, 8], [24, 0, 8]],
    },
    forms: [["a", "a2", "b", "c"], ["a", "a2", "b", "cv"]],
    leadPlan: [1, 0, 1],
    mix: { bed: 1, groove: .8, motion: .65, lead: .7 }, echo: .6, reverb: .7,
  },
  // Dungeons: D Aeolian, one candle's worth of harpsichord, a low cello, long rests, a dark flute for one turn in four.
  undercroft: {
    id: "undercroft", name: "Candle in the Undercroft", mood: "close and hushed, a small light under heavy vaults",
    bpm: 62, swing: 0, root: 50, mode: "aeolian", leadOct: 1, pedal: true,
    pad: "strings", arp: "harpsichord", leads: ["cello", "harpsichord", "choir", "flute"],
    chords: ["1:7", "1:7", "4", "6:add9", "3:7", "7", "5:sus4", "5"],
    bass: { calm: B.pedal, combat: B.tread },
    drums: { calm: D.none, combat: D.ritual, drive: D.war },
    arps: { calm: "0.......2.......", busy: "0...1...2...1.3.", motionCalm: false },
    motifs: {
      a: [[0, 4, 8], [8, 6, 4], [12, 4, 4], [16, 2, 8], [24, 0, 8]],
      a2: [[0, 3, 8], [8, 5, 6], [14, 4, 2], [16, 2, 12], [28, 0, 4]],
      b: [[0, 4, 4], [4, 2, 4], [8, 1, 8], [16, 3, 8], [24, 6, 8]],
      c: [[0, 4, 8], [8, 1, 8], [16, 6, 8], [24, 4, 8]],
      cv: [[0, 0, 8], [8, 1, 4], [12, 2, 4], [16, 1, 12], [28, 0, 4]],
    },
    forms: [["a", "a2", "b", "c"], ["a", "a2", "b", "cv"]],
    leadPlan: [1, 0, 1, 0],
    mix: { bed: 1, groove: .85, motion: .55, lead: .75 }, echo: .45, reverb: .65,
  },
  // The Deep and old vaults: B Dorian at the album's slowest walk, roots growing through stone; a choir and cello, one bell.
  rootVault: {
    id: "rootVault", name: "Roots Through the Vault", mood: "slow and patient, old roots splitting older stone",
    bpm: 58, swing: 0, root: 47, mode: "dorian", leadOct: 1, pedal: true,
    pad: "both", arp: "bell", leads: ["choir", "cello", "bell", "strings"],
    chords: ["1:sus2", "1", "3:add9", "3", "7:add9", "4", "1:sus2", "5:sus4"],
    bass: { calm: B.pedal, combat: B.halves },
    drums: { calm: D.none, combat: D.procession, drive: D.rising },
    arps: { calm: "0...............", busy: "0.......1.......", motionCalm: false },
    motifs: {
      a: [[0, 4, 12], [12, 1, 4], [16, 2, 8], [24, 0, 8]],
      a2: [[0, 6, 8], [8, 3, 8], [16, 4, 12], [28, 2, 4]],
      b: [[0, 8, 8], [8, 6, 8], [16, 5, 10], [26, 3, 6]],
      c: [[0, 1, 8], [8, 0, 8], [16, -3, 16]],
      cv: [[0, 4, 8], [8, 1, 8], [16, 0, 16]],
    },
    forms: [["a", "a2", "b", "c"], ["a", "a2", "b", "cv"]],
    leadPlan: [1, 0, 0, 1],
    mix: { bed: 1, groove: .85, motion: .5, lead: .7 }, echo: .5, reverb: .75,
  },
  // Flooded halls below: F Aeolian, a dulcimer dripping into the echo, celesta and bell over a choir.
  drownedCistern: {
    id: "drownedCistern", name: "The Drowned Cistern", mood: "still and glimmering, water standing in the dark",
    bpm: 60, swing: 0, root: 53, mode: "aeolian", leadOct: 1, pedal: true,
    pad: "choir", arp: "dulcimer", leads: ["dulcimer", "celesta", "choir", "bell"],
    chords: ["1:add9", "3:add9", "6:add9", "4:add9", "1:add9", "3", "7:add9", "5:sus4"],
    bass: { calm: B.pedal, combat: B.pulse },
    drums: { calm: D.none, combat: D.procession, drive: D.rising },
    arps: { calm: "0.....3.....1...", busy: "0..3..1..2..0.3.", motionCalm: false },
    motifs: {
      a: [[0, 2, 6], [6, 1, 2], [8, 0, 8], [16, 4, 8], [24, 3, 8]],
      a2: [[0, 5, 8], [8, 2, 8], [16, 3, 4], [20, 4, 4], [24, 0, 8]],
      b: [[0, 4, 4], [4, 2, 4], [8, 1, 8], [16, 6, 8], [24, 4, 8]],
      c: [[0, 6, 8], [8, 3, 8], [16, 1, 12], [28, 0, 4]],
      cv: [[0, 3, 8], [8, 1, 6], [14, 2, 2], [16, 4, 12], [28, 3, 4]],
    },
    forms: [["a", "a2", "b", "c"], ["a", "a2", "b", "cv"]],
    leadPlan: [1, 1, 0],
    mix: { bed: 1, groove: .8, motion: .7, lead: .7 }, echo: .65, reverb: .75,
  },
  // The sea near shore: E Dorian with a rolling swing, a horn over the surf, dulcimer spray, a recorder like a gull.
  shoalGulls: {
    id: "shoalGulls", name: "Gulls over the Shoal", mood: "breezy and bright-edged, surf on a sandbar",
    bpm: 74, swing: .16, root: 52, mode: "dorian", leadOct: 1, pedal: false,
    pad: "strings", arp: "dulcimer", leads: ["horn", "dulcimer", "strings", "recorder"],
    chords: ["1", "7", "4:add9", "1", "3", "7:sus2", "4", "5:7"],
    bass: { calm: B.halves, combat: B.ostinato },
    drums: { calm: { frame: "X.....o.....o..." }, combat: D.ritual, drive: D.war },
    arps: { calm: "0..2..1..3..1...", busy: "0.2.1.3.2.1.3.2." },
    motifs: {
      a: [[0, 0, 4], [4, 2, 4], [8, 4, 8], [16, 3, 6], [22, 1, 2], [24, 6, 8]],
      a2: [[0, 5, 8], [8, 4, 4], [12, 3, 4], [16, 2, 12], [28, 1, 4]],
      b: [[0, 6, 6], [6, 5, 2], [8, 4, 8], [16, 3, 8], [24, 7, 8]],
      c: [[0, 3, 4], [4, 5, 4], [8, 7, 8], [16, 6, 8], [24, 4, 8]],
      cv: [[0, 5, 8], [8, 3, 8], [16, 4, 4], [20, 3, 4], [24, 1, 8]],
    },
    forms: [["a", "a2", "b", "c"], ["a", "a2", "b", "cv"]],
    leadPlan: [1, 1, 0, 1],
    mix: { bed: .9, groove: .8, motion: .75, lead: .8 }, echo: .55, reverb: .5,
  },
  // Castles, keeps and the Pentagon: Eb Dorian, a faded procession; strings and horn under old banners, a harpsichord walking.
  dustBanners: {
    id: "dustBanners", name: "Dust on the Banners", mood: "stately and faded, a hall that remembers its feasts",
    bpm: 64, swing: 0, root: 51, mode: "dorian", leadOct: 1, pedal: false,
    pad: "both", arp: "harpsichord", leads: ["strings", "horn", "harpsichord", "choir"],
    chords: ["1:7", "3", "4:7", "1", "7:add9", "3:7", "2:7", "5:sus4"],
    bass: { calm: B.roots, combat: B.tread },
    drums: { calm: D.none, combat: D.march, drive: D.siege },
    arps: { calm: "0...2...1...2...", busy: "0.1.2.1.3.2.1.2." },
    motifs: {
      a: [[0, 0, 8], [8, 2, 8], [16, 4, 6], [22, 5, 2], [24, 6, 8]],
      a2: [[0, 5, 8], [8, 3, 4], [12, 2, 4], [16, 4, 8], [24, 2, 8]],
      b: [[0, 8, 8], [8, 7, 4], [12, 6, 4], [16, 4, 12], [28, 3, 4]],
      c: [[0, 3, 8], [8, 1, 8], [16, 0, 8], [24, -3, 8]],
      cv: [[0, 5, 8], [8, 3, 6], [14, 2, 2], [16, 1, 16]],
    },
    forms: [["a", "a2", "b", "c"], ["a", "a2", "b", "cv"]],
    leadPlan: [1, 1, 0],
    mix: { bed: .95, groove: .8, motion: .7, lead: .75 }, echo: .3, reverb: .55,
  },
  // The far realms and skylands: A Hijaz, glassy and high; a celesta and bells on the line where the sky turns, a ney once.
  glassMeridian: {
    id: "glassMeridian", name: "The Glass Meridian", mood: "high, clear and strange, the line where the sky turns",
    bpm: 66, swing: .08, root: 57, mode: "hijaz", leadOct: 1, pedal: true,
    pad: "choir", arp: "bell", leads: ["celesta", "strings", "choir", "ney"],
    chords: ["1:sus4", "1", "7", "2", "4", "7", "2", "1"],
    bass: { calm: B.pedal, combat: B.ostinato },
    drums: { calm: { frame: "X.........o....." }, combat: D.ritual, drive: D.war },
    arps: { calm: "0...2...1.......", busy: "0.2.1.2.0.3.1.2." },
    motifs: {
      a: [[0, 4, 8], [8, 3, 8], [16, 2, 8], [24, 0, 8]],
      a2: [[0, 6, 4], [4, 5, 4], [8, 3, 8], [16, 1, 12], [28, 2, 4]],
      b: [[0, 5, 8], [8, 7, 8], [16, 6, 6], [22, 5, 2], [24, 3, 8]],
      c: [[0, 1, 6], [6, 2, 2], [8, 3, 8], [16, 4, 8], [24, 2, 8]],
      cv: [[0, 5, 8], [8, 3, 4], [12, 2, 4], [16, 0, 16]],
    },
    forms: [["a", "a2", "b", "c"], ["a", "a2", "b", "cv"]],
    leadPlan: [1, 0, 1, 1],
    mix: { bed: 1, groove: .8, motion: .75, lead: .75 }, echo: .55, reverb: .7,
  },
};
Object.assign(SONGS, MORE_SONGS);

// ---- Town songs (Tim, 2026-11-28: a town gets music of its own: Ember Refuge, the hamlets, villages, outposts and market towns,
// the old settlements and the towns raised where a Listener fell; soundtrack-director.ts musicContext "town"). Two ORIGINAL pieces
// in the house style, calm and warm, written for the towns; MUSIC_SELECTION's "town" rows add Lanterns at the Market Cross and
// Hearthsmoke beside them. Neither is a boss theme, and neither shares a chord progression or a lead motif with any other song.
export const TOWN_SONGS = {
  // The town's heart: Ab Dorian, a horn and dulcimer singing over a turning harpsichord, neighbours by the well; a recorder once.
  wellSquare: {
    id: "wellSquare", name: "The Well in the Square", mood: "warm and easy, neighbours by the well at the heart of a town",
    bpm: 68, swing: .1, root: 56, mode: "dorian", leadOct: 1, pedal: false,
    pad: "strings", arp: "harpsichord", leads: ["horn", "dulcimer", "strings", "recorder"],
    chords: ["1:7", "4", "7", "4", "1:7", "3", "4:add9", "5:sus4"],
    bass: { calm: B.halves, combat: B.ostinato },
    drums: { calm: { frame: "X...o.......o..." }, combat: D.ritual, drive: D.war },
    arps: { calm: "0...1.2...1...3.", busy: "0.1.2.1.3.1.2.1." },
    motifs: {
      a: [[0, 2, 4], [4, 4, 4], [8, 6, 6], [14, 5, 2], [16, 5, 8], [24, 3, 4], [28, 4, 4]],
      a2: [[0, 3, 8], [8, 1, 4], [12, 2, 4], [16, 0, 12], [28, 2, 4]],
      b: [[0, 7, 6], [6, 6, 2], [8, 4, 8], [16, 6, 6], [22, 5, 2], [24, 4, 8]],
      c: [[0, 5, 6], [6, 4, 2], [8, 3, 8], [16, 1, 8], [24, 0, 8]],
      cv: [[0, 5, 6], [6, 4, 2], [8, 3, 8], [16, 4, 16]],
    },
    forms: [["a", "a2", "b", "c"], ["a", "a2", "b", "cv"]],
    leadPlan: [1, 1, 0],
    mix: { bed: .9, groove: .8, motion: .7, lead: .8 }, echo: .35, reverb: .5,
  },
  // Lamps lit along the lanes at evening: Eb Aeolian, a cello walking the lanes, a harpsichord and strings answering, a dulcimer
  // turning like a lamplighter's pole; a flute once.
  lamplighter: {
    id: "lamplighter", name: "The Lamplighter's Round", mood: "gentle and homely, lamps lit one by one along a town's lanes",
    bpm: 63, swing: .06, root: 51, mode: "aeolian", leadOct: 2, pedal: false,
    pad: "strings", arp: "dulcimer", leads: ["cello", "harpsichord", "strings", "flute"],
    chords: ["1", "6", "3", "7", "4:7", "6:add9", "1:sus2", "5"],
    bass: { calm: B.breath, combat: B.pulse },
    drums: { calm: D.none, combat: D.procession, drive: D.rising },
    arps: { calm: "0.......1...2...", busy: "0...1.2.3...2.1." },
    motifs: {
      a: [[0, 4, 8], [8, 2, 6], [14, 3, 2], [16, 5, 12], [28, 4, 4]],
      a2: [[0, 6, 6], [6, 5, 2], [8, 4, 8], [16, 3, 8], [24, 1, 8]],
      b: [[0, 5, 4], [4, 7, 4], [8, 9, 8], [16, 7, 6], [22, 6, 2], [24, 5, 8]],
      c: [[0, 4, 8], [8, 1, 4], [12, 2, 4], [16, 1, 8], [24, -1, 8]],
      cv: [[0, 4, 8], [8, 1, 4], [12, 2, 4], [16, 4, 16]],
    },
    forms: [["a", "a2", "b", "c"], ["a", "a2", "b", "cv"]],
    leadPlan: [1, 1, 0, 1],
    mix: { bed: 1, groove: .8, motion: .6, lead: .75 }, echo: .45, reverb: .6,
  },
};
Object.assign(SONGS, TOWN_SONGS);

// ---- The world bosses' own themes (Phase 2, Tim 2026-11-14: "each world boss gets its own unique track"). Each is ORIGINAL,
// from the album's palette (modal minor and Hijaz, strings, choir, horn, plucks, bells, drones; frame drum, toms and timpani
// only), with its own mode, tempo, lines and voices for that creature's story (LINER_NOTES). BOSS_THEMES (soundtrack-director.ts)
// maps each beast to its theme. intensityFloor is where its fight starts (.34 combat, .7 driving). `variantOf` marks a form of
// another theme (the same lines, rescored), `tremolo` bows the string pad (Hz), `modes` turns the mode each phrase.
export const BOSS_SONGS = {
  // The Ashen Moth: F# Phrygian, wings of ash fluttering in the dulcimer, a tremolo string pad, a celesta line like sparks.
  cinderWings: {
    id: "cinderWings", name: "Wings of Cinder", mood: "fluttering and eerie, ash drifting up from a burning wood",
    bpm: 74, swing: 0, root: 54, mode: "phrygian", leadOct: 1, pedal: false, boss: true, intensityFloor: .45, tremolo: 7.5,
    pad: "strings", arp: "dulcimer", leads: ["celesta", "strings", "celesta", "choir"],
    chords: ["1", "2", "1", "7", "6", "2", "4:7", "5"],
    bass: { calm: [[0, "R", 8], [8, "5", 8]], combat: [[0, "R", 2], [3, "R", 1], [4, "5", 2], [8, "R", 2], [11, "R", 1], [12, "8", 2]] },
    drums: { calm: { frame: "X.......o.o....." }, combat: { frame: "X..o.oX...o.o...", tom: "........x......." }, drive: { frame: "X.oo.oX.x.oo.ox.", tom: "....x.......x.x.", timp: "X..............." } },
    arps: { calm: "0.1.2.1.....2.1.", busy: "0121012101210121" },
    motifs: {
      a: [[0, 2, 2], [2, 1, 2], [4, 2, 2], [6, 4, 2], [8, 0, 8], [16, 1, 2], [18, 2, 2], [20, 1, 2], [22, -1, 2], [24, 1, 8]],
      a2: [[0, 4, 6], [6, 3, 2], [8, 2, 8], [16, 3, 2], [18, 4, 2], [20, 5, 2], [22, 4, 2], [24, 3, 8]],
      b: [[0, 7, 4], [4, 8, 2], [6, 7, 2], [8, 5, 8], [16, 6, 2], [18, 5, 2], [20, 6, 2], [22, 8, 2], [24, 5, 8]],
      c: [[0, 3, 4], [4, 2, 2], [6, 1, 2], [8, 2, 8], [16, 4, 4], [20, 3, 2], [22, 1, 2], [24, 0, 8]],
    },
    forms: [["a", "a2", "b", "c"], ["a2", "a", "b", "c"]],
    leadPlan: [1, 1, 0, 1],
    // Understated: no add9 or major seventh, the cadence left on the diminished v, a tritone hidden in the pad, a cold bell off the beat.
    dissonance: [5, 6], dark: { shade: .45, sub: .6, shadow: [6], beat: .6, toll: { every: 3, steps: [7, 13], ints: [13, 18] }, sag: .25 },
    mix: { bed: .85, groove: .7, motion: .8, lead: .8 }, echo: .5, reverb: .6,
  },
  // The Briar Stag: A Dorian at a gallop, hunting horns in fourths and fifths, a lute running beside them through the thorns.
  briarHunt: {
    id: "briarHunt", name: "The Briar Hunt", mood: "a forest hunt at full tilt, horns through the thorn wood",
    bpm: 80, swing: .1, root: 57, mode: "aeolian", leadOct: 1, pedal: false, boss: true, intensityFloor: .5,
    pad: "strings", arp: "lute", leads: ["horn", "lute", "horn", "strings"],
    chords: ["1", "7", "4", "1", "3", "7", "4:sus2", "5:7"],
    bass: { calm: [[0, "R", 8], [8, "5", 8]], combat: [[0, "R", 2], [3, "R", 1], [4, "5", 2], [6, "R", 2], [8, "R", 2], [11, "R", 1], [12, "5", 2], [14, "8", 2]] },
    drums: { calm: { frame: "X..x..x.X......." }, combat: { frame: "X..x..x.X..x..x.", tom: "..............x." }, drive: { frame: "X.xx.xx.X.xx.xx.", tom: "......x.....x.xx", timp: "X.......X......." } },
    arps: { calm: "0..2..1.0..2..3.", busy: "0.21.2120.21.232" },
    motifs: {
      a: [[0, 0, 2], [2, 4, 2], [4, 4, 4], [8, 7, 6], [14, 4, 2], [16, 3, 8], [24, 1, 8]],
      a2: [[0, 3, 4], [4, 5, 2], [6, 4, 2], [8, 3, 8], [16, 4, 6], [22, 2, 2], [24, 0, 8]],
      b: [[0, 6, 6], [6, 5, 2], [8, 4, 4], [12, 2, 4], [16, 3, 4], [20, 4, 2], [22, 3, 2], [24, 1, 8]],
      c: [[0, 4, 8], [8, 3, 4], [12, 1, 4], [16, 1, 8], [24, 4, 8]],
      cv: [[0, 4, 6], [6, 5, 2], [8, 3, 4], [12, 1, 4], [16, 4, 4], [20, 6, 4], [24, 3, 8]],
    },
    forms: [["a", "a2", "b", "c"], ["a", "a2", "b", "cv"]],
    leadPlan: [1, 1, 1, 0],
    // Calm: Aeolian now (the bright Dorian sixth gone), a quiet minor 2nd shadow under the chords.
    dark: { shade: .3, sub: .5, shadow: [1] },
    mix: { bed: .85, groove: .85, motion: .75, lead: .8 }, echo: .3, reverb: .45,
  },
  // The Crimson Tyrant: Eb Aeolian, broad and royal; horns and a choir over timpani, the court of a dragon that burns what it claims.
  crimsonCrown: {
    id: "crimsonCrown", name: "The Crimson Crown", mood: "fire and majesty, a dragon's court in smoke",
    bpm: 68, swing: 0, root: 51, mode: "aeolian", leadOct: 1, pedal: false, boss: true, intensityFloor: .5,
    pad: "both", arp: "harpsichord", leads: ["horn", "choir", "horn", "strings"], arpOct: 0,
    chords: ["1", "6", "7", "1", "2:7", "6", "7:sus4", "5"],
    bass: { calm: [[0, "R", 16]], combat: [[0, "R", 3], [3, "R", 1], [4, "5", 4], [8, "R", 3], [11, "R", 1], [12, "7", 4]] },
    drums: { calm: { timp: "X.......x......." }, combat: { timp: "X.......X...x.x.", frame: "X.......x......." }, drive: { timp: "X.......X...x.xx", frame: "X...x...X...x.x.", tom: "....x.......x..." } },
    arps: { calm: "0...1...2...1...", busy: "0.1.2.3.4.3.2.1." },
    motifs: {
      a: [[0, 0, 4], [4, 2, 4], [8, 4, 8], [16, 5, 6], [22, 4, 2], [24, 2, 8]],
      a2: [[0, 6, 8], [8, 3, 4], [12, 4, 4], [16, 2, 8], [24, 4, 8]],
      b: [[0, 7, 6], [6, 6, 2], [8, 5, 8], [16, 7, 8], [24, 9, 8]],
      c: [[0, 6, 8], [8, 2, 4], [12, 3, 4], [16, 4, 8], [24, 1, 8]],
      cv: [[0, 6, 8], [8, 2, 4], [12, 3, 4], [16, 4, 4], [20, 6, 4], [24, 4, 8]],
    },
    forms: [["a", "a2", "b", "c"], ["a", "a2", "b", "cv"]],
    leadPlan: [1, 1, 0, 1],
    // Understated: the throne is cinders. No add9, a half-diminished ii mid-procession, horns that sag, the court choir on a darker vowel.
    dissonance: [6], dark: { shade: .4, sub: .8, shadow: [1], beat: .5, sag: .3, skip: .1, vowel: "oh" },
    mix: { bed: .9, groove: .85, motion: .7, lead: .8 }, echo: .25, reverb: .6,
  },
  // The Doom Chaser: G Phrygian at the album's top speed, a low harpsichord ostinato and a galloping bass that never rest,
  // a dark choir above. It is always behind you: its fight starts driving.
  longPursuit: {
    id: "longPursuit", name: "The Long Pursuit", mood: "dark pursuit, footfalls that never stop",
    bpm: 84, swing: 0, root: 55, mode: "phrygian", leadOct: 1, pedal: false, boss: true, intensityFloor: .72,
    pad: "choir", arp: "harpsichord", leads: ["choir", "cello", "choir", "horn"], arpOct: 0,
    chords: ["1", "6", "5", "1", "4", "6", "2", "1:sus2"],
    bass: { calm: [[0, "R", 2], [4, "R", 2], [8, "R", 2], [12, "T", 2]], combat: [[0, "R", 1], [1, "R", 1], [2, "R", 2], [4, "R", 1], [5, "R", 1], [6, "5", 2], [8, "R", 1], [9, "R", 1], [10, "R", 2], [12, "T", 2], [14, "7", 2]] },
    drums: { calm: { frame: "X...x...X...x...", tom: "..............o." }, combat: { frame: "X.x.x.x.X.x.x.x.", tom: "...x.....x...x..", timp: "X..............." }, drive: { frame: "X..xX..xX..xX.x.", tom: "..x.......x...x.", timp: "X.......X......." } },
    arps: { calm: "0.1.0.2.0.1.0.2.", busy: "01.201.201.201.2" },
    motifs: {
      a: [[0, 4, 8], [8, 2, 6], [14, 1, 2], [16, 2, 8], [24, 0, 8]],
      a2: [[0, 3, 8], [8, 1, 6], [14, 2, 2], [16, 0, 8], [24, -3, 8]],
      b: [[0, 5, 4], [4, 4, 2], [6, 5, 2], [8, 7, 8], [16, 6, 4], [20, 5, 4], [24, 2, 8]],
      c: [[0, 1, 8], [8, 3, 8], [16, 1, 4], [20, 0, 4], [24, 0, 8]],
    },
    forms: [["a", "a2", "b", "c"]],
    leadPlan: [1, 1, 1, 0],
    // Overt: a diminished chord where the minor vii was, the gallop walking to the tritone, a heartbeat, a growling choir, a bar of silence
    // before it lands; the driving drums thinned to leave room for the dread.
    dissonance: [6, 10], dark: { shade: .55, sub: .9, growl: .8, heart: .7, drop: 2 },
    mix: { bed: .9, groove: .9, motion: .75, lead: .75 }, echo: .25, reverb: .45,
  },
  // The Lightning Giant: A Phrygian, a storm that works like an engine; struck bells in a fixed, mechanical figure, a pounding tom.
  thunderEngine: {
    id: "thunderEngine", name: "Thunder Engine", mood: "a mechanical storm, iron bells in the thunderhead",
    bpm: 78, swing: 0, root: 45, mode: "phrygian", leadOct: 2, pedal: false, boss: true, intensityFloor: .5,
    pad: "strings", arp: "bell", leads: ["bell", "horn", "strings", "horn"],
    chords: ["1", "1", "2", "2", "7", "7", "4:7", "2:sus2"],
    bass: { calm: [[0, "R", 4], [8, "R", 4]], combat: [[0, "R", 2], [4, "R", 2], [6, "R", 1], [8, "R", 2], [12, "5", 2], [14, "R", 1]] },
    drums: { calm: { tom: "X.......X......." }, combat: { tom: "X...X...X...X...", frame: "..x...x...x...x." }, drive: { tom: "X.x.X...X.x.X.xx", frame: "..x...x...x...x.", timp: "X.......X......." } },
    arps: { calm: "0...0...1...0...", busy: "0.0.1...0.0.1.2." },
    motifs: {
      a: [[0, 0, 2], [2, 0, 2], [4, 1, 2], [6, 0, 2], [8, 4, 8], [16, 0, 2], [18, 0, 2], [20, 1, 2], [22, 0, 2], [24, 2, 8]],
      a2: [[0, 1, 2], [2, 1, 2], [4, 2, 2], [6, 1, 2], [8, 5, 8], [16, 1, 2], [18, 1, 2], [20, 2, 2], [22, 3, 2], [24, 3, 8]],
      b: [[0, 6, 4], [4, 5, 4], [8, 3, 8], [16, 1, 8], [24, 6, 8]],
      c: [[0, 5, 8], [8, 4, 4], [12, 2, 4], [16, 1, 8], [24, 2, 8]],
    },
    forms: [["a", "a2", "b", "c"]],
    leadPlan: [1, 1, 0, 1],
    // Understated: an engine that misses a beat now and then, a tritone under the bells, the major seventh gone.
    dark: { shade: .4, sub: .7, shadow: [6], beat: .8, skip: .12, sag: .2 },
    mix: { bed: .8, groove: .95, motion: .8, lead: .75 }, echo: .35, reverb: .45,
  },
  // The Morphing Blob: on C#, a shape that will not hold. Each phrase turns the mode (Dorian, Aeolian, Phrygian) under the same
  // chords and lines, so the dulcimer's tune keeps its outline while its colour slides; a lopsided 3+3+2 pulse.
  shapeless: {
    id: "shapeless", name: "The Shapeless Thing", mood: "shifting and uneasy, never the same shape twice",
    bpm: 70, swing: .14, root: 49, mode: "dorian", modes: ["dorian", "aeolian", "phrygian"], leadOct: 2, pedal: false, boss: true, intensityFloor: .45,
    pad: "strings", arp: "dulcimer", leads: ["dulcimer", "choir", "dulcimer", "strings"],
    chords: ["1", "4", "1", "7", "3", "4", "7", "1:sus2"],
    bass: { calm: [[0, "R", 6], [6, "5", 4], [12, "R", 4]], combat: [[0, "R", 3], [3, "5", 3], [6, "R", 2], [8, "8", 3], [11, "5", 3], [14, "R", 2]] },
    drums: { calm: { frame: "X.....o.....o..." }, combat: { frame: "X..o..x..o..X...", tom: "......o.....o..." }, drive: { frame: "X.ox..x.X.ox.ox.", tom: "...o..x....o.xx.", timp: "X..............." } },
    arps: { calm: "0..1..2..1..0...", busy: "0.21.32.10.23.1." },
    motifs: {
      a: [[0, 4, 6], [6, 5, 2], [8, 4, 4], [12, 2, 4], [16, 3, 8], [24, 5, 8]],
      a2: [[0, 2, 8], [8, 4, 4], [12, 3, 4], [16, 1, 6], [22, 0, 2], [24, -1, 8]],
      b: [[0, 6, 6], [6, 5, 2], [8, 4, 8], [16, 5, 4], [20, 4, 2], [22, 3, 2], [24, 7, 8]],
      c: [[0, 6, 4], [4, 5, 4], [8, 8, 4], [12, 6, 4], [16, 3, 8], [24, 0, 8]],
      cv: [[0, 6, 4], [4, 5, 4], [8, 8, 4], [12, 6, 4], [16, 4, 8], [24, 7, 8]],
    },
    forms: [["a", "a2", "b", "c"], ["a", "a2", "b", "cv"]],
    leadPlan: [1, 1, 0, 1],
    // Overt: the melody melts (half its long notes sag), the pad slides down every other bar, a cluster under it, thin tremolo strings in a fight.
    dissonance: [5], dark: { shade: .45, sub: .7, sag: .5, dive: 2, cluster: 2, pont: 10 },
    mix: { bed: .9, groove: .75, motion: .85, lead: .8 }, echo: .5, reverb: .55,
  },
  // The Mountain Turtle: Bb Aeolian at the slowest tempo the album allows, a deep drone and long chords like weather, a timpani
  // stroke for each great step, a cello and low choir carrying a line as slow as the beast.
  mountainWalks: {
    id: "mountainWalks", name: "The Mountain Walks", mood: "vast and slow, a hillside rising to its feet",
    bpm: 58, swing: 0, root: 46, mode: "aeolian", leadOct: 1, pedal: true, boss: true, intensityFloor: .38,
    pad: "both", arp: "bell", leads: ["cello", "choir", "horn", "cello"],
    chords: ["1", "1", "6", "6", "4", "4", "5:sus4", "1"],
    bass: { calm: [], combat: [[0, "R", 8], [8, "5", 8]] },
    drums: { calm: { timp: "X..............." }, combat: { timp: "X.......X.......", frame: "........o......." }, drive: { timp: "X.......X...x...", frame: "X.......x.......", tom: "....o.......o..." } },
    arps: { calm: "0...............", busy: "0.......2.......", motionCalm: false },
    motifs: {
      a: [[0, 0, 8], [8, 1, 8], [16, 2, 12], [28, 1, 4]],
      a2: [[0, 2, 8], [8, 0, 8], [16, -2, 16]],
      b: [[0, 4, 8], [8, 5, 4], [12, 4, 4], [16, 3, 12], [28, 2, 4]],
      c: [[0, 1, 8], [8, 0, 8], [16, 2, 8], [24, 0, 8]],
    },
    forms: [["a", "a2", "b", "c"]],
    leadPlan: [1, 0, 1],
    // Calm: the warm add9 and major-seventh stacks gone, a minor 2nd under the drone, a darker choir.
    dark: { shade: .35, sub: .8, shadow: [1], vowel: "oh" },
    mix: { bed: 1, groove: .9, motion: .5, lead: .75 }, echo: .3, reverb: .7,
  },
  // The Nanobot Knight: E Aeolian, a cold and exact march; a harpsichord ostinato ticking like a mechanism, a brass horn's oath.
  clockworkOath: {
    id: "clockworkOath", name: "Clockwork Oath", mood: "a cold, precise march, a knight that never tires",
    bpm: 76, swing: 0, root: 52, mode: "aeolian", leadOct: 1, pedal: false, boss: true, intensityFloor: .5,
    pad: "strings", arp: "harpsichord", leads: ["horn", "harpsichord", "horn", "strings"], arpOct: 0,
    chords: ["1", "7", "6", "2", "1", "7", "4:7", "5"],
    bass: { calm: [[0, "R", 4], [4, "R", 4], [8, "R", 4], [12, "R", 4]], combat: [[0, "R", 2], [2, "8", 2], [4, "R", 2], [6, "8", 2], [8, "R", 2], [10, "8", 2], [12, "5", 2], [14, "8", 2]] },
    drums: { calm: { frame: "X...o...x...o..." }, combat: { frame: "X...x...X...x...", tom: "..o...o...o...o." }, drive: { frame: "X.o.x.o.X.o.x.ox", tom: "..x...x...x.x.x.", timp: "X.......X......." } },
    arps: { calm: "01..21..01..21..", busy: "0123012301230123" },
    motifs: {
      a: [[0, 0, 4], [4, 0, 2], [6, 1, 2], [8, 2, 4], [12, 4, 4], [16, 3, 8], [24, 1, 8]],
      a2: [[0, 2, 4], [4, 2, 2], [6, 3, 2], [8, 0, 4], [12, 2, 4], [16, 1, 8], [24, 0, 8]],
      b: [[0, 4, 4], [4, 4, 2], [6, 5, 2], [8, 7, 4], [12, 4, 4], [16, 6, 8], [24, 3, 8]],
      c: [[0, 3, 4], [4, 2, 2], [6, 3, 2], [8, 4, 4], [12, 2, 4], [16, 1, 8], [24, -3, 8]],
    },
    forms: [["a", "a2", "b", "c"]],
    leadPlan: [1, 1, 1, 0],
    // Understated: the mechanism slips (skipped ticks), a diminished ii where the sus4 resolved, a cold bell on a five-bar cycle.
    dissonance: [6, 10], dark: { shade: .45, sub: .6, shadow: [1], skip: .12, toll: { every: 5, steps: [3, 11], ints: [18, 13] } },
    mix: { bed: .8, groove: .85, motion: .85, lead: .8 }, echo: .2, reverb: .4,
  },
  // The Psychic Crystal: G# Dorian, glassy and hypnotic; a bell figure that turns and turns, a celesta and choir over a held drone.
  glassMind: {
    id: "glassMind", name: "The Glass Mind", mood: "glassy and hypnotic, thoughts that are not yours",
    bpm: 66, swing: 0, root: 56, mode: "aeolian", leadOct: 1, pedal: true, boss: true, intensityFloor: .4,
    pad: "choir", arp: "bell", leads: ["celesta", "choir", "bell", "celesta"],
    chords: ["1:sus2", "3", "1", "7", "4:sus2", "2:7", "1", "5"],
    bass: { calm: [], combat: [[0, "R", 4], [6, "5", 2], [8, "R", 4], [14, "5", 2]] },
    drums: { calm: {}, combat: { frame: "X.......o...o..." }, drive: { frame: "X...o.o.X...o.o.", tom: "......x.......x.", timp: "X..............." } },
    arps: { calm: "0.2.1.2.0.2.1.2.", busy: "0.2.1.2...2.1.23" },
    motifs: {
      a: [[0, 4, 4], [4, 2, 4], [8, 4, 4], [12, 2, 4], [16, 6, 4], [20, 4, 4], [24, 2, 8]],
      a2: [[0, 1, 8], [8, 2, 4], [12, 1, 4], [16, 0, 8], [24, -1, 8]],
      b: [[0, 7, 6], [6, 8, 2], [8, 7, 8], [16, 8, 8], [24, 7, 4], [28, 6, 4]],
      c: [[0, 2, 8], [8, 1, 8], [16, 4, 8], [24, 6, 8]],
    },
    forms: [["a", "a2", "b", "c"]],
    leadPlan: [1, 1, 0, 1],
    // Understated: Aeolian, the add9 glow gone to bare sus2, a half-diminished ii, glass that beats against itself, notes that bend.
    dissonance: [6], dark: { shade: .35, sub: .5, shadow: [1], beat: 1.1, sag: .35, vowel: "oo" },
    mix: { bed: 1, groove: .85, motion: .9, lead: .85 }, echo: .6, reverb: .75,
  },
  // The Tremor Worm: B Phrygian below ground, earthy low toms rolling like something moving under the floor, a drone held
  // beneath everything, a cello's low line.
  underTheFloor: {
    id: "underTheFloor", name: "Beneath the Floor", mood: "underground, the earth shrugging under your feet",
    bpm: 64, swing: 0, root: 47, mode: "phrygian", leadOct: 1, pedal: true, boss: true, intensityFloor: .45,
    pad: "both", arp: "lute", leads: ["cello", "choir", "horn", "cello"], arpOct: 0,
    chords: ["1", "1", "2", "1", "5", "6", "2", "1"],
    bass: { calm: [], combat: [[0, "R", 3], [3, "R", 3], [6, "R", 2], [8, "T", 4], [12, "R", 4]] },
    drums: { calm: { tom: "X.......o..o...." }, combat: { tom: "X..o..x.X..o.ox.", frame: "X..............." }, drive: { tom: "X.xo.xx.X.xo.xxx", frame: "X.......X.......", timp: "X..............." } },
    arps: { calm: "0.......1.......", busy: "0...1.0.2...1.0." },
    motifs: {
      a: [[0, 0, 12], [12, 1, 4], [16, 0, 8], [24, 2, 8]],
      a2: [[0, 1, 8], [8, 3, 8], [16, 2, 8], [24, 4, 8]],
      b: [[0, 6, 8], [8, 8, 4], [12, 6, 4], [16, 5, 8], [24, 7, 8]],
      c: [[0, 3, 8], [8, 1, 8], [16, 2, 4], [20, 1, 4], [24, 0, 8]],
    },
    forms: [["a", "a2", "b", "c"]],
    leadPlan: [1, 0, 1, 1],
    // Overt: the ground rumbles, the bass digs to the tritone, a heartbeat, a growl from below, and the floor going silent before it breaks.
    dissonance: [6], dark: { shade: .5, sub: 1, rumble: .9, heart: .6, growl: .7, drop: 2 },
    mix: { bed: .95, groove: .95, motion: .6, lead: .75 }, echo: .35, reverb: .55,
  },
  // The Void Walker: F Hijaz, an alien stillness between the stars; a choir, a sparse bell, long silences.
  walkerBetween: {
    id: "walkerBetween", name: "The Walker Between", mood: "an alien void, footsteps where there is no ground",
    bpm: 60, swing: 0, root: 53, mode: "hijaz", leadOct: 1, pedal: true, boss: true, intensityFloor: .36,
    pad: "choir", arp: "bell", leads: ["choir", "bell", "strings", "choir"],
    chords: ["1:sus2", "2", "1", "7", "4", "2", "3", "1:sus4"],
    bass: { calm: [], combat: [[0, "R", 8], [12, "5", 4]] },
    drums: { calm: {}, combat: { frame: "X.........o.....", tom: "........o......." }, drive: { frame: "X.....o...x.....", tom: "....o.......x...", timp: "X..............." } },
    arps: { calm: "0...............", busy: "0.......3.......", motionCalm: false },
    motifs: {
      a: [[0, 0, 8], [8, 1, 4], [12, 2, 4], [16, 1, 16]],
      a2: [[0, 4, 8], [8, 2, 8], [16, 3, 8], [24, 1, 8]],
      b: [[0, 7, 8], [8, 5, 4], [12, 4, 4], [16, 5, 12], [28, 3, 4]],
      c: [[0, 2, 8], [8, 4, 4], [12, 1, 4], [16, 0, 16]],
    },
    forms: [["a", "a2", "b", "c"]],
    leadPlan: [1, 0, 1, 0],
    // Overt: the major tonic hollowed to sus2, a diminished iii, a cluster in the void, falling swells, and silences that end in a blow.
    dissonance: [6], dark: { shade: .5, sub: .8, cluster: 2, dive: 4, drop: 2, rumble: .4, vowel: "oo" },
    mix: { bed: 1, groove: .85, motion: .75, lead: .9 }, echo: .65, reverb: .8,
  },
  // The Wild Stegosaurus: E Dorian, wild and hungry but a bit of a romp (it was made for Tim's kid); a frame-drum gallop, a
  // bouncing lute, a horn, and once in a while a recorder having fun.
  fernsAndPlates: {
    id: "fernsAndPlates", name: "Ferns and Plates", mood: "wild, hungry and a little playful, a stampede through the ferns",
    bpm: 82, swing: .2, root: 52, mode: "dorian", leadOct: 1, pedal: false, boss: true, intensityFloor: .45,
    pad: "strings", arp: "lute", leads: ["lute", "horn", "lute", "recorder", "dulcimer"],
    chords: ["1", "4", "7", "1", "3", "2", "2", "5:7"],
    bass: { calm: [[0, "R", 4], [6, "5", 2], [8, "R", 4], [14, "5", 2]], combat: [[0, "R", 2], [3, "5", 1], [4, "R", 2], [6, "8", 2], [8, "R", 2], [11, "5", 1], [12, "R", 2], [14, "8", 2]] },
    drums: { calm: { frame: "X..x....X..x...." }, combat: { frame: "X..xX..xX..xX.x.", tom: "..........o...o." }, drive: { frame: "X.xxX.xxX.xxX.xx", tom: "...x...x...x..xx", timp: "X.......X......." } },
    arps: { calm: "0.2..1.20.2..3.2", busy: "0213.213.213.213" },
    motifs: {
      a: [[0, 0, 2], [2, 2, 2], [4, 4, 2], [6, 2, 2], [8, 4, 4], [12, 5, 2], [14, 4, 2], [16, 3, 6], [22, 4, 2], [24, 5, 4], [28, 3, 4]],
      a2: [[0, 6, 2], [2, 5, 2], [4, 6, 2], [6, 7, 2], [8, 8, 4], [12, 6, 4], [16, 4, 8], [24, 2, 4], [28, 0, 4]],
      b: [[0, 2, 4], [4, 4, 2], [6, 6, 2], [8, 4, 8], [16, 5, 2], [18, 6, 2], [20, 5, 2], [22, 4, 2], [24, 3, 8]],
      c: [[0, 1, 4], [4, 3, 2], [6, 5, 2], [8, 3, 8], [16, 4, 4], [20, 6, 2], [22, 5, 2], [24, 4, 8]],
      cv: [[0, 1, 4], [4, 3, 2], [6, 5, 2], [8, 3, 8], [16, 4, 2], [18, 5, 2], [20, 6, 2], [22, 7, 2], [24, 8, 8]],
    },
    forms: [["a", "a2", "b", "c"], ["a", "a2", "b", "cv"]],
    leadPlan: [1, 1, 0, 1],
    // Calm and still a romp: one bar of IV turned to ii, and a low minor 2nd shadow that never quite goes away.
    dark: { shade: .25, sub: .4, shadow: [1] },
    mix: { bed: .85, groove: .9, motion: .8, lead: .85 }, echo: .3, reverb: .4,
  },
  // The Spinosaurus: D Aeolian, a predator wading the shallows; low timpani prowling in dotted strides, a cello stalking.
  riverStalker: {
    id: "riverStalker", name: "The River Stalker", mood: "a predator in the shallows, patient and then not",
    bpm: 66, swing: .06, root: 50, mode: "aeolian", leadOct: 1, pedal: false, boss: true, intensityFloor: .5,
    pad: "strings", arp: "lute", leads: ["cello", "horn", "cello", "choir"], arpOct: 0,
    chords: ["1", "1", "6", "5", "1", "4:7", "6", "2"],
    bass: { calm: [[0, "R", 6], [10, "5", 6]], combat: [[0, "R", 3], [6, "R", 2], [10, "5", 3], [14, "R", 2]] },
    drums: { calm: { timp: "X.....x........." }, combat: { timp: "X.....x.....x...", frame: "........x......." }, drive: { timp: "X.....x.....x.x.", frame: "X...x...X...x...", tom: "..o.....o.....x." } },
    arps: { calm: "0.....1.....2...", busy: "0..1..2..1..2.3." },
    motifs: {
      a: [[0, 0, 6], [6, 1, 2], [8, 2, 8], [16, 0, 4], [20, -1, 2], [22, 0, 2], [24, -3, 8]],
      a2: [[0, 2, 8], [8, 0, 4], [12, -2, 4], [16, -3, 8], [24, -1, 8]],
      b: [[0, 4, 4], [4, 5, 2], [6, 4, 2], [8, 2, 8], [16, 3, 8], [24, 5, 8]],
      c: [[0, 5, 8], [8, 2, 4], [12, 1, 4], [16, 0, 8], [24, -3, 8]],
    },
    forms: [["a", "a2", "b", "c"]],
    leadPlan: [1, 1, 1, 0],
    // Understated: the phrase ends on the diminished ii, never resolving; the timpani stride skips, the cello sags.
    dissonance: [5, 6, 10], dark: { shade: .4, sub: .8, shadow: [1], beat: .5, sag: .3, skip: .15 },
    mix: { bed: .85, groove: .9, motion: .6, lead: .8 }, echo: .3, reverb: .5,
  },
  // The Earth Apatosaurus (Tim, 2026-11-18): G Aeolian, a garden that walks; slow tread of timpani and toms under a horn that calls
  // across a valley, a dulcimer like seeds scattering, and a long cello line that keeps growing.
  rootedColossus: {
    id: "rootedColossus", name: "The Garden That Walks", mood: "vast and patient, a forest on the move",
    bpm: 58, swing: .04, root: 55, mode: "aeolian", leadOct: 1, pedal: false, boss: true, intensityFloor: .5,
    pad: "strings", arp: "dulcimer", leads: ["horn", "cello", "horn", "choir"], arpOct: 1,
    chords: ["1", "6", "1", "4:7", "6", "2", "3", "5"],
    bass: { calm: [[0, "R", 8], [8, "5", 8]], combat: [[0, "R", 4], [4, "R", 2], [8, "5", 4], [12, "R", 4]] },
    drums: { calm: { timp: "X.......x......." }, combat: { timp: "X.......X...x...", tom: "....o.......o..." }, drive: { timp: "X...x...X...x.x.", tom: "..o...o...o...o.", frame: "X.......X......." } },
    arps: { calm: "0...2...1...3...", busy: "0.2.1.3.0.2.1.3." },
    motifs: {
      a: [[0, 0, 8], [8, 2, 4], [12, 4, 4], [16, 5, 8], [24, 7, 8]],
      a2: [[0, 4, 4], [4, 2, 4], [8, 0, 8], [16, 3, 8], [24, 5, 8]],
      b: [[0, 5, 8], [8, 7, 4], [12, 9, 4], [16, 8, 8], [24, 5, 8]],
      c: [[0, 4, 8], [8, 6, 4], [12, 2, 4], [16, 1, 16]],
    },
    forms: [["a", "a2", "b", "c"]],
    leadPlan: [1, 1, 1, 0],
    // Understated: the line comes to rest on the diminished ii, the tread now and then falls a beat late, the low strings sag.
    dissonance: [5, 6, 10], dark: { shade: .35, sub: .8, shadow: [1], beat: .4, sag: .25, skip: .12 },
    mix: { bed: .9, groove: .85, motion: .55, lead: .8 }, echo: .35, reverb: .6,
  },
  // The Questing Beast: C Dorian, the quarry that bays like a pack of hounds and is never caught; leaping string and horn calls
  // over a chord line that climbs step by step and falls back.
  quarryBays: {
    id: "quarryBays", name: "The Quarry That Bays", mood: "the endless chase, hounds baying in its belly",
    bpm: 78, swing: .12, root: 48, mode: "aeolian", leadOct: 2, pedal: false, boss: true, intensityFloor: .5,
    pad: "strings", arp: "lute", leads: ["strings", "horn", "lute", "choir"],
    chords: ["1", "2", "3", "4", "5", "4", "7", "1:sus2"],
    bass: { calm: [[0, "R", 4], [4, "5", 4], [8, "R", 4], [12, "5", 4]], combat: [[0, "R", 2], [2, "5", 2], [4, "8", 2], [6, "5", 2], [8, "R", 2], [10, "5", 2], [12, "8", 2], [14, "7", 2]] },
    drums: { calm: { frame: "X.....x...x....." }, combat: { frame: "X.x...x.X.x...x.", tom: "...x......x..x.." }, drive: { frame: "X.xxX.x.X.xxX.x.", tom: "...x..x....x..xx", timp: "X.......X......." } },
    arps: { calm: "0...2.1.0...3.1.", busy: "0.2.1.2.3.2.1.4." },
    motifs: {
      a: [[0, 4, 4], [4, 7, 4], [8, 4, 6], [14, 2, 2], [16, 3, 8], [24, 1, 8]],
      a2: [[0, 2, 4], [4, 6, 4], [8, 4, 8], [16, 5, 4], [20, 3, 2], [22, 5, 2], [24, 7, 8]],
      b: [[0, 8, 8], [8, 6, 4], [12, 4, 4], [16, 5, 4], [20, 6, 4], [24, 7, 8]],
      c: [[0, 6, 8], [8, 8, 4], [12, 7, 4], [16, 4, 8], [24, 0, 8]],
    },
    forms: [["a", "a2", "b", "c"]],
    leadPlan: [1, 1, 0, 1],
    // Understated: Aeolian, so the climb passes a diminished ii; the baying bends, the gallop stumbles.
    dissonance: [6], dark: { shade: .35, sub: .6, shadow: [1], sag: .25, skip: .1, vowel: "oh" },
    mix: { bed: .85, groove: .85, motion: .8, lead: .8 }, echo: .35, reverb: .5,
  },
  // The Stalker: Bb Phrygian, something that follows just out of the light; a creeping half-step line, a cello, a far bell.
  eyesBehind: {
    id: "eyesBehind", name: "Eyes Behind the Light", mood: "creeping dread, something one step behind",
    bpm: 62, swing: 0, root: 46, mode: "phrygian", leadOct: 2, pedal: true, boss: true, intensityFloor: .45,
    pad: "strings", arp: "harpsichord", leads: ["cello", "bell", "choir", "cello"],
    chords: ["1", "2", "1", "2", "4", "5", "2:7", "1"],
    bass: { calm: [], combat: [[0, "R", 2], [8, "R", 2], [11, "5", 2], [14, "R", 2]] },
    drums: { calm: { frame: "X.........o....." }, combat: { frame: "X.....o.....o...", tom: "..........x....." }, drive: { frame: "X.....o.x...o.x.", tom: "...o......x...xx", timp: "X..............." } },
    arps: { calm: "0.........1.....", busy: "0.....1.....2..." },
    motifs: {
      a: [[0, 0, 8], [8, 1, 2], [10, 0, 6], [16, 1, 8], [24, 3, 4], [28, 1, 4]],
      a2: [[0, 4, 8], [8, 2, 4], [12, 1, 4], [16, 5, 8], [24, 3, 8]],
      b: [[0, 7, 8], [8, 5, 8], [16, 6, 4], [20, 5, 4], [24, 8, 8]],
      c: [[0, 1, 8], [8, 0, 8], [16, 0, 4], [20, -1, 4], [24, 0, 8]],
    },
    forms: [["a", "a2", "b", "c"]],
    leadPlan: [1, 0, 1, 1],
    // Overt: the major-seventh chord gone to a minor iv and then a diminished v, a heartbeat, nervous ponticello, a growl, and every
    // phrase a silence and then something right behind you.
    dissonance: [6], dark: { shade: .55, sub: .8, shadow: [1], drop: 1, heart: .6, pont: 11, growl: .6 },
    mix: { bed: .95, groove: .85, motion: .6, lead: .75 }, echo: .5, reverb: .65,
  },
  // The Astral Worm: B Dorian, a coil of starlight between the worlds; rolling dulcimer arcs, strings and choir, a celesta.
  coilOfStars: {
    id: "coilOfStars", name: "Coil of Stars", mood: "cosmic and coiling, a road of light that bites",
    bpm: 70, swing: 0, root: 47, mode: "aeolian", leadOct: 2, pedal: false, boss: true, intensityFloor: .45,
    pad: "both", arp: "dulcimer", leads: ["strings", "choir", "celesta", "strings"],
    chords: ["1:sus2", "4", "1:sus2", "4", "3", "7", "4:sus2", "5"],
    bass: { calm: [[0, "R", 8], [8, "5", 8]], combat: [[0, "R", 3], [3, "5", 3], [6, "8", 2], [8, "R", 3], [11, "5", 3], [14, "8", 2]] },
    drums: { calm: { frame: "X.......o......." }, combat: { frame: "X..o..x.X..o..x.", tom: "...........o...." }, drive: { frame: "X..x..x.X..x.ox.", tom: "......o.....x.x.", timp: "X..............." } },
    arps: { calm: "0..1..2..3..2..1", busy: "01.32.1.01.32.1." },
    motifs: {
      a: [[0, 0, 4], [4, 1, 4], [8, 4, 8], [16, 3, 4], [20, 4, 4], [24, 7, 8]],
      a2: [[0, 4, 6], [6, 5, 2], [8, 1, 8], [16, 5, 8], [24, 3, 8]],
      b: [[0, 2, 8], [8, 4, 4], [12, 3, 4], [16, 6, 8], [24, 1, 8]],
      c: [[0, 3, 8], [8, 4, 8], [16, 6, 4], [20, 5, 4], [24, 4, 8]],
    },
    forms: [["a", "a2", "b", "c"]],
    leadPlan: [1, 1, 0, 1],
    // Understated: Aeolian, the major IV and add9 gone; two drones beat slowly, a cold bell glints on the tritone.
    dark: { shade: .35, sub: .6, beat: .7, toll: { every: 3, steps: [5, 14], ints: [18, 13] }, sag: .3, vowel: "oh" },
    mix: { bed: .9, groove: .8, motion: .8, lead: .75 }, echo: .55, reverb: .7,
  },
  // The Listener: C# Aeolian, a call into the dark and a long silence while something answers; signal pings, a bell and choir.
  whatListens: {
    id: "whatListens", name: "What Listens Back", mood: "eerie stillness, a signal and its answer",
    bpm: 60, swing: 0, root: 49, mode: "aeolian", leadOct: 1, pedal: true, boss: true, intensityFloor: .4,
    pad: "strings", arp: "harpsichord", leads: ["bell", "choir", "strings", "bell"],
    chords: ["1", "3", "4", "1", "6", "3", "5:7", "2"],
    bass: { calm: [], combat: [[0, "R", 4], [8, "R", 4], [12, "5", 4]] },
    drums: { calm: {}, combat: { frame: "X...........o..." }, drive: { frame: "X.......x...o...", tom: "....o.......x...", timp: "X..............." } },
    arps: { calm: "0.......0.......", busy: "0...0...1...0.2." },
    motifs: {
      a: [[0, 4, 4], [8, 4, 4], [12, 3, 2], [14, 2, 2], [16, 2, 12]],
      a2: [[0, 3, 8], [8, 5, 8], [16, 4, 4], [24, 0, 8]],
      b: [[0, 5, 8], [8, 7, 4], [12, 6, 4], [16, 4, 8], [24, 2, 8]],
      c: [[0, 4, 8], [8, 6, 8], [16, 1, 8], [24, 0, 8]],
    },
    forms: [["a", "a2", "b", "c"]],
    leadPlan: [1, 0, 1, 0],
    // Overt: the answer is a cluster; signals dive, ponticello hisses in a fight, and a long silence before something replies.
    dissonance: [6, 10], dark: { shade: .5, sub: .7, beat: 1.3, pont: 13, dive: 4, drop: 3, cluster: 3 },
    mix: { bed: .95, groove: .75, motion: .7, lead: .7 }, echo: .7, reverb: .75,
  },
  // Gloomvast: G Aeolian, a gloom that rises like water; a heavy choir and cello over timpani, a low lute turning underneath.
  gloomRises: {
    id: "gloomRises", name: "The Gloom Rises", mood: "heavy and drowning, the dark coming up like a tide",
    bpm: 63, swing: 0, root: 55, mode: "aeolian", leadOct: 1, pedal: false, boss: true, intensityFloor: .5,
    pad: "choir", arp: "lute", leads: ["choir", "cello", "horn", "choir"], arpOct: 0,
    chords: ["1", "7", "6", "7", "1", "6", "2", "5"],
    bass: { calm: [[0, "R", 16]], combat: [[0, "R", 4], [4, "R", 2], [6, "5", 2], [8, "R", 4], [12, "T", 4]] },
    drums: { calm: { frame: "X.......o.......", timp: "........x......." }, combat: { timp: "X.......x.......", frame: "X...o...X...o..." }, drive: { timp: "X.......X...x.x.", frame: "X.o.x.o.X.o.x.o.", tom: "..o.......o...x." } },
    arps: { calm: "0...1...0...2...", busy: "0.1.0.2.0.1.0.3." },
    motifs: {
      a: [[0, 0, 8], [8, 2, 8], [16, 3, 8], [24, 1, 8]],
      a2: [[0, 2, 8], [8, 0, 4], [12, 2, 4], [16, 1, 12], [28, 0, 4]],
      b: [[0, 4, 8], [8, 7, 8], [16, 6, 8], [24, 5, 8]],
      c: [[0, 3, 8], [8, 2, 4], [12, 3, 4], [16, 4, 8], [24, 1, 8]],
    },
    forms: [["a", "a2", "b", "c"]],
    leadPlan: [1, 1, 0, 1],
    // Overt: drowning; the pad all choir now, a growling choir under it, a rumble, the bass sinking to the tritone, one long dive each phrase.
    dissonance: [1, 6], dark: { shade: .55, sub: 1, growl: .9, rumble: .8, dive: 8, heart: .5 },
    mix: { bed: .95, groove: .85, motion: .65, lead: .75 }, echo: .35, reverb: .6,
  },
  // The Gate Revenants: C Phrygian, the dead that come back through the gate, wave on wave; a grim relentless march.
  revenantsReturn: {
    id: "revenantsReturn", name: "The Revenants Return", mood: "relentless, the dead marching back through the gate",
    bpm: 82, swing: 0, root: 48, mode: "phrygian", leadOct: 2, pedal: false, boss: true, intensityFloor: .6,
    pad: "choir", arp: "harpsichord", leads: ["horn", "strings", "choir", "horn"], arpOct: 0,
    chords: ["1", "7", "6", "5", "1", "2", "7:7", "1"],
    bass: { calm: [[0, "R", 2], [4, "R", 2], [8, "R", 2], [12, "R", 2]], combat: [[0, "R", 2], [2, "R", 1], [4, "R", 2], [6, "R", 1], [8, "5", 2], [10, "5", 1], [12, "T", 2], [14, "8", 2]] },
    drums: { calm: { frame: "X...x...X...x..." }, combat: { frame: "X.x.X.x.X.x.X.x.", tom: "....x.......x..x" }, drive: { frame: "X.xxX.x.X.xxX.xx", tom: "..x.....x.x...xx", timp: "X.......X...X..." } },
    arps: { calm: "0.2.0.1.0.2.0.1.", busy: "0.2.1.2...2.1.23" },
    motifs: {
      a: [[0, 0, 4], [4, 0, 2], [6, 1, 2], [8, 2, 8], [16, 1, 8], [24, -1, 8]],
      a2: [[0, 0, 8], [8, -2, 8], [16, -1, 4], [20, 1, 4], [24, 3, 8]],
      b: [[0, 4, 4], [4, 5, 4], [8, 4, 8], [16, 3, 8], [24, 1, 8]],
      c: [[0, 5, 8], [8, 3, 8], [16, 2, 8], [24, 0, 8]],
    },
    forms: [["a", "a2", "b", "c"]],
    leadPlan: [1, 1, 1, 0],
    // Overt: toms in threes against the march, a diminished v, the bass to the tritone, a growl and a heartbeat; a little faster.
    dissonance: [6, 10], dark: { shade: .5, sub: .8, lurch: "X..X..X..X..X.X.", growl: .7, heart: .5 },
    mix: { bed: .85, groove: .9, motion: .75, lead: .8 }, echo: .25, reverb: .45,
  },
  // The Tyrant Mosasaur: Eb Phrygian with a rolling swing, swells that lift the boat and drop it; a horn and strings over the
  // deep, a dulcimer like light on the water.
  deepTide: {
    id: "deepTide", name: "Teeth of the Deep Tide", mood: "a sea predator rising, the swell lifting and falling",
    bpm: 72, swing: .2, root: 51, mode: "phrygian", leadOct: 1, pedal: false, boss: true, intensityFloor: .5,
    pad: "strings", arp: "dulcimer", leads: ["horn", "strings", "cello", "horn"],
    chords: ["1", "1", "6", "7", "1", "2", "4:7", "2:7"],
    bass: { calm: [[0, "R", 6], [6, "5", 6], [12, "R", 4]], combat: [[0, "R", 3], [3, "5", 3], [6, "8", 3], [9, "5", 3], [12, "R", 4]] },
    drums: { calm: { frame: "X.....o.........", timp: "............o..." }, combat: { frame: "X.....x.X.....x.", timp: "X..............." }, drive: { frame: "X..x..x.X..x..xx", tom: "......x.......x.", timp: "X.......X.....x." } },
    arps: { calm: "0...1..2..1.....", busy: "0.1..2.1.0.2..1." },
    motifs: {
      a: [[0, 0, 6], [6, 2, 2], [8, 4, 8], [16, 7, 6], [22, 5, 2], [24, 4, 8]],
      a2: [[0, 5, 8], [8, 2, 8], [16, 6, 8], [24, 3, 8]],
      b: [[0, 4, 4], [4, 2, 4], [8, 0, 8], [16, 1, 8], [24, 3, 8]],
      c: [[0, 4, 8], [8, 2, 8], [16, 3, 8], [24, 0, 8]],
    },
    forms: [["a", "a2", "b", "c"]],
    leadPlan: [1, 1, 0, 1],
    // Understated: the swell never resolves (it ends on the flat II, the tonic grinding against it), a tritone deep in the pad, a sub
    // that is the sea floor.
    dark: { shade: .4, sub: 1, shadow: [6], beat: .4, sag: .35 },
    mix: { bed: .9, groove: .85, motion: .75, lead: .8 }, echo: .5, reverb: .6,
  },
};
// Forms a beast takes: the same lines and chords as its theme, rescored (not distinct themes of their own).
// The chrysalis on its great tree: the Ashen Moth's theme before it hatches, slower and hushed, the pulse barely there.
BOSS_SONGS.cinderSleep = {
  ...BOSS_SONGS.cinderWings, id: "cinderSleep", name: "The Chrysalis Sleeps", mood: "hushed, something waiting inside the ash",
  variantOf: "cinderWings", bpm: 64, intensityFloor: 0, tremolo: 4, arp: "bell", leads: ["celesta", "choir"],
  drums: { calm: {}, combat: { frame: "X.......o......." }, drive: { frame: "X.....o.X...o...", tom: "............o..." } },
  arps: { calm: "0...........2...", busy: "0...2...1...2..." },
  // Calm: the hushed form keeps only a low minor 2nd shadow and a darker hum.
  dark: { shade: .4, sub: .5, shadow: [1], vowel: "oo" },
  leadPlan: [0, 1, 0], mix: { bed: .9, groove: .6, motion: .7, lead: .6 }, echo: .55, reverb: .7,
};
// The Spinosaurus once its flesh has fallen away (e.spinoFossil): the same hunt in bone; a dry harpsichord and bell, a hollow
// choir pad, and the drums gone to clicking edge taps.
BOSS_SONGS.bonesHunt = {
  ...BOSS_SONGS.riverStalker, id: "bonesHunt", name: "The Bones Still Hunt", mood: "skeletal and dry, bone clicking on stone",
  variantOf: "riverStalker", intensityFloor: .6, pad: "choir", arp: "harpsichord", arpOct: 1, leads: ["bell", "harpsichord", "cello"],
  drums: { calm: { frame: "o.o...o.o.o....." }, combat: { timp: "X.....x.........", frame: "..o.o...o.o.o..." }, drive: { timp: "X.....x.....x...", frame: "X.o.o.x.o.o.X.o.", tom: "....o.......o..." } },
  arps: { calm: "0.0...1.0.....2.", busy: "0.01..1.0.02..2." },
  // Overt: bone clicking off the beat, dry ponticello, a falling swell, a cluster, and a silence before the jaws.
  dark: { shade: .55, sub: .7, lurch: "X..x..X...x..x..", pont: 14, dive: 4, drop: 2, cluster: 2 },
  mix: { bed: .8, groove: 1, motion: 1, lead: .95 }, echo: .45, reverb: .35,
};
// The Rendhorn (Tim, 2026-12-31: the Questing Beast's capture-scene brute, "a different form" of it): the Quarry That Bays, rescored as the
// hunter before the hunt turned round. Slower and heavier; the horn and cello take the line over a choir, timpani under the gallop; a
// slow lurch, a falling swell and a cluster before the rend.
BOSS_SONGS.quarryUnmade = {
  ...BOSS_SONGS.quarryBays, id: "quarryUnmade", name: "The Quarry Unmade", mood: "the hunt run backwards, iron dragged through cinders",
  variantOf: "quarryBays", bpm: 70, intensityFloor: .55, pad: "choir", arp: "harpsichord", leads: ["horn", "cello", "choir", "horn"],
  drums: { calm: { frame: "X.......x......." }, combat: { timp: "X.......X.......", frame: "X.x...x.X.....x.", tom: "...x......x....." }, drive: { timp: "X.....x.X.....x.", frame: "X.x.X.x.X.x.X.xx", tom: "...x..x....x..xx" } },
  dark: { shade: .5, sub: .9, lurch: "X..x..X...x..x..", dive: 3, drop: 2, cluster: 2 },
  mix: { bed: .9, groove: 1, motion: .85, lead: .9 }, echo: .4, reverb: .55,
};
// The Pachycephalosaurus (Tim, 2026-11-27): A Phrygian, heavy and primal; a head-butting rhythm of timpani and toms that pounds,
// stops dead and slams again, a low horn bellowing over a cello and a choir grunting the off-beats.
BOSS_SONGS.skullDrum = {
  id: "skullDrum", name: "The Skull Drum", mood: "heavy and primal, a thick skull pounding the ground",
  bpm: 74, swing: .04, root: 57, mode: "phrygian", leadOct: 0, pedal: true, boss: true, intensityFloor: .5,
  pad: "strings", arp: "lute", leads: ["horn", "cello", "horn", "choir"], arpOct: 0,
  chords: ["1", "2", "1", "7", "1", "6", "2", "1:sus4"],
  bass: { calm: [[0, "R", 4], [6, "R", 2], [8, "5", 4]], combat: [[0, "R", 2], [3, "R", 1], [4, "R", 2], [8, "R", 2], [11, "5", 1], [12, "R", 3]] },
  drums: { calm: { timp: "X.......X..x...." }, combat: { timp: "X..X....X..X....", tom: "....o.o.....o.oo", frame: "X.......X......." }, drive: { timp: "X..X..x.X..X..x.", tom: "..o.o.o...o.o.oo", frame: "X...X...X...X.x." } },
  arps: { calm: "0.......0...1...", busy: "0..0..1.0..0..2." },
  motifs: {
    a: [[0, 0, 3], [3, 0, 1], [4, 2, 4], [8, 0, 8], [16, 1, 4], [20, 3, 4], [24, 1, 8]],
    a2: [[0, 0, 3], [3, 0, 1], [4, 2, 4], [8, 4, 8], [16, 3, 4], [20, 1, 4], [24, -1, 8]],
    b: [[0, 4, 3], [3, 4, 1], [4, 4, 4], [8, 2, 8], [16, 2, 4], [20, 0, 4], [24, -2, 8]],
    c: [[0, 3, 3], [3, 3, 1], [4, 1, 4], [8, 3, 4], [12, 5, 4], [16, 4, 8], [24, 0, 8]],
  },
  forms: [["a", "a2", "b", "c"]],
  leadPlan: [1, 1, 0, 1],
  // Overt: the flat second grinds under every phrase, the ground rumbles with each charge, and the music drops out for a beat before
  // the skull lands.
  dark: { shade: .45, sub: .9, rumble: .6, drop: 2, shadow: [1] },
  mix: { bed: .85, groove: 1, motion: .55, lead: .85 }, echo: .3, reverb: .45,
};
// The Ancient Ankylosaurus (Tim, 2026-12-02): D Dorian, very slow and very old; a stone-heavy tread of timpani and low toms, a bell
// that tolls like something buried, a cello and horn carrying a line that keeps falling back to where it started, as old things do.
BOSS_SONGS.stoneRemembers = {
  id: "stoneRemembers", name: "The Stone Remembers", mood: "vast and very old, stone that walks and remembers",
  bpm: 58, swing: .03, root: 50, mode: "dorian", leadOct: 1, pedal: true, boss: true, intensityFloor: .5,
  pad: "strings", arp: "bell", leads: ["cello", "horn", "cello", "choir"], arpOct: 1,
  chords: ["1", "7", "4", "1", "5", "7", "4", "1:sus2"],
  bass: { calm: [[0, "R", 8], [8, "5", 8]], combat: [[0, "R", 4], [4, "R", 2], [8, "5", 4], [12, "R", 2], [14, "5", 2]] },
  drums: { calm: { timp: "X.......x......." }, combat: { timp: "X.......X.....x.", tom: "....o.......o.o." }, drive: { timp: "X...x...X...x.x.", tom: "..o...o...o.o.o.", frame: "X.......X...X..." } },
  arps: { calm: "0.......2.......", busy: "0...2...1...2..." },
  motifs: {
    a: [[0, 0, 8], [8, 2, 4], [12, 4, 4], [16, 1, 8], [24, 6, 8]],
    a2: [[0, 4, 4], [4, 2, 4], [8, 0, 8], [16, 1, 8], [24, 0, 8]],
    b: [[0, 4, 8], [8, 6, 4], [12, 4, 4], [16, 1, 8], [24, 6, 8]],
    c: [[0, 4, 8], [8, 3, 4], [12, 1, 4], [16, 0, 16]],
  },
  forms: [["a", "a2", "b", "c"]],
  leadPlan: [1, 1, 0, 1],
  // Understated: a buried bell tolls under the tread, the low strings sag, and now and then a stone step falls a beat late.
  dark: { shade: .35, sub: .85, shadow: [1], toll: { every: 4, steps: [5, 13], ints: [13, 18] }, sag: .3, skip: .1 },
  mix: { bed: .9, groove: .8, motion: .5, lead: .8 }, echo: .4, reverb: .65,
};
// The Machine Queen (Tim, 2026-12-04: "cold, regal, choral-mechanical menace"): C Phrygian, slow and upright; a choir holding cold
// open chords over a harpsichord that ticks like a mechanism, a bell struck on the flat second, a low pulse of timpani and frame drum
// marching in step, and a horn line that rises with ceremony and settles a half-step too low.
BOSS_SONGS.remaking = {
  id: "remaking", name: "The Remaking", mood: "cold and regal, a choir sung by a machine",
  bpm: 64, swing: 0, root: 48, mode: "phrygian", leadOct: 1, pedal: true, boss: true, intensityFloor: .5,
  pad: "choir", arp: "harpsichord", leads: ["choir", "horn", "choir", "strings"], arpOct: 1,
  chords: ["1", "2", "1", "7", "6", "2", "7:sus4", "1"],
  bass: { calm: [[0, "R", 16]], combat: [[0, "R", 2], [2, "R", 2], [4, "R", 2], [6, "5", 2], [8, "R", 2], [10, "R", 2], [12, "7", 4]] },
  drums: { calm: { timp: "X..............." }, combat: { timp: "X.......X.......", frame: "x.x.x.x.x.x.x.x." }, drive: { timp: "X...X...X...X.x.", frame: "x.x.x.x.x.x.x.x.", tom: "....o.......o..." } },
  arps: { calm: "0.2.0.2.1.2.0.2.", busy: "0.2.4.2.0.2.4.2." },
  motifs: {
    a: [[0, 4, 6], [6, 2, 2], [8, 0, 8], [16, 3, 4], [20, 1, 4], [24, 5, 8]],
    a2: [[0, 0, 4], [4, 2, 4], [8, 4, 8], [16, 6, 8], [24, 3, 8]],
    b: [[0, 7, 8], [8, 5, 4], [12, 7, 4], [16, 8, 8], [24, 5, 8]],
    c: [[0, 6, 6], [6, 3, 2], [8, 2, 8], [16, 0, 16]],
  },
  forms: [["a", "a2", "b", "c"]],
  leadPlan: [1, 1, 0, 1],
  // Overt: the flat second grinds in a cluster under the choir, the strings scrape at the bridge, and the music drops out for two
  // beats before the cadence, as if the mechanism had stopped to look at you.
  dissonance: [1], dark: { shade: .5, sub: .8, cluster: 2, pont: 12, drop: 2, vowel: "oo" },
  mix: { bed: .9, groove: .9, motion: .65, lead: .85 }, echo: .3, reverb: .7,
};
// The King Cobra (Tim, 2026-12-05): A Aeolian, slow and swaying; a ney winds a line that coils back on itself over a dulcimer that
// ticks like scales sliding over stone, a frame drum that sways in threes against the bar, and strings that hold their breath. Understated:
// a beating drone (two voices a little apart, like a held stare), a shadow tone a half-step over the root, and the strings sag.
BOSS_SONGS.hoodedGaze = {
  id: "hoodedGaze", name: "The Hooded Gaze", mood: "slow, swaying and watchful, a held stare",
  bpm: 66, swing: .1, root: 45, mode: "aeolian", leadOct: 1, pedal: true, boss: true, intensityFloor: .45,
  pad: "strings", arp: "dulcimer", leads: ["strings", "ney", "cello", "strings"], arpOct: 1,
  chords: ["1", "7", "6", "7", "1", "4", "6", "5:sus4"],
  bass: { calm: [[0, "R", 12], [12, "5", 4]], combat: [[0, "R", 3], [3, "R", 3], [6, "5", 2], [8, "R", 3], [11, "R", 3], [14, "7", 2]] },
  drums: { calm: { frame: "X.....x.....x..." }, combat: { frame: "X..x..X..x..X.x.", timp: "X..............." }, drive: { frame: "X..x..X..x..X.x.", tom: "..o..o..o..o..o.", timp: "X.......X......." } },
  arps: { calm: "0..2..1..2..0...", busy: "0.2.1.2.0.2.1.2." },
  motifs: {
    a: [[0, 4, 6], [6, 3, 2], [8, 4, 4], [12, 2, 4], [16, 1, 6], [22, 2, 2], [24, 0, 8]],
    a2: [[0, 0, 4], [4, 1, 4], [8, 2, 6], [14, 1, 2], [16, 3, 8], [24, 1, 8]],
    b: [[0, 7, 6], [6, 6, 2], [8, 4, 8], [16, 5, 4], [20, 4, 4], [24, 0, 8]],
    c: [[0, 5, 4], [4, 3, 4], [8, 2, 4], [12, 1, 4], [16, 0, 16]],
  },
  forms: [["a", "a2", "b", "c"]],
  leadPlan: [1, 1, 0, 1],
  dark: { shade: .45, sub: .8, shadow: [1], beat: .6, sag: .25 },
  mix: { bed: .85, groove: .8, motion: .55, lead: .9 }, echo: .45, reverb: .7,
};
// The Sun Titan (Tim, 2026-12-06): C Dorian, proud and blazing; horns call over a choir that holds a bright open chord, the lute and
// harpsichord flicker like flares, and timpani pace like a great cat's tread. Overt: a cluster grinds under the brightness like heat
// you cannot look at, a low rumble rolls beneath it, and before the cadence the music drops out for two beats, as its light goes out.
BOSS_SONGS.secondSun = {
  id: "secondSun", name: "The Second Sun", mood: "proud and blazing, a heat that will not let you look",
  bpm: 74, swing: .05, root: 48, mode: "dorian", leadOct: 1, pedal: true, boss: true, intensityFloor: .5,
  pad: "strings", arp: "lute", leads: ["horn", "strings", "horn", "choir"], arpOct: 1,
  chords: ["1", "4", "7", "3", "1", "4", "5", "7:sus4"],
  bass: { calm: [[0, "R", 12], [12, "5", 4]], combat: [[0, "R", 2], [2, "R", 2], [4, "5", 2], [6, "R", 2], [8, "R", 2], [10, "8", 2], [12, "5", 2], [14, "R", 2]] },
  drums: { calm: { timp: "X.......x......." }, combat: { timp: "X.....X.X.......", frame: "x..x..x.x..x..x." }, drive: { timp: "X.....X.X.....x.", tom: "..o...o...o...o.", frame: "x..x..x.x..x..x." } },
  arps: { calm: "0...2...4...2...", busy: "0.2.4.2.0.2.4.7." },
  motifs: {
    a: [[0, 4, 6], [6, 5, 2], [8, 7, 4], [12, 6, 4], [16, 5, 8], [24, 3, 8]],
    a2: [[0, 6, 4], [4, 7, 4], [8, 8, 6], [14, 7, 2], [16, 6, 8], [24, 4, 8]],
    b: [[0, 7, 6], [6, 8, 2], [8, 9, 8], [16, 10, 4], [20, 8, 4], [24, 7, 8]],
    c: [[0, 4, 4], [4, 3, 4], [8, 6, 4], [12, 5, 4], [16, 6, 16]],
  },
  forms: [["a", "a2", "b", "c"]],
  leadPlan: [1, 1, 0, 1],
  dark: { shade: .3, sub: .75, rumble: .5, drop: 2 },
  mix: { bed: .9, groove: .9, motion: .7, lead: .9 }, echo: .35, reverb: .65,
};
// The Mimic Eye (Tim, 2026-12-06): D Dorian, quick and sidelong; a harpsichord pattern that never sits in one place, a celesta and a
// flute that answer the lead a beat late as if copying it, pizzicato-like strings and a light frame drum that skips. Understated: a
// shadow tone over the fourth, held lead notes that slip, soft pulse hits that go missing, and a darker choir under it all.
BOSS_SONGS.borrowedSkin = {
  id: "borrowedSkin", name: "Borrowed Skin", mood: "quick and sidelong, never quite where you look",
  bpm: 82, swing: .14, root: 50, mode: "dorian", leadOct: 1, pedal: false, boss: true, intensityFloor: .45,
  pad: "choir", arp: "harpsichord", leads: ["celesta", "flute", "strings", "celesta"], arpOct: 1,
  chords: ["1", "4", "7", "1", "3", "4", "5", "5:sus4"],
  bass: { calm: [[0, "R", 6], [8, "5", 6]], combat: [[0, "R", 2], [3, "R", 1], [4, "5", 2], [8, "R", 2], [10, "7", 2], [12, "5", 2], [14, "R", 2]] },
  drums: { calm: { frame: "X.....x...x....." }, combat: { frame: "X..x.x..X..x.x..", timp: "X..............." }, drive: { frame: "X..x.x..X..x.x.x", tom: "...o...o...o..o.", timp: "X.......X......." } },
  arps: { calm: "0.1.2...0.2.1...", busy: "0120210201202102" },
  motifs: {
    a: [[0, 4, 2], [2, 5, 2], [4, 4, 2], [6, 2, 2], [8, 4, 4], [12, 1, 4], [16, 4, 2], [18, 5, 2], [20, 7, 4], [24, 4, 8]],
    a2: [[0, 2, 2], [2, 3, 2], [4, 2, 2], [6, 0, 2], [8, 1, 4], [12, -1, 4], [16, 2, 4], [20, 4, 4], [24, 0, 8]],
    b: [[0, 6, 4], [4, 6, 2], [6, 4, 2], [8, 6, 4], [12, 3, 4], [16, 4, 2], [18, 2, 2], [20, 3, 4], [24, 0, 8]],
    c: [[0, 4, 4], [4, 3, 4], [8, 1, 4], [12, 1, 4], [16, 1, 16]],
  },
  forms: [["a", "a2", "b", "c"]],
  leadPlan: [1, 0, 1, 1],
  dark: { shade: .4, sub: .7, shadow: [3], sag: .3, skip: .15, vowel: "oo" },
  mix: { bed: .8, groove: .9, motion: .75, lead: .85 }, echo: .5, reverb: .6,
};
// Thunderbelly, the bombardier whale (Tim, 2026-12-18: bombastic, a bit scary and a bit whimsical, a Jules Verne-era adventure, "fear of the
// unknown, but a bold sense of adventure"). It and the Aeromantle's theme keep the ids their placeholders had (ballastAndThunder,
// farAboveTheTide), so BOSS_THEMES and saved references stay as they were; only the music, titles and notes are new. G Dorian, a heavy, slow-swaying march. Horns in a low brass choir step out a dotted call, a
// harpsichord ticks under it like the engine room, choir and strings swell together, and timpani and toms tramp the downbeats. Overt: a
// low rumble like engines in cloud, a heartbeat thud on the bar, and every second phrase the score drops out for a beat before it lands,
// the way a stick of bombs does. The Hushfall great bomb brings its own swell (STINGERS.hushfall, soundtrack-director.ts SKY_SEA_MUSIC).
BOSS_SONGS.ballastAndThunder = {
  id: "ballastAndThunder", name: "The Bombardier's March", mood: "heavy and swaying, a brass-bellied airship marching across the sky",
  bpm: 66, swing: .18, root: 55, mode: "dorian", leadOct: 0, pedal: true, boss: true, intensityFloor: .45,
  pad: "both", arp: "harpsichord", leads: ["horn", "horn", "strings", "choir"], arpOct: 1,
  chords: ["1", "7", "4", "1", "3", "4", "7", "5:sus4"],
  bass: { calm: [[0, "R", 8], [8, "5", 8]], combat: [[0, "R", 3], [3, "R", 1], [4, "5", 4], [8, "R", 3], [11, "R", 1], [12, "5", 2], [14, "8", 2]] },
  drums: { calm: { timp: "X.......x.......", frame: "........o......." }, combat: { timp: "X.......X.......", frame: "x..xx...x..xx...", tom: "......o.......o." }, drive: { timp: "X...X...X..xX...", tom: "..o...o...o.x.xx", frame: "x..xx..xx..xx..x" } },
  arps: { calm: "0.......2.......", busy: "0..1..2.0..1..2." },
  motifs: {
    a: [[0, 0, 6], [6, 0, 2], [8, 4, 6], [14, 2, 2], [16, 1, 6], [22, 3, 2], [24, 6, 8]],
    a2: [[0, 3, 6], [6, 3, 2], [8, 7, 6], [14, 5, 2], [16, 4, 4], [20, 2, 2], [22, 1, 2], [24, 0, 8]],
    b: [[0, 4, 4], [4, 6, 2], [6, 4, 2], [8, 2, 6], [14, 1, 2], [16, 3, 6], [22, 5, 2], [24, 7, 8]],
    c: [[0, 8, 4], [4, 6, 2], [6, 5, 2], [8, 6, 6], [14, 4, 2], [16, 4, 8], [24, 8, 4], [28, 7, 4]],
    c2: [[0, 8, 4], [4, 6, 2], [6, 5, 2], [8, 6, 4], [12, 10, 2], [14, 8, 2], [16, 7, 4], [20, 4, 4], [24, 4, 8]],
  },
  forms: [["a", "a2", "b", "c"], ["a", "a2", "b", "c2"]],
  leadPlan: [1, 1, 0, 1],
  dark: { shade: .3, sub: .8, rumble: .5, heart: .6, drop: 2 },
  mix: { bed: .9, groove: .95, motion: .55, lead: .95 }, echo: .35, reverb: .65,
};
// The Unfolder (Tim, 2026-12-26): a cube of pale stone that opens on its hinges and stamps its nets flat. E Aeolian, square and
// measured, every phrase four bars of four: a bell and a harpsichord lay out the grid, the horn states a plain four-note figure and the
// cello answers it reflected, as a face folds back on its hinge; strings open out wide when it does. Overt: a heavy lurch on
// the quarters like stone set down, and the score drops out for a beat before each cadence lands, the way the net hangs before it slams.
BOSS_SONGS.foldedSquare = {
  id: "foldedSquare", name: "The Folded Square", mood: "measured and geometric, a great stone box opening on its hinges",
  bpm: 64, swing: 0, root: 52, mode: "aeolian", leadOct: 0, pedal: true, boss: true, intensityFloor: .45,
  pad: "strings", arp: "bell", leads: ["horn", "cello", "strings", "choir"], arpOct: 1,
  chords: ["1", "6", "3", "7", "1", "4", "6", "5:sus4"],
  bass: { calm: [[0, "R", 8], [8, "R", 8]], combat: [[0, "R", 4], [4, "5", 4], [8, "R", 4], [12, "8", 2], [14, "5", 2]] },
  drums: { calm: { timp: "X...............", frame: "........x......." }, combat: { timp: "X.......X.......", frame: "x...x...x...x...", tom: "............o.o." }, drive: { timp: "X...X...X...X...", tom: "..o...o...o..oo.", frame: "x...x...x...x..." } },
  arps: { calm: "0...1...2...1...", busy: "0...1...2...3..." },
  motifs: {
    a: [[0, 0, 4], [4, 2, 4], [8, 4, 4], [12, 2, 4], [16, 0, 8], [24, -1, 8]],
    a2: [[0, 4, 4], [4, 3, 4], [8, 2, 4], [12, 3, 4], [16, 6, 8], [24, 3, 8]],
    b: [[0, 4, 4], [4, 5, 4], [8, 2, 4], [12, 1, 4], [16, 3, 4], [20, 4, 4], [24, 5, 8]],
    c: [[0, 7, 4], [4, 5, 4], [8, 5, 4], [12, 2, 4], [16, 1, 8], [24, 0, 8]],
  },
  forms: [["a", "a2", "b", "c"]],
  leadPlan: [1, 1, 0, 1],
  dark: { shade: .4, sub: .8, lurch: "X...X...X...X...", drop: 2, shadow: [1] },
  mix: { bed: .85, groove: .9, motion: .6, lead: .9 }, echo: .3, reverb: .6,
};
// The Wandering Belfry (2026-12-27; the catalogue's W1): a bell-tower walking on four stone legs, ringing for a congregation that never
// comes. G Dorian at a walking 58: a bell tolls the hours on the arpeggio (one strike, three rests), the choir holds a hymn that never
// resolves, and the horn and cello trade a plodding four-step figure, a stone foot set down on each note. Overt: the timpani lurch on
// every beat like its tread, and the score drops out a beat before each cadence, the way a bell's ring hangs before the next stroke.
BOSS_SONGS.emptyCongregation = {
  id: "emptyCongregation", name: "The Empty Congregation", mood: "a hymn for no one, a tower walking and tolling",
  bpm: 58, swing: 0, root: 55, mode: "dorian", leadOct: 0, pedal: true, boss: true, intensityFloor: .45,
  pad: "choir", arp: "bell", leads: ["horn", "cello", "choir", "strings"], arpOct: 1,
  chords: ["1", "4", "7", "4", "3", "1", "5:sus4", "1"],
  bass: { calm: [[0, "R", 8], [8, "5", 8]], combat: [[0, "R", 4], [4, "R", 4], [8, "5", 4], [12, "R", 2], [14, "8", 2]] },
  drums: { calm: { timp: "X...............", frame: "........x......." }, combat: { timp: "X...X...X...X...", frame: "....x.......x...", tom: "..............oo" }, drive: { timp: "X...X...X...X.X.", tom: "..o...o...o...o.", frame: "x.x.x.x.x.x.x.x." } },
  arps: { calm: "0...............", busy: "0.......2......." },
  motifs: {
    a: [[0, 0, 4], [4, 1, 4], [8, 2, 4], [12, 1, 4], [16, 0, 12]],
    a2: [[0, 3, 4], [4, 2, 4], [8, 1, 4], [12, 2, 4], [16, 0, 12]],
    b: [[0, 4, 8], [8, 2, 4], [12, 3, 4], [16, 2, 8], [24, 4, 8]],
    c: [[0, 4, 4], [4, 3, 4], [8, 1, 4], [12, 0, 4], [16, 0, 16]],
  },
  forms: [["a", "a2", "b", "c"]],
  leadPlan: [0, 1, 0, 1],
  dark: { shade: .35, sub: .75, lurch: "X...X...X...X...", drop: 2, shadow: [1] },
  mix: { bed: .9, groove: .85, motion: .5, lead: .9 }, echo: .4, reverb: .75,
};
// The Gnomon (2026-12-28; the catalogue's W7): a sundial whose shadow is the hand of the clock. A Phrygian at a patient 66: a harpsichord
// ticks the seconds on the arpeggio, a dulcimer and the horn climb a five-step figure (the five counts before the shadow bites), and the
// choir holds a bright chord that the cello keeps dragging down a half step, the light giving way to the dark. Overt: the timpani strike
// once each bar like the hour, and the score drops out a beat before each cadence, the way the shadow closes before it bites.
BOSS_SONGS.longShadow = {
  id: "longShadow", name: "The Hand That Counts", mood: "a sundial counting, the shadow sweeping and the light giving way",
  bpm: 66, swing: 0, root: 57, mode: "phrygian", leadOct: 0, pedal: true, boss: true, intensityFloor: .45,
  pad: "choir", arp: "harpsichord", leads: ["horn", "dulcimer", "cello", "strings"], arpOct: 1,
  chords: ["1", "2", "1", "7", "6", "2", "7", "1"],
  bass: { calm: [[0, "R", 8], [8, "R", 8]], combat: [[0, "R", 4], [4, "5", 4], [8, "R", 4], [12, "8", 4]] },
  drums: { calm: { timp: "X...............", frame: "........x......." }, combat: { timp: "X.......X.......", frame: "..x...x...x...x.", tom: "............oooo" }, drive: { timp: "X...X...X...X...", tom: "..o...o...o.o.o.", frame: "x.x.x.x.x.x.x.x." } },
  arps: { calm: "0...1...2...1...", busy: "0.1.2.1.0.1.2.1." },
  motifs: {
    a: [[0, 0, 2], [2, 1, 2], [4, 2, 2], [6, 3, 2], [8, 4, 8], [16, 1, 16]],
    a2: [[0, 4, 2], [2, 3, 2], [4, 2, 2], [6, 1, 2], [8, 0, 8], [16, 1, 16]],
    b: [[0, 2, 8], [8, 0, 4], [12, 1, 4], [16, 1, 8], [24, 5, 8]],
    c: [[0, 6, 4], [4, 4, 4], [8, 3, 4], [12, 1, 4], [16, 0, 16]],
  },
  forms: [["a", "a2", "b", "c"]],
  leadPlan: [0, 1, 0, 1],
  dark: { shade: .4, sub: .8, lurch: "X.......X.......", drop: 2, shadow: [1] },
  mix: { bed: .85, groove: .85, motion: .65, lead: .9 }, echo: .35, reverb: .7,
};
// The Lodestar Keel (2026-12-28; the catalogue's W6): a mountain hanging point-down over the ground, tilting it. D Aeolian at a heavy
// 62: a dulcimer swings back and forth across the chord like a pendulum finding which way is down, the strings hold a long leaning
// line that slides a step and slides back, and the cello and horn answer in slow falling figures. Overt: the timpani land like its Keel
// Drop on the first of every bar, and the score drops out a beat before each cadence, the held breath before the slope tips.
BOSS_SONGS.leaningGround = {
  id: "leaningGround", name: "The Leaning Ground", mood: "a mountain hanging over you, the ground sliding toward it",
  bpm: 62, swing: 0, root: 50, mode: "aeolian", leadOct: 0, pedal: true, boss: true, intensityFloor: .45,
  pad: "strings", arp: "dulcimer", leads: ["cello", "horn", "strings", "choir"], arpOct: 1,
  chords: ["1", "6", "7", "1", "4", "6", "5:sus4", "5"],
  bass: { calm: [[0, "R", 8], [8, "5", 8]], combat: [[0, "R", 6], [6, "R", 2], [8, "5", 4], [12, "3", 2], [14, "5", 2]] },
  drums: { calm: { timp: "X...............", frame: "........x......." }, combat: { timp: "X.......X..X....", frame: "....x.......x...", tom: "............o.o." }, drive: { timp: "X...X...X..XX...", tom: "..o...o...o...o.", frame: "x.x.x.x.x.x.x.x." } },
  arps: { calm: "0.......2.......", busy: "0...2...0...2..." },
  motifs: {
    a: [[0, 4, 8], [8, 2, 4], [12, 3, 4], [16, 5, 12]],
    a2: [[0, 3, 8], [8, 1, 4], [12, 2, 4], [16, 4, 12]],
    b: [[0, 3, 4], [4, 2, 4], [8, 5, 8], [16, 0, 4], [20, 1, 4], [24, 2, 8]],
    c: [[0, 4, 4], [4, 3, 4], [8, 1, 4], [12, 0, 4], [16, 4, 16]],
  },
  forms: [["a", "a2", "b", "c"]],
  leadPlan: [0, 1, 0, 1],
  dark: { shade: .4, sub: .8, lurch: "X.......X.......", drop: 2, shadow: [1] },
  mix: { bed: .85, groove: .9, motion: .65, lead: .9 }, echo: .35, reverb: .7,
};
// The Errata (2026-12-28; the catalogue's W3): a storm of torn pages folding into hands, blades and a face. A Dorian at a restless 82:
// a harpsichord riffles sixteenths like pages flicking past, a celesta picks out a line that keeps correcting itself (each phrase answered
// by the same phrase with one note changed), and the strings and choir hold the chord underneath like the book's spine. Understated: the
// drums are brushes and a frame drum, paper-light, and a held shadow note under each chord is the one true page somewhere in the storm.
BOSS_SONGS.unreadPages = {
  id: "unreadPages", name: "Corrections", mood: "a storm of torn pages that reads you back",
  bpm: 82, swing: .06, root: 57, mode: "dorian", leadOct: 1, pedal: false, boss: true, intensityFloor: .4,
  pad: "strings", arp: "harpsichord", leads: ["celesta", "flute", "strings", "choir"], arpOct: 1,
  chords: ["1", "7", "4", "1", "3", "7", "5:sus4", "5"],
  bass: { calm: [[0, "R", 8], [8, "5", 8]], combat: [[0, "R", 4], [4, "5", 2], [6, "R", 2], [8, "3", 4], [12, "5", 4]] },
  drums: { calm: { frame: "....x.......x..." }, combat: { frame: "x...x...x...x...", tom: "..........o...o." }, drive: { frame: "x.x.x.x.x.x.x.x.", tom: "..o...o...o...o.", timp: "X.......X......." } },
  arps: { calm: "0...1...2...1...", busy: "0.1.2.1.0.1.2.3." },
  motifs: {
    a: [[0, 2, 4], [4, 4, 4], [8, 0, 4], [12, 2, 4], [16, 3, 8], [24, 1, 8]],
    a2: [[0, 5, 4], [4, 3, 4], [8, 0, 4], [12, 5, 4], [16, 4, 8], [24, 2, 8]],
    b: [[0, 4, 2], [2, 2, 2], [4, 4, 4], [8, 6, 8], [16, 1, 4], [20, 3, 4], [24, 6, 8]],
    c: [[0, 4, 4], [4, 0, 4], [8, 1, 4], [12, 4, 4], [16, 6, 8], [24, 4, 8]],
  },
  forms: [["a", "a2", "b", "c"]],
  leadPlan: [0, 1, 2, 1],
  dark: { shade: .35, sub: .6, shadow: [1], skip: .15, sag: .22, beat: .7 },
  mix: { bed: .8, groove: .75, motion: .8, lead: .85 }, echo: .4, reverb: .65,
};
// The Stormwheel (2026-12-28; the catalogue's W2): a storm with a calm at its heart that drifts at a walk. D Dorian at a driving 80:
// the strings saw a turning ostinato (the ring of cloud going round), bells ring high and still over it (the calm), and the cello and
// horn haul a long figure that keeps lurching a beat early, the eye heaved aside by the wind. Overt: the timpani roll like thunder under
// every phrase, and a frame drum rattles the rain.
BOSS_SONGS.eyeOfTheWheel = {
  id: "eyeOfTheWheel", name: "The Calm That Hunts", mood: "a storm turning round a calm, rain and thunder outside it, a cold heart in it",
  bpm: 80, swing: 0, root: 50, mode: "dorian", leadOct: 0, pedal: true, boss: true, intensityFloor: .5,
  pad: "strings", arp: "bell", leads: ["horn", "cello", "strings", "flute"], arpOct: 1,
  chords: ["1", "7", "4", "7", "1", "4", "3", "5"],
  bass: { calm: [[0, "R", 8], [8, "5", 8]], combat: [[0, "R", 2], [2, "R", 2], [4, "5", 4], [8, "R", 2], [10, "8", 2], [12, "5", 4]] },
  drums: { calm: { timp: "X.......x.......", frame: "x.x.x.x.x.x.x.x." }, combat: { timp: "X..x....X..x..xx", frame: "xxxxxxxxxxxxxxxx", tom: "....o.......o.o." }, drive: { timp: "X.xX.xX.X.xX.xXx", tom: "o.o.o.o.o.o.oooo", frame: "xxxxxxxxxxxxxxxx" } },
  arps: { calm: "0.......2.......", busy: "0...2...1...3..." },
  motifs: {
    a: [[0, 0, 4], [4, 2, 2], [6, 4, 6], [12, 2, 4], [16, 1, 8], [24, 3, 8]],
    a2: [[0, 3, 4], [4, 5, 2], [6, 0, 6], [12, 5, 4], [16, 6, 8], [24, 1, 8]],
    b: [[0, 4, 6], [6, 2, 2], [8, 0, 8], [16, 3, 8], [24, 5, 8]],
    c: [[0, 2, 2], [2, 2, 2], [4, 4, 4], [8, 6, 4], [12, 4, 4], [16, 4, 16]],
  },
  forms: [["a", "a2", "b", "c"]],
  leadPlan: [0, 1, 0, 1],
  dark: { shade: .3, sub: .7, lurch: "X.....X.........", drop: 1, shadow: [2] },
  mix: { bed: .8, groove: .95, motion: .85, lead: .9 }, echo: .3, reverb: .75,
};
// Lumenlynx (2026-12-29): the Questing Beast's outrider, white and fast, darting round her. E Dorian at a running 84 (the album's top speed): a harpsichord
// races in sixteenths that keep changing direction, a celesta flicks a figure that scatters and comes back together on one note (its
// quills converging), a horn calls the hunt over it and the strings drive underneath. Overt: a lurch that knocks the pulse sideways, a
// drop, a shadow a step over the chords.
BOSS_SONGS.starlitOutrider = {
  id: "starlitOutrider", name: "The Outrider's Starlight", mood: "something white and too fast circling you, light gathering in its fur",
  bpm: 84, swing: 0, root: 52, mode: "dorian", leadOct: 0, pedal: true, boss: true, intensityFloor: .5,
  pad: "strings", arp: "harpsichord", leads: ["celesta", "horn", "celesta", "strings"], arpOct: 1,
  chords: ["1", "4", "7", "1", "3", "4", "5", "1"],
  bass: { calm: [[0, "R", 8], [8, "5", 8]], combat: [[0, "R", 4], [4, "5", 4], [8, "R", 4], [12, "7", 4]] },
  drums: { calm: { timp: "X...............", frame: "x...x...x...x..." }, combat: { timp: "X.......X.......", frame: "x.x.x.x.x.x.x.x.", tom: "......o.......o." }, drive: { timp: "X...X...X...X...", tom: "o.....o.o.....o.", frame: "x.x.x.x.x.x.x.x." } },
  arps: { calm: "0.......2.......", busy: "0.2.1...3.1.2..." },
  motifs: {
    a: [[0, 4, 2], [2, 2, 2], [4, 5, 2], [6, 1, 2], [8, 2, 4], [12, 2, 4], [16, 3, 16]],
    a2: [[0, 1, 2], [2, 5, 2], [4, 2, 2], [6, 4, 2], [8, 6, 4], [12, 1, 4], [16, 4, 16]],
    b: [[0, 2, 4], [4, 4, 4], [8, 6, 8], [16, 5, 4], [20, 3, 4], [24, 0, 8]],
    c: [[0, 6, 2], [2, 4, 2], [4, 1, 2], [6, 4, 2], [8, 4, 8], [16, 2, 16]],
  },
  forms: [["a", "a2", "b", "c"]],
  leadPlan: [0, 1, 0, 1],
  dark: { shade: .3, sub: .65, lurch: "X.......X.......", drop: 1, shadow: [2] },
  mix: { bed: .75, groove: 1, motion: .95, lead: .9 }, echo: .3, reverb: .7,
};
// The Sidelong (2026-12-28; the catalogue's W5): the thing at the edge of your sight. D Aeolian at a stalking 76: a dulcimer picks a
// figure that keeps stopping a beat short, a frame drum answers each tom one step late (its footfalls echoing hers), the cello creeps a
// four-note line and the celesta glints high and thin over it, never resolving. Understated: a shadow a half-step over the chords, two
// drone voices beating, held notes that sag, soft hits skipped (the step you thought you heard), an "oo" choir.
BOSS_SONGS.edgeOfSight = {
  id: "edgeOfSight", name: "The Edge of Your Sight", mood: "something always just behind you, stepping when you step",
  bpm: 76, swing: .08, root: 50, mode: "aeolian", leadOct: 0, pedal: true, boss: true, intensityFloor: .45,
  pad: "choir", arp: "dulcimer", leads: ["cello", "celesta", "cello", "strings"], arpOct: 1,
  chords: ["1", "6", "1", "7", "4", "6", "5", "1"],
  bass: { calm: [[0, "R", 8], [8, "R", 8]], combat: [[0, "R", 3], [3, "R", 3], [8, "5", 4], [12, "R", 4]] },
  drums: { calm: { tom: "o...............", frame: ".x.............." }, combat: { tom: "o.......o.......", frame: ".x.......x......", timp: "X..............." }, drive: { tom: "o...o...o...o...", frame: ".x...x...x...x..", timp: "X.......X......." } },
  arps: { calm: "0...2...1.......", busy: "0.2.1...0.2.1..." },
  motifs: {
    a: [[0, 0, 4], [4, 1, 2], [6, 0, 2], [8, 2, 8], [16, 2, 16]],
    a2: [[0, 2, 4], [4, 3, 2], [6, 2, 2], [8, 1, 8], [16, 0, 16]],
    b: [[0, 4, 6], [6, 3, 2], [8, 3, 8], [16, 2, 8], [24, 2, 8]],
    c: [[0, 4, 4], [4, 5, 4], [8, 1, 4], [12, 1, 4], [16, 0, 16]],
  },
  forms: [["a", "a2", "b", "c"]],
  leadPlan: [0, 1, 0, 1],
  dark: { shade: .55, sub: .8, shadow: [1], beat: .8, sag: .35, skip: .25, vowel: "oo" },
  mix: { bed: .9, groove: .75, motion: .55, lead: .85 }, echo: .55, reverb: .85,
};
// The Joka (2026-12-29): an upright reptile titan with iron in its shoulders, walking the ash lands. C Phrygian at a lumbering 60: the
// timpani and the toms fall like its two feet and its dragged tail (two heavy strokes, a scrape), a low horn and the cello haul a
// three-note figure up a half step and let it sink, the choir holds the chord like heat over a forge, and an anvil-bright bell strikes
// on the arpeggio. Overt: the timpani lurch on its tread, the score drops out a beat before each cadence like a foot held in the air.
BOSS_SONGS.furrowAndForge = {
  id: "furrowAndForge", name: "The Furrow and the Forge", mood: "a titan walking, iron ringing in its shoulders, the ground giving way behind it",
  bpm: 60, swing: 0, root: 48, mode: "phrygian", leadOct: 0, pedal: true, boss: true, intensityFloor: .45,
  pad: "choir", arp: "bell", leads: ["horn", "cello", "horn", "strings"], arpOct: 1,
  chords: ["1", "2", "1", "7", "6", "2", "4", "1"],
  bass: { calm: [[0, "R", 8], [8, "R", 8]], combat: [[0, "R", 3], [3, "R", 3], [6, "R", 2], [8, "5", 4], [12, "R", 4]] },
  drums: { calm: { timp: "X.......X.......", frame: "..............x." }, combat: { timp: "X.....X.........", tom: "........o.o.....", frame: "..............xx" }, drive: { timp: "X.....X.X.....X.", tom: "...o.......o.o..", frame: "x...x...x...x.xx" } },
  arps: { calm: "0...............", busy: "0.......0...2..." },
  motifs: {
    a: [[0, 0, 6], [6, 1, 2], [8, 0, 8], [16, 1, 4], [20, 0, 12]],
    a2: [[0, 2, 6], [6, 1, 2], [8, 0, 8], [16, 1, 4], [20, 2, 12]],
    b: [[0, 5, 4], [4, 6, 4], [8, 7, 8], [16, 3, 4], [20, 2, 4], [24, 1, 8]],
    c: [[0, 3, 4], [4, 1, 4], [8, 0, 4], [12, -1, 4], [16, 0, 16]],
  },
  forms: [["a", "a2", "b", "c"]],
  leadPlan: [0, 1, 0, 1],
  dark: { shade: .4, sub: .85, lurch: "X.....X.........", drop: 2, shadow: [1] },
  mix: { bed: .9, groove: .9, motion: .45, lead: .9 }, echo: .35, reverb: .7,
};
// The Elderthorn (2027-01-01): a walking tree older than the woods. D dorian at a slow 59: a low cello and a horn climb a patient
// figure like sap rising, a choir holds the forest's breath over a dulcimer that drips like rain off leaves; in combat the timpani walk
// with its roots and the toms crack like branches (59 bpm: slow as growth). Overt: the bass groans like timber in a gale and the floor drops at each turn.
BOSS_SONGS.rootAndRot = {
  id: "rootAndRot", name: "Root and Rot", mood: "an ancient tree walking, the woods leaning away from it, sap-light in its hollow heart",
  bpm: 59, swing: 0, root: 50, mode: "dorian", leadOct: 0, pedal: true, boss: true, intensityFloor: .45,
  pad: "choir", arp: "dulcimer", leads: ["cello", "horn", "strings", "cello"], arpOct: 1,
  chords: ["1", "7", "4", "1", "3", "7", "4", "1"],
  bass: { calm: [[0, "R", 8], [8, "5", 8]], combat: [[0, "R", 4], [4, "R", 2], [6, "5", 2], [8, "R", 4], [12, "7", 4]] },
  drums: { calm: { timp: "X...............", frame: "........x......." }, combat: { timp: "X.......X.......", tom: "....o.......o.o.", frame: "..............x." }, drive: { timp: "X.....X.X.......", tom: "..o...o...o.o.o.", frame: "x.......x...x.xx" } },
  arps: { calm: "0.......2.......", busy: "0...2...0...4..." },
  motifs: {
    a: [[0, 4, 8], [8, 2, 4], [12, 5, 4], [16, 6, 16]],
    a2: [[0, 4, 8], [8, -2, 4], [12, 3, 4], [16, 2, 16]],
    b: [[0, 2, 6], [6, -2, 2], [8, 4, 8], [16, -1, 8], [24, -1, 8]],
    c: [[0, -2, 4], [4, 0, 4], [8, 4, 8], [16, 4, 16]],
  },
  forms: [["a", "a2", "b", "c"]],
  leadPlan: [0, 1, 0, 1],
  dark: { shade: .4, sub: .85, lurch: "X.......X.......", drop: 2, shadow: [1] },
  mix: { bed: .9, groove: .85, motion: .4, lead: .9 }, echo: .4, reverb: .75,
};
// Gnashmane (2026-12-29): a hungry red beast with a crocodile's jaws. E Aeolian at a loping 84: a lute snaps short figures like jaws
// closing, toms and a frame drum gallop in threes against the four, a horn bellows a falling call and the cello answers low. Overt: the
// bass lurches, the strings growl, the floor drops out at the turn of each phrase, a low rumble under it like something in the grass.
BOSS_SONGS.gnashingJaws = {
  id: "gnashingJaws", name: "Teeth in the Grass", mood: "something hungry loping through tall grass, jaws snapping",
  bpm: 84, swing: .04, root: 52, mode: "aeolian", leadOct: 0, pedal: false, boss: true, intensityFloor: .55,
  pad: "strings", arp: "lute", leads: ["horn", "cello", "horn", "strings"], arpOct: 0,
  chords: ["1", "1", "6", "5", "1", "6", "4:7", "2"],
  bass: { calm: [[0, "R", 6], [8, "R", 6]], combat: [[0, "R", 2], [3, "R", 2], [6, "R", 2], [8, "5", 3], [12, "R", 2], [14, "R", 2]] },
  drums: { calm: { tom: "o.....o.........", frame: "...x.....x......" }, combat: { tom: "o..o..o...o..o..", frame: "..x..x..x..x..x.", timp: "X.......X......." }, drive: { tom: "o..o..o.o..o..oo", frame: "x.xx.xx.x.xx.xx.", timp: "X.....X.X.....X." } },
  arps: { calm: "0.....1.........", busy: "0.1.0...2.1.0..." },
  motifs: {
    a: [[0, 2, 2], [2, 1, 2], [4, 0, 4], [8, 1, 2], [10, 0, 6], [16, -1, 2], [18, 0, 2], [20, -3, 4], [24, 0, 8]],
    a2: [[0, 2, 4], [4, 0, 2], [6, 2, 2], [8, 0, 8], [16, -3, 4], [20, -1, 4], [24, -3, 8]],
    b: [[0, 4, 2], [2, 5, 2], [4, 4, 4], [8, 2, 8], [16, 5, 4], [20, 3, 4], [24, 5, 8]],
    c: [[0, 5, 4], [4, 2, 4], [8, 1, 2], [10, 2, 2], [12, 1, 4], [16, 0, 4], [20, -3, 4], [24, 0, 8]],
  },
  forms: [["a", "a2", "b", "c"]],
  leadPlan: [0, 1, 0, 1],
  dissonance: [5, 6, 10], dark: { shade: .35, sub: .8, lurch: "X..X..X.........", drop: 1, shadow: [1] },
  mix: { bed: .8, groove: .95, motion: .8, lead: .9 }, echo: .25, reverb: .55,
};
// The Aeromantle (Tim, 2026-12-18: the same brief; "slithering, eerie and grand"): C# Phrygian. Low strings churn a 3+3+2 figure, a cello
// crawls the melody up and down by half and whole steps, the choir and a trembling string pad open out grandly over it, and a dulcimer
// turns like water. Understated: a shadow a half-step over each chord, two drone voices beating, held notes that sag, an "oh" choir.
// Its medium colours it (BOSS_THEMES "greatOctopus:sea" and "greatOctopus:sky", the same lines rescored): in the sea a deeper, wetter
// form; aloft a lighter one, bells and celesta, the strings trembling faster, like a balloon in thin air.
BOSS_SONGS.farAboveTheTide = {
  id: "farAboveTheTide", name: "Ink and Ether", mood: "slithering and grand, something vast and many-armed coming up out of the unknown",
  bpm: 68, swing: .08, root: 49, mode: "phrygian", leadOct: 0, pedal: true, boss: true, intensityFloor: .45, tremolo: 6,
  pad: "strings", arp: "dulcimer", leads: ["cello", "strings", "choir", "cello"], arpOct: 0,
  chords: ["1", "2", "1", "7", "6", "4", "2", "1:sus4"],
  bass: { calm: [[0, "R", 12], [12, "5", 4]], combat: [[0, "R", 2], [2, "R", 1], [3, "5", 1], [4, "R", 2], [6, "8", 2], [8, "R", 2], [10, "R", 1], [11, "5", 1], [12, "7", 2], [14, "5", 2]] },
  drums: { calm: { timp: "X..............." }, combat: { frame: "X..x..x...x..x..", tom: "......o.......o.", timp: "X..............." }, drive: { frame: "X..x..x.X..x..x.", tom: "..o..o..o..o..oo", timp: "X.......X......." } },
  arps: { calm: "0..1..2..1..0...", busy: "0.1.2.1.0.1.2.3." },
  motifs: {
    a: [[0, 0, 6], [6, 1, 2], [8, 2, 6], [14, 1, 2], [16, 1, 4], [20, 3, 2], [22, 2, 2], [24, 1, 8]],
    a2: [[0, 4, 6], [6, 3, 2], [8, 2, 4], [12, 1, 2], [14, 0, 2], [16, -1, 6], [22, 0, 2], [24, 1, 8]],
    b: [[0, 5, 6], [6, 6, 2], [8, 7, 6], [14, 6, 2], [16, 5, 4], [20, 4, 2], [22, 3, 2], [24, 3, 8]],
    c: [[0, 3, 4], [4, 2, 2], [6, 1, 2], [8, 1, 6], [14, 0, 2], [16, 0, 8], [24, -1, 2], [26, 0, 6]],
    c2: [[0, 5, 4], [4, 3, 4], [8, 1, 8], [16, 4, 4], [20, 3, 4], [24, 0, 8]],
  },
  forms: [["a", "a2", "b", "c"], ["a", "a2", "b", "c2"]],
  leadPlan: [1, 1, 0, 1],
  dark: { shade: .45, sub: .85, shadow: [1], beat: .7, sag: .3, vowel: "oh" },
  mix: { bed: .9, groove: .85, motion: .6, lead: .9 }, echo: .4, reverb: .7,
};
// The Aeromantle in the sea: the same lines, deeper and wetter; the cello and choir trade the tune, the dulcimer slower, a long echo.
BOSS_SONGS.farAboveTheTideSea = {
  ...BOSS_SONGS.farAboveTheTide, id: "farAboveTheTideSea", name: "Ink and Ether (Undertow)", variantOf: "farAboveTheTide",
  mood: "slithering and grand, a shape moving under the water", leads: ["cello", "choir", "cello", "strings"], tremolo: 4.5,
  arps: { calm: "0.....1.....2...", busy: "0..1..2..1..0.2." },
  dark: { shade: .5, sub: .9, shadow: [1], beat: .9, sag: .35, vowel: "oo" },
  mix: { bed: .95, groove: .8, motion: .55, lead: .85 }, echo: .6, reverb: .8,
};
// The Aeromantle aloft: the same lines, lighter; strings and choir carry the tune, a celesta glints, bells for the dulcimer, the strings
// trembling faster.
BOSS_SONGS.farAboveTheTideAloft = {
  ...BOSS_SONGS.farAboveTheTide, id: "farAboveTheTideAloft", name: "Ink and Ether (Aloft)", variantOf: "farAboveTheTide",
  mood: "slithering and grand, a great soft shape drifting overhead", leads: ["strings", "choir", "strings", "celesta"], tremolo: 9,
  arp: "bell", arpOct: 1, leadOct: 1,
  dark: { shade: .35, sub: .7, shadow: [1], beat: .5, sag: .25, vowel: "oh" },
  mix: { bed: .8, groove: .7, motion: .7, lead: .9 }, echo: .5, reverb: .85,
};
// Both at once (Tim, 2026-12-18: a duet for when they appear together, released from the bay, called in or as rivals): E Dorian, the
// march and the slither in one. Each two bars is a dotted brass call (the whale's) answered by a crawling half-step figure (the
// octopus's); horn and cello hand the tune back and forth, the choir and trembling strings hold both, the harpsichord ticks and the
// timpani tramp. Overt: the rumble, the heartbeat and the drop of the march.
BOSS_SONGS.brassAndBrine = {
  id: "brassAndBrine", name: "Brass and Brine", mood: "bombastic and uncanny, an airship and a sea monster filling the same sky",
  bpm: 72, swing: .12, root: 52, mode: "dorian", leadOct: 0, pedal: true, boss: true, intensityFloor: .5, tremolo: 7,
  pad: "both", arp: "harpsichord", leads: ["horn", "cello", "horn", "strings"], arpOct: 1,
  chords: ["1", "4", "7", "1", "3", "2", "4", "5:sus4"],
  bass: { calm: [[0, "R", 8], [8, "5", 8]], combat: [[0, "R", 3], [3, "R", 1], [4, "5", 2], [6, "8", 2], [8, "R", 3], [11, "R", 1], [12, "5", 2], [14, "7", 2]] },
  drums: { calm: { timp: "X.......x......." }, combat: { timp: "X.......X.......", frame: "x..xx..xx..xx...", tom: "......o.......o." }, drive: { timp: "X...X...X..xX...", tom: "..o..o..o..o.oxx", frame: "x..xx..xx..xx..x" } },
  arps: { calm: "0...1...2...1...", busy: "0..1..2.0.1.2.1." },
  motifs: {
    a: [[0, 0, 6], [6, 0, 2], [8, 4, 6], [14, 2, 2], [16, 3, 6], [22, 4, 1], [23, 3, 1], [24, 5, 8]],
    a2: [[0, 6, 6], [6, 6, 2], [8, 8, 6], [14, 6, 2], [16, 4, 6], [22, 3, 1], [23, 2, 1], [24, 0, 8]],
    b: [[0, 2, 4], [4, 3, 2], [6, 4, 2], [8, 6, 6], [14, 5, 2], [16, 5, 6], [22, 4, 1], [23, 3, 1], [24, 1, 8]],
    c: [[0, 3, 6], [6, 3, 2], [8, 7, 6], [14, 5, 2], [16, 4, 8], [24, 8, 4], [28, 7, 4]],
    c2: [[0, 7, 4], [4, 5, 4], [8, 3, 6], [14, 2, 1], [15, 3, 1], [16, 4, 4], [20, 4, 4], [24, 4, 8]],
  },
  forms: [["a", "a2", "b", "c"], ["a", "a2", "b", "c2"]],
  leadPlan: [1, 1, 0, 1],
  dark: { shade: .35, sub: .85, rumble: .55, heart: .5, drop: 2 },
  mix: { bed: .9, groove: .95, motion: .6, lead: .95 }, echo: .4, reverb: .7,
};
Object.assign(SONGS, BOSS_SONGS);

// ---- Encounter themes (Tim, 2026-12-17: "Music. They can have their own donkey Kong esque theme"; then "make the lemur theme more...
// fast paced... it can't do the same song that's always playing"): a creature group's own grooves, played while it is with the Wayfarer
// (soundtrack-director.ts TROUPE picks one per troupe and meeting). Not boss themes: `encounter: true`, no menace, no beast beat. ORIGINAL,
// written for this game; they borrow only a genre's feel (a bouncy jungle groove), never any melody, bass line or progression.
// The album's tempo cap (SONG_LIMITS, 84) holds for them too (tests/soundtrack.test.ts pins every song to 58-84), so their drive comes
// from double time: sixteenth-note hand percussion and arps, an eighth-note bass, quick lead figures and a swing.
// Within a song: `sections` walks the forms in a set order (an A phrase, a B phrase, a varied A ...) instead of a random pick; `fills`
// replace the hand percussion on the last bar of each phrase in a fight, in turn; `leads` hands the hook to a new voice each phrase.
export const ENCOUNTER_SONGS = {
  // I. E Dorian, swung hard: a struck marimba and a dulcimer trade a hopping call and a tumbling answer, a horn takes the B section; a
  // bass jumping its octaves in eighths, a shaker in sixteenths, a wood block on the offbeats, a bongo when it drives.
  ringtailRumpus: {
    id: "ringtailRumpus", name: "Ringtail Rumpus", mood: "bouncy and mischievous, a troupe swinging through the branches", encounter: true,
    bpm: 84, swing: .22, root: 52, mode: "dorian", leadOct: 1, pedal: false,
    pad: "strings", arp: "marimba", leads: ["marimba", "dulcimer", "horn", "marimba"], arpOct: 1,
    chords: ["1:7", "4:7", "1:7", "4:7", "3:add9", "7", "4", "5:sus4"],
    bass: {
      calm: [[0, "R", 2], [4, "5", 2], [8, "R", 2], [12, "8", 2]],
      combat: [[0, "R", 2], [2, "8", 2], [4, "5", 2], [6, "R", 1], [7, "R", 1], [8, "R", 2], [10, "8", 2], [12, "7", 2], [14, "5", 2]],
    },
    drums: { calm: { frame: "X.......x......." }, combat: { frame: "X..x..x.X..x..x.", tom: "......o.......o." }, drive: { frame: "X.xx..x.X.xx..xo", tom: "..o...o...o.x.xx", timp: "X.......X......." } },
    perc: {
      calm: { shaker: "o.o.o.o.o.o.o.o." },
      combat: { shaker: "xoxoxoxoxoxoxoxo", block: "..x...x...x..x.." },
      drive: { shaker: "XoxoXoxoXoxoXoxo", block: "..x...x...x..x..", bongo: "X.xx.x.xX.xx.xxx" },
    },
    fills: [{ bongo: "X.x.X.x.XxXxXxXx", block: "x.......x...x.x." }, { bongo: "..x.x.xxX.X.XxXx", shaker: "xxxxxxxxxxxxxxxx" }],
    arps: { calm: "0.2.1.2.0.2.1.3.", busy: "0213021302130214" },
    motifs: {
      a: [[0, 4, 1], [1, 6, 1], [2, 7, 2], [4, 6, 1], [6, 4, 2], [8, 4, 2], [10, 6, 2], [12, 7, 1], [13, 6, 1], [14, 4, 2], [16, 2, 2], [18, 1, 1], [19, 0, 1], [20, -1, 2], [22, 0, 2], [24, 2, 4], [28, 0, 4]],
      a2: [[0, 4, 1], [1, 6, 1], [2, 7, 2], [4, 9, 2], [6, 7, 2], [8, 9, 1], [9, 10, 1], [10, 9, 2], [12, 7, 2], [14, 6, 2], [16, 7, 4], [20, 5, 2], [22, 4, 2], [24, 2, 6], [30, 4, 2]],
      b: [[0, 2, 2], [2, 4, 2], [4, 6, 2], [6, 7, 2], [8, 6, 4], [12, 4, 2], [14, 2, 2], [16, 1, 2], [18, 3, 2], [20, 5, 2], [22, 6, 2], [24, 3, 4], [28, 1, 4]],
      b2: [[0, 9, 2], [3, 9, 1], [4, 8, 2], [6, 6, 2], [8, 4, 4], [12, 6, 2], [14, 4, 2], [16, 5, 1], [17, 6, 1], [18, 8, 2], [20, 6, 2], [22, 5, 2], [24, 6, 4], [28, 8, 4]],
      c: [[0, 3, 2], [2, 5, 2], [4, 7, 2], [6, 5, 1], [7, 7, 1], [8, 7, 4], [12, 5, 2], [14, 3, 2], [16, 4, 2], [18, 7, 2], [20, 8, 2], [22, 7, 2], [24, 8, 4], [28, 7, 2], [30, 4, 2]],
      c2: [[0, 7, 2], [2, 5, 2], [4, 3, 2], [6, 5, 2], [8, 3, 4], [12, 2, 2], [14, 3, 2], [16, 4, 3], [19, 4, 1], [20, 7, 2], [22, 8, 1], [23, 7, 1], [24, 4, 8]],
    },
    forms: [["a", "a2", "b", "c"], ["a", "a2", "b2", "c2"], ["a2", "a", "b", "c2"]],
    sections: [0, 1, 0, 2],
    leadPlan: [1, 1, 0, 1],
    mix: { bed: .65, groove: .95, motion: .8, lead: .9 }, echo: .25, reverb: .4,
  },
  // II. G Aeolian, nearly straight and driving: a scramble up the trunk. A marimba runs up and down the hook in eighths, strings answer
  // and a lute takes a turn; a bass hammering eighths, tight frame drum, a bongo pattering under a shaker.
  canopyScramble: {
    id: "canopyScramble", name: "Canopy Scramble", mood: "quick and scrambling, a chase up through the canopy", encounter: true,
    bpm: 84, swing: .1, root: 55, mode: "aeolian", leadOct: 1, pedal: false,
    pad: "strings", arp: "lute", leads: ["marimba", "strings", "lute", "marimba"], arpOct: 1,
    chords: ["1", "6", "7", "1", "4", "6", "7", "5:7"],
    bass: {
      calm: [[0, "R", 2], [6, "5", 2], [8, "R", 2], [12, "8", 2]],
      combat: [[0, "R", 2], [2, "R", 2], [4, "8", 2], [6, "5", 2], [8, "R", 2], [10, "R", 2], [12, "8", 2], [14, "7", 2]],
    },
    drums: { calm: { frame: "X.....x.X......." }, combat: { frame: "X.x.X.x.X.x.X.xo", tom: "....o.......o.o." }, drive: { frame: "X.x.X.x.X.x.X.xx", tom: "..o.o...o.o.o.xx", timp: "X.......X......." } },
    perc: {
      calm: { block: "....x.......x..." },
      combat: { shaker: "x.x.x.x.x.x.x.x.", block: "....x.......x.x.", bongo: "x..x..x...x..x.." },
      drive: { shaker: "xoxoxoxoxoxoxoxo", block: "....x..x....x.x.", bongo: "X.xX.xX.X.xX.xXx" },
    },
    fills: [{ bongo: "X.X.X.X.XXXXXXXX" }, { bongo: "x.x.X..xX.xXx.XX", block: "X.......X......." }],
    arps: { calm: "0.1.2.1.0.1.2.1.", busy: "0121012101210123" },
    motifs: {
      a: [[0, 0, 1], [1, 2, 1], [2, 4, 2], [4, 2, 1], [5, 4, 1], [6, 7, 2], [8, 4, 2], [10, 2, 2], [12, 4, 1], [13, 5, 1], [14, 4, 2], [16, 2, 1], [17, 4, 1], [18, 5, 2], [20, 4, 2], [22, 2, 2], [24, 2, 4], [28, 0, 4]],
      a2: [[0, 1, 1], [1, 3, 1], [2, 5, 2], [4, 3, 1], [5, 5, 1], [6, 8, 2], [8, 6, 2], [10, 5, 2], [12, 3, 2], [14, 1, 2], [16, 0, 2], [18, 2, 2], [20, 4, 2], [22, 2, 2], [24, 0, 6], [30, -1, 2]],
      b: [[0, 3, 4], [4, 5, 2], [6, 7, 2], [8, 7, 2], [10, 5, 1], [11, 7, 1], [12, 9, 2], [14, 7, 2], [16, 5, 4], [20, 7, 2], [22, 9, 2], [24, 7, 6], [30, 5, 2]],
      b2: [[0, 7, 2], [2, 5, 2], [4, 3, 2], [6, 2, 2], [8, 0, 4], [12, 3, 2], [14, 5, 2], [16, 7, 1], [17, 9, 1], [18, 10, 2], [20, 9, 2], [22, 7, 2], [24, 9, 4], [28, 7, 4]],
      c: [[0, 6, 2], [2, 8, 2], [4, 10, 2], [6, 8, 2], [8, 6, 4], [12, 5, 2], [14, 6, 2], [16, 4, 2], [18, 6, 1], [19, 8, 1], [20, 10, 2], [22, 8, 2], [24, 6, 4], [28, 4, 4]],
      c2: [[0, 8, 1], [1, 6, 1], [2, 5, 2], [4, 6, 2], [6, 8, 2], [8, 10, 4], [12, 8, 2], [14, 6, 2], [16, 4, 4], [20, 6, 1], [21, 8, 1], [22, 10, 2], [24, 11, 2], [26, 10, 2], [28, 8, 4]],
    },
    forms: [["a", "a2", "b", "c"], ["a", "a2", "b2", "c2"]],
    sections: [0, 1],
    leadPlan: [1, 1, 0, 1],
    mix: { bed: .6, groove: .95, motion: .75, lead: .9 }, echo: .2, reverb: .4,
  },
  // III. D Hijaz, a tiptoeing swing: thieves at the fig tree. A marimba and a harpsichord sneak the hook in short steps with rests between,
  // a celesta glints on its turn, the dulcimer turns underneath; a skipping bass, a wood block like a twig snapping, a bongo when it drives.
  figThieves: {
    id: "figThieves", name: "The Fig Thieves", mood: "sly and tiptoeing, a troupe raiding the fig tree", encounter: true,
    bpm: 80, swing: .28, root: 50, mode: "hijaz", leadOct: 1, pedal: false,
    pad: "strings", arp: "dulcimer", leads: ["marimba", "harpsichord", "marimba", "celesta"], arpOct: 1,
    chords: ["1", "2", "1", "7", "4", "7", "2", "1:sus4"],
    bass: {
      calm: [[0, "R", 2], [3, "R", 1], [8, "5", 2], [11, "R", 1]],
      combat: [[0, "R", 2], [3, "R", 1], [4, "8", 2], [6, "5", 2], [8, "R", 2], [11, "R", 1], [12, "5", 2], [14, "8", 2]],
    },
    drums: { calm: { frame: "X.......o..o...." }, combat: { frame: "X..o..x.X..o..x.", tom: "..........o..o.." }, drive: { frame: "X..x..x.X..x..xx", tom: "...o..o...o..oxx", timp: "X.......X......." } },
    perc: {
      calm: { block: "x......x........", shaker: "..o...o...o...o." },
      combat: { shaker: "x.ox.ox.x.ox.ox.", block: "x......x..x....." },
      drive: { shaker: "xoxxoxxoxoxxoxxo", block: "x..x...x..x..x..", bongo: "X..X..x.X..X.xx." },
    },
    fills: [{ block: "x.x.x.x.xxxxXXXX" }, { bongo: "X..X..X.X.X.XXXX", shaker: "xxxxxxxxxxxxxxxx" }],
    arps: { calm: "0..1..2.0..1..2.", busy: "0212.1020212.103" },
    motifs: {
      a: [[0, 0, 1], [2, 2, 1], [4, 4, 2], [7, 4, 1], [8, 2, 2], [10, 1, 1], [11, 2, 1], [12, 0, 2], [14, -1, 2], [16, 1, 2], [18, 3, 1], [19, 5, 1], [20, 3, 2], [22, 1, 2], [24, 3, 4], [28, 1, 2], [30, 0, 2]],
      a2: [[0, 4, 1], [2, 4, 1], [3, 5, 1], [4, 7, 2], [6, 5, 1], [7, 4, 1], [8, 4, 4], [12, 2, 2], [14, 1, 2], [16, -1, 2], [18, 1, 2], [20, 3, 2], [22, 1, 1], [23, 0, 1], [24, -1, 4], [28, 0, 4]],
      b: [[0, 3, 2], [2, 5, 2], [4, 7, 2], [6, 5, 1], [7, 7, 1], [8, 8, 2], [10, 7, 2], [12, 5, 2], [14, 3, 2], [16, 6, 2], [18, 8, 2], [20, 10, 2], [22, 8, 2], [24, 6, 4], [28, 8, 4]],
      b2: [[0, 7, 4], [4, 8, 1], [5, 7, 1], [6, 5, 2], [8, 3, 4], [12, 1, 2], [14, 3, 2], [16, 3, 1], [17, 5, 1], [18, 6, 2], [20, 8, 2], [22, 6, 2], [24, 3, 4], [28, 1, 4]],
      c: [[0, 1, 2], [2, 3, 2], [4, 5, 2], [6, 3, 1], [7, 1, 1], [8, 1, 4], [12, 3, 2], [14, 1, 2], [16, 0, 2], [18, 3, 2], [20, 4, 2], [22, 3, 1], [23, 1, 1], [24, 0, 8]],
      c2: [[0, 5, 2], [2, 3, 1], [3, 1, 1], [4, 3, 2], [6, 5, 2], [8, 5, 4], [12, 3, 2], [14, 1, 2], [16, 4, 4], [20, 3, 2], [22, 1, 1], [23, 0, 1], [24, 0, 4], [28, 7, 2], [30, 0, 2]],
    },
    forms: [["a", "a2", "b", "c"], ["a", "a2", "b2", "c2"], ["a", "a2", "b", "c2"]],
    sections: [0, 1, 0, 2],
    leadPlan: [1, 1, 0, 1],
    mix: { bed: .65, groove: .9, motion: .8, lead: .9 }, echo: .3, reverb: .45,
  },
};
Object.assign(SONGS, ENCOUNTER_SONGS);

// Short scored moments, 2-6 s. Played in the current song's key (its tonic pitch class, around middle C), in their own
// mode. Events: [beat, instrument, scale step or [steps], length in beats, velocity].
export const STINGERS = {
  // The departure: the gate of the Refuge closes behind, a bell, a horn sets out.
  departure: { bpm: 60, mode: "dorian", events: [
    [0, "drone", -14, 5, .8], [0, "strings", [-7, -5, -3], 5, .7], [0, "bell", 7, 3, .55],
    [1, "horn", 0, 1, .7], [2, "horn", 2, .5, .7], [2.5, "horn", 4, 1.5, .75], [4, "bell", 4, 1.5, .45],
  ] },
  // A world beast appears or wakes: timpani roll, a low choir, a bell on the flat second.
  beast: { bpm: 66, mode: "phrygian", events: [
    [0, "timp", -14, 3, 1], [0, "drone", -14, 5, .9], [0, "choir", [-7, -5, -3], 5, .8],
    [2, "timp", -14, .25, .45], [2.25, "timp", -14, .25, .55], [2.5, "timp", -14, .25, .7], [2.75, "timp", -14, .25, .85],
    [3, "timp", -14, 2, 1], [3, "bell", -6, 2, .8], [3.5, "bell", -7, 1.5, .6],
  ] },
  // A boss is defeated: strings swell, the harpsichord climbs, a horn and a bell answer. Dorian, ending on its major fourth chord.
  victory: { bpm: 72, mode: "dorian", events: [
    [0, "strings", [-7, -5, -3], 2, .8], [2, "strings", [-4, -2, 0], 3.5, .85],
    [0, "harpsichord", 0, .5, .7], [.25, "harpsichord", 2, .5, .7], [.5, "harpsichord", 4, .5, .75], [.75, "harpsichord", 7, .5, .75],
    [1, "harpsichord", 9, .5, .8], [1.25, "harpsichord", 11, 1, .8], [2, "bell", 10, 2.5, .8], [2, "horn", 5, 1, .7], [3, "horn", 7, 2.5, .75],
  ] },
  // Rest at a Waystone or Crown Rest: a choir breath and three soft dulcimer notes.
  rest: { bpm: 60, mode: "dorian", events: [
    [0, "choir", [-7, -5, -3, -1], 4.5, .7], [0, "dulcimer", 0, 1, .6], [.5, "dulcimer", 4, 1, .55], [1, "dulcimer", 2, 1, .55],
    [2, "dulcimer", 7, 2, .6], [3, "bell", 8, 2, .45],
  ] },
  // Entering a new region: a celesta call over a sus chord and the drone.
  region: { bpm: 66, mode: "dorian", events: [
    [0, "drone", -14, 4, .8], [0, "strings", [-7, -4, -3], 4, .7],
    [0, "celesta", 4, 1, .75], [1, "celesta", 5, .5, .7], [1.5, "celesta", 4, .5, .7], [2, "celesta", 2, 2, .75],
  ] },
  // The Hushfall (Thunderbelly's great bomb, from its tell): the score ducks and swells; a drone, rising strings, a timpani roll that
  // gathers, a choir and a horn climbing, then one great timpani stroke as it lands.
  hushfall: { bpm: 66, mode: "dorian", events: [
    [0, "drone", -14, 5, .9], [0, "strings", [-7, -5, -3], 2.5, .55], [0, "timp", -14, 1.5, .6],
    [1.5, "timp", -14, .25, .5], [1.75, "timp", -14, .25, .6], [2, "timp", -14, .25, .7], [2.25, "timp", -14, .25, .8], [2.5, "timp", -14, .25, .9],
    [2, "choir", [-5, -3, 0], 2.5, .8], [2, "horn", -3, 1, .8], [3, "horn", -1, .5, .85], [3.5, "horn", 0, 1, .9], [4.5, "timp", -14, 1.5, 1],
  ] },
  // The Wayfarer dies: a cello falls through the scale over a darkening choir.
  death: { bpm: 56, mode: "aeolian", events: [
    [0, "timp", -14, 2, .6], [0, "choir", [-7, -5, -3], 2, .75], [2, "choir", [-9, -7, -5], 3, .7],
    [0, "cello", 4, 1, .75], [1, "cello", 3, 1, .7], [2, "cello", 2, 1, .7], [3, "cello", 1, .5, .65], [3.5, "cello", 0, 2, .7],
    [4, "bell", -7, 1.5, .5],
  ] },
};
export const STINGER_INSTRUMENTS = ["timp", "drone", "choir", "strings", "bell", "celesta", "harpsichord", "dulcimer", "horn", "cello"];
export const WINDS = ["flute", "recorder", "ney"];
export const stingerSeconds = (s) => Math.max(...s.events.map(([beat, , , len]) => (beat + len) * 60 / s.bpm)) + 1.2;

// Every problem with a song's data, as text (empty: valid). The test suite runs it over every song.
export function validateSong(song) {
  // A shape-shifter (`modes`, one per phrase in turn) must hold together in every mode it takes.
  if (song?.modes) {
    const id = song.id || "?";
    if (!Array.isArray(song.modes) || !song.modes.length || !song.modes.every((m) => MODES[m])) return [`${id}: bad modes`];
    if (song.modes[0] !== song.mode) return [`${id}: modes start in its own mode`];
    return [...new Set(song.modes.flatMap((mode) => validateSong({ ...song, mode, modes: undefined }).map((b) => `${b} (${mode})`)))];
  }
  const bad = [], L = SONG_LIMITS, id = song?.id || "?";
  if (!MODES[song.mode]) bad.push(`${id}: unknown mode ${song.mode}`);
  if (!(song.bpm >= L.bpm[0] && song.bpm <= L.bpm[1])) bad.push(`${id}: tempo ${song.bpm} outside ${L.bpm}`);
  if (!(song.swing >= L.swing[0] && song.swing <= L.swing[1])) bad.push(`${id}: swing ${song.swing}`);
  if (!Number.isInteger(song.root) || song.root < 45 || song.root > 59) bad.push(`${id}: root ${song.root}`);
  if (song.tremolo != null && !(song.tremolo >= 3 && song.tremolo <= 12)) bad.push(`${id}: tremolo ${song.tremolo}`);
  if (song.intensityFloor != null && !(song.intensityFloor >= 0 && song.intensityFloor <= 1)) bad.push(`${id}: intensity floor`);
  if (!INSTRUMENTS.pads.includes(song.pad) || !INSTRUMENTS.arps.includes(song.arp) || !(song.leads?.length && song.leads.every((l) => INSTRUMENTS.leads.includes(l)))) bad.push(`${id}: instrument`);
  if (song.chords?.length !== L.bars) bad.push(`${id}: needs ${L.bars} chords`);
  if (song.encounter && song.boss) bad.push(`${id}: an encounter theme is not a boss theme`);
  const dis = song.dissonance || [];
  if (!Array.isArray(dis) || !dis.every((x) => Number.isInteger(x) && x >= 1 && x <= 11) || new Set(dis).size !== dis.length) bad.push(`${id}: dissonance`);
  if (song.dark != null) bad.push(...darkProblems(song));
  if (bad.length) return bad;
  const scale = new Set(MODES[song.mode].map((s) => pc(song.root + s)));
  for (const spec of song.chords) {
    const c = parseChord(spec);
    if (!c.shape || !(c.degree >= 0 && c.degree < 7)) { bad.push(`${id}: bad chord ${spec}`); continue; }
    for (const p of chordPcs(song, spec)) if (!scale.has(p)) bad.push(`${id}: chord ${spec} leaves the key`);
    // No diminished or augmented chords: every chord has a perfect fifth over its root.
    const semis = chordSemis(song, spec);
    // A song that lists the tritone (dissonance 6) may use a diminished chord on purpose.
    const fifth = pc(semis[2] - semis[0]);
    if (fifth !== 7 && !(fifth === 6 && dis.includes(6))) bad.push(`${id}: chord ${spec} has no perfect fifth`);
  }
  for (const tier of ["calm", "combat"]) for (const [step, tone, len] of song.bass[tier] || []) {
    if (!(Number.isInteger(step) && step >= 0 && step < 16 && len > 0 && step + len <= 16)) bad.push(`${id}: bass ${tier} ${step}`);
    if (!["R", "3", "5", "7", "8", "P", "T", "b"].includes(tone)) bad.push(`${id}: bass tone ${tone}`);
    if ((tone === "T" && !dis.includes(6)) || (tone === "b" && !dis.includes(1))) bad.push(`${id}: bass tone ${tone} needs its dissonance listed`);
  }
  for (const tier of ["calm", "combat", "drive"]) for (const [voice, pattern] of Object.entries(song.drums[tier] || {})) {
    if (!DRUM_VOICES.includes(voice)) bad.push(`${id}: drum ${voice}`);
    if (pattern.length !== L.steps || /[^Xxo.]/.test(pattern)) bad.push(`${id}: drums ${tier}.${voice}`);
  }
  if (song.sections != null && !(Array.isArray(song.sections) && song.sections.length && song.sections.every((x) => Number.isInteger(x) && x >= 0 && x < (song.forms?.length || 0)))) bad.push(`${id}: sections`);
  if (song.fills != null) {
    if (!Array.isArray(song.fills) || !song.fills.length) bad.push(`${id}: fills`);
    else for (const fill of song.fills) for (const [voice, pattern] of Object.entries(fill || {})) {
      if (!PERC_VOICES.includes(voice)) bad.push(`${id}: fill voice ${voice}`);
      if (typeof pattern !== "string" || pattern.length !== L.steps || /[^Xxo.]/.test(pattern)) bad.push(`${id}: fill ${voice}`);
    }
  }
  if (song.perc != null) {
    if (typeof song.perc !== "object" || Array.isArray(song.perc)) bad.push(`${id}: perc`);
    else for (const tier of Object.keys(song.perc)) {
      if (!["calm", "combat", "drive"].includes(tier)) { bad.push(`${id}: perc ${tier}`); continue; }
      for (const [voice, pattern] of Object.entries(song.perc[tier] || {})) {
        if (!PERC_VOICES.includes(voice)) bad.push(`${id}: perc voice ${voice}`);
        if (typeof pattern !== "string" || pattern.length !== L.steps || /[^Xxo.]/.test(pattern)) bad.push(`${id}: perc ${tier}.${voice}`);
      }
    }
  }
  for (const k of ["calm", "busy"]) if (song.arps[k]?.length !== L.steps || /[^0-7.]/.test(song.arps[k])) bad.push(`${id}: arp ${k}`);
  for (const [name, notes] of Object.entries(song.motifs)) for (const [start, , len] of notes)
    if (!(Number.isInteger(start) && start >= 0 && start < 32 && len > 0 && start + len <= 32)) bad.push(`${id}: motif ${name} at ${start}`);
  if (!Array.isArray(song.forms) || !song.forms.length) bad.push(`${id}: no forms`);
  for (const form of song.forms || []) {
    if (form.length !== 4) bad.push(`${id}: form length`);
    form.forEach((name, i) => {
      const notes = song.motifs[name];
      if (!notes) { bad.push(`${id}: motif ${name} missing`); return; }
      // Any note that starts on beat 1 or 3 and lasts at least a beat is a chord tone, or a whole-step ninth over the root.
      for (const [start, step, len] of notes) {
        if (start % 8 !== 0 || len < 4) continue;
        const spec = song.chords[i * 2 + (start >= 16 ? 1 : 0)], semis = chordSemis(song, spec), p = pc(stepToSemi(song.mode, step));
        const ok = semis.some((s) => pc(s) === p) || pc(p - semis[0]) === 2 || dis.includes(pc(p - semis[0]));
        if (!ok) bad.push(`${id}: motif ${name} note ${step} at ${start} clashes with ${spec}`);
      }
    });
  }
  if (!song.leadPlan?.length || !song.leadPlan.some(Boolean)) bad.push(`${id}: lead never sings`);
  return bad;
}
// The album: the songs in the order of the Wayfarer's journey, with where each belongs (liner notes). The arc runs from torpid,
// wandering passages through urgent, rising ones to awe; chapters (soundtrack-director.ts CHAPTERS) move a journey along it.
export const LINER_NOTES = [
  { id: "roadOut", moment: "The departure: the Refuge behind, the first miles", feel: "torpid" },
  { id: "pilgrimsWay", moment: "Wandering between shrines and waystones", feel: "torpid" },
  { id: "moonlitTower", moment: "Night on the road; the quiet tower in the snow", feel: "torpid" },
  { id: "saltwind", moment: "The open sea, under sail or swimming", feel: "torpid" },
  { id: "underhollow", moment: "The first descents into dungeons", feel: "torpid" },
  { id: "fiveHalls", moment: "The Pentagon, castles and keeps", feel: "awe" },
  { id: "stormPass", moment: "The weather turns: the later road, pursued", feel: "urgent" },
  { id: "gateOpens", moment: "Deeper crossings and halls; something opening", feel: "urgent" },
  { id: "deepbell", moment: "The Deep, far below", feel: "torpid" },
  { id: "astrolabe", moment: "The far realms and skylands: the scholar's road east", feel: "awe" },
  { id: "observatory", moment: "Revelation: the stars, the late road", feel: "awe" },
  // Ten more tracks (Tim, 2026-11-27): MORE_SONGS. `title` is the name the HUD's now-playing label shows, `story` what the piece is.
  { id: "lanternCross", title: "Lanterns at the Market Cross", moment: "Towns and the Refuge by day: market stalls at a crossroads", feel: "torpid",
    story: "A market tune, traded back and forth between a lute and a harpsichord, under strings that hang like strings of lanterns. Nobody is in a hurry." },
  { id: "thistledown", title: "Thistledown Meadow", moment: "Open meadows by day, seed heads on the wind", feel: "torpid",
    story: "Light and drifting. A dulcimer scatters like thistledown over the strings, a choir hums on the far side of the field, and a recorder answers once." },
  { id: "hearthsmoke", title: "Hearthsmoke", moment: "Dusk in the dark country, a fire banked for the night", feel: "torpid",
    story: "Low and warm against the dark. A cello by the fire over a held drone, a lute turning slowly, and the strings going up like smoke from a chimney." },
  { id: "fenLights", title: "Lights over the Fen", moment: "Fens, mires and fog at dusk", feel: "awe",
    story: "Small lights drifting over black water. Cold bells and a celesta wander above a choir drone in Phrygian, never quite where you expect them." },
  { id: "undercroft", title: "Candle in the Undercroft", moment: "The first dungeons: a small light under heavy vaults", feel: "torpid",
    story: "One candle's worth of harpsichord in a low, close room. A cello keeps near the floor, the rests are long, and a dark flute speaks once in a while." },
  { id: "rootVault", title: "Roots Through the Vault", moment: "The Deep and the old vaults, roots splitting stone", feel: "awe",
    story: "The slowest walk on the album. A choir and a cello grow a line as patient as roots through masonry, and one bell marks where the stone gives." },
  { id: "drownedCistern", title: "The Drowned Cistern", moment: "Flooded halls below, water standing in the dark", feel: "torpid",
    story: "Still and glimmering. A dulcimer drips into the echo, a celesta and a bell catch the light off standing water, and a choir holds the dark around them." },
  { id: "shoalGulls", title: "Gulls over the Shoal", moment: "The sea near shore, surf on a sandbar", feel: "torpid",
    story: "Breezy, with a rolling swing. A horn calls over the surf, the dulcimer throws up spray, and a recorder wheels overhead like a gull." },
  { id: "dustBanners", title: "Dust on the Banners", moment: "Castles, keeps and the Pentagon, long after the feasts", feel: "awe",
    story: "A faded procession. Strings and a horn walk under old banners while a harpsichord keeps the pace of a court that is no longer there." },
  { id: "glassMeridian", title: "The Glass Meridian", moment: "The far realms and skylands, where the sky turns", feel: "awe",
    story: "High, clear and strange, in Hijaz. A celesta and bells ring along the line where the sky turns over, and a ney sings one phrase from very far away." },
  // Town songs (Tim, 2026-11-28): TOWN_SONGS, for the "town" place.
  { id: "wellSquare", title: "The Well in the Square", moment: "A town's heart: the square, the well and the Wayglass", feel: "torpid",
    story: "Warm and easy, the sound of being among people again. A horn and a dulcimer trade a neighbourly tune over a harpsichord turning like a windlass, and a recorder joins in once." },
  { id: "lamplighter", title: "The Lamplighter's Round", moment: "A town at evening, lamps lit one by one along the lanes", feel: "torpid",
    story: "Gentle and homely. A cello walks the lanes at a lamplighter's pace, a harpsichord and strings answer from the windows, and a dulcimer turns like the pole touching each wick." },
  { id: "boss", moment: "A world beast or boss: the ground itself answers", feel: "urgent" },
  // The world bosses' own themes (BOSS_THEMES): `beast` is who it belongs to, `story` what the music tells of it, `menace` how
  // dark it runs (Tim, 2026-11-15; MENACE_TIERS): overt, understated, or calm (gentle, with an uneasy undertone).
  { id: "cinderWings", beast: "The Ashen Moth", title: "Wings of Cinder", moment: "The Ashen Moth on the wing", feel: "urgent", menace: "understated",
    story: "A moth the size of a cart, shedding ash and sparks. The strings never stop trembling, the dulcimer flutters like wings, and a celesta drifts up through it all like embers rising from a burning wood." },
  { id: "cinderSleep", beast: "The Ash Chrysalis", title: "The Chrysalis Sleeps", moment: "The chrysalis on its great tree", feel: "torpid", menace: "calm",
    story: "Wings of Cinder before the wings: the moth's own tune, slowed and hushed, a slow tremolo and a few bells. Break the chrysalis and what is inside begins its song." },
  { id: "briarHunt", beast: "The Briar Stag", title: "The Briar Hunt", moment: "The Briar Stag in the thorn wood", feel: "urgent", menace: "calm",
    story: "A hunt, though it is never quite clear who is hunting whom. Horn calls in open fourths and fifths, a lute racing at their heels, and the frame drum at a gallop through the briars." },
  { id: "crimsonCrown", beast: "The Crimson Tyrant", title: "The Crimson Crown", moment: "The Crimson Tyrant over its claimed ground", feel: "awe", menace: "understated",
    story: "Fire and majesty: a dragon that rules the ground it burns. Broad horns and a court choir over rolling timpani, the harmony climbing like a procession to a throne of cinders." },
  { id: "longPursuit", beast: "The Doom Chaser", title: "The Long Pursuit", moment: "The Doom Chaser at your back", feel: "urgent", menace: "overt",
    story: "It does not hurry and it does not stop. The fastest piece on the album: a low harpsichord ostinato and a galloping bass that never rest, a dark choir above them like a shadow lengthening." },
  { id: "thunderEngine", beast: "The Lightning Giant", title: "Thunder Engine", moment: "The Lightning Giant in its storm", feel: "urgent", menace: "understated",
    story: "A storm that works like a machine. Struck bells repeat one fixed figure, a tom pounds like a piston, and the horn calls across the thunderhead on two chords a half-step apart." },
  { id: "shapeless", beast: "The Morphing Blob", title: "The Shapeless Thing", moment: "The Morphing Blob in the mire", feel: "urgent", menace: "overt",
    story: "Nothing about it holds its shape, not even the music. The dulcimer's tune keeps its outline, but each phrase slides into a different mode (Dorian, then Aeolian, then Phrygian), so the same melody keeps turning darker and lighter under a lopsided pulse." },
  { id: "mountainWalks", beast: "The Mountain Turtle", title: "The Mountain Walks", moment: "The Mountain Turtle wakes and walks", feel: "awe", menace: "calm",
    story: "The slowest tempo on the album. A drone as deep as bedrock, chords that change like weather, one timpani stroke for each great step, and a cello and low choir as patient as the hill on its back." },
  { id: "clockworkOath", beast: "The Nanobot Knight", title: "Clockwork Oath", moment: "The Nanobot Knight on its patrol", feel: "urgent", menace: "understated",
    story: "A cold, precise march. The harpsichord ticks out an ostinato like a mechanism, the bass steps in octaves, and a brassy horn swears an oath that it will keep to the last bolt." },
  { id: "glassMind", beast: "The Psychic Crystal", title: "The Glass Mind", moment: "The Psychic Crystal in the dark water", feel: "awe", menace: "understated",
    story: "Glassy and hypnotic. A bell figure turns and turns over a held drone, the celesta answers it, and a choir hums thoughts that are not quite yours." },
  { id: "underTheFloor", beast: "The Tremor Worm", title: "Beneath the Floor", moment: "The Tremor Worm under the ground", feel: "urgent", menace: "overt",
    story: "Something moving under the floor. Low toms roll like earth giving way, a drone sits beneath everything, and a cello line keeps low, waiting to break the surface." },
  { id: "walkerBetween", beast: "The Void Walker", title: "The Walker Between", moment: "The Void Walker stepping between the stars", feel: "awe", menace: "overt",
    story: "An alien void. A choir in Hijaz, a single bell now and then, long silences, footsteps where there is no ground. Of all the beasts, it gives the least away." },
  { id: "fernsAndPlates", beast: "The Wild Stegosaurus", title: "Ferns and Plates", moment: "The Wild Stegosaurus on the hunt for its supper", feel: "urgent", menace: "calm",
    story: "Wild and hungry, but a bit of a romp. A frame-drum gallop, a bouncing lute and horn, and now and then a recorder having fun; big, clumsy and glad to see you, for a certain value of glad." },
  { id: "riverStalker", beast: "The Spinosaurus", title: "The River Stalker", moment: "The Spinosaurus in the shallows", feel: "urgent", menace: "understated",
    story: "A predator wading the shallows. Low timpani prowl in long dotted strides and a cello stalks under the strings, patient, then not." },
  { id: "bonesHunt", beast: "The Spinosaurus, in bone", title: "The Bones Still Hunt", moment: "The Spinosaurus once its flesh falls away", feel: "urgent", menace: "overt",
    story: "The River Stalker's own tune, stripped to the bone when its flesh falls away. A dry harpsichord and a bell take the line, a hollow choir replaces the strings, and the drums turn to the click of bone on stone." },
  { id: "rootedColossus", beast: "The Earth Apatosaurus", title: "The Garden That Walks", moment: "The Earth Apatosaurus planting its saplings", feel: "awe", menace: "understated",
    story: "A forest on the move. The timpani tread slowly as a horn calls across a valley, a dulcimer scatters like seed, and a long cello line keeps growing, patient and a little too sure of itself." },
  { id: "quarryBays", beast: "The Questing Beast", title: "The Quarry That Bays", moment: "The Questing Beast and the endless chase", feel: "urgent", menace: "understated",
    story: "The quarry nobody catches, with the sound of hounds baying inside it. Leaping string and horn calls over chords that climb step by step and fall back to the start, the chase begun again." },
  { id: "quarryUnmade", beast: "The Rendhorn", title: "The Quarry Unmade", moment: "The Rendhorn, iron dragging behind it", feel: "urgent", menace: "overt",
    story: "The Questing Beast's own tune, slowed and run backwards into what it was before the hunt turned round. A horn and a cello take the line over a choir, timpani under the gallop, and a lurch and a falling swell before the air tears." },
  { id: "eyesBehind", beast: "The Stalker", title: "Eyes Behind the Light", moment: "The Stalker, just past the lamplight", feel: "urgent", menace: "overt",
    story: "Creeping dread. A line that inches up a half-step and falls back, a cello and a far bell, the frame drum landing off the beat, as if something were one step behind you." },
  { id: "coilOfStars", beast: "The Astral Worm", title: "Coil of Stars", moment: "The Astral Worm between the worlds", feel: "awe", menace: "understated",
    story: "A road of starlight that bites. The dulcimer rolls in coiling arcs, strings and choir rise through open suspended chords, and a celesta glints like the stars along its back." },
  { id: "whatListens", beast: "The Listener", title: "What Listens Back", moment: "The Listener at the Far Array", feel: "awe", menace: "overt",
    story: "A signal sent into the dark and a long silence while something answers. The harpsichord pings like a beacon, a bell calls and the choir waits." },
  { id: "gloomRises", beast: "Gloomvast", title: "The Gloom Rises", moment: "Gloomvast rising from the dark", feel: "urgent", menace: "overt",
    story: "The dark coming up like a tide. A heavy choir and cello over timpani, a low lute turning underneath, the melody rising a step at a time like water filling a room." },
  { id: "revenantsReturn", beast: "The Gate Revenants", title: "The Revenants Return", moment: "The Gate Revenants' hunt and horde", feel: "urgent", menace: "overt",
    story: "The dead come back through the gate, wave on wave. A grim, relentless march in Phrygian: horns and a choir, a frame drum that never breaks step." },
  { id: "skullDrum", beast: "The Pachycephalosaurus", title: "The Skull Drum", moment: "The Pachydomus lowering its dome to charge", feel: "urgent", menace: "overt",
    story: "A thick skull used as a drum. Timpani and toms pound out a head-butting rhythm that charges, stops dead and slams again, a low horn bellows over a cello, and the music drops away for a beat before each blow lands." },
  { id: "stoneRemembers", beast: "The Ancient Ankylosaurus", title: "The Stone Remembers", moment: "The Ancient Ankylosaurus rolling its boulder", feel: "awe", menace: "understated",
    story: "Very slow and very old: a tread of timpani like stone footfalls, a bell that tolls as if from under the ground, and a cello and horn whose line keeps winding back to where it began, the way old things remember. Nothing in it hurries, and nothing in it stops." },
  { id: "remaking", beast: "The Machine Queen", title: "The Remaking", moment: "The Machine Queen as the creatures around her change", feel: "urgent", menace: "overt",
    story: "Cold and regal, and not quite alive. A choir holds open chords that never warm, a harpsichord ticks under it like a mechanism, and a bell strikes on the flat second. The horn rises like a procession and settles a half-step too low, every time." },
  { id: "hoodedGaze", beast: "The King Cobra", title: "The Hooded Gaze", moment: "The King Cobra rising with its hood spread", feel: "awe", menace: "understated",
    story: "Slow and swaying, and it never takes its eyes off you. A ney winds a line that keeps coiling back on itself, a dulcimer ticks like scales sliding over stone, and a frame drum sways in threes against the bar. Under it two low voices beat a little apart, like a stare held too long." },
  { id: "secondSun", beast: "The Sun Titan", title: "The Second Sun", moment: "The Sun Titan blazing up as it charges", feel: "awe", menace: "overt",
    story: "A second sun has come down to hunt. Horns call proudly over a bright open choir, the lute flickers like flares, and the timpani pace like a great cat's tread. Under the brightness something grinds, like heat you cannot look at, and before each cadence the music goes out for two beats, the way its light does." },
  { id: "borrowedSkin", beast: "The Mimic Eye", title: "Borrowed Skin", moment: "The Mimic Eye standing up out of the colours of the ground", feel: "urgent", menace: "understated",
    story: "Quick and sidelong. A harpsichord pattern that never sits still, and a celesta and a flute that answer each phrase a beat late, as if copying it. Under them a choir hums darker than it should, held notes slip a little out of true, and now and then a beat of the drum is simply missing, the way something is missing from a patch of ground you have looked at too long." },
  { id: "ballastAndThunder", beast: "Thunderbelly", title: "The Bombardier's March", moment: "Thunderbelly's shadow sliding over the ground, its bay doors opening", feel: "awe", menace: "overt",
    story: "A brass-bellied airship the size of a hall, marching across the sky as if it owned it. Low horns step out a proud, dotted call, a harpsichord ticks underneath like the engine room, and choir and strings swell together while the timpani tramp. Under the pomp something rumbles like engines in cloud, and every so often the music drops out for a beat before it lands, the way a stick of bombs does. When the great bomb falls, everything swells and holds its breath." },
  { id: "foldedSquare", beast: "The Unfolder", title: "The Folded Square", moment: "The Unfolder's faces swinging open over you", feel: "awe", menace: "overt",
    story: "Measured and square, four bars of four and never a step out of line. A bell and a harpsichord lay out the grid, the horn states a plain four-note figure and the cello answers it back to front, as a face folds back on its hinge, and the strings and choir open out wide when it does. Under it something heavy is set down on every beat, and before each cadence the music hangs for a moment, the way the net hangs before it slams." },
  { id: "emptyCongregation", beast: "The Wandering Belfry", title: "The Empty Congregation", moment: "A bell ringing where there is no tower, and then the tower coming over the rise", feel: "awe", menace: "overt",
    story: "A hymn with nobody singing it. A bell strikes the hour and lets it ring out, the choir holds chords that keep reaching for home and never arrive, and a horn and a cello trade a slow four-step figure, each note a stone foot set down. The drums tread with it, heavy on every beat, and before each phrase closes the music stops for a breath, the way a bell hangs between one stroke and the next." },
  { id: "eyeOfTheWheel", beast: "The Stormwheel", title: "The Calm That Hunts", moment: "A ring of black cloud turning over the land, and a circle of clear sky in its middle that follows you", feel: "urgent", menace: "overt",
    story: "Rain and thunder all round, and one still place in the middle of it. The strings go round and round like the ring of cloud, and high bells ring over them, small and clear, the calm. Under it all the cello and the horn haul a long figure that keeps lurching a beat early, the way the eye heaves aside in the wind, and the timpani roll like thunder under every phrase." },
  { id: "longShadow", beast: "The Gnomon", title: "The Hand That Counts", moment: "A shadow on the ground that turns the wrong way against the sun", feel: "awe", menace: "overt",
    story: "A clock you are standing inside. A harpsichord ticks the seconds, and a horn and a dulcimer climb five steps and stop, five counts and then the bite. The choir holds a bright chord and a cello keeps pulling it down a half step, the light giving way to the dark and coming back. The drums strike once a bar, like an hour, and before each phrase ends everything falls silent for a beat, the way the shadow closes before it bites." },
  { id: "leaningGround", beast: "The Lodestar Keel", title: "The Leaning Ground", moment: "The ground tipping toward the mountain that hangs over it", feel: "awe", menace: "overt",
    story: "A mountain hangs upside down over you and the ground is no longer level. A dulcimer swings back and forth across each chord like a pendulum looking for down, the strings lean on a long line that slides a step and slides back, and a cello and a horn answer with slow falling figures. The drums land like the whole mountain coming down, and just before each phrase closes the music holds its breath, the way you do before the slope tips." },
  { id: "unreadPages", beast: "The Errata", title: "Corrections", moment: "Torn pages blowing against the wind, gathering into a hand", feel: "urgent", menace: "understated",
    story: "A book being read too fast. A harpsichord riffles like pages flicking past, and a celesta plays a little phrase, then plays it again with one note corrected, and again, never quite satisfied. Strings and a soft choir hold the chord underneath like the spine of the book. The drums are only brushes on paper, and under every chord one low note is held a moment too long, the one true page hiding somewhere in the storm." },
  { id: "starlitOutrider", beast: "Lumenlynx", title: "The Outrider's Starlight", moment: "Something white circling you too fast to follow, violet light gathering in its fur", feel: "urgent", menace: "overt",
    story: "The hunt arriving before the hunter. A harpsichord runs in quick figures that keep turning back on themselves, the way Lumenlynx darts and doubles back, and a celesta throws a handful of notes out in every direction that all land together on one, like its quills coming home. A horn calls the Questing Beast's hunt over the top. Every so often the beat lurches sideways and drops out from under you, as if it had just gone into the ground." },
  { id: "gnashingJaws", beast: "Gnashmane", title: "Teeth in the Grass", moment: "A heavy red mane rising out of the grass, a long pale snout opening", feel: "urgent", menace: "overt",
    story: "Something hungry in the tall grass. A lute snaps out short figures like jaws closing, the toms lope in threes against the beat, and a horn bellows a long falling call that a cello answers from somewhere low. The bass lurches forward in uneven strides, the floor drops out at the end of every phrase, and under it all is a low rumble, like something heavy sliding toward you on its belly." },
  { id: "edgeOfSight", beast: "The Sidelong", title: "The Edge of Your Sight", moment: "Something standing just where you are not looking", feel: "awe", menace: "understated",
    story: "Music that is always a step behind. A dulcimer picks out a figure that stops a beat too soon, and every time the tom falls a frame drum answers it a moment late, like footsteps that are not yours. A cello creeps along four notes and a celesta glints high over it, and nothing ever quite comes home. Under it a voice hums a half step wrong, and now and then a beat you were sure you heard is not there." },
  { id: "rootAndRot", beast: "The Elderthorn", title: "Root and Rot", moment: "A walking tree older than the woods, a light in its hollow heart", feel: "awe", menace: "overt",
    story: "Slow as growth: the timpani walk like roots pulling up out of the earth, the toms crack like branches, and a cello and a horn climb a patient figure the way sap climbs a trunk. A choir holds its breath over a dulcimer dripping like rain off leaves; when the fight turns, the bass groans like timber in a gale and the floor drops away under each phrase." },
  { id: "furrowAndForge", beast: "The Joka", title: "The Furrow and the Forge", moment: "A titan coming over the rise, iron spears glowing in its shoulders", feel: "awe", menace: "overt",
    story: "Two heavy footfalls and a scrape, over and over: the timpani and the toms walk like something taller than a house dragging its tail. A low horn and a cello haul a three-note figure up a half step and let it sink again, the choir holds its chord like heat shimmering over a forge, and a bright bell strikes now and then like a hammer on an anvil. Just before each phrase ends the music stops dead, a foot held in the air, and comes down." },
  { id: "farAboveTheTide", beast: "The Aeromantle", title: "Ink and Ether", moment: "The great octopus crawling up out of the unknown", feel: "awe", menace: "understated",
    story: "Something vast and many-armed, and nobody's map has it. Low strings churn in an uneven three-three-two, a cello crawls the tune up and down by half steps, and a choir and a trembling string pad open out grandly above it. A note always hides a half step above each chord, two low voices beat slowly against each other, and the long notes sag, as if the music cannot quite keep its shape." },
  { id: "farAboveTheTideSea", beast: "The Aeromantle", title: "Ink and Ether (Undertow)", moment: "The Aeromantle swimming, a shape under the water", feel: "awe", menace: "understated",
    story: "Ink and Ether gone under: the same crawling lines, deeper and wetter, cello and a darker choir trading the tune, the dulcimer slowed to a drip and every note trailing a long echo, as if heard through the water." },
  { id: "farAboveTheTideAloft", beast: "The Aeromantle", title: "Ink and Ether (Aloft)", moment: "The Aeromantle filling its mantle and lifting off like a balloon", feel: "awe", menace: "understated",
    story: "Ink and Ether in the air: the same lines, lighter and stranger, strings and choir carrying the tune, a celesta glinting, bells in place of the dulcimer and the strings trembling faster, like a great soft shape drifting overhead where it has no business being." },
  { id: "brassAndBrine", beast: "Thunderbelly and the Aeromantle", title: "Brass and Brine", moment: "The whale and the great octopus in the same sky, together or at war", feel: "awe", menace: "overt",
    story: "An airship and a sea monster filling the same sky. Every phrase is a proud dotted brass call from the March answered by a crawling half-step figure from Ink and Ether; horn and cello hand the tune back and forth while the choir and trembling strings hold them both, the harpsichord ticks and the timpani tramp. The engines rumble underneath, and now and then the whole thing drops for a beat before it lands." },
  // Encounter themes (ENCOUNTER_SONGS): a creature group's own grooves; `troupe` names it, and they have no menace tier.
  { id: "ringtailRumpus", troupe: "The lemur troupe", title: "Ringtail Rumpus", moment: "A lemur troupe bounding round the Wayfarer", feel: "urgent",
    story: "A troupe that cannot sit still. A struck marimba calls a hopping phrase up high and a dulcimer tumbles the answer back home; a horn takes the middle section. The bass jumps its octaves in quick eighths under a rattling shaker and an offbeat wood block, swung so the beat seems to skip from branch to branch. When the troupe only wants to sit with you it drops to a marimba and a soft rattle." },
  { id: "canopyScramble", troupe: "The lemur troupe", title: "Canopy Scramble", moment: "A lemur troupe chasing up and down the trees", feel: "urgent",
    story: "A scramble up the trunk and down again. A marimba runs the hook up and down in quick, nearly even steps, strings answer and a lute takes its turn, and a bass hammers eighths under a tight frame drum, a pattering bongo and a shaker." },
  { id: "figThieves", troupe: "The lemur troupe", title: "The Fig Thieves", moment: "A lemur troupe raiding a fig tree, and her", feel: "urgent",
    story: "Thieves on tiptoe. In the bright, sidelong Hijaz scale a marimba and a harpsichord sneak the tune forward in short steps with rests between, a celesta glints on its turn and a dulcimer turns underneath. A skipping bass and a wood block like a twig snapping keep the swing; in a fight a bongo joins and the thieves stop pretending." },
  { id: "deepTide", beast: "The Tyrant Mosasaur", title: "Teeth of the Deep Tide", moment: "The Tyrant Mosasaur rising from the deep", feel: "urgent", menace: "understated",
    story: "A sea predator rising under the boat. A rolling swing lifts and drops like a swell, a horn and strings call over the deep, and the dulcimer glints like light on dark water." },
];
// Which songs a place calls for, by chapter: [context, song, first chapter, last chapter, weight]. The heaviest eligible song
// is the one a place opens with; rotation (every 2-4 minutes) moves to another eligible song, never the same twice running.
export const MUSIC_SELECTION = [
  ["day", "roadOut", 1, 2, 3], ["day", "pilgrimsWay", 1, 4, 2], ["day", "moonlitTower", 1, 4, 1],
  ["day", "stormPass", 3, 4, 4], ["day", "observatory", 4, 4, 2],
  ["dusk", "moonlitTower", 1, 4, 3], ["dusk", "roadOut", 1, 2, 1], ["dusk", "stormPass", 3, 4, 2], ["dusk", "observatory", 4, 4, 2],
  ["dungeon", "underhollow", 1, 4, 3], ["dungeon", "deepbell", 1, 4, 1], ["dungeon", "gateOpens", 3, 4, 4],
  ["deep", "deepbell", 1, 4, 3], ["deep", "underhollow", 1, 4, 1], ["deep", "gateOpens", 3, 4, 1],
  ["sea", "saltwind", 1, 4, 3], ["sea", "moonlitTower", 1, 4, 1], ["sea", "observatory", 4, 4, 1],
  ["halls", "fiveHalls", 1, 4, 3], ["halls", "underhollow", 1, 2, 1], ["halls", "gateOpens", 2, 4, 2],
  ["sky", "astrolabe", 1, 4, 3], ["sky", "observatory", 2, 4, 3], ["sky", "moonlitTower", 1, 4, 1],
  // Ten more tracks (MORE_SONGS), each below its place's opener so the openers stay, spread over the places with the fewest songs.
  ["day", "lanternCross", 1, 4, 2], ["day", "thistledown", 1, 4, 2], ["dusk", "lanternCross", 1, 4, 1],
  ["dusk", "hearthsmoke", 1, 4, 2], ["dusk", "fenLights", 1, 4, 2],
  ["dungeon", "undercroft", 1, 4, 2], ["dungeon", "drownedCistern", 1, 4, 1],
  ["deep", "rootVault", 1, 4, 2], ["deep", "drownedCistern", 1, 4, 2],
  ["sea", "shoalGulls", 1, 4, 2],
  ["halls", "dustBanners", 1, 4, 2],
  ["sky", "glassMeridian", 1, 4, 2],
  // Towns (Tim, 2026-11-28): the town songs, with the two warm pieces that already told of towns and hearths. Day and dusk keep
  // Lanterns at the Market Cross as well.
  ["town", "wellSquare", 1, 4, 3], ["town", "lanternCross", 1, 4, 2], ["town", "lamplighter", 1, 4, 2], ["town", "hearthsmoke", 1, 4, 1],
];
export const MUSIC_CONTEXTS = ["day", "dusk", "dungeon", "deep", "sea", "halls", "sky", "town"];
export const songById = (id) => SONGS[id] || null;
