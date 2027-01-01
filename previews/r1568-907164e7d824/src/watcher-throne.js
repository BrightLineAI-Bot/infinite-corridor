// The Throne (Tim, 2026-12-31): the scene between the Watcher's second life and its last. When the last floor gives way (life III,
// watcher-fight.ts: the white fade, the page laid at its middle), the fight pauses and a painted scene plays over it
// (watcher-throne-scene.ts): the Wayfarer falls and lands on a floor below, stands up with her back to us, and the camera pulls back
// to find the Watcher in its humanoid form (the Swordsman, red, as life III begins) seated on a rough-hewn stone throne under a
// floating orb, watching her. They hold a moment in the settling dust; it stands, its sword arm left down, and takes one step; the
// scene ends in white, and the white clears onto the page and the fight (the fade's second half, as it always ran).
//
// Every time (Tim, 2026-12-31: "This scene will play every single time you fight the Watcher"): the cue fires once per fight, at
// the start of life III, in every Watcher fight, re-fights (the Immersion's reopened eyes) included. A tap skips it (after
// THRONE.skipAfter seconds). Nothing is saved: the cue is kept on the fight's own state (`watcherFight.throne`), which is never
// saved mid-fight (watcher-fight.ts: a reload starts the fight again at life I), so a fight begun again plays it again. A fight
// loaded on its last breath (the one state that is saved) never cues it: the breath is not the start of a life.
//
// Pure rules: no DOM, no save change.
const f = Object.freeze;
export const THRONE = f({
  version: 1,
  skipAfter: .4, // seconds before a tap may skip it
  life: 3, // the life it opens
});

// The cue, read once a frame after the Watcher's tick (game.ts): true exactly once per fight, on the first tick of its last life
// with the page laid (the floor has given way), never on its last breath. Marks the fight so it is asked once.
export function throneCue(e) {
  const F = e && e.watcherBoss && !e.dead ? e.watcherFight : null;
  if (!F || typeof F !== "object" || F.breath || F.throne) return false;
  if (!(Number(F.life) >= THRONE.life) || !F.page) return false;
  F.throne = true; return true;
}
