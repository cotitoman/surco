import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, Pressable, View } from 'react-native';
import { BEATLES_CHILE } from '../../src/data/beatlesChile.ts';
import { discogsMode, searchBeatlesChile, searchCatalog } from '../../src/lib/catalog';
import { social } from '../../src/lib/social';
import type { Release } from '../../src/lib/types.ts';
import { Button, Chip, Field, Loading, Note, ReleaseRow, T, errorText } from '../../src/ui/kit';
import { brand, useT } from '../../src/ui/theme';

export default function Catalogo() {
  const t = useT();
  const { barcode } = useLocalSearchParams<{ barcode?: string }>();
  const [q, setQ] = useState('');
  const [chile, setChile] = useState(false);
  const [results, setResults] = useState<Release[] | null>(null);
  const [info, setInfo] = useState<{ more: boolean; from: string; page: number }>({ more: false, from: '', page: 0 });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const run = useRef(0);

  const search = useCallback(async (text: string, onlyChile: boolean, page: number) => {
    const id = ++run.current;
    if (!text.trim()) { setResults(null); setBusy(false); setError(''); return; }
    const code = text.replace(/[\s-]/g, '');
    const isCode = /^\d{8,14}$/.test(code);
    setBusy(true); setError('');
    if (page === 1) setResults(null);
    const [main, own] = await Promise.allSettled([
      searchCatalog({ ...(isCode ? { barcode: code } : { q: text }), country: onlyChile ? 'Chile' : undefined, page }),
      page === 1 ? social.searchCommunity(text) : Promise.resolve([]),
    ]);
    if (id !== run.current) return;
    const local = page === 1 ? [...(own.status === 'fulfilled' ? own.value : []).filter(r => !onlyChile || r.country === 'Chile'), ...searchBeatlesChile(text)] : [];
    const found = main.status === 'fulfilled' ? main.value.results : [];
    setResults(prev => {
      const all = [...(page === 1 ? local : prev ?? []), ...found];
      return all.filter((r, i) => all.findIndex(x => x.id === r.id) === i);
    });
    if (main.status === 'fulfilled') setInfo({ more: main.value.more, from: main.value.from, page });
    else { setError(errorText(main.reason)); setInfo(i => ({ ...i, more: false })); }
    setBusy(false);
  }, []);

  useEffect(() => { const h = setTimeout(() => void search(q, chile, 1), 500); return () => clearTimeout(h); }, [q, chile, search]);
  useEffect(() => { if (barcode) setQ(barcode); }, [barcode]);

  const header = (
    <View style={{ gap: 14, paddingTop: 4, paddingBottom: 8 }}>
      <View style={{ flexDirection: 'row', gap: 10, paddingHorizontal: 20 }}>
        <View style={{ flex: 1 }}><Field placeholder="Artista, álbum, número o código" value={q} onChangeText={setQ} autoCorrect={false} returnKeyType="search" clearButtonMode="while-editing" /></View>
        <Pressable accessibilityRole="button" accessibilityLabel="Leer código de barras" onPress={() => router.push('/escanear')}
          style={{ width: 48, height: 48, borderRadius: 12, backgroundColor: t.accent, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="barcode-outline" size={26} color={t.onAccent} />
        </Pressable>
      </View>
      {q ? <View style={{ flexDirection: 'row', paddingHorizontal: 20 }}><Chip label="Solo ediciones chilenas" on={chile} onPress={() => setChile(c => !c)} /></View> : null}
      {error ? <Note icon="cloud-offline" action={<Button kind="plain" label="Reintentar" onPress={() => void search(q, chile, 1)} style={{ backgroundColor: t.bg }} />}>{error}</Note> : null}
    </View>
  );

  return (
    <FlatList data={results ?? []} keyExtractor={r => r.id} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"
      ListHeaderComponent={header} renderItem={({ item }) => <ReleaseRow release={item} />}
      ListEmptyComponent={busy ? <Loading label="Buscando en el catálogo" /> : results ? (error ? undefined : (
        <View style={{ padding: 24, gap: 14, alignItems: 'center' }}>
          <T title size={22} style={{ textAlign: 'center' }}>No apareció ese disco</T>
          <T soft style={{ textAlign: 'center' }}>Prueba con menos palabras o apórtalo tú: cuando otras personas lo confirmen, quedará en el catálogo para todos.</T>
          <Button icon="create" label="Aportar este disco" onPress={() => router.push('/aportar')} />
        </View>
      )) : <Inicio />}
      ListFooterComponent={results?.length ? (
        <View style={{ padding: 20, gap: 14, alignItems: 'center' }}>
          {info.more ? <Button kind="plain" label="Ver más" busy={busy} onPress={() => void search(q, chile, info.page + 1)} /> : busy ? <Loading label="Buscando en el catálogo" /> : null}
          <T soft size={14} style={{ textAlign: 'center' }}>{info.from === 'Discogs' ? 'Data provided by Discogs.' : 'Datos de MusicBrainz. Portadas de Cover Art Archive.'}</T>
        </View>
      ) : undefined} />
  );
}

function Inicio() {
  const t = useT();
  return (
    <View style={{ gap: 18, paddingTop: 6 }}>
      <Pressable accessibilityRole="button" onPress={() => router.push('/beatles-chile')} style={({ pressed }) => ({ backgroundColor: brand.red, padding: 20, gap: 8, opacity: pressed ? 0.9 : 1, overflow: 'hidden', minHeight: 168, justifyContent: 'flex-end' })}>
        <View style={{ position: 'absolute', right: -30, top: -50, width: 190, height: 190, borderRadius: 95, backgroundColor: '#1D46B8' }} />
        <View style={{ position: 'absolute', right: 34, top: 14 }}><Ionicons name="star" size={62} color={brand.white} /></View>
        <T title size={29} color={brand.white} style={{ maxWidth: 250 }}>Los Beatles en Chile</T>
        <T color={brand.white} style={{ maxWidth: 290 }}>{`${BEATLES_CHILE.length} ediciones chilenas catalogadas. Marca las que tienes.`}</T>
      </Pressable>
      {discogsMode() ? null : (
        <Note icon="key" action={<Button label="Conectar Discogs" onPress={() => router.push('/ajustes')} />}>
          Ahora buscas en MusicBrainz, que es abierto. Conecta tu cuenta de Discogs para usar su catálogo completo, con muchas más ediciones en vinilo.
        </Note>
      )}
      <Pressable accessibilityRole="button" onPress={() => router.push('/aportar')} style={{ flexDirection: 'row', gap: 14, alignItems: 'center', paddingHorizontal: 20, minHeight: 56 }}>
        <Ionicons name="create-outline" size={26} color={t.accent} />
        <View style={{ flex: 1 }}><T bold>¿Tienes un disco que no aparece?</T><T soft size={15}>Catalógalo con sus características</T></View>
        <Ionicons name="chevron-forward" size={20} color={t.soft} />
      </Pressable>
    </View>
  );
}
