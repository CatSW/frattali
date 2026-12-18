import {LUT, LUTN, phasePos} from '../color/color.js';
import {$, S} from '../core/core.js';
import {FAM, POLYS} from '../data/families.js';
import {curIter} from '../engine/pool.js';
import {fmt} from '../ui/params.js';
import {RT} from '../core/core.js';

/* ---------- Legenda cromatica (1.9.5) ----------
   Una sola barra per tutte le viste. Deriva solo dallo stato esistente (S, LUT, FAM[..].caps, curIter): nessun campo nuovo in JSON/URL.
   Stesso mapping di colorize(): t = off + dens·g(μ), g(μ)=0,12·√μ (Newton: radice/n + 0,03·μ); equalizzato: t = off + dens·percentile.
   Rappresenta la rampa di base (luminosità 1, senza luce e rilievo). Asse in μ: 0 → maxIt della vista attiva. */
export const LG={cv:null,N:0,kind:'mu',nr:1,last:null,raf:0,info:null,infoTxt:null};

function legendModel(){
 const F=FAM[S.fam],c=F&&F.caps||{};let N=0;
 try{N=Math.max(1,curIter())|0;}catch(e){N=Math.max(1,S.iterBase[S.fam]|0);}
 if(c.escape===false)return {kind:'none',N,nr:1,F};
 if(c.newtonThresholds){const pp=POLYS[S.P.newton.poly];return {kind:'newton',N,nr:pp&&pp.c?pp.c.length-1:8,F};}
 if(c.phase&&S.src&&S.src!=='iter')return {kind:'phase',src:S.src,N,nr:1,F}; // 1.10.0
 return {kind:S.mode==='equal'?'pct':'mu',N,nr:1,F};
}

function legendLUT(t){let li=((t%1)+1)%1*LUTN|0;if(li>=LUTN)li=LUTN-1;return li*3;}

function legendCss(t,b){const k=legendLUT(t);b=b==null?1:b;return 'rgb('+(LUT[k]*b*255|0)+','+(LUT[k+1]*b*255|0)+','+(LUT[k+2]*b*255|0)+')';}

function legendDraw(m){
 const cv=LG.cv;if(!cv)return;const ctx=cv.getContext&&cv.getContext('2d');if(!ctx)return;
 const W=512,off=+S.off||0,dens=+S.dens||1,nr=m.kind==='newton'?m.nr:1,sh=m.kind==='newton'?Math.max(1,Math.round(16/nr)):12,H=sh*nr;
 if(cv.width!==W)cv.width=W;if(cv.height!==H)cv.height=H;
 const img=ctx.createImageData(W,H),D=img.data;
 for(let r=0;r<nr;r++)for(let x=0;x<W;x++){
  const u=(x+0.5)/W;let t,br=1;
  if(m.kind==='mu'){t=off+dens*0.12*Math.sqrt(u*m.N);}
  else if(m.kind==='pct'){t=off+dens*u;}
  else if(m.kind==='newton'){const mu=u*m.N;t=off+r/nr+dens*0.03*mu;br=0.3+0.7*Math.exp(-0.06*mu);}
  else if(m.kind==='phase'){t=off+phasePos(u,dens);}
  else{t=off+dens*(S.fam==='buddha'?0.75:1)*u;}
  const k=legendLUT(t);
  for(let y=r*sh;y<(r+1)*sh;y++){const q=(y*W+x)*4;D[q]=LUT[k]*br*255;D[q+1]=LUT[k+1]*br*255;D[q+2]=LUT[k+2]*br*255;D[q+3]=255;}
 }
 ctx.putImageData(img,0,0);
}

function legendTicks(m){
 const box=$('lgticks');if(!box)return;box.innerHTML='';
 if(m.kind==='none')return;
 const dens=+S.dens||1,N=m.N,T=[];
 const add=(pos,txt,cls,title)=>{const e=document.createElement('span');e.className='lgt'+(cls?' '+cls:'');e.style.left=(pos*100)+'%';if(txt)e.textContent=txt;if(title)e.title=title;box.appendChild(e);};
 if(m.kind==='phase'){ // 1.10.0: asse della fonte di fase, angolo 0–2π oppure [0, 1] per lo stripe average
  if(m.src==='stripe'){add(0,'0','l','Media delle strisce A = 0');add(0.5,'0,5','','A = 0,5');add(1,'1','r','A = 1');}
  else{add(0,'0','l','θ = 0');add(0.25,'π/2','m','θ = π/2');add(0.5,'π','','θ = π');add(0.75,'3π/2','m','θ = 3π/2');add(1,'2π','r','θ = 2π (uguale a 0)');}
  return;
 }
 add(0,m.kind==='pct'?'0 %':'0','l','Inizio della scala');
 // periodo del ciclo colore: t torna a un multiplo di 1 quando dens·g(μ) = 1
 let w=[];
 if(m.kind==='pct'){for(let k=1;k/dens<0.999&&k<=8;k++)w.push([k/dens,100*k/dens]);}
 else{const mu1=m.kind==='newton'?1/(0.03*dens):Math.pow(1/(0.12*dens),2);
  for(let k=1;k<=8;k++){const mu=m.kind==='newton'?k*mu1:k*k*mu1;if(mu<N*0.999)w.push([mu/N,mu]);}}
 w.forEach((p,i)=>{
  const lab=m.kind==='pct'?Math.round(p[1])+' %':fmt(p[1],p[1]<10?1:0);
  const txt=(i===0&&p[0]>0.14&&p[0]<0.86)?'ciclo '+lab:'';
  add(p[0],txt,i===0?'':'m',(i===0?'Un ciclo completo di colore: ':'Ciclo successivo: ')+(m.kind==='pct'?lab+' dei punti':'μ = '+lab));
 });
 add(1,m.kind==='pct'?'100 %':'maxIt '+N,'r',m.kind==='pct'?'Fine della scala: percentile 100 % (valore massimo nella vista)':'Limite di iterazioni (maxIt) della vista attiva');
}

function legendInterior(m){
 const sw=$('lgsw'),lab=$('lgint'),box=$('lgin');if(!sw||!lab||!box)return;
 if(m.kind==='none'){box.style.display='none';return;}
 box.style.display='';
 const conv=m.kind==='newton'||S.fam==='nova',N=m.N,off=+S.off||0,dens=+S.dens||1;
 let txt=conv?'non converge entro '+N+' iterazioni':'non diverge entro '+N+' iterazioni';
 if(S.inmode==='flat'){sw.style.background=S.incol;}
 else{const st=[];for(let i=0;i<=8;i++)st.push(legendCss(off+0.5+dens*i/8));sw.style.background='linear-gradient(90deg,'+st.join(',')+')';
  txt+=' · interno: '+(S.inmode==='tp'?'trappola punto':'trappola croce');}
 lab.textContent=txt;
}

function legendCaption(m){
 const f=S.fam;let t;
 if(m.kind==='none')t=f==='buddha'?'Colore secondo la lunghezza delle orbite, luminosità secondo la densità dei punti. Nessuna scala numerica.':(f==='bif'?'Colore e luminosità secondo la densità dei punti visitati sull\'attrattore per ciascun parametro. Nessuna scala numerica.':(f==='geo'?'Colore secondo la posizione lungo la curva (Koch) o il livello di ramificazione (albero), luminosità secondo la copertura per pixel. Nessuna scala numerica.':'Colore secondo la densità dei punti e le trasformazioni usate. Nessuna scala numerica.'));
 else if(m.kind==='pct')t='Asse: percentile di μ tra i punti che escono nella vista (modo equalizzato), con densità e fase correnti.';
 else if(m.kind==='newton')t='Asse: μ, iterazioni continue (0 → maxIt); una fascia per radice. Luminosità calante con μ.';
 else if(m.kind==='phase'){
  if(m.src==='stripe')t='Asse: media delle strisce A da 0 a 1 (stripe average, s = '+S.stripeS+'), interpolata con la parte frazionaria dell\'iterazione.';
  else if(m.src==='mean')t='Asse: fase media θ̄ da 0 a 2π (media circolare degli angoli dell\'orbita, sperimentale).';
  else t='Asse: angolo finale θ = arg zₙ da 0 a 2π, posizione ciclica nella palette.'+(S.levels===2?' Livelli 2: due colori secondo il segno di Im zₙ.':'');
  if(+S.alpha<1)t+=' Con peso α = '+fmt(+S.alpha,2)+' il colore mescola questa fonte con le iterazioni (OKLab): la barra mostra solo la fonte di fase.';
 }
 else t='Asse: μ, iterazioni continue (0 → maxIt), con densità, fase e ciclicità correnti.'+((S.mode==='neon'||S.mode==='stalk')?' Mostra la rampa di base.':'');
 if(m.kind!=='none')t+=' Senza luce e rilievo.';
 return t;
}

function legendTextHtml(m){
 if(m.kind==='none')return '';
 const N=m.N,c=m.F.caps||{},f=S.fam,conv=m.kind==='newton'||f==='nova';
 let h='<p><b>Perché il calcolo si ferma.</b> Ogni punto viene iterato al massimo '+N+' volte (maxIt) per limitare il tempo di elaborazione, non perché sia davvero «stabile». Un punto colorato come interno è soltanto «'+(conv?'non converge':'non diverge')+' entro '+N+' iterazioni»: vicino al bordo potrebbe '+(conv?'convergere':'divergere')+' aumentando N (Iterazioni base).</p>';
 if(m.kind==='phase')h+='<p><b>Come leggere i colori.</b> Il colore interno (di norma nero) rappresenta i punti che non divergono entro '+N+' iterazioni. All\'esterno le sfumature non indicano più la velocità di fuga ma la fonte di fase scelta (angolo o media delle strisce); i punti vicini nella palette hanno fase simile. Il rilievo resta calcolato dalle iterazioni.</p>';
 else if(c.newtonThresholds)h+='<p><b>Come leggere i colori.</b> I bacini sono tutti colorati, una tinta per radice. Il colore interno (di norma nero) indica solo il timeout: nessuna convergenza entro '+N+' iterazioni. Tinte più cupe dentro un bacino sono convergenze lente, non timeout. Rosso e magenta, dove compaiono, segnano divergenza e singolarità.</p>';
 else if(f==='nova')h+='<p><b>Come leggere i colori.</b> Il colore interno (di norma nero) segna i punti che non convergono entro '+N+' iterazioni; fuori, le sfumature indicano la velocità di convergenza.</p>';
 else if(f==='mandel'||f==='julia')h+='<p><b>Come leggere i colori.</b> Il colore interno (di norma nero) rappresenta l\'interno: i punti che non divergono. La parte colorata esterna è il bacino di attrazione dell\'infinito e le sfumature indicano la velocità di fuga (μ più basso = fuga più rapida).</p>';
 else h+='<p><b>Come leggere i colori.</b> Il colore interno (di norma nero) rappresenta i punti che non escono entro '+N+' iterazioni; la parte colorata esterna è formata dai punti che escono e le sfumature indicano la velocità di fuga (μ più basso = fuga più rapida).</p>';
 return h;
}

export function legendSync(){
 if(LG.raf)return;
 const run=()=>{LG.raf=0;try{
  if(!LG.cv)return;
  const m=legendModel();LG.N=m.N;LG.kind=m.kind;LG.nr=m.nr;
  legendDraw(m);legendTicks(m);legendInterior(m);
  const cap=$('lgcap');if(cap)cap.textContent=legendCaption(m);
  const tx=$('lgtxt');
  if(tx){
   if(LG.infoTxt){LG.infoTxt.setHtml(legendTextHtml(m));}else tx.innerHTML=legendTextHtml(m);
   const none=m.kind==='none';tx.style.display=none?'none':'';
   if(LG.infoTxt&&LG.infoTxt.btn)LG.infoTxt.btn.style.display=none?'none':'';
  }
  if(!(m.F.caps&&m.F.caps.point))LG.last=null;
  legendPlace();
 }catch(e){/* nessun errore verso l'utente */}};
 try{LG.raf=requestAnimationFrame(run);}catch(e){LG.raf=1;run();}
}

// percentile di μ secondo la CDF della vista (stessa interpolazione di colorize)
function legendPct(vp,mu){
 const cur=vp&&vp.cur,B=cur&&((cur.full&&cur.full.cdf)?cur.full:(cur.pre&&cur.pre.cdf)?cur.pre:null),cd=B&&B.cdf;
 if(!cd)return null;
 const v=(Math.log(1+mu)-cd.lo)/(cd.hi-cd.lo)*cd.NB,a=Math.max(0,Math.min(cd.NB-1,Math.floor(v))),f=Math.max(0,Math.min(1,v-a));
 return cd.cdf[a]*(1-f)+cd.cdf[a+1]*f;
}

// r = risultato di evalPoint; i marker contano solo se della vista attiva e senza cursore in hover su di essa
export function legendFeed(r,vp,isMarker){
 if(!LG.cv)return;
 if(isMarker&&(vp!==RT.AV||RT.AV.hvC))return;
 const k=r.kind,hasMu=k===0||(k>=2&&k<253);
 if(hasMu){const m=legendModel();LG.last={mu:r.mu,inside:false,pct:m.kind==='pct'?legendPct(vp,r.mu):null,ph:r.ph};}
 else if(k===1)LG.last={inside:true};
 else LG.last=null;
 legendPlace();
}

export function legendRefresh(){
 try{if(RT.AV&&RT.AV.marker&&!RT.AV.hvC)RT.AV.markerText();else{LG.last=null;legendPlace();}}catch(e){}
}

function legendPlace(){
 const mk=$('lgmk'),v=$('lgmkv'),inn=$('lgin');if(!mk||!v)return;
 const L=LG.last;
 if(inn)inn.classList.toggle('hit',!!(L&&L.inside));
 if(!L||L.inside||LG.kind==='none'){mk.hidden=true;return;}
 let pos,txt;
 if(LG.kind==='phase'){if(L.ph==null||!isFinite(L.ph)){mk.hidden=true;return;}pos=L.ph;txt=S.src==='stripe'?'A '+fmt(L.ph,3):'θ '+fmt(L.ph*2*Math.PI,2)+' rad';}
 else if(LG.kind==='pct'){if(L.pct==null){mk.hidden=true;return;}pos=L.pct;txt=fmt(100*L.pct,1)+' % (μ '+fmt(L.mu,2)+')';}
 else{pos=L.mu/LG.N;txt='μ '+fmt(L.mu,2);}
 pos=Math.max(0,Math.min(1,pos));
 mk.hidden=false;mk.style.left=(pos*100)+'%';v.textContent=txt;
 v.style.left=pos<0.12?'0':pos>0.88?'100%':'50%';
 v.style.transform=pos<0.12?'none':pos>0.88?'translateX(-100%)':'translateX(-50%)';
}

/* Istruzioni eseguite all'avvio (in origine a livello superiore dello script); app.js le richiama nell'ordine originale. */
export function wire_view_legend(){

(function(){try{LG.cv=$('lgbar');}catch(e){LG.cv=null;}})();
}
