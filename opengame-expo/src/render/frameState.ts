import { TICKS_PER_SECOND, secondsToTicks } from '../sim/clock';
import type { FrameWindow, RevealTemplate } from '../templates/types';

export type FrameState = {
  readonly tick: number;
  readonly sceneOpacity: number;
  readonly orbOpacity: number;
  readonly orbScale: number;
  readonly subtitle: string;
  readonly cardOpacity: number;
  readonly cardOffset: number;
  readonly cardTitleOpacity: number;
  readonly ended: boolean;
};

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const progress = (frame: number, [start, end]: FrameWindow) => clamp01((frame - start) / (end - start));
const easeOutCubic = (x: number) => 1 - Math.pow(1 - clamp01(x), 3);

export const lastTick = (template: RevealTemplate): number => secondsToTicks(template.durationSeconds);

// Pure function of (template, tick). Mirrors the editable project's render(t) with t = tick / 60.
export function frameState(template: RevealTemplate, tick: number): FrameState {
  const clamped = Math.max(0, Math.min(lastTick(template), Math.round(tick)));
  const frame = (clamped * template.fps) / TICKS_PER_SECOND;
  const { windows, subtitleSteps, copy } = template;
  const intro = easeOutCubic(progress(frame, windows.orbIntro));
  const card = easeOutCubic(progress(frame, windows.cardIn));
  const step = subtitleSteps.filter(threshold => frame >= threshold).length;
  return {
    tick: clamped,
    sceneOpacity: 1 - easeOutCubic(progress(frame, windows.sceneFade)),
    orbOpacity: 1 - easeOutCubic(progress(frame, windows.orbFade)),
    orbScale: template.orbScale.from + template.orbScale.by * intro,
    subtitle: copy.subtitle[step] ?? copy.subtitle[copy.subtitle.length - 1] ?? '',
    cardOpacity: card,
    cardOffset: template.cardRisePx * (1 - card),
    cardTitleOpacity: easeOutCubic(progress(frame, windows.cardTitle)),
    ended: clamped >= lastTick(template),
  };
}
