import { useEffect, useState } from 'react';
import { BackHandler, StatusBar, StyleSheet, useColorScheme, View } from 'react-native';
import { TemplateList } from './src/screens/TemplateList';
import { TemplatePlayer } from './src/screens/TemplatePlayer';
import { listTemplates } from './src/templates/registry';
import { themes } from './src/theme/tokens';

export const GIT_SHA = process.env.EXPO_PUBLIC_GIT_SHA ?? 'unknown';

export default function App() {
  const dark = useColorScheme() === 'dark';
  const theme = themes[dark ? 'dark' : 'light'];
  const templates = listTemplates();
  const [openId, setOpenId] = useState<string | null>(null);
  const open = templates.find(template => template.id === openId);

  useEffect(() => {
    console.log(`BOOT_OK ${GIT_SHA}`);
  }, []);

  useEffect(() => {
    if (!open) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      setOpenId(null);
      return true;
    });
    return () => subscription.remove();
  }, [open]);

  return (
    <View style={[styles.root, { backgroundColor: theme.bg, paddingTop: StatusBar.currentHeight ?? 0 }]}>
      <StatusBar barStyle={dark ? 'light-content' : 'dark-content'} />
      {open ? (
        <TemplatePlayer template={open} theme={theme} onBack={() => setOpenId(null)} />
      ) : (
        <TemplateList templates={templates} theme={theme} build={GIT_SHA} onOpen={setOpenId} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({ root: { flex: 1 } });
