// The Aperture board (Tim, 2026-12-20: "I've got all these aperture points... I don't know what to do with them"; "backdate it
// all and add keystones too"). A late, endless sink for the constellation points that pile up past the last discipline.
//
// Points: the board spends the SAME constellation points the Spells & Constellation page shows (constellation.ts pointsFree:
// one per POINT_EVERY Aperture, plus grandfathered bonus, less what the constellation holds and less boardSpent here), so every
// point a journey already earned is usable the moment the board opens: nothing is minted, nothing migrates. Constellation and
// board draw from one pool; neither can take it below zero (both check pointsFree before spending, and ensureConstellation
// grandfathers any overspend into bonus, as it always has).
//
// Nodes take endless ranks. Rank r → r + 1 costs `cost.base + floor(cost.step × r)` points, so each rank costs a little more
// than the last: Tim's 8,303 buy a real chunk, never everything. A node with `cap` stops at that value (its last rank is the
// cap's), and the caps sit inside the game's own ceilings (damage reduction through reductionCurve toward DAMAGE_REDUCTION.cap;
// movement never past MOVE_CEILING in all; cooldown and attack speed never past SPEED_CEILING with every other source).
// Keystones are build-defining, bought once each for a large sum, each opened at an Aperture band (`tier`, APERTURE_BANDS).
//
// State: save.apertureBoard = { v, ranks: { [node]: n }, keystones: { [id]: true }, off: { [id]: true } } (additive at schema 14;
// unknown fields kept; ensureApertureBoard, which ensureConstellation runs first on every load, so freshSave and migrateSave
// normalise it). `keystones` is what was bought; `off` the bought ones turned off (Tim, 2026-12-20: "you can change the capstones
// that you have... but respecing the points costs marks"): a keystone toggles on or off anywhere, free, and an off one gives
// neither its effect nor its trade-off. A save from before `off` has every bought keystone on.
// Respec at a shrine (Attune, where the constellation's own respec is) for marks on the curve APERTURE_BOARD.respec
// (base + spent × perPoint): every rank and keystone point comes back.
// Effects go through the existing paths: game.ts armorGlyphBonus (the meals' and marginalia's path: attackDamage, spellDamage,
// hp, attackSpeed, spellCooldown, defense, dodgeCost, damageTaken), characterStats (stamina, movement), awardExperience, the
// kill's drop rolls and the constellation's dodge/kill/tick hooks. No new actor, AI, projectile or array: the afterimage is one
// pending record per game, and the overkill carry is one blow at most every `gap` seconds.
import { APERTURE_BANDS, apertureBand, activeSkill } from "./items.js?v=r1399-f9c53630c076";
import { latticePassives } from "./transit-lattice.js?v=r1399-f9c53630c076";
import { pointsFree } from "./constellation.js?v=r1399-f9c53630c076";
import { unharmablePerson } from "./townsfolk.js?v=r1399-f9c53630c076";

const f = Object.freeze;
export const APERTURE_BOARD = f({
  v: 1,
  openTier: 11, // the Infinite band (Aperture 1,525): past the last discipline and capstone
  respec: f({ base: 200, perPoint: .5 }), // marks, at a shrine: base + spent points × perPoint (8,303 points back: about 4,350 marks)
  steps: f([1, 10, 100]), // the buttons: +1, +10, +100 (a capped node's last button fills it to its cap instead)
  groups: f([["offense", "Offense"], ["defense", "Defense"], ["utility", "Utility"]]),
  // stat: the field it adds to (see boardBonus / boardStat). per: value a rank. cap: the most it can add (omit: endless).
  // unit: how the UI writes it ("%" multiplies by 100; "" is a flat number).
  nodes: f({
    edge: f({ group: "offense", name: "Keen Edge", stat: "attackDamage", per: .01, unit: "%", what: "melee and physical tool damage", cost: f({ base: 2, step: .5 }) }),
    lens: f({ group: "offense", name: "Bright Lens", stat: "spellDamage", per: .01, unit: "%", what: "spell and magic shot damage", cost: f({ base: 2, step: .5 }) }),
    // Dodge pops (Tim, 2026-12-22: "a dodge burst build... should all stack... super powerful"): an "increase" on every dodge
    // pop (game.ts DODGE_BURST), added to every other increase. Nothing on its own: it needs a pop source (Ember Wake, Afterimage,
    // Worm's or Rift Upheaval, Thunder Step).
    wake: f({ group: "offense", name: "Ember Stride", stat: "burstDamage", per: .01, unit: "%", what: "dodge-pop damage (with a pop source)", cost: f({ base: 2, step: .5 }) }),
    tempo: f({ group: "offense", name: "Quick Hand", stat: "attackSpeed", per: .005, cap: .15, unit: "%", what: "faster swings and tool shots", cost: f({ base: 3, step: 1 }) }),
    litany: f({ group: "offense", name: "Short Litany", stat: "spellCooldown", per: .005, cap: .15, unit: "%", what: "shorter spell cooldowns", cost: f({ base: 3, step: 1 }) }),
    root: f({ group: "defense", name: "Deep Root", stat: "hp", per: .01, unit: "%", what: "maximum health", cost: f({ base: 2, step: .5 }) }),
    breath: f({ group: "defense", name: "Long Breath", stat: "stamina", per: 2, unit: "", what: "maximum stamina", cost: f({ base: 2, step: .5 }) }),
    stone: f({ group: "defense", name: "Stone Skin", stat: "defense", per: .005, cap: .15, unit: "%", what: "damage resistance (before the curve toward its 80% cap)", cost: f({ base: 3, step: 1 }) }),
    stride: f({ group: "utility", name: "Far Stride", stat: "move", per: .005, cap: .15, unit: "%", what: "movement speed (never past +60% in all)", cost: f({ base: 3, step: 1 }) }),
    fortune: f({ group: "utility", name: "Lucky Find", stat: "loot", per: .0025, cap: .1, unit: "%", what: "chance of an extra gear drop from a slain foe", cost: f({ base: 4, step: 1 }) }),
    study: f({ group: "utility", name: "Keen Study", stat: "xp", per: .01, cap: .5, unit: "%", what: "experience gained", cost: f({ base: 3, step: 1 }) }),
  }),
  // Keystones: `tier` is the APERTURE_BANDS index that opens it; `cost` points, once. Each has its condition or price in `trade`.
  keystones: f({
    // burst: every dodge pop's increase while it is on (game.ts DODGE_BURST); the afterimage's own strike, a pop of its own, takes
    // the whole shared bonus (Game.dodgePopScale) too.
    afterimage: f({ name: "Lingering Self", tier: 11, cost: 400, delay: .4, radius: 1.5, share: .6, dodgeCost: -.25, burst: .15,
      text: "A dodge leaves an afterimage where it began. A moment later it strikes everything beside it for 60% of a melee blow, grown by every dodge-pop bonus you have (one afterimage at a time); dodge pops deal 15% more.", trade: "Dodges cost 25% more stamina." }),
    // Thunder Step (2026-12-22; pops 2026-12-23): a dodge-pop build's keystone. Every dodge marks up to `targets` different foes
    // within `range` tiles (nearest first, one not already marked); each mark pops `delay` s later (`step` s apart) for base +
    // perLevel × level (a spell's damage), `radius` tiles, staggering `stagger` s. Every dodge pop deals `damage` more and spreads
    // `wider` more. The price is in boardBonus's own fields: dodges cost more stamina, melee and tool blows deal less.
    thunder: f({ name: "Thunder Step", tier: 15, cost: 550, base: 18, perLevel: 1.5, radius: 1.4, targets: 2, range: 5, delay: .45, step: .12, damage: .75, wider: .25, stagger: .3, dodgeCost: -.4, attackDamage: -.15,
      text: "Every dodge marks up to two foes near you; each mark pops a moment later (18 + 1.5 a level, grown by spell damage) and staggers what it hits. Every dodge pop deals 75% more and spreads 25% wider.", trade: "Dodges cost 40% more stamina; your melee and tool blows deal 15% less." }),
    tithe: f({ name: "Ember Tithe", tier: 14, cost: 500, per: 1, max: 6, taken: .1,
      text: "While Ember Form burns, a kill made at full health adds 1 s to it, up to 6 s a cast.", trade: "You take 10% more damage while Ember Form burns." }),
    chorus: f({ name: "Lattice Chorus", tier: 17, cost: 600, per: .04, max: 6,
      text: "Each Lattice passive you have slotted adds 4% to all your damage: melee, tools and spells (6 at most count).", trade: "Only slotted Lattice passives count; with none slotted it does nothing." }),
    overflow: f({ name: "Overflowing Blow", tier: 20, cost: 800, share: .5, reach: 3, gap: .25,
      text: "When a blow kills, half the damage left over carries to the nearest foe within 3 tiles.", trade: "A carried blow never carries again, and at most one carries every quarter second." }),
    glass: f({ name: "Glass Aperture", tier: 21, cost: 1000, damage: .3, hp: -.3,
      text: "+30% to all your damage.", trade: "30% less maximum health." }),
  }),
});
// Movement and the two speeds never pass these with every source together (benders-gourd.js?v=r1399-f9c53630c076's Slipstream ceiling is the same .6;
// ascetic-headdress.ts ASCETIC.ground.speedCap .6): the board fills the room under them, and never more.
export const MOVE_CEILING = .6, SPEED_CEILING = .6;
export const NODE_IDS = Object.keys(APERTURE_BOARD.nodes), KEYSTONE_IDS = Object.keys(APERTURE_BOARD.keystones);

// ---------------------------------------------------------------- state
export function ensureApertureBoard(save) {
  const b = save.apertureBoard && typeof save.apertureBoard === "object" && !Array.isArray(save.apertureBoard) ? save.apertureBoard : {};
  const ranks = {}, keys = {};
  for (const id of NODE_IDS) { const n = Math.floor(Number(b.ranks?.[id]) || 0), max = maxRank(id); if (n > 0) ranks[id] = Math.min(n, max); }
  for (const [id, r] of Object.entries(b.ranks || {})) if (!APERTURE_BOARD.nodes[id] && Number(r) > 0) ranks[id] = Math.floor(Number(r)); // a node a later release adds: kept (and counted) untouched
  for (const id of Object.keys(b.keystones || {})) if (b.keystones[id] === true) keys[id] = true;
  const off = {}; if (b.off && typeof b.off === "object") for (const id of Object.keys(b.off)) if (b.off[id] === true && keys[id]) off[id] = true; // only a bought keystone can be off
  save.apertureBoard = { ...b, v: APERTURE_BOARD.v, ranks, keystones: keys, off };
  return save;
}
const board = (save) => save?.apertureBoard || null;
export const nodeRank = (save, id) => Math.max(0, Math.floor(Number(board(save)?.ranks?.[id]) || 0));
export const keystoneOwned = (save, id) => board(save)?.keystones?.[id] === true && !!APERTURE_BOARD.keystones[id];
// Bought and not turned off: the only state that gives a keystone's effect and its trade-off.
export const keystoneOn = (save, id) => keystoneOwned(save, id) && board(save)?.off?.[id] !== true;
// Free, anywhere: turn a bought keystone off or back on (its points stay spent).
export function toggleKeystone(save, id) {
  const K = APERTURE_BOARD.keystones[id];
  if (!K) return { ok: false, message: "Unknown keystone." };
  ensureApertureBoard(save);
  if (!keystoneOwned(save, id)) return { ok: false, message: `${K.name} is not yours yet.` };
  const off = save.apertureBoard.off;
  if (off[id]) { delete off[id]; return { ok: true, on: true, message: `${K.name} is on.` }; }
  off[id] = true; return { ok: true, on: false, message: `${K.name} is off: no effect, no trade-off.` };
}
export const maxRank = (id) => { const n = APERTURE_BOARD.nodes[id]; return n?.cap ? Math.round(n.cap / n.per) : Infinity; };
// The cost of rank r → r + 1, and of `k` more ranks from rank r.
export const rankCost = (id, r) => { const c = APERTURE_BOARD.nodes[id]?.cost; return c ? c.base + Math.floor(c.step * Math.max(0, r)) : Infinity; };
export function ranksCost(id, from, k) { let n = 0; for (let i = 0; i < k; i++) n += rankCost(id, from + i); return n; }
// Everything the board holds, in points (a rank or keystone a later release adds counts at this release's price if known, else 0).
export function boardSpent(save) {
  const b = board(save); if (!b) return 0;
  let n = 0;
  for (const id of NODE_IDS) { const r = nodeRank(save, id); if (r) n += ranksCost(id, 0, r); }
  for (const id of KEYSTONE_IDS) if (b.keystones?.[id] === true) n += APERTURE_BOARD.keystones[id].cost;
  return n;
}
export const bandIndex = (save) => APERTURE_BANDS.indexOf(apertureBand(Number(save?.perception?.aperture) || 0));
export const boardOpen = (save) => bandIndex(save) >= APERTURE_BOARD.openTier;
export const keystoneOpen = (save, id) => bandIndex(save) >= (APERTURE_BOARD.keystones[id]?.tier ?? Infinity);
export const nodeValue = (save, id) => { const n = APERTURE_BOARD.nodes[id]; if (!n) return 0; const v = nodeRank(save, id) * n.per; return n.cap ? Math.min(n.cap, v) : v; };

// ---------------------------------------------------------------- spending
// Buy up to `k` ranks of a node: as many as the free points and its cap allow (at least one, or nothing).
export function buyRanks(save, id, k = 1) {
  const n = APERTURE_BOARD.nodes[id];
  if (!n) return { ok: false, message: "Unknown node.", bought: 0 };
  if (!boardOpen(save)) return { ok: false, message: `The Aperture board opens at ${APERTURE_BANDS[APERTURE_BOARD.openTier].name}.`, bought: 0 };
  ensureApertureBoard(save);
  const room = maxRank(id) - nodeRank(save, id);
  if (room <= 0) return { ok: false, message: `${n.name} is at its cap.`, bought: 0 };
  let free = pointsFree(save), bought = 0, spent = 0, r = nodeRank(save, id);
  const want = Math.max(1, Math.min(Math.floor(Number(k) || 1), room));
  while (bought < want) { const c = rankCost(id, r); if (c > free) break; free -= c; spent += c; r++; bought++; }
  if (!bought) return { ok: false, message: `${n.name} rank ${r + 1} needs ${rankCost(id, r)} points (${pointsFree(save)} free).`, bought: 0 };
  save.apertureBoard.ranks[id] = r;
  return { ok: true, message: `${n.name} rank ${r} (${bought} rank${bought === 1 ? "" : "s"} for ${spent} points).`, bought, spent };
}
export function buyKeystone(save, id) {
  const K = APERTURE_BOARD.keystones[id];
  if (!K) return { ok: false, message: "Unknown keystone." };
  ensureApertureBoard(save);
  if (keystoneOwned(save, id)) return { ok: false, message: `${K.name} is already yours.` };
  if (!keystoneOpen(save, id)) return { ok: false, message: `${K.name} opens at ${APERTURE_BANDS[K.tier].name} (Aperture ${APERTURE_BANDS[K.tier].threshold.toLocaleString("en-US")}).` };
  const free = pointsFree(save);
  if (free < K.cost) return { ok: false, message: `${K.name} needs ${K.cost} points (${free} free).` };
  save.apertureBoard.keystones[id] = true;
  return { ok: true, message: `${K.name} is set in the board.` };
}
// At a shrine only (the caller passes whether the Arcanum was opened there, as the constellation's respec); every rank and
// keystone point comes back, for marks (save.currency) on the APERTURE_BOARD.respec curve.
export const respecMarks = (save) => { const R = APERTURE_BOARD.respec, n = R.base + Math.ceil(boardSpent(save) * R.perPoint); return Number.isFinite(n) ? Math.max(0, n) : 0; };
export function respecBoard(save, atShrine) {
  ensureApertureBoard(save);
  const spent = boardSpent(save), cost = respecMarks(save), have = Math.max(0, Number(save.currency) || 0);
  if (!atShrine) return { ok: false, message: "Unlearn the Aperture board at a shrine." };
  if (!spent) return { ok: false, message: "The Aperture board holds nothing to unlearn." };
  if (have < cost) return { ok: false, message: `Unlearning the board costs ${cost} marks (you have ${have}).` };
  if (cost) save.currency = have - cost;
  for (const id of NODE_IDS) delete save.apertureBoard.ranks[id];
  for (const id of KEYSTONE_IDS) { delete save.apertureBoard.keystones[id]; delete save.apertureBoard.off[id]; }
  return { ok: true, message: `The shrine takes ${cost} marks: ${spent} points are free again.`, refunded: spent, cost };
}

// ---------------------------------------------------------------- effects
// The board's part of game.ts armorGlyphBonus, in its fields. `out` (optional) is filled and returned, so the caller allocates
// nothing new. Speeds are capped here at the node's cap; the room under SPEED_CEILING is the caller's (it knows the other sources).
const FIELDS = ["attackDamage", "spellDamage", "hp", "attackSpeed", "spellCooldown", "defense", "dodgeCost", "damageTaken"];
export function boardBonus(save, out = {}) {
  for (const k of FIELDS) out[k] = 0;
  const b = board(save); if (!b) return out;
  for (const id of NODE_IDS) { const n = APERTURE_BOARD.nodes[id]; if (FIELDS.includes(n.stat)) out[n.stat] += nodeValue(save, id); }
  const K = APERTURE_BOARD.keystones;
  if (keystoneOn(save, "afterimage")) out.dodgeCost += K.afterimage.dodgeCost;
  if (keystoneOn(save, "thunder")) { out.dodgeCost += K.thunder.dodgeCost; out.attackDamage += K.thunder.attackDamage; }
  if (keystoneOn(save, "tithe") && activeSkill(save, "ember-form")) out.damageTaken += K.tithe.taken;
  if (keystoneOn(save, "chorus")) { const c = Math.min(K.chorus.max, latticePassives(save).length) * K.chorus.per; out.attackDamage += c; out.spellDamage += c; }
  if (keystoneOn(save, "glass")) { out.attackDamage += K.glass.damage; out.spellDamage += K.glass.damage; out.hp += K.glass.hp; }
  return out;
}
// The board's part of the dodge pops (game.ts DODGE_BURST): Ember Stride's and the keystones' increase (`damage`),
// Thunder Step's own source (`base`, `perLevel`, `radius`: 0 when off), its `wider` and `stagger`. `out` is filled and returned.
export function boardBurst(save, out = {}) {
  const K = APERTURE_BOARD.keystones, t = keystoneOn(save, "thunder");
  out.damage = boardStat(save, "burstDamage") + (keystoneOn(save, "afterimage") ? K.afterimage.burst : 0) + (t ? K.thunder.damage : 0);
  out.base = t ? K.thunder.base : 0; out.perLevel = t ? K.thunder.perLevel : 0; out.radius = t ? K.thunder.radius : 0;
  out.wider = t ? K.thunder.wider : 0; out.stagger = t ? K.thunder.stagger : 0;
  return out;
}
export const boardActive = (save) => { const b = board(save); if (!b) return false; for (const k in b.ranks) if (b.ranks[k] > 0) return true; for (const k in b.keystones) if (b.keystones[k] === true) return true; return false; };
// A flat stat outside armorGlyphBonus: "stamina" (maximum stamina), "loot" (extra drop chance), "xp" (experience share).
export function boardStat(save, stat) { let v = 0; for (const id of NODE_IDS) if (APERTURE_BOARD.nodes[id].stat === stat) v += nodeValue(save, id); return v; }
// Movement: the board's share added to `base` (every other movement bonus), never lifting the sum past MOVE_CEILING (nor below base).
export function boardMove(save, base) { const b = Number(base) || 0, m = boardStat(save, "move"); return m > 0 && b < MOVE_CEILING ? Math.min(m, MOVE_CEILING - b) : 0; }
// A speed field (attackSpeed, spellCooldown) with the board's share: `was` (every other source) plus the board's, never past the
// ceiling, never below `was`.
export const boardSpeed = (was, add) => { const w = Number(was) || 0, a = Math.max(0, Number(add) || 0); return w >= SPEED_CEILING ? w : Math.min(SPEED_CEILING, w + a); };

// ---------------------------------------------------------------- keystone runtime (called by Game beside the constellation's hooks)
// Lingering Self: the dodge's start is remembered (one record a game: one afterimage at a time; a dodge while one waits leaves
// none) and strikes `delay` later.
export function onBoardDodge(game, now, from) {
  if (!keystoneOn(game.save, "afterimage")) return;
  const p = game.player, at = game._boardAfter ||= { x: 0, y: 0, at: 0, live: false };
  if (at.live) return;
  at.x = (from?.x ?? p.x) + .5; at.y = (from?.y ?? p.y) + .45; at.at = now + APERTURE_BOARD.keystones.afterimage.delay * 1000; at.live = true;
  (game.glyphVisuals ||= []).push({ kind: "burst", x: at.x, y: at.y, radius: .5, life: .3, max: .3 });
}
// Ember Tithe and Overflowing Blow, as a foe falls (`e`, with its hp at or under 0: the overkill is what lies past 0).
export function onBoardKill(game, e, now) {
  const s = game.save, p = game.player, K = APERTURE_BOARD.keystones;
  if (keystoneOn(s, "tithe") && p.hp >= (s.maxHp || 0) && p.hp > 0) {
    const st = activeSkill(s, "ember-form");
    if (st) { const used = Math.max(0, Number(st.tithe) || 0), add = Math.min(K.tithe.per, K.tithe.max - used); if (add > 0) { st.remaining += add; st.tithe = used + add; } }
  }
  if (keystoneOn(s, "overflow") && e) { // the gap is also what keeps a carried blow from carrying again: its kill lands inside it
    const over = Math.max(0, -(Number(e.hp) || 0)), O = K.overflow;
    if (!(over > 0) || !Number.isFinite(over) || now < (game._boardCarryAt || 0)) return;
    let foe = null, d = O.reach;
    for (const q of game.enemies || []) { if (q === e || q.dead || q.untargetable || q.hp <= 0 || unharmablePerson(q)) continue; const n = Math.hypot(q.x - e.x, q.y - e.y); if (n < d) { d = n; foe = q; } }
    if (!foe) return;
    game._boardCarryAt = now + O.gap * 1000;
    const amount = Math.min(over, Math.max(1, Number(e.maxHp) || 1)) * O.share; // never more than the slain foe's own health's worth
    game.glyphWorld(now).damage(foe, amount);
    game.glyphWorld(now).arc(e, foe, "#e6c46a");
  }
}
export function tickApertureBoard(game, now) {
  const at = game._boardAfter;
  if (at?.live && now >= at.at) {
    at.live = false;
    if (!keystoneOn(game.save, "afterimage")) return;
    const A = APERTURE_BOARD.keystones.afterimage, blow = Number(game.meleeCore?.()) || 0;
    const hit = blow * A.share * (Number(game.dodgePopScale?.(now)?.damage) || 1); // the shared dodge-pop bonus (game.ts DODGE_BURST)
    if (hit > 0 && Number.isFinite(hit)) game.glyphWorld(now).blast(at.x, at.y, A.radius, hit);
  }
}

// ---------------------------------------------------------------- words (the Arcanum's board page reads these)
const pct = (v) => `${Math.round(v * 1000) / 10}%`;
export const nodeValueText = (id, v) => { const n = APERTURE_BOARD.nodes[id]; return n.unit === "%" ? `+${pct(v)}` : `+${Math.round(v)}`; };
export function nodeRow(save, id) {
  const n = APERTURE_BOARD.nodes[id], r = nodeRank(save, id), max = maxRank(id), capped = r >= max, v = nodeValue(save, id), next = capped ? v : Math.min(n.cap ?? Infinity, (r + 1) * n.per);
  return { id, name: n.name, group: n.group, rank: r, max, capped, what: n.what, now: nodeValueText(id, v), next: nodeValueText(id, next), cost: capped ? 0 : rankCost(id, r) };
}
export function boardHeaderText(save) {
  const spent = boardSpent(save);
  return boardOpen(save) ? `spend them here or on the Aperture board${spent ? ` (${spent.toLocaleString("en-US")} set there)` : ""}` : `the Aperture board opens at ${APERTURE_BANDS[APERTURE_BOARD.openTier].name}`;
}
export const BOARD_WORDS = f({
  title: "Aperture board",
  line: (free, spent) => `${free.toLocaleString("en-US")} point${free === 1 ? "" : "s"} free · ${spent.toLocaleString("en-US")} on the board. The same points the constellation uses.`,
  fold: f(["The board spends your constellation points: one for every 6 Aperture you have ever gained, less what the constellation and the board hold.", "Each rank costs a little more than the last. Most nodes never end; a few stop at a cap.", "Keystones open at the later Aperture bands and change how you fight; each has a price. Turn a bought one off or on at any time, free: off, it gives neither its effect nor its price.", "Unlearn the whole board at a shrine for marks: every point comes back."]),
  howto: f(["Menu → Arcanum → Aperture: tap +1, +10 or +100 on a node to buy ranks with free constellation points.", "Keystones open at later Aperture bands and cost a large sum once; each has a condition or a price. Turn a bought keystone off or on whenever you like, for nothing.", "At a shrine (Attune), Unlearn the board gives every point back for marks: more the more the board holds."]),
});
