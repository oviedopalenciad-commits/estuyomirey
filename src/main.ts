type Pose = {
  head: number; torso: number;
  leftShoulder: number; leftElbow: number;
  rightShoulder: number; rightElbow: number;
  leftHip: number; rightHip: number;
  leftKnee: number; rightKnee: number; leftFoot: number; rightFoot: number; weightShift: number;
  eyeOpen: number; mouthOpen: number; mouthCurve: number; brow: number;
};
type Keyframe = { id: string; frame: number; pose: Pose; easing?: "linear" | "easeIn" | "easeOut" | "easeInOut" };
type BackgroundAsset = { name: string; dataUrl: string };
type MotionChannel = "all" | "face" | "upper" | "lower";
type MotionComponent = { clipId: string; name: string; offset: number; channels: MotionChannel };
type MotionClip = { id: string; name: string; duration: number; keyframes: Array<{ offset: number; pose: Pose; easing?: Keyframe["easing"] }>; components?: MotionComponent[] };
type Project = { schema: 1; name: string; fps: 24; duration: number; keyframes: Keyframe[]; layers?: { character: boolean; background: boolean }; backgroundAsset?: BackgroundAsset; motionLibrary?: MotionClip[] };
type Scene = { id: string; project: Project };
type Workspace = { schema: 1; activeSceneId: string; scenes: Scene[] };
const neutral = (): Pose => ({ head: 0, torso: 0, leftShoulder: 0, leftElbow: 0, rightShoulder: 0, rightElbow: 0, leftHip: 0, rightHip: 0, leftKnee: 0, rightKnee: 0, leftFoot: 0, rightFoot: 0, weightShift: 0, eyeOpen: 100, mouthOpen: 0, mouthCurve: 0, brow: 0 });
const completePose = (value: Partial<Pose>): Pose => ({ ...neutral(), ...value });
const initial: Project = { schema: 1, name: "Mi primera escena", fps: 24, duration: 240, keyframes: [{ id: "kf-0", frame: 0, pose: neutral() }], layers: { character: true, background: true } };
const STORAGE = "estudio-mirey.project.v1";
const root = document.querySelector<HTMLDivElement>("#app");
if (!root) throw new Error("No se encontró el contenedor principal.");
root.innerHTML = `
<div class="app-shell">
  <header class="topbar">
    <div class="brand"><div class="brand-mark">M</div><div><strong>ESTUDIO MIREY</strong><small>ANIMATION WORKSPACE</small></div></div>
    <div class="project-name"><input id="project-name" aria-label="Nombre del proyecto" value="Mi primera escena"><span id="save-state">Guardado local</span></div>
    <div class="top-actions"><button id="undo" title="Deshacer (Ctrl+Z)">↶</button><button id="redo" title="Rehacer (Ctrl+Y)">↷</button><button id="import">Importar</button><button id="export">Proyecto JSON</button><button id="render-video" class="primary">Exportar vídeo</button><a class="legacy-launch" href="/nada-personal/index.html" target="_blank" rel="noopener">Animador Nada Personal ↗</a><input id="file" type="file" accept=".json,application/json" hidden></div>
  </header>
  <main class="workspace">
    <aside class="left-panel">
      <div class="panel-heading"><span>ESCENAS</span><div class="scene-actions"><button id="new-scene" title="Crear escena">＋</button><button id="duplicate-scene" title="Duplicar escena">⧉</button><button id="delete-scene" title="Eliminar escena">×</button></div></div>
      <div id="scene-list" aria-label="Escenas del proyecto"></div>
      <div class="panel-heading layers-heading"><span>CAPAS</span><div><button id="import-background" title="Importar imagen de fondo">＋</button><button id="remove-background" title="Quitar imagen de fondo" disabled>×</button></div><input id="background-file" type="file" accept="image/png,image/jpeg,image/webp" hidden></div>
      <button class="layer-item selected" data-layer="character" aria-pressed="true"><span>◉</span><span>Personaje</span><small>Rig 2D</small></button>
      <button class="layer-item" data-layer="background" aria-pressed="true"><span>▧</span><span>Fondo</span><small id="background-name">Guía</small></button>
      <div class="left-tip"><b>Atajos</b><p>Espacio · Reproducir</p><p>Ctrl + Z · Deshacer</p><p>Ctrl + Y · Rehacer</p><p>Supr · Quitar clave</p></div>
    </aside>
    <section class="center">
      <div class="viewport-toolbar"><div><b>VISOR</b><span id="selection-label">Personaje · Rig completo</span></div><div class="tools"><button class="tool active" title="Seleccionar y mover">↖</button><button class="tool" title="Mover">✥</button><button id="reset-view" title="Centrar vista">⌗</button><span class="zoom-label">100%</span></div></div>
      <div class="stage-wrap"><canvas id="stage" aria-label="Visor interactivo de personaje 2D"></canvas><div class="stage-help">ARRASTRA LOS PUNTOS DE CONTROL PARA POSAR EL PERSONAJE</div><div class="stage-bottom"><span id="drag-status">Listo para editar</span><span>24 FPS · VISTA FRONTAL</span></div></div>
      <section class="timeline">
        <div class="timeline-head"><div><b>LÍNEA DE TIEMPO</b><span id="time-readout">00:00:00</span></div><div class="timeline-actions"><label class="key-easing-label">TRANSICIÓN <select id="key-easing" aria-label="Interpolación del fotograma clave"><option value="linear">Lineal</option><option value="easeIn">Acelerar</option><option value="easeOut">Desacelerar</option><option value="easeInOut" selected>Suave</option></select></label><button id="add-key" class="key-button">＋ Fotograma clave</button><button id="delete-key" title="Eliminar fotograma clave">⌫</button></div></div>
        <div class="transport"><button id="to-start" title="Ir al inicio">|◀</button><button id="play" class="play-button" title="Reproducir">▶</button><button id="to-end" title="Ir al final">▶|</button><span class="transport-divider"></span><label>FPS <b>24</b></label><label>Duración <input id="duration" type="number" min="24" max="2400" step="24" value="240"> f</label><span class="transport-spacer"></span><span id="frame-label">F 000</span></div>
        <div class="ruler" id="ruler"><div class="ruler-ticks" id="ticks"></div></div>
        <div class="track-area"><div class="track-name">Personaje</div><div class="track" id="track"><div class="playhead" id="playhead"></div></div></div>
        <div class="scrub-row"><input id="scrubber" type="range" min="0" max="239" value="0" aria-label="Fotograma actual"><span id="total-frames">240 fotogramas</span></div>
      </section>
    </section>
    <aside class="right-panel">
      <div class="panel-heading"><span>INSPECTOR</span><span class="inspector-state">● ACTIVO</span></div>
      <div class="inspector-section motion-library"><div class="section-title">BIBLIOTECA DE MOVIMIENTOS</div>
        <input id="motion-name" aria-label="Nombre del movimiento" placeholder="Nombre del movimiento" maxlength="48">
        <button id="save-motion" type="button">Guardar secuencia actual</button>
        <select id="motion-select" aria-label="Movimiento guardado"><option value="">Sin movimientos guardados</option></select>
        <div class="motion-actions"><button id="insert-motion" type="button" disabled>Insertar en fotograma actual</button><button id="delete-motion" type="button" disabled>×</button></div>
        <div class="compose-motion"><div class="section-title">COMPOSICIÓN</div>
          <label for="compose-overlay-select">Movimiento superpuesto</label><select id="compose-overlay-select" aria-label="Movimiento que se superpone"><option value="">Selecciona otro movimiento</option></select>
          <label for="compose-channel">Partes que aporta</label><select id="compose-channel"><option value="face">Rostro</option><option value="upper">Cabeza y brazos</option><option value="lower">Piernas y caderas</option><option value="all">Cuerpo completo</option></select>
          <label for="compose-easing">Transición de la superposición</label><select id="compose-easing"><option value="linear">Lineal</option><option value="easeIn">Acelerar</option><option value="easeOut">Desacelerar</option><option value="easeInOut" selected>Suave</option></select>
          <label for="compose-offset">Desfase respecto al inicio (fotogramas)</label><input id="compose-offset" type="number" min="-2400" max="2400" value="0">
          <input id="compose-name" aria-label="Nombre de la composición" placeholder="Nombre de la composición" maxlength="48">
          <button id="compose-motion" type="button" disabled>Combinar movimientos</button>
          <p id="motion-provenance" aria-live="polite">Selecciona un movimiento para ver sus componentes.</p>
          <p>Superpone canales corporales sin borrar los demás. Los componentes originales quedan registrados.</p>
        </div>
        <p class="muted">Guarda las claves de esta escena como un movimiento reutilizable.</p>
      </div>
      <div class="inspector-section personal-motion-library"><div class="section-title">BIBLIOTECA PERSONAL</div>
        <input id="personal-motion-name" aria-label="Nombre para la biblioteca personal" placeholder="Nombre del movimiento" maxlength="48">
        <button id="save-personal-motion" type="button">Guardar copia personal</button>
        <select id="personal-motion-select" aria-label="Biblioteca personal"><option value="">Biblioteca vacía</option></select>
        <div class="motion-actions"><button id="insert-personal-motion" type="button" disabled>Insertar</button><button id="delete-personal-motion" type="button" disabled>×</button></div>
        <p class="muted">Disponible en cualquier escena y proyecto de este navegador.</p>
      </div>
      <div class="inspector-section"><div class="section-title">TRANSFORMACIÓN</div><p class="muted">Selecciona una articulación en el visor o ajusta sus valores.</p>
        <div class="control-group"><div class="control-label"><label for="head">Cabeza</label><output id="out-head">0°</output></div><input id="head" data-prop="head" type="range" min="-35" max="35" value="0"></div>
        <div class="control-group"><div class="control-label"><label for="torso">Torso</label><output id="out-torso">0°</output></div><input id="torso" data-prop="torso" type="range" min="-25" max="25" value="0"></div><div class="control-group"><div class="control-label"><label for="weightShift">Transferencia de peso</label><output id="out-weightShift">0 px</output></div><input id="weightShift" data-prop="weightShift" type="range" min="-24" max="24" value="0"></div>
      </div>
      <div class="inspector-section"><div class="section-title">EXPRESIÓN FACIAL</div>
        <div class="control-group"><div class="control-label"><label for="eyeOpen">Apertura de ojos</label><output id="out-eyeOpen">100%</output></div><input id="eyeOpen" data-prop="eyeOpen" type="range" min="0" max="100" value="100"></div>
        <div class="control-group"><div class="control-label"><label for="mouthOpen">Apertura de boca</label><output id="out-mouthOpen">0%</output></div><input id="mouthOpen" data-prop="mouthOpen" type="range" min="0" max="100" value="0"></div>
        <div class="control-group"><div class="control-label"><label for="mouthCurve">Curvatura de boca</label><output id="out-mouthCurve">0°</output></div><input id="mouthCurve" data-prop="mouthCurve" type="range" min="-30" max="30" value="0"></div>
        <div class="control-group"><div class="control-label"><label for="brow">Cejas</label><output id="out-brow">0°</output></div><input id="brow" data-prop="brow" type="range" min="-30" max="30" value="0"></div>
        <div class="expression-presets"><button type="button" data-expression="neutral">Neutra</button><button type="button" data-expression="happy">Alegre</button><button type="button" data-expression="surprised">Sorpresa</button><button type="button" data-expression="concerned">Preocupación</button></div><button id="add-blink" class="secondary-action" type="button">＋ Crear parpadeo</button><p class="muted">Genera tres poses editables: apertura, cierre y reapertura. Cada fotograma puede ajustarse por separado.</p><button id="add-follow-through" class="secondary-action" type="button">＋ Añadir seguimiento corporal</button><p class="muted">Crea un pequeño sobrepaso y asentamiento en cabeza, torso y brazos a partir del movimiento anterior.</p>
      </div>
      <div class="inspector-section"><div class="section-title">BRAZO IZQUIERDO</div>
        <div class="control-group"><div class="control-label"><label for="leftShoulder">Hombro</label><output id="out-leftShoulder">0°</output></div><input id="leftShoulder" data-prop="leftShoulder" type="range" min="-110" max="150" value="0"></div>
        <div class="control-group"><div class="control-label"><label for="leftElbow">Codo</label><output id="out-leftElbow">0°</output></div><input id="leftElbow" data-prop="leftElbow" type="range" min="-5" max="145" value="0"></div>
      </div>
      <div class="inspector-section"><div class="section-title">BRAZO DERECHO</div>
        <div class="control-group"><div class="control-label"><label for="rightShoulder">Hombro</label><output id="out-rightShoulder">0°</output></div><input id="rightShoulder" data-prop="rightShoulder" type="range" min="-150" max="110" value="0"></div>
        <div class="control-group"><div class="control-label"><label for="rightElbow">Codo</label><output id="out-rightElbow">0°</output></div><input id="rightElbow" data-prop="rightElbow" type="range" min="-5" max="145" value="0"></div>
      </div>
      <div class="inspector-section"><div class="section-title">PIERNAS</div>
        <div class="control-group"><div class="control-label"><label for="leftHip">Cadera izquierda</label><output id="out-leftHip">0°</output></div><input id="leftHip" data-prop="leftHip" type="range" min="-65" max="65" value="0"></div>
        <div class="control-group"><div class="control-label"><label for="rightHip">Cadera derecha</label><output id="out-rightHip">0°</output></div><input id="rightHip" data-prop="rightHip" type="range" min="-65" max="65" value="0"></div>
        <div class="control-group"><div class="control-label"><label for="leftKnee">Rodilla izquierda</label><output id="out-leftKnee">0°</output></div><input id="leftKnee" data-prop="leftKnee" type="range" min="0" max="130" value="0"></div>
        <div class="control-group"><div class="control-label"><label for="rightKnee">Rodilla derecha</label><output id="out-rightKnee">0°</output></div><input id="rightKnee" data-prop="rightKnee" type="range" min="0" max="130" value="0"></div>
        <div class="control-group"><div class="control-label"><label for="leftFoot">Pie izquierdo</label><output id="out-leftFoot">0°</output></div><input id="leftFoot" data-prop="leftFoot" type="range" min="-45" max="45" value="0"></div>
        <div class="control-group"><div class="control-label"><label for="rightFoot">Pie derecho</label><output id="out-rightFoot">0°</output></div><input id="rightFoot" data-prop="rightFoot" type="range" min="-45" max="45" value="0"></div>
      </div>
      <div class="inspector-footer"><button id="neutral-pose">Restablecer pose</button><p>Los cambios se guardan al crear una clave.</p></div>
    </aside>
  </main>
  <div id="toast" role="status" aria-live="polite"></div>
</div>`;
const css = document.createElement("style");
css.textContent = `
/* Local system fonts keep the editor usable without a network connection. */
:root{font-family:'DM Sans',sans-serif;color:#e9e8e2;background:#171714;font-synthesis:none;--bg:#171714;--panel:#1d1e1b;--line:#30312c;--muted:#85877f;--accent:#d69a6c;--accent2:#edc09a}*{box-sizing:border-box}body{margin:0;min-width:360px;min-height:100vh}.app-shell{height:100vh;min-height:680px;display:flex;flex-direction:column;background:var(--bg)}button,input{font:inherit}button{cursor:pointer;color:inherit}.topbar{height:66px;flex-shrink:0;display:flex;align-items:center;gap:26px;padding:0 20px;border-bottom:1px solid var(--line);background:#1b1c19}.brand{display:flex;align-items:center;gap:10px;min-width:205px}.brand-mark{width:34px;height:34px;border:1px solid #76543d;color:var(--accent2);display:grid;place-items:center;font:700 19px Georgia;border-radius:8px}.brand strong{display:block;font:800 12px Manrope;letter-spacing:.14em}.brand small{display:block;font:9px 'DM Mono';color:var(--muted);letter-spacing:.1em;margin-top:3px}.project-name{display:flex;align-items:center;gap:10px;flex:1}.project-name input{width:min(240px,35vw);background:transparent;border:0;color:#e9e8e2;font:600 13px Manrope;outline:none}.project-name span{font:9px 'DM Mono';color:#8e9d83}.top-actions{display:flex;gap:7px}.top-actions .legacy-launch{display:inline-flex;align-items:center;padding:7px 10px;border:1px solid #9c3414;border-radius:5px;background:#9c3414;color:#fff6ea;text-decoration:none;font-size:11px;font-weight:700;white-space:nowrap}.top-actions .legacy-launch:hover{background:#7e290f}.top-actions button,.timeline button,.panel-heading button,.tools button,.inspector-footer button{border:1px solid var(--line);background:#242520;border-radius:5px;padding:7px 10px;font-size:11px}.top-actions button:first-child,.top-actions button:nth-child(2){font-size:17px;padding:3px 10px;color:#c4c2b9}.top-actions .primary{background:var(--accent);border-color:var(--accent);color:#211a14;font-weight:700}.workspace{display:grid;grid-template-columns:205px minmax(400px,1fr) 265px;min-height:0;flex:1}.left-panel,.right-panel{background:#1b1c19;min-width:0;overflow:auto}.left-panel{border-right:1px solid var(--line);padding:18px 12px}.right-panel{border-left:1px solid var(--line);padding:18px 14px}.panel-heading{display:flex;align-items:center;justify-content:space-between;padding:0 5px 13px;color:#a7a79e;font:500 10px 'DM Mono';letter-spacing:.13em}.panel-heading button{padding:3px 8px;color:var(--accent2)}.scene-actions{display:flex;gap:4px}.scene-actions button{padding:3px 7px}.scene-list{display:grid;gap:5px}.scene-item{display:flex;align-items:center;gap:10px;width:100%;padding:10px 9px;border:1px solid transparent;background:transparent;border-radius:6px;text-align:left}.scene-item.active{border-color:#554231;background:#29251f}.scene-dot{width:7px;height:7px;border-radius:50%;background:#68695e;flex:none}.scene-item.active .scene-dot{background:var(--accent)}.scene-item b,.scene-item small{display:block}.scene-item b{font-size:11px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:130px}.scene-item small{font-size:9px;color:var(--muted);margin-top:3px}.layers-heading{margin-top:28px}.layer-item{height:36px;width:100%;display:flex;align-items:center;gap:9px;padding:0 9px;color:#c4c3bb;font-size:11px;border:0;background:transparent;text-align:left;border-radius:4px;cursor:pointer}.layer-item.selected{background:#2a2b25}.layer-item.hidden{opacity:.42}.stage-wrap.background-hidden{background:#262721;background-image:none}.stage-wrap.background-hidden:before{display:none}.layer-item>span:first-child{color:var(--accent2)}.layer-item small{margin-left:auto;color:#777970;font:9px 'DM Mono'}.left-tip{border-top:1px solid var(--line);margin-top:28px;padding:14px 6px;color:var(--muted);font-size:10px}.left-tip b{color:#c9c7bd;font-size:11px}.left-tip p{margin:9px 0}.center{display:flex;flex-direction:column;min-width:0;min-height:0}.viewport-toolbar{height:47px;flex-shrink:0;display:flex;justify-content:space-between;align-items:center;padding:0 16px;border-bottom:1px solid var(--line)}.viewport-toolbar>div:first-child{display:flex;align-items:center;gap:12px}.viewport-toolbar b,.timeline-head b{font:500 10px 'DM Mono';letter-spacing:.13em;color:#c8c6bc}.viewport-toolbar span{font-size:10px;color:var(--muted)}.tools{display:flex;align-items:center;gap:5px}.tools button{padding:4px 8px;color:#aaa99f}.tools button.active{border-color:#8a6347;color:var(--accent2)}.tools .zoom-label{font:9px 'DM Mono';padding-left:6px}.stage-wrap{flex:1;min-height:250px;position:relative;overflow:hidden;background-color:#262721;background-image:linear-gradient(#ffffff06 1px,transparent 1px),linear-gradient(90deg,#ffffff06 1px,transparent 1px);background-size:28px 28px}.stage-wrap:before{content:"";position:absolute;inset:0;background:radial-gradient(ellipse at 50% 48%,#45443b55,transparent 65%);pointer-events:none}#stage{width:100%;height:100%;display:block;position:relative;touch-action:none}.stage-help{position:absolute;left:16px;top:14px;color:#8d8d80;font:9px 'DM Mono';letter-spacing:.09em;pointer-events:none}.stage-bottom{position:absolute;left:16px;right:16px;bottom:12px;display:flex;justify-content:space-between;color:#85867c;font:9px 'DM Mono';pointer-events:none}.timeline{height:240px;flex-shrink:0;border-top:1px solid var(--line);background:#1b1c19;display:flex;flex-direction:column}.timeline-head{height:42px;display:flex;align-items:center;justify-content:space-between;padding:0 14px}.timeline-head>div:first-child{display:flex;align-items:center;gap:12px}.timeline-head span{font:10px 'DM Mono';color:var(--accent2)}.timeline-actions{display:flex;gap:6px}.timeline-actions button{padding:5px 9px}.key-easing-label{display:flex;align-items:center;gap:6px;color:#8f9085;font:8px monospace;letter-spacing:.08em}.key-easing-label select{background:#242520;color:#e6dfd2;border:1px solid var(--line);border-radius:4px;padding:5px;font:10px monospace}.timeline-actions .key-button{background:#725139;border-color:#916b4c;color:#fff0df}.transport{height:38px;border-top:1px solid #2b2c26;display:flex;align-items:center;gap:7px;padding:0 14px}.transport button{padding:4px 8px;font-size:10px}.transport .play-button{background:var(--accent);border-color:var(--accent);color:#241b14;min-width:28px}.transport-divider{height:18px;border-left:1px solid var(--line);margin:0 6px}.transport label{font:9px 'DM Mono';color:var(--muted)}.transport label b{color:#d3d0c4}.transport input{width:48px;background:#262720;border:1px solid #393a33;color:#eee;padding:3px;font:10px 'DM Mono'}.transport-spacer{flex:1}.transport>span:last-child{font:10px 'DM Mono';color:var(--accent2)}.ruler{height:28px;margin-left:91px;position:relative;border-top:1px solid #292a25;border-bottom:1px solid #292a25;overflow:hidden}.ruler-ticks{height:100%;position:relative}.tick{position:absolute;top:0;height:100%;border-left:1px solid #55564c;padding:3px 0 0 4px;color:#929387;font:8px 'DM Mono'}.track-area{height:44px;display:flex;border-bottom:1px solid #292a25}.track-name{width:91px;flex-shrink:0;display:flex;align-items:center;padding-left:14px;color:#c5c3b8;font-size:10px}.track{position:relative;flex:1;background:#23241e;border-left:1px solid #35362f}.key-dot{position:absolute;top:12px;width:13px;height:13px;transform:translateX(-50%) rotate(45deg);background:var(--accent);border:2px solid #f4d3b3;border-radius:2px;z-index:2;padding:0}.key-dot.selected{background:#fff0d8;box-shadow:0 0 0 4px #d69a6c33}.playhead{position:absolute;top:-70px;bottom:-1px;left:0;width:1px;background:#f0c09b;z-index:3;pointer-events:none}.playhead:before{content:"";position:absolute;top:0;left:-4px;border-left:4px solid transparent;border-right:4px solid transparent;border-top:6px solid #f0c09b}.scrub-row{display:flex;align-items:center;gap:12px;padding:7px 14px 0 91px}.scrub-row input{width:100%;accent-color:var(--accent);height:12px}.scrub-row span{white-space:nowrap;color:#85867c;font:9px 'DM Mono'}.inspector-state{color:#8ea27d;font-size:9px}.inspector-section{border-top:1px solid var(--line);padding:14px 3px}.motion-library input,.motion-library select{width:100%;margin:5px 0;padding:8px;background:#242520;color:#e9e8e2;border:1px solid var(--line);border-radius:4px;font-size:10px}.motion-library button{padding:7px 8px;border:1px solid #594735;background:#302a23;color:#e9d2bc;border-radius:4px;font-size:10px}.motion-library>#save-motion{width:100%;margin:3px 0 5px}.motion-actions{display:flex;gap:5px}.motion-actions #insert-motion{flex:1}.motion-library p{font-size:9px;line-height:1.5;margin:7px 0 0}.compose-motion{border-top:1px solid var(--line);margin-top:12px;padding-top:12px}.compose-motion label{display:block;color:#a9a89e;font-size:9px;margin:8px 0 3px}.compose-motion input,.compose-motion select{width:100%;margin:3px 0;padding:7px;background:#242520;color:#e9e8e2;border:1px solid var(--line);border-radius:4px;font-size:10px}.compose-motion button{width:100%;margin-top:6px;padding:8px;border:1px solid #8a6347;background:#493526;color:#f0d5bc;border-radius:4px;font-size:10px}.compose-motion button:disabled{opacity:.4;cursor:not-allowed}.compose-motion #motion-provenance{padding:7px;margin:7px 0;background:#25251f;border-left:2px solid #896344;color:#c7b59f;white-space:pre-line}.motion-library button:disabled,.personal-motion-library button:disabled{opacity:.4;cursor:not-allowed}.personal-motion-library input,.personal-motion-library select{width:100%;margin:5px 0;padding:8px;background:#242520;color:#e9e8e2;border:1px solid var(--line);border-radius:4px;font-size:10px}.personal-motion-library button{padding:7px 8px;border:1px solid #594735;background:#302a23;color:#e9d2bc;border-radius:4px;font-size:10px}.personal-motion-library>#save-personal-motion{width:100%;margin:3px 0 5px}.personal-motion-library p{font-size:9px;line-height:1.5;margin:7px 0 0}.expression-presets{display:grid;grid-template-columns:1fr 1fr;gap:5px;margin-top:12px}.expression-presets button{padding:7px 5px;background:#292820;border:1px solid #494237;border-radius:4px;color:#d8c8b4;font-size:9px}.expression-presets button:hover{border-color:var(--accent)}.secondary-action{width:100%;margin-top:9px;padding:7px 8px;border:1px solid #594735;background:#302a23;color:#e9d2bc;border-radius:4px;font-size:10px}.section-title{color:#c5c3b8;font:500 9px 'DM Mono';letter-spacing:.12em;margin-bottom:11px}.muted{color:#83847b;font-size:10px;line-height:1.45;margin:0 0 14px}.control-group{margin:12px 0}.control-label{display:flex;justify-content:space-between;align-items:center;margin-bottom:6px}.control-label label{color:#cfcdc2;font-size:10px}.control-label output{color:var(--accent2);font:10px 'DM Mono'}.control-group input{width:100%;height:13px;accent-color:var(--accent);cursor:pointer}.inspector-footer{border-top:1px solid var(--line);padding-top:13px}.inspector-footer button{width:100%;color:#e0c1a4}.inspector-footer p{font-size:9px;color:#77796f;line-height:1.4}#toast{position:fixed;bottom:18px;left:50%;transform:translate(-50%,20px);background:#32342c;border:1px solid #555747;color:#e8e5d9;border-radius:6px;padding:9px 14px;font-size:11px;opacity:0;transition:.2s;pointer-events:none;z-index:10}#toast.show{opacity:1;transform:translate(-50%,0)}button:hover{filter:brightness(1.15)}@media(max-width:1000px){.workspace{grid-template-columns:160px minmax(350px,1fr) 230px}.brand{min-width:170px}.left-panel{padding:14px 8px}.right-panel{padding:14px 10px}}@media(max-width:760px){.app-shell{height:auto;min-height:100vh}.topbar{height:auto;min-height:62px;flex-wrap:wrap;padding:10px;gap:10px}.brand{min-width:0;flex:1}.project-name{order:3;flex-basis:100%}.top-actions button{font-size:9px;padding:6px}.workspace{display:flex;flex-direction:column}.left-panel{display:none}.center{min-height:650px}.stage-wrap{height:420px;flex:none}.timeline{height:220px}.right-panel{border-left:0;border-top:1px solid var(--line);display:grid;grid-template-columns:1fr 1fr;gap:0 14px}.right-panel>.panel-heading,.right-panel>.inspector-footer{grid-column:1/-1}.inspector-section{padding:12px 3px}.stage-bottom{font-size:8px}}@media(max-width:430px){.right-panel{grid-template-columns:1fr}.right-panel>.panel-heading,.right-panel>.inspector-footer{grid-column:auto}.top-actions{gap:4px}.top-actions button{padding:5px 7px}.timeline-head{padding:0 8px}.transport{padding:0 8px}.scrub-row{padding-left:8px}.ruler{margin-left:0}.track-name{display:none}.track{border-left:0}}
`;

/* Nada Personal — interfaz adaptada del prototipo de referencia.
   Se conservan los IDs y la estructura funcional del editor Mirey. */
css.textContent += `
:root{
  color-scheme:light;
  font-family:"Alegreya Sans",Georgia,serif;
  --bg:#f4e5cd;--panel:#fbf2e3;--line:#d9bd98;
  --muted:#75533f;--accent:#9c3414;--accent2:#b75b32;
  color:#27150e;background:var(--bg)
}
body{background:var(--bg);color:#27150e}
.app-shell{background:var(--bg);color:#27150e}
.topbar,.left-panel,.right-panel{background:var(--panel);border-color:var(--line)}
.topbar{box-shadow:0 2px 12px #60351a0a}
.brand-mark{border:1.5px solid var(--accent);border-radius:5px;color:var(--accent);background:#f5e4cc}
.brand strong{font-family:Georgia,serif;letter-spacing:.12em;color:#27150e}
.brand small,.panel-heading,.viewport-toolbar span,.stage-bottom,.left-tip,
.muted,.control-label label,.control-label output,.section-title{color:var(--muted)}
.project-name input{color:#27150e;font-family:Georgia,serif}
.project-name span{color:#56734b}
.top-actions button,.timeline button,.panel-heading button,.tools button,
.inspector-footer button,.motion-library button,.personal-motion-library button,
.compose-motion button,.expression-presets button,.secondary-action{
  background:#f8eddd;color:#422719;border:1px solid var(--line);
  border-radius:5px;transition:background .15s,border-color .15s
}
.top-actions button.primary,.timeline-actions .key-button,.transport .play-button{
  background:var(--accent);border-color:var(--accent);color:#fff6ea
}
.scene-item{color:#422719}
.scene-item.active{background:#f2dfc5;border-color:#c78b65}
.scene-dot{background:#b9a18a}
.scene-item.active .scene-dot{background:var(--accent)}
.layer-item{color:#422719}
.layer-item.selected{background:#f2dfc5}
.layer-item>span:first-child{color:var(--accent)}
.stage-wrap{
  background-color:#f3e2c8;
  background-image:linear-gradient(#76533f12 1px,transparent 1px),
    linear-gradient(90deg,#76533f12 1px,transparent 1px);
  background-size:28px 28px
}
.stage-wrap:before{
  background:radial-gradient(ellipse at 50% 48%,#fff9ed99,transparent 68%)
}
.stage-help{color:#75533f}
.stage-bottom{color:#75533f}
.timeline{background:#fbf2e3;border-color:var(--line)}
.timeline-head,.transport,.ruler,.track-area{border-color:#e2c9a8}
.timeline-head b,.viewport-toolbar b{color:#542d1c}
.key-easing-label,.transport label,.track-name,.scrub-row span{color:#75533f}
.key-easing-label select,.transport input,.motion-library input,.motion-library select,
.personal-motion-library input,.personal-motion-library select,.compose-motion input,
.compose-motion select{
  background:#fff8ed;color:#27150e;border:1px solid var(--line)
}
.transport button{background:#f7ead8;color:#422719;border-color:var(--line)}
.ruler{border-color:#e2c9a8}
.tick{border-color:#c9a98a;color:#8a674f}
.track{background:#f2e4d1;border-color:#dfc5a4}
.track-name{color:#68442e}
.key-dot{background:var(--accent);border-color:#fff1dc}
.key-dot.selected{background:#e7a16f;box-shadow:0 0 0 4px #9c341426}
.playhead{background:#9c3414}
.playhead:before{border-top-color:#9c3414}
.inspector-section{border-color:#e2c9a8}
.inspector-state{color:#56734b}
.motion-library p,.personal-motion-library p{color:#75533f}
.compose-motion #motion-provenance{background:#f4e5cd;border-left-color:var(--accent);color:#542d1c}
.expression-presets button:hover,.secondary-action:hover,.motion-library button:hover,
.personal-motion-library button:hover{background:#f0ddc4;border-color:var(--accent)}
.control-group input,.scrub-row input{accent-color:var(--accent)}
.control-label output{color:var(--accent)}
.inspector-footer{border-color:#e2c9a8}
#toast{background:#fbf2e3;border-color:#c99a76;color:#422719;box-shadow:0 8px 28px #44220f20}
button:hover{filter:none;border-color:var(--accent)}
button:focus-visible,input:focus-visible,select:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.stage-wrap.background-hidden{background-color:#eee0cb}
@media(max-width:760px){
 .left-panel{display:block;max-height:160px;border-right:0;border-bottom:1px solid var(--line)}
 .scene-list{display:flex;overflow-x:auto}
 .scene-item{min-width:150px}
 .left-tip{display:none}
 .layers-heading{margin-top:12px}
}
`;
document.head.append(css);

const canvas = document.querySelector<HTMLCanvasElement>("#stage")!;
const ctx = canvas.getContext("2d")!;
const $ = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
let workspace: Workspace;
let project: Project = loadProject();
let backgroundImage: HTMLImageElement | null = null;
let frame = 0, playing = false, raf = 0, lastTime = 0, accumulator = 0;
let pose: Pose = evaluate(frame);
let selectedKey = "";
let drag: "left" | "right" | "leftLeg" | "rightLeg" | "head" | "torso" | null = null;
let selectedMotionId = "";
let selectedPersonalMotionId = "";
const PERSONAL_MOTION_STORAGE = "estudio-mirey.personal-motions.v1";
let personalMotionLibrary: MotionClip[] = loadPersonalMotions();
let undoStack: string[] = [], redoStack: string[] = [];
let toastTimer = 0;

function clone<T>(value: T): T { return JSON.parse(JSON.stringify(value)) as T; }
function loadProject(): Project {
  try {
    const raw = localStorage.getItem(STORAGE);
    if (raw) {
      const saved = JSON.parse(raw) as Project | Workspace;
      if (validWorkspace(saved)) { workspace = saved; return workspace.scenes.find(s => s.id === workspace.activeSceneId)!.project; }
      if (validProject(saved as Project)) { const legacy = saved as Project; legacy.layers ??= { character: true, background: true }; workspace = { schema: 1, activeSceneId: "scene-" + crypto.randomUUID(), scenes: [{ id: "scene-" + crypto.randomUUID(), project: legacy }] }; workspace.activeSceneId = workspace.scenes[0].id; return legacy; }
    }
  } catch { /* A damaged local save must not prevent opening the editor. */ }
  const first = clone(initial), id = "scene-" + crypto.randomUUID();
  workspace = { schema: 1, activeSceneId: id, scenes: [{ id, project: first }] };
  return first;
}
function validWorkspace(value: unknown): value is Workspace {
  if (!value || typeof value !== "object") return false;
  const w = value as Workspace;
  return w.schema === 1 && Array.isArray(w.scenes) && w.scenes.length > 0 && w.scenes.length <= 50
    && typeof w.activeSceneId === "string" && w.scenes.some(s => s.id === w.activeSceneId)
    && new Set(w.scenes.map(s => s.id)).size === w.scenes.length
    && w.scenes.every(s => typeof s.id === "string" && validProject(s.project));
}
function validProject(p: Project): boolean {
  return !!p && p.schema === 1 && p.fps === 24 && typeof p.name === "string"
    && Number.isInteger(p.duration) && p.duration >= 24 && p.duration <= 2400
    && Array.isArray(p.keyframes) && p.keyframes.length > 0
    && (p.layers === undefined || (typeof p.layers.character === "boolean" && typeof p.layers.background === "boolean"))
    && (p.backgroundAsset === undefined || (typeof p.backgroundAsset.name === "string" && typeof p.backgroundAsset.dataUrl === "string" && p.backgroundAsset.dataUrl.length <= 3000000 && /^data:image\/(png|jpeg|webp);base64,/.test(p.backgroundAsset.dataUrl)))
    && (p.motionLibrary === undefined || (Array.isArray(p.motionLibrary) && p.motionLibrary.length <= 100 && p.motionLibrary.every(m => typeof m.id === "string" && typeof m.name === "string" && m.name.length > 0 && Number.isInteger(m.duration) && m.duration >= 1 && m.duration <= 2400 && Array.isArray(m.keyframes) && m.keyframes.length > 0 && m.keyframes.length <= 200 && m.keyframes.every(k => Number.isInteger(k.offset) && k.offset >= 0 && k.offset < m.duration && k.pose && Object.values(k.pose).every(v => Number.isFinite(v)) && (Object.keys(k.pose).length === 8 || Object.keys(k.pose).length === 10 || Object.keys(k.pose).length === 13 || Object.keys(k.pose).length === 14 || Object.keys(k.pose).length === 16 || Object.keys(k.pose).length === 17)) && (m.components === undefined || (Array.isArray(m.components) && m.components.length <= 400 && m.components.every(part => typeof part.clipId === "string" && typeof part.name === "string" && Number.isInteger(part.offset) && ["all","face","upper","lower"].includes(part.channels)))))))
    && p.keyframes.every(k => typeof k.id === "string" && Number.isInteger(k.frame)
      && k.frame >= 0 && k.frame < p.duration && k.pose
      && (Object.keys(k.pose).length === 8 || Object.keys(k.pose).length === 10 || Object.keys(k.pose).length === 13 || Object.keys(k.pose).length === 14 || Object.keys(k.pose).length === 16 || Object.keys(k.pose).length === 17)
      && Object.values(k.pose).every(v => Number.isFinite(v))
      && (k.easing === undefined || ["linear","easeIn","easeOut","easeInOut"].includes(k.easing)));
}
function saveLocal() {
  try { const active = workspace.scenes.find(s => s.id === workspace.activeSceneId); if (active) active.project = project; localStorage.setItem(STORAGE, JSON.stringify(workspace)); $("span#save-state").textContent = "Guardado local"; }
  catch { $("span#save-state").textContent = "No se pudo guardar"; notify("No hay espacio disponible para guardar localmente."); }
}
function snapshot() { undoStack.push(JSON.stringify(project)); if (undoStack.length > 80) undoStack.shift(); redoStack = []; }
function restore(raw: string) { project = JSON.parse(raw) as Project; project.layers ??= { character: true, background: true }; loadBackgroundAsset(project.backgroundAsset); frame = Math.min(frame, project.duration - 1); pose = evaluate(frame); syncUI(); applyLayers(); saveLocal(); draw(); }
function undo() { const old = undoStack.pop(); if (!old) return; redoStack.push(JSON.stringify(project)); restore(old); notify("Cambio deshecho."); }
function redo() { const next = redoStack.pop(); if (!next) return; undoStack.push(JSON.stringify(project)); restore(next); notify("Cambio restaurado."); }
function notify(message: string) { const el = $("div#toast"); el.textContent = message; el.classList.add("show"); window.clearTimeout(toastTimer); toastTimer = window.setTimeout(() => el.classList.remove("show"), 1900); }
function sortedKeys() { return [...project.keyframes].sort((a,b) => a.frame - b.frame); }
function evaluate(at: number): Pose {
  const keys = sortedKeys();
  if (at <= keys[0].frame) return completePose(keys[0].pose);
  const last = keys[keys.length - 1];
  if (at >= last.frame) return completePose(last.pose);
  const rightIndex = keys.findIndex(k => k.frame >= at);
  const a = keys[rightIndex - 1], b = keys[rightIndex];
  const t = (at - a.frame) / (b.frame - a.frame);
  const eased = b.easing === "easeIn" ? t*t : b.easing === "easeOut" ? 1-(1-t)*(1-t) : b.easing === "easeInOut" ? t*t*(3-2*t) : t;
  const start = completePose(a.pose), end = completePose(b.pose), result = neutral();
  (Object.keys(result) as (keyof Pose)[]).forEach(k => { result[k] = start[k] + (end[k] - start[k]) * eased; });
  return result;
}
function keyAt(at: number) { return project.keyframes.find(k => k.frame === at); }
function setFrame(next: number) { frame = Math.max(0, Math.min(project.duration - 1, Math.round(next))); pose = evaluate(frame); selectedKey = keyAt(frame)?.id ?? ""; syncUI(); draw(); }
function setPoseValue(prop: keyof Pose, value: number) {
  pose = { ...pose, [prop]: value };
  const input = $<HTMLInputElement>("#" + prop); input.value = String(Math.round(value * 10) / 10);
  $("#out-" + prop).textContent = formatPoseValue(prop,value);
  draw();
}
const MOTION_CHANNELS: Record<MotionChannel,(keyof Pose)[]> = {
  all:Object.keys(neutral()) as (keyof Pose)[],
  face:["eyeOpen","mouthOpen","mouthCurve","brow"],
  upper:["head","torso","leftShoulder","leftElbow","rightShoulder","rightElbow","weightShift"],
  lower:["leftHip","rightHip","leftKnee","rightKnee","leftFoot","rightFoot"]
};
function evaluateMotionClip(clip:MotionClip,at:number):Pose {
  const keys=[...clip.keyframes].sort((a,b)=>a.offset-b.offset);
  if(at<=keys[0].offset)return completePose(keys[0].pose);
  if(at>=keys[keys.length-1].offset)return completePose(keys[keys.length-1].pose);
  const index=keys.findIndex(key=>key.offset>=at),a=keys[index-1],b=keys[index];
  const t=(at-a.offset)/(b.offset-a.offset);
  const eased=b.easing==="easeIn"?t*t:b.easing==="easeOut"?1-(1-t)*(1-t):b.easing==="easeInOut"?t*t*(3-2*t):t;
  const start=completePose(a.pose),end=completePose(b.pose),result=neutral();
  (Object.keys(result) as (keyof Pose)[]).forEach(key=>result[key]=start[key]+(end[key]-start[key])*eased);
  return result;
}
function validMotionClip(value: unknown): value is MotionClip {
  if(!value||typeof value!=="object")return false;
  const clip=value as MotionClip;
  return typeof clip.id==="string"&&typeof clip.name==="string"&&clip.name.length>0&&Number.isInteger(clip.duration)&&clip.duration>=1&&clip.duration<=2400
    &&Array.isArray(clip.keyframes)&&clip.keyframes.length>0&&clip.keyframes.length<=200
    &&clip.keyframes.every(key=>Number.isInteger(key.offset)&&key.offset>=0&&key.offset<clip.duration&&!!key.pose&&(Object.keys(key.pose).length===8||Object.keys(key.pose).length===10||Object.keys(key.pose).length===13||Object.keys(key.pose).length===14||Object.keys(key.pose).length===16||Object.keys(key.pose).length===17)&&Object.values(key.pose).every(v=>Number.isFinite(v)))
    &&(clip.components===undefined||(Array.isArray(clip.components)&&clip.components.length<=400&&clip.components.every(part=>typeof part.clipId==="string"&&typeof part.name==="string"&&Number.isInteger(part.offset)&&["all","face","upper","lower"].includes(part.channels))));
}
function loadPersonalMotions(): MotionClip[] {
  try{const raw=localStorage.getItem(PERSONAL_MOTION_STORAGE);if(!raw)return[];const parsed=JSON.parse(raw);return Array.isArray(parsed)?parsed.filter(validMotionClip).slice(0,300):[];}catch{return[];}
}
function persistPersonalMotions() {
  try{localStorage.setItem(PERSONAL_MOTION_STORAGE,JSON.stringify(personalMotionLibrary));return true;}
  catch{notify("No hay espacio disponible para guardar la biblioteca personal.");return false;}
}
function makeMotionClip(name:string): MotionClip | null {
  const keys=[...project.keyframes].sort((a,b)=>a.frame-b.frame);
  if(keys.length>200){notify("Esta secuencia supera el límite de 200 claves por movimiento.");return null;}
  const start=keys[0].frame,end=keys[keys.length-1].frame,duration=Math.max(24,end-start+1);
  return {id:"motion-"+crypto.randomUUID(),name,duration,keyframes:keys.map(key=>({offset:key.frame-start,pose:completePose(key.pose),easing:key.easing??"easeInOut"}))};
}
function renderMotionLibrary() {
  const select=$<HTMLSelectElement>("#motion-select"),previous=selectedMotionId||select.value;
  select.innerHTML="";const clips=project.motionLibrary??[];
  if(!clips.length){const option=document.createElement("option");option.value="";option.textContent="Sin movimientos guardados";select.append(option);selectedMotionId="";}
  else {clips.forEach(clip=>{const option=document.createElement("option");option.value=clip.id;option.textContent=clip.name+" · "+clip.duration+" f";select.append(option);});selectedMotionId=clips.some(clip=>clip.id===previous)?previous:clips[0].id;select.value=selectedMotionId;}
  $<HTMLButtonElement>("#insert-motion").disabled=clips.length===0;$<HTMLButtonElement>("#delete-motion").disabled=clips.length===0;
  const overlay=$<HTMLSelectElement>("#compose-overlay-select"),overlayPrevious=overlay.value;
  overlay.innerHTML="";
  const placeholder=document.createElement("option");placeholder.value="";placeholder.textContent="Selecciona otro movimiento";overlay.append(placeholder);
  clips.filter(clip=>clip.id!==selectedMotionId).forEach(clip=>{const option=document.createElement("option");option.value=clip.id;option.textContent=clip.name+" · "+clip.duration+" f";overlay.append(option);});
  if(clips.some(clip=>clip.id===overlayPrevious&&clip.id!==selectedMotionId))overlay.value=overlayPrevious;
  else if(overlay.options.length>1)overlay.selectedIndex=1;
  $<HTMLButtonElement>("#compose-motion").disabled=clips.length<2;
  const active=clips.find(clip=>clip.id===selectedMotionId),provenance=$<HTMLParagraphElement>("#motion-provenance");
  const channelNames:Record<MotionChannel,string>={all:"cuerpo completo",face:"rostro",upper:"cabeza y brazos",lower:"caderas y piernas"};
  provenance.textContent=active?.components?.length
    ?"Componentes:\n"+active.components.map(part=>part.name+" · "+channelNames[part.channels]+" · "+(part.offset>=0?"+":"")+part.offset+" f").join("\n")
    :active?"Movimiento independiente.":"Selecciona un movimiento para ver sus componentes.";
}
function renderPersonalMotionLibrary() {
  const select=$<HTMLSelectElement>("#personal-motion-select"),previous=selectedPersonalMotionId||select.value;
  select.innerHTML="";
  if(!personalMotionLibrary.length){const option=document.createElement("option");option.value="";option.textContent="Biblioteca vacía";select.append(option);selectedPersonalMotionId="";}
  else {personalMotionLibrary.forEach(clip=>{const option=document.createElement("option");option.value=clip.id;option.textContent=clip.name+" · "+clip.duration+" f";select.append(option);});selectedPersonalMotionId=personalMotionLibrary.some(clip=>clip.id===previous)?previous:personalMotionLibrary[0].id;select.value=selectedPersonalMotionId;}
  $<HTMLButtonElement>("#insert-personal-motion").disabled=personalMotionLibrary.length===0;$<HTMLButtonElement>("#delete-personal-motion").disabled=personalMotionLibrary.length===0;
}
function saveMotion() {
  const name=$<HTMLInputElement>("#motion-name").value.trim();
  if(!name){notify("Escribe un nombre para el movimiento.");return;}
  if((project.motionLibrary?.length??0)>=100){notify("La biblioteca de esta escena alcanzó el límite de 100 movimientos.");return;}
  const clip=makeMotionClip(name);if(!clip)return;
  snapshot();project.motionLibrary??=[];project.motionLibrary.push(clip);selectedMotionId=clip.id;
  saveLocal();renderMotionLibrary();$<HTMLInputElement>("#motion-name").value="";
  notify("Movimiento guardado con "+clip.keyframes.length+" claves.");
}
function composeMotions() {
  const clips=project.motionLibrary??[],base=clips.find(clip=>clip.id===selectedMotionId);
  const overlay=clips.find(clip=>clip.id===$<HTMLSelectElement>("#compose-overlay-select").value);
  const name=$<HTMLInputElement>("#compose-name").value.trim();
  if(!base||!overlay||base.id===overlay.id){notify("Selecciona dos movimientos diferentes.");return;}
  if(!name){notify("Escribe un nombre para la composición.");return;}
  if(clips.length>=100){notify("La biblioteca de esta escena alcanzó el límite de 100 movimientos.");return;}
  const channels=$<HTMLSelectElement>("#compose-channel").value as MotionChannel;
  const rawOffset=Number($<HTMLInputElement>("#compose-offset").value);
  const offset=Math.max(-2400,Math.min(2400,Number.isFinite(rawOffset)?Math.round(rawOffset):0));
  const start=Math.min(0,offset),end=Math.max(base.duration,offset+overlay.duration),shift=-start,duration=end-start;
  if(duration>2400){notify("La composición supera el máximo de 2400 fotogramas.");return;}
  const offsets=new Set<number>([0,duration-1]);
  base.keyframes.forEach(key=>offsets.add(key.offset+shift));
  overlay.keyframes.forEach(key=>offsets.add(key.offset+offset+shift));
  const chosen=MOTION_CHANNELS[channels],easing=$<HTMLSelectElement>("#compose-easing").value as Keyframe["easing"],keyframes=[...offsets].filter(value=>value>=0&&value<duration).sort((a,b)=>a-b).map(at=>{
    const basePose=evaluateMotionClip(base,at-shift),overlayPose=evaluateMotionClip(overlay,at-shift-offset);
    const result=completePose(basePose);chosen.forEach(channel=>result[channel]=overlayPose[channel]);
    return {offset:at,pose:result,easing:easing??"easeInOut"};
  });
  const inherited=(clip:MotionClip,componentOffset:number,channel:MotionChannel):MotionComponent[]=>{
    if(!clip.components?.length)return [{clipId:clip.id,name:clip.name,offset:componentOffset,channels:channel}];
    return clip.components.map(part=>({ ...part,offset:part.offset+componentOffset,channels:channel==="all"?part.channels:channel }));
  };
  const components=[...inherited(base,shift,"all"),...inherited(overlay,offset+shift,channels)];
  const composed:MotionClip={id:"motion-"+crypto.randomUUID(),name,duration,keyframes,components};
  snapshot();project.motionLibrary??=[];project.motionLibrary.push(composed);selectedMotionId=composed.id;
  saveLocal();renderMotionLibrary();$<HTMLInputElement>("#compose-name").value="";
  notify("Composición creada: "+components.length+" componentes, "+duration+" fotogramas.");
}
function insertMotion() {
  const clip=project.motionLibrary?.find(item=>item.id===selectedMotionId);
  if(!clip){notify("Selecciona un movimiento guardado.");return;}insertMotionClip(clip);
}
function savePersonalMotion() {
  const name=$<HTMLInputElement>("#personal-motion-name").value.trim();if(!name){notify("Escribe un nombre para el movimiento personal.");return;}
  if(personalMotionLibrary.length>=300){notify("La biblioteca personal alcanzó el límite de 300 movimientos.");return;}
  const clip=makeMotionClip(name);if(!clip)return;personalMotionLibrary.push(clip);
  if(!persistPersonalMotions()){personalMotionLibrary.pop();return;}
  selectedPersonalMotionId=clip.id;renderPersonalMotionLibrary();$<HTMLInputElement>("#personal-motion-name").value="";
  notify("Movimiento guardado en la biblioteca personal.");
}
function insertMotionClip(clip:MotionClip) {
  if(project.duration+clip.duration>2400){notify("No hay espacio suficiente: el proyecto no puede superar 2400 fotogramas.");return;}
  snapshot();project.keyframes=project.keyframes.map(key=>key.frame>=frame?{...key,frame:key.frame+clip.duration}:key);
  const inserted=clip.keyframes.map(key=>({id:"motion-key-"+crypto.randomUUID(),frame:frame+key.offset,pose:completePose(key.pose),easing:key.easing??"easeInOut"}));
  project.keyframes.push(...inserted);project.duration+=clip.duration;project.keyframes.sort((a,b)=>a.frame-b.frame);
  selectedKey=inserted[0]?.id??"";pose=evaluate(frame);saveLocal();syncUI();renderTimeline();notify("Movimiento insertado en el fotograma "+frame+".");
}
function insertPersonalMotion() {
  const clip=personalMotionLibrary.find(item=>item.id===selectedPersonalMotionId);if(!clip){notify("Selecciona un movimiento personal.");return;}insertMotionClip(clip);
}
function deletePersonalMotion() {
  if(!selectedPersonalMotionId)return;const previous=personalMotionLibrary;
  personalMotionLibrary=personalMotionLibrary.filter(item=>item.id!==selectedPersonalMotionId);
  if(!persistPersonalMotions()){personalMotionLibrary=previous;return;}
  selectedPersonalMotionId="";renderPersonalMotionLibrary();notify("Movimiento eliminado de la biblioteca personal.");
}
function deleteMotion() {
  if(!selectedMotionId||!project.motionLibrary?.length)return;
  const clip=project.motionLibrary.find(item=>item.id===selectedMotionId);if(!clip)return;
  snapshot();project.motionLibrary=project.motionLibrary.filter(item=>item.id!==selectedMotionId);selectedMotionId="";
  saveLocal();renderMotionLibrary();notify("Movimiento eliminado de la biblioteca de esta escena.");
}
function addBlink() {
  const start=frame,closeAt=start+2,openAt=start+5;
  if(openAt>=project.duration){notify("Amplía la duración de la escena para colocar el parpadeo completo.");return;}
  snapshot();
  const base=completePose(evaluate(start)),closed={...completePose(evaluate(closeAt)),eyeOpen:4},reopened={...completePose(evaluate(openAt)),eyeOpen:base.eyeOpen};
  const put=(at:number,value:Pose)=>{
    const existing=keyAt(at);
    if(existing){existing.pose=clone(value);existing.easing="linear";}
    else project.keyframes.push({id:"blink-"+crypto.randomUUID(),frame:at,pose:clone(value),easing:"linear"});
  };
  put(start,{...base,eyeOpen:Math.max(base.eyeOpen,85)});
  put(closeAt,closed);put(openAt,reopened);
  project.keyframes.sort((a,b)=>a.frame-b.frame);frame=start;pose=evaluate(frame);
  selectedKey=keyAt(start)?.id??"";saveLocal();syncUI();renderTimeline();draw();
  notify("Parpadeo creado: apertura, cierre y reapertura en 5 fotogramas.");
}
function addFollowThrough() {
  const previous=[...project.keyframes].filter(key=>key.frame<frame).sort((a,b)=>b.frame-a.frame)[0];
  if(!previous){notify("Necesitas una pose anterior para calcular el seguimiento.");return;}
  const start=frame,beats=[3,7,12];
  if(start+beats[2]>=project.duration){notify("Amplía la duración de la escena para añadir el seguimiento completo.");return;}
  const current=completePose(evaluate(start)),before=completePose(previous.pose);
  const channels:(keyof Pose)[]=["head","torso","leftShoulder","rightShoulder","leftElbow","rightElbow"];
  const deltas=Object.fromEntries(channels.map(channel=>[channel,current[channel]-before[channel]])) as Partial<Record<keyof Pose,number>>;
  if(channels.every(channel=>Math.abs(deltas[channel]??0)<0.5)){notify("No hay suficiente desplazamiento corporal para generar seguimiento.");return;}
  snapshot();
  const factors=[1.18,-0.12,0];
  beats.forEach((offset,index)=>{
    const next=completePose(current);
    channels.forEach(channel=>{
      const delta=deltas[channel]??0;
      next[channel]=Math.max(-150,Math.min(150,current[channel]+delta*factors[index]));
    });
    const at=start+offset,existing=keyAt(at);
    if(existing){existing.pose=next;existing.easing="easeOut";}
    else project.keyframes.push({id:"follow-"+crypto.randomUUID(),frame:at,pose:next,easing:index===0?"easeOut":"easeInOut"});
  });
  project.keyframes.sort((a,b)=>a.frame-b.frame);selectedKey=keyAt(start+3)?.id??"";frame=start+3;pose=evaluate(frame);
  saveLocal();syncUI();renderTimeline();draw();
  notify("Seguimiento creado: sobrepaso, retorno y asentamiento en 12 fotogramas.");
}
function addKey() {
  snapshot();
  const existing = keyAt(frame);
  if (existing) { existing.pose = clone(pose); selectedKey = existing.id; }
  else { const key: Keyframe = { id: "key-" + crypto.randomUUID(), frame, pose: clone(pose), easing: "easeInOut" }; project.keyframes.push(key); selectedKey = key.id; }
  saveLocal(); syncUI(); renderTimeline(); notify("Fotograma clave guardado en " + frame + ".");
}
function removeKey() {
  const key = keyAt(frame);
  if (!key) { notify("No hay un fotograma clave en este punto."); return; }
  if (project.keyframes.length === 1) { notify("El proyecto debe conservar al menos una clave."); return; }
  snapshot(); project.keyframes = project.keyframes.filter(k => k.id !== key.id); selectedKey = "";
  pose = evaluate(frame); saveLocal(); syncUI(); renderTimeline(); draw(); notify("Fotograma clave eliminado.");
}


function loadBackgroundAsset(asset?: BackgroundAsset) {
  backgroundImage = null;
  if (!asset) { draw(); return; }
  const image = new Image();
  image.onload = () => { backgroundImage = image; draw(); };
  image.onerror = () => { backgroundImage = null; draw(); notify("No se pudo decodificar la imagen de fondo."); };
  image.src = asset.dataUrl;
}
function importBackground(file: File) {
  if (!["image/png","image/jpeg","image/webp"].includes(file.type)) { notify("Usa una imagen PNG, JPEG o WebP."); return; }
  if (file.size > 2 * 1024 * 1024) { notify("La imagen debe pesar 2 MB o menos."); return; }
  const reader = new FileReader();
  reader.onerror = () => notify("No se pudo leer el archivo de imagen.");
  reader.onload = () => {
    const dataUrl = String(reader.result), image = new Image();
    image.onerror = () => notify("El archivo no contiene una imagen válida.");
    image.onload = () => {
      snapshot();
      project.backgroundAsset = { name: file.name, dataUrl };
      backgroundImage = image;
      project.layers ??= { character: true, background: true };
      project.layers.background = true;
      applyLayers(); saveLocal(); notify("Fondo importado: " + file.name);
    };
    image.src = dataUrl;
  };
  reader.readAsDataURL(file);
}
function removeBackground() {
  if (!project.backgroundAsset) { notify("No hay una imagen de fondo importada."); return; }
  snapshot(); delete project.backgroundAsset; backgroundImage = null;
  applyLayers(); saveLocal(); notify("Imagen de fondo retirada.");
}

function applyLayers() {
  const layers = project.layers ?? (project.layers = { character: true, background: true });
  canvas.style.opacity = "1";
  canvas.style.pointerEvents = layers.character ? "auto" : "none";
  canvas.dataset.characterVisible = String(layers.character);
  $("div.stage-wrap").classList.toggle("background-hidden", !layers.background);
  document.querySelectorAll<HTMLButtonElement>("[data-layer]").forEach(button => {
    const visible = layers[button.dataset.layer as keyof typeof layers];
    button.classList.toggle("hidden", !visible);
    button.setAttribute("aria-pressed", String(visible));
  });
  $("#background-name").textContent = project.backgroundAsset?.name ?? "Guía";
  $<HTMLButtonElement>("#remove-background").disabled = !project.backgroundAsset;
  draw();
}

function syncUI() {
  $<HTMLInputElement>("input#project-name").value = project.name;
  $<HTMLInputElement>("input#duration").value = String(project.duration);
  $<HTMLInputElement>("input#scrubber").max = String(project.duration - 1);
  $<HTMLInputElement>("input#scrubber").value = String(frame);
  $("span#frame-label").textContent = "F " + String(frame).padStart(3,"0");
  $("span#time-readout").textContent = timecode(frame);
  $("span#total-frames").textContent = project.duration + " fotogramas";
  (Object.keys(pose) as (keyof Pose)[]).forEach(k => {
    const input = $<HTMLInputElement>("#" + k); input.value = String(pose[k]);
    $("#out-" + k).textContent = formatPoseValue(k,pose[k]);
  });
  renderMotionLibrary();
  renderPersonalMotionLibrary();
  const selected = project.keyframes.find(k => k.id === selectedKey);
  $<HTMLSelectElement>("select#key-easing").value = selected?.easing ?? "linear";
  $<HTMLSelectElement>("select#key-easing").disabled = !selected;
  $("span#drag-status").textContent = drag ? "Moviendo articulación…" : "Listo para editar";
}
function formatPoseValue(prop:keyof Pose,value:number) { return Math.round(value)+(prop==="eyeOpen"||prop==="mouthOpen"?"%":prop==="weightShift"?" px":"°"); }
function timecode(f: number) { const total = Math.floor(f / 24); return "00:" + String(Math.floor(total/60)).padStart(2,"0") + ":" + String(total%60).padStart(2,"0") + ":" + String(f%24).padStart(2,"0"); }
let keyDrag: { id: string; startX: number; startFrame: number; nextFrame: number; moved: boolean } | null = null;
function renderTimeline() {
  const track = $("div#track"); track.querySelectorAll(".key-dot").forEach(n => n.remove());
  project.keyframes.forEach(k => {
    const button = document.createElement("button"); button.className = "key-dot" + (k.id === selectedKey ? " selected" : "");
    button.style.left = (k.frame / Math.max(1, project.duration - 1) * 100) + "%"; button.title = "Fotograma " + k.frame;
    button.setAttribute("aria-label", "Ir al fotograma clave " + k.frame);
    button.addEventListener("pointerdown", e => {
      keyDrag = { id: k.id, startX: e.clientX, startFrame: k.frame, nextFrame: k.frame, moved: false };
      button.setPointerCapture(e.pointerId);
    });
    button.addEventListener("pointermove", e => {
      if (!keyDrag || keyDrag.id !== k.id) return;
      if (Math.abs(e.clientX - keyDrag.startX) > 3) keyDrag.moved = true;
      if (!keyDrag.moved) return;
      const rect = track.getBoundingClientRect();
      const next = Math.max(0, Math.min(project.duration - 1, Math.round((e.clientX - rect.left) / Math.max(1, rect.width) * (project.duration - 1))));
      keyDrag.nextFrame = next;
      button.style.left = (next / Math.max(1, project.duration - 1) * 100) + "%";
      button.title = "Mover a fotograma " + next;
    });
    const finishKeyDrag = () => {
      if (!keyDrag || keyDrag.id !== k.id) return;
      const state = keyDrag; keyDrag = null;
      if (!state.moved || state.nextFrame === state.startFrame) {
        selectedKey = k.id; setFrame(k.frame); renderTimeline(); return;
      }
      const occupied = new Set(project.keyframes.filter(other => other.id !== k.id).map(other => other.frame));
      let destination = state.nextFrame;
      if (occupied.has(destination)) {
        let found = -1;
        for (let radius = 1; radius < project.duration && found < 0; radius++) {
          for (const candidate of [state.nextFrame - radius, state.nextFrame + radius]) {
            if (candidate >= 0 && candidate < project.duration && !occupied.has(candidate)) { found = candidate; break; }
          }
        }
        if (found < 0) { renderTimeline(); notify("No hay espacio libre para mover esta clave."); return; }
        destination = found;
      }
      snapshot(); k.frame = destination; selectedKey = k.id; setFrame(destination);
      saveLocal(); renderTimeline(); draw(); notify("Clave movida al fotograma " + destination + ".");
    };
    button.addEventListener("pointerup", finishKeyDrag);
    button.addEventListener("pointercancel", () => { keyDrag = null; renderTimeline(); });
    button.addEventListener("click", () => {
      if (keyDrag?.moved) return;
      selectedKey = k.id; setFrame(k.frame); renderTimeline();
    });
    track.append(button);
  });
  const playhead = $("div#playhead"); playhead.style.left = (frame / Math.max(1, project.duration - 1) * 100) + "%";
  const ticks = $("div#ticks"); ticks.innerHTML = "";
  const step = project.duration > 480 ? 48 : 24;
  for (let f=0; f<project.duration; f+=step) { const tick=document.createElement("div");tick.className="tick";tick.style.left=(f/Math.max(1,project.duration-1)*100)+"%";tick.textContent=(f/24).toFixed(0)+"s";ticks.append(tick); }
}
function resizeCanvas() {
  const rect = canvas.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.max(1, Math.round(rect.width*dpr)); canvas.height = Math.max(1, Math.round(rect.height*dpr)); draw();
}
type Point = { x:number; y:number };
const origin = { x: 450, y: 380 };
function upperOrigin(): Point { return {x:origin.x+pose.weightShift,y:origin.y}; }
function armPoints(side: -1|1, shoulder: number, elbow: number) {
  const body=upperOrigin();
  const torso = pose.torso * Math.PI / 180, cos = Math.cos(torso), sin = Math.sin(torso);
  const localX = side * 48, localY = -110;
  const sx = body.x + localX*cos - localY*sin, sy = body.y + localX*sin + localY*cos;
  const a = torso + side * shoulder;
  const ex = sx + side * Math.sin(a) * 78, ey = sy + Math.cos(a) * 78;
  const b = a + side * elbow;
  const wx = ex + side * Math.sin(b) * 68, wy = ey + Math.cos(b) * 68;
  return { shoulder:{x:sx,y:sy}, elbow:{x:ex,y:ey}, wrist:{x:wx,y:wy} };
}
function legPoints(side:-1|1) {
  const hip={x:origin.x+side*22,y:origin.y+10},hipAngle=side===-1?pose.leftHip:pose.rightHip,kneeAngle=side===-1?pose.leftKnee:pose.rightKnee;
  const thighAngle=side*hipAngle*Math.PI/180,shinAngle=thighAngle+side*kneeAngle*Math.PI/180;
  const knee={x:hip.x+Math.sin(thighAngle)*64,y:hip.y+Math.cos(thighAngle)*64};
  const ankle={x:knee.x+Math.sin(shinAngle)*62,y:knee.y+Math.cos(shinAngle)*62};
  return {hip,knee,ankle,thighAngle,shinAngle};
}
function drawLimb(a: Point,b: Point,width:number,color:string) {
  const dx=b.x-a.x,dy=b.y-a.y,length=Math.hypot(dx,dy)||1,nx=-dy/length,ny=dx/length;
  const startRadius=width*.43,endRadius=width*.34,cap=Math.min(width*.5,length*.22);
  ctx.beginPath();
  ctx.moveTo(a.x+nx*startRadius,a.y+ny*startRadius);
  ctx.quadraticCurveTo(a.x+nx*startRadius+dx*.18,a.y+ny*startRadius+dy*.18,b.x+nx*endRadius,b.y+ny*endRadius);
  ctx.quadraticCurveTo(b.x+dx/length*cap,b.y+dy/length*cap,b.x-nx*endRadius,b.y-ny*endRadius);
  ctx.quadraticCurveTo(a.x+dx*.82-nx*startRadius,a.y+dy*.82-ny*startRadius,a.x-nx*startRadius,a.y-ny*startRadius);
  ctx.quadraticCurveTo(a.x-dx/length*cap,a.y-dy/length*cap,a.x+nx*startRadius,a.y+ny*startRadius);
  ctx.closePath();ctx.fillStyle="#28251f";ctx.fill();
  ctx.beginPath();
  const innerStart=startRadius-2.2,innerEnd=endRadius-2.2;
  ctx.moveTo(a.x+nx*innerStart,a.y+ny*innerStart);
  ctx.quadraticCurveTo(a.x+dx*.18+nx*innerStart,a.y+dy*.18+ny*innerStart,b.x+nx*innerEnd,b.y+ny*innerEnd);
  ctx.quadraticCurveTo(b.x+dx/length*cap*.72,b.y+dy/length*cap*.72,b.x-nx*innerEnd,b.y-ny*innerEnd);
  ctx.quadraticCurveTo(a.x+dx*.82-nx*innerStart,a.y+dy*.82-ny*innerStart,a.x-nx*innerStart,a.y-ny*innerStart);
  ctx.quadraticCurveTo(a.x-dx/length*cap*.72,a.y-dy/length*cap*.72,a.x+nx*innerStart,a.y+ny*innerStart);
  ctx.closePath();ctx.fillStyle=color;ctx.fill();
  ctx.save();ctx.globalAlpha=.13;ctx.strokeStyle="#f3d2ad";ctx.lineWidth=1.5;
  ctx.beginPath();ctx.moveTo(a.x+nx*(innerStart*.45),a.y+ny*(innerStart*.45));ctx.lineTo(b.x+nx*(innerEnd*.45),b.y+ny*(innerEnd*.45));ctx.stroke();ctx.restore();
}
function circle(p:Point,r:number,color:string) {ctx.beginPath();ctx.arc(p.x,p.y,r,0,Math.PI*2);ctx.fillStyle=color;ctx.fill();}
function drawHand(wrist:Point,angle:number) {
  ctx.save();ctx.translate(wrist.x,wrist.y);ctx.rotate(angle);
  ctx.beginPath();ctx.moveTo(-5,-7);ctx.quadraticCurveTo(1,-11,7,-6);ctx.lineTo(13,-4);ctx.quadraticCurveTo(19,0,15,7);ctx.quadraticCurveTo(11,13,3,11);ctx.lineTo(-4,7);ctx.quadraticCurveTo(-8,1,-5,-7);ctx.closePath();
  ctx.fillStyle="#d39b77";ctx.fill();ctx.lineWidth=2.5;ctx.strokeStyle="#28251f";ctx.stroke();
  ctx.beginPath();ctx.moveTo(8,-5);ctx.lineTo(13,-12);ctx.quadraticCurveTo(16,-14,17,-10);ctx.lineTo(14,-3);
  ctx.moveTo(11,-3);ctx.lineTo(18,-8);ctx.quadraticCurveTo(21,-8,20,-4);ctx.lineTo(15,2);
  ctx.moveTo(12,1);ctx.lineTo(19,-1);ctx.quadraticCurveTo(22,1,19,4);ctx.lineTo(14,7);
  ctx.strokeStyle="#28251f";ctx.lineWidth=3.5;ctx.lineCap="round";ctx.lineJoin="round";ctx.stroke();
  ctx.beginPath();ctx.moveTo(8,-5);ctx.lineTo(13,-11);ctx.moveTo(11,-3);ctx.lineTo(17,-7);ctx.moveTo(12,1);ctx.lineTo(18,1);ctx.strokeStyle="#d39b77";ctx.lineWidth=1.5;ctx.stroke();
  ctx.restore();
}
function draw() {
  const rect=canvas.getBoundingClientRect(),dpr=Math.min(window.devicePixelRatio||1,2),scale=Math.min(rect.width/900,rect.height/640);
  ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,rect.width,rect.height);
  if (project.layers?.background !== false) {
    ctx.fillStyle = "#262721"; ctx.fillRect(0,0,rect.width,rect.height);
    if (backgroundImage) {
      const scale = Math.max(rect.width / backgroundImage.naturalWidth, rect.height / backgroundImage.naturalHeight);
      const width = backgroundImage.naturalWidth * scale, height = backgroundImage.naturalHeight * scale;
      ctx.drawImage(backgroundImage, (rect.width-width)/2, (rect.height-height)/2, width, height);
    } else {
      const glow = ctx.createRadialGradient(rect.width/2,rect.height*.48,0,rect.width/2,rect.height*.48,Math.max(rect.width,rect.height)*.7);
      glow.addColorStop(0,"rgba(69,68,59,.34)"); glow.addColorStop(1,"rgba(38,39,33,0)");
      ctx.fillStyle = glow; ctx.fillRect(0,0,rect.width,rect.height);
      ctx.strokeStyle = "rgba(255,255,255,.035)"; ctx.lineWidth = 1;
      for(let x=0;x<rect.width;x+=28){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,rect.height);ctx.stroke();}
      for(let y=0;y<rect.height;y+=28){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(rect.width,y);ctx.stroke();}
    }
  }
  if (project.layers?.character === false) return;
  const ox=(rect.width-900*scale)/2,oy=(rect.height-640*scale)/2;ctx.translate(ox,oy);ctx.scale(scale,scale);
  // Ground and shadow
  ctx.fillStyle="#aaa18c";ctx.beginPath();ctx.ellipse(450,590,94,12,0,0,Math.PI*2);ctx.fill();
  // Legs use separate hip and knee pivots.
  const leftLeg=legPoints(-1),rightLeg=legPoints(1);
  for (const leg of [leftLeg,rightLeg]) {
    drawLimb(leg.hip,leg.knee,29,"#3b3935");circle(leg.knee,12,"#b17d5c");drawLimb(leg.knee,leg.ankle,23,"#383632");
    ctx.save();ctx.translate(leg.ankle.x,leg.ankle.y);ctx.rotate(leg.shinAngle+(leg===leftLeg?pose.leftFoot:pose.rightFoot)*Math.PI/180);ctx.beginPath();ctx.moveTo(-18,-3);ctx.quadraticCurveTo(-10,-8,8,-6);ctx.lineTo(20,-3);ctx.quadraticCurveTo(24,4,17,9);ctx.lineTo(-13,9);ctx.quadraticCurveTo(-21,6,-18,-3);ctx.closePath();ctx.fillStyle="#272522";ctx.fill();ctx.lineWidth=2.5;ctx.strokeStyle="#171613";ctx.stroke();ctx.beginPath();ctx.moveTo(-13,1);ctx.quadraticCurveTo(0,-2,15,1);ctx.strokeStyle="#655447";ctx.lineWidth=1.5;ctx.stroke();ctx.restore();
  }
  // Torso pivot, silhouette
  const body=upperOrigin();
   ctx.save();ctx.translate(body.x,body.y);ctx.rotate(pose.torso*Math.PI/180);
  ctx.beginPath();ctx.moveTo(-48,-15);ctx.quadraticCurveTo(-63,-80,-45,-145);ctx.quadraticCurveTo(0,-163,45,-145);ctx.quadraticCurveTo(63,-80,48,-15);ctx.quadraticCurveTo(0,4,-48,-15);ctx.fillStyle="#35332e";ctx.fill();ctx.lineWidth=4;ctx.strokeStyle="#28251f";ctx.stroke();
  ctx.beginPath();ctx.moveTo(-20,-147);ctx.lineTo(0,-120);ctx.lineTo(20,-147);ctx.strokeStyle="#5b554a";ctx.lineWidth=2;ctx.stroke();ctx.restore();
  // Arms
  const left=armPoints(-1,pose.leftShoulder*Math.PI/180,pose.leftElbow*Math.PI/180);
  const right=armPoints(1,pose.rightShoulder*Math.PI/180,pose.rightElbow*Math.PI/180);
  for (const arm of [left,right]) { drawLimb(arm.shoulder,arm.elbow,23,"#b98260");circle(arm.elbow,11,"#b98260");drawLimb(arm.elbow,arm.wrist,19,"#b98260");drawHand(arm.wrist,Math.atan2(arm.wrist.y-arm.elbow.y,arm.wrist.x-arm.elbow.x)); }
  // Neck and head follow the torso as a connected upper-body hierarchy.
  ctx.save();ctx.translate(body.x,body.y);ctx.rotate(pose.torso*Math.PI/180);
  ctx.fillStyle="#b98260";ctx.fillRect(-12,-172,24,35);
  ctx.save();ctx.translate(0,-210);ctx.rotate(pose.head*Math.PI/180);
  ctx.beginPath();ctx.ellipse(0,0,39,48,0,0,Math.PI*2);ctx.fillStyle="#bd8968";ctx.fill();ctx.lineWidth=3;ctx.strokeStyle="#28251f";ctx.stroke();
  ctx.beginPath();ctx.ellipse(0,-25,40,28,0,Math.PI,Math.PI*2);ctx.fillStyle="#211e1b";ctx.fill();
  for(let i=-3;i<=3;i++){ctx.beginPath();ctx.arc(i*10,-42-Math.abs(i)*2,10,0,Math.PI*2);ctx.fill();}
  const eyeHeight=Math.max(.8,pose.eyeOpen/100*4.5);
  for(const x of [-13,13]){
    ctx.beginPath();ctx.ellipse(x,-2,4.4,eyeHeight,0,0,Math.PI*2);ctx.fillStyle="#f0dfc9";ctx.fill();
    circle({x,y:-2},Math.max(.8,eyeHeight*.62),"#27221e");
    ctx.save();ctx.translate(x,-12);ctx.rotate((x<0?-1:1)*pose.brow*Math.PI/180);ctx.beginPath();ctx.moveTo(-5,0);ctx.quadraticCurveTo(0,-2.5,5,0);ctx.strokeStyle="#35251e";ctx.lineWidth=2.5;ctx.lineCap="round";ctx.stroke();ctx.restore();
  }
  if(pose.mouthOpen>20){
    ctx.beginPath();ctx.ellipse(0,18-pose.mouthCurve*.08,4+pose.mouthOpen*.075,1.5+pose.mouthOpen*.13,0,0,Math.PI*2);ctx.fillStyle="#4c2524";ctx.fill();
    if(pose.mouthOpen>45){ctx.beginPath();ctx.ellipse(0,24,3,1.5,0,0,Math.PI*2);ctx.fillStyle="#b86c63";ctx.fill();}
  }else{
    ctx.beginPath();ctx.moveTo(-8,17);ctx.quadraticCurveTo(0,22+pose.mouthCurve*.22,8,17);ctx.strokeStyle="#704d3d";ctx.lineWidth=2;ctx.stroke();
  }
  ctx.restore();ctx.restore();
  // Contextual handles for arms, legs, torso and head.
  const torsoRad=pose.torso*Math.PI/180,headRad=(pose.torso+pose.head)*Math.PI/180;
  const torsoHandle={x:body.x+45*Math.cos(torsoRad)+80*Math.sin(torsoRad),y:body.y+45*Math.sin(torsoRad)-80*Math.cos(torsoRad)};
  const headCenter={x:body.x+210*Math.sin(torsoRad),y:body.y-210*Math.cos(torsoRad)};
  const headHandle={x:headCenter.x+34*Math.cos(headRad),y:headCenter.y+34*Math.sin(headRad)};
  const handles=[{id:"left",p:left.wrist},{id:"right",p:right.wrist},{id:"leftLeg",p:leftLeg.ankle},{id:"rightLeg",p:rightLeg.ankle},{id:"torso",p:torsoHandle},{id:"head",p:headHandle}];
  handles.forEach(h=>{ctx.beginPath();ctx.arc(h.p.x,h.p.y,14,0,Math.PI*2);ctx.fillStyle=drag===h.id?"#f1c49f":h.id.includes("Leg")?"#d6b98c":h.id==="head"?"#d6a7a0":h.id==="torso"?"#c6b48d":"#e0a879";ctx.fill();ctx.lineWidth=3;ctx.strokeStyle="#3a2c22";ctx.stroke();ctx.beginPath();ctx.arc(h.p.x,h.p.y,4,0,Math.PI*2);ctx.fillStyle="#30251e";ctx.fill();});
  // Joint markers
  [left.shoulder,right.shoulder,left.elbow,right.elbow].forEach(p=>{ctx.beginPath();ctx.arc(p.x,p.y,5,0,Math.PI*2);ctx.fillStyle="#e8c7a7";ctx.fill();});
}
function pointerPoint(e:PointerEvent):Point {
  const rect=canvas.getBoundingClientRect(),scale=Math.min(rect.width/900,rect.height/640);
  return {x:((e.clientX-rect.left)-(rect.width-900*scale)/2)/scale,y:((e.clientY-rect.top)-(rect.height-640*scale)/2)/scale};
}
function solveDraggedArm(side:"left"|"right",target:Point) {
  const sign=side==="right"?1:-1,shoulder=side==="right"?pose.rightShoulder:pose.leftShoulder,elbow=side==="right"?pose.rightElbow:pose.leftElbow;
  const rootPoint=armPoints(sign as -1|1,shoulder*Math.PI/180,elbow*Math.PI/180).shoulder;
  const torso=pose.torso*Math.PI/180,cosT=Math.cos(torso),sinT=Math.sin(torso);
  const worldX=sign*(target.x-rootPoint.x),worldY=target.y-rootPoint.y;
  const dx=worldX*cosT+sign*worldY*sinT,dy=-sign*worldX*sinT+worldY*cosT;
  const d=Math.max(1,Math.min(145,Math.hypot(dx,dy)));
  const base=Math.atan2(dx,dy),cos=Math.max(-1,Math.min(1,(78*78+d*d-68*68)/(2*78*d))),alpha=Math.acos(cos);
  const options=[base-alpha,base+alpha].map(a=>{
    const ex=78*Math.sin(a),ey=78*Math.cos(a),lower=Math.atan2(dx-ex,dy-ey),bend=lower-a;
    const sh=Math.max(-1.9,Math.min(1.9,a*sign)),el=Math.max(-.08,Math.min(2.5,bend*sign));
    const score=Math.abs(sh-shoulder*Math.PI/180)+Math.abs(el-elbow*Math.PI/180);
    return {sh,el,score};
  }).sort((a,b)=>a.score-b.score);
  const best=options[0];
  if(side==="right"){pose.rightShoulder=best.sh*180/Math.PI;pose.rightElbow=best.el*180/Math.PI;}
  else {pose.leftShoulder=best.sh*180/Math.PI;pose.leftElbow=best.el*180/Math.PI;}
  syncUI();draw();
}
canvas.addEventListener("pointerdown",e=>{
  const p=pointerPoint(e),candidates=[
    {id:"left" as const,p:armPoints(-1,pose.leftShoulder*Math.PI/180,pose.leftElbow*Math.PI/180).wrist},
    {id:"right" as const,p:armPoints(1,pose.rightShoulder*Math.PI/180,pose.rightElbow*Math.PI/180).wrist},
    {id:"leftLeg" as const,p:legPoints(-1).ankle},{id:"rightLeg" as const,p:legPoints(1).ankle},
    {id:"torso" as const,p:{x:upperOrigin().x+45*Math.cos(pose.torso*Math.PI/180)+80*Math.sin(pose.torso*Math.PI/180),y:upperOrigin().y+45*Math.sin(pose.torso*Math.PI/180)-80*Math.cos(pose.torso*Math.PI/180)}},
    {id:"head" as const,p:{x:upperOrigin().x+210*Math.sin(pose.torso*Math.PI/180)+34*Math.cos((pose.torso+pose.head)*Math.PI/180),y:upperOrigin().y-210*Math.cos(pose.torso*Math.PI/180)+34*Math.sin((pose.torso+pose.head)*Math.PI/180)}}
  ].map(item=>({...item,distance:Math.hypot(p.x-item.p.x,p.y-item.p.y)})).sort((a,b)=>a.distance-b.distance);
  if(candidates[0].distance>28)return;
  drag=candidates[0].id;canvas.setPointerCapture(e.pointerId);
  $("span#drag-status").textContent=drag==="head"?"Girando cabeza":drag==="torso"?"Girando torso":drag.includes("Leg")?"Moviendo pierna "+(drag==="leftLeg"?"izquierda":"derecha"):"Moviendo brazo "+(drag==="left"?"izquierdo":"derecho");
});
canvas.addEventListener("pointermove",e=>{
  if(!drag)return;const target=pointerPoint(e);
  if(drag==="leftLeg"||drag==="rightLeg")solveDraggedLeg(drag,target);
  else if(drag==="head"||drag==="torso")solveDraggedBody(drag,target);
  else solveDraggedArm(drag,target);
});
function endDrag(){if(drag){drag=null;$("span#drag-status").textContent="Pose modificada · crea una clave para guardarla";draw();}}
canvas.addEventListener("pointerup",endDrag);canvas.addEventListener("pointercancel",endDrag);
function solveDraggedBody(part:"head"|"torso",target:Point) {
  const torso=pose.torso*Math.PI/180;
  if(part==="torso"){
    const body=upperOrigin();const angle=Math.atan2(target.x-body.x,body.y-target.y)*180/Math.PI;
    pose.torso=Math.max(-25,Math.min(25,angle- Math.atan2(45,80)*180/Math.PI));
  } else {
    const body=upperOrigin();const center={x:body.x+210*Math.sin(torso),y:body.y-210*Math.cos(torso)};
    const angle=Math.atan2(target.y-center.y,target.x-center.x)*180/Math.PI;
    pose.head=Math.max(-35,Math.min(35,angle-pose.torso));
  }
  syncUI();draw();
}
function solveDraggedLeg(side:"leftLeg"|"rightLeg",target:Point) {
  const sign=side==="rightLeg"?1:-1,points=legPoints(sign as -1|1);
  const currentHip=side==="rightLeg"?pose.rightHip:pose.leftHip,currentKnee=side==="rightLeg"?pose.rightKnee:pose.leftKnee;
  const dx=target.x-points.hip.x,dy=target.y-points.hip.y,d=Math.max(1,Math.min(126,Math.hypot(dx,dy)));
  const base=Math.atan2(dx,dy),cos=Math.max(-1,Math.min(1,(64*64+d*d-62*62)/(2*64*d))),alpha=Math.acos(cos);
  const candidates=[base-alpha,base+alpha].map(thigh=>{
    const kx=64*Math.sin(thigh),ky=64*Math.cos(thigh);
    const shin=Math.atan2(dx-kx,dy-ky);
    let bend=sign*(shin-thigh)*180/Math.PI;
    while(bend>180)bend-=360;while(bend< -180)bend+=360;
    const hip=Math.max(-65,Math.min(65,sign*thigh*180/Math.PI));
    const knee=Math.max(0,Math.min(130,bend));
    const valid=bend>=-0.5&&bend<=130.5;
    return {hip,knee,valid,score:Math.abs(hip-currentHip)+Math.abs(knee-currentKnee)+(valid?0:1000)};
  }).sort((a,b)=>a.score-b.score);
  const best=candidates[0];
  if(side==="rightLeg"){pose.rightHip=best.hip;pose.rightKnee=best.knee;}
  else {pose.leftHip=best.hip;pose.leftKnee=best.knee;}
  syncUI();draw();
}
function playTick(now:number) {
  if(!playing)return;if(!lastTime)lastTime=now;accumulator+=Math.min(100,now-lastTime);lastTime=now;
  while(accumulator>=1000/24){frame=(frame+1)%project.duration;accumulator-=1000/24;}
  pose=evaluate(frame);syncUI();renderTimeline();draw();raf=requestAnimationFrame(playTick);
}
function togglePlay(){playing=!playing;$("button#play").textContent=playing?"Ⅱ":"▶";if(playing){lastTime=0;accumulator=0;raf=requestAnimationFrame(playTick);}else cancelAnimationFrame(raf);}

async function exportVideo() {
  const button = $<HTMLButtonElement>("button#render-video");
  if (!("MediaRecorder" in window) || typeof canvas.captureStream !== "function") {
    notify("Este navegador no permite exportar vídeo desde el visor.");
    return;
  }
  toggleStop();
  const originalFrame = frame, originalPose = clone(pose);
  const stream = canvas.captureStream(0);
  const track = stream.getVideoTracks()[0] as CanvasCaptureMediaStreamTrack;
  const mimeType = MediaRecorder.isTypeSupported("video/webm;codecs=vp9")
    ? "video/webm;codecs=vp9"
    : MediaRecorder.isTypeSupported("video/webm;codecs=vp8")
      ? "video/webm;codecs=vp8" : "video/webm";
  const recorder = new MediaRecorder(stream, { mimeType });
  const chunks: BlobPart[] = [];
  const finished = new Promise<Blob>((resolve, reject) => {
    recorder.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
    recorder.onerror = () => reject(new Error("El navegador interrumpió la grabación."));
    recorder.onstop = () => resolve(new Blob(chunks, { type: recorder.mimeType || "video/webm" }));
  });
  button.disabled = true;
  button.textContent = "Renderizando…";
  try {
    recorder.start();
    track.requestFrame();
    for (let f = 0; f < project.duration; f++) {
      frame = f;
      pose = evaluate(frame);
      draw();
      $("span#drag-status").textContent = "Exportando fotograma " + (f + 1) + " / " + project.duration;
      await new Promise<void>(resolve => window.setTimeout(resolve, 1000 / project.fps));
      track.requestFrame();
    }
    recorder.stop();
    const blob = await finished;
    if (!blob.size) throw new Error("El vídeo generado está vacío.");
    const url = URL.createObjectURL(blob), anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = (project.name.trim().replace(/[^a-z0-9-_]+/gi, "-") || "estudio-mirey") + ".webm";
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 60000);
    notify("Vídeo WebM exportado. Puedes abrirlo o editarlo en tu editor de vídeo.");
  } catch (error) {
    if (recorder.state !== "inactive") recorder.stop();
    notify(error instanceof Error ? error.message : "No se pudo exportar el vídeo.");
  } finally {
    stream.getTracks().forEach(videoTrack => videoTrack.stop());
    frame = originalFrame;
    pose = originalPose;
    syncUI();
    renderTimeline();
    draw();
    button.disabled = false;
    button.textContent = "Exportar vídeo";
  }
}


function renderScenes() {
  const list = $("#scene-list"); list.className = "scene-list"; list.innerHTML = "";
  workspace.scenes.forEach((scene, index) => {
    const button = document.createElement("button");
    button.className = "scene-item" + (scene.id === workspace.activeSceneId ? " active" : "");
    button.type = "button";
    button.setAttribute("aria-current", scene.id === workspace.activeSceneId ? "page" : "false");
    button.setAttribute("aria-label", "Abrir escena " + scene.project.name);
    const dot = document.createElement("span"); dot.className = "scene-dot";
    const textWrap = document.createElement("span");
    const title = document.createElement("b"); title.textContent = scene.project.name || ("Escena " + (index + 1));
    const detail = document.createElement("small"); detail.textContent = scene.project.keyframes.length + " claves · " + scene.project.duration + " fotogramas";
    textWrap.append(title, detail); button.append(dot, textWrap);
    button.addEventListener("click", () => switchScene(scene.id));
    list.append(button);
  });
  $<HTMLButtonElement>("#delete-scene").disabled = workspace.scenes.length <= 1;
  $<HTMLButtonElement>("#duplicate-scene").disabled = workspace.scenes.length >= 50;
  $<HTMLButtonElement>("#new-scene").disabled = workspace.scenes.length >= 50;
}
function switchScene(id: string) {
  if (id === workspace.activeSceneId) return;
  toggleStop(); saveLocal();
  workspace.activeSceneId = id;
  const next = workspace.scenes.find(scene => scene.id === id);
  if (!next) return;
  project = next.project; frame = 0; selectedKey = ""; undoStack = []; redoStack = [];
  pose = evaluate(0); loadBackgroundAsset(project.backgroundAsset);
  syncUI(); applyLayers(); renderTimeline(); renderScenes(); saveLocal(); draw();
}
function createScene() {
  if (workspace.scenes.length >= 50) { notify("El espacio de trabajo admite hasta 50 escenas."); return; }
  toggleStop(); saveLocal();
  const number = workspace.scenes.length + 1, id = "scene-" + crypto.randomUUID();
  const fresh = clone(initial); fresh.name = "Escena " + String(number).padStart(2,"0");
  workspace.scenes.push({ id, project: fresh }); workspace.activeSceneId = id;
  project = fresh; frame = 0; selectedKey = ""; undoStack = []; redoStack = []; pose = evaluate(0);
  loadBackgroundAsset(undefined); syncUI(); applyLayers(); renderTimeline(); renderScenes(); saveLocal(); draw();
  notify("Escena nueva creada.");
}
function duplicateScene() {
  if (workspace.scenes.length >= 50) { notify("El espacio de trabajo admite hasta 50 escenas."); return; }
  saveLocal();
  const copy = clone(project), id = "scene-" + crypto.randomUUID();
  copy.name = project.name + " — copia";
  workspace.scenes.push({ id, project: copy }); workspace.activeSceneId = id;
  project = copy; frame = 0; selectedKey = ""; undoStack = []; redoStack = []; pose = evaluate(0);
  loadBackgroundAsset(project.backgroundAsset); syncUI(); applyLayers(); renderTimeline(); renderScenes(); saveLocal(); draw();
  notify("Escena duplicada con sus poses, claves y fondo.");
}
function deleteScene() {
  if (workspace.scenes.length <= 1) { notify("El espacio de trabajo debe conservar al menos una escena."); return; }
  const current = workspace.scenes.findIndex(scene => scene.id === workspace.activeSceneId);
  const removed = workspace.scenes[current];
  if (!window.confirm("¿Eliminar «" + removed.project.name + "»? Esta acción no se puede deshacer.")) return;
  workspace.scenes = workspace.scenes.filter(scene => scene.id !== removed.id);
  const next = workspace.scenes[Math.min(current, workspace.scenes.length - 1)];
  workspace.activeSceneId = next.id; project = next.project;
  frame = 0; selectedKey = ""; undoStack = []; redoStack = []; pose = evaluate(0);
  loadBackgroundAsset(project.backgroundAsset); syncUI(); applyLayers(); renderTimeline(); renderScenes(); saveLocal(); draw();
  notify("Escena eliminada.");
}

function exportProject() {
  saveLocal();
  const blob=new Blob([JSON.stringify(workspace,null,2)],{type:"application/json"}),url=URL.createObjectURL(blob),a=document.createElement("a");
  a.href=url;a.download=(project.name.trim().replace(/[^a-z0-9-_]+/gi,"-")||"proyecto")+".mirey.json";a.click();URL.revokeObjectURL(url);notify("Espacio de trabajo exportado con "+workspace.scenes.length+" escena(s).");
}
function importProject(file:File) {
  const reader=new FileReader();reader.onload=()=>{try{
    const parsed=JSON.parse(String(reader.result)) as Project | Workspace;
    if(validWorkspace(parsed)){workspace=parsed;}
    else if(validProject(parsed as Project)){const imported=parsed as Project;imported.layers ??= {character:true,background:true};const id="scene-"+crypto.randomUUID();workspace={schema:1,activeSceneId:id,scenes:[{id,project:imported}]};}
    else throw new Error("El archivo no es un espacio de trabajo ni un proyecto Mirey válido.");
    project=workspace.scenes.find(s=>s.id===workspace.activeSceneId)!.project;project.layers ??= {character:true,background:true};toggleStop();frame=0;pose=evaluate(0);selectedKey="";undoStack=[];redoStack=[];loadBackgroundAsset(project.backgroundAsset);saveLocal();syncUI();applyLayers();renderTimeline();renderScenes();draw();notify("Espacio de trabajo importado: "+workspace.scenes.length+" escena(s).");
  }catch(err){notify(err instanceof Error?err.message:"No se pudo importar el archivo.");}};reader.readAsText(file);
}
// Inspector controls update the live pose; a keyframe makes the edit part of the animation.
document.querySelectorAll<HTMLInputElement>("[data-prop]").forEach(input=>{
  input.addEventListener("input",()=>{const prop=input.dataset.prop as keyof Pose;setPoseValue(prop,Number(input.value));});
});
const expressionPresets: Record<string,Pick<Pose,"eyeOpen"|"mouthOpen"|"mouthCurve"|"brow">> = {
  neutral:{eyeOpen:100,mouthOpen:0,mouthCurve:0,brow:0},
  happy:{eyeOpen:82,mouthOpen:8,mouthCurve:18,brow:-8},
  surprised:{eyeOpen:100,mouthOpen:72,mouthCurve:0,brow:-22},
  concerned:{eyeOpen:78,mouthOpen:10,mouthCurve:-14,brow:18}
};
document.querySelectorAll<HTMLButtonElement>("[data-expression]").forEach(button=>button.addEventListener("click",()=>{
  const preset=expressionPresets[button.dataset.expression??""];if(!preset)return;
  pose={...pose,...preset};syncUI();draw();notify("Expresión aplicada. Crea una clave para conservarla.");
}));
$("button#add-key").addEventListener("click",addKey);
$("select#key-easing").addEventListener("change",e=>{const key=project.keyframes.find(k=>k.id===selectedKey);if(!key){notify("Selecciona un fotograma clave para cambiar su transición.");return;}snapshot();key.easing=(e.currentTarget as HTMLSelectElement).value as Keyframe["easing"];saveLocal();notify("Transición actualizada.");});
$("button#delete-key").addEventListener("click",removeKey);
$("button#play").addEventListener("click",togglePlay);
$("button#to-start").addEventListener("click",()=>{toggleStop();setFrame(0);});
$("button#to-end").addEventListener("click",()=>{toggleStop();setFrame(project.duration-1);});
$("input#scrubber").addEventListener("input",e=>{toggleStop();setFrame(Number((e.currentTarget as HTMLInputElement).value));});
function toggleStop(){if(playing)togglePlay();}
$("button#undo").addEventListener("click",undo);$("button#redo").addEventListener("click",redo);
$("button#neutral-pose").addEventListener("click",()=>{pose=neutral();syncUI();draw();notify("Pose neutral preparada. Guarda una clave para conservarla.");});
$("button#save-motion").addEventListener("click",saveMotion);$("button#add-blink").addEventListener("click",addBlink);$("button#add-follow-through").addEventListener("click",addFollowThrough);
$("button#insert-motion").addEventListener("click",insertMotion);
$("button#compose-motion").addEventListener("click",composeMotions);
$("button#delete-motion").addEventListener("click",deleteMotion);
$("select#motion-select").addEventListener("change",e=>{selectedMotionId=(e.currentTarget as HTMLSelectElement).value;renderMotionLibrary();});
$("button#save-personal-motion").addEventListener("click",savePersonalMotion);
$("button#insert-personal-motion").addEventListener("click",insertPersonalMotion);
$("button#delete-personal-motion").addEventListener("click",deletePersonalMotion);
$("select#personal-motion-select").addEventListener("change",e=>{selectedPersonalMotionId=(e.currentTarget as HTMLSelectElement).value;renderPersonalMotionLibrary();});
$("button#export").addEventListener("click",exportProject);
$("button#import-background").addEventListener("click",()=>$<HTMLInputElement>("#background-file").click());
$("input#background-file").addEventListener("change",e=>{const input=e.currentTarget as HTMLInputElement;if(input.files?.[0])importBackground(input.files[0]);input.value="";});
$("button#remove-background").addEventListener("click",removeBackground);
$("button#render-video").addEventListener("click",()=>{void exportVideo();});
$("button#import").addEventListener("click",()=>$<HTMLInputElement>("#file").click());
$("input#file").addEventListener("change",e=>{const input=e.currentTarget as HTMLInputElement;if(input.files?.[0])importProject(input.files[0]);input.value="";});
$("input#project-name").addEventListener("change",e=>{snapshot();project.name=(e.currentTarget as HTMLInputElement).value.trim()||"Proyecto sin nombre";saveLocal();renderScenes();});
$("input#duration").addEventListener("change",e=>{const input=e.currentTarget as HTMLInputElement;const duration=Math.max(24,Math.min(2400,Math.round(Number(input.value)/24)*24));snapshot();project.duration=duration;project.keyframes=project.keyframes.filter(k=>k.frame<duration);if(!project.keyframes.length)project.keyframes=[{id:"kf-0",frame:0,pose:neutral()}];frame=Math.min(frame,duration-1);pose=evaluate(frame);syncUI();renderTimeline();saveLocal();});
$("button#reset-view").addEventListener("click",()=>{resizeCanvas();notify("Vista centrada.");});
$("button#new-scene").addEventListener("click",createScene);
$("button#duplicate-scene").addEventListener("click",duplicateScene);
$("button#delete-scene").addEventListener("click",deleteScene);
document.querySelectorAll<HTMLButtonElement>("[data-layer]").forEach(button=>button.addEventListener("click",()=>{snapshot();project.layers ??= {character:true,background:true};const key=button.dataset.layer as keyof NonNullable<Project["layers"]>;project.layers[key]=!project.layers[key];applyLayers();saveLocal();notify((key==="character"?"Personaje":"Fondo")+(project.layers[key]?" visible":" oculto"+"."));}));
window.addEventListener("keydown",e=>{
  const target=e.target as HTMLElement;if(target instanceof HTMLInputElement||target instanceof HTMLSelectElement||target.isContentEditable)return;
  if(e.code==="Space"){e.preventDefault();togglePlay();}
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="z"){e.preventDefault();undo();}
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="y"){e.preventDefault();redo();}
  if(e.key==="Delete"||e.key==="Backspace"){e.preventDefault();removeKey();}
  if(e.key==="ArrowRight"&&!playing)setFrame(frame+1);
  if(e.key==="ArrowLeft"&&!playing)setFrame(frame-1);
});
window.addEventListener("resize",resizeCanvas);
$<HTMLInputElement>("input#project-name").value=project.name;
loadBackgroundAsset(project.backgroundAsset);syncUI();applyLayers();renderTimeline();renderScenes();resizeCanvas();saveLocal();
