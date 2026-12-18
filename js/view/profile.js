import {LUT, LUTN, hex} from '../color/color.js';
import {$, S} from '../core/core.js';
import {FAM} from '../data/families.js';
import {curIter, evalPlane, fmtG} from '../engine/pool.js';
import {profPt, ptCoord, ptDelta, ptLerp} from '../lib/viewmath.js';
import {copyText, showMsg} from '../state/state-io.js';
import {fmt, setStatus} from '../ui/params.js';
import {VPS} from './views.js';
import {RT} from '../core/core.js';

/* ---------- 1.11.0 — grafici del profilo sezionale ---------- */
export const PROF={
 open:false,qty:'mu',samples:null,trans:[],vp:null,
 raf:0,token:0,throttleT:0,hoverT:null,
 cv0:null,cv1:null,ro:null
};

function profPanelEl(){return $('profpanel');}

export function setProfPanelOpen(on){
 on=!!on;PROF.open=on;
 const el=profPanelEl();if(el)el.classList.toggle('open',on);
 const b=$('profgraf');if(b){b.classList.toggle('on',on);b.setAttribute('aria-pressed',on?'true':'false');}
 if(on){try{profChartsResize();profChartsSchedule(false);}catch(e){}}
 else{PROF.hoverT=null;if(PROF.vp){PROF.vp.profHoverT=null;try{PROF.vp.drawProfile();}catch(e){}}}
}

function toggleProfPanel(){
 const F=FAM[S.fam];
 if(!(F&&F.caps&&F.caps.profile)){setStatus('Grafici profilo non disponibili per questa famiglia');return;}
 const has=VPS.some(v=>v.profile);
 if(!PROF.open&&!has){setStatus('Traccia prima un segmento con «Profilo»');return;}
 setProfPanelOpen(!PROF.open);
}

function activeProfileVp(){
 if(RT.AV&&RT.AV.profile)return RT.AV;
 for(const v of VPS)if(v.profile)return v;
 return null;
}

export function profChartsOnChange(vp,throttled){
 if(vp&&vp.profile)PROF.vp=vp;
 else PROF.vp=activeProfileVp();
 if(PROF.vp&&PROF.vp.profile&&!PROF.open){
  // apri automaticamente al primo segmento utile
  setProfPanelOpen(true);
 }
 if(!PROF.vp||!PROF.vp.profile){
  PROF.samples=null;PROF.trans=[];
  VPS.forEach(v=>{v.profTrans=null;v.profHoverT=null;});
  const m=$('pmeta');if(m)m.textContent='Nessun segmento profilo';
  try{profChartsDrawEmpty();}catch(e){}
  if(PROF.open)setProfPanelOpen(false);
  return;
 }
 if(throttled){
  clearTimeout(PROF.throttleT);
  PROF.throttleT=setTimeout(()=>profChartsSchedule(true),30);
 }else profChartsSchedule(false);
}

function profChartsSchedule(quick){
 if(!PROF.open)return;
 const tok=++PROF.token;
 if(PROF.raf)cancelAnimationFrame(PROF.raf);
 PROF.raf=requestAnimationFrame(()=>{PROF.raf=0;if(tok!==PROF.token)return;profChartsSample(tok,quick);});
}

function profChartsSample(tok,quick){
 const vp=PROF.vp||activeProfileVp();
 if(!vp||!vp.profile)return;
 const p=vp.profile,ax=+p.ax,ay=+p.ay,bx=+p.bx,by=+p.by;
 if(![ax,ay,bx,by].every(isFinite))return;
 const PA=profPt(p,'a'),PB=profPt(p,'b'),ctx={A:PA,B:PB,vp}; // 1.16.0: punti con hp
 const el=$('pchart0');
 let Wpx=320;try{Wpx=Math.max(64,Math.round((el&&el.clientWidth)||320));}catch(e){}
 const N=Math.min(1024,Math.max(32,Wpx));
 const maxIt=curIter(vp.view);
 const key=S.fam,P=S.P[key],nw=S.nw;
 const samples=new Array(N);
 const block=quick?Math.max(16,Math.floor(N/8)):Math.max(24,Math.floor(N/6));
 let i=0;
 function step(){
  if(tok!==PROF.token)return;
  const end=Math.min(N,i+block);
  for(;i<end;i++){
   const t=i/(N-1||1);
   const pt=ptLerp(PA,PB,t),x=pt.x,y=pt.y;
   let r=null;
   try{r=evalPlane(key,P,x,y,maxIt,nw,vp.deepEval(pt));}catch(e){r=null;}
   samples[i]={t,x,y,r,pt};
  }
  if(i<N){requestAnimationFrame(step);return;}
  if(tok!==PROF.token)return;
  PROF.samples=samples;
  PROF.trans=profFindTransitions(samples,key,P,maxIt,nw,ax,ay,bx,by,ctx);
  vp.profTrans=PROF.trans.slice();
  try{vp.drawProfile();}catch(e){}
  profChartsDraw();
  const dl=ptDelta(PB,PA),len=Math.hypot(dl[0],dl[1]);
  const m=$('pmeta');
  if(m)m.textContent=N+' campioni · |z_B−z_A| = '+(len<1e-4?fmtG(len):fmt(len,6))+' · transizioni '+PROF.trans.length+(quick?' · (trascinamento)':'');
 }
 step();
}

function isInsideKind(k){return k===1;}

function isOutsideKind(k){return k===0||(k>=2&&k<253);}

function profFindTransitions(samples,key,P,maxIt,nw,ax,ay,bx,by,ctx){
 const out=[];
 for(let i=1;i<samples.length;i++){
  const a=samples[i-1],b=samples[i];
  if(!a.r||!b.r)continue;
  const ka=a.r.kind,kb=b.r.kind;
  const ain=isInsideKind(ka),bin=isInsideKind(kb);
  const aout=isOutsideKind(ka),bout=isOutsideKind(kb);
  if(ain===bin)continue;
  if(!(ain||bin)||!(aout||bout||ain||bin))continue;
  // bisezione ~12 passi
  let lo=a.t,hi=b.t,lox=a.x,loy=a.y,hix=b.x,hiy=b.y,lok=ka;
  for(let s=0;s<12;s++){
   const mt=(lo+hi)/2,mp=ctx?ptLerp(ctx.A,ctx.B,mt):{x:ax+(bx-ax)*mt,y:ay+(by-ay)*mt},mx=mp.x,my=mp.y;
   let r=null;try{r=evalPlane(key,P,mx,my,maxIt,nw,ctx?ctx.vp.deepEval(mp):null);}catch(e){}
   if(!r)break;
   const kin=isInsideKind(r.kind);
   if(kin===(isInsideKind(lok))){lo=mt;lox=mx;loy=my;lok=r.kind;}
   else{hi=mt;hix=mx;hiy=my;}
  }
  const t=(lo+hi)/2;
  const intoIn=isOutsideKind(ka)&&isInsideKind(kb);
  out.push({t,label:intoIn?'ingresso nella regione che non diverge':'uscita',intoIn});
 }
 return out;
}

function sampleQty(s){
 const r=s.r;if(!r)return {v:NaN,inside:true};
 const k=r.kind;
 const inside=isInsideKind(k)||k===253||k===254;
 if(PROF.qty==='mu'){
  if(isOutsideKind(k)||(k>=2&&k<253))return {v:r.mu,inside:false};
  return {v:NaN,inside:true};
 }
 if(PROF.qty==='logmod'){
  const m=r.mod;if(!(m>0)||!isFinite(m))return {v:NaN,inside};
  return {v:Math.log10(m),inside:false};
 }
 if(PROF.qty==='de'){
  const d=r.de;if(!(d>=0)||!isFinite(d))return {v:NaN,inside};
  return {v:d,inside:false};
 }
 // potenziale: log|z|/d^n  (solo esterni)
 if(!(r.mod>0)||!isFinite(r.mod)||!isOutsideKind(k))return {v:NaN,inside:true};
 const dd=(S.fam==='ship'||S.fam==='tricorn'||S.fam==='phoenix'||S.fam==='magnet')?2:(S.P[S.fam].d||2);
 const n=Math.max(1,r.n||1);
 const pot=Math.log(Math.max(r.mod,1e-300))/Math.pow(dd,n);
 return {v:pot,inside:false};
}

function colorForSample(s){
 // stessa rampa di base di colorize (senza luce): t = off + dens·0.12·√μ  per esterni; interno = incol o trappola
 const r=s.r,off=+S.off||0,dens=+S.dens||1;
 if(!r)return [0.15,0.15,0.15];
 const k=r.kind;
 if(isInsideKind(k)){
  if(S.inmode==='flat'){const c=hex(S.incol);return c;}
  const sv=S.inmode==='tp'?0.2:0.15;
  const t=off+0.5+dens*sv;return lutRGB(t);
 }
 if(k===254)return [220/255,30/255,30/255];
 if(k===253)return [220/255,40/255,200/255];
 if(k>=2){
  const nroots=8;const t=off+((k-2)%nroots)/nroots+dens*0.03*(r.mu||0);return lutRGB(t);
 }
 const sm=0.12*Math.sqrt(Math.max(0,r.mu||0));
 const t=off+dens*sm;return lutRGB(t);
}

function lutRGB(t){
 let li=((t%1)+1)%1*LUTN|0;if(li>=LUTN)li=LUTN-1;
 return [LUT[li*3],LUT[li*3+1],LUT[li*3+2]];
}

function profChartsDrawEmpty(){
 for(const id of ['pcv0','pcv1']){
  const cv=$(id);if(!cv)continue;const ctx=cv.getContext('2d');if(!ctx)continue;
  ctx.fillStyle='#0a0a0a';ctx.fillRect(0,0,cv.width,cv.height);
 }
 const l0=$('plab0');if(l0)l0.textContent='';
}

function profChartsResize(){
 const dpr=Math.min(window.devicePixelRatio||1,2);
 for(const [cid,pid] of [['pcv0','pchart0'],['pcv1','pchart1']]){
  const cv=$(cid),box=$(pid);if(!cv||!box)continue;
  const r=box.getBoundingClientRect();
  const W=Math.max(32,Math.round(r.width*dpr)),H=Math.max(24,Math.round(r.height*dpr));
  if(cv.width!==W||cv.height!==H){cv.width=W;cv.height=H;}
 }
 PROF.cv0=$('pcv0');PROF.cv1=$('pcv1');
}

export function profChartsDraw(){
 if(!PROF.open)return;
 profChartsResize();
 const samples=PROF.samples;if(!samples||!samples.length){profChartsDrawEmpty();return;}
 const cv0=PROF.cv0||$('pcv0'),cv1=PROF.cv1||$('pcv1');
 if(!cv0||!cv1)return;
 const ctx0=cv0.getContext('2d'),ctx1=cv1.getContext('2d');
 const W0=cv0.width,H0=cv0.height,W1=cv1.width,H1=cv1.height;
 const padL=44,padR=10,padT=16,padB=22;
 // --- top chart values ---
 const vals=samples.map(sampleQty);
 let vmin=Infinity,vmax=-Infinity;
 for(const q of vals){if(isFinite(q.v)&&!q.inside){if(q.v<vmin)vmin=q.v;if(q.v>vmax)vmax=q.v;}}
 if(!(vmax>vmin)){vmin=0;vmax=1;}
 const yspan=vmax-vmin||1;
 const y0=v=>padT+(H0-padT-padB)*(1-(v-vmin)/yspan);
 const x0=t=>padL+(W0-padL-padR)*t;
 ctx0.fillStyle='#0a0a0a';ctx0.fillRect(0,0,W0,H0);
 // grid
 ctx0.strokeStyle='rgba(255,255,255,.12)';ctx0.lineWidth=1;
 for(let g=0;g<=4;g++){const yy=padT+(H0-padT-padB)*g/4;ctx0.beginPath();ctx0.moveTo(padL,yy);ctx0.lineTo(W0-padR,yy);ctx0.stroke();}
 // colored polyline
 for(let i=1;i<samples.length;i++){
  const a=vals[i-1],b=vals[i];
  if(!isFinite(a.v)||!isFinite(b.v)||a.inside||b.inside)continue;
  const col=colorForSample(samples[i]);
  ctx0.strokeStyle='rgb('+(col[0]*255|0)+','+(col[1]*255|0)+','+(col[2]*255|0)+')';
  ctx0.lineWidth=2;ctx0.beginPath();
  ctx0.moveTo(x0(samples[i-1].t),y0(a.v));ctx0.lineTo(x0(samples[i].t),y0(b.v));ctx0.stroke();
 }
 // interior bands (flat tint)
 for(let i=0;i<samples.length;i++){
  if(!vals[i].inside)continue;
  const col=colorForSample(samples[i]);
  ctx0.fillStyle='rgba('+(col[0]*255|0)+','+(col[1]*255|0)+','+(col[2]*255|0)+',0.55)';
  const x=x0(samples[i].t),w=Math.max(1,(W0-padL-padR)/(samples.length-1||1));
  ctx0.fillRect(x-w/2,padT,w,H0-padT-padB);
 }
 // transitions
 for(const u of PROF.trans){
  const x=x0(u.t);
  ctx0.save();ctx0.setLineDash([5,4]);ctx0.strokeStyle='#ffd166';ctx0.lineWidth=1.5;
  ctx0.beginPath();ctx0.moveTo(x,padT);ctx0.lineTo(x,H0-padB);ctx0.stroke();ctx0.restore();
 }
 // axes labels
 ctx0.fillStyle='#aaa';ctx0.font='11px ui-monospace,Menlo,Consolas,monospace';
 ctx0.textAlign='right';ctx0.fillText(fmt(vmax,vmax>100?0:3),padL-4,padT+8);
 ctx0.fillText(fmt(vmin,vmin<-1||vmin>100?0:3),padL-4,H0-padB);
 ctx0.textAlign='left';ctx0.fillText('A',padL,H0-6);
 ctx0.textAlign='right';ctx0.fillText('B',W0-padR,H0-6);
 // hover
 if(PROF.hoverT!=null){const x=x0(PROF.hoverT);ctx0.strokeStyle='#fff';ctx0.lineWidth=1;ctx0.beginPath();ctx0.moveTo(x,padT);ctx0.lineTo(x,H0-padB);ctx0.stroke();}
 const lab0=$('plab0');
 if(lab0){
  const names={mu:'μ (iterazioni continue)',pot:'potenziale log|zₙ|/dⁿ',logmod:'log₁₀|z_N|',de:'stima di distanza DE'};
  lab0.textContent=names[PROF.qty]||PROF.qty;
 }

 // --- bottom: arg ---
 const x1=t=>padL+(W1-padL-padR)*t;
 const y1=a=>padT+(H1-padT-padB)*(1-(a+Math.PI)/(2*Math.PI));
 ctx1.fillStyle='#0a0a0a';ctx1.fillRect(0,0,W1,H1);
 ctx1.strokeStyle='rgba(255,255,255,.12)';ctx1.lineWidth=1;
 for(const a of [-Math.PI,0,Math.PI]){const yy=y1(a);ctx1.beginPath();ctx1.moveTo(padL,yy);ctx1.lineTo(W1-padR,yy);ctx1.stroke();}
 ctx1.strokeStyle='#7ec8e3';ctx1.lineWidth=1.5;
 let prev=null;
 for(let i=0;i<samples.length;i++){
  const r=samples[i].r;
  if(!r||!isFinite(r.arg)||!(r.mod>0)){prev=null;continue;}
  let a=r.arg;while(a<=-Math.PI)a+=2*Math.PI;while(a>Math.PI)a-=2*Math.PI;
  const xx=x1(samples[i].t),yy=y1(a);
  if(prev&&Math.abs(a-prev.a)<=Math.PI){
   ctx1.beginPath();ctx1.moveTo(prev.x,prev.y);ctx1.lineTo(xx,yy);ctx1.stroke();
  }
  prev={x:xx,y:yy,a:a};
 }
 for(const u of PROF.trans){
  const x=x1(u.t);
  ctx1.save();ctx1.setLineDash([5,4]);ctx1.strokeStyle='#ffd166';ctx1.lineWidth=1.5;
  ctx1.beginPath();ctx1.moveTo(x,padT);ctx1.lineTo(x,H1-padB);ctx1.stroke();ctx1.restore();
 }
 ctx1.fillStyle='#aaa';ctx1.font='11px ui-monospace,Menlo,Consolas,monospace';
 ctx1.textAlign='right';ctx1.fillText('π',padL-4,y1(Math.PI)+3);ctx1.fillText('0',padL-4,y1(0)+3);ctx1.fillText('−π',padL-4,y1(-Math.PI)+3);
 if(PROF.hoverT!=null){const x=x1(PROF.hoverT);ctx1.strokeStyle='#fff';ctx1.lineWidth=1;ctx1.beginPath();ctx1.moveTo(x,padT);ctx1.lineTo(x,H1-padB);ctx1.stroke();}
}

function profChartsHover(clientX,clientY,cv){
 if(!PROF.samples||!PROF.samples.length)return;
 const r=cv.getBoundingClientRect();
 const t=Math.max(0,Math.min(1,(clientX-r.left)/Math.max(1,r.width)));
 PROF.hoverT=t;
 const vp=PROF.vp||activeProfileVp();
 if(vp){vp.profHoverT=t;try{vp.drawProfile();}catch(e){}}
 // value readout
 const N=PROF.samples.length;const i=Math.round(t*(N-1));
 const s=PROF.samples[i];
 const q=sampleQty(s);
 const m=$('pmeta');
 if(m&&s){
  let msg='t = '+fmt(t,3)+' · Re '+fmt(s.x,5)+' · Im '+fmt(s.y,5);
  if(s.r){
   msg+=' · kind '+s.r.kind;
   if(isFinite(q.v))msg+=' · val '+fmt(q.v,4);
   if(isFinite(s.r.arg))msg+=' · arg '+fmt(s.r.arg,3);
  }
  for(const u of PROF.trans){if(Math.abs(u.t-t)<0.02){msg+=' · '+u.label;break;}}
  m.textContent=msg;
 }
 profChartsDraw();
}

function profChartsLeave(){
 PROF.hoverT=null;
 const vp=PROF.vp||activeProfileVp();
 if(vp){vp.profHoverT=null;try{vp.drawProfile();}catch(e){}}
 const m=$('pmeta');
 if(m&&PROF.samples){
  const vp2=PROF.vp,p=vp2&&vp2.profile;
  const len=p?Math.hypot(p.bx-p.ax,p.by-p.ay):0;
  m.textContent=PROF.samples.length+' campioni · |z_B−z_A| = '+fmt(len,6)+' · transizioni '+PROF.trans.length;
 }
 profChartsDraw();
}

function profCopyCSV(){
 const samples=PROF.samples;if(!samples||!samples.length){showMsg('Nessun campione da esportare');return;}
 const lines=['t,Re,Im,mu,arg,kind,n,mod,de'];
 for(const s of samples){
  const r=s.r;
  lines.push([s.t,s.pt?ptCoord(s.pt,'x'):s.x,s.pt?ptCoord(s.pt,'y'):s.y,r?r.mu:'',r?r.arg:'',r?r.kind:'',r?r.n:'',r?r.mod:'',r?r.de:''].join(','));
 }
 const txt=lines.join('\n');
 copyText(txt).then(ok=>{if(ok)showMsg('CSV copiato ('+samples.length+' righe)');else showMsg('Copia fallita');});
}

/* Istruzioni eseguite all'avvio (in origine a livello superiore dello script); app.js le richiama nell'ordine originale. */
export function wire_view_profile(){

(function initProfCharts(){
 try{
  const panel=$('profpanel');if(!panel)return;
  $('profgraf')&&$('profgraf').addEventListener('click',toggleProfPanel);
  $('profpanelclose')&&$('profpanelclose').addEventListener('click',()=>setProfPanelOpen(false));
  $('profqty')&&$('profqty').addEventListener('change',e=>{PROF.qty=e.target.value||'mu';profChartsDraw();});
  $('profcsv')&&$('profcsv').addEventListener('click',profCopyCSV);
  for(const id of ['pcv0','pcv1']){
   const cv=$(id);if(!cv)continue;
   cv.addEventListener('pointermove',e=>{if(e.buttons===0||e.pointerType==='mouse')profChartsHover(e.clientX,e.clientY,cv);});
   cv.addEventListener('pointerdown',e=>{try{cv.setPointerCapture(e.pointerId);}catch(_){ }profChartsHover(e.clientX,e.clientY,cv);});
   cv.addEventListener('pointerup',e=>profChartsLeave());
   cv.addEventListener('pointerleave',()=>profChartsLeave());
  }
  if(typeof ResizeObserver!=='undefined'){
   try{
    PROF.ro=new ResizeObserver(()=>{if(PROF.open){profChartsResize();profChartsDraw();}});
    const b0=$('pchart0'),b1=$('pchart1');
    if(b0)PROF.ro.observe(b0);if(b1)PROF.ro.observe(b1);
   }catch(e){PROF.ro=null;}
  }
 }catch(e){/* degradazione elegante */}
})();
}
