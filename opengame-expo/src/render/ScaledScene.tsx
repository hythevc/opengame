import { Group } from '@shopify/react-native-skia';
import type { RevealTemplate } from '../templates/types';
import type { Theme } from '../theme/tokens';
import type { FrameState } from './frameState';
import { RevealScene } from './RevealScene';

type Props = { template: RevealTemplate; state: FrameState; theme: Theme; scale: number };

// The Skia layer of a template frame at any size: the player stage, the list poster and the
// headless render tests all draw this same subtree.
export function ScaledScene({ template, state, theme, scale }: Props) {
  return (
    <Group transform={[{ scale }]}>
      <RevealScene template={template} state={state} theme={theme} />
    </Group>
  );
}
