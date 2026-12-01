import { Circle, Group, RadialGradient, Rect, RoundedRect } from '@shopify/react-native-skia';
import type { RevealTemplate } from '../templates/types';
import type { Theme } from '../theme/tokens';
import type { FrameState } from './frameState';

type Props = { template: RevealTemplate; state: FrameState; theme: Theme };

// Original art: a stepped row of level tiles, a glowing orb and a title card.
// Drawn in template canvas coordinates. The app (RevealCanvas) and the headless golden-frame
// renderer (src/__render__) draw this same element tree.
export const TILES: readonly (readonly [number, number, number, number])[] = [
  [120, 430, 180, 130], [330, 380, 180, 180], [810, 380, 180, 180], [1020, 430, 180, 130],
];
export const GROUND_Y = 560;
export const ORB = { y: 300, radius: 130 } as const;
export const CARD = { x: 300, y: 230, width: 680, height: 260, radius: 36, dot: { x: 400, y: 360, radius: 48 } } as const;

export function RevealScene({ template, state, theme }: Props) {
  const { width: w, height: h } = template.canvas;
  return (
    <Group>
      <Rect x={0} y={0} width={w} height={h} color={theme.inset} />
      <Group opacity={state.sceneOpacity}>
        {TILES.map(([x, y, tw, th]) => <RoundedRect key={x} x={x} y={y} width={tw} height={th} r={24} color={theme.panel} />)}
        <Rect x={0} y={GROUND_Y} width={w} height={h - GROUND_Y} color={theme.border} />
      </Group>
      <Group opacity={state.orbOpacity} transform={[{ translateX: w / 2 }, { translateY: ORB.y }, { scale: state.orbScale }]}>
        <Circle cx={0} cy={0} r={ORB.radius}>
          <RadialGradient c={{ x: -40, y: -40 }} r={190} colors={[theme.brand, theme.accent]} />
        </Circle>
      </Group>
      <Group opacity={state.cardOpacity} transform={[{ translateY: state.cardOffset }]}>
        <RoundedRect x={CARD.x} y={CARD.y} width={CARD.width} height={CARD.height} r={CARD.radius} color={theme.raised} />
        <Circle cx={CARD.dot.x} cy={CARD.dot.y} r={CARD.dot.radius} color={theme.brand} />
      </Group>
    </Group>
  );
}
