// The Errata's hooks into the game (errata.ts holds the numbers, errata-moves.ts the runtime). game.ts calls only these, each one line;
// this module never imports game.ts.
//   errataTick(game, dt, now)                 each frame: her reach to the True Page (her weapon's, errataReach) and whether her Target
//                                             lock is on it, reduced motion for its cards; its pages felt from a neighbouring section (the
//                                             hunt hook: "Loose pages blow past you, against the wind"); its journal page once it has
//                                             fallen; Erratum's flash fades.
//   errataLandHit(game, e, actual, now)       a hit that landed (game.ts landHit): on the swarm it scatters cards and puts its next shape
//                                             off; on the True Page mid-Rewrite it spoils the heal.
//   errataRewrite(game, now, hazard)          a blow that would fell her (game.ts, before Second Wind): Erratum, its Echo, rewrites it.
//   errataEngaged(game)                       for the soundtrack director and tests: whether one is fighting her now, and how.
//   errataPasteBlocks(game, action, now)      Paste (game.ts cursed, one line): while a page is pasted on her she cannot strike (a swing, a
//                                             shot, a spell, an art: every "attack", "shoot" and "spells" gate); walking, dodging and items
//                                             are free. A brief reminder, at most every ERRATA.paste.nag s.
// Its spoils are the pool's (bounty, Sigil, its Echo), its material, a Gilt Leaf (boss-skins.ts bossMaterialDrop, one line already in
// game.ts defeatEnemy), and its journal page (ERRATA_PAGE, once). Runtime only: game._erratum (Erratum's flash), game._errataReach (the
// reach and what it was read from), game._errataHeard (the section its pages were last felt from). Nothing allocated per frame.
import { ERRATA, ERRATA_ID, ERRATA_PAGE, ERRATUM, ERRATUM_ECHO_ID, isErrata } from "./errata.js?v=r1528-15bd09bdb2a1";
import { errataStruck, errataPasted } from "./errata-moves.js?v=r1528-15bd09bdb2a1";
import { hasEcho } from "./echoes.js?v=r1528-15bd09bdb2a1";
import { primaryProfile } from "./items.js?v=r1528-15bd09bdb2a1";
import { journalOnce } from "./interactions.js?v=r1528-15bd09bdb2a1";

const hyp = (x, y) => Math.sqrt(x * x + y * y);
const liveErrata = (game) => { for (const e of game?.enemies || []) if (isErrata(e) && !e.dead && e.hp > 0) return e; return null; };

// ---------------------------------------------------------------- her reach to the True Page
// Her weapon's reach (items.ts primaryProfile: the Pike's thrust reaches further than fists) plus ERRATA.page.pad, never less than
// ERRATA.page.reach. Read again only when the weapon in hand changes.
export function errataReach(save) { const P = ERRATA.page, prof = primaryProfile(save?.equipment?.primary || null); return Math.max(P.reach, (Number(prof?.range) || 0) + P.pad); }
function reachOf(game) { const item = game.save?.equipment?.primary || null, R = (game._errataReach ||= { item: undefined, k: ERRATA.page.reach }); if (R.item !== item) { R.item = item; R.k = errataReach(game.save); } return R.k; }

// ---------------------------------------------------------------- each frame
export const ERRATA_HEARD = Object.freeze({ reach: 1 });
export function errataTick(game, dt, now) {
  if (!(dt > 0) || !game?.save) return;
  const e = liveErrata(game);
  if (e) { e.errReach = reachOf(game); let lock = null; try { lock = typeof game.lockedTarget === "function" ? game.lockedTarget() : null; } catch { lock = null; } e.errLocked = lock === e; e.errQuiet = !!(game.presentation?.reduceMotion || game.presentation?.safeMode); }
  const F = game._erratum; if (F && F.t > 0) F.t = Math.max(0, F.t - dt);
  const rec = game.save.worldBeasts?.[ERRATA_ID];
  if ((Number(rec?.slain) || 0) > 0 && !game._errataPaged) { game._errataPaged = true; if (game.save.narrative?.journal) journalOnce(game.save, ERRATA_PAGE.id, ERRATA_PAGE.text, ERRATA_PAGE.title); } // its journal page, once (and caught up for one slain before)
  const a = rec?.active; if (game.area !== "overworld" || !a || e) return;
  const H = (game._errataHeard ||= { rx: NaN, ry: NaN }); if (H.rx === game.rx && H.ry === game.ry) return; H.rx = game.rx; H.ry = game.ry;
  if (!a.retreat && !a.dungeon && Math.max(Math.abs(a.rx - game.rx), Math.abs(a.ry - game.ry)) === ERRATA_HEARD.reach) game.message = ERRATA.text.near;
}

// ---------------------------------------------------------------- a hit that landed
export function errataLandHit(game, e, actual, now) {
  if (!(actual > 0) || !isErrata(e) || e.dead) return false; void now;
  const p = game.player; return errataStruck(e, !!e.errOnPage, p?.x, p?.y, (t) => { game.message = t; });
}

// ---------------------------------------------------------------- Erratum, its Echo
// Once every ERRATUM.cooldown ms a blow that would fell her is rewritten: `hp` health, a `guard` ms guard, pushed `push` tiles from the
// nearest live foe (over ground she can stand on: game.moveGrounded, never onto lethal ground). Never a fall into a hazard or a pit (a
// fall is not a blow), nor a death already being resolved. Its clock is the player's echoErratumReadyAt (game.ts PLAYER_CLOCKS).
export function erratumState(game) { return (game._erratum ||= { t: 0, x: 0, y: 0, fired: 0 }); }
export function errataRewrite(game, now, hazard = false) {
  const p = game?.player; if (!p || p.hp > 0 || hazard || game._fatalFall || game.save?.session?.holeDeath || !hasEcho(game.save, ERRATUM_ECHO_ID)) return false;
  if (now < (Number(p.echoErratumReadyAt) || 0)) return false;
  p.hp = ERRATUM.hp; p.echoErratumReadyAt = now + ERRATUM.cooldown; p.invulnerableUntil = Math.max(Number(p.invulnerableUntil) || 0, now + ERRATUM.guard);
  let near = null, best = Infinity; for (const f of game.enemies || []) { if (f.dead || !(f.hp > 0) || f.friendly || f.ambient || f.astralAllyOf) continue; const d = hyp(f.x - p.x, f.y - p.y); if (d < best) { best = d; near = f; } }
  let dx = 0, dy = 1; if (near && best > .01) { dx = (p.x - near.x) / best; dy = (p.y - near.y) / best; }
  if (typeof game.moveGrounded === "function") game.moveGrounded(p, dx * ERRATUM.push, dy * ERRATUM.push, false); else { p.x += dx * ERRATUM.push; p.y += dy * ERRATUM.push; }
  const F = erratumState(game); F.t = ERRATUM.flash; F.x = p.x; F.y = p.y; F.fired++; game.message = "Erratum: the blow that should have felled you is struck out. You stand.";
  return true;
}
export const erratumFlash = (game) => { const F = game?._erratum; return F && F.t > 0 ? F : null; };

// ---------------------------------------------------------------- for the soundtrack director and tests
const ENGAGED = { engaged: false, errata: null, move: null, marked: false, split: false, hp: 1 };
export function errataEngaged(game) {
  const e = liveErrata(game); ENGAGED.errata = e; ENGAGED.engaged = !!(e && e.aggro && !e.retreating && !e.fleeTo); ENGAGED.move = e?.errMove || null; ENGAGED.marked = !!e?.errMarked;
  ENGAGED.split = !!e?.errSplit; ENGAGED.hp = e && e.maxHp > 0 ? Math.max(0, e.hp / e.maxHp) : 1; return ENGAGED;
}

// ---------------------------------------------------------------- Paste: no striking while a page is pasted on her
export const ERRATA_PASTE_GATES = Object.freeze(["attack", "shoot", "spells"]);
export function errataPasteBlocks(game, action, now = 0) {
  if (!ERRATA_PASTE_GATES.includes(action)) return false; const e = liveErrata(game); if (!errataPasted(e)) return false;
  const N = (game._errataNag ||= { at: -Infinity }); if (!(now - N.at < ERRATA.paste.nag * 1000) || now < N.at) { N.at = now; game.message = ERRATA.text.stuck; }
  return true;
}
