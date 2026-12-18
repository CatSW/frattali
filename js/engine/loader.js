// Sorgente del motore (classico, non modulo): si legge da 3 file contigui e si concatena. La concatenazione e' identica byte per byte al vecchio <script id="wsrc">.
const ENGINE_FILES=['engine-bands.js','engine-density.js','engine-main.js'];
//@begin-src
export const SRC=(await Promise.all(ENGINE_FILES.map(async f=>{const r=await fetch(new URL(f,import.meta.url));if(!r.ok)throw new Error('motore: '+f+' '+r.status);return r.text();}))).join('');
//@end-src
export const LIB=new Function(SRC+'\nreturn {computeBand:computeBand,setOrbit:setOrbit,evalPointDeep:evalPointDeep,evalPoint:evalPoint,computeMS:computeMS,computeIFS:computeIFS,computeBuddha:computeBuddha,computeAttractor:computeAttractor,computeBif:computeBif,computeGeo:computeGeo,geoBBox:geoBBox};')();
