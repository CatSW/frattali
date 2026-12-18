import {$, S} from '../core/core.js';
import {FAM, IFSS} from '../data/families.js';
import {LIB} from '../engine/loader.js';
import {DEEP_S, hpParse} from '../lib/bigfix.js';
import {deepFamOf, hpWanted} from '../lib/viewmath.js';
import {fmt, setStatus} from '../ui/params.js';
import {legendSync} from './legend.js';
import {RT} from '../core/core.js';

 // 1.16.0: chiavi di orbita già inviate a ciascun worker (specchio della cache FIFO da 10 del worker; 1.16.5: 2 orbite per vista Julia)
export const VPS=[];
RT.AV=null;
RT.LAYOUT=1;
 // viste esistenti, vista attiva, numero di viste
export function vpById(id){for(let i=0;i<VPS.length;i++)if(VPS[i].id===id)return VPS[i];return null;}

RT.viewNote='';
 // avviso persistente sul limite di viste (schermo stretto), azzerato da un cambio di layout
export function refreshStatus(){
 let t;
 if(RT.LAYOUT===2)t=VPS.map(v=>'Vista '+(v.id+1)+': '+(v.st||'—')).join(' | ');
 else if(RT.LAYOUT>2)t=VPS.map(v=>'V'+(v.id+1)+': '+(v.st?v.st.split(' · ')[0]:'—')+(v.qAdapt?'*':'')).join(' | ')+(VPS.some(v=>v.qAdapt)?'  (* risoluzione adattata a '+RT.LAYOUT+' viste)':''); // con 3–4 viste: solo l'esito di ciascuna
 else t=VPS[0]?VPS[0].st:'';
 setStatus(t+(RT.viewNote?' · '+RT.viewNote:''));
}

export function recolor(){VPS.forEach(v=>v.recolor());try{legendSync();}catch(e){}}

/* Nomi globali storici: delegano alla vista attiva (draw/updateHud/recolor a tutte le viste) */
function draw(){VPS.forEach(v=>v.draw());}

function updateHud(){VPS.forEach(v=>v.updateHud());}

function precWarn(){return RT.AV.precWarn();}

function dims(){return RT.AV.dims();}

function toPx(e){return RT.AV.toPx(e);}

function pxToC(px,py,v){return RT.AV.pxToC(px,py,v);}

function zoomAt(px,py,f){RT.AV.zoomAt(px,py,f);}

function startGesture(){RT.AV.startGesture();}

function drawGesture(){RT.AV.drawGesture();}

function endGesture(){RT.AV.endGesture();}

function selPt(e){return RT.AV.selPt(e);}

function startSel(e){RT.AV.startSel(e);}

function moveSel(e){if(RT.AV.sel)RT.AV.moveSel(e);}

export function endSel(commit){VPS.forEach(v=>{if(v.sel)v.endSel(commit);});}

function applyZoomRect(x0,y0,x1,y1){RT.AV.applyZoomRect(x0,y0,x1,y1);}

function renderIFS(id,W,H,vp){(vp||RT.AV).renderIFS(W,H);}

/* IFS */
export function ifsMaps(){
 const f=IFSS[S.P.ifs.ifs].m,nm=f.length,maps=new Float64Array(nm*7),cum=new Float64Array(nm);let tot=0;f.forEach(m=>tot+=m[6]);let acc=0;
 f.forEach((m,i)=>{maps.set([m[0],m[1],m[2],m[3],m[4],m[5],nm>1?i/(nm-1):0.5],i*7);acc+=m[6]/tot;cum[i]=acc;});
 return {maps,cum};
}

export function fitIFS(vp){
 const {maps,cum}=ifsMaps(),list=vp?[vp]:VPS;
 let x=0,y=0,lo=[1e9,1e9],hi=[-1e9,-1e9],seed=12345;const nm=cum.length;
 for(let i=0;i<60000;i++){seed^=seed<<13;seed>>>=0;seed^=seed>>>17;seed^=seed<<5;seed>>>=0;const r=seed/4294967296;let k=0;while(k<nm-1&&r>cum[k])k++;const o=k*7,nx=maps[o]*x+maps[o+1]*y+maps[o+4],ny=maps[o+2]*x+maps[o+3]*y+maps[o+5];x=nx;y=ny;if(i>50){lo[0]=Math.min(lo[0],x);lo[1]=Math.min(lo[1],y);hi[0]=Math.max(hi[0],x);hi[1]=Math.max(hi[1],y);}}
 const sw=hi[0]-lo[0],sh=hi[1]-lo[1];
 list.forEach(v=>{
  const r=v.cv.getBoundingClientRect(),asp=r.width/r.height||1;
  v.view={cx:(lo[0]+hi[0])/2,cy:(lo[1]+hi[1])/2,span:Math.max(sh,sw/asp)*1.08,rot:0};
 });
 const a=list.indexOf(RT.AV)>=0?RT.AV:list[0];
 if(a)FAM.ifs.view={cx:a.view.cx,cy:a.view.cy,span:a.view.span};
}

// 1.12.0: bounding box empirico dell'attrattore (scarta transitorio, gestisce divergenza)
export function fitStrange(vp){
 const P=S.P.strange,v=P.var|0,a=+P.a,b=+P.b,c=+P.c,d=+P.d;
 const list=vp?[vp]:VPS;
 let x=0.1,y=0.1,lo=[1e9,1e9],hi=[-1e9,-1e9],ok=0;
 for(let i=0;i<25000;i++){
  let nx,ny;
  if(v===0){nx=Math.sin(a*y)+c*Math.cos(a*x);ny=Math.sin(b*x)+d*Math.cos(b*y);}
  else if(v===1){nx=Math.sin(a*y)-Math.cos(b*x);ny=Math.sin(c*x)-Math.cos(d*y);}
  else{nx=1-a*x*x+y;ny=b*x;}
  if(!isFinite(nx)||!isFinite(ny)||Math.abs(nx)>1e6||Math.abs(ny)>1e6){x=0.1;y=0.1;continue;}
  x=nx;y=ny;
  if(i<200)continue;
  lo[0]=Math.min(lo[0],x);lo[1]=Math.min(lo[1],y);hi[0]=Math.max(hi[0],x);hi[1]=Math.max(hi[1],y);ok++;
 }
 if(ok<100){ // fallback se non si stabilizza
  list.forEach(vp2=>{vp2.view={...(FAM.strange.view),rot:0};});
  return;
 }
 const sw=hi[0]-lo[0],sh=hi[1]-lo[1];
 list.forEach(vp2=>{
  const r=vp2.cv.getBoundingClientRect(),asp=r.width/r.height||1;
  vp2.view={cx:(lo[0]+hi[0])/2,cy:(lo[1]+hi[1])/2,span:Math.max(sh,sw/asp)*1.12,rot:0};
 });
 const a0=list.indexOf(RT.AV)>=0?RT.AV:list[0];
 if(a0)FAM.strange.view={cx:a0.view.cx,cy:a0.view.cy,span:a0.view.span};
}

/* 1.14.8 - Geometrici: vista iniziale dal riquadro della figura (come fitIFS/fitStrange), testo dell'HUD, nota didattica della famiglia */
export function fitGeo(vp){
 const P=S.P.geo,list=vp?[vp]:VPS,bb=LIB.geoBBox(P.fig|0,+P.ang,P.niter|0),sw=bb.x1-bb.x0,sh=bb.y1-bb.y0;
 if(!(sw>0&&sh>0))return;
 list.forEach(v=>{
  const r=v.cv.getBoundingClientRect(),asp=r.width/r.height||1;
  v.view={cx:(bb.x0+bb.x1)/2,cy:(bb.y0+bb.y1)/2,span:Math.max(sh,sw/asp)*1.12,rot:0};
 });
 const a=list.indexOf(RT.AV)>=0?RT.AV:list[0];
 if(a)FAM.geo.view={cx:a.view.cx,cy:a.view.cy,span:a.view.span};
}

function geoInt(v){return String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g,'.');}

export function geoHudText(vp){
 try{
  const P=S.P.geo,fig=P.fig|0,n=Math.max(1,Math.min(12,P.niter|0)),st=vp&&vp.geoStat,g=(v,d)=>(+v).toFixed(d).replace('.',','),D=g(Math.log(4)/Math.log(3),4);
  const L=['Livello n = '+n+(fig===2?' · θ = '+g(+P.ang,1).replace(/,0$/,'')+'°':'')];
  if(fig===0){L.push('Lati 4^n = '+geoInt(Math.pow(4,n))+' · lunghezza (4/3)^n·L = '+g(Math.pow(4/3,n),3)+'·L');L.push('D = ln 4 / ln 3 ≈ '+D);}
  else if(fig===1){L.push('Lati 3·4^n = '+geoInt(3*Math.pow(4,n))+' · perimetro (4/3)^n·L = '+g(Math.pow(4/3,n),3)+'·L');L.push('Area = '+g(8/5-3/5*Math.pow(4/9,n),4)+'·A₀ (limite 8/5 = 1,6·A₀) · D = ln 4 / ln 3 ≈ '+D);}
  else L.push('Quadrati 2^(n+1) − 1 = '+geoInt(Math.pow(2,n+1)-1));
  if(st&&st.cut)L.push(fig===2?'rami sotto 0,5 px non suddivisi':'taglio sotto 0,5 px: tracciato fino al livello '+st.cutD);
  return L.join('\n');
 }catch(e){return '';}
}

export function famNoteSync(){
 const F=FAM[S.fam],el=$('famtxt');if(!F||!el)return;
 let t=F.txt;
 try{
  if(S.fam==='geo'){const ft=F.figtxt&&F.figtxt[S.P.geo.fig|0];if(ft)t=ft+' '+F.txt;}
  else if(S.fam==='ifs'){const f=IFSS[S.P.ifs.ifs|0];if(f&&f.D)t+=' Dimensione di similarità: D = ln 3 / ln 2 ≈ '+fmt(f.D,3)+' (tre copie a scala ½).';}
 }catch(e){}
 el.textContent=t;
}
 // famiglie con perturbazione: Mandelbrot d=2 e (1.16.5) Julia d=2
export function deepFamNow(){return deepFamOf(S.fam,S.P[S.fam]);}

export function deepFamKey(){return deepFamNow()?S.fam:null;}

// 1.16.5: c di Julia come BigInt scalati 10^K. Sorgente: le stringhe decimali di S.jc (marker profondo o stato JSON/URL «chp»), valide solo finche' cr,ci coincidono con quelli con cui sono state fissate;
// altrimenti String(cr), String(ci) (il decimale più corto che identifica il double: «-0.7269» resta esattamente −0,7269, non il suo valore binario)
export function juliaCHP(K){
 const P=S.P.julia,jc=S.jc;let re=null,im=null;
 if(jc&&jc.dr===P.cr&&jc.di===P.ci){re=hpParse(jc.re,K);im=hpParse(jc.im,K);}
 if(re===null||im===null){re=hpParse(String(P.cr),K);im=hpParse(String(P.ci),K);}
 return (re===null||im===null)?null:{x:re,y:im,K};
}

export function deepFor(view,H){return deepFamNow()&&hpWanted(view)&&view.span/(H||1000)<DEEP_S;}
