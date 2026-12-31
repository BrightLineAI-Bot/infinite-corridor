// Capture scenes, the player (rules: capture-scenes.ts; paintings: capture-scene-art.ts). main.ts makes one runner and calls
// frame(now) from its frame loop: twice a second it sweeps the save for moments that have come (capture-scenes.ts
// sweepCaptureScenes), and once a scene is queued and play has been calm for CAPTURE_SCENE.delay seconds it plays it full-screen over
// the paused game (the Scene Theatre's overlay and its pixel player). A tap after a moment skips it; either way it is marked seen and
// the game resumes. Sent to the background, it stops and stays queued, to play again whole. Reduced Motion or Safe Mode: the calm
// sequence, drawn one still a shot. The player runs on its own animation frames and stops with the scene: nothing outlives it.
import { CAPTURE_SCENE, CAPTURE_SCENES, sweepCaptureScenes, nextCaptureScene, finishCaptureScene } from "./capture-scenes.ts";
import { captureSequence } from "./capture-scene-art.ts";
import { createScenePlayer } from "./pixel-scene.ts";
import { fitCanvas } from "./pixel-story.ts";

export const CAPTURE_RUN = Object.freeze({ id: "captureScene", skipAfter: 400, hint: "Tap to skip" });

// deps: { save: () => the save, ready: () => true when play is calm (nothing else on screen, alive, unpaused), reduced: () => Reduced
// Motion or Safe Mode, pause(), resume(), persist(), doc? (the document) }.
export function createCaptureSceneRunner(deps) {
  const doc = deps.doc || globalThis.document;
  let sweepAt = 0, calmSince = -1, run = null;
  function end(done) {
    const r = run; if (!r) return; run = null; calmSince = -1;
    doc.removeEventListener("visibilitychange", r.onHide); r.player?.stop(); r.root.remove();
    if (r.replay) { r.replay(); return; } // a replay from the Bestiary writes nothing
    if (done) finishCaptureScene(deps.save(), r.id);
    deps.persist(); deps.resume();
  }
  function start(id, replay = null) {
    const calm = !!deps.reduced(), seq = captureSequence(id, { calm }), R = CAPTURE_SCENES[id];
    if (!seq || !R) { if (!replay) finishCaptureScene(deps.save(), id); return false; }
    if (!replay) deps.pause();
    const root = doc.createElement("section"), canvas = doc.createElement("canvas"), hint = doc.createElement("p");
    root.className = "glimpse"; root.id = CAPTURE_RUN.id; root.setAttribute("aria-label", R.title);
    canvas.setAttribute("role", "img"); canvas.setAttribute("aria-label", `${R.title}: ${R.line}`); canvas.style.imageRendering = "pixelated";
    hint.className = "glimpse-hint shown"; hint.textContent = CAPTURE_RUN.hint; root.append(canvas, hint); doc.body.append(root); fitCanvas(canvas);
    const onHide = () => { if (doc.hidden) end(false); };
    run = { id, root, player: null, started: performance.now(), onHide, replay };
    doc.addEventListener("visibilitychange", onHide);
    run.player = createScenePlayer(canvas, seq, { reducedMotion: calm, onEnd: () => end(true) });
    root.onclick = () => { if (run && performance.now() - run.started > CAPTURE_RUN.skipAfter) end(true); };
    return true;
  }
  return {
    get running() { return !!run; },
    get playing() { return run?.id || null; },
    root: () => run?.root || null,
    skip() { if (run) end(true); },
    // Play a scene already seen again (the Bestiary): over whatever is paused, writing nothing; `onEnd` when it ends, is skipped or
    // goes to the background. False when it cannot (unknown, unseen, or a scene already on screen).
    replay(id, onEnd = () => {}) { const save = deps.save(); if (run || !CAPTURE_SCENES[id] || !save?.captureScenes?.seen?.includes(id)) return false; return start(id, onEnd); },
    stop() { if (run) end(false); },
    // Once a frame while the game runs. True while a scene is on screen (the caller then does nothing else).
    frame(now) {
      if (run) return true;
      const save = deps.save(); if (!save) return false;
      if (now >= sweepAt) { sweepAt = now + CAPTURE_SCENE.sweepEvery * 1000; if (sweepCaptureScenes(save) > 0) deps.persist(); }
      const id = nextCaptureScene(save);
      if (!id || !deps.ready()) { calmSince = -1; return false; }
      if (calmSince < 0) calmSince = now;
      if (now - calmSince < CAPTURE_SCENE.delay * 1000) return false;
      return start(id);
    },
  };
}
