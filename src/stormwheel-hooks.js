// The Stormwheel's hooks into the game (stormwheel.ts holds the numbers, stormwheel-moves.ts the runtime). game.ts calls only these, each
// one line; this module never imports game.ts.
//   stormwheelSwing(game, now)               a melee swing (game.ts primaryAttack, beside gnomonSwing): within reach of a hailstone it
//                                            cracks it (two break it: the heart reels).
//   stormwheelTick(game, dt, now)            each frame: the Hailheart kept Soaked (the Cloudfront's lightning takes its Soaked bonus on it),
//                                            the storm front (stormFrontTick: its wandering weather round the claim, the hail's sting,
//                                            its thunder heard up to three sections off), and Eyewall's ring counted down.
//   stormwheelDodge(game, now)               a dodge accepted (game.ts, beside belfryDodge): Eyewall, its Echo, raises its calm ring.
//   stormwheelWard(game, source, opts, now)  the share of a blow that reaches her (game.ts packHurt, and the ordinary creatures' shots):
//                                            1, or 1 - EYEWALL.cut for a ranged blow, shot or beam while Eyewall's ring stands.
//   stormwheelEngaged(game)                  for the soundtrack director and tests: whether one is fighting her now, and how.
// Its fall needs no hook of its own: the bounty, Sigil and its Echo are the pool's, its Hailheart Shard boss-skins.ts bossMaterialDrop's.
// Runtime only: game._eyewall (the Echo's ring: seconds left, counted by play time; a new area drops it), game._stormHeard (the section
// its thunder was last heard from), game._storm (the storm front here: stormFrontState). Nothing allocated per frame.
import { STORMWHEEL, STORMWHEEL_ID, EYEWALL, EYEWALL_ECHO_ID, STORM_FRONT, isStormwheel } from "./stormwheel.js?v=r1537-d323da700e80";
import { stormwheelStoneStruck, hailAt, hailBroken, stormFrontCentre, stormFrontMemo, eyeRadius } from "./stormwheel-moves.js?v=r1537-d323da700e80";
import { hashSeed } from "./random.js?v=r1537-d323da700e80";
import { dodgeGuarded } from "./combat.js?v=r1537-d323da700e80";
import { aboard } from "./boats.js?v=r1537-d323da700e80";
import { ATTACK_MODULES } from "./monster-pack.js?v=r1537-d323da700e80";
import { soakFoe } from "./cloudfront.js?v=r1537-d323da700e80";
import { hasEcho } from "./echoes.js?v=r1537-d323da700e80";

const hyp = (x, y) => Math.sqrt(x * x + y * y);
const liveStormwheel = (game) => { for (const e of game?.enemies || []) if (isStormwheel(e) && !e.dead && e.hp > 0) return e; return null; };
const PT = { x: 0, y: 0, z: 0 };

// ---------------------------------------------------------------- a swing at its hailstones
export function stormwheelSwing(game, now) {
  const e = liveStormwheel(game), p = game?.player; if (!e || !p || e.retreating || e.fleeTo || !(p.hp > 0)) return 0;
  let struck = 0; const say = (t) => { game.message = t; };
  for (let i = 0; i < STORMWHEEL.stones.count; i++) { if (hailBroken(e, i)) continue; hailAt(e, i, PT); if (hyp(PT.x - p.x, PT.y - p.y) <= STORMWHEEL.stones.reach) { stormwheelStoneStruck(e, i, say); struck++; break; } } // one stone a swing
  return struck;
}

// ---------------------------------------------------------------- each frame
// Its thunder is heard within STORM_FRONT.heard sections of its claim, once a section entered (the hunt hook: which way the storm is).
// STORMWHEEL_HEARD: the line next door, the reach it was first heard at (kept for callers; the storm front's lines are STORM_FRONT.text.heard).
export const STORMWHEEL_HEARD = Object.freeze({ text: STORM_FRONT.text.heard[1], reach: 1 });
const DIR8 = (dx, dy) => STORM_FRONT.dirs[((Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) % 8) + 8) % 8]; // screen axes: +y is south
export const stormHeardLine = (d, dx, dy) => (STORM_FRONT.text.heard[d] || "").replace("{dir}", DIR8(dx, dy));
function tickHunt(game, a) {
  if (game.area !== "overworld" || !a || liveStormwheel(game)) return;
  const H = (game._stormHeard ||= { rx: NaN, ry: NaN }); if (H.rx === game.rx && H.ry === game.ry) return; H.rx = game.rx; H.ry = game.ry;
  const d = Math.max(Math.abs(a.rx - game.rx), Math.abs(a.ry - game.ry)); if (d >= 1 && d <= STORM_FRONT.heard) { game.message = stormHeardLine(d, a.rx - game.rx, a.ry - game.ry); thunderCue(game, d, a.rx - game.rx, a.ry - game.ry); }
}
// Thunder (Tim: "an actual thunder sound plus the message"): a cue for main.ts to hand to battle-sfx.ts stormCue (the effects volume,
// muted as the rest are). `d` the sections off (0 in the storm: a near crack and rumble; further, a far roll), (dx, dy) its way, for the
// pan. The queue keeps the newest STORM_FRONT.cues; main.ts empties it every frame, sound or not.
export function thunderCue(game, d, dx, dy) {
  const q = (game.stormCues ||= []); if (q.length >= STORM_FRONT.cues) q.shift(); const m = Math.hypot(dx, dy) || 1;
  q.push({ sound: d <= 1 ? "thunderNear" : "thunderFar", d, x: (Number(game.player?.x) || 0) + dx / m * 6, y: (Number(game.player?.y) || 0) + dy / m * 6 });
}

// ---------------------------------------------------------------- the storm front (stormwheel.ts STORM_FRONT)
// Its claim stays put; its weather wanders round it (stormFrontCentre). game._storm, made once, holds what the art reads:
//   on (the storm is over this section), band (0 the claim, 1 next door, 2 two off; -1 none), k (0..1 its weight here: rain, wind,
//   hail, dark), calm (she stands in the eye: no sting), shelter (a town), heard (its thunder carries here), cx / cy (the centre in
//   sections), ax / ay (the claim), wind (the gust's heading, radians: the storm turns anticlockwise round its centre), flash (0..1 a
//   lightning flash fading), fx / fy (where the flash is seen from: a unit vector toward the storm), pings (hail striking round her),
//   stung (s since the last sting), gust (1 while a gust blows), pushed (tiles the wind has moved her). Damage: STORM_FRONT.bands[band].sting
//   of her maximum health each `every` s (it can kill); the wind moves her through game.moveGrounded with the brink guard.
const front = (game) => game._storm ||= { on: false, band: -1, k: 0, calm: false, shelter: false, heard: false, cx: 0, cy: 0, ax: 0, ay: 0, wind: 0, flash: 0, fx: 0, fy: -1, next: 1, flashes: 0,
  sting: 0, stings: 0, stung: 99, told: false, gust: 0, gusts: 0, gustLeft: 0, gustNext: 1.5, pushed: 0, area: null, rx: NaN, ry: NaN, pings: Array.from({ length: STORM_FRONT.pings }, () => ({ t: 9, x: 0, y: 0 })) };
export const stormFrontState = (game) => game?._storm || null;
const CENTRE = { x: 0, y: 0 }, MEMO = stormFrontMemo();
export function stormFrontActive(save) { const q = save?.worldBeasts?.[STORMWHEEL_ID], a = q?.active; return a && !a.retreat && !a.dungeon && Number.isInteger(a.rx) && Number.isInteger(a.ry) ? a : null; }
export function stormFrontTick(game, dt, now) {
  const save = game.save, a = stormFrontActive(save), F = STORM_FRONT, S = front(game); tickHunt(game, a);
  if (S.area !== (game.area ?? null) || S.rx !== game.rx || S.ry !== game.ry) { S.area = game.area ?? null; S.rx = game.rx; S.ry = game.ry; S.told = false; S.sting = F.bands[0].every; for (const q of S.pings) q.t = 9; }
  S.stung += dt; S.flash = Math.max(0, S.flash - dt * 2.4); for (const q of S.pings) q.t += dt;
  if (!a || game.area !== "overworld") { S.on = false; S.band = -1; S.k = 0; S.heard = false; return S; }
  stormFrontCentre(save.seed, Number(save.worldBeasts[STORMWHEEL_ID].cycle) || 0, a.rx, a.ry, save.playSeconds, CENTRE, F, MEMO);
  S.cx = CENTRE.x; S.cy = CENTRE.y; S.ax = a.rx; S.ay = a.ry;
  const d = Math.max(Math.abs(game.rx - a.rx), Math.abs(game.ry - a.ry)), cover = Math.max(Math.abs(game.rx - Math.round(S.cx)), Math.abs(game.ry - Math.round(S.cy))) <= F.cover;
  S.band = d < F.bands.length && (cover || d <= 1) ? d : -1; S.on = S.band >= 0; S.heard = d >= 1 && d <= F.heard;
  const e = liveStormwheel(game), p = game.player, B = S.on ? F.bands[S.band] : null;
  S.calm = !!(e && p && !e.retreating && !e.fleeTo && Math.hypot(p.x - e.x, p.y - e.y) <= eyeRadius(e));
  S.k = S.on ? Math.min(1, B.rain) : 0;
  // the wind turns round the centre (anticlockwise on the map): her heading off the centre, a quarter turn on
  { const ox = game.rx + .5 - (S.cx + .5), oy = game.ry + .5 - (S.cy + .5); S.wind = (Math.abs(ox) + Math.abs(oy) > .05 ? Math.atan2(oy, ox) : 0) - Math.PI / 2; }
  // lightning: flashes in the storm, and on the horizon toward it while its thunder carries; each with its thunder
  if (S.on || S.heard) { S.next -= dt; if (S.next <= 0) { S.flashes++; S.next = (S.on ? F.flash.near : F.flash.far) * (.6 + .8 * ((hashSeed(`${save.seed}:storm-flash:${S.flashes}`) % 1000) / 1000)); S.flash = 1;
    const dx = a.rx - game.rx, dy = a.ry - game.ry, m = Math.hypot(dx, dy); S.fx = m > 0 ? dx / m : 0; S.fy = m > 0 ? dy / m : -1; thunderCue(game, S.on ? S.band : d, dx || S.fx, dy || S.fy); } }
  // sheltered: a town, or under a roof (a building or shack interior; game.ts stalkerBarred is the same test)
  S.shelter = !!(game.map?.settlement || game.map?.hamlet || (p && game.stalkerBarred?.(p.x, p.y)));
  if (!S.on || S.calm || S.shelter || !p || !(p.hp > 0) || (e && (e.retreating || e.fleeTo))) { S.gust = 0; return S; }
  // the wind: round the eye in its own section, round the storm's centre elsewhere; a steady drift and gusts; a dodge moves through it
  { let wa = S.wind; if (e && S.band === 0) { const ox = p.x - e.x, oy = p.y - e.y; if (Math.abs(ox) + Math.abs(oy) > .05) wa = S.wind = Math.atan2(oy, ox) - Math.PI / 2; }
    S.gustNext -= dt; if (S.gustNext <= 0) { S.gusts++; S.gustLeft = F.gustFor; S.gustNext = F.gustEvery * (.7 + .6 * ((hashSeed(`${save.seed}:storm-gust:${S.gusts}`) % 1000) / 1000)); }
    S.gustLeft = Math.max(0, S.gustLeft - dt); S.gust = S.gustLeft > 0 ? 1 : 0;
    const speed = B.drift + (S.gust ? B.gust : 0), now2 = Number.isFinite(now) ? now : 0;
    if (speed > 0 && !dodgeGuarded(p, now2) && !aboard(save) && !game.swimming && game.moveGrounded) { const st = speed * dt; game.moveGrounded(p, Math.cos(wa) * st, Math.sin(wa) * st, false); S.pushed += st; } }
  // the hail's sting: 2% of her health a tick; out in it long enough, it kills
  S.sting -= dt; if (S.sting > 0) return S; S.sting += B.every;
  const max = Math.max(1, Number(save.maxHp) || Number(p.maxHp) || 60), cut = Math.max(1, Math.round(max * B.sting));
  p.hp = Math.max(0, p.hp - cut); S.stings++; S.stung = 0; if (!S.told) { S.told = true; game.message = F.text.sting; }
  { const q = S.pings[S.stings % S.pings.length], h = hashSeed(`${save.seed}:storm-ping:${S.stings}`); q.t = 0; q.x = ((h % 100) / 100 - .5) * 1.2; q.y = (((h >>> 8) % 100) / 100 - .5) * .8; }
  return S;
}
// ---------------------------------------------------------------- Eyewall, its Echo
export function eyewallState(game) {
  let S = game._eyewall; if (!S) S = game._eyewall = { area: null, rx: NaN, ry: NaN, left: 0, raised: 0, cut: 0 };
  if (S.area !== (game.area ?? null) || S.rx !== game.rx || S.ry !== game.ry) { S.area = game.area ?? null; S.rx = game.rx; S.ry = game.ry; S.left = 0; } // a new area drops the ring
  return S;
}
export function stormwheelDodge(game, now) {
  if (!hasEcho(game?.save, EYEWALL_ECHO_ID)) return false; const S = eyewallState(game); S.left = EYEWALL.seconds; S.raised++; return true;
}
export const eyewallOn = (game) => { const S = game?._eyewall; return !!S && S.left > 0 && S.area === (game.area ?? null) && S.rx === game.rx && S.ry === game.ry; };
// A ranged blow: a pack move tagged ranged or beam, a blow marked as a shot or beam, or an ordinary creature's strike from range.
const RANGED_TAGS = Object.freeze(["ranged", "beam", "projectile"]);
export function rangedBlow(game, source, opts) {
  if (opts && (opts.beam || opts.projectile || opts.ranged || opts.shot)) return true;
  const tags = opts?.source ? ATTACK_MODULES[opts.source]?.tags : null; if (Array.isArray(tags)) { for (const t of RANGED_TAGS) if (tags.includes(t)) return true; return false; }
  const p = game?.player; return !opts && !!source && Number(source.range) > 0 && !!p && hyp((Number(source.x) || 0) - p.x, (Number(source.y) || 0) - p.y) > 1.6;
}
export function stormwheelWard(game, source, opts, now) {
  if (!eyewallOn(game) || !hasEcho(game.save, EYEWALL_ECHO_ID) || !rangedBlow(game, source, opts)) return 1;
  game._eyewall.cut++; return 1 - EYEWALL.cut;
}

export function stormwheelTick(game, dt, now) {
  if (!(dt > 0) || !game?.save) return;
  const e = liveStormwheel(game); if (e && Number.isFinite(now)) soakFoe(e, now, 1); // the Hailheart is always Soaked
  stormFrontTick(game, dt, now);
  const S = game._eyewall; if (S && S.left > 0) { eyewallState(game); S.left = Math.max(0, S.left - dt); }
}

// ---------------------------------------------------------------- for the soundtrack director and tests
const ENGAGED = { engaged: false, stormwheel: null, move: null, closed: false, storm: false, soaked: false, hp: 1 };
export function stormwheelEngaged(game) {
  const e = liveStormwheel(game); ENGAGED.stormwheel = e; ENGAGED.engaged = !!(e && e.aggro && !e.retreating && !e.fleeTo); ENGAGED.move = e?.swMove || null; ENGAGED.closed = !!e?.swRun?.closed;
  ENGAGED.storm = !!e?.swStorm; ENGAGED.soaked = (Number(e?.swSoak) || 0) > 0; ENGAGED.hp = e && e.maxHp > 0 ? Math.max(0, e.hp / e.maxHp) : 1; return ENGAGED;
}
