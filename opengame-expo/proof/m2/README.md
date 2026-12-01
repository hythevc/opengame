# Milestone 2 proof

Code SHA: `238fce9f9ee48b5c49f5f4c1ce5c759cb9cfeeb5`. The screenshots' list footer shows `Build 238fce9`, and the browser console logged `BOOT_OK 238fce9f9ee48b5c49f5f4c1ce5c759cb9cfeeb5`. The commit that adds this folder changes nothing outside it.

Regenerate from `opengame-expo/`:

```bash
npm run verify
```

```bash
npm run proof:m2
```

- `npm run verify` runs, in order: `tsc --noEmit`, ESLint, Jest (41 tests), the `node:test` checks (29), the licence guard, the dependency licence check, the Android export and the native-bundle check.
- `npm run proof:m2` runs `npm run verify:web` with `proof/m2` as the output folder. It makes the verification-only web export (decision D3), then runs `scripts/driver.ts` in headless Chromium. Plain `npm run verify:web` writes to the git-ignored `proof/tmp/verify-web` instead.

| File | Shows |
|---|---|
| `light-01-list.png`, `dark-01-list.png` | Template list with the build SHA footer |
| `light-02-player-tick-000.png` | Start: orb at 0.94 scale, first line |
| `light-02-player-tick-150.png` | Second line ("Ready, player. One tap") |
| `light-02-player-tick-300.png` | Third line |
| `light-02-player-tick-440.png`, `dark-02-player-tick-440.png` | Cross-fade: scene and orb out, card in |
| `light-03-player-end-tick-696.png` | Reached by live playback from 95%; last frame held, Replay shown |
| `driver-log.json` | `BOOT_OK` lines, console errors (none), live-playback notes, tick shown per screenshot |

Limits: this is a browser rendering of the same React Native and Skia code through CanvasKit, not a phone. Expo Go or Android emulator screenshots follow decision D4.
