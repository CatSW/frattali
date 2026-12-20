---
title: Piano Multi-Task mandrake - UI/UX, PWA ed Evoluzione Modulare
solution: frattali
alias: mandrake
updated: 2026-12-20
status: IN_PROGRESS
workflow: TDM 1.6
---

## M1 — Rifinimento UI/UX PC & Mobile e Griglia Dinamica [DETTAGLIATA]

### 1.1 Header, pulsanti Condividi/Guida, versione 2.2.0 e didascalie inline
<task tid="1.1">
Title: Header, pulsanti Condividi/Guida, versione 2.2.0 e didascalie inline
Objective: Aggiornare la versione a 2.2.0, uniformare i pulsanti #share e #guide (icona SVG + label su Mobile e Desktop), rendere la barra palette #legend sempre visibile su Mobile e sostituire le didascalie collassate vuote con anteprime a 2 righe (Mobile) e blocco unico espanso sotto la toolbar (Desktop).
Risk: R2 · Dependencies: none · Doc impact: note
Target Paths / Actions:
- Aggiornare js/core/version.js: APP_VERSION='2.2.0', APP_VERSION_SHORT='2.2', mantenendo invariato GUIDE_URL (link esterno al Readme.md su GitHub, distinto dalla Guida didattica in-app #guida-mount).
- Aggiornare fractal-explorer.html:
  - allineare la riga versione ("Versione 2.2.0 · 20 dicembre 2026") e il testo iniziale di #guide ("Guida - Ver. 2.2");
  - aggiungere dentro <a id="guide"> l'icona SVG libro aperto (16x16, viewBox="0 0 24 24", stroke="currentColor", stroke-width="2", stroke-linecap="round", stroke-linejoin="round", aria-hidden="true") prima dello <span> testuale, applicando display:inline-flex;align-items:center;gap:6px come su #share;
  - preservare tutti gli ID DOM pubblici (#share, #guide, #legend, #famtxt, #status, #guida-mount).
- Aggiornare js/ui/params.js (makeInfo): supportare un'opzione di anteprima compatta (es. preview: true / classe dedicata) in cui, nello stato chiuso, l'elemento resta visibile con anteprima a 2 righe troncate da ellissi (...) affiancata all'icona (i) a sinistra (zero spazio vuoto nero) e cliccabile sull'anteprima stessa per espandere/collassare il testo completo.
- Aggiornare js/ui/shell.js e js/view/legend.js:
  - in applyMode() aggiornare solo lo <span> di #guide (wide -> "Guida - Ver. " + APP_VERSION_SHORT, !wide -> "Guida") preservando l'SVG del libro, e aggiornare #verinfo con APP_VERSION;
  - su Mobile (!wide): rimuovere il wrapper LG.info = makeInfo('legenda', ...) cosi' #legend (barra palette colori) resta sempre visibile di default sotto la viewport senza la prima icona (i); mantenere due blocchi didascalia separati con anteprima a 2 righe chiusa di default: (1) introduzione sotto il titolo prefissata dinamicamente da "Ver. " + APP_VERSION + " — ", (2) blocco tecnico (#lgtxt + #famtxt) sotto #status/tempi di calcolo;
  - su Desktop (wide): rimuovere la descrizione .lede da sotto <h1> e accorpare in un unico contenitore sotto #mainbar (sopra la Guida didattica) le tre parti informative (introduzione/comandi, nota tecnica criteri di arresto/colori, definizione iterativa #famtxt), controllato da una singola icona (i) a sinistra (nessuna icona a destra) ed espanso di default (anche su schermi bassi, collassabile al clic), mantenendo aggiornati i contenuti dinamici di legendSync() e famNoteSync().
- Aggiornare css/base.css, css/components.css e css/responsive.css:
  - rimuovere html:not([data-ui=wide]) #share span{display:none} in modo che #share e #guide mostrino sempre icona SVG + label sia su Mobile che su Desktop;
  - stilare l'allineamento orizzontale (i) a sinistra + testo inline con anteprima a 2 righe (-webkit-line-clamp: 2; text-overflow: ellipsis) e il blocco didascalia aggregata su Desktop;
  - preservare il comportamento della fisarmonica #guida-mount in fondo alla pagina.
- Eseguire node tools/check-modules.mjs, python tools/check-deps.py e node --test tests/unit/*.test.mjs.
- Registrare la nota di chiusura in .ai-context/doc-notes/1.1.md (max 15 righe).
Acceptance criteria:
- js/core/version.js espone APP_VERSION='2.2.0' e APP_VERSION_SHORT='2.2', coerente con fractal-explorer.html.
- #share e #guide mostrano entrambi icona SVG + label su Mobile e Desktop; #guide mantiene la destinazione esterna verso Readme.md distinta dalla guida in-app.
- Su Mobile #legend e' sempre visibile sotto la viewport e le due didascalie mostrano l'anteprima a 2 righe con (i) a sinistra espandibile al clic (intro prefissata da "Ver. 2.2.0 — ").
- Su Desktop le 3 didascalie sono accorpate sotto #mainbar in un blocco unico espanso di default con singola icona (i) a sinistra.
- node tools/check-modules.mjs, python tools/check-deps.py e node --test tests/unit/*.test.mjs terminano con exit 0.
- .ai-context/doc-notes/1.1.md creato secondo layout TDM.
- PROPAGATE TO 1.2, 1.3, 1.4: nuovi ID/classi aggiunti per didascalie inline/desktop e conferma struttura #share/#guide/versione 2.2.0.
Out of scope:
- Riorganizzazione della toolbar desktop, altezza viewport desktop e pannello laterale collassabile (task 1.2).
- Linee di riferimento della griglia dinamica e aggiornamento E2E Playwright (task 1.3).
- Rigenerazione del monolite dist/esploratore-frattali.html (congelato alla 2.1.1).
##### Extra Startup Files
js/core/version.js
fractal-explorer.html
js/ui/params.js
js/ui/shell.js
js/view/legend.js
css/base.css
css/components.css
css/responsive.css
docs/CONTRACT.md
</task>

### 1.2 Viewport above-the-fold Desktop, Toolbar a 1 riga + Azioni secondarie e Pannello collassabile
<task tid="1.2">
Title: Viewport above-the-fold Desktop, Toolbar a 1 riga + Azioni secondarie e Pannello collassabile
Objective: Calibrare l'altezza della viewport Desktop in dvh per garantire la visibilita' above-the-fold (incluso 4K senza scroll inutile), dividere #mainbar su Desktop in riga primaria singola + pannello azioni secondarie espandibile (con #pick per primo e #sharestate/Viaggi nascosto li'), e rendere collassabili le sezioni del pannello laterale destro.
Risk: R2 · Dependencies: 1.1 · Doc impact: note
Target Paths / Actions:
- Aggiornare fractal-explorer.html, css/base.css, css/components.css, css/responsive.css:
  - su Desktop (wide), calibrare l'altezza di #stage tramite dvh / calc(...) sottraendo header, #legend e riga primaria di #mainbar (con min-height leggibile su schermi bassi/ruotati es. >= 300px invece di forzare 480px) affinche' viewport, #legend, prima riga #mainbar e .panel risultino visibili above-the-fold all'apertura e su 4K l'intera interfaccia (con #guida collassata e didascalia aggregata espansa) stia comoda senza scroll;
  - impostare la riga primaria di #mainbar su wide senza avvolgimento (flex-wrap: nowrap) contenente: #reset (Vista iniziale, compattabile a sola icona su finestre desktop strette se necessario), #back (Indietro), #zoomarea (Zoom area), .seg Viste (#lay1, #lay2, #lay4), #frames (Cornici, visibile con >= 2 viste), #grid (Griglia, secondo caps), #anim (Anima colori), e all'estrema destra il toggle per espandere/chiudere il pannello delle azioni secondarie;
  - creare il contenitore delle azioni secondarie su wide con chiusura rapida tramite toggle, Esc o click esterno, contenente nell'ordine: #pick (Julia dal marker, primo pulsante), #profile, #profclear, #profcenter, #profgraf, #save, #ptog, #sharestate (Esporta JSON, che continua ad ospitare il tab Viaggio dentro #sharepanel);
  - aggiungere nei 3 .card della .panel (Frattale, Colore, Luce e rilievo) un toggle accessibile sull'intestazione per aprire/chiudere ciascuna sezione su wide, con stato iniziale: Frattale espansa, Colore collassata, Luce e rilievo collassata.
- Aggiornare js/ui/shell.js e js/ui/toolbar.js:
  - aggiornare applyMode() in shell.js affinche' su wide i pulsanti secondari (incluso #pick) vivano nel pannello azioni secondarie, mentre su compact/short gli stessi nodi DOM (inclusi #frames, #grid, #anim e i secondari) vengano spostati in #tabother #tools lasciando invariata la bottom bar mobile (Vista iniziale, Indietro, Zoom area, Viste 1/2/3, Controlli) e mantenendo intatti ID DOM, data-cap (applyCaps) e listener;
  - implementare la gestione apertura/chiusura del pannello azioni secondarie (toggle, Esc prima di chiudere le info, click esterno) e dei toggle di sezione nella .panel (senza interferire con i tab su !wide).
- Eseguire node tools/check-modules.mjs, python tools/check-deps.py e node --test tests/unit/*.test.mjs.
- Registrare la nota di chiusura in .ai-context/doc-notes/1.2.md (max 15 righe).
Acceptance criteria:
- Su Desktop (wide) #mainbar mostra una singola riga primaria senza wrapping e sposta #pick (primo), #profile, #profclear, #profcenter, #profgraf, #save, #ptog, #sharestate nel pannello secondario richiudibile (toggle, Esc, click esterno).
- Su Desktop .panel ha le sezioni Frattale (espansa), Colore (collassata) e Luce e rilievo (collassata) apribili/chiudibili singolarmente.
- Su Mobile (compact/short) bottom bar, drawer, tab #tabother e selettore Viste 1/2/3 restano invariati e funzionanti.
- node tools/check-modules.mjs, python tools/check-deps.py e node --test tests/unit/*.test.mjs terminano con exit 0.
- .ai-context/doc-notes/1.2.md creato secondo layout TDM.
- PROPAGATE TO 1.3, 1.4: ID/selettori del toggle e pannello azioni secondarie e dei toggle delle sezioni .panel per i test E2E.
Out of scope:
- Estensione della griglia dinamica in overlays.js e aggiornamento suite Playwright E2E/golden (task 1.3).
- Estrazione di un pulsante Viaggi separato (demandata a M3).
##### Extra Startup Files
.ai-context/doc-notes/1.1.md
fractal-explorer.html
js/ui/shell.js
js/ui/toolbar.js
js/ui/params.js
css/base.css
css/components.css
css/responsive.css
docs/CONTRACT.md
</task>

### 1.3 Griglia dinamica, nota monolite in CONTRACT.md e suite E2E/Golden M1
<task tid="1.3">
Title: Griglia dinamica con linee di riferimento, nota monolite e aggiornamento E2E/Golden
Objective: Estendere la griglia del piano di Gauss in js/view/overlays.js con linee di riferimento sottili grigio chiaro compatibili con la rotazione futura e soglia minima di spaziatura, documentare il congelamento del monolite in docs/CONTRACT.md e aggiornare/eseguire l'intera suite di test E2E e golden.
Risk: R2 · Dependencies: 1.1, 1.2 · Doc impact: note
Target Paths / Actions:
- Aggiornare js/view/overlays.js (drawGrid):
  - oltre ad assi principali, tacche ed etichette, disegnare linee di riferimento sottili in grigio chiaro discreto (tratteggiate o punteggiate, lineWidth=1) allineate alle tacche (a.tk) lungo l'intero canvas [0,W]x[0,H] utilizzando gridClipT e i vettori a.d / a.n derivati da viewmath.js (compatibilita' gia' predisposta per rot != 0 in M3);
  - applicare una soglia minima di spaziatura in pixel (LOD) per evitare saturazione visiva o affollamento agli zoom estremi / viste piccole; garantire il ridisegno automatico su pan, zoom e cambio vista.
- Aggiornare docs/CONTRACT.md: annotare esplicitamente che tools/build-monolith.mjs e dist/esploratore-frattali.html sono congelati alla versione 2.1.1 (sospesi per le milestone correnti fino a eventuale riallineamento futuro) e aggiornare la descrizione di Versione (2.2.0 / SHORT 2.2) e dei controlli secondari se citati.
- Aggiornare tests/e2e/ui_e2e.py e tests/e2e/viewport_e2e.py (e tests/e2e/persist_e2e.py se tocca #sharestate/#ptog):
  - adeguare i test al toggle delle azioni secondarie su wide (#ptog, #profile, #sharestate, #pick primo pulsante) e ai toggle collassabili di .panel;
  - aggiungere verifiche dedicate per: #share e #guide con icona SVG + label su wide e compact; #legend visibile di default su compact; anteprima a 2 righe ed espansione didascalie su compact; blocco unico espanso su wide (e assenza di scroll inutile su viewport 4K/alta con #guida chiusa); griglia dinamica con linee di riferimento visibili su canvas overlay.
- Eseguire l'intera batteria di verifica:
  - node tools/check-modules.mjs
  - python tools/check-deps.py
  - node --test tests/unit/*.test.mjs
  - node tests/golden-engine.mjs
  - node tests/golden-trip.mjs
  - python tests/e2e/persist_e2e.py --entry fractal-explorer.html
  - python tests/e2e/viewport_e2e.py --entry fractal-explorer.html
  - python tests/e2e/ui_e2e.py --entry fractal-explorer.html
  - python tests/e2e/trip_gpu_e2e.py --entry fractal-explorer.html
  - python tools/capture_golden.py --check (se la UI o la griglia cambiano snapshot DOM/layout attesi, aggiornare solo i golden UI/layout verificati dichiarandolo esplicitamente nella doc-note; motore invariato).
- Registrare la nota di chiusura in .ai-context/doc-notes/1.3.md (max 15 righe).
Acceptance criteria:
- La griglia dinamica disegna linee di riferimento sottili grigio chiaro allineate alle tacche tramite viewmath.js con soglia minima di spaziatura e ridisegno automatico su pan/zoom/cambio vista.
- docs/CONTRACT.md riporta la nota di congelamento di dist/esploratore-frattali.html alla versione 2.1.1.
- Tutti i check statici, unit test Node, golden Node e suite Playwright E2E passano con exit 0 senza errori console o HTTP.
- .ai-context/doc-notes/1.3.md creato secondo layout TDM.
- PROPAGATE TO 1.4: riepilogo modifiche UI/griglia, stato congelato del monolite 2.1.1 e comandi test verificati verdi.
Out of scope:
- Modifiche al motore di calcolo (js/engine/*), a state-io o a trip.js.
- Aggiornamento della documentazione di prodotto (task 1.4).
##### Extra Startup Files
.ai-context/doc-notes/1.1.md
.ai-context/doc-notes/1.2.md
js/view/overlays.js
js/lib/viewmath.js
docs/CONTRACT.md
tests/e2e/_helper.py
tests/e2e/ui_e2e.py
tests/e2e/viewport_e2e.py
tools/capture_golden.py
</task>

### 1.4 Chiusura documentale M1 e allineamento TDM
<task tid="1.4">
Title: Chiusura documentale M1 e allineamento TDM
Objective: Allineare Documentation/Changelog.md, Readme.md e stato TDM alla chiusura della milestone M1 (versione 2.2.0).
Risk: R1 · Dependencies: 1.1, 1.2, 1.3 · Doc impact: none
Role: documenter:product
Target Paths / Actions:
- Aggiornare Documentation/Changelog.md in formato Keep a Changelog preservando intatto tutto lo storico esistente e aggiungendo il solo delta della release [2.2.0] (rifinimento UI/UX Mobile e Desktop, pulsanti Condividi/Guida uniformati, didascalie inline/aggregate, palette sempre visibile, toolbar 1 riga + azioni secondarie, pannello collassabile, griglia dinamica con linee di riferimento, nota congelamento monolite dist/ alla 2.1.1).
- Aggiornare Readme.md allineando versione corrente (2.2.0), descrizione controlli/griglia e nota che dist/esploratore-frattali.html era testato alla 2.1.1 ed e' attualmente congelato/sospeso.
- Verificare l'assenza di riferimenti ad AI, prompt o workflow agentici nei file di prodotto (Documentation/, Readme.md, docs/) e l'allineamento completo di check statici e test.
Acceptance criteria:
- Documentation/Changelog.md e Readme.md aggiornati e coerenti con la 2.2.0; storico del changelog preservato intatto.
- Nessun riferimento AI/workflow nei file di prodotto.
- node tools/check-modules.mjs, node --test tests/unit/*.test.mjs e suite E2E verdi; git status pulito al termine delle modifiche previste.
Out of scope:
- Riscrittura estesa di Manuale_Esploratore_Frattali.md e Guida_Rapida_Esploratore_Frattali.md (prevista in chiusura di M2 per coprire UI 2.2 + PWA 2.3).
##### Extra Startup Files
.ai-context/doc-notes/1.1.md
.ai-context/doc-notes/1.2.md
.ai-context/doc-notes/1.3.md
Documentation/Changelog.md
Readme.md
docs/CONTRACT.md
</task>

## M2 — WebApp / PWA installabile (2.3.0) [BOZZA — da dettagliare in 2.0]

### 2.0 Definizione milestone M2 (WebApp / PWA installabile)
<task tid="2.0">
Title: Definizione milestone M2 (WebApp / PWA installabile — versione 2.3.0)
Objective: Produrre l'handoff strutturato per plan-updater al fine di dettagliare i task 2.1..2.n della milestone M2 a partire dalla bozza seguente e dallo stato reale emerso in M1.
Risk: R1 · Dependencies: 1.4 · Doc impact: none
Target Paths / Actions:
- Ispezionare lo stato risultante da M1 (fractal-explorer.html, js/core/version.js, js/ui/shell.js, tools/check-modules.mjs, tools/check-deps.py, docs/CONTRACT.md) e verificare il runtime Python/Playwright disponibile per la generazione PNG delle icone.
- Produrre il documento di handoff per plan-updater che dettagli la seguente bozza word-for-word in task atomici 2.1..2.n (l'ultimo con Role: documenter:product):
  Bozza M2:
  1) Versione target della milestone: 2.3.0 (APP_VERSION='2.3.0', APP_VERSION_SHORT='2.3'). Il monolite dist/esploratore-frattali.html resta congelato alla 2.1.1.
  2) Icone dedicate in ./icons/: creare un sorgente vettoriale icon.svg a tema frattale su sfondo scuro e uno script riproducibile (usando Playwright/Chromium gia' disponibile nei test E2E) per generare icon-192.png (192x192, any), icon-512.png (512x512, any), icon-maskable-512.png (512x512, maskable con safe zone centrale ~80%), apple-touch-icon.png (180x180) e favicon standard.
  3) Manifest e compatibilita' cross-platform: creare ./manifest.webmanifest (name, short_name, id: "./fractal-explorer.html", start_url: "./fractal-explorer.html", scope: "./", display: "standalone", orientation: "any", background_color, theme_color scuro, icons distinte any/maskable) e aggiornare <head> di fractal-explorer.html con soli percorsi relativi (zero hardcoding su /frattali/), meta tag iOS (apple-mobile-web-app-capable, apple-mobile-web-app-status-bar-style, apple-touch-icon), favicon e manifest link, senza compromettere desktop (Linux/Windows/macOS), Safari/iOS o i link condivisi (?s=, ?t=).
  4) Service Worker ./sw.js e verifica statica offline: registrare ./sw.js con percorso relativo e { scope: './' } (degradazione elegante se non supportato o fuori HTTP/HTTPS); usare cache versionata legata ad APP_VERSION (pulizia vecchie cache su activate), precache dell'app shell completa (HTML, CSS, moduli JS, data/lab.json, fragments/guida.html, ./icons/), network-first su fractal-explorer.html e cache-first sugli asset statici locali; non intercettare chiamate non-GET o cross-origin ed evitare reload automatici a sorpresa durante l'esplorazione. Estendere tools/check-modules.mjs e tools/check-deps.py per validare manifest, icone, lista precache di sw.js e case-sensitivity.
  5) Controllo UI opzionale nelle azioni secondarie: aggiungere un pulsante "Installa App" nelle azioni secondarie (e nel tab Altro su mobile) visibile esclusivamente quando scatta beforeinstallprompt e nascosto dopo l'installazione o su browser non supportati.
  6) Verifica E2E PWA (manifest, icone, SW attivo/offline, deep link ?s=/?t= in standalone) e chiusura documentale (Role: documenter:product) per aggiornare Documentation/Changelog.md, Documentation/Manuale_Esploratore_Frattali.md, Documentation/Guida_Rapida_Esploratore_Frattali.md (coprendo UI 2.2 e PWA 2.3 + procedura di invalidazione cache SW al rilascio) e Readme.md.
- Non modificare alcun file di codice o il piano attivo durante questo task.
Acceptance criteria:
- Handoff completo pronto per plan-updater con task atomici 2.1..2.n, dipendenze, rischi, Extra Startup Files e task finale Role: documenter:product.
- Nessun file di codice o di piano modificato in 2.0.
Out of scope:
- Modifica diretta di .ai-context/Piano-Multi-Task.md o implementazione file PWA.
##### Extra Startup Files
docs/CONTRACT.md
fractal-explorer.html
js/core/version.js
tools/check-modules.mjs
tools/check-deps.py
</task>

## M3 — Rotazione delle viste, Spirale e pulsante Viaggi (2.4.0) [BOZZA — da dettagliare in 3.0]

### 3.0 Definizione milestone M3 (Rotazione, Spirale e Viaggi)
<task tid="3.0">
Title: Definizione milestone M3 (Rotazione delle viste, Spirale e pulsante Viaggi — versione 2.4.0)
Objective: Produrre l'handoff strutturato per plan-updater al fine di dettagliare i task 3.1..3.n della milestone M3 a partire dalla bozza seguente, riallineando i contenuti di ex 2.1.2-2.1.5 ai contratti reali post-M2.
Risk: R1 · Dependencies: 2.0 · Doc impact: none
Target Paths / Actions:
- Ispezionare lo stato risultante da M2 (docs/CONTRACT.md, docs/API.md, js/lib/viewmath.js, js/engine/*, js/view/*, js/color/*, js/state/state-io.js, js/ui/params.js, js/trip/*, tests/golden-*.mjs).
- Produrre il documento di handoff per plan-updater che dettagli la seguente bozza word-for-word in task atomici 3.1..3.n (ultimo task di allineamento TDM/Changelog/contratti):
  Bozza M3:
  1) Versione target della milestone: 2.4.0 (APP_VERSION='2.4.0', APP_VERSION_SHORT='2.4'; aggiornare anche la cache versionata di sw.js). I riferimenti a index.html/Guida-rapida.md/Manuale.md/Changelog.md vanno intesi su fractal-explorer.html e Documentation/*.
  2) Rotazione A — Mappatura e motore (ex 2.1.2): in js/engine/engine-bands.js, js/engine/engine-density.js, js/engine/engine-main.js e js/engine/pool.js rendere rotation-aware il motore con UN solo helper pixel->mondo identico a screenToWorld (in deep zoom ruotare il delta del pixel, non il centro BigInt ne' l'orbita di riferimento); i job in pool.js portano rot (assente = 0); Mariani-Silver invariato. Regressione bit-a-bit con rot=0 su node tests/golden-engine.mjs senza --update; aggiungere test Node su mappe grezze mu di Mandelbrot rot=0.3 vs rot=0 ruotata (incluso deep zoom).
  3) Rotazione B — Viste, interazione e stato (ex 2.1.3): in js/view/viewport.js, js/view/viewport-input.js, js/view/views.js e js/state/state-io.js (senza modificare l'interfaccia di js/lib/viewmath.js) far scorrere rot in Viewport, render job, HUD, pan, zoomAt, applyZoomRect, marker e segmento profilo (drawProfile, hitProfileHandle, setProfileFromScreen). I fit di IFS/strange/geo azzerano rot per scelta; Safe Frame fisso su schermo, ruota il mondo. getState scrive la rot reale, applyState la legge (assente = 0), link ?s= con rot=0.3 apre ruotato.
  4) Rotazione C — Griglia, colore e cronologia (ex 2.1.4): verificare in js/view/overlays.js griglia dinamica (incluse le linee di riferimento introdotte in M1) e cornici proiettate con rot != 0 (assi/linee ruotano, etichette orizzontali); in js/color/color.js e js/color/gpu-color.js luce/rilievo/iridescenza fissi su schermo (vettore mondo ruotato di -rot, CPU e GPU coerenti con gpuParityTest); in js/ui/params.js pushHist salva e ripristina rot (tasto B) e reset riporta rot a 0. Verifica end-to-end Mandelbrot rot=0.3 vs rot=0 ruotata nel cerchio inscritto (media < 3/255 per canale, < 2% pixel > 16/255).
  5) Spirale, retrocompatibilita' e UI Viaggi (ex 2.1.5 + completamento UI Viaggi da M1): in js/trip/trip.js e js/trip/trip-ui.js aggiungere fx.spirale (giri decimali anche negativi, rot(tau) = rot interpolata senza wrap + giri*2*pi*e(tau)) e controllo UI "Spirale (giri)" (step 0.25) serializzato in JSON e ?t=; correggere/garantire la retrocompatibilita' 2.1.0 dove videoConfig.aspect assente si legge come custom agganciato alla vista; aggiungere il pulsante dedicato "Viaggi" nelle azioni secondarie (e rivedere/completare la UI del pannello Viaggi, finora tenuta dentro Esporta JSON); aggiungere casi spirale positiva/negativa in tests/golden-trip.mjs lasciando invariati i viaggi senza effetti.
  6) Aggiornare docs/CONTRACT.md, docs/API.md (rigenerato con tools/api-index.mjs), suite tests/e2e/ e Documentation/Changelog.md (delta 2.4.0) e sw.js per la nuova versione.
- Non modificare alcun file di codice o il piano attivo durante questo task.
Acceptance criteria:
- Handoff completo pronto per plan-updater con task atomici 3.1..3.n, dipendenze, rischi e Extra Startup Files.
- Nessun file di codice o di piano modificato in 3.0.
Out of scope:
- Modifica diretta di .ai-context/Piano-Multi-Task.md o implementazione codice.
##### Extra Startup Files
docs/CONTRACT.md
js/lib/viewmath.js
js/engine/pool.js
js/view/viewport.js
js/view/overlays.js
js/trip/trip.js
js/trip/trip-ui.js
</task>

## M4 — Effetti Viaggi: Dissolvenza, Interpolazione Palette e Documentazione (2.5.0) [BOZZA — da dettagliare in 4.0]

### 4.0 Definizione milestone M4 (Effetti Viaggi e Documentazione intermedia)
<task tid="4.0">
Title: Definizione milestone M4 (Effetti Viaggi: Dissolvenza, Interpolazione Palette e Documentazione — versione 2.5.0)
Objective: Produrre l'handoff strutturato per plan-updater al fine di dettagliare i task 4.1..4.n della milestone M4 a partire dalla bozza seguente (ex 2.1.6-2.1.8 e DOC2a).
Risk: R1 · Dependencies: 3.0 · Doc impact: none
Target Paths / Actions:
- Ispezionare lo stato risultante da M3 (docs/CONTRACT.md, docs/API.md, js/trip/trip.js, js/trip/trip-ui.js, js/view/viewport.js, js/view/views.js, js/engine/pool.js, js/color/color.js, js/color/gpu-color.js, js/data/palettes.js, tests/golden-trip.mjs).
- Produrre il documento di handoff per plan-updater che dettagli la seguente bozza word-for-word in task atomici 4.1..4.n (ultimo task con Role: documenter:product):
  Bozza M4:
  1) Versione target della milestone: 2.5.0 (APP_VERSION='2.5.0', APP_VERSION_SHORT='2.5', cache sw.js allineata).
  2) Contratto a due stati e modello effetti (ex 2.1.6): in js/trip/trip.js nuova funzione pura travelFrame(viaggio, t) -> {A, B, mix, paletteMix?} (con mix=0 B e' null; travelToState restituisce travelFrame(...).A); modellare fx.dissolvenza (secondi sugli ultimi d sec della tappa uscente, limitata a durata+pausa, ignorata sull'ultima tappa, smoothstep, sostituisce il cambio netto di famiglia a meta' tratta) e fx.paletteInterp (bool, peso avanzamento tratta); in js/trip/trip-ui.js controlli UI "Dissolvenza (s)" e "Interpola palette" serializzati in JSON/?t= senza cambiare v; test in tests/golden-trip.mjs (retrocompatibilita' senza --update con effetti spenti, round-trip JSON, casi dissolvenza).
  3) Dissolvenza in anteprima (ex 2.1.7): in js/trip/trip-ui.js, js/view/viewport.js, js/view/views.js e js/engine/pool.js rendere A su canvas e B su bitmap/OffscreenCanvas con mix>0 componendo con globalAlpha=mix (sRGB 8 bit), usando TRIPQ e ripristinando in pausa; supporto cambio famiglia Mandelbrot->Newton senza sfarfallii ne' errori console.
  4) Interpolazione di palette (ex 2.1.8): in js/color/color.js, js/color/gpu-color.js, js/trip/trip-ui.js e js/data/palettes.js interpolare in OKLCH la LUT mostrata quando fx.paletteInterp e' true e le tappe hanno LUT diverse (hue su percorso piu' breve, ignorata a croma ~0; ricostruzione LUT solo a variazione visibile; ricarica texture LUT su GPU), mantenendo gpuParityTest invariato e fallback identico con opzione spenta.
  5) Allineamento docs/CONTRACT.md, docs/API.md e suite E2E (tests/e2e/).
  6) Chiusura documentale intermedia (Role: documenter:product, ex DOC2a): aggiornare Documentation/Manuale_Esploratore_Frattali.md, Documentation/Guida_Rapida_Esploratore_Frattali.md, Documentation/Changelog.md (delta 2.5.0) e Readme.md coprendo Viaggi, editor tappe, rotte (ottimale/lineare/spline), easing, regia/Safe Frame/letterbox, adattamento formato, rotazione viste, spirale, dissolvenza, interpolazione palette e condivisione ?t=/JSON, verificando solo il comportamento reale nel codice.
- Non modificare alcun file di codice o il piano attivo durante questo task.
Acceptance criteria:
- Handoff completo pronto per plan-updater con task atomici 4.1..4.n, dipendenze, rischi, Extra Startup Files e task finale Role: documenter:product.
- Nessun file di codice o di piano modificato in 4.0.
Out of scope:
- Modifica diretta di .ai-context/Piano-Multi-Task.md o implementazione codice.
##### Extra Startup Files
docs/CONTRACT.md
js/trip/trip.js
js/trip/trip-ui.js
js/color/color.js
js/color/gpu-color.js
js/view/viewport.js
</task>

## M5 — Export Video Offline (2.6.0) [BOZZA — da dettagliare in 5.0]

### 5.0 Definizione milestone M5 (Export Video Offline)
<task tid="5.0">
Title: Definizione milestone M5 (Export Video Offline — versione 2.6.0)
Objective: Produrre l'handoff strutturato per plan-updater al fine di dettagliare i task 5.1..5.n della milestone M5 a partire dalla bozza seguente (ex 2.2.0-2.2.2).
Risk: R1 · Dependencies: 4.0 · Doc impact: none
Target Paths / Actions:
- Ispezionare lo stato risultante da M4 (docs/CONTRACT.md, docs/API.md, js/engine/pool.js, js/color/color.js, js/view/viewport.js, js/lib/viewmath.js, js/lib/bigfix.js, js/trip/trip.js, js/trip/trip-ui.js, fractal-explorer.html, css/trip.css, css/responsive.css).
- Produrre il documento di handoff per plan-updater che dettagli la seguente bozza word-for-word in task atomici 5.1..5.n:
  Bozza M5:
  1) Versione target della milestone: 2.6.0 (APP_VERSION='2.6.0', APP_VERSION_SHORT='2.6', cache sw.js allineata). Zero dipendenze esterne. Audio escluso (arriva in M6).
  2) Render offline per fotogramma (ex 2.2.0): creare js/export/render-frame.js con renderFrame(viaggio, t, opzioni) -> Promise<OffscreenCanvas|ImageData>; rende a risoluzione export SOLO il Safe Frame con qualita' Export separata (maxIt e supercampionamento), blend A/B sRGB 8 bit, perturbazione deep zoom, senza dipendenza da Viewport o DOM (modificando pool.js solo se strettamente necessario in modo retrocompatibile); preset risoluzione proporzionali all'aspect (720p, 1080p, 4K sul lato corto, nativa) + helper dimensioni; hook diagnostico window.renderFrameTest(t) e verifica di parita' t=0 vs anteprima.
  3) Preflight, codifica e muxer (ex 2.2.1): creare js/export/format.js (pickExportFormat con isConfigSupported: MP4/H.264 -> fallback WebM VP9/VP8 -> fallback MediaRecorder real-time; argomento codec audio predisposto per M6), js/export/mux-mp4.js (non frammentato ftyp/moov/avcC/stbl/mdat), js/export/mux-webm.js e js/export/encoder.js (ciclo t=i/fps su intervallo t0..t1, VideoFrame -> VideoEncoder -> muxer). Muxer predisposto multi-traccia con addTrack({kind:'video'|'audio', ...}) incluso campo ritardo priming/pre-skip. Hook window.exportTest(t0,t1) e verifica apertura in lettore standard.
  4) Esperienza di export UI (ex 2.2.2): in js/trip/trip-ui.js, fractal-explorer.html, css/trip.css, css/responsive.css aggiungere pannello "Esporta video" nel pannello viaggi (PC e mobile) con formato da preflight e avvisi fallback, preset risoluzione + dimensioni risultanti, fps, qualita' export, intervallo da tappa a tappa, stima tempo dopo i primi frame (avviso se >30 min), progress bar, pausa/annulla con rilascio worker/memoria, Wake Lock se disponibile, avviso scheda in primo piano, download dal titolo del viaggio e messaggi chiari senza VideoEncoder.
  5) Aggiornare docs/CONTRACT.md, docs/API.md, check statici, test unit/E2E (export breve e annullamento pulito) e Documentation/Changelog.md (delta 2.6.0).
- Non modificare alcun file di codice o il piano attivo durante questo task.
Acceptance criteria:
- Handoff completo pronto per plan-updater con task atomici 5.1..5.n, dipendenze, rischi e Extra Startup Files.
- Nessun file di codice o di piano modificato in 5.0.
Out of scope:
- Modifica diretta di .ai-context/Piano-Multi-Task.md o implementazione codice.
##### Extra Startup Files
docs/CONTRACT.md
js/engine/pool.js
js/color/color.js
js/view/viewport.js
js/trip/trip-ui.js
</task>

## M6 — Audio Procedurale e Muxing nell'Export (2.7.0) [BOZZA — da dettagliare in 6.0]

### 6.0 Definizione milestone M6 (Audio Procedurale e Muxing)
<task tid="6.0">
Title: Definizione milestone M6 (Audio Procedurale e Muxing nell'Export — versione 2.7.0)
Objective: Produrre l'handoff strutturato per plan-updater al fine di dettagliare i task 6.1..6.n della milestone M6 a partire dalla bozza seguente (ex 2.2.5-2.2.6).
Risk: R1 · Dependencies: 5.0 · Doc impact: none
Target Paths / Actions:
- Ispezionare lo stato risultante da M5 (docs/CONTRACT.md, docs/API.md, js/trip/trip.js, js/trip/trip-ui.js, js/export/format.js, js/export/mux-mp4.js, js/export/mux-webm.js, js/export/encoder.js, fractal-explorer.html, css/trip.css).
- Produrre il documento di handoff per plan-updater che dettagli la seguente bozza word-for-word in task atomici 6.1..6.n:
  Bozza M6:
  1) Versione target della milestone: 2.7.0 (APP_VERSION='2.7.0', APP_VERSION_SHORT='2.7', cache sw.js allineata). Zero file esterni/dipendenze.
  2) Generatore audio procedurale e anteprima (ex 2.2.5): creare js/audio/score.js (puro: importa solo lib/ e trip/; buildScore(viaggio, seed) deterministico con PRNG con seed, mai Math.random, senza stato accumulato; mappatura zoom -log span -> altezza/filtro, cambio tappa -> accordo se syncToWaypoints) e js/audio/synth.js (WebAudio con programmazione da t0 arbitrario per coerenza scrub/intervalli); integrare controlli interruttore/volume in js/trip/trip-ui.js, fractal-explorer.html e css/trip.css con master audio clock risincronizzato su pausa/scrub/stop e gestione source:'file' solo locale (ripiego su 'procedural' con messaggio all'apertura link altrui). Test OfflineAudioContext determinismo bit-a-bit e assenza click inizio/fine.
  3) Audio nell'export e muxing (ex 2.2.6): creare js/audio/export-audio.js (OfflineAudioContext 48 kHz, durata/intervallo esatto, fade-in/out 10-20 ms -> AudioEncoder); estendere pickExportFormat per preflight coppia (contenitore, codec video, codec audio: AAC su MP4 se supportato, altrimenti Opus su WebM con avviso); integrare traccia audio e compensazione priming (edit list in MP4, pre-skip in WebM) in mux-mp4.js, mux-webm.js ed encoder.js (se AudioEncoder manca, export video senza audio con avviso). Test: determinismo bit-a-bit, zero click, offset impulso al primo frame, deriva su 60 s (nessun rilascio parziale se un criterio fallisce).
  4) Aggiornare docs/CONTRACT.md, docs/API.md, check statici, unit/E2E e Documentation/Changelog.md (delta 2.7.0).
- Non modificare alcun file di codice o il piano attivo durante questo task.
Acceptance criteria:
- Handoff completo pronto per plan-updater con task atomici 6.1..6.n, dipendenze, rischi e Extra Startup Files.
- Nessun file di codice o di piano modificato in 6.0.
Out of scope:
- Modifica diretta di .ai-context/Piano-Multi-Task.md o implementazione codice.
##### Extra Startup Files
docs/CONTRACT.md
js/trip/trip.js
js/trip/trip-ui.js
</task>

## M7 — Audio Reattivo e Chiusura Documentale Finale (2.8.0) [BOZZA — da dettagliare in 7.0]

### 7.0 Definizione milestone M7 (Audio Reattivo e Documentazione Finale)
<task tid="7.0">
Title: Definizione milestone M7 (Audio Reattivo e Documentazione Finale — versione 2.8.0)
Objective: Produrre l'handoff strutturato per plan-updater al fine di dettagliare i task 7.1..7.n della milestone M7 a partire dalla bozza seguente (ex 2.3.0-2.3.1 e DOC2b).
Risk: R1 · Dependencies: 6.0 · Doc impact: none
Target Paths / Actions:
- Ispezionare lo stato risultante da M6 (docs/CONTRACT.md, docs/API.md, js/audio/score.js, js/audio/synth.js, js/audio/export-audio.js, js/trip/trip.js, js/trip/trip-ui.js, fractal-explorer.html).
- Produrre il documento di handoff per plan-updater che dettagli la seguente bozza word-for-word in task atomici 7.1..7.n (ultimo task con Role: documenter:product):
  Bozza M7:
  1) Versione target della milestone: 2.8.0 (APP_VERSION='2.8.0', APP_VERSION_SHORT='2.8', cache sw.js allineata).
  2) Segnali di controllo e modulazione (ex 2.3.0): creare js/audio/reactive.js (puro: calcola velocita' zoom d(ln span)/dt, velocita' centro / span invariante di scala, velocita'/accelerazione angolare di rot dalle derivate analitiche o differenze finite a passo fisso su travelFrame, MAI dal FPS misurato; campionamento 60 Hz con setValueCurveAtTime in anteprima e OfflineAudioContext; filtro passa-basso a costante regolabile anti-scatti ai confini tra tappe; modulazione su cutoff filtri, frequenza oscillatori, densita' granulare con PRNG con seed); schema videoConfig.audio.reactive = {enabled:false, amount:0.5, smoothing:0.3}; test bit-a-bit determinismo, zero click ai confini e identita' con 2.7.0 quando spento.
  3) Profili sonori e interfaccia (ex 2.3.1): aggiungere profili per modalita' di movimento (drone scuro e risonante nello zoom profondo, pattern ritmici su rotazioni e spline) con crossfade continuo senza scatti, mantenendo invariata la struttura accordi per tappa; UI nel pannello audio (interruttore, cursore "Reattivita'" amount 0-1, regolazione smoothing) serializzata in videoConfig.audio.reactive; test determinismo bit-a-bit, zero click tra profili, identita' a reactive spento.
  4) Allineamento docs/CONTRACT.md, docs/API.md, check statici e suite test complete.
  5) Chiusura documentale finale (Role: documenter:product, ex DOC2b): aggiornare Documentation/Manuale_Esploratore_Frattali.md, Documentation/Guida_Rapida_Esploratore_Frattali.md, Documentation/Changelog.md (delta 2.8.0) e Readme.md su export video (formati, requisiti browser, tempi, zoom profondo, intervalli, avvisi) e audio procedurale/reattivo (seed, condivisione, limiti source:'file', ripiego senza audio), oltre all'allineamento finale TDM e chiusura formale del piano mandrake (status: COMPLETED).
- Non modificare alcun file di codice o il piano attivo durante questo task.
Acceptance criteria:
- Handoff completo pronto per plan-updater con task atomici 7.1..7.n, dipendenze, rischi, Extra Startup Files e task finale Role: documenter:product.
- Nessun file di codice o di piano modificato in 7.0.
Out of scope:
- Modifica diretta di .ai-context/Piano-Multi-Task.md o implementazione codice.
##### Extra Startup Files
docs/CONTRACT.md
js/trip/trip-ui.js
</task>