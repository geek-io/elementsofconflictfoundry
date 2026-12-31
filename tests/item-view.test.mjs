import test from 'node:test';
import assert from 'node:assert/strict';
import { firstPage, itemFacts, itemKind, itemPages, readableFormula, skillRule } from '../scripts/item-view.mjs';
const labels = (item) => itemFacts(item).map((fact) => `${fact.label}: ${fact.value}`);

test('each type of Item has only the pages it needs', () => {
  assert.deepEqual(itemPages('weapon'), ['description', 'details', 'effects']);
  assert.deepEqual(itemPages('heritage'), ['description', 'gifts', 'details', 'effects']);
  assert.deepEqual(itemPages('profession'), ['description', 'advances', 'equipment', 'details', 'effects']);
});
test('an empty Item opens on the page where it can be filled in', () => {
  assert.equal(firstPage({ type: 'gear', system: { description: '<p></p>' } }, true), 'details');
  assert.equal(firstPage({ type: 'gear', system: { description: '' } }, false), 'description');
  assert.equal(firstPage({ type: 'gear', system: { description: '<p>Rope.</p>' } }, true), 'description');
  assert.equal(firstPage({ type: 'heritage', system: { boons: [{}] } }, true), 'description');
  assert.equal(firstPage({ type: 'skill', system: {} }, true), 'description');
});
test('Technique facts use the printed wording when there is some', () => {
  const system = { chakraCost: 6, chakraCostText: '1 per target', actionCost: 2, range: 'Medium', duration: 'Instantaneous', skill: 'ninjutsu', damageFormula: '1d10 + @bonuses.willpower' };
  assert.deepEqual(labels({ type: 'technique', system }), ['Chakra: 1 per target', 'Action Points: 2', 'Range: Medium', 'Duration: Instantaneous', 'Test: Ninjutsu', 'Damage: 1d10 + Willpower Bonus']);
  assert.match(itemFacts({ type: 'technique', system: { chakraCostMode: 'pool' } })[0].tip, /maximum Chakra/);
});
test('gear shows its price and weight, and only shields show a threshold', () => {
  assert.deepEqual(labels({ type: 'armor', system: { armorBonus: 4, encumbrance: 4, price: '400000' } }), ['Damage Threshold: +4', 'Encumbrance: 4', 'Price: 400,000 ryo']);
  assert.ok(!labels({ type: 'weapon', system: { armorBonus: 0 } }).some((line) => /Threshold/.test(line)));
  assert.ok(labels({ type: 'gear', system: { price: '10 per day' } }).includes('Price: 10 per day'));
});
test('Traits show a cost only for antagonists, Heritages show the Bonuses they change', () => {
  assert.deepEqual(labels({ type: 'trait', system: { audience: 'player', actionCost: 1 } }), []);
  assert.deepEqual(labels({ type: 'trait', system: { audience: 'antagonist', actionType: 'Combat', actionCost: 1, spendMisfortune: true, misfortuneCost: 2 } }), ['Action: Combat', 'Action Points: 1', 'Misfortune: 2']);
  assert.deepEqual(labels({ type: 'heritage', system: { modifiers: [{ attribute: 'brawn', value: 1 }, { attribute: 'agility', value: -1 }, { attribute: 'combat', value: 0 }] } }), ['Brawn Bonus: +1', 'Agility Bonus: -1']);
});
test('the line under the name says what the Item is', () => {
  assert.deepEqual(itemKind({ type: 'technique', system: { jutsuType: 'Ninjutsu', jutsuRank: 'C' } }, 'Technique'), { lead: 'Ninjutsu', rest: 'Rank C' });
  assert.deepEqual(itemKind({ type: 'armor', system: { category: 'Armor' } }, 'Armor'), { lead: 'Armor', rest: '' });
  assert.equal(readableFormula('@bonuses.unknown'), '@bonuses.unknown');
  assert.ok(skillRule({ type: 'skill', system: { skill: 'athletics' } }));
  assert.equal(skillRule({ type: 'gear', system: { skill: 'athletics' } }), '');
});
