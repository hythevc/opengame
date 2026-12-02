# Phase 1 proof: reference-locked player screen

Code SHA: `9b86fdd099a4684beb69a1d3b3a221fd42d78707` (the `BOOT_OK` line in `driver-log.json`). Earlier versions, made at `36678f1`, `09721e9` and `3358901`, are kept in git history. This one shows the player after the final review round:

- a playhead line marks the position on the seek bar;
- the bar can be tapped or dragged;
- a "Tap to play", "Tap to pause" or "Tap to replay" cue sits on the stage.

Made with the single driver, through the web export used as a verification harness only (decision D3):

```bash
npm run verify:web -- proof/p1-player
```

The driver serves `dist/web` and opens it in headless Chromium with a Pixel 7 viewport (412×839, touch, 1× pixel ratio) in light and dark themes. It fails unless:

- after a tap on the seek bar at each target tick, the player shows that tick within 2;
- after a drag on the bar from 20% to 60% while paused, the player lands within 2 of tick 418 and stays paused;
- real playback reaches the end and holds it, in both themes;
- in a hit-test of the page, the back control and the play button are at least 44 × 44 pt;
- every pixel row of the 44 pt seek bar lands on the bar at 10%, 50% and 90% of its width;
- the tick readout's centre stays put across the shots.

`driver-log.json` records:

- the boot line and console errors (none);
- the time shown in each screenshot;
- the drag: "7.0 s · tick 418", still paused;
- the touch measurements, the same in both themes: back control 99 × 44, play button 56 × 56, seek bar 380 × 44 with 129 of 129 probes on the bar;
- the readout centres: 205.99 in all eight player shots.

The tapped shots land on ticks 148 and 299 rather than the 150 and 300 the driver aims for. Each is the tick nearest the tapped pixel, within the driver's tolerance of 2.

| File | Shows |
|---|---|
| `light-01-list.png`, `dark-01-list.png` | Template list with the real poster frame |
| `light-02-player-tick-000.png` … `-440.png` | Player at ticks 0, 148, 299 and 440. Shows the stage with its tap cue and the seek bar: accent fill, muted track, and a playhead line in a page-colour gap, with no round handle. Below them: elapsed time, tick and total, the play button, label, title and description. |
| `light-03-player-end-tick-696.png` | End held by real playback; the button and the cue show replay |
| `dark-02-player-tick-000.png`, `dark-02-player-tick-440.png`, `dark-03-player-end-tick-696.png` | Dark theme at tick 0, tick 440 and the end |

## Playhead contrast, measured in these screenshots

The line is 2 px wide: x 15–16 at tick 0, x 255–256 at tick 440 and x 395–396 at the end. "Page" is the pixel just above the bar (row 321); the other columns are measured on the bar (row 328).

| Shot | Line vs page | Line vs its gap | Gap vs played fill | Gap vs unplayed track |
|---|---|---|---|---|
| Light, tick 0 | 16.29:1 | 16.29:1 | no fill yet | 3.32:1 |
| Light, tick 440 | 16.29:1 | 16.29:1 | 6.24:1 | 3.32:1 |
| Light, end (696) | 16.29:1 | 16.29:1 | 6.24:1 | no track left |
| Dark, tick 0 | 16.35:1 | 16.35:1 | no fill yet | 5.47:1 |
| Dark, tick 440 | 16.35:1 | 16.35:1 | 12.70:1 | 5.47:1 |
| Dark, end (696) | 16.35:1 | 16.35:1 | 12.70:1 | no track left |

The layout follows the references in spec section 7 (primary: the MasterClass trailer player on Refero). Device or emulator screenshots remain unverified: there is no KVM here and no free cloud device route.
