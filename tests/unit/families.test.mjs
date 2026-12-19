/**
 * tests/unit/families.test.mjs — invarianti strutturali di js/data/families.js
 */
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {FAM, POLYS, IFSS, PARAMDEF, PARAMDEF_STRANGE_D} from '../../js/data/families.js';

test('FAM: codici unici, viste valide, parametri definiti, preset non vuoti', () => {
  const codes = new Set();
  for (const [key, f] of Object.entries(FAM)) {
    assert.equal(typeof f.name, 'string');
    assert.ok(f.name.length > 0);
    assert.ok(Number.isInteger(f.code), `${key}.code`);
    assert.equal(codes.has(f.code), false, `codice duplicato ${f.code}`);
    codes.add(f.code);

    assert.ok(f.view && Number.isFinite(f.view.cx) && Number.isFinite(f.view.cy) && f.view.span > 0, `${key}.view`);
    assert.ok(Number.isInteger(f.iter) && f.iter >= 0, `${key}.iter`);
    assert.equal(typeof f.txt, 'string');
    assert.ok(f.txt.length > 0);
    assert.ok(f.caps && f.caps.grid === f.axes, `${key}: caps.grid != axes`);

    for (const pk of f.params) {
      const def = (pk === 'd' && key === 'strange') ? PARAMDEF_STRANGE_D : PARAMDEF[pk];
      assert.ok(def, `${key}: parametro ${pk} mancante in PARAMDEF`);
      if (def.options) {
        assert.ok(Array.isArray(def.options) && def.options.length > 0);
      } else {
        assert.ok(Number.isFinite(def.min) && Number.isFinite(def.max) && def.min < def.max && def.step > 0);
      }
    }

    assert.ok(Array.isArray(f.presets) && f.presets.length > 0, `${key}.presets`);
    for (const pr of f.presets) {
      assert.equal(typeof pr.name, 'string');
      if (pr.view) assert.ok(pr.view.span > 0, `${key} preset ${pr.name}`);
    }
  }
});

test('POLYS e IFSS: polinomi/trascendenti e mappe affini validi', () => {
  assert.ok(POLYS.length >= 13);
  for (const p of POLYS) {
    assert.equal(typeof p.name, 'string');
    if (p.c) {
      assert.ok(Array.isArray(p.c) && p.c.length >= 2 && p.c[0] !== 0);
      assert.ok(p.c.every(Number.isFinite));
    } else {
      assert.ok(Number.isInteger(p.trans) && p.trans >= 0);
    }
  }

  assert.ok(IFSS.length >= 5);
  for (const ifs of IFSS) {
    assert.equal(typeof ifs.name, 'string');
    assert.ok(Array.isArray(ifs.m) && ifs.m.length >= 2);
    let pSum = 0;
    for (const row of ifs.m) {
      assert.equal(row.length, 7);
      assert.ok(row.every(Number.isFinite));
      assert.ok(row[6] > 0);
      pSum += row[6];
    }
    assert.ok(Math.abs(pSum - 1) < 1e-6, `${ifs.name}: somma probabilita' ${pSum}`);
  }
});
