import {buildLUT} from './color/color.js';
import {$} from './core/core.js';
import {FAM} from './data/families.js';
import {initWorkers} from './engine/pool.js';
import {applyState, fromB64url, showMsg} from './state/state-io.js';
import {applyCaps, applyPreset, buildColorUI, setFam, syncColorUI} from './ui/params.js';
import {setActive, syncLayoutUI} from './view/layout.js';
import {Viewport} from './view/viewport.js';
import {VPS} from './view/views.js';
import {wire_color_gpu_color} from './color/gpu-color.js';
import {wire_view_overlays} from './view/overlays.js';
import {wire_view_layout} from './view/layout.js';
import {wire_ui_params} from './ui/params.js';
import {wire_state_state_io} from './state/state-io.js';
import {wire_trip_trip_ui} from './trip/trip-ui.js';
import {wire_ui_toolbar} from './ui/toolbar.js';
import {wire_view_legend} from './view/legend.js';
import {wire_view_profile} from './view/profile.js';
import {wire_ui_shell} from './ui/shell.js';
import {wire_ui_lab} from './ui/lab.js';
import './view/viewport-input.js';

/* Avvio: prima le istruzioni a livello superiore dei moduli (nell'ordine originale dello script), poi la sequenza di partenza. */
wire_color_gpu_color();
wire_view_overlays();
wire_view_layout();
wire_ui_params();
wire_state_state_io();
wire_trip_trip_ui();
wire_ui_toolbar();
wire_view_legend();
wire_view_profile();
wire_ui_shell();
wire_ui_lab();

initWorkers();

(function(){const vp=new Viewport(0,$('vp0'),FAM.mandel.view);VPS.push(vp);setActive(vp);syncLayoutUI();})();

buildColorUI();

setFam('mandel');

syncColorUI();
buildLUT();
applyCaps();

(function(){
 let loaded=false;
 try{
  const mt=location.search.match(/[?&]t=([^&]*)/);
  if(mt&&window.TRIPAPI){ // 2.0.0: link viaggio (async: decompressione); in caso di errore si ripiega sul preset iniziale
   loaded=true;
   window.TRIPAPI.loadLink(decodeURIComponent(mt[1])).then(ok=>{if(!ok)applyPreset(0);},()=>applyPreset(0));
  }
  const m=mt?null:location.search.match(/[?&]s=([^&]*)/);
  if(m){
   const raw=fromB64url(decodeURIComponent(m[1]));
   if(raw){
    const o=JSON.parse(raw);
    if(applyState(o))loaded=true;
   }else showMsg('Parametro s non decodificabile');
  }
 }catch(e){showMsg('Stato da URL non valido');}
 if(!loaded)applyPreset(0);
})();
