import {$, paramDefOf} from '../core/core.js';
import {HP_BIG, hpK, hpParse} from '../lib/bigfix.js';
import {applyState, copyText, getState, showMsg} from '../state/state-io.js';
import {Trip} from './trip.js';
import {pushHist} from '../ui/params.js';
import {scheduleFrames} from '../view/overlays.js';
import {vpById} from '../view/views.js';
import {RT} from '../core/core.js';

/* ===== VIAGGI 2.0.0 · integrazione: player, pannello «Viaggio» ===== */
export var TRIPQ={on:false,k:1},TRIP_HOOK=null,SFLB=false;

/* Istruzioni eseguite all'avvio (in origine a livello superiore dello script); app.js le richiama nell'ordine originale. */
export function wire_trip_trip_ui(){
 // var: Viewport.dims/begin/setSt li leggono (se ancora non dichiarati valgono undefined e sono ignorati)
(function(){
 const OPTS={paramKind:(fam,k)=>{const d=paramDefOf(k,fam);if(d&&d.options)return 'disc';if(d&&d.step===1)return 'int';return 'num';}};
 const R={trip:null,t:0,playing:false,raf:0,aT:0,aN:0,pending:false,sentAt:0,ema:0,scrubbing:false,scrubHist:false,sel:-1,undo:[],redo:[],pv:null,prev:false,vc:Trip.normVC(null),sf:true,lbVp:null,lbRO:null};
 const el=id=>$(id);
 const fT=x=>(Math.round(x*10)/10).toFixed(1).replace('.',',');
 const T=()=>R.trip?Trip.duration(R.trip):0;
 const pilotVp=()=>(R.trip&&vpById(Trip.pilotId(R.trip)))||RT.AV;
 const stateAt=t=>fromSF(Trip.travelToState(R.trip,t,OPTS)); // span delle tappe (Safe Frame) -> span del canvas
 function ui(){
  const tt=T(),n=R.trip?R.trip.tappe.length:0,sc=el('trscrub');
  el('trtime').textContent=fT(R.t)+' / '+fT(tt)+' s';
  if(!R.scrubbing)sc.value=tt>0?Math.round(1000*Math.min(1,R.t/tt)):0;
  sc.disabled=!(tt>0);
  el('trplay').textContent=R.playing?'⏸ Pausa':'▶ Riproduci';
  el('trplay').disabled=!(tt>0);el('trstop').disabled=!n;el('trclear').disabled=!n;el('trundo').disabled=!R.undo.length;el('trredo').disabled=!R.redo.length;
  let s;
  if(!n)s='Nessuna tappa: sposta la vista e premi «Aggiungi tappa da qui».';
  else{
   const w=Trip.where(R.trip,R.t),nm=R.trip.tappe[w.i].nome;
   s=n+(n===1?' tappa':' tappe')+' · '+fT(tt)+' s'+(n===1?' · ne servono almeno due per riprodurre':' · '+(w.fase==='tratta'?'verso «'+nm+'» ('+(w.i+1)+'/'+n+')':'sosta a «'+nm+'» ('+(w.i+1)+'/'+n+')'));
  }
  el('trinfo').textContent=s;
 }
 function showAt(t){applyState._rendered=false;applyState(stateAt(t),{silent:true,fast:true});return applyState._rendered;}
 function full(){if(R.trip)applyState(stateAt(R.t),{silent:true});} // qualita' piena + interfaccia risincronizzata
 function tick(now){
  if(!R.playing)return;
  const Tt=T(),tt=Math.min(Tt,R.aT+(now-R.aN)/1000);
  R.t=tt;
  if(tt>=Tt){pause();return;}
  if(!R.pending||now-R.sentAt>1500){R.pending=showAt(tt);R.sentAt=now;} // un solo calcolo in volo: salto di fotogrammi, il tempo scorre in tempo reale
  ui();
  R.raf=requestAnimationFrame(tick);
 }
 TRIP_HOOK=function(vp){
  if(!R.playing||!R.pending||vp!==pilotVp())return;
  R.pending=false;
  const ms=performance.now()-R.sentAt;
  R.ema=R.ema?0.6*R.ema+0.4*ms:ms;
  if(R.ema>180){TRIPQ.k=Math.max(0.2,TRIPQ.k*0.8);R.ema=0;} // non regge: abbassa la risoluzione
  else if(R.ema<70&&TRIPQ.k<1){TRIPQ.k=Math.min(1,TRIPQ.k*1.15);R.ema=0;}
 };
 function play(){
  if(R.playing||T()<=0)return;
  {const w0=Trip.where(R.trip,R.t);if(R.t>=T()-1e-6||(w0.i===R.trip.tappe.length-1&&w0.fase!=='tratta'))R.t=0;} // da fermo sull'ultima tappa: riparte dall'inizio
  if(R.t<=1e-6)pushHist(); // una sola voce: «Indietro» riporta allo stato precedente la riproduzione
  R.playing=true;R.pending=false;R.ema=0;TRIPQ.on=true;TRIPQ.k=0.6;
  R.aT=R.t;R.aN=performance.now();
  lb(true);
  R.raf=requestAnimationFrame(tick);ui();
 }
 function pause(){
  if(!R.playing)return;
  cancelAnimationFrame(R.raf);R.playing=false;R.pending=false;TRIPQ.on=false;TRIPQ.k=1;
  lb(false);
  full();ui();
 }
 function stop(){
  cancelAnimationFrame(R.raf);R.playing=false;R.pending=false;TRIPQ.on=false;TRIPQ.k=1;
  lb(false);
  R.t=0;if(R.trip&&R.trip.tappe.length)full();ui();
 }
 function showTab(w){
  const v=w==='viaggio';
  el('pnstato').style.display=v?'none':'';el('pnviaggio').style.display=v?'':'none';
  [['tabstato',!v],['tabviaggio',v]].forEach(([id,on])=>{const b=el(id);b.classList.toggle('on',on);b.setAttribute('aria-selected',on?'true':'false');});
  if(v){refresh();}else{pause();scheduleFrames();} // senza viaggio il testo incollato non viene cancellato
 }
 function loadTrip(trip){
  if(R.playing){cancelAnimationFrame(R.raf);R.playing=false;TRIPQ.on=false;TRIPQ.k=1;lb(false);}
  R.trip=trip;R.t=0;R.pending=false;
  el('trtxt').value=Trip.toJSON(trip,true);
  applyState(trip.tappe.length?stateAt(0):fromSF(JSON.parse(JSON.stringify(trip.base)))); // non silenzioso: «Indietro» torna allo stato precedente
  R.sel=-1;R.pv=null;refresh();
  showMsg('Viaggio «'+trip.nome+'» caricato: '+trip.tappe.length+(trip.tappe.length===1?' tappa, ':' tappe, ')+fT(Trip.duration(trip))+' s');
 }
 el('tabstato').addEventListener('click',()=>showTab('stato'));
 el('tabviaggio').addEventListener('click',()=>showTab('viaggio'));
 el('trclose').addEventListener('click',()=>{pause();el('closeshare').click();});
 el('trplay').addEventListener('click',()=>{if(R.playing)pause();else play();});
 el('trstop').addEventListener('click',stop);
 /* 2.0.5: «Aggiungi tappa da qui» e l'editor sono definiti più sotto */
 el('trclear').addEventListener('click',()=>{
  if(!R.trip)return;
  if(!window.confirm('Svuotare il viaggio? Le tappe andranno perse (resta lo stato corrente).'))return;
  mutate(()=>{stop();if(R.trip)R.vc=Trip.normVC(R.trip.videoConfig);R.trip=null;R.t=0;R.sel=-1;});el('trtxt').value='';refresh();
 });
 el('trapply').addEventListener('click',()=>{
  const r=Trip.fromJSON(el('trtxt').value);
  if(!r.ok){showMsg(r.error,6000);return;}
  mutate(()=>loadTrip(r.trip));
 });
 el('trcopyjson').addEventListener('click',()=>{
  if(!R.trip){showMsg('Nessun viaggio da copiare');return;}
  const j=Trip.toJSON(R.trip,true);el('trtxt').value=j;
  copyText(j).then(ok=>showMsg(ok?'JSON del viaggio copiato':'Copia fallita: seleziona e copia manualmente'));
 });
 el('trcopylink').addEventListener('click',async()=>{
  if(!R.trip||!R.trip.tappe.length){showMsg('Nessun viaggio da condividere');return;}
  const z=await Trip.encode(R.trip),link=location.href.split(/[?#]/)[0]+'?t='+z;
  const ok=await copyText(link);
  showMsg(ok?'Link viaggio copiato ('+link.length+' caratteri'+(z.startsWith('j.')?', non compresso':'')+')':'Copia fallita');
 });
 const sc=el('trscrub');
 sc.addEventListener('input',()=>{
  if(!R.trip)return;
  R.scrubbing=true;
  const tt=T()*(+sc.value)/1000;R.t=tt;
  if(R.playing){R.aT=tt;R.aN=performance.now();}
  else{
   if(!R.scrubHist){pushHist();R.scrubHist=true;}
   TRIPQ.on=true;TRIPQ.k=0.5;showAt(tt);
  }
  ui();
 });
 sc.addEventListener('change',()=>{
  R.scrubbing=false;R.scrubHist=false;
  if(!R.playing){TRIPQ.on=false;TRIPQ.k=1;full();}
  ui();
 });
 /* ---- 2.0.5 · editor delle tappe ---- */
 const esc=x=>String(x).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
 const snap=()=>JSON.stringify({trip:R.trip,sel:R.sel});
 const curState=()=>{const c=getState();delete c.profile;return toSF(c);}; // span del canvas -> span del Safe Frame
 function mutate(fn){const b=snap();fn();if(snap()!==b){R.undo.push(b);if(R.undo.length>30)R.undo.shift();R.redo.length=0;R.pv=null;}}
 function refresh(keep){
  const n=R.trip?R.trip.tappe.length:0;if(R.sel>=n)R.sel=n-1;
  if(R.trip)el('trtxt').value=Trip.toJSON(R.trip,true);
  if(!keep)renderList();
  renderTL();ui();syncRegia();scheduleFrames();
 }
 function commitSel(i,jmp){R.sel=i;if(R.trip&&i>=0){R.t=Trip.arrival(R.trip,i);if(jmp)full();}else R.t=Math.min(R.t,T());refresh();}
 function select(i){if(!R.trip||i<0||i>=R.trip.tappe.length)return;pause();commitSel(i,true);}
 function moveTo(i,j){if(!R.trip||j<0||j>=R.trip.tappe.length||i===j)return;mutate(()=>{Trip.moveTappa(R.trip,i,j);R.sel=j;});commitSel(R.sel,false);}
 function restore(st){pause();const o=JSON.parse(st);R.trip=o.trip;R.pv=null;if(!R.trip)el('trtxt').value='';commitSel(Math.min(o.sel,R.trip?R.trip.tappe.length-1:-1),true);}
 const numF=(f,lab,v,dis)=>'<label>'+lab+'<input type="number" data-f="'+f+'" min="0" max="600" step="0.1" value="'+(Math.round(v*100)/100)+'"'+(dis?' disabled title="Non conta nella prima tappa"':'')+'></label>';
 const selF=(f,lab,opts,v,dis)=>'<label>'+lab+'<select data-f="'+f+'"'+(dis?' disabled title="Non conta nella prima tappa"':'')+'>'+opts.map(o=>'<option value="'+o+'"'+(o===v?' selected':'')+'>'+o+'</option>').join('')+'</select></label>';
 function renderList(){
  const L=el('trlist'),tr=R.trip,n=tr?tr.tappe.length:0;
  L.innerHTML=n?tr.tappe.map((t,i)=>{
   const on=i===R.sel,f0=i===0;
   let h='<div class="trrow'+(on?' on':'')+'" role="listitem" data-i="'+i+'"><div class="trhead"><span class="trh" data-act="drag" title="Trascina per riordinare" aria-hidden="true">⠿</span>'
    +'<button type="button" class="trn" data-act="sel" aria-label="Seleziona la tappa '+(i+1)+'">'+(i+1)+'</button>'
    +'<input class="trname" data-f="nome" value="'+esc(t.nome)+'" maxlength="80" aria-label="Nome della tappa '+(i+1)+'">'
    +'<button type="button" class="tbtn trmv" data-act="up" aria-label="Sposta su"'+(f0?' disabled':'')+'>▲</button>'
    +'<button type="button" class="tbtn trmv" data-act="down" aria-label="Sposta giù"'+(i===n-1?' disabled':'')+'>▼</button></div>';
   if(on)h+='<div class="trdet">'+numF('durata','Durata (s)',t.durata,f0)+numF('pausa','Pausa (s)',t.pausa,false)
    +selF('easing','Easing',Object.keys(Trip.EASINGS),t.easing,f0)+selF('rotta','Rotta',Trip.ROTTE,t.rotta,f0)
    +'<div class="trbtns"><button type="button" class="tbtn" data-act="upd" title="Sostituisce lo stato di questa tappa con quello corrente">Aggiorna da qui</button>'
    +'<button type="button" class="tbtn" data-act="dup">Duplica</button><button type="button" class="tbtn" data-act="del">Elimina</button></div></div>';
   return h+'</div>';
  }).join(''):'';
 }
 function renderTL(){
  const tl=el('trtl'),n=R.trip?R.trip.tappe.length:0,tt=T();
  tl.innerHTML=n?R.trip.tappe.map((t,i)=>{const p=tt>0?Trip.arrival(R.trip,i)/tt:(n>1?i/(n-1):0);
   return '<button type="button" class="trmk'+(i===R.sel?' on':'')+'" style="left:'+(Math.min(1,p)*100)+'%" data-i="'+i+'" aria-label="Tappa '+(i+1)+': '+esc(t.nome)+'">'+(i+1)+'</button>';}).join(''):'';
 }
 function pvData(){
  if(!R.prev||!R.trip||!R.trip.tappe.length)return null;
  if(R.pv)return R.pv;
  const n=R.trip.tappe.length,per=Math.max(6,Math.min(32,Math.floor(2400/Math.max(1,n-1)))),ps=Trip.pathSamples(R.trip,per);
  const K=HP_BIG?hpK(ps.minSpan):0;
  const mk=c=>{const p={x:+c[0],y:+c[1]};if(HP_BIG){const hx=hpParse(c[0],K),hy=hpParse(c[1],K);if(hx!==null&&hy!==null)p.hp={x:hx,y:hy,K};}return p;};
  R.pv={legs:ps.legs.map(l=>l.map(mk)),marks:ps.centers.map(mk)};
  return R.pv;
 }
 el('traddtappa').addEventListener('click',()=>{
  pause();const cur=curState();
  mutate(()=>{
   if(!R.trip){R.trip=Trip.create(cur,'Viaggio');R.trip.videoConfig=Trip.normVC(R.vc);}
   const n=R.trip.tappe.length,idx=(R.sel>=0&&R.sel<n)?R.sel+1:n;
   Trip.insertTappa(R.trip,idx,cur);R.sel=idx;
  });
  commitSel(R.sel,false);
  showMsg('Tappa '+(R.sel+1)+' aggiunta · durata totale '+fT(T())+' s');
 });
 el('trundo').addEventListener('click',()=>{if(!R.undo.length)return;const st=R.undo.pop();R.redo.push(snap());restore(st);});
 el('trredo').addEventListener('click',()=>{if(!R.redo.length)return;const st=R.redo.pop();R.undo.push(snap());restore(st);});
 el('trpreview').addEventListener('click',()=>{R.prev=!R.prev;const b=el('trpreview');b.classList.toggle('on',R.prev);b.setAttribute('aria-pressed',R.prev?'true':'false');scheduleFrames();});
 el('trtl').addEventListener('click',e=>{const b=e.target.closest('.trmk');if(b)select(+b.dataset.i);});
 const list=el('trlist');
 list.addEventListener('click',e=>{
  if(!R.trip)return;
  const row=e.target.closest('.trrow');if(!row)return;
  const i=+row.dataset.i,b=e.target.closest('[data-act]'),a=b&&b.dataset.act;
  if(!a){if(!e.target.closest('input,select,label')&&i!==R.sel)select(i);return;}
  if(b.disabled)return;
  if(a==='sel')select(i);
  else if(a==='up')moveTo(i,i-1);
  else if(a==='down')moveTo(i,i+1);
  else if(a==='dup'){mutate(()=>{Trip.duplicateTappa(R.trip,i);R.sel=i+1;});commitSel(R.sel,false);showMsg('Tappa duplicata');}
  else if(a==='del'){mutate(()=>{Trip.removeTappa(R.trip,i);R.sel=Math.min(i,R.trip.tappe.length-1);});commitSel(R.sel,true);showMsg('Tappa eliminata (Annulla la ripristina)');}
  else if(a==='upd'){pause();mutate(()=>Trip.updateTappa(R.trip,i,curState()));commitSel(i,false);showMsg('Tappa '+(i+1)+' aggiornata dallo stato corrente');}
 });
 list.addEventListener('change',e=>{ // niente rirenderizzazione della lista: un click subito dopo il blur andrebbe perso
  const f=e.target.dataset.f,row=e.target.closest('.trrow');if(!f||!row||!R.trip)return;
  const i=+row.dataset.i;
  mutate(()=>Trip.setField(R.trip,i,f,e.target.value));
  e.target.value=R.trip.tappe[i][f];
  if(R.sel>=0)R.t=Trip.arrival(R.trip,R.sel);else R.t=Math.min(R.t,T());
  refresh(true);
 });
 list.addEventListener('pointerdown',e=>{ // riordino a trascinamento dalla maniglia (mouse e touch)
  const h=e.target.closest('.trh');if(!h||!R.trip)return;
  e.preventDefault();
  const rows=[...list.children],i=+h.closest('.trrow').dataset.i;let to=i;
  rows[i].classList.add('drag');
  try{h.setPointerCapture(e.pointerId);}catch(_){}
  const mv=ev=>{
   to=rows.length-1;
   for(let k=0;k<rows.length;k++){const r=rows[k].getBoundingClientRect();if(ev.clientY<r.top+r.height/2){to=k;break;}}
   rows.forEach((r,k)=>{r.classList.toggle('dropu',k===to&&to<i);r.classList.toggle('dropd',k===to&&to>i);});
  };
  const end=ev=>{
   h.removeEventListener('pointermove',mv);h.removeEventListener('pointerup',end);h.removeEventListener('pointercancel',end);
   rows.forEach(r=>r.classList.remove('drag','dropu','dropd'));
   if(ev.type==='pointerup'&&to!==i)moveTo(i,to);
  };
  h.addEventListener('pointermove',mv);h.addEventListener('pointerup',end);h.addEventListener('pointercancel',end);
 });
/* ---- 2.1.0 · regia: form factor, Safe Frame, letterbox ----
   span = altezza (unita' del piano) dell'area inquadrata (screenToWorld: s = span/H). Nelle tappe e' misurata sul Safe Frame:
   span_tappa = span_canvas * h_SF / h_canvas. Il centro coincide col centro del canvas e del Safe Frame. */
 const gcd=(a,b)=>{while(b){const t=a%b;a=b;b=t;}return a;};
 const clone0=o=>JSON.parse(JSON.stringify(o));
 const aspLabel=vc=>vc.aspect==='custom'?(Math.round(vc.customRatio[0]*100)/100)+':'+(Math.round(vc.customRatio[1]*100)/100):vc.aspect;
 function vcNow(){return R.trip?R.trip.videoConfig:R.vc;}
 function sfGeom(vp){ // rettangolo del Safe Frame (px CSS, nello spazio del contenitore) e k = h_SF / h_canvas
  vp=vp||pilotVp();if(!vp||!vp.el||!vp.cv)return null;
  const st=vp.el.getBoundingClientRect(),cr=vp.cv.getBoundingClientRect(),W=st.width,H=st.height;
  if(!(W>=8&&H>=8))return null;
  const a=Trip.aspectOf(vcNow());let w,h;if(W/H>a){h=H;w=H*a;}else{w=W;h=W/a;}
  const k=cr.height>=8?Math.min(1,h/cr.height):1;
  return {W,H,a,x:(W-w)/2,y:(H-h)/2,w,h,k};
 }
 function pidOf(st){if(R.trip)return Trip.pilotId(R.trip);const a=st&&st.active;return Number.isInteger(+a)&&+a>=0?+a:0;}
 function scaleView(st,f){
  if(!st||!(f>0)||!isFinite(f)||f===1)return st;
  const vs=st.views||[],pid=pidOf(st),v=vs.find(w=>+w.id===pid)||vs[0];
  if(v&&+v.span>0)v.span=+v.span*f;
  return st;
 }
 function toSF(st){const g=sfGeom();return g?scaleView(st,g.k):st;}
 function fromSF(st){const g=sfGeom();return g&&g.k>0?scaleView(st,1/g.k):st;}
 // letterbox: in riproduzione il canvas della vista pilota si riduce al Safe Frame (si calcolano solo i suoi pixel; fuori e' nero)
 function lbVars(){
  const vp=R.lbVp,g=vp&&sfGeom(vp);if(!g)return;
  const sty=vp.el.style;sty.setProperty('--sfx',g.x+'px');sty.setProperty('--sfy',g.y+'px');sty.setProperty('--sfw',g.w+'px');sty.setProperty('--sfh',g.h+'px');
 }
 function lbOff(){
  if(R.lbRO){try{R.lbRO.disconnect();}catch(_){}R.lbRO=null;}
  const vp=R.lbVp;R.lbVp=null;SFLB=false;
  if(vp&&vp.el){vp.el.classList.remove('sfl');['--sfx','--sfy','--sfw','--sfh'].forEach(p=>vp.el.style.removeProperty(p));}
 }
 function lb(on){
  lbOff();
  if(on){
   const vp=pilotVp();
   if(vp&&vp.el){
    R.lbVp=vp;lbVars();vp.el.classList.add('sfl');SFLB=true;
    if(typeof ResizeObserver!=='undefined'){try{R.lbRO=new ResizeObserver(()=>lbVars());R.lbRO.observe(vp.el);}catch(_){R.lbRO=null;}}
   }
  }
  scheduleFrames();
 }
 function safe(M){ // usato dall'overlay: Safe Frame visibile solo in modalità progetto (scheda Viaggio aperta, non in riproduzione)
  if(!R.sf||SFLB||M!==pilotVp()||!el('pnviaggio').offsetParent)return null;
  const vc=vcNow();return {a:Trip.aspectOf(vc),label:aspLabel(vc)};
 }
 function sfInfo(){ // diagnostica: rettangolo del mondo inquadrato dal Safe Frame (deve coincidere su finestre di forma diversa)
  const vp=pilotVp(),g=sfGeom(vp);if(!vp||!g)return null;
  const h=+vp.view.span*g.k;
  return {aspect:aspLabel(vcNow()),stage:[g.W,g.H],frame:{x:g.x,y:g.y,w:g.w,h:g.h},k:g.k,letterbox:!!SFLB,world:{cx:vp.view.cx,cy:vp.view.cy,w:h*g.a,h:h}};
 }
 const aspOpts=Trip.ASPECTS.map(a=>'<option value="'+a+'">'+(a==='custom'?'Personalizzato':a)+'</option>').join('');
 el('rgaspect').innerHTML=aspOpts;el('fkaspect').innerHTML=aspOpts;
 function syncRegia(){
  const vc=vcNow(),n=R.trip?R.trip.tappe.length:0,d=Trip.resDims(vc);
  el('rgaspect').value=vc.aspect;
  el('rgcustom').style.display=vc.aspect==='custom'?'':'none';
  el('rgcw').value=vc.customRatio[0];el('rgch').value=vc.customRatio[1];
  el('rgfps').value=String(vc.fps);
  const rs=el('rgres');
  rs.innerHTML=Object.keys(Trip.RES).concat(vc.resolution.preset==='custom'?['custom']:[]).map(k=>'<option value="'+k+'">'+(k==='custom'?'Da JSON':k)+'</option>').join('');
  rs.value=vc.resolution.preset;
  el('rgdims').textContent='Formato '+aspLabel(vc)+' · '+d[0]+'×'+d[1]+' px · '+vc.fps+' fps'+(R.trip?'':' · per il prossimo viaggio');
  const b=el('rgsf');b.classList.toggle('on',R.sf);b.setAttribute('aria-pressed',R.sf?'true':'false');
  el('rgfork').disabled=!n;
 }
 function setVC(fn){ // modifica il videoConfig (con Annulla se c'e' un viaggio); se una tappa e' selezionata la vista si riallinea al nuovo Safe Frame
  pause();
  const apply=()=>{const vc=clone0(vcNow());fn(vc);const nv=Trip.normVC(vc);if(R.trip)R.trip.videoConfig=nv;else R.vc=nv;};
  if(R.trip)mutate(apply);else apply();
  refresh(true);
  if(R.trip&&R.trip.tappe.length&&R.sel>=0)full();
 }
 const ratioOk=(w,h)=>w>0&&h>0&&w/h>=0.1&&w/h<=10;
 el('rgaspect').addEventListener('change',e=>{const v=e.target.value;setVC(vc=>{vc.aspect=v;});});
 const rgCustom=()=>{
  const w=+el('rgcw').value,h=+el('rgch').value;
  if(!ratioOk(w,h)){showMsg('Rapporto non valido: servono due numeri positivi, tra 1:10 e 10:1',5000);syncRegia();return;}
  setVC(vc=>{vc.aspect='custom';vc.customRatio=[w,h];});
 };
 el('rgcw').addEventListener('change',rgCustom);el('rgch').addEventListener('change',rgCustom);
 el('rgfps').addEventListener('change',e=>{const v=+e.target.value;setVC(vc=>{vc.fps=v;});});
 el('rgres').addEventListener('change',e=>{const v=e.target.value;if(v==='custom')return;setVC(vc=>{vc.resolution={preset:v,w:0,h:0};});});
 el('rglock').addEventListener('click',()=>{
  const vp=RT.AV||pilotVp(),r=vp&&vp.el.getBoundingClientRect();
  if(!r||!(r.width>=8&&r.height>=8)){showMsg('Nessuna vista attiva da agganciare');return;}
  let w=Math.round(r.width),h=Math.round(r.height);const g=gcd(w,h);w/=g;h/=g;
  if(!ratioOk(w,h)){showMsg('La vista attiva ha un rapporto fuori dai limiti (da 1:10 a 10:1)',5000);return;}
  const key=w+':'+h;
  setVC(vc=>{if(key!=='custom'&&Trip.ASPECTS.includes(key))vc.aspect=key;else{vc.aspect='custom';vc.customRatio=[w,h];}});
  showMsg('Aspect ratio agganciato alla vista attiva: '+key);
 });
 el('rgsf').addEventListener('click',()=>{R.sf=!R.sf;syncRegia();scheduleFrames();});
 const fkSync=()=>{el('fkcustom').style.display=el('fkaspect').value==='custom'?'':'none';};
 el('fkaspect').addEventListener('change',fkSync);
 el('rgfork').addEventListener('click',()=>{
  if(!R.trip||!R.trip.tappe.length)return;
  el('fkaspect').value=Trip.aspectOf(R.trip.videoConfig)>=1?'9:16':'16:9';el('fkcw').value=1;el('fkch').value=1;fkSync();
  el('rgdlg').style.display='';
 });
 el('fkcancel').addEventListener('click',()=>{el('rgdlg').style.display='none';});
 el('fkok').addEventListener('click',()=>{
  if(!R.trip||!R.trip.tappe.length)return;
  const nv=clone0(R.trip.videoConfig),asp=el('fkaspect').value;
  nv.aspect=asp;
  if(asp==='custom'){const w=+el('fkcw').value,h=+el('fkch').value;if(!ratioOk(w,h)){showMsg('Rapporto non valido: servono due numeri positivi, tra 1:10 e 10:1',5000);return;}nv.customRatio=[w,h];}
  const nvn=Trip.normVC(nv);
  if(Math.abs(Trip.aspectOf(R.trip.videoConfig)-Trip.aspectOf(nvn))<1e-9){showMsg('Stesso aspect ratio: nessun ancoraggio da applicare (frame rate e risoluzione si cambiano coi selettori)',6000);return;}
  const rule=(document.querySelector('input[name="fkrule"]:checked')||{}).value||'contieni';
  pause();
  const orig=Trip.toJSON(R.trip,true),wantCopy=el('fkcopy').checked;
  let fct=1;
  mutate(()=>{fct=Trip.refit(R.trip,nvn,rule).factor;R.trip.nome=(R.trip.nome.replace(/ · [\d.,]+:[\d.,]+$/,'')+' · '+aspLabel(R.trip.videoConfig)).slice(0,80);});
  el('rgdlg').style.display='none';
  commitSel(R.sel>=0?R.sel:0,true);
  const msg='Viaggio adattato a '+aspLabel(R.trip.videoConfig)+' ('+(rule==='contieni'?'contieni':'mantieni '+rule)+', span ×'+(Math.round(fct*1000)/1000).toString().replace('.',',')+'): rivedi le tappe nel nuovo Safe Frame. «Annulla» ripristina l\'originale.';
  if(wantCopy)copyText(orig).then(ok=>showMsg(msg+(ok?' JSON originale copiato.':'')),()=>showMsg(msg));else showMsg(msg);
 });
 window.addEventListener('resize',()=>scheduleFrames());
 window.TRIPAPI={pause(){pause();scheduleFrames();},showTab,safe,sfInfo,preview(){const d=pvData();return d?{legs:d.legs,marks:d.marks,sel:R.sel}:null;},
  async loadLink(code){
   const r=await Trip.decode(code);
   if(!r.ok){showMsg(r.error,6000);return false;}
   loadTrip(r.trip);
   if(window.__openShare)window.__openShare();
   showTab('viaggio');
   return true;
  },
  get trip(){return R.trip;}};
 refresh();
})();
}
