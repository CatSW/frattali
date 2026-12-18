#!/usr/bin/env node
// Genera docs/API.md: per ogni modulo, export (con firme), import per origine, scritture su S e uso di RT.
// Serve per le sessioni AI: allegare il modulo da modificare + la sola sezione di questo indice per i moduli che importa.
// Richiede: npm i --no-save espree     Uso: node tools/api-index.mjs
//   Estratto per una sessione:  node tools/api-index.mjs --pack view/viewport.js view/overlays.js
//   (stampa solo gli export dei moduli IMPORTATI da quelli indicati, esclusi i moduli indicati stessi)
import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';import * as espree from 'espree';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');const JS=path.join(ROOT,'js');
const files=[];(function walk(d){for(const f of fs.readdirSync(d,{withFileTypes:true})){const p=path.join(d,f.name);if(f.isDirectory())walk(p);else if(f.name.endsWith('.js'))files.push(p);}})(JS);
files.sort();const rel=p=>path.relative(JS,p).replace(/\\/g,'/');
const params=(src,fn)=>fn.params.map(p=>src.slice(p.range[0],p.range[1])).join(', ');
const first=src=>{const m=src.match(/^\/\*+\s*(.*?)\s*\*\/|^\/\/\s*(.*)$/m);return m?(m[1]||m[2]||'').slice(0,140):'';};
const info={};const rtUse={},sWrite={};
for(const f of files){
  const r=rel(f),src=fs.readFileSync(f,'utf8');
  if(/^engine\/engine-/.test(r)){info[r]={size:src.length,exports:[],imports:[],note:'script classico (non modulo): concatenato da engine/loader.js'};continue;}
  const ast=espree.parse(src,{ecmaVersion:2022,sourceType:'module',range:true});
  const ex=[],im=[];
  for(const n of ast.body){
    if(n.type==='ImportDeclaration'){im.push({from:path.posix.normalize(path.posix.join(path.posix.dirname(r),n.source.value)),names:n.specifiers.map(s=>s.local.name)});}
    if(n.type==='ExportNamedDeclaration'&&n.declaration){
      const d=n.declaration;
      if(d.type==='FunctionDeclaration')ex.push((d.async?'async ':'')+'function '+d.id.name+'('+params(src,d)+')');
      else if(d.type==='ClassDeclaration')ex.push('class '+d.id.name+' { '+d.body.body.filter(m=>m.kind==='method').map(m=>m.key.name).join(', ')+' }');
      else for(const v of d.declarations){const i=v.init;ex.push(d.kind+' '+v.id.name+(i&&(i.type==='ArrowFunctionExpression'||i.type==='FunctionExpression')?'('+params(src,i)+')':''));}
    }
  }
  info[r]={size:src.length,exports:ex,imports:im,note:first(src)};
  for(const m of src.matchAll(/\bRT\.([A-Za-z_]\w*)/g)){(rtUse[m[1]]??={})[r]=1;}
  for(const m of src.matchAll(/\bS\.([A-Za-z_]\w*)(?:\.[A-Za-z_]\w*|\[[^\]]*\])*\s*(?:=(?!=)|\+=|-=|\*=|\/=|\|\|=|\?\?=|\+\+|--)/g)){(sWrite[m[1]]??={})[r]=1;}
}
const pi=process.argv.indexOf('--pack');
if(pi>=0){
  const mine=process.argv.slice(pi+1);const want=new Set();
  for(const m of mine){if(!info[m])throw new Error('modulo sconosciuto: '+m);for(const x of info[m].imports)if(!mine.includes(x.from))want.add(x.from);}
  let o='# Interfacce dei moduli importati da: '+mine.join(', ')+'\n\n';
  for(const r of [...want].sort()){const i=info[r];if(!i)continue;o+='## js/'+r+'\n'+i.exports.map(e=>'- `'+e+'`').join('\n')+'\n\n';}
  process.stdout.write(o);process.exit(0);
}
let md='# Indice API dei moduli\n\nGenerato da `tools/api-index.mjs` (non modificare a mano). Versione app: '+fs.readFileSync(path.join(JS,'core/version.js'),'utf8').match(/APP_VERSION='([^']+)'/)[1]+'.\n\n';
md+='Per lavorare su un modulo: allegare il suo file e, di questa pagina, le sezioni dei moduli da cui importa. Le firme sono quelle del codice; il significato e\' nei commenti dei singoli moduli.\n\n';
for(const r of Object.keys(info)){
  const i=info[r];md+='## `js/'+r+'` — '+(i.size/1024).toFixed(1)+' KB\n';if(i.note)md+='_'+i.note+'_\n';
  if(i.exports.length)md+='\n**Esporta**\n'+i.exports.map(e=>'- `'+e+'`').join('\n')+'\n';
  if(i.imports.length)md+='\n**Importa**\n'+i.imports.map(x=>'- da `'+x.from+'`: '+x.names.map(n=>'`'+n+'`').join(', ')).join('\n')+'\n';
  md+='\n';
}
md+='## Variabili di runtime condivise (`RT`, in `core/core.js`)\n\n| Nome | Moduli che lo usano |\n|---|---|\n'+Object.keys(rtUse).sort().map(k=>'| `RT.'+k+'` | '+Object.keys(rtUse[k]).join(', ')+' |').join('\n')+'\n\n';
md+='## Chi scrive su `S` (stato globale, `core/core.js`)\n\nRicerca testuale delle assegnazioni `S.chiave... =`: indicativa, utile per capire quale modulo e\' il proprietario di una chiave.\n\n| Chiave | Moduli che la scrivono |\n|---|---|\n'+Object.keys(sWrite).sort().map(k=>'| `S.'+k+'` | '+Object.keys(sWrite[k]).join(', ')+' |').join('\n')+'\n';
fs.mkdirSync(path.join(ROOT,'docs'),{recursive:true});fs.writeFileSync(path.join(ROOT,'docs/API.md'),md);
console.log('docs/API.md:',Math.round(md.length/1024)+' KB,',Object.keys(info).length,'moduli');
