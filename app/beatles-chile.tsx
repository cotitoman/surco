import { useCallback, useEffect, useMemo, useState } from 'react';
import { FlatList, View } from 'react-native';
import { BEATLES_CHILE } from '../src/data/beatlesChile.ts';
import { beatlesChileLive, discogsMode } from '../src/lib/catalog';
import { mergeChile, ownsChile } from '../src/lib/chile.ts';
import { social } from '../src/lib/social';
import { load, save } from '../src/lib/storage';
import { useStore } from '../src/lib/store';
import type { Release } from '../src/lib/types.ts';
import { Chip, Note, ReleaseRow, T, errorText } from '../src/ui/kit';
import { brand } from '../src/ui/theme';

type Kind = 'todas' | 'LP' | 'EP' | 'Single' | 'faltan';

export default function BeatlesChile() {
  const { library } = useStore();
  const [live, setLive] = useState<Release[]>([]);
  const [extra, setExtra] = useState<Release[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [kind, setKind] = useState<Kind>('todas');

  const refresh = useCallback(async () => {
    setBusy(true); setError('');
    social.searchCommunity('beatles chile').then(setExtra).catch(() => {});
    if (discogsMode()) {
      setLive(await load<Release[]>('beatles_chile', []));
      try { const r = await beatlesChileLive(); setLive(r); void save('beatles_chile', r); } catch (e) { if (discogsMode()) setError(errorText(e)); }
    }
    setBusy(false);
  }, []);
  useEffect(() => { void refresh(); }, [refresh]);

  const all = useMemo(() => mergeChile(BEATLES_CHILE, live, extra), [live, extra]);
  const owned = useMemo(() => new Set(all.filter(r => ownsChile(library, r)).map(r => r.id)), [all, library]);
  const shown = all.filter(r => kind === 'todas' || (kind === 'faltan' ? !owned.has(r.id) : (r.format ?? '').includes(kind)));
  const pct = all.length ? (owned.size / all.length) * 100 : 0;

  return (
    <FlatList data={shown} keyExtractor={r => r.id} refreshing={busy} onRefresh={refresh} contentContainerStyle={{ paddingBottom: 32 }}
      ListHeaderComponent={
        <View style={{ gap: 16, paddingBottom: 10 }}>
          <View style={{ backgroundColor: brand.red, padding: 20, gap: 12 }}>
            <T title size={32} color={brand.white}>Los Beatles en Chile</T>
            <T color={brand.white}>{`Tienes ${owned.size} de ${all.length} ediciones`}</T>
            <View accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: all.length, now: owned.size }} style={{ height: 12, borderRadius: 6, backgroundColor: '#FFFFFF44', overflow: 'hidden' }}>
              <View style={{ width: `${pct}%`, minWidth: owned.size ? 12 : 0, height: 12, borderRadius: 6, backgroundColor: brand.white }} />
            </View>
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: 20 }}>
            {([['todas', 'Todas'], ['LP', 'LP'], ['EP', 'EP'], ['Single', 'Singles'], ['faltan', 'Me faltan']] as [Kind, string][]).map(([k, l]) => <Chip key={k} label={l} on={kind === k} onPress={() => setKind(k)} />)}
          </View>
          {error ? <Note icon="cloud-offline">{`${error} Mientras tanto ves la lista guardada.`}</Note>
            : discogsMode() ? null : <Note>Esta lista viene de Beatles Bible, Discoteca Nacional Chile y fichas de Discogs. Al conectar Discogs en Ajustes se suman todas las variantes y reediciones chilenas que estén allí.</Note>}
        </View>
      }
      renderItem={({ item }) => <ReleaseRow release={item} owned={owned.has(item.id)} />} />
  );
}
