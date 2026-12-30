// Lazy strategies must not pass on average, or the exercise teaches nothing.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as X from '../lib/exercises.js';

const mean = (f) => Array.from({ length: 200 }, (_, i) => f(i)).reduce((a, b) => a + b) / 200;
for (const id of ['PHY-101', 'PHY-201']) test(`${id}: one pace for every leg does not pass`, () => {
  for (const pace of ['easy', 'steady', 'push']) {
    const m = mean((i) => { const p = X.build(id, i); return X.gradePacing(p, { paces: p.legs.map(() => pace) }).score; });
    assert.ok(m < X.passMark(id), `${pace}: ${m}`);
  }
});
test('ignoring the terrain does not pass level 2', () => {
  for (const id of ['ORI-201', 'ECO-201']) {
    const m = mean((i) => {
      const p = X.build(id, i), flat = { ...p, terrain: p.terrain.map((r) => r.replace(/[^#]/g, '.')), elevation: p.elevation.map(() => '0'.repeat(16)), sensitive: p.sensitive.map(() => '0'.repeat(16)) };
      return X.gradeTerrain(p, { moves: X.solveTerrain(flat).moves }).score;
    });
    assert.ok(m < X.passMark(id), `${id}: ${m}`);
  }
});
