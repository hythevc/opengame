// Every screen must be traceable to captured references (owner rule, 2026-12-01). Spec section 7 holds two
// tables, the references used and those reviewed but not used. This test pins both tables row by row
// (screen, source, screen name, URL and the note on what was taken or why not): removing, changing or adding a
// row, or rewording its note, fails until the pinned lists here are edited too. Every reference link must carry a full, well-formed ID for its site.
// The numbered list of player deviations that follows the tables is pinned the same way, item by item.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const appRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const spec = readFileSync(path.resolve(appRoot, '../docs/opengame-expo/phase-1-spec.md'), 'utf8');

// TemplateList.tsx -> "List", TemplatePlayer.tsx -> "Player".
const SCREENS = readdirSync(path.join(appRoot, 'src/screens'))
  .filter(file => file.endsWith('.tsx'))
  .map(file => file.replace(/\.tsx$/, '').replace(/^Template/, ''));

// Allowed sources and their hosts. Appllama is also allowed by the owner, but appllama.com serves a
// placeholder page with no screen library, so it has no host here and nothing is taken from it.
export const SOURCES = { Refero: 'refero.design', Mobbin: 'mobbin.com', '21st.dev': '21st.dev' } as const;
export type Source = keyof typeof SOURCES;
export type Reference = { screen: string; source: Source; name: string; url: string; note: string };
type Row = Reference & { line: string };

export const PINNED_USED: readonly Reference[] = [
  { screen: 'List', source: 'Refero', name: 'Apple Games library list', url: 'https://refero.design/screens/fd42b5e4-0638-4ff6-ad8c-4b41c75be21e',
    note: 'Single-column rows: icon, title, one-line description, trailing action.' },
  { screen: 'List', source: 'Refero', name: 'ElevenReader library', url: 'https://refero.design/screens/f0d98440-46f9-4af6-9be9-a4858bb010c1',
    note: 'Thumbnail left, text stack right, status indicator per row.' },
  { screen: 'List', source: 'Mobbin', name: 'CapCut templates', url: 'https://mobbin.com/screens/371fc1e9-65c0-4eb5-b6f0-7139edeca63e',
    note: 'Poster-first template cards only. Their overlays are use counts (161.7K, 3.4K), not durations, so the duration badge is not taken from here.' },
  { screen: 'List', source: 'Mobbin', name: 'Facebook drafts', url: 'https://mobbin.com/screens/c1a26780-ff96-4132-a010-b034539c4a1e',
    note: 'Duration badge on the poster (0:16); explanatory header line (used for the empty state).' },
  { screen: 'List', source: '21st.dev', name: 'Condition Grid', url: 'https://21st.dev/@uilayout.contact/components/conditiongrid',
    note: 'Overlaid title badge on a card image (visual reference only; web component, not used as code).' },
  { screen: 'List', source: 'Mobbin', name: 'CapCut template gallery', url: 'https://mobbin.com/screens/3669fa85-0eae-4448-a202-7b05ca8fe21a',
    note: 'Poster: each template card shows a real frame of the template itself, not a placeholder icon.' },
  { screen: 'List', source: 'Mobbin', name: 'Canva mobile video templates', url: 'https://mobbin.com/screens/9afb9028-c6a3-437c-b3f4-8e448c0770d3',
    note: 'Poster: the frame shown is the template\'s own title design.' },
  { screen: 'List', source: 'Mobbin', name: 'Unfold templates for reels', url: 'https://mobbin.com/screens/6b2aac24-200d-4dff-8c3d-d48774be3c07',
    note: 'Poster: the template\'s designed title frame fills the card.' },
  { screen: 'List', source: 'Mobbin', name: 'Instagram edit cover', url: 'https://mobbin.com/screens/73bf71bf-879f-4f8a-adf5-9b83c73cd583',
    note: 'Poster frame: the cover is one frame chosen from the video, so it is template data (`posterFrame`), not a fixed rule.' },
  { screen: 'List', source: 'Mobbin', name: 'X thumbnail, select frame', url: 'https://mobbin.com/screens/69a3d744-2dfa-4d61-9a43-4b6939ab3730',
    note: 'Poster frame: the thumbnail is a selected frame of the video.' },
  { screen: 'List', source: 'Refero', name: 'YouTube movies list', url: 'https://refero.design/screens/c9451d7c-9429-451b-bf4d-7d5d6ad50d9e',
    note: 'Poster: a real poster image as the leading thumbnail of each single-column row, with a duration overlay in its bottom-right corner.' },
  { screen: 'List', source: '21st.dev', name: 'Video Thumbnail Aspect Ratio', url: 'https://21st.dev/@shadcnspace/components/aspect-ratio-04',
    note: 'Poster: a 16:9 frame with the duration badge in the corner (idea only; web component, not used as code).' },
  { screen: 'Player', source: 'Refero', name: 'MasterClass trailer player', url: 'https://refero.design/screens/a81a8f59-335f-4a38-af1f-06877c24c62c',
    note: 'Primary reference. Taken: video first; the centring of its play control (there a bare triangle between rewind 10 s and forward 10 s; the round disc here comes from Headspace, and the 10 s buttons are left out); a small uppercase label, bold title and muted subtitle under the video. Not taken: its progress bar, which runs edge to edge along the video\'s bottom edge with both times above it (elapsed at the left, total right of centre, settings and full-screen icons at the right end); the bar and times here follow Headspace.' },
  { screen: 'Player', source: 'Refero', name: 'Headspace workout player', url: 'https://refero.design/screens/9bc8f54b-57b9-4328-9bce-7ec5e402bbe8',
    note: 'Taken: a thin slider that is tapped or dragged, with elapsed time on the left and total on the right beneath it; the round disc of its large pause/play button, at 56 pt here against about 90–93 pt there. Not taken: its round thumb; a thin playhead line marks the position here instead.' },
  { screen: 'Player', source: 'Refero', name: 'X video player', url: 'https://refero.design/screens/c2879dc6-2133-4d25-a0db-e7e347841165',
    note: 'Taken: an icon-only pause/play control with no text label. Not taken: its placement beside the slider, and the slider\'s round thumb.' },
  { screen: 'Player', source: 'Mobbin', name: 'YouTube editor preview', url: 'https://mobbin.com/screens/3564cf4b-0f56-43ed-8269-fa743ba76896',
    note: 'Taken: only its circular, icon-only play button. The screen is a multi-track editor, and its timeline, tracks and toolbar are not taken, as with the editors listed as not used. There the button is left-aligned directly under the preview; here it is centred under the time row.' },
  { screen: 'Player', source: 'Mobbin', name: 'Unfold project preview', url: 'https://mobbin.com/screens/2f0354b9-63c0-4911-b389-0f6fdd4381a6',
    note: 'Taken: a thin track. In Unfold it is inset about 32 pt from each side and sits under a play/time pill and a volume button, below the preview rather than directly under it; its small dot thumb is not taken.' },
  { screen: 'Player', source: '21st.dev', name: 'Filmstrip Scrub', url: 'https://21st.dev/@rmahammad/components/filmstrip-scrub',
    note: 'Live timecode set in fixed-width digits (idea only; web component, not used as code).' },
];

export const PINNED_REVIEWED: readonly Reference[] = [
  { screen: 'Player', source: 'Refero', name: 'YouTube landscape player with thumbnail strip', url: 'https://refero.design/screens/a6302a8a-b2f3-4d60-b86c-3ddf27650419',
    note: 'Landscape split layout with a vertical timeline; the player is a portrait preview.' },
  { screen: 'Player', source: 'Refero', name: 'Headspace buffering player', url: 'https://refero.design/screens/d520dcbb-e7e1-46bd-a2cb-64f1f30af10d',
    note: 'Buffering state of the player family already used; adds nothing.' },
  { screen: 'Player', source: 'Mobbin', name: 'CapCut editor', url: 'https://mobbin.com/screens/fca5fb3a-de39-4214-b988-4c5698e7c248',
    note: 'Multi-track editing timeline; out of scope for a preview player.' },
  { screen: 'Player', source: 'Mobbin', name: 'Edits editor', url: 'https://mobbin.com/screens/dc53df70-b316-4d3c-9553-5bdc7dd24ddb',
    note: 'Multi-track editing timeline; out of scope for a preview player.' },
  { screen: 'Player', source: 'Mobbin', name: 'TikTok editor', url: 'https://mobbin.com/screens/1ecb014f-e6e9-49bf-a562-57edc5c3074c',
    note: 'Multi-track editing timeline; out of scope for a preview player.' },
  { screen: 'Player', source: 'Mobbin', name: 'Instagram editor', url: 'https://mobbin.com/screens/6ce460c6-5aa8-4009-8f77-f968f4350732',
    note: 'Multi-track editing timeline; out of scope for a preview player.' },
  { screen: 'Player', source: '21st.dev', name: 'Playback Scrubber', url: 'https://21st.dev/@sltowl/components/matte-scrub-slider',
    note: 'Scrubber over an audio waveform; the template has no waveform.' },
  { screen: 'Player', source: '21st.dev', name: 'Video Player', url: 'https://21st.dev/@mohammadshehadeh/components/video-player',
    note: 'Web player with fading controls; the Refero screens already cover these controls.' },
  { screen: 'List', source: 'Mobbin', name: 'CapCut edit cover, album tab active', url: 'https://mobbin.com/screens/a2c4a2cb-342b-4bd1-9ff7-b0357bc1647f',
    note: 'An "Edit cover" screen with its "Select from album" tab active, not "Select from video": it shows a cover image chosen from the album, not a frame picked from the video.' },
  { screen: 'List', source: 'Refero', name: 'Instagram all posts grid', url: 'https://refero.design/screens/264ab3eb-540c-45fd-909f-b3d074736d3d',
    note: 'Thumbnail grid; the list keeps single-column rows.' },
  { screen: 'List', source: 'Refero', name: 'Pinterest visual search', url: 'https://refero.design/screens/34271d02-4ea2-4241-93f4-9798350d9b79',
    note: 'Search preview with a bottom sheet of results, not a library list.' },
  { screen: 'List', source: 'Refero', name: 'Showcase watched grid', url: 'https://refero.design/screens/be1e31b5-34cb-4246-90e5-ff4fb94e060a',
    note: 'Three-column poster grid; the list keeps single-column rows.' },
  { screen: 'List', source: 'Mobbin', name: 'TikTok template picker', url: 'https://mobbin.com/screens/f2f5a7a3-92d2-4d3d-a863-e2bfbf8e2d2b',
    note: 'Template strip over the user\'s photo, not a library list.' },
  { screen: 'List', source: 'Mobbin', name: 'Weverse template picker', url: 'https://mobbin.com/screens/2dabe94b-9840-46f4-a8a6-f9c15bdfe133',
    note: 'Background swatches, not frames of templates.' },
  { screen: 'List', source: 'Mobbin', name: 'Vocabulary theme picker', url: 'https://mobbin.com/screens/32254072-fb32-4389-b777-b1b95e4d6954',
    note: 'Theme swatches, not frames of templates.' },
  { screen: 'List', source: '21st.dev', name: 'Timestamp', url: 'https://21st.dev/@oldkong88/components/timestamp/duration-badge',
    note: 'Duration badge; the existing badge already covers it.' },
  { screen: 'List', source: '21st.dev', name: 'Video Thumbnail Player', url: 'https://21st.dev/@ravikatiyar162/components/video-thumbnail-player',
    note: 'Full-width hero thumbnail with a play button, not a list row.' },
];

// The player's deliberate deviations from the references, pinned item by item and in order: deleting, adding,
// reordering or rewording one fails until this list is edited too.
export const PINNED_DEVIATIONS: readonly string[] = [
  'The stage is inset to the page margins with rounded corners, below a back row, where MasterClass\'s video runs edge to edge at the top with its close control on the video.',
  'The play control sits under the seek bar instead of over the video, because the canvas centres the template\'s own orb and title card, which the owner is judging. Tapping the stage still plays, pauses or replays, like a control over the video, and the labelled button stays the accessible control.',
  'A small cue in the stage\'s top-right corner reads "Tap to play", "Tap to pause" or "Tap to replay", in the action colours, so the stage shows that it can be tapped. It has no reference: a Refero search for a video preview with a tap-to-play hint (iOS, 2026-12-02) found none, and the owner asked for a visible cue. Screen readers hear the stage as a button named "Play preview", "Pause preview" or "Replay preview".',
  'The rewind 10 s and forward 10 s buttons are left out, because an 11.6 s template is tapped and dragged directly on the seek bar.',
  'The round button is 56 pt, smaller than Headspace\'s (about 90–93 pt), so it sits under the time row without crowding the description.',
  'The uppercase label is muted and semibold, where MasterClass\'s label is white like its title. It reads "Template · 16:9 · 30 fps · 60 Hz ticks": the template\'s own frame rate, then the fixed 60 Hz simulation tick that the readout counts.',
  'The seek bar is inset to the page margins below the stage with the times beneath it (from Headspace), instead of running along the video\'s bottom edge with the times above it.',
  'The bar is tapped or dragged to seek and has no round thumb. A playhead marks the position: a line 2 pt wide and 16 pt tall in the strongest text colour, standing in a 4 pt gap in the page colour, so it stays readable at tick 0 and at the end. It has no reference; the owner asked for a marker that does not look like a drag handle. In the browser screenshots at tick 0, tick 440 and the end, the line is 16.29:1 (light) and 16.35:1 (dark) against the page above and below the bar and against its gap; the gap is 6.24:1 (light) and 12.70:1 (dark) against the played fill, and 3.32:1 and 5.47:1 against the unplayed track. The fill and track differ by hue but only 1.88:1 and 2.33:1 in luminance.',
  'Seeking keeps the play state, except from the end state (Replay showing), where it stays paused. The clock holds while a finger is on the bar, and lifting it restores the state from before the touch. Screen readers step the bar one second at a time.',
  'The unplayed track is the theme\'s muted colour at 0.7 opacity, at least 3:1 against the background in both themes (WCAG 1.4.11).',
  'The back control, the seek bar and the play button are touch targets of at least 44 pt, checked in the browser by `scripts/driver.ts`.',
  'Times show seconds with tenths, unlike the references\' mm:ss, because the owner reviews an 11.6 s template tick by tick.',
  'The muted `tick N` readout between the times has no reference; it stays because R6 and R9 proofs record the tick.',
];

// RFC 9562 layout: version 1-8 and variant 8-b. This rejects the nil and max UUIDs and truncated IDs.
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
// Well-known documentation examples that are well-formed but are not anyone's screen.
const EXAMPLE_UUIDS = new Set(['123e4567-e89b-12d3-a456-426614174000', '123e4567-e89b-42d3-a456-556642440000', 'f47ac10b-58cc-4372-a567-0e02b2c3d479']);
const PLACEHOLDER_NAMES = new Set(['example', 'placeholder', 'component', 'components', 'todo', 'tbd', 'xxx', 'test', 'foo', 'bar', 'user', 'username', 'slug', 'demo']);

// Returns why a reference URL is not a full, well-formed ID for its site, or null when it is.
export function urlProblem(url: string): string | null {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return 'not a URL';
  }
  if (parsed.protocol !== 'https:') return 'must use https';
  if (parsed.search || parsed.hash || parsed.username || parsed.port) return 'must not carry a query, fragment, credentials or port';
  const host = parsed.hostname;
  if (host === SOURCES.Refero || host === SOURCES.Mobbin) {
    const id = /^\/screens\/([^/]+)$/.exec(parsed.pathname)?.[1];
    if (!id) return 'must be /screens/<uuid>';
    if (!UUID.test(id)) return `"${id}" is not a full RFC 9562 UUID`;
    if (new Set(id.replace(/-/g, '')).size === 1 || EXAMPLE_UUIDS.has(id)) return `"${id}" is a placeholder UUID`;
    return null;
  }
  if (host === SOURCES['21st.dev']) {
    const m = /^\/@([a-z0-9][a-z0-9._-]*)\/components\/([a-z0-9]+(?:-[a-z0-9]+)*)(?:\/([a-z0-9]+(?:-[a-z0-9]+)*))?$/i.exec(parsed.pathname);
    if (!m) return 'must be /@user/components/<slug>[/<demo>]';
    const parts = [m[1], m[2], m[3]].filter((p): p is string => p !== undefined);
    if (parts.some(p => PLACEHOLDER_NAMES.has(p.toLowerCase()))) return 'uses a placeholder name';
    if ((m[2] ?? '').length < 3) return 'component slug is too short to be a real ID';
    return null;
  }
  return `${host} is not an allowed reference source`;
}

const ROW = /^\| ([^|]+?) \| \[([^\]]+)\]\(([^)]+)\) \| ([^|]*?) \|$/;
const LABEL = /^(.*) \((Refero|Mobbin|21st\.dev)\)$/;

function parseTable(text: string, problems: string[]): Row[] {
  const rows: Row[] = [];
  for (const line of text.split('\n')) {
    if (!line.startsWith('|') || /^\|\s*Screen\s*\|/.test(line) || /^\|[-|\s]+\|$/.test(line)) continue;
    const m = ROW.exec(line);
    const label = m ? LABEL.exec(m[2] ?? '') : null;
    if (!m || !label) {
      problems.push(`unparsed table row: ${line}`);
      continue;
    }
    rows.push({ screen: m[1] ?? '', source: label[2] as Source, name: label[1] ?? '', url: m[3] ?? '', note: (m[4] ?? '').trim(), line });
  }
  return rows;
}

export function referenceTables(markdown: string, problems: string[] = []): { used: Row[]; reviewed: Row[] } {
  const start = markdown.indexOf('## 7. UI references');
  if (start < 0) throw new Error('spec has no section 7 (UI references)');
  const end = markdown.indexOf('\n## ', start + 1);
  const section = markdown.slice(start, end < 0 ? undefined : end);
  const parts = section.split('\n### Reviewed, not used\n');
  if (parts.length !== 2) throw new Error('section 7 needs exactly one "### Reviewed, not used" table');
  return { used: parseTable(parts[0] ?? '', problems), reviewed: parseTable(parts[1] ?? '', problems) };
}

const key = (r: Reference) => [r.screen, r.source, r.name, r.url, r.note].join(' · ');

function comparePinned(table: string, actual: Row[], pinned: readonly Reference[], problems: string[]) {
  const want = pinned.map(key);
  const got = actual.map(key);
  for (const k of want) if (!got.includes(k)) problems.push(`${table}: pinned row missing or changed: ${k}`);
  for (const k of got) if (!want.includes(k)) problems.push(`${table}: row not in the pinned list: ${k}`);
  for (const k of new Set(got)) if (got.filter(g => g === k).length > 1) problems.push(`${table}: duplicate row: ${k}`);
}

const section7 = (markdown: string) => {
  const start = markdown.indexOf('## 7. UI references');
  const end = markdown.indexOf('\n## ', start + 1);
  return start < 0 ? '' : markdown.slice(start, end < 0 ? undefined : end);
};

const DEVIATIONS_INTRO = 'Player deviations from the references, all deliberate.';

// The numbered items after the deviations intro line, as written (without their numbers), or null when the intro
// is missing. Numbering must run 1, 2, 3 ... with no gaps.
export function deviations(markdown: string, problems: string[] = []): string[] | null {
  const lines = markdown.split('\n');
  const at = lines.findIndex(l => l.startsWith(DEVIATIONS_INTRO));
  if (at < 0) return null;
  const items: string[] = [];
  for (const line of lines.slice(at + 1)) {
    if (!items.length && line === '') continue;
    const m = /^(\d+)\. (.*)$/.exec(line);
    if (!m) break;
    if (Number(m[1]) !== items.length + 1) problems.push(`deviation numbered ${m[1]} where ${items.length + 1} was expected`);
    items.push(m[2] ?? '');
  }
  return items;
}

function compareDeviations(markdown: string, problems: string[]) {
  const items = deviations(markdown, problems);
  if (items === null) {
    problems.push(`deviations: no line starting "${DEVIATIONS_INTRO}"`);
    return;
  }
  PINNED_DEVIATIONS.forEach((want, i) => {
    if (items[i] !== want) problems.push(`deviations: item ${i + 1} missing or changed: ${want}`);
  });
  for (const got of items.slice(PINNED_DEVIATIONS.length)) problems.push(`deviations: item not in the pinned list: ${got}`);
}

// Everything wrong with spec section 7, or [] when it matches the pinned lists and every ID is well formed.
export function auditSpec(markdown: string, screens: readonly string[] = SCREENS): string[] {
  const problems: string[] = [];
  const { used, reviewed } = referenceTables(markdown, problems);
  comparePinned('used', used, PINNED_USED, problems);
  comparePinned('reviewed', reviewed, PINNED_REVIEWED, problems);
  compareDeviations(section7(markdown), problems);
  for (const row of [...used, ...reviewed]) {
    if (!screens.includes(row.screen)) problems.push(`${row.name}: "${row.screen}" is not a screen file`);
    if (new URL(row.url).hostname !== SOURCES[row.source]) problems.push(`${row.name}: ${row.source} link must point at ${SOURCES[row.source]}`);
    if (!row.note) problems.push(`${row.name}: say what was taken, or why not`);
  }
  for (const screen of screens) if (!used.some(row => row.screen === screen)) problems.push(`${screen}: no reference used`);
  const urls = [...used, ...reviewed].map(row => row.url);
  for (const url of new Set(urls)) if (urls.filter(u => u === url).length > 1) problems.push(`${url} is listed more than once`);
  // Any reference link in the section, including prose, must be a full ID.
  const start = markdown.indexOf('## 7. UI references');
  const end = markdown.indexOf('\n## ', start + 1);
  const section = markdown.slice(start, end < 0 ? undefined : end);
  for (const [url] of section.matchAll(/https?:\/\/(?:www\.)?(?:refero\.design|mobbin\.com|21st\.dev)[^\s)>\]|]*/g)) {
    const problem = urlProblem(url);
    if (problem) problems.push(`${url}: ${problem}`);
  }
  return problems;
}

test('spec section 7 matches the pinned reference lists exactly, with full IDs', () => {
  assert.deepEqual(auditSpec(spec), []);
  assert.equal(PINNED_USED.length, 18);
  assert.equal(PINNED_REVIEWED.length, 17);
  assert.equal(PINNED_DEVIATIONS.length, 13);
  assert.deepEqual(deviations(spec), PINNED_DEVIATIONS);
  for (const screen of SCREENS) assert.ok(PINNED_USED.some(r => r.screen === screen), `${screen} has a pinned reference`);
});

test('every pinned URL is a full ID on its source site', () => {
  for (const r of [...PINNED_USED, ...PINNED_REVIEWED]) {
    assert.equal(urlProblem(r.url), null, `${r.name}: ${r.url}`);
    assert.equal(new URL(r.url).hostname, SOURCES[r.source], r.name);
  }
});

// Plants: each single edit to the real spec text must be caught.
const lineOf = (prefix: string) => {
  const line = spec.split('\n').find(l => l.startsWith(prefix));
  assert.ok(line, `plant target not found: ${prefix}`);
  return line;
};
const without = (prefix: string) => spec.replace(`${lineOf(prefix)}\n`, '');

test('plant: removing one Player row fails', () => {
  const problems = auditSpec(without('| Player | [X video player (Refero)]'));
  assert.ok(problems.some(p => p.startsWith('used: pinned row missing or changed: Player · Refero · X video player')), problems.join('\n'));
});

test('plant: removing one List row fails', () => {
  const problems = auditSpec(without('| List | [Unfold templates for reels (Mobbin)]'));
  assert.ok(problems.some(p => p.startsWith('used: pinned row missing or changed: List · Mobbin · Unfold templates for reels')), problems.join('\n'));
});

test('plant: removing one reviewed-not-used row fails', () => {
  assert.notDeepEqual(auditSpec(without('| List | [Timestamp (21st.dev)]')), []);
});

test('plant: swapping two URLs fails', () => {
  const a = 'https://refero.design/screens/9bc8f54b-57b9-4328-9bce-7ec5e402bbe8';
  const b = 'https://refero.design/screens/c2879dc6-2133-4d25-a0db-e7e347841165';
  const swapped = spec.replace(a, '@@A@@').replace(b, a).replace('@@A@@', b);
  assert.notEqual(swapped, spec);
  const problems = auditSpec(swapped);
  assert.ok(problems.some(p => p.includes('Headspace workout player · ' + b)), problems.join('\n'));
});

test('plant: rewording one note fails, in either table', () => {
  // Re-plant the old, wrong Unfold claim ("full-width"): the pinned note must reject it.
  assert.ok(spec.includes('Taken: a thin track. In Unfold'), 'plant target not found');
  const used = auditSpec(spec.replace('Taken: a thin track. In Unfold', 'Taken: a thin full-width track. In Unfold'));
  assert.ok(used.some(p => p.startsWith('used: pinned row missing or changed: Player · Mobbin · Unfold project preview')), used.join('\n'));
  assert.ok(spec.includes('Scrubber over an audio waveform; the template has no waveform.'), 'plant target not found');
  const reviewed = auditSpec(spec.replace('Scrubber over an audio waveform; the template has no waveform.', 'Scrubber over an audio waveform.'));
  assert.ok(reviewed.some(p => p.startsWith('reviewed: pinned row missing or changed: Player · 21st.dev · Playback Scrubber')), reviewed.join('\n'));
});

test('plant: changing a screen name, or adding an unpinned row, fails', () => {
  assert.notDeepEqual(auditSpec(spec.replace('[MasterClass trailer player (Refero)]', '[MasterClass player (Refero)]')), []);
  const extra = '| Player | [Extra player (Refero)](https://refero.design/screens/90a0ed5f-0ddd-4e20-beff-b4c48066cf7b) | Extra. |\n';
  const problems = auditSpec(spec.replace(lineOf('| Player | [MasterClass'), `${extra}${lineOf('| Player | [MasterClass')}`));
  assert.ok(problems.some(p => p.startsWith('used: row not in the pinned list: Player · Refero · Extra player')), problems.join('\n'));
});

test('plant: deleting one deviation fails', () => {
  const line = lineOf('4. The rewind 10 s and forward 10 s buttons');
  const problems = auditSpec(spec.replace(`${line}\n`, ''));
  assert.ok(problems.some(p => p.startsWith('deviations: item 4 missing or changed: The rewind 10 s')), problems.join('\n'));
  assert.ok(problems.some(p => p.startsWith('deviation numbered 5 where 4 was expected')), problems.join('\n'));
});

test('plant: deleting the last deviation, rewording one, or adding one fails', () => {
  const last = lineOf('13. The muted `tick N` readout');
  assert.ok(auditSpec(spec.replace(`${last}\n`, '')).some(p => p.startsWith('deviations: item 13 missing or changed')));
  assert.ok(spec.includes('the line is 16.29:1 (light)'), 'plant target not found');
  const reworded = auditSpec(spec.replace('the line is 16.29:1 (light)', 'the line is 16:1 (light)'));
  assert.ok(reworded.some(p => p.startsWith('deviations: item 8 missing or changed: The bar is tapped or dragged')), reworded.join('\n'));
  const added = auditSpec(spec.replace(`${last}\n`, `${last}\n14. A new deviation.\n`));
  assert.ok(added.some(p => p === 'deviations: item not in the pinned list: A new deviation.'), added.join('\n'));
});

test('plant: removing the deviations intro fails', () => {
  const intro = lineOf('Player deviations from the references, all deliberate.');
  const problems = auditSpec(spec.replace(intro, 'Player notes.'));
  assert.ok(problems.some(p => p.startsWith('deviations: no line starting')), problems.join('\n'));
});

test('plant: a zero, placeholder or truncated ID fails, in a row or in prose', () => {
  for (const bad of ['00000000-0000-0000-0000-000000000000', 'ffffffff-ffff-ffff-ffff-ffffffffffff', '11111111-1111-1111-1111-111111111111', 'a81a8f59']) {
    const problems = auditSpec(spec.replace('a81a8f59-335f-4a38-af1f-06877c24c62c', bad));
    assert.ok(problems.some(p => p.includes(bad) && /not a full RFC 9562 UUID|placeholder UUID/.test(p)), `${bad}: ${problems.join('\n')}`);
  }
  const prose = spec.replace('Player deviations from', 'See https://mobbin.com/screens/3669fa85 for more. Player deviations from');
  assert.ok(auditSpec(prose).some(p => p.startsWith('https://mobbin.com/screens/3669fa85: ')));
});

test('urlProblem accepts full IDs and rejects malformed or placeholder ones', () => {
  for (const ok of [
    'https://refero.design/screens/a81a8f59-335f-4a38-af1f-06877c24c62c',
    'https://mobbin.com/screens/3669fa85-0eae-4448-a202-7b05ca8fe21a',
    'https://21st.dev/@uilayout.contact/components/conditiongrid',
    'https://21st.dev/@oldkong88/components/timestamp/duration-badge',
  ]) assert.equal(urlProblem(ok), null, ok);
  for (const bad of [
    'https://refero.design/screens/00000000-0000-0000-0000-000000000000',
    'https://refero.design/screens/ffffffff-ffff-ffff-ffff-ffffffffffff',
    'https://refero.design/screens/123e4567-e89b-12d3-a456-426614174000',
    'https://refero.design/screens/a81a8f59',
    'https://refero.design/screens/A81A8F59-335F-4A38-AF1F-06877C24C62C',
    'https://refero.design/apps/35',
    'http://refero.design/screens/a81a8f59-335f-4a38-af1f-06877c24c62c',
    'https://mobbin.com/screens/3669fa85-0eae-4448-a202-7b05ca8fe21a?utm_source=newsletter',
    'https://mobbin.com/screens/3669fa85-0eae-4448-a202-7b05ca8fe21a#x',
    'https://21st.dev/@uilayout.contact/components',
    'https://21st.dev/@user/components/conditiongrid',
    'https://21st.dev/@uilayout.contact/components/example',
    'https://21st.dev/@a/components/ab',
    'https://21st.dev/@a/components/x/y/z',
    'https://appllama.com/screens/a81a8f59-335f-4a38-af1f-06877c24c62c',
    'not a url',
  ]) assert.notEqual(urlProblem(bad), null, bad);
});

test('the parser reads both tables and rejects a section without the reviewed table', () => {
  const sample = '## 7. UI references\n\n| Screen | Reference | What we take |\n|---|---|---|\n| Player | [A (Refero)](https://refero.design/screens/x) | Bar. |\n\n### Reviewed, not used\n\n| Screen | Reference | Why not used |\n|---|---|---|\n| List | [B (Mobbin)](https://mobbin.com/screens/y) | No. |\n\n## 8. Next\n| Other | [C](https://example.com) | z |\n';
  const problems: string[] = [];
  const { used, reviewed } = referenceTables(sample, problems);
  assert.deepEqual(problems, []);
  assert.deepEqual(used.map(r => [r.screen, r.source, r.name, r.url, r.note]), [['Player', 'Refero', 'A', 'https://refero.design/screens/x', 'Bar.']]);
  assert.deepEqual(reviewed.map(r => [r.screen, r.source, r.name]), [['List', 'Mobbin', 'B']]);
  assert.throws(() => referenceTables('## 7. UI references\n| x |'), /Reviewed, not used/);
  assert.throws(() => referenceTables('# no section'), /no section 7/);
  const bad: string[] = [];
  referenceTables(sample.replace('[A (Refero)]', '[A]'), bad);
  assert.deepEqual(bad.length, 1);
});
