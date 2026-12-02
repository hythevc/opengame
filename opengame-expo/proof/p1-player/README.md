# Phase 1 proof: reference-locked player screen

Code SHA: `335890173d24e66b7210e257589840f5a03382a4` (the `BOOT_OK` line in `driver-log.json`). Earlier versions, made at `36678f1` and `09721e9`, are kept in git history. This one shows the player after the second fresh-context re-review: a notch marks the position on the seek bar, and tapping the stage plays or pauses.

Made with the single driver, through the web export used as a verification harness only (decision D3):

```bash
npm run verify:web -- proof/p1-player
```

The driver serves `dist/web` and opens it in headless Chromium with a Pixel 7 viewport (412×839, touch, 1× pixel ratio) in light and dark themes. It taps the seek bar at each target tick, fails unless the player shows that tick within 2, and reaches the end by real playback. It also hit-tests the page and fails unless the back control is at least 44 x 44 pt, every pixel row of the 44 pt seek bar lands on the bar, and the tick readout's centre stays put across the shots. `driver-log.json` records the boot line, console errors (none), the time shown in each screenshot, the touch measurements (back control 99 x 44; seek bar 380 x 44 with 43 of 43 rows on the bar, in both themes) and the readout centres (205.99 in all six).

| File | Shows |
|---|---|
| `light-01-list.png`, `dark-01-list.png` | Template list with the real poster frame |
| `light-02-player-tick-000.png` … `-440.png` | Player at ticks 0, 150, 300 and 440: stage, tap-to-seek bar (accent fill, a 3 pt notch in the page colour at the position, muted track; no round handle), elapsed time, tick and total, play button, label, title and description. Notch measured in `light-02-player-tick-440.png` at x 255–257 (tick 440 predicts 256.2): 6.24:1 against the fill and 3.32:1 against the track; in `dark-02-player-tick-440.png`, 12.70:1 and 5.47:1 |
| `light-03-player-end-tick-696.png` | End held by real playback; the button shows the replay glyph |
| `dark-02-player-tick-440.png` | Dark theme at tick 440 |

The layout follows the references in spec section 7 (primary: the MasterClass trailer player on Refero). Device or emulator screenshots remain unverified: there is no KVM here and no free cloud device route.
