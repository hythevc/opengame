// Every screen must be traceable to captured references (owner rule, 2026-12-01): spec section 7 needs a row
// for each screen file, and every row must link an allowed reference source and say what was taken from it.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const appRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const spec = readFileSync(path.resolve(appRoot, '../docs/opengame-expo/phase-1-spec.md'), 'utf8');

// Allowed sources reachable from this environment. Appllama is also allowed by the owner but no tool for it
// was reachable, so it has no host here; add its host only together with a captured reference.
export const REFERENCE_HOSTS = ['refero.design', 'mobbin.com', '21st.dev'] as const;

type Row = { screen: string; label: string; url: string; taken: string };

export function referenceRows(markdown: string): Row[] {
  const start = markdown.indexOf('## 7. UI references');
  if (start < 0) throw new Error('spec has no section 7 (UI references)');
  const end = markdown.indexOf('\n## ', start + 1);
  const section = markdown.slice(start, end < 0 ? undefined : end);
  return [...section.matchAll(/^\| ([^|]+?) \| \[([^\]]+)\]\(([^)]+)\) \| ([^|]*?) \|$/gm)].map(m => ({
    screen: m[1] ?? '',
    label: m[2] ?? '',
    url: m[3] ?? '',
    taken: (m[4] ?? '').trim(),
  }));
}

// TemplateList.tsx -> "List", TemplatePlayer.tsx -> "Player".
const screens = readdirSync(path.join(appRoot, 'src/screens'))
  .filter(file => file.endsWith('.tsx'))
  .map(file => file.replace(/\.tsx$/, '').replace(/^Template/, ''));

test('every screen file has at least one captured reference in spec section 7', () => {
  const covered = new Set(referenceRows(spec).map(row => row.screen));
  assert.deepEqual(screens.filter(screen => !covered.has(screen)), []);
});

test('every reference row links an allowed source and says what was taken', () => {
  const rows = referenceRows(spec);
  assert.ok(rows.length > 0);
  for (const row of rows) {
    const host = new URL(row.url).hostname.replace(/^www\./, '');
    assert.ok((REFERENCE_HOSTS as readonly string[]).includes(host), `${row.label}: ${host} is not an allowed reference source`);
    assert.ok(row.taken.length > 0, `${row.label}: say what was taken`);
  }
});

test('the parser reads rows and rejects a section without them', () => {
  const sample = '## 7. UI references\n\n| Screen | Reference | What we take |\n|---|---|---|\n| Player | [A (Refero)](https://refero.design/screens/x) | Bar. |\n\n## 8. Next\n| Other | [B](https://example.com) | z |\n';
  assert.deepEqual(referenceRows(sample), [{ screen: 'Player', label: 'A (Refero)', url: 'https://refero.design/screens/x', taken: 'Bar.' }]);
  assert.throws(() => referenceRows('# no section'), /no section 7/);
});
