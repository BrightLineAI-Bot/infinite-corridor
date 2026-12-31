// The Gnomon's hooks into the game (gnomon.ts holds the numbers, gnomon-moves.ts the runtime). game.ts calls only these, each one
// line; this module never imports game.ts.
//   gnomonSwing(game, now)       a melee swing (game.ts primaryAttack, beside unfolderBounce): within reach of its sun it strikes the
//                                sun (its stagger pool; full, the clock stalls); within reach of an hour stone it cracks it; within
//                                reach of a clockwork walker or its guardian it cracks that.
//   gnomonTick(game, dt, now)    each frame: its broken stones kept on its hunt record (so a reload or a pursuit keeps them), its shadow
//                                felt from the sections beside its own (the hunt hook), and Hour Stone, its Echo, its clock turning.
//   gnomonBoost(game)            the all-damage share Hour Stone gives this frame (game.ts Game.update, beside Perfect Rhythm's).
//   gnomonEngaged(game)          for the soundtrack director and tests: whether one is fighting her now, and how.
// Its fall needs no hook of its own: the bounty, Sigil and its Echo are the pool's, its Gnomon Glass boss-skins.ts bossMaterialDrop's.
// Runtime only: game._hourStone (the Echo's twelve-second clock; a new area, by game.area and its section, starts it again), game._gnomonFelt (the section its shadow was last felt from). Nothing
// allocated per frame.
import { GNOMON, GNOMON_ID, HOUR_STONE, HOUR_STONE_ECHO_ID, HOUR_STRIKES, hourStoneBonus, isGnomon } from "./gnomon.js?v=r1560-e58aa9d5a50b";
import { gnomonSunStruck, gnomonStoneStruck, gnomonBotStruck, sunAt, stoneAt, stoneBroken } from "./gnomon-moves.js?v=r1560-e58aa9d5a50b";
import { hasEcho } from "./echoes.js?v=r1560-e58aa9d5a50b";

const hyp = (x, y) => Math.sqrt(x * x + y * y);
const liveGnomon = (game) => { for (const e of game?.enemies || []) if (isGnomon(e) && !e.dead && e.hp > 0) return e; return null; };
const PT = { x: 0, y: 0 };

// ---------------------------------------------------------------- a swing at its sun or its stones
export function gnomonSwing(game, now) {
  const e = liveGnomon(game), p = game?.player; if (!e || !p || e.retreating || e.fleeTo || !(p.hp > 0)) return 0;
  const say = (t) => { game.message = t; }; let struck = 0;
  for (let k = 0; k < (e.gnoRun?.two ? 2 : 1); k++) { sunAt(e, k, PT); if (hyp(PT.x - p.x, PT.y - p.y) <= GNOMON.sun.reach) { const hit = typeof game.artPower === "function" ? Number(game.artPower(now)) || 0 : 0; gnomonSunStruck(e, Math.max(1, hit), say); struck++; break; } }
  const size = Number(e.gnoSize) || GNOMON.dial.size;
  for (let i = 0; i < GNOMON.dial.stones; i++) { if (stoneBroken(e, i)) continue; stoneAt(e, i, PT, size); if (hyp(PT.x - p.x, PT.y - p.y) <= GNOMON.dial.reach) { gnomonStoneStruck(e, i, say); struck++; } }
  const bots = e.gnoFx?.bots; if (Array.isArray(bots)) for (let j = 0; j < bots.length; j++) { const b = bots[j]; if (!b.on) continue; const C = b.kind ? HOUR_STRIKES.guardian : HOUR_STRIKES.clockwork;
    if (hyp(b.x - p.x, b.y - p.y) <= GNOMON.dial.reach + C.size * .5) { gnomonBotStruck(e, j); struck++; } }
  return struck;
}

// ---------------------------------------------------------------- each frame
// Its broken stones live on its hunt (save.worldBeasts.gnomon.active.stones, additive: unknown fields are kept), written when they
// change, read back by a Gnomon loaded without them; so does the tier the hand has righted (active.righted). Its shadow is felt from the sections beside its own, once a section entered.
export const GNOMON_FELT = Object.freeze({ text: "A shadow lies across the ground here, turning the wrong way against the sun.", reach: 1 });
function tickHunt(game) {
  const q = game.save?.worldBeasts?.[GNOMON_ID], a = q?.active, e = liveGnomon(game);
  if (e && a && e.worldBeast === GNOMON_ID) { if (!e.gnoStonesKept) { e.gnoStonesKept = true; const m = Math.floor(Number(a.stones) || 0); if (m > 0) e.gnoBroken = (Number(e.gnoBroken) || 0) | m; const rt = Math.floor(Number(a.righted) || 0); if (rt > 0) e.gnoRighted = Math.max(Number(e.gnoRighted) || 0, rt); }
    else { if ((Number(e.gnoBroken) || 0) !== (Number(a.stones) || 0)) a.stones = Number(e.gnoBroken) || 0; if ((Number(e.gnoRighted) || 0) > (Number(a.righted) || 0)) a.righted = Number(e.gnoRighted) || 0; } }
  if (game.area !== "overworld" || !a || e) return;
  const F = (game._gnomonFelt ||= { rx: NaN, ry: NaN }); if (F.rx === game.rx && F.ry === game.ry) return; F.rx = game.rx; F.ry = game.ry;
  if (!a.retreat && !a.dungeon && Math.max(Math.abs(a.rx - game.rx), Math.abs(a.ry - game.ry)) === GNOMON_FELT.reach) game.message = GNOMON_FELT.text;
}
// ---------------------------------------------------------------- Hour Stone, its Echo
// A twelve-second clock (gnomon.ts HOUR_STONE): her damage climbs 2% a second to 24%, then falls to nothing and climbs again. The clock
// runs on play time; a new area starts it again. S.x / S.y follow her (the clock's face is drawn round her feet).
export function hourStoneState(game) {
  let S = game._hourStone; if (!S) S = game._hourStone = { area: null, rx: NaN, ry: NaN, clock: 0, on: false, x: 0, y: 0, t: 0, turns: 0 };
  if (S.area !== (game.area ?? null) || S.rx !== game.rx || S.ry !== game.ry) { S.area = game.area ?? null; S.rx = game.rx; S.ry = game.ry; S.clock = 0; S.t = 0; } // a new area: the clock starts again
  return S;
}
function tickHourStone(game, dt) {
  if (!hasEcho(game?.save, HOUR_STONE_ECHO_ID)) { if (game._hourStone) game._hourStone.on = false; return; }
  const S = hourStoneState(game), p = game.player; if (!p) return; S.on = true; S.x = p.x; S.y = p.y;
  S.clock += dt; if (S.clock >= HOUR_STONE.cycle) { S.clock -= HOUR_STONE.cycle; S.turns++; } S.t = S.clock;
}
export function gnomonBoost(game) {
  const S = game?._hourStone; if (!S?.on || S.area !== (game.area ?? null) || S.rx !== game.rx || S.ry !== game.ry || !hasEcho(game.save, HOUR_STONE_ECHO_ID)) return 1;
  return 1 + hourStoneBonus(S.clock);
}
export const hourStoneOf = (game) => game?._hourStone?.on ? game._hourStone : null;

export function gnomonTick(game, dt, now) { if (!(dt > 0) || !game?.save) return; tickHunt(game); tickHourStone(game, dt); }

// ---------------------------------------------------------------- for the soundtrack director and tests
const ENGAGED = { engaged: false, gnomon: null, move: null, two: false, umbra: 0, light: true, hp: 1 };
export function gnomonEngaged(game) {
  const e = liveGnomon(game); ENGAGED.gnomon = e; ENGAGED.engaged = !!(e && e.aggro && !e.retreating && !e.fleeTo); ENGAGED.move = e?.gnoMove || null; ENGAGED.two = !!e?.gnoRun?.two;
  ENGAGED.umbra = Number(e?.gnoUmbra) || 0; ENGAGED.light = e ? !!e.gnoLight : true; ENGAGED.hp = e && e.maxHp > 0 ? Math.max(0, e.hp / e.maxHp) : 1; return ENGAGED;
}
