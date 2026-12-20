#!/usr/bin/env python3
# -*- coding: utf-8 -*-
# Shared helpers for Playwright Python E2E and golden tests.
import base64
import functools
import hashlib
import http.server
import io
import json
import os
import re
import socketserver
import sys
import threading
from pathlib import Path

for _s in (sys.stdout, sys.stderr):
    try:
        _s.reconfigure(encoding="utf-8", newline="\n")
    except Exception:
        pass

os.environ.setdefault("PYTHONUTF8", "1")
os.environ.setdefault("PYTHONIOENCODING", "utf-8")

from PIL import Image, ImageChops
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
CHROME_ARGS = [
    "--use-gl=angle",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
    "--ignore-gpu-blocklist",
    "--force-device-scale-factor=1",
]
CONSOLE_IGNORE = re.compile(r"GL Driver Message \(OpenGL, Performance")


class NoCacheHandler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def log_message(self, *args):
        pass


def serve(root=ROOT):
    handler = functools.partial(NoCacheHandler, directory=str(root))
    socketserver.ThreadingTCPServer.daemon_threads = True
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
    srv.daemon_threads = True
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv, f"http://127.0.0.1:{srv.server_address[1]}"


def b64u(obj):
    s = obj if isinstance(obj, str) else json.dumps(obj, separators=(",", ":"), ensure_ascii=False)
    return base64.urlsafe_b64encode(s.encode("utf-8")).decode("ascii").rstrip("=")


def unb64u(tok):
    pad = "=" * (-len(tok) % 4)
    return base64.urlsafe_b64decode((tok + pad).encode("ascii")).decode("utf-8")


def open_page(browser, url, viewport=(1280, 800), touch=False, init_script=None):
    ctx = browser.new_context(
        viewport={"width": viewport[0], "height": viewport[1]},
        device_scale_factor=1,
        has_touch=touch,
        is_mobile=touch,
        permissions=["clipboard-read", "clipboard-write"],
    )
    if init_script:
        ctx.add_init_script(init_script)
    page = ctx.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(f"pageerror: {e}"))
    page.on(
        "console",
        lambda m: errors.append(f"console.{m.type}: {m.text}")
        if m.type == "error" and not CONSOLE_IGNORE.search(m.text)
        else None,
    )
    page.on(
        "response",
        lambda r: errors.append(f"HTTP {r.status}: {r.url}")
        if r.status >= 400
        else None,
    )
    page.goto(url)
    return ctx, page, errors


def wait_done(page, nv=1, timeout_ms=60000):
    page.wait_for_function(
        "(nv) => {"
        "  const el = document.getElementById('status');"
        "  if (!el) return false;"
        "  const st = el.textContent || '';"
        "  if (/Calcolo/.test(st)) return false;"
        "  const m = st.match(/Pronto/g) || [];"
        "  return m.length >= nv;"
        "}",
        arg=nv,
        timeout=timeout_ms,
    )
    page.wait_for_timeout(80)
    st = page.evaluate("() => document.getElementById('status').textContent")
    if "Calcolo" in st:
        page.wait_for_function(
            "() => !/Calcolo/.test(document.getElementById('status').textContent || '')",
            timeout=timeout_ms,
        )
        page.wait_for_timeout(60)
        st = page.evaluate("() => document.getElementById('status').textContent")
    return st


def open_more(page):
    if page.locator("#morebtn").count() > 0 and page.is_visible("#morebtn"):
        is_hidden = page.evaluate("() => !!document.getElementById('morepanel')?.hidden")
        if is_hidden:
            page.click("#morebtn")
            page.wait_for_function("() => !document.getElementById('morepanel')?.hidden", timeout=3000)


def close_more(page):
    if page.locator("#morebtn").count() > 0 and page.is_visible("#morebtn"):
        is_hidden = page.evaluate("() => !!document.getElementById('morepanel')?.hidden")
        if not is_hidden:
            page.click("#morebtn")
            page.wait_for_function("() => !!document.getElementById('morepanel')?.hidden", timeout=3000)


def click_secondary(page, selector):
    open_more(page)
    page.click(selector)


def fp_match(png_a, png_b, tol_cell=24, tol_mean=6.0):
    ia = img_from_bytes(png_a).convert("L")
    ib = img_from_bytes(png_b).convert("L")
    ratio = min(ia.width / ia.height, ib.width / ib.height)

    def crop_luma(im):
        cw = max(1, round(im.height * ratio))
        x0 = max(0, (im.width - cw) // 2)
        return list(im.crop((x0, 0, x0 + cw, im.height)).resize((16, 16), Image.BOX).tobytes())

    ba, bb = crop_luma(ia), crop_luma(ib)
    dc = max(abs(x - y) for x, y in zip(ba, bb))
    dm = abs(sum(ba) - sum(bb)) / len(ba)
    return dc <= tol_cell and dm <= tol_mean, f"cell={dc}, mean={dm:.2f}"


def vp_center(page, vp_index=None):
    sel = f"#vp{vp_index}" if vp_index is not None else "#vgrid .vp.act"
    loc = page.locator(sel)
    loc.scroll_into_view_if_needed()
    box = loc.bounding_box()
    return box["x"] + box["width"] / 2, box["y"] + box["height"] / 2


def canvas_sha(page, selector):
    data_url = page.evaluate(
        "(sel) => { const c = document.querySelector(sel); return c ? c.toDataURL('image/png') : null; }",
        selector,
    )
    if not data_url:
        return None
    return hashlib.sha256(data_url.encode("ascii")).hexdigest()[:16]


def composite_png_bytes(page, vp_index=0):
    data_url = page.evaluate(
        "(idx) => {"
        "  const vps = [...document.querySelectorAll('#vgrid .vp')];"
        "  const vp = vps[idx];"
        "  if (!vp) return null;"
        "  const c2d = vp.querySelector('canvas[id^=cv]');"
        "  const cgl = vp.querySelector('canvas.vgl');"
        "  if (!c2d) return null;"
        "  const out = document.createElement('canvas');"
        "  out.width = c2d.width || 1;"
        "  out.height = c2d.height || 1;"
        "  const ctx = out.getContext('2d');"
        "  ctx.drawImage(c2d, 0, 0);"
        "  if (cgl && getComputedStyle(cgl).display !== 'none' && cgl.width > 0 && cgl.height > 0) {"
        "    ctx.drawImage(cgl, 0, 0, out.width, out.height);"
        "  }"
        "  return out.toDataURL('image/png');"
        "}",
        vp_index,
    )
    if not data_url or "," not in data_url:
        raise RuntimeError(f"Failed to read composite canvas for viewport {vp_index}")
    return base64.b64decode(data_url.split(",", 1)[1])


def shot(loc):
    return Image.open(io.BytesIO(loc.screenshot())).convert("RGB")


def img_from_bytes(png_bytes):
    return Image.open(io.BytesIO(png_bytes)).convert("RGB")


def differs(a, b):
    return a.size != b.size or ImageChops.difference(a, b).getbbox() is not None


def norm_timing(t):
    t = re.sub(r"\d+[.,]\d+\s*s\b", "T", t or "")
    t = re.sub(r"\d+\s*ms\b", "T", t)
    return t


class Runner:
    def __init__(self, suite_name):
        self.suite_name = suite_name
        self.results = []

    def check(self, name, ok, detail=""):
        self.results.append((name, bool(ok)))
        tag = "OK  " if ok else "FAIL"
        msg = f"{tag} {name}" + (f" [{detail}]" if detail else "")
        print(msg)
        return bool(ok)

    def finish(self, errors=None):
        if errors is not None:
            self.check("nessun errore pageerror/console.error/HTTP", not errors, " | ".join(errors[:5]))
        fails = [n for n, ok in self.results if not ok]
        passed = len(self.results) - len(fails)
        print(f"\n[{self.suite_name}] {passed}/{len(self.results)} verifiche OK")
        return 1 if fails else 0