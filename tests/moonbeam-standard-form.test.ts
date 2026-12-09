import test from 'node:test';
import assert from 'node:assert/strict';
import { moonbeamStandardForm, drawMoonbeamHeld } from '../src/moonbeam-view.ts';

// Standard View draws the form that is active (Tim, r1212): Moonbeam while uses remain or while a Moonbeam attack's
// presentation runs, the rapier otherwise; awakening and reduced motion make no difference.
const game=(uses,extra={})=>({save:{moonbeam:{v:1,gauge:0,uses,daggers:0},equipment:{primary:{id:'moonbeam',awakened:extra.awake?{resonance:'lunar',version:1}:null}}},presentation:{reduceMotion:!!extra.reduce},moonbeam:{action:null},player:{x:0,y:0,facing:'down',attackVisual:null,attackUntil:0,actionVisualUntil:0}});
const attack=(g,move,form,now,dur=600)=>{g.player.attackVisual={weaponKind:'moonbeam',moonbeamMove:move,moonbeamForm:form,durationMs:dur,moonbeamContactMs:dur*.3};g.player.attackUntil=now+dur;g.player.actionVisualUntil=now+dur;};

test('Standard View draws the rapier without uses and Moonbeam with them, awakened or not, with or without reduced motion',()=>{
 for(const awake of [false,true])for(const reduce of [false,true]){
  assert.equal(moonbeamStandardForm(game(0,{awake,reduce}),1000).empowered,false,'rapier idle');
  assert.equal(moonbeamStandardForm(game(10,{awake,reduce}),1000).empowered,true,'Moonbeam idle');
  const g=game(10,{awake,reduce});attack(g,'slash1','empowered',1000);const F=moonbeamStandardForm(g,1200);assert.equal(F.empowered,true);assert.equal(F.record,g.player.attackVisual);assert.ok(F.phase>.3&&F.phase<.4);
 }
});

test('the swap follows the form change: in with the transformation, out after the last Moonbeam swing',()=>{
 // The hold that transforms is a rapier charge until the form changes; the transformation itself shows Moonbeam.
 const g=game(0);attack(g,'charge','base',1000,1420);assert.equal(moonbeamStandardForm(g,1500).empowered,false);
 g.save.moonbeam.uses=10;attack(g,'transform','empowered',2420,700);assert.equal(moonbeamStandardForm(g,2430).empowered,true);assert.equal(moonbeamStandardForm(g,3200).empowered,true,'transformed idle');
 // The last use: uses reach 0 at the press, but that swing is still Moonbeam's; afterwards the rapier returns.
 g.save.moonbeam.uses=0;attack(g,'slash1','empowered',4000);assert.equal(moonbeamStandardForm(g,4300).empowered,true);assert.equal(moonbeamStandardForm(g,4601).empowered,false);
 // A rapier attack while Moonbeam is idle-active (e.g. a stale base record) shows its own form while it runs.
 const r=game(0);attack(r,'thrust','base',0);assert.equal(moonbeamStandardForm(r,100).empowered,false);
});

test('drawMoonbeamHeld paints the Moonbeam wedge, spine and inlay only for the empowered form, and the gold hilt for both',()=>{
 const paint=(empowered)=>{const used=new Set();const ctx=new Proxy({},{get:(t,k)=>k in t?t[k]:(()=>{}),set:(t,k,v)=>{if(k==='fillStyle'||k==='strokeStyle')used.add(v);t[k]=v;return true;}});drawMoonbeamHeld(ctx,10,10,32,'down',empowered,null,0);return used;};
 const moon=paint(true),rapier=paint(false);
 for(const c of ['#d9b45c'])assert.ok(moon.has(c)&&rapier.has(c),'gold hilt');
 for(const c of ['#29d5ce','#101a22','#f1ffff'])assert.ok(moon.has(c)&&!rapier.has(c),`Moonbeam colour ${c}`);
 assert.ok(rapier.has('#cceef0')&&!moon.has('#cceef0'),'rapier blade');
});
