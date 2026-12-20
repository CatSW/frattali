import {buildCDF, buildLUT} from '../color/color.js';
import {$, S, paramDefOf} from '../core/core.js';
import {APP_VERSION_SHORT, GUIDE_URL} from '../core/version.js';
import {FAM, POLYS} from '../data/families.js';
import {PALS} from '../data/palettes.js';
import {render} from '../engine/pool.js';
import {DEEP_MIN_SPAN, HP_BIG, hpK, hpParse} from '../lib/bigfix.js';
import {deepFamOf, deepLimitMsg, hpWanted, profPt, ptCoord, viewStr} from '../lib/viewmath.js';
import {applyCaps, pushHist, setFam, setStatus, showPresetDesc, syncColorUI} from '../ui/params.js';
import {MAX_VIEWS, fvSave, maxViewsNow, setViews} from '../view/layout.js';
import {legendSync} from '../view/legend.js';
import {GRID_LAB, famAxes, gridAvail} from '../view/overlays.js';
import {profChartsOnChange, setProfPanelOpen} from '../view/profile.js';
import {VPS, vpById} from '../view/views.js';
import {RT} from '../core/core.js';

/* ---------- stato serializzabile + Condividi ---------- */
/* ---------- Newton: override soglie (blocco opzionale `newton`) ---------- */
const NW_DEF={divergenceRadius:1e6,convergenceTolerance:1e-6,minDerivativeThreshold:1e-14};

const NW_RANGE={divergenceRadius:[1,1e12],convergenceTolerance:[1e-12,1e-2],minDerivativeThreshold:[1e-20,1]};

const NW_KEYS=['divergenceRadius','convergenceTolerance','minDerivativeThreshold'];

function nwNum(v){return ((typeof v==='number')||(typeof v==='string'&&v.trim()!==''))&&isFinite(+v)?+v:null;}

function nwNorm(s){return String(s).toLowerCase().replace(/\s+/g,'').replace(/−/g,'-').replace(/·/g,'*').replace(/ᶻ/g,'z');}

function nwFn(v){
 if(typeof v==='number'||(typeof v==='string'&&/^\s*\d+\s*$/.test(v))){const i=Math.round(+v);return (i>=0&&i<POLYS.length)?i:-1;}
 if(typeof v!=='string')return -1;
 const t=nwNorm(v);
 for(let i=0;i<POLYS.length;i++)if(nwNorm(POLYS[i].name).replace(/\(.*\)$/,'')===t)return i;
 const AL={sin:6,cos:7,tan:8,sinh:9,cosh:10,exp:11,'exp-a':11,'e^z-a':11,'sin-az':12,'sinz-az':12,sinaz:12};
 return t in AL?AL[t]:-1;
}

function nwA(v){
 let re,im=0;
 if(Array.isArray(v)){re=v[0];im=v.length>1?v[1]:0;}
 else if(v&&typeof v==='object'){re=v.re!=null?v.re:v.a0;im=v.im!=null?v.im:(v.a1!=null?v.a1:0);}
 else re=v;
 re=nwNum(re);im=nwNum(im);
 return (re===null||im===null)?null:[clamp(re,-2,2),clamp(im,-2,2)];
}

// legge obj.newton: applica fn/a su P (copia) e restituisce le soglie diverse dal default; non solleva eccezioni
function nwParse(src,P){
 const out={};
 try{
  if(!src||typeof src!=='object'||Array.isArray(src))return out;
  if(src.fn!=null){const i=nwFn(src.fn);if(i>=0)P.poly=i;}
  if(src.a!=null){const a=nwA(src.a);if(a){P.a0=a[0];P.a1=a[1];}}
  for(const k of NW_KEYS){
   if(src[k]==null)continue;const n=nwNum(src[k]);if(n===null)continue;
   const v=clamp(n,NW_RANGE[k][0],NW_RANGE[k][1]);
   if(v!==NW_DEF[k])out[k]=v;
  }
  for(const k of ['divergenceColor','singularityColor']){
   const c=src[k];if(typeof c==='string'&&/^#[0-9a-fA-F]{6}$/.test(c)){const l=c.toLowerCase();if(l!==NW_COL[k])out[k]=l;}
  }
 }catch(e){return {};}
 return out;
}

const NW_COL={divergenceColor:'#dc1e1e',singularityColor:'#dc28c8'};

// blocco da esportare: solo soglie/colori diversi dal default (undefined se nessuno); fn e a viaggiano già in P.poly / P.a0 / P.a1
function nwExport(){
 const b={};
 const nw=S.nw||{};
 for(const k of NW_KEYS.concat(['divergenceColor','singularityColor']))if(nw[k]!==undefined)b[k]=nw[k];
 return Object.keys(b).length?b:undefined;
}

export function getState(){
 const fam=S.fam,P={...S.P[fam]},vs=VPS.map(vp=>{const s=viewStr(vp.view);return {id:vp.id,cx:s[0],cy:s[1],span:+vp.view.span,rot:0};});
 const st={v:1,fam,layout:String(VPS.length),active:RT.AV?RT.AV.id:0,views:vs,P,iterBase:S.iterBase[fam],auto:!!S.auto,qual:S.qual,
  pal:S.pal,mode:S.mode,inmode:S.inmode,incol:S.incol,dens:+S.dens,off:+S.off,glow:+S.glow,
  light:+S.light,az:+S.az,el:+S.el,relief:+S.relief,shin:+S.shin,irid:+S.irid};
 if(S.pal==='custom')st.custom=PALS.custom.c.slice();
 if(fam==='newton'){const nb=nwExport();if(nb)st.newton=nb;}
 if(fam==='julia'&&S.jc&&S.jc.dr===P.cr&&S.jc.di===P.ci)st.chp=[S.jc.re,S.jc.im]; // 1.16.5: c ad alta precisione (stringhe decimali), omesso se c e' un decimale breve
 if(S.grid&&gridAvail())st.grid=true; // omesso se falso
 // 1.10.0: campi opzionali della fonte colore, omessi se coincidono con i valori predefiniti (iter, alpha 1, stripeS 5, livelli continuo)
 if(FAM[fam].caps&&FAM[fam].caps.phase&&S.src&&S.src!=='iter'){
  st.src=S.src;
  if(+S.alpha!==1)st.alpha=Math.round(+S.alpha*1000)/1000;
  if(S.src==='stripe'&&S.stripeS!==5)st.stripeS=S.stripeS;
  if(S.src==='final'&&S.levels===2)st.levels=2;
 }
 // 1.10.5: profilo sezionale (un solo segmento, della vista in cui è stato tracciato)
 {const pv=VPS.find(v=>v.profile);if(pv&&pv.profile){
  const p=pv.profile;
  const A=profPt(p,'a'),B=profPt(p,'b');st.profile={view:pv.id,a:[ptCoord(A,'x'),ptCoord(A,'y')],b:[ptCoord(B,'x'),ptCoord(B,'y')]};
 }}
 return st;
}

function clamp(v,lo,hi){v=+v;if(!isFinite(v))return lo;return Math.min(hi,Math.max(lo,v));}

export function applyState(obj,opt){
 const silent=!!(opt&&opt.silent); // 2.0.0: riproduzione viaggio = nessuna voce di cronologia, nessun messaggio, qualita' e auto invariate
 if(!obj||typeof obj!=='object'){const m='Stato non valido';$('headmsg').textContent=m;setStatus(m);return false;}
 if(obj.v!==1){const m='Versione stato non supportata (v='+(obj.v??'?')+')';$('headmsg').textContent=m;setStatus(m);return false;}
 const fam=obj.fam; if(!fam||!FAM[fam]){const m='Famiglia sconosciuta: '+(fam||'?');$('headmsg').textContent=m;setStatus(m);return false;}
 // valida e prepara
 const vsrc=Array.isArray(obj.views)?obj.views:[];
 let nl=Math.round(+obj.layout);if(!(nl>=1&&nl<=MAX_VIEWS))nl=Math.max(1,Math.min(MAX_VIEWS,vsrc.length)); // 1..4 viste
 const specs=[],used=new Set();
 for(let k=0;k<nl;k++){
  const vs=vsrc[k]&&typeof vsrc[k]==='object'?vsrc[k]:null;
  let sp;
  if(!vs)sp=k>0?{cx:specs[0].cx,cy:specs[0].cy,span:specs[0].span,hx:specs[0].hx,hy:specs[0].hy}:{cx:0,cy:0,span:3};
  else{
   let cx=parseFloat(vs.cx),cy=parseFloat(vs.cy),span=+vs.span;
   if(!isFinite(cx))cx=0;if(!isFinite(cy))cy=0;if(!(span>0))span=FAM[fam].view.span;
   sp={cx,cy,span,hx:vs.cx,hy:vs.cy}; // hx,hy: stringhe decimali originali (alta precisione)
  }
  const idn=vs&&vs.id!=null?Number(vs.id):NaN; // id assente o non valido (stati 1.5–1.6): assegnati in ordine
  sp.id=(Number.isInteger(idn)&&idn>=0&&idn<MAX_VIEWS&&!used.has(idn))?idn:-1;
  if(sp.id>=0)used.add(sp.id);
  specs.push(sp);
 }
 specs.forEach(sp=>{if(sp.id<0){for(let i=0;i<MAX_VIEWS;i++)if(!used.has(i)){sp.id=i;used.add(i);break;}}});
 specs.sort((p,q)=>p.id-q.id);
 let cut=[];{const lim=maxViewsNow();if(specs.length>lim){cut=specs.splice(lim).map(x=>x.id+1);used.clear();specs.forEach(x=>used.add(x.id));}} // schermo stretto/landscape: si chiudono le ultime viste
 let actId=obj.active!=null?Number(obj.active):NaN;
 if(!(Number.isInteger(actId)&&used.has(actId)))actId=(RT.AV&&used.has(RT.AV.id))?RT.AV.id:specs[0].id;
 const Psrc=obj.P&&typeof obj.P==='object'?obj.P:{};
 const P={...S.P[fam]};
 for(const k of Object.keys(P)){if(k in Psrc){let v=Psrc[k];const d=paramDefOf(k,fam); // 1.17.0: d dipende dalla famiglia
  if(d&&d.options){v=Math.round(+v);if(v<0||v>=d.options.length)v=0;}
  else if(d){v=clamp(v,d.min,d.max);if(d.step===1)v=Math.round(v);}
  else v=+v; if(isFinite(v))P[k]=v;}}
 const nw=fam==='newton'?nwParse(obj.newton,P):{};
 // 1.16.5: c di Julia ad alta precisione (stringhe decimali); accettato solo se coerente con P.cr, P.ci (entro 1e-9) e se la famiglia lo usa (d = 2)
 let jcN=null;
 if(fam==='julia'&&HP_BIG&&(P.d|0)===2&&Array.isArray(obj.chp)&&obj.chp.length===2){
  const ca=String(obj.chp[0]).trim(),cb=String(obj.chp[1]).trim();
  if(hpParse(ca,40)!==null&&hpParse(cb,40)!==null&&Math.abs(parseFloat(ca.replace(',','.'))-P.cr)<=1e-9*Math.max(1,Math.abs(P.cr))&&Math.abs(parseFloat(cb.replace(',','.'))-P.ci)<=1e-9*Math.max(1,Math.abs(P.ci)))jcN={re:ca,im:cb,dr:P.cr,di:P.ci};
 }
 // 1.16.5: span oltre il limite della perturbazione -> limitato (con messaggio, dopo l'applicazione)
 let spanLim=null;
 if(deepFamOf(fam,P))specs.forEach(sp=>{if(sp.span<DEEP_MIN_SPAN){if(spanLim===null||sp.span<spanLim)spanLim=sp.span;sp.span=DEEP_MIN_SPAN;}});
 let iterBase=obj.iterBase!=null?Math.round(clamp(obj.iterBase,20,50000)):S.iterBase[fam];
 const auto=(!silent&&obj.auto!=null)?!!obj.auto:S.auto;
 const qual=(!silent&&['veloce','normale','alta','ultra'].includes(obj.qual))?obj.qual:S.qual;
 let pal=obj.pal&&PALS[obj.pal]?obj.pal:S.pal;
 const custBefore=PALS.custom.c.join(',');
 if(pal==='custom'&&Array.isArray(obj.custom)&&obj.custom.length){
  for(let i=0;i<5&&i<obj.custom.length;i++){const c=obj.custom[i];if(typeof c==='string'&&/^#[0-9a-fA-F]{6}$/.test(c))PALS.custom.c[i]=c;}
 }
 const mode=['smooth','equal','neon','stalk'].includes(obj.mode)?obj.mode:S.mode;
 const inmode=['flat','tp','tx'].includes(obj.inmode)?obj.inmode:S.inmode;
 let incol=typeof obj.incol==='string'&&/^#[0-9a-fA-F]{6}$/.test(obj.incol)?obj.incol:S.incol;
 const dens=clamp(obj.dens!=null?obj.dens:S.dens,0.1,10);
 const off=clamp(obj.off!=null?obj.off:S.off,0,1);
 const glow=clamp(obj.glow!=null?obj.glow:S.glow,0.2,5);
 const light=clamp(obj.light!=null?obj.light:S.light,0,1);
 const az=clamp(obj.az!=null?obj.az:S.az,0,360);
 const el=clamp(obj.el!=null?obj.el:S.el,10,85);
 const relief=clamp(obj.relief!=null?obj.relief:S.relief,0.5,30);
 const shin=clamp(obj.shin!=null?obj.shin:S.shin,2,200);
 const irid=clamp(obj.irid!=null?obj.irid:S.irid,0,0.6);
 const grid=obj.grid===true&&!!GRID_LAB[famAxes(fam)]; // assente = spenta
 const capPh=!!(FAM[fam].caps&&FAM[fam].caps.phase); // 1.10.0: campi assenti = valori predefiniti; ignorati se la famiglia non ha fase
 const srcN=(capPh&&(obj.src==='final'||obj.src==='stripe'||obj.src==='mean'))?obj.src:'iter';
 const alphaN=(srcN!=='iter'&&obj.alpha!=null)?clamp(obj.alpha,0,1):1;
 const stripeN=(srcN==='stripe'&&obj.stripeS!=null)?Math.round(clamp(obj.stripeS,1,32)):5;
 const levelsN=(srcN==='final'&&(obj.levels===2||obj.levels==='2'))?2:0;
 // 2.0.0: percorso veloce per i fotogrammi del viaggio (stessa famiglia, stesse viste, nessun cambio discreto): niente setFam/buildParams/UI;
 // si ricalcola solo se cambiano vista o parametri di calcolo, altrimenti si ricolora soltanto
 if(silent&&opt.fast&&fam===S.fam&&!cut.length&&spanLim===null&&specs.length===VPS.length&&specs.every(sp=>vpById(sp.id))){
  const discr=pal!==S.pal||mode!==S.mode||inmode!==S.inmode||srcN!==S.src||levelsN!==S.levels||grid!==S.grid;
  if(!discr){
   const prevR=JSON.stringify([S.P[fam],S.iterBase[fam],S.stripeS,S.jc,S.nw||{}]),newR=JSON.stringify([P,iterBase,stripeN,jcN,nw]);
   const colCh=dens!==S.dens||off!==S.off||glow!==S.glow||light!==S.light||az!==S.az||el!==S.el||relief!==S.relief||shin!==S.shin||irid!==S.irid||incol!==S.incol||alphaN!==S.alpha||PALS.custom.c.join(',')!==custBefore;
   S.P[fam]=P;S.jc=jcN;S.nw=nw;S.iterBase[fam]=iterBase;S.incol=incol;
   S.dens=dens;S.off=off;S.glow=glow;S.light=light;S.az=az;S.el=el;S.relief=relief;S.shin=shin;S.irid=irid;S.alpha=alphaN;S.stripeS=stripeN;
   const r=setViews(specs,actId);
   let done=[];
   if(prevR!==newR){render();done=VPS.slice();}
   else if(r.changed.length){render(r.changed);done=r.changed;}
   if(colCh){buildLUT();VPS.forEach(v=>{if(done.indexOf(v)<0)v.recolor();});try{legendSync();}catch(e){}}
   applyState._rendered=done.length>0;
   return true;
  }
 }
 // applica
 if(!silent)pushHist();
 fvSave();
 S.P[fam]=P; S.jc=jcN; S.nw=nw; S.iterBase[fam]=iterBase; S.auto=auto; S.qual=qual;
 S.pal=pal; S.mode=mode; S.inmode=inmode; S.incol=incol;
 S.dens=dens; S.off=off; S.glow=glow; S.light=light; S.az=az; S.el=el; S.relief=relief; S.shin=shin; S.irid=irid; S.grid=grid;
 S.src=srcN; S.alpha=alphaN; S.stripeS=stripeN; S.levels=levelsN;
 setViews(specs,actId);
 setFam(fam,true); // viste già impostate
 if(fam==='ifs')setViews(specs,actId); // non lasciare che fitIFS sovrascriva le viste serializzate
 // 1.10.5: ripristina profilo se presente e la famiglia lo supporta
 VPS.forEach(v=>{v.profile=null;});
 if(obj.profile&&typeof obj.profile==='object'&&FAM[fam].caps&&FAM[fam].caps.profile){
  try{
   const pr=obj.profile;const vid=pr.view!=null?Number(pr.view):NaN;
   const vp=vpById(vid)||RT.AV;
   let ax,ay,bx,by;
   if(Array.isArray(pr.a)&&Array.isArray(pr.b)){ax=+pr.a[0];ay=+pr.a[1];bx=+pr.b[0];by=+pr.b[1];}
   else{ax=+pr.ax;ay=+pr.ay;bx=+pr.bx;by=+pr.by;}
   if(vp&&[ax,ay,bx,by].every(isFinite)){
    const pf={ax,ay,bx,by};
    if(HP_BIG&&hpWanted(vp.view)&&Array.isArray(pr.a)&&Array.isArray(pr.b)){ // estremi in stringa decimale -> BigInt alla precisione della vista
     const K=hpK(vp.view.span),a0=hpParse(pr.a[0],K),a1=hpParse(pr.a[1],K),b0=hpParse(pr.b[0],K),b1=hpParse(pr.b[1],K);
     if(a0!==null&&a1!==null&&b0!==null&&b1!==null){pf.ahp={x:a0,y:a1,K};pf.bhp={x:b0,y:b1,K};}
    }
    vp.profile=pf;
   }
  }catch(e){}
 }
 $('fam').value=fam; $('qual').value=qual; $('auto').checked=auto;

 if(!silent){$('style').value=''; $('preset').value='-1'; showPresetDesc('');}
 // aggiorna color inputs custom
 if(pal==='custom'){const inps=$('custom').querySelectorAll('input[type=color]');PALS.custom.c.forEach((c,i)=>{if(inps[i])inps[i].value=c;});}
 syncColorUI(); buildLUT();
 applyCaps();
 if(mode==='equal'){VPS.forEach(v=>{if(v.cur.pre)buildCDF(v.cur.pre);if(v.cur.full)buildCDF(v.cur.full);});}
 render();
 VPS.forEach(v=>v.drawProfile());
 try{const pv=VPS.find(v=>v.profile);if(pv)profChartsOnChange(pv);else setProfPanelOpen(false);}catch(e){}
 if(silent){applyState._rendered=true;return true;}
 const m='Stato applicato';$('headmsg').textContent=m;
 RT.viewNote=cut.length?'schermo stretto: max '+specs.length+' viste, '+(cut.length>1?'chiuse le viste ':'chiusa la vista ')+cut.join(', '):'';
 setStatus(m+(RT.viewNote?' · '+RT.viewNote:''));
 clearTimeout(applyState._tm);applyState._tm=setTimeout(()=>{$('headmsg').textContent='';},cut.length?6000:3500);
 if(spanLim!==null)showMsg(deepLimitMsg('load',spanLim),7000);
 return true;
}

function toB64url(str){
 try{const bytes=new TextEncoder().encode(str);let bin='';for(let i=0;i<bytes.length;i++)bin+=String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');}catch(e){return null;}
}

export function fromB64url(s){
 try{s=(s||'').replace(/-/g,'+').replace(/_/g,'/');while(s.length%4)s+='=';
  const bin=atob(s);const bytes=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);}catch(e){return null;}
}

export function copyText(t){
 if(navigator.clipboard&&navigator.clipboard.writeText){
  return navigator.clipboard.writeText(t).then(()=>true).catch(()=>fallbackCopy(t));
 }
 return Promise.resolve(fallbackCopy(t));
}

function fallbackCopy(t){
 const ta=document.createElement('textarea');ta.value=t;ta.setAttribute('readonly','');ta.style.cssText='position:fixed;left:-9999px;top:0';
 document.body.appendChild(ta);ta.select();ta.setSelectionRange(0,t.length);
 let ok=false;try{ok=document.execCommand('copy');}catch(e){}
 ta.remove();
 if(!ok){const st=$('sharetxt');if(st){st.focus();st.select();}$('headmsg').textContent='Seleziona e copia manualmente (Ctrl+C)';}
 return ok;
}

export function showMsg(m,ms){ms=ms||4000;$('headmsg').textContent=m;setStatus(m);clearTimeout(showMsg._tm);showMsg._tm=setTimeout(()=>{$('headmsg').textContent='';},ms);}

function buildShareLink(){
 const j=JSON.stringify(getState());const b=toB64url(j);
 if(!b)return null;
 const base=location.href.split(/[?#]/)[0];
 return base+'?s='+b;
}

/* Istruzioni eseguite all'avvio (in origine a livello superiore dello script); app.js le richiama nell'ordine originale. */
export function wire_state_state_io(){

(function(){
 const g=$('guide');if(g){const gs=g.querySelector('span');if(gs)gs.textContent='Guida - Ver. '+APP_VERSION_SHORT;else g.textContent='Guida - Ver. '+APP_VERSION_SHORT;g.href=GUIDE_URL;g.target='_blank';g.rel='noopener noreferrer';}
 const panel=$('sharepanel'),txt=$('sharetxt');
 let open=false;
 function closeShare(){open=false;panel.style.display='none';if(window.TRIPAPI)window.TRIPAPI.pause();}
 function openShare(){open=true;panel.style.display='';txt.value=JSON.stringify(getState(),null,2);if(window.TRIPAPI)window.TRIPAPI.showTab('stato');}
 // Header «Condividi» (icona): copia solo il link
 $('share').addEventListener('click',()=>{
  const link=buildShareLink();
  if(!link){showMsg('Codifica non disponibile');return;}
  copyText(link).then(ok=>{
   if(ok)showMsg('Link copiato negli appunti');
   else showMsg('Copia fallita: seleziona e copia manualmente');
  });
 });
 window.__openShare=openShare;window.__closeShare=closeShare;
 // Pulsante in barra: apre/chiude il pannello stato
 $('sharestate').addEventListener('click',()=>{if(open)closeShare();else openShare();});
 $('closeshare').addEventListener('click',closeShare);
 window.addEventListener('keydown',e=>{if(e.key==='Escape'&&open){closeShare();e.preventDefault();}});
 $('copyjson').addEventListener('click',()=>{
  const j=JSON.stringify(getState(),null,2);txt.value=j;
  copyText(j).then(ok=>{if(ok)showMsg('JSON copiato');else showMsg('Copia fallita: testo selezionato');});
 });
 $('applyjson').addEventListener('click',()=>{
  let o;try{o=JSON.parse(txt.value);}catch(e){showMsg('JSON non valido');return;}
  applyState(o);
 });
})();
}