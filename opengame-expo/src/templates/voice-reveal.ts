import type { RevealTemplate } from './types';

// Decision D1(A): only the repository's own timing is reused, from the editable project
// library/templates/catalog/motion-dac924da-010f-4445-baf3-a39cb033e48f/source
// (assets/motion.js frame windows; index.html canvas, fps and duration).
// Copy and art are original. src/__tests__/port-fidelity.test.ts keeps the numbers in sync.
export const voiceReveal: RevealTemplate = {
  id: 'motion-dac924da-010f-4445-baf3-a39cb033e48f',
  module: 'voice-reveal',
  title: 'Orb Reveal',
  description: 'An orb wakes up, a line builds word by word, then a title card settles in.',
  fps: 30,
  durationSeconds: 11.6,
  canvas: { width: 1280, height: 720 },
  windows: {
    orbIntro: [0, 18],
    sceneFade: [210, 246],
    orbFade: [216, 250],
    cardIn: [210, 250],
    cardTitle: [250, 290],
  },
  subtitleSteps: [65, 125],
  orbScale: { from: 0.94, by: 0.06 },
  cardRisePx: 20,
  copy: {
    subtitle: ['Ready, player.', 'Ready, player. One tap', 'Ready, player. One tap and the run begins.'],
    cardTitle: 'OpenGame',
  },
  // Our own choice, not from the editable project: the settled title card the template ends on.
  posterFrame: 348,
};
