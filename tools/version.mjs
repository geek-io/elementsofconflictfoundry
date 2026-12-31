/**
 * Set the version everywhere it is written: node tools/version.mjs 0.3.34
 * That is system.json, package.json, package-lock.json, docs/releasing.md, the entry file's name and
 * every import, so no browser keeps an old file. With no number it checks that they all agree.
 * README.md is written by hand; the check only makes sure its newest entry has this version.
 */
import { readFileSync, writeFileSync, readdirSync, renameSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..'),
  read = (file) => readFileSync(join(root, file), 'utf8'),
  current = JSON.parse(read('system.json')).version,
  wanted = process.argv[2] ?? current,
  check = !process.argv[2],
  wrong = [];
if (!/^\d+\.\d+\.\d+$/.test(wanted)) throw Error('Give a version like 0.3.34');

const put = (file, change) => {
  const before = read(file),
    after = change(before);
  if (before === after) return;
  if (check) wrong.push(file);
  else writeFileSync(join(root, file), after);
};

const entry = `entry-${wanted}.mjs`,
  entries = readdirSync(join(root, 'scripts')).filter((name) => /^entry-.*\.mjs$/.test(name));
if (entries.length !== 1) throw Error(`Expected one entry file, found: ${entries.join(', ') || 'none'}`);
if (entries[0] !== entry) {
  if (check) wrong.push(`scripts/${entries[0]}`);
  else renameSync(join(root, 'scripts', entries[0]), join(root, 'scripts', entry));
}
const scripts = readdirSync(join(root, 'scripts'), { recursive: true })
  .map((name) => `scripts/${String(name).replaceAll('\\', '/')}`)
  .filter((name) => name.endsWith('.mjs'));
for (const file of scripts)
  put(file, (text) =>
    text.replace(
      /((?:from\s*|import\s*\(?\s*)(['"]))(\.{1,2}\/[^'"?]+\.mjs)(?:\?v=[\d.]+)?\2/g,
      `$1$3?v=${wanted}$2`,
    ),
  );
put('system.json', (text) =>
  text
    .replace(/("version":\s*")[\d.]+"/, `$1${wanted}"`)
    .replace(/scripts\/entry-[\d.]+\.mjs/, `scripts/${entry}`)
    .replace(/(releases\/download\/v)[\d.]+(\/elementsofconflictfoundry-)[\d.]+\.zip/, `$1${wanted}$2${wanted}.zip`),
);
put('package.json', (text) => text.replace(/("version":\s*")[\d.]+"/, `$1${wanted}"`));
// The lock file repeats the version for the root package, before any dependency is listed.
put('package-lock.json', (text) => {
  let left = 2;
  return text.replace(/("version":\s*")[\d.]+"/g, (match, start) => (left-- > 0 ? `${start}${wanted}"` : match));
});
if (check) {
  if (!read('docs/releasing.md').includes(`**v${wanted}**`)) wrong.push('docs/releasing.md');
  if (read('README.md').match(/^# v ([\d.]+)$/m)?.[1] !== wanted) wrong.push('README.md');
} else put('docs/releasing.md', (text) => text.replaceAll(current, wanted));

if (wrong.length) {
  console.error(`Not at ${wanted}: ${wrong.join(', ')}`);
  process.exit(1);
}
console.log(`${check ? 'Everything is' : 'Set'} at ${wanted}`);
