import { useLocalSearchParams, router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { finishSpotifyWeb } from '../src/lib/spotify';
import { Button, Loading, T, errorText } from '../src/ui/kit';

/** En la web, Spotify devuelve aquí a la persona después de autorizar. */
export default function VueltaDeSpotify() {
  const { code, state } = useLocalSearchParams<{ code?: string; state?: string }>();
  const [error, setError] = useState('');
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    finishSpotifyWeb(code, state).then(() => router.replace('/para-ti'), e => setError(errorText(e)));
  }, [code, state]);
  return (
    <View style={{ flex: 1, justifyContent: 'center', padding: 28, gap: 16 }}>
      {error ? <><T>{error}</T><Button label="Volver" onPress={() => router.replace('/para-ti')} /></> : <Loading label="Conectando con Spotify" />}
    </View>
  );
}
