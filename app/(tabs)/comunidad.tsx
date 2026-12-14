import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { APPROVALS_NEEDED, social } from '../../src/lib/social';
import { useStore } from '../../src/lib/store';
import type { Contribution, Profile, Suggestion } from '../../src/lib/types.ts';
import { Avatar, Button, Empty, Field, Loading, Note, ReleaseRow, Segments, T, edition, errorText, notify } from '../../src/ui/kit';
import { useT } from '../../src/ui/theme';

type Tab = 'personas' | 'recibidas' | 'aportes';

export default function Comunidad() {
  const { profile } = useStore();
  const [tab, setTab] = useState<Tab>('personas');
  if (!social.example && !profile) {
    return (
      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center' }}>
        <Empty title="Mira qué escuchan los demás" body="Con una cuenta puedes visitar otras bibliotecas, recomendar compras y aportar discos al catálogo.">
          <Button label="Entrar o crear cuenta" onPress={() => router.push('/ajustes')} />
        </Empty>
      </ScrollView>
    );
  }
  return (
    <ScrollView contentContainerStyle={{ gap: 18, paddingTop: 4, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
      <Segments value={tab} onChange={setTab} options={[['personas', 'Personas'], ['recibidas', 'Para mí'], ['aportes', 'Aportes']]} />
      {social.example ? <Note icon="flask">Estás viendo una comunidad de ejemplo. Las personas reales aparecerán cuando la app esté conectada a su servidor.</Note> : null}
      {tab === 'personas' ? <Personas /> : tab === 'recibidas' ? <Recibidas /> : <Aportes />}
    </ScrollView>
  );
}

function useData<X>(fn: () => Promise<X>, deps: unknown[]) {
  const [data, setData] = useState<X | null>(null);
  const [error, setError] = useState('');
  const reload = useCallback(() => {
    let alive = true;
    setError('');
    fn().then(d => { if (alive) setData(d); }).catch(e => { if (alive) setError(errorText(e)); });
    return () => { alive = false; };
  }, deps);
  useFocusEffect(reload);
  return { data, error, reload };
}

function Personas() {
  const t = useT();
  const [q, setQ] = useState('');
  const { data, error } = useData<Profile[]>(() => social.profiles(q), [q]);
  return (
    <>
      <View style={{ paddingHorizontal: 20 }}><Field placeholder="Buscar por nombre" value={q} onChangeText={setQ} autoCapitalize="none" autoCorrect={false} /></View>
      {error ? <Note icon="alert-circle">{error}</Note> : !data ? <Loading label="Buscando personas" /> : !data.length ? <T soft style={{ textAlign: 'center', padding: 24 }}>No hay bibliotecas públicas con ese nombre.</T> : null}
      <View>
        {data?.map(p => (
          <Pressable key={p.id} accessibilityRole="button" onPress={() => router.push({ pathname: '/usuario/[id]', params: { id: p.id, name: p.username, bio: p.bio ?? '', city: p.city ?? '' } })}
            style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 20, paddingVertical: 10, opacity: pressed ? 0.6 : 1 })}>
            <Avatar name={p.username} size={52} />
            <View style={{ flex: 1 }}><T bold>{p.username}</T><T soft size={15} lines={1}>{[p.bio, p.city].filter(Boolean).join('. ') || 'Biblioteca pública'}</T></View>
            <Ionicons name="chevron-forward" size={20} color={t.soft} />
          </Pressable>
        ))}
      </View>
    </>
  );
}


function Recibidas() {
  const { add, has } = useStore();
  const { data, error, reload } = useData<Suggestion[]>(() => social.inbox(), []);
  const set = (id: string, s: 'saved' | 'dismissed') => void social.setSuggestion(id, s).then(reload).catch(e => notify('No se pudo guardar', errorText(e)));
  const shown = data?.filter(s => s.status !== 'dismissed');
  if (error) return <Note icon="alert-circle">{error}</Note>;
  if (!shown) return <Loading label="Abriendo tus recomendaciones" />;
  if (!shown.length) return <Empty title="Nada por ahora" body="Cuando alguien mire tu biblioteca y te recomiende un disco, aparecerá aquí." />;
  return (
    <View style={{ gap: 22 }}>
      {shown.map(s => (
        <View key={s.id} style={{ gap: 4 }}>
          <T style={{ paddingHorizontal: 20 }}><T bold>{s.from}</T>{s.message ? `: «${s.message}»` : ' te recomienda este disco'}</T>
          <ReleaseRow release={s.release} right={<View />} />
          <View style={{ flexDirection: 'row', gap: 10, paddingHorizontal: 20 }}>
            <Button kind="plain" label={s.status === 'saved' ? 'Guardado' : 'Lo quiero'} icon={s.status === 'saved' ? 'bookmark' : 'bookmark-outline'} disabled={s.status === 'saved'} onPress={() => set(s.id, 'saved')} style={{ flex: 1 }} />
            {has(s.release.id) ? null : <Button kind="plain" label="Ya lo tengo" onPress={() => { add(s.release); set(s.id, 'dismissed'); }} style={{ flex: 1 }} />}
          </View>
          <Button kind="plain" label="Descartar" onPress={() => set(s.id, 'dismissed')} style={{ marginHorizontal: 20, marginTop: 6, backgroundColor: 'transparent', minHeight: 40 }} />
        </View>
      ))}
    </View>
  );
}

const STATUS = { pending: 'En revisión', approved: 'En el catálogo', rejected: 'No confirmado' };
function Aportes() {
  const t = useT();
  const { data, error, reload } = useData<Contribution[]>(() => social.contributions(), []);
  const vote = (id: string, ok: boolean) => void social.vote(id, ok).then(reload).catch(e => notify('No se pudo guardar tu voto', errorText(e)));
  return (
    <>
      <View style={{ paddingHorizontal: 20, gap: 12 }}>
        <Button icon="create" label="Aportar un disco" onPress={() => router.push('/aportar')} />
        <T soft size={15}>{`Cada aporte entra al catálogo cuando ${APPROVALS_NEEDED} personas confirman que los datos son correctos.`}</T>
      </View>
      {error ? <Note icon="alert-circle">{error}</Note> : !data ? <Loading label="Cargando aportes" /> : !data.length ? <T soft style={{ textAlign: 'center', padding: 24 }}>No hay aportes por revisar.</T> : null}
      <View style={{ gap: 20 }}>
        {data?.map(c => (
          <View key={c.id} style={{ gap: 4 }}>
            <ReleaseRow release={c.release} detail={edition(c.release)} right={<View />} />
            <View style={{ paddingHorizontal: 20, gap: 8 }}>
              {c.release.notes ? <T size={15}>{c.release.notes}</T> : null}
              <T soft size={14}>{`${STATUS[c.status]}. Aportado por ${c.by}. ${c.approvals} de ${APPROVALS_NEEDED} confirmaciones.`}</T>
              {!c.mine && c.status === 'pending' ? (
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <Button kind={c.myVote === true ? 'main' : 'plain'} label="Es correcto" icon="checkmark" onPress={() => vote(c.id, true)} style={{ flex: 1 }} />
                  <Button kind="plain" label="Con errores" icon="close" onPress={() => vote(c.id, false)} style={[{ flex: 1 }, c.myVote === false && { borderWidth: 2, borderColor: t.accent }]} />
                </View>
              ) : null}
            </View>
          </View>
        ))}
      </View>
    </>
  );
}
