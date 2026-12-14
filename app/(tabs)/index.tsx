import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MOODS } from '../../src/lib/moods.ts';
import { applyFilters, facets, pick, whyThis, type Filters } from '../../src/lib/picker.ts';
import { useStore } from '../../src/lib/store';
import { Button, Chip, ChipRow, Sleeve, T, Vinyl, openRelease, type IconName } from '../../src/ui/kit';
import { brand, useT } from '../../src/ui/theme';

export default function Escuchar() {
  const t = useT();
  const { library, play, loadExamples, ready } = useStore();
  const { top } = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [filters, setFilters] = useState<Filters>({});
  const [recent, setRecent] = useState<string[]>([]);
  const [playing, setPlaying] = useState<string | null>(null);
  const f = useMemo(() => facets(library), [library]);
  const options = useMemo(() => applyFilters(library, filters), [library, filters]);
  const currentId = recent[0];
  const current = options.find(i => i.release.id === currentId);

  const next = () => {
    const chosen = pick(options, recent.slice(0, Math.max(1, Math.min(8, options.length - 1))));
    if (chosen) { setPlaying(null); setRecent(r => [chosen.release.id, ...r.filter(x => x !== chosen.release.id)].slice(0, 12)); }
  };
  // Elige uno al abrir y cada vez que el actual deja de calzar con los filtros.
  useEffect(() => { if (!current && options.length) next(); }, [current, options]);

  const toggle = <K extends keyof Filters>(k: K, v: Filters[K]) => setFilters(x => ({ ...x, [k]: x[k] === v ? undefined : v }));
  const active = Object.values(filters).some(v => v !== undefined);
  const size = Math.min(width * 0.58, 290);

  return (
    <ScrollView contentContainerStyle={library.length ? { paddingBottom: 32 } : { flexGrow: 1 }} style={{ backgroundColor: t.bg }}>
      <View style={{ backgroundColor: t.hero, paddingTop: top + 18, paddingBottom: 26, paddingHorizontal: 20, gap: 18, overflow: 'hidden', flexGrow: library.length ? 0 : 1 }}>
        <T title size={36} color={brand.white}>¿Qué ponemos?</T>
        {current ? (
          <>
            <Pressable accessibilityRole="button" accessibilityLabel={`Ver ficha de ${current.release.title}`} onPress={() => openRelease(current.release)} style={{ height: size, justifyContent: 'center' }}>
              <View style={{ position: 'absolute', left: size * 0.5 }}><Vinyl size={size * 0.94} /></View>
              <View style={{ width: size, boxShadow: '6px 8px 0 #0000002E' }}><Sleeve release={current.release} size={size} /></View>
            </Pressable>
            <View style={{ gap: 2 }}>
              <T title size={25} lines={2} color={brand.white}>{current.release.title}</T>
              <T size={17} lines={1} color={brand.white}>{[current.release.artist, current.release.year].filter(Boolean).join(', ')}</T>
              <T size={15} color="#DDE2FF" style={{ marginTop: 4 }}>{playing === currentId ? 'Anotado. ¡A escuchar!' : whyThis(current)}</T>
            </View>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Button kind="yellow" icon={playing === currentId ? 'checkmark' : 'play'} label={playing === currentId ? 'Sonando' : 'Lo pongo'} disabled={playing === currentId}
                onPress={() => { play(current.release.id); setPlaying(current.release.id); }} style={{ flex: 1 }} />
              <Button kind="ghost" icon="shuffle" label="Otro" onPress={next} disabled={options.length < 2} style={{ flex: 1 }} />
            </View>
          </>
        ) : library.length ? (
          <View style={{ minHeight: size, justifyContent: 'center', gap: 14 }}>
            <T size={18} color={brand.white}>Ningún disco de tu biblioteca calza con todo eso a la vez.</T>
            <Button kind="yellow" label="Quitar filtros" onPress={() => setFilters({})} />
          </View>
        ) : ready ? (
          <>
            <View style={{ flex: 1, minHeight: size * 1.5, justifyContent: 'flex-end', paddingBottom: 10 }}>
              <View style={{ position: 'absolute', right: -size * 0.55, top: 0 }}><Vinyl size={size * 1.5} /></View>
              <T size={18} color={brand.white} style={{ maxWidth: 320 }}>Agrega tus vinilos y esta pantalla elegirá cuál escuchar según tu ánimo.</T>
            </View>
            <Button kind="yellow" icon="add" label="Agregar mis discos" onPress={() => router.navigate('/catalogo')} />
            <Button kind="ghost" label="Probar con 12 discos de ejemplo" onPress={loadExamples} />
          </>
        ) : <View style={{ height: size }} />}
      </View>

      {library.length ? (
        <View style={{ paddingTop: 22, gap: 20 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 20, minHeight: 24 }}>
            <T soft size={15}>{options.length === 1 ? '1 disco posible' : `${options.length} discos posibles`}</T>
            {active ? <Pressable accessibilityRole="button" hitSlop={12} onPress={() => setFilters({})}><T bold size={15} color={t.accent}>Quitar filtros</T></Pressable> : null}
          </View>
          <ChipRow title="¿Cómo te sientes?">
            {MOODS.map(m => <Chip key={m.id} label={m.label} icon={m.icon as IconName} on={filters.mood === m.id} onPress={() => toggle('mood', m.id)} />)}
          </ChipRow>
          {f.styles.length ? <ChipRow title="Estilo">{f.styles.slice(0, 40).map(x => <Chip key={x} label={x} on={filters.style === x} onPress={() => toggle('style', x)} />)}</ChipRow> : null}
          <ChipRow title="Artista">{f.artists.slice(0, 60).map(x => <Chip key={x} label={x} on={filters.artist === x} onPress={() => toggle('artist', x)} />)}</ChipRow>
          {f.decades.length ? <ChipRow title="Década">{f.decades.map(x => <Chip key={x} label={x < 2000 ? `Los ${x % 100}` : `${x}`} on={filters.decade === x} onPress={() => toggle('decade', x)} />)}</ChipRow> : null}
        </View>
      ) : null}
    </ScrollView>
  );
}
