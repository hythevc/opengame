import { Canvas, Circle, Group, RadialGradient, Rect, RoundedRect, vec } from '@shopify/react-native-skia';
import { StyleSheet, Text, View } from 'react-native';
import type { RevealTemplate } from '../templates/types';
import type { Theme } from '../theme/tokens';
import type { FrameState } from './frameState';

type Props = { template: RevealTemplate; state: FrameState; theme: Theme; width: number };

// Original art: a stepped row of level tiles, a glowing orb and a title card.
const TILES: readonly (readonly [number, number, number, number])[] = [
  [120, 430, 180, 130], [330, 380, 180, 180], [810, 380, 180, 180], [1020, 430, 180, 130],
];

export function RevealCanvas({ template, state, theme, width }: Props) {
  const { width: w, height: h } = template.canvas;
  const s = width / w;
  return (
    <View testID="reveal-canvas" style={{ width, height: h * s }}>
      <Canvas style={StyleSheet.absoluteFill}>
        <Group transform={[{ scale: s }]}>
          <Rect x={0} y={0} width={w} height={h} color={theme.inset} />
          <Group opacity={state.sceneOpacity}>
            {TILES.map(([x, y, tw, th]) => <RoundedRect key={x} x={x} y={y} width={tw} height={th} r={24} color={theme.panel} />)}
            <Rect x={0} y={560} width={w} height={h - 560} color={theme.border} />
          </Group>
          <Group opacity={state.orbOpacity} transform={[{ translateX: w / 2 }, { translateY: 300 }, { scale: state.orbScale }]}>
            <Circle cx={0} cy={0} r={130}>
              <RadialGradient c={vec(-40, -40)} r={190} colors={[theme.brand, theme.accent]} />
            </Circle>
          </Group>
          <Group opacity={state.cardOpacity} transform={[{ translateY: state.cardOffset }]}>
            <RoundedRect x={300} y={230} width={680} height={260} r={36} color={theme.raised} />
            <Circle cx={400} cy={360} r={48} color={theme.brand} />
          </Group>
        </Group>
      </Canvas>
      <Text
        style={[styles.subtitle, { top: 610 * s, fontSize: 40 * s, color: theme.strong, opacity: state.sceneOpacity }]}
        numberOfLines={1}
      >
        {state.subtitle}
      </Text>
      <Text
        style={[styles.cardTitle, { left: 480 * s, top: (325 + state.cardOffset) * s, fontSize: 64 * s, color: theme.strong, opacity: state.cardOpacity * state.cardTitleOpacity }]}
      >
        {template.copy.cardTitle}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  subtitle: { position: 'absolute', left: 0, right: 0, textAlign: 'center', fontWeight: '600' },
  cardTitle: { position: 'absolute', fontWeight: '700' },
});
