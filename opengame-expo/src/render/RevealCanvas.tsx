import { Canvas, Group } from '@shopify/react-native-skia';
import { StyleSheet, Text, View } from 'react-native';
import type { RevealTemplate } from '../templates/types';
import type { Theme } from '../theme/tokens';
import type { FrameState } from './frameState';
import { RevealScene } from './RevealScene';

type Props = { template: RevealTemplate; state: FrameState; theme: Theme; width: number };

export function RevealCanvas({ template, state, theme, width }: Props) {
  const { width: w, height: h } = template.canvas;
  const s = width / w;
  return (
    <View testID="reveal-canvas" style={{ width, height: h * s }}>
      <Canvas style={StyleSheet.absoluteFill}>
        <Group transform={[{ scale: s }]}>
          <RevealScene template={template} state={state} theme={theme} />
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
