import test from 'node:test';
import assert from 'node:assert/strict';
import { redrawAfterPress, pressWatcher } from '../scripts/window-tools.mjs';

const later = (ms = 5) => new Promise((resolve) => setTimeout(resolve, ms));
function fakeWindow() {
  const drawn = [],
    app = { rendered: true, element: new EventTarget(), render: (options) => drawn.push(options) },
    target = new EventTarget();
  return { app, drawn, target, redraw: redrawAfterPress(app, target) };
}

test('a redraw without a press draws the parts it was given', async () => {
  const { drawn, redraw } = fakeWindow();
  redraw(['body']);
  assert.equal(drawn.length, 0);
  await later();
  assert.deepEqual(drawn, [{ parts: ['body'] }]);
});

test('a redraw during a press waits until the click has landed', async () => {
  const { app, drawn, target, redraw } = fakeWindow();
  app.element.dispatchEvent(new Event('pointerdown'));
  redraw(['body']);
  redraw(['top']);
  await later();
  assert.equal(drawn.length, 0);
  target.dispatchEvent(new Event('pointerup'));
  assert.equal(drawn.length, 0);
  await later();
  assert.deepEqual(drawn, [{ parts: ['body', 'top'] }]);
});

test('a full redraw asked for during a press is not narrowed, and closed windows are left alone', async () => {
  const { app, drawn, target, redraw } = fakeWindow();
  app.element.dispatchEvent(new Event('pointerdown'));
  redraw();
  redraw(['top']);
  target.dispatchEvent(new Event('pointerup'));
  await later();
  assert.deepEqual(drawn, [{}]);
  app.rendered = false;
  redraw();
  await later();
  assert.equal(drawn.length, 1);
});

test('a sheet waits for a press to end before it redraws', async () => {
  const element = new EventTarget(),
    target = new EventTarget(),
    pressOver = pressWatcher(element, target);
  await pressOver();
  element.dispatchEvent(new Event('pointerdown'));
  let drawn = false;
  pressOver().then(() => (drawn = true));
  await later();
  assert.equal(drawn, false);
  target.dispatchEvent(new Event('pointerup'));
  await later();
  assert.equal(drawn, true);
});

test('character creation reads each compendium once until its contents change', async () => {
  const { creationCatalogue, forgetPack } = await import('../scripts/creation-service.mjs');
  let reads = 0;
  const talent = { uuid: 'Compendium.x.Item.1', name: 'Invented Talent', type: 'talent', system: { category: 'A' } };
  const pack = {
    collection: 'elementsofconflictfoundry.eoc-talents',
    metadata: { packageName: 'elementsofconflictfoundry', name: 'eoc-talents' },
    visible: true,
    documentName: 'Item',
    getDocuments: async () => (reads++, [talent]),
  };
  const before = globalThis.game;
  const world = { uuid: 'Item.2', name: 'Invented Talent', type: 'talent', system: { category: 'B' }, visible: true };
  globalThis.game = { items: { contents: [] }, packs: [pack], user: { isGM: true } };
  try {
    assert.equal((await creationCatalogue())[0].document, talent);
    await creationCatalogue();
    assert.equal(reads, 1);
    forgetPack(pack);
    game.items.contents = [world];
    const [only, ...others] = await creationCatalogue({ worldExtras: false });
    assert.equal(reads, 2);
    assert.equal(others.length, 0);
    assert.equal(only.uuid, 'Item.2');
    assert.equal(only.packCategory, 'A');
  } finally {
    globalThis.game = before;
  }
});
