// Build-output brand scan: the shipped Android Hermes bytecode and the web export are checked with the
// same matcher as the source guard. It catches brands that only appear after minification, such as a
// name split across a variable and a literal, which the minifier folds back into one string.
//   node --experimental-strip-types opengame-expo/scripts/check-bundle-brands.ts android|web [outDir]
// Hermes stores its strings back to back, so the bytecode is read string by string through
// `hermesc -dump-bytecode` (hermes-compiler, installed with react-native) instead of as raw bytes.
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { findBrand } from './licence-guard.ts';

export type BundleHit = { file: string; where: string; brand: string; text?: string };
export type SourceMap = { sources: string[]; sourcesContent?: (string | null)[] };
export type BundleAllowEntry = { text: string; reason: string };

const appRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const HERMESC = path.join(appRoot, 'node_modules/hermes-compiler/hermesc/linux64-bin/hermesc');
const ENTRY = /^([is]\d+)\[(ASCII|UTF-16)[^\]]*\](?: #[0-9A-F]+)?: (.*)$/;

// "\x20\x00\xB7\x00" in a UTF-16 entry is little-endian UTF-16 bytes.
function decodeUtf16Entry(text: string): string {
  const bytes: number[] = [];
  for (let i = 0; i < text.length;) {
    const escape = /^\\x([0-9A-Fa-f]{2})/.exec(text.slice(i, i + 4));
    if (escape?.[1]) {
      bytes.push(parseInt(escape[1], 16));
      i += 4;
    } else {
      bytes.push(text.charCodeAt(i) & 0xff);
      i += 1;
    }
  }
  return Buffer.from(bytes).toString('utf16le');
}

// Strings of the Global String Table in a `hermesc -dump-bytecode` listing.
export function hermesStrings(dump: string): { id: string; text: string }[] {
  const strings: { id: string; text: string }[] = [];
  let inTable = false;
  for (const line of dump.split('\n')) {
    if (line.startsWith('Global String Table:')) {
      inTable = true;
      continue;
    }
    if (!inTable) continue;
    if (line.trim() === '') break;
    const entry = ENTRY.exec(line);
    if (!entry?.[1] || !entry[2] || entry[3] === undefined) throw new Error(`Unrecognised string table line: ${line.slice(0, 80)}`);
    strings.push({ id: entry[1], text: entry[2] === 'UTF-16' ? decodeUtf16Entry(entry[3]) : entry[3] });
  }
  if (!inTable) throw new Error('No Global String Table in the Hermes dump');
  return strings;
}

export function scanStrings(file: string, strings: { id: string; text: string }[]): BundleHit[] {
  return strings.flatMap(({ id, text }) => {
    const brand = findBrand(text);
    return brand ? [{ file, where: `string ${id} ${JSON.stringify(text.slice(0, 60))}`, brand, text }] : [];
  });
}

// A JavaScript bundle keeps its own delimiters; read it as latin1 and as UTF-16.
export function scanJs(file: string, buffer: Buffer): BundleHit[] {
  return (['latin1', 'utf16le'] as const).flatMap(encoding => {
    const brand = findBrand(buffer.toString(encoding));
    return brand ? [{ file, where: encoding, brand }] : [];
  });
}

export function loadBundleAllowlist(): BundleAllowEntry[] {
  return JSON.parse(readFileSync(path.join(appRoot, 'bundle-string-allowlist.json'), 'utf8')).entries as BundleAllowEntry[];
}

// An allowlisted exact string passes only if the source map proves it comes from node_modules and from
// no app source. Without a source map, or with any app source containing it, it stays a hit.
export function applyBundleAllowlist(hits: BundleHit[], map: SourceMap | null, allowlist: readonly BundleAllowEntry[]): BundleHit[] {
  return hits.filter(hit => {
    if (hit.text === undefined || !allowlist.some(entry => entry.text === hit.text)) return true;
    if (!map?.sourcesContent) return true;
    const containing = map.sources.filter((_, i) => map.sourcesContent?.[i]?.includes(hit.text as string));
    return containing.length === 0 || containing.some(source => !source.includes('/node_modules/'));
  });
}

const filesUnder = (dir: string, ext: string): string[] =>
  !existsSync(dir) ? [] : readdirSync(dir).flatMap(name => {
    const full = path.join(dir, name);
    return statSync(full).isDirectory() ? filesUnder(full, ext) : full.endsWith(ext) ? [full] : [];
  });

export function scanBuild(target: 'android' | 'web', outDir: string): { hits: BundleHit[]; files: number; units: number } {
  if (target === 'android') {
    const files = filesUnder(outDir, '.hbc');
    let units = 0;
    const hits = files.flatMap(file => {
      const strings = hermesStrings(execFileSync(HERMESC, ['-dump-bytecode', file], { encoding: 'utf8', maxBuffer: 1024 * 1024 * 1024 }));
      units += strings.length;
      const map = existsSync(`${file}.map`) ? (JSON.parse(readFileSync(`${file}.map`, 'utf8')) as SourceMap) : null;
      return applyBundleAllowlist(scanStrings(path.relative(appRoot, file), strings), map, loadBundleAllowlist());
    });
    return { hits, files: files.length, units };
  }
  const files = filesUnder(outDir, '.js');
  const hits = files.flatMap(file => scanJs(path.relative(appRoot, file), readFileSync(file)));
  return { hits, files: files.length, units: files.length };
}

function main() {
  const target = process.argv[2];
  if (target !== 'android' && target !== 'web') {
    console.error('usage: check-bundle-brands.ts android|web [outDir]');
    process.exitCode = 2;
    return;
  }
  const outDir = path.resolve(appRoot, process.argv[3] ?? `dist/${target}`);
  const { hits, files, units } = scanBuild(target, outDir);
  if (files === 0) {
    console.error(`check-bundle-brands: no ${target} bundle under ${path.relative(appRoot, outDir)}; export it first`);
    process.exitCode = 1;
    return;
  }
  for (const hit of hits) console.error(`check-bundle-brands: ${hit.file} ${hit.where} contains "${hit.brand}"`);
  if (hits.length) process.exitCode = 1;
  else console.log(`check-bundle-brands: OK (${target}: ${files} file(s), ${units} ${target === 'android' ? 'Hermes strings' : 'bundles'}; no brand)`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
