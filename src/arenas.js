import { rng, pick, hashSeed, byHash } from "./random.js?v=r1527-8d2eab02c0ab";
import { annotateDungeon, DUNGEON_SIZE_PROFILES, ORDINARY_GENERATOR_VERSION } from "./dungeon-framework.js?v=r1527-8d2eab02c0ab";
import { PACK_ECOLOGY_ADDITIONS, PACK_DENSITY, MONSTER_PACK_VERSION } from "./monster-pack.js?v=r1527-8d2eab02c0ab";
import { LETHAL_KINDS, canStep } from "./landscape.js?v=r1527-8d2eab02c0ab";
import { SKY_GRAND, SKY_LOOK_IDS } from "./skylands.js?v=r1527-8d2eab02c0ab"; // Skylands v3 (generateSkyIslesGrand)
import { rosterEcology } from "./crossing-variety.js?v=r1527-8d2eab02c0ab"; // crossing variety (2026-12-24): a crossing pinned to a roster draws from it

export const ARENA_FAMILIES=["sentinel-manufactory","rootbound-crown","shattered-observatory","drowned-relay-rim","biomechanical-aperture","ruined-fortress-court","ash-amphitheater","alien-vault"];
const FAMILY_RULES={
 "sentinel-manufactory":{floor:"metal",hazard:"assembly-vents",boss:"voidSentinel"},"rootbound-crown":{floor:"rootFloor",hazard:"root-eruptions",boss:"rootBrute"},"shattered-observatory":{floor:"glassFloor",hazard:"brittle-panels",boss:"gravitantBell"},"drowned-relay-rim":{floor:"stone",hazard:"bounded-water",boss:"coilStalker"},"biomechanical-aperture":{floor:"apertureFloor",hazard:"pulse-nodes",boss:"gateRevenant"},"ruined-fortress-court":{floor:"fortressFloor",hazard:"falling-masonry",boss:"hollowMarshal"},"ash-amphitheater":{floor:"ashFloor",hazard:"ember-vents",boss:"riftColossus"},"alien-vault":{floor:"vaultFloor",hazard:"phase-lines",boss:"knifeChoir"}
};
const layouts=["ring-bridge","cross-court","offset-vault"];
function carve(tiles,w,x,y,kind){if(x>0&&y>0&&x<w-1&&y<tiles.length/w-1)tiles[y*w+x]={x,y,kind,blocked:false}}
function reachable(map,a,b,pass=null){const w=map.width,h=map.height,q=[a],seen=new Set([`${a.x},${a.y}`]);while(q.length){const p=q.shift();if(p.x===b.x&&p.y===b.y)return true;for(const[dX,dY]of[[1,0],[-1,0],[0,1],[0,-1]]){const x=p.x+dX,y=p.y+dY,k=`${x},${y}`,t=map.tiles[y*w+x];if(x<0||y<0||x>=w||y>=h||seen.has(k)||(t?.blocked&&!(pass&&pass(t))))continue;seen.add(k);q.push({x,y})}}return false}
// Release 735 (deep-dungeons.ts DEEP_PLACEMENT 2): the terrain-hazard pass treats sealed gates as open, so what lies behind the
// final gate is protected and its corridor kept dry too. Dungeons generated before keep version 1's pass (the gate shut).
const gateTile=t=>!!t&&(t.kind==="sealedGate"||!!t.gateId);
// Crossing variety (crossing-variety.ts; a map with a `crossingPlan`): the hazard and merchant passes keep what they protect reachable
// on foot, so a chasm's abyss or a bog's lava never counts as floor and a step up is at most one level, a drop at most FOOT_DROP.
// Maps without a plan keep reachable() above, as they were.
const FOOT_DROP=2;
export function footFlood(map,a,pass=null,goal=-1){const w=map.width,h=map.height,T=map.tiles,seen=new Uint8Array(w*h),ax=Math.floor(a.x),ay=Math.floor(a.y),q=[ay*w+ax];if(ax<0||ay<0||ax>=w||ay>=h)return seen;seen[q[0]]=1;for(let k=0;k<q.length;k++){const i=q[k];if(i===goal)return seen;const x=i%w,y=(i-x)/w,from=T[i];for(const[dX,dY]of CARDINAL_DIRECTIONS){const nx=x+dX,ny=y+dY,j=ny*w+nx,t=T[j];if(nx<0||ny<0||nx>=w||ny>=h||seen[j]||!t||(t.blocked&&!(pass&&pass(t)))||LETHAL_KINDS.has(t.kind)||t.chasm||t.pit)continue;const rise=(Number(t.elev)||0)-(Number(from?.elev)||0);if(rise>1||-rise>FOOT_DROP)continue;seen[j]=1;q.push(j)}}return seen}
function footReachable(map,a,b,pass=null){const g=Math.floor(b.y)*map.width+Math.floor(b.x);return footFlood(map,a,pass,g)[g]===1}
const reachFor=(map)=>map?.crossingPlan||map?.annexFloor?.kind==="wending"/* the Wending Deep (deep-annex.ts WENDING): its floors prove their ways on foot too */?footReachable:reachable;
export function arenaEligible(seed,rx,ry,kind="persistent"){return hashSeed(`${seed}:arena-cadence:${kind}:${rx}:${ry}`)%1000<(kind==="temporary"?18:7)}
export function generateBespokeArena(seed,id,{kind="persistent",family=null,cleared=false}={}){const r=rng(`${seed}:arena:v1:${id}`),f=family||pick(r,ARENA_FAMILIES),rule=FAMILY_RULES[f],layout=pick(r,layouts),width=36,height=30,tiles=[];for(let y=0;y<height;y++)for(let x=0;x<width;x++)tiles.push({x,y,kind:"void",blocked:true});const room=(x0,y0,x1,y1)=>{for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++)carve(tiles,width,x,y,rule.floor)};room(14,23,21,28);room(8,8,27,21);if(layout==="ring-bridge"){room(4,11,31,16);room(15,4,20,25)}else if(layout==="cross-court"){room(3,13,32,17);room(16,3,20,26)}else{room(5,7,16,18);room(19,11,30,22);room(14,14,22,18)}for(let y=18;y<=24;y++)room(16,y,19,y);const entry={x:18,y:27},objective={x:18,y:11},exit={x:18,y:27},map={seed,id,recipe:"bespoke-arena",arena:true,arenaKind:kind,family,arenaFamily:f,name:f.replaceAll("-"," ").replace(/\b\w/g,c=>c.toUpperCase()),identity:`${kind} bespoke arena`,width,height,tiles,entry,objective,exit,layout,objects:[{id:"arena-exit",kind:"exit",x:exit.x,y:exit.y,state:"open",actions:["exit"]},{id:"arena-recovery",kind:"deepAnchor",x:entry.x+2,y:entry.y,state:"active",actions:["recover"]}],enemySpawns:cleared?[]:[{id:`${id}:boss`,kind:rule.boss,x:objective.x,y:objective.y,boss:true,worldBoss:true,arenaId:id}],diagnostic:{family:f,layout,size:"bounded",hazardPackage:rule.hazard,reachable:false,kind}};map.diagnostic.reachable=reachable(map,entry,objective)&&reachable(map,objective,exit);return annotateDungeon(map,{classification:"bounded-arena",discoveryEnabled:false,generatorVersion:1,sizeProfile:"arena"})}
export function arenaDescriptor(map){return{family:map.arenaFamily,layout:map.layout,size:`${map.width}x${map.height}`,hazardPackage:map.diagnostic?.hazardPackage,lifecycle:map.arenaKind,traversalValidation:map.diagnostic?.reachable===true?"pass":"fail"}}

const GRAMMARS={hollow:["cross","loop","offset","hub"],cistern:["reservoir-ring","split-bridge","offset-channel","hub"],kiln:["heat-lanes","furnace-loop","offset-forge","cross-vents"]};
function line(tiles,w,x0,y0,x1,y1,kind="floor"){for(let y=Math.min(y0,y1);y<=Math.max(y0,y1);y++)for(let x=Math.min(x0,x1);x<=Math.max(x0,x1);x++)carve(tiles,w,x,y,kind)}
const ECOLOGIES={
 hollow:[["ashling","hunter"],["veilMoth","ambusher"],["coilStalker","skirmisher"],["rootBrute","blocker"]],
 cistern:[["rootBrute","blocker"],["coilStalker","hunter"],["veilMoth","ambusher"],["ashling","keeper"]],
 kiln:[["glassMite","ambusher"],["sparkWarden","ranged"],["cinderWisp","ranged"],["ashenHound","hunter"]],
 threefold:[["rootBrute","blocker"],["sparkWarden","ranged"],["coilStalker","hunter"],["veilMoth","ambusher"]],
 descent:[["ashenHound","hunter"],["coilStalker","skirmisher"],["hollowMarshal","keeper"],["cinderWisp","ranged"]],
 loop:[["veilMoth","ambusher"],["glassMite","keeper"],["sparkWarden","ranged"],["coilStalker","hunter"]],
 flooded:[["coilStalker","hunter"],["rootBrute","blocker"],["veilMoth","ambusher"],["voidSentinel","ranged"]],
 fortress:[["ashling","keeper"],["ashenHound","hunter"],["rootBrute","blocker"],["sparkWarden","ranged"]],
};
export const DUNGEON_ACTIVE_CAP={normal:7,infested:9};
function tileHasSpace(map,t){let n=0;for(let y=t.y-1;y<=t.y+1;y++)for(let x=t.x-1;x<=t.x+1;x++)if(!map.tiles[y*map.width+x]?.blocked)n++;return n>=6}
const CARDINAL_DIRECTIONS=[[1,0],[0,1],[-1,0],[0,-1]];
export function populateDungeonTerrainHazards(map){
 if(!map||map.arena||map.terrainHazardVersion)return map;
 const identity=map.levelStableId||map.id,tiles=map.tiles||[],pass=map.deepPlacement>=2?gateTile:null,entry=map.entry||map.objects?.find(q=>q.kind==="exit")||tiles.find(q=>!q.blocked)||{x:0,y:0},allPoints=[entry,...(map.objects||[]),...(map.objectives||[]),...(map.enemySpawns||[]),...(Array.isArray(map.keepWalk)?map.keepWalk:[])/* (2026-12-22) a relic's annex threshold (game.ts loadArea, `annexWay`): kept clear and reachable like an object */].filter(q=>Number.isFinite(q?.x)&&Number.isFinite(q?.y)),baseline=new Set(),queue=[entry];while(queue.length){const p=queue.shift(),key=`${p.x},${p.y}`,bt=map.tiles[p.y*map.width+p.x];if(baseline.has(key)||p.x<0||p.y<0||p.x>=map.width||p.y>=map.height||(bt?.blocked&&!(pass&&pass(bt))))continue;baseline.add(key);for(const[dx,dy]of CARDINAL_DIRECTIONS)queue.push({x:p.x+dx,y:p.y+dy})}const protectedPoints=allPoints.filter(q=>baseline.has(`${Math.floor(q.x)},${Math.floor(q.y)}`)),existing=tiles.filter(q=>["canyon","dungeonWater"].includes(q.kind)),roll=hashSeed(`${identity}:terrain-hazards:v2`),eligible=existing.length===0&&roll%100<(map.deepDungeon?82:68);
 if(eligible){
  const hazardKind=map.recipe==="cistern"||map.archetype==="flooded"||roll%5===0?"dungeonWater":"canyon",environment=hazardKind==="dungeonWater"?"river":"canyon",useBridge=map.deepDungeon&&roll%3!==0,shape=useBridge?(roll%2?[-2,-1,0,1,2].map(dx=>[dx,0]):[-2,-1,0,1,2].map(dy=>[0,dy])):roll%2?[[0,0],[1,0],[0,1],[1,1]]:[[0,0],[1,0],[-1,0],[0,1],[0,-1]],candidates=tiles.filter(t=>!t.blocked&&!t.environment&&!['bridge','sealedGate'].includes(t.kind)&&Math.hypot(t.x-entry.x,t.y-entry.y)>=7&&tileHasSpace(map,t)&&protectedPoints.every(q=>Math.hypot(t.x-q.x,t.y-q.y)>=3.5)).sort(byHash((a) => `${identity}:terrain-site:${a.x}:${a.y}`));
  for(const center of candidates){const cells=shape.map(([dx,dy])=>tiles[(center.y+dy)*map.width+center.x+dx]).filter(Boolean);if(cells.length!==shape.length||cells.some(t=>t.blocked||t.environment||['bridge','sealedGate'].includes(t.kind))||cells.some(t=>protectedPoints.some(q=>Math.hypot(t.x-q.x,t.y-q.y)<2.5)))continue;const prior=cells.map(t=>({...t}));for(const tile of cells)Object.assign(tile,{kind:hazardKind,environment,blocked:true,pit:hazardKind==="canyon",waterDepth:hazardKind==="dungeonWater"?"deep":undefined,optionalUnderwater:hazardKind==="dungeonWater"});if(useBridge){const bridge=cells[Math.floor(cells.length/2)];Object.assign(bridge,{kind:"bridge",environment:undefined,blocked:false,pit:false,bridgeOver:environment,permanent:true})}const reach=reachFor(map),allReachable=protectedPoints.every(q=>reach(map,entry,q,pass));if(allReachable)break;for(let i=0;i<cells.length;i++)map.tiles[cells[i].y*map.width+cells[i].x]=prior[i]}
 }
 const hazards=map.tiles.filter(q=>["canyon","dungeonWater"].includes(q.kind)),bridges=map.tiles.filter(q=>q.kind==="bridge");map.terrainHazardVersion=2;map.diagnostic={...(map.diagnostic||{}),terrainHazardTiles:hazards.length,terrainHazardTypes:[...new Set(hazards.map(q=>q.kind))],bridgeTiles:bridges.length,terrainHazardRule:"visible-lethal-preserved-route"};return map;
}
export function populateDungeonMerchant(map){
 if(!map||map.arena||map.merchantVersion)return map;const identity=map.levelStableId||map.id,existing=(map.objects||[]).find(q=>q.kind==="shelterMerchant"),roll=hashSeed(`${identity}:dungeon-merchant:v1`);if(!existing&&roll%100<24){const entry=map.entry||map.tiles.find(q=>!q.blocked),reserved=[entry,...(map.objects||[]),...(map.enemySpawns||[])].filter(q=>Number.isFinite(q?.x)&&Number.isFinite(q?.y)),candidates=map.tiles.filter(t=>!t.blocked&&!t.environment&&!['bridge','sealedGate'].includes(t.kind)&&Math.hypot(t.x-entry.x,t.y-entry.y)>=6&&reserved.every(q=>Math.hypot(t.x-q.x,t.y-q.y)>=3)).sort(byHash((a) => `${identity}:merchant-site:${a.x}:${a.y}`)),site=candidates.find(t=>reachFor(map)(map,entry,t));if(site)(map.objects||=[]).push({id:`dungeon-merchant:${identity}`,kind:"shelterMerchant",name:["The Vault Peddler","Ilex of the Lower Roads","The Lantern Delver"][roll%3],role:"Dungeon relic broker",x:site.x,y:site.y,state:"calm",actions:["speak","trade"],shopProfile:"dungeon-relics"})}map.merchantVersion=1;map.diagnostic={...(map.diagnostic||{}),dungeonMerchant:!!(map.objects||[]).find(q=>q.kind==="shelterMerchant")};return map;
}
export function populateDungeonHazards(map,{deep=!!map.deepDungeon}={}){
 if(!map||map.arena||map.hazardVersion)return map;
 const identity=map.levelStableId||map.id,objects=map.objects||=[],entry=map.entry||objects.find(q=>q.kind==="exit")||map.tiles.find(t=>!t.blocked)||{x:0,y:0},authored=objects.filter(q=>q.kind==="trap"),protectedPoints=[entry,...objects.filter(q=>q.kind!=="trap"),...(map.objectives||[]),...(map.enemySpawns||[]).filter(q=>q.boss||["gateWarden","objectiveGuardian","finalBoss"].includes(q.dungeonRole))].filter(q=>Number.isFinite(q?.x)&&Number.isFinite(q?.y)),size=String(map.sizeProfile||map.diagnostic?.sizeCategory||"standard"),bonus=size==="extended"?2:size==="compact"?0:1,target=Math.max(authored.length,(deep?5:2)+bonus+hashSeed(`${identity}:hazard-count:v1`)%2),used=[...authored];
 const candidates=map.tiles.filter(t=>!t.blocked&&!t.environment&&!['bridge','sealedGate','dungeonWater','canyon'].includes(t.kind)&&Math.hypot(t.x-entry.x,t.y-entry.y)>=6&&tileHasSpace(map,t)&&protectedPoints.every(q=>Math.hypot(t.x-q.x,t.y-q.y)>=3)&&used.every(q=>Math.hypot(t.x-q.x,t.y-q.y)>=3)).sort(byHash((a) => `${identity}:hazard:${a.x}:${a.y}`));
 for(let cursor=0;used.length<target&&cursor<candidates.length;cursor++){
  const t=candidates[cursor];if(used.some(q=>Math.hypot(t.x-q.x,t.y-q.y)<3))continue;
  const index=used.length,roll=hashSeed(`${identity}:hazard-kind:${index}`),kiln=map.recipe==="kiln",trapType=kiln||roll%3===0?"fire":"spikes",direction=CARDINAL_DIRECTIONS[hashSeed(`${identity}:hazard-direction:${index}`)%CARDINAL_DIRECTIONS.length],tempo=hashSeed(`${identity}:hazard-tempo:${index}`)%3;
  const trap={id:`${identity}:hazard:${index}`,kind:"trap",trapType,x:t.x,y:t.y,dirX:direction[0],dirY:direction[1],phase:"armed",timer:0,hits:{},clue:trapType==="fire"?"scorch":"seams",warningDuration:[.9,.72,.58][tempo],activeDuration:trapType==="fire"?[.42,.55,.68][tempo]:[.34,.45,.56][tempo],recoveryDuration:[1.9,1.55,1.3][tempo],damage:(deep?16:13)+tempo*2,range:trapType==="fire"?3+(roll%2):undefined,radius:trapType==="spikes"?.68+(roll%3)*.08:undefined};
  objects.push(trap);used.push(trap);
 }
 map.objects=objects;map.hazardVersion=1;map.diagnostic={...(map.diagnostic||{}),hazardCount:used.length,hazardTypes:[...new Set(used.map(q=>q.trapType))],hazardCadence:deep?"deep-variable":"ordinary-variable"};return map;
}
export function populateDungeonEncounters(map,{deep=!!map.deepDungeon,monsterPack=false}={}){
 if(!map||map.arena)return map;
 populateDungeonTerrainHazards(map);populateDungeonMerchant(map);populateDungeonHazards(map,{deep});
 if(map.encounterVersion)return map;
 const identity=map.levelStableId||map.id,packed=!!monsterPack,profile=hashSeed(`${map.seed}:encounters:v1:${identity}`)%100<8?"infested":"normal",existing=map.enemySpawns||[],entry=map.entry||map.objects?.find(q=>q.kind==="exit")||map.tiles.find(t=>!t.blocked)||{x:0,y:0},reserved=[entry,...(map.objects||[]),...existing].filter(q=>Number.isFinite(q?.x)&&Number.isFinite(q?.y));
 const walk=map.crossingPlan?footFlood(map,entry):null/* crossing variety: only where she can walk */,candidates=map.tiles.filter(t=>!t.blocked&&!t.environment&&!["bridge","sealedGate","dungeonWater"].includes(t.kind)&&(!walk||walk[t.y*map.width+t.x]===1)&&Math.hypot(t.x-entry.x,t.y-entry.y)>=5&&tileHasSpace(map,t)&&reserved.every(q=>Math.hypot(t.x-q.x,t.y-q.y)>=2.25)).sort((a,b)=>(hashSeed(`${identity}:${a.x}:${a.y}`)-hashSeed(`${identity}:${b.x}:${b.y}`)));
 const baseEcology=ECOLOGIES[map.archetype]||ECOLOGIES[map.recipe]||ECOLOGIES.hollow,ecologyKey=ECOLOGIES[map.archetype]?map.archetype:ECOLOGIES[map.recipe]?map.recipe:"hollow",bonus=packed?(profile==="infested"?PACK_DENSITY.infestedBonus:deep?PACK_DENSITY.deepBonus:PACK_DENSITY.ordinaryBonus):0,target=(profile==="infested"?(deep?24:16):(deep?12+hashSeed(`${identity}:density`)%4:8+hashSeed(`${identity}:density`)%3))+bonus,ecology=(map.encounterRoster&&rosterEcology(map.encounterRoster,packed))||(packed?[...baseEcology,...(PACK_ECOLOGY_ADDITIONS[ecologyKey]||[])]:baseEcology),kindKey=packed?`${identity}:pack-v${MONSTER_PACK_VERSION}:kind`:`${identity}:kind`,groups=[],used=[];
 for(let i=existing.length,cursor=0;i<target&&cursor<candidates.length;cursor++){
  const t=candidates[cursor];if(used.some(q=>Math.hypot(q.x-t.x,q.y-t.y)<1.5))continue;used.push(t);
  const [kind,role]=ecology[hashSeed(`${kindKey}:${i}`)%ecology.length],groupId=`${identity}:group:${Math.floor(i/3)}`,traits=[];
  if(hashSeed(`${identity}:trait:${i}`)%7===0)traits.push(role==="hunter"?"swift":role==="blocker"?"plated":role==="ranged"?"farcasting":"keen");
  existing.push({id:`${identity}:encounter:${i}`,kind,x:t.x,y:t.y,traits,dungeonRole:role,encounterGroup:groupId,encounterSpawn:true});
  let group=groups.find(q=>q.id===groupId);if(!group){group={id:groupId,role,enemyIds:[],activationRadius:profile==="infested"?9:8};groups.push(group)}group.enemyIds.push(`${identity}:encounter:${i}`);
  i++;
 }
 map.enemySpawns=existing;map.encounterVersion=1;map.monsterPack=packed?MONSTER_PACK_VERSION:0;map.encounterProfile=profile;map.encounterGroups=groups;map.activeEnemyCap=packed?PACK_DENSITY.activeCap[profile]:DUNGEON_ACTIVE_CAP[profile];map.diagnostic={...(map.diagnostic||{}),monsterPack:map.monsterPack,encounterProfile:profile,encounterRecords:groups.length,totalPopulation:existing.length,activeEnemyCap:map.activeEnemyCap};
 return map;
}
export function generateVariedDungeon(seed,id,recipe="hollow"){const r=rng(`${seed}:ordinary-v3:${id}`),width=28,height=28,tiles=[];for(let y=0;y<height;y++)for(let x=0;x<width;x++)tiles.push({x,y,kind:"wall",blocked:true,detail:(x+y)%4});const grammar=pick(r,GRAMMARS[recipe]||GRAMMARS.hollow),variant=hashSeed(`${seed}:${id}:mask`)%4,entry={x:4,y:23},exit=entry,guardian={x:22,y:5};line(tiles,width,3,21,8+variant,25);line(tiles,width,5+variant%2,5,9+variant,23);line(tiles,width,7,5+variant%2,guardian.x,9+variant%2);if(grammar.includes("loop")||grammar.includes("ring")){line(tiles,width,9,15+variant%2,22+variant%2,20);line(tiles,width,20+variant%2,7,24,20);line(tiles,width,8,16,22,18+variant%2)}else if(grammar.includes("hub")||grammar.includes("cross")){line(tiles,width,8,12+variant%2,23,17+variant%2);line(tiles,width,13+variant%3,7,18+variant%2,23)}else if(grammar.includes("split")){line(tiles,width,8,11+variant%2,22,15);line(tiles,width,8,18,22+variant%2,21);line(tiles,width,20+variant%2,12,24,21)}else{line(tiles,width,9+variant%2,10,17+variant,14+variant%2);line(tiles,width,15,10,19+variant%2,23);line(tiles,width,17,6,24,10+variant%2)}line(tiles,width,guardian.x-2,guardian.y-2,guardian.x+2,guardian.y+2);const visualFloor=`${recipe}Floor`,visualWall=`${recipe}Wall`;for(const tile of tiles)tile.kind=tile.blocked?visualWall:visualFloor;const open=tiles.filter(t=>!t.blocked),at=n=>open[Math.min(open.length-1,Math.floor(n*open.length))],branchCount=grammar.includes("hub")?3:grammar.includes("split")||grammar.includes("offset")?2:1,loopCount=grammar.includes("loop")||grammar.includes("ring")?1:0,hazard=recipe==="kiln"?"vent-chain":recipe==="cistern"?"bounded-channel":"signal-spikes",objects=[{id:"dungeon-exit",kind:"exit",x:entry.x,y:entry.y,state:"open",actions:["exit"]},{id:"dungeon-chest",kind:"chest",x:guardian.x-2,y:guardian.y,state:"closed",actions:["open"],rewardSource:`${recipe}-cache`}];if(recipe==="kiln")objects.push({id:"kiln-vent",kind:"trap",trapType:"fire",x:at(.55).x,y:at(.55).y,dirX:1,dirY:0,phase:"armed",timer:0,hits:{},clue:"scorch"});else objects.push({id:`${recipe}-trap`,kind:"trap",trapType:"spikes",x:at(.55).x,y:at(.55).y,phase:"armed",timer:0,hits:{},clue:"seams"});const map={seed,id,recipe,name:{hollow:"Hollow Relay",cistern:"Root-Sunk Cistern",kiln:"Glass Kiln"}[recipe],identity:"ordinary crossing",danger:"measured",width,height,tiles,entry,objects,enemySpawns:[{id:`${id}:resident:0`,kind:"ashling",x:at(.22).x,y:at(.22).y},{id:`${id}:resident:1`,kind:recipe==="kiln"?"sparkWarden":"rootBrute",x:at(.7).x,y:at(.7).y},{id:"ordinary-guardian",kind:"hollowMarshal",x:guardian.x,y:guardian.y,boss:true,dungeonRole:"gateWarden"}],diagnostic:{family:recipe,layoutGrammar:grammar,maskVariant:variant,sizeCategory:grammar.includes("loop")?"extended":grammar.includes("hub")?"medium":"short",branchCount,loopCount,hazardPackage:hazard,visualIdentity:`${recipe}-masonry`,guardianPackage:"marshal",shortcutType:loopCount?"return-loop":"none",traversalValidation:"pending"}};populateDungeonTerrainHazards(map);map.diagnostic.traversalValidation=reachable(map,entry,guardian)?"pass":"fail";return annotateDungeon(populateDungeonEncounters(map),{generatorVersion:3,sizeProfile:"legacy-standard"})}

function carveRoom(tiles,w,h,cx,cy,radius,kind="floor"){for(let y=Math.max(1,cy-radius);y<=Math.min(h-2,cy+radius);y++)for(let x=Math.max(1,cx-radius);x<=Math.min(w-2,cx+radius);x++)carve(tiles,w,x,y,kind)}
function connectRooms(tiles,w,a,b,kind="floor"){const horizontalFirst=(a.x+a.y+b.x+b.y)%2===0;if(horizontalFirst){line(tiles,w,a.x,a.y,b.x,a.y,kind);line(tiles,w,b.x,a.y,b.x,b.y,kind)}else{line(tiles,w,a.x,a.y,a.x,b.y,kind);line(tiles,w,a.x,b.y,b.x,b.y,kind)}}
export function generateUnifiedDungeon(seed,id,recipe="hollow",options={}){
 const requested=String(options.sizeProfile||""),derived=["compact","standard","extended"][hashSeed(`${seed}:${id}:size`)%3],sizeProfile=DUNGEON_SIZE_PROFILES[requested]?requested:derived,profile=DUNGEON_SIZE_PROFILES[sizeProfile],suppliedVariant=Number(options.variant),variant=Math.max(0,Math.floor(options.variant!==undefined&&Number.isFinite(suppliedVariant)?suppliedVariant:hashSeed(`${seed}:${id}:variant`)%997)),r=rng(`${seed}:ordinary-v4:${id}:${recipe}:${sizeProfile}:v${variant}`),width=profile.width,height=profile.height,tiles=[];
 const wallKind=`${recipe}Wall`;for(let y=0;y<height;y++)for(let x=0;x<width;x++)tiles.push({x,y,kind:wallKind,blocked:true,detail:(x+y+variant)%4});
 const floorKind=`${recipe}Floor`,entry={x:4,y:height-5},guardian={x:width-6,y:5},rooms=[entry];
 for(let i=1;i<profile.routeRooms-1;i++){const progress=i/(profile.routeRooms-1),band=i%2===0?0.68:0.3,jitter=(r()-.5)*.28;rooms.push({x:Math.max(5,Math.min(width-6,Math.round(width*(band+jitter)))),y:Math.max(5,Math.min(height-6,Math.round((height-5)*(1-progress)+3*progress)))})}
 rooms.push(guardian);for(const room of rooms)carveRoom(tiles,width,height,room.x,room.y,2+(variant+room.x)%2,floorKind);for(let i=1;i<rooms.length;i++)connectRooms(tiles,width,rooms[i-1],rooms[i],floorKind);
 const branches=[];for(let i=0;i<profile.branchRooms;i++){const anchor=rooms[1+(i*2)%Math.max(1,rooms.length-2)],side=i%2?-1:1,room={x:Math.max(5,Math.min(width-6,anchor.x+side*(6+Math.floor(r()*5)))),y:Math.max(5,Math.min(height-6,anchor.y+Math.floor((r()-.5)*9)))};branches.push(room);carveRoom(tiles,width,height,room.x,room.y,2,floorKind);connectRooms(tiles,width,anchor,room,floorKind)}
 const loopCount=sizeProfile==="extended"?2:sizeProfile==="standard"?1:variant%3===0?1:0;for(let i=0;i<loopCount;i++)connectRooms(tiles,width,rooms[1+i],rooms[Math.max(2,rooms.length-2-i)],floorKind);
 carveRoom(tiles,width,height,guardian.x,guardian.y,3,floorKind);const open=tiles.filter(q=>!q.blocked),at=n=>open[Math.min(open.length-1,Math.floor(n*open.length))],objects=[{id:"dungeon-exit",kind:"exit",x:entry.x,y:entry.y,state:"open",actions:["exit"]},{id:"dungeon-chest",kind:"chest",x:guardian.x-2,y:guardian.y,state:"closed",actions:["open"],rewardSource:`${recipe}-cache`}],hazardAt=branches[0]||rooms[Math.floor(rooms.length/2)];
 if(recipe==="kiln")objects.push({id:"kiln-vent",kind:"trap",trapType:"fire",x:hazardAt.x,y:hazardAt.y,dirX:1,dirY:0,phase:"armed",timer:0,hits:{},clue:"scorch"});else objects.push({id:`${recipe}-trap`,kind:"trap",trapType:"spikes",x:hazardAt.x,y:hazardAt.y,phase:"armed",timer:0,hits:{},clue:"seams"});
 if(recipe==="cistern"){const water=branches[1]||rooms[2];for(let y=water.y-1;y<=water.y+1;y++)for(let x=water.x-1;x<=water.x+1;x++){const index=y*width+x;if(tiles[index]&&!tiles[index].blocked)tiles[index]={...tiles[index],kind:"dungeonWater",environment:"river",blocked:true,waterDepth:"shallow",optionalUnderwater:true}}connectRooms(tiles,width,rooms[2],rooms[3]||guardian,"bridge")}
 const map={seed,id,recipe,name:{hollow:"Hollow Relay",cistern:"Root-Sunk Cistern",kiln:"Glass Kiln"}[recipe]||"Corridor Dungeon",identity:"deterministic exploration dungeon",danger:"measured",width,height,tiles,entry,exit:entry,objects,enemySpawns:[{id:`${id}:resident:0`,kind:"ashling",x:at(.2).x,y:at(.2).y},{id:`${id}:resident:1`,kind:recipe==="kiln"?"sparkWarden":"rootBrute",x:at(.62).x,y:at(.62).y},{id:`${id}:guardian`,kind:"hollowMarshal",x:guardian.x,y:guardian.y,boss:true,dungeonRole:"gateWarden"}],generatorVersion:ORDINARY_GENERATOR_VERSION,sizeProfile,variant,diagnostic:{family:recipe,layoutGrammar:"chunked-spine",maskVariant:variant,sizeCategory:sizeProfile,branchCount:branches.length,loopCount,hazardPackage:recipe==="kiln"?"vent-chain":recipe==="cistern"?"bounded-channel":"signal-spikes",visualIdentity:`${recipe}-masonry`,guardianPackage:"marshal",shortcutType:loopCount?"return-loop":"none"}};
 populateDungeonTerrainHazards(map);return annotateDungeon(populateDungeonEncounters(map),{generatorVersion:ORDINARY_GENERATOR_VERSION,sizeProfile});
}

// The Skylands on islands (Tim, 2026-11-30: "Each Skyland becomes several linked floating islands (3-5): hops between them, a fight
// per island or per stage, a reward chest on the final island"). A run named with `:v2` (skylands.ts SKY_ISLES) is laid out here
// instead of generateBespokeArena: `islands` round islands of cloud on a `cols`×`rows` grid of `cell`-tile cells, joined in a chain
// by `bridge`-wide cloud bridges over open sky, the chain winding from a bottom cell (a simple path, chosen by hash). Island 0 holds
// the way back down (`arena-exit`) where you arrive; the last holds the chest (sealed until the run is cleared) and a second way
// down (`sky-way-down`). Every tile of an island carries `skyIsle` (its index; bridges -1). Pure and bounded: one map of
// (cols·cell + 2·pad) × (rows·cell + 2·pad) tiles, at most 5 islands.
export function skyIslePaths(cols, rows, n) {
  const out = [], seen = new Set(), walk = (path) => { if (path.length === n) { out.push(path.slice()); return; } const [c, r] = path[path.length - 1];
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, -1], [0, 1]]) { const q = [c + dc, r + dr], k = `${q[0]},${q[1]}`; if (q[0] < 0 || q[1] < 0 || q[0] >= cols || q[1] >= rows || seen.has(k)) continue; seen.add(k); path.push(q); walk(path); path.pop(); seen.delete(k); } };
  for (let c = 0; c < cols; c++) { const k = `${c},${rows - 1}`; seen.add(k); walk([[c, rows - 1]]); seen.delete(k); }
  return out;
}
export function generateSkyIslands(seed, id, { islands = 3, cleared = false, layout } = {}) {
  const L = layout, n = Math.max(2, Math.min(L.cols * L.rows, islands)), r = rng(`${seed}:sky-isles:v1:${id}`), f = pick(r, ARENA_FAMILIES), rule = FAMILY_RULES[f];
  const width = L.cols * L.cell + 2 * L.pad, height = L.rows * L.cell + 2 * L.pad, tiles = [];
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) tiles.push({ x, y, kind: "void", blocked: true });
  const paths = skyIslePaths(L.cols, L.rows, n), path = paths[hashSeed(`${seed}:sky-isles:path:v1:${id}`) % paths.length];
  const centre = ([c, row]) => ({ x: L.pad + c * L.cell + (L.cell >> 1), y: L.pad + row * L.cell + (L.cell >> 1) });
  const isles = path.map((cell, k) => {
    const c = centre(cell), open = [];
    for (let dy = -Math.ceil(L.ry); dy <= Math.ceil(L.ry); dy++) for (let dx = -Math.ceil(L.rx); dx <= Math.ceil(L.rx); dx++) {
      const x = c.x + dx, y = c.y + dy, e = (dx / L.rx) ** 2 + (dy / L.ry) ** 2, j = ((hashSeed(`${seed}:sky-isles:edge:v1:${id}:${x},${y}`) % 1000) / 1000 - .6) * 2 * L.edge; // a ragged rim
      if (x < 1 || y < 1 || x >= width - 1 || y >= height - 1 || (e > 1 + j && !(dx === 0 || dy === 0) ) || e > 1.05) continue;
      tiles[y * width + x] = { x, y, kind: rule.floor, blocked: false, skyIsle: k }; open.push({ x, y });
    }
    return { k, x: c.x, y: c.y, open };
  });
  for (let k = 1; k < n; k++) { // the bridges, over open sky only
    const a = isles[k - 1], b = isles[k], h = a.y === b.y;
    for (let t = 0; t <= Math.abs(h ? b.x - a.x : b.y - a.y); t++) for (let w = 0; w < L.bridge; w++) {
      const x = h ? Math.min(a.x, b.x) + t : a.x + w, y = h ? a.y + w : Math.min(a.y, b.y) + t, i = y * width + x;
      if (tiles[i].blocked) tiles[i] = { x, y, kind: rule.floor, blocked: false, skyIsle: -1, skyBridge: true };
    }
  }
  const dir = (k) => { const a = isles[Math.max(0, k - 1)], b = isles[k]; return k ? { x: Math.sign(b.x - a.x), y: Math.sign(b.y - a.y) } : { x: 0, y: -1 }; };
  const first = isles[0], last = isles[n - 1], d = dir(n - 1), side = { x: -d.y, y: d.x }, entry = { x: first.x, y: first.y + 3 };
  for (const q of isles) { const dd = dir(q.k); q.landing = q.k ? { x: q.x - dd.x * 2, y: q.y - dd.y * 2 } : { x: entry.x, y: entry.y - 1 }; // where the cloud sets you down: the near side
    const room = (d) => q.open.filter((t) => Math.hypot(t.x - q.landing.x, t.y - q.landing.y) >= d), far = q.k ? [] : room(L.arrive); q.open = far.length >= 6 ? far : room(L.clear); } // the first island's round stands back from where you arrive
  const chest = { x: last.x + d.x * 3, y: last.y + d.y * 3 }, down = { x: last.x + side.x * 2 - d.x, y: last.y + side.y * 2 - d.y };
  last.open = last.open.filter((t) => Math.hypot(t.x - chest.x, t.y - chest.y) >= 1.5 && Math.hypot(t.x - down.x, t.y - down.y) >= 1.5);
  const objects = [
    { id: "arena-exit", kind: "exit", x: entry.x, y: entry.y, state: "open", actions: ["exit"] },
    { id: "arena-recovery", kind: "deepAnchor", x: entry.x + 2, y: entry.y - 1, state: "active", actions: ["recover"] },
    { id: "sky-way-down", kind: "exit", name: "The way down", skyFinal: true, x: down.x, y: down.y, state: "open", actions: ["exit"] },
    { id: "sky-chest", kind: "chest", name: "Skyland Chest", skyChest: true, rewardSource: "skyland-chest", x: chest.x, y: chest.y, state: "sealed", actions: ["open"] },
  ];
  const map = { seed, id, recipe: "bespoke-arena", arena: true, arenaKind: "temporary", family: null, arenaFamily: f, name: f.replaceAll("-", " ").replace(/\b\w/g, (c) => c.toUpperCase()), identity: "temporary sky islands",
    width, height, tiles, entry, objective: { x: last.x, y: last.y }, exit: entry, layout: "sky-isles", objects,
    skyIsles: isles.map((q) => ({ k: q.k, x: q.x, y: q.y, landing: q.landing, open: q.open })),
    enemySpawns: cleared ? [] : [{ id: `${id}:boss`, kind: rule.boss, x: last.x, y: last.y, boss: true, worldBoss: true, arenaId: id }],
    diagnostic: { family: f, layout: "sky-isles", islands: n, size: "bounded", hazardPackage: rule.hazard, reachable: false, kind: "temporary" } };
  const all = [...isles.map((q) => ({ x: q.x, y: q.y })), ...objects.map((o) => ({ x: o.x, y: o.y })), ...isles.map((q) => q.landing)];
  map.diagnostic.reachable = all.every((p) => !tiles[p.y * width + p.x]?.blocked && reachable(map, entry, p));
  return annotateDungeon(map, { classification: "bounded-arena", discoveryEnabled: false, generatorVersion: 2, sizeProfile: "arena" });
}

// Skylands v3 (skylands.ts SKY_GRAND; Tim, 2026-12-26: "more majestic, more beautiful... the sky islands are too small, no winding
// paths"). A run named `:v3` is laid out here: `islands` islands on a `cols`×`rows` grid of `cell`-tile cells (a chain winding from a
// bottom cell, as v2), each larger than v2's and standing at its own height over a sea of cloud (the void, level 0): a rim of cloud
// (`skyCloud`) round a marble terrace one level up, and on the last island the motif's set piece (a dais two up, or a bowl). The
// islands are joined in order by bowed sky-paths three tiles wide that climb by stairs; wherever walkable ground steps a level, the
// higher tile is a stair (a slope tile, `skyStair`), so every step is walkable both ways by everyone and nothing can fall: a layout
// with any step of two levels or more is laid again (`attempts`), and the flat layout (every island at one height, no terraces)
// always holds. Ground the walk cannot reach is given back to the sky. Then the dressing (layDecor below): columns and broken
// columns, winged statues, braziers, reflecting pools, an arch at each path's mouth, cloud falls off the rims and shafts of light,
// each standing thing that blocks placed only where it leaves every tile as reachable as before. Every tile of an island carries
// `skyIsle` (its index; paths -1, with `skyPath`). Pure and bounded: one 80 × 62 map, at most `attempts` + 1 layouts, a walk of the
// map for each blocking piece of dressing (at most `decor.max`). No cache.
const GRAND_FOE = Object.freeze({}); // canStep's creature: no jump, no step up, as every Skyland foe on foot
export function generateSkyIslesGrand(seed, id, { islands = 3, cleared = false } = {}) {
  const G = SKY_GRAND, n = Math.max(2, Math.min(G.grid.cols * G.grid.rows, Math.floor(Number(islands)) || 3)), r0 = rng(`${seed}:sky-grand:v3:${id}`);
  const look = SKY_LOOK_IDS[Math.floor(r0() * SKY_LOOK_IDS.length)], motif = G.motifs[Math.floor(r0() * G.motifs.length)], f = pick(r0, ARENA_FAMILIES), rule = FAMILY_RULES[f], mood = G.moods[Math.floor(r0() * G.moods.length)];
  let laid = null, attempt = 0;
  for (; attempt < G.attempts && !laid; attempt++) laid = layGrand(seed, id, n, attempt, false, motif);
  if (laid) attempt--; else { laid = layGrand(seed, id, n, 0, true, motif); attempt = -1; }
  const { tiles, W, H, isles, mouths } = laid, map = { tiles, width: W, height: H, landscape: { version: 1, biome: null, name: null } };
  const objects = [], perches = isles.map(() => []);
  const { entry, recovery, chest, down } = placeGrandWays(map, isles, mouths, motif);
  objects.push(
    { id: "arena-exit", kind: "exit", x: entry.x, y: entry.y, state: "open", actions: ["exit"] },
    { id: "arena-recovery", kind: "deepAnchor", x: recovery.x, y: recovery.y, state: "active", actions: ["recover"] },
    { id: "sky-way-down", kind: "exit", name: "The way down", skyFinal: true, x: down.x, y: down.y, state: "open", actions: ["exit"] },
    { id: "sky-chest", kind: "chest", name: "Skyland Chest", skyChest: true, rewardSource: "skyland-chest", x: chest.x, y: chest.y, state: "sealed", actions: ["open"] });
  layDecor(map, seed, id, isles, mouths, motif, objects, perches, entry, down);
  const last = isles[n - 1];
  for (const q of isles) { const far = q.k ? [] : grandOpen(map, q, objects, G.arrive); q.open = far.length >= 6 ? far : grandOpen(map, q, objects, G.clear); }
  const out = { seed, id, recipe: "bespoke-arena", arena: true, arenaKind: "temporary", family: null, arenaFamily: f, name: f.replaceAll("-", " ").replace(/\b\w/g, (c) => c.toUpperCase()), identity: "temporary sky islands",
    width: W, height: H, tiles, entry, objective: { x: last.x, y: last.y }, exit: entry, layout: "sky-grand", objects, landscape: map.landscape,
    skyIsles: isles.map((q) => ({ k: q.k, x: q.x, y: q.y, landing: q.landing, open: q.open })),
    skyGrand: { version: G.version, look, motif, attempt, levels: isles.map((q) => q.base), perches }, skyMood: mood,
    enemySpawns: cleared ? [] : [{ id: `${id}:boss`, kind: rule.boss, x: last.x, y: last.y, boss: true, worldBoss: true, arenaId: id }],
    diagnostic: { family: f, layout: "sky-grand", islands: n, size: "bounded", hazardPackage: rule.hazard, reachable: false, kind: "temporary", attempt, decor: objects.filter((o) => o.skyDecor).length } };
  const seen = grandReach(map, entry.y * W + entry.x).seen, at = (p) => seen[Math.round(p.y) * W + Math.round(p.x)] === 1;
  out.diagnostic.reachable = isles.every((q) => at(q.landing) && q.open.length >= G.minOpen && q.open.every(at)) && objects.every((o) => o.skyDecor || at(o));
  return annotateDungeon(out, { classification: "bounded-arena", discoveryEnabled: false, generatorVersion: G.version, sizeProfile: "arena" });
}
// The walk: every walkable tile reached from tile `from` by canStep's creature (so by the Wayfarer on foot too), four ways; `skip`
// treats one more tile as blocked. Returns { seen, count }.
function grandReach(map, from, skip = null) {
  const W = map.width, T = map.tiles, seen = new Uint8Array(T.length), q = new Int32Array(T.length); let head = 0, tail = 0, count = 0;
  const open = (i) => T[i] && !T[i].blocked && !(skip && skip.has(i));
  if (!open(from)) return { seen, count };
  seen[from] = 1; q[tail++] = from; count++;
  while (head < tail) { const i = q[head++], x = i % W, y = (i / W) | 0;
    for (let d = 0; d < 4; d++) { const nx = x + (d === 0 ? 1 : d === 1 ? -1 : 0), ny = y + (d === 2 ? 1 : d === 3 ? -1 : 0); if (nx < 0 || ny < 0 || nx >= W || ny >= map.height) continue; const j = ny * W + nx;
      if (seen[j] || !open(j) || !canStep(GRAND_FOE, map, W, x, y, nx, ny)) continue; seen[j] = 1; q[tail++] = j; count++; } }
  return { seen, count };
}
// One layout: the islands, their levels, the paths, the stairs. null when a step of two levels or more is left (laid again).
function layGrand(seed, id, n, attempt, flat, motif) {
  const G = SKY_GRAND, L = G.grid, I = G.isle, K = G.kinds, W = L.cols * L.cell + 2 * L.pad, H = L.rows * L.cell + 2 * L.pad, r = rng(`${seed}:sky-grand:v3:${id}:lay${attempt}`);
  const tiles = new Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) tiles[y * W + x] = { x, y, kind: "void", blocked: true, landscape: "skylands", elev: 0 };
  const lvl = new Int8Array(W * H), isle = new Int8Array(W * H).fill(-1), path = new Int8Array(W * H).fill(-1);
  const paths = skyIslePaths(L.cols, L.rows, n), chain = paths[hashSeed(`${seed}:sky-grand:path:v3:${id}:${attempt}`) % paths.length];
  let base = G.levels.start; const isles = chain.map(([c, row], k) => {
    if (k) base = flat ? G.levels.start : Math.max(G.levels.min, Math.min(G.levels.max, base + G.levels.steps[Math.floor(r() * G.levels.steps.length)]));
    if (!flat && k === n - 1 && base < G.levels.last) base = Math.min(G.levels.last, base + 1);
    const big = k === n - 1 ? I.last : 1, rx = (I.rx[0] + r() * (I.rx[1] - I.rx[0])) * big, ry = (I.ry[0] + r() * (I.ry[1] - I.ry[0])) * big;
    const x = L.pad + c * L.cell + (L.cell >> 1) + Math.round((r() * 2 - 1) * G.jitter), y = L.pad + row * L.cell + (L.cell >> 1) + Math.round((r() * 2 - 1) * G.jitter);
    const la = r() * Math.PI * 2, ld = I.lobe[0] + r() * (I.lobe[1] - I.lobe[0]), lk = I.lobeSize[0] + r() * (I.lobeSize[1] - I.lobeSize[0]); // a second lobe, so no two islands share a silhouette
    return { k, x, y, rx, ry, base, sx: (r() * 2 - 1) * I.shift, sy: (r() * 2 - 1) * I.shift, top: base, lx: Math.cos(la) * rx * ld, ly: Math.sin(la) * ry * ld, lk, square: r() < I.square, court: k < n - 1 && r() < I.court };
  });
  const lastK = n - 1;
  for (const q of isles) { // the island: cloud rim, marble, the terrace one up, the last island's set piece
    const bx = Math.abs(q.lx) + q.rx * q.lk, by = Math.abs(q.ly) + q.ry * q.lk;
    for (let y = Math.max(1, Math.floor(q.y - Math.max(q.ry, by) - 1)); y <= Math.min(H - 2, Math.ceil(q.y + Math.max(q.ry, by) + 1)); y++) for (let x = Math.max(1, Math.floor(q.x - Math.max(q.rx, bx) - 1)); x <= Math.min(W - 2, Math.ceil(q.x + Math.max(q.rx, bx) + 1)); x++) {
      const i = y * W + x, dx = x - q.x, dy = y - q.y, e = Math.min(Math.hypot(dx / q.rx, dy / q.ry), Math.hypot((dx - q.lx) / (q.rx * q.lk), (dy - q.ly) / (q.ry * q.lk))), j = ((hashSeed(`${seed}:sky-grand:edge:v3:${id}:${x},${y}`) % 1000) / 1000 - .6) * 2 * I.edge;
      if (e > 1 + j || isle[i] >= 0) continue;
      const ux = (dx - q.sx) / q.rx, uy = (dy - q.sy) / q.ry, et = q.square ? Math.max(Math.abs(ux), Math.abs(uy)) * I.squareK : Math.hypot(ux, uy); let h = q.base, kind = e > I.cloud ? K.rim : K.stone;
      if (!flat) {
        if (q.k === lastK && motif === "amphitheatre") { if (et <= I.terrace + .2 && e <= .86) { h = q.base + (et > I.dais + .08 ? 1 : 0); kind = h > q.base ? K.stone : K.inlay; } }
        else if (et <= I.terrace) { h = q.base + 1; kind = K.stone; if (q.k === lastK && et <= I.dais) { h = q.base + 2; kind = K.inlay; } else if (q.court && et <= I.terrace * I.courtK) { h = q.base; kind = K.inlay; } } // a sunken court in the terrace
      }
      isle[i] = q.k; lvl[i] = h; q.top = Math.max(q.top, h); tiles[i] = { x, y, kind, blocked: false, landscape: "skylands", elev: h, skyIsle: q.k };
    }
  }
  const mouths = [];
  for (let k = 1; k < n; k++) { // the paths, bowed to one side, level at each end and climbing between
    const A = isles[k - 1], B = isles[k], dx = B.x - A.x, dy = B.y - A.y, d = Math.hypot(dx, dy) || 1, px = -dy / d, py = dx / d, bow = (G.path.bow[0] + r() * (G.path.bow[1] - G.path.bow[0])) * d * (r() < .5 ? -1 : 1);
    const wind = r() < G.path.wind, c1x = A.x + dx / 3 + px * bow, c1y = A.y + dy / 3 + py * bow, c2x = A.x + dx * 2 / 3 + px * bow * (wind ? -1 : 1), c2y = A.y + dy * 2 / 3 + py * bow * (wind ? -1 : 1), N = Math.ceil(d * 4), line = [];
    for (let s = 0; s <= N; s++) { const t = s / N, u = 1 - t, b0 = u * u * u, b1 = 3 * u * u * t, b2 = 3 * u * t * t, b3 = t * t * t; // a cubic: a bow, or an S
      const x = Math.round(b0 * A.x + b1 * c1x + b2 * c2x + b3 * B.x), y = Math.max(1, Math.min(H - 2, Math.round(b0 * A.y + b1 * c1y + b2 * c2y + b3 * B.y))); const i = y * W + Math.max(1, Math.min(W - 2, x)); if (line[line.length - 1] !== i) line.push(i); }
    let i0 = line.findIndex((i) => isle[i] !== A.k), i1 = -1; for (let s = line.length - 1; s >= 0; s--) if (isle[line[s]] !== B.k) { i1 = s; break; }
    if (i0 < 1 || i1 < i0 || i1 >= line.length - 1) return null;
    const span = i1 - i0 + 1, climb = B.base - A.base, f0 = Math.min(G.path.flat, Math.max(0, Math.floor((span - Math.abs(climb) - 1) / 2)));
    if (span < Math.abs(climb) * 2 + 1) return null; // too short to climb gently
    for (let s = i0; s <= i1; s++) { const frac = Math.max(0, Math.min(1, (s - i0 - f0) / Math.max(1, span - 1 - 2 * f0))), h = A.base + Math.round(climb * frac), c = line[s], x0 = c % W, y0 = (c / W) | 0;
      for (let oy = -G.path.half; oy <= G.path.half; oy++) for (let ox = -G.path.half; ox <= G.path.half; ox++) { const x = x0 + ox, y = y0 + oy, i = y * W + x; if (x < 1 || y < 1 || x >= W - 1 || y >= H - 1 || isle[i] >= 0 || path[i] >= 0) continue;
        path[i] = k; lvl[i] = h; tiles[i] = { x, y, kind: K.path, blocked: false, landscape: "skylands", elev: h, skyIsle: -1, skyPath: true }; } }
    const at = (s) => ({ x: line[s] % W, y: (line[s] / W) | 0 }), dir = (s, t) => { const a = at(s), b = at(t); const l = Math.hypot(b.x - a.x, b.y - a.y) || 1; return { x: (b.x - a.x) / l, y: (b.y - a.y) / l }; };
    mouths.push({ k: B.k, from: A.k, ...at(i1 + 1), dir: dir(Math.max(0, i1 - 2), i1 + 1), line: line.slice(i0, i1 + 1) }, { k: A.k, to: B.k, out: true, ...at(i0 - 1), dir: dir(i0 - 1, Math.min(line.length - 1, i0 + 2)), line: [] });
  }
  // the stairs: where walkable ground steps up a level, the higher tile becomes a stair (a slope: walkable both ways by everyone)
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x, t = tiles[i]; if (t.blocked) continue;
    for (const [dx, dy] of dirs) { const u = tiles[i + dy * W + dx]; if (!u.blocked && lvl[i + dy * W + dx] === lvl[i] - 1) { t.slope = true; t.kind = K.stair; break; } } }
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; if (tiles[i].blocked) continue; // a step of two or more: laid again
    for (const [dx, dy] of dirs) { const j = i + dy * W + dx; if (!tiles[j].blocked && Math.abs(lvl[j] - lvl[i]) > 1) return null; } }
  { const seen = grandReach({ tiles, width: W, height: H, landscape: true }, isles[0].y * W + isles[0].x).seen; if (isles.some((q) => !seen[q.y * W + q.x])) return null; } // every island joined, or laid again
  // cropped to the islands and paths, `crop` round them: every position moves with it
  let x0 = W, y0 = H, x1 = 0, y1 = 0; for (const t of tiles) if (!t.blocked) { x0 = Math.min(x0, t.x); y0 = Math.min(y0, t.y); x1 = Math.max(x1, t.x); y1 = Math.max(y1, t.y); }
  x0 = Math.max(0, x0 - G.crop); y0 = Math.max(0, y0 - G.crop); x1 = Math.min(W - 1, x1 + G.crop); y1 = Math.min(H - 1, y1 + G.crop);
  const w2 = x1 - x0 + 1, h2 = y1 - y0 + 1, out = new Array(w2 * h2);
  for (let y = 0; y < h2; y++) for (let x = 0; x < w2; x++) { const t = tiles[(y + y0) * W + x + x0]; t.x = x; t.y = y; out[y * w2 + x] = t; }
  for (const q of isles) { q.x -= x0; q.y -= y0; }
  for (const m of mouths) { m.x -= x0; m.y -= y0; m.line = m.line.map((i) => ((i / W | 0) - y0) * w2 + (i % W) - x0); }
  return { tiles: out, W: w2, H: h2, isles, mouths };
}
// The way in, the anchor beside it, the chest and the way down (and each island's landing). The ground the walk from the way in
// cannot reach goes back to the sky first.
function placeGrandWays(map, isles, mouths, motif) {
  const W = map.width, T = map.tiles, n = isles.length, first = isles[0], last = isles[n - 1];
  const flatAt = (x, y, k = null) => { const t = T[y * W + x]; return t && !t.blocked && !t.slope && (k === null || t.skyIsle === k); };
  const inner = (x, y) => { for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const t = T[(y + dy) * W + x + dx]; if (!t || t.blocked) return false; } return true; };
  const best = (k, score, need = inner) => { let b = null, bs = -Infinity; for (const t of T) { if (t.skyIsle !== k || t.blocked || t.slope || !need(t.x, t.y)) continue; const s = score(t); if (s > bs) { bs = s; b = { x: t.x, y: t.y }; } } return b; };
  const entry = best(0, (t) => t.y * 2 - Math.abs(t.x - first.x) * 1.5 - Math.abs(t.elev - first.base) * 50) || { x: first.x, y: first.y };
  const reach = grandReach(map, entry.y * W + entry.x).seen;
  for (let i = 0; i < T.length; i++) if (!T[i].blocked && !reach[i]) T[i] = { x: T[i].x, y: T[i].y, kind: "void", blocked: true, landscape: "skylands", elev: 0 }; // given back to the sky
  first.landing = [[0, -1], [-1, 0], [1, 0], [0, 1]].map(([dx, dy]) => ({ x: entry.x + dx, y: entry.y + dy })).find((p) => { const t = T[p.y * W + p.x]; return t && !t.blocked; }) || { x: entry.x, y: entry.y - 1 }; // where you arrive (a step from the way in: it stands solid)
  for (const q of isles) if (q.k) { const m = mouths.find((v) => v.k === q.k && !v.out); const goal = m ? { x: m.x + m.dir.x * 2.5, y: m.y + m.dir.y * 2.5 } : q;
    q.landing = best(q.k, (t) => -Math.hypot(t.x - goal.x, t.y - goal.y) - Math.abs(t.elev - q.base) * 4, (x, y) => flatAt(x, y)) || { x: q.x, y: q.y }; }
  const recovery = best(0, (t) => -Math.abs(Math.hypot(t.x - entry.x, t.y - entry.y) - 2.2) - (t.y > entry.y ? 1 : 0) - (t.x === first.landing.x && t.y === first.landing.y ? 99 : 0)) || { x: entry.x + 1, y: entry.y };
  // the last island: the far side, past where its path comes in
  const m = mouths.find((v) => v.k === last.k && !v.out), dir = m ? m.dir : { x: 0, y: -1 }, far = { x: last.x + dir.x * last.rx * .8, y: last.y + dir.y * last.ry * .8 };
  const clearOf = (t) => isles.some((q) => q.landing && Math.hypot(t.x - q.landing.x, t.y - q.landing.y) < 2) ? 99 : 0; // never on (or beside) where the cloud sets you down
  const down = best(last.k, (t) => -Math.hypot(t.x - far.x, t.y - far.y) - (t.elev !== last.base ? 6 : 0) - clearOf(t)) || { x: last.x, y: last.y };
  const centre = { x: last.x + last.sx, y: last.y + last.sy };
  const chest = best(last.k, (t) => -Math.hypot(t.x - centre.x, t.y - centre.y) - (Math.hypot(t.x - down.x, t.y - down.y) < 2 ? 99 : 0) - clearOf(t) - (motif !== "amphitheatre" ? (last.top - t.elev) * 3 : 0), (x, y) => flatAt(x, y)) || { x: last.x, y: last.y };
  return { entry, recovery, chest, down };
}
// Where a round may stand on island q: its flat open ground, `clear` from where you land, clear of the things standing there.
function grandOpen(map, q, objects, clear) {
  const W = map.width, out = [];
  for (const t of map.tiles) { if (t.skyIsle !== q.k || t.blocked || t.slope || Math.hypot(t.x - q.landing.x, t.y - q.landing.y) < clear) continue;
    if (objects.some((o) => !o.skyDecor && Math.hypot(o.x - t.x, o.y - t.y) < 1.5)) continue; out.push({ x: t.x, y: t.y }); }
  return out;
}
// The dressing. Standing things (`block`) take their tile only where every walkable tile stays reached from the way in.
function layDecor(map, seed, id, isles, mouths, motif, objects, perches, entry, down) {
  const G = SKY_GRAND, D = G.decor, W = map.width, T = map.tiles, r = rng(`${seed}:sky-grand:decor:v3:${id}`), n = isles.length, last = isles[n - 1];
  const from = entry.y * W + entry.x; let total = grandReach(map, from).count, count = 0;
  const keep = [entry, down, ...objects, ...isles.map((q) => q.landing), ...mouths]; // the ways and where you land stay open
  const near = (x, y, d) => keep.some((p) => Math.hypot(p.x - x, p.y - y) < d) || objects.some((o) => Math.hypot(o.x - x, o.y - y) < 1.5);
  const onPath = (x, y) => mouths.some((m) => m.line.some((i) => Math.abs(i % W - x) <= 2 && Math.abs(((i / W) | 0) - y) <= 2));
  const add = (o) => { if (objects.filter((q) => q.skyDecor).length >= D.max) return null; o.id = `sky-decor-${count++}`; o.state = o.state || "standing"; o.actions = []; o.skyDecor = true; objects.push(o); return o; };
  const block = (cells) => { // take these tiles if nothing is cut off; true when taken
    const set = new Set(cells.map(([x, y]) => y * W + x)); if (set.has(from) || [...set].some((i) => !T[i] || T[i].blocked)) return false;
    if (cells.some(([x, y]) => objects.some((o) => !o.skyDecor && o.x === x && o.y === y) || isles.some((q) => q.landing.x === x && q.landing.y === y))) return false; // never on a way, the chest, the anchor or a landing
    if (grandReach(map, from, set).count !== total - set.size) return false;
    for (const i of set) T[i] = { ...T[i], blocked: true }; total -= set.size; return true; };
  const shuffled = (list, key) => list.map((t) => [t, hashSeed(`${seed}:${id}:${key}:${t.x},${t.y}`)]).sort((a, b) => a[1] - b[1]).map((v) => v[0]);
  const flatTiles = (q, h) => T.filter((t) => t.skyIsle === q.k && !t.blocked && !t.slope && t.elev === h);
  const inner = (t) => { for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const u = T[(t.y + dy) * W + t.x + dx]; if (!u || u.blocked) return false; } return true; };
  const ring = (q, t) => Math.hypot((t.x - q.x) / q.rx, (t.y - q.y) / q.ry);
  // the arches at the paths' mouths: a pier either side (taken where it can be), the arch over the way
  for (const m of mouths) { if (m.out && m.k !== 0) continue; const px = Math.round(-m.dir.y * 2), py = Math.round(m.dir.x * 2), axis = Math.abs(m.dir.x) > Math.abs(m.dir.y) ? "y" : "x";
    const piers = [[m.x + px, m.y + py], [m.x - px, m.y - py]].filter(([x, y]) => { const t = T[y * W + x]; return t && !t.blocked && !t.slope && t.elev === T[m.y * W + m.x]?.elev; });
    if (piers.length === 2) block(piers); add({ kind: "skyArch", x: m.x, y: m.y, axis, span: 2, level: T[m.y * W + m.x]?.elev || 0 }); }
  for (const q of isles) {
    const lastIsle = q.k === n - 1, rim = flatTiles(q, q.base), up = flatTiles(q, q.base + 1);
    // colonnades and broken columns on the rim's marble
    const want = D.columns[0] + Math.floor(r() * (D.columns[1] - D.columns[0] + 1)), placed = [];
    for (const t of shuffled(rim.filter((t) => { const e = ring(q, t); return e > .45 && e < .86 && inner(t); }), "column")) {
      if (placed.length >= want) break; if (near(t.x, t.y, D.keepOff) || onPath(t.x, t.y) || placed.some((p) => Math.hypot(p.x - t.x, p.y - t.y) < D.columnGap)) continue;
      if (!block([[t.x, t.y]])) continue; placed.push(t); add({ kind: "skyColumn", x: t.x, y: t.y, broken: r() < D.broken, level: t.elev }); }
    // the winged statues at the terrace's edge, looking out (the angels' perches)
    const nS = D.statues[0] + Math.floor(r() * (D.statues[1] - D.statues[0] + 1)); let s = 0;
    for (const t of shuffled(up.filter((t) => inner(t) && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => T[(t.y + dy) * W + t.x + dx]?.slope)), "statue")) {
      if (s >= nS) break; if (near(t.x, t.y, D.keepOff) || objects.some((o) => o.skyDecor && Math.hypot(o.x - t.x, o.y - t.y) < 3)) continue; if (!block([[t.x, t.y]])) continue;
      const fx = t.x - (q.x + q.sx), fy = t.y - (q.y + q.sy); add({ kind: "skyStatue", x: t.x, y: t.y, facing: Math.abs(fx) > Math.abs(fy) ? (fx > 0 ? "right" : "left") : (fy > 0 ? "down" : "up"), level: t.elev }); s++;
      perches[q.k].push({ x: t.x + Math.sign(fx || 0), y: t.y + Math.sign(fy || 1) }); }
    // braziers either side of a stair up
    let b = 0; for (const t of shuffled([...up, ...rim].filter((t) => inner(t) && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => T[(t.y + dy) * W + t.x + dx]?.slope)), "brazier")) {
      if (b >= D.braziers) break; if (near(t.x, t.y, D.keepOff) || objects.some((o) => o.skyDecor && Math.hypot(o.x - t.x, o.y - t.y) < 2.5)) continue; if (!block([[t.x, t.y]])) continue; add({ kind: "skyBrazier", x: t.x, y: t.y, level: t.elev }); b++; }
    // a reflecting pool on the terrace
    if (!lastIsle && r() < D.pools) { const cand = shuffled(up, "pool"); for (const t of cand) { const wide = r() < .5, cells = []; for (let dy = 0; dy < (wide ? 2 : 3); dy++) for (let dx = 0; dx < (wide ? 3 : 2); dx++) cells.push([t.x + dx, t.y + dy]);
      if (!cells.every(([x, y]) => { const u = T[y * W + x]; return u && u.skyIsle === q.k && !u.blocked && !u.slope && u.elev === t.elev && inner(u) && !near(x, y, 1.8); })) continue;
      if (!block(cells)) continue; for (const [x, y] of cells) T[y * W + x] = { ...T[y * W + x], kind: G.kinds.pool }; add({ kind: "skyPoolRim", x: t.x, y: t.y, w: wide ? 3 : 2, h: wide ? 2 : 3, level: t.elev }); break; } }
    // a shaft of light on the terrace (the last island's over its set piece)
    const mid = { x: q.x + q.sx, y: q.y + q.sy }, spot = [...(lastIsle ? T.filter((t) => t.skyIsle === q.k && !t.blocked && t.elev === q.top) : []), ...up, ...rim].filter((t) => !t.slope).sort((a, b2) => Math.hypot(a.x - mid.x, a.y - mid.y) - Math.hypot(b2.x - mid.x, b2.y - mid.y))[0];
    if (spot && !objects.some((o) => !o.skyDecor && Math.hypot(o.x - spot.x, o.y - spot.y) < 1)) add({ kind: "skyShaft", x: spot.x, y: spot.y, level: spot.elev });
    // cloud falls off the southern rim, down to the cloud sea
    const nF = D.falls[0] + Math.floor(r() * (D.falls[1] - D.falls[0] + 1)), falls = [];
    for (const t of shuffled(T.filter((t) => t.skyIsle === q.k && !t.blocked && T[(t.y + 1) * W + t.x]?.kind === "void" && T[(t.y + 2) * W + t.x]?.kind === "void"), "fall")) {
      if (falls.length >= nF) break; if (falls.some((p) => Math.abs(p.x - t.x) < D.fallGap)) continue; falls.push(t); add({ kind: "skyCloudfall", x: t.x, y: t.y + 1, level: t.elev, drop: t.elev }); }
  }
  // the last island's set piece
  const c = { x: last.x + last.sx, y: last.y + last.sy };
  if (motif === "sanctum" || motif === "amphitheatre") { // a ring of columns round the dais, or round the bowl's tier
    const R = motif === "sanctum" ? (G.isle.dais + .13) : (G.isle.terrace + .06), want = D.ring + (motif === "amphitheatre" ? 2 : 0);
    for (let k = 0; k < want; k++) { const a = k / want * Math.PI * 2 + .3, x = Math.round(c.x + Math.cos(a) * R * last.rx), y = Math.round(c.y + Math.sin(a) * R * last.ry), t = T[y * W + x];
      if (!t || t.blocked || t.slope || near(x, y, 1.6)) continue; if (!block([[x, y]])) continue; add({ kind: "skyColumn", x, y, ring: true, level: t.elev }); perches[last.k].push({ x, y: y + 1 }); } }
  if (motif === "greatGate") { const m = mouths.find((v) => v.k === last.k && !v.out), d = m ? m.dir : { x: 0, y: -1 }, px = Math.round(-d.y * 2), py = Math.round(d.x * 2), t = T[down.y * W + down.x];
    const piers = [[down.x + px, down.y + py], [down.x - px, down.y - py]].filter(([x, y]) => { const u = T[y * W + x]; return u && !u.blocked && !u.slope; }); if (piers.length === 2) block(piers);
    add({ kind: "skyGreatGate", x: down.x, y: down.y, axis: Math.abs(d.x) > Math.abs(d.y) ? "y" : "x", span: 2, level: t?.elev || 0 }); perches[last.k].push({ x: down.x - Math.round(d.x * 2), y: down.y - Math.round(d.y * 2) }); }
  else add({ kind: "skyArch", x: down.x, y: down.y, axis: Math.abs(down.x - last.x) > Math.abs(down.y - last.y) ? "y" : "x", span: 1.5, level: T[down.y * W + down.x]?.elev || 0, final: true });
  perches[last.k].push({ x: Math.round(c.x), y: Math.round(c.y) + 2 });
}
