import { BagelFatOne_400Regular } from '@expo-google-fonts/bagel-fat-one/400Regular';
import { useFonts } from 'expo-font';
import { Stack, router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Pressable } from 'react-native';
import { StoreProvider } from '../src/lib/store';
import { T } from '../src/ui/kit';
import { TITLE, useT } from '../src/ui/theme';

export default function Root() {
  const [loaded, error] = useFonts({ BagelFatOne_400Regular });
  const t = useT();
  const modal = {
    presentation: 'modal' as const,
    headerRight: () => <Pressable accessibilityRole="button" hitSlop={12} onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} style={{ paddingHorizontal: 8 }}><T bold color={t.accent}>Cerrar</T></Pressable>,
  };
  if (!loaded && !error) return null;
  return (
    <StoreProvider>
      <StatusBar style="auto" />
      <Stack screenOptions={{
        headerStyle: { backgroundColor: t.bg }, headerTintColor: t.accent, headerShadowVisible: false, headerBackButtonDisplayMode: 'minimal',
        headerTitleStyle: { fontFamily: TITLE, color: t.ink, fontSize: 20 }, contentStyle: { backgroundColor: t.bg },
      }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false, title: 'Surco' }} />
        <Stack.Screen name="disco/[id]" options={{ title: '' }} />
        <Stack.Screen name="usuario/[id]" options={{ title: '' }} />
        <Stack.Screen name="beatles-chile" options={{ title: '' }} />
        <Stack.Screen name="spotify" options={{ headerShown: false }} />
        <Stack.Screen name="aportar" options={{ title: 'Aportar un disco', ...modal }} />
        <Stack.Screen name="escanear" options={{ title: 'Código de barras', ...modal }} />
        <Stack.Screen name="ajustes" options={{ title: 'Ajustes', ...modal }} />
      </Stack>
    </StoreProvider>
  );
}
