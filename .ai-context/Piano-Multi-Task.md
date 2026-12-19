---
title: Piano Multi-Task frappe - Evoluzione
solution: frattali
alias: frappe
updated: 2026-12-18
status: IN_PROGRESS
workflow: TDM 1.6
---

## M1 — Passaggio da app monolitica ad app modulare: preparazione e acquisizione [DETTAGLIATA]

### 1.1 Spostare documenti e immagini in Documentation/
<task tid="1.1">
Title: Spostare documenti e immagini in Documentation/ e rimappare Readme.md
Objective: Spostare la documentazione e gli asset immagine nella cartella Documentation/ tramite git mv, allineando Changelog.md a DefaultChangeLogPath (Documentation/Changelog.md) e aggiornando i link in Readme.md.
Risk: R2 · Dependencies: none · Doc impact: note
Target Paths / Actions:
- Creare la directory Documentation/ se non presente.
- Verificare con git status / dir la presenza in root di: CatSW.png, CatSW_2.png, Changelog.md, Guida_Rapida_Esploratore_Frattali.md, KubiMiao-frattali.jpg, Manuale_Esploratore_Frattali.md.
- Eseguire git mv verso Documentation/ per tutti i file elencati presenti nel working tree (nota: KubiMiao-frattali.jpg non risultava in ls.txt; cercarlo nel repo/storia Git o segnalare chiaramente nella doc-note se assente dal repository senza bloccare i restanti spostamenti).
- Aggiornare i riferimenti in Readme.md affinché tutti i path verso immagini e manuali/changelog puntino correttamente a Documentation/<file>.
- Verificare tramite ricerca mirata (rg) dentro Documentation/Guida_Rapida_Esploratore_Frattali.md, Documentation/Manuale_Esploratore_Frattali.md e fractal-explorer.html eventuali link relativi ai file spostati, aggiornando solo quelli eventualmente rotti dallo spostamento.
- Registrare la nota di chiusura in .ai-context/doc-notes/1.1.md (max 15 righe).
Acceptance criteria:
- Tutti i file presenti tra CatSW.png, CatSW_2.png, Changelog.md, Guida_Rapida_Esploratore_Frattali.md, KubiMiao-frattali.jpg e Manuale_Esploratore_Frattali.md sono spostati sotto Documentation/ con git mv (stato esplicito documentato per KubiMiao-frattali.jpg).
- Documentation/Changelog.md esiste ed è allineato a DefaultChangeLogPath in SOLUTION_GOVERNANCE.md.
- Tutti i link in Readme.md verso documenti e immagini spostati puntano a Documentation/... senza path rotti.
- .ai-context/doc-notes/1.1.md creato secondo layout TDM.
- PROPAGATE TO 1.3: stato e link aggiornati di Readme.md (da preservare rispetto al README.md contenuto nel prototipo 2.1.1).
Out of scope:
- Modifiche funzionali a fractal-explorer.html o index.html.
- Copia della baseline in monolitic-baseline/ o del prototipo modulare.
##### Extra Startup Files
Readme.md
Guida_Rapida_Esploratore_Frattali.md
</task>

### 1.2 Copiare il file monolitico in monolitic-baseline/
<task tid="1.2">
Title: Copiare fractal-explorer.html monolitico in monolitic-baseline/
Objective: Creare una copia di riferimento immutabile della versione monolitica attuale di fractal-explorer.html (circa 377,7 KB) in monolitic-baseline/fractal-explorer.html per i successivi confronti funzionali e visivi.
Risk: R2 · Dependencies: 1.1 · Doc impact: note
Target Paths / Actions:
- Creare la cartella monolitic-baseline/.
- Copiare (non spostare) fractal-explorer.html in monolitic-baseline/fractal-explorer.html, lasciando intatto fractal-explorer.html in root fino al task 1.3.
- Ispezionare index.html per verificare se effettua un semplice redirect verso fractal-explorer.html e annotare eventuali dipendenze in doc-notes.
- Registrare la nota in .ai-context/doc-notes/1.2.md (max 15 righe).
Acceptance criteria:
- monolitic-baseline/fractal-explorer.html esiste ed è identico byte-per-byte a fractal-explorer.html in root.
- fractal-explorer.html e index.html in root non risultano modificati o rimossi.
- .ai-context/doc-notes/1.2.md creato secondo layout TDM.
- PROPAGATE TO 1.3: conferma presenza baseline in monolitic-baseline/fractal-explorer.html e note su index.html.
Out of scope:
- Acquisizione del prototipo modulare o modifiche al codice applicativo.
##### Extra Startup Files
index.html
</task>

### 1.3 Acquisizione prototipo modulare v2.2.1 nella root
<task tid="1.3">
Title: Acquisizione prototipo modulare v2.2.1 nella root della solution
Objective: Copiare nella root del repository i file del prototipo modulare da C:\Users\IK0VCK\Desktop\Cubica\Frattali\Storico versioni\esploratore-frattali-2.1.1 (versione app v2.2.1 già impostata nei sorgenti) mantenendo intatti Documentation/, monolitic-baseline/, .ai-context/ e .turbo-ai/, e preservando la rimappatura dei link in Readme.md eseguita in 1.1.
Risk: R3 · Dependencies: 1.1, 1.2 · Doc impact: note
Target Paths / Actions:
- Copiare da C:\Users\IK0VCK\Desktop\Cubica\Frattali\Storico versioni\esploratore-frattali-2.1.1 nella root del repository: .gitignore, fractal-explorer.html (entry point invariabile), index.html, css/ (base.css, components.css, responsive.css, trip.css), data/ (lab.json), docs/ (API.md, CONTRACT.md), fragments/ (guida.html), js/ (app.js, main.js e sottocartelle color/, core/, data/, engine/, lib/, state/, trip/, ui/, view/), tests/ (golden-engine.mjs, golden-trip.mjs, browser/, fixtures/, golden/) e tools/ (api-index.mjs, build-monolith.mjs, check-modules.mjs).
- Gestire esplicitamente il conflitto case-insensitive su Windows tra Readme.md (aggiornato in 1.1) e README.md (presente nel prototipo): integrare/preservare i riferimenti aggiornati a Documentation/ ed evitare duplicazioni o incoerenze di case nel tracciamento Git.
- Verificare che fractal-explorer.html rimanga l'EntryFile (v2.2.1) e che Documentation/ e monolitic-baseline/fractal-explorer.html siano rimasti intatti.
- Eseguire una verifica esplorativa non distruttiva (es. node tools/check-modules.mjs se Node è disponibile e verifica statica/apertura base) per raccogliere evidenze oggettive di eventuali problemi CSS/layout o divergenze note rispetto a monolitic-baseline/, senza applicare fix fuori scope.
- Aggiornare in forma sintetica Documentation/Changelog.md (Keep a Changelog) registrando l'acquisizione della struttura modulare v2.2.1 (solo delta nuovo, storico intatto) oppure documentare chiaramente in doc-note gli elementi da finalizzare in M2.
- Registrare in .ai-context/doc-notes/1.3.md (max 15 righe) i file acquisiti, la versione v2.2.1, lo stato di Readme.md/README.md e le evidenze preliminari raccolte per M2.
Acceptance criteria:
- Tutti i moduli e asset di esploratore-frattali-2.1.1 (css/, data/, docs/, fragments/, js/, tests/, tools/, .gitignore, fractal-explorer.html, index.html) risultano copiati correttamente nella root.
- EntryFile fractal-explorer.html espone la struttura modulare v2.2.1; monolitic-baseline/fractal-explorer.html e Documentation/ sono intatti.
- Readme.md / README.md conserva path validi verso Documentation/ senza conflitti di case in Git.
- .ai-context/doc-notes/1.3.md creato secondo layout TDM, con evidenze iniziali sui problemi CSS/strutturali da approfondire in M2.
- PROPAGATE TO 2.0: inventario reale dei moduli/test copiati, esito check-modules e anomalie CSS/layout rilevate rispetto a monolitic-baseline/fractal-explorer.html.
Out of scope:
- Correzione dei bug CSS, di layout o delle divergenze funzionali rispetto alla versione monolitica.
- Import di ulteriori script/test da C:\Repo\CatSW\polinomi-fz.
Rollback:
- Ripristinare lo stato pre-1.3 tramite git checkout / rimozione file untracked aggiunti dal prototipo, lasciando intatti Documentation/ e monolitic-baseline/.
##### Extra Startup Files
Readme.md
</task>

## M2 — Equivalenza funzionale, CSS, suite di test e chiusura [DETTAGLIATA]

### 2.0 Definizione milestone M2
<task tid="2.0">
Title: Definizione milestone M2 (equivalenza funzionale, CSS, suite di test e chiusura)
Objective: Produrre l'handoff strutturato per plan-updater al fine di dettagliare i task 2.1..2.n della milestone M2 a partire dalla bozza seguente e dalle evidenze emerse in 1.3.
Risk: R1 · Dependencies: 1.3 · Doc impact: none
Target Paths / Actions:
- Ispezionare lo stato risultante da 1.3 (in particolare .ai-context/doc-notes/1.3.md, css/, fractal-explorer.html, tools/, tests/) e rilevare la struttura di tools/ e tests/ in C:\Repo\CatSW\polinomi-fz tramite discovery controllata.
- Produrre il documento di handoff per plan-updater che dettagli la seguente bozza word-for-word in task atomici 2.1..2.n:
  Bozza M2:
  1) Indagare e correggere i problemi di utilizzo dei CSS, di costruzione/rendering del DOM e di comportamento dell'app modulare (acquisita da esploratore-frattali-2.1.1) rispetto alla baseline monolitica in monolitic-baseline/fractal-explorer.html.
  2) Prendere spunto dalla solution C:\Repo\CatSW\polinomi-fz per integrare/completare tools/ e tests/ (unit test, test E2E browser, golden test) e verificare l'equivalenza funzionale e visiva della versione modulare rispetto a monolitic-baseline/fractal-explorer.html (inclusi link #v=, stato, viewport, engine e trip).
  3) Valutare/aggiornare la mappa architetturale e le dipendenze di contesto del repository modulare (docs/API.md, docs/CONTRACT.md, tools/api-index.mjs, tools/build-monolith.mjs) man mano che vengono corretti moduli e contratti.
  4) Eseguire il task finale di chiusura documentale della milestone con Role: documenter:<plugin>, elencando in Extra Startup Files tutte le doc-notes interessate (1.1, 1.2, 1.3, 2.x), aggiornando Documentation/Changelog.md (Keep a Changelog), Documentation/Manuale_Esploratore_Frattali.md, Documentation/Guida_Rapida_Esploratore_Frattali.md, Readme.md e l'allineamento finale TDM.
- Non modificare alcun file di codice o il piano attivo durante questo task.
Acceptance criteria:
- Handoff completo pronto per plan-updater con dipendenze, file target, rischi, doc-impact e task finale documenter:<plugin> definiti.
- Nessun file di codice o di piano modificato in 2.0.
Out of scope:
- Modifica diretta di .ai-context/Piano-Multi-Task.md o di file applicativi/test.
</task>

### 2.1 Fix CSS/DOM/comportamento, entry point e tool base
<task tid="2.1">
Title: Fix CSS/DOM/comportamento, entry point e tool base
Objective: Correggere gli errori immediati su `index.html`, `fractal-explorer.html`, `tools/check-modules.mjs`, `tools/build-monolith.mjs` e `tests/browser/lib.mjs`, indagare sistematicamente eventuali regressioni CSS, DOM, rendering o comportamento dell'app modulare (`2.1.1`) rispetto a `monolitic-baseline/fractal-explorer.html` (`2.1.0`) e correggerle.
Risk: R2 · Dependencies: 2.0 · Doc impact: note
Target Paths / Actions:
- Rispettare le decisioni M1: `fractal-explorer.html` resta l'`EntryFile` invariabile; `monolitic-baseline/fractal-explorer.html` non va modificata; `Readme.md` mantiene il case e i link verso `Documentation/`; `.gitignore` mantiene `dist/` e regole `.turbo-ai/`.
- Correggere `index.html`: `<meta http-equiv="refresh" content="0; url=./fractal-explorer.html">`, `<a href="./fractal-explorer.html">` e `<title>Esploratore di Frattali</title>`.
- Aggiornare in `fractal-explorer.html` il testo statico di `<a id="guide">` da `Guida - Ver. 2.1.0` a `Guida - Ver. 2.1.1` (coerente con `js/core/version.js`).
- Correggere `tools/check-modules.mjs` (leggere `fractal-explorer.html` anziché `index.html` per il controllo versione; verificare anche `js/main.js` e il target di `index.html`) e `tools/build-monolith.mjs` (leggere `fractal-explorer.html` anziché `index.html`, generare `dist/esploratore-frattali.html` verificando che funzioni anche da `file://`).
- Correggere `tests/browser/lib.mjs` (`findChrome()` con backslash Windows escapati `\\`).
- Eseguire in Playwright Python (`ThreadingHTTPServer`) una verifica comparativa completa tra `monolitic-baseline/fractal-explorer.html` e `fractal-explorer.html` (+ `dist/esploratore-frattali.html`) su: CSS/layout (`wide`, `compact`, `short`, `legend`, `profpanel`, `sharepanel`, `guida`), costruzione DOM (`guida-mount`, `lab.json`, `makeInfo`, `vgrid` 1/2/4 viste, `overlays`, `profile`), interazioni e stati (`tests/browser/states.json`, CPU `?gpu=0` e WebGL2 `?gpu=1`, `?s=`, `?t=`, `anim`, `save`, `back`); correggere ogni anomalia emersa in `fractal-explorer.html`, `css/*.css`, `fragments/guida.html`, `js/**`.
Acceptance criteria:
- `node tools/check-modules.mjs` termina con exit 0.
- `node tools/build-monolith.mjs` genera `dist/esploratore-frattali.html` senza errori.
- `index.html` reindirizza correttamente a `./fractal-explorer.html` con titolo corretto.
- Nessuna anomalia CSS, DOM, console o funzionale tra versione modulare (e monolite rigenerato) e `monolitic-baseline/fractal-explorer.html`; `node tests/golden-engine.mjs` e `node tests/golden-trip.mjs` restano verdi.
- PROPAGATE TO 2.2, 2.3, 2.4: eventuali fix a moduli, `css/`, `tools/` o contratti in `js/` e decisioni su `build-monolith.mjs`.
Out of scope:
- Riscrittura completa della suite unit/E2E (demandata a 2.2 e 2.3) o aggiornamento manuali utente (demandato a 2.5).
##### Extra Startup Files
.ai-context/doc-notes/1.1.md
.ai-context/doc-notes/1.2.md
.ai-context/doc-notes/1.3.md
index.html
fractal-explorer.html
js/main.js
js/app.js
js/core/version.js
js/ui/shell.js
js/state/state-io.js
tools/check-modules.mjs
tools/build-monolith.mjs
tests/browser/lib.mjs
tests/browser/compare.mjs
tests/browser/interact.mjs
tests/browser/replay.mjs
tests/browser/states.json
</task>

### 2.2 Unit test Node e strumenti di verifica statica
<task tid="2.2">
Title: Unit test Node e strumenti di verifica statica
Objective: Integrare `tools/` (controlli statici e case-sensitivity ispirati a `C:\Repo\CatSW\polinomi-fz\tools\check_deps.py`) e creare la suite di unit test Node (`tests/unit/*.test.mjs`) per i moduli puri e core di `frattali`.
Risk: R2 · Dependencies: 2.1 · Doc impact: note
Target Paths / Actions:
- Rispettare le decisioni M1/2.1: `fractal-explorer.html` resta l'`EntryFile` invariabile (`index.html` è solo redirect); `monolitic-baseline/fractal-explorer.html` e `Documentation/` restano intatti.
- Ispezionare `C:\Repo\CatSW\polinomi-fz\tools\check_deps.py` e i test di riferimento in `C:\Repo\CatSW\polinomi-fz\tests\unit\` (`dom.test.mjs`, `state.test.mjs`, `persist.test.mjs`, `palette.test.mjs`, `presets.test.mjs`).
- Integrare `tools/check-modules.mjs` (o affiancare `tools/check-deps.py` se opportuno, mantenendo `check-modules.mjs` funzionante senza dipendenze npm) con: controllo case-sensitivity tramite `git ls-files` (per compatibilità GitHub Pages su Linux), verifica di tutti i path letterali `fetch()`/`import()`/`src`/`href`, controllo script classici del motore (`engine-*.js`) e top-level `await` ammessi solo dove previsto da `docs/CONTRACT.md` (`engine/loader.js`, `ui/lab.js`).
- Creare in `tests/unit/` test automatici con `node:test` e `node:assert/strict` (zero dipendenze esterne) per: `js/lib/bigfix.js`, `js/lib/viewmath.js`, `js/core/core.js`, `js/core/version.js`, `js/data/families.js`, `js/data/palettes.js`, `js/color/color.js` (con mock DOM minimo), `js/state/state-io.js` (roundtrip/clamping/Newton/query `?s=`), `js/trip/trip.js` (edge case aggiuntivi rispetto a `tests/golden-trip.mjs`).
- Eseguire `node --test tests/unit/*.test.mjs`, `node tests/golden-engine.mjs`, `node tests/golden-trip.mjs`, `node tools/check-modules.mjs` (e l'eventuale tool Python).
Acceptance criteria:
- Tutti gli unit test in `tests/unit/*.test.mjs` passano con `node --test tests/unit/*.test.mjs` (exit 0).
- I controlli statici di `tools/` passano con exit 0 inclusa la verifica case-sensitivity dei percorsi.
- I golden Node (`golden-engine.mjs`, `golden-trip.mjs`) restano verdi (exit 0).
- PROPAGATE TO 2.3, 2.4: comandi e script introdotti in `tools/` e `tests/unit/`.
Out of scope:
- Suite E2E browser Playwright e cattura golden browser (task 2.3); aggiornamento documentazione utente (task 2.5).
##### Extra Startup Files
.ai-context/doc-notes/2.1.md
docs/CONTRACT.md
tools/check-modules.mjs
js/core/core.js
js/core/version.js
js/lib/bigfix.js
js/lib/viewmath.js
js/data/families.js
js/data/palettes.js
js/color/color.js
js/state/state-io.js
js/trip/trip.js
tests/golden-engine.mjs
tests/golden-trip.mjs
</task>

### 2.3 Suite E2E browser, golden test e parità vs baseline
<task tid="2.3">
Title: Suite E2E browser, golden test e parità vs baseline
Objective: Realizzare la suite E2E browser e i golden test in Playwright Python (su modello di `C:\Repo\CatSW\polinomi-fz`) e verificare l'equivalenza funzionale e visiva dell'app modulare `fractal-explorer.html` (e del monolite rigenerato) rispetto a `monolitic-baseline/fractal-explorer.html`.
Risk: R2 · Dependencies: 2.1, 2.2 · Doc impact: note
Target Paths / Actions:
- Rispettare le decisioni M1/2.1: `fractal-explorer.html` resta l'`EntryFile` invariabile e `monolitic-baseline/fractal-explorer.html` non va modificata; i parametri URL dell'app sono `?s=` e `?t=` (nessun uso di `#v=`).
- Ispezionare `C:\Repo\CatSW\polinomi-fz\tools\capture_golden.py` e i test `C:\Repo\CatSW\polinomi-fz\tests\e2e\` (`persist_e2e.py`, `panel_e2e.py`, `plane_e2e.py`).
- Creare in `tests/e2e/` la suite Playwright Python (eseguibile su Chromium headless con `ThreadingHTTPServer`, senza richiedere `puppeteer-core`) per coprire:
  - persistenza e link (`?s=`, `?t=`, export/import JSON, override Newton, verifica comportamento su URL `#v=` assente in `frattali` vs `?s=`/`?t=`);
  - viewport e interazioni (pan, zoom `+/-`/wheel/box-zoom, `reset`, `back`, marker, Julia dal marker, layout `1`/`2`/`4`, `frames`, `grid`, `profile` e `profpanel`);
  - UI, famiglie e responsive (`wide`/`compact`/`short`, preset, stili/palette/luce, `guida` fisarmonica, `lab.json`);
  - Viaggi (`trip`: tappe, Safe Frame, letterbox, fork aspect ratio, anteprima, riproduzione) ed engine CPU (`?gpu=0`) / WebGL2 (`?gpu=1`).
- Implementare `tools/capture_golden.py` (o script equivalente in `tools/` + `tests/golden/`) per acquisizione/verifica di impronte canvas, stato/JSON e layout rispetto a `monolitic-baseline/fractal-explorer.html` su tutti gli stati deterministici di `tests/browser/states.json` (escludendo Buddhabrot stocastico come da `docs/CONTRACT.md`) e su `tests/fixtures/trip-states.json`.
- Correggere eventuali difetti residui individuati durante E2E/golden e rieseguire tutte le suite fino a esito completamente verde.
Acceptance criteria:
- Tutti i test `tests/e2e/*_e2e.py` passano con exit 0 senza `pageerror` o errori console/HTTP.
- Verifica golden e confronto di parità `monolitic-baseline/fractal-explorer.html` vs `fractal-explorer.html` (e `dist/esploratore-frattali.html`) verdi su CPU e WebGL2 (escluso Buddhabrot bit-a-bit).
- `node --test tests/unit/*.test.mjs`, `node tests/golden-engine.mjs`, `node tests/golden-trip.mjs` e `node tools/check-modules.mjs` verdi.
- PROPAGATE TO 2.4, 2.5: elenco esatto script E2E/golden, comandi di esecuzione e risultati di parità verificati (incluso chiarimento `?s=`/`?t=` vs `#v=`).
Out of scope:
- Riscrittura manuale e changelog di chiusura milestone (task 2.5).
##### Extra Startup Files
.ai-context/doc-notes/2.1.md
.ai-context/doc-notes/2.2.md
docs/CONTRACT.md
fractal-explorer.html
tests/browser/lib.mjs
tests/browser/compare.mjs
tests/browser/interact.mjs
tests/browser/replay.mjs
tests/browser/states.json
tests/fixtures/trip-states.json
tools/build-monolith.mjs
</task>

### 2.4 Aggiornamento mappa architetturale e contratti (docs/ e tools/)
<task tid="2.4">
Title: Aggiornamento mappa architetturale e contratti (docs/ e tools/)
Objective: Allineare `docs/CONTRACT.md`, `docs/API.md`, `tools/api-index.mjs`, `tools/build-monolith.mjs` e `tools/check-modules.mjs` allo stato effettivo di moduli, test e contratti dopo le correzioni di 2.1–2.3.
Risk: R1 · Dependencies: 2.1, 2.2, 2.3 · Doc impact: note
Target Paths / Actions:
- Aggiornare `docs/CONTRACT.md`: sostituire `index.html` con `fractal-explorer.html` nella sezione `## Versione` (`EntryFile` invariabile per governance), documentare il contratto dei link `?s=`/`?t=`, gli script in `tools/` (`check-modules.mjs`, `build-monolith.mjs`, `api-index.mjs`, eventuale `check-deps.py`/`capture_golden.py`) e le suite in `tests/` (`unit/`, `e2e/`, `golden-*`).
- Verificare e aggiornare `tools/api-index.mjs` (se necessario rispetto a nuovi moduli o firme) e rigenerare `docs/API.md` (con `espree` temporaneo senza committare `node_modules/`, oppure verificando/aggiornando il generatore), controllando che export, import, usi di `RT` e scritture su `S` rispecchino fedelmente il codice.
- Verificare la coerenza di `tools/build-monolith.mjs` e `tools/check-modules.mjs` con `docs/CONTRACT.md` e `docs/API.md`, rieseguendo tutti i controlli statici, unit, golden ed E2E.
Acceptance criteria:
- `docs/CONTRACT.md` e `docs/API.md` sono allineati al 100% con moduli, contratti, strumenti e test correnti (nessun riferimento errato a `index.html` come shell dell'app).
- `node tools/check-modules.mjs`, `node tools/build-monolith.mjs`, `node --test tests/unit/*.test.mjs`, `node tests/golden-engine.mjs`, `node tests/golden-trip.mjs` e la suite E2E passano tutti con exit 0.
- PROPAGATE TO 2.5: inventario aggiornato di `tools/`, `tests/`, `docs/` e sintesi architetturale per `Readme.md`, `Manuale` e `Changelog.md`.
Out of scope:
- Aggiornamento della documentazione utente in `Documentation/` e `Readme.md` (task 2.5).
##### Extra Startup Files
.ai-context/doc-notes/2.1.md
.ai-context/doc-notes/2.2.md
.ai-context/doc-notes/2.3.md
docs/CONTRACT.md
docs/API.md
tools/api-index.mjs
tools/build-monolith.mjs
tools/check-modules.mjs
</task>

### 2.5 Chiusura documentale milestone M2 e allineamento TDM
<task tid="2.5">
Title: Chiusura documentale milestone M2 e allineamento TDM
Objective: Aggiornare la documentazione di prodotto (`Documentation/Changelog.md`, `Documentation/Manuale_Esploratore_Frattali.md`, `Documentation/Guida_Rapida_Esploratore_Frattali.md`, `Readme.md`) integrando le novità dalla 1.17.0 alla 2.1.1/M2 e completare l'allineamento finale TDM della milestone M2.
Risk: R1 · Dependencies: 2.1, 2.2, 2.3, 2.4 · Doc impact: none
Role: documenter:product
Target Paths / Actions:
- Aggiornare `Documentation/Manuale_Esploratore_Frattali.md` (attualmente alla 1.17.0) includendo tutte le funzionalità introdotte fino alla versione corrente (UI adattiva 1.17.0, Viaggi 2.0.0, editor tappe 2.0.5, Regia/Safe Frame/letterbox 2.1.0, architettura modulare 2.1.1 e link `?s=`/`?t=`).
- Aggiornare `Documentation/Guida_Rapida_Esploratore_Frattali.md` in coerenza con il manuale e la versione corrente.
- Aggiornare `Readme.md` preservando i link a `Documentation/<file>`, `fractal-explorer.html` come entry point, la tabella dei moduli e la sezione strumenti/test con i comandi effettivi (`tools/`, `tests/unit/`, `tests/e2e/`, `golden-*`).
- Aggiornare `Documentation/Changelog.md` in formato Keep a Changelog preservando intatto tutto lo storico esistente e aggiungendo il solo delta della milestone M2 (correzioni CSS/DOM/`index.html`/`tools`, suite unit/E2E/golden, allineamento contratti e documentazione).
- Verificare l'assenza di qualsiasi riferimento ad AI, prompt o workflow agentici nei file di prodotto (`Documentation/`, `Readme.md`, `docs/`) e l'allineamento completo TDM (codice, test verdi, `git status`).
Acceptance criteria:
- `Documentation/Changelog.md`, `Documentation/Manuale_Esploratore_Frattali.md`, `Documentation/Guida_Rapida_Esploratore_Frattali.md` e `Readme.md` aggiornati e coerenti con il codice e i test verdi di M2.
- Nessun riferimento AI/workflow nei documenti di prodotto; storico del changelog preservato intatto; link a `Documentation/` validi.
- Verifica finale TDM positiva (tutte le suite unit, golden, E2E e check statici verdi).
Out of scope:
- Modifiche al codice applicativo `js/`, `css/`, `fractal-explorer.html` o ai test.
##### Extra Startup Files
.ai-context/doc-notes/1.1.md
.ai-context/doc-notes/1.2.md
.ai-context/doc-notes/1.3.md
.ai-context/doc-notes/2.1.md
.ai-context/doc-notes/2.2.md
.ai-context/doc-notes/2.3.md
.ai-context/doc-notes/2.4.md
Documentation/Changelog.md
Documentation/Manuale_Esploratore_Frattali.md
Documentation/Guida_Rapida_Esploratore_Frattali.md
Readme.md
docs/CONTRACT.md
</task>
