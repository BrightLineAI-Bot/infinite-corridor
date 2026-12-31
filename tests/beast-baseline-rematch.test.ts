import test from 'node:test';
import assert from 'node:assert/strict';

test('Level-eight floor, Questing dominance, simultaneous attempts and production fresh rematches', async () => {
  const { Game, characterStats } = await import('../src/game.ts');
  const { freshSave, migrateSave } = await import('../src/types.ts');
  const { WORLD_BEASTS, WORLD_BEAST_IDS, tuneWorldBeast, worldBeastPlayerFell, worldBeastForDungeon } = await import('../src/world-beasts.ts');
  const { tuneQuestingBeast, QUESTING_BEAST } = await import('../src/questing-beast.ts');
  const { createCombatant } = await import('../src/combat.ts');
  let combos=0;for(const level of [1,8,20,50])for(const power of [6,20,50])for(const guard of [.025,.3,.75]){const save=freshSave();save.level=level;save.statPoints=level-1;save.maxHp=60+(level-1)*6;save.equipment.primary.power=power;const plain=freshSave();plain.statPoints=level-1;/* Beast Torment: only the stat-point total is read */const stats={...characterStats(save),damageReduction:guard},q=createCombatant('questingBeast',0,0,true);tuneQuestingBeast(q,save,stats);for(const id of WORLD_BEAST_IDS){const e=createCombatant(id,0,0,true);tuneWorldBeast(e,save,id,stats);if(id==='rendhorn'){/* the Rendhorn (2026-12-31): the Questing Beast's equal by design (its own rules) */assert.equal(e.maxHp,q.maxHp);assert.equal(e.damage,q.damage);continue}assert(q.maxHp>e.maxHp);assert(q.damage>e.damage);const same=tuneWorldBeast(createCombatant(id,0,0,true),plain,id,{});assert.equal(e.maxHp,same.maxHp);assert.equal(e.damage,same.damage);/* Beast Torment: never the weapon, health, guard or level */assert(q.attackGap<e.attackGap)}combos++}
  // Each participant spends one attempt, with no early return skipping a simultaneous beast.
  const s=freshSave();for(const id of ['psychicCrystal','voidWalker'])s.worldBeasts[id].active={rx:7,ry:2,tries:0};for(let attempt=1;attempt<=5;attempt++){/* release 307: four tries; 2026-11-18 (Tim): world beasts have no tries, the engagement window is their only limit */worldBeastPlayerFell(s,7,2,['psychicCrystal','voidWalker']);for(const id of ['psychicCrystal','voidWalker'])assert.equal(s.worldBeasts[id].active?.tries,attempt)}assert(s.worldBeasts.psychicCrystal.active&&s.worldBeasts.voidWalker.active,'no death ends their hunts');
  // Production death snapshot/re-entry, including Questing + ordinary beast, wounded non-death reload, and third departure.
  const save=freshSave();save.seed='GATE-BEAST-DEATH';const g=new Game(save,0);const idle={state:{x:0,y:0},consume:()=>false};let now=1000;
  for(let attempt=1;attempt<=5;attempt++){ // release 307: four tries; 2026-11-18 (Tim): no tries for any of them, the engagement window is the only limit
    g.rx=7;g.ry=2;save.questingBeast.active={rx:7,ry:2,tries:attempt-1};save.worldBeasts.morphingBlob.active={rx:7,ry:2,tries:attempt-1,patience:179.9};g.loadArea('overworld',false);
    const q=g.createEnemyFromSpawn({id:'questing-beast:0',kind:'questingBeast',questingBeast:true,boss:true,x:10,y:10},'overworld');const b=g.createEnemyFromSpawn({id:'world-beast:morphingBlob:0',kind:'morphingBlob',worldBeast:'morphingBlob',boss:true,x:12,y:10},'overworld');q.hp=30;b.hp=40;g.enemies=[q,b];g.player.hp=0;g.player.x=16;g.player.y=16;g.update(.001,idle,now+=1000);
    assert.equal(g.player.hp,save.maxHp);const snapshot=save.session.areas['overworld:7:2:g1'];assert(snapshot);for(const e of snapshot.enemies){assert(e.hp<e.maxHp)} // release 427: it keeps its wounds; 2026-11-18 (Tim): no death ends a hunt (was: the fourth left it dead, without rewards)
    if(attempt<4)assert.equal(save.worldBeasts.morphingBlob.active.patience||0,0);
    assert.equal(save.questingBeast.active.tries,attempt);assert.equal(save.worldBeasts.morphingBlob.active.tries,attempt);
    g.rx=7;g.ry=2;g.loadArea('overworld',false);
    const live=g.enemies.filter(e=>(e.questingBeast||e.worldBeast==='morphingBlob')&&!e.dead);
    assert.equal(live.length,1);assert(live.every(e=>e.hp<e.maxHp));
    const restored=migrateSave(JSON.parse(JSON.stringify(save)));assert.equal(restored.worldBeasts.morphingBlob.active.tries,attempt);
  }


  // Test each natural spawning family independently for full-health return.
  for(const kind of ['questingBeast','morphingBlob']) { const save=freshSave();save.seed='GATE-BEAST-DEATH';const g=new Game(save,0);g.rx=7;g.ry=2;g.loadArea('overworld',false);if(kind==='questingBeast')save.questingBeast.active={rx:7,ry:2,tries:0};else {save.questingBeast.active=null;save.questingBeast.cooldown=999;save.worldBeasts[kind].active={rx:7,ry:2,tries:0}}
  const e=g.createEnemyFromSpawn({id:kind==='questingBeast'?'questing-beast:0':'world-beast:morphingBlob:0',kind,questingBeast:kind==='questingBeast',worldBeast:kind==='questingBeast'?undefined:kind,boss:true,x:10,y:10},'overworld');e.hp=40;g.enemies=[e];g.player.hp=0;g.update(.001,idle,10000);g.rx=7;g.ry=2;g.loadArea('overworld',false);const r=g.enemies.find(q=>q.id===e.id);assert(r);assert.ok(Math.abs(r.hp-40)<=1&&r.hp<r.maxHp,'release 427: back as hurt as it was');r.hp=30;g.snapshotArea();g.loadArea('overworld',false);assert.equal(g.enemies.find(q=>q.id===e.id).hp,30); }

});

test('The level-eight reference is attainable with seven real level-ups and starter equipment', async () => {
  const { freshSave } = await import('../src/types.ts');
  const { awardExperience, characterStats } = await import('../src/game.ts');
  const { beastTuningReference, BEAST_BASELINE, tuneWorldBeast } = await import('../src/world-beasts.ts');
  const save = freshSave();
  for (let i = 0; i < 7; i++) assert.equal(awardExperience(save, save.nextXp), 1);
  const stats = characterStats(save);
  assert.equal(save.level, 8);
  assert.equal(save.maxHp, 102);
  assert.equal(save.equipment[save.activeWeaponSlot].power + stats.meleeBonus, 16);
  assert.equal(stats.damageReduction, .025);
  assert.deepEqual(beastTuningReference(save, stats), { level: 8, perHit: 16, maxHp: 102, guard: .025, points: 7 }); // Beast Torment: the stat-point total rides along
  assert.equal(BEAST_BASELINE.damageFloor, 60, 'separate provisional balance floor, not an attained player damage value');
  const stronger = { hp: 12, maxHp: 9000, damage: 200 };
  tuneWorldBeast(stronger, save, 'voidWalker', stats);
  assert.equal(stronger.maxHp, Math.max(4500, tuneWorldBeast({ hp: 1, maxHp: 1, damage: 1 }, save, 'voidWalker', stats).maxHp)); /* beast endurance: the reference's health can pass the body's */ assert.equal(stronger.damage, tuneWorldBeast({ hp: 1, maxHp: 1, damage: 1 }, save, 'voidWalker', stats).damage); // release 307: a stronger body is halved too (health); Beast Torment: its blows are the reference's alone
});
