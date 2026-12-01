import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { DEFAULT_PROOF_DIR } from '../scripts/driver.ts';

const appRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const scripts: Record<string, string> = JSON.parse(readFileSync(path.join(appRoot, 'package.json'), 'utf8')).scripts;
const ignored = (rel: string) => spawnSync('git', ['check-ignore', '-q', path.join(appRoot, rel)], { cwd: appRoot }).status === 0;

test('verify:web writes its screenshots and log only to a git-ignored folder', () => {
  assert.match(scripts['verify:web'] ?? '', /scripts\/driver\.ts shoot$/, 'verify:web must use the driver default folder');
  assert.ok(DEFAULT_PROOF_DIR.startsWith('proof/tmp/'), `default folder is ${DEFAULT_PROOF_DIR}`);
  assert.ok(ignored(`${DEFAULT_PROOF_DIR}/light-01-list.png`) && ignored(`${DEFAULT_PROOF_DIR}/driver-log.json`), 'default folder must be git-ignored');
});

test('the committed proof/m2 folder is written only by the explicit proof:m2 command', () => {
  assert.equal(scripts['proof:m2'], 'npm run verify:web -- proof/m2');
  assert.equal(ignored('proof/m2/light-01-list.png'), false, 'proof/m2 is tracked');
  assert.deepEqual(Object.keys(scripts).filter(name => scripts[name]?.includes('proof/m2')), ['proof:m2']);
});
