// The Joka's hooks into the game (kaiju.ts holds the numbers, kaiju-moves.ts the runtime). game.ts calls only these, each one line;
// this module never imports game.ts.
//   kaijuGrabInput(game, input, now)    held in its hand (Grab and Throw): each attack or dodge pressed is taken and counted toward tearing
//                                       free sooner. There is no prompt on the screen (Tim's standing rule: she simply mashes).
//   kaijuLandHit(game, e, actual, now)  a hit of hers that landed: Conduit Arc, its Echo (every `every`th, an arc leaps to the foes near).
//   kaijuEngaged(game)                  for the soundtrack director and tests: whether one is fighting her now, and how.
// Its fall needs no hook of its own: the bounty, Sigil and its Echo are the pool's.
// Runtime only: game._conduitArc (the Echo's count and its flashes: a fixed pool). Nothing allocated per frame.
import { CONDUIT_ARC, CONDUIT_ARC_ECHO_ID, isKaiju } from "./kaiju.js?v=r1523-cec14b3e4e87";
import { hasEcho, echoDamage } from "./echoes.js?v=r1523-cec14b3e4e87";

const hyp = (x, y) => Math.sqrt(x * x + y * y);
export const liveKaiju = (game) => { for (const e of game?.enemies || []) if (isKaiju(e) && !e.dead && e.hp > 0 && !e.kinJoinOf) return e; return null; };
// The Joka holding her now (any: a kin joiner holds as its host does), or null.
function holder(game, id) { for (const e of game?.enemies || []) if (isKaiju(e) && e.id === id && !e.dead && e.kjRun?.hold?.on) return e; return null; }

// ---------------------------------------------------------------- Grab and Throw
export function kaijuGrabInput(game, input, now) {
  const p = game?.player; if (!p?.heldFirm || !(now < (p.heldUntil || 0))) return false;
  const e = holder(game, p.heldBy); if (!e) return false;
  let n = 0; if (input.consume?.("attack")) n++; if (input.consume?.("dodge")) n++;
  if (n) e.kjMash = (Number(e.kjMash) || 0) + n; return true;
}

// ---------------------------------------------------------------- the walking tremor (kaiju.ts KAIJU.tremor; packWorld's kaijuQuake)
// `share` of her maximum health, certain: no dodge, jump or hit window turns it (the ground itself shakes), and it starts no hit window
// of its own (a tremor never swallows the next real blow); never below 1 health; never in a settlement's sanctuary. Its sound, the deepest
// tread (battle-sfx.ts footApato), queued on game.stormCues (main.ts plays them through the effects bus). Returns the health it took.
export const KAIJU_QUAKE_CUES = 4;
export function kaijuQuake(game, e, share, x, y, sanctuary = null) {
  const p = game?.player; if (!p || !(p.hp > 0) || !(share > 0)) return 0;
  if (sanctuary && hyp(p.x - sanctuary.x, p.y - sanctuary.y) < sanctuary.radius) return 0;
  const max = Number(game.save?.maxHp) || Number(p.maxHp) || 100, n = Math.max(1, Math.round(max * share)), took = Math.max(0, Math.min(n, Math.ceil(p.hp) - 1));
  if (took > 0) p.hp -= took;
  const q = (game.stormCues ||= []); if (q.length >= KAIJU_QUAKE_CUES) q.shift(); q.push({ sound: "footApato", x: Number(x) || 0, y: Number(y) || 0 });
  game.kaijuQuakeAt = game.lastUpdateNow || 0; return took;
}

// ---------------------------------------------------------------- Conduit Arc, its Echo
// Every `every`th hit she lands, an arc from the foe struck to up to `chain` others within `reach` of it, `share` of the Echo damage each.
const FLASHES = 4;
function arcState(game) { return (game._conduitArc ||= { n: 0, fired: 0, flash: Array.from({ length: FLASHES * CONDUIT_ARC.chain }, () => ({ on: false, x0: 0, y0: 0, x1: 0, y1: 0, at: -1e9 })) }); }
const NEAR = new Array(CONDUIT_ARC.chain).fill(null), NEAR_D = new Float64Array(CONDUIT_ARC.chain);
function arcable(f, e) { return f && f !== e && !f.dead && f.hp > 0 && !f.playerAlly && !f.astralCompanionOf && !f.mount && !f.ambient && !f.passiveBehavior && !f.untargetable; }
export function kaijuLandHit(game, e, actual, now) {
  if (!(actual > 0) || !e || !hasEcho(game?.save, CONDUIT_ARC_ECHO_ID)) return false; const S = arcState(game); S.n++; if (S.n % CONDUIT_ARC.every) return false;
  S.fired++; let n = 0; const R = CONDUIT_ARC.reach, C = CONDUIT_ARC.chain;
  for (const f of game.enemies || []) { if (!arcable(f, e)) continue; const d = hyp(f.x - e.x, f.y - e.y); if (d > R) continue;
    if (n < C) { NEAR[n] = f; NEAR_D[n] = d; n++; } else { let far = 0; for (let i = 1; i < n; i++) if (NEAR_D[i] > NEAR_D[far]) far = i; if (d < NEAR_D[far]) { NEAR[far] = f; NEAR_D[far] = d; } } }
  const world = game.glyphWorld?.(now), dmg = Math.max(1, Math.round(echoDamage(game.save) * CONDUIT_ARC.share));
  for (let i = 0; i < n; i++) { const f = NEAR[i]; NEAR[i] = null; if (!f) continue; world?.damage?.(f, dmg);
    let q = S.flash[0]; for (const k of S.flash) { if (!k.on) { q = k; break; } if (k.at < q.at) q = k; } q.on = true; q.x0 = e.x + .5; q.y0 = e.y + .45; q.x1 = f.x + .5; q.y1 = f.y + .45; q.at = now; }
  return n > 0;
}
// The flashes (each drawn for CONDUIT_ARC.flash s after `at`, by the renderer's clock). Returned for the art: the pool or null.
export const conduitArcFlash = (game) => game?._conduitArc?.flash || null;

// ---------------------------------------------------------------- for the soundtrack director and tests
const ENGAGED = { engaged: false, kaiju: null, move: null, holding: false, hp: 1 };
export function kaijuEngaged(game) {
  const e = liveKaiju(game); ENGAGED.kaiju = e; ENGAGED.engaged = !!(e && e.aggro && !e.retreating && !e.fleeTo); ENGAGED.move = e?.kjMove || null; ENGAGED.holding = !!e?.kjHolding;
  ENGAGED.hp = e && e.maxHp > 0 ? Math.max(0, e.hp / e.maxHp) : 1; return ENGAGED;
}
