// The single reusable verification driver for opengame-expo (decision D3: web export as a
// verification harness only; the Android emulator route follows decision D4).
//   node --experimental-strip-types scripts/driver.ts prepare   # copy CanvasKit into public/
//   node --experimental-strip-types scripts/driver.ts shoot [dir]  # serve dist/web, record proof in dir
//   node --experimental-strip-types scripts/driver.ts record [dir] # serve dist/web, record playback as MP4 and GIF
// The default dirs are git-ignored, so `npm run verify:web` never rewrites committed proof; the committed
// proof/m2 screenshots are written only by `npm run proof:m2`.
// Uses the Playwright, Chromium and ffmpeg already installed in the environment; nothing is installed.
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import { createRequire } from 'node:module';
import type { AddressInfo } from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const appRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const webRoot = path.join(appRoot, 'dist/web');
export const DEFAULT_PROOF_DIR = 'proof/tmp/verify-web';
export const DEFAULT_RECORDING_DIR = 'proof/tmp/recording';
// Captured PNG frames before encoding; always git-ignored.
export const RECORDING_FRAMES_DIR = 'proof/tmp/recording-frames';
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

type Locator = { getAttribute(name: string): Promise<string | null>; click(o?: { position?: { x: number; y: number } }): Promise<void>; boundingBox(): Promise<{ x: number; y: number; width: number; height: number } | null>; textContent(): Promise<string | null>; waitFor(o?: { timeout?: number }): Promise<void> };
type Page = { mouse: { move(x: number, y: number, o?: { steps?: number }): Promise<void>; down(): Promise<void>; up(): Promise<void> }; goto(url: string): Promise<unknown>; on(e: 'console', f: (m: { type(): string; text(): string }) => void): void; on(e: 'pageerror', f: (err: Error) => void): void; getByTestId(id: string): Locator; getByText(t: string, o?: { exact?: boolean }): Locator; screenshot(o: { path: string; fullPage?: boolean }): Promise<unknown>; evaluate<T>(f: () => T | Promise<T>): Promise<T>; clock: { install(): Promise<void>; pauseAt(time: number): Promise<void>; runFor(ms: number): Promise<void> } };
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
  const log: { url: string; boot: string[]; errors: string[]; livePlayback: string[]; touch: unknown[]; tickCentres: number[]; shots: { file: string; theme: string; targetTick?: number; time?: string }[] } = { url, boot: [], errors: [], livePlayback: [], touch: [], tickCentres: [], shots: [] };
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
      // Touch targets as the browser hit-tests them: the back control and the play button are at least
      // 44 x 44, and every pixel row of the 44-high seek bar lands on the bar in three columns (10%, 50%
      // and 90% across), so nothing drawn over it takes the touch.
      const touch = await page.evaluate(() => {
        const back = document.querySelector('[data-testid="back"]')?.getBoundingClientRect();
        const play = document.querySelector('[data-testid="play-toggle"]')?.getBoundingClientRect();
        const scrubEl = document.querySelector('[data-testid="scrub"]');
        const bar = scrubEl?.getBoundingClientRect();
        if (!back || !play || !bar || !scrubEl) return null;
        let hits = 0;
        let probes = 0;
        for (const f of [0.1, 0.5, 0.9]) {
          for (let y = Math.ceil(bar.top); y < Math.floor(bar.bottom); y += 1) {
            probes += 1;
            if (scrubEl.contains(document.elementFromPoint(bar.left + bar.width * f, y + 0.5))) hits += 1;
          }
        }
        return { back: [back.width, back.height], play: [play.width, play.height], bar: [bar.width, bar.height], hits, probes };
      });
      log.touch.push({ theme, ...touch });
      if (!touch || touch.back[0]! < 44 || touch.back[1]! < 44) throw new Error(`back control under 44 x 44: ${JSON.stringify(touch)}`);
      if (touch.play[0]! < 44 || touch.play[1]! < 44) throw new Error(`play button under 44 x 44: ${JSON.stringify(touch)}`);
      if (touch.bar[1]! < 44 || touch.hits !== touch.probes) throw new Error(`seek bar not fully tappable: ${JSON.stringify(touch)}`);
      await page.getByTestId('play-toggle').click();
      log.livePlayback.push(`${theme}: paused after auto-play at "${await readTime(page)}"`);
      const scrub = page.getByTestId('scrub');
      const box = await scrub.boundingBox();
      if (!box) throw new Error('scrub bar has no layout');
      for (const tick of theme === 'light' ? TICKS : [0, 440]) {
        await scrub.click({ position: { x: (tick / LAST_TICK) * box.width, y: box.height / 2 } });
        await nextFrames(page);
        const time = await readTime(page);
        const shown = Number(/tick (\d+)$/.exec(time)?.[1]);
        if (!(Math.abs(shown - tick) <= TOLERANCE)) throw new Error(`expected tick ${tick} +-${TOLERANCE}, player shows "${time}"`);
        const readout = await page.getByTestId('tick-readout').boundingBox();
        if (readout) log.tickCentres.push(Math.round((readout.x + readout.width / 2) * 100) / 100);
        const file = `${theme}-02-player-tick-${String(shown).padStart(3, '0')}.png`;
        await page.screenshot({ path: path.join(proofDir, file) });
        log.shots.push({ file, theme, targetTick: tick, time });
      }
      if (theme === 'light') {
        // Drag seeking with a real mouse: press at 20%, move in steps to 60%, release. The player must land
        // on 60% (within the usual tolerance) and stay paused, as it was before the drag.
        const y = box.y + box.height / 2;
        await page.mouse.move(box.x + 0.2 * box.width, y);
        await page.mouse.down();
        await page.mouse.move(box.x + 0.6 * box.width, y, { steps: 8 });
        await page.mouse.up();
        await nextFrames(page);
        const dragged = await readTime(page);
        const target = Math.round(0.6 * LAST_TICK);
        const landed = Number(/tick (\d+)$/.exec(dragged)?.[1]);
        if (!(Math.abs(landed - target) <= TOLERANCE)) throw new Error(`drag to 60% should show tick ${target} +-${TOLERANCE}, player shows "${dragged}"`);
        if ((await page.getByTestId('play-toggle').getAttribute('aria-label')) !== 'Play') throw new Error('a drag while paused must stay paused');
        log.livePlayback.push(`${theme}: dragged from 20% to 60% and showed "${dragged}", still paused`);
      }
      {
        // Reach the end by real playback: the clock must run in the browser and hold the last frame.
        await scrub.click({ position: { x: 0.95 * box.width, y: box.height / 2 } });
        await page.getByTestId('play-toggle').click();
        await page.getByTestId('replay').waitFor({ timeout: 10000 });
        await nextFrames(page);
        const time = await readTime(page);
        if (!time.endsWith(`tick ${LAST_TICK}`)) throw new Error(`playback should hold tick ${LAST_TICK}, player shows "${time}"`);
        log.livePlayback.push(`${theme}: played from 95% to the end and held "${time}"`);
        const readout = await page.getByTestId('tick-readout').boundingBox();
        if (readout) log.tickCentres.push(Math.round((readout.x + readout.width / 2) * 100) / 100);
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
  const spread = log.tickCentres.length ? Math.max(...log.tickCentres) - Math.min(...log.tickCentres) : 0;
  const failures = [
    ...(log.boot.length === 0 ? ['no BOOT_OK console line'] : []),
    ...log.errors.map(e => `console error: ${e}`),
    ...(spread > 0.5 ? [`tick readout moved ${spread} px across shots`] : []),
  ];
  for (const shot of log.shots) console.log(`driver: ${shot.file}${shot.time ? `  (${shot.time})` : ''}`);
  console.log(`driver: ${log.boot[0] ?? 'BOOT_OK missing'}`);
  if (failures.length) {
    for (const f of failures) console.error(`driver: FAIL ${f}`);
    process.exitCode = 1;
  } else console.log(`driver: OK (${log.shots.length} screenshots in ${path.relative(appRoot, proofDir)})`);
}

// ffconcat list for the captured frames: each frame lasts until the next one was captured (in the page's
// clock), and the last frame is held so the end card stays on screen.
export function concatList(frames: readonly { file: string; atMs: number }[], holdMs: number): string {
  if (frames.length === 0) throw new Error('no frames to encode');
  const lines = ['ffconcat version 1.0'];
  frames.forEach((frame, i) => {
    const next = frames[i + 1];
    const ms = next ? next.atMs - frame.atMs : holdMs;
    if (!(ms > 0)) throw new Error(`frame ${frame.file} has a non-positive duration (${ms} ms)`);
    lines.push(`file '${frame.file}'`, `duration ${(ms / 1000).toFixed(6)}`);
  });
  // The concat demuxer ignores the last entry's duration unless the file is repeated.
  lines.push(`file '${frames[frames.length - 1]?.file}'`);
  return `${lines.join('\n')}\n`;
}

function ffmpeg(args: string[]) {
  const run = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args], { encoding: 'utf8' });
  if (run.error || run.status !== 0) throw new Error(`ffmpeg failed: ${run.error?.message ?? run.stderr}`);
}

// Records the player playing Orb Reveal from tick 0 to the end. Playwright's fake clock drives the page's
// timers and animation frames, so every captured frame is one 60 Hz display frame of the real app at a known
// tick, independent of how long each screenshot takes. Light theme, Pixel 7 viewport.
async function record(outDir: string) {
  if (!existsSync(path.join(webRoot, 'index.html'))) throw new Error('dist/web is missing; run the web export first');
  const version = spawnSync('ffmpeg', ['-hide_banner', '-version'], { encoding: 'utf8' });
  if (version.error || version.status !== 0) throw new Error('record needs the ffmpeg already on PATH; the driver installs nothing');
  const framesDir = path.join(appRoot, RECORDING_FRAMES_DIR);
  rmSync(framesDir, { recursive: true, force: true });
  mkdirSync(framesDir, { recursive: true });
  mkdirSync(outDir, { recursive: true });
  const { chromium } = createRequire(import.meta.url)('playwright') as Playwright;
  const server = await serve();
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/`;
  const browser = await chromium.launch();
  const boot: string[] = [];
  const errors: string[] = [];
  const frames: { file: string; atMs: number; tick: number }[] = [];
  try {
    const page = await (await browser.newContext({ ...PHONE, colorScheme: 'light' })).newPage();
    page.on('console', m => {
      if (m.text().startsWith('BOOT_OK')) boot.push(m.text());
      if (m.type() === 'error') errors.push(m.text());
    });
    page.on('pageerror', err => errors.push(String(err)));
    await page.clock.install();
    await page.goto(url);
    await page.getByText('Templates', { exact: true }).waitFor({ timeout: 30000 });
    await page.getByTestId(POSTER).waitFor({ timeout: 30000 });
    await page.getByTestId(TEMPLATE_ROW).click();
    await page.getByTestId('reveal-canvas').waitFor({ timeout: 30000 });
    // Pause the auto-play and scrub to the start (x = 0 is exactly tick 0).
    await page.getByTestId('play-toggle').click();
    const scrub = page.getByTestId('scrub');
    const box = await scrub.boundingBox();
    if (!box) throw new Error('scrub bar has no layout');
    await scrub.click({ position: { x: 0, y: box.height / 2 } });
    const readTick = async () => Number(/tick (\d+)$/.exec((await page.getByTestId('tick-readout').textContent()) ?? '')?.[1]);
    if ((await readTick()) !== 0) throw new Error('could not return to tick 0');
    // From here time moves only when the driver advances it.
    await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 1000);
    await page.getByTestId('play-toggle').click();
    const settle = () => page.evaluate(() => new Promise<void>(resolve => {
      const channel = new MessageChannel();
      channel.port1.onmessage = () => resolve();
      channel.port2.postMessage(null);
    }));
    const capture = async () => {
      await settle();
      await settle();
      const file = `${String(frames.length).padStart(4, '0')}.png`;
      const tick = await readTick();
      const atMs = await page.evaluate(() => performance.now());
      await page.screenshot({ path: path.join(framesDir, file) });
      frames.push({ file, atMs, tick });
      return tick;
    };
    if ((await page.getByTestId('play-toggle').getAttribute('aria-label')) !== 'Pause') throw new Error('playback did not start');
    await capture();
    while ((frames[frames.length - 1]?.tick ?? 0) < LAST_TICK) {
      if (frames.length > 2000) throw new Error('playback did not reach the end');
      await page.clock.runFor(1000 / 60);
      await capture();
    }
    // One more display frame so the canvas draws the final state, then hold it.
    await page.clock.runFor(1000 / 60);
    await capture();
    if ((await page.getByTestId('replay').getAttribute('aria-label')) !== 'Replay') throw new Error('the end state does not offer Replay');
  } finally {
    await browser.close();
    server.close();
  }
  const ticks = frames.map(f => f.tick);
  if (ticks.some((t, i) => i > 0 && t < (ticks[i - 1] ?? 0))) throw new Error('ticks went backwards');
  if (ticks[0] !== 0 || ticks[ticks.length - 1] !== LAST_TICK) throw new Error(`expected ticks 0..${LAST_TICK}, got ${ticks[0]}..${ticks[ticks.length - 1]}`);
  writeFileSync(path.join(framesDir, 'frames.ffconcat'), concatList(frames, 1500));
  const input = ['-f', 'concat', '-i', path.join(framesDir, 'frames.ffconcat')];
  const clean = ['-map_metadata', '-1', '-fflags', '+bitexact'];
  const mp4 = path.join(outDir, 'orb-reveal-player.mp4');
  const gif = path.join(outDir, 'orb-reveal-player.gif');
  // H.264 needs even dimensions: drop the last, empty row of the 839-pixel-high viewport.
  ffmpeg([...input, '-vf', 'fps=30,crop=412:838:0:0,format=yuv420p', '-c:v', 'libx264', '-preset', 'slow', '-crf', '18', '-threads', '1', '-movflags', '+faststart', ...clean, '-flags:v', '+bitexact', mp4]);
  ffmpeg([...input, '-vf', 'fps=12,split[a][b];[a]palettegen=max_colors=128:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle', '-loop', '0', ...clean, gif]);
  const frameMs = frames.slice(1).map((f, i) => Math.round((f.atMs - (frames[i]?.atMs ?? 0)) * 1000) / 1000);
  const log = {
    url, viewport: PHONE.viewport, theme: 'light', boot, errors,
    frames: frames.length, firstTick: ticks[0], lastTick: ticks[ticks.length - 1],
    frameMs: { min: Math.min(...frameMs), max: Math.max(...frameMs) },
    playbackMs: Math.round((frames[frames.length - 1]?.atMs ?? 0) - (frames[0]?.atMs ?? 0)),
    files: Object.fromEntries([mp4, gif].map(f => [path.basename(f), statSync(f).size])),
    ffmpeg: version.stdout.split('\n')[0],
    ticks,
  };
  writeFileSync(path.join(outDir, 'recording-log.json'), `${JSON.stringify(log, null, 2)}\n`);
  console.log(`driver: recorded ${frames.length} frames, ticks ${ticks[0]}..${ticks[ticks.length - 1]}, ${log.playbackMs} ms of page time`);
  for (const [name, size] of Object.entries(log.files)) console.log(`driver: ${name} ${size} bytes`);
  console.log(`driver: ${boot[0] ?? 'BOOT_OK missing'}`);
  const failures = [...(boot.length === 0 ? ['no BOOT_OK console line'] : []), ...errors.map(e => `console error: ${e}`)];
  if (failures.length) {
    for (const f of failures) console.error(`driver: FAIL ${f}`);
    process.exitCode = 1;
  } else console.log(`driver: OK (recording in ${path.relative(appRoot, outDir)}; ${readdirSync(framesDir).length - 1} frames kept in ${RECORDING_FRAMES_DIR})`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const mode = process.argv[2];
  if (mode === 'prepare') prepare();
  else if (mode === 'shoot') await shoot(path.join(appRoot, process.argv[3] ?? DEFAULT_PROOF_DIR));
  else if (mode === 'record') await record(path.join(appRoot, process.argv[3] ?? DEFAULT_RECORDING_DIR));
  else {
    console.error('usage: driver.ts prepare|shoot|record [dir]');
    process.exitCode = 2;
  }
}
