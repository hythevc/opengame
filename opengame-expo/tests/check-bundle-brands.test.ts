import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hermesStrings, scanJs, scanStrings } from '../scripts/check-bundle-brands.ts';

const brand = ['Chat', 'GPT'].join('');
const utf16Escaped = (text: string) => [...Buffer.from(text, 'utf16le')].map(b => `\\x${b.toString(16).toUpperCase().padStart(2, '0')}`).join('');
const dump = (lines: string[]) => ['Bytecode File Information:', '', 'Global String Table:', ...lines, '', 'Literal Value Buffer:', '[int 1]'].join('\n');

test('reads the Global String Table, decoding UTF-16 entries', () => {
  const strings = hermesStrings(dump([
    'i0[ASCII, 4..11] #FF4C300D: $$typeof',
    `s1[ASCII, 12..18]: ${brand}`,
    `s2[UTF-16, 20..33]: ${utf16Escaped('СhatGPT')}`,
  ]));
  assert.deepEqual(strings, [{ id: 'i0', text: '$$typeof' }, { id: 's1', text: brand }, { id: 's2', text: 'СhatGPT' }]);
});

test('an unrecognised line inside the string table fails loudly instead of being skipped', () => {
  assert.throws(() => hermesStrings(dump(['garbage'])), /Unrecognised string table line/);
  assert.throws(() => hermesStrings('no table here'), /No Global String Table/);
});

test('brands are found per string, including a Cyrillic lookalike in a UTF-16 entry', () => {
  const strings = hermesStrings(dump([`s1[ASCII, 0..6]: ${brand}`, `s2[UTF-16, 8..21]: ${utf16Escaped('Gmаil')}`, 's3[ASCII, 22..30]: Orb Reveal']));
  assert.deepEqual(scanStrings('app.hbc', strings).map(hit => [hit.where.split(' ')[1], hit.brand]), [['s1', brand], ['s2', 'Gmail']]);
});

test('reading strings one by one avoids false positives from Hermes storing them back to back', () => {
  const strings = [{ id: 's1', text: 'ShadowNode' }, { id: 's2', text: 'deviceToken' }, { id: 's3', text: 'Mode' }, { id: 's4', text: 'deviation' }];
  assert.deepEqual(scanStrings('app.hbc', strings), []);
  assert.deepEqual(scanStrings('app.hbc', [{ id: 'raw', text: strings.map(s => s.text).join('') }]).length, 1, 'the concatenated storage would be a false positive');
});

test('JavaScript bundles are read as latin1 and as UTF-16', () => {
  assert.deepEqual(scanJs('a.js', Buffer.from(`const t="${brand}";`, 'latin1')).map(h => h.where), ['latin1']);
  assert.deepEqual(scanJs('b.js', Buffer.from(`const t="${brand}";`, 'utf16le')).map(h => h.where), ['latin1', 'utf16le']);
  assert.deepEqual(scanJs('c.js', Buffer.from('const t="Ready, player.";', 'latin1')), []);
});

test('the bundle string allowlist is pinned: exact third-party strings only', async () => {
  const { loadBundleAllowlist } = await import('../scripts/check-bundle-brands.ts');
  assert.deepEqual(loadBundleAllowlist().map(entry => entry.text), ['createCursor']);
  for (const entry of loadBundleAllowlist()) assert.ok(entry.reason.trim(), `${entry.text} needs a reason`);
});

test('an allowlisted bundle string passes only when the source map shows it comes solely from node_modules', async () => {
  const { applyBundleAllowlist } = await import('../scripts/check-bundle-brands.ts');
  const allow = [{ text: 'createCursor', reason: 'react internals' }];
  const hits = [{ file: 'a.hbc', where: 's1', brand: 'Cursor', text: 'createCursor' }, { file: 'a.hbc', where: 's2', brand: 'Cursor', text: 'useCursor' }];
  const thirdParty = { sources: ['/node_modules/react-reconciler/x.js', '/App.tsx'], sourcesContent: ['function createCursor(){}', 'export default 1'] };
  assert.deepEqual(applyBundleAllowlist(hits, thirdParty, allow).map(h => h.text), ['useCursor']);
  const fromApp = { sources: ['/node_modules/react-reconciler/x.js', '/src/x.ts'], sourcesContent: ['function createCursor(){}', 'export const createCursor = 1'] };
  assert.deepEqual(applyBundleAllowlist(hits, fromApp, allow).map(h => h.text), ['createCursor', 'useCursor']);
  assert.deepEqual(applyBundleAllowlist(hits, null, allow).map(h => h.text), ['createCursor', 'useCursor'], 'no source map fails closed');
});

test('separated brand forms touching a letter or digit are caught in bundle strings too; ordinary word pairs pass', () => {
  const caught = ['Chat GPTs', 'Chat GPT4', 'G mails', 'Cur-sors', 'xChat GPT', 'aG mail'];
  const innocent = ['side view', 'code view', 'sending mail', 'keeping lean', 'cursorPosition', 'move the cursor', 'device', 'precursor', 'thunderbolt', 'gleaned'];
  const strings = [...caught, ...innocent].map((text, i) => ({ id: `s${i}`, text }));
  assert.deepEqual(scanStrings('app.hbc', strings).map(hit => hit.text), caught);
  for (const text of caught) assert.equal(scanJs('a.js', Buffer.from(`const t=${JSON.stringify(text)};`, 'latin1')).length, 1, text);
  for (const text of innocent) assert.deepEqual(scanJs('a.js', Buffer.from(`const t=${JSON.stringify(text)};`, 'latin1')), [], text);
});
