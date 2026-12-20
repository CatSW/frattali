#!/usr/bin/env node
// Rigenera un unico HTML (archivio / uso offline con doppio clic) dai moduli del repository.
// Uso: node tools/build-monolith.mjs [uscita.html]     (nessuna dipendenza, solo Node >= 18)
import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const out=process.argv[2]||path.join(ROOT,'dist','esploratore-frattali.html');
const R=f=>fs.readFileSync(path.join(ROOT,f),'utf8');
let html=R('fractal-explorer.html');
// 1) CSS: i <link> diventano un unico <style> (stesso ordine = stessa cascata)
const links=[...html.matchAll(/<link rel="stylesheet" href="(css\/[^"]+)">\r?\n?/g)];
const css=links.map(m=>R(m[1])).join('');
html=html.replace(links[0][0],()=>'<style>\n'+css+'\n</style>\n');
for(const m of links.slice(1))html=html.replace(m[0],'');
// 2) guida
html=html.replace('<div id="guida-mount"></div>',()=>R('fragments/guida.html').replace(/\r?\n$/,''));
// 3) motore: sorgente concatenato in <script type=text/plain>
const engine=['engine-bands.js','engine-density.js','engine-main.js'].map(f=>R('js/engine/'+f)).join('');
if(/<\/script/i.test(engine))throw new Error('il motore contiene </script');
// 4) moduli in ordine di valutazione (post-ordine sugli import, come fa il browser)
const seen=new Set(),order=[];
function visit(f){
  if(seen.has(f))return;seen.add(f);
  const t=R(f);
  for(const m of t.matchAll(/^import (?:[^'"]*?from )?['"]([^'"]+)['"];/gm))visit(path.posix.normalize(path.posix.join(path.posix.dirname(f),m[1])));
  order.push(f);
}
visit('js/app.js');
const labJson=JSON.stringify(JSON.parse(R('data/lab.json')));
const parts=order.map(f=>{
  let t=R(f);
  t=t.replace(/^import (?:[^'"]*?from )?['"][^'"]+['"];\r?\n?/gm,'');
  t=t.replace(/\/\/@begin-src[\s\S]*?\/\/@end-src\n?/,"const SRC=document.getElementById('wsrc').textContent;\n");
  t=t.replace(/\/\/@begin-lab-json[\s\S]*?\/\/@end-lab-json\n?/,'const LABJ='+labJson+';\n');
  t=t.replace(/^export (?=(?:async function|function|class|const|let|var)\b)/gm,'');
  if(/^export\b/m.test(t))throw new Error('export non gestito in '+f);
  if(/\bawait\b/.test(t.replace(/\/\/.*$/gm,''))&&!/async/.test(t))console.warn('attenzione: await in '+f);
  return '/* ===== '+f+' ===== */\n'+t;
});
const script='<script id="wsrc" type="text/plain">'+engine+'</script>\n<script>\n"use strict";\n'+parts.join('\n')+'\n</script>';
html=html.replace('<script type="module" src="js/main.js"></script>',()=>script);
fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,html);
console.log('scritto',path.relative(process.cwd(),out),Math.round(html.length/1024)+' KB,',order.length,'moduli');