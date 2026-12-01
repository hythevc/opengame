// Fixed-step simulation clock (Phase 0 mechanics: 1/60 s steps, pure TypeScript).
// No React, Skia or Expo imports: frame state is a pure function of the tick.

export const TICKS_PER_SECOND = 60;
export const MAX_TICKS_PER_FRAME = 15; // 0.25 s

export type Clock = { readonly tick: number; readonly carry: number };

export const startClock = (tick = 0): Clock => ({ tick, carry: 0 });

export const secondsToTicks = (seconds: number): number => Math.round(seconds * TICKS_PER_SECOND);

export const ticksToSeconds = (ticks: number): number => ticks / TICKS_PER_SECOND;

// Advances by whole steps for the elapsed frame time. Leftover time carries to the next frame.
// At most MAX_TICKS_PER_FRAME steps run per frame; any backlog beyond that is dropped.
export function advance(clock: Clock, frameSeconds: number): Clock {
  if (!Number.isFinite(frameSeconds) || frameSeconds <= 0) return clock;
  const steps = clock.carry + frameSeconds * TICKS_PER_SECOND;
  const whole = Math.floor(steps + 1e-9);
  if (whole >= MAX_TICKS_PER_FRAME) return { tick: clock.tick + MAX_TICKS_PER_FRAME, carry: 0 };
  return { tick: clock.tick + whole, carry: Math.max(0, steps - whole) };
}
