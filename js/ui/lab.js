import {$} from '../core/core.js';
import {applyState} from '../state/state-io.js';
import {RT} from '../core/core.js';

//@begin-lab-json
const LABJ=await (await fetch(new URL('../../data/lab.json',import.meta.url))).json();
//@end-lab-json
export const LAB_LOOK=LABJ.LAB_LOOK, LAB=LABJ.LAB; // dati degli esperimenti: data/lab.json

function labScroll(){ // scorre (con scroll fluido, salvo prefers-reduced-motion) fino alla vista attiva
 try{
  const el=(typeof RT.AV!=='undefined'&&RT.AV&&RT.AV.el)||$('stage');if(!el||typeof el.scrollIntoView!=='function')return;
  let rm=false;try{rm=window.matchMedia('(prefers-reduced-motion: reduce)').matches;}catch(e){}
  const go=()=>{try{el.scrollIntoView({behavior:rm?'auto':'smooth',block:'start'});}catch(e){try{el.scrollIntoView(true);}catch(e2){}}};
  if(typeof requestAnimationFrame==='function')requestAnimationFrame(go);else go();
 }catch(e){}
}

function labRun(st){ // applica una copia dello stato; se riesce, scorre alla vista attiva
 let ok=false;
 try{ok=applyState(JSON.parse(JSON.stringify(st)))===true;}catch(e){ok=false;}
 if(ok)labScroll();
 return ok;
}

/* Istruzioni eseguite all'avvio (in origine a livello superiore dello script); app.js le richiama nell'ordine originale. */
export function wire_ui_lab(){

(function(){ // costruisce gli esperimenti dentro la scheda D; se qualcosa va storto resta il testo segnaposto
 try{
  const root=$('lab-root');if(!root||typeof LAB!=='object')return;
  const frag=document.createDocumentFragment();
  Object.keys(LAB).forEach(k=>{
   const e=LAB[k];if(!e||!Array.isArray(e.steps))return;
   const art=document.createElement('article');art.className='lab';art.id='lab-'+k;
   const h=document.createElement('h4');h.textContent=e.title;art.appendChild(h);
   const ol=document.createElement('ol');(e.task||[]).forEach(t=>{const li=document.createElement('li');li.textContent=t;ol.appendChild(li);});art.appendChild(ol);
   const lp=document.createElement('p');lp.className='lp';lp.textContent='Prova tu';art.appendChild(lp);
   const lb=document.createElement('div');lb.className='lb';lb.setAttribute('role','group');lb.setAttribute('aria-label','Prova tu: '+e.title);
   e.steps.forEach(st=>{
    const b=document.createElement('button');b.type='button';b.className='tbtn';b.textContent=st.label;
    b.addEventListener('click',()=>{labRun(st.state);});
    lb.appendChild(b);
   });
   art.appendChild(lb);
   const q=document.createElement('p');q.className='lq';const qb=document.createElement('b');qb.textContent='Domanda. ';q.appendChild(qb);q.appendChild(document.createTextNode(e.q||''));art.appendChild(q);
   frag.appendChild(art);
  });
  root.textContent='';root.appendChild(frag);
 }catch(e){/* degradazione elegante */}
})();
}
