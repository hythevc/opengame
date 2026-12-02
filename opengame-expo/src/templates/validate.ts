import type { FrameWindow, RevealTemplate } from './types';

export type Validation = { ok: true } | { ok: false; errors: string[] };

export function validateTemplate(template: RevealTemplate): Validation {
  const errors: string[] = [];
  const positive = (value: number, name: string) => {
    if (!Number.isFinite(value) || value <= 0) errors.push(`${name} must be a positive number`);
  };
  positive(template.fps, 'fps');
  positive(template.durationSeconds, 'durationSeconds');
  positive(template.canvas.width, 'canvas.width');
  positive(template.canvas.height, 'canvas.height');
  const lastFrame = template.fps * template.durationSeconds;
  const checkWindow = (window: FrameWindow | undefined, name: string) => {
    if (!window) return errors.push(`windows.${name} is missing`);
    const [start, end] = window;
    if (!(start >= 0 && start < end && end <= lastFrame)) errors.push(`windows.${name} must satisfy 0 <= start < end <= ${lastFrame}`);
  };
  for (const name of ['orbIntro', 'sceneFade', 'orbFade', 'cardIn', 'cardTitle'] as const) checkWindow(template.windows[name], name);
  if (!(template.posterFrame >= 0 && template.posterFrame <= lastFrame)) errors.push(`posterFrame must satisfy 0 <= posterFrame <= ${lastFrame}`);
  const steps = template.subtitleSteps;
  if (steps.some((step, i) => !(step > (steps[i - 1] ?? 0) && step < lastFrame))) errors.push('subtitleSteps must increase strictly within the duration');
  if (template.copy.subtitle.length !== steps.length + 1) errors.push('copy.subtitle needs one line per subtitle step plus one');
  if ([...template.copy.subtitle, template.copy.cardTitle, template.title].some(line => line.trim() === '')) errors.push('copy and title must not be empty');
  return errors.length ? { ok: false, errors } : { ok: true };
}
