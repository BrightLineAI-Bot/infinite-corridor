// Mage Master (Tim, 2026-12-12): the Salvage Blade's mage passive, a Transit Lattice passive held as `field:mage-master`
// (lattice-fields.ts TOOL_FORMS). Every number is in MAGE_MASTER below; game.ts supplies the hooks (magePower, mageBlow,
// pullBuild, moveGrounded, artOpen, artAim, reachLock, orreryWhere, chargeQuicken) and calls mageSwing once a landed swing,
// tickMageMaster every frame; weapon-arts.ts hands its charge to this ladder (game.ts mageLadder / mageHoldTick / mageRelease);
// combat-visuals.ts calls drawMageMaster (both views: Close View projects the floor layer and lifts the mages and orbs as cards).
//
// 1. THE MAGE METER. `meter.pips` pips (save.mageMeter, additive at schema 14: ensureMageMeter in freshSave and migrateSave).
//    With Mage Master held and the Salvage Blade in hand, every `meter.hitsPerPip`-th swing that lands (its contact; never an
//    Echo copy or the Shadow Clone's) fills a pip; full, hits count nothing. Drawn as compact pips under the charge ring.
// 2. THE CHARGE LADDER. The Salvage Blade's art charge (weapon-arts.ts: three presses arm it, hold past the grace) runs on these
//    bands, in seconds held past the grace, in place of the ring's perfect window (with Mage Master held, Transpose or not):
//    - SMALL, released before `bands.small`: with Transpose held, its seal is set as today (sealBase "early"); without, a burst
//      of magic `small.share` × the mage power round her (`small.radius`). Either way the Mage buff: +`buff.spellDamage` Spell
//      Damage for `buff.seconds` s (+`buff.transpose` with Transpose held: "if you have transpose you'll get the most good"),
//      and the mages strike `buff.mages` harder while it lasts.
//    - MEDIUM, from `bands.small` to `bands.full`: every mage glows and charges with her; a foe touching a charging mage
//      (`touch.radius`) takes `touch.share` every `touch.tick` s. Released, each mage lobs a great orb at its foe that lands and
//      bursts into a ring of energy expanding all round (`wave`), `big.min` → `big.max` × the mage power by how far through the
//      band she held. With no mage out, she launches one great orb herself (Tim, 2026-12-12).
//    - FULL, from `bands.full`: released (or held to `bands.max`, the cap: it releases itself) it summons a mage where she
//      stands for one pip. No pip: it fizzles with a grey puff and a line, and the stored charge is kept. With no mage out
//      (Tim, 2026-12-12) the switch `noMageFull` decides: "pips" (default): an empty meter fills `noMage.pips` pips and summons
//      nothing (a pip in hand summons as ever); "two" summons `noMage.mages` mages at once for at most `noMage.cost` pip.
//    PERFECT (charge-ring.ts: the gold window at the full band's start; Tim, 2026-12-17): the mage it summons is sublime, a red
//    crystal atop its staff and +`sublime.damage` on all it deals; a perfect gathering (no mage summoned) banks the sublime on the
//    meter (save.mageMeter.sublime, additive) for the next mage summoned.
//    Gathered Breath (game.chargeQuicken(`breath.span`) = k ≤ 1) brings both thresholds to k × and holds the full band open
//    min(`breath.longCap`, 1 / k) × as long, so the maximum hold is longer.
// 3. THE BLACK MAGES. Up to `mages.cap`; a new one takes the oldest's place. Each stands where it was summoned (with Drift Field it moves with her: `drift`) for `mages.life`
//    s (never extended), rising for `mages.rise` s, and every `mages.cadence` s casts a magic orb at the Wayfarer's lock if in
//    its `range`, else the nearest foe. Each is a small Transpose pylon: standing within `pylon.radius` of N mages gives
//    +N × `pylon.spellDamage` Spell Damage (at most `pylon.cap`) and +`pylon.damageTaken` damage taken; N follows her each frame,
//    and once none is near the last N lingers `pylon.linger` s. Never on top of the seal's own buff.
// 4. EMPOWERED. A mage standing within the Transpose seal's normal radius (WEAPON_ARTS.arts.transpose.radius; summoned in it or
//    the seal set over it) is empowered: its orbs, touch and rings deal `empowered.damage` ×, build Encumbered (their damage ×
//    `empowered.encumber` fills the meter, hit-cast-passives.ts ENCUMBERED) and pull foes `empowered.pull` tiles toward the mage.
//    The seal grows `seal.grow` tiles of radius for each (weapon-arts.ts sealRadius reads seal.grow; eased at `seal.rate`), and
//    its buff rises `seal.perMage` Spell Damage each, at most `seal.cap` more.
// 5. ECHO (Tim, 2026-12-12). Echo glyphs in the Salvage Blade: every mage orb and every great orb (a mage's or her own) is
//    followed by the blade's Echo copies (glyphs.ts echoPlan, melee host: delays in ms, shares), fired from where its caster stood
//    at its foe (else, a great orb, where the first landed). Pending copies sit in a fixed `echo.pool`; copies make no copies.
//
// Bounded: fixed pools made once (`mages.cap` mages, `orb.pool` orbs, `big.pool` great orbs, `wave.pool` rings each with a
// `wave.hits` hit list, `echo.pool` pending Echo copies, `view.flashes` flashes); nothing is allocated per frame. Runtime game.mageMaster; the mages and the buff
// are saved for exact resume (savedMageMaster, in the area they stand), orbs, rings, pending Echo copies and flashes in flight are not (a reload ends
// them; nothing else does: a dodge, Drift Field's or any, leaves every shot in flight to land, Tim 2026-12-30). A pause stops it all (update time). A new area clears it. Reduced motion and safe mode hold the mages still; the low
// quality tier drops the motes and trails.
import { unharmablePerson } from "./townsfolk.js?v=r1571-0d14eaace995";
import { weaponKey } from "./items.js?v=r1571-0d14eaace995";
import { latticePassives } from "./transit-lattice.js?v=r1571-0d14eaace995";
import { hypot2 } from "./close-view-mesh.js?v=r1571-0d14eaace995";
import { WEAPON_ARTS, placeSeal, artAnchored, sealRadius } from "./weapon-arts.js?v=r1571-0d14eaace995";
import { ladderPerfect, windowOf, perfectMessage, chargeRingSpec, ringFromBands, drawChargeRing, CHARGE_RING_PASS } from "./charge-ring.js?v=r1571-0d14eaace995"; // the shared charge ring and perfect window (2026-12-16)

const f = Object.freeze;
export const MAGE_MASTER = f({
  key: "mage-master", field: "field:mage-master", name: "Mage Master", weapon: "salvage-blade", weaponName: "Salvage Blade", transpose: "field:transpose",
  meter: f({ pips: 3, hitsPerPip: 3 }),
  // The mage power (game.ts magePower): (base × SPELL_POWER.base + `focus` × SPELL_POWER.focus a Focus rank past the first + the
  // magic bonus) × SPELL_POWER.scale × the Salvage Blade's glyph damage × Spell Damage (the seal, the Mage buff, meals...).
  power: f({ base: 3, focus: 1 }),
  mages: f({ cap: 3, life: 20, rise: .45, fade: 1, cadence: .7, /* Tim, 2026-12-12: faster (was 1.2) */ first: .5, range: 7, castPose: .35 }),
  orb: f({ pool: 24, /* Echo copies too (was 12) */ speed: 8, radius: .22, range: 9, turn: 5, share: 1, stun: .08, lift: .62 }),
  // Tim, 2026-12-12: +10% per mage she stands near, up to +30% (radius 1.2 → 2 so three can be near); the count follows her each
  // frame while any is near, and lingers `linger` s (at the last count) once none is.
  pylon: f({ radius: 2, spellDamage: .1, cap: .3, damageTaken: .02, linger: .5 }),
  bands: f({ small: .6, full: 2, max: 2.8 }),
  breath: f({ span: 2, longCap: 1.6 }),
  // The perfect window (charge-ring.ts: it opens with the full band). The full band summons rather than strikes, so a perfect full
  // release takes its bonus this way (Tim, 2026-12-17: "the perfect charge window should give you sublime mages... their crystals
  // will be red, at the top of their staffs... like five percent more damage"): the mage it summons is SUBLIME, dealing 1 +
  // `damage` × on everything it deals (orbs, great orbs and their rings, the touch, their Echo copies). A perfect full charge that
  // summons nothing (no mage out, an empty meter: it gathers pips) banks the sublime on the meter (save.mageMeter.sublime) for the
  // next mage summoned. A sublime mage is an ordinary mage for the cap, the pylon and the seal. (It replaced 2026-12-16's Mage buff.)
  sublime: f({ damage: .05 }),
  small: f({ radius: 2.2, share: 1.4, stun: .2 }),
  buff: f({ seconds: 5, spellDamage: .15, transpose: .3, mages: .25 }),
  touch: f({ radius: .85, tick: .3, share: .25 }),
  big: f({ pool: 9, /* three mages, each with two Echo copies (was 3) */ speed: 7, range: 8, ahead: 3, peak: 1.6, radius: .4, min: 1.2, max: 3.2 }),
  wave: f({ pool: 12, /* (was 6) */ radius: 3.2, time: .7, tail: .35, hits: 16, stun: .3 }),
  empowered: f({ damage: 1.5, encumber: 2, pull: .35, pullMin: .8 }),
  seal: f({ grow: .5, rate: 2.5, perMage: .1, cap: .3 }),
  // Echo glyphs in the Salvage Blade (Tim, 2026-12-12): every orb and great orb (a mage's, or her own) is followed by the blade's
  // Echo copies, at the melee Echo's delays and shares (glyphs.ts echoPlan through game.ts mageEchoPlan). `pool` pending copies at
  // most (a copy with no slot is dropped); a copy fires as an orb (orb pool) or a great orb (big pool) and makes no copies itself.
  echo: f({ pool: 16 }),
  // A full charge with no mage out (Tim, 2026-12-12: "a full charge with no mages out gives you two mage charges"). One switch:
  // "pips" (Tim confirmed): with the meter empty it fills `noMage.pips` Mage meter pips (to the meter's cap) and summons nothing,
  //   in place of the fizzle; with a pip in hand it summons as ever. From empty: 1st full charge 0 → 2 pips, 2nd summons (2 → 1),
  //   3rd summons the second mage (1 → 0).
  // "two": it summons `noMage.mages` mages at once (side by side, `noMage.spread` tiles apart) for at most `noMage.cost` pip (none
  //   needed). Any other value reads as "pips".
  noMageFull: "pips",
  noMage: f({ pips: 2, mages: 2, cost: 1, spread: .8 }),
  // Drift Field (Tim, 2026-12-27: "as you dodge... they'll still shoot, just repositioned around you"; 2026-12-30: "the mages
  // shouldn't disappear. They should become fixed points around you. As you move, they move too; as you dodge, they move with
  // you... They only pop in if they're a farther distance away", and "that rule for the Drift Field orbs should not be in place").
  // With the Transit Lattice's Drift Field passive (`field`) every live mage holds a fixed offset from her and glides with her,
  // walking and dodging alike: a new mage takes its `formation` slot `summon` tiles out (slot i at `start` + i x `step` radians, i
  // its pool place, so three mages never share one; close, so a foe she stands on is in their touch); a mage already out when
  // the field is first read keeps the offset it has, or, further than `radius`, takes its slot `ring` tiles out. Each frame it closes `follow` (per second, an exponential approach: 1 - e^(-follow dt)
  // of the gap) toward her place plus its offset, so it keeps up with a dodge with no vanish or reappearance. Only a mage further
  // than `snap` tiles from its place (a teleport, a long fall) snaps there, with the vanish and summon flashes. It may hover over
  // a wall or lethal ground (it never sticks; its orbs fly free until they leave the wall). Casting, its cooldown, target, the
  // charge glow, the touch, lifetimes and every shot in flight are as ever. Without the field they stand where they are.
  // Holding the Salvage Blade's charge (Tim, 2026-12-30: "you can hold the charge while dodge bursting around"): with Mage Master
  // and Drift Field both held, a dodge no longer cancels the charge (weapon-arts.ts through game.artDodgeHold: mageDriftHold).
  drift: f({ field: "field:drift-field", radius: 6, follow: 18, snap: 6, snapFlash: .7, summon: .6, formation: f({ ring: 1.8, start: -Math.PI / 2, step: 2 * Math.PI / 3 }) }),
  // Forestroke (brawler-spells.ts FORESTROKE; Tim, 2026-12-27: "Forestroke is not casting the mages in Mage Master"): the spell
  // releases the ladder's small band (the seal with Transpose, else the burst, and the Mage buff) and then, with `summon`, the
  // full band's summoning as a full charge makes it (never perfect): a mage for a pip (`mages.cap` at most, the oldest giving
  // way), or with no mage out the `noMageFull` rule (an empty meter gathers its pips). An empty meter with mages out: nothing more.
  forestroke: f({ summon: true }),
  view: f({ flashes: 8, flashLife: .45, lives: f({ summon: .8, vanish: .75, land: .5, fizzle: .6 }), bandFlash: .35, growFlash: .6, ring: WEAPON_ARTS.view.ring, outline: "#05030a", tether: "#e6c8ff",
    robe: "#2b2346", robeLit: "#3f3468", trim: "#d9b45a", hood: "#1b1530", hoodRim: "#6a58a0", face: "#06040b", eyes: "#ffd35a",
    staff: "#5a3e2b", crystal: "#c9a6ff", crystalCore: "#fff4ff",
    /* a sublime mage's red crystal, its core, and its red-orange charge (against the gold `charge`) */ sublime: "#ff2b3d", sublimeCore: "#ffd9dc", sublimeCharge: "#ff5a2e", glow: "#9d7bff", charge: "#ffe3a0", seal: "#d6a8ff", shadow: "#0a0614",
    orb: "#7d54e0", orbCore: "#f3e9ff", wave: "#a98bff", waveCore: "#efe4ff", fizzle: "#8c8796",
    track: "#2a2040", small: "#c9b6ff", medium: "#8f6bff", full: "#ffd86a", fill: "#fff6e0", pip: "#b48cff", pipEmpty: "#3a3150" }),
  messages: f({ gather: "Two mage charges gather.", summonTwo: "Two black mages answer your call.", selfOrb: "You hurl a great orb of mage-fire.", summon: "A black mage answers your call.", replace: "A black mage answers; your oldest fades.", fizzle: "The Mage meter is empty: the summoning fizzles.",
    burst: "Mage Master: a burst of magic, and your magic swells.", sublime: "A sublime mage answers, its crystal red.", sublimeSummon: "A sublime mage answers your call.", sublimeBank: "Your next mage will be sublime.", seal: "Mage Master: the seal is set, and your magic swells.", waves: "Mage Master: your mages loose their great orbs!" }),
});
const M = MAGE_MASTER, T = WEAPON_ARTS.arts.transpose;

// ---------------------------------------------------------------- who holds it (memoised by the item and the passives: no allocation a frame)
const HELD = { item: undefined, list: undefined, len: -1, salvage: false, mm: false, tr: false, drift: false };
function held(save) {
  const item = save?.equipment?.primary || null, list = latticePassives(save);
  if (HELD.item !== item || HELD.list !== list || HELD.len !== list.length) { HELD.item = item; HELD.list = list; HELD.len = list.length;
    HELD.salvage = !!item && weaponKey(item) === M.weapon; HELD.mm = list.includes(M.field); HELD.tr = list.includes(M.transpose); HELD.drift = list.includes(M.drift.field); }
  return HELD;
}
export const mageMasterHeld = (save) => held(save).mm;
// On: Mage Master held and the Salvage Blade in hand. The charge ladder is this.
export const mageOn = (save) => { const h = held(save); return h.mm && h.salvage; };
// Drift Field held: the mages move with her (MAGE_MASTER.drift).
export const mageDriftHeld = (save) => held(save).drift;
// The charge ladder held through a dodge: Mage Master on (the blade in hand) with Drift Field (game.ts artDodgeHold, weapon-arts.ts).
export const mageDriftHold = (save) => { const h = held(save); return h.mm && h.salvage && h.drift; };
export const mageTransposeHeld = (save) => held(save).tr;

// ---------------------------------------------------------------- the meter (save.mageMeter)
const whole = (v, hi) => Math.max(0, Math.min(hi, Math.floor(Number(v) || 0)));
const part = (v) => { const n = Number(v); return Number.isFinite(n) ? Math.max(0, Math.min(.999999, n)) : 0; }; // Brimming's part of a hit (save.mageMeter.part, 0..1)
// Additive at schema 14: { pips, hits } and, only while a perfect gathering's sublime is banked (2026-12-17), sublime: true
// (kept only with a pip to summon it; otherwise dropped). Unknown fields are kept.
export function ensureMageMeter(s) {
  if (!s || typeof s !== "object") return s;
  const m = s.mageMeter && typeof s.mageMeter === "object" && !Array.isArray(s.mageMeter) ? s.mageMeter : {};
  const pips = whole(m.pips, M.meter.pips), out = { ...m, pips, hits: pips >= M.meter.pips ? 0 : whole(m.hits, M.meter.hitsPerPip - 1) };
  if ("sublime" in out) { if (m.sublime === true && pips > 0) out.sublime = true; else delete out.sublime; }
  if ("part" in out) { const q = pips >= M.meter.pips ? 0 : part(m.part); if (q > 0) out.part = q; else delete out.part; } // Brimming's part of a hit (2026-12-24), only while some is carried
  s.mageMeter = out;
  return s;
}
// The banked sublime (a perfect gathering's): true while the next mage summoned will be sublime.
export const mageSublimeBanked = (save) => save?.mageMeter?.sublime === true && magePips(save) > 0;
const meter = (save) => (save.mageMeter && typeof save.mageMeter === "object" ? save.mageMeter : ensureMageMeter(save).mageMeter);
export const magePips = (save) => whole(save?.mageMeter?.pips, M.meter.pips);
// A landed swing (game.ts primaryAttack, at its contact; not an Echo copy): every `hitsPerPip`-th fills a pip. Returns the pips.
export function mageSwing(game, hits) {
  const save = game?.save; if (!save || !mageOn(save)) return -1;
  let landed = false; if (hits) for (const e of hits) if (e && !unharmablePerson(e)) { landed = true; break; }
  const m = meter(save); if (!landed || m.pips >= M.meter.pips) return m.pips;
  const fill = typeof game.meterFill === "function" ? Number(game.meterFill()) : 1, step = Number.isFinite(fill) && fill > 1 ? Math.min(2, fill) : 1; // Brimming (glyphs.ts METER_GLYPH): a swing counts `step` hits
  if (step > 1) { const due = part(m.part) + step, n = Math.floor(due + 1e-9); m.part = Math.max(0, due - n); m.hits = whole(m.hits, M.meter.hitsPerPip) + n; } else m.hits = whole(m.hits, M.meter.hitsPerPip) + 1;
  if (m.hits >= M.meter.hitsPerPip) { m.hits -= M.meter.hitsPerPip; m.pips = Math.min(M.meter.pips, whole(m.pips, M.meter.pips) + 1); if (m.pips >= M.meter.pips) { m.hits = 0; if ("part" in m) delete m.part; } if (game.mageMaster) game.mageMaster.pipFlash = 1; } // a hit counted past the pip (Brimming) carries to the next
  return m.pips;
}

// ---------------------------------------------------------------- the ladder's bands (pure)
const BANDS = { small: 0, full: 0, max: 0 };
// The bands for Gathered Breath's scale `k` (game.chargeQuicken(breath.span); 1 with none), written into one fixed record.
export function mageBands(k = 1) {
  const q = Math.max(.05, Math.min(1, Number(k) || 1)), B = M.bands;
  BANDS.small = B.small * q; BANDS.full = B.full * q; BANDS.max = BANDS.full + (B.max - B.full) * Math.min(M.breath.longCap, 1 / q);
  return BANDS;
}
export const mageBand = (heldFor, k = 1) => { const b = mageBands(k), h = Number(heldFor) || 0; return h >= b.full ? "full" : h >= b.small ? "medium" : "small"; };
// How far through the medium band (0..1) and the great orbs' share of the mage power.
export const mediumFrac = (heldFor, k = 1) => { const b = mageBands(k); return Math.max(0, Math.min(1, ((Number(heldFor) || 0) - b.small) / Math.max(1e-6, b.full - b.small))); };
export const bigShare = (heldFor, k = 1) => M.big.min + (M.big.max - M.big.min) * mediumFrac(heldFor, k);
const breathK = (game) => (typeof game?.chargeQuicken === "function" ? Number(game.chargeQuicken(M.breath.span)) || 1 : 1);

// ---------------------------------------------------------------- state (game.mageMaster)
const enemyBodyRadius = (e) => Math.max(.28, Number(e?.bodyRadius) || .38);
const extra = (e) => Math.max(0, enemyBodyRadius(e) - .38);
const hittable = (e) => !!e && !e.dead && !e.untargetable && !e.hidden && !unharmablePerson(e) && Number(e.hp) > 0;
const fx = (e) => e.x + .5, fy = (e) => e.y + .45;
// `gl`: the Salvage Blade's glyphs as the mage was summoned (Tim, 2026-12-30: "mages should keep your Salvage Blade glyphs... if
// you had Echoes, it'll add more shots to them"), filled by game.mageGlyphSnap: `ids` the glyph ids, `damage` their melee damage
// multiple, `copies` (the first `n`) the blade's Echo copies (glyphs.ts echoPlan). A preset swap to another primary changes
// nothing for a mage already out. `set` false (a game without the hook, an old saved mage): it reads the primary in hand, as before.
const GL_IDS = 8, GL_COPIES = 3; // at most a snapshot's glyph ids, its Echo copies (echoPlan makes one or two)
function makeGl() { return { set: false, ids: [], damage: 1, n: 0, copies: Array.from({ length: GL_COPIES }, () => ({ delay: 0, share: 0 })) }; }
export const MAGE_GLYPH_LIMITS = Object.freeze({ ids: GL_IDS, copies: GL_COPIES });
function makeMage(i) { return { i, on: false, x: 0, y: 0, left: 0, age: 0, cool: 0, cast: 0, dx: 1, dy: 0, glow: 0, emp: false, sublime: false, seq: 0, spec: null, drift: false, ox: 0, oy: 0, gl: makeGl() }; }
// A mage's glyph snapshot from the blade in hand (ids null) or from saved ids. False when the game has no hook (the mage reads the hand).
function snapGlyphs(game, m, ids = null) { m.gl.set = false; if (typeof game?.mageGlyphSnap !== "function") return false; game.mageGlyphSnap(m.gl, ids); return m.gl.set === true; }
function makeOrb() { return { on: false, x: 0, y: 0, dx: 1, dy: 0, left: 0, power: 0, emp: false, mx: 0, my: 0, foe: null, age: 0, echo: false, spec: null, free: false }; } // `free`: cast from over a wall (a Drift Field mage hovering there), it flies on until it leaves the wall
function makeBig() { return { on: false, x0: 0, y0: 0, x1: 0, y1: 0, x: 0, y: 0, lift: 0, t: 0, dur: 1, power: 0, emp: false, mx: 0, my: 0, echo: false, spec: null }; }
function makeWave() { return { on: false, x: 0, y: 0, age: 0, power: 0, emp: false, mx: 0, my: 0, echo: false, n: 0, hit: Array.from({ length: M.wave.hits }, () => null) }; }
// A pending Echo copy: `big` a great orb (else an orb), `left` s until it fires from (x, y) (where its caster stood) at `foe`
// (else, for a great orb, where the first landed: tx, ty), with `power` already the copy's share.
function makeEcho() { return { on: false, big: false, left: 0, x: 0, y: 0, dx: 1, dy: 0, foe: null, tx: 0, ty: 0, power: 0, emp: false }; }
export function mageState(game) {
  return (game.mageMaster ||= {
    where: typeof game.orreryWhere === "function" ? game.orreryWhere() : "",
    mages: Array.from({ length: M.mages.cap }, (_, i) => makeMage(i)),
    orbs: Array.from({ length: M.orb.pool }, makeOrb),
    bigs: Array.from({ length: M.big.pool }, makeBig),
    waves: Array.from({ length: M.wave.pool }, makeWave),
    echoes: Array.from({ length: M.echo.pool }, makeEcho),
    flashes: Array.from({ length: M.view.flashes }, () => ({ life: 0, max: 1, kind: "", x: 0, y: 0, r: 0 })),
    buff: 0, buffAmt: 0, pylon: 0, pylonN: 0, touch: M.touch.tick, charging: false, chargeK: 0, band: "", seq: 0, pipFlash: 0, empowered: 0, bandFlash: 0, growFlash: 0,
    stats: { snaps: 0, orbs: 0, orbHits: 0, bigs: 0, waveHits: 0, touches: 0, summons: 0, fizzles: 0, gathers: 0, echoes: 0, echoDrops: 0, perfects: 0, sublimes: 0 }, // running counts (tests; never saved)
  });
}
export function clearMageMaster(game) {
  const K = game.mageMaster; if (!K) return;
  for (const m of K.mages) m.on = false; for (const o of K.orbs) { o.on = false; o.foe = null; } for (const b of K.bigs) b.on = false;
  for (const w of K.waves) { w.on = false; w.n = 0; for (let i = 0; i < w.hit.length; i++) w.hit[i] = null; } for (const q of K.flashes) q.life = 0;
  for (const c of K.echoes) { c.on = false; c.foe = null; }
  K.charging = false; K.chargeK = 0; K.pylon = 0; K.pylonN = 0; K.empowered = 0; for (const m of K.mages) m.drift = false;
}
function flash(K, kind, x, y, r) { let q = K.flashes[0]; for (const z of K.flashes) { if (!(z.life > 0)) { q = z; break; } if (z.life < q.life) q = z; } const life = M.view.lives[kind] || M.view.flashLife; q.life = life; q.max = life; q.kind = kind; q.x = x; q.y = y; q.r = r; }
export function liveMages(game) {
  const K = game.mageMaster, n = { mages: 0, orbs: 0, bigs: 0, waves: 0, flashes: 0, echoes: 0 }; if (!K) return n;
  for (const c of K.echoes) if (c.on) n.echoes++; for (const m of K.mages) if (m.on) n.mages++; for (const o of K.orbs) if (o.on) n.orbs++; for (const b of K.bigs) if (b.on) n.bigs++; for (const w of K.waves) if (w.on) n.waves++; for (const q of K.flashes) if (q.life > 0) n.flashes++;
  return n;
}

// ---------------------------------------------------------------- the buff (read by game.ts armorGlyphBonus, as Transpose's seal)
// Keyed by the live save, never stored in it: { spellDamage, damageTaken } now, or null. One record a save, rewritten in place.
const MAGE_BUFF = new WeakMap();
export function mageBonus(save) { if (!save || typeof save !== "object") return null; const b = MAGE_BUFF.get(save); return b && (b.spellDamage || b.damageTaken) ? b : null; }
function setBonus(save, sd, dt) {
  let b = MAGE_BUFF.get(save); if (!b) { if (!sd && !dt) return; b = { spellDamage: 0, damageTaken: 0 }; MAGE_BUFF.set(save, b); }
  b.spellDamage = sd; b.damageTaken = dt;
}
export const mageBuffLeft = (game) => Math.max(0, Number(game?.mageMaster?.buff) || 0);

// ---------------------------------------------------------------- power and blows
const power = (game, m = null) => Math.max(0, Number(typeof game.magePower === "function" ? game.magePower(m?.gl?.set ? m.gl : null) : 0) || 0); // a mage's own blade snapshot (m.gl), else the primary in hand
// A mage's multiple: the Mage buff, the seal (empowered), sublime (a perfect summon's). Echo copies carry their first orb's power.
const mageScale = (K, m) => (K.buff > 0 ? 1 + M.buff.mages : 1) * (m.emp ? M.empowered.damage : 1) * (m.sublime ? 1 + M.sublime.damage : 1);
function blow(game, e, amount, now, stun, emp, mx, my) {
  const dealt = Number(typeof game.mageBlow === "function" ? game.mageBlow(e, amount, now, stun) : 0) || 0;
  if (emp && dealt > 0 && !e.dead && e.hp > 0) {
    if (typeof game.pullBuild === "function") game.pullBuild(e, dealt * M.empowered.encumber, now); // Encumbered: the empowered hit is a pull's damage
    const dx = mx - fx(e), dy = my - fy(e), d = Math.hypot(dx, dy), step = Math.min(M.empowered.pull, d - M.empowered.pullMin);
    if (step > 0 && !artAnchored(e) && typeof game.moveGrounded === "function") game.moveGrounded(e, dx / d * step, dy / d * step); // the pull toward the mage (a foe that holds its ground stays)
  }
  return dealt;
}
// The foe a mage at (x, y) strikes: the Wayfarer's lock within `range`, else the nearest hittable foe within it.
function target(game, x, y, range) {
  const lock = typeof game.reachLock === "function" ? game.reachLock() : null;
  if (lock && hittable(lock) && Math.hypot(fx(lock) - x, fy(lock) - y) - extra(lock) <= range) return lock;
  let best = null, bd = Infinity;
  for (const e of game.enemies || []) { if (!hittable(e) || e.farBelow) continue; const d = Math.hypot(fx(e) - x, fy(e) - y) - extra(e); if (d <= range && d < bd) { bd = d; best = e; } }
  return best;
}

// ---------------------------------------------------------------- the ladder (weapon-arts.ts hands the charge here)
// Each frame of a held charge: true once it is held to the cap (it releases itself).
export function mageHoldTick(game, dt, now, heldFor) { mageState(game); void dt; void now; return (Number(heldFor) || 0) >= mageBands(breathK(game)).max; }
// The release after `heldFor` s past the grace. True: the stored charge is spent; false: kept (a fizzle).
// `mode` the no-mage full charge's switch (MAGE_MASTER.noMageFull; tests pass either).
export function mageRelease(game, now, heldFor, mode = M.noMageFull) {
  const K = mageState(game), k = breathK(game), band = mageBand(heldFor, k);
  K.charging = false; K.chargeK = 0; K.band = "";
  if (band === "full") { const b = mageBands(k), perfect = ladderPerfect(heldFor, b.full, b.max, k, windowOf(game)), ok = anyMage(K) ? summon(game, K, now, perfect) : noMageFull(game, K, now, mode, perfect);
    if (ok && perfect) K.stats.perfects++; // a perfect release (charge-ring.ts): its mage is sublime (or, gathering, the sublime is banked)
    return ok; }
  if (band === "medium") { let n = 0; const share = bigShare(heldFor, k); for (const m of K.mages) if (m.on && m.age >= M.mages.rise && launchBig(game, K, m, share)) n++; if (n) { game.message = M.messages.waves; return true; }
    // Tim, 2026-12-12: with no mage out, the Wayfarer launches the great orb herself
    const p = game.player, a = game.artAim?.(null) || p.lastMoveVector || { x: 1, y: 0 }; SELF.x = p.x + .5; SELF.y = p.y + .45; SELF.dx = Number(a.x) || 1; SELF.dy = Number(a.y) || 0; SELF.emp = false; SELF.cast = 0;
    if (launchBig(game, K, SELF, share)) { game.message = M.messages.selfOrb; return true; } }
  return smallRelease(game, K, now);
}
function smallRelease(game, K, now) {
  const p = game.player, cx = p.x + .5, cy = p.y + .45, tr = mageTransposeHeld(game.save);
  if (tr) { placeSeal(game, now, "early"); game.message = M.messages.seal; }
  else { const pw = power(game) * M.small.share; for (const e of game.enemies || []) if (hittable(e) && Math.hypot(fx(e) - cx, fy(e) - cy) <= M.small.radius + extra(e)) blow(game, e, pw, now, M.small.stun, false, cx, cy);
    flash(K, "burst", cx, cy, M.small.radius); game.message = M.messages.burst; }
  K.buff = M.buff.seconds; K.buffAmt = tr ? M.buff.transpose : M.buff.spellDamage; flash(K, "buff", cx, cy, .8);
  game.artVisual?.(now, game.artAim?.(null) || { x: 1, y: 0 }, "transpose", T.poseMs);
  return true;
}
// Forestroke's summoning (MAGE_MASTER.forestroke), after its small-band release: true if a mage came or pips gathered.
export function mageForestroke(game, now) {
  if (!M.forestroke.summon || !mageOn(game?.save)) return false;
  const K = mageState(game); return anyMage(K) ? summon(game, K, now, false) : noMageFull(game, K, now, M.noMageFull, false);
}
const anyMage = (K) => { for (const m of K.mages) if (m.on) return true; return false; };
// One mage at (x, y) facing d: a free slot, else the oldest gives way. True if one gave way.
function placeMage(game, K, x, y, d, sublime = false) {
  let m = null, oldest = null; for (const q of K.mages) { if (!q.on) { m = q; break; } if (!oldest || q.age > oldest.age) oldest = q; }
  const replaced = !m; if (!m) m = oldest;
  m.on = true; m.x = x; m.y = y; m.left = M.mages.life; m.age = 0; m.cool = M.mages.first; m.cast = 0; m.dx = Number(d.x) || 1; m.dy = Number(d.y) || 0; m.glow = 0; m.emp = false; m.sublime = !!sublime; m.seq = ++K.seq; m.drift = false; snapGlyphs(game, m);
  if (mageDriftHeld(game.save)) slot(m, M.drift.summon); // Drift Field: it glides out to its formation slot round her and keeps it
  K.stats.summons++; if (m.sublime) K.stats.sublimes++; return replaced;
}
// Sublime: a perfect release, else the banked sublime (spent here; a perfect summon leaves the bank for the next).
function takeBank(save) { const m0 = meter(save); if (m0.sublime !== true) return false; delete m0.sublime; return true; }
function summon(game, K, now, perfect = false) {
  const save = game.save, m0 = meter(save), p = game.player, cx = p.x + .5, cy = p.y + .45;
  if (!(m0.pips > 0)) { flash(K, "fizzle", cx, cy, .9); game.message = M.messages.fizzle; K.stats.fizzles++; return false; }
  const sublime = !!perfect || takeBank(save);
  m0.pips = Math.max(0, m0.pips - 1);
  const d = game.artAim?.(null) || { x: 1, y: 0 }, replaced = placeMage(game, K, cx, cy, d, sublime);
  flash(K, "summon", cx, cy, 1.1); game.message = perfect ? `${perfectMessage(M.name)} ${M.messages.sublime}` : sublime ? M.messages.sublimeSummon : replaced ? M.messages.replace : M.messages.summon;
  game.artVisual?.(now, d, "transpose", T.poseMs);
  return true;
}
// A full charge with no mage out (MAGE_MASTER.noMageFull). Always spends the charge.
function noMageFull(game, K, now, mode, perfect = false) {
  const m0 = meter(game.save), p = game.player, cx = p.x + .5, cy = p.y + .45, N = M.noMage;
  if (mode !== "two") { // "pips": an empty meter gathers two mage charges; a pip in hand summons as ever
    if (whole(m0.pips, M.meter.pips) > 0) return summon(game, K, now, perfect);
    m0.pips = Math.min(M.meter.pips, whole(m0.pips, M.meter.pips) + N.pips); m0.hits = m0.pips >= M.meter.pips ? 0 : m0.hits; K.pipFlash = 1; K.stats.gathers++;
    if (perfect && m0.pips > 0) m0.sublime = true; // perfect, but no mage summoned: the sublime is banked for the next mage these pips summon
    flash(K, "buff", cx, cy, 1.1); game.message = perfect ? `${perfectMessage(M.name)} ${M.messages.gather} ${M.messages.sublimeBank}` : M.messages.gather; return true;
  }
  // "two": two mages side by side across her aim, for at most one pip
  const sublime = !!perfect || takeBank(game.save);
  m0.pips = Math.max(0, whole(m0.pips, M.meter.pips) - N.cost);
  const d = game.artAim?.(null) || { x: 1, y: 0 }, dx = Number(d.x) || 1, dy = Number(d.y) || 0, dl = Math.hypot(dx, dy) || 1, ox = -dy / dl, oy = dx / dl;
  for (let i = 0; i < N.mages; i++) { const off = (i - (N.mages - 1) / 2) * N.spread; let x = cx + ox * off, y = cy + oy * off;
    if (typeof game.artOpen === "function" && !game.artOpen(x, y)) { x = cx; y = cy; } // a wall beside her: it stands where she does
    placeMage(game, K, x, y, d, sublime); flash(K, "summon", x, y, 1.1); }
  game.message = perfect ? `${perfectMessage(M.name)} ${M.messages.sublime}` : M.messages.summonTwo; game.artVisual?.(now, d, "transpose", T.poseMs);
  return true;
}
const SELF = { x: 0, y: 0, dx: 1, dy: 0, emp: false, sublime: false, cast: 0 }; // the Wayfarer as the caster of a great orb when no mage is out (one object, reused)
// A great orb from caster `m` (a mage, SELF or ECHO). An Echo copy (`copy`) passes its power and its foe or landing point
// (`foe`, else tx, ty) and queues nothing; a first orb queues the blade's Echo copies.
function launchBig(game, K, m, share, copy = null) {
  let b = null; for (const q of K.bigs) if (!q.on) { b = q; break; } if (!b) { b = K.bigs[0]; for (const q of K.bigs) if (q.t / q.dur > b.t / b.dur) b = q; }
  const e = copy ? (copy.foe && hittable(copy.foe) ? copy.foe : null) : target(game, m.x, m.y, M.big.range); let x1, y1;
  if (e) { x1 = fx(e); y1 = fy(e); } else if (copy) { x1 = copy.tx; y1 = copy.ty; } else { const a = game.artAim?.(null) || { x: m.dx, y: m.dy }; x1 = m.x + (Number(a.x) || 0) * M.big.ahead; y1 = m.y + (Number(a.y) || 0) * M.big.ahead; }
  const d = Math.hypot(x1 - m.x, y1 - m.y); if (d > 1e-3) { m.dx = (x1 - m.x) / d; m.dy = (y1 - m.y) / d; }
  b.on = true; b.x0 = m.x; b.y0 = m.y; b.x1 = x1; b.y1 = y1; b.x = m.x; b.y = m.y; b.lift = 0; b.t = 0; b.dur = Math.max(.25, d / M.big.speed);
  b.power = copy ? copy.power : power(game, m) * share * mageScale(K, m); b.emp = m.emp; b.mx = m.x; b.my = m.y; b.echo = !!copy; m.cast = M.mages.castPose; K.stats.bigs++;
  if (!copy) queueEchoes(game, K, true, m, e, x1, y1, b.power);
  return true;
}
function castOrb(game, K, m, e, copy = null) {
  let o = null; for (const q of K.orbs) { if (!q.on) { o = q; break; } if (!o || q.age > o.age) o = q; } // full: the oldest gives way
  const d = Math.hypot(fx(e) - m.x, fy(e) - m.y) || 1; m.dx = (fx(e) - m.x) / d; m.dy = (fy(e) - m.y) / d;
  o.on = true; o.x = m.x + m.dx * .3; o.y = m.y + m.dy * .3; o.dx = m.dx; o.dy = m.dy; o.left = M.orb.range; o.age = 0; o.foe = e;
  o.free = typeof game.artOpen === "function" && (!game.artOpen(m.x, m.y) || !game.artOpen(o.x, o.y));
  o.power = copy ? copy.power : power(game, m) * M.orb.share * mageScale(K, m); o.emp = m.emp; o.mx = m.x; o.my = m.y; o.echo = !!copy; m.cast = M.mages.castPose; K.stats.orbs++;
  if (!copy) queueEchoes(game, K, false, m, e, fx(e), fy(e), o.power);
}
// ---------------------------------------------------------------- Echo copies (glyphs.ts echoPlan via game.mageEchoPlan)
const ECHO = { x: 0, y: 0, dx: 1, dy: 0, emp: false, sublime: false, cast: 0 }; // the caster of a copy (one object, reused)
function queueEchoes(game, K, big, m, foe, tx, ty, pw) {
  const G = m.gl?.set ? m.gl : null; // a mage's own blade snapshot (no allocation), else the primary in hand (SELF, an old saved mage)
  const plan = G ? null : typeof game.mageEchoPlan === "function" ? game.mageEchoPlan() : null; if (!G && (!plan || !plan.copies)) return;
  const list = G ? G.copies : plan.copies, len = G ? Math.min(G.n, list.length) : list.length;
  for (let i = 0; i < len; i++) { const c = list[i];
    let q = null; for (const z of K.echoes) if (!z.on) { q = z; break; } if (!q) { K.stats.echoDrops++; continue; } // bounded: no slot, no copy
    q.on = true; q.big = big; q.left = Math.max(0, Number(c.delay) || 0) / 1000; // echoPlan's delays are in milliseconds
    q.x = m.x; q.y = m.y; q.dx = m.dx; q.dy = m.dy; q.foe = foe || null; q.tx = tx; q.ty = ty; q.power = pw * Math.max(0, Number(c.share) || 0); q.emp = !!m.emp;
  }
}
function fireEcho(game, K, q) {
  q.on = false; ECHO.x = q.x; ECHO.y = q.y; ECHO.dx = q.dx; ECHO.dy = q.dy; ECHO.emp = q.emp; ECHO.cast = 0;
  if (q.big) { launchBig(game, K, ECHO, 0, q); K.stats.echoes++; }
  else { const e = q.foe && hittable(q.foe) ? q.foe : target(game, q.x, q.y, M.mages.range); if (e) { castOrb(game, K, ECHO, e, q); K.stats.echoes++; } } // its foe gone: the nearest, else nothing
  q.foe = null;
}

// ---------------------------------------------------------------- the frame
function tickOrb(game, K, o, dt, now) {
  o.age += dt;
  if (o.foe && hittable(o.foe)) { // a gentle homing: turn at most `turn` rad/s toward its foe
    const tx = fx(o.foe) - o.x, ty = fy(o.foe) - o.y, ta = Math.atan2(ty, tx), a = Math.atan2(o.dy, o.dx); let da = Math.atan2(Math.sin(ta - a), Math.cos(ta - a));
    const lim = M.orb.turn * dt; da = Math.max(-lim, Math.min(lim, da)); o.dx = Math.cos(a + da); o.dy = Math.sin(a + da);
  } else o.foe = null;
  const dist = Math.min(o.left, M.orb.speed * dt), n = Math.max(1, Math.ceil(dist / .2)), step = dist / n;
  for (let i = 0; i < n; i++) {
    const nx = o.x + o.dx * step, ny = o.y + o.dy * step;
    if (typeof game.artOpen === "function") { if (game.artOpen(nx, ny)) o.free = false; else if (!o.free) { o.on = false; o.foe = null; flash(K, "spark", o.x, o.y, .35); return; } } // a wall ends it, unless it was cast from over one and has not yet left it
    o.x = nx; o.y = ny; o.left -= step;
    for (const e of game.enemies || []) {
      if (!hittable(e) || Math.hypot(fx(e) - o.x, fy(e) - o.y) >= M.orb.radius + enemyBodyRadius(e)) continue;
      blow(game, e, o.power, now, M.orb.stun, o.emp, o.mx, o.my); K.stats.orbHits++; o.on = false; o.foe = null; flash(K, o.emp ? "hitEmp" : "hit", o.x, o.y, .45); return;
    }
  }
  if (o.left <= 1e-6) { o.on = false; o.foe = null; flash(K, "spark", o.x, o.y, .3); }
}
function tickBig(K, b, dt) {
  b.t += dt; const k = Math.min(1, b.t / b.dur);
  b.x = b.x0 + (b.x1 - b.x0) * k; b.y = b.y0 + (b.y1 - b.y0) * k; b.lift = .6 + 4 * M.big.peak * k * (1 - k) * (1 - .35 * k);
  if (k < 1) return;
  b.on = false; let w = null; for (const q of K.waves) { if (!q.on) { w = q; break; } if (!w || q.age > w.age) w = q; }
  w.on = true; w.x = b.x1; w.y = b.y1; w.age = 0; w.power = b.power; w.emp = b.emp; w.echo = b.echo; w.mx = b.mx; w.my = b.my; w.n = 0; for (let i = 0; i < w.hit.length; i++) w.hit[i] = null;
  flash(K, "land", b.x1, b.y1, .9);
}
export const waveRadius = (age) => { const k = Math.min(1, Math.max(0, age) / M.wave.time); return M.wave.radius * (1 - (1 - k) * (1 - k)); }; // ease out: quick, then slowing to its edge
const struck = (w, e) => { for (let i = 0; i < w.n; i++) if (w.hit[i] === e) return true; return false; };
function tickWave(game, K, w, dt, now) {
  w.age += dt; const r = waveRadius(w.age);
  if (w.age <= M.wave.time + 1e-6 && w.n < w.hit.length) for (const e of game.enemies || []) {
    if (w.n >= w.hit.length) break; if (!hittable(e) || struck(w, e) || Math.hypot(fx(e) - w.x, fy(e) - w.y) - extra(e) > r) continue;
    w.hit[w.n++] = e; blow(game, e, w.power, now, M.wave.stun, w.emp, w.mx, w.my); K.stats.waveHits++;
  }
  if (w.age >= M.wave.time + M.wave.tail) { w.on = false; w.n = 0; for (let i = 0; i < w.hit.length; i++) w.hit[i] = null; }
}
// Drift Field (MAGE_MASTER.drift). A mage's formation slot: `ring` tiles out at its pool place's angle.
function slot(m, ring) { const F = M.drift.formation, a = F.start + m.i * F.step; m.ox = Math.cos(a) * ring; m.oy = Math.sin(a) * ring; m.drift = true; }
// Each live mage not yet following takes its offset from her now: its own within `radius`, else its slot. No allocation.
// game.ts calls it as a Drift Field dodge begins (the frame does the same); `now` and `until` are kept for that call. Returns how many follow.
export function mageDrift(game, now, until) {
  void now; void until; const K = game?.mageMaster; if (!K) return 0; const p = game.player; if (!p) return 0;
  const px = p.x + .5, py = p.y + .45; let n = 0;
  for (const m of K.mages) { if (!m.on) { m.drift = false; continue; } if (m.drift) { n++; continue; }
    const ox = m.x - px, oy = m.y - py, d = hypot2(ox, oy); if (!Number.isFinite(d)) continue;
    if (d > M.drift.radius) slot(m, M.drift.formation.ring); else { m.ox = ox; m.oy = oy; m.drift = true; } n++; }
  return n;
}
// Every frame with Drift Field held: each following mage closes on her place plus its offset; past `snap` it snaps (flashes).
function driftFollow(game, K, dt) {
  const p = game.player, px = p.x + .5, py = p.y + .45, D = M.drift, k = 1 - Math.exp(-D.follow * dt);
  for (const m of K.mages) { if (!m.on || !m.drift) continue; const tx = px + m.ox, ty = py + m.oy; if (!Number.isFinite(tx) || !Number.isFinite(ty)) continue;
    const gx = tx - m.x, gy = ty - m.y;
    if (hypot2(gx, gy) > D.snap) { flash(K, "vanish", m.x, m.y, D.snapFlash); m.x = tx; m.y = ty; flash(K, "summon", tx, ty, D.snapFlash); K.stats.snaps++; continue; }
    m.x += gx * k; m.y += gy * k; }
}
export function tickMageMaster(game, dt, now) {
  const K = game.mageMaster; if (!K) return;
  if (!(dt >= 0) || !Number.isFinite(dt)) dt = 0;
  const where = typeof game.orreryWhere === "function" ? game.orreryWhere() : ""; if (K.where !== where) { clearMageMaster(game); K.where = where; }
  const save = game.save, on = mageOn(save), p = game.player, px = p.x + .5, py = p.y + .45, A = game.weaponArts, H = A?.hold, S = A?.seal;
  for (const q of K.flashes) if (q.life > 0) q.life = Math.max(0, q.life - dt);
  if (K.pipFlash > 0) K.pipFlash = Math.max(0, K.pipFlash - dt * 2);
  if (K.bandFlash > 0) K.bandFlash = Math.max(0, K.bandFlash - dt / M.view.bandFlash);
  if (K.growFlash > 0) K.growFlash = Math.max(0, K.growFlash - dt / M.view.growFlash);
  if (K.buff > 0) K.buff = Math.max(0, K.buff - dt);
  for (const q of K.echoes) if (q.on && (q.left -= dt) <= 0) fireEcho(game, K, q); // Echo copies due (before the mages: a copy queued this frame waits its whole delay)
  // the charge: the band she holds in (weapon-arts.ts runs the hold; a cancelled or released one is simply over)
  const k = breathK(game), holding = on && !!H?.on, band = holding ? mageBand(H.held, k) : "";
  if (band && band !== K.band && K.band) K.bandFlash = 1; // a band crossed: the ring flashes (presentation)
  K.band = band; K.charging = band === "medium"; K.chargeK = K.charging ? mediumFrac(H.held, k) : 0;
  if (mageDriftHeld(save)) { mageDrift(game, now, now); driftFollow(game, K, dt); } else for (const m of K.mages) m.drift = false; // Drift Field: they move with her (before the seal, pylon and touch read their places); without it they stand
  // the mages
  const sealOn = !!S?.on; let emp = 0, nearN = 0;
  for (const m of K.mages) {
    if (!m.on) continue;
    m.age += dt; m.left -= dt; if (m.left <= 0) { m.on = false; m.left = 0; flash(K, "vanish", m.x, m.y, .8); continue; } // its time is fixed: nothing extends it
    m.emp = sealOn && Math.hypot(m.x - S.x, m.y - S.y) <= T.radius; if (m.emp) emp++;
    m.glow += ((K.charging ? 1 : 0) - m.glow) * Math.min(1, dt * 8);
    if (m.cast > 0) m.cast = Math.max(0, m.cast - dt);
    if (Math.hypot(px - m.x, py - m.y) <= M.pylon.radius) nearN++;
    if (m.age < M.mages.rise || K.charging) continue; // rising, or charging with her: no casting. A mage already out keeps casting for its whole life even with the Salvage Blade or the passive set aside (Tim, 2026-12-27)
    if ((m.cool -= dt) > 0) continue;
    const e = target(game, m.x, m.y, M.mages.range);
    if (e) { castOrb(game, K, m, e); m.cool = M.mages.cadence; } else m.cool = .25; // nothing in reach: look again soon
  }
  if (emp > K.empowered && sealOn) K.growFlash = 1; // a mage empowered: the seal's growth ripples out (presentation)
  K.empowered = emp;
  // the medium band's touch: a foe touching a charging mage
  if (K.charging) {
    if ((K.touch -= dt) <= 0) { K.touch += M.touch.tick;
      for (const m of K.mages) { if (!m.on || m.age < M.mages.rise) continue; const amt = power(game, m) * M.touch.share * mageScale(K, m);
        for (const e of game.enemies || []) if (hittable(e) && Math.hypot(fx(e) - m.x, fy(e) - m.y) <= M.touch.radius + extra(e)) { blow(game, e, amt, now, 0, m.emp, m.x, m.y); K.stats.touches++; } } }
  } else K.touch = M.touch.tick;
  for (const o of K.orbs) if (o.on) tickOrb(game, K, o, dt, now);
  for (const b of K.bigs) if (b.on) tickBig(K, b, dt);
  for (const w of K.waves) if (w.on) tickWave(game, K, w, dt, now);
  // the seal grows for each empowered mage in it (weapon-arts.ts sealRadius), eased so it visibly spreads
  if (S) { const want = sealOn ? emp * M.seal.grow : 0, g = Number(S.grow) || 0, step = M.seal.rate * dt; S.grow = sealOn ? (Math.abs(want - g) <= step ? want : g + Math.sign(want - g) * step) : 0; }
  // the buffs: the Mage buff, the empowered seal's rise, a mage's pylon (never on top of the seal's own buff)
  if (nearN) { K.pylon = M.pylon.linger; K.pylonN = nearN; } else { K.pylon = Math.max(0, K.pylon - dt); if (K.pylon <= 0) K.pylonN = 0; }
  const sealBuff = !!A?.buff, pyl = K.pylon > 0 && !sealBuff;
  const sd = (K.buff > 0 ? K.buffAmt : 0) + (sealBuff ? Math.min(M.seal.cap, emp * M.seal.perMage) : 0) + (pyl ? Math.min(M.pylon.cap, (K.pylonN || 1) * M.pylon.spellDamage) : 0);
  setBonus(save, sd, pyl ? M.pylon.damageTaken : 0);
}
// The seal's buff rise now (tests, the spider): `perMage` an empowered mage, at most `cap`.
export const sealRise = (n) => Math.min(M.seal.cap, Math.max(0, Number(n) || 0) * M.seal.perMage);

// ---------------------------------------------------------------- save (exact resume): the mages and the buff, in their area
export const MAGE_RECORD = 1;
const SUBLIME_REC = Object.freeze({ sublime: true }); // additive (2026-12-17): only a sublime mage's record carries it
const r3 = (v) => Math.round(Number(v) * 1000) / 1000;
export function savedMageMaster(game) {
  const K = game?.mageMaster; if (!K) return null;
  const mages = []; for (const m of K.mages) if (m.on && m.left > 0) mages.push({ x: r3(m.x), y: r3(m.y), left: r3(m.left), age: r3(m.age), cool: r3(m.cool), dx: r3(m.dx), dy: r3(m.dy), seq: m.seq | 0, ...(m.sublime ? SUBLIME_REC : null), ...(m.gl.set ? { glyphs: m.gl.ids.slice(0, GL_IDS) } : null), ...(m.drift ? { ox: r3(m.ox), oy: r3(m.oy) } : null) }); // additive (2026-12-30): its blade snapshot's glyph ids; its Drift Field offset
  if (!mages.length && !(K.buff > 0)) return null;
  return { v: MAGE_RECORD, where: K.where, buff: r3(K.buff), buffAmt: r3(K.buffAmt), seq: K.seq | 0, mages };
}
const num = (v, lo, hi, d = lo) => { const n = Number(v); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d; };
export function restoreMageMaster(game, rec) {
  if (!rec || typeof rec !== "object" || rec.v !== MAGE_RECORD) return false;
  const K = mageState(game); clearMageMaster(game); K.where = typeof game.orreryWhere === "function" ? game.orreryWhere() : K.where;
  K.buff = num(rec.buff, 0, M.buff.seconds); K.buffAmt = num(rec.buffAmt, 0, Math.max(M.buff.spellDamage, M.buff.transpose)); K.seq = num(rec.seq, 0, 1e9) | 0;
  if (rec.where !== K.where) return true; // another area: the mages stayed there (the buff is the Wayfarer's)
  const list = Array.isArray(rec.mages) ? rec.mages : [];
  for (let i = 0, j = 0; i < list.length && j < K.mages.length; i++) {
    const q = list[i]; if (!q || typeof q !== "object") continue; const x = Number(q.x), y = Number(q.y); if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
    const m = K.mages[j++]; m.on = true; m.x = x; m.y = y; m.left = num(q.left, 0, M.mages.life); m.age = num(q.age, 0, M.mages.life); m.cool = num(q.cool, 0, M.mages.cadence);
    m.dx = num(q.dx, -1, 1, 1); m.dy = num(q.dy, -1, 1, 0); m.seq = num(q.seq, 0, 1e9) | 0; m.cast = 0; m.glow = 0; m.emp = false; m.drift = false; m.sublime = q.sublime === true; m.gl.set = false;
    if (Array.isArray(q.glyphs)) snapGlyphs(game, m, q.glyphs.slice(0, GL_IDS)); // its blade snapshot (none saved: an older record reads the hand, as before)
    { const ox = Number(q.ox), oy = Number(q.oy); if (Number.isFinite(ox) && Number.isFinite(oy) && hypot2(ox, oy) <= M.drift.radius) { m.ox = ox; m.oy = oy; m.drift = true; } } // its Drift Field offset (none: the frame takes it afresh)
    if (!(m.left > 0)) m.on = false;
  }
  return true;
}

// ---------------------------------------------------------------- presentation (both views)
// A black mage at (x, y) pixels (its body's centre; its feet at y + .34u); `u` a tile in pixels. A tall soft-peaked hood over a
// face of shadow with two ember eyes, a robe flaring to a gold-trimmed hem, a staff topped by a violet crystal; a dark outline
// keeps it readable on any floor. Idle: the body breathes, the hem and the hood's peak sway, the crystal pulses. `cast` 1 → 0
// through a cast: it leans in, raises the staff arm and thrusts the crystal toward (dx, dy) with a rune flash. `glow` 0..1 the
// medium band's charge (gold crystal, a gathering halo). `emp` the seal's colours. `rise` 0..1 as it is summoned (it climbs out
// of a circle of light). `sublime` (a perfect summon's): the crystal is red, its charge red-orange. No allocation; reduced motion
// holds every sway, blink and pulse still.
export function drawMageBody(ctx, x, y, u, alpha, t, still, seq = 0, dx = 1, dy = 0, cast = 0, glow = 0, emp = false, rise = 1, sublime = false) {
  const V = M.view, gem = sublime ? V.sublime : V.crystal, chargeCol = sublime ? V.sublimeCharge : V.charge, side = dx < 0 ? -1 : 1, ph = seq * 1.7, breath = still ? 0 : Math.sin(t * 2.1 + ph), bob = breath * u * .015, sway = still ? 0 : Math.sin(t * 1.4 + ph) * u * .03;
  const k = Math.max(0, Math.min(1, rise)), ease = 1 - (1 - k) * (1 - k), lift = (1 - ease) * u * .4, c = Math.max(0, Math.min(1, cast)), thrust = c > 0 ? Math.sin(Math.PI * Math.min(1, (1 - c) * 1.6)) : 0;
  const lean = thrust * u * .05 * side, top = y - lift + bob - thrust * u * .02, a0 = alpha * (.25 + .75 * ease);
  ctx.save(); ctx.globalAlpha = a0; ctx.lineJoin = "round"; ctx.lineCap = "round";
  if (k < 1) { ctx.beginPath(); ctx.rect(x - u, y - u * 1.2, u * 2, u * 1.54); ctx.clip(); } // climbing out of the floor: nothing below its circle
  // the staff, behind the body on its side; thrust toward its foe as it casts
  const reach = thrust * u * .18, hx = x + side * u * .2 + dx * reach + lean, hy = top - u * .03 - thrust * u * .1 + dy * reach * .5, sx0 = x + side * u * .24 + lean * .4, sy0 = y + u * .34;
  const sx1 = hx + side * u * .03 + dx * reach * .6, sy1 = top - u * .6 - thrust * u * .08 + dy * reach * .3;
  ctx.strokeStyle = V.outline; ctx.lineWidth = Math.max(2.5, u * .085); ctx.beginPath(); ctx.moveTo(sx0, sy0); ctx.lineTo(sx1, sy1); ctx.stroke();
  ctx.strokeStyle = V.staff; ctx.lineWidth = Math.max(1.5, u * .05); ctx.stroke();
  // the robe: shoulders to a flared, swaying hem (outlined), its lit side, the hem's shadow band, gold trim, sash and seam
  const hemL = x - u * .29 + sway * .4, hemR = x + u * .29 + sway * .4, hemY = y + u * .34, sl = x - u * .13 + lean, sr = x + u * .13 + lean, sy = top - u * .14;
  ctx.beginPath(); ctx.moveTo(sl, sy); ctx.quadraticCurveTo(x - u * .21 + lean * .5, top + u * .1, hemL, hemY);
  ctx.quadraticCurveTo(x - u * .14, hemY + u * .05, x + sway * .2, hemY - u * .015); ctx.quadraticCurveTo(x + u * .14, hemY + u * .05, hemR, hemY); ctx.quadraticCurveTo(x + u * .21 + lean * .5, top + u * .1, sr, sy); ctx.closePath();
  ctx.strokeStyle = V.outline; ctx.lineWidth = Math.max(2, u * .05); ctx.stroke(); ctx.fillStyle = V.robe; ctx.fill();
  ctx.fillStyle = V.robeLit; ctx.beginPath(); ctx.moveTo(x - side * u * .02 + lean, top - u * .12); ctx.quadraticCurveTo(x - side * u * .17 + lean * .5, top + u * .12, x - side * u * .26 + sway * .4, hemY - u * .01); ctx.lineTo(x - side * u * .1 + sway * .2, hemY); ctx.closePath(); ctx.fill();
  ctx.globalAlpha = a0 * .55; ctx.fillStyle = V.outline; ctx.beginPath(); ctx.moveTo(hemL + u * .02, hemY - u * .06); ctx.quadraticCurveTo(x, hemY - u * .1, hemR - u * .02, hemY - u * .06); ctx.lineTo(hemR, hemY); ctx.quadraticCurveTo(x + u * .14, hemY + u * .05, x + sway * .2, hemY - u * .015); ctx.quadraticCurveTo(x - u * .14, hemY + u * .05, hemL, hemY); ctx.closePath(); ctx.fill();
  ctx.globalAlpha = a0; ctx.strokeStyle = emp ? V.seal : V.trim; ctx.lineWidth = Math.max(1, u * .026); ctx.beginPath(); ctx.moveTo(hemL, hemY); ctx.quadraticCurveTo(x - u * .14, hemY + u * .05, x + sway * .2, hemY - u * .015); ctx.quadraticCurveTo(x + u * .14, hemY + u * .05, hemR, hemY); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x - u * .165 + lean * .8, top + u * .05); ctx.lineTo(x + u * .165 + lean * .8, top + u * .05); ctx.stroke(); // the sash
  ctx.fillStyle = emp ? V.seal : V.trim; ctx.fillRect(x + lean * .8 - u * .025, top + u * .03, u * .05, u * .04); // its clasp
  ctx.strokeStyle = V.outline; ctx.lineWidth = Math.max(1, u * .018); ctx.beginPath(); ctx.moveTo(x + lean, top - u * .08); ctx.lineTo(x + sway * .2, hemY - u * .02); ctx.stroke(); // the seam
  // the staff arm: a wide sleeve from the shoulder to the hand on the staff (raised as it casts)
  const shx = x + side * u * .1 + lean, shy = top - u * .1;
  ctx.strokeStyle = V.outline; ctx.lineWidth = Math.max(3, u * .11); ctx.beginPath(); ctx.moveTo(shx, shy); ctx.lineTo(hx, hy); ctx.stroke();
  ctx.strokeStyle = V.robe; ctx.lineWidth = Math.max(2, u * .075); ctx.stroke();
  ctx.fillStyle = V.face; ctx.beginPath(); ctx.arc(hx, hy, u * .035, 0, 7); ctx.fill();
  // the hood: rounded over the head, rising to a soft peak that sways back (outlined, its rim lit)
  const hy0 = top - u * .27, hxc = x + lean * 1.2, tipX = hxc - side * u * .07 + (still ? 0 : Math.sin(t * 1.6 + ph) * u * .045), tipY = top - u * .76;
  ctx.beginPath(); ctx.moveTo(hxc - u * .17, top - u * .14); ctx.quadraticCurveTo(hxc - u * .2, hy0 - u * .1, hxc - u * .07, hy0 - u * .2); ctx.quadraticCurveTo(tipX - u * .02, tipY + u * .14, tipX, tipY);
  ctx.quadraticCurveTo(tipX + u * .07, tipY + u * .2, hxc + u * .08, hy0 - u * .18); ctx.quadraticCurveTo(hxc + u * .2, hy0 - u * .06, hxc + u * .17, top - u * .14); ctx.closePath();
  ctx.strokeStyle = V.outline; ctx.lineWidth = Math.max(2, u * .05); ctx.stroke(); ctx.fillStyle = V.hood; ctx.fill();
  ctx.strokeStyle = emp ? V.seal : V.hoodRim; ctx.lineWidth = Math.max(1, u * .02); ctx.beginPath(); ctx.moveTo(hxc - u * .15, top - u * .15); ctx.quadraticCurveTo(hxc + side * u * .02, hy0 + u * .14, hxc + u * .15, top - u * .15); ctx.stroke(); // the hood's opening
  // the face of shadow and its two ember eyes (a slow blink; a glow behind them as it charges)
  ctx.fillStyle = V.face; ctx.beginPath(); ctx.ellipse(hxc + side * u * .015, hy0 + u * .01, u * .095, u * .08, 0, 0, 7); ctx.fill();
  const blink = !still && ((t * .45 + seq * .37) % 1) < .035 ? .25 : 1, ew = u * .024, eh = u * .02 * blink, ex = hxc + side * u * .025, ey = hy0 + u * .005;
  if (glow > .05 || c > 0) { ctx.globalAlpha = a0 * .35 * Math.max(glow, c); ctx.fillStyle = V.eyes; ctx.beginPath(); ctx.ellipse(ex, ey, u * .09, u * .05, 0, 0, 7); ctx.fill(); }
  ctx.globalAlpha = a0; ctx.fillStyle = V.eyes; ctx.beginPath(); ctx.ellipse(ex - u * .038, ey, ew, eh, 0, 0, 7); ctx.ellipse(ex + u * .038, ey, ew, eh, 0, 0, 7); ctx.fill();
  // the crystal: a halo (violet, the seal's lilac when empowered, gold as it charges), the gem, its core; a rune ring as it casts
  const pulse = still ? .5 : .5 + .5 * Math.sin(t * (glow > .05 ? 14 : 3) + ph), cr = u * (.065 + .035 * thrust + .03 * glow * pulse);
  ctx.globalAlpha = alpha * ease * (.22 + .18 * pulse + .35 * thrust + .3 * glow); ctx.fillStyle = glow > .05 ? chargeCol : sublime ? gem : emp ? V.seal : V.crystal; ctx.beginPath(); ctx.arc(sx1, sy1, cr * (2.4 + glow), 0, 7); ctx.fill();
  ctx.globalAlpha = alpha * ease; ctx.fillStyle = gem; ctx.beginPath(); ctx.moveTo(sx1, sy1 - cr * 1.35); ctx.lineTo(sx1 + cr * .8, sy1); ctx.lineTo(sx1, sy1 + cr * 1.1); ctx.lineTo(sx1 - cr * .8, sy1); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = V.outline; ctx.lineWidth = 1; ctx.stroke();
  ctx.fillStyle = sublime ? V.sublimeCore : V.crystalCore; ctx.beginPath(); ctx.arc(sx1, sy1 - cr * .1, cr * .38, 0, 7); ctx.fill();
  if (c > 0) { ctx.globalAlpha = alpha * c; ctx.strokeStyle = emp ? V.seal : V.waveCore; ctx.lineWidth = Math.max(1, u * .02); ctx.beginPath(); ctx.arc(sx1, sy1, cr * (1.6 + 3 * (1 - c)), 0, 7); ctx.stroke(); }
  if (glow > .05 && !still) { ctx.globalAlpha = alpha * glow * .8; ctx.strokeStyle = chargeCol; ctx.lineWidth = Math.max(1, u * .02); ctx.beginPath(); for (let i = 0; i < 4; i++) { const a = t * 3 + i * Math.PI / 2 + ph, r0 = cr * (4.5 - 2.5 * ((t * 1.7 + i * .25) % 1)); ctx.moveTo(sx1 + Math.cos(a) * r0, sy1 + Math.sin(a) * r0); ctx.lineTo(sx1 + Math.cos(a) * r0 * .7, sy1 + Math.sin(a) * r0 * .7); } ctx.stroke(); } // motes drawn in to the gem
  ctx.restore();
}
function drawOrbBody(ctx, x, y, r, alpha, emp, big = false, t = 0, still = true) {
  const V = M.view, spin = still ? 0 : t * (big ? 6 : 10);
  ctx.globalAlpha = alpha * (big ? .3 : .35); ctx.fillStyle = emp ? V.seal : V.orb; ctx.beginPath(); ctx.arc(x, y, r * 2.1, 0, 7); ctx.fill();
  ctx.globalAlpha = alpha; ctx.fillStyle = V.orb; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  ctx.strokeStyle = emp ? V.seal : V.crystal; ctx.lineWidth = Math.max(1, r * .2); ctx.beginPath(); ctx.arc(x, y, r * .72, spin, spin + 2.2); ctx.stroke(); // a swirl turning in it
  ctx.fillStyle = V.orbCore; ctx.beginPath(); ctx.arc(x - r * .2, y - r * .2, r * .45, 0, 7); ctx.fill();
  if (big) { ctx.strokeStyle = emp ? V.seal : V.waveCore; ctx.lineWidth = Math.max(1, r * .14); ctx.beginPath(); ctx.arc(x, y, r * 1.35, -spin, -spin + 4); ctx.stroke(); ctx.beginPath(); ctx.arc(x, y, r * 1.65, spin * .7 + 2, spin * .7 + 3.6); ctx.stroke(); }
  ctx.globalAlpha = 1;
}
const P = { x: 0, y: 0 }, DASH = [6, 6], TDASH = [3, 5], NODASH = [];
const mageAlpha = (m) => Math.max(0, Math.min(1, m.left / M.mages.fade));
// Close View specs, made once a slot: the mage and the orbs lifted as cards (sample null: no native model; the card is the body).
function mageSpec(m, look) {
  return (m.spec ||= { source: m, x: 0, y: 0, lift: 0, height: 1.9, draw: (g2, unit) => drawMageBody(g2, m.x * unit, m.y * unit, unit, mageAlpha(m), look.t, look.still, m.seq, m.dx, m.dy, m.cast / M.mages.castPose, m.glow, m.emp, m.age / M.mages.rise, m.sublime), sample: () => null });
}
function orbSpec(o, look) { return (o.spec ||= { source: o, x: 0, y: 0, lift: M.orb.lift, height: .5, draw: (g2, unit) => drawOrbBody(g2, o.x * unit, o.y * unit, M.orb.radius * unit * .8, 1, o.emp, false, look.t, look.still), sample: () => null }); }
function bigSpec(b, look) { return (b.spec ||= { source: b, x: 0, y: 0, lift: 0, height: .9, draw: (g2, unit) => drawOrbBody(g2, b.x * unit, b.y * unit, M.big.radius * unit, 1, b.emp, true, look.t, look.still), sample: () => null }); }
const LOOK = { t: 0, still: false };
// The charge ring for the ladder (weapon-arts.ts draws none for the Salvage Blade under Mage Master): the shared ring
// (charge-ring.ts) in three bands, SMALL lilac, MEDIUM violet, FULL gold (grey with no pip: it would fizzle), a tick at each
// threshold, the gold perfect window at the full band's start; crossing into a band flashes a ring out (bandFlash).
const RING = chargeRingSpec({ small: M.view.small, medium: M.view.medium, full: M.view.full, track: M.view.track, off: M.view.fizzle });
function ladderRing(ctx, x, y, R, heldFor, k, still, t, pips, flashK, widen = 1) {
  ringFromBands(RING, mageBands(k), heldFor, k, widen); RING.flash = flashK; RING.fullOff = !(pips > 0);
  drawChargeRing(ctx, x, y, R, RING, still, t);
}
// The ring alone, at her feet (combat-visuals.ts draws it last, over every effect).
export function drawMageRing(ctx, game, toScreen, s, t) {
  const p = game?.player, H = game?.weaponArts?.hold; if (!p || !(p.hp > 0) || !H?.on || !mageOn(game.save)) return;
  P.x = p.x + .5; P.y = p.y + .45; const [px, py] = toScreen(P), still = !!(game.presentation?.reduceMotion || game.presentation?.safeMode);
  ctx.save(); try { ladderRing(ctx, px, py, s * M.view.ring, H.held, breathK(game), still, t, magePips(game.save), game.mageMaster?.bandFlash || 0, windowOf(game)); } finally { ctx.restore(); }
}
// The Mage meter: compact pips under the charge ring (filled, the next pip's progress, empty).
function meterPips(ctx, x, y, s, save, flashK) {
  const V = M.view, pips = magePips(save), hits = whole(save?.mageMeter?.hits, M.meter.hitsPerPip - 1), r = Math.max(2.5, s * .055);
  for (let i = 0; i < M.meter.pips; i++) {
    const px = x + (i - (M.meter.pips - 1) / 2) * r * 3, py = y;
    ctx.globalAlpha = .85; ctx.fillStyle = V.pipEmpty; ctx.beginPath(); ctx.moveTo(px, py - r * 1.2); ctx.lineTo(px + r, py); ctx.lineTo(px, py + r * 1.2); ctx.lineTo(px - r, py); ctx.closePath(); ctx.fill();
    if (i < pips) { ctx.globalAlpha = 1; ctx.fillStyle = V.pip; ctx.fill(); if (i === pips - 1 && flashK > 0) { ctx.globalAlpha = flashK; ctx.fillStyle = V.crystalCore; ctx.beginPath(); ctx.arc(px, py, r * (1 + flashK), 0, 7); ctx.fill(); } }
    else if (i === pips && hits > 0) { const k = hits / M.meter.hitsPerPip; ctx.globalAlpha = .9; ctx.fillStyle = V.pip; ctx.fillRect(px - r * .5, py + r * .9 - r * 1.8 * k, r, r * 1.8 * k); }
    ctx.globalAlpha = .9; ctx.strokeStyle = V.trim; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(px, py - r * 1.2); ctx.lineTo(px + r, py); ctx.lineTo(px, py + r * 1.2); ctx.lineTo(px - r, py); ctx.closePath(); ctx.stroke();
  }
  ctx.globalAlpha = 1;
}
// A ring of energy: a soft disc, a bright leading edge with a lit core, an inner echo and sparks crackling on the edge.
function drawWave(ctx, w, toScreen, s, t, still, low) {
  const V = M.view; P.x = w.x; P.y = w.y; const [x, y] = toScreen(P), R = waveRadius(still ? M.wave.time : w.age) * s, fade = w.age <= M.wave.time ? 1 : Math.max(0, 1 - (w.age - M.wave.time) / M.wave.tail), col = w.emp ? V.seal : V.wave;
  ctx.globalAlpha = .14 * fade; ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, R, 0, 7); ctx.fill();
  if (!low) { ctx.globalAlpha = .3 * fade; ctx.strokeStyle = col; ctx.lineWidth = Math.max(4, s * .34 * fade); ctx.beginPath(); ctx.arc(x, y, Math.max(1, R - s * .12), 0, 7); ctx.stroke(); } // the band trailing the edge
  ctx.globalAlpha = .9 * fade; ctx.strokeStyle = col; ctx.lineWidth = Math.max(3, s * .14 * fade); ctx.beginPath(); ctx.arc(x, y, R, 0, 7); ctx.stroke();
  ctx.globalAlpha = fade; ctx.strokeStyle = V.waveCore; ctx.lineWidth = Math.max(1.5, s * .045); ctx.beginPath(); ctx.arc(x, y, R, 0, 7); ctx.stroke();
  if (!low && !still && fade > .2) { ctx.globalAlpha = .55 * fade; ctx.strokeStyle = col; ctx.lineWidth = Math.max(1, s * .025); ctx.beginPath(); ctx.arc(x, y, R * .66, 0, 7); ctx.stroke();
    ctx.strokeStyle = V.waveCore; ctx.lineWidth = Math.max(1, s * .03); ctx.beginPath(); for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6 + w.age * 2 + (i % 2) * .2, j = s * (.12 + .08 * Math.sin(t * 30 + i * 2.3)); ctx.moveTo(x + Math.cos(a) * R, y + Math.sin(a) * R); ctx.lineTo(x + Math.cos(a + .05) * (R + j), y + Math.sin(a + .05) * (R + j)); } ctx.stroke(); } // sparks crackling on the edge
}
function drawFlash(ctx, q, toScreen, s, t, still, low) {
  const V = M.view; P.x = q.x; P.y = q.y; const [x, y] = toScreen(P), k = q.life / q.max, R = q.r * s * (still ? 1 : 1.15 - .3 * k);
  if (q.kind === "summon" || q.kind === "vanish") { // a pillar of light and a rune circle: rising up for a summon, fading as a mage goes (its motes drift up)
    const up = q.kind === "summon", col = up ? V.full : V.crystal, h = s * (up ? 1.6 : 1.1) * (still ? 1 : up ? .6 + .4 * (1 - k) : 1), pw = s * .22 * (up ? k : k * .8);
    ctx.globalAlpha = .3 * k; ctx.fillStyle = col; ctx.fillRect(x - pw, y + s * .34 - h, pw * 2, h); ctx.globalAlpha = .55 * k; ctx.fillStyle = V.crystalCore; ctx.fillRect(x - pw * .3, y + s * .34 - h, pw * .6, h);
    const rr = R * (up ? 1 : .8), spin = still ? 0 : t * (up ? 2 : -1.5); ctx.globalAlpha = .9 * k; ctx.strokeStyle = col; ctx.lineWidth = Math.max(1.5, s * .04); ctx.beginPath(); ctx.ellipse(x, y + s * .34, rr, rr * .45, 0, 0, 7); ctx.stroke();
    ctx.fillStyle = col; for (let i = 0; i < 8; i++) { const a = spin + i * Math.PI / 4; ctx.fillRect(x + Math.cos(a) * rr - 1.5, y + s * .34 + Math.sin(a) * rr * .45 - 1.5, 3, 3); }
    if (!low && !still) { ctx.globalAlpha = .8 * k; ctx.fillStyle = up ? V.crystalCore : V.crystal; for (let i = 0; i < 7; i++) { const ph = (i * .37) % 1, dz = (1 - k + ph) % 1; ctx.fillRect(x + Math.sin(i * 2.4) * s * .28 - 1, y + s * .3 - dz * s * 1.3, 2.5, 2.5); } }
    ctx.globalAlpha = 1; return; }
  const col = q.kind === "fizzle" ? V.fizzle : q.kind === "buff" ? V.full : q.kind === "hitEmp" ? V.seal : V.wave;
  ctx.globalAlpha = (q.kind === "fizzle" ? .45 : .3) * k; ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, R, 0, 7); ctx.fill();
  ctx.globalAlpha = k; ctx.strokeStyle = q.kind === "fizzle" ? V.fizzle : V.waveCore; ctx.lineWidth = Math.max(1.5, s * .06 * k); ctx.beginPath(); ctx.arc(x, y, R, 0, 7); ctx.stroke();
  if ((q.kind === "hit" || q.kind === "hitEmp" || q.kind === "land" || q.kind === "burst") && !still && !low) { ctx.globalAlpha = .85 * k; ctx.strokeStyle = col; ctx.lineWidth = Math.max(1, s * .03); ctx.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + q.x * 3; ctx.moveTo(x + Math.cos(a) * R * .5, y + Math.sin(a) * R * .5); ctx.lineTo(x + Math.cos(a) * R * (1.1 + .4 * (1 - k)), y + Math.sin(a) * R * (1.1 + .4 * (1 - k))); } ctx.stroke(); } // radial streaks
  if (q.kind === "fizzle" && !still && !low) { ctx.globalAlpha = .6 * k; ctx.fillStyle = V.fizzle; for (let i = 0; i < 5; i++) { const a = i * 1.26 + .3; ctx.beginPath(); ctx.arc(x + Math.cos(a) * R * .6, y + Math.sin(a) * R * .6 - (1 - k) * s * .5, s * .06 * k + 1, 0, 7); ctx.fill(); } }
  ctx.globalAlpha = 1;
}
export function drawMageMaster(ctx, game, toScreen, s, t, capture = null) {
  const K = game.mageMaster, save = game.save, on = mageOn(save); if (!K && !on) return;
  const V = M.view, still = !!(game.presentation?.reduceMotion || game.presentation?.safeMode), low = game.presentation?.effectiveQuality === "low", p = game.player;
  LOOK.t = t; LOOK.still = still;
  ctx.save(); try {
    ctx.lineCap = "round"; ctx.lineJoin = "round";
    if (K) {
      // the seal grown by its empowered mages: a ripple out to its new edge, and a tether of light from each mage to its heart
      const S = game.weaponArts?.seal;
      if (S?.on && K.empowered > 0) { P.x = S.x; P.y = S.y; const [sx, sy] = toScreen(P), R = sealRadius(game) * s;
        if (K.growFlash > 0) { ctx.globalAlpha = .8 * K.growFlash; ctx.strokeStyle = V.seal; ctx.lineWidth = Math.max(2, s * .08 * K.growFlash); ctx.beginPath(); ctx.arc(sx, sy, R * (still ? 1 : 1 + .12 * (1 - K.growFlash)), 0, 7); ctx.stroke(); }
        ctx.globalAlpha = .5; ctx.strokeStyle = V.seal; ctx.lineWidth = Math.max(1, s * .03); ctx.beginPath(); ctx.arc(sx, sy, R, 0, 7); ctx.stroke(); // its grown edge, always readable
        ctx.strokeStyle = V.tether; ctx.lineWidth = Math.max(1, s * .025); if (!low) { ctx.setLineDash(TDASH); ctx.lineDashOffset = still ? 0 : -t * 14; }
        for (const m of K.mages) { if (!m.on || !m.emp) continue; P.x = m.x; P.y = m.y; const [mx, my] = toScreen(P); ctx.globalAlpha = .45 * mageAlpha(m); ctx.beginPath(); ctx.moveTo(mx, my + s * .3); ctx.lineTo(sx, sy); ctx.stroke(); }
        ctx.setLineDash(NODASH); ctx.lineDashOffset = 0; }
      for (const w of K.waves) if (w.on) drawWave(ctx, w, toScreen, s, t, still, low);
      // the mages' floor: pylon rings, sigils, the charge's reach, shadows
      for (const m of K.mages) { if (!m.on) continue; P.x = m.x; P.y = m.y; const [x, y] = toScreen(P), al = mageAlpha(m), inside = Math.hypot(p.x + .5 - m.x, p.y + .45 - m.y) <= M.pylon.radius, a0 = still ? 0 : t * .4 + m.seq;
        ctx.globalAlpha = (inside ? .6 : .3) * al; ctx.strokeStyle = m.emp ? V.seal : V.glow; ctx.lineWidth = Math.max(1, s * (inside ? .045 : .03)); if (!low) ctx.setLineDash(DASH); ctx.beginPath(); ctx.arc(x, y + s * .3, M.pylon.radius * s, a0, a0 + 7); ctx.stroke(); ctx.setLineDash(NODASH); // its small pylon
        if (m.emp) { const spin = still ? 0 : t * 1.2; ctx.globalAlpha = .75 * al; ctx.strokeStyle = V.seal; ctx.lineWidth = Math.max(1.5, s * .04); ctx.beginPath(); ctx.ellipse(x, y + s * .32, s * .44, s * .2, 0, 0, 7); ctx.stroke();
          ctx.fillStyle = V.seal; for (let i = 0; i < 6; i++) { const a = spin + i * Math.PI / 3; ctx.fillRect(x + Math.cos(a) * s * .44 - s * .025, y + s * .32 + Math.sin(a) * s * .2 - s * .025, s * .05, s * .05); } } // the seal's sigil under an empowered mage
        if (m.glow > .02) { ctx.globalAlpha = .3 * m.glow * al * (still ? 1 : .8 + .2 * Math.sin(t * 12 + m.seq)); ctx.fillStyle = m.sublime ? V.sublimeCharge : V.charge; ctx.beginPath(); ctx.arc(x, y + s * .3, M.touch.radius * s, 0, 7); ctx.fill(); ctx.globalAlpha = .8 * m.glow * al; ctx.strokeStyle = m.sublime ? V.sublimeCharge : V.charge; ctx.lineWidth = Math.max(1.5, s * .04); ctx.stroke(); } // charging: the touch's reach lit
        ctx.globalAlpha = .55 * al; ctx.fillStyle = V.shadow; ctx.beginPath(); ctx.ellipse(x, y + s * .34, s * .3, s * .1, 0, 0, 7); ctx.fill();
        if (al < 1 && !low && !still) { ctx.globalAlpha = .8 * (1 - al); ctx.fillStyle = m.emp ? V.seal : V.crystal; for (let i = 0; i < 6; i++) { const dz = ((1 - al) * 1.4 + i * .17) % 1; ctx.fillRect(x + Math.sin(i * 2.7 + m.seq) * s * .22 - 1, y - dz * s * 1.1, 2.5, 2.5); } } } // fading at its end: it comes apart into motes
      // the great orbs' shadows on the floor
      for (const b of K.bigs) { if (!b.on) continue; P.x = b.x; P.y = b.y; const [x, y] = toScreen(P), lk = Math.max(.3, 1 - b.lift / (M.big.peak + .6) * .6); ctx.globalAlpha = .4 * lk; ctx.fillStyle = V.shadow; ctx.beginPath(); ctx.ellipse(x, y + s * .3, s * .32 * lk, s * .11 * lk, 0, 0, 7); ctx.fill(); }
      ctx.globalAlpha = 1;
      // the mages (Close View: lifted as cards)
      for (const m of K.mages) { if (!m.on) continue; P.x = m.x; P.y = m.y; const [x, y] = toScreen(P), spec = mageSpec(m, LOOK); spec.x = m.x; spec.y = m.y + .37;
        if (capture?.captureActor?.(spec)) continue;
        drawMageBody(ctx, x, y, s, mageAlpha(m), t, still, m.seq, m.dx, m.dy, m.cast / M.mages.castPose, m.glow, m.emp, m.age / M.mages.rise, m.sublime);
        if (m.emp && !low && !still) { ctx.globalAlpha = .7 * mageAlpha(m); ctx.fillStyle = V.seal; for (let i = 0; i < 3; i++) { const q = (t * .8 + i / 3 + m.seq * .1) % 1; ctx.fillRect(x + Math.sin(i * 2.1 + t) * s * .25 - 1.5, y + s * .3 - q * s * .9, 3, 3); } ctx.globalAlpha = 1; } } // motes rising from the seal
      // the orbs (a trail of fading echoes behind each) and the great orbs
      for (const o of K.orbs) { if (!o.on) continue; const spec = orbSpec(o, LOOK); spec.x = o.x; spec.y = o.y;
        if (capture?.captureActor?.(spec)) continue; P.x = o.x; P.y = o.y; const [x, y] = toScreen(P), r = M.orb.radius * s * .8, ly = y - M.orb.lift * s;
        if (!low) for (let i = 3; i >= 1; i--) { ctx.globalAlpha = .22 * (1 - i / 4); ctx.fillStyle = o.emp ? V.seal : V.orb; ctx.beginPath(); ctx.arc(x - o.dx * s * .16 * i, ly - o.dy * s * .16 * i, r * (1 - i * .18), 0, 7); ctx.fill(); }
        drawOrbBody(ctx, x, ly, r, 1, o.emp, false, t, still); }
      for (const b of K.bigs) { if (!b.on) continue; const spec = bigSpec(b, LOOK); spec.x = b.x; spec.y = b.y; spec.lift = b.lift; if (capture?.captureActor?.(spec)) continue; P.x = b.x; P.y = b.y; const [x, y] = toScreen(P); drawOrbBody(ctx, x, y - b.lift * s, M.big.radius * s * (still ? 1 : 1 + .08 * Math.sin(t * 18)), 1, b.emp, true, t, still); }
      for (const q of K.flashes) if (q.life > 0) drawFlash(ctx, q, toScreen, s, t, still, low);
      ctx.globalAlpha = 1;
    }
    if (on && p.hp > 0) {
      P.x = p.x + .5; P.y = p.y + .45; const [px, py] = toScreen(P), H = game.weaponArts?.hold, k = breathK(game);
      if (K?.buff > 0) { const kk = Math.min(1, K.buff / M.buff.seconds), a0 = still ? 0 : t * 1.8; ctx.globalAlpha = .6; ctx.strokeStyle = V.glow; ctx.lineWidth = Math.max(1.5, s * .045); ctx.beginPath(); ctx.ellipse(px, py + s * .32, s * .5, s * .22, 0, a0, a0 + Math.PI * 2 * kk); ctx.stroke(); ctx.globalAlpha = 1; } // the Mage buff, its time left
      if (H?.on) { if (!CHARGE_RING_PASS.deferred) ladderRing(ctx, px, py, s * V.ring, H.held, k, still, t, magePips(save), K?.bandFlash || 0, windowOf(game));
        if (mageBand(H.held, k) === "full") { const ok = magePips(save) > 0; ctx.globalAlpha = still ? .55 : .4 + .25 * Math.sin(t * 10); ctx.strokeStyle = ok ? V.full : V.fizzle; ctx.lineWidth = Math.max(1.5, s * .045); ctx.beginPath(); ctx.ellipse(px, py + s * .34, s * .36, s * .14, 0, 0, 7); ctx.stroke();
          if (ok) { ctx.globalAlpha = .18; ctx.fillStyle = V.full; ctx.fill(); } ctx.globalAlpha = 1; } } // where the mage will stand (grey: no pip, it would fizzle)
      meterPips(ctx, px, py + s * (V.ring + .25), s, save, K?.pipFlash || 0);
    }
  } finally { ctx.restore(); }
}
