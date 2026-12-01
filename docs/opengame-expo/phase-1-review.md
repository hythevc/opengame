# opengame-expo Phase 1: fresh-eyes review

Date: 2026-12-01. Reviewed revision: `d8e83fdc4316375383b14ee41e72033273a852db` (spec and grill log).

**Reviewer:** a general-purpose subagent started with no prior context. It was given the two documents and the brief's constraints, not the author's conclusions, and it worked read-only with telemetry off. The EGM `egm-review` plugin is not available in this environment ("not loaded").

**Verification:** each finding below was re-checked by the author with the command shown before the documents were changed. All 15 findings were confirmed and none was rejected.

| # | Severity | Finding | Author's verification | Resolution |
|---|---|---|---|---|
| 1 | Blocker | `dac924da` `tracks.json` is OCR measured from the third-party video and carries its copy ("Think out loud with Claude", "Morning, Devi."); `demos/data.js` declares `"brand":"Anthropic"`. Grill G3 and D1(A) called this layer authored. | `tracks.json` fields `source: video`, `status: measured/fitted`; `grep -o` found 2× and 4× the copy strings; `grep '"brand"' demos/data.js` returns `Anthropic`. | Grill G3, G4 and D1 rewritten; spec R3 now ports only `motion.js` timing, and measured data is a non-goal. |
| 2 | Major | `motion.js` draws no mask; duration, fps and canvas disagree across sources. | `cat assets/motion.js` (orb fade and scale, subtitle steps, card fade; `FPS=30,D=11.6`); `index.html` has `data-fps="30" data-duration="11.6"`; manifest has 24 fps and 11.458333 s. | Grill G5 and G6 added; one timing source named (`motion.js`). |
| 3 | Major | Guard name patterns miss `original-soundtrack.m4a`, the fourth PNG and fonts; the checked-out audio is an LFS pointer. | `find … -name '*.m4a'` gives 3× `original-soundtrack`; four PNGs in `a28f0e5d`; `template.json` `entry.files` holds the real audio sha256. | R7 blocks by content (all catalog asset bytes plus `entry.files[].sha256`) and by the extended name list; Tidebreaker hashes pinned in G20. |
| 4 | Major | Goal 5 promised a brand-name check that R7 lacked. | Spec text at `d8e83fd`. | Brand denylist added to R7. |
| 5 | Major | `expo` depends on `@expo/dom-webview`; `'use dom'` was unguarded; the SDK template ships a `web` config. | `npm view expo@58.1.0 dependencies` lists `@expo/dom-webview ~58.0.2`; template `app.json` contains `"web"`. | Grill G23; R7 checks direct dependencies, imports and `'use dom'`, and bans web config. |
| 6 | Major | The dependency list missed peers. | `npm view jest-expo@58.0.16 peerDependencies` (`jest`, `@react-native/jest-preset`); `@testing-library/react-native@14.1.0` needs `test-renderer`. | Exact table in spec §6 for D2. |
| 7 | Major | M3's proof relied on P1 stored frames. | Spec §8 at `d8e83fd`. | M3 proof is now device or emulator screenshots plus `frame-state` tests; headless frames stay P1. |
| 8 | Major | R5, R6 and R9 were not testable; edge cases lacked rows. | Spec §5 at `d8e83fd`. | Named tests for R2–R13; R11 and R12 added; R9 shows `EXPO_PUBLIC_GIT_SHA` and logs `BOOT_OK <sha>`. |
| 9 | Major | Enabling fork Actions runs Windows and macOS jobs and push workflows; the squash-only check fails; there is no phone route from the container. | `grep runs-on ci.yml` (`windows-2025`, `macos-15`); `gh api repos/hythevc/opengame` gives `allow_merge_commit:true`, `allow_rebase_merge:true`. | Grill G13; D3(a) now depends on D4 (dedicated repository); D3(b) is owner-run Metro. |
| 10 | Major | `ci-scope` marks these docs as `full:true`; `storage:check` has a 1 MiB limit; root scanners cover all files. | `classifyChanges(['docs/opengame-expo/phase-1-spec.md'])` returns `full:true`; `maxGitFileBytes = 1024 * 1024`. | Grill G15 corrected; further reason for D4. |
| 11 | Major | Option (B) contradicts the brief; the ledger PR was undefined. | Brief text. | D1(B) marked as a brief change; ledger PR defined in spec §8 (the brief's correction-to-check rule). |
| 12 | Minor | SDK 59 canary on 2026-11-27; G8 stated an inference as fact. | `npm view expo time` gives 57.0.0 on 2026-06-30 and 58.0.0 on 2026-09-29; dist-tags. | G8 adds a dated re-check before M2. |
| 13 | Minor | Origin commit `1c9ecaae` is unverifiable. | `git cat-file -t 1c9ecaae` fails (shallow clone). | Grill A6; R10 records it as relayed. |
| 14 | Minor | AGENTS.md gaps: architecture review, design tokens, D-range typo, `.js` scope, template icons. | AGENTS.md; spec at `d8e83fd`. | Spec §9, R13, status line, R1 scope and G19 updated. |
| 15 | Minor | Expo MCP cloud tools were not assessed. | `docs.expo.dev/mcp.md`: `sandbox_create` "starts a billable environment". | Grill G11: no billable Expo tool may be invoked; the connected account's plan is unknown. |
