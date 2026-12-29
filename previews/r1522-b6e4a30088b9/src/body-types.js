// Body types (Tim, 2026-12-27: "let's just keep the buff body... so we can use it for different things"): the Wayfarer's figure as a
// skin, helmet or item selects it, resolved in one place (bodyTypeFor). Presentation only: no rule, stat or generator reads it.
//   default  her own figure (the source model as fitted, close-view-hero.ts state.fit)
//   gaunt    the emaciated figure the Ascetic's Headdress gives (close-view-hero.ts HERO_GAUNT, gauntFit)
//   toned    athletic and sculpted, "not super buff, but toned... highly toned and sculpted" (close-view-hero.ts HERO_BUFF), for both bodies
// BODY_TYPE_RULES is the precedence, first match wins: each rule names what selects it (`skin`: an armour skin worn, cosmetics.ts;
// `ascetic`: the Headdress in hand) and, for a skin, whether it wins over the Headdress (`overAscetic`: Tim: with the Hoopward harness
// worn "I want you to be buff", the Headdress's gold mask kept on the toned body). Pure: no imports but the save's own fields
// (cosmetics.ts and suit-looks.ts read it; it reads nothing of theirs, so no cycle).
export const BODY_TYPES = Object.freeze({
  default: Object.freeze({ id: 'default', name: 'Her own' }),
  gaunt: Object.freeze({ id: 'gaunt', name: 'Gaunt' }),
  toned: Object.freeze({ id: 'toned', name: 'Toned' }),
});
export const BODY_TYPE_RULES = Object.freeze([
  Object.freeze({ skin: 'hoopward:armour', body: 'toned', overAscetic: true }), // the Hoopward harness: toned, over the Headdress too
  Object.freeze({ ascetic: true, body: 'gaunt' }), // the Ascetic's Headdress: gaunt
]);
// `ascetic`: the Headdress in hand (the caller's asceticWorn); `armourSkin`: the armour skin worn (cosmetics.ts wornSkin(save, 'armour')).
export function bodyTypeOf(ascetic, armourSkin) {
  for (const R of BODY_TYPE_RULES) {
    if (R.skin) { if (armourSkin === R.skin && (!ascetic || R.overAscetic)) return R.body; continue; }
    if (R.ascetic && ascetic) return R.body;
  }
  return 'default';
}
// A skin that keeps its own look over the Headdress (its body type wins, the Headdress's mask shown on it): cosmetics.ts bodyLook.
export const skinOverAscetic = (armourSkin) => BODY_TYPE_RULES.some((R) => R.skin === armourSkin && R.overAscetic);
