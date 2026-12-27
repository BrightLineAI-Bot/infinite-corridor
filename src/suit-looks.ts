// The frame's looks (Tim, 2026-12-24): how the Ascetic's Headdress, the Skull Clamp and the crystal mask show in the robot and in
// the power suit, and how the crystal mask is found. Presentation only: no rule, stat or generator reads any of it. Pure: no DOM, no GL.
//
// THE ROBOT (vehicle-gates.ts frameState "robot"): its body draws as it did. She is seen inside it (Standard View: her sprite behind
// the viewport's glass, renderer.ts drawSubmersible; Close View: her head through the viewport, close-view-player-forms.ts
// CLOSE_VIEW_ROBOT_HEADS), so with the Headdress worn she is the gaunt body and its gold mask there, and with the crystal mask worn
// her head is the crystal (the viewport filled with it). The Skull Clamp never shows through it: the robot's head wins.
// THE POWER SUIT (frameState "suit"): without the Headdress it is drawn as it was. With it, the gaunt body takes the suit's place
// (the Headdress's body and rags, the gold mask left off) and the suit's helmet is her head. The crystal mask, worn, takes the
// helmet's place (on the gaunt body, or on the suit with its life-support pack). The Skull Clamp never shows through the helmet.
// ON FOOT: the crystal mask over everything on her head, the Skull Clamp included (Tim, 2026-12-24: "it's a piece you choose... it
// just takes priority"); the Clamp over her own head; either one in the Headdress's gold mask's place (the gaunt body kept).
//
// THE CRYSTAL MASK ('crystal-mask:head', cosmetics.ts: the Wardrobe's Head row) is found either way, whichever comes first, once:
// a very rare Wardrobe cache or a hunted one (it is in the caches' pools, cosmetics.ts cacheSkin), or a Psychic Crystal defeat
// (CRYSTAL_MASK_DROP: any defeat, any number of times, `chance` each, and sure by the `pity`th). Once owned neither gives it again.
// Save: the defeats rolled, save.wayfarer.cosmetics.maskRolls (additive at schema 14, normalised by cosmetics.ts ensureCosmetics).
import { hashSeed } from './random.ts';
import { bodyLook, wornSkin, ownsSkin, grantSkin, ensureCosmetics, skinToneVec, cosmetic } from './cosmetics.ts';
import { isSkullClamp } from './items.ts';

export const CRYSTAL_MASK_SKIN = 'crystal-mask:head';
// The Psychic Crystal's drop (Tim 2026-12-24: "about fourteen defeats"): `chance` a defeat (7%: half of journeys have it by the
// 10th, about three in five by the 13th), and the `pity`th defeat gives it whatever the rolls. `key`: the roll's versioned hash.
export const CRYSTAL_MASK_DROP = Object.freeze({ beast: 'psychicCrystal', chance: .07, pity: 14, key: 'crystal-mask-drop:v1' });

// The head kits the views know (close-view-player-forms.ts CLOSE_VIEW_HEAD_KITS; the Standard View draws the same three).
export const HEAD_KIT = Object.freeze({ none: '', clamp: 'clamp', crystal: 'crystalMask', helmet: 'helmet' });
const ASCETIC_KITS = new Set(['ascetic', 'asceticF']);
// The look for the Wayfarer in `frame` ('robot', 'suit', or '' on foot): one object reused (read it before the next call).
//   suit: the suit's armour is drawn (false with the Headdress: the gaunt body in its place); bodyKit: the body skin's kit (the
//   Headdress's without its mask when a head is worn over it); bare: the Headdress's head left bare (the hero's u_body bare shade);
//   head: HEAD_KIT; robotHead: what the robot's viewport shows ('crystal', 'ascetic' or ''); ascetic: the Headdress worn; std: the
//   body skin's Standard View look (in a frame: only the Headdress's, as before no other body skin is drawn in one).
// A crafted armour skin (cosmetics.ts COSMETIC_CRAFTED, 2026-12-27) with a helm (`helm`): a head piece worn (the crystal mask, the Skull
// Clamp) takes the helm's place, so its bare-headed kit (`<kit>Bare`) and Standard View look (`stdBare`) are drawn. One that is a frame
// (`frame`: the Foldknight, Tim: "a different version of the power suit") is drawn in the power suit's place: the suit's armour and
// helmet left off (`suit` false; `ownSuit`: the renderer draws her sprite in that look), the crystal mask in the helm's place.
// The head-over-gear toggle (Tim 2026-12-27: "headpieces will replace the robot's head or the power suit's head... you can turn it on
// or off"): save.cosmetics.headOverGear, a boolean, true when undefined (the name the helmets branch reads too; the Wardrobe's own
// record, save.wayfarer.cosmetics.headOverGear, is read as well). On: a head piece takes the robot's viewport, the suit's helmet and a
// skin's helm. Off: the gear's own head shows (on foot with no helm the head piece still shows: there is nothing else for it to replace).
export const headOverGear = (save) => save?.cosmetics?.headOverGear !== false && save?.wayfarer?.cosmetics?.headOverGear !== false;
const ROBOT_HEAD_PIECES = new Set(['antlerCrest', 'bloomhead']); // the crafted head pieces with a robot viewport look
const LOOK = { frame: '', suit: false, bodyKit: '', bodyShade: 0, bare: false, head: '', robotHead: '', ascetic: false, mask: false, clamp: false, std: null, ownSuit: false };
export function frameHeadLook(save, frame = '') {
  const B = bodyLook(save), asc = ASCETIC_KITS.has(B.kit), headSkin = wornSkin(save, 'head'), over = headOverGear(save), fr = frame === 'robot' || frame === 'suit', headKit0 = headSkin ? (cosmetic(headSkin)?.close?.head || '') : '', headKit = headKit0 && (over || !(fr || bodyLook(save).helm)) ? headKit0 : '', /* the toggle off: the gear's own head (the robot's, the suit's helmet, a skin's helm) shows */ mask = !!headKit, crystal = headKit === HEAD_KIT.crystal, /* any head piece (the crystal mask, the crafted ones: cosmetics.ts close.head) */ clamp = isSkullClamp(save?.equipment?.secondary), L = LOOK;
  L.frame = frame === 'robot' || frame === 'suit' ? frame : ''; L.ownSuit = false; L.ascetic = asc; L.mask = mask; L.clamp = clamp; L.bodyShade = B.shade;
  if (L.frame === 'robot') { L.suit = false; L.head = mask ? headKit : HEAD_KIT.none; /* her head through the glass (Standard View); Close View shows it in the viewport (robotHead) */ L.robotHead = crystal ? 'crystal' : ROBOT_HEAD_PIECES.has(headKit) ? headKit : asc ? 'ascetic' : ''; /* a crafted head piece: its own viewport look (close-view-player-forms.ts CLOSE_VIEW_ROBOT_HEADS) */ L.bare = asc && mask; L.bodyKit = asc ? (mask ? `${B.kit}Bare` : B.kit) : ''; L.std = asc ? B.std : null; return L; }
  L.robotHead = '';
  if (L.frame === 'suit' && !asc && B.frame) { L.suit = false; L.ownSuit = true; L.head = mask ? headKit : HEAD_KIT.none; L.bare = false; L.bodyKit = mask ? `${B.kit}Bare` : B.kit; L.std = mask && B.stdBare ? B.stdBare : B.std; return L; }
  if (L.frame === 'suit') { L.suit = !asc; L.head = mask ? headKit : asc ? HEAD_KIT.helmet : HEAD_KIT.none; L.bare = asc; L.bodyKit = asc ? `${B.kit}Bare` : B.kit; L.std = asc ? B.std : null; return L; }
  L.suit = false; L.head = mask ? headKit : clamp ? HEAD_KIT.clamp : HEAD_KIT.none; L.bare = asc && !!L.head; L.bodyKit = L.bare || (B.helm && L.head) ? `${B.kit}Bare` : B.kit; L.std = B.helm && L.head && B.stdBare ? B.stdBare : B.std; return L;
}
// The Close View hero's inputs from that look (close-view.ts and wardrobe.ts set the same): `bareShade` close-view-hero.ts
// HERO_GAUNT.bare (passed in, so this module stays free of the view's).
export function setHeroHeadInput(input, save, frame, bareShade) {
  const L = frameHeadLook(save, frame);
  input.skinTone = skinToneVec(save); // her chosen skin tone (cosmetics.ts SKIN_TONES), one frozen array a tone
  input.bodyType = L.frame === 'suit' && L.suit ? '' : bodyLook(save).body || ''; /* body-types.ts: 'toned' fits the buff body (close-view-hero.ts HERO_BUFF); the gaunt body keeps its own test */ input.powerSuit = L.frame === 'suit' && L.suit; input.bodyKit = L.bodyKit; input.bodyShade = L.bare ? bareShade : L.bodyShade; input.headKit = L.head;
  return L;
}
// The robot's model key with its viewport look (close-view-models.ts: `playerRobot:~<head>`, `playerRobot:<profile>~<head>`).
export function robotHeadKey(key, head) {
  if (!head || typeof key !== 'string' || !(key === 'playerRobot' || key.startsWith('playerRobot:'))) return key;
  return key === 'playerRobot' ? `playerRobot:~${head}` : `${key}~${head}`;
}

// A Psychic Crystal defeated (game.ts defeatEnemy, the world beast's own fall): one roll toward the crystal mask while it is not
// owned. Returns null once it is owned (nothing rolled, nothing counted), else { granted, n, message? }.
export function crystalMaskDefeat(save) {
  if (!save || typeof save !== 'object' || ownsSkin(save, CRYSTAL_MASK_SKIN)) return null;
  ensureCosmetics(save, true); const c = save.wayfarer.cosmetics, D = CRYSTAL_MASK_DROP, n = (Math.floor(Number(c.maskRolls)) || 0) + 1; c.maskRolls = n;
  const roll = (hashSeed(`${save.seed}:${D.key}:${n}`) % 100000) / 100000;
  if (!(roll < D.chance || n >= D.pity) || !grantSkin(save, CRYSTAL_MASK_SKIN)) return { granted: false, n };
  return { granted: true, n, message: 'As the Psychic Crystal falls, one shard keeps its shape: a mask of faceted crystal, cut for a face. The crystal mask is in your Wardrobe (Pack → Wardrobe, Head).' };
}
