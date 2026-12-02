// Phase 1: the list poster is a real frame of the template. This renders the same Skia subtree the list
// row draws (ScaledScene at the poster frame and poster scale) headlessly, at device pixel size, then
//   1. checks pixels against values derived from frameState and the design tokens, and
//   2. compares each poster with its committed golden in proof/p1-poster (UPDATE_GOLDENS=1 rewrites them).
// Run: npm run test:render   (config: jest.render.config.json)
import { beforeAll, describe, expect, it } from '@jest/globals';
import { AlphaType, ColorType, drawOffscreen, getSkiaExports, makeOffscreenSurface, type SkImage } from '@shopify/react-native-skia/lib/commonjs/headless';
import { LoadSkiaWeb } from '@shopify/react-native-skia/lib/commonjs/web/LoadSkiaWeb';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { frameState, lastTick } from '../render/frameState';
import { POSTER_WIDTH, posterTick } from '../render/poster';
import { CARD, GROUND_Y } from '../render/RevealScene';
import { ScaledScene } from '../render/ScaledScene';
import { voiceReveal } from '../templates/voice-reveal';
import { themes, type ThemeName } from '../theme/tokens';

const GOLDEN_DIR = path.join(__dirname, '../../proof/p1-poster');
const UPDATE = process.env.UPDATE_GOLDENS === '1';
// A 3x screen: the list row's 112 pt poster is 336 device pixels wide.
const DENSITY = 3;
const W = POSTER_WIDTH * DENSITY;
const SCALE = W / voiceReveal.canvas.width;
const H = Math.round(voiceReveal.canvas.height * SCALE);
const THEMES: ThemeName[] = ['light', 'dark'];
const RGBA = { width: 1, height: 1, colorType: ColorType.RGBA_8888, alphaType: AlphaType.Unpremul };

const rendered = new Map<ThemeName, SkImage>();
const rgb = (hex: string) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));

function pixel(image: SkImage, x: number, y: number): number[] {
  const data = image.readPixels(Math.round(x), Math.round(y), RGBA);
  if (!data) throw new Error(`no pixel at ${x},${y}`);
  return Array.from(data).slice(0, 3);
}
function expectColour(actual: number[], expected: number[], tolerance = 1) {
  expect(actual.map((v, i) => Math.abs(v - (expected[i] ?? 0)) <= tolerance)).toEqual([true, true, true]);
}
function distinctColours(image: SkImage): number {
  const seen = new Set<string>();
  for (let y = 4; y < H; y += 12) for (let x = 4; x < W; x += 12) seen.add(pixel(image, x, y).join(','));
  return seen.size;
}

beforeAll(async () => {
  await LoadSkiaWeb();
  const errors: unknown[][] = [];
  const original = console.error;
  console.error = (...args: unknown[]) => { errors.push(args); };
  try {
    const state = frameState(voiceReveal, posterTick(voiceReveal));
    for (const theme of THEMES) {
      const surface = makeOffscreenSurface(W, H);
      rendered.set(theme, await drawOffscreen(surface, <ScaledScene template={voiceReveal} state={state} theme={themes[theme]} scale={SCALE} />));
    }
  } finally {
    console.error = original;
  }
  if (errors.length) throw new Error(`rendering logged ${errors.length} error(s), first: ${String(errors[0]?.[0])}`);
  for (const [theme, image] of rendered) {
    if (distinctColours(image) < 3) throw new Error(`${theme} poster rendered blank or near-blank; refusing to compare or write goldens`);
  }
  if (UPDATE) {
    mkdirSync(GOLDEN_DIR, { recursive: true });
    for (const [theme, image] of rendered) writeFileSync(path.join(GOLDEN_DIR, `poster-${theme}.png`), image.encodeToBytes());
  }
}, 60000);

describe('headless Skia render of the list poster', () => {
  it('uses the template-chosen poster frame: frame 348, the settled title card (tick 696)', () => {
    expect(voiceReveal.posterFrame).toBe(348);
    expect(posterTick(voiceReveal)).toBe(696);
    expect(posterTick(voiceReveal)).toBe(lastTick(voiceReveal));
  });

  it('is drawn at the 16:9 poster size, 112 pt wide', () => {
    expect(POSTER_WIDTH).toBe(112);
    expect([W, H]).toEqual([336, 189]);
  });

  it.each(THEMES)('%s: the title card and its brand dot are shown over the faded scene', theme => {
    const tokens = themes[theme];
    const image = rendered.get(theme) as SkImage;
    expectColour(pixel(image, 200 * SCALE, (GROUND_Y + 80) * SCALE), rgb(tokens.inset));
    expectColour(pixel(image, (voiceReveal.canvas.width / 2) * SCALE, 300 * SCALE), rgb(tokens.raised));
    expectColour(pixel(image, CARD.dot.x * SCALE, CARD.dot.y * SCALE), rgb(tokens.brand));
  });

  it.each(THEMES)('%s poster matches its golden', theme => {
    const file = path.join(GOLDEN_DIR, `poster-${theme}.png`);
    expect(existsSync(file)).toBe(true);
    const { Skia } = getSkiaExports();
    const golden = Skia.Image.MakeImageFromEncoded(Skia.Data.fromBytes(new Uint8Array(readFileSync(file))));
    const image = rendered.get(theme);
    if (!golden || !image) throw new Error(`cannot compare the ${theme} poster`);
    expect([golden.width(), golden.height()]).toEqual([W, H]);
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
