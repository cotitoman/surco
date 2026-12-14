import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import { Pressable } from 'react-native';
import type { IconName } from '../../src/ui/kit';
import { TITLE, useT } from '../../src/ui/theme';

export default function TabsLayout() {
  const t = useT();
  const icon = (name: IconName) => ({ color, size }: { color: any; size: number }) => <Ionicons name={name} color={color} size={size} />;
  return (
    <Tabs screenOptions={{
      tabBarActiveTintColor: t.accent, tabBarInactiveTintColor: t.soft, tabBarStyle: { backgroundColor: t.bg, borderTopColor: t.line },
      tabBarLabelStyle: { fontSize: 10, fontWeight: '600' }, sceneStyle: { backgroundColor: t.bg },
      headerStyle: { backgroundColor: t.bg }, headerShadowVisible: false, headerTitleAlign: 'left', headerTitleStyle: { fontFamily: TITLE, color: t.ink, fontSize: 28 },
      headerRight: () => (
        <Pressable accessibilityRole="button" accessibilityLabel="Ajustes" onPress={() => router.push('/ajustes')} style={{ width: 44, height: 44, marginRight: 12, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="settings-outline" size={24} color={t.ink} />
        </Pressable>
      ),
    }}>
      <Tabs.Screen name="index" options={{ title: 'Escuchar', headerShown: false, tabBarIcon: icon('disc') }} />
      <Tabs.Screen name="biblioteca" options={{ title: 'Biblioteca', tabBarIcon: icon('library') }} />
      <Tabs.Screen name="catalogo" options={{ title: 'Catálogo', tabBarIcon: icon('search') }} />
      <Tabs.Screen name="para-ti" options={{ title: 'Para ti', tabBarIcon: icon('sparkles') }} />
      <Tabs.Screen name="comunidad" options={{ title: 'Comunidad', tabBarIcon: icon('people') }} />
    </Tabs>
  );
}
