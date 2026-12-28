// The Stormwheel's hooks into the game (stormwheel.ts holds the numbers, stormwheel-moves.ts the runtime). game.ts calls only these, each
// one line; this module never imports game.ts.
//   stormwheelSwing(game, now)               a melee swing (game.ts primaryAttack, beside gnomonSwing): within reach of a hailstone it
//                                            cracks it (two break it: the heart reels).
//   stormwheelTick(game, dt, now)            each frame: the Hailheart kept Soaked (the Cloudfront's lightning takes its Soaked bonus on it),
//                                            its thunder heard from the sections beside its own (the hunt hook), and Eyewall's ring counted down.
//   stormwheelDodge(game, now)               a dodge accepted (game.ts, beside belfryDodge): Eyewall, its Echo, raises its calm ring.
//   stormwheelWard(game, source, opts, now)  the share of a blow that reaches her (game.ts packHurt, and the ordinary creatures' shots):
//                                            1, or 1 - EYEWALL.cut for a ranged blow, shot or beam while Eyewall's ring stands.
//   stormwheelEngaged(game)                  for the soundtrack director and tests: whether one is fighting her now, and how.
// Its fall needs no hook of its own: the bounty, Sigil and its Echo are the pool's, its Hailheart Shard boss-skins.ts bossMaterialDrop's.
// Runtime only: game._eyewall (the Echo's ring: seconds left, counted by play time; a new area drops it), game._stormHeard (the section
// its thunder was last heard from). Nothing allocated per frame.
import { STORMWHEEL, STORMWHEEL_ID, EYEWALL, EYEWALL_ECHO_ID, isStormwheel } from "./stormwheel.ts";
import { stormwheelStoneStruck, hailAt, hailBroken } from "./stormwheel-moves.ts";
import { ATTACK_MODULES } from "./monster-pack.ts";
import { soakFoe } from "./cloudfront.ts";
import { hasEcho } from "./echoes.ts";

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
// Its thunder is heard from the sections beside its own, once a section entered (the hunt hook: where the storm is).
export const STORMWHEEL_HEARD = Object.freeze({ text: "Thunder rolls close by, and the wind smells of rain. A storm is turning in the next section.", reach: 1 });
function tickHunt(game) {
  const a = game.save?.worldBeasts?.[STORMWHEEL_ID]?.active; if (game.area !== "overworld" || !a || liveStormwheel(game)) return;
  const H = (game._stormHeard ||= { rx: NaN, ry: NaN }); if (H.rx === game.rx && H.ry === game.ry) return; H.rx = game.rx; H.ry = game.ry;
  if (!a.retreat && !a.dungeon && Math.max(Math.abs(a.rx - game.rx), Math.abs(a.ry - game.ry)) === STORMWHEEL_HEARD.reach) game.message = STORMWHEEL_HEARD.text;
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
  tickHunt(game);
  const S = game._eyewall; if (S && S.left > 0) { eyewallState(game); S.left = Math.max(0, S.left - dt); }
}

// ---------------------------------------------------------------- for the soundtrack director and tests
const ENGAGED = { engaged: false, stormwheel: null, move: null, closed: false, storm: false, soaked: false, hp: 1 };
export function stormwheelEngaged(game) {
  const e = liveStormwheel(game); ENGAGED.stormwheel = e; ENGAGED.engaged = !!(e && e.aggro && !e.retreating && !e.fleeTo); ENGAGED.move = e?.swMove || null; ENGAGED.closed = !!e?.swRun?.closed;
  ENGAGED.storm = !!e?.swStorm; ENGAGED.soaked = (Number(e?.swSoak) || 0) > 0; ENGAGED.hp = e && e.maxHp > 0 ? Math.max(0, e.hp / e.maxHp) : 1; return ENGAGED;
}
