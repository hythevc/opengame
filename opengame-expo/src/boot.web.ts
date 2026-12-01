import { registerRootComponent } from 'expo';
import { LoadSkiaWeb } from '@shopify/react-native-skia/lib/module/web';

// Decision D3: the web build exists only to verify milestone 2; it is not shipped.
// CanvasKit (served from /canvaskit.wasm) must load before any Skia module runs.
LoadSkiaWeb({ locateFile: (file: string) => `/${file}` })
  .then(() => import('../App'))
  .then(({ default: App }) => registerRootComponent(App));
