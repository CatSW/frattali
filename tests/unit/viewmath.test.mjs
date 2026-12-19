/**
 * tests/unit/viewmath.test.mjs — test Node di js/lib/viewmath.js
 */
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {hpParse, hpStr, HP_ON_SPAN} from '../../js/lib/bigfix.js';
import {
  screenToWorld, worldToScreen, fitRect, panView,
  hpWanted, viewHP, vMove, viewFromStr, viewStr,
  ptFromScreen, ptToScreen, ptLerp, ptCoord, ptDelta, viewDelta,
  ptFromView, viewFromPt, hpOrbit, deepFamOf, deepLimitMsg, hpSig, profPt,
} from '../../js/lib/viewmath.js';

const near = (a, b, tol = 1e-12) => assert.ok(Math.abs(a - b) <= tol, `${a} != ${b}`);

test('screenToWorld / worldToScreen: centro, angoli e rotazione', () => {
  const v = { cx: -0.6, cy: 0.2, span: 2.0, rot: 0 };
  const W = 800, H = 400;
  assert.deepEqual(screenToWorld(v, W, H, W / 2, H / 2), [-0.6, 0.2]);
  assert.deepEqual(worldToScreen(v, W, H, -0.6, 0.2), [400, 200]);

  // Asse Y schermo verso il basso -> mondo verso l'alto
  const top = screenToWorld(v, W, H, W / 2, 0);
  near(top[0], -0.6);
  near(top[1], 1.2);

  // Roundtrip con rotazione arbitraria
  const vr = { cx: 0.3, cy: -0.4, span: 1.5, rot: Math.PI / 5 };
  const w = screenToWorld(vr, W, H, 173, 289);
  const s = worldToScreen(vr, W, H, w[0], w[1]);
  near(s[0], 173, 1e-9);
  near(s[1], 289, 1e-9);
});

test('fitRect e panView: inquadratura e trascinamento standard e deep zoom', () => {
  const v = { cx: 0, cy: 0, span: 4, rot: 0 };
  const f = fitRect(v, 800, 400, 200, 100, 600, 300);
  near(f.cx, 0);
  near(f.cy, 0);
  near(f.span, 2);

  const p = panView(v, 800, 400, [400, 200], [500, 200]);
  // Spostare il punto al centro verso destra (+100px = +1.0 in mondo) sposta il centro a -1.0
  near(p.cx, -1);
  near(p.cy, 0);

  // Deep zoom pan: mantiene hp e precisione oltre FP64
  const hx = '-1.750000000000000000000000000000000000000000000';
  const dv = viewFromStr(-1.75, 0, 1e-40, hx, '0', 0);
  assert.equal(hpWanted(dv), true);
  const dp = panView(dv, 400, 400, [200, 200], [300, 200]);
  assert.ok(dp.hp);
  const [dx, dy] = viewDelta(dp, dv);
  near(dx, -0.25e-40, 1e-53);
  near(dy, 0, 1e-53);
});

test('viewFromStr, viewStr, viewHP, vMove, hpWanted, hpSig', () => {
  const vLow = viewFromStr('-0.6', '0.1', 2.7, '-0.6', '0.1', 0);
  assert.equal(hpWanted(vLow), false);
  assert.equal(vLow.hp, undefined);
  assert.deepEqual(viewStr(vLow), ['-0.6', '0.1']);
  assert.equal(hpSig(vLow), '');

  const exactX = '-1.99999999999999999999999999999999999999983';
  const vDeep = viewFromStr(-2, 0, 1e-35, exactX, '0', 0);
  assert.equal(hpWanted(vDeep), true);
  assert.ok(vDeep.hp);
  assert.equal(viewStr(vDeep)[0], exactX);
  assert.ok(hpSig(vDeep).startsWith(vDeep.hp.K + ':'));

  // Stringa non valida -> ripiega su double senza hp
  const vBad = viewFromStr(-2, 0, 1e-35, 'non-valido', '0', 0);
  assert.equal(vBad.hp, undefined);
  assert.ok(viewHP(vBad)); // costruito da String(cx)

  // vMove su offset piccolo
  const moved = vMove(vDeep, 2.5e-35, -1.25e-35, 5e-36);
  assert.ok(moved.hp);
  assert.equal(moved.span, 5e-36);
  const [ddx, ddy] = viewDelta(moved, vDeep);
  near(ddx, 2.5e-35, 1e-48);
  near(ddy, -1.25e-35, 1e-48);
  assert.equal(HP_ON_SPAN, 1e-8);
});

test('ptFromScreen, ptToScreen, ptLerp, ptCoord, ptDelta, viewFromPt, profPt', () => {
  const vDeep = viewFromStr(-2, 0, 1e-40, '-1.9999999999999999999999999999999999999998', '0.0', 0);
  const pt = ptFromScreen(vDeep, 400, 400, 300, 100);
  assert.ok(pt.hp);
  const scr = ptToScreen(vDeep, 400, 400, pt);
  near(scr[0], 300, 1e-9);
  near(scr[1], 100, 1e-9);

  const c0 = ptFromView(vDeep);
  const mid = ptLerp(c0, pt, 0.5);
  assert.ok(mid.hp);
  const scrMid = ptToScreen(vDeep, 400, 400, mid);
  near(scrMid[0], 250, 1e-9);
  near(scrMid[1], 150, 1e-9);

  assert.equal(ptCoord(c0, 'x'), '-1.9999999999999999999999999999999999999998');
  const [dx, dy] = ptDelta(pt, c0);
  near(dx, 0.25e-40, 1e-53);
  near(dy, 0.25e-40, 1e-53);

  const rebuilt = viewFromPt(mid, 1e-40, 0);
  assert.ok(rebuilt.hp);
  const prof = { ax: c0.x, ay: c0.y, ahp: c0.hp, bx: pt.x, by: pt.y, bhp: pt.hp };
  assert.equal(profPt(prof, 'a').hp, c0.hp);
  assert.equal(profPt(prof, 'b').hp, pt.hp);
});

test('hpOrbit: orbita limitata e di fuga per Mandelbrot e Julia', () => {
  const K = 40;
  const h0 = { x: hpParse('0', K), y: hpParse('0', K), K };
  const orb0 = hpOrbit(h0, 10);
  assert.equal(orb0.esc, false);
  assert.equal(orb0.n, 10);
  assert.equal(orb0.zr[9], 0);

  // z0=0 -> z1=2 -> z2=6 -> z3=38 -> z4=1446 (|z|^2 > 1e6 -> n=5)
  const h2 = { x: hpParse('2', K), y: hpParse('0', K), K };
  const orb2 = hpOrbit(h2, 10);
  assert.equal(orb2.esc, true);
  assert.equal(orb2.n, 5);

  // Julia c = -1, z0 = 0 -> 0 -> -1 -> 0 -> -1
  const jc = { x: hpParse('-1', K), y: hpParse('0', K), K };
  const orbJ = hpOrbit(h0, 6, jc, h0);
  assert.equal(orbJ.esc, false);
  assert.equal(orbJ.zr[0], 0);
  assert.equal(orbJ.zr[1], -1);
  assert.equal(orbJ.zr[2], 0);
});

test('deepFamOf e deepLimitMsg', () => {
  assert.equal(deepFamOf('mandel', { d: 2 }), true);
  assert.equal(deepFamOf('julia', { d: 2 }), true);
  assert.equal(deepFamOf('mandel', { d: 3 }), false);
  assert.equal(deepFamOf('tricorn', { d: 2 }), false);
  assert.match(deepLimitMsg('zoom'), /1e-250/);
  assert.match(deepLimitMsg('load', 1e-280), /superato/);
});
