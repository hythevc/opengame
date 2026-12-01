import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { concatList, DEFAULT_PROOF_DIR, DEFAULT_RECORDING_DIR, RECORDING_FRAMES_DIR } from '../scripts/driver.ts';

const appRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const scripts: Record<string, string> = JSON.parse(readFileSync(path.join(appRoot, 'package.json'), 'utf8')).scripts;
const ignored = (rel: string) => spawnSync('git', ['check-ignore', '-q', path.join(appRoot, rel)], { cwd: appRoot }).status === 0;

test('verify:web writes its screenshots and log only to a git-ignored folder', () => {
  assert.match(scripts['verify:web'] ?? '', /scripts\/driver\.ts shoot$/, 'verify:web must use the driver default folder');
  assert.ok(DEFAULT_PROOF_DIR.startsWith('proof/tmp/'), `default folder is ${DEFAULT_PROOF_DIR}`);
  assert.ok(ignored(`${DEFAULT_PROOF_DIR}/light-01-list.png`) && ignored(`${DEFAULT_PROOF_DIR}/driver-log.json`), 'default folder must be git-ignored');
});

test('the committed proof/m2 folder is written only by the explicit proof:m2 command', () => {
  assert.equal(scripts['proof:m2'], 'npm run verify:web -- proof/m2');
  assert.equal(ignored('proof/m2/light-01-list.png'), false, 'proof/m2 is tracked');
  assert.deepEqual(Object.keys(scripts).filter(name => scripts[name]?.includes('proof/m2')), ['proof:m2']);
});

test('driver record writes its frames and default output only to git-ignored folders', () => {
  for (const dir of [DEFAULT_RECORDING_DIR, RECORDING_FRAMES_DIR]) {
    assert.ok(dir.startsWith('proof/tmp/'), dir);
    assert.ok(ignored(`${dir}/0000.png`) && ignored(`${dir}/orb-reveal-player.mp4`), `${dir} must be git-ignored`);
  }
  assert.equal(ignored('proof/p1-recording/orb-reveal-player.mp4'), false, 'the committed recording folder is tracked');
});

test('the recording timeline gives each frame its page-time duration and holds the last frame', () => {
  const list = concatList([{ file: '0000.png', atMs: 100 }, { file: '0001.png', atMs: 117 }, { file: '0002.png', atMs: 134 }], 1500);
  assert.equal(list, ["ffconcat version 1.0", "file '0000.png'", 'duration 0.017000', "file '0001.png'", 'duration 0.017000', "file '0002.png'", 'duration 1.500000', "file '0002.png'", ''].join('\n'));
  assert.throws(() => concatList([], 1000), /no frames/);
  assert.throws(() => concatList([{ file: 'a.png', atMs: 5 }, { file: 'b.png', atMs: 5 }], 1000), /non-positive duration/);
});
