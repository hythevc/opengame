# opengame-expo Phase 1 specification

Status: **draft, blocked on owner decisions D1–D3** ([grill log](phase-1-grill.md)). Date: 2026-12-01. Base: `hythevc/opengame` `main` `f837c192715dc2f4b518ab27211fc8a4efa550c6`.

## 1. Problem statement

OpenGame templates only run in a browser today. The native port (`opengame-expo`) must prove that a TypeScript-only Expo app can boot on a phone at no cost and present an OpenGame template with native drawing, without a WebView. Phase 1 is that proof, kept as small as possible. Without it, later phases (the Phase 0 game mechanics) have no verified runtime to land on.

## 2. Goals

1. The app boots in Expo Go (SDK 58) on Android, shown by a screenshot or a logcat log tied to a commit SHA.
2. The app lists the licence-cleared templates and opens one into a native Skia player.
3. The player renders the chosen template deterministically: the same tick always gives the same frame, proven by unit tests and stored frame images.
4. Every check (typecheck, lint, tests, Android bundle, licence guard) runs on Linux at no cost and is repeatable with one command.
5. No third-party template asset, brand name or excluded Tidebreaker file ships, enforced by a failing test rather than by review.

## 3. Non-goals

| Non-goal | Why |
|---|---|
| WebView, `react-native-webview`, or any web export | Barred by the brief. Enforced by the guard. |
| Playing the original HTML/GSAP template | GSAP drives the DOM; native drawing replaces it. |
| Audio | Original audio is third-party (grill G2). No original audio exists yet. |
| EAS Build, store submission, Google sign-in, iOS device builds | No spend, no store and no Apple route in Phase 1. Expo Go needs no build. |
| Template editing, remixing, accounts, network sync | "Editable" refers to the source format, not an in-app editor; editing belongs to a later phase. |
| Game simulation beyond the playback clock | Phase 0 mechanics land after the runtime is proven. |

## 4. User stories

- As the owner, I want to open the app on an Android phone through Expo Go so that I can see the native port running without paying for anything.
- As the owner, I want a list showing only the templates I have cleared so that nothing with unclear rights is visible.
- As the owner, I want to tap a template and watch it play natively with play, pause and scrub controls so that I can judge whether native rendering is faithful.
- As a reviewer, I want stored frame images and test output tied to a SHA so that I can verify rendering without a phone.
- Edge cases:
  - With an empty allowlist, the list shows an explicit empty state, not a blank page.
  - If a template's data fails validation, the player shows an error, and the app does not crash.
  - When playback reaches the end, the player holds the last frame and offers replay.

## 5. Requirements

### P0 (must have)

| ID | Requirement | Acceptance criteria |
|---|---|---|
| R1 | Expo SDK 58, TypeScript strict, no `.js` or `.jsx` source files. | `package.json` pins `expo ~58.1.0`, `react-native 0.88.1`, `react 19.3.0`, `@shopify/react-native-skia 2.14.0`, `typescript ~6.0.3`; `tsc --noEmit` exits 0 with `strict: true`; the guard fails on any `.js` or `.jsx` file under `opengame-expo/src`. |
| R2 | Licence allowlist. | `opengame-expo/licence-allowlist.json` lists the cleared template IDs, each with the owner's decision reference. It starts **empty**. The extraction script refuses any ID not on it. |
| R3 | Data extraction without assets. | `scripts/extract-template.ts` (Node built-ins only) reads `template.json`, `source/manifest.json`, `source/timeline.json` and `source/tracks.json`. It writes `src/templates/generated.ts` containing only: id, neutral title, duration, canvas size, stages and numeric tracks. Brand-name slot defaults are replaced. Re-running it produces byte-identical output. |
| R4 | Fixed-step clock. | `src/sim/clock.ts` is pure TypeScript with no React, Skia or Expo imports. It uses a 1/60 s step with an accumulator, and frame state is `f(tick)`. Unit tests: 60 ticks = 1.000 s; a frame duration of 0.1 s advances 6 ticks; two runs with the same inputs are identical; ticks are capped per frame (no spiral of death). |
| R5 | List screen. | Shows each allowlisted template with title, duration and aspect ratio. An empty allowlist shows an empty state that explains why. Tapping a row opens the player. |
| R6 | Player screen. | A Skia `Canvas` fitted to the template aspect ratio draws the chosen template from generated tracks. Play, pause, scrub and replay work. The Android back button returns to the list. |
| R7 | Licence and asset guard. | A `node:test` test fails if any of these appear in `opengame-expo/`: a file whose SHA-256 matches the excluded Tidebreaker images or preview video; any `reference-*.webp`, `original-audio.*`, `gsap*` file or `app-*.png` icon copied from the catalog; any dependency or import of `react-native-webview`; any `web` platform or web export configuration. |
| R8 | One verification driver. | `opengame-expo/scripts/verify.sh` runs typecheck, lint, tests, the guard and `expo export --platform android` with telemetry off, and prints a pass or fail summary with `git rev-parse HEAD`. |
| R9 | Boot proof. | A screenshot or logcat from Expo Go or an emulator showing the list screen, tied to a commit SHA. The route depends on decision D3. |
| R10 | Licensing. | `opengame-expo/LICENSE` is Apache-2.0, copied from the root. `NOTICE` records the origin chain `nexu-io/openmotion@1c9ecaae -> nexu-io/opengame -> hythevc/opengame` and states that template references keep their original rights. |

### P1 (nice to have)

- Stored reference frames (PNG) at t = 0, each stage midpoint and the end, produced by headless Skia in Node. Whether this works with Skia 2.14.0 is to be verified at milestone 3, not assumed.
- A Linux GitHub Actions workflow that runs `verify.sh` on pull requests touching `opengame-expo/`.

### P2 (future, design for it)

- Moving the directory to `hythevc/opengame-expo` with history intact (`git subtree split`).
- Reusing the fixed-step clock for the Phase 0 game simulation.
- Original audio.

## 6. Architecture

```text
opengame-expo/
  App.tsx                 list <-> player state; BackHandler
  src/sim/clock.ts        pure fixed-step clock (1/60 s)
  src/templates/          generated.ts (data only) + types.ts + validate.ts
  src/screens/            TemplateList.tsx, TemplatePlayer.tsx
  src/render/             Skia drawing for the chosen template, pure (state) -> drawing
  scripts/extract-template.ts, scripts/verify.sh
  tests/                  clock, validation, guard, render-data tests
  licence-allowlist.json, LICENSE, NOTICE
```

Dependencies are limited to the Expo SDK 58 set above plus `jest-expo`, `@testing-library/react-native` and `eslint-config-expo` for checks. There is no router, no state library and no WebView.

## 7. UI references (captured 2026-12-01)

| Screen | Reference | What we take |
|---|---|---|
| List | [Apple Games library list (Refero)](https://refero.design/screens/fd42b5e4-0638-4ff6-ad8c-4b41c75be21e) | Single-column rows: icon, title, one-line description, trailing action. |
| List | [ElevenReader library (Refero)](https://refero.design/screens/f0d98440-46f9-4af6-9be9-a4858bb010c1) | Thumbnail left, text stack right, status indicator per row. |
| List | [CapCut templates (Mobbin)](https://mobbin.com/screens/371fc1e9-65c0-4eb5-b6f0-7139edeca63e) | Poster-first template cards with duration overlay. |
| List | [Facebook drafts (Mobbin)](https://mobbin.com/screens/c1a26780-ff96-4132-a010-b034539c4a1e) | Duration badge on the poster; explanatory header line (used for the empty state). |
| Card | [Condition Grid (21st.dev)](https://21st.dev/@uilayout.contact/components/conditiongrid) | Overlaid title badge on a poster (visual reference only; web component, not used as code). |

Feel and layout choices (rows versus cards, control placement) are settled by prototype screenshots at milestone 2, not in prose.

## 8. Milestones and proof

| Milestone | Done when | Proof |
|---|---|---|
| M1 | This spec, the grill log and the fresh-eyes findings are in a draft PR. | PR link and head SHA. |
| M2 | The app boots, and typecheck, lint and tests pass. | `verify.sh` output with SHA; boot screenshot or logcat (D3). Needs D2 and D3. |
| M3 | One cleared template renders. | Player screenshots on a device or emulator plus stored reference frames with SHA. Needs D1. |

Stop and report immediately on: an EAS Free limit, an Expo SDK mismatch (Expo Go no longer on SDK 58), or a template licence problem. **The template licence problem is already active (grill G2), so work stops after M1 and the ledger PR until D1–D3 are answered.**

## 9. Open questions

None that evidence can answer. Owner decisions D1–D4 are listed in the [grill log](phase-1-grill.md#decisions-required-from-the-owner).
