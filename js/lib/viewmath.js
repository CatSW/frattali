import {HP_BIG, HP_ON_SPAN, hpDiff, hpFromDouble, hpK, hpNum, hpParse, hpRes, hpStr, p10} from './bigfix.js';

/* ---------- coordinate (funzioni pure, nessun accesso a globali) ---------- */
// view = {cx,cy,span,rot}: span = altezza del canvas in unità del piano; rot (rad) ruota la vista in senso antiorario (0 = nessuna rotazione).
export function screenToWorld(view,W,H,x,y){
 const s=view.span/(H||1),r=view.rot||0,c=Math.cos(r),sn=Math.sin(r),dx=(x-W/2)*s,dy=-(y-H/2)*s;
 return [view.cx+dx*c-dy*sn,view.cy+dx*sn+dy*c];
}

export function worldToScreen(view,W,H,X,Y){
 const s=view.span/(H||1),r=view.rot||0,c=Math.cos(r),sn=Math.sin(r),ux=X-view.cx,uy=Y-view.cy;
 return [W/2+(ux*c+uy*sn)/s,H/2-(-ux*sn+uy*c)/s];
}

// Nuova vista centrata sul centro del rettangolo schermo (x0,y0)-(x1,y1), con il rettangolo INTERO dentro il canvas (fit sul rapporto W:H).
export function fitRect(view,W,H,x0,y0,x1,y1){
 const c=screenToWorld(view,W,H,(x0+x1)/2,(y0+y1)/2),w=Math.abs(x1-x0),h=Math.abs(y1-y0);
 if(HP_BIG){ // 1.16.0: sotto HP_ON_SPAN il centro del rettangolo si somma in BigInt (offset in double rispetto allo span)
  const ns=view.span*Math.max(w/(W||1),h/(H||1));
  if(view.hp||ns<HP_ON_SPAN){const o=screenToWorld({cx:0,cy:0,span:view.span,rot:view.rot},W,H,(x0+x1)/2,(y0+y1)/2);return vMove(view,o[0],o[1],ns);}
 }
 return {cx:c[0],cy:c[1],span:view.span*Math.max(w/(W||1),h/(H||1)),rot:view.rot||0};
}

// Pan: il punto del piano sotto lo schermo-punto a finisce sotto b. Lavora su offset (centro a 0) per non perdere precisione a zoom profondo.
export function panView(view,W,H,a,b){
 const z={cx:0,cy:0,span:view.span,rot:view.rot},p=screenToWorld(z,W,H,a[0],a[1]),q=screenToWorld(z,W,H,b[0],b[1]);
 if(HP_BIG&&(view.hp||view.span<HP_ON_SPAN))return vMove(view,p[0]-q[0],p[1]-q[1],view.span); // 1.16.0: centro aggiornato in BigInt
 return {...view,cx:view.cx+p[0]-q[0],cy:view.cy+p[1]-q[1]};
}

export function hpWanted(v){return HP_BIG&&!!(v&&(v.hp||v.span<HP_ON_SPAN));}

// hp della vista con K adattivo al suo span; se manca, la costruisce dalle stringhe decimali dei double (stessa sorgente dello stato)
export function viewHP(v){
 if(!HP_BIG)return null;
 const K=hpK(v.span);
 if(v.hp)return hpRes(v.hp,K);
 const x=hpParse(String(v.cx),K),y=hpParse(String(v.cy),K);
 return (x===null||y===null)?null:{x,y,K};
}

// Sposta il centro di (dx,dy) (offset in double, dell'ordine dello span) e imposta lo span: il centro si aggiorna in BigInt.
export function vMove(v,dx,dy,ns){
 ns=ns>0?ns:v.span;
 if(HP_BIG&&(v.hp||ns<HP_ON_SPAN)){
  const h=viewHP({cx:v.cx,cy:v.cy,span:ns,hp:v.hp});
  if(h){
   const x=h.x+hpFromDouble(dx,h.K),y=h.y+hpFromDouble(dy,h.K),r={cx:hpNum(x,h.K),cy:hpNum(y,h.K),span:ns,rot:v.rot||0};
   if(ns<HP_ON_SPAN)r.hp={x,y,K:h.K};
   return r;
  }
 }
 return {cx:v.cx+dx,cy:v.cy+dy,span:ns,rot:v.rot||0};
}

// vista da stringhe decimali (stato, cronologia, preset); senza BigInt o con stringhe non valide ripiega sui double
export function viewFromStr(cx,cy,span,hx,hy,rot){
 const v={cx:+cx,cy:+cy,span:+span,rot:rot||0};
 if(HP_BIG&&hx!=null&&hy!=null&&v.span<HP_ON_SPAN){
  const K=hpK(v.span),x=hpParse(hx,K),y=hpParse(hy,K);
  if(x!==null&&y!==null){v.hp={x,y,K};v.cx=hpNum(x,K);v.cy=hpNum(y,K);}
 }
 return v;
}

export function viewStr(v){ // [cx,cy] come stringhe decimali (complete se la vista ha hp)
 return (HP_BIG&&v.hp)?[hpStr(v.hp.x,v.hp.K),hpStr(v.hp.y,v.hp.K)]:[String(v.cx),String(v.cy)];
}

// punti del piano ad alta precisione: {x,y,hp?}
export function ptFromScreen(view,W,H,px,py){
 const c=screenToWorld(view,W,H,px,py);
 if(!hpWanted(view))return {x:c[0],y:c[1]};
 const h=viewHP(view);if(!h)return {x:c[0],y:c[1]};
 const o=screenToWorld({cx:0,cy:0,span:view.span,rot:view.rot},W,H,px,py),x=h.x+hpFromDouble(o[0],h.K),y=h.y+hpFromDouble(o[1],h.K);
 return {x:hpNum(x,h.K),y:hpNum(y,h.K),hp:{x,y,K:h.K}};
}

export function ptToScreen(view,W,H,pt){
 if(pt.hp&&hpWanted(view)){
  const h=viewHP(view);
  if(h){const d=hpDiff(pt.hp,h),s=view.span/(H||1),r=view.rot||0,c=Math.cos(r),sn=Math.sin(r);return [W/2+(d[0]*c+d[1]*sn)/s,H/2-(-d[0]*sn+d[1]*c)/s];}
 }
 return worldToScreen(view,W,H,pt.x,pt.y);
}

export function ptLerp(A,B,t){
 if(HP_BIG&&A.hp&&B.hp){
  const K=Math.max(A.hp.K,B.hp.K),a=hpRes(A.hp,K),b=hpRes(B.hp,K),tb=BigInt(Math.round(Math.max(0,Math.min(1,t))*1e9)),G=BigInt(1000000000);
  const x=a.x+(b.x-a.x)*tb/G,y=a.y+(b.y-a.y)*tb/G;
  return {x:hpNum(x,K),y:hpNum(y,K),hp:{x,y,K}};
 }
 return {x:A.x+(B.x-A.x)*t,y:A.y+(B.y-A.y)*t};
}

export function ptCoord(pt,c){return pt.hp?hpStr(pt.hp[c],pt.hp.K):String(pt[c]);}

export function ptDelta(A,B){return (A.hp&&B.hp)?hpDiff(A.hp,B.hp):[A.x-B.x,A.y-B.y];}
 // A−B
export function viewDelta(nv,mv){ // centro di nv − centro di mv, accurato anche a zoom profondo
 if(hpWanted(nv)&&hpWanted(mv)){const a=viewHP(nv),b=viewHP(mv);if(a&&b)return hpDiff(a,b);}
 return [nv.cx-mv.cx,nv.cy-mv.cy];
}

export function ptFromView(v){return {x:v.cx,y:v.cy,hp:v.hp};}

export function viewFromPt(pt,span,rot){
 const v={cx:pt.x,cy:pt.y,span,rot:rot||0};
 if(HP_BIG&&pt.hp&&span<HP_ON_SPAN){const h=hpRes(pt.hp,hpK(span));v.hp=h;v.cx=hpNum(h.x,h.K);v.cy=hpNum(h.y,h.K);}
 return v;
}

// Orbita di riferimento Z_{n+1}=Z_n²+c in BigInt a virgola fissa BINARIA (B bit, B ≈ K·log2(10)).
// Mandelbrot (default): Z_0 = 0 e c = C0 = centro della vista h. 1.16.5 — Julia: cc = {x,y,K} (c ad alta precisione, stessa K di h) e z0 = {x,y,K} (A: centro della vista; B: assente = 0).
// Restituisce Z_n arrotondata a double in due Float64Array(maxIt); si ferma alla fuga (|Z|² > 1e6).
// Conversione in double: oltre 1000 bit si scartano i bit bassi prima di Number() (Number(BigInt) > 1.8e308 darebbe Infinity: la perturbazione e' comunque limitata a span ≥ 1e-250, K ≈ 280 cifre, ~950 bit).
export function hpOrbit(h,maxIt,cc,z0){
 const bits=Math.ceil(h.K*3.3219280948873626)+16,B=BigInt(bits),one=BigInt(1),f=p10(h.K),c=cc||h;
 const cx=(c.x<<B)/f,cy=(c.y<<B)/f,xs=Math.max(0,bits-1000),XS=BigInt(xs),sc=Math.pow(2,-(bits-xs)),zr=new Float64Array(maxIt),zi=new Float64Array(maxIt);
 let zx=z0?(z0.x<<B)/f:BigInt(0),zy=z0?(z0.y<<B)/f:BigInt(0),n=maxIt,esc=false;
 for(let i=0;i<maxIt;i++){
  const a=Number(zx>>XS)*sc,b=Number(zy>>XS)*sc;zr[i]=a;zi[i]=b;
  if(a*a+b*b>1e6){n=i+1;esc=true;break;}
  const xx=(zx*zx)>>B,yy=(zy*zy)>>B,xy=(zx*zy)>>B;
  zx=xx-yy+cx;zy=(xy<<one)+cy;
 }
 return {zr,zi,n,esc};
}

export function deepFamOf(fam,P){return HP_BIG&&(fam==='mandel'||fam==='julia')&&!!P&&(P.d|0)===2;}

// messaggi di limite: 'zoom' = azione dell'utente che raggiunge il limite; 'load' = stato/URL/cronologia che chiede uno span oltre il limite
export function deepLimitMsg(kind,req){
 return 'Limite di zoom profondo '+(kind==='load'?'superato (richiesto '+(+req).toExponential(1).replace('.',',')+'): vista limitata a 1e-250':'raggiunto (1e-250)')+'. Oltre, i δ della perturbazione in FP64 andrebbero in underflow.';
}
 // modalità a precisione estesa attiva per questa vista
export function hpSig(v){return v&&v.hp?v.hp.K+':'+v.hp.x+':'+v.hp.y:'';}

export function profPt(p,w){return w==='a'?{x:p.ax,y:p.ay,hp:p.ahp}:{x:p.bx,y:p.by,hp:p.bhp};}
