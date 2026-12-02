# opengame-expo Phase 1 specification

Status: **M2 in progress.** Decisions D1–D4 were relayed by the dispatcher on 2026-12-01 ([grill log](phase-1-grill.md#decisions-recorded-dispatcher-relay-2026-12-01)). Date: 2026-12-01. Base: `hythevc/opengame` `main` `f837c192715dc2f4b518ab27211fc8a4efa550c6`. Revised after the [fresh-eyes review](phase-1-review.md).

## 1. Problem statement

OpenGame templates only run in a browser today. The native port (`opengame-expo`) must prove that a TypeScript-only Expo app can boot on a phone at no cost and present a template with native drawing, without a WebView. Phase 1 is that proof, kept as small as possible. Without it, later phases (the Phase 0 game mechanics) have no verified runtime to land on.

## 2. Goals

1. The app boots, shown by a screenshot that displays the commit SHA. Under D3, M2 uses unit tests plus a verification-only Expo web export; the Expo Go or emulator proof on Android follows D4.
2. The app lists the licence-cleared templates and opens one into a native Skia player.
3. Playback is deterministic: frame state is a pure function of the tick, proven by unit tests.
4. Every in-container check (typecheck, lint, tests, Android bundle, guard) runs on Linux at no cost with one command.
5. No third-party template asset, brand string, WebView or web target ships. This is enforced by a failing test (R7), not by review.

## 3. Non-goals

| Non-goal | Why |
|---|---|
| WebView, `'use dom'` components, or shipping a web build | Barred by the brief. Enforced by R7. D3 permits a web export only as a verification harness (R9). |
| Playing the original HTML/GSAP template | GSAP drives the DOM; native drawing replaces it. |
| Measured video data (`tracks.json`, `timeline.json`, demos) | Measured from the third-party advertisement (grill G3). |
| Audio, app icons, custom fonts | No original audio or art exists yet; the Expo template icons are not original art. |
| EAS Build, store submission, Google sign-in, iOS device builds, billable Expo cloud tools | No spend, no store, no Apple route. Expo Go needs no build. |
| Template editing, accounts, network sync | Later phases. |

## 4. User stories

- As the owner, I want to open the app on an Android phone through Expo Go so that I can see the native port running without paying for anything.
- As the owner, I want a list showing only the templates I have cleared so that nothing with unclear rights is visible.
- As the owner, I want to tap a template and watch it play natively with play, pause, scrub and replay so that I can judge native rendering.
- As a reviewer, I want test output and screenshots tied to a SHA so that I can verify work without a phone.
- Edge cases:
  - An empty allowlist shows an explicit empty state.
  - Invalid template data shows an error state, and the app does not crash.
  - At the end, playback holds the last frame and offers replay.

## 5. Requirements

### P0 (must have)

| ID | Requirement | Acceptance criteria (each a named test or command) |
|---|---|---|
| R1 | Expo SDK 58, TypeScript strict, TypeScript files only. | `package.json` pins the §6 versions; `tsc --noEmit` exits 0 with `strict: true`; the guard fails on any `.js`, `.jsx`, `.mjs` or `.cjs` file anywhere under `opengame-expo/` outside `node_modules`. Config is written as `app.json` or `.ts`. |
| R2 | Licence allowlist. | `opengame-expo/licence-allowlist.json` lists the cleared template IDs, each with the owner's decision reference (D1). It started empty; D1(A) adds `motion-dac924da-010f-4445-baf3-a39cb033e48f`. `src/__tests__/allowlist.test.ts` fails if a template module is registered without an allowlist entry. |
| R3 | Timing port from the editable project only. | `src/templates/voice-reveal.ts` defines the frame windows from G5 (30 fps, 11.6 s). `src/__tests__/port-fidelity.test.ts` parses the numbers out of `library/templates/catalog/motion-dac924da-…/source/assets/motion.js` and asserts that they equal the port's windows. Copy strings are original and pass the brand denylist. Nothing is read from `tracks.json`, `timeline.json` or `demos/`. |
| R4 | Fixed-step clock. | `src/sim/clock.ts` imports nothing from React, Skia or Expo. `src/__tests__/clock.test.ts` asserts: 60 ticks = 1.000 s; a 0.1 s frame advances 6 ticks; identical inputs give identical tick sequences; at most 15 ticks (0.25 s) per frame, with any backlog dropped. |
| R5 | List screen. | `src/__tests__/list.test.tsx` (React Native Testing Library, Skia mocked): allowlisted rows render title and duration; each poster is a real frame drawn at the template's `posterFrame` (the cover frame the template chooses) at the 112 pt poster width, and invalid template data shows a plain tile instead; an empty allowlist renders the empty-state text; pressing a row calls `onOpen(id)`. `src/__render__/poster.test.tsx` draws the poster's Skia layer headlessly at 3x device size (336×189), light and dark, checks card, dot and background pixels against the tokens, and compares with the goldens in `proof/p1-poster/`. |
| R6 | Player screen. | `src/__tests__/player.test.tsx`: play advances the tick; pause stops it; tapping or dragging the seek bar sets the tick, the clock holds while the finger is down, and lifting it restores the play state (from the end state it stays paused); a 2 pt playhead line in a page-colour gap marks the position instead of a round handle, at least 3:1 against the page, the fill and the track in both themes; tapping the stage plays, pauses or replays, and a cue on the stage says so; the accessibility increment and decrement actions step one second, clamped to the start and the end; the icon-only transport button is labelled Play, Pause or Replay; replay at the end resets to 0; the `BackHandler` callback returns to the list. Drawing is `drawFrame(state)`, a pure function covered by `src/__tests__/frame-state.test.ts` at ticks 0, 36, 130, 250, 348 and the end. |
| R7 | Guard (licence, WebView, web, brands). | `tests/licence-guard.test.ts` fails on: any file whose SHA-256 matches a byte under `catalog/*/source/**`, a `template.json` `entry.files[].sha256`, or the Tidebreaker hashes (grill G20); names `reference-*.webp`, `original-audio.*`, `original-soundtrack.*`, `app-*.png`, `gsap*`; direct dependencies or imports of `react-native-webview`, `react-native-web`, `@expo/dom-webview`, `@expo/webpack-config`, `expo/dom`; a `'use dom'` directive; a `web` key or platform in app config; a web script whose name does not start with `verify:web`; web packages (`react-dom`, `react-native-web`, `@expo/metro-runtime`) outside `devDependencies` or imported from app source; brand strings (Claude, Anthropic, Devi, Lark, Granola, Google, Glean, Bolt, Xiaomi, HyperOS, Webflow, Browser Company, ChatGPT, Gmail, Cursor). These are matched as case-insensitive substrings after decoding escapes (`\u`, `\x`, HTML entities), Unicode folding (NFKD, marks, Cyrillic/Greek lookalikes) and stripping invisible and control characters (zero-width, bidi, NUL). Split strings are rejoined (`'Chat' + 'GPT'`, `'Cur'.concat('sor')`), and up to two separators may fall between letters (`G mail`, `Cur-sor`, `Chat/GPT`). A match containing separators must start a word or camelCase part, so ordinary word pairs that start mid-word ("side view", "sending mail", "keeping lean") pass, while "Chat GPTs", "G mails", "xChat GPT" and "aG mail" are caught. Every file under `opengame-expo/`, `docs/opengame-expo/` and `docs/correction-ledger.md` is checked, of any type. PNGs are checked through their text metadata. Files containing NUL bytes are skipped only when they are a known binary format whose signature matches the extension; otherwise they are read as UTF-8 and UTF-16. Only the git-ignored `node_modules/`, `dist/` and `.expo/` are not walked. Exemptions: (a) the lowercase generic word `cursor` (`cursorPosition`, "move the cursor"; `Cursor`, `CURSOR` and split forms stay caught); (b) matches wholly inside an exact word from the reviewed `ALLOWED_WORDS` list (for example "device", "precursor", "thunderbolt", "gleaned"); (c) the exact files pinned in `opengame-expo/brand-allowlist.json`, which may not include app source or `proof/` prose. Patterns, directories, stale entries and duplicates fail validation; literal hex colours in `src/` outside the generated tokens file. |
| R8 | One verification command. | `npm run verify` runs the Node engine check, typecheck, lint, Jest, the dependency-free checks (`tests/`), the guard, the licence check, `expo export --platform android --output-dir dist/android --dump-sourcemap`, `scripts/check-android-bundle.ts` (no web or WebView module in the native bundle), `scripts/check-bundle-brands.ts android` (each Hermes string, read through `hermesc -dump-bytecode`, checked with the brand matcher; exact third-party strings in `bundle-string-allowlist.json` pass only when the source map proves they come from `node_modules` alone) and `npm run test:bundle-plant` (plants a brand built by variable concatenation and shows the bundle scan catches it in both exports; `verify:web` also runs `check-bundle-brands.ts web`), with telemetry off and `EXPO_OFFLINE=1`, and prints `git rev-parse HEAD`. |
| R9 | Boot proof with SHA. | `EXPO_PUBLIC_GIT_SHA` is shown in the list screen footer, and `BOOT_OK <sha>` is logged on mount. M2 (D3): `npm run verify:web` exports to `dist/web`, scans the bundles, and `scripts/driver.ts` (the single reusable driver) writes to the git-ignored `proof/tmp/verify-web` (committed `proof/m2` only through `npm run proof:m2`). The driver serves the export, opens it in headless Chromium, records the `BOOT_OK` console line and saves screenshots of the list and the player at ticks 0, 150, 300, 440 (light) and 440 (dark), each within 2 ticks, and of the end reached by real playback. After D4: the same screenshots from Expo Go or an Android emulator. |
| R10 | Licensing. | `opengame-expo/LICENSE` is the root Apache-2.0 text. `NOTICE` records the origin chain as relayed (grill A6) and states that catalog references keep their original rights. |
| R11 | Invalid data handling. | `src/templates/validate.ts` rejects missing or non-monotonic windows, and a `posterFrame` outside the duration. `src/__tests__/validate.test.ts` covers this, and the player renders an error state for invalid data (`src/__tests__/player.test.tsx`). |
| R12 | End of playback. | At the final tick the player holds the last frame and shows Replay (`src/__tests__/player.test.tsx`). |
| R14 | Dependency licences, install scripts and Node engine (D2). | Every version in `package.json` is exact. `engines.node` is `>=22.23.5 <23`, the Node actually verified (root CI pins 26.11.1, which is not verified for the app). `.npmrc` sets `ignore-scripts=true` and `engine-strict=true`. `scripts/check-node-engine.ts` fails when the running Node is outside `engines.node` or `engines.node` leaves Expo's Node range (`tests/check-node-engine.test.ts`). `scripts/check-licences.ts` fails if any lockfile package has a licence outside the OSS allowlist, or declares an install script that is not on the vetted list (`tests/check-licences.test.ts`). |
| R13 | Theme from the design system. | `scripts/generate-tokens.ts` (Node built-ins) writes `src/theme/tokens.ts` from `packages/design-system/tokens.json`; re-running it yields byte-identical output (`tests/tokens.test.ts`). |

### P1 (nice to have)

- Stored reference frames (PNG) from headless Skia in Node: verified with Skia 2.14.0 and promoted to the M3 proof.
- A Linux GitHub Actions workflow running `npm run verify` and an Android emulator boot screenshot, once the app lives in its own repository (D4).

### P2 (future, design for it)

- Moving to `hythevc/opengame-expo` with history intact (`git subtree split`).
- Reusing the fixed-step clock for the Phase 0 game simulation.
- Original audio and app icon.

## 6. Architecture and dependencies

```text
opengame-expo/
  App.tsx                 list <-> player state; BackHandler; BOOT_OK log
  src/sim/clock.ts        pure fixed-step clock (1/60 s)
  src/templates/          voice-reveal.ts, types.ts, validate.ts, registry.ts
  src/screens/            TemplateList.tsx, TemplatePlayer.tsx
  src/render/             drawFrame(state) for Skia
  src/theme/tokens.ts     generated from packages/design-system/tokens.json
  scripts/                licence-guard.ts, check-expo-sdk.ts, check-licences.ts, generate-tokens.ts, driver.ts
  src/__tests__/          Jest tests (R2–R6, R11–R13)
  tests/                  node:test checks (R7, R14, SDK)
  app.json, tsconfig.json, eslint.config.ts, licence-allowlist.json, LICENSE, NOTICE
```

Exact direct dependencies (D2). Each was pinned and licence-checked with `npm view <pkg>@<version> license scripts` on 2026-12-01; none declares an install script.

| Package | Version | Licence | Why |
|---|---|---|---|
| `expo` | `58.1.0` | MIT | SDK |
| `react` | `19.3.0` | MIT | SDK pin |
| `react-native` | `0.88.1` | MIT | SDK pin |
| `@shopify/react-native-skia` | `2.14.0` | MIT | drawing (bundled in Expo Go) |
| `typescript` (dev) | `6.0.3` | Apache-2.0 | SDK template pin |
| `@types/react` (dev) | `19.3.3` | MIT | SDK template pin |
| `@types/node` (dev) | `22.20.7` | MIT | Node types for `scripts/` and `tests/` (TypeScript 6 needs `types: ["node"]`) |
| `jest` (dev) | `30.5.2` | MIT | peer of `jest-expo` |
| `jest-expo` (dev) | `58.0.16` | MIT | test preset |
| `@react-native/jest-preset` (dev) | `0.88.1` | MIT | peer of `jest-expo` |
| `@testing-library/react-native` (dev) | `14.1.0` | MIT | component tests |
| `test-renderer` (dev) | `1.3.1` | MIT | peer of `@testing-library/react-native` |
| `eslint` (dev) | `9.39.5` | MIT | lint (`eslint-config-expo` needs `>=8.10`) |
| `eslint-config-expo` (dev) | `58.0.4` | MIT | lint rules |
| `jiti` (dev) | `2.7.0` | MIT | loads `eslint.config.ts` |
| `react-dom` (dev) | `19.3.0` | MIT | verification-only web export (D3) |
| `react-native-web` (dev) | `0.21.4` | MIT | verification-only web export (D3) |
| `@expo/metro-runtime` (dev) | `58.0.17` | MIT | verification-only web export (D3) |

App tests (Jest) live in `src/__tests__/`. Dependency-free checks (`node:test`) live in `tests/`.

There is no router, no state library and no WebView.

## 7. UI references (captured 2026-12-01)

| Screen | Reference | What we take |
|---|---|---|
| List | [Apple Games library list (Refero)](https://refero.design/screens/fd42b5e4-0638-4ff6-ad8c-4b41c75be21e) | Single-column rows: icon, title, one-line description, trailing action. |
| List | [ElevenReader library (Refero)](https://refero.design/screens/f0d98440-46f9-4af6-9be9-a4858bb010c1) | Thumbnail left, text stack right, status indicator per row. |
| List | [CapCut templates (Mobbin)](https://mobbin.com/screens/371fc1e9-65c0-4eb5-b6f0-7139edeca63e) | Poster-first template cards only. Their overlays are use counts (161.7K, 3.4K), not durations, so the duration badge is not taken from here. |
| List | [Facebook drafts (Mobbin)](https://mobbin.com/screens/c1a26780-ff96-4132-a010-b034539c4a1e) | Duration badge on the poster (0:16); explanatory header line (used for the empty state). |
| List | [Condition Grid (21st.dev)](https://21st.dev/@uilayout.contact/components/conditiongrid) | Overlaid title badge on a card image (visual reference only; web component, not used as code). |
| List | [CapCut template gallery (Mobbin)](https://mobbin.com/screens/3669fa85-0eae-4448-a202-7b05ca8fe21a) | Poster: each template card shows a real frame of the template itself, not a placeholder icon. |
| List | [Canva mobile video templates (Mobbin)](https://mobbin.com/screens/9afb9028-c6a3-437c-b3f4-8e448c0770d3) | Poster: the frame shown is the template's own title design. |
| List | [Unfold templates for reels (Mobbin)](https://mobbin.com/screens/6b2aac24-200d-4dff-8c3d-d48774be3c07) | Poster: the template's designed title frame fills the card. |
| List | [Instagram edit cover (Mobbin)](https://mobbin.com/screens/73bf71bf-879f-4f8a-adf5-9b83c73cd583) | Poster frame: the cover is one frame chosen from the video, so it is template data (`posterFrame`), not a fixed rule. |
| List | [X thumbnail, select frame (Mobbin)](https://mobbin.com/screens/69a3d744-2dfa-4d61-9a43-4b6939ab3730) | Poster frame: the thumbnail is a selected frame of the video. |
| List | [YouTube movies list (Refero)](https://refero.design/screens/c9451d7c-9429-451b-bf4d-7d5d6ad50d9e) | Poster: a real poster image as the leading thumbnail of each single-column row, with a duration overlay in its bottom-right corner. |
| List | [Video Thumbnail Aspect Ratio (21st.dev)](https://21st.dev/@shadcnspace/components/aspect-ratio-04) | Poster: a 16:9 frame with the duration badge in the corner (idea only; web component, not used as code). |
| Player | [MasterClass trailer player (Refero)](https://refero.design/screens/a81a8f59-335f-4a38-af1f-06877c24c62c) | Primary reference. Taken: video first; the centring of its play control (there a bare triangle between rewind 10 s and forward 10 s; the round disc here comes from Headspace, and the 10 s buttons are left out); a small uppercase label, bold title and muted subtitle under the video. Not taken: its progress bar, which runs edge to edge along the video's bottom edge with both times above it (elapsed at the left, total right of centre, settings and full-screen icons at the right end); the bar and times here follow Headspace. |
| Player | [Headspace workout player (Refero)](https://refero.design/screens/9bc8f54b-57b9-4328-9bce-7ec5e402bbe8) | Taken: a thin slider that is tapped or dragged, with elapsed time on the left and total on the right beneath it; the round disc of its large pause/play button, at 56 pt here against about 90–93 pt there. Not taken: its round thumb; a thin playhead line marks the position here instead. |
| Player | [X video player (Refero)](https://refero.design/screens/c2879dc6-2133-4d25-a0db-e7e347841165) | Taken: an icon-only pause/play control with no text label. Not taken: its placement beside the slider, and the slider's round thumb. |
| Player | [YouTube editor preview (Mobbin)](https://mobbin.com/screens/3564cf4b-0f56-43ed-8269-fa743ba76896) | Taken: only its circular, icon-only play button. The screen is a multi-track editor, and its timeline, tracks and toolbar are not taken, as with the editors listed as not used. There the button is left-aligned directly under the preview; here it is centred under the time row. |
| Player | [Unfold project preview (Mobbin)](https://mobbin.com/screens/2f0354b9-63c0-4911-b389-0f6fdd4381a6) | Taken: a thin track. In Unfold it is inset about 32 pt from each side and sits under a play/time pill and a volume button, below the preview rather than directly under it; its small dot thumb is not taken. |
| Player | [Filmstrip Scrub (21st.dev)](https://21st.dev/@rmahammad/components/filmstrip-scrub) | Live timecode set in fixed-width digits (idea only; web component, not used as code). |

Feel and layout choices (rows versus cards, control placement) are settled by prototype screenshots at M2, not in prose.

List poster: for Orb Reveal the chosen cover is frame 348, the settled title card the template ends on, matching the title-frame posters above. The poster draws the same Skia subtree as the player (`src/render/ScaledScene.tsx`) plus its text overlays, at poster scale.

Player deviations from the references, all deliberate. `opengame-expo/tests/ui-references.test.ts` pins this list item by item, so removing, adding, reordering or rewording an item fails until the pinned list is edited:

1. The stage is inset to the page margins with rounded corners, below a back row, where MasterClass's video runs edge to edge at the top with its close control on the video.
2. The play control sits under the seek bar instead of over the video, because the canvas centres the template's own orb and title card, which the owner is judging. Tapping the stage still plays, pauses or replays, like a control over the video, and the labelled button stays the accessible control.
3. A small cue in the stage's top-right corner reads "Tap to play", "Tap to pause" or "Tap to replay", in the action colours, so the stage shows that it can be tapped. It has no reference: a Refero search for a video preview with a tap-to-play hint (iOS, 2026-12-02) found none, and the owner asked for a visible cue. Screen readers hear the stage as a button named "Play preview", "Pause preview" or "Replay preview".
4. The rewind 10 s and forward 10 s buttons are left out, because an 11.6 s template is tapped and dragged directly on the seek bar.
5. The round button is 56 pt, smaller than Headspace's (about 90–93 pt), so it sits under the time row without crowding the description.
6. The uppercase label is muted and semibold, where MasterClass's label is white like its title. It reads "Template · 16:9 · 30 fps · 60 Hz ticks": the template's own frame rate, then the fixed 60 Hz simulation tick that the readout counts.
7. The seek bar is inset to the page margins below the stage with the times beneath it (from Headspace), instead of running along the video's bottom edge with the times above it.
8. The bar is tapped or dragged to seek and has no round thumb. A playhead marks the position: a line 2 pt wide and 16 pt tall in the strongest text colour, standing in a 4 pt gap in the page colour, so it stays readable at tick 0 and at the end. It has no reference; the owner asked for a marker that does not look like a drag handle. In the browser screenshots at tick 0, tick 440 and the end, the line is 16.29:1 (light) and 16.35:1 (dark) against the page above and below the bar and against its gap; the gap is 6.24:1 (light) and 12.70:1 (dark) against the played fill, and 3.32:1 and 5.47:1 against the unplayed track. The fill and track differ by hue but only 1.88:1 and 2.33:1 in luminance.
9. Seeking keeps the play state, except from the end state (Replay showing), where it stays paused. The clock holds while a finger is on the bar, and lifting it restores the state from before the touch. Screen readers step the bar one second at a time.
10. The unplayed track is the theme's muted colour at 0.7 opacity, at least 3:1 against the background in both themes (WCAG 1.4.11).
11. The back control, the seek bar and the play button are touch targets of at least 44 pt, checked in the browser by `scripts/driver.ts`.
12. Times show seconds with tenths, unlike the references' mm:ss, because the owner reviews an 11.6 s template tick by tick.
13. The muted `tick N` readout between the times has no reference; it stays because R6 and R9 proofs record the tick.

`opengame-expo/tests/ui-references.test.ts` pins both tables in this section: every row (screen, source, screen name, URL and the note on what was taken or why not) must match its pinned list exactly, so removing, changing or adding a row, or rewording its note, fails until the pinned list is edited. Every screen file needs at least one row, every row's screen must be a screen file, and every link to `refero.design`, `mobbin.com` or `21st.dev` in this section must carry a full ID: an RFC 9562 UUID for Refero and Mobbin screens (the nil, max, single-digit and well-known example UUIDs fail), and `@user/components/slug` with an optional demo segment for 21st.dev.

Appllama, also allowed by the owner: the independent verifier found that appllama.com answers 200 with a placeholder page and no screen library, so nothing is taken from it. From this environment on 2026-12-01 the proxy reset the connection and then the site answered 429 Too Many Requests.

### Reviewed, not used

| Screen | Reference | Why not used |
|---|---|---|
| Player | [YouTube landscape player with thumbnail strip (Refero)](https://refero.design/screens/a6302a8a-b2f3-4d60-b86c-3ddf27650419) | Landscape split layout with a vertical timeline; the player is a portrait preview. |
| Player | [Headspace buffering player (Refero)](https://refero.design/screens/d520dcbb-e7e1-46bd-a2cb-64f1f30af10d) | Buffering state of the player family already used; adds nothing. |
| Player | [CapCut editor (Mobbin)](https://mobbin.com/screens/fca5fb3a-de39-4214-b988-4c5698e7c248) | Multi-track editing timeline; out of scope for a preview player. |
| Player | [Edits editor (Mobbin)](https://mobbin.com/screens/dc53df70-b316-4d3c-9553-5bdc7dd24ddb) | Multi-track editing timeline; out of scope for a preview player. |
| Player | [TikTok editor (Mobbin)](https://mobbin.com/screens/1ecb014f-e6e9-49bf-a562-57edc5c3074c) | Multi-track editing timeline; out of scope for a preview player. |
| Player | [Instagram editor (Mobbin)](https://mobbin.com/screens/6ce460c6-5aa8-4009-8f77-f968f4350732) | Multi-track editing timeline; out of scope for a preview player. |
| Player | [Playback Scrubber (21st.dev)](https://21st.dev/@sltowl/components/matte-scrub-slider) | Scrubber over an audio waveform; the template has no waveform. |
| Player | [Video Player (21st.dev)](https://21st.dev/@mohammadshehadeh/components/video-player) | Web player with fading controls; the Refero screens already cover these controls. |
| List | [CapCut edit cover, album tab active (Mobbin)](https://mobbin.com/screens/a2c4a2cb-342b-4bd1-9ff7-b0357bc1647f) | An "Edit cover" screen with its "Select from album" tab active, not "Select from video": it shows a cover image chosen from the album, not a frame picked from the video. |
| List | [Instagram all posts grid (Refero)](https://refero.design/screens/264ab3eb-540c-45fd-909f-b3d074736d3d) | Thumbnail grid; the list keeps single-column rows. |
| List | [Pinterest visual search (Refero)](https://refero.design/screens/34271d02-4ea2-4241-93f4-9798350d9b79) | Search preview with a bottom sheet of results, not a library list. |
| List | [Showcase watched grid (Refero)](https://refero.design/screens/be1e31b5-34cb-4246-90e5-ff4fb94e060a) | Three-column poster grid; the list keeps single-column rows. |
| List | [TikTok template picker (Mobbin)](https://mobbin.com/screens/f2f5a7a3-92d2-4d3d-a863-e2bfbf8e2d2b) | Template strip over the user's photo, not a library list. |
| List | [Weverse template picker (Mobbin)](https://mobbin.com/screens/2dabe94b-9840-46f4-a8a6-f9c15bdfe133) | Background swatches, not frames of templates. |
| List | [Vocabulary theme picker (Mobbin)](https://mobbin.com/screens/32254072-fb32-4389-b777-b1b95e4d6954) | Theme swatches, not frames of templates. |
| List | [Timestamp (21st.dev)](https://21st.dev/@oldkong88/components/timestamp/duration-badge) | Duration badge; the existing badge already covers it. |
| List | [Video Thumbnail Player (21st.dev)](https://21st.dev/@ravikatiyar162/components/video-thumbnail-player) | Full-width hero thumbnail with a play button, not a list row. |

## 8. Milestones and proof

| Milestone | Done when | Proof |
|---|---|---|
| M1 | This spec, the grill log and the review findings are in a draft PR. | PR link and head SHA. |
| Ledger PR | Required by the brief ("correction-to-check ledger") after the M1 head is pushed: `docs/correction-ledger.md` plus the R7 guard and its self-tests, as a separate PR. Check code only; no app code, so it does not continue past the licence stop. | `node --experimental-strip-types --test` output with SHA. |
| M2 | Boot, and `npm run verify` passes. | `npm run verify` and `npm run verify:web` output with SHA; driver screenshots showing the SHA and the `BOOT_OK` console line (R9). The SDK re-check (grill G8) runs first. |
| M3 | One cleared template renders. | (1) Headless Skia golden frames: `src/__render__/golden.test.tsx` draws the app's own `RevealScene` element tree with Skia (CanvasKit in Node, no browser) at ticks 0, 36, 150, 300, 440 and 696 (light) and 440 (dark). It checks pixels against values derived from `frameState` and the tokens, and compares with the goldens in `proof/m3/`. (2) Full-app screenshots from the verification harness (R9). (3) Device or emulator screenshots stay unverified until a free route exists (no KVM here; fork Actions never ran; cloud simulators are paid). Dispatcher relay 2026-12-01: proceed on the fork branch. |

Stop and report immediately on: an EAS Free limit, an Expo SDK mismatch, or a template licence problem. The template licence problem (grill G2, G3) is resolved for Phase 1 by D1(A): only the repository's own timing is reused.

## 9. Documentation impact

`docs/product/architecture.md` is unchanged: this is a plan for a separate native app and changes no implemented behaviour. `docs/README.md` is not updated: it is a presentation document whose edits trigger the documentation-contract check, and the plan is not yet a product feature.

## 10. Open questions

None that evidence can answer. Owner decisions D1–D4 are in the [grill log](phase-1-grill.md#decisions-required-from-the-owner).
