# Indice API dei moduli

Generato da `tools/api-index.mjs` (non modificare a mano). Versione app: 2.1.1.

Per lavorare su un modulo: allegare il suo file e, di questa pagina, le sezioni dei moduli da cui importa. Le firme sono quelle del codice; il significato e' nei commenti dei singoli moduli.

## `js/app.js` — 2.2 KB
_Avvio: prima le istruzioni a livello superiore dei moduli (nell'ordine originale dello script), poi la sequenza di partenza._

**Importa**
- da `color/color.js`: `buildLUT`
- da `core/core.js`: `$`
- da `data/families.js`: `FAM`
- da `engine/pool.js`: `initWorkers`
- da `state/state-io.js`: `applyState`, `fromB64url`, `showMsg`
- da `ui/params.js`: `applyCaps`, `applyPreset`, `buildColorUI`, `setFam`, `syncColorUI`
- da `view/layout.js`: `setActive`, `syncLayoutUI`
- da `view/viewport.js`: `Viewport`
- da `view/views.js`: `VPS`
- da `color/gpu-color.js`: `wire_color_gpu_color`
- da `view/overlays.js`: `wire_view_overlays`
- da `view/layout.js`: `wire_view_layout`
- da `ui/params.js`: `wire_ui_params`
- da `state/state-io.js`: `wire_state_state_io`
- da `trip/trip-ui.js`: `wire_trip_trip_ui`
- da `ui/toolbar.js`: `wire_ui_toolbar`
- da `view/legend.js`: `wire_view_legend`
- da `view/profile.js`: `wire_view_profile`
- da `ui/shell.js`: `wire_ui_shell`
- da `ui/lab.js`: `wire_ui_lab`
- da `view/viewport-input.js`: 

## `js/color/color.js` — 11.8 KB
_---------- palette ----------_

**Esporta**
- `function hex(h)`
- `const LUTN`
- `let LUT`
- `let LUTVER`
- `function buildLUT()`
- `function phasePos(u, dens)`
- `function newBuf(W, H)`
- `function buildCDF(B)`
- `function colorize(B)`

**Importa**
- da `core/core.js`: `$`, `S`
- da `data/families.js`: `FAM`, `POLYS`
- da `data/palettes.js`: `PALS`
- da `view/legend.js`: `legendSync`
- da `view/profile.js`: `PROF`, `profChartsDraw`

## `js/color/gpu-color.js` — 26.3 KB
_null = la GPU può colorare con lo stato attuale; altrimenti il motivo del ripiego su CPU_

**Esporta**
- `function gpuColorReason(fam)`
- `class GpuColor { build, selfTest, tex, texF, texU, freeTex, alloc, upTile, upLut, paint, show, hide, release, dispose }`
- `function wire_color_gpu_color()`

**Importa**
- da `color/color.js`: `LUT`, `LUTN`, `LUTVER`, `buildLUT`, `colorize`, `hex`
- da `core/core.js`: `S`
- da `data/families.js`: `FAM`, `POLYS`
- da `data/palettes.js`: `STYLES`
- da `ui/params.js`: `setStatus`
- da `view/views.js`: `vpById`
- da `core/core.js`: `RT`

## `js/core/core.js` — 1.4 KB
_---------- stato ----------_

**Esporta**
- `const RT`
- `const $(id)`
- `function paramDefOf(k, fam)`
- `const S`
- `const PHM`
- `const hist`

**Importa**
- da `data/families.js`: `FAM`, `PARAMDEF`, `PARAMDEF_STRANGE_D`

## `js/core/version.js` — 0.1 KB

**Esporta**
- `const APP_VERSION`
- `const APP_VERSION_SHORT`
- `const GUIDE_URL`

## `js/data/families.js` — 24.2 KB
_---------- definizioni ----------_

**Esporta**
- `const POLYS`
- `const IFSS`
- `const FAM`
- `const PARAMDEF`
- `const PARAMDEF_STRANGE_D`

## `js/data/palettes.js` — 2.4 KB

**Esporta**
- `const PALS`
- `const STYLES`

## `js/engine/engine-bands.js` — 27.3 KB
_script classico (non modulo): concatenato da engine/loader.js_

## `js/engine/engine-density.js` — 10.9 KB
_script classico (non modulo): concatenato da engine/loader.js_

## `js/engine/engine-main.js` — 0.9 KB
_script classico (non modulo): concatenato da engine/loader.js_

## `js/engine/loader.js` — 0.7 KB
_Sorgente del motore (classico, non modulo): si legge da 3 file contigui e si concatena. La concatenazione e' identica byte per byte al vecch_

**Esporta**
- `const SRC`
- `const LIB`

## `js/engine/pool.js` — 16.5 KB
_---------- worker (pool condiviso fra le viste) ----------_

**Esporta**
- `let workers`
- `let useWorkers`
- `let busy`
- `let inflight`
- `let staleMs`
- `function initWorkers()`
- `function orbitFor(h, maxIt, cH)`
- `function curIter(view)`
- `function evalPlane(key, P, px, py, maxIt, nw, deep)`
- `function fmtG(v)`
- `function planeText(vp, x, y, label, pt)`
- `function makeTileJobs(B, pass, id, vp)`
- `function render(only)`

**Importa**
- da `core/core.js`: `PHM`, `S`
- da `data/families.js`: `FAM`, `POLYS`
- da `engine/loader.js`: `LIB`, `SRC`
- da `lib/bigfix.js`: `DEEP_ITER_MAX`, `DEEP_ITER_SPAN`, `hpFmt`
- da `lib/viewmath.js`: `hpOrbit`
- da `ui/params.js`: `fmt`, `setStatus`
- da `view/legend.js`: `legendFeed`, `legendSync`
- da `view/views.js`: `VPS`, `deepFamNow`, `vpById`
- da `core/core.js`: `RT`

## `js/lib/bigfix.js` — 3.0 KB
_---------- 1.16.0 — Deep zoom, parte A: centro ad alta precisione (BigInt a virgola fissa decimale) ----------_

**Esporta**
- `const HP_BIG`
- `const DEEP_S`
- `const HP_ON_SPAN`
- `const DEEP_MIN_SPAN`
- `const DEEP_ITER_MAX`
- `const DEEP_ITER_SPAN`
- `function p10(k)`
- `function hpK(span)`
- `function hpParse(str, K)`
- `function hpStr(x, K)`
- `function hpNum(x, K)`
- `function hpFromDouble(d, K)`
- `function hpRes(h, K)`
- `function hpDiff(a, b)`
- `function hpFmt(x, K, dig)`

## `js/lib/viewmath.js` — 7.0 KB
_---------- coordinate (funzioni pure, nessun accesso a globali) ----------_

**Esporta**
- `function screenToWorld(view, W, H, x, y)`
- `function worldToScreen(view, W, H, X, Y)`
- `function fitRect(view, W, H, x0, y0, x1, y1)`
- `function panView(view, W, H, a, b)`
- `function hpWanted(v)`
- `function viewHP(v)`
- `function vMove(v, dx, dy, ns)`
- `function viewFromStr(cx, cy, span, hx, hy, rot)`
- `function viewStr(v)`
- `function ptFromScreen(view, W, H, px, py)`
- `function ptToScreen(view, W, H, pt)`
- `function ptLerp(A, B, t)`
- `function ptCoord(pt, c)`
- `function ptDelta(A, B)`
- `function viewDelta(nv, mv)`
- `function ptFromView(v)`
- `function viewFromPt(pt, span, rot)`
- `function hpOrbit(h, maxIt, cc, z0)`
- `function deepFamOf(fam, P)`
- `function deepLimitMsg(kind, req)`
- `function hpSig(v)`
- `function profPt(p, w)`

**Importa**
- da `lib/bigfix.js`: `HP_BIG`, `HP_ON_SPAN`, `hpDiff`, `hpFromDouble`, `hpK`, `hpNum`, `hpParse`, `hpRes`, `hpStr`, `p10`

## `js/main.js` — 0.3 KB
_Punto di ingresso: inserisce la guida (frammento HTML) e poi carica l'applicazione._

## `js/state/state-io.js` — 17.0 KB
_---------- stato serializzabile + Condividi ----------_

**Esporta**
- `function getState()`
- `function applyState(obj, opt)`
- `function fromB64url(s)`
- `function copyText(t)`
- `function showMsg(m, ms)`
- `function wire_state_state_io()`

**Importa**
- da `color/color.js`: `buildCDF`, `buildLUT`
- da `core/core.js`: `$`, `S`, `paramDefOf`
- da `core/version.js`: `APP_VERSION_SHORT`, `GUIDE_URL`
- da `data/families.js`: `FAM`, `POLYS`
- da `data/palettes.js`: `PALS`
- da `engine/pool.js`: `render`
- da `lib/bigfix.js`: `DEEP_MIN_SPAN`, `HP_BIG`, `hpK`, `hpParse`
- da `lib/viewmath.js`: `deepFamOf`, `deepLimitMsg`, `hpWanted`, `profPt`, `ptCoord`, `viewStr`
- da `ui/params.js`: `applyCaps`, `pushHist`, `setFam`, `setStatus`, `showPresetDesc`, `syncColorUI`
- da `view/layout.js`: `MAX_VIEWS`, `fvSave`, `maxViewsNow`, `setViews`
- da `view/legend.js`: `legendSync`
- da `view/overlays.js`: `GRID_LAB`, `famAxes`, `gridAvail`
- da `view/profile.js`: `profChartsOnChange`, `setProfPanelOpen`
- da `view/views.js`: `VPS`, `vpById`
- da `core/core.js`: `RT`

## `js/trip/trip-ui.js` — 22.0 KB
_===== VIAGGI 2.0.0 · integrazione: player, pannello «Viaggio» =====_

**Esporta**
- `var TRIPQ`
- `var TRIP_HOOK`
- `var SFLB`
- `function wire_trip_trip_ui()`

**Importa**
- da `core/core.js`: `$`, `paramDefOf`
- da `lib/bigfix.js`: `HP_BIG`, `hpK`, `hpParse`
- da `state/state-io.js`: `applyState`, `copyText`, `getState`, `showMsg`
- da `trip/trip.js`: `Trip`
- da `ui/params.js`: `pushHist`
- da `view/overlays.js`: `scheduleFrames`
- da `view/views.js`: `vpById`
- da `core/core.js`: `RT`

## `js/trip/trip.js` — 24.0 KB
_===== VIAGGI 2.0.0 · modulo puro (nessun accesso a S, VPS, DOM) =====_

**Esporta**
- `const Trip`

## `js/ui/lab.js` — 2.7 KB
_@begin-lab-json_

**Esporta**
- `const LAB_LOOK`
- `const LAB`
- `function wire_ui_lab()`

**Importa**
- da `core/core.js`: `$`
- da `state/state-io.js`: `applyState`
- da `core/core.js`: `RT`

## `js/ui/params.js` — 16.6 KB
_---------- UI ----------_

**Esporta**
- `function setStatus(t)`
- `function makeInfo(id, html, o)`
- `function fmt(v, d=6)`
- `function pushHist()`
- `function buildParams()`
- `function applyCaps()`
- `function setFam(f, keepView)`
- `function showPresetDesc(t)`
- `function applyPreset(i)`
- `function setPick(on)`
- `function juliaFrom(x, y, hp)`
- `let colRows`
- `let lightRows`
- `function syncColorUI()`
- `function buildColorUI()`
- `function wire_ui_params()`

**Importa**
- da `color/color.js`: `buildCDF`, `buildLUT`
- da `core/core.js`: `$`, `S`, `hist`, `paramDefOf`
- da `data/families.js`: `FAM`
- da `data/palettes.js`: `PALS`, `STYLES`
- da `engine/pool.js`: `render`
- da `lib/bigfix.js`: `HP_BIG`, `hpNum`, `hpStr`
- da `lib/viewmath.js`: `viewFromStr`, `viewStr`
- da `view/layout.js`: `ctxEl`, `fvSave`, `setProfileMode`
- da `view/legend.js`: `legendSync`
- da `view/overlays.js`: `syncGridUI`
- da `view/views.js`: `VPS`, `famNoteSync`, `fitGeo`, `fitIFS`, `fitStrange`, `recolor`
- da `core/core.js`: `RT`

## `js/ui/shell.js` — 6.8 KB
_Istruzioni eseguite all'avvio (in origine a livello superiore dello script); app.js le richiama nell'ordine originale._

**Esporta**
- `function wire_ui_shell()`

**Importa**
- da `core/core.js`: `$`
- da `core/version.js`: `APP_VERSION`, `APP_VERSION_SHORT`, `GUIDE_URL`
- da `ui/params.js`: `makeInfo`
- da `view/legend.js`: `LG`, `legendSync`

## `js/ui/toolbar.js` — 5.8 KB
_Istruzioni eseguite all'avvio (in origine a livello superiore dello script); app.js le richiama nell'ordine originale._

**Esporta**
- `function resetView(vp)`
- `function wire_ui_toolbar()`

**Importa**
- da `core/core.js`: `$`, `S`, `hist`
- da `data/families.js`: `FAM`
- da `engine/pool.js`: `render`
- da `lib/bigfix.js`: `DEEP_MIN_SPAN`
- da `lib/viewmath.js`: `deepLimitMsg`, `vMove`, `viewStr`
- da `state/state-io.js`: `showMsg`
- da `ui/params.js`: `buildParams`, `colRows`, `juliaFrom`, `pushHist`, `setPick`, `setStatus`
- da `view/layout.js`: `centerOnProfile`, `clearActiveProfile`, `fvSave`, `maxViewsNow`, `scheduleReflow`, `setLayout`, `setProfileMode`, `setViews`, `setZoomMode`
- da `view/overlays.js`: `scheduleFrames`, `toggleGrid`
- da `view/views.js`: `VPS`, `deepFamNow`, `fitGeo`, `fitIFS`, `fitStrange`, `recolor`
- da `core/core.js`: `RT`

## `js/view/layout.js` — 12.0 KB
_---------- viste: creazione, layout 1→2→4, chiusura, reflow, vista attiva ----------_

**Esporta**
- `const MAX_VIEWS`
- `const REFLOW_MS`
- `const HOVER_MS`
- `const MK_FAMS`
- `function maxViewsNow()`
- `function setActive(vp)`
- `function syncLayoutUI()`
- `function setLayout(n)`
- `function closeView(vp)`
- `function setViews(specs, actId)`
- `function scheduleReflow(ms)`
- `let ctxEl`
- `let ctxOpenT`
- `function showCtx(cx, cy, items)`
- `function fvSave()`
- `function setZoomMode(on, auto)`
- `function setProfileMode(on)`
- `function clearActiveProfile()`
- `function centerOnProfile(vp)`
- `function wire_view_layout()`

**Importa**
- da `core/core.js`: `$`, `S`
- da `data/families.js`: `FAM`
- da `engine/pool.js`: `render`
- da `lib/bigfix.js`: `DEEP_MIN_SPAN`
- da `lib/viewmath.js`: `deepLimitMsg`, `hpSig`, `profPt`, `ptDelta`, `ptLerp`, `viewFromPt`, `viewFromStr`
- da `state/state-io.js`: `showMsg`
- da `trip/trip-ui.js`: `SFLB`
- da `ui/params.js`: `pushHist`, `setPick`, `setStatus`
- da `view/legend.js`: `legendSync`
- da `view/overlays.js`: `scheduleFrames`
- da `view/viewport.js`: `Viewport`
- da `view/views.js`: `VPS`, `deepFamNow`, `endSel`, `fitIFS`, `fitStrange`, `refreshStatus`, `vpById`
- da `core/core.js`: `RT`

## `js/view/legend.js` — 10.9 KB
_percentile di μ secondo la CDF della vista (stessa interpolazione di colorize)_

**Esporta**
- `const LG`
- `function legendSync()`
- `function legendFeed(r, vp, isMarker)`
- `function legendRefresh()`
- `function wire_view_legend()`

**Importa**
- da `color/color.js`: `LUT`, `LUTN`, `phasePos`
- da `core/core.js`: `$`, `S`
- da `data/families.js`: `FAM`, `POLYS`
- da `engine/pool.js`: `curIter`
- da `ui/params.js`: `fmt`
- da `core/core.js`: `RT`

## `js/view/overlays.js` — 16.0 KB
_---------- cornici proiettate (1.6) ----------_

**Esporta**
- `function scheduleFrames()`
- `const GRID_COL`
- `const GRID_FONT`
- `const GRID_LAB`
- `function famAxes(f)`
- `function gridAvail()`
- `function syncGridUI()`
- `function toggleGrid()`
- `function wire_view_overlays()`

**Importa**
- da `core/core.js`: `$`, `S`
- da `data/families.js`: `FAM`
- da `lib/viewmath.js`: `ptToScreen`, `screenToWorld`, `viewDelta`, `worldToScreen`
- da `view/viewport.js`: `VCOL`
- da `view/views.js`: `VPS`, `deepFor`
- da `core/core.js`: `RT`

## `js/view/profile.js` — 14.3 KB
_---------- 1.11.0 — grafici del profilo sezionale ----------_

**Esporta**
- `const PROF`
- `function setProfPanelOpen(on)`
- `function profChartsOnChange(vp, throttled)`
- `function profChartsDraw()`
- `function wire_view_profile()`

**Importa**
- da `color/color.js`: `LUT`, `LUTN`, `hex`
- da `core/core.js`: `$`, `S`
- da `data/families.js`: `FAM`
- da `engine/pool.js`: `curIter`, `evalPlane`, `fmtG`
- da `lib/viewmath.js`: `profPt`, `ptCoord`, `ptDelta`, `ptLerp`
- da `state/state-io.js`: `copyText`, `showMsg`
- da `ui/params.js`: `fmt`, `setStatus`
- da `view/views.js`: `VPS`
- da `core/core.js`: `RT`

## `js/view/viewport-input.js` — 17.5 KB

**Esporta**
- `const inputMethods`

**Importa**
- da `core/core.js`: `S`
- da `data/families.js`: `FAM`
- da `engine/pool.js`: `curIter`, `planeText`, `render`
- da `lib/bigfix.js`: `DEEP_MIN_SPAN`, `HP_BIG`, `HP_ON_SPAN`
- da `lib/viewmath.js`: `deepLimitMsg`, `fitRect`, `hpWanted`, `panView`, `profPt`, `ptFromView`, `ptToScreen`, `screenToWorld`, `vMove`, `viewFromPt`
- da `state/state-io.js`: `showMsg`
- da `ui/params.js`: `fmt`, `juliaFrom`, `pushHist`, `setStatus`
- da `view/layout.js`: `HOVER_MS`, `MK_FAMS`, `setActive`, `setZoomMode`, `showCtx`
- da `view/legend.js`: `legendRefresh`
- da `view/profile.js`: `profChartsOnChange`
- da `view/views.js`: `deepFamNow`, `geoHudText`
- da `core/core.js`: `RT`

## `js/view/viewport.js` — 21.8 KB
_---------- Viewport ----------_

**Esporta**
- `const VCOL`
- `class Viewport { buildOverlay, buildFrames, observe, destroy, setSt, cancel, dims, begin, onResult, scheduleProgress, precWarn, draw, drawBifGuides, recolor, gpuActive, gpuHide, gpuPaint, colTag, prepDeep, deepEval, deepNote, precTxt, hudCenter, refreshColTag, onGpuLost, composite, hudIdle, updateHud, renderIFS, queueIFS, onIFS, toPx, pxToC, pxToPt, drawProfile }`

**Importa**
- da `color/color.js`: `buildCDF`, `colorize`, `newBuf`
- da `color/gpu-color.js`: `GpuColor`, `gpuColorReason`
- da `core/core.js`: `S`
- da `data/families.js`: `FAM`
- da `engine/pool.js`: `curIter`, `makeTileJobs`, `orbitFor`, `useWorkers`, `workers`
- da `lib/bigfix.js`: `hpDiff`, `hpFmt`, `hpK`
- da `lib/viewmath.js`: `profPt`, `ptFromScreen`, `ptLerp`, `ptToScreen`, `screenToWorld`, `viewHP`, `worldToScreen`
- da `trip/trip-ui.js`: `TRIPQ`, `TRIP_HOOK`
- da `ui/params.js`: `fmt`
- da `ui/toolbar.js`: `resetView`
- da `view/layout.js`: `closeView`, `scheduleReflow`, `setActive`
- da `view/overlays.js`: `famAxes`, `scheduleFrames`
- da `view/viewport-input.js`: `inputMethods`
- da `view/views.js`: `VPS`, `deepFamKey`, `deepFamNow`, `deepFor`, `geoHudText`, `ifsMaps`, `juliaCHP`, `refreshStatus`
- da `core/core.js`: `RT`

## `js/view/views.js` — 7.3 KB
_Nomi globali storici: delegano alla vista attiva (draw/updateHud/recolor a tutte le viste)_

**Esporta**
- `const VPS`
- `function vpById(id)`
- `function refreshStatus()`
- `function recolor()`
- `function endSel(commit)`
- `function ifsMaps()`
- `function fitIFS(vp)`
- `function fitStrange(vp)`
- `function fitGeo(vp)`
- `function geoHudText(vp)`
- `function famNoteSync()`
- `function deepFamNow()`
- `function deepFamKey()`
- `function juliaCHP(K)`
- `function deepFor(view, H)`

**Importa**
- da `core/core.js`: `$`, `S`
- da `data/families.js`: `FAM`, `IFSS`
- da `engine/loader.js`: `LIB`
- da `lib/bigfix.js`: `DEEP_S`, `hpParse`
- da `lib/viewmath.js`: `deepFamOf`, `hpWanted`
- da `ui/params.js`: `fmt`, `setStatus`
- da `view/legend.js`: `legendSync`
- da `core/core.js`: `RT`

## Variabili di runtime condivise (`RT`, in `core/core.js`)

| Nome | Moduli che lo usano |
|---|---|
| `RT.AV` | color/gpu-color.js, engine/pool.js, state/state-io.js, trip/trip-ui.js, ui/lab.js, ui/params.js, ui/toolbar.js, view/layout.js, view/legend.js, view/profile.js, view/views.js |
| `RT.FRAMES_ON` | ui/toolbar.js, view/overlays.js |
| `RT.LAYOUT` | ui/params.js, ui/toolbar.js, view/layout.js, view/views.js |
| `RT.jobSeq` | engine/pool.js, view/viewport.js |
| `RT.profileMode` | ui/params.js, ui/toolbar.js, view/layout.js, view/viewport-input.js, view/viewport.js |
| `RT.queue` | engine/pool.js, view/viewport.js |
| `RT.renderPending` | engine/pool.js, ui/params.js |
| `RT.spaceDown` | view/layout.js, view/viewport-input.js, view/viewport.js |
| `RT.viewNote` | state/state-io.js, ui/toolbar.js, view/layout.js, view/views.js |
| `RT.x` | core/core.js |
| `RT.zoomMode` | ui/toolbar.js, view/layout.js, view/viewport-input.js, view/viewport.js |

## Chi scrive su `S` (stato globale, `core/core.js`)

Ricerca testuale delle assegnazioni `S.chiave... =`: indicativa, utile per capire quale modulo e' il proprietario di una chiave.

| Chiave | Moduli che la scrivono |
|---|---|
| `S.P` | core/core.js, state/state-io.js, ui/toolbar.js |
| `S.alpha` | color/gpu-color.js, state/state-io.js, ui/params.js |
| `S.anim` | ui/toolbar.js |
| `S.auto` | state/state-io.js, ui/toolbar.js |
| `S.az` | state/state-io.js |
| `S.dens` | state/state-io.js |
| `S.el` | state/state-io.js |
| `S.fam` | ui/params.js, ui/toolbar.js |
| `S.glow` | state/state-io.js |
| `S.grid` | state/state-io.js, view/overlays.js |
| `S.incol` | state/state-io.js, ui/params.js |
| `S.inmode` | color/gpu-color.js, state/state-io.js, ui/params.js |
| `S.irid` | state/state-io.js |
| `S.iterBase` | core/core.js, state/state-io.js, ui/params.js |
| `S.jc` | state/state-io.js, ui/params.js, ui/toolbar.js |
| `S.levels` | color/gpu-color.js, state/state-io.js, ui/params.js |
| `S.light` | state/state-io.js |
| `S.mode` | color/gpu-color.js, state/state-io.js, ui/params.js |
| `S.nw` | core/core.js, state/state-io.js, ui/params.js, ui/toolbar.js |
| `S.off` | color/gpu-color.js, state/state-io.js, ui/toolbar.js |
| `S.pal` | state/state-io.js, ui/params.js |
| `S.pick` | ui/params.js |
| `S.qual` | state/state-io.js, ui/toolbar.js |
| `S.relief` | state/state-io.js |
| `S.shin` | state/state-io.js |
| `S.src` | color/gpu-color.js, state/state-io.js, ui/params.js |
| `S.stripeS` | color/gpu-color.js, state/state-io.js, ui/params.js |
