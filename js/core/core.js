import {FAM, PARAMDEF, PARAMDEF_STRANGE_D} from '../data/families.js';

export const RT={}; // variabili di runtime condivise tra moduli (scrivibili solo via RT.x)


export const $=id=>document.getElementById(id);

export function paramDefOf(k,fam){if(k==='d'&&(fam||S.fam)==='strange')return PARAMDEF_STRANGE_D;return PARAMDEF[k];}

/* ---------- stato ---------- */
export const S={fam:'mandel',P:{},iterBase:{},auto:true,qual:'normale',
 pal:'pavone',mode:'smooth',inmode:'flat',incol:'#000000',dens:1,off:0,glow:1,
 light:0.85,az:135,el:45,relief:8,shin:40,irid:0.15,pick:false,anim:false,grid:false,
 src:'iter',alpha:1,stripeS:5,levels:0};
 // 1.10.0: fonte colore ('iter'|'final'|'stripe'|'mean'), peso alpha (1 = solo fase), frequenza stripe s, livelli (0 = continuo, 2 = binario)
export const PHM={final:1,stripe:2,mean:3};

// 1.17.0: niente chiave d duplicata nel letterale comune (prima d:2 poi d:0.7 → d restava 0,7 per tutte le famiglie → Julia/Tricorno neri all'avvio)
for(const f in FAM){S.P[f]={d:2,cr:-0.7269,ci:0.1889,qr:-0.5,qi:0,ar:1,ai:0,n:3,poly:0,ifs:0,v:0,jul:0,a0:1,a1:0,var:0,a:-1.4,b:1.6,c:1};S.iterBase[f]=FAM[f].iter;}

S.P.strange={var:0,a:-1.4,b:1.6,c:1,d:0.7};

S.P.bif={axis:0,guides:1};

S.P.geo={fig:0,ang:45,niter:5};

S.P.phoenix.cr=0.56667;
S.P.phoenix.ci=0;

S.nw={};
 // override soglie Newton (solo campi diversi dal default, già validati)
export const hist=[];
