import { useEffect, useMemo, useRef, useState } from 'react';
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
const finite = (value: unknown): number | null => (typeof value === 'number' && Number.isFinite(value) ? value : null);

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
  // Where a press on the bar started, and whether playback was running, for drag seeking.
  const drag = useRef<{ x: number; pageX: number; wasPlaying: boolean } | null>(null);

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
  // Seeking keeps the play state: a playing template plays on from the new position. From the end state
  // (Replay showing) it stays paused, so a tap on the bar never restarts playback by itself.
  const seek = (target: number) => {
    if (clock.tick >= end) setPlaying(false);
    setClock(startClock(Math.max(0, Math.min(end, target))));
  };
  const seekToX = (x: number) => {
    if (scrubWidth > 0) setClock(startClock(Math.round((Math.max(0, Math.min(scrubWidth, x)) / scrubWidth) * end)));
  };
  // Press seeks, moving drags, release restores the play state. The clock holds while the finger is
  // down, so a drag never fights playback; from the end state (Replay showing) it stays paused.
  const grant = (event: GestureResponderEvent) => {
    const x = pressX(event.nativeEvent);
    if (x === null) return;
    const pageX = finite(event.nativeEvent.pageX) ?? x;
    drag.current = { x, pageX, wasPlaying: playing && clock.tick < end };
    setPlaying(false);
    seekToX(x);
  };
  const move = (event: GestureResponderEvent) => {
    const start = drag.current;
    const pageX = finite(event.nativeEvent.pageX);
    if (start && pageX !== null) seekToX(start.x + pageX - start.pageX);
  };
  const release = () => {
    const start = drag.current;
    drag.current = null;
    if (start) setPlaying(start.wasPlaying);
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
      {/* Tapping the stage plays, pauses or replays, like a play control over the video; the corner cue says so. */}
      <Pressable testID="stage" accessibilityRole="button" accessibilityLabel={`${transport} preview`} onPress={toggle} style={styles.stage} onLayout={(e: LayoutChangeEvent) => setCanvasWidth(e.nativeEvent.layout.width)}>
        {canvasWidth > 0 ? <RevealCanvas template={template} state={state} theme={theme} width={canvasWidth} /> : null}
        <View testID="stage-cue" pointerEvents="none" style={[styles.cue, { backgroundColor: theme.action }]}>
          <Text style={[styles.cueText, { color: theme.onAction }]}>{`Tap to ${transport.toLowerCase()}`}</Text>
        </View>
      </Pressable>
      <View>
        <View
          testID="scrub"
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel="Playback position"
          accessibilityValue={{ min: 0, max: end, now: clock.tick, text: `${elapsed} of ${total}` }}
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
          onAccessibilityAction={step}
          onLayout={(e: LayoutChangeEvent) => setScrubWidth(e.nativeEvent.layout.width)}
          onStartShouldSetResponder={() => true}
          onMoveShouldSetResponder={() => true}
          onResponderTerminationRequest={() => false}
          onResponderGrant={grant}
          onResponderMove={move}
          onResponderRelease={release}
          onResponderTerminate={release}
          style={styles.scrub}
        >
          <View pointerEvents="none" style={styles.track}>
            <View testID="scrub-track" style={[StyleSheet.absoluteFill, { backgroundColor: theme.muted, opacity: TRACK_OPACITY }]} />
            <View testID="scrub-fill" style={[styles.fill, { width: percent, backgroundColor: theme.accent }]} />
          </View>
          {/* Playhead: a line in the strong text colour, taller than the bar so it reads against the page at
              either end, set in a gap of the page colour where it crosses the fill and the track. */}
          <View testID="playhead-gap" pointerEvents="none" style={[styles.playheadGap, { left: percent, width: PLAYHEAD.gap, backgroundColor: theme.bg }]} />
          <View testID="playhead" pointerEvents="none" style={[styles.playhead, { left: percent, width: PLAYHEAD.width, height: PLAYHEAD.height, backgroundColor: theme.strong }]} />
        </View>
        <View testID="times" style={styles.times}>
          <Text testID="elapsed" style={[styles.time, styles.timeStart, { color: theme.text }]}>{elapsed}</Text>
          <Text testID="tick-readout" style={[styles.time, styles.timeCentre, { color: theme.muted }]}>{`tick ${clock.tick}`}</Text>
          <Text testID="total" style={[styles.time, styles.timeEnd, { color: theme.text }]}>{total}</Text>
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
        <Text testID="template-label" style={[styles.label, { color: theme.muted }]}>{`Template · ${aspectRatio(template.canvas)} · ${template.fps} fps · 60 Hz ticks`}</Text>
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
  ring: { position: 'absolute', left: 1, top: 1, width: 20, height: 20, borderRadius: 10, borderWidth: 3.5, transform: [{ rotate: '-45deg' }] },
  arrow: { position: 'absolute', left: 4, top: -3.5, width: 0, height: 0, borderTopWidth: 5.5, borderBottomWidth: 5.5, borderRightWidth: 8, borderTopColor: 'transparent', borderBottomColor: 'transparent' },
});

// Minimum touch target (iOS 44 pt; Android asks 48 dp, so 44 is the floor here).
export const TOUCH = 44;
// The unplayed track is the theme's muted colour at this opacity: at least 3:1 against the background
// in both themes (WCAG 1.4.11). The accent fill and this track differ by hue but not by 3:1 in luminance,
// so the position is marked by a playhead: a line in the strong text colour (about 16:1 against the page)
// in a gap of the page colour (at least 3:1 against both the fill and the track).
export const TRACK_OPACITY = 0.7;
export const PLAYHEAD = { width: 2, height: 16, gap: 4 } as const;
const BAR = 4;
// Values with no design-system role: the round transport button's diameter and the label's letter spacing
// (the MasterClass reference's spaced uppercase label).
const TRANSPORT_SIZE = 56;
const LABEL_TRACKING = 0.8;

const styles = StyleSheet.create({
  screen: { flex: 1, padding: space[16], gap: space[16] },
  back: { alignSelf: 'flex-start', minHeight: TOUCH, minWidth: TOUCH, justifyContent: 'center', paddingRight: space[8] },
  backText: { fontSize: text.heading, fontWeight: '600' },
  stage: { width: '100%', borderRadius: radius.xl, overflow: 'hidden' },
  // A full 44 pt touch target around a 4 pt track; the times row starts below it, never over it.
  scrub: { height: TOUCH, justifyContent: 'center' },
  track: { height: BAR, borderRadius: BAR / 2, overflow: 'hidden' },
  fill: { height: '100%' },
  playheadGap: { position: 'absolute', top: (TOUCH - BAR) / 2, height: BAR, marginLeft: -PLAYHEAD.gap / 2 },
  playhead: { position: 'absolute', top: (TOUCH - PLAYHEAD.height) / 2, marginLeft: -PLAYHEAD.width / 2 },
  cue: { position: 'absolute', top: space[8], right: space[8], borderRadius: radius.lg, paddingHorizontal: space[8], paddingVertical: space[4] },
  cueText: { fontSize: text.sm, fontWeight: '600' },
  times: { flexDirection: 'row' },
  // Three equal columns keep the centred tick readout still as the elapsed time grows a digit.
  time: { flex: 1, fontSize: text.sm, fontVariant: ['tabular-nums'] },
  timeStart: { textAlign: 'left' },
  timeCentre: { textAlign: 'center' },
  timeEnd: { textAlign: 'right' },
  transportRow: { alignItems: 'center' },
  transport: { width: TRANSPORT_SIZE, height: TRANSPORT_SIZE, borderRadius: TRANSPORT_SIZE / 2, alignItems: 'center', justifyContent: 'center' },
  info: { gap: space[4] },
  label: { fontSize: text.sm, fontWeight: '600', letterSpacing: LABEL_TRACKING, textTransform: 'uppercase' },
  title: { fontSize: text.title, fontWeight: '700' },
  description: { fontSize: text.body },
  error: { borderRadius: radius.xl, padding: space[16], gap: space[8] },
  meta: { fontSize: text.sm },
});
