#!/usr/bin/env python3
# -*- coding: utf-8 -*-
# E2E Viaggi (trip, Safe Frame, letterbox, fork, preview, playback) + CPU (?gpu=0) / WebGL2 (?gpu=1) parity.
import argparse
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from _helper import (
    CHROME_ARGS,
    ROOT,
    Runner,
    canvas_sha,
    click_secondary,
    close_more,
    composite_png_bytes,
    img_from_bytes,
    open_page,
    serve,
    sync_playwright,
    vp_center,
    wait_done,
)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--entry", default="fractal-explorer.html")
    args = ap.parse_args()

    r = Runner("trip_gpu_e2e")
    srv, base = serve(ROOT)
    app_url = f"{base}/{args.entry}"

    with sync_playwright() as pw:
        br = pw.chromium.launch(args=CHROME_ARGS)
        all_errors = []

        # 1. Viaggi: regia, Safe Frame, tappe, undo/redo, fork, preview, playback, letterbox, ?t=
        ctx, pg, errs = open_page(br, f"{app_url}?gpu=0", viewport=(1280, 800))
        wait_done(pg, 1)
        click_secondary(pg, "#sharestate")
        close_more(pg)
        pg.click("#tabviaggio")
        pg.wait_for_timeout(150)

        r.check("Safe Frame attivo su scheda Viaggio", pg.evaluate("() => !!(window.TRIPAPI && window.TRIPAPI.safe && document.getElementById('rgsf').classList.contains('on'))"))
        vfr_sf = canvas_sha(pg, "#vp0 .vfr")
        pg.click("#rgsf")
        pg.wait_for_timeout(120)
        r.check("#rgsf disattiva il mirino Safe Frame", not pg.evaluate("() => document.getElementById('rgsf').classList.contains('on')") and vfr_sf != canvas_sha(pg, "#vp0 .vfr"))
        pg.click("#rgsf")
        pg.wait_for_timeout(120)

        pg.select_option("#rgaspect", "9:16")
        pg.select_option("#rgfps", "24")
        pg.select_option("#rgres", "720p")
        dims_txt = pg.inner_text("#rgdims")
        r.check("regia aggiorna #rgdims (9:16, 720, 24 fps)", "9:16" in dims_txt and "720" in dims_txt and "24 fps" in dims_txt, dims_txt)

        pg.select_option("#rgaspect", "custom")
        r.check("aspect custom mostra #rgcustom", not pg.is_hidden("#rgcustom"))
        pg.click("#rglock")
        pg.wait_for_timeout(100)
        pg.select_option("#rgaspect", "9:16")

        pg.click("#traddtappa")
        pg.wait_for_timeout(150)
        r.check("aggiunta tappa 1", pg.locator("#trlist .trrow").count() == 1 and "1 tappa" in pg.inner_text("#trinfo"))

        cx, cy = vp_center(pg, 0)
        pg.mouse.move(cx, cy)
        pg.mouse.wheel(0, -600)
        wait_done(pg, 1)
        pg.click("#traddtappa")
        pg.wait_for_timeout(150)
        r.check("aggiunta tappa 2 abilita play", pg.locator("#trlist .trrow").count() == 2 and not pg.is_disabled("#trplay"))

        pg.click("#trpreview")
        pg.wait_for_timeout(120)
        pv = pg.evaluate("() => window.TRIPAPI.preview()")
        r.check("#trpreview mostra percorso e tappe", pv is not None and len(pv.get("legs", [])) == 1 and len(pv.get("marks", [])) == 2)

        pg.locator('#trlist .trrow[data-i="1"] [data-act="dup"]').click()
        pg.wait_for_timeout(120)
        r.check("duplica tappa -> 3 tappe", pg.locator("#trlist .trrow").count() == 3)
        pg.click("#trundo")
        pg.wait_for_timeout(120)
        r.check("#trundo ripristina 2 tappe", pg.locator("#trlist .trrow").count() == 2)
        pg.click("#trredo")
        pg.wait_for_timeout(120)
        r.check("#trredo ripristina 3 tappe", pg.locator("#trlist .trrow").count() == 3)
        pg.locator('#trlist .trrow[data-i="2"] [data-act="del"]').click()
        wait_done(pg, 1)
        r.check("elimina tappa -> 2 tappe", pg.locator("#trlist .trrow").count() == 2)

        sf_before = pg.evaluate("() => window.TRIPAPI.sfInfo()")
        pg.click("#rgfork")
        r.check("#rgfork apre dialog #rgdlg", not pg.is_hidden("#rgdlg"))
        pg.select_option("#fkaspect", "16:9")
        pg.click("#fkok")
        wait_done(pg, 1)
        t_json_after = json.loads(pg.input_value("#trtxt"))
        sf_after = pg.evaluate("() => window.TRIPAPI.sfInfo()")
        r.check(
            "fork aspect ratio adatta a 16:9 (contieni)",
            t_json_after["videoConfig"]["aspect"] == "16:9"
            and sf_after["aspect"] == "16:9"
            and sf_after["world"]["w"] >= sf_before["world"]["w"] - 1e-9
            and sf_after["world"]["h"] >= sf_before["world"]["h"] - 1e-9
            and sf_after["world"] != sf_before["world"],
            f"before={sf_before['world']}, after={sf_after['world']}",
        )
        pg.click("#trundo")
        wait_done(pg, 1)
        r.check("undo dopo fork ripristina 9:16", json.loads(pg.input_value("#trtxt"))["videoConfig"]["aspect"] == "9:16")

        pg.click("#trplay")
        pg.wait_for_timeout(450)
        lb_on = pg.evaluate(
            "() => {"
            "  const vp = document.getElementById('vp0');"
            "  return vp.classList.contains('sfl') && !!vp.style.getPropertyValue('--sfw') && !!vp.style.getPropertyValue('--sfh');"
            "}"
        )
        r.check("riproduzione attiva letterbox .vp.sfl e --sfw/--sfh", lb_on)
        pg.click("#trstop")
        wait_done(pg, 1)
        lb_off = pg.evaluate("() => !document.getElementById('vp0').classList.contains('sfl')")
        r.check("#trstop rimuove letterbox e ripristina vista", lb_off and pg.inner_text("#trtime").startswith("0,0"))

        pg.click("#trcopylink")
        pg.wait_for_timeout(200)
        t_link = pg.evaluate("() => navigator.clipboard.readText()")
        r.check("#trcopylink genera link ?t=", "?t=" in t_link, t_link[:80])
        all_errors.extend(errs)
        ctx.close()

        ctx_t, pg_t, errs_t = open_page(br, t_link + "&gpu=0")
        pg_t.wait_for_function("() => document.getElementById('pnviaggio').style.display !== 'none'", timeout=10000)
        wait_done(pg_t, 1)
        r.check("apertura ?t= generato da #trcopylink carica viaggio e renderizza", pg_t.locator("#trlist .trrow").count() == 2)
        all_errors.extend(errs_t)
        ctx_t.close()

        # 2. Engine CPU (?gpu=0) vs WebGL2 (?gpu=1) & gpuParityTest()
        ctx_cpu, pg_cpu, errs_cpu = open_page(br, f"{app_url}?gpu=0")
        wait_done(pg_cpu, 1)
        r.check("?gpu=0 usa percorso CPU e nessuna .vgl",
                "Colore: CPU" in pg_cpu.inner_text("#hudr") and pg_cpu.locator("#vp0 canvas.vgl").count() == 0)
        im_cpu = img_from_bytes(composite_png_bytes(pg_cpu, 0))
        all_errors.extend(errs_cpu)
        ctx_cpu.close()

        ctx_gpu, pg_gpu, errs_gpu = open_page(br, f"{app_url}?gpu=1")
        wait_done(pg_gpu, 1)
        hudr_gpu = pg_gpu.inner_text("#hudr")
        r.check("?gpu=1 attiva backend WebGL2 (Colore: GPU)", "Colore: GPU" in hudr_gpu and pg_gpu.locator("#vp0 canvas.vgl").count() == 1, hudr_gpu)
        im_gpu = img_from_bytes(composite_png_bytes(pg_gpu, 0))
        r.check("?gpu=0 vs ?gpu=1 stesse dimensioni canvas", im_cpu.size == im_gpu.size)

        parity_m = pg_gpu.evaluate("() => window.gpuParityTest()")
        r.check(
            "gpuParityTest() su Mandelbrot okPratico=True",
            bool(parity_m and parity_m.get("okPratico")),
            f"righe={len(parity_m.get('righe', []))}, ok={parity_m.get('ok')}, okPratico={parity_m.get('okPratico')}",
        )

        pg_gpu.select_option("#fam", "newton")
        wait_done(pg_gpu, 1)
        parity_n = pg_gpu.evaluate("() => window.gpuParityTest()")
        r.check(
            "gpuParityTest() su Newton okPratico=True",
            bool(parity_n and parity_n.get("okPratico")),
            f"righe={len(parity_n.get('righe', []))}, ok={parity_n.get('ok')}, okPratico={parity_n.get('okPratico')}",
        )

        for dfam in ("ifs", "strange", "bif", "geo"):
            pg_gpu.select_option("#fam", dfam)
            wait_done(pg_gpu, 1)
            r.check(f"famiglia a densità {dfam} su ?gpu=1 usa CPU senza errori", "Colore: CPU" in pg_gpu.inner_text("#hudr"))

        all_errs = all_errors + errs_gpu
        ctx_gpu.close()
        br.close()
    srv.shutdown()
    sys.exit(r.finish(all_errs))


if __name__ == "__main__":
    main()