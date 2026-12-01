import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { ALLOWED_DEPENDENCIES } from '../scripts/licence-guard.ts';

const appRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pkg = JSON.parse(readFileSync(path.join(appRoot, 'package.json'), 'utf8'));
const spec = readFileSync(path.resolve(appRoot, '../docs/opengame-expo/phase-1-spec.md'), 'utf8');
const specRows = new Map([...spec.matchAll(/^\| `([^`]+)`(?: \(dev\))? \| `([\d.]+)` \|/gm)].map(m => [m[1] ?? '', m[2] ?? '']));
const installed = new Map<string, string>(Object.entries({ ...pkg.dependencies, ...pkg.devDependencies }));

test('spec section 6 lists exactly the direct dependencies, at the pinned versions', () => {
  assert.deepEqual([...specRows].sort(), [...installed].sort());
});

test('the guard allowlist names exactly the direct dependencies', () => {
  assert.deepEqual([...ALLOWED_DEPENDENCIES].sort(), [...installed.keys()].sort());
});
