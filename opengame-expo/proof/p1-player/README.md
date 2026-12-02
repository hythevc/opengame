# Phase 1 proof: reference-locked player screen

Code SHA: `09721e9e9be4e55024c8af31ed5c3c4b5a3251e6` (the `BOOT_OK` line in `driver-log.json`). This replaces the first version, made at `36678f1`, which is kept in git history; it shows the player after the fresh-context review fixes. Template: `motion-dac924da-010f-4445-baf3-a39cb033e48f` ("Orb Reveal"); words and art are original (decision D1(A)).

Made with the single driver, through the web export used as a verification harness only (decision D3):

```bash
npm run verify:web -- proof/p1-player
```

The driver serves `dist/web` and opens it in headless Chromium with a Pixel 7 viewport (412×839, touch, 1× pixel ratio) in light and dark themes. It taps the seek bar at each target tick, fails unless the player shows that tick within 2, and reaches the end by real playback. It also hit-tests the page and fails unless the back control is at least 44 x 44 pt, every pixel row of the 44 pt seek bar lands on the bar, and the tick readout's centre stays put across the shots. `driver-log.json` records the boot line, console errors (none), the time shown in each screenshot, the touch measurements (back control 99 x 44; seek bar 380 x 44 with 43 of 43 rows on the bar, in both themes) and the readout centres (205.99 in all six).

| File | Shows |
|---|---|
| `light-01-list.png`, `dark-01-list.png` | Template list with the real poster frame |
| `light-02-player-tick-000.png` … `-440.png` | Player at ticks 0, 150, 300 and 440: stage, tap-to-seek bar (accent fill over a muted track, no handle), elapsed time, tick and total, play button, label, title and description |
| `light-03-player-end-tick-696.png` | End held by real playback; the button shows the replay glyph |
| `dark-02-player-tick-440.png` | Dark theme at tick 440 |

The layout follows the references in spec section 7 (primary: the MasterClass trailer player on Refero). Device or emulator screenshots remain unverified: there is no KVM here and no free cloud device route.
