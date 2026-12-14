import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, Text, View, useWindowDimensions } from 'react-native';
import { useStore } from '../../src/lib/store';
import { hash, norm } from '../../src/lib/text.ts';
import type { LibraryItem } from '../../src/lib/types.ts';
import { Button, Empty, Field, Segments, Sleeve, T, openRelease } from '../../src/ui/kit';
import { SLEEVES, useT } from '../../src/ui/theme';

type View_ = 'lomos' | 'portadas';
type Sort = 'reciente' | 'artista' | 'anio';

export default function Biblioteca() {
  const t = useT();
  const { library, loadExamples, removeExamples } = useStore();
  const { width } = useWindowDimensions();
  const [view, setView] = useState<View_>('lomos');
  const [sort, setSort] = useState<Sort>('artista');
  const [q, setQ] = useState('');
  const items = useMemo(() => {
    const words = norm(q).split(' ').filter(Boolean);
    const found = library.filter(({ release: r }) => { const x = norm(`${r.artist} ${r.title} ${r.catno ?? ''} ${r.styles.join(' ')} ${r.year ?? ''} ${r.country ?? ''}`); return words.every(w => x.includes(w)); });
    const key = (s: string) => norm(s).replace(/^(the|los|las) /, '');
    if (sort === 'artista') found.sort((a, b) => key(a.release.artist).localeCompare(key(b.release.artist)) || (a.release.year ?? 0) - (b.release.year ?? 0));
    if (sort === 'anio') found.sort((a, b) => (a.release.year ?? 9999) - (b.release.year ?? 9999));
    return found;
  }, [library, q, sort]);

  if (!library.length) {
    return (
      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center' }}>
        <Empty title="Tu estante está vacío" body="Busca tus discos en el catálogo, lee su código de barras o importa tu colección de Discogs.">
          <Button icon="search" label="Buscar en el catálogo" onPress={() => router.navigate('/catalogo')} />
          <Button kind="plain" icon="download" label="Importar de Discogs" onPress={() => router.push('/ajustes')} />
          <Button kind="plain" label="Probar con discos de ejemplo" onPress={loadExamples} />
        </Empty>
      </ScrollView>
    );
  }

  const cols = Math.max(2, Math.floor(width / 170));
  const cell = (width - 40 - (cols - 1) * 14) / cols;
  const perShelf = Math.max(6, Math.floor((width - 40) / 38));
  const shelves: LibraryItem[][] = [];
  for (let i = 0; i < items.length; i += perShelf) shelves.push(items.slice(i, i + perShelf));
  const examples = library.some(i => i.release.source === 'ejemplo');
  const order: [Sort, string][] = [['artista', 'Artista'], ['anio', 'Año'], ['reciente', 'Recientes']];

  const header = (
    <View style={{ gap: 14, paddingTop: 4, paddingBottom: 16 }}>
      <View style={{ paddingHorizontal: 20 }}><Field placeholder="Buscar en tu biblioteca" value={q} onChangeText={setQ} clearButtonMode="while-editing" autoCorrect={false} /></View>
      <Segments value={view} onChange={setView} options={[['lomos', 'Lomos'], ['portadas', 'Portadas']]} />
      <View style={{ flexDirection: 'row', paddingHorizontal: 20, gap: 16, alignItems: 'center', flexWrap: 'wrap' }}>
        <T soft size={15} style={{ flexGrow: 1 }}>{items.length === 1 ? '1 disco' : `${items.length} discos`}</T>
        {order.map(([k, label]) => (
          <Pressable key={k} accessibilityRole="button" accessibilityLabel={`Ordenar por ${label}`} accessibilityState={{ selected: sort === k }} hitSlop={10} onPress={() => setSort(k)}>
            <T size={15} bold={sort === k} color={sort === k ? t.accent : t.soft}>{label}</T>
          </Pressable>
        ))}
      </View>
      {!items.length ? <T soft style={{ textAlign: 'center', padding: 24 }}>Nada en tu biblioteca calza con «{q}».</T> : null}
    </View>
  );
  const footer = examples ? <Button kind="plain" label="Quitar los discos de ejemplo" onPress={removeExamples} style={{ margin: 20 }} /> : <View style={{ height: 24 }} />;

  return view === 'lomos' ? (
    <FlatList key="lomos" data={shelves} keyExtractor={s => s[0]!.release.id} ListHeaderComponent={header} ListFooterComponent={footer} keyboardDismissMode="on-drag"
      renderItem={({ item }) => (
        <View style={{ marginBottom: 22 }}>
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', paddingHorizontal: 20, gap: 2 }}>{item.map(i => <Spine key={i.release.id} item={i} />)}</View>
          <View style={{ height: 10, backgroundColor: t.dark ? '#3A3F6B' : '#C9CDE4' }} />
        </View>
      )} />
  ) : (
    <FlatList key={`p${cols}`} data={items} numColumns={cols} keyExtractor={i => i.release.id} ListHeaderComponent={header} ListFooterComponent={footer} keyboardDismissMode="on-drag"
      columnWrapperStyle={{ gap: 14, paddingHorizontal: 20, marginBottom: 18 }}
      renderItem={({ item: { release: r } }) => (
        <Pressable accessibilityRole="button" onPress={() => openRelease(r)} style={{ width: cell, gap: 6 }}>
          <Sleeve release={r} size={cell} />
          <View><T bold size={15} lines={1}>{r.title}</T><T soft size={14} lines={1}>{r.artist}</T></View>
        </Pressable>
      )} />
  );
}

const SPINE = 216;
function Spine({ item: { release: r } }: { item: LibraryItem }) {
  const h = hash(r.artist + r.title);
  const [bg, ink] = SLEEVES[h % SLEEVES.length]!;
  const w = 30 + ((h >>> 4) % 4) * 2;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${r.title}, de ${r.artist}`} onPress={() => openRelease(r)}
      style={({ pressed }) => ({ width: w, height: SPINE, backgroundColor: bg, borderTopLeftRadius: 2, borderTopRightRadius: 2, overflow: 'hidden', marginBottom: pressed ? 10 : 0, borderRightWidth: 1, borderRightColor: '#00000026' })}>
      <View style={{ position: 'absolute', width: SPINE, height: w, left: (w - SPINE) / 2, top: (SPINE - w) / 2, transform: [{ rotate: '90deg' }], flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, gap: 8 }}>
        <Text numberOfLines={1} style={{ color: ink, fontSize: 13, fontWeight: '800', flexShrink: 1 }}>{r.title}</Text>
        <Text numberOfLines={1} style={{ color: ink, fontSize: 12, flexShrink: 1, marginLeft: 'auto' }}>{r.artist}</Text>
      </View>
    </Pressable>
  );
}
