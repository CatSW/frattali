#!/usr/bin/env python3
# -*- coding: utf-8 -*-
# E2E persistence & links: ?s=, ?t=, #v= absence, JSON export/import, Newton overrides, baseline parity.
import argparse
import hashlib
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from _helper import (
    CHROME_ARGS,
    ROOT,
    Runner,
    b64u,
    click_secondary,
    close_more,
    composite_png_bytes,
    fp_match,
    open_page,
    serve,
    sync_playwright,
    unb64u,
    wait_done,
)


def open_share(page):
    if not page.evaluate("() => document.getElementById('sharepanel').style.display !== 'none'"):
        click_secondary(page, "#sharestate")
        close_more(page)
        page.wait_for_function("() => document.getElementById('sharepanel').style.display !== 'none'", timeout=3000)


def get_exported_state(page):
    open_share(page)
    page.click("#tabstato")
    page.click("#copyjson")
    page.wait_for_timeout(120)
    return json.loads(page.evaluate("() => document.getElementById('sharetxt').value"))


def apply_state_json(page, state_obj, nv=1):
    open_share(page)
    page.click("#tabstato")
    page.fill("#sharetxt", json.dumps(state_obj))
    page.click("#applyjson")
    return wait_done(page, nv=nv)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--entry", default="fractal-explorer.html")
    ap.add_argument("--baseline", default="monolitic-baseline/fractal-explorer.html")
    args = ap.parse_args()

    r = Runner("persist_e2e")
    srv, base = serve(ROOT)
    app_url = f"{base}/{args.entry}"
    base_url = f"{base}/{args.baseline}"

    with sync_playwright() as pw:
        br = pw.chromium.launch(args=CHROME_ARGS)
        all_errors = []

        # 1. Default load + #share link + ?s= roundtrip
        ctx, pg, errs = open_page(br, f"{app_url}?gpu=0")
        wait_done(pg, 1)
        st0 = get_exported_state(pg)
        r.check("stato iniziale v=1, fam=mandel, layout=1", st0.get("v") == 1 and st0.get("fam") == "mandel" and st0.get("layout") == "1")
        pg.click("#share")
        pg.wait_for_timeout(150)
        clip_link = pg.evaluate("() => navigator.clipboard.readText()")
        r.check("pulsante #share genera link ?s= (e non #v=)", "?s=" in clip_link and "#v=" not in clip_link, clip_link[:80])
        tok = clip_link.split("?s=")[1].split("&")[0]
        r.check("payload ?s= decodificato coincide con getState()", json.loads(unb64u(tok)) == st0)
        all_errors.extend(errs)
        ctx.close()

        # 2. JSON import/export roundtrip con multivista, fase, griglia, profilo
        rich_state = {
            "v": 1,
            "fam": "mandel",
            "layout": "2",
            "active": 1,
            "views": [
                {"id": 0, "cx": "-0.6", "cy": "0", "span": 2.7, "rot": 0},
                {"id": 1, "cx": "-0.7453", "cy": "0.1127", "span": 0.012, "rot": 0},
            ],
            "P": {"d": 2, "cr": -0.7269, "ci": 0.1889, "qr": -0.5, "qi": 0, "ar": 1, "ai": 0, "n": 3, "poly": 0, "ifs": 0, "v": 0, "jul": 0, "a0": 1, "a1": 0, "var": 0, "a": -1.4, "b": 1.6, "c": 1},
            "iterBase": 300,
            "auto": True,
            "qual": "normale",
            "pal": "scarabeo",
            "mode": "neon",
            "inmode": "tp",
            "incol": "#000000",
            "dens": 1.4,
            "off": 0.1,
            "glow": 1.2,
            "light": 0.7,
            "az": 135,
            "el": 45,
            "relief": 12,
            "shin": 80,
            "irid": 0.35,
            "grid": True,
            "src": "stripe",
            "alpha": 0.6,
            "stripeS": 7,
            "profile": {"view": 0, "a": ["-1.1", "-0.3"], "b": ["0.2", "0.4"]},
        }
        ctx, pg, errs = open_page(br, f"{app_url}?gpu=0")
        wait_done(pg, 1)
        apply_state_json(pg, rich_state, nv=2)
        h_apply = [hashlib.sha256(composite_png_bytes(pg, i)).hexdigest() for i in range(2)]
        st1 = get_exported_state(pg)
        r.check("roundtrip JSON preserva layout=2, active=1, grid, src=stripe, alpha, stripeS, profile",
                st1.get("layout") == "2" and st1.get("active") == 1 and st1.get("grid") is True
                and st1.get("src") == "stripe" and st1.get("alpha") == 0.6 and st1.get("stripeS") == 7
                and isinstance(st1.get("profile"), dict) and st1["profile"].get("view") == 0)
        s_url_app = f"{app_url}?gpu=0&s={b64u(rich_state)}"
        s_url_base = f"{base_url}?gpu=0&s={b64u(rich_state)}"
        ctx.close()

        ctx_a, pg_a, errs_a = open_page(br, s_url_app)
        wait_done(pg_a, 2)
        exp_a = get_exported_state(pg_a)
        png_a = [composite_png_bytes(pg_a, i) for i in range(2)]
        h_a = [hashlib.sha256(p).hexdigest() for p in png_a]
        ctx_b, pg_b, errs_b = open_page(br, s_url_base)
        wait_done(pg_b, 2)
        exp_b = get_exported_state(pg_b)
        png_b = [composite_png_bytes(pg_b, i) for i in range(2)]
        fp_ok = [fp_match(pa, pb) for pa, pb in zip(png_a, png_b)]
        r.check(
            "?s= stato ricco: export uguale alla baseline, canvas identico a applyState e impronta coerente",
            exp_a == exp_b and h_a == h_apply and all(ok for ok, _ in fp_ok),
            f"h_app={h_a == h_apply}, fp={[d for _, d in fp_ok]}",
        )
        all_errors.extend(errs_a + errs_b)
        ctx_a.close()
        ctx_b.close()

        # 3. Invalid JSON / unsupported version / invalid ?s=
        ctx, pg, errs = open_page(br, f"{app_url}?gpu=0")
        wait_done(pg, 1)
        open_share(pg)
        pg.fill("#sharetxt", "{non-valido")
        pg.click("#applyjson")
        r.check("JSON invalido in #applyjson mostra messaggio errore", "JSON non valido" in pg.inner_text("#headmsg"))
        pg.fill("#sharetxt", json.dumps({"v": 2, "fam": "mandel"}))
        pg.click("#applyjson")
        r.check("versione v=2 rifiutata", "Versione stato non supportata" in pg.inner_text("#headmsg"))
        pg.fill("#sharetxt", json.dumps({"v": 1, "fam": "inesistente"}))
        pg.click("#applyjson")
        r.check("famiglia sconosciuta rifiutata", "Famiglia sconosciuta" in pg.inner_text("#headmsg"))
        all_errors.extend(errs)
        ctx.close()

        for bad_s, label in (("@@@", "b64-rotto"), ("e30", "v-mancante")):
            ctx, pg, errs = open_page(br, f"{app_url}?gpu=0&s={bad_s}")
            wait_done(pg, 1)
            msg = pg.inner_text("#status") + " " + pg.inner_text("#headmsg")
            st_fb = get_exported_state(pg)
            r.check(f"?s={label} ripiega sul preset iniziale senza crash", st_fb.get("fam") == "mandel" and len(msg) > 0, msg[:80])
            all_errors.extend(errs)
            ctx.close()

        # 4. #v= ignored in frattali (uses ?s= / ?t=, NOT #v=)
        newton_state = {"v": 1, "fam": "newton", "layout": "1", "active": 0, "views": [{"id": 0, "cx": "0", "cy": "0", "span": 3, "rot": 0}]}
        ctx, pg, errs = open_page(br, f"{app_url}?gpu=0#v={b64u(newton_state)}")
        wait_done(pg, 1)
        st_hash = get_exported_state(pg)
        r.check("URL #v= ignorato in frattali (carica preset iniziale mandel, nessun uso di #v=)", st_hash.get("fam") == "mandel")
        all_errors.extend(errs)
        ctx.close()

        # 5. Newton overrides (fn, a, thresholds, colors, clamping, preservation on poly change, reset on preset)
        nw_state = {
            "v": 1,
            "fam": "newton",
            "layout": "1",
            "active": 0,
            "views": [{"id": 0, "cx": "0", "cy": "0", "span": 8, "rot": 0}],
            "newton": {
                "fn": "e^z-a",
                "a": [0.75, -0.25],
                "divergenceRadius": 1e15,
                "convergenceTolerance": 1e-4,
                "minDerivativeThreshold": 1e-10,
                "divergenceColor": "#FF0000",
                "singularityColor": "#00FF00",
            },
        }
        ctx_a, pg_a, errs_a = open_page(br, f"{app_url}?gpu=0&s={b64u(nw_state)}")
        wait_done(pg_a, 1)
        st_nw = get_exported_state(pg_a)
        png_nw_a = composite_png_bytes(pg_a, 0)
        nb = st_nw.get("newton", {})
        r.check(
            "override Newton applicati, clampati e esportati",
            st_nw.get("fam") == "newton"
            and st_nw["P"]["poly"] == 11
            and st_nw["P"]["a0"] == 0.75
            and st_nw["P"]["a1"] == -0.25
            and nb.get("divergenceRadius") == 1e12
            and nb.get("convergenceTolerance") == 1e-4
            and nb.get("minDerivativeThreshold") == 1e-10
            and nb.get("divergenceColor") == "#ff0000"
            and nb.get("singularityColor") == "#00ff00",
            str(nb),
        )
        pg_a.select_option("#params select", "0")
        wait_done(pg_a, 1)
        st_nw2 = get_exported_state(pg_a)
        r.check("cambio funzione Newton dal menu mantiene gli override", st_nw2.get("P", {}).get("poly") == 0 and st_nw2.get("newton") == nb)
        pg_a.select_option("#preset", "1")
        wait_done(pg_a, 1)
        st_nw3 = get_exported_state(pg_a)
        r.check("cambio preset Newton azzera gli override", "newton" not in st_nw3)

        ctx_b, pg_b, errs_b = open_page(br, f"{base_url}?gpu=0&s={b64u(nw_state)}")
        wait_done(pg_b, 1)
        nw_fp_ok, nw_fp_det = fp_match(png_nw_a, composite_png_bytes(pg_b, 0))
        r.check(
            "override Newton coerente con la baseline (stato e impronta canvas)",
            get_exported_state(pg_b) == st_nw and nw_fp_ok,
            nw_fp_det,
        )
        all_errors.extend(errs_a + errs_b)
        ctx_a.close()
        ctx_b.close()

        # 6. Deep zoom Julia with chp
        julia_chp = {
            "v": 1,
            "fam": "julia",
            "layout": "1",
            "active": 0,
            "views": [{"id": 0, "cx": "0", "cy": "0", "span": 3, "rot": 0}],
            "P": {"d": 2, "cr": -0.7269, "ci": 0.1889},
            "chp": ["-0.72690000000000001234", "0.18890000000000005678"],
        }
        ctx, pg, errs = open_page(br, f"{app_url}?gpu=0&s={b64u(julia_chp)}")
        wait_done(pg, 1)
        st_j = get_exported_state(pg)
        r.check("Julia chp preservato in getState()", st_j.get("chp") == julia_chp["chp"], str(st_j.get("chp")))
        all_errors.extend(errs)
        ctx.close()

        # 7. ?t= link loading (valid j. trip and invalid ?t=)
        trip_obj = {
            "v": 1,
            "nome": "TestLink",
            "videoConfig": {"aspect": "16:9", "fps": 30, "resolution": {"preset": "1080p", "w": 0, "h": 0}},
            "base": st0,
            "tappe": [
                {"nome": "T1", "durata": 0, "pausa": 0, "easing": "inOutCubic", "rotta": "ottimale", "state": st0},
                {"nome": "T2", "durata": 3, "pausa": 0.5, "easing": "lineare", "rotta": "ottimale", "state": {**st0, "views": [{"id": 0, "cx": "-0.7453", "cy": "0.1127", "span": 0.012, "rot": 0}]}},
            ],
        }
        t_code = "j." + b64u(trip_obj)
        ctx, pg, errs = open_page(br, f"{app_url}?gpu=0&t={t_code}")
        pg.wait_for_function("() => document.getElementById('pnviaggio').style.display !== 'none'", timeout=10000)
        wait_done(pg, 1)
        r.check("link ?t= apre scheda Viaggio e carica le tappe", pg.locator("#trlist .trrow").count() == 2 and "TestLink" in pg.inner_text("#headmsg"))
        all_errors.extend(errs)
        ctx.close()

        ctx, pg, errs = open_page(br, f"{app_url}?gpu=0&t=bad_trip_link")
        wait_done(pg, 1)
        r.check("link ?t= non valido ripiega sul preset iniziale senza errori JS", get_exported_state(pg).get("fam") == "mandel")
        all_errors.extend(errs)
        ctx.close()

        br.close()
    srv.shutdown()
    sys.exit(r.finish(all_errors))


if __name__ == "__main__":
    main()