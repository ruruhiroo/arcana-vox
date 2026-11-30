import test from 'node:test';
import assert from 'node:assert/strict';
import { BOONS, offerBoons, applyBoons } from '../public/js/boons.js';

const seeded = s => () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;

test('boons: an offer is three different boons, two plain and one double-edged', () => {
  for (let s = 1; s <= 200; s++) {
    const o = offerBoons({}, seeded(s));
    assert.equal(o.length, 3);
    assert.equal(new Set(o.map(b => b.id)).size, 3);
    assert.equal(o.filter(b => b.curse).length, 1);
  }
});

test('boons: a boon held three times is not offered again', () => {
  const have = { might: 3, edge: 3 };
  for (let s = 1; s <= 200; s++) assert.ok(!offerBoons(have, seeded(s)).some(b => b.id === 'might' || b.id === 'edge'));
});

test('boons: an offer is still made when most boons are used up', () => {
  const have = Object.fromEntries(BOONS.filter(b => !b.curse).map(b => [b.id, 3]));
  const o = offerBoons(have, seeded(7));
  assert.ok(o.length >= 1 && o.every(b => b.curse));
});

test('boons: held boons add to the gear totals, stacking up to three', () => {
  const t = applyBoons({ maxHp: 10, power: 0, maxMp: 0 }, { vital: 2, edge: 1, might: 5 });
  assert.equal(t.maxHp, 10 + 40 - 20);
  assert.ok(Math.abs(t.power - (0.2 + 0.08 * 3)) < 1e-9);
  assert.equal(applyBoons({ maxHp: 0 }, null).arms, 0);
});

test('boons: every double-edged boon really takes something away', () => {
  for (const b of BOONS.filter(b => b.curse)) {
    const v = Object.entries(b.stats).map(([k, x]) => (k === 'costMul' ? -x : x));
    assert.ok(v.some(x => x > 0) && v.some(x => x < 0), b.id);
  }
});
