import {$, S} from '../core/core.js';
import {FAM} from '../data/families.js';
import {render} from '../engine/pool.js';
import {DEEP_MIN_SPAN} from '../lib/bigfix.js';
import {deepLimitMsg, hpSig, profPt, ptDelta, ptLerp, viewFromPt, viewFromStr} from '../lib/viewmath.js';
import {showMsg} from '../state/state-io.js';
import {SFLB} from '../trip/trip-ui.js';
import {pushHist, setPick, setStatus} from '../ui/params.js';
import {legendSync} from './legend.js';
import {scheduleFrames} from './overlays.js';
import {Viewport} from './viewport.js';
import {VPS, deepFamNow, endSel, fitIFS, fitStrange, refreshStatus, vpById} from './views.js';
import {RT} from '../core/core.js';

/* ---------- viste: creazione, layout 1→2→4, chiusura, reflow, vista attiva ---------- */
export const MAX_VIEWS=4,REFLOW_MS=200;

export const HOVER_MS=50;
 // intervallo minimo fra due valutazioni del cursore informativo
export const MK_FAMS={mandel:1,julia:1,ship:1,tricorn:1,phoenix:1,magnet:1,exp:1,sin:1};

// ambiente: schermo stretto (<700 px: viste in colonna, max 3) o telefono in orizzontale (altezza <500 px: max 2 affiancate)
function envNarrow(){try{return typeof matchMedia==='function'?matchMedia('(max-width:699px)').matches:innerWidth<700;}catch(e){return innerWidth<700;}}

function envShort(){try{return typeof matchMedia==='function'?matchMedia('(orientation:landscape) and (max-height:499px)').matches:(innerWidth>innerHeight&&innerHeight<500);}catch(e){return false;}}

export function maxViewsNow(){return Math.min(MAX_VIEWS,envShort()?2:(envNarrow()?3:MAX_VIEWS));}

// il pulsante «4» diventa «3» su schermo stretto e si nasconde con max 2 viste (resta nel DOM con lo stesso id)
function syncLayCaps(){
 const b=$('lay4');if(!b)return;
 const cap=maxViewsNow();
 b.hidden=cap<=2;b.textContent=String(cap<=2?4:cap);b.title=cap===3?'Tre viste (in colonna)':'Quattro viste (griglia 2×2)';
 const on=cap>2&&VPS.length===cap;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on?'true':'false');
}

export function setActive(vp){
 if(!vp||VPS.indexOf(vp)<0)return;
 RT.AV=vp;VPS.forEach(v=>v.el.classList.toggle('act',v===vp));
 try{legendSync();}catch(e){}
}

function freeId(){for(let i=0;i<MAX_VIEWS;i++)if(!vpById(i))return i;return -1;}

// id 0 conserva gli ID DOM storici (cv, selrect, hudl/m/r); le altre viste usano il suffisso dell'id. VPS resta ordinato per id.
function makeVp(id,view){
 const sf=id===0?'':id,el=document.createElement('div');el.className='vp';el.id='vp'+id;el.setAttribute('data-vid',id);
 el.innerHTML='<canvas id="cv'+sf+'"></canvas><div class="vov"><div class="selr" id="selrect'+sf+'"></div><div class="hud"><span id="hudl'+sf+'"></span><span id="hudm'+sf+'"></span><span id="hudr'+sf+'"></span></div></div>';
 $('vgrid').appendChild(el);
 const vp=new Viewport(id,el,view);VPS.push(vp);VPS.sort((p,q)=>p.id-q.id);
 if(RT.zoomMode)vp.cv.classList.add('zsel');
 return vp;
}

function copyFv(fv){const o={};for(const k in fv)o[k]={...fv[k]};return o;}

// nuova vista = duplicato della vista attiva; prende il primo id libero (colore e badge dipendono solo dall'id)
function addView(){
 if(VPS.length>=maxViewsNow())return null;
 const id=freeId();if(id<0)return null;
 const src=RT.AV||VPS[0],vp=makeVp(id,src.view);vp.fv=copyFv(src.fv);return vp;
}

function removeView(vp){
 const i=VPS.indexOf(vp);if(i<0)return;
 if(vp.sel){try{vp.endSel(false);}catch(_){}}
 VPS.splice(i,1);vp.destroy();
}

// griglia, pulsanti di layout, ✕, cornici e stato; nessun render e nessuna cronologia
export function syncLayoutUI(){
 const n=RT.LAYOUT=VPS.length;
 ['stage','vgrid'].forEach(k=>{const e=$(k);if(!e)return;[2,3,4].forEach(m=>e.classList.toggle('l'+m,n===m));e.classList.toggle('multi',n>=2);});
 VPS.forEach((v,i)=>{v.el.style.order=i;v.el.classList.toggle('wide',n===3&&i===2);}); // con 3 viste l'ultima occupa tutta la riga inferiore
 [1,2].forEach(k=>{const b=$('lay'+k);if(b){b.classList.toggle('on',n===k);b.setAttribute('aria-pressed',n===k?'true':'false');}});
 syncLayCaps();
 {const fb=$('frames');if(fb)fb.hidden=n<2;}
 VPS.forEach(v=>{if(v.closeBtn){v.closeBtn.disabled=n<2;v.closeBtn.setAttribute('aria-disabled',n<2?'true':'false');}});
 scheduleFrames();
 refreshStatus();
}

// struttura soltanto (1..4 viste): nessun render e nessuna cronologia (le gestiscono i chiamanti).
// Aggiungere duplica la vista attiva; ridurre tiene la vista attiva e, per il resto, le prime per id.
export function setLayout(n){
 n=Math.max(1,Math.min(MAX_VIEWS,Math.round(+n)||1));
 while(VPS.length<n&&addView());
 if(VPS.length>n){
  const keep=new Set(),a=(RT.AV&&VPS.indexOf(RT.AV)>=0)?RT.AV:VPS[0];keep.add(a);
  for(const v of VPS){if(keep.size>=n)break;keep.add(v);}
  VPS.slice().forEach(v=>{if(!keep.has(v))removeView(v);});
 }
 setActive(VPS.indexOf(RT.AV)>=0?RT.AV:VPS[0]);
 syncLayoutUI();
}

// chiude una vista (con almeno 2 viste); se era l'attiva, l'attivazione passa alla successiva (o alla precedente)
export function closeView(vp){
 vp=vp||RT.AV;
 if(!vp||VPS.length<2||VPS.indexOf(vp)<0)return;
 pushHist();
 const i=VPS.indexOf(vp),next=(RT.AV===vp)?(VPS[i+1]||VPS[i-1]):RT.AV;
 // 1.10.5: il profilo appartiene alla vista; chiudendola si rimuove
 if(vp.profile)vp.clearProfile();
 removeView(vp);
 setActive(next);
 RT.viewNote='';
 syncLayoutUI();
 scheduleReflow(60);
}

// porta l'insieme delle viste a specs=[{id,cx,cy,span}] (ids unici 0..3) e imposta la vista attiva; nessun render, nessuna cronologia
export function setViews(specs,actId){
 const ids=new Set(specs.map(s=>s.id)),added=[],changed=[],src=(RT.AV&&VPS.indexOf(RT.AV)>=0)?RT.AV:VPS[0];
 specs.forEach(s=>{
  let v=vpById(s.id);const nv=viewFromStr(s.cx,s.cy,s.span,s.hx,s.hy,0); // 1.16.0: con stringhe decimali e span profondo il centro diventa BigInt
  if(!v){v=makeVp(s.id,s);if(src)v.fv=copyFv(src.fv);added.push(v);}
  else if(v.view.cx!==nv.cx||v.view.cy!==nv.cy||v.view.span!==nv.span||hpSig(v.view)!==hpSig(nv))changed.push(v);
  v.view=nv;
 });
 VPS.slice().forEach(v=>{if(!ids.has(v.id))removeView(v);});
 setActive(vpById(actId)||((RT.AV&&VPS.indexOf(RT.AV)>=0)?RT.AV:VPS[0]));
 syncLayoutUI();
 return {added,changed};
}

/* reflow: un solo debounce globale. Ricalcola solo le viste il cui canvas ha davvero cambiato dimensione (rispetto all'ultimo calcolo) e ridisegna le cornici. */
let reflowT=0;

export function scheduleReflow(ms){clearTimeout(reflowT);reflowT=setTimeout(reflow,ms==null?REFLOW_MS:ms);}

function reflow(){
 reflowT=0;
 const list=[];
 VPS.forEach(v=>{
  if(v.dead)return;
  const r=v.cv.getBoundingClientRect();if(Math.round(r.width)+'x'+Math.round(r.height)===v.lastRS)return;
  if(!SFLB){if(S.fam==='ifs')fitIFS(v);else if(S.fam==='strange')fitStrange(v);}
  list.push(v);
 });
 if(list.length)render(list);
 scheduleFrames();
}

// ambiente (resize/orientationchange, debounce 120 ms < REFLOW_MS): aggiorna i limiti e, se serve, chiude le ultime viste; il reflow ricalcola solo i canvas che cambiano misura
function reduceViews(n){
 if(VPS.length<=n)return false;
 pushHist();
 const closed=[];
 while(VPS.length>n){const v=VPS[VPS.length-1];closed.push(v.id+1);removeView(v);}
 if(VPS.indexOf(RT.AV)<0)setActive(VPS[VPS.length-1]);
 RT.viewNote='schermo stretto: max '+n+' viste, '+(closed.length>1?'chiuse le viste ':'chiusa la vista ')+closed.reverse().join(', ');
 showMsg(RT.viewNote);syncLayoutUI();scheduleReflow(60);
 return true;
}

let envT=0;

function layoutEnv(){envT=0;syncLayCaps();reduceViews(maxViewsNow());}

function scheduleEnv(){clearTimeout(envT);envT=setTimeout(layoutEnv,120);}

/* menu contestuale minimo (pressione prolungata su touch) */
export let ctxEl=null,ctxOpenT=0;

function closeCtx(){if(ctxEl)ctxEl.style.display='none';}

export function showCtx(cx,cy,items){
 try{
  if(!ctxEl){
   ctxEl=document.createElement('div');ctxEl.className='ctxm';ctxEl.setAttribute('role','menu');document.body.appendChild(ctxEl);
   document.addEventListener('pointerdown',e=>{if(ctxEl.style.display!=='none'&&!ctxEl.contains(e.target))closeCtx();},true);
   window.addEventListener('keydown',e=>{if(e.key==='Escape')closeCtx();});
   ['resize','orientationchange','scroll'].forEach(ev=>window.addEventListener(ev,closeCtx,{passive:true}));
  }
  ctxEl.innerHTML='';
  items.forEach(it=>{const b=document.createElement('button');b.type='button';b.setAttribute('role','menuitem');b.textContent=it[0];
   b.addEventListener('click',()=>{if(performance.now()-ctxOpenT<350)return;closeCtx();it[1]();});ctxEl.appendChild(b);});
  ctxEl.style.visibility='hidden';ctxEl.style.display='flex';
  const w=ctxEl.offsetWidth,h=ctxEl.offsetHeight,vw=document.documentElement.clientWidth,vh=document.documentElement.clientHeight;
  let x=cx-w/2,y=cy-h-28;if(y<8)y=cy+28; // sopra il dito, o sotto se manca spazio
  x=Math.max(8,Math.min(vw-w-8,x));y=Math.max(8,Math.min(vh-h-8,y));
  ctxEl.style.left=x+'px';ctxEl.style.top=y+'px';ctxEl.style.visibility='';ctxOpenT=performance.now();
 }catch(e){/* nessun errore verso l'utente se il browser non supporta qualcosa */}
}

export function fvSave(){VPS.forEach(vp=>{vp.fv[S.fam]={...vp.view};});}

/* ---------- zoom rettangolare (modalità) ---------- */
export function setZoomMode(on,auto){
 RT.zoomMode=!!on;const b=$('zoomarea');b.classList.toggle('on',RT.zoomMode);b.setAttribute('aria-pressed',RT.zoomMode?'true':'false');VPS.forEach(v=>v.cv.classList.toggle('zsel',RT.zoomMode));
 if(RT.zoomMode){if(!auto){setPick(false);if(RT.profileMode)setProfileMode(false);setStatus('Zoom area: trascina un rettangolo (Esc annulla). Pan con tasto destro o pressione lunga.');}}
 else{VPS.forEach(v=>{if(v.sel)v.endSel(false);});if(!auto)setStatus('');}
}

// 1.10.5 — modalità Profilo
export function setProfileMode(on){
 on=!!on;
 const F=FAM[S.fam];
 if(on&&!(F&&F.caps&&F.caps.profile)){setStatus('Profilo non disponibile per questa famiglia');return;}
 RT.profileMode=on;
 const b=$('profile');if(b){b.classList.toggle('on',on);b.setAttribute('aria-pressed',on?'true':'false');}
 if(on){
  if(RT.zoomMode)setZoomMode(false,true);
  setPick(false);
  setStatus('Profilo: trascina A→B. Esc esce (segmento resta). Spazio+trascina / tasto centrale / due dita = pan.');
 }else{
  VPS.forEach(v=>{if(v.profDraw){v.profDraw=null;v.drawProfile();}});
  if(!RT.zoomMode)setStatus('');
 }
 VPS.forEach(v=>v.syncProfCursor());
}

export function clearActiveProfile(){
 const vp=RT.AV;if(!vp)return;
 if(vp.profile||vp.profDraw){vp.clearProfile();setStatus('Profilo cancellato');}
}

export function centerOnProfile(vp){
 vp=vp||RT.AV;if(!vp||!vp.profile){setStatus('Nessun segmento profilo nella vista attiva');return;}
 const p=vp.profile,ax=+p.ax,ay=+p.ay,bx=+p.bx,by=+p.by;
 const PA=profPt(p,'a'),PB=profPt(p,'b'),mid=ptLerp(PA,PB,0.5),dd=ptDelta(PB,PA); // 1.16.0: punto medio e differenze accurati anche con hp
 const mx=mid.x,my=mid.y;
 const dx=Math.abs(dd[0]),dy=Math.abs(dd[1]);
 const W=vp.cv.width||1,H=vp.cv.height||1,aspect=W/H;
 let span=Math.max(dy,dx/aspect)*1.35;
 if(!(span>0)||!isFinite(span))span=(FAM[S.fam].view.span||3)*0.15;
 const m=Math.max(1,Math.abs(mx),Math.abs(my)),minSpan=deepFamNow()?DEEP_MIN_SPAN:H*4e-16*m*8*1.001;
 if(span<minSpan){span=minSpan;if(deepFamNow())showMsg(deepLimitMsg('zoom'),6000);}
 pushHist();
 vp.view=viewFromPt(mid,span,vp.view.rot||0);
 render([vp]);
}

/* Istruzioni eseguite all'avvio (in origine a livello superiore dello script); app.js le richiama nell'ordine originale. */
export function wire_view_layout(){

window.addEventListener('resize',()=>scheduleReflow());

window.addEventListener('resize',scheduleEnv);

window.addEventListener('orientationchange',()=>{scheduleEnv();scheduleReflow();});

['fullscreenchange','webkitfullscreenchange'].forEach(ev=>document.addEventListener(ev,()=>scheduleReflow()));

window.addEventListener('keydown',e=>{if(e.key==='Escape'&&VPS.some(v=>v.sel)){endSel(false);e.preventDefault();}});

window.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&RT.profileMode){setProfileMode(false);e.preventDefault();}
});

window.addEventListener('keydown',e=>{if(e.code==='Space'&&!/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)){RT.spaceDown=true;if(RT.profileMode)e.preventDefault();}});

window.addEventListener('keyup',e=>{if(e.code==='Space')RT.spaceDown=false;});

window.addEventListener('blur',()=>{RT.spaceDown=false;});
}
