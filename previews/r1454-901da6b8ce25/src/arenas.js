import { rng, pick, hashSeed, byHash } from "./random.js?v=r1454-901da6b8ce25";
import { annotateDungeon, DUNGEON_SIZE_PROFILES, ORDINARY_GENERATOR_VERSION } from "./dungeon-framework.js?v=r1454-901da6b8ce25";
import { PACK_ECOLOGY_ADDITIONS, PACK_DENSITY, MONSTER_PACK_VERSION } from "./monster-pack.js?v=r1454-901da6b8ce25";
import { LETHAL_KINDS } from "./landscape.js?v=r1454-901da6b8ce25";
import { rosterEcology } from "./crossing-variety.js?v=r1454-901da6b8ce25"; // crossing variety (2026-12-24): a crossing pinned to a roster draws from it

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
