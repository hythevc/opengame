import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { TemplateList } from '../screens/TemplateList';
import { voiceReveal } from '../templates/voice-reveal';
import { themes } from '../theme/tokens';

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

  it('explains an empty allowlist instead of showing a blank page', async () => {
    await render(<TemplateList templates={[]} theme={themes.light} build="x" onOpen={() => {}} />);
    expect(screen.getByTestId('empty-state')).toBeTruthy();
    expect(screen.getByText('No templates are cleared yet')).toBeTruthy();
  });
});
