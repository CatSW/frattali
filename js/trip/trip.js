/* ===== VIAGGI 2.0.0 · modulo puro (nessun accesso a S, VPS, DOM) ===== */
export const Trip=(function(){
'use strict';
const RHO=Math.SQRT2,MIN_SPAN=1e-250,MAX_TAPPE=200,MAX_DUR=600;
const HAS_BIG=typeof BigInt==='function';
const EASINGS={
 lineare:t=>t,
 inOutCubic:t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2,
 inOutSine:t=>-(Math.cos(Math.PI*t)-1)/2
};
const ROTTE=['ottimale','lineare','spline'];
const DEF_VIDEO={aspect:'16:9',customRatio:[16,9],fps:30,resolution:{preset:'1080p',w:1920,h:1080},audio:{enabled:false,source:'procedural',seed:7,volume:0.6,syncToWaypoints:true}};
const LIN=['dens','off','glow','light','el','relief','shin','irid']; // numerici dei colori: lineari
const clamp01=t=>t<0?0:t>1?1:t;
const isNum=v=>typeof v==='number'&&isFinite(v);
const clone=o=>JSON.parse(JSON.stringify(o));
function deepEq(a,b){
 if(a===b)return true;
 if(typeof a!=='object'||typeof b!=='object'||!a||!b)return false;
 if(Array.isArray(a)!==Array.isArray(b))return false;
 const ka=Object.keys(a),kb=Object.keys(b);
 if(ka.length!==kb.length)return false;
 for(const k of ka)if(!deepEq(a[k],b[k]))return false;
 return true;
}

/* ---------- aritmetica dei centri: BigInt a virgola fissa 10^-K (ripiego: double) ---------- */
const N=HAS_BIG?{
 parse(s,K){
  s=String(s).trim().replace(',','.');
  const m=/^([+-]?)(\d*)(?:\.(\d*))?(?:[eE]([+-]?\d+))?$/.exec(s);
  if(!m||(m[2]===''&&(m[3]===undefined||m[3]==='')))return null;
  let ip=m[2]||'0',fp=m[3]||'',e=m[4]?parseInt(m[4],10):0;
  if(Math.abs(e)>400)return null;
  if(e>0){const mv=Math.min(e,fp.length);ip+=fp.slice(0,mv);fp=fp.slice(mv);if(e>mv)ip+='0'.repeat(e-mv);}
  else if(e<0){const t=-e;if(ip.length>=t){fp=ip.slice(ip.length-t)+fp;ip=ip.slice(0,ip.length-t)||'0';}else{fp='0'.repeat(t-ip.length)+ip+fp;ip='0';}}
  fp=fp.length>=K?fp.slice(0,K):fp+'0'.repeat(K-fp.length);
  const v=BigInt(ip+fp);return m[1]==='-'?-v:v;
 },
 fmt(x,K){
  const neg=x<0n;if(neg)x=-x;
  let s=x.toString();if(s.length<=K)s='0'.repeat(K-s.length+1)+s;
  let ip=s.slice(0,s.length-K),fp=s.slice(s.length-K).replace(/0+$/,'');
  return (neg&&(ip!=='0'||fp)?'-':'')+ip+(fp?'.'+fp:'');
 },
 sub:(a,b)=>a-b,add:(a,b)=>a+b,
 zero:0n,
 toNum(a,K){ // a·10^-K come double (K<=300)
  if(a===0n)return 0;
  const neg=a<0n;if(neg)a=-a;
  const s=a.toString(),dig=s.length;
  const m=parseFloat(s.slice(0,17)+'e'+(dig-Math.min(17,dig)-K));
  return neg?-m:m;
 },
 fromNum(d,K){ // double -> fisso (17 cifre significative)
  if(!isFinite(d)||d===0)return 0n;
  return N.parse(d.toExponential(16),K)||0n;
 },
 mulf(a,f){ // a·f con f double (anche molto piccolo: mantissa a 53 bit + esponente)
  if(a===0n||f===0||!isFinite(f))return 0n;
  const neg=f<0;if(neg)f=-f;
  if(f<1e-300)return 0n;
  let e=Math.floor(Math.log2(f))+1,mant=f/Math.pow(2,Math.max(-1000,Math.min(1000,e)));
  if(e<-1000)mant=f*Math.pow(2,1000)/Math.pow(2,e+1000);
  const mi=BigInt(Math.round(mant*9007199254740992)); // 2^53
  const sh=53-e;let r=sh>=0?(a*mi)>>BigInt(sh):(a*mi)<<BigInt(-sh);
  return neg?-r:r;
 }
}:{
 parse(s){const v=parseFloat(String(s).replace(',','.'));return isFinite(v)?v:null;},
 fmt:x=>String(x),sub:(a,b)=>a-b,add:(a,b)=>a+b,zero:0,toNum:a=>a,fromNum:d=>d,mulf:(a,f)=>a*f
};
function kFor(span){return Math.max(18,Math.ceil(-Math.log10(Math.max(MIN_SPAN,span)))+18);}

/* ---------- easing e curve ---------- */
function easeFG(name,t){ // f = progresso, g = 1-f (accurato agli estremi: gli easing sono simmetrici)
 const e=EASINGS[name]||EASINGS.inOutCubic;t=clamp01(t);return [e(t),e(1-t)];
}
const lc=x=>{x=Math.abs(x);return x+Math.log1p(Math.exp(-2*x))-Math.LN2;}; // ln cosh
const ls=x=>x+Math.log(-Math.expm1(-2*x))-Math.LN2; // ln sinh, x>0
/* Percorso ottimale van Wijk–Nuij (2003), rho = sqrt2. u = distanza lungo la retta, w = larghezza (qui: span).
   b_i=(w1²-w0²+(-1)^i rho⁴d²)/(2 w_i rho² d), r_i=asinh(-b_i), S=(r1-r0)/rho,
   w(s)=w0 cosh r0/cosh(rho s+r0), u(s)=(w0/rho²)[cosh r0 tanh(rho s+r0)-sinh r0].
   Frazione di pan f=u(s)/d=sinh(rho s)cosh r1/(cosh(rho s+r0) sinh(rho S)) e complemento
   g=1-f=cosh r0 sinh(rho(S-s))/(cosh(rho s+r0) sinh(rho S)): niente cancellazioni (sono calcolati in log). */
function vwSetup(w0,w1,d){
 if(!(d>1e-12*Math.min(w0,w1)))return null;
 const R2=RHO*RHO,R4=R2*R2,dd=d;
 const b0=(w1*w1-w0*w0+R4*dd*dd)/(2*w0*R2*dd),b1=(w1*w1-w0*w0-R4*dd*dd)/(2*w1*R2*dd);
 const r0=-Math.asinh(b0),r1=-Math.asinh(b1),S=(r1-r0)/RHO;
 if(!(S>1e-9)||!isFinite(S)||!isFinite(r0)||!isFinite(r1))return null;
 return {w0,r0,r1,S};
}
function vwAt(P,fp){ // fp in [0,1] -> {w,f,g}
 const s=fp*P.S,b=RHO*s+P.r0,lw=Math.log(P.w0)+lc(P.r0)-lc(b);
 let f,g;
 if(s<=0){f=0;g=1;}
 else if(s>=P.S){f=1;g=0;}
 else{
  const den=lc(b)+ls(RHO*P.S);
  f=Math.exp(ls(RHO*s)+lc(P.r1)-den);
  g=Math.exp(lc(P.r0)+ls(RHO*(P.S-s))-den);
 }
 return {w:Math.exp(lw),f:Math.min(1,f),g:Math.min(1,g)};
}
function crOff(p0,p1,p2,p3,t){ // Catmull-Rom uniforme, p1 = origine locale (0): offset a t in [0,1] tra p1 e p2
 const t2=t*t,t3=t2*t;
 return 0.5*((2*p1)+(-p0+p2)*t+(2*p0-5*p1+4*p2-p3)*t2+(-p0+3*p1-3*p2+p3)*t3);
}

/* ---------- stati delle tappe ---------- */
function pilotId(trip){const a=trip.base&&trip.base.active;return Number.isInteger(+a)&&+a>=0?+a:0;}
function pilotView(st,pid){const vs=st.views||[];return vs.find(v=>+v.id===pid)||vs[0];}
function applyDiff(base,diff,pid){
 const o=Object.assign({},base);
 diff=diff||{};
 for(const k of Object.keys(diff)){
  const v=diff[k];
  if(k==='views'){
   if(!Array.isArray(v))continue;
   const pe=v.find(e=>e&&(e.id==null||+e.id===pid));
   if(!pe)continue;
   o.views=(base.views||[]).map(w=>(+w.id===pid)?Object.assign({},w,{cx:pe.cx!=null?pe.cx:w.cx,cy:pe.cy!=null?pe.cy:w.cy,span:pe.span!=null?pe.span:w.span,rot:pe.rot!=null?pe.rot:w.rot}):w);
  }else if(k==='P'){
   o.P=(diff.fam&&diff.fam!==base.fam)?Object.assign({},v):Object.assign({},base.P,v);
  }else if(v===null)delete o[k];
  else o[k]=v;
 }
 if(diff.fam&&diff.fam!==base.fam&&diff.P===undefined)o.P={};
 return o;
}
function tappaState(trip,i){return applyDiff(trip.base,trip.tappe[i].diff,pilotId(trip));}

/* ---------- linea del tempo ---------- */
function timeline(trip){
 const seg=[];let t=0;
 trip.tappe.forEach((tp,i)=>{
  if(i>0&&tp.durata>0){seg.push({kind:'tratta',i,t0:t,t1:t+tp.durata});t+=tp.durata;}
  if(tp.pausa>0){seg.push({kind:'pausa',i,t0:t,t1:t+tp.pausa});t+=tp.pausa;}
 });
 return {seg,T:t};
}
function duration(trip){return trip&&trip.tappe&&trip.tappe.length?timeline(trip).T:0;}
function where(trip,t){
 const n=trip.tappe.length;if(!n)return {i:-1,fase:'vuoto',f:0,t:0,T:0};
 const {seg,T}=timeline(trip);t=Math.max(0,Math.min(T,+t||0));
 for(const s of seg)if(t<s.t1)return {i:s.i,fase:s.kind,f:(t-s.t0)/(s.t1-s.t0),t,T,seg:s};
 return {i:n-1,fase:'fine',f:1,t,T,seg:null};
}

/* ---------- interpolazione ---------- */
function lerpN(a,b,f,g){return f<0.5?a+(b-a)*f:b-(b-a)*g;}
function hex2rgb(h){return [parseInt(h.slice(1,3),16),parseInt(h.slice(3,5),16),parseInt(h.slice(5,7),16)];}
const isHex=h=>typeof h==='string'&&/^#[0-9a-fA-F]{6}$/.test(h);
function lerpHex(a,b,f){
 const A=hex2rgb(a),B=hex2rgb(b);
 return '#'+A.map((x,k)=>Math.round(x+(B[k]-x)*f).toString(16).padStart(2,'0')).join('');
}
function centerAt(route,fp,fg,geom,K){
 // restituisce [cx,cy] come stringhe decimali; vicino a ciascun estremo si somma/sottrae lo scarto piccolo (nessuna perdita di cifre)
 const {c0,c1,vw}=geom;
 let f=fp,g=fg;
 if(route==='ottimale'&&vw){const a=vwAt(vw,fp);f=a.f;g=a.g;}
 const out=[];
 for(let ax=0;ax<2;ax++){
  const a=c0[ax],b=c1[ax],D=N.sub(b,a);
  let v;
  if(route==='spline'){
   const P=geom.ctrl[ax];
   v=f<0.5?N.add(a,N.fromNum(crOff(P.a0[0],P.a0[1],P.a0[2],P.a0[3],f),K)):N.add(b,N.fromNum(crOff(P.a1[0],P.a1[1],P.a1[2],P.a1[3],g),K));
  }else v=f<0.5?N.add(a,N.mulf(D,f)):N.sub(b,N.mulf(D,g));
  out.push(N.fmt(v,K));
 }
 return out;
}
function splineCtrl(trip,i,c0,c1,K,pid){ // punti di controllo come double relativi all'estremo piu' vicino
 // punti: p_{i-2}, p_{i-1}=c0, p_i=c1, p_{i+1}; riflessione agli estremi. Relativi a c0 e a c1, in double.
 const cOf=j=>{const st=tappaState(trip,j),v=pilotView(st,pid)||{};const x=N.parse(v.cx,K),y=N.parse(v.cy,K);return [x===null?N.zero:x,y===null?N.zero:y];};
 const n=trip.tappe.length;
 const res=[];
 for(let ax=0;ax<2;ax++){
  const pm=i-2>=0?cOf(i-2)[ax]:null,pp=i+1<n?cOf(i+1)[ax]:null;
  const A=c0[ax],B=c1[ax];
  const m2=pm===null?N.sub(N.add(A,A),B):pm,p2=pp===null?N.sub(N.add(B,B),A):pp;
  const rel=(O,x)=>N.toNum(N.sub(x,O),K);
  // verso f<.5: origine c0, ordine (m2,A,B,p2)
  const a0=[rel(A,m2),0,rel(A,B),rel(A,p2)];
  // verso f>=.5: curva percorsa al contrario dall'estremo c1 (tau=g): ordine (p2,B,A,m2), origine c1
  const a1=[rel(B,p2),0,rel(B,A),rel(B,m2)];
  res.push({a0,a1});
 }
 return res;
}

function travelToState(trip,t,opts){
 opts=opts||{};
 const n=trip.tappe.length;
 if(!n)return clone(trip.base);
 const w=where(trip,t),pid=pilotId(trip);
 if(w.fase==='fine'||w.fase==='pausa'){
  const st=tappaState(trip,w.i);return clone(st);
 }
 // tratta verso la tappa i, partendo da i-1
 const i=w.i,tp=trip.tappe[i],S0=tappaState(trip,i-1),S1=tappaState(trip,i);
 const [fp,fg]=easeFG(tp.easing,w.f);
 const out=clone(S0);
 const f=fp,g=fg;
 const v0=pilotView(S0,pid)||{},v1=pilotView(S1,pid)||{};
 const sp0=Math.max(MIN_SPAN,+v0.span>0?+v0.span:3),sp1=Math.max(MIN_SPAN,+v1.span>0?+v1.span:3);
 const K=kFor(Math.min(sp0,sp1));
 const pz=s=>{const p=N.parse(s,K);return p===null?N.zero:p;};
 const c0=[pz(v0.cx),pz(v0.cy)],c1=[pz(v1.cx),pz(v1.cy)];
 const dx=N.toNum(N.sub(c1[0],c0[0]),K),dy=N.toNum(N.sub(c1[1],c0[1]),K),d=Math.hypot(dx,dy);
 const route=ROTTE.includes(tp.rotta)?tp.rotta:'ottimale';
 let vw=null,span,cen;
 if(route==='ottimale')vw=vwSetup(sp0,sp1,d);
 const geom={c0,c1,vw};
 if(route==='spline')geom.ctrl=splineCtrl(trip,i,c0,c1,K,pid);
 if(f<=0){cen=[v0.cx,v0.cy];span=+v0.span;}
 else if(g<=0){cen=[v1.cx,v1.cy];span=+v1.span;}
 else{
  cen=centerAt(route==='ottimale'&&!vw?'lineare':route,fp,fg,geom,K);
  span=(route==='ottimale'&&vw)?vwAt(vw,fp).w:Math.exp(Math.log(sp0)+(Math.log(sp1)-Math.log(sp0))*f);
  span=Math.max(span,MIN_SPAN);
 }
 const pv=(out.views||[]).find(x=>+x.id===pid)||out.views[0];
 pv.cx=cen[0];pv.cy=cen[1];pv.span=span;pv.rot=0;
 // numerici lineari dei colori
 for(const k of LIN)if(isNum(S0[k])&&isNum(S1[k]))out[k]=lerpN(S0[k],S1[k],f,g);
 if(isNum(S0.az)&&isNum(S1.az)){ // azimut: arco piu' corto
  let da=((S1.az-S0.az)%360+540)%360-180;out.az=((S0.az+da*f)%360+360)%360;
 }
 if(isNum(S0.iterBase)&&isNum(S1.iterBase))out.iterBase=Math.round(lerpN(S0.iterBase,S1.iterBase,f,g));
 {const a0=isNum(S0.alpha)?S0.alpha:1,a1=isNum(S1.alpha)?S1.alpha:1;
  if(S0.alpha!==undefined||S1.alpha!==undefined)out.alpha=Math.round(lerpN(a0,a1,f,g)*1000)/1000;
  const s0=isNum(S0.stripeS)?S0.stripeS:5,s1=isNum(S1.stripeS)?S1.stripeS:5;
  if(S0.stripeS!==undefined||S1.stripeS!==undefined)out.stripeS=Math.round(lerpN(s0,s1,f,g));}
 if(isHex(S0.incol)&&isHex(S1.incol))out.incol=lerpHex(S0.incol,S1.incol,f);
 // famiglia e parametri
 const sameFam=S0.fam===S1.fam,late=f>=0.5;
 if(sameFam){
  const P={},keys=new Set(Object.keys(S0.P||{}).concat(Object.keys(S1.P||{})));
  for(const k of keys){
   const a=(S0.P||{})[k],b=(S1.P||{})[k];
   if(isNum(a)&&isNum(b)){
    const kind=opts.paramKind?opts.paramKind(S0.fam,k):'num';
    if(kind==='disc')P[k]=late?b:a;
    else{const x=lerpN(a,b,f,g);P[k]=kind==='int'?Math.round(x):x;}
   }else P[k]=late?(b!==undefined?b:a):(a!==undefined?a:b);
  }
  out.P=P;
 }else{
  out.fam=late?S1.fam:S0.fam;out.P=clone(late?(S1.P||{}):(S0.P||{}));
 }
 // discreti: cambiano a meta' tratta
 for(const k of ['pal','mode','inmode','auto','qual','src','levels','newton','grid','custom','profile']){
  if(k==='custom'&&Array.isArray(S0.custom)&&Array.isArray(S1.custom)&&S0.pal===S1.pal){
   out.custom=S0.custom.map((c,j)=>isHex(c)&&isHex(S1.custom[j])?lerpHex(c,S1.custom[j],f):c);continue;
  }
  const src=late?S1:S0;
  if(src[k]===undefined)delete out[k];else out[k]=clone(src[k]);
 }
 // c di Julia ad alta precisione: valido solo ai fotogrammi chiave
 delete out.chp;
 out.layout=String((out.views||[]).length);out.active=pid;
 return out;
}

/* ---------- diff, normalizzazione, JSON ---------- */
function diffState(base,cur,pid){
 const d={};
 const keys=new Set(Object.keys(base).concat(Object.keys(cur)));
 for(const k of keys){
  if(k==='v'||k==='layout'||k==='active'||k==='profile'||k==='views'||k==='P')continue;
  if(!deepEq(base[k],cur[k]))d[k]=cur[k]===undefined?null:clone(cur[k]);
 }
 if(cur.fam===base.fam){
  const P={};for(const k of Object.keys(cur.P||{}))if(!deepEq((base.P||{})[k],cur.P[k]))P[k]=cur.P[k];
  if(Object.keys(P).length)d.P=P;
 }else d.P=clone(cur.P||{});
 const bv=pilotView(base,pid),cv=pilotView(cur,pid);
 if(bv&&cv&&(String(bv.cx)!==String(cv.cx)||String(bv.cy)!==String(cv.cy)||+bv.span!==+cv.span||(+bv.rot||0)!==(+cv.rot||0)))
  d.views=[{cx:String(cv.cx),cy:String(cv.cy),span:+cv.span,rot:+cv.rot||0}];
 return d;
}
function cleanNum(v,lo,hi,def){v=+v;return isFinite(v)?Math.min(hi,Math.max(lo,v)):def;}
function normTappa(t,i){
 t=t&&typeof t==='object'?t:{};
 const o={nome:String(t.nome!=null?t.nome:'Tappa '+(i+1)).slice(0,80),
  durata:cleanNum(t.durata,0,MAX_DUR,i===0?0:4),pausa:cleanNum(t.pausa,0,MAX_DUR,0.5),
  easing:EASINGS[t.easing]?t.easing:'inOutCubic',rotta:ROTTE.includes(t.rotta)?t.rotta:'ottimale',diff:{}};
 const d=t.diff&&typeof t.diff==='object'&&!Array.isArray(t.diff)?t.diff:{};
 for(const k of Object.keys(d)){
  if(k==='views'){
   if(!Array.isArray(d.views))continue;
   const vs=[];
   for(const e of d.views){
    if(!e||typeof e!=='object')continue;
    const w={};
    if(e.id!=null&&Number.isInteger(+e.id))w.id=+e.id;
    if(e.cx!=null&&N.parse(e.cx,20)!==null)w.cx=typeof e.cx==='number'?e.cx:String(e.cx);
    if(e.cy!=null&&N.parse(e.cy,20)!==null)w.cy=typeof e.cy==='number'?e.cy:String(e.cy);
    if(+e.span>0)w.span=Math.max(MIN_SPAN,+e.span);
    if(e.rot!=null&&isFinite(+e.rot))w.rot=+e.rot;
    vs.push(w);
   }
   if(vs.length)o.diff.views=vs;
  }else o.diff[k]=clone(d[k]);
 }
 const fx=t.fx&&typeof t.fx==='object'?t.fx:{};
 o.fx={spirale:cleanNum(fx.spirale,0,1,0),dissolvenza:cleanNum(fx.dissolvenza,0,1,0)};
 return o;
}
/* ---------- 2.1.0 · form factor (videoConfig) e riancoraggio ---------- */
const ASPECTS=['16:9','16:10','21:9','9:16','4:3','1:1','custom'],FPS=[24,30,60],RES={'480p':480,'720p':720,'1080p':1080,'1440p':1440,'2160p':2160};
function aspectOf(vc){ // larghezza/altezza del formato di destinazione
 if(vc&&ASPECTS.includes(vc.aspect)&&vc.aspect!=='custom'){const q=vc.aspect.split(':');return +q[0]/+q[1];}
 const c=vc&&vc.customRatio;
 if(Array.isArray(c)&&+c[0]>0&&+c[1]>0){const r=+c[0]/+c[1];if(r>=0.1&&r<=10)return r;}
 return 16/9;
}
const even=x=>Math.max(2,2*Math.round(x/2));
function resDims(vc){ // «lato corto» = preset (1080p: 1920x1080 in orizzontale, 1080x1920 in verticale)
 const r=vc&&vc.resolution;
 if(r&&r.preset==='custom'&&+r.w>=16&&+r.h>=16)return [even(+r.w),even(+r.h)];
 const a=aspectOf(vc),sh=RES[r&&r.preset]||1080;
 return a>=1?[even(sh*a),even(sh)]:[even(sh),even(sh/a)];
}
function normVC(v){ // valida un videoConfig: campi non validi tornano al predefinito; l'audio (e campi futuri) passano invariati
 const o=clone(DEF_VIDEO);
 if(!v||typeof v!=='object'||Array.isArray(v))return o;
 if(ASPECTS.includes(v.aspect))o.aspect=v.aspect;
 const c=v.customRatio;
 if(Array.isArray(c)&&isNum(+c[0])&&isNum(+c[1])&&+c[0]>0&&+c[1]>0){const r=+c[0]/+c[1];if(r>=0.1&&r<=10)o.customRatio=[Math.round(+c[0]*1e4)/1e4,Math.round(+c[1]*1e4)/1e4];}
 if(FPS.includes(+v.fps))o.fps=+v.fps;
 const r=v.resolution;
 if(r&&typeof r==='object'){
  if(RES[r.preset])o.resolution.preset=r.preset;
  else if(+r.w>=16&&+r.w<=8192&&+r.h>=16&&+r.h<=8192)o.resolution={preset:'custom',w:even(+r.w),h:even(+r.h)};
 }
 if(o.resolution.preset!=='custom'){const d=resDims(o);o.resolution.w=d[0];o.resolution.h=d[1];}
 if(v.audio&&typeof v.audio==='object'&&!Array.isArray(v.audio))o.audio=Object.assign(o.audio,clone(v.audio));
 for(const k of Object.keys(v))if(!(k in o))o[k]=clone(v[k]); // campi di release successive
 return o;
}
function refit(trip,vc,rule){ // riancora le tappe a un nuovo form factor; span = altezza del Safe Frame, centro invariato
 const nv=normVC(vc),r=aspectOf(trip.videoConfig)/aspectOf(nv); // r = larghezza vecchia / nuova a parita' di altezza
 const f=rule==='altezza'?1:rule==='larghezza'?r:Math.max(1,r);
 const abs=absStates(trip).map(clone),pid=pilotId(trip);
 abs.forEach(st=>{const v=pilotView(st,pid);if(v&&+v.span>0)v.span=Math.max(MIN_SPAN,+v.span*f);});
 trip.videoConfig=nv;canon(trip,abs);
 return {trip,factor:f};
}
function normalize(obj){
 try{
  if(!obj||typeof obj!=='object'||Array.isArray(obj))return {ok:false,error:'Viaggio non valido'};
  if(obj.v!==1)return {ok:false,error:'Versione viaggio non supportata (v='+(obj.v!=null?obj.v:'?')+')'};
  const b=obj.base;
  if(!b||typeof b!=='object'||b.v!==1||typeof b.fam!=='string'||!Array.isArray(b.views)||!b.views.length)return {ok:false,error:'Viaggio: «base» deve essere uno stato completo (v:1, fam, views)'};
  if(!Array.isArray(obj.tappe))return {ok:false,error:'Viaggio: «tappe» deve essere una lista'};
  if(obj.tappe.length>MAX_TAPPE)return {ok:false,error:'Viaggio: massimo '+MAX_TAPPE+' tappe'};
  const vc=normVC(obj.videoConfig);
  const trip={v:1,nome:String(obj.nome!=null?obj.nome:'Viaggio').slice(0,80),videoConfig:vc,base:clone(b),tappe:obj.tappe.map(normTappa)};
  return {ok:true,trip};
 }catch(e){return {ok:false,error:'Viaggio non valido'};}
}
function create(base,nome){return {v:1,nome:nome||'Viaggio',videoConfig:clone(DEF_VIDEO),base:clone(base),tappe:[]};}
function addTappa(trip,cur,nome){ // aggiunge lo stato corrente; la prima tappa fissa la base se il viaggio e' vuoto
 const pid=pilotId(trip),i=trip.tappe.length;
 const t={nome:nome||'Tappa '+(i+1),durata:i===0?0:4,pausa:0.5,easing:'inOutCubic',rotta:'ottimale',diff:i===0?{}:diffState(trip.base,cur,pid),fx:{spirale:0,dissolvenza:0}};
 if(i===0){trip.base=clone(cur);}
 trip.tappe.push(normTappa(t,i));
 return trip;
}
function toJSON(trip,pretty){return JSON.stringify(trip,null,pretty?2:0);}
function fromJSON(text){
 let o;try{o=JSON.parse(text);}catch(e){return {ok:false,error:'JSON non valido'};}
 return normalize(o);
}
function compact(trip){ // toglie i campi uguali al predefinito (normalize li ripristina)
 const c=clone(trip);
 if(deepEq(c.videoConfig,DEF_VIDEO))delete c.videoConfig;
 c.tappe.forEach((t,i)=>{
  if(t.easing==='inOutCubic')delete t.easing;if(t.rotta==='ottimale')delete t.rotta;
  if(t.fx&&!t.fx.spirale&&!t.fx.dissolvenza)delete t.fx;
  if(!Object.keys(t.diff).length)delete t.diff;
  if(t.nome==='Tappa '+(i+1))delete t.nome;
 });
 return c;
}

/* ---------- link ?t= (prefisso d. = deflate+base64url, j. = JSON puro base64url) ---------- */
function b64enc(bytes){let bin='';for(let i=0;i<bytes.length;i++)bin+=String.fromCharCode(bytes[i]);return btoa(bin).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');}
function b64dec(s){s=s.replace(/-/g,'+').replace(/_/g,'/');while(s.length%4)s+='=';const bin=atob(s),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);return u;}
async function pipe(bytes,stream){
 const w=stream.writable.getWriter();w.write(bytes).catch(()=>{});w.close().catch(()=>{}); // gli errori di flusso arrivano da readable (catturati dal chiamante)
 return new Uint8Array(await new Response(stream.readable).arrayBuffer());
}
async function encode(trip){
 const raw=new TextEncoder().encode(JSON.stringify(compact(trip)));
 if(typeof CompressionStream==='function'){
  try{const z=await pipe(raw,new CompressionStream('deflate'));return 'd.'+b64enc(z);}catch(e){}
 }
 return 'j.'+b64enc(raw);
}
async function decode(s){
 try{
  s=String(s||'').trim();
  const pre=s.slice(0,2),body=s.slice(2);
  let bytes=b64dec(body);
  if(pre==='d.'){
   if(typeof DecompressionStream!=='function')return {ok:false,error:'Link compresso: questo browser non supporta la decompressione'};
   bytes=await pipe(bytes,new DecompressionStream('deflate'));
  }else if(pre!=='j.')return {ok:false,error:'Link viaggio non riconosciuto'};
  return fromJSON(new TextDecoder().decode(bytes));
 }catch(e){return {ok:false,error:'Link viaggio non valido'};}
}
/* ---------- 2.0.5 · editor delle tappe: operazioni pure sull'elenco ---------- */
function arrival(trip,i){ // istante in cui si raggiunge la tappa i (inizio della sua pausa)
 let t=0;
 for(let j=0;j<=i&&j<trip.tappe.length;j++){const tp=trip.tappe[j];if(j>0&&tp.durata>0)t+=tp.durata;if(j<i&&tp.pausa>0)t+=tp.pausa;}
 return t;
}
function absStates(trip){return trip.tappe.map((_,i)=>tappaState(trip,i));}
function canon(trip,abs){ // base = stato della prima tappa; diff di tutte le altre rispetto ad essa
 if(!trip.tappe.length)return trip;
 abs=abs||absStates(trip);
 trip.base=clone(abs[0]);
 const pid=pilotId(trip);
 trip.tappe.forEach((t,j)=>{t.diff=j===0?{}:diffState(trip.base,abs[j],pid);});
 return trip;
}
function fixFirst(trip){if(trip.tappe.length)trip.tappe[0].durata=0;return trip;}
function insertTappa(trip,idx,cur,nome){
 const n=trip.tappe.length;
 if(!n)return addTappa(trip,cur,nome);
 idx=Math.max(1,Math.min(n,idx|0));
 trip.tappe.splice(idx,0,normTappa({nome:nome||'Tappa '+(n+1),durata:4,pausa:0.5,easing:'inOutCubic',rotta:'ottimale',diff:diffState(trip.base,cur,pilotId(trip)),fx:{spirale:0,dissolvenza:0}},idx));
 return trip;
}
function duplicateTappa(trip,i){
 const c=clone(trip.tappe[i]);c.nome=(c.nome+' (copia)').slice(0,80);if(!(c.durata>0))c.durata=4;
 trip.tappe.splice(i+1,0,c);return trip;
}
function removeTappa(trip,i){
 const abs=(i===0&&trip.tappe.length>1)?absStates(trip):null;
 trip.tappe.splice(i,1);
 if(abs){abs.splice(0,1);canon(trip,abs);}
 return fixFirst(trip);
}
function moveTappa(trip,i,j){
 const n=trip.tappe.length;
 if(i===j||i<0||j<0||i>=n||j>=n)return trip;
 const abs=(i===0||j===0)?absStates(trip):null,t=trip.tappe.splice(i,1)[0];
 trip.tappe.splice(j,0,t);
 if(abs){const a=abs.splice(i,1)[0];abs.splice(j,0,a);canon(trip,abs);}
 if(i===0&&!(t.durata>0))t.durata=4;
 return fixFirst(trip);
}
function updateTappa(trip,i,cur){ // sostituisce lo stato della tappa i con quello corrente
 if(i>0){trip.tappe[i].diff=diffState(trip.base,cur,pilotId(trip));return trip;}
 const abs=absStates(trip);abs[0]=clone(cur);return canon(trip,abs);
}
function setField(trip,i,f,v){
 const t=trip.tappe[i];if(!t)return trip;
 if(f==='nome'){v=String(v).trim().slice(0,80);t.nome=v||'Tappa '+(i+1);}
 else if(f==='durata'||f==='pausa')t[f]=cleanNum(v,0,MAX_DUR,t[f]);
 else if(f==='easing'&&EASINGS[v])t.easing=v;
 else if(f==='rotta'&&ROTTE.includes(v))t.rotta=v;
 return i===0?fixFirst(trip):trip;
}
function pathSamples(trip,per){ // traiettoria del centro (stringhe decimali): una polilinea per tratta, senza easing; centers = centro di ogni tappa
 const n=trip.tappe.length,pid=pilotId(trip),legs=[],centers=[];let minSpan=Infinity;
 for(let i=0;i<n;i++){const v=pilotView(tappaState(trip,i),pid)||{};minSpan=Math.min(minSpan,+v.span>0?+v.span:3);centers.push([String(v.cx!=null?v.cx:0),String(v.cy!=null?v.cy:0)]);}
 for(let i=1;i<n;i++){
  const tp=trip.tappe[i],v0=pilotView(tappaState(trip,i-1),pid)||{},v1=pilotView(tappaState(trip,i),pid)||{};
  const sp0=Math.max(MIN_SPAN,+v0.span>0?+v0.span:3),sp1=Math.max(MIN_SPAN,+v1.span>0?+v1.span:3),K=kFor(Math.min(sp0,sp1));
  const pz=x=>{const p=N.parse(x,K);return p===null?N.zero:p;};
  const c0=[pz(v0.cx),pz(v0.cy)],c1=[pz(v1.cx),pz(v1.cy)];
  const d=Math.hypot(N.toNum(N.sub(c1[0],c0[0]),K),N.toNum(N.sub(c1[1],c0[1]),K));
  const route=ROTTE.includes(tp.rotta)?tp.rotta:'ottimale',vw=route==='ottimale'?vwSetup(sp0,sp1,d):null,geom={c0,c1,vw};
  if(route==='spline')geom.ctrl=splineCtrl(trip,i,c0,c1,K,pid);
  const pts=[centers[i-1]];
  for(let k=1;k<per;k++){const fp=k/per;pts.push(centerAt(route==='ottimale'&&!vw?'lineare':route,fp,1-fp,geom,K));}
  pts.push(centers[i]);legs.push(pts);
 }
 return {legs,centers,minSpan:isFinite(minSpan)?minSpan:3};
}
return {aspectOf,resDims,normVC,refit,ASPECTS,FPS,RES,arrival,pathSamples,insertTappa,duplicateTappa,removeTappa,moveTappa,updateTappa,setField,travelToState,where,duration,timeline,tappaState,diffState,normalize,create,addTappa,toJSON,fromJSON,compact,encode,decode,pilotId,
 _vwSetup:vwSetup,_vwAt:vwAt,_N:N,EASINGS,ROTTE,DEF_VIDEO,MIN_SPAN};
})();
