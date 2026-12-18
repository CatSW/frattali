#!/usr/bin/env node
// Test di non regressione del modello Viaggi (modulo puro): travelToState su viaggi di prova, hash per campione.
// Uso: node tests/golden-trip.mjs            confronta con tests/golden/trip.json
//      node tests/golden-trip.mjs --update   riscrive il golden (solo se il cambiamento e' voluto)
import fs from 'node:fs';import path from 'node:path';import crypto from 'node:crypto';import {fileURLToPath} from 'node:url';
const HERE=path.dirname(fileURLToPath(import.meta.url));
const sha=s=>crypto.createHash('sha1').update(s).digest('hex').slice(0,10);
export function runFixtures(Trip,paramKind){
  const ST=JSON.parse(fs.readFileSync(path.join(HERE,'fixtures/trip-states.json'),'utf8'));
  const OPTS={paramKind};
  const E=Object.keys(Trip.EASINGS);
  const defs={
    'zoom-ottimale':{names:['mandel#0','x-deep14','mandel#1'],rotta:'ottimale',dur:[0,5,4],pausa:[0.5,0.5,0.5]},
    'zoom-lineare':{names:['mandel#0','mandel#1','x-deep14'],rotta:'lineare',dur:[0,3,6],pausa:[0,1,0]},
    'spline-4':{names:['mandel#0','mandel#1','x-deep14','x-2views'],rotta:'spline',dur:[0,4,4,4],pausa:[0.25,0.25,0.25,0.25]},
    'cambio-famiglia':{names:['mandel#0','julia#0','newton#0'],rotta:'ottimale',dur:[0,4,4],pausa:[0.5,0.5,0.5]},
    'easing-vari':{names:['mandel#0','mandel#1','x-deep14','mandel#0'],rotta:'ottimale',dur:[0,3,3,3],pausa:[0,0,0,0],easings:E},
  };
  const res={};
  for(const [name,d] of Object.entries(defs)){
    const base=ST[d.names[0]];
    let trip=Trip.create(base,name);
    d.names.forEach((n,i)=>{Trip.addTappa(trip,ST[n],'T'+(i+1));});
    d.names.forEach((n,i)=>{Trip.setField(trip,i,'durata',d.dur[i]);Trip.setField(trip,i,'pausa',d.pausa[i]);Trip.setField(trip,i,'rotta',d.rotta);if(d.easings)Trip.setField(trip,i,'easing',d.easings[i%d.easings.length]);});
    const T=Trip.duration(trip);const hs=[];
    const ts=[0,T];for(let k=1;k<41;k++)ts.push(T*k/41);
    ts.push(T+1);
    for(const t of ts){let o;try{o=JSON.stringify(Trip.travelToState(trip,t,OPTS));}catch(e){o='ERR '+e.message;}hs.push(sha(o));}
    res[name]={T:Math.round(T*1000)/1000,json:sha(Trip.toJSON(trip)),h:hs};
  }
  return res;
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
  const {Trip}=await import('../js/trip/trip.js');
  const {paramDefOf}=await import('../js/core/core.js');
  const paramKind=(fam,k)=>{const d=paramDefOf(k,fam);if(d&&d.options)return 'disc';if(d&&d.step===1)return 'int';return 'num';};
  const got=runFixtures(Trip,paramKind);
  const G=path.join(HERE,'golden/trip.json');
  if(process.argv.includes('--update')){fs.writeFileSync(G,JSON.stringify(got,null,1));console.log('golden aggiornato');process.exit(0);}
  const exp=JSON.parse(fs.readFileSync(G,'utf8'));let bad=0;
  for(const k of Object.keys(exp)){const a=JSON.stringify(exp[k]),b=JSON.stringify(got[k]);if(a!==b){bad++;const i=exp[k].h.findIndex((x,j)=>x!==got[k]?.h[j]);console.log('DIFF',k,'primo campione diverso:',i,'durata',exp[k].T,'->',got[k]?.T,'json',exp[k].json===got[k]?.json?'=':'diverso');}}
  console.log(bad?bad+' viaggi diversi su '+Object.keys(exp).length:Object.keys(exp).length+' viaggi identici al golden');process.exit(bad?1:0);
}
