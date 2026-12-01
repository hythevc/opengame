import { describe, expect, it } from '@jest/globals';
import { frameState, lastTick } from '../render/frameState';
import { voiceReveal } from '../templates/voice-reveal';

const at = (tick: number) => frameState(voiceReveal, tick);

describe('frame state is a pure function of the tick', () => {
  it('starts with the orb small and the first line', () => {
    expect(at(0)).toMatchObject({ orbScale: 0.94, orbOpacity: 1, sceneOpacity: 1, cardOpacity: 0, cardOffset: 20, subtitle: 'Ready, player.' });
  });

  it('finishes the orb intro at tick 36 (frame 18)', () => {
    expect(at(36).orbScale).toBeCloseTo(1, 10);
  });

  it('switches subtitle lines at frames 65 and 125 (ticks 130 and 250)', () => {
    expect(at(129).subtitle).toBe('Ready, player.');
    expect(at(130).subtitle).toBe('Ready, player. One tap');
    expect(at(250).subtitle).toBe('Ready, player. One tap and the run begins.');
  });

  it('holds the scene before the fade (tick 348, frame 174)', () => {
    expect(at(348)).toMatchObject({ sceneOpacity: 1, orbOpacity: 1, cardOpacity: 0 });
  });

  it('cross-fades scene and card mid-transition (tick 440, frame 220)', () => {
    const state = at(440);
    expect(state.sceneOpacity).toBeCloseTo(1 - (1 - Math.pow(1 - 10 / 36, 3)), 10);
    expect(state.cardOpacity).toBeCloseTo(1 - Math.pow(0.75, 3), 10);
    expect(state.cardOffset).toBeCloseTo(20 * Math.pow(0.75, 3), 10);
  });

  it('ends with the card fully shown and holds the last frame', () => {
    expect(lastTick(voiceReveal)).toBe(696);
    const end = at(696);
    expect(end).toMatchObject({ sceneOpacity: 0, orbOpacity: 0, cardOpacity: 1, cardOffset: 0, cardTitleOpacity: 1, ended: true });
    expect(at(5000)).toEqual(end);
  });

  it('returns identical state for identical ticks', () => {
    expect(at(321)).toEqual(at(321));
  });
});
