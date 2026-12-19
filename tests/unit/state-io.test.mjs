/**
 * tests/unit/state-io.test.mjs — test Node di js/state/state-io.js (roundtrip, clamping, Newton, ?s=)
 */
import test, {beforeEach, afterEach} from 'node:test';
import assert from 'node:assert/strict';
import {installMockEnv} from './_env.mjs';

const {clipboardLog} = installMockEnv();
const {$, RT, S, hist} = await import('../../js/core/core.js');
const {FAM} = await import('../../js/data/families.js');
const {PALS} = await import('../../js/data/palettes.js');
const {buildLUT} = await import('../../js/color/color.js');
const {buildColorUI, applyCaps, setFam, syncColorUI} = await import('../../js/ui/params.js');
const {setActive, syncLayoutUI} = await import('../../js/view/layout.js');
const {Viewport} = await import('../../js/view/viewport.js');
const {VPS} = await import('../../js/view/views.js');
const {getState, applyState, fromB64url, showMsg, wire_state_state_io} = await import('../../js/state/state-io.js');

buildColorUI();
wire_state_state_io();

function resetAppState() {
  clearTimeout(applyState._tm);
  clearTimeout(showMsg._tm);
  clearTimeout(RT.renderPending);
  clipboardLog.length = 0;
  RT.queue.length = 0;
  hist.length = 0;
  while (VPS.length > 0) {
    const v = VPS.pop();
    v.destroy();
  }
  const vp0 = document.createElement('div');
  vp0.setAttribute('id', 'vp0');
  vp0.className = 'vp';
  vp0.innerHTML = '<canvas id="cv"></canvas><div class="vov"><div id="selrect" class="selr"></div><div class="hud"><span id="hudl"></span><span id="hudm"></span><span id="hudr"></span></div></div>';
  $('vgrid').appendChild(vp0);
  const vp = new Viewport(0, vp0, FAM.mandel.view);
  VPS.push(vp);
  setActive(vp);
  syncLayoutUI();

  Object.assign(S, {
    fam: 'mandel', auto: true, qual: 'normale', pal: 'pavone', mode: 'smooth', inmode: 'flat',
    incol: '#000000', dens: 1, off: 0, glow: 1, light: 0.85, az: 135, el: 45, relief: 8, shin: 40, irid: 0.15,
    pick: false, anim: false, grid: false, src: 'iter', alpha: 1, stripeS: 5, levels: 0, nw: {}, jc: null,
  });
  for (const f in FAM) {
    S.P[f] = { d: 2, cr: -0.7269, ci: 0.1889, qr: -0.5, qi: 0, ar: 1, ai: 0, n: 3, poly: 0, ifs: 0, v: 0, jul: 0, a0: 1, a1: 0, var: 0, a: -1.4, b: 1.6, c: 1 };
    S.iterBase[f] = FAM[f].iter;
  }
  S.P.strange = { var: 0, a: -1.4, b: 1.6, c: 1, d: 0.7 };
  S.P.bif = { axis: 0, guides: 1 };
  S.P.geo = { fig: 0, ang: 45, niter: 5 };
  S.P.phoenix.cr = 0.56667;
  S.P.phoenix.ci = 0;
  PALS.custom.c = ['#0b3d2e', '#2fa36b', '#f2c14e', '#7b2d8e', '#0d1b4f'];

  setFam('mandel');
  syncColorUI();
  buildLUT();
  applyCaps();
}

beforeEach(resetAppState);
afterEach(() => {
  clearTimeout(applyState._tm);
  clearTimeout(showMsg._tm);
  clearTimeout(RT.renderPending);
});

test('getState / applyState: roundtrip completo (palette custom, fase, griglia, multivista, profilo, deep zoom)', () => {
  const target = {
    v: 1,
    fam: 'julia',
    layout: '2',
    active: 1,
    views: [
      { id: 0, cx: '0.1', cy: '-0.2', span: 2.5, rot: 0 },
      { id: 1, cx: '1.2765819494559259200108923723127381391741040544', cy: '-0.4796660548973277933130797237168852779589319918', span: 1e-35, rot: 0 },
    ],
    P: { ...S.P.julia, d: 2, cr: -0.123, ci: 0.745 },
    chp: ['-0.12300000000000000000000001', '0.74500000000000000000000002'],
    iterBase: 500,
    auto: false,
    qual: 'alta',
    pal: 'custom',
    custom: ['#112233', '#445566', '#778899', '#aabbcc', '#ddeeff'],
    mode: 'neon',
    inmode: 'tp',
    incol: '#102030',
    dens: 2.5,
    off: 0.25,
    glow: 1.8,
    light: 0.6,
    az: 210,
    el: 35,
    relief: 12,
    shin: 80,
    irid: 0.3,
    grid: true,
    src: 'stripe',
    alpha: 0.65,
    stripeS: 9,
    profile: { view: 0, a: ['-0.5', '0.1'], b: ['0.4', '-0.3'] },
  };

  assert.equal(applyState(target), true);
  const got = getState();
  assert.deepEqual(got, target);
});

test('applyState: rifiuta stati invalidi e applica clamping su parametri e colori', () => {
  assert.equal(applyState(null), false);
  assert.equal(applyState({ v: 2, fam: 'mandel' }), false);
  assert.equal(applyState({ v: 1, fam: 'inesistente' }), false);

  const ok = applyState({
    v: 1,
    fam: 'mandel',
    views: [{ id: 0, cx: '-2', cy: '0', span: 1e-300 }], // d=99 != 2: deepFamOf false
    P: { d: 99 }, // max 8
    iterBase: 999999, // max 50000
    pal: 'sconosciuta',
    mode: 'nonvalido',
    incol: 'not-hex',
    dens: 99,
    off: -5,
    glow: 0.01,
    light: 5,
    az: 700,
    el: 1,
    relief: 100,
    shin: 0,
    irid: 2,
    src: 'final',
    levels: 2,
    alpha: 5,
  });
  assert.equal(ok, true);
  let st = getState();
  assert.equal(st.P.d, 8);
  assert.equal(st.iterBase, 50000);
  assert.equal(st.pal, 'pavone');
  assert.equal(st.mode, 'smooth');
  assert.equal(st.incol, '#000000');
  assert.equal(st.dens, 10);
  assert.equal(st.off, 0);
  assert.equal(st.glow, 0.2);
  assert.equal(st.light, 1);
  assert.equal(st.az, 360);
  assert.equal(st.el, 10);
  assert.equal(st.relief, 30);
  assert.equal(st.shin, 2);
  assert.equal(st.irid, 0.6);
  assert.equal(st.levels, 2);
  assert.equal(st.alpha, undefined); // clamped a 1 -> omesso da getState

  // Clamping span deep zoom per Mandelbrot d=2 oltre DEEP_MIN_SPAN (1e-250)
  assert.equal(applyState({
    v: 1,
    fam: 'mandel',
    P: { d: 2 },
    views: [{ id: 0, cx: '-2', cy: '0', span: 1e-300 }],
  }), true);
  st = getState();
  assert.equal(st.views[0].span, 1e-250);
});

test('applyState / getState: blocco opzionale newton (fn, a, soglie, colori, omissione default)', () => {
  assert.equal(applyState({
    v: 1,
    fam: 'newton',
    views: [{ id: 0, cx: '0', cy: '0', span: 4 }],
    newton: {
      fn: 'e^z - a',
      a: [1.25, -0.5],
      divergenceRadius: 1e15, // clamp 1e12
      convergenceTolerance: 1e-20, // clamp 1e-12
      minDerivativeThreshold: 1e-10,
      divergenceColor: '#AABBCC',
      singularityColor: '#dc28c8', // default -> omesso
    },
  }), true);

  let st = getState();
  assert.equal(st.P.poly, 11);
  assert.equal(st.P.a0, 1.25);
  assert.equal(st.P.a1, -0.5);
  assert.deepEqual(st.newton, {
    divergenceRadius: 1e12,
    convergenceTolerance: 1e-12,
    minDerivativeThreshold: 1e-10,
    divergenceColor: '#aabbcc',
  });

  // Valori di default -> blocco newton assente in getState()
  assert.equal(applyState({
    v: 1,
    fam: 'newton',
    newton: {
      fn: 'z⁴ − 1',
      divergenceRadius: 1e6,
      convergenceTolerance: 1e-6,
      minDerivativeThreshold: 1e-14,
      divergenceColor: '#dc1e1e',
    },
  }), true);
  st = getState();
  assert.equal(st.P.poly, 1);
  assert.equal(st.newton, undefined);
});

test('fromB64url e roundtrip completo query ?s= via pulsante Condividi', async () => {
  assert.equal(fromB64url('eyJ2IjoxLCJ0ZXN0IjoieiDCsSAtIDEifQ'), '{"v":1,"test":"z ± - 1"}');
  assert.equal(fromB64url('!!!'), null);

  applyState({
    v: 1,
    fam: 'newton',
    views: [{ id: 0, cx: '0.25', cy: '-0.5', span: 6 }],
    P: { poly: 12, ar: 1.2, ai: -0.1, a0: 0.5, a1: 0.2 },
    newton: { convergenceTolerance: 1e-8, divergenceColor: '#123456' },
    pal: 'scarabeo',
    dens: 1.75,
  });
  const expected = getState();

  $('share').click();
  await new Promise(r => setTimeout(r, 0));
  assert.equal(clipboardLog.length, 1);
  const link = clipboardLog[0];
  const m = /\?s=([^&]+)/.exec(link);
  assert.ok(m, `link ?s= non generato: ${link}`);
  const decoded = fromB64url(decodeURIComponent(m[1]));
  assert.ok(decoded);
  const parsed = JSON.parse(decoded);

  resetAppState();
  assert.equal(applyState(parsed), true);
  assert.deepEqual(getState(), expected);
});
