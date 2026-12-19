import puppeteer from 'puppeteer-core';
import http from 'node:http';import fs from 'node:fs';import path from 'node:path';import crypto from 'node:crypto';
export function serve(root,port){
  const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.md':'text/plain'};
  const s=http.createServer((req,res)=>{
    let p=decodeURIComponent(req.url.split('?')[0]);if(p.endsWith('/'))p+='index.html';
    const f=path.join(root,p);
    if(!f.startsWith(root)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){res.writeHead(404);res.end('404');return;}
    res.writeHead(200,{'content-type':mime[path.extname(f)]||'application/octet-stream','cache-control':'no-store'});res.end(fs.readFileSync(f));
  });
  return new Promise(r=>s.listen(port,()=>r(s)));
}
function findChrome(){
  if(process.env.CHROME_PATH)return process.env.CHROME_PATH;
  const c=['C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe','C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe','C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe','/usr/bin/google-chrome','/usr/bin/chromium','/usr/bin/chromium-browser','/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'];
  const f=c.find(p=>fs.existsSync(p));if(!f)throw new Error('Chrome/Edge non trovato: imposta la variabile CHROME_PATH');return f;
}
export async function launch(){
  // rendering software (SwiftShader) forzato: risultati ripetibili sulla stessa macchina
  return puppeteer.launch({executablePath:findChrome(),args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--no-sandbox'],headless:process.env.HEADLESS||'new',defaultViewport:{width:1200,height:800}});
}
export const sha=s=>crypto.createHash('sha1').update(s).digest('hex').slice(0,12);
export const b64u=o=>Buffer.from(JSON.stringify(o),'utf8').toString('base64').replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
// attende fine render: stato senza 'Calcolo' e con 'Pronto' per ogni vista
export async function waitDone(p,nv,ms=60000){
  const t0=Date.now();
  while(Date.now()-t0<ms){
    const st=await p.evaluate(()=>document.getElementById('status').textContent);
    const n=(st.match(/Pronto/g)||[]).length;
    if(n>=nv&&!/Calcolo/.test(st)){await new Promise(r=>setTimeout(r,250));const st2=await p.evaluate(()=>document.getElementById('status').textContent);if(!/Calcolo/.test(st2))return st2;}
    await new Promise(r=>setTimeout(r,150));
  }
  return 'TIMEOUT:'+(await p.evaluate(()=>document.getElementById('status').textContent));
}
export async function canvasHashes(p){
  return p.evaluate(()=>{
    const out=[];
    document.querySelectorAll('#vgrid canvas').forEach((c,i)=>{
      let d='';try{d=c.toDataURL('image/png');}catch(e){d='ERR'+e.message;}
      let h=0;for(let k=0;k<d.length;k++){h=(Math.imul(h,31)+d.charCodeAt(k))|0;}
      out.push((c.className||'cv')+':'+c.width+'x'+c.height+':'+h+':'+d.length);
    });
    return out;
  });
}
