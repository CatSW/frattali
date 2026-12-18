#!/usr/bin/env node
// Verifica statica dei moduli (nessuna dipendenza): 1) tutti gli import risolvono e puntano a export esistenti
// (collegamento ESM reale, senza eseguire il codice); 2) regole di strato; 3) coerenza versione; 4) motore = 3 file classici.
// Uso: node tools/check-modules.mjs
import fs from 'node:fs';import path from 'node:path';import vm from 'node:vm';import {fileURLToPath} from 'node:url';import {spawnSync} from 'node:child_process';
if(typeof vm.SourceTextModule!=='function'){
  const r=spawnSync(process.execPath,['--experimental-vm-modules','--no-warnings',fileURLToPath(import.meta.url),...process.argv.slice(2)],{stdio:'inherit'});process.exit(r.status??1);
}
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const JS=path.join(ROOT,'js');
const files=[];(function walk(d){for(const f of fs.readdirSync(d,{withFileTypes:true})){const p=path.join(d,f.name);if(f.isDirectory())walk(p);else if(f.name.endsWith('.js')&&!/^engine-/.test(f.name))files.push(p);}})(JS);
let errors=0;const err=m=>{errors++;console.error('ERRORE:',m);};
const relp=p=>path.relative(JS,p).replace(/\\/g,'/');
// 1) collegamento ESM
const mods=new Map();
for(const f of files)mods.set(f,new vm.SourceTextModule(fs.readFileSync(f,'utf8'),{identifier:f,initializeImportMeta(m){m.url='file:///x/';}}));
try{
  const linker=async(spec,ref)=>{const t=path.resolve(path.dirname(ref.identifier),spec);const m=mods.get(t);if(!m)throw new Error('import non risolto: '+spec+' da '+relp(ref.identifier));return m;};
  await mods.get(path.join(JS,'app.js')).link(linker);
}catch(e){err(e.message);}
// 2) strati: lib/*, data/*, trip/trip.js, engine/loader.js non importano moduli applicativi; core importa solo data
const graph=new Map();
for(const f of files){const deps=[...fs.readFileSync(f,'utf8').matchAll(/^import (?:[^'"]*?from )?'([^']+)';/gm)].map(m=>relp(path.resolve(path.dirname(f),m[1])));graph.set(relp(f),deps);}
const layer=f=>/^lib\//.test(f)?'lib':/^data\//.test(f)?'data':f==='trip/trip.js'?'trip-puro':f==='engine/loader.js'?'loader':/^core\//.test(f)?'core':'app';
const allowed={lib:['lib'],data:[],'trip-puro':[],loader:[],core:['data','core']};
for(const [f,deps] of graph){const l=layer(f);if(!allowed[l])continue;for(const d of deps)if(!allowed[l].includes(layer(d)))err(f+' ('+l+') non puo importare '+d);}
// i moduli di livello 0 non devono stare in cicli
const reach=(a,b,seen=new Set())=>{if(a===b)return true;if(seen.has(a))return false;seen.add(a);return (graph.get(a)||[]).some(x=>reach(x,b,seen));};
for(const f of graph.keys()){if(!allowed[layer(f)])continue;for(const d of graph.get(f))if(reach(d,f))err('ciclo che coinvolge il modulo di base '+f);}
// 3) versione
const ver=fs.readFileSync(path.join(JS,'core/version.js'),'utf8').match(/APP_VERSION='([^']+)'/)?.[1];
const idx=fs.readFileSync(path.join(ROOT,'index.html'),'utf8').match(/Versione ([0-9.]+) /)?.[1];
if(ver!==idx)err('versione: core/version.js='+ver+' ma index.html='+idx);
// 4) motore
for(const f of ['engine-bands.js','engine-density.js','engine-main.js'])if(!fs.existsSync(path.join(JS,'engine',f)))err('manca engine/'+f);
for(const f of ['css/base.css','css/components.css','css/responsive.css','css/trip.css','fragments/guida.html','data/lab.json'])if(!fs.existsSync(path.join(ROOT,f)))err('manca '+f);
console.log(files.length+' moduli collegati, versione '+ver+', '+(errors?errors+' errori':'tutto ok'));
process.exit(errors?1:0);
