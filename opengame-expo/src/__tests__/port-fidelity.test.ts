import { describe, expect, it } from '@jest/globals';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { voiceReveal } from '../templates/voice-reveal';

// Decision D1(A): the port reuses only the editable project's own timing.
// This test reads that source and fails if the port drifts from it.
const source = path.join(__dirname, '../../../library/templates/catalog', voiceReveal.id, 'source');
const motion = readFileSync(path.join(source, 'assets/motion.js'), 'utf8');
const html = readFileSync(path.join(source, 'index.html'), 'utf8');
const num = (pattern: RegExp, text: string) => {
  const match = pattern.exec(text);
  if (!match?.[1]) throw new Error(`Pattern ${pattern} not found in source`);
  return Number(match[1]);
};

describe('timing port matches the editable project', () => {
  it('fps and duration match motion.js and index.html', () => {
    expect(voiceReveal.fps).toBe(num(/FPS=(\d+)/, motion));
    expect(voiceReveal.durationSeconds).toBe(num(/D=([\d.]+)/, motion));
    expect(voiceReveal.fps).toBe(num(/data-fps="(\d+)"/, html));
    expect(voiceReveal.durationSeconds).toBe(num(/data-duration="([\d.]+)"/, html));
  });

  it('canvas matches index.html', () => {
    expect(voiceReveal.canvas).toEqual({ width: num(/data-width="(\d+)"/, html), height: num(/data-height="(\d+)"/, html) });
  });

  it('frame windows match the p(f, start, end) calls in source order', () => {
    const windows = [...motion.matchAll(/p\(f,(\d+),(\d+)\)/g)].map(m => [Number(m[1]), Number(m[2])]);
    const { orbIntro, sceneFade, orbFade, cardIn, cardTitle } = voiceReveal.windows;
    expect(windows).toEqual([orbIntro, sceneFade, orbFade, cardIn, cardTitle]);
  });

  it('subtitle steps, orb scale and card rise match', () => {
    expect([...motion.matchAll(/f<(\d+)\?/g)].map(m => Number(m[1]))).toEqual(voiceReveal.subtitleSteps);
    const scale = /scale\(\$\{([\d.]+)\+([\d.]+)\*intro\}\)/.exec(motion);
    expect([Number(scale?.[1]), Number(scale?.[2])]).toEqual([voiceReveal.orbScale.from, voiceReveal.orbScale.by]);
    expect(num(/translateY\(\$\{(\d+)-\d+\*ci\}px\)/, motion)).toBe(voiceReveal.cardRisePx);
  });

  it('reuses none of the source wording', () => {
    const sourceText = (motion + html).toLowerCase();
    for (const line of [...voiceReveal.copy.subtitle, voiceReveal.copy.cardTitle, voiceReveal.title]) {
      for (const word of line.toLowerCase().match(/[a-z]{4,}/g) ?? []) expect(sourceText.includes(word) ? word : null).toBeNull();
    }
  });
});
