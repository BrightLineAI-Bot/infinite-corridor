// The relic armour's looks (Tim, 2026-12-24: relic armour pieces, each "a different skin... for a male and female"; eleven of them, the
// Timemaster's Garb and the Soldier's Uniform added the same day). Presentation only: no rule, stat, damage or generator reads anything here. The mechanics (stats, finds, rolls) live with the
// armour item; this module reads only the id it carries, save.equipment.armor.relicArmor (one of RELIC_ARMOR_IDS; read only through lookIdFor), and turns it
// into a body look for both views (cosmetics.ts bodyLook):
// - Close View: a hero shader body look (close-view-hero-gl.ts u_body RELIC_ARMOR_SHADE_FROM + index, painted on the body's own
//   bind positions, so every mark rides the skin through every pose, costs no triangle and can never clip; relicArmorGlsl builds
//   the shader text from the numbers here) and a kit of its own drawn in place of the standard kit (relic-armor-kits.ts: cloaks,
//   plates, chains, coats; each within the standard kit's triangle budget, so the same loop draws it at the same cost).
// - Standard View: the plain sprite's rects in the look's colours with a few marks of its own (drawRelicArmorStd).
// Priority (cosmetics.ts bodyLook): the Watcher's Mantle taken up as a form, then the Ascetic's Headdress in hand (both are bodies
// that replace the Wayfarer's while they last), then the relic armour worn, then a Wardrobe armour skin. The relic armour is
// equipment, as the Headdress is, so it shows what is worn; the Wardrobe skin comes back the moment it is taken off.
// Original designs throughout: Tim's references were for mood only.
// Pure data and strings: no DOM, no GL, no allocation after load (relicBodyLook returns frozen objects made once).

import { relicArmorShown } from "./relic-armor.js?v=r1501-545f70bf2e64";
import { drawBossSkinStd } from "./boss-skin-looks.js?v=r1501-545f70bf2e64"; // the boss armour skins ride the relic armour's Standard View branch (2026-12-27)
export const RELIC_ARMOR_IDS = Object.freeze(['spiderSilkCloak', 'adamantPlate', 'berserkerEmblem', 'apothecaryCoat', 'pressureSuit', 'tacticalBodyArmor', 'spellshaperVestments', 'marathonGambeson', 'trickShotMantle', 'timemastersGarb', 'soldiersUniform']);
export const RELIC_ARMOR_SHADE_FROM = 7; // u_body 7..17, in RELIC_ARMOR_IDS order (0-6 are the existing body looks)
const F = (o) => Object.freeze(o), A = (...v) => Object.freeze(v);

// Every look: `name`; `shade` (u_body); `kit` per body (relic-armor-kits.ts builds each from `parts`, the pieces it draws);
// `close` the Close View shader's numbers (linear 0..1 colours; bind-space positions: y up from the soles, x to her left, z
// forward, the T-posed arms along x: shoulder joint |x| .32, elbow .71, wrist 1.1, hands past it); `std` the Standard View's.
// `female` / `male`: what differs by body (the same keys, merged over the shared ones).
const LOOKS = {
  spiderSilkCloak: { name: 'Spider Silk Cloak',
    parts: A('hood', 'cape', 'clasp'),
    close: F({ belt: A(.5, .5, .58), lo: A(.32, .33, .38), hi: A(.72, .72, .78), iri: A(.035, -.012, .05), glove: A(.30, .31, .35), lens: A(.78, .84, .98),
      // the web: centre y in front (the sternum) and behind (between the shoulder blades), spokes, ring step, reach, thread half width
      web: F({ front: 1.74, back: 1.7, spokes: 12, step: .05, reach: .3, w: .0032, thread: A(.97, .98, 1.0), glint: A(.42, .5, .7), spider: A(.16, .14, .2) }),
      sleeve: F({ lines: 4, w: .0028 }), boot: F({ lo: A(.2, .2, .23), hi: A(.55, .55, .6), y: .36, turns: 6 }) }),
    std: F({ torso: '#d9d8de', hips: '#cfced6', marks: A(A('#f4f4f8', .1, .1, .04, .8, 1), A('#f4f4f8', .86, .1, .04, .8, 1), A('#b9b8c6', .46, .42, .08, .45, 1)),
      head: '#dddce2', headRim: '#bfbecb', cape: '#c8c7d2', capeShade: '#b3b2c0', boot: '#5e5d66', web: '#f8f8fc' }) },
  adamantPlate: { name: 'Adamant Plate',
    parts: A('breastplate', 'pauldrons', 'tassets', 'greaves', 'knee cops'),
    close: F({ belt: A(.12, .13, .16), lo: A(.025, .03, .04), hi: A(.19, .21, .25), spec: .55, lame: F({ arm: .085, leg: .085, fauld: .07 }), inlay: A(.42, .66, 1.0), glow: .5, mail: A(.12, .13, .15), lens: A(.55, .78, 1.0) }),
    std: F({ torso: '#3a3f47', hips: '#30343b', marks: A(A('#5d6672', 0, 0, 1, .12, 0), A('#7fa6d6', .48, .14, .04, .55, 1), A('#262a30', 0, .66, 1, .06, 0), A('#5d6672', 0, 0, .14, .3, 0), A('#5d6672', .86, 0, .14, .3, 0)),
      head: null, boot: '#2b2f35', bootLit: '#59626e' }) },
  berserkerEmblem: { name: "Berserker's Emblem",
    parts: A('neck chain', 'medallion', 'fur pauldron'),
    close: F({ belt: A(.42, .06, .04), dark: A(.25, .14, .1), lit: A(.62, .43, .32), warm: A(.1, .03, 0), trousers: F({ lo: A(.04, .03, .03), hi: A(.2, .16, .13) }),
      sash: F({ y0: 1.13, y1: 1.25, color: A(.5, .06, .05) }), bracer: F({ x0: .8, x1: 1.09, color: A(.3, .07, .05), stud: A(.85, .62, .25) }),
      armlet: F({ x0: .49, x1: .54, color: A(.8, .58, .2) }), fur: F({ y0: .3, y1: .4, color: A(.42, .36, .3) }), wraps: A(.16, .1, .07), lens: A(.98, .45, .18),
      chest: F({ pec: A(1.715, .05, .2, .03), abs: A(1.3, 1.6, .11, 1.37, .085), sternum: A(.012, 1.5, 1.9) }) }),
    female: { close: F({ top: F({ y0: 1.6, y1: 1.86, wave: .006, strap: A(.115, .026, 1.86, 1.99), trim: .02, link: A(.024, .02), brass: A(.86, .62, .24), backing: A(.2, .05, .04), leather: A(.45, .06, .05), bead: A(.026, .006), beads: A(A(.88, .66, .26), A(.6, .08, .07), A(.15, .45, .42)) }) }),
      std: F({ top: A('#b8862e', 0, .1, 1, .26), trim: '#8a1a16' }) },
    male: { std: F({ top: null }) },
    std: F({ torso: '#ad7656', hips: '#2a201b', skinShade: '#8f5f44', marks: A(A('#9b6c50', .48, .25, .04, .3, 1), A('#7a1712', 0, .72, 1, .1, 0)),
      chain: '#d8a640', medal: '#e0b04a', medalDark: '#8a5e18', gem: '#b0141d', head: null, boot: '#3b2b20' }) },
  apothecaryCoat: { name: "Apothecary's Coat",
    parts: A('coat tails', 'stand collar', 'pack'),
    close: F({ belt: A(.26, .32, .29), lo: A(.47, .49, .49), hi: A(.9, .9, .88), trim: A(.1, .42, .38), hem: .74, cuff: A(1.0, 1.06), collar: A(1.93, 2.02),
      cinch: F({ y0: 1.27, y1: 1.335 }), buttons: F({ x: .058, y0: 1.42, step: .09, n: 5, r: .009 }), pocket: A(.06, .15, 1.6, 1.7),
      leaf: F({ x: .53, rx: .038, rz: .02 }), trousers: F({ lo: A(.1, .12, .14), hi: A(.33, .36, .4) }), glove: A(.55, .64, .63), lens: A(.98, .7, .38) }),
    std: F({ torso: '#ecebe6', hips: '#e2e1dc', marks: A(A('#1f6b61', .44, 0, .035, .58, 1), A('#1f6b61', .53, 0, .035, .58, 1), A('#d3d2cc', 0, .58, 1, .07, 0), A('#c9c8c2', 0, .6, .1, .4, 0), A('#c9c8c2', .9, .6, .1, .4, 0), A('#2f8a7d', .62, .2, .14, .12, 1)),
      head: null, boot: '#3a3b40', legs: '#4b5560' }) },
  pressureSuit: { name: 'Pressure Suit',
    parts: A('neck seal', 'dorsal module', 'glow core'),
    close: F({ belt: A(.04, .05, .07), lo: A(.01, .012, .018), hi: A(.085, .095, .12), spec: .6, seam: A(.16, .18, .22), glowCol: A(.25, .68, 1.0), glow: 1.15,
      // the glowing rings: [x, y, z, radius] on the surface (mirrored when x is not 0), half width
      rings: A(A(0, 1.8, .2, .065), A(.4, 1.95, -.02, .045), A(.315, 1.07, .02, .045), A(.2, .62, .14, .04), A(.9, 1.93, -.035, .03), A(0, 1.5, -.3, .035), A(.31, .32, -.02, .03), A(.56, 1.93, -.03, .026), A(.16, 1.76, -.23, .035), A(.21, .38, -.11, .028)), planes: A(0, 2, 1, 0, 2, 0, 1, 2, 0, 0), w: .0055, lens: A(.35, .8, 1.0) }),
    std: F({ torso: '#121418', hips: '#0e1013', marks: A(A('#4fb4ff', .42, .2, .16, .1, 1), A('#2a2e36', .48, .32, .04, .6, 0), A('#4fb4ff', .05, .02, .1, .06, 0), A('#4fb4ff', .85, .02, .1, .06, 0)),
      head: null, boot: '#0d0f12', glow: '#7fd0ff' }) },
  tacticalBodyArmor: { name: 'Tactical Body Armor',
    parts: A('front plate', 'back plate', 'cummerbund', 'shoulder straps', 'magazine pouches', 'knee pads', 'thigh pouch'),
    close: F({ belt: A(.05, .05, .05), shirt: F({ lo: A(.15, .14, .11), hi: A(.5, .47, .4) }), pants: F({ lo: A(.14, .13, .09), hi: A(.46, .43, .33) }), ripstop: .035,
      pad: F({ x0: .65, x1: .78, color: A(.12, .13, .11) }), glove: A(.05, .05, .05), boot: F({ lo: A(.2, .15, .09), hi: A(.52, .42, .28), y: .34 }), lens: A(.98, .7, .38) }),
    std: F({ torso: '#77715f', hips: '#6e6853', marks: A(A('#4a5535', .05, .1, .9, .55, 0), A('#6b5e44', .14, .4, .2, .16, 1), A('#6b5e44', .4, .4, .2, .16, 1), A('#6b5e44', .66, .4, .2, .16, 1), A('#2a2c22', .12, 0, .1, .12, 0), A('#2a2c22', .78, 0, .1, .12, 0)),
      head: null, boot: '#6b5536' }) },
  spellshaperVestments: { name: "Spellshaper's Vestments",
    parts: A('robe skirt', 'back drape', 'high collar', 'shoulder mantles'),
    close: F({ belt: A(.28, .1, .4), lo: A(.025, .022, .075), hi: A(.18, .15, .4), stole: F({ x: .065, y0: 1.1, lo: A(.16, .05, .22), hi: A(.46, .2, .56) }), trim: A(.6, .72, 1.0), glow: .55,
      rune: F({ step: .055, w: .0035 }), cuff: A(1.0, 1.08), sash: A(1.24, 1.32), under: F({ lo: A(.08, .03, .12), hi: A(.3, .14, .4) }), glove: A(.08, .05, .12), lens: A(.78, .55, 1.0) }),
    std: F({ torso: '#252052', hips: '#1f1a45', marks: A(A('#5b2c7a', .38, 0, .24, 1, 1), A('#a9c4ff', .36, 0, .03, 1, 1), A('#a9c4ff', .61, 0, .03, 1, 1), A('#5b2c7a', 0, .58, 1, .08, 0)),
      head: null, robe: '#211c49', robeEdge: '#8fb0ff', boot: '#18142e' }) },
  marathonGambeson: { name: 'Marathon Gambeson',
    parts: A('padded collar', 'peplum', 'headband', 'flask', 'runner pack'),
    close: F({ belt: A(.34, .2, .11), lo: A(.32, .28, .2), hi: A(.84, .77, .62), channel: .068, stitch: .1, sleeve: .72, armChannel: .07, rust: A(.5, .16, .08),
      wraps: F({ arm: A(.76, 1.09), shin: A(.12, .42), turns: 6 }), pants: F({ lo: A(.12, .14, .17), hi: A(.42, .46, .53) }), stripe: .02, shoe: F({ lo: A(.4, .34, .25), hi: A(.86, .8, .68), sole: A(.92, .9, .86) }), lens: A(.98, .7, .38) }),
    std: F({ torso: '#c9b892', hips: '#b9a882', marks: A(A('#a8976f', .2, 0, .04, 1, 0), A('#a8976f', .48, 0, .04, 1, 0), A('#a8976f', .76, 0, .04, 1, 0), A('#8a2c16', 0, 0, 1, .08, 0)),
      head: null, band: '#9a3218', boot: '#d8cdb3', legs: '#5d6878' }) },
  trickShotMantle: { name: 'Trick Shot Mantle',
    parts: A('mantle', 'stand collar', 'neckerchief', 'holster'),
    close: F({ belt: A(.2, .12, .06), vest: F({ lo: A(.09, .05, .03), hi: A(.44, .28, .16) }), shirt: F({ lo: A(.38, .35, .28), hi: A(.86, .82, .7) }), vNeck: A(1.5, .26), roll: A(.68, .76),
      bracer: A(.18, .1, .06), glove: A(.16, .09, .05), brass: A(.82, .62, .28), tip: A(.55, .2, .12),
      strap: F({ p0: A(.2, 1.97), p1: A(-.23, 1.13), w: .04, step: .034, color: A(.13, .08, .05) }), pants: F({ lo: A(.05, .06, .09), hi: A(.24, .27, .34) }), lens: A(.98, .7, .38) }),
    std: F({ torso: '#6b4a2e', hips: '#3b4254', marks: A(A('#e2d9c2', .36, 0, .28, .3, 1), A('#2a1c12', .66, 0, .14, 1, 0), A('#c9a050', .66, .1, .14, .06, 0), A('#c9a050', .66, .3, .14, .06, 0), A('#c9a050', .66, .5, .14, .06, 0)),
      head: null, mantle: '#4d3524', mantleShade: '#3a281b', scarf: '#9a2a22', boot: '#3b2a1e' }) },
  timemastersGarb: { name: "Timemaster's Garb",
    parts: A('frock tails', 'high collar', 'brass epaulettes', 'gear brooch', 'watch chain'),
    close: F({ belt: A(.3, .07, .07), coat: F({ lo: A(.025, .02, .025), hi: A(.2, .15, .16) }), vest: F({ lo: A(.12, .03, .035), hi: A(.42, .12, .1) }), brass: A(.86, .64, .3), sand: A(1.0, .78, .4), glow: .45,
      hem: .62, vest0: 1.18, vNeck: A(1.62, .3), cuff: A(.98, 1.06), thread: F({ w: .003, wave: 2.6 }),
      // the gear behind (between the shoulder blades) and the hourglass on her right breast: [x, y, radius]
      gear: F({ c: A(0, 1.68, .095), teeth: 12, hub: .03 }), glass: F({ c: A(-.12, 1.78, .03), h: .045 }), shirt: A(.8, .76, .68), glove: A(.07, .06, .06), lens: A(1.0, .78, .4) }),
    std: F({ torso: '#2a2023', hips: '#251c1f', marks: A(A('#6b1a1c', .3, 0, .4, .62, 1), A('#e6dccb', .42, 0, .16, .2, 1), A('#d8a64a', .46, .24, .03, .3, 1), A('#d8a64a', 0, .62, 1, .035, 0), A('#d8a64a', .3, .2, .4, .3, 2), A('#2a2023', .38, .27, .24, .16, 2)),
      head: null, tails: '#231a1d', tailsEdge: '#d8a64a', epaulette: '#d8a64a', boot: '#1d1718' }) },
  // a legionary of the Corridor's own wars, not an army man: a fitted midnight coat closed on a diagonal, ivory ceramic lames at the
  // shoulders, forearms and shins, a rank-light on the breast; no camouflage, no drab
  soldiersUniform: { name: "Soldier's Uniform",
    parts: A('high collar', 'ceramic pauldrons', 'ceramic greaves', 'rank-light'),
    close: F({ belt: A(.07, .08, .11), coat: F({ lo: A(.022, .028, .05), hi: A(.17, .21, .33) }), pants: F({ lo: A(.03, .035, .05), hi: A(.2, .22, .28) }), piping: A(.72, .76, .82),
      ivory: F({ lo: A(.5, .47, .42), hi: A(.95, .92, .84) }), glowCol: A(.42, 1.0, .86), glow: .9, hem: 1.0, closure: A(.17, 1.93, -.1, 1.2), bracer: A(.78, 1.07, 3), rank: A(-.13, 1.8, .03), lens: A(.5, 1.0, .88) }),
    std: F({ torso: '#1a2133', hips: '#151b29', marks: A(A('#c9ccd4', .2, 0, .04, .95, 1), A('#7ff5d8', .22, .18, .1, .05, 1), A('#7ff5d8', .22, .26, .1, .05, 1), A('#e8e2d2', 0, 0, .18, .2, 0), A('#e8e2d2', .82, 0, .18, .2, 0), A('#c9ccd4', 0, .96, 1, .04, 0)),
      head: null, boot: '#0f131c', bootLit: '#e8e2d2' }) },
};

const merge = (base, over) => { const o = { ...base }; for (const k of Object.keys(over || {})) o[k] = over[k] && typeof over[k] === 'object' && !Array.isArray(over[k]) && base[k] && typeof base[k] === 'object' ? F({ ...base[k], ...over[k] }) : over[k]; return F(o); };
const kitName = (id, female) => `relic${id[0].toUpperCase()}${id.slice(1)}${female ? 'F' : ''}`;
// The looks: per id { id, name, shade, parts, kit: { male, female }, close, std, male, female } with `male` / `female` the merged
// per-body look ({ close, std }); a body with no differences shares the other's kit.
export const RELIC_ARMOR_LOOKS = Object.freeze(Object.fromEntries(RELIC_ARMOR_IDS.map((id, i) => {
  const L = LOOKS[id], shade = RELIC_ARMOR_SHADE_FROM + i, split = !!(L.female?.close || L.female?.parts);
  const body = (sex) => F({ close: merge(L.close, L[sex]?.close), std: merge(L.std, L[sex]?.std) });
  return [id, F({ id, name: L.name, shade, parts: L.parts, kit: F({ male: kitName(id, false), female: kitName(id, split) }), close: L.close, std: L.std, male: body('male'), female: body('female') })];
})));
export const relicArmorLook = (id) => (typeof id === 'string' && Object.hasOwn(RELIC_ARMOR_LOOKS, id) ? RELIC_ARMOR_LOOKS[id] : null);
// The ONE place the look's id is read (both views come through relicBodyLook, and so through here): the relic armour worn,
// save.equipment.armor.relicArmor. The Golden Needle (relic-armor.ts relicArmorShown: a look chosen whatever armour is worn, or
// "Classic") is to be read here instead when it lands; anything that is not a look id (null, 'classic', unknown) shows no relic look.
export function lookIdFor(save) { return relicArmorShown(save); } // the Golden Needle's choice, else the worn piece (relic-armor.ts)
// The look shown, or '' for none or an id this build does not know.
export const relicArmorWorn = (save) => { const id = lookIdFor(save); return relicArmorLook(id) ? id : ''; };
// The body look cosmetics.ts bodyLook returns for it ({ skin, kit, shade, std }), one frozen object per id and body.
const BODY = Object.freeze(Object.fromEntries(RELIC_ARMOR_IDS.map((id) => { const L = RELIC_ARMOR_LOOKS[id];
  const one = (sex) => F({ skin: `relic:${id}`, kit: L.kit[sex], shade: L.shade, std: F({ relic: F({ id, ...L[sex].std }) }) });
  return [id, F({ male: one('male'), female: one('female') })]; })));
export function relicBodyLook(save) { const id = relicArmorWorn(save); if (!id) return null; return save?.wayfarer?.body === 'female' ? BODY[id].female : BODY[id].male; }

// ---------------------------------------------------------------- Close View: the shader text
const glf = (n) => { const t = Number(n).toFixed(4), u = t.includes('.') ? t : t + '.0'; return Number(n) < 0 ? `(${u})` : u; }, glv = (a) => `vec3(${a.map(glf).join(',')})`; // negatives bracketed, so a minus before one stays valid
export const RELIC_FAR = Object.freeze([.006, .018]); // fine marks fade out over this range of fwidth(v_bind.y), so they never shimmer far off
export function relicArmorGlsl() {
  const L = (id) => RELIC_ARMOR_LOOKS[id].close, S = (id) => glf(RELIC_ARMOR_LOOKS[id].shade);
  const silk = L('spiderSilkCloak'), W = silk.web, ad = L('adamantPlate'), bz = L('berserkerEmblem'), bzF = RELIC_ARMOR_LOOKS.berserkerEmblem.female.close.top, ap = L('apothecaryCoat'), ps = L('pressureSuit');
  const tc = L('tacticalBodyArmor'), sp = L('spellshaperVestments'), mg = L('marathonGambeson'), ts = L('trickShotMantle'), tm = L('timemastersGarb'), so = L('soldiersUniform');
  return `
float rlLum(vec3 c){ return dot(c,vec3(.2126,.7152,.0722)); }
float rlNear(){ return 1.0-smoothstep(${glf(RELIC_FAR[0])},${glf(RELIC_FAR[1])},fwidth(v_bind.y)); }
float rlLine(float d,float w){ float aa=fwidth(d)+1e-4; return 1.0-smoothstep(w-aa,w+aa,abs(d)); }
float rlStep(float d){ float aa=fwidth(d)+1e-4; return smoothstep(-aa,aa,d); }
float rlBand(float t,float a,float b){ return rlStep(t-a)*(1.0-rlStep(t-b)); }
vec3 rlCloth(vec3 lo,vec3 hi,float l,float turn){ return mix(lo,hi,smoothstep(.03,.42,l))*mix(.8,1.05,turn); }
float rlArmAng(vec3 B){ return atan(B.z+.035,B.y-1.865); } // round the T-posed arm's axis: 0 on top (the outer side once lowered), pi/2 in front
float rlLegAng(vec3 B,float ax){ return atan(B.z,ax-.205); } // round the leg's axis: 0 at the outer side, pi/2 in front
float rlTrunkArc(vec3 B){ return atan(B.x,B.z+.03)*.22; } // arc length round the trunk from the front centre
float rlHash(float n){ return fract(sin(n*12.9898)*43758.5453); }
// a glyph in a unit cell (p in -.5..5, its hash h): two or three strokes of a small set, so the runes read as writing
float rlGlyph(vec2 p,float h,float w){
  float g=0.0, a=rlHash(h), b=rlHash(h+1.7), c=rlHash(h+3.1);
  g=max(g,rlLine(p.x-(a-.5)*.5,w)*step(abs(p.y),.38)); // an upright
  if(b>.35) g=max(g,rlLine(p.y-(b-.65)*.7,w)*step(abs(p.x),.3)); // a bar
  if(c>.5) g=max(g,rlLine(p.x*.7+p.y*.7-(c-.75),w)*step(length(p),.42)); else g=max(g,rlLine(length(p-vec2(.0,(c-.25)*.6))-.16,w)); // a slash, or a ring
  return g;
}
vec3 rlSpec(float shin){ vec3 dd,sp; lightsAt(v_pos,normalize(v_nrm),shin,dd,sp); return sp; }
// 1 Spider Silk Cloak (u_body ${S('spiderSilkCloak')})
vec3 rlSilk(vec3 c,float l,float turn,vec3 B,float ax,float hand,float near){
  vec3 col=rlCloth(${glv(silk.lo)},${glv(silk.hi)},l*.55+.2,turn);
  col+=${glv(silk.iri)}*sin(turn*5.0+B.y*3.0+B.x*2.0)*(.5+.5*(1.0-turn)); // pearl, shifting with the view
  float web=0.0, front=smoothstep(.02,.08,B.z), back=smoothstep(-.06,-.14,B.z);
  if(ax<.36&&B.y>1.3&&B.y<2.0&&(front>0.0||back>0.0)){
    vec2 p=vec2(B.x,B.y-(front>0.0?${glf(W.front)}:${glf(W.back)})); float r=length(p), a=atan(p.y,p.x), seg=6.2832/${glf(W.spokes)}, s=fract(a/seg+.5)-.5;
    float spoke=rlLine(s*seg*r,${glf(W.w)})*step(r,${glf(W.reach)})*step(.01,r);
    float rr=r*cos(s*seg)*(1.0+.12*(1.0-abs(s)*2.0)); // the rings run straight from spoke to spoke and sag between them
    float ring=rlLine((fract(rr/${glf(W.step)}+.5)-.5)*${glf(W.step)},${glf(W.w)})*step(rr,${glf(W.reach)}-.02)*step(.03,rr);
    web=max(spoke,ring)*max(front,back); }
  if(ax>.36&&B.y>1.6&&ax<1.08){ float an=rlArmAng(B)*${glf(silk.sleeve.lines)}/3.1416; web=max(web,rlLine((fract(an+ax*1.4)-.5)*.35,${glf(silk.sleeve.w)})*.7); } // threads spiralling down the sleeves
  web*=near; col=mix(col,${glv(W.thread)}*(.8+.3*turn),web*.85); g_emit+=${glv(W.glint)}*web*.12;
  if(front>0.0&&ax<.06&&abs(B.y-${glf(W.front)})<.06){ vec2 q=vec2(B.x,B.y-${glf(W.front)}); float body=smoothstep(.0135,.011,length(q*vec2(1.0,.75))), head=smoothstep(.008,.0065,length(q-vec2(0.0,.017)));
    float legs=0.0; for(int i=0;i<4;i++){ float y0=.008-float(i)*.0065, k=.4+float(i)*.35; legs=max(legs,rlLine(abs(q.x)*k-(q.y-y0)*.6-.004,.0016)*step(.006,abs(q.x))*step(abs(q.x),.045)); }
    col=mix(col,${glv(W.spider)}*(.7+.4*turn),max(max(body,head),legs*near)*front); } // the spider at the web's heart
  if(B.y<${glf(silk.boot.y)}){ float t=fract(B.y/${glf(silk.boot.y)}*${glf(silk.boot.turns)}+rlLegAng(B,ax)*.3); col=rlCloth(${glv(silk.boot.lo)},${glv(silk.boot.hi)},l,turn)*mix(1.0,.82+.18*smoothstep(0.0,.3,t)*(1.0-smoothstep(.85,1.0,t)),near); }
  return mix(col,${glv(silk.glove)}*mix(.7,1.1,turn),hand);
}
// 2 Adamant Plate
vec3 rlAdamant(vec3 c,float l,float turn,vec3 B,float ax,float hand,float near){
  vec3 col=mix(${glv(ad.lo)},${glv(ad.hi)},smoothstep(.05,.95,turn))*(.85+.3*smoothstep(.05,.4,l));
  col+=rlSpec(26.0)*${glf(ad.spec)}+vec3(.05,.06,.08)*pow(1.0-turn,3.0);
  float g=-1.0; // the lames: a groove and a lit edge every step
  if(ax>.36&&B.y>1.6) g=fract(ax/${glf(ad.lame.arm)}); else if(B.y<1.02&&B.y>.12) g=fract(B.y/${glf(ad.lame.leg)}); else if(B.y>1.08&&B.y<1.43&&ax<.36) g=fract((B.y-1.08)/${glf(ad.lame.fauld)}); else if(ax<.3&&B.y>=1.43&&B.y<1.97&&B.z<-.1) g=fract((B.y-1.43)/.135); // the backplate's lames
  if(g>=0.0) col*=1.0-near*(.45*(1.0-smoothstep(0.0,.07,g))-.25*smoothstep(.07,.1,g)*(1.0-smoothstep(.1,.17,g)));
  float knee=exp(-pow((B.y-.6)/.05,2.0))*step(ax,.42)*(1.0-smoothstep(.0,.1,B.z)), elbow=exp(-pow((ax-.71)/.04,2.0))*step(1.6,B.y);
  float mail=max(knee,elbow)*near; if(mail>0.0){ vec2 q=fract(vec2(B.x,B.y)*90.0)-.5; col=mix(col,${glv(ad.mail)}*(.6+.5*smoothstep(.45,.1,length(q))),mail*.85); } // mail at the joints
  float inlay=0.0, fr=smoothstep(.04,.1,B.z);
  if(ax<.36){ inlay=max(inlay,rlLine(B.x,.0035)*rlBand(B.y,1.42,1.97)*max(fr,smoothstep(-.1,-.16,B.z))); inlay=max(inlay,rlLine(B.y-1.9+ax*.55,.0035)*step(ax,.2)*fr); inlay=max(inlay,rlLine(B.y-1.43,.003)*step(ax,.3)); }
  else if(B.y>1.6&&ax<1.12) inlay=max(inlay,rlLine(rlArmAng(B),.03)*(1.0-smoothstep(1.02,1.08,ax)));
  if(B.y<1.05&&B.y>.08&&ax<.42) inlay=max(inlay,rlLine(rlLegAng(B,ax),.045));
  inlay*=mix(.55,1.0,near); col=mix(col,${glv(ad.inlay)}*.7,inlay*.7); g_emit+=${glv(ad.inlay)}*inlay*${glf(ad.glow)};
  return col;
}
// 3 Berserker's Emblem (his bare chest; her chain-link top)
vec3 rlBerserker(vec3 c,float l,float turn,vec3 B,float ax,float hand,float near){
  vec3 skin=mix(${glv(bz.dark)},${glv(bz.lit)},smoothstep(0.0,.85,turn))+${glv(bz.warm)}*(1.0-turn)*(1.0-turn); skin=toneSkinAt(skin,${glf(.2126*bz.lit[0]+.7152*bz.lit[1]+.0722*bz.lit[2])}); // her chosen skin tone (cosmetics.ts SKIN_TONES; close-view-hero-gl.ts toneSkinAt), its own lit skin the reference; off: unchanged
  float front=smoothstep(-.02,.06,B.z), k=1.0, arm=step(.36,ax)*step(1.6,B.y);
  vec3 col;
  if(B.y>1.25||arm>0.0){ col=skin;
    if(arm<.5){ // the trunk's form: sternum, the chest's lower edge, the abdomen (his), the navel (both)
      float aw=fwidth(B.y)+1e-4;
      k*=1.0-.08*front*rlLine(B.x,${glf(bz.chest.sternum[0])})*rlBand(B.y,${glf(bz.chest.sternum[1])},${glf(bz.chest.sternum[2])});
      if(u_female<.5){ float py=${glf(bz.chest.pec[0])}+${glf(bz.chest.pec[1])}*smoothstep(0.0,${glf(bz.chest.pec[2])},ax), pd=B.y-py;
        k*=1.0-.16*front*(1.0-smoothstep(0.0,${glf(bz.chest.pec[3])},abs(pd)+(pd>0.0?.01:0.0)))*(1.0-smoothstep(${glf(bz.chest.pec[2])}*.85,${glf(bz.chest.pec[2])},ax))*smoothstep(.015,.04,ax);
        k*=1.0+.06*front*smoothstep(-.05,0.0,pd)*(1.0-smoothstep(.02,.12,pd))*(1.0-smoothstep(.1,.2,ax)); // the chest's light
        float ab=rlBand(B.y,${glf(bz.chest.abs[0])},${glf(bz.chest.abs[1])})*step(ax,${glf(bz.chest.abs[2])});
        k*=1.0-.11*front*near*ab*max(rlLine(B.x,.006),rlLine((fract((B.y-${glf(bz.chest.abs[3])})/${glf(bz.chest.abs[4])})-.5)*${glf(bz.chest.abs[4])},.005)); // the abdomen's lines
        k*=1.0-.09*front*rlLine(ax-.14-(1.36-B.y)*.35,.008)*rlBand(B.y,1.2,1.4); } // the hip's line
      else k*=1.0-.06*front*rlLine(B.x,.004)*rlBand(B.y,1.32,1.55);
      k*=1.0-.25*front*smoothstep(.014,.006,length(vec2(B.x,B.y-1.31))); }
    else { k*=1.0-.08*near*exp(-pow((ax-.5)/.03,2.0))*step(1.9,B.y); // the deltoid's foot
      float am=rlBand(ax,${glf(bz.armlet.x0)},${glf(bz.armlet.x1)}); col=mix(col,${glv(bz.armlet.color)}*(.55+.6*turn),am); g_emit+=${glv(bz.armlet.color)}*am*.08;
      if(ax>${glf(bz.bracer.x0)}){ float s=rlBand(ax,${glf(bz.bracer.x0)},${glf(bz.bracer.x1)}); vec2 q=vec2(fract(ax/.05)-.5,fract(rlArmAng(B)*1.6)-.5);
        vec3 br=mix(${glv(bz.bracer.color)}*mix(.6,1.1,turn),${glv(bz.bracer.stud)}*(.6+.6*turn),near*smoothstep(.22,.12,length(q)));
        col=mix(col,br,s); }
      col=mix(col,${glv(bz.wraps)}*mix(.7,1.15,turn),hand); }
    col*=k;
    if(u_female>.5&&arm<.5){ // her top: links of brass on dark leather, red leather trim with beads, two straps to the neck
      float wv=${glf(bzF.wave)}*sin(B.x*19.0+B.z*13.0), lo=${glf(bzF.y0)}+wv, hi=${glf(bzF.y1)}-wv;
      float on=rlBand(B.y,lo,hi), st=rlBand(B.y,${glf(bzF.strap[2])}-.01,${glf(bzF.strap[3])})*rlLine(ax-${glf(bzF.strap[0])}+(B.y-${glf(bzF.strap[2])})*.25,${glf(bzF.strap[1])});
      if(on>0.0||st>0.0){ vec2 cell=vec2(rlTrunkArc(B)/${glf(bzF.link[0])},B.y/${glf(bzF.link[1])}); cell.x+=.5*mod(floor(cell.y),2.0); vec2 q=fract(cell)-.5;
        float link=near>.05?rlLine(length(q*vec2(1.0,1.15))-.33,.09):0.0;
        vec3 top=mix(${glv(bzF.backing)}*mix(.6,1.1,turn),${glv(bzF.brass)}*(.55+.65*turn),mix(.45,link,near));
        float trim=1.0-rlBand(B.y,lo+${glf(bzF.trim)},hi-${glf(bzF.trim)}*.8); top=mix(top,${glv(bzF.leather)}*mix(.6,1.1,turn),max(trim*on,st));
        float bi=floor(rlTrunkArc(B)/${glf(bzF.bead[0])}), bx=(fract(rlTrunkArc(B)/${glf(bzF.bead[0])})-.5)*${glf(bzF.bead[0])}, bead=smoothstep(${glf(bzF.bead[1])},${glf(bzF.bead[1])}*.6,length(vec2(bx,B.y-lo+.004)))*near;
        vec3 bc=mod(bi,3.0)<1.0?${glv(bzF.beads[0])}:mod(bi,3.0)<2.0?${glv(bzF.beads[1])}:${glv(bzF.beads[2])};
        col=mix(col,top,max(on,st)); col=mix(col,bc*(.6+.6*turn),bead); } }
  } else { col=rlCloth(${glv(bz.trousers.lo)},${glv(bz.trousers.hi)},l,turn);
    float sh=rlBand(B.y,${glf(bz.sash.y0)},${glf(bz.sash.y1)}); col=mix(col,${glv(bz.sash.color)}*mix(.55,1.1,turn)*(.9+.1*sin(B.x*60.0)),sh);
    if(B.y<${glf(bz.fur.y1)}){ float edge=${glf(bz.fur.y1)}+.015*sin(B.x*90.0+B.z*70.0); if(B.y>${glf(bz.fur.y0)}) col=mix(col,${glv(bz.fur.color)}*mix(.55,1.15,turn)*(.85+.15*sin(B.x*140.0)),1.0-rlStep(B.y-edge)); else col=c*mix(.85,1.1,turn); } } // the boots: the source's leather, a band of fur at their tops
  return col;
}
// 4 Apothecary's Coat
vec3 rlApothecary(vec3 c,float l,float turn,vec3 B,float ax,float hand,float near){
  float arm=step(.36,ax)*step(1.6,B.y), coat=arm>0.0?1.0-rlStep(ax-${glf(ap.cuff[1])}):rlStep(B.y-${glf(ap.hem)}), front=smoothstep(.03,.09,B.z);
  vec3 white=rlCloth(${glv(ap.lo)},${glv(ap.hi)},l*.6+.2,turn), col=mix(rlCloth(${glv(ap.trousers.lo)},${glv(ap.trousers.hi)},l,turn),white,coat);
  float trim=0.0;
  if(arm>0.0) trim=rlBand(ax,${glf(ap.cuff[0])},${glf(ap.cuff[1])});
  else { trim=max(trim,rlBand(B.y,${glf(ap.hem)},${glf(ap.hem)}+.03)*coat);
    trim=max(trim,rlBand(B.y,${glf(ap.collar[0])},${glf(ap.collar[1])})*step(ax,.2));
    trim=max(trim,rlLine(ax-.02,.0045)*front*rlBand(B.y,${glf(ap.hem)},${glf(ap.collar[0])}));
    float cin=rlBand(B.y,${glf(ap.cinch.y0)},${glf(ap.cinch.y1)});
    if(cin>0.0||abs(B.y-(${glf(ap.cinch.y0)}+${glf(ap.cinch.y1)})*.5)<.08){ float gat=abs(B.y-(${glf(ap.cinch.y0)}+${glf(ap.cinch.y1)})*.5); col*=1.0-.12*near*(1.0-cin)*(1.0-smoothstep(.03,.08,gat))*smoothstep(.3,.9,sin(rlTrunkArc(B)*140.0)); // the gathers above and below the cinch
      trim=max(trim,cin*(rlLine(B.y-${glf(ap.cinch.y0)}-.006,.004)+rlLine(B.y-${glf(ap.cinch.y1)}+.006,.004))); col=mix(col,white*.92,cin); }
    float bt=0.0; for(int i=0;i<${ap.buttons.n};i++){ float y=${glf(ap.buttons.y0)}+float(i)*${glf(ap.buttons.step)}; bt=max(bt,smoothstep(${glf(ap.buttons.r)},${glf(ap.buttons.r)}*.6,length(vec2(ax-${glf(ap.buttons.x)},B.y-y)))); }
    trim=max(trim,bt*front);
    float px=B.x-${glf(ap.pocket[0])}, pw=${glf(ap.pocket[1])}-${glf(ap.pocket[0])}; trim=max(trim,front*near*max(rlLine(B.y-${glf(ap.pocket[3])},.0035)*step(0.0,px)*step(px,pw),max(rlLine(px,.0035),rlLine(px-pw,.0035))*rlBand(B.y,${glf(ap.pocket[2])},${glf(ap.pocket[3])}))); }
  if(arm>0.0&&B.y>1.87){ float d=length(vec2((B.x-${glf(ap.leaf.x)})/${glf(ap.leaf.rx)},(B.z+.035)/${glf(ap.leaf.rz)})); trim=max(trim,smoothstep(1.0,.85,d)*(1.0-rlLine(B.z+.035,.003)*near)); } // the leaf on her left sleeve, its vein
  col=mix(col,${glv(ap.trim)}*mix(.65,1.15,turn),trim);
  if(B.y<.36) col=c*mix(.85,1.1,turn); // the source's boots
  return mix(col,${glv(ap.glove)}*mix(.65,1.1,turn),hand);
}
// 5 Pressure Suit
// each ring is measured flat in its own plane (x at .8: the body's fitted width, close-view-hero.ts HERO_PROPORTIONS, so it is round as drawn), on its own side only
const int RL_PLANE[${ps.rings.length}]=int[${ps.rings.length}](${ps.planes.join(',')}); // the ring's surface: 0 facing forward or back, 1 sideways, 2 up
const vec4 RL_RINGS[${ps.rings.length}]=vec4[${ps.rings.length}](${ps.rings.map((r) => `vec4(${r.map(glf).join(',')})`).join(',')});
vec3 rlPressure(vec3 c,float l,float turn,vec3 B,float ax,float hand,float near){
  vec3 col=mix(${glv(ps.lo)},${glv(ps.hi)},smoothstep(0.0,.9,turn))*(.9+.25*smoothstep(.05,.45,l));
  col+=rlSpec(40.0)*${glf(ps.spec)}+vec3(.05,.08,.12)*pow(1.0-turn,4.0);
  float seam=0.0, arm=step(.36,ax)*step(1.6,B.y);
  if(arm<.5&&B.y>1.0){ seam=max(seam,rlLine(ax-.2,.003)); seam=max(seam,rlLine(B.y-1.3,.003)); seam=max(seam,rlLine(B.y-1.55+ax*.3,.003)*smoothstep(.02,.08,B.z)); }
  if(arm>.5) seam=max(seam,max(rlLine(ax-.5,.003),rlLine(ax-1.08,.004)));
  if(B.y<1.02) seam=max(seam,max(rlLine(B.y-.42,.003),rlLine(rlLegAng(B,ax),.03)));
  col=mix(col,${glv(ps.seam)}*(.7+.4*turn),seam*mix(.5,1.0,near));
  float glow=0.0, P=B.x>=0.0?1.0:-1.0;
  for(int i=0;i<${ps.rings.length};i++){ vec4 R=RL_RINGS[i]; vec3 C=vec3(R.x*P,R.y,R.z); int pl=RL_PLANE[i]; vec3 Wt=pl==0?vec3(.8,1.0,0.0):pl==1?vec3(0.0,1.0,1.0):vec3(.8,0.0,1.0); float on=pl==0?step(0.0,B.z*sign(C.z+1e-4)-abs(C.z)*.5):pl==1?step(abs(C.x)*.75,ax):step(C.y-.04,B.y); float d=length((B-C)*Wt);
    glow=max(glow,on*rlLine(d-R.w,${glf(ps.w)})); if(i==0) glow=max(glow,on*smoothstep(.022,.016,d)); } // the rings; a lit core in the chest's
  glow*=mix(.6,1.0,near); col=mix(col,${glv(ps.glowCol)},glow*.8); g_emit+=${glv(ps.glowCol)}*glow*${glf(ps.glow)};
  return col;
}
// 6 Tactical Body Armor (the plate carrier is the kit's)
vec3 rlTactical(vec3 c,float l,float turn,vec3 B,float ax,float hand,float near){
  float lc=l*.55+.16; vec3 col=B.y>1.05||(ax>.36&&B.y>1.6)?rlCloth(${glv(tc.shirt.lo)},${glv(tc.shirt.hi)},lc,turn):rlCloth(${glv(tc.pants.lo)},${glv(tc.pants.hi)},lc,turn);
  vec2 g=fract(vec2(B.x+B.z,B.y)/${glf(tc.ripstop)}); col*=1.0-.07*near*max(rlLine(g.x-.5,.04),rlLine(g.y-.5,.04)); // ripstop
  if(ax>.36&&B.y>1.6){ float pd=rlBand(ax,${glf(tc.pad.x0)},${glf(tc.pad.x1)})*smoothstep(-.03,-.1,B.z); col=mix(col,${glv(tc.pad.color)}*mix(.6,1.2,turn),pd); } // the elbow pads, behind the elbow
  if(B.y<.6&&B.y>.36) col*=1.0-.12*near*rlLine(rlLegAng(B,ax)-1.0,.2); // a reinforced panel down the shin
  if(B.y<${glf(tc.boot.y)}){ col=rlCloth(${glv(tc.boot.lo)},${glv(tc.boot.hi)},l,turn); if(B.y<.05) col*=.45; }
  return mix(col,${glv(tc.glove)}+vec3(.08)*turn,hand);
}
// 7 Spellshaper's Vestments
vec3 rlSpell(vec3 c,float l,float turn,vec3 B,float ax,float hand,float near){
  float arm=step(.36,ax)*step(1.6,B.y), front=smoothstep(.03,.09,B.z), back=smoothstep(-.08,-.15,B.z);
  vec3 col=B.y<1.05&&arm<.5?rlCloth(${glv(sp.under.lo)},${glv(sp.under.hi)},l,turn):rlCloth(${glv(sp.lo)},${glv(sp.hi)},l,turn);
  float trim=0.0, rune=0.0, stole=0.0;
  if(arm<.5&&B.y>${glf(sp.stole.y0)}){
    stole=(1.0-rlStep(ax-${glf(sp.stole.x)}))*max(front,back);
    if(stole>0.0){ col=mix(col,rlCloth(${glv(sp.stole.lo)},${glv(sp.stole.hi)},l,turn),stole);
      trim=max(trim,rlLine(ax-${glf(sp.stole.x)}+.006,.0035)*max(front,back));
      float t=B.y/${glf(sp.rune.step)}; vec2 q=vec2(B.x/(${glf(sp.stole.x)}*1.35),fract(t)-.5); rune=near*rlGlyph(q*vec2(1.0,1.15),floor(t)+(back>0.0?40.0:0.0),.075)*step(abs(q.x),.42)*stole; } }
  if(arm<.5){ float sh=rlBand(B.y,${glf(sp.sash[0])},${glf(sp.sash[1])}); col=mix(col,rlCloth(${glv(sp.stole.lo)},${glv(sp.stole.hi)},l,turn)*.85,sh); trim=max(trim,sh*(rlLine(B.y-${glf(sp.sash[0])}-.005,.003)+rlLine(B.y-${glf(sp.sash[1])}+.005,.003))); }
  else { float cf=rlBand(ax,${glf(sp.cuff[0])},${glf(sp.cuff[1])}); col=mix(col,rlCloth(${glv(sp.stole.lo)},${glv(sp.stole.hi)},l,turn),cf); trim=max(trim,cf*rlLine(ax-${glf(sp.cuff[0])}-.006,.004));
  }
  float lit=max(trim,rune)*mix(.55,1.0,near); col=mix(col,${glv(sp.trim)},lit*.8); g_emit+=${glv(sp.trim)}*lit*${glf(sp.glow)};
  return mix(col,${glv(sp.glove)}*mix(.7,1.2,turn),hand);
}
// 8 Marathon Gambeson
vec3 rlGambeson(vec3 c,float l,float turn,vec3 B,float ax,float hand,float near){
  float arm=step(.36,ax)*step(1.6,B.y); vec3 col;
  vec3 linen=rlCloth(${glv(mg.lo)},${glv(mg.hi)},l*.5+.22,turn);
  if((arm<.5&&B.y>1.08)||(arm>.5&&ax<${glf(mg.sleeve)})){
    float s=arm<.5?rlTrunkArc(B)/${glf(mg.channel)}:ax/${glf(mg.armChannel)}, puff=sin(3.1416*fract(s));
    float st=arm<.5?rlLine((fract(B.y/${glf(mg.stitch)})-.5)*${glf(mg.stitch)},.002)*.55:0.0;
    col=linen*mix(1.0,.72+.32*puff,near)*(1.0-.25*near*st);
    if(arm<.5){ float fr=smoothstep(.04,.1,B.z); col*=1.0-.3*fr*rlLine(B.x,.005)*step(1.12,B.y); for(int i=0;i<4;i++){ float y=1.36+float(i)*.13; col=mix(col,${glv(mg.rust)}*.7,fr*rlStep(.006-abs(B.y-y))*rlStep(.022-ax)); } } // the front's closure and its toggles
    if(arm>.5) col*=1.0-.22*rlBand(ax,${glf(mg.sleeve)}-.045,${glf(mg.sleeve)}); // the padded cuff's shadow
  } else if(arm>.5){ float t=(ax-${glf(mg.wraps.arm[0])})/(${glf(mg.wraps.arm[1])}-${glf(mg.wraps.arm[0])})*${glf(mg.wraps.turns)}+rlArmAng(B)*.35, f=fract(t);
    col=c*mix(.8,1.1,turn); float w=rlBand(ax,${glf(mg.wraps.arm[0])},${glf(mg.wraps.arm[1])}); col=mix(col,${glv(mg.rust)}*mix(.6,1.15,turn)*mix(1.0,.78+.22*smoothstep(0.0,.3,f)*(1.0-smoothstep(.85,1.0,f)),near),w);
  } else { col=rlCloth(${glv(mg.pants.lo)},${glv(mg.pants.hi)},l,turn);
    col=mix(col,${glv(mg.rust)}*mix(.6,1.15,turn),rlLine(rlLegAng(B,ax),${glf(mg.stripe)}*7.0)*step(.42,B.y)); // the runner's stripe down the outer leg
    if(B.y<${glf(mg.wraps.shin[1])}&&B.y>${glf(mg.wraps.shin[0])}){ float t=(B.y-${glf(mg.wraps.shin[0])})/(${glf(mg.wraps.shin[1])}-${glf(mg.wraps.shin[0])})*${glf(mg.wraps.turns)}+rlLegAng(B,ax)*.35, f=fract(t);
      col=${glv(mg.rust)}*mix(.6,1.15,turn)*mix(1.0,.78+.22*smoothstep(0.0,.3,f)*(1.0-smoothstep(.85,1.0,f)),near); }
    if(B.y<${glf(mg.wraps.shin[0])}){ col=rlCloth(${glv(mg.shoe.lo)},${glv(mg.shoe.hi)},l,turn); if(B.y<.035) col=${glv(mg.shoe.sole)}*mix(.7,1.05,turn); } }
  return mix(col,c*mix(.8,1.1,turn),hand);
}
// 9 Trick Shot Mantle
vec3 rlTrick(vec3 c,float l,float turn,vec3 B,float ax,float hand,float near){
  float arm=step(.36,ax)*step(1.6,B.y), front=smoothstep(.02,.08,B.z); vec3 col;
  vec3 shirt=rlCloth(${glv(ts.shirt.lo)},${glv(ts.shirt.hi)},l*.6+.2,turn), vest=rlCloth(${glv(ts.vest.lo)},${glv(ts.vest.hi)},l,turn);
  if(arm>.5){ col=ax<${glf(ts.roll[1])}?shirt*(1.0-.18*rlBand(ax,${glf(ts.roll[0])},${glf(ts.roll[1])})*(.5+.5*sin(ax*240.0))):${glv(ts.bracer)}*mix(.65,1.15,turn); col=mix(col,${glv(ts.glove)}*mix(.65,1.15,turn),hand); return col; }
  if(B.y>1.1){ float v=front*rlStep(${glf(ts.vNeck[1])}*(B.y-${glf(ts.vNeck[0])})-ax); col=mix(vest,shirt,v);
    col*=1.0-.25*near*front*rlLine(ax-${glf(ts.vNeck[1])}*(B.y-${glf(ts.vNeck[0])})-.008,.003)*step(${glf(ts.vNeck[0])},B.y); // the vest's stitched edge
    for(int i=0;i<4;i++){ float y=1.22+float(i)*.075; col=mix(col,${glv(ts.brass)}*(.6+.6*turn),front*smoothstep(.009,.005,length(vec2(B.x-.03,B.y-y)))); }
    if(B.y>1.95) col=shirt; // the shirt's collar
    vec2 P0=vec2(${glf(ts.strap.p0[0])},${glf(ts.strap.p0[1])}), D=normalize(vec2(${glf(ts.strap.p1[0])},${glf(ts.strap.p1[1])})-P0), N=vec2(-D.y,D.x), q=vec2(B.x,B.y)-P0; float u=dot(q,D), d=dot(q,N);
    float band=rlStep(${glf(ts.strap.w)}-abs(d))*step(-.02,u)*step(u,length(vec2(${glf(ts.strap.p1[0])},${glf(ts.strap.p1[1])})-P0)+.02);
    if(band>0.0){ float cu=(fract(u/${glf(ts.strap.step)})-.5)*${glf(ts.strap.step)}, shell=front*near*rlStep(.009-abs(cu))*rlStep(${glf(ts.strap.w)}*.7-abs(d));
      vec3 sc=mix(${glv(ts.strap.color)}*mix(.6,1.2,turn),mix(${glv(ts.brass)},${glv(ts.tip)},step(${glf(ts.strap.w)}*.25,d))*(.55+.7*turn),shell); col=mix(col,sc,band); } // the bandolier, its rounds in front
  } else col=rlCloth(${glv(ts.pants.lo)},${glv(ts.pants.hi)},l,turn);
  if(B.y<.36) col=c*mix(.85,1.1,turn); // the source's boots
  return col;
}
// 10 Timemaster's Garb: a long black-plum frock coat over a deep red waistcoat, brass buttons, a clockwork gear between the
// shoulder blades, an hourglass on the breast, and threads of glowing sand running round the coat (still: they do not move)
vec3 rlTime(vec3 c,float l,float turn,vec3 B,float ax,float hand,float near){
  float arm=step(.36,ax)*step(1.6,B.y), front=smoothstep(.03,.09,B.z), back=smoothstep(-.08,-.15,B.z);
  vec3 coat=rlCloth(${glv(tm.coat.lo)},${glv(tm.coat.hi)},l,turn), col=coat, brass=${glv(tm.brass)}*(.5+.7*turn)+rlSpec(30.0)*.4;
  float lit=0.0;
  if(arm>.5){ float cf=rlBand(ax,${glf(tm.cuff[0])},${glf(tm.cuff[1])}); col=mix(col,brass*.85,cf*.9); lit=max(lit,rlLine(ax-${glf(tm.cuff[0])}+.01,.003)); col=mix(col,${glv(tm.glove)}*mix(.7,1.2,turn),hand); }
  else if(B.y>${glf(tm.hem)}){
    if(B.y>${glf(tm.vest0)}){ float v=front*rlStep(${glf(tm.vNeck[1])}*(B.y-${glf(tm.vNeck[0])})-ax+.05)*step(ax,.2), sh=front*rlStep(${glf(tm.vNeck[1])}*(B.y-${glf(tm.vNeck[0])})-ax-.02);
      col=mix(col,rlCloth(${glv(tm.vest.lo)},${glv(tm.vest.hi)},l,turn),v); col=mix(col,${glv(tm.shirt)}*mix(.6,1.05,turn),sh*step(${glf(tm.vNeck[0])},B.y)); // the waistcoat in the coat's opening, the shirt in its V
      for(int i=0;i<4;i++){ float y=1.26+float(i)*.085; col=mix(col,brass,front*smoothstep(.01,.006,length(vec2(B.x,B.y-y)))); } // its brass buttons
      vec2 gq=vec2(B.x,B.y-${glf(tm.gear.c[1])}); float gd=length(gq), ga=atan(gq.y,gq.x), R0=${glf(tm.gear.c[2])}, gr=R0*(1.0+.12*step(0.0,sin(ga*${glf(tm.gear.teeth)})));
      float rim=1.0-rlStep(gd-gr), hole=rlStep(gd-${glf(tm.gear.hub)})*(1.0-rlStep(gd-R0*.72))*step(0.0,-sin(ga*5.0)); // the toothed wheel, five windows between its spokes
      float gear=back*rim*(1.0-hole);
      col=mix(col,brass*.9,gear*.95); lit=max(lit,back*rlLine(gd-${glf(tm.gear.c[2])}*1.35,.003)*near); // the gear behind, its spokes and a ring of light round it
      vec2 hq=vec2(B.x-${glf(tm.glass.c[0])},B.y-${glf(tm.glass.c[1])}); float hg=front*step(abs(hq.y),${glf(tm.glass.h)})*rlStep(${glf(tm.glass.c[2])}*(abs(hq.y)/${glf(tm.glass.h)})+.004-abs(hq.x));
      col=mix(col,brass,hg); col=mix(col,${glv(tm.sand)},hg*step(hq.y,-.012)*.85); lit=max(lit,hg*step(hq.y,-.012)); } // the hourglass, its sand fallen
    else col*=1.0-.12*near*rlLine(B.x,.004)*front;
    float th=rlLine(B.y-1.43-.012*sin(rlTrunkArc(B)*${glf(tm.thread.wave)}*10.0),${glf(tm.thread.w)}); lit=max(lit,th*(1.0-front*step(ax,.12)));
    lit=max(lit,rlBand(B.y,${glf(tm.hem)},${glf(tm.hem)}+.012)); col=mix(col,brass*.8,rlBand(B.y,${glf(tm.hem)}+.012,${glf(tm.hem)}+.03));
  } else { col=rlCloth(vec3(.05,.045,.05),vec3(.3,.27,.29),l,turn); if(B.y<.36) col=c*mix(.6,.9,turn); }
  lit*=mix(.55,1.0,near); col=mix(col,${glv(tm.sand)},lit*.75); g_emit+=${glv(tm.sand)}*lit*${glf(tm.glow)};
  return col;
}
// 11 Soldier's Uniform: the midnight coat closed on a diagonal from her left shoulder to the right hip in pale piping, its hem at
// the hips; ivory ceramic lames on the forearms (the shoulders' and shins' are the kit's); rank-lights on the breast; dark breeches
vec3 rlSoldier(vec3 c,float l,float turn,vec3 B,float ax,float hand,float near){
  float arm=step(.36,ax)*step(1.6,B.y), front=smoothstep(.03,.09,B.z); vec3 col;
  vec3 ivory=mix(${glv(so.ivory.lo)},${glv(so.ivory.hi)},smoothstep(.05,.9,turn))+rlSpec(30.0)*.35;
  float pipe=0.0, lit=0.0;
  if(arm>.5){ col=rlCloth(${glv(so.coat.lo)},${glv(so.coat.hi)},l,turn);
    float br=rlBand(ax,${glf(so.bracer[0])},${glf(so.bracer[1])}), seg=fract((ax-${glf(so.bracer[0])})/(${glf(so.bracer[1])}-${glf(so.bracer[0])})*${glf(so.bracer[2])});
    col=mix(col,ivory*(1.0-.55*near*(1.0-smoothstep(0.0,.08,seg))),br); lit=max(lit,br*rlLine(rlArmAng(B),.04)*near*.6); // the bracer's lames and a light down its top
    pipe=max(pipe,rlLine(ax-.7,.003)); col=mix(col,vec3(.03,.035,.05)+vec3(.1)*turn,hand); }
  else if(B.y>${glf(so.hem)}){ col=rlCloth(${glv(so.coat.lo)},${glv(so.coat.hi)},l,turn);
    float dl=B.x-${glf(so.closure[0])}+(${glf(so.closure[1])}-B.y)*.45; pipe=max(pipe,front*rlLine(dl,.004)*rlBand(B.y,1.08,${glf(so.closure[1])})); // the diagonal closure
    pipe=max(pipe,rlBand(B.y,${glf(so.hem)},${glf(so.hem)}+.012)); pipe=max(pipe,rlBand(B.y,1.955,1.97)*step(ax,.2));
    for(int i=0;i<3;i++){ vec2 q=vec2(B.x-${glf(so.rank[0])},B.y-${glf(so.rank[1])}+float(i)*.028); lit=max(lit,front*rlStep(.03-abs(q.x+q.y*.0))*rlStep(.006-abs(q.y))); } // three rank-bars on the right breast
    col*=1.0-.25*front*near*rlLine(dl+.03,.006)*rlBand(B.y,1.1,1.9); // the overlap's shadow
    float bk=smoothstep(-.08,-.15,B.z); pipe=max(pipe,bk*max(rlLine(B.y-1.78-ax*ax*1.6,.0035)*step(ax,.3),rlLine(B.x,.003)*rlBand(B.y,1.0,1.78))); // behind: a yoke across the shoulder blades and the centre seam
  } else { col=rlCloth(${glv(so.pants.lo)},${glv(so.pants.hi)},l,turn); pipe=max(pipe,rlLine(rlLegAng(B,ax),.03)*step(.4,B.y)*.8); if(B.y<.36) col=vec3(.025,.03,.04)+vec3(.12)*turn*turn; }
  col=mix(col,${glv(so.piping)}*(.55+.6*turn),pipe*mix(.6,1.0,near));
  lit*=mix(.6,1.0,near); col=mix(col,${glv(so.glowCol)},lit*.85); g_emit+=${glv(so.glowCol)}*lit*${glf(so.glow)};
  return col;
}
// Per look (u_body - ${RELIC_ARMOR_SHADE_FROM}): the source's two amber lenses in the look's colour, and the belt (the source's red strap) in its own
const vec3 RL_LENS[${RELIC_ARMOR_IDS.length}]=vec3[${RELIC_ARMOR_IDS.length}](${RELIC_ARMOR_IDS.map((id) => glv(L(id).lens)).join(',')});
const vec3 RL_BELT[${RELIC_ARMOR_IDS.length}]=vec3[${RELIC_ARMOR_IDS.length}](${RELIC_ARMOR_IDS.map((id) => glv(L(id).belt)).join(',')});
int rlIndex(){ return clamp(int(u_body+.5)-${RELIC_ARMOR_SHADE_FROM},0,${RELIC_ARMOR_IDS.length - 1}); }
vec3 rlRigid(vec3 c){ // the belt's red strap in the look's colour, its painted shading kept; the pouch's and the laces' leather as they are
  float red=smoothstep(.18,.38,(c.r-max(c.g,c.b))/max(c.r,.01))*(1.0-smoothstep(.18,.45,abs(c.g-c.b)/max(max(c.g,c.b),.015)));
  return mix(c,RL_BELT[rlIndex()]*clamp(.35+1.9*rlLum(c),.4,1.5),red); }
vec3 relicBody(vec3 c){
  if(v_class==4){ vec3 e=RL_LENS[rlIndex()]*clamp(rlLum(c)/.7,0.0,1.0); g_emit+=e*.25; return e; }
  if(v_layer==1||v_class==0) return c; // the mask and the hair: the Wayfarer's own
  vec3 B=v_bind; if(B.y<-5.0) return rlRigid(c); // the rigid pieces (the belt, its pouch, the laces), worn with every look
  float l=rlLum(c), turn=clamp(dot(normalize(v_nrm),normalize(u_eye-v_pos)),0.0,1.0), ax=abs(B.x), hand=smoothstep(.35,.75,v_hand), near=rlNear();
  if(u_body<${S('spiderSilkCloak')}+.5) return rlSilk(c,l,turn,B,ax,hand,near);
  if(u_body<${S('adamantPlate')}+.5) return rlAdamant(c,l,turn,B,ax,hand,near);
  if(u_body<${S('berserkerEmblem')}+.5) return rlBerserker(c,l,turn,B,ax,hand,near);
  if(u_body<${S('apothecaryCoat')}+.5) return rlApothecary(c,l,turn,B,ax,hand,near);
  if(u_body<${S('pressureSuit')}+.5) return rlPressure(c,l,turn,B,ax,hand,near);
  if(u_body<${S('tacticalBodyArmor')}+.5) return rlTactical(c,l,turn,B,ax,hand,near);
  if(u_body<${S('spellshaperVestments')}+.5) return rlSpell(c,l,turn,B,ax,hand,near);
  if(u_body<${S('marathonGambeson')}+.5) return rlGambeson(c,l,turn,B,ax,hand,near);
  if(u_body<${S('trickShotMantle')}+.5) return rlTrick(c,l,turn,B,ax,hand,near);
  if(u_body<${S('timemastersGarb')}+.5) return rlTime(c,l,turn,B,ax,hand,near);
  return rlSoldier(c,l,turn,B,ax,hand,near);
}
`;
}

// ---------------------------------------------------------------- Standard View
// Her skin tone (cosmetics.ts SKIN_TONES) on a look that shows bare skin: RELIC_BARE_SKIN names its skin colours (`keys`) and its skin
// marks (`marks`, by index); relicToneStd gives the look with those in the tone (the tone, a shade at .8, a crease at .88), one frozen
// look a tone. Natural (no tone) or a look with no bare skin: the look itself.
export const RELIC_BARE_SKIN = F({ berserkerEmblem: F({ keys: A('torso', 'skinShade'), shade: F({ torso: 1, skinShade: .8 }), marks: A(0), mark: .88 }),
  hoopward: F({ keys: A('skin', 'skinLit', 'skinSoft', 'skinShade'), shade: F({ skin: 1, skinLit: 1.08, skinSoft: .91, skinShade: .8 }), marks: A(), mark: .88 }) }); // hoopward: the Hoopward harness's bare toned body (boss-skin-looks.ts)
const RELIC_TONED = new WeakMap();
const toneHex = (hex, k) => `#${[1, 3, 5].map((i) => Math.max(0, Math.min(255, Math.round(parseInt(hex.slice(i, i + 2), 16) * k))).toString(16).padStart(2, '0')).join('')}`;
export function relicToneStd(R, tone) {
  const B = R && tone ? RELIC_BARE_SKIN[R.id] : null; if (!B) return R;
  let m = RELIC_TONED.get(R); if (!m) RELIC_TONED.set(R, m = new Map()); let out = m.get(tone.id); if (out) return out;
  const o = { ...R }; for (const k of B.keys) if (typeof R[k] === 'string') o[k] = toneHex(tone.hex, B.shade[k]);
  o.marks = F(R.marks.map((mk, i) => B.marks.includes(i) ? F([toneHex(tone.hex, B.mark), ...mk.slice(1)]) : mk));
  out = F(o); m.set(tone.id, out); return out;
}
// drawRelicArmorStd(rect, R, T, H, facing, layer): over the plain sprite's own rects, in its body units. `R` the look's std
// (relicBodyLook().std.relic), `T` the torso rect [x, y, w, h] and `H` her hips rect (null for his), `layer` 'body' (the torso and
// hips in the look's colours and its marks: [colour, fx, fy, fw, fh, side] as fractions of the torso rect, side 0 both, 1 the
// front only, 2 the back only), 'head' (over the head: a hood, a headband) or 'feet' (the boots; `F` the feet [lx, rx, y, w, h]).
// Rects only, no allocation.
export function drawRelicArmorStd(rect, R, T, H, facing, layer, F = null, Hd = null) {
  if (R.boss) return drawBossSkinStd(rect, R, T, H, facing, layer, F, Hd); // a boss armour skin (boss-skin-looks.ts)
  const back = facing === 'up', x = T[0], y = T[1], w = T[2], h = T[3], id = R.id, hx = H ? H[0] : x, hw = H ? H[2] : w;
  if (layer === 'body') {
    if (id === 'spiderSilkCloak' && back) { rect(R.cape, x - .02, y, w + .04, h + .07); rect(R.capeShade, x + w * .3, y + .06, w * .06, h); rect(R.capeShade, x + w * .64, y + .06, w * .06, h); rect(R.web, x + w * .36, y + h * .18, w * .28, .012); rect(R.web, x + w * .36, y + h * .38, w * .28, .012); rect(R.web, x + w * .36, y + h * .18, .012, h * .2); rect(R.web, x + w * .64 - .012, y + h * .18, .012, h * .2); return; } // from behind: the cloak, its web's knot
    if (id === 'spellshaperVestments') rect(R.robe, hx - .025, y + h * .62, hw + .05, h * .38 + .06); // the robe's skirt, to the ankles
    rect(R.torso, x, y, w, h); if (H) rect(R.hips, H[0], H[1], H[2], H[3]); else rect(R.hips, x, y + h * .72, w, h * .28);
    for (let i = 0; i < R.marks.length; i++) { const m = R.marks[i]; if ((m[5] === 1 && back) || (m[5] === 2 && !back)) continue; rect(m[0], x + m[1] * w, y + m[2] * h, m[3] * w, m[4] * h); }
    if (id === 'spiderSilkCloak') { rect(R.cape, x - .03, y, .045, h + .06); rect(R.cape, x + w - .015, y, .045, h + .06); rect(R.web, x + w * .36, y + h * .14, w * .28, .012); rect(R.web, x + w * .36, y + h * .34, w * .28, .012); rect(R.web, x + w * .36, y + h * .14, .012, h * .2); rect(R.web, x + w * .64 - .012, y + h * .14, .012, h * .2); } // the cloak's edges either side; the web's knot (a ring, not a cross)
    if (id === 'berserkerEmblem') { const t = R.top; if (t) { rect(t[0], x + t[1] * w, y + t[2] * h, t[3] * w, t[4] * h); rect(R.trim, x, y + h * .34, w, h * .035); }
      if (!back) { rect(R.chain, x + w * .2, y, w * .07, h * .2); rect(R.chain, x + w * .73, y, w * .07, h * .2); rect(R.chain, x + w * .27, y + h * .18, w * .46, h * .04); const my = y + h * (t ? .1 : .2); rect(R.medalDark, x + w * .37, my, w * .26, w * .26); rect(R.medal, x + w * .4, my + w * .03, w * .2, w * .2); rect(R.gem, x + w * .47, my + w * .1, w * .06, w * .06); } }
    if (id === 'tacticalBodyArmor' && back) rect('#3d422c', x + w * .1, y + h * .08, w * .8, h * .5); // the back plate
    if (id === 'trickShotMantle') { rect(R.mantle, x - .03, y, w + .06, h * (back ? .4 : .26)); rect(R.mantleShade, x - .03, y + h * (back ? .36 : .22), w + .06, h * .05); if (!back) rect(R.scarf, x + w * .38, y + h * .02, w * .24, h * .14); } // the mantle over the shoulders (lower behind)
    if (id === 'spellshaperVestments') { rect(R.robeEdge, hx - .025, y + h + .05, hw + .05, .012); rect('#3b2357', x - .02, y - .015, w + .04, h * .1); }
    if (id === 'marathonGambeson') rect('#a8976f', x - .015, y + h * .7, w + .03, h * .1); // the peplum's flare
    if (id === 'soldiersUniform') { rect('#1c2438', hx - .02, y + h * .78, hw + .04, h * .2); rect('#c9ccd4', hx - .02, y + h * .78, hw + .04, .012); } // the coat's short split skirt below its piped hem
    if (id === 'timemastersGarb') { rect(R.tails, hx - .02, y + h * .7, back ? hw + .04 : .07, h * .3 + .05); if (!back) rect(R.tails, hx + hw - .05, y + h * .7, .07, h * .3 + .05); // the frock's tails (all of its back)
      rect(R.tailsEdge, hx - .02, y + h + .04, hw + .04, .012); rect(R.epaulette, x - .025, y, w * .2, h * .07); rect(R.epaulette, x + w * .8 + .025, y, w * .2, h * .07); }
    return;
  }
  if (layer === 'head' && Hd) { const ax = Hd[0], ay = Hd[1], aw = Hd[2], ah = Hd[3];
    if (id === 'spiderSilkCloak') { rect(R.head, ax - .015, ay - .02, aw + .03, ah * .42); rect(R.head, ax - .015, ay, .03, ah); rect(R.head, ax + aw - .015, ay, .03, ah); if (back) rect(R.head, ax, ay, aw, ah); rect(R.headRim, ax + .01, ay + ah * .38, aw - .02, .012); }
    if (id === 'marathonGambeson') rect(R.band, ax, ay + ah * .12, aw, ah * .13);
    return; }
  if (layer === 'feet' && F) { for (let k = 0; k < 2; k++) { const fx = F[k]; rect(R.boot, fx, F[2], F[3], F[4]); if (R.bootLit) rect(R.bootLit, fx, F[2], F[3], F[4] * .25); if (R.legs) rect(R.legs, fx + F[3] * .15, F[2] - .03, F[3] * .7, .03); } }
}
