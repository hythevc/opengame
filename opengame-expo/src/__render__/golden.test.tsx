// Milestone 3: renders the template's Skia scene headlessly (Skia/CanvasKit in Node: no browser,
// no DOM, no WebView) with the same RevealScene element tree the app draws, then
//   1. checks pixels against values derived from frameState and the design tokens, and
//   2. compares each frame with its committed golden in proof/m3 (UPDATE_GOLDENS=1 rewrites them).
// Run: npm run test:render   (config: jest.render.config.json)
import { beforeAll, describe, expect, it } from '@jest/globals';
import { AlphaType, ColorType, drawOffscreen, getSkiaExports, makeOffscreenSurface, type SkImage } from '@shopify/react-native-skia/lib/commonjs/headless';
import { LoadSkiaWeb } from '@shopify/react-native-skia/lib/commonjs/web/LoadSkiaWeb';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { frameState } from '../render/frameState';
import { CARD, GROUND_Y, RevealScene } from '../render/RevealScene';
import { voiceReveal } from '../templates/voice-reveal';
import { themes, type ThemeName } from '../theme/tokens';

const GOLDEN_DIR = path.join(__dirname, '../../proof/m3');
const UPDATE = process.env.UPDATE_GOLDENS === '1';
const { width: W, height: H } = voiceReveal.canvas;
const FRAMES: { theme: ThemeName; tick: number }[] = [
  ...[0, 36, 150, 300, 440, 696].map(tick => ({ theme: 'light' as const, tick })),
  { theme: 'dark', tick: 440 },
];
const RGBA = { width: 1, height: 1, colorType: ColorType.RGBA_8888, alphaType: AlphaType.Unpremul };

const rendered = new Map<string, SkImage>();
const key = (theme: ThemeName, tick: number) => `${theme}-tick-${String(tick).padStart(3, '0')}`;
const rgb = (hex: string) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
const mix = (a: string, b: string, t: number) => rgb(a).map((v, i) => v * t + (rgb(b)[i] ?? 0) * (1 - t));

function pixel(image: SkImage, x: number, y: number): number[] {
  const data = image.readPixels(x, y, RGBA);
  if (!data) throw new Error(`no pixel at ${x},${y}`);
  return Array.from(data).slice(0, 3);
}
function expectColour(actual: number[], expected: number[], tolerance = 1) {
  expect(actual.map((v, i) => Math.abs(v - (expected[i] ?? 0)) <= tolerance)).toEqual([true, true, true]);
}

// A failed draw can still return an image; count distinct colours on a coarse grid to catch blank frames.
function distinctColours(image: SkImage): number {
  const seen = new Set<string>();
  for (let y = 10; y < H; y += 40) for (let x = 10; x < W; x += 40) seen.add(pixel(image, x, y).join(','));
  return seen.size;
}

beforeAll(async () => {
  await LoadSkiaWeb();
  const errors: unknown[][] = [];
  const original = console.error;
  console.error = (...args: unknown[]) => { errors.push(args); };
  try {
    for (const { theme, tick } of FRAMES) {
      const surface = makeOffscreenSurface(W, H);
      const state = frameState(voiceReveal, tick);
      rendered.set(key(theme, tick), await drawOffscreen(surface, <RevealScene template={voiceReveal} state={state} theme={themes[theme]} />));
    }
  } finally {
    console.error = original;
  }
  if (errors.length) throw new Error(`rendering logged ${errors.length} error(s), first: ${String(errors[0]?.[0])}`);
  for (const [name, image] of rendered) {
    if (distinctColours(image) < 3) throw new Error(`${name} rendered blank or near-blank; refusing to compare or write goldens`);
  }
  if (UPDATE) {
    mkdirSync(GOLDEN_DIR, { recursive: true });
    for (const [name, image] of rendered) writeFileSync(path.join(GOLDEN_DIR, `${name}.png`), image.encodeToBytes());
    writeFilmstrip();
  }
}, 60000);

// Reviewer artifact: the six light-theme frames at half size, two per row.
function writeFilmstrip() {
  const { Skia } = getSkiaExports();
  const surface = makeOffscreenSurface(W, (H / 2) * 3);
  const canvas = surface.getCanvas();
  const paint = Skia.Paint();
  FRAMES.filter(f => f.theme === 'light').forEach(({ tick }, i) => {
    const image = rendered.get(key('light', tick));
    if (!image) return;
    canvas.drawImageRect(image, Skia.XYWHRect(0, 0, W, H), Skia.XYWHRect((i % 2) * (W / 2), Math.floor(i / 2) * (H / 2), W / 2, H / 2), paint);
  });
  surface.flush();
  writeFileSync(path.join(GOLDEN_DIR, 'filmstrip-light.png'), surface.makeImageSnapshot().encodeToBytes());
}

describe('headless Skia render of the template scene', () => {
  const light = themes.light;
  const at = (tick: number) => rendered.get(key('light', tick)) as SkImage;

  it('tick 0: scene, tiles and ground drawn; card not yet visible', () => {
    expectColour(pixel(at(0), 200, GROUND_Y + 80), rgb(light.border));
    expectColour(pixel(at(0), 210, 495), rgb(light.panel));
    expectColour(pixel(at(0), CARD.x + 40, CARD.y + 20), rgb(light.inset));
  });

  it('tick 0: the orb is a green radial gradient between brand and accent', () => {
    const [r = 0, g = 0, b = 0] = pixel(at(0), W / 2, 300);
    expect(g - Math.max(r, b)).toBeGreaterThan(80);
  });

  it('tick 440: the ground band blends border into inset by the scene opacity', () => {
    const state = frameState(voiceReveal, 440);
    expect(state.sceneOpacity).toBeGreaterThan(0.1);
    expect(state.sceneOpacity).toBeLessThan(0.9);
    expectColour(pixel(at(440), 200, GROUND_Y + 80), mix(light.border, light.inset, state.sceneOpacity), 2);
  });

  it('tick 696: scene and orb gone; title card and its brand dot fully shown', () => {
    expectColour(pixel(at(696), 200, GROUND_Y + 80), rgb(light.inset));
    expectColour(pixel(at(696), W / 2, 300), rgb(light.raised));
    expectColour(pixel(at(696), CARD.dot.x, CARD.dot.y), rgb(light.brand));
  });

  it('dark theme uses the dark tokens', () => {
    const dark = themes.dark;
    const state = frameState(voiceReveal, 440);
    expectColour(pixel(rendered.get(key('dark', 440)) as SkImage, 200, GROUND_Y + 80), mix(dark.border, dark.inset, state.sceneOpacity), 2);
  });

  it.each(FRAMES.map(f => key(f.theme, f.tick)))('%s matches its golden frame', name => {
    const file = path.join(GOLDEN_DIR, `${name}.png`);
    expect(existsSync(file)).toBe(true);
    const { Skia } = getSkiaExports();
    const golden = Skia.Image.MakeImageFromEncoded(Skia.Data.fromBytes(new Uint8Array(readFileSync(file))));
    const image = rendered.get(name);
    if (!golden || !image) throw new Error(`cannot compare ${name}`);
    const info = { width: W, height: H, colorType: ColorType.RGBA_8888, alphaType: AlphaType.Unpremul };
    const a = image.readPixels(0, 0, info) as Uint8Array;
    const b = golden.readPixels(0, 0, info) as Uint8Array;
    let differing = 0;
    for (let i = 0; i < a.length; i += 4) {
      if (Math.max(Math.abs(a[i]! - b[i]!), Math.abs(a[i + 1]! - b[i + 1]!), Math.abs(a[i + 2]! - b[i + 2]!), Math.abs(a[i + 3]! - b[i + 3]!)) > 2) differing += 1;
    }
    expect(differing / (W * H)).toBeLessThanOrEqual(0.001);
  });
});
