import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { frameState } from '../render/frameState';
import { POSTER_WIDTH, posterTick } from '../render/poster';
import { RevealCanvas } from '../render/RevealCanvas';
import type { RevealTemplate } from '../templates/types';
import { validateTemplate } from '../templates/validate';
import { radius, space, text, type Theme } from '../theme/tokens';
import { aspectRatio, formatSeconds } from './format';

type Props = {
  templates: readonly RevealTemplate[];
  theme: Theme;
  build: string;
  onOpen: (id: string) => void;
};

export function TemplateList({ templates, theme, build, onOpen }: Props) {
  return (
    <ScrollView contentContainerStyle={styles.screen}>
      <Text accessibilityRole="header" style={[styles.title, { color: theme.strong }]}>Templates</Text>
      <Text style={[styles.lead, { color: theme.muted }]}>Played natively with Skia. Only licence-cleared templates appear here.</Text>
      {templates.length === 0 ? (
        <View testID="empty-state" style={[styles.empty, { backgroundColor: theme.inset }]}>
          <Text style={[styles.rowTitle, { color: theme.strong }]}>No templates are cleared yet</Text>
          <Text style={[styles.body, { color: theme.muted }]}>A template appears here after its licence is approved.</Text>
        </View>
      ) : (
        templates.map(template => (
          <Pressable
            key={template.id}
            testID={`template-row-${template.module}`}
            accessibilityRole="button"
            accessibilityLabel={`Open ${template.title}`}
            onPress={() => onOpen(template.id)}
            style={({ pressed }) => [styles.row, { backgroundColor: pressed ? theme.inset : theme.panel }]}
          >
            <View style={[styles.poster, { backgroundColor: theme.inset }]}>
              <Poster template={template} theme={theme} />
              <Text style={[styles.badge, { backgroundColor: theme.action, color: theme.onAction }]}>{formatSeconds(template.durationSeconds)}</Text>
            </View>
            <View style={styles.rowText}>
              <Text style={[styles.rowTitle, { color: theme.strong }]}>{template.title}</Text>
              <Text style={[styles.body, { color: theme.text }]} numberOfLines={2}>{template.description}</Text>
              <Text style={[styles.meta, { color: theme.muted }]}>{`${aspectRatio(template.canvas)} · ${template.fps} fps`}</Text>
            </View>
            <Text style={[styles.chevron, { color: theme.muted }]}>›</Text>
          </Pressable>
        ))
      )}
      <Text testID="build-sha" style={[styles.meta, styles.footer, { color: theme.muted }]}>{`Build ${build.slice(0, 7)}`}</Text>
    </ScrollView>
  );
}

// A real frame of the template, drawn with Skia at its chosen cover frame. Invalid template data
// keeps the plain tile rather than drawing a broken frame.
function Poster({ template, theme }: { template: RevealTemplate; theme: Theme }) {
  if (!validateTemplate(template).ok) return <View testID={`poster-fallback-${template.module}`} />;
  return <RevealCanvas testID={`poster-${template.module}`} template={template} state={frameState(template, posterTick(template))} theme={theme} width={POSTER_WIDTH} />;
}

const styles = StyleSheet.create({
  screen: { padding: space[16], gap: space[12] },
  title: { fontSize: text.title + 8, fontWeight: '700' },
  lead: { fontSize: text.body },
  empty: { borderRadius: radius.xl, padding: space[16], gap: space[4] },
  row: { flexDirection: 'row', alignItems: 'center', borderRadius: radius.xl, padding: space[12], gap: space[12] },
  poster: { width: POSTER_WIDTH, height: (POSTER_WIDTH * 9) / 16, borderRadius: radius.lg, overflow: 'hidden' },
  badge: { position: 'absolute', right: space[4], bottom: space[4], fontSize: text.sm - 2, paddingHorizontal: space[4], borderRadius: radius.md, overflow: 'hidden' },
  rowText: { flex: 1, gap: space[4] },
  rowTitle: { fontSize: text.heading, fontWeight: '600' },
  body: { fontSize: text.body },
  meta: { fontSize: text.sm },
  chevron: { fontSize: text.title + 8 },
  footer: { marginTop: space[24], textAlign: 'center' },
});
