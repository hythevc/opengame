// Dependency policy (dispatcher decision D2): free OSS licences only, exact pins,
// and no install scripts from unvetted packages. Node built-ins only:
//   node --experimental-strip-types opengame-expo/scripts/check-licences.ts
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// SPDX identifiers accepted for any package in the lockfile.
export const ALLOWED_LICENCES = new Set([
  'MIT', 'MIT-0', 'ISC', '0BSD', 'BSD-2-Clause', 'BSD-3-Clause', 'Apache-2.0', 'BlueOak-1.0.0',
  'Unlicense', 'CC0-1.0', 'Python-2.0',
  'MPL-2.0', // file-level copyleft; used unmodified (lightningcss, Expo CLI build tooling)
  'CC-BY-4.0', // data licence with attribution (caniuse-lite browser data, build tooling)
]);

// Packages that declare install scripts. With ignore-scripts=true none of them runs.
export const VETTED_INSTALL_SCRIPTS: Record<string, string> = {
  '@parcel/watcher': 'build-from-source fallback only; the prebuilt platform package is used',
  fsevents: 'macOS-only optional dependency; not installed on Linux',
};

export type Finding = { rule: string; message: string };

export function licenceAllowed(expression: string | undefined): boolean {
  if (!expression) return false;
  const text = expression.replace(/[()]/g, ' ').trim();
  return text.split(/\s+OR\s+/).some(option => option.split(/\s+AND\s+/).every(id => ALLOWED_LICENCES.has(id.trim())));
}

const nameOf = (lockPath: string) => lockPath.slice(lockPath.lastIndexOf('node_modules/') + 'node_modules/'.length);

export function checkApp(appRoot: string): { findings: Finding[]; packages: number } {
  const findings: Finding[] = [];
  const npmrc = path.join(appRoot, '.npmrc');
  if (!existsSync(npmrc) || !/^ignore-scripts\s*=\s*true\s*$/m.test(readFileSync(npmrc, 'utf8'))) {
    findings.push({ rule: 'install-scripts-enabled', message: '.npmrc must set ignore-scripts=true' });
  }
  const pkg = JSON.parse(readFileSync(path.join(appRoot, 'package.json'), 'utf8'));
  for (const field of ['dependencies', 'devDependencies']) {
    for (const [name, version] of Object.entries<string>(pkg[field] ?? {})) {
      if (!/^\d+\.\d+\.\d+$/.test(version)) findings.push({ rule: 'unpinned', message: `${field}.${name} is "${version}"; pin an exact version` });
    }
  }
  const lockFile = path.join(appRoot, 'package-lock.json');
  if (!existsSync(lockFile)) {
    findings.push({ rule: 'no-lockfile', message: 'package-lock.json is missing' });
    return { findings, packages: 0 };
  }
  const entries = Object.entries<Record<string, unknown>>(JSON.parse(readFileSync(lockFile, 'utf8')).packages ?? {}).filter(([key]) => key !== '');
  for (const [key, entry] of entries) {
    const name = nameOf(key);
    const licence = typeof entry.license === 'string' ? entry.license : undefined;
    if (!licenceAllowed(licence)) findings.push({ rule: 'licence', message: `${name}@${entry.version} has licence ${JSON.stringify(licence ?? null)}, which is not on the OSS allowlist` });
    if (entry.hasInstallScript && !VETTED_INSTALL_SCRIPTS[name]) findings.push({ rule: 'install-script', message: `${name}@${entry.version} declares an install script and is not vetted` });
  }
  return { findings, packages: entries.length };
}

function main() {
  const appRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const { findings, packages } = checkApp(appRoot);
  if (findings.length === 0) {
    console.log(`check-licences: OK (${packages} lockfile packages, all allowed; install scripts disabled; direct versions exact)`);
    return;
  }
  for (const f of findings) console.error(`check-licences: ${f.rule}: ${f.message}. See docs/correction-ledger.md.`);
  process.exitCode = 1;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
