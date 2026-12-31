(() => {
  'use strict';
  const api = () => window.__anim;
  const clone = value => JSON.parse(JSON.stringify(value));
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const numeric = value => typeof value === 'number' && Number.isFinite(value);
  const discreteKeys = ['view','pose','expr','arms','handL','handR','sh','torso','head','legs','shot','bg','x'];
  const jointLimits = { brazo_izq:[-10,180],codo_izq:[-150,150],brazo_der:[-10,180],codo_der:[-150,150],hombro_izq:[-15,28],hombro_der:[-15,28],torso:[-15,15],cabeza:[-22,22] };
  let keys=[],duration=12,playhead=0,playing=false,raf=0,startedAt=0,startTime=0,previousAuto=true;
  let root,range,timeLabel,track,playButton,keyCount,durationInput;
  let draggingKey=null,suppressMarkerClick=false;
  const springKeys=['torso','cabeza','hombro_izq','hombro_der'];
  const FIXED_STEP=1/120;
  let springState={},accumulator=0,lastTick=0;

  function capture(){
    const a=api(); if(!a||!a.ready)return null;
    const s=a.S,c=a.C,manual=clone(s.man||{});
    manual.brazo_izq=c.aL-90; manual.codo_izq=c.bL-c.aL;
    manual.brazo_der=90-c.aR; manual.codo_der=c.aR-c.bR;
    manual.hombro_izq=-c.shL; manual.hombro_der=-c.shR;
    return {state:Object.fromEntries(discreteKeys.map(k=>[k,clone(s[k])])),manual};
  }
  function applyDiscrete(state){
    const a=api();
    for(const k of discreteKeys) if(Object.prototype.hasOwnProperty.call(state,k)) a.S[k]=clone(state[k]);
  }
  function applyManual(manual,dt){
    const a=api(),next=clone(manual);
    if(dt>0){
      for(const name of springKeys){
        const target=numeric(next[name])?next[name]:0;
        const state=springState[name]||(springState[name]={x:target,v:0});
        const stiffness=name==='cabeza'?135:110;
        const damping=name==='cabeza'?18:20;
        state.v+=(target-state.x)*stiffness*dt;
        state.v*=Math.exp(-damping*dt);
        state.x+=state.v*dt;
        const limits=jointLimits[name]||[-100,100];
        state.x=clamp(state.x,limits[0],limits[1]);
        next[name]=state.x;
      }
    }
    a.S.man=next;
    a.refresh&&a.refresh();
  }
  function resetSprings(){
    const current=api().S.man||{};
    springState={};
    for(const name of springKeys)springState[name]={x:numeric(current[name])?current[name]:0,v:0};
    accumulator=0;lastTick=0;
  }
  function hermite(a,b,prev,next,t,span,prevSpan,nextSpan){
    const m0=prev===null?0:(b-prev)/Math.max(.001,prevSpan+span)*span;
    const m1=next===null?0:(next-a)/Math.max(.001,span+nextSpan)*span;
    const t2=t*t,t3=t2*t;
    const value=(2*t3-3*t2+1)*a+(t3-2*t2+t)*m0+(-2*t3+3*t2)*b+(t3-t2)*m1;
    return clamp(value,Math.min(a,b),Math.max(a,b));
  }
  function poseAt(seconds,dt){
    if(!keys.length)return;
    const a=api();
    if(keys.length===1||seconds<=keys[0].time){applyDiscrete(keys[0].pose.state);applyManual(keys[0].pose.manual,dt||0);return;}
    const last=keys[keys.length-1];
    if(seconds>=last.time){applyDiscrete(last.pose.state);applyManual(last.pose.manual,dt||0);return;}
    let i=0;while(i<keys.length-1&&keys[i+1].time<seconds)i++;
    const left=keys[i],right=keys[i+1],span=Math.max(.001,right.time-left.time);
    const raw=clamp((seconds-left.time)/span,0,1),t=raw;
    applyDiscrete(raw<.5?left.pose.state:right.pose.state);
    const prev=keys[i-1]||null,next=keys[i+2]||null;
    const names=new Set([...Object.keys(left.pose.manual),...Object.keys(right.pose.manual)]),manual={};
    for(const name of names){
      const av=numeric(left.pose.manual[name])?left.pose.manual[name]:0;
      const bv=numeric(right.pose.manual[name])?right.pose.manual[name]:0;
      const pv=prev&&numeric(prev.pose.manual[name])?prev.pose.manual[name]:null;
      const nv=next&&numeric(next.pose.manual[name])?next.pose.manual[name]:null;
      const limits=jointLimits[name]||[-100000,100000];
      manual[name]=clamp(hermite(av,bv,pv,nv,t,span,prev?left.time-prev.time:span,next?next.time-right.time:span),limits[0],limits[1]);
    }
    applyManual(manual,dt||0);
  }
  function renderTrack(){
    if(!track)return;track.textContent='';
    keys.forEach((key,index)=>{
      const marker=document.createElement('button');marker.type='button';marker.className='np-key-marker';
      marker.style.left=(key.time/Math.max(1,duration)*100)+'%';
      marker.title='Clave '+(index+1)+' · '+key.time.toFixed(2)+' s';
      marker.setAttribute('aria-label',marker.title);marker.textContent='◆';
      marker.style.touchAction='none';
      marker.addEventListener('click',()=>{
        if(suppressMarkerClick){suppressMarkerClick=false;return;}
        setPlayhead(key.time,true);
      });
      track.append(marker);
    });
    const cursor=document.createElement('span');cursor.className='np-playhead';
    cursor.style.left=(playhead/Math.max(1,duration)*100)+'%';track.append(cursor);
    if(keyCount)keyCount.textContent=keys.length+' claves';
  }
  function bindTrackPointer(){
    if(!track||track.dataset.dragBound)return;
    track.dataset.dragBound='true';
    track.addEventListener('pointerdown',event=>{
      const marker=event.target instanceof Element?event.target.closest('.np-key-marker'):null;
      if(!marker)return;
      const index=Array.from(track.querySelectorAll('.np-key-marker')).indexOf(marker);
      if(index<0||!keys[index])return;
      draggingKey=keys[index];track.dataset.draggingKey=String(index);suppressMarkerClick=false;
      window.__projectHistory?.begin?.();
      event.preventDefault();
    },true);
    document.addEventListener('pointermove',event=>{
      if(!draggingKey)return;
      const rect=track.getBoundingClientRect(),ratio=clamp((event.clientX-rect.left)/rect.width,0,1);
      const index=keys.indexOf(draggingKey),low=index>0?keys[index-1].time+.02:0;
      const high=index<keys.length-1?keys[index+1].time-.02:duration;
      draggingKey.time=Number(clamp(ratio*duration,low,Math.max(low,high)).toFixed(3));
      playhead=draggingKey.time;
      if(range)range.value=String(Math.round(playhead*100));
      if(timeLabel)timeLabel.textContent=playhead.toFixed(2)+' s';
      const marker=Array.from(track.querySelectorAll('.np-key-marker'))[index];
      if(marker)marker.style.left=(draggingKey.time/Math.max(1,duration)*100)+'%';
      const cursor=track.querySelector('.np-playhead');
      if(cursor)cursor.style.left=(playhead/Math.max(1,duration)*100)+'%';
      poseAt(playhead);track.dataset.lastDragTime=String(draggingKey.time);
      suppressMarkerClick=true;
      event.preventDefault();
    },true);
    const finish=event=>{
      if(!draggingKey)return;
      const moved=suppressMarkerClick;
      draggingKey=null;delete track.dataset.draggingKey;
      if(moved){keys.sort((a,b)=>a.time-b.time);renderTrack();changed();}
      window.__projectHistory?.end?.();
    };
    document.addEventListener('pointerup',finish,true);
    document.addEventListener('pointercancel',finish,true);
  }
  function setPlayhead(value,apply){
    playhead=clamp(Number(value)||0,0,duration);
    if(range){range.max=String(Math.round(duration*100));range.value=String(Math.round(playhead*100));}
    if(timeLabel)timeLabel.textContent=playhead.toFixed(2)+' s';
    if(apply)poseAt(playhead);renderTrack();
  }
  function changed(){document.dispatchEvent(new Event('change',{bubbles:true}));}
  function addKey(){
    const pose=capture();if(!pose)return;
    const existing=keys.findIndex(k=>Math.abs(k.time-playhead)<.015);
    const key={id:existing>=0?keys[existing].id:'k-'+Date.now()+'-'+keys.length,time:Number(playhead.toFixed(3)),pose};
    if(existing>=0)keys[existing]=key;else keys.push(key);
    keys.sort((a,b)=>a.time-b.time);duration=Math.max(duration,playhead+1);
    if(durationInput)durationInput.value=String(duration);renderTrack();changed();
  }
  function removeKey(){
    if(!keys.length)return;let nearest=0;
    for(let i=1;i<keys.length;i++)if(Math.abs(keys[i].time-playhead)<Math.abs(keys[nearest].time-playhead))nearest=i;
    if(Math.abs(keys[nearest].time-playhead)>.35)return;
    keys.splice(nearest,1);renderTrack();changed();
  }
  function stop(){
    playing=false;if(raf)cancelAnimationFrame(raf);raf=0;
    if(playButton)playButton.textContent='▶ Reproducir';
    if(api()&&api().S)api().S.auto=previousAuto;
  }
  function tick(now){
    if(!playing)return;
    const value=startTime+(now-startedAt)/1000;
    const delta=lastTick?clamp((now-lastTick)/1000,0,.05):0;
    lastTick=now;accumulator+=delta;
    setPlayhead(value,false);
    while(accumulator>=FIXED_STEP){
      poseAt(Math.min(value,duration),FIXED_STEP);
      accumulator-=FIXED_STEP;
    }
    if(value>=duration){
      setPlayhead(duration,false);poseAt(duration,0);stop();return;
    }
    raf=requestAnimationFrame(tick);
  }
  function note(message){const el=document.querySelector('#note');if(el)el.textContent=message;}
  function play(){
    if(!keys.length){note('Añade al menos una clave para reproducir la línea de tiempo.');return;}
    if(playing){stop();return;}
    document.querySelector('#stop')&&document.querySelector('#stop').click();
    previousAuto=api().S.auto;api().S.auto=false;resetSprings();playing=true;
    startTime=playhead;startedAt=performance.now();playButton.textContent='Ⅱ Pausar';
    raf=requestAnimationFrame(tick);
  }
  function insertClip(clip,at){
    if(!clip||!Array.isArray(clip.keys)||!clip.keys.length)return false;
    const start=clamp(numeric(at)?at:playhead,0,duration);
    const clipDuration=clamp(numeric(clip.duration)?clip.duration:Math.max(...clip.keys.map(k=>k.time||0)),.25,120);
    const inserted=clip.keys.filter(k=>numeric(k.time)&&k.pose&&k.pose.state&&k.pose.manual)
      .map((k,index)=>({id:'motion-'+Date.now()+'-'+index,time:Number((start+k.time).toFixed(3)),pose:clone(k.pose)}));
    if(!inserted.length)return false;
    const before=keys.filter(k=>k.time<start);
    const after=keys.filter(k=>k.time>=start).map(k=>({...k,time:Number((k.time+clipDuration+.05).toFixed(3))}));
    keys=[...before,...inserted,...after].sort((a,b)=>a.time-b.time);
    const end= Math.max(start+clipDuration+1,...after.map(k=>k.time+1),duration);
    duration=clamp(end,2,120);
    if(durationInput)durationInput.value=String(duration);
    setPlayhead(start,true);renderTrack();changed();
    return true;
  }
  function exportData(){return {version:1,duration:duration,keys:clone(keys)};}
  function importData(data){
    if(!data||data.version!==1||!Array.isArray(data.keys))return;
    keys=data.keys.filter(k=>numeric(k.time)&&k.time>=0&&k.pose&&k.pose.state&&k.pose.manual)
      .map(k=>({id:String(k.id||('key-'+k.time)),time:clamp(k.time,0,3600),pose:clone(k.pose)})).sort((a,b)=>a.time-b.time);
    duration=clamp(numeric(data.duration)?data.duration:Math.max(12,...keys.map(k=>k.time+1)),2,3600);
    if(durationInput)durationInput.value=String(duration);setPlayhead(0,false);changed();
  }
  function buildUI(){
    const panel=document.querySelector('#p-guion'),script=document.querySelector('#script');
    if(!panel||!script||document.querySelector('#np-timeline'))return;
    root=document.createElement('section');root.id='np-timeline';
    const style=document.createElement('style');
    style.textContent='#np-timeline{margin:18px 0;padding:14px;border:1px solid var(--line);border-radius:8px;background:var(--panel);color:var(--fg)}#np-timeline h2{margin:0 0 5px}#np-timeline p{font-size:13px}.np-tl-toolbar{display:flex;gap:7px;flex-wrap:wrap;align-items:center;margin:10px 0}.np-tl-toolbar button{border:1px solid var(--line);border-radius:6px;background:var(--bg);color:var(--fg);padding:7px 10px;font:inherit;font-size:13px}.np-tl-toolbar button.primary{background:var(--accent);border-color:var(--accent);color:var(--on);font-weight:700}.np-tl-time{margin-left:auto;font:12px ui-monospace,monospace;color:var(--muted)}.np-tl-scrub{width:100%;accent-color:var(--accent)}.np-tl-track{height:38px;position:relative;margin:10px 0 4px;border:1px solid var(--line);border-radius:5px;background:repeating-linear-gradient(90deg,transparent 0,transparent calc(10% - 1px),var(--line) 10%)}.np-key-marker{position:absolute;top:4px;cursor:grab;transform:translateX(-50%);border:0;background:transparent;color:var(--accent);font-size:20px;line-height:24px;padding:0 4px;cursor:pointer}.np-playhead{position:absolute;top:-1px;bottom:-1px;width:2px;background:var(--fg);pointer-events:none;transform:translateX(-1px)}.np-tl-meta{display:flex;justify-content:space-between;gap:10px;color:var(--muted);font-size:12px}.np-tl-duration{display:inline-flex;align-items:center;gap:6px;margin-left:auto;font-size:12px}.np-tl-duration input{width:58px;padding:4px;border:1px solid var(--line);border-radius:4px;background:var(--bg);color:var(--fg)}';
    root.innerHTML='<h2>Línea de tiempo · Poses y articulaciones</h2><p>Coloca el personaje en una pose, añade una clave, cambia su posición y añade otra. La interpolación suaviza el movimiento entre ambas sin alterar sus ilustraciones.</p><div class="np-tl-toolbar"><button type="button" class="primary" id="np-add-key">＋ Añadir clave</button><button type="button" id="np-remove-key">− Quitar clave</button><button type="button" id="np-play">▶ Reproducir</button><button type="button" id="np-stop">■ Detener</button><span class="np-tl-time" id="np-time">0.00 s</span></div><input class="np-tl-scrub" id="np-scrub" type="range" min="0" max="1200" step="1" value="0" aria-label="Posición de la línea de tiempo"><div class="np-tl-track" id="np-track" aria-label="Claves de animación"></div><div class="np-tl-meta"><span id="np-key-count">0 claves</span><label class="np-tl-duration">Duración <input id="np-duration" type="number" min="2" max="120" step="1" value="12"> s</label></div>';
    root.prepend(style);script.insertAdjacentElement('afterend',root);
    range=root.querySelector('#np-scrub');timeLabel=root.querySelector('#np-time');track=root.querySelector('#np-track');
    playButton=root.querySelector('#np-play');keyCount=root.querySelector('#np-key-count');durationInput=root.querySelector('#np-duration');
    range.addEventListener('input',()=>setPlayhead(Number(range.value)/100,true));
    root.querySelector('#np-add-key').addEventListener('click',addKey);
    root.querySelector('#np-remove-key').addEventListener('click',removeKey);
    playButton.addEventListener('click',play);
    root.querySelector('#np-stop').addEventListener('click',()=>{stop();setPlayhead(0,true);});
    durationInput.addEventListener('change',()=>{duration=clamp(Number(durationInput.value)||12,2,120);durationInput.value=String(duration);setPlayhead(playhead,false);changed();});
    bindTrackPointer();renderTrack();
  }
  window.__timeline={export:exportData,import:importData,addKey:addKey,insert:insertClip,getPlayhead:()=>playhead,stop:stop};
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',buildUI,{once:true});else buildUI();
})();