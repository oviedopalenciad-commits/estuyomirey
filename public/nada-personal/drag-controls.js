(() => {
  'use strict';
  const canvas = document.querySelector('#stage');
  if (!canvas) return;
  const api = () => window.__anim;
  const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
  const distance = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
  const angleDistance = (a, b) => Math.abs((((a - b) % 360) + 540) % 360 - 180);
  let dragging = -1;
  let pointerId = null;

  const pointInCharacter = event => {
    const a = api(), rect = canvas.getBoundingClientRect();
    const x = (event.clientX - rect.left) * canvas.width / rect.width;
    const y = (event.clientY - rect.top) * canvas.height / rect.height;
    return [
      (x - canvas.width / 2) / a.C.s + a.C.cx - a.S.x,
      (y - canvas.height / 2) / a.C.s + a.C.cy
    ];
  };
  const bodyPoint = (x,y) => {
    const a=api(),C=a.C,lean=C.lean*Math.PI/180,dx=(x-208)*C.sx,dy=(y-600)*C.sy;
    return [208+C.bx+dx*Math.cos(lean)-dy*Math.sin(lean),600+C.by+(C.hop||0)+dx*Math.sin(lean)+dy*Math.cos(lean)];
  };
  const headHandle = () => {
    const a=api(),C=a.C,hr=C.hr*Math.PI/180;
    return bodyPoint(208+C.hx+38*Math.cos(hr),255+C.hy+38*Math.sin(hr));
  };
  const torsoHandle = () => bodyPoint(260,520);
  const solveLeg = (index,target) => {
    const a=api(),geo=a.legGeo(index),dx=target[0]-geo.h[0],dy=target[1]-geo.h[1],raw=Math.hypot(dx,dy);
    const reach=clamp(raw,Math.abs(geo.l1-geo.l2)+.5,geo.l1+geo.l2-.5),base=Math.atan2(dy,dx);
    const cosine=clamp((geo.l1*geo.l1+reach*reach-geo.l2*geo.l2)/(2*geo.l1*reach),-1,1),offset=Math.acos(cosine);
    const candidates=[base-offset,base+offset].map(t1=>{
      const knee=[geo.h[0]+geo.l1*Math.cos(t1),geo.h[1]+geo.l1*Math.sin(t1)];
      const foot=[geo.h[0]+(dx*reach/Math.max(.001,raw)),geo.h[1]+(dy*reach/Math.max(.001,raw))];
      const t2=Math.atan2(foot[1]-knee[1],foot[0]-knee[0]);
      return {t1,t2,score:angleDistance(t1*180/Math.PI,geo.t1*180/Math.PI)+angleDistance(t2*180/Math.PI,geo.t2*180/Math.PI)};
    }).sort((x,y)=>x.score-y.score)[0];
    const side=index?'der':'izq',hipDelta=(candidates.t1-geo.baseA)*180/Math.PI,kneeDelta=(candidates.t2-geo.baseB)*180/Math.PI-hipDelta;
    a.run('mover pierna_'+side+' '+clamp(hipDelta,-55,55).toFixed(2),true);
    a.run('mover rodilla_'+side+' '+clamp(kneeDelta,-120,120).toFixed(2),true);
  };
  const dragHead = point => {
    const a=api(),C=a.C,pivot=bodyPoint(208+C.hx,255+C.hy);
    const angle=Math.atan2(point[1]-pivot[1],point[0]-pivot[0])*180/Math.PI;
    const expr=a.EXPR[a.S.expr]?.head||0,head=a.HEADS?.[a.S.head]?.hr||0;
    a.run('mover cabeza '+clamp(angle-expr-head,-22,22).toFixed(2),true);
  };
  const dragTorso = point => {
    const a=api(),pivot=bodyPoint(208,600),angle=Math.atan2(point[1]-pivot[1],point[0]-pivot[0])*180/Math.PI;
    const baseline=Math.atan2(-80,52)*180/Math.PI,base=a.TORSOS?.[a.S.torso]?.lean||0;
    a.run('mover torso '+clamp(angle-baseline-base,-15,15).toFixed(2),true);
  };
  const solve = (index, target) => {
    const a = api(), geo = a.armGeo(index), d = geo.d;
    const l1 = distance(d.S, d.E), l2 = distance(d.E, d.W);
    const dx = target[0] - geo.s[0], dy = target[1] - geo.s[1];
    const rawDistance = Math.hypot(dx, dy);
    const minReach = Math.abs(l1 - l2) + .5, maxReach = l1 + l2 - .5;
    const reach = clamp(rawDistance, minReach, maxReach);
    const base = Math.atan2(dy, dx);
    const cosine = clamp((l1*l1 + reach*reach - l2*l2) / (2*l1*reach), -1, 1);
    const offset = Math.acos(cosine);
    const candidates = [base - offset, base + offset].map(shoulder => {
      const elbow = [geo.s[0] + l1*Math.cos(shoulder), geo.s[1] + l1*Math.sin(shoulder)];
      const wrist = [geo.s[0] + (target[0] - geo.s[0]) * reach / Math.max(.001, rawDistance),
                     geo.s[1] + (target[1] - geo.s[1]) * reach / Math.max(.001, rawDistance)];
      const forearm = Math.atan2(wrist[1] - elbow[1], wrist[0] - elbow[0]);
      return { shoulder: shoulder * 180 / Math.PI, elbow: forearm * 180 / Math.PI };
    });
    const best = candidates.sort((left, right) =>
      (angleDistance(left.shoulder, geo.a) + angleDistance(left.elbow, geo.b)) -
      (angleDistance(right.shoulder, geo.a) + angleDistance(right.elbow, geo.b))
    )[0];
    const side = index ? 'der' : 'izq';
    const shoulderManual = index ? 90 - best.shoulder : best.shoulder - 90;
    const elbowManual = index ? best.shoulder - best.elbow : best.elbow - best.shoulder;
    a.run('mover brazo_' + side + ' ' + clamp(shoulderManual, -10, 180).toFixed(2), true);
    a.run('mover codo_' + side + ' ' + clamp(elbowManual, -150, 150).toFixed(2), true);
  };
  canvas.style.touchAction = 'none';
  canvas.style.cursor = 'default';
  canvas.addEventListener('pointerdown', event => {
    const a = api();
    if (!a?.ready || a.S.view !== 'frente' || a.S.pose || /_a_la_/.test(a.S.legs || '')) return;
    const point = pointInCharacter(event);
    const candidates = [
      ...[a.armGeo(0),a.armGeo(1)].map((geo,index)=>({index,distance:distance(point,geo.w)})),
      ...(!a.HEADS?.[a.S.head]?.f?[{index:2,distance:distance(point,headHandle())}]:[]),
      ...(!a.TORSOS?.[a.S.torso]?.f?[{index:3,distance:distance(point,torsoHandle())}]:[]),
      ...[a.legGeo(0),a.legGeo(1)].map((geo,index)=>({index:index+4,distance:distance(point,geo.foot)}))
    ].sort((x,y)=>x.distance-y.distance);
    if (!candidates.length || candidates[0].distance > 58) return;
    dragging = candidates[0].index;
    if(dragging>=4)a.run('piernas quieto',true);
    pointerId = event.pointerId;
    window.__projectHistory?.begin?.();
    try { canvas.setPointerCapture(event.pointerId); } catch (_) {}
    canvas.style.cursor = 'grabbing';
    event.preventDefault();
  });
  canvas.addEventListener('pointermove', event => {
    if (dragging < 0) {
      const a=api();
      if(!a?.ready||a.S.view!=='frente'||a.S.pose||/_a_la_/.test(a.S.legs||'')){canvas.style.cursor='default';return;}
      const point=pointInCharacter(event),distances=[
        distance(point,a.armGeo(0).w),distance(point,a.armGeo(1).w),
        ...(!a.HEADS?.[a.S.head]?.f?[distance(point,headHandle())]:[]),
        ...(!a.TORSOS?.[a.S.torso]?.f?[distance(point,torsoHandle())]:[]),
        distance(point,a.legGeo(0).foot),distance(point,a.legGeo(1).foot)
      ];
      canvas.style.cursor=Math.min(...distances)<=58?'grab':'default';return;
    }
    if(pointerId!==null&&event.pointerId!==pointerId)return;
    const point=pointInCharacter(event);
    if(dragging===0||dragging===1)solve(dragging,point);
    else if(dragging===2)dragHead(point);
    else if(dragging===3)dragTorso(point);
    else if(dragging===4||dragging===5)solveLeg(dragging-4,point);
    event.preventDefault();
  });
  const finish = event => {
    if (dragging < 0 || (pointerId !== null && event.pointerId !== pointerId)) return;
    dragging = -1;
    pointerId = null;
    canvas.style.cursor = 'default';
    window.__projectHistory?.end?.();
  };
  canvas.addEventListener('pointerup', finish);
  canvas.addEventListener('pointercancel', finish);
  canvas.addEventListener('pointerleave',()=>{if(dragging<0)canvas.style.cursor='default';});
  canvas.addEventListener('lostpointercapture', finish);
})();