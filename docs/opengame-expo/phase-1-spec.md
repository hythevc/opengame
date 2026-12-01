# opengame-expo Phase 1 specification

Status: **draft, blocked on owner decisions D1–D4** ([grill log](phase-1-grill.md#decisions-required-from-the-owner)). Date: 2026-12-01. Base: `hythevc/opengame` `main` `f837c192715dc2f4b518ab27211fc8a4efa550c6`. Revised after the [fresh-eyes review](phase-1-review.md).

## 1. Problem statement

OpenGame templates only run in a browser today. The native port (`opengame-expo`) must prove that a TypeScript-only Expo app can boot on a phone at no cost and present a template with native drawing, without a WebView. Phase 1 is that proof, kept as small as possible. Without it, later phases (the Phase 0 game mechanics) have no verified runtime to land on.

## 2. Goals

1. The app boots in Expo Go (SDK 58) on Android, shown by a screenshot that displays the commit SHA.
2. The app lists the licence-cleared templates and opens one into a native Skia player.
3. Playback is deterministic: frame state is a pure function of the tick, proven by unit tests.
4. Every in-container check (typecheck, lint, tests, Android bundle, guard) runs on Linux at no cost with one command.
5. No third-party template asset, brand string, WebView or web target ships. This is enforced by a failing test (R7), not by review.

## 3. Non-goals

| Non-goal | Why |
|---|---|
| WebView, `'use dom'` components, or any web export | Barred by the brief. Enforced by R7. |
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
| R2 | Licence allowlist. | `opengame-expo/licence-allowlist.json` lists the cleared template IDs, each with the owner's decision reference (D1). It starts **empty**. `tests/allowlist.test.ts` fails if a template module is registered without an allowlist entry. |
| R3 | Timing port from the editable project only. | `src/templates/voice-reveal.ts` defines the frame windows from G5 (30 fps, 11.6 s). `tests/port-fidelity.test.ts` parses the numbers out of `library/templates/catalog/motion-dac924da-…/source/assets/motion.js` and asserts that they equal the port's windows. Copy strings are original and pass the brand denylist. Nothing is read from `tracks.json`, `timeline.json` or `demos/`. |
| R4 | Fixed-step clock. | `src/sim/clock.ts` imports nothing from React, Skia or Expo. `tests/clock.test.ts` asserts: 60 ticks = 1.000 s; a 0.1 s frame advances 6 ticks; identical inputs give identical tick sequences; at most 5 ticks per frame. |
| R5 | List screen. | `tests/list.test.tsx` (React Native Testing Library, Skia mocked): allowlisted rows render title and duration; an empty allowlist renders the empty-state text; pressing a row calls `onOpen(id)`. |
| R6 | Player screen. | `tests/player.test.tsx`: play advances the tick; pause stops it; scrub sets the tick; replay at the end resets to 0; the `BackHandler` callback returns to the list. Drawing is `drawFrame(state)`, a pure function covered by `tests/frame-state.test.ts` at ticks 0, 36, 130, 250, 348 and the end. |
| R7 | Guard (licence, WebView, web, brands). | `tests/licence-guard.test.ts` fails on: any file whose SHA-256 matches a byte under `catalog/*/source/assets/**`, a `template.json` `entry.files[].sha256`, or the Tidebreaker hashes (grill G20); names `reference-*.webp`, `original-audio.*`, `original-soundtrack.*`, `app-*.png`, `gsap*`; direct dependencies or imports of `react-native-webview`, `react-native-web`, `@expo/dom-webview`, `@expo/webpack-config`, `expo/dom`; a `'use dom'` directive; a `web` key or platform in app config; a web script; brand strings (Claude, Anthropic, Devi, Lark, Granola, Google, Glean, Bolt, Xiaomi, HyperOS, Webflow, Browser Company) in `src/` or `App.tsx`; literal hex colours in `src/` outside the generated tokens file. |
| R8 | One verification driver. | `npm run verify` runs typecheck, lint, tests, the guard and `expo export --platform android --output-dir dist` with telemetry off, and prints `git rev-parse HEAD` and a pass or fail summary. |
| R9 | Boot proof with SHA. | `EXPO_PUBLIC_GIT_SHA` is shown in the list screen footer, and `BOOT_OK <sha>` is logged on mount. The proof is a screenshot showing the list and the SHA, from route D3(a) or D3(b). |
| R10 | Licensing. | `opengame-expo/LICENSE` is the root Apache-2.0 text. `NOTICE` records the origin chain as relayed (grill A6) and states that catalog references keep their original rights. |
| R11 | Invalid data handling. | `src/templates/validate.ts` rejects missing or non-monotonic windows. `tests/validate.test.ts` covers this, and the player renders an error state for invalid data (`tests/player.test.tsx`). |
| R12 | End of playback. | At the final tick the player holds the last frame and shows Replay (`tests/player.test.tsx`). |
| R13 | Theme from the design system. | `scripts/generate-tokens.ts` (Node built-ins) writes `src/theme/tokens.ts` from `packages/design-system/tokens.json`; re-running it yields byte-identical output (`tests/tokens.test.ts`). |

### P1 (nice to have)

- Stored reference frames (PNG) from headless Skia in Node. Whether this works with Skia 2.14.0 must be verified before it is relied on.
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
  scripts/                licence-guard.ts, generate-tokens.ts
  tests/                  see R2–R13
  app.json, tsconfig.json, eslint.config.ts, licence-allowlist.json, LICENSE, NOTICE
```

Exact direct dependencies for decision D2 (SDK 58 versions; peers resolved on 2026-12-01):

| Package | Version | Why |
|---|---|---|
| `expo` | `~58.1.0` | SDK |
| `react` | `19.3.0` | SDK pin |
| `react-native` | `0.88.1` | SDK pin |
| `@shopify/react-native-skia` | `2.14.0` | drawing (bundled in Expo Go) |
| `typescript` (dev) | `~6.0.3` | SDK template pin |
| `@types/react` (dev) | `~19.3.0` | SDK template pin |
| `jest` (dev) | `^30` | peer of `jest-expo` |
| `jest-expo` (dev) | `~58.0.16` | test preset |
| `@react-native/jest-preset` (dev) | `^0.88.1` | peer of `jest-expo` |
| `@testing-library/react-native` (dev) | `14.1.0` | component tests |
| `test-renderer` (dev) | `^1.0.0` | peer of `@testing-library/react-native` |
| `eslint` (dev), `eslint-config-expo` (dev), `jiti` (dev) | latest compatible at install | lint with a `.ts` config |

There is no router, no state library and no WebView.

## 7. UI references (captured 2026-12-01)

| Screen | Reference | What we take |
|---|---|---|
| List | [Apple Games library list (Refero)](https://refero.design/screens/fd42b5e4-0638-4ff6-ad8c-4b41c75be21e) | Single-column rows: icon, title, one-line description, trailing action. |
| List | [ElevenReader library (Refero)](https://refero.design/screens/f0d98440-46f9-4af6-9be9-a4858bb010c1) | Thumbnail left, text stack right, status indicator per row. |
| List | [CapCut templates (Mobbin)](https://mobbin.com/screens/371fc1e9-65c0-4eb5-b6f0-7139edeca63e) | Poster-first template cards with duration overlay. |
| List | [Facebook drafts (Mobbin)](https://mobbin.com/screens/c1a26780-ff96-4132-a010-b034539c4a1e) | Duration badge on the poster; explanatory header line (used for the empty state). |
| Card | [Condition Grid (21st.dev)](https://21st.dev/@uilayout.contact/components/conditiongrid) | Overlaid title badge on a poster (visual reference only; web component, not used as code). |

Feel and layout choices (rows versus cards, control placement) are settled by prototype screenshots at M2, not in prose.

## 8. Milestones and proof

| Milestone | Done when | Proof |
|---|---|---|
| M1 | This spec, the grill log and the review findings are in a draft PR. | PR link and head SHA. |
| Ledger PR | Required by the brief ("correction-to-check ledger") after the M1 head is pushed: `docs/correction-ledger.md` plus the R7 guard and its self-tests, as a separate PR. Check code only; no app code, so it does not continue past the licence stop. | `node --experimental-strip-types --test` output with SHA. |
| M2 | Boot, and `npm run verify` passes. | `npm run verify` output with SHA; boot screenshot showing the SHA (R9). Needs D2, D3, and the SDK re-check (grill G8). |
| M3 | One cleared template renders. | Device or emulator screenshots of the player at ticks 0, 130, 250 and the end, plus `frame-state` tests with SHA. Needs D1. |

Stop and report immediately on: an EAS Free limit, an Expo SDK mismatch, or a template licence problem. **The template licence problem is active (grill G2, G3): work stops after M1 and the ledger PR until D1–D4 are answered.**

## 9. Documentation impact

`docs/product/architecture.md` is unchanged: this is a plan for a separate native app and changes no implemented behaviour. `docs/README.md` is not updated: it is a presentation document whose edits trigger the documentation-contract check, and the plan is not yet a product feature.

## 10. Open questions

None that evidence can answer. Owner decisions D1–D4 are in the [grill log](phase-1-grill.md#decisions-required-from-the-owner).
