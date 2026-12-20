# Contratto dei moduli

Regole che permettono di lavorare su un modulo alla volta, con il solo file del modulo e l'estratto dell'indice API (`node tools/api-index.mjs --pack <modulo>`).

## Strati e import

1. **Base (nessun import applicativo):** `lib/*` (puo' importare solo `lib/*`), `data/*`, `trip/trip.js`, `engine/loader.js`. Puri o dati: non toccano DOM ne' `S`. `core/*` puo' importare solo `data/*` e `core/*`. Nessuno di questi moduli puo' stare in cicli di import. `tools/check-modules.mjs` e `tools/check-deps.py` lo verificano.
2. **Motore:** `engine/engine-bands.js`, `engine/engine-density.js`, `engine/engine-main.js` sono **script classici** (non moduli), concatenati in quest'ordine da `engine/loader.js` e usati sia come worker (Blob) sia dal main thread (`LIB`). Non importano nulla; non aggiungere `import`/`export`. Il sorgente concatenato deve restare un unico script valido.
3. **Applicazione:** tutti gli altri moduli (`engine/pool.js`, `color/*`, `view/*`, `ui/*`, `state/*`, `trip/trip-ui.js`) si importano tra loro con import nominali. I cicli sono ammessi tra questi, ma nessun modulo li usa **durante la valutazione** del modulo (solo dentro le funzioni): non scrivere codice di primo livello che chiami funzioni importate. Sono vietati `export default` e `Proxy`.
4. **Avvio:** `index.html` effettua il redirect verso `./fractal-explorer.html` (`EntryFile` invariabile per governance); `fractal-explorer.html` carica `js/main.js`, che inserisce `fragments/guida.html` e importa `js/app.js`. Il codice che in origine girava a livello superiore dello script sta in `export function wire_<modulo>()`; `app.js` le richiama nell'ordine originale (conta per i listener, es. `keydown`), poi esegue la sequenza di partenza. Una nuova funzionalita' con effetti all'avvio aggiunge una `wire_*` e la registra in `app.js`.

## Stato condiviso

- `S` (`core/core.js`): stato globale dell'app (famiglia, parametri `P`, colore, luce/rilievo, griglia, `jc`, `nw`, ...). Oggetto mutabile: ogni chiave ha in pratica un modulo scrivente prevalente, elencato in `docs/API.md`. Scrivere su una chiave di un altro modulo e' una scelta da dichiarare.
- `RT` (`core/core.js`): variabili di runtime scritte da piu' moduli: `AV` (vista attiva), `FRAMES_ON`, `LAYOUT`, `jobSeq`, `profileMode`, `queue`, `renderPending`, `spaceDown`, `viewNote`, `zoomMode`. Si legge e si scrive solo come `RT.nome`. Una variabile condivisa nuova va in `RT`, non come `let` esportata.
- Le altre variabili `let` esportate (es. `LUT`, `LUTVER`, `TRIPQ`) si possono **leggere** da fuori (binding vivo) ma scrivere solo nel modulo che le dichiara.
- Hook verso il player dei viaggi: `TRIPQ`, `TRIP_HOOK`, `SFLB` (dichiarati in `trip/trip-ui.js`, letti da `Viewport` e `view/layout.js`).

## Dati, link e contratti pubblici

- **Stato serializzabile (`getState()` / `applyState()`):** oggetto JSON con `v: 1`, `fam`, `layout`, `active`, `views[]`, `P`, `iterBase`, `auto`, `qual`, `pal`, `mode`, `inmode`, `incol`, `dens`, `off`, `glow`, `light`, `az`, `el`, `relief`, `shin`, `irid`, piu' campi opzionali (`custom`, `newton`, `chp`, `grid`, `src`/`alpha`/`stripeS`/`levels`, `profile`). I campi nuovi sono opzionali, con default retrocompatibili; `v` non cambia.
- **Viaggio (`Trip`):** `{v: 1, nome, videoConfig, base, tappe[]}` gestito in `trip/trip.js`.
- **Link URL (`location.search` letto da `js/app.js` e `js/color/gpu-color.js`):**
  - `?t=<code>`: viaggio codificato da `Trip.encode` (`d.<base64url>` compresso deflate oppure `j.<base64url>` JSON base64url). Ha precedenza su `?s=`; viene caricato in modo asincrono via `window.TRIPAPI.loadLink(...)` aprendo il pannello «Viaggio». In caso di errore ripiega su `applyPreset(0)`.
  - `?s=<base64url>`: JSON di `getState()` codificato UTF-8 in base64url senza padding (`=`), decodificato con `fromB64url` e passato ad `applyState()`. In caso di errore o valore non decodificabile mostra un avviso e ripiega su `applyPreset(0)`.
  - `?gpu=0`: forza il ripiego su CPU disabilitando la colorazione WebGL2 (`js/color/gpu-color.js`).
  - Il frammento `#v=` non e' usato ne' letto dall'app corrente.
- **Messaggi del motore:** job di banda `{id,target,pass,r0,r1,W,H,...}`, job di densita' `{type:'ifs'|'buddha'|'attr'|'bif'|'geo',...}`, `{type:'orbit',key,zr,zi,n}`. Risposte: `{mu,de,tp,tx,kind,ph}` oppure `{cnt,col,lyap,geo}`.
- **Contratto pubblico DOM/API:** ID DOM di `fractal-explorer.html` (inclusi `#morebtn`/`#morepanel` per le azioni secondarie `#pick`, `#profile`, `#profclear`, `#profcenter`, `#profgraf`, `#save`, `#ptog`, `#sharestate` su `wide`, le sezioni collassabili `#card-f`/`#ctog-f`/`#cbody-f`, `#card-c`/`#ctog-c`/`#cbody-c`, `#card-l`/`#ctog-l`/`#cbody-l` e `#infopanel`), scorciatoie (`+ - R B F P`, oltre a `G` griglia e `O` profilo), nomi esportati e `window.TRIPAPI`, `window.gpuParityTest`, `window.__openShare`, `window.__closeShare` non vanno rinominati.

## Versione

Stato corrente: `APP_VERSION = '2.2.0'`, `APP_VERSION_SHORT = '2.2'`. Cambiare `APP_VERSION` e `APP_VERSION_SHORT` in `js/core/version.js` insieme alla riga «Versione X.Y.Z · data» e all'etichetta «Guida - Ver. X.Y» in `fractal-explorer.html` (`EntryFile` invariabile per governance; `shell.js` e `state-io.js` riallineano poi a runtime l'etichetta corta su `wide`, «Guida» su `!wide` e `GUIDE_URL`). `tools/check-modules.mjs` e `tools/check-deps.py` segnalano le incoerenze. `index.html` e' solo un redirect verso `./fractal-explorer.html`.

## Nuovi moduli

Cartelle previste: `js/export/` (render offline, codifica, muxer) e `js/audio/` (partitura, sintesi). Regole: moduli puri dove possibile (importano solo `lib/*`, `trip/trip.js`, `core/*`), un file per responsabilita', sotto ~25 KB, integrazione nell'app tramite una sola `wire_*` o un export chiamato da `trip/trip-ui.js`.

## Strumenti (`tools/`)

- `tools/check-modules.mjs`: verifica statica Node ESM (`vm.SourceTextModule`), catena entry point (`index.html` -> `fractal-explorer.html` -> `js/main.js`), regole di strato/cicli, divieto di `export default`/`Proxy`/top-level `await` non autorizzati, coerenza versione, validita' del motore concatenato e case-sensitivity via `git ls-files`.
- `tools/check-deps.py`: verifica strutturale e case-sensitivity equivalente in Python (`--root DIR`).
- `tools/build-monolith.mjs`: genera l'HTML autonomo offline (`dist/esploratore-frattali.html`, eseguibile via `file://`) partendo da `fractal-explorer.html` e incorporando CSS, `fragments/guida.html`, `data/lab.json`, motore e moduli JS in post-ordine. **Congelamento monolite (2.1.1):** `tools/build-monolith.mjs` e `dist/esploratore-frattali.html` sono congelati alla versione `2.1.1` (sospesi per le milestone correnti fino a eventuale riallineamento futuro).
- `tools/api-index.mjs`: genera `docs/API.md` (o estratti `--pack <moduli...>`) analizzando export, import, usi di `RT` e scritture su `S` dei moduli in `js/`.
- `tools/capture_golden.py`: cattura e verifica i golden browser Playwright (stati CPU/GPU in `tests/browser/states.json`, `tests/fixtures/trip-states.json`, layout responsive) su `fractal-explorer.html` (`--check`, `--repeat`; `--check-all` confronta anche `dist/esploratore-frattali.html`, attualmente congelato alla `2.1.1`).

## Suite di test (`tests/`)

- `tests/unit/*.test.mjs` (`node --test tests/unit/*.test.mjs`): unit test Node senza dipendenze npm su `bigfix`, `viewmath`, `core`, `families`, `palettes`, `version`, `trip`, `color` e `state-io` (questi ultimi due tramite il mock minimo DOM/Canvas/`fetch` in `tests/unit/_env.mjs`).
- `tests/golden-engine.mjs` e `tests/golden-trip.mjs`: test Node di non regressione su worker del motore (`tests/golden/engine-jobs.json.gz` vs `tests/golden/engine.json`) e modello viaggi (`tests/fixtures/trip-states.json` vs `tests/golden/trip.json`).
- `tests/e2e/` (`_helper.py`, `persist_e2e.py`, `viewport_e2e.py`, `ui_e2e.py`, `trip_gpu_e2e.py`): suite Playwright Python (Chromium SwiftShader + server HTTP locale) per persistenza `?s=`/`?t=`/JSON/Newton, interazioni viewport/layout/profilo, UI/famiglie/responsive/`lab.json`, Viaggi/Safe Frame/parita' CPU-GPU.
- `tests/browser/` (`compare.mjs`, `replay.mjs`, `interact.mjs`, `lib.mjs`, `states.json`, `package.json`): harness Puppeteer legacy per confronti diretti tra due build su stati e interazioni.

## Compatibilita' e limiti

- `js/main.js`, `js/engine/loader.js` e `js/ui/lab.js` usano top-level `await` (Chrome/Edge 89+, Firefox 89+, Safari 15+).
- Il frammento `fragments/guida.html`, `data/lab.json` e i file del motore in `js/engine/` si leggono con `fetch`: la versione modulare richiede un server HTTP (anche GitHub Pages). `dist/esploratore-frattali.html` e `tools/build-monolith.mjs` sono congelati alla versione `2.1.1` (sospesi fino a eventuale riallineamento futuro).
- Buddhabrot e' casuale: non confrontarlo bit a bit.