// Pure player form facts and read-only selection. No mesh, Game or renderer dependencies.
// Double Major (2026-12-12): Ember Form in either active-skill slot. A local copy of items.ts activeSkill: importing items.ts here
// pulls its whole graph into the Close View cut path (moonbeam-close-cuts measures that path's heap).
const emberRecord = (save) => { const m = save?.magicSkills; if (!m) return null; const a = m.active; if (a && a.id === "ember-form" && Number(a.remaining) > 0) return a; const b = m.active2; return b && b.id === "ember-form" && Number(b.remaining) > 0 ? b : null; };
import { TOOL_ACTION_TIMING, TOOL_USE_STARTUP_MS } from './action-motion.js?v=r1554-8045d416e34a';
import { PRIMARY_SWINGS, swingStep, sampleSwing } from './melee-swing.js?v=r1554-8045d416e34a';
import { WHIP_MOTION } from './drivers-whip.js?v=r1554-8045d416e34a'; // the whip's Close View clock (its cock, crack and follow-through shares)
const RIGHT_HAND = Object.freeze({ grip: 'leftSocket', free: 'rightSocket' });
const LEFT_HAND = Object.freeze({ grip: 'rightSocket', free: 'leftSocket' });
// Close View held gear, presentation only (Tim, 2026-11-11: every sword in the left hand,
// guns and tools in the right, tools a little smaller, Rift Bombard and Blunderbuss held
// two-handed like a rifle while firing). `hand` is the DISPLAYED anatomical hand. Source
// labels are retained: in the existing projection source-left (leftSocket, native swing +2,
// recipe/model +Y) is the displayed anatomical right, so a right-hand item uses leftSocket.
// `scale` multiplies the imported .82 recipe conversion and the native baked tool recipe.
// `grip`: 'one' one-handed, 'rifle' trigger hand plus a support hand under the barrel while
// firing, 'pike' the existing two-handed polearm frame.
export const CLOSE_VIEW_HELD_GEAR = Object.freeze({
  moonbeam: Object.freeze({ hand: 'left', scale: 1, grip: 'one' }),
  greatbow: Object.freeze({ hand: 'left', scale: 1, grip: 'one' }), // the Greatbow (2026-12-09): in the displayed left hand, the right draws (greatbow-view.ts)
  'greatbow-drawn': Object.freeze({ hand: 'left', scale: 1, grip: 'one' }),
  'trephining-blade': Object.freeze({ hand: 'left', scale: 1, grip: 'one' }), // the Trephining Blade (2026-12-17): where every primary sword is
  'injector': Object.freeze({ hand: 'right', scale: .9, grip: 'one' }), // the Injector (2026-12-17): the hand crossbow in the right hand
  'architects-compass': Object.freeze({ hand: 'right', scale: 1, grip: 'one' }), // the Architect's Compass (2026-12-12): reverse grip, like a karambit (architects-compass-view.ts)
  moonphase: Object.freeze({ hand: 'left', scale: 1, grip: 'one' }),
  melee: Object.freeze({ hand: 'left', scale: 1, grip: 'one' }),
  ascetic: Object.freeze({ hand: 'left', scale: 1, grip: 'one' }),
  atlas: Object.freeze({ hand: 'left', scale: 1, grip: 'one' }), // the Atlas Stone (2026-12-03): nothing in hand, no mesh; the stone rolls behind her (atlas-stone.ts) // the Ascetic's Headdress (2026-11-30): nothing in hand, no mesh; listed so every primary has a held entry (the grip is the one an unlisted kind already got)
  'salvage-blade': Object.freeze({ hand: 'left', scale: 1, grip: 'one' }),
  'fourfold-daggers': Object.freeze({ hand: 'left', scale: 1, grip: 'paired' }), // 2026-11-14: a dagger in each hand (close-view-models.ts writeCloseViewHeroGear draws one on each socket)
  'verge-cleaver': Object.freeze({ hand: 'left', scale: 1, grip: 'one' }),
  'quandrix-staff': Object.freeze({ hand: 'left', scale: 1, grip: 'one' }), // a primary: held where every primary is (2026-11-13)
  'cinder-pike': Object.freeze({ hand: 'left', scale: 1, grip: 'pike' }),
  'charnel-censer': Object.freeze({ hand: 'left', scale: 1, grip: 'one' }), // the Charnel Censer (2026-12-30): one-handed, where every primary is
  'rampart-staff': Object.freeze({ hand: 'left', scale: 1, grip: 'pike' }), // the Rampart Staff (2026-12-18): a Bo staff in both hands, the pike's frame
  'drivers-whip': Object.freeze({ hand: 'left', scale: 1, grip: 'one' }), // the Driver's Whip (2026-11-29): one-handed, where every primary is
  'sentinel-rig': Object.freeze({ hand: 'left', scale: 1, grip: 'one' }), // the Sentinel Rig (2026-11-30): its control bracer on the primary hand; the arms ride on her back (close-view.ts)
  'zipcaster': Object.freeze({ hand: 'right', scale: .9, grip: 'one' }), // the Zipcaster (2026-11-30): a launcher pod on the right forearm
  'drivers-whip-out': Object.freeze({ hand: 'left', scale: 1, grip: 'one' }), // the whip while its lash is out (2026-11-30): the grip alone in the same hand, the lash lifted (close-view-companion-models.ts)
  'sky-hammer': Object.freeze({ hand: 'left', scale: 1, grip: 'one' }), // the Sky Crash (2026-11-30): one-handed, carried over the shoulder (close-view-hero.ts skyHammerPose)
  'storm-winder': Object.freeze({ hand: 'right', scale: .85, grip: 'one' }), // the Storm Winder (2026-11-30): the cage in the right hand
  'great-sweep': Object.freeze({ hand: 'right', scale: 1, grip: 'one' }), // 2026-11-14: in the right hand, so it is held beside the primary in the left (close-view-sweep-gear.ts)
  mirage: Object.freeze({ hand: 'left', scale: 1, grip: 'one' }),
  emitter: Object.freeze({ hand: 'right', scale: .8, grip: 'one' }),
  'spark-coil': Object.freeze({ hand: 'right', scale: .8, grip: 'one' }),
  'needle-caster': Object.freeze({ hand: 'right', scale: .8, grip: 'one' }),
  'nunchaku': Object.freeze({ hand: 'right', scale: .9, grip: 'one' }), // the Nunchaku (2026-12-07): the pair in the right hand, beside the fists
  'plague-mines': Object.freeze({ hand: 'right', scale: .9, grip: 'one' }), // Plague Mines (2026-11-29): a pod in the right hand
  carbine: Object.freeze({ hand: 'right', scale: .8, grip: 'one' }), // the Spark Coil's upgraded form, compact; in the right hand, shouldered with the left on the fore-end by CARBINE_HOLD (not the rifle raise)
  'lumen-spindle': Object.freeze({ hand: 'right', scale: .8, grip: 'one' }),
  'rift-bombard': Object.freeze({ hand: 'right', scale: .78, grip: 'rifle' }),
  blunderbuss: Object.freeze({ hand: 'right', scale: .8, grip: 'rifle' }),
  hammer: Object.freeze({ hand: 'right', scale: .85, grip: 'one' }),
  'orrery-tap': Object.freeze({ hand: 'right', scale: .85, grip: 'one' }),
  'orrery-release': Object.freeze({ hand: 'right', scale: .85, grip: 'one' }),
});
// Rifle-grip tuning (imported source space, metres of the fitted rig; native recipe radians).
// raise: added to the accepted tool motion's shoulder-relative target (negative up lowers it) (side is toward the
// body's centre line), weighted by its raise envelope. support: the point the support hand
// takes, along the barrel from the grip in recipe units (.79 = grip) and below it.
export const CLOSE_VIEW_RIFLE_GRIP = Object.freeze({
  // Tim 2026-11-11: the Bombard is held low, two hands on it down by the hip/waist, muzzle forward.
  'rift-bombard': Object.freeze({ raise: Object.freeze([.07, -.26, -.12]), pitch: 0, support: Object.freeze([1.20, .045]), supportYaw: .55, supportPitch: -.35, nativeRaise: -.35, nativeReach: .92, nativeInward: .55 }),
  blunderbuss: Object.freeze({ raise: Object.freeze([.11, .19, -.06]), pitch: .10, support: Object.freeze([1.22, .04]), supportYaw: .55, supportPitch: -.35, nativeRaise: .28, nativeReach: .92, nativeInward: .55 }),
});
// The Carbine shouldered (Tim, 2026-11-14: "when you're charging it, the character's arm just kind of wiggles... his arms should
// just be held steady"; "use 2 hands; instead of holding it down by the hip, it should be up at the shoulder, like a cheek
// weld"). Whenever the Carbine is in hand in Close View (carried, charging, firing) it is held one fixed way, never by the
// simple-tool raise envelope that each charge restamp restarted (the wiggle): the stock's butt in the right shoulder pocket,
// the barrel level and forward along the aim, the right hand on the grip, the left under the fore-end and the cheek down on
// the stock. Presentation only: the beam, its aim and its hit are game.ts carbineFire's. Source space: [side, up, forward],
// side +1 toward the gun hand's outside; lengths in arm reaches from the gun shoulder unless noted.
//   butt: where the stock's butt (CLOSE_VIEW_HERO_WEAPON_FORM.carbine.stock[0]) sits; the grip follows along the barrel.
//   yaw, pitch: the barrel's turn in toward the centre line and its tilt up (radians; 0, 0 is straight ahead and level).
//   support: the left hand's point along the barrel in recipe units (.79 = the grip) and how far below it (source units);
//     supportYaw, supportPitch: its grip frame (as CLOSE_VIEW_RIFLE_GRIP).
//   head: the cheek weld: `roll` toward the stock, `nod` down onto it, `turn` toward the gun side (radians, the head node).
//   recoil: each shot's kick on the accepted record's clock (0..1): it peaks at `peak` and has settled by `end`, the butt
//     driven `back` (arm reaches) and the muzzle up `rise` (radians); Reduced Motion keeps `reduced` of it.
export const CARBINE_HOLD = Object.freeze({
  butt: Object.freeze([-.17, .12, .07]), yaw: .05, pitch: 0,
  support: Object.freeze([1.04, .035]), supportYaw: .55, supportPitch: -.30,
  head: Object.freeze({ roll: .22, nod: .16, turn: .10 }),
  recoil: Object.freeze({ peak: .05, end: .40, back: .05, rise: .07, reduced: .4 }),
});
// The kick of one shot at record progress p (0 before and after it: the hold returns exactly to the shouldered pose).
export function carbineRecoil(p, reducedMotion = false) {
  const R = CARBINE_HOLD.recoil, x = Number(p);
  if (!Number.isFinite(x) || x <= 0 || x >= R.end) return 0;
  const k = x < R.peak ? cutSmooth(x / R.peak) : 1 - cutSmooth((x - R.peak) / (R.end - R.peak));
  return k * (reducedMotion ? R.reduced : 1);
}
export const closeViewHeldGear = (profile) => Object.hasOwn(CLOSE_VIEW_HELD_GEAR, profile) ? CLOSE_VIEW_HELD_GEAR[profile] : null;
export const closeViewHeldHand = (profile) => closeViewHeldGear(profile)?.hand ?? 'left';
export const closeViewHeldScale = (profile) => closeViewHeldGear(profile)?.scale ?? 1;
// Which socket holds the FINAL held owner and which hand is free. Unknown profiles keep the
// established left-hand (source rightSocket) grip. `stage` is accepted for older callers;
// every Verge Cleaver record now resolves to the same left-hand grip.
export function closeViewHandRoles(finalProfile) {
  return closeViewHeldHand(finalProfile) === 'right' ? RIGHT_HAND : LEFT_HAND;
}
export function cleaverHandRoles(finalProfile, stage = null) {
  return closeViewHandRoles(finalProfile);
}
const cutSmooth = x => { x = Math.max(0, Math.min(1, x)); return x*x*(3-2*x); };
const unit = value => Math.max(0, Math.min(1, Number(value)||0));
export function sampleDrinkPose(phase=0,reducedMotion=false,out={}) {
  const p=unit(phase),lift=p<.34?cutSmooth(p/.34):p<.66?1:1-cutSmooth((p-.66)/.34);
  out.weight=lift;out.sip=p>=.34&&p<=.66?cutSmooth((p-.34)/.12)*(1-cutSmooth((p-.54)/.12)):0;
  out.arm=lift*(reducedMotion?.72:1);out.head=lift*(reducedMotion?.55:1);return out;
}
export function cacheReachWeight(phase, reducedMotion = false) {
  const p = unit(phase);
  const reach = p < .38 ? cutSmooth(p / .38) : p < .57 ? 1 : 1 - cutSmooth((p - .57) / .43);
  return reach * (reducedMotion ? .6 : 1);
}
export function chestOpenWeight(phase, reducedMotion = false) {
  const p = unit(phase);
  const reach = p < .32 ? cutSmooth(p / .32) : p < .65 ? 1 : 1 - cutSmooth((p - .65) / .35);
  return reach * (reducedMotion ? .6 : 1);
}
export function sampleShovelDigPose(phase, reducedMotion = false, out = {}) {
  const p=unit(phase),down=cutSmooth(p/.34),recover=cutSmooth((p-.68)/.32),hold=down*(1-recover),lever=cutSmooth((p-.34)/.20)*(1-cutSmooth((p-.58)/.10)),scale=reducedMotion?.68:1;
  out.weight=hold*scale;out.down=down*(1-recover)*scale;out.lever=lever*scale;out.recover=recover;return out;
}
export function stonePlaceWeight(phase, reducedMotion = false) {
  const p=unit(phase),weight=p<.38?cutSmooth(p/.38):1-cutSmooth((p-.58)/.42);
  return weight*(reducedMotion?.62:1);
}
// Accepted Stage 10b descriptors share one contact clock across native, imported and
// reduced-motion presentation.  This sampler is deliberately geometry-only so the
// renderer can also use it for a bounded weapon trail without inventing another timer.
export function sampleMeleeActionPose(action, progress = 0, variant = 1, fistLead = 'right') {
  if(action?.v===3&&action.kind==='verge-cleaver'&&action.move==='swing')return sampleSwingActionPose(action,progress);
  if(action?.v===3&&action.kind==='fourfold-daggers'&&action.move==='swing')return sampleDaggerActionPose(action,progress);
  const cleaver=action?.v===1&&action.kind==='verge-cleaver'&&action.move==='cleaver';
  const quickCleaver=action?.v===2&&action.kind==='verge-cleaver'&&action.move==='cleaver';
  const fists=action?.v===1&&action.kind==='iron-fists'&&['dash','jab','uppercut'].includes(action.move);
  const duration=Number(action?.durationMs),contactMs=Number(action?.contactMs);
  if((!cleaver&&!quickCleaver&&!fists)||!Number.isFinite(duration)||duration<=0||!Number.isFinite(contactMs)||contactMs<0||contactMs>duration)return null;
  const p=unit(progress),contact=unit(contactMs/duration),before=contact>0?cutSmooth(p/contact):1;
  const followEnd=Math.min(1,contact+Math.max(.12,(1-contact)*.38));
  const follow=p<=contact?0:cutSmooth((p-contact)/Math.max(.001,followEnd-contact));
  const recovery=p<=followEnd?0:cutSmooth((p-followEnd)/Math.max(.001,1-followEnd));
  const weight=(p<=contact?before:1-recovery),drive=before*(1-.28*follow)*(1-recovery);
  const step=Math.max(1,Math.min(4,Math.trunc(Number(variant))||1));
  const up=step===1||step===3,diagonal=quickCleaver?(step===2?-1:1):(step>2?-1:1);
  const travel = p <= contact ? .72 * before : Math.min(1, .72 + .28 * follow);
  const openingLead=fistLead==='left'?-1:1,lead=action.move==='jab'?-openingLead:openingLead;
  return Object.freeze({kind:action.kind,actionVersion:action.v,move:action.move,progress:p,contact,phase:p<contact?'windup':p<=followEnd?'follow-through':'recovery',weight,drive,recovery,lead,openingLead,cutIndex:step,
    pitch:quickCleaver?(.10-.18*travel):cleaver?(up?-.72+1.54*travel:.82-1.54*travel):0,
    yaw:(cleaver||quickCleaver)?diagonal*(.30-.62*travel):0,rise:quickCleaver?.18+.12*travel:cleaver?(up?travel:1-travel):0,
    side:(cleaver||quickCleaver)?diagonal*(.13-.27*travel):0,twist:(cleaver||quickCleaver)?diagonal*(.22-.44*travel)*weight:lead*(action.move==='uppercut'?.30:.18)*weight});
}
// Verge Cleaver slashes (Tim, 2026-11-12: "scrap it and start over, just do some standard sword
// slashes"). Presentation only: the accepted quick action (CLOSE_VIEW_MELEE_TIMING.cleaverQuick)
// owns the clock and its contact; nothing here moves a hit. Each step is a short wind-up from the
// hip carry (guard), one fast swing around a pivot in front of the chest that crosses the strike
// zone at contact, a follow-through and a recovery back to guard.
// Character frame: [side, up, forward], side +1 toward the sword hand. Lengths are in arm reaches
// from the sword shoulder. The blade turns in one plane: at angle 0 (contact) it points along
// `ref`; positive angles move it along `travel`. The flat stays in the swing plane, so an edge leads;
// `edge` picks which (both are bright bevels) to match the hand at guard: no wrist roll. Angles in degrees.
// `twist` (chest toward the sword side, radians) and `lean` (forward) run from the wind-up to the
// end of the follow-through.
export const CLOSE_VIEW_CLEAVER_SLASH_TIMING = Object.freeze({
  windup: .45, // wind-up ends at this fraction of the contact time
  follow: .30, // follow-through ends this fraction of the post-contact time after contact
  reducedBody: .55, // reduced motion keeps the blade arc, with less body motion
});
// Tim, 2026-11-13: the combo is three wide, sweeping, level swings: across, back, then across again,
// the last the widest and weightiest. Every plane is level (`ref` and `travel` have no up component),
// so the blade and its tip hold one height through the sweep; the body turns into each one.
export const CLOSE_VIEW_CLEAVER_SLASHES = Object.freeze([
  // 1: forehand, from the sword side across the front to the far side, at chest height.
  Object.freeze({ name: 'forehand', pivot: Object.freeze([-.30, -.24, .36]), hand: .46,
    ref: Object.freeze([-.06, 0, 1]), travel: Object.freeze([-1, 0, 0]), from: -100, to: 80, edge: -1,
    twist: Object.freeze([.32, -.30]), lean: Object.freeze([-.02, .10]), guard: .30 }),
  // 2: backhand, from the far side back across to the sword side, at the same height.
  Object.freeze({ name: 'return', pivot: Object.freeze([-.30, -.24, .36]), hand: .46,
    ref: Object.freeze([-.06, 0, 1]), travel: Object.freeze([1, 0, 0]), from: -100, to: 78, edge: 1,
    twist: Object.freeze([-.32, .30]), lean: Object.freeze([.02, .08]), guard: .24 }),
  // 3: finisher, across again a little lower and much wider: drawn further back behind the sword
  // side, carried further round past the far side, with the biggest body turn and lean.
  Object.freeze({ name: 'finisher', pivot: Object.freeze([-.30, -.32, .36]), hand: .48,
    ref: Object.freeze([-.06, 0, 1]), travel: Object.freeze([-1, 0, 0]), from: -125, to: 100, edge: -1,
    twist: Object.freeze([.50, -.48]), lean: Object.freeze([-.04, .16]), guard: .36 }),
]);
// Weighted swings (melee-swing.ts, 2026-11-14): the Close View pose of each step, driven by the same sampler as the hit.
// Same format as CLOSE_VIEW_CLEAVER_SLASHES. The hit's arc (PRIMARY_SWINGS from..to) maps linearly onto this plane's
// from..to, so the blade crosses the aim when the hit does; the wind-up cock and the follow-through overshoot carry the
// blade past both ends. 1: a high forehand diagonal, from high on the sword side down across to the far hip. 2: a flat
// backhand. 3: an overhead finisher, raised over the head and brought down across the front to bury low.
export const CLOSE_VIEW_SWING_SLASHES = Object.freeze([
  Object.freeze({ name: 'swing-forehand', pivot: Object.freeze([-.30, -.16, .36]), hand: .47,
    ref: Object.freeze([-.06, 0, 1]), travel: Object.freeze([-1, -.65, 0]), from: -100, to: 82, edge: -1,
    twist: Object.freeze([.48, -.42]), lean: Object.freeze([-.05, .15]), guard: .34 }),
  Object.freeze({ name: 'swing-backhand', pivot: Object.freeze([-.30, -.24, .36]), hand: .46,
    ref: Object.freeze([-.06, 0, 1]), travel: Object.freeze([1, 0, 0]), from: -96, to: 80, edge: 1,
    twist: Object.freeze([-.44, .38]), lean: Object.freeze([.02, .12]), guard: .26 }),
  Object.freeze({ name: 'swing-finisher', pivot: Object.freeze([-.24, -.08, .30]), hand: .50,
    ref: Object.freeze([-.06, 0, 1]), travel: Object.freeze([-.40, -1, 0]), from: -125, to: 64, edge: -1,
    twist: Object.freeze([.58, -.40]), lean: Object.freeze([-.12, .34]), guard: .42 }),
]);
// The slash sample for a weighted swing at its own clock (ms at tempo 1). Same output fields as sampleCleaverSlash.
export function sampleSwingSlash(step, elapsedMs, out = {}) {
  const st = swingStep(PRIMARY_SWINGS['verge-cleaver'], step), spec = CLOSE_VIEW_SWING_SLASHES[Math.max(1, Math.min(3, Math.trunc(Number(step)) || 1)) - 1];
  const s = sampleSwing(st, elapsedMs, 1, out.sample || (out.sample = {})), k = (s.angle - st.from) / ((st.to - st.from) || 1), rad = Math.PI / 180;
  out.spec = spec; out.weight = s.weight; out.angle = (spec.from + (spec.to - spec.from) * k) * rad; out.phase = s.phase;
  out.swing = k; out.windEnd = s.times.windEnd / st.recoveryMs; out.contact = s.times.windEnd / st.recoveryMs; out.followEnd = s.times.followEnd / st.recoveryMs;
  return out;
}
function sampleSwingActionPose(action, progress) {
  const st = swingStep(PRIMARY_SWINGS['verge-cleaver'], action.step), tempo = Number(action.tempo) || 1, duration = Number(action.durationMs);
  if (!st || !Number.isFinite(duration) || duration <= 0) return null;
  const p = unit(progress), e = p * duration / tempo, s = sampleSwing(st, e, 1), T = s.times, k = Math.max(-.2, Math.min(1.2, (s.angle - st.from) / ((st.to - st.from) || 1)));
  const travel = Math.max(0, Math.min(1, k)), dir = st.to > st.from ? 1 : -1, w = s.weight;
  return Object.freeze({ kind: 'verge-cleaver', actionVersion: 3, move: 'swing', progress: p, contact: unit(T.windEnd / st.recoveryMs), phase: s.phase === 'active' ? 'swing' : s.phase === 'follow' ? 'follow-through' : s.phase === 'recover' || s.phase === 'done' ? 'recovery' : 'windup',
    weight: w, drive: w * (s.phase === 'windup' || s.phase === 'hold' ? .3 : 1), recovery: s.phase === 'recover' ? 1 - w : s.phase === 'done' ? 1 : 0, lead: 1, openingLead: 1, cutIndex: Math.trunc(Number(action.step)) || 1, elapsedMs: e,
    pitch: (action.step === 3 ? .30 - .62 * travel : .10 - .18 * travel), yaw: dir * (.30 - .62 * travel), rise: action.step === 3 ? .55 - .45 * travel : .18 + .12 * travel,
    side: dir * (.13 - .27 * travel), twist: dir * (.26 - .52 * travel) * w });
}
// The Fourfold Daggers' cuts (melee-swing.ts PRIMARY_SWINGS['fourfold-daggers'], 2026-11-14): the pose of each hand, driven by
// the same sampler as the hit. Each cut is a level arc in front of the chest around its own shoulder; the blade heads where
// the hit's blade heads (angle 0 along the aim, positive toward the displayed right), wind-up cock and follow-through
// included, so the two hands' cuts cross in an X in front of the Wayfarer. Character frame [right, up, forward] in arm
// reaches from that hand's shoulder: `pivot` (x mirrored for the left hand), `hand` the arc's radius; `guard` the hand not
// cutting, held up in front of its own shoulder with its blade forward; `pitch` the blade's tilt (radians, + up); `twist`
// the chest's turn into the cut at full sweep and `lean` forward (radians). Presentation only.
// The Driver's Whip's three lashes (2026-11-30, the whip's visual passes; drivers-whip.ts WHIP_MOTION.close): the whip hand's
// path, presentation only (the S strikes at the press). Per step three marks, `cock` (reached at WHIP_MOTION.close.at.cock),
// `crack` (at .crack: the arm out as the lash unrolls to its tip) and `follow` (at .follow), then home to the carry by the
// record's end. Each mark: `hand` [toward the whip arm's side, up, forward] in arm reaches from the whip shoulder; the grip's
// `yaw` (radians; + turns its end toward the whip arm's side, 0 down the aim) and `pitch` (+ up; past a quarter turn it points
// back over the shoulder); the chest's `twist` (+ toward the whip side) and `lean` (+ forward). The forehand comes from behind
// the whip shoulder across the front, the backhand from across the chest back out, the crack from high over the shoulder
// straight down the aim. Reduced motion keeps the hand's whole path (as the Cleaver and daggers keep their arcs) with
// `reducedBody` of the body's turn and lean.
export const CLOSE_VIEW_WHIP_THROWS = Object.freeze({
  reducedBody: .55,
  steps: Object.freeze([
    Object.freeze({ name: 'forehand',
      cock: Object.freeze({ hand: Object.freeze([.62, .22, -.18]), yaw: 2.3, pitch: .35, twist: .38, lean: -.04 }),
      crack: Object.freeze({ hand: Object.freeze([.16, -.08, .92]), yaw: .05, pitch: -.38, twist: -.12, lean: .10 }),
      follow: Object.freeze({ hand: Object.freeze([-.42, -.34, .58]), yaw: -1.15, pitch: -.62, twist: -.36, lean: .14 }) }),
    Object.freeze({ name: 'backhand',
      cock: Object.freeze({ hand: Object.freeze([-.38, .18, .3]), yaw: -2.0, pitch: .3, twist: -.36, lean: -.02 }),
      crack: Object.freeze({ hand: Object.freeze([.22, -.08, .9]), yaw: -.05, pitch: -.38, twist: .1, lean: .1 }),
      follow: Object.freeze({ hand: Object.freeze([.74, -.24, .36]), yaw: 1.3, pitch: -.55, twist: .34, lean: .12 }) }),
    Object.freeze({ name: 'overhead crack',
      cock: Object.freeze({ hand: Object.freeze([.18, .98, -.12]), yaw: 0, pitch: 1.95, twist: .12, lean: -.14 }),
      crack: Object.freeze({ hand: Object.freeze([.1, .02, .94]), yaw: 0, pitch: -.45, twist: -.04, lean: .2 }),
      follow: Object.freeze({ hand: Object.freeze([.06, -.42, .62]), yaw: 0, pitch: -1.05, twist: -.06, lean: .24 }) }),
  ]),
});
// The whip hand at record progress `p` (0..1) of lash `step` (1..3): `out` gets hand [3], yaw, pitch, twist, lean and `weight`
// (0 at both ends: the carry). The throw eases in to the crack and out of it; pure, no allocation beyond `out` (made once).
export function sampleWhipThrow(step, p, out = { hand: [0, 0, 0] }) {
  const S = CLOSE_VIEW_WHIP_THROWS.steps[Math.max(1, Math.min(3, Math.trunc(Number(step)) || 1)) - 1], T = WHIP_MOTION.close.at, q = unit(p);
  const w = q < T.cock ? cutSmooth(q / T.cock) : q <= T.follow ? 1 : 1 - cutSmooth((q - T.follow) / (1 - T.follow));
  const a = q < T.crack ? S.cock : S.crack, b = q < T.crack ? S.crack : S.follow, k = q < T.crack ? cutSmooth(Math.max(0, q - T.cock) / (T.crack - T.cock)) : cutSmooth((Math.min(q, T.follow) - T.crack) / (T.follow - T.crack));
  const e = q < T.crack ? k * k : k; // the throw gathers speed into the crack
  out.hand ||= [0, 0, 0]; for (let i = 0; i < 3; i++) out.hand[i] = a.hand[i] + (b.hand[i] - a.hand[i]) * e;
  out.yaw = a.yaw + (b.yaw - a.yaw) * e; out.pitch = a.pitch + (b.pitch - a.pitch) * e; out.twist = a.twist + (b.twist - a.twist) * e; out.lean = a.lean + (b.lean - a.lean) * e;
  out.weight = w; out.phase = q < T.cock ? 'cock' : q < T.crack ? 'throw' : q <= T.follow ? 'follow-through' : 'recovery'; out.name = S.name;
  return out;
}
// The Nunchaku's strike (tool-nunchaku.ts; the triple-A pass, 2026-12-11): the stick hand cocked back with the chest wound
// away from it, a snap that gathers speed into the contact (NUNCHAKU.slash.contactMs after the press, where Close View's blow
// lands), an overshoot past it, a settle back into a high guard, then the carry. Each press alternates: `forehand` (side +1)
// cocks out on the stick's own side and snaps across the body; `backhand` (side -1) cocks across the chest and snaps out.
// Times are ms from the press at the record's own length (`recordMs`, tool-nunchaku.ts NUNCHAKU_VIEW.swing.ms; tests pin both).
// Each key: `hand` the stick hand's target from its shoulder in arm reaches [out (toward its own side; negative crosses the
// body), up, forward]; `yaw`/`pitch` the grip's turn (rad, mirrored onto the right hand by the arm's sign); `twist` the chest's
// turn toward the stick side, `lean` forward, `dip` the knees' give (rad of the hips' pitch). Reduced motion swings the same
// arm arc with `reducedBody` of the body's share, as the whip's lash does. Presentation only: the hit is NUNCHAKU.slash's.
const nunKey = (hand, yaw, pitch, twist, lean, dip) => Object.freeze({ hand: Object.freeze(hand), yaw, pitch, twist, lean, dip });
export const CLOSE_VIEW_NUNCHAKU_STRIKES = Object.freeze({
  recordMs: 240, contactMs: 90, // pinned to NUNCHAKU_VIEW.swing.ms and NUNCHAKU.slash.contactMs (tests/nunchaku-strike-pose.test.ts)
  inMs: 34, cockMs: 58, overMs: 126, guardMs: 176, outMs: 190, // weight in by inMs; cocked at cockMs; snap to contactMs; overshoot to overMs; settle to guardMs; the guard held to outMs, then home
  // Where the blow lands at the press (NUNCHAKU press `contact` 0: Close View outside a building interior, where no action is
  // delayed), the wind-up is cut short so the snap meets the slash card as it sweeps out: in by `inMs`, cocked by `cockMs`, the
  // snap's peak at `contactMs` (the overshoot, settle and guard keep their times).
  quick: Object.freeze({ inMs: 14, cockMs: 22, contactMs: 48 }),
  overArc: .35, // `arc` past the contact at the overshoot's peak (a share of the cock-to-contact swing)
  reducedBody: .55,
  steps: Object.freeze([
    Object.freeze({ name: 'forehand', side: 1,
      cock: nunKey([.5, .55, -.18], 2.6, 1.2, .6, -.1, .04),
      snap: nunKey([.08, .1, .98], .1, -.35, -.2, .18, .1),
      over: nunKey([-.58, -.3, .56], -1.6, -.9, -.55, .24, .12),
      guard: nunKey([.28, .36, .46], 2.0, .9, -.12, .08, .04) }),
    Object.freeze({ name: 'backhand', side: -1,
      cock: nunKey([-.45, .42, .22], -2.4, 1.0, -.55, -.08, .04),
      snap: nunKey([.22, .08, .98], -.1, -.35, .2, .18, .1),
      over: nunKey([.86, -.2, .4], 1.6, -.8, .55, .22, .12),
      guard: nunKey([.3, .36, .46], 2.0, .9, .12, .08, .04) }),
  ]),
});
const NUN_FIELDS = Object.freeze(['yaw', 'pitch', 'twist', 'lean', 'dip']);
// The stick hand at record progress `p` (0..1, of `durationMs`) of a strike on `side` (+1 forehand, -1 backhand), the blow
// landing `contactMs` after the press (the table's own; under half of it, the `quick` wind-up): `out` gets hand [3], yaw, pitch,
// twist, lean, dip, `weight` (0 at both ends: the carry), `arc` (0 cocked .. 1 at contact .. 1 + overArc at the overshoot ..
// back to 1 in the guard: the swing's own progress), `body` (1, or reducedBody) and `phase`. Pure; writes `out`.
export function sampleNunchakuStrike(side, p, out = { hand: [0, 0, 0] }, reducedMotion = false, durationMs = CLOSE_VIEW_NUNCHAKU_STRIKES.recordMs, contactMs = CLOSE_VIEW_NUNCHAKU_STRIKES.contactMs) {
  const T = CLOSE_VIEW_NUNCHAKU_STRIKES, S = T.steps[side < 0 ? 1 : 0], dur = Number(durationMs) > 0 ? Number(durationMs) : T.recordMs, e = unit(p) * dur;
  const Q = Number(contactMs) >= T.contactMs / 2 ? T : T.quick, inMs = Q.inMs, cockMs = Q.cockMs, hitMs = Q.contactMs;
  const w = e < inMs ? cutSmooth(e / inMs) : e <= T.outMs ? 1 : 1 - cutSmooth((e - T.outMs) / Math.max(1, dur - T.outMs));
  let a = S.cock, b = S.cock, k = 0, phase = 'windup', arc = 0;
  if (e < cockMs) { k = 1 - (1 - e / cockMs) * (1 - e / cockMs); a = b = S.cock; } // into the cock (the weight carries it from the carry)
  else if (e < hitMs) { const u = (e - cockMs) / (hitMs - cockMs); k = u * u * u; a = S.cock; b = S.snap; phase = 'snap'; arc = k; } // the snap gathers speed into the contact
  else if (e < T.overMs) { const u = (e - hitMs) / (T.overMs - hitMs); k = 1 - (1 - u) * (1 - u); a = S.snap; b = S.over; phase = 'overshoot'; arc = 1 + k * T.overArc; } // flung on past it
  else { const u = Math.min(1, (e - T.overMs) / (T.guardMs - T.overMs)); k = cutSmooth(u); a = S.over; b = S.guard; phase = e < T.guardMs ? 'settle' : e <= T.outMs ? 'guard' : 'recovery'; arc = 1 + (1 - k) * T.overArc; } // caught and settled into the guard
  out.hand ||= [0, 0, 0]; for (let i = 0; i < 3; i++) out.hand[i] = a.hand[i] + (b.hand[i] - a.hand[i]) * k;
  for (let i = 0; i < NUN_FIELDS.length; i++) { const f = NUN_FIELDS[i]; out[f] = a[f] + (b[f] - a[f]) * k; }
  out.weight = w; out.arc = arc; out.phase = phase; out.name = S.name; out.side = S.side; out.body = reducedMotion ? T.reducedBody : 1;
  return out;
}
export const CLOSE_VIEW_DAGGER_CUTS = Object.freeze({
  pivot: Object.freeze([-.12, -.30, .26]), hand: .44, pitch: .10,
  guard: Object.freeze({ hand: Object.freeze([-.06, -.26, .36]), yaw: -.12, pitch: .55 }),
  twist: .30, lean: .10, reducedBody: .55,
});
const DAGGER_SAMPLE = {}; // scratch: the sampler writes into it
function sampleDaggerActionPose(action, progress) {
  const spec = PRIMARY_SWINGS['fourfold-daggers'], st = swingStep(spec, action.step), tempo = Number(action.tempo) || 1, duration = Number(action.durationMs);
  if (!st || !Number.isFinite(duration) || duration <= 0) return null;
  const p = unit(progress), e = p * duration / tempo, s = sampleSwing(st, e, 1, DAGGER_SAMPLE), T = s.times;
  return Object.freeze({ kind: 'fourfold-daggers', actionVersion: 3, move: 'swing', progress: p, contact: unit(T.windEnd / st.recoveryMs), phase: s.phase === 'active' ? 'swing' : s.phase === 'follow' ? 'follow-through' : s.phase === 'recover' || s.phase === 'done' ? 'recovery' : 'windup',
    weight: s.weight, drive: s.weight, recovery: s.phase === 'recover' ? 1 - s.weight : s.phase === 'done' ? 1 : 0, lead: Math.sign(st.side) || 1, openingLead: 1, cutIndex: Math.trunc(Number(action.step)) || 1, elapsedMs: e,
    angle: s.angle * Math.PI / 180, sweep: s.sweep, hand: Math.sign(st.side) || 1, pair: !!st.pair });
}
// Clock sampler for one slash step at accepted action progress p (0..1) with the accepted contact
// fraction. Writes into `out` (no allocation): weight (guard 0 .. slash 1), angle (radians, 0 at
// contact), swing (0 at the wind-up pose .. 1 at the end of the follow-through), phase. While the
// weight is below 1 (wind-up, recovery) the renderer turns the blade in the slash plane from the
// guard angle toward `angle` by the weight, so it is raised through the front and never spun round.
export function sampleCleaverSlash(step, progress, contact, out = {}) {
  const spec = CLOSE_VIEW_CLEAVER_SLASHES[Math.max(1, Math.min(3, Math.trunc(Number(step)) || 1)) - 1], T = CLOSE_VIEW_CLEAVER_SLASH_TIMING;
  const p = unit(progress), c = Math.max(.02, Math.min(.98, Number.isFinite(contact) ? contact : .3));
  const windEnd = c * T.windup, followEnd = c + (1 - c) * T.follow, rad = Math.PI / 180;
  let angle, weight, phase;
  if (p < windEnd) { weight = cutSmooth(p / windEnd); angle = spec.from * rad; phase = 'windup'; }
  else if (p < c) { const u = (p - windEnd) / (c - windEnd); weight = 1; angle = spec.from * rad * (1 - u * u); phase = 'swing'; }
  else if (p < followEnd) { const v = 1 - (p - c) / (followEnd - c); weight = 1; angle = spec.to * rad * (1 - v * v); phase = 'follow-through'; }
  else { weight = p >= 1 ? 0 : 1 - cutSmooth((p - followEnd) / (1 - followEnd)); angle = spec.to * rad; phase = 'recovery'; }
  out.spec = spec; out.weight = weight; out.angle = angle; out.phase = phase;
  out.swing = (angle - spec.from * rad) / ((spec.to - spec.from) * rad);
  out.windEnd = windEnd; out.contact = c; out.followEnd = followEnd;
  return out;
}
// The in-plane angle of a character-frame blade direction (the guard), kept inside [from, to].
export function cleaverSlashAngle(spec, x, y, z) {
  const r = spec.ref, t = spec.travel, rl = Math.hypot(r[0], r[1], r[2]) || 1;
  const rx = r[0] / rl, ry = r[1] / rl, rz = r[2] / rl, along = t[0] * rx + t[1] * ry + t[2] * rz;
  const tx = t[0] - along * rx, ty = t[1] - along * ry, tz = t[2] - along * rz, rad = Math.PI / 180;
  const a = Math.atan2((x * tx + y * ty + z * tz) / (Math.hypot(tx, ty, tz) || 1), x * rx + y * ry + z * rz);
  return Number.isFinite(a) ? Math.max(spec.from * rad, Math.min(spec.to * rad, a)) : 0;
}
// Blade direction and leading edge (unit vectors, character frame) at a slash angle.
// `out` holds six numbers: direction [0..2], edge [3..5].
export function cleaverSlashBlade(spec, angle, out = new Float64Array(6)) {
  const r = spec.ref, t = spec.travel, rl = Math.hypot(r[0], r[1], r[2]) || 1;
  const rx = r[0] / rl, ry = r[1] / rl, rz = r[2] / rl, along = t[0] * rx + t[1] * ry + t[2] * rz;
  let tx = t[0] - along * rx, ty = t[1] - along * ry, tz = t[2] - along * rz; const tl = Math.hypot(tx, ty, tz) || 1; tx /= tl; ty /= tl; tz /= tl;
  const c = Math.cos(angle), s = Math.sin(angle), e = spec.edge < 0 ? -1 : 1;
  out[0] = rx * c + tx * s; out[1] = ry * c + ty * s; out[2] = rz * c + tz * s;
  out[3] = e * (tx * c - rx * s); out[4] = e * (ty * c - ry * s); out[5] = e * (tz * c - rz * s);
  return out;
}
// Great Sweep (Tim, 2026-11-12: "he takes the Great Sweep out and does a full sweeping animation when
// you attack with it... and then he just keeps holding the Great Sweep until you attack with something
// else"; later the same day: "when he uses the tool in its standard form it should be a 360° sweep
// around you"). Presentation only: the accepted tool action (TOOL_ACTION_TIMING / TOOL_USE_STARTUP_MS)
// owns the clock and the hit; nothing here moves a hit. The hit is a circle all round the Wayfarer for
// the effect's life (BRAWLER['great-sweep']: radius 2.4, lifetime .3 s), so the use is one full turn:
// a short wind-up with the blade drawn back behind the sweep shoulder and the body turned against the
// turn, then the Wayfarer spins once round with the blade held level and straight out to the sweep
// side while the effect lives, a short follow-through across the front, and back to the carry.
// The blade lives in one swing plane around a pivot in front of the chest. Character frame:
// [side, up, forward], side +1 toward the sweep hand. Lengths are in arm reaches from the sweep
// shoulder. At angle 0 the blade points along `ref`; positive angles move it along `travel`. The flat
// lies in the plane and the edge leads (`edge`), so the wrist never rolls. In-plane angles: `from`
// (wind-up), `out` (held through the turn), `to` (follow-through end), degrees. `spin` is the body's
// own turn about the vertical, degrees: `windup` against the turn, then `turn` (one revolution) across
// the arc; positive spin carries the blade the same way as positive plane angles, so the tip only ever
// moves one way round. `twist` (chest leading into the turn, radians) and `lean` (forward) peak mid-turn
// and are zero at its ends; `guard` lifts the free arm. Data, so a later change can make the hit follow it.
export const CLOSE_VIEW_GREAT_SWEEP = Object.freeze({
  pivot: Object.freeze([-.34, -.30, .30]), hand: .50,
  ref: Object.freeze([0, -.06, 1]), travel: Object.freeze([-1, -.04, 0]), from: -112, out: -95, to: -55, edge: 1,
  spin: Object.freeze({ windup: -18, turn: 360 }),
  // The turn runs from the release (startup) for the sweep effect's life (BRAWLER['great-sweep'].lifetime),
  // the follow-through for `followMs`, then the carry returns by the end of the accepted action.
  swingMs: 300, followMs: 120,
  twist: -.26, lean: .10, guard: .30, reducedBody: .55,
  // Held carry between uses: the hand low at the sweep hip and the long blade out forward and down, its
  // flat toward the camera behind and above. `hand` is from the shoulder, `blade` and `edge` directions.
  // 2026-11-14 (Tim: "resting on his right shoulder like a huge sword, blade up and back over the shoulder, hand at the grip by
  // the shoulder"): the hand just in front of and below the shoulder, the long handle laid back over it, the broken blade up behind.
  carry: Object.freeze({ hand: Object.freeze([.10, -.32, .30]), blade: Object.freeze([-.05, .55, -.83]), edge: Object.freeze([1, .1, 0]) }),
});
// Clock sampler for one Great Sweep use at accepted elapsed ms. `startupMs` is the accepted release
// offset (the stored toolUse startup, or the nominal TOOL_USE_STARTUP_MS for a record without one) and
// `durationMs` the accepted action length; a record shorter than the table scales the arc with it.
// Writes into `out` (no allocation): weight (carry 0 .. arc 1), angle (radians in the plane), spin
// (body turn, radians; a whole turn is the same facing), sweep (the blade's heading round the body,
// spin + angle, radians, never decreasing through a use), swing (0 at the wind-up .. 1 at the end of
// the turn) and phase. The weight is 0 at both ends: the carry.
export function sampleGreatSweep(elapsedMs, startupMs = TOOL_USE_STARTUP_MS['great-sweep'], durationMs = TOOL_ACTION_TIMING['great-sweep'].durationMs, out = {}) {
  const S = CLOSE_VIEW_GREAT_SWEEP, T = TOOL_ACTION_TIMING['great-sweep'], rad = Math.PI / 180;
  const D = Number.isFinite(durationMs) && durationMs > 0 ? durationMs : T.durationMs, k = Math.min(1, D / T.durationMs);
  const st = Math.max(1e-3, Math.min(D * .5, Number.isFinite(startupMs) && startupMs > 0 ? startupMs : TOOL_USE_STARTUP_MS['great-sweep'] * k));
  const e = Math.max(0, Math.min(D, Number.isFinite(elapsedMs) ? elapsedMs : 0));
  const swingEnd = Math.min(D, st + S.swingMs * k), followEnd = Math.min(D, swingEnd + S.followMs * k);
  let weight, angle, spin, swing, phase;
  if (e >= D) { weight = 0; angle = S.to; spin = 0; swing = 1; phase = 'carry'; }
  else if (e < st) { const u = cutSmooth(e / st); weight = u; angle = S.from; spin = S.spin.windup * u; swing = 0; phase = 'windup'; }
  else if (e < swingEnd) { const u = cutSmooth((e - st) / (swingEnd - st)); weight = 1; angle = S.from + (S.out - S.from) * Math.min(1, u * 3); spin = S.spin.windup + (S.spin.turn - S.spin.windup) * u; swing = u; phase = 'swing'; }
  else if (e < followEnd) { weight = 1; angle = S.out + (S.to - S.out) * cutSmooth((e - swingEnd) / Math.max(1e-3, followEnd - swingEnd)); spin = S.spin.turn; swing = 1; phase = 'follow-through'; }
  else { weight = 1 - cutSmooth((e - followEnd) / Math.max(1e-3, D - followEnd)); angle = S.to; spin = S.spin.turn; swing = 1; phase = 'recovery'; }
  out.weight = weight; out.angle = angle * rad; out.spin = spin * rad; out.sweep = (spin + angle) * rad; out.swing = swing; out.phase = phase;
  out.startupMs = st; out.swingEndMs = swingEnd; out.followEndMs = followEnd; out.durationMs = D;
  return out;
}
// Blade direction and leading edge (unit vectors, character frame) at a Great Sweep plane angle:
// the same one-plane math as the Cleaver slashes (cleaverSlashBlade), on the Great Sweep's plane.
// `out` holds six numbers: direction [0..2], edge [3..5].
export function greatSweepBlade(angle, out = new Float64Array(6)) { return cleaverSlashBlade(CLOSE_VIEW_GREAT_SWEEP, angle, out); }
// Character-frame blade tip at an arc angle, in arm reaches from the sweep shoulder, for a blade
// `length` reaches long past the hand. The tip runs on one circle about the pivot.
export function greatSweepTip(angle, length, out = new Float64Array(3)) {
  const S = CLOSE_VIEW_GREAT_SWEEP, b = greatSweepBlade(angle), r = S.hand + Math.max(0, Number(length) || 0);
  for (let k = 0; k < 3; k++) out[k] = S.pivot[k] + r * b[k];
  return out;
}
// The older four-cut Verge Cleaver (cleaverFourPose; Close View where the quick combo is not used,
// such as outdoors, and its native fallback): level sweeps alternating across (steps 1 and 3) and back
// (steps 2 and 4) on the same accepted clock (Tim, 2026-11-13). `pitch` is the blade's own elevation
// (0 is level), `yaw` its heading from the sword side (+) to the far side (-), `rise` the hand height
// (0 hip .. 1 shoulder) and `side` the hand's shift across, in arm reaches. Radians. `nativeLean` is the
// native fallback body's forward lean at full strike (the generic .29 tipped its sweep 10 degrees down in front).
export const CLEAVER_FOUR_SWEEP = Object.freeze({ pitch: 0, yaw: 1.25, rise: .55, side: .24, twist: .26, nativeLean: .12 });
export function cleaverCutMotion(stage, phase = 0) {
  const p = Math.max(0, Math.min(1, Number(phase)||0)), step = stage?.kind === 'cleaver-four' ? stage.step : 1;
  const weight = p < .12 ? cutSmooth(p/.12) : p <= .40 ? 1 : 1-cutSmooth((p-.40)/.60);
  const travel = cutSmooth((p-.12)/.28), across = step % 2 === 1 ? 1 : -1, S = CLEAVER_FOUR_SWEEP, sweep = across * (1 - 2 * travel);
  return { weight, travel, pitch: S.pitch, yaw: S.yaw * sweep, rise: S.rise, side: S.side * sweep, twist: S.twist * sweep * weight };
}
export const CLOSE_VIEW_PLAYER_FORM_PROFILES = Object.freeze({
  playerIronFists: Object.freeze({ head: 1.68, lift: 0, pose: 'fist' }),
  playerRobot: Object.freeze({ head: 1.49, lift: 0, pose: 'robot' }),
  playerPowerSuit: Object.freeze({ head: 1.68, lift: 0, pose: 'suit' }),
  playerEmberForm: Object.freeze({ head: 1.91, lift: 0, pose: 'ember' }),
});

export const PLAYER_FORM_HANDS = Object.freeze({
  playerIronFists: Object.freeze({ x:.22,y:-.35,z:.76,px:0,pz:1.20 }),
  playerRobot: Object.freeze({ x:.24,y:-.73,z:.54,px:0,pz:.96 }),
  playerPowerSuit: Object.freeze({ x:.14,y:-.27,z:.82,px:0,pz:1.18 }),
  playerEmberForm: Object.freeze({ x:.24,y:-.46,z:.84,px:0,pz:1.48 }),
});
export const PLAYER_HELD_PROFILES = Object.freeze(['melee','fist','emitter','hammer','sweep','mirage','orrery-tap','orrery-release']);
const CANONICAL_TOOL_FORM_PROFILE = Object.freeze({
  'rift-bombard': 'emitter',
  blunderbuss: 'emitter',
  'lumen-spindle': 'emitter',
  'great-sweep': 'sweep',
});
export function playerFormPresentation(game) {
  const save=game?.save||{},mech=typeof game?.mechUp==='function'?game.mechUp():save.mech?.active===true&&save.mech.mode!=='drone'&&!save.boat?.aboard;
  const fists=!!game?.fistsEquipped?.(),active=emberRecord(save),ember=!!active;/* Ember Form's record, either slot (Double Major) */
  const kind=mech?save.mech?.empowered===true?'playerPowerSuit':'playerRobot':ember?'playerEmberForm':fists?'playerIronFists':null;
  if(!kind)return null;
  const profile=CLOSE_VIEW_PLAYER_FORM_PROFILES[kind];
  // The authored Ember body is already taller. Preserve the source's rank-dependent final growth once.
  const scale=kind==='playerEmberForm'?(1.25+.05*Math.max(1,Math.min(3,Number(active.rank)||1)))*1.68/profile.head:kind==='playerRobot'?1.12:1;
  return {...profile,kind,scale,head:profile.head*.82*scale,lift:mech&&game.mechBoosting===true?.22:0,mech,fists,empowered:mech&&save.mech?.empowered===true};
}
// Close View on water (Tim's report 2026-11-18: on the open sea Close View drew the Wayfarer standing and walking on the water as
// on a floor, with no swim, no robot water form and no power-armor pose). Standard View (renderer.ts) chooses its water figure
// from the save and the game's flags, never from mechUp(): aboard with the robot put to sea (boat.mechSub) or the submersible
// (boat.sub) it draws the robot's water form half under the waterline (drawSubmersible), empowered at sea the power armor
// hovering on its thrust (SEA_SUIT), the skiff otherwise, and the Wayfarer in the water while swimming. Close View read
// playerFormPresentation(), which keys the robot and the suit on mechUp(), and mechUp() is false aboard, so the water forms fell
// back to the ordinary body; and no Close View pose read `swimming` at all. These descriptors carry the same state-driven choice.
// Per mode: `form` the body's kind (null: the ordinary Wayfarer), `pose` ('swim': the stroke and tread; 'stand': still in the
// hull; 'hover': the suit's thrust stance; 'walk': the ordinary gait), `sink` how far under the water's surface the feet (or,
// for 'swim', the hips: `sink` treading, `crawlSink` laid out in the crawl) are drawn, in tiles; `dive` the extra sink while a submersible dives; `hover`/`bob`/`bobMs` the suit's
// height over the water and its bob (renderer.ts SEA_SUIT, kept equal by tests/close-view-water.test.ts); `ring` the waterline
// ripple's radius (tiles) and `wake` its strength (0 for none); `hull` true where the skiff is drawn under the body.
export const CLOSE_VIEW_WATER = Object.freeze({
  swim: Object.freeze({ mode: 'swim', form: null, pose: 'swim', sink: .44, crawlSink: .02, dive: 0, hover: 0, bob: .025, bobMs: 1500, ring: .42, wake: 1, hull: false }),
  wade: Object.freeze({ mode: 'wade', form: 'playerRobot', pose: 'walk', sink: .46, dive: 0, hover: 0, bob: 0, bobMs: 1, ring: .62, wake: .8, hull: false }),
  suitWade: Object.freeze({ mode: 'suitWade', form: 'playerPowerSuit', pose: 'walk', sink: .52, dive: 0, hover: 0, bob: 0, bobMs: 1, ring: .38, wake: .8, hull: false }),
  robotSea: Object.freeze({ mode: 'robotSea', form: 'playerRobot', pose: 'stand', sink: .62, dive: .62, hover: 0, bob: .03, bobMs: 900, ring: .66, wake: 1, hull: false }),
  suitSea: Object.freeze({ mode: 'suitSea', form: 'playerPowerSuit', pose: 'hover', sink: 0, dive: 1.6, hover: .3, bob: .04, bobMs: 320, ring: .5, wake: .7, hull: false }),
  boat: Object.freeze({ mode: 'boat', form: null, pose: 'stand', sink: 0, dive: 0, hover: 0, bob: .025, bobMs: 1100, ring: .7, wake: .6, hull: true }),
  // the waterline's reach (tiles) round the Wayfarer's feet: below the water's surface nothing of the figure (or the skiff) is drawn
  cut: 1.3,
  // the swim pose (close-view-hero.ts swimPose), radians on the source's joints: the body's pitch forward while stroking and
  // while treading water, the head's lift to keep looking ahead, the crawl's arm wheel (the elbow bent over the recovery),
  // the tread's sculling arms (out to the side, sweeping), the flutter kick (ankle travel, heights of the hero) and the stroke
  // period while treading (moving, the stroke follows the distance swum), and the still stroke reduced motion holds
  stroke: Object.freeze({ pitch: 1.3, treadPitch: .2, head: .62, treadHead: .05, recoverElbow: 1.15, scullOut: 1.05, scullSweep: .38, scullElbow: .55,
    kick: .055, treadKick: .035, treadMs: 1700, reducedPhase: .3 }),
});
// Which water figure Close View draws (a CLOSE_VIEW_WATER entry) or null on land. Pure; reads only what Standard View reads.
export function closeViewWaterState(game) {
  const g = game, save = g?.save, b = save?.boat;
  if (!g || !save) return null;
  if (g.area === 'overworld' && b?.aboard === true) {
    if (b.mechSub === true && save.mech?.active === true && save.mech.empowered === true) return CLOSE_VIEW_WATER.suitSea; // renderer.ts _seaSuit
    return b.sub === true || b.mechSub === true ? CLOSE_VIEW_WATER.robotSea : CLOSE_VIEW_WATER.boat;
  }
  if (g.swimming !== true) return null;
  const mech = typeof g.mechUp === 'function' ? g.mechUp() : save.mech?.active === true && save.mech.mode !== 'drone';
  if (mech) return save.mech?.empowered === true ? CLOSE_VIEW_WATER.suitWade : CLOSE_VIEW_WATER.wade;
  return CLOSE_VIEW_WATER.swim;
}
// The body Close View draws: the water figure's form where it names one (aboard, mechUp() is false), else the land forms.
const SEA_FORMS = Object.create(null);
export function closeViewPlayerForm(game) {
  const water = closeViewWaterState(game), form = playerFormPresentation(game);
  if (!water?.form || form?.kind === water.form) return form;
  const profile = CLOSE_VIEW_PLAYER_FORM_PROFILES[water.form], scale = water.form === 'playerRobot' ? 1.12 : 1;
  return SEA_FORMS[water.form] ??= Object.freeze({ ...profile, kind: water.form, scale, head: profile.head * .82 * scale, lift: 0, mech: true, fists: false, empowered: water.form === 'playerPowerSuit', sea: true });
}
// The waterline's drawn offset for the body (tiles, added to the support height) at a logical clock: the sink under the
// surface (deeper while a submersible dives), the suit's hover, and a gentle bob (none with reduced motion).
// `move` (0..1): a swimmer's share of the crawl, which lies higher in the water than the tread.
export function closeViewWaterLift(water, clockMs, reducedMotion = false, diving = false, move = 0) {
  if (!water) return 0;
  const t = Number(clockMs) || 0, bob = reducedMotion || !(water.bob > 0) ? 0 : water.bob * Math.sin(t / water.bobMs);
  const sink = water.pose === 'swim' ? water.sink + (water.crawlSink - water.sink) * unit(move) : water.sink;
  return (diving ? -sink - water.dive : water.hover - sink) + (diving && water.mode === 'suitSea' ? 0 : bob);
}
// The swim's two clocks, 0..1 cycles, written into `out` (no allocation): out[0] the crawl stroke, one cycle (both arms) per
// gait cycle, so it follows the distance swum (the gait's own distance-driven radians) and stops when the Wayfarer stops;
// out[1] the tread, on the logical clock. Reduced motion holds one still stroke and tread. Pure.
export function closeViewSwimPhases(gaitRadians, clockMs, reducedMotion, out) {
  const S = CLOSE_VIEW_WATER.stroke;
  if (reducedMotion) { out[0] = out[1] = S.reducedPhase; return out; }
  const a = (Number(gaitRadians) || 0) / (2 * Math.PI), b = (Number(clockMs) || 0) / S.treadMs;
  out[0] = (a % 1 + 1) % 1; out[1] = (b % 1 + 1) % 1; return out;
}
export function playerFormModelKey(form,held='melee') {
  const profile=['salvage-blade','trephining-blade','rampart-staff','charnel-censer','cinder-pike','verge-cleaver','quandrix-staff','fourfold-daggers','drivers-whip','sky-hammer','sentinel-rig','moonbeam','moonphase'/* Tim, 2026-12-11: the Moon Phase (either form) in the robot or the power suit held nothing, so its swings were not seen */].includes(held)?'melee':CANONICAL_TOOL_FORM_PROFILE[held]||held;
  return form&&PLAYER_HELD_PROFILES.includes(profile)?`${form.kind}:${profile}`:form?.kind||null;
}

// Read-only ordinary-air handoff. Lift is supplied by the existing capture producer;
// this descriptor neither lifts the body nor changes traversal/support clocks.
export function ordinaryJumpPresentation(game, now, lift, baseMs) {
  const g=game,p=g?.player,clock=g?.paused&&Number.isFinite(g.pauseStarted)?g.pauseStarted:now;
  if(!p||!(p.hp>0)||!Number.isFinite(clock)||!Number.isFinite(g.jumpUntil)||!(g.jumpUntil>clock)||!Number.isFinite(lift)||lift<0||!Number.isFinite(baseMs)||baseMs<=0)return null;
  if(g.droneLift||g.mechBoosting||g.glide||g.swimming||g.save?.boat?.aboard||g.mountRide?.()||g.mechUp?.()||g.droneUp?.())return null;
  const form=playerFormPresentation(g);if(form&&form.kind!=='playerIronFists')return null;
  if(clock<(p.stunnedUntil||0)||clock<(p.dodgeUntil||0))return null;
  const durationMs=Number.isFinite(g.jumpDur)&&g.jumpDur>0?g.jumpDur:baseMs;
  if(g.jumpStart!=null&&(!Number.isFinite(g.jumpStart)||g.jumpStart>clock))return null;
  const start=Number.isFinite(g.jumpStart)?g.jumpStart:g.jumpUntil-durationMs;
  const elapsedMs=clock-start,remainingMs=g.jumpUntil-clock;
  if(elapsedMs<0||remainingMs>durationMs+1e-6)return null;
  return {v:1,elapsedMs,remainingMs,durationMs,lift,rise:Math.min(1,elapsedMs/(baseMs*.5)),fall:Math.max(0,1-remainingMs/(baseMs*.5))};
}

// Read-only falling pose (game.ts FALL, Tim 2026-11-12: falls with real airtime): a fall from FALL.pose levels or more, on foot and
// out of a jump, is drawn with the ordinary air pose held at its hang (arms out, knees softly tucked), the legs reaching down over the
// last FALL_REACH_MS before the ground under them; the ends connect to the ground pose. The clocks are the fall's own (game.fall.t,
// stepped only by the game, so a pause holds them). Null otherwise.
export const FALL_REACH_MS = 350;
export function ordinaryFallPresentation(game, now, lift) {
  const g=game,p=g?.player,f=g?.fall,clock=g?.paused&&Number.isFinite(g.pauseStarted)?g.pauseStarted:now;
  if(!p||!f||!(p.hp>0)||!Number.isFinite(clock)||clock<(g.jumpUntil||0)||!g.fallPoseDue?.())return null;
  if(g.droneLift||g.mechBoosting||g.glide||g.swimming||g.save?.boat?.aboard||g.mountRide?.()||g.mechUp?.())return null;
  const form=playerFormPresentation(g);if(form&&form.kind!=='playerIronFists')return null;
  if(clock<(p.stunnedUntil||0)||clock<(p.dodgeUntil||0))return null;
  const elapsedMs=Math.max(0,(Number(f.t)||0)*1000),remainingMs=Math.max(0,Number(g.fallRemainingMs?.())||0),durationMs=Math.max(1,elapsedMs+remainingMs);
  return {v:1,elapsedMs,remainingMs,durationMs,lift:Math.max(0,Number(lift)||0),rise:1,fall:unit(.3+.7*(1-remainingMs/FALL_REACH_MS)),falling:true,flail:!g.plunge}; // a plunge is an attack: it keeps the plain hang
}

// FALL_POSE (Tim 2026-11-15: "a fall animation when he starts falling ... the longer he falls, the more he gets into a loop of moving
// his arms and legs; not frantic"). Read only from the fall's own clock (game.fall.t, held by a pause and saved with the fall), so the
// same fall time always draws the same pose. Onset: the chest reacts first (torsoMs), then the arms ease out over onsetMs (to `onset`
// of the full reach). Building: overlapping the onset (from buildFrom, so the arms never stall between the two), over buildMs the arms
// rise and the slow wheel and the gentle leg cycle grow in. Long falls: a steady loop of periodMs; the chest sways ahead of the arms
// (swayLead), the forearms trail the upper arms (elbowLag) and each leg trails its opposite arm. Over the last settleMs before the ground
// the arms, chest and loop settle (the legs reach down over FALL_REACH_MS), so the legs reach down into the existing landing absorb or roll. Reduced Motion: a
// smaller, still arms-out pose (no loop, no sway). Radians on the hero's joints; leg offsets in model metres.
export const FALL_POSE = Object.freeze({
  torsoMs: 160, onsetMs: 240, onset: .35, buildFrom: 140, buildMs: 1300, periodMs: 1300, minPeriodMs: 900,
  armOut: .9, armRise: .55, armFwd: .25, armWheelOut: .22, armSwing: .35, elbow: .35, elbowCycle: .2, elbowLag: .6,
  legRest: .45, legBend: .80, legLift: .07, legStride: .05,
  chestOpen: .07, headDown: .12, sway: .035, swayLead: .5, roll: .05,
  reducedArms: .6,
  settleMs: 500, // the arms, chest and loop settle over the last settleMs before the ground (the legs reach over FALL_REACH_MS)
  endMs: 120, // the falling pose meets the ground pose over the last endMs
  slewMs: 300, slewDownMs: 60, // the fastest a drawn weight may rise / drop (0 to 1), so a jump in the ground's distance never pops; the drop stays quicker than the settle and endMs curves
  releaseMs: 200, // when something else takes the fall over mid-air (the drone's catch, a roof landing), the arms ease down over this
  // Standard View: the sprite's hands, out and up (tile units), with a small flap at the loop's tempo
  std: Object.freeze({ reachX: .26, reachY: -.16, flap: .05, line: .07, hand: .045 }),
});
const fallSmooth = x => { x = Math.max(0, Math.min(1, x)); return x*x*(3-2*x); };
// out[0] arms-out weight, out[1] leg-bend weight, out[2] loop amplitude, out[3] loop phase (radians), out[4] chest reaction weight,
// out[5] the long fall's look down; all 0..1 but the phase. No allocation: the caller owns `out` (six numbers).
export function sampleFallPose(fallMs, remainingMs, reducedMotion, out) {
  const F=FALL_POSE,t=Math.max(0,Number(fallMs)||0),r=Number(remainingMs),settle=Number.isFinite(r)?fallSmooth(r/F.settleMs):1;
  const engage=fallSmooth(t/F.onsetMs),build=fallSmooth((t-F.buildFrom)/F.buildMs);
  out[0]=Math.min(1,engage*F.onset+(1-F.onset)*build)*settle*(reducedMotion?F.reducedArms:1);
  out[1]=Math.min(1,engage*F.legRest+(1-F.legRest)*build)*F.legBend;
  out[2]=reducedMotion?0:build*settle;
  out[3]=2*Math.PI*(Math.max(0,t-F.buildFrom)%F.periodMs)/F.periodMs;
  out[4]=fallSmooth(t/F.torsoMs)*settle*(reducedMotion?F.reducedArms:1);
  out[5]=build*settle*(reducedMotion?F.reducedArms:1);
  return out;
}

// Read-only touchdown handoff: the short absorb after an ordinary jump, read from the jump's own
// finished clock (jumpUntil). No new timer or state; null outside the window or in any other mode.
export const ORDINARY_LANDING_MS = 220;
export function ordinaryLandingPresentation(game, now) {
  const g=game,p=g?.player,clock=g?.paused&&Number.isFinite(g.pauseStarted)?g.pauseStarted:now;
  const fell=g?.fallLanded&&Number.isFinite(g.fallLanded.at)&&g.fallLanded.drop>=1?clock-g.fallLanded.at:NaN; // FALL: a landing from a fall absorbs too
  const jumped=p&&Number.isFinite(g.jumpUntil)&&Number.isFinite(g.jumpStart)&&g.jumpStart<g.jumpUntil?clock-g.jumpUntil:NaN;
  if(!p||!(p.hp>0)||!Number.isFinite(clock)||!Number.isFinite(jumped)&&!Number.isFinite(fell))return null;
  const age=Number.isFinite(fell)&&fell>=0&&!(jumped>=0&&jumped<fell)?fell:jumped;if(!(age>=0&&age<ORDINARY_LANDING_MS))return null;
  if(g.droneLift||g.mechBoosting||g.glide||g.swimming||g.save?.boat?.aboard||g.mountRide?.()||g.mechUp?.()||g.droneUp?.())return null;
  const form=playerFormPresentation(g);if(form&&form.kind!=='playerIronFists')return null;
  if(clock<(p.stunnedUntil||0)||clock<(p.dodgeUntil||0))return null;
  return age/ORDINARY_LANDING_MS;
}

// Read-only defeat handoff for the ordinary on-foot body. The short ordinary
// death beat supplies the authored motion clock; a longer fallen window keeps
// its endpoint instead of stretching or replaying the fall.
export function ordinaryDefeatPresentation(game, now) {
  const player = game?.player, fallen = game?.fallen;
  const clock = game?.paused && Number.isFinite(game.pauseStarted) ? game.pauseStarted : now;
  if (!fallen || player?.hp !== 0 || !Number.isFinite(clock) ||
      !Number.isFinite(player.stunnedAt) || !Number.isFinite(fallen.until)) return null;
  if (game.save?.boat?.aboard || game.mountRide?.()) return null;
  const form = playerFormPresentation(game);
  if (form && form.kind !== 'playerIronFists') return null;
  const windowMs = fallen.until - player.stunnedAt;
  const beatMs = game.deathBeat * 1000;
  const durationMs = Number.isFinite(beatMs) && beatMs > 0 ? Math.min(windowMs, beatMs) : windowMs;
  if (!(durationMs > 0)) return null;
  return { amount: unit((clock - player.stunnedAt) / durationMs), durationMs };
}
