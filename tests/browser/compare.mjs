#!/usr/bin/env node
// Confronta due build dell'app nel browser (stati + interazioni): canvas, stato, HUD, errori di console.
// Uso: node tests/browser/compare.mjs <cartellaA> <entryA> <cartellaB> <entryB> [--solo-stati|--solo-interazioni] [--gpu]
//   es.: node tests/browser/compare.mjs ../frattali-2.1.1 index.html . index.html
// Richiede: npm i (puppeteer-core) e Chrome/Edge installato (o CHROME_PATH). Ogni serie dura alcuni minuti.
import {spawnSync} from 'node:child_process';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {fileURLToPath} from 'node:url';
const HERE=path.dirname(fileURLToPath(import.meta.url));
const [,,rA,eA,rB,eB,...opt]=process.argv;
if(!rB){console.log('uso: compare.mjs <cartellaA> <entryA> <cartellaB> <entryB> [--solo-stati|--solo-interazioni] [--gpu]');process.exit(2);}
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'frattali-cmp-'));
const run=(script,args,port)=>{const r=spawnSync(process.execPath,[path.join(HERE,script),...args],{stdio:['ignore','pipe','inherit'],env:{...process.env,PORT:String(port)}});if(r.status)throw new Error(script+' fallito');};
let bad=0;
if(!opt.includes('--solo-interazioni')){
  const gpu=opt.includes('--gpu')?'1':'0';
  for(const [k,r,e,p] of [['A',rA,eA,8801],['B',rB,eB,8802]]){console.log('stati',k,'...');run('replay.mjs',[r,e,path.join(tmp,'st'+k+'.json'),gpu],p);}
  const A=JSON.parse(fs.readFileSync(path.join(tmp,'stA.json'))),B=JSON.parse(fs.readFileSync(path.join(tmp,'stB.json')));
  let n=0,d=0;
  for(const k of Object.keys(A)){if(k.startsWith('buddha'))continue;n++;if(JSON.stringify(A[k].h)!==JSON.stringify(B[k]?.h)||!A[k].ok||!B[k]?.ok||(B[k].pe||[]).length){d++;console.log('  DIFF stato',k);}}
  console.log('stati:',n-d,'/',n,'identici (Buddhabrot escluso: e\' casuale)');bad+=d;
}
if(!opt.includes('--solo-stati')){
  for(const [k,r,e,p] of [['A',rA,eA,8803],['B',rB,eB,8804]]){console.log('interazioni',k,'...');run('interact.mjs',[r,e,path.join(tmp,'it'+k+'.json'),String(p)],p);}
  const A=JSON.parse(fs.readFileSync(path.join(tmp,'itA.json'))),B=JSON.parse(fs.readFileSync(path.join(tmp,'itB.json')));
  const n=Math.max(A.log.length,B.log.length);let d=0;
  for(let i=0;i<n;i++)if(JSON.stringify(A.log[i])!==JSON.stringify(B.log[i])){d++;console.log('  DIFF passo',A.log[i]?.name||B.log[i]?.name);}
  console.log('interazioni:',n-d,'/',n,'passi identici; errori di console A/B:',A.errs.length,'/',B.errs.length);bad+=d+B.errs.length;
}
console.log(bad?'ESITO: differenze da esaminare (un passo con messaggio transitorio puo\' essere solo timing: rilancia)':'ESITO: nessuna differenza');
process.exit(bad?1:0);
