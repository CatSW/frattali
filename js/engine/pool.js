import {PHM, S} from '../core/core.js';
import {FAM, POLYS} from '../data/families.js';
import {LIB, SRC} from './loader.js';
import {DEEP_ITER_MAX, DEEP_ITER_SPAN, hpFmt} from '../lib/bigfix.js';
import {hpOrbit} from '../lib/viewmath.js';
import {fmt, setStatus} from '../ui/params.js';
import {legendFeed, legendSync} from '../view/legend.js';
import {VPS, deepFamNow, vpById} from '../view/views.js';
import {RT} from '../core/core.js';

/* ---------- worker (pool condiviso fra le viste) ---------- */
const TILE_SIZE=64, MS_ENABLE=true, MS_MIN=4, MS_FAMS={mandel:1,julia:1,tricorn:1};

export let workers=[],useWorkers=true,busy=[],inflight=[],staleMs=0;
RT.jobSeq=0;
RT.queue=[];

let wOrb=[];

export function initWorkers(){
 try{
  const url=URL.createObjectURL(new Blob([SRC],{type:'text/javascript'}));
  const n=Math.max(2,Math.min(16,(navigator.hardwareConcurrency||4)-1));
  for(let i=0;i<n;i++){const w=new Worker(url);w.onmessage=e=>onResult(i,e.data);w.onerror=()=>{fallback();};workers.push(w);busy.push(false);inflight.push(null);}
 }catch(e){useWorkers=false;workers=[];busy=[];inflight=[];}
}

function fallback(){if(!useWorkers)return;useWorkers=false;workers.forEach(w=>w.terminate());workers=[];busy=[];inflight=[];wOrb=[];setStatus('Worker non disponibili: calcolo sul thread principale');render();}

function pump(){
 if(useWorkers){
  for(let i=0;i<workers.length;i++){if(!busy[i]&&RT.queue.length){const J=RT.queue.shift();busy[i]=true;inflight[i]=J;if(J.orb)sendOrbit(i,J.orb);if(J.orbB)sendOrbit(i,J.orbB);workers[i].postMessage(J);}}
 } else if(RT.queue.length&&!pump.t){
  pump.t=setTimeout(()=>{pump.t=0;const t0=performance.now();while(RT.queue.length&&performance.now()-t0<30){const J=RT.queue.shift();if(J.orb){const o=ORB_REG[J.orb];if(o)LIB.setOrbit(J.orb,o.zr,o.zi,o.n);}if(J.orbB){const o=ORB_REG[J.orbB];if(o)LIB.setOrbit(J.orbB,o.zr,o.zi,o.n);}let R;if(J.type==='ifs'||J.type==='buddha'||J.type==='attr'||J.type==='bif'||J.type==='geo'){const X=J.type==='geo'?LIB.computeGeo(J):(J.type==='ifs'?LIB.computeIFS(J):(J.type==='buddha'?LIB.computeBuddha(J):(J.type==='attr'?LIB.computeAttractor(J):LIB.computeBif(J))));R={id:J.id,target:J.target,type:'ifs',cnt:X.cnt,col:X.col,lyap:X.lyap,geo:X.geo};}else{const B=J.ms?LIB.computeMS(J):LIB.computeBand(J);R={id:J.id,target:J.target,pass:J.pass,r0:J.r0,r1:J.r1,oi:J.oi|0,oj:J.oj|0,W:J.W,H:J.H,...B};}onResult(-1,R);}pump();},0);
 }
}

/* ---------- 1.16.0: registro delle orbite di riferimento ---------- */
// Un'orbita per (centro C0, K, maxIt): calcolata nel main thread in BigInt, poi inviata a ogni worker una sola volta (messaggio 'orbit', copia strutturata, niente SharedArrayBuffer).
const ORB_REG={},ORB_BY={},ORB_KEYS=[];
let orbSeq=0;

function regOrbit(lk,mk){
 let o=ORB_BY[lk];
 if(o){o.hit=true;return o;}
 const t=performance.now(),r=mk();
 o={key:'o'+(++orbSeq),lk,zr:r.zr,zi:r.zi,n:r.n,esc:r.esc,ms:performance.now()-t,hit:false};
 ORB_REG[o.key]=o;ORB_BY[lk]=o;ORB_KEYS.push(o.key);
 return o;
}

// Mandelbrot: orbita di C0 (cH assente). 1.16.5 — Julia (cH = c ad alta precisione): A = orbita del centro (z0 = C0) e B = orbita di 0 con lo stesso c (bersaglio del rebasing; condivisa tra le viste con lo stesso c).
export function orbitFor(h,maxIt,cH){
 const base=h.K+':'+maxIt+':';let A,B=null;
 if(!cH)A=regOrbit(base+h.x+':'+h.y,()=>hpOrbit(h,maxIt));
 else{
  const cs=cH.x+','+cH.y;
  A=regOrbit('JA:'+cs+':'+base+h.x+':'+h.y,()=>hpOrbit(h,maxIt,cH,h));
  B=(h.x===BigInt(0)&&h.y===BigInt(0))?A:regOrbit('JB:'+cs+':'+base,()=>hpOrbit(cH,maxIt,cH,null)); // centro in 0: A e B coincidono
 }
 if(ORB_KEYS.length>16){
  const used=new Set();VPS.forEach(v=>{const d=v.cur&&v.cur.deep;if(d){used.add(d.key);if(d.keyB)used.add(d.keyB);}});used.add(A.key);if(B)used.add(B.key);
  for(let i=0;i<ORB_KEYS.length&&ORB_KEYS.length>16;){const k=ORB_KEYS[i];if(used.has(k)){i++;continue;}ORB_KEYS.splice(i,1);delete ORB_BY[ORB_REG[k].lk];delete ORB_REG[k];}
 }
 return {key:A.key,keyB:B?B.key:undefined,n:A.n,nB:B?B.n:0,esc:A.esc,ms:A.ms+((B&&B!==A)?B.ms:0),K:h.K,hit:A.hit&&(!B||B.hit)};
}

function sendOrbit(i,key){
 const o=ORB_REG[key];if(!o||!workers[i])return;
 const a=wOrb[i]||(wOrb[i]=[]);if(a.indexOf(key)>=0)return;
 workers[i].postMessage({type:'orbit',key,zr:o.zr,zi:o.zi,n:o.n});
 a.push(key);while(a.length>10)a.shift();
}

/* ---------- rendering ---------- */
RT.renderPending=0;

// 1.16.5: con perturbazione (Mandelbrot e Julia d=2, span < 1e-10) la crescita resta la stessa (base·(1 + 0,25·log2 dello zoom)) ma il tetto sale da 50000 a 100000:
// a 1e-250 la formula dà ~63000 (Mandelbrot, base 300) e ~84000 (Julia, base 400) invece di restare inchiodata a 50000 da ~1e-200. L'orbita BigInt di 100000 iterazioni costa ~0,2 s e 1,6 MB (×2 per Julia).
export function curIter(view){
 view=view||RT.AV.view;
 const f=FAM[S.fam],base=S.iterBase[S.fam];
 if(!S.auto||f.noauto)return base;
 const z=f.view.span/view.span,cap=(view.span<DEEP_ITER_SPAN&&deepFamNow())?DEEP_ITER_MAX:50000;return Math.min(cap,Math.round(base*(1+0.25*Math.max(0,Math.log2(z)))));
}

function findRoots(c){
 const n=c.length-1,a=c.map(v=>v/c[0]);let z=[];for(let i=0;i<n;i++){const ang=2*Math.PI*i/n+0.4;z.push([0.9*Math.cos(ang)*1.3,0.9*Math.sin(ang)*1.3]);}
 const ev=(x,y)=>{let pr=a[0],pi=0;for(let k=1;k<=n;k++){const t=pr*x-pi*y+a[k];pi=pr*y+pi*x;pr=t;}return [pr,pi];};
 for(let it=0;it<500;it++){
  let mv=0;
  for(let i=0;i<n;i++){
   let [nr,ni]=ev(z[i][0],z[i][1]);let dr=1,di=0;
   for(let j=0;j<n;j++){if(j===i)continue;const xr=z[i][0]-z[j][0],xi=z[i][1]-z[j][1];const t=dr*xr-di*xi;di=dr*xi+di*xr;dr=t;}
   const den=dr*dr+di*di||1e-300;const qr=(nr*dr+ni*di)/den,qi=(ni*dr-nr*di)/den;
   z[i][0]-=qr;z[i][1]-=qi;mv=Math.max(mv,Math.hypot(qr,qi));
  }
  if(mv<1e-15)break;
 }
 return z;
}

const ROOTS_CACHE={};

// parametri di famiglia per i job (condivisi da baseJob ed evalPoint): nessuna dipendenza da vista o da AV
function famJobParams(key,P,nw){
 const f=FAM[key],J={fam:f.code,d:P.d,cr:P.cr,ci:P.ci,qr:P.qr,qi:P.qi,ar:P.ar,ai:P.ai,v:P.v,jul:P.jul};
 if(key==='mandel'){J.cr=0;J.ci=0;}
 J.trans=-1; // 1.14.9: default polinomiale (Nova non deve finire nel ramo trascendente)
 if(f.caps&&f.caps.phase&&S.src&&S.src!=='iter'){J.phm=PHM[S.src]|0;J.phs=S.stripeS>0?S.stripeS|0:5;} // 1.10.0: fonte di fase (bailout invariato: R=1000, gia' >= 100)
 if(key==='newton'){
  const pp=POLYS[P.poly];
  if(pp.c){const c=pp.c;J.co=new Float64Array(c.length*2);c.forEach((v,i)=>J.co[2*i]=v);const r=ROOTS_CACHE[P.poly]||(ROOTS_CACHE[P.poly]=findRoots(c));J.roots=new Float64Array(r.flat());J.trans=-1;}
  else {J.trans=pp.trans;J.a0=P.a0;J.a1=P.a1;J.co=null;J.roots=null;}
  nw=nw||{};
  if(nw.divergenceRadius)J.Rmax=nw.divergenceRadius;
  if(nw.convergenceTolerance)J.tol=nw.convergenceTolerance*nw.convergenceTolerance;
  if(nw.minDerivativeThreshold){J.dmin=nw.minDerivativeThreshold;J.ddmin=2*nw.minDerivativeThreshold*nw.minDerivativeThreshold;}
 }
 if(key==='nova'){const n=P.n,c=new Float64Array((n+1)*2);c[0]=1;c[2*n]=-1;J.co=c;}
 return J;
}

function baseJob(W,H,view,deep){
 view=view||RT.AV.view;
 const P=S.P[S.fam],s=view.span/H;
 // 1.16.0: con perturbazione x0,y0 sono OFFSET dal centro di riferimento C0 (= centro della vista), non coordinate assolute
 if(deep)return Object.assign({W,H,s,x0:-(W/2-0.5)*s,y0:(H/2-0.5)*s,maxIt:curIter(view),orb:deep.key,orbB:deep.keyB,cx0:view.cx,cy0:view.cy},famJobParams(S.fam,P,S.nw)); // 1.16.5: orbB (Julia) e centro in double (ripiego FP64 se l'orbita manca)
 return Object.assign({W,H,s,x0:view.cx-(W/2-0.5)*s,y0:view.cy+(H/2-0.5)*s,maxIt:curIter(view)},famJobParams(S.fam,P,S.nw));
}

/* ---------- evalPoint (1.9.0): valutatore puntuale, cursore informativo ---------- */
// evalPoint(fam, params, z0x, z0y, cx, cy, maxIt[, nw]) -> {kind,n,mu,zx,zy,mod,arg,de,root} oppure null (famiglia senza caps.point).
// fam: chiave di FAM (o codice numerico); params: come S.P[fam]; (z0x,z0y) partenza e (cx,cy) parametro c già risolti; nw: soglie Newton opzionali.
// kind: 0 fuga (Nova: convergenza), 1 non fugge/timeout, 2.. radice, 253 singolarità, 254 divergenza. n: iterazioni eseguite (maxIt se non fugge).
// mu: continuo (0 se non definito). de: in unità del piano (−1 se non disponibile). root: indice radice (Newton) o −1.
function evalPoint(fam,params,z0x,z0y,cx,cy,maxIt,nw,deep){
 const key=typeof fam==='string'?fam:Object.keys(FAM).find(k=>FAM[k].code===fam),f=FAM[key];
 if(!f||!f.caps||!f.caps.point)return null;
 const P=params||S.P[key];
 // 1.16.0: sotto la soglia FP64 (Mandelbrot d=2) il punto si valuta in perturbazione sull'orbita della vista; deep = {key,dx,dy} (offset del punto da C0)
 // 1.16.5: anche Julia d=2 (deep.keyB = orbita di 0; (dx,dy) = offset di z0) e deep.s = passo del pixel (derivata scalata)
 if(deep&&(key==='mandel'||key==='julia')&&(P.d|0)===2){
  const o=ORB_REG[deep.key];
  if(!o)return null;
  LIB.setOrbit(deep.key,o.zr,o.zi,o.n);
  let kb;
  if(key==='julia'){const ob=deep.keyB&&ORB_REG[deep.keyB];if(!ob)return null;LIB.setOrbit(deep.keyB,ob.zr,ob.zi,ob.n);kb=deep.keyB;}
  return LIB.evalPointDeep(famJobParams(key,P,null),deep.key,+deep.dx,+deep.dy,Math.max(1,(maxIt||S.iterBase[key])|0),kb,deep.s);
 }
 return LIB.evalPoint(f.code,famJobParams(key,P,nw||null),+z0x,+z0y,+cx,+cy,Math.max(1,(maxIt||S.iterBase[key])|0));
}

// punto (px,py) del piano visualizzato -> (z0,c) con le stesse regole di computeBand, poi evalPoint
export function evalPlane(key,P,px,py,maxIt,nw,deep){
 const c=FAM[key].code;let z0x,z0y,cx,cy;
 if(c===5){z0x=px;z0y=py;cx=0;cy=0;}
 else if(c===6){z0x=1;z0y=0;cx=px;cy=py;}
 else{
  const jul=(c===1||c===4||((c===2||c===8||c===9||c===10||c===11)&&P.jul));
  if(jul){z0x=px;z0y=py;cx=P.cr;cy=P.ci;}
  else{z0x=(c===11)?Math.PI/2:0;z0y=0;cx=px;cy=(c===2)?-py:py;}
 }
 return evalPoint(key,P,z0x,z0y,cx,cy,maxIt,nw,deep);
}

export function fmtG(v){const a=Math.abs(v);if(v===0)return '0';return (a>=1e5||a<1e-4)?v.toExponential(3).replace('.',','):fmt(v,5);}

function pointLines(key,r,N){
 const k=r.kind,P=S.P[key];let st;
 if(k===253)st='singolarità';
 else if(k===254)st='diverge a '+r.n+' iterazioni';
 else if(key==='newton'){
  if(k>=2){st='convergenza alla radice k = '+r.root;const pp=POLYS[P.poly];if(pp&&pp.c)st+=' ≈ '+fmt(r.zx,4)+(r.zy<0?' − ':' + ')+fmt(Math.abs(r.zy),4)+'i';}
  else st='timeout: nessuna convergenza entro '+N+' iterazioni';
 }
 else if(key==='nova')st=k===0?'converge a '+r.n+' iterazioni':'timeout: nessuna convergenza entro '+N+' iterazioni';
 else st=k===0?'diverge a '+r.n+' iterazioni':'non diverge entro '+N+' iterazioni';
 const hasMu=k===0||(k>=2&&k<253);
 const md=r.mod,ms=!isFinite(md)?'—':(md>1e6?'log10|zₙ| = '+fmt(Math.log10(md),3):'|zₙ| = '+fmtG(md));
 const as=(!isFinite(md)||md===0)?'—':fmt(r.arg,4)+' rad ('+fmt(r.arg*180/Math.PI,2)+'°)';
 const L=[st,'n = '+r.n+' · μ = '+(hasMu?fmt(r.mu,4):'—'),ms+' · arg zₙ = '+as],pl=phaseLine(key,r);
 if(pl)L.push(pl);
 return L;
}

// 1.10.0: riga con il valore della fonte di fase (solo punti esterni, famiglie con caps.phase, fonte diversa da «Iterazioni»)
function phaseLine(key,r){
 const F=FAM[key];if(!F||!F.caps||!F.caps.phase||!S.src||S.src==='iter'||r.kind!==0||r.ph==null||!isFinite(r.ph))return '';
 const u=r.ph;
 if(S.src==='stripe')return 'stripe average A = '+fmt(u,4)+' (s = '+S.stripeS+')';
 if(S.src==='mean')return 'fase media θ̄ = '+fmt(u*2*Math.PI,4)+' rad (u = '+fmt(u,4)+', sperimentale)';
 return 'fase finale θ = '+fmt(u*2*Math.PI,4)+' rad (u = '+fmt(u,4)+')'+(S.levels===2?' · livello '+(u<0.5?'Im zₙ ≥ 0':'Im zₙ < 0'):'');
}

// testo del cursore/marker per il punto (x,y) del piano; null se la famiglia non supporta evalPoint o in caso di errore
function deepReIm(view,pt){ // Re/Im a precisione estesa, con tante cifre quante ne distingue il pixel (+3)
 const K=pt.hp.K,dig=Math.min(K,Math.ceil(-Math.log10(view.span))+3),cut=dig>30,d=cut?30:dig;
 return 'Re '+hpFmt(pt.hp.x,K,d)+' · Im '+hpFmt(pt.hp.y,K,d)+(cut?' … (+'+(dig-30)+' cifre)':'');
}

export function planeText(vp,x,y,label,pt){
 try{
  const F=FAM[S.fam];if(!F.caps||!F.caps.point)return null;
  const N=curIter(vp.view),dp=pt?vp.deepEval(pt):null,r=evalPlane(S.fam,S.P[S.fam],x,y,N,S.nw,dp);if(!r)return null;
  try{legendFeed(r,vp,!!label);}catch(e){} // 1.9.5: indicatore sulla legenda (stesso evalPoint)
  const head=dp?(label||'')+deepReIm(vp.view,pt):(label||'')+'Re '+fmt(x,5)+' · Im '+fmt(y,5);
  return head+'\n'+pointLines(S.fam,r,N).join('\n');
 }catch(e){return null;}
}

// test di parità da console: evalPointParityTest(500) -> {ok,tol,fams:{...}}; confronta evalPoint con computeBand sullo stesso pixel
function evalPointParityTest(nPer,seed){
 nPer=nPer>0?nPer|0:500;let sd=(seed>>>0)||123456789;
 const rnd=()=>{sd^=sd<<13;sd>>>=0;sd^=sd>>>17;sd^=sd<<5;sd>>>=0;return sd/4294967296;};
 const TOL=1e-9,out={ok:true,tol:TOL,fams:{}};
 for(const key in FAM){
  const f=FAM[key];if(!f.caps||!f.caps.point)continue;
  const R={tested:0,kindDiff:0,nDiff:0,muDiff:0,muMax:0,deDiff:0,kinds:{}};
  for(let t=0;t<nPer;t++){
   const P=Object.assign({},S.P[key],{d:2+Math.floor(rnd()*4),cr:-1+2*rnd(),ci:-1+2*rnd(),qr:-0.9+1.8*rnd(),qi:-0.5+rnd(),ar:0.5+1.2*rnd(),ai:(rnd()-0.5)*0.6,n:3+Math.floor(rnd()*5),
    poly:Math.floor(rnd()*POLYS.length),v:Math.floor(rnd()*5),jul:rnd()<0.5?1:0,a0:-1+2*rnd(),a1:-1+2*rnd()});
   const Wb=4,Hb=4,span=f.view.span*Math.pow(10,-3*rnd()),s=span/Hb,
    x0=f.view.cx+(rnd()-0.5)*f.view.span-(Wb/2-0.5)*s,y0=f.view.cy+(rnd()-0.5)*f.view.span+(Hb/2-0.5)*s,maxIt=30+Math.floor(rnd()*570);
   const pr=new Float64Array(Wb*Hb*6),J=Object.assign({},famJobParams(key,P,null),{W:Wb,H:Hb,s,x0,y0,r0:0,r1:Hb,maxIt,pr});
   const B=LIB.computeBand(J),i=Math.floor(rnd()*Wb),j=Math.floor(rnd()*Hb),q=j*Wb+i,o=q*6;
   const px=x0+i*s,py=y0-j*s; // stesse espressioni di computeBand
   const r=evalPlane(key,P,px,py,maxIt,null);
   R.tested++;R.kinds[B.kind[q]]=(R.kinds[B.kind[q]]||0)+1;
   if(r.kind!==B.kind[q])R.kindDiff++;
   if(r.n!==pr[o])R.nDiff++;
   const dm=Math.abs(Math.fround(r.mu)-B.mu[q]);if(dm>R.muMax)R.muMax=dm;if(!(dm<=TOL))R.muDiff++;
   // 1.17.0: confronto DE (prima il if era dentro un commento e non veniva mai eseguito)
   const dr=Math.fround((r.de===-1||r.de===0||r.de===1e9)?r.de:r.de/s),db=B.de[q]; // de del punto in unità del piano: la banda lo divide per s
   if(!(Math.abs(dr-db)<=1e-6*Math.max(1,Math.abs(db))))R.deDiff++;
  }
  R.ok=R.kindDiff===0&&R.nDiff===0&&R.muDiff===0&&R.deDiff===0;if(!R.ok)out.ok=false;out.fams[key]=R;
 }
 try{console.log('evalPointParityTest: '+(out.ok?'OK':'FALLITO'),out.fams);}catch(e){}
 return out;
}

/* ---------- fine evalPoint ---------- */
export function makeTileJobs(B,pass,id,vp){
 vp=vp||RT.AV;
 const J0=baseJob(B.W,B.H,vp.view,vp.cur&&vp.cur.deep);
 const ts=pass===0?Math.max(16,Math.min(TILE_SIZE,Math.floor(B.W/4))):TILE_SIZE;
 const ms=!!(MS_ENABLE && MS_FAMS[S.fam] && S.inmode==='flat');
 const fillFlat=S.inmode==='flat';
 const tiles=[];
 const cx=B.W/2,cy=B.H/2;
 for(let tj=0;tj<B.H;tj+=ts)for(let ti=0;ti<B.W;ti+=ts){
  const tw=Math.min(ts,B.W-ti),th=Math.min(ts,B.H-tj);
  const midx=ti+tw/2,midy=tj+th/2;
  tiles.push({ti,tj,tw,th,dist:(midx-cx)*(midx-cx)+(midy-cy)*(midy-cy)});
 }
 tiles.sort((a,b)=>a.dist-b.dist);
 const jobs=[];
 const s=J0.s;
 for(const t of tiles){
  const x0=J0.x0+t.ti*s, y0=J0.y0-t.tj*s;
  jobs.push({...J0,W:t.tw,H:t.th,x0,y0,r0:0,r1:t.th,id,pass,target:vp.id,oi:t.ti,oj:t.tj,ms:ms&&t.tw>=MS_MIN&&t.th>=MS_MIN,fillFlat});
 }
 return jobs;
}

// ricalcola le viste visibili (o solo quelle indicate); le altre non vengono toccate
export function render(only){
 clearTimeout(RT.renderPending);
 try{legendSync();}catch(e){}
 const list=(only&&only.length?only:VPS).filter(v=>VPS.indexOf(v)>=0);
 staleMs=0;
 let j1=[],j2=[];
 for(const vp of list){const r=vp.begin();if(r){j1=j1.concat(r.j1);j2=j2.concat(r.j2);}}
 RT.queue=j1.concat(RT.queue,j2);
 pump();
}

function onResult(wi,R){
 if(wi>=0){busy[wi]=false;inflight[wi]=null;}
 const vp=vpById(R.target);
 if(!vp||R.id!==vp.jobId){staleMs+=16;if(staleMs>800){fallbackWorkers();staleMs=0;}pump();return;}
 vp.onResult(R);
 pump();
}

function fallbackWorkers(){
 if(!useWorkers)return;
 // i job in corso ancora validi vengono rimessi in coda: il riavvio non deve far perdere lavoro alle altre viste
 const lost=inflight.filter(J=>{if(!J)return false;const v=vpById(J.target);return !!v&&v.jobId===J.id;});
 workers.forEach(w=>{try{w.terminate();}catch(_){}});
 workers=[];busy=[];inflight=[];wOrb=[];
 try{
  const url=URL.createObjectURL(new Blob([SRC],{type:'text/javascript'}));
  const n=Math.max(2,Math.min(16,(navigator.hardwareConcurrency||4)-1));
  for(let i=0;i<n;i++){const w=new Worker(url);w.onmessage=e=>onResult(i,e.data);w.onerror=()=>{useWorkers=false;};workers.push(w);busy.push(false);inflight.push(null);}
 }catch(e){useWorkers=false;}
 RT.queue=lost.concat(RT.queue);
}
