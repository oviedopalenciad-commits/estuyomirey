(() => {
  'use strict';
  window.__motionLibrary = {loaded:true,mounted:false,attempts:0,last:null,count:0};
  const STORAGE = 'nada-personal.motion-library.v1';
  let motions = [];
  let panel = null;
  const note = message => {
    const el = panel?.querySelector('#motion-note') || document.querySelector('#note');
    if (el) el.textContent = message;
  };
  const persist = () => {
    try { localStorage.setItem(STORAGE, JSON.stringify(motions)); }
    catch (error) { note('No se pudo guardar la biblioteca: ' + error.message); }
  };
  const render = () => {
    const select = panel?.querySelector('#motion-select');
    if (!select) return;
    const selected = select.value;
    select.textContent = '';
    motions.forEach(motion => {
      const option = document.createElement('option');
      option.value = motion.id;
      option.textContent = motion.name + ' · ' + motion.keys.length + ' claves';
      select.append(option);
    });
    if (motions.some(motion => motion.id === selected)) select.value = selected;
    const remove = panel.querySelector('#motion-delete');
    const insert = panel.querySelector('#motion-insert');
    const compose = panel.querySelector('#motion-compose');
    if (remove) remove.disabled = motions.length === 0;
    if (insert) insert.disabled = motions.length === 0;
    if (compose) compose.disabled = !motions.some(motion => motion.id === select.value);
  };
  const saveCurrent = () => {
    const timeline = window.__timeline?.export?.();
    if (!timeline || timeline.keys.length < 2) {
      note('Necesitas al menos dos claves en la timeline para guardar un movimiento.');
      return;
    }
    const nameInput = panel.querySelector('#motion-name');
    const name = (nameInput.value || '').trim().slice(0,60) || ('Movimiento ' + String(motions.length + 1).padStart(2,'0'));
    const start = Math.min(...timeline.keys.map(key => key.time));
    const end = Math.max(...timeline.keys.map(key => key.time));
    const keys = timeline.keys.map((key,index) => ({
      id:'clip-'+index,
      time:Number((key.time-start).toFixed(3)),
      pose:JSON.parse(JSON.stringify(key.pose)),
      easing:['linear','easeIn','easeOut','easeInOut'].includes(key.easing)?key.easing:'easeInOut'
    }));
    const clip = {id:'motion-'+Date.now()+'-'+motions.length,name,duration:Math.max(.25,end-start),keys};
    motions.push(clip);
    persist();
    render();
    panel.querySelector('#motion-select').value = clip.id;
    render();
    note('Movimiento guardado en tu biblioteca local.');
  };
  const insertSelected = () => {
    const id = panel.querySelector('#motion-select').value;
    const clip = motions.find(item => item.id === id);
    if (!clip) return;
    const inserted = window.__timeline?.insert?.(clip);
    note(inserted ? 'Movimiento insertado. Las claves posteriores se desplazaron para conservar la secuencia.' : 'No se pudo insertar el movimiento.');
  };
  const composeSelected = () => {
    const id=panel.querySelector('#motion-select').value,clip=motions.find(item=>item.id===id);
    if(!clip)return;
    const channel=panel.querySelector('#motion-channel').value;
    const ok=window.__timeline?.composeOverlay?.(clip,window.__timeline.getPlayhead(),channel);
    note(ok?'Movimiento superpuesto en el canal '+channel+'. Se combinaron las claves de ambos movimientos.':'No se pudo componer el movimiento.');
  };
  const deleteSelected = () => {
    const id = panel.querySelector('#motion-select').value;
    if (!id) return;
    motions = motions.filter(item => item.id !== id);
    persist();
    render();
    note('Movimiento eliminado de la biblioteca.');
  };
  const mount = () => {
    window.__motionLibrary.attempts++;
    const timeline = document.querySelector('#np-timeline');
    const host = document.querySelector('#p-guion');
    const anchor = timeline || host?.querySelector('#script');
    if (!anchor || !host || panel) { window.__motionLibrary.last={timeline:Boolean(timeline),host:Boolean(host),anchor:Boolean(anchor),panel:Boolean(panel)}; return false; }
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE) || '[]');
      if (Array.isArray(saved)) motions = saved.filter(item => item && typeof item.id === 'string' && typeof item.name === 'string' && Array.isArray(item.keys));
    } catch (_) { motions = []; }
    panel = document.createElement('section');
    panel.id = 'np-motion-library';
    panel.innerHTML = '<h2>Biblioteca de movimientos</h2><p>Guarda la secuencia de claves actual como un movimiento reutilizable. Al insertarlo, las claves posteriores se desplazan para componer la animación.</p><div class="motion-tools"><label for="motion-name">Nombre</label><input id="motion-name" maxlength="60" placeholder="Ej. Saludo y despedida"><button type="button" id="motion-save">Guardar movimiento</button></div><div class="motion-tools"><label for="motion-select">Biblioteca</label><select id="motion-select" aria-label="Movimiento guardado"></select><button type="button" id="motion-insert" disabled>Insertar en la timeline</button><button type="button" id="motion-delete" disabled>Eliminar</button></div>\n    <div class="motion-tools"><label for="motion-channel">Canal</label><select id="motion-channel"><option value="face">Rostro</option><option value="upper">Tren superior</option><option value="lower">Tren inferior</option><option value="all">Cuerpo completo</option></select><button type="button" id="motion-compose" disabled>Superponer en el cabezal</button></div><p id="motion-note" role="status"></p>';
    const style = document.createElement('style');
    style.textContent = '#np-motion-library{margin:14px 0;padding:14px;border:1px solid var(--line);border-radius:8px;background:var(--panel);color:var(--fg)}#np-motion-library h2{margin:0 0 5px}#np-motion-library p{font-size:13px;color:var(--muted)}#np-motion-library .motion-tools{display:flex;align-items:center;gap:7px;flex-wrap:wrap;margin:8px 0}#np-motion-library label{font-size:12px;color:var(--muted)}#np-motion-library input,#np-motion-library select{min-width:130px;max-width:240px;padding:6px;border:1px solid var(--line);border-radius:5px;background:var(--bg);color:var(--fg)}#np-motion-library button{font:inherit;font-size:12px;padding:7px 9px;border:1px solid var(--line);border-radius:5px;background:var(--bg);color:var(--fg)}#np-motion-library button:disabled{opacity:.45;cursor:not-allowed}';
    panel.prepend(style);
    anchor.insertAdjacentElement('afterend',panel);
    window.__motionLibrary.mounted=true;window.__motionLibrary.count=motions.length;
    panel.querySelector('#motion-save').addEventListener('click',saveCurrent);
    panel.querySelector('#motion-insert').addEventListener('click',insertSelected);
    panel.querySelector('#motion-delete').addEventListener('click',deleteSelected);
    panel.querySelector('#motion-compose').addEventListener('click',composeSelected);
    panel.querySelector('#motion-select').addEventListener('change',render);
    render();
    return true;
  };
  const wait = setInterval(() => { if (mount()) clearInterval(wait); },100);
})();