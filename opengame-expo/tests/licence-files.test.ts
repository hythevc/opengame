// Spec R10: the app folder carries the root Apache-2.0 LICENSE and a NOTICE with the relayed origin chain,
// so the app keeps its licence when its folder is used on its own (for example split into its own repository).
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const appRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('opengame-expo/LICENSE is the root Apache-2.0 text, byte for byte', () => {
  const file = path.join(appRoot, 'LICENSE');
  assert.ok(existsSync(file), 'opengame-expo/LICENSE is missing');
  const licence = readFileSync(file);
  assert.ok(licence.equals(readFileSync(path.resolve(appRoot, '../LICENSE'))), 'LICENSE must equal the repository root LICENSE');
  assert.match(licence.toString('utf8'), /Apache License\s+Version 2\.0, January 2004/);
});

test('opengame-expo/NOTICE states the licence, the relayed origin chain and what is reused', () => {
  const file = path.join(appRoot, 'NOTICE');
  assert.ok(existsSync(file), 'opengame-expo/NOTICE is missing');
  const notice = readFileSync(file, 'utf8');
  for (const required of [
    'Apache License, Version 2.0',
    'nexu-io/openmotion',
    '1c9ecaae',
    'nexu-io/opengame',
    'hythevc/opengame',
    'motion-dac924da-010f-4445-baf3-a39cb033e48f',
    'keep their original rights',
  ]) assert.ok(notice.includes(required), `NOTICE must mention ${required}`);
});
