import { describe, expect, it, jest } from '@jest/globals';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import type { FrameState } from '../render/frameState';
import { pressX, TemplatePlayer, type FrameSource } from '../screens/TemplatePlayer';
import type { RevealTemplate } from '../templates/types';
import { voiceReveal } from '../templates/voice-reveal';
import { themes } from '../theme/tokens';

jest.mock('../render/RevealCanvas', () => {
  const React = jest.requireActual<typeof import('react')>('react');
  const { Text: MockText } = jest.requireActual<typeof import('react-native')>('react-native');
  return {
    RevealCanvas: ({ state }: { state: FrameState }) =>
      React.createElement(MockText, { testID: 'canvas-state' }, `${state.tick}|${state.subtitle}|${state.ended}`),
  };
});

function manualFrames() {
  let listener: ((seconds: number) => void) | null = null;
  const source: FrameSource = onFrame => {
    listener = onFrame;
    return () => { listener = null; };
  };
  return { source, running: () => listener !== null, step: (seconds: number) => act(() => listener?.(seconds)) };
}

async function mount(template: RevealTemplate = voiceReveal, initialTick = 0) {
  const frames = manualFrames();
  const onBack = jest.fn();
  await render(<TemplatePlayer template={template} theme={themes.light} onBack={onBack} frames={frames.source} initialTick={initialTick} />);
  const stage = screen.queryByTestId('stage');
  if (stage) await fireEvent(stage, 'layout', { nativeEvent: { layout: { width: 320, height: 180 } } });
  return { frames, onBack };
}
const tick = () => screen.getByTestId('time').props.children as string;

describe('TemplatePlayer', () => {
  it('plays: frames advance the fixed-step clock and the canvas gets the frame state', async () => {
    const { frames } = await mount();
    expect(frames.running()).toBe(true);
    expect(screen.getByTestId('canvas-state').props.children).toBe('0|Ready, player.|false');
    await frames.step(0.1);
    await frames.step(0.1);
    expect(tick()).toBe('0.2 s / 11.6 s · tick 12');
  });

  it('pauses: no subscription and no progress while paused', async () => {
    const { frames } = await mount();
    await frames.step(0.1);
    await fireEvent.press(screen.getByTestId('play-toggle'));
    expect(frames.running()).toBe(false);
    await frames.step(0.1);
    expect(tick()).toBe('0.1 s / 11.6 s · tick 6');
    expect(screen.getByText('Play')).toBeTruthy();
  });

  it('scrubs to the pressed position and pauses', async () => {
    const { frames } = await mount();
    const scrub = screen.getByTestId('scrub');
    await fireEvent(scrub, 'layout', { nativeEvent: { layout: { width: 300, height: 28 } } });
    await fireEvent.press(scrub, { nativeEvent: { locationX: 150 } });
    expect(tick()).toBe('5.8 s / 11.6 s · tick 348');
    expect(frames.running()).toBe(false);
  });

  it('ignores a scrub press without a finite position instead of producing NaN', async () => {
    await mount();
    const scrub = screen.getByTestId('scrub');
    await fireEvent(scrub, 'layout', { nativeEvent: { layout: { width: 300, height: 28 } } });
    await fireEvent.press(scrub, { nativeEvent: { locationX: 150 } });
    await fireEvent.press(scrub, { nativeEvent: { locationX: Number.NaN } });
    expect(tick()).toBe('5.8 s / 11.6 s · tick 348');
  });

  it('reads the press position from locationX (native) or offsetX (web)', () => {
    expect(pressX({ locationX: 12, offsetX: 99 })).toBe(12);
    expect(pressX({ offsetX: 75 })).toBe(75);
    expect(pressX({ locationX: Number.NaN, offsetX: 75 })).toBe(75);
    expect(pressX({})).toBeNull();
    expect(pressX({ locationX: Number.NaN })).toBeNull();
    expect(pressX({ locationX: '12' })).toBeNull();
  });

  it('holds the last frame at the end and replays from zero', async () => {
    const { frames } = await mount(voiceReveal, 690);
    for (let i = 0; i < 5; i += 1) await frames.step(0.1);
    expect(tick()).toBe('11.6 s / 11.6 s · tick 696');
    expect(frames.running()).toBe(false);
    await fireEvent.press(screen.getByTestId('replay'));
    expect(tick()).toBe('0.0 s / 11.6 s · tick 0');
    expect(frames.running()).toBe(true);
  });

  it('returns to the list from the back button', async () => {
    const { onBack } = await mount();
    await fireEvent.press(screen.getByTestId('back'));
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it('shows an error state for invalid template data instead of crashing', async () => {
    const broken: RevealTemplate = { ...voiceReveal, windows: { ...voiceReveal.windows, cardIn: [250, 210] } };
    const { frames } = await mount(broken);
    expect(screen.getByTestId('player-error')).toBeTruthy();
    expect(screen.getByText('windows.cardIn must satisfy 0 <= start < end <= 348')).toBeTruthy();
    expect(frames.running()).toBe(false);
  });
});
