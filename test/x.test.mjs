import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeRects, hits } from '../x.js';

test('always 3 marks: floor, middle, head; distinct columns, inside frame', () => {
  for (let k = 0; k < 200; k++) {
    const r = makeRects();
    assert.equal(r.length, 3);
    assert.deepEqual(r.map((q) => q.y), [0.78, 0.4, 0]);
    const cols = r.map((q) => Math.floor((q.x + 0.001) * 3));
    assert.equal(new Set(cols).size, 3);
    for (const q of r) assert.ok(q.x >= 0 && q.x + q.w <= 1);
  }
});

test('any tracked body point inside a mark is a hit; jumping clears a floor mark', () => {
  const P = Array(33).fill(null);
  const floor = [{ x: 0, y: 0.78, w: 0.3, h: 0.22 }];
  P[27] = { x: 0.1, y: 0.9 }; P[0] = { x: 0.1, y: 0.2 };
  assert.equal(hits(P, floor), true);   // ankle on the floor mark
  P[27] = { x: 0.1, y: 0.7 };
  assert.equal(hits(P, floor), false);  // jumped
  P[15] = { x: 0.15, y: 0.8 };
  assert.equal(hits(P, floor), true);   // a hand counts too
});
