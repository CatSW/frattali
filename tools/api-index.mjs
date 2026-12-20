#!/usr/bin/env node
// Genera docs/API.md: per ogni modulo, export (con firme), import per origine, scritture su S e uso di RT.
// Serve per le sessioni AI: allegare il modulo da modificare + la sola sezione di questo indice per i moduli che importa.
// Nessuna dipendenza esterna (solo Node >= 18).   Uso: node tools/api-index.mjs
//   Estratto per una sessione:  node tools/api-index.mjs --pack view/viewport.js view/overlays.js
//   (stampa solo gli export dei moduli IMPORTATI da quelli indicati, esclusi i moduli indicati stessi)
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const JS=path.join(ROOT,'js');
const files=[];
(function walk(d){
  for(const f of fs.readdirSync(d,{withFileTypes:true})){
    const p=path.join(d,f.name);
    if(f.isDirectory())walk(p);
    else if(f.name.endsWith('.js'))files.push(p);
  }
})(JS);
files.sort();
const rel=p=>path.relative(JS,p).replace(/\\/g,'/');
const first=src=>{const m=src.match(/^\/\*+\s*(.*?)\s*\*\/|^\/\/\s*(.*)$/m);return m?(m[1]||m[2]||'').slice(0,140):'';};

// Tokenizer JS sufficiente per estrarre import/export di primo livello, metodi di classe e codice privo di commenti/stringhe.
function tokenizeModule(src){
  const n=src.length,tokens=[],codeParts=[];
  const RE_PREV=new Set(['','(','[','{',',',';',':','=','!','?','&','|','return','case','throw','await','typeof','void','delete','=>']);
  let i=0,prevTok='',braceDepth=0;
  const tplStack=[];

  function scanTemplate(startPos){
    let j=startPos;
    while(j<n){
      const c=src[j];
      if(c==='\\'){j+=2;continue;}
      if(c==='$'&&src[j+1]==='{'){
        tokens.push({k:'TPL',v:'`...${',start:startPos,end:j+2});
        codeParts.push(' "" ');
        tplStack.push(braceDepth);
        braceDepth++;
        tokens.push({k:'OP',v:'{',start:j+1,end:j+2});
        return j+2;
      }
      if(c==='`'){
        tokens.push({k:'STR',v:'`...`',start:startPos,end:j+1});
        codeParts.push('""');
        return j+1;
      }
      j++;
    }
    tokens.push({k:'STR',v:'`...`',start:startPos,end:n});
    codeParts.push('""');
    return n;
  }

  while(i<n){
    const ch=src[i];
    if(/\s/.test(ch)){
      let j=i+1;while(j<n&&/\s/.test(src[j]))j++;
      codeParts.push(src.slice(i,j));i=j;continue;
    }
    if(ch==='/'&&i+1<n){
      if(src[i+1]==='/'){
        const j=src.indexOf('\n',i);
        i=j<0?n:j;codeParts.push(' ');continue;
      }
      if(src[i+1]==='*'){
        const j=src.indexOf('*/',i+2);
        i=j<0?n:j+2;codeParts.push(' ');continue;
      }
      if(RE_PREV.has(prevTok)){
        const s0=i;i++;let inCls=false;
        while(i<n){
          const c=src[i];
          if(c==='\\'){i+=2;continue;}
          if(c==='[')inCls=true;
          else if(c===']')inCls=false;
          else if(c==='/'&&!inCls){i++;break;}
          i++;
        }
        while(i<n&&/[a-zA-Z]/.test(src[i]))i++;
        tokens.push({k:'REGEX',v:'/.../',start:s0,end:i});
        codeParts.push('/(?:)/');
        prevTok='REGEX';continue;
      }
    }
    if(ch==='"'||ch==="'"){
      const q=ch,s0=i;i++;
      while(i<n){
        const c=src[i];
        if(c==='\\'){i+=2;continue;}
        if(c===q){i++;break;}
        i++;
      }
      tokens.push({k:'STR',v:src.slice(s0,i),start:s0,end:i});
      codeParts.push('""');
      prevTok='STR';continue;
    }
    if(ch==='`'){
      i=scanTemplate(i+1);
      prevTok='STR';continue;
    }
    if(/[a-zA-Z_$]/.test(ch)){
      let j=i+1;while(j<n&&/[a-zA-Z0-9_$]/.test(src[j]))j++;
      const w=src.slice(i,j);
      tokens.push({k:'ID',v:w,start:i,end:j});
      codeParts.push(w);
      prevTok=w;i=j;continue;
    }
    if(/[0-9]/.test(ch)){
      let j=i+1;while(j<n&&/[a-zA-Z0-9_.]/.test(src[j]))j++;
      const num=src.slice(i,j);
      tokens.push({k:'NUM',v:num,start:i,end:j});
      codeParts.push(num);
      prevTok='NUM';i=j;continue;
    }
    if(ch==='{'){
      braceDepth++;
      tokens.push({k:'OP',v:'{',start:i,end:i+1});
      codeParts.push('{');
      prevTok='{';i++;continue;
    }
    if(ch==='}'){
      braceDepth--;
      tokens.push({k:'OP',v:'}',start:i,end:i+1});
      codeParts.push('}');
      if(tplStack.length&&braceDepth===tplStack[tplStack.length-1]){
        tplStack.pop();
        i=scanTemplate(i+1);
        prevTok='STR';continue;
      }
      prevTok='}';i++;continue;
    }
    const two=src.slice(i,i+2),three=src.slice(i,i+3);
    const op=three==='==='||three==='!=='||three==='...'||three==='||='||three==='??='?three
      :two==='=>'||two==='=='||two==='!='||two==='<='||two==='>='||two==='&&'||two==='||'||two==='??'||two==='+='||two==='-='||two==='*='||two==='/='||two==='++'||two==='--'?two
      :ch;
    tokens.push({k:'OP',v:op,start:i,end:i+op.length});
    codeParts.push(op);
    prevTok=op;i+=op.length;
  }
  return {tokens,codeOnly:codeParts.join('')};
}

function unquote(strTok){
  const v=strTok.v;
  return v.slice(1,-1).replace(/\\(['"\\])/g,'$1');
}

function matchClosing(tokens,openIdx,openCh,closeCh){
  let d=0;
  for(let k=openIdx;k<tokens.length;k++){
    if(tokens[k].v===openCh)d++;
    else if(tokens[k].v===closeCh){d--;if(d===0)return k;}
  }
  return tokens.length-1;
}

function formatParams(src,tokens,openIdx,closeIdx){
  const out=[];
  let d=0,curStart=tokens[openIdx].end;
  for(let k=openIdx+1;k<closeIdx;k++){
    const v=tokens[k].v;
    if(v==='('||v==='['||v==='{')d++;
    else if(v===')'||v===']'||v==='}')d--;
    else if(v===','&&d===0){
      const chunk=src.slice(curStart,tokens[k].start).trim();
      if(chunk)out.push(chunk);
      curStart=tokens[k].end;
    }
  }
  const last=src.slice(curStart,tokens[closeIdx].start).trim();
  if(last)out.push(last);
  return out.join(', ');
}

function parseModule(src,r){
  const {tokens,codeOnly}=tokenizeModule(src);
  const ex=[],im=[];
  let depth=0;
  for(let i=0;i<tokens.length;i++){
    const t=tokens[i];
    if(t.v==='{'||t.v==='('||t.v==='['){depth++;continue;}
    if(t.v==='}'||t.v===')'||t.v===']'){depth--;continue;}
    if(depth!==0)continue;

    if(t.k==='ID'&&t.v==='import'){
      const nx=tokens[i+1];
      if(!nx||nx.v==='('||nx.v==='.')continue;
      if(nx.k==='STR'){
        im.push({from:path.posix.normalize(path.posix.join(path.posix.dirname(r),unquote(nx))),names:[]});
        i++;continue;
      }
      const names=[];let k=i+1;
      while(k<tokens.length&&!(tokens[k].k==='ID'&&tokens[k].v==='from')&&tokens[k].v!==';'){
        const cur=tokens[k];
        if(cur.v==='{'){
          const endB=matchClosing(tokens,k,'{','}');
          let m=k+1;
          while(m<endB){
            if(tokens[m].k==='ID'){
              if(tokens[m+1]?.v==='as'&&tokens[m+2]?.k==='ID'){names.push(tokens[m+2].v);m+=3;}
              else{names.push(tokens[m].v);m++;}
            }else m++;
          }
          k=endB+1;continue;
        }
        if(cur.v==='*'&&tokens[k+1]?.v==='as'&&tokens[k+2]?.k==='ID'){
          names.push(tokens[k+2].v);k+=3;continue;
        }
        if(cur.k==='ID'){names.push(cur.v);}
        k++;
      }
      if(tokens[k]?.v==='from'&&tokens[k+1]?.k==='STR'){
        im.push({from:path.posix.normalize(path.posix.join(path.posix.dirname(r),unquote(tokens[k+1]))),names});
        i=k+1;
      }
      continue;
    }

    if(t.k==='ID'&&t.v==='export'){
      let k=i+1;
      const isAsync=tokens[k]?.k==='ID'&&tokens[k].v==='async';
      if(isAsync)k++;
      const kw=tokens[k];
      if(!kw)continue;

      if(kw.k==='ID'&&kw.v==='function'){
        let p=k+1;
        if(tokens[p]?.v==='*')p++;
        const fnName=tokens[p]?.v;
        const op=tokens[p+1]?.v==='('?p+1:-1;
        if(fnName&&op>=0){
          const cl=matchClosing(tokens,op,'(',')');
          ex.push((isAsync?'async ':'')+'function '+fnName+'('+formatParams(src,tokens,op,cl)+')');
          const bodyOpen=tokens[cl+1]?.v==='{'?cl+1:-1;
          if(bodyOpen>=0)i=matchClosing(tokens,bodyOpen,'{','}');
        }
        continue;
      }

      if(kw.k==='ID'&&kw.v==='class'){
        const clsName=tokens[k+1]?.v;
        let b=k+2;
        while(b<tokens.length&&tokens[b].v!=='{')b++;
        if(clsName&&tokens[b]?.v==='{'){
          const bEnd=matchClosing(tokens,b,'{','}');
          const methods=[];
          let m=b+1;
          while(m<bEnd){
            if(tokens[m].v===';'){m++;continue;}
            let kind='method',name='';
            while(m<bEnd){
              const mv=tokens[m].v;
              if(mv==='('||mv==='='||mv==='{'||mv===';')break;
              if((mv==='static'||mv==='async'||mv==='get'||mv==='set'||mv==='*')&&tokens[m+1]?.v!=='('){
                if(mv==='get'||mv==='set')kind=mv;
                m++;continue;
              }
              name=mv;m++;break;
            }
            if(tokens[m]?.v==='('){
              const pEnd=matchClosing(tokens,m,'(',')');
              if(name&&name!=='constructor'&&kind==='method')methods.push(name);
              m=pEnd+1;
              if(tokens[m]?.v==='{')m=matchClosing(tokens,m,'{','}')+1;
            }else if(tokens[m]?.v==='{'){
              m=matchClosing(tokens,m,'{','}')+1;
            }else{
              let d0=0;
              while(m<bEnd){
                const v=tokens[m].v;
                if(v==='('||v==='['||v==='{')d0++;
                else if(v===')'||v===']'||v==='}')d0--;
                else if(v===';'&&d0===0){m++;break;}
                m++;
              }
            }
          }
          ex.push('class '+clsName+' { '+methods.join(', ')+' }');
          i=bEnd;
        }
        continue;
      }

      if(kw.k==='ID'&&(kw.v==='const'||kw.v==='let'||kw.v==='var')){
        const declKind=kw.v;
        let p=k+1;
        while(p<tokens.length&&tokens[p].v!==';'){
          if(tokens[p].k!=='ID'){p++;continue;}
          const vName=tokens[p].v;
          p++;
          let fnSig=null;
          if(tokens[p]?.v==='='){
            p++;
            let e=p;
            const eAsync=tokens[e]?.k==='ID'&&tokens[e].v==='async';
            if(eAsync)e++;
            if(tokens[e]?.k==='ID'&&tokens[e].v==='function'){
              let fp=e+1;
              if(tokens[fp]?.v==='*')fp++;
              if(tokens[fp]?.k==='ID')fp++;
              if(tokens[fp]?.v==='('){
                const cl=matchClosing(tokens,fp,'(',')');
                fnSig=formatParams(src,tokens,fp,cl);
              }
            }else if(tokens[e]?.k==='ID'&&tokens[e+1]?.v==='=>'){
              fnSig=tokens[e].v;
            }else if(tokens[e]?.v==='('){
              const cl=matchClosing(tokens,e,'(',')');
              if(tokens[cl+1]?.v==='=>')fnSig=formatParams(src,tokens,e,cl);
            }
            let d0=0;
            while(p<tokens.length){
              const v=tokens[p].v;
              if(v==='('||v==='['||v==='{')d0++;
              else if(v===')'||v===']'||v==='}')d0--;
              else if((v===','||v===';')&&d0===0)break;
              p++;
            }
          }
          ex.push(declKind+' '+vName+(fnSig!==null?'('+fnSig+')':''));
          if(tokens[p]?.v===',')p++;
        }
        i=p;
        continue;
      }

      if(kw.v==='{'){
        const endB=matchClosing(tokens,k,'{','}');
        let m=k+1;
        while(m<endB){
          if(tokens[m].k==='ID'){
            if(tokens[m+1]?.v==='as'&&tokens[m+2]?.k==='ID'){ex.push(tokens[m+2].v);m+=3;}
            else{ex.push(tokens[m].v);m++;}
          }else m++;
        }
        i=endB;
      }
    }
  }
  return {ex,im,codeOnly};
}

const info={},rtUse={},sWrite={};
for(const f of files){
  const r=rel(f),src=fs.readFileSync(f,'utf8');
  if(/^engine\/engine-/.test(r)){
    info[r]={size:src.length,exports:[],imports:[],note:'script classico (non modulo): concatenato da engine/loader.js'};
    continue;
  }
  const {ex,im,codeOnly}=parseModule(src,r);
  info[r]={size:src.length,exports:ex,imports:im,note:first(src)};
  for(const m of codeOnly.matchAll(/\bRT\.([A-Za-z_]\w*)/g)){(rtUse[m[1]]??={})[r]=1;}
  for(const m of codeOnly.matchAll(/\bS\.([A-Za-z_]\w*)(?:\.[A-Za-z_]\w*|\[[^\]]*\])*\s*(?:=(?!=)|\+=|-=|\*=|\/=|\|\|=|\?\?=|\+\+|--)/g)){(sWrite[m[1]]??={})[r]=1;}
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
md+='Per lavorare su un modulo: allegare il suo file e, di questa pagina, le sezioni dei moduli dei quali importa. Le firme sono quelle del codice; il significato e\' nei commenti dei singoli moduli.\n\n';
for(const r of Object.keys(info)){
  const i=info[r];md+='## `js/'+r+'` — '+(i.size/1024).toFixed(1)+' KB\n';if(i.note)md+='_'+i.note+'_\n';
  if(i.exports.length)md+='\n**Esporta**\n'+i.exports.map(e=>'- `'+e+'`').join('\n')+'\n';
  if(i.imports.length)md+='\n**Importa**\n'+i.imports.map(x=>'- da `'+x.from+'`'+(x.names.length?': '+x.names.map(n=>'`'+n+'`').join(', '):' _(solo effetto)_')).join('\n')+'\n';
  md+='\n';
}
md+='## Variabili di runtime condivise (`RT`, in `core/core.js`)\n\n| Nome | Moduli che lo usano |\n|---|---|\n'+Object.keys(rtUse).sort().map(k=>'| `RT.'+k+'` | '+Object.keys(rtUse[k]).join(', ')+' |').join('\n')+'\n\n';
md+='## Chi scrive su `S` (stato globale, `core/core.js`)\n\nRicerca testuale delle assegnazioni `S.chiave... =`: indicativa, utile per capire quale modulo e\' il proprietario di una chiave.\n\n| Chiave | Moduli che la scrivono |\n|---|---|\n'+Object.keys(sWrite).sort().map(k=>'| `S.'+k+'` | '+Object.keys(sWrite[k]).join(', ')+' |').join('\n')+'\n';
fs.mkdirSync(path.join(ROOT,'docs'),{recursive:true});fs.writeFileSync(path.join(ROOT,'docs/API.md'),md);
console.log('docs/API.md:',Math.round(md.length/1024)+' KB,',Object.keys(info).length,'moduli');