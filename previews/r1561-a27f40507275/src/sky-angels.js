// The Skylands' host (Tim, 2026-12-26: "majestic and terrifying at the same time... they don't have to be human or Earth beasts";
// then: not direct takes on any real religious figure, only loosely inspired: strange many-armed, many-eyed, many-winged things,
// variations rather than one-to-one takes). Five original beings in gold, ivory and light. The ids are the first designs' (kept so saves,
// pins and tests stay put); only what the player sees changed:
//
// - The Vane Lantern (`sixfoldHerald`): a hanging cage of folded, feather-like fan blades round one bright lens, no body at all; a lens
//   on every blade. It throws Lens Lances down a marked lane, springs its blades open in a Blade Fan, and lets a ring of Kindling Fire
//   roll outward (jump it).
// - The Mask Totem (`fourfacedWarden`): a slowly turning stone prism with four unrelated masks (a moon disc, a keyhole, a spiral shell,
//   a cracked bell mouth) and two heavy stone hands orbiting it. The mask turned toward you looks: its Gaze slows what it holds; its Lens
//   Beam follows you; its hands shove it down a marked lane in a Grinding Run.
// - The Crooked Orrery (`vigilWheel`): mismatched hoops (a square, a triangle, an oval) turning at their own speeds round a white core,
//   studded with lenses, thin jointed arms reaching from the rims. The rarer and stronger one, at the head of one round (`lead`). Its Hoop
//   Beams turn round it; its Scouring Fire rolls out in two rings; Every Lens Open slows everything near it; hurt, it opens a Crown of
//   Lances and a Lens Beam.
// Where: Skyland runs named on the grand islands (skylands.ts SKY_GRAND, `:v3` ids: every run begun from this release) and only
// there. The Lantern, the Totem and the Threadwright join those runs' winged rounds through the Skylands' own roster hook (skylands.ts SKY_ANGELS.roster,
// filled from ANGEL_ROSTER here: `weight` times each among the winged kinds), and angelPlan adds the run's lead (the Orrery or the Strider) to one round (`lead`)
// and keeps the run's foes off the map's objects (angelOpen). Every run named before (`:v2` islands, the single arena, the Deep Annex's
// skyways) has exactly the plan and spawns it always had: the roster reads only `:v3` runs and angelPlan returns any other plan untouched.
// Strength: every Skyland foe is set from the Wayfarer by its role (skylands.ts skyVitals, the sky's one scaling helper), and these
// multiply that by their own `vitals`; the Ascension, the pact and the annex multiply from there, as for every foe up there.
// Bounded: lances a creature may have in the air at once (`caps.lances`), rings (`caps.rings`), all inside the shared pack effect
// budget (monster-pack.ts PACK_EFFECT_CAP). Nothing here allocates per frame beyond the shared effect records; no Math.random.
// A reload never resumes a move mid-way (monster-pack.ts resetPackRuntime): resetAngelRuntime clears what the art reads.
import { hashSeed } from "./random.js?v=r1561-a27f40507275";

const TAU = Math.PI * 2;
export const ANGEL_KINDS = Object.freeze(["sixfoldHerald", "fourfacedWarden", "vigilWheel"]);
// The rest of the sky's host (Tim, 2026-12-26; reworked the same day into stranger, original beings): the Threadwright (`lotusVotary`: a
// faceless spindle hovering at the heart of a fan of eight long jointed arms that pull glowing threads; each arm's tool strikes or casts
// in turn) and the Carillon Strider (`cloudbearer`: a titan of stacked ivory bells on six stilt legs, clapper-arms dangling; the other
// mid-boss: a run's lead is the Orrery or the Strider, hashed from the run).
export const VOTARY_KINDS = Object.freeze(["lotusVotary", "cloudbearer"]);
export const SKY_HOST_KINDS = Object.freeze([...ANGEL_KINDS, ...VOTARY_KINDS]);
export const isAngel = (e) => !!e && SKY_HOST_KINDS.includes(e.kind);

export const SKY_ANGELS = Object.freeze({
  version: 1, // the plan's own version (written on a pinned round as `angel`); a new plan takes a new version
  isles: 3, // the Skyland island version that takes them (skylands.ts SKY_GRAND.version: runs named `:v3`)
  // One lead a run (the Crooked Orrery or the Carillon Strider): added to round `round` ("penultimate": the round before the last, or the only one), with these traits,
  // standing a little apart from the round's centre. The round's own count gives way so no round passes `maxRound`.
  // The lead is one of `kinds` (hashed from the run's id), never both: one mid-boss a run keeps each round inside `maxRound` and a run's
  // length what it was, while two runs in a row need not meet the same one.
  lead: Object.freeze({ kind: "vigilWheel", kinds: Object.freeze(["vigilWheel", "cloudbearer"]), traits: Object.freeze(["vital"]), round: "penultimate", offset: 2.5 }),
  // The Skylands Deep Annex (skylands.ts SKY_ANNEX): its three skyways have no `:v` in their names, so a chain is pinned on its history
  // (`skyAngels`, stamped as its first floor is climbed and carried up to the next only from a pinned floor: game.ts). A pinned floor's
  // winged rounds take the roster; the second floor (the chain's floor before last) gains the run's one lead.
  annex: Object.freeze({ floors: Object.freeze(["annexa", "annexb", "annexc"]), leadFloor: "annexb" }),
  maxRound: 9, // skylands.ts SKY_ISLES.maxFoes
  clear: 1.5, // a pinned run's foes stand this far (tiles, either way) from every object on the map (angelOpen)
  // Health and blow over the role's own (skylands.ts SKY_BASE: the Lantern, the Totem and the Threadwright are winged, the Orrery and the Strider keepers).
  vitals: Object.freeze({
    // Tim, 2026-12-26: "30% more damage" (×1.3 on each blow share)
    sixfoldHerald: Object.freeze({ hp: 1.5, damage: 1.3 }),
    fourfacedWarden: Object.freeze({ hp: 1.8, damage: 1.3 }),
    vigilWheel: Object.freeze({ hp: 1.6, damage: 1.17 }),
    lotusVotary: Object.freeze({ hp: 1.6, damage: 1.3 }),
    cloudbearer: Object.freeze({ hp: 2, damage: 1.17 }),
  }),
  // The moves' shapes (their timings and damage multipliers are ANGEL_ATTACKS below).
  moves: Object.freeze({
    lance: Object.freeze({ reach: 10, width: .32, speed: 12, radius: .3, life: 1.1 }),
    sweep: Object.freeze({ reach: 1.9, arc: 160 }),
    kindle: Object.freeze({ radius: 4.2, grow: .9, band: .5 }),
    gaze: Object.freeze({ length: 6.5, arc: 56, turn: 1.4, slow: .5, hold: .3, tick: .45 }),
    beam: Object.freeze({ reach: 8, width: .5, turn: 1.1, tick: .35 }),
    charge: Object.freeze({ reach: 6, width: .9, speed: 9, hit: .65 }),
    rim: Object.freeze({ beams: 3, reach: 7.5, width: .45, spin: .85, tick: .4 }),
    cleanse: Object.freeze({ radius: 5.4, grow: 1.1, band: .55, rings: 2, gap: .45 }),
    vigil: Object.freeze({ radius: 4.6, slow: .5, hold: .3, tick: .5 }),
    halo: Object.freeze({ lances: 6, speed: 9, aimed: 1 }),
    // the Threadwright: its eight arms take their turn (the attack's count, hashed start), each with its tool (ids: blades the shears,
    // bow the thread-shot, lamp the ember knot, noose the snaring thread); the shears only within `bladeReach` (else the thread-shot's turn)
    votary: Object.freeze({ order: Object.freeze(["blades", "bow", "lamp", "noose"]), bladeReach: 2.4, bladeArc: 150, cut: .25,
      share: Object.freeze({ blades: .7, bow: 1.1, lamp: 1.25, noose: .45 }), lamp: Object.freeze({ radius: 1.15, arm: .5 }), noose: Object.freeze({ reach: 7, width: .45, slow: .45, hold: 1.2 }) }),
    // the Carillon Strider (trunk: its clapper-arms; tusk: its charge; stomp: its toll; volley: its thrown chimes)
    trunk: Object.freeze({ reach: 2.6, arc: 220 }),
    tusk: Object.freeze({ reach: 7, width: 1.4, speed: 8, hit: .9 }),
    stomp: Object.freeze({ radius: 4.6, grow: 1, band: .6, rings: 2, gap: .4, shake: .5, shakeSeconds: .45 }),
    volley: Object.freeze({ lances: 3, spread: .32, speed: 10 }),
  }),
  caps: Object.freeze({ lances: 8, rings: 2, bursts: 2 }),
  // Eyes: each blinks for `blink` s about once every `every` s (hashed per eye); they turn toward the Wayfarer.
  eyes: Object.freeze({ every: 3.2, blink: .16 }),
  text: Object.freeze({ lead: "Crooked hoops turn overhead, glinting with lenses. Something here is taking your measure.", cloudbearer: "Bells toll across the island, and it tilts. Something vast is walking on it." }),
});

// Telegraphed abilities, spread into monster-pack.ts ATTACK_MODULES. Times are seconds; `damage` multiplies the creature's damage.
export const ANGEL_ATTACKS = Object.freeze({
  heraldLance: { id: "heraldLance", name: "Lens Lance", range: [2.4, 9.5], cooldown: 3.4, windup: .8, recover: .7, damage: 1.25, los: true, tags: ["ranged"], text: "A lane of light is marked from its lens to you; then a lance flies down it. Step out of the lane." },
  wingSweep: { id: "wingSweep", name: "Blade Fan", range: [0, 2.3], cooldown: 2.6, windup: .5, recover: .6, damage: 1, los: true, tags: ["melee"], text: "Its folded blades spring open and sweep round in a wide arc in front of it." },
  kindlingRing: { id: "kindlingRing", name: "Kindling Fire", range: [0, 4], cooldown: 7.5, windup: .95, recover: .9, damage: 1.1, tags: ["ground"], jumpable: true, text: "Fire gathers under it and rolls outward in a ring. Jump it, or be outside it." },
  wardenGaze: { id: "wardenGaze", name: "The Turning Mask", range: [1.5, 6.5], cooldown: 6.5, windup: .7, active: 1.4, recover: .6, damage: .3, los: true, tags: ["ranged", "control"], text: "The mask turned toward you opens its eyes. Inside the cone you are slowed and burn a little; it turns after you, slowly." },
  eyeBeam: { id: "eyeBeam", name: "Lens Beam", range: [2, 8], cooldown: 5.5, windup: .9, active: 1.5, recover: .7, damage: .45, los: true, tags: ["ranged", "beam"], text: "A beam of light from one great lens. It follows you, but turns slower than you can run." },
  wheelCharge: { id: "wheelCharge", name: "Grinding Run", range: [2.5, 6.5], cooldown: 5, windup: .7, recover: .8, damage: 1.35, los: true, tags: ["charge"], text: "Its stone hands plant and shove, and it grinds straight down a marked lane." },
  rimBeams: { id: "rimBeams", name: "Hoop Beams", range: [0, 7.5], cooldown: 7, windup: 1.1, active: 2.6, recover: .9, damage: .5, tags: ["ranged", "beam"], text: "Three beams from its hoops, turning slowly round it. Keep between them." },
  cleansingFire: { id: "cleansingFire", name: "Scouring Fire", range: [0, 5.5], cooldown: 8, windup: 1.1, recover: 1, damage: 1.3, tags: ["ground"], jumpable: true, text: "Two rings of white fire roll out from it, one after the other. Jump each." },
  vigilGaze: { id: "vigilGaze", name: "Every Lens Open", range: [0, 6], cooldown: 9, windup: .8, active: 1.8, recover: .6, damage: .25, tags: ["ground", "control"], text: "Every lens on it opens at once. Near it you are slowed and searing." },
  votaryArms: { id: "votaryArms", name: "The Eight Tools", range: [0, 7.5], cooldown: 2.1, windup: .6, active: .25, recover: .5, damage: 1, los: true, tags: ["ranged"], text: "Its arms take their turn: shears snip round it if you are close; else a thread of light shoots down a marked lane, an ember knot drops where you stand and blooms into fire, or a snaring thread reaches down a lane and slows you." },
  trunkSweep: { id: "trunkSweep", name: "Clapper Swing", range: [0, 3.2], cooldown: 3, windup: .8, recover: .8, damage: 1.3, los: true, tags: ["melee"], text: "Its clapper-arms swing round together, wide, in front of it." },
  tuskCharge: { id: "tuskCharge", name: "Stilt Charge", range: [2.5, 7], cooldown: 6.5, windup: 1, recover: 1.1, damage: 1.6, los: true, tags: ["charge"], text: "It leans its bells forward and strides down a marked lane on its six stilts. Step out of it." },
  islandStomp: { id: "islandStomp", name: "The Great Toll", range: [0, 4.6], cooldown: 8, windup: 1.1, recover: 1, damage: 1.3, tags: ["ground"], jumpable: true, text: "It rears on its stilts and brings its bells down together: the island rings and two rings run out across it. Jump each." },
  trunkVolley: { id: "trunkVolley", name: "Thrown Chimes", range: [2, 9], cooldown: 6, windup: .9, recover: .8, damage: 1, los: true, tags: ["ranged"], text: "Each clapper flings a chime of light, fanned toward you." },
  lanceHalo: { id: "lanceHalo", name: "Crown of Lances", range: [0, 9], cooldown: 7.5, windup: 1, recover: .9, damage: 1.1, tags: ["ranged"], text: "Lances stand out all round it like spokes, then fly outward, one straight at you." },
});
export const ANGEL_MOVES = Object.freeze(Object.keys(ANGEL_ATTACKS));
export const ANGEL_EFFECT_KINDS = new Set(["angelLance", "angelRing", "hostBurst"]);

// ---------------------------------------------------------------- the plan (pure; skylands.ts calls these)
// The Lantern, the Totem and the Threadwright in the Skylands' roster (skylands.ts SKY_ANGELS.roster): winged, `weight` times among the winged kinds of
// every `:v3` round (with the Veil Moth and the Cinder Wisp once each, four in six winged foes are the host). The Orrery and the Strider
// are not on the roster: one of them comes once a run, as the lead.
export const ANGEL_ROSTER = Object.freeze([
  Object.freeze({ kind: "sixfoldHerald", role: "winged", weight: 2, minTier: 0 }),
  Object.freeze({ kind: "fourfacedWarden", role: "winged", weight: 1, minTier: 0 }),
  Object.freeze({ kind: "lotusVotary", role: "winged", weight: 1, minTier: 0 }),
]);
// A run the angels come to: one named on islands of SKY_ANGELS.isles or later (the id's `:v<N>`; skylands.ts skyIslesOf reads the same).
export const angelPinned = (id, save = null) => { const m = /:m([a-z]+)(?::v(\d+))?:t\d+:r\d+$/.exec(String(id || "")); if (!m) return false; if (m[2]) return Number(m[2]) >= SKY_ANGELS.isles;
  return SKY_ANGELS.annex.floors.includes(m[1]) && Number(save?.consequences?.dungeons?.[id]?.skyAngels) === SKY_ANGELS.version; };
export const annexFloorOf = (id) => { const m = /:m(annex[a-z])(?::v\d+)?:t\d+:r\d+$/.exec(String(id || "")); return m ? m[1] : null; };
// Pin a Deep Annex floor's history as its chain begins (game.ts: the stair's first floor; each next floor only from a pinned one).
export function stampSkyAngels(history) { if (history && typeof history === "object" && !history.resolved) history.skyAngels = SKY_ANGELS.version; return history; }
// The run's one lead kind (the Orrery or the Strider), hashed from its name without its run count's floor (a whole annex chain agrees).
export const leadKindOf = (id) => { const K = SKY_ANGELS.lead.kinds, key = String(id || "").replace(/:mannex[a-z]:/, ":mannex:"); return K[hashSeed(`${key}:sky-lead`) % K.length]; };
export const rosterKinds = (role) => ANGEL_ROSTER.filter((a) => a.role === role).flatMap((a) => Array(Math.max(1, a.weight | 0)).fill(a.kind));
// The round of a plan of `n` rounds that the lead heads.
export const angelLeadRound = (n) => n > 1 ? n - 2 : 0;
// A pinned run's plan: one round gains the lead, and every round is marked (`angel`) so its foes keep off the map's objects. Any other
// run's plan is returned as it is.
export function angelPlan(plan, id, save) {
  if (!Array.isArray(plan) || !plan.length || !angelPinned(id, save)) return plan;
  const L = SKY_ANGELS.lead, floor = annexFloorOf(id), lead = floor && floor !== SKY_ANGELS.annex.leadFloor ? -1 : angelLeadRound(plan.length), kind = leadKindOf(id);
  return plan.map((w, i) => {
    const out = { ...w, angel: SKY_ANGELS.version };
    if (floor && !w.boss && !(w.echoes && w.echoes.length)) out.kinds = [...w.kinds, ...rosterKinds("winged")]; // the annex's skyways: the roster here (the Skylands' own hook reads `:v3` runs only)
    if (i === lead) { out.lead = kind; out.leadTraits = [...L.traits]; if (out.count >= SKY_ANGELS.maxRound) { out.count = SKY_ANGELS.maxRound - 1; if (out.echoes) out.echoes = out.echoes.slice(0, out.count); } }
    return out;
  });
}
// A pinned run's ground for its foes: the open tiles at least `clear` from every object on the map (a chest, a way down, an anchor, a
// stair), so nothing stands on one; all of them if that would leave none.
export function angelOpen(open, avoid) {
  if (!Array.isArray(avoid) || !avoid.length || !Array.isArray(open)) return open || [];
  const c = SKY_ANGELS.clear, out = open.filter((q) => avoid.every((o) => !(Math.abs((Number(o.x) || 0) - q.x) < c && Math.abs((Number(o.y) || 0) - q.y) < c)));
  return out.length ? out : open;
}
// The lead of round `wave` of run `id`, on the open tile of `open` nearest `lead.offset` tiles from `centre` (hashed bearing), or null.
export function angelLeadSpawn(id, wave, W, open, centre) {
  if (!W?.lead || !open?.length) return null;
  const a = (hashSeed(`${id}:w${wave}:angel-lead`) % 3600) / 3600 * TAU, L = SKY_ANGELS.lead, tx = centre.x + Math.cos(a) * L.offset, ty = centre.y + Math.sin(a) * L.offset;
  let best = null, bd = Infinity; for (const q of open) { const d = Math.hypot(q.x - tx, q.y - ty); if (d < bd) { bd = d; best = q; } }
  return best ? { id: `${id}:w${wave}:lead`, kind: W.lead, x: best.x, y: best.y, traits: [...(W.leadTraits || L.traits)], skyWave: wave, dungeonRole: "skyland", boss: true, skyAngelLead: true } : null;
}
// On the grand islands the lead stands on a perch the island keeps for it (skylands.ts skyAngelPerch: a winged statue's feet, the set
// piece), the first of the island's perches (from a hashed start) on open ground (a statue's stair included) no other foe of the round holds; else where it was
// laid. `perchOf(map, island, n)` is skylands.ts skyAngelPerch (passed in: this module cannot import skylands.ts). Changes `spawns` in place.
export function perchLead(map, island, spawns, perchOf) {
  const lead = spawns?.find((q) => q.skyAngelLead), P = map?.skyGrand?.perches?.[island]; if (!lead || !Array.isArray(P) || !P.length || typeof perchOf !== "function") return spawns;
  const W = map.width, start = hashSeed(`${lead.id}:perch`) % P.length;
  for (let n = 0; n < P.length; n++) { const q = perchOf(map, island, start + n), t = q && map.tiles?.[q.y * W + q.x];
    if (!t || t.blocked || t.pit || /void|abyss|lava/.test(String(t.kind)) || spawns.some((o) => o !== lead && Math.round(o.x) === q.x && Math.round(o.y) === q.y)) continue;
    lead.x = q.x; lead.y = q.y; lead.perched = true; break; }
  return spawns;
}
// A Skyland foe's health and blow over its role's (game.ts scaleSkyFoe, after skyVitals and before the Ascension).
export function angelTune(e) { const v = SKY_ANGELS.vitals[e?.kind]; if (!v) return e; e.maxHp = Math.max(1, Math.round(e.maxHp * v.hp)); e.hp = e.maxHp; e.damage = Math.max(1, Math.round(e.damage * v.damage)); return e; }

// ---------------------------------------------------------------- the runtime (monster-pack.ts hands over its helpers)
let K = null; // { bodyRadius, damageOf, toPhase, rayLength, segmentDistance }
export function installAngelKit(kit) { K = kit; }
const M = SKY_ANGELS.moves;
const dmg = (e, id, share = 1) => Math.max(1, Math.ceil((K ? K.damageOf(e, id) : (Number(e.damage) || 1) * (ANGEL_ATTACKS[id]?.damage ?? 1)) * share));
const toPhase = (s, phase, t) => { s.phase = phase; s.t = t; };
const radius = (e) => K ? K.bodyRadius(e) : Math.max(.28, Number(e?.bodyRadius) || .38);
const ray = (w, e, dir, max) => K ? K.rayLength(w, e, dir, max) : max;
function seg(p, a, b) { const vx = b.x - a.x, vy = b.y - a.y, l = vx * vx + vy * vy || 1, t = Math.max(0, Math.min(1, ((p.x - a.x) * vx + (p.y - a.y) * vy) / l)); return Math.hypot(p.x - (a.x + vx * t), p.y - (a.y + vy * t)); }
const angleTo = (e, p) => Math.atan2(p.y - e.y, p.x - e.x);
const wrap = (a) => ((a % TAU) + TAU * 1.5) % TAU - Math.PI;
const turnToward = (cur, want, most) => cur + Math.max(-most, Math.min(most, wrap(want - cur)));
const effectsOf = (w) => typeof w.effects === "function" ? w.effects() : (w.effects || []);
const liveOf = (w, e, kind) => { let n = 0; for (const f of effectsOf(w)) if (f.owner === e.id && f.kind === kind && (f.life > 0 || f.arming > 0)) n++; return n; };
function inCone(e, p, angle, length, arcDeg) { const dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy); if (d > length) return false; if (d < .3) return true; return Math.abs(wrap(Math.atan2(dy, dx) - angle)) <= arcDeg * Math.PI / 360; }
const playerAt = (w) => ({ x: Number(w.player?.x) || 0, y: Number(w.player?.y) || 0 });
function lance(e, w, angle, damage, speed = M.lance.speed, source = "heraldLance") {
  if (liveOf(w, e, "angelLance") >= SKY_ANGELS.caps.lances) return false;
  w.addEffect({ kind: "angelLance", owner: e.id, x: e.x, y: e.y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, radius: M.lance.radius, arming: 0, life: M.lance.life, total: M.lance.life, damage, angle, source });
  return true;
}
function ring(e, w, R, grow, band, damage, arming, source) {
  if (liveOf(w, e, "angelRing") >= SKY_ANGELS.caps.rings) return false;
  w.addEffect({ kind: "angelRing", owner: e.id, x: e.x, y: e.y, radius: R, arming, armTotal: arming, life: grow, total: grow, band, damage, source, ring: 0, hit: false });
  return true;
}

// Each frame (monster-pack.ts updatePackMonster, before its brain): where its eyes look. Two numbers, no allocation.
export function angelFrame(e, s, w) {
  const p = w.player; if (!p) return;
  const dx = (Number(p.x) || 0) - e.x, dy = (Number(p.y) || 0) - e.y, m = Math.hypot(dx, dy) || 1;
  e.angelLookX = dx / m; e.angelLookY = dy / m;
}
// A reload, a death or a cancelled move: nothing the art reads is left mid-way.
export function resetAngelRuntime(e) { if (!isAngel(e)) return e; e.angelLookX = 0; e.angelLookY = 1; return e; }

export const ANGEL_START = {
  heraldLance(e, s, w) { const L = M.lance, aim = s.data.aim; s.data.angle = Math.atan2(aim.y, aim.x); s.tele = { type: "lane", aim: { ...aim }, length: ray(w, e, aim, L.reach), width: L.width, angel: true }; },
  wingSweep(e, s) { s.tele = { type: "arc", aim: { ...s.data.aim }, radius: radius(e) + M.sweep.reach, arc: M.sweep.arc }; },
  kindlingRing(e, s) { s.tele = { type: "ring", radius: M.kindle.radius }; },
  wardenGaze(e, s, w) { const a = Math.atan2(s.data.aim.y, s.data.aim.x); s.data.angle = a; s.data.tick = 0; s.tele = { type: "angelGaze", angle: a, length: M.gaze.length, arc: M.gaze.arc, charging: true }; void w; },
  eyeBeam(e, s, w) { const a = Math.atan2(s.data.aim.y, s.data.aim.x); s.data.angle = a; s.data.tick = 0; s.tele = { type: "beam", angle: a, length: ray(w, e, s.data.aim, M.beam.reach), charging: true, angel: true }; },
  wheelCharge(e, s, w) { const len = ray(w, e, s.data.aim, M.charge.reach); s.data.len = len; s.tele = { type: "lane", aim: { ...s.data.aim }, length: len, width: M.charge.width, angel: true }; },
  rimBeams(e, s) { const dir = hashSeed(`${e.id}:${s.seq}:rim`) % 2 ? 1 : -1; s.data.angle = angleTo(e, s.data.target) + Math.PI / M.rim.beams; s.data.dir = dir; s.data.tick = 0; s.tele = { type: "angelRays", angle: s.data.angle, n: M.rim.beams, length: M.rim.reach, width: M.rim.width, charging: true }; },
  cleansingFire(e, s) { s.tele = { type: "ring", radius: M.cleanse.radius }; },
  vigilGaze(e, s) { s.data.tick = 0; s.tele = { type: "angelAura", radius: M.vigil.radius, charging: true }; },
  votaryArms(e, s, w) {
    const V = M.votary, p = playerAt(w), d = Math.hypot(p.x - e.x, p.y - e.y), turn = V.order[(s.seq + (hashSeed(`${e.id}:votary`) % 4)) % V.order.length], arm = turn === "blades" && d > radius(e) + V.bladeReach ? "bow" : turn !== "blades" && d <= radius(e) + V.bladeReach * .6 ? "blades" : turn;
    s.data.arm = arm; s.data.cuts = 0; const aim = s.data.aim;
    if (arm === "blades") s.tele = { type: "arc", aim: { ...aim }, radius: radius(e) + V.bladeReach, arc: V.bladeArc };
    else if (arm === "bow") s.tele = { type: "lane", aim: { ...aim }, length: ray(w, e, aim, M.lance.reach), width: M.lance.width };
    else if (arm === "lamp") s.tele = { type: "circle", x: p.x, y: p.y, radius: V.lamp.radius, total: ANGEL_ATTACKS.votaryArms.windup };
    else s.tele = { type: "lane", aim: { ...aim }, length: ray(w, e, aim, V.noose.reach), width: V.noose.width };
  },
  trunkSweep(e, s) { s.tele = { type: "arc", aim: { ...s.data.aim }, radius: radius(e) + M.trunk.reach, arc: M.trunk.arc }; },
  tuskCharge(e, s, w) { const len = ray(w, e, s.data.aim, M.tusk.reach); s.data.len = len; s.tele = { type: "lane", aim: { ...s.data.aim }, length: len, width: M.tusk.width }; },
  islandStomp(e, s) { s.tele = { type: "ring", radius: M.stomp.radius }; },
  trunkVolley(e, s) { s.data.angle = Math.atan2(s.data.aim.y, s.data.aim.x); s.tele = { type: "angelRays", angle: s.data.angle, n: M.volley.lances, length: 4, width: .2, charging: true, fan: M.volley.spread }; },
  lanceHalo(e, s) { s.data.angle = angleTo(e, s.data.target); s.tele = { type: "angelRays", angle: s.data.angle, n: M.halo.lances, length: radius(e) + 1.1, width: .2, charging: true, halo: true }; },
};

export const ANGEL_RUN = {
  heraldLance(e, s, w) {
    if (s.phase === "windup" && s.t <= 0) { lance(e, w, s.data.angle, dmg(e, "heraldLance")); s.tele = null; toPhase(s, "recover", ANGEL_ATTACKS.heraldLance.recover); }
  },
  wingSweep(e, s, w) {
    if (s.phase === "windup" && s.t <= 0) {
      const p = playerAt(w), a = Math.atan2(s.data.aim.y, s.data.aim.x);
      if (inCone(e, p, a, radius(e) + M.sweep.reach, M.sweep.arc) && (!w.los || w.los(e, w.player))) w.hurt(e, dmg(e, "wingSweep"), { jumpable: false, source: "wingSweep" });
      s.tele = null; toPhase(s, "recover", ANGEL_ATTACKS.wingSweep.recover);
    }
  },
  kindlingRing(e, s, w) {
    if (s.phase === "windup" && s.t <= 0) { const K_ = M.kindle; ring(e, w, K_.radius, K_.grow, K_.band, dmg(e, "kindlingRing"), 0, "kindlingRing"); s.tele = null; toPhase(s, "recover", ANGEL_ATTACKS.kindlingRing.recover); }
  },
  wardenGaze(e, s, w) {
    const G = M.gaze, A = ANGEL_ATTACKS.wardenGaze, p = playerAt(w); if (!s.tele) return; // recovering
    s.data.angle = turnToward(s.data.angle, angleTo(e, p), G.turn * w.dt); s.tele.angle = s.data.angle;
    if (s.phase === "windup") { if (s.t <= 0) { toPhase(s, "active", A.active); s.tele.charging = false; } return; }
    if (s.phase === "active") {
      if (inCone(e, p, s.data.angle, G.length, G.arc) && (!w.los || w.los(e, w.player))) { w.slow?.(G.slow, G.hold); s.data.tick -= w.dt; if (s.data.tick <= 0) { s.data.tick = G.tick; w.hurt(e, dmg(e, "wardenGaze"), { jumpable: false, source: "wardenGaze", beam: true }); } }
      if (s.t <= 0) { s.tele = null; toPhase(s, "recover", A.recover); }
    }
  },
  eyeBeam(e, s, w) {
    const B = M.beam, A = ANGEL_ATTACKS.eyeBeam, p = playerAt(w); if (!s.tele) return; // recovering
    s.data.angle = turnToward(s.data.angle, angleTo(e, p), B.turn * w.dt);
    const dir = { x: Math.cos(s.data.angle), y: Math.sin(s.data.angle) }, len = ray(w, e, dir, B.reach); s.tele.angle = s.data.angle; s.tele.length = len;
    if (s.phase === "windup") { if (s.t <= 0) { toPhase(s, "active", A.active); s.tele.charging = false; } return; }
    if (s.phase === "active") {
      s.data.tick -= w.dt;
      if (s.data.tick <= 0 && seg(p, e, { x: e.x + dir.x * len, y: e.y + dir.y * len }) <= B.width) { s.data.tick = B.tick; w.hurt(e, dmg(e, "eyeBeam"), { jumpable: false, source: "eyeBeam", beam: true }); }
      if (s.t <= 0) { s.tele = null; toPhase(s, "recover", A.recover); }
    }
  },
  wheelCharge(e, s, w) {
    const C = M.charge, A = ANGEL_ATTACKS.wheelCharge, p = playerAt(w);
    if (s.phase === "windup") { if (s.t <= 0) { toPhase(s, "active", Math.max(.05, (s.data.len || 0) / C.speed)); s.tele = null; } return; }
    if (s.phase === "active") {
      const step = C.speed * w.dt, moved = w.move(e, s.data.aim.x * step, s.data.aim.y * step, { phase: false });
      if (!s.hitOnce && Math.hypot(p.x - e.x, p.y - e.y) <= radius(e) + C.hit) { s.hitOnce = true; w.hurt(e, dmg(e, "wheelCharge"), { jumpable: false, source: "wheelCharge" }); }
      if (s.t <= 0 || !moved) toPhase(s, "recover", A.recover);
    }
  },
  rimBeams(e, s, w) {
    const R = M.rim, A = ANGEL_ATTACKS.rimBeams;
    if (s.phase === "windup") { if (s.t <= 0) { toPhase(s, "active", A.active); s.tele.charging = false; } return; }
    if (s.phase === "active") {
      s.data.angle += s.data.dir * R.spin * w.dt; s.tele.angle = s.data.angle; s.data.tick -= w.dt;
      if (s.data.tick <= 0) {
        const p = playerAt(w);
        for (let i = 0; i < R.beams; i++) { const a = s.data.angle + i * TAU / R.beams, dir = { x: Math.cos(a), y: Math.sin(a) }, len = ray(w, e, dir, R.reach); if (seg(p, e, { x: e.x + dir.x * len, y: e.y + dir.y * len }) <= R.width) { s.data.tick = R.tick; w.hurt(e, dmg(e, "rimBeams"), { jumpable: false, source: "rimBeams", beam: true }); break; } }
      }
      if (s.t <= 0) { s.tele = null; toPhase(s, "recover", A.recover); }
    }
  },
  cleansingFire(e, s, w) {
    if (s.phase === "windup" && s.t <= 0) { const C = M.cleanse; for (let i = 0; i < C.rings; i++) ring(e, w, C.radius, C.grow, C.band, dmg(e, "cleansingFire"), i * C.gap, "cleansingFire"); s.tele = null; toPhase(s, "recover", ANGEL_ATTACKS.cleansingFire.recover); }
  },
  vigilGaze(e, s, w) {
    const V = M.vigil, A = ANGEL_ATTACKS.vigilGaze;
    if (s.phase === "windup") { if (s.t <= 0) { toPhase(s, "active", A.active); s.tele.charging = false; } return; }
    if (s.phase === "active") {
      const p = playerAt(w);
      if (Math.hypot(p.x - e.x, p.y - e.y) <= V.radius) { w.slow?.(V.slow, V.hold); s.data.tick -= w.dt; if (s.data.tick <= 0) { s.data.tick = V.tick; w.hurt(e, dmg(e, "vigilGaze"), { jumpable: false, source: "vigilGaze", beam: true }); } }
      if (s.t <= 0) { s.tele = null; toPhase(s, "recover", A.recover); }
    }
  },
  votaryArms(e, s, w) {
    const V = M.votary, A = ANGEL_ATTACKS.votaryArms, arm = s.data.arm, p = playerAt(w), d1 = dmg(e, "votaryArms", V.share[arm] || 1);
    if (s.phase === "windup") { if (s.t > 0) return;
      if (arm === "blades") { const a = Math.atan2(s.data.aim.y, s.data.aim.x); if (inCone(e, p, a, radius(e) + V.bladeReach, V.bladeArc)) w.hurt(e, d1, { jumpable: false, source: "votaryArms" }); s.data.cuts = 1; toPhase(s, "active", V.cut); return; }
      if (arm === "bow") lance(e, w, Math.atan2(s.data.aim.y, s.data.aim.x), d1, M.lance.speed, "votaryArms");
      else if (arm === "lamp") { if (liveOf(w, e, "hostBurst") < SKY_ANGELS.caps.bursts) w.addEffect({ kind: "hostBurst", owner: e.id, x: s.tele.x, y: s.tele.y, radius: V.lamp.radius, arming: V.lamp.arm, armTotal: V.lamp.arm, life: .35, total: .35, damage: d1, source: "votaryArms" }); }
      else { const a = s.data.aim, len = ray(w, e, a, V.noose.reach); if (seg(p, e, { x: e.x + a.x * len, y: e.y + a.y * len }) <= V.noose.width + .3) { w.hurt(e, d1, { jumpable: false, source: "votaryArms" }); w.slow?.(V.noose.slow, V.noose.hold); } }
      s.tele = null; toPhase(s, "recover", A.recover); return; }
    if (s.phase === "active" && s.t <= 0) { const a = Math.atan2(s.data.aim.y, s.data.aim.x); if (inCone(e, p, a, radius(e) + V.bladeReach, V.bladeArc)) w.hurt(e, d1, { jumpable: false, source: "votaryArms" }); s.tele = null; toPhase(s, "recover", A.recover); }
  },
  trunkSweep(e, s, w) {
    if (s.phase === "windup" && s.t <= 0) { const p = playerAt(w), a = Math.atan2(s.data.aim.y, s.data.aim.x); if (inCone(e, p, a, radius(e) + M.trunk.reach, M.trunk.arc)) w.hurt(e, dmg(e, "trunkSweep"), { jumpable: false, source: "trunkSweep" }); s.tele = null; toPhase(s, "recover", ANGEL_ATTACKS.trunkSweep.recover); }
  },
  tuskCharge(e, s, w) {
    const T = M.tusk, A = ANGEL_ATTACKS.tuskCharge, p = playerAt(w);
    if (s.phase === "windup") { if (s.t <= 0) { toPhase(s, "active", Math.max(.05, (s.data.len || 0) / T.speed)); s.tele = null; } return; }
    if (s.phase === "active") {
      const step = T.speed * w.dt, moved = w.move(e, s.data.aim.x * step, s.data.aim.y * step, { phase: false });
      if (!s.hitOnce && Math.hypot(p.x - e.x, p.y - e.y) <= radius(e) + T.hit) { s.hitOnce = true; w.hurt(e, dmg(e, "tuskCharge"), { jumpable: false, source: "tuskCharge" }); }
      if (s.t <= 0 || !moved) toPhase(s, "recover", A.recover);
    }
  },
  islandStomp(e, s, w) {
    if (s.phase === "windup" && s.t <= 0) { const S = M.stomp; for (let i = 0; i < S.rings; i++) ring(e, w, S.radius, S.grow, S.band, dmg(e, "islandStomp"), i * S.gap, "islandStomp"); w.shake?.(S.shake, S.shakeSeconds); s.tele = null; toPhase(s, "recover", ANGEL_ATTACKS.islandStomp.recover); }
  },
  trunkVolley(e, s, w) {
    if (s.phase === "windup" && s.t <= 0) { const V = M.volley, d = dmg(e, "trunkVolley"); for (let i = 0; i < V.lances; i++) lance(e, w, s.data.angle + (i - (V.lances - 1) / 2) * V.spread, d, V.speed, "trunkVolley"); s.tele = null; toPhase(s, "recover", ANGEL_ATTACKS.trunkVolley.recover); }
  },
  lanceHalo(e, s, w) {
    if (s.phase === "windup" && s.t <= 0) {
      const H = M.halo, d = dmg(e, "lanceHalo"), aim = angleTo(e, playerAt(w));
      for (let i = 0; i < H.aimed; i++) lance(e, w, aim, d, H.speed, "lanceHalo");
      for (let i = 0; i < H.lances; i++) lance(e, w, s.data.angle + (i + .5) * TAU / H.lances, d, H.speed, "lanceHalo");
      s.tele = null; toPhase(s, "recover", ANGEL_ATTACKS.lanceHalo.recover);
    }
  },
};

// The host's effects, from monster-pack.ts tickPackEffects (`p` the Wayfarer's body point). The caller counts down `life`.
export function tickAngelEffect(f, w, p) {
  if (f.kind === "angelLance") {
    const before = { x: f.x, y: f.y }; f.x += f.vx * w.dt; f.y += f.vy * w.dt;
    const blocked = w.shotBlocked ? w.shotBlocked(f.x + .5, f.y + .5) : (w.projectileOpen || w.tileOpen) ? !(w.projectileOpen || w.tileOpen)(f.x + .5, f.y + .5) : false;
    if (blocked) { f.life = 0; return; }
    if (!f.hit && seg(p, before, f) <= f.radius + .3) { f.hit = true; f.life = 0; w.hurt(w.enemies.find((q) => q.id === f.owner) || null, f.damage, { jumpable: false, source: f.source || "heraldLance" }); }
  } else if (f.kind === "hostBurst") { // the Threadwright's ember knot: it blooms where she stood (`arming` counted down by the caller first)
    if (!f.detonated) { f.detonated = true; if (Math.hypot(p.x - f.x, p.y - f.y) <= f.radius + .3) w.hurt(w.enemies.find((q) => q.id === f.owner) || null, f.damage, { jumpable: true, source: f.source || "votaryArms" }); }
  } else if (f.kind === "angelRing") {
    const total = f.total || 1, r = f.radius * Math.min(1, 1 - Math.max(0, f.life) / total); f.ring = r;
    if (!f.hit && f.damage > 0 && Math.abs(Math.hypot(p.x - f.x, p.y - f.y) - r) < f.band) { f.hit = true; w.hurt(w.enemies.find((q) => q.id === f.owner) || null, f.damage, { jumpable: true, source: f.source || "kindlingRing" }); }
  }
}
