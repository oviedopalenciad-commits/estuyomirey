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
    const candidates = [a.armGeo(0), a.armGeo(1)].map((geo, index) => ({index, distance:distance(point, geo.w)})).sort((x,y)=>x.distance-y.distance);
    if (!candidates.length || candidates[0].distance > 58) return;
    dragging = candidates[0].index;
    pointerId = event.pointerId;
    window.__projectHistory?.begin?.();
    try { canvas.setPointerCapture(event.pointerId); } catch (_) {}
    canvas.style.cursor = 'grabbing';
    event.preventDefault();
  });
  canvas.addEventListener('pointermove', event => {
    if (dragging < 0 || (pointerId !== null && event.pointerId !== pointerId)) return;
    solve(dragging, pointInCharacter(event));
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
  canvas.addEventListener('lostpointercapture', finish);
})();