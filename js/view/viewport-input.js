import {S} from '../core/core.js';
import {FAM} from '../data/families.js';
import {curIter, planeText, render} from '../engine/pool.js';
import {DEEP_MIN_SPAN, HP_BIG, HP_ON_SPAN} from '../lib/bigfix.js';
import {deepLimitMsg, fitRect, hpWanted, panView, profPt, ptFromView, ptToScreen, screenToWorld, vMove, viewFromPt} from '../lib/viewmath.js';
import {showMsg} from '../state/state-io.js';
import {fmt, juliaFrom, pushHist, setStatus} from '../ui/params.js';
import {HOVER_MS, MK_FAMS, setActive, setZoomMode, showCtx} from './layout.js';
import {legendRefresh} from './legend.js';
import {profChartsOnChange} from './profile.js';
import {deepFamNow, geoHudText} from './views.js';
import {RT} from '../core/core.js';

/* Metodi di Viewport per puntatore, gesti, zoom a finestra, marker e segmento di profilo.
   Installati sul prototipo da view/viewport.js (Object.assign). Usano i campi creati dal costruttore: view, cv, ptrs, gest, sel, marker, prof. */
export const inputMethods={
 bind(){
  const cv=this.cv;
  cv.addEventListener('contextmenu',e=>{e.preventDefault();});
  cv.addEventListener('pointerdown',e=>this.onDown(e));
  cv.addEventListener('pointermove',e=>this.onMove(e));
  cv.addEventListener('pointerup',e=>this.onEnd(e));cv.addEventListener('pointercancel',e=>this.onEnd(e));
  cv.addEventListener('pointerleave',()=>{clearTimeout(this.hvT);this.hvT=0;this.hvC=null;if(this.hud.m)this.hud.m.textContent=this.marker?this.markerText():this.hudIdle();legendRefresh();});
  cv.addEventListener('wheel',e=>{e.preventDefault();if(this.sel)return;setActive(this);this.startGesture();const [px,py]=this.toPx(e);this.zoomAt(px,py,Math.exp(-e.deltaY*0.0015));requestAnimationFrame(()=>this.drawGesture());clearTimeout(this.wheelT);this.wheelT=setTimeout(()=>this.endGesture(),250);},{passive:false});
 },
 // 1.16.0: punto con hp se la vista è profonda
 startGesture(){
  if(this.gest)return;pushHist();
  this.cancel();
  const sn=document.createElement('canvas');sn.width=this.cv.width;sn.height=this.cv.height;sn.getContext('2d').drawImage(this.composite(),0,0);
  this.gpuHide();
  this.gest={snap:sn,v0:{...this.view}};
 },

 drawGesture(){
  const g=this.gest;if(!g)return;const v0=g.v0,v=this.view,W=this.cv.width,H=this.cv.height,k=v0.span/v.span,p=ptToScreen(v,W,H,{x:v0.cx,y:v0.cy,hp:v0.hp});
  const ox=p[0]-W*k/2,oy=p[1]-H*k/2;
  this.ctx.fillStyle='#000';this.ctx.fillRect(0,0,W,H);this.ctx.drawImage(g.snap,ox,oy,W*k,H*k);this.updateHud();
 },

 endGesture(){if(!this.gest)return;this.gest=null;render([this]);},

 /* touch: marker, tap, pressione prolungata */
 placeMarker(){
  const m=this.marker,el=this.mkEl;if(!el)return;
  if(!m){el.style.display='none';return;}
  const cv=this.cv,r=cv.getBoundingClientRect();if(!(r.width>0&&cv.width>0))return;
  const p=ptToScreen(this.view,cv.width,cv.height,m),x=p[0]*r.width/cv.width,y=p[1]*r.height/cv.height;
  const out=!isFinite(x)||!isFinite(y)||x<-13||y<-13||x>r.width+13||y>r.height+13;
  el.style.display=out?'none':'block';if(!out){el.style.left=x+'px';el.style.top=y+'px';}
 },

 // dati già calcolati sul punto (solo famiglie a tempo di fuga e solo a calcolo concluso e vista ferma)
 markerInfo(){
  try{
   const cur=this.cur,B=cur&&cur.full;
   if(this.gest||!B||!B.kind||cur.left1!==0||!MK_FAMS[S.fam])return '';
   const cv=this.cv,p=ptToScreen(this.view,cv.width,cv.height,this.marker),i=Math.floor(p[0]),j=Math.floor(p[1]);
   if(!(i>=0&&j>=0&&i<B.W&&j<B.H))return '';
   const q=j*B.W+i;if(!B.done[q])return '';
   const k=B.kind[q];
   if(k===0)return 'fuga ≈ '+B.mu[q].toFixed(1).replace('.',',')+' it.';
   if(k===1)return 'non fugge in '+curIter(this.view)+' it.';
  }catch(e){}
  return '';
 },

 markerText(){
  const m=this.marker;if(!m)return '';
  if(!this.gest){const pt=planeText(this,m.x,m.y,'Marker ',m);if(pt)return pt;} // 1.9.0: stesso valutatore del cursore
  let t='Marker '+fmt(m.x,6)+(m.y<0?' − ':' + ')+fmt(Math.abs(m.y),6)+'i';
  const d=this.markerInfo();if(d)t+=' · '+d;
  return t;
 },

 markerHud(){if(this.hud.m)this.hud.m.textContent=this.markerText();},

 setMarkerAt(px,py){this.marker=this.pxToPt(px,py);this.placeMarker();this.markerHud();},

 clearMarker(){this.marker=null;this.tapPrev=null;this.placeMarker();if(this.hud.m)this.hud.m.textContent=this.hudIdle();legendRefresh();},

 /* 1.10.5 — profilo sezionale */
 clearProfile(){this.profile=null;this.profDrag=null;this.profDraw=null;this.profTrans=null;this.drawProfile();this.syncProfCursor();try{profChartsOnChange(this);}catch(e){}},

 setProfileFromScreen(ax,ay,bx,by){
  const a=this.pxToPt(ax,ay),b=this.pxToPt(bx,by);
  this.profile={ax:a.x,ay:a.y,bx:b.x,by:b.y,ahp:a.hp,bhp:b.hp};
  this.profDraw=null;this.profTrans=null;this.drawProfile();
  try{profChartsOnChange(this);}catch(e){}
 },

 hitProfileHandle(px,py,isTouch){
  const p=this.profile;if(!p)return null;
  const cv=this.cv,r=cv.getBoundingClientRect();
  if(!(r.width>0&&cv.width>0))return null;
  const k=r.width/cv.width; // px CSS / px canvas
  const thr=(isTouch?28:14)/k; // soglia in coordinate canvas
  const A=ptToScreen(this.view,cv.width,cv.height,profPt(p,'a'));
  const B=ptToScreen(this.view,cv.width,cv.height,profPt(p,'b'));
  const dA=Math.hypot(px-A[0],py-A[1]),dB=Math.hypot(px-B[0],py-B[1]);
  if(dA<=thr&&dA<=dB)return 'a';
  if(dB<=thr)return 'b';
  return null;
 },

 syncProfCursor(){
  const cv=this.cv;
  cv.classList.remove('prof','prof-h','prof-hd');
  if(!RT.profileMode&&!this.profile)return;
  if(this.profDrag)cv.classList.add('prof-hd');
  else if(RT.profileMode)cv.classList.add('prof');
 },

 // tocco breve (touch) o, dalla 1.14.7, clic sinistro singolo senza trascinamento (mouse): con «Julia dal marker» in attesa il punto ha la precedenza; doppio tocco/clic = zoom ×2 e marker precedente ripristinato
 onTap(p){
  const cv=this.cv,k=cv.getBoundingClientRect().width/(cv.width||1),now=performance.now();
  if(S.pick&&S.fam==='mandel'){const c=this.pxToPt(p[0],p[1]);juliaFrom(c.x,c.y,c.hp);return;}
  const tp=this.tapPrev;
  if(tp&&now-tp.t<350&&Math.hypot(p[0]-tp.p[0],p[1]-tp.p[1])*k<32){
   this.tapPrev=null;this.marker=tp.before;this.placeMarker();
   if(this.marker)this.markerHud();else if(this.hud.m)this.hud.m.textContent=this.hudIdle();
   legendRefresh();pushHist();this.zoomAt(p[0],p[1],2);render([this]);return;
  }
  const before=this.marker?{...this.marker}:null;
  this.tapPrev={t:now,p:p.slice(),before};
  let hit=false;
  if(this.marker){const s=ptToScreen(this.view,cv.width,cv.height,this.marker);hit=Math.hypot(s[0]-p[0],s[1]-p[1])*k<24;}
  if(hit){this.marker=null;this.placeMarker();if(this.hud.m)this.hud.m.textContent=this.hudIdle();legendRefresh();}
  else this.setMarkerAt(p[0],p[1]);
 },

 touchLong(cx,cy){
  this.longT=0;const ts=this.tapStart;
  if(!ts||!ts.touch||ts.moved||this.gest||this.sel||this.ptrs.size!==1)return;
  const items=[];
  if(S.fam==='mandel'){const c=this.pxToPt(ts.p[0],ts.p[1]);items.push(['Julia da qui',()=>juliaFrom(c.x,c.y,c.hp)]);}
  if(this.marker)items.push(['Rimuovi marker',()=>this.clearMarker()]);
  if(!items.length)return;
  ts.menu=true;showCtx(cx,cy,items);
 },

 zoomAt(px,py,f){
  const W=this.cv.width,H=this.cv.height;let ns=this.view.span/f;
  if(deepFamNow()&&ns<DEEP_MIN_SPAN){ns=DEEP_MIN_SPAN;showMsg(deepLimitMsg('zoom'),6000);} // 1.16.5: limite 1e-250
  if(HP_BIG&&(this.view.hp||ns<HP_ON_SPAN)){ // centro in BigInt: nuovo = vecchio + (offset del punto con lo span vecchio − offset con lo span nuovo)
   const a=screenToWorld({cx:0,cy:0,span:this.view.span,rot:this.view.rot},W,H,px,py),b=screenToWorld({cx:0,cy:0,span:ns,rot:this.view.rot},W,H,px,py);
   this.view=vMove(this.view,a[0]-b[0],a[1]-b[1],ns);return;
  }
  const [zx,zy]=this.pxToC(px,py),o=screenToWorld({cx:0,cy:0,span:ns,rot:this.view.rot},W,H,px,py);this.view={cx:zx-o[0],cy:zy-o[1],span:ns,rot:this.view.rot||0};
 },

 onDown(e){
  if(this.sel)return;
  setActive(this); // il gesto agisce sulla vista toccata, che diventa attiva
  if(this.ptrs.size===0&&RT.zoomMode&&e.button===0){this.startSel(e);return;}
  const isRight=e.button===2||e.buttons===2;
  const isMid=e.button===1||e.buttons===4;
  const p0=this.toPx(e);
  const isTouch=e.pointerType==='touch';
  // 1.10.5: afferra subito un handle del profilo se colpito
  if(this.ptrs.size===0&&(this.profile||RT.profileMode)&&!isRight&&!isMid){
   const h=this.hitProfileHandle(p0[0],p0[1],isTouch);
   if(h){
    try{this.cv.setPointerCapture(e.pointerId);}catch(_){}
    this.ptrs.set(e.pointerId,p0);
    this.profDrag=h;this.tapStart=null;this.syncProfCursor();e.preventDefault();return;
   }
  }
  // 1.10.5: in modalità Profilo, trascinamento = traccia segmento (salvo pan con Spazio / tasto centrale / due dita)
  if(RT.profileMode&&this.ptrs.size===0&&!isRight&&!isMid&&!(RT.spaceDown&&e.pointerType==='mouse')){
   try{this.cv.setPointerCapture(e.pointerId);}catch(_){}
   this.ptrs.set(e.pointerId,p0);
   this.profDraw={a:p0.slice(),b:p0.slice()};this.tapStart=null;
   this.drawProfile();e.preventDefault();return;
  }
  try{this.cv.setPointerCapture(e.pointerId);}catch(_){}
  this.ptrs.set(e.pointerId,p0);
  if(this.ptrs.size===1){
   this.tapStart={p:p0,t:performance.now(),moved:false,right:isRight,mouse:e.pointerType==='mouse'&&e.button===0,touch:isTouch,mid:isMid,space:!!RT.spaceDown};
   if(isRight||isMid||(RT.spaceDown&&e.pointerType==='mouse')){this.panBtn=true;this.startGesture();}
   else if(this.tapStart.touch){if(!RT.zoomMode){const cx=e.clientX,cy=e.clientY;this.longT=setTimeout(()=>this.touchLong(cx,cy),450);}} // touch: la pressione prolungata apre il menu, il pan parte dalla soglia di movimento
   else if(!RT.zoomMode){
    this.longT=setTimeout(()=>{if(this.tapStart&&!this.tapStart.moved){this.panBtn=true;this.startGesture();this.tapStart.moved=true;}},450);
   }
  } else {if(this.longT){clearTimeout(this.longT);this.longT=0;}this.tapStart&&(this.tapStart.moved=true);}
 },

 hoverHud(c,pt){
  this.hvC=c;this.hvP=pt||null;const now=performance.now(),dt=now-(this.hvLast||0);
  if(dt>=HOVER_MS){this.hvLast=now;this.hoverRun();}
  else if(!this.hvT)this.hvT=setTimeout(()=>{this.hvT=0;this.hvLast=performance.now();this.hoverRun();},HOVER_MS-dt);
 },

 hoverRun(){
  if(this.dead||!this.hvC||this.gest||this.sel||this.ptrs.size!==0||!this.hud.m)return;
  const c=this.hvC,t=planeText(this,c[0],c[1],undefined,this.hvP);
  this.hud.m.textContent=t!==null?t:fmt(c[0],5)+(c[1]<0?' − ':' + ')+fmt(Math.abs(c[1]),5)+'i';
 },

 onMove(e){
  // 1.10.5: hover cursore su handle
  if(!this.gest&&!this.sel&&this.ptrs.size===0&&(this.profile||RT.profileMode)){
   const p=this.toPx(e),h=this.hitProfileHandle(p[0],p[1],e.pointerType==='touch');
   this.cv.classList.toggle('prof-h',!!h);
   this.cv.classList.toggle('prof',RT.profileMode&&!h);
  }
  if(!this.gest&&!this.sel&&this.ptrs.size===0){
   const p=this.toPx(e),c=this.pxToC(p[0],p[1]),F=FAM[S.fam];
   if(F.caps&&F.caps.point)this.hoverHud(c,hpWanted(this.view)?this.pxToPt(p[0],p[1]):null); // 1.9.0: informazioni sul punto, con throttling
   else if(this.hud.m){
    if(S.fam==='geo'){const gt=this.marker?this.markerText():geoHudText(this);if(this.hud.m.textContent!==gt)this.hud.m.textContent=gt;}
    else if(S.fam==='bif'){
     const ax=(S.P.bif.axis|0)===0;
     this.hud.m.textContent=(ax?'r ':'c ')+fmt(c[0],5)+' · x '+fmt(c[1],5);
    } else this.hud.m.textContent=fmt(c[0],5)+(c[1]<0?' − ':' + ')+fmt(Math.abs(c[1]),5)+'i';
   }
  }
  if(this.sel){if(e.pointerId===this.sel.id)this.moveSel(e);return;}
  // 1.10.5: trascina handle o disegna segmento
  if(this.profDrag&&this.ptrs.has(e.pointerId)&&this.profile){
   const now=this.toPx(e),c=this.pxToPt(now[0],now[1]);
   if(this.profDrag==='a'){this.profile.ax=c.x;this.profile.ay=c.y;this.profile.ahp=c.hp;}
   else{this.profile.bx=c.x;this.profile.by=c.y;this.profile.bhp=c.hp;}
   this.ptrs.set(e.pointerId,now);this.drawProfile();try{profChartsOnChange(this,true);}catch(e){}return;
  }
  if(this.profDraw&&this.ptrs.has(e.pointerId)){
   const now=this.toPx(e);this.profDraw.b=now;this.ptrs.set(e.pointerId,now);this.drawProfile();return;
  }
  if(!this.ptrs.has(e.pointerId))return;
  const old=this.ptrs.get(e.pointerId),now=this.toPx(e),ts=this.tapStart;
  if(this.ptrs.size===1){
   if(ts&&ts.touch){ // 1 dito: pan oltre ~10 px CSS; la bitmap si sposta senza ricalcolo, il ricalcolo parte al rilascio
    if(ts.menu)return;
    if(!ts.moved){const r=this.cv.getBoundingClientRect();if(Math.hypot(now[0]-ts.p[0],now[1]-ts.p[1])<10*this.cv.width/(r.width||1))return;ts.moved=true;if(this.longT){clearTimeout(this.longT);this.longT=0;}}
    this.startGesture();this.view=panView(this.view,this.cv.width,this.cv.height,old,now);this.ptrs.set(e.pointerId,now);requestAnimationFrame(()=>this.drawGesture());
    return;
   }
   if(ts&&!ts.moved&&Math.hypot(now[0]-ts.p[0],now[1]-ts.p[1])<this.cv.width*0.012){return;}
   // mouse, tasto sinistro, trascinamento senza pressione lunga: finestra di zoom dal punto premuto, senza premere «Zoom area»
   if(ts&&ts.mouse&&!ts.moved&&!this.panBtn&&!ts.right&&!this.gest){
    if(this.longT){clearTimeout(this.longT);this.longT=0;}
    this.ptrs.delete(e.pointerId);this.tapStart=null;
    setZoomMode(true,true);
    this.startSel(e,ts.p);this.moveSel(e);
    return;
   }
   if(ts){ts.moved=true;if(this.longT){clearTimeout(this.longT);this.longT=0;}}
   if(this.panBtn||ts&&ts.right){this.startGesture();this.view=panView(this.view,this.cv.width,this.cv.height,old,now);this.ptrs.set(e.pointerId,now);requestAnimationFrame(()=>this.drawGesture());}
  } else if(this.ptrs.size===2){
   if(this.longT){clearTimeout(this.longT);this.longT=0;}
   this.startGesture();
   const ids=[...this.ptrs.keys()],a=this.ptrs.get(ids[0]),b=this.ptrs.get(ids[1]);
   const ma=[(a[0]+b[0])/2,(a[1]+b[1])/2],da=Math.hypot(a[0]-b[0],a[1]-b[1]);
   this.ptrs.set(e.pointerId,now);
   const a2=this.ptrs.get(ids[0]),b2=this.ptrs.get(ids[1]),mb=[(a2[0]+b2[0])/2,(a2[1]+b2[1])/2],db=Math.hypot(a2[0]-b2[0],a2[1]-b2[1]);
   this.view=panView(this.view,this.cv.width,this.cv.height,ma,mb);
   if(da>5&&db>5)this.zoomAt(mb[0],mb[1],db/da);
   requestAnimationFrame(()=>this.drawGesture());
  }
 },

 onEnd(e){
  if(this.longT){clearTimeout(this.longT);this.longT=0;}
  if(this.sel){if(e.pointerId===this.sel.id){if(e.type==='pointerup')this.moveSel(e);this.endSel(e.type==='pointerup');}return;}
  // 1.10.5: fine drag handle o tracciamento segmento
  if(this.profDrag&&this.ptrs.has(e.pointerId)){
   this.ptrs.delete(e.pointerId);this.profDrag=null;this.syncProfCursor();this.drawProfile();try{profChartsOnChange(this);}catch(e){}return;
  }
  if(this.profDraw&&this.ptrs.has(e.pointerId)){
   const dr=this.profDraw;this.ptrs.delete(e.pointerId);
   const dx=dr.b[0]-dr.a[0],dy=dr.b[1]-dr.a[1];
   if(Math.hypot(dx,dy)>=8){ // soglia minima in px canvas
    this.setProfileFromScreen(dr.a[0],dr.a[1],dr.b[0],dr.b[1]);
   } else {this.profDraw=null;this.drawProfile();}
   this.syncProfCursor();return;
  }
  if(!this.ptrs.has(e.pointerId))return;this.ptrs.delete(e.pointerId);
  if(this.ptrs.size===0){
   const wasPan=this.panBtn;this.panBtn=false;const ts=this.tapStart;
   if(this.gest){this.endGesture();}
   else if(ts&&ts.touch){if(!ts.moved&&!ts.menu&&e.type==='pointerup'&&performance.now()-ts.t<(S.pick&&S.fam==='mandel'?450:250))this.onTap(ts.p);}
   else if(ts&&!ts.moved&&!wasPan&&performance.now()-ts.t<450){
    const [px,py]=ts.p;
    if(S.pick&&S.fam==='mandel'){const c=this.pxToPt(px,py);juliaFrom(c.x,c.y,c.hp);}
    else if(ts.mouse&&e.type==='pointerup')this.onTap(ts.p); // 1.14.7: clic sinistro senza trascinamento = tap (marker; secondo clic entro 350 ms = zoom ×2 e marker ripristinato)
    else {const now=performance.now();if(now-this.lastTap<350){this.lastTap=0;pushHist();this.zoomAt(px,py,2);render([this]);}else this.lastTap=now;}
   }
   this.tapStart=null;
  }
 },

 /* zoom rettangolare */
 selPt(e){const p=this.toPx(e);return [Math.min(this.cv.width,Math.max(0,p[0])),Math.min(this.cv.height,Math.max(0,p[1]))];},

 startSel(e,from){
  const p=this.selPt(e);this.sel={id:e.pointerId,a:from||p,b:p,auto:!!from};
  try{this.cv.setPointerCapture(e.pointerId);}catch(_){}
  e.preventDefault();
 },

 moveSel(e){
  this.sel.b=this.selPt(e);const s=this.sel;
  const r=this.cv.getBoundingClientRect(),kx=r.width/this.cv.width,ky=r.height/this.cv.height;
  const st=this.selEl.style;st.display='block';
  st.left=Math.min(s.a[0],s.b[0])*kx+'px';st.top=Math.min(s.a[1],s.b[1])*ky+'px';
  st.width=Math.abs(s.b[0]-s.a[0])*kx+'px';st.height=Math.abs(s.b[1]-s.a[1])*ky+'px';
 },

 endSel(commit){
  if(!this.sel)return;const s=this.sel;this.sel=null;this.selEl.style.display='none';
  try{this.cv.releasePointerCapture(s.id);}catch(_){}
  if(s.auto&&RT.zoomMode)setZoomMode(false,true); // la modalità attivata dal trascinamento col mouse termina con la selezione
  if(!commit)return;
  const r=this.cv.getBoundingClientRect(),wc=Math.abs(s.b[0]-s.a[0])*r.width/this.cv.width,hc=Math.abs(s.b[1]-s.a[1])*r.height/this.cv.height;
  if(wc<8||hc<8){if(wc>=3||hc>=3)setStatus('Selezione troppo piccola: annullata');return;}
  this.applyZoomRect(s.a[0],s.a[1],s.b[0],s.b[1]);
 },

 applyZoomRect(x0,y0,x1,y1){
  const v=fitRect(this.view,this.cv.width,this.cv.height,x0,y0,x1,y1);
  if(!isFinite(v.cx)||!isFinite(v.cy)||!(v.span>0))return;
  const m=Math.max(1,Math.abs(v.cx),Math.abs(v.cy)),deepF=deepFamNow(),minSpan=deepF?DEEP_MIN_SPAN:this.cv.height*4e-16*m*8*1.001; // stessa soglia di precWarn(); con perturbazione il limite è 1e-250
  const lim=v.span<minSpan;if(lim){const w=viewFromPt(ptFromView(v),minSpan,v.rot);v.span=w.span;v.hp=w.hp;v.cx=w.cx;v.cy=w.cy;}
  pushHist();
  this.view={...v,rot:this.view.rot||0}; // IFS incluso: la vista resta quella scelta, fitIFS non viene richiamata
  setZoomMode(false);
  render([this]);
  if(lim)showMsg(deepF?deepLimitMsg('zoom'):'Zoom limitato dalla precisione a 64 bit',deepF?6000:undefined);
 }
};
