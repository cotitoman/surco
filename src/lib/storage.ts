import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

export async function load<T>(key: string, fallback: T): Promise<T> {
  try {
    const raw = await AsyncStorage.getItem('surco:' + key);
    return raw === null ? fallback : (JSON.parse(raw) as T);
  } catch { return fallback; }
}
export const save = (key: string, value: unknown) => AsyncStorage.setItem('surco:' + key, JSON.stringify(value));

/** Claves y sesiones: Llavero en la app de iOS; en la web, el almacenamiento de este navegador. */
const web = 'surco:secreto:';
export const secret = {
  get: async (k: string) => (Platform.OS === 'web' ? AsyncStorage.getItem(web + k) : SecureStore.getItemAsync(k)),
  set: async (k: string, v: string) => { if (Platform.OS === 'web') await AsyncStorage.setItem(web + k, v); else await SecureStore.setItemAsync(k, v); },
  del: async (k: string) => { if (Platform.OS === 'web') await AsyncStorage.removeItem(web + k); else await SecureStore.deleteItemAsync(k); },
};
