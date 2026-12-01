import allowlistFile from '../../licence-allowlist.json';
import type { RevealTemplate } from './types';
import { voiceReveal } from './voice-reveal';

export type AllowlistEntry = { id: string; module: string; decision: string; reuse: string };

export const MODULES: readonly RevealTemplate[] = [voiceReveal];

export const ALLOWLIST: readonly AllowlistEntry[] = allowlistFile.templates;

// Only templates whose ID and module are cleared on the licence allowlist are listed.
export function listTemplates(allowlist: readonly AllowlistEntry[] = ALLOWLIST, modules: readonly RevealTemplate[] = MODULES): RevealTemplate[] {
  return modules.filter(template => allowlist.some(entry => entry.id === template.id && entry.module === template.module && entry.decision.trim() !== ''));
}
