import { EIGHT_MINDS } from './great-octopus.js?v=r1572-323090576d2c'; // the Aeromantle's Echo, Eight Minds (Tim, 2026-12-18)
import{normalizeSockets}from'./glyphs.js?v=r1572-323090576d2c';
import{rng,pick}from'./random.js?v=r1572-323090576d2c';
import{RELIC_ARMOR,RELIC_ARMOR_LOOT,relicArmorFound}from'./relic-armor.js?v=r1572-323090576d2c';/* relic armour (2026-12-24): found, then rolled with armour drops */
import{CARBINE,TOOL_RANGE}from'./tool-forms.js?v=r1572-323090576d2c';
import{FAR_REALMS,farDistance}from'./far-realms.js?v=r1572-323090576d2c';
import{EXPLORATION,exploring}from'./journey-start.js?v=r1572-323090576d2c';
import{CRIPPLE_VORTEX,KNEECAPPER}from'./cripple-spells.js?v=r1572-323090576d2c';/* the Cripple kit's two spells (2026-11-29) */
import{DRIVERS_WHIP,isDriversWhip}from'./drivers-whip.js?v=r1572-323090576d2c';/* the Cripple kit's whip (2026-11-29, step 3): its numbers live there */
export{isDriversWhip};
import{PLAGUE_MINES,isPlagueMines}from'./plague-mines.js?v=r1572-323090576d2c';/* the Cripple kit's tool (2026-11-29, step 4): its numbers live there */
export{isPlagueMines};
import{SKY_HAMMER,isSkyHammer}from'./sky-hammer.js?v=r1572-323090576d2c';/* the Sky Crash (2026-11-30): a Might + Focus primary; its numbers live there */
export{isSkyHammer};
import{STORM_WINDER,isStormWinder}from'./storm-winder.js?v=r1572-323090576d2c';/* the Storm Winder (2026-11-30): a Might + Focus tool; its numbers live there */
export{isStormWinder};
import{SENTINEL_RIG,isSentinelRig}from'./sentinel-rig.js?v=r1572-323090576d2c';/* the Sentinel Rig (2026-11-30): its numbers live there */
export{isSentinelRig};
import{ZIPCASTER,isZipcaster}from'./zipcaster.js?v=r1572-323090576d2c';/* the Zipcaster (2026-11-30): its numbers live there */
export{isZipcaster};import{ASCETIC,isAscetic}from'./ascetic-headdress.js?v=r1572-323090576d2c';/* the Ascetic's Headdress (2026-11-30): a primary with no basic attack; its numbers live there */
export{isAscetic};import{ATLAS,isAtlasStone}from'./atlas-stone.js?v=r1572-323090576d2c';/* the Atlas Stone (2026-12-03): a rolling stone; its numbers live there */
export{isAtlasStone};
import{CLOUDFRONT,isCloudfront}from'./cloudfront.js?v=r1572-323090576d2c';/* the Cloudfront (2026-12-04): a storm cloud that follows her; its numbers live there */
export{isCloudfront};
import{storyWithheld}from'./quests.js?v=r1572-323090576d2c';/* progression Phase 7: a quest's or thread's spell waits until earned */
// The Nunchaku (tool-nunchaku.ts, 2026-12-07): the item's identity only, here so isValidItem and rangedWeapon can read it without
// importing the tool's runtime; every number of the tool lives in tool-nunchaku.ts NUNCHAKU. Found once, then forged; never rolled.
export const NUNCHAKU_ITEM=Object.freeze({name:'Nunchaku',key:'secondary-nunchaku',property:'linked'});
export const isNunchaku=(item)=>!!item&&(item.id===NUNCHAKU_ITEM.key||item.name===NUNCHAKU_ITEM.name||String(item.id||'').startsWith(`${NUNCHAKU_ITEM.key}-`));
// save.nunchaku = { v: 1, unlocked, forged, find } (additive at schema 14; types.ts freshSave and migrateSave). Unknown fields kept,
// idempotent. Here rather than in tool-nunchaku.ts so types.ts needs nothing of the combat modules (tool-nunchaku.ts re-exports it).
const nunPlain=(v)=>!!v&&typeof v==='object'&&!Array.isArray(v);
function nunchakuFindRecord(f){
  if(!nunPlain(f)||!Number.isInteger(f.rx)||!Number.isInteger(f.ry)||!['waiting','opened'].includes(f.state))return null;
  const out={...f,v:1,i:Math.max(0,Math.floor(Number(f.i)||0))};
  if(!(Number.isFinite(out.x)&&Number.isFinite(out.y))){delete out.x;delete out.y;}
  return out;
}
export function ensureNunchaku(save){
  if(!save||typeof save!=='object')return null;
  const raw=nunPlain(save.nunchaku)?save.nunchaku:{};
  save.nunchaku={...raw,v:1,unlocked:raw.unlocked===true,forged:Math.max(0,Math.min(1e6,Math.floor(Number(raw.forged)||0))),find:nunchakuFindRecord(raw.find)};
  return save.nunchaku;
}
// The Bender's Gourd (benders-gourd.ts, 2026-12-08): the item's identity only, here so isValidItem, primaryProfile and types.ts can
// read it without importing the weapon's runtime; every number of the weapon lives in benders-gourd.ts BENDERS_GOURD. Found once a
// world at a wayfarer's shrine, then forged; never rolled.
export const BENDERS_GOURD_ITEM=Object.freeze({name:"Bender's Gourd",key:'primary-benders-gourd',property:'tide'});
export const isBendersGourd=(item)=>!!item&&(item.id===BENDERS_GOURD_ITEM.key||item.name===BENDERS_GOURD_ITEM.name||String(item.id||'').startsWith(`${BENDERS_GOURD_ITEM.key}-`));
// save.bendersGourd = { v: 1, unlocked, forged, find } (additive at schema 14; types.ts freshSave and migrateSave). Unknown fields
// kept, idempotent; a broken find is dropped. Here (as ensureNunchaku) so types.ts needs nothing of the weapon's runtime.
export function ensureBendersGourd(save){
  if(!save||typeof save!=='object')return null;
  const raw=nunPlain(save.bendersGourd)?save.bendersGourd:{};
  save.bendersGourd={...raw,v:1,unlocked:raw.unlocked===true,forged:Math.max(0,Math.min(1e6,Math.floor(Number(raw.forged)||0))),find:nunchakuFindRecord(raw.find)};
  return save.bendersGourd;
}
// The Greatbow (greatbow.ts, Tim 2026-12-09): the item's identity and its durable find/forge record only, here so isValidItem,
// primaryProfile and types.ts read it without the weapon's runtime. GREATBOW_NAME is the one place its display name lives (a
// working name: renaming it is this constant; saves match the key, so an old item keeps working under a new name).
export const GREATBOW_NAME='Greatbow';
export const GREATBOW_ITEM=Object.freeze({name:GREATBOW_NAME,key:'primary-greatbow',property:'heft'});
export const isGreatbow=(item)=>!!item&&(item.id===GREATBOW_ITEM.key||item.name===GREATBOW_ITEM.name||String(item.id||'').startsWith(`${GREATBOW_ITEM.key}-`));
// The Trephining Blade and the Injector (trephining-blade.ts, Tim 2026-12-17): identity, the blade's profile and the Injector's
// tool row only, here so isValidItem, primaryProfile, rangedWeapon and types.ts read them without the weapon's runtime. Every
// other number lives in trephining-blade.ts TREPHINING_BLADE.
export const TREPHINING_ITEM=Object.freeze({name:'Trephining Blade',key:'primary-trephining-blade',property:'garnet',profile:Object.freeze({shape:'arc',range:1.8,arc:150,damage:9})});
export const isTrephiningBlade=(item)=>!!item&&(item.id===TREPHINING_ITEM.key||item.name===TREPHINING_ITEM.name||String(item.id||'').startsWith(`${TREPHINING_ITEM.key}-`));
export const INJECTOR_ITEM=Object.freeze({name:'Injector',key:'secondary-injector',property:'ampoule',damage:9,share:1.05,speed:15,range:7}); // a repeating hand crossbow: its bolt (the tool cadence, TOOL_PRESS)
export const isInjector=(item)=>!!item&&(item.id===INJECTOR_ITEM.key||item.name===INJECTOR_ITEM.name||String(item.id||'').startsWith(`${INJECTOR_ITEM.key}-`));
// save.trephiningBlade = { v: 1, unlocked, forged, injectorForged, find } (additive at schema 14; types.ts freshSave and migrateSave).
// Unknown fields kept, idempotent; a broken find is dropped; a later version is kept as it is.
export function ensureTrephiningBlade(save){
  if(!save||typeof save!=='object')return null;
  const raw=nunPlain(save.trephiningBlade)?save.trephiningBlade:{};
  if(Number.isInteger(raw.v)&&raw.v>1){save.trephiningBlade=raw;return raw;}
  const n=(v)=>Math.max(0,Math.min(1e6,Math.floor(Number(v)||0)));
  // 2026-12-18 (injector-find.ts): the Injector has its own find. A journey whose reliquary was opened before the split (it gave both)
  // keeps the Injector's recipe: `injectorUnlocked` absent and `unlocked` true reads as true.
  save.trephiningBlade={...raw,v:1,unlocked:raw.unlocked===true,forged:n(raw.forged),injectorForged:n(raw.injectorForged),find:nunchakuFindRecord(raw.find),injectorUnlocked:raw.injectorUnlocked===true||(raw.injectorUnlocked===undefined&&raw.unlocked===true),injectorFind:nunchakuFindRecord(raw.injectorFind)};
  return save.trephiningBlade;
}
// The Rampart Staff (rampart-staff.ts, Tim 2026-12-18): a Bo staff that scales with Resolve (Defense) and Focus. Identity and its
// profile only, here so isValidItem, primaryProfile and types.ts read it without the weapon's runtime; every other number lives in
// rampart-staff.ts RAMPART_STAFF. The Skull Clamp (its companion tool, phase 2, skull-clamp.ts) is CLAMP_ITEM below.
export const RAMPART_ITEM=Object.freeze({name:'Rampart Staff',key:'primary-rampart-staff',property:'ironwood',profile:Object.freeze({shape:'arc',range:1.95,arc:360,damage:8})});
export const isRampartStaff=(item)=>!!item&&(item.id===RAMPART_ITEM.key||item.name===RAMPART_ITEM.name||String(item.id||'').startsWith(`${RAMPART_ITEM.key}-`));
// save.rampartStaff = { v: 1, unlocked, forged, find } (additive at schema 14; types.ts freshSave and migrateSave). Unknown fields
// kept, idempotent; a broken find is dropped; a later version is kept as it is. Phase 2 (the Skull Clamp, skull-clamp.ts, 2026-12-19)
// adds its own fields: clampUnlocked (its trepanner's chair found: opens its forge recipe), clampForged, clampFind (the chair's
// site, as `find`), canticles (the Harmonies she has heard, a bitmask of skull-clamp.ts HARMONIES bits).
export const CLAMP_ITEM=Object.freeze({name:'Skull Clamp',key:'secondary-skull-clamp',property:'thoughtglass'});
export const isSkullClamp=(item)=>!!item&&(item.id===CLAMP_ITEM.key||item.name===CLAMP_ITEM.name||String(item.id||'').startsWith(`${CLAMP_ITEM.key}-`));
export function ensureRampartStaff(save){
  if(!save||typeof save!=='object')return null;
  const raw=nunPlain(save.rampartStaff)?save.rampartStaff:{};
  if(Number.isInteger(raw.v)&&raw.v>1){save.rampartStaff=raw;return raw;}
  const n=(v)=>Math.max(0,Math.min(1e6,Math.floor(Number(v)||0)));
  save.rampartStaff={...raw,v:1,unlocked:raw.unlocked===true,forged:n(raw.forged),find:nunchakuFindRecord(raw.find),clampUnlocked:raw.clampUnlocked===true,clampForged:n(raw.clampForged),clampFind:nunchakuFindRecord(raw.clampFind),canticles:Math.max(0,Math.min(15,Math.floor(Number(raw.canticles)||0)))};
  return save.rampartStaff;
}
// The Charnel Censer (charnel-censer.ts, Tim 2026-12-30): a bone-and-brass thurible spun on a chain that scales with Focus and, at a
// half, Vigor ('magic+vigor'). Identity and its profile only, here so isValidItem, primaryProfile and types.ts read it without the
// weapon's runtime; every other number lives in charnel-censer.ts CHARNEL_CENSER and remains.ts REMAINS.
export const CENSER_ITEM=Object.freeze({name:'Charnel Censer',key:'primary-charnel-censer',property:'ossuary',profile:Object.freeze({shape:'arc',range:2.05,arc:140,damage:8})});
export const isCharnelCenser=(item)=>!!item&&(item.id===CENSER_ITEM.key||item.name===CENSER_ITEM.name||String(item.id||'').startsWith(`${CENSER_ITEM.key}-`));
// save.charnelCenser = { v: 1, unlocked, forged, find } (additive at schema 14; types.ts freshSave and migrateSave). Unknown fields
// kept, idempotent; a broken find is dropped; a later version is kept as it is.
export function ensureCharnelCenser(save){
  if(!save||typeof save!=='object')return null;
  const raw=nunPlain(save.charnelCenser)?save.charnelCenser:{};
  if(Number.isInteger(raw.v)&&raw.v>1){save.charnelCenser=raw;return raw;}
  save.charnelCenser={...raw,v:1,unlocked:raw.unlocked===true,forged:Math.max(0,Math.min(1e6,Math.floor(Number(raw.forged)||0))),find:nunchakuFindRecord(raw.find)};
  return save.charnelCenser;
}
// Two Infinities (twin-arms.ts, Tim 2026-12-29): save.twinArms = { v: 1, owned, weapon } (additive at schema 14; types.ts freshSave
// and migrateSave). `owned`: the Infinite Trio's reward, granted once (game.ts infiniteTrioComplete); `weapon`: the second weapon, a
// primary kept out of the pack (as save.presetGear holds a preset's), or null. Unknown fields kept, idempotent; a later version kept as
// it is; a weapon that is not a primary item is dropped. Here (as ensureNunchaku) so types.ts needs nothing of the runtime.
export function ensureTwinArms(save){
  if(!save||typeof save!=='object')return null;
  const raw=nunPlain(save.twinArms)?save.twinArms:{};
  if(Number.isInteger(raw.v)&&raw.v>1){save.twinArms=raw;return raw;}
  const w=nunPlain(raw.weapon)&&raw.weapon.slot==='primary'?normalizeItemUpgrade(raw.weapon):null;
  save.twinArms={...raw,v:1,owned:raw.owned===true,weapon:w};
  return save.twinArms;
}
// The Architect's Compass (architects-compass.ts, Tim 2026-12-12): identity and its durable find/forge record only (as the Greatbow's).
export const COMPASS_NAME="Architect's Compass";
export const COMPASS_ITEM=Object.freeze({name:COMPASS_NAME,key:'primary-architects-compass',property:'stone'});
export const isArchitectsCompass=(item)=>!!item&&(item.id===COMPASS_ITEM.key||item.name===COMPASS_ITEM.name||String(item.id||'').startsWith(`${COMPASS_ITEM.key}-`));
// save.architectsCompass = { v: 1, unlocked, forged, find } (additive at schema 14; types.ts freshSave and migrateSave). Unknown fields
// kept, idempotent; a broken find is dropped; a later version is kept as it is.
export function ensureArchitectsCompass(save){
  if(!save||typeof save!=='object')return null;
  const raw=nunPlain(save.architectsCompass)?save.architectsCompass:{};
  if(Number.isInteger(raw.v)&&raw.v>1){save.architectsCompass=raw;return raw;}
  save.architectsCompass={...raw,v:1,unlocked:raw.unlocked===true,forged:Math.max(0,Math.min(1e6,Math.floor(Number(raw.forged)||0))),find:nunchakuFindRecord(raw.find)};
  return save.architectsCompass;
}
// save.greatbow = { v: 1, unlocked, forged, find } (additive at schema 14; types.ts freshSave and migrateSave). Unknown fields kept,
// idempotent; a broken find is dropped; a later version is kept as it is.
export function ensureGreatbow(save){
  if(!save||typeof save!=='object')return null;
  const raw=nunPlain(save.greatbow)?save.greatbow:{};
  if(Number.isInteger(raw.v)&&raw.v>1){save.greatbow=raw;return raw;}
  save.greatbow={...raw,v:1,unlocked:raw.unlocked===true,forged:Math.max(0,Math.min(1e6,Math.floor(Number(raw.forged)||0))),find:nunchakuFindRecord(raw.find)};
  return save.greatbow;
}
// Moonbeam (moonbeam.ts, 2026-12-08): identity and durable meter state live here so item/profile readers and types.ts do not
// import its combat runtime. Prototype-only: no loot stream, find or forge admission is added here.
export const MOONBEAM_ITEM=Object.freeze({name:'Moon Phase',key:'primary-moonbeam',property:'lunar'});
const MOONBEAM_LEGACY_NAME='Moonbeam';
export const isMoonbeam=(item)=>!!item&&(item.id===MOONBEAM_ITEM.key||item.name===MOONBEAM_ITEM.name||item.name===MOONBEAM_LEGACY_NAME||String(item.id||'').startsWith(`${MOONBEAM_ITEM.key}-`));
// save.moonbeam = { v: 1, gauge, uses, daggers } (additive at schema 14). Version 1 fields are bounded while unknown fields are
// retained. A later version is opaque: an older runtime must not reinterpret or destructively rewrite it.
export function ensureMoonbeam(save){
  if(!save||typeof save!=='object')return null;
  const raw=nunPlain(save.moonbeam)?save.moonbeam:{};
  if(Number.isInteger(raw.v)&&raw.v>1){save.moonbeam=raw;return raw;}
  const gauge=Number(raw.gauge),uses=Number(raw.uses),daggers=Number(raw.daggers);
  const find=nunchakuFindRecord(raw.find),forged=Number(raw.forged);
  save.moonbeam={...raw,v:1,gauge:Math.max(0,Math.min(100,Number.isFinite(gauge)?gauge:0)),uses:Math.max(0,Math.min(10,Number.isFinite(uses)?Math.floor(uses):0)),daggers:Math.max(0,Math.min(2,Number.isFinite(daggers)?Math.floor(daggers):0)),unlocked:raw.unlocked===true,forged:Math.max(0,Math.min(1e6,Number.isFinite(forged)?Math.floor(forged):0)),find};
  return save.moonbeam;
}
// The Moon Phase gift (Tim, 2026-12-09: "give everyone in the game a free Moon Phase"): every journey is handed one ordinary,
// un-awakened Moon Phase once (moonbeam-find.ts giftMoonPhase, run only by the production start in main.ts). The one-time
// record is save.moonPhaseGift (additive at schema 14): 0 until settled, then 'given' (the gift went into the pack) or 'owned'
// (the journey already held a Moon Phase, so nothing was added). Any other truthy value (a later build's) counts as settled
// and is kept as it is, so the gift is never repeated; only a missing or falsy record reads as 0.
export const MOONBEAM_GIFT=Object.freeze({flag:'moonPhaseGift',id:`${MOONBEAM_ITEM.key}-gift`,journal:'moonbeam-gift',title:'Moon Phase',message:'A gift: Moon Phase has been added to your pack.'});
// The cinder iron gift (Tim, 2026-12-11: "just give everybody 60,000 free cinder iron"): every production journey is handed
// CINDER_GIFT.amount cinder iron once (giftCinderIron, run only by the production start in main.ts through Game.giftCinderIron).
// The one-time record is save.cinderIronGift (additive at schema 14): 0 until given, then 'given'; any truthy value counts as
// settled, so it is never repeated.
export const CINDER_GIFT=Object.freeze({flag:'cinderIronGift',amount:60000,journal:'cinder-iron-gift',title:'Cinder iron',message:'A gift: 60,000 cinder iron has been added to your materials.'});
export function giftCinderIron(save){if(!save||typeof save!=='object'||save[CINDER_GIFT.flag])return null;const m=save.materials&&typeof save.materials==='object'?save.materials:(save.materials={});m.cinderIron=Math.max(0,Math.floor(Number(m.cinderIron)||0))+CINDER_GIFT.amount;save[CINDER_GIFT.flag]='given';return{given:true,amount:CINDER_GIFT.amount,message:CINDER_GIFT.message}}
export function ensureCinderIronGift(save){if(!save||typeof save!=='object')return 0;const v=save[CINDER_GIFT.flag];return(save[CINDER_GIFT.flag]=v?v:0)}
export function ensureMoonPhaseGift(save){if(!save||typeof save!=='object')return 0;const v=save[MOONBEAM_GIFT.flag];return(save[MOONBEAM_GIFT.flag]=v?v:0)}
export const ITEM_TABLE={primary:[['Cinder Pike','reach'],['Verge Cleaver','impact']],secondary:[['Lumen Spindle','focus'],['Needle Caster','quick'],['Rift Bombard','blast']],armor:[['Kiln Mantle','guard'],['Glassweave Coat','stamina']],charm:[['Quiet Compass','discovery']]};
export const ITEM_TIERS=['common','rare','epic','relic'];
// `share` (tool balance pass, Tim 2026-12-04: the low performers to the middle of the field): a simple shot's multiple of
// (damage + tool bonus), 1 when absent (tool-shots.ts fireSimpleShot, game.ts gearReadout). A multiple rather than more `damage`,
// so the tool keeps its place as the stat bonus grows. Spark Coil 1.6 (84 a second at level 15, Focus 10, the field's
// lowest), Needle Caster 1.3 (106). Their upgraded forms (Carbine, Blunderbuss) are rows of their own and unchanged by it.
export const RANGED_WEAPONS={'spark-coil':{name:'Spark Coil',damage:8,share:1.6,speed:12,lifetime:1.6,damageType:'magic',path:'straight'},'secondary-lumen-spindle':{name:'Lumen Spindle',damage:11,speed:10,lifetime:TOOL_RANGE['lumen-spindle'].range/10,turnAfter:TOOL_RANGE['lumen-spindle'].range/10,legs:true,damageType:'magic',path:'boomerang'}/* 2026-11-14 (tool-forms.ts TOOL_RANGE): `lifetime` is one leg (was 1.8 s with a turn at .8 s); game.ts fireSecondary flies it in legs */,'secondary-needle-caster':{name:'Needle Caster',damage:10,share:1.3,speed:15,lifetime:1.25,damageType:'physical',path:'straight'},'secondary-hammerfall':{name:'Hammerfall',damage:12,speed:0,lifetime:0,damageType:'physical',path:'hammer',brawlerTool:'hammerfall'},'secondary-great-sweep':{name:'Great Sweep',damage:10,speed:0,lifetime:0,damageType:'physical',path:'sweep',brawlerTool:'great-sweep'},[NUNCHAKU_ITEM.key]:{name:NUNCHAKU_ITEM.name,damage:10,speed:0,lifetime:0,damageType:'physical',path:'slash',brawlerTool:'nunchaku',nunchaku:true}/* the Nunchaku (tool-nunchaku.ts): its press goes through game.ts brawlerTool to nunchakuPress */,[CLAMP_ITEM.key]:{name:CLAMP_ITEM.name,damage:10,speed:0,lifetime:0,damageType:'magic',path:'mind',brawlerTool:'skull-clamp',skullClamp:true}/* the Skull Clamp (skull-clamp.ts): its press goes through game.ts brawlerTool to clampPress */,'secondary-rift-bombard':{name:'Rift Bombard',damage:16,speed:8,lifetime:TOOL_RANGE['rift-bombard'].range/8/* 2026-11-14 (tool-forms.ts TOOL_RANGE; was 1.4 s, 11.2 tiles): it lands and bursts at its range */,radius:2.15,damageType:'physical'/* release 533 (Tim: "a goblin bazooka"): physical, so Might */,path:'grenade'},
 'secondary-blunderbuss':{name:'Blunderbuss',damage:8,speed:14,lifetime:.85,damageType:'physical',path:'straight',pellets:3,spread:.26},
 'secondary-aether-orrery':{name:'Aether Orrery',damage:10,speed:10,lifetime:.8,damageType:'magic',path:'straight',orrery:true}/* tool-forms.ts ORRERY: a magic tool (spell power); its numbers live in ORRERY */,
 'secondary-plague-mines':{name:PLAGUE_MINES.name,damage:PLAGUE_MINES.damage,speed:0,lifetime:0,cooldown:PLAGUE_MINES.cooldown,damageType:'physical',path:'mine',plagueMines:true}/* Plague Mines (plague-mines.ts): laid, never fired; a physical Finesse tool */,
 'secondary-storm-winder':{name:STORM_WINDER.name,damage:STORM_WINDER.damage,speed:0,lifetime:0,cooldown:STORM_WINDER.tap.cooldown,damageType:'magic',path:'portal',stormWinder:true}/* the Storm Winder (storm-winder.ts): portals, never fired; a Might + Focus tool */,
 'secondary-zipcaster':{name:ZIPCASTER.name,damage:ZIPCASTER.damage,speed:0,lifetime:0,cooldown:ZIPCASTER.cooldown,damageType:'physical',path:'rocket',zipcaster:true}/* the Zipcaster (zipcaster.ts): homing rockets from its own pool; Might and Finesse */,
 'secondary-cloudfront':{name:CLOUDFRONT.name,damage:CLOUDFRONT.damage,speed:0,lifetime:0,cooldown:CLOUDFRONT.split.cooldown,damageType:'magic',path:'cloud',cloudfront:true}/* the Cloudfront (cloudfront.ts): storm clouds that strike on their own; never fired; a magic tool (Focus) */,
 [INJECTOR_ITEM.key]:{name:INJECTOR_ITEM.name,damage:INJECTOR_ITEM.damage,share:INJECTOR_ITEM.share,speed:INJECTOR_ITEM.speed,lifetime:INJECTOR_ITEM.range/INJECTOR_ITEM.speed,damageType:'physical',path:'straight',injector:true}/* the Injector (trephining-blade.ts): an ordinary shot tool (tool-shots.ts fireSimpleShot); every second shot an ampoule (injectorShot); Vigor + lesser Might */,
 'secondary-carbine':{name:'Carbine',damage:CARBINE.base,speed:CARBINE.speed,lifetime:CARBINE.range/CARBINE.speed,cooldown:CARBINE.cadence,damageType:'magic',path:'straight',carbine:true}/* the profile of a Spark Coil at +CARBINE_RANK (tool-forms.ts CARBINE: a stamina tool, Finesse; its numbers live there) */};
// Release 533 (Tim: "the needle caster... after +6 it gets upgraded to a blunderbuss... 3 shots at once"): a Needle Caster
// reaching +BLUNDERBUSS_RANK becomes a Blunderbuss (normalizeItemUpgrade renames it; rangedWeapon gives the three-pellet cone).
export const BLUNDERBUSS_RANK=6;
// 2026-11-12 (Tim: "spark coil can start dropping... similar to the blunderbuss... when you upgrade it past six, it turns into
// the carbine"): a Spark Coil reaching +CARBINE_RANK becomes the Carbine, exactly as the Needle Caster becomes the Blunderbuss
// (the same rank and test; normalizeItemUpgrade renames it, rangedWeapon gives the beam carbine). It keeps its id (`spark-coil`
// for the starter), as the Blunderbuss keeps `secondary-needle-caster`, so saves need nothing.
export const CARBINE_RANK=BLUNDERBUSS_RANK;
// A Spark Coil: the starter's id, or a dropped one (generateItem's `secondary-<n>` id); other ids stay unknown, as before.
const sparkCoilItem=(item)=>item.id==='spark-coil'||item.name==='Spark Coil'&&/^secondary-\d+$/.test(String(item.id));
const sparkCoilRanked=(item)=>sparkCoilItem(item)&&(Number(item.upgradeRank)||0)>=CARBINE_RANK;
// `share` (the Salvage Blade, Tim 2026-11-25: Focus weapons get the Quandrix Staff's boost): each cut's multiplier. At the same
// weapon bonus the blade dealt about .77 of the Verge Cleaver's damage per second (his save, world beasts at ring 200); at 1.2,
// about .92. A profile without it cuts at 1.
export const PRIMARY_PROFILES={'primary-iron-fists':{shape:'cone',range:1.3,arc:90,damage:10,fist:true},'salvage-blade':{shape:'cone',range:1.7,arc:100,damage:7,share:1.2},'primary-cinder-pike':{shape:'thrust',range:2.45,arc:32,damage:8},'primary-verge-cleaver':{shape:'arc',range:1.75,arc:180,damage:9},'primary-fourfold-daggers':{shape:'daggers',range:1.6,arc:20,damage:8},'primary-quandrix-staff':{shape:'staff',range:4.84,arc:20,damage:8,staff:true},[DRIVERS_WHIP.key]:{...DRIVERS_WHIP.profile}/* the Driver's Whip (drivers-whip.ts DRIVERS_WHIP.profile) */,[SKY_HAMMER.key]:{...SKY_HAMMER.profile}/* the Sky Crash (sky-hammer.ts SKY_HAMMER.profile) */,[SENTINEL_RIG.key]:{...SENTINEL_RIG.profile}/* the Sentinel Rig (sentinel-rig.ts SENTINEL_RIG.profile) */,[ASCETIC.key]:{...ASCETIC.profile}/* the Ascetic's Headdress (ascetic-headdress.ts ASCETIC.profile): no basic attack */,[ATLAS.key]:{...ATLAS.profile}/* the Atlas Stone (atlas-stone.ts ATLAS.profile): range is the roll's reach */,[BENDERS_GOURD_ITEM.key]:{shape:'gourd',range:3,arc:60,damage:8}/* the Bender's Gourd (benders-gourd.ts): water fists, its own press */,[MOONBEAM_ITEM.key]:{shape:'moonbeam',range:1.7,arc:100,damage:7}/* Moonbeam: prototype base profile; special actions live in moonbeam.ts */,[GREATBOW_ITEM.key]:{shape:'greatbow',range:10,arc:40,damage:8}/* the Greatbow (greatbow.ts): its own press; range is the auto target's */,[COMPASS_ITEM.key]:{shape:'compass',range:8,arc:50,damage:8}/* the Architect's Compass (architects-compass.ts): its own press; range is the auto target's */,[TREPHINING_ITEM.key]:{...TREPHINING_ITEM.profile}/* the Trephining Blade (trephining-blade.ts): a weighted three-step swing */,[RAMPART_ITEM.key]:{...RAMPART_ITEM.profile}/* the Rampart Staff (rampart-staff.ts): spin, twist, slam (melee-swing.ts) */,[CENSER_ITEM.key]:{...CENSER_ITEM.profile}/* the Charnel Censer (charnel-censer.ts): whirl, backwhirl, drop (melee-swing.ts) */};
// The Fourfold Daggers (Tim, 2026-11-12): a pair of daggers, one in each hand; every press makes two quick cuts ("//"), each a
// narrow cone angled across the facing from its own hand, so the two cross just ahead like an X. A foe close in front is in
// both cuts, one off at an angle in one, one straight ahead but further out in the gap between them: a skill weapon, good on
// bosses and poor at crowds. The display `name` lives only here (rename here). game.ts daggerCutHits reads the geometry:
// each cut leaves from a hand `offset` tiles beside the Wayfarer, its axis turned `angle`° across the facing, reaching the
// profile's range with half-width `half`°; a foe within `inner` tiles and ahead is in both. Each cut lands `share` of a full
// hit (the profile's damage plus the weapon bonus), so two on one foe come to about one normal hit; each staggers a little
// (`stun`, `recoil`; the stagger governor still applies). Obtained as the level-`milestone.level` milestone gear and, from a
// separate seeded stream, as `loot.share` of the generated weapons that are not Iron Fists or a Salvage Blade.
// 2026-11-14: a press is now one weighted cut from one hand (melee-swing.ts PRIMARY_SWINGS['fourfold-daggers']: right, left,
// then both crossing in an X); `stun` and `recoil` still apply to each cut. `cuts`, `gapMs`, `angle`, `offset`, `half`, `inner`
// and `share` now shape only the Echo glyph's replay (daggerCutHits). `closeView.model`: a dagger drawn in each hand.
export const FOURFOLD_DAGGERS={name:'Fourfold Daggers',key:'primary-fourfold-daggers',property:'paired',cuts:2,gapMs:80,angle:25,offset:.3,half:10,inner:.55,share:.55,stun:{ordinary:.12,boss:.06},recoil:.1,loot:{share:.2},milestone:{level:12,power:10},closeView:{model:'fourfold-daggers'}};
export const isFourfoldDaggers=(item)=>!!item&&(item.id===FOURFOLD_DAGGERS.key||item.name===FOURFOLD_DAGGERS.name);
// The Quandrix Staff (Tim, 2026-11-13): a magic primary that casts slow spectral hands (quandrix-staff.ts holds its rules and
// numbers). The item's identity lives here, as the daggers' does: a level-16 milestone, and `loot.share` of the generated
// weapons the earlier streams left as ITEM_TABLE primaries, on its own seeded stream (`loot.stream`), so no other roll moves.
export const QUANDRIX_STAFF={name:'Quandrix Staff',key:'primary-quandrix-staff',property:'arcane',loot:{share:.2,stream:'quandrix-staff-loot:v1'},milestone:{level:16,power:14}};
export const isQuandrixStaff=(item)=>!!item&&(item.id===QUANDRIX_STAFF.key||item.name===QUANDRIX_STAFF.name);
// Which stat each weapon and tool scales with (Tim, 2026-11-12, final). `might` is Might, `magic` is Focus and `stamina` is
// Finesse, the stat that grows maximum stamina (SCALING_STATS). The stat's ranks enter the bonus of the channel the blow
// travels by, at that channel's strength (SCALING_STRENGTH): a physical blow takes the melee bonus (2 a rank, as Might always
// gave), a magic shot the magic bonus (1 a rank, as Focus always gave). The damage type never changes with the stat: the
// Salvage Blade stays a physical blade that grows with Focus. game.ts scaledBonus routes every weapon and tool through these.
export const SCALING_STATS={might:'Might',magic:'Focus',stamina:'Finesse'};
export const SCALING_STRENGTH={melee:2,magic:1};
export const WEAPON_SCALING={'iron-fists':'might','verge-cleaver':'might','cinder-pike':'stamina','fourfold-daggers':'stamina','salvage-blade':'magic','quandrix-staff':'magic','drivers-whip':'stamina'/* the Driver's Whip (2026-11-29) */,'sky-hammer':'might+magic'/* the Sky Crash (2026-11-30): SCALING_BLENDS */,'sentinel-rig':'might+stamina'/* the Sentinel Rig (2026-11-30): SCALING_BLENDS */,'ascetic-headdress':'none'/* the Ascetic's Headdress (2026-11-30): no stat; its +5% is flat and the Wave follows her damage rate */,'atlas-stone':'might'/* the Atlas Stone (2026-12-03): a Might weapon */,'benders-gourd':'magic'/* the Bender's Gourd (2026-12-08): Focus, as the Quandrix Staff */,'moonbeam':'moonbeam'/* Focus dominant, with lesser Might and Finesse */,'greatbow':'might+stamina'/* the Greatbow (2026-12-09): Might + Finesse, SCALING_BLENDS */,'architects-compass':'magic+stamina'/* the Architect's Compass (2026-12-12): Focus + Finesse, SCALING_BLENDS */,'trephining-blade':'vigor+might'/* the Trephining Blade (2026-12-17): Vigor leads (Tim: "you're not fighting with Might, you're fighting with blood"), lesser Might; SCALING_BLENDS */,'rampart-staff':'resolve+focus'/* the Rampart Staff (2026-12-18): Resolve leads, with a decent share of Focus; SCALING_BLENDS */,'charnel-censer':'magic+vigor'/* the Charnel Censer (2026-12-30): Focus leads, Vigor at a half; SCALING_BLENDS */};
export const TOOL_SCALING={'aether-orrery':'magic','lumen-spindle':'magic','spark-coil':'magic','needle-caster':'stamina','blunderbuss':'stamina','carbine':'stamina'/* 2026-11-12: the Spark Coil at +CARBINE_RANK (tool-forms.ts CARBINE) */,'plague-mines':'stamina'/* Plague Mines (2026-11-29) */,'great-sweep':'might','rift-bombard':'might','hammerfall':'might','nunchaku':'might'/* the Nunchaku (2026-12-07) */,'skull-clamp':'resolve+focus'/* the Skull Clamp (2026-12-19): the Rampart Staff's blend */,'storm-winder':'might+magic'/* the Storm Winder (2026-11-30): SCALING_BLENDS */,'zipcaster':'might+stamina'/* the Zipcaster (2026-11-30): SCALING_BLENDS */,'cloudfront':'magic'/* the Cloudfront (2026-12-04): Focus, as every magic tool */,'injector':'vigor+might'/* the Injector (2026-12-17): the Trephining Blade's companion, Vigor + lesser Might */};
export const SCALING_LABELS={might:'Might',magic:'Focus',stamina:'Finesse (stamina)','might+magic':'Might + Focus','might+stamina':'Might + Finesse','magic+stamina':'Focus + Finesse',moonbeam:'Focus + lesser Might + Finesse','vigor+might':'Vigor + lesser Might','resolve+focus':'Resolve + Focus','magic+vigor':'Focus + Vigor',none:'no stat (it follows your own damage)'};
// Two-stat scaling (2026-11-30, the Sky Crash and the Storm Winder): a WEAPON_SCALING / TOOL_SCALING value that is a key here
// reads a blend of stats in place of one: each stat's invested ranks (above the starting rank of 1) count at its weight, on top of
// the one starting rank. At weight 1 each, every point put in either stat counts as a point in a one-stat weapon's own stat, so a
// build split between the two reads what a one-stat build reads on its own stat at the same points (and a build in one of them
// alone reads that). game.ts scaledBonus and spellPower read it (scalingRanks); scaledGearNames lists the gear under each of its
// stats. Add a blend as a row here, nothing else.
// 'might+stamina' (2026-11-30): the Sentinel Rig and the Zipcaster, Might and Finesse together.
export const SCALING_BLENDS=Object.freeze({'might+magic':Object.freeze({might:1,magic:1}),'might+stamina':Object.freeze({might:1,stamina:1}),'magic+stamina':Object.freeze({magic:1,stamina:1}),moonbeam:Object.freeze({magic:1,might:.25,stamina:.25}),'vigor+might':Object.freeze({vigor:1,might:.25}),'resolve+focus':Object.freeze({resolve:1,magic:.5}),'magic+vigor':Object.freeze({magic:1,vigor:.5})});
// Vigor is a stat a blend may read (not a one-stat scaling: SCALING_STATS stays Might, Focus and Finesse). 'vigor+might' (the
// Trephining Blade and its Injector, Tim 2026-12-17): every invested Vigor rank counts whole, as Might's does for a Might weapon, and
// Might at a quarter. It reads stat RANKS, never maximum health, so health multipliers (armour, glyphs, resonances, boons) grow her
// pool without growing the blade's damage; no cap is needed.
// 'resolve+focus' (the Rampart Staff, Tim 2026-12-18: "mostly Resolve with a decent share of Focus"): every invested Resolve rank counts
// whole, Focus at a half. Its mastery is Tenet Mastery (game.ts tenetMastery: Might Mastery's curve on Resolve ranks).
// 'magic+vigor' (the Charnel Censer, Tim 2026-12-30): every invested Focus rank counts whole, Vigor at a half; no mastery of Might.
const BLEND_STAT_NAMES=Object.freeze({vigor:'Vigor',resolve:'Resolve'});
// The share of Might Mastery's strength (brawler-spells.ts mightMastery) a blend that reads Might takes (game.ts scalingMight; a
// blend not listed takes none, as 'might+magic' always has). 'might+stamina': half, since half its points may be Finesse.
export const BLEND_MASTERY=Object.freeze({'might+stamina':.5,'vigor+might':.25});
export const scalingStats=(scaling)=>SCALING_BLENDS[scaling]?Object.keys(SCALING_BLENDS[scaling]):SCALING_STATS[scaling]?[scaling]:[];
// The ranks a scaling reads (`rank(save, statName)` the save's rank of a stat name), or null when it names no stat. No allocation.
export function scalingRanks(scaling,rank,save){const b=SCALING_BLENDS[scaling];if(b){let n=1;for(const k in b)n+=b[k]*(rank(save,SCALING_STATS[k]||BLEND_STAT_NAMES[k])-1);return eightMindsRanks(n,rank,save)}return SCALING_STATS[scaling]?eightMindsRanks(rank(save,SCALING_STATS[scaling]),rank,save):null}
// Eight Minds, the Aeromantle's Echo (Tim, 2026-12-18: hybrid builds; great-octopus.ts EIGHT_MINDS): while it is set, every weapon, tool and
// skill that reads a stat also reads her HIGHEST of Might, Focus and Finesse at `share` of its per-rank value, when that beats the
// piece's own: the larger of the two, never their sum. Capped at what the piece's own stat would read with every point she has put into
// the three there (`cap`), so it rescues a hybrid and never outgrows a pure build. A piece that reads no stat is untouched. No allocation.
export function eightMindsRanks(own,rank,save){const eq=save?.echoes?.equipped;if(!Array.isArray(eq)||!eq.includes(EIGHT_MINDS.id))return own;const m=rank(save,'Might'),f=rank(save,'Focus'),n=rank(save,'Finesse'),hi=Math.max(m,f,n),best=1+EIGHT_MINDS.share*(hi-1),cap=1+(m-1)+(f-1)+(n-1);return Math.max(own,Math.min(best,cap))}
export const SPELLS={'cinder-dart':{id:'cinder-dart',name:'Cinder Dart',cooldown:2.5,lifetime:.8,radius:1.25,pulse:.4,damage:7,maxRange:6},'ember-ring':{id:'ember-ring',name:'Ember Ring',cooldown:6,lifetime:3,radius:2.35,pulse:.75,damage:5,maxRange:4.5},'grave-sun':{id:'grave-sun',name:'Grave Sun',cooldown:12,lifetime:4,radius:3.15,pulse:1,damage:11,maxRange:3.5},
 // Release 365: three spells from Infinite III (late-spells.ts). The Shadow Clone is not a field: `lifetime` is how long it lasts.
 'shadow-clone':{id:'shadow-clone',name:'Shadow Clone',cooldown:16,lifetime:12,radius:0,pulse:99,damage:0,maxRange:5,unlockTier:13,text:'Cast a shadow beside you that copies your swings and shots at half damage. Hold the button to send it farther, up to 5 tiles; cast again to step into it.'},
 'gravity-well':{id:'gravity-well',name:'Gravity Well',cooldown:14,lifetime:3.5,radius:3,pulse:.55/* .7 before the spell boosts (Tim, 2026-12-05) */,damage:6,maxRange:5,unlockTier:13,text:'A vortex that drags foes toward its eye while it pulses.'},
 'stillpoint':{id:'stillpoint',name:'Stillpoint',cooldown:18,lifetime:5,radius:2.8,pulse:.6/* 1 before the spell boosts (Tim, 2026-12-05) */,damage:4,maxRange:4,unlockTier:13,text:'A pocket of held time: foes inside move at 40% speed, and hostile shots that enter it stop and fall apart.'},
 'aegis':{id:'aegis',name:'Aegis',cooldown:9,lifetime:1,radius:0,pulse:99,damage:0,maxRange:0,unlockTier:13,brawler:true,text:'A shield of light for one second: every blow is turned aside (falls are not blows).'},
 'shadow-boxing':{id:'shadow-boxing',name:'Shadow Boxing',cooldown:16,lifetime:8,radius:0,pulse:99,damage:0,maxRange:4,unlockTier:13,brawler:true,text:'For 8 s your swings carry you to your foe; they deal 10% more and heal 6% of what they deal, and you take 15% less damage.'},
 'fire-burst':{id:'fire-burst',name:'Fire Burst',cooldown:5,lifetime:.3,radius:1.1,pulse:99,damage:9,maxRange:6,text:'Throws a fan of five cinder shells a short way toward your target; each bursts into flame where it lands, or on the first foe it meets.'}, // release 547 (game.ts castFireBurst; tool-forms.ts FIRE_BURST)
 // Imbue Weapon (Tim, 2026-11-04; brawler-spells.ts IMBUE): a timed buff, cast like Shadow Boxing; the added magic damage per melee hit comes from Focus alone (every melee weapon's own attacks since 2026-12-30).
 'imbue-weapon':{id:'imbue-weapon',name:'Imbue Weapon',cooldown:14,lifetime:20,radius:0,pulse:99,damage:0,maxRange:0,unlockTier:13,brawler:true,imbue:true,text:'For 20 s your weapon carries magic: every hit of a melee weapon (its swings, arts, charge releases, awakened moves and the shots it makes, the Iron Fists, Hammerfall, the Great Sweep and your Shadow Clone\'s swings) adds magic damage drawn from your Focus alone, a lesser hit or an Echo a share of it. Not the Greatbow\'s arrows, tool shots, spells or Pact strikes. With no Focus put in, it adds nothing.'},
 // Essence Walk (Tim, 2026-11-05; brawler-spells.ts ESSENCE_WALK): a timed window, cast like Shadow Boxing; recovering spells cast for stamina.
 'essence-walk':{id:'essence-walk',name:'Essence Walk',cooldown:20,lifetime:8,radius:0,pulse:99,damage:0,maxRange:0,unlockTier:13,brawler:true,essence:true,text:'For 8 s your spells need not wait: a spell still recovering casts anyway for stamina, more the longer its cooldown, and strikes 25% harder; its cooldown carries on as it was. A ready spell casts as usual. Aegis costs 40; spend your stamina down with it and it is locked for its whole cooldown.'},
 // Heavenly Pact (Tim, 2026-12-24; brawler-spells.ts HEAVENLY_PACT): Essence Walk's melee mirror, cast like it; every weapon swing costs stamina and strikes harder.
 'heavenly-pact':{id:'heavenly-pact',name:'Heavenly Pact',cooldown:20,lifetime:8,radius:0,pulse:99,damage:0,maxRange:0,unlockTier:13,brawler:true,pact:true,text:'For 8 s every swing of your weapon costs stamina (5% of your maximum with a light weapon, 8% with most, 13% with a heavy one), and its first blow on a foe carries a strike of 1.3 to 1.5 ordinary hits for every point it paid, whatever the weapon deals: heavy weapons strike far harder, light ones more often. Without the stamina for a swing you cannot swing: dodge out, breathe, go back in. The Nunchaku counts too, whatever weapon it is beside: each press pays 5% and its slash carries 1.5 of its slashes a point, 3.5 woven with the Iron Fists. Other tools, spells and dodges are untouched.'},
 // Forestroke (Tim, 2026-12-26; brawler-spells.ts FORESTROKE, spell-cast.ts castForestroke): stamina in place of the arming swings.
 'forestroke':{id:'forestroke',name:'Forestroke',cooldown:8,lifetime:0,radius:0,pulse:99,damage:0,maxRange:0,unlockTier:13,primer:true,text:'Releases at once every move in your hands that swings arm, as if you had made the swings: your weapon\'s art or charge ladder (Transpose lays its seal, adding its time to a seal still standing up to 6 s; Mage Master its small band and then a black mage for a Mage meter pip, as a full charge summons; Lava Slash and the rest their armed release; the Herald\'s volley is armed full instead, four spears a row (two of them planting), to let go standing or carry with a dash; not the held Cyclone Heel or Broil), then your awakened move (Fissure, Spell runes and the rest, aimed as a swing aims), then your weapon\'s own count (Keynote, Heartstring, Tide Crash, Grinding Tiles); with the Moon Phase in its rapier form it adds half the Moon Phase gauge, a move paid as three swings (two casts fill it; the great form has no gauge to fill). It costs 2.5% of your maximum stamina for every swing those moves still needed (at least 4); a move that cannot go now is skipped and not paid for, and with none it is not cast. While Essence Walk or Heavenly Pact is open it casts even while recovering, for double the stamina, and its cooldown carries on as it was. The Headdress\'s gauge and Titan\'s Hunger are banks: it leaves them alone.'},
 'orbit-volley':{id:'orbit-volley',name:'Orbit Volley',cooldown:9,lifetime:.3,radius:1.1,pulse:99,damage:14,maxRange:7,unlockTier:13,text:'Press to gather orbs round you; press again to launch them as one ball at your target, stronger the longer they gathered. Launch while they glow gold for a perfect volley (350%) that leaves a vortex. Left alone, they go by themselves.'},
 // The Cripple kit's two spells (Tim, 2026-11-29; cripple-spells.ts): Finesse spells (`scaling` names the stat game.ts spellPower reads)
 // that cost stamina (`stamina`, shown on the slot). Their numbers live in CRIPPLE_VORTEX and KNEECAPPER.
 'cripple-vortex':{id:'cripple-vortex',name:CRIPPLE_VORTEX.name,cooldown:CRIPPLE_VORTEX.cooldown,lifetime:CRIPPLE_VORTEX.duration,radius:CRIPPLE_VORTEX.radius,pulse:99,damage:CRIPPLE_VORTEX.damage,maxRange:0,unlockTier:13,scaling:'stamina',stamina:CRIPPLE_VORTEX.stamina,vortex:true,text:CRIPPLE_VORTEX.text},
 'kneecapper':{id:'kneecapper',name:KNEECAPPER.name,cooldown:KNEECAPPER.cooldown,lifetime:KNEECAPPER.blastLife,radius:KNEECAPPER.radius,pulse:99,damage:KNEECAPPER.damage,maxRange:KNEECAPPER.reach,unlockTier:13,scaling:'stamina',stamina:KNEECAPPER.stamina,kneecap:true,text:KNEECAPPER.text}};
// Release 365: whether a spell is open to the Wayfarer (the Infinite III spells need that band of the Aperture).
// Progression Phase 2: a spell the journey keeps for good (save.progression.kept, journey-start.ts: Exploration's Aegis from the
// start, or one kept across a mode switch) is open whatever the band.
// Progression Phase 3: spellOpenClassic is today's rule (Classic, and what a switch to Exploration keeps); spellOpen adds
// Exploration's level gates (journey-start.ts EXPLORATION.gates: Ember Ring, Fire Burst and Grave Sun by level).
export function spellOpenClassic(save,id){const sp=SPELLS[id];return !!sp&&(!sp.unlockTier||APERTURE_BANDS.indexOf(apertureBand(save?.perception?.aperture||0))>=sp.unlockTier||(Array.isArray(save?.progression?.kept)&&save.progression.kept.includes(`spell:${id}`)))}
export function spellOpen(save,id){return spellOpenClassic(save,id)&&explorationGateOpen(save,`spell:${id}`)&&!storyWithheld(save,`spell:${id}`)}
// Whether Exploration's gate on ability row `id` (EXPLORATION.gates) lets it through: always outside Exploration, and always for
// an id the journey keeps (save.progression.kept); else the Wayfarer's level or the Aperture band must reach the gate.
export function explorationGateOpen(save,id){const g=EXPLORATION.gates[id];if(!g||!exploring(save))return true;if(Array.isArray(save?.progression?.kept)&&save.progression.kept.includes(id))return true;if(g.level!=null&&(Math.floor(Number(save?.level))||1)<g.level)return false;if(g.tier!=null&&APERTURE_BANDS.indexOf(apertureBand(save?.perception?.aperture||0))<g.tier)return false;return true}
export const UPGRADE_CAPS={common:3,rare:4,epic:5,relic:6};
// Release 395: a masterworked item (the town smith) goes one rank past its tier's cap.
// Release 457 (Tim: "after Infinite 4, after you've played the second gate, you should be able to upgrade your weapons to
// +10... +10 is the max upgrade"): from Aperture tier LATE_UPGRADE.tier (Infinite IV) with LATE_UPGRADE.gates Gates opened (release 704)
// (the second Gate passed), every tier's cap rises by LATE_UPGRADE.ranks: a relic to +9, a masterwork relic to +10.
export const LATE_UPGRADE={ranks:3,tier:14,gates:2}; // gates: Gates opened (far-array.ts: the Gate at tier g climbs after g more Listener kills)
export function lateUpgradeOpen(save){const a=Math.max(0,Number(save?.perception?.aperture)||0),tier=APERTURE_BANDS.slice(1).filter(b=>a>=b.threshold).length;return tier>=LATE_UPGRADE.tier&&Math.max(0,(Number(save?.farArray?.gate)||1)-1)>=LATE_UPGRADE.gates}
export const itemCap=(item,save=null)=>(UPGRADE_CAPS[itemTier(item)]||3)+(item?.masterwork===true?1:0)+(save&&lateUpgradeOpen(save)?LATE_UPGRADE.ranks:0);
// Refinement (Tim, 2026-11-18: "If you get past 1000, you can unlock the secondary upgrade feature, which lets you upgrade your
// weapons and armor to +20... this will use Divine Viscera... instead of armor/weapon spheres"). The first time the Wayfarer enters
// a town (a settlement's ground, or a Listener town) `distance` or more sections from Ember Refuge, measured straight-line as the
// far realms and far threads are (far-realms.ts farDistance, FAR_REALMS.start), refinement opens for good (save.refinement,
// additive at schema 14: { unlocked, at: { rx, ry, name }, playSeconds }; ensureRefinement, called by freshSave and migrateSave).
// From then every equipped piece (weapon, tool, armor or charm, any rarity) can be strengthened past its normal cap (itemCap)
// up to +`max`. Ranks up to the normal cap still take spheres (rank + 1 each, as before); every rank above it takes Divine
// Viscera (save.skylands.viscera), `viscera[r]` for rank r, whatever the cap the piece passed. Each rank is +1 power, as a
// sphere rank is. A piece given a viscera rank is marked `refined` (kept by normalizeItemUpgrade past the late cap; a full pack
// never salvages it on its own, game.ts storeInventoryItem).
// viscera totals: +4..+10 seven (only pieces whose cap is under +10 pay these), +11..+20 forty-four.
export const REFINEMENT=Object.freeze({max:20,distance:FAR_REALMS.start,viscera:Object.freeze({4:1,5:1,6:1,7:1,8:1,9:1,10:1,11:2,12:2,13:3,14:3,15:4,16:4,17:5,18:6,19:7,20:8})});
export function ensureRefinement(save){if(!save||typeof save!=='object')return null;const raw=save.refinement&&typeof save.refinement==='object'&&!Array.isArray(save.refinement)?save.refinement:{},unlocked=raw.unlocked===true,at=raw.at&&typeof raw.at==='object'&&Number.isInteger(raw.at.rx)&&Number.isInteger(raw.at.ry)?{...raw.at,rx:raw.at.rx,ry:raw.at.ry,name:String(raw.at.name||'').slice(0,60)}:null;
 const out={...raw/* unknown fields kept */,unlocked};if(unlocked&&at)out.at=at;else delete out.at;if(unlocked&&Number.isFinite(Number(raw.playSeconds)))out.playSeconds=Math.max(0,Math.floor(Number(raw.playSeconds)));else delete out.playSeconds;save.refinement=out;return out}
export const refinementOpen=(save)=>save?.refinement?.unlocked===true;
export const visceraHeld=(save)=>Math.max(0,Math.floor(Number(save?.skylands?.viscera)||0));
// The Divine Viscera that reaching rank `rank` by refinement takes (0 for a rank the table does not list).
export const refineCost=(rank)=>Number(REFINEMENT.viscera[rank])||0;
// The highest rank the piece can be strengthened to now: its normal cap, or +REFINEMENT.max once refinement is open.
export const upgradeLimit=(item,save=null)=>{const cap=itemCap(item,save);return save&&refinementOpen(save)?Math.max(cap,REFINEMENT.max):cap};
// The Moon Phase's ascent (Tim, 2026-12-11: "I can't upgrade it past level 8. It should be able to be upgraded past level 10...
// after some infinite level"). Moon Phase alone (isMoonbeam: the gift, the shrine's and every forged copy) keeps strengthening
// past the limit every other piece stops at (upgradeLimit: its tier's cap, the masterwork rank, Infinite IV's three, refinement's
// +20), with no ceiling of its own. The ascent opens on the same far test the late ranks use (lateUpgradeOpen: Infinite IV and
// the second Gate) or once refinement is open. Each ascent rank costs cinder iron: `cost.iron` (a sphere's smelting worth,
// SMELT.cost) times the rank reached, grown by `cost.growth` for every rank past `cost.from` (so +9 costs 45, +20 311, +30 1,447,
// +40 5,992, +50 23,263); a cost past `cost.most` is never asked (it reads as that), so the numbers stay whole and safe. Power
// rises +1 a rank up to +`power.full` (as every rank has always given, so no piece already made changes), then by bands that
// each give `power.perBand`: band k (k = 1, 2, ...) adds 1 every k + 1 ranks (+21..+40 one every 2, +41..+70 every 3, +71..+110
// every 4, ...): always more, ever slower. `most` bounds the stored rank against corrupt saves; no one reaches it.
export const MOON_PHASE_ASCENT=Object.freeze({kind:'cinderIron',cost:Object.freeze({iron:5,from:10,growth:1.12,most:Number.MAX_SAFE_INTEGER}),power:Object.freeze({full:20,perBand:10}),most:100000});
export const moonPhaseAscentOpen=(save)=>!!save&&(lateUpgradeOpen(save)||refinementOpen(save));
// The power `rank` ranks give a piece: the rank itself for every piece but Moon Phase, whose ranks past MOON_PHASE_ASCENT.power.full
// give less and less. Whole numbers only.
export function rankPower(item,rank){const r=Math.max(0,Math.floor(Number(rank)||0)),P=MOON_PHASE_ASCENT.power;if(!isMoonbeam(item)||r<=P.full)return r;let p=P.full,left=r-P.full;for(let k=1;left>0;k++){const len=P.perBand*(k+1);if(left<len)return p+Math.floor(left/(k+1));p+=P.perBand;left-=len}return p}
// The cinder iron that strengthening the Moon Phase to `rank` by ascent takes.
export function ascentCost(rank){const C=MOON_PHASE_ASCENT.cost,r=Math.max(1,Math.floor(Number(rank)||1)),n=Math.ceil(C.iron*r*Math.pow(C.growth,Math.max(0,r-C.from)));return Number.isFinite(n)?Math.min(C.most,n):C.most}
// Whether the section (rx, ry) is far enough out for refinement. Pure.
export const refinementGround=(rx,ry)=>farDistance(Number(rx)||0,Number(ry)||0)>=REFINEMENT.distance;
// Called on entering a town at (rx, ry) named `name`: opens refinement the first time it is far enough out. Returns
// { unlocked: true, title, text } that first time (the Journal line has been written), else null.
export function unlockRefinement(save,rx,ry,name){if(!save||refinementOpen(save)||!refinementGround(rx,ry))return null;const r=ensureRefinement(save),town=String(name||'a far town').slice(0,60);r.unlocked=true;r.at={rx,ry,name:town};r.playSeconds=Math.max(0,Math.floor(Number(save.playSeconds)||0));
 const text=`At ${town}, more than ${REFINEMENT.distance.toLocaleString('en-US')} sections from Ember Refuge, the smith shows you refinement: with Divine Viscera any weapon, tool, armor or charm can be strengthened past its limit, up to +${REFINEMENT.max}. Any smith, and Sela's Sphere Forge, can refine now.`,title='Refinement';
 const j=save.narrative?.journal;if(Array.isArray(j)&&!j.some(q=>q?.recordId==='refinement-unlocked'))j.push({recordId:'refinement-unlocked',instanceKey:'record:refinement-unlocked',title,text,provenance:'original'});return{unlocked:true,title,text}}
export const APERTURE_SKILLS={
 'ember-form':{id:'ember-form',name:'Ember Form',branch:'Form',threshold:6,maxRank:3,cooldown:18,duration:5,description:'Grow into a striking form: every melee hit (weapon swings and their Echo copies, weapon arts, the Iron Fists and their afterimages, the Cyclone Heel, Hammerfall, the Great Sweep, the Ki Blast and your Shadow Clone\'s swings) deals 25% more (30% at rank 2, 35% at rank 3) and reaches farther. Every tool shot flies farther.'},
 'quickening':{id:'quickening',name:'Quickening',branch:'Motion',threshold:6,maxRank:3,cooldown:14,duration:6,description:'Move faster and lengthen the ordinary leap.'},
 'veil-guard':{id:'veil-guard',name:'Veil Guard',branch:'Veil',threshold:18,maxRank:3,cooldown:20,duration:6,description:'Harden a veil that reduces incoming damage.'},
 'force-channel':{id:'force-channel',name:'Force Channel',branch:'Force',threshold:18,maxRank:3,cooldown:16,duration:6,description:'A modest flat boost to your melee (the Iron Fists, Hammerfall and the Great Sweep too), physical tool shots, spells and magic shots. It does not strengthen Echo strikes by itself (Amplifier does).'},
 // Aerial Step (Tim, 2026-11-15): `charges` it holds (each recharges on `cooldown`; Quickening's secondary form, Quickened Stride,
 // adds constellation.ts ALT_PASSIVES.quickening.charges), `airCasts` at most between touches of the ground (game.ts AERIAL hold).
 'aerial-step':{id:'aerial-step',name:'Aerial Step',branch:'Motion',threshold:36,maxRank:1,cooldown:22,duration:3.5,charges:1,airCasts:2,description:'Walk on air at the height you cast it: step off a branch, ledge or cliff and stay level, jump and land back on it, or cast it falling to stop the fall. It never lifts you; when it ends you fall from there. Twice at most before your feet touch ground.'},
 'rift-step':{id:'rift-step',name:'Rift Step',branch:'Rift',threshold:18,maxRank:3,cooldown:9,duration:0,description:'Blink 3 tiles (+1 per rank) the way you are moving, never up a ledge or into a hazard.'},
};
// Aerial Step's saved charge count (magicSkills.aerialCharges, additive at schema 14): a whole number from 0 to its most (its own
// charges and Quickened Stride's one, constellation.ts ALT_PASSIVES.quickening), or absent (read as full: constellation.ts aerialChargesNow).
export function normalizeAerialCharges(ms){if(!ms||typeof ms!=='object'||!('aerialCharges' in ms))return ms;const n=Number(ms.aerialCharges);if(ms.aerialCharges==null||!Number.isFinite(n))delete ms.aerialCharges;else ms.aerialCharges=Math.max(0,Math.min(APERTURE_SKILLS['aerial-step'].charges+1,Math.floor(n)));return ms}
// Aperture bands. The first four are the original manifestations; from release 136 Aperture keeps going: each further
// band needs about half as much again plus 20, so the gaps widen (72, 124, 200, 310, 470, 702, 1038, 1525, 2231, ...).
// Bands past Resonant grant Resonance (see game.ts characterStats) and harden Aperture encounters (world.ts).
const DEEP_BAND_NAMES=['Lucid','Unveiled','Abyssal','Starward','Boundless','Unbound','Sovereign','Infinite'];
export const APERTURE_BANDS=(()=>{const bands=[{id:'dormant',name:'Dormant',threshold:0},{id:'stirring',name:'Stirring',threshold:6},{id:'open',name:'Open',threshold:18},{id:'resonant',name:'Resonant',threshold:36}];
 while(bands.length<40){const prev=bands[bands.length-1].threshold,i=bands.length-4,name=i<DEEP_BAND_NAMES.length?DEEP_BAND_NAMES[i]:`Infinite ${['II','III','IV','V','VI','VII','VIII','IX','X'][i-DEEP_BAND_NAMES.length]||i-DEEP_BAND_NAMES.length+2}`;bands.push({id:name.toLowerCase().replace(/ /g,'-'),name,threshold:Math.round(prev*1.45+20)})}
 return bands})();
export function primaryProfile(item){if(!item)return PRIMARY_PROFILES['salvage-blade'];if(PRIMARY_PROFILES[item.id])return PRIMARY_PROFILES[item.id];if(item.name===FOURFOLD_DAGGERS.name)return PRIMARY_PROFILES[FOURFOLD_DAGGERS.key];if(item.name===QUANDRIX_STAFF.name)return PRIMARY_PROFILES[QUANDRIX_STAFF.key];if(item.name===DRIVERS_WHIP.name)return PRIMARY_PROFILES[DRIVERS_WHIP.key];if(isSkyHammer(item))return PRIMARY_PROFILES[SKY_HAMMER.key];if(isSentinelRig(item))return PRIMARY_PROFILES[SENTINEL_RIG.key];if(isAscetic(item))return PRIMARY_PROFILES[ASCETIC.key];if(isAtlasStone(item))return PRIMARY_PROFILES[ATLAS.key];if(isBendersGourd(item))return PRIMARY_PROFILES[BENDERS_GOURD_ITEM.key];if(isMoonbeam(item))return PRIMARY_PROFILES[MOONBEAM_ITEM.key];if(isGreatbow(item))return PRIMARY_PROFILES[GREATBOW_ITEM.key];if(isArchitectsCompass(item))return PRIMARY_PROFILES[COMPASS_ITEM.key];if(isTrephiningBlade(item))return PRIMARY_PROFILES[TREPHINING_ITEM.key];if(isRampartStaff(item))return PRIMARY_PROFILES[RAMPART_ITEM.key];if(isCharnelCenser(item))return PRIMARY_PROFILES[CENSER_ITEM.key];if(item.name==='Iron Fists')return PRIMARY_PROFILES['primary-iron-fists'];if(item.name==='Cinder Pike')return PRIMARY_PROFILES['primary-cinder-pike'];if(item.name==='Verge Cleaver')return PRIMARY_PROFILES['primary-verge-cleaver'];return PRIMARY_PROFILES['salvage-blade']}
export function rangedWeapon(item){if(!item)return null;if(item.name==='Carbine'||sparkCoilRanked(item))return RANGED_WEAPONS['secondary-carbine'];if(item.name==='Blunderbuss'||(item.name==='Needle Caster'||item.id==='secondary-needle-caster')&&(Number(item.upgradeRank)||0)>=BLUNDERBUSS_RANK)return RANGED_WEAPONS['secondary-blunderbuss'];if(RANGED_WEAPONS[item.id])return RANGED_WEAPONS[item.id];if(item.name==='Hammerfall')return RANGED_WEAPONS['secondary-hammerfall'];if(item.name==='Great Sweep')return RANGED_WEAPONS['secondary-great-sweep'];if(isNunchaku(item))return RANGED_WEAPONS[NUNCHAKU_ITEM.key];if(isSkullClamp(item))return RANGED_WEAPONS[CLAMP_ITEM.key];if(item.name==='Lumen Spindle')return RANGED_WEAPONS['secondary-lumen-spindle'];if(item.name==='Needle Caster')return RANGED_WEAPONS['secondary-needle-caster'];if(item.name==='Rift Bombard')return RANGED_WEAPONS['secondary-rift-bombard'];if(item.name==='Aether Orrery')return RANGED_WEAPONS['secondary-aether-orrery'];if(item.name===PLAGUE_MINES.name)return RANGED_WEAPONS[PLAGUE_MINES.key];if(isZipcaster(item))return RANGED_WEAPONS[ZIPCASTER.key];if(isStormWinder(item))return RANGED_WEAPONS[STORM_WINDER.key];if(isCloudfront(item))return RANGED_WEAPONS[CLOUDFRONT.key];if(isInjector(item))return RANGED_WEAPONS[INJECTOR_ITEM.key];if(sparkCoilItem(item))return RANGED_WEAPONS['spark-coil'];return null}
// The keys of WEAPON_SCALING / TOOL_SCALING an item answers to (its profile or ranged entry, as the rest of the game reads it).
export function weaponKey(item){const p=primaryProfile(item),k=Object.keys(PRIMARY_PROFILES).find(q=>PRIMARY_PROFILES[q]===p)||'salvage-blade';return k.replace(/^primary-/,'')}
// The Close View carry of each primary the game knows (weaponKey), kept here so the Game can stamp it on an accepted tool use
// (toolMotion.carry) and close-view.ts can draw it. Unreleased (Tim's log: the power armor held the salvage blade): every primary
// not listed used to fall to 'salvage-blade', the Iron Fists included. A primary the game does not know (or none) is 'melee'.
export const PRIMARY_CARRY_MODEL=Object.freeze({'salvage-blade':'salvage-blade','cinder-pike':'cinder-pike','verge-cleaver':'verge-cleaver','quandrix-staff':'quandrix-staff','fourfold-daggers':FOURFOLD_DAGGERS.closeView.model,'iron-fists':'fist','drivers-whip':'drivers-whip','sky-hammer':'sky-hammer','sentinel-rig':'sentinel-rig','ascetic-headdress':'ascetic'/* nothing in hand (ascetic-headdress.ts) */,'atlas-stone':'atlas'/* nothing in hand: the stone rolls behind her (atlas-stone.ts) */,'benders-gourd':'ascetic'/* nothing in hand: the gourd rides on her back and the water does the work (benders-gourd.ts) */,'moonbeam':'moonbeam','greatbow':'greatbow'/* the Greatbow: in the bow hand (greatbow-view.ts) */,'architects-compass':'architects-compass'/* the Architect's Compass: reverse grip, like a karambit (architects-compass-view.ts) */,'trephining-blade':'trephining-blade'/* the Trephining Blade (trephining-blade-view.ts) */,'rampart-staff':'rampart-staff'/* the Rampart Staff, two-handed (rampart-staff-cv.ts) */,'charnel-censer':'charnel-censer'/* the Charnel Censer on its chain (charnel-censer-cv.ts) */});
export function primaryCarryKind(item){if(!item)return'melee';const key=weaponKey(item),known=key!=='salvage-blade'||item.id==='salvage-blade'||item.name==='Salvage Blade';return known&&PRIMARY_CARRY_MODEL[key]||'melee'}
export function toolKey(item){const w=rangedWeapon(item),k=w?Object.keys(RANGED_WEAPONS).find(q=>RANGED_WEAPONS[q]===w):null;return k?k.replace(/^secondary-/,''):null}
export const weaponScaling=(item)=>WEAPON_SCALING[weaponKey(item)]||'might';
export const toolScaling=(item)=>{const k=toolKey(item);return k?TOOL_SCALING[k]||null:null};
// The weapons and tools that scale with `stat` (the stat help reads this list, so it follows the tables).
const WEAPON_NAMES={'iron-fists':'Iron Fists','salvage-blade':'Salvage Blade','cinder-pike':'Cinder Pike','verge-cleaver':'Verge Cleaver','fourfold-daggers':FOURFOLD_DAGGERS.name,'quandrix-staff':QUANDRIX_STAFF.name,'drivers-whip':DRIVERS_WHIP.name,'sky-hammer':SKY_HAMMER.name,'sentinel-rig':SENTINEL_RIG.name,'ascetic-headdress':ASCETIC.name,'atlas-stone':ATLAS.name,'benders-gourd':BENDERS_GOURD_ITEM.name,'moonbeam':MOONBEAM_ITEM.name,'greatbow':GREATBOW_ITEM.name,'architects-compass':COMPASS_ITEM.name,'trephining-blade':TREPHINING_ITEM.name,'rampart-staff':RAMPART_ITEM.name,'charnel-censer':CENSER_ITEM.name};
export function scaledGearNames(stat){const on=(v)=>v===stat||!!SCALING_BLENDS[v]?.[stat];return[...Object.keys(WEAPON_SCALING).filter(k=>on(WEAPON_SCALING[k])).map(k=>WEAPON_NAMES[k]||k),...Object.keys(TOOL_SCALING).filter(k=>on(TOOL_SCALING[k])).map(k=>(RANGED_WEAPONS[k]||RANGED_WEAPONS['secondary-'+k])?.name||k)]}
export function scalingOf(item){if(!item)return null;return item.slot==='secondary'?toolScaling(item):item.slot==='primary'?weaponScaling(item):null}
export function itemTier(item){if(ITEM_TIERS.includes(item?.tier))return item.tier;const p=Math.max(1,Number(item?.power)||1);return ITEM_TIERS[Math.min(3,Math.floor((p-1)/5))]}
// Release 185: an item's affixes are a list of {id,value}. The Echo Compass (story reward) was granted with an object
// ({attackReach,moveSpeed}), which crashed the Pack's equipment list; readers take only a list, saves are converted.
const AFFIX_KEYS={attackReach:'reach',moveSpeed:'movement',attack:'attack',reach:'reach',movement:'movement',ward:'ward'};
export function affixList(item){return Array.isArray(item?.affixes)?item.affixes.filter(a=>a&&typeof a==='object'):[]}
export function normalizeAffixes(affixes){if(Array.isArray(affixes))return affixes.filter(a=>a&&typeof a==='object');if(affixes&&typeof affixes==='object')return Object.entries(affixes).filter(([,v])=>Number.isFinite(Number(v))).map(([k,v])=>({id:AFFIX_KEYS[k]||k,value:Number(v)}));return[]}
export function affixValue(item,id){return affixList(item).filter(a=>a.id===id).reduce((n,a)=>n+(Number(a.value)||0),0)}
export function itemScore(item){const tier=ITEM_TIERS.indexOf(itemTier(item));return(Math.max(1,Number(item?.power)||1)*10)+tier*18+affixList(item).reduce((n,a)=>n+Math.round((Number(a.value)||0)*10),0)+(Number(item?.upgradeRank)||0)*12}
export function describeAffixes(item){return affixList(item).map(a=>a.id==='attack'?'+'+a.value+' attack':a.id==='reach'?'+ '+Math.round(a.value*100)+'% reach':a.id==='movement'?'+ '+Math.round(a.value*100)+'% movement speed':a.id==='ward'?'+ '+Math.round(a.value*100)+'% resistance':'+'+a.value+' '+a.id)}
export function itemMechanicalStats(item){if(!item)return{};const ranged=rangedWeapon(item),primary=primaryProfile(item),stats={power:Number(item.power)||0,attack:affixValue(item,'attack'),reach:affixValue(item,'reach'),movement:affixValue(item,'movement'),ward:affixValue(item,'ward')};if(item.slot==='primary')Object.assign(stats,{damage:primary.damage,attackRange:primary.range,attackArc:primary.arc});if(item.slot==='secondary'&&ranged)Object.assign(stats,ranged.brawlerTool||ranged.orrery?{damage:ranged.damage}:{damage:ranged.damage,cooldown:ranged.cooldown??.36,projectileSpeed:ranged.speed,projectileRange:ranged.speed*ranged.lifetime,blastRadius:ranged.radius||0});/* release 489; 493: Hammerfall and Great Sweep fire no shots */return stats}
export function compareItemStats(item,equipped){const next=itemMechanicalStats(item),current=itemMechanicalStats(equipped),ids=[...new Set([...Object.keys(next),...Object.keys(current)])],labels={power:'Power',attack:'Attack',reach:'Reach',movement:'Movement speed',ward:'Resistance',damage:'Base damage',attackRange:'Attack range',attackArc:'Attack arc',cooldown:'Cooldown',projectileSpeed:'Projectile speed',projectileRange:'Projectile range',blastRadius:'Blast radius'},percent=new Set(['reach','movement','ward']);return ids.map(id=>{const value=Number(next[id])||0,prior=Number(current[id])||0,difference=Math.round((value-prior)*100)/100,direction=!equipped?'empty':difference>0?'up':difference<0?'down':'same',formatted=percent.has(id)?Math.round(value*100)+'%':String(Math.round(value*100)/100);return{id,label:labels[id]||id,value,current:prior,difference,direction,formatted}})}
// Menus phase 2 (compare chips, main.ts compareChips): the stats a card shows (`shown`: better, worse, or a non-zero stat into an
// empty slot) and the ones folded behind "+N more" (`rest`: unchanged, or zero into an empty slot). Pure.
export function compareSplit(stats){const shown=[],rest=[];for(const q of stats||[])(q.direction==='up'||q.direction==='down'||(q.direction==='empty'&&q.value!==0)?shown:rest).push(q);return{shown,rest}}
export function normalizeItemUpgrade(item){if(!item)return item;const rank=Math.max(0,Math.floor(Number(item.upgradeRank)||0)),cap=isMoonbeam(item)?MOON_PHASE_ASCENT.most/* the Moon Phase's ascent: no ceiling of its own */:Math.max(itemCap(item)+LATE_UPGRADE.ranks/* release 457: never trim ranks earned past the base cap */,item.refined===true?REFINEMENT.max:0/* refinement */),upgradeRank=Math.min(rank,cap),gain=rankPower(item,upgradeRank)/* the rank itself, but for the Moon Phase past +20 */,savedPower=Math.max(1,Math.floor(Number(item.power)||1)),recordedBase=Math.max(1,Math.floor(Number(item.basePower??savedPower)||1)),basePower=recordedBase+gain===savedPower?recordedBase:Math.max(1,savedPower-gain);return{...item,basePower,upgradeRank,power:basePower+gain,...(isMoonbeam(item)?{name:MOONBEAM_ITEM.name}:{})/* stable id and legacy name normalize to the current display name */,...(item.name==='Needle Caster'&&upgradeRank>=BLUNDERBUSS_RANK?{name:'Blunderbuss'}:{})/* release 533 */,...(item.name==='Spark Coil'&&upgradeRank>=CARBINE_RANK?{name:'Carbine'}:{})/* 2026-11-12 */,...(item.affixes!==undefined?{affixes:normalizeAffixes(item.affixes)}:{})}}
// Smelting (release 383; Tim, 2026-10-24: "we can use cinder iron to build armor spheres... currently there's not a really
// good way to get armor spheres or weapon spheres... merge the iron into armor spheres or weapon spheres"). At the Forge,
// SMELT.cost cinder iron makes one sphere of either kind. Returns { ok, message }.
export const SMELT={cost:5};
export function smeltSphere(save,kind){const k=kind==='armorSphere'?'armorSphere':'weaponSphere',m=save.materials||(save.materials={}),iron=Math.max(0,Number(m.cinderIron)||0);if(iron<SMELT.cost)return{ok:false,message:`A sphere takes ${SMELT.cost} cinder iron (you have ${iron}).`};m.cinderIron=iron-SMELT.cost;m[k]=(Number(m[k])||0)+1;return{ok:true,message:`Sela pours ${SMELT.cost} cinder iron into the mould: one ${k==='armorSphere'?'armor':'weapon'} sphere.`}}
// What the next rank of `item` costs. Ranks up to the normal cap (`cap`, itemCap) take spheres; with refinement open, ranks above
// it up to `limit` (+REFINEMENT.max) take Divine Viscera (`refine` true, `kind` 'viscera').
// The Moon Phase past that limit (MOON_PHASE_ASCENT, once moonPhaseAscentOpen) ascends: `ascent` true, `kind` 'cinderIron'.
export function upgradeCost(item,save=null){const normalized=normalizeItemUpgrade(item),rank=normalized?.upgradeRank||0,cap=itemCap(normalized,save),limit=upgradeLimit(normalized,save),refine=rank>=cap&&rank<limit,ascent=!!normalized&&rank>=limit&&isMoonbeam(normalized)&&moonPhaseAscentOpen(save)&&rank<MOON_PHASE_ASCENT.most;if(ascent)return{kind:MOON_PHASE_ASCENT.kind,amount:ascentCost(rank+1),rank,cap,limit,refine:false,ascent:true,eligible:true};return{kind:refine?'viscera':normalized?.slot==='armor'||normalized?.slot==='charm'?'armorSphere':'weaponSphere',amount:refine?refineCost(rank+1):rank+1,rank,cap,limit,refine,ascent:false,eligible:!!normalized&&rank<limit}}
// The piece one rank up (as upgradeEquipment makes it; forge previews read it). A rank above the normal cap marks it `refined`.
export function upgradedItem(item,save=null){const n=normalizeItemUpgrade(item),refine=n.upgradeRank>=itemCap(n,save);return normalizeItemUpgrade({...n,power:n.basePower+rankPower(n,n.upgradeRank+1)/* +1, or less for the Moon Phase's later ascent */,upgradeRank:n.upgradeRank+1,...(refine?{refined:true}:{})})}
const REFINE_HINT=`Refinement: reach a town beyond ${REFINEMENT.distance.toLocaleString('en-US')}.`;
export function refinementHint(save){return refinementOpen(save)?'':REFINE_HINT}
export function upgradeEquipment(save,slot){const item=save?.equipment?.[slot];if(!item)return{ok:false,message:'No compatible equipment is fitted in that slot.'};const normalized=normalizeItemUpgrade(item),cost=upgradeCost(normalized,save);if(!cost.eligible)return{ok:false,message:`${normalized.name} is already at its ${refinementOpen(save)?'refinement':itemTier(normalized)} upgrade limit.${lateUpgradeOpen(save)||refinementOpen(save)?'':` Infinite IV and the second Gate raise every limit by ${LATE_UPGRADE.ranks}.`}${refinementOpen(save)?'':' '+REFINE_HINT}${isMoonbeam(normalized)?` ${normalized.name} keeps strengthening past every limit once you reach Infinite IV with the second Gate open.`:''}`};
 if(cost.ascent){const have=Math.max(0,Math.floor(Number(save.materials?.cinderIron)||0));if(have<cost.amount)return{ok:false,message:`Strengthening ${normalized.name} to +${cost.rank+1} takes ${cost.amount.toLocaleString('en-US')} cinder iron (you have ${have.toLocaleString('en-US')}).`};save.materials.cinderIron=have-cost.amount}
 else if(cost.refine){const have=visceraHeld(save);if(have<cost.amount)return{ok:false,message:`Refining ${normalized.name} to +${cost.rank+1} takes ${cost.amount} Divine Viscera (you hold ${have}).`};save.skylands.viscera=have-cost.amount}
 else{if((save.materials?.[cost.kind]||0)<cost.amount)return{ok:false,message:`${cost.amount} ${cost.kind==='weaponSphere'?'Weapon':'Armor'} Sphere${cost.amount===1?'':'s'} required.`};save.materials[cost.kind]-=cost.amount}
 save.equipment[slot]=upgradedItem(normalized,save);return{ok:true,item:save.equipment[slot],cost,message:`${normalized.name} ${cost.refine?'refined':'strengthened'} to +${normalized.upgradeRank+1}${cost.refine?` (${cost.amount} Divine Viscera; ${visceraHeld(save)} left)`:''}${cost.ascent?` (${cost.amount.toLocaleString('en-US')} cinder iron; power ${save.equipment[slot].power})`:''}.${save.equipment[slot].name!==normalized.name?` It is a ${save.equipment[slot].name} now: three shots at once.`:''}`}}
export function apertureBand(value){const n=Math.max(0,Number(value)||0);return[...APERTURE_BANDS].reverse().find(b=>n>=b.threshold)||APERTURE_BANDS[0]}
export function availableApertureSkills(value){return Object.values(APERTURE_SKILLS).filter(s=>Number(value)>=s.threshold)}
// Double Major (2026-12-12; lattice-fields.ts DOUBLE_MAJOR, constellation.ts makeRoomForSkill): two active-skill slots,
// magicSkills.active (the newer, the only one without Double Major) and magicSkills.active2 (the older). activeSkill: the running
// record of skill `id` in either slot, or null; liveSkill: the running record in slot `i` (0 the newer, 1 the older), or null.
// Pure, no allocation: every "while <skill> holds" check reads these.
export function activeSkill(save,id){const m=save?.magicSkills;if(!m)return null;const a=m.active;if(a&&a.id===id&&Number(a.remaining)>0)return a;const b=m.active2;return b&&b.id===id&&Number(b.remaining)>0?b:null}
export function liveSkill(save,i){const m=save?.magicSkills,a=m?(i===0?m.active:i===1?m.active2:null):null;return a&&Number(a.remaining)>0?a:null}
export function skillRank(save,id){return Math.max(0,Math.min(APERTURE_SKILLS[id]?.maxRank||0,Number(save?.magicSkills?.learned?.[id])||0))}
export function learnApertureSkill(save,id){const skill=APERTURE_SKILLS[id];if(!skill)return{ok:false,message:'That Aperture discipline is unknown.'};if((save.perception?.aperture||0)<skill.threshold)return{ok:false,message:`Aperture ${skill.threshold} is required.`};save.magicSkills||={schema:1,learned:{},selected:null,active:null,cooldowns:{},lastSafe:null};const rank=skillRank(save,id);if(rank>=skill.maxRank)return{ok:false,message:`${skill.name} is fully learned.`};save.magicSkills.learned[id]=rank+1;save.magicSkills.selected=id;return{ok:true,rank:rank+1,message:`${skill.name} rank ${rank+1} learned.`}}
// Release 395: one affix of `id` rolled for a tier index (the smith's reforge uses the same numbers as loot).
export const AFFIX_POOLS={primary:['attack','reach'],secondary:['attack','reach'],armor:['ward'],charm:['movement','reach']};
// 2026-11-18: the reforge's numbers as a table (AFFIX_ROLLS; the smith's preview reads its range). `attack` rolls whole numbers,
// base + floor(r × spread) + perTier × tier; the rest base + r × spread × tier. rollAffixValue reads it with the same arithmetic
// in the same order as before, so every reforge rolls exactly as it did. Loot's own rollAffixes keeps its literal copy (pinned).
export const AFFIX_ROLLS=Object.freeze({attack:Object.freeze({base:1,spread:3,perTier:1,whole:true}),reach:Object.freeze({base:.08,spread:.05}),movement:Object.freeze({base:.03,spread:.025}),ward:Object.freeze({base:.02,spread:.015})});
export function rollAffixValue(r,id,tier){const A=AFFIX_ROLLS[id]||AFFIX_ROLLS.ward,value=A.whole?A.base+Math.floor(r()*A.spread)+A.perTier*tier:A.base+r()*A.spread*tier;return Math.round(value*100)/100}
// The lowest and highest value rollAffixValue can give `id` at a tier index.
export function affixRange(id,tier){const A=AFFIX_ROLLS[id]||AFFIX_ROLLS.ward;return A.whole?{min:A.base+A.perTier*tier,max:A.base+A.spread-1+A.perTier*tier}:{min:Math.round(A.base*100)/100,max:Math.round((A.base+A.spread*tier)*100)/100}}
function rollAffixes(r,slot,tier){const pools={primary:['attack','reach'],secondary:['attack','reach'],armor:['ward'],charm:['movement','reach']}[slot],out=[];for(let i=0;i<tier;i++){const id=pools[i%pools.length];if(out.some(a=>a.id===id))continue;const value=id==='attack'?1+Math.floor(r()*3)+tier:id==='reach'?.08+r()*.05*tier:id==='movement'?.03+r()*.025*tier:.02+r()*.015*tier;out.push({id,value:Math.round(value*100)/100})}return out}
// Release 503 (Tim: "those... tools that we're new are showing up in the... [drop tables] for items that monsters can drop, so
// we're not just stuck with the... 3 ones that we got initially"): a generated weapon is Iron Fists, and a generated tool
// Hammerfall or Great Sweep, with `share` chance, rolled from a separate seeded stream so every other roll of the item (slot,
// power, tier, affixes) is unchanged.
// Release 513 (Tim: "monsters aren't dropping them... I want to get some instances of the hammerfall"): share .18 → .35.
export const BRAWLER_LOOT={share:.35,primary:[['Iron Fists','brawler']],secondary:[['Hammerfall','brawler'],['Great Sweep','brawler']]};
// Salvage Blade is the canonical starter/fallback primary, but historically was absent from generated loot. Ordinary
// rewarded monsters can now roll it through their existing gear drop. A separate stream preserves every established
// slot/power/tier/affix roll and leaves caches, shops, bosses and other special reward channels byte-for-byte alone.
// 2026-11-12 (Tim: "spark coil... no longer shows up in the rolls... spark coil can start dropping"): a generated tool (any
// source that rolls ITEM_TABLE: drops, caches, shops) is a Spark Coil with `share` chance, from a separate seeded stream so every
// other roll of the item stays as it was. `share` 1/4 gives it the weight of the three tools in ITEM_TABLE.secondary, which now
// share the other 3/4. Brawler gear is rolled first and keeps its share. An upgraded coil becomes the Carbine (CARBINE_RANK).
export const SPARK_COIL_LOOT={share:.25,secondary:[['Spark Coil','focus']]};
// The Aether Orrery as loot (Tim, 2026-11-14: "I don't know if the Aether Orrery is actually dropping; I haven't seen one yet").
// Until now it was only ever given once (game.ts grantOrreryGear at ORRERY.band; GIFT_TOOLS), never rolled, so a save that
// salvaged its gift had no way to get another. It now drops from its own stream (`stream`), versioned: generateItem rolls it
// only when the caller passes `source.orreryLoot === version`, and only game.ts obtainDrop does (once the Wayfarer has reached
// `band`, the Aperture band of the gift), so every other seed (vendor stock, relic stock, fixtures, every item already
// generated) rolls byte for byte as before. It takes `share` of the secondary drops left after the brawler tools and the Spark
// Coil (about .49 of tools), so about one tool drop in thirteen (tests/great-sweep-orrery.test.ts measures the band).
// 2026-11-25 (Tim: "Make all weapons and tools available from the start. I want that freedom."): `band` 0, so it drops from the
// start, in both modes, and vendor stock (game.ts rotatingShop, dungeonShop) asks for it too. Its band-13 gift is unchanged.
// Found loot (Tim, 2026-11-30): gear first had from a world find joins the drops once found. Each row: the slot it drops in,
// its name and property, `share` of that slot's drops still a table item after every older stream, and its own seeded stream.
// It rolls only when the caller says it was found (`source.found[key]`, game.ts obtainDrop from save.<field>.unlocked), and
// last, so no older roll moves and a journey that has not found it drops byte-identically. Add a row; nothing else changes.
export const FOUND_LOOT=Object.freeze({
 'sky-hammer':Object.freeze({slot:'primary',name:SKY_HAMMER.name,property:SKY_HAMMER.property,share:.1,stream:'sky-hammer-loot:v1',field:'skyHammer'}),
 'storm-winder':Object.freeze({slot:'secondary',name:STORM_WINDER.name,property:STORM_WINDER.property,share:.1,stream:'storm-winder-loot:v1',field:'stormWinder'}),
 'sentinel-rig':Object.freeze({slot:'primary',name:SENTINEL_RIG.name,property:SENTINEL_RIG.property,share:.1,stream:'sentinel-rig-loot:v1',field:'sentinelRig'}),
 'zipcaster':Object.freeze({slot:'secondary',name:ZIPCASTER.name,property:ZIPCASTER.property,share:.1,stream:'zipcaster-loot:v1',field:'zipcaster'}), 'ascetic-headdress':Object.freeze({slot:'primary',name:ASCETIC.name,property:ASCETIC.property,share:.1,stream:'ascetic-headdress-loot:v1',field:'asceticHeaddress'}), 'atlas-stone':Object.freeze({slot:'primary',name:ATLAS.name,property:ATLAS.property,share:.1,stream:'atlas-stone-loot:v1',field:'atlasStone'}),
 'cloudfront':Object.freeze({slot:'secondary',name:CLOUDFRONT.name,property:CLOUDFRONT.property,share:.1,stream:'cloudfront-loot:v1',field:'cloudfront'})});
// The FOUND_LOOT keys a save has unlocked (null when none, so the drop's source is unchanged).
export function foundLoot(save){let out=null;for(const k in FOUND_LOOT)if(save?.[FOUND_LOOT[k].field]?.unlocked===true)(out||={})[k]=true;const ra=relicArmorFound(save);if(ra.length)(out||={}).relicArmor=ra;/* relic armour: the pieces found (relic-armor.ts RELIC_ARMOR_LOOT) */return out}
export const ORRERY_LOOT=Object.freeze({version:1,stream:'aether-orrery-loot:v1',share:.16,band:0,secondary:Object.freeze([Object.freeze(['Aether Orrery','orrery'])])});
export const ORDINARY_MONSTER_LOOT={salvageBladePrimaryShare:.5,primary:[['Salvage Blade','steady']]};
export function generateItem(seed,level=1,source=null){const r=rng(seed),slot=pick(r,Object.keys(ITEM_TABLE)),pair=pick(r,ITEM_TABLE[slot]);let name=pair[0],property=pair[1];const tier=Math.min(3,Math.floor((Math.max(1,level)+r()*5)/5)),id=slot+'-'+Math.floor(r()*1e8),power=Math.max(1,level+Math.floor(r()*3)),affixes=rollAffixes(r,slot,tier);const b=rng(`${seed}:brawler-loot:v1`),list=BRAWLER_LOOT[slot];if(list&&b()<BRAWLER_LOOT.share)[name,property]=list[Math.floor(b()*list.length)];else if(source?.ordinaryMonster&&slot==='primary'&&rng(`${seed}:salvage-blade-loot:v1`)()<ORDINARY_MONSTER_LOOT.salvageBladePrimaryShare)[name,property]=['Salvage Blade','steady'];else if(slot==='primary'&&rng(`${seed}:fourfold-daggers-loot:v1`)()<FOURFOLD_DAGGERS.loot.share)[name,property]=[FOURFOLD_DAGGERS.name,FOURFOLD_DAGGERS.property];else if(slot==='primary'&&rng(`${seed}:${QUANDRIX_STAFF.loot.stream}`)()<QUANDRIX_STAFF.loot.share)[name,property]=[QUANDRIX_STAFF.name,QUANDRIX_STAFF.property]/* 2026-11-13: the Quandrix Staff, its own stream */;else if(slot==='secondary'&&rng(`${seed}:spark-coil-loot:v1`)()<SPARK_COIL_LOOT.share)[name,property]=SPARK_COIL_LOOT.secondary[0]/* 2026-11-12: the Spark Coil drops again, from its own stream */;else if(slot==='secondary'&&source?.orreryLoot===ORRERY_LOOT.version&&rng(`${seed}:${ORRERY_LOOT.stream}`)()<ORRERY_LOOT.share)[name,property]=ORRERY_LOOT.secondary[0]/* 2026-11-14: the Aether Orrery drops, from its own stream, only where the caller asks (ORRERY_LOOT) */
else if(source?.found){for(const k in FOUND_LOOT){const F=FOUND_LOOT[k];if(F.slot===slot&&source.found[k]===true&&rng(`${seed}:${F.stream}`)()<F.share){[name,property]=[F.name,F.property];break}}if(slot==='armor'&&Array.isArray(source.found.relicArmor)&&source.found.relicArmor.length){const q=rng(`${seed}:${RELIC_ARMOR_LOOT.stream}`);if(q()<RELIC_ARMOR_LOOT.share){const ids=source.found.relicArmor.filter(k=>RELIC_ARMOR[k]),k=ids[Math.floor(q()*ids.length)];if(k)return normalizeSockets({id,name:RELIC_ARMOR[k].name,slot,power,property:RELIC_ARMOR[k].property,tier:ITEM_TIERS[tier],affixes,relicArmor:k})}}/* relic armour (2026-12-24): its own stream, last of all, only once a piece is found */}/* 2026-11-30: FOUND_LOOT, once found, last of all */;return normalizeSockets({id,name,slot,power,property,tier:ITEM_TIERS[tier],affixes})}
export const GIFT_TOOLS=[['Aether Orrery','orrery']];/* given, never rolled as loot (tool-forms.ts ORRERY) */
export function isValidItem(item){return !![...Object.values(ITEM_TABLE).flat(),...BRAWLER_LOOT.primary,...BRAWLER_LOOT.secondary,...ORDINARY_MONSTER_LOOT.primary,...GIFT_TOOLS,[FOURFOLD_DAGGERS.name,FOURFOLD_DAGGERS.property],[QUANDRIX_STAFF.name,QUANDRIX_STAFF.property],[DRIVERS_WHIP.name,DRIVERS_WHIP.property]/* found and forged, never rolled */,[BENDERS_GOURD_ITEM.name,BENDERS_GOURD_ITEM.property]/* the Bender's Gourd: found and forged, never rolled */,[MOONBEAM_ITEM.name,MOONBEAM_ITEM.property]/* Moonbeam: prototype-equipped, never rolled */,[GREATBOW_ITEM.name,GREATBOW_ITEM.property]/* the Greatbow: found and forged, never rolled */,[COMPASS_ITEM.name,COMPASS_ITEM.property]/* the Architect's Compass: found and forged, never rolled */,[TREPHINING_ITEM.name,TREPHINING_ITEM.property],[INJECTOR_ITEM.name,INJECTOR_ITEM.property]/* the Trephining Blade and the Injector: found and forged, never rolled */,[RAMPART_ITEM.name,RAMPART_ITEM.property],[CENSER_ITEM.name,CENSER_ITEM.property]/* the Rampart Staff: found and forged, never rolled */,[CLAMP_ITEM.name,CLAMP_ITEM.property]/* the Skull Clamp: the same */,[SKY_HAMMER.name,SKY_HAMMER.property],[SENTINEL_RIG.name,SENTINEL_RIG.property],[ZIPCASTER.name,ZIPCASTER.property]/* found, then loot (2026-11-30) */,[STORM_WINDER.name,STORM_WINDER.property],[ASCETIC.name,ASCETIC.property]/* found at every Infinite tier, never rolled or forged */,[ATLAS.name,ATLAS.property]/* the Atlas Stone: the same */,[CLOUDFRONT.name,CLOUDFRONT.property]/* the Cloudfront (2026-12-04): the same */,[PLAGUE_MINES.name,PLAGUE_MINES.property]/* found and forged, never rolled */,[NUNCHAKU_ITEM.name,NUNCHAKU_ITEM.property]/* the Nunchaku: found and forged, never rolled */,...SPARK_COIL_LOOT.secondary,['Carbine','focus'],...Object.values(RELIC_ARMOR).map(a=>[a.name,a.property])/* relic armour: found, then rolled */].find(([n,p])=>n===item.name&&p===item.property)&&['primary','secondary','armor','charm'].includes(item.slot)&&Number.isInteger(item.power)&&item.power>0&&ITEM_TIERS.includes(itemTier(item))}
