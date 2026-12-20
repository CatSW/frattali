tid: 1.1
## TO 1.2, 1.3, 1.4
- Versione corrente: `APP_VERSION = '2.2.0'`, `APP_VERSION_SHORT = '2.2'`.
- Pulsanti header `#share` e `#guide`: entrambi con icona SVG 16x16 e `<span>` sempre visibile su Mobile e Desktop; `applyMode()` e `state-io.js` aggiornano solo lo `<span>` di `#guide`.
- Nuovi elementi/classi didascalie: contenitore `#infopanel.infopanel` dopo `#status` (ospita `#lgtxt` e `#famtxt`, e in `wide` anche `.lede`); wrapper `makeInfo` con `preview: true` usa `.irow.iprev` (`#info-intro-row`, `#info-info-row`) e `.lede-ver` per il prefisso mobile `Ver. 2.2.0 — `.
- Rimossi `LG.info` e `LG.infoTxt` su `#legend` e `#lgtxt`; `#legend` resta sempre visibile su Mobile e Desktop senza icona `(i)` a destra.