#!/usr/bin/env python3
# -*- coding: utf-8 -*-
# E2E viewport & interactions: zoom/pan, reset/back, marker, Julia dal marker, layout 1/2/4, frames, grid, profile & profpanel.
import argparse
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from _helper import (
    CHROME_ARGS,
    ROOT,
    Runner,
    canvas_sha,
    click_secondary,
    composite_png_bytes,
    differs,
    img_from_bytes,
    open_page,
    serve,
    shot,
    sync_playwright,
    vp_center,
    wait_done,
)


def zoom_val(page):
    txt = page.inner_text("#vgrid .vp.act [id^=hudr]")
    m = re.search(r"Zoom\s*×([0-9.,eE+-]+)", txt)
    return m.group(1) if m else txt


def center_txt(page):
    return page.inner_text("#vgrid .vp.act [id^=hudl]")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--entry", default="fractal-explorer.html")
    args = ap.parse_args()

    r = Runner("viewport_e2e")
    srv, base = serve(ROOT)
    url = f"{base}/{args.entry}?gpu=0"

    with sync_playwright() as pw:
        br = pw.chromium.launch(args=CHROME_ARGS)
        ctx, pg, errs = open_page(br, url)
        wait_done(pg, 1)

        img_init = img_from_bytes(composite_png_bytes(pg, 0))
        z0 = zoom_val(pg)
        c0 = center_txt(pg)

        # 1. Keyboard + / - zoom
        pg.keyboard.press("+")
        wait_done(pg, 1)
        z_plus = zoom_val(pg)
        img_plus = img_from_bytes(composite_png_bytes(pg, 0))
        r.check("tasto + ingrandisce la vista", z_plus != z0 and differs(img_init, img_plus), f"{z0} -> {z_plus}")

        pg.keyboard.press("-")
        wait_done(pg, 1)
        r.check("tasto - riporta lo zoom iniziale", zoom_val(pg) == z0 and not differs(img_init, img_from_bytes(composite_png_bytes(pg, 0))))

        # 2. Mouse wheel zoom + pan with right-drag
        cx, cy = vp_center(pg)
        pg.mouse.move(cx, cy)
        pg.mouse.wheel(0, -350)
        wait_done(pg, 1)
        r.check("rotella mouse ingrandisce", zoom_val(pg) != z0)

        c_before_pan = center_txt(pg)
        cx, cy = vp_center(pg)
        pg.mouse.move(cx, cy)
        pg.mouse.down(button="right")
        pg.mouse.move(cx + 80, cy + 40, steps=6)
        pg.mouse.up(button="right")
        wait_done(pg, 1)
        r.check("pan con tasto destro sposta il centro", center_txt(pg) != c_before_pan)

        # 3. #zoomarea box-zoom + direct left-drag box-zoom
        pg.click("#zoomarea")
        r.check("#zoomarea attivo (aria-pressed=true)", pg.get_attribute("#zoomarea", "aria-pressed") == "true")
        z_before_box = zoom_val(pg)
        cx, cy = vp_center(pg)
        pg.mouse.move(cx - 60, cy - 45)
        pg.mouse.down()
        pg.mouse.move(cx + 60, cy + 45, steps=5)
        r.check("rettangolo selezione visibile durante zoomarea", pg.evaluate("() => getComputedStyle(document.getElementById('selrect')).display !== 'none'"))
        pg.mouse.up()
        wait_done(pg, 1)
        r.check("zoomarea ingrandisce e disattiva modalità", zoom_val(pg) != z_before_box and pg.get_attribute("#zoomarea", "aria-pressed") == "false")

        z_before_drag = zoom_val(pg)
        cx, cy = vp_center(pg)
        pg.mouse.move(cx - 40, cy - 40)
        pg.mouse.down()
        pg.mouse.move(cx + 40, cy + 40, steps=5)
        pg.mouse.up()
        wait_done(pg, 1)
        r.check("trascinamento sinistro diretto attiva zoom a rettangolo", zoom_val(pg) != z_before_drag)

        # 4. Back (#back and key b) & Reset (#reset and key r)
        pg.click("#back")
        wait_done(pg, 1)
        r.check("#back torna allo zoom precedente", zoom_val(pg) == z_before_drag)
        pg.keyboard.press("b")
        wait_done(pg, 1)
        r.check("tasto b torna ancora indietro", zoom_val(pg) == z_before_box)

        pg.click("#reset")
        wait_done(pg, 1)
        r.check("#reset ripristina vista iniziale", zoom_val(pg) == z0 and center_txt(pg) == c0 and not differs(img_init, img_from_bytes(composite_png_bytes(pg, 0))))

        pg.keyboard.press("+")
        wait_done(pg, 1)
        pg.keyboard.press("r")
        wait_done(pg, 1)
        r.check("tasto r ripristina vista iniziale", zoom_val(pg) == z0 and center_txt(pg) == c0)

        # 5. Marker (click place / click remove / dblclick zoom)
        cx, cy = vp_center(pg)
        pg.mouse.click(cx + 30, cy - 20)
        pg.wait_for_timeout(120)
        mk_vis = pg.evaluate("() => getComputedStyle(document.querySelector('#vgrid .vp.act .vmk')).display !== 'none'")
        hudm = pg.inner_text("#vgrid .vp.act [id^=hudm]")
        r.check("clic singolo fissa il marker e aggiorna #hudm", mk_vis and "Marker" in hudm, hudm)
        pg.mouse.click(cx + 30, cy - 20)
        pg.wait_for_timeout(400)
        mk_gone = pg.evaluate("() => getComputedStyle(document.querySelector('#vgrid .vp.act .vmk')).display === 'none'")
        r.check("clic sul marker lo rimuove", mk_gone)

        pg.mouse.click(cx + 20, cy + 10, click_count=2)
        wait_done(pg, 1)
        r.check("doppio clic raddoppia lo zoom", zoom_val(pg) != z0)
        pg.click("#reset")
        wait_done(pg, 1)

        # 6. Pannello azioni secondarie (#morebtn/#morepanel) + Julia dal marker (#pick)
        r.check(
            "#morebtn chiuso di default su wide e #morepanel nascosto",
            pg.get_attribute("#morebtn", "aria-expanded") == "false" and pg.is_hidden("#morepanel"),
        )
        pg.click("#morebtn")
        r.check(
            "#morebtn apre #morepanel con #pick come primo pulsante",
            pg.get_attribute("#morebtn", "aria-expanded") == "true"
            and pg.is_visible("#morepanel")
            and pg.evaluate("() => document.querySelector('#morepanel button')?.id === 'pick'"),
        )
        pg.keyboard.press("Escape")
        r.check("Esc chiude #morepanel", pg.get_attribute("#morebtn", "aria-expanded") == "false" and pg.is_hidden("#morepanel"))

        cx, cy = vp_center(pg)
        pg.mouse.click(cx - 25, cy + 15)
        pg.wait_for_timeout(100)
        click_secondary(pg, "#pick")
        wait_done(pg, 1)
        r.check("#pick con marker attivo passa a Julia", pg.input_value("#fam") == "julia")
        pg.select_option("#fam", "mandel")
        wait_done(pg, 1)

        click_secondary(pg, "#pick")
        r.check("#pick senza marker resta acceso in attesa", pg.get_attribute("#pick", "aria-pressed") == "true")
        click_secondary(pg, "#pick")
        r.check("secondo clic su #pick annulla attesa", pg.get_attribute("#pick", "aria-pressed") == "false")
        click_secondary(pg, "#pick")
        cx, cy = vp_center(pg)
        pg.mouse.click(cx + 10, cy - 10)
        wait_done(pg, 1)
        r.check("clic sulla vista in attesa #pick apre Julia e chiude #morepanel", pg.input_value("#fam") == "julia" and pg.is_hidden("#morepanel"))
        pg.select_option("#fam", "mandel")
        wait_done(pg, 1)

        # 7. Layout 1 / 2 / 4 & Frames (#frames)
        pg.click("#lay2")
        wait_done(pg, 2)
        r.check("#lay2 crea 2 viste e mostra #frames", pg.locator("#vgrid .vp").count() == 2 and not pg.is_hidden("#frames"))
        pg.locator("#vp1 .badge").click()
        r.check("clic sul badge vista 2 la rende attiva", pg.evaluate("() => document.getElementById('vp1').classList.contains('act')"))
        pg.keyboard.press("+")
        wait_done(pg, 2)
        fr0 = canvas_sha(pg, "#vp0 .vfr")
        pg.click("#frames")
        pg.wait_for_timeout(150)
        fr1 = canvas_sha(pg, "#vp0 .vfr")
        r.check("#frames nasconde le cornici sulle viste", pg.get_attribute("#frames", "aria-pressed") == "false" and fr0 != fr1)
        pg.click("#frames")
        pg.wait_for_timeout(150)

        pg.click("#lay4")
        wait_done(pg, 4)
        r.check("#lay4 crea 4 viste", pg.locator("#vgrid .vp").count() == 4)
        pg.locator("#vp3 .vclose").click()
        wait_done(pg, 3)
        r.check("chiusura vista 4 lascia 3 viste", pg.locator("#vgrid .vp").count() == 3)
        pg.click("#lay1")
        wait_done(pg, 1)
        r.check("#lay1 torna a 1 vista attiva e nasconde #frames", pg.locator("#vgrid .vp").count() == 1 and pg.is_hidden("#frames"))

        # 8. Grid (#grid and key g) + linee di riferimento e ridisegno pan/zoom
        grid_sample_js = (
            "() => {"
            "  const c = document.querySelector('#vgrid .vp.act .vfr');"
            "  if (!c || !c.width || !c.height) return {gray: 0, clear: 0};"
            "  const ctx = c.getContext('2d');"
            "  const x0 = Math.round(c.width * 0.08), y0 = Math.round(c.height * 0.12);"
            "  const w = Math.max(1, Math.round(c.width * 0.36)), h = Math.max(1, Math.round(c.height * 0.28));"
            "  const d = ctx.getImageData(x0, y0, w, h).data;"
            "  let gray = 0, clear = 0;"
            "  for (let i = 0; i < d.length; i += 4) {"
            "    const a = d[i + 3];"
            "    if (a === 0) clear++;"
            "    else if (a > 0 && a < 170 && d[i] >= 150 && Math.abs(d[i] - d[i + 1]) <= 6 && Math.abs(d[i] - d[i + 2]) <= 6) gray++;"
            "  }"
            "  return {gray, clear};"
            "}"
        )
        vfr_before = canvas_sha(pg, "#vgrid .vp.act .vfr")
        samp_off = pg.evaluate(grid_sample_js)
        pg.click("#grid")
        pg.wait_for_timeout(150)
        vfr_grid = canvas_sha(pg, "#vgrid .vp.act .vfr")
        samp_on = pg.evaluate(grid_sample_js)
        r.check(
            "#grid disegna assi, tacche e linee di riferimento discrete su overlay",
            pg.get_attribute("#grid", "aria-pressed") == "true"
            and vfr_before != vfr_grid
            and samp_off["gray"] == 0
            and samp_on["gray"] > 20
            and samp_on["clear"] > 0,
            f"off={samp_off}, on={samp_on}",
        )
        cx, cy = vp_center(pg)
        pg.mouse.move(cx, cy)
        pg.mouse.down(button="right")
        pg.mouse.move(cx + 55, cy + 35, steps=5)
        pg.mouse.up(button="right")
        wait_done(pg, 1)
        vfr_pan = canvas_sha(pg, "#vgrid .vp.act .vfr")
        pg.keyboard.press("+")
        wait_done(pg, 1)
        vfr_zoom = canvas_sha(pg, "#vgrid .vp.act .vfr")
        r.check(
            "griglia dinamica si ridisegna automaticamente su pan e zoom",
            vfr_pan != vfr_grid and vfr_zoom != vfr_pan,
        )
        pg.click("#reset")
        wait_done(pg, 1)
        pg.keyboard.press("g")
        pg.wait_for_timeout(150)
        vfr_after = canvas_sha(pg, "#vgrid .vp.act .vfr")
        ap_after = pg.get_attribute("#grid", "aria-pressed")
        r.check("tasto g disattiva la griglia", ap_after == "false" and vfr_before == vfr_after, f"aria={ap_after}, eq={vfr_before == vfr_after}")

        # 9. Profile & profpanel
        click_secondary(pg, "#profile")
        r.check("#profile attiva modalità profilo", pg.get_attribute("#profile", "aria-pressed") == "true")
        cx, cy = vp_center(pg)
        pg.mouse.move(cx - 110, cy - 10)
        pg.mouse.down()
        pg.mouse.move(cx + 90, cy + 25, steps=6)
        pg.mouse.up()
        pg.wait_for_function("() => document.getElementById('profpanel').classList.contains('open') && /campioni/.test(document.getElementById('pmeta').textContent)", timeout=10000)
        r.check("tracciamento profilo apre #profpanel e calcola campioni", "campioni" in pg.inner_text("#pmeta"))

        pcv0_mu = shot(pg.locator("#pcv0"))
        pg.select_option("#profqty", "pot")
        pg.wait_for_timeout(120)
        r.check("#profqty=pot aggiorna etichetta e ridisegna #pcv0", "potenziale" in pg.inner_text("#plab0") and differs(pcv0_mu, shot(pg.locator("#pcv0"))))
        pg.select_option("#profqty", "logmod")
        pg.wait_for_timeout(100)
        r.check("#profqty=logmod aggiorna etichetta", "log" in pg.inner_text("#plab0"))
        pg.select_option("#profqty", "de")
        pg.wait_for_timeout(100)
        r.check("#profqty=de aggiorna etichetta", "distanza" in pg.inner_text("#plab0"))
        pg.select_option("#profqty", "mu")
        pg.wait_for_timeout(100)

        pg.click("#profcsv")
        pg.wait_for_timeout(150)
        csv_txt = pg.evaluate("() => navigator.clipboard.readText()")
        r.check("#profcsv copia CSV valido", csv_txt.startswith("t,Re,Im,mu,arg,kind,n,mod,de") and len(csv_txt.splitlines()) > 10)

        z_before_prof = zoom_val(pg)
        click_secondary(pg, "#profcenter")
        wait_done(pg, 1)
        r.check("#profcenter inquadra il segmento", zoom_val(pg) != z_before_prof)

        pg.keyboard.press("Escape")
        r.check("Esc disattiva modalità profilo lasciando il segmento", pg.get_attribute("#profile", "aria-pressed") == "false" and pg.evaluate("() => document.getElementById('profpanel').classList.contains('open')"))

        pg.click("#profpanelclose")
        r.check("#profpanelclose chiude i grafici", not pg.evaluate("() => document.getElementById('profpanel').classList.contains('open')"))
        click_secondary(pg, "#profgraf")
        pg.wait_for_timeout(150)
        r.check("#profgraf riapre i grafici", pg.evaluate("() => document.getElementById('profpanel').classList.contains('open')"))

        click_secondary(pg, "#profclear")
        pg.wait_for_timeout(150)
        r.check("#profclear rimuove il segmento e chiude #profpanel", not pg.evaluate("() => document.getElementById('profpanel').classList.contains('open')"))

        pg.keyboard.press("o")
        r.check("tasto o attiva modalità profilo", pg.get_attribute("#profile", "aria-pressed") == "true")
        pg.keyboard.press("o")
        r.check("tasto o disattiva modalità profilo", pg.get_attribute("#profile", "aria-pressed") == "false")

        all_errs = errs
        ctx.close()
        br.close()
    srv.shutdown()
    sys.exit(r.finish(all_errs))


if __name__ == "__main__":
    main()