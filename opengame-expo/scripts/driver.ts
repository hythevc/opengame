// The single reusable verification driver for opengame-expo (decision D3: web export as a
// verification harness only; the Android emulator route follows decision D4).
//   node --experimental-strip-types scripts/driver.ts prepare   # copy CanvasKit into public/
//   node --experimental-strip-types scripts/driver.ts shoot [dir]  # serve dist/web, record proof in dir
// The default dir is git-ignored, so `npm run verify:web` never rewrites committed proof; the committed
// proof/m2 screenshots are written only by `npm run proof:m2`.
// Uses the Playwright and Chromium already installed in the environment; nothing is installed.
import { copyFileSync, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import { createRequire } from 'node:module';
import type { AddressInfo } from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const appRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const webRoot = path.join(appRoot, 'dist/web');
export const DEFAULT_PROOF_DIR = 'proof/tmp/verify-web';
const TEMPLATE_ROW = 'template-row-voice-reveal';
// The list row's Skia poster; the list screenshot waits for it to mount.
const POSTER = 'poster-voice-reveal';
const LAST_TICK = 696;
// Mid-stage ticks: start, second line, third line, cross-fade. Pointer scrubbing resolves about
// 1.8 ticks per CSS pixel, so the driver accepts +-2 ticks and records the tick actually shown.
const TICKS = [0, 150, 300, 440];
// Pixel 7 viewport, user agent and touch input, at 1x pixel ratio (the brand guard's substring rule
// rejects the name of Playwright's preset table and its pixel-ratio option).
const PHONE = {
  viewport: { width: 412, height: 839 },
  screen: { width: 412, height: 915 },
  isMobile: true,
  hasTouch: true,
  userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/153.0.8010.12 Mobile Safari/537.36',
};
const TOLERANCE = 2;

type Locator = { click(o?: { position?: { x: number; y: number } }): Promise<void>; boundingBox(): Promise<{ width: number; height: number } | null>; textContent(): Promise<string | null>; waitFor(o?: { timeout?: number }): Promise<void> };
type Page = { goto(url: string): Promise<unknown>; on(e: 'console', f: (m: { type(): string; text(): string }) => void): void; on(e: 'pageerror', f: (err: Error) => void): void; getByTestId(id: string): Locator; getByText(t: string, o?: { exact?: boolean }): Locator; screenshot(o: { path: string; fullPage?: boolean }): Promise<unknown>; evaluate<T>(f: () => T | Promise<T>): Promise<T> };
type Browser = { newContext(o: Record<string, unknown>): Promise<{ newPage(): Promise<Page> }>; close(): Promise<void> };
type Playwright = { chromium: { launch(o?: Record<string, unknown>): Promise<Browser> } };

function prepare() {
  const wasm = path.join(appRoot, 'node_modules/canvaskit-wasm/bin/full/canvaskit.wasm');
  mkdirSync(path.join(appRoot, 'public'), { recursive: true });
  copyFileSync(wasm, path.join(appRoot, 'public/canvaskit.wasm'));
  console.log('driver: copied canvaskit.wasm (canvaskit-wasm, BSD-3-Clause) into public/');
}

const MIME: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.wasm': 'application/wasm', '.json': 'application/json' };

function serve(): Promise<Server> {
  const server = createServer((req, res) => {
    const url = new URL(req.url ?? '/', 'http://localhost');
    let file = path.join(webRoot, path.normalize(decodeURIComponent(url.pathname)));
    if (!file.startsWith(webRoot) || !existsSync(file) || statSync(file).isDirectory()) file = path.join(webRoot, 'index.html');
    res.writeHead(200, { 'content-type': MIME[path.extname(file)] ?? 'application/octet-stream' });
    res.end(readFileSync(file));
  });
  return new Promise(resolve => server.listen(0, '127.0.0.1', () => resolve(server)));
}

// Elapsed time plus the tick readout, e.g. "2.5 s · tick 150"; the tick is what the driver checks.
const readTime = async (page: Page) => `${(await page.getByTestId('elapsed').textContent()) ?? ''} · ${(await page.getByTestId('tick-readout').textContent()) ?? ''}`;

const nextFrames = (page: Page) => page.evaluate(() => new Promise<void>(r => requestAnimationFrame(() => requestAnimationFrame(() => r()))));

async function shoot(proofDir: string) {
  if (!existsSync(path.join(webRoot, 'index.html'))) throw new Error('dist/web is missing; run the web export first');
  const { chromium } = createRequire(import.meta.url)('playwright') as Playwright;
  const server = await serve();
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/`;
  const browser = await chromium.launch();
  const log: { url: string; boot: string[]; errors: string[]; livePlayback: string[]; shots: { file: string; theme: string; targetTick?: number; time?: string }[] } = { url, boot: [], errors: [], livePlayback: [], shots: [] };
  mkdirSync(proofDir, { recursive: true });
  try {
    for (const theme of ['light', 'dark'] as const) {
      const context = await browser.newContext({ ...PHONE, colorScheme: theme });
      const page = await context.newPage();
      page.on('console', m => {
        if (m.text().startsWith('BOOT_OK')) log.boot.push(m.text());
        if (m.type() === 'error') log.errors.push(m.text());
      });
      page.on('pageerror', err => log.errors.push(String(err)));
      await page.goto(url);
      await page.getByText('Templates', { exact: true }).waitFor({ timeout: 30000 });
      await page.getByTestId(POSTER).waitFor({ timeout: 30000 });
      await nextFrames(page);
      const list = `${theme}-01-list.png`;
      await page.screenshot({ path: path.join(proofDir, list), fullPage: true });
      log.shots.push({ file: list, theme });
      await page.getByTestId(TEMPLATE_ROW).click();
      await page.getByTestId('reveal-canvas').waitFor({ timeout: 30000 });
      await page.getByTestId('play-toggle').click();
      log.livePlayback.push(`${theme}: paused after auto-play at "${await readTime(page)}"`);
      const scrub = page.getByTestId('scrub');
      const box = await scrub.boundingBox();
      if (!box) throw new Error('scrub bar has no layout');
      for (const tick of theme === 'light' ? TICKS : [440]) {
        await scrub.click({ position: { x: (tick / LAST_TICK) * box.width, y: box.height / 2 } });
        await nextFrames(page);
        const time = await readTime(page);
        const shown = Number(/tick (\d+)$/.exec(time)?.[1]);
        if (!(Math.abs(shown - tick) <= TOLERANCE)) throw new Error(`expected tick ${tick} +-${TOLERANCE}, player shows "${time}"`);
        const file = `${theme}-02-player-tick-${String(shown).padStart(3, '0')}.png`;
        await page.screenshot({ path: path.join(proofDir, file) });
        log.shots.push({ file, theme, targetTick: tick, time });
      }
      if (theme === 'light') {
        // Reach the end by real playback: the clock must run in the browser and hold the last frame.
        await scrub.click({ position: { x: 0.95 * box.width, y: box.height / 2 } });
        await page.getByTestId('play-toggle').click();
        await page.getByTestId('replay').waitFor({ timeout: 10000 });
        await nextFrames(page);
        const time = await readTime(page);
        if (!time.endsWith(`tick ${LAST_TICK}`)) throw new Error(`playback should hold tick ${LAST_TICK}, player shows "${time}"`);
        log.livePlayback.push(`${theme}: played from 95% to the end and held "${time}"`);
        const file = `${theme}-03-player-end-tick-${LAST_TICK}.png`;
        await page.screenshot({ path: path.join(proofDir, file) });
        log.shots.push({ file, theme, targetTick: LAST_TICK, time });
      }
    }
  } finally {
    await browser.close();
    server.close();
  }
  writeFileSync(path.join(proofDir, 'driver-log.json'), `${JSON.stringify(log, null, 2)}\n`);
  const failures = [...(log.boot.length === 0 ? ['no BOOT_OK console line'] : []), ...log.errors.map(e => `console error: ${e}`)];
  for (const shot of log.shots) console.log(`driver: ${shot.file}${shot.time ? `  (${shot.time})` : ''}`);
  console.log(`driver: ${log.boot[0] ?? 'BOOT_OK missing'}`);
  if (failures.length) {
    for (const f of failures) console.error(`driver: FAIL ${f}`);
    process.exitCode = 1;
  } else console.log(`driver: OK (${log.shots.length} screenshots in ${path.relative(appRoot, proofDir)})`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const mode = process.argv[2];
  if (mode === 'prepare') prepare();
  else if (mode === 'shoot') await shoot(path.join(appRoot, process.argv[3] ?? DEFAULT_PROOF_DIR));
  else {
    console.error('usage: driver.ts prepare|shoot [dir]');
    process.exitCode = 2;
  }
}
