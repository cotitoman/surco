import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import { searchCatalog } from '../../src/lib/catalog';
import { facets } from '../../src/lib/picker.ts';
import { social } from '../../src/lib/social';
import { useStore } from '../../src/lib/store';
import { albumKey, norm } from '../../src/lib/text.ts';
import type { LibraryItem, Release } from '../../src/lib/types.ts';
import { Avatar, Button, Field, Loading, Note, ReleaseRow, Sleeve, T, errorText, openRelease } from '../../src/ui/kit';
import { brand } from '../../src/ui/theme';

export default function Usuario() {
  const { id, name, bio, city } = useLocalSearchParams<{ id: string; name: string; bio?: string; city?: string }>();
  const { library } = useStore();
  const { width } = useWindowDimensions();
  const [items, setItems] = useState<LibraryItem[] | null>(null);
  const [error, setError] = useState('');
  const [choosing, setChoosing] = useState(false);
  useEffect(() => { social.library(id).then(setItems).catch(e => setError(errorText(e))); }, [id]);

  const mine = new Set(library.map(i => albumKey(i.release.artist, i.release.title)));
  const common = items?.filter(i => mine.has(albumKey(i.release.artist, i.release.title))).length ?? 0;
  const styles = items ? facets(items).styles.slice(0, 4) : [];
  const cols = Math.max(3, Math.floor(width / 140));
  const cell = (width - 40 - (cols - 1) * 10) / cols;

  return (
    <ScrollView contentContainerStyle={{ paddingBottom: 48, gap: 20 }} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
      <View style={{ backgroundColor: brand.yellow, padding: 20, gap: 14 }}>
        <View style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}>
          <View style={{ borderRadius: 40, borderWidth: 3, borderColor: brand.white }}><Avatar name={name || '?'} size={68} /></View>
          <View style={{ flex: 1 }}>
            <T title size={28} color={brand.ink} lines={1}>{name}</T>
            <T size={15} color={brand.ink}>{[bio, city].filter(Boolean).join('. ')}</T>
          </View>
        </View>
        {items ? <T color={brand.ink}>{`${items.length === 1 ? '1 disco' : `${items.length} discos`}${common ? `, ${common} en común contigo` : ''}${styles.length ? `. Escucha ${styles.join(', ')}.` : '.'}`}</T> : null}
      </View>
      {items ? (
        <View style={{ paddingHorizontal: 20 }}>
          {choosing ? null : <Button icon="gift" label="Recomendarle un disco" onPress={() => setChoosing(true)} />}
        </View>
      ) : null}
      {choosing && items ? <Recomendar to={id} name={name} theirs={items} onDone={() => setChoosing(false)} /> : null}
      {error ? <Note icon="alert-circle">{error}</Note> : !items ? <Loading label="Abriendo su biblioteca" /> : !items.length ? <T soft style={{ textAlign: 'center', padding: 24 }}>Todavía no tiene discos a la vista.</T> : (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, paddingHorizontal: 20 }}>
          {items.slice(0, 300).map(({ release: r }) => (
            <Pressable key={r.id} accessibilityRole="button" onPress={() => openRelease(r)} style={{ width: cell, gap: 4, marginBottom: 6 }}>
              <Sleeve release={r} size={cell} />
              <T bold size={14} lines={1}>{r.title}</T><T soft size={14} lines={1}>{r.artist}</T>
            </Pressable>
          ))}
        </View>
      )}
    </ScrollView>
  );
}

function Recomendar({ to, name, theirs, onDone }: { to: string; name: string; theirs: LibraryItem[]; onDone: () => void }) {
  const { library } = useStore();
  const [q, setQ] = useState('');
  const [found, setFound] = useState<Release[]>([]);
  const [chosen, setChosen] = useState<Release | null>(null);
  const [message, setMessage] = useState('');
  const [state, setState] = useState<'idle' | 'busy' | 'sent'>('idle');
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    const words = norm(q).split(' ').filter(Boolean);
    if (!words.length) { setFound([]); setSearching(false); return; }
    const own = library.map(i => i.release).filter(r => { const t = norm(`${r.artist} ${r.title}`); return words.every(w => t.includes(w)); });
    setFound(own.slice(0, 5)); setError(''); setSearching(true);
    const h = setTimeout(() => {
      searchCatalog({ q }).then(p => { if (alive) setFound([...own.slice(0, 5), ...p.results.filter(r => !own.some(o => o.id === r.id))].slice(0, 15)); })
        .catch(e => { if (alive) setError(errorText(e)); }).finally(() => { if (alive) setSearching(false); });
    }, 600);
    return () => { alive = false; clearTimeout(h); };
  }, [q]);

  const send = async () => {
    setState('busy'); setError('');
    try { await social.suggest(to, chosen!, message.trim()); setState('sent'); } catch (e) { setError(errorText(e)); setState('idle'); }
  };
  if (state === 'sent') {
    return <Note icon="checkmark-circle" action={<Button kind="plain" label="Listo" onPress={onDone} />}>{social.example ? `Así se envía una recomendación. ${name} es un perfil de ejemplo, por eso no llegó a nadie.` : `${name} verá tu recomendación de «${chosen!.title}» con los enlaces para comprarlo.`}</Note>;
  }
  if (chosen) {
    const has = theirs.some(i => albumKey(i.release.artist, i.release.title) === albumKey(chosen.artist, chosen.title));
    return (
      <View style={{ gap: 12 }}>
        <ReleaseRow release={chosen} right={<View />} />
        {has ? <Note icon="alert-circle">{`${name} ya tiene este álbum, quizás en otra edición.`}</Note> : null}
        <View style={{ paddingHorizontal: 20, gap: 12 }}>
          <Field label="Cuéntale por qué (opcional)" value={message} onChangeText={setMessage} maxLength={280} multiline />
          {error ? <T>{error}</T> : null}
          <Button label={`Recomendar a ${name}`} busy={state === 'busy'} onPress={() => void send()} />
          <Button kind="plain" label="Elegir otro" onPress={() => setChosen(null)} />
        </View>
      </View>
    );
  }
  return (
    <View style={{ gap: 6 }}>
      <View style={{ paddingHorizontal: 20 }}><Field label="¿Qué disco le recomiendas?" placeholder="Artista o álbum" value={q} onChangeText={setQ} autoFocus autoCorrect={false} /></View>
      {found.map(r => <ReleaseRow key={r.id} release={r} right={<Button kind="plain" label="Elegir" onPress={() => setChosen(r)} />} />)}
      {searching ? <Loading label="Buscando" /> : null}
      {error ? <T style={{ paddingHorizontal: 20 }}>{error}</T> : null}
      <Button kind="plain" label="Cancelar" onPress={onDone} style={{ marginHorizontal: 20 }} />
    </View>
  );
}
