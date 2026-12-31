(() => {
  'use strict';
  const KEY = 'nada-personal.project.v1';
  const VERSION = 1;
  let api = null;
  let lastSaved = '';
  let restoreDone = false;

  const safeCopy = value => JSON.parse(JSON.stringify(value));
  const mergeKnown = (target, source) => {
    if (!source || typeof source !== 'object' || Array.isArray(source)) return;
    for (const key of Object.keys(target)) {
      if (!Object.prototype.hasOwnProperty.call(source, key) || key === '__proto__') continue;
      const current = target[key], incoming = source[key];
      if (current === null && (incoming === null || ['string', 'number', 'boolean'].includes(typeof incoming))) target[key] = incoming;
      else if (typeof current === 'number' && Number.isFinite(incoming)) target[key] = incoming;
      else if (typeof current === 'string' && typeof incoming === 'string') target[key] = incoming;
      else if (typeof current === 'boolean' && typeof incoming === 'boolean') target[key] = incoming;
      else if (current && typeof current === 'object' && incoming && typeof incoming === 'object' && !Array.isArray(incoming)) {
        mergeKnown(current, incoming);
      }
    }
  };
  const snapshot = () => ({
    format: 'nada-personal-project',
    version: VERSION,
    savedAt: new Date().toISOString(),
    state: safeCopy(api.S),
    controls: safeCopy(api.C),
    script: document.querySelector('#script')?.value || '',
    spokenText: document.querySelector('#text')?.value || '',
    speed: Number(document.querySelector('#speed')?.value || 1),
    canvasFormat: document.querySelector('#format')?.value || '1280x720',
    timeline: window.__timeline?.export?.() || null
  });
  const apply = project => {
    if (!project || project.format !== 'nada-personal-project' || project.version !== VERSION) {
      throw new Error('El archivo no es un proyecto compatible de Nada Personal.');
    }
    mergeKnown(api.S, project.state);
    mergeKnown(api.C, project.controls);
    const script = document.querySelector('#script');
    const text = document.querySelector('#text');
    const speed = document.querySelector('#speed');
    const format = document.querySelector('#format');
    if (script && typeof project.script === 'string') script.value = project.script;
    if (text && typeof project.spokenText === 'string') text.value = project.spokenText;
    if (speed && Number.isFinite(project.speed)) speed.value = String(Math.min(1.6, Math.max(.6, project.speed)));
    if (format && ['1280x720', '720x1280'].includes(project.canvasFormat)) {
      format.value = project.canvasFormat;
      const [w, h] = project.canvasFormat.split('x').map(Number);
      document.querySelector('#stage').width = w;
      document.querySelector('#stage').height = h;
      document.querySelector('#stage').classList.toggle('tall', h > w);
    }
    if (api.S.auto !== undefined) document.querySelector('#auto').checked = !!api.S.auto;
    if (project.timeline && window.__timeline?.import) window.__timeline.import(project.timeline);
  };
  const download = (name, content, type) => {
    const blob = new Blob([content], {type});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const saveLocal = () => {
    if (!api || !api.ready) return;
    try {
      const data = JSON.stringify(snapshot());
      if (data !== lastSaved) {
        localStorage.setItem(KEY, data);
        lastSaved = data;
      }
    } catch (error) {
      const note = document.querySelector('#note');
      if (note) note.textContent = 'No se pudo guardar automáticamente: ' + error.message;
    }
  };
  const mount = () => {
    api = window.__anim;
    if (!api?.ready || restoreDone) return false;
    restoreDone = true;
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const project = JSON.parse(raw);
        apply(project);
        lastSaved = raw;
      }
    } catch (error) {
      const note = document.querySelector('#note');
      if (note) note.textContent = 'No se pudo recuperar el último proyecto: ' + error.message;
    }

    const bar = document.querySelector('.left .bar');
    const save = document.createElement('button');
    save.type = 'button'; save.id = 'project-export'; save.textContent = 'Guardar proyecto';
    save.addEventListener('click', () => {
      saveLocal();
      download('nada-personal-proyecto.json', JSON.stringify(snapshot(), null, 2), 'application/json');
    });
    const open = document.createElement('button');
    open.type = 'button'; open.id = 'project-import'; open.textContent = 'Abrir proyecto';
    const input = document.createElement('input');
    input.type = 'file'; input.accept = 'application/json,.json'; input.hidden = true; input.id = 'project-file';
    input.addEventListener('change', async () => {
      const file = input.files?.[0];
      if (!file) return;
      try {
        const project = JSON.parse(await file.text());
        apply(project);
        saveLocal();
        const note = document.querySelector('#note');
        if (note) note.textContent = 'Proyecto cargado correctamente.';
      } catch (error) {
        const note = document.querySelector('#note');
        if (note) note.textContent = 'No se pudo abrir el proyecto: ' + error.message;
      } finally { input.value = ''; }
    });
    open.addEventListener('click', () => input.click());
    bar?.append(save, open, input);

    document.addEventListener('input', saveLocal);
    document.addEventListener('change', saveLocal);
    window.addEventListener('pagehide', saveLocal);
    setInterval(saveLocal, 1200);
    saveLocal();
    return true;
  };
  const wait = setInterval(() => { if (mount()) clearInterval(wait); }, 100);
})();
