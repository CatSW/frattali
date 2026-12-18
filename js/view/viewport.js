import {buildCDF, colorize, newBuf} from '../color/color.js';
import {GpuColor, gpuColorReason} from '../color/gpu-color.js';
import {S} from '../core/core.js';
import {FAM} from '../data/families.js';
import {curIter, makeTileJobs, orbitFor, useWorkers, workers} from '../engine/pool.js';
import {hpDiff, hpFmt, hpK} from '../lib/bigfix.js';
import {profPt, ptFromScreen, ptLerp, ptToScreen, screenToWorld, viewHP, worldToScreen} from '../lib/viewmath.js';
import {TRIPQ, TRIP_HOOK} from '../trip/trip-ui.js';
import {fmt} from '../ui/params.js';
import {resetView} from '../ui/toolbar.js';
import {closeView, scheduleReflow, setActive} from './layout.js';
import {famAxes, scheduleFrames} from './overlays.js';
import {inputMethods} from './viewport-input.js';
import {VPS, deepFamKey, deepFamNow, deepFor, geoHudText, ifsMaps, juliaCHP, refreshStatus} from './views.js';
import {RT} from '../core/core.js';

/* ---------- Viewport ---------- */
// 4 colori fissi (Okabe-Ito, testo nero: contrasto >= 6:1 sul badge; bordo visibile su sfondo nero del canvas), assegnati per id
export const VCOL=[{c:'#E69F00',t:'#000'},{c:'#56B4E9',t:'#000'},{c:'#009E73',t:'#000'},{c:'#CC79A7',t:'#000'}];

RT.zoomMode=false;

RT.profileMode=false;

RT.spaceDown=false;
 // 1.10.5: Spazio+trascinamento = pan in modalità Profilo
export class Viewport{
 constructor(id,el,view){
  this.id=id;this.el=el;
  this.cv=el.querySelector('canvas');this.ctx=this.cv.getContext('2d');
  this.selEl=el.querySelector('.selr');
  const hs=el.querySelectorAll('.hud span');this.hud={l:hs[0],m:hs[1],r:hs[2]};
  this.view={cx:view.cx,cy:view.cy,span:view.span,rot:0};if(view.hp)this.view.hp=view.hp; // vista propria: centro, ampiezza (altezza in unità del piano), rotazione
  this.fv={};                                             // ultima vista per famiglia
  this.cur={pre:null,full:null};                          // buffer {mu,de,tp,tx,kind,img}, cache pre/full/CDF
  this.jobId=0;this.t0=0;this.lastRS='';this.st='';this.dead=false;
  this.ptrs=new Map();this.gest=null;this.lastTap=0;this.tapStart=null;this.longT=0;this.panBtn=false;this.sel=null;this.wheelT=0;this.progT=0;this.rsT=0;this.ro=null;this.marker=null;this.mkEl=null;this.tapPrev=null;this.profile=null;this.profDrag=null;this.profDraw=null;this.pr=null;this.prx=null;
  const col=VCOL[id%VCOL.length];el.style.setProperty('--vc',col.c);el.style.setProperty('--vt',col.t);
  this.gpu=null;this.zoomTxt=null;
  try{ // 1.15.0: backend WebGL2 per vista (un contesto per vista); se manca resta la CPU
   const g=new GpuColor(this);
   if(g.ok){el.insertBefore(g.cv,el.querySelector('.vov'));this.gpu=g;}else this.gpuNote=g.err;
  }catch(e){this.gpu=null;}
  this.buildOverlay();this.buildFrames();this.bind();this.observe();
 }
 buildOverlay(){
  const top=document.createElement('div');top.className='vtop';
  const bd=document.createElement('span');bd.className='badge';bd.textContent='Vista '+(this.id+1);bd.addEventListener('click',()=>setActive(this));
  const bt=document.createElement('span');bt.className='vbtns';
  this.closeBtn=null;
  [['home','⌂','Vista iniziale (vista '+(this.id+1)+')'],['close','✕','Chiudi vista '+(this.id+1)]].forEach(a=>{
   const b=document.createElement('button');b.type='button';b.textContent=a[1];b.title=a[2];b.setAttribute('aria-label',b.title);
   if(a[0]==='home')b.addEventListener('click',()=>{setActive(this);resetView(this);});
   else{b.className='vclose';b.addEventListener('click',()=>closeView(this));this.closeBtn=b;}
   bt.appendChild(b);
  });
  top.appendChild(bd);top.appendChild(bt);const ov=this.el.querySelector('.vov');ov.appendChild(top);
  const mk=document.createElement('div');mk.className='vmk';mk.setAttribute('aria-hidden','true');ov.appendChild(mk);this.mkEl=mk;
  try{
   const pc=document.createElement('canvas');pc.className='vpr';pc.setAttribute('aria-hidden','true');
   ov.appendChild(pc);this.pr=pc;this.prx=pc.getContext('2d');
  }catch(e){this.pr=null;this.prx=null;}
 }
 buildFrames(){
  this.fr=null;this.frx=null;this.fro=null;
  try{
   const c=document.createElement('canvas');c.className='vfr';c.setAttribute('aria-hidden','true');
   const ctx=c.getContext('2d');if(!ctx)return;
   const ov=this.el.querySelector('.vov');ov.insertBefore(c,ov.firstChild);this.fr=c;this.frx=ctx;
   if(typeof ResizeObserver!=='undefined'){this.fro=new ResizeObserver(()=>scheduleFrames());this.fro.observe(this.el);}
  }catch(e){this.fr=null;this.frx=null;}
 }
 observe(){
  if(typeof ResizeObserver==='undefined')return; // senza ResizeObserver il ridimensionamento non ricalcola da solo
  try{
   this.ro=new ResizeObserver(()=>scheduleReflow()); // un solo debounce globale: vedi reflow()
   this.ro.observe(this.cv);
  }catch(e){this.ro=null;}
 }
 destroy(){
  this.dead=true;this.cancel();
  if(this.gpu){try{this.gpu.dispose();}catch(_){}this.gpu=null;}
  clearTimeout(this.hvT);clearTimeout(this.longT);clearTimeout(this.wheelT);clearTimeout(this.progT);clearTimeout(this.rsT);
  if(this.ro){try{this.ro.disconnect();}catch(_){}}
  if(this.fro){try{this.fro.disconnect();}catch(_){}}
  this.el.remove();
 }
 setSt(m){this.st=m;refreshStatus();if(TRIP_HOOK&&m.startsWith('Pronto'))TRIP_HOOK(this);}
 // nuova generazione di job per questa vista: i risultati in volo diventano obsoleti e i job in coda vengono scartati
 cancel(){this.jobId=++RT.jobSeq;RT.queue=RT.queue.filter(j=>j.target!==this.id);}
 dims(){
  const r=this.cv.getBoundingClientRect(),dpr=Math.min(window.devicePixelRatio||1,3);
  const q={veloce:[0.5,0.9e6],normale:[1,3e6],alta:[1.5,5e6],ultra:[2.2,8e6]}[S.qual],sm=innerWidth<900?0.45:1;
  const f=q[0];q[1]*=sm;
  let W=Math.max(64,Math.round(r.width*dpr*f)),H=Math.max(64,Math.round(r.height*dpr*f));
  // regola 1.6.5: con 3–4 viste il tetto di pixel della qualità scelta è diviso per il numero di viste (il totale non supera quello di una vista singola); con 1–2 viste invariato
  const sh=VPS.length>=3?VPS.length:1,k0=Math.sqrt(q[1]/(W*H)),k=Math.sqrt(q[1]/sh/(W*H));
  this.qAdapt=sh>1&&k<1&&k<k0;
  if(k<1){W=Math.round(W*k);H=Math.round(H*k);}
  if(TRIPQ&&TRIPQ.on&&TRIPQ.k<1){W=Math.max(48,Math.round(W*TRIPQ.k));H=Math.max(48,Math.round(H*TRIPQ.k));} // 2.0.0: qualita' dinamica durante la riproduzione del viaggio
  return {W,H};
 }
 begin(){
  this.cancel();
  const {W,H}=this.dims();
  const pb=!!(TRIPQ&&TRIPQ.on); // 2.0.0: in riproduzione il fotogramma precedente resta visibile finche' non arriva il nuovo (niente lampo nero)
  if(!pb)this.gpuHide();
  if(!(pb&&this.cv.width===W&&this.cv.height===H)){this.cv.width=W;this.cv.height=H;}
  this.t0=performance.now();{const rr=this.cv.getBoundingClientRect();this.lastRS=Math.round(rr.width)+'x'+Math.round(rr.height);}
  if(S.fam==='ifs'||S.fam==='buddha'||S.fam==='strange'||S.fam==='bif'||S.fam==='geo'){if(this.gpu)this.gpu.release();this.renderIFS(W,H);return null;}
  const pw=Math.max(32,Math.round(W/4)),ph=Math.max(32,Math.round(H/4));
  const pre=newBuf(pw,ph),full=newBuf(W,H),cur=this.cur={pre,full,id:this.jobId,W,H,left:0};
  cur.deep=this.prepDeep(H); // 1.16.0: orbita di riferimento (Mandelbrot d=2; 1.16.5: anche Julia d=2) sotto soglia
  const j1=makeTileJobs(pre,0,this.jobId,this),j2=makeTileJobs(full,1,this.jobId,this);
  cur.left0=j1.length;cur.left1=j2.length;cur.n1=j2.length;
  cur.gpuOK=!!(this.gpu&&this.gpu.ok&&this.gpu.alloc(W,H)); // 1.15.0: texture dati pronte (kind=255 = non calcolato)
  this.setSt('Calcolo…');this.updateHud();
  return {j1,j2};
 }
 onResult(R){
  const cur=this.cur;
  if(R.type==='ifs'){this.onIFS(R);return;}
  const B=R.pass===0?cur.pre:cur.full;
  if(!B)return;
  const oi=R.oi|0,oj=R.oj|0,tw=R.W,th=R.H;
  for(let jj=0;jj<th;jj++){
   const src=jj*tw,dst=(oj+jj)*B.W+oi;
   B.mu.set(R.mu.subarray(src,src+tw),dst);
   B.de.set(R.de.subarray(src,src+tw),dst);
   B.tp.set(R.tp.subarray(src,src+tw),dst);
   B.tx.set(R.tx.subarray(src,src+tw),dst);
   B.kind.set(R.kind.subarray(src,src+tw),dst);
   if(R.ph)B.ph.set(R.ph.subarray(src,src+tw),dst);
   for(let ii=0;ii<tw;ii++)B.done[dst+ii]=1;
  }
  if(R.pass===1&&cur.gpuOK&&!this.gpu.upTile(R)){cur.gpuOK=false;this.gpuHide();} // 1.15.0: stesso tile anche nelle texture
  if(R.pass===0){if(--cur.left0===0){buildCDF(cur.pre);colorize(cur.pre);this.draw();}}
  else {
   cur.left1--;
   if(!cur.full.cdf&&cur.pre.cdf)cur.full.cdf=cur.pre.cdf;
   if(cur.left1===0){buildCDF(cur.full);if(!this.gpuActive())colorize(cur.full);this.draw();const ms=performance.now()-this.t0;this.setSt('Pronto in '+(ms/1000).toFixed(2).replace('.',',')+' s · '+cur.W+'×'+cur.H+' px · '+curIter(this.view)+' iterazioni'+(this.qAdapt?' · risoluzione adattata a '+VPS.length+' viste':'')+this.precWarn()+this.deepNote());}
   else this.scheduleProgress();
  }
 }
 scheduleProgress(){
  if(this.progT)return;const cur=this.cur;
  const busy=Math.max(1,VPS.filter(v=>v.cur&&v.cur.left1>0).length);
  this.progT=setTimeout(()=>{this.progT=0;const c=this.cur;if(!this.dead&&c.full&&c.left1>0){const t=performance.now();if(!this.gpuActive())colorize(c.full);this.draw();this.cdt=performance.now()-t;this.setSt('Calcolo… '+Math.round(100*(1-c.left1/c.n1))+'%');}},Math.max(120,cur.W*cur.H/10000,3*(this.cdt||0)*busy));
 }
 precWarn(){if(deepFor(this.view,this.cv.height))return '';const s=this.view.span/this.cv.height,m=Math.max(1,Math.abs(this.view.cx),Math.abs(this.view.cy));return s<4e-16*m*8?' · limite di precisione raggiunto':'';}
 draw(){
  const cv=this.cv,ctx=this.ctx,cur=this.cur;
  ctx.fillStyle='#000';ctx.fillRect(0,0,cv.width,cv.height);
  ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
  if(cur.pre&&cur.pre.cv&&(cur.left1>0||!cur.full.cv))ctx.drawImage(cur.pre.cv,0,0,cv.width,cv.height);
  let gp=this.gpuActive(); // 1.15.0: il canvas WebGL2 sovrapposto sostituisce full.cv
  if(gp){this.gpuPaint();gp=this.gpuActive();if(!gp&&cur.full)colorize(cur.full);} // paint fallita: ripiego CPU
  if(!gp){this.gpuHide();if(cur.full&&cur.full.cv)ctx.drawImage(cur.full.cv,0,0);}
  this.refreshColTag();
  if(S.fam==='bif'&&(S.P.bif.guides|0))this.drawBifGuides();
  if(this.marker)this.markerHud();
  this.drawProfile();
 }
 drawBifGuides(){
  // linee verticali di riferimento (r o c convertiti)
  const W=this.cv.width,H=this.cv.height,v=this.view,axis=(S.P.bif.axis|0);
  const rs=[3, 1+Math.sqrt(6), 3.5699456, 1+Math.sqrt(8)]; // r1, r2≈3.449, r∞, periodo-3
  const labels=['r₁=3','r₂≈3,449','r_∞≈3,570','per.3 ≈3,828'];
  const ctx=this.ctx; // 1.16.5: era un'assegnazione a variabile non dichiarata (ReferenceError in strict mode)
  ctx.save();
  try{
   ctx.setLineDash([4,3]);ctx.lineWidth=1.2;
   for(let k=0;k<rs.length;k++){
    let rx=rs[k];
    if(axis===1){ // c = (r/2)(1-r/2)
     rx=(rx/2)*(1-rx/2);
    }
    const scr=worldToScreen(v,W,H,rx,v.cy);
    if(!isFinite(scr[0])||scr[0]<0||scr[0]>W)continue;
    ctx.strokeStyle='rgba(255,209,102,.85)';
    ctx.beginPath();ctx.moveTo(scr[0],0);ctx.lineTo(scr[0],H);ctx.stroke();
    ctx.fillStyle='rgba(255,209,102,.95)';ctx.font='11px ui-monospace,Menlo,Consolas,monospace';
    ctx.textAlign='center';ctx.fillText(labels[k],scr[0],14+k*12);
   }
  }finally{ctx.restore();}
 }
 recolor(){
  const cur=this.cur;
  if(S.fam==='ifs'||S.fam==='buddha'||S.fam==='strange'||S.fam==='bif'||S.fam==='geo'){if(cur.full&&cur.full.cv){colorize(cur.full);this.draw();}return;}
  if(this.gpuActive()){ // 1.15.0: percorso GPU = solo uniform + draw call, nessun buffer ricalcolato
   if(cur.left1>0&&cur.pre&&cur.pre.img){colorize(cur.pre);this.draw();return;} // calcolo in corso: anteprima CPU (1/16 dei pixel)
   this.gpuPaint();if(!this.gpuActive()){this.recolor();return;}this.refreshColTag();return;
  }
  if(cur.pre&&cur.pre.img)colorize(cur.pre);
  if(cur.full&&(cur.full.img||cur.gpuPainted))colorize(cur.full);
  this.draw();
 }
 /* 1.15.0 — colorazione GPU: helper per vista */
 gpuActive(){const g=this.gpu,c=this.cur;return !!(g&&g.ok&&c&&c.gpuOK&&c.full&&!this.gest&&gpuColorReason(S.fam)===null);}
 gpuHide(){if(this.gpu)this.gpu.hide();}
 gpuPaint(){
  const c=this.cur,g=this.gpu;
  if(!g.paint(c.full)){c.gpuOK=false;g.hide();return;}
  g.show();c.gpuPainted=true;
 }
 colTag(){return ' · Colore: '+(this.gpuActive()?'GPU':'CPU');}

 /* 1.16.0 — Deep zoom, parte A */
 prepDeep(H){
  if(!deepFor(this.view,H))return null;
  const h=viewHP(this.view);if(!h)return null;
  const maxIt=curIter(this.view);
  try{
   let cH=null;if(deepFamKey()==='julia'){cH=juliaCHP(h.K);if(!cH)return null;} // Julia: c ad alta precisione
   const o=orbitFor(h,maxIt,cH);return {key:o.key,keyB:o.keyB,K:h.K,hp:h,n:o.n,ms:o.ms,hit:!!o.hit,maxIt,s:this.view.span/H};
  }catch(e){return null;} // se l'orbita fallisce: ripiego sul percorso FP64
 }
 deepEval(pt){const d=this.cur&&this.cur.deep;if(!d||!pt||!pt.hp)return null;const o=hpDiff(pt.hp,d.hp);return {key:d.key,keyB:d.keyB,dx:o[0],dy:o[1],s:d.s};}
 deepNote(){const d=this.cur&&this.cur.deep;if(!d)return '';return ' · precisione estesa '+d.K+' cifre, orbita di '+d.n+' it.'+(d.keyB&&d.keyB!==d.key?' + orbita di 0':'')+' ('+(d.hit?'già in memoria':d.ms.toFixed(0)+' ms')+')';}
 precTxt(){if(!deepFamNow())return '';return deepFor(this.view,this.cv.height)?' · Precisione: estesa ('+hpK(this.view.span)+' cifre)':' · Precisione: FP64';}
 hudCenter(v){
  if(deepFor(v,this.cv.height)){const h=viewHP(v);if(h){
   const dig=Math.min(h.K,Math.ceil(-Math.log10(v.span))+4),cut=dig>30,d=cut?30:dig,yn=h.y<BigInt(0);
   return 'Centro '+hpFmt(h.x,h.K,d)+(yn?' − ':' + ')+hpFmt(yn?-h.y:h.y,h.K,d)+'i'+(cut?' … (+'+(dig-30)+' cifre)':'');
  }}
  return 'Centro '+fmt(v.cx,8)+(v.cy<0?' − ':' + ')+fmt(Math.abs(v.cy),8)+'i';
 }
 refreshColTag(){if(this.zoomTxt==null||!this.hud.r)return;const t=this.zoomTxt+this.colTag();if(this.hud.r.textContent!==t)this.hud.r.textContent=t;}
 onGpuLost(){try{this.recolor();}catch(e){}}
 // immagine visibile (anteprima CPU + strato GPU): serve a «Salva PNG» e allo snapshot dei gesti
 composite(){
  const g=this.gpu;if(!g||!g.shown)return this.cv;
  const c=document.createElement('canvas');c.width=this.cv.width;c.height=this.cv.height;
  const x=c.getContext('2d');x.drawImage(this.cv,0,0);x.drawImage(g.cv,0,0,c.width,c.height);return c;
 }
 hudIdle(){return S.fam==='geo'?geoHudText(this):'';} // 1.14.8: testo dell'HUD a riposo (senza cursore e senza marker)
 updateHud(){
  const v=this.view,z=FAM[S.fam].view.span/v.span,ax=famAxes(S.fam);
  if(ax==='rx'){const axn=(S.P.bif&&(S.P.bif.axis|0))?'c':'r';this.hud.l.textContent='Centro '+axn+' '+fmt(v.cx,6)+' · x '+fmt(v.cy,6);}
  else if(ax==='xy')this.hud.l.textContent='Centro x '+fmt(v.cx,6)+' · y '+fmt(v.cy,6);
  else this.hud.l.textContent=this.hudCenter(v);
  this.zoomTxt='Zoom ×'+(z<1000?z.toFixed(z<10?2:0).replace('.',','):z.toExponential(2).replace('.',','))+this.precTxt();
  this.hud.r.textContent=this.zoomTxt+this.colTag();
  if(S.fam==='strange'&&this.lyapEst!=null&&isFinite(this.lyapEst)){
   const L=this.lyapEst;this.hud.m.textContent='λ≈'+(L>=0?'+':'')+fmt(L,4)+(L>0?' (espansivo)':'');
  } else if(S.fam==='geo'&&this.hud.m&&!this.marker){this.hud.m.textContent=geoHudText(this);} // 1.14.8
  this.placeMarker();
  this.drawProfile(); // 1.10.5: il segmento resta ancorato al piano
  scheduleFrames(); // le cornici seguono ogni cambio di vista (pan/zoom/render) senza toccare l'immagine
 }
 /* IFS / Buddhabrot / Attrattori strani / Biforcazione */
 renderIFS(W,H){
  const id=this.jobId,full=newBuf(W,H);full.done.fill(1);full.kind.fill(1);
  const cur=this.cur={pre:null,full,id,W,H,left1:0,n1:1}; // done già 1 per tutti i pixel
  const bd=S.fam==='buddha',at=S.fam==='strange',bf=S.fam==='bif',s=this.view.span/H;
  if(S.fam==='geo'){
   // 1.14.8: geometria per ricorsione, un solo job deterministico (come la biforcazione); il culling usa la vista corrente
   const P=S.P.geo;this.geoStat=null;
   const base={type:'geo',id,target:this.id,W,H,fig:P.fig|0,ang:+P.ang,niter:P.niter|0,x0:this.view.cx-W/2*s,y0:this.view.cy+H/2*s,s};
   cur.ifsLeft=1;cur.ifsPer=1;cur.ifsBase=base;cur.seed=1;cur.inflight=0;cur.lyapSum=0;cur.lyapN=0;
   this.queueIFS();
   this.setSt('Calcolo geometria…');this.updateHud();
   return;
  }
  if(bf){
   // motore a colonne deterministico: un solo job
   const P=S.P.bif,axis=P.axis|0;
   const qMul={veloce:0.6,normale:1,alta:1.6,ultra:2.5}[S.qual]||1;
   // N_trans adattivo allo zoom (vicino alle biforcazioni la convergenza è lenta)
   const zf=Math.max(1,Math.sqrt((FAM.bif.view.span||1.5)/Math.max(1e-9,this.view.span)));
   const ntrans=Math.round(Math.min(8000, (180+120*zf)*qMul ));
   const nplot=Math.round(Math.min(12000, (350+200*zf)*qMul ));
   const base={type:'bif',id,target:this.id,W,H,axis,ntrans,nplot,x0:this.view.cx-W/2*s,y0:this.view.cy+H/2*s,s};
   cur.ifsLeft=1;cur.ifsPer=1;cur.ifsBase=base;cur.seed=1;cur.inflight=0;cur.lyapSum=0;cur.lyapN=0;
   this.queueIFS();
   this.setSt('Calcolo biforcazione…');this.updateHud();
   return;
  }
  const {maps,cum}=(!bd&&!at)?ifsMaps():{};
  // densità: più campioni con qualità alta e zoom maggiore (span più piccolo)
  const qMul={veloce:0.45,normale:1,alta:1.8,ultra:3.2}[S.qual]||1;
  const zMul=at?Math.min(8,Math.max(1,Math.sqrt((FAM.strange.view.span||4)/Math.max(1e-9,this.view.span)))):1;
  let target;
  if(bd)target=Math.min(5e7,W*H*30);
  else if(at)target=Math.min(4e7,Math.round(W*H*18*qMul*zMul));
  else target=W*H*14;
  const nw=useWorkers?workers.length:1;
  const per=bd?4e5:Math.ceil(Math.min(1.5e6,target/(nw*6)));
  const base={type:bd?'buddha':(at?'attr':'ifs'),id,target:this.id,W,H,maps,cum,maxIt:curIter(this.view),n:per,x0:this.view.cx-W/2*s,y0:this.view.cy+H/2*s,s};
  if(at){const P=S.P.strange;base.v=P.var|0;base.a=+P.a;base.b=+P.b;base.c=+P.c;base.d=+P.d;base.lyap=true;}
  cur.ifsLeft=target;cur.ifsPer=per;cur.ifsBase=base;cur.seed=1;cur.inflight=0;cur.lyapSum=0;cur.lyapN=0;
  for(let i=0;i<nw*2;i++)this.queueIFS();
  this.setSt('Calcolo punti…');this.updateHud();
 }
 queueIFS(){const cur=this.cur;if(cur.ifsLeft<=0)return;cur.ifsLeft-=cur.ifsPer;cur.inflight++;cur.seed=(cur.seed*1664525+1013904223)>>>0;RT.queue.push({...cur.ifsBase,seed:cur.seed||7});}
 onIFS(R){
  const cur=this.cur,B=cur.full,n=B.W*B.H;if(R.geo)this.geoStat=R.geo;for(let i=0;i<n;i++){B.mu[i]+=R.cnt[i];B.de[i]+=R.col[i];}
  let mx=0;for(let i=0;i<n;i++)if(B.mu[i]>mx)mx=B.mu[i];B.max=mx;
  if(R.lyap!=null&&isFinite(R.lyap)){cur.lyapSum=(cur.lyapSum||0)+R.lyap;cur.lyapN=(cur.lyapN||0)+1;this.lyapEst=cur.lyapSum/cur.lyapN;}
  cur.inflight--;this.queueIFS();
  if(cur.inflight===0){colorize(B);this.draw();this.setSt('Pronto in '+((performance.now()-this.t0)/1000).toFixed(2).replace('.',',')+' s · '+B.W+'×'+B.H+' px');this.updateHud();}
  else if(!this.progT){this.progT=setTimeout(()=>{this.progT=0;if(!this.dead){colorize(B);this.draw();}},Math.max(150,B.W*B.H/8000));}
 }
 /* gesti */
 toPx(e){const r=this.cv.getBoundingClientRect();return [(e.clientX-r.left)*this.cv.width/r.width,(e.clientY-r.top)*this.cv.height/r.height];}
 pxToC(px,py,v){return screenToWorld(v||this.view,this.cv.width,this.cv.height,px,py);}
 pxToPt(px,py){return ptFromScreen(this.view,this.cv.width,this.cv.height,px,py);}
 drawProfile(){
  const c=this.pr,ctx=this.prx;if(!c||!ctx)return;
  const r=this.cv.getBoundingClientRect();
  const dpr=Math.min(window.devicePixelRatio||1,3);
  const W=Math.max(1,Math.round(r.width*dpr)),H=Math.max(1,Math.round(r.height*dpr));
  if(c.width!==W||c.height!==H){c.width=W;c.height=H;}
  ctx.clearRect(0,0,W,H);
  const p=this.profile,dr=this.profDraw;
  if(!p&&!dr)return;
  const sx=W/(this.cv.width||1),sy=H/(this.cv.height||1);
  let ax,ay,bx,by;
  if(dr){ax=dr.a[0]*sx;ay=dr.a[1]*sy;bx=dr.b[0]*sx;by=dr.b[1]*sy;}
  else{
   const A=ptToScreen(this.view,this.cv.width,this.cv.height,profPt(p,'a'));
   const B=ptToScreen(this.view,this.cv.width,this.cv.height,profPt(p,'b'));
   ax=A[0]*sx;ay=A[1]*sy;bx=B[0]*sx;by=B[1]*sy;
  }
  if(![ax,ay,bx,by].every(isFinite))return;
  const col='#9b5de5';
  ctx.save();
  ctx.lineCap='round';ctx.lineJoin='round';
  // contorno doppio + tratteggio viola
  const dash=[8*dpr,6*dpr];
  ctx.setLineDash(dash);
  ctx.strokeStyle='rgba(0,0,0,.85)';ctx.lineWidth=5.5*dpr;ctx.beginPath();ctx.moveTo(ax,ay);ctx.lineTo(bx,by);ctx.stroke();
  ctx.strokeStyle='rgba(255,255,255,.9)';ctx.lineWidth=3.5*dpr;ctx.beginPath();ctx.moveTo(ax,ay);ctx.lineTo(bx,by);ctx.stroke();
  ctx.strokeStyle=col;ctx.lineWidth=2*dpr;ctx.beginPath();ctx.moveTo(ax,ay);ctx.lineTo(bx,by);ctx.stroke();
  ctx.setLineDash([]);
  // handle A e B
  const hr=7*dpr;
  for(const [x,y,lab] of [[ax,ay,'A'],[bx,by,'B']]){
   ctx.beginPath();ctx.arc(x,y,hr+2*dpr,0,Math.PI*2);
   ctx.fillStyle='rgba(0,0,0,.55)';ctx.fill();
   ctx.beginPath();ctx.arc(x,y,hr,0,Math.PI*2);
   ctx.fillStyle=col;ctx.fill();
   ctx.strokeStyle='#fff';ctx.lineWidth=1.5*dpr;ctx.stroke();
   ctx.font=`600 ${11*dpr}px system-ui,sans-serif`;
   ctx.textAlign='center';ctx.textBaseline='bottom';
   ctx.strokeStyle='rgba(0,0,0,.85)';ctx.lineWidth=3*dpr;ctx.strokeText(lab,x,y-hr-2*dpr);
   ctx.fillStyle='#fff';ctx.fillText(lab,x,y-hr-2*dpr);
  }
  // 1.11.0: segni di transizione e cursore t sul segmento
  const tr=this.profTrans, ht=this.profHoverT;
  if((tr&&tr.length)||(ht!=null&&isFinite(ht))){
   const mapT=(tt)=>{
    if(dr){return [ax+(bx-ax)*tt, ay+(by-ay)*tt];}
    const S=ptToScreen(this.view,this.cv.width,this.cv.height,ptLerp(profPt(p,'a'),profPt(p,'b'),tt));
    return [S[0]*sx,S[1]*sy];
   };
   if(tr)for(const u of tr){
    const [mx,my]=mapT(u.t);
    if(!isFinite(mx+my))continue;
    ctx.save();ctx.setLineDash([5*dpr,4*dpr]);ctx.strokeStyle='#ffd166';ctx.lineWidth=1.5*dpr;
    ctx.beginPath();ctx.moveTo(mx,my-10*dpr);ctx.lineTo(mx,my+10*dpr);ctx.stroke();
    ctx.setLineDash([]);ctx.beginPath();ctx.arc(mx,my,3*dpr,0,Math.PI*2);ctx.fillStyle='#ffd166';ctx.fill();ctx.restore();
   }
   if(ht!=null&&isFinite(ht)){
    const [mx,my]=mapT(Math.max(0,Math.min(1,ht)));
    if(isFinite(mx+my)){
     ctx.save();ctx.strokeStyle='#fff';ctx.fillStyle='rgba(255,255,255,.9)';ctx.lineWidth=1.5*dpr;
     ctx.beginPath();ctx.arc(mx,my,5*dpr,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#000';ctx.stroke();ctx.restore();
    }
   }
  }
  ctx.restore();
 }
}
Object.assign(Viewport.prototype,inputMethods); // metodi di input/marker/profilo (view/viewport-input.js)
