# Phase 1 recording: Orb Reveal playing in the player

![Orb Reveal playing in the player, from tick 0 to the end card](orb-reveal-player.gif)

**This is a web-harness recording, not a device recording.** It shows the app's web export, used as a verification harness only (decision D3), running in headless Chromium. Nothing here was recorded on a phone or an emulator; that proof is still open.

Code SHA: `9b86fdd099a4684beb69a1d3b3a221fd42d78707`. This is the `BOOT_OK` line in `recording-log.json`, the commit the web export was built from: the player after the final review round (a playhead line marks the position on the seek bar, which can be tapped or dragged, and a cue on the stage says it can be tapped). Earlier versions of this recording, made at `e213b80`, `09721e9` and `3358901`, are kept in git history.

Template: `motion-dac924da-010f-4445-baf3-a39cb033e48f` ("Orb Reveal"). Words and art are original (decision D1(A)).

## Command

From `opengame-expo/`:

```bash
npm run verify:web && node --experimental-strip-types scripts/driver.ts record proof/p1-recording
```

`npm run verify:web` exports the web build to `dist/web` (and writes its usual screenshots to the git-ignored `proof/tmp/verify-web`). `driver.ts record` then serves that export and records the player. It uses only the Playwright, Chromium and ffmpeg already installed in the environment, and fails rather than installing anything.

## How it was recorded

- Headless Chromium with a Pixel 7 viewport (412×839, touch, 1x pixel ratio), light theme.
- The driver opens the list, opens Orb Reveal, pauses the auto-play, scrubs to tick 0 and presses play.
- Playwright's fake clock then drives the page's timers and animation frames. The driver advances it one 60 Hz display frame at a time and captures a screenshot after each frame, so every frame is the real app at a known tick, whatever a screenshot costs.
- The run is 686 frames, ticks 0 to 696 (checked never to go backwards), and 11,645 ms of page time. One more display frame is captured at the end so the canvas draws the final state.
- The system ffmpeg 6.1.1 encodes the frames on that page-time timeline and holds the end card for 1.5 s. `recording-log.json` lists every frame's tick.

| File | Format | Size |
|---|---|---|
| `orb-reveal-player.mp4` | H.264, 30 fps, 412×838 (the last empty pixel row is cropped, because H.264 needs an even height), 13.2 s | 96,072 bytes |
| `orb-reveal-player.gif` | GIF, 12 fps, 412×839, 128-colour palette, loops, 13.2 s | 155,538 bytes |
| `recording-log.json` | Boot line, frame count, page time, file sizes and the tick of every frame | text |
