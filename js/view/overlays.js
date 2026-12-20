import {$, S} from '../core/core.js';
import {FAM} from '../data/families.js';
import {ptToScreen, screenToWorld, viewDelta, worldToScreen} from '../lib/viewmath.js';
import {VCOL} from './viewport.js';
import {VPS, deepFor} from './views.js';
import {RT} from '../core/core.js';

 // estremi del profilo come punti (con hp se presente)

/* ---------- cornici proiettate (1.6) ---------- */
/* FRAMES-PURE-BEGIN */
// Sutherland–Hodgman su [0,W]x[0,H]. Vertici {x,y,e}: e=true se il lato uscente è (parte di) un lato originale, false se giace sul bordo di taglio.
function clipPolyRect(pts,W,H){
 let poly=pts.map(p=>({x:p[0],y:p[1],e:true}));
 const planes=[
  [p=>p.x>=0,(a,b)=>({x:0,y:a.y+(0-a.x)/(b.x-a.x)*(b.y-a.y)})],
  [p=>p.x<=W,(a,b)=>({x:W,y:a.y+(W-a.x)/(b.x-a.x)*(b.y-a.y)})],
  [p=>p.y>=0,(a,b)=>({y:0,x:a.x+(0-a.y)/(b.y-a.y)*(b.x-a.x)})],
  [p=>p.y<=H,(a,b)=>({y:H,x:a.x+(H-a.y)/(b.y-a.y)*(b.x-a.x)})]
 ];
 for(const pl of planes){
  const inside=pl[0],inter=pl[1],out=[],n=poly.length;
  if(!n)break;
  for(let i=0;i<n;i++){
   const S=poly[i],E=poly[(i+1)%n],sIn=inside(S),eIn=inside(E);
   if(sIn&&eIn)out.push({x:E.x,y:E.y,e:E.e});
   else if(sIn&&!eIn){const I=inter(S,E);out.push({x:I.x,y:I.y,e:false});}
   else if(!sIn&&eIn){const I=inter(S,E);out.push({x:I.x,y:I.y,e:S.e});out.push({x:E.x,y:E.y,e:E.e});}
  }
  poly=out;
 }
 return poly;
}

function polyArea(q){let a=0;for(let i=0,n=q.length;i<n;i++){const A=q[i],B=q[(i+1)%n];a+=A.x*B.y-B.x*A.y;}return a/2;}

// Cornice della vista N nella vista M. Dimensioni in px CSS (Wm,Hm,Wn,Hn). Lavora su offset rispetto al centro per non perdere precisione a zoom profondo.
// Ritorna {kind:'inside'|'partial'|'outside'|'covers'|'none', pts, poly, cen}
function frameGeom(mv,Wm,Hm,nv,Wn,Hn,off){
 const M0={cx:0,cy:0,span:mv.span,rot:mv.rot||0},N0={cx:0,cy:0,span:nv.span,rot:nv.rot||0},oN=off||[nv.cx-mv.cx,nv.cy-mv.cy],e=0.5;
 const pts=[[0,0],[Wn,0],[Wn,Hn],[0,Hn]].map(p=>{const d=screenToWorld(N0,Wn,Hn,p[0],p[1]);return worldToScreen(M0,Wm,Hm,d[0]+oN[0],d[1]+oN[1]);});
 const cen=worldToScreen(M0,Wm,Hm,oN[0],oN[1]);
 if(!pts.every(p=>isFinite(p[0])&&isFinite(p[1]))||!isFinite(cen[0])||!isFinite(cen[1]))return {kind:'none',pts,cen};
 const mIn=[[0,0],[Wm,0],[Wm,Hm],[0,Hm]].map(p=>{const d=screenToWorld(M0,Wm,Hm,p[0],p[1]);return worldToScreen(N0,Wn,Hn,d[0]-oN[0],d[1]-oN[1]);});
 if(mIn.every(p=>p[0]>=-e&&p[0]<=Wn+e&&p[1]>=-e&&p[1]<=Hn+e))return {kind:'covers',pts,cen};
 if(pts.every(p=>p[0]>=0&&p[0]<=Wm&&p[1]>=0&&p[1]<=Hm))return {kind:'inside',pts,cen};
 const poly=clipPolyRect(pts,Wm,Hm);
 if(poly.length<3||Math.abs(polyArea(poly))<1e-6)return {kind:'outside',pts,cen};
 return {kind:'partial',pts,poly,cen};
}

/* FRAMES-PURE-END */
let frRaf=0;
RT.FRAMES_ON=true;

export function scheduleFrames(){
 if(frRaf)return;
 if(typeof requestAnimationFrame!=='function'){drawAllFrames();return;}
 frRaf=requestAnimationFrame(()=>{frRaf=0;drawAllFrames();});
}

function drawAllFrames(){VPS.forEach(drawFramesOn);}

function frStroke(ctx,col,dash){
 ctx.lineJoin='round';ctx.lineCap='round';ctx.setLineDash(dash||[]);
 ctx.strokeStyle='rgba(0,0,0,.8)';ctx.lineWidth=5.5;ctx.stroke();      // contorno scuro (sfondi chiari)
 ctx.strokeStyle='rgba(255,255,255,.92)';ctx.lineWidth=3.5;ctx.stroke(); // contorno chiaro (sfondi scuri)
 ctx.strokeStyle=col;ctx.lineWidth=2;ctx.stroke();                       // colore della vista
 ctx.setLineDash([]);
}

// freccia con la punta in (x,y), direzione unitaria (ux,uy)
function frArrow(ctx,x,y,ux,uy,sz,col){
 const bx=x-ux*sz,by=y-uy*sz,nx=-uy*sz*0.62,ny=ux*sz*0.62;
 ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(bx+nx,by+ny);ctx.lineTo(bx-nx,by-ny);ctx.closePath();
 ctx.lineJoin='round';ctx.strokeStyle='rgba(0,0,0,.85)';ctx.lineWidth=4.5;ctx.stroke();
 ctx.strokeStyle='rgba(255,255,255,.92)';ctx.lineWidth=2.5;ctx.stroke();
 ctx.fillStyle=col;ctx.fill();
}

function frBadge(ctx,x,y,txt,col,tcol,W,H){
 ctx.font='600 11px '+getComputedStyle(document.body).fontFamily;
 const w=Math.ceil(ctx.measureText(txt).width)+10,h=16;
 x=Math.max(3,Math.min(W-w-3,x));y=Math.max(3,Math.min(H-h-3,y));
 ctx.beginPath();
 if(ctx.roundRect)ctx.roundRect(x,y,w,h,8);else ctx.rect(x,y,w,h);
 ctx.lineWidth=3;ctx.strokeStyle='rgba(255,255,255,.7)';ctx.stroke();
 ctx.lineWidth=1;ctx.strokeStyle='rgba(0,0,0,.7)';ctx.stroke();
 ctx.fillStyle=col;ctx.fill();
 ctx.fillStyle=tcol;ctx.textBaseline='middle';ctx.textAlign='center';ctx.fillText(txt,x+w/2,y+h/2+0.5);
}

/* ---------- griglia del piano di Gauss (1.8.5): solo overlay, nessun ricalcolo del frattale ---------- */
export const GRID_COL='#FF1744',GRID_FONT='600 11px ui-monospace,Menlo,Consolas,monospace',GRID_LAB={complex:['Re','Im'],xy:['x','y'],rx:['r','x']};

export function famAxes(f){const F=FAM[f];return (F&&F.axes)||'none';}

export function gridAvail(){return !!GRID_LAB[famAxes(S.fam)];}

// passo 1-2-5: il più piccolo con almeno ~80 px tra due tacche (in pratica 80–200 px: con 1-2-5 un intervallo 80–120 non è sempre ottenibile)
function gridStep(span,H){
 const raw=80*span/(H||1);if(!(raw>0)||!isFinite(raw))return 0;
 const p=Math.pow(10,Math.floor(Math.log10(raw)));
 for(const m of [1,2,5,10])if(m*p>=raw*(1-1e-9))return m*p;
 return 10*p;
}

function gridFmt(v,dec){let t=v.toFixed(Math.min(20,dec));if(/^-0(\.0+)?$/.test(t))t=t.slice(1);return t.replace('-','−').replace('.',',');}

// intersezione della retta (o + t·d) col rettangolo [0,W]x[0,H]: [t0,t1] oppure null
function gridClipT(ox,oy,dx,dy,W,H){
 let t0=-Infinity,t1=Infinity;
 for(const q of [[ox,dx,W],[oy,dy,H]]){
  const o=q[0],d=q[1],L=q[2];
  if(Math.abs(d)<1e-12){if(o<0||o>L)return null;}
  else{let a=(0-o)/d,b=(L-o)/d;if(a>b){const t=a;a=b;b=t;}t0=Math.max(t0,a);t1=Math.min(t1,b);}
 }
 return t0<=t1?[t0,t1]:null;
}

function gridLine(ctx,x0,y0,x1,y1){
 ctx.beginPath();ctx.moveTo(x0,y0);ctx.lineTo(x1,y1);
 ctx.strokeStyle='rgba(0,0,0,.8)';ctx.lineWidth=4;ctx.stroke();      // contorno scuro (sfondi chiari)
 ctx.strokeStyle='rgba(255,255,255,.92)';ctx.lineWidth=2;ctx.stroke(); // anima chiara (sfondi scuri)
}

function gridText(ctx,t,x,y,al,bl){
 ctx.textAlign=al;ctx.textBaseline=bl;ctx.lineJoin='round';
 ctx.strokeStyle='rgba(255,255,255,.9)';ctx.lineWidth=5;ctx.strokeText(t,x,y);
 ctx.strokeStyle='rgba(0,0,0,.9)';ctx.lineWidth=3;ctx.strokeText(t,x,y);
 ctx.fillStyle='#fff';ctx.fillText(t,x,y);
}

function drawGrid(M,ctx,W,H){
 const view=M.view,lab=GRID_LAB[famAxes(S.fam)];
 if(!lab||!(view.span>0))return;
 if(deepFor(view,H))return; // 1.16.0: a zoom profondo le etichette in double non hanno senso: griglia non disegnata
 const step=gridStep(view.span,H);if(!(step>0))return;
 const dec=step>=1?0:Math.max(0,Math.ceil(-Math.log10(step)-1e-9));
 const rot=view.rot||0,c=Math.cos(rot),sn=Math.sin(rot),O=worldToScreen(view,W,H,0,0);
 if(!isFinite(O[0])||!isFinite(O[1]))return;
 ctx.save();
 try{
  ctx.font=GRID_FONT;ctx.lineCap='round';ctx.lineJoin='round';ctx.setLineDash([]);
  const cs=[[0,0],[W,0],[W,H],[0,H]].map(q=>screenToWorld(view,W,H,q[0],q[1])),xs=cs.map(q=>q[0]),ys=cs.map(q=>q[1]);
  // d: direzione dell'asse sullo schermo; n: normale. Con rot≠0 gli assi ruotano, le etichette restano orizzontali.
  const axs=[
   {d:[c,sn],n:[sn,-c],name:lab[0],lo:Math.min(...xs),hi:Math.max(...xs),pos:v=>worldToScreen(view,W,H,v,0),horiz:true},
   {d:[sn,-c],n:[c,sn],name:lab[1],lo:Math.min(...ys),hi:Math.max(...ys),pos:v=>worldToScreen(view,W,H,0,v),horiz:false}];
  for(const a of axs){
   // asse fuori dalla vista: tacche ed etichette si appoggiano al bordo (sh = spostamento lungo la normale)
   a.seg=gridClipT(O[0],O[1],a.d[0],a.d[1],W,H);
   a.sh=0;
   if(!a.seg){ // asse fuori vista: la linea d'appoggio sta dentro un rettangolo interno (margine 8 px, 34 px in basso per l'HUD)
    const cx=W/2,cy=(8+H-34)/2,hw=Math.max(0,W/2-8),hh=Math.max(0,(H-42)/2);
    const dl=(O[0]-cx)*a.n[0]+(O[1]-cy)*a.n[1],hn=Math.abs(a.n[0])*hw+Math.abs(a.n[1])*hh;
    a.sh=Math.max(-hn,Math.min(hn,dl))-dl;
   }
   a.tk=[];
   const k0=Math.ceil(a.lo/step),k1=Math.floor(a.hi/step);
   if(isFinite(k0)&&isFinite(k1)&&k1-k0<=400){
    for(let k=k0;k<=k1;k++){
     const q=a.pos(k*step),x=q[0]+a.n[0]*a.sh,y=q[1]+a.n[1]*a.sh;
     if(x>=-1&&x<=W+1&&y>=-1&&y<=H+1)a.tk.push({k:k,x:x,y:y});
    }
   }
  }
  // 2.2.0: linee di riferimento sottili allineate alle tacche lungo [0,W]x[0,H] (compatibile con rot!=0, soglia minima di spaziatura LOD)
  const stepPx=step*H/view.span;
  if(W>=48&&H>=48&&isFinite(stepPx)&&stepPx>=24){
   ctx.save();
   ctx.strokeStyle='rgba(200,200,200,.35)';ctx.lineWidth=1;ctx.lineCap='butt';ctx.setLineDash([4,4]);
   ctx.beginPath();
   for(let i=0;i<axs.length;i++){
    const a=axs[i],otherSeg=axs[1-i].seg;
    if(a.tk.length>200)continue;
    let prev=null,crowded=false;
    for(const t of a.tk){
     if(prev&&Math.abs((t.x-prev.x)*a.d[0]+(t.y-prev.y)*a.d[1])<20){crowded=true;break;}
     prev=t;
    }
    if(crowded)continue;
    for(const t of a.tk){
     if(t.k===0&&otherSeg)continue;
     const sg=gridClipT(t.x,t.y,a.n[0],a.n[1],W,H);if(!sg)continue;
     ctx.moveTo(t.x+a.n[0]*sg[0],t.y+a.n[1]*sg[0]);
     ctx.lineTo(t.x+a.n[0]*sg[1],t.y+a.n[1]*sg[1]);
    }
   }
   ctx.stroke();
   ctx.restore();
  }
  for(const a of axs)if(a.seg)gridLine(ctx,O[0]+a.d[0]*a.seg[0],O[1]+a.d[1]*a.seg[0],O[0]+a.d[0]*a.seg[1],O[1]+a.d[1]*a.seg[1]);
  for(const a of axs)for(const t of a.tk)gridLine(ctx,t.x-a.n[0]*4,t.y-a.n[1]*4,t.x+a.n[0]*4,t.y+a.n[1]*4);
  const ov=O[0]>=0&&O[0]<=W&&O[1]>=0&&O[1]<=H;
  if(O[0]>=-8&&O[0]<=W+8&&O[1]>=-8&&O[1]<=H+8){ // origine: marcatore di colore distinto
   ctx.beginPath();ctx.arc(O[0],O[1],6,0,Math.PI*2);
   ctx.strokeStyle='rgba(255,255,255,.92)';ctx.lineWidth=5.5;ctx.stroke();
   ctx.strokeStyle='rgba(0,0,0,.85)';ctx.lineWidth=3.5;ctx.stroke();
   ctx.fillStyle=GRID_COL;ctx.fill();
  }
  // testi: nessuna sovrapposizione (le etichette in conflitto vengono saltate, quelle vicine all'origine hanno la precedenza)
  const boxes=[];
  try{ // il pulsante a schermo intero (.fab) copre l'angolo in alto a destra della vista che lo contiene: nessuna etichetta lì sotto
   const fb=document.querySelector('.fab>button'),rc=M.cv.getBoundingClientRect();
   if(fb&&fb.offsetWidth){const f=fb.getBoundingClientRect(),b={x0:f.left-rc.left-4,y0:f.top-rc.top-4,x1:f.right-rc.left+4,y1:f.bottom-rc.top+4};if(b.x1>0&&b.x0<W&&b.y1>0&&b.y0<H)boxes.push(b);}
  }catch(e){}
  const place=(t,x,y,al,bl)=>{
   const w=ctx.measureText(t).width,h=12,x0=al==='center'?x-w/2:al==='right'?x-w:x,y0=bl==='middle'?y-h/2:bl==='bottom'?y-h:y;
   const b={x0:x0-3,y0:y0-2,x1:x0+w+3,y1:y0+h+2};
   if(b.x0<1||b.y0<1||b.x1>W-1||b.y1>H-1)return false;
   for(const o of boxes)if(b.x0<o.x1&&b.x1>o.x0&&b.y0<o.y1&&b.y1>o.y0)return false;
   boxes.push(b);gridText(ctx,t,x,y,al,bl);return true;
  };
  for(const a of axs){ // nome dell'asse (Re / Im) vicino all'estremo positivo
   const ox=O[0]+a.n[0]*a.sh,oy=O[1]+a.n[1]*a.sh,sg=gridClipT(ox,oy,a.d[0],a.d[1],W,H);if(!sg)continue;
   let px=-a.d[1],py=a.d[0];if(py>1e-9||(Math.abs(py)<=1e-9&&px<0)){px=-px;py=-py;}
   const x=Math.max(16,Math.min(W-16,ox+a.d[0]*sg[1]-a.d[0]*16+px*11)),y=Math.max(9,Math.min(H-9,oy+a.d[1]*sg[1]-a.d[1]*16+py*11));
   place(a.name,x,y,'center','middle');
  }
  if(ov)place('0',O[0]+8,O[1]+8,'left','top');
  for(const a of axs){
   const arr=a.tk.slice().sort((p,q)=>Math.abs(p.k)-Math.abs(q.k));
   for(const t of arr){
    if(t.k===0&&ov)continue;
    const tx=gridFmt(t.k*step,dec);
    if(a.horiz){if(t.y<H/2)place(tx,t.x,t.y+7,'center','top');else place(tx,t.x,t.y-7,'center','bottom');}
    else{if(t.x>W/2)place(tx,t.x-8,t.y,'right','middle');else place(tx,t.x+8,t.y,'left','middle');}
   }
  }
 }finally{ctx.restore();}
}

export function syncGridUI(){
 const b=$('grid');if(!b)return;
 b.hidden=!gridAvail();b.classList.toggle('on',!!S.grid);b.setAttribute('aria-pressed',S.grid?'true':'false');
 scheduleFrames();
}

function setGrid(on){S.grid=!!on;syncGridUI();}

export function toggleGrid(){if(!gridAvail())return;setGrid(!S.grid);}

/* 2.0.5: anteprima del percorso del viaggio (solo overlay, nessun ricalcolo del frattale) */
function drawTripPath(M,ctx,W,H){
 const d=window.TRIPAPI&&window.TRIPAPI.preview&&window.TRIPAPI.preview();if(!d)return;
 const v=M.view,P=p=>ptToScreen(v,W,H,p),ok=q=>isFinite(q[0])&&isFinite(q[1])&&Math.abs(q[0])<1e6&&Math.abs(q[1])<1e6;
 ctx.beginPath();
 for(const leg of d.legs){let pen=false;for(const p of leg){const q=P(p);if(!ok(q)){pen=false;continue;}if(pen)ctx.lineTo(q[0],q[1]);else{ctx.moveTo(q[0],q[1]);pen=true;}}}
 frStroke(ctx,'#ff9500',[7,5]);
 d.marks.forEach((p,i)=>{
  const q=P(p);if(!ok(q)||q[0]<-20||q[1]<-20||q[0]>W+20||q[1]>H+20)return;
  const on=i===d.sel;
  ctx.beginPath();ctx.arc(q[0],q[1],on?7:5,0,6.2832);frStroke(ctx,'#ff9500');ctx.fillStyle=on?'#ff9500':'#ffffff';ctx.fill();
  frBadge(ctx,q[0]+8,q[1]-20,String(i+1),on?'#ff9500':'#ffffff','#000000',W,H);
 });
}

/* 2.1.0: Safe Frame (mirino) in modalità progetto: passepartout + bordo netto, solo overlay */
function drawSafeFrame(M,ctx,W,H){
 const g=window.TRIPAPI&&window.TRIPAPI.safe&&window.TRIPAPI.safe(M);if(!g)return;
 const a=g.a;let w,h;if(W/H>a){h=H;w=H*a;}else{w=W;h=W/a;}
 const x=(W-w)/2,y=(H-h)/2;
 if(w<W-0.5||h<H-0.5){ctx.beginPath();ctx.rect(0,0,W,H);ctx.rect(x,y,w,h);ctx.fillStyle='rgba(0,0,0,.55)';ctx.fill('evenodd');}
 ctx.beginPath();ctx.rect(x+2,y+2,Math.max(1,w-4),Math.max(1,h-4));frStroke(ctx,'#ffffff');
 frBadge(ctx,x+w/2-26,y+8,g.label,'#ffffff','#000000',W,H);
}

function drawFramesOn(M){
 const cv=M.fr,ctx=M.frx;if(!cv||!ctx)return;
 try{
  const r=M.cv.getBoundingClientRect(),W=r.width,H=r.height,dpr=Math.min(window.devicePixelRatio||1,3);
  const bw=Math.max(1,Math.round(W*dpr)),bh=Math.max(1,Math.round(H*dpr));
  if(cv.width!==bw||cv.height!==bh){cv.width=bw;cv.height=bh;}
  ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,W,H);
  if(W<8||H<8)return;
  try{drawSafeFrame(M,ctx,W,H);}catch(e){/* il mirino non deve bloccare le cornici */}
  if(S.grid&&gridAvail()){try{drawGrid(M,ctx,W,H);}catch(e){/* la griglia non deve bloccare le cornici */}}
  try{drawTripPath(M,ctx,W,H);}catch(e){/* l'anteprima non deve bloccare le cornici */}
  if(!RT.FRAMES_ON||VPS.length<2)return;
  for(const N of VPS){
   if(N===M)continue;
   const rn=N.cv.getBoundingClientRect();if(rn.width<8||rn.height<8)continue;
   const col=VCOL[N.id%VCOL.length],g=frameGeom(M.view,W,H,N.view,rn.width,rn.height,viewDelta(N.view,M.view)),txt='V'+(N.id+1);
   if(g.kind==='none')continue;
   if(g.kind==='covers'){
    ctx.beginPath();ctx.rect(7,7,W-14,H-14);frStroke(ctx,col.c,[8,6]);
    frBadge(ctx,10,42,txt,col.c,col.t,W,H);
   }else if(g.kind==='outside'){
    const cx=W/2,cy=H/2,dx=g.cen[0]-cx,dy=g.cen[1]-cy,L=Math.hypot(dx,dy);if(!(L>1e-9))continue;
    const m=20,tx=dx>0?(W-m-cx)/dx:dx<0?(m-cx)/dx:Infinity,ty=dy>0?(H-m-cy)/dy:dy<0?(m-cy)/dy:Infinity,t=Math.min(tx,ty),ux=dx/L,uy=dy/L;
    const px=cx+dx*t,py=cy+dy*t;
    frArrow(ctx,px,py,ux,uy,12,col.c);
    frBadge(ctx,px-ux*30-10,py-uy*30-8,txt,col.c,col.t,W,H);
   }else{
    let pts=g.pts,poly=g.poly,closed=g.kind==='inside';
    if(closed){ // cornice minuscola: ingrandita attorno al centro fino a ~10 px, per restare visibile
     let x0=1e300,x1=-1e300,y0=1e300,y1=-1e300;pts.forEach(p=>{x0=Math.min(x0,p[0]);x1=Math.max(x1,p[0]);y0=Math.min(y0,p[1]);y1=Math.max(y1,p[1]);});
     const sz=Math.max(x1-x0,y1-y0);
     if(sz<10){const k=sz>1e-9?10/sz:0,cx=(x0+x1)/2,cy=(y0+y1)/2;pts=sz>1e-9?pts.map(p=>[cx+(p[0]-cx)*k,cy+(p[1]-cy)*k]):[[cx-5,cy-5],[cx+5,cy-5],[cx+5,cy+5],[cx-5,cy+5]];}
     poly=pts.map(p=>({x:p[0],y:p[1],e:true}));
    }
    const n=poly.length;let all=true;for(const v of poly)if(!v.e){all=false;break;}
    ctx.beginPath();
    if(all){ctx.moveTo(poly[0].x,poly[0].y);for(let i=1;i<n;i++)ctx.lineTo(poly[i].x,poly[i].y);ctx.closePath();}
    else{ // solo i lati visibili: polilinee aperte
     let s0=0;for(let i=0;i<n;i++)if(!poly[(i+n-1)%n].e){s0=i;break;}
     let run=false;
     for(let k=0;k<n;k++){const i=(s0+k)%n,A=poly[i],B=poly[(i+1)%n];
      if(A.e){if(!run){ctx.moveTo(A.x,A.y);run=true;}ctx.lineTo(B.x,B.y);}else run=false;}
    }
    frStroke(ctx,col.c);
    if(!all){ // freccia al centro di ogni lato di taglio abbastanza lungo (max 4)
     let na=0;
     for(let i=0;i<n&&na<4;i++){const A=poly[i],B=poly[(i+1)%n];if(A.e)continue;
      const len=Math.hypot(B.x-A.x,B.y-A.y);if(len<28)continue;
      const mx=(A.x+B.x)/2,my=(A.y+B.y)/2,q=1e-6*Math.max(W,H)+1e-6;let ux=0,uy=0;
      if(Math.abs(A.x)<q&&Math.abs(B.x)<q)ux=-1;else if(Math.abs(A.x-W)<q&&Math.abs(B.x-W)<q)ux=1;
      else if(Math.abs(A.y)<q&&Math.abs(B.y)<q)uy=-1;else if(Math.abs(A.y-H)<q&&Math.abs(B.y-H)<q)uy=1;else continue;
      frArrow(ctx,mx-ux*3,my-uy*3,ux,uy,10,col.c);na++;}
    }
    let a=poly[0];for(const v of poly)if(v.y<a.y-1e-9||(Math.abs(v.y-a.y)<=1e-9&&v.x<a.x))a=v;
    frBadge(ctx,a.x+5,a.y+5,txt,col.c,col.t,W,H);
   }
  }
 }catch(e){/* nessun errore verso l'utente se il browser non supporta qualcosa */}
}

/* Istruzioni eseguite all'avvio (in origine a livello superiore dello script); app.js le richiama nell'ordine originale. */
export function wire_view_overlays(){

if(typeof window!=='undefined')window.addEventListener('resize',()=>scheduleFrames());
}
