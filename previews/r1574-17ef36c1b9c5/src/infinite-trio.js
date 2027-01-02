// The Infinite Trio (2026-12-29, Tim). Small floating crystals, cut like the Psychic Crystal but no longer than a forearm,
// drift over the overworld the way the Elder Wanderers walk it (travelers.ts addTrioCrystal / tickTrio, beside the
// Elders). Each belongs to one of three texts (trio-texts.ts) and has that text's colour: amber for the Universal
// Library, green for Flatland, violet for Pascal's two infinities, each crystal a little off its text's hue. Spoken to,
// one recites the next passage of its text, one a meeting, in order. When every passage of all three has been heard the
// save records it once (`complete`), the Journal and the Tome keep it, and the game's hook `infiniteTrioComplete` is
// called exactly once (`granted`; game.ts settleInfiniteTrio).
//
// Ground: a crystal drifts only in a section whose Atlas record carries `trioVersion` (written for ground first seen
// from this release on; game.ts loadArea), so no section explored before it changes. Whether a section holds one is a
// roll of the seed, the section and the version alone; only which text it speaks leans toward one not yet finished.
//
// Save (additive at schema 14): save.infiniteTrio = { v: 1, heard: { library, flatland, pascal }, complete?, granted? },
// written only once a passage is heard; ensureInfiniteTrio (types.ts freshSave and migrateSave) cleans it, unknown fields
// kept. No DOM here; drawTrioCrystal draws on a canvas context it is given.
import { hashSeed } from "./random.js?v=r1574-17ef36c1b9c5";
import { TRIO_WORKS } from "./trio-texts.js?v=r1574-17ef36c1b9c5";
import { noteCompletionOf } from "./lore.js?v=r1574-17ef36c1b9c5";
import { queueOrWaitScene, sceneDefinition } from "./scenes.js?v=r1574-17ef36c1b9c5";

export { TRIO_WORKS };
export const TRIO_KIND = "trioCrystal";
// Balance and look: how often a crystal drifts in a new section (on a road or off one), how far from the Refuge they
// begin, how fast they drift (times the travellers' pace), and how they look.
export const INFINITE_TRIO = Object.freeze({
  version: 1,
  chance: Object.freeze({ trail: .09, wild: .06 }),
  minDepth: 3,
  speed: .35,
  pauseRadius: 2.4,
  hover: .95, bob: .05, spin: .7, // tiles above the ground; bob height; turns a second (none with reduced motion)
  H: .3, W: .095, // half the long crystal's height and its width, in tiles (the Psychic Crystal's are .55 and .17)
  hueJitter: 12, lightJitter: .05,
  looks: Object.freeze({
    library: Object.freeze({ hue: 38, sat: .72, name: "An amber crystal" }),
    flatland: Object.freeze({ hue: 150, sat: .55, name: "A green crystal" }),
    pascal: Object.freeze({ hue: 268, sat: .55, name: "A violet crystal" }),
  }),
});
export const TRIO_TITLE = "The Infinite Trio";
export const TRIO_TEXT = Object.freeze({
  arrive: "A small crystal drifts above the ground here, turning slowly.",
  lore: "A crystal no longer than a forearm, hanging in the air at head height. It turns slowly, and stops turning when you come near.",
  quiet: "The crystal turns once and is still. It has said what it had to say, for now.",
  spent: "The crystal hums, very low, a passage you have already heard to its end.",
  heard: "A passage is kept (Reciter's Tome).",
  ends: Object.freeze({
    library: "The amber crystal has said the Universal Library to its end: every book that could be written, and no way to find one.",
    flatland: "The green crystal has said Flatland to its end: a square who was shown one way more, and could not make anyone believe him.",
    pascal: "The violet crystal has said Pascal's fragments to their end: the two infinities, and a thinking reed between them.",
  }),
  // Omnividence (scenes.ts "trio-behold", drawn in pixels): the passage a crystal plays as a scene rather than says, and what is said instead.
  scene: Object.freeze({ work: "flatland", index: 7, id: "trio-behold", line: "The green crystal brightens until there is nothing to see but lines." }),
  complete: "All three crystals have been heard to the end. For a moment after the last word the air keeps their colours, amber, green and violet, one behind another, like pages held up to a lamp.",
});
const WORK = Object.fromEntries(TRIO_WORKS.map((w) => [w.id, w]));
export const TRIO_WORK_IDS = Object.freeze(TRIO_WORKS.map((w) => w.id));

// ------------------------------------------------------------------ save
export function ensureInfiniteTrio(s) {
  if (!s || typeof s !== "object" || s.infiniteTrio === undefined) return s;
  const r = s.infiniteTrio && typeof s.infiniteTrio === "object" && !Array.isArray(s.infiniteTrio) ? s.infiniteTrio : {}, heard = {};
  const src = r.heard && typeof r.heard === "object" ? r.heard : {};
  for (const [id, n] of Object.entries(src)) { if (!WORK[id]) { heard[id] = n; continue; } const k = Math.floor(Number(n)); if (Number.isFinite(k) && k > 0) heard[id] = Math.min(WORK[id].passages.length, k); } // a text a later release adds is kept as it was
  const out = { ...r, v: 1, heard };
  if (r.complete === true) out.complete = true; else delete out.complete;
  if (r.granted === true && out.complete) out.granted = true; else delete out.granted;
  s.infiniteTrio = out;
  return s;
}
function trioState(s) { if (!s.infiniteTrio) s.infiniteTrio = { v: 1, heard: {} }; ensureInfiniteTrio(s); return s.infiniteTrio; }
export function trioHeard(save, id) { const n = save?.infiniteTrio?.heard?.[id]; return Number.isInteger(n) && n > 0 ? Math.min(WORK[id]?.passages.length || 0, n) : 0; }
export function trioProgress(save) {
  const works = TRIO_WORKS.map((w) => { const heard = trioHeard(save, w.id); return { id: w.id, title: w.title, author: w.author, heard, total: w.passages.length, done: heard >= w.passages.length }; });
  const heard = works.reduce((a, w) => a + w.heard, 0), total = works.reduce((a, w) => a + w.total, 0);
  return { works, heard, total, done: heard >= total, complete: save?.infiniteTrio?.complete === true, granted: save?.infiniteTrio?.granted === true };
}
// The hook is owed once: every passage heard, and the hook not yet called.
export function trioRewardDue(save) { return save?.infiniteTrio?.complete === true && save.infiniteTrio.granted !== true; }
export function markTrioGranted(save) { if (trioRewardDue(save)) { save.infiniteTrio.granted = true; return true; } return false; }

// ------------------------------------------------------------------ where they drift
// Does a crystal drift in this section, and which text does it keep? `version` is the section's pinned trioVersion
// (none: never). Presence is the seed, the section and the version alone; the text leans to one still unfinished.
export function trioPlan(seed, rx, ry, version, save = null, onTrail = false) {
  if (!(version >= 1) || Math.abs(rx) + Math.abs(ry) < INFINITE_TRIO.minDepth) return null;
  const h = hashSeed(`${seed}:trio:v${version}:${rx}:${ry}`), chance = onTrail ? INFINITE_TRIO.chance.trail : INFINITE_TRIO.chance.wild;
  if ((h % 10000) / 10000 >= chance) return null;
  const first = hashSeed(`${h}:work`) % TRIO_WORK_IDS.length;
  let work = TRIO_WORK_IDS[first];
  for (let k = 0; k < TRIO_WORK_IDS.length; k++) { const id = TRIO_WORK_IDS[(first + k) % TRIO_WORK_IDS.length]; if (trioHeard(save, id) < WORK[id].passages.length) { work = id; break; } }
  const L = INFINITE_TRIO.looks[work], j = hashSeed(`${h}:look`);
  return { work, seed: h, hue: (L.hue + ((j % 1000) / 1000 * 2 - 1) * INFINITE_TRIO.hueJitter + 360) % 360, light: (((j >>> 10) % 1000) / 1000 * 2 - 1) * INFINITE_TRIO.lightJitter };
}
export function trioCrystalObject(plan, id, at) {
  return { id, kind: TRIO_KIND, work: plan.work, name: INFINITE_TRIO.looks[plan.work].name, role: "", lore: TRIO_TEXT.lore, hue: plan.hue, light: plan.light,
    x: at.x, y: at.y, state: "drifting", actions: ["speak"], facing: "down", phase: (plan.seed % 1000) / 1000, spoke: false };
}

// ------------------------------------------------------------------ what they say
// A crystal recites its text's next passage, once a meeting. Returns { ok, message, first, work, index, workDone,
// completed, journal: [{ id, text }] } (game.ts writes the journal and calls the hook).
export function hearTrioCrystal(save, o) {
  const W = WORK[o?.work];
  if (!W) return { ok: true, message: TRIO_TEXT.quiet, first: false, journal: [] };
  if (o.spoke) return { ok: true, message: TRIO_TEXT.quiet, first: false, work: W.id, journal: [] };
  const st = trioState(save), at = trioHeard(save, W.id);
  if (at >= W.passages.length) { o.spoke = true; return { ok: true, message: TRIO_TEXT.spent, first: false, work: W.id, journal: [] }; }
  o.spoke = true; st.heard[W.id] = at + 1;
  const workDone = at + 1 >= W.passages.length, journal = [], all = trioProgress(save).done, completed = all && st.complete !== true;
  if (workDone) journal.push({ id: `trio:${W.id}:end`, text: TRIO_TEXT.ends[W.id] });
  if (completed) { st.complete = true; noteCompletionOf("trio"); journal.push({ id: "trio:complete", text: TRIO_TEXT.complete }); }
  const tail = completed ? ` ${TRIO_TEXT.complete}` : workDone ? ` ${TRIO_TEXT.ends[W.id]}` : at === 0 ? ` ${TRIO_TEXT.heard}` : "";
  // One passage is played as a scene in place of its words (they are kept in the Tome all the same); queued once, the first
  // time it is heard, and never again (scenes.ts: a witnessed scene is not queued; it replays from the Tome).
  const SC = TRIO_TEXT.scene, scene = W.id === SC.work && at === SC.index && queueOrWaitScene(save, SC.id, "trio") ? SC.id : null;
  if (scene) return { ok: true, message: `${SC.line} ${TRIO_TEXT.heard}${tail}`, first: true, work: W.id, index: at, workDone, completed, journal, scene };
  return { ok: true, message: `${o.name}: “${W.passages[at]}”${tail}`, first: true, work: W.id, index: at, workDone, completed, journal };
}
// The Tome's section: each text begun, its passages heard so far in order, and an end line once it is whole.
export function trioTomeBook(save) {
  const p = trioProgress(save); if (!p.heard) return null;
  return { title: TRIO_TITLE, note: `${p.heard} of ${p.total} passages${p.done ? " · Mastered" : ""}`, done: p.done, ending: p.done ? TRIO_TEXT.complete : null,
    works: p.works.filter((w) => w.heard).map((w) => ({ ...w, heading: `${w.title}, ${w.author} (${w.heard} of ${w.total})`, lines: WORK[w.id].passages.slice(0, w.heard), ending: w.done ? TRIO_TEXT.ends[w.id] : null,
      scene: w.id === TRIO_TEXT.scene.work && w.heard > TRIO_TEXT.scene.index ? { id: TRIO_TEXT.scene.id, title: sceneDefinition(TRIO_TEXT.scene.id).title } : null })) };
}

// ------------------------------------------------------------------ how they look
function hsl(h, s, l) { h = ((h % 360) + 360) % 360 / 360; l = Math.max(0, Math.min(1, l)); const a = s * Math.min(l, 1 - l), f = (n) => { const k = (n + h * 12) % 12; return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))); }; return (f(0) << 16) | (f(8) << 8) | f(4); }
const hex = (c) => "#" + c.toString(16).padStart(6, "0");
// The model's authored tones (close-view-models.ts trioCrystal); each crystal maps them to its own.
export const TRIO_MODEL_TONES = Object.freeze({ lit: 0xd9d4ea, mid: 0x9a94b8, shade: 0x5c5678, core: 0xf4f0ff });
const LOOKS = new WeakMap(); // presentation only, per crystal: its tones, worked out once
export function trioTones(o) {
  let t = LOOKS.get(o); if (t) return t;
  const L = INFINITE_TRIO.looks[o.work] || INFINITE_TRIO.looks.library, h = Number.isFinite(o.hue) ? o.hue : L.hue, d = Number(o.light) || 0, s = L.sat;
  const lit = hsl(h, s * .8, .8 + d), mid = hsl(h, s, .58 + d), shade = hsl(h, s * .9, .36 + d), core = hsl(h, Math.min(1, s + .2), .9), edge = hsl(h, s * .7, .18);
  const [r, g, b] = [(core >> 16) & 255, (core >> 8) & 255, core & 255];
  t = { lit, mid, shade, core, edge, css: { lit: hex(lit), mid: hex(mid), shade: hex(shade), core: hex(core), edge: hex(edge), aura: [`rgba(${r},${g},${b},.16)`, `rgba(${r},${g},${b},.10)`] },
    palette: { [TRIO_MODEL_TONES.lit]: lit, [TRIO_MODEL_TONES.mid]: mid, [TRIO_MODEL_TONES.shade]: shade, [TRIO_MODEL_TONES.core]: core }, native: null };
  LOOKS.set(o, t); return t;
}
// Close View (renderer.ts nativeTraveler): the native model's sample. One object per crystal, rewritten each call.
export function trioNative(o, now, quiet) {
  const T = trioTones(o), R = INFINITE_TRIO, t = quiet ? 0 : now / 1000 + (o.phase || 0) * 10, still = quiet || o.state === "listening";
  const a = T.native ||= { kind: TRIO_KIND, yaw: 0, lift: R.hover, paletteMap: T.palette, pose: "idle", pace: 0 };
  a.yaw = still ? (o.phase || 0) * 6.283 : t * R.spin; a.lift = R.hover + (quiet ? 0 : Math.sin(t * 1.6) * R.bob);
  return a;
}
// The standard view: the Psychic Crystal's cut (monster-render.ts psychicCrystal) made small: one long faceted crystal
// in three tones over a glowing core, a soft aura, two shards circling it. Reduced motion: no bob, no turn, no orbit.
export function drawTrioCrystal(ctx, o, s, now, quiet = false) {
  const T = trioTones(o).css, R = INFINITE_TRIO, t = quiet ? 0 : now / 1000 + (o.phase || 0) * 10, still = quiet || o.state === "listening";
  const k = (o.x + .5) * s, foot = (o.y + .82) * s, cy = foot - s * R.hover - (quiet ? 0 : Math.sin(t * 1.6) * s * R.bob), H = s * R.H, W = s * R.W;
  ctx.fillStyle = "rgba(4,4,8,.3)"; ctx.beginPath(); ctx.ellipse(k, foot, s * .16, s * .05, 0, 0, Math.PI * 2); ctx.fill(); // its shadow far below
  for (let i = 0; i < 2; i++) { ctx.fillStyle = T.aura[i]; ctx.beginPath(); ctx.ellipse(k, cy, s * (.28 + i * .1), s * (.36 + i * .1), 0, 0, Math.PI * 2); ctx.fill(); }
  const sx = Math.cos(still ? (o.phase || 0) * 6.283 : t * R.spin * 1.2) * W * .35; // the lit face slides across as it turns
  const poly = (pts, fill) => { ctx.beginPath(); ctx.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]); ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); };
  poly([k, cy - H, k - W + sx * .3, cy - H * .25, k - W * .9 + sx * .3, cy + H * .35, k, cy + H], T.mid);
  poly([k, cy - H, k + sx, cy - H * .2, k + sx * .9, cy + H * .4, k, cy + H], T.lit);
  poly([k, cy - H, k + W + sx * .3, cy - H * .25, k + W * .9 + sx * .3, cy + H * .35, k, cy + H], T.shade);
  ctx.strokeStyle = T.edge; ctx.lineWidth = Math.max(1, s * .02); ctx.beginPath(); ctx.moveTo(k, cy - H); ctx.lineTo(k - W + sx * .3, cy - H * .25); ctx.lineTo(k - W * .9 + sx * .3, cy + H * .35); ctx.lineTo(k, cy + H); ctx.lineTo(k + W * .9 + sx * .3, cy + H * .35); ctx.lineTo(k + W + sx * .3, cy - H * .25); ctx.closePath(); ctx.stroke();
  ctx.fillStyle = T.core; ctx.beginPath(); ctx.ellipse(k, cy, W * .32, H * .2, 0, 0, Math.PI * 2); ctx.fill(); // the core
  for (let i = 0; i < 2; i++) { const a2 = (still ? (o.phase || 0) * 6.283 : t * 1.1) + i * Math.PI, ox = k + Math.cos(a2) * s * .2, oy = cy + Math.sin(a2) * s * .08, h2 = s * .05, w2 = s * .018; poly([ox, oy - h2, ox + w2, oy, ox, oy + h2, ox - w2, oy], Math.sin(a2) > 0 ? T.lit : T.shade); } // two shards circling it
}
