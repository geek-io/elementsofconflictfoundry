import test from 'node:test';
import assert from 'node:assert/strict';
import { todoView, modifierLine, draftNature } from '../scripts/charactermancer-view.mjs';

test('what is still to do points at the step that fixes it, without the book step number', () => {
  assert.deepEqual(todoView('Step 6: choose a Heritage.'), { step: 'heritage', text: 'Choose a Heritage.' });
  assert.equal(todoView('Step 11: you have overspent by 5 ryo.').step, 'equipment');
  assert.equal(todoView('You have overspent by 100 XP.').step, 'advances');
  assert.equal(todoView('You know 5 Techniques but your Technique Limit is 4.').step, 'techniques');
  assert.equal(todoView('200 XP is unspent and will be banked.').step, '');
});
test('a Heritage lists what goes up before what goes down', () => {
  const rows = [['agility', -1], ['perception', 1], ['combat', 1], ['brawn', 0]].map(([attribute, value]) => ({ attribute, value }));
  assert.equal(modifierLine(rows), '+1 Perception, Combat\n\u22121 Agility');
  assert.equal(modifierLine(undefined), '');
});
test('an unchosen Nature is not the same as an undiscovered one', () => {
  assert.equal(draftNature('').label, 'Nature not chosen');
  assert.equal(draftNature('Undiscovered').label, 'Nature undiscovered');
  assert.equal(draftNature('Fire').known, true);
});
