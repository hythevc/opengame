import { describe, expect, it } from '@jest/globals';
import { ALLOWLIST, listTemplates, MODULES } from '../templates/registry';

describe('licence allowlist', () => {
  it('every registered template module has an allowlist entry with a decision', () => {
    for (const template of MODULES) {
      const entry = ALLOWLIST.find(e => e.id === template.id);
      expect(entry && { module: entry.module, hasDecision: entry.decision.trim() !== '' }).toEqual({ module: template.module, hasDecision: true });
    }
  });

  it('every allowlist entry points at a registered module', () => {
    for (const entry of ALLOWLIST) expect(MODULES.some(t => t.id === entry.id && t.module === entry.module)).toBe(true);
  });

  it('lists only allowlisted templates', () => {
    expect(listTemplates().map(t => t.id)).toEqual(['motion-dac924da-010f-4445-baf3-a39cb033e48f']);
    expect(listTemplates([])).toEqual([]);
    expect(listTemplates([{ id: 'motion-dac924da-010f-4445-baf3-a39cb033e48f', module: 'voice-reveal', decision: '', reuse: '' }])).toEqual([]);
  });
});
