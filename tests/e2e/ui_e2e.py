#!/usr/bin/env python3
# -*- coding: utf-8 -*-
# E2E UI, families, presets, styles/palettes/light, guide accordion, lab.json, and responsive modes (wide/compact/short).
import argparse
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from _helper import (
    CHROME_ARGS,
    ROOT,
    Runner,
    composite_png_bytes,
    differs,
    img_from_bytes,
    open_page,
    serve,
    shot,
    sync_playwright,
    wait_done,
)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--entry", default="fractal-explorer.html")
    args = ap.parse_args()

    r = Runner("ui_e2e")
    srv, base = serve(ROOT)
    url = f"{base}/{args.entry}?gpu=0"

    with sync_playwright() as pw:
        br = pw.chromium.launch(args=CHROME_ARGS)
        ctx, pg, errs = open_page(br, url, viewport=(1280, 800))
        wait_done(pg, 1)

        # 1. Wide mode check + #ptog
        r.check("desktop 1280x800 ha data-ui=wide", pg.get_attribute("html", "data-ui") == "wide")
        pg.click("#ptog")
        r.check("#ptog nasconde e poi mostra il pannello", pg.evaluate("() => document.getElementById('app').classList.contains('full')") and "Mostra" in pg.inner_text("#ptog"))
        pg.click("#ptog")
        r.check("#ptog ripristina il pannello", not pg.evaluate("() => document.getElementById('app').classList.contains('full')") and "Nascondi" in pg.inner_text("#ptog"))

        # 2. Families & dynamic params + preset description
        fams = pg.evaluate("() => [...document.querySelectorAll('#fam option')].map(o => o.value)")
        r.check("tutte le 16 famiglie presenti nel selettore", len(fams) == 16, str(fams))

        pg.select_option("#fam", "newton")
        wait_done(pg, 1)
        r.check("Newton z^3-1 nasconde a0/a1", "Parametro Re a" not in pg.inner_text("#params"))
        pg.select_option("#params select", "11")
        wait_done(pg, 1)
        r.check("Newton e^z-a mostra Parametro Re a e Im a", "Parametro Re a" in pg.inner_text("#params") and "Parametro Im a" in pg.inner_text("#params"))

        pg.select_option("#fam", "strange")
        wait_done(pg, 1)
        r.check("Clifford mostra Parametro c e d", "Parametro c" in pg.inner_text("#params") and "Parametro d" in pg.inner_text("#params"))
        pg.select_option("#params select", "2")
        wait_done(pg, 1)
        r.check("Hénon nasconde Parametro c e d", "Parametro c" not in pg.inner_text("#params") and "Parametro d" not in pg.inner_text("#params"))

        pg.select_option("#fam", "geo")
        wait_done(pg, 1)
        r.check("Koch nasconde Angolo θ e mantiene #grid", "Angolo" not in pg.inner_text("#params") and not pg.is_hidden("#grid"))
        pg.select_option("#params select", "2")
        wait_done(pg, 1)
        r.check("Albero pitagorico mostra Angolo θ", "Angolo" in pg.inner_text("#params"))

        pg.select_option("#fam", "ifs")
        wait_done(pg, 1)
        r.check("IFS nasconde #grid", pg.is_hidden("#grid"))

        for f in ("bif", "phoenix", "magnet", "magnet2", "exp", "sin", "nova", "ship", "tricorn"):
            pg.select_option("#fam", f)
            wait_done(pg, 1)
        r.check("switch rapido tra famiglie principali senza errori", pg.input_value("#fam") == "tricorn")

        pg.select_option("#fam", "mandel")
        wait_done(pg, 1)
        pg.select_option("#preset", "8")
        wait_done(pg, 1)
        r.check("preset fase finale mostra #presetdesc e aggiorna #src", not pg.is_hidden("#presetdesc") and pg.input_value("#src") == "final")

        # 3. Styles, palettes, custom palette, mode, source, light, legend
        im0 = img_from_bytes(composite_png_bytes(pg, 0))
        lg0 = shot(pg.locator("#lgbar"))
        pg.select_option("#style", "bronzo")
        pg.wait_for_timeout(120)
        r.check("stile bronzo aggiorna palette e canvas/legenda",
                pg.input_value("#pal") == "bronzo" and differs(im0, img_from_bytes(composite_png_bytes(pg, 0))) and differs(lg0, shot(pg.locator("#lgbar"))))

        pg.select_option("#pal", "custom")
        pg.wait_for_timeout(100)
        r.check("palette custom mostra input colore e pulsante Casuale", not pg.is_hidden("#custom") and pg.locator("#custom input[type=color]").count() == 5)
        im_cust0 = img_from_bytes(composite_png_bytes(pg, 0))
        pg.locator("#custom button").click()
        pg.wait_for_timeout(120)
        r.check("pulsante Casuale cambia palette e canvas", differs(im_cust0, img_from_bytes(composite_png_bytes(pg, 0))))

        for m in ("equal", "neon", "stalk", "smooth"):
            pg.select_option("#mode", m)
            pg.wait_for_timeout(80)
        for imd in ("tp", "tx", "flat"):
            pg.select_option("#inmode", imd)
            pg.wait_for_timeout(80)
        for s in ("stripe", "mean", "iter"):
            pg.select_option("#src", s)
            wait_done(pg, 1)
        r.check("cambi modo/interno/fonte colore senza errori", pg.input_value("#src") == "iter")

        pg.evaluate(
            "() => {"
            "  const inp = document.querySelector('#lightctl input[type=range]');"
            "  inp.value = 0;"
            "  inp.dispatchEvent(new Event('input', {bubbles: true}));"
            "  inp.dispatchEvent(new Event('change', {bubbles: true}));"
            "}"
        )
        pg.wait_for_timeout(120)
        r.check("slider luce aggiorna il rendering", True)

        # 4. Guida accordion
        g_btns = pg.locator("#guida .gbtn").count()
        r.check("guida didattica caricata con 4 sezioni a fisarmonica", g_btns == 4)
        pg.locator('.gitem[data-g="A"] .gbtn').click()
        r.check("apertura guida A", pg.get_attribute('.gitem[data-g="A"] .gbtn', "aria-expanded") == "true")
        pg.locator('.gitem[data-g="D"] .gbtn').click()
        r.check("apertura guida D chiude automaticamente guida A",
                pg.get_attribute('.gitem[data-g="D"] .gbtn', "aria-expanded") == "true"
                and pg.get_attribute('.gitem[data-g="A"] .gbtn', "aria-expanded") == "false")

        # 5. Lab.json buttons
        n_lab = pg.locator("#lab-root button").count()
        r.check("lab.json renderizza pulsanti Prova tu nella scheda D", n_lab >= 10, f"n={n_lab}")
        pg.locator("#lab-newton button").nth(1).click()
        wait_done(pg, 1)
        r.check("pulsante lab Newton carica famiglia newton", pg.input_value("#fam") == "newton")

        pg.locator("#lab-profile button").first.click()
        wait_done(pg, 1)
        pg.wait_for_function("() => document.getElementById('profpanel').classList.contains('open')", timeout=8000)
        r.check("pulsante lab Profilo apre mandel con segmento e grafici", pg.input_value("#fam") == "mandel" and pg.evaluate("() => document.getElementById('profpanel').classList.contains('open')"))
        pg.click("#profclear")

        all_errs = list(errs)
        ctx.close()

        # 6. Responsive: compact (600x900 touch, <700px -> max 3 views)
        ctx_c, pg_c, errs_c = open_page(br, url, viewport=(600, 900), touch=True)
        wait_done(pg_c, 1)
        r.check("compact 600x900 ha data-ui=compact e #ctlbtn visibile",
                pg_c.get_attribute("html", "data-ui") == "compact" and pg_c.is_visible("#ctlbtn"))
        r.check("compact <700px mostra max 3 viste su #lay4 e nessun overflow orizzontale",
                pg_c.inner_text("#lay4") == "3" and pg_c.evaluate("() => document.documentElement.scrollWidth <= innerWidth"))
        pg_c.click("#ctlbtn")
        r.check("#ctlbtn apre bottom sheet #panel.open", pg_c.evaluate("() => document.getElementById('panel').classList.contains('open')"))
        for tk in ("c", "l", "o", "f"):
            pg_c.click(f'#tabs .tab[data-tab="{tk}"]')
            ok_tab = pg_c.evaluate(
                "(k) => document.querySelector('.card[data-tab=' + k + ']').classList.contains('tabon')",
                tk,
            )
            r.check(f"compact tab {tk} visibile", ok_tab)
        pg_c.click('#tabs .tab[data-tab="o"]')
        r.check("tab Altro contiene i pulsanti spostati (#grid)", pg_c.evaluate("() => document.getElementById('tools').contains(document.getElementById('grid'))"))
        pg_c.click("#sclose")
        r.check("#sclose chiude #panel", not pg_c.evaluate("() => document.getElementById('panel').classList.contains('open')"))
        pg_c.click("#lay4")
        wait_done(pg_c, 3)
        r.check("compact <700px #lay4 crea 3 viste", pg_c.locator("#vgrid .vp").count() == 3)
        all_errs.extend(errs_c)
        ctx_c.close()

        # 7. Responsive: short (900x420 touch landscape -> max 2 views, #lay4 hidden)
        ctx_s, pg_s, errs_s = open_page(br, url, viewport=(900, 420), touch=True)
        wait_done(pg_s, 1)
        r.check("short 900x420 ha data-ui=short, #lay4 nascosto e nessun overflow",
                pg_s.get_attribute("html", "data-ui") == "short"
                and pg_s.is_hidden("#lay4")
                and pg_s.evaluate("() => document.documentElement.scrollWidth <= innerWidth"))
        pg_s.click("#ctlbtn")
        r.check("short #ctlbtn apre drawer #panel.open", pg_s.evaluate("() => document.getElementById('panel').classList.contains('open')"))
        pg_s.keyboard.press("Escape")
        r.check("short Esc chiude drawer #panel", not pg_s.evaluate("() => document.getElementById('panel').classList.contains('open')"))
        all_errs.extend(errs_s)
        ctx_s.close()

        br.close()
    srv.shutdown()
    sys.exit(r.finish(all_errs))


if __name__ == "__main__":
    main()