// node --experimental-strip-types --test opengame-expo/tests/*.test.ts
import assert from 'node:assert/strict';
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { BRAND_SCAN_ROOTS, BRANDS, loadBanned, loadBrandAllowlist, scan, scanBrands, validateBrandAllowlist, type BrandAllowEntry } from '../scripts/licence-guard.ts';

const appRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const repoRoot = path.resolve(appRoot, '..');
const banned = loadBanned(repoRoot);
const scratch = mkdtempSync(path.join(tmpdir(), 'licence-guard-'));
after(() => rmSync(scratch, { recursive: true, force: true }));

// Banned names are assembled at runtime so this file never contains a literal banned import.
const WEBVIEW = ['react-native', 'webview'].join('-');
const DOM_WEBVIEW = ['@expo', 'dom-webview'].join('/');
const RN_WEB = ['react-native', 'web'].join('-');
const CATALOG = path.join(repoRoot, 'library/templates/catalog/motion-dac924da-010f-4445-baf3-a39cb033e48f');

function fixture(name: string, files: Record<string, string> = {}): string {
  const dir = path.join(scratch, name);
  mkdirSync(dir, { recursive: true });
  for (const [rel, body] of Object.entries(files)) {
    mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
    writeFileSync(path.join(dir, rel), body);
  }
  return dir;
}
const rules = (dir: string) => scan(dir, banned).map(v => v.rule).sort();

test('the opengame-expo directory itself is clean', () => {
  assert.deepEqual(scan(appRoot, banned), []);
});

test('a clean TypeScript app passes', () => {
  const dir = fixture('clean', {
    'App.tsx': "import { Canvas } from '@shopify/react-native-skia';\nimport { tokens } from './src/theme/tokens';\nexport default function App() { return null; }\n",
    'src/theme/tokens.ts': "export const tokens = { accent: '#7050da' };\n",
    'package.json': JSON.stringify({ dependencies: { expo: '~58.1.0', '@shopify/react-native-skia': '2.14.0' }, scripts: { android: 'expo start --android' } }),
    'app.json': JSON.stringify({ expo: { name: 'opengame-expo', platforms: ['android', 'ios'] } }),
  });
  assert.deepEqual(rules(dir), []);
});

test('excluded Tidebreaker images are caught by content even when renamed', () => {
  const dir = fixture('tidebreaker');
  copyFileSync(path.join(repoRoot, 'templates/games/tidebreaker/cover.webp'), path.join(dir, 'poster.webp'));
  copyFileSync(path.join(repoRoot, 'templates/games/tidebreaker/assets/speedboat.webp'), path.join(dir, 'boat.webp'));
  assert.deepEqual(rules(dir), ['banned-content', 'banned-content']);
});

test('catalog source bytes are caught by content, including measured data and renamed copies', () => {
  const dir = fixture('catalog');
  copyFileSync(path.join(CATALOG, 'source/tracks.json'), path.join(dir, 'data.json'));
  copyFileSync(path.join(CATALOG, 'source/assets/style.css'), path.join(dir, 'renamed.css'));
  copyFileSync(path.join(CATALOG, 'source/assets/reference-4.webp'), path.join(dir, 'reference-4.webp'));
  assert.deepEqual(rules(dir), ['banned-asset-name', 'banned-content', 'banned-content', 'banned-content']);
});

test('LFS media are known by their declared hash even though the checkout holds a pointer', () => {
  const declared = [...banned.hashes.values()].filter(origin => origin.includes('entry.files') && /original-(audio|soundtrack)/.test(origin));
  assert.ok(declared.length >= 9, `expected the 9 templates' original audio hashes, got ${declared.length}`);
});

test('banned names are caught without the catalog present', () => {
  const dir = fixture('names', {
    'a/lfs/original-audio.m4a': 'x', 'a/lfs/original-soundtrack.m4a': 'y', 'a/app-cursor.png': 'z',
    'a/gsap.min.js': 'w', 'assets/icon.png': 'v', 'assets/android-icon-foreground.png': 'u',
  });
  assert.deepEqual(rules(dir), Array(6).fill('banned-asset-name').concat('typescript-only').sort());
});

test('WebView and web targets fail in dependencies, imports, directives, scripts and app config', () => {
  const dir = fixture('web', {
    'package.json': JSON.stringify({ dependencies: { [WEBVIEW]: '14.0.1', [DOM_WEBVIEW]: '~58.0.2' }, scripts: { web: 'expo start --web' } }),
    'src/Player.tsx': `import { WebView } from '${WEBVIEW}';\n`,
    'src/lazy.ts': `export const load = () => import('${RN_WEB}/dist/index');\n`,
    'src/Dom.tsx': ['', 'use dom', ''].join("'") + ';\nexport default function Dom() { return null; }\n',
    'src/Expo.tsx': `import { DOMComponent } from '${['expo', 'dom'].join('/')}';\n`,
    'app.json': JSON.stringify({ expo: { platforms: ['android', 'web'], web: { favicon: './favicon.png' } } }),
  });
  assert.deepEqual(rules(dir), ['banned-dependency', 'banned-dependency', 'banned-import', 'banned-import', 'banned-import', 'banned-import', 'web-export', 'web-export']);
});

test('web packages are allowed only as devDependencies for the verify:web harness (decision D3)', () => {
  const REACT_DOM = ['react', 'dom'].join('-');
  const allowed = fixture('web-verify-ok', {
    'package.json': JSON.stringify({ devDependencies: { [REACT_DOM]: '19.3.0', [RN_WEB]: '0.21.4' }, scripts: { 'verify:web': 'expo export --platform web --output-dir dist/web' } }),
  });
  assert.deepEqual(rules(allowed), []);
  const misused = fixture('web-verify-bad', {
    'package.json': JSON.stringify({ dependencies: { [RN_WEB]: '0.21.4' }, scripts: { 'export:web': 'expo export --platform web' } }),
    'src/web.tsx': `import { createRoot } from '${REACT_DOM}/client';\n`,
    'index.ts': `import '${RN_WEB}';\n`,
  });
  assert.deepEqual(rules(misused), ['banned-dependency', 'banned-import', 'banned-import', 'web-export']);
});

test('dependencies outside spec section 6 fail', () => {
  const dir = fixture('deps', { 'package.json': JSON.stringify({ dependencies: { expo: '~58.1.0', 'expo-router': '~58.0.33' } }) });
  assert.deepEqual(rules(dir), ['unapproved-dependency']);
});

// Brand fixtures below contain banned strings on purpose. This file is on the brand allowlist
// as kind "guard-fixture" (opengame-expo/brand-allowlist.json), which exempts it from the brand rule only.
function repoFixture(name: string, files: Record<string, string>): string {
  return fixture(name, files);
}
const brandFiles = (root: string, allow: BrandAllowEntry[] = []) =>
  scanBrands(root, BRAND_SCAN_ROOTS, allow).map(v => v.file).sort();

test('the brand denylist includes ChatGPT, Gmail and Cursor', () => {
  for (const brand of ['ChatGPT', 'Gmail', 'Cursor']) assert.ok(BRANDS.includes(brand), `${brand} missing from BRANDS`);
});

test('brand strings fail anywhere in the tree: app, tests, scripts, proof docs, config and app docs', () => {
  const root = repoFixture('brands-tree', {
    'opengame-expo/App.tsx': "export const title = 'Think out loud with Claude';\n",
    'opengame-expo/tests/helper.test.ts': "export const inbox = 'Gmail';\n",
    'opengame-expo/scripts/tool.ts': "export const bot = 'ChatGPT';\n",
    'opengame-expo/proof/m9/README.md': 'Recorded with Cursor.\n',
    'opengame-expo/app.json': JSON.stringify({ expo: { name: 'Morning, Devi.' } }),
    'opengame-expo/src/lower.ts': "export const style = { cursor: 'pointer' };\n",
    'docs/opengame-expo/notes.md': 'Inspired by Granola.\n',
    'docs/correction-ledger.md': 'No brands here.\n',
    'opengame-expo/assets/poster.png': 'Claude (binary files are not text-scanned)',
  });
  assert.deepEqual(brandFiles(root), [
    'docs/opengame-expo/notes.md',
    'opengame-expo/App.tsx',
    'opengame-expo/app.json',
    'opengame-expo/proof/m9/README.md',
    'opengame-expo/scripts/tool.ts',
    'opengame-expo/src/lower.ts',
    'opengame-expo/tests/helper.test.ts',
  ]);
});

test('allowlisted files are exempt from the brand rule only', () => {
  const root = repoFixture('brands-allowed', {
    'docs/opengame-expo/analysis.md': 'The reference is a Claude advertisement.\n',
    'opengame-expo/tests/licence-guard.test.ts': `export const x = 'Gmail';\nimport { WebView } from '${WEBVIEW}';\n`,
  });
  const allow: BrandAllowEntry[] = [
    { path: 'docs/opengame-expo/analysis.md', kind: 'prose-analysis', reason: 'licence analysis' },
    { path: 'opengame-expo/tests/licence-guard.test.ts', kind: 'guard-fixture', reason: 'guard fixtures' },
  ];
  assert.deepEqual(brandFiles(root, allow), []);
  assert.deepEqual(rules(path.join(root, 'opengame-expo')), ['banned-import']);
});

test('the brand allowlist rejects stale, unneeded and mis-kinded entries', () => {
  const root = repoFixture('brands-allowlist', {
    'docs/opengame-expo/clean.md': 'Nothing to exempt.\n',
    'opengame-expo/src/copy.ts': "export const a = 'Webflow';\n",
    'opengame-expo/notes.txt': 'Xiaomi\n',
  });
  const problems = validateBrandAllowlist(root, [
    { path: 'docs/opengame-expo/missing.md', kind: 'prose-analysis', reason: 'r' },
    { path: 'docs/opengame-expo/clean.md', kind: 'prose-analysis', reason: 'r' },
    { path: 'opengame-expo/src/copy.ts', kind: 'prose-analysis', reason: 'r' },
    { path: 'opengame-expo/src/copy.ts', kind: 'guard-fixture', reason: 'r' },
    { path: 'opengame-expo/notes.txt', kind: 'convenience' as BrandAllowEntry['kind'], reason: 'r' },
    { path: 'opengame-expo/notes.txt', kind: 'generated-metadata', reason: ' ' },
  ]);
  assert.deepEqual(problems, [
    'docs/opengame-expo/missing.md: does not exist',
    'docs/opengame-expo/clean.md: contains no brand string; remove the entry',
    'opengame-expo/src/copy.ts: prose-analysis entries must be Markdown files',
    'opengame-expo/src/copy.ts: guard-fixture entries must be opengame-expo/tests/licence-guard*.test.ts',
    'opengame-expo/src/copy.ts: listed more than once',
    'opengame-expo/notes.txt: unknown kind "convenience"',
    'opengame-expo/notes.txt: generated-metadata entries must be opengame-expo/package-lock.json',
    'opengame-expo/notes.txt: needs a reason',
    'opengame-expo/notes.txt: listed more than once',
  ]);
});

test('the real tree passes the brand scan with the committed, valid allowlist', () => {
  const allow = loadBrandAllowlist(appRoot);
  assert.deepEqual(validateBrandAllowlist(repoRoot, allow), []);
  assert.deepEqual(scanBrands(repoRoot, BRAND_SCAN_ROOTS, allow), []);
});

test('literal colours fail in app source but not in the generated tokens file', () => {
  const dir = fixture('colours', {
    'src/screens/List.tsx': "export const style = { color: '#ff476c' };\n",
    'src/render/frame.ts': 'export const fill = `rgba(0, 0, 0, 0.5)`;\n',
    'src/theme/tokens.ts': "export const tokens = { accent: '#ff476c' };\n",
    'src/__render__/pixels.test.tsx': "const rgb = (hex: string) => [hex];\nexport const ground = rgb(theme.border);\n",
  });
  assert.deepEqual(rules(dir), ['colour-literal', 'colour-literal']);
});

test('JavaScript files fail anywhere outside node_modules and dist', () => {
  const dir = fixture('js', {
    'src/util.js': 'export const x = 1;\n', 'babel.config.js': 'module.exports = {};\n',
    'node_modules/pkg/index.js': 'ok', 'dist/bundle.js': 'ok',
  });
  assert.deepEqual(rules(dir), ['typescript-only', 'typescript-only']);
});

test('a missing app directory scans as empty', () => {
  assert.deepEqual(scan(path.join(scratch, 'does-not-exist'), banned), []);
});
