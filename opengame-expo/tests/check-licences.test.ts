import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { checkApp, licenceAllowed } from '../scripts/check-licences.ts';

const appRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const scratch = mkdtempSync(path.join(tmpdir(), 'check-licences-'));
after(() => rmSync(scratch, { recursive: true, force: true }));

function app(name: string, opts: { npmrc?: string; deps?: Record<string, string>; packages?: Record<string, object> }) {
  const dir = path.join(scratch, name);
  mkdirSync(dir, { recursive: true });
  if (opts.npmrc !== undefined) writeFileSync(path.join(dir, '.npmrc'), opts.npmrc);
  writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ dependencies: opts.deps ?? { expo: '58.1.0' } }));
  writeFileSync(path.join(dir, 'package-lock.json'), JSON.stringify({ packages: { '': {}, ...(opts.packages ?? {}) } }));
  return dir;
}
const rules = (dir: string) => checkApp(dir).findings.map(f => f.rule).sort();

test('the opengame-expo dependency tree passes', () => {
  const { findings, packages } = checkApp(appRoot);
  assert.deepEqual(findings, []);
  assert.ok(packages > 100, `expected the installed lockfile, got ${packages} packages`);
});

test('SPDX expressions: OR needs one allowed option, AND needs all', () => {
  assert.equal(licenceAllowed('MIT'), true);
  assert.equal(licenceAllowed('(BSD-3-Clause OR GPL-2.0)'), true);
  assert.equal(licenceAllowed('(MIT AND GPL-3.0)'), false);
  assert.equal(licenceAllowed('GPL-3.0'), false);
  assert.equal(licenceAllowed('SEE LICENSE IN LICENSE'), false);
  assert.equal(licenceAllowed(undefined), false);
});

test('a copyleft or missing licence fails', () => {
  const dir = app('licence', { npmrc: 'ignore-scripts=true\n', packages: {
    'node_modules/ok': { version: '1.0.0', license: 'MIT' },
    'node_modules/gpl': { version: '1.0.0', license: 'GPL-3.0' },
    'node_modules/none': { version: '1.0.0' },
  } });
  assert.deepEqual(rules(dir), ['licence', 'licence']);
});

test('an unvetted install script fails; a vetted one passes', () => {
  const dir = app('scripts', { npmrc: 'ignore-scripts=true\n', packages: {
    'node_modules/@parcel/watcher': { version: '2.6.0', license: 'MIT', hasInstallScript: true },
    'node_modules/evil-postinstall': { version: '1.0.0', license: 'MIT', hasInstallScript: true },
  } });
  assert.deepEqual(rules(dir), ['install-script']);
});

test('install scripts must be disabled and direct versions exact', () => {
  const dir = app('policy', { npmrc: 'fund=false\n', deps: { expo: '~58.1.0', react: '19.3.0' } });
  assert.deepEqual(rules(dir), ['install-scripts-enabled', 'unpinned']);
});
