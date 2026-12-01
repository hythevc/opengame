import { describe, expect, it, jest } from '@jest/globals';
import { advance, MAX_TICKS_PER_FRAME, secondsToTicks, startClock, ticksToSeconds, type Clock } from '../sim/clock';

const run = (frames: number[]): number[] => {
  let clock: Clock = startClock();
  return frames.map(dt => (clock = advance(clock, dt)).tick);
};

describe('fixed-step clock (1/60 s)', () => {
  it('60 ticks are exactly 1.000 s', () => {
    expect(ticksToSeconds(60)).toBe(1);
    expect(secondsToTicks(1)).toBe(60);
  });

  it('a 0.1 s frame advances 6 ticks', () => {
    expect(advance(startClock(), 0.1).tick).toBe(6);
  });

  it('carries leftover time between frames', () => {
    expect(run([1 / 120, 1 / 120, 1 / 120, 1 / 120])).toEqual([0, 1, 1, 2]);
  });

  it('is deterministic for identical inputs', () => {
    const frames = [0.016, 0.017, 0.033, 0.008, 0.05, 0.016];
    expect(run(frames)).toEqual(run(frames));
  });

  it('caps the ticks run in one frame and drops the backlog', () => {
    const clock = advance(startClock(), 2);
    expect(clock.tick).toBe(MAX_TICKS_PER_FRAME);
    expect(clock.carry).toBe(0);
  });

  it('ignores zero, negative and non-finite frame times', () => {
    const clock = startClock(10);
    for (const dt of [0, -1, Number.NaN, Number.POSITIVE_INFINITY]) expect(advance(clock, dt)).toBe(clock);
  });
});

describe('pure-core boundary', () => {
  const { readFileSync } = jest.requireActual<typeof import('node:fs')>('node:fs');
  const path = jest.requireActual<typeof import('node:path')>('node:path');
  it.each(['sim/clock.ts', 'render/frameState.ts', 'templates/validate.ts'])('%s imports nothing from React, React Native, Skia or Expo', file => {
    const text = readFileSync(path.join(__dirname, '..', file), 'utf8');
    const imports = [...text.matchAll(/from\s+['"]([^'"]+)['"]/g)].map(m => m[1]);
    expect(imports.filter(spec => /^(react|react-native|expo|@shopify|@expo)/.test(spec ?? ''))).toEqual([]);
  });
});
