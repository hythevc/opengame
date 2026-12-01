import { describe, expect, it, jest } from '@jest/globals';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { BackHandler } from 'react-native';
import App, { GIT_SHA } from '../../App';

jest.mock('../render/RevealCanvas', () => {
  const React = jest.requireActual<typeof import('react')>('react');
  const { Text: MockText } = jest.requireActual<typeof import('react-native')>('react-native');
  return { RevealCanvas: () => React.createElement(MockText, null, 'canvas') };
});

describe('App', () => {
  it('logs BOOT_OK with the build SHA on mount', async () => {
    const log = jest.spyOn(console, 'log').mockImplementation(() => {});
    await render(<App />);
    expect(log).toHaveBeenCalledWith(`BOOT_OK ${GIT_SHA}`);
    log.mockRestore();
  });

  it('opens a template and returns to the list on the Android back button', async () => {
    jest.spyOn(console, 'log').mockImplementation(() => {});
    type Handler = Parameters<typeof BackHandler.addEventListener>[1];
    const handlers: Handler[] = [];
    const backPress = {} as Parameters<Handler>[0];
    const add = jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_event, handler) => {
      handlers.push(handler);
      return { remove: () => { handlers.splice(handlers.indexOf(handler), 1); } };
    });
    await render(<App />);
    expect(handlers).toHaveLength(0);
    await fireEvent.press(screen.getByTestId('template-row-voice-reveal'));
    expect(screen.getByTestId('tick-readout')).toBeTruthy();
    expect(handlers).toHaveLength(1);
    let consumed: boolean | null | undefined;
    await act(() => { consumed = handlers[0]?.(backPress); });
    expect(consumed).toBe(true);
    expect(screen.getByText('Templates')).toBeTruthy();
    expect(handlers).toHaveLength(0);
    add.mockRestore();
  });
});
