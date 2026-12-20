/**
 * tests/unit/_env.mjs — mock minimo DOM / fetch(file:) / Canvas / ImageData per eseguire color.js e state-io.js in Node.
 */
import fs from 'node:fs';

function mkClassList(el) {
  const set = new Set();
  return {
    add(...xs) { for (const x of xs) if (x) set.add(x); },
    remove(...xs) { for (const x of xs) set.delete(x); },
    toggle(x, force) {
      if (force === undefined) {
        if (set.has(x)) { set.delete(x); return false; }
        set.add(x); return true;
      }
      if (force) set.add(x); else set.delete(x);
      return !!force;
    },
    contains(x) { return set.has(x); },
    _set: set,
  };
}

function mkCtx2d() {
  return {
    fillStyle: '#000',
    strokeStyle: '#000',
    lineWidth: 1,
    lineCap: 'round',
    lineJoin: 'round',
    font: '11px sans-serif',
    textAlign: 'left',
    textBaseline: 'top',
    imageSmoothingEnabled: true,
    imageSmoothingQuality: 'high',
    fillRect() {},
    clearRect() {},
    drawImage() {},
    putImageData() {},
    createImageData(w, h) { return new globalThis.ImageData(w, h); },
    getImageData(x, y, w, h) { return new globalThis.ImageData(w, h); },
    save() {},
    restore() {},
    beginPath() {},
    moveTo() {},
    lineTo() {},
    rect() {},
    roundRect() {},
    arc() {},
    closePath() {},
    stroke() {},
    fill() {},
    fillText() {},
    strokeText() {},
    measureText(t) { return { width: String(t || '').length * 7 }; },
    setLineDash() {},
    setTransform() {},
  };
}

function matchSimple(el, part) {
  if (!part) return false;
  let rest = part.trim();
  const tagM = /^[a-zA-Z0-9_-]+/.exec(rest);
  if (tagM) {
    if (el.tagName !== tagM[0].toUpperCase()) return false;
    rest = rest.slice(tagM[0].length);
  }
  while (rest) {
    if (rest[0] === '#') {
      const m = /^#([a-zA-Z0-9_-]+)/.exec(rest);
      if (!m || el.id !== m[1]) return false;
      rest = rest.slice(m[0].length);
    } else if (rest[0] === '.') {
      const m = /^\.([a-zA-Z0-9_-]+)/.exec(rest);
      if (!m || !el.classList.contains(m[1])) return false;
      rest = rest.slice(m[0].length);
    } else if (rest[0] === '[') {
      const m = /^\[([^=\]]+)(?:=["']?([^"'\]]+)["']?)?\]/.exec(rest);
      if (!m) return false;
      const k = m[1], val = m[2];
      const has = k in el.attrs || (k === 'type' && el.type !== undefined);
      if (!has) return false;
      if (val !== undefined && String(k === 'type' ? el.type : el.attrs[k]) !== val) return false;
      rest = rest.slice(m[0].length);
    } else {
      return false;
    }
  }
  return true;
}

export class MockElement {
  constructor(doc, tag = 'div') {
    this._doc = doc;
    this.tagName = String(tag).toUpperCase();
    this.id = '';
    this.type = '';
    this.value = '';
    this.checked = false;
    this.hidden = false;
    this.disabled = false;
    this.title = '';
    this.href = '';
    this.target = '';
    this.rel = '';
    this.textContent = '';
    this.width = 640;
    this.height = 480;
    this.children = [];
    this.parentNode = null;
    this.attrs = {};
    this.dataset = {};
    this.listeners = new Map();
    this.classList = mkClassList(this);
    this.style = {
      display: '',
      setProperty(k, v) { this[k] = v; },
      removeProperty(k) { delete this[k]; },
    };
  }
  get className() { return [...this.classList._set].join(' '); }
  set className(v) {
    this.classList._set.clear();
    for (const c of String(v || '').split(/\s+/)) if (c) this.classList._set.add(c);
  }
  get firstChild() { return this.children[0] || null; }
  setAttribute(k, v) {
    this.attrs[k] = String(v);
    if (k === 'id') { this.id = String(v); this._doc._byId.set(this.id, this); }
    else if (k === 'class') this.className = v;
    else if (k === 'type') this.type = String(v);
  }
  getAttribute(k) {
    if (k === 'id') return this.id;
    return k in this.attrs ? this.attrs[k] : null;
  }
  removeAttribute(k) { delete this.attrs[k]; }
  appendChild(c) {
    if (c.parentNode) c.parentNode.removeChild(c);
    c.parentNode = this;
    this.children.push(c);
    return c;
  }
  removeChild(c) {
    const i = this.children.indexOf(c);
    if (i >= 0) { this.children.splice(i, 1); c.parentNode = null; }
    return c;
  }
  insertBefore(c, ref) {
    if (!ref) return this.appendChild(c);
    const i = this.children.indexOf(ref);
    if (i < 0) {
      throw new DOMException(
        "Failed to execute 'insertBefore' on 'Node': The node before which the new node is to be inserted is not a child of this node.",
        'NotFoundError',
      );
    }
    if (c === ref) return c;
    if (c.parentNode) c.parentNode.removeChild(c);
    const idx = this.children.indexOf(ref);
    c.parentNode = this;
    this.children.splice(idx, 0, c);
    return c;
  }
  contains(node) {
    let cur = node;
    while (cur) {
      if (cur === this) return true;
      cur = cur.parentNode || null;
    }
    return false;
  }
  remove() { if (this.parentNode) this.parentNode.removeChild(this); }
  addEventListener(ev, fn) {
    const arr = this.listeners.get(ev) || [];
    arr.push(fn);
    this.listeners.set(ev, arr);
  }
  removeEventListener(ev, fn) {
    const arr = this.listeners.get(ev);
    if (!arr) return;
    const i = arr.indexOf(fn);
    if (i >= 0) arr.splice(i, 1);
  }
  dispatchEvent(ev) {
    const arr = this.listeners.get(ev.type) || [];
    for (const fn of arr) fn.call(this, ev);
    return true;
  }
  click() { this.dispatchEvent({ type: 'click', target: this, preventDefault() {} }); }
  focus() {}
  select() {}
  setSelectionRange() {}
  getBoundingClientRect() {
    return { width: this.width || 640, height: this.height || 480, left: 0, top: 0, right: this.width || 640, bottom: this.height || 480 };
  }
  getContext(kind) {
    if (kind === '2d') return (this._ctx2d ??= mkCtx2d());
    return null;
  }
  get innerHTML() { return ''; }
  set innerHTML(html) {
    this.children = [];
    const VOID = new Set(['INPUT', 'BR', 'HR', 'IMG', 'META', 'LINK']);
    const stack = [this];
    const re = /<\/?([a-zA-Z0-9]+)([^>]*)>/g;
    let m;
    while ((m = re.exec(String(html || '')))) {
      const full = m[0], tag = m[1].toUpperCase(), attrStr = m[2];
      if (full.startsWith('</')) {
        if (stack.length > 1) stack.pop();
        continue;
      }
      const el = new MockElement(this._doc, tag);
      for (const am of attrStr.matchAll(/([a-zA-Z0-9_-]+)(?:=["']([^"']*)["'])?/g)) {
        el.setAttribute(am[1], am[2] ?? '');
      }
      stack[stack.length - 1].appendChild(el);
      if (!VOID.has(tag) && !attrStr.trim().endsWith('/')) stack.push(el);
    }
  }
  querySelectorAll(sel) {
    const raw = String(sel).trim();
    if (raw.startsWith(':scope')) {
      const rest = raw.slice(6).trim();
      if (rest.startsWith('>')) {
        const sub = rest.slice(1).trim();
        return this.children.filter((ch) => matchSimple(ch, sub));
      }
    }
    const parts = raw.split(/\s+/);
    const out = [];
    const walk = (node, idx) => {
      for (const ch of node.children) {
        if (matchSimple(ch, parts[idx])) {
          if (idx === parts.length - 1) out.push(ch);
          else walk(ch, idx + 1);
        }
        walk(ch, idx);
      }
    };
    walk(this, 0);
    return out;
  }
  querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
}

export function installMockEnv() {
  const doc = {
    _byId: new Map(),
    documentElement: null,
    body: null,
    createElement(tag) { return new MockElement(doc, tag); },
    getElementById(id) {
      let el = doc._byId.get(id);
      if (!el) {
        el = new MockElement(doc, 'div');
        el.setAttribute('id', id);
      }
      return el;
    },
    querySelectorAll(sel) { return doc.body.querySelectorAll(sel); },
    querySelector(sel) { return doc.body.querySelector(sel); },
    addEventListener() {},
    removeEventListener() {},
    execCommand() { return false; },
  };
  doc.documentElement = new MockElement(doc, 'html');
  doc.body = new MockElement(doc, 'body');

  const vp0 = doc.createElement('div');
  vp0.setAttribute('id', 'vp0');
  vp0.className = 'vp';
  vp0.innerHTML = '<canvas id="cv"></canvas><div class="vov"><div id="selrect" class="selr"></div><div class="hud"><span id="hudl"></span><span id="hudm"></span><span id="hudr"></span></div></div>';
  const vgrid = doc.getElementById('vgrid');
  vgrid.appendChild(vp0);
  doc.body.appendChild(vgrid);

  const clipboardLog = [];
  globalThis.document = doc;
  globalThis.window = globalThis;
  globalThis.innerWidth = 1200;
  globalThis.innerHeight = 800;
  globalThis.devicePixelRatio = 1;
  globalThis.location = { href: 'https://example.test/fractal-explorer.html', search: '' };
  Object.defineProperty(globalThis, 'navigator', {
    value: {
      hardwareConcurrency: 4,
      clipboard: {
        async writeText(t) { clipboardLog.push(t); return true; },
      },
    },
    configurable: true,
    writable: true,
  });
  globalThis.matchMedia = () => ({ matches: false });
  globalThis.getComputedStyle = () => ({ fontFamily: 'sans-serif' });
  globalThis.requestAnimationFrame = () => 0;
  globalThis.cancelAnimationFrame = () => {};
  globalThis.ImageData = class ImageData {
    constructor(w, h) {
      this.width = w;
      this.height = h;
      this.data = new Uint8ClampedArray(w * h * 4);
    }
  };
  globalThis.fetch = async (input) => {
    const url = input instanceof URL ? input : new URL(String(input));
    if (url.protocol === 'file:') {
      const text = fs.readFileSync(url, 'utf8');
      return { ok: true, status: 200, text: async () => text, json: async () => JSON.parse(text) };
    }
    throw new Error('Unexpected fetch in test: ' + url);
  };
  const winListeners = new Map();
  globalThis.window.addEventListener = (ev, fn) => {
    const arr = winListeners.get(ev) || [];
    arr.push(fn);
    winListeners.set(ev, arr);
  };
  globalThis.window.removeEventListener = (ev, fn) => {
    const arr = winListeners.get(ev);
    if (!arr) return;
    const i = arr.indexOf(fn);
    if (i >= 0) arr.splice(i, 1);
  };
  globalThis.window.dispatchEvent = (ev) => {
    const t = typeof ev === 'string' ? ev : ev?.type;
    for (const fn of winListeners.get(t) || []) fn.call(globalThis.window, ev);
    return true;
  };
  return { doc, clipboardLog };
}
