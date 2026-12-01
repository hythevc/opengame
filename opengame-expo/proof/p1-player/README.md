# Phase 1 proof: reference-locked player screen

Code SHA: `36678f1eb16afa5b03f558d9461bcccf1eb818d2` (the `BOOT_OK` line in `driver-log.json`). Template: `motion-dac924da-010f-4445-baf3-a39cb033e48f` ("Orb Reveal"); words and art are original (decision D1(A)).

Made with the single driver, through the web export used as a verification harness only (decision D3):

```bash
npm run verify:web -- proof/p1-player
```

The driver serves `dist/web` and opens it in headless Chromium with a Pixel 7 viewport (412×839, touch, 1× pixel ratio) in light and dark themes. It taps the seek bar at each target tick, fails unless the player shows that tick within 2, and reaches the end by real playback. `driver-log.json` records the boot line, console errors (none) and the time shown in each screenshot.

| File | Shows |
|---|---|
| `light-01-list.png`, `dark-01-list.png` | Template list (unchanged in this step) |
| `light-02-player-tick-000.png` … `-440.png` | Player at ticks 0, 150, 300 and 440: stage, seek bar with handle, elapsed and total time, play button, label, title and description |
| `light-03-player-end-tick-696.png` | End held by real playback; the button shows the replay glyph |
| `dark-02-player-tick-440.png` | Dark theme at tick 440 |

The layout follows the references in spec section 7 (primary: the MasterClass trailer player on Refero). Device or emulator screenshots remain unverified: there is no KVM here and no free cloud device route.
