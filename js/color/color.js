import {$, S} from '../core/core.js';
import {FAM, POLYS} from '../data/families.js';
import {PALS} from '../data/palettes.js';
import {legendSync} from '../view/legend.js';
import {PROF, profChartsDraw} from '../view/profile.js';

/* ---------- palette ---------- */
export function hex(h){return [parseInt(h.slice(1,3),16)/255,parseInt(h.slice(3,5),16)/255,parseInt(h.slice(5,7),16)/255];}

export const LUTN=1024;
export let LUT=new Float32Array(LUTN*3);
export let LUTVER=1;

/* ---------- OKLCH (funzioni pure) ---------- */
function srgbToOklch(r,g,b){
 const lin=v=>v<=0.04045?v/12.92:Math.pow((v+0.055)/1.055,2.4);
 const R=lin(r),G=lin(g),B=lin(b);
 const l=Math.cbrt(0.4122214708*R+0.5363325363*G+0.0514459929*B),
       m=Math.cbrt(0.2119034982*R+0.6806995451*G+0.1073969566*B),
       q=Math.cbrt(0.0883024619*R+0.2817188376*G+0.6299787005*B);
 const L=0.2104542553*l+0.7936177850*m-0.0040720468*q,
       A=1.9779984951*l-2.4285922050*m+0.4505937099*q,
       Bk=0.0259040371*l+0.7827717662*m-0.8086757660*q;
 let H=Math.atan2(Bk,A)*180/Math.PI;if(H<0)H+=360;
 return [L,Math.hypot(A,Bk),H];
}

function oklchToLinear(L,C,H){
 const h=H*Math.PI/180,A=C*Math.cos(h),Bk=C*Math.sin(h);
 const l=L+0.3963377774*A+0.2158037573*Bk,m=L-0.1055613458*A-0.0638541728*Bk,q=L-0.0894841775*A-1.2914855480*Bk;
 const l3=l*l*l,m3=m*m*m,q3=q*q*q;
 return [4.0767416621*l3-3.3077115913*m3+0.2309699292*q3,
        -1.2684380046*l3+2.6097574011*m3-0.3413193965*q3,
        -0.0041960863*l3-0.7034186147*m3+1.7076147010*q3];
}

function oklchToSrgb(L,C,H){
 L=Math.min(1,Math.max(0,L));C=Math.max(0,C);
 const inG=a=>a[0]>=-1e-5&&a[0]<=1+1e-5&&a[1]>=-1e-5&&a[1]<=1+1e-5&&a[2]>=-1e-5&&a[2]<=1+1e-5;
 let a=oklchToLinear(L,C,H);
 if(!inG(a)){ // gamut clipping morbido: riduce il chroma, con L e H fissi
  let lo=0,hi=C;for(let i=0;i<24;i++){const mid=(lo+hi)/2;if(inG(oklchToLinear(L,mid,H)))lo=mid;else hi=mid;}
  a=oklchToLinear(L,lo,H);
 }
 const enc=v=>{v=Math.min(1,Math.max(0,v));return v<=0.0031308?12.92*v:1.055*Math.pow(v,1/2.4)-0.055;};
 return [enc(a[0]),enc(a[1]),enc(a[2])];
}

export function buildLUT(){
 const P=PALS[S.pal], n=P.c.length, pos=P.pos||P.c.map((_,i)=>i/n);
 const K=P.c.map(h=>srgbToOklch.apply(null,hex(h))),ch=K.map(k=>k[1]>=1e-4);
 K.forEach((k,i)=>{ // i colori acromatici ereditano la tinta dal vicino cromatico più prossimo (ciclico)
  if(ch[i])return;let hh=0;
  for(let d=1;d<=n;d++){const j=(i+d)%n,q=(i-d+n)%n;if(ch[j]){hh=K[j][2];break;}if(ch[q]){hh=K[q][2];break;}}
  k[2]=hh;
 });
 for(let i=0;i<LUTN;i++){
  const t=i/LUTN; let a=n-1;
  for(let k=0;k<n;k++){if(pos[k]<=t)a=k;}
  const b=(a+1)%n, pa=pos[a], pb=b===0?1:pos[b];
  let f=(t-pa)/((pb-pa)||1); if(t<pa)f=0;
  f=0.5-0.5*Math.cos(Math.PI*Math.min(1,Math.max(0,f)));
  const A=K[a],B=K[b],dh=((B[2]-A[2]+540)%360)-180; // arco di tinta più breve
  const rgb=oklchToSrgb(A[0]+(B[0]-A[0])*f,A[1]+(B[1]-A[1])*f,A[2]+dh*f);
  LUT[i*3]=rgb[0];LUT[i*3+1]=rgb[1];LUT[i*3+2]=rgb[2];
 }
 const st=[];for(let i=0;i<=16;i++){const k=Math.floor(i/16*(LUTN-1))*3;st.push(`rgb(${LUT[k]*255|0},${LUT[k+1]*255|0},${LUT[k+2]*255|0})`);}
 $('palprev').style.background=`linear-gradient(90deg,${st.join(',')})`;
 LUTVER++; // 1.15.0: invalida la texture LUT dei backend GPU
 try{buildLAB();}catch(e){}
 try{legendSync();}catch(e){}
 try{if(PROF&&PROF.open)profChartsDraw();}catch(e){}
}

/* ---------- 1.10.0: fonte di fase (helper di colore) ---------- */
const LUTLAB=new Float32Array(LUTN*3);

function buildLAB(){ // LUT in OKLab, stessa indicizzazione di LUT: serve per mescolare due posizioni della stessa palette
 const lin=v=>v<=0.04045?v/12.92:Math.pow((v+0.055)/1.055,2.4);
 for(let i=0;i<LUTN;i++){
  const R=lin(LUT[i*3]),G=lin(LUT[i*3+1]),B=lin(LUT[i*3+2]);
  const l=Math.cbrt(0.4122214708*R+0.5363325363*G+0.0514459929*B),m=Math.cbrt(0.2119034982*R+0.6806995451*G+0.1073969566*B),q=Math.cbrt(0.0883024619*R+0.2817188376*G+0.6299787005*B);
  LUTLAB[i*3]=0.2104542553*l+0.7936177850*m-0.0040720468*q;
  LUTLAB[i*3+1]=1.9779984951*l-2.4285922050*m+0.4505937099*q;
  LUTLAB[i*3+2]=0.0259040371*l+0.7827717662*m-0.8086757660*q;
 }
}

function lutIdx3(t){let li=((t%1)+1)%1*LUTN|0;if(li>=LUTN)li=LUTN-1;return li*3;}

// posizione LUT (senza fase 'off') della fonte di fase per il valore ph in [0,1]. Fasi angolari: cicli interi (nessun taglio su theta = 0);
// stripe average: la densita' scala l'intervallo [0,1] della media; livelli 2: due colori fissi (meta' superiore/inferiore del piano di Im z).
export function phasePos(u,dens){
 if(S.src==='final'&&S.levels===2)return u<0.5?0.25:0.75;
 if(S.src==='stripe')return dens*u;
 return Math.max(1,Math.round(dens))*u;
}

// colore (r,g,b in 0..1, senza luminosita') mescolando in OKLab due posizioni della stessa LUT: tIt (iterazioni) e tPh (fase), peso al su tPh
function phaseColor(tIt,tPh,al,out){
 const a=lutIdx3(tIt),b=lutIdx3(tPh);
 if(al>=1){out[0]=LUT[b];out[1]=LUT[b+1];out[2]=LUT[b+2];return;}
 if(al<=0){out[0]=LUT[a];out[1]=LUT[a+1];out[2]=LUT[a+2];return;}
 const L=LUTLAB[a]+(LUTLAB[b]-LUTLAB[a])*al,A=LUTLAB[a+1]+(LUTLAB[b+1]-LUTLAB[a+1])*al,B=LUTLAB[a+2]+(LUTLAB[b+2]-LUTLAB[a+2])*al;
 const l=L+0.3963377774*A+0.2158037573*B,m=L-0.1055613458*A-0.0638541728*B,q=L-0.0894841775*A-1.2914855480*B,l3=l*l*l,m3=m*m*m,q3=q*q*q;
 const enc=v=>{v=v<0?0:v>1?1:v;return v<=0.0031308?12.92*v:1.055*Math.pow(v,1/2.4)-0.055;};
 out[0]=enc(4.0767416621*l3-3.3077115913*m3+0.2309699292*q3);
 out[1]=enc(-1.2684380046*l3+2.6097574011*m3-0.3413193965*q3);
 out[2]=enc(-0.0041960863*l3-0.7034186147*m3+1.7076147010*q3);
}

/* ---------- buffer e colorazione ---------- */
export function newBuf(W,H){const n=W*H;return {W,H,mu:new Float32Array(n),de:new Float32Array(n),tp:new Float32Array(n),tx:new Float32Array(n),kind:new Uint8Array(n),ph:new Float32Array(n),done:new Uint8Array(n),h:new Float32Array(n),t:new Float32Array(n),b:new Float32Array(n),fl:new Uint8Array(n),img:null,cv:null,cdf:null,max:0,s:1};}

export function buildCDF(B){
 const NB=2048, hgm=new Float64Array(NB); let lo=1e30,hi=-1e30,cnt=0;
 const n=B.W*B.H;
 for(let p=0;p<n;p++){if(!B.done[p]||B.kind[p]!==0)continue;const v=Math.log(1+B.mu[p]);if(v<lo)lo=v;if(v>hi)hi=v;}
 if(!(hi>lo)){B.cdf=null;return;}
 for(let p=0;p<n;p++){if(!B.done[p]||B.kind[p]!==0)continue;const v=Math.log(1+B.mu[p]);hgm[Math.min(NB-1,Math.floor((v-lo)/(hi-lo)*NB))]++;cnt++;}
 const cdf=new Float32Array(NB+1);let acc=0;for(let i=0;i<NB;i++){acc+=hgm[i];cdf[i+1]=acc/cnt;}
 B.cdf={cdf,lo,hi,NB};
}

export function colorize(B){
 const W=B.W,H=B.H,fam=S.fam,isNewton=fam==='newton',isIFS=fam==='ifs'||fam==='buddha'||fam==='strange'||fam==='bif'||fam==='geo',hasDE=FAM[fam].de;
 const dens=S.dens,off=S.off,res=H/700,glowW=3*S.glow*Math.max(0.5,res),stw=0.04*S.glow;
 const inc=hex(S.incol); let nroots=1; if(isNewton){const pp=POLYS[S.P.newton.poly];nroots=pp.c?pp.c.length-1:8;}
 const mu=B.mu,de=B.de,tp=B.tp,tx=B.tx,kind=B.kind,h=B.h,t=B.t,b=B.b,fl=B.fl;
 const DIV_KIND=254, SING_KIND=253; // divergenza rosso, singolarità magenta
 const nwc=isNewton&&S.nw?S.nw:{};
 const dvc=(nwc.divergenceColor?hex(nwc.divergenceColor).map(x=>Math.round(x*255)):[220,30,30]), sgc=(nwc.singularityColor?hex(nwc.singularityColor).map(x=>Math.round(x*255)):[220,40,200]);

 let lmax=1; if(isIFS){lmax=Math.log1p(B.max||1);}
 const cdf=B.cdf;
 // 1.10.0: con fonte 'Iterazioni' (o famiglie senza caps.phase) PHON e' falso e il percorso e' identico al precedente
 const PHON=!!(B.ph&&!isIFS&&!isNewton&&FAM[fam].caps&&FAM[fam].caps.phase&&S.src&&S.src!=='iter'),PHA=Math.min(1,Math.max(0,+S.alpha)),phB=B.ph,pc=PHON?new Float32Array(3):null;
 for(let j=0;j<H;j++){
  for(let i=0;i<W;i++){
   const p=j*W+i; if(!B.done[p])continue;
   const k=kind[p];
   fl[p]=0;
   if(isIFS){
    const c=mu[p]; if(c<=0){fl[p]=1;h[p]=0;continue;}
    const br=Math.pow(Math.log1p(c)/lmax,0.45);
    const mm=de[p]/c; t[p]=off+(fam==='buddha'?dens*0.75*Math.min(1,Math.max(0,(mm-0.4)/0.6)):dens*mm); b[p]=br; h[p]=br*3; continue;
   }
   if(k===1){
    if(S.inmode==='flat'){fl[p]=1;h[p]=0;continue;}
    const sv=S.inmode==='tp'?-Math.log(tp[p]+1e-9)*0.35:-Math.log(tx[p]+1e-9)*0.25;
    t[p]=off+0.5+dens*sv; b[p]=1; h[p]=sv; continue;
   }
   if(k===DIV_KIND){ // divergenza: rosso piatto
    fl[p]=2; // marker speciale
    continue;
   }
   if(k===SING_KIND){ // singolarità/NaN: magenta piatto
    fl[p]=3;
    continue;
   }
   if(k>=2){
    const m=mu[p];
    t[p]=off+((k-2)%nroots)/nroots+dens*0.03*m; b[p]=0.3+0.7*Math.exp(-0.06*m); h[p]=Math.sqrt(m)*0.6; continue;
   }

   const m=mu[p], sm=0.12*Math.sqrt(m);
   if(S.mode==='smooth'){t[p]=off+dens*sm; b[p]=1; h[p]=sm;}
   else if(S.mode==='equal'){
    let e=0; if(cdf){const v=(Math.log(1+m)-cdf.lo)/(cdf.hi-cdf.lo)*cdf.NB; const a=Math.max(0,Math.min(cdf.NB-1,Math.floor(v))); const f=Math.max(0,Math.min(1,v-a)); e=cdf.cdf[a]*(1-f)+cdf.cdf[a+1]*f;}
    t[p]=off+dens*e; b[p]=1; h[p]=e*4;
   } else if(S.mode==='neon'){
    let dpx;
    if(hasDE&&de[p]>=0)dpx=de[p];
    else {const pl=i>0?mu[p-1]:m,pr=i<W-1?mu[p+1]:m,pu=j>0?mu[p-W]:m,pd=j<H-1?mu[p+W]:m;const g=Math.hypot((pr-pl)*0.5,(pd-pu)*0.5);dpx=g>1e-9?1.44/g:1e9;}
    const gl=Math.exp(-dpx/glowW);
    t[p]=off+dens*sm; b[p]=0.07+0.93*Math.pow(gl,0.7); h[p]=gl*3;
   } else {
    const st=Math.exp(-tx[p]/stw);
    t[p]=off+dens*(sm+0.35*st); b[p]=0.28+0.72*st; h[p]=st*2.5+sm*0.3;
   }
  }
 }
 // luce
 const L=S.light,az=S.az*Math.PI/180,el=S.el*Math.PI/180;
 const lx=Math.cos(az)*Math.cos(el),ly=-Math.sin(az)*Math.cos(el),lz=Math.sin(el);
 let hx=lx,hy=ly,hz=lz+1;const hn=Math.hypot(hx,hy,hz);hx/=hn;hy/=hn;hz/=hn;
 // pendenza compressa in modo logaritmico: il gradiente varia di molti ordini di grandezza
 const bump=8*res,ra=S.relief/8*0.45,shin=S.shin,irid=S.irid;
 if(!B.img||B.img.width!==W||B.img.height!==H){B.img=new ImageData(W,H);}
 const D=B.img.data;
 for(let j=0;j<H;j++){
  const row=j*W;
  const ju=j>0?-W:0, jd=j<H-1?W:0;
  for(let i=0;i<W;i++){
   const p=row+i,q=p*4;
   if(!B.done[p]){D[q+3]=0;continue;}
   if(fl[p]){
    if(fl[p]===2){D[q]=dvc[0];D[q+1]=dvc[1];D[q+2]=dvc[2];D[q+3]=255;} // divergenza rosso
    else if(fl[p]===3){D[q]=sgc[0];D[q+1]=sgc[1];D[q+2]=sgc[2];D[q+3]=255;} // singolarità magenta
    else {D[q]=inc[0]*255;D[q+1]=inc[1]*255;D[q+2]=inc[2]*255;D[q+3]=255;}
    continue;
   }

   let tt=t[p],r,g,bl;
   if(L>0||irid>0){
    const pl=(i>0&&B.done[p-1]&&!fl[p-1])?p-1:p,pr=(i<W-1&&B.done[p+1]&&!fl[p+1])?p+1:p,pu=(ju&&B.done[p+ju]&&!fl[p+ju])?p+ju:p,pd=(jd&&B.done[p+jd]&&!fl[p+jd])?p+jd:p;
    const gx=(h[pr]-h[pl])/((pr-pl)||1),gy=(h[pd]-h[pu])/(((pd-pu)/W)||1);
    const gm=Math.hypot(gx,gy);let nx=0,ny=0,nz=1;
    if(gm>0){const mm=ra*Math.log(1+gm*bump/0.004);nx=-gx/gm*mm;ny=-gy/gm*mm;const nn=Math.hypot(nx,ny,1);nx/=nn;ny/=nn;nz=1/nn;}
    tt+=irid*(1-nz);
    let li=((tt%1)+1)%1*LUTN|0; if(li>=LUTN)li=LUTN-1; li*=3;
    const br=b[p];
    let cr0=LUT[li]*br,cg0=LUT[li+1]*br,cb0=LUT[li+2]*br;
    if(PHON&&kind[p]===0){phaseColor(tt,off+phasePos(phB[p],dens)+irid*(1-nz),PHA,pc);cr0=pc[0]*br;cg0=pc[1]*br;cb0=pc[2]*br;} // fonte di fase (solo esterno)
    if(L>0){
     const dif=Math.max(0,nx*lx+ny*ly+nz*lz);
     const sp=Math.pow(Math.max(0,nx*hx+ny*hy+nz*hz),shin);
     const shade=0.22+0.95*dif, sk=1.1*sp;
     const sr=Math.min(1,cr0*1.3+0.35),sg=Math.min(1,cg0*1.3+0.35),sb=Math.min(1,cb0*1.3+0.35);
     r=cr0*(1-L)+L*(cr0*shade+sr*sk);g=cg0*(1-L)+L*(cg0*shade+sg*sk);bl=cb0*(1-L)+L*(cb0*shade+sb*sk);
    } else {r=cr0;g=cg0;bl=cb0;}
   } else {
    let li=((tt%1)+1)%1*LUTN|0; if(li>=LUTN)li=LUTN-1; li*=3;
    const br=b[p];r=LUT[li]*br;g=LUT[li+1]*br;bl=LUT[li+2]*br;
    if(PHON&&kind[p]===0){phaseColor(tt,off+phasePos(phB[p],dens),PHA,pc);r=pc[0]*br;g=pc[1]*br;bl=pc[2]*br;}
   }
   const dn=(52.9829189*((0.06711056*i+0.00583715*j)%1))%1-0.5;D[q]=Math.min(255,r*255+dn);D[q+1]=Math.min(255,g*255+dn);D[q+2]=Math.min(255,bl*255+dn);D[q+3]=255;
  }
 }
 if(!B.cv){B.cv=document.createElement('canvas');}
 if(B.cv.width!==W||B.cv.height!==H){B.cv.width=W;B.cv.height=H;}
 B.cv.getContext('2d').putImageData(B.img,0,0);
}
