// The Far Array (release 138): what waits at the relay network's coordinate.
//
// The Array Mouth stands at the coordinate. Each entry is a run: an expedition dungeon whose final guardian is a relay
// guardian (an elite or pack boss) chosen by how the Wayfarer answered the relays: restoring leans to mirror, phase and
// ranged things; severing to heavy brutes. Each guardian felled breaks one seal of the Listener's call (named Gate pieces
// until 2026-11-05); a call at Gate g needs FAR.piecesBase + g seals. When the call is whole, the next run ends instead with the Listener, the thing that learned
// the line: a mirror of the Wayfarer (restored), a starved, walled-in thing (severed), or both in turn. From gate 2 it
// calls guardians in; from gate 3 it hides behind them until they fall. Felling it raises the Gate a tier (harder
// guardians that borrow moves) and offers a choice of three boons; the first time, it also asks how the story ends,
// though the climb goes on either way. State: save.farArray (additive). The lore stays open on purpose.
import { hashSeed, rng } from "./random.js?v=r1549-bc419893ea2f";
import { openSeaSection, castleSection, openSeaGlance } from "./landscape.js?v=r1549-bc419893ea2f";

export const FAR = {
  piecesBase: 2, // gate 1 needs 3 pieces, gate 2 needs 4, ...
  guardianHp: 0.3, guardianDamage: 0.12, relayHp: 0.05, // per gate tier above 1, and per relay answered
  dungeonHp: 0.25, dungeonDamage: 0.1, // run enemies per gate tier above 1
  borrowFromGate: 2, swiftFromGate: 3, summonFromGate: 2, hideFromGate: 3,
};
export const GUARDIANS = {
  restore: ["vesperwing", "knifeChoir", "lumenWraith", "mirrorShade", "riftLynx", "cinderSeraph"],
  sever: ["gravitantBell", "mireApostle", "thunderhorn", "siegeBeetle", "gnawingMaw", "sunderjaw"],
};
// The Listener's moves by form. "open" mirrors the Wayfarer; "walled" is starved and heavy.
export const LISTENER_FORMS = {
  // Release 369: no more harmless reflections or place-swapping ("copy magic"); its reflections fight (listener-mirror.ts).
  open: { name: "The Listener, Wearing Your Face", attacks: ["blinkStrike", "clawSweep", "longStab"], boss: ["shockwave"] },
  // Release 385: the Morphling (listener-morph.ts) dives at you itself, so its plain kit drops the ram.
  walled: { name: "The Listener, Starved Behind Its Walls", attacks: ["devourPull", "bite", "groundRupture"], boss: ["shockwave", "fleshBloom"] },
};
// Permanent boons, three offered after each Listener falls (Astral Ascent style). Effects read in game.ts characterStats.
export const BOONS = {
  "open-line": { name: "Open Line", text: "+3 melee damage.", melee: 3 },
  "far-signal": { name: "Far Signal", text: "+3 spell and tool damage.", magic: 3 },
  "carrier-wave": { name: "Carrier Wave", text: "+12 maximum health.", hp: 12 },
  "dead-line": { name: "Dead Line", text: "+3% damage resistance.", guard: .03 },
  "relay-step": { name: "Relay Step", text: "+5% movement speed.", speed: .05 },
  "deep-breath": { name: "Deep Breath", text: "+8 maximum stamina.", stamina: 8 },
};

// The Listener moves on (release 357; Tim, 2026-10-23: "after you defeat them the first time... His dungeon can stay there...
// but he won't be there... you have to... activate or deactivate... at least 5 more relays first [for his] quest to become
// available, and then you have to complete his quest... how many relays you do in total will increase... his strength").
// After each Listener falls the Mouth goes quiet (`quiet`, with `relaysAt` the relays answered then). Once `returnRelays`
// more relays have answered, the line gives a new coordinate (`listenerCoordinate`, by `mouth`) and the Array opens there:
// the same Gate climb (pieces, then the Listener) at the new Mouth. The old Mouth stays, silent (relayNetwork.pastMouths).
export const LISTENER_RETURN = { returnRelays: 5, near: 40, spread: 23 };
// The Listener's cycle as Tim restated it (2026-11-05): "Each time you kill the Listener you get a piece of the Gate, and the
// Listener's Mouth stays in place until you've killed the Listener enough times to unlock the Gate. Then you connect 5 more
// relays, and a new Mouth forms, and you have to kill the Listener there however many times [the Gate needs]; the old Mouth
// turns into an infinite dungeon and a town." So a Listener kill is one piece of the Gate (`toNext`); the Gate at tier g is
// unlocked by killsToClimb(g) pieces [superseded by LISTENER_CYCLE v2 below: five pieces, and the Listener leaves after every kill]; only then does the Mouth go quiet (`quiet`, from `relaysAt`), and returnRelays more
// relays move it. Until the Gate unlocks the Listener stays at its Mouth, and the guardians of the Mouth's runs break the
// seals that call it (`pieces`, sealsNeeded per call) as before. hometowns.ts raises the old Mouth's town (and with it the
// Listener's Descent, game.ts raiseMouthTown) when the Gate unlocks there.
// Tim, 2026-11-05 (the cycle as it now works, LISTENER_CYCLE v2): "the coordinates should come once per gate... once you kill 5
// relays, you're gonna be coming back to that same mouth until you unlocked the gate... Every time you complete 5 relays, either
// you sever them or leave them open, then you get a new Listener notification... return to the Listener's [Mouth]... Each time
// you kill the Listener it locks a piece of the gate, or if you complete a Revenant horde dungeon it locks other pieces of the
// gate. Once you complete five, it beats the gate and it opens, and then it'll open up a new town [at the next Mouth]."
// So: one Mouth per Gate. Each Listener felled and each Gate Revenant horde broken locks one piece (`toNext`); `gatePieces`
// unlock the Gate (it climbs a tier). After every kill the Listener leaves its Mouth (`quiet`, from `relaysAt`), and
// `returnRelays` more relays call a Listener back: to the same Mouth while its Gate is locked (`moves` false), to a new Mouth
// once it is unlocked (`moves` true). The relays are the call (`sealsCall` false): the guardians of the Mouth's runs no longer
// gate the Listener (true restores the seals of releases 138-759). `atMouth` counts Listener kills at the current Mouth, so
// hometowns.ts raises its town on the first (HOMETOWNS.townWhen "kill"). transit-lattice.ts pays once per Gate unlocked.
// Tim, 2026-11-25 (LISTENER_CYCLE v3, reversing the 2026-11-05 rule that the Mouth stays until its Gate unlocks): "I do want the
// Listener's Mouth to move every five [relays], with a new town each time. It makes you engage with the game." Every `moveRelays`
// relays answered (restored or severed) the Mouth moves to a new far place (mouthCoordinateV3) and a Listener waits there; the
// Mouth it left keeps its town if it has one. Tim, 2026-11-26: "the town must not appear when you reach the Mouth"; it is made
// only once you defeat the Listener there, and then the Mouth opens the Deep (game.ts raiseMouthTown, the Listener's Descent);
// until then it is just the Listener's Mouth (hometowns.ts grantTowns; a Mouth left unfelled is `felled: false` in pastMouths,
// and a town a journey already has is never taken away). Gate pieces, the Gate's tier
// and Listener kills belong to the journey, not to a Mouth, so a move never takes any away: every Mouth offers one Listener to
// fell (one piece), Gate Revenant hordes lock pieces anywhere, and five unlock the Gate wherever the Wayfarer stands.
// The cycle is pinned per journey (`farArray.cycle`): a journey without one takes the current version on load, and its first
// move comes `moveRelays` relays after that load (`moveAt`, `v3At`), never under a Wayfarer already on the road to the Mouth.
// A journey pinned at 2 keeps the v2 rules above, byte for byte.
export const LISTENER_CYCLE = { mouthStaysUntilUnlock: false, version: 3, gatePieces: 5, leavesAfterKill: true, sealsCall: false, moveRelays: 5 };
// Where a v3 Mouth may stand (mouthCoordinateV3): both axes at least `near` sections out (the v2 rule's 40), `farther` more per
// Mouth up to `nearCap`, within `spread`; at least `minStep` sections (Manhattan) from the Mouth it left; never on open sea or a
// castle's section (landscape version `ground`, pinned so a later landscape cannot move a Mouth not yet given), nor on Ember
// Refuge, an old Mouth or a town. `tries` bounds the search; the last try is taken as it is.
export const MOUTH_V3 = { near: 40, spread: 23, farther: 4, nearCap: 120, minStep: 20, tries: 48, ground: 29 };
const answeredRelays = (save) => Object.keys(save?.relayNetwork?.nodes || {}).length;
const int0 = (v) => Math.max(0, Math.floor(Number(v) || 0));
// The pieces that unlock the Gate at tier g: `gatePieces` (Tim, 2026-11-05), or release 704's g kills when that is null.
export const piecesToUnlock = (gate) => LISTENER_CYCLE.gatePieces ?? killsToClimb(gate);
// Listener kills at Mouth number `mouth` (0 the first), read from the journal for a journey from before `atMouth` was kept:
// every kill journals "The Listener falls silent..." under `far-array:<run>`, and every move journals `listener-moved-<n>`
// (relay-network.ts, since release 357). An unknown move (no record) counts none, so no town rises without a known kill.
export function killsAtMouthFromJournal(save, mouth) {
  const journal = Array.isArray(save?.narrative?.journal) ? save.narrative.journal : [];
  let from = 0; if (mouth > 0) { from = journal.findIndex((j) => j?.recordId === `listener-moved-${mouth}`); if (from < 0) return 0; }
  let n = 0; for (let i = from; i < journal.length; i++) { const j = journal[i]; if (j?.recordId === `listener-moved-${mouth + 1}`) break; if (/^far-array:\d+$/.test(String(j?.recordId)) && String(j?.text || "").startsWith("The Listener falls silent")) n++; }
  return n;
}
export function ensureFarArray(save) {
  const f = save.farArray && typeof save.farArray === "object" ? save.farArray : {};
  // Journeys that felled a Listener before 357 go quiet now, counting from the relays they had then.
  // Releases 704-756 sent the Listener away after every kill (and moved the Mouth); 757-759 kept it at its Mouth until the
  // Gate was unlocked. Under LISTENER_CYCLE v2 a quiet Mouth whose Gate is still locked (`toNext` > 0, `moves` unset) is a
  // Listener away from a Mouth that stays: a Listener returns there after `returnRelays` relays from its last kill.
  const toNext0 = int0(f.toNext), listeners = int0(f.listeners);
  let quiet = f.quiet === undefined ? listeners > 0 : !!f.quiet;
  let relaysAt = f.relaysAt != null && Number.isFinite(Number(f.relaysAt)) ? Math.max(0, Number(f.relaysAt)) : answeredRelays(save);
  let moves = typeof f.moves === "boolean" ? f.moves && quiet : quiet && toNext0 === 0;
  let gate = Math.max(1, Number(f.gate) || 1), toNext = toNext0;
  // A journey from 757-759 holding more pieces than the five that now unlock a Gate (Gate 6 and above) is unlocked on load:
  // the Gate climbs, the Listener leaves, and the next relays give the next Mouth. Nothing it holds is taken away.
  // The cycle this journey runs (v3 from 2026-11-25): a journey with none takes the current version.
  const cycle = Number.isInteger(f.cycle) && f.cycle >= 2 && f.cycle <= LISTENER_CYCLE.version ? f.cycle : LISTENER_CYCLE.version;
  while (toNext >= piecesToUnlock(gate)) { toNext -= piecesToUnlock(gate); gate++; if (cycle >= 3) continue; if (!quiet) relaysAt = answeredRelays(save); quiet = true; moves = true; }
  const mouth = int0(f.mouth);
  const atMouth = f.atMouth != null && Number.isFinite(Number(f.atMouth)) ? int0(f.atMouth) : killsAtMouthFromJournal(save, mouth);
  // Where this journey stood when it first loaded under v2 (kept once): the kills before it were paid Transit Coordinates one by
  // one, and the Gates unlocked before it through those kills (transit-lattice.ts grantCoordinates).
  const v2At = f.v2At && typeof f.v2At === "object" && Number.isFinite(Number(f.v2At.listeners)) ? { listeners: int0(f.v2At.listeners), gate: Math.max(1, int0(f.v2At.gate) || 1) } : { listeners, gate };
  save.farArray = { ...f, // release 736 (review S7): unknown fields kept
    v: 1, gate, pieces: Math.max(0, Number(f.pieces) || 0), runs: Math.max(0, Number(f.runs) || 0),
    listeners: Math.max(0, Number(f.listeners) || 0), boons: (Array.isArray(f.boons) ? f.boons : []).filter((id) => BOONS[id]),
    offer: (Array.isArray(f.offer) ? f.offer : []).filter((id) => BOONS[id]), ending: ["close", "open"].includes(f.ending) ? f.ending : null,
    endingPending: !!f.endingPending, history: (Array.isArray(f.history) ? f.history : []).slice(-12), activeRun: f.activeRun && typeof f.activeRun === "object" ? f.activeRun : null,
    quiet, relaysAt, mouth, // release 357
    toNext, // the Gate's locked pieces at its current tier (Listener kills, and since v2 broken hordes)
    moves, atMouth, v2At, // LISTENER_CYCLE v2: the next return opens a new Mouth; Listener kills at the current Mouth; the cut-over
    cycle,
  };
  if (cycle >= 3) Object.assign(save.farArray, cycleV3State(save, f, { mouth, quiet, moves, relaysAt }));
  return save.farArray;
}
// LISTENER_CYCLE v3 state: `v3At` {relays, mouth} where the journey stood when it took v3 (kept once; a Mouth numbered above
// `mouth` was given by a v3 move and has its town from the start), and `moveAt`, the relays answered at which the Mouth next
// moves (null before the network has given the first Mouth). On the cut-over the first move is `moveRelays` relays away, or
// sooner if a v2 journey had unlocked its Gate and was already waiting on relays for its next Mouth (never sooner than the next relay).
function cycleV3State(save, f, { mouth, quiet, moves, relaysAt }) {
  const n = answeredRelays(save), R = LISTENER_CYCLE.moveRelays, coord = save.relayNetwork?.coordinate;
  const v3At = f.v3At && typeof f.v3At === "object" && Number.isFinite(Number(f.v3At.relays)) ? { relays: int0(f.v3At.relays), mouth: int0(f.v3At.mouth) } : { relays: n, mouth };
  let moveAt = f.moveAt != null && Number.isFinite(Number(f.moveAt)) ? int0(f.moveAt) : null;
  if (moveAt === null && coord) moveAt = quiet && moves && f.cycle == null ? Math.min(n + R, Math.max(n + 1, relaysAt + LISTENER_RETURN.returnRelays)) : n + R;
  return { v3At, moveAt };
}
// Relays still to answer before the Mouth moves (v3; null under v2 or before the first Mouth). Pure: reads `f` as it is.
export function relaysUntilMoveOf(save, f = save?.farArray) { return f?.cycle >= 3 && f.moveAt != null ? Math.max(0, int0(f.moveAt) - answeredRelays(save)) : null; }
export const relaysUntilMove = (save) => relaysUntilMoveOf(save, ensureFarArray(save));
// The seals that call the Listener (`pieces`): a guardian of the Mouth's runs breaks one; with all broken, the Listener waits
// (the next run the first time, the Listener's Dais after). Named Gate pieces before 2026-11-05; the number is unchanged.
export const piecesNeeded = (gate) => FAR.piecesBase + gate;
export const sealsNeeded = piecesNeeded;
// Tim (2026-11-02): "you beat the listener one time... you open the first gate, and then you beat the listener 2 additional times...
// it opens the second gate, and then you have to beat the listener 3 additional times to unlock the third gate, and then... 4
// additional times to [unlock] the fourth gate and so on." The Gate at tier `gate` climbs after `gate` more Listener kills.
export const killsToClimb = (gate) => Math.max(1, Math.floor(Number(gate) || 1));
// Is the Listener's call whole? With `sealsCall` off (v2) the relays are the call, so always; with it on, every seal broken.
export const gateOpen = (f) => !LISTENER_CYCLE.sealsCall || f.pieces >= piecesNeeded(f.gate);
// Does the Listener wait at its Mouth now? (Not while it is away, `quiet`.)
export const listenerWaits = (f) => !!f && !f.quiet && gateOpen(f);
// Release 375 (re-exported by listener-arena.ts): from the second Listener on, it waits in its Hall, through the dais at the Mouth.
export const daisDue = (f) => !!f && (f.listeners || 0) >= 1 && listenerWaits({ ...f, gate: f.gate || 1, pieces: f.pieces || 0 });
// How the relays were answered: restore share 0..1 (0.5 when none were answered).
export function relayLean(save) {
  const nodes = Object.values(save.relayNetwork?.nodes || {}), restored = nodes.filter((n) => n.choice === "restore").length;
  return { answered: nodes.length, restored, severed: nodes.length - restored, share: nodes.length ? restored / nodes.length : .5 };
}
export function listenerForm(save) { const s = relayLean(save).share; return s >= .65 ? "open" : s <= .35 ? "walled" : "both"; }

// The Mouth appears at the relay coordinate once the network has answered.
export function arrayMouthAt(save, rx, ry) { const c = save.relayNetwork?.coordinate; return !!c && c.rx === rx && c.ry === ry; }

// Start a run: a fresh dungeon id; the previous run's area state and history are cleared so saves stay small.
export function beginArrayRun(save, returnPoint, { noListener = false } = {}) {
  const f = ensureFarArray(save);
  for (const key of Object.keys(save.session?.areas || {})) if (key.startsWith("far-array:")) delete save.session.areas[key];
  for (const key of Object.keys(save.consequences?.dungeons || {})) if (key.startsWith("far-array:")) delete save.consequences.dungeons[key];
  f.runs++;
  // Each run is a different dungeon (release 140): an Underlands expedition or one of the five deep archetypes.
  const listener = gateOpen(f) && !f.quiet && !noListener && !daisDue(f), kind = // release 357/361: never while quiet, nor at an old Mouth; 375: nor when the dais calls
    RUN_KINDS[hashSeed(`${save.seed}:far-array:kind:${f.runs}`) % RUN_KINDS.length];
  const id = `far-array:${save.seed}:run${f.runs}${kind === "expedition" ? "" : `:deep-v2:${kind}`}`;
  f.activeRun = { id, gate: f.gate, listener, kind, returnPoint: { ...returnPoint } };
  return f.activeRun;
}
// Release 375 (listener-arena.ts): from the second Listener on, it waits in its own hall, reached by the dais at the Mouth.
export function beginListenerArena(save, returnPoint) {
  const f = ensureFarArray(save);
  if (!daisDue(f)) return null;
  for (const key of Object.keys(save.session?.areas || {})) if (key.startsWith("far-array:")) delete save.session.areas[key];
  for (const key of Object.keys(save.consequences?.dungeons || {})) if (key.startsWith("far-array:")) delete save.consequences.dungeons[key];
  f.runs++;
  f.activeRun = { id: `far-array:${save.seed}:arena${f.runs}`, gate: f.gate, listener: true, kind: "arena", returnPoint: { ...returnPoint } };
  return f.activeRun;
}
export const RUN_KINDS = ["expedition", "threefold", "descent", "loop", "flooded", "fortress"];
// What the run is called, by dungeon kind, so every run reads as part of the Array.
export const RUN_NOUNS = { arena: "Hall", expedition: "Chamber", threefold: "Threefold Lair", descent: "Descent", loop: "Circuit", flooded: "Grotto", fortress: "Keep" };
export function runName(run, gate) { const noun = RUN_NOUNS[run?.kind] || "Chamber"; return run?.listener ? `The Listener's ${noun}` : `The Far Array · ${noun} · Gate ${gate}`; }
// Relay pylons that mark a run as the Array; inspecting one replays a line of the far transmission.
export const PYLON_LINES = ["…carrier found. The line runs under every section you have walked…", "…it learns a road for every line opened, a wall for every line closed…", "…signal steady. Something on the line is listening back…", "…the Gate remembers each piece you give it…", "…come alone, Wayfarer. It already knows your step…"];
export function arrayPylons(map, runId, width) {
  const open = (map.tiles || []).filter((t) => !t.blocked && !t.environment && !["abyss", "lava", "dungeonWater", "bridge"].includes(t.kind)), taken = new Set((map.objects || []).map((o) => `${o.x},${o.y}`)), out = [];
  for (let i = 0; i < 3 && open.length; i++) { const t = open[hashSeed(`${runId}:pylon:${i}`) % open.length]; if (taken.has(`${t.x},${t.y}`)) continue; taken.add(`${t.x},${t.y}`); out.push({ id: `array-pylon-${i}`, kind: "arrayPylon", name: "Array Pylon", x: t.x, y: t.y, state: "restore", actions: ["inspect"], line: PYLON_LINES[hashSeed(`${runId}:line:${i}`) % PYLON_LINES.length] }); }
  return out;
}
export const isArrayRun = (id) => String(id || "").startsWith("far-array:");

// The final foe of a run, as a spawn to merge over the dungeon's guardian spawn.
export function runBossSpawn(save, at) {
  const f = ensureFarArray(save), run = f.activeRun; if (!run) return null;
  const lean = relayLean(save), h = hashSeed(`${save.seed}:far-array:${run.id}`);
  if (run.listener) {
    const form = listenerForm(save), chosen = form === "both" ? "open" : form;
    return { id: `${run.id}:listener`, kind: "listener", x: at.x, y: at.y, boss: true, traits: [], farArrayBoss: "listener", listenerForm: form, listenerPhase: chosen, worldBoss: true, dungeonRole: "finalBoss" };
  }
  const restoreSide = (h % 100) / 100 < lean.share, pool = restoreSide ? GUARDIANS.restore : GUARDIANS.sever;
  return { id: `${run.id}:guardian`, kind: pool[(h >>> 7) % pool.length], x: at.x, y: at.y, boss: true, elite: true, traits: run.gate >= FAR.swiftFromGate ? ["swift"] : [], farArrayBoss: "guardian", worldBoss: true, dungeonRole: "finalBoss" };
}
// A guardian for the Listener to call in.
export function summonSpawn(save, at, n) {
  const f = ensureFarArray(save), run = f.activeRun, lean = relayLean(save), h = hashSeed(`${run?.id}:summon:${n}`), pool = (h % 100) / 100 < lean.share ? GUARDIANS.restore : GUARDIANS.sever;
  return { id: `${run?.id}:summon:${n}`, kind: pool[(h >>> 5) % pool.length], x: at.x, y: at.y, boss: true, elite: true, traits: [], farArraySummon: true, noRewards: true };
}
// A pair of empowered Foundry Bailiffs for the severed Listener to call in (bruisers.ts BRUISER_EMPOWERED): two of the trio, by hash.
export function bailiffCallSpawns(save, at, n, kinds) {
  const run = ensureFarArray(save).activeRun, h = hashSeed(`${run?.id}:bailiffs:${n}`), k0 = h % 3, k1 = (k0 + 1 + ((h >>> 4) % 2)) % 3, trio = `${run?.id}:bailiffs:${n}`;
  return [k0, k1].map((k, i) => ({ id: `${trio}:${i}`, kind: kinds[k], x: at.x + (i ? 1.2 : -1.2), y: at.y, traits: [], farArraySummon: true, noRewards: true, bruTrio: trio }));
}
// Gate scaling for a created combatant (the boss, its summons, and the run's ordinary foes).
export function scaleForGate(c, save, role) {
  const f = ensureFarArray(save), g = f.activeRun?.gate || f.gate, up = g - 1, relays = Math.min(ARRAY_TUNING.relayCap, relayLean(save).answered);
  if (role === "boss" || role === "summon") {
    // Health and damage are set to the Wayfarer by tuneArrayBoss after all other scaling; here only the borrowed move.
    if (g >= FAR.borrowFromGate && Array.isArray(c.packAttacks)) { const extra = (c.kind === "listener" ? LISTENER_FORMS.walled.attacks : ["shockwave", "groundRupture", "leapSlam"]).find((a) => !c.packAttacks.includes(a)); if (extra) c.packAttacks = [...c.packAttacks, extra]; }
  } else { c.maxHp = c.hp = Math.round((c.maxHp || 20) * (1 + FAR.dungeonHp * up)); c.damage = Math.max(1, Math.round((c.damage || 4) * (1 + FAR.dungeonDamage * up))); }
  return c;
}
// Bosses and summons are tuned to the Wayfarer, like the Questing Beast: health is a number of the Wayfarer's current
// melee blows (more per gate tier and per relay answered), damage a share of the Wayfarer's maximum health.
export const ARRAY_TUNING = { guardianHits: 32, listenerHits: 60, summonHits: 18, hitsPerGate: 8, hitsPerRelay: 1, relayCap: 40, damageShare: .085, damagePerGate: .012, maxShare: .2 }; // release 357: relays count up to relayCap (was 7)
export function tuneArrayBoss(c, save, stats, role) {
  const f = ensureFarArray(save), g = f.activeRun?.gate || f.gate, up = g - 1, relays = Math.min(ARRAY_TUNING.relayCap, relayLean(save).answered), T = ARRAY_TUNING;
  const weapon = save.equipment?.[save.activeWeaponSlot], perHit = Math.max(6, (Number(weapon?.power) || 6) + (Number(stats?.weaponBonus ?? stats?.meleeBonus) || 0)), guard = Math.max(0, Number(stats?.damageReduction) || 0); // defence pack: characterStats (reductionCurve) already holds it below DAMAGE_REDUCTION.cap; no second clamp (an import of stages.ts here reorders module start-up)
  const hits = (role === "listener" ? T.listenerHits : role === "summon" ? T.summonHits : T.guardianHits) + T.hitsPerGate * up + T.hitsPerRelay * relays;
  c.maxHp = c.hp = Math.round(perHit * hits + 15 * Math.max(1, Number(save.level) || 1));
  c.damage = Math.max(4, Math.round((Number(save.maxHp) || 60) * Math.min(T.maxShare, T.damageShare + T.damagePerGate * up) / (1 - guard)));
  if (role === "listener" && LISTENER_REFERENCE.fn) { // LISTENER_THREAT: the Listener at the Stalker's strength (never below the weapon-blow tuning above)
    const v = listenerVitals(LISTENER_REFERENCE.fn(save, stats, f.activeRun?.returnPoint || null), g, relays, c.listenerForm);
    c.maxHp = c.hp = Math.max(c.maxHp, v.hp); c.damage = Math.max(c.damage, v.damage); c.listenerTuning = LISTENER_THREAT.version;
  } else if (role === "summon" && LISTENER_REFERENCE.fn) { // LISTENER_THREAT.summon: the guardians it calls in, a modest share of the same reference each
    const v = summonVitals(LISTENER_REFERENCE.fn(save, stats, f.activeRun?.returnPoint || null), g);
    c.maxHp = c.hp = Math.max(c.maxHp, v.hp); c.damage = Math.max(c.damage, v.damage); c.listenerTuning = LISTENER_THREAT.version;
  }
  return c;
}
// The Listener at the Stalker's strength (Tim, 2026-12-25: "The Listener should just be stronger. He's kind of a joke. He should be
// about the same strength as the Stalker, so his damage can be increased and his health can be increased. He needs to be more of a
// threat."). Until then its health was 60 of the Wayfarer's own weapon blows (ARRAY_TUNING), so a full build (spells, tool, Lattice)
// felled it in a few seconds: measured, it had a tenth to a fiftieth of the Stalker's health and half its blow. Now its health and
// blow are shares of the Stalker's before its regional ramp (game.ts stalkerBaseVitals: the average full build at the Wayfarer's
// stat points), with the Stalker's ring tiers (beastHealthTier, beastTorment) read at the Mouth the run was entered from, so 1 below
// ring 100 (Wayfarer-tuned) and phased in by ring 150 as every beast's. The share climbs with the Gate tier and the relays answered
// (to `cap`), as the old tuning did. `version` marks a Listener tuned so; one saved mid-fight before it is retuned on restore with
// its wounds kept as a share (game.ts loadArea). The Wayfarer-blow tuning stays a floor; the run guardians keep it alone.
export const LISTENER_THREAT = Object.freeze({
  // version 2 (Tim, 2026-12-29: "He's pretty weak. He should always be at the strength of your farthest square... the further you go
  // out the stronger he gets"): the reference's ring tiers are read at the farthest ring she has reached (game.ts listenerReference:
  // quests.ts farthest, never below the Mouth's own ring), and the shares rose: the base to the Stalker's own health, the severed form
  // ("more health") to the open form's. A Listener saved mid-fight under version 1 is retuned on restore, its wounds kept as a share.
  version: 2,
  hp: Object.freeze({ base: 1, perGate: .05, perRelay: .004, cap: 1.5 }),
  damage: Object.freeze({ base: .85, perGate: .04, cap: 1.1 }), // its reflections, summons and fields make it hit more often than the Stalker, so each blow is a little under the Stalker's at gate 1
  // Health by form (listenerForm): the open form has none of the Stalker's mist, mirage or shield, so it carries more health for
  // about the Stalker's time to fell; the severed form (version 2) stays in the fight now (it no longer hides behind its summons and
  // its sink is short) and carries more than version 1 (1 → 1.3). `both` starts open and falls to walled at half health.
  form: Object.freeze({ open: 1.6, walled: 1.3, both: 1.45 }), // measured (headless duel, Stalker under the same harness): the severed form at 1.3 already takes 1.2-2× the Stalker's time to fell, since it sinks, spins and lunges out of reach
  // The guardians it calls in (Tim, 2026-12-25: "the fight should get stronger"): each a modest share of the same Stalker reference,
  // so a full build needs a few seconds on each, never one blow; their blows hurt, but less than the Listener's.
  summon: Object.freeze({ hp: Object.freeze({ base: .2, perGate: .015, cap: .3 }), damage: Object.freeze({ base: .45, perGate: .02, cap: .6 }) }),
});
// The Listener's fight, version 2 (Tim, 2026-12-29): the rules a fight began under. A Listener made from now on carries
// `listenerFight: version`; one saved mid-fight before it (no `listenerFight`) restarts its rhythm cleanly under these rules on
// restore (game.ts loadArea: its moves never resumed before either), its wounds kept as a share (LISTENER_THREAT).
// `call`: who it calls in. Both forms call guardians at their health thresholds (summonThresholds); the severed form also calls on
// its own clock (listener-morph.ts MORPH_FORM.call): guardians, and the Foundry Bailiffs in their empowered form (bruisers.ts
// BRUISER_EMPOWERED, a pair of the trio at once) (Tim: "When you sever the relays he can also summon the Foundry Bailiffs to fight
// with him"). At most `cap` of its summons stand at once, the Bailiffs among them at most `bailiffCap` (each a mini-boss). A summon
// goes with the Listener when it falls. `hides` false: from version 2 it never slips out of the fight behind them (Tim: "right now,
// he disappears a lot... he can be more active in the fight").
// `bailiff`: an empowered Bailiff's base health and blow as shares of the same reference: an ordinary Bailiff's own (1/3 of the Stalker's
// health and its whole blow, bruisers.ts BRUISER_POWER) at her farthest ring, a little more health a Gate; then bruisers.ts
// BRUISER_EMPOWERED takes them (health × 1.3, blow × 1.12: Tim, "they can scale a little harder"). The Wayfarer's farthest ring is in
// the reference itself (game.ts listenerReference).
export const LISTENER_FIGHT = Object.freeze({
  version: 2,
  call: Object.freeze({ cap: 4, bailiffCap: 2, near: Object.freeze([2.5, 6]) }),
  hides: false,
  bailiff: Object.freeze({ hp: Object.freeze({ base: 1 / 3, perGate: .01, cap: .4 }), damage: Object.freeze({ base: 1, perGate: 0, cap: 1 }) }),
});
export const listenerFightOf = (e) => (Number(e?.listenerFight) || 1);
// An empowered Bailiff's vitals at this reference and Gate (before bruisers.ts BRUISER_EMPOWERED's own multipliers).
export function bailiffSummonVitals(ref, gate = 1) {
  const B = LISTENER_FIGHT.bailiff, up = Math.max(0, (Number(gate) || 1) - 1);
  const hpShare = Math.min(B.hp.cap, B.hp.base + B.hp.perGate * up), dmgShare = Math.min(B.damage.cap, B.damage.base + B.damage.perGate * up);
  return { hp: Math.max(1, Math.round((Number(ref?.hp) || 0) * hpShare)), damage: Math.max(1, Math.round((Number(ref?.damage) || 0) * dmgShare)), hpShare, dmgShare };
}
// The reference ({ hp, damage }) for the run under way (game.ts listenerReference), or null without the game's hook.
export function listenerRef(save, stats) { const f = ensureFarArray(save); return LISTENER_REFERENCE.fn ? LISTENER_REFERENCE.fn(save, stats, f.activeRun?.returnPoint || null) : null; }
export function summonVitals(ref, gate = 1) {
  const S = LISTENER_THREAT.summon, up = Math.max(0, (Number(gate) || 1) - 1);
  const hpShare = Math.min(S.hp.cap, S.hp.base + S.hp.perGate * up), dmgShare = Math.min(S.damage.cap, S.damage.base + S.damage.perGate * up);
  return { hp: Math.max(1, Math.round((Number(ref?.hp) || 0) * hpShare)), damage: Math.max(1, Math.round((Number(ref?.damage) || 0) * dmgShare)), hpShare, dmgShare };
}
// The Stalker's reference vitals at the Mouth ({ hp, damage }), handed over by game.ts (setListenerReference) so this module never
// imports the game; without it (a bare far-array test) the Wayfarer-blow tuning alone applies.
const LISTENER_REFERENCE = { fn: null };
export function setListenerReference(fn) { LISTENER_REFERENCE.fn = typeof fn === "function" ? fn : null; }
export function listenerVitals(ref, gate = 1, relays = 0, form = "open") {
  const L = LISTENER_THREAT, up = Math.max(0, (Number(gate) || 1) - 1), r = Math.max(0, Math.min(ARRAY_TUNING.relayCap, Number(relays) || 0));
  const hpShare = Math.min(L.hp.cap, L.hp.base + L.hp.perGate * up + L.hp.perRelay * r) * (L.form[form] ?? L.form.open), dmgShare = Math.min(L.damage.cap, L.damage.base + L.damage.perGate * up);
  return { hp: Math.max(1, Math.round((Number(ref?.hp) || 0) * hpShare)), damage: Math.max(1, Math.round((Number(ref?.damage) || 0) * dmgShare)), hpShare, dmgShare };
}
// The Listener's summons: thresholds of its health at which it calls a guardian in, by gate.
export function summonThresholds(gate) { return gate < FAR.summonFromGate ? [] : gate === 2 ? [.5] : gate === 3 ? [.66, .33] : [.75, .5, .25]; }
export const listenerHides = (gate, fight = 1) => (fight >= 2 ? LISTENER_FIGHT.hides : true) && gate >= FAR.hideFromGate;

// Where the Listener is, in a sentence (for the kill and guardian messages).
function whereListener(save, f) {
  const n = relaysLeft(save, f), relays = `${n} more relay${n === 1 ? "" : "s"}`;
  if (f.cycle >= 3 && f.quiet) return f.moves ? `The Listener has left this Mouth: answer ${relays} (restore or sever) and the Mouth moves, with a Listener waiting at the new one.` : `The Listener is away: answer ${relays} (restore or sever) and a Listener returns to this Mouth.`;
  if (f.quiet) return f.moves ? `The Gate is unlocked: answer ${relays} and the line will give the next Mouth.` : `The Listener is away: answer ${relays} (restore or sever) and a Listener returns to this Mouth.`;
  if (!gateOpen(f)) return `${piecesNeeded(f.gate) - f.pieces} more seals and ${(f.listeners || 0) >= 1 ? "the Listener's Dais rises beside the Mouth" : "the next run holds the Listener"}.`;
  return (f.listeners || 0) >= 1 ? "The Listener waits beyond the Listener's Dais beside the Mouth." : "The next run at the Mouth holds the Listener.";
}
// A guardian fell. With the seals (`sealsCall`), one seal of the Listener's call breaks; without, it is the run's end. Returns a message.
export function guardianFelled(save) {
  const f = ensureFarArray(save); f.history.push({ run: f.runs, gate: f.gate, won: "guardian" }); f.activeRun = null;
  if (!LISTENER_CYCLE.sealsCall) return `The run's guardian falls. ${whereListener(save, f)}`;
  f.pieces = Math.min(piecesNeeded(f.gate), f.pieces + 1);
  const where = (f.listeners || 0) >= 1 ? "the Listener's Dais rises beside the Mouth" : "the next run holds the Listener"; // release 659: say what comes next
  return gateOpen(f) ? `The last seal breaks. The call is whole: something behind the Gate is listening. ${f.quiet ? "The Listener has left this Mouth; when it returns" : "Now"} ${where}.` : `A seal of the Listener's call breaks (${f.pieces}/${piecesNeeded(f.gate)}). ${piecesNeeded(f.gate) - f.pieces} more and ${where}.`;
}
// One piece of the Gate locks (a Listener felled, or a Gate Revenant horde broken). At `piecesToUnlock` the Gate is unlocked: it
// climbs a tier, the Listener leaves the Mouth for good (`quiet`, `moves`), and the next `returnRelays` relays give a new Mouth.
// Returns { got, need, unlocked, text }.
export function lockGatePiece(save, source = "listener", f = ensureFarArray(save)) {
  const need = piecesToUnlock(f.gate);
  f.toNext = (f.toNext || 0) + 1; const got = f.toNext, unlocked = got >= need;
  if (unlocked) { f.gate++; f.toNext = 0; if (f.cycle < 3) { if (!f.quiet) f.relaysAt = answeredRelays(save); f.quiet = true; f.moves = true; } } // v3: the Mouth moves by relays alone
  const piece = `A piece of the Gate locks into place (${got}/${need}).`;
  const text = unlocked ? `${piece} The Gate is unlocked: it climbs to tier ${f.gate}.` : `${piece} ${need - got} more unlock the Gate (a Listener felled, or a Gate Revenant horde broken).`;
  return { got, need, unlocked, source, text };
}
// The Listener fell: a piece of the Gate locks, three boons are offered (the first time, the ending choice too), and the Listener
// leaves its Mouth until enough relays call it back (LISTENER_CYCLE v2).
export function listenerFelled(save) {
  const f = ensureFarArray(save), r = rng(`${save.seed}:far-array:boons:${f.gate}:${f.listeners}`), ids = Object.keys(BOONS).sort(() => r() - .5);
  f.listeners++; f.history.push({ run: f.runs, gate: f.gate, won: "listener" }); f.pieces = 0; f.activeRun = null; f.atMouth = (f.atMouth || 0) + 1;
  f.offer = ids.slice(0, 3); if (f.listeners === 1 && !f.ending) f.endingPending = true;
  const lock = lockGatePiece(save, "listener", f);
  if (f.cycle >= 3) { // v3: the Listener leaves; the next move gives a new Mouth with a Listener waiting
    f.quiet = true; f.moves = true; f.relaysAt = answeredRelays(save); const k = relaysUntilMoveOf(save, f) ?? LISTENER_CYCLE.moveRelays;
    return `The Listener falls silent. ${lock.text} Choose a boon on the Listener's page (Journal → Quests → Main arcs). The Listener leaves this Mouth. Answer ${k} more relay${k === 1 ? "" : "s"} (restore or sever) and the Mouth moves; a Listener will wait at the new one, and where you fell it a town will gather. This Mouth stays, a town and a way into the Deep.`;
  }
  if (!lock.unlocked && LISTENER_CYCLE.leavesAfterKill) { f.quiet = true; f.moves = false; f.relaysAt = answeredRelays(save); }
  const R = LISTENER_RETURN.returnRelays;
  const after = lock.unlocked ? `The Mouth goes quiet: answer ${R} more relays (restore or sever) and the line will give the next Mouth. This Mouth stays, a town and a way into the Deep.`
    : f.quiet ? `The Listener leaves, but its Mouth stays: answer ${R} more relays (restore or sever) and a Listener returns to it.` : `The Listener stays at this Mouth.`;
  return `The Listener falls silent. ${lock.text} Choose a boon on the Listener's page (Journal → Quests → Main arcs). ${after}`;
}
// How many more relays must answer before the Listener's line speaks again (0 when it is not quiet).
export function relaysUntilReturn(save) { return relaysLeft(save, ensureFarArray(save)); }
const relaysLeft = (save, f) => {
  if (!f.quiet) return 0;
  const back = f.relaysAt + LISTENER_RETURN.returnRelays, move = f.cycle >= 3 ? f.moveAt : null;
  if (move == null) return Math.max(0, back - answeredRelays(save));
  return Math.max(0, (f.moves ? move : Math.min(back, move)) - answeredRelays(save)); // v3: the next move, or a v2 return still owed to this Mouth
};
export const relaysAwayOf = (save, f = save?.farArray) => (f && typeof f === "object" ? relaysLeft(save, { ...f, relaysAt: Number(f.relaysAt) || 0 }) : 0); // pure (paths.ts)
// Where the Array Mouth stands after the Listener has moved `mouth` times: 40 to 62 sections out, never where it was.
export function listenerCoordinate(seed, mouth, previous = null) {
  for (let k = 0; ; k++) {
    const c = hashSeed(`${seed}:relay-coordinate:mouth${mouth}:${k}`), L = LISTENER_RETURN;
    const at = { rx: (c % 2 ? 1 : -1) * (L.near + c % L.spread), ry: ((c >>> 3) % 2 ? 1 : -1) * (L.near + (c >>> 5) % L.spread) };
    if (!previous || Math.abs(at.rx - previous.rx) + Math.abs(at.ry - previous.ry) >= 20 || k > 20) return at;
  }
}
// Where the v3 Mouth stands after `mouth` Mouths (deterministic in seed, mouth, the Mouth it left and the places to avoid): see
// MOUTH_V3. `avoid` is a list of {rx, ry} (old Mouths and towns).
export function mouthCoordinateV3(seed, mouth, previous = null, avoid = []) {
  const M = MOUTH_V3, near = Math.min(M.nearCap, M.near + M.farther * Math.max(0, mouth)), taken = new Set(avoid.map((q) => `${q.rx},${q.ry}`));
  let at = null;
  for (let k = 0; k < M.tries; k++) {
    const c = hashSeed(`${seed}:listener-mouth:v3:${mouth}:${k}`);
    at = { rx: (c % 2 ? 1 : -1) * (near + c % M.spread), ry: ((c >>> 3) % 2 ? 1 : -1) * (near + (c >>> 5) % M.spread) };
    if (previous && Math.abs(at.rx - previous.rx) + Math.abs(at.ry - previous.ry) < M.minStep) continue;
    if (taken.has(`${at.rx},${at.ry}`) || castleSection(seed, at.rx, at.ry) || openSeaSection(seed, at.rx, at.ry, M.ground)) continue;
    return at;
  }
  return at;
}
// MOUTH v4 (Tim, 2026-12-18: "it should be within a certain ring of... whatever area has the concentration... and then once
// that area gets more densely explored the... mouths could be positioned farther and farther out... an ever-expanding ring of
// enforced density"; and, the same day, "twenty to thirty sections is not enough... I'm an ultra powerful god but I still have
// to go walk"). A Mouth that moves under v4 is placed from the journey's own explored sections:
// - the anchor is the densest explored ground (mouthTerritory): explored sections are counted on a coarse grid of `cell`-section
//   cells; cells holding at least `denseCell` are dense, and 8-connected dense cells form clusters weighed by their sections. A
//   cluster's anchor is the centre of explored ground in a (2*`kernel`+1)-cell window inside it: of the windows within `peak` of
//   the densest, the one nearest the cluster's centre of mass. The heaviest cluster
//   always hosts; another hosts too once it holds `secondMass` sections, and each move picks a host weighted by mass;
// - the settled ring is the largest radius around the anchor within which at least `fill` of the land is explored (open water
//   left out, read with one sea-level sample a section, landscape version `ground`), measured on `rays` rays, at most
//   `sampleCap` samples and never beyond `rMax`;
// - the Mouth goes out from the ring's edge by v3's own distance (`near`, `farther` a Mouth up to `nearCap`, up to `spread`
//   more), in the ring's thinnest-explored sector (`sectors` arcs, explored share within `arc` of the edge, plus `repeat` for each
//   old Mouth or town already out past the ring in that sector; ties by the seed),
//   and never nearer the anchor (Chebyshev) than v3's minimum for that Mouth from the origin. v3's exclusions hold (open sea and
//   castles at `ground`, Ember Refuge within `refugeClear`, old Mouths, towns, `minStep` from the Mouth it left); `perSector`
//   tries a sector and `tries` in all, then the v3 rule.
// The place is worked out once, when the Mouth moves, and stored (net.coordinate), so a reload or an exact resume never moves it.
// The rule is pinned per journey (relayNetwork.mouthRule): a network made from this release, or a journey loaded under it
// (types.ts migrateSave, ensureMouthRule), takes v4 for its next move; one pinned at 3 keeps mouthCoordinateV3 byte for byte.
// From MOUTH v5 the current rule is 5 (a journey at 4 moves up on load); a network at 4 still places by v4 byte for byte.
export const MOUTH_RULE = { version: 5 }; // MOUTH v5 (below) from 2026-12-18's second pass
export const MOUTH_V4 = {
  near: MOUTH_V3.near, farther: MOUTH_V3.farther, nearCap: MOUTH_V3.nearCap, spread: MOUTH_V3.spread, // v3's walk, from the ring's edge
  minStep: MOUTH_V3.minStep, ground: MOUTH_V3.ground, refugeClear: 2, tries: 48, perSector: 12,
  cell: 8, kernel: 1, denseCell: 16, peak: .75, secondMass: 1000, maxAnchors: 3, readCap: 200000, // the anchor
  fill: .6, rays: 48, sectors: 8, rMax: 320, sampleCap: 1600, arc: 20, repeat: .15, // the settled ring and its thinnest arc
};
export function ensureMouthRule(save) {
  const net = save?.relayNetwork; if (!net || typeof net !== "object") return save;
  // A missing or invalid rule, or one a journey was given automatically by an earlier release (4 and up, below the current), takes
  // the current rule; 3 (only ever a pin) is kept, and so is a rule above the current one (a later release's).
  const r = net.mouthRule;
  if (!(Number.isInteger(r) && r >= 3) || (r >= 4 && r < MOUTH_RULE.version)) net.mouthRule = MOUTH_RULE.version;
  return save;
}
// Explored sections counted per coarse cell (one pass, at most `readCap` sections).
function territoryCells(save) {
  const C = MOUTH_V4.cell, cells = new Map(), ex = save?.explored && typeof save.explored === "object" ? save.explored : {}; let n = 0;
  for (const k in ex) {
    if (n >= MOUTH_V4.readCap) break; if (!ex[k]) continue;
    const i = k.indexOf(","), x = Number(k.slice(0, i)), y = Number(k.slice(i + 1)); if (i < 0 || !Number.isInteger(x) || !Number.isInteger(y)) continue;
    n++; const cx = Math.floor(x / C), cy = Math.floor(y / C), ck = `${cx},${cy}`;
    let c = cells.get(ck); if (!c) cells.set(ck, (c = { cx, cy, n: 0, sx: 0, sy: 0 })); c.n++; c.sx += x; c.sy += y;
  }
  return { cells, n };
}
const cellOrder = (a, b) => b.n - a.n || (Math.abs(a.cx) + Math.abs(a.cy)) - (Math.abs(b.cx) + Math.abs(b.cy)) || a.cx - b.cx || a.cy - b.cy;
// The dense clusters' anchors, heaviest first: [{ rx, ry, mass }].
function territoryAnchors({ cells }) {
  const V = MOUTH_V4, K = V.kernel, all = [...cells.values()], dense = all.filter((c) => c.n >= V.denseCell);
  const win = (c) => { let n = 0, sx = 0, sy = 0; for (let dy = -K; dy <= K; dy++) for (let dx = -K; dx <= K; dx++) { const q = cells.get(`${c.cx + dx},${c.cy + dy}`); if (q) { n += q.n; sx += q.sx; sy += q.sy; } } return { n, sx, sy }; };
  const comps = [];
  if (!dense.length) { if (all.length) comps.push(all); }
  else { const seen = new Set(), isDense = (k) => (cells.get(k)?.n || 0) >= V.denseCell;
    for (const c of dense) { const k0 = `${c.cx},${c.cy}`; if (seen.has(k0)) continue; seen.add(k0); const comp = [], stack = [c];
      while (stack.length) { const q = stack.pop(); comp.push(q); for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const k = `${q.cx + dx},${q.cy + dy}`; if (!seen.has(k) && isDense(k)) { seen.add(k); stack.push(cells.get(k)); } } }
      comps.push(comp); } }
  const anchors = comps.map((comp) => {
    // The densest windows (within `peak` of the densest), and of those the one nearest the cluster's centre of mass, so ground
    // explored evenly anchors at its middle and a dense core still wins over a thin spread.
    const ws = comp.map((c) => win(c)), top = ws.reduce((t, w) => Math.max(t, w.n), 0), mass = comp.reduce((t, c) => t + c.n, 0);
    const mx = comp.reduce((t, c) => t + c.sx, 0) / mass, my = comp.reduce((t, c) => t + c.sy, 0) / mass;
    let best = null, bw = null, bd = Infinity;
    comp.forEach((c, i) => { const w = ws[i]; if (w.n < top * V.peak) return; const d = Math.hypot(w.sx / w.n - mx, w.sy / w.n - my); if (d < bd - 1e-9 || (Math.abs(d - bd) <= 1e-9 && cellOrder(c, best) < 0)) { best = c; bw = w; bd = d; } });
    return { rx: Math.round(bw.sx / bw.n), ry: Math.round(bw.sy / bw.n), mass };
  });
  anchors.sort((a, b) => b.mass - a.mass || a.rx - b.rx || a.ry - b.ry);
  return anchors.slice(0, V.maxAnchors).map((a, i) => ({ ...a, host: i === 0 || a.mass >= V.secondMass }));
}
// The settled ring around one anchor, and the explored share of each sector within `arc` of its edge.
function settledRing(save, a, cells, glance) {
  const V = MOUTH_V4, C = V.cell, ex = save?.explored || {};
  let far = 0; for (const c of cells.values()) far = Math.max(far, Math.hypot(Math.max(Math.abs(c.cx * C - a.rx), Math.abs(c.cx * C + C - a.rx)), Math.max(Math.abs(c.cy * C - a.ry), Math.abs(c.cy * C + C - a.ry))));
  const reach = Math.min(V.rMax, Math.ceil(far)), outer = reach + V.arc, dr = Math.max(1, Math.ceil(V.rays * outer / V.sampleCap)), steps = Math.ceil(outer / dr), S = V.sectors;
  const E = new Float64Array(steps), L = new Float64Array(steps), sE = new Float64Array(S * steps), sL = new Float64Array(S * steps);
  let samples = 0;
  for (let k = 0; k < V.rays; k++) {
    const t = (k + .5) / V.rays * Math.PI * 2, cos = Math.cos(t), sin = Math.sin(t), s = Math.floor(k * S / V.rays);
    for (let i = 0; i < steps; i++) {
      const rho = (i + 1) * dr - (k * 7) % dr, x = Math.round(a.rx + rho * cos), y = Math.round(a.ry + rho * sin), seen = !!ex[`${x},${y}`]; samples++;
      if (!seen && glance(x, y)) continue;
      L[i] += rho; sL[s * steps + i] += rho; if (seen) { E[i] += rho; sE[s * steps + i] += rho; }
    }
  }
  let ce = 0, cl = 0, r = 0;
  for (let i = 0; i < steps; i++) { ce += E[i]; cl += L[i]; const rho = (i + 1) * dr; if (rho <= reach && cl > 0 && ce / cl >= V.fill) r = rho; }
  const cov = [];
  for (let s = 0; s < S; s++) { let e = 0, l = 0; for (let i = 0; i < steps; i++) { const rho = (i + 1) * dr; if (rho < r - V.arc || rho > r + V.arc) continue; e += sE[s * steps + i]; l += sL[s * steps + i]; } cov.push(l > 0 ? Math.round(e / l * 1000) / 1000 : null); }
  // MOUTH v5: the settled ground's edge, the farthest radius whose own band (three steps) is still `edgeFill` explored.
  let edge = 0; for (let i = 0; i < steps; i++) { const rho = (i + 1) * dr; if (rho > reach) break; let e = 0, l = 0; for (let j = Math.max(0, i - 1); j <= Math.min(steps - 1, i + 1); j++) { e += E[j]; l += L[j]; } if (l > 0 && e / l >= MOUTH_V5.edgeFill) edge = rho; }
  return { r, cov, dr, samples, edge };
}
// The journey's settled territory: { anchors: [{ rx, ry, mass, host, r, cov }], explored, samples, seaChecks }. Rings are measured
// for the hosting anchors only. Bounded: one pass over explored sections, at most `sampleCap` samples per hosting anchor.
export function mouthTerritory(save) {
  const V = MOUTH_V4, seed = save?.seed, info = territoryCells(save), sea = new Map(); let seaChecks = 0;
  const glance = (x, y) => { const k = `${x},${y}`; let v = sea.get(k); if (v === undefined) { seaChecks++; v = openSeaGlance(seed, x, y, V.ground); sea.set(k, v); } return v; };
  let samples = 0;
  const anchors = territoryAnchors(info).map((a) => { if (!a.host) return { ...a, r: null, cov: null }; const ring = settledRing(save, a, info.cells, glance); samples += ring.samples; return { ...a, r: ring.r, cov: ring.cov, edge: ring.edge }; });
  return { anchors, explored: info.n, samples, seaChecks };
}
// The Atlas Territory overlay's caption for one anchor (main.ts drawAtlasTerritory).
export const territoryCaption = (a) => `Settled · ${a.r || 0} sections`;
// The anchor Mouth number `mouth` goes out from: the only host, or one of several chosen by the seed, weighted by mass.
export function mouthHost(seed, mouth, territory) {
  const hosts = territory.anchors.filter((a) => a.host); if (hosts.length < 2) return hosts[0] || null;
  let h = hashSeed(`${seed}:listener-mouth:v4:${mouth}:anchor`) % hosts.reduce((t, a) => t + a.mass, 0);
  for (const a of hosts) { if (h < a.mass) return a; h -= a.mass; }
  return hosts[0];
}
// Where a v4 Mouth stands after `mouth` Mouths: see MOUTH_V4. `territory` may be passed in when already measured.
export function mouthCoordinateV4(save, mouth, previous = null, avoid = [], territory = mouthTerritory(save)) {
  const V = MOUTH_V4, seed = save.seed, host = mouthHost(seed, mouth, territory);
  if (!host) return mouthCoordinateV3(seed, mouth, previous, avoid);
  const tie = (s) => hashSeed(`${seed}:listener-mouth:v4:${mouth}:sector:${s}`), score = host.cov.map((c) => (c == null ? 2 : c));
  // Each Mouth already out past the ring in a sector (the one it left, older Mouths, towns) counts `repeat` against it, so the
  // Mouths go round the ring instead of returning to one thin side a narrow road to the last Mouth hardly fills.
  const marked = new Set();
  for (const q of [previous, ...avoid]) { if (!q || marked.has(`${q.rx},${q.ry}`)) continue; marked.add(`${q.rx},${q.ry}`); const dx = q.rx - host.rx, dy = q.ry - host.ry; if (Math.hypot(dx, dy) <= host.r) continue;
    const t = Math.atan2(dy, dx); score[Math.floor((t < 0 ? t + Math.PI * 2 : t) / (Math.PI * 2) * V.sectors) % V.sectors] += V.repeat; }
  const order = score.map((c, s) => s).sort((a, b) => score[a] - score[b] || tie(a) - tie(b));
  const nearM = Math.min(V.nearCap, V.near + V.farther * Math.max(0, mouth)), taken = new Set(avoid.map((q) => `${q.rx},${q.ry}`));
  const out = (v) => Math.sign(v) * Math.ceil(Math.abs(v) - 1e-9);
  let k = 0;
  for (const s of order) for (let j = 0; j < V.perSector && k < V.tries; j++, k++) {
    const c = hashSeed(`${seed}:listener-mouth:v4:${mouth}:${k}`), t = (s + ((c % 1024) + .5) / 1024) / V.sectors * Math.PI * 2, d = host.r + nearM + (c >>> 10) % V.spread;
    let dx = d * Math.cos(t), dy = d * Math.sin(t); const cheb = Math.max(Math.abs(dx), Math.abs(dy)); if (cheb < nearM) { dx *= nearM / cheb; dy *= nearM / cheb; }
    const at = { rx: host.rx + out(dx), ry: host.ry + out(dy) };
    if (Math.abs(at.rx) + Math.abs(at.ry) <= V.refugeClear) continue;
    if (previous && Math.abs(at.rx - previous.rx) + Math.abs(at.ry - previous.ry) < V.minStep) continue;
    if (taken.has(`${at.rx},${at.ry}`) || castleSection(seed, at.rx, at.ry) || openSeaSection(seed, at.rx, at.ry, V.ground)) continue;
    return at;
  }
  return mouthCoordinateV3(seed, mouth, previous, avoid);
}
// MOUTH v5 (Tim, 2026-12-18, the second pass: "the mouths don't always have to expand the territory... they can be in areas within
// the territory... until that area gets filled up. And then... the mouth will be started farther out"; "it's fine that the mouth is
// far away from the center of the cluster... as long as it's not like a 200 square walk... from the nearest... waypoint... the
// other rule like 40... was pretty good"). Over v4's territory (same anchor, host and ring):
// - inside first: `innerSamples` points spread evenly over the host's inner disc (out to the settled ground's edge, the farthest
//   radius whose own band is still `edgeFill` explored, at most `innerMax`) read which land is still unexplored (open water by the same one-sample glance as the ring). While
//   at least `innerOpen` of that land is unexplored, the Mouth stands on one of those unexplored land points;
// - otherwise, or when no inner point fits, past the ring's edge: `perSector` points a sector `outMin`..`outMax` beyond the ring;
// - the walk: a Mouth's distance to the nearest activated Wayglass (save.checkpoints, Ember Refuge among them) is at least
//   `wayMin` and at most `wayMax`, and within `aimLo`..`aimHi` where it can be (the nearer that band, the better);
// - sectors (v4's `sectors`, explored share of the inner disc, or of the ring's edge outside, plus v4's `repeat` per old Mouth or
//   town already in the sector) are taken thinnest first; ties by the seed;
// - v3's and v4's exclusions hold (open sea and castles at `ground`, Ember Refuge within `refugeClear`, old Mouths, towns,
//   `minStep` from the Mouth it left). Relaxed in order: the sector preference (any sector), then inside first (outside), then v4.
// Worked out once when the Mouth moves, from the save as it is, and stored, like v4. `mouthPlanV5` also returns how it chose.
export const MOUTH_V5 = {
  wayMin: 35, aimLo: 40, aimHi: 80, wayMax: 100, // the walk from the nearest activated Wayglass, in sections (straight line)
  innerOpen: .15, innerSamples: 600, innerMax: 200, edgeFill: .5, // inside first, while at least `innerOpen` of the inner disc's land is unexplored
  outMin: 8, outMax: 110, perSector: 24, // past the ring's edge
  wayglassCap: 4000, // activated Wayglasses read
};
const sectorOf = (dx, dy, S) => { const t = Math.atan2(dy, dx); return Math.floor((t < 0 ? t + Math.PI * 2 : t) / (Math.PI * 2) * S) % S; };
export function activeWayglasses(save) {
  const out = []; for (const c of Object.values(save?.checkpoints && typeof save.checkpoints === "object" ? save.checkpoints : {})) { if (out.length >= MOUTH_V5.wayglassCap) break; if (c && Number.isInteger(c.rx) && Number.isInteger(c.ry)) out.push({ rx: c.rx, ry: c.ry }); }
  if (!out.length) out.push({ rx: 0, ry: 0 }); // Ember Refuge
  return out;
}
const nearestWalk = (ways, x, y) => { let d = Infinity; for (const w of ways) { const q = Math.hypot(x - w.rx, y - w.ry); if (q < d) d = q; } return d; };
export function mouthPlanV5(save, mouth, previous = null, avoid = [], territory = mouthTerritory(save)) {
  const V = MOUTH_V5, V4 = MOUTH_V4, seed = save.seed, S = V4.sectors, host = mouthHost(seed, mouth, territory), ex = save?.explored || {};
  const fallback = (why) => ({ at: mouthCoordinateV4(save, mouth, previous, avoid, territory), phase: "v4", why, host, inner: null, candidates: [] });
  if (!host) return fallback("no territory");
  const ways = activeWayglasses(save), taken = new Set(avoid.map((q) => `${q.rx},${q.ry}`)), H = (tag) => hashSeed(`${seed}:listener-mouth:v5:${mouth}:${tag}`);
  const sea = new Map(), glance = (x, y) => { const k = `${x},${y}`; let v = sea.get(k); if (v === undefined) { v = openSeaGlance(seed, x, y, V4.ground); sea.set(k, v); } return v; };
  const walkScore = (d) => (d < V.aimLo ? V.aimLo - d : d > V.aimHi ? d - V.aimHi : 0);
  const fits = (p) => { // every rule but the full sea test (asked last, for the one chosen)
    if (Math.abs(p.rx) + Math.abs(p.ry) <= V4.refugeClear || taken.has(`${p.rx},${p.ry}`)) return false;
    if (previous && Math.abs(p.rx - previous.rx) + Math.abs(p.ry - previous.ry) < V4.minStep) return false;
    p.walk = nearestWalk(ways, p.rx, p.ry); return p.walk >= V.wayMin && p.walk <= V.wayMax && !castleSection(seed, p.rx, p.ry);
  };
  const marks = (score, inside, R) => { const seen = new Set(); for (const q of [previous, ...avoid]) { if (!q || seen.has(`${q.rx},${q.ry}`)) continue; seen.add(`${q.rx},${q.ry}`); const d = Math.hypot(q.rx - host.rx, q.ry - host.ry); if (inside ? d > R : d <= host.r) continue; score[sectorOf(q.rx - host.rx, q.ry - host.ry, S)] += V4.repeat; } return score; };
  // Take the candidates sector by sector (thinnest first), and in each the best walk (ties by the seed); the first that is not open sea.
  const choose = (cands, score) => {
    const order = score.map((c, i) => i).sort((a, b) => score[a] - score[b] || H(`sector:${a}`) - H(`sector:${b}`));
    for (const s of order) { const list = cands.filter((p) => p.sector === s).sort((a, b) => walkScore(a.walk) - walkScore(b.walk) || a.h - b.h);
      for (const p of list) if (!openSeaSection(seed, p.rx, p.ry, V4.ground)) return { rx: p.rx, ry: p.ry, sector: s, preferred: s === order[0] }; }
    return null;
  };
  // Inside first.
  const R = Math.min(V.innerMax, host.edge || host.r || 0), landN = new Float64Array(S), seenN = new Float64Array(S), inner = [], keys = new Set();
  let land = 0, open = 0;
  for (let i = 0; i < V.innerSamples; i++) {
    const h = H(`in:${i}`), t = (h % 4096) / 4096 * Math.PI * 2, rho = R * Math.sqrt((((h >>> 12) % 4096) + .5) / 4096);
    const p = { rx: host.rx + Math.round(rho * Math.cos(t)), ry: host.ry + Math.round(rho * Math.sin(t)), h }, k = `${p.rx},${p.ry}`;
    const seen = !!ex[k]; if (!seen && glance(p.rx, p.ry)) continue;
    const s = sectorOf(p.rx - host.rx, p.ry - host.ry, S); land++; landN[s]++; if (seen) { seenN[s]++; continue; }
    open++; if (keys.has(k)) continue; keys.add(k); p.sector = s; if (fits(p)) inner.push(p);
  }
  const openShare = land ? open / land : 0, innerInfo = { R, openShare, cov: [...landN].map((l, s) => (l ? Math.round(seenN[s] / l * 1000) / 1000 : null)) };
  if (openShare >= V.innerOpen && inner.length) {
    const c = choose(inner, marks(innerInfo.cov.map((c) => (c == null ? 2 : c)), true, R));
    if (c) return { at: { rx: c.rx, ry: c.ry }, phase: "inside", sector: c.sector, preferred: c.preferred, host, inner: innerInfo, candidates: inner };
  }
  // Past the ring's edge.
  const outer = [];
  for (let s = 0; s < S; s++) for (let j = 0; j < V.perSector; j++) {
    const h = H(`out:${s}:${j}`), t = (s + ((h % 1024) + .5) / 1024) / S * Math.PI * 2, d = (host.r || 0) + V.outMin + (h >>> 10) % (V.outMax - V.outMin + 1);
    const p = { rx: host.rx + Math.round(d * Math.cos(t)), ry: host.ry + Math.round(d * Math.sin(t)), h, sector: s };
    if (fits(p)) outer.push(p);
  }
  const c = choose(outer, marks(host.cov.map((c) => (c == null ? 2 : c)), false));
  if (c) return { at: { rx: c.rx, ry: c.ry }, phase: "outside", sector: c.sector, preferred: c.preferred, host, inner: innerInfo, candidates: outer };
  return fallback("nothing fits the walk");
}
export const mouthCoordinateV5 = (save, mouth, previous = null, avoid = [], territory = mouthTerritory(save)) => mouthPlanV5(save, mouth, previous, avoid, territory).at;
// v3: the Mouth moves. The old Mouth joins pastMouths (it keeps its town); a compass or a pick set on it follows to the new one.
function moveMouthV3(save, f, net) {
  // `felled` (2026-11-26): whether a Listener fell at the Mouth it leaves; hometowns.ts grantTowns raises no town at a Mouth
  // recorded `felled: false` (an entry without the field, from before, keeps the old rule).
  const felled = int0(f.atMouth) > 0 || (!!f.quiet && !!f.moves), old = { rx: net.coordinate.rx, ry: net.coordinate.ry, felled }, past = Array.isArray(net.pastMouths) ? net.pastMouths : [];
  const avoid = [...past, old, ...(Array.isArray(save.hometowns?.towns) ? save.hometowns.towns : [])];
  f.mouth++; f.quiet = false; f.moves = false; f.atMouth = 0; f.returns = int0(f.returns) + 1; f.relaysAt = answeredRelays(save);
  net.pastMouths = [...past, old].slice(-8); // (towns keep every older Mouth: silentMouthAt)
  if (net.mouthRule >= 5) { // MOUTH v5: inside the territory first, within a walk of a Wayglass
    const t = mouthTerritory(save), plan = mouthPlanV5(save, f.mouth, old, avoid, t);
    net.coordinate = plan.at; net.mouthTerritory = { mouth: f.mouth, rule: 5, phase: plan.phase, anchors: t.anchors.filter((a) => a.host).map((a) => ({ rx: a.rx, ry: a.ry, r: a.r, mass: a.mass })) };
  } else if (net.mouthRule >= 4) { // MOUTH v4: from the journey's settled territory (the host anchor and its ring are kept for the record)
    const t = mouthTerritory(save), c = mouthCoordinateV4(save, f.mouth, old, avoid, t);
    net.coordinate = c; net.mouthTerritory = { mouth: f.mouth, rule: 4, anchors: t.anchors.filter((a) => a.host).map((a) => ({ rx: a.rx, ry: a.ry, r: a.r, mass: a.mass })) };
  } else net.coordinate = mouthCoordinateV3(save.seed, f.mouth, old, avoid);
  const n = answeredRelays(save); while (f.moveAt <= n) f.moveAt += LISTENER_CYCLE.moveRelays;
  const g = save.guidance && typeof save.guidance === "object" ? save.guidance : null, at = (q) => q && q.rx === old.rx && q.ry === old.ry;
  if (g && ((at(g.pin) && MOUTH_PINS.includes(g.pin.name)) || g.pick === `${old.rx},${old.ry}`)) // a new object, so main.ts syncGuidance picks it up
    save.guidance = { ...g, ...(at(g.pin) ? { pin: { ...g.pin, rx: net.coordinate.rx, ry: net.coordinate.ry } } : {}), ...(g.pick === `${old.rx},${old.ry}` ? { pick: `${net.coordinate.rx},${net.coordinate.ry}` } : {}) };
  return { rx: net.coordinate.rx, ry: net.coordinate.ry, moved: true, from: { rx: old.rx, ry: old.ry, felled, town: felled || (Array.isArray(save.hometowns?.towns) && save.hometowns.towns.some((t) => t.rx === old.rx && t.ry === old.ry)) } };
}
export const MOUTH_PINS = ["The Array Mouth", "The Far Array"]; // the names the Journal and Paths pin the Mouth by
// Called after a relay answers: once enough have since the Listener left, a Listener enters the corridor again: at the same
// Mouth while its Gate is locked, or (`moves`, the Gate unlocked) at a new Mouth the line gives. Returns { rx, ry, moved }, or null.
export function listenerReturns(save) {
  { const f = ensureFarArray(save), net = save.relayNetwork;
    if (f.cycle >= 3) { // v3: the Mouth moves every `moveRelays` relays; a return a v2 journey was owed comes to the Mouth it has now
      if (!net?.coordinate || f.moveAt == null) return null;
      if (answeredRelays(save) >= f.moveAt) return moveMouthV3(save, f, net);
      if (f.quiet && !f.moves && relaysLeft(save, f) === 0) { f.quiet = false; f.returns = int0(f.returns) + 1; return { rx: net.coordinate.rx, ry: net.coordinate.ry, moved: false }; }
      return null;
    } }
  if (relaysUntilReturn(save) > 0) return null; // (it renormalises save.farArray, so read `f` after)
  const f = ensureFarArray(save), net = save.relayNetwork;
  if (!f.quiet || !net?.coordinate) return null;
  if (!f.moves) { f.quiet = false; f.returns = int0(f.returns) + 1; return { rx: net.coordinate.rx, ry: net.coordinate.ry, moved: false }; }
  const old = { rx: net.coordinate.rx, ry: net.coordinate.ry };
  f.mouth++; f.quiet = false; f.moves = false; f.atMouth = 0; f.returns = int0(f.returns) + 1; net.pastMouths = [...(Array.isArray(net.pastMouths) ? net.pastMouths : []), old].slice(-8);
  net.coordinate = listenerCoordinate(save.seed, f.mouth, old);
  return { rx: net.coordinate.rx, ry: net.coordinate.ry, moved: true };
}
// An old Mouth: one the Listener has left (pastMouths keeps the last 8), or (2026-11-05) any Mouth town, so the oldest towns keep
// their Mouth, its runs and its Descent however many times the Listener has moved.
export const silentMouthAt = (save, rx, ry) => ((save?.relayNetwork?.pastMouths || []).some((c) => c.rx === rx && c.ry === ry) || (save?.hometowns?.towns || []).some((t) => t.mouth && t.rx === rx && t.ry === ry)) && !arrayMouthAt(save, rx, ry);
// Where the Listener's cycle stands, for the Journal and tests: the Gate's pieces, the seals (only while `sealsCall`), whether
// the Listener waits, is away from a Mouth that stays, or the Gate is unlocked and the next Mouth is not yet known.
export function listenerCycle(save) {
  const f = ensureFarArray(save), c = save.relayNetwork?.coordinate, known = !!c && (f.cycle >= 3 || !(f.quiet && f.moves));
  return { cycle: f.cycle, movesIn: relaysUntilMoveOf(save, f), gate: f.gate, pieces: f.toNext, piecesToUnlock: piecesToUnlock(f.gate), seals: f.pieces, sealsNeeded: sealsNeeded(f.gate), quiet: f.quiet, relaysToMove: relaysUntilReturn(save), mouth: f.mouth,
    state: !c ? "noCoordinate" : f.quiet ? (f.moves && f.cycle < 3 ? "unlocked" : "away") : "waits", moves: f.moves, atMouth: f.atMouth, coordinate: known ? { rx: c.rx, ry: c.ry } : null };
}
export function chooseBoon(save, id) { const f = ensureFarArray(save); if (!f.offer.includes(id)) return false; f.boons.push(id); f.offer = []; return true; }
export function chooseEnding(save, ending) { const f = ensureFarArray(save); if (!f.endingPending || !["close", "open"].includes(ending)) return false; f.ending = ending; f.endingPending = false; return true; }
// Summed boon effects for characterStats.
export function boonTotals(save) {
  const t = { melee: 0, magic: 0, hp: 0, guard: 0, speed: 0, stamina: 0 };
  for (const id of save?.farArray?.boons || []) for (const k of Object.keys(t)) t[k] += BOONS[id]?.[k] || 0;
  return t;
}
