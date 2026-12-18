/* ---------- 1.16.0 — Deep zoom, parte A: centro ad alta precisione (BigInt a virgola fissa decimale) ---------- */
// La vista conserva cx, cy, span in double come prima; sotto HP_ON_SPAN porta in più hp={x,y,K}: x,y = centro × 10^K (BigInt), K = cifre decimali adattive a −log10(span).
// Sorgente del centro: le stringhe decimali dello stato v:1 (se manca hp, String(cx)). Senza BigInt tutto resta in FP64 e nessuna funzione solleva errori.
export const HP_BIG=(typeof BigInt==='function');

export const DEEP_S=1e-13;
         // span/H sotto cui, per Mandelbrot d=2, si attiva la perturbazione
export const HP_ON_SPAN=1e-8;
      // sotto questo span la vista mantiene anche hp (margine per canvas molto alti)
export const DEEP_MIN_SPAN=1e-250;
 // 1.16.5 (parte B): limite della perturbazione in FP64. Oltre, i δ si avvicinano al minimo normale (2.2e-308) e Number(BigInt)/Number('1e-K') escono dal range: la vista si ferma qui
export const DEEP_ITER_MAX=100000,DEEP_ITER_SPAN=1e-10;
 // 1.16.5: tetto delle iterazioni automatiche con perturbazione (prima 50000 per tutte le viste)
const HP_MARGIN=28;
         // cifre decimali di margine oltre −log10(span)
const _P10={};

export function p10(k){return _P10[k]||(_P10[k]=BigInt('1'+'0'.repeat(k)));}

export function hpK(span){return Math.max(40,Math.ceil(-Math.log10(span>0?span:1))+HP_MARGIN);}

// stringa decimale (anche esponenziale, virgola ammessa) -> BigInt scalato 10^K, troncato; null se non valida
export function hpParse(str,K){
 try{
  const s=String(str).trim().replace('−','-').replace(',','.');
  if(s.length>4000)return null;
  const m=/^([+-]?)(\d*)\.?(\d*)(?:[eE]([+-]?\d+))?$/.exec(s);
  if(!m||(m[2]===''&&m[3]===''))return null;
  const ex=m[4]?parseInt(m[4],10):0;if(!(Math.abs(ex)<=2000))return null;
  const dg=BigInt((m[2]+m[3])||'0'),sh=K+ex-m[3].length,v=sh>=0?dg*p10(sh):dg/p10(-sh);
  return m[1]==='-'?-v:v;
 }catch(e){return null;}
}

export function hpStr(x,K){
 const neg=x<BigInt(0),a=neg?-x:x,s=a.toString().padStart(K+1,'0'),ip=s.slice(0,s.length-K),fp=s.slice(s.length-K).replace(/0+$/,'');
 return (neg&&/[1-9]/.test(ip+fp)?'-':'')+ip+(fp?'.'+fp:'');
}

export function hpNum(x,K){return +hpStr(x,K);}
 // Number() della stringa: arrotondamento corretto
export function hpFromDouble(d,K){if(!isFinite(d)||d===0)return BigInt(0);const v=hpParse(d.toExponential(16),K);return v===null?BigInt(0):v;}

export function hpRes(h,K){ // riscala {x,y,K}: padding con zeri se K cresce, troncamento se cala
 if(h.K===K)return h;
 if(K>h.K){const f=p10(K-h.K);return {x:h.x*f,y:h.y*f,K};}
 const f=p10(h.K-K);return {x:h.x/f,y:h.y/f,K};
}

export function hpDiff(a,b){ // a−b in double: {x,y,K} − {x,y,K}
 const K=Math.max(a.K,b.K),A=hpRes(a,K),B=hpRes(b,K),sc=Number('1e-'+K);
 return [Number(A.x-B.x)*sc,Number(A.y-B.y)*sc];
}

export function hpFmt(x,K,dig){ // troncato a dig decimali, formato italiano
 const s=hpStr(x,K),i=s.indexOf('.');
 return (i<0?s:s.slice(0,Math.min(s.length,i+1+dig))).replace('-','−').replace('.',',');
}
