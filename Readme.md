---
title: Esploratore di Frattali
copyright: © 2026 Stefano Vesco (IK0VCK) - CatSW. All rights reserved.
author: IK0VCK
product: fractal-explorer
type: root-readme
version: 1.1
updated: 2026-12-19
---
# [Esploratore di Frattali](https://catsw.github.io/frattali/fractal-explorer.html) <img src="Documentation/CatSW.png" width=30 />

[Guida Rapida Esploratore di Frattali](Documentation/Guida_Rapida_Esploratore_Frattali.md)

[Manuale Esploratore di Frattali](Documentation/Manuale_Esploratore_Frattali.md)

[Esploratore di polinomi](https://catsw.github.io/polinomi-fz/Esploratore_di_Polinomi.html)

[Changelog](Documentation/Changelog.md)

## Installazione

**Non è necessario scaricare od installare nessun file** per usare questo esploratore di funzioni perchè è pubblicato tramite Github Pages.
Sfruttando Github Pages è anche possibile usare il link html comprendente le info inserite nel link per condividere un polinomio con un amico,
basta cliccare sul pulsante di condivisione a lato del tasto Readme e ad esempio mandarglelo via whats up o altro sistema.

### Uso offline

Se si vuole usarlo offline, è sufficiente scaricare il singolo file `fractal-explorer.html`.
Puoi anche mandarlo via email sul tuo cellulare come allegato e scaricarlo ad esempio in Download per poterlo eseguire da tale folder.
In modalità offline non si possono usare i link html per aprire il laboratorio su un esempio, ma si può comunque salvare la versione json dei dati per poterli ricaricare anche quando si è offline.

## Architettura modulare e sviluppo locale

Applicazione didattica in italiano, offline, senza dipendenze, pubblicabile su GitHub Pages. Dalla 2.1.1 il codice è diviso in moduli ES (nessun bundler a runtime).

### Provare in locale

Dalla cartella del repository (i moduli ES non funzionano da `file://`):

    python -m http.server 8000

poi aprire `http://localhost:8000/fractal-explorer.html` e, dopo ogni modifica, ricaricare con Ctrl+F5 (la cache del browser può servire moduli vecchi; in DevTools > Network si può spuntare «Disable cache»).

### Struttura

| Percorso | KB | Contenuto |
|---|---|---|
| `js/core/core.js` | 1.4 KB | `$`, stato globale `S`, variabili di runtime condivise `RT`, `hist`, `paramDefOf` |
| `js/core/version.js` | 0.1 KB | `APP_VERSION`, `APP_VERSION_SHORT`, `GUIDE_URL` |
| `js/data/families.js` | 24.4 KB | famiglie (`FAM`: parametri, preset, `caps`), `PARAMDEF`, polinomi, sistemi IFS |
| `js/data/palettes.js` | 2.4 KB | palette e stili colore |
| `js/lib/bigfix.js` | 3.0 KB | aritmetica BigInt a virgola fissa (deep zoom), pura |
| `js/lib/viewmath.js` | 7.0 KB | mappature schermo↔mondo (con `rot`), viste e punti in precisione estesa, pure |
| `js/engine/loader.js` | 0.7 KB | legge i 3 file del motore e crea `SRC` e `LIB` (top-level await) |
| `js/engine/engine-bands.js` | 27.3 KB | script classico: bande, perturbazione, Mariani-Silver, `evalPoint` |
| `js/engine/engine-density.js` | 11.0 KB | script classico: IFS, Buddhabrot, attrattori, biforcazione, Koch |
| `js/engine/engine-main.js` | 0.9 KB | script classico: dispatcher dei messaggi del worker |
| `js/engine/pool.js` | 16.6 KB | pool di worker, job, orbite di riferimento, `render`, testi del punto |
| `js/color/color.js` | 11.8 KB | LUT OKLCH, `colorize`, fonti di fase, buffer |
| `js/color/gpu-color.js` | 26.4 KB | `GpuColor` (WebGL2) e `gpuParityTest` |
| `js/view/views.js` | 7.3 KB | registro delle viste (`VPS`), helper, adattamento IFS/strange/geo |
| `js/view/viewport.js` | 21.9 KB | classe `Viewport`: ciclo di vita, buffer, disegno, HUD |
| `js/view/viewport-input.js` | 17.6 KB | metodi di `Viewport`: puntatore, gesti, zoom a finestra, marker, segmento di profilo |
| `js/view/overlays.js` | 16.0 KB | cornici proiettate, griglia, overlay |
| `js/view/layout.js` | 12.1 KB | layout 1/2/4 viste, vista attiva, tastiera di vista |
| `js/view/legend.js` | 11.0 KB | legenda del colore |
| `js/view/profile.js` | 14.3 KB | profilo e grafici |
| `js/ui/params.js` | 16.6 KB | parametri, UI colore, preset, cronologia, `setStatus`, didascalie |
| `js/ui/toolbar.js` | 5.8 KB | reset, zoom, layout, animazione, tastiera, schermo intero |
| `js/ui/shell.js` | 6.8 KB | UI adattiva (pannelli, bottom sheet), didascalie, guida a fisarmonica |
| `js/ui/lab.js` | 2.7 KB | laboratorio (esperimenti da `data/lab.json`) |
| `js/state/state-io.js` | 17.0 KB | `getState`/`applyState`, link `?s=`, condivisione, parametri Newton |
| `js/trip/trip.js` | 24.0 KB | modello Viaggi: puro (interpolazione, rotte, easing, JSON, `travelToState`) |
| `js/trip/trip-ui.js` | 22.0 KB | editor tappe, player, regia/Safe Frame, `window.TRIPAPI` |
| `js/app.js` | 2.2 KB | avvio: richiama le `wire_*` nell'ordine originale, poi la sequenza di partenza |
| `js/main.js` | 0.3 KB | ingresso: inserisce il frammento guida, poi carica `app.js` |
| `fractal-explorer.html` | 17.5 KB | guscio dell'applicazione: markup dei pannelli, script iniziale della modalità UI, `<script type=module>` |
| `css/*.css` | 23.8 KB | `base`, `components`, `responsive` (UI adattiva 1.17.0), `trip`: tagli contigui, l'ordine dei `<link>` è la cascata |
| `fragments/guida.html` | 14.8 KB | guida didattica, inserita all'avvio da `js/main.js` |
| `data/lab.json` | 8.4 KB | esperimenti del laboratorio |
| `docs/CONTRACT.md` | | regole di architettura (leggere prima di toccare i moduli) |
| `docs/API.md` | | indice generato: export, import, chi scrive `S`/`RT` |
| `tools/` | | `check-modules.mjs`, `build-monolith.mjs`, `api-index.mjs` |
| `tests/` | | golden Node (`golden-engine.mjs`, `golden-trip.mjs`) e confronto nel browser (`tests/browser/`) |

### Strumenti (Node >= 18)

- `node tools/check-modules.mjs`: collega davvero i moduli (senza eseguirli), controlla gli strati e la coerenza della versione.
- `node tests/golden-engine.mjs` e `node tests/golden-trip.mjs`: non regressione del motore e del modello Viaggi (`--update` solo per cambiamenti voluti).
- `node tools/build-monolith.mjs [uscita.html]`: rigenera un unico HTML (archivio, uso offline con doppio clic; di default in `dist/`).
- `node tools/api-index.mjs`: rigenera `docs/API.md` (richiede `npm i --no-save espree`); con `--pack <moduli>` stampa solo le interfacce importate da quei moduli.
- `tests/browser/compare.mjs`: confronta due versioni nel browser (canvas, stato, errori di console). Richiede `npm i` in quella cartella e Chrome/Edge.

### Pubblicare su GitHub Pages

Pubblicare la radice del repository (Settings > Pages > branch `main`, cartella `/`). Non servono build. Da non versionare: `dist/` e `tests/browser/node_modules/`.

## Licenza & Note Legali

Questo progetto è distribuito sotto Licenza MIT. Per il testo completo, consultare il file `LICENSE` presente nella radice del repository.

<div><img style="margin-left: 30px; margin-bottom: 5px;" src="Documentation/CatSW_2.png"/></div>

- Copyright: © 2026 Stefano Vesco (IK0VCK) - CatSW.
- Uso Commerciale e Privato: Gratuito e consentito senza restrizioni.
