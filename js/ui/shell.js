import {$} from '../core/core.js';
import {APP_VERSION, APP_VERSION_SHORT, GUIDE_URL} from '../core/version.js';
import {makeInfo} from './params.js';
import {legendSync} from '../view/legend.js';



/* Istruzioni eseguite all'avvio (in origine a livello superiore dello script); app.js le richiama nell'ordine originale. */
export function wire_ui_shell(){


/* ---------- 1.17.0: UI adattiva (barra inferiore, bottom sheet a tab, drawer in landscape basso) ---------- */
(function(){
 const root=document.documentElement,panel=document.querySelector('.panel'),bar=$('mainbar');
 let syncInfo=null;
 if(!panel||!bar)return;
 panel.id='panel';
 const ic=p=>'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+p+'</svg>';
 const TABS=[['f','Frattale','<path d="M12 3l4 7h-8zM8 10l-4 7h8zM16 10l-4 7h8z"/>'],
  ['c','Colore','<path d="M12 3C7 3 3 7 3 12s4 9 8 9c2 0 2-2 1-3s0-3 2-3h3c2 0 4-1 4-4 0-4-4-8-9-8z"/><circle cx="8" cy="11" r="1"/><circle cx="12" cy="7.5" r="1"/><circle cx="16" cy="11" r="1"/>'],
  ['l','Luce','<circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>'],
  ['o','Altro','<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>']];
 ['f','c','l'].forEach((k,i)=>{const c=panel.querySelectorAll(':scope>.card')[i];if(c)c.dataset.tab=k;});
 const other=document.createElement('div');other.className='card';other.id='tabother';other.dataset.tab='o';
 other.innerHTML='<div class="tools" id="tools"></div><p class="note" id="verinfo"></p>';
 panel.appendChild(other);
 const tools=other.querySelector('#tools'),vi=other.querySelector('#verinfo');
 const head=document.createElement('div');head.className='shead';
 head.innerHTML='<div class="shandle" id="shandle"><span class="sgrip"></span><button type="button" class="sclose" id="sclose" aria-label="Chiudi i controlli">\u2715</button></div><div class="tabs" role="tablist" id="tabs"></div>';
 panel.insertBefore(head,panel.firstChild);
 const tabs=head.querySelector('#tabs');
 function setTab(k){panel.dataset.tab=k;panel.querySelectorAll(':scope>.card').forEach(c=>c.classList.toggle('tabon',c.dataset.tab===k));
  tabs.querySelectorAll('.tab').forEach(b=>{const on=b.dataset.tab===k;b.classList.toggle('on',on);b.setAttribute('aria-selected',on?'true':'false');});panel.scrollTop=0;}
 TABS.forEach(t=>{const b=document.createElement('button');b.type='button';b.className='tab';b.setAttribute('role','tab');b.dataset.tab=t[0];b.innerHTML=ic(t[2])+'<span>'+t[1]+'</span>';b.addEventListener('click',()=>setTab(t[0]));tabs.appendChild(b);});
 const cb=document.createElement('button');cb.type='button';cb.className='tbtn';cb.id='ctlbtn';cb.title='Controlli';cb.setAttribute('aria-controls','panel');cb.setAttribute('aria-expanded','false');
 cb.innerHTML=ic('<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>')+'<span>Controlli</span>';
 bar.appendChild(cb);
 function openSheet(v){v=!!v;if(v&&window.__closeShare)window.__closeShare();panel.classList.toggle('open',v);cb.setAttribute('aria-expanded',v?'true':'false');cb.classList.toggle('on',v);}
 cb.addEventListener('click',()=>openSheet(!panel.classList.contains('open')));
 $('sclose').addEventListener('click',()=>openSheet(false));
 // chiusura: solo ✕, Esc, swipe-down sulla maniglia o azioni che richiedono la vista libera (un tap sulla vista mette un marker, non chiude)
 const hd=$('shandle');let y0=null;
 hd.addEventListener('pointerdown',e=>{y0=e.clientY;});
 hd.addEventListener('pointerup',e=>{if(y0!=null&&e.clientY-y0>40&&root.getAttribute('data-ui')==='compact')openSheet(false);y0=null;});
 hd.addEventListener('pointercancel',()=>{y0=null;});
 addEventListener('keydown',e=>{if(e.key==='Escape'&&!e.defaultPrevented&&panel.classList.contains('open')&&root.getAttribute('data-ui')!=='wide')openSheet(false);});
 ['pick','profile','profgraf','sharestate','zoomarea'].forEach(id=>{const e=$(id);if(e)e.addEventListener('click',()=>{if(root.getAttribute('data-ui')!=='wide')openSheet(false);});});
 // 2.2.0: Desktop: pannello azioni secondarie (#morepanel) e toggle (#morebtn)
 const moreBtn=$('morebtn'),morePan=$('morepanel');
 function setMore(v){
  v=!!v&&root.getAttribute('data-ui')==='wide';
  if(morePan)morePan.hidden=!v;
  if(moreBtn){moreBtn.setAttribute('aria-expanded',v?'true':'false');moreBtn.classList.toggle('on',v);}
 }
 if(moreBtn&&morePan){
  moreBtn.addEventListener('click',()=>setMore(morePan.hidden));
  document.addEventListener('pointerdown',e=>{
   if(morePan.hidden)return;
   if(morePan.contains(e.target)||moreBtn.contains(e.target))return;
   setMore(false);
  },true);
  addEventListener('keydown',e=>{
   if(e.key==='Escape'&&!e.defaultPrevented&&!morePan.hidden&&root.getAttribute('data-ui')==='wide'){
    const backToBtn=morePan.contains(document.activeElement);
    setMore(false);
    if(backToBtn)moreBtn.focus();
    e.preventDefault();
   }
  });
 }
 // 2.2.0: Desktop: sezioni collassabili nella .panel (Frattale espansa, Colore e Luce e rilievo collassate)
 ['f','c','l'].forEach(k=>{
  const card=$('card-'+k),btn=$('ctog-'+k);
  if(!card||!btn)return;
  btn.addEventListener('click',()=>{
   const exp=btn.getAttribute('aria-expanded')!=='true';
   btn.setAttribute('aria-expanded',exp?'true':'false');
   card.classList.toggle('collapsed',!exp);
  });
 });
 // i pulsanti rari vivono nella barra/pannello secondario (wide) o nel tab «Altro» (compact/short): sono gli stessi nodi, con ID e listener intatti
 const MOVE_BAR=['frames','grid','anim'];
 const MOVE_SEC=['pick','profile','profclear','profcenter','profgraf','save','ptog','sharestate'];
 const MOVE_MOBILE=['frames','grid','profile','profclear','profcenter','profgraf','pick','anim','save','sharestate'];
 function applyMode(){
  const wide=root.getAttribute('data-ui')==='wide',ptog=$('ptog');
  if(wide){
   const ref=(moreBtn&&moreBtn.parentNode===bar)?moreBtn:(cb&&cb.parentNode===bar?cb:null);
   MOVE_BAR.forEach(id=>{const e=$(id);if(e)bar.insertBefore(e,ref);});
   if(morePan)MOVE_SEC.forEach(id=>{const e=$(id);if(e)morePan.appendChild(e);});
  }else{
   setMore(false);
   MOVE_MOBILE.forEach(id=>{const e=$(id);if(e&&e.parentNode!==tools)tools.appendChild(e);});
   if(ptog&&morePan&&ptog.parentNode!==morePan)morePan.appendChild(ptog);
  }
  if(wide)openSheet(false);
  else{const a=$('app');if(a&&a.classList.contains('full')){a.classList.remove('full');if(ptog)ptog.textContent='Nascondi pannello';}if(!panel.dataset.tab)setTab('f');}
  const g=$('guide');
  if(g){const gs=g.querySelector('span');const t=wide?'Guida - Ver. '+APP_VERSION_SHORT:'Guida';if(gs)gs.textContent=t;else g.textContent=t;}
  vi.textContent='Versione '+APP_VERSION+' \u00b7 20 dicembre 2026';
  if(syncInfo)syncInfo(wide);
 }
 setTab('f');applyMode();addEventListener('uimode',applyMode);

/* ---------- avvio ---------- */
 (function(){ // 2.2.0: Mobile: 2 didascalie con anteprima a 2 righe; Desktop: blocco unico sotto #mainbar espanso di default
  const wide0=root.getAttribute('data-ui')==='wide';
  const lede=document.querySelector('.lede'),infoPan=$('infopanel');
  if(lede&&!lede.querySelector('.lede-ver')){
   const vs=document.createElement('span');vs.className='lede-ver';vs.textContent='Ver. '+APP_VERSION+' \u2014 ';
   lede.insertBefore(vs,lede.firstChild);
  }
  const introInfo=lede?makeInfo('intro',undefined,{el:lede,label:'Informazioni: come si usa',open:false,preview:true}):null;
  const techInfo=infoPan?makeInfo('info',undefined,{el:infoPan,label:'Informazioni e note tecniche',open:wide0,preview:true}):null;
  const nt=document.querySelector('.card .note');
  if(nt)makeInfo('luce',undefined,{el:nt,label:'Informazioni su luce e rilievo',open:wide0});
  syncInfo=wide=>{
   if(wide){
    if(introInfo&&introInfo.row)introInfo.row.style.display='none';
    if(lede&&infoPan&&lede.parentNode!==infoPan)infoPan.insertBefore(lede,infoPan.firstChild);
    if(techInfo)techInfo.open();
   }else{
    if(lede&&introInfo&&introInfo.row&&lede.parentNode!==introInfo.row)introInfo.row.appendChild(lede);
    if(introInfo&&introInfo.row)introInfo.row.style.display='';
    if(introInfo)introInfo.close();
    if(techInfo)techInfo.close();
   }
  };
  syncInfo(wide0);
  legendSync();
 })();
})();

(function(){ // 1.13.5: guida didattica a fisarmonica (una scheda aperta alla volta); se makeInfo non riesce, le schede restano visibili
 try{
  const root=$('guida');if(!root)return;
  const lk=$('guida-manuale');if(lk&&typeof GUIDE_URL==='string'){lk.href=GUIDE_URL;lk.target='_blank';lk.rel='noopener';}
  const all=[];
  root.querySelectorAll('.gitem').forEach(it=>{
   const body=it.querySelector('.gbody'),h=it.querySelector('.gh');if(!body||!h)return;
   const api=makeInfo('g'+it.getAttribute('data-g'),undefined,{el:body,letter:it.getAttribute('data-g'),title:h.getAttribute('data-t'),sub:h.getAttribute('data-s'),noEsc:true});
   if(!api)return;
   h.textContent='';h.appendChild(api.btn);all.push(api);
   api.btn.addEventListener('click',()=>{if(api.isOpen())all.forEach(o=>{if(o!==api)o.close();});});
  });
 }catch(e){/* degradazione elegante */}
})();
}