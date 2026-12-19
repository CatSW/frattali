#!/usr/bin/env python3
# -*- coding: utf-8 -*-
# Cattura e verifica golden browser (CPU/GPU, stati deterministici, trip-states, layout) e parita' vs baseline.
# Uso:
#   python tools/capture_golden.py                             cattura dalla baseline -> tests/golden/browser-golden.json
#   python tools/capture_golden.py --app FILE_O_URL [--golden F]
#   python tools/capture_golden.py --check [--app FILE_O_URL] [--golden F]
#   python tools/capture_golden.py --check-all                 verifica fractal-explorer.html e dist/esploratore-frattali.html vs golden
#   python tools/capture_golden.py --repeat                    verifica ripetibilita' sulla baseline
import argparse
import hashlib
import io
import json
import platform
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tests" / "e2e"))

from _helper import (  # noqa: E402
    CHROME_ARGS,
    b64u,
    composite_png_bytes,
    norm_timing,
    open_page,
    serve,
    sync_playwright,
    wait_done,
)
from PIL import Image  # noqa: E402

BASELINE = ROOT / "monolitic-baseline" / "fractal-explorer.html"
APP_MOD = ROOT / "fractal-explorer.html"
APP_DIST = ROOT / "dist" / "esploratore-frattali.html"
GOLDEN = ROOT / "tests" / "golden" / "browser-golden.json"
STATES_FILE = ROOT / "tests" / "browser" / "states.json"
TRIP_STATES_FILE = ROOT / "tests" / "fixtures" / "trip-states.json"
TOLLM = Path.home() / "Downloads" / "ToLlm.txt"

FP_GRID = 16
TOL = {"fp_cell": 4, "fp_mean": 1.2, "fp_rgb": 2}


def fingerprint(png_bytes):
    im = Image.open(io.BytesIO(png_bytes)).convert("RGB")
    g = im.convert("L").resize((FP_GRID, FP_GRID), Image.BOX)
    rgb = im.resize((1, 1), Image.BOX).getpixel((0, 0))
    return {"size": list(im.size), "lum": list(g.tobytes()), "rgb": list(rgb)}


def read_exported_json(page):
    page.evaluate(
        "() => {"
        "  if (document.getElementById('sharepanel').style.display === 'none') {"
        "    document.getElementById('sharestate').click();"
        "  }"
        "}"
    )
    page.click("#tabstato")
    page.click("#copyjson")
    page.wait_for_timeout(40)
    return json.loads(page.evaluate("() => document.getElementById('sharetxt').value"))


def capture_states(browser, app_url, gpu, all_errors):
    states = json.loads(STATES_FILE.read_text(encoding="utf-8"))
    out = {}
    q_gpu = "1" if gpu else "0"
    for item in states:
        name = item["name"]
        if name.startswith("buddha"):
            continue
        st = item["st"]
        nv = int(st.get("layout", 1))
        url = f"{app_url}?gpu={q_gpu}&s={b64u(st)}"
        ctx, pg, errs = open_page(browser, url, viewport=(1200, 800))
        status = wait_done(pg, nv=nv, timeout_ms=120000)
        hashes = []
        fps = []
        for i in range(nv):
            pb = composite_png_bytes(pg, i)
            hashes.append(hashlib.sha256(pb).hexdigest()[:16])
            fps.append(fingerprint(pb))
        hud = [
            norm_timing(t)
            for t in pg.evaluate("() => [...document.querySelectorAll('#vgrid .hud')].map(e => e.textContent)")
        ]
        exp_state = read_exported_json(pg) if not gpu else None
        rec = {
            "ok": "Pronto" in status and "Calcolo" not in status,
            "hashes": hashes,
            "fps": fps,
            "hud": hud,
            "status": norm_timing(status),
        }
        if exp_state is not None:
            rec["state"] = exp_state
        out[name] = rec
        all_errors.extend(errs)
        ctx.close()
    return out


def capture_trip_fixtures(browser, app_url, all_errors):
    st_map = json.loads(TRIP_STATES_FILE.read_text(encoding="utf-8"))
    names = ["mandel#0", "mandel#1", "julia#0", "newton#0", "x-deep14", "x-2views"]
    base_st = st_map[names[0]]
    tappe = []
    for i, nm in enumerate(names):
        tappe.append({
            "nome": f"T{i + 1}-{nm}",
            "durata": 0 if i == 0 else 2.5,
            "pausa": 0.25,
            "easing": "inOutCubic",
            "rotta": "ottimale",
            "state": st_map[nm],
        })
    trip_obj = {
        "v": 1,
        "nome": "GoldenTrip",
        "videoConfig": {"aspect": "16:9", "fps": 30, "resolution": {"preset": "1080p", "w": 0, "h": 0}},
        "base": base_st,
        "tappe": tappe,
    }
    t_code = "j." + b64u(trip_obj)
    ctx, pg, errs = open_page(browser, f"{app_url}?gpu=0&t={t_code}", viewport=(1280, 800))
    pg.wait_for_function("() => document.getElementById('pnviaggio').style.display !== 'none'", timeout=15000)
    wait_done(pg, nv=1)

    trtxt = json.loads(pg.input_value("#trtxt"))
    sf_info = pg.evaluate("() => window.TRIPAPI && window.TRIPAPI.sfInfo ? window.TRIPAPI.sfInfo() : null")
    samples = {}
    for idx in (0, 2, 3, 5):
        pg.click(f'#trtl .trmk[data-i="{idx}"]')
        pg.wait_for_timeout(80)
        nv = pg.locator("#vgrid .vp").count()
        wait_done(pg, nv=nv)
        fps = [fingerprint(composite_png_bytes(pg, v)) for v in range(nv)]
        st_now = read_exported_json(pg)
        pg.click("#tabviaggio")
        samples[f"tappa_{idx}_{names[idx]}"] = {"fps": fps, "state": st_now}
    all_errors.extend(errs)
    ctx.close()
    return {"trip_json": trtxt, "sf_info": sf_info, "samples": samples}


MEASURE_LAYOUT_JS = (
    "() => {"
    "  const r = id => {"
    "    const e = document.getElementById(id);"
    "    if (!e) return null;"
    "    const b = e.getBoundingClientRect();"
    "    return {w: Math.round(b.width), h: Math.round(b.height), visible: !!(e.offsetParent || (b.width > 0 && b.height > 0))};"
    "  };"
    "  return {"
    "    ui: document.documentElement.getAttribute('data-ui'),"
    "    innerW: innerWidth,"
    "    innerH: innerHeight,"
    "    scrollW: document.documentElement.scrollWidth,"
    "    stage: r('stage'),"
    "    vp0: r('vp0'),"
    "    mainbar: r('mainbar'),"
    "    panel: r('panel'),"
    "    ctlbtn: r('ctlbtn'),"
    "    guide: document.getElementById('guide')?.textContent || '',"
    "    updated: document.querySelector('.updated')?.textContent || ''"
    "  };"
    "}"
)


def capture_layout(browser, app_url, all_errors):
    out = {}
    for name, vp, touch in (
        ("wide-1280x800", (1280, 800), False),
        ("compact-390x844", (390, 844), True),
        ("short-844x390", (844, 390), True),
    ):
        ctx, pg, errs = open_page(browser, f"{app_url}?gpu=0", viewport=vp, touch=touch)
        wait_done(pg, 1)
        out[name] = pg.evaluate(MEASURE_LAYOUT_JS)
        all_errors.extend(errs)
        ctx.close()
    return out


def resolve_app(base_http, target):
    s = str(target)
    if s.startswith(("http://", "https://")):
        return s, Path(s).name
    p = Path(target)
    if not p.is_absolute():
        p = ROOT / p
    rel = p.resolve().relative_to(ROOT.resolve()).as_posix()
    return f"{base_http}/{rel}", rel


def capture_all(target):
    srv, base_http = serve(ROOT)
    app_url, app_label = resolve_app(base_http, target)
    errors = []
    try:
        with sync_playwright() as pw:
            br = pw.chromium.launch(args=CHROME_ARGS)
            ver = br.version
            g = {
                "meta": {
                    "app": app_label,
                    "browser": ver,
                    "platform": platform.system(),
                    "script": "capture_golden.py 1.0",
                    "tolerance": TOL,
                },
                "states_cpu": capture_states(br, app_url, False, errors),
                "states_gpu": capture_states(br, app_url, True, errors),
                "trip_fixtures": capture_trip_fixtures(br, app_url, errors),
                "layout": capture_layout(br, app_url, errors),
                "console": sorted(set(errors)),
            }
            br.close()
    finally:
        srv.shutdown()
    return g


def diff_fp_list(label, fps_a, fps_b):
    bad = []
    worst = 0
    if len(fps_a) != len(fps_b):
        return [f"{label}: view count {len(fps_a)} != {len(fps_b)}"], 0
    for idx, (fa, fb) in enumerate(zip(fps_a, fps_b)):
        if fa["size"] != fb["size"]:
            bad.append(f"{label}[v{idx}]: size {fa['size']} != {fb['size']}")
            continue
        dc = max(abs(x - y) for x, y in zip(fa["lum"], fb["lum"]))
        dm = abs(sum(fa["lum"]) - sum(fb["lum"])) / len(fa["lum"])
        dr = max(abs(x - y) for x, y in zip(fa["rgb"], fb["rgb"]))
        worst = max(worst, dc)
        if dc > TOL["fp_cell"] or dm > TOL["fp_mean"] or dr > TOL["fp_rgb"]:
            bad.append(f"{label}[v{idx}]: fp diff cell={dc} mean={dm:.2f} rgb={dr}")
    return bad, worst


def compare_goldens(gold, cur):
    bad = []
    hash_notes = []
    worst = 0
    same_browser = gold["meta"]["browser"] == cur["meta"]["browser"] and gold["meta"]["platform"] == cur["meta"]["platform"]

    for sec in ("states_cpu", "states_gpu"):
        ga, gb = gold.get(sec, {}), cur.get(sec, {})
        for k, va in ga.items():
            vb = gb.get(k)
            if not vb:
                bad.append(f"{sec}/{k}: assente")
                continue
            if not va["ok"] or not vb["ok"]:
                bad.append(f"{sec}/{k}: ok={va['ok']}/{vb['ok']}")
                continue
            fb, w = diff_fp_list(f"{sec}/{k}", va["fps"], vb["fps"])
            worst = max(worst, w)
            bad.extend(fb)
            if same_browser and va["hashes"] != vb["hashes"] and not fb:
                hash_notes.append(f"{sec}/{k}: sha256 diverso ma impronta entro tolleranza (cell={w})")
            if va["hud"] != vb["hud"]:
                bad.append(f"{sec}/{k}/hud: {va['hud']} != {vb['hud']}")
            if "state" in va and va["state"] != vb.get("state"):
                bad.append(f"{sec}/{k}/state mismatch")

    ta, tb = gold["trip_fixtures"], cur["trip_fixtures"]
    if ta["trip_json"] != tb["trip_json"]:
        bad.append("trip_fixtures/trip_json mismatch")
    for k, sa in ta["samples"].items():
        sb = tb["samples"].get(k)
        if not sb:
            bad.append(f"trip_fixtures/{k}: assente")
            continue
        if sa["state"] != sb["state"]:
            bad.append(f"trip_fixtures/{k}/state mismatch")
        fb, w = diff_fp_list(f"trip_fixtures/{k}", sa["fps"], sb["fps"])
        worst = max(worst, w)
        bad.extend(fb)

    def norm_lay(d):
        o = dict(d)
        o["guide"] = re.sub(r"\d+\.\d+\.\d+", "<V>", o.get("guide", ""))
        o["updated"] = re.sub(r"\d+\.\d+\.\d+", "<V>", o.get("updated", ""))
        return o

    for k, la in gold["layout"].items():
        lb = cur["layout"].get(k)
        if not lb:
            bad.append(f"layout/{k}: assente")
            continue
        if norm_lay(la) != norm_lay(lb):
            bad.append(f"layout/{k}: {norm_lay(la)} != {norm_lay(lb)}")

    if cur["console"]:
        bad.extend([f"console: {e}" for e in cur["console"]])

    return bad, worst, hash_notes


def report(lines):
    text = "\n".join(lines) + "\n"
    print(text, end="")
    try:
        TOLLM.parent.mkdir(parents=True, exist_ok=True)
        TOLLM.write_text(text, encoding="utf-8", newline="\n")
    except Exception:
        pass


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--check", action="store_true")
    ap.add_argument("--check-all", action="store_true")
    ap.add_argument("--repeat", action="store_true")
    ap.add_argument("--app", default=None)
    ap.add_argument("--golden", default=None)
    args = ap.parse_args()

    gpath = Path(args.golden) if args.golden else GOLDEN
    if not gpath.is_absolute():
        gpath = ROOT / gpath

    if args.repeat:
        g1, g2 = capture_all(BASELINE), capture_all(BASELINE)
        bad, worst, notes = compare_goldens(g1, g2)
        L = [
            f"RIPETIBILITA' {BASELINE.relative_to(ROOT)}",
            f"browser: {g1['meta']['browser']}",
            f"differenze: {len(bad)}",
            f"scarto massimo impronte: {worst}",
            *notes[:10],
            *bad,
            "OK" if not bad else "NON RIPETIBILE",
        ]
        report(L)
        return 0 if not bad else 1

    if args.check_all:
        gold = json.loads(gpath.read_text(encoding="utf-8"))
        all_lines = []
        any_bad = False
        for target in (APP_MOD, APP_DIST):
            cur = capture_all(target)
            bad, worst, notes = compare_goldens(gold, cur)
            any_bad = any_bad or bool(bad)
            all_lines += [
                f"CHECK {cur['meta']['app']} contro {gpath.name}",
                f"stati CPU: {len(cur['states_cpu'])}, stati GPU: {len(cur['states_gpu'])}, trip: {len(cur['trip_fixtures']['samples'])}",
                f"scarto massimo impronte: {worst}",
                f"note hash: {len(notes)}",
                *notes[:10],
                f"differenze: {len(bad)}",
                *bad[:30],
                "OK" if not bad else "FALLITO",
            ]
        report(all_lines)
        return 1 if any_bad else 0

    if not args.check:
        src = args.app or BASELINE
        g = capture_all(src)
        gpath.parent.mkdir(parents=True, exist_ok=True)
        gpath.write_text(json.dumps(g, ensure_ascii=False, indent=1) + "\n", encoding="utf-8", newline="\n")
        report([
            f"golden scritto: {gpath}",
            f"app: {g['meta']['app']}",
            f"browser: {g['meta']['browser']}",
            f"stati CPU: {len(g['states_cpu'])}, stati GPU: {len(g['states_gpu'])}",
            f"console: {g['console'] or 'pulita'}",
        ])
        return 0 if not g["console"] else 1

    gold = json.loads(gpath.read_text(encoding="utf-8"))
    target = args.app or APP_MOD
    cur = capture_all(target)
    bad, worst, notes = compare_goldens(gold, cur)
    report([
        f"CHECK {cur['meta']['app']} contro {gpath.name}",
        f"stati CPU: {len(cur['states_cpu'])}, stati GPU: {len(cur['states_gpu'])}, trip: {len(cur['trip_fixtures']['samples'])}",
        f"scarto massimo impronte: {worst}",
        f"note hash: {len(notes)}",
        *notes[:10],
        f"differenze: {len(bad)}",
        *bad[:40],
        "OK" if not bad else "FALLITO",
    ])
    return 0 if not bad else 1


if __name__ == "__main__":
    sys.exit(main())