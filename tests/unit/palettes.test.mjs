/**
 * tests/unit/palettes.test.mjs — invarianti strutturali di js/data/palettes.js
 */
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PALS, STYLES} from '../../js/data/palettes.js';

const HEX_RE = /^#[0-9a-fA-F]{6}$/;

test('PALS: colori esadecimali validi e posizioni crescenti dove presenti', () => {
  assert.ok(PALS.custom && PALS.custom.c.length === 5);
  for (const [k, p] of Object.entries(PALS)) {
    assert.equal(typeof p.name, 'string');
    assert.ok(Array.isArray(p.c) && p.c.length >= 2, `${k}.c`);
    for (const c of p.c) assert.match(c, HEX_RE, `${k}: ${c}`);
    if (p.pos) {
      assert.equal(p.pos.length, p.c.length, `${k}.pos.length`);
      for (let i = 0; i < p.pos.length; i++) {
        assert.ok(p.pos[i] >= 0 && p.pos[i] < 1, `${k}.pos[${i}]`);
        if (i > 0) assert.ok(p.pos[i] > p.pos[i - 1], `${k}.pos non crescente`);
      }
    }
  }
});

test('STYLES: ogni stile punta a palette, modi e parametri validi', () => {
  const MODES = new Set(['smooth', 'equal', 'neon', 'stalk']);
  const INMODES = new Set(['flat', 'tp', 'tx']);
  for (const [k, st] of Object.entries(STYLES)) {
    assert.equal(typeof st.name, 'string');
    assert.ok(PALS[st.pal], `${k}.pal (${st.pal}) inesistente`);
    assert.ok(MODES.has(st.mode), `${k}.mode`);
    assert.ok(INMODES.has(st.inmode), `${k}.inmode`);
    for (const nk of ['dens', 'light', 'relief', 'shin', 'irid']) {
      assert.ok(Number.isFinite(st[nk]), `${k}.${nk}`);
    }
  }
});
