# Correction ledger

The spec, grill log and review cited below are in [hythevc/opengame#1](https://github.com/hythevc/opengame/pull/1) (`docs/opengame-expo/`).

Every correction from a reviewer, verifier or the owner is turned into a deterministic check where possible: a lint rule, a type, an import or dependency ban, or a test. A prose rule is used only when the correction needs judgement, and the row says why. One row per correction.

Run the checks (Node built-ins only, no install needed):

```bash
node --experimental-strip-types --test opengame-expo/tests/*.test.ts
```

```bash
node --experimental-strip-types opengame-expo/scripts/licence-guard.ts
```

```bash
node --experimental-strip-types opengame-expo/scripts/check-expo-sdk.ts
```

| Date | Source | What was corrected | Check added, or why prose |
|---|---|---|---|
| 2026-12-01 | Fresh-eyes review of the Phase 1 spec, finding 1 | `dac924da` `tracks.json` is OCR measured from a third-party advertisement and carries its copy, but the plan treated it as authored. | `opengame-expo/scripts/licence-guard.ts` rule `banned-content` (every byte under `library/templates/catalog/*/source/**`) and rule `brand-string`; tests in `opengame-expo/tests/licence-guard.test.ts` ("catalog source bytes…", "brand strings…"). |
| 2026-12-01 | Review finding 2 | `motion.js` draws no mask, and duration and fps disagree across sources. | Prose for now, because the check compares the app's port module with `motion.js`, and that module waits on owner decision D1. Specified as `opengame-expo/tests/port-fidelity.test.ts` (spec R3). |
| 2026-12-01 | Review finding 3 | The guard's name list missed `original-soundtrack.m4a`, the fourth app PNG and catalog fonts, and the checked-out audio is only an LFS pointer. | Rule `banned-asset-name` (extended patterns) and `loadBanned()`, which adds every `template.json` `entry.files[].sha256`; tests "banned names…" and "LFS media are known by their declared hash…". |
| 2026-12-01 | Review finding 4 | Goal 5 promised a brand-name check that did not exist. | Rule `brand-string` over `src/` and `App.tsx`; test "brand strings and advertisement copy fail in app source". |
| 2026-12-01 | Review finding 5 | `expo` depends on `@expo/dom-webview`; `'use dom'` and the SDK template's `web` config were unguarded. | Rules `banned-import` (including `expo/dom` and `'use dom'`), `banned-dependency` (direct dependencies only) and `web-export`; test "WebView and web targets fail…". |
| 2026-12-01 | Review finding 6 | The planned dependency list missed required peers. | Rule `unapproved-dependency`, an allowlist that mirrors spec §6; test "dependencies outside spec section 6 fail". |
| 2026-12-01 | Review finding 7 | Milestone 3's proof relied on an unverified P1 artefact. | Prose, because which artefact counts as proof is a planning judgement; fixed in spec §8. |
| 2026-12-01 | Review finding 8 | Several P0 requirements had no testable acceptance criterion. | Prose, because naming the right test per requirement is a judgement; every P0 row in spec §5 now names a test file. |
| 2026-12-01 | Review finding 9 | Enabling Actions on the fork would run Windows and macOS jobs and push workflows, and the squash-only check fails on the fork's merge settings. | Prose, because the remedy is the owner's choice of repository (decision D4). |
| 2026-12-01 | Review finding 10 | Root `ci-scope` marks any `opengame-expo` change as `full`, and root storage and secret scans cover the directory. | Prose, because changing root CI needs separate authorization. |
| 2026-12-01 | Review finding 11 | Option D1(B) contradicts the brief, and the ledger PR was undefined. | Prose, because these are scope statements; fixed in the grill log D1 and spec §8. |
| 2026-12-01 | Review finding 12 | An SDK 59 canary exists, so the SDK-mismatch stop condition can trigger without notice. | `opengame-expo/scripts/check-expo-sdk.ts` fails when npm `latest` differs from the pinned SDK 58; tests in `opengame-expo/tests/check-expo-sdk.test.ts`. |
| 2026-12-01 | Review finding 13 | The origin commit `1c9ecaae` cannot be verified in this shallow clone. | Prose, because the evidence lives outside this repository; recorded as relayed (grill A6). |
| 2026-12-01 | Review finding 14a | No rule tied app styling to `packages/design-system`. | Rule `colour-literal` (literal colours banned in `src/` outside the generated `src/theme/tokens.ts`); test "literal colours fail…". |
| 2026-12-01 | Review finding 14b | The TypeScript-only rule covered only `src/`. | Rule `typescript-only` over the whole app directory except `node_modules` and `dist`; test "JavaScript files fail anywhere…". |
| 2026-12-01 | Review finding 14c | The Expo blank template's icons are not original art. | Rule `banned-asset-name` (Expo template icon names); test "banned names…". |
| 2026-12-01 | Review finding 14d | The architecture-review decision was missing. | Prose, because AGENTS.md requires a judgement on whether `docs/product/architecture.md` still holds; recorded in spec §9. |
| 2026-12-01 | Review finding 15 | Expo cloud tools were not assessed for cost. | Prose, because an agent's tool choice has no code path to check: no billable Expo tool (`simulator_start`, `sandbox_create`) may be invoked (grill G11). |
| 2026-12-01 | Verifier (own test run) | The guard flagged its own test file, whose fixtures contained a literal WebView import. | Test "the opengame-expo directory itself is clean" scans the tests too; fixtures assemble banned names at runtime. |
| 2026-12-01 | Verifier (Jest run, M2) | Spec R4 required both "a 0.1 s frame advances 6 ticks" and "at most 5 ticks per frame", which contradict each other. | Cap raised to 15 ticks (0.25 s) in `opengame-expo/src/sim/clock.ts` and spec R4; `opengame-expo/src/__tests__/clock.test.ts` asserts both behaviours, so a contradictory cap fails. |
| 2026-12-01 | Dispatcher decision D3 | M2 is to be proved with a web export, which the guard banned outright. | Rule change in `opengame-expo/scripts/licence-guard.ts`: `react-dom`, `react-native-web` and `@expo/metro-runtime` may appear only in `devDependencies`, never as imports from app source, and only `verify:web` scripts may target web; WebView packages stay banned. Test "web packages are allowed only as devDependencies…". |
| 2026-12-01 | Verifier (driver run, M2) | On web, scrubbing produced a `NaN` tick, because press events there carry `offsetX`, not `locationX`. | `pressX()` in `opengame-expo/src/screens/TemplatePlayer.tsx` returns `null` for a non-finite position; tests "ignores a scrub press without a finite position…" and "reads the press position from locationX (native) or offsetX (web)" in `opengame-expo/src/__tests__/player.test.tsx`. |
| 2026-12-01 | Dispatcher decision D3 (lever) | The verification web harness must not leak into the native app. | `opengame-expo/scripts/check-android-bundle.ts` fails if the Android bundle's source map contains `react-native-web`, `react-dom`, `@expo/metro-runtime`, `canvaskit-wasm` or a WebView package; it runs on every `npm run export:android`; tests in `opengame-expo/tests/check-android-bundle.test.ts`. |
| 2026-12-01 | Verifier (PR text cross-check, M2) | Spec §6 listed 17 dependencies while `package.json` had 18 (`@types/node` missing). | `opengame-expo/tests/spec-dependencies.test.ts` fails unless spec §6, `package.json` and the guard's `ALLOWED_DEPENDENCIES` name the same packages at the same pinned versions. |
| 2026-12-01 | Verifier (M3 golden-frame run) | The headless Skia entry does not export `vec`. The scene threw during render, `drawOffscreen` still returned blank frames, and update mode wrote them as goldens; only the semantic pixel checks failed. | `RevealScene` passes a plain `{x, y}` point. `opengame-expo/src/__render__/golden.test.tsx` fails if rendering logs any `console.error` and refuses to compare or write a frame with fewer than 3 distinct colours. A mutation run (reintroducing `vec`) fails with "rendering logged 7 error(s)" and leaves the goldens untouched. |
| 2026-12-01 | Verifier (guard run, M3) | The guard's colour-literal rule flagged a helper call `rgb(theme.border)` as a CSS colour. | Rule tightened in `opengame-expo/scripts/licence-guard.ts` to colour functions with numeric arguments; test "literal colours fail…" now includes a helper call that must pass and `rgba(0, 0, 0, 0.5)`, which must still fail. |
| 2026-12-01 | Independent verifier on PR #3 (dispatcher relay), finding 1 | The brand denylist lacked ChatGPT, Gmail and Cursor (the products whose icons ship in catalog template `a28f0e5d`), and it scanned only `src/`, `App.tsx` and `index.ts`. | `scanBrands()` in `opengame-expo/scripts/licence-guard.ts` scans every text file under `opengame-expo/`, `docs/opengame-expo/` and this ledger, case-insensitively. Exemptions come only from `opengame-expo/brand-allowlist.json`, and `validateBrandAllowlist()` rejects missing, unneeded, duplicate, reason-less or mis-kinded entries. Red-then-green tests in `opengame-expo/tests/licence-guard.test.ts`. |
| 2026-12-01 | Independent verifier on PR #3 (dispatcher relay), finding 2 | `opengame-expo/package.json` declared no Node engine, although only Node 22.23.5 was verified (root CI pins 26.11.1). | `engines.node` is `>=22.23.5 <23`. `opengame-expo/scripts/check-node-engine.ts` (first step of `npm run verify`) fails when the running Node is outside that range or the range leaves the Node range Expo supports; tests in `opengame-expo/tests/check-node-engine.test.ts`. |

The `opengame-expo/` directory is new, so there were no earlier occurrences of these patterns to clean up.
