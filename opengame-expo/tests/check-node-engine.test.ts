import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { checkEngine, parseEngineRange, parseExpoRange } from '../scripts/check-node-engine.ts';

const appRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (file: string) => JSON.parse(readFileSync(path.join(appRoot, file), 'utf8'));
const EXPO = '^22.13.0 || ^24.3.0 || ^26.0.0 || >=27.0.0';

test('package.json declares engines.node, the running Node satisfies it, and it stays inside Expo SDK 58', () => {
  const range = read('package.json').engines?.node;
  assert.equal(typeof range, 'string', 'opengame-expo/package.json needs engines.node');
  assert.deepEqual(checkEngine({ range, runtime: process.versions.node, expoRange: read('node_modules/expo/package.json').engines.node }), []);
});

test('the declared range is the verified one: Node 22 from 22.23.5, below 23', () => {
  assert.equal(read('package.json').engines.node, '>=22.23.5 <23');
});

test('a Node runtime outside the verified range fails, including the root CI pin 26.11.1', () => {
  const range = '>=22.23.5 <23';
  assert.deepEqual(checkEngine({ range, runtime: '22.23.5', expoRange: EXPO }), []);
  assert.deepEqual(checkEngine({ range, runtime: '22.30.0', expoRange: EXPO }), []);
  for (const runtime of ['22.23.4', '23.0.0', '24.3.0', '26.11.1']) {
    assert.deepEqual(checkEngine({ range, runtime, expoRange: EXPO }), [
      `Node ${runtime} is outside the verified range ${range}; run npm run verify on it, then widen engines.node`,
    ]);
  }
});

test('a range that leaves the Node range Expo supports fails', () => {
  assert.deepEqual(checkEngine({ range: '>=22.10.0 <23', runtime: '22.23.5', expoRange: EXPO }), [
    `engines.node >=22.10.0 <23 is not inside the Node range Expo supports (${EXPO})`,
  ]);
  assert.deepEqual(checkEngine({ range: '>=22.23.5 <25', runtime: '22.23.5', expoRange: EXPO }), [
    `engines.node >=22.23.5 <25 is not inside the Node range Expo supports (${EXPO})`,
  ]);
});

test('only the explicit ">=X.Y.Z <MAJOR" form is accepted, so the check cannot be bypassed by a loose range', () => {
  for (const loose of ['^22', '>=22', '22.x', '*', '>=22.23.5 <23 || >=26']) {
    assert.throws(() => parseEngineRange(loose), /engines\.node must be written as ">=X\.Y\.Z <MAJOR"/);
  }
  assert.deepEqual(parseEngineRange('>=22.23.5 <23'), { min: [22, 23, 5], max: [23, 0, 0] });
});

test("Expo's range syntax is parsed into intervals", () => {
  assert.deepEqual(parseExpoRange(EXPO), [
    { min: [22, 13, 0], max: [23, 0, 0] },
    { min: [24, 3, 0], max: [25, 0, 0] },
    { min: [26, 0, 0], max: [27, 0, 0] },
    { min: [27, 0, 0], max: null },
  ]);
  assert.deepEqual(parseExpoRange('^22.13.0 || ^24.3.0 || >= 26.0.0'), [
    { min: [22, 13, 0], max: [23, 0, 0] },
    { min: [24, 3, 0], max: [25, 0, 0] },
    { min: [26, 0, 0], max: null },
  ]);
});
