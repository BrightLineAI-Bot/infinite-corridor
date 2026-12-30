// The Transit Lattice (release 363; Tim, 2026-10-23: "after infinite 3, you get... [a Transit Lattice] that lets you mix...
// passive abilities... an echo ability or one of your arcanum... passive abilities... tied to the gate system... every
// time you complete the gate... you get... [Transit Coordinates]... as many... as... components... to complete the gate + 1
// [for the Listener]... 2 slots for constellation passives, and one slot for echoes... up to... 3 more... and 3 more
// passive echoes... spend [coordinates] to unlock a new... slot... unlocked after [the] Listener quest one time and...
// infinite 3"). The lore is Tim's too: the Lattice bends reality to bridge different eventualities, drawing in the
// coordinates of other Transit Lattices in the Corridor, where that passive also exists, and merging them into yours.
//
// State: save.lattice (additive): `coordinates` to spend, `paidFor` (Listener kills already paid out, or counted), `gatesPaid`
// (Gates unlocked already paid, 2026-11-05), `extra` slots bought
// per kind, and what is set: `passives` (a constellation node id for its primary form, `id:alt` for its secondary) and
// `echoes` (Echo ids). What a passive or Echo set here does is read by constellation.ts (nodeOn/altOn) and echoes.ts
// (activeEchoes); setting one is done there, so this module stays free of both. Balance as data.
import { APERTURE_BANDS, apertureBand, refinementOpen, REFINEMENT } from "./items.js?v=r1545-cdf5071aa66e";
import { piecesNeeded, piecesToUnlock } from "./far-array.js?v=r1545-cdf5071aa66e";

// payPer: "gate" pays each Gate once, when it is unlocked (Tim, 2026-11-05: "the coordinates should come once per gate"), its
// pieces + 1 for the Listener (363's "components + 1"); "kill" is releases 363-759's payment for every Listener kill.
// Tim, 2026-12-27: "Let's do up 9 slots... you're just gonna want to get more. It can cost more": 9 passive slots (2 + 7 bought),
// the four new ones at 7, 8, 9 and 10 coordinates. `costs` runs in buying order, whichever kind is bought. "After you reach one
// thousand squares out, then you can unlock four more slots, similar to... upgrading weapons": bought passive slots past `nearPassive`
// open only once refinement is open (items.ts refinementOpen: a town entered REFINEMENT.distance sections from Ember Refuge).
// Tim, 2026-12-27 ("I need one more passive or Echo slot, so I can put the Stalker's Mist in comfortably"): a fifth Echo slot (1 + 4
// bought), the eleventh purchase, at 11 coordinates.
export const TRANSIT_LATTICE = { openTier: 13, openListeners: 1, base: { passive: 2, echo: 1 }, extra: { passive: 7, echo: 4 }, nearPassive: 3, costs: [4, 4, 5, 5, 6, 6, 7, 8, 9, 10, 11], payPer: "gate" };
export const LATTICE_LORE = "The Transit Lattice bends the air between eventualities. Each Transit Coordinate is the place of another Lattice somewhere in the Corridor, in a history where a different passive was learned; drawn in, it merges with yours, though it was always the same Lattice. So passives from other possibilities can hold in you at once.";
export const KINDS = ["passive", "echo"];

const listenersOf = (save) => Math.max(0, Math.floor(Number(save?.farArray?.listeners) || 0));
// Coordinates a Listener kill pays: the pieces its Gate needed, plus one for the Listener. Gate k was open for kill k.
export const coordinatesFor = (kill) => piecesNeeded(kill) + 1;
// Coordinates the Gate unlocked at tier `gate` pays (payPer "gate"): its pieces, plus one for the Listener.
export const coordinatesForGate = (gate) => piecesToUnlock(gate) + 1;
const gatesUnlocked = (save) => Math.max(1, Math.floor(Number(save?.farArray?.gate) || 1)) - 1;

// Passives that no longer exist, dropped from `passives` wherever a save is read (freshSave, migrateSave): the slot they held is
// free again. Setting a passive costs nothing, so there is nothing to refund. 2026-11-12: the Lumen Carbine passive became the
// Carbine, the Spark Coil's upgraded form (tool-forms.ts CARBINE; items.ts CARBINE_RANK).
export const RETIRED_PASSIVES = Object.freeze(["field:lumen-carbine"]);
export function ensureLattice(save) {
  const l = save.lattice && typeof save.lattice === "object" ? save.lattice : {}, int = (v, max = Infinity) => Math.max(0, Math.min(max, Math.floor(Number(v) || 0)));
  const list = (v) => (Array.isArray(v) ? v : []).filter((q, i, a) => typeof q === "string" && q && a.indexOf(q) === i && !RETIRED_PASSIVES.includes(q));
  const extra = { ...(l.extra && typeof l.extra === "object" ? l.extra : {}), passive: int(l.extra?.passive, TRANSIT_LATTICE.extra.passive), echo: int(l.extra?.echo, TRANSIT_LATTICE.extra.echo) };
  save.lattice = { ...l, coordinates: int(l.coordinates), paidFor: int(l.paidFor), extra, passives: list(l.passives).slice(0, TRANSIT_LATTICE.base.passive + extra.passive), echoes: list(l.echoes).slice(0, TRANSIT_LATTICE.base.echo + extra.echo) };
  save.lattice.gatesPaid = int(l.gatesPaid); // 2026-11-05: Gates already paid for (grantCoordinates)
  grantCoordinates(save);
  return save.lattice;
}
// Pays every Listener kill not yet paid (kills from before this release included). Returns the coordinates added.
function payKills(l, save) { let added = 0; while (l.paidFor < listenersOf(save)) { l.paidFor++; added += coordinatesFor(l.paidFor); } l.coordinates += added; return added; }
// Pays what is owed: every Gate unlocked and not yet paid (payPer "gate"; kills are then only counted, never paid), or every
// unpaid Listener kill (payPer "kill"). Returns the coordinates added.
export function grantCoordinates(save) {
  const l = save.lattice; if (!l) return 0;
  if (TRANSIT_LATTICE.payPer !== "gate") return payKills(l, save);
  // The cut-over (far-array.ts farArray.v2At): kills before it are paid one by one, as they always were (a journey from before
  // the Lattice is paid on load); every Gate unlocked by then counts as paid through those kills. After it, only Gates pay.
  const cut = save.farArray?.v2At || { listeners: listenersOf(save), gate: gatesUnlocked(save) + 1 };
  let added = 0; while (l.paidFor < Math.min(listenersOf(save), cut.listeners)) { l.paidFor++; added += coordinatesFor(l.paidFor); }
  l.paidFor = Math.max(l.paidFor, listenersOf(save)); l.gatesPaid = Math.max(Math.floor(Number(l.gatesPaid) || 0), (Number(cut.gate) || 1) - 1);
  while (l.gatesPaid < gatesUnlocked(save)) { l.gatesPaid++; added += coordinatesForGate(l.gatesPaid); }
  l.coordinates += added;
  return added;
}
// Where the coordinates stand, for every screen that shows them (Tim, 2026-11-30: "I just killed the [Listener] again and I
// didn't get any new coordinates... and it's not showing me how many coordinates I have"). Under payPer "gate" a Listener kill
// locks one piece and pays nothing until its Gate unlocks; this says so, with the count, instead of saying nothing. Pure: reads
// the save as it is (call ensureLattice or grantCoordinates first for what is owed).
export function latticeStanding(save) {
  const l = save?.lattice, held = Math.max(0, Math.floor(Number(l?.coordinates) || 0)), f = save?.farArray;
  const slotsLeft = KINDS.reduce((n, k) => n + Math.max(0, TRANSIT_LATTICE.extra[k] - Math.floor(Number(l?.extra?.[k]) || 0)), 0);
  const gate = Math.max(1, Math.floor(Number(f?.gate) || 1)), need = piecesToUnlock(gate), got = Math.max(0, Math.min(need, Math.floor(Number(f?.toNext) || 0)));
  const perGate = TRANSIT_LATTICE.payPer === "gate", next = perGate ? coordinatesForGate(gate) : coordinatesFor(listenersOf(save) + 1);
  return { held, slotsLeft, cost: slotsLeft ? nextSlotCost(save) : null, perGate, gate, pieces: got, need, piecesLeft: need - got, next };
}
// One line: the count held, what the next coordinates take, and what they buy. `short` for the kill message.
export function latticeCountLine(save, { short = false } = {}) {
  const s = latticeStanding(save), plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
  const held = `${plural(s.held, "Transit Coordinate")} held`;
  const earn = s.perGate ? `Gate ${s.gate} pays ${s.next} when it unlocks (${plural(s.piecesLeft, "more piece")}${short ? "" : ": a Listener felled, or a Gate Revenant horde broken"})` : `the next Listener felled pays ${s.next}`;
  const buy = !s.slotsLeft ? "every Lattice slot is already unlocked" : s.cost == null ? "" : s.held >= s.cost ? `enough for the next slot (${s.cost})` : `the next slot costs ${s.cost}`, cap = (t) => t[0].toUpperCase() + t.slice(1);
  if (short) return `${held}; ${earn}${buy ? `; ${buy}` : ""}.`;
  return `${held}. ${s.perGate ? `Coordinates come once per Gate: ${earn}` : cap(earn)}.${buy ? ` ${cap(buy)}.` : ""}`;
}
export const latticeOpen = (save) => APERTURE_BANDS.indexOf(apertureBand(save?.perception?.aperture || 0)) >= TRANSIT_LATTICE.openTier && listenersOf(save) >= TRANSIT_LATTICE.openListeners;
export function latticeWhy(save) {
  if (latticeOpen(save)) return "";
  const band = APERTURE_BANDS.indexOf(apertureBand(save?.perception?.aperture || 0)) >= TRANSIT_LATTICE.openTier, fell = listenersOf(save) >= TRANSIT_LATTICE.openListeners;
  return `The Transit Lattice opens at the ${APERTURE_BANDS[TRANSIT_LATTICE.openTier].name} band${band ? "" : " (not yet)"} once a Listener has fallen${fell ? "" : " (not yet)"}.`;
}
export const latticeSlots = (save, kind) => TRANSIT_LATTICE.base[kind] + (save?.lattice?.extra?.[kind] || 0);
export const nextSlotCost = (save) => TRANSIT_LATTICE.costs[(save?.lattice?.extra?.passive || 0) + (save?.lattice?.extra?.echo || 0)] ?? null;
// What works now (nothing while the Lattice is closed).
export const latticePassives = (save) => (latticeOpen(save) ? (save.lattice?.passives || []) : []);
export const latticeEchoes = (save) => (latticeOpen(save) ? (save.lattice?.echoes || []) : []);

// The far passive slots (2026-12-27): the next bought passive slot waits for refinement (a town 1000 sections out).
export const farSlotLocked = (save, kind) => kind === "passive" && (save?.lattice?.extra?.passive || 0) >= TRANSIT_LATTICE.nearPassive && !refinementOpen(save);
export const farSlotWhy = () => `The next passive slots open once you have entered a town ${REFINEMENT.distance} sections or more from Ember Refuge.`;
export function unlockSlot(save, kind) {
  const l = ensureLattice(save), cost = nextSlotCost(save);
  if (!KINDS.includes(kind)) return { ok: false, message: "Unknown slot." };
  if (!latticeOpen(save)) return { ok: false, message: latticeWhy(save) };
  if (l.extra[kind] >= TRANSIT_LATTICE.extra[kind]) return { ok: false, message: `The Lattice holds no more ${kind === "echo" ? "Echo" : "passive"} slots.` };
  if (farSlotLocked(save, kind)) return { ok: false, message: farSlotWhy() };
  if (cost === null || l.coordinates < cost) return { ok: false, message: `A new slot takes ${cost} Transit Coordinates (you have ${l.coordinates}).` };
  l.coordinates -= cost; l.extra[kind]++;
  return { ok: true, message: `${cost} coordinates drawn in: the Lattice opens another ${kind === "echo" ? "Echo" : "passive"} slot (${latticeSlots(save, kind)}).` };
}
// Sets or clears `key` in a kind's slots; `check(key)` returns a reason it cannot be set, or "". Used by constellation.ts
// and echoes.ts, which know what a key means.
export function toggleLatticeSlot(save, kind, key, label, check = () => "") {
  const l = ensureLattice(save), list = kind === "echo" ? l.echoes : l.passives;
  if (!latticeOpen(save)) return { ok: false, message: latticeWhy(save) };
  const i = list.indexOf(key);
  if (i >= 0) { list.splice(i, 1); return { ok: true, message: `${label} leaves the Lattice.` }; }
  const why = check(key); if (why) return { ok: false, message: why };
  if (list.length >= latticeSlots(save, kind)) return { ok: false, message: `Every ${kind === "echo" ? "Echo" : "passive"} slot in the Lattice is set. Clear one, or unlock another.` };
  list.push(key);
  return { ok: true, message: `${label} is drawn in from another history: it holds in the Lattice.` };
}
