// The boss helmets' rules (boss-helmet-looks.ts holds the data): the materials three beasts now leave, and the making of a helmet at
// the Wardrobe (Pack -> Wardrobe, the Head row), once each; made, a helmet is owned and worn at once, and worn or taken off like the
// crystal mask. Presentation only: no stat, rule or generator reads a helmet, except the Spinner's Lantern's light and reveal
// (boss-helmet-looks.ts HELMET_SIGHT).
//
// THE MATERIALS (save.materials; additive at schema 14): the Hitchcrown, the Void Walker and the Ashen Moth each leave theirs on every
// kill (helmetMaterialDrop, one line in game.ts defeatEnemy, beside boss-skins.ts bossMaterialDrop): never from a summon, a creature
// that pays no rewards, or one already paid (e.helmMatPaid). The Unfolder, the Belfry and the Hoopwarden leave theirs already.
// THE GATE (cosmetic-gate.ts): a helmet with `gate` (the Void Mask and the Mothwing Veil, of the older monsters) can be made only once
// that gate is open; its material still drops before then, so it waits in the Pack.
// Pure rules over the save and the creature's own fields: no DOM, no GL, no randomness.
import { BOSS_HELMET_IDS, BOSS_HELMETS, HELMET_MATERIALS, BOSS_HELMET_RECIPES, HELMET_MATERIAL_WORDS } from './boss-helmet-looks.js?v=r1513-f9c3c50e86ae';
import { cosmetic, ownsSkin, grantSkin, wearSkin, helmetSkin } from './cosmetics.js?v=r1513-f9c3c50e86ae';
import { cosmeticGateOpen, COSMETIC_GATES } from './cosmetic-gate.js?v=r1513-f9c3c50e86ae';

const have = (save, k) => Math.max(0, Math.floor(Number(save?.materials?.[k]) || 0));
const wordOf = (k) => HELMET_MATERIAL_WORDS[k] || k;
// The gate as words after "once you" ("reach a town 1000 sections from the Ember Refuge").
const gateWords = (gate) => { const t = String(COSMETIC_GATES[gate]?.label || 'Go farther.').replace(/\.$/, ''); return t.charAt(0).toLowerCase() + t.slice(1); };
// The beast a creature is, for these materials ('hitchcrown' | 'voidWalker' | 'ashenMoth'), or ''.
export function helmetBeastOf(e) {
  if (!e) return '';
  if (e.hitchcrown || e.kind === 'hitchcrown') return 'hitchcrown';
  if (e.worldBeast === 'voidWalker' && !e.astralCompanionOf) return 'voidWalker';
  if (e.worldBeast === 'ashenMoth') return 'ashenMoth';
  return '';
}
const MATERIAL_OF = Object.freeze(Object.fromEntries(Object.entries(HELMET_MATERIALS).map(([k, m]) => [m.beast, k])));
const helmetFor = (k) => Object.keys(BOSS_HELMET_RECIPES).find((id) => BOSS_HELMET_RECIPES[id][k]) || '';
// A beast felled (game.ts defeatEnemy): its material added to save.materials. Returns { material, count, title, detail } for the
// notice, or null (not one of these, no rewards, a summon, already paid).
export function helmetMaterialDrop(save, e) {
  const beast = helmetBeastOf(e); if (!beast || !save || e.noRewards || e.summonedBy || e.helmMatPaid) return null;
  const k = MATERIAL_OF[beast], M = HELMET_MATERIALS[k], n = M.every; if (!(n > 0)) return null;
  e.helmMatPaid = true; const m = (save.materials ||= {}); m[k] = have(save, k) + n;
  const id = helmetFor(k), s = cosmetic(id), gate = s?.gate && !cosmeticGateOpen(save, s.gate) ? ` once you ${gateWords(s.gate)}` : '';
  return { material: k, count: n, title: M.title, detail: `${M.text} You have ${m[k]} (${BOSS_HELMET_RECIPES[id][k]} make the ${s.name}${gate}: Pack → Wardrobe, Head)` };
}
// What a helmet needs, as words, and what is still missing (the gate first, when it is shut).
export const helmetRecipeText = (id) => Object.entries(BOSS_HELMET_RECIPES[id] || {}).map(([k, n]) => `${n} ${wordOf(k)}`).join(', ');
export function helmetGateShut(save, id) { const s = cosmetic(id); return !!s?.gate && !cosmeticGateOpen(save, s.gate); }
export function helmetRecipeMissing(save, id) {
  const R = BOSS_HELMET_RECIPES[id]; if (!R) return [];
  const out = helmetGateShut(save, id) ? [`to ${gateWords(cosmetic(id).gate)}`] : [];
  for (const [k, n] of Object.entries(R)) if (have(save, k) < n) out.push(`${n - have(save, k)} more ${wordOf(k)}`);
  return out;
}
export const canCraftHelmet = (save, id) => helmetSkin(id) && !ownsSkin(save, id) && helmetRecipeMissing(save, id).length === 0;
// Makes the helmet: the materials spent, the helmet owned and worn. Returns { ok, message }.
export function craftHelmet(save, id) {
  const R = BOSS_HELMET_RECIPES[id], s = cosmetic(id); if (!R || !s || !helmetSkin(id)) return { ok: false, message: 'That cannot be made.' };
  if (ownsSkin(save, id)) return { ok: false, message: `The ${s.name} is already yours.` };
  if (helmetGateShut(save, id)) return { ok: false, message: `The ${s.name} can be made once you ${gateWords(s.gate)}.` };
  const missing = helmetRecipeMissing(save, id); if (missing.length) return { ok: false, message: `The ${s.name} needs ${missing.join(', ')}.` };
  const m = (save.materials ||= {}); for (const [k, n] of Object.entries(R)) m[k] = have(save, k) - n;
  grantSkin(save, id); wearSkin(save, 'head', id);
  return { ok: true, message: `The ${s.name} is made and worn.${s.effect ? ` ${s.effect}` : ''} Wear or change it from Pack → Wardrobe, Head.` };
}
export const BOSS_HELMET_SKINS = Object.freeze(BOSS_HELMET_IDS.map((id) => BOSS_HELMETS[id].skin));
