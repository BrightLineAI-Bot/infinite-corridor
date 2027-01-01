// The Questing Beast's tables (questing-beast.ts re-exports them, as it always exported them). A leaf module: the Rendhorn (rendhorn.ts)
// reads them for its own row, and questing-beast.ts imports world-beasts.ts, which imports rendhorn.ts, so these live where nothing
// imports anything back.
// Release 187 (Tim, 2026-10-18): far tougher and far more dangerous. About twice the health; each blow takes about
// 27% of maximum health (four unhealed hits kill); it runs fast and barely pauses between attacks.
export const QUESTING_BEAST = { chance: 0.035, minDepth: 4, cooldownSlain: 24, cooldownEscaped: 30, hitsToKill: 55, hpPerLevel: 25, damageShare: 0.27, speed: 1.55, attackGap: .12, staggerResistance: .85, rewardMarks: 150, rewardPerLevel: 15 };
// The Questing Beast and the sea (release 261): never claims a section at least `none` ocean, and in one over `watery` ocean
// its chance is scaled by `wateryChance`.
export const QB_SEA = { none: .9, watery: .3, wateryChance: .25 };
