import {$, S, hist} from '../core/core.js';
import {FAM} from '../data/families.js';
import {render} from '../engine/pool.js';
import {DEEP_MIN_SPAN} from '../lib/bigfix.js';
import {deepLimitMsg, vMove, viewStr} from '../lib/viewmath.js';
import {showMsg} from '../state/state-io.js';
import {buildParams, colRows, juliaFrom, pushHist, setPick, setStatus} from './params.js';
import {centerOnProfile, clearActiveProfile, fvSave, maxViewsNow, scheduleReflow, setLayout, setProfileMode, setViews, setZoomMode} from '../view/layout.js';
import {scheduleFrames, toggleGrid} from '../view/overlays.js';
import {VPS, deepFamNow, fitGeo, fitIFS, fitStrange, recolor} from '../view/views.js';
import {RT} from '../core/core.js';

export function resetView(vp){vp=vp||RT.AV;pushHist();if(S.fam==='ifs')fitIFS(vp);else if(S.fam==='strange')fitStrange(vp);else if(S.fam==='geo')fitGeo(vp);else vp.view={...FAM[S.fam].view,rot:0};render([vp]);}

function layoutClick(n){
 n=Math.min(n,maxViewsNow());
 if(n===RT.LAYOUT)return;
 RT.viewNote='';
 pushHist();
 const before=VPS.slice();
 setLayout(n);
 const added=VPS.filter(v=>before.indexOf(v)<0);
 if(added.length)render(added); // solo le viste nuove; le esistenti si ricalcolano nel reflow se il loro canvas cambia dimensione
 scheduleReflow(60);
}

function zoomStep(f,vp){vp=vp||RT.AV;pushHist();let ns=vp.view.span/f;if(deepFamNow()&&ns<DEEP_MIN_SPAN){ns=DEEP_MIN_SPAN;showMsg(deepLimitMsg('zoom'),6000);}vp.view=vMove(vp.view,0,0,ns);render([vp]);}

function animLoop(){if(!S.anim)return;S.off=(S.off+0.0025)%1;colRows[1]&&colRows[1]._show();recolor();requestAnimationFrame(animLoop);}

const stg=$('stage');

function toggleFS(){if(document.fullscreenElement||document.webkitFullscreenElement)(document.exitFullscreen||document.webkitExitFullscreen).call(document);else (stg.requestFullscreen||stg.webkitRequestFullscreen).call(stg);}

function togglePanel(){const f=$('app').classList.toggle('full');$('ptog').textContent=f?'Mostra pannello':'Nascondi pannello';}

/* Istruzioni eseguite all'avvio (in origine a livello superiore dello script); app.js le richiama nell'ordine originale. */
export function wire_ui_toolbar(){


$('qual').addEventListener('change',e=>{S.qual=e.target.value;render();});

$('auto').addEventListener('change',e=>{S.auto=e.target.checked;render();});

$('reset').addEventListener('click',()=>resetView(RT.AV));

$('lay1').addEventListener('click',()=>layoutClick(1));
$('lay2').addEventListener('click',()=>layoutClick(2));
$('lay4').addEventListener('click',()=>layoutClick(4));

$('back').addEventListener('click',()=>{
 const h=hist.pop();if(!h)return;
 RT.viewNote='';
 fvSave();
 const sameP=h.fam===S.fam&&JSON.stringify(h.P)===JSON.stringify(S.P[h.fam])&&JSON.stringify(h.nw||{})===JSON.stringify(S.nw||{})&&JSON.stringify(h.jc||null)===JSON.stringify(S.jc||null);
 if(h.fam!==S.fam){S.fam=h.fam;$('fam').value=h.fam;setPick(false);}
 S.P[h.fam]=h.P;S.nw=h.nw?{...h.nw}:{};S.jc=h.jc?{...h.jc}:null;
 const specs=(h.views||[]).filter(v=>v&&isFinite(+v.cx)&&isFinite(+v.cy)&&+v.span>0).map((v,k)=>({id:(v.id!=null&&isFinite(+v.id)?+v.id:k),cx:+v.cx,cy:+v.cy,span:+v.span,hx:v.hx,hy:v.hy}));
 if(!specs.length){const vs=viewStr(RT.AV.view);specs.push({id:RT.AV?RT.AV.id:0,cx:RT.AV.view.cx,cy:RT.AV.view.cy,span:RT.AV.view.span,hx:vs[0],hy:vs[1]});}
 const r=setViews(specs,h.act);
 buildParams();
 if(sameP){const list=r.added.concat(r.changed);if(list.length)render(list);scheduleReflow(60);} // stessa famiglia e parametri: solo viste nuove o con vista cambiata (+ reflow)
 else render();
});

$('zoomarea').addEventListener('click',()=>setZoomMode(!RT.zoomMode));

$('profile').addEventListener('click',()=>setProfileMode(!RT.profileMode));

$('profclear').addEventListener('click',clearActiveProfile);

$('profcenter').addEventListener('click',()=>centerOnProfile(RT.AV));

$('frames').addEventListener('click',()=>{RT.FRAMES_ON=!RT.FRAMES_ON;const b=$('frames');b.classList.toggle('on',RT.FRAMES_ON);b.setAttribute('aria-pressed',RT.FRAMES_ON?'true':'false');scheduleFrames();});

$('grid').addEventListener('click',toggleGrid);

// 1.14.7 - «Julia dal marker»: marker attivo sulla vista attiva = Julia subito; altrimenti il pulsante resta acceso in attesa del prossimo clic/tocco (di nuovo il pulsante annulla)
$('pick').addEventListener('click',()=>{
 if(S.fam!=='mandel')return;
 const m=RT.AV&&RT.AV.marker;
 if(m){juliaFrom(m.x,m.y,m.hp);return;}
 if(S.pick){setPick(false);setStatus('');return;}
 if(RT.zoomMode)setZoomMode(false); // le modalità si escludono a vicenda
 if(RT.profileMode)setProfileMode(false);
 setPick(true);
 setStatus('Julia dal marker: clic o tocco su un punto del Mandelbrot, diventa il c del Julia (il pulsante annulla)');
});

$('anim').addEventListener('click',()=>{S.anim=!S.anim;$('anim').classList.toggle('on',S.anim);if(S.anim)animLoop();});

$('save').addEventListener('click',()=>{
 const src=RT.AV.composite(); // 1.15.0: con backend GPU unisce anteprima 2D e strato WebGL2
 if(!src.toBlob)return;
 src.toBlob(b=>{if(!b)return;const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download='frattale-'+S.fam+'-'+Date.now()+'.png';document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},2000);},'image/png');
});

if(!(stg.requestFullscreen||stg.webkitRequestFullscreen))$('fs').style.display='none';

$('fs').addEventListener('click',toggleFS);

$('ptog').addEventListener('click',togglePanel);

window.addEventListener('keydown',e=>{if(/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)||e.ctrlKey||e.metaKey||e.altKey)return;const k=e.key.toLowerCase();
 if(k==='+'||k==='=')zoomStep(2);else if(k==='-')zoomStep(0.5);else if(k==='r')$('reset').click();else if(k==='b')$('back').click();else if(k==='f')toggleFS();else if(k==='p')togglePanel();else if(k==='g')toggleGrid();else if(k==='o'){const F=FAM[S.fam];if(F&&F.caps&&F.caps.profile)setProfileMode(!RT.profileMode);}});
}
