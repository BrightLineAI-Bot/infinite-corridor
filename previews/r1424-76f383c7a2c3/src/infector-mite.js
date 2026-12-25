// The Infector Mite (Tim's Cripple kit, release step 1, 2026-11-29; Tim: "The Infector Mite is an item, not a tool"). A
// carried, counted supply (save.consumables.infectorMite, as every other supply), used from a quick slot set to Item (A, B, C
// or D; the preset's item is chosen in Pack → Supplies, spell-slots.ts BUTTON_ITEMS). Each press releases one mite on the
// ground beside the Wayfarer and spends one from the stack. At most MITE.live are alive at once; a press at the cap is refused
// with a short message and spends nothing.
//
// A mite is a small crawling summon: it runs to a foe within MITE.leash tiles of the Wayfarer, bites it and lays Cripple
// stacks (cripple.ts). Its bite and the strength of its Cripple scale with Finesse (the bonus a Finesse tool adds to a hit,
// game.ts miteBonus), fixed when it is released. It has little health: the foe it bites strikes back now and then, and can
// kill it. It lives MITE.life seconds (about three minutes), the last MITE.fade fading out. Mites follow the Wayfarer from
// area to area (set down beside her on arrival).
//
// Finding it (MITE_FIND): one Infector hive per world, in the open world, MITE_FIND.ring sections out, laid after generation
// as the very last object of its section (game.ts loadArea), so no generator output changes. The section is chosen by the seed
// from a versioned hash (MITE_FIND.key) and recorded in the save the first time: the first candidate not yet explored, so
// ground a journey has already seen is never changed. Opening the hive gives MITE_FIND.grant mites and the recipe; after that
// they are forged in Pack → Supplies from cinder iron and lumen dust (MITE_RECIPE), up to MITE.cap carried.
//
// Bounds: a fixed pool of MITE.live mites, bite flashes and one jar flash, made once per Game and reused; nothing is allocated
// per frame. Target scans run at most every MITE.scan seconds per mite. Everything runs on the update's dt, so pause and
// background stop it exactly. Live mites are saved (playerRuntime.infectorMites, savedMites/restoreMites) and resume exactly.
//
// Save (additive at schema 14, normalised by ensureInfectorMite in freshSave and migrateSave): save.infectorMite =
//   { v: 1, unlocked: bool (the recipe), find: null | { v, i, rx, ry, state: "waiting" | "opened", x?, y? } },
// and save.consumables.infectorMite (a whole number, absent until the first one).
import { homePass, registerFindObject } from "./relic-hunter.js?v=r1424-76f383c7a2c3"; // re-homing's pass-on (2026-12-21)
import { hashSeed } from "./random.js?v=r1424-76f383c7a2c3";
import { CRIPPLE, crippleStrength } from "./cripple.js?v=r1424-76f383c7a2c3";

export const MITE = Object.freeze({
  item: "infectorMite", name: "Infector Mite",
  text: "A jar of sickly, glowing mites. Crack it open: one mite scuttles out, hunts the foes near you and bites them, laying Cripple, a damage over time that grows with every stack.",
  cap: 99, // the most carried (as every supply)
  live: 5, // the most alive at once
  life: 180, fade: 2, // seconds each lives; the last `fade` it fades out and no longer bites
  hp: Object.freeze({ share: .5, min: 10 }), // its health: `share` of the Wayfarer's maximum health, at least `min`
  speed: 4.4, // tiles a second
  leash: 7, // a foe this near the Wayfarer may be hunted; one that strays farther is let go
  recall: 16, // a mite this far from the Wayfarer is set down beside her again
  follow: 1.05, // with nothing to hunt, each mite keeps its own place this far round the Wayfarer
  reach: .45, // a bite lands within this many tiles of the foe's edge
  scan: .3, // seconds between a mite's looks for a foe
  release: .7, // released this far in front of the Wayfarer (beside her when that is not open ground)
  // The bite: `base` + `finesse` × the Finesse bonus, every `every` seconds; each bite lays `stacks` Cripple stacks.
  bite: Object.freeze({ every: 1.1, base: 2, finesse: .12, stacks: 1 }),
  // The foe it bites strikes back every `every` seconds for `share` of its own blow (at least `min`), unless it is staggered.
  retaliate: Object.freeze({ every: 2, share: .2, min: 1 }), // an ordinary foe kills one in about 15-20 s of biting, a hard hitter much sooner
  flash: Object.freeze({ bite: .28, death: .45, jar: .5 }), // how long the bite, death and released-jar flashes show
  colors: Object.freeze({ shell: "#2d1a3f", shellHi: "#5d3a86", glow: "#9fe35a", eye: "#e6ff9c", leg: "#1a0f26", jar: "#c9b07a", jarDark: "#6e5a35", cork: "#7a4f2c" }),
  view: Object.freeze({ scale: 1.6, drawn: 1.35 }), // Close View's model scale (close-view-companion-models.ts infectorMite); Standard View draws it `drawn` times its size, to read at phone size
  say: Object.freeze({
    released: (live, left) => `An Infector Mite scuttles out (${live} out, ${left} left).`,
    full: "Five mites are already out.",
    none: "You have no Infector Mites.",
    faded: "An Infector Mite fades away.",
    died: "An Infector Mite is crushed.",
  }),
});
export const MITE_FIND = Object.freeze({
  v: 1, key: "infector-mite-find:v1", // a new placement rule takes a new key, never a change to this one
  ring: Object.freeze({ min: 10, max: 18 }), // sections from Ember Refuge (|rx| + |ry|)
  tries: 64, // candidates read before giving up (each already explored is passed over)
  grant: 5, // mites in the hive
  scent: 2, // within this many sections (either way) of a waiting hive, entering a section tells of it
  away: 5, edge: 2, // laid at least `away` tiles from the section's entry and `edge` tiles from its edges
  name: "An Infector hive", opened: "An Infector hive, emptied",
  drawn: 1.6, // drawn this many times its base size, to read at phone size
});
export const MITE_RECIPE = Object.freeze({ cinderIron: 3, lumenDust: 2, makes: 1 }); // Pack → Supplies, once the hive is found

const plain = (v) => !!v && typeof v === "object" && !Array.isArray(v);
const num = (v, lo, hi, d = 0) => { const n = Number(v); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d; };
const whole = (v) => Math.max(0, Math.min(MITE.cap, Math.floor(Number(v) || 0)));
export const mitesCarried = (save) => whole(save?.consumables?.[MITE.item]);

// ---------------------------------------------------------------- the save
function normalFind(f) {
  if (!plain(f) || !Number.isInteger(f.rx) || !Number.isInteger(f.ry) || !["waiting", "opened"].includes(f.state)) return null;
  const out = { ...f, v: MITE_FIND.v, i: Math.max(0, Math.floor(Number(f.i) || 0)) };
  if (!(Number.isFinite(out.x) && Number.isFinite(out.y))) { delete out.x; delete out.y; }
  return out;
}
export function ensureInfectorMite(save) {
  if (!save || typeof save !== "object") return null;
  const raw = plain(save.infectorMite) ? save.infectorMite : {};
  save.infectorMite = { ...raw, v: 1, unlocked: raw.unlocked === true, find: normalFind(raw.find) };
  if (plain(save.consumables) && MITE.item in save.consumables) save.consumables[MITE.item] = whole(save.consumables[MITE.item]);
  return save.infectorMite;
}
const record = (save) => (plain(save?.infectorMite) && save.infectorMite.v === 1 ? save.infectorMite : ensureInfectorMite(save));

// ---------------------------------------------------------------- crafting (Pack → Supplies)
export const miteRecipeOpen = (save) => record(save)?.unlocked === true;
export function craftInfectorMite(save) {
  const R = MITE_RECIPE, m = (save.materials ||= {}), iron = Math.max(0, Number(m.cinderIron) || 0), dust = Math.max(0, Number(m.lumenDust) || 0), have = mitesCarried(save);
  if (!miteRecipeOpen(save)) return { ok: false, message: "Find an Infector hive first: it teaches the recipe." };
  if (have + R.makes > MITE.cap) return { ok: false, message: "You cannot carry any more Infector Mites." };
  if (iron < R.cinderIron || dust < R.lumenDust) return { ok: false, message: `A jar of mites takes ${R.cinderIron} cinder iron and ${R.lumenDust} lumen dust (you have ${iron} and ${dust}).` };
  m.cinderIron = iron - R.cinderIron; m.lumenDust = dust - R.lumenDust; (save.consumables ||= {})[MITE.item] = have + R.makes;
  return { ok: true, message: `You seal ${R.makes === 1 ? "a jar" : `${R.makes} jars`} of Infector Mites (${have + R.makes} carried).` };
}

// ---------------------------------------------------------------- the find
// The i-th candidate section: a ring from MITE_FIND.ring and a place round it, both from the seed. Pure.
export function miteFindCandidate(seed, i) {
  const h = hashSeed(`${seed}:${MITE_FIND.key}:${i}`), R = MITE_FIND.ring, d = R.min + (h % (R.max - R.min + 1)), t = (h >>> 8) % (4 * d), q = Math.floor(t / d), k = t % d;
  return q === 0 ? { rx: d - k, ry: k } : q === 1 ? { rx: -k, ry: d - k } : q === 2 ? { rx: k - d, ry: -k } : { rx: k, ry: k - d };
}
// Records the hive's section the first time (the first candidate from `from` not yet explored). Returns the record or null.
export function chooseMiteFind(save, from = 0) {
  const F = record(save); if (!F) return null;
  if (F.find && from <= F.find.i) return F.find;
  const explored = plain(save.explored) ? save.explored : {};
  for (let i = from; i < from + MITE_FIND.tries; i++) { const c = miteFindCandidate(save.seed, i); if (!explored[`${c.rx},${c.ry}`]) return (F.find = { v: MITE_FIND.v, i, rx: c.rx, ry: c.ry, state: "waiting" }); }
  return F.find = null;
}
const HAZARD = /water|lava|pit|chasm|canyon|void|Gate|wall|Wall|sea|Sea|shoal|marsh|ice/;
function openSpot(map, seed, rx, ry) {
  const w = map.width || Math.round(Math.sqrt(map.tiles.length)) || 32, h = Math.floor(map.tiles.length / w), entry = map.entry || { x: w / 2, y: h / 2 }, E = MITE_FIND.edge;
  const taken = new Set((map.objects || []).map((o) => `${Math.round(o.x)},${Math.round(o.y)}`)), open = [];
  for (const t of map.tiles) if (t && !t.blocked && !t.environment && !t.structure && !t.chasm && !t.elev && t.x >= E && t.y >= E && t.x < w - E && t.y < h - E && Math.hypot(t.x - entry.x, t.y - entry.y) >= MITE_FIND.away && !taken.has(`${t.x},${t.y}`) && !HAZARD.test(String(t.kind))) open.push(t);
  return open.length ? open[hashSeed(`${seed}:${MITE_FIND.key}-at:${rx},${ry}`) % open.length] : null;
}
export const miteHiveObject = (find) => ({ id: `infector-hive:${find.rx},${find.ry}`, kind: "miteHive", name: find.state === "opened" ? MITE_FIND.opened : MITE_FIND.name, x: find.x, y: find.y, state: find.state === "opened" ? "opened" : "closed", actions: find.state === "opened" ? [] : ["open"], actionLabels: { open: "Open the Infector hive" } });
// The open world's hive (game.ts loadArea, the very last object laid in a section). `firstSeen`: no atlas record of this
// section before this load. Returns the laid object or null. A waiting site that turns out to be a town, or to have no open
// ground, passes to the next candidate (this section, now explored, is passed over).
export function layMiteFind(map, save, rx, ry, firstSeen) {
  if (!map?.tiles?.length) return null;
  let f = chooseMiteFind(save); if (!f || f.rx !== rx || f.ry !== ry || f.home?.in) return null; /* phase 2: one kept in a crossing is laid there (treasure-annex.ts) */
  if (!Number.isFinite(f.x)) {
    const at = firstSeen && !map.settlement ? openSpot(map, save.seed, rx, ry) : null;
    if (!at) { if (!homePass(save, f, "infectorMite")) chooseMiteFind(save, f.i + 1); return null; } /* a re-homed site passes on round its new place (relic-hunter.ts RELIC_LEADS.rehome) */
    f.x = at.x; f.y = at.y;
  }
  if (map.objects?.some((o) => o.kind === "miteHive")) return null;
  const o = miteHiveObject(f); (map.objects ||= []).push(o); return o;
}
// A line when a waiting hive lies within MITE_FIND.scent sections of (rx, ry) but not in it; else null.
export function miteScent(save, rx, ry) {
  const f = save?.infectorMite?.find; if (!f || f.state !== "waiting") return null;
  const dx = f.rx - rx, dy = f.ry - ry; if ((!dx && !dy) || Math.max(Math.abs(dx), Math.abs(dy)) > MITE_FIND.scent) return null;
  const way = `${dy < 0 ? "north" : dy > 0 ? "south" : ""}${dx > 0 ? "east" : dx < 0 ? "west" : ""}`;
  return `A dry skittering in the ground, and a sickly green glow on the wind: something nests to the ${way}, no more than ${MITE_FIND.scent} sections off.`;
}
// Opening the hive. { ok, first, given, message }.
export function openMiteHive(save, o) {
  const F = record(save), f = F?.find;
  if (o?.kind !== "miteHive" || !f) return { ok: false, first: false, given: 0, message: "Nothing here to open." };
  Object.assign(o, { state: "opened", actions: [], name: MITE_FIND.opened });
  if (f.state === "opened") return { ok: true, first: false, given: 0, message: "The hive is empty now." };
  f.state = "opened"; F.unlocked = true;
  const c = (save.consumables ||= {}), have = mitesCarried(save), given = Math.min(MITE_FIND.grant, MITE.cap - have); c[MITE.item] = have + given;
  return { ok: true, first: true, given, message: `An Infector hive: ${given} jars of Infector Mites (${have + given} carried). You learn to seal more: ${MITE_RECIPE.cinderIron} cinder iron and ${MITE_RECIPE.lumenDust} lumen dust each, in Pack → Supplies. Set them on a slot set to Item.` };
}

// ---------------------------------------------------------------- the mites (runtime)
// One fixed pool per Game (game.mites). A mite: { on, seq, x, y, hp, maxHp, left, bite, power, cd, hurt, look, target, dx, dy,
// moving }; x, y are entity coordinates, as a foe's (its middle at x + .5, y + .45).
const fresh = () => ({ on: false, seq: 0, x: 0, y: 0, hp: 0, maxHp: 1, left: 0, bite: 0, power: 0, cd: 0, hurt: 0, look: 0, target: null, dx: 1, dy: 0, moving: false });
export function createMitePool() {
  return { mites: Array.from({ length: MITE.live }, fresh), flashes: Array.from({ length: MITE.live * 2 }, () => ({ on: false, kind: "bite", x: 0, y: 0, life: 0 })), jar: { on: false, life: 0 }, map: null, seq: 0 };
}
export const mitesLive = (game) => { let n = 0; for (const m of game?.mites?.mites || []) if (m.on) n++; return n; };
const pool = (game) => (game.mites ||= createMitePool());
const flash = (K, kind, x, y) => { let f = null; for (const q of K.flashes) if (!q.on) { f = q; break; } if (!f) { f = K.flashes[0]; for (const q of K.flashes) if (q.life < f.life) f = q; } f.on = true; f.kind = kind; f.x = x; f.y = y; f.life = MITE.flash[kind] || .3; };
const bodyRadius = (e) => Math.max(.28, Number(e?.bodyRadius) || .38);
const gapTo = (m, e) => Math.hypot(e.x - m.x, e.y - m.y) - bodyRadius(e);
const stand = (game, x, y) => (typeof game.miteCanStand === "function" ? game.miteCanStand(x, y) : true);
const foeOk = (game, e) => (typeof game.miteFoeOk === "function" ? game.miteFoeOk(e) : !!e && !e.dead && e.hp > 0);
// The mite's stats for a Finesse bonus `bonus` and a Wayfarer of `maxHp`.
export function miteStats(bonus, maxHp) {
  const B = Math.max(0, Number(bonus) || 0), hp = Math.max(MITE.hp.min, Math.round((Number(maxHp) || 0) * MITE.hp.share));
  return { bite: MITE.bite.base + MITE.bite.finesse * B, power: crippleStrength(B), hp };
}
// One press: releases a mite and spends one from the stack. { ok, message }.
export function releaseMite(game, now = 0) {
  const save = game.save, have = mitesCarried(save), K = pool(game);
  if (!(have > 0)) return { ok: false, message: MITE.say.none };
  const m = K.mites.find((q) => !q.on); if (!m) return { ok: false, message: MITE.say.full };
  const p = game.player, f = p.facing === "left" ? [-1, 0] : p.facing === "up" ? [0, -1] : p.facing === "down" ? [0, 1] : [1, 0];
  let x = p.x + f[0] * MITE.release, y = p.y + f[1] * MITE.release; if (!stand(game, x, y)) { x = p.x; y = p.y; }
  const S = miteStats(typeof game.miteBonus === "function" ? game.miteBonus() : 0, save.maxHp);
  K.seq = (K.seq + 1) % 1e9; if (!K.map) K.map = game.map;
  Object.assign(m, fresh(), { on: true, seq: K.seq, x, y, hp: S.hp, maxHp: S.hp, left: MITE.life, bite: S.bite, power: S.power, cd: MITE.bite.every * .5, dx: f[0] || 1, dy: f[1] });
  save.consumables[MITE.item] = have - 1;
  K.jar.on = true; K.jar.life = MITE.flash.jar;
  return { ok: true, message: MITE.say.released(mitesLive(game), have - 1) };
}
function pickFoe(game, K, m, p) {
  let best = null, bs = Infinity;
  for (const e of game.enemies || []) {
    if (!foeOk(game, e) || Math.hypot(e.x - p.x, e.y - p.y) > MITE.leash) continue;
    let sc = Math.hypot(e.x - m.x, e.y - m.y), claims = 0;
    for (const q of K.mites) if (q.on && q !== m && q.target === e.id) claims++;
    const r = e.cripple, cap = r ? CRIPPLE.stacks[r.cls] || CRIPPLE.stacks.ordinary : CRIPPLE.stacks.ordinary;
    sc += claims * .8 + (r && r.n >= cap ? 3 : 0); // spread out: a foe already bitten by others, or at its cap, weighs less
    if (sc < bs) { bs = sc; best = e; }
  }
  return best;
}
function findFoe(game, id) { if (id == null) return null; for (const e of game.enemies || []) if (e.id === id) return e; return null; }
function step(game, m, gx, gy, dist) {
  const dx = gx - m.x, dy = gy - m.y, d = Math.hypot(dx, dy); if (!(d > 1e-6)) { m.moving = false; return; }
  const k = Math.min(dist, d) / d, nx = m.x + dx * k, ny = m.y + dy * k; m.dx = dx / d; m.dy = dy / d;
  if (stand(game, nx, ny)) { m.x = nx; m.y = ny; m.moving = true; }
  else if (stand(game, nx, m.y)) { m.x = nx; m.moving = true; }
  else if (stand(game, m.x, ny)) { m.y = ny; m.moving = true; }
  else m.moving = false;
}
// Every frame (game.ts update, after tickGlyphs). Bites land through game.miteBite(m, e, now).
export function tickMites(game, dt, now = 0) {
  const K = game.mites; if (!K) return;
  const p = game.player, t = num(dt, 0, .25);
  if (K.jar.on && (K.jar.life -= t) <= 0) K.jar.on = false;
  for (const f of K.flashes) if (f.on && (f.life -= t) <= 0) f.on = false;
  const arrived = K.map !== game.map; K.map = game.map;
  let slot = 0;
  for (const m of K.mites) {
    if (!m.on) continue;
    const i = slot++;
    m.left -= t; if (!(m.left > 0) || !(m.hp > 0)) { m.on = false; m.target = null; if (!(m.hp > 0)) flash(K, "death", m.x, m.y); continue; }
    if (arrived || Math.hypot(m.x - p.x, m.y - p.y) > MITE.recall) { const a = i * Math.PI * 2 / MITE.live; m.x = p.x + Math.cos(a) * .6; m.y = p.y + Math.sin(a) * .6; if (!stand(game, m.x, m.y)) { m.x = p.x; m.y = p.y; } m.target = null; m.look = 0; continue; }
    const fading = m.left <= MITE.fade;
    m.cd = Math.max(0, m.cd - t); m.hurt = Math.max(0, m.hurt - t); m.look -= t;
    let e = fading ? null : findFoe(game, m.target);
    if (e && (!foeOk(game, e) || Math.hypot(e.x - p.x, e.y - p.y) > MITE.leash)) e = null;
    if (!fading && (!e || m.look <= 0)) { m.look = MITE.scan; e = pickFoe(game, K, m, p) || e; }
    m.target = e ? e.id : null;
    if (!e) { const a = i * Math.PI * 2 / MITE.live; const gx = p.x + Math.cos(a) * MITE.follow, gy = p.y + Math.sin(a) * MITE.follow; if (Math.hypot(gx - m.x, gy - m.y) > .3) step(game, m, gx, gy, MITE.speed * t); else m.moving = false; continue; }
    const gap = gapTo(m, e);
    if (gap > MITE.reach) { step(game, m, e.x, e.y, Math.min(MITE.speed * t, gap - MITE.reach * .6)); continue; }
    m.moving = false; m.dx = e.x - m.x; m.dy = e.y - m.y; { const d = Math.hypot(m.dx, m.dy) || 1; m.dx /= d; m.dy /= d; }
    if (m.cd <= 0) { m.cd = MITE.bite.every; flash(K, "bite", e.x, e.y); if (typeof game.miteBite === "function") game.miteBite(m, e, now); }
    if (m.hurt <= 0 && !e.dead && !((Number(e.hitStun) || 0) > 0)) { // the foe it bites strikes back
      m.hurt = MITE.retaliate.every; const R = MITE.retaliate, blow = Math.max(R.min, (Number(e.damage) || 0) * R.share);
      m.hp -= blow; if (!(m.hp > 0)) { m.on = false; m.target = null; flash(K, "death", m.x, m.y); game.message = MITE.say.died; }
    }
  }
}
export function clearMites(game) { const K = game?.mites; if (!K) return; for (const m of K.mites) { m.on = false; m.target = null; } for (const f of K.flashes) f.on = false; K.jar.on = false; }
// Exact resume: the live mites as plain records (null when none).
export function savedMites(game) {
  const out = []; for (const m of game?.mites?.mites || []) if (m.on) out.push({ v: 1, seq: m.seq, x: m.x, y: m.y, hp: m.hp, maxHp: m.maxHp, left: m.left, bite: m.bite, power: m.power, cd: m.cd, hurt: m.hurt, dx: m.dx, dy: m.dy });
  return out.length ? out : null;
}
export function restoreMites(game, list) {
  const K = pool(game); clearMites(game); K.map = game.map; let i = 0;
  for (const r of Array.isArray(list) ? list : []) {
    if (i >= K.mites.length || !plain(r) || ![r.x, r.y].every(Number.isFinite)) continue;
    const maxHp = num(r.maxHp, 1, 1e6, 1), hp = num(r.hp, 0, maxHp), left = num(r.left, 0, MITE.life);
    if (!(hp > 0) || !(left > 0)) continue;
    Object.assign(K.mites[i++], fresh(), { on: true, seq: Math.floor(num(r.seq, 0, 1e9)), x: r.x, y: r.y, hp, maxHp, left, bite: num(r.bite, 0, 1e5), power: num(r.power, 0, CRIPPLE.maxPower), cd: num(r.cd, 0, MITE.bite.every), hurt: num(r.hurt, 0, MITE.retaliate.every), dx: num(r.dx, -1, 1, 1), dy: num(r.dy, -1, 1) });
  }
  return i;
}

// ---------------------------------------------------------------- presentation
const alphaOf = (m) => Math.max(0, Math.min(1, m.left / MITE.fade));
// Close View (close-view.ts captureActor): the mite as a 3D model (close-view-companion-models.ts infectorMite).
export function mitePresentation(m) {
  if (!m?.on || !Number.isFinite(m.x) || !Number.isFinite(m.y)) return null;
  return { kind: "infectorMite", x: m.x + .5, y: m.y + .62, supportX: m.x + .5, supportY: m.y + .62, lift: 0, yaw: Math.atan2(m.dy, m.dx), scale: MITE.view.scale, pose: m.moving ? "walk" : "idle", alpha: alphaOf(m) };
}
// A mite seen from above at (x, y) pixels, heading (dx, dy); `u` a tile in pixels; `still` for reduced motion; `low` drops the glow.
export function drawMiteBody(ctx, x, y, dx, dy, u, t, alpha = 1, still = false, low = false, moving = true) {
  const C = MITE.colors, a = Math.atan2(dy, dx); u *= MITE.view.drawn;
  ctx.save(); ctx.translate(x, y); ctx.globalAlpha = alpha;
  if (!low) { ctx.fillStyle = C.glow + "40"; ctx.beginPath(); ctx.arc(0, 0, u * .27, 0, 7); ctx.fill(); }
  ctx.fillStyle = "#0000003a"; ctx.beginPath(); ctx.ellipse(0, u * .06, u * .17, u * .07, 0, 0, 7); ctx.fill();
  ctx.rotate(a);
  const wig = still || !moving ? 0 : Math.sin(t * 28) * .35;
  ctx.strokeStyle = C.leg; ctx.lineWidth = Math.max(1, u * .028); ctx.lineCap = "round"; ctx.beginPath();
  for (let k = 0; k < 3; k++) for (const side of [-1, 1]) { const bx = u * (.06 - k * .07), sw = (k % 2 ? wig : -wig) * side; ctx.moveTo(bx, 0); ctx.lineTo(bx + u * (.05 + sw * .1), side * u * .16); ctx.lineTo(bx + u * (.02 + sw * .14), side * u * .2); }
  ctx.stroke();
  ctx.fillStyle = C.shell; ctx.strokeStyle = C.glow; ctx.lineWidth = Math.max(1, u * .02);
  ctx.beginPath(); ctx.ellipse(-u * .03, 0, u * .13, u * .095, 0, 0, 7); ctx.fill(); ctx.stroke(); // the abdomen
  ctx.fillStyle = C.shellHi; ctx.beginPath(); ctx.ellipse(-u * .05, -u * .025, u * .07, u * .035, 0, 0, 7); ctx.fill();
  ctx.fillStyle = C.glow; ctx.beginPath(); ctx.arc(-u * .07, u * .03, u * .018, 0, 7); ctx.arc(-u * .01, -u * .045, u * .014, 0, 7); ctx.fill(); // the sickly spots
  ctx.fillStyle = C.shell; ctx.beginPath(); ctx.ellipse(u * .12, 0, u * .055, u * .05, 0, 0, 7); ctx.fill(); // the head
  ctx.fillStyle = C.eye; ctx.fillRect(u * .14, -u * .03, u * .022, u * .02); ctx.fillRect(u * .14, u * .01, u * .022, u * .02);
  ctx.restore();
}
function drawJar(ctx, x, y, u, k, still) { // the jar cracked open in the Wayfarer's hand, a green puff rising
  const C = MITE.colors; ctx.save(); ctx.translate(x, y); ctx.globalAlpha = Math.min(1, k * 2);
  ctx.fillStyle = C.jar; ctx.strokeStyle = C.jarDark; ctx.lineWidth = Math.max(1, u * .025);
  ctx.beginPath(); ctx.ellipse(0, 0, u * .1, u * .12, 0, 0, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = C.cork; ctx.fillRect(-u * .05, -u * .17, u * .1, u * .05);
  ctx.strokeStyle = C.jarDark; ctx.beginPath(); ctx.moveTo(-u * .04, -u * .1); ctx.lineTo(0, -u * .02); ctx.lineTo(-u * .03, u * .05); ctx.moveTo(0, -u * .02); ctx.lineTo(u * .05, u * .02); ctx.stroke(); // the crack
  const rise = still ? .5 : 1 - k; ctx.fillStyle = MITE.colors.glow + "88"; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc((i - 1) * u * .06, -u * (.2 + rise * .25 + i * .04), u * (.04 + rise * .04), 0, 7); ctx.fill(); }
  ctx.restore();
}
const PT = { x: 0, y: 0 }; // one scratch point for toScreen
// Standard View (and Close View's floor and cards through `capture`): the mites, their bites and deaths, and the jar.
export function drawMites(ctx, game, toScreen, s, t, capture = null) {
  const K = game.mites; if (!K) return;
  const still = !!(game.presentation?.reduceMotion || game.presentation?.safeMode), low = game.presentation?.effectiveQuality === "low", C = MITE.colors;
  ctx.save(); try {
    for (const f of K.flashes) { if (!f.on) continue; PT.x = f.x + .5; PT.y = f.y + .45; const [x, y] = toScreen(PT), k = f.life / (MITE.flash[f.kind] || .3);
      ctx.globalAlpha = k; ctx.strokeStyle = f.kind === "death" ? C.shellHi : C.glow; ctx.lineWidth = Math.max(1.5, s * .05);
      const R = s * (f.kind === "death" ? .3 : .22) * (still ? 1 : 1.3 - .3 * k); ctx.beginPath();
      for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + .4; ctx.moveTo(x + Math.cos(a) * R * .4, y + Math.sin(a) * R * .4); ctx.lineTo(x + Math.cos(a) * R, y + Math.sin(a) * R); }
      ctx.stroke(); }
    ctx.globalAlpha = 1;
    for (const m of K.mites) {
      if (!m.on) continue;
      PT.x = m.x + .5; PT.y = m.y + .62; const [x, y] = toScreen(PT), al = alphaOf(m);
      const captured = capture?.captureActor?.({ source: m, x: m.x + .5, y: m.y + .62, lift: 0, height: .35, draw: (c, unit) => drawMiteBody(c, (m.x + .5) * unit, (m.y + .62) * unit, m.dx, m.dy, unit, t, al, still, low, m.moving), sample: () => mitePresentation(m) });
      if (captured) { if (!low) { ctx.globalAlpha = .35 * al; ctx.fillStyle = C.glow; ctx.beginPath(); ctx.ellipse(x, y, s * .2, s * .09, 0, 0, 7); ctx.fill(); ctx.globalAlpha = 1; } continue; } // Close View: the model, and its glow on the floor
      drawMiteBody(ctx, x, y, m.dx, m.dy, s, t, al, still, low, m.moving);
    }
    if (K.jar.on && game.player) { const p = game.player, side = p.facing === "left" ? -1 : 1; PT.x = p.x + .5 + side * .28; PT.y = p.y + .3; const [x, y] = toScreen(PT); drawJar(ctx, x, y, s, K.jar.life / MITE.flash.jar, still); }
  } finally { ctx.restore(); }
}
const HIVE_JARS = Object.freeze([[-.16, -.02, .1], [.15, .0, .09], [0, -.12, .12]]);
// The Infector hive in the world: a low mound of clay jars, one cracked, a green glow over it while it waits.
export function drawMiteHive(ctx, o, s, now = 0) {
  const C = MITE.colors, cx = (o.x + .5) * s, cy = (o.y + .66) * s, open = o.state === "opened", pulse = open ? 0 : .5 + .5 * Math.sin(now / 480 + o.x);
  ctx.save();
  ctx.translate(cx, cy); ctx.scale(MITE_FIND.drawn, MITE_FIND.drawn); ctx.translate(-cx, -cy);
  if (!open) { const g = ctx.createRadialGradient(cx, cy - s * .15, 0, cx, cy - s * .15, s * .8); g.addColorStop(0, `rgba(159,227,90,${.2 + .14 * pulse})`); g.addColorStop(1, "rgba(120,60,170,0)"); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy - s * .15, s * .8, 0, 7); ctx.fill(); }
  ctx.fillStyle = "#00000040"; ctx.beginPath(); ctx.ellipse(cx, cy + s * .16, s * .38, s * .1, 0, 0, 7); ctx.fill();
  ctx.fillStyle = "#4a3a2a"; ctx.beginPath(); ctx.ellipse(cx, cy + s * .06, s * .36, s * .16, 0, Math.PI, 0); ctx.fill(); // the mound
  for (const [jx, jy, r] of HIVE_JARS) { ctx.fillStyle = C.jar; ctx.strokeStyle = C.jarDark; ctx.lineWidth = Math.max(1, s * .025); ctx.beginPath(); ctx.ellipse(cx + jx * s, cy + jy * s, r * s, r * 1.2 * s, 0, 0, 7); ctx.fill(); ctx.stroke(); ctx.fillStyle = C.cork; ctx.fillRect(cx + (jx - r * .45) * s, cy + (jy - r * 1.5) * s, r * .9 * s, r * .4 * s); }
  if (!open) { ctx.strokeStyle = C.shell; ctx.lineWidth = Math.max(1, s * .03); ctx.beginPath(); ctx.moveTo(cx - s * .04, cy - s * .2); ctx.lineTo(cx + s * .01, cy - s * .1); ctx.lineTo(cx - s * .02, cy - s * .03); ctx.stroke();
    for (let i = 0; i < 3; i++) { const a = now / (500 + i * 120) + i * 2.1; drawMiteBody(ctx, cx + Math.cos(a) * s * .3, cy + s * .1 + Math.sin(a) * s * .08, -Math.sin(a), Math.cos(a), s * .7, now / 1000, 1, false, true); } }
  else { ctx.fillStyle = "#2a1f18"; ctx.beginPath(); ctx.ellipse(cx, cy - s * .2, s * .06, s * .03, 0, 0, 7); ctx.fill(); }
  ctx.restore();
}
registerFindObject("infectorMite", miteHiveObject); // phase 2: a treasure annex may keep it (relic-hunter.ts RELIC_LEADS.rehome.annexShare)
