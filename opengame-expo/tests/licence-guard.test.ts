// node --experimental-strip-types --test opengame-expo/tests/*.test.ts
import assert from 'node:assert/strict';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { crc32, deflateSync } from 'node:zlib';
import { ALLOWED_WORDS, BRAND_SCAN_ROOTS, BRAND_SKIP, BRANDS, loadBanned, loadBrandAllowlist, scan, scanBrands, validateBrandAllowlist, type BrandAllowEntry } from '../scripts/licence-guard.ts';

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

// Brand fixtures below contain banned strings on purpose. This exact file is listed in
// opengame-expo/brand-allowlist.json, which exempts it from the brand rule only.
const brandFiles = (root: string, allow: BrandAllowEntry[] = []) =>
  scanBrands(root, BRAND_SCAN_ROOTS, allow).map(v => v.file).sort();

function png(chunks: [string, Buffer][]): Buffer {
  const chunk = (type: string, data: Buffer) => {
    const head = Buffer.alloc(4);
    head.writeUInt32BE(data.length);
    const body = Buffer.concat([Buffer.from(type, 'latin1'), data]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(body));
    return Buffer.concat([head, body, crc]);
  };
  const ihdr = Buffer.from([0, 0, 0, 1, 0, 0, 0, 1, 8, 6, 0, 0, 0]);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), ...chunks.map(([t, d]) => chunk(t, d)), chunk('IEND', Buffer.alloc(0))]);
}
const latin = (s: string) => Buffer.from(s, 'latin1');

test('the brand denylist includes ChatGPT, Gmail and Cursor', () => {
  for (const brand of ['ChatGPT', 'Gmail', 'Cursor']) assert.ok(BRANDS.includes(brand), `${brand} missing from BRANDS`);
});

test('every file type is scanned, not an extension list: dotfiles, extensionless, svg, xml, bak, nested dist', () => {
  const root = fixture('brands-every-type', {
    'opengame-expo/.npmrc': 'ignore-scripts=true\n# Claude\n',
    'opengame-expo/.gitignore': 'node_modules/\n# Gmail\n',
    'opengame-expo/NOTES': 'Cursor\n',
    'opengame-expo/assets/logo.svg': '<svg xmlns="http://www.w3.org/2000/svg"><title>ChatGPT</title></svg>\n',
    'opengame-expo/config/data.xml': '<x>Webflow</x>\n',
    'opengame-expo/src/old.ts.bak': "export const a = 'Granola';\n",
    'opengame-expo/src/dist/nested.txt': 'Xiaomi\n',
    'docs/opengame-expo/notes': 'Lark\n',
  });
  assert.deepEqual(brandFiles(root), [
    'docs/opengame-expo/notes',
    'opengame-expo/.gitignore',
    'opengame-expo/.npmrc',
    'opengame-expo/NOTES',
    'opengame-expo/assets/logo.svg',
    'opengame-expo/config/data.xml',
    'opengame-expo/src/dist/nested.txt',
    'opengame-expo/src/old.ts.bak',
  ]);
});

test('PNG text metadata (tEXt, zTXt, iTXt) is scanned; other binaries are skipped', () => {
  const root = fixture('brands-png', {});
  const dir = path.join(root, 'opengame-expo/assets');
  mkdirSync(dir, { recursive: true });
  writeFileSync(path.join(dir, 'text.png'), png([['tEXt', latin('Comment\0Made with ChatGPT')]]));
  writeFileSync(path.join(dir, 'ztxt.png'), png([['zTXt', Buffer.concat([latin('Comment\0\0'), deflateSync(latin('sent from Gmail'))])]]));
  writeFileSync(path.join(dir, 'itxt.png'), png([['iTXt', Buffer.concat([latin('Comment\0\x01\0\0\0'), deflateSync(Buffer.from('Cursor', 'utf8'))])]]));
  writeFileSync(path.join(dir, 'itxt-plain.png'), png([['iTXt', Buffer.concat([latin('Title\0\0\0en\0\0'), Buffer.from('Claude', 'utf8')])]]));
  writeFileSync(path.join(dir, 'clean.png'), png([['tEXt', latin('Software\0OpenGame')]]));
  writeFileSync(path.join(dir, 'photo.webp'), Buffer.concat([latin('RIFF\0\0\0\0WEBP\0'), latin('Claude')]));
  assert.deepEqual(brandFiles(root), ['opengame-expo/assets/itxt-plain.png', 'opengame-expo/assets/itxt.png', 'opengame-expo/assets/text.png', 'opengame-expo/assets/ztxt.png']);
});

test('brands match as case-insensitive substrings, including camelCase and split variants', () => {
  const variants: Record<string, string> = {
    'use-hook.ts': 'export const useChatGPT = () => null;\n',
    'app-name.ts': 'export const name = "ChatGPTApp";\n',
    'spaced.md': 'Built on Chat GPT.\n',
    'concat.ts': "export const s = 'Chat' + 'GPT';\n",
    'joined.ts': "export const s = ['Chat', 'GPT'].join('');\n",
    'template.ts': "export const s = `${'Chat'}${'GPT'}`;\n",
    'dashed.txt': 'chat-gpt\n',
    'mail.ts': 'export const gmailClient = 1;\n',
    'split-mail.ts': "export const m = 'Gm' + 'ail';\n",
    'upper.txt': 'CLAUDE\n',
    'hook.ts': 'export const useCursor = () => null;\n',
    'prose-colon.md': 'Cursor: an editor.\n',
    'hyper.md': 'Hyper OS\n',
    'company.md': 'browsercompany\n',
  };
  const root = fixture('brands-variants', Object.fromEntries(Object.entries(variants).map(([f, body]) => [`opengame-expo/v/${f}`, body])));
  assert.deepEqual(brandFiles(root), Object.keys(variants).map(f => `opengame-expo/v/${f}`).sort());
});

test('lowercase "cursor" is a generic word; capitalised, upper-case and split forms are the brand', () => {
  const root = fixture('brands-cursor-word', {
    'opengame-expo/web/a.css': '.a { cursor: pointer; }\n/* cursor: pointer */\n.b { cursor: banana; }\n',
    'opengame-expo/src/style.ts': "export const s = { cursor: 'pointer' };\n// cursor: 'pointer'\nexport const cursor: string = 'x';\n",
    'opengame-expo/src/position.ts': 'export const cursorPosition = 0;\nexport const cursorStyle = 1;\n',
    'opengame-expo/docs.md': 'Move the cursor to the start. `cursor: pointer`\n',
    'opengame-expo/src/quoted.json': '{"cursor": "pointer"}\n',
    'opengame-expo/b/capital.css': '.a { Cursor: pointer; }\n',
    'opengame-expo/b/prose.md': 'Cursor is an editor.\n',
    'opengame-expo/b/upper.txt': 'CURSOR\n',
    'opengame-expo/b/hook.ts': 'export const useCursor = () => null;\n',
    'opengame-expo/b/split-space.txt': 'Cur sor\n',
    'opengame-expo/b/split-dash.txt': 'Cur-sor\n',
    'opengame-expo/b/split-lower.txt': 'cur-sor\n',
  });
  assert.deepEqual(brandFiles(root), [
    'opengame-expo/b/capital.css', 'opengame-expo/b/hook.ts', 'opengame-expo/b/prose.md',
    'opengame-expo/b/split-dash.txt', 'opengame-expo/b/split-lower.txt', 'opengame-expo/b/split-space.txt', 'opengame-expo/b/upper.txt',
  ]);
});

test('a separated match is the brand when it starts a word or camelCase part; ordinary word pairs pass', () => {
  const root = fixture('brands-word-boundary', {
    'opengame-expo/ok/side-view.md': 'Open the side view.\n',
    'opengame-expo/ok/code-view.ts': '// code view\nexport const v = 1;\n',
    'opengame-expo/ok/sending-mail.md': 'We are sending mail today.\n',
    'opengame-expo/ok/keeping-lean.md': 'Keeping lean matters.\n',
    'opengame-expo/ok/big-mail.txt': 'big mail\n',
    'opengame-expo/bad/g-space.txt': 'Use G mail now.\n',
    'opengame-expo/bad/g-dash.txt': 'G-mail\n',
    'opengame-expo/bad/chat-slash.txt': 'Chat/GPT\n',
    'opengame-expo/bad/snake.ts': 'export const my_chat_gpt_key = 1;\n',
    'opengame-expo/bad/company.md': 'Browser Company\n',
    'opengame-expo/bad/de-vi.txt': 'De vi\n',
    'opengame-expo/bad/gpts.txt': 'Chat GPTs\n',
    'opengame-expo/bad/gpt4.txt': 'Chat GPT4\n',
    'opengame-expo/bad/mails.txt': 'G mails\n',
    'opengame-expo/bad/sors.txt': 'Cur-sors\n',
    'opengame-expo/bad/x-chat.txt': 'xChat GPT\n',
    'opengame-expo/bad/a-g.txt': 'aG mail\n',
    'opengame-expo/bad/digit-chat.txt': '4Chat GPT\n',
    'opengame-expo/bad/caps-chat.txt': 'MYChat GPT\n',
  });
  assert.deepEqual(brandFiles(root), [
    'opengame-expo/bad/a-g.txt', 'opengame-expo/bad/caps-chat.txt', 'opengame-expo/bad/chat-slash.txt', 'opengame-expo/bad/company.md',
    'opengame-expo/bad/de-vi.txt', 'opengame-expo/bad/digit-chat.txt', 'opengame-expo/bad/g-dash.txt', 'opengame-expo/bad/g-space.txt',
    'opengame-expo/bad/gpt4.txt', 'opengame-expo/bad/gpts.txt', 'opengame-expo/bad/mails.txt', 'opengame-expo/bad/snake.ts',
    'opengame-expo/bad/sors.txt', 'opengame-expo/bad/x-chat.txt',
  ]);
});

test('NUL bytes do not hide text: non-binary files with NULs and UTF-16 files are scanned; genuine binaries are skipped', () => {
  const root = fixture('brands-nul', {});
  const put = (rel: string, data: Buffer) => {
    mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
    writeFileSync(path.join(root, rel), data);
  };
  const utf16be = (text: string) => Buffer.from(text, 'utf16le').swap16();
  put('opengame-expo/src/nul.ts', Buffer.from('export const a = 1;\0\nexport const b = "ChatGPT";\n', 'latin1'));
  put('opengame-expo/src/utf16.ts', Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from('export const b = "ChatGPT";', 'utf16le')]));
  put('opengame-expo/src/utf16-nobom.txt', Buffer.from('Gmail', 'utf16le'));
  put('opengame-expo/src/utf16be.txt', Buffer.concat([Buffer.from([0xfe, 0xff]), utf16be('Cursor')]));
  put('opengame-expo/assets/fake.woff', Buffer.from('\0ChatGPT', 'latin1'));
  put('opengame-expo/assets/fake.png', Buffer.from('\0\0Claude', 'latin1'));
  put('opengame-expo/assets/unknown.bin', Buffer.from('\0\0Claude', 'latin1'));
  put('opengame-expo/assets/real.woff', Buffer.from('wOFF\0ChatGPT', 'latin1'));
  put('opengame-expo/assets/real.ttf', Buffer.concat([Buffer.from([0, 1, 0, 0, 0]), Buffer.from('Claude')]));
  put('opengame-expo/assets/real.hbc', Buffer.concat([Buffer.from([0xc6, 0x1f, 0xbc, 0x03, 0xc1, 0x03, 0x19, 0x1f]), Buffer.from('\0Claude')]));
  put('opengame-expo/assets/real.wasm', Buffer.from('\0asm\0Claude', 'latin1'));
  assert.deepEqual(brandFiles(root), [
    'opengame-expo/assets/fake.png', 'opengame-expo/assets/fake.woff', 'opengame-expo/assets/unknown.bin',
    'opengame-expo/src/nul.ts', 'opengame-expo/src/utf16-nobom.txt', 'opengame-expo/src/utf16.ts', 'opengame-expo/src/utf16be.txt',
  ]);
});

test('split, escaped, invisible and lookalike variants of single brands are caught', () => {
  const variants: Record<string, string> = {
    'g-space.txt': 'G mail', 'g-dash.txt': 'G-mail', 'cur-space.txt': 'Cur sor', 'cur-dash.txt': 'Cur-sor',
    'chat-slash.txt': 'Chat/GPT', 'concat.ts': "export const c = 'Cur'.concat('sor');\n",
    'zero-width.ts': 'Chat\u200BGPT', 'zwj.txt': 'Gm\u200Dail', 'soft-hyphen.txt': 'Cur\u00ADsor', 'bom-inside.txt': 'Cla\uFEFFude',
    'bidi.txt': 'Gma\u202Eil', 'escape-u.ts': 'export const s = "\\u0043hatGPT";\n', 'escape-brace.ts': 'export const s = "\\u{43}hatGPT";\n',
    'escape-x.ts': 'export const s = "\\x43hatGPT";\n', 'entity.html': '<p>&#67;hatGPT</p>', 'entity-hex.svg': '<svg><title>&#x43;laude</title></svg>',
    'cyrillic.txt': '\u0421h\u0430tGPT', 'cyrillic-mail.txt': 'Gm\u0430il', 'greek.txt': '\u0391nthropic',
    'fullwidth.txt': '\uFF23\uFF48\uFF41\uFF54\uFF27\uFF30\uFF34', 'combining.txt': 'Clau\u0301de',
  };
  const root = fixture('brands-split', Object.fromEntries(Object.entries(variants).map(([f, body]) => [`opengame-expo/s/${f}`, body])));
  assert.deepEqual(brandFiles(root), Object.keys(variants).map(f => `opengame-expo/s/${f}`).sort());
});

test('ordinary words that contain a brand pass only as exact words from ALLOWED_WORDS', () => {
  const root = fixture('brands-words', {
    'opengame-expo/words.md': 'device devices deviceScaleFactor deviation devise devil precursor precursors cursory thunderbolt thunderbolts gleaned gleaning skylark larkspur bolted\n',
    'opengame-expo/src/mixed.ts': 'const isDevice = true; // precursor\nexport const thunderboltCount = isDevice ? 1 : 0;\n',
    'opengame-expo/near/devicex.txt': 'devicex\n',
    'opengame-expo/near/glean.txt': 'We glean data.\n',
    'opengame-expo/near/bolt.txt': 'Bolt\n',
    'opengame-expo/near/devi.txt': 'Devi\n',
    'opengame-expo/near/glean-split.txt': 'Gle an\n',
  });
  assert.deepEqual(brandFiles(root), ['opengame-expo/near/bolt.txt', 'opengame-expo/near/devi.txt', 'opengame-expo/near/devicex.txt', 'opengame-expo/near/glean-split.txt', 'opengame-expo/near/glean.txt']);
});

test('ALLOWED_WORDS is a reviewed list of lowercase words that each contain a brand but are not one', () => {
  const brands = BRANDS.map(b => b.toLowerCase().replace(/\s+/g, ''));
  assert.ok(ALLOWED_WORDS.length > 0);
  for (const word of ALLOWED_WORDS) {
    assert.match(word, /^[a-z]+$/, `${word} must be one lowercase word`);
    assert.ok(brands.some(b => word.includes(b)), `${word} contains no brand, so it is not needed`);
    assert.ok(!brands.includes(word), `${word} is a brand and cannot be allowed`);
  }
  assert.deepEqual([...ALLOWED_WORDS], [...new Set(ALLOWED_WORDS)].sort(), 'sorted and unique');
});

test('only the generated or installed folders are skipped, and each is git-ignored', () => {
  assert.deepEqual([...BRAND_SKIP].sort(), ['opengame-expo/.expo', 'opengame-expo/dist', 'opengame-expo/node_modules']);
  const ignored = readFileSync(path.join(appRoot, '.gitignore'), 'utf8').split('\n').map(line => line.trim());
  for (const dir of BRAND_SKIP) assert.ok(ignored.includes(`${path.basename(dir)}/`), `${dir} must be git-ignored`);
  const root = fixture('brands-skip', {
    'opengame-expo/node_modules/pkg/readme.md': 'Claude',
    'opengame-expo/dist/web/index.js': 'Claude',
    'opengame-expo/.expo/settings.json': 'Claude',
    'opengame-expo/public/notes.txt': 'Claude',
  });
  assert.deepEqual(brandFiles(root), ['opengame-expo/public/notes.txt']);
});

test('an allowlisted exact file is exempt from the brand rule only; its siblings are not', () => {
  const root = fixture('brands-allowed', {
    'docs/opengame-expo/analysis.md': 'The reference is a Claude advertisement.\n',
    'docs/opengame-expo/other.md': 'Also Claude.\n',
    'opengame-expo/tests/licence-guard.test.ts': `export const x = 'Gmail';\nimport { WebView } from '${WEBVIEW}';\n`,
  });
  const allow: BrandAllowEntry[] = [
    { path: 'docs/opengame-expo/analysis.md', reason: 'licence analysis' },
    { path: 'opengame-expo/tests/licence-guard.test.ts', reason: 'guard fixtures' },
  ];
  assert.deepEqual(brandFiles(root, allow), ['docs/opengame-expo/other.md']);
  assert.deepEqual(rules(path.join(root, 'opengame-expo')), ['banned-import']);
});

test('the allowlist takes exact files only, each with a reason, and rejects stale entries', () => {
  const root = fixture('brands-allowlist', {
    'docs/opengame-expo/clean.md': 'Nothing to exempt.\n',
    'opengame-expo/scripts/copy.ts': "export const a = 'Webflow';\n",
    'opengame-expo/tests/licence-guard.test.ts': 'Gmail\n',
    'opengame-expo/outside.txt': 'Xiaomi\n',
    'other/notes.txt': 'Xiaomi\n',
  });
  assert.deepEqual(validateBrandAllowlist(root, [
    { path: 'docs/opengame-expo/missing.md', reason: 'r' },
    { path: 'docs/opengame-expo/clean.md', reason: 'r' },
    { path: 'docs/opengame-expo/*.md', reason: 'r' },
    { path: 'opengame-expo/tests/licence-guard*.test.ts', reason: 'r' },
    { path: 'opengame-expo/scripts', reason: 'r' },
    { path: 'other/notes.txt', reason: 'r' },
    { path: 'opengame-expo/scripts/copy.ts', reason: ' ' },
    { path: 'opengame-expo/outside.txt', reason: 'r' },
    { path: 'opengame-expo/outside.txt', reason: 'r' },
  ]), [
    'docs/opengame-expo/missing.md: does not exist',
    'docs/opengame-expo/clean.md: contains no brand string; remove the entry',
    'docs/opengame-expo/*.md: must be an exact file path, not a pattern',
    'opengame-expo/tests/licence-guard*.test.ts: must be an exact file path, not a pattern',
    'opengame-expo/scripts: must be a file, not a directory',
    'other/notes.txt: is outside the brand scan roots',
    'opengame-expo/scripts/copy.ts: needs a reason',
    'opengame-expo/outside.txt: listed more than once',
  ]);
});

// Pinned list: adding, removing or renaming an allowlist entry fails here until this test is reviewed and updated.
const PINNED_ALLOWLIST = [
  'docs/correction-ledger.md',
  'docs/opengame-expo/phase-1-grill.md',
  'docs/opengame-expo/phase-1-review.md',
  'docs/opengame-expo/phase-1-spec.md',
  'opengame-expo/bundle-string-allowlist.json',
  'opengame-expo/scripts/licence-guard.ts',
  'opengame-expo/tests/check-bundle-brands.test.ts',
  'opengame-expo/tests/licence-guard.test.ts',
];

test('the allowlist is the short, fixed, reviewed set pinned in this test', () => {
  assert.deepEqual(loadBrandAllowlist(appRoot).map(entry => entry.path).sort(), PINNED_ALLOWLIST);
});

test('app source and proof prose can never be allowlisted', () => {
  const root = fixture('brands-allowlist-forbidden', {
    'opengame-expo/src/a.ts': "export const a = 'Gmail';\n",
    'opengame-expo/App.tsx': "export const a = 'Gmail';\n",
    'opengame-expo/index.ts': "export const a = 'Gmail';\n",
    'opengame-expo/proof/m2/README.md': 'Gmail\n',
  });
  assert.deepEqual(validateBrandAllowlist(root, [
    { path: 'opengame-expo/src/a.ts', reason: 'r' },
    { path: 'opengame-expo/App.tsx', reason: 'r' },
    { path: 'opengame-expo/index.ts', reason: 'r' },
    { path: 'opengame-expo/proof/m2/README.md', reason: 'r' },
  ]), [
    'opengame-expo/src/a.ts: app source cannot be allowlisted',
    'opengame-expo/App.tsx: app source cannot be allowlisted',
    'opengame-expo/index.ts: app source cannot be allowlisted',
    'opengame-expo/proof/m2/README.md: proof prose cannot be allowlisted',
  ]);
});

test('the real tree passes the brand scan with the committed, valid allowlist of exact files', () => {
  const allow = loadBrandAllowlist(appRoot);
  assert.ok(allow.every(entry => Object.keys(entry).sort().join() === 'path,reason'), 'entries are {path, reason} only');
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
