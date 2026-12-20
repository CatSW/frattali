import {buildCDF, buildLUT} from '../color/color.js';
import {$, S, hist, paramDefOf} from '../core/core.js';
import {FAM} from '../data/families.js';
import {PALS, STYLES} from '../data/palettes.js';
import {render} from '../engine/pool.js';
import {HP_BIG, hpNum, hpStr} from '../lib/bigfix.js';
import {viewFromStr, viewStr} from '../lib/viewmath.js';
import {ctxEl, fvSave, setProfileMode} from '../view/layout.js';
import {legendSync} from '../view/legend.js';
import {syncGridUI} from '../view/overlays.js';
import {VPS, famNoteSync, fitGeo, fitIFS, fitStrange, recolor} from '../view/views.js';
import {RT} from '../core/core.js';

/* ---------- UI ---------- */
export function setStatus(t){$('status').textContent=t;}

/* ---------- Info (1.8.5): pulsante «i» + didascalia a scomparsa ---------- */
// makeInfo(id, html, opts): helper riutilizzabile (legenda 1.9.5, guida 1.13.5).
//  html      contenuto HTML della didascalia; undefined = si tiene quello già presente in opts.el
//  opts.el   elemento esistente da riusare come didascalia (resta al suo posto, con id e testo; il pulsante gli viene messo davanti)
//  opts.mount  senza opts.el: contenitore in cui creare pulsante + didascalia
//  opts.open   stato iniziale (default chiusa); opts.label  nome accessibile del pulsante
//  opts.title  (1.13.5) intestazione di fisarmonica: il pulsante mostra letter + title + sub e prende il nome accessibile dal testo visibile
//  opts.noEsc  (1.13.5) il pannello non si chiude con Esc (la guida è lettura, non una didascalia)
// Ritorna {btn,panel,isOpen,open,close,toggle,setHtml} oppure null se il browser non lo consente (la didascalia resta visibile).
const INFOS=[];

export function makeInfo(id,html,o){
 o=o||{};
 try{
  const pan=o.el||document.createElement('div');
  if(!pan.id)pan.id='info-'+id+'-pan';
  pan.classList.add('ipan');
  if(html!=null)pan.innerHTML=html;
  const btn=document.createElement('button');
  btn.type='button';btn.className='ibtn';btn.id='info-'+id;
  if(o.title){
   btn.classList.add('gbtn');
   const gl=document.createElement('span'),gt=document.createElement('span'),gb=document.createElement('b'),gs=document.createElement('span');
   gl.className='gl';gl.textContent=o.letter||'';gt.className='gt';gb.textContent=o.title;gs.textContent=o.sub||'';
   gt.appendChild(gb);if(o.sub)gt.appendChild(gs);btn.appendChild(gl);btn.appendChild(gt);
  }else{
   const ii=document.createElement('span');ii.className='ii';ii.setAttribute('aria-hidden','true');ii.textContent='i';btn.appendChild(ii);
   const lab=o.label||'Informazioni';btn.title=lab;btn.setAttribute('aria-label',lab);
  }
  btn.setAttribute('aria-controls',pan.id);
  const preview=!!o.preview&&!o.title;
  let row=null;
  if(preview){
   row=document.createElement('div');row.className='irow iprev';row.id='info-'+id+'-row';
   if(o.el&&o.el.parentNode){o.el.parentNode.insertBefore(row,pan);row.appendChild(btn);row.appendChild(pan);}
   else if(o.mount){row.appendChild(btn);row.appendChild(pan);o.mount.appendChild(row);}
   else return null;
  }else{
   if(o.el&&o.el.parentNode)o.el.parentNode.insertBefore(btn,pan);
   else if(o.mount){o.mount.appendChild(btn);o.mount.appendChild(pan);}
   else return null;
  }
  const api={btn:btn,panel:pan,row:row,
   isOpen(){return btn.getAttribute('aria-expanded')==='true';},
   set(v){v=!!v;btn.setAttribute('aria-expanded',v?'true':'false');
    if(preview){pan.hidden=false;row.classList.toggle('open',v);pan.classList.toggle('iprev-open',v);pan.classList.toggle('iprev-closed',!v);}
    else{pan.hidden=!v;}
    return api;},
   open(){return api.set(true);},close(){return api.set(false);},toggle(){return api.set(!api.isOpen());},
   setHtml(h){pan.innerHTML=h;return api;}};
  btn.addEventListener('click',()=>api.toggle());
  if(preview){
   pan.addEventListener('click',e=>{
    if(e.target&&e.target.closest&&e.target.closest('a,button,input,select'))return;
    const sel=window.getSelection&&window.getSelection().toString();
    if(sel)return;
    api.toggle();
   });
  }
  api.set(!!o.open);
  if(!o.noEsc)INFOS.push(api);
  return api;
 }catch(e){return null;}
}

export function fmt(v,d=6){return (+v).toFixed(d).replace('.',',');}

// snapshot globale: famiglia, parametri, soglie Newton e {views[], layout} (+ vista attiva)
export function pushHist(){hist.push({fam:S.fam,views:VPS.map(v=>{const s=v.view.hp?viewStr(v.view):null;return {id:v.id,cx:v.view.cx,cy:v.view.cy,span:v.view.span,rot:0,hx:s?s[0]:undefined,hy:s?s[1]:undefined};}),layout:RT.LAYOUT,act:RT.AV?RT.AV.id:0,P:{...S.P[S.fam]},nw:{...(S.nw||{})},jc:S.jc?{...S.jc}:null});if(hist.length>60)hist.shift();}

function ctlRow(parent,o){
 const row=document.createElement('label');row.className='ctl';
 row.innerHTML='<span class="cl"></span><input type="range"><input type="number" step="any">';
 row.querySelector('.cl').textContent=o.label;
 const r=row.querySelectorAll('input')[0],nb=row.querySelectorAll('input')[1];
 const lg=!!o.log,toR=v=>lg?Math.round(1000*Math.log(v/o.min)/Math.log(o.max/o.min)):v,fromR=x=>lg?o.min*Math.pow(o.max/o.min,x/1000):+x;
 if(lg){r.min=0;r.max=1000;r.step=1;}else{r.min=o.min;r.max=o.max;r.step=o.step;}
 const dec=o.dec!=null?o.dec:4;
 const show=v=>{r.value=toR(v);nb.value=lg?(+v).toPrecision(3):(+v).toFixed(dec).replace(/\.?0+$/,'')||'0';};
 show(o.get());
 r.addEventListener('input',()=>{let v=fromR(r.value);if(o.int)v=Math.round(v);o.set(v);nb.value=lg?(+v).toPrecision(3):(+v).toFixed(dec).replace(/\.?0+$/,'')||'0';o.live&&o.live();});
 r.addEventListener('change',()=>o.done&&o.done());
 nb.addEventListener('change',()=>{let v=parseFloat(nb.value.replace(',','.'));if(isNaN(v))return;if(o.int)v=Math.round(v);o.set(v);show(v);o.live&&o.live();o.done&&o.done();});
 row._show=()=>show(o.get());
 parent.appendChild(row);return row;
}

function selRow(parent,label,opts,get,set){
 const row=document.createElement('div');row.className='sel';row.innerHTML='<span class="cl"></span><select></select>';row.querySelector('.cl').textContent=label;
 const s=row.querySelector('select');opts.forEach((t,i)=>{const o=document.createElement('option');o.value=i;o.textContent=t;s.appendChild(o);});s.value=get();
 s.addEventListener('change',()=>set(+s.value));parent.appendChild(row);return row;
}

let paramRows=[];

export function buildParams(){
 const box=$('params');box.innerHTML='';paramRows=[];const P=S.P[S.fam];
 const needsA = S.fam==='newton' && (P.poly===11 || P.poly===12);
 const henon = S.fam==='strange' && (P.var|0)===2;
 for(const k of FAM[S.fam].params){
  if((k==='a0'||k==='a1') && !needsA) continue;
  if(henon && (k==='c'||k==='d')) continue; // Hénon non usa c,d
  if(k==='ang' && (P.fig|0)!==2) continue; // 1.14.8: l'angolo serve solo all'albero pitagorico
  const d=paramDefOf(k); // 1.17.0: d = potenza o parametro attrattori secondo la famiglia
  if(!d)continue;
  if(d.options){
   const onPoly = k==='poly' ? (v=>{pushHist();P[k]=v;buildParams();render();})
    : k==='var' ? (v=>{pushHist();P[k]=v;buildParams();fitStrange();render();})
    : (v=>{pushHist();P[k]=v;if(k==='ifs'){fitIFS();famNoteSync();}else if(k==='fig'){buildParams();fitGeo();}render();});
   selRow(box,d.label,d.options,()=>P[k],onPoly);continue;
  }
  let label=d.label;
  const jl=S.fam==='julia'||S.fam==='ship'||S.fam==='magnet';if(jl&&k==='cr')label='Re c';if(jl&&k==='ci')label='Im c';
  if(S.fam==='phoenix'&&k==='cr')label='Re p';if(S.fam==='phoenix'&&k==='ci')label='Im p';
  paramRows.push(ctlRow(box,{label,min:d.min,max:d.max,step:d.step,int:d.step===1,dec:d.step===1?0:4,get:()=>P[k],set:v=>{P[k]=v;},live:()=>{if(d.step!==1||k==='niter')scheduleRender(90);},done:()=>render()}));
 }
 const ib=$('iterbox');ib.innerHTML='';
 if(S.fam!=='ifs'&&S.fam!=='strange'&&S.fam!=='bif'&&S.fam!=='geo'){ctlRow(ib,{label:'Iterazioni base',min:20,max:20000,log:true,int:true,get:()=>S.iterBase[S.fam],set:v=>{S.iterBase[S.fam]=Math.round(v);},done:()=>render()});}
 $('autobox').style.display=(S.fam==='ifs'||S.fam==='strange'||S.fam==='bif'||FAM[S.fam].noauto)?'none':'';
 applyCaps();
 famNoteSync();
 syncGridUI();
 const ps=$('preset');ps.innerHTML='<option value="-1">— scegli un preset —</option>';
 FAM[S.fam].presets.forEach((p,i)=>{const o=document.createElement('option');o.value=i;o.textContent=p.name;ps.appendChild(o);});
 showPresetDesc('');
}

/* 1.9.0 - visibilità dei controlli per famiglia: mostra/nasconde (display) gli elementi con data-cap="cap1 cap2" in base a FAM[S.fam].caps */
function capOK(cap,F){const c=F&&F.caps;if(!c)return true;if(cap==='grid')return c.grid!=='none';return c[cap]!==false;}

export function applyCaps(){
 try{
  const F=FAM[S.fam];if(!F)return;
  document.querySelectorAll('[data-cap]').forEach(el=>{
   const ok=el.getAttribute('data-cap').split(/\s+/).filter(Boolean).every(k=>capOK(k,F));
   el.style.display=ok?'':'none';
  });
  legendSync();
 }catch(e){/* nessun errore verso l'utente */}
}

function scheduleRender(ms){clearTimeout(RT.renderPending);RT.renderPending=setTimeout(render,ms);}

export function setFam(f,keepView){
 VPS.forEach(v=>v.clearMarker());setPick(false); // 1.14.7: cambio famiglia/stato = niente attesa residua del punto
 if(!keepView)fvSave(); // ogni vista ricorda la propria vista per famiglia
 S.fam=f;$('fam').value=f;
 if(!keepView){VPS.forEach(vp=>{vp.view={...(vp.fv[f]||FAM[f].view),rot:0};});S.nw={};}
 // 1.10.5: fuori dalle famiglie con profile, chiudi modalità e rimuovi segmenti
 const ok=FAM[f]&&FAM[f].caps&&FAM[f].caps.profile;
 if(!ok){if(RT.profileMode)setProfileMode(false);VPS.forEach(v=>{if(v.profile)v.clearProfile();});}
 buildParams();
 if(f==='ifs')fitIFS();
 if(f==='strange')fitStrange();
 if(f==='geo'&&!keepView)VPS.forEach(vp=>{if(!vp.fv.geo)fitGeo(vp);}); // 1.14.8: vista iniziale adattata solo se non ricordata
 // bif: nessuna fit speciale, vista già in FAM
}

function applyStyle(k){
 const st=STYLES[k];if(!st)return;
 Object.assign(S,{pal:st.pal,mode:st.mode,inmode:st.inmode,dens:st.dens,light:st.light,relief:st.relief,shin:st.shin,irid:st.irid,off:0});
 $('style').value=k;syncColorUI();buildLUT();
}

export function showPresetDesc(t){const e=$('presetdesc');if(!e)return;e.textContent=t||'';e.style.display=t?'':'none';}

export function applyPreset(i){
 const p=FAM[S.fam].presets[i];if(!p)return;pushHist();S.nw={};S.jc=null;
 if(p.src){S.src=p.src;S.alpha=p.alpha!=null?p.alpha:1;S.stripeS=p.stripeS||5;S.levels=p.levels===2?2:0;} // 1.10.0: solo i preset di fase toccano la fonte colore
 if(p.p)Object.assign(S.P[S.fam],p.p);
 if(S.fam==='ifs'){buildParams();fitIFS();}
 else if(S.fam==='strange'){buildParams();const pv=p.view;if(pv)VPS.forEach(vp=>{vp.view={cx:pv.cx,cy:pv.cy,span:pv.span,rot:0};});else fitStrange();}
 else if(S.fam==='geo'){buildParams();const pv=p.view;if(pv)VPS.forEach(vp=>{vp.view={cx:pv.cx,cy:pv.cy,span:pv.span,rot:0};});else fitGeo();}
 else {const pv=p.view||FAM[S.fam].view;VPS.forEach(vp=>{vp.view=viewFromStr(pv.cx,pv.cy,pv.span,pv.hx,pv.hy,0);});buildParams();} // il preset vale per tutte le viste
 $('preset').value=i;
 if(p.style)applyStyle(p.style);
 try{syncSrcUI();}catch(e){}
 showPresetDesc(p.desc||'');
 render();
}

// 1.14.7 - «Julia dal marker»: S.pick = in attesa del punto (clic o tocco sulla vista); il pulsante è #pick (stesso ID di «Tocca per scegliere c»)
export function setPick(on){
 on=!!on&&S.fam==='mandel';S.pick=on;
 const b=$('pick');
 if(b){b.classList.toggle('on',on);b.setAttribute('aria-pressed',on?'true':'false');b.textContent=on?'Scegli il punto sulla vista…':'Julia dal marker';}
}

export function juliaFrom(x,y,hp){
 pushHist();setPick(false);const d=S.P.mandel.d;
 if(HP_BIG&&hp&&hp.x!=null&&hp.y!=null&&hp.K>0){ // 1.16.5: marker di una vista profonda: c con tutte le cifre del marker (stringhe decimali in S.jc), cr/ci = double più vicini
  const cr=hpNum(hp.x,hp.K),ci=hpNum(hp.y,hp.K);Object.assign(S.P.julia,{cr,ci,d});
  S.jc=(d|0)===2?{re:hpStr(hp.x,hp.K),im:hpStr(hp.y,hp.K),dr:cr,di:ci}:null;x=cr;y=ci;
 } else {Object.assign(S.P.julia,{cr:+x.toFixed(10),ci:+y.toFixed(10),d});S.jc=null;}
 VPS.forEach(vp=>{delete vp.fv.julia;});setFam('julia');render();
 setStatus('Julia con c = '+fmt(x,6)+(y<0?' − ':' + ')+fmt(Math.abs(y),6)+'i');
}

export let colRows=[],lightRows=[];

export function syncColorUI(){
 $('pal').value=S.pal;$('mode').value=S.mode;$('inmode').value=S.inmode;$('incol').value=S.incol;
 colRows.concat(lightRows).forEach(r=>r._show());
 $('custom').style.display=S.pal==='custom'?'flex':'none';
 try{syncSrcUI();}catch(e){}
}

export function buildColorUI(){
 const fs=$('fam');for(const f in FAM){const o=document.createElement('option');o.value=f;o.textContent=FAM[f].name;fs.appendChild(o);}
 fs.addEventListener('change',()=>{pushHist();setFam(fs.value);const p=FAM[S.fam].presets.findIndex(x=>x.style);render();});
 $('preset').addEventListener('change',e=>{const i=+e.target.value;if(i>=0)applyPreset(i);});
 const ss=$('style');ss.innerHTML='<option value="">— personalizzato —</option>';for(const k in STYLES){const o=document.createElement('option');o.value=k;o.textContent=STYLES[k].name;ss.appendChild(o);}
 ss.addEventListener('change',()=>{if(ss.value){applyStyle(ss.value);recolor();}});
 const ps=$('pal');for(const k in PALS){const o=document.createElement('option');o.value=k;o.textContent=PALS[k].name;ps.appendChild(o);}
 ps.addEventListener('change',()=>{S.pal=ps.value;$('style').value='';syncColorUI();buildLUT();recolor();});
 const cu=$('custom');
 PALS.custom.c.forEach((c,i)=>{const inp=document.createElement('input');inp.type='color';inp.value=c;inp.addEventListener('input',()=>{PALS.custom.c[i]=inp.value;if(S.pal==='custom'){buildLUT();recolor();}});cu.appendChild(inp);});
 const rb=document.createElement('button');rb.className='tbtn';rb.textContent='Casuale';rb.addEventListener('click',()=>{
  const a=[0.5,0.5,0.5],b=[0.5,0.5,0.5],c=[1,1,1].map(()=>0.6+Math.random()*0.8),d=[Math.random(),Math.random(),Math.random()];
  const inps=cu.querySelectorAll('input');
  for(let i=0;i<5;i++){const t=i/5;const rgb=[0,1,2].map(k=>Math.max(0,Math.min(255,Math.round(255*(a[k]+b[k]*Math.cos(2*Math.PI*(c[k]*t+d[k])))))));const hx='#'+rgb.map(v=>v.toString(16).padStart(2,'0')).join('');PALS.custom.c[i]=hx;inps[i].value=hx;}
  S.pal='custom';$('style').value='';syncColorUI();buildLUT();recolor();});
 cu.appendChild(rb);
 $('mode').addEventListener('change',e=>{S.mode=e.target.value;$('style').value='';if(S.mode==='equal'){VPS.forEach(v=>{v.cur.pre&&buildCDF(v.cur.pre);v.cur.full&&buildCDF(v.cur.full);});}recolor();});
 $('inmode').addEventListener('change',e=>{S.inmode=e.target.value;$('style').value='';recolor();});
 $('incol').addEventListener('input',e=>{S.incol=e.target.value;recolor();});
 const cc=$('colctl'),lc=$('lightctl');let rq=0;const rc=()=>{if(rq)return;rq=requestAnimationFrame(()=>{rq=0;recolor();});};
 const mkc=(par,arr,label,key,min,max,o={})=>arr.push(ctlRow(par,{label,min,max,step:o.step||0.01,log:o.log,dec:o.dec!=null?o.dec:2,get:()=>S[key],set:v=>{S[key]=v;},live:rc}));
 mkc(cc,colRows,'Densità','dens',0.1,10,{log:true});
 mkc(cc,colRows,'Fase','off',0,1,{step:0.005,dec:3});
 mkc(cc,colRows,'Spessore','glow',0.2,5,{log:true});
 mkc(lc,lightRows,'Intensità','light',0,1);
 mkc(lc,lightRows,'Direzione °','az',0,360,{step:1,dec:0});
 mkc(lc,lightRows,'Altezza °','el',10,85,{step:1,dec:0});
 mkc(lc,lightRows,'Rilievo','relief',0.5,30,{log:true});
 mkc(lc,lightRows,'Lucentezza','shin',2,200,{log:true});
 mkc(lc,lightRows,'Cangiante','irid',0,0.6);
 // 1.10.0: fonte colore (sotto-controlli mostrati secondo la fonte attiva da syncSrcUI)
 const sc=$('srcctl');
 if(sc){
  const rowLev=selRow(sc,'Livelli',['Continuo','2 (binario)'],()=>S.levels===2?1:0,v=>{S.levels=v===1?2:0;recolor();});
  const rowS=ctlRow(sc,{label:'Frequenza s',min:1,max:32,step:1,int:true,dec:0,get:()=>S.stripeS,set:v=>{S.stripeS=Math.max(1,Math.min(32,Math.round(v)));},done:()=>render()});
  const rowA=ctlRow(sc,{label:'Peso α',min:0,max:1,step:0.01,dec:2,get:()=>S.alpha,set:v=>{S.alpha=Math.max(0,Math.min(1,+v));},live:rc});
  const note=document.createElement('p');note.className='srcnote';sc.appendChild(note);
  SRCUI={rowLev,rowS,rowA,note};
  $('src').addEventListener('change',e=>{const v=e.target.value;S.src=(v==='final'||v==='stripe'||v==='mean')?v:'iter';syncSrcUI();render();});
  syncSrcUI();
 }
}

let SRCUI=null;

const SRC_NOTE={final:'Colore dall\'angolo di zₙ alla fuga: mostra i raggi esterni. Livelli 2: solo il segno di Im zₙ.',stripe:'Media di 0,5 + 0,5·sin(s·θ) lungo l\'orbita: s intero, così la funzione è continua sul taglio θ = ±π.',mean:'Sperimentale: media circolare degli angoli dell\'orbita. Può mostrare discontinuità e rumore; nessuna interpolazione.'};

function syncSrcUI(){
 const u=SRCUI;if(!u)return;
 const on=S.src!=='iter';
 $('src').value=S.src;
 u.rowLev.style.display=S.src==='final'?'':'none';u.rowLev.querySelector('select').value=S.levels===2?'1':'0';
 u.rowS.style.display=S.src==='stripe'?'':'none';u.rowS._show();
 u.rowA.style.display=on?'':'none';u.rowA._show();
 u.note.style.display=on?'':'none';u.note.textContent=SRC_NOTE[S.src]||'';
}

/* Istruzioni eseguite all'avvio (in origine a livello superiore dello script); app.js le richiama nell'ordine originale. */
export function wire_ui_params(){

// Esc chiude le didascalie aperte. Gli altri gestori di Esc (zoom area, menu contestuale, pannello JSON) hanno la precedenza sul primo Esc.
window.addEventListener('keydown',e=>{
 if(e.key!=='Escape'||e.defaultPrevented||(e.target&&e.target.tagName==='SELECT'))return;
 if(!INFOS.some(i=>i.isOpen()))return;
 if(VPS.some(v=>v.sel))return;
 if(ctxEl&&ctxEl.style.display!=='none')return;
 const sp=$('sharepanel');if(sp&&sp.style.display!=='none')return;
 const mp=$('morepanel');if(mp&&!mp.hidden)return;
 INFOS.forEach(i=>i.close());
},true);
}