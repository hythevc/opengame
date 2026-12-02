import { describe, expect, it, jest } from '@jest/globals';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import type { FrameState } from '../render/frameState';
import { PLAYHEAD, pressX, TemplatePlayer, TOUCH, TRACK_OPACITY, type FrameSource } from '../screens/TemplatePlayer';
import { blend, contrastRatio } from '../theme/contrast';
import type { RevealTemplate } from '../templates/types';
import { voiceReveal } from '../templates/voice-reveal';
import { text, themes } from '../theme/tokens';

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
const readout = () => ({
  elapsed: screen.getByTestId('elapsed').props.children as string,
  total: screen.getByTestId('total').props.children as string,
  tick: screen.getByTestId('tick-readout').props.children as string,
});
const tick = () => readout().tick;
// The bar is driven by touch-responder events: press, optional moves, release.
async function layoutBar(width = 300) {
  await fireEvent(screen.getByTestId('scrub'), 'layout', { nativeEvent: { layout: { width, height: 44 } } });
}
async function tapBar(x: number) {
  const bar = screen.getByTestId('scrub');
  await fireEvent(bar, 'responderGrant', { nativeEvent: { locationX: x, pageX: x + 16 } });
  await fireEvent(bar, 'responderRelease', { nativeEvent: { locationX: x, pageX: x + 16 } });
}
async function dragBar(from: number, to: number) {
  const bar = screen.getByTestId('scrub');
  await fireEvent(bar, 'responderGrant', { nativeEvent: { locationX: from, pageX: from + 16 } });
  await fireEvent(bar, 'responderMove', { nativeEvent: { locationX: 3, pageX: (from + to) / 2 + 16 } });
  await fireEvent(bar, 'responderMove', { nativeEvent: { locationX: 3, pageX: to + 16 } });
  await fireEvent(bar, 'responderRelease', { nativeEvent: { locationX: 3, pageX: to + 16 } });
}

describe('TemplatePlayer', () => {
  it('plays: frames advance the fixed-step clock and the canvas gets the frame state', async () => {
    const { frames } = await mount();
    expect(frames.running()).toBe(true);
    expect(screen.getByTestId('canvas-state').props.children).toBe('0|Ready, player.|false');
    await frames.step(0.1);
    await frames.step(0.1);
    expect(readout()).toEqual({ elapsed: '0.2 s', total: '11.6 s', tick: 'tick 12' });
  });

  it('pauses: no subscription and no progress while paused', async () => {
    const { frames } = await mount();
    await frames.step(0.1);
    await fireEvent.press(screen.getByTestId('play-toggle'));
    expect(frames.running()).toBe(false);
    await frames.step(0.1);
    expect(readout()).toEqual({ elapsed: '0.1 s', total: '11.6 s', tick: 'tick 6' });
    expect(screen.getByTestId('play-toggle').props.accessibilityLabel).toBe('Play');
  });

  it('scrubs to the pressed position and keeps playing', async () => {
    const { frames } = await mount();
    await layoutBar();
    await tapBar(150);
    expect(readout()).toEqual({ elapsed: '5.8 s', total: '11.6 s', tick: 'tick 348' });
    expect(frames.running()).toBe(true);
  });

  it('scrubbing while paused stays paused', async () => {
    const { frames } = await mount();
    await fireEvent.press(screen.getByTestId('play-toggle'));
    await layoutBar();
    await tapBar(75);
    expect(tick()).toBe('tick 174');
    expect(frames.running()).toBe(false);
  });

  it('shows the position with the fill only: no handle that looks draggable', async () => {
    await mount(voiceReveal, 348);
    expect(screen.queryByTestId('scrub-thumb')).toBeNull();
    expect(screen.getByTestId('scrub-fill')).toHaveStyle({ width: '50%' });
  });

  it('gives the back control and the seek bar full 44 pt touch targets, with nothing overlapping the bar', async () => {
    await mount();
    expect(TOUCH).toBe(44);
    expect(screen.getByTestId('back')).toHaveStyle({ minHeight: TOUCH, minWidth: TOUCH });
    expect(screen.getByTestId('scrub')).toHaveStyle({ height: TOUCH });
    const marginTop = (screen.getByTestId('times').props.style as { marginTop?: number }).marginTop ?? 0;
    expect(marginTop).toBeGreaterThanOrEqual(0);
  });

  it('marks the position with a playhead line set in a gap of the page colour, not a round handle', async () => {
    await mount(voiceReveal, 348);
    expect(screen.queryByTestId('scrub-thumb')).toBeNull();
    expect(screen.queryByTestId('scrub-notch')).toBeNull();
    expect(screen.getByTestId('playhead')).toHaveStyle({ left: '50%', width: PLAYHEAD.width, height: PLAYHEAD.height, backgroundColor: themes.light.strong });
    expect(screen.getByTestId('playhead-gap')).toHaveStyle({ left: '50%', width: PLAYHEAD.gap, backgroundColor: themes.light.bg });
    // Taller than the 4 pt bar, so it is drawn against the page above and below the bar, also at either end.
    expect(PLAYHEAD.height).toBeGreaterThanOrEqual(12);
  });

  it('the playhead is at least 3:1 against everything next to it, in both themes', () => {
    for (const theme of [themes.light, themes.dark]) {
      const track = blend(theme.muted, theme.bg, TRACK_OPACITY);
      expect(contrastRatio(theme.strong, theme.bg)).toBeGreaterThanOrEqual(3);
      expect(contrastRatio(theme.bg, theme.accent)).toBeGreaterThanOrEqual(3);
      expect(contrastRatio(theme.bg, track)).toBeGreaterThanOrEqual(3);
    }
  });

  it('drags to seek, then restores the play state: playing plays on, paused stays paused', async () => {
    const { frames } = await mount();
    await layoutBar();
    await dragBar(30, 150);
    expect(tick()).toBe('tick 348');
    expect(frames.running()).toBe(true);
    await fireEvent.press(screen.getByTestId('play-toggle'));
    await dragBar(150, 75);
    expect(tick()).toBe('tick 174');
    expect(frames.running()).toBe(false);
  });

  it('holds the clock while the finger is down, so a drag does not fight playback', async () => {
    const { frames } = await mount();
    await layoutBar();
    await fireEvent(screen.getByTestId('scrub'), 'responderGrant', { nativeEvent: { locationX: 150, pageX: 166 } });
    expect(frames.running()).toBe(false);
    await fireEvent(screen.getByTestId('scrub'), 'responderRelease', { nativeEvent: { locationX: 150, pageX: 166 } });
    expect(frames.running()).toBe(true);
  });

  it('shows a cue on the stage that it can be tapped, matching the state', async () => {
    const { frames } = await mount();
    expect(screen.getByTestId('stage-cue')).toHaveTextContent('Tap to pause');
    expect(screen.getByTestId('stage').props.accessibilityLabel).toBe('Pause preview');
    await fireEvent.press(screen.getByTestId('stage'));
    expect(frames.running()).toBe(false);
    expect(screen.getByTestId('stage-cue')).toHaveTextContent('Tap to play');
  });

  it('seeking from the end state stays paused instead of restarting playback', async () => {
    const { frames } = await mount(voiceReveal, 690);
    for (let i = 0; i < 5; i += 1) await frames.step(0.1);
    expect(tick()).toBe('tick 696');
    await layoutBar();
    await tapBar(75);
    expect(tick()).toBe('tick 174');
    expect(frames.running()).toBe(false);
    expect(screen.getByTestId('play-toggle').props.accessibilityLabel).toBe('Play');
  });

  it('tapping the stage plays or pauses, and replays from the end', async () => {
    const { frames } = await mount();
    await fireEvent.press(screen.getByTestId('stage'));
    expect(frames.running()).toBe(false);
    await fireEvent.press(screen.getByTestId('stage'));
    expect(frames.running()).toBe(true);
    await mount(voiceReveal, 696);
    await fireEvent.press(screen.getAllByTestId('stage').at(-1)!);
    expect(screen.getAllByTestId('tick-readout').at(-1)?.props.children).toBe('tick 0');
  });

  it('draws the unplayed track at 3:1 contrast or more against the background in both themes', () => {
    for (const theme of [themes.light, themes.dark]) {
      expect(contrastRatio(blend(theme.muted, theme.bg, TRACK_OPACITY), theme.bg)).toBeGreaterThanOrEqual(3);
    }
  });

  it('steps one second with the accessibility increment and decrement actions, keeping the play state', async () => {
    const { frames } = await mount(voiceReveal, 300);
    const scrub = screen.getByTestId('scrub');
    expect(scrub.props.accessibilityActions).toEqual([{ name: 'increment' }, { name: 'decrement' }]);
    await fireEvent(scrub, 'accessibilityAction', { nativeEvent: { actionName: 'increment' } });
    expect(tick()).toBe('tick 360');
    expect(frames.running()).toBe(true);
    expect(screen.getByTestId('scrub')).toHaveAccessibilityValue({ min: 0, max: 696, now: 360, text: '6.0 s of 11.6 s' });
    await fireEvent(scrub, 'accessibilityAction', { nativeEvent: { actionName: 'decrement' } });
    await fireEvent(scrub, 'accessibilityAction', { nativeEvent: { actionName: 'decrement' } });
    expect(tick()).toBe('tick 240');
  });

  it('clamps an accessibility step back to the start', async () => {
    await mount(voiceReveal, 20);
    await fireEvent(screen.getByTestId('scrub'), 'accessibilityAction', { nativeEvent: { actionName: 'decrement' } });
    expect(tick()).toBe('tick 0');
  });

  it('clamps an accessibility step forward to the end, which offers Replay', async () => {
    await mount(voiceReveal, 680);
    await fireEvent(screen.getByTestId('scrub'), 'accessibilityAction', { nativeEvent: { actionName: 'increment' } });
    expect(tick()).toBe('tick 696');
    expect(screen.getByTestId('replay').props.accessibilityLabel).toBe('Replay');
  });

  it('labels the icon-only transport button for each state', async () => {
    const { frames } = await mount();
    expect(screen.getByTestId('play-toggle').props.accessibilityLabel).toBe('Pause');
    await fireEvent.press(screen.getByTestId('play-toggle'));
    expect(screen.getByTestId('play-toggle').props.accessibilityLabel).toBe('Play');
    expect(frames.running()).toBe(false);
  });

  it('describes the template under the stage: label, title, description', async () => {
    await mount();
    expect(screen.getByTestId('template-label').props.children).toBe('Template · 16:9 · 30 fps · 60 Hz ticks');
    expect(screen.getByRole('header').props.children).toBe('Orb Reveal');
    expect(screen.getByRole('header')).toHaveStyle({ fontSize: text.title });
    expect(screen.getByText(voiceReveal.description)).toBeTruthy();
  });

  it('ignores a scrub press without a finite position instead of producing NaN', async () => {
    await mount();
    await layoutBar();
    await tapBar(150);
    await tapBar(Number.NaN);
    expect(tick()).toBe('tick 348');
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
    expect(readout()).toEqual({ elapsed: '11.6 s', total: '11.6 s', tick: 'tick 696' });
    expect(frames.running()).toBe(false);
    await fireEvent.press(screen.getByTestId('replay'));
    expect(readout()).toEqual({ elapsed: '0.0 s', total: '11.6 s', tick: 'tick 0' });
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
