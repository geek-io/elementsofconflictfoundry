import test from 'node:test';
import assert from 'node:assert/strict';
import { SKILLS } from '../scripts/config.mjs';
import { COMBAT_ACTIONS, COMBAT_ACTION_TYPES, actionCost, actionPaces, combatAction, weaponFits } from '../scripts/combat-action-data.mjs';

const keys = new Set(SKILLS.map((skill) => skill.key));
test('every combat action has a known type, real Skills and a resolvable AP cost', () => {
  assert.equal(COMBAT_ACTIONS.length, 29);
  assert.equal(new Set(COMBAT_ACTIONS.map((a) => a.id)).size, 29);
  const types = new Set(COMBAT_ACTION_TYPES.map((t) => t.key));
  for (const a of COMBAT_ACTIONS) {
    assert.ok(types.has(a.type), a.id);
    if (Array.isArray(a.skills)) for (const s of a.skills) assert.ok(keys.has(s), `${a.id}: ${s}`);
    for (const o of a.options ?? []) if (o.skill) assert.ok(keys.has(o.skill), `${a.id}: ${o.skill}`);
    if (a.cost === null && !a.technique) assert.ok(a.options.every((o) => Number.isInteger(o.cost)), a.id);
    if (a.id !== 'wait') assert.ok(a.rules.length > 40, a.id);
  }
});
test('Get Up is cheaper with a Coordination rank, and movement scales with the Movement value', () => {
  const getUp = combatAction('getUp');
  assert.equal(actionCost(getUp, { skills: { coordination: 0 } }), 2);
  assert.equal(actionCost(getUp, { skills: { coordination: 1 } }), 1);
  assert.equal(actionPaces(combatAction('run'), 7), 21);
  assert.equal(actionPaces(combatAction('disengage'), 7), 3);
  assert.equal(actionPaces(combatAction('dodge'), 7), null);
});
test('melee and ranged attacks offer matching weapons', () => {
  const weapon = (category) => ({ type: 'weapon', system: { category } });
  assert.ok(weaponFits(weapon('Melee Weapons'), 'melee') && !weaponFits(weapon('Melee Weapons'), 'ranged'));
  assert.ok(weaponFits(weapon('Ranged Weapons'), 'ranged') && !weaponFits(weapon('Ranged Weapons'), 'melee'));
  assert.ok(weaponFits(weapon(''), 'melee') && weaponFits(weapon(''), 'ranged'));
  assert.ok(!weaponFits({ type: 'gear', system: {} }, 'any'));
});
test('Dodge and Parry cost 1 AP unless an effect changes it', () => {
  assert.equal(actionCost(combatAction('dodge'), {}), 1);
  assert.equal(actionCost(combatAction('dodge'), { dodgeCost: 0 }), 0);
  assert.equal(actionCost(combatAction('parry'), { dodgeCost: 0, parryCost: 1 }), 1);
  assert.equal(actionCost(combatAction('parry'), { parryCost: -2 }), 0);
});
