import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MOONBEAM_CASES, MOONBEAM_READ_EXPRESSION, holdKey, logicalWait, moonbeamWitness } from './moonbeam-witness.mjs';

test('Moonbeam staging names all five public fixtures and the readback is observational', () => {
  assert.deepEqual(MOONBEAM_CASES, ['moonbeam-rapier', 'moonbeam-transform', 'moonbeam-moon-phase', 'moonbeam-counter', 'moonbeam-rephrase']);
  assert.match(MOONBEAM_READ_EXPRESSION, /provingGroundGame/);
  assert.doesNotMatch(MOONBEAM_READ_EXPRESSION, /\.update\(|moonbeamPress|moonbeamState|\.uses\s*=|\.gauge\s*=|performance\.now\s*=|Date\.now\s*=/);
  assert.match(MOONBEAM_READ_EXPRESSION, /elapsed:h\.elapsed/); assert.match(MOONBEAM_READ_EXPRESSION, /times:h\.a\?\.times/);
  const runner=readFileSync(new URL('./run.mjs',import.meta.url),'utf8'),source=readFileSync(new URL('./moonbeam-witness.mjs',import.meta.url),'utf8');
  assert.match(runner,/cases\.unshift\(\.\.\.MOONBEAM_CASES\)/,'Moonbeam cases run before baseline cases');
  assert.match(runner,/onProgress:partial=>[\s\S]*entry\.witness=partial[\s\S]*checkpoint\('scenario-witness-progress'\)/,'partial witness state is checkpointed while the scenario runs');
  assert.doesNotMatch(source,/await wait\((650|1500|850|380)\)/,'scenario timing follows logical progress, not fixed wall holds');
  assert.doesNotMatch(source,/\.update\(|moonbeamPress\(|moonbeamState\(|input\.held/,'witness has no synthetic mechanics');
});

test('logical progress polling is bounded and does not synthesize held mechanics', async () => {
  let reads=0, waits=0;
  const result=await logicalWait(async()=>({step:++reads}),async()=>{waits++},q=>q.step===99,3);
  assert.equal(result.observed,false);assert.equal(result.samples.length,3);assert.equal(reads,3);assert.equal(waits,3);
});

test('logical receipts retain only a bounded tail of normalized observations', async () => {
  let reads=0;
  const result=await logicalWait(async()=>({step:++reads}),async()=>{},()=>false,20);
  assert.equal(result.samples.length,12);assert.deepEqual(result.samples.map(q=>q.step),[9,10,11,12,13,14,15,16,17,18,19,20]);
});

test('held input always releases J through ordinary CDP key events', async () => {
  const calls = [];
  await assert.rejects(holdKey(async (method, args) => calls.push([method, args.key, args.type]), async () => { throw Error('stop'); }, 'j', 20), /stop/);
  assert.deepEqual(calls, [['Input.dispatchKeyEvent', 'j', 'keyDown'], ['Input.dispatchKeyEvent', 'j', 'keyUp']]);
});

const base = { x: 1, y: 1, hp: 60, stamina: 50, now: 100, invulnerableUntil: 0, gauge: 0, uses: 10, daggers: 0, combo: 0, shots: [], queue: [] };
const harness = states => {
  const input = [], captures = [], values = [...states]; let index = 0;
  return { input, captures, tools: {
    call: async (method, args) => input.push([method, args.key, args.type]),
    evaluate: async expression => expression.includes('#pgCollapse') ? true : index < values.length ? values[index++] : values.at(-1) ?? base,
    wait: async () => {}, capture: async name => (captures.push(name), name),
  } };
};

test('Moon Phase receipt requires five observed spends, a spin spend and completed refund to six', async () => {
  const taps=[];let prior=base;
  for(const uses of [9,8,7,6,5]){
    taps.push(prior,{...prior,hold:{elapsed:.01,times:{grace:.12,light:.18,medium:.65,full:1.3,safe:1}}},{...base,uses,ready:.6},{...base,uses,ready:0});
    prior={...base,uses,ready:0};
  }
  const fullThreshold={...base,uses:4,ready:.6,hold:{elapsed:2,times:{grace:.12,light:.18,medium:.65,full:1.3,safe:1}}};
  const spin = { ...base, uses: 4, action: { mode: 'spin', form: 'great' } };
  const done = { ...base, uses: 6, action: null };
  const H = harness([base,...taps,{...base,uses:5,ready:0},fullThreshold,spin,done]);
  const result = await moonbeamWitness('moonbeam-moon-phase', H.tools);
  assert.equal(result.status, 'observed'); assert.equal(result.progressionWitness, true);
  assert.ok(H.input.every(row => row[0] === 'Input.dispatchKeyEvent'));
  assert.deepEqual(H.input.slice(0,4).map(row=>row[2]),['keyDown','keyUp','keyDown','keyUp'],'each physical tap releases before the next press');
  assert.ok(H.captures.includes('great-spin') && H.captures.includes('great-endpoint'));
  assert.equal(result.cameraCoverage.status,'not-covered');
});

test('a tap waits only for the physical hold before keyUp, then observes release admission', async () => {
  const events=[];let reads=0;
  const hold={...base,hold:{elapsed:.01,times:{grace:.12,light:.18,medium:.65,full:1.3,safe:1}}};
  const tools={
    call:async(_method,args)=>events.push(args.type),
    evaluate:async expression=>{
      if(expression.includes('#pgCollapse'))return true;
      reads++;
      if(reads<=2)return base;
      if(reads===3){assert.deepEqual(events,['keyDown']);return hold;}
      if(reads===4){assert.deepEqual(events,['keyDown','keyUp']);return {...base,uses:9,ready:.2};}
      return {...base,uses:9,ready:0};
    },wait:async()=>{},capture:async name=>name,
  };
  const result=await moonbeamWitness('moonbeam-moon-phase',tools);
  assert.equal(result.status,'blocked');
  assert.deepEqual(events.slice(0,2),['keyDown','keyUp']);
});

test('rapier capture waits for a mid-strike frame and streams the completed phase before a later failure', async () => {
  const rapier={...base,uses:0},times={grace:.12,light:.18,medium:.65,full:1.3,safe:1};
  const age0={...rapier,combo:1,ready:.28,visual:{weapon:'moonbeam',move:'slash1',form:'base',duration:280,elapsed:0,remaining:280}};
  const middle={...age0,ready:.14,visual:{...age0.visual,elapsed:112,remaining:168}};
  const recovered={...age0,ready:0,visual:{...age0.visual,elapsed:240,remaining:40}};
  const states=[rapier,rapier,{...rapier,hold:{elapsed:.01,times}},age0,middle,recovered,recovered];
  let index=0,current=null;const captures=[],progress=[],input=[];
  const result=await moonbeamWitness('moonbeam-rapier',{
    call:async(method,args)=>input.push([method,args.key,args.type]),wait:async()=>{},
    evaluate:async expression=>expression.includes('#pgCollapse')?true:(current=index<states.length?states[index++]:recovered),
    capture:async name=>{captures.push({name,progress:current?.visual?.elapsed/current?.visual?.duration});return name;},
    onProgress:async partial=>progress.push(structuredClone(partial)),
  });
  assert.equal(result.status,'blocked');
  const tapCapture=captures.find(q=>q.name==='rapier-tap-1');assert.ok(tapCapture);assert.equal(tapCapture.progress,.4);
  assert.ok(progress.some(q=>q.phases.some(p=>p.name==='stationary-tap-1'&&p.observed)),'the successful phase survives the later timeout');
  assert.ok(input.some(row=>row[2]==='keyUp'));
});

test('Rephrase evidence retains and captures a projectile visible only during tap recovery', async () => {
  const rapier={...base,uses:0},times={grace:.12,light:.18,medium:.65,full:1.3,safe:1},states=[rapier];
  let prior=rapier;
  for(let combo=1;combo<=3;combo++){
    states.push(prior,{...prior,hold:{elapsed:.01,times}},{...rapier,combo,ready:.2},
      combo===3?{...rapier,combo,ready:.1,shots:[{kind:'dagger',origin:'dagger'}]}:{...rapier,combo,ready:0},
      ...(combo===3?[{...rapier,combo,ready:0}]:[]));
    prior={...rapier,combo,ready:0};
  }
  const H=harness(states),result=await moonbeamWitness('moonbeam-rephrase',H.tools);
  assert.equal(result.status,'observed');
  assert.ok(H.captures.includes('rephrase-return'));
  assert.equal(result.phases.at(-1).samples[0].shots[0].kind,'dagger');
});

test('missing or invented Moon Phase progress blocks instead of producing a visual pass', async () => {
  const H = harness(Array.from({ length: 120 }, () => ({ ...base, uses: 10, action: null })));
  const result = await moonbeamWitness('moonbeam-moon-phase', H.tools);
  assert.equal(result.status, 'blocked'); assert.equal(result.progressionWitness, true);
  assert.ok(!H.captures.includes('great-endpoint'));
});

test('a missing public game readback blocks before attack input', async () => {
  const H = harness([null]); const result = await moonbeamWitness('moonbeam-transform', H.tools);
  assert.equal(result.status, 'blocked'); assert.equal(H.input.length, 0);
});

test('logical hold timeout blocks and still releases J', async () => {
  const stalled={...base,uses:10,hold:{elapsed:.2,times:{grace:.12,light:.18,medium:.65,full:1.3,safe:1}}};
  const H=harness([base,...Array.from({length:520},()=>stalled)]),result=await moonbeamWitness('moonbeam-transform',H.tools);
  assert.equal(result.status,'blocked');
  assert.deepEqual(H.input.slice(-2),[['Input.dispatchKeyEvent','j','keyDown'],['Input.dispatchKeyEvent','j','keyUp']]);
});
