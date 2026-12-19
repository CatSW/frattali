/**
 * tests/unit/color.test.mjs — test Node di js/color/color.js con mock DOM minimo
 */
import test, {beforeEach} from 'node:test';
import assert from 'node:assert/strict';
import {installMockEnv} from './_env.mjs';

const {doc} = installMockEnv();
const {$, S} = await import('../../js/core/core.js');
const colorMod = await import('../../js/color/color.js');
const {hex, LUTN, LUT, buildLUT, phasePos, newBuf, buildCDF, colorize} = colorMod;

beforeEach(() => {
  Object.assign(S, {
    fam: 'mandel', pal: 'pavone', mode: 'smooth', inmode: 'flat', incol: '#000000',
    dens: 1, off: 0, glow: 1, light: 0, az: 135, el: 45, relief: 8, shin: 40, irid: 0,
    src: 'iter', alpha: 1, stripeS: 5, levels: 0, nw: {},
  });
});

test('hex: conversione RGB normalizzata in [0, 1]', () => {
  assert.deepEqual(hex('#000000'), [0, 0, 0]);
  assert.deepEqual(hex('#ffffff'), [1, 1, 1]);
  const c = hex('#ff8000');
  assert.equal(c[0], 1);
  assert.ok(Math.abs(c[1] - 128 / 255) < 1e-12);
  assert.equal(c[2], 0);
});

test('buildLUT: popola LUT in [0,1], incrementa LUTVER e aggiorna #palprev', () => {
  for (const pal of ['pavone', 'bn', 'ultra']) {
    S.pal = pal;
    const v0 = colorMod.LUTVER;
    buildLUT();
    assert.equal(colorMod.LUTVER, v0 + 1);
    assert.equal(LUT.length, LUTN * 3);
    for (let i = 0; i < LUT.length; i++) {
      assert.ok(Number.isFinite(LUT[i]) && LUT[i] >= 0 && LUT[i] <= 1, `${pal}[${i}]=${LUT[i]}`);
    }
    assert.match($('palprev').style.background, /^linear-gradient\(90deg,/);
  }
  assert.ok(doc.getElementById('palprev'));
});

test('phasePos: mappa u secondo fonte e livelli', () => {
  S.src = 'final';
  S.levels = 2;
  assert.equal(phasePos(0.1, 3), 0.25);
  assert.equal(phasePos(0.8, 3), 0.75);

  S.levels = 0;
  assert.equal(phasePos(0.25, 2.4), 0.5);
  assert.equal(phasePos(0.5, 0.2), 0.5); // max(1, round(dens)) = 1

  S.src = 'stripe';
  assert.ok(Math.abs(phasePos(0.5, 2.5) - 1.25) < 1e-12);
});

test('newBuf e buildCDF: allocazione e CDF monotona in [0, 1]', () => {
  const B = newBuf(4, 2);
  assert.equal(B.mu.length, 8);
  assert.equal(B.kind.length, 8);
  buildCDF(B);
  assert.equal(B.cdf, null); // nessun pixel done

  // Pixel esterni con mu distinti
  for (let i = 0; i < 6; i++) {
    B.done[i] = 1;
    B.kind[i] = 0;
    B.mu[i] = 2 + i * 3;
  }
  B.done[6] = 1; B.kind[6] = 1; // interno: ignorato dalla CDF
  buildCDF(B);
  assert.ok(B.cdf);
  assert.equal(B.cdf.NB, 2048);
  assert.equal(B.cdf.cdf.length, 2049);
  assert.equal(B.cdf.cdf[0], 0);
  assert.ok(Math.abs(B.cdf.cdf[2048] - 1) < 1e-6);
  for (let i = 1; i < B.cdf.cdf.length; i++) {
    assert.ok(B.cdf.cdf[i] >= B.cdf.cdf[i - 1]);
  }
});

test('colorize: interno flat, Newton div/sing, modi esterni, fase e luce', () => {
  buildLUT();
  const B = newBuf(3, 2);
  // Pixel 0: non calcolato -> alpha 0
  // Pixel 1: interno flat (#123456)
  B.done[1] = 1; B.kind[1] = 1;
  // Pixel 2: esterno Mandelbrot
  B.done[2] = 1; B.kind[2] = 0; B.mu[2] = 12.5; B.de[2] = 1.2; B.tx[2] = 0.02; B.ph[2] = 0.3;
  // Pixel 3: altro esterno per gradiente/equalizzazione
  B.done[3] = 1; B.kind[3] = 0; B.mu[3] = 40; B.de[3] = 0.5; B.tx[3] = 0.01; B.ph[3] = 0.7;
  // Pixel 4: Newton divergenza (254)
  B.done[4] = 1; B.kind[4] = 254;
  // Pixel 5: Newton singolarita' (253)
  B.done[5] = 1; B.kind[5] = 253;

  S.incol = '#123456';
  colorize(B);
  assert.ok(B.img && B.cv);
  assert.equal(B.img.data[3], 0);
  assert.deepEqual([...B.img.data.slice(4, 8)], [0x12, 0x34, 0x56, 255]);
  assert.deepEqual([...B.img.data.slice(16, 20)], [220, 30, 30, 255]);
  assert.deepEqual([...B.img.data.slice(20, 24)], [220, 40, 200, 255]);

  // Modi esterno + fase + luce
  buildCDF(B);
  for (const mode of ['smooth', 'equal', 'neon', 'stalk']) {
    S.mode = mode;
    S.src = 'final';
    S.alpha = 0.5;
    S.light = 0.85;
    S.irid = 0.25;
    colorize(B);
    assert.equal(B.img.data[2 * 4 + 3], 255);
    assert.equal(B.img.data[3 * 4 + 3], 255);
  }

  // Colori personalizzati Newton
  S.fam = 'newton';
  S.nw = { divergenceColor: '#010203', singularityColor: '#a0b0c0' };
  colorize(B);
  assert.deepEqual([...B.img.data.slice(16, 20)], [1, 2, 3, 255]);
  assert.deepEqual([...B.img.data.slice(20, 24)], [0xa0, 0xb0, 0xc0, 255]);

  // Ramo IFS (densita')
  S.fam = 'ifs';
  const BI = newBuf(2, 1);
  BI.done.fill(1);
  BI.mu[0] = 0; BI.mu[1] = 10; BI.de[1] = 5; BI.max = 10;
  S.incol = '#abcdef';
  colorize(BI);
  assert.deepEqual([...BI.img.data.slice(0, 4)], [0xab, 0xcd, 0xef, 255]);
  assert.equal(BI.img.data[7], 255);
});
