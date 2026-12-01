import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View, type GestureResponderEvent, type LayoutChangeEvent } from 'react-native';
import { frameState, lastTick } from '../render/frameState';
import { RevealCanvas } from '../render/RevealCanvas';
import { advance, startClock, ticksToSeconds, type Clock } from '../sim/clock';
import type { RevealTemplate } from '../templates/types';
import { validateTemplate } from '../templates/validate';
import { radius, space, text, type Theme } from '../theme/tokens';
import { formatSeconds } from './format';

// Calls onFrame with elapsed seconds per display frame; returns a cancel function.
export type FrameSource = (onFrame: (seconds: number) => void) => () => void;

export const animationFrames: FrameSource = onFrame => {
  let last: number | null = null;
  let id = requestAnimationFrame(function loop(now) {
    if (last !== null) onFrame((now - last) / 1000);
    last = now;
    id = requestAnimationFrame(loop);
  });
  return () => cancelAnimationFrame(id);
};

// Native press events carry locationX; web (verification harness) press events carry offsetX.
// Returns null when neither is a finite number, so a bad event can never produce a NaN tick.
export function pressX(nativeEvent: { locationX?: unknown; offsetX?: unknown }): number | null {
  for (const value of [nativeEvent.locationX, nativeEvent.offsetX]) if (typeof value === 'number' && Number.isFinite(value)) return value;
  return null;
}

type Props = {
  template: RevealTemplate;
  theme: Theme;
  onBack: () => void;
  frames?: FrameSource;
  initialTick?: number;
};

export function TemplatePlayer({ template, theme, onBack, frames = animationFrames, initialTick = 0 }: Props) {
  const validation = useMemo(() => validateTemplate(template), [template]);
  const end = lastTick(template);
  const [clock, setClock] = useState<Clock>(() => startClock(Math.min(initialTick, end)));
  const [playing, setPlaying] = useState(initialTick < end);
  const [canvasWidth, setCanvasWidth] = useState(0);
  const [scrubWidth, setScrubWidth] = useState(0);

  // Playback stops by itself at the last tick; no state is synced in an effect.
  const running = playing && validation.ok && clock.tick < end;

  useEffect(() => {
    if (!running) return;
    return frames(seconds => setClock(c => {
      const next = advance(c, seconds);
      return next.tick >= end ? { tick: end, carry: 0 } : next;
    }));
  }, [running, frames, end]);

  const back = (
    <Pressable testID="back" accessibilityRole="button" onPress={onBack} style={styles.back}>
      <Text style={[styles.backText, { color: theme.accent }]}>‹ Templates</Text>
    </Pressable>
  );

  if (!validation.ok) {
    return (
      <View style={styles.screen}>
        {back}
        <View testID="player-error" style={[styles.error, { backgroundColor: theme.inset }]}>
          <Text style={[styles.title, { color: theme.danger }]}>This template cannot be played</Text>
          {validation.errors.map(error => <Text key={error} style={[styles.meta, { color: theme.text }]}>{error}</Text>)}
        </View>
      </View>
    );
  }

  const state = frameState(template, clock.tick);
  const fraction = end === 0 ? 0 : clock.tick / end;
  const scrub = (event: GestureResponderEvent) => {
    const raw = pressX(event.nativeEvent);
    if (scrubWidth <= 0 || raw === null) return;
    const x = Math.max(0, Math.min(scrubWidth, raw));
    setPlaying(false);
    setClock(startClock(Math.round((x / scrubWidth) * end)));
  };
  const toggle = () => {
    if (state.ended) {
      setClock(startClock(0));
      setPlaying(true);
    } else setPlaying(!running);
  };

  return (
    <View style={styles.screen}>
      {back}
      <Text accessibilityRole="header" style={[styles.title, { color: theme.strong }]}>{template.title}</Text>
      <View testID="stage" style={styles.stage} onLayout={(e: LayoutChangeEvent) => setCanvasWidth(e.nativeEvent.layout.width)}>
        {canvasWidth > 0 ? <RevealCanvas template={template} state={state} theme={theme} width={canvasWidth} /> : null}
      </View>
      <Pressable
        testID="scrub"
        accessibilityRole="adjustable"
        accessibilityLabel="Playback position"
        accessibilityValue={{ min: 0, max: end, now: clock.tick }}
        onLayout={(e: LayoutChangeEvent) => setScrubWidth(e.nativeEvent.layout.width)}
        onPress={scrub}
        style={[styles.track, { backgroundColor: theme.inset }]}
      >
        <View pointerEvents="none" style={[styles.fill, { width: `${fraction * 100}%`, backgroundColor: theme.accent }]} />
      </Pressable>
      <View style={styles.controls}>
        <Pressable
          testID={state.ended ? 'replay' : 'play-toggle'}
          accessibilityRole="button"
          onPress={toggle}
          style={[styles.button, { backgroundColor: theme.action }]}
        >
          <Text style={[styles.buttonText, { color: theme.onAction }]}>{state.ended ? 'Replay' : running ? 'Pause' : 'Play'}</Text>
        </Pressable>
        <Text testID="time" style={[styles.meta, { color: theme.muted }]}>
          {`${formatSeconds(ticksToSeconds(clock.tick))} / ${formatSeconds(template.durationSeconds)} · tick ${clock.tick}`}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, padding: space[16], gap: space[12] },
  back: { alignSelf: 'flex-start', paddingVertical: space[4] },
  backText: { fontSize: text.heading, fontWeight: '600' },
  title: { fontSize: text.title, fontWeight: '700' },
  stage: { width: '100%', borderRadius: radius.xl, overflow: 'hidden' },
  track: { height: 28, borderRadius: radius.lg, overflow: 'hidden', justifyContent: 'center' },
  fill: { height: '100%' },
  controls: { flexDirection: 'row', alignItems: 'center', gap: space[12] },
  button: { borderRadius: radius.lg, paddingHorizontal: space[16], height: 40, justifyContent: 'center' },
  buttonText: { fontSize: text.body, fontWeight: '600' },
  error: { borderRadius: radius.xl, padding: space[16], gap: space[8] },
  meta: { fontSize: text.sm },
});
