import { TICKS_PER_SECOND } from '../sim/clock';
import type { RevealTemplate } from '../templates/types';

// Width of the list row poster in points; the height follows the template's canvas (16:9 gives 63).
export const POSTER_WIDTH = 112;

// The sim tick of the template-chosen cover frame (template frames run at template.fps).
export const posterTick = (template: RevealTemplate): number => Math.round((template.posterFrame * TICKS_PER_SECOND) / template.fps);
