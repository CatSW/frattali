/**
 * tests/unit/trip.test.mjs — test Node di js/trip/trip.js (casi limite ed editor oltre tests/golden-trip.mjs)
 */
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Trip} from '../../js/trip/trip.js';

const mkState = (cx, cy, span, extra = {}) => ({
  v: 1,
  fam: 'mandel',
  layout: '1',
  active: 0,
  views: [{ id: 0, cx: String(cx), cy: String(cy), span, rot: 0 }],
  P: { d: 2 },
  iterBase: 300,
  auto: true,
  qual: 'normale',
  pal: 'pavone',
  mode: 'smooth',
  inmode: 'flat',
  incol: '#000000',
  dens: 1,
  off: 0,
  glow: 1,
  light: 0.85,
  az: 135,
  el: 45,
  relief: 8,
  shin: 40,
  irid: 0.15,
  ...extra,
});

test('viaggio vuoto e singola tappa: where, duration e travelToState', () => {
  const b = mkState(-0.6, 0, 2.7);
  const empty = Trip.create(b, 'Vuoto');
  assert.equal(Trip.duration(empty), 0);
  assert.equal(Trip.where(empty, 0).fase, 'vuoto');
  const s0 = Trip.travelToState(empty, 0);
  assert.deepEqual(s0, b);
  assert.notEqual(s0, empty.base);

  Trip.addTappa(empty, b, 'Solo');
  assert.equal(Trip.duration(empty), 0.5);
  assert.equal(Trip.where(empty, 0.25).fase, 'pausa');
  assert.equal(Trip.where(empty, 10).fase, 'fine');
});

test('editor tappe: insert, duplicate, remove(0), move(0), update, setField', () => {
  const sA = mkState(-0.6, 0, 2.7);
  const sB = mkState(-0.75, 0.1, 0.1);
  const sC = mkState(0.3, 0.01, 0.05);
  const trip = Trip.create(sA, 'Ed');
  Trip.addTappa(trip, sA, 'A');
  Trip.addTappa(trip, sB, 'B');
  Trip.insertTappa(trip, 2, sC, 'C');
  assert.deepEqual(trip.tappe.map(t => t.nome), ['A', 'B', 'C']);

  Trip.duplicateTappa(trip, 0);
  assert.equal(trip.tappe[1].nome, 'A (copia)');
  assert.ok(trip.tappe[1].durata > 0);

  // Rimozione tappa 0 -> la nuova tappa 0 diventa la base e ha durata 0
  Trip.removeTappa(trip, 0);
  assert.equal(trip.tappe[0].durata, 0);

  // Spostamento alla posizione 0 ricalcola base e forza durata 0
  Trip.moveTappa(trip, 2, 0);
  assert.equal(trip.tappe[0].nome, 'C');
  assert.equal(trip.tappe[0].durata, 0);
  assert.equal(trip.base.views[0].cx, '0.3');

  // Fuori intervallo: no-op
  Trip.moveTappa(trip, 0, 99);
  assert.equal(trip.tappe[0].nome, 'C');

  // updateTappa su 0 aggiorna base
  Trip.updateTappa(trip, 0, mkState(-1.2, 0.4, 1.5));
  assert.equal(trip.base.views[0].cx, '-1.2');

  // setField clamping e validazione
  Trip.setField(trip, 0, 'durata', 10);
  assert.equal(trip.tappe[0].durata, 0); // prima tappa resta 0
  Trip.setField(trip, 1, 'durata', 9999);
  assert.equal(trip.tappe[1].durata, 600);
  Trip.setField(trip, 1, 'pausa', -5);
  assert.equal(trip.tappe[1].pausa, 0);
  Trip.setField(trip, 1, 'nome', '  ' + 'x'.repeat(100));
  assert.equal(trip.tappe[1].nome.length, 80);
  Trip.setField(trip, 1, 'easing', 'inesistente');
  assert.equal(trip.tappe[1].easing, 'inOutCubic');
});

test('normalize / fromJSON / compact: errori e roundtrip', () => {
  assert.equal(Trip.fromJSON('{').ok, false);
  assert.equal(Trip.normalize(null).ok, false);
  assert.equal(Trip.normalize({ v: 2 }).ok, false);
  assert.equal(Trip.normalize({ v: 1, base: {}, tappe: [] }).ok, false);
  assert.equal(Trip.normalize({ v: 1, base: mkState(0, 0, 3), tappe: 'no' }).ok, false);
  const tooMany = Array.from({ length: 201 }, () => ({}));
  assert.equal(Trip.normalize({ v: 1, base: mkState(0, 0, 3), tappe: tooMany }).ok, false);

  const t = Trip.create(mkState(-0.6, 0, 2.7), 'Compact');
  Trip.addTappa(t, mkState(-0.6, 0, 2.7));
  Trip.addTappa(t, mkState(-0.7, 0.1, 0.5));
  const c = Trip.compact(t);
  assert.equal(c.videoConfig, undefined);
  const r = Trip.fromJSON(JSON.stringify(c));
  assert.equal(r.ok, true);
  assert.deepEqual(r.trip.videoConfig, Trip.DEF_VIDEO);
  assert.equal(r.trip.tappe[1].rotta, 'ottimale');
});

test('encode / decode: roundtrip compresso d., non compresso j., Unicode e errori', async () => {
  const t = Trip.create(mkState(-0.6, 0, 2.7), 'Viaggio π — αβγ');
  Trip.addTappa(t, mkState(-0.6, 0, 2.7), 'Inizio');
  Trip.addTappa(t, mkState(-0.745, 0.112, 0.01), 'Cavallucci');

  const code = await Trip.encode(t);
  assert.ok(code.startsWith('d.') || code.startsWith('j.'));
  const dec = await Trip.decode(code);
  assert.equal(dec.ok, true);
  assert.equal(dec.trip.nome, 'Viaggio π — αβγ');
  assert.equal(dec.trip.tappe.length, 2);

  // Forza prefisso j. (JSON base64url non compresso)
  const raw = new TextEncoder().encode(JSON.stringify(Trip.compact(t)));
  let bin = '';
  for (const b of raw) bin += String.fromCharCode(b);
  const jCode = 'j.' + btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const decJ = await Trip.decode(jCode);
  assert.equal(decJ.ok, true);
  assert.equal(decJ.trip.tappe[1].nome, 'Cavallucci');

  assert.equal((await Trip.decode('x.abc')).ok, false);
  assert.equal((await Trip.decode('d.!!!')).ok, false);
});

test('videoConfig: aspectOf, resDims, normVC e refit', () => {
  assert.ok(Math.abs(Trip.aspectOf({ aspect: '16:9' }) - 16 / 9) < 1e-12);
  assert.deepEqual(Trip.resDims({ aspect: '9:16', resolution: { preset: '1080p' } }), [1080, 1920]);
  assert.deepEqual(Trip.resDims({ aspect: '16:9', resolution: { preset: '720p' } }), [1280, 720]);

  const vc = Trip.normVC({ aspect: 'custom', customRatio: [2, 1], fps: 99, resolution: { preset: '480p' } });
  assert.equal(vc.fps, 30); // invalido -> default
  assert.deepEqual(vc.resolution, { preset: '480p', w: 960, h: 480 });

  const t = Trip.create(mkState(0, 0, 2), 'Refit');
  Trip.addTappa(t, mkState(0, 0, 2));
  Trip.addTappa(t, mkState(0.5, 0, 1));
  const rf = Trip.refit(t, { aspect: '9:16' }, 'contieni');
  // 16:9 -> 9:16: larghezza vecchia / nuova = (16/9) / (9/16) = 256/81
  assert.ok(Math.abs(rf.factor - 256 / 81) < 1e-9);
  assert.ok(Math.abs(t.base.views[0].span - 2 * 256 / 81) < 1e-9);

  const rfH = Trip.refit(t, { aspect: '1:1' }, 'altezza');
  assert.equal(rfH.factor, 1);
});

test('deep zoom: travelToState preserva >50 cifre e pathSamples/arrival coerenti', () => {
  const x0 = '-1.999999999999999999999999999999999999999830053746801787197619539195366376';
  const x1 = '-1.999999999999999999999999999999999999999830053746801787197619539195366380';
  const t = Trip.create(mkState(x0, '0', 1e-65), 'Deep');
  Trip.addTappa(t, mkState(x0, '0', 1e-65));
  Trip.addTappa(t, mkState(x1, '0', 1e-65));
  Trip.setField(t, 1, 'rotta', 'lineare');
  Trip.setField(t, 1, 'easing', 'lineare');

  assert.equal(Trip.arrival(t, 0), 0);
  assert.equal(Trip.arrival(t, 1), 4.5);

  const mid = Trip.travelToState(t, 2.5);
  assert.ok(mid.views[0].cx.startsWith('-1.9999999999999999999999999999999999999998300537468017871976195391953663'));
  assert.notEqual(mid.views[0].cx, x0);
  assert.notEqual(mid.views[0].cx, x1);

  const ps = Trip.pathSamples(t, 8);
  assert.equal(ps.legs.length, 1);
  assert.equal(ps.legs[0].length, 9);
  assert.equal(ps.centers.length, 2);
});
