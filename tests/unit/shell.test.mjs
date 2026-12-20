import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { installMockEnv } from './_env.mjs';

const { doc } = installMockEnv();
const { wire_ui_shell } = await import('../../js/ui/shell.js');

function buildShellDom(uiMode = 'wide') {
  doc._byId.clear();
  doc.body.children = [];
  doc.documentElement.setAttribute('data-ui', uiMode);

  const wrap = doc.createElement('div');
  wrap.className = 'wrap';
  const head = doc.createElement('div');
  head.className = 'head';
  const guide = doc.createElement('a');
  guide.setAttribute('id', 'guide');
  guide.innerHTML = '<span>Guida - Ver. 2.2</span>';
  head.appendChild(guide);
  wrap.appendChild(head);

  const lede = doc.createElement('p');
  lede.className = 'lede';
  lede.textContent = 'Intro';
  wrap.appendChild(lede);

  const app = doc.createElement('div');
  app.setAttribute('id', 'app');
  app.className = 'app';
  const left = doc.createElement('div');

  const legend = doc.createElement('div');
  legend.setAttribute('id', 'legend');
  legend.innerHTML = '<canvas id="lgbar" width="512" height="12"></canvas><div id="lgmk"></div><div id="lgticks"></div><div id="lgin"><span id="lgsw"></span><span id="lgint"></span></div><p id="lgcap"></p>';
  left.appendChild(legend);

  const barwrap = doc.createElement('div');
  barwrap.setAttribute('id', 'barwrap');
  barwrap.className = 'barwrap';

  const bar = doc.createElement('div');
  bar.setAttribute('id', 'mainbar');
  bar.className = 'bar';
  for (const id of ['reset', 'back', 'zoomarea']) {
    const b = doc.createElement('button');
    b.setAttribute('id', id);
    bar.appendChild(b);
  }
  const seg = doc.createElement('span');
  seg.className = 'seg';
  bar.appendChild(seg);
  for (const id of ['frames', 'grid', 'anim', 'morebtn']) {
    const b = doc.createElement('button');
    b.setAttribute('id', id);
    bar.appendChild(b);
  }
  barwrap.appendChild(bar);

  const more = doc.createElement('div');
  more.setAttribute('id', 'morepanel');
  more.className = 'bar morepanel';
  more.hidden = true;
  for (const id of ['pick', 'profile', 'profclear', 'profcenter', 'profgraf', 'save', 'ptog', 'sharestate']) {
    const b = doc.createElement('button');
    b.setAttribute('id', id);
    more.appendChild(b);
  }
  barwrap.appendChild(more);
  left.appendChild(barwrap);

  const status = doc.createElement('p');
  status.setAttribute('id', 'status');
  left.appendChild(status);

  const infopanel = doc.createElement('div');
  infopanel.setAttribute('id', 'infopanel');
  infopanel.innerHTML = '<div id="lgtxt"></div><p id="famtxt"></p>';
  left.appendChild(infopanel);
  app.appendChild(left);

  const panel = doc.createElement('div');
  panel.className = 'panel';
  for (const k of ['f', 'c', 'l']) {
    const card = doc.createElement('div');
    card.setAttribute('id', 'card-' + k);
    card.className = 'card';
    const ctog = doc.createElement('button');
    ctog.setAttribute('id', 'ctog-' + k);
    ctog.setAttribute('aria-expanded', k === 'f' ? 'true' : 'false');
    card.appendChild(ctog);
    const cbody = doc.createElement('div');
    cbody.setAttribute('id', 'cbody-' + k);
    cbody.className = 'cbody';
    if (k === 'l') {
      const note = doc.createElement('p');
      note.className = 'note';
      cbody.appendChild(note);
    }
    card.appendChild(cbody);
    panel.appendChild(card);
  }
  app.appendChild(panel);
  wrap.appendChild(app);
  doc.body.appendChild(wrap);
  return { bar, more };
}

test('fractal-explorer.html ha favicon inline e struttura #mainbar/#morebtn coerente', () => {
  const html = fs.readFileSync(new URL('../../fractal-explorer.html', import.meta.url), 'utf8');
  assert.match(html, /<link\s+rel="icon"\s+type="image\/svg\+xml"\s+href="data:image\/svg\+xml,/i);
  const barIdx = html.indexOf('id="mainbar"');
  const moreBtnIdx = html.indexOf('id="morebtn"');
  const morePanIdx = html.indexOf('id="morepanel"');
  assert.ok(barIdx > 0 && moreBtnIdx > barIdx && morePanIdx > moreBtnIdx);
});

test('MockElement.insertBefore lancia NotFoundError se ref non è figlio', () => {
  const p = doc.createElement('div');
  const a = doc.createElement('span');
  const alien = doc.createElement('span');
  assert.throws(() => p.insertBefore(a, alien), { name: 'NotFoundError' });
});

test('wire_ui_shell gestisce transizioni wide <-> compact <-> short e ref mancante senza NotFoundError', () => {
  const { bar, more } = buildShellDom('wide');
  wire_ui_shell();

  const moreBtn = doc.getElementById('morebtn');
  assert.equal(doc.getElementById('frames').parentNode, bar);
  assert.equal(doc.getElementById('pick').parentNode, more);
  assert.equal(moreBtn.parentNode, bar);

  doc.documentElement.setAttribute('data-ui', 'compact');
  window.dispatchEvent({ type: 'uimode' });
  assert.equal(doc.getElementById('frames').parentNode, doc.getElementById('tools'));

  doc.documentElement.setAttribute('data-ui', 'short');
  window.dispatchEvent({ type: 'uimode' });
  assert.equal(doc.getElementById('grid').parentNode, doc.getElementById('tools'));

  // Simula #morebtn rimosso o spostato altrove: applyMode non deve lanciare NotFoundError
  moreBtn.remove();
  doc.documentElement.setAttribute('data-ui', 'wide');
  assert.doesNotThrow(() => window.dispatchEvent({ type: 'uimode' }));
  assert.equal(doc.getElementById('frames').parentNode, bar);
});
