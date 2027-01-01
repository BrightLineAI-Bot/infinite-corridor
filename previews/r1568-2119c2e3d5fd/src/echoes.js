// Creature Echoes v1 (release 99): itemization phase 2.
//
// Defeating a pack creature can leave an Echo of its signature attack. Echoes sit in notches (notchesFor(save): NOTCHES, plus NOTCH_UNLOCKS; each
// costs 1-3, Hollow Knight charm style) and trigger from things the Wayfarer already does (dodging, landing a jump,
// killing, landing a hit (ON_HIT_ECHOES, 2026-11-18), being hurt, casting, firing, facing a foe, standing still), so they add
// moves without new buttons.
// Release 263: guardians and world beasts leave their creature's Echo by chance (ECHO_DROPS); ordinary kills do not.
//
// Data lives in ECHOES; the Game calls echoEvent() at its trigger points and tickEchoes() every frame.
import { relicStatusDuration } from "./relic-armor.js?v=r1568-2119c2e3d5fd"; // the Timemaster's Garb: the Echoes' marks on foes run longer
import { QUEEN_ECHO, queenEtch } from "./machine-queen.js?v=r1568-2119c2e3d5fd"; // the Machine Queen's Echo (Tim, 2026-12-04)
import { COBRA_ECHO } from "./king-cobra.js?v=r1568-2119c2e3d5fd"; // the King Cobra's Echo (Tim, 2026-12-05)
import { SUN_ECHO } from "./sun-titan.js?v=r1568-2119c2e3d5fd"; // the Sun Titan's Echo, the Nova Lion (Tim, 2026-12-06)
import { MIMIC_ECHO } from "./mimic-eye.js?v=r1568-2119c2e3d5fd";
import { GNASH_ECHO, gnashEchoHurt } from "./gnashmane.js?v=r1568-2119c2e3d5fd"; // Gnashmane's Echo, the Bristling Mane (2026-12-29) // the Mimic Eye's Echo (Tim, 2026-12-06)
import { unharmablePerson } from "./townsfolk.js?v=r1568-2119c2e3d5fd"; // Tim (2026-11-20): no non-hostile person can be harmed
import { rng } from "./random.js?v=r1568-2119c2e3d5fd";
import { crippleStrength, crippleStacks } from "./cripple.js?v=r1568-2119c2e3d5fd"; // Shear Line's Cripple, at the Finesse bonus (BOSS_ECHO.shear)
import { latticeEchoes, toggleLatticeSlot } from "./transit-lattice.js?v=r1568-2119c2e3d5fd";
import { ENCUMBERED } from "./hit-cast-passives.js?v=r1568-2119c2e3d5fd"; // Maw's Hunger: a pull with no damage of its own (Tim, 2026-11-19)
import { BEAST_PASSIVES, BEAST_PASSIVE_TEXT, BEAST_SLAIN_KEYS } from "./beast-passives.js?v=r1568-2119c2e3d5fd"; // the lesser beasts' passives (Tim, 2026-12-12)
import { CIRCUIT_ECHO_ID, CIRCUIT_ECHO } from "./bruisers.js?v=r1568-2119c2e3d5fd"; // the Foundry Bailiffs' Echo, Closed Circuit (Tim, 2026-12-12)
import { LIMBS_ECHO_ID, LIMBS_ECHO } from "./lemurs.js?v=r1568-2119c2e3d5fd"; // the lemurs' Echo, Borrowed Limbs (2026-12-16)
import { PAYLOAD_ECHO_ID, PAYLOAD_ECHO } from "./sky-whale.js?v=r1568-2119c2e3d5fd"; // Thunderbelly's Echo, Payload Bay (Tim, 2026-12-18)
import { FOLD_ECHO_ID, FOLD_ECHO } from "./unfolder.js?v=r1568-2119c2e3d5fd"; // the Unfolder's Echo, Fold (Tim, 2026-12-26)
import { VESPER_ECHO_ID, VESPER_ECHO } from "./belfry.js?v=r1568-2119c2e3d5fd"; // the Wandering Belfry's Echo, Vesper (2026-12-27)
import { EYEWALL_ECHO_ID, EYEWALL_ECHO } from "./stormwheel.js?v=r1568-2119c2e3d5fd"; // the Stormwheel's Echo, Eyewall (2026-12-28)
import { HOUR_STONE_ECHO_ID, HOUR_STONE_ECHO } from "./gnomon.js?v=r1568-2119c2e3d5fd"; // the Gnomon's Echo, Hour Stone (2026-12-28)
import { LODESTONE_ECHO_ID, LODESTONE_ECHO } from "./lodestar-keel.js?v=r1568-2119c2e3d5fd"; // the Lodestar Keel's Echo, Lodestone (2026-12-28)
import { ERRATUM_ECHO_ID, ERRATUM_ECHO } from "./errata.js?v=r1568-2119c2e3d5fd"; // the Errata's Echo, Erratum (2026-12-28)
import { CORNER_EYE_ECHO_ID, CORNER_EYE_ECHO } from "./sidelong.js?v=r1568-2119c2e3d5fd"; // the Sidelong's Echo, Corner of the Eye (2026-12-28)
import { STARQUILL_ECHO_ID, STARQUILL_ECHO } from "./lumen-lynx.js?v=r1568-2119c2e3d5fd"; // Lumenlynx's Echo, Starquill (2026-12-29)
import { TITAN_TREAD_ECHO_ID, TITAN_TREAD_ECHO } from "./kaiju.js?v=r1568-2119c2e3d5fd"; // the Joka's Echo, Titan Tread (2026-12-29; it replaces Conduit Arc)
import { EIGHT_MINDS, EIGHT_MINDS_ECHO } from "./great-octopus.js?v=r1568-2119c2e3d5fd"; // the Aeromantle's Echo, Eight Minds (Tim, 2026-12-18)

export const ECHO_VERSION = 1;
export const NOTCHES = 3; // the notches every Wayfarer starts with; notchesFor(save) adds NOTCH_UNLOCKS on top
// Two more Echo notches (Tim, 2026-12-24: "by the time you've reached gate five, or cleared gate four, you should have two more
// Echo slots... just Echo passives you can have on your character", not the Transit Lattice's). `gate` is the Far Array's Gate tier
// reached (save.farArray.gate: it starts at 1 and climbs a tier each time one is unlocked, far-array.ts lockGatePiece), so 5 is
// "the fifth Gate reached, the fourth unlocked". The Gate never falls, so a journey already there has them on its next load.
// `notches` is how many it adds; `title`/`detail` the one-time banner (notchNotice). Lattice Echo slots still add on top.
export const NOTCH_UNLOCKS = Object.freeze([
  Object.freeze({ gate: 5, notches: 2, title: "TWO MORE ECHO NOTCHES", detail: "The fifth Gate answers: two more Echo notches open in you. Set more Echoes in Menu \u2192 Arcanum \u2192 Echoes." }),
]);
const gateReached = (save) => Math.max(1, Math.floor(Number(save?.farArray?.gate) || 1));
// The Wayfarer's own notches now: the base three and every unlock whose Gate is reached. Never below NOTCHES.
export function notchesFor(save) { const g = gateReached(save); let n = NOTCHES; for (const u of NOTCH_UNLOCKS) if (g >= u.gate) n += u.notches; return n; }
// The next unlock still ahead, or null: { gate, notches, opened, need } (Gates opened so far and needed, as vehicle-gates.ts counts them).
const ORDINAL = ["", "first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth", "ninth", "tenth"];
export function nextNotchUnlock(save) { const g = gateReached(save), u = NOTCH_UNLOCKS.find((q) => g < q.gate); return u ? { gate: u.gate, notches: u.notches, opened: g - 1, need: u.gate - 1, name: `the ${ORDINAL[u.gate] || `${u.gate}th`} Gate` } : null; }
// The banner for notches opened since the last one shown (save.echoes.notchesShown, additive; absent means the base three), once:
// it records the count it announces. A journey loaded already past the Gate sees it once too. Returns { title, detail, kind } or null.
export function notchNotice(save) {
  const st = save?.echoes; if (!st || typeof st !== "object") return null;
  const n = notchesFor(save), seen = typeof st.notchesShown === "number" && Number.isFinite(st.notchesShown) ? st.notchesShown : NOTCHES;
  if (n <= seen) return null;
  st.notchesShown = n;
  const u = [...NOTCH_UNLOCKS].reverse().find((q) => gateReached(save) >= q.gate);
  return { title: u.title, detail: `${u.detail} (${n} notches in all.)`, kind: "discovery" };
}
export const ECHO_DROP_CHANCE = 4; // percent, ordinary pack kills, first copy only (until release 263)
// Release 263 (Tim, 2026-10-21: "there should be a pretty low chance to drop them... from different guardians", then "Okay
// three percent"): Echoes come only from guardians and world beasts, as a chance (percent) at the Echo of that creature
// while you lack it. Ordinary pack kills no longer leave one.
// Release 337 (Tim, 2026-10-23: option 3, "guaranteed first kill, plus a higher chance after"): a guardian or world beast whose
// Echo you lack now always leaves it. Each Echo is owned once, so this is the first kill of each kind; there is no "after".
export const ECHO_DROPS = { guardian: 100, ordinary: 0 };
// Release 337 (Tim: "grant the Questing Beast echo"): a beast already slain whose Echo was never taken (kills from before the
// guaranteed first-kill Echo of release 263) grants it once, when the save loads. Returns the ids granted.
export function grantSlainEchoes(save) {
  if (!save?.echoes?.owned) return [];
  const rooms = ensureRoomBeastSlain(save);
  const slain = [["questingBeast", save.questingBeast?.slain], ["stalker", save.stalker?.kills], ...Object.entries(save.worldBeasts || {}).map(([id, q]) => [id, q?.slain]), ...ROOM_BEAST_IDS.map((id) => [id, rooms[id]])];
  for (const [minion, parent] of Object.entries(MINION_ECHOES)) slain.push([minion, save.worldBeasts?.[parent]?.slain]); // a minion's Echo, once its beast is slain
  // The lesser beasts' passives (beast-passives.ts): a Land Crab, Loamwake or Augerjaw slain before they were taught (save.landCrab.slain,
  // save.crocs.slain: each id carries its spawn table's key).
  for (const [id, key] of Object.entries(BEAST_SLAIN_KEYS)) { const list = id === "landCrab" ? save.landCrab?.slain : id === "hoopwarden" ? save.hoops?.slain /* the Hoopwarden (hoopwarden.ts) */ : id === "hitchcrown" ? save.hitchcrowns?.slain /* the Hitchcrown (hitchcrown.ts) */ : id === "hingePair" ? save.hingePairs?.slain /* the Hinge Pair (hinge-pair.ts) */ : id === "wallwright" ? save.wallwrights?.slain /* the Wallwright (wallwright.ts) */ : id === "kitefather" ? save.kitefathers?.slain /* the Kitefather (kitefather.ts) */ : save.crocs?.slain; slain.push([id, Array.isArray(list) && list.some((q) => typeof q === "string" && q.includes(key)) ? 1 : 0]); }
  slain.push([LIMBS_ECHO_ID, Array.isArray(save.lemurs?.paid) ? save.lemurs.paid.length : 0]); // the lemurs: a troupe paid (save.lemurs.paid) whose Echo was never set down
  slain.push([CIRCUIT_ECHO_ID, Array.isArray(save.bruisers?.paid) ? save.bruisers.paid.length : 0]); // the Foundry Bailiffs: a trio paid (save.bruisers.paid) whose Echo was never set down
  const granted = slain.filter(([id, n]) => ECHOES[id] && Number(n) > 0 && !save.echoes.owned[id]).map(([id]) => id);
  for (const id of granted) save.echoes.owned[id] = true;
  return granted;
}

// Unreleased (Tim's log: "killed a Spinosaurus, no Echo"): the Spinosaurus of a big room or come in as an interloper, and the Wild
// Stegosaurus of a big room, are tuned as the roaming beast (game.ts tuneSpinoBeast / tuneStegoRoom) but are not it: no `worldBeast`,
// not a boss, so echoDrop's ordinary 0% applied and grantSlainEchoes (save.worldBeasts) never saw them. Their kills now count as the
// beast's: echoDrop is certain (game.ts), and save.roomBeastSlain (additive at schema 14) counts them so grantSlainEchoes can give the
// Echo on load. ROOM_BEAST_KILL maps the kill ids those spawns carry (spino-rex.ts spinoRoomSpawn and the interloper, wild-stego.ts
// stegoRoomSpawn) to the beast; a journey that killed one before this release is caught up once from the lasting per-kill flag the
// Game wrote for every rewarded kill (worldFlags `drop:v1:<area>:<enemy id>`, kept in the kill ledger now). A dino duel's eaten loser is never the Wayfarer's
// (game.ts dinoEaten: noRewards), so it is never counted.
export const ROOM_BEAST_KILL = { spinoRex: /:(spino-rex|spino)$/, wildStego: /:wild-stego$/, earthApato: /:earth-apato$/, pachy: /:pachy$/ };
export const ROOM_BEAST_IDS = Object.keys(ROOM_BEAST_KILL);
const ROOM_BEAST_FIRST = ["spinoRex", "wildStego"]; // the record's first two ids, always written
const roomBeastOf = (e) => e?.spinoRoom || e?.spinoInterloper ? "spinoRex" : e?.stegoRoom ? "wildStego" : e?.apatoRoom ? "earthApato" : e?.pachyRoom || e?.pachyAmbush ? "pachy" : null;
// `catchUp` false (freshSave) leaves the scan to the first load: a fresh save's defaults are merged under every loaded one, so a mark
// set there would stand in for an old journey that never scanned.
export function ensureRoomBeastSlain(save, catchUp = true) {
  if (!save || typeof save !== "object") return {};
  const r = save.roomBeastSlain && typeof save.roomBeastSlain === "object" ? save.roomBeastSlain : {};
  const out = { ...r }; for (const id of ROOM_BEAST_IDS) { const n = Math.max(0, Math.floor(Number(r[id]) || 0)); if (n > 0 || ROOM_BEAST_FIRST.includes(id)) out[id] = n; else delete out[id]; } // a later beast's count is written once it has one
  if (catchUp && !out.caughtUp) { // once: kills from before this record existed
    out.caughtUp = 1;
    const keys = Object.keys(save.worldFlags || {}).filter((key) => key.startsWith("drop:v1:") && save.worldFlags[key]);
    for (const [area, r] of Object.entries(save.killLedger?.areas || {})) for (const kill of Array.isArray(r?.d) ? r.d : []) keys.push(`drop:v1:${area}:${kill}`); // the kill ledger (types.ts KILL_LEDGER) holds them now
    for (const key of keys) for (const id of ROOM_BEAST_IDS) if (ROOM_BEAST_KILL[id].test(key)) out[id] = Math.max(Number(out[id]) || 0, 1);
  }
  save.roomBeastSlain = out; return out;
}
// The Game's kill: true when `e` is one of those beasts and the Wayfarer's (the count goes up).
export function noteRoomBeastKill(save, e) {
  const id = roomBeastOf(e); if (!id || e.summonedBy || e.noRewards || e.kind !== id) return false;
  const r = ensureRoomBeastSlain(save); r[id] = (Number(r[id]) || 0) + 1; return true;
}

// Spinosaur's Echo (Tim, 2026-11-12). Every jump-attack slam (any weapon's plunge, the Shadow Boxing dive's slam
// included) is followed `delay` s later by one afterimage slam on the same spot, with the same radius, for `share` of the
// slam's damage (and of its Imbue Weapon spark) and `stunShare` of its stagger. The afterimage is an ordinary effect, so it
// keeps every rule the slam keeps (friendly fire, bosses and elites, poise, sanctuaries); it never lays another afterimage.
export const SPINO_ECHO = { delay: .32, share: .5, stunShare: 1 };
// Earth Resolve (the Earth Apatosaurus's Echo; Tim, 2026-11-18). Attacking while standing still (no movement input for `still` s when
// the attack starts) plants a root sigil on the ground beneath you, `radius` tiles across at first. While you stand inside it you take
// `guard` less damage and heal `lifesteal` of the damage you deal; outside it, nothing. It never hurts a foe. Each hit you land from
// inside grows it by `grow` tiles (to `maxRadius`) and adds `extend` s to its time (from `seconds`, at most `cap` s after it was planted).
// It stays where it was planted. When it ends, a new one can be planted `cooldown` ms later. Runtime only (game.earthResolve): a reload
// drops the sigil; only its cooldown clock (player.echoResolveReadyAt) resumes, as the other Echo clocks do.
export const APATO_ECHO = { still: .25, radius: 1.6, maxRadius: 4, grow: .2, seconds: 4, extend: .6, cap: 10, guard: .15, lifesteal: .08, cooldown: 4000 }; // Tim (2026-11-25): guard .25 → .15, lifesteal .1 → .08; the heal stays its own, outside the shared heal-on-hit cap
// Dome Rush (the Pachycephalosaurus's Echo; Tim, 2026-11-27, redesigned the same day: "after a dodge, if you then connect three hits,
// you transform into an earth golem"). A dodge arms it for `window` ms; landing `hits` blows inside that window (each attack counts
// once: blows landing within `perAttackMs` of the last counted one, as a swing's several foes or a tool's sub-hits do, are the same
// attack; proc damage is no blow, as it never calls landHit) turns the Wayfarer into an EARTH GOLEM for `seconds` s: drawn `scale`
// larger in rocky plates, every blow she lands deals `damage` more (straight to health, so it is no hit and starts no proc), and she
// takes `guard` less damage. A new dodge re-arms it (the count starts again). It cannot arm while the golem lasts, nor until
// `cooldown` ms after the golem ends. Its clocks (echoGolemArmUntil, echoGolemUntil, echoGolemReadyAt) are player clocks (paused
// with the game, saved as time remaining for exact resume); the count and its last blow are saved beside them (game.ts).
export const PACHY_ECHO = { window: 3000, hits: 3, perAttackMs: 200, seconds: 3, damage: .25, guard: .3, scale: 1.25, cooldown: 10000 };
// Eye of the Ankylosaurus (its Echo; Tim, 2026-12-02: "When active it periodically confuses nearby enemies... they stop attacking
// the Wayfarer, wander, and sometimes attack each other"). Every `period` s (a player clock, echoAnkyloAt, paused and resumed as the other
// Echo clocks are) the foes within `radius` tiles, the nearest `maxFoes`, are confused for `seconds` s: they stop attacking her and wander.
// Each ordinary one turns on the nearest other foe within `reach` tiles at `infight` % (hashed per foe and pulse), striking it for `share`
// of its own damage every `every` s while the confusion lasts. A world beast or a boss is confused for only `bossShare` of the time and
// never turns on the others (the Echo-system norm: big foes resist what holds ordinary ones). Its rules: ankylo-calm.ts.
export const ANKYLO_ECHO = { period: 9, seconds: 3.5, radius: 5, maxFoes: 8, infight: 35, reach: 1.4, every: .8, share: .35, bossShare: .35 };
// ---------------------------------------------------------------- Boss Echoes (2026-12-27)
// Tim (2026-12-27): "We need more dodge-burst damage echoes... that scale with magic, with might, or with finesse... more dodge bursts that
// do something else, more melee on-hit that does something else, and maybe something for casting spells or while your spells are running."
// Eight Echoes taught by bosses that taught none: each is its boss's own (the id is the boss's pack kind), so echoDrop makes it certain
// on the first kill (`certain`, and a boss is a guardian at ECHO_DROPS.guardian 100%) and `creature` names it on the Echoes screen. None
// is a world beast's (every world beast already teaches one; the Astral Worm stays bounty-only).
// - Cave-In (the Last Foreman, the Hollow Husk's heart)     a dodge ends in a shockwave where you land: MIGHT, staggering.
// - Shear Line (the Linesman, the Signal Pylons)           a dodge strings a wire along its path that snaps in quick cuts: FINESSE, Cripple.
// - Gloam Nova (the Gloomvast, a Pentagon's haunt finale)  a dodge leaves a nova where it began that bursts a beat later: FOCUS, a slow.
// - Kiln Toll (the Tollwarden, the Kiln Pass)              a dodge pays extra stamina for a great burst where you land: the weapon's hit
//                                                         and the size of the stamina pool (Finesse); the stamina-for-damage direction.
// - Holding Course (the Helm Sovereign, the Drifting Ship) while one of your spells or summons runs, a dodge echoes it: FOCUS.
// - The Tithe (the Tithe-Wagon, the Tithe Road)            melee hits lay a tithe on a foe; your next dodge collects every tithe near you.
// - Second Casting (the Mould-Keeper, the Pattern Store)   a charged release that lands is struck again by a clay copy of the blow.
// - Bound Ward (the Ligature, the White Mitre)             casting binds a brief ward (less damage taken) that bursts when it ends: FOCUS.
// The five dodge bursts and the Tithe's collection are dodge pops (game.ts DODGE_BURST): each set one is a pop source that adds to the
// shared stacking bonus, and each of their pops is grown by it (damage, and the radius to DODGE_BURST.maxRadius). Their stat power is read by game.ts dodgePopScale (bossPopFill):
// `might` the Might channel's melee bonus (game.ts scaledBonus) times Might Mastery; `finesse` the Finesse (stamina) channel's melee
// bonus; Focus ones a spell of `power` (game.ts spellPower, with the spell-damage multipliers, as Ember Wake's); the weapon's hit is
// game.artPower. Every timer is a player clock (paused and saved as time remaining, game.ts PLAYER_CLOCKS / RESUME_PLAYER_CLOCKS);
// pops still waiting (a fixed pool, BOSS_ECHO.pool) are runtime only, their times shifted by a pause, dropped by a reload as every
// effect is. The Tithe's marks live on the foe (non-enumerable, never saved), as the other on-hit Echo marks. Nothing is allocated a
// frame; nothing an Echo deals is a hit, so nothing feeds another Echo or a passive.
// Numbers: `gapMs` the least time between two of one Echo's pops (dodges can be free at the dodge-cost floor); `share` of its power.
export const BOSS_ECHO = Object.freeze({
  pool: 16, // pops waiting at once (all eight share it): a full pool refuses the newest
  // Cave-In: at the dodge's end, a shockwave round her of `share` × (`base` + the Might blow) on every foe within `radius`, staggering
  // them `stagger` s (dodgeBurst: never a boss).
  caveIn: Object.freeze({ id: "lastForeman", base: 8, share: .95, radius: 1.7, stagger: .45, gapMs: 900, rgb: "214,168,96" }),
  // Shear Line: the dodge's path (start to end, at least `minLen` tiles: a short dash reaches on along its line) is strung; from the
  // dodge's end it snaps `cuts` times, `cutMs` apart, each cut `share` × (`base` + the Finesse blow) on every foe within `width` of the
  // line, and `cripple` Cripple stacks (cripple.ts, at the Finesse bonus) on the first cut, to a foe carrying fewer than `crippleMax`
  // (the wire tops a foe up to that, never past it: Cripple's own builds stack it higher).
  shear: Object.freeze({ id: "linesman", base: 6, share: .32, cuts: 3, cutMs: 90, width: .6, minLen: 1.6, cripple: 1, crippleMax: 2, gapMs: 600, color: "#e6f2ff" }),
  // Gloam Nova: `delayMs` after the dodge, a nova where it began: `share` of a spell of `power` on every foe within `radius`, slowed to
  // `slow` of their pace for `slowMs`.
  gloam: Object.freeze({ id: "gloomvast", power: 9, share: .5, delayMs: 320, radius: 1.6, slow: .6, slowMs: 1500, gapMs: 800, rgb: "150,170,255" }),
  // Kiln Toll: a dodge that leaves at least its toll + `keep` stamina spends the toll more (`toll` + `tollPerMax` × maximum stamina: it
  // grows with the pool, Tim 2026-12-27, so a large pool still pays a real cost, kilnTollCost); at its end a burst of (`share` × the
  // weapon's hit + `perStamina` × maximum stamina) on every foe within `radius`. Less stamina than that: an ordinary dodge.
  toll: Object.freeze({ id: "tollwarden", toll: 10, tollPerMax: .08, keep: 5, share: .5, perStamina: .15, radius: 2, gapMs: 500, rgb: "255,140,60" }),
  // Holding Course: while a spell or summon of hers runs (game.ts spellRunning: the Aegis, Shadow Boxing, Orbit Volley, the Shadow
  // Clone, an aura, any of her spell's fields), a dodge echoes it at its end: `share` of a spell of `power` within `radius`.
  course: Object.freeze({ id: "helmSovereign", power: 10, share: 1.4, radius: 1.8, gapMs: 600, rgb: "255,90,120" }),
  // The Tithe: each melee hit lays a tithe on that foe (once an attack: `gapMs`), at most `max`; a foe left `lapseMs` without one loses
  // them. A dodge collects every tithe within `range` tiles (the nearest `maxFoes` foes): each foe takes `share` × the weapon's hit for
  // every tithe on it, and its tithes are spent.
  tithe: Object.freeze({ id: "titheWagon", max: 5, lapseMs: 4000, gapMs: 60, share: .25, range: 5, maxFoes: 8, color: "#ff5a6a" }),
  // Second Casting: a charged release (hit-cast-passives.ts chargedRelease: a charged punch, a weapon art, the staff's slam, a charged
  // beam, the horn...) that lands on a foe is struck again `delayMs` later by a clay copy for `share` of that blow, on that foe only;
  // once a release a foe (the last `ring` releases remembered).
  casting: Object.freeze({ id: "mouldKeeper", delayMs: 350, share: .5, ring: 8, rgb: "232,220,200" }),
  // Bound Ward: a cast binds a ward for `seconds` s (no sooner than `cooldown` ms after the last): `guard` less damage taken while it
  // holds; when it ends it bursts for `share` of a spell of `power` on every foe within `radius`.
  bind: Object.freeze({ id: "ligature", seconds: 1.5, guard: .35, cooldown: 5000, power: 8, share: .9, radius: 2, rgb: "180,230,255" }),
});
// The spells their Focus pops are worth (game.ts spellPower reads `damage`; frozen, so a pop allocates nothing).
export const BOSS_ECHO_SPELLS = Object.freeze({ gloam: Object.freeze({ damage: BOSS_ECHO.gloam.power }), course: Object.freeze({ damage: BOSS_ECHO.course.power }), bind: Object.freeze({ damage: BOSS_ECHO.bind.power }) });
// The dodge pop sources among them, by Echo id (game.ts dodgePopScale counts each set one).
export const kilnTollCost = (maxStamina) => BOSS_ECHO.toll.toll + BOSS_ECHO.toll.tollPerMax * Math.max(0, Number(maxStamina) || 0);
export const BOSS_POP_IDS = Object.freeze([BOSS_ECHO.caveIn.id, BOSS_ECHO.shear.id, BOSS_ECHO.gloam.id, BOSS_ECHO.toll.id, BOSS_ECHO.course.id, BOSS_ECHO.tithe.id]);
const pctOf = (v) => Math.round(v * 100);
export const BOSS_ECHO_ROWS = Object.freeze({
  [BOSS_ECHO.caveIn.id]: Object.freeze({ name: "Cave-In", cost: 2, trigger: "dodge", module: "caveIn", creature: "The Last Foreman", certain: true,
    text: `Your dodge comes down like a shaft giving way: where it ends, a shockwave strikes the foes round you and staggers them. It grows with Might (once every ${BOSS_ECHO.caveIn.gapMs / 1000} s; a dodge pop).` }),
  [BOSS_ECHO.shear.id]: Object.freeze({ name: "Shear Line", cost: 2, trigger: "dodge", module: "shearLine", creature: "The Linesman", certain: true,
    text: `Your dodge strings a wire along its path; as it ends the wire snaps ${BOSS_ECHO.shear.cuts} times, cutting every foe along it and Crippling them. It grows with Finesse (once every ${BOSS_ECHO.shear.gapMs / 1000} s; a dodge pop).` }),
  [BOSS_ECHO.gloam.id]: Object.freeze({ name: "Gloam Nova", cost: 2, trigger: "dodge", module: "gloamNova", creature: "The Gloomvast", certain: true,
    text: `Your dodge leaves a gloam where it began that bursts a moment later, striking the foes in it and slowing them by ${pctOf(1 - BOSS_ECHO.gloam.slow)}%. It grows with Focus and spell damage (once every ${BOSS_ECHO.gloam.gapMs / 1000} s; a dodge pop).` }),
  [BOSS_ECHO.toll.id]: Object.freeze({ name: "Kiln Toll", cost: 2, trigger: "dodge", module: "kilnToll", creature: "The Tollwarden", certain: true,
    text: `With stamina to spare, your dodge pays a toll of ${BOSS_ECHO.toll.toll} more stamina plus ${pctOf(BOSS_ECHO.toll.tollPerMax)}% of your maximum: where it ends, a kiln-hot burst of ${pctOf(BOSS_ECHO.toll.share)}% of your weapon's hit, and more the larger your stamina (a dodge pop).` }),
  [BOSS_ECHO.course.id]: Object.freeze({ name: "Holding Course", cost: 2, trigger: "dodge", module: "holdingCourse", creature: "The Helm Sovereign", certain: true,
    text: `While one of your spells or summons is running, your dodge echoes it: where the dodge ends, a burst of its power strikes the foes round you. It grows with Focus and spell damage (once every ${BOSS_ECHO.course.gapMs / 1000} s; a dodge pop).` }),
  [BOSS_ECHO.tithe.id]: Object.freeze({ name: "The Tithe", cost: 2, trigger: "hit", module: "tithe", creature: "The Tithe-Wagon", certain: true,
    text: `Your melee hits lay a tithe on a foe (up to ${BOSS_ECHO.tithe.max}; they lapse after ${BOSS_ECHO.tithe.lapseMs / 1000} s without one). Your next dodge collects: every foe within ${BOSS_ECHO.tithe.range} tiles takes ${pctOf(BOSS_ECHO.tithe.share)}% of your weapon's hit for each tithe on it.` }),
  [BOSS_ECHO.casting.id]: Object.freeze({ name: "Second Casting", cost: 2, trigger: "hit", module: "secondCasting", creature: "The Mould-Keeper", certain: true,
    text: `A charged release that lands (a charged punch, a weapon art, a staff slam, a charged shot) is struck again ${BOSS_ECHO.casting.delayMs / 1000} s later by a clay copy of the blow, for ${pctOf(BOSS_ECHO.casting.share)}% of it.` }),
  [BOSS_ECHO.bind.id]: Object.freeze({ name: "Bound Ward", cost: 1, trigger: "spell", module: "boundWard", creature: "The Ligature", certain: true,
    text: `Casting binds a ward round you for ${BOSS_ECHO.bind.seconds} s: ${pctOf(BOSS_ECHO.bind.guard)}% less damage taken. When it ends it bursts, striking the foes round you; it grows with Focus (once every ${BOSS_ECHO.bind.cooldown / 1000} s).` }),
});
export const ECHOES = {
  thunderhorn: { name: "Thunderhorn's Charge", cost: 2, trigger: "dodge", module: "ramCharge", text: "Your dodge becomes a charge: foes you pass through are trampled and staggered." },
  riftLynx: { name: "Lynx Pounce", cost: 2, trigger: "dodge", module: "blinkStrike", text: "Your first strike within 1.2 s of a dodge deals +60%." },
  pallidCrawler: { name: "Pallid Skitter", cost: 1, trigger: "dodge", module: "leapSlam", text: "Dodging costs a third less stamina." },
  veilSpinner: { name: "Spinner's Web", cost: 1, trigger: "dodge", module: "webSpit", text: "Dodging leaves a web that slows foes by half for 3 s." },
  strataEel: { name: "Eel's Phase", cost: 2, trigger: "dodge", module: "phaseCharge", text: "Your dodge stays untouchable 0.25 s longer." },
  sunderjaw: { name: "Sunderjaw's Rupture", cost: 2, trigger: "land", module: "groundRupture", text: "Landing a jump ruptures the ground around you." },
  gnawingMaw: { name: "Maw's Hunger", cost: 2, trigger: "kill", module: "devourPull", text: "Kills drag nearby foes toward the body." },
  amalgam: { name: "Flesh Bloom", cost: 1, trigger: "kill", module: "fleshBloom", text: "Kills leave living flesh that slows foes for 4 s." },
  cinderSeraph: { name: "Seraph's Firefall", cost: 2, trigger: "kill", module: "firefall", text: "Kills rain embers that set up to three nearby foes burning." },
  hangedChoir: { name: "Choir's Lament", cost: 2, trigger: "hurt", module: "sigilScatter", text: "Being hurt rings out sigils that strike foes around you." },
  mirrorShade: { name: "Mirror Swap", cost: 3, trigger: "hurt", module: "mirrorSwap", text: "Being hurt swaps your place with the nearest foe (once every 4 s)." },
  lumenWraith: { name: "Wraith Lantern", cost: 2, trigger: "spell", module: "sweepBeam", text: "Casting also fires a lantern beam in your facing direction." },
  siegeBeetle: { name: "Beetle Mortar", cost: 2, trigger: "shot", module: "mortarVolley", text: "Every third tool shot also lobs a mortar where it is headed." },
  weepingSaint: { name: "Saint's Regard", cost: 3, trigger: "face", module: "stillnessCurse", text: "Foes you face within 5 tiles move 40% slower." },
  listener: { name: "Listener's Answer", cost: 3, trigger: "hurt", module: "mirrorSwap", text: "Being hurt answers back: the nearest foe within 3 tiles takes the blow too." },
  questingBeast: { name: "Beast's Spines", cost: 3, trigger: "kill", module: "spikeVolley", text: "Kills fling spines into up to two nearby foes." },
  morphingBlob: { name: "Blob's Spatter", cost: 2, trigger: "hurt", module: "blobGasCloud", text: "Being hurt spatters ooze around you that slows foes by 40% for 3 s." },
  // On-hit rework (Tim, 2026-11-18): ON_HIT_ECHOES.mend.
  bloblet: { name: "Bloblet Mend", cost: 1, trigger: "hit", module: "blobBloblets", text: "Each hit you land mends 1% of your maximum health, at most 3 times a second." },
  tremorWorm: { name: "Worm's Upheaval", cost: 3, trigger: "dodge", module: "wormRise", text: "Each dodge heaves the ground under a foe within 5 tiles (the nearest one not already marked); each puddle bursts a moment later, one after another." },
  // On-hit rework (Tim, 2026-11-18): ON_HIT_ECHOES.ember.
  wormTentacle: { name: "Tentacle Ember", cost: 1, trigger: "hit", module: "wormTentacles", text: "Each hit you land lays an ember on that foe; the third bursts, striking it and foes within 1.5 tiles for 40% of that hit (×1.75 against burning foes). Embers fade after 3 s without a hit." },
  mountainTurtle: { name: "Turtle's Ward", cost: 3, trigger: "hurt", module: "turtleShield", text: "Being hurt grows ice over you: no blow lands for a second (once every 8 s)." },
  nanobotKnight: { name: "Nanite Seekers", cost: 3, trigger: "kill", module: "knightOrbs", text: "Kills loose nanite seekers into up to two foes within 5 tiles." },
  lightningGiant: { name: "Giant's Arc", cost: 3, trigger: "kill", module: "giantArcs", text: "Kills arc lightning into up to three foes within 5 tiles." },
  briarStag: { name: "Bramble Wake", cost: 2, trigger: "dodge", module: "stagCharge", text: "Each dodge bursts roots under the nearest foe within 3 tiles (a dodge pop, grown by every dodge-pop bonus) and leaves a bramble thicket where you stood (3 at most) that slows foes by 50%; when a thicket withers its roots snare the nearest foe within 2.6 tiles for 1.2 s." }, // release 705; 2026-12-27 a dodge pop
  ashenMoth: { name: "Moth's Ember", cost: 2, trigger: "kill", module: "mothSwarm", text: "Kills loose a burning moth that sets the nearest foe within 5 tiles alight." }, // release 706
  crimsonTyrant: { name: "Tyrant's Heart", cost: 3, trigger: "kill", module: "dragonFlameWave", text: "Kills burst into flame, burning foes within 2.5 tiles." }, // release 709
  doomChaser: { name: "Chaser's Dark", cost: 3, trigger: "kill", module: "doomOrbs", text: "Kills loose a hunting dark that bursts on the nearest foe within 6 tiles." }, // release 710
  psychicCrystal: { name: "Mind Ward", cost: 2, trigger: "hurt", module: "psyPush", text: "Being hurt throws foes within 3 tiles back from you." },
  voidWalker: { name: "Rift Upheaval", cost: 2, trigger: "dodge", module: "voidSpikes", text: "Dodging marks the nearest foe within 5 tiles with a void spike; it erupts after half a second (once every 2 s) and the rift stays open 2 s, striking again as it pulses (up to 4 open at once)." },
  earthGolem: { name: "Golem's Landfall", cost: 2, trigger: "land", module: "golemPunch", text: "Landing a jump staggers foes within 2.5 tiles for 0.6 s." }, // Canyon craters
  crystalCrab: { name: "Geode Shell", cost: 1, trigger: "hurt", module: "clawSweep", text: "Being hurt cracks your shell into shards that strike foes within 1.5 tiles." },
  // Release 699 (Tim, 2026-11-02: "an echo for the stalker for killing him... a mist form... when you're dashed, you turn into
  // mist... it hurts enemies or... chunks their health similar to the way his mist form does... reduces their overall health"):
  // not a pack creature, so `creature` names it for the Echoes screen. Taken on the first Stalker kill (game.ts), or on load for
  // a Wayfarer who has killed it already (grantSlainEchoes).
  stalker: { name: "Stalker's Mist", cost: 3, trigger: "dodge", module: "mistForm", creature: "The Stalker", text: "Your dodge turns you to mist: each foe you pass through loses a share of its maximum health for good (never more than a third of it)." },
  graveLantern: { name: "Lantern Stillness", cost: 1, trigger: "still", module: "stillnessCurse", text: "Standing still for a second mends 2 health each second." },
  // The Wild Stegosaurus (Tim, 2026-11-12: "The stego's Echo lets you wall cling... jump onto a wall... and hold on to it. If you
  // don't move, you just stay there. Press jump again... you jump off it, and you can do another jump off the next wall"). Taken on
  // the first kill like every world beast's. Its rules and numbers are WALL_CLING; game.ts carries them out (wallCling*).
  wildStego: { name: "Stegosaur's Grip", cost: 2, trigger: "jump", module: "wallCling", text: "Jump into a wall, cliff or rock and you hold on at the height you reached, as long as you like. Jump again to kick off it and catch a wall again: two holds before your feet touch the ground, up to 3 levels." },
  // The Spinosaurus (Tim, 2026-11-12: "the Spinosaurus's Echo increases your jump attacks. When you do the jump-attack slam,
  // it adds an echo to the hit: a secondary, afterimage-like slam that does less damage"). SPINO_ECHO above; game.ts
  // plungeLand lays the afterimage. Taken as every world beast's is: certain on the first kill (takeFirstSpoils, echoDrop),
  // or on load for a Wayfarer who has slain it already (grantSlainEchoes reads save.worldBeasts).
  // The Earth Apatosaurus (APATO_ECHO above; game.ts earthResolve*). Taken as every world beast's is: certain on the first kill, or on load.
  earthApato: { name: "Earth Resolve", cost: 2, trigger: "still", module: "apatoSeeds",
    text: `Attack while standing still and a root sigil grows under you. Standing inside it you take ${Math.round(APATO_ECHO.guard * 100)}% less damage and heal ${Math.round(APATO_ECHO.lifesteal * 100)}% of the damage you deal; each hit you land from inside grows it and makes it last longer (at most ${APATO_ECHO.cap} s). It stays where it grew, and returns ${APATO_ECHO.cooldown / 1000} s after it fades.` },
  pachy: { name: "Dome Rush", cost: 2, trigger: "dodge", module: "pachyDomeRam",
    text: `After a dodge, land ${PACHY_ECHO.hits} blows within ${PACHY_ECHO.window / 1000} s and you become an Earth Golem for ${PACHY_ECHO.seconds} s: +${Math.round(PACHY_ECHO.damage * 100)}% damage dealt and ${Math.round(PACHY_ECHO.guard * 100)}% less damage taken (then a ${PACHY_ECHO.cooldown / 1000} s rest).` },
  spinoRex: { name: "Spinosaur's Echo", cost: 2, trigger: "plunge", module: "spinoLeapSlam",
    text: `Your jump-attack slams echo: an afterimage of you slams the same ground ${SPINO_ECHO.delay} s later for ${Math.round(SPINO_ECHO.share * 100)}% of the damage.` },
  // The Ancient Ankylosaurus (Tim, 2026-12-02): ANKYLO_ECHO above; game.ts ankyloEyes carries it out (ankylo-calm.ts ankyloPulse,
  // tickAnkyloDaze). Taken as every world beast's is: certain on the first kill, or on load for a Wayfarer who has slain it already.
  ankylo: { name: "Eye of the Ankylosaurus", cost: 2, trigger: "pulse", module: "ankyloWhirl",
    text: `Every ${ANKYLO_ECHO.period} s your old gaze confuses the foes within ${ANKYLO_ECHO.radius} tiles for ${ANKYLO_ECHO.seconds} s: they stop attacking you and wander, and some turn on each other. World beasts and bosses shake it off sooner.` },
  // The Machine Queen (Tim, 2026-12-04): QUEEN_ECHO (machine-queen.ts); echoEvent "hit" etches the mark, hit-cast-passives.ts vulnScale
  // reads it. Taken as every world beast's is: certain on the first kill, or on load for a Wayfarer who has slain her already.
  machineQueen: { name: "The Queen's Etching", cost: 2, trigger: "hit", module: "queenClaw",
    text: `Your hits etch a corroding mark into a foe: +${Math.round(QUEEN_ECHO.taken * 100)}% damage taken per mark, up to ${QUEEN_ECHO.max} marks, for ${QUEEN_ECHO.seconds} s after your last hit (bosses and world beasts: half).` },
  // The King Cobra (Tim, 2026-12-05): COBRA_ECHO (king-cobra.ts); king-cobra-hooks.ts cobraEchoGuard gives the blow back and lays the
  // husk, cobraEchoTick lets it freeze the foes that touch it. Taken as every world beast's is: certain on the first kill, or on load.
  kingCobra: { name: "Shed Husk", cost: 2, trigger: "hurt", module: "cobraRecoil",
    text: `When you are hurt, ${COBRA_ECHO.chance}% of the time (at most once every ${COBRA_ECHO.cooldown} s) you take nothing: a husk of your skin falls away instead. It lies ${COBRA_ECHO.life} s (at most ${COBRA_ECHO.max} at once), and foes that touch it freeze (bosses and world beasts only after several touches).` },
  // The Sun Titan (Tim, 2026-12-06): the Nova Lion, a persistent flamethrower. SUN_ECHO (sun-titan.ts); sun-titan-hooks.ts sunEchoTick pours
  // it. Taken as every world beast's is: certain on the first kill, or on load for a Wayfarer who has slain it already.
  sunTitan: { name: "Nova Lion", cost: 2, trigger: "move", module: "sunBreath",
    text: `While you move, now and then (${SUN_ECHO.chance}% each second of moving, at most once every ${SUN_ECHO.cooldown} s) a lion's flame pours from you for ${SUN_ECHO.seconds} s. It turns after the nearest foe within ${SUN_ECHO.range} tiles, scorching everything in its cone and setting it burning.` },
  // The Mimic Eye (Tim, 2026-12-06): MIMIC_ECHO (mimic-eye.ts); mimic-eye-hooks.ts mimicEchoTool fires the other preset's tool after a
  // tool use is accepted. Taken as every world beast's is: certain on the first kill, or on load.
  // Gnashmane (Tim, 2026-12-29): the Bristling Mane. GNASH_ECHO (gnashmane.ts); echoEvent "hurt" calls gnashEchoHurt. Taken as every
  // world beast's is: certain on the first kill, or on load for a Wayfarer who has slain it already.
  gnashmane: { name: "Bristling Mane", cost: 2, trigger: "hurt", module: "gnashShake",
    text: `When you are hurt, ${GNASH_ECHO.chance}% of the time (at most once every ${GNASH_ECHO.cooldown} s) quills burst from you into the ${GNASH_ECHO.maxFoes} nearest foes within ${GNASH_ECHO.range} tiles.` },
  mimicEye: { name: "Mimicry", cost: 2, trigger: "tool", module: "mimicTool",
    text: `When you use your tool, ${MIMIC_ECHO.chance}% of the time (at most once every ${MIMIC_ECHO.cooldown} s) the tool of your other preset fires too, at ${Math.round(MIMIC_ECHO.share * 100)}% of its damage. With no other tool held there, nothing fires.` },
};
// The lesser world beasts' passives (Tim, 2026-12-12; beast-passives.ts): Electroshock, Mire Walk and Auger Leap, each its beast's Echo,
// certain on the first kill (beast-passive-run.ts grantBeastPassive) or on load for a beast slain before (grantSlainEchoes).
// The Foundry Bailiffs (Tim, 2026-12-12; bruisers.ts CLOSED_CIRCUIT, bruiser-echo.ts): an on-hit Echo, melee hits only; given when the last of a
// trio falls (bruiser-hooks.ts bruiserSlain), or on load for a trio paid before (grantSlainEchoes).
ECHOES[CIRCUIT_ECHO_ID] = { ...CIRCUIT_ECHO };
// The lemurs (2026-12-16; lemurs.ts BORROWED_LIMBS, lemur-echo.ts): an on-hit Echo, melee hits only; given when the last of a troupe falls
// (lemur-hooks.ts lemurSlain), or on load for a troupe paid before (grantSlainEchoes). Its id is the pack kind's own (one Echo a pack creature).
ECHOES[LIMBS_ECHO_ID] = { ...LIMBS_ECHO };
// Thunderbelly (Tim, 2026-12-18; sky-whale.ts PAYLOAD_BAY, sky-whale-echo.ts): a hybrid's on-hit Echo. Its id is the whale's own world-beast
// id, so it is certain on its first fall (echoDrop: a world beast) and caught up on load for a whale slain before (grantSlainEchoes reads
// save.worldBeasts). Spells load the weapon; weapon and tool hits hurry the spells.
ECHOES[PAYLOAD_ECHO_ID] = { ...PAYLOAD_ECHO };
// The Unfolder (Tim, 2026-12-26; unfolder.ts FOLD, unfolder-hooks.ts unfolderRiftStep): each Rift Step leaves a stone face that stamps
// down. Its id is the Unfolder's world-beast id, so it is certain on its first fall (echoDrop) and caught up on load (grantSlainEchoes).
ECHOES[FOLD_ECHO_ID] = { ...FOLD_ECHO };
// The Wandering Belfry (2026-12-27; belfry.ts VESPER, belfry-hooks.ts belfryDodge): every 4th dodge rings a bell at her feet. Its id is the
// Belfry's world-beast id, so it is certain on its first fall (echoDrop) and caught up on load (grantSlainEchoes).
ECHOES[VESPER_ECHO_ID] = { ...VESPER_ECHO };
// The Gnomon (2026-12-28; gnomon.ts HOUR_STONE, gnomon-hooks.ts gnomonTick and gnomonBoost): a 12 s clock; her damage climbs 2% a
// second to 24%, then falls to nothing and climbs again. A passive with no trigger of its own. Its id is the Gnomon's world-beast id, so it is certain on its
// first fall (echoDrop) and caught up on load (grantSlainEchoes).
ECHOES[HOUR_STONE_ECHO_ID] = { ...HOUR_STONE_ECHO };
// The Lodestar Keel (2026-12-28; lodestar-keel.ts LODESTONE, lodestar-keel-hooks.ts keelLandHit): every 5th hit that lands pulls the foes
// round the one struck toward it. Its id is the Keel's world-beast id, so it is certain on its first fall (echoDrop) and caught up on load
// (grantSlainEchoes).
ECHOES[LODESTONE_ECHO_ID] = { ...LODESTONE_ECHO };
// The Errata (2026-12-28; errata.ts ERRATUM, errata-hooks.ts errataRewrite): once every 20 s a blow that would fell her is rewritten into
// 1 health and a push. Its id is the Errata's world-beast id, so it is certain on its first fall (echoDrop) and caught up on load.
ECHOES[ERRATUM_ECHO_ID] = { ...ERRATUM_ECHO };
// The Stormwheel (2026-12-28; stormwheel.ts EYEWALL, stormwheel-hooks.ts stormwheelDodge and stormwheelWard): after a dodge, a calm ring
// for 2 s halves the ranged blows that reach her. Its id is the Stormwheel's world-beast id, so it is certain on its first fall (echoDrop)
// and caught up on load (grantSlainEchoes).
ECHOES[EYEWALL_ECHO_ID] = { ...EYEWALL_ECHO };
// The Sidelong (2026-12-28; sidelong.ts CORNER_EYE, sidelong-hooks.ts cornerEyeTick, sidelong-render.ts drawSidelongView): foes behind
// her are marked at the view's edge, and her first blow on an unaware foe deals 25% more. A passive with no trigger of its own. Its id is
// the Sidelong's world-beast id, so it is certain on its first fall (echoDrop) and caught up on load (grantSlainEchoes).
ECHOES[CORNER_EYE_ECHO_ID] = { ...CORNER_EYE_ECHO };
// Lumenlynx (2026-12-29; lumen-lynx.ts STARQUILL, lumen-lynx-hooks.ts lynxDodge): every 3rd dodge looses quills of light that converge
// on the nearest foe. Its id is Lumenlynx's world-beast id, so it is certain on its first fall (echoDrop)
// and caught up on load (grantSlainEchoes).
ECHOES[STARQUILL_ECHO_ID] = { ...STARQUILL_ECHO };
// The Joka (Tim, 2026-12-29; kaiju.ts TITAN_TREAD, kaiju-hooks.ts titanTreadTick, kaiju-render.ts drawTitanTread): Titan Tread, which
// replaces Conduit Arc under the same id (an owned or set copy carries over): while she walks, each step-beat sends a tremor through the
// foes round her, harder with each tremor in a row until a dodge resets it. Its id is the Joka's world-beast id, so it is certain on its
// first fall (echoDrop) and caught up on load (grantSlainEchoes).
ECHOES[TITAN_TREAD_ECHO_ID] = { ...TITAN_TREAD_ECHO };
// The Aeromantle (Tim, 2026-12-18; great-octopus.ts EIGHT_MINDS): a passive Echo with no trigger of its own: while set, items.ts
// scalingRanks reads it (eightMindsRanks). Its id is the world beast's (and the pack kind's), so it is taken as every world beast's is:
// certain on the first fall (`certain`, echoDrop; a hatch-born one too), or on load for an octopus slain before (grantSlainEchoes).
ECHOES[EIGHT_MINDS.id] = { ...EIGHT_MINDS_ECHO };
for (const [id, P] of Object.entries(BEAST_PASSIVES)) ECHOES[id] = { name: P.name, cost: P.cost, trigger: P.trigger, module: P.key, creature: P.creature, passive: true, text: BEAST_PASSIVE_TEXT[id] };
// Stegosaur's Grip, the wall cling (game.ts wallCling*). A jump pushed into a vertical surface (a solid tile, a house's wall, or
// ground 2 or more levels above the jump) holds there; the stick held into the wall, or let go, keeps the hold (no time limit, as
// Tim asked); pushed off the wall, a dodge, a blow that moves the Wayfarer, or the wall going lets go (a fall from that height).
// Jump while holding kicks off it, away from the wall, as a new jump from the hold's height. Never with the drone out or the
// robot on (their own Jump wins), mounted, swimming, aboard, gliding, inside a house, on a Pentagon's roof or within it, or on a
// Great Castle's or sealed tower's tiles (vehicle-gates.ts DRONE_FIZZLE): the Corridor's rules are different there.
// Two holds in one airtime (Tim, 2026-11-13: "you get at most two wall clings before you touch the ground, and your feet have to
// touch the ground before it resets"): `maxHolds`; a hold, a kick or a glide never resets the count, only standing on ground.
// The kick pops the Wayfarer a little off the wall (`kick.firm` ms) so the stick, held into the wall, brings them back to it.
// The Pentagon's outer walls (Tim, 2026-11-13: cling to its outside walls, up to a balcony; never its roof): `pentagon`.
export const WALL_CLING = {
  // Any vertical face (Tim, 2026-12-28: "Stegosaur's Grip and the Strider Rig... not letting me climb the tree"; then "Stegosaur's Grip
  // should basically work on any vertical surface"): ramps (`slope`) were never a face, and every tile of a great tree is one, so
  // nothing of a tree (nor a ramp rising like a wall) could be held. With `rampFaces` a ramp two levels or more over her is a face like
  // any ground (game.ts clingSurface), in every area and either way through a grove. The deliberate bans stay (clingBarred: a Great
  // Castle, a sealed tower, a Pentagon but its outer faces; no hold inside a house; the Pentagon's cap).
  rampFaces: true,
  // `withDrone`: the drone up beside her does not stop a hold (game.ts wallClingReady); a drone lift in flight never takes one.
  withDrone: true,
  // The stick (or a kick) pushed at least this much on its main axis takes hold.
  push: .5,
  // And the main axis at least this share of the push: a run along a wall never grabs it.
  aim: .7,
  // How far past the collision box the wall is felt (tiles): more than a frame's step at a kick's pace (moveAxis stops short of it).
  reach: .25,
  // A hold is this many levels over the height its jump left from: a jump's top (an ordinary jump climbs one level).
  rise: 1,
  // A chain of holds climbs at most this many levels over the ground it began from (the drone lifts 5: DRONE_LIFT.max).
  maxRise: 3,
  // Holding, the stick pointed less than this share into the wall (and pushed at all) lets go.
  letGo: .5,
  // A stick under this is not pushed at all.
  dead: .15,
  // Ms the jump's clock is kept ahead of now each frame of a hold (it never ends while holding).
  hold: 140,
  // Holds in one airtime: a third push into a wall before the feet touch ground does nothing (the jump goes on as any jump).
  maxHolds: 2,
  // A wall jump: ms it goes straight off the wall before the stick steers, and its pace (times a walk: a dodge's). With the stick
  // let go it flies on at that pace (across to a facing wall); held into the wall it comes back to it well before the jump's top
  // (out about .38 tiles at a dodge's pace, back at a walk's: in contact again about 240 ms into a 520 ms jump).
  kick: { firm: 80, push: 2 },
  // The Pentagon (Tim, 2026-11-13). `grip`: the parts (tile.pentagon) a hold takes: its outer faces (the roof's edge, or an old
  // Pentagon's outer wall) and a balcony's side; never the parapet. `stand`: the parts the Wayfarer may stand on to take one (the
  // land, or these); never from the roof. `below`: within `near` tiles of any Pentagon tile, a hold is never higher than the
  // roof's level (pentagon.ts PENTAGON.roof.elev) less this, so the jump off it (one level up at most) lands no higher than
  // roof - 2: never the roof, nor a balcony one level under it (one jump from the roof). `near`: more than a wall jump carries in
  // one jump (kick.push × a walk, 4.8 tiles a second, × JUMP.base .52 s: 2.5 tiles).
  pentagon: { grip: ["outer", "balcony"], stand: ["balcony", "stair"], below: 3, near: 4 },
};
// Triceratops Chop (Tim, 2026-11-27; it replaces Triceratops Cunning of 2026-11-18, under the same id so owned and set copies carry
// over). The Triceratops stays `noEcho` in MONSTER_PACK: only a Bad (hostile) one leaves this, certain on the first such kill (`from`
// and `certain`, read by echoDrop). Good and Silly Goose ones, ridden mounts and catches never do. Its rules: TRICERATOPS_CHOP.
ECHOES.triceratops = { name: "Triceratops Chop", cost: 2, trigger: "swing", module: "ramCharge", creature: "Triceratops", from: { triceratopsDisposition: "bad" }, certain: true,
  taken: "Defeat a hostile Triceratops to take it.", text: "Every third melee attack (a swing or a punch), two pale horn spikes form in the air beside your target and chop down onto it, one from each side, each for half of that blow's damage." };
// The Boss Echoes (BOSS_ECHO above): each its boss's own.
for (const [id, row] of Object.entries(BOSS_ECHO_ROWS)) ECHOES[id] = { ...row };
export const ECHO_IDS = Object.keys(ECHOES).filter((id) => !ECHOES[id].pending);
// The afterimage of a plunge slam (game.ts plungeLand), or null for anything that is not a Wayfarer's slam: an afterimage
// never lays another. `id` is the new effect's id; `aim` the facing it slams toward (the Close View afterimage's yaw).
export function plungeAfterimage(slam, id, aim) {
  if (!slam || slam.kind !== "plunge-slam" || slam.afterimage || slam.hostile) return null;
  const S = SPINO_ECHO, a = aim && Number.isFinite(aim.x) && Number.isFinite(aim.y) ? aim : { x: 1, y: 0 };
  return { ...slam, id, kind: "plunge-afterimage", afterimage: true, hits: {}, pulseIndex: 0, untilPulse: 0, delay: S.delay, delayMax: S.delay, lifeMax: slam.life,
    damage: Math.max(1, Math.round(slam.damage * S.share)), imbue: (slam.imbue || 0) * S.share, stun: (slam.stun || 0) * S.stunShare, aimX: a.x, aimY: a.y };
}

// ---------------------------------------------------------------- save state
export function ensureEchoState(save) {
  const e = save.echoes && typeof save.echoes === "object" ? save.echoes : {};
  const owned = Object.fromEntries(Object.entries(e.owned || {}).filter(([id, v]) => ECHOES[id] && v));
  let equipped = (Array.isArray(e.equipped) ? e.equipped : []).filter((id, i, a) => owned[id] && a.indexOf(id) === i);
  const cap = notchesFor(save); // the Gate's notches count: an old journey's set Echoes are measured against all it has
  while (notchesUsed(equipped) > cap) equipped = equipped.slice(0, -1);
  save.echoes = { ...e, version: ECHO_VERSION, owned, equipped }; // release 736 (review S7): fields a newer release added are kept
  if (e.notchesShown !== undefined) { const v = typeof e.notchesShown === "number" ? Math.floor(e.notchesShown) : NaN; if (Number.isFinite(v) && v >= NOTCHES) save.echoes.notchesShown = v; else delete save.echoes.notchesShown; }
  return save;
}
export const notchesUsed = (equipped) => equipped.reduce((n, id) => n + (ECHOES[id]?.cost || 0), 0);
// Release 363: Echoes set in the Transit Lattice work too, beyond the notches.
export const activeEchoes = (save) => { const eq = save?.echoes?.equipped || [], more = latticeEchoes(save).filter((id) => save.echoes?.owned?.[id] && !eq.includes(id)); return more.length ? [...eq, ...more] : eq; };
export const hasEcho = (save, id) => activeEchoes(save).includes(id);
export function toggleLatticeEcho(save, id) {
  return toggleLatticeSlot(save, "echo", id, ECHOES[id]?.name || id, () => !ECHOES[id] ? "Unknown Echo." : !save.echoes?.owned?.[id] ? "You have not taken that Echo yet." : save.echoes.equipped.includes(id) ? `${ECHOES[id].name} is already set in your notches.` : "");
}
export function toggleEcho(save, id) {
  const st = save.echoes;
  if (!st.owned[id]) return { ok: false, message: "You have not taken that Echo yet." };
  if (st.equipped.includes(id)) { st.equipped = st.equipped.filter((q) => q !== id); return { ok: true, message: `${ECHOES[id].name} set aside.` }; }
  const cap = notchesFor(save);
  if (notchesUsed(st.equipped) + ECHOES[id].cost > cap) return { ok: false, message: `Not enough notches: ${ECHOES[id].name} needs ${ECHOES[id].cost}, ${Math.max(0, cap - notchesUsed(st.equipped))} free.` };
  st.equipped.push(id);
  return { ok: true, message: `${ECHOES[id].name} resonates in you.` };
}
// Returns the Echo id when one is gained.
// Release 263 fix: live pack combatants carry `packKind: true` (a flag), not their id, so every real drop used to miss;
// the creature is now read from `kind` when the flag is a boolean.
export const echoKindOf = (enemy) => typeof enemy?.packKind === "string" ? enemy.packKind : enemy?.packKind ? enemy.kind : null;
// Tim (2026-11-18: "the echoes for the bloblets and the tentacles for the tremor worm are broken, they're not showing up after
// I've killed them"): a bloblet or a worm tentacle is a minion (summonedBy its beast, and never a guardian), so the summoned-kill
// rule and the ordinary 0% (release 263) left their Echoes unreachable. A minion Echo is now certain on its first kill, like a
// guardian's (release 337), and a Wayfarer who has slain the parent beast is granted it once on load (grantSlainEchoes).
export const MINION_ECHOES = { bloblet: "morphingBlob", wormTentacle: "tremorWorm" };
export function echoDrop(save, enemy, guardian, n, certain = false) {
  const id = echoKindOf(enemy), minion = !!id && Object.hasOwn(MINION_ECHOES, id);
  if (!id || !ECHOES[id] || save.echoes.owned[id] || (enemy.summonedBy && !minion) || enemy.noRewards || enemy.caught) return null;
  const from = ECHOES[id].from; // only a creature of this nature leaves it (the Triceratops: a Bad one)
  if (from && Object.keys(from).some((k) => enemy[k] !== from[k])) return null;
  if (minion || ECHOES[id].certain) certain = true;
  // A mixed roll: the raw FNV hash modulo 100 runs well under the stated chance when only the counter changes.
  if (!certain && rng(`${save.seed}:echo-drop:v${ECHO_VERSION}:${enemy.id}:${n}`)() * 100 >= (guardian ? ECHO_DROPS.guardian : ECHO_DROPS.ordinary)) return null;
  save.echoes.owned[id] = true;
  return id;
}

// Proposed Void Walker Echo tuning: a small signature spike, not the terrain-erasing Supernova.
// Tim, 2026-12-27 ("cut the cooldown in half... boost the damage... it shouldn't be crazy"): every 2 s, not 4; three times the
// eruption (1.1 → 3.3 of the Echo base), still grown by the shared dodge-pop bonus as before. Then "it needs to be large enough
// that it can do some group damage": the rift opens 2.4 tiles wide, not 1 (× the pop radius scale, never past DODGE_BURST.maxRadius).
// Then ("bring the damage down a little... let it linger on the ground for 2 seconds... up to 4 of them on the ground"): the
// eruption is `damage` (2.2), and the rift it opens stays `linger` ms, pulsing `pulses` times (the last as it closes) for `pulse`
// each; at most `maxRifts` open at once (a fifth closes the oldest). All of it × the shared dodge-pop bonus.
export const VOID_ECHO = { cooldown: 2000, delay: 500, radius: 2.4, range: 5, damage: 2.2, linger: 2000, pulses: 4, pulse: .25, maxRifts: 4 };

// ---------------------------------------------------------------- effects
export const echoDamage = (save) => 6 + Math.round(1.5 * (save.level || 1)); // exported for the Nova Lion (sun-titan-hooks.ts)
function nearest(game, x, y, radius, skip = null) {
  return game.enemies.filter((e) => !e.dead && !e.untargetable && !unharmablePerson(e) && e !== skip && Math.hypot(e.x + .5 - x, e.y + .45 - y) <= radius).sort((a, b) => Math.hypot(a.x + .5 - x, a.y + .45 - y) - Math.hypot(b.x + .5 - x, b.y + .45 - y));
}
const centre = (q) => ({ x: q.x + .5, y: q.y + .45 });
// Release 699: Stalker's Mist. While the dodge lasts the Wayfarer is mist; each foe within `reach` it passes through (once a
// dodge) loses `share` of the maximum health it had before any mist, as maximum health and as health, until `cap` of it is gone.
// The health part is a blow (it can kill, and counts as yours); the maximum part stays, so a boss cannot heal it back.
export const STALKER_MIST = { reach: 1, share: .06, cap: 1 / 3, linger: 120 };
export function mistRot(e, world) {
  const M = STALKER_MIST, base = (e.mistBase ||= e.maxHp || e.hp || 1), left = Math.max(0, (e.maxHp || base) - Math.ceil(base * (1 - M.cap))), cut = Math.min(left, Math.max(1, Math.round(base * M.share)));
  if (!(cut > 0)) return 0;
  e.maxHp = Math.max(1, (e.maxHp || base) - cut); world.damage(e, cut); if (!e.dead && e.hp > e.maxHp) e.hp = e.maxHp;
  return cut;
}
// Worm's Upheaval: each dodge lays its own puddle under the nearest foe within `range` tiles (one not already marked first, so
// quick dodges spread over different foes), and each bursts `delay` ms later, one after another. Release 655 had stacked them
// into one growing ring; Tim (2026-11-02): "It was working better before... each Dodge made a discrete like puddle underneath
// the creature, and then it would just like pop... the puddles would pop like sequentially... better than having one just
// large burst. So let's go back to that."
// 2026-12-23 (dodge pops, game.ts DODGE_BURST): each puddle's damage and radius take the shared dodge-pop bonus (game.dodgePopScale,
// read when it is laid), and at most `max` wait at once (a dodge past that lays none: the newest refused).
export const UPHEAVAL = { damage: 1.3, delay: 600, radius: 1.4, range: 5, max: 24 };
// Bramble Wake (release 705; Tim 2026-12-27: "make it a dodge pop", then "put it back to where it was... but it should scale with
// the other dodge pop stuff"): its roots are a dodge pop now, bursting `radius` tiles round the nearest foe within `range`, for
// `share` of the Echo base times the shared dodge-pop bonus (game.ts dodgePopScale `bramblePop`), as the Upheavals' pops.
// The brambles' slow where the dodge began is as before.
// Then (Tim, 2026-12-27: "instead of leaving so many things... it leaves like 3... the roots should reach out and attack... it
// could be just green bramble... a little bit tighter"): at most `maxPatches` bramble thickets lie at once (a new one withers the
// oldest), each a green thicket, not a web, slowing foes inside; then ("when it leaves, it shoots a root"... "the second dodge pop is
// too much damage, but I want the roots to mean something"): as a thicket withers (its `slowMs` spent, or withered early by a newer
// one) its roots shoot out and SNARE the nearest foe within `lashReach`, no damage: held to `snare` of its speed for `snareMs`.
// The one pop on the dodge is as before.
export const BRAMBLE_WAKE = Object.freeze({ share: .6, radius: .9, range: 3, slow: .5, slowRadius: 1.4, slowMs: 3000, maxPatches: 3, lashReach: 2.6, snare: .1, snareMs: 1200 });

// ---------------------------------------------------------------- on-hit Echoes (Tim, 2026-11-18)
// The Game calls echoEvent(game, "hit", now, { enemy, damage }) when the Wayfarer's own blow lands on a foe (game.ts landHit): a
// swing or cut, a punch or slam, a tool shot or sling stone, a spell's projectile or pulse, a weapon art, the staff's hands, a mount's
// horn, the Shadow Clone's swing. `damage` is the health it took (after the Wayfarer's damage scale). Never from burns, bleeds or
// poison ticks, nor from anything an Echo or a glyph or passive proc does (glyphWorld's damage and blast are never hits), nor from
// a glyph's Echo copy of a blow: no Echo can feed another. The hit path allocates nothing; the marks live on the foe, non-enumerable
// (never saved: a resume drops them), one small record per foe struck while an on-hit Echo is set.
export const ON_HIT_ECHOES = {
  // At most this many hits a second (a fixed one-second window) reach the on-hit Echoes; more are ignored.
  perSecond: 12,
  // A foe's hits closer together than this count once (a volley's shards, a field's simultaneous pulses); the Fourfold
  // Daggers' second cut (80 ms) still counts.
  perFoeGapMs: 60,
  // Bloblet Mend (Tim, revised 2026-11-18): each hit mends `share` of maximum health, at most `perSecond` times in any second.
  mend: { share: .01, perSecond: 3 },
  // Tentacle Ember (Tim, revised 2026-11-18): each hit lays a stack on that foe; the `stacks`th bursts it in embers, `share` of
  // that hit's damage to it and to every foe within `radius` tiles of it, times `burning` against a foe already burning (any
  // burn: glyphs, fire spells and Echoes all burn through `glyphBurn`). It ignites nothing. Stacks clear on the burst, and lapse
  // when the foe goes `lapseMs` without a hit. The burst is never a hit itself.
  ember: { stacks: 3, share: .4, radius: 1.5, burning: 1.75, lapseMs: 3000 },
};
// The Triceratops's Echo was on-hit (Triceratops Cunning) until 2026-11-27; Triceratops Chop counts swings (TRICERATOPS_CHOP).
export const ON_HIT_IDS = ["bloblet", "wormTentacle"];
const HIT_MARK = Symbol("onHitMark");
// Which on-hit Echoes are set (a bit per ON_HIT_IDS entry), worked out once a frame.
function onHitMask(game, now) {
  if (game._hitMaskAt === now && game._hitMaskSave === game.save) return game._hitMask;
  const eq = activeEchoes(game.save); let m = 0;
  for (let i = 0; i < ON_HIT_IDS.length; i++) if (eq.includes(ON_HIT_IDS[i])) m |= 1 << i;
  game._hitMaskAt = now; game._hitMaskSave = game.save; game._hitMask = m; return m;
}
function hitMark(e) {
  let m = e[HIT_MARK];
  if (!m) { m = { last: -Infinity, embers: 0, emberAt: -Infinity }; Object.defineProperty(e, HIT_MARK, { value: m, writable: true, configurable: true, enumerable: false }); }
  return m;
}
// The foe's runtime marks (tests and diagnostics); null when it has none.
export const onHitMarkOf = (e) => e?.[HIT_MARK] || null;
export function echoHit(game, now, enemy, damage) {
  const mask = onHitMask(game, now); if (!mask || !enemy || !(damage > 0) || !Number.isFinite(now)) return false;
  const H = ON_HIT_ECHOES, mark = hitMark(enemy);
  if (now - mark.last < H.perFoeGapMs) return false;
  if (!(now - (game._hitWindowAt ?? -Infinity) < 1000)) { game._hitWindowAt = now; game._hitWindowN = 0; }
  if (game._hitWindowN >= H.perSecond) return false;
  game._hitWindowN++; mark.last = now;
  const save = game.save, p = game.player;
  if (mask & 1 && p.hp > 0) { // Bloblet Mend: the last `perSecond` (3) mends' times, oldest first
    const M = H.mend, max = save.maxHp || p.maxHp || p.hp;
    if (!(now - (game._hitMend0 ?? -Infinity) < 1000)) {
      const before = p.hp; game.grantHitHeal?.(max * M.share, now, enemy); // the shared heal-on-hit budget (TESSERACTS.hitHealCap)
      if (p.hp > before) { game._hitMend0 = game._hitMend1 ?? -Infinity; game._hitMend1 = game._hitMend2 ?? -Infinity; game._hitMend2 = now; if (game._echoLastHp !== undefined) game._echoLastHp += p.hp - before; } // a mend is never read as a wound's absence
    }
  }
  if (mask & 2) { // Tentacle Ember
    const E = H.ember;
    if (now - mark.emberAt > E.lapseMs) mark.embers = 0;
    mark.embers++; mark.emberAt = now;
    if (mark.embers >= E.stacks) { mark.embers = 0; mark.emberAt = -Infinity; emberBurst(game, now, enemy, damage); }
  }
  return true;
}
export const isBurning = (e, now) => (e?.glyphBurn?.until || 0) > now;
// The ember burst: straight to health (never game.landHit or glyphWorld, so it is no hit and no proc), each blow the Wayfarer's.
function emberBurst(game, now, at, damage) {
  const E = ON_HIT_ECHOES.ember, x = at.x + .5, y = at.y + .45, base = Math.max(1, Math.round(damage * E.share)), list = game.enemies || [], n = list.length; // foes a kill brings in are not struck
  (game.glyphVisuals ||= []).push({ kind: "burst", x, y, radius: E.radius, life: .35, max: .35 });
  for (let i = 0; i < n; i++) {
    const e = list[i];
    if (e.dead || e.untargetable || unharmablePerson(e) || !(e.hp > 0) || Math.hypot(e.x + .5 - x, e.y + .45 - y) > E.radius + .2) continue;
    const before = e.hp; e.hp -= Math.round((isBurning(e, now) ? base * E.burning : base) * (game.vulnScale?.(e, now) ?? 1)); e.hitFlash = .18; // Tempo's window: every source
    game.astralPlayerHit?.(e, Math.max(0, before - Math.max(0, e.hp)));
    if (e.hp <= 0 && !e.dead) { e.dead = true; game.defeatEnemy?.(e); }
  }
}

// ---------------------------------------------------------------- Triceratops Chop (Tim, 2026-11-27)
// Every `every`th melee attack of the Wayfarer's (a weapon swing, counted once a swing at its contact whatever it strikes, and each
// Iron Fists step; never a spell, a tool shot, a weapon art, the Shadow Clone or a glyph's Echo copy) sends two horn spikes: they
// form in the air beside the target, one on the viewer's left and one on the right, hang a moment, then chop down at an angle onto
// it, the right one `lagMs` after the left. The target: the foe the swing struck, else the locked foe or the nearest one in front
// within `seek` tiles (`cone`: the cosine the aim must make with it), else the point `ahead` tiles in front (the spikes strike the
// ground there). While they form and hang they follow the target; once they fall they are committed to where it stood, and a foe
// more than `reach` tiles (plus its extra body) from that point when they land is missed.
// Damage: each spike is `share` of the triggering blow's physical damage as the weapon pipeline made it (the weapon's damage,
// Might, refinement and the swing's own share; an Iron Fist's punch power), before the Wayfarer's damage scale, which it then goes
// through like any blow (game.ts chopBlow): Tempo's window, the Nanobot Knight's scatter, kill credit. It is never a hit: no
// on-hit Echo, passive, glyph, Tesseract heal or frenzy blow comes of it, and it never counts as a swing, so nothing chains.
// A stagger of `stun` s (`bossStun` on bosses and elites). The count is runtime state saved for exact resume (playerRuntime
// .chopSwings); spikes still in the air when the game is saved are dropped, as every effect is. At most `cap` spikes at once
// (a fixed pool: the oldest gives way); none survive leaving the area. Drawing: `draw` (renderer.ts drawChopSpikes, close-view.ts).
export const TRICERATOPS_CHOP = Object.freeze({
  every: 3, share: .5, sides: Object.freeze([-1, 1]),
  seek: 3.5, cone: .25, ahead: 1.1, reach: .8,
  formMs: 160, hangMs: 70, fallMs: 110, lagMs: 70, impactMs: 260,
  stun: .15, bossStun: .06,
  cap: 6,
  // Appearance only: `height` and `side` (tiles) place the hanging spike's centre above and beside the target; `length` and
  // `radius` its horn; `strike` the height on the target it lands at; `dust` the impact ring's reach.
  draw: Object.freeze({ height: 1.35, side: .8, length: .7, radius: .1, strike: .3, sink: .12, dust: .55, horn: "#efe6cf", edge: "#8a7a5c", flash: "#fff4d6", dustColor: "#c8b48a" }),
});
// The spike pool (game.chopSpikes): `cap` records made once, then reused.
function chopPool(game) {
  let pool = game.chopSpikes;
  if (!Array.isArray(pool) || pool.length !== TRICERATOPS_CHOP.cap) {
    pool = game.chopSpikes = [];
    for (let i = 0; i < TRICERATOPS_CHOP.cap; i++) pool.push({ on: false, side: 1, at: 0, fallAt: 0, hitAt: 0, endAt: 0, tx: 0, ty: 0, foe: null, damage: 0, struck: false, landed: false, map: null });
  }
  return pool;
}
const chopFoeOk = (e) => !!e && !e.dead && !e.untargetable && !e.hidden && e.hp > 0 && !unharmablePerson(e);
// The spikes' target for a blow along (dx, dy) that struck `hit` (or nothing): see TRICERATOPS_CHOP.
export function chopTarget(game, hit, dx, dy) {
  if (chopFoeOk(hit)) return hit;
  const C = TRICERATOPS_CHOP, p = game.player, cx = p.x + .5, cy = p.y + .45, front = (e) => { const ex = e.x + .5 - cx, ey = e.y + .45 - cy, d = Math.hypot(ex, ey); return d <= C.seek && (d < .05 || (ex * dx + ey * dy) / d >= C.cone); };
  const lock = game.reachLock?.(); if (chopFoeOk(lock) && front(lock)) return lock;
  let best = null, bd = Infinity;
  for (const e of game.enemies || []) { if (!chopFoeOk(e) || e.farBelow || !front(e)) continue; const d = Math.hypot(e.x + .5 - cx, e.y + .45 - cy); if (d < bd) { bd = d; best = e; } }
  return best;
}
// A melee attack landed its contact (game.ts primaryAttack, fistPunch, releasePendingMeleeContact): count it, and every `every`th
// send the spikes. `base` is the blow's physical damage before the Wayfarer's damage scale; (dx, dy) its aim. Returns true when sent.
export function chopSwing(game, now, hit, base, dx, dy) {
  const C = TRICERATOPS_CHOP, p = game.player;
  if (!p || !(p.hp > 0) || !Number.isFinite(now) || !hasEcho(game.save, "triceratops")) return false;
  const n = (Math.max(0, Math.floor(Number(p.chopSwings) || 0)) + 1) % C.every; p.chopSwings = n;
  if (n !== 0) return false;
  const m = Math.hypot(Number(dx) || 0, Number(dy) || 0), ax = m > 1e-6 ? dx / m : 1, ay = m > 1e-6 ? dy / m : 0, foe = chopTarget(game, hit, ax, ay);
  const tx = foe ? foe.x + .5 : p.x + .5 + ax * C.ahead, ty = foe ? foe.y + .45 : p.y + .45 + ay * C.ahead, damage = Math.max(1, (Number(base) || 0) * C.share), pool = chopPool(game);
  for (let i = 0; i < C.sides.length; i++) {
    let slot = null; for (const q of pool) { if (!q.on) { slot = q; break; } if (!slot || q.at < slot.at) slot = q; } // full: the oldest gives way
    const lag = i * C.lagMs;
    slot.on = true; slot.side = C.sides[i]; slot.at = now; slot.fallAt = now + C.formMs + C.hangMs + lag; slot.hitAt = slot.fallAt + C.fallMs; slot.endAt = slot.hitAt + C.impactMs;
    slot.tx = tx; slot.ty = ty; slot.foe = foe; slot.damage = damage; slot.struck = false; slot.landed = false; slot.map = game.map || null;
  }
  return true;
}
// Every frame (tickEchoes): the spikes follow their target until they fall, then strike once each.
export function tickChop(game, now) {
  const pool = game.chopSpikes; if (!Array.isArray(pool)) return;
  for (const q of pool) {
    if (!q.on) continue;
    if (q.map !== (game.map || null)) { q.on = false; q.foe = null; continue; } // left the area: they are gone
    if (now < q.fallAt && chopFoeOk(q.foe)) { q.tx = q.foe.x + .5; q.ty = q.foe.y + .45; }
    if (!q.struck && now >= q.hitAt) {
      q.struck = true; const e = q.foe, C = TRICERATOPS_CHOP;
      if (chopFoeOk(e) && Math.hypot(e.x + .5 - q.tx, e.y + .45 - q.ty) <= C.reach + Math.max(0, (Number(e.bodyRadius) || .38) - .38)) { q.landed = true; game.chopBlow?.(e, q.damage, now); }
      q.foe = null;
    }
    if (now >= q.endAt) q.on = false;
  }
}
// Where a spike is drawn at `now` (both views): its horn from base (bx, by, bz) to tip (tx, ty, tz), in tiles, z up from the ground
// under the target; `alpha`; `impact` 0..1 through its impact flash (0 before it lands). (rx, ry): the viewer's right on the ground
// (Standard View: 1, 0; Close View: the camera's). Under reduced motion the spike forms without growing and lands without falling
// through the air. Writes `out` (no allocation); returns null for a spike that is not up.
export function chopSpikePose(q, now, rx, ry, reduce = false, out = {}) {
  if (!q?.on || !(now >= q.at)) return null;
  const C = TRICERATOPS_CHOP, D = C.draw, hx = q.tx + rx * q.side * D.side, hy = q.ty + ry * q.side * D.side, hz = D.height;
  let ux = q.tx - hx, uy = q.ty - hy, uz = D.strike - hz; const um = Math.hypot(ux, uy, uz) || 1; ux /= um; uy /= um; uz /= um;
  const grow = reduce ? 1 : Math.min(1, (now - q.at) / C.formMs), fall = now < q.fallAt ? 0 : now >= q.hitAt ? 1 : reduce ? 0 : ((now - q.fallAt) / (q.hitAt - q.fallAt)) ** 2;
  const L = D.length * (.35 + .65 * grow), travel = (um - D.length * .5 + D.sink) * fall, cx = hx + ux * travel, cy = hy + uy * travel, cz = hz + uz * travel;
  out.bx = cx - ux * L * .5; out.by = cy - uy * L * .5; out.bz = cz - uz * L * .5; out.tx = cx + ux * L * .5; out.ty = cy + uy * L * .5; out.tz = cz + uz * L * .5;
  out.ux = ux; out.uy = uy; out.uz = uz; out.radius = D.radius * (.5 + .5 * grow);
  const impact = now >= q.hitAt ? Math.min(1, (now - q.hitAt) / C.impactMs) : 0;
  out.impact = impact; out.landed = q.landed; out.gx = q.tx; out.gy = q.ty; out.side = q.side;
  out.alpha = (reduce ? 1 : Math.min(1, .25 + grow)) * (impact > 0 ? 1 - impact : 1);
  return out;
}
// The horn as Close View draws it, from a pose: 4 triangles (two crossed tapering blades, one across the viewer's right (rx, ry), one
// across that in the plane of its fall), 12 vertices of x, y, z and a shade (1 the tip, .75 a base corner, .55 the base's centre),
// written to `out` (a Float32Array of 48). `yo` moves it from the target's centre line to its feet. Returns `out`.
export function chopHornVerts(P, rx, ry, yo = 0, out = new Float32Array(48)) {
  const bx = P.bx, by = P.by + yo, bz = P.bz, tx = P.tx, ty = P.ty + yo, tz = P.tz, r = P.radius;
  const wx = rx * r, wy = ry * r, hx = -P.ux * P.uz * r, hy = -P.uy * P.uz * r, hz = (1 - P.uz * P.uz) * r;
  for (let i = 0, o = 0; i < 4; i++) { const k = i & 1 ? -1 : 1, ox = i < 2 ? wx : hx, oy = i < 2 ? wy : hy, oz = i < 2 ? 0 : hz;
    out[o++] = tx; out[o++] = ty; out[o++] = tz; out[o++] = 1;
    out[o++] = bx + ox * k; out[o++] = by + oy * k; out[o++] = bz + oz * k; out[o++] = .75;
    out[o++] = bx; out[o++] = by; out[o++] = bz; out[o++] = .55; }
  return out;
}

export function echoEvent(game, event, now, data = {}) {
  if (event === "hit") { domeRushHit(game, now, data.enemy, data.damage); if (data.damage > 0 && hasEcho(game.save, "machineQueen")) queenEtch(data.enemy, now, relicStatusDuration(game.save)); bossHit(game, now, data.enemy, data.damage, data.melee === true, Number(data.rr) || 0); return void echoHit(game, now, data.enemy, data.damage); } // the Queen's Etching; the Tithe and Second Casting (BOSS_ECHO: `melee` and `rr` from game.ts landHit)
  if (event === "spell") game.passiveCast?.(now, data.at); // hit-cast-passives.ts: Arcane Edge, Glyph Mine, Casting Wind, Echoing Cast (with or without Echoes set); `at`: where a placed spell lands (Glyph Mine's sigil goes there)
  const save = game.save, p = game.player, eq = activeEchoes(save), world = game.glyphWorld(now), dmg = echoDamage(save), me = centre(p);
  if (!eq.length) return;
  if (event === "spell") bossCast(game, now); // Bound Ward (BOSS_ECHO.bind)
  if (event === "dodge") {
    // God Hand (movement-mastery.ts, 2026-12-27): a melee blow fires the dodge's pops as if she had dodged (`phantom`): only
    // the dodge pops and the pop Echoes below; never what changes the dodge itself (a charge, a pounce, the golem's arming, stamina
    // back, a web, a longer guard, the mist).
    const phantom = data.phantom === true;
    // MOON_DASH_POPS (game.ts moonbeamDashPop, 2026-12-28): a real dodge inside the gap after a Moon Phase charge popped (`quiet`)
    // lays none of the pops below; everything else a dodge does here still happens.
    const quiet = data.quiet === true;
    if (!quiet) for (const id of BOSS_POP_IDS) if (eq.includes(id)) { bossDodge(game, now, game.dodgePopScale?.(now)); break; } // the Boss Echoes' dodge pops and the Tithe's collection (BOSS_ECHO)
    if (!phantom) {
    if (eq.includes("thunderhorn")) p.echoCharge = { until: p.dodgeUntil || now + 300, hit: {} };
    if (eq.includes("riftLynx")) p.echoPounceUntil = now + 1200;
    if (eq.includes("pachy")) golemArm(p, now); // Dome Rush: arms the Earth Golem
    }
    if (!quiet && eq.includes("briarStag")) { layBramble(game, me, now, dmg); const foe = nearest(game, me.x, me.y, BRAMBLE_WAKE.range)[0]; if (foe) { world.arc(p, foe, "#9cff6a"); const P = game.dodgePopScale?.(now), c = centre(foe); if (P?.bramblePop && game.dodgeBurst) { const pop = (game._bramblePop ||= { amount: 0, radius: 0, ember: false, stagger: 0 }); pop.amount = P.bramblePop; pop.radius = P.brambleRadius; game.dodgeBurst(c.x, c.y, 0, 0, now, pop); } else world.damage(foe, Math.round(dmg * BRAMBLE_WAKE.share)); } } // release 705; 2026-12-27 a dodge pop under the nearest foe (game.ts DODGE_BURST)
    if (!phantom && eq.includes("pallidCrawler")) p.stamina = Math.min(save.maxStamina, p.stamina + 5);
    if (!phantom && eq.includes("veilSpinner")) (game.echoPatches ||= []).push({ kind: "web", x: me.x, y: me.y, radius: 1.4, until: now + 3000, slow: .5 });
    if (!quiet && eq.includes("tremorWorm")) { // release 237 (restored: one puddle a dodge, each bursting on its own)
      const U = UPHEAVAL, marked = (e) => (game.echoPatches || []).some((q) => q.upheaval && now < q.until && q.foe === e.id), foes = nearest(game, me.x, me.y, U.range), foe = foes.find((e) => !marked(e)) || foes[0];
      let waiting = 0; for (const q of game.echoPatches || []) if (q.upheaval && now < q.until) waiting++;
      if (foe && waiting < U.max) { const c = centre(foe), P = game.dodgePopScale?.(now), k = Number(P?.damage) || 1, r = Math.min(Number(P?.maxRadius) || Infinity, U.radius * (Number(P?.radius) || 1)); (game.echoPatches ||= []).push({ kind: "mortar", upheaval: true, foe: foe.id, x: c.x, y: c.y, radius: r, until: now + U.delay, detonate: Math.round(dmg * U.damage * k) }); }
    }
    if (!quiet && eq.includes("voidWalker") && now >= (p.echoVoidReadyAt || 0)) {
      const foe = nearest(game, me.x, me.y, VOID_ECHO.range)[0];
      if (foe) {
        const c = centre(foe); game.echoPatches ||= [];
        // One pending Walker patch even if another caller repeats a dodge event in the same frame.
        game.echoPatches = game.echoPatches.filter((q) => !q.voidEcho);
        const P = game.dodgePopScale?.(now), k = Number(P?.damage) || 1, r = Math.min(Number(P?.maxRadius) || Infinity, VOID_ECHO.radius * (Number(P?.radius) || 1)); // the shared dodge-pop bonus (game.ts DODGE_BURST)
        game.echoPatches.push({ kind: "mortar", voidEcho: true, x: c.x, y: c.y, radius: r, until: now + VOID_ECHO.delay, detonate: Math.round(dmg * VOID_ECHO.damage * k), pulse: Math.max(1, Math.round(dmg * VOID_ECHO.pulse * k)) });
        p.echoVoidReadyAt = now + VOID_ECHO.cooldown;
      }
    }
    if (phantom) return;
    if (eq.includes("stalker")) p.echoMist = { until: (p.dodgeUntil || now + 300) + STALKER_MIST.linger, hit: {} }; // release 699
    if (eq.includes("strataEel")) { if (game.extendDodgeGuard) game.extendDodgeGuard((p.dodgeUntil || now) + 250); else p.invulnerableUntil = Math.max(p.invulnerableUntil || 0, (p.dodgeUntil || now) + 250); } // DODGE_GUARD: Eel's Phase lengthens a guarded dodge only
  } else if (event === "land") {
    if (eq.includes("sunderjaw")) world.blast(me.x, me.y, 1.8, dmg);
    if (eq.includes("earthGolem")) for (const e of nearest(game, me.x, me.y, 2.5)) e.hitStun = Math.max(e.hitStun || 0, .6);
  }
  else if (event === "kill") {
    const at = centre(data.enemy);
    if (eq.includes("gnawingMaw")) for (const e of nearest(game, at.x, at.y, 4, data.enemy)) { const c = centre(e), m = Math.hypot(at.x - c.x, at.y - c.y) || 1; world.nudge(e, (at.x - c.x) / m * Math.min(1, m - .4), (at.y - c.y) / m * Math.min(1, m - .4)); e.hitStun = Math.max(e.hitStun || 0, .3); world.pull?.(e, dmg * ENCUMBERED.dry); } // Encumbered: a pull with no damage of its own counts `dry` of the Echo damage
    if (eq.includes("questingBeast")) for (const e of nearest(game, at.x, at.y, 4.5, data.enemy).slice(0, 2)) { world.arc(data.enemy, e, "#f2ece0"); world.damage(e, Math.round(dmg * 1.2)); }
    if (eq.includes("nanobotKnight")) for (const e of nearest(game, at.x, at.y, 5, data.enemy).slice(0, 2)) { world.arc(data.enemy, e, "#ff2a2a"); world.damage(e, Math.round(dmg * .8)); } // release 245
    if (eq.includes("crimsonTyrant")) world.blast(at.x, at.y, 2.5, Math.round(dmg * .9)); // release 709
    if (eq.includes("doomChaser")) { const foe = nearest(game, at.x, at.y, 6, data.enemy)[0]; if (foe) { const c = centre(foe); world.blast(c.x, c.y, 1.4, Math.round(dmg * .8)); world.arc(data.enemy, foe, "#a060ff"); } } // release 710
    if (eq.includes("ashenMoth")) { const foe = nearest(game, at.x, at.y, 5, data.enemy)[0]; if (foe) { foe.glyphBurn = { until: now + 3000, dps: Math.max(2, Math.round(dmg * .35)), tick: 0 }; world.arc(data.enemy, foe, "#ff8a2a"); } } // release 706
    if (eq.includes("lightningGiant")) for (const e of nearest(game, at.x, at.y, 5, data.enemy).slice(0, 3)) { world.arc(data.enemy, e, "#7fd6ff"); world.damage(e, Math.round(dmg * .7)); } // release 257
    if (eq.includes("amalgam")) (game.echoPatches ||= []).push({ kind: "flesh", x: at.x, y: at.y, radius: 1.3, until: now + 4000 * relicStatusDuration(save), slow: .55 }); // the Timemaster's Garb: a ground field lingers longer
    if (eq.includes("cinderSeraph")) for (const e of nearest(game, at.x, at.y, 4).slice(0, 3)) { e.glyphBurn = { until: now + 2500, dps: Math.max(2, Math.round(dmg * .3)), tick: 0 }; world.arc(data.enemy, e, "#ff9a4a"); }
  } else if (event === "hurt") {
    if (eq.includes("hangedChoir")) world.blast(me.x, me.y, 2.2, Math.round(dmg * .8));
    if (eq.includes("crystalCrab")) world.blast(me.x, me.y, 1.5, Math.round(dmg * .5));
    if (eq.includes("morphingBlob")) (game.echoPatches ||= []).push({ kind: "web", x: me.x, y: me.y, radius: 2, until: now + 3000 * relicStatusDuration(save), slow: .6 }); // release 235
    if (eq.includes("mountainTurtle") && now >= (p.echoWardReadyAt || 0)) { p.invulnerableUntil = Math.max(p.invulnerableUntil || 0, now + 1000); p.echoWardReadyAt = now + 8000; } // release 241
    if (eq.includes("psychicCrystal")) for (const e of nearest(game, me.x, me.y, 3)) { const c = centre(e), m = Math.hypot(c.x - me.x, c.y - me.y) || 1; world.nudge(e, (c.x - me.x) / m * 1.5, (c.y - me.y) / m * 1.5); e.hitStun = Math.max(e.hitStun || 0, .25); } // release 249
    if (eq.includes("gnashmane")) gnashEchoHurt(game, now, world, dmg, me); // the Bristling Mane (gnashmane.ts)
    if (eq.includes("listener")) { const foe = nearest(game, me.x, me.y, 3)[0]; if (foe) { world.arc(p, foe, "#c9a6ff"); world.damage(foe, Math.round(dmg * .9)); } }
    if (eq.includes("mirrorShade") && now >= (p.echoMirrorReadyAt || 0)) {
      const foe = nearest(game, me.x, me.y, 5).find((e) => !e.flying && !game.astralRiderHeld?.(e) && world.canStand(e.x, e.y)); // never swap onto a pit, water or a wall
      if (foe) { const fx = foe.x, fy = foe.y; world.arc(p, foe, "#c9d6ff"); foe.x = p.x; foe.y = p.y; p.x = fx; p.y = fy; foe.hitStun = Math.max(foe.hitStun || 0, .5); p.echoMirrorReadyAt = now + 4000; }
    }
  } else if (event === "spell" && eq.includes("lumenWraith")) {
    const d = save.lastAim || { x: 1, y: 0 }, hit = new Set();
    for (let k = 1; k <= 10; k++) { const x = me.x + d.x * k * .5, y = me.y + d.y * k * .5; for (const e of nearest(game, x, y, .7)) if (!hit.has(e.id)) { hit.add(e.id); world.damage(e, Math.round(dmg * 1.1)); } }
    (game.glyphVisuals ||= []).push({ kind: "arc", x: me.x, y: me.y, tx: me.x + d.x * 5, ty: me.y + d.y * 5, color: "#9fe8ff", life: .3, max: .3 });
  } else if (event === "shot" && eq.includes("siegeBeetle")) {
    p.echoShots = (p.echoShots || 0) + 1;
    if (p.echoShots % 3 === 0) { const s = data.shot, reach = Math.min(5, (s.speed || 10) * (s.life || .5) * .6), tx = s.x + s.dx * reach, ty = s.y + s.dy * reach; (game.echoPatches ||= []).push({ kind: "mortar", x: tx, y: ty, radius: 1.5, until: now + 650, detonate: Math.round(dmg * 1.2) }); }
  }
}

// Continuous Echoes, ground patches, charge contact and trigger detection. `moving` is the player's input vector.
export function tickEchoes(game, dt, now, moving) {
  if (!(dt > 0)) return;
  const save = game.save, p = game.player, eq = activeEchoes(save), me = centre(p), world = game.glyphWorld(now);
  // hurt / land detection runs even with nothing equipped so state stays fresh
  const hurt = game._echoLastHp !== undefined && p.hp < game._echoLastHp && p.hp > 0, airborne = now < (game.jumpUntil || 0), landed = game._echoAirborne && !airborne;
  game._echoLastHp = p.hp; game._echoAirborne = airborne;
  if (game.chopSpikes) tickChop(game, now); // Triceratops Chop: spikes already sent strike even if the Echo is set aside
  if (game.bossEchoFx || p.echoBindUntil > 0) tickBossEchoes(game, now); // the Boss Echoes' pops already laid, and Bound Ward's end (BOSS_ECHO)
  if (!eq.length && !(game.echoPatches || []).length) return;
  if (hurt) echoEvent(game, "hurt", now);
  if (landed) echoEvent(game, "land", now);
  if (p.echoCharge && now < p.echoCharge.until) for (const e of nearest(game, me.x, me.y, .95)) if (!p.echoCharge.hit[e.id]) { p.echoCharge.hit[e.id] = true; world.damage(e, echoDamage(save)); e.hitStun = Math.max(e.hitStun || 0, .6); }
  if (p.echoMist && now < p.echoMist.until) for (const e of nearest(game, me.x, me.y, STALKER_MIST.reach)) if (!p.echoMist.hit[e.id]) { p.echoMist.hit[e.id] = true; if (mistRot(e, world)) (game.glyphVisuals ||= []).push({ kind: "mist", x: e.x + .5, y: e.y + .45, life: .45, max: .45 }); } // release 699
  if (eq.includes("weepingSaint")) {
    const f = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[p.facing] || [0, 1];
    for (const e of nearest(game, me.x, me.y, 5)) { const c = centre(e), dx = c.x - me.x, dy = c.y - me.y, m = Math.hypot(dx, dy) || 1; if ((dx * f[0] + dy * f[1]) / m > .5) e.glyphSlow = { until: Math.max(e.glyphSlow?.until || 0, now + 150), factor: Math.min(e.glyphSlow?.factor || 1, .6) }; }
  }
  if (eq.includes("graveLantern")) {
    if (game._echoStillSince === undefined || Math.hypot(moving.x, moving.y) > .15 || now < (p.dodgeUntil || 0)) game._echoStillSince = now;
    else if (now - game._echoStillSince >= 1000) { game._echoMend = (game._echoMend || 0) + 2 * dt; const whole = Math.floor(game._echoMend); if (whole) { game._echoMend -= whole; p.hp = Math.min(save.maxHp, p.hp + whole); game._echoLastHp = p.hp; } }
  }
  const keep = [];
  for (const patch of game.echoPatches || []) {
    if (patch.kind === "mortar") { if (now >= patch.until) { if (patch.upheaval || patch.voidEcho) popBlast(game, world, patch.x, patch.y, patch.radius, patch.detonate, now); else world.blast(patch.x, patch.y, patch.radius, patch.detonate); // the Upheavals' pops feed Movement Mastery
 if (patch.voidEcho && patch.pulse > 0) keep.push(openRift(keep, patch, now)); continue; } keep.push(patch); continue; }
    if (patch.kind === "bramble") { // Bramble Wake's thicket: slows foes inside while it stands; withering, it bursts a root
      if (now >= patch.until) { brambleRoot(game, world, patch, now); continue; }
      for (const e of nearest(game, patch.x, patch.y, patch.radius)) e.glyphSlow = { until: Math.max(e.glyphSlow?.until || 0, now + 200), factor: Math.min(e.glyphSlow?.factor || 1, patch.slow) };
      keep.push(patch); continue; }
    if (patch.kind === "rift") { // Rift Upheaval's open rift: pulse k falls (left - 1) × step before it closes; only `until` is timed, so a pause shifts it whole
      const step = VOID_ECHO.linger / VOID_ECHO.pulses; while (patch.left > 0 && now >= patch.until - (patch.left - 1) * step) { patch.left--; popBlast(game, world, patch.x, patch.y, patch.radius, patch.pulse, now); }
      if (patch.left > 0) keep.push(patch); continue; }
    if (now >= patch.until) continue;
    for (const e of nearest(game, patch.x, patch.y, patch.radius)) e.glyphSlow = { until: Math.max(e.glyphSlow?.until || 0, now + 200), factor: Math.min(e.glyphSlow?.factor || 1, patch.slow) };
    keep.push(patch);
  }
  game.echoPatches = keep;
}
// A dodge pop's blast (the Upheavals' puddles, Rift Upheaval's eruption and pulses): world.blast, with each foe it strikes fed to
// Movement Mastery (game.ts masteryHit: movement-mastery.ts masteryPopHit). The same foes and damage as world.blast.
// The blast itself always goes through world.blast, exactly as before Movement Mastery; the feed only reads which foes it reached.
// The foes in reach are noted before the blast (so one it kills still feeds, e.g. Smite's hand-on), in a reused scratch list.
const POP_REACHED = [];
function popBlast(game, world, x, y, radius, amount, now) {
  const feed = typeof game.masteryHit === "function"; POP_REACHED.length = 0;
  if (feed) for (const e of game.enemies || []) if (!e.dead && !e.untargetable && Math.hypot(e.x + .5 - x, e.y + .45 - y) <= radius + .2) POP_REACHED.push(e);
  world.blast(x, y, radius, amount);
  for (let i = 0; i < POP_REACHED.length; i++) game.masteryHit(POP_REACHED[i], amount, x, y, now, world);
  POP_REACHED.length = 0;
}
// Bramble Wake: a thicket where the dodge began; at most BRAMBLE_WAKE.maxPatches stand (the oldest withers). Its lash is
// `lashShare` of the dodge pop (the shared dodge-pop bonus with it), or of the old flat root without a scale.
function layBramble(game, at, now, dmg) {
  const B = BRAMBLE_WAKE, list = (game.echoPatches ||= []);
  for (let n = list.filter((q) => q.kind === "bramble").length; n >= B.maxPatches; n--) { const old = list.splice(list.findIndex((q) => q.kind === "bramble"), 1)[0]; brambleRoot(game, null, old, now); }
  list.push({ kind: "bramble", x: at.x, y: at.y, radius: B.slowRadius, until: now + B.slowMs, slow: B.slow, seed: (at.x * 7.3 + at.y * 3.1) % 6.283 });
}
// A thicket withering: its roots shoot out and snare the nearest foe within BRAMBLE_WAKE.lashReach, no damage (drawn as a reaching
// root, renderer.ts). The snare is the glyph slow every foe already honours (bosses that shrug slows shrug it too).
function brambleRoot(game, world, patch, now) {
  const B = BRAMBLE_WAKE, foe = nearest(game, patch.x, patch.y, B.lashReach)[0]; if (!foe) return;
  const c = centre(foe); foe.glyphSlow = { until: Math.max(foe.glyphSlow?.until || 0, now + B.snareMs), factor: Math.min(foe.glyphSlow?.factor || 1, B.snare) }; foe.brambleSnaredUntil = now + B.snareMs;
  (game.glyphVisuals ||= []).push({ kind: "brambleRoot", x: patch.x, y: patch.y, tx: c.x, ty: c.y, life: .3, max: .3 });
}
// Rift Upheaval: the eruption leaves its rift open (VOID_ECHO.linger), at most VOID_ECHO.maxRifts at once (the oldest closes).
function openRift(keep, m, now) {
  for (let open = keep.filter((q) => q.kind === "rift").length; open >= VOID_ECHO.maxRifts; open--) keep.splice(keep.findIndex((q) => q.kind === "rift"), 1);
  return { kind: "rift", x: m.x, y: m.y, radius: m.radius, until: now + VOID_ECHO.linger, left: VOID_ECHO.pulses, pulse: m.pulse };
}
// Lynx Pounce: consumed by the next melee strike.
// ---------------------------------------------------------------- Dome Rush (PACHY_ECHO): the Earth Golem
export const golemOn = (p, now) => !!p && now < (Number(p.echoGolemUntil) || 0);
// The golem's share of the Wayfarer's size (draw-time only: both views scale the figure by it), 1 when it is not on; it swells in and
// out over `ease` ms (none with reduced motion).
export function golemScale(p, now, reduce = false) { if (!golemOn(p, now)) return 1; const D = PACHY_ECHO, start = p.echoGolemUntil - D.seconds * 1000, k = reduce ? 1 : Math.min(1, (now - start) / 180, (p.echoGolemUntil - now) / 180); return 1 + (D.scale - 1) * Math.max(0, k); }
// The damage-taken scale while the golem lasts (game.ts hurtScale multiplies it in).
export const golemGuard = (p, now) => golemOn(p, now) ? 1 - PACHY_ECHO.guard : 1;
// A dodge: arms it (the count from nought), unless the golem is on or resting.
export function golemArm(p, now) {
  if (!p || golemOn(p, now) || now < (Number(p.echoGolemReadyAt) || 0)) return false;
  p.echoGolemArmUntil = now + PACHY_ECHO.window; p.echoGolemHits = 0; p.echoGolemHitAt = 0; return true;
}
// A blow the Wayfarer landed (game.ts landHit, through echoEvent "hit"). While the golem lasts: its extra damage, straight to health.
// While armed: counts the attack (once per attack) and, at the last of `hits`, wakes the golem. Returns "bonus", "count", "golem" or null.
export function domeRushHit(game, now, enemy, damage) {
  const p = game?.player, D = PACHY_ECHO;
  if (!p || !enemy || !(damage > 0) || !hasEcho(game.save, "pachy")) return null;
  if (golemOn(p, now)) {
    if (enemy.dead || !(enemy.hp > 0)) return null;
    const extra = Math.max(1, Math.round(damage * D.damage * (game.vulnScale?.(enemy, now) ?? 1))), before = Math.max(0, enemy.hp);
    enemy.hp -= extra; enemy.hitFlash = .18; game.astralPlayerHit?.(enemy, Math.max(0, before - Math.max(0, enemy.hp)));
    if (enemy.hp <= 0 && !enemy.dead) { enemy.dead = true; game.defeatEnemy?.(enemy); }
    return "bonus";
  }
  if (!(now < (Number(p.echoGolemArmUntil) || 0))) return null;
  const last = Number(p.echoGolemHitAt) || 0;
  if ((p.echoGolemHits || 0) > 0 && now - last < D.perAttackMs) return null; // the same attack
  p.echoGolemHits = (p.echoGolemHits || 0) + 1; p.echoGolemHitAt = now;
  if (p.echoGolemHits < D.hits) return "count";
  p.echoGolemArmUntil = 0; p.echoGolemHits = 0; p.echoGolemHitAt = 0; p.echoGolemUntil = now + D.seconds * 1000; p.echoGolemReadyAt = p.echoGolemUntil + D.cooldown;
  const c = centre(p); (game.glyphVisuals ||= []).push({ kind: "burst", x: c.x, y: c.y, radius: 1.2, life: .4, max: .4 });
  game.message = `Dome Rush: Earth Golem (${D.seconds} s).`;
  return "golem";
}
export function pounceBonus(game, now) {
  if (!hasEcho(game.save, "riftLynx") || now >= (game.player.echoPounceUntil || 0)) return 1;
  game.player.echoPounceUntil = 0;
  return 1.6;
}

// ---------------------------------------------------------------- Earth Resolve (APATO_ECHO): the Game calls these
// An attack starts: plant the sigil under a Wayfarer who has stood still `still` s, if none is up and the cooldown has passed.
export function earthResolvePlant(game, now) {
  const A = APATO_ECHO, p = game.player;
  if (!hasEcho(game.save, "earthApato") || game.earthResolve || !(p.hp > 0) || now < (p.echoResolveReadyAt || 0)) return null;
  if (now - (Number(game.resolveMovedAt) || 0) < A.still * 1000) return null;
  const c = centre(p); game.earthResolve = { x: c.x, y: c.y, r: A.radius, at: now, until: now + A.seconds * 1000, heal: 0, map: game.map || null }; return game.earthResolve;
}
export const insideResolve = (game) => { const q = game?.earthResolve, p = game?.player; if (!q || !p) return false; const c = centre(p); return Math.hypot(c.x - q.x, c.y - q.y) <= q.r; };
// A hit the Wayfarer landed (`actual` health taken off the foe): from inside, it grows and extends the sigil and heals her.
export function earthResolveHit(game, actual, now) {
  const A = APATO_ECHO, q = game.earthResolve; if (!q || !(actual > 0) || !insideResolve(game)) return 0;
  q.r = Math.min(A.maxRadius, q.r + A.grow); q.until = Math.min(q.at + A.cap * 1000, q.until + A.extend * 1000);
  const p = game.player, max = Number(game.save.maxHp) || p.maxHp || 100; q.heal += actual * A.lifesteal; const n = Math.floor(q.heal + 1e-9);
  if (n > 0 && p.hp > 0) { q.heal -= n; p.hp = Math.min(max, p.hp + n); game._echoLastHp = p.hp; } return n;
}
// Every frame: it ends when its time runs out; the cooldown starts then. Returns the damage-taken scale (1 - guard inside, else 1).
export function tickEarthResolve(game, now) {
  const q = game.earthResolve; if (!q) return 1;
  if (q.map !== (game.map || null)) { game.earthResolve = null; return 1; } // left the area: it stays behind, and is gone
  if (now >= q.until) { game.earthResolve = null; game.player.echoResolveReadyAt = now + APATO_ECHO.cooldown; return 1; }
  return insideResolve(game) ? 1 - APATO_ECHO.guard : 1;
}

// ---------------------------------------------------------------- Boss Echoes: the runtime (BOSS_ECHO above)
// The pops waiting (game.bossEchoFx): BOSS_ECHO.pool records made once, then reused; game.ts GAME_LIST_CLOCKS shifts their `at` by a
// pause. `kind`: "cave", "toll", "course" (a pop round her where the dodge ends), "gloam" (a pop where it began), "shear" (the wire's
// cuts), "clay" (Second Casting's copy, on `foe`). A pop laid in one area never goes off in another.
function bossPool(game) {
  let pool = game.bossEchoFx;
  if (!Array.isArray(pool) || pool.length !== BOSS_ECHO.pool) {
    pool = game.bossEchoFx = [];
    for (let i = 0; i < BOSS_ECHO.pool; i++) pool.push({ on: false, kind: "", at: 0, x: 0, y: 0, x2: 0, y2: 0, ended: false, amount: 0, radius: 0, stagger: 0, n: 0, foe: null, map: null, rgb: "", first: false });
  }
  return pool;
}
// A free record, or null (the pool full: the newest is refused, as Thunder Step's pops are).
function bossLay(game, kind, at, x, y, amount, radius, rgb = "", stagger = 0) {
  if (!(amount > 0)) return null;
  let q = null; for (const r of bossPool(game)) if (!r.on) { q = r; break; }
  if (!q) return null;
  q.on = true; q.kind = kind; q.at = at; q.x = x; q.y = y; q.x2 = x; q.y2 = y; q.ended = false; q.amount = amount; q.radius = radius; q.stagger = stagger; q.n = 1; q.foe = null; q.map = game.map || null; q.rgb = rgb; q.first = true;
  return q;
}
export const bossEchoFxOf = (game) => Array.isArray(game?.bossEchoFx) ? game.bossEchoFx : [];
const ready = (p, key, now) => now >= (Number(p[key]) || 0);
// A dodge was accepted (echoEvent "dodge"): each set boss dodge Echo lays its pop, the Tithe collects. `P`: game.dodgePopScale(now)
// (its cave/shear/gloam/toll/course/tithe parts, the shared bonus already in).
function bossDodge(game, now, P) {
  if (!P || !(P.bossSources > 0)) return;
  const B = BOSS_ECHO, p = game.player, x = p.x + .5, y = p.y + .45, end = Math.max(now, Number(p.dodgeUntil) || now);
  if (P.cavePop && ready(p, "echoCaveReadyAt", now) && bossLay(game, "cave", end, x, y, P.cavePop, P.caveRadius, B.caveIn.rgb, B.caveIn.stagger)) p.echoCaveReadyAt = now + B.caveIn.gapMs;
  if (P.shearCut && ready(p, "echoShearReadyAt", now)) { const q = bossLay(game, "shear", end, x, y, P.shearCut, P.shearWidth); if (q) { q.n = B.shear.cuts; p.echoShearReadyAt = now + B.shear.gapMs; } }
  if (P.gloamPop && ready(p, "echoGloamReadyAt", now) && bossLay(game, "gloam", now + B.gloam.delayMs, x, y, P.gloamPop, P.gloamRadius, B.gloam.rgb)) p.echoGloamReadyAt = now + B.gloam.gapMs;
  if (P.tollPop && ready(p, "echoTollReadyAt", now)) { const toll = kilnTollCost(game.save?.maxStamina); if ((Number(p.stamina) || 0) >= toll + B.toll.keep && bossLay(game, "toll", end, x, y, P.tollPop, P.tollRadius, B.toll.rgb)) { p.stamina -= toll; p.echoTollReadyAt = now + B.toll.gapMs; } }
  if (P.coursePop && ready(p, "echoCourseReadyAt", now) && game.spellRunning?.(now) && bossLay(game, "course", end, x, y, P.coursePop, P.courseRadius, B.course.rgb)) p.echoCourseReadyAt = now + B.course.gapMs;
  if (P.titheMark) titheCollect(game, now, P.titheMark);
}
// ---- the Tithe: the marks on foes
const TITHE_MARK = Symbol("titheMark");
export const titheOf = (e, now) => { const m = e?.[TITHE_MARK]; return m && m.n > 0 && now - m.at <= BOSS_ECHO.tithe.lapseMs ? m.n : 0; };
function titheLay(e, now) {
  const T = BOSS_ECHO.tithe; let m = e[TITHE_MARK];
  if (!m) { m = { n: 0, at: -Infinity }; Object.defineProperty(e, TITHE_MARK, { value: m, writable: true, configurable: true, enumerable: false }); }
  if (now - m.at < T.gapMs) return m.n; // the same attack
  if (now - m.at > T.lapseMs) m.n = 0;
  m.n = Math.min(T.max, m.n + 1); m.at = now; return m.n;
}
function titheCollect(game, now, each) {
  const T = BOSS_ECHO.tithe, p = game.player, x = p.x + .5, y = p.y + .45, list = game.enemies || [], n = list.length; let world = null, taken = 0;
  for (let i = 0; i < n && taken < T.maxFoes; i++) {
    const e = list[i], k = titheOf(e, now); if (!k) continue;
    if (e.dead || e.untargetable || unharmablePerson(e) || !(e.hp > 0) || Math.hypot(e.x + .5 - x, e.y + .45 - y) > T.range) continue;
    e[TITHE_MARK].n = 0; taken++; world ||= game.glyphWorld(now);
    (game.glyphVisuals ||= []).push({ kind: "arc", x: e.x + .5, y: e.y + .45, tx: x, ty: y, color: T.color, life: .3, max: .3 });
    const amount = Math.max(1, Math.round(each * k)); world.damage(e, amount); game.masteryHit?.(e, amount, x, y, now, world); // a dodge pop: Movement Mastery's feed
  }
  return taken;
}
// ---- Second Casting: the releases already copied onto each foe (a short ring)
function castingSeen(game, rr, e) {
  const C = BOSS_ECHO.casting, R = (game._castingRing ||= { rr: new Array(C.ring).fill(0), foe: new Array(C.ring).fill(null), k: 0 });
  for (let i = 0; i < C.ring; i++) if (R.rr[i] === rr && R.foe[i] === e) return true;
  R.rr[R.k] = rr; R.foe[R.k] = e; R.k = (R.k + 1) % C.ring; return false;
}
// A blow of hers landed (echoEvent "hit"): `melee` (game.ts isMeleeSource) lays a tithe; `rr` (its charged release, 0 for none) is copied.
function bossHit(game, now, e, damage, melee, rr) {
  if (!e || !(damage > 0)) return;
  const B = BOSS_ECHO, save = game.save;
  if (melee && hasEcho(save, B.tithe.id)) titheLay(e, now);
  if (rr > 0 && hasEcho(save, B.casting.id) && !castingSeen(game, rr, e)) { const q = bossLay(game, "clay", now + B.casting.delayMs, e.x + .5, e.y + .45, Math.max(1, Math.round(damage * B.casting.share)), .6, B.casting.rgb); if (q) q.foe = e; }
}
// A spell was cast (echoEvent "spell"): Bound Ward binds, when its rest is over.
function bossCast(game, now) {
  const B = BOSS_ECHO.bind, p = game.player;
  if (!hasEcho(game.save, B.id) || !(p.hp > 0) || !ready(p, "echoBindReadyAt", now)) return false;
  p.echoBindUntil = now + B.seconds * 1000; p.echoBindReadyAt = now + B.cooldown;
  (game.glyphVisuals ||= []).push({ kind: "burst", x: p.x + .5, y: p.y + .45, radius: .7, life: .3, max: .3, rgb: B.rgb });
  return true;
}
// Bound Ward's damage-taken scale (game.ts multiplies it into the guard with Earth Resolve's and the Earth Golem's).
export const bindGuard = (p, now) => p && now < (Number(p.echoBindUntil) || 0) ? 1 - BOSS_ECHO.bind.guard : 1;
// The shortest distance from (px, py) to the segment (ax, ay)-(bx, by).
function segGap(px, py, ax, ay, bx, by) { const vx = bx - ax, vy = by - ay, l = vx * vx + vy * vy || 1, t = Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / l)); return Math.hypot(px - (ax + vx * t), py - (ay + vy * t)); }
// Every frame (tickEchoes): the pops whose time has come, and Bound Ward's end.
export function tickBossEchoes(game, now) {
  const p = game.player; if (!p) return;
  if (p.echoBindUntil > 0 && now >= p.echoBindUntil) { // Bound Ward ends: its burst
    p.echoBindUntil = 0;
    const P = game.dodgePopScale?.(now), amount = Number(P?.bindPop) || 0;
    if (amount > 0 && p.hp > 0 && game.dodgeBurst) { const pop = (game._bossPop ||= { amount: 0, radius: 0, ember: false, stagger: 0, rgb: "", noMastery: false }); pop.amount = amount; pop.radius = BOSS_ECHO.bind.radius; pop.stagger = 0; pop.rgb = BOSS_ECHO.bind.rgb; pop.noMastery = true; /* a cast's burst, not a dodge pop */ game.dodgeBurst(p.x + .5, p.y + .45, 0, 0, now, pop); }
  }
  const pool = game.bossEchoFx; if (!Array.isArray(pool)) return;
  const map = game.map || null, pop = (game._bossPop ||= { amount: 0, radius: 0, ember: false, stagger: 0, rgb: "", noMastery: false });
  for (const q of pool) {
    if (!q.on) continue;
    if (q.map !== map || !(p.hp > 0)) { q.on = false; q.foe = null; continue; } // left the area, or fallen: gone
    if (now < q.at) continue;
    if (q.kind === "shear") { shearCut(game, now, q); continue; }
    if (q.kind === "clay") { const e = q.foe; q.on = false; q.foe = null; clayStrike(game, now, e, q.amount, q.rgb); continue; }
    q.on = false;
    const atFeet = q.kind !== "gloam", x = atFeet ? p.x + .5 : q.x, y = atFeet ? p.y + .45 : q.y;
    pop.amount = q.amount; pop.radius = q.radius; pop.ember = false; pop.stagger = q.stagger; pop.rgb = q.rgb; pop.noMastery = q.kind === "clay"; // Second Casting's copy is no dodge pop
    if (game.dodgeBurst) game.dodgeBurst(x, y, 0, 0, now, pop);
    if (q.kind === "gloam") { const G = BOSS_ECHO.gloam; for (const e of game.enemies || []) if (!e.dead && !e.untargetable && Math.hypot(e.x + .5 - x, e.y + .45 - y) <= q.radius + .2) e.glyphSlow = { until: Math.max(e.glyphSlow?.until || 0, now + G.slowMs), factor: Math.min(e.glyphSlow?.factor || 1, G.slow) }; }
  }
}
// Shear Line: at the dodge's end the wire is fixed (from where it began to where she is, reached on to `minLen`), then each cut.
function shearCut(game, now, q) {
  const S = BOSS_ECHO.shear, p = game.player;
  if (!q.ended) {
    q.ended = true; let bx = p.x + .5, by = p.y + .45, dx = bx - q.x, dy = by - q.y, d = Math.hypot(dx, dy);
    if (d < S.minLen) { const ax = d > .05 ? dx / d : Number(p.dodgeX) || Number(game.save?.lastAim?.x) || 1, ay = d > .05 ? dy / d : Number(p.dodgeY) || Number(game.save?.lastAim?.y) || 0, m = Math.hypot(ax, ay) || 1; bx = q.x + ax / m * S.minLen; by = q.y + ay / m * S.minLen; }
    q.x2 = bx; q.y2 = by;
  }
  const world = game.glyphWorld(now), first = q.first; q.first = false;
  (game.glyphVisuals ||= []).push({ kind: "arc", x: q.x, y: q.y, tx: q.x2, ty: q.y2, color: S.color, life: .2, max: .2 });
  const list = game.enemies || [], n = list.length, power = first && S.cripple > 0 ? crippleStrength(Number(game.miteBonus?.()) || 0) : 0; // per stack, as every Cripple source lays it
  for (let i = 0; i < n; i++) {
    const e = list[i]; if (e.dead || e.untargetable || unharmablePerson(e) || !(e.hp > 0)) continue;
    if (segGap(e.x + .5, e.y + .45, q.x, q.y, q.x2, q.y2) > q.radius + Math.max(0, (Number(e.bodyRadius) || .38) - .38)) continue;
    world.damage(e, q.amount); game.masteryHit?.(e, q.amount, p.x + .5, p.y + .45, now, world); // a dodge pop: Movement Mastery's feed
    if (first && !e.dead && game.crippleFoe && crippleStacks(e) < S.crippleMax) game.crippleFoe(e, S.cripple, power);
  }
  q.n--; if (q.n > 0) q.at += S.cutMs; else { q.on = false; q.foe = null; }
}
// Second Casting's copy: straight to health on that foe (as the ember burst: never game.landHit or glyphWorld, so no hit and no proc;
// `amount` is the health the release took, so it already carries every multiple of hers), times the foe's damage-taken multiple.
function clayStrike(game, now, e, amount, rgb) {
  if (!e || e.dead || e.untargetable || unharmablePerson(e) || !(e.hp > 0)) return 0;
  const before = e.hp; e.hp -= Math.max(1, Math.round(amount * (game.vulnScale?.(e, now) ?? 1))); e.hitFlash = .18;
  (game.glyphVisuals ||= []).push({ kind: "burst", x: e.x + .5, y: e.y + .45, radius: .6, life: .3, max: .3, rgb });
  const took = Math.max(0, before - Math.max(0, e.hp)); game.astralPlayerHit?.(e, took);
  if (e.hp <= 0 && !e.dead) { e.dead = true; game.defeatEnemy?.(e); }
  return took;
}
// game.ts dodgePopScale: how many of them are set (each a pop source), and their pops. `pow`: { might, finesse, weapon, maxStamina }
// (the Might blow with Might Mastery, the Finesse blow, the weapon's hit, maximum stamina), `spell` the spell-damage multiple (without
// the shared bonus), `amt`/`rad` the record's rounding and the radius cap. Writes `out` (no allocation).
export function bossPopSources(save) { let n = 0; for (const id of BOSS_POP_IDS) if (hasEcho(save, id)) n++; return n; }
export function bossPopFill(out, game, save, pow, spell, amt, rad) {
  const B = BOSS_ECHO, k = out.damage, on = (q) => hasEcho(save, q.id), sp = (q) => (Number(game.spellPower?.(BOSS_ECHO_SPELLS[q])) || 0) * spell;
  out.cavePop = on(B.caveIn) ? amt((B.caveIn.base + pow.might) * B.caveIn.share * k) : 0; out.caveRadius = out.cavePop ? rad(B.caveIn.radius * out.radius) : 0;
  out.shearCut = on(B.shear) ? amt((B.shear.base + pow.finesse) * B.shear.share * k) : 0; out.shearWidth = out.shearCut ? rad(B.shear.width * out.radius) : 0;
  out.gloamPop = on(B.gloam) ? amt(sp("gloam") * B.gloam.share * k) : 0; out.gloamRadius = out.gloamPop ? rad(B.gloam.radius * out.radius) : 0;
  out.tollPop = on(B.toll) ? amt((pow.weapon * B.toll.share + pow.maxStamina * B.toll.perStamina) * k) : 0; out.tollRadius = out.tollPop ? rad(B.toll.radius * out.radius) : 0;
  out.coursePop = on(B.course) ? amt(sp("course") * B.course.share * k) : 0; out.courseRadius = out.coursePop ? rad(B.course.radius * out.radius) : 0;
  out.titheMark = on(B.tithe) ? amt(pow.weapon * B.tithe.share * k) : 0;
  out.bindPop = on(B.bind) ? amt(sp("bind") * B.bind.share) : 0; // not a dodge pop: no shared bonus
  return out;
}
