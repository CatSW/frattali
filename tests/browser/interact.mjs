import {serve,launch,canvasHashes} from './lib.mjs';import fs from 'node:fs';import path from 'node:path';
const [,,root,entry,out,port='8768']=process.argv;
const srv=await serve(path.resolve(root),+port);const b=await launch();const p=await b.newPage();
const errs=[];p.on('pageerror',e=>errs.push('PE '+e.message));p.on('console',m=>{if(['error','warning'].includes(m.type()))errs.push(m.type()+' '+m.text().slice(0,200));});
p.on('response',r=>{if(r.status()>=400)errs.push('HTTP '+r.status()+' '+r.url());});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const norm=t=>t.replace(/\d+[.,]\d+ ?s\b/g,'T').replace(/\d+ ?ms\b/g,'T').replace(/Calcolo.*$/,'Calcolo');
async function settle(){await sleep(500);let ok=0,t0=Date.now();while(Date.now()-t0<60000){const st=await p.evaluate(()=>document.getElementById('status').textContent);if(!/Calcolo/.test(st)){if(++ok>=3)break;}else ok=0;await sleep(250);}}
const log=[];
async function snap(name,nohash){
  await settle();
  const r=await p.evaluate(()=>({ui:document.documentElement.getAttribute('data-ui'),st:document.getElementById('status').textContent,fam:document.getElementById('fam').value,
    hud:[...document.querySelectorAll('#vgrid [id^=hud],#vgrid .hud')].map(e=>e.textContent).join('|'),
    btn:[...document.querySelectorAll('#mainbar button')].map(b=>b.className+(b.disabled?'D':'')).join(','),
    legend:document.getElementById('lgtxt')?.textContent||'',params:document.getElementById('params')?.innerText.length,hm:document.getElementById('headmsg').textContent}));
  r.st=norm(r.st);r.hud=norm(r.hud);r.h=nohash?'-':await canvasHashes(p);r.name=name;log.push(r);console.log(name,r.ui,r.st.slice(0,60));
}
async function step(name,fn,nohash){try{await fn();}catch(e){log.push({name,err:String(e.message).slice(0,120)});console.log(name,'ERR',e.message);return;}await snap(name,nohash);}
const box=async sel=>{const h=await p.$(sel);const bb=await h.boundingBox();return bb;};
await p.goto('http://localhost:'+port+'/'+entry+'?gpu=0');
await snap('load');
const bb=await box('#vp0');const cx=bb.x+bb.width/2,cy=bb.y+bb.height/2;
await step('key+',async()=>{await p.keyboard.press('+');});
await step('key-',async()=>{await p.keyboard.press('-');});
await step('wheel',async()=>{await p.mouse.move(cx,cy);await p.mouse.wheel({deltaY:-300});});
await step('drag-pan',async()=>{await p.mouse.move(cx,cy);await p.mouse.down();await p.mouse.move(cx+90,cy+40,{steps:6});await p.mouse.up();});
await step('dblclick',async()=>{await p.mouse.click(cx+50,cy-30,{count:2});});
await step('back',async()=>{await p.click('#back');});
await step('key-b',async()=>{await p.keyboard.press('b');});
await step('reset',async()=>{await p.click('#reset');});
await step('key-r',async()=>{await p.keyboard.press('r');});
await step('fam-julia',async()=>{await p.select('#fam','julia');});
const presets=await p.evaluate(()=>[...document.querySelectorAll('#preset option')].map(o=>o.value));
await step('preset-3',async()=>{await p.select('#preset',presets[3]||presets[0]);});
await step('fam-newton',async()=>{await p.select('#fam','newton');});
await step('fam-ifs',async()=>{await p.select('#fam','ifs');});
await step('fam-bif',async()=>{await p.select('#fam','bif');});
await step('fam-geo',async()=>{await p.select('#fam','geo');});
await step('fam-mandel',async()=>{await p.select('#fam','mandel');});
await step('pal',async()=>{const v=await p.evaluate(()=>[...document.querySelectorAll('#pal option')].map(o=>o.value));await p.select('#pal',v[2]);});
await step('mode',async()=>{const v=await p.evaluate(()=>[...document.querySelectorAll('#mode option')].map(o=>o.value));await p.select('#mode',v[v.length-1]);});
await step('qual',async()=>{const v=await p.evaluate(()=>[...document.querySelectorAll('#qual option')].map(o=>o.value));await p.select('#qual',v[0]);});
await step('grid',async()=>{await p.click('#grid');});
await step('zoomarea',async()=>{await p.click('#zoomarea');await p.mouse.move(cx-60,cy-40);await p.mouse.down();await p.mouse.move(cx+40,cy+30,{steps:5});await p.mouse.up();});
await step('profile',async()=>{await p.click('#profile');await p.mouse.move(cx-100,cy);await p.mouse.down();await p.mouse.move(cx+100,cy+20,{steps:5});await p.mouse.up();});
await step('profclear',async()=>{await p.click('#profclear');});
await step('profile-off',async()=>{await p.click('#profile');});
await step('lay2',async()=>{await p.click('#lay2');});
await step('frames',async()=>{await p.click('#frames');});
await step('frames-off',async()=>{await p.click('#frames');});
await step('lay4',async()=>{await p.click('#lay4');});
await step('lay1',async()=>{await p.click('#lay1');});
await step('share-open',async()=>{await p.click('#sharestate');});
await step('share-text',async()=>{const t=await p.evaluate(()=>document.getElementById('sharetxt').value);log.push({name:'sharetxt',len:t.length,sig:t.replace(/\s+/g,'').slice(0,400)});});
await step('tab-viaggio',async()=>{await p.click('#tabviaggio');});
await step('add-tappa-1',async()=>{await p.click('#traddtappa');});
await step('zoom-for-2',async()=>{await p.mouse.move(cx,cy);await p.mouse.wheel({deltaY:-600});});
await step('add-tappa-2',async()=>{await p.click('#traddtappa');});
await step('tr-preview',async()=>{await p.click('#trpreview');});
await step('tr-json',async()=>{const t=await p.evaluate(()=>document.getElementById('trtxt').value);log.push({name:'trtxt',len:t.length,sig:t.replace(/\s+/g,'').slice(0,600)});});
await step('tr-play',async()=>{await p.click('#trplay');await sleep(1500);},true);
await step('tr-stop',async()=>{await p.click('#trstop');});
await step('tr-reg',async()=>{await p.click('#trreg');});
await step('share-close',async()=>{await p.click('#closeshare');});
await step('guida-D',async()=>{await p.evaluate(()=>{const h=document.querySelector('.gitem[data-g="D"] .gh');h&&h.click();});});
await step('lab-run',async()=>{await p.evaluate(()=>{const b=document.querySelector('#lab-root button');b&&b.click();});});
await step('resize-compact',async()=>{await p.setViewport({width:600,height:900});});
await step('resize-short',async()=>{await p.setViewport({width:900,height:420});});
await step('resize-wide',async()=>{await p.setViewport({width:1200,height:800});});
await step('ptog',async()=>{await p.click('#ptog');});
await step('marker-click',async()=>{await p.mouse.click(cx,cy);},true);
await step('anim',async()=>{await p.click('#anim');await sleep(800);await p.click('#anim');},true);
fs.writeFileSync(out,JSON.stringify({log,errs},null,1));
console.log('errors',errs);
await b.close();srv.close();
