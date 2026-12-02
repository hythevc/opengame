// Plants a brand built by variable concatenation (an accepted limit of the source guard), exports the
// Android and web bundles, and shows the build-output scan catches it. Restores index.ts and removes the
// plant in all cases. Runs on its own (npm run test:bundle-plant), never alongside the source-guard tests.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { scanBuild } from '../../scripts/check-bundle-brands.ts';
import { findBrand } from '../../scripts/licence-guard.ts';

const appRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const entry = path.join(appRoot, 'index.ts');
const plantDir = path.join(appRoot, 'src/__bundle_plant__');
const head = 'Chat';
const plantSource = `const head = '${head}';\nexport const label = head + 'GPT';\nconsole.log(label);\n`;
const env = { ...process.env, CI: '1', EXPO_NO_TELEMETRY: '1', EXPO_OFFLINE: '1' };

test('the bundle scan catches a computed brand that the source guard cannot see', { timeout: 600000 }, () => {
  const original = readFileSync(entry, 'utf8');
  assert.ok(!original.includes('__bundle_plant__') && !existsSync(plantDir), 'a previous plant was not cleaned up');
  assert.equal(findBrand(plantSource), null, 'variable concatenation is an accepted source-guard limit');
  const out = mkdtempSync(path.join(tmpdir(), 'bundle-plant-'));
  try {
    mkdirSync(plantDir, { recursive: true });
    writeFileSync(path.join(plantDir, 'computed.ts'), plantSource);
    writeFileSync(entry, `${original}import './src/__bundle_plant__/computed';\n`);
    for (const target of ['android', 'web'] as const) {
      execFileSync('npx', ['expo', 'export', '--platform', target, '--output-dir', path.join(out, target), '--dump-sourcemap'], { cwd: appRoot, env, stdio: 'pipe' });
      const { hits, files } = scanBuild(target, path.join(out, target));
      assert.ok(files > 0, `no ${target} bundle exported`);
      assert.ok(hits.some(hit => hit.brand.toLowerCase() === `${head}gpt`.toLowerCase()), `${target} bundle scan missed the planted brand`);
    }
  } finally {
    writeFileSync(entry, original);
    rmSync(plantDir, { recursive: true, force: true });
    rmSync(out, { recursive: true, force: true });
  }
  assert.equal(readFileSync(entry, 'utf8'), original);
  assert.ok(!existsSync(plantDir));
});
