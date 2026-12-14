import Ionicons from '@expo/vector-icons/Ionicons';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Linking, Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import { getDetails } from '../../src/lib/catalog';
import { buyLinks } from '../../src/lib/links.ts';
import { MOODS, suggestMoods } from '../../src/lib/moods.ts';
import { recall, remember, useStore } from '../../src/lib/store';
import type { Release } from '../../src/lib/types.ts';
import { Button, Chip, Empty, Field, Sleeve, T, Vinyl, confirm, edition, errorText, type IconName } from '../../src/ui/kit';
import { brand, useT } from '../../src/ui/theme';

const CONDITIONS = ['Sellado', 'Como nuevo', 'Muy bueno', 'Bueno', 'Regular', 'Gastado'];

export default function Disco() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const t = useT();
  const { library, add, remove, update, play } = useStore();
  const { width } = useWindowDimensions();
  const item = library.find(i => i.release.id === id);
  const [r, setR] = useState<Release | undefined>(recall(id) ?? item?.release);
  const [note, setNote] = useState('');
  const [played, setPlayed] = useState(false);
  const base = r ?? item?.release;

  useEffect(() => {
    let alive = true;
    const start = recall(id) ?? item?.release;
    if (start && !start.tracks?.length) {
      getDetails(start).then(full => {
        if (!alive) return;
        setR(full); remember(full);
      }).catch(e => { if (alive) setNote(errorText(e)); });
    }
    return () => { alive = false; };
  }, [id]);

  // Si el disco ya está guardado, conserva la ficha completa y propone emociones cuando aún no había estilos.
  const full = !!r?.tracks?.length;
  useEffect(() => {
    if (!item || !r || !full || item.release.tracks?.length) return;
    update(id, { release: r, moods: item.moods.length ? item.moods : suggestMoods(r) });
  }, [full, !!item]);

  if (!base) return <Empty title="No encontramos esta ficha" body="Vuelve atrás y búscala otra vez en el catálogo." />;
  const size = Math.min(width * 0.6, 300);
  const tags = [...new Set([...base.genres, ...base.styles])];

  return (
    <ScrollView contentContainerStyle={{ paddingBottom: 48 }} automaticallyAdjustKeyboardInsets>
      <View style={{ backgroundColor: brand.pink, paddingVertical: 26, paddingLeft: 20, overflow: 'hidden' }}>
        <View style={{ position: 'absolute', left: 20 + size * 0.5, top: 26 + size * 0.03 }}><Vinyl size={size * 0.94} color={brand.red} /></View>
        <Sleeve release={base} size={size} />
      </View>
      <View style={{ padding: 20, gap: 22 }}>
        <View style={{ gap: 4 }}>
          <T title size={30}>{base.title}</T>
          <T size={18} bold>{base.artist}</T>
          <T soft>{edition(base)}</T>
        </View>

        {item ? (
          <View style={{ gap: 8 }}>
            <Button icon={played ? 'checkmark' : 'play'} label={played ? 'Anotado' : 'Lo estoy escuchando'} disabled={played} onPress={() => { play(id); setPlayed(true); }} />
            <T soft size={15} style={{ textAlign: 'center' }}>{item.plays === 0 ? 'Aún sin escuchas anotadas' : item.plays === 1 ? '1 escucha' : `${item.plays} escuchas`}</T>
          </View>
        ) : <Button icon="add" label="Agregar a mi biblioteca" onPress={() => add(base)} />}

        {item ? (
          <>
            <View style={{ gap: 10 }}>
              <T bold>Emociones</T>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {MOODS.map(m => {
                  const on = item.moods.includes(m.id);
                  return <Chip key={m.id} label={m.label} icon={m.icon as IconName} on={on} onPress={() => update(id, { moods: on ? item.moods.filter(x => x !== m.id) : [...item.moods, m.id] })} />;
                })}
              </View>
              <T soft size={14}>Las propone la app según el estilo. Cámbialas a tu gusto: con ellas elige qué escuchar.</T>
            </View>
            <View style={{ gap: 10 }}>
              <T bold>Estado del vinilo</T>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {CONDITIONS.map(c => <Chip key={c} label={c} on={item.condition === c} onPress={() => update(id, { condition: item.condition === c ? undefined : c })} />)}
              </View>
            </View>
            <Notes key={id} value={item.notes ?? ''} onSave={notes => update(id, { notes: notes || undefined })} />
          </>
        ) : null}

        {tags.length ? <View style={{ gap: 4 }}><T bold>Género y estilo</T><T>{tags.join(', ')}</T></View> : null}
        {base.tracks?.length ? <View style={{ gap: 6 }}><T bold>Canciones</T>{base.tracks.map((x, i) => <T key={i} size={15}>{x}</T>)}</View> : null}
        {base.notes ? <View style={{ gap: 4 }}><T bold>Notas de la edición</T><T size={15}>{base.notes}</T></View> : null}
        {note ? <T soft size={15}>{`No pudimos traer más detalles. ${note}`}</T> : null}

        <View style={{ gap: 4 }}>
          <T bold>{item ? 'Buscar otra copia' : 'Dónde comprarlo'}</T>
          {buyLinks(base).map(l => (
            <Pressable key={l.store} accessibilityRole="link" onPress={() => void Linking.openURL(l.url)} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', minHeight: 56, gap: 12, opacity: pressed ? 0.6 : 1, borderBottomWidth: 1, borderBottomColor: t.line })}>
              <View style={{ flex: 1 }}><T bold color={t.accent}>{l.store}</T><T soft size={14}>{l.detail}</T></View>
              <Ionicons name="open-outline" size={20} color={t.accent} />
            </Pressable>
          ))}
        </View>
        {base.source === 'discogs' ? <T soft size={14}>Data provided by Discogs.</T> : null}
        {item ? <Button kind="danger" icon="trash" label="Quitar de mi biblioteca" onPress={() => confirm('¿Quitar este disco?', 'Se borran también sus escuchas, emociones y notas.', 'Quitar', () => remove(id))} /> : null}
      </View>
    </ScrollView>
  );
}

function Notes({ value, onSave }: { value: string; onSave: (v: string) => void }) {
  const [text, setText] = useState(value);
  return <Field label="Mis notas" hint="Solo las ves tú." multiline value={text} onChangeText={setText} onBlur={() => { if (text !== value) onSave(text.trim()); }} maxLength={2000} placeholder="Dónde lo compraste, qué prensaje es, un recuerdo" />;
}
