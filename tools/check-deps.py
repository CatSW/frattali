#!/usr/bin/env python3
'''Verifica strutturale e case-sensitivity dei moduli di frattali.

  check-deps.py [--root DIR]

Controlli:
- Strati: lib/* -> solo lib/*; data/* -> nessuno; trip/trip.js -> nessuno;
  engine/loader.js -> nessuno; core/* -> data/*, core/*; nessun ciclo su base/core.
- Nessun export default, nessun Proxy, nessun top-level await fuori da
  engine/loader.js, ui/lab.js (docs/CONTRACT.md) e main.js (entry point).
- Motore: js/engine/engine-*.js sono script classici senza import/export.
- Entry point: index.html -> ./fractal-explorer.html -> js/main.js -> ../fragments/guida.html & ./app.js.
- Coerenza versione tra js/core/version.js e fractal-explorer.html.
- Case-sensitivity via git ls-files e verifica di tutti i path letterali
  (import, import(), new URL(..., import.meta.url), fetch(), src, href, meta refresh).
Exit 0 = tutto ok, 1 = violazioni.
'''
import argparse, os, posixpath, re, subprocess, sys
from pathlib import Path

for _s in (sys.stdout, sys.stderr):
    try:
        _s.reconfigure(encoding="utf-8", newline="\n")
    except Exception:
        pass
os.environ.setdefault("PYTHONUTF8", "1")
os.environ.setdefault("PYTHONIOENCODING", "utf-8")

WARNINGS = []
TLA_ALLOWED = {"js/engine/loader.js", "js/ui/lab.js", "js/main.js"}
EXPECTED_ENGINE = ["engine-bands.js", "engine-density.js", "engine-main.js"]

_CLAUSE = r'(?:\{[^}]*\}|\*\s*as\s+\w+|\w+(?:\s*,\s*(?:\{[^}]*\}|\*\s*as\s+\w+))?)'
IMPORT_RE = re.compile(r'^[ \t]*import\s+(?:' + _CLAUSE + r'\s+from\s+)?[\'"]([^\'"]+)[\'"]', re.M)
EXPORT_DEFAULT_RE = re.compile(r'^[ \t]*export\s+default\b', re.M)
PROXY_RE = re.compile(r'\bnew\s+Proxy\b|\bProxy\s*\(')
CLASSIC_MOD_RE = re.compile(r'^[ \t]*(?:import|export)\b', re.M)
BLOCK_COMMENT_RE = re.compile(r'/\*.*?\*/', re.S)
LINE_COMMENT_RE = re.compile(r'^[ \t]*//.*$', re.M)
DYN_IMPORT_RE = re.compile(r'\bimport\s*\(\s*([\'"])([^\'"\n]+)\1\s*\)')
NEW_URL_RE = re.compile(r'\bnew\s+URL\s*\(\s*([\'"])([^\'"\n]+)\1\s*,\s*import\.meta\.url\s*\)')
FETCH_RE = re.compile(r'\bfetch\s*\(\s*([\'"])([^\'"\n]+)\1')
ATTR_RE = re.compile(r'\b(?:src|href)\s*=\s*([\'"])([^\'"\n]*)\1', re.I)
REFRESH_RE = re.compile(r'<meta\b[^>]*http-equiv\s*=\s*[\'"]refresh[\'"][^>]*content\s*=\s*[\'"][^\'"]*?\burl\s*=\s*([^\'"\s;>]+)', re.I)
EXTERNAL_RE = re.compile(r'^(?:[a-z][a-z0-9+.-]*:|//|#|/)', re.I)


def strip_comments(text):
    return LINE_COMMENT_RE.sub("", BLOCK_COMMENT_RE.sub("", text))


def find_top_level_awaits(src):
    n = len(src)
    i = 0
    line = 1
    prev_tok = ""
    tokens = []
    re_prev = {"", "(", "[", "{", ",", ";", ":", "=", "!", "?", "&", "|",
               "return", "case", "throw", "await", "typeof", "void", "delete", "=>"}
    while i < n:
        ch = src[i]
        if ch == "\n":
            line += 1
            i += 1
            continue
        if ch.isspace():
            i += 1
            continue
        if ch == "/" and i + 1 < n:
            if src[i + 1] == "/":
                j = src.find("\n", i)
                i = n if j < 0 else j
                continue
            if src[i + 1] == "*":
                j = src.find("*/", i + 2)
                chunk = src[i:] if j < 0 else src[i:j + 2]
                line += chunk.count("\n")
                i = n if j < 0 else j + 2
                continue
            if prev_tok in re_prev:
                i += 1
                in_cls = False
                while i < n:
                    c = src[i]
                    if c == "\\":
                        i += 2
                        continue
                    if c == "[":
                        in_cls = True
                    elif c == "]":
                        in_cls = False
                    elif c == "/" and not in_cls:
                        i += 1
                        break
                    elif c == "\n":
                        line += 1
                    i += 1
                while i < n and src[i].isalpha():
                    i += 1
                prev_tok = "REGEX"
                tokens.append(("REGEX", "/.../", line))
                continue
        if ch in ('"', "'", "`"):
            q = ch
            i += 1
            while i < n:
                c = src[i]
                if c == "\\":
                    i += 2
                    continue
                if c == "\n":
                    line += 1
                if c == q:
                    i += 1
                    break
                i += 1
            prev_tok = "STR"
            tokens.append(("STR", q, line))
            continue
        if ch.isalpha() or ch in "_$":
            j = i + 1
            while j < n and (src[j].isalnum() or src[j] in "_$"):
                j += 1
            w = src[i:j]
            tokens.append(("ID", w, line))
            prev_tok = w
            i = j
            continue
        if ch.isdigit():
            j = i + 1
            while j < n and (src[j].isalnum() or src[j] in "._"):
                j += 1
            tokens.append(("NUM", src[i:j], line))
            prev_tok = "NUM"
            i = j
            continue
        if src[i:i + 2] == "=>":
            tokens.append(("OP", "=>", line))
            prev_tok = "=>"
            i += 2
            continue
        tokens.append(("OP", ch, line))
        prev_tok = ch
        i += 1

    ctrl = {"if", "for", "while", "switch", "catch", "with"}
    scopes = [{"async": False}]
    paren_stack = []
    last_paren_ctrl = False
    pending_async = False
    expr_async_paren = None
    paren = 0
    hits = []
    for idx, (kind, val, ln) in enumerate(tokens):
        if val == "async" and (idx == 0 or tokens[idx - 1][1] != "."):
            nx = tokens[idx + 1][1] if idx + 1 < len(tokens) else ""
            nx2 = tokens[idx + 2][1] if idx + 2 < len(tokens) else ""
            nx_k = tokens[idx + 1][0] if idx + 1 < len(tokens) else ""
            if nx in ("function", "(") or (nx_k == "ID" and nx2 in ("=>", "(")):
                pending_async = True
            continue
        if val == "(":
            paren += 1
            prev = tokens[idx - 1][1] if idx > 0 else ""
            paren_stack.append(prev in ctrl)
            continue
        if val == ")":
            paren -= 1
            last_paren_ctrl = paren_stack.pop() if paren_stack else False
            if expr_async_paren is not None and paren < expr_async_paren:
                expr_async_paren = None
            continue
        if val == "=>":
            if pending_async:
                nx = tokens[idx + 1][1] if idx + 1 < len(tokens) else ""
                if nx != "{":
                    expr_async_paren = paren
                    pending_async = False
            continue
        if val == "{":
            prev = tokens[idx - 1][1] if idx > 0 else ""
            if pending_async:
                scopes.append({"async": True})
                pending_async = False
            elif prev == "=>" or (prev == ")" and not last_paren_ctrl):
                scopes.append({"async": False})
            else:
                scopes.append({"async": scopes[-1]["async"]})
            continue
        if val == "}":
            if len(scopes) > 1:
                scopes.pop()
            continue
        if val in (";", ",") and expr_async_paren is not None and paren <= expr_async_paren:
            expr_async_paren = None
        if val == "await" and (idx == 0 or tokens[idx - 1][1] != "."):
            if not (scopes[-1]["async"] or expr_async_paren is not None):
                hits.append(ln)
    return hits


def layer_of(rel):
    sub = rel[3:] if rel.startswith("js/") else rel
    if sub.startswith("lib/"):
        return "lib"
    if sub.startswith("data/"):
        return "data"
    if sub == "trip/trip.js":
        return "trip-puro"
    if sub == "engine/loader.js":
        return "loader"
    if sub.startswith("core/"):
        return "core"
    return "app"


ALLOWED_LAYERS = {
    "lib": {"lib"},
    "data": set(),
    "trip-puro": set(),
    "loader": set(),
    "core": {"data", "core"},
}


def tracked_paths(root):
    try:
        r = subprocess.run(
            ["git", "-c", "core.quotepath=off", "ls-files", "-z", "--cached", "--others", "--exclude-standard"],
            cwd=str(root), capture_output=True
        )
    except OSError:
        return None
    if r.returncode != 0:
        return None
    return {p.decode("utf-8") for p in r.stdout.split(b"\0") if p}


def check(root):
    errors = []
    WARNINGS.clear()
    root = root.resolve()
    js_dir = root / "js"
    all_js = sorted(p for p in js_dir.rglob("*.js") if p.is_file()) if js_dir.is_dir() else []
    mods = {}
    engines = {}
    for p in all_js:
        rel = p.relative_to(root).as_posix()
        if p.name.startswith("engine-"):
            engines[rel] = p
        else:
            mods[rel] = p

    graph = {}
    for rel, path in mods.items():
        text = path.read_text(encoding="utf-8")
        stripped = strip_comments(text)
        deps = []
        for m in IMPORT_RE.finditer(stripped):
            spec = m.group(1)
            if not spec.startswith("."):
                errors.append(f"{rel}: import non relativo «{spec}»")
                continue
            target = (root / rel).parent.joinpath(spec).resolve()
            try:
                trel = target.relative_to(root).as_posix()
            except ValueError:
                errors.append(f"{rel}: import fuori dalla soluzione «{spec}»")
                continue
            if trel not in mods:
                errors.append(f"{rel}: import di un file inesistente «{spec}»")
                continue
            deps.append(trel)
        graph[rel] = deps
        lv = layer_of(rel)
        if lv in ALLOWED_LAYERS:
            for d in deps:
                if layer_of(d) not in ALLOWED_LAYERS[lv]:
                    errors.append(f"{rel} ({lv}) non puo importare {d}")
        if EXPORT_DEFAULT_RE.search(stripped):
            errors.append(f"{rel}: export default non ammesso")
        if PROXY_RE.search(stripped):
            errors.append(f"{rel}: Proxy non ammesso")
        tla = find_top_level_awaits(text)
        if tla and rel not in TLA_ALLOWED:
            errors.append(f"{rel}: top-level await non ammesso (righe {', '.join(map(str, tla))})")

    def reaches(a, b, seen=None):
        if seen is None:
            seen = set()
        if a == b:
            return True
        if a in seen:
            return False
        seen.add(a)
        return any(reaches(x, b, seen) for x in graph.get(a, []))

    for f, deps in graph.items():
        if layer_of(f) not in ALLOWED_LAYERS:
            continue
        for d in deps:
            if reaches(d, f):
                errors.append(f"ciclo che coinvolge il modulo di base {f}")

    idx = root / "index.html"
    fe = root / "fractal-explorer.html"
    if not idx.is_file():
        errors.append("manca index.html")
    else:
        itxt = idx.read_text(encoding="utf-8")
        if not re.search(r"url=\./fractal-explorer\.html", itxt, re.I):
            errors.append("index.html: meta refresh non punta a ./fractal-explorer.html")
        if 'href="./fractal-explorer.html"' not in itxt:
            errors.append("index.html: link <a> non punta a ./fractal-explorer.html")
    fe_txt = fe.read_text(encoding="utf-8") if fe.is_file() else ""
    if not fe_txt:
        errors.append("manca fractal-explorer.html")
    elif not re.search(r'<script\s+type="module"\s+src="js/main\.js"></script>', fe_txt):
        errors.append("fractal-explorer.html non carica js/main.js")
    main_p = root / "js/main.js"
    if main_p.is_file():
        mtxt = main_p.read_text(encoding="utf-8")
        if "../fragments/guida.html" not in mtxt:
            errors.append("js/main.js non riferisce ../fragments/guida.html")
        if "./app.js" not in mtxt:
            errors.append("js/main.js non importa ./app.js")
    else:
        errors.append("manca js/main.js")

    ver_p = root / "js/core/version.js"
    if ver_p.is_file() and fe_txt:
        vtxt = ver_p.read_text(encoding="utf-8")
        m_v = re.search(r"APP_VERSION='([^']+)'", vtxt)
        m_vs = re.search(r"APP_VERSION_SHORT='([^']+)'", vtxt)
        ver = m_v.group(1) if m_v else None
        ver_s = m_vs.group(1) if m_vs else None
        m_fev = re.search(r"Versione ([0-9.]+) ", fe_txt)
        m_gv = re.search(r"Guida - Ver\. ([0-9.]+)", fe_txt)
        if ver and (not m_fev or m_fev.group(1) != ver):
            errors.append(f"versione: core/version.js={ver} ma fractal-explorer.html={m_fev.group(1) if m_fev else None}")
        if ver_s and (not m_gv or m_gv.group(1) != ver_s):
            errors.append(f"guida: core/version.js={ver_s} ma fractal-explorer.html={m_gv.group(1) if m_gv else None}")

    loader_p = root / "js/engine/loader.js"
    declared_engine = []
    if loader_p.is_file():
        lm = re.search(r"ENGINE_FILES=\[([^\]]+)\]", loader_p.read_text(encoding="utf-8"))
        if lm:
            declared_engine = re.findall(r"['\"]([^'\"]+)['\"]", lm.group(1))
    if declared_engine != EXPECTED_ENGINE:
        errors.append(f"js/engine/loader.js ENGINE_FILES diverso da {EXPECTED_ENGINE}")
    for ef in EXPECTED_ENGINE:
        ep = root / "js/engine" / ef
        if not ep.is_file():
            errors.append(f"manca js/engine/{ef}")
        elif CLASSIC_MOD_RE.search(strip_comments(ep.read_text(encoding="utf-8"))):
            errors.append(f"js/engine/{ef}: script classico, non puo contenere import/export")
    for rel in engines:
        if posixpath.basename(rel) not in EXPECTED_ENGINE:
            errors.append(f"file motore inatteso: {rel}")

    tracked = tracked_paths(root)
    if tracked is None:
        WARNINGS.append("controllo case-sensitivity saltato: git non disponibile o cartella non versionata")
    else:
        by_lower = {}
        for t in tracked:
            by_lower.setdefault(t.lower(), []).append(t)
        for group in by_lower.values():
            if len(group) > 1:
                errors.append("file che differiscono solo per il case: " + " · ".join(sorted(group)))

        def check_ref(origin, base_dir, spec):
            clean = re.split(r"[?#]", str(spec or ""), maxsplit=1)[0].strip()
            if not clean or EXTERNAL_RE.match(clean):
                return
            norm = posixpath.normpath(posixpath.join(base_dir, clean) if base_dir else clean)
            if norm.startswith(".."):
                errors.append(f"{origin}: percorso fuori repository «{spec}»")
                return
            if norm in tracked:
                return
            alt = by_lower.get(norm.lower())
            if alt:
                errors.append(f"{origin}: «{spec}» differisce per maiuscole/minuscole dal file tracciato {alt[0]}")
            else:
                errors.append(f"{origin}: «{spec}» non corrisponde a nessun file tracciato")

        for rel, path in mods.items():
            stripped = strip_comments(path.read_text(encoding="utf-8"))
            base = posixpath.dirname(rel)
            for m in IMPORT_RE.finditer(stripped):
                check_ref(rel, base, m.group(1))
            for m in DYN_IMPORT_RE.finditer(stripped):
                check_ref(rel, base, m.group(2))
            for m in NEW_URL_RE.finditer(stripped):
                check_ref(rel, base, m.group(2))
            for m in FETCH_RE.finditer(stripped):
                check_ref(rel, "", m.group(2))
        for ef in declared_engine:
            check_ref("js/engine/loader.js", "js/engine", ef)
        for hrel in ("index.html", "fractal-explorer.html", "fragments/guida.html"):
            hp = root / hrel
            if not hp.is_file():
                continue
            htxt = hp.read_text(encoding="utf-8")
            for m in ATTR_RE.finditer(htxt):
                check_ref(hrel, "", m.group(2))
            for m in REFRESH_RE.finditer(htxt):
                check_ref(hrel, "", m.group(1))

    return mods, engines, errors


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--root", default=str(Path(__file__).resolve().parent.parent))
    a = ap.parse_args()
    mods, engines, errors = check(Path(a.root))
    if not mods:
        print(f"check-deps: nessun modulo trovato in {Path(a.root) / 'js'}", file=sys.stderr)
        return 1
    if errors:
        print(f"check-deps: {len(errors)} violazioni")
        for e in errors:
            print("  - " + e)
        for w in WARNINGS:
            print("  avviso: " + w)
        return 1
    print(f"check-deps: OK ({len(mods)} moduli ESM, {len(engines)} script motore)")
    for w in WARNINGS:
        print("  avviso: " + w)
    return 0


if __name__ == "__main__":
    sys.exit(main())
