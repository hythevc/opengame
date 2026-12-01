// Stop condition "Expo SDK mismatch": fails when the npm `latest` Expo SDK (the one
// Expo Go on the stores runs) differs from the SDK this app pins.
//   node --experimental-strip-types opengame-expo/scripts/check-expo-sdk.ts
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const PINNED_SDK = 58;

export function sdkMajor(version: string): number {
  const match = /^(\d+)\.\d+\.\d+/.exec(version);
  if (!match) throw new Error(`Not an Expo version: ${JSON.stringify(version)}`);
  return Number(match[1]);
}

export function compareSdk(latest: string, pinned = PINNED_SDK): { ok: boolean; message: string } {
  const major = sdkMajor(latest);
  return major === pinned
    ? { ok: true, message: `check-expo-sdk: OK (npm latest expo ${latest} = SDK ${pinned})` }
    : { ok: false, message: `check-expo-sdk: SDK MISMATCH: npm latest expo is ${latest} (SDK ${major}) but the app pins SDK ${pinned}. Stop and report per the Phase 1 brief.` };
}

async function main() {
  const response = await fetch('https://registry.npmjs.org/expo', { headers: { accept: 'application/vnd.npm.install-v1+json' } });
  if (!response.ok) throw new Error(`npm registry returned HTTP ${response.status}`);
  const latest = (await response.json())?.['dist-tags']?.latest;
  const result = compareSdk(String(latest));
  (result.ok ? console.log : console.error)(result.message);
  if (!result.ok) process.exitCode = 1;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
