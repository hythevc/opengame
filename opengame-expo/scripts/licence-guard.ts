// Licence, platform and styling guard for opengame-expo.
// Node built-ins only, so it runs before any dependency is installed:
//   node --experimental-strip-types opengame-expo/scripts/licence-guard.ts
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { inflateSync } from 'node:zlib';

export type Violation = { file: string; rule: string; message: string };
export type Banned = { hashes: Map<string, string> };

const LEDGER = 'docs/correction-ledger.md';

// Tidebreaker assets without an asset licence (owner's brief, 2026-12-01).
export const EXCLUDED_TIDEBREAKER_SHA256: Record<string, string> = {
  '569e82be3d54851976e1c5e7c9b35f4e306c5c886425091f23daae72abde690a': 'templates/games/tidebreaker/cover.webp',
  '3de1302ee84be43745b2eff9a474fc595f8f0f6e810ff74c7210ce072020d5c5': 'templates/games/tidebreaker/assets/archipelago.webp',
  '003f8425be5885cbbb6cc9615d85679c76b44ba8aefd41205c096adc6a049bda': 'templates/games/tidebreaker/assets/speedboat.webp',
  'a1eece7dfa7d2a285ed06fd1f1c00ed086d437b79cd4d43623ee4279e6b26b96': 'library/game-previews/tidebreaker.mp4',
};

const BANNED_NAMES: [RegExp, string][] = [
  [/^reference-\d+\.webp$/i, 'third-party reference screenshot from a catalog template'],
  [/^original-(audio|soundtrack)\./i, 'original third-party advertisement audio'],
  [/^app-[a-z0-9-]+\.png$/i, 'third-party app icon from a catalog template'],
  [/^gsap[\w.-]*\.js$|^GSAP-LICENSE/i, 'GSAP is a DOM library; native rendering uses Skia'],
  [/^(icon|adaptive-icon|splash-icon|favicon|android-icon-[a-z]+)\.png$/i, 'Expo template artwork is not original art'],
];

// Direct dependencies approved for Phase 1 (spec section 6). Anything else needs a spec change first.
export const ALLOWED_DEPENDENCIES = new Set([
  'expo', 'react', 'react-native', '@shopify/react-native-skia',
  'typescript', '@types/react', '@types/node', 'jest', 'jest-expo', '@react-native/jest-preset',
  '@testing-library/react-native', 'test-renderer', 'eslint', 'eslint-config-expo', 'jiti',
  'react-dom', 'react-native-web', '@expo/metro-runtime',
]);
// WebView paths: banned everywhere, in any dependency field or import.
const WEBVIEW_PACKAGES = ['react-native-webview', '@expo/dom-webview', '@expo/webpack-config', 'expo/dom'];
// Dispatcher decision D3: a web export may prove milestone 2, as a verification harness only.
// These may appear only in devDependencies and must never be imported by app source.
export const WEB_VERIFY_PACKAGES = ['react-dom', 'react-native-web', '@expo/metro-runtime'];
// Brands of the third-party advertisements behind the catalog templates, their on-screen copy,
// and the third-party products whose icons ship in a catalog template (a28f0e5d).
export const BRANDS: readonly string[] = [
  'Claude', 'Anthropic', 'Devi', 'Lark', 'Granola', 'Google', 'Glean', 'Bolt', 'Xiaomi', 'HyperOS', 'Webflow', 'Browser Company',
  'ChatGPT', 'Gmail', 'Cursor',
];
// The brand rule covers every file of the app tree and the app's documentation, of any type.
export const BRAND_SCAN_ROOTS: readonly string[] = ['opengame-expo', 'docs/opengame-expo', 'docs/correction-ledger.md'];
// Generated or installed folders, each git-ignored by opengame-expo/.gitignore. Nothing else is skipped.
export const BRAND_SKIP: readonly string[] = ['opengame-expo/.expo', 'opengame-expo/dist', 'opengame-expo/node_modules'];
export type BrandAllowEntry = { path: string; reason: string };
const GENERATED_TOKENS = path.join('src', 'theme', 'tokens.ts');
const SKIP_DIRS = new Set(['node_modules', '.git', '.expo', 'dist']);
const CODE_EXT = /\.(tsx?|jsx?|mjs|cjs)$/;
const JS_EXT = /\.(jsx?|mjs|cjs)$/;
// Hex colours and CSS colour functions with numeric arguments; a helper named rgb(value) is not a literal.
const COLOUR_LITERAL = /#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?)\(\s*[\d.]/i;

function walk(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (SKIP_DIRS.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (entry.isFile()) out.push(full);
  }
  return out;
}

const sha256 = (file: string) => createHash('sha256').update(readFileSync(file)).digest('hex');
const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');

// Every byte under the catalog templates' source folders, plus the hashes their
// template.json declares (this covers LFS media whose checkout is only a pointer).
export function loadBanned(repoRoot: string): Banned {
  const hashes = new Map<string, string>(Object.entries(EXCLUDED_TIDEBREAKER_SHA256));
  const catalog = path.join(repoRoot, 'library/templates/catalog');
  if (!existsSync(catalog)) return { hashes };
  for (const id of readdirSync(catalog)) {
    const source = path.join(catalog, id, 'source');
    if (existsSync(source) && statSync(source).isDirectory()) {
      for (const file of walk(source)) hashes.set(sha256(file), path.relative(repoRoot, file));
    }
    const manifest = path.join(catalog, id, 'template.json');
    if (!existsSync(manifest)) continue;
    const files = JSON.parse(readFileSync(manifest, 'utf8'))?.entry?.files ?? [];
    for (const f of files) if (typeof f?.sha256 === 'string') hashes.set(f.sha256, `${path.relative(repoRoot, path.join(catalog, id))} entry.files ${f.path}`);
  }
  return { hashes };
}

export function scan(appRoot: string, banned: Banned = { hashes: new Map(Object.entries(EXCLUDED_TIDEBREAKER_SHA256)) }): Violation[] {
  const violations: Violation[] = [];
  if (!existsSync(appRoot)) return violations;
  const add = (file: string, rule: string, message: string) =>
    violations.push({ file: path.relative(appRoot, file) || '.', rule, message });
  const importOf = (pkg: string) =>
    new RegExp(`(?:from\\s*|import\\s*\\(?\\s*|require\\s*\\(\\s*)['"]${escape(pkg)}(?:/[^'"]*)?['"]`);

  for (const file of walk(appRoot)) {
    const name = path.basename(file);
    const rel = path.relative(appRoot, file);
    const appSource = (rel.startsWith(`src${path.sep}`) || rel === 'App.tsx' || rel === 'index.ts') && /\.tsx?$/.test(name);
    const origin = banned.hashes.get(sha256(file));
    if (origin) add(file, 'banned-content', `is a byte copy of ${origin}, which has no licence for this app`);
    for (const [pattern, reason] of BANNED_NAMES) if (pattern.test(name)) add(file, 'banned-asset-name', reason);
    if (JS_EXT.test(name)) add(file, 'typescript-only', 'JavaScript files are not allowed; use .ts or .tsx');
    if (CODE_EXT.test(name)) {
      const text = readFileSync(file, 'utf8');
      for (const pkg of WEBVIEW_PACKAGES) if (importOf(pkg).test(text)) add(file, 'banned-import', `imports ${pkg}; WebView paths are not allowed`);
      if (appSource) for (const pkg of WEB_VERIFY_PACKAGES) if (importOf(pkg).test(text)) add(file, 'banned-import', `imports ${pkg}; web packages are for the verification export only`);
      if (/^\s*['"]use dom['"]/m.test(text)) add(file, 'banned-import', "'use dom' renders through a WebView");
      if (appSource) {
        if (rel !== GENERATED_TOKENS && COLOUR_LITERAL.test(text)) {
          add(file, 'colour-literal', 'uses a literal colour; take it from src/theme/tokens.ts, generated from packages/design-system/tokens.json');
        }
      }
    }
    if (name === 'package.json') {
      const json = JSON.parse(readFileSync(file, 'utf8'));
      for (const field of ['dependencies', 'devDependencies', 'peerDependencies', 'optionalDependencies']) {
        for (const pkg of Object.keys(json[field] ?? {})) {
          if (WEBVIEW_PACKAGES.includes(pkg)) add(file, 'banned-dependency', `${field} contains ${pkg}`);
          else if (WEB_VERIFY_PACKAGES.includes(pkg) && field !== 'devDependencies') add(file, 'banned-dependency', `${field} contains ${pkg}; web packages are devDependencies for verification only`);
          else if (!ALLOWED_DEPENDENCIES.has(pkg)) add(file, 'unapproved-dependency', `${field} contains ${pkg}, which spec section 6 does not list`);
        }
      }
      for (const [script, command] of Object.entries<string>(json.scripts ?? {})) {
        if (/--platform\s+web|--web\b|export:web/.test(command) && !script.startsWith('verify:web')) add(file, 'web-export', `script "${script}" targets web; only verify:web may (decision D3)`);
      }
    }
    if (name === 'app.json' || /^app\.config\.[cm]?[jt]s$/.test(name)) {
      const text = readFileSync(file, 'utf8');
      if (/["']?platforms["']?\s*:\s*\[[^\]]*["']web["']/.test(text) || /["']?web["']?\s*:\s*\{/.test(text)) {
        add(file, 'web-export', 'app config enables the web platform');
      }
    }
  }
  return violations;
}

const toPosix = (p: string) => p.split(path.sep).join('/');
const escapeRe = (text: string) => text.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');

// Brand letters may be separated by up to two of these characters ("G mail", "Cur-sor", "Chat/GPT").
const SEPARATORS = '[ \\t_.\\-/\\\\|+\\u00B7]{0,2}';
const BRAND_MATCHERS = BRANDS.map(brand => new RegExp([...brand.replace(/\s+/g, '')].map(escapeRe).join(SEPARATORS), 'gi'));

// Ordinary words that contain a brand. A match passes only when it lies wholly inside one of these exact
// words (camelCase parts count as words: isDevice -> is, Device). Reviewed list; tests pin its shape.
export const ALLOWED_WORDS: readonly string[] = [
  'bolted', 'cursory', 'deviate', 'deviated', 'deviates', 'deviating', 'deviation', 'deviations', 'device', 'devices',
  'devil', 'devils', 'devise', 'devised', 'devising', 'gleaned', 'gleaning', 'larkspur', 'precursor', 'precursors',
  'skylark', 'skylarks', 'thunderbolt', 'thunderbolts', 'unbolted',
];
const ALLOWED = new Set(ALLOWED_WORDS);

// Cyrillic and Greek letters that look like Latin ones.
const CONFUSABLES: Record<string, string> = {
  'а': 'a', 'е': 'e', 'о': 'o', 'р': 'p', 'с': 'c', 'х': 'x', 'у': 'y', 'і': 'i', 'ј': 'j',
  'ѕ': 's', 'ԁ': 'd', 'һ': 'h', 'ӏ': 'l', 'ԛ': 'q', 'ԝ': 'w', 'А': 'A', 'В': 'B', 'Е': 'E',
  'К': 'K', 'М': 'M', 'Н': 'H', 'О': 'O', 'Р': 'P', 'С': 'C', 'Т': 'T', 'Х': 'X', 'У': 'Y',
  'І': 'I', 'Ј': 'J', 'Ѕ': 'S', 'Ԍ': 'G', 'α': 'a', 'ο': 'o', 'ρ': 'p', 'ν': 'v', 'ι': 'i',
  'κ': 'k', 'τ': 't', 'υ': 'u', 'ε': 'e', 'Α': 'A', 'Β': 'B', 'Ε': 'E', 'Ζ': 'Z', 'Η': 'H',
  'Ι': 'I', 'Κ': 'K', 'Μ': 'M', 'Ν': 'N', 'Ο': 'O', 'Ρ': 'P', 'Τ': 'T', 'Υ': 'Y', 'Χ': 'X',
  'Ϲ': 'C', 'ϲ': 'c', 'ı': 'i', 'ℓ': 'l', 'ɡ': 'g',
};

const codePoint = (digits: string, radix: number) => {
  const n = parseInt(digits, radix);
  return Number.isFinite(n) && n <= 0x10ffff ? String.fromCodePoint(n) : '';
};

// Decodes escapes, folds Unicode (NFKD, marks, lookalikes), strips invisible and control characters,
// then joins split strings ('Chat' + 'GPT', 'Cur'.concat('sor'), ...).
export function normaliseForBrands(text: string): string {
  const folded = text
    .replace(/\\u\{([0-9a-f]{1,6})\}/gi, (_m, h: string) => codePoint(h, 16))
    .replace(/\\u([0-9a-f]{4})/gi, (_m, h: string) => codePoint(h, 16))
    .replace(/\\x([0-9a-f]{2})/gi, (_m, h: string) => codePoint(h, 16))
    .replace(/&#x([0-9a-f]{1,6});/gi, (_m, h: string) => codePoint(h, 16))
    .replace(/&#(\d{1,7});/g, (_m, d: string) => codePoint(d, 10))
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .replace(/[\p{Cf}\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/gu, '')
    .replace(/[Ͱ-ϿЀ-ԯıℓɡ]/g, c => CONFUSABLES[c] ?? c);
  return folded
    .replace(/\}\s*\$\{/g, '')
    .replace(/(['"`])\s*\.concat\(\s*(['"`])/g, '')
    .replace(/(['"`])\s*[+,]?\s*(['"`])/g, '');
}

const WORD = /[A-Z]+(?=[A-Z][a-z])|[A-Z]?[a-z]+|[A-Z]+|\d+/g;

const isWordChar = (c: string | undefined) => c !== undefined && /[\p{L}\p{N}]/u.test(c);
const isUpper = (c: string | undefined) => c !== undefined && /\p{Lu}/u.test(c);
const isLower = (c: string | undefined) => c !== undefined && /\p{Ll}/u.test(c);
const isDigit = (c: string | undefined) => c !== undefined && /\p{N}/u.test(c);

// True when text[i] begins a word or a camelCase part: after a non-word character, at a lower-to-upper or
// letter/digit change ("xChat", "aG", "4Chat"), or where an upper-case run hands over to a capitalised word ("MYChat").
function startsPart(text: string, i: number): boolean {
  const prev = text[i - 1];
  const cur = text[i];
  if (!isWordChar(prev)) return true;
  if (isDigit(prev) !== isDigit(cur)) return true;
  if (isLower(prev) && isUpper(cur)) return true;
  return isUpper(prev) && isUpper(cur) && isLower(text[i + 1]);
}

// A match is innocent when:
//  - it contains separators and starts in the middle of a word ("side view", "code view", "sending mail",
//    "keeping lean"); a split brand starts a word or camelCase part, whatever follows it
//    ("Cur sor", "G mail", "Chat GPTs", "G mails", "xChat GPT", "aG mail", my_chat_gpt_key);
//  - it is the lowercase generic word "cursor" (cursorPosition, "move the cursor"); "Cursor", "CURSOR" and
//    split forms stay caught;
//  - it lies wholly inside an exact word from ALLOWED_WORDS (device, precursor, thunderbolt, gleaned, ...).
function innocent(normalised: string, hit: RegExpExecArray, brand: string, words: (readonly [number, number])[]): boolean {
  const start = hit.index;
  const end = start + hit[0].length;
  if (hit[0].length !== brand.replace(/\s+/g, '').length) return !startsPart(normalised, start);
  if (brand === 'Cursor' && hit[0] === 'cursor') return true;
  const word = words.find(([s, e]) => s <= start && end <= e);
  return word !== undefined && ALLOWED.has(normalised.slice(word[0], word[1]).toLowerCase());
}

export function findBrand(text: string): string | null {
  const normalised = normaliseForBrands(text);
  const words = [...normalised.matchAll(WORD)].map(w => [w.index, w.index + w[0].length] as const);
  for (const [i, matcher] of BRAND_MATCHERS.entries()) {
    const brand = BRANDS[i] ?? '';
    matcher.lastIndex = 0;
    for (let hit = matcher.exec(normalised); hit; hit = matcher.exec(normalised)) {
      if (!innocent(normalised, hit, brand, words)) return hit[0];
      matcher.lastIndex = hit.index + 1;
    }
  }
  return null;
}

const PNG_SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
const bytes = (...expected: number[]) => (b: Buffer) => expected.every((v, i) => b[i] === v);
const ascii = (expected: string, offset = 0) => (b: Buffer) => b.toString('latin1', offset, offset + expected.length) === expected;
// Known binary formats are skipped only when the file's own signature matches its extension.
export const BINARY_SIGNATURES: Record<string, (b: Buffer) => boolean> = {
  jpg: bytes(0xff, 0xd8, 0xff), jpeg: bytes(0xff, 0xd8, 0xff), gif: ascii('GIF8'),
  webp: b => ascii('RIFF')(b) && ascii('WEBP', 8)(b), gz: bytes(0x1f, 0x8b), tgz: bytes(0x1f, 0x8b), zip: ascii('PK\u0003\u0004'),
  ttf: b => bytes(0, 1, 0, 0)(b) || ascii('true')(b), otf: ascii('OTTO'), woff: ascii('wOFF'), woff2: ascii('wOF2'),
  wasm: ascii('\u0000asm'), hbc: bytes(0xc6, 0x1f, 0xbc, 0x03, 0xc1, 0x03, 0x19, 0x1f),
  m4a: ascii('ftyp', 4), mp4: ascii('ftyp', 4), mov: ascii('ftyp', 4), mp3: b => ascii('ID3')(b) || (b[0] === 0xff && ((b[1] ?? 0) & 0xe0) === 0xe0),
  ico: bytes(0, 0, 1, 0), pdf: ascii('%PDF-'),
};

// Text metadata of a PNG (tEXt, zTXt, iTXt chunks), or null if the buffer is not a PNG.
export function pngText(buffer: Buffer): string | null {
  if (buffer.length < 8 || !buffer.subarray(0, 8).equals(PNG_SIGNATURE)) return null;
  const parts: string[] = [];
  for (let at = 8; at + 8 <= buffer.length;) {
    const length = buffer.readUInt32BE(at);
    const type = buffer.toString('latin1', at + 4, at + 8);
    const data = buffer.subarray(at + 8, at + 8 + length);
    at += 12 + length;
    const nul = data.indexOf(0);
    try {
      if (type === 'tEXt') parts.push(data.toString('latin1').replace(/\0/g, ' '));
      else if (type === 'zTXt') parts.push(data.toString('latin1', 0, nul), inflateSync(data.subarray(nul + 2)).toString('latin1'));
      else if (type === 'iTXt') {
        const language = data.indexOf(0, nul + 3);
        const translated = data.indexOf(0, language + 1);
        const body = data.subarray(translated + 1);
        parts.push(data.toString('latin1', 0, nul), data.toString('utf8', nul + 3, translated), (data[nul + 1] ? inflateSync(body) : body).toString('utf8'));
      }
    } catch {
      parts.push(data.toString('latin1'));
    }
    if (type === 'IEND') break;
  }
  return parts.join('\n');
}

// Text to scan. PNGs: their text metadata. Files with a NUL byte: skipped only when they are a known binary
// format whose signature matches the extension; otherwise read as UTF-8 (NULs removed) and as UTF-16 LE/BE.
export function brandText(file: string): string | null {
  const buffer = readFileSync(file);
  const png = pngText(buffer);
  if (png !== null) return png;
  if (!buffer.subarray(0, 8000).includes(0)) return buffer.toString('utf8');
  if (BINARY_SIGNATURES[path.extname(file).slice(1).toLowerCase()]?.(buffer)) return null;
  const even = buffer.length % 2 ? Buffer.concat([buffer, Buffer.alloc(1)]) : Buffer.from(buffer);
  return [buffer.toString('utf8'), buffer.toString('utf16le'), even.swap16().toString('utf16le')].join('\n');
}

function brandHit(file: string): string | null {
  const text = brandText(file);
  return text === null ? null : findBrand(text);
}

function walkAll(dir: string, repoRoot: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (!BRAND_SKIP.includes(toPosix(path.relative(repoRoot, full)))) walkAll(full, repoRoot, out);
    } else if (entry.isFile()) out.push(full);
  }
  return out;
}

export function loadBrandAllowlist(appRoot: string): BrandAllowEntry[] {
  const file = path.join(appRoot, 'brand-allowlist.json');
  return existsSync(file) ? (JSON.parse(readFileSync(file, 'utf8')).entries as BrandAllowEntry[]) : [];
}

// Every file under the roots (repo-relative), except exact allowlisted files, must be free of brand strings.
export function scanBrands(repoRoot: string, roots: readonly string[] = BRAND_SCAN_ROOTS, allowlist: readonly BrandAllowEntry[] = []): Violation[] {
  const exempt = new Set(allowlist.map(entry => entry.path));
  const violations: Violation[] = [];
  for (const root of roots) {
    const abs = path.join(repoRoot, root);
    if (!existsSync(abs)) continue;
    for (const file of statSync(abs).isDirectory() ? walkAll(abs, repoRoot) : [abs]) {
      const rel = toPosix(path.relative(repoRoot, file));
      if (exempt.has(rel)) continue;
      const hit = brandHit(file);
      if (hit) violations.push({ file: rel, rule: 'brand-string', message: `contains "${hit}", a third-party brand or its advertisement copy` });
    }
  }
  return violations;
}

// The allowlist holds exact files only, each with a reason, and every entry must still be needed.
export function validateBrandAllowlist(repoRoot: string, allowlist: readonly BrandAllowEntry[]): string[] {
  const problems: string[] = [];
  const seen = new Set<string>();
  for (const entry of allowlist) {
    const say = (problem: string) => problems.push(`${entry.path}: ${problem}`);
    if (/[*?[\]{}]/.test(entry.path)) {
      say('must be an exact file path, not a pattern');
      continue;
    }
    if (/^opengame-expo\/(src\/|App\.tsx$|index\.ts$)/.test(entry.path)) {
      say('app source cannot be allowlisted');
      continue;
    }
    if (entry.path.startsWith('opengame-expo/proof/')) {
      say('proof prose cannot be allowlisted');
      continue;
    }
    const abs = path.join(repoRoot, entry.path);
    if (!existsSync(abs)) {
      say('does not exist');
      continue;
    }
    if (statSync(abs).isDirectory()) {
      say('must be a file, not a directory');
      continue;
    }
    if (!BRAND_SCAN_ROOTS.some(root => entry.path === root || entry.path.startsWith(`${root}/`))) say('is outside the brand scan roots');
    if (!entry.reason?.trim()) say('needs a reason');
    if (!brandHit(abs)) say('contains no brand string; remove the entry');
    if (seen.has(entry.path)) say('listed more than once');
    seen.add(entry.path);
  }
  return problems;
}

function main() {
  const appRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const repoRoot = path.resolve(appRoot, '..');
  const allowlist = loadBrandAllowlist(appRoot);
  const violations = [
    ...scan(appRoot, loadBanned(repoRoot)),
    ...scanBrands(repoRoot, BRAND_SCAN_ROOTS, allowlist).map(v => ({ ...v, file: path.relative(appRoot, path.join(repoRoot, v.file)) })),
    ...validateBrandAllowlist(repoRoot, allowlist).map(message => ({ file: 'brand-allowlist.json', rule: 'brand-allowlist', message })),
  ];
  if (violations.length === 0) {
    console.log(`licence-guard: OK (${path.relative(repoRoot, appRoot)}/ clean; brand scan: ${BRAND_SCAN_ROOTS.join(', ')}; ${allowlist.length} allowlisted files)`);
    return;
  }
  for (const v of violations) console.error(`licence-guard: ${v.rule}: ${v.file} ${v.message}. See ${LEDGER}.`);
  process.exitCode = 1;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
