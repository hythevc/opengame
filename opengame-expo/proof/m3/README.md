# Milestone 3 proof: one editable template renders

Code SHA: `ce6c1d2f787aa80b8e3fefdddf1d25c7d6ae42c5`. Template: `motion-dac924da-010f-4445-baf3-a39cb033e48f` ("Orb Reveal"). Under decision D1(A) it reuses only the repository's own timing; words and art are original.

## 1. Headless Skia golden frames (this folder)

`src/__render__/golden.test.tsx` draws the app's own `RevealScene` element tree with Skia (CanvasKit in Node: no browser, no DOM, no WebView) at 1280×720. The app's `RevealCanvas` draws that same tree.

```bash
npm run test:render
```

The test does three things:
- **Pixel checks** against values derived from `frameState` and the design tokens. For example, at tick 440 the ground band equals `border` blended into `inset` by the scene opacity, ±2 per channel. At tick 696 the card is `raised` and its dot is `brand`.
- **Golden comparison** for every frame: at most 0.1% of pixels may differ by more than 2 per channel.
- **Fails on any render error** or a blank frame, so a broken scene can never become a golden.

`npm run goldens` rewrites the goldens.

| File | Tick | Shows |
|---|---|---|
| `light-tick-000.png` | 0 | Orb at 0.94 scale over the level tiles |
| `light-tick-036.png`, `-150`, `-300` | 36, 150, 300 | Orb at full scale; between these ticks only the subtitle text (not part of the Skia layer) changes, so the frames are identical |
| `light-tick-440.png`, `dark-tick-440.png` | 440 | Cross-fade: scene and orb fading out, card fading in |
| `light-tick-696.png` | 696 | End: title card with brand dot |
| `filmstrip-light.png` | — | The six light frames at half size, in order |

## 2. Full app with text (`app/`)

```bash
npm run verify:web -- proof/m3/app
```

This is the verification-only web export (decision D3), driven by `scripts/driver.ts` in headless Chromium with Pixel 7 emulation:
- the console logged `BOOT_OK ce6c1d2f787aa80b8e3fefdddf1d25c7d6ae42c5` and no errors;
- live playback ran from 95% to tick 696 and held there.

## Not verified

- A phone or Android emulator render. This container has no `/dev/kvm`; the fork has never run Actions; Expo cloud simulators are paid-only.
- Pixel parity between CanvasKit (CPU, here) and on-device Skia (GPU). The goldens pin the drawing commands' output, not a device's rasteriser.
