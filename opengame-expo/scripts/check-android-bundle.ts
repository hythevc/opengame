// Proves the native Android bundle carries no web or WebView code (decision D3 keeps the web
// export a verification harness only). Reads the source map written by
//   expo export --platform android --output-dir dist/android --dump-sourcemap
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const BANNED_IN_NATIVE = ['react-native-web', 'react-dom', '@expo/metro-runtime', 'canvaskit-wasm', 'react-native-webview', '@expo/dom-webview'];
export const REQUIRED_IN_NATIVE = ['src/render/RevealCanvas.tsx', 'src/sim/clock.ts', 'App.tsx'];

export function checkSources(sources: readonly string[]): string[] {
  const problems: string[] = [];
  for (const pkg of BANNED_IN_NATIVE) {
    const hits = sources.filter(source => source.includes(`node_modules/${pkg}/`)).length;
    if (hits) problems.push(`${hits} module(s) from ${pkg} are in the native bundle`);
  }
  for (const file of REQUIRED_IN_NATIVE) if (!sources.some(source => source.endsWith(file))) problems.push(`${file} is missing from the native bundle`);
  return problems;
}

function main() {
  const appRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const dir = path.join(appRoot, 'dist/android/_expo/static/js/android');
  const map = existsSync(dir) ? readdirSync(dir).find(name => name.endsWith('.map')) : undefined;
  if (!map) {
    console.error('check-android-bundle: no source map; export with --dump-sourcemap first');
    process.exitCode = 1;
    return;
  }
  const sources: string[] = JSON.parse(readFileSync(path.join(dir, map), 'utf8')).sources ?? [];
  const problems = checkSources(sources);
  if (problems.length === 0) console.log(`check-android-bundle: OK (${sources.length} modules; no web or WebView packages)`);
  for (const problem of problems) console.error(`check-android-bundle: ${problem}`);
  if (problems.length) process.exitCode = 1;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
