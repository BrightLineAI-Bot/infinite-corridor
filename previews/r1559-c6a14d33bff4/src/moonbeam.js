// Moonbeam's combat simulation. No Game/items imports: Game supplies safe movement, target eligibility,
// damage and presentation hooks. All time below is elapsed simulation seconds; pause never advances it.
// save.moonbeam is the durable resource record (normalised in items/types). Runtime owns finite pools,
// accepted power/form snapshots, per-phase hit ledgers and the paid-use ledger; secondary attacks never generate resources.
import { ladderPerfect, perfectMul, perfectMessage } from './charge-ring.js?v=r1559-c6a14d33bff4'; // the shared perfect window (a leaf; 2026-12-16)
import { MOONFALL, moonfallHud, moonlitHit, moonfallRelease, tickMoonfall, clearMoonfall, savedMoonfall, restoreMoonfall } from './moonfall.js?v=r1559-c6a14d33bff4'; // Moonfall (2026-12-28): moonlit stacks, the pull and the falling moon (a leaf)
export const MOONBEAM = Object.freeze({
  key: 'primary-moonbeam', name: 'Moon Phase', damageType: 'magic', passive: 'rephrase', version: 1,
  gauge: Object.freeze({ max: 100, tap: 5, light: 9, medium: 13, full: 18 }), uses: 10,
  hold: Object.freeze({ grace: .12, light: .18, medium: .65, full: 1.3, safe: 1, penalty: 30, abandonCost: 1 }),
  breath: Object.freeze({ perSavedFraction: 1, cap: 2 }),
  encumber: Object.freeze({ pullShare: .15 }),
  contact: Object.freeze({ rapier: .06, great: .18, counter: .1, flurry: .08, auger: .18, crossed: .16 }),
  tap: Object.freeze({ cadence: .28, reach: 1.65, shares: Object.freeze([.9, .9, 1.23]), width: .65, arc: 120, thrustWidth: .3 }),
  // The light step (Tim, 2026-12-11: "it just teleports you... you should be doing the attack as you're moving"): the Wayfarer
  // travels `step` tiles over `travel` seconds (`greatTravel` for the empowered form's crossed cuts) along the stick, else the
  // attack drag, else the aim; the cuts land during the travel along that line. The step's one `invulnerability` window opens as
  // it starts to move and is never refreshed, so chained light steps keep their vulnerable gap.
  light: Object.freeze({ shares: Object.freeze([.6, .6, .75]), gap: .09, step: 1.2, reach: 1.8, invulnerability: .11, travel: .28, greatTravel: .32 }),
  medium: Object.freeze({ share: 1.98, dash: 2.1, speed: 10, width: .55 }),
  stance: Object.freeze({ radius: 3.5, pull: 1.5, maxPull: 8, hug: .8 }),
  counter: Object.freeze({ share: 2.42, beamShare: 1.43, reach: 9, evade: 1, swordShare: .25, stun: .6, resistantStunShare: .25 }),
  auger: Object.freeze({ share: 2.2, speed: 2.5, range: 7, width: .45, rephraseRange: 10, turn: 2.4, seek: 5, repeat: 1.5, rehit: .3 }),
  great: Object.freeze({ cadence: .6, reach: 2.2, share: 3.2, arc: 150, waveShare: .95, waveSpeed: 7, waveRange: 7, width: .85,
    blastRadius: 1.5, blastShare: .55, lightShare: 1.5, mediumTick: .2, mediumTickShare: .2,
    mediumShare: 4.3, dash: 4.5, speed: 12, endpointShare: 2.6, pull: 2, spin: .65, spinTick: .16, spinShare: .55,
    spinDirections: 4, spinWaveShare: .18, crossGap: .12, crossVerticalWidth: .22, crossHorizontalWidth: .85, fullRefund: 2 }),
  rephrase: Object.freeze({ hits: 3, daggers: 3, daggerShare: .3, swordCount: 6, echoShare: .35, echoDelay: .16 }),
  pools: Object.freeze({ shots: 48, queued: 24, hits: 64, flashes: 12, maxStep: .2, substeps: 16 }),
  // A foe's body past the standard one widens every Moon Phase contact test by the difference, as game.ts
  // primaryAttackHits pads an ordinary swing's reach (combat.ts enemyBodyRadius, restated: this module is a leaf).
  body: Object.freeze({ standard: .38, floor: .28, maxPad: 5 }),
  // Forestroke (Tim, 2026-12-28: "maybe one Forestroke fills your Moon Phase gauge partly, so two Forestrokes fill it up, and then
  // you can transform"; brawler-spells.ts FORESTROKE, spell-cast.ts forestrokeMoves): with the Moon Phase in hand in its rapier
  // form, a Forestroke adds `gauge` points (x Brimming's game.meterFill, as every gauge gain), capped at gauge.max; it counts as one
  // move that still needed `swings` swings, so it costs and cools down as Forestroke's other moves do. Not in the great form (it
  // has no gauge to fill), nor with the gauge already full. It never transforms: the full charge does that, as ever.
  forestroke: Object.freeze({ gauge: 50, swings: 3 }),
  // A full gauge held (Tim, 2026-12-28: "a mild buff on the rapier damage if you're at full gauge but don't transform... transforming
  // into moonbeam is a choice"): while an awakened Moon Phase's gauge stands full and it is still the rapier, its rapier blows strike
  // `damage` harder. Spent (the transform empties the gauge) or not awakened: nothing.
  fullGauge: Object.freeze({ damage: .05 }),
  messages: Object.freeze({ forestroke: 'The Moon Phase gauge stands at {n}.', forestrokeFull: 'The Moon Phase gauge is full: hold a full charge to take its great form.' }),
});
// The Moon Phase's words on the HUD (Tim, 2026-12-23: "Moon Phase [words] are also kind of crowding the HUD"). Its meter sits under
// the HUD bar (main.ts #weaponMeter); its one callout, the perfect release, goes to the message line, the game's standard place,
// at most once every `perfectEveryMs` of play so back-to-back perfect charges do not restart the line. Presentation only: the
// strike's bonus is never throttled, and the timestamp lives on the runtime record and is never saved.
export const MOONBEAM_HUD = Object.freeze({ perfectEveryMs: 4000 });
const M = MOONBEAM, EPS = 1e-8;
const finite = (v, fallback = 0) => Number.isFinite(v) ? v : fallback;
const clamp = (v, lo, hi, fallback = lo) => Math.max(lo, Math.min(hi, finite(v, fallback)));
const plain = (q) => q !== null && typeof q === 'object' && !Array.isArray(q);
const unit = (d) => { const x = finite(d?.x), y = finite(d?.y), n = Math.hypot(x, y); return n > EPS ? { x: x / n, y: y / n } : { x: 1, y: 0 }; };
const centre = (g) => ({ x: finite(g.player?.x) + .5, y: finite(g.player?.y) + .45 });
const where = (g) => g.moonbeamWhere?.() ?? g.orreryWhere?.() ?? `${g.area || ''}:${typeof g.areaId === 'function' ? g.areaId() : ''}:${g.map?.levelId || 'root'}`;
const equipped = (g) => g.save?.equipment?.primary?.id === M.key || g.save?.equipment?.primary?.name === M.name;
const active = (g) => typeof g.moonbeamEquipped === 'function' ? !!g.moonbeamEquipped() : equipped(g) && g.save?.activeWeaponSlot !== 'secondary';
const meterFill = (g) => { const k = Number(typeof g?.meterFill === 'function' ? g.meterFill() : 1); return Number.isFinite(k) && k > 0 ? Math.min(2, k) : 1; }; // Brimming: the gauge fills faster (1 without it)
const durable = (g) => (g.save.moonbeam ||= { v: 1, gauge: 0, uses: 0, daggers: 0 });
const awake = (g) => !!g.save?.equipment?.primary?.awakened;
const rep = (g) => !!g.moonbeamRephraseOn?.();
const open = (g, x, y) => g.moonbeamOpen?.(x, y) !== false;
const eligible = (g, e) => e && e.id != null && !e.dead && e.hp > 0 && !e.untargetable && !e.hidden && !e.illusion && !e.astralAllyOf && (g.moonbeamEligible ? g.moonbeamEligible(e) : !e.person && !e.townsfolk);
// A Mirror Shade's copy (`illusion`) is never a target (aim, seeking, pulls, swords and the counter pass it over), but a cut, wave,
// auger, dagger or blast that meets one breaks it in one hit, as any weapon does (Tim, 2026-12-20). The break is no hit: Game's
// breakIllusion fells it with no damage roll, and hit() returns 0, so no use is spent and no gauge, credit or Rephrase stack is earned.
const breakable = (g, e) => !!e && e.illusion === true && !e.dead && e.hp > 0 && !e.untargetable && !e.hidden && (g.illusionBreakable ? g.illusionBreakable(e) : true);
const strikable = (g, e) => eligible(g, e) || breakable(g, e);
function shatter(g, e) { if (!breakable(g, e)) return false; if (typeof g.breakIllusion === 'function') return g.breakIllusion(e) === true; e.hp = 0; e.dead = true; return true; }
const anchored = (g, e) => g.moonbeamAnchored ? g.moonbeamAnchored(e) : ['boss', 'worldBeast', 'worldBoss', 'eliteId', 'elite', 'unique', 'questingBeast', 'kitRole'].some(k => !!e[k]);
const reach = (g, n) => clamp(g.moonbeamReach?.(n), .1, 40, n);
// The tiles a large body adds to a contact test (0 for an ordinary foe). Game may answer with its own body rule.
const bodyPad = (g, e) => clamp(g.moonbeamBodyPad ? g.moonbeamBodyPad(e) : Math.max(M.body.floor, Number(e?.bodyRadius) || M.body.standard) - M.body.standard, 0, M.body.maxPad, 0);
const freshShot = () => ({ on: false });
export function moonbeamState(g) {
  return g.moonbeam ||= { v: 1, where: where(g), seq: 0, combo: 0, ready: 0, hold: null, action: null, buffer: null,
    shots: Array.from({ length: M.pools.shots }, freshShot), queue: Array.from({ length: M.pools.queued }, freshShot),
    flashes: Array.from({ length: M.pools.flashes }, freshShot), tapHits: Math.floor(clamp(g.save?.moonbeam?.daggers, 0, 2)), releaseLatch: false, paid: [] };
}
function cleanArea(g, k, abandoned = false) {
  if (abandoned) abandon(g, k.hold);
  k.where = where(g); k.hold = null; k.action = null; k.buffer = null; k.releaseLatch = true; k.paid = []; clearMoonfall(k); // Moonfall: stacks and stones belong to the area
  for (const pool of [k.shots, k.queue, k.flashes]) for (const q of pool) q.on = false;
}
// Taken off (Pack, another primary, a preset swap, salvage, a load with other gear), Guiding Moonlight ends at once (Tim,
// 2026-12-24: "I took off the Moon Phase and I still have the Guiding Moonlight"): its daggers, swords and returning copies
// still in flight are dropped, and committed swings already on their way land without it (no return copy, no hunting auger,
// no dagger credit). Those swings themselves still land, as before: they borrow no other weapon's glyphs or resources.
const WOVEN = Object.freeze(['rephrase', 'dagger', 'sword']);
function unweave(k) {
  for (const q of k.shots) if (q.on) { if (WOVEN.includes(q.origin) || q.spiral) q.on = false; else { q.returnEcho = false; q.seek = false; if (q.a) q.a.rephrase = false; } }
  for (const q of k.queue) if (q.on) { if ((q.what === 'copy' || q.what === 'burst') && q.origin === 'rephrase') q.on = false; else if (q.a) q.a.rephrase = false; }
}
// Resources deliberately survive cancellation, swapping and area changes. No cancelled attack is released.
// Death clears through here, so an empowered charge still held at that moment pays its abandon cost (abandon below).
export function clearMoonbeam(g) { if (g.moonbeam) cleanArea(g, g.moonbeam, true); }
function visual(g, name, now, a, seconds, contactSeconds = 0) {
  g.moonbeamVisual?.(name, now, { x: a.dx, y: a.dy }, a.form, seconds, contactSeconds);
}
function action(g, now, d, move, form = durable(g).uses > 0 ? 'great' : 'rapier') {
  const k = moonbeamState(g), u = unit(g.moonbeamAim?.(d) || d), c = centre(g);
  const scale = clamp(g.moonbeamChargeScale?.(M.hold.full) ?? g.chargeQuicken?.(M.hold.full), .1, 1, 1);
  const times = { grace: M.hold.grace * scale, light: M.hold.light * scale, medium: M.hold.medium * scale, full: M.hold.full * scale, safe: M.hold.safe * scale };
  return { id: ++k.seq, move, form, dx: u.x, dy: u.y, x: c.x, y: c.y, power: clamp(g.moonbeamPower?.(now), 0, 1e9, 1), imbue: clamp(g.moonbeamImbue?.(now), 0, 1e9, 0),
    times, finalShare: Math.min(M.breath.cap, 1 + (1 - scale) * M.breath.perSavedFraction),
    rephrase: rep(g), age: 0, rr: 0, phase: 0, hits: [], credit: [], tapCredited: false, origin: 'direct', committed: false, spent: false,
    useBefore: 0, fullRefundEligible: false, fullRefundPaid: false };
}
function commit(g, a, now, move) {
  const k = moonbeamState(g); a.move = move;
  // Admission commits the move and records the uses it found; an empowered action pays its one use only
  // when it first lands (spend below), so a whiff costs nothing (Tim, 2026-12-11).
  if (!a.committed) { a.committed = true; if (a.form === 'great') a.useBefore = Math.floor(clamp(durable(g).uses, 0, M.uses)); }
  if (move !== 'tap' && !a.rr) a.rr = g.chargedRelease?.() || 0;
  const cd = a.form === 'great' ? M.great.cadence : M.tap.cadence;
  k.ready = cd * clamp(g.moonbeamCooldownScale?.(), .1, 5, 1); k.lightTap = move === 'tap' && a.form === 'rapier'; // runtime only (moonbeamCancelTap)
  if (g.player) g.player.attackReadyAt = now + k.ready * 1000;
}
function sight(g, x, y, tx, ty) {
  const d = Math.hypot(tx - x, ty - y), n = Math.min(200, Math.ceil(d / M.pools.maxStep));
  for (let i = 1; i <= n; i++) if (!open(g, x + (tx - x) * i / n, y + (ty - y) * i / n)) return false;
  return true;
}
// The credit record ledger() found or made (null: the ledger was full), read by hit() straight after (frame cost, 2026-12-11).
let LEDGER_ROW = null;
const creditRow = (a, key) => { for (const q of a.credit) if (q.key === key) return q; return undefined; };
function ledger(a, key, maximum = 1) {
  let r = creditRow(a, key); LEDGER_ROW = null;
  if (!r) { if (a.credit.length >= M.pools.hits) return 0; r = { key, value: 0 }; a.credit.push(r); }
  LEDGER_ROW = r; const left = Math.max(0, maximum - r.value); return Math.min(1, left);
}
// Shots and queued contacts carry clones of their action, so no one copy's `spent` flag speaks for the rest. The runtime
// ledger `k.paid` holds, per empowered action id, whether it has paid and whether a use was actually there to take
// (`charged`). It keeps only ids some live action, hold, contact or shot still carries, so it stays bounded.
const carries = (k, id) => k.action?.id === id || k.hold?.a?.id === id || k.queue.some(q => q.on && q.a?.id === id) || k.shots.some(q => q.on && q.a?.id === id);
const paidCap = () => M.pools.shots + M.pools.queued + 2;
// The empowered action's one use, taken on its first confirmed hit from itself or its own shots, crescents, waves,
// blasts, ticks and dash contacts; Echoes, clones, Rephrase returns, daggers and swords never reach here. At most once.
function spend(g, a, cost = 1) {
  if (a.form !== 'great' || a.spent) return;
  const k = moonbeamState(g); k.paid ||= [];
  a.spent = true; if (k.paid.some(r => r.id === a.id)) return;
  const s = durable(g); if (s.v !== 1) return;
  const before = Math.floor(clamp(s.uses, 0, M.uses)); s.uses = Math.max(0, before - Math.max(0, Math.floor(finite(cost))));
  k.paid = k.paid.filter(r => carries(k, r.id)).slice(-(paidCap() - 1)); k.paid.push({ id: a.id, charged: before > 0 ? 1 : 0 });
}
// A charge that never releases costs its use (Tim, 2026-12-11: "it cost 1 to start the charge"). An empowered hold
// that reached a charge tier and is then overheld past its safe window, or cancelled before release (swap, death, area
// change, blocked), pays `hold.abandonCost` through the same ledger, so a windup tick that already paid leaves nothing
// more to pay. A hold still inside its tap window would have released as a tap, and taps stay whiff-free, so it is free.
// Released charges keep the whiff-free rule. Restores never call this: a reload is not a cancel.
function abandon(g, h) {
  const a = h?.a; if (!a || a.form !== 'great' || a.origin !== 'direct') return;
  if (finite(h.elapsed) - finite(a.times?.grace) < finite(a.times?.light)) return;
  spend(g, a, M.hold.abandonCost);
}
// Whether this action took a use. Snapshots from before the ledger spent on admission: their `spent` means paid.
function charged(g, a) {
  const r = moonbeamState(g).paid?.find(r => r.id === a.id);
  return r ? r.charged > 0 : a.spent === true && a.useBefore > 0;
}
function noteCredit(a, key, n) { const r = creditRow(a, key); if (r) r.value += n; }
// Ordinary phases strike once. An auger may damage again on its separate per-foe rehit clock;
// only resource credit is capped at one (Rephrase: one and a half). Secondary sources never proc.
function hit(g, a, e, share, now, phase, kind = 'direct', max = 1, repeatDamage = false) {
  if (e?.illusion) { shatter(g, e); return 0; } // a copy breaks; it earns nothing
  if (!eligible(g, e)) return 0;
  const key = `${phase}:${String(e.id)}`; // the contact's credit key, built once a hit (frame cost, 2026-12-11)
  const amount = ledger(a, key, max), row = LEDGER_ROW; if (!(amount > 0) && !repeatDamage) return 0;
  const direct = kind === 'direct' || kind === 'tick', prior = row?.value || 0;
  const context = { origin: kind, direct, proc: kind === 'direct' && prior === 0, phase, actionId: a.id, rr: kind === 'direct' ? a.rr : 0,
    echo: kind === 'echo' || kind === 'rephrase', clone: kind === 'clone', x: a.x, y: a.y };
  const held = a.form === 'rapier' && awake(g) && finite(durable(g).gauge) >= M.gauge.max ? 1 + M.fullGauge.damage : 1; // the full gauge held (MOONBEAM.fullGauge)
  const imbue = finite(a.imbue) * Math.min(1, share); // Imbue Weapon: one share a whole blow, less for a lesser one (moonbeamImbue)
  const actual = Math.max(0, finite(g.moonbeamBlow?.(e, (a.power * share * held + imbue) * (repeatDamage ? 1 : amount), now, context)));
  if (!(actual > 0)) return 0;
  moonlitHit(g, e); // Moonfall (moonfall.ts): every Moon Phase hit lays a moonlit stack
  if (direct) spend(g, a);
  noteCredit(a, key, amount);
  if (kind === 'direct' && a.form === 'rapier' && amount > 0) {
    const gain = M.gauge[a.move === 'tap' ? 'tap' : a.move === 'light' ? 'light' : a.move === 'medium' ? 'medium' : 'full'];
    durable(g).gauge = Math.min(M.gauge.max, finite(durable(g).gauge) + gain * amount * meterFill(g)); // Brimming (glyphs.ts METER_GLYPH): game.meterFill()
    if (a.move === 'tap' && a.rephrase && !a.tapCredited) {
      a.tapCredited = true; const k = moonbeamState(g); k.tapHits++;
      durable(g).daggers = Math.min(M.rephrase.daggers, k.tapHits);
      if (k.tapHits >= M.rephrase.hits) { k.tapHits = 0; durable(g).daggers = 0; volley(g, a, M.rephrase.daggers, now, 'dagger'); }
    }
  }
  return actual;
}
function areaHit(g, a, now, phase, share, radius, x = a.x, y = a.y, kind = a.origin) {
  for (const e of g.enemies || []) if (e && Math.hypot(e.x + .5 - x, e.y + .45 - y) <= radius + bodyPad(g, e) && strikable(g, e) && sight(g, x, y, e.x + .5, e.y + .45)) hit(g, a, e, share, now, phase, kind);
}
function lineHit(g, a, now, phase, share, length, width, x = a.x, y = a.y, dx = a.dx, dy = a.dy, kind = a.origin) {
  for (const e of g.enemies || []) { if (!e) continue; const ex = e.x + .5 - x, ey = e.y + .45 - y, along = ex * dx + ey * dy, pad = bodyPad(g, e);
    if (along >= -.3 - pad && along <= length + pad && Math.abs(ex * dy - ey * dx) <= width + pad && strikable(g, e) && sight(g, x, y, e.x + .5, e.y + .45)) hit(g, a, e, share, now, phase, kind); }
}
function sweepHit(g, a, now, phase, share, length, degrees, kind = a.origin) {
  const cosine = Math.cos(degrees * Math.PI / 360);
  for (const e of g.enemies || []) {
    if (!e) continue;
    const dx = e.x + .5 - a.x, dy = e.y + .45 - a.y, distance = Math.hypot(dx, dy), pad = bodyPad(g, e);
    if (distance <= length + pad && (distance < .25 + pad || (dx * a.dx + dy * a.dy) / distance >= cosine - EPS) && strikable(g, e) && sight(g, a.x, a.y, e.x + .5, e.y + .45)) hit(g, a, e, share, now, phase, kind);
  }
}
function pull(g, a, dt, radius, speed) {
  const c = centre(g); let n = 0;
  for (const e of g.enemies || []) { if (n >= M.stance.maxPull) break; if (!eligible(g, e) || anchored(g, e)) continue;
    const dx = c.x - e.x - .5, dy = c.y - e.y - .45, d = Math.hypot(dx, dy);
    if (d <= M.stance.hug || d > radius || !sight(g, c.x, c.y, e.x + .5, e.y + .45)) continue;
    const step = Math.min(d - M.stance.hug, dt * speed); g.moonbeamDrag?.(e, dx / d * step, dy / d * step); n++; }
}
function move(g, dx, dy, distance) {
  let moved = 0; const n = Math.min(100, Math.ceil(distance / M.pools.maxStep));
  for (let i = 0; i < n; i++) { const s = Math.min(M.pools.maxStep, distance - moved); if (!(s > 0) || g.moonbeamMove?.(dx * s, dy * s) !== true) break; moved += s; }
  return moved;
}
function flash(g, a, kind, x, y, radius = 1) {
  const q = moonbeamState(g).flashes.find(q => !q.on); if (q) Object.assign(q, { on: true, kind, x, y, radius, life: .3, dx: a.dx, dy: a.dy, form: a.form });
}
function shot(g, a, kind, share, now, options = {}) {
  if (!(share > 0)) return null; // a zero-strength copy cannot produce an independent wall burst
  const q = moonbeamState(g).shots.find(q => !q.on); if (!q) return null;
  const c = centre(g), auger = kind === 'auger', wave = kind === 'wave', range = auger ? (a.rephrase ? M.auger.rephraseRange : M.auger.range) : wave ? M.great.waveRange : M.counter.reach;
  Object.assign(q, { on: true, kind, x: a.x ?? c.x, y: a.y ?? c.y, dx: a.dx, dy: a.dy, age: 0, left: range,
    speed: auger ? M.auger.speed : M.great.waveSpeed, width: auger ? M.auger.width : wave ? M.great.width : .22,
    share, a: structuredClone(a), inside: [], rehits: [], phase: kind, origin: a.origin, returning: false, homeX: c.x, homeY: c.y,
    wallBlast: wave, wallBlastShare: wave ? M.great.blastShare : 0, returnEcho: wave && a.rephrase && a.origin === 'direct', seek: auger && a.rephrase, wait: 0, ...options });
  if (a.origin === 'direct') {
    const plan = g.moonbeamEchoPlan?.(), copies = Array.isArray(plan) ? plan : plan?.copies;
    for (const c of (copies || []).slice(0, 3)) shot(g, { ...a, credit: [], origin: 'echo', rr: 0 }, kind, share * clamp(c.share, 0, 1), now,
      { ...options, wallBlastShare: q.wallBlastShare * clamp(c.share, 0, 1), wait: clamp(finite(options.wait) + finite(c.delay), 0, 5), returnEcho: false, origin: 'echo' });
    const clone = g.moonbeamClone?.(now);
    if (clone && Number.isFinite(clone.x) && Number.isFinite(clone.y)) shot(g, { ...a, x: clone.x, y: clone.y, credit: [], origin: 'clone', rr: 0 }, kind,
      share * clamp(clone.share, 0, 1, .5), now, { ...options, wallBlastShare: q.wallBlastShare * clamp(clone.share, 0, 1, .5), x: clone.x, y: clone.y, returnEcho: false, origin: 'clone' });
  }
  return q;
}
function volley(g, a, count, now, kind) {
  const c = centre(g);
  const targets = [];
  if (kind === 'sword') for (const e of g.enemies || []) if (targets.length < M.rephrase.swordCount && eligible(g, e) && Math.hypot(e.x + .5 - c.x, e.y + .45 - c.y) <= M.counter.reach && sight(g, c.x, c.y, e.x + .5, e.y + .45)) targets.push(e);
  for (let i = 0; i < count; i++) {
    const angle = Math.atan2(a.dy, a.dx) + (i - (count - 1) / 2) * .1;
    const b = { ...a, x: c.x, y: c.y, dx: Math.cos(angle), dy: Math.sin(angle), credit: [], origin: kind, rr: 0 };
    const target = targets.length ? targets[i % targets.length] : null;
    const pos = kind === 'sword' ? { x: target ? target.x + .5 : c.x + a.dx * (1 + i * .35), y: target ? target.y + .45 : c.y + a.dy * (1 + i * .35) } : {};
    shot(g, b, kind, kind === 'sword' ? M.counter.swordShare : M.rephrase.daggerShare, now, { ...pos, wait: kind === 'sword' ? .2 + i * .07 : i * .045, speed: kind === 'sword' ? 0 : 11, phase: `${kind}-${i}`, seek: kind !== 'sword', origin: kind });
  }
}
// Movement Mastery (movement-mastery.ts, Tim 2026-12-27: Moon Phase builds' dodge bursts "throw out moon blades"): `count` light
// crescents from (x, y), fanned evenly round it and seeking foes as Guiding Moonlight's daggers do, each `share` of the weapon's
// power. Ordinary pooled shots of kind 'dagger' (the shot pool: none when it is full; no Echo copies, no resources). Returns how many flew.
export function moonBlades(g, x, y, count, share, now = 0) {
  if (!(count > 0) || !(share > 0) || !Number.isFinite(x) || !Number.isFinite(y)) return 0;
  const a = action(g, now, g.save?.lastAim || { x: 1, y: 0 }, 'mastery', 'rapier'); a.origin = 'dagger'; a.rephrase = false; a.committed = true; let n = 0;
  const a0 = Math.atan2(a.dy, a.dx), m = Math.min(8, Math.floor(count));
  for (let i = 0; i < m; i++) { const ang = a0 + i * Math.PI * 2 / m, b = { ...a, x, y, dx: Math.cos(ang), dy: Math.sin(ang), credit: [], origin: 'dagger', rr: 0 };
    if (shot(g, b, 'dagger', share, now, { x, y, wait: i * .045, speed: 11, phase: `moon-${i}`, seek: true, origin: 'dagger' })) n++; }
  return n;
}
// Moonfall's homing spirals (MOONFALL.spirals; Movement Mastery's Moon affinity in the rapier form): `count` augers from (x, y)
// that seek foes (circling her with none), renewing every live spiral's life; past `cap` the oldest bursts to make room. Shots of
// kind 'auger' marked `spiral` in the ordinary shot pool (origin 'dagger': no Echo copies, no resources). Returns how many flew.
export function moonSpirals(g, x, y, now = 0) {
  const S = MOONFALL.spirals; if (!Number.isFinite(x) || !Number.isFinite(y)) return 0;
  const k = moonbeamState(g); let live = 0;
  for (const q of k.shots) if (q.on && q.spiral) { q.life = S.life; live++; }
  const a = action(g, now, g.save?.lastAim || { x: 1, y: 0 }, 'mastery', 'rapier'); a.origin = 'dagger'; a.rephrase = false; a.committed = true; let n = 0;
  const a0 = Math.atan2(a.dy, a.dx);
  for (let i = 0; i < S.count; i++) {
    if (live >= S.cap) { let old = null; for (const q of k.shots) if (q.on && q.spiral && (!old || q.born < old.born)) old = q; if (old) { spiralBurst(g, old, now); live--; } }
    const ang = a0 + (i + .5) * Math.PI * 2 / S.count, b = { ...a, x, y, dx: Math.cos(ang), dy: Math.sin(ang), credit: [], origin: 'dagger', rr: 0 };
    k.spiralSeq = (Math.floor(finite(k.spiralSeq)) + 1) % 1e9;
    if (shot(g, b, 'auger', S.share, now, { x, y, wait: i * .06, speed: S.speed, phase: `spiral-${k.spiralSeq}`, seek: true, origin: 'dagger', spiral: true, life: S.life, born: k.spiralSeq })) { n++; live++; }
  }
  return n;
}
const SPIRAL_HOME = { x: 0, y: 0 };
// Spirals outlive the transform (Tim, 2026-12-28): while the great form lasts the live ones strike `empowered` harder (and burst
// harder); pops renew none then, so they run out their life, and the rapier builds the swarm again.
export const spiralPower = (g) => durable(g).uses > 0 ? 1 + MOONFALL.spirals.empowered : 1;
function spiralBurst(g, q, now) {
  const S = MOONFALL.spirals; q.on = false;
  areaHit(g, q.a, now, `${q.phase}-burst`, S.burstShare * spiralPower(g), S.burstRadius, q.x, q.y, 'dagger'); flash(g, q.a, 'burst', q.x, q.y, S.burstRadius);
}
// Movement Mastery's Moon affinity, once a dodge (movement-mastery.ts): spirals in the rapier form, moon blades in the great form.
export function moonPopFeed(g, x, y, count, share, now = 0) {
  return durable(g).uses > 0 || g.moonbeam?.action?.form === 'great' ? moonBlades(g, x, y, count, share, now) : moonSpirals(g, x, y, now);
}
function extras(g, a, now, moveName, share, length, width, shape = 'line', arc = 0) {
  if (a.origin !== 'direct') return;
  const plan = g.moonbeamEchoPlan?.(), copies = Array.isArray(plan) ? plan : plan?.copies;
  for (const c of (copies || []).slice(0, 3)) queue(g, a, 'copy', clamp(c.delay, 0, 5), { origin: 'echo', share: share * clamp(c.share, 0, 1), length, width, moveName, shape, arc });
  const clone = g.moonbeamClone?.(now);
  if (clone && Number.isFinite(clone.x) && Number.isFinite(clone.y)) queue(g, { ...a, x: clone.x, y: clone.y }, 'copy', 0, { origin: 'clone', share: share * clamp(clone.share, 0, 1, .5), length, width, moveName, shape, arc });
}
function queue(g, a, what, wait, extra = {}) {
  const q = moonbeamState(g).queue.find(q => !q.on); if (!q) return;
  Object.assign(q, { on: true, what, wait, a: structuredClone(a), ...extra });
}
function tap(g, a, now) {
  const k = moonbeamState(g); commit(g, a, now, 'tap'); k.combo = (k.combo % 3) + 1; const c = centre(g); a.x = c.x; a.y = c.y;
  const great = a.form === 'great', share = great ? M.great.share : M.tap.shares[k.combo - 1], length = reach(g, great ? M.great.reach : M.tap.reach), width = great ? M.great.width : k.combo === 3 ? M.tap.thrustWidth : M.tap.width;
  const shape = great || k.combo < 3 ? 'sweep' : 'line', arc = great ? M.great.arc : M.tap.arc;
  const contact = great ? M.contact.great : M.contact.rapier;
  visual(g, `tap-${k.combo}`, now, a, great ? M.great.cadence : M.tap.cadence, contact);
  queue(g, a, 'tap', contact, { share, length, width, shape, arc });
}
function beginDash(g, a, now, great) {
  a.mode = 'dash'; a.travel = 0; a.limit = great ? M.great.dash : M.medium.dash; a.speed = great ? M.great.speed : M.medium.speed;
  a.startX = a.x; a.startY = a.y;
  a.dashShare = great ? M.great.mediumShare : M.medium.share; a.age = 0; moonbeamState(g).action = a;
  visual(g, 'medium', now, a, a.limit / a.speed);
}
// The light step: one action that carries the Wayfarer along its line and cuts as it goes. Its direction is fixed at release:
// the stick, else the attack drag, else the aim. Earlier releases queued the cuts at the start point and an instant `evade`
// after them; those queue records still resolve as before when an old snapshot restores them.
function beginStep(g, a, h, now) {
  const great = a.form === 'great', d = h.move && Math.hypot(h.move.x, h.move.y) > .1 ? unit(h.move) : h.drag && Math.hypot(h.drag.x, h.drag.y) > .1 ? unit(h.drag) : { x: a.dx, y: a.dy };
  a.dx = d.x; a.dy = d.y; a.mode = 'step'; a.age = 0; a.travel = 0; a.limit = M.light.step; a.time = great ? M.light.greatTravel : M.light.travel;
  a.cut = 0; a.stuck = false; a.warded = false; a.startX = a.x; a.startY = a.y; moonbeamState(g).action = a;
  if (great) visual(g, 'crossed', now, a, .35, M.contact.crossed); else visual(g, 'flurry', now, a, .4, M.contact.flurry);
}
// When each cut of the step lands (seconds into the step): the rapier's three flurry cuts, or the empowered overhead and level cuts.
const stepCuts = (a) => a.form === 'great' ? 2 : M.light.shares.length;
const stepCutAt = (a, i) => a.form === 'great' ? M.contact.crossed + i * M.great.crossGap : M.contact.flurry + i * M.light.gap;
// A cut covers the line from where the step began through where the Wayfarer is now and on ahead: what it passed and what it faces.
function stepCut(g, a, now, i) {
  if (a.form === 'great') {
    const vertical = i === 0, width = vertical ? M.great.crossVerticalWidth : M.great.crossHorizontalWidth, phase = vertical ? 'cross-vertical' : 'cross-horizontal';
    // The crossed cut flies on ahead from here; the stretch already crossed is struck as it goes (one phase ledger, so never twice).
    if (a.travel > EPS) lineHit(g, a, now, phase, M.great.lightShare, a.travel, width + .3, a.startX, a.startY, a.dx, a.dy);
    shot(g, a, 'cross', M.great.lightShare, now, { plane: vertical ? 'vertical' : 'horizontal', width, phase, returnEcho: a.rephrase });
    return;
  }
  const share = M.light.shares[i], length = a.travel + reach(g, M.light.reach);
  lineHit(g, a, now, `flurry-${i}`, share, length, M.tap.width, a.startX, a.startY, a.dx, a.dy);
  extras(g, { ...a, x: a.startX, y: a.startY }, now, 'light', share, length, M.tap.width);
}
function tickStep(g, k, a, dt, now) {
  a.age += dt;
  const budget = a.limit * Math.min(1, a.age / Math.max(EPS, a.time)) - a.travel;
  if (!a.stuck && budget > EPS) {
    const moved = move(g, a.dx, a.dy, budget); a.travel += moved;
    if (moved > EPS && !a.warded) { a.warded = true; g.player.invulnerableUntil = Math.max(finite(g.player.invulnerableUntil), now + M.light.invulnerability * 1000); }
    if (moved + EPS < budget) a.stuck = true; // a wall or a body: the cuts still land, from where the step stopped
  }
  const c = centre(g); a.x = c.x; a.y = c.y;
  for (const n = stepCuts(a); a.cut < n && a.age + EPS >= stepCutAt(a, a.cut);) stepCut(g, a, now, a.cut++);
  if (a.cut >= stepCuts(a) && a.age + EPS >= a.time) k.action = null;
}
const BODY_QUEUE = new Set(['tap', 'counter', 'evade', 'auger', 'crossed', 'flurry']);
const busy = (k) => k.ready > EPS || !!k.action || k.queue.some(q => q.on && BODY_QUEUE.has(q.what));
function movementAim(g, input) {
  const d = g.moonbeamMoveAim?.(input); return d && Number.isFinite(d.x) && Number.isFinite(d.y) && Math.hypot(d.x, d.y) > .01 ? unit(d) : null;
}
function beginHold(g, now, direction, actionName, elapsed = 0, released = false, drag = null) {
  const k = moonbeamState(g), a = action(g, now, direction, 'tap');
  // Charging can begin during the previous attack, but the finite full-charge window belongs to
  // this newly admitted action. Power, form, glyph timing and passive eligibility are captured now.
  k.hold = { a, action: actionName, elapsed: Math.min(elapsed, a.times.grace + a.times.full), stance: false, drain: false, tick: 0,
    drag, move: released ? drag : null, released };
  visual(g, 'hold', now, a, a.times.full + a.times.grace);
}
function tickBuffer(g, dt, now, input) {
  const k = g.moonbeam, b = k.buffer; if (!b) return;
  if (!b.released) {
    b.move = movementAim(g, input);
    if (input?.held?.(b.action)) b.elapsed = Math.min(3600, b.elapsed + dt);
    else b.released = true;
  }
  if (busy(k) || k.hold || k.releaseLatch) return;
  k.buffer = null; beginHold(g, now, b.direction, b.action, b.elapsed, b.released, b.move); return true;
}
// Controls (Tim, 2026-12-11: "sometimes when I'm trying to go one direction... it takes you another direction"). A charge is aimed
// and steered when it is let go, not when it was pressed: the aim comes from Game's current aim (moonbeamAimNow, MOON_AIM: the
// swing's pick, a lock or a foe in reach, else the last stick direction), since a hold, and above all a buffered one, was
// pressed a while ago; and the stick is read now, the buffered stick captured at the button's release kept only when the stick
// is now at rest and no foe is in reach. Taps keep their pressed direction (a world tap aims exactly where it was tapped).
function freshAim(g, a) {
  const d = g.moonbeamAimNow?.(); if (!d || !Number.isFinite(d.x) || !Number.isFinite(d.y) || Math.hypot(d.x, d.y) < .01) return;
  const u = unit(g.moonbeamAim?.(d) || d); a.dx = u.x; a.dy = u.y;
}
// The perfect window (charge-ring.ts): it opens with the full tier and lasts the shared width × this action's quickening (its
// times against the table's) × Gathered Breath's wider window, never past the safe window (where an overheld charge is lost).
export function moonbeamPerfect(g, a, t) {
  const T = a?.times; if (!T) return false; const k = clamp(T.full / M.hold.full, .05, 1, 1), w = typeof g?.chargeWindow === 'function' ? g.chargeWindow() : 1;
  return ladderPerfect(t, T.full, T.full + T.safe, k, w);
}
// Moonfall (moonfall.ts): call it down with a full charge when its charge is full. Called from the rapier form it also takes the
// great form for MOONFALL.transform.uses empowered actions (the gauge's transform's own record: uses run out, the rapier returns).
// Returns whether it fell.
function callMoonfall(g, a, now) {
  if (!moonfallRelease(g, a, now)) return false;
  if (a.form === 'rapier') { const s = durable(g); if (s.v === 1 && !(Math.floor(clamp(s.uses, 0, M.uses)) > 0)) s.uses = Math.min(M.uses, MOONFALL.transform.uses); }
  return true;
}
function release(g, h, now, input = null) {
  const k = moonbeamState(g); k.hold = null; const a = h.a, c = centre(g); a.x = c.x; a.y = c.y;
  const t = h.elapsed - a.times.grace;
  if (t < a.times.light) { tap(g, a, now); return; }
  const level = t + EPS >= a.times.full ? 'full' : t + EPS >= a.times.medium ? 'medium' : 'light'; commit(g, a, now, level);
  if (level === 'full' && moonbeamPerfect(g, a, t)) { a.power *= perfectMul(true); a.perfect = true; if (g.message !== undefined && !(now - k.perfectSaidAt < MOONBEAM_HUD.perfectEveryMs)) { g.message = perfectMessage(M.name); k.perfectSaidAt = now; } } // MOONBEAM_HUD: the line at most once a while // a perfect release (charge-ring.ts): the full move strikes harder
  freshAim(g, a); const stick = movementAim(g, input); if (stick) h.move = stick;
  // MOON_DASH_POPS (Tim, 2026-12-28): every charged attack (light, medium, full) counts as a dodge for the dodge pops (Game's
  // moonbeamDashPop: the pops and pop Echoes only, behind one gap shared with real dodges). Moonfall (moonfall.ts): a full-tier
  // release calls the moon down on moonlit foes, on top of its own move, once its cooldown is spent.
  g.moonbeamDashPop?.(now); if (level === 'full') callMoonfall(g, a, now);
  if (g.moonbeamPick?.()) { h.move = null; h.drag = null; } // MOON_AIM: a foe (or a lock) in reach: the step and the dash go at it, as the Verge Cleaver's charge does; the stick (else the button's drag) only with none
  a.fullRefundEligible = a.form === 'great' && level === 'full' && a.useBefore > 0;
  if (level === 'medium' && h.move) { const d = unit(h.move); a.dx = d.x; a.dy = d.y; }
  if (a.form === 'great') {
    if (level === 'light') beginStep(g, a, h, now);
    else if (level === 'medium') beginDash(g, a, now, true);
    else { a.mode = 'spin'; a.age = 0; a.tick = 0; k.action = a; visual(g, 'spin', now, a, M.great.spin, M.great.spinTick); }
  } else if (level === 'light') { beginStep(g, a, h, now); if (a.rephrase) volley(g, a, 2, now, 'dagger'); } else if (level === 'medium') { beginDash(g, a, now, false); if (a.rephrase) volley(g, a, 3, now, 'dagger'); }
  else { a.mode = 'flourish'; a.age = 0; k.action = a; visual(g, 'auger', now, a, .5, M.contact.auger); queue(g, a, 'auger', M.contact.auger); }
}
export function moonbeamPress(g, now = 0, dir = null, actionName = null) {
  const k = moonbeamState(g); if (k.where !== where(g)) cleanArea(g, k, true);
  if (!active(g) || durable(g).v !== 1 || k.opaque || !(g.player?.hp > 0) || k.hold || k.releaseLatch || g.moonbeamBlocked?.(now)) return false;
  if (busy(k) || k.buffer) {
    if (k.buffer) return false;
    k.buffer = { action: actionName || 'attack', elapsed: 0, released: !actionName, direction: dir && Number.isFinite(dir.x) && Number.isFinite(dir.y) ? unit(dir) : null, move: null };
    return true;
  }
  if (!actionName) tap(g, action(g, now, dir, 'tap'), now);
  else beginHold(g, now, dir, actionName);
  return true;
}
export function moonbeamCounterOpen(g, now = g.lastUpdateNow || 0, incomingBlow = false) {
  const k = g.moonbeam, h = k?.hold;
  // Damage paths report a blow after subtracting HP. A stance validated while alive earlier in this
  // same simulation frame can still counter that lethal blow; a dead body on any later frame cannot.
  const alive = g.player?.hp > 0 || incomingBlow === true && Number.isFinite(k?.aliveAt) && k.aliveAt === now;
  return !!(active(g) && alive && h?.stance && !h.released && !k?.releaseLatch);
}
// Kept as a compatibility query: there is no sustained overcharge state or continuous drain.
export function moonbeamOvercharging(g) { return false; }
export function moonbeamCounter(g, now = 0, foe = null) {
  if (!moonbeamCounterOpen(g)) return false;
  const k = g.moonbeam, h = k.hold, a = h.a; k.hold = null; k.releaseLatch = true; commit(g, a, now, 'full');
  if (eligible(g, foe)) {
    const c = centre(g), d = unit({ x: foe.x + .5 - c.x, y: foe.y + .45 - c.y }); a.dx = d.x; a.dy = d.y;
    if (typeof g.moonbeamStun === 'function') g.moonbeamStun(foe, M.counter.stun, now);
    else foe.hitStun = Math.max(finite(foe.hitStun), M.counter.stun * (anchored(g, foe) ? M.counter.resistantStunShare : 1));
  }
  move(g, -a.dy, a.dx, M.counter.evade); const c = centre(g); a.x = c.x; a.y = c.y;
  // The thrust and both beams aim at the parried source from where the sidestep ended, so a lone foe is struck;
  // with no source left (or none given) they keep the line held before the step.
  if (eligible(g, foe)) { const tx = foe.x + .5 - c.x, ty = foe.y + .45 - c.y; if (Math.hypot(tx, ty) > EPS) { const d = unit({ x: tx, y: ty }); a.dx = d.x; a.dy = d.y; } }
  visual(g, 'counter', now, a, .6, M.contact.counter); queue(g, a, 'counter', M.contact.counter); return true;
}
function counterContact(g, a, now) {
  lineHit(g, a, now, 'counter-thrust', M.counter.share * a.finalShare, reach(g, M.medium.dash), .5);
  lineHit(g, a, now, 'counter-beam', M.counter.beamShare * a.finalShare, M.counter.reach, .45);
  lineHit(g, a, now, 'counter-beam', M.counter.beamShare * a.finalShare, M.counter.reach, .45, a.x, a.y, -a.dx, -a.dy);
  flash(g, a, 'counter-beam', a.x, a.y, M.counter.reach);
  if (a.rephrase) volley(g, a, M.rephrase.swordCount, now, 'sword');
}
function tickHold(g, dt, now, input) {
  const k = g.moonbeam, h = k.hold; if (!h) return;
  const held = !h.released && !!input?.held?.(h.action);
  const move = movementAim(g, input);
  // A released buffer has already captured its final stick direction. Live holds keep following the
  // current stick, including returning to neutral so targeting remains their fallback.
  if (!h.released) h.move = move;
  let drag = input?.attackDrag || input?.drag;
  const raw = input?.aimDrag?.(h.action); if (raw && Math.hypot(raw.x, raw.y) > 14) drag = g.aimDragWorld?.(raw.x, raw.y, 90) || drag;
  if (drag && Number.isFinite(drag.x) && Number.isFinite(drag.y)) h.drag = { x: drag.x, y: drag.y };
  if (h.elapsed + EPS >= h.a.times.grace + h.a.times.full + h.a.times.safe) {
    g.player.stamina = Math.max(0, finite(g.player.stamina) - M.hold.penalty); abandon(g, h); k.hold = null; k.releaseLatch = true;
    visual(g, 'exhausted', now, h.a, .3); return;
  }
  if (!held) { release(g, h, now, input); return; }
  h.elapsed += dt;
  const a = h.a, t = h.elapsed - a.times.grace;
  if (t + EPS >= a.times.full + a.times.safe) {
    g.player.stamina = Math.max(0, finite(g.player.stamina) - M.hold.penalty); abandon(g, h); k.hold = null; k.releaseLatch = true;
    visual(g, 'exhausted', now, a, .3); return;
  }
  if (a.form === 'great' && t >= a.times.medium) {
    if (!a.committed) commit(g, a, now, 'medium');
    pull(g, a, dt, M.stance.radius, M.great.pull); h.tick += dt;
    if (h.tick >= M.great.mediumTick) { h.tick %= M.great.mediumTick; const c = centre(g); a.x = c.x; a.y = c.y;
      // Preparation is part of the single charged phase, never a stream of resource/on-hit procs.
      lineHit(g, a, now, `prepare-${Math.floor(h.elapsed / M.great.mediumTick)}`, M.great.mediumTickShare, reach(g, M.great.reach), .35, a.x, a.y, a.dx, a.dy, 'tick'); }
  }
  if (a.form !== 'rapier' || t + EPS < a.times.full) return;
  // The full tier in the rapier with the Moonfall's charge full calls it down and takes the great form (callMoonfall), ahead of the
  // gauge's own transform, which then waits for a later charge (the gauge is kept): one transform at a time, never two.
  if (!h.stance && callMoonfall(g, a, now)) { k.hold = null; k.releaseLatch = true; visual(g, 'transform', now, { ...a, form: 'great' }, .7); return; }
  if (!h.stance && awake(g) && durable(g).gauge >= M.gauge.max) {
    durable(g).gauge = 0; durable(g).uses = M.uses; k.hold = null; k.releaseLatch = true; visual(g, 'transform', now, { ...a, form: 'great' }, .7); return;
  }
  if (!h.stance) { h.stance = true; visual(g, 'stance', now, a, M.hold.safe); }
  pull(g, a, dt, M.stance.radius, M.stance.pull);
}
function tickAction(g, dt, now, input = null) {
  const k = g.moonbeam, a = k.action; if (!a) return;
  if (a.mode === 'step') { tickStep(g, k, a, dt, now); return; }
  if (a.mode === 'flourish') { a.age += dt; if (a.age + EPS >= .5) k.action = null; return; }
  if (a.mode === 'spin') {
    a.age += dt; a.tick += dt; pull(g, a, dt, M.stance.radius, M.great.pull);
    while (a.tick + EPS >= M.great.spinTick) {
      a.tick -= M.great.spinTick; const c = centre(g), index = a.phase++;
      areaHit(g, a, now, `spin-${index}`, M.great.spinShare, reach(g, M.great.reach), c.x, c.y, index ? 'tick' : 'direct'); flash(g, a, 'spin', c.x, c.y, M.great.reach);
      for (let i = 0; i < M.great.spinDirections; i++) {
        const angle = Math.atan2(a.dy, a.dx) + (i + index / M.great.spinDirections) * Math.PI * 2 / M.great.spinDirections;
        // These are damage-bearing radial slashes, not new accepted attacks or proc sources. They share
        // the finite crescent pool, pierce bodies, stop at walls, and Rephrase brings a weaker wave home.
        shot(g, { ...a, x: c.x, y: c.y, dx: Math.cos(angle), dy: Math.sin(angle), credit: [], origin: 'tick' }, 'wave', M.great.spinWaveShare, now,
          { phase: `spin-wave-${index}-${i}`, wallBlast: false, returnEcho: a.rephrase });
      }
    }
    // The dash after the spin goes where the stick points as it starts (Tim, 2026-12-11), else along the charge's aim. The choice
    // is written into the action, so a snapshot taken during the dash resumes along it.
    if (a.age + EPS >= M.great.spin) { const d = movementAim(g, input); if (d) { a.dx = d.x; a.dy = d.y; } beginDash(g, a, now, true); } return;
  }
  const budget = Math.min(a.limit - a.travel, a.speed * dt), moved = move(g, a.dx, a.dy, budget), c = centre(g);
  // Cover the travelled segment from its old origin, so fast dashes cannot skip a body.
  lineHit(g, a, now, 'dash', a.dashShare, moved + .6, M.medium.width); a.x = c.x; a.y = c.y; a.travel += moved;
  if (moved + EPS < budget || a.travel + EPS >= a.limit) {
    extras(g, { ...a, x: a.startX, y: a.startY }, now, 'medium', a.dashShare, a.travel + .6, M.medium.width);
    if (a.form === 'great') { areaHit(g, a, now, 'endpoint', M.great.endpointShare, M.great.blastRadius, c.x, c.y); flash(g, a, 'burst', c.x, c.y, M.great.blastRadius);
      if (a.rephrase) { queue(g, a, 'burst', M.rephrase.echoDelay, { share: M.great.endpointShare * M.rephrase.echoShare, origin: 'rephrase' });
        queue(g, { ...a, dx: -a.dx, dy: -a.dy, credit: [] }, 'copy', M.rephrase.echoDelay, { origin: 'rephrase', share: a.dashShare * M.rephrase.echoShare, length: a.travel + .6, width: M.medium.width, moveName: 'return-dash' }); } }
    // Only the owning full action's completed endpoint pays this receipt (fullRefund 2: it gives back the use its first hit
    // spent and one more, net +1, still capped at `uses`, so a full charge at ten wastes the extra; Tim 2026-12-11). It needs a
    // landed, paid action: a whiffed full charge spends nothing and gets nothing back (net 0), so whiffing never profits.
    // Cancellation never reaches here, and queued/returning copies cannot call this path. The next
    // buffered action is admitted on the following step, after the last-use refund restores its form.
    if (a.form === 'great' && a.move === 'full' && a.origin === 'direct' && a.fullRefundEligible && !a.fullRefundPaid && charged(g, a)) {
      a.fullRefundPaid = true;
      const s = durable(g); if (s.v === 1) s.uses = Math.min(M.uses, s.uses + M.great.fullRefund);
    }
    k.action = null;
  }
}
// The foes a shot is inside of (q.inside: their ids, which is what a snapshot keeps), resolved to the first foe in g.enemies with
// that id, as a find() would, but remembered (frame cost, 2026-12-11): per shot, id -> index, forgotten when the shot's list, the
// foe array or its length changes, and checked against the foe still standing at that index with that id. Runtime only: a restored
// shot is a new object and resolves its ids afresh.
const INSIDE = new WeakMap(), NO_FOES = [];
function insideFoe(g, q, j) {
  const list = g.enemies || NO_FOES, id = q.inside[j]; let c = INSIDE.get(q);
  if (!c) INSIDE.set(q, c = { inside: null, list: null, len: -1, at: new Map() });
  if (c.inside !== q.inside || c.list !== list || c.len !== list.length) { c.inside = q.inside; c.list = list; c.len = list.length; c.at.clear(); }
  const i = c.at.get(id); if (i !== undefined) { const e = list[i]; if (e && String(e.id) === id) return e; }
  for (let k = 0; k < list.length; k++) if (String(list[k].id) === id) { c.at.set(id, k); return list[k]; }
  return undefined;
}
function finishShot(g, q, now, wall) {
  if (q.spiral) { spiralBurst(g, q, now); return; } // a spiral meets a wall: it bursts
  if (wall && q.wallBlast && q.wallBlastShare > 0) { areaHit(g, q.a, now, `${q.phase}-wall`, q.wallBlastShare, M.great.blastRadius, q.x, q.y, q.origin); flash(g, q.a, 'burst', q.x, q.y, M.great.blastRadius); }
  if (q.returnEcho && !q.returning) {
    q.returning = true; q.origin = 'rephrase'; q.a.origin = 'rephrase'; q.a.credit = []; q.a.rr = 0;
    q.share *= M.rephrase.echoShare; q.wallBlastShare *= M.rephrase.echoShare; q.left = M.great.waveRange; q.inside = []; q.dx *= -1; q.dy *= -1; q.returnEcho = false;
  } else q.on = false;
}
function tickShot(g, q, dt, now) {
  if (q.wait > 0) { q.wait -= dt; return; }
  if (q.kind === 'sword') { areaHit(g, q.a, now, q.phase, q.share, .65, q.x, q.y, 'sword'); flash(g, q.a, 'sword', q.x, q.y, .65); q.on = false; return; }
  q.age += dt;
  if (q.spiral) { q.life = finite(q.life) - dt; q.left = M.auger.rephraseRange; if (q.life <= 0) { spiralBurst(g, q, now); return; } } // a spiral lives by its life (MOONFALL.spirals), not its range
  else if (q.age > 8) { q.on = false; return; }
  if (q.seek || q.returning) {
    let target = q.returning ? { x: q.homeX, y: q.homeY } : null, best = M.auger.seek;
    if (!target) for (const e of g.enemies || []) { const d = Math.hypot(e.x + .5 - q.x, e.y + .45 - q.y); if (d < best && eligible(g, e) && sight(g, q.x, q.y, e.x + .5, e.y + .45)) { best = d; target = { x: e.x + .5, y: e.y + .45 }; } }
    if (!target && q.spiral) { SPIRAL_HOME.x = finite(g.player?.x) + .5; SPIRAL_HOME.y = finite(g.player?.y) + .45; target = SPIRAL_HOME; } // no foe: a spiral circles her (one reused point)
    if (target) { const want = Math.atan2(target.y - q.y, target.x - q.x), cur = Math.atan2(q.dy, q.dx), diff = Math.atan2(Math.sin(want - cur), Math.cos(want - cur)), turn = q.spiral ? MOONFALL.spirals.turn : M.auger.turn, angle = cur + clamp(diff, -turn * dt, turn * dt); q.dx = Math.cos(angle); q.dy = Math.sin(angle); }
    if (q.returning && Math.hypot(q.homeX - q.x, q.homeY - q.y) < .3) { q.on = false; return; }
  }
  let distance = Math.min(q.left, q.speed * dt);
  for (let i = 0; i < 32 && distance > EPS && q.on; i++) {
    const s = Math.min(M.pools.maxStep, distance), nx = q.x + q.dx * s, ny = q.y + q.dy * s;
    if (!open(g, nx, ny)) { finishShot(g, q, now, true); break; }
    q.x = nx; q.y = ny; q.left -= s; distance -= s;
    for (let j = q.inside.length - 1; j >= 0; j--) { const e = insideFoe(g, q, j); if (!e || Math.hypot(e.x + .5 - q.x, e.y + .45 - q.y) > q.width + .45) q.inside.splice(j, 1); }
    for (const e of g.enemies || []) { if (!e || Math.hypot(e.x + .5 - q.x, e.y + .45 - q.y) > q.width + .3 || !strikable(g, e) || !sight(g, q.x, q.y, e.x + .5, e.y + .45)) continue;
      if (q.kind === 'auger') {
        let r = q.rehits.find(r => r.id === String(e.id)); if (r && q.age - r.at < M.auger.rehit - EPS) continue;
        if (!r) { if (q.rehits.length >= M.pools.hits) continue; r = { id: String(e.id), at: -1 }; q.rehits.push(r); } r.at = q.age;
      } else { if (q.inside.includes(String(e.id))) continue; if (q.inside.length >= M.pools.hits) break; q.inside.push(String(e.id)); }
      q.a.x = q.x; q.a.y = q.y;
      hit(g, q.a, e, q.spiral ? q.share * spiralPower(g) : q.share, now, q.phase, q.origin, q.kind === 'auger' && q.a.rephrase ? M.auger.repeat : 1, q.kind === 'auger');
    }
  }
  if (q.on && q.left <= EPS) finishShot(g, q, now, false);
}
function tapLands(g, q, now) {
  if (q.shape === 'sweep') sweepHit(g, q.a, now, 'tap', q.share, q.length, q.arc); else lineHit(g, q.a, now, 'tap', q.share, q.length, q.width);
  extras(g, q.a, now, 'tap', q.share, q.length, q.width, q.shape, q.arc); if (q.a.form === 'great') shot(g, q.a, 'wave', M.great.waveShare, now);
}
// The Nunchaku's animation cancel (tool-nunchaku.ts NUNCHAKU.cancelResolvesBlow; Tim, 2026-12-24: "the moon phase should get the
// animation cancel, because you still literally swing the blade"): the plain light swing only (a rapier tap; never the empowered
// tap and its wave, a hold, the step, the dash, the counter or Guiding Moonlight's shots). A tap still on its way lands now, as it
// would have (its own hit, Echo copies and tap credit), and is spent; its cadence is skipped, so the next tap is ready at once.
// Nothing else holding the body (an action, a hold, another queued move) is touched. Returns whether it cancelled anything.
export function moonbeamCancelTap(g, now = 0) {
  const k = g.moonbeam; if (!k || k.opaque || !active(g) || k.hold || k.action || !k.lightTap) return false;
  let landed = false;
  for (const q of k.queue) if (q.on && q.what === 'tap' && q.a?.form === 'rapier') { q.on = false; tapLands(g, q, now); landed = true; } // spent first: it never lands twice
  if (k.queue.some(q => q.on && BODY_QUEUE.has(q.what))) return landed;
  if (!landed && !(k.ready > EPS)) return false;
  k.ready = 0; k.lightTap = false; if (g.player) g.player.attackReadyAt = Math.min(finite(g.player.attackReadyAt), now);
  return true;
}
// Eclipse (Tim, 2026-12-28; lattice-fields.ts TOOL_FORMS.eclipse, Game's moonbeamEclipse: the passive set with the Moon Phase in
// hand): the great form taken at once and kept: its uses stand at `uses` every frame, so no blow drains them and no transform (the
// gauge's or the Moonfall's) is needed or happens. Unset, or the Moon Phase put away, and the form ends at once (uses 0). `k.eclipse`
// marks a form Eclipse holds (saved with the runtime).
function eclipse(g, k, now) {
  const on = g.moonbeamEclipse?.() === true, s = durable(g); if (s.v !== 1) return;
  if (on) { if (!k.eclipse) { k.eclipse = true; if (!(s.uses > 0)) visual(g, 'transform', now, { dx: 1, dy: 0, form: 'great' }, .7); } s.uses = M.uses; }
  else if (k.eclipse) { k.eclipse = false; s.uses = 0; }
}
export function tickMoonbeam(g, dt, now = 0, input = null) {
  const k = g.moonbeam; if (!k) return; if (k.where !== where(g)) cleanArea(g, k, true);
  if (!(g.player?.hp > 0)) { cleanArea(g, k, true); return; }
  k.aliveAt = now;
  eclipse(g, k, now);
  const t = clamp(dt, 0, 1);
  if (!input?.held?.('attack')) k.releaseLatch = false;
  if (!active(g) || g.moonbeamBlocked?.(now)) { if (k.hold || k.action || k.buffer) { abandon(g, k.hold); k.hold = null; k.action = null; k.buffer = null; k.releaseLatch = true; } }
  if (!active(g)) unweave(k);
  const steps = Math.max(1, Math.min(M.pools.substeps, Math.ceil(t / .04))), step = t / steps;
  for (let i = 0; i < steps; i++) {
    k.ready = Math.max(0, k.ready - step); const admitted = tickBuffer(g, step, now, input);
    tickHold(g, admitted ? 0 : step, now, input); tickAction(g, step, now, input);
    for (const q of k.queue) if (q.on) { q.wait -= step; if (q.wait > EPS) continue;
      if (q.what === 'tap') tapLands(g, q, now);
      else if (q.what === 'counter') counterContact(g, q.a, now);
      else if (q.what === 'evade') { if (active(g) && !g.moonbeamBlocked?.(now)) { const d = movementAim(g, input) || { x: q.dx, y: q.dy };
        if (move(g, d.x, d.y, M.light.step) > EPS) g.player.invulnerableUntil = Math.max(finite(g.player.invulnerableUntil), now + M.light.invulnerability * 1000); } }
      else if (q.what === 'auger') shot(g, q.a, 'auger', M.auger.share * q.a.finalShare, now);
      else if (q.what === 'crossed') {
        // Both cuts travel along the same captured aim. Their energy planes cross vertically and
        // horizontally; the second follows the overhead cut instead of making a simultaneous ground V.
        shot(g, q.a, 'cross', M.great.lightShare, now, { plane: 'vertical', width: M.great.crossVerticalWidth, phase: 'cross-vertical', returnEcho: q.a.rephrase });
        shot(g, q.a, 'cross', M.great.lightShare, now, { plane: 'horizontal', width: M.great.crossHorizontalWidth, wait: M.great.crossGap, phase: 'cross-horizontal', returnEcho: q.a.rephrase });
      }
      else if (q.what === 'flurry') { lineHit(g, q.a, now, q.phase, q.share, reach(g, M.light.reach), M.tap.width); extras(g, q.a, now, 'light', q.share, reach(g, M.light.reach), M.tap.width); }
      else if (q.what === 'copy') { if (q.shape === 'sweep') sweepHit(g, q.a, now, 'copy', q.share, q.length, q.arc, q.origin); else lineHit(g, q.a, now, 'copy', q.share, q.length, q.width, q.a.x, q.a.y, q.a.dx, q.a.dy, q.origin); }
      else if (q.what === 'burst') areaHit(g, q.a, now, 'echo-burst', q.share, M.great.blastRadius, q.a.x, q.a.y, q.origin);
      q.on = false;
    }
    for (const q of k.shots) if (q.on) tickShot(g, q, step, now);
    for (const q of k.flashes) if (q.on) { q.life -= step; if (q.life <= 0) q.on = false; }
    tickMoonfall(g, step, now); // Moonfall: decay, the pull, the falling moon and its meteorites
  }
}
// Forestroke's Moon Phase move (MOONBEAM.forestroke): whether it can go now (the Moon Phase in hand, in its rapier form, the gauge
// short of full), and its firing (adds its share, x Brimming, capped; returns the points added, 0 when it cannot go).
export function moonbeamForestrokeReady(g) {
  if (!g?.save || !active(g) || !awake(g)) return false; const s = durable(g); // an unawakened Moon Phase cannot transform: nothing to fill for (Tim, 2026-12-28)
  return !(Math.floor(clamp(s.uses, 0, M.uses)) > 0) && clamp(s.gauge, 0, M.gauge.max) < M.gauge.max;
}
export function moonbeamForestroke(g) {
  if (!moonbeamForestrokeReady(g)) return 0; const s = durable(g), was = clamp(s.gauge, 0, M.gauge.max);
  s.gauge = Math.min(M.gauge.max, was + M.forestroke.gauge * meterFill(g)); return s.gauge - was;
}
export function moonbeamHud(g) {
  const raw = durable(g), s = raw.v === 1 ? raw : { gauge: 0, uses: 0, daggers: 0 }, h = g.moonbeam?.hold, b = g.moonbeam?.buffer;
  const bufferedScale = b ? clamp(g.moonbeamChargeScale?.(M.hold.full) ?? g.chargeQuicken?.(M.hold.full), .1, 1, 1) : 1;
  return { form: s.uses > 0 ? 'great' : 'rapier', holding: !!h || !!b, buffered: !!b, stanceRemaining: h ? Math.max(0, h.a.times.grace + h.a.times.full + h.a.times.safe - h.elapsed) : 0,
    gauge: clamp(s.gauge, 0, M.gauge.max), maximum: M.gauge.max, uses: Math.floor(clamp(s.uses, 0, M.uses)), usesMax: M.uses,
    daggers: Math.floor(clamp(s.daggers, 0, M.rephrase.daggers)), charge: h ? clamp((h.elapsed - h.a.times.grace) / h.a.times.full, 0, 1) : b ? clamp((b.elapsed - M.hold.grace * bufferedScale) / (M.hold.full * bufferedScale), 0, 1) : 0,
    window: h ? Math.max(0, h.a.times.grace + h.a.times.full + h.a.times.safe - h.elapsed) : 0,
    stance: moonbeamCounterOpen(g), overcharging: moonbeamOvercharging(g), moonfall: moonfallHud(g) }; // Moonfall: its charge over the gauge (moonfall.ts)
}
// Known-version snapshots are validated rather than trusted. Unknown versions remain opaque in the owning
// playerRuntime record; root capture preserves them instead of replacing them with null.
export function savedMoonbeamRuntime(g) {
  const k = g.moonbeam; if (!k || k.opaque) return null;
  return structuredClone({ ...k.extra, v: 1, where: k.where, seq: k.seq, combo: k.combo, ready: k.ready, hold: k.hold, action: k.action, buffer: k.buffer,
    shots: k.shots.filter(q => q.on), queue: k.queue.filter(q => q.on), flashes: k.flashes.filter(q => q.on), tapHits: k.tapHits, releaseLatch: k.releaseLatch, paid: k.paid || [], ...(k.eclipse ? { eclipse: true } : {}), ...(k.moonfall ? { moonfall: savedMoonfall(k) } : {}) });
}
function validAction(raw) {
  if (!plain(raw) || !['rapier', 'great'].includes(raw.form) || ![raw.x, raw.y, raw.dx, raw.dy, raw.power].every(Number.isFinite) || raw.power < 0 || raw.power > 1e9 || Math.abs(raw.x) > 1e6 || Math.abs(raw.y) > 1e6) return null;
  const a = structuredClone(raw), d = unit({ x: a.dx, y: a.dy }); a.dx = d.x; a.dy = d.y;
  a.credit = (Array.isArray(a.credit) ? a.credit : []).slice(0, M.pools.hits).filter(q => plain(q) && typeof q.key === 'string' && q.key.length <= 200).map(q => ({ ...q, key: q.key, value: clamp(q.value, 0, M.auger.repeat) }));
  a.id = Math.floor(clamp(a.id, 0, 1e12)); a.age = clamp(a.age, 0, 10); a.rr = clamp(a.rr, 0, 1e12); a.phase = clamp(a.phase, 0, 100);
  a.times = { ...(plain(a.times) ? a.times : {}), ...Object.fromEntries(['grace', 'light', 'medium', 'full', 'safe'].map(key => [key, clamp(a.times?.[key], M.hold[key] * .1, M.hold[key], M.hold[key])])) };
  a.finalShare = clamp(a.finalShare, 1, M.breath.cap, 1);
  a.imbue = clamp(a.imbue, 0, 1e9, 0); // Imbue Weapon's share snapshotted at the press (absent in older runtimes: none)
  a.perfect = a.perfect === true; // a perfect release's power was raised once, at the release; kept as saved
  a.useBefore = Math.floor(clamp(a.useBefore, 0, M.uses)); a.fullRefundEligible = a.fullRefundEligible === true; a.fullRefundPaid = a.fullRefundPaid === true;
  // Before whiffs went free, admission both committed and paid, so an old action without `committed` that says
  // `spent: true` has already paid its use: it keeps `spent` and is never charged again.
  a.spent = a.spent === true; a.committed = typeof a.committed === 'boolean' ? a.committed : a.spent;
  a.origin = ['direct', 'echo', 'clone', 'rephrase', 'dagger', 'sword', 'tick'].includes(a.origin) ? a.origin : 'echo';
  return a;
}
export function restoreMoonbeamRuntime(g, raw) {
  if (!plain(raw) && !g.moonbeam) return null;
  const k = moonbeamState(g); cleanArea(g, k);
  k.opaque = Number.isInteger(raw?.v) && raw.v > 1;
  if (!plain(raw) || raw.v !== 1) return k;
  const known = new Set(['v', 'where', 'seq', 'combo', 'ready', 'hold', 'action', 'buffer', 'shots', 'queue', 'flashes', 'tapHits', 'releaseLatch', 'paid', 'moonfall', 'eclipse']);
  k.extra = Object.fromEntries(Object.entries(raw).filter(([key]) => !known.has(key)));
  k.seq = Math.floor(clamp(raw.seq, 0, 1e12)); k.combo = Math.floor(clamp(raw.combo, 0, 3)); k.ready = clamp(raw.ready, 0, 10);
  k.tapHits = Math.floor(clamp(raw.tapHits, 0, M.rephrase.hits - 1)); k.eclipse = raw.eclipse === true; // Eclipse's hold on the form
  k.paid = (Array.isArray(raw.paid) ? raw.paid : []).filter(r => plain(r) && Number.isFinite(r.id)).slice(-paidCap())
    .map(r => ({ id: Math.floor(clamp(r.id, 0, 1e12)), charged: r.charged === 1 ? 1 : 0 }));
  if (plain(raw.moonfall)) restoreMoonfall(k, raw.moonfall, raw.where === where(g) && g.player?.hp > 0); // Moonfall: the cooldown always, stacks and stones in their own area
  if (raw.where !== where(g) || !(g.player?.hp > 0)) return k;
  if (plain(raw.buffer)) k.buffer = { ...raw.buffer, action: 'attack', elapsed: clamp(raw.buffer.elapsed, 0, 3600), released: true,
    direction: plain(raw.buffer.direction) ? { ...raw.buffer.direction, ...unit(raw.buffer.direction) } : null, move: plain(raw.buffer.move) ? { ...raw.buffer.move, ...unit(raw.buffer.move) } : null };
  const a = validAction(raw.action);
  if (a && a.mode === 'step') { a.limit = clamp(a.limit, 0, M.light.step); a.travel = clamp(a.travel, 0, a.limit); a.time = clamp(a.time, .05, Math.max(M.light.travel, M.light.greatTravel));
    a.cut = Math.floor(clamp(a.cut, 0, stepCuts(a))); a.stuck = a.stuck === true; a.warded = a.warded === true; a.startX = finite(a.startX, a.x); a.startY = finite(a.startY, a.y); k.action = a; }
  if (a && ['dash', 'spin', 'flourish'].includes(a.mode)) { a.limit = clamp(a.limit, 0, M.great.dash); a.travel = clamp(a.travel, 0, a.limit); a.speed = clamp(a.speed, .1, M.great.speed); a.dashShare = clamp(a.dashShare, 0, 5); a.tick = clamp(a.tick, 0, M.great.spinTick); k.action = a; }
  const h = raw.hold, ha = validAction(h?.a);
  if (plain(h) && ha) k.hold = { ...h, a: ha, action: 'attack', elapsed: clamp(h.elapsed, 0, 3600), stance: h.stance === true, drain: h.drain === true, tick: clamp(h.tick, 0, M.great.mediumTick), drag: plain(h.drag) ? { ...h.drag, ...unit(h.drag) } : null, released: true };
  for (const [pool, source] of [[k.shots, raw.shots], [k.queue, raw.queue], [k.flashes, raw.flashes]]) {
    for (const [i, r] of (Array.isArray(source) ? source : []).slice(0, pool.length).entries()) {
      if (!plain(r)) continue;
      if (pool === k.flashes) { if ([r.x, r.y].every(Number.isFinite)) Object.assign(pool[i], { ...r, on: true, life: clamp(r.life, 0, .3), radius: clamp(r.radius, 0, 20) }); continue; }
      const pa = validAction(r.a); if (!pa) continue;
      if (pool === k.queue) { if (!['tap', 'counter', 'evade', 'auger', 'crossed', 'flurry', 'copy', 'burst'].includes(r.what)) continue;
        const direction = unit({ x: r.dx, y: r.dy }); Object.assign(pool[i], { ...r, on: true, a: pa, dx: direction.x, dy: direction.y, wait: clamp(r.wait, 0, 5), share: clamp(r.share, 0, 10), length: clamp(r.length, 0, 40), width: clamp(r.width, 0, 5), shape: r.shape === 'sweep' ? 'sweep' : 'line', arc: clamp(r.arc, 0, 180) }); }
      else {
        if (![r.x, r.y, r.dx, r.dy].every(Number.isFinite) || !['wave', 'cross', 'auger', 'dagger', 'sword'].includes(r.kind)) continue;
        const d = unit({ x: r.dx, y: r.dy }); Object.assign(pool[i], { ...r, on: true, a: pa, dx: d.x, dy: d.y,
          spiral: r.spiral === true && r.kind === 'auger', life: clamp(r.life, 0, MOONFALL.spirals.life, 0), born: Math.floor(clamp(r.born, 0, 1e9, 0)),
          age: clamp(r.age, 0, 8), left: clamp(r.left, 0, M.auger.rephraseRange), speed: clamp(r.speed, 0, 20), width: clamp(r.width, 0, 2),
          wait: clamp(r.wait, 0, 5), share: clamp(r.share, 0, 10), wallBlastShare: clamp(r.wallBlastShare, 0, M.great.blastShare), homeX: finite(r.homeX, r.x), homeY: finite(r.homeY, r.y),
          inside: (Array.isArray(r.inside) ? r.inside : []).filter(q => typeof q === 'string' && q.length <= 160).slice(0, M.pools.hits),
          rehits: (Array.isArray(r.rehits) ? r.rehits : []).filter(q => plain(q) && typeof q.id === 'string' && q.id.length <= 160).slice(0, M.pools.hits).map(q => ({ ...q, id: q.id, at: clamp(q.at, 0, 8) })) });
      }
    }
  }
  if (!active(g)) unweave(k); // loaded with other gear: no Guiding Moonlight effect is restored
  return k;
}
