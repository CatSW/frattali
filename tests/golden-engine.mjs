#!/usr/bin/env node
// Test di non regressione del motore dei worker (Node, nessuna dipendenza): riproduce messaggi reali catturati
// dall'app (orbite, job di banda/MS, IFS, attrattori, bifurcazione, geometrie) e confronta gli hash dei risultati.
// Il motore e' lo stesso sorgente classico dei worker, eseguito con un finto `self` (come fa un Worker).
// Uso: node tests/golden-engine.mjs            confronta con tests/golden/engine.json
//      node tests/golden-engine.mjs --update   riscrive il golden (solo se il cambiamento e' voluto, es. 2.1.5)
import fs from 'node:fs';import path from 'node:path';import vm from 'node:vm';import zlib from 'node:zlib';import crypto from 'node:crypto';import {fileURLToPath} from 'node:url';
const HERE=path.dirname(fileURLToPath(import.meta.url));
const sha=b=>crypto.createHash('sha1').update(b).digest('hex').slice(0,12);
export function engineSource(dir){return ['engine-bands.js','engine-density.js','engine-main.js'].map(f=>fs.readFileSync(path.join(dir,f),'utf8')).join('');}
export function runEngine(SRC,jobsByState){
  const res={};
  for(const [name,jobs] of Object.entries(jobsByState)){
    const out=[];
    const ctx={self:{postMessage(m){out.push(m);}},importScripts(){},console};
    vm.createContext(ctx);
    vm.runInContext('var __s=12345;Math.random=function(){__s=(Math.imul(__s,1664525)+1013904223)>>>0;return __s/4294967296;};',ctx); // seme fisso (Buddhabrot)
    vm.runInContext(SRC,ctx);
    const dec=v=>{if(v&&v.$&&Array.isArray(v.d))return new (vm.runInContext(v.$,ctx))(v.d);if(Array.isArray(v))return v.map(dec);if(v&&typeof v==='object'){const o={};for(const k in v)o[k]=dec(v[k]);return o;}return v;};
    const hs=[];
    for(const j of jobs){
      out.length=0;
      try{ctx.self.onmessage({data:dec(j)});}catch(e){hs.push('ERR '+e.message.slice(0,60));continue;}
      const h=crypto.createHash('sha1');
      for(const m of out)for(const k of Object.keys(m).sort()){const v=m[k];h.update(k+':');if(v&&ArrayBuffer.isView(v))h.update(Buffer.from(v.buffer,v.byteOffset,v.byteLength));else h.update(JSON.stringify(v)??'u');}
      hs.push(out.length?h.digest('hex').slice(0,12):'(nessuna risposta)');
    }
    res[name]=hs;
  }
  return res;
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
  const jobs=JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(HERE,'golden/engine-jobs.json.gz'))).toString());
  const SRC=engineSource(path.join(HERE,'../js/engine'));
  const got={src:sha(SRC),results:runEngine(SRC,jobs)};
  const G=path.join(HERE,'golden/engine.json');
  if(process.argv.includes('--update')){fs.writeFileSync(G,JSON.stringify(got,null,1));console.log('golden aggiornato');process.exit(0);}
  const exp=JSON.parse(fs.readFileSync(G,'utf8'));let bad=0;
  if(exp.src!==got.src)console.log('nota: il sorgente del motore e\' cambiato ('+exp.src+' -> '+got.src+')');
  for(const k of Object.keys(exp.results)){if(JSON.stringify(exp.results[k])!==JSON.stringify(got.results[k])){bad++;console.log('DIFF',k,JSON.stringify(exp.results[k]),'->',JSON.stringify(got.results[k]));}}
  console.log(bad?bad+' scenari diversi su '+Object.keys(exp.results).length:Object.keys(exp.results).length+' scenari identici al golden (motore '+got.src+')');process.exit(bad?1:0);
}
