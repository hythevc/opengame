import { describe, expect, it } from '@jest/globals';
import type { RevealTemplate } from '../templates/types';
import { validateTemplate } from '../templates/validate';
import { voiceReveal } from '../templates/voice-reveal';

const broken = (patch: Partial<RevealTemplate>): RevealTemplate => ({ ...voiceReveal, ...patch });

describe('template validation', () => {
  it('accepts the shipped template', () => {
    expect(validateTemplate(voiceReveal)).toEqual({ ok: true });
  });

  it('rejects a non-monotonic or out-of-range window', () => {
    const result = validateTemplate(broken({ windows: { ...voiceReveal.windows, cardIn: [250, 210] } }));
    expect(result).toEqual({ ok: false, errors: ['windows.cardIn must satisfy 0 <= start < end <= 348'] });
    expect(validateTemplate(broken({ windows: { ...voiceReveal.windows, cardTitle: [250, 900] } })).ok).toBe(false);
  });

  it('rejects a poster frame outside the duration', () => {
    expect(validateTemplate(broken({ posterFrame: 349 }))).toEqual({ ok: false, errors: ['posterFrame must satisfy 0 <= posterFrame <= 348'] });
    expect(validateTemplate(broken({ posterFrame: -1 })).ok).toBe(false);
    expect(validateTemplate(broken({ posterFrame: Number.NaN })).ok).toBe(false);
    expect(validateTemplate(broken({ posterFrame: 0 }))).toEqual({ ok: true });
  });

  it('rejects a missing window', () => {
    const windows = { ...voiceReveal.windows } as Record<string, unknown>;
    delete windows.orbFade;
    expect(validateTemplate(broken({ windows: windows as RevealTemplate['windows'] }))).toEqual({ ok: false, errors: ['windows.orbFade is missing'] });
  });

  it('rejects bad numbers, steps and copy', () => {
    const result = validateTemplate(broken({ fps: 0, subtitleSteps: [125, 65], copy: { subtitle: ['only one'], cardTitle: ' ' } }));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors).toEqual(expect.arrayContaining([
      'fps must be a positive number',
      'subtitleSteps must increase strictly within the duration',
      'copy.subtitle needs one line per subtitle step plus one',
      'copy and title must not be empty',
    ]));
  });
});
