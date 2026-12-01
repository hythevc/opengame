// Keeps opengame-expo/package.json engines.node honest: it must contain the Node actually running
// the checks, and stay inside the Node range Expo SDK 58 supports. Node built-ins only:
//   node --experimental-strip-types opengame-expo/scripts/check-node-engine.ts
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export type Version = [number, number, number];
export type Interval = { min: Version; max: Version | null }; // [min, max); null means no upper bound

const FORMAT = 'engines.node must be written as ">=X.Y.Z <MAJOR"';

export function parseVersion(text: string): Version {
  const match = /^v?(\d+)\.(\d+)\.(\d+)$/.exec(text.trim());
  if (!match) throw new Error(`Not a Node version: ${JSON.stringify(text)}`);
  return [Number(match[1]), Number(match[2]), Number(match[3])];
}

const compare = (a: Version, b: Version) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
const inside = ({ min, max }: Interval, v: Version) => compare(v, min) >= 0 && (max === null || compare(v, max) < 0);

// Only the explicit ">=X.Y.Z <MAJOR" form, so a loose range cannot silently claim unverified Node versions.
export function parseEngineRange(range: string): Interval {
  const match = /^>=(\d+\.\d+\.\d+) <(\d+)$/.exec(range.trim());
  if (!match?.[1] || !match[2]) throw new Error(`${FORMAT}; got ${JSON.stringify(range)}`);
  return { min: parseVersion(match[1]), max: [Number(match[2]), 0, 0] };
}

// Parses the forms Expo uses: "^A.B.C" and ">=A.B.C", joined by "||".
export function parseExpoRange(range: string): Interval[] {
  return range.split('||').map(part => {
    const text = part.trim();
    const caret = /^\^(\d+\.\d+\.\d+)$/.exec(text);
    if (caret?.[1]) {
      const min = parseVersion(caret[1]);
      return { min, max: [min[0] + 1, 0, 0] as Version };
    }
    const atLeast = /^>=\s*(\d+\.\d+\.\d+)$/.exec(text);
    if (atLeast?.[1]) return { min: parseVersion(atLeast[1]), max: null };
    throw new Error(`Unsupported Expo engines.node part: ${JSON.stringify(text)}`);
  });
}

function containedIn(inner: Interval, outer: Interval): boolean {
  if (compare(inner.min, outer.min) < 0) return false;
  if (outer.max === null) return true;
  return inner.max !== null && compare(inner.max, outer.max) <= 0;
}

export function checkEngine({ range, runtime, expoRange }: { range: string; runtime: string; expoRange: string }): string[] {
  const problems: string[] = [];
  const declared = parseEngineRange(range);
  if (!inside(declared, parseVersion(runtime))) {
    problems.push(`Node ${runtime} is outside the verified range ${range}; run npm run verify on it, then widen engines.node`);
  }
  if (!parseExpoRange(expoRange).some(outer => containedIn(declared, outer))) {
    problems.push(`engines.node ${range} is not inside the Node range Expo supports (${expoRange})`);
  }
  return problems;
}

function main() {
  const appRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const pkg = JSON.parse(readFileSync(path.join(appRoot, 'package.json'), 'utf8'));
  const expo = JSON.parse(readFileSync(path.join(appRoot, 'node_modules/expo/package.json'), 'utf8'));
  const range: string | undefined = pkg.engines?.node;
  if (!range) {
    console.error('check-node-engine: opengame-expo/package.json has no engines.node');
    process.exitCode = 1;
    return;
  }
  const problems = checkEngine({ range, runtime: process.versions.node, expoRange: expo.engines.node });
  for (const problem of problems) console.error(`check-node-engine: ${problem}`);
  if (problems.length) {
    process.exitCode = 1;
    return;
  }
  console.log(`check-node-engine: OK (Node ${process.versions.node} within engines.node ${range}; inside expo@${expo.version} range ${expo.engines.node})`);
  const ci = path.resolve(appRoot, '../.github/workflows/ci.yml');
  const pin = existsSync(ci) ? /node-version:\s*'?([\d.]+)'?/.exec(readFileSync(ci, 'utf8'))?.[1] : undefined;
  if (pin && !inside(parseEngineRange(range), parseVersion(pin))) {
    console.log(`check-node-engine: note: root CI pins Node ${pin}, outside the verified range; the app has no CI of its own yet`);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
