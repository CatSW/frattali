# Contratto dei moduli

Regole che permettono di lavorare su un modulo alla volta, con il solo file del modulo e l'estratto dell'indice API (`node tools/api-index.mjs --pack <modulo>`).

## Strati e import

1. **Base (nessun import applicativo):** `lib/*`, `data/*`, `trip/trip.js`, `engine/loader.js`. Puri o dati: non toccano DOM ne' `S`. `core/*` puo' importare solo `data/*`. Non devono stare in cicli di import. `tools/check-modules.mjs` lo verifica.
2. **Motore:** `engine/engine-*.js` sono **script classici** (non moduli), concatenati da `engine/loader.js` e usati sia come worker (Blob) sia dal main thread (`LIB`). Non importano nulla; non aggiungere `import`/`export`. Il sorgente concatenato deve restare un unico script valido.
3. **Applicazione:** tutti gli altri moduli (`engine/pool.js`, `color/*`, `view/*`, `ui/*`, `state/*`, `trip/trip-ui.js`) si importano tra loro con import nominali. I cicli sono ammessi tra questi, ma nessun modulo li usa **durante la valutazione** del modulo (solo dentro le funzioni): non scrivere codice di primo livello che chiami funzioni importate.
4. **Avvio:** il codice che in origine girava a livello superiore dello script sta in `export function wire_<modulo>()`; `app.js` le richiama nell'ordine originale (conta per i listener, es. `keydown`), poi esegue la sequenza di partenza. Una nuova funzionalita' con effetti all'avvio aggiunge una `wire_*` e la registra in `app.js`.

## Stato condiviso

- `S` (`core/core.js`): stato globale dell'app (famiglia, parametri, colore, griglia, ...). Oggetto mutabile: ogni chiave ha in pratica un modulo scrivente, elencato in `docs/API.md`. Scrivere su una chiave di un altro modulo e' una scelta da dichiarare.
- `RT` (`core/core.js`): variabili di runtime scritte da piu' moduli: `AV` (vista attiva), `LAYOUT`, `queue`, `jobSeq`, `viewNote`, `zoomMode`, `profileMode`, `spaceDown`, `renderPending`, `FRAMES_ON`. Si legge e si scrive solo come `RT.nome`. Una variabile condivisa nuova va in `RT`, non come `let` esportata.
- Le altre variabili `let` esportate (es. `LUT`, `LUTVER`, `TRIPQ`) si possono **leggere** da fuori (binding vivo) ma scrivere solo nel modulo che le dichiara.
- Hook verso il player dei viaggi: `TRIPQ`, `TRIP_HOOK`, `SFLB` (dichiarati in `trip/trip-ui.js`, letti da `Viewport`).

## Dati e formati

- Stato dell'app: JSON di `getState()` (link `?s=`). Viaggio: `{v:1, nome, videoConfig, base, tappe[]}` (link `?t=`). I campi nuovi sono opzionali, con default; `v` non cambia.
- Messaggi del motore: job di banda `{id,target,pass,r0,r1,W,H,...}`, job di densita' `{type:'ifs'|'buddha'|'attr'|'bif'|'geo',...}`, `{type:'orbit',key,zr,zi,n}`. Risposte: `{mu,de,tp,tx,kind,ph}` oppure `{cnt,col,lyap,geo}`.
- ID DOM, scorciatoie (`+ - R B F P`), nomi esportati e `window.TRIPAPI`, `window.gpuParityTest`, `window.__openShare` sono contratto pubblico: non rinominarli.

## Versione

Cambiare `APP_VERSION`/`APP_VERSION_SHORT` in `js/core/version.js` e la riga «Versione X.Y.Z · data» di `index.html`; l'etichetta «Guida - Ver.» deriva da `APP_VERSION_SHORT`. `check-modules.mjs` segnala le incoerenze.

## Nuovi moduli

Cartelle previste: `js/export/` (render offline, codifica, muxer) e `js/audio/` (partitura, sintesi). Regole: moduli puri dove possibile (importano solo `lib/*`, `trip/trip.js`, `core/*`), un file per responsabilita', sotto ~25 KB, integrazione nell'app tramite una sola `wire_*` o un export chiamato da `trip/trip-ui.js`.

## Compatibilita' e limiti

- `engine/loader.js` e `ui/lab.js` usano top-level await (Chrome/Edge 89+, Firefox 89+, Safari 15+).
- Il frammento `fragments/guida.html` e `data/lab.json` si leggono con `fetch`: serve un server HTTP (anche GitHub Pages).
- Buddhabrot e' casuale: non confrontarlo bit a bit.
