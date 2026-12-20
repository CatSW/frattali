---
title: Esploratore di Frattali
copyright: "© 2026 Stefano Vesco (IK0VCK) - CatSW. All rights reserved."
author: IK0VCK
product: fractal-explorer
type: root-readme
version: 2.2.0
updated: 2026-12-20
---
# [Esploratore di Frattali](https://catsw.github.io/frattali/fractal-explorer.html) <img src="Documentation/CatSW.png" width=30 />

[Guida Rapida Esploratore di Frattali](Documentation/Guida_Rapida_Esploratore_Frattali.md)

[Manuale Esploratore di Frattali](Documentation/Manuale_Esploratore_Frattali.md)

[Esploratore di polinomi](https://catsw.github.io/polinomi-fz/Esploratore_di_Polinomi.html)

[Changelog](Documentation/Changelog.md)

## Installazione

**Non è necessario scaricare od installare nessun file** per usare questo esploratore di frattali, perché è pubblicato tramite GitHub Pages all'indirizzo canonico `fractal-explorer.html` (`index.html` effettua il reindirizzamento automatico verso `./fractal-explorer.html`).
Puoi condividere facilmente un'esplorazione (stato `?s=...`) o un percorso animato (viaggio `?t=...`) premendo **Condividi** oppure **Copia link viaggio** nella scheda *Viaggio* (il vecchio formato `#v=` non è utilizzato). Per diagnostica è supportato anche `?gpu=0` per forzare la colorazione CPU.

### Uso offline

Dalla versione `2.1.1` l'applicazione è suddivisa in moduli ES e carica via `fetch` il frammento guida (`fragments/guida.html`), gli esperimenti (`data/lab.json`) e il motore (`js/engine/`): la versione modulare richiede quindi un server HTTP.
Per l'uso completamente offline tramite doppio clic (`file://`), generare il singolo file autonomo `dist/esploratore-frattali.html` con:

    node tools/build-monolith.mjs

Il file generato include tutti gli stili, la guida, i dati e i moduli in un unico HTML autonomo (in modalità `file://` restano comunque disponibili importazione ed esportazione JSON di stati e viaggi).

> **Nota sullo stato del monolite offline (`2.1.1`):** `dist/esploratore-frattali.html` e `tools/build-monolith.mjs` sono stati testati alla versione `2.1.1` e risultano attualmente congelati/sospesi fino a eventuale riallineamento futuro; non includono quindi gli aggiornamenti introdotti dalla versione `2.2.0`.

## Interfaccia, controlli e griglia dinamica (2.2.0)

- **Testata e didascalie**: i pulsanti **Condividi** e **Guida** mostrano icona ed etichetta testuale sia su Desktop sia su Mobile; la barra della palette rimane sempre visibile. Su Mobile le didascalie (prefissate da `Ver. 2.2.0 — `) mostrano un'anteprima a 2 righe espandibile al clic; su Desktop sono aggregate in un pannello informativo espanso sotto la barra principale.
- **Layout Desktop (`wide`)**: altezza dell'area vista calibrata per la visibilità immediata; barra principale su una sola riga (*Vista iniziale*, *Indietro*, *Zoom area*, *Viste 1/2/4*, *Cornici*, *Griglia*, *Anima*, oltre al menu **Altro** con le azioni secondarie: *Julia dal marker*, *Profilo*, *Salva PNG*, *Nascondi pannello* ed *Esporta JSON*). Il pannello laterale organizza i controlli in sezioni collassabili (*Frattale* aperta di default, *Colore* e *Luce e rilievo* chiuse di default); su Mobile e landscape compatto rimangono invariati barra inferiore e tab.
- **Griglia dinamica (`G` / pulsante Griglia)**: disegna sull'overlay gli assi Re/Im, le tacche a passo 1-2-5 e linee di riferimento sottili tratteggiate allineate alle tacche con soglia adattiva (LOD), supporto alla rotazione della vista e ridisegno automatico su pan, zoom e cambio vista.

## Architettura modulare e sviluppo locale

Applicazione didattica in italiano, senza dipendenze a runtime, pubblicabile su GitHub Pages. Dalla 2.1.1 il codice è diviso in moduli ES (nessun bundler a runtime).

### Provare in locale

Dalla cartella del repository (i moduli ES non funzionano da `file://`):

    python -m http.server 8000

poi aprire `http://localhost:8000/fractal-explorer.html`.

> **Attenzione alla cache dei moduli ES (`Ctrl+F5` da solo spesso non basta):** `python -m http.server` non invia l'intestazione `Cache-Control: no-store`. Di conseguenza Edge/Chrome applicano la cache euristica sui singoli file `js/*.js` importati da `<script type="module">` e, anche premendo `Ctrl+F5`, possono continuare a servire moduli vecchi già in cache disco dopo un aggiornamento o un cambio versione, causando errori di disallineamento con l'HTML.
>
> Per evitare problemi in sviluppo locale:
> 1. **Nel browser (obbligatorio se la pagina era già stata aperta prima):** apri DevTools (`F12`) → scheda **Rete / Network** → spunta **Disabilita cache / Disable cache**, poi ricarica tenendo DevTools aperto (oppure clicca col tasto destro sul pulsante *Aggiorna* con DevTools aperto e scegli **Svuota la cache e aggiorna forzatamente**).
> 2. **Server Python senza cache (`no-store`):** per impedire al browser di memorizzare nuovi file tra una modifica e l'altra:
>
>        python -c "import http.server; H=type('NoCache',(http.server.SimpleHTTPRequestHandler,),{'end_headers':lambda s:(s.send_header('Cache-Control','no-store'),super(type(s),s).end_headers())}); http.server.ThreadingHTTPServer(('127.0.0.1',8000),H).serve_forever()"
>
>    *(Nota: se i vecchi moduli erano già stati salvati in cache da una sessione precedente con `python -m http.server`, il comando `no-store` non forza da solo lo scarto di voci ancora ritenute fresche: esegui comunque una volta «Svuota la cache e aggiorna forzatamente» o «Disabilita cache».)*

#### Testare su mobile in rete locale (LAN, prima del `push`)

Per provare l'app su smartphone o tablet connessi alla stessa rete Wi-Fi/LAN senza pubblicare prima su GitHub Pages:

1. **Individua l'IP locale del PC** eseguendo nel terminale Windows:

       ipconfig

   e annota il valore di `Indirizzo IPv4` (o `IPv4 Address`) della scheda di rete attiva (Wi-Fi o Ethernet), ad esempio `192.168.1.61`.
2. **Avvia il server dalla root del repository** in ascolto su tutte le interfacce (`--bind 0.0.0.0`):

       python -m http.server 8000 --bind 0.0.0.0

   *(Se vuoi evitare la cache dei moduli ES anche su mobile, usa il server `no-store` sostituendo `'127.0.0.1'` con `'0.0.0.0'`; su Windows, alla prima esecuzione, consenti l'accesso di Python sulle reti private nel Firewall se richiesto.)*
3. **Apri sul browser dello smartphone** `http://<IP_LOCALE>:8000/fractal-explorer.html`, ad esempio:

       http://192.168.1.61:8000/fractal-explorer.html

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
| `js/view/overlays.js` | 16.0 KB | cornici proiettate, griglia dinamica con linee di riferimento, overlay |
| `js/view/layout.js` | 12.1 KB | layout 1/2/4 viste, vista attiva, tastiera di vista |
| `js/view/legend.js` | 11.0 KB | legenda del colore |
| `js/view/profile.js` | 14.3 KB | profilo e grafici |
| `js/ui/params.js` | 16.6 KB | parametri, UI colore, preset, cronologia, `setStatus`, didascalie |
| `js/ui/toolbar.js` | 5.8 KB | reset, zoom, layout, animazione, tastiera, schermo intero |
| `js/ui/shell.js` | 6.8 KB | UI adattiva (pannelli collassabili, menu Altro, bottom sheet), didascalie, guida a fisarmonica |
| `js/ui/lab.js` | 2.7 KB | laboratorio (esperimenti da `data/lab.json`) |
| `js/state/state-io.js` | 17.0 KB | `getState`/`applyState`, link `?s=`, condivisione, parametri Newton |
| `js/trip/trip.js` | 24.0 KB | modello Viaggi: puro (interpolazione, rotte, easing, JSON, `travelToState`) |
| `js/trip/trip-ui.js` | 22.0 KB | editor tappe, player, regia/Safe Frame, `window.TRIPAPI` |
| `js/app.js` | 2.2 KB | avvio: richiama le `wire_*` nell'ordine originale, poi la sequenza di partenza |
| `js/main.js` | 0.3 KB | ingresso: inserisce il frammento guida, poi carica `app.js` |
| `fractal-explorer.html` | 17.5 KB | guscio dell'applicazione: markup dei pannelli, script iniziale della modalità UI, `<script type=module>` |
| `index.html` | 0.3 KB | reindirizzamento verso `./fractal-explorer.html` |
| `css/*.css` | 23.8 KB | `base`, `components`, `responsive` (UI adattiva 1.17.0), `trip`: tagli contigui, l'ordine dei `<link>` è la cascata |
| `fragments/guida.html` | 14.8 KB | guida didattica, inserita all'avvio da `js/main.js` |
| `data/lab.json` | 8.4 KB | esperimenti del laboratorio |
| `docs/CONTRACT.md` | | regole di architettura (leggere prima di toccare i moduli) |
| `docs/API.md` | | indice generato: export, import, chi scrive `S`/`RT` |
| `tools/` | | `check-modules.mjs`, `check-deps.py`, `build-monolith.mjs`, `api-index.mjs`, `capture_golden.py` |
| `tests/` | | unit (`tests/unit/`), golden Node (`golden-engine.mjs`, `golden-trip.mjs`), E2E Playwright (`tests/e2e/`), golden browser (`tests/golden/`) e harness Puppeteer legacy (`tests/browser/`) |

### Strumenti e suite di test

Richiede Node >= 18 per gli strumenti JS; Python 3 e Playwright (Chromium) per i test E2E e i golden browser.

- `node tools/check-modules.mjs`: verifica statica dei moduli ESM (`vm.SourceTextModule`), catena di avvio (`index.html` -> `fractal-explorer.html` -> `js/main.js`), regole di strato/cicli, coerenza della versione, motore concatenato e case-sensitivity via `git ls-files`.
- `python tools/check-deps.py`: verifica strutturale e case-sensitivity equivalente in Python.
- `node tools/build-monolith.mjs [uscita.html]`: rigenera il singolo HTML autonomo offline eseguibile via `file://` (di default `dist/esploratore-frattali.html`; congelato/sospeso alla versione `2.1.1`).
- `node tools/api-index.mjs`: rigenera `docs/API.md` senza dipendenze npm esterne; con `--pack <moduli...>` estrae le sole interfacce importate dai moduli indicati.
- `node --test tests/unit/*.test.mjs`: esegue i 34 unit test Node (con mock minimo in `tests/unit/_env.mjs`) su `bigfix`, `viewmath`, `core`, `families`, `palettes`, `version`, `trip`, `color` e `state-io`.
- `node tests/golden-engine.mjs` e `node tests/golden-trip.mjs`: test di non regressione del motore (34 scenari worker contro `tests/golden/engine.json`) e del modello Viaggi (5 viaggi contro `tests/golden/trip.json`); usare `--update` solo per aggiornamenti intenzionali.
- `python tests/e2e/persist_e2e.py`, `viewport_e2e.py`, `ui_e2e.py`, `trip_gpu_e2e.py`: suite E2E Playwright Python (141 verifiche complessive su `fractal-explorer.html` per persistenza `?s=`/`?t=`/JSON/Newton, viewport/layout/profilo, UI/famiglie/layout adattivi/laboratorio, Viaggi/Safe Frame/parità CPU-GPU).
- `python tools/capture_golden.py --check`: verifica i golden browser Playwright (CPU, GPU, viaggi, layout adattivi) su `fractal-explorer.html` (`2.2.0`); `--check-all` confronta anche `dist/esploratore-frattali.html` (congelato alla `2.1.1`).
- `tests/browser/compare.mjs`: harness Puppeteer legacy per confronti diretti nel browser tra due versioni (richiede `npm i` in `tests/browser/` e Chrome/Edge).

### Pubblicare su GitHub Pages

Pubblicare la radice del repository (Settings > Pages > branch `main`, cartella `/`). Non servono build. Da non versionare: `dist/` e `tests/browser/node_modules/`.

## Licenza & Note Legali

Questo progetto è distribuito sotto Licenza MIT. Per il testo completo, consultare il file `LICENSE` presente nella radice del repository.

<div><img style="margin-left: 30px; margin-bottom: 5px;" src="Documentation/CatSW_2.png"/></div>

- Copyright: © 2026 Stefano Vesco (IK0VCK) - CatSW.
- Uso Commerciale e Privato: Gratuito e consentito senza restrizioni.
