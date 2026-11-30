import test from 'node:test';
import assert from 'node:assert/strict';
import { ROLES, BARE, armsOf, inArc, isBehind, strikeDamage } from '../public/js/roles.js';

test('roles: every element has a role, and only four carry arms', () => {
  assert.deepEqual(Object.keys(ROLES).sort(), ['fire', 'holy', 'ice', 'thunder', 'void', 'wind']);
  assert.deepEqual(Object.keys(ROLES).filter(k => ROLES[k].arms).sort(), ['fire', 'thunder', 'void', 'wind']);
  assert.equal(armsOf('holy'), BARE);
  assert.equal(armsOf(null), BARE);
});

test('roles: arms beat bare hands in damage per second', () => {
  const dps = a => a.dmg / a.cd;
  for (const k of ['fire', 'thunder', 'void', 'wind']) assert.ok(dps(ROLES[k].arms) > dps(BARE) * 2, k);
});

test('roles: the arc only reaches what is in front and in range', () => {
  // yaw 0 faces -Z
  assert.equal(inArc(0, 0, 0, 0, -2, 2.5, 0.55), true);
  assert.equal(inArc(0, 0, 0, 0, 2, 2.5, 0.55), false);      // behind
  assert.equal(inArc(0, 0, 0, 0, -3, 2.5, 0.55), false);     // too far
  assert.equal(inArc(0, 0, 0, 2, -0.5, 2.5, 0.55), false);   // off to the side
  assert.equal(inArc(0, 0, 0, 2, -0.5, 3.1, 1.4), true);     // a wide sweep reaches it
  assert.equal(inArc(0, 0, 0, 0.3, 0.3, 2.5, 0.55), true);   // point blank
});

test('roles: striking from behind is detected from the target facing', () => {
  // target at origin facing -Z; attacker at +Z is behind it
  assert.equal(isBehind(0, 0, 2, 0, 0), true);
  assert.equal(isBehind(0, 0, -2, 0, 0), false);
});

test('roles: shadow blade doubles from behind and culls the wounded', () => {
  const base = strikeDamage('void').dmg;
  assert.equal(strikeDamage('void', { behind: true }).dmg, base * 2);
  assert.equal(strikeDamage('void', { hpRate: 0.4 }).dmg, base * 1.5);
  assert.equal(strikeDamage('void', { behind: true, hpRate: 0.4 }).dmg, base * 3);
  assert.equal(strikeDamage('fire', { behind: true }).dmg, strikeDamage('fire').dmg);
});

test('roles: gale fist knocks back on every third hit', () => {
  assert.equal(strikeDamage('wind', { n: 1 }).knock, false);
  assert.equal(strikeDamage('wind', { n: 2 }).knock, false);
  assert.equal(strikeDamage('wind', { n: 3 }).knock, true);
  assert.equal(strikeDamage('wind', { n: 6 }).knock, true);
  assert.equal(strikeDamage('fire', { n: 3 }).knock, false);
});
