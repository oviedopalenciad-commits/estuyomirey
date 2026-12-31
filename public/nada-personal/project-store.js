(() => {
  'use strict';
  const KEY = 'nada-personal.project.v1';
  const VERSION = 1;
  const WORKSPACE_FORMAT = 'nada-personal-workspace';
  const MAX_SCENES = 50;
  const MANUAL_JOINTS = ['brazo_izq','codo_izq','brazo_der','codo_der','hombro_izq','hombro_der','torso','cabeza','pierna_izq','rodilla_izq','pierna_der','rodilla_der','parpado'];
  let api = null;
  let workspace = null;
  let defaultProject = null;
  let lastSaved = '';
  let restoreDone = false;
  let sceneSelect = null;
  let sceneCount = null;
  let undoStack = [];
  let redoStack = [];
  let historyPending = false;

  const safeCopy = value => JSON.parse(JSON.stringify(value));
  const mergeKnown = (target, source) => {
    if (!source || typeof source !== 'object' || Array.isArray(source)) return;
    for (const key of Object.keys(target)) {
      if (!Object.prototype.hasOwnProperty.call(source, key) || key === '__proto__') continue;
      const current = target[key], incoming = source[key];
      if (key === 'man' && current && typeof current === 'object' && incoming && typeof incoming === 'object') {
        for (const joint of MANUAL_JOINTS) {
          if (Number.isFinite(incoming[joint])) current[joint] = incoming[joint];
          else delete current[joint];
        }
      } else if (current === null && (incoming === null || ['string', 'number', 'boolean'].includes(typeof incoming))) target[key] = incoming;
      else if (typeof current === 'number' && Number.isFinite(incoming)) target[key] = incoming;
      else if (typeof current === 'string' && typeof incoming === 'string') target[key] = incoming;
      else if (typeof current === 'boolean' && typeof incoming === 'boolean') target[key] = incoming;
      else if (current && typeof current === 'object' && incoming && typeof incoming === 'object' && !Array.isArray(incoming)) {
        mergeKnown(current, incoming);
      }
    }
  };
  const captureProject = () => ({
    format: 'nada-personal-project',
    version: VERSION,
    state: safeCopy(api.S),
    controls: safeCopy(api.C),
    script: document.querySelector('#script')?.value || '',
    spokenText: document.querySelector('#text')?.value || '',
    speed: Number(document.querySelector('#speed')?.value || 1),
    canvasFormat: document.querySelector('#format')?.value || '1280x720',
    timeline: window.__timeline?.export?.() || null
  });
  const applyProject = project => {
    window.dispatchEvent(new CustomEvent('np-scene-change', {detail:{sceneId:workspace?.activeSceneId || 'scene-1'}}));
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
    else window.__timeline?.import?.({version:1,duration:12,keys:[]});
    api.refresh?.();
  };
  const makeId = () => 'scene-' + (window.crypto?.randomUUID?.() || Date.now() + '-' + Math.random().toString(16).slice(2));
  const activeScene = () => workspace?.scenes.find(scene => scene.id === workspace.activeSceneId) || null;
  window.__projectWorkspace = { get activeSceneId(){ return workspace?.activeSceneId || 'scene-1'; } };
  const renderHistory = () => {
    const undo = document.querySelector('#history-undo');
    const redo = document.querySelector('#history-redo');
    if (undo) undo.disabled = undoStack.length === 0;
    if (redo) redo.disabled = redoStack.length === 0;
  };
  const clearHistory = () => { undoStack = []; redoStack = []; historyPending = false; renderHistory(); };
  const beginHistory = () => {
    if (!api?.ready || historyPending) return;
    historyPending = true;
    undoStack.push(captureProject());
    if (undoStack.length > 80) undoStack.shift();
    redoStack = [];
    renderHistory();
  };
  const endHistory = () => { if (!historyPending) return; historyPending = false; renderHistory(); saveLocal(); };
  const undo = () => {
    if (!undoStack.length) return;
    redoStack.push(captureProject());
    const previous = undoStack.pop();
    historyPending = false;
    applyProject(previous);
    renderHistory();
    saveLocal();
  };
  const redo = () => {
    if (!redoStack.length) return;
    undoStack.push(captureProject());
    const next = redoStack.pop();
    historyPending = false;
    applyProject(next);
    renderHistory();
    saveLocal();
  };
  const captureActiveScene = () => {
    const scene = activeScene();
    if (scene && api?.ready) scene.project = captureProject();
  };
  const workspaceSnapshot = () => {
    captureActiveScene();
    return { format: WORKSPACE_FORMAT, version: VERSION, activeSceneId: workspace.activeSceneId, scenes: safeCopy(workspace.scenes) };
  };
  const renderScenes = () => {
    if (!sceneSelect || !workspace) return;
    sceneSelect.textContent = '';
    workspace.scenes.forEach((scene, index) => {
      const option = document.createElement('option');
      option.value = scene.id;
      option.textContent = scene.name || ('Escena ' + (index + 1));
      sceneSelect.append(option);
    });
    sceneSelect.value = workspace.activeSceneId;
    if (sceneCount) sceneCount.textContent = workspace.scenes.length + '/' + MAX_SCENES + ' escenas';
    const remove = document.querySelector('#scene-delete');
    const duplicate = document.querySelector('#scene-duplicate');
    if (remove) remove.disabled = workspace.scenes.length <= 1;
    if (duplicate) duplicate.disabled = workspace.scenes.length >= MAX_SCENES;
    const create = document.querySelector('#scene-new');
    if (create) create.disabled = workspace.scenes.length >= MAX_SCENES;
  };
  const saveLocal = () => {
    if (!api || !api.ready || !workspace) return;
    try {
      const data = JSON.stringify(workspaceSnapshot());
      if (data !== lastSaved) {
        localStorage.setItem(KEY, data);
        lastSaved = data;
      }
    } catch (error) {
      const note = document.querySelector('#note');
      if (note) note.textContent = 'No se pudo guardar automáticamente: ' + error.message;
    }
  };
  const applyWorkspace = data => {
    if (!data || data.format !== WORKSPACE_FORMAT || data.version !== VERSION || !Array.isArray(data.scenes) || !data.scenes.length) {
      throw new Error('El archivo no contiene un espacio de trabajo válido.');
    }
    if (data.scenes.length > MAX_SCENES) throw new Error('El espacio de trabajo supera el límite de ' + MAX_SCENES + ' escenas.');
    const scenes = data.scenes.filter(scene => scene && typeof scene.id === 'string' && scene.project?.format === 'nada-personal-project');
    if (!scenes.length) throw new Error('El espacio de trabajo no contiene escenas compatibles.');
    clearHistory();
    workspace = {
      format: WORKSPACE_FORMAT,
      version: VERSION,
      activeSceneId: scenes.some(scene => scene.id === data.activeSceneId) ? data.activeSceneId : scenes[0].id,
      scenes: scenes.map((scene, index) => ({id:scene.id,name:typeof scene.name === 'string' ? scene.name.slice(0,80) : 'Escena ' + (index + 1),project:safeCopy(scene.project)}))
    };
    const scene = activeScene();
    applyProject(scene.project);
    renderScenes();
  };
  const download = (name, content, type) => {
    const blob = new Blob([content], {type});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const switchScene = id => {
    if (!workspace || id === workspace.activeSceneId) return;
    captureActiveScene();
    const next = workspace.scenes.find(scene => scene.id === id);
    if (!next) return;
    workspace.activeSceneId = id;
    clearHistory();
    applyProject(next.project);
    renderScenes();
    saveLocal();
  };
  const createScene = () => {
    if (!workspace || workspace.scenes.length >= MAX_SCENES) return;
    captureActiveScene();
    const number = workspace.scenes.length + 1;
    const scene = {id:makeId(),name:'Escena ' + String(number).padStart(2,'0'),project:safeCopy(defaultProject)};
    workspace.scenes.push(scene);
    workspace.activeSceneId = scene.id;
    clearHistory();
    applyProject(scene.project);
    renderScenes();
    saveLocal();
    const note = document.querySelector('#note');
    if (note) note.textContent = 'Nueva escena creada. Las demás escenas conservan su contenido.';
  };
  const duplicateScene = async () => {
    if (!workspace || workspace.scenes.length >= MAX_SCENES) return;
    captureActiveScene();
    const source = activeScene();
    const number = workspace.scenes.length + 1;
    const scene = {id:makeId(),name:(source.name || 'Escena') + ' · copia',project:safeCopy(source.project)};
    const note=document.querySelector('#note');if(note)note.textContent='Duplicando escena y sus recursos…';
    try { if(window.__sceneAssets?.duplicateScene) await window.__sceneAssets.duplicateScene(source.id,scene.id); }
    catch(error){if(note)note.textContent='No se pudo duplicar la escena: '+(error.message||error);return;}
    workspace.scenes.push(scene);
    workspace.activeSceneId = scene.id;
    clearHistory();
    applyProject(scene.project);
    renderScenes();
    saveLocal();
    if (note) note.textContent = 'Escena duplicada con sus poses, guion, claves y recursos.';
  };
  const deleteScene = async () => {
    if (!workspace || workspace.scenes.length <= 1) return;
    const index = workspace.scenes.findIndex(scene => scene.id === workspace.activeSceneId);
    const removed = workspace.scenes[index];
    const note=document.querySelector('#note');
    try { if(window.__sceneAssets?.deleteScene) await window.__sceneAssets.deleteScene(removed.id); }
    catch(error){if(note)note.textContent='La escena se eliminará, pero no se pudieron limpiar todos sus medios: '+(error.message||error);}
    workspace.scenes.splice(index, 1);
    const next = workspace.scenes[Math.min(index, workspace.scenes.length - 1)];
    workspace.activeSceneId = next.id;
    clearHistory();
    applyProject(next.project);
    renderScenes();
    saveLocal();
    const note = document.querySelector('#note');
    if (note) note.textContent = 'Escena eliminada.';
  };
  window.__projectHistory = { begin: beginHistory, end: endHistory };
  const mount = () => {
    api = window.__anim;
    if (!api?.ready || restoreDone) return false;
    restoreDone = true;
    defaultProject = captureProject();
    defaultProject.script = '';
    defaultProject.spokenText = '';
    defaultProject.timeline = {version:1,duration:12,keys:[]};
    workspace = {format:WORKSPACE_FORMAT,version:VERSION,activeSceneId:'scene-1',scenes:[{id:'scene-1',name:'Escena 01',project:safeCopy(defaultProject)}]};
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const saved = JSON.parse(raw);
        if (saved?.format === WORKSPACE_FORMAT) applyWorkspace(saved);
        else if (saved?.format === 'nada-personal-project' && saved.version === VERSION) {
          workspace.scenes[0].project = saved;
          applyProject(saved);
        }
        lastSaved = JSON.stringify(workspaceSnapshot());
      }
    } catch (error) {
      const note = document.querySelector('#note');
      if (note) note.textContent = 'No se pudo recuperar el último proyecto: ' + error.message;
    }

    const bar = document.querySelector('.left .bar');
    const sceneBar = document.createElement('div');
    sceneBar.id = 'scene-workspace';
    sceneBar.innerHTML = '<label for="scene-select">Escena</label><select id="scene-select" aria-label="Escena activa"></select><button type="button" id="scene-new">＋ Nueva</button><button type="button" id="scene-duplicate">Duplicar</button><button type="button" id="scene-delete">Eliminar</button><span id="scene-count"></span><span class="history-separator"></span><button type="button" id="history-undo" disabled>↶ Deshacer</button><button type="button" id="history-redo" disabled>↷ Rehacer</button>';
    const style = document.createElement('style');
    style.textContent = '#scene-workspace{display:flex;align-items:center;gap:7px;flex-wrap:wrap;margin:8px 0;padding:9px 10px;border:1px solid var(--line);border-radius:7px;background:var(--panel);color:var(--fg)}#scene-workspace label,#scene-count{font-size:12px;color:var(--muted)}#scene-workspace select{min-width:130px;max-width:220px}#scene-workspace button{font:inherit;font-size:12px;padding:6px 9px;border:1px solid var(--line);border-radius:5px;background:var(--bg);color:var(--fg)}#scene-workspace button:disabled{opacity:.45;cursor:not-allowed}#scene-count{margin-left:auto}';
    sceneBar.prepend(style);
    if (bar) bar.insertAdjacentElement('beforebegin',sceneBar);
    sceneSelect = sceneBar.querySelector('#scene-select');
    sceneCount = sceneBar.querySelector('#scene-count');
    sceneSelect.addEventListener('change', () => switchScene(sceneSelect.value));
    sceneBar.querySelector('#scene-new').addEventListener('click', createScene);
    sceneBar.querySelector('#scene-duplicate').addEventListener('click', duplicateScene);
    sceneBar.querySelector('#scene-delete').addEventListener('click', deleteScene);
    sceneBar.querySelector('#history-undo').addEventListener('click', undo);
    sceneBar.querySelector('#history-redo').addEventListener('click', redo);
    document.addEventListener('click', event => {
      const target = event.target instanceof Element ? event.target : null;
      if (target?.closest('button[data-cmd],#np-add-key,#np-remove-key,#reset')) beginHistory();
    }, true);
    document.addEventListener('click', endHistory);
    document.addEventListener('pointerdown', event => {
      const target = event.target;
      if (target instanceof HTMLInputElement && target.id.startsWith('j-')) beginHistory();
    }, true);
    document.addEventListener('pointerup', endHistory, true);
    document.addEventListener('keydown', event => {
      const target = event.target;
      const editable = target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || (target instanceof HTMLElement && target.isContentEditable);
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z' && !editable) {
        event.preventDefault(); event.shiftKey ? redo() : undo(); return;
      }
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'y' && !editable) {
        event.preventDefault(); redo(); return;
      }
      if (target instanceof HTMLInputElement && target.id.startsWith('j-') && ['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'].includes(event.key)) beginHistory();
    }, true);
    document.addEventListener('keyup', event => {
      if (event.target instanceof HTMLInputElement && event.target.id.startsWith('j-')) endHistory();
    }, true);
    renderScenes();
    renderHistory();

    const save = document.createElement('button');
    save.type = 'button'; save.id = 'project-export'; save.textContent = 'Guardar espacio de trabajo';
    save.addEventListener('click', async () => {
      saveLocal();
      try {
        const snapshot=workspaceSnapshot();
        if(window.__sceneAssets?.exportWorkspace)snapshot.sceneAssets=await window.__sceneAssets.exportWorkspace(workspace.scenes.map(scene=>scene.id));
        download('nada-personal-espacio-de-trabajo.json',JSON.stringify(snapshot,null,2),'application/json');
        const note=document.querySelector('#note');if(note)note.textContent='Espacio de trabajo exportado con sus medios y capas.';
      } catch(error) { const note=document.querySelector('#note');if(note)note.textContent='No se pudo exportar los medios: '+(error.message||error); }
    });
    const open = document.createElement('button');
    open.type = 'button'; open.id = 'project-import'; open.textContent = 'Abrir espacio de trabajo';
    const input = document.createElement('input');
    input.type = 'file'; input.accept = 'application/json,.json'; input.hidden = true; input.id = 'project-file';
    input.addEventListener('change', async () => {
      const file = input.files?.[0];
      if (!file) return;
      try {
        const imported = JSON.parse(await file.text());
        if (imported?.format === WORKSPACE_FORMAT) { applyWorkspace(imported); if(imported.sceneAssets&&window.__sceneAssets?.importWorkspace) await window.__sceneAssets.importWorkspace(imported.sceneAssets,workspace.scenes.map(scene=>scene.id)); }
        else if (imported?.format === 'nada-personal-project' && imported.version === VERSION) {
          const id = makeId();
          workspace = {format:WORKSPACE_FORMAT,version:VERSION,activeSceneId:id,scenes:[{id,name:'Escena importada',project:imported}]};
          applyProject(imported);
          renderScenes();
        } else throw new Error('El archivo no es un espacio de trabajo compatible.');
        saveLocal();
        const note = document.querySelector('#note');
        if (note) note.textContent = 'Espacio de trabajo cargado con ' + workspace.scenes.length + ' escena(s).';
      } catch (error) {
        const note = document.querySelector('#note');
        if (note) note.textContent = 'No se pudo abrir el espacio de trabajo: ' + error.message;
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