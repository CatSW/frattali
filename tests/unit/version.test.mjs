/**
 * tests/unit/version.test.mjs — test Node di js/core/version.js e parita' con fractal-explorer.html
 */
import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {APP_VERSION, APP_VERSION_SHORT, GUIDE_URL} from '../../js/core/version.js';

test('versione e URL guida coerenti con fractal-explorer.html', () => {
  assert.match(APP_VERSION, /^\d+\.\d+\.\d+$/);
  assert.match(APP_VERSION_SHORT, /^\d+\.\d+(?:\.\d+)?$/);
  assert.match(GUIDE_URL, /^https:\/\/github\.com\/CatSW\/frattali\//);

  const html = fs.readFileSync(new URL('../../fractal-explorer.html', import.meta.url), 'utf8');
  const mVer = /Versione ([0-9.]+) /.exec(html);
  const mGuide = /Guida - Ver\. ([0-9.]+)/.exec(html);
  assert.ok(mVer && mGuide);
  assert.equal(mVer[1], APP_VERSION);
  assert.equal(mGuide[1], APP_VERSION_SHORT);
});