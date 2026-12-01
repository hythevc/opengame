import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { render } from '../scripts/generate-tokens.ts';

const appRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tokens = () => JSON.parse(readFileSync(path.resolve(appRoot, '../packages/design-system/tokens.json'), 'utf8'));

test('src/theme/tokens.ts is byte-identical to a fresh render of the design system', () => {
  assert.equal(readFileSync(path.join(appRoot, 'src/theme/tokens.ts'), 'utf8'), render(tokens()));
});

test('rendering is deterministic', () => {
  assert.equal(render(tokens()), render(tokens()));
});

test('var() references resolve and unresolvable ones fail loudly', () => {
  const base = tokens();
  const withRef = { ...base, themes: { ...base.themes, light: { ...base.themes.light, inset: 'var(--motion-neutral-n3)' } } };
  assert.match(render(withRef), /inset: '#ededed'/);
  const broken = { ...base, themes: { ...base.themes, light: { ...base.themes.light, inset: 'var(--motion-missing)' } } };
  assert.throws(() => render(broken), /Unresolved design token reference/);
});
