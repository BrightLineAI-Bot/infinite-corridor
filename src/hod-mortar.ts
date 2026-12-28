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
// A leaf: imports nothing from the game.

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
  pools: Object.freeze({ shells: 3, booms: 3 }),
  boomLife: .35, // seconds the burst's flash is drawn
  view: Object.freeze({ shell: "#5a4a3a", rim: "#e2b26a", mark: "#ffb24a", markDeep: "#7a3a12", boom: "#ffd690", smoke: "#6b5e52" }),
  say: Object.freeze({
    fired: (left) => `Hod Mortar! (${left} shells left)`,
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
const newShell = () => ({ on: false, ox: 0, oy: 0, tx: 0, ty: 0, x: 0, y: 0, z: 0, t: 0, T: 1, power: 0, age: 0 });
const newBoom = () => ({ on: false, x: 0, y: 0, age: 0 });
export function mortarState(game) {
  return (game.hodMortar ||= { where: "", shells: Array.from({ length: HOD_MORTAR.pools.shells }, newShell), booms: Array.from({ length: HOD_MORTAR.pools.booms }, newBoom) });
}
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
// One press of a slot set to Item with the Hod Mortar chosen (game.ts useConsumable). { ok, message }.
export function fireHodMortar(game, now) {
  const save = game.save, M = HOD_MORTAR;
  if (!mortarOwned(save)) return { ok: false, message: M.say.locked };
  const have = mortarShells(save); if (!(have > 0)) return { ok: false, message: M.say.none };
  if (now < (Number(game.hodMortarReadyAt) || 0) || blocked(game, now)) return { ok: false, message: M.say.wait };
  const K = mortarState(game), d = typeof game.artAim === "function" ? game.artAim(null) : null, dx = Number(d?.x) || 0, dy = Number(d?.y) || 0, m = Math.hypot(dx, dy) || 1;
  const cx = game.player.x + .5, cy = game.player.y + .45; mortarLanding(game, cx, cy, dx / m, dy / m, AT);
  if (!K.where && typeof game.orreryWhere === "function") K.where = game.orreryWhere();
  const S = K.shells.find((q) => !q.on); if (!S) return { ok: false, message: M.say.wait }; // every shell in the air (only with the cooldown cut away): wait, nothing spent
  const dist = Math.hypot(AT.x - cx, AT.y - cy);
  S.on = true; S.ox = cx; S.oy = cy; S.tx = AT.x; S.ty = AT.y; S.x = cx; S.y = cy; S.z = 0; S.t = 0; S.T = M.flight.base + dist / M.flight.speed; S.age = 0;
  S.power = Math.max(1, Number(game.hodMortarPower?.(now)) || 1);
  save.consumables[M.item] = have - 1; game.hodMortarReadyAt = now + M.cooldown * 1000;
  game.artVisual?.(now, { x: dx / m, y: dy / m }, "ki-blast", 380); // the push of both hands (the Ki Blast's pose)
  return { ok: true, message: M.say.fired(have - 1) };
}
// The burst at (x, y): every foe within the radius, at most `hits`. Returns how many it struck.
function burst(game, S, now) {
  const B = HOD_MORTAR.blast; let n = 0;
  for (const e of game.enemies || []) {
    if (n >= B.hits || !hittable(game, e)) continue;
    if (Math.hypot(e.x + .5 - S.tx, e.y + .45 - S.ty) > B.radius + Math.max(0, bodyR(e) - .38)) continue;
    n++; game.mortarBlow?.(e, S.power, now, B.stun, S.tx, S.ty, B.knock);
  }
  const b = slot(mortarState(game).booms); b.on = true; b.x = S.tx; b.y = S.ty; b.age = 0;
  return n;
}
// Every frame (game.ts update) while game.hodMortar exists.
export function tickHodMortar(game, dt, now) {
  const K = game.hodMortar; if (!K) return;
  if (!(dt >= 0) || !Number.isFinite(dt)) dt = 0;
  const where = typeof game.orreryWhere === "function" ? game.orreryWhere() : "";
  if (K.where !== where) { for (const s of K.shells) s.on = false; for (const b of K.booms) b.on = false; K.where = where; return; } // a new area: nothing carried over
  for (const S of K.shells) {
    if (!S.on) continue; S.age += dt; S.t = Math.min(S.T, S.t + dt);
    const u = S.T > 0 ? S.t / S.T : 1; S.x = S.ox + (S.tx - S.ox) * u; S.y = S.oy + (S.ty - S.oy) * u; S.z = HOD_MORTAR.flight.height * 4 * u * (1 - u);
    if (S.t >= S.T - EPS) { S.on = false; burst(game, S, now); }
  }
  for (const b of K.booms) if (b.on && (b.age += dt) >= HOD_MORTAR.boomLife) b.on = false;
}
export function liveMortar(game) { const K = game?.hodMortar; let n = 0; if (!K) return 0; for (const s of K.shells) if (s.on) n++; for (const b of K.booms) if (b.on) n++; return n; }

// ---------------------------------------------------------------- presentation (both views' effects pass, combat-visuals.ts)
const P = { x: 0, y: 0 }, pt = (x, y) => { P.x = x; P.y = y; return P; };
// The landing marks (a ring filling as the shell comes down), the shells on their arcs (lifted by their height) and the bursts.
// Reduced motion and safe mode: no pulse, the burst drawn once and fading.
export function drawHodMortar(ctx, game, toScreen, s, t) {
  const K = game?.hodMortar; if (!K) return 0;
  const V = HOD_MORTAR.view, pr = game.presentation || {}, still = !!(pr.reduceMotion || pr.safeMode), R = HOD_MORTAR.blast.radius * s; let drawn = 0;
  ctx.save(); try {
    for (const S of K.shells) { if (!S.on) continue; drawn++; const u = S.T > 0 ? S.t / S.T : 1, [mx, my] = toScreen(pt(S.tx, S.ty)), pulse = still ? 1 : .8 + .2 * Math.sin(t * 18);
      ctx.globalAlpha = .18 + .22 * u; ctx.fillStyle = V.markDeep; ctx.beginPath(); ctx.ellipse(mx, my, R, R * .55, 0, 0, 7); ctx.fill();
      ctx.globalAlpha = .9; ctx.strokeStyle = V.mark; ctx.lineWidth = Math.max(2, s * .08); ctx.beginPath(); ctx.ellipse(mx, my, R * pulse, R * .55 * pulse, 0, 0, 7); ctx.stroke();
      ctx.globalAlpha = .7; ctx.beginPath(); ctx.ellipse(mx, my, R * u, R * .55 * u, 0, 0, 7); ctx.stroke();
      const [x, y] = toScreen(pt(S.x, S.y)), lift = S.z * s, r = Math.max(3, s * .2);
      ctx.globalAlpha = .35; ctx.fillStyle = "#000"; ctx.beginPath(); ctx.ellipse(x, y, r, r * .5, 0, 0, 7); ctx.fill();
      ctx.globalAlpha = 1; ctx.fillStyle = V.shell; ctx.strokeStyle = V.rim; ctx.lineWidth = Math.max(1.5, s * .05); ctx.beginPath(); ctx.arc(x, y - lift, r, 0, 7); ctx.fill(); ctx.stroke(); }
    for (const b of K.booms) { if (!b.on) continue; drawn++; const k = Math.min(1, b.age / HOD_MORTAR.boomLife), [x, y] = toScreen(pt(b.x, b.y)), g = still ? 1 : .5 + .5 * k;
      ctx.globalAlpha = .55 * (1 - k); ctx.fillStyle = V.boom; ctx.beginPath(); ctx.ellipse(x, y, R * g, R * .6 * g, 0, 0, 7); ctx.fill();
      ctx.globalAlpha = .5 * (1 - k); ctx.strokeStyle = V.smoke; ctx.lineWidth = Math.max(2, s * .1); ctx.beginPath(); ctx.ellipse(x, y, R * g * 1.1, R * .66 * g, 0, 0, 7); ctx.stroke(); }
  } finally { ctx.restore(); }
  return drawn;
}
