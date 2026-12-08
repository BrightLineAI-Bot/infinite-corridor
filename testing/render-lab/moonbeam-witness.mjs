// Public-input Moonbeam evidence for a verified frozen artifact. These witnesses dispatch ordinary
// keyboard input and read the Proving Ground's existing developer handle; they never call Game methods,
// assign runtime state, alter time, or treat a screenshot as automatic visual approval.
export const MOONBEAM_CASES = Object.freeze([
  'moonbeam-rapier', 'moonbeam-transform', 'moonbeam-moon-phase', 'moonbeam-counter', 'moonbeam-rephrase',
]);

const keyArgs = key => ({ key, code: 'Key' + key.toUpperCase(), windowsVirtualKeyCode: key.toUpperCase().charCodeAt(0) });
async function keyEvent(call, key, type) { await call('Input.dispatchKeyEvent', { ...keyArgs(key), type }); }
export async function holdKey(call, wait, key, ms) {
  await keyEvent(call, key, 'keyDown');
  try { await wait(ms); }
  finally { await keyEvent(call, key, 'keyUp'); }
}
const POLL_MS = 40, MAX_LOGICAL_POLLS = 500, MAX_RETAINED_SAMPLES = 12; // 20 wall seconds; receipts stay bounded.

export const MOONBEAM_READ_EXPRESSION = `(() => {
  const g=globalThis.provingGroundGame?.(), k=g?.moonbeam, p=g?.player, s=g?.save?.moonbeam, a=k?.action, h=k?.hold;
  if(!g||!p||!s)return null;
  return {x:p.x,y:p.y,hp:p.hp,stamina:p.stamina,now:g.lastUpdateNow,invulnerableUntil:p.invulnerableUntil||0,
    gauge:s.gauge,uses:s.uses,daggers:s.daggers,combo:k?.combo,ready:k?.ready,
    hold:h&&{elapsed:h.elapsed,stance:h.stance,form:h.a?.form,times:h.a?.times&&{grace:h.a.times.grace,light:h.a.times.light,medium:h.a.times.medium,full:h.a.times.full,safe:h.a.times.safe}},
    action:a&&{id:a.id,form:a.form,move:a.move,mode:a.mode,age:a.age,travel:a.travel,refundEligible:a.fullRefundEligible,refundPaid:a.fullRefundPaid},
    buffer:k?.buffer&&{elapsed:k.buffer.elapsed,released:k.buffer.released},
    visual:p.attackVisual&&{weapon:p.attackVisual.weaponKind,move:p.attackVisual.moonbeamMove,form:p.attackVisual.moonbeamForm,
      duration:p.attackVisual.durationMs,remaining:Math.max(0,(p.actionVisualUntil||0)-(g.lastUpdateNow||0)),
      elapsed:Math.max(0,(p.attackVisual.durationMs||0)-Math.max(0,(p.actionVisualUntil||0)-(g.lastUpdateNow||0))),contact:p.attackVisual.moonbeamContactMs},
    shots:(k?.shots||[]).filter(q=>q.on).map(q=>({kind:q.kind,origin:q.origin,returning:q.returning})).slice(0,48),
    queue:(k?.queue||[]).filter(q=>q.on).map(q=>({what:q.what,origin:q.origin})).slice(0,24)};
})()`;

const moved = (a, b, minimum = .15) => !!a && !!b && Math.hypot(b.x - a.x, b.y - a.y) >= minimum;
const readUntil = async (read, wait, predicate, count = 30, delay = 30, onSample = null) => {
  const samples = [];
  for (let i = 0; i < count; i++) {
    const value = await read(); samples.push(value); if(samples.length>MAX_RETAINED_SAMPLES)samples.shift();
    if (onSample) await onSample(value, samples);
    if (predicate(value, samples)) return { observed: true, samples };
    await wait(delay);
  }
  return { observed: false, samples };
};
export const logicalWait = (read, wait, predicate, count = MAX_LOGICAL_POLLS, onSample = null) => readUntil(read, wait, predicate, count, POLL_MS, onSample);
const hidePanel = evaluate => evaluate(`(() => { const b=document.querySelector('#pgCollapse'); if(b?.getAttribute('aria-expanded')==='true')b.click(); return b?.getAttribute('aria-expanded')==='false'; })()`);
const cameraCoverage = Object.freeze({ status: 'not-covered', reason: 'No stable public normal-input camera orbit helper exists in the frozen render harness; captures retain the scenario camera and make no front/side/rear claim.' });

export async function moonbeamWitness(scenario, { call, evaluate, wait, capture, onProgress = null }) {
  const read = () => evaluate(MOONBEAM_READ_EXPRESSION);
  const screenshots = [], phases = [], inputs = [];
  let before=null;
  const snapshot=(status='in-progress',extra={})=>({status,progressionWitness:true,before,inputs:[...inputs],phases:[...phases],screenshots:[...screenshots],cameraCoverage,...extra});
  const publish=async(status='in-progress',extra={})=>{if(onProgress)await onProgress(snapshot(status,extra));};
  const blocked=async(reason,extra={})=>{await publish('blocked',{reason,...extra});return snapshot('blocked',{reason,...extra});};
  const tap = async (onSample = null) => {
    const prior = await read(), great = prior?.uses > 0;
    inputs.push({ keys: ['j'], mode: 'press-observed-release-then-admission-and-recovery', maxWallMs: 10000 });
    await publish();
    await keyEvent(call, 'j', 'keyDown');
    let pressed;
    try { pressed = await logicalWait(read, wait, q => !!q?.hold || !!q?.buffer, 40, onSample); }
    finally { await keyEvent(call, 'j', 'keyUp'); }
    if (!pressed.observed) return { observed: false, prior, press: pressed, admission: { observed: false, samples: [] }, recovery: { observed: false, samples: [] } };
    // A physical Moonbeam press begins a hold. The tap is committed only after ordinary keyUp.
    const admitted = await logicalWait(read, wait, q => great ? q?.uses === prior.uses - 1 : q?.combo !== prior?.combo, 40, onSample);
    if (!admitted.observed) return { observed: false, prior, press: pressed, admission: admitted, recovery: { observed: false, samples: [] } };
    const recovery = await logicalWait(read, wait, q => Number.isFinite(q?.ready) && q.ready <= 1e-8, 50, onSample);
    return { observed: recovery.observed, prior, press: pressed, admission: admitted, recovery };
  };
  const charge = async (level, movement = null, terminal = null, onSample = null) => {
    inputs.push({ keys: [movement, 'j'].filter(Boolean), mode: `hold-to-${level}-logical-threshold`, maxWallMs: 20000 });
    await publish();
    if (movement) await keyEvent(call, movement, 'keyDown');
    try {
      await keyEvent(call, 'j', 'keyDown');
      let progress;
      try {
        progress = await logicalWait(read, wait, q => {
          if (terminal?.(q)) return true;
          const h=q?.hold,t=h?.times;if(!h||!t)return false;
          const threshold=level==='light'?t.grace+t.light+.03:level==='medium'?t.grace+t.medium+.03:t.grace+t.full+.1;
          return h.elapsed>=threshold;
        }, level==='full'?MAX_LOGICAL_POLLS:250, onSample);
      } finally { await keyEvent(call, 'j', 'keyUp'); }
      // Keep the direction held through the simulation frame that observes Attack's release. Releasing
      // both keys back-to-back can turn a directional charge into a neutral action on a slow renderer.
      let release = null;
      if (movement) {
        release = progress.observed ? await logicalWait(read, wait, q => level==='light'
          ? q?.visual?.move==='light'
          : level==='medium' ? q?.action?.mode==='dash' : !q?.hold, 75, onSample) : { observed:false, samples:[] };
      }
      progress.release = release;
      return progress;
    } finally {
      if (movement) await keyEvent(call, movement, 'keyUp');
    }
  };
  const panelHidden = await hidePanel(evaluate);
  before = await read();
  if (!panelHidden || !before || !Number.isFinite(before.uses) || !Number.isFinite(before.gauge))
    return blocked('Moonbeam public readback or developer-panel control unavailable');
  screenshots.push(await capture('moonbeam-start'));
  await publish();

  if (scenario === 'moonbeam-rapier') {
    const origin = before;
    for (let i = 1; i <= 3; i++) {
      let captured=false;
      const expected=i===3?'thrust':`slash${i}`;
      const receipt=await tap(async q=>{const v=q?.visual,p=v?.duration>0?v.elapsed/v.duration:0;if(!captured&&v?.weapon==='moonbeam'&&v.move===expected&&p>=.3&&p<=.85){captured=true;screenshots.push(await capture(`rapier-tap-${i}`));await publish();}}), seen=receipt.admission;
      const visual=seen.samples.some(q=>q?.visual?.weapon==='moonbeam'&&q.visual.move===(i===3?'thrust':`slash${i}`));
      phases.push({ name: `stationary-tap-${i}`, observed: receipt.observed&&visual&&captured, receipt }); await publish();
      if(!phases.at(-1).observed)return blocked(`stationary tap ${i} was not fully observed`);
    }
    const afterCombo = await read();
    const stationary = !moved(origin, afterCombo, .08) && afterCombo?.combo === 3;
    const lightStart = afterCombo;
    let lightCaptured=false;
    const lightCharge=await charge('light','d',null,async q=>{if(!lightCaptured&&q?.visual?.move==='light'&&q.invulnerableUntil>q.now){lightCaptured=true;screenshots.push(await capture('rapier-light'));}});
    const light = lightCharge.release || { observed:false, samples:[] };
    light.observed = light.observed && light.samples.some(q=>q?.visual?.move==='light'&&q.invulnerableUntil>q.now);
    phases.push({ name: 'directional-light-iframe', observed: lightCharge.observed&&light.observed, charge:lightCharge, samples: light.samples });
    await publish(); if(!phases.at(-1).observed)return blocked('directional light iframe was not observed');
    const lightEnd = light.samples.at(-1);
    const iframeExpired=await logicalWait(read,wait,q=>Number.isFinite(q?.now)&&q.invulnerableUntil<=q.now,75);
    const mediumStart = await read();
    let mediumCaptured=false;
    const mediumCharge=await charge('medium','a',null,async q=>{if(!mediumCaptured&&q?.action?.mode==='dash'&&q.action.form==='rapier'){mediumCaptured=true;screenshots.push(await capture('rapier-medium'));}});
    const medium = mediumCharge.release || { observed:false, samples:[] };
    medium.observed = medium.observed && medium.samples.some(q=>q?.action?.mode==='dash'&&q.action.form==='rapier');
    const mediumNoIframe = medium.samples.every(q => !q || !(q.invulnerableUntil > q.now));
    phases.push({ name: 'directional-medium-no-iframe', observed: iframeExpired.observed&&mediumCharge.observed&&medium.observed&&mediumNoIframe, charge:mediumCharge, samples:medium.samples });
    await publish(); if(!phases.at(-1).observed)return blocked('directional medium without iframe was not observed');
    const observed = phases.slice(0,3).every(q=>q.observed)&&stationary&&lightCharge.observed&&light.observed&&moved(lightStart,lightEnd)&&iframeExpired.observed&&mediumCharge.observed&&medium.observed&&mediumNoIframe&&moved(mediumStart,medium.samples.at(-1));
    const result=snapshot(observed?'observed':'blocked',{afterCombo});await publish(result.status,{afterCombo});return result;
  }

  if (scenario === 'moonbeam-transform') {
    let captured=false;
    const transformed = await charge('full',null,q=>q?.uses===10&&q?.visual?.form==='empowered'&&q.visual.move==='transform',async q=>{if(!captured&&q?.uses===10&&q?.visual?.form==='empowered'&&q.visual.move==='transform'){captured=true;screenshots.push(await capture('transformed'));}});
    phases.push({ name: 'full-threshold-transform', observed: transformed.observed, samples: transformed.samples });
    await publish(); if(!transformed.observed)return blocked('full-threshold transformation was not observed');
    const result=snapshot('observed');await publish('observed');return result;
  }

  if (scenario === 'moonbeam-moon-phase') {
    for (let i = 0; i < 5; i++) { const receipt=await tap(); phases.push({ name:`great-tap-${i+1}`, observed:receipt.observed, receipt }); await publish(); if(!receipt.observed)return blocked(`great tap ${i+1} was not observed`); }
    const afterFive = await read();
    const fullCharge=await charge('full');
    const spin = await logicalWait(read, wait, q => q?.action?.mode === 'spin' && q.action.form === 'great' && q.uses === 4, 75);
    phases.push({ name: 'full-spin-spend', observed: spin.observed, samples: spin.samples });
    if (spin.observed) screenshots.push(await capture('great-spin'));
    await publish(); if(!fullCharge.observed||!spin.observed)return blocked('full spin spend was not observed',{afterFive});
    const completed = await logicalWait(read, wait, q => q?.uses === 6 && !q.action, 150);
    phases.push({ name: 'dash-endpoint-refund-two', observed: completed.observed, samples: completed.samples });
    if (completed.observed) screenshots.push(await capture('great-endpoint'));
    await publish(); if(!completed.observed)return blocked('dash endpoint refund was not observed',{afterFive});
    const observed = before.uses===10&&phases.slice(0,5).length===5&&phases.slice(0,5).every(q=>q.observed)&&afterFive?.uses===5&&fullCharge.observed&&spin.observed&&completed.observed;
    const result=snapshot(observed?'observed':'blocked',{afterFive});await publish(result.status,{afterFive});return result;
  }

  if (scenario === 'moonbeam-counter') {
    let guardCaptured=false;
    const guardProgress=await charge('full',null,q=>q?.hold?.stance===true,async q=>{if(!guardCaptured&&q?.hold?.stance===true){guardCaptured=true;screenshots.push(await capture('counter-stance'));}});
    const guard=guardProgress.samples.at(-1);
    const auger = await logicalWait(read, wait, q => q?.visual?.move === 'auger' || q?.shots?.some(s => s.kind === 'auger'), 75);
    phases.push({ name: 'stationary-guard', observed: guard?.hold?.stance === true, sample: guard });
    await publish(); if(!phases.at(-1).observed)return blocked('counter stance was not observed');
    phases.push({ name: 'released-auger', observed: auger.observed, samples: auger.samples });
    if (auger.observed) screenshots.push(await capture('auger'));
    await publish(); if(!auger.observed)return blocked('released auger was not observed');
    const observed = guardProgress.observed&&guard?.hold?.stance===true&&auger.observed&&!moved(before,auger.samples.at(-1),.08);
    const result=snapshot(observed?'observed':'blocked');await publish(result.status);return result;
  }

  if (scenario === 'moonbeam-rephrase') {
    let rephraseSample=null,rephraseCaptured=false;
    const observeRephrase=async q=>{if(!rephraseSample&&q?.shots?.some(s=>['dagger','copy','wave'].includes(s.kind)||s.returning))rephraseSample=q;if(rephraseSample&&!rephraseCaptured){rephraseCaptured=true;screenshots.push(await capture('rephrase-return'));}};
    for (let i=0;i<3;i++){const receipt=await tap(observeRephrase);phases.push({name:`rephrase-tap-${i+1}`,observed:receipt.observed,receipt});await publish();if(!receipt.observed)return blocked(`Rephrase tap ${i+1} was not observed`);}
    const rephrase = rephraseSample ? { observed:true, samples:[rephraseSample] } : await logicalWait(read, wait, q => q?.shots?.some(s => ['dagger', 'copy', 'wave'].includes(s.kind) || s.returning), 75, observeRephrase);
    phases.push({ name: 'nonrecursive-return', observed: rephrase.observed, samples: rephrase.samples });
    if (rephrase.observed&&!rephraseCaptured) screenshots.push(await capture('rephrase-return'));
    const sample = rephrase.samples.find(q => q?.shots?.length) || rephrase.samples.at(-1);
    const bounded = (sample?.shots?.length || 0) <= 48 && (sample?.queue?.length || 0) <= 24;
    await publish(); const status=phases.slice(0,3).length===3&&phases.slice(0,3).every(q=>q.observed)&&rephrase.observed&&bounded?'observed':'blocked';
    const result=snapshot(status);await publish(status);return result;
  }

  return { status: 'blocked', reason: `Unknown Moonbeam scenario: ${scenario}`, before, inputs, phases, screenshots, cameraCoverage };
}
