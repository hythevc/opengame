import assert from 'node:assert/strict';
import { test } from 'node:test';
import { compareSdk, PINNED_SDK, sdkMajor } from '../scripts/check-expo-sdk.ts';

test('the pinned SDK is 58', () => {
  assert.equal(PINNED_SDK, 58);
});

test('same major passes', () => {
  assert.deepEqual(compareSdk('58.1.0').ok, true);
});

test('a newer SDK fails with a stop-and-report message', () => {
  const result = compareSdk('59.0.0');
  assert.equal(result.ok, false);
  assert.match(result.message, /SDK MISMATCH: npm latest expo is 59\.0\.0 \(SDK 59\) but the app pins SDK 58\. Stop and report/);
});

test('an older SDK also fails', () => {
  assert.equal(compareSdk('57.0.34').ok, false);
});

test('non-version input is rejected', () => {
  assert.throws(() => sdkMajor('latest'), /Not an Expo version/);
  assert.throws(() => sdkMajor('undefined'), /Not an Expo version/);
});
