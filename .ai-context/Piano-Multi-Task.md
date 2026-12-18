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

## M2 — Equivalenza funzionale, test da polinomi-fz e chiusura documentale [BOZZA]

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
