// The Skull Clamp (Tim, 2026-12-18/19): the Rampart Staff's companion tool, worn on the head, not held. Iron bands bolted at the
// temples and over the crown grip a cut, faceted bolt of thoughtglass half sunk into the skull, and her eyes burn with it. It is a
// mentalist's tool: the hands keep the weapon and the head does the work (a nod, a tilt, a forward thrust). Every number is in
// SKULL_CLAMP below; the item's identity is items.ts CLAMP_ITEM; game.ts supplies the hooks (clampPower, clampBlow, clampKnock,
// clampHeal) and calls in on a Tool press (brawlerTool), each frame (tickClamp), on each landed hit (clampLandHit), on an accepted
// weapon press (clampWeaponNote) and an accepted spell (clampSpellNote). skull-clamp-view.ts draws it in Standard View,
// skull-clamp-cv.ts in Close View; skull-clamp-find.ts finds and forges it.
//
// 1. THE PSYCHIC MOVES (a Tool tap: let go before `press.grace` s). Full strength with any primary, the staff or not. Magic, scaling
//    with Resolve and, at a half, Focus (items.ts SCALING_BLENDS['resolve+focus'], the staff's own blend).
//    - MIND LANCE, from rest (no notes): a thin bolt from her eyes along her aim, `lance.range` tiles, piercing `lance.pierce` foes.
//    - RECOIL WAVE, after a ◆ note: a `wave.arc`° cone of force before her, `wave.range` tiles, knocking foes back.
//    - RING PULSE, after a ○ note: a 360° PULL; every foe within `pulse.radius` is drawn in toward her and Encumbered.
//    Each accepted move writes a ○ note.
// 2. THE NOTES: a rolling record of her last three accepted notes. ◆ is an accepted primary press (game.ts: the swing, the punch,
//    the slam and the stone's sends, through the same sites as weapon-arts.ts noteArtPress); ○ a Clamp move. With the Ascetic's
//    Headdress as her primary (it has no attack) an accepted spell cast is her ◆ instead, one a cast (spell-skills.ts; never an
//    Echo copy or an auto-cast). The record is forgotten after `notes.forget` s with no new note.
// 3. PERFORM (the Tool hold's first band, `bands.perform`): plays the refrain the last three notes spell and clears them. Fewer
//    than three notes, or a refrain that cannot rise, fizzles quietly. The HUD previews what the notes spell once she has two.
// 4. THE LITANY: up to `litany.slots` refrains at once. A refrain played again rises a tier (small, medium, large); a new one takes
//    a free slot or the oldest unpinned one. Unpinned refrains run down `tiers[t].seconds` and every landed hit of hers gives back
//    `litany.refresh` s, never past that. LARGE PINS: its timer (`litany.pin` s) starts at the note that made it large, runs down
//    with no hit refresh, and it is never cycled out. At most `litany.pins` pinned; one that would rise past them stays medium. An
//    expired pin drops to medium and is cyclable again.
//    WITHOUT THE STAFF (the Clamp alone): refrains stay small, nothing pins, the Psionic Shield is half (rampart-staff.ts
//    SHIELD_SOURCES.clampAlone) and the Codas take no Ballast. Large refrains, pins, Ballast-fed Codas and the whole shield need the
//    Staff and the Clamp together. The psychic moves and the Harmonies are the same with any primary.
// 5. HARMONIES: two refrains sounding together (any tier) add a third effect (HARMONIES). The first time each sounds it is written
//    into her Canticle book (save.rampartStaff.canticles, a bitmask; the Arcanum shows it).
// 6. CODA (the hold's later bands): THOUGHTQUAKE (medium) spends the whole Litany in a quake round her, stronger for every tier it
//    held; CYCLOPS LANCE (full, from `bands.full`; the charge ring's perfect window) a sustained beam from her eyes. With the staff
//    both spend Ballast for more force and she lifts the staff overhead in both hands for them.
//
// Bounded: the Litany is four fixed slots, the notes three, the flashes and chains fixed pools made once; per-foe burns and the
// tide's drag live in WeakMaps keyed by the foe (never on the foe, never saved). Nothing allocates per frame. Runtime game.clamp;
// saved for exact resume at playerRuntime.skullClamp (savedClamp / restoreClamp), clamped on restore. A hold, a beam and the
// flashes end on a reload or a new area; death ends all.
import { unharmablePerson } from './townsfolk.js?v=r1438-5692bcfa9c04';
import { CLAMP_ITEM, isSkullClamp, isAscetic, ensureRampartStaff } from './items.js?v=r1438-5692bcfa9c04';
import { rampartKit, CLAMP_TAKEN, CLAMP_BALLAST, faultAction, chargeFull } from './rampart-staff.js?v=r1438-5692bcfa9c04';
import { latticePassives } from './transit-lattice.js?v=r1438-5692bcfa9c04';
import { ladderPerfect, windowOf, perfectMessage, PERFECT_BONUS } from './charge-ring.js?v=r1438-5692bcfa9c04';
import { soakFoe, shockFoe, soaked } from './cloudfront.js?v=r1438-5692bcfa9c04';
import { relicStatusDamage, relicStatusDuration } from './relic-armor.js?v=r1438-5692bcfa9c04'; // the Timemaster's Garb: the ember burn, the tide, Soaked and Shocked

const f = Object.freeze;
const tier3 = (a, b, c) => f([a, b, c]);
export const SKULL_CLAMP = f({
  key: CLAMP_ITEM.key, name: CLAMP_ITEM.name, property: CLAMP_ITEM.property, tool: 'skull-clamp', version: 1,
  scaling: 'resolve+focus', // items.ts SCALING_BLENDS: the staff's own blend (Tim: "the staff and the clamp scale with the same stats")
  damage: 10, // the moves' base (game.ts clampPower: spellPower of this, x the tool's glyphs, Spell Damage)
  press: f({ grace: .22, cooldown: .45, buffer: .2 }), // a tap: let go before `grace` s; the moves' shared gate (x the tool's cooldown scale)
  lance: f({ range: 6, width: .32, pierce: 3, share: 1, stun: .08, poseMs: 320 }),
  wave: f({ arc: 90, range: 2.6, knock: 1.2, share: .75, stun: .22, poseMs: 360 }),
  pulse: f({ radius: 2.4, pull: .9, rest: .75, share: .6, encumber: .5, stun: .12, poseMs: 380 }),
  notes: f({ max: 3, forget: 8 }),
  bands: f({ perform: .55, full: 1.75, max: 2.55 }), // seconds held past the grace (x Gathered Breath)
  breath: f({ span: 2, longCap: 1.6 }),
  litany: f({ slots: 4, refresh: .25, pin: 24, pins: 2 }),
  tiers: f([f({ name: 'small', seconds: 8 }), f({ name: 'medium', seconds: 10 }), f({ name: 'large', seconds: 24 })]),
  quake: f({ radius: 3, share: 1.2, perTier: .6, knock: .6, stun: .4, cooldown: 12, poseMs: 620 }),
  cyclops: f({ range: 9, width: .55, seconds: 1.2, tick: .15, share: 4, cooldown: 10, poseMs: 1300 }),
  ballast: f({ per: .5 }), // a Coda with the staff: x (1 + per x Ballast / 100), spending it all
  chain: f({ radius: 3, share: .24, soaked: 1.5 }),
  burn: f({ seconds: 3, tick: .5 }),
  tide: f({ soak: 2.5, maxStep: .5 }),
  mending: f({ cooldown: 12, regen: .006 }),
  wither: f({ every: 1 }), // seconds between Cripples on one foe
  // Afterthought (a Transit Lattice passive, Tim 2026-12-19): each Perform that lands also fires a free psychic move, the one its
  // refrain's last note answers (◆: Recoil Wave, ○: Ring Pulse), with no gate, no note and no chain; refrains last x `seconds`.
  afterthought: f({ id: 'afterthought', field: 'field:afterthought', name: 'Afterthought', seconds: 1.3 }),
  pools: f({ flashes: 16, chains: 6 }),
  look: f({
    iron: '#3c3a3f', ironLit: '#77737a', ironDark: '#1d1c20', bolt: '#a9a2a6', glass: '#8fe3ff', glassDeep: '#2f6f9a', glassLit: '#e6fbff',
    eye: '#8fe3ff' /* the glass's hue (Tim, 2026-12-19: her eyes shine with the crystal's light) */, beam: '#8fe3ff', beamCore: '#ffffff', wave: '#b9a6ff', pulse: '#7fd8ff', quake: '#c9b0ff',
    ring: f({ track: '#121a20', small: '#b9e8ff', medium: '#b9a6ff', full: '#ffffff' }),
    note: f({ weapon: '#e0b45c', clamp: '#8fe3ff' }),
  }),
  messages: f({
    cooldown: 'Not yet: the thoughtglass is still ringing.', fizzle: '', quake: 'Thoughtquake!', cyclops: 'Cyclops Lance!', cyclopsPerfect: 'Cyclops Lance',
    empty: 'Nothing to spend: no refrain is sounding.', pinsFull: 'Two refrains are already pinned large.', pinned: 'pinned',
  }),
});
const C0 = SKULL_CLAMP;
// The refrains, by the notes that spell them (A: ◆, a weapon press; T: ○, a Clamp move), oldest first. `v`: each tier's value.
export const REFRAINS = f([
  f({ id: 'stone-hum', notes: 'AAA', name: 'Stone Hum', colour: '#e0b45c', v: tier3(.08, .14, .2), text: 'more damage from every blow and spell' }),
  f({ id: 'ember', notes: 'AAT', name: 'Ember Refrain', colour: '#ff8a4a', v: tier3(.1, .16, .22), text: 'hits burn for a share of the hit each second' }),
  f({ id: 'storm', notes: 'ATA', name: 'Storm Refrain', colour: '#fff07a', v: tier3(1, 2, 3), text: 'hits shock; every fourth chains to more foes' }),
  f({ id: 'tide', notes: 'ATT', name: 'Tide Refrain', colour: '#5ab8ff', v: tier3(.1, .15, .2), text: 'hits soak and slow' }),
  f({ id: 'mending', notes: 'TAA', name: 'Mending Refrain', colour: '#8ef0a0', v: tier3(.05, .08, .11), text: 'heals at once, then a little each second' }),
  f({ id: 'hollow', notes: 'TAT', name: 'Hollow Refrain', colour: '#c9a6ff', v: tier3(.08, .13, .18), text: 'more spell and psychic damage' }),
  f({ id: 'withering', notes: 'TTA', name: 'Withering Refrain', colour: '#b07a5a', v: tier3(1, 2, 3), text: 'hits Cripple' }),
  f({ id: 'ironmind', notes: 'TTT', name: 'Ironmind', colour: '#9fb3c8', v: tier3(.92, .88, .84), ballast: tier3(1.25, 1.5, 1.75), text: 'less damage taken; more Ballast' }),
]);
export const REFRAIN_INDEX = f(Object.fromEntries(REFRAINS.map((r, i) => [r.id, i])));
const codeOf = (notes) => { let n = 0; for (let i = 0; i < 3; i++) n = n * 2 + (notes[i] === 2 ? 1 : 0); return n; }; // AAA 0 .. TTT 7 (REFRAINS is in this order)
// Harmonies: two refrains together. `bit`: its Canticle (save.rampartStaff.canticles).
export const HARMONIES = f([
  f({ id: 'thunderhead', name: 'Thunderhead', a: 'storm', b: 'tide', bit: 1, text: 'the storm chains every third hit, to one more foe', every: 3, extra: 1 }),
  f({ id: 'conductor', name: 'Conductor', a: 'stone-hum', b: 'hollow', bit: 2, text: 'psychic moves strike harder; Mind Lance pierces two more', damage: .15, pierce: 2 }),
  f({ id: 'leaden', name: 'Leaden Thought', a: 'withering', b: 'ironmind', bit: 4, text: 'Ring Pulse pulls harder and Cripples', pull: 1.5, cripple: 1 }),
  f({ id: 'quiet', name: 'Quiet Mind', a: 'mending', b: 'tide', bit: 8, text: 'Mending heals twice as fast', regen: 2 }),
]);
export const CANTICLE_BITS = HARMONIES.reduce((n, h) => n | h.bit, 0);

// ---------------------------------------------------------------- who wears what
export const clampWorn = (save) => isSkullClamp(save?.equipment?.secondary);
export const clampWithStaff = (save) => clampWorn(save) && rampartKit(save);
export const headdressPrimary = (save) => isAscetic(save?.equipment?.primary);
const maxTier = (save) => (clampWithStaff(save) ? 2 : 0);
const HELD = { list: undefined, len: -1, after: false };
export const afterthoughtOn = (save) => { if (!clampWorn(save)) return false; const list = latticePassives(save); if (HELD.list !== list || HELD.len !== list.length) { HELD.list = list; HELD.len = list.length; HELD.after = list.includes(C0.afterthought.field); } return HELD.after; };
// A tier's run (pin: a pinned large one's), x Afterthought's length.
export const tierSeconds = (save, tier, pinned = false) => (pinned ? C0.litany.pin : C0.tiers[tier].seconds) * (afterthoughtOn(save) ? C0.afterthought.seconds : 1);
const num = (v, lo, hi) => Math.max(lo, Math.min(hi, Number.isFinite(Number(v)) ? Number(v) : lo));
const hittable = (e) => !!e && !e.dead && !e.untargetable && !e.hidden && !e.friendly && !unharmablePerson(e) && Number(e.hp) > 0;
const bodyR = (e) => Math.max(.28, Number(e?.bodyRadius) || .38);
const fx = (e) => e.x + .5, fy = (e) => e.y + .45;
const cxOf = (game) => game.player.x + .5, cyOf = (game) => game.player.y + .45;
const whereOf = (game) => (typeof game.orreryWhere === 'function' ? game.orreryWhere() : '');
const power = (game, now) => Math.max(0, Number(typeof game.clampPower === 'function' ? game.clampPower(now) : 0) || 0);
const strike = (game, e, amount, now, stun = 0, x = fx(e), y = fy(e), knock = 0) => Number(typeof game.clampBlow === 'function' ? game.clampBlow(e, amount, now, stun, x, y, knock) : 0) || 0;
const proc = (game, e, amount, now) => Number(typeof game.clampProc === 'function' ? game.clampProc(e, amount, now) : 0) || 0;

// ---------------------------------------------------------------- state (game.clamp)
const newSlot = () => ({ on: false, ref: 0, tier: 0, left: 0, pinned: false, born: 0, flash: 0 });
const newFlash = () => ({ life: 0, max: 1, kind: '', x: 0, y: 0, dx: 1, dy: 0, r: 0, ref: -1 });
const newChain = () => ({ life: 0, max: 1, x0: 0, y0: 0, x1: 0, y1: 0 });
export function clampState(game) {
  return (game.clamp ||= {
    where: whereOf(game),
    notes: [0, 0, 0], count: 0, idle: 0, // notes[0] oldest; 1 = ◆, 2 = ○
    press: { on: false, t: 0, action: 'tool', dx: 1, dy: 0, band: '', bandFlash: 0, queued: 0, qdx: 1, qdy: 0 },
    litany: Array.from({ length: C0.litany.slots }, newSlot), seq: 0, harmony: 0,
    cd: { quake: 0, cyclops: 0, mending: 0 }, hits: 0,
    beam: { on: false, left: 0, tick: 0, x: 0, y: 0, dx: 1, dy: 0, power: 0, perfect: false, len: 0 },
    head: { kind: '', t: 0, dur: 0, dx: 1, dy: 0 }, // presentation: the head's motion (a nod, a tilt, a thrust) and the eyes' glow
    perform: { ref: -1, tier: 0, life: 0, fizzle: 0 },
    flashes: Array.from({ length: C0.pools.flashes }, newFlash),
    chains: Array.from({ length: C0.pools.chains }, newChain),
    stats: { lances: 0, waves: 0, pulses: 0, notesA: 0, notesT: 0, performs: 0, fizzles: 0, pins: 0, quakes: 0, cyclops: 0, perfects: 0, chains: 0, burnTicks: 0, heals: 0, cripples: 0, harmonies: 0, hits: 0, dealt: 0, afterthoughts: 0 },
  });
}
export function clearClampField(game) {
  const C = game.clamp; if (!C) return;
  for (const q of C.flashes) q.life = 0;
  for (const q of C.chains) q.life = 0;
  C.beam.on = false; C.press.on = false; C.press.queued = 0; C.press.band = ''; C.head.kind = ''; C.perform.life = 0;
}
export function clearClamp(game) {
  const C = game.clamp; if (!C) return;
  clearClampField(game);
  C.notes[0] = C.notes[1] = C.notes[2] = 0; C.count = 0; C.idle = 0; C.hits = 0; C.harmony = 0;
  for (const s of C.litany) s.on = false;
  C.cd.quake = C.cd.cyclops = C.cd.mending = 0;
  if (game.save) { BUFF.delete(game.save); CLAMP_TAKEN.delete(game.save); CLAMP_BALLAST.delete(game.save); }
}
export function liveClamp(game) {
  const C = game.clamp, n = { flashes: 0, chains: 0, litany: 0, notes: 0, beam: 0 }; if (!C) return n;
  for (const q of C.flashes) if (q.life > 0) n.flashes++;
  for (const q of C.chains) if (q.life > 0) n.chains++;
  for (const s of C.litany) if (s.on) n.litany++;
  n.notes = C.count; n.beam = C.beam.on ? 1 : 0; return n;
}
function flash(C, kind, x, y, r, life = .4, dx = 1, dy = 0, ref = -1) {
  let s = C.flashes[0]; for (const q of C.flashes) { if (!(q.life > 0)) { s = q; break; } if (q.life < s.life) s = q; }
  s.life = life; s.max = life; s.kind = kind; s.x = x; s.y = y; s.r = r; s.dx = dx; s.dy = dy; s.ref = ref;
}
function chainFx(C, x0, y0, x1, y1) {
  let s = C.chains[0]; for (const q of C.chains) { if (!(q.life > 0)) { s = q; break; } if (q.life < s.life) s = q; }
  s.life = .3; s.max = .3; s.x0 = x0; s.y0 = y0; s.x1 = x1; s.y1 = y1;
}
function headMove(C, kind, ms, dx, dy) { const H = C.head; H.kind = kind; H.t = 0; H.dur = Math.max(.05, ms / 1000); H.dx = dx; H.dy = dy; }

// ---------------------------------------------------------------- the Litany's live effects (read by game.ts and the hooks below)
// FX: each refrain's tier sounding now (-1: not sounding), rebuilt by refreshFx whenever the Litany changes and each frame.
const FX = new Int8Array(REFRAINS.length);
const BUFF = new WeakMap(); // save -> { attackDamage, spellDamage } (game.ts armorGlyphBonus adds it, as the Ascetic's ground)
export const clampBuff = (save) => (save && typeof save === 'object' ? BUFF.get(save) || null : null);
function refreshFx(game) {
  const C = game.clamp; FX.fill(-1);
  if (C) for (const s of C.litany) if (s.on && s.tier > FX[s.ref]) FX[s.ref] = s.tier;
  let bits = 0; for (const h of HARMONIES) if (FX[REFRAIN_INDEX[h.a]] >= 0 && FX[REFRAIN_INDEX[h.b]] >= 0) bits |= h.bit;
  if (C) { const fresh = bits & ~C.harmony; C.harmony = bits; if (fresh) learnCanticles(game, fresh); }
  const save = game.save; if (!save) return;
  const hum = FX[REFRAIN_INDEX['stone-hum']], hol = FX[REFRAIN_INDEX.hollow], iron = FX[REFRAIN_INDEX.ironmind];
  if (hum >= 0 || hol >= 0) { const b = BUFF.get(save) || {}; const d = hum >= 0 ? REFRAINS[REFRAIN_INDEX['stone-hum']].v[hum] : 0; b.attackDamage = d; b.spellDamage = d + (hol >= 0 ? REFRAINS[REFRAIN_INDEX.hollow].v[hol] : 0); BUFF.set(save, b); }
  else BUFF.delete(save);
  if (iron >= 0) { const R = REFRAINS[REFRAIN_INDEX.ironmind]; CLAMP_TAKEN.set(save, R.v[iron]); CLAMP_BALLAST.set(save, R.ballast[iron]); }
  else { CLAMP_TAKEN.delete(save); CLAMP_BALLAST.delete(save); }
}
export const refrainTier = (game, id) => { if (!game?.clamp) return -1; refreshFx(game); return FX[REFRAIN_INDEX[id]] ?? -1; };
const harmonyOn = (C, id) => { for (const h of HARMONIES) if (h.id === id) return (C.harmony & h.bit) !== 0; return false; };
function learnCanticles(game, bits) {
  const st = ensureRampartStaff(game.save); if (!st || st.v !== 1) return;
  const was = Number(st.canticles) | 0, add = bits & ~was & CANTICLE_BITS; if (!add) return;
  st.canticles = was | add; game.clamp.stats.harmonies++;
  for (const h of HARMONIES) if (add & h.bit) { game.message = `A canticle: ${h.name} (${REFRAINS[REFRAIN_INDEX[h.a]].name} with ${REFRAINS[REFRAIN_INDEX[h.b]].name}): ${h.text}.`; break; }
}
export const canticlesOf = (save) => (Number(save?.rampartStaff?.canticles) | 0) & CANTICLE_BITS;

// ---------------------------------------------------------------- notes
function writeNote(game, code, now) {
  const C = clampState(game), N = C.notes; void now;
  if (C.count < 3) N[C.count++] = code; else { N[0] = N[1]; N[1] = N[2]; N[2] = code; }
  C.idle = 0; if (code === 1) C.stats.notesA++; else C.stats.notesT++;
}
// An accepted primary press (game.ts, beside weapon-arts.ts noteArtPress): a ◆ while the Clamp is worn, unless the Headdress is her
// primary (its ◆ is a spell). Echo copies never reach here.
export function clampWeaponNote(game, now = game.lastUpdateNow || 0) { if (!clampWorn(game.save) || headdressPrimary(game.save)) return false; writeNote(game, 1, now); return true; }
// An accepted spell cast from her own press (spell-skills.ts castSlot / castKey): a ◆ only with the Ascetic's Headdress as primary.
export function clampSpellNote(game, now = game.lastUpdateNow || 0) { if (!clampWorn(game.save) || !headdressPrimary(game.save)) return false; writeNote(game, 1, now); return true; }
// What the notes spell now: a refrain index with three notes, else -1. `pair` (two notes): the two refrains they can still become.
export function noteRefrain(C) { return C && C.count >= 3 ? codeOf(C.notes) : -1; }
const PAIR = [-1, -1];
export function notePair(C) { PAIR[0] = PAIR[1] = -1; if (!C || C.count !== 2) return PAIR; const n = (C.notes[0] === 2 ? 1 : 0) * 4 + (C.notes[1] === 2 ? 1 : 0) * 2; PAIR[0] = n; PAIR[1] = n + 1; return PAIR; }

// ---------------------------------------------------------------- the press (game.ts brawlerTool 'skull-clamp')
export function clampPress(game, now = game.lastUpdateNow || 0, direction = null, fromInput = false) {
  if (!game._toolInputUpdate && typeof game.releasePendingToolUse === 'function') game.releasePendingToolUse(now);
  if (typeof game.toolUseBlocksPrimary === 'function' && game.toolUseBlocksPrimary()) return false;
  if (typeof game.cursed === 'function' && game.cursed('tools', now)) return false;
  const p = game.player; if (!p || !(p.hp > 0) || !clampWorn(game.save)) return false;
  const C = clampState(game); if (C.where !== whereOf(game)) { clearClampField(game); C.where = whereOf(game); }
  if (C.press.on || C.beam.on) return false;
  const P = C.press, d = aim(game, direction);
  P.on = true; P.t = 0; P.band = ''; P.dx = d.x; P.dy = d.y; P.action = fromInput || game._toolInputUpdate ? 'tool' : (game.attackAction || 'attack');
  P.held = fromInput || game._toolInputUpdate === true || !!game.attackAction; // pressed from a button: the release decides; a scripted press is a tap
  if (!P.held) { P.on = false; return tap(game, now, d); }
  return true;
}
const AIM = { x: 1, y: 0 };
function aim(game, direction) {
  const d = direction && Math.hypot(direction.x, direction.y) > .01 ? direction : typeof game.artAim === 'function' ? game.artAim(null) : game.save?.lastAim;
  const x = Number(d?.x) || 0, y = Number(d?.y) || 0, m = Math.hypot(x, y); if (m > 1e-6) { AIM.x = x / m; AIM.y = y / m; } else { AIM.x = 1; AIM.y = 0; } return AIM;
}
// The tap: the move the last note asks for, through the moves' gate (a tap in its last `buffer` s waits for it).
function tap(game, now, d) {
  const C = game.clamp, P = C.press, gate = Number(game.toolReadyAt) || 0;
  if (now < gate) { const wait = (gate - now) / 1000; if (wait <= C0.press.buffer + 1e-6) { P.queued = wait; P.qdx = d.x; P.qdy = d.y; } return false; }
  const last = C.count > 0 ? C.notes[C.count - 1] : 0;
  const scale = typeof game.toolCooldownScale === 'function' ? Number(game.toolCooldownScale()) || 1 : 1;
  game.toolReadyAt = now + C0.press.cooldown * 1000 * scale;
  if (last === 0) mindLance(game, now, d); else if (last === 1) recoilWave(game, now, d); else ringPulse(game, now);
  writeNote(game, 2, now);
  return true;
}
// The foes one blow has struck (a lance's pierce, a storm's chain): a fixed list, emptied after each use (nothing is marked on a foe).
const STRUCK = { list: new Array(12).fill(null), n: 0 };
const struck = (e) => { for (let i = 0; i < STRUCK.n; i++) if (STRUCK.list[i] === e) return true; return false; };
const clearStruck = () => { for (let i = 0; i < STRUCK.n; i++) STRUCK.list[i] = null; STRUCK.n = 0; };
function harmonyDamage(C) { for (const h of HARMONIES) if (h.damage && (C.harmony & h.bit)) return 1 + h.damage; return 1; }
function mindLance(game, now, d) {
  const C = game.clamp, L = C0.lance, x = cxOf(game), y = cyOf(game), amt = power(game, now) * L.share * harmonyDamage(C);
  let pierce = L.pierce; for (const h of HARMONIES) if (h.pierce && (C.harmony & h.bit)) pierce += h.pierce;
  let reach = L.range, hits = 0, last = -1; STRUCK.n = 0;
  while (hits < pierce && STRUCK.n < STRUCK.list.length) { // the nearest foe along the bolt not yet struck, then the next (no list is built)
    let best = null, bt = Infinity;
    for (const e of game.enemies || []) { if (!hittable(e) || struck(e)) continue;
      const ex = fx(e) - x, ey = fy(e) - y, t = ex * d.x + ey * d.y; if (t < -.2 || t > L.range + bodyR(e)) continue;
      const off = Math.abs(ex * d.y - ey * d.x); if (off > L.width + bodyR(e) - .2) continue; if (t >= last && t < bt) { bt = t; best = e; } }
    if (!best) break; STRUCK.list[STRUCK.n++] = best; last = bt; hits++; reach = Math.max(1, bt);
    strike(game, best, amt, now, L.stun, x, y);
  }
  clearStruck();
  C.stats.lances++; flash(C, 'lance', x, y, hits >= pierce ? reach : L.range, .28, d.x, d.y); headMove(C, 'thrust', L.poseMs, d.x, d.y);
}
function recoilWave(game, now, d) {
  const C = game.clamp, W = C0.wave, x = cxOf(game), y = cyOf(game), amt = power(game, now) * W.share * harmonyDamage(C), half = W.arc / 2 * Math.PI / 180, cos = Math.cos(half);
  for (const e of game.enemies || []) { if (!hittable(e)) continue; const ex = fx(e) - x, ey = fy(e) - y, m = Math.hypot(ex, ey);
    if (m > W.range + bodyR(e) - .38) continue; if (m > .5 && (ex * d.x + ey * d.y) / m < cos) continue;
    strike(game, e, amt, now, W.stun, x, y, W.knock); }
  C.stats.waves++; flash(C, 'wave', x, y, W.range, .36, d.x, d.y); headMove(C, 'tilt', W.poseMs, d.x, d.y);
}
function ringPulse(game, now) {
  const C = game.clamp, U = C0.pulse, x = cxOf(game), y = cyOf(game), amt = power(game, now) * U.share * harmonyDamage(C);
  let pull = U.pull, cripple = 0; for (const h of HARMONIES) if (h.pull && (C.harmony & h.bit)) { pull *= h.pull; cripple += h.cripple || 0; }
  for (const e of game.enemies || []) { if (!hittable(e)) continue; const ex = x - fx(e), ey = y - fy(e), m = Math.hypot(ex, ey);
    if (m > U.radius + bodyR(e) - .38) continue;
    const dealt = strike(game, e, amt, now, U.stun, x, y);
    if (!e.dead && m > U.rest && typeof game.clampKnock === 'function') { const k = Math.min(pull, m - U.rest); game.clampKnock(e, ex / m * k, ey / m * k); }
    if (dealt > 0 && typeof game.pullBuild === 'function') game.pullBuild(e, dealt * U.encumber, now);
    if (cripple > 0 && !e.dead && typeof game.crippleFoe === 'function') { game.crippleFoe(e, cripple, 0); C.stats.cripples++; } }
  C.stats.pulses++; flash(C, 'pulse', x, y, U.radius, .5); headMove(C, 'nod', U.poseMs, game.save?.lastAim?.x || 1, game.save?.lastAim?.y || 0);
}

// ---------------------------------------------------------------- the hold: bands, Perform and the Codas
const BANDS = { perform: 0, full: 0, max: 0 };
export function clampBands(k = 1) {
  const q = Math.max(.05, Math.min(1, Number(k) || 1)), b = C0.bands;
  BANDS.perform = b.perform * q; BANDS.full = b.full * q; BANDS.max = BANDS.full + (b.max - b.full) * Math.min(C0.breath.longCap, 1 / q);
  return BANDS;
}
const breathK = (game) => (typeof game?.chargeQuicken === 'function' ? Number(game.chargeQuicken(C0.breath.span)) || 1 : 1);
// The band a hold of `held` s past the grace is in: 'perform', 'medium' (Thoughtquake) or 'full' (Cyclops Lance).
export const clampBand = (held, k = 1) => { const b = clampBands(k), h = Number(held) || 0; return h >= b.full ? 'full' : h >= b.perform ? 'medium' : 'perform'; };
export const clampHolding = (game) => !!game?.clamp?.press?.on && game.clamp.press.t > C0.press.grace;
function release(game, now) {
  const C = game.clamp, P = C.press, held = P.t - C0.press.grace; P.on = false; P.band = '';
  if (!(game.player?.hp > 0)) return false;
  if (held < 0) { AIM.x = P.dx; AIM.y = P.dy; return tap(game, now, AIM); }
  const k = breathK(game), b = clampBands(k), band = clampBand(held, k);
  if (band === 'perform') return perform(game, now);
  if (band === 'medium') return thoughtquake(game, now);
  AIM.x = P.dx; AIM.y = P.dy; return cyclopsLance(game, now, ladderPerfect(held, b.full, b.max, k, windowOf(game)), AIM);
}
function fizzle(game) { const C = game.clamp; C.perform.fizzle = .45; C.perform.life = 0; C.stats.fizzles++; flash(C, 'fizzle', cxOf(game), cyOf(game), .5, .35); return false; }
// Perform: the refrain the last three notes spell joins the Litany (or rises a tier), and the notes clear.
function perform(game, now) {
  const C = game.clamp, ref = noteRefrain(C); if (ref < 0) { if (chargeFull(game) && faultAction(game, now)) return true; return fizzle(game); } // Fault Line: a Perform with nothing spelled spends a full charge (the Clamp's way to it without the staff)
  C.notes[0] = C.notes[1] = C.notes[2] = 0; C.count = 0; C.idle = 0;
  const cap = maxTier(game.save), T = C0.tiers, L = C0.litany; let slot = null, pins = 0, crowded = false;
  for (const s of C.litany) { if (s.on && s.ref === ref) slot = s; if (s.on && s.pinned) pins++; }
  if (slot) {
    if (slot.pinned) return fizzle(game); // already large and pinned: nothing to rise to until it runs out
    let want = Math.min(slot.tier + 1, cap);
    if (want === 2 && pins >= L.pins) { want = 1; crowded = true; } // a third large would not fit: it stays medium
    slot.tier = want; slot.pinned = want === 2; slot.left = tierSeconds(game.save, want, slot.pinned); slot.born = ++C.seq; slot.flash = .5;
    if (slot.pinned) C.stats.pins++;
  } else {
    for (const s of C.litany) if (!s.on) { slot = s; break; }
    if (!slot) for (const s of C.litany) if (!s.pinned && (!slot || s.born < slot.born)) slot = s; // the oldest unpinned gives way
    if (!slot) return fizzle(game);
    slot.on = true; slot.ref = ref; slot.tier = 0; slot.pinned = false; slot.left = tierSeconds(game.save, 0); slot.born = ++C.seq; slot.flash = .5;
  }
  C.stats.performs++; C.perform.ref = ref; C.perform.tier = slot.tier; C.perform.life = 1.1; C.perform.fizzle = 0;
  if (REFRAINS[ref].id === 'mending' && !(C.cd.mending > 0) && typeof game.clampHeal === 'function') { C.cd.mending = C0.mending.cooldown; C.stats.heals += Number(game.clampHeal(REFRAINS[ref].v[slot.tier], now)) || 0; }
  game.message = `${REFRAINS[ref].name}${slot.tier ? ` (${C0.tiers[slot.tier].name}${slot.pinned ? `, ${C0.messages.pinned}` : ''})` : ''}.${crowded ? ` ${C0.messages.pinsFull}` : ''}`;
  refreshFx(game); // after the message: a canticle learned now is the news
  flash(C, 'perform', cxOf(game), cyOf(game), .9, .6, 1, 0, ref); headMove(C, 'nod', 300, 1, 0);
  if (afterthoughtOn(game.save)) { const d = aim(game, null); C.stats.afterthoughts++; if (REFRAINS[ref].notes[2] === 'A') recoilWave(game, now, d); else ringPulse(game, now); } // Afterthought: free, no note, no gate
  return true;
}
const ballastFed = (game) => clampWithStaff(game.save) && !!game.rampart;
function spendBallast(game) { if (!ballastFed(game)) return 0; const K = game.rampart, b = Math.max(0, Number(K.ballast) || 0); K.ballast = 0; K.hold = 0; if (K.stats) K.stats.spent += b; return b; }
function refuse(game) { game.message = C0.messages.cooldown; return false; }
function thoughtquake(game, now) {
  const C = game.clamp, Q = C0.quake; if (C.cd.quake > 0) return refuse(game);
  let tiers = 0; for (const s of C.litany) if (s.on) tiers += s.tier + 1;
  if (!tiers) { game.message = C0.messages.empty; return fizzle(game); }
  const b = spendBallast(game), x = cxOf(game), y = cyOf(game), amt = power(game, now) * (Q.share + Q.perTier * tiers) * (1 + C0.ballast.per * b / 100);
  for (const e of game.enemies || []) if (hittable(e) && Math.hypot(fx(e) - x, fy(e) - y) <= Q.radius + bodyR(e) - .38) strike(game, e, amt, now, Q.stun, x, y, Q.knock);
  for (const s of C.litany) s.on = false; refreshFx(game);
  C.cd.quake = Q.cooldown; C.stats.quakes++; flash(C, 'quake', x, y, Q.radius, .75); headMove(C, 'raise', Q.poseMs, 1, 0);
  game.message = C0.messages.quake; game.clampVisual?.('quake', now); return true;
}
function cyclopsLance(game, now, perfect, d) {
  const C = game.clamp, Y = C0.cyclops; if (C.cd.cyclops > 0) return refuse(game);
  const b = spendBallast(game), B = C.beam, dir = d;
  B.on = true; B.left = Y.seconds; B.tick = 0; B.dx = dir.x; B.dy = dir.y; B.perfect = !!perfect; B.len = Y.range;
  B.power = power(game, now) * Y.share / Math.max(1, Math.round(Y.seconds / Y.tick)) * (1 + C0.ballast.per * b / 100) * (perfect ? PERFECT_BONUS : 1);
  C.cd.cyclops = Y.cooldown; C.stats.cyclops++; if (perfect) C.stats.perfects++;
  headMove(C, 'raise', Y.poseMs, dir.x, dir.y);
  game.message = perfect ? perfectMessage(C0.messages.cyclopsPerfect) : C0.messages.cyclops; game.clampVisual?.('cyclops', now); return true;
}
function tickBeam(game, C, dt, now) {
  const B = C.beam, Y = C0.cyclops; if (!B.on) return;
  B.x = cxOf(game); B.y = cyOf(game); B.left -= dt; B.tick += dt;
  let n = 0; while (B.tick >= Y.tick && n < 2) { B.tick -= Y.tick; n++; let near = Y.range;
    for (const e of game.enemies || []) { if (!hittable(e)) continue; const ex = fx(e) - B.x, ey = fy(e) - B.y, t = ex * B.dx + ey * B.dy;
      if (t < -.2 || t > Y.range + bodyR(e) || Math.abs(ex * B.dy - ey * B.dx) > Y.width + bodyR(e) - .2) continue;
      strike(game, e, B.power, now, .05, B.x, B.y); if (e.boss && t < near) near = Math.max(1, t); }
    B.len = near; }
  if (B.tick >= Y.tick) B.tick = 0; // a long frame: the rest are dropped, never banked
  if (B.left <= 0) B.on = false;
}

// ---------------------------------------------------------------- on each landed hit (game.ts landHit)
const BURN = new WeakMap(), TIDE = new WeakMap(), WITHER = new WeakMap();
let burnsLive = 0, tidesLive = 0;
export function clampLandHit(game, e, actual, now, src = null) {
  const C = game.clamp; if (!C || !(actual > 0) || !e) return;
  if (src && typeof src === 'object' && src.clampProc === true) return; // a refrain's own proc refreshes nothing and never procs again
  C.stats.hits++;
  for (const s of C.litany) if (s.on && !s.pinned) s.left = Math.min(tierSeconds(game.save, s.tier), s.left + C0.litany.refresh);
  refreshFx(game); if (!clampWorn(game.save)) return;
  const ember = FX[REFRAIN_INDEX.ember], storm = FX[REFRAIN_INDEX.storm], tide = FX[REFRAIN_INDEX.tide], wither = FX[REFRAIN_INDEX.withering];
  if (ember >= 0 && !e.dead) { let r = BURN.get(e); if (!r) { r = { until: 0, dps: 0, acc: 0 }; BURN.set(e, r); }
    const dps = actual * REFRAINS[REFRAIN_INDEX.ember].v[ember]; if (!(r.until > now)) { r.dps = dps; r.acc = 0; burnsLive++; } else r.dps = Math.max(r.dps, dps); r.until = now + C0.burn.seconds * 1000 * relicStatusDuration(game.save); } // the Timemaster's Garb (relic-armor.ts): set again on a refresh, never compounding
  if (tide >= 0 && !e.dead) { soakFoe(e, now, C0.tide.soak, relicStatusDuration(game.save)); let r = TIDE.get(e); if (!r) { r = { until: 0, x: e.x, y: e.y, slow: 0 }; TIDE.set(e, r); } if (!(r.until > now)) { r.x = e.x; r.y = e.y; tidesLive++; } r.until = now + C0.tide.soak * 1000 * relicStatusDuration(game.save); r.slow = REFRAINS[REFRAIN_INDEX.tide].v[tide]; }
  if (wither >= 0 && !e.dead && typeof game.crippleFoe === 'function') { const at = WITHER.get(e) || 0; if (now - at >= C0.wither.every * 1000) { WITHER.set(e, now); game.crippleFoe(e, REFRAINS[REFRAIN_INDEX.withering].v[wither], 0); C.stats.cripples++; } }
  if (storm >= 0) {
    shockFoe(e, now, relicStatusDuration(game.save));
    const T = harmonyOn(C, 'thunderhead') ? HARMONIES[0] : null, every = T ? T.every : 4;
    if (++C.hits >= every) { C.hits = 0; let n = REFRAINS[REFRAIN_INDEX.storm].v[storm] + (T ? T.extra : 0); const x = fx(e), y = fy(e); STRUCK.n = 0;
      while (n-- > 0 && STRUCK.n < STRUCK.list.length) { let best = null, bd = Infinity; for (const o of game.enemies || []) { if (o === e || !hittable(o) || struck(o)) continue; const d = Math.hypot(fx(o) - x, fy(o) - y); if (d <= C0.chain.radius && d < bd) { bd = d; best = o; } }
        if (!best) break; STRUCK.list[STRUCK.n++] = best; C.stats.chains++; chainFx(C, x, y, fx(best), fy(best)); proc(game, best, actual * C0.chain.share * (soaked(best, now) ? C0.chain.soaked : 1), now); }
      clearStruck(); }
  }
}
function tickFoes(game, C, dt, now) {
  if (!(burnsLive > 0) && !(tidesLive > 0)) return;
  let burns = 0, tides = 0;
  for (const e of game.enemies || []) { if (!e || typeof e !== 'object') continue;
    const r = BURN.get(e); if (r && r.until > 0) { if (r.until > now && hittable(e)) { burns++; r.acc += r.dps * dt; if (r.acc >= r.dps * C0.burn.tick) { const a = r.acc; r.acc = 0; C.stats.burnTicks++; proc(game, e, a * relicStatusDamage(game.save) /* the Timemaster's Garb */, now); } } else r.until = 0; }
    const q = TIDE.get(e); if (q && q.until > 0) { if (q.until > now && hittable(e)) { tides++; const dx = e.x - q.x, dy = e.y - q.y, m = Math.hypot(dx, dy);
        if (m > 1e-6 && m <= C0.tide.maxStep && typeof game.clampKnock === 'function') game.clampKnock(e, -dx * q.slow, -dy * q.slow); // this frame's step cut (a teleport is never touched)
        q.x = e.x; q.y = e.y; } else q.until = 0; }
  }
  burnsLive = burns; tidesLive = tides;
}

// ---------------------------------------------------------------- the frame
export function tickClamp(game, dt, now, held = false) {
  const C = game.clamp; if (!C) return;
  if (!(dt >= 0) || !Number.isFinite(dt)) dt = 0; dt = Math.min(dt, .25);
  const where = whereOf(game); if (C.where !== where) { clearClampField(game); C.where = where; }
  const p = game.player; if (!(p?.hp > 0)) { clearClamp(game); return; }
  const worn = clampWorn(game.save);
  for (const q of C.flashes) if (q.life > 0) q.life = Math.max(0, q.life - dt);
  for (const q of C.chains) if (q.life > 0) q.life = Math.max(0, q.life - dt);
  C.cd.quake = Math.max(0, C.cd.quake - dt); C.cd.cyclops = Math.max(0, C.cd.cyclops - dt); C.cd.mending = Math.max(0, C.cd.mending - dt);
  C.perform.life = Math.max(0, C.perform.life - dt); C.perform.fizzle = Math.max(0, C.perform.fizzle - dt); C.press.bandFlash = Math.max(0, C.press.bandFlash - dt);
  if (C.head.kind) { C.head.t += dt; if (C.head.t >= C.head.dur) C.head.kind = ''; }
  // the notes: forgotten after a while with none
  if (C.count > 0) { C.idle += dt; if (C.idle >= C0.notes.forget) { C.notes[0] = C.notes[1] = C.notes[2] = 0; C.count = 0; C.idle = 0; } }
  // the Litany: unpinned run down (hits give time back, clampLandHit); a pin runs out to medium, cyclable again
  const cap = maxTier(game.save);
  for (const s of C.litany) { if (!s.on) continue; s.flash = Math.max(0, s.flash - dt); s.left -= dt;
    if (s.tier > cap) { s.tier = cap; s.pinned = false; s.left = Math.min(s.left, tierSeconds(game.save, cap)); } // the staff put away: the Litany falls to what the Clamp alone holds
    if (s.left > 0) continue;
    if (s.pinned) { s.pinned = false; s.tier = 1; s.left = tierSeconds(game.save, 1); s.born = ++C.seq; } else s.on = false; }
  refreshFx(game);
  if (!worn) { C.press.on = false; C.press.queued = 0; C.beam.on = false; }
  // Mending's slow heal while it sounds (Quiet Mind doubles it)
  const mend = FX[REFRAIN_INDEX.mending]; if (worn && mend >= 0 && typeof game.clampHeal === 'function') game.clampHeal(C0.mending.regen * (harmonyOn(C, 'quiet') ? HARMONIES[3].regen : 1) * dt, now, true);
  // the press: a tap on its release, a hold into the bands
  const P = C.press;
  if (P.on) {
    if (now < (p.dodgeUntil || 0) || now < (p.castUntil || 0)) { P.on = false; P.band = ''; }
    else { P.t += dt; if (P.t > C0.press.grace) { const k = breathK(game), band = clampBand(P.t - C0.press.grace, k); if (band !== P.band) { if (P.band) P.bandFlash = .35; P.band = band; } }
      if (!held) release(game, now); else if (P.t - C0.press.grace >= clampBands(breathK(game)).max) release(game, now); }
  }
  if (P.queued > 0) { P.queued -= dt; if (P.queued <= 1e-9) { P.queued = 0; AIM.x = P.qdx; AIM.y = P.qdy; tap(game, now, AIM); } }
  tickBeam(game, C, dt, now);
  tickFoes(game, C, dt, now);
}

// ---------------------------------------------------------------- the HUD (main.ts) and the views
const HUD = { worn: false, staff: false, notes: [0, 0, 0], count: 0, refrain: -1, pair: [-1, -1], holding: false, band: '', litany: [], perform: -1, performTier: 0, fizzle: 0, harmony: 0, cd: null, beam: false, cap: 0 };
for (let i = 0; i < C0.litany.slots; i++) HUD.litany.push({ on: false, ref: 0, tier: 0, left: 0, max: 1, pinned: false });
export function clampHud(game) {
  const C = game?.clamp, H = HUD; H.worn = clampWorn(game?.save); H.staff = clampWithStaff(game?.save); H.cap = maxTier(game?.save);
  H.count = C ? C.count : 0; for (let i = 0; i < 3; i++) H.notes[i] = C ? C.notes[i] : 0;
  H.refrain = noteRefrain(C); const pr = notePair(C); H.pair[0] = pr[0]; H.pair[1] = pr[1];
  H.holding = clampHolding(game); H.band = H.holding ? C.press.band : '';
  for (let i = 0; i < C0.litany.slots; i++) { const s = C?.litany[i], o = H.litany[i]; o.on = !!s?.on; if (!o.on) continue; o.ref = s.ref; o.tier = s.tier; o.left = Math.max(0, s.left); o.max = tierSeconds(game.save, s.tier, s.pinned); o.pinned = s.pinned; }
  H.perform = C && C.perform.life > 0 ? C.perform.ref : -1; H.performTier = C ? C.perform.tier : 0; H.fizzle = C ? C.perform.fizzle : 0; H.harmony = C ? C.harmony : 0; H.cd = C ? C.cd : null; H.beam = !!C?.beam.on;
  return H;
}
export const notesText = (H) => { let s = ''; for (let i = 0; i < 3; i++) s += i < H.count ? (H.notes[i] === 1 ? '◆' : '○') : '·'; return s; };

// ---------------------------------------------------------------- exact resume (playerRuntime.skullClamp)
const r3 = (n) => Math.round((Number(n) || 0) * 1000) / 1000;
export function savedClamp(game) {
  const C = game?.clamp; if (!C) return null;
  let any = C.count > 0 || C.cd.quake > 0 || C.cd.cyclops > 0 || C.cd.mending > 0; for (const s of C.litany) if (s.on) any = true;
  if (!any) return null;
  return { v: 1, notes: C.notes.slice(0, C.count), idle: r3(C.idle), hits: C.hits,
    litany: C.litany.filter((s) => s.on).map((s) => ({ id: REFRAINS[s.ref].id, tier: s.tier, left: r3(s.left), pinned: s.pinned, born: s.born })),
    cd: { quake: r3(C.cd.quake), cyclops: r3(C.cd.cyclops), mending: r3(C.cd.mending) } };
}
export function restoreClamp(game, raw) {
  if (game.clamp) clearClamp(game);
  if (!raw || typeof raw !== 'object' || raw.v !== 1) return null;
  const C = clampState(game), notes = Array.isArray(raw.notes) ? raw.notes.slice(-3) : [];
  C.count = 0; for (const n of notes) if (n === 1 || n === 2) C.notes[C.count++] = n;
  C.idle = num(raw.idle, 0, C0.notes.forget); C.hits = Math.floor(num(raw.hits, 0, 3));
  const cap = maxTier(game.save); let pins = 0, seq = 0;
  const list = Array.isArray(raw.litany) ? raw.litany.slice(0, C0.litany.slots) : [];
  for (let i = 0; i < list.length; i++) { const q = list[i], ref = REFRAIN_INDEX[q?.id]; if (!Number.isInteger(ref)) continue;
    const s = C.litany.find((x) => !x.on); if (!s || C.litany.some((x) => x.on && x.ref === ref)) continue;
    let tier = Math.floor(num(q.tier, 0, cap)); let pinned = q.pinned === true && tier === 2 && pins < C0.litany.pins; if (tier === 2 && !pinned) tier = 1; if (pinned) pins++;
    s.on = true; s.ref = ref; s.tier = tier; s.pinned = pinned; s.left = num(q.left, 0, tierSeconds(game.save, tier, pinned)); s.born = Math.floor(num(q.born, 0, 1e9)); seq = Math.max(seq, s.born); if (!(s.left > 0)) s.on = false; }
  C.seq = seq;
  const cd = raw.cd || {}; C.cd.quake = num(cd.quake, 0, C0.quake.cooldown); C.cd.cyclops = num(cd.cyclops, 0, C0.cyclops.cooldown); C.cd.mending = num(cd.mending, 0, C0.mending.cooldown);
  refreshFx(game); return C;
}
