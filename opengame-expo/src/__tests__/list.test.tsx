import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react-native';
import type { FrameState } from '../render/frameState';
import { TemplateList } from '../screens/TemplateList';
import type { RevealTemplate } from '../templates/types';
import { voiceReveal } from '../templates/voice-reveal';
import { themes } from '../theme/tokens';

// Skia does not run under jest-expo; the poster's Skia drawing is covered by src/__render__/poster.test.tsx.
jest.mock('../render/RevealCanvas', () => {
  const React = jest.requireActual<typeof import('react')>('react');
  const { Text: MockText } = jest.requireActual<typeof import('react-native')>('react-native');
  return {
    RevealCanvas: ({ state, width, testID }: { state: FrameState; width: number; testID?: string }) =>
      React.createElement(MockText, { testID }, `${state.tick}|${width}|${state.cardTitleOpacity}|${state.sceneOpacity}`),
  };
});

describe('TemplateList', () => {
  it('shows each allowlisted template with title, duration and aspect', async () => {
    await render(<TemplateList templates={[voiceReveal]} theme={themes.light} build="abc1234def" onOpen={() => {}} />);
    expect(screen.getByText('Orb Reveal')).toBeTruthy();
    expect(screen.getByText('11.6 s')).toBeTruthy();
    expect(screen.getByText('16:9 · 30 fps')).toBeTruthy();
    expect(screen.getByTestId('build-sha').props.children).toBe('Build abc1234');
  });

  it('opens a template when its row is pressed', async () => {
    const onOpen = jest.fn();
    await render(<TemplateList templates={[voiceReveal]} theme={themes.dark} build="x" onOpen={onOpen} />);
    await fireEvent.press(screen.getByTestId('template-row-voice-reveal'));
    expect(onOpen).toHaveBeenCalledWith('motion-dac924da-010f-4445-baf3-a39cb033e48f');
  });

  it('draws a real frame of the template as the poster: the template-chosen frame at the poster width', async () => {
    await render(<TemplateList templates={[voiceReveal]} theme={themes.light} build="x" onOpen={() => {}} />);
    expect(screen.getByTestId('poster-voice-reveal').props.children).toBe('696|112|1|0');
    expect(screen.queryByTestId('poster-fallback-voice-reveal')).toBeNull();
    expect(screen.getByText('11.6 s')).toBeTruthy();
  });

  it('shows a plain poster tile instead of drawing a template whose data is invalid', async () => {
    const broken: RevealTemplate = { ...voiceReveal, posterFrame: 900 };
    await render(<TemplateList templates={[broken]} theme={themes.light} build="x" onOpen={() => {}} />);
    expect(screen.queryByTestId('poster-voice-reveal')).toBeNull();
    expect(screen.getByTestId('poster-fallback-voice-reveal')).toBeTruthy();
    expect(screen.getByText('Orb Reveal')).toBeTruthy();
  });

  it('explains an empty allowlist instead of showing a blank page', async () => {
    await render(<TemplateList templates={[]} theme={themes.light} build="x" onOpen={() => {}} />);
    expect(screen.getByTestId('empty-state')).toBeTruthy();
    expect(screen.getByText('No templates are cleared yet')).toBeTruthy();
  });
});
