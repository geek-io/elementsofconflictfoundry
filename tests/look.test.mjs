import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';

const root = new URL('../', import.meta.url);

test('Every question the system asks goes through inkDialog, so it wears the system look', async () => {
  for (const file of await readdir(new URL('scripts/', root))) {
    if (!file.endsWith('.mjs') || file === 'dialogs.mjs') continue;
    const code = await readFile(new URL(`scripts/${file}`, root), 'utf8');
    assert.doesNotMatch(code, /DialogV2\.(prompt|confirm|wait)/, file);
    if (/inkDialog\(/.test(code)) assert.match(code, /import \{ inkDialog \}/, file);
  }
});

test('Window and card styles take every colour from tokens.css', async () => {
  for (const file of ['ink', 'sheet', 'item', 'charactermancer', 'tools']) {
    const css = await readFile(new URL(`styles/${file}.css`, root), 'utf8');
    for (const name of css.match(/var\(--ink-[a-z-]+/g) ?? [])
      assert.match(await readFile(new URL('styles/tokens.css', root), 'utf8'), new RegExp(`${name.slice(4)}:`), name);
  }
});
