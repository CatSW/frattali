import {serve,launch,waitDone,canvasHashes,b64u} from './lib.mjs';import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';const HERE=path.dirname(fileURLToPath(import.meta.url));
const [,, root, entry, out, gpu='0', filt=''] = process.argv;
const states=JSON.parse(fs.readFileSync(path.join(HERE,'states.json'),'utf8')).filter(x=>!filt||x.name.includes(filt));
const srv=await serve(path.resolve(root),+(process.env.PORT||8766));const b=await launch();
const res={};const errs=[];
for(const {name,st} of states){
  const p=await b.newPage();const pe=[];p.on('pageerror',e=>pe.push(e.message));p.on('console',m=>{if(['error','warning'].includes(m.type()))pe.push(m.type()+': '+m.text().slice(0,160));});
  const url='http://localhost:'+(process.env.PORT||8766)+'/'+entry+'?'+(gpu==='0'?'gpu=0&':'')+'s='+encodeURIComponent(b64u(st));
  await p.goto(url);
  const nv=parseInt(st.layout)||1;
  const stt=await waitDone(p,nv,120000);
  const h=await canvasHashes(p);
  const hud=await p.evaluate(()=>[...document.querySelectorAll('.hud span')].map(s=>s.textContent).join('|').replace(/\d+[.,]?\d* ?(ms|s)\b/g,'T'));
  res[name]={ok:!stt.startsWith('TIMEOUT'),h,pe};
  console.log(name,res[name].ok?'ok':stt,h.length,pe.length?pe.slice(0,2):'');
  await p.close();
}
fs.writeFileSync(out,JSON.stringify(res,null,1));
await b.close();srv.close();
