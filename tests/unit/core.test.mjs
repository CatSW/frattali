/**
 * tests/unit/core.test.mjs — test Node di js/core/core.js
 */
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {RT, paramDefOf, S, PHM, hist} from '../../js/core/core.js';
import {FAM, PARAMDEF, PARAMDEF_STRANGE_D} from '../../js/data/families.js';

test('S iniziale coerente con contratto e regressione d=2', () => {
  assert.equal(S.fam, 'mandel');
  assert.equal(S.pal, 'pavone');
  assert.equal(S.mode, 'smooth');
  assert.equal(S.inmode, 'flat');
  assert.equal(S.incol, '#000000');
  assert.equal(S.src, 'iter');
  assert.deepEqual(S.nw, {});
  assert.deepEqual(PHM, { final: 1, stripe: 2, mean: 3 });
  assert.equal(typeof RT, 'object');
  assert.ok(Array.isArray(hist));

  // Regressione 1.17.0: d non deve restare 0.7 fuori da strange
  assert.equal(S.P.mandel.d, 2);
  assert.equal(S.P.julia.d, 2);
  assert.equal(S.P.tricorn.d, 2);
  assert.equal(S.P.strange.d, 0.7);
  assert.equal(S.P.phoenix.cr, 0.56667);
  assert.deepEqual(S.P.bif, { axis: 0, guides: 1 });
  assert.deepEqual(S.P.geo, { fig: 0, ang: 45, niter: 5 });

  for (const f of Object.keys(FAM)) {
    assert.ok(S.P[f], `manca S.P.${f}`);
    assert.equal(S.iterBase[f], FAM[f].iter);
  }
});

test('paramDefOf: d dipende dalla famiglia', () => {
  assert.equal(paramDefOf('d', 'mandel'), PARAMDEF.d);
  assert.equal(paramDefOf('d', 'julia'), PARAMDEF.d);
  assert.equal(paramDefOf('d', 'strange'), PARAMDEF_STRANGE_D);
  const prev = S.fam;
  try {
    S.fam = 'strange';
    assert.equal(paramDefOf('d'), PARAMDEF_STRANGE_D);
    S.fam = 'mandel';
    assert.equal(paramDefOf('d'), PARAMDEF.d);
  } finally {
    S.fam = prev;
  }
});
