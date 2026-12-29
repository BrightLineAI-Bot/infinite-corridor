// Story scenes, the pixel Glimpse and the Scene Theatre (2026-12-08, Tim: "Yes, let's put it in the game. I'm going to
// want to be able to dictate scenes to you"). The pixel engine (pixel-scene.ts) is the renderer; scenes.ts stays the
// story: its plans (scenePlaybackPlan: shots, durations, cameras, effects, choreography, reduced motion and quality)
// become pixel sequences here, shot for shot, so the existing runtime in main.ts keeps its timing, its resume at
// `pending.shot`, its replay and its commit. A shot draws in pixels when it names a `scene` (pixel-scenes.ts
// GAME_STORY_SCENES); the `panel` stays as the painted fallback.
//
// Effects: "embers", "fog" and "signal" are drawn as overlay layers when the plan allows two or more layers (medium and
// high quality); "fade" on the last shot is the closing fade every story scene has. STORY_EFFECTS_UNDRAWN lists the
// effects that draw nothing in pixels yet. Pure data and functions; DOM only when a player is created.
import { SCENE_DEFINITIONS, sceneDefinition } from "./scenes.ts";
import { createBeholdState, drawBehold, BEHOLD } from "./trio-behold.ts";
import { createScenePlayer, sequenceStats } from "./pixel-scene.ts";
import { PIXEL_SCENES, PIXEL_SEQUENCES, GAME_STORY_SCENES, storyScene } from "./pixel-scenes.ts";

export const STORY_VIEW = { w: 180, h: 320 };
const R = Math.round;
// Overlay layers for a scenes.ts effect, laid over the shot's painting. Colours are compose palette roles every time
// of day has.
export const STORY_EFFECTS = {
  embers: (sc) => [{ kind: "particles", area: [0, R(sc.h * .42), sc.w, R(sc.h * .55)], count: 26, drift: [10, -R(sc.h * .22)], wobble: 3, bob: 1, ramp: ["am2", "am3", "am4"], cycles: 2, spread: 2, seed: 7101 }],
  fog: (sc) => [{ kind: "mist", area: [-R(sc.w * .2), R(sc.h * .62), R(sc.w * 1.4), R(sc.h * .3)], count: 12, puffs: 5, r: [R(sc.w * .08), R(sc.w * .15)], drift: [R(sc.w * .2), -3], tint: "fa3", amounts: [.16, .32, .48],
    into: Object.keys(sc.palette).filter((k) => /^(fa|md|st|fo|nr|ink|sky|cl|pa)/.test(k)), alpha: .75, gain: 1, seed: 7102 }],
  signal: (sc) => [{ kind: "particles", area: [-R(sc.w * .2), R(sc.h * .16), R(sc.w * .3), 6], count: 16, drift: [R(sc.w * 1.5), -R(sc.h * .03)], wobble: 1, ramp: ["am3", "am4"], cycles: 1, spread: 1, seed: 7103 }],
};
export const STORY_EFFECTS_UNDRAWN = ["distortion", "apparition", "roots", "aperture"];

// A scenes.ts plan for a definition without a save: the full-quality first variant, for the Theatre and tests.
export function demoPlan(id, layers = 3, variant = 0) {
  const def = SCENE_DEFINITIONS[id]; if (!def) return null;
  return { ...def, variant, layers, replay: true, startShot: 0, shots: def.shots.map((s) => ({ ...s, choreography: (s.choreography || []).slice(0, 4).map((c) => ({ ...c })) })) };
}
// Does every shot of this plan name a pixel scene?
export function hasPixelStory(plan) { return !!plan && Array.isArray(plan.shots) && plan.shots.length > 0 && plan.shots.every((s) => !!GAME_STORY_SCENES[s.scene]); }

const OVERLAID = new Map();
function sceneFor(name, variant, effect, layers) {
  const base = storyScene(name, variant); if (!base) return null;
  if (!(layers >= 2) || !STORY_EFFECTS[effect]) return base;
  const key = `${base.id}:${effect}`; let sc = OVERLAID.get(key);
  if (!sc) { sc = { ...base, id: key, layers: [...base.layers, ...STORY_EFFECTS[effect](base)] }; OVERLAID.set(key, sc); }
  return sc;
}
const SEQ_CACHE = new Map();
// A scenes.ts plan -> a pixel sequence (cached by everything that shapes it). Shots keep the plan's durations, so the
// sequence's shot starts line up with main.ts's shot clock. The title shows over the first shot; each shot's caption at
// the foot; shots of one painting continue its clock and cut, others fade; every story ends in a short fade.
export function storySequence(plan) {
  if (!hasPixelStory(plan)) return null;
  const key = JSON.stringify([plan.id, plan.variant, plan.layers, plan.shots.map((s) => [s.scene, s.duration, s.camera, s.effect, s.caption, s.choreography])]);
  let seq = SEQ_CACHE.get(key); if (seq) return seq;
  const scenes = {}; let clock = 0, prev = null;
  const shots = plan.shots.map((s, i) => {
    const sc = sceneFor(s.scene, plan.variant, s.effect, plan.layers), name = sc.id; scenes[name] = sc;
    const same = prev === s.scene; if (!same) clock = 0;
    const captions = [];
    if (i === 0 && plan.title) captions.push({ text: plan.title, at: [150, Math.min(s.duration - 200, 2600)], y: 12, band: .7 });
    if (s.caption) captions.push({ text: s.caption, at: [i === 0 ? 500 : 200, s.duration - 120] });
    const choreography = (s.choreography || []).map((c) => (c.at || !["enter-left", "enter-right", "exit-left", "exit-right", "approach", "walk", "step-out", "kneel"].includes(c.cue) ? c : { ...c, at: [0, R(s.duration * .85)] }));
    const shot = { scene: name, duration: s.duration, camera: s.camera || "still", captions, choreography, sceneAt: clock, key: R(s.duration * .6),
      transition: i === 0 ? { kind: "fade", duration: 900 } : same ? "cut" : { kind: "fade", duration: 700 } };
    clock += s.duration; prev = s.scene; return shot;
  });
  seq = { id: `story:${plan.id}:${plan.variant}:${plan.layers}`, title: plan.title, ...STORY_VIEW, snap: "ground", scenes, caption: { color: "pa3", shadow: "ink", band: .55 }, end: { kind: "fade", duration: 700 }, shots };
  if (SEQ_CACHE.size > 24) SEQ_CACHE.clear();
  SEQ_CACHE.set(key, seq); return seq;
}
// Where shot `shot` starts in the sequence (seconds).
export function storyShotStart(seq, shot) { const s = sequenceStats(seq).shots; return s[Math.max(0, Math.min(s.length - 1, shot | 0))].start; }

// Size a canvas to its box in device pixels (at most 2x) so the player can pick a whole-number scale.
export function fitCanvas(canvas) {
  const dpr = Math.min(2, globalThis.devicePixelRatio || 1), w = Math.max(1, R((canvas.clientWidth || globalThis.innerWidth || 360) * dpr)), h = Math.max(1, R((canvas.clientHeight || globalThis.innerHeight || 640) * dpr));
  if (canvas.width !== w) canvas.width = w; if (canvas.height !== h) canvas.height = h;
  return canvas;
}

// A story painter driven by the caller's clock (main.ts tickScene): draw(t) paints sequence time t, throttled to the
// engine's 15 steps a second (under reduced motion, once a shot). No timers of its own, so nothing outlives it.
export function createStoryPainter(canvas, seq, { reducedMotion = false } = {}) {
  fitCanvas(canvas);
  const player = createScenePlayer(canvas, seq, { manual: true, reducedMotion }), starts = sequenceStats(seq).shots.map((s) => s.start);
  let last = null;
  return {
    seq,
    shotStart: (i) => starts[Math.max(0, Math.min(starts.length - 1, i | 0))],
    draw(t) {
      let i = 0; while (i < starts.length - 1 && t >= starts[i + 1]) i++;
      const step = reducedMotion ? `k${i}` : Math.floor(t * 15);
      if (step === last) return false; last = step; player.renderAt(reducedMotion ? starts[i] : step / 15); return true;
    },
    refit() { fitCanvas(canvas); last = null; },
    stop() { player.stop(); last = null; },
  };
}

// Drawn stories (2026-12-29; scenes.ts DRAWN_SCENE_DEFINITIONS): painted by code at the canvas's own resolution, not in
// pixels, on the same clock and with the same interface as createStoryPainter, so main.ts's runtime (shot clock, pause,
// background, resume at pending.shot, skip, replay) plays them unchanged. `create` builds a scene's state once per
// painter; `draw(ctx, t, w, h, state, { reducedMotion })` paints scene second t; `fps` / `reducedFps` throttle it.
export const DRAWN_STORIES = { behold: { create: createBeholdState, draw: drawBehold, fps: BEHOLD.fps, reducedFps: BEHOLD.reducedFps } };
export function hasDrawnStory(plan) { return !!plan && Object.hasOwn(DRAWN_STORIES, plan.drawn || "") && Array.isArray(plan.shots) && plan.shots.length > 0; }
export function createDrawnPainter(canvas, plan, { reducedMotion = false } = {}) {
  const D = DRAWN_STORIES[plan.drawn], starts = []; let s = 0; for (const q of plan.shots) { starts.push(s); s += q.duration / 1000; }
  fitCanvas(canvas);
  const ctx = canvas.getContext("2d"), state = D.create(), fps = reducedMotion ? D.reducedFps : D.fps; let last = null;
  return {
    seq: null, total: s,
    shotStart: (i) => starts[Math.max(0, Math.min(starts.length - 1, i | 0))],
    draw(t) { const step = Math.floor(Math.max(0, Math.min(s, t)) * fps); if (step === last) return false; last = step; D.draw(ctx, step / fps, canvas.width, canvas.height, state, { reducedMotion }); return true; },
    refit() { fitCanvas(canvas); last = null; },
    stop() { last = null; },
  };
}

// A Glimpse drawn by the engine (glimpses.ts `pixel`: the PIXEL_SEQUENCES id). Plays once, then onEnd. Returns { stop }.
export function startPixelGlimpse(canvas, seqId, { reduceMotion = false, onEnd = () => {}, frame } = {}) {
  const seq = PIXEL_SEQUENCES[seqId]; if (!seq) { onEnd(); return { stop() {} }; }
  fitCanvas(canvas);
  return createScenePlayer(canvas, seq, { reducedMotion: reduceMotion, onEnd, raf: frame });
}

// The Scene Theatre's list: every pixel sequence, every game story scene as a sequence, and every scene. Entries are
// { key, kind: "sequence" | "story" | "scene", id, title }.
export function theatreEntries() {
  return [
    ...Object.entries(PIXEL_SEQUENCES).map(([id, q]) => ({ key: `sequence:${id}`, kind: "sequence", id, title: q.title || id })),
    ...Object.values(SCENE_DEFINITIONS).filter((d) => hasPixelStory(demoPlan(d.id))).map((d) => ({ key: `story:${d.id}`, kind: "story", id: d.id, title: d.title })),
    ...Object.entries(PIXEL_SCENES).map(([id, sc]) => ({ key: `scene:${id}`, kind: "scene", id, title: sc.title || id })),
  ];
}
// Menus phase 2 (Tim, 2026-12-17; the menu audit: the Theatre showed every Watcher scene, seen or not, as "The Lid" four times):
// a story's menu title, unique: a title several scene definitions share takes the way the player took, the last word of its id
// ("watcher-lid-crypt": "The Lid · the crypt"). Pure; read by the Theatre and the Journal's replay lists.
const SHARED_TITLES = new Map(); for (const d of Object.values(SCENE_DEFINITIONS)) SHARED_TITLES.set(d.title, (SHARED_TITLES.get(d.title) || 0) + 1);
export function storyMenuTitle(id) {
  const d = sceneDefinition(id); if (!d) return String(id || "");
  return SHARED_TITLES.get(d.title) > 1 ? `${d.title} · the ${String(d.id).split("-").pop()}` : d.title;
}
// The Theatre's list for a journey: only what the player has witnessed, so nothing unseen is spoiled. `witnessed.stories`: story
// scene ids witnessed (scenes.ts replayableScenes); `witnessed.sequences`: pixel sequences seen in play (a Glimpse sighted, by
// its `pixel` id). The paintings a story is made of are not listed apart from it.
export function witnessedTheatreEntries(witnessed = {}) {
  const stories = new Set(witnessed.stories || []), seqs = new Set(witnessed.sequences || []);
  return theatreEntries().filter((e) => (e.kind === "story" ? stories.has(e.id) : e.kind === "sequence" ? seqs.has(e.id) : false)).map((e) => (e.kind === "story" ? { ...e, title: storyMenuTitle(e.id) } : e));
}
// What an entry plays: a sequence (played once) or a scene (looped).
export function theatreSubject(entry) {
  if (!entry) return null;
  if (entry.kind === "sequence") return PIXEL_SEQUENCES[entry.id] || null;
  if (entry.kind === "story") return storySequence(demoPlan(entry.id));
  return PIXEL_SCENES[entry.id] || null;
}
// Play an entry on a canvas. Tapping calls skip(): a sequence moves to its next shot and ends after the last; a scene
// ends. onEnd runs once. Returns { stop, skip }.
export function playTheatreEntry(canvas, entry, { reduceMotion = false, onEnd = () => {} } = {}) {
  const subject = theatreSubject(entry); let done = false;
  const end = () => { if (done) return; done = true; player.stop(); onEnd(); };
  if (!subject) { done = true; onEnd(); return { stop() {}, skip() {} }; }
  fitCanvas(canvas);
  const player = createScenePlayer(canvas, subject, { reducedMotion: reduceMotion, onEnd: end });
  const starts = subject.shots ? sequenceStats(subject).shots.map((s) => s.start) : null;
  return {
    stop() { done = true; player.stop(); },
    skip() { if (!starts) return end(); const t = player.time, next = starts.find((s) => s > t + .05); if (next == null) end(); else player.seek(next); },
  };
}
