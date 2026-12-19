#!/usr/bin/env node
// Verifica statica dei moduli (nessuna dipendenza):
// 1) tutti gli import risolvono e puntano a export esistenti (collegamento ESM reale via vm.SourceTextModule);
// 1b) verifica entry point: index.html -> fractal-explorer.html -> js/main.js -> fragments/guida.html & ./app.js;
// 2) regole di strato, nessun ciclo sui moduli di base/core, nessun export default / Proxy;
// 3) top-level await ammesso solo dove previsto da docs/CONTRACT.md (engine/loader.js, ui/lab.js) e nel punto di ingresso (main.js);
// 4) coerenza versione tra js/core/version.js e fractal-explorer.html;
// 5) motore = script classici validi (engine-*.js, nessun import/export, concatenazione valida);
// 6) compatibilita' case-sensitivity via git ls-files e verifica di tutti i path letterali (fetch, import(), new URL, src, href).
// Uso: node tools/check-modules.mjs
import fs from 'node:fs';
import path from 'node:path';
import posixPath from 'node:path/posix';
import vm from 'node:vm';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';

if(typeof vm.SourceTextModule!=='function'){
  const r=spawnSync(process.execPath,['--experimental-vm-modules','--no-warnings',fileURLToPath(import.meta.url),...process.argv.slice(2)],{stdio:'inherit'});
  process.exit(r.status??1);
}

const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const JS=path.join(ROOT,'js');
const files=[];
const engineFiles=[];
(function walk(d){
  for(const f of fs.readdirSync(d,{withFileTypes:true})){
    const p=path.join(d,f.name);
    if(f.isDirectory())walk(p);
    else if(f.name.endsWith('.js')){
      if(/^engine-/.test(f.name))engineFiles.push(p);
      else files.push(p);
    }
  }
})(JS);
files.sort();
engineFiles.sort();

let errors=0;
const warnings=[];
const err=m=>{errors++;console.error('ERRORE:',m);};
const warn=m=>{warnings.push(m);console.warn('AVVISO:',m);};
const relp=p=>path.relative(JS,p).replace(/\\/g,'/');
const relRoot=p=>path.relative(ROOT,p).replace(/\\/g,'/');

const stripComments=src=>src.replace(/\/\*[\s\S]*?\*\//g,'').replace(/^[ \t]*\/\/.*$/gm,'');

// Scanner lessicale per rilevare top-level await al di fuori di funzioni/metodi/arrow async
function findTopLevelAwaits(src){
  const n=src.length,tokens=[];
  let i=0,line=1,prevTok='';
  const RE_PREV=new Set(['','(','[','{',',',';',':','=','!','?','&','|','return','case','throw','await','typeof','void','delete','=>']);
  while(i<n){
    const ch=src[i];
    if(ch==='\n'){line++;i++;continue;}
    if(/\s/.test(ch)){i++;continue;}
    if(ch==='/'&&i+1<n){
      if(src[i+1]==='/'){const j=src.indexOf('\n',i);i=j<0?n:j;continue;}
      if(src[i+1]==='*'){
        const j=src.indexOf('*/',i+2);
        const chunk=j<0?src.slice(i):src.slice(i,j+2);
        for(let k=0;k<chunk.length;k++)if(chunk[k]==='\n')line++;
        i=j<0?n:j+2;continue;
      }
      if(RE_PREV.has(prevTok)){
        i++;let inCls=false;
        while(i<n){
          const c=src[i];
          if(c==='\\'){i+=2;continue;}
          if(c==='[')inCls=true;
          else if(c===']')inCls=false;
          else if(c==='/'&&!inCls){i++;break;}
          else if(c==='\n')line++;
          i++;
        }
        while(i<n&&/[a-zA-Z]/.test(src[i]))i++;
        prevTok='REGEX';tokens.push({k:'REGEX',v:'/.../',line});continue;
      }
    }
    if(ch==='"'||ch==="'"||ch==='`'){
      const q=ch;i++;
      while(i<n){
        const c=src[i];
        if(c==='\\'){i+=2;continue;}
        if(c==='\n')line++;
        if(c===q){i++;break;}
        i++;
      }
      prevTok='STR';tokens.push({k:'STR',v:q,line});continue;
    }
    if(/[a-zA-Z_$]/.test(ch)){
      let j=i+1;while(j<n&&/[a-zA-Z0-9_$]/.test(src[j]))j++;
      const w=src.slice(i,j);tokens.push({k:'ID',v:w,line});prevTok=w;i=j;continue;
    }
    if(/[0-9]/.test(ch)){
      let j=i+1;while(j<n&&/[a-zA-Z0-9_.]/.test(src[j]))j++;
      tokens.push({k:'NUM',v:src.slice(i,j),line});prevTok='NUM';i=j;continue;
    }
    if(src.slice(i,i+2)==='=>'){tokens.push({k:'OP',v:'=>',line});prevTok='=>';i+=2;continue;}
    tokens.push({k:'OP',v:ch,line});prevTok=ch;i++;
  }
  const CTRL=new Set(['if','for','while','switch','catch','with']);
  const scopes=[{async:false}];
  const parenStack=[];
  let lastParenCtrl=false,pendingAsync=false,exprAsyncParen=null,paren=0;
  const hits=[];
  for(let idx=0;idx<tokens.length;idx++){
    const tok=tokens[idx],val=tok.v;
    if(val==='async'&&(idx===0||tokens[idx-1].v!=='.')){
      const nx=tokens[idx+1]?.v,nx2=tokens[idx+2]?.v;
      if(nx==='function'||nx==='('||(tokens[idx+1]?.k==='ID'&&(nx2==='=>'||nx2==='(')))pendingAsync=true;
      continue;
    }
    if(val==='('){
      paren++;
      const prev=idx>0?tokens[idx-1].v:'';
      parenStack.push(CTRL.has(prev));
      continue;
    }
    if(val===')'){
      paren--;
      lastParenCtrl=parenStack.length?parenStack.pop():false;
      if(exprAsyncParen!==null&&paren<exprAsyncParen)exprAsyncParen=null;
      continue;
    }
    if(val==='=>'){
      if(pendingAsync){
        if(tokens[idx+1]?.v!=='{'){exprAsyncParen=paren;pendingAsync=false;}
      }
      continue;
    }
    if(val==='{'){
      const prev=idx>0?tokens[idx-1].v:'';
      if(pendingAsync){scopes.push({async:true});pendingAsync=false;}
      else if(prev==='=>'||(prev===')'&&!lastParenCtrl))scopes.push({async:false});
      else scopes.push({async:scopes[scopes.length-1].async});
      continue;
    }
    if(val==='}'){
      if(scopes.length>1)scopes.pop();
      continue;
    }
    if((val===';'||val===',')&&exprAsyncParen!==null&&paren<=exprAsyncParen)exprAsyncParen=null;
    if(val==='await'&&(idx===0||tokens[idx-1].v!=='.')){
      const inAsync=scopes[scopes.length-1].async||exprAsyncParen!==null;
      if(!inAsync)hits.push(tok.line);
    }
  }
  return hits;
}

// 1) collegamento ESM su tutti i moduli in js/
const mods=new Map();
for(const f of files)mods.set(f,new vm.SourceTextModule(fs.readFileSync(f,'utf8'),{identifier:f,initializeImportMeta(m){m.url='file:///'+relRoot(f);}}));
try{
  const linker=async(spec,ref)=>{
    const t=path.resolve(path.dirname(ref.identifier),spec);
    const m=mods.get(t);
    if(!m)throw new Error('import non risolto: '+spec+' da '+relp(ref.identifier));
    return m;
  };
  await mods.get(path.join(JS,'app.js')).link(linker);
  const mainMod=mods.get(path.join(JS,'main.js'));
  if(!mainMod)err('manca js/main.js');
  else await mainMod.link(linker);
  for(const [f,m] of mods){
    if(m.status==='unlinked')await m.link(linker);
  }
}catch(e){err(e.message);}

// 1b) verifica entry point: index.html -> fractal-explorer.html -> js/main.js -> fragments/guida.html & ./app.js
const idxPath=path.join(ROOT,'index.html');
const idxHtml=fs.existsSync(idxPath)?fs.readFileSync(idxPath,'utf8'):'';
if(!idxHtml)err('manca index.html');
else{
  if(!/url=\.\/fractal-explorer\.html/i.test(idxHtml))err('index.html: meta refresh non punta a ./fractal-explorer.html');
  if(!/href="\.\/fractal-explorer\.html"/i.test(idxHtml))err('index.html: link <a> non punta a ./fractal-explorer.html');
}
const fePath=path.join(ROOT,'fractal-explorer.html');
const feHtml=fs.existsSync(fePath)?fs.readFileSync(fePath,'utf8'):'';
if(!feHtml)err('manca fractal-explorer.html');
else{
  if(!/<script\s+type="module"\s+src="js\/main\.js"><\/script>/.test(feHtml))err('fractal-explorer.html non carica js/main.js');
}
if(fs.existsSync(path.join(JS,'main.js'))){
  const mainSrc=fs.readFileSync(path.join(JS,'main.js'),'utf8');
  if(!mainSrc.includes('../fragments/guida.html'))err('js/main.js non riferisce ../fragments/guida.html');
  if(!mainSrc.includes('./app.js'))err('js/main.js non importa ./app.js');
}

// 2) strati, cicli base, export default, Proxy e top-level await
const IMPORT_STMT_RE=/^[ \t]*import\s+(?:(?:\{[^}]*\}|\*\s*as\s+\w+|\w+(?:\s*,\s*(?:\{[^}]*\}|\*\s*as\s+\w+))?)\s+from\s+)?['"]([^'"]+)['"]/gm;
const EXPORT_DEFAULT_RE=/^[ \t]*export\s+default\b/m;
const PROXY_RE=/\bnew\s+Proxy\b|\bProxy\s*\(/;
const TLA_ALLOWED=new Set(['engine/loader.js','ui/lab.js','main.js']);

const graph=new Map();
for(const f of files){
  const r=relp(f);
  const src=fs.readFileSync(f,'utf8');
  const stripped=stripComments(src);
  const deps=[...stripped.matchAll(IMPORT_STMT_RE)].map(m=>relp(path.resolve(path.dirname(f),m[1])));
  graph.set(r,deps);
  if(EXPORT_DEFAULT_RE.test(stripped))err(r+': export default non ammesso');
  if(PROXY_RE.test(stripped))err(r+': Proxy non ammesso');
  const tla=findTopLevelAwaits(src);
  if(tla.length&&!TLA_ALLOWED.has(r))err(r+': top-level await non ammesso (righe '+tla.join(', ')+')');
}
const layer=f=>/^lib\//.test(f)?'lib':/^data\//.test(f)?'data':f==='trip/trip.js'?'trip-puro':f==='engine/loader.js'?'loader':/^core\//.test(f)?'core':'app';
const allowed={lib:['lib'],data:[],'trip-puro':[],loader:[],core:['data','core']};
for(const [f,deps] of graph){
  const l=layer(f);
  if(!allowed[l])continue;
  for(const d of deps)if(!allowed[l].includes(layer(d)))err(f+' ('+l+') non puo importare '+d);
}
const reach=(a,b,seen=new Set())=>{if(a===b)return true;if(seen.has(a))return false;seen.add(a);return (graph.get(a)||[]).some(x=>reach(x,b,seen));};
for(const f of graph.keys()){
  if(!allowed[layer(f)])continue;
  for(const d of graph.get(f))if(reach(d,f))err('ciclo che coinvolge il modulo di base '+f);
}

// 3) versione
const verSrc=fs.readFileSync(path.join(JS,'core/version.js'),'utf8');
const ver=verSrc.match(/APP_VERSION='([^']+)'/)?.[1];
const verShort=verSrc.match(/APP_VERSION_SHORT='([^']+)'/)?.[1];
const feVer=feHtml.match(/Versione ([0-9.]+) /)?.[1];
if(ver!==feVer)err('versione: core/version.js='+ver+' ma fractal-explorer.html='+feVer);
const guideVer=feHtml.match(/Guida - Ver\. ([0-9.]+)/)?.[1];
if(verShort&&guideVer!==verShort)err('guida: core/version.js='+verShort+' ma fractal-explorer.html='+guideVer);

// 4) motore = 3 script classici validi (nessun import/export, sintassi valida concatenata)
const expectedEngine=['engine-bands.js','engine-density.js','engine-main.js'];
const loaderSrc=fs.existsSync(path.join(JS,'engine/loader.js'))?fs.readFileSync(path.join(JS,'engine/loader.js'),'utf8'):'';
const loaderList=loaderSrc.match(/ENGINE_FILES=\[([^\]]+)\]/)?.[1];
const declaredEngine=loaderList?[...loaderList.matchAll(/['"]([^'"]+)['"]/g)].map(m=>m[1]):[];
if(JSON.stringify(declaredEngine)!==JSON.stringify(expectedEngine))err('engine/loader.js ENGINE_FILES diverso da '+JSON.stringify(expectedEngine));
let engineConcat='';
for(const f of expectedEngine){
  const p=path.join(JS,'engine',f);
  if(!fs.existsSync(p)){err('manca engine/'+f);continue;}
  const src=fs.readFileSync(p,'utf8');
  const stripped=stripComments(src);
  if(/^[ \t]*(?:import|export)\b/m.test(stripped))err('engine/'+f+': script classico, non puo contenere import/export');
  engineConcat+=src;
}
for(const p of engineFiles){
  const bn=path.basename(p);
  if(!expectedEngine.includes(bn))err('file motore inatteso: engine/'+bn);
}
if(engineConcat){
  try{new vm.Script(engineConcat,{filename:'engine-concat.js'});}
  catch(e){err('motore concatenato non valido come script classico: '+e.message);}
}
for(const f of ['css/base.css','css/components.css','css/responsive.css','css/trip.css','fragments/guida.html','data/lab.json']){
  if(!fs.existsSync(path.join(ROOT,f)))err('manca '+f);
}

// 5) case-sensitivity e verifica path letterali tramite git ls-files (per GitHub Pages su Linux)
const gitRes=spawnSync('git',['-c','core.quotepath=off','ls-files','-z','--cached','--others','--exclude-standard'],{cwd:ROOT});
if(gitRes.error||gitRes.status!==0){
  warn('controllo case-sensitivity saltato: git non disponibile o cartella non versionata');
}else{
  const tracked=new Set(gitRes.stdout.toString('utf8').split('\0').filter(Boolean));
  const byLower=new Map();
  for(const t of tracked){
    const k=t.toLowerCase();
    const arr=byLower.get(k)||[];
    arr.push(t);
    byLower.set(k,arr);
  }
  for(const group of byLower.values()){
    if(group.length>1)err('file che differiscono solo per il case: '+group.sort().join(' · '));
  }
  const EXTERNAL_RE=/^(?:[a-z][a-z0-9+.-]*:|\/\/|#|\/)/i;
  const checkRef=(origin,baseDir,spec)=>{
    const clean=String(spec||'').split(/[?#]/,1)[0].trim();
    if(!clean||EXTERNAL_RE.test(clean))return;
    const norm=posixPath.normalize(baseDir?posixPath.join(baseDir,clean):clean);
    if(norm.startsWith('..')){err(origin+': percorso fuori repository «'+spec+'»');return;}
    if(tracked.has(norm))return;
    const alt=byLower.get(norm.toLowerCase());
    if(alt)err(origin+': «'+spec+'» differisce per maiuscole/minuscole dal file tracciato '+alt[0]);
    else err(origin+': «'+spec+'» non corrisponde a nessun file tracciato');
  };
  for(const f of files){
    const r=relRoot(f),base=posixPath.dirname(r),stripped=stripComments(fs.readFileSync(f,'utf8'));
    for(const m of stripped.matchAll(IMPORT_STMT_RE))checkRef(r,base,m[1]);
    for(const m of stripped.matchAll(/\bimport\s*\(\s*(['"])([^'"\n]+)\1\s*\)/g))checkRef(r,base,m[2]);
    for(const m of stripped.matchAll(/\bnew\s+URL\s*\(\s*(['"])([^'"\n]+)\1\s*,\s*import\.meta\.url\s*\)/g))checkRef(r,base,m[2]);
    for(const m of stripped.matchAll(/\bfetch\s*\(\s*(['"])([^'"\n]+)\1/g))checkRef(r,'',m[2]);
  }
  for(const ef of declaredEngine)checkRef('js/engine/loader.js','js/engine',ef);
  for(const htmlFile of ['index.html','fractal-explorer.html','fragments/guida.html']){
    const hp=path.join(ROOT,htmlFile);
    if(!fs.existsSync(hp))continue;
    const hsrc=fs.readFileSync(hp,'utf8');
    for(const m of hsrc.matchAll(/\b(?:src|href)\s*=\s*(['"])([^'"\n]*)\1/gi))checkRef(htmlFile,'',m[2]);
    for(const m of hsrc.matchAll(/<meta\b[^>]*http-equiv\s*=\s*['"]refresh['"][^>]*content\s*=\s*['"][^'"]*?\burl\s*=\s*([^'"\s;>]+)/gi))checkRef(htmlFile,'',m[1]);
  }
}

console.log(files.length+' moduli collegati, '+engineFiles.length+' script motore, versione '+ver+', '+(errors?errors+' errori':'tutto ok')+(warnings.length?' ('+warnings.length+' avvisi)':''));
process.exit(errors?1:0);
