# Phase 1 proof: real Skia poster on the template list

Code SHA: `95cef0d7c238b90c9a38d56a51a5adda00fd43fb`. Template: `motion-dac924da-010f-4445-baf3-a39cb033e48f` ("Orb Reveal"); words and art are original (decision D1(A)).

The list row's poster is a real frame of the template, drawn with Skia at the template's own cover frame (`posterFrame: 348`, the settled title card it ends on), at 112 pt wide. References are in spec section 7.

## 1. Headless Skia poster goldens (this folder)

`src/__render__/poster.test.tsx` draws the poster's Skia layer (`ScaledScene`, the same subtree the list row and the player draw) headlessly, at 3x device size (336×189).

```bash
npm run test:render
```

- **Pixel checks** against the tokens: the background is `inset` (the scene has faded out), the card is `raised` and its dot is `brand`, in light and dark.
- **Golden comparison:** at most 0.1% of pixels may differ by more than 2 per channel.
- **Fails on any render error** or a blank frame.
- Mutation check run while building: with `posterFrame` set to 0, 5 of the 6 poster tests fail.

| File | Shows |
|---|---|
| `poster-light.png`, `poster-dark.png` | Skia layer of the poster: title card and brand dot. The card's "OpenGame" text is a React Native overlay, so it appears in the app screenshots below, not here. |

## 2. App screenshots (`app/`)

Made with the single driver through the web export used as a verification harness only (decision D3):

```bash
npm run verify:web -- proof/p1-poster/app
```

Headless Chromium, Pixel 7 viewport (412×839, touch, 1x pixel ratio), light and dark. The driver waits for the poster (`poster-voice-reveal`) before shooting the list. `app/driver-log.json` records `BOOT_OK 95cef0d…` and no console errors.

| File | Shows |
|---|---|
| `app/light-01-list.png`, `app/dark-01-list.png` | List row with the real poster frame (card, brand dot, "OpenGame") and the 11.6 s badge |
| `app/light-02-player-tick-*.png`, `app/light-03-player-end-tick-696.png`, `app/dark-02-player-tick-440.png` | Player, unchanged in this step (regression check) |

Device or emulator screenshots remain unverified: there is no KVM here and no free cloud device route.
