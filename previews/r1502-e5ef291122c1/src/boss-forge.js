// The Boss Forge (phase 1; design 2026-12-28; Tim, 2026-12-28: "the boss forge... only becomes available after... more than 500 squares
// out from the Ember Refuge... that's really the true start of high rank... you start trying to fine tune your build"). Sela works
// boss materials into trophies, special rounds and the existing boss cosmetics, at a Pack tab of its own (menu-boss-forge.ts) and as
// her own action at the Ember Refuge.
//
// THE UNLOCK: the first time the Wayfarer stands more than BOSS_FORGE.unlockRing sections (rings) out from the Ember Refuge: her
// farthest reach, the straight-line distance of the farthest section in save.explored (quests.ts farthest, the record the far quests,
// the Paths and the Divine Viscera hint read). Never on holding a material. A journey already past it unlocks on load (ensureBossForge
// from freshSave / migrateSave), with its Journal line; in play bossForgeReached (game.ts, where a section is first explored) unlocks
// it with a notice and the Journal line.
//
// THE CARDS: one a boss material she has held or whose boss she has felled. Each shows her count, her kills of that boss (codex.kills)
// and its recipes, grouped Cosmetic / Rounds / Trophy. The cosmetics are the existing boss skins and helmets (boss-skins.ts
// BOSS_SKIN_RECIPES, boss-helmet-looks.ts BOSS_HELMET_RECIPES) and are made by their own crafters (craftBossSkin, craftHelmet), so the
// Wardrobe and the Forge make the same thing the same way. Recipes of materials not in the game yet (`later`) are listed here and
// never shown.
//
// TROPHIES: +`add` to one attribute while worn; one worn at a time (save.bossForge.worn). characterStats and statRank (game.ts) read
// the attributes through trophyStats, one reused object: save.stats is never written, so retraining, the respec and every stat
// point stay exactly as they were.
//
// ROUNDS: a recipe makes `makes` special rounds of a ROUND_KINDS kind (tool-forms.ts) into save.rounds.special; the kind loaded
// (save.rounds.load) is spent first. applyRoundStatus (game.ts landHit, a shot tagged `round`) lays its effect.
//
// SAVE (additive at schema 14): save.bossForge = { v, unlocked, made: { recipe: n }, trophies: { id: true }, worn, ...unknown }.
// Pure rules over the save and the foe: no DOM, no randomness.
import { BOSS_MATERIALS, BOSS_SKIN_RECIPES, craftBossSkin, recipeMissing, skinGateOpen, skinGateLabel } from './boss-skins.js?v=r1502-e5ef291122c1';
import { BOSS_HELMET_RECIPES, HELMET_MATERIALS } from './boss-helmet-looks.js?v=r1502-e5ef291122c1';
import { craftHelmet, helmetRecipeMissing } from './boss-helmets.js?v=r1502-e5ef291122c1';
import { cosmetic, ownsSkin } from './cosmetics.js?v=r1502-e5ef291122c1';
import { ROUNDS, ROUND_KINDS, ensureRounds } from './tool-forms.js?v=r1502-e5ef291122c1';
import { farthest } from './quests.js?v=r1502-e5ef291122c1';

const f = Object.freeze;
export const BOSS_FORGE = f({
  v: 1,
  unlockRing: 500, // more than this many sections (rings) out from the Ember Refuge (Tim, 2026-12-28)
  maxMade: 1e6,
  bossNames: f({ unfolder: 'Unfolder', belfry: 'Wandering Belfry', hoopwarden: 'Hoopwarden', wallwright: 'Wallwright', kitefather: 'Kitefather', hitchcrown: 'Hitchcrown', voidWalker: 'Void Walker', ashenMoth: 'Ashen Moth', gnomon: 'Gnomon', lodestarKeel: 'Lodestar Keel', errata: 'Errata', stormwheel: 'Stormwheel', sidelong: 'Sidelong' }),
  commons: f({ cinderIron: 'cinder iron', lumenDust: 'lumen dust', wood: 'wood', stone: 'stone' }),
  // materials named by recipes before they are in the game (`later` recipes only): never shown
  laterMaterials: f({ gnomonGlass: 'gnomon glass', lodeIron: 'lode iron', sidelongSinew: 'sidelong sinew', hailheartShard: 'hailheart shard', giltLeaf: 'gilt leaf' }),
  groups: f([f(['cosmetic', 'Cosmetic']), f(['rounds', 'Rounds']), f(['trophy', 'Trophy'])]),
  text: f({
    tab: 'Boss Forge',
    locked: 'Sela will work these once you have gone past ring 500',
    what: 'Here she will make trophies, special rounds and the boss cosmetics from what the great beasts leave.',
    reach: (d) => `You have stood ${Math.floor(d).toLocaleString('en-US')} sections out.`,
    title: 'THE BOSS FORGE',
    notice: 'Past ring 500: Sela can work boss materials now. Pack → Boss Forge, or ask her at the Ember Refuge.',
    journal: 'You have gone more than 500 sections out from the Ember Refuge. Sela can work what the great beasts leave into trophies, special rounds and their cosmetics: Pack → Boss Forge, or her own forge at the Refuge.',
    journalTitle: 'The Boss Forge',
    empty: 'Nothing for Sela to work yet. Each boss leaves a material when it falls; bring her one.',
  }),
});

// TROPHIES: by id. `material` the boss material, `cost` by save.materials key, `kills` the least kills of its boss, `stat` and `add`.
export const BOSS_TROPHIES = f({
  foldSeal: f({ name: 'Fold Seal', material: 'netFragment', stat: 'Focus', add: 2, kills: 3, cost: f({ netFragment: 4, lumenDust: 6 }),
    text: 'A square of the Unfolder\'s stone folded shut on itself, gold sealing the seam.' }),
  tollStone: f({ name: 'Toll Stone', material: 'belfryStone', stat: 'Resolve', add: 2, kills: 3, cost: f({ belfryStone: 4, stone: 8, lumenDust: 4 }),
    text: 'A dressed stone on a cord. It hums when anything strikes you.' }),
  rimBand: f({ name: 'Rim Band', material: 'hoopShard', stat: 'Vigor', add: 2, kills: 3, cost: f({ hoopShard: 4, cinderIron: 10, lumenDust: 4 }),
    text: 'A bronze band hammered from the Hoopwarden\'s rim, warm against the arm.' }),
  keystoneCharm: f({ name: 'Keystone Charm', material: 'mortarKeystone', stat: 'Might', add: 2, kills: 3, cost: f({ mortarKeystone: 4, stone: 10, lumenDust: 4 }),
    text: 'The Wallwright\'s wedge cut small, heavy as a fist.' }),
  spinnersSpool: f({ name: 'Spinner\'s Spool', material: 'kiteSilk', stat: 'Finesse', add: 2, kills: 3, cost: f({ kiteSilk: 4, wood: 10, lumenDust: 4 }),
    text: 'A wooden spool wound with Kite Silk; the thread pays out quicker than the hand.' }),
});
export const TROPHY_IDS = f(Object.keys(BOSS_TROPHIES));
export const TROPHY_MAX_ADD = 2; // the design's guardrail: no trophy gives more

// RECIPES that are not cosmetics: rounds and trophies by id (`kind` the round kind, `makes` the rounds a batch).
// `later`: listed for the coming phases (their materials, or their effect, are not in the game yet); never shown or made.
export const FORGE_RECIPES = f({
  'snare-rounds': f({ group: 'rounds', kind: 'snare', makes: 25, material: 'kiteSilk', kills: 1, cost: f({ kiteSilk: 1, cinderIron: 6 }) }),
  'peal-rounds': f({ group: 'rounds', kind: 'peal', makes: 25, material: 'belfryStone', kills: 1, cost: f({ belfryStone: 1, cinderIron: 6 }) }),
  ...Object.fromEntries(TROPHY_IDS.map((id) => [`trophy:${id}`, f({ group: 'trophy', trophy: id, material: BOSS_TROPHIES[id].material, kills: BOSS_TROPHIES[id].kills, cost: BOSS_TROPHIES[id].cost })])),
  // phase 2 and 3 (boss-forge-design.md), not made yet
  'crease-rounds': f({ group: 'rounds', later: true, name: 'Crease Rounds', material: 'netFragment', kills: 1, cost: f({ netFragment: 1, cinderIron: 6 }) }),
  'silk-coating': f({ group: 'coating', later: true, name: 'Silk Coating', material: 'kiteSilk', kills: 1, cost: f({ kiteSilk: 1, lumenDust: 4 }) }),
  'hod-mortar': f({ group: 'item', later: true, name: 'Hod Mortar', material: 'mortarKeystone', kills: 3, cost: f({ mortarKeystone: 6, cinderIron: 12, lumenDust: 4 }) }),
  'hodback': f({ group: 'mount', later: true, name: 'Hodback', material: 'mortarKeystone', kills: 5, cost: f({ mortarKeystone: 12, stone: 30, cinderIron: 20, lumenDust: 6 }) }),
  'sinew-barbs': f({ group: 'rounds', later: true, name: 'Sinew Barbs', material: 'sidelongSinew', kills: 1, cost: f({ sidelongSinew: 1, cinderIron: 6 }) }),
  'corner-charm': f({ group: 'trophy', later: true, name: 'Corner Charm', material: 'sidelongSinew', kills: 3, cost: f({ sidelongSinew: 4, lumenDust: 4 }) }),
  'ballast-rounds': f({ group: 'rounds', later: true, name: 'Ballast Rounds', material: 'lodeIron', kills: 1, cost: f({ lodeIron: 1, cinderIron: 6 }) }),
  'lodestone-pendant': f({ group: 'trophy', later: true, name: 'Lodestone Pendant', material: 'lodeIron', kills: 3, cost: f({ lodeIron: 4, lumenDust: 4 }) }),
  'little-keel': f({ group: 'mount', later: true, name: 'Little Keel', material: 'lodeIron', kills: 4, cost: f({ lodeIron: 10, cinderIron: 20, lumenDust: 10, gnomonGlass: 2 }) }),
  'sunglass-skin': f({ group: 'cosmetic', later: true, name: 'Sunglass weapon skin', material: 'gnomonGlass', kills: 1, cost: f({ gnomonGlass: 3, lumenDust: 4 }) }),
  'sunglass-rounds': f({ group: 'rounds', later: true, name: 'Sunglass Rounds', material: 'gnomonGlass', kills: 1, cost: f({ gnomonGlass: 1, cinderIron: 6 }) }),
  'hour-lens': f({ group: 'trophy', later: true, name: 'Hour Lens', material: 'gnomonGlass', kills: 3, cost: f({ gnomonGlass: 4, lumenDust: 4 }) }),
  'meltwater-coating': f({ group: 'coating', later: true, name: 'Meltwater Coating', material: 'hailheartShard', kills: 1, cost: f({ hailheartShard: 1, lumenDust: 4 }) }),
  'rime-rounds': f({ group: 'rounds', later: true, name: 'Rime Rounds', material: 'hailheartShard', kills: 1, cost: f({ hailheartShard: 1, cinderIron: 6 }) }),
  'hailheart-locket': f({ group: 'trophy', later: true, name: 'Hailheart Locket', material: 'hailheartShard', kills: 3, cost: f({ hailheartShard: 4, lumenDust: 4 }) }),
  'gilt-bookmark': f({ group: 'trophy', later: true, name: 'Gilt Bookmark', material: 'giltLeaf', kills: 3, cost: f({ giltLeaf: 4, lumenDust: 4 }) }),
  'leafcut-rounds': f({ group: 'rounds', later: true, name: 'Leafcut Rounds', material: 'giltLeaf', kills: 1, cost: f({ giltLeaf: 1, cinderIron: 6 }) }),
  'ember-coating': f({ group: 'coating', later: true, name: 'Ember Coating', material: 'ashScale', kills: 1, cost: f({ ashScale: 1, lumenDust: 4 }) }),
  'void-rounds': f({ group: 'rounds', later: true, name: 'Void Rounds', material: 'voidGlass', kills: 1, cost: f({ voidGlass: 1, cinderIron: 6 }) }),
  'ribbon-charm': f({ group: 'trophy', later: true, name: 'Ribbon Charm', material: 'crownRibbon', kills: 3, cost: f({ crownRibbon: 4, lumenDust: 4 }) }),
});

// ---------------------------------------------------------------- the save
const whole = (v, max = BOSS_FORGE.maxMade) => { const n = Math.floor(Number(v)); return Number.isFinite(n) ? Math.max(0, Math.min(max, n)) : 0; };
const plain = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const have = (save, k) => whole(save?.materials?.[k]);
export const bossForgeReach = (save) => farthest(save);
export const bossForgeOpen = (save) => save?.bossForge?.unlocked === true;
function journalLine(save) {
  const j = save?.narrative?.journal; if (!Array.isArray(j) || j.some((q) => q?.recordId === 'boss-forge-unlocked')) return;
  j.push({ recordId: 'boss-forge-unlocked', instanceKey: 'record:boss-forge-unlocked', title: BOSS_FORGE.text.journalTitle, text: BOSS_FORGE.text.journal, provenance: 'original' });
}
// The record made sound (freshSave, migrateSave): unknown fields kept; trophies only known ids; worn only an owned one. A journey
// already past the ring unlocks here (and gains its Journal line).
export function ensureBossForge(save) {
  if (!save || typeof save !== 'object') return null;
  const raw = plain(save.bossForge) ? save.bossForge : {}, made = {}, trophies = {};
  if (plain(raw.made)) for (const k in raw.made) { const n = whole(raw.made[k]); if (n > 0 && k.length <= 64) made[k] = n; }
  if (plain(raw.trophies)) for (const id of TROPHY_IDS) if (raw.trophies[id] === true) trophies[id] = true;
  const worn = typeof raw.worn === 'string' && trophies[raw.worn] ? raw.worn : null;
  const out = { ...raw /* unknown fields kept */, v: BOSS_FORGE.v, unlocked: raw.unlocked === true, made, trophies, worn };
  if (!out.unlocked && bossForgeReach(save) > BOSS_FORGE.unlockRing) { out.unlocked = true; save.bossForge = out; journalLine(save); }
  save.bossForge = out; return out;
}
const forgeOf = (save) => (plain(save.bossForge) && plain(save.bossForge.made) && plain(save.bossForge.trophies) ? save.bossForge : ensureBossForge(save));
// A section first explored at (rx, ry) (game.ts, overworld): past the ring, the forge unlocks. Returns the notice, or null.
export function bossForgeReached(save, rx, ry) {
  if (!save || bossForgeOpen(save) || !(Math.hypot(Number(rx) || 0, Number(ry) || 0) > BOSS_FORGE.unlockRing)) return null;
  const F = forgeOf(save); if (F.unlocked) return null;
  F.unlocked = true; journalLine(save);
  return { title: BOSS_FORGE.text.title, detail: BOSS_FORGE.text.notice, kind: 'discovery' };
}

// ---------------------------------------------------------------- materials and cards
const MATERIAL_INFO = f(Object.fromEntries([
  ...Object.entries(BOSS_MATERIALS).map(([k, m]) => [k, f({ name: m.name, word: m.word, boss: m.boss, text: m.text })]),
  ...Object.entries(HELMET_MATERIALS).map(([k, m]) => [k, f({ name: m.name, word: m.word, boss: m.beast, text: m.text })]),
]));
export const FORGE_MATERIALS = f(Object.keys(MATERIAL_INFO));
export const materialInfo = (k) => MATERIAL_INFO[k] || null;
export const bossName = (k) => BOSS_FORGE.bossNames[MATERIAL_INFO[k]?.boss] || 'boss';
export const wordOf = (k) => MATERIAL_INFO[k]?.word || BOSS_FORGE.commons[k] || BOSS_FORGE.laterMaterials[k] || k;
// Kills of the boss that leaves material `k` (save.codex.kills, by its kind).
export function bossKills(save, k) { const b = MATERIAL_INFO[k]?.boss; return b ? whole(save?.codex?.kills?.[b]) : 0; }
// A card for each material held now or whose boss she has felled.
export const forgeCardMaterials = (save) => FORGE_MATERIALS.filter((k) => have(save, k) > 0 || bossKills(save, k) > 0);
export const costText = (cost) => Object.entries(cost || {}).map(([k, n]) => `${n} ${wordOf(k)}`).join(', ');
const missingOf = (save, cost) => Object.entries(cost || {}).filter(([k, n]) => have(save, k) < n).map(([k, n]) => `${n - have(save, k)} more ${wordOf(k)}`);
// A recipe shown in the game: not `later`, and its material is in the game.
export const recipeShown = (id) => { const R = FORGE_RECIPES[id]; return !!R && !R.later && !!MATERIAL_INFO[R.material]; };
// The recipes on material `k`'s card: [{ id, group, name, cost, kills, ... }] (the cosmetics delegate to their crafters).
export function cardRecipes(save, k) {
  const out = [];
  for (const id of Object.keys(BOSS_SKIN_RECIPES)) { const R = BOSS_SKIN_RECIPES[id]; if (!R[k]) continue; const s = cosmetic(id); if (!s) continue;
    out.push({ id, group: 'cosmetic', cosmetic: 'skin', name: s.name, cost: R, kills: 0, owned: ownsSkin(save, id), gate: skinGateOpen(save, id) ? '' : skinGateLabel(id) }); }
  for (const id of Object.keys(BOSS_HELMET_RECIPES)) { const R = BOSS_HELMET_RECIPES[id]; if (!R[k]) continue; const s = cosmetic(id); if (!s) continue;
    out.push({ id, group: 'cosmetic', cosmetic: 'helmet', name: s.name, cost: R, kills: 0, owned: ownsSkin(save, id), gate: '' }); }
  for (const id of Object.keys(FORGE_RECIPES)) { const R = FORGE_RECIPES[id]; if (R.material !== k || !recipeShown(id)) continue;
    if (R.group === 'rounds') out.push({ id, group: 'rounds', name: `${ROUND_KINDS[R.kind].name} ×${R.makes}`, kind: R.kind, makes: R.makes, cost: R.cost, kills: R.kills, owned: false, gate: '' });
    else if (R.group === 'trophy') { const T = BOSS_TROPHIES[R.trophy]; out.push({ id, group: 'trophy', name: T.name, trophy: R.trophy, stat: T.stat, add: T.add, cost: R.cost, kills: R.kills, owned: trophyOwned(save, R.trophy), gate: '' }); } }
  return out;
}
// What stands between her and making recipe `id`: [] when it can be made now.
export function forgeMissing(save, id) {
  if (BOSS_SKIN_RECIPES[id]) return [...(skinGateOpen(save, id) ? [] : [skinGateLabel(id)]), ...recipeMissing(save, id)];
  if (BOSS_HELMET_RECIPES[id]) return helmetRecipeMissing(save, id);
  const R = FORGE_RECIPES[id]; if (!R || !recipeShown(id)) return ['not a recipe Sela knows'];
  const out = [], k = bossKills(save, R.material);
  if (k < R.kills) out.push(`${R.kills - k} more ${bossName(R.material)} ${R.kills - k === 1 ? 'kill' : 'kills'}`);
  return out.concat(missingOf(save, R.cost));
}
// Makes recipe `id` at the forge. Returns { ok, message }; nothing is spent unless it is made.
export function craftForge(save, id) {
  if (!save) return { ok: false, message: 'That cannot be made.' };
  if (!bossForgeOpen(save)) return { ok: false, message: `${BOSS_FORGE.text.locked}.` };
  if (BOSS_SKIN_RECIPES[id]) return countMade(save, id, craftBossSkin(save, id));
  if (BOSS_HELMET_RECIPES[id]) return countMade(save, id, craftHelmet(save, id));
  const R = FORGE_RECIPES[id]; if (!R || !recipeShown(id)) return { ok: false, message: 'Sela does not know that recipe.' };
  const name = R.group === 'rounds' ? ROUND_KINDS[R.kind].name : BOSS_TROPHIES[R.trophy].name;
  if (R.group === 'trophy' && trophyOwned(save, R.trophy)) return { ok: false, message: `The ${name} is already yours.` };
  const missing = forgeMissing(save, id); if (missing.length) return { ok: false, message: `The ${name} needs ${missing.join(', ')}.` };
  const m = (save.materials ||= {}); for (const [k, n] of Object.entries(R.cost)) m[k] = have(save, k) - n;
  if (R.group === 'rounds') {
    const r = ensureRounds(save); const sp = plain(r.special) ? r.special : (r.special = {});
    sp[R.kind] = Math.min(ROUNDS.max, whole(sp[R.kind], ROUNDS.max) + R.makes);
    const loadNow = !r.load; if (loadNow) r.load = R.kind;
    return countMade(save, id, { ok: true, message: `Sela packs ${R.makes} ${name}: ${sp[R.kind]} held.${loadNow ? ` Loaded: your firing tools spend them first.` : ` Load them from the Boss Forge to fire them first.`}` });
  }
  const F = forgeOf(save); F.trophies[R.trophy] = true;
  return countMade(save, id, { ok: true, message: `The ${name} is made. Wear it above: +${BOSS_TROPHIES[R.trophy].add} ${BOSS_TROPHIES[R.trophy].stat} while worn.` });
}
function countMade(save, id, r) { if (r?.ok) { const F = forgeOf(save); F.made[id] = Math.min(BOSS_FORGE.maxMade, whole(F.made[id]) + 1); } return r; }

// ---------------------------------------------------------------- trophies
export const trophyOwned = (save, id) => save?.bossForge?.trophies?.[id] === true;
export const wornTrophy = (save) => { const id = save?.bossForge?.worn; return typeof id === 'string' && save.bossForge.trophies?.[id] === true ? id : null; };
// Wear trophy `id` (null: take it off). One at a time: wearing one takes off the other. Returns { ok, message }.
export function wearTrophy(save, id) {
  const F = forgeOf(save);
  if (id == null) { const was = F.worn; F.worn = null; return { ok: true, message: was ? `The ${BOSS_TROPHIES[was]?.name || 'trophy'} is put away.` : 'No trophy worn.' }; }
  const T = BOSS_TROPHIES[id]; if (!T || !F.trophies[id]) return { ok: false, message: 'That trophy is not yours yet.' };
  F.worn = id; return { ok: true, message: `${T.name} worn: +${T.add} ${T.stat}.` };
}
const STAT_KEYS = f(['Might', 'Finesse', 'Focus', 'Vigor', 'Resolve']), EMPTY = f({});
const WORN_STATS = { Might: 1, Finesse: 1, Focus: 1, Vigor: 1, Resolve: 1 }; // the one reused object trophyStats hands out
// The attributes as characterStats reads them: save.stats itself with no trophy worn; else one reused object, save.stats plus the
// worn trophy's `add` (never written to save.stats).
export function trophyStats(save) {
  const s = save?.stats || EMPTY, id = wornTrophy(save); if (!id) return s;
  const T = BOSS_TROPHIES[id]; for (let i = 0; i < STAT_KEYS.length; i++) { const k = STAT_KEYS[i]; WORN_STATS[k] = s[k]; }
  WORN_STATS[T.stat] = Math.max(1, Number(s[T.stat]) || 1) + Math.min(TROPHY_MAX_ADD, T.add);
  return WORN_STATS;
}

// ---------------------------------------------------------------- rounds on the foe (game.ts landHit)
// Per-foe records (Snare's hit count and root cooldown, Peal's knockback cooldown), keyed by the foe: nothing kept for a foe that
// is gone, nothing per frame. A reload forgets them (as cloudfront.ts Soaked): a foe's next root waits at most one count again.
const SNARE = new WeakMap(), PEAL = new WeakMap();
const isBossClass = (e, cls) => cls === 'boss' || cls === 'revenant' || !!e?.boss || !!e?.worldBeast;
function slowFoe(e, factor, until) { const q = e.glyphSlow; if (q && typeof q === 'object') { q.until = Math.max(Number(q.until) || 0, until); q.factor = Math.min(Number(q.factor) || 1, factor); } else e.glyphSlow = { until, factor }; }
// The shot `src` (tagged `round`, its `roundSeq` shared by the copies of one round) landed on foe `e`. `cls`: monster-pack.ts
// staggerClass(e). `nudge(e, dx, dy)`: a push that respects walls (game.ts glyphWorld). Returns what it did ('slow', 'root',
// 'stagger', 'knock') or ''.
export function applyRoundStatus(e, src, now, cls, nudge = null) {
  const K = ROUND_KINDS[src?.round]; if (!K || !e || e.dead || !Number.isFinite(now)) return '';
  const boss = isBossClass(e, cls);
  if (K.snare) {
    const S = K.snare; slowFoe(e, S.slow.factor, now + S.slow.ms);
    if (boss) return 'slow'; // bosses are only slowed
    let r = SNARE.get(e); if (!r) { r = { n: 0, from: 0, seq: -1, cd: 0 }; SNARE.set(e, r); }
    if (now < r.cd) return 'slow';
    const seq = Number(src.roundSeq); if (Number.isFinite(seq) && seq === r.seq) return 'slow'; // one round's pellets or copies count once
    r.seq = Number.isFinite(seq) ? seq : -1;
    if (!(r.n > 0) || now - r.from > S.root.windowMs) { r.n = 1; r.from = now; } else r.n++;
    if (r.n < S.root.hits) return 'slow';
    r.n = 0; r.cd = now + S.root.cooldownMs; e.glyphSlow = { until: now + S.root.ms, factor: S.root.factor, snareRoot: true };
    return 'root';
  }
  if (K.peal) {
    const P = K.peal;
    if (!boss) { e.hitStun = Math.min(P.stagger.cap, Math.max(0, Number(e.hitStun) || 0) + P.stagger.s); return 'stagger'; }
    const at = PEAL.get(e) || 0; if (now < at || typeof nudge !== 'function') return '';
    const dx = Number(src.dx) || 0, dy = Number(src.dy) || 0, m = Math.hypot(dx, dy); if (!(m > 0)) return '';
    PEAL.set(e, now + P.knock.cooldownMs); nudge(e, dx / m * P.knock.boss, dy / m * P.knock.boss); return 'knock';
  }
  return '';
}
