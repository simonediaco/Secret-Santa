'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { drawAssignments, pairKey } = require('../lib/draw');

const valid = (ids, map, excl = [], noRecip = true) => {
  assert.strictEqual(map.size, ids.length);
  assert.deepStrictEqual(new Set(map.values()), new Set(ids));
  const banned = new Set(excl.map(([a, b]) => pairKey(a, b)));
  for (const [g, r] of map) {
    assert.notStrictEqual(g, r, 'nessuno estrae sé stesso');
    assert.ok(!banned.has(pairKey(g, r)), 'esclusione rispettata');
    if (noRecip && ids.length > 2) assert.notStrictEqual(map.get(r), g, 'niente scambio reciproco');
  }
};

test('2 persone: scambio reciproco inevitabile', () => {
  const m = drawAssignments([1, 2], []);
  assert.strictEqual(m.get(1), 2);
  assert.strictEqual(m.get(2), 1);
});

test('meno di 2 persone: impossibile', () => {
  assert.strictEqual(drawAssignments([1], []), null);
  assert.strictEqual(drawAssignments([], []), null);
});

test('3..25 persone con coppie escluse, 300 estrazioni', () => {
  for (let n = 3; n <= 25; n++) {
    const ids = Array.from({ length: n }, (_, i) => i + 1);
    const excl = [];
    for (let i = 1; i + 1 <= n && n > 4; i += 2) excl.push([i, i + 1]);   // coppie 1-2, 3-4…
    for (let k = 0; k < 13; k++) valid(ids, drawAssignments(ids, excl), excl);
  }
});

test('vincoli impossibili → null', () => {
  // 3 persone, 1 esclusa con entrambe le altre
  assert.strictEqual(drawAssignments([1, 2, 3], [[1, 2], [1, 3]]), null);
});

test('le 8 persone della famiglia, con 2 coppie', () => {
  const ids = [1, 2, 3, 4, 5, 6, 7, 8];
  const excl = [[1, 2], [7, 8]];
  for (let k = 0; k < 200; k++) valid(ids, drawAssignments(ids, excl), excl);
});

test('casualità: tutti i destinatari possibili compaiono', () => {
  const ids = [1, 2, 3, 4, 5];
  const seen = new Set();
  for (let k = 0; k < 400; k++) seen.add(drawAssignments(ids, []).get(1));
  assert.deepStrictEqual(seen, new Set([2, 3, 4, 5]));
});
