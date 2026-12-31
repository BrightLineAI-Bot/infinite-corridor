// The Hod Mortar (the Boss Forge, phase 2; design 2026-12-28): a Finesse "bazooka" Sela builds from the Wallwright's Mortar
// Keystones, modelled on the Ki Blast item (ki-blast.ts). It is made once at the Boss Forge (boss-forge.ts FORGE_RECIPES
// 'hod-mortar': save.bossForge.mortar true), and its shells are a carried, counted supply (save.consumables.hodMortar, packed at
// the forge from cinder iron and lumen dust), fired from a quick slot set to Item (spell-slots.ts BUTTON_ITEMS).
//
// A press lobs one shell along the aim. It lands on the nearest foe within `aim.cone` of the aim and `range.max` tiles (at least
// `range.min` away), else `range.max` tiles out; a landing inside a wall is drawn back toward her until it is on open ground. The
// landing is marked on the ground from the moment it is fired (the ring fills as the shell comes down). The shell flies over
// walls in an arc for `flight.base` + distance / `flight.speed` s, then bursts: every foe within `blast.radius` (at most
// `blast.hits`) takes the shell's power, a short stun (a boss or an elite a quarter of it) and a knock outward (never a boss).
// A press inside `cooldown` s of the last, or with every shell of the pool still in the air, is refused and spends nothing.
//
// Its power: (`base` + the melee bonus read as Finesse, game.ts scaledBonus(save, "stamina", "melee")) x `share` x armour's blow
// bonus (game.ts hodMortarPower). Its blows are the Wayfarer's (game.ts mortarBlow: landHit with a `hodMortar` source, never
// melee, so a Boss Forge coating is never spent on it).
//
// Runtime only (game.hodMortar: fixed pools made once, never grown; nothing allocated per frame): a shell in flight is dropped on
// reload or on leaving the area; the cooldown (game.hodMortarReadyAt) is a game clock, shifted by a pause.
// CHARGE TIERS (the Boss Forge, phase 3, 2026-12-29): the slot's press is a hold-or-tap (spell-skills.ts pressSlot, as the Ki Blast's).
// Let go inside `charge.grace` + the second tier's `at` and it is the tap above. Held on, the shell is packed harder: each tier of
// `charge.tiers` lobs one shell (one spent, the same cooldown) whose burst has the tier's `radius` and `power` x the tap's. Capped at
// the Ki Blast's full tier (tests/boss-forge-3.test.ts): the top tier's share x power never passes the Ki Beam's (24 x 1) and its
// radius never the Ki shockwave's (2.4). Held past the top tier's `at` + `overdraw` it lobs itself. A dodge, a stun, death, a curse
// on items or a new area drops a hold (nothing spent); the button must be let go first. Runtime only (hod.hold in the same fixed
// state: nothing allocated per frame); the hold is frame time, so a pause stops it and a reload drops it.
// The Hodback's Mortar Lob (forge-mounts.ts) fires from the same shell pool through lobShell: no shell spent, its own power.
// A leaf: imports nothing from the game but the shared charge ring (charge-ring.ts, a leaf).
import { chargeRingSpec, drawChargeRing, CHARGE_RING } from "./charge-ring.js?v=r1557-71e6708997b1";

export const HOD_MORTAR = Object.freeze({
  v: 1, item: "hodMortar", name: "Hod Mortar", shell: "Hod Mortar shell",
  text: "Sela's mortar, built round a Wallwright's keystone. It lobs a shell over walls to a marked spot along your aim, where it bursts on everything near. It grows with Finesse.",
  cap: 99, // the most shells carried (as every supply)
  base: 10, share: 20, // (base + the Finesse melee bonus) x share: a little under a Ki Blast's 24, on everything in the blast
  cooldown: 3, // seconds between shells
  range: Object.freeze({ min: 2, max: 7 }), // tiles from her centre to the landing
  aim: Object.freeze({ cone: .42 }), // radians either side of the aim a foe may stand and draw the landing onto itself
  flight: Object.freeze({ base: .45, speed: 9, height: 2.2 }), // seconds: base + distance / speed; the arc's top in tiles
  blast: Object.freeze({ radius: 1.6, hits: 12, stun: .35, knock: .5 }),
  backStep: .25, // tiles a walled landing is drawn back toward her each try (at most range.max / backStep tries)
  pools: Object.freeze({ shells: 4, booms: 4 }), // (4: three of hers and the Hodback's lob)
  // the charge (phase 3): `grace` s after the press, then each tier from its `at` s past the grace; held `overdraw` s past the top, it lobs
  charge: Object.freeze({ grace: .12, overdraw: 1.5, tiers: Object.freeze([
    Object.freeze({ id: "tap", name: "Hod Mortar", at: 0, radius: 1.6, power: 1 }),
    Object.freeze({ id: "packed", name: "Packed shell", at: .45, radius: 2, power: 1.1 }),
    Object.freeze({ id: "keystone", name: "Keystone shell", at: 1, radius: 2.4, power: 1.2 }),
  ]), ring: Object.freeze({ small: "#ffd690", medium: "#ffb24a", full: "#fff1c8", track: "#3a2412" }) }),
  boomLife: .35, // seconds the burst's flash is drawn
  view: Object.freeze({ shell: "#5a4a3a", rim: "#e2b26a", mark: "#ffb24a", markDeep: "#7a3a12", boom: "#ffd690", smoke: "#6b5e52" }),
  say: Object.freeze({
    fired: (left, name = "Hod Mortar") => `${name}! (${left} shells left)`,
    none: "You have no Hod Mortar shells. Pack more at the Boss Forge.",
    wait: "The mortar is still settling.",
    locked: "Sela has not built you a Hod Mortar yet (Boss Forge, Mortar Keystone).",
  }),
});

const plain = (v) => !!v && typeof v === "object" && !Array.isArray(v);
const whole = (v) => Math.max(0, Math.min(HOD_MORTAR.cap, Math.floor(Number(v) || 0)));
export const mortarShells = (save) => whole(save?.consumables?.[HOD_MORTAR.item]);
export const mortarOwned = (save) => save?.bossForge?.mortar === true;
// save.consumables.hodMortar made whole (types.ts migrateSave through boss-forge.ts ensureBossForge); absent stays absent.
export function ensureMortarShells(save) { if (plain(save?.consumables) && save.consumables[HOD_MORTAR.item] !== undefined) save.consumables[HOD_MORTAR.item] = mortarShells(save); return save; }

// ---------------------------------------------------------------- runtime
const EPS = 1e-6;
const newShell = () => ({ on: false, ox: 0, oy: 0, oz: 0, tx: 0, ty: 0, x: 0, y: 0, z: 0, t: 0, T: 1, power: 0, age: 0, radius: 1.6, stun: 0, knock: 0, mount: false });
const newBoom = () => ({ on: false, x: 0, y: 0, age: 0, radius: 1.6 });
export function mortarState(game) {
  return (game.hodMortar ||= { where: "", hold: { on: false, slot: "", action: "", elapsed: 0 }, latch: "", shells: Array.from({ length: HOD_MORTAR.pools.shells }, newShell), booms: Array.from({ length: HOD_MORTAR.pools.booms }, newBoom) });
}
const CH = HOD_MORTAR.charge, TOP = CH.tiers[CH.tiers.length - 1];
// The tier a hold of `held` s past the grace reaches (a tier record of HOD_MORTAR.charge.tiers).
export function mortarTier(held) { const x = Number(held) || 0; let T = CH.tiers[0]; for (const q of CH.tiers) if (x + EPS >= q.at) T = q; return T; }
function slot(pool) { let q = pool[0]; for (const x of pool) { if (!x.on) return x; if (x.age > q.age) q = x; } return q; } // full: the oldest gives way
const bodyR = (e) => Math.max(.28, Number(e?.bodyRadius) || .38); // combat.ts enemyBodyRadius, restated (a leaf)
const hittable = (game, e) => typeof game.mortarHittable === "function" ? game.mortarHittable(e) : !!e && !e.dead && !e.untargetable && !e.hidden && e.hp > 0;
const blocked = (game, now) => !(game.player?.hp > 0) || now < (game.player.stunnedUntil || 0) || (typeof game.cursed === "function" && game.cursed("items", now)) || (typeof game.artBlocked === "function" && game.artBlocked(now));

// Where a shell fired from (cx, cy) along (dx, dy) lands: the nearest foe in the cone and range, else full range; drawn back off
// walls. Writes `out` ({ x, y }) and returns it.
export function mortarLanding(game, cx, cy, dx, dy, out) {
  const R = HOD_MORTAR.range, cos = Math.cos(HOD_MORTAR.aim.cone); let best = Infinity;
  out.x = cx + dx * R.max; out.y = cy + dy * R.max;
  for (const e of game.enemies || []) {
    if (!hittable(game, e)) continue; const ex = e.x + .5 - cx, ey = e.y + .45 - cy, d = Math.hypot(ex, ey);
    if (d < R.min || d > R.max || d >= best || (ex * dx + ey * dy) / (d || 1) < cos) continue;
    best = d; out.x = e.x + .5; out.y = e.y + .45;
  }
  if (typeof game.artOpen === "function") { const vx = out.x - cx, vy = out.y - cy, L = Math.hypot(vx, vy) || 1, n = Math.ceil(R.max / HOD_MORTAR.backStep);
    for (let i = 0; i < n && !game.artOpen(out.x, out.y); i++) { const s = Math.max(0, L - (i + 1) * HOD_MORTAR.backStep); out.x = cx + vx / L * s; out.y = cy + vy / L * s; } }
  return out;
}
const AT = { x: 0, y: 0 };
// One shell into the air along the aim from her centre: `power` its blow, `radius`, `stun` and `knock` its burst; `mount` a Hodback
// lob (its own blow, never a shell spent); `from` ({ forward, height } tiles) where it leaves, along the aim and up (the Hodback
// turret's muzzle, forge-mounts.ts): the arc starts there and settles onto the landing (a muzzle in a wall leaves from her centre).
// False when every shell of the pool is in the air.
export function lobShell(game, now, power, radius = HOD_MORTAR.blast.radius, stun = HOD_MORTAR.blast.stun, knock = HOD_MORTAR.blast.knock, mount = false, from = null) {
  const K = mortarState(game), M = HOD_MORTAR, d = typeof game.artAim === "function" ? game.artAim(null) : null, dx = Number(d?.x) || 0, dy = Number(d?.y) || 0, m = Math.hypot(dx, dy) || 1;
  const S = K.shells.find((q) => !q.on); if (!S) return false; // every shell in the air: wait, nothing spent
  const cx = game.player.x + .5, cy = game.player.y + .45; mortarLanding(game, cx, cy, dx / m, dy / m, AT);
  if (!K.where && typeof game.orreryWhere === "function") K.where = game.orreryWhere();
  const dist = Math.hypot(AT.x - cx, AT.y - cy);
  const fw = Math.max(0, Number(from?.forward) || 0), mx = cx + dx / m * fw, my = cy + dy / m * fw, out = fw > 0 && (typeof game.artOpen !== "function" || game.artOpen(mx, my));
  S.on = true; S.ox = out ? mx : cx; S.oy = out ? my : cy; S.oz = Math.max(0, Number(from?.height) || 0); S.tx = AT.x; S.ty = AT.y; S.x = S.ox; S.y = S.oy; S.z = S.oz; S.t = 0; S.T = M.flight.base + dist / M.flight.speed; S.age = 0;
  S.power = Math.max(1, Number(power) || 1); S.radius = Math.max(.5, Math.min(TOP.radius, Number(radius) || M.blast.radius)); S.stun = Math.max(0, Number(stun) || 0); S.knock = Math.max(0, Number(knock) || 0); S.mount = !!mount;
  game.artVisual?.(now, { x: dx / m, y: dy / m }, "ki-blast", 380); // the push of both hands (the Ki Blast's pose)
  return true;
}
// One press of a slot set to Item with the Hod Mortar chosen (game.ts useConsumable), or a charged release of `tier` (a
// HOD_MORTAR.charge.tiers record). { ok, message }.
export function fireHodMortar(game, now, tier = CH.tiers[0]) {
  const save = game.save, M = HOD_MORTAR, T = tier && CH.tiers.includes(tier) ? tier : CH.tiers[0];
  if (!mortarOwned(save)) return { ok: false, message: M.say.locked };
  const have = mortarShells(save); if (!(have > 0)) return { ok: false, message: M.say.none };
  if (now < (Number(game.hodMortarReadyAt) || 0) || blocked(game, now)) return { ok: false, message: M.say.wait };
  const power = Math.max(1, Number(game.hodMortarPower?.(now)) || 1) * T.power;
  if (!lobShell(game, now, power, T.radius)) return { ok: false, message: M.say.wait };
  save.consumables[M.item] = have - 1; game.hodMortarReadyAt = now + M.cooldown * 1000;
  return { ok: true, message: M.say.fired(have - 1, T.name), tier: T.id };
}
// The slot's press, held (spell-skills.ts pressSlot): begins the charge when a shell could be fired now. False: not begun (the press is
// the tap it always was, with its own reasons).
export function mortarChargePress(game, slotId, action, now) {
  const K = mortarState(game), H = K.hold;
  if (H.on) return true; if (K.latch === action) return false;
  if (!mortarOwned(game.save) || !(mortarShells(game.save) > 0) || now < (Number(game.hodMortarReadyAt) || 0) || blocked(game, now) || now < (game.player?.dodgeUntil || 0)) return false;
  H.on = true; H.slot = slotId; H.action = action; H.elapsed = 0;
  if (!K.where && typeof game.orreryWhere === "function") K.where = game.orreryWhere();
  return true;
}
export const mortarCharging = (game) => !!game?.hodMortar?.hold?.on;
function dropHold(K, latch) { const H = K.hold; if (H.on && latch) K.latch = H.action; H.on = false; H.elapsed = 0; }
// The burst at (x, y): every foe within the radius, at most `hits`. Returns how many it struck.
function burst(game, S, now) {
  const B = HOD_MORTAR.blast; let n = 0;
  for (const e of game.enemies || []) {
    if (n >= B.hits || !hittable(game, e)) continue;
    if (Math.hypot(e.x + .5 - S.tx, e.y + .45 - S.ty) > S.radius + Math.max(0, bodyR(e) - .38)) continue;
    n++; game.mortarBlow?.(e, S.power, now, S.stun, S.tx, S.ty, S.knock);
  }
  const b = slot(mortarState(game).booms); b.on = true; b.x = S.tx; b.y = S.ty; b.age = 0; b.radius = S.radius;
  return n;
}
// Every frame (game.ts update) while game.hodMortar exists. `input`: the frame's input (held(action)), for the charge.
export function tickHodMortar(game, dt, now, input = null) {
  const K = game.hodMortar; if (!K) return;
  if (!(dt >= 0) || !Number.isFinite(dt)) dt = 0;
  const where = typeof game.orreryWhere === "function" ? game.orreryWhere() : "";
  if (K.where !== where) { for (const s of K.shells) s.on = false; for (const b of K.booms) b.on = false; if (K.hold) dropHold(K, true); K.where = where; return; } // a new area: nothing carried over
  const H = K.hold;
  if (H && K.latch && input?.held?.(K.latch) !== true) K.latch = "";
  if (H?.on) {
    const held = input?.held?.(H.action) === true;
    if (blocked(game, now) || now < (game.player?.dodgeUntil || 0)) dropHold(K, held); // a dodge, a stun, death, a curse: nothing spent
    else {
      if (held) H.elapsed += dt;
      const x = H.elapsed - CH.grace, over = held && x + EPS >= TOP.at + CH.overdraw;
      if (!held || over) { const T = mortarTier(x); dropHold(K, over); const r = fireHodMortar(game, now, T); game.message = r.message; game.sync?.(); }
    }
  }
  for (const S of K.shells) {
    if (!S.on) continue; S.age += dt; S.t = Math.min(S.T, S.t + dt);
    const u = S.T > 0 ? S.t / S.T : 1; S.x = S.ox + (S.tx - S.ox) * u; S.y = S.oy + (S.ty - S.oy) * u; S.z = HOD_MORTAR.flight.height * 4 * u * (1 - u) + (Number(S.oz) || 0) * (1 - u); // (oz: the muzzle's height, settling to the ground)
    if (S.t >= S.T - EPS) { S.on = false; burst(game, S, now); }
  }
  for (const b of K.booms) if (b.on && (b.age += dt) >= HOD_MORTAR.boomLife) b.on = false;
}
export function liveMortar(game) { const K = game?.hodMortar; let n = 0; if (!K) return 0; if (K.hold?.on) n++; for (const s of K.shells) if (s.on) n++; for (const b of K.booms) if (b.on) n++; return n; }

// ---------------------------------------------------------------- presentation (both views' effects pass, combat-visuals.ts)
const P = { x: 0, y: 0 }, pt = (x, y) => { P.x = x; P.y = y; return P; };
// The landing marks (a ring filling as the shell comes down), the shells on their arcs (lifted by their height) and the bursts.
// Reduced motion and safe mode: no pulse, the burst drawn once and fading.
export function drawHodMortar(ctx, game, toScreen, s, t) {
  const K = game?.hodMortar; if (!K) return 0;
  const V = HOD_MORTAR.view, pr = game.presentation || {}, still = !!(pr.reduceMotion || pr.safeMode); let drawn = 0, R = 0;
  ctx.save(); try {
    for (const S of K.shells) { if (!S.on) continue; drawn++; R = S.radius * s; const u = S.T > 0 ? S.t / S.T : 1, [mx, my] = toScreen(pt(S.tx, S.ty)), pulse = still ? 1 : .8 + .2 * Math.sin(t * 18);
      ctx.globalAlpha = .18 + .22 * u; ctx.fillStyle = V.markDeep; ctx.beginPath(); ctx.ellipse(mx, my, R, R * .55, 0, 0, 7); ctx.fill();
      ctx.globalAlpha = .9; ctx.strokeStyle = V.mark; ctx.lineWidth = Math.max(2, s * .08); ctx.beginPath(); ctx.ellipse(mx, my, R * pulse, R * .55 * pulse, 0, 0, 7); ctx.stroke();
      ctx.globalAlpha = .7; ctx.beginPath(); ctx.ellipse(mx, my, R * u, R * .55 * u, 0, 0, 7); ctx.stroke();
      const [x, y] = toScreen(pt(S.x, S.y)), lift = S.z * s, r = Math.max(3, s * .2);
      ctx.globalAlpha = .35; ctx.fillStyle = "#000"; ctx.beginPath(); ctx.ellipse(x, y, r, r * .5, 0, 0, 7); ctx.fill();
      ctx.globalAlpha = 1; ctx.fillStyle = V.shell; ctx.strokeStyle = V.rim; ctx.lineWidth = Math.max(1.5, s * .05); ctx.beginPath(); ctx.arc(x, y - lift, r, 0, 7); ctx.fill(); ctx.stroke(); }
    for (const b of K.booms) { if (!b.on) continue; drawn++; R = b.radius * s; const k = Math.min(1, b.age / HOD_MORTAR.boomLife), [x, y] = toScreen(pt(b.x, b.y)), g = still ? 1 : .5 + .5 * k;
      ctx.globalAlpha = .55 * (1 - k); ctx.fillStyle = V.boom; ctx.beginPath(); ctx.ellipse(x, y, R * g, R * .6 * g, 0, 0, 7); ctx.fill();
      ctx.globalAlpha = .5 * (1 - k); ctx.strokeStyle = V.smoke; ctx.lineWidth = Math.max(2, s * .1); ctx.beginPath(); ctx.ellipse(x, y, R * g * 1.1, R * .66 * g, 0, 0, 7); ctx.stroke(); }
  } finally { ctx.restore(); }
  return drawn;
}
// The charge ring at her feet (combat-visuals.ts drawChargeRings): the tap's part, then the packed and the keystone tiers.
const RING = chargeRingSpec({ small: CH.ring.small, medium: CH.ring.medium, full: CH.ring.full, track: CH.ring.track });
export function drawMortarRing(ctx, game, toScreen, s, t) {
  const H = game?.hodMortar?.hold, p = game?.player; if (!H?.on || !p || !(p.hp > 0) || !(H.elapsed > CH.grace)) return;
  const [x, y] = toScreen(pt(p.x + .5, p.y + .45)), still = !!(game.presentation?.reduceMotion || game.presentation?.safeMode);
  RING.tap = CH.tiers[1].at; RING.small = CH.tiers[1].at; RING.full = TOP.at; RING.max = TOP.at + CH.overdraw; RING.held = H.elapsed - CH.grace; RING.lo = 0; RING.hi = 0; RING.flash = 0;
  ctx.save(); try { drawChargeRing(ctx, x, y, s * CHARGE_RING.look.radius, RING, still, t); } finally { ctx.restore(); }
}
