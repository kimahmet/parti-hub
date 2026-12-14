import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dirs, similarity, nearest } from '../pose.js';

const body = (armUp) => { const P = Array(33).fill(null);
  Object.assign(P, { 11: { x: .45, y: .3 }, 12: { x: .55, y: .3 }, 23: { x: .46, y: .55 }, 24: { x: .54, y: .55 }, 25: { x: .46, y: .7 }, 27: { x: .46, y: .85 }, 26: { x: .54, y: .7 }, 28: { x: .54, y: .85 },
    13: { x: .4, y: armUp ? .2 : .4 }, 15: { x: .38, y: armUp ? .1 : .5 }, 14: { x: .6, y: .4 }, 16: { x: .62, y: .5 } }); return P; };

test('same pose scores 1, shifted/scaled pose still 1, raised arm scores lower', () => {
  const a = dirs(body(false));
  assert.equal(similarity(a, a), 1);
  const moved = body(false).map((p) => p && { x: p.x * 0.8 + 0.1, y: p.y * 0.8 });
  assert.ok(similarity(dirs(moved), a) > 0.99);
  assert.ok(similarity(dirs(body(true)), a) < 0.85);
});

test('nearest frame within tolerance', () => {
  const f = [{ t: 0 }, { t: 0.1 }, { t: 0.2 }, { t: 1 }];
  assert.equal(nearest(f, 0.14).t, 0.1);
  assert.equal(nearest(f, 0.6), null);
  assert.equal(nearest(f, 0.95).t, 1);
});
