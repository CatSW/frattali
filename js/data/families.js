/* ---------- definizioni ---------- */
const CELTIC={cx:-0.4,cy:0,span:3.2},HEART={cx:-0.6,cy:0,span:1.8},PERP={cx:-1,cy:0,span:2.8},PSHIP={cx:-1,cy:-0.2,span:3.6},MAGV={cx:1.6,cy:0,span:4},BJC=[-1,-0.1],CJC=[-0.7,0.5],MJC=[2,0];

export const POLYS=[
 {name:'z³ − 1',c:[1,0,0,-1]},
 {name:'z⁴ − 1',c:[1,0,0,0,-1]},
 {name:'z⁵ − 1',c:[1,0,0,0,0,-1]},
 {name:'z⁶ + z³ − 1',c:[1,0,0,1,0,0,-1]},
 {name:'z³ − 2z + 2 (cicli neri)',c:[1,0,-2,2]},
 {name:'z⁸ + 15z⁴ − 16',c:[1,0,0,0,15,0,0,0,-16]},
 {name:'sin z',trans:0},
 {name:'cos z',trans:1},
 {name:'tan z',trans:2},
 {name:'sinh z',trans:3},
 {name:'cosh z',trans:4},
 {name:'eᶻ − a',trans:5},
 {name:'sin z − a·z',trans:6}
];

export const IFSS=[
 {name:'Felce di Barnsley',m:[[0,0,0,0.16,0,0,0.01],[0.85,0.04,-0.04,0.85,0,1.6,0.85],[0.2,-0.26,0.23,0.22,0,1.6,0.07],[-0.15,0.28,0.26,0.24,0,0.44,0.07]]},
 {name:'Albero',m:[[0,0,0,0.5,0,0,0.05],[0.42,-0.42,0.42,0.42,0,0.2,0.4],[0.42,0.42,-0.42,0.42,0,0.2,0.4],[0.1,0,0,0.1,0,0.2,0.15]]},
 {name:'Drago di Heighway',m:[[0.5,-0.5,0.5,0.5,0,0,0.5],[-0.5,-0.5,0.5,-0.5,1,0,0.5]]},
 {name:'Curva C di Lévy',m:[[0.5,-0.5,0.5,0.5,0,0,0.5],[0.5,0.5,-0.5,0.5,0.5,0.5,0.5]]},
 {name:'Triangolo di Sierpiński',m:[[0.5,0,0,0.5,0,0,1/3],[0.5,0,0,0.5,0.5,0,1/3],[0.5,0,0,0.5,0.25,0.4330127,1/3]],D:Math.log(3)/Math.log(2)}
];

/* 1.9.0 - capacita' per famiglia. escape: concetto di fuga/divergenza; phase: modi di fase pertinenti; point: evalPoint supportato;
   profile: profilo lungo un segmento (famiglie a bande con point); grid: asse della griglia ('complex'|'xy'|'rx'|'none'); newtonThresholds: soglie Newton; juliaPick: «Julia dal marker»; geo (1.14.8): controlli e misure della famiglia Geometrici. */
const CAP=o=>Object.assign({escape:true,phase:false,point:true,profile:true,grid:'complex',newtonThresholds:false,juliaPick:false,geo:false},o);

export const FAM={
 mandel:{name:'Mandelbrot e Multibrot',code:0,caps:CAP({phase:true,juliaPick:true}),axes:'complex',de:true,view:{cx:-0.6,cy:0,span:2.7},iter:300,params:['d'],
  txt:'Per ogni punto c si itera z → z^d + c partendo da z = 0: il punto appartiene all\'insieme se l\'orbita resta limitata. Con d = 2 è il Mandelbrot classico; con d più alto (Multibrot) la simmetria diventa di ordine d − 1.',
  presets:[
   {name:'Vista intera',view:{cx:-0.6,cy:0,span:2.7},p:{d:2}},
   {name:'Valle dei cavallucci marini',view:{cx:-0.7453,cy:0.1127,span:0.012},p:{d:2},style:'pavone'},
   {name:'Spirale profonda',view:{cx:-0.743643887037151,cy:0.13182590420533,span:0.0001},p:{d:2},style:'scarabeo'},
   {name:'Valle degli elefanti',view:{cx:0.2925,cy:0.0149,span:0.012},p:{d:2},style:'bronzo'},
   {name:'Dendriti vicino a c = i',view:{cx:-0.0452,cy:0.9868,span:0.03},p:{d:2},style:'neon'},
   {name:'Mini-Mandelbrot sull\'asse',view:{cx:-1.7549,cy:0,span:0.05},p:{d:2},style:'smeraldo'},
   {name:'Multibrot d = 3',view:{cx:0,cy:0,span:2.9},p:{d:3}},
   {name:'Multibrot d = 5',view:{cx:0,cy:0,span:2.3},p:{d:5},style:'scarabeo'},
   {name:'Fase finale: raggi esterni',view:{cx:-0.6,cy:0,span:2.7},p:{d:2},style:'scarabeo',src:'final',
    desc:'Il colore è l\'angolo θ di zₙ nell\'istante di fuga, da 0 a 2π, usato come posizione ciclica nella palette.\nI raggi che si aprono dal frattale sono le direzioni di fuga; i salti a ellisse separano i punti che escono a iterazioni diverse.'},
   {name:'Fase binaria (decomposizione binaria)',view:{cx:-0.6,cy:0,span:2.7},p:{d:2},style:'classico',src:'final',levels:2,
    desc:'Solo il segno di Im zₙ alla fuga: due colori.\nLe cellette seguono i raggi esterni e i gusci del tempo di fuga: è la decomposizione binaria del Mandelbrot.'},
   {name:'Stripe average: valle dei cavallucci marini',view:{cx:-0.7453,cy:0.1127,span:0.012},p:{d:2},style:'pavone',src:'stripe',stripeS:5,
    desc:'Lungo l\'orbita si media 0,5 + 0,5·sin(s·θ): l\'angolo θ di ogni passo disegna strisce, con s = 5.\nL\'interpolazione con la parte frazionaria dell\'iterazione elimina le bande. Prova altri valori di s.'},
   {name:'Deep zoom: mini-Mandelbrot di periodo 27 (~1e-30)',view:{cx:-2,cy:0,span:2e-30,hx:'-1.999999999999999178190346247658319870835545730333223498269408975940073977',hy:'0'},p:{d:2},
    desc:'Centro = nucleo di un mini-Mandelbrot di periodo 27 sull\'asse reale (Z₂₇(c) = 0, calcolato con Newton a 200 cifre; dimensione ≈ 6e-31). Oltre il limite FP64: orbita di riferimento in BigInt e perturbazione nei worker. L\'HUD indica «Precisione: estesa».'},
   {name:'Deep zoom: mini-Mandelbrot di periodo 68 (~1e-80)',view:{cx:-2,cy:0,span:8e-80,hx:'-1.99999999999999999999999999999999999999983005374680178719761953919536637620471024039770690767189088247365221124402726870309',hy:'0'},p:{d:2},
    desc:'Centro = nucleo di un mini-Mandelbrot di periodo 68 sull\'asse reale (dimensione ≈ 2,6e-80). Zoom ≈ 3e79 volte, 108 cifre decimali per il centro. Per la prova di prestazioni imposta 10000 iterazioni (auto spento).'}]},
 julia:{name:'Julia',code:1,caps:CAP({phase:true}),axes:'complex',de:true,view:{cx:0,cy:0,span:3},iter:400,params:['d','cr','ci'],
  txt:'Qui c è fisso e varia il punto di partenza z. Se c appartiene al Mandelbrot l\'insieme di Julia è connesso, altrimenti è polvere sparsa. Con c = i è una dendrite pura: connessa, senza interno, tutta rami.',
  presets:[
   {name:'Neuroni (c = −0,7269 + 0,1889i)',p:{d:2,cr:-0.7269,ci:0.1889},style:'pavone'},
   {name:'Dendrite (c = i)',p:{d:2,cr:0,ci:1},style:'neon'},
   {name:'Galassia a spirale (−0,8 + 0,156i)',p:{d:2,cr:-0.8,ci:0.156},style:'scarabeo'},
   {name:'Coniglio di Douady',p:{d:2,cr:-0.123,ci:0.745},style:'smeraldo'},
   {name:'Basilica (c = −1)',p:{d:2,cr:-1,ci:0},style:'bronzo'},
   {name:'Disco di Siegel',p:{d:2,cr:-0.390541,ci:-0.586788},style:'pavone'},
   {name:'Fulmini (−0,4 + 0,6i)',p:{d:2,cr:-0.4,ci:0.6},style:'neon'},
   {name:'Germogli (0,285 + 0,01i)',p:{d:2,cr:0.285,ci:0.01},style:'smeraldo'},
   {name:'Cubica (d = 3, c = 0,4 + 0,5i)',p:{d:3,cr:0.4,ci:0.5},style:'scarabeo'},
   {name:'Stripe average (neuroni)',p:{d:2,cr:-0.7269,ci:0.1889},style:'oro',src:'stripe',stripeS:5,
    desc:'Stesso metodo del Mandelbrot, ma con c fisso e il punto di partenza che varia.\nLe strisce seguono le linee di campo dell\'insieme di Julia. Prova s = 2 oppure s = 12 per cambiare la trama.'},
   {name:'Deep zoom: punto fisso del coniglio (~1e-60)',view:{cx:1.2765819494559259,cy:-0.4796660548973278,span:1e-60,hx:'1.2765819494559259200108923723127381391741040544095296183861895449184838612367201565202255343747097443691158200639447687889213581437331565124116072978831371443977143981491446343514848714297848097341571964542203005006122093487030248634031456594031911037156523103140772784886193212661572574823878804331',hy:'-0.479666054897327793313079723716885277958931991891790284323238956066520086154643524714676477109231303823874020348465756876490761401164493507136171128461960136248981394843149900472675819215013272284883586545694895678658035651533567755164022424708345921041201825778729918362681809191878483781090683772'},p:{d:2,cr:-0.123,ci:0.745},style:'smeraldo',
    desc:'c = −0,123 + 0,745i. Il centro è il punto fisso repulsivo β = (1 + √(1 − 4c))/2, sul bordo dell\'insieme di Julia (moltiplicatore |2β| ≈ 2,7): l\'immagine si ripete a ogni scala, con una leggera rotazione. Perturbazione con orbita del centro e orbita di 0 (per il rebasing). L\'HUD indica «Precisione: estesa».'},
   {name:'Deep zoom: punto fisso del coniglio, limite (1e-250)',view:{cx:1.2765819494559259,cy:-0.4796660548973278,span:1e-250,hx:'1.2765819494559259200108923723127381391741040544095296183861895449184838612367201565202255343747097443691158200639447687889213581437331565124116072978831371443977143981491446343514848714297848097341571964542203005006122093487030248634031456594031911037156523103140772784886193212661572574823878804331',hy:'-0.479666054897327793313079723716885277958931991891790284323238956066520086154643524714676477109231303823874020348465756876490761401164493507136171128461960136248981394843149900472675819215013272284883586545694895678658035651533567755164022424708345921041201825778729918362681809191878483781090683772'},p:{d:2,cr:-0.123,ci:0.745},style:'smeraldo',
    desc:'Stesso punto, alla profondità massima di questa versione (1e-250). Un ulteriore zoom mostra il messaggio di limite: oltre, i δ della perturbazione in FP64 andrebbero in underflow.'}]},
 ship:{name:'Burning Ship e varianti',code:2,caps:CAP({phase:true}),axes:'complex',de:false,view:{cx:-0.5,cy:0.5,span:2.6},iter:300,params:['v','jul','cr','ci'],
  txt:'Come il Mandelbrot, ma con valori assoluti dentro il passo: Burning Ship (|x|, |y|)², Celtic |Re z²|, Heart (|x| + iy)², Perpendicolare (|x| − iy)², Nave perpendicolare. Le funzioni non sono analitiche e nascono forme spigolose. L\'interruttore Julia fissa c e fa variare il punto di partenza.',
  presets:[
   {name:'Burning Ship, vista intera',view:{cx:-0.5,cy:0.5,span:2.6},p:{v:0,jul:0}},
   {name:'La nave',view:{cx:-1.76,cy:0.025,span:0.1},p:{v:0,jul:0},style:'fuoco'},
   {name:'Armada',view:{cx:-1.861,cy:0.0008,span:0.012},p:{v:0,jul:0},style:'bronzo'},
   {name:'Celtic',view:CELTIC,p:{v:1,jul:0},style:'scarabeo'},
   {name:'Heart',view:HEART,p:{v:4,jul:0},style:'pavone'},
   {name:'Perpendicolare',view:PERP,p:{v:2,jul:0},style:'smeraldo'},
   {name:'Nave perpendicolare',view:PSHIP,p:{v:3,jul:0},style:'bronzo'},
   {name:'Burning Ship Julia',view:{cx:0,cy:0,span:3},p:{v:0,jul:1,cr:BJC[0],ci:BJC[1]},style:'neon'},
   {name:'Celtic Julia',view:{cx:0,cy:0,span:3},p:{v:1,jul:1,cr:CJC[0],ci:CJC[1]},style:'pavone'}]},
 tricorn:{name:'Tricorno e Multicorn',code:3,caps:CAP({phase:true}),axes:'complex',de:false,view:{cx:-0.65,cy:0,span:2.8},iter:300,params:['d'],
  txt:'Si itera il coniugato: z → z̄^d + c. Con d = 2 è il Tricorno, con tre punte; in generale le punte sono d + 1. I confini hanno tratti rettilinei che nel Mandelbrot non esistono.',
  presets:[
   {name:'Tricorno',view:{cx:-0.65,cy:0,span:2.8},p:{d:2}},
   {name:'Multicorn d = 3',view:{cx:0,cy:0,span:2.3},p:{d:3},style:'scarabeo'},
   {name:'Multicorn d = 5',view:{cx:0,cy:0,span:2.6},p:{d:5},style:'pavone'}]},
 newton:{name:'Newton',code:5,caps:CAP({newtonThresholds:true}),axes:'complex',de:false,view:{cx:0,cy:0,span:3},iter:60,noauto:true,params:['poly','ar','ai','a0','a1'],
  txt:'Si applica il metodo di Newton z → z − a·f(z)/f\'(z) da ogni punto. Per i polinomi il colore indica la radice raggiunta; per le funzioni trascendenti (sin, cos, tan, sinh, cosh, eᶻ−a, sin z − a·z) le radici sono infinite e periodiche, i bacini formano strisce. Nero = timeout, rosso = divergenza, magenta = singolarità/NaN. I confini fra bacini sono frattali.',
  presets:[
   {name:'z³ − 1',p:{poly:0,ar:1,ai:0},view:{cx:0,cy:0,span:3},style:'pavone'},
   {name:'z⁴ − 1',p:{poly:1,ar:1,ai:0},view:{cx:0,cy:0,span:3},style:'scarabeo'},
   {name:'z⁵ − 1',p:{poly:2,ar:1,ai:0},view:{cx:0,cy:0,span:3},style:'bronzo'},
   {name:'z³ − 2z + 2: cicli che non convergono',p:{poly:4,ar:1,ai:0},view:{cx:0,cy:0,span:3.2},style:'smeraldo'},
   {name:'z⁸ + 15z⁴ − 16',p:{poly:5,ar:1,ai:0},view:{cx:0,cy:0,span:5},style:'pavone'},
   {name:'Newton rilassato (a = 1,5)',p:{poly:0,ar:1.5,ai:0},view:{cx:0,cy:0,span:3},style:'scarabeo'},
   {name:'Newton complesso (a = 1 + 0,5i)',p:{poly:0,ar:1,ai:0.5},view:{cx:0,cy:0,span:3},style:'pavone'},
   {name:'sin z (radici kπ)',p:{poly:6,ar:1,ai:0},view:{cx:0,cy:0,span:12},style:'pavone'},
   {name:'cos z',p:{poly:7,ar:1,ai:0},view:{cx:0,cy:0,span:12},style:'scarabeo'},
   {name:'tan z',p:{poly:8,ar:1,ai:0},view:{cx:0,cy:0,span:8},style:'bronzo'},
   {name:'sinh z',p:{poly:9,ar:1,ai:0},view:{cx:0,cy:0,span:10},style:'smeraldo'},
   {name:'cosh z',p:{poly:10,ar:1,ai:0},view:{cx:0,cy:0,span:10},style:'oro'},
   {name:'eᶻ − 1',p:{poly:11,ar:1,ai:0,a0:1,a1:0},view:{cx:0,cy:0,span:8},style:'pavone'},
   {name:'sin z − 0,5 z',p:{poly:12,ar:1,ai:0,a0:0.5,a1:0},view:{cx:0,cy:0,span:10},style:'scarabeo'}]},

 nova:{name:'Nova',code:6,caps:CAP({}),axes:'complex',de:false,view:{cx:-0.4,cy:0,span:2.6},iter:200,params:['n','ar','ai'],
  txt:'Un incrocio tra Newton e Mandelbrot: z → z − a·(zⁿ − 1)/(n·zⁿ⁻¹) + c, partendo da z = 1, con c che varia da pixel a pixel. Dove l\'orbita non si stabilizza compaiono copie del Mandelbrot circondate dai motivi di Newton.',
  presets:[
   {name:'Nova classico (n = 3)',p:{n:3,ar:1,ai:0},view:{cx:-0.4,cy:0,span:2.6},style:'pavone'},
   {name:'Copia del Mandelbrot in Nova',p:{n:3,ar:1,ai:0},view:{cx:-0.74,cy:0,span:0.35},style:'scarabeo'},
   {name:'Nova n = 4',p:{n:4,ar:1,ai:0},view:{cx:-0.3,cy:0,span:2.6},style:'bronzo'},
   {name:'Nova rilassato (a = 0,8)',p:{n:3,ar:0.8,ai:0},view:{cx:-0.4,cy:0,span:2.6},style:'smeraldo'}]},
 phoenix:{name:'Phoenix',code:4,caps:CAP({phase:true}),axes:'complex',de:true,view:{cx:0,cy:0,span:3},iter:300,params:['cr','ci','qr','qi'],
  txt:'Proposto da Ushiki (1988): z → z² + p + q·z_prec, cioè ogni passo ricorda anche il punto precedente. È di tipo Julia: p e q sono fissi e varia il punto di partenza.',
  presets:[
   {name:'Fenice classica (p = 0,56667, q = −0,5)',p:{cr:0.56667,ci:0,qr:-0.5,qi:0},style:'fuoco'},
   {name:'q complesso (q = −0,5 + 0,1i)',p:{cr:0.56667,ci:0,qr:-0.5,qi:0.1},style:'pavone'},
   {name:'Filamenti (p = 0,269, q = 0,01i)',p:{cr:0.269,ci:0,qr:0,qi:0.01},style:'scarabeo'}]},
 magnet:{name:'Magnet I',code:8,caps:CAP({}),axes:'complex',de:true,view:MAGV,iter:300,params:['jul','cr','ci'],
  txt:'Dalla fisica statistica: z → ((z² + c − 1)/(2z + c − 2))², partendo da z = 0. Le orbite o scappano all\'infinito o convergono al punto fisso 1. Il confine ha una struttura a petali molto diversa dal Mandelbrot. Con l\'interruttore Julia c resta fisso.',
  presets:[
   {name:'Vista intera',view:MAGV,p:{jul:0},style:'oro'},
   {name:'Julia Magnet',view:{cx:1,cy:0,span:5},p:{jul:1,cr:MJC[0],ci:MJC[1]},style:'scarabeo'}]},
 magnet2:{name:'Magnet II',code:9,caps:CAP({}),axes:'complex',de:false,view:{cx:0,cy:0,span:4},iter:300,params:['jul','cr','ci'],
  txt:'Variante di ordine superiore del Magnet I, sempre dalla fisica statistica dei magneti. La mappa razionale di grado 3 produce bacini e confini più elaborati rispetto al Magnet I. Modalità parametro (c dal piano, z₀ = 0) o Julia (c fisso). Il Distance Estimator analitico non è implementato (derivata troppo laboriosa e soggetta a errori); si usa il gradiente numerico del campo colore.',
  presets:[
   {name:'Vista intera',view:{cx:0,cy:0,span:4},p:{jul:0},style:'oro'},
   {name:'Dettaglio petali',view:{cx:1.2,cy:0,span:1.5},p:{jul:0},style:'scarabeo'},
   {name:'Julia Magnet II (c = 1)',view:{cx:0,cy:0,span:4},p:{jul:1,cr:1,ci:0},style:'pavone'}]},
 exp:{name:'Esponenziale',code:10,caps:CAP({}),axes:'complex',de:true,view:{cx:0,cy:0,span:4},iter:200,params:['jul','cr','ci'],
  txt:'Si itera z → c · e^z. In modalità parametro si parte da z = 0 (valore asintotico) e c varia sul piano; in Julia c è fisso. La fuga avviene quando Re(z) > 50 (con protezione da overflow). Con c = 1/e si osserva la biforcazione parabolica; con c ≈ 0,3 appare un bouquet di Cantor. Il mu continuo è calcolato dall’overshoot sulla soglia di Re per evitare banding.',
  presets:[
   {name:'Biforcazione parabolica (c = 1/e)',p:{jul:0,cr:0.36787944117,ci:0},view:{cx:0.25,cy:0,span:2.8},style:'pavone'},
   {name:'Bouquet di Cantor (c = 0,3)',p:{jul:0,cr:0.3,ci:0},view:{cx:0,cy:0,span:3.2},style:'scarabeo'},
   {name:'Julia esponenziale (c = 0,3)',p:{jul:1,cr:0.3,ci:0},view:{cx:0,cy:0,span:6},style:'neon'}]},
 sin:{name:'Seno',code:11,caps:CAP({}),axes:'complex',de:true,view:{cx:0,cy:0,span:5},iter:200,params:['jul','cr','ci'],
  txt:'Si itera z → c · sin(z), con la formula di sin complesso. In modalità parametro si parte dal punto critico z = π/2 e c varia sul piano; in Julia c è fisso. La fuga avviene quando |Im z| > 50 (con protezione da overflow di sinh/cosh). I confini formano strisce e isole tipiche delle funzioni intere trascendenti. Il mu continuo usa l’overshoot su |Im| per evitare banding.',
  presets:[
   {name:'Seno parametro (c = 1)',p:{jul:0,cr:1,ci:0},view:{cx:0,cy:0,span:5},style:'smeraldo'},
   {name:'Seno (c = 1 + 0,1i)',p:{jul:0,cr:1,ci:0.1},view:{cx:0,cy:0,span:5},style:'pavone'},
   {name:'Julia seno (c = 1)',p:{jul:1,cr:1,ci:0},view:{cx:0,cy:0,span:8},style:'bronzo'}]},
 buddha:{name:'Buddhabrot (traiettorie)',code:-2,caps:CAP({escape:false,phase:false,point:false,profile:false,grid:'none',newtonThresholds:false,juliaPick:false}),axes:'none',de:false,view:{cx:0,cy:-0.5,span:3.1},iter:1000,noauto:true,params:[],
  txt:'Si campionano c a caso, si seguono le orbite z → z² + c e si tengono solo quelle che scappano: ogni punto toccato dall\'orbita accende un pixel. Ne esce una figura simile a un Buddha in meditazione. Più iterazioni e più campioni, più dettaglio: l\'immagine si affina man mano che arrivano punti. Il colore dipende dalla lunghezza delle orbite.',
  presets:[
   {name:'Vista intera',view:{cx:0,cy:-0.5,span:3.1},style:'nebulosa'},
   {name:'Testa e cuore (zoom)',view:{cx:0,cy:-0.3,span:1.3},style:'nebulosa'},
   {name:'Oro su verde',view:{cx:0,cy:-0.5,span:3.1},style:'oro'}]},
 ifs:{name:'IFS e chaos game (felce, draghi)',code:-1,caps:CAP({escape:false,phase:false,point:false,profile:false,grid:'none',newtonThresholds:false,juliaPick:false}),axes:'none',de:false,view:{cx:0,cy:5,span:11},iter:0,params:['ifs'],
  txt:'Un sistema di funzioni iterate: poche trasformazioni affini, scelte a caso migliaia di volte. I punti si addensano su un\'unica figura autosimile. La felce di Barnsley ne usa solo quattro; il colore segue la densità dei punti e le trasformazioni usate.',
  presets:IFSS.map((f,i)=>({name:f.name,p:{ifs:i},style:i===0?'smeraldo':'oro'}))},
 strange:{name:'Attrattori strani',code:-3,caps:CAP({escape:false,phase:false,point:false,profile:false,grid:'xy',newtonThresholds:false,juliaPick:false}),axes:'xy',de:false,view:{cx:0,cy:0,span:4},iter:0,noauto:true,params:['var','a','b','c','d'],
  txt:'Mappe discrete dissipative: l\'attrattore ha misura di Lebesgue nulla e la dinamica è espansiva in almeno una direzione, con sensibilità alle condizioni iniziali. Clifford e de Jong usano combinazioni di seni e coseni; Hénon è un polinomio quadratico classico. Il colore segue la densità dei punti visitati (dopo un transitorio iniziale). Una stima dell\'esponente di Lyapunov massimo compare nell\'HUD quando disponibile.',
  presets:[
   {name:'Clifford (a=−1,4 · b=1,6 · c=1 · d=0,7)',view:{cx:0,cy:0,span:3.6},p:{var:0,a:-1.4,b:1.6,c:1,d:0.7},style:'pavone'},
   {name:'de Jong (a=1,641 · b=1,902 · c=0,316 · d=1,525)',view:{cx:0,cy:0,span:3.2},p:{var:1,a:1.641,b:1.902,c:0.316,d:1.525},style:'scarabeo'},
   {name:'Hénon (a=1,4 · b=0,3)',view:{cx:0.1,cy:0,span:2.8},p:{var:2,a:1.4,b:0.3,c:0,d:0},style:'fuoco'}
  ]},
 bif:{name:'Biforcazione (mappa logistica)',code:-4,caps:CAP({escape:false,phase:false,point:false,profile:false,grid:'rx',newtonThresholds:false,juliaPick:false}),axes:'rx',de:false,view:{cx:3.25,cy:0.5,span:1.5},iter:0,noauto:true,params:['axis','guides'],
  txt:'Diagramma di biforcazione della mappa logistica x ↦ r·x·(1−x). Per ogni valore del parametro sull\'asse orizzontale si scartano N_trans iterazioni a partire da x₀ = 0,5 e si accumulano N_plot stati sull\'asse verticale x ∈ [0,1]. La coniugazione topologica con la famiglia quadratica z ↦ z² + c è data da c = (r/2)(1 − r/2); il ramo utile dell\'inverso è r = 1 + √(1−4c) (con c ∈ [−2, 0,25]). Le biforcazioni di periodo-doppio convergono a r_∞ ≈ 3,56995 con rapporto di Feigenbaum δ ≈ 4,6692. In modalità c l\'asse orizzontale mostra il parametro della mappa quadratica.',
  presets:[
   {name:'Vista intera (r)',view:{cx:3.25,cy:0.5,span:1.5},p:{axis:0,guides:1},style:'fuoco'},
   {name:'Cascata (3,4–3,6)',view:{cx:3.5,cy:0.5,span:0.22},p:{axis:0,guides:1},style:'fuoco'},
   {name:'Finestra periodo 3',view:{cx:3.8284,cy:0.5,span:0.06},p:{axis:0,guides:1},style:'scarabeo'},
   {name:'Vista intera (c)',view:{cx:-0.875,cy:0.5,span:2.3},p:{axis:1,guides:1},style:'fuoco'}
  ]},
 geo:{name:'Geometrici (Koch, albero pitagorico)',code:-5,caps:CAP({escape:false,phase:false,point:false,profile:false,grid:'xy',newtonThresholds:false,juliaPick:false,geo:true}),axes:'xy',de:false,view:{cx:0,cy:0.433,span:2},iter:20,noauto:true,params:['fig','ang','niter'],
  txt:'Figure geometriche costruite per ricorsione e disegnate sullo stesso buffer di densità di IFS e attrattori. Sotto circa mezzo pixel la ricorsione si ferma e fuori dalla vista non si calcola nulla: ingrandendo, compaiono i livelli successivi, fino a quello scelto.',
  figtxt:[
   'Curva di Koch. Si parte da un segmento e si sostituisce il terzo centrale con due lati di un triangolo equilatero: ogni segmento diventa quattro segmenti lunghi un terzo. A ogni livello i lati si moltiplicano per 4 e la lunghezza per 4/3, quindi nel limite è infinita pur restando in una regione limitata. Ogni parte è una copia della curva ridotta a un terzo (quattro copie), da cui D = ln 4 / ln 3 ≈ 1,2619: più di una linea (1), meno di una superficie (2). L è la lunghezza iniziale. Il colore segue la posizione lungo la curva.',
   'Fiocco di Koch. Tre curve di Koch su un triangolo equilatero. Il perimetro cresce di 4/3 a ogni livello e diverge, ma l\'area resta limitata: al livello n vale A₀·(8/5 − 3/5·(4/9)ⁿ) e tende a 8/5 dell\'area A₀ del triangolo iniziale. Perimetro infinito, area finita. Il bordo ha la dimensione della curva, D = ln 4 / ln 3 ≈ 1,2619. L è il perimetro iniziale. Il colore segue la posizione lungo il bordo.',
   'Albero pitagorico. Si parte da un quadrato; sul suo lato superiore si costruisce un triangolo rettangolo con ipotenusa uguale a quel lato e sui due cateti altri due quadrati, e si ripete. L\'angolo θ è quello alla base sinistra: i quadrati figli hanno lato cos θ e sen θ rispetto al padre e, per il teorema di Pitagora, le loro aree sommano quella del padre. A 45° l\'albero è simmetrico. Non ha una dimensione frattale fissa come Koch: quella di similarità presuppone copie dello stesso rapporto e senza sovrapposizioni (Koch: quattro copie a un terzo). Qui le due copie hanno rapporti diversi (cos θ e sen θ, uguali solo a 45°), i quadrati sono pieni e a un certo livello si sovrappongono, quindi la somma delle loro aree non è l\'area della figura. Per questo non viene mostrata alcuna D. Il colore segue il livello di ramificazione.'
  ],
  presets:[
   {name:'Curva di Koch · livello 5',p:{fig:0,niter:5},style:'oro'},
   {name:'Fiocco di Koch · livello 5',p:{fig:1,niter:5},style:'neon'},
   {name:'Fiocco di Koch · livello 12, zoom sul vertice',p:{fig:1,niter:12},view:{cx:0,cy:1.62,span:0.22},style:'oro',desc:'Il vertice del triangolo iniziale, con tutti i livelli fino al 12.\nIl taglio sotto 0,5 px evita di tracciare dettagli non visibili: la scritta nell\'HUD lo segnala.'},
   {name:'Albero pitagorico · 45° · livello 10',p:{fig:2,ang:45,niter:10},style:'smeraldo'},
   {name:'Albero pitagorico · 30° · livello 11',p:{fig:2,ang:30,niter:11},style:'bronzo'},
   {name:'Albero pitagorico · 60° · livello 11',p:{fig:2,ang:60,niter:11},style:'scarabeo'}
  ]}
};

export const PARAMDEF={
 d:{label:'Potenza d',min:2,max:8,step:1},
 cr:{label:'Re c / Re p',min:-2,max:2,step:0.0001},
 ci:{label:'Im c / Im p',min:-2,max:2,step:0.0001},
 qr:{label:'Re q',min:-1.5,max:1.5,step:0.0001},
 qi:{label:'Im q',min:-1.5,max:1.5,step:0.0001},
 ar:{label:'Rilassamento Re a',min:0.1,max:2,step:0.01},
 ai:{label:'Rilassamento Im a',min:-1,max:1,step:0.01},
 n:{label:'Grado n',min:3,max:8,step:1},
 v:{label:'Variante',options:['Burning Ship','Celtic','Perpendicolare','Nave perpendicolare','Heart']},
 jul:{label:'Modo',options:['Mandelbrot (c = pixel)','Julia (c fisso)']},
 poly:{label:'Funzione',options:POLYS.map(p=>p.name)},
 a0:{label:'Parametro Re a',min:-2,max:2,step:0.01},
 a1:{label:'Parametro Im a',min:-2,max:2,step:0.01},

 ifs:{label:'Figura',options:IFSS.map(p=>p.name)},
 var:{label:'Variante',options:['Clifford','de Jong','Hénon']},
 a:{label:'Parametro a',min:-3,max:3,step:0.001},
 b:{label:'Parametro b',min:-3,max:3,step:0.001},
 c:{label:'Parametro c',min:-3,max:3,step:0.001},
 // 1.17.0: niente seconda chiave d (sovrascriveva Potenza d); gli attrattori usano paramDefOf('d')
 axis:{label:'Asse',options:['r (logistica)','c (quadratica)']},
 guides:{label:'Linee guida',options:['Nascoste','Visibili']},
 fig:{label:'Figura',options:['Curva di Koch','Fiocco di Koch','Albero pitagorico']},
 ang:{label:'Angolo θ dell\'albero (°)',min:5,max:85,step:0.5},
 niter:{label:'Iterazioni',min:1,max:12,step:1}
};

// 1.17.0: definizione del parametro d dipendente dalla famiglia (potenza vs Clifford/de Jong)
export const PARAMDEF_STRANGE_D={label:'Parametro d',min:-3,max:3,step:0.001};
