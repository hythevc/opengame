import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View, type AccessibilityActionEvent, type GestureResponderEvent, type LayoutChangeEvent } from 'react-native';
import { frameState, lastTick } from '../render/frameState';
import { RevealCanvas } from '../render/RevealCanvas';
import { advance, secondsToTicks, startClock, ticksToSeconds, type Clock } from '../sim/clock';
import type { RevealTemplate } from '../templates/types';
import { validateTemplate } from '../templates/validate';
import { radius, space, text, type Theme } from '../theme/tokens';
import { aspectRatio, formatSeconds } from './format';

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
  const percent = `${fraction * 100}%` as const;
  const elapsed = formatSeconds(ticksToSeconds(clock.tick));
  const total = formatSeconds(template.durationSeconds);
  const seek = (target: number) => {
    setPlaying(false);
    setClock(startClock(Math.max(0, Math.min(end, target))));
  };
  const scrub = (event: GestureResponderEvent) => {
    const raw = pressX(event.nativeEvent);
    if (scrubWidth <= 0 || raw === null) return;
    seek(Math.round((Math.max(0, Math.min(scrubWidth, raw)) / scrubWidth) * end));
  };
  // Screen readers adjust the position one second at a time.
  const step = (event: AccessibilityActionEvent) => {
    const name = event.nativeEvent.actionName;
    if (name === 'increment') seek(clock.tick + secondsToTicks(1));
    else if (name === 'decrement') seek(clock.tick - secondsToTicks(1));
  };
  const toggle = () => {
    if (state.ended) {
      setClock(startClock(0));
      setPlaying(true);
    } else setPlaying(!running);
  };
  const transport = state.ended ? 'Replay' : running ? 'Pause' : 'Play';

  return (
    <View style={styles.screen}>
      {back}
      <View testID="stage" style={styles.stage} onLayout={(e: LayoutChangeEvent) => setCanvasWidth(e.nativeEvent.layout.width)}>
        {canvasWidth > 0 ? <RevealCanvas template={template} state={state} theme={theme} width={canvasWidth} /> : null}
      </View>
      <View>
        <Pressable
          testID="scrub"
          accessibilityRole="adjustable"
          accessibilityLabel="Playback position"
          accessibilityValue={{ min: 0, max: end, now: clock.tick, text: `${elapsed} of ${total}` }}
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
          onAccessibilityAction={step}
          onLayout={(e: LayoutChangeEvent) => setScrubWidth(e.nativeEvent.layout.width)}
          onPress={scrub}
          style={styles.scrub}
        >
          <View pointerEvents="none" style={[styles.track, { backgroundColor: theme.inset }]}>
            <View testID="scrub-fill" style={[styles.fill, { width: percent, backgroundColor: theme.accent }]} />
          </View>
          <View testID="scrub-thumb" pointerEvents="none" style={[styles.thumb, { left: percent, backgroundColor: theme.accent }]} />
        </Pressable>
        <View style={styles.times}>
          <Text testID="elapsed" style={[styles.time, { color: theme.text }]}>{elapsed}</Text>
          <Text testID="tick-readout" style={[styles.time, { color: theme.muted }]}>{`tick ${clock.tick}`}</Text>
          <Text testID="total" style={[styles.time, { color: theme.text }]}>{total}</Text>
        </View>
      </View>
      <View style={styles.transportRow}>
        <Pressable
          testID={state.ended ? 'replay' : 'play-toggle'}
          accessibilityRole="button"
          accessibilityLabel={transport}
          onPress={toggle}
          style={({ pressed }) => [styles.transport, { backgroundColor: theme.action, opacity: pressed ? 0.8 : 1 }]}
        >
          <Glyph kind={transport} color={theme.onAction} />
        </Pressable>
      </View>
      <View style={styles.info}>
        <Text testID="template-label" style={[styles.label, { color: theme.muted }]}>{`Template · ${aspectRatio(template.canvas)} · ${template.fps} fps`}</Text>
        <Text accessibilityRole="header" style={[styles.title, { color: theme.strong }]}>{template.title}</Text>
        <Text style={[styles.description, { color: theme.text }]}>{template.description}</Text>
      </View>
    </View>
  );
}

// Transport glyphs drawn from plain views (no icon font or extra dependency).
function Glyph({ kind, color }: { kind: 'Play' | 'Pause' | 'Replay'; color: string }) {
  if (kind === 'Pause') {
    return (
      <View style={glyph.pause}>
        <View style={[glyph.bar, { backgroundColor: color }]} />
        <View style={[glyph.bar, { backgroundColor: color }]} />
      </View>
    );
  }
  if (kind === 'Play') return <View style={[glyph.play, { borderLeftColor: color }]} />;
  return (
    <View style={glyph.replay}>
      <View style={[glyph.ring, { borderColor: color, borderTopColor: 'transparent' }]} />
      <View style={[glyph.arrow, { borderRightColor: color }]} />
    </View>
  );
}

const glyph = StyleSheet.create({
  pause: { flexDirection: 'row', gap: 5 },
  bar: { width: 5, height: 18, borderRadius: 1.5 },
  // Border triangle pointing right, nudged right to look centred in the circle.
  play: { width: 0, height: 0, marginLeft: 4, borderTopWidth: 10, borderBottomWidth: 10, borderLeftWidth: 16, borderTopColor: 'transparent', borderBottomColor: 'transparent' },
  replay: { width: 22, height: 22 },
  // A ring open between nine and twelve o'clock, with an arrowhead at twelve pointing back (counter-clockwise).
  ring: { position: 'absolute', left: 1, top: 1, width: 20, height: 20, borderRadius: 10, borderWidth: 2.5, transform: [{ rotate: '-45deg' }] },
  arrow: { position: 'absolute', left: 5, top: -2.5, width: 0, height: 0, borderTopWidth: 4.5, borderBottomWidth: 4.5, borderRightWidth: 7, borderTopColor: 'transparent', borderBottomColor: 'transparent' },
});

const THUMB = 16;
const TOUCH = 44;

const styles = StyleSheet.create({
  screen: { flex: 1, padding: space[16], gap: space[16] },
  back: { alignSelf: 'flex-start', paddingVertical: space[4] },
  backText: { fontSize: text.heading, fontWeight: '600' },
  stage: { width: '100%', borderRadius: radius.xl, overflow: 'hidden' },
  // A 44 pt touch target around a 4 pt track; the handle is centred on the playback position.
  scrub: { height: TOUCH, justifyContent: 'center' },
  track: { height: 4, borderRadius: 2, overflow: 'hidden' },
  fill: { height: '100%' },
  thumb: { position: 'absolute', top: (TOUCH - THUMB) / 2, width: THUMB, height: THUMB, marginLeft: -THUMB / 2, borderRadius: THUMB / 2 },
  times: { flexDirection: 'row', justifyContent: 'space-between', marginTop: -space[8] },
  time: { fontSize: text.sm, fontVariant: ['tabular-nums'] },
  transportRow: { alignItems: 'center' },
  transport: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
  info: { gap: space[4] },
  label: { fontSize: text.sm, fontWeight: '600', letterSpacing: 0.8, textTransform: 'uppercase' },
  title: { fontSize: text.title + 4, fontWeight: '700' },
  description: { fontSize: text.body, lineHeight: 20 },
  error: { borderRadius: radius.xl, padding: space[16], gap: space[8] },
  meta: { fontSize: text.sm },
});
