import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import {
  chakraRing,
  natureView,
  techniqueCost,
  markValue,
  partsForChange,
} from '../scripts/sheet-view.mjs';

test('the Chakra ring has one orb per point and never lights more than it has', () => {
  const ring = chakraRing(6, 9);
  assert.equal(ring.orbs.length, 9);
  assert.equal(ring.orbs.filter((orb) => orb.on).length, 6);
  assert.deepEqual([ring.orbs[0].x, ring.orbs[0].y], [100, 14]);
  assert.equal(chakraRing(20, 8).orbs.filter((orb) => orb.on).length, 8);
  assert.equal(chakraRing(-2, 8).orbs.filter((orb) => orb.on).length, 0);
  for (const max of [12, 18, 24]) {
    const [a, b] = chakraRing(0, max).orbs;
    assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > a.size * 2, `orbs touch at ${max}`);
  }
  assert.deepEqual(chakraRing(15, 30), { orbs: [], fill: 50 });
  assert.deepEqual(chakraRing(0, 0), { orbs: [], fill: 0 });
});

test('an undecided Chakra Nature is shown as undecided, and several Natures each get a seal', () => {
  for (const text of ['', undefined, 'Undiscovered']) assert.equal(natureView(text).known, false);
  assert.deepEqual(natureView('Fire'), { known: true, seals: [{ key: 'fire' }], label: 'Fire Nature' });
  assert.equal(natureView('Water / Wind').label, 'Water and Wind Nature');
  assert.equal(natureView('Water / Wind').seals.length, 2);
  assert.equal(natureView('Invented').seals[0].key, 'shinobi');
});

test('Technique costs read as words and keep printed wording', () => {
  assert.equal(techniqueCost({ chakraCost: 6, actionCost: 2 }), '6 Chakra, 2 AP');
  assert.equal(
    techniqueCost({ chakraCostText: '1 Chakra per copy', actionCostText: '1 Action per copy' }),
    '1 Chakra per copy, 1 Action per copy',
  );
  assert.equal(techniqueCost(), '0 Chakra, 0 AP');
});

test('clicking the last filled mark empties it', () => {
  assert.equal(markValue(2, 2), 1);
  assert.equal(markValue(1, 3), 3);
  assert.equal(markValue(3, 1), 1);
});

test('a change redraws only the parts it can alter', () => {
  assert.deepEqual(partsForChange({ _id: 'a', system: { bleeding: true } }), ['spine']);
  assert.deepEqual(partsForChange({ system: { damageState: 2 }, _stats: {} }), ['spine', 'skills']);
  assert.deepEqual(partsForChange({ name: 'New' }), ['spine']);
  assert.equal(partsForChange({ system: { attributes: { combat: 50 } } }), null);
  assert.equal(partsForChange({ system: { bleeding: true, tier: 2 } }), null);
  assert.equal(partsForChange({ flags: {} }), null);
  assert.equal(partsForChange(undefined), null);
});

test('sheet styles take every colour from the tokens, and each form field is on the sheet once', async () => {
  const css = await readFile('styles/sheet.css', 'utf8');
  assert.deepEqual(css.replace(/\/\*[\s\S]*?\*\//g, '').split('\n').filter((line) => /#[0-9a-f]{3,8}\b/i.test(line) && !/data-damage-state/.test(line)), []);
  assert.doesNotMatch(css, /!important/);
  const names = [];
  for (const file of await readdir('templates/sheet'))
    names.push(...[...(await readFile(`templates/sheet/${file}`, 'utf8')).matchAll(/ name="([^"]+)"/g)].map((m) => m[1]));
  assert.equal(new Set(names).size, names.length);
  for (const field of ['notes', 'nindo', 'appearance', 'background', 'currency', 'heritage', 'chakraNature', 'chakraBonus', 'dodgeSkill', 'parrySkill', 'npcElite', 'experience', 'spentExperience'])
    assert.ok(names.includes(`system.${field}`), field);
});
