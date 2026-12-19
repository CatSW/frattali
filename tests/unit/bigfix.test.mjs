/**
 * tests/unit/bigfix.test.mjs — test Node di js/lib/bigfix.js
 */
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {
  HP_BIG, DEEP_S, HP_ON_SPAN, DEEP_MIN_SPAN, DEEP_ITER_MAX, DEEP_ITER_SPAN,
  p10, hpK, hpParse, hpStr, hpNum, hpFromDouble, hpRes, hpDiff, hpFmt,
} from '../../js/lib/bigfix.js';

test('costanti deep zoom e p10', () => {
  assert.equal(HP_BIG, true);
  assert.equal(DEEP_S, 1e-13);
  assert.equal(HP_ON_SPAN, 1e-8);
  assert.equal(DEEP_MIN_SPAN, 1e-250);
  assert.equal(DEEP_ITER_MAX, 100000);
  assert.equal(DEEP_ITER_SPAN, 1e-10);
  assert.equal(p10(0), 1n);
  assert.equal(p10(6), 1000000n);
  assert.equal(p10(40), 10n ** 40n);
  assert.equal(p10(40), p10(40));
});

test('hpK: scala con -log10(span) + 28 con minimo 40', () => {
  assert.equal(hpK(1), 40);
  assert.equal(hpK(1e-5), 40);
  assert.equal(hpK(0), 40);
  assert.equal(hpK(-1), 40);
  assert.equal(hpK(1e-30), 58);
  assert.equal(hpK(1e-100), 128);
});

test('hpParse e hpStr: decimali, segni Unicode, virgola, notazione scientifica, invalidi', () => {
  assert.equal(hpParse('0', 10), 0n);
  assert.equal(hpParse('1.25', 4), 12500n);
  assert.equal(hpParse('−1,5', 4), -15000n);
  assert.equal(hpParse('+.5', 4), 5000n);
  assert.equal(hpParse('1.23e-2', 6), 12300n);
  assert.equal(hpParse('-2.5E2', 2), -25000n);
  assert.equal(hpParse('1.123456', 4), 11234n); // troncamento oltre K

  assert.equal(hpParse('', 10), null);
  assert.equal(hpParse('abc', 10), null);
  assert.equal(hpParse('.', 10), null);
  assert.equal(hpParse('1e2500', 10), null);
  assert.equal(hpParse('1' + '0'.repeat(4005), 10), null);

  assert.equal(hpStr(0n, 10), '0');
  assert.equal(hpStr(-1n, 4), '-0.0001');
  assert.equal(hpStr(12500n, 4), '1.25');
  assert.equal(hpStr(-15000n, 4), '-1.5');
});

test('hpNum e hpFromDouble: conversione double <-> BigInt scalato', () => {
  const K = 40;
  const v = hpParse('-1.75487766624669276', K);
  assert.ok(Math.abs(hpNum(v, K) - (-1.75487766624669276)) < 1e-15);
  assert.equal(hpFromDouble(0, K), 0n);
  assert.equal(hpFromDouble(NaN, K), 0n);
  assert.equal(hpFromDouble(Infinity, K), 0n);
  const b = hpFromDouble(0.125, K);
  assert.equal(hpStr(b, K), '0.125');
});

test('hpRes e hpDiff: riscalamento e sottrazione precisa a zoom profondo', () => {
  const a = { x: hpParse('1.234567890123456789012345678901234567890199', 42), y: hpParse('-0.5', 42), K: 42 };
  assert.equal(hpRes(a, 42), a);
  const up = hpRes(a, 50);
  assert.equal(up.K, 50);
  assert.equal(up.x, a.x * p10(8));
  const down = hpRes(a, 40);
  assert.equal(down.K, 40);
  assert.equal(hpStr(down.x, 40), '1.2345678901234567890123456789012345678901');

  // Due punti identici per 40 cifre e diversi solo alla 41a/42a cifra
  const K = 60;
  const base = '1.9999999999999999999999999999999999999999';
  const pA = { x: hpParse(base + '25', K), y: hpParse('-0.5', K), K };
  const pB = { x: hpParse(base + '00', K), y: hpParse('-0.5', K), K };
  const [dx, dy] = hpDiff(pA, pB);
  assert.ok(Math.abs(dx - 2.5e-41) < 1e-53, `dx=${dx}`);
  assert.equal(dy, 0);
});

test('hpFmt: formattazione italiana troncata', () => {
  const K = 20;
  assert.equal(hpFmt(hpParse('-1.234567', K), K, 4), '−1,2345');
  assert.equal(hpFmt(hpParse('3', K), K, 4), '3');
});
