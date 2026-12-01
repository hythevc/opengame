# Phase 1 recording: Orb Reveal playing in the player

![Orb Reveal playing in the player, from tick 0 to the end card](orb-reveal-player.gif)

**This is a web-harness recording, not a device recording.** It shows the app's web export, used as a verification harness only (decision D3), running in headless Chromium. Nothing here was recorded on a phone or an emulator; that proof is still open.

Code SHA: `e213b80da7068bec2247cb7d2dbcc5dff81f261c`. This is the `BOOT_OK` line in `recording-log.json`, the commit the web export was built from. Its app source is identical to `775bfa0f4f1356ccef24b8df4b9df48b43a83909`: between the two commits only `scripts/driver.ts` (the new `record` mode) and its test changed.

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
- The run is 685 frames, ticks 0 to 696 (checked never to go backwards), and 11,628 ms of page time. One more display frame is captured at the end so the canvas draws the final state.
- The system ffmpeg 6.1.1 encodes the frames on that page-time timeline and holds the end card for 1.5 s. `recording-log.json` lists every frame's tick.

| File | Format | Size |
|---|---|---|
| `orb-reveal-player.mp4` | H.264, 30 fps, 412×838 (the last empty pixel row is cropped, because H.264 needs an even height), 13.2 s | 96,018 bytes |
| `orb-reveal-player.gif` | GIF, 12 fps, 412×839, 128-colour palette, loops, 13.2 s | 158,876 bytes |
| `recording-log.json` | Boot line, frame count, page time, file sizes and the tick of every frame | text |
