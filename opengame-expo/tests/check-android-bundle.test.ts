import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkSources } from '../scripts/check-android-bundle.ts';

const app = ['/x/opengame-expo/App.tsx', '/x/opengame-expo/src/render/RevealCanvas.tsx', '/x/opengame-expo/src/sim/clock.ts'];

test('a native bundle with the app and no web packages passes', () => {
  assert.deepEqual(checkSources([...app, '/x/node_modules/react-native/index.js', '/x/node_modules/@shopify/react-native-skia/lib/index.js']), []);
});

test('web or WebView packages in the native bundle fail', () => {
  const web = ['react-native', 'web'].join('-');
  assert.deepEqual(checkSources([...app, `/x/node_modules/${web}/dist/index.js`, '/x/node_modules/react-dom/client.js', '/x/node_modules/react-dom/index.js']), [
    `1 module(s) from ${web} are in the native bundle`,
    '2 module(s) from react-dom are in the native bundle',
  ]);
});

test('a bundle missing the app sources fails', () => {
  assert.deepEqual(checkSources(['/x/node_modules/react-native/index.js']), [
    'src/render/RevealCanvas.tsx is missing from the native bundle',
    'src/sim/clock.ts is missing from the native bundle',
    'App.tsx is missing from the native bundle',
  ]);
});
