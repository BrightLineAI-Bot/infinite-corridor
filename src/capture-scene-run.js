// Capture scenes, the player (rules: capture-scenes.ts; paintings: capture-scene-art.ts). main.ts makes one runner and calls
// frame(now) from its frame loop: twice a second it sweeps the save for moments that have come (capture-scenes.ts
// sweepCaptureScenes), and once a scene is queued and play has been calm for CAPTURE_SCENE.delay seconds it plays it full-screen over
// the paused game (the Scene Theatre's overlay and its pixel player). A tap after a moment skips it; either way it is marked seen and
// the game resumes. Sent to the background, it stops and stays queued, to play again whole. Reduced Motion or Safe Mode: the calm
// sequence, drawn one still a shot. The player runs on its own animation frames and stops with the scene: nothing outlives it.
import { CAPTURE_SCENE, CAPTURE_SCENES, sweepCaptureScenes, nextCaptureScene, finishCaptureScene, captureFelling, SCENE_PACE, CAPTURE_RECALL, capturePlaceSeen, nextPacedScene, captureRecalled, capturePacePlayed } from "./capture-scenes.js?v=r1566-f859519555ee";
import { captureSequence, prepareCaptureSequence } from "./capture-scene-art.js?v=r1566-f859519555ee";
import { createScenePlayer } from "./pixel-scene.js?v=r1566-f859519555ee";
import { fitCanvas } from "./pixel-story.js?v=r1566-f859519555ee";

// `prepMs`: how long a frame may spend painting the next scene while play is calm (painted scenes build in steps).
// `buildOver`: s the wait may run on past its end while the scene is still painting, a slice a frame (so a slow phone never stalls
// on one long finish); past it, what is left is finished at once (a bound, so it never hangs).
export const CAPTURE_RUN = Object.freeze({ id: "captureScene", skipAfter: 400, hint: "Tap to skip", prepMs: 5, buildOver: 1.5 });
// The build budget (Tim, 2026-12-31: "all scenes have to fit within that budget. No stuttering, no lag"; docs/art-bible.md's build
// checklist): a scene's whole build fits in the slices the calm wait gives it, CAPTURE_SCENE.delay s at `fps` frames a second,
// CAPTURE_RUN.prepMs a frame (420 ms on the reference machine). Held without timing anything: the painter counts its work by kind
// (capture-scene-paint.ts PAINT_WORK) and `msPer1k` (ms per thousand units, fitted on the reference machine against all 49 scenes,
// 2026-12-31) turns it into milliseconds; `margin` keeps the estimate's error inside the budget.
export const CAPTURE_BUILD = Object.freeze({ fps: 60, margin: .95, msPer1k: Object.freeze({ body: .19, sculpt: .09, raster: .02, mem: .005, rock: .17, band: .63, planks: .14, ashlar: .16, warm: .06, post: .22 }) });
export const captureBuildBudgetMs = () => CAPTURE_SCENE.delay * CAPTURE_BUILD.fps * CAPTURE_RUN.prepMs;
export const captureBuildMs = (by) => Object.entries(by || {}).reduce((s, [k, n]) => s + (CAPTURE_BUILD.msPer1k[k] ?? .2) * n / 1000, 0);

// deps: { save: () => the save, ready: () => true when play is calm (nothing else on screen, alive, unpaused), reduced: () => Reduced
// Motion or Safe Mode, pause(), resume(), persist(), doc? (the document), reopen?(id) (a felling's scene has ended: open the viewport
// again), place?() ({ dungeon: id } or { section: "rx,ry" }: where the Wayfarer is; with it scenes are paced, capture-scenes.ts
// SCENE_PACE), foesNear?(r) (a hostile within r tiles, or a fight on: not a calm moment), recall?(notice) (a held-back scene is about
// to play away from its moment: show the MEMORY RECALLED banner), prepare?(id, { calm }) (the stepped build: capture-scene-art.ts
// prepareCaptureSequence) }.
export function createCaptureSceneRunner(deps) {
  const doc = deps.doc || globalThis.document;
  let sweepAt = 0, calmSince = -1, run = null, prep = null, recalled = null, recalledAt = -1e9;
  function end(done) {
    const r = run; if (!r) return; run = null; calmSince = -1;
    doc.removeEventListener("visibilitychange", r.onHide); r.player?.stop(); r.root.remove();
    if (r.replay) { r.replay(); return; } // a replay from the Bestiary writes nothing
    if (done) { finishCaptureScene(deps.save(), r.id); if (r.place) capturePacePlayed(deps.save(), r.id, r.place); }
    deps.persist(); deps.resume();
    if (done && captureFelling(r.id)) deps.reopen?.(r.id); // back to the game with the viewport opening (not after a catch, forge or hatch)
  }
  function start(id, replay = null, place = null) {
    const calm = !!deps.reduced(), seq = captureSequence(id, { calm }), R = CAPTURE_SCENES[id];
    if (!seq || !R) { if (!replay) finishCaptureScene(deps.save(), id); return false; }
    if (!replay) deps.pause();
    const root = doc.createElement("section"), canvas = doc.createElement("canvas"), hint = doc.createElement("p");
    root.className = "glimpse"; root.id = CAPTURE_RUN.id; root.setAttribute("aria-label", R.title);
    canvas.setAttribute("role", "img"); canvas.setAttribute("aria-label", `${R.title}: ${R.line}`); canvas.style.imageRendering = "pixelated";
    hint.className = "glimpse-hint shown"; hint.textContent = CAPTURE_RUN.hint; root.append(canvas, hint); doc.body.append(root); fitCanvas(canvas);
    const onHide = () => { if (doc.hidden) end(false); };
    run = { id, root, player: null, started: performance.now(), onHide, replay, place };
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
      const place = deps.place ? deps.place() : null; // with a place, scenes are paced (capture-scenes.ts SCENE_PACE)
      if (now >= sweepAt) { sweepAt = now + CAPTURE_SCENE.sweepEvery * 1000; if ((place && capturePlaceSeen(save, place)) | sweepCaptureScenes(save) > 0) deps.persist(); }
      const id = place ? nextPacedScene(save, place) : nextCaptureScene(save);
      if (!id || !deps.ready() || deps.foesNear?.(SCENE_PACE.calmRadius)) { calmSince = -1; if (now - recalledAt > 6000) recalled = null; return false; } // (a banner shown, then calm broken: shown again next time, not at once)
      if (calmSince < 0) calmSince = now;
      // a held-back scene playing away from its moment: MEMORY RECALLED first (the game's banner, white), held while it builds
      const recall = !!place && captureRecalled(save, id);
      if (recall && recalled !== id) { recalled = id; recalledAt = now; deps.recall?.({ title: CAPTURE_RECALL.title, detail: CAPTURE_SCENES[id].title, kind: CAPTURE_RECALL.kind }); }
      // paint the scene a few milliseconds a frame while waiting, so starting it never stalls
      const calm = !!deps.reduced(); if (!prep || prep.id !== id || prep.calm !== calm) prep = { id, calm, job: (deps.prepare || prepareCaptureSequence)(id, { calm }), done: false };
      const wait = Math.max(CAPTURE_SCENE.delay, recall ? SCENE_PACE.recallHold : 0) * 1000, due = now - calmSince >= wait;
      // (stepped a slice a frame while waiting; a wait that ends before the scene is built runs on, still a slice a frame, for at
      // most `buildOver`; only past that is what is left finished at once)
      if (!prep.done) prep.done = prep.job.step(now - calmSince >= wait + CAPTURE_RUN.buildOver * 1000 ? Infinity : CAPTURE_RUN.prepMs);
      if (!due || !prep.done) return false;
      prep = null; recalled = null; return start(id, null, place);
    },
  };
}
