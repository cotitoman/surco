import { ResponseType, exchangeCodeAsync, useAuthRequest } from 'expo-auth-session';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Linking, Platform, Pressable, ScrollView, View } from 'react-native';
import { buyLinks } from '../../src/lib/links.ts';
import { aiAvailable, fromAI, fromLibrary, fromSpotify } from '../../src/lib/recommend';
import { SPOTIFY_SCOPES, disconnectSpotify, getClientId, playlistTracks, playlists, saveSpotify, spotifyConnected, spotifyDiscovery, spotifyRedirect, startSpotifyWeb, topTracks, type Range } from '../../src/lib/spotify';
import { load, save } from '../../src/lib/storage';
import { useStore } from '../../src/lib/store';
import type { Recommendation } from '../../src/lib/types.ts';
import { Button, Chip, ChipRow, Empty, Field, Loading, Note, Segments, Sleeve, T, edition, errorText, openRelease } from '../../src/ui/kit';
import { useT } from '../../src/ui/theme';

type Tab = 'biblioteca' | 'spotify';

export default function ParaTi() {
  const [tab, setTab] = useState<Tab>('biblioteca');
  return (
    <ScrollView contentContainerStyle={{ gap: 18, paddingTop: 4, paddingBottom: 40 }} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
      <Segments value={tab} onChange={setTab} options={[['biblioteca', 'Según tu biblioteca'], ['spotify', 'Según tu Spotify']]} />
      {tab === 'biblioteca' ? <DeBiblioteca /> : <DeSpotify />}
    </ScrollView>
  );
}

/** Guarda la última tanda para no repetir la consulta cada vez que se abre la pestaña. */
function useRecs(key: string) {
  const [recs, setRecs] = useState<Recommendation[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => { void load<Recommendation[] | null>(key, null).then(x => setRecs(r => r ?? x)); }, [key]);
  const run = async (fn: () => Promise<Recommendation[]>) => {
    setBusy(true); setError('');
    try { const r = await fn(); setRecs(r); void save(key, r); } catch (e) { setError(errorText(e)); }
    setBusy(false);
  };
  return { recs, busy, error, run };
}

function DeBiblioteca() {
  const { library, profile } = useStore();
  const { recs, busy, error, run } = useRecs('recs_lib');
  const [wish, setWish] = useState('');
  if (!library.length) {
    return <Empty title="Primero, tus discos" body="Con tu biblioteca cargada te sugerimos qué comprar y dónde."><Button label="Agregar discos" onPress={() => router.navigate('/catalogo')} /></Empty>;
  }
  const ai = aiAvailable();
  return (
    <>
      {ai && profile ? (
        <View style={{ paddingHorizontal: 20, gap: 12 }}>
          <Field label="¿Buscas algo en especial?" placeholder="Algo para domingos de lluvia, jazz chileno" value={wish} onChangeText={setWish} maxLength={300} />
          <Button icon="sparkles" label="Pedir ideas a la IA" busy={busy} onPress={() => void run(() => fromAI(library, wish))} />
        </View>
      ) : (
        <Note icon="sparkles" action={ai ? <Button label="Entrar o crear cuenta" onPress={() => router.push('/ajustes')} /> : undefined}>
          {ai ? 'Entra con tu cuenta para que la IA lea tu biblioteca y te proponga discos.' : 'La IA se activa cuando la app esté conectada a su servidor. Mientras tanto te sugerimos álbumes de tus artistas y estilos principales.'}
        </Note>
      )}
      <View style={{ paddingHorizontal: 20 }}>
        <Button kind={ai && profile ? 'plain' : 'main'} icon="albums" label={recs && !ai ? 'Buscar otra vez' : 'Más de lo que ya me gusta'} busy={busy} onPress={() => void run(() => fromLibrary(library))} />
      </View>
      <List recs={recs} busy={busy} error={error} empty="No encontramos vinilos nuevos para ti esta vez. Prueba después de agregar más discos." />
    </>
  );
}

function DeSpotify() {
  const t = useT();
  const { library } = useStore();
  const [client, setClient] = useState<string | null>(null);
  const [connected, setConnected] = useState(false);
  const [range, setRange] = useState<Range>('medium_term');
  const [lists, setLists] = useState<{ id: string; name: string }[]>([]);
  const [list, setList] = useState<string | null>(null);
  const [problem, setProblem] = useState('');
  const { recs, busy, error, run } = useRecs('recs_spotify');
  const redirectUri = spotifyRedirect();
  const [request, , prompt] = useAuthRequest({ clientId: client || 'pendiente', scopes: SPOTIFY_SCOPES, redirectUri, usePKCE: true, responseType: ResponseType.Code }, spotifyDiscovery);

  useEffect(() => { void getClientId().then(setClient); void spotifyConnected().then(setConnected); }, []);
  useEffect(() => { if (connected) playlists().then(setLists).catch(e => setProblem(errorText(e))); }, [connected]);

  const connect = async () => {
    setProblem('');
    try {
      if (Platform.OS === 'web') { if (request) await startSpotifyWeb(request); return; }
      const r = await prompt();
      if (r.type === 'success') {
        await saveSpotify(await exchangeCodeAsync({ clientId: client!, code: r.params.code!, redirectUri, extraParams: { code_verifier: request!.codeVerifier! } }, spotifyDiscovery));
        setConnected(true);
      } else if (r.type === 'error') setProblem('Spotify no autorizó la conexión. Revisa el Client ID y la dirección de retorno en Ajustes.');
    } catch (e) { setProblem(errorText(e)); }
  };

  if (client === null) return null;
  if (!client) {
    return (
      <Empty title="Falta conectar Spotify" body="Para leer tus canciones más escuchadas, la app necesita un identificador gratuito de Spotify. En Ajustes están los pasos.">
        <Button label="Ver los pasos" onPress={() => router.push('/ajustes')} />
      </Empty>
    );
  }
  if (!connected) {
    return (
      <Empty title="Tus canciones, en vinilo" body="Miramos tus canciones más escuchadas y tus playlists para encontrar los discos que las traen. No cambiamos nada en tu cuenta.">
        <Button icon="musical-notes" label="Conectar Spotify" disabled={!request} onPress={() => void connect()} />
        {problem ? <T color={t.danger} style={{ textAlign: 'center' }}>{problem}</T> : null}
      </Empty>
    );
  }
  const go = async () => {
    const top = await topTracks(range);
    return fromSpotify(library, list ? await playlistTracks(list) : top, top);
  };
  return (
    <>
      <ChipRow title="Tus más escuchadas de">
        {([['short_term', 'El último mes'], ['medium_term', 'Seis meses'], ['long_term', 'El último año']] as [Range, string][]).map(([k, l]) => <Chip key={k} label={l} on={range === k} onPress={() => setRange(k)} />)}
      </ChipRow>
      {lists.length ? (
        <ChipRow title="Mirar">
          <Chip label="Todo lo que escucho" on={!list} onPress={() => setList(null)} />
          {lists.map(p => <Chip key={p.id} label={p.name} on={list === p.id} onPress={() => setList(p.id)} />)}
        </ChipRow>
      ) : null}
      <View style={{ paddingHorizontal: 20, gap: 12 }}>
        <Button icon="disc" label="Buscar mis discos" busy={busy} onPress={() => void run(go)} />
        {problem ? <T color={t.danger}>{problem}</T> : null}
      </View>
      <List recs={recs} busy={busy} error={error} empty="No encontramos esos álbumes en vinilo, o ya los tienes todos." />
      <View style={{ paddingHorizontal: 20, gap: 8 }}>
        <T soft size={14}>Este cálculo se hace en tu teléfono. Spotify no permite entregar sus datos a una IA.</T>
        <Button kind="plain" label="Desconectar Spotify" onPress={() => void disconnectSpotify().then(() => setConnected(false))} />
      </View>
    </>
  );
}

function List({ recs, busy, error, empty }: { recs: Recommendation[] | null; busy: boolean; error: string; empty: string }) {
  if (busy) return <Loading label="Buscando discos que existan en vinilo. Puede tardar un minuto." />;
  if (error) return <Note icon="alert-circle">{error}</Note>;
  if (!recs) return null;
  if (!recs.length) return <T soft style={{ textAlign: 'center', padding: 24 }}>{empty}</T>;
  return <View style={{ gap: 26, paddingHorizontal: 20, paddingTop: 6 }}>{recs.map(r => <Rec key={r.release.id} rec={r} />)}</View>;
}

function Rec({ rec: { release: r, reason } }: { rec: Recommendation }) {
  const t = useT();
  return (
    <View style={{ flexDirection: 'row', gap: 14 }}>
      <Pressable accessibilityRole="button" accessibilityLabel={`Ver ${r.title}`} onPress={() => openRelease(r)}><Sleeve release={r} size={124} /></Pressable>
      <View style={{ flex: 1, gap: 3 }}>
        <T bold size={17} lines={2} style={{ lineHeight: 21 }}>{r.title}</T>
        <T lines={1}>{r.artist}</T>
        <T soft size={14} lines={1}>{edition(r)}</T>
        <T size={15}>{reason}</T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 16, paddingTop: 2 }}>
          {buyLinks(r).map(l => (
            <Pressable key={l.store} accessibilityRole="link" accessibilityLabel={`Comprar en ${l.store}`} onPress={() => void Linking.openURL(l.url)} style={{ minHeight: 40, justifyContent: 'center' }}>
              <T bold size={15} color={t.accent}>{l.store}</T>
            </Pressable>
          ))}
        </View>
      </View>
    </View>
  );
}
