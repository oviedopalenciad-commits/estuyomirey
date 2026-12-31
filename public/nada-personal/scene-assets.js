(() => {
'use strict';
const DB='nada-personal-assets',STORE='media',MAX=12*1024*1024,state={showBackground:true,showCharacter:true,showForeground:true,opacity:1,fit:'cover'};
let db=null,images={background:null,foreground:null},urls=[],activeScene='scene-1';
const scoped=key=>activeScene+':'+key;
const $=s=>document.querySelector(s),status=t=>{const e=$('#np-assets-status');if(e)e.textContent=t;};
function openDB(){return new Promise((resolve,reject)=>{if(!('indexedDB'in window)){reject(Error('IndexedDB no está disponible.'));return;}const r=indexedDB.open(DB,1);r.onupgradeneeded=()=>{if(!r.result.objectStoreNames.contains(STORE))r.result.createObjectStore(STORE);};r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});}
function get(key){return new Promise((resolve,reject)=>{const r=db.transaction(STORE).objectStore(STORE).get(key);r.onsuccess=()=>resolve(r.result||null);r.onerror=()=>reject(r.error);});}
function put(key,value){return new Promise((resolve,reject)=>{const tx=db.transaction(STORE,'readwrite');tx.objectStore(STORE).put(value,key);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);});}
function del(key){return new Promise((resolve,reject)=>{const tx=db.transaction(STORE,'readwrite');tx.objectStore(STORE).delete(key);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);});}
async function load(key){const blob=await get(key);if(!blob)return null;const url=URL.createObjectURL(blob);urls.push(url);const img=new Image();await new Promise((ok,no)=>{img.onload=ok;img.onerror=no;img.src=url;});return img;}
function paint(ctx,img,w,h,fit,alpha=1){if(!img)return;const scale=fit==='contain'?Math.min(w/img.width,h/img.height):Math.max(w/img.width,h/img.height),dw=img.width*scale,dh=img.height*scale;ctx.save();ctx.globalAlpha=alpha;ctx.drawImage(img,(w-dw)/2,(h-dh)/2,dw,dh);ctx.restore();}
async function importAsset(key,file){if(!file)return;if(!['image/png','image/jpeg','image/webp'].includes(file.type)){status('Formato inválido: usa PNG, JPEG o WebP.');return;}if(file.size>MAX){status('La imagen supera 12 MB.');return;}try{const test=await createImageBitmap(file);test.close();await put(scoped(key),file);images[key]=await load(scoped(key));sync();status(file.name+' guardada en IndexedDB.');}catch(e){status('No se pudo guardar la imagen: '+(e.message||e));}}
function sync(){for(const [id,key] of [['#np-layer-bg','showBackground'],['#np-layer-character','showCharacter'],['#np-layer-fg','showForeground']]){const el=$(id);if(el)el.checked=state[key];}const op=$('#np-fg-opacity'),fit=$('#np-bg-fit');if(op)op.value=String(state.opacity*100);if(fit)fit.value=state.fit;window.__anim?.redraw?.();}
function bind(){const bg=$('#np-layer-bg'),ch=$('#np-layer-character'),fg=$('#np-layer-fg'),op=$('#np-fg-opacity'),fit=$('#np-bg-fit');bg.onchange=()=>{state.showBackground=bg.checked;sync();};ch.onchange=()=>{state.showCharacter=ch.checked;sync();};fg.onchange=()=>{state.showForeground=fg.checked;sync();};op.oninput=()=>{state.opacity=Number(op.value)/100;window.__anim?.redraw?.();};fit.onchange=()=>{state.fit=fit.value;window.__anim?.redraw?.();};
$('#np-bg-file').onchange=e=>{void importAsset('background',e.target.files[0]);e.target.value='';};$('#np-fg-file').onchange=e=>{void importAsset('foreground',e.target.files[0]);e.target.value='';};
$('#np-bg-remove').onclick=async()=>{try{await del(scoped('background'));images.background=null;sync();status('Fondo retirado.');}catch{status('No se pudo retirar el fondo.');}};
$('#np-fg-remove').onclick=async()=>{try{await del(scoped('foreground'));images.foreground=null;sync();status('Superposición retirada.');}catch{status('No se pudo retirar la superposición.');}};}
const drawBackground=(ctx,w,h)=>{if(state.showBackground)paint(ctx,images.background,w,h,state.fit);};
const drawForeground=(ctx,w,h)=>{if(state.showForeground)paint(ctx,images.foreground,w,h,'contain',state.opacity);};
window.__sceneAssets={drawBackground,drawForeground,characterVisible:()=>state.showCharacter,state};
async function activateScene(sceneId){activeScene=sceneId||'scene-1';try{images.background=await load(scoped('background'));images.foreground=await load(scoped('foreground'));sync();status('Medios de esta escena cargados desde IndexedDB.');}catch(e){status('No se pudieron recuperar los medios de la escena: '+(e.message||e));}}
async function init(){bind();try{db=await openDB();activeScene=window.__projectWorkspace?.activeSceneId||'scene-1';await activateScene(activeScene);window.addEventListener('np-scene-change',e=>void activateScene(e.detail?.sceneId));status('Almacenamiento persistente activo por escena.');}catch(e){status('IndexedDB no disponible: '+(e.message||e));}}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>void init(),{once:true});else void init();
window.addEventListener('pagehide',()=>urls.forEach(URL.revokeObjectURL));
})();