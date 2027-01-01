// The Wardrobe (Pack → Wardrobe; Tim's cosmetics plan, step 1): a live preview of the Wayfarer alone, and a quick swap of the
// weapons, tools and armour you own. No skins yet; they come in a later step. Presentation only: nothing here changes the save
// except through the equip and preset functions main.ts hands in (the Gear tab's and the Arcanum's own).
//
// Close View preview: its own small WebGL2 canvas and context, with its own hero and gear programs (close-view-hero-gl.ts takes
// any context). It never touches the game's Close View context (close-view-gl.ts module state), its buffers or its textures.
// The pose is the game's own CPU pose (close-view-hero.ts sampleCloseViewHero) in its resting idle, holding the equipped weapon
// and tool as the game holds them (close-view-models.ts writeCloseViewHeroEquipment / writeCloseViewHeroKit, close-view-sweep-gear.ts
// writeCloseViewHeldTool). Drag or swipe sideways to turn the Wayfarer a full turn; the camera stays at about chest height,
// looking a little down. Drawn only while the tab is open (at most WARDROBE.fps, and only on a change under reduced motion, when
// the idle is held still); everything is released when the tab closes. Without WebGL2 (or the hero's data) the Standard View
// preview stands in: the Wayfarer's sprite through renderer.ts drawWayfarerSprite, which sets and restores the sprite globals.
//
// Step 2 (skins, cosmetics.ts): a Skins list, one row a weapon or tool type, with Default, the skins found and a locked "?" for
// each not found yet ("N of M found" above it). Tapping a skin wears it (cosmetics.ts wearSkin, then ctx.persist) and the preview
// shows it at once, on a stand-in of that type when it is not the one equipped (a try-on: the save's equipment is not touched).
// The preview shows an active form (the power suit, Iron Fists, Ember Form, the robot) as Close View draws it: the imported hero
// with the suit, or the form's own native model (close-view-models.ts writeCloseViewModel), with a Form/Wayfarer toggle; and the
// Front, Side and Back buttons turn the Wayfarer to those angles beside the drag.
//
// Step 4 (the Crystalline armour, cosmetics.ts COSMETIC_BODY_TYPES): an Armour row for the body skins (Default and each found or
// locked), worn over any armour; the preview poses it as close-view.ts does (cosmetics.ts bodyLook: the hero's kit and shader look).
// Step 5 (the Wraith armour): a second entry in the same row; wearing one armour skin replaces the other.
import { getCloseViewHeroAsset, loadCloseViewHero, closeViewHeroBodyAsset, createHeroPoseState, createHeroFrame, sampleCloseViewHero } from './close-view-hero.js?v=r1571-0d14eaace995';
import { createHeroGL, prepareHeroGL, uploadHeroFrame, drawHeroGL, disposeHeroGL } from './close-view-hero-gl.js?v=r1571-0d14eaace995';
import { MODEL_FLOATS, MODEL_MAX_VERTICES, HERO_SLOT_EXTRA_TRIANGLES, writeCloseViewHeroEquipment, writeCloseViewHeroKit, writeCloseViewModel, writeCloseViewClampHead } from './close-view-models.js?v=r1571-0d14eaace995';
import { HEAD_OVERLAY_TRIANGLES } from './close-view-player-forms.js?v=r1571-0d14eaace995'; import { setHeroHeadInput, robotHeadKey, frameHeadLook } from './suit-looks.js?v=r1571-0d14eaace995'; import { HERO_GAUNT } from './close-view-hero.js?v=r1571-0d14eaace995'; // the Skull Clamp worn (2026-12-19)
import { closeViewHeldToolKind, writeCloseViewHeldTool } from './close-view-sweep-gear.js?v=r1571-0d14eaace995';
import { CLOSE_VIEW_HELD_GEAR, closeViewHeldHand, playerFormModelKey } from './close-view-player-presentation.js?v=r1571-0d14eaace995';
import { SKIN_TONES, skinTone, setSkinTone, craftedSkin, forgedSkin, helmetSkin, headOverGear, setHeadOverGear, cosmetic } from './cosmetics.js?v=r1571-0d14eaace995';
import { canCraftSkin, craftBossSkin, recipeText, recipeMissing, skinGateOpen, skinGateLabel } from './boss-skins.js?v=r1571-0d14eaace995'; // the crafted armour skins (2026-12-27)
import { canCraftHelmet, craftHelmet, helmetRecipeText, helmetRecipeMissing } from './boss-helmets.js?v=r1571-0d14eaace995'; // the boss helmets (2026-12-27)
import { COSMETIC_TYPES, COSMETIC_BODY_TYPES, cosmeticType, skinsForType, ownsSkin, wornSkin, wearSkin, cosmeticsFound, heroGearSkin, equippedSkin, equippedType, bodyLook, giftSkin } from './cosmetics.js?v=r1571-0d14eaace995';
import { importedEmitterAppearance, cleaverCarryFrame } from './action-motion.js?v=r1571-0d14eaace995';
import { primaryCarryKind, rangedWeapon, itemTier, toolKey, isSkullClamp } from './items.js?v=r1571-0d14eaace995';
import { wayfarerBody } from './journey-start.js?v=r1571-0d14eaace995';
import { drawWayfarerSprite } from './renderer.js?v=r1571-0d14eaace995';

export const WARDROBE = Object.freeze({
  // the camera: `distance` tiles in front of the Wayfarer, its eye at `eye` tiles, looking at `target` tiles up (a slight
  // downward angle); `lens` is the focal length as a share of the canvas height
  // The framing (wardrobeCamera): the body and its held gear fit inside the canvas less `margin` (a share of each half), over
  // a whole turn; `lens` is the closest it comes, so a bare-handed Wayfarer is never blown up; `bounds` is the extent assumed
  // before the first pose (the bare body's: radius, lowest and highest point, in tiles); `turnSamples` the angles checked.
  camera: Object.freeze({ distance: 3.4, eye: 1.18, target: .7, lens: 1.95, margin: .08, bounds: Object.freeze({ r: .45, z0: 0, z1: 1.42 }), turnSamples: 24, pad: 1.06 }),
  height: 1.68 * .82, // the Wayfarer's height in tiles, as Close View draws her (close-view.ts input.height)
  frontYaw: -Math.PI / 2, // the yaw that faces the camera
  turnPerPx: .0125, // radians a CSS pixel of drag
  keyStep: Math.PI / 12, // radians an arrow key
  fps: 30, // the idle's frame cap
  maxDpr: 2, // device pixels a CSS pixel, at most
  // lights, fixed to the viewer (the Wayfarer turns under them): a key from the front-left above, a cool fill, ambient
  key: Object.freeze([-.45, -.62, .64]), keyColor: Object.freeze([.62, .58, .52]),
  fill: Object.freeze([.7, -.3, .2]), fillColor: Object.freeze([.22, .25, .3]),
  ambient: Object.freeze([.8, .8, .82]),
  sprite: Object.freeze({ height: .72, width: .95 }), // the sprite's tile size, as a share of the canvas height and width (whichever is smaller), so the blade in hand fits
  // Tools Close View carries as the plain emitter at rest but draws with their own model in use: the Wardrobe shows that model,
  // so the tool (and its skin) can be seen (Wardrobe step 2; the game's resting carry is unchanged).
  toolModels: Object.freeze({ 'rift-bombard': 'rift-bombard', blunderbuss: 'blunderbuss', 'lumen-spindle': 'lumen-spindle', hammerfall: 'hammer' }),
  angles: Object.freeze([Object.freeze(['Front', 0]), Object.freeze(['Side', Math.PI / 2]), Object.freeze(['Back', Math.PI])]), // the angle buttons: a turn from facing the camera
  modes: Object.freeze(['close', 'standard']),
  labels: Object.freeze({ close: 'Close View', standard: 'Standard View' }),
});
// The quick swap's groups (the slots shown, in order).
export const WARDROBE_SLOTS = Object.freeze([Object.freeze(['primary', 'Weapons']), Object.freeze(['secondary', 'Tools']), Object.freeze(['armor', 'Armour'])]);
// The pieces you own, by slot: the equipped one first, then the pack's, then the sling's (release 543). The other preset's kept
// pieces (release 541) are not listed: they are switched to with the preset, not equipped one by one.
// `slung`: the sling as sling.ts ensureSling normalises it (its indices are the ones equipFromSling takes).
export function wardrobeOwned(save, slung = save?.sling) {
  const pack = Array.isArray(save?.inventory) ? save.inventory : [], sling = Array.isArray(slung) ? slung : [];
  return WARDROBE_SLOTS.map(([slot, label]) => {
    const items = [], on = save?.equipment?.[slot];
    if (on && typeof on === 'object') items.push({ slot, item: on, source: 'equipped', index: -1 });
    pack.forEach((item, index) => { if (item && typeof item === 'object' && item.slot === slot) items.push({ slot, item, source: 'pack', index }); });
    sling.forEach((item, index) => { if (item && typeof item === 'object' && item.slot === slot) items.push({ slot, item, source: 'sling', index }); });
    return { slot, label, items };
  });
}
// Equips one entry through the shared functions main.ts hands in: `equip.carried(index)` (the Gear tab's Equip) and
// `equip.slung(index)` (the sling's Equip). The rules live there, not here. Returns what they return; false for the equipped piece.
export function wardrobeEquip(entry, equip) {
  if (entry?.source === 'pack') return equip.carried(entry.index);
  if (entry?.source === 'sling') return equip.slung(entry.index);
  return false;
}
const FORM_NAMES = Object.freeze({ playerPowerSuit: 'Power suit', playerIronFists: 'Iron Fists', playerEmberForm: 'Ember Form', playerRobot: 'Robot' });
const pieceName = (q) => q ? `${q.name} +${q.upgradeRank || 0}` : '';
// One short line a preset: what it holds. The active preset holds what is equipped; the other keeps its own weapon and tool
// (save.presetGear, release 541) or shares this preset's. Armour is shared by both (release 553).
export function wardrobePresetLines(save) {
  const active = save?.magicSkills?.preset || 0, kept = save?.presetGear?.[1 - active] || {}, eq = save?.equipment || {};
  return [0, 1].map((i) => {
    if (i === active) return `Preset ${i + 1} (in use): ${pieceName(eq.primary) || 'no weapon'} · ${pieceName(eq.secondary) || 'no tool'}`;
    const w = kept.primary ? pieceName(kept.primary) : `preset ${active + 1}'s weapon`, t = kept.secondary ? pieceName(kept.secondary) : `preset ${active + 1}'s tool`;
    return `Preset ${i + 1}: ${w} · ${t}`;
  });
}

// What the Wayfarer holds at rest, as close-view.ts works it out for the imported hero with no action under way: the weapon
// (or the Iron Fists) in the displayed left hand, the Great Sweep or the Aether Orrery in the right beside it; with the tool in
// hand (`tool`), the tool's emitter instead, unless the tool is one held beside the weapon. Pure.
export function wardrobeHeld(save, fists = false, tool = false) {
  const primary = primaryCarryKind(save?.equipment?.primary), rightTool = closeViewHeldToolKind(save);
  let held = tool ? 'emitter' : fists ? 'fist' : primary;
  const toolOwnsHeld = !!rightTool && held === 'emitter', base = toolOwnsHeld ? (fists ? 'fist' : primary) : held;
  const grip = Object.hasOwn(CLOSE_VIEW_HELD_GEAR, base) ? CLOSE_VIEW_HELD_GEAR[base].grip : base === 'fist' ? 'bilateral' : 'one';
  const offhand = rightTool && base && closeViewHeldHand(base) === 'left' ? rightTool : '';
  if (offhand) held = base;
  let profile = held === 'emitter' ? importedEmitterAppearance(null, rangedWeapon(save?.equipment?.secondary), false) : held;
  if (profile === 'emitter') { const k = toolKey(save?.equipment?.secondary); if (k && Object.hasOwn(WARDROBE.toolModels, k)) profile = WARDROBE.toolModels[k]; } // its own model, not the plain emitter
  return { held, profile, offhand, single: !!offhand && grip !== 'one', carbine: held === 'emitter' && profile === 'carbine' };
}
// The gear stream's size: one actor slot and the hero's extra reservation (close-view.ts reserves the same for the hero).
export const WARDROBE_GEAR_FLOATS = (MODEL_MAX_VERTICES + HERO_SLOT_EXTRA_TRIANGLES * 3 + HEAD_OVERLAY_TRIANGLES * 3 /* the head overlay, as close-view.ts reserves it */) * MODEL_FLOATS;
// The preview's pose state for one hero asset: preallocated once, reused every frame.
export function createWardrobePose(asset) {
  return { asset, pose: createHeroPoseState(asset), frame: createHeroFrame(asset), gearVertices: new Float32Array(WARDROBE_GEAR_FLOATS), gearFloats: 0,
    input: { nowMs: 0, reducedMotion: false, x: 0, y: 0, groundZ: 0, liftZ: 0, yaw: 0, height: WARDROBE.height, speed: 0, gaitPhase: 0, swim: null, charge: 0, rushGrip: 0,
      powerSuit: false, bodyType: '', wayfarerKit: true, accel: 0, turn: 0, hurtFront: NaN, hurtSide: NaN, landing: NaN, heldProfile: '', heldTool: null, primaryCarryStage: null, handProfile: '',
      cleaverFrame: null, artCharge: 0, alpha: 1, hitFlash: 0, tint: new Float32Array([1, 1, 1]), carbineHold: false, carbineRecoil: 0, action: null, bodyKit: '', bodyShade: 0 },
    native: '', formActor: { kind: '', x: 0, y: 0, z: 0, yaw: 0, phase: 0, pace: 0, pose: 'idle', amount: 0, scale: 1, reduceMotion: false, effectTime: 0 },
    gear: { profile: '', skin: '', offhandSkin: '', primaryStage: null, leftSocket: null, rightSocket: null, vialSocket: null, drinkVial: false, vialWeight: 0, alpha: 1, tint: null, hitFlash: 0, offhand: null, single: false, offhandSocket: null, clock: 0, still: false } };
}
// Poses the Wayfarer standing at the origin, turned `yaw`, at `nowMs` (the idle's clock; held still under reduced motion), and
// writes the held gear and the kit into `st.gearVertices` (`st.gearFloats` long). True when the frame is ready to draw.
// `form`: the active form as close-view-player-presentation.ts closeViewPlayerForm gives it (null: the Wayfarer). The power suit
// and Iron Fists are the imported hero, as Close View draws them (the suit's armour, helmet and pack; no gauntlets on the suit);
// any other form is its own native model, written whole into the gear stream (`st.native` its model key; no hero is drawn).
export function poseWardrobe(st, save, { yaw = WARDROBE.frontYaw, nowMs = 0, reducedMotion = false, fists = false, tool = false, form = null } = {}) {
  const h = wardrobeHeld(save, fists || form?.kind === 'playerIronFists', tool), I = st.input, G = st.gear, fr = st.frame;
  st.gearFloats = 0; st.native = '';
  if (form && form.kind !== 'playerIronFists' && form.kind !== 'playerPowerSuit') {
    const a = st.formActor; a.kind = robotHeadKey(playerFormModelKey(form, h.held), form.kind === 'playerRobot' ? frameHeadLook(save, 'robot').robotHead : ''); /* the robot's viewport look (suit-looks.ts) */ a.yaw = yaw; a.scale = Number(form.scale) > 0 ? form.scale : 1; a.reduceMotion = reducedMotion; a.effectTime = reducedMotion ? 0 : nowMs;
    a.phase = 0; a.pace = 0; a.pose = 'idle'; a.amount = 0;
    st.gearFloats = writeCloseViewModel(st.gearVertices, 0, a); st.native = a.kind; st.heldKey = `form:${a.kind}`; return st.gearFloats > 0;
  }
  I.nowMs = nowMs; I.reducedMotion = reducedMotion; I.yaw = yaw; I.heldProfile = h.held; I.handProfile = h.held; I.heldTool = h.offhand || null; I.powerSuit = form?.kind === 'playerPowerSuit';
  I.cleaverFrame = h.held === 'verge-cleaver' ? cleaverCarryFrame() : null; I.carbineHold = h.carbine;
  const B = bodyLook(save); setHeroHeadInput(I, save, form?.kind === 'playerPowerSuit' ? 'suit' : '', HERO_GAUNT.bare); // the body skin (cosmetics step 4), as close-view.ts sets it; the Skull Clamp on her head (the Ascetic's mask left off under it)
  if (!sampleCloseViewHero(st.asset, st.pose, I, fr) || !fr.ready) return false;
  G.profile = I.powerSuit && h.held === 'fist' ? '' : h.profile; G.skin = heroGearSkin(save, G.profile); G.offhandSkin = h.offhand ? equippedSkin(save, 'secondary') : '';
  G.leftSocket = fr.leftSocket; G.rightSocket = fr.rightSocket; G.tint = I.tint; G.offhand = h.offhand || null; G.single = h.single;
  G.offhandSocket = h.offhand ? fr.leftSocket /* source-left: the displayed right hand */ : null; G.clock = nowMs; G.still = reducedMotion;
  let o = writeCloseViewHeroEquipment(st.gearVertices, 0, G, fr);
  o = writeCloseViewHeroKit(st.gearVertices, o, G, fr);
  o = writeCloseViewClampHead(st.gearVertices, o, G, fr); // the Skull Clamp (skull-clamp-model.ts), when worn
  if (h.offhand) o = writeCloseViewHeldTool(st.gearVertices, o, G, st.gearVertices.length);
  st.gearFloats = o; st.heldKey = `${h.held}|${h.profile}|${h.offhand}|${G.skin}|${G.offhandSkin}|${I.powerSuit}|${B.skin}|${frameHeadLook(save, I.powerSuit ? 'suit' : '').head}`; return true; // the head piece, not a boss helmet's frame: the framing holds still as it moves
}
// The extent of the posed Wayfarer and the held gear over a whole turn: the largest distance from the turning axis (the
// origin) and the lowest and highest point. A turn about the axis keeps all three, so the framing does not change with the angle.
export function wardrobeBounds(st, out = {}) {
  let r = 0, z0 = Infinity, z1 = -Infinity; const take = (a, n, stride) => { for (let i = 0; i < n; i += stride) { const x = a[i], y = a[i + 1], z = a[i + 2]; if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) continue; const d = Math.hypot(x, y); if (d > r) r = d; if (z < z0) z0 = z; if (z > z1) z1 = z; } };
  if (!st.native) take(st.frame.positionsNormals, st.frame.vertexCount * 6, 6); take(st.gearVertices, st.gearFloats, MODEL_FLOATS);
  if (!(z1 > z0)) { const B = WARDROBE.camera.bounds; out.r = B.r; out.z0 = B.z0; out.z1 = B.z1; return out; }
  out.r = r * WARDROBE.camera.pad; out.z0 = Math.min(0, z0); out.z1 = z1; return out; // pad: the Orrery's spheres keep their own heading as she turns
}
// The camera's projection for close-view-gl.js?v=r1571-0d14eaace995's `project()` convention (forward, right = (-fy, fx), pitch down positive).
// `bounds` (wardrobeBounds): the camera looks at the middle of the extent from the same slight downward angle, and the lens is
// the longest (at most C.lens) that keeps every point of the extent's cylinder, at any angle of the turn, inside the margin.
export function wardrobeCamera(w, h, out = {}, bounds = WARDROBE.camera.bounds) {
  const C = WARDROBE.camera, pitch = Math.atan2(C.eye - C.target, C.distance), cp = Math.cos(pitch), sp = Math.sin(pitch);
  const r = Math.max(0, Number(bounds?.r) || 0), z0 = Number.isFinite(bounds?.z0) ? bounds.z0 : 0, z1 = Number.isFinite(bounds?.z1) ? bounds.z1 : C.bounds.z1;
  const target = (z0 + z1) / 2, eye = target + (C.eye - C.target), dist = Math.max(C.distance, r + 1), hx = w / 2 * (1 - C.margin), hy = h / 2 * (1 - C.margin);
  let F = C.lens * h;
  for (let i = 0; i < C.turnSamples; i++) { const a = i / C.turnSamples * Math.PI * 2, x = r * Math.cos(a), y = r * Math.sin(a), v = y + dist;
    for (const z of [z0, z1]) { const dz = z - eye, depth = v * cp - dz * sp, up = v * sp + dz * cp; if (depth <= .05) continue;
      if (Math.abs(x) > 1e-6) F = Math.min(F, hx * depth / Math.abs(x)); if (Math.abs(up) > 1e-6) F = Math.min(F, hy * depth / Math.abs(up)); } }
  out.cx = 0; out.cy = -dist; out.fx = 0; out.fy = 1; out.rx = -1; out.ry = 0; out.hc = eye; out.cosP = cp; out.sinP = sp;
  out.F = F; out.ppx = w / 2; out.ppy = h / 2; out.w = w; out.h = h; return out;
}

// ---------------------------------------------------------------------------------------------- the preview's own shaders
// The same projection as the game's Close View, and a plain studio light: no fog, haze or vignette.
const VS_COMMON = `#version 300 es
precision highp float;
uniform vec2 u_cam; uniform vec2 u_fwd; uniform vec2 u_right; uniform float u_hc; uniform float u_cosP; uniform float u_sinP; uniform float u_F; uniform vec2 u_pp; uniform vec2 u_size;
const float NEAR = 0.05; const float FAR = 32.0;
vec4 project(vec3 P, out float depth) {
  vec2 d = P.xy - u_cam; float u = dot(d, u_right), v = dot(d, u_fwd), dz = P.z - u_hc;
  depth = v * u_cosP - dz * u_sinP; float up = v * u_sinP + dz * u_cosP;
  float X = u_pp.x * depth + u_F * u, Y = u_pp.y * depth - u_F * up;
  return vec4(2.0 * X / u_size.x - depth, depth - 2.0 * Y / u_size.y, (depth * (FAR + NEAR) - 2.0 * FAR * NEAR) / (FAR - NEAR), depth);
}
`;
const FS_COMMON = `#version 300 es
precision highp float;
precision highp int;
uniform vec3 u_eye; uniform vec3 u_key; uniform vec3 u_keyC; uniform vec3 u_fill; uniform vec3 u_fillC; uniform vec3 u_amb;
void lightsAt(vec3 P, vec3 N, float shin, out vec3 dif, out vec3 spe) {
  dif = u_amb + u_keyC * clamp((dot(N, u_key) + .15) / 1.15, 0.0, 1.0) + u_fillC * clamp((dot(N, u_fill) + .3) / 1.3, 0.0, 1.0); spe = vec3(0.0);
  if (shin > 0.0) spe = u_keyC * pow(max(dot(reflect(-u_key, N), normalize(u_eye - P)), 0.0), shin);
}
vec3 atmos(vec3 c, vec3 P, float depth, vec3 lit) { return c; }
vec3 finish(vec3 c) { c = max(c, 0.0) * 1.18; return c / (1.0 + c * 0.12); }
out vec4 outColor;
`;
const GEAR_VS = VS_COMMON + `
in vec3 a_pos; in vec3 a_nrm; in vec3 a_col; in float a_alpha;
out vec3 v_pos; out vec3 v_nrm; out vec3 v_col; out float v_alpha;
void main() { float d; gl_Position = project(a_pos, d); v_pos = a_pos; v_nrm = a_nrm; v_col = a_col; v_alpha = a_alpha; }`;
const GEAR_FS = FS_COMMON + `
in vec3 v_pos; in vec3 v_nrm; in vec3 v_col; in float v_alpha;
void main() {
  if (v_alpha < .5) discard;
  vec3 N = normalize(v_nrm); if (!gl_FrontFacing) N = -N;
  vec3 dif, spe; lightsAt(v_pos, N, 14.0, dif, spe);
  outColor = vec4(finish(v_col * dif + spe * .35), 1.0);
}`;
function compile(gl, vs, fs) { // the shape close-view-hero-gl.ts expects: { p, U, A }
  const mk = (type, src) => { const sh = gl.createShader(type); gl.shaderSource(sh, src); gl.compileShader(sh); if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) { const log = gl.getShaderInfoLog(sh); gl.deleteShader(sh); throw new Error(log || 'shader'); } return sh; };
  const p = gl.createProgram(), a = mk(gl.VERTEX_SHADER, vs), b = mk(gl.FRAGMENT_SHADER, fs); gl.attachShader(p, a); gl.attachShader(p, b); gl.linkProgram(p); gl.deleteShader(a); gl.deleteShader(b);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { const log = gl.getProgramInfoLog(p); gl.deleteProgram(p); throw new Error(log || 'link'); }
  const U = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const info = gl.getActiveUniform(p, i); U[info.name.replace(/\[0\]$/, '')] = gl.getUniformLocation(p, info.name); }
  const A = {}, m = gl.getProgramParameter(p, gl.ACTIVE_ATTRIBUTES); for (let i = 0; i < m; i++) { const info = gl.getActiveAttrib(p, i); A[info.name] = gl.getAttribLocation(p, info.name); }
  return { p, U, A };
}
// The preview's GL: its own context on its own canvas. Null without WebGL2 or when a program fails.
function createPreviewGL(canvas) {
  if (typeof WebGL2RenderingContext === 'undefined') return null;
  let gl = null;
  try { gl = canvas.getContext('webgl2', { alpha: true, antialias: true, depth: true, stencil: false, premultipliedAlpha: true, preserveDrawingBuffer: false, powerPreference: 'low-power' }); } catch { gl = null; }
  if (!(gl instanceof WebGL2RenderingContext)) return null;
  const R = { gl, hero: null, gear: null, vao: null, vbo: null, asset: null, st: null, cam: {}, bounds: null, boundsKey: null, lost: false };
  try {
    R.hero = createHeroGL(gl, compile, VS_COMMON, FS_COMMON); R.gear = compile(gl, GEAR_VS, GEAR_FS);
    R.vbo = gl.createBuffer(); R.vao = gl.createVertexArray(); gl.bindVertexArray(R.vao); gl.bindBuffer(gl.ARRAY_BUFFER, R.vbo); gl.bufferData(gl.ARRAY_BUFFER, WARDROBE_GEAR_FLOATS * 4, gl.DYNAMIC_DRAW);
    let off = 0; for (const [name, size] of [['a_pos', 3], ['a_nrm', 3], ['a_col', 3], ['a_alpha', 1]]) { const k = R.gear.A[name]; if (k !== undefined && k >= 0) { gl.enableVertexAttribArray(k); gl.vertexAttribPointer(k, size, gl.FLOAT, false, MODEL_FLOATS * 4, off * 4); } off += size; }
    gl.bindVertexArray(null);
  } catch { disposePreviewGL(R); return null; }
  return R;
}
function disposePreviewGL(R) {
  if (!R?.gl) return; const gl = R.gl;
  try { if (!gl.isContextLost()) { disposeHeroGL(gl, R.hero, true); if (R.gear?.p) gl.deleteProgram(R.gear.p); if (R.vbo) gl.deleteBuffer(R.vbo); if (R.vao) gl.deleteVertexArray(R.vao); } } catch { /* the context is going anyway */ }
  try { gl.getExtension('WEBGL_lose_context')?.loseContext(); } catch { /* not offered */ }
  R.hero = R.gear = R.vbo = R.vao = R.asset = R.st = null; R.gl = null;
}
function drawPreviewGL(R, save, opts, w, h) {
  const gl = R.gl, source = getCloseViewHeroAsset(), asset = source && closeViewHeroBodyAsset(source, wayfarerBody(save));
  if (!asset || !R.hero || !prepareHeroGL(gl, R.hero, asset)) return false;
  if (R.st?.asset !== asset) { R.st = createWardrobePose(asset); R.boundsKey = null; }
  if (!poseWardrobe(R.st, save, opts) || !R.st.native && !uploadHeroFrame(gl, R.hero, R.st.frame)) return false;
  const key = R.st.heldKey; // the extent is measured once a body and held gear, so the zoom holds still as it turns and breathes
  if (R.boundsKey !== key) { R.bounds = wardrobeBounds(R.st, R.bounds || {}); R.boundsKey = key; }
  const F = wardrobeCamera(w, h, R.cam, R.bounds), L = WARDROBE;
  const cam = (P) => { const u = P.U; gl.uniform2f(u.u_cam, F.cx, F.cy); gl.uniform2f(u.u_fwd, F.fx, F.fy); gl.uniform2f(u.u_right, F.rx, F.ry); gl.uniform1f(u.u_hc, F.hc); gl.uniform1f(u.u_cosP, F.cosP); gl.uniform1f(u.u_sinP, F.sinP); gl.uniform1f(u.u_F, F.F); gl.uniform2f(u.u_pp, F.ppx, F.ppy); gl.uniform2f(u.u_size, F.w, F.h); };
  const light = (P) => { const u = P.U; gl.uniform3f(u.u_eye, F.cx, F.cy, F.hc); gl.uniform3fv(u.u_key, L.key); gl.uniform3fv(u.u_keyC, L.keyColor); gl.uniform3fv(u.u_fill, L.fill); gl.uniform3fv(u.u_fillC, L.fillColor); gl.uniform3fv(u.u_amb, L.ambient); if (u.u_water) gl.uniform4f(u.u_water, 0, 0, 0, 0); };
  gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clearDepth(1); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.disable(gl.CULL_FACE);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  if (!R.st.native) drawHeroGL(gl, R.hero, R.st.frame, 0, cam, light, L.ambient);
  const n = R.st.gearFloats / MODEL_FLOATS;
  if (n > 0) { gl.useProgram(R.gear.p); cam(R.gear); light(R.gear); gl.bindVertexArray(R.vao); gl.bindBuffer(gl.ARRAY_BUFFER, R.vbo); gl.bufferSubData(gl.ARRAY_BUFFER, 0, R.st.gearVertices, 0, R.st.gearFloats); gl.drawArrays(gl.TRIANGLES, 0, n); }
  gl.bindVertexArray(null); return true;
}
// The Standard View preview: the sprite, crisp, centred, standing on a soft shadow.
function drawPreviewSprite(ctx, save, w, h, tool) {
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, w, h); ctx.imageSmoothingEnabled = false;
  const s = Math.max(8, Math.floor(Math.min(h * WARDROBE.sprite.height, w * WARDROBE.sprite.width))), base = Math.round(h * .5 + s * .36); // the sprite spans .76 s above its base to .04 s below
  ctx.fillStyle = '#05050466'; ctx.beginPath(); ctx.ellipse(w / 2, base + s * .02, s * .3, s * .07, 0, 0, Math.PI * 2); ctx.fill();
  drawWayfarerSprite(ctx, save, s, (w / 2 - s / 2) / s, (base - s * .82) / s, tool);
}

// The Skins list (cosmetics.ts): one row a weapon or tool type, in COSMETIC_TYPES order: Default, then each skin of the type,
// found (its name) or locked (a "?": how many exist, not their look). Pure: the rows the Wardrobe draws.
export function wardrobeSkinRows(save) {
  return COSMETIC_TYPES.map((t) => ({ type: t.id, name: t.name, slot: t.slot, equipped: equippedType(save, t.slot) === t.id, worn: wornSkin(save, t.id),
    skins: skinsForType(t.id).filter((c) => !forgedSkin(c.id) || ownsSkin(save, c.id) /* a Sunglass skin (the Boss Forge) only once made */).map((c) => ownsSkin(save, c.id) ? { id: c.id, name: c.name, owned: true } : craftedSkin(c.id) ? { id: c.id, name: c.name, owned: false, craft: true, can: canCraftSkin(save, c.id), needs: recipeText(c.id), missing: recipeMissing(save, c.id) } : { id: c.id, name: '?', owned: false }) })); // a crafted weapon skin (the Gnomon Glass, 2026-12-28) not made yet: a Make button, as the Armour row's
}
// The Armour row (cosmetics step 4): the body skins (cosmetics.ts COSMETIC_BODY_TYPES), Default and each found or locked, as above.
// Always "equipped": a body skin is worn over whatever armour is on, so there is nothing to try on.
// A story's skin (cosmetics.ts COSMETIC_GIFTS: Callow's suit) is listed only once owned: no locked "?" for it, as no cache holds it.
export function wardrobeArmourRows(save) {
  return COSMETIC_BODY_TYPES.map((t) => ({ type: t.id, name: t.name, slot: t.slot, equipped: true, worn: wornSkin(save, t.id), ...(t.id === 'head' ? { overGear: headOverGear(save) } : {}), // the Head row's toggle (cosmetics.ts headOverGear)
    skins: skinsForType(t.id).filter((c) => (!giftSkin(c.id) && !forgedSkin(c.id)) || ownsSkin(save, c.id) /* a Boss Forge armour skin only once made */).map((c) => ownsSkin(save, c.id) ? { id: c.id, name: c.name, owned: true } : craftedSkin(c.id) ? (skinGateOpen(save, c.id) ? { id: c.id, name: c.name, owned: false, craft: true, can: canCraftSkin(save, c.id), needs: recipeText(c.id), missing: recipeMissing(save, c.id) } : { id: c.id, name: c.name, owned: false, craft: true, can: false, gated: true, needs: recipeText(c.id), missing: [skinGateLabel(c.id)] }) : helmetSkin(c.id) ? { id: c.id, name: c.name, owned: false, craft: true, helmet: true, can: canCraftHelmet(save, c.id), needs: helmetRecipeText(c.id), missing: helmetRecipeMissing(save, c.id) } : { id: c.id, name: '?', owned: false }) })); // a boss helmet (boss-helmets.ts) is made as a crafted skin is
// A crafted skin (cosmetics.ts COSMETIC_CRAFTED) not made yet is listed by name with a Make button: what it needs, and what is missing.
}
// Wears a skin from the Skins list ('' for Default). Returns cosmetics.ts wearSkin's { ok, message }.
export const wardrobeWear = (save, type, id) => wearSkin(save, type, id);
// The Skin tone row (Tim, 2026-12-24; cosmetics.ts SKIN_TONES): Natural, then every tone, all offered from the start. Pure: the row drawn.
export function wardrobeToneRow(save) { const on = skinTone(save)?.id || ''; return [{ id: '', name: 'Natural', hex: '', on: on === '' }, ...SKIN_TONES.map((t) => ({ id: t.id, name: t.name, hex: t.hex, on: on === t.id }))]; }
// The save the preview poses while a type that is not equipped is tried on: the save itself with a stand-in of that type in its
// slot (cosmetics.ts COSMETIC_TYPES[].item) and that slot in hand. Made once a try-on (no copy per frame); never stored.
export function wardrobeTryOn(save, type) {
  const t = cosmeticType(type); if (!t || t.slot === 'body' || equippedType(save, t.slot) === type) return save; // the body is always "equipped"
  return { ...save, equipment: { ...(save?.equipment || {}), [t.slot]: t.item }, activeWeaponSlot: t.slot };
}

let lastMode = 'close', lastTool = null, lastYaw = 0; // kept while the game runs (not saved): the Wardrobe opens as it was left
// Builds the Wardrobe into `host`. `ctx`: { save, fists(), reduceMotion(), sling(), equip: { carried(i), slung(i) },
// swapPreset(), note(text), form() (the active form: closeViewPlayerForm, or null), persist() (save soon after a skin is worn) }. Returns { dispose() }; the preview also releases itself once its canvas leaves the page.
export function mountWardrobe(host, ctx) {
  const doc = host.ownerDocument, el = (tag, cls, text) => { const e = doc.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const btn = (label, click) => { const b = el('button', '', label); b.type = 'button'; b.onclick = click; return b; };
  const save = ctx.save, win = doc.defaultView;
  const root = el('section', 'wardrobe'), stage = el('div', 'wardrobe-stage'), status = el('p', 'wardrobe-status'), views = el('div', 'wardrobe-views'), hands = el('div', 'wardrobe-hands');
  const presets = el('div', 'wardrobe-presets'), swap = el('div', 'wardrobe-swap'), angles = el('div', 'wardrobe-angles'), forms = el('div', 'wardrobe-hands wardrobe-forms'), skins = el('div', 'wardrobe-skins');
  stage.setAttribute('aria-label', 'Wayfarer preview');
  root.append(stage, angles, views, hands, forms, status, skins, presets, swap); host.append(root);
  let trying = '', shown = save, showForm = true; // the type tried on ('' none) and the save the preview poses; the form shown while one is active
  const activeForm = () => showForm ? ctx.form?.() || null : null;
  let mode = WARDROBE.modes.includes(lastMode) ? lastMode : 'close', tool = lastTool ?? save?.activeWeaponSlot === 'secondary', yaw = lastYaw, canvas = null, R = null, c2d = null;
  let raf = 0, dirty = true, lastDraw = -Infinity, alive = true, failed = false, observer = null, devW = 0, devH = 0, drag = null;
  const reduce = () => !!ctx.reduceMotion?.();
  const size = () => { const r = canvas.getBoundingClientRect(), k = Math.min(WARDROBE.maxDpr, win?.devicePixelRatio || 1); devW = Math.max(1, Math.round(r.width * k)); devH = Math.max(1, Math.round(r.height * k)); if (canvas.width !== devW || canvas.height !== devH) { canvas.width = devW; canvas.height = devH; } dirty = true; };
  const releaseGL = () => { if (R) { disposePreviewGL(R); R = null; } };
  const setStatus = (t) => { status.textContent = t; };
  function draw(now) {
    if (!canvas) return;
    const inHand = trying ? cosmeticType(trying).slot === 'secondary' : tool;
    if (mode === 'standard') { drawPreviewSprite(c2d, shown, devW, devH, inHand); return; }
    if (!R || R.lost || !drawPreviewGL(R, shown, { yaw: WARDROBE.frontYaw + yaw, nowMs: now, reducedMotion: reduce(), fists: !trying && !!ctx.fists?.(), tool: inHand, form: activeForm() }, devW, devH)) {
      if (R?.lost || !getCloseViewHeroAsset() && !loadingHero) fallBack('The Close View preview is not available here; showing the Standard View.');
    }
  }
  function loop(now) {
    raf = 0; if (!alive) return;
    if (!root.isConnected) { dispose(); return; } // the Pack moved on: nothing more is drawn
    if (dirty || mode === 'close' && !reduce() && now - lastDraw >= 1000 / WARDROBE.fps - 2) { dirty = false; lastDraw = now; draw(now); }
    raf = win.requestAnimationFrame(loop);
  }
  let loadingHero = false;
  function fallBack(why) { failed = true; releaseGL(); mode = 'standard'; build(); setStatus(why); }
  function build() { // the stage's canvas for the current mode (a canvas keeps one kind of context, so each mode has its own)
    releaseGL(); observer?.disconnect(); canvas?.remove(); c2d = null;
    canvas = el('canvas', `wardrobe-canvas wardrobe-${mode}`); canvas.tabIndex = 0; canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', mode === 'close' ? 'The Wayfarer in Close View. Drag sideways or use the arrow keys to turn.' : 'The Wayfarer in Standard View.');
    stage.replaceChildren(canvas); size();
    if (mode === 'close') {
      R = createPreviewGL(canvas);
      if (!R) { fallBack('WebGL2 is not available here; showing the Standard View.'); return; }
      canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault?.(); if (R) R.lost = true; dirty = true; });
      setStatus('Drag sideways to turn the Wayfarer.');
      if (!getCloseViewHeroAsset()) { loadingHero = true; setStatus('Loading the Wayfarer…'); loadCloseViewHero().then((a) => { loadingHero = false; if (!alive || mode !== 'close') return; if (!a) fallBack('The Close View model is not available offline yet; showing the Standard View.'); else { setStatus('Drag sideways to turn the Wayfarer.'); dirty = true; } }); }
      canvas.onpointerdown = (e) => { drag = { id: e.pointerId, x: e.clientX }; try { canvas.setPointerCapture(e.pointerId); } catch { /* fine */ } };
      canvas.onpointermove = (e) => { if (!drag || drag.id !== e.pointerId) return; const dx = e.clientX - drag.x; drag.x = e.clientX; turn(dx * WARDROBE.turnPerPx); };
      canvas.onpointerup = canvas.onpointercancel = (e) => { if (drag?.id === e.pointerId) drag = null; };
      canvas.onkeydown = (e) => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); turn((e.key === 'ArrowLeft' ? -1 : 1) * WARDROBE.keyStep); } };
    } else {
      c2d = canvas.getContext('2d'); if (!failed) setStatus('The Wayfarer as Standard View draws them.');
    }
    if (typeof win.ResizeObserver === 'function') { observer = new win.ResizeObserver(() => { if (canvas) size(); }); observer.observe(canvas); }
    renderViews(); dirty = true;
  }
  function turn(d) { const T = Math.PI * 2; yaw = ((yaw + d) % T + T) % T; lastYaw = yaw; dirty = true; syncAngles(); }
  const angleButtons = WARDROBE.angles.map(([label, a]) => btn(label, () => { yaw = 0; turn(a); }));
  angles.append(el('span', 'wardrobe-label', 'Angle'), ...angleButtons);
  function syncAngles() { WARDROBE.angles.forEach(([, a], i) => angleButtons[i].setAttribute('aria-pressed', String(Math.abs(yaw - a) < 1e-6))); }
  function renderAngles() { angles.hidden = mode !== 'close'; syncAngles(); } // Front, Side, Back: turn the Wayfarer to that angle (drag still turns freely)
  function renderForms() { // shown only while a form is active
    const f = ctx.form?.() || null; forms.hidden = !f || mode !== 'close';
    if (forms.hidden) { forms.replaceChildren(); return; }
    forms.replaceChildren(el('span', 'wardrobe-label', 'Body'), ...[[true, FORM_NAMES[f.kind] || 'Form'], [false, 'Wayfarer']].map(([on, label]) => { const b = btn(label, () => { showForm = on; renderForms(); dirty = true; }); b.setAttribute('aria-pressed', String(showForm === on)); return b; }));
  }
  function tryOn(type) { trying = type && cosmeticType(type).slot !== 'body' && equippedType(save, cosmeticType(type).slot) !== type ? type : ''; shown = trying ? wardrobeTryOn(save, trying) : save; dirty = true;
    setStatus(trying ? `Trying on the ${cosmeticType(trying).name} (not equipped).` : mode === 'close' ? 'Drag sideways to turn the Wayfarer.' : 'The Wayfarer as Standard View draws them.'); }
  function renderSkins() {
    const n = cosmeticsFound(save), head = el('div', 'wardrobe-skins-head'); head.append(el('h3', '', 'Skins'), el('span', 'wardrobe-hint', `${n.found} of ${n.total} found`));
    const out = [head];
    for (const [slot, label] of [['primary', 'Weapons'], ['secondary', 'Tools'], ['body', 'Armour']]) {
      out.push(el('span', 'wardrobe-label', label));
      for (const r of slot === 'body' ? wardrobeArmourRows(save) : wardrobeSkinRows(save)) {
        if (r.slot !== slot) continue;
        const row = el('div', 'wardrobe-skin-row'), list = el('div', 'wardrobe-skin-list'); row.dataset.type = r.type;
        row.append(el('span', 'wardrobe-skin-type', slot === 'body' ? 'Body, over any armour' : r.equipped ? `${r.name} · equipped` : r.name), list);
        const choice = (id, text) => { const b = btn(text, () => { const res = wardrobeWear(save, r.type, id); if (res?.ok === false) { ctx.note?.(res.message); return; } ctx.persist?.(); tryOn(r.type); renderSkins(); });
          b.className = 'wardrobe-skin'; b.setAttribute('aria-pressed', String(r.worn === id)); return b; };
        list.append(choice('', 'Default'));
        for (const k of r.skins) {
          if (k.owned) { const c = choice(k.id, k.name), fx = cosmetic(k.id)?.effect; if (fx) c.title = fx; list.append(c); continue; } // a helmet with an effect says so (boss-helmet-looks.ts HELMET_SIGHT)
          if (k.craft) { const b = btn(`Make: ${k.name}`, () => { const res = k.helmet ? craftHelmet(save, k.id) : craftBossSkin(save, k.id); ctx.note?.(res.message); if (res.ok) { ctx.persist?.(); renderSkins(); dirty = true; } }); b.className = 'wardrobe-skin wardrobe-craft'; b.append(el('small', 'wardrobe-hint', ` · ${k.can ? k.needs : k.gated ? k.missing[0] : `needs ${k.missing.join(', ')}`}`)); b.disabled = !k.can; b.title = (k.can ? `Uses ${k.needs}` : `Needs ${k.needs} (${k.missing.join(', ')})`) + (cosmetic(k.id)?.effect ? `. ${cosmetic(k.id).effect}` : ''); b.setAttribute('aria-label', `Make the ${k.name}: ${b.title}`); list.append(b); continue; }
          const b = btn('?', () => {}); b.className = 'wardrobe-skin locked'; b.disabled = true; b.setAttribute('aria-label', 'A skin not found yet'); b.title = 'Not found yet: Wardrobe caches lie in the dungeons and the wild.'; list.append(b);
        }
        if (r.type === 'head') { const b = btn(`Over gear's head: ${r.overGear ? 'On' : 'Off'}`, () => { const res = setHeadOverGear(save, !r.overGear); ctx.note?.(res.message); ctx.persist?.(); renderSkins(); dirty = true; });
          b.className = 'wardrobe-skin wardrobe-toggle'; b.setAttribute('aria-pressed', String(!!r.overGear)); b.title = 'On: a boss helmet replaces the robot\'s head, the power suit\'s helmet, a skin\'s helm, the Skull Clamp or the Headdress\'s mask. Off: the gear\'s own head shows.'; list.append(b); } // the head piece over the gear's head (Tim 2026-12-27)
        out.push(row);
      }
    }
    { const row = el('div', 'wardrobe-skin-row'), list = el('div', 'wardrobe-skin-list'); row.dataset.type = 'skin-tone'; // her skin tone: Natural and the swatches
      row.append(el('span', 'wardrobe-skin-type', 'Skin tone (her bare skin; hair, clothes and masks keep theirs)'), list);
      for (const t of wardrobeToneRow(save)) { const b = btn(t.hex ? '' : t.name, () => { const r = setSkinTone(save, t.id); if (r.ok === false) { ctx.note?.(r.message); return; } ctx.persist?.(); renderSkins(); dirty = true; });
        b.className = t.hex ? 'wardrobe-skin wardrobe-tone' : 'wardrobe-skin'; if (t.hex) b.style.background = t.hex; b.setAttribute('aria-pressed', String(t.on)); b.setAttribute('aria-label', `Skin tone: ${t.name}`); b.title = t.name; list.append(b); }
      out.push(row); }
    skins.replaceChildren(...out);
  }
  function renderViews() {
    renderAngles(); renderForms();
    views.replaceChildren(...WARDROBE.modes.map((m) => { const b = btn(WARDROBE.labels[m], () => { if (mode === m) return; mode = m; lastMode = m; failed = false; build(); }); b.setAttribute('aria-pressed', String(mode === m)); if (m === 'close' && failed) b.title = 'Not available here'; return b; }));
    hands.hidden = mode !== 'close'; // the sprite holds one pose
    hands.replaceChildren(el('span', 'wardrobe-label', 'In hand'), ...[[false, 'Weapon'], [true, 'Tool']].map(([t, label]) => { const b = btn(label, () => { tool = t; lastTool = t; renderViews(); dirty = true; }); b.setAttribute('aria-pressed', String(tool === t)); return b; }));
  }
  function renderPresets() {
    const lines = wardrobePresetLines(save), active = save?.magicSkills?.preset || 0, row = el('div', 'wardrobe-preset-row');
    row.append(el('span', 'wardrobe-label', 'Preset'), ...[0, 1].map((i) => { const b = btn(`${i + 1}`, () => { if (active !== i) { const r = ctx.swapPreset(); ctx.note?.(r?.message || ''); refresh(); } }); b.setAttribute('aria-pressed', String(active === i)); b.setAttribute('aria-label', `Preset ${i + 1}`); return b; }));
    const list = el('ul', 'wardrobe-preset-lines'); for (const t of lines) list.append(el('li', '', t)); list.append(el('li', 'wardrobe-hint', 'Armour is shared by both presets.'));
    presets.replaceChildren(row, list);
  }
  function renderSwap() {
    const groups = wardrobeOwned(save, ctx.sling?.()); swap.replaceChildren();
    for (const g of groups) {
      const box = el('div', 'wardrobe-group'), h = el('h3', '', g.label), list = el('div', 'wardrobe-items'); box.dataset.slot = g.slot;
      if (!g.items.length) list.append(el('p', 'wardrobe-hint', 'Nothing carried.'));
      for (const entry of g.items) {
        const on = entry.source === 'equipped', b = btn('', () => { if (on) return; const r = wardrobeEquip(entry, ctx.equip); if (r === false || r?.ok === false) { ctx.note?.(r?.message || 'That cannot be equipped now.'); return; } if (r?.message) ctx.note?.(r.message); refresh(); });
        b.className = `wardrobe-item tier-${itemTier(entry.item)}`; b.dataset.source = entry.source; if (on) b.setAttribute('aria-current', 'true');
        b.append(el('strong', '', pieceName(entry.item)), el('small', '', on ? 'Equipped' : entry.source === 'sling' ? `${itemTier(entry.item)} · sling` : itemTier(entry.item)));
        list.append(b);
      }
      box.append(h, list); swap.append(box);
    }
  }
  function refresh() { if (trying) tryOn(trying); renderPresets(); renderSwap(); renderSkins(); renderForms(); dirty = true; }
  function dispose() { if (!alive) return; alive = false; if (raf) win.cancelAnimationFrame(raf); raf = 0; observer?.disconnect(); observer = null; releaseGL(); canvas = null; c2d = null; }
  build(); refresh();
  raf = win.requestAnimationFrame(loop);
  return { dispose, refresh, get mode() { return mode; }, get yaw() { return yaw; }, turnTo(a) { yaw = 0; turn(a); }, get alive() { return alive; }, get trying() { return trying; }, tryOn };
}
