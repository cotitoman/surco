import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { APPROVALS_NEEDED, social, type Photo } from '../src/lib/social';
import { useStore } from '../src/lib/store';
import type { Release } from '../src/lib/types.ts';
import { Button, Chip, Empty, Field, T, errorText } from '../src/ui/kit';
import { useT } from '../src/ui/theme';

const FORMATS = ['LP', '2×LP', 'EP', 'Single', 'Flexi', '78 RPM'];
const split = (s: string) => s.split(',').map(x => x.trim()).filter(Boolean).slice(0, 10);

export default function Aportar() {
  const t = useT();
  const { profile, add } = useStore();
  const [f, setF] = useState({ artist: '', title: '', year: '', country: 'Chile', label: '', catno: '', genres: '', styles: '', barcode: '', tracks: '', notes: '' });
  const [format, setFormat] = useState('LP');
  const [photo, setPhoto] = useState<Photo>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState<Release | null>(null);
  const bind = (k: keyof typeof f) => ({ value: f[k], onChangeText: (v: string) => setF(x => ({ ...x, [k]: v })) });

  if (!social.example && !profile) {
    return <Empty title="Necesitas una cuenta" body="Así las demás personas saben quién aportó cada disco."><Button label="Entrar o crear cuenta" onPress={() => router.replace('/ajustes')} /></Empty>;
  }
  if (done) {
    return (
      <Empty title="¡Gracias por el aporte!" body={`Quedará en el catálogo cuando ${APPROVALS_NEEDED} personas confirmen los datos. Puedes seguirlo en Comunidad, Aportes.`}>
        <Button icon="add" label="Agregarlo a mi biblioteca" onPress={() => { add(done); router.back(); }} />
        <Button kind="plain" label="Cerrar" onPress={() => router.back()} />
      </Empty>
    );
  }
  const year = parseInt(f.year, 10);
  const badYear = !!f.year && !(year >= 1890 && year <= new Date().getFullYear() + 1);
  const missing = !f.artist.trim() || !f.title.trim() || !f.country.trim() || !f.genres.trim();

  const send = async () => {
    if (missing || badYear) { setError(badYear ? 'Revisa el año: debe tener cuatro cifras.' : 'Completa artista, título, país y género.'); return; }
    setBusy(true); setError('');
    const opt = (s: string) => s.trim() || undefined;
    const release: Release = {
      id: `propio:${Date.now()}`, artist: f.artist.trim(), title: f.title.trim(), year: year || undefined, country: opt(f.country), label: opt(f.label),
      catno: opt(f.catno), format, genres: split(f.genres), styles: split(f.styles), barcode: opt(f.barcode.replace(/\D/g, '')),
      tracks: f.tracks.split('\n').map(x => x.trim()).filter(Boolean).slice(0, 80), notes: opt(f.notes), source: 'comunidad',
    };
    try { await social.contribute(release, photo); setDone(release); } catch (e) { setError(errorText(e)); }
    setBusy(false);
  };
  const choose = async () => {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.6, base64: true });
    const a = r.canceled ? null : r.assets[0];
    if (a) setPhoto({ uri: a.uri, base64: a.base64, mime: a.mimeType });
  };

  return (
    <ScrollView contentContainerStyle={{ padding: 20, gap: 18, paddingBottom: 60 }} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
      <T soft>Copia los datos tal como aparecen en la carátula y el sello.</T>
      <View style={{ flexDirection: 'row', gap: 16, alignItems: 'center' }}>
        {photo ? <Image source={photo.uri} accessibilityLabel="Foto elegida" style={{ width: 96, height: 96, borderRadius: 3 }} /> : <View style={{ width: 96, height: 96, borderRadius: 3, backgroundColor: t.card }} />}
        <View style={{ flex: 1, gap: 6 }}><Button kind="plain" icon="image" label={photo ? 'Cambiar foto' : 'Agregar foto'} onPress={() => void choose()} /><T soft size={14}>Usa una foto tomada por ti.</T></View>
      </View>
      <Field label="Artista" {...bind('artist')} maxLength={200} />
      <Field label="Título" hint="En singles, escribe los dos lados: Lado A / Lado B." {...bind('title')} maxLength={200} />
      <View style={{ gap: 8 }}>
        <T bold size={15}>Formato</T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{FORMATS.map(x => <Chip key={x} label={x} on={format === x} onPress={() => setFormat(x)} />)}</View>
      </View>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <View style={{ flex: 1 }}><Field label="Año" keyboardType="number-pad" maxLength={4} {...bind('year')} /></View>
        <View style={{ flex: 2 }}><Field label="País" {...bind('country')} maxLength={60} /></View>
      </View>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <View style={{ flex: 1 }}><Field label="Sello" placeholder="Odeon" {...bind('label')} maxLength={100} /></View>
        <View style={{ flex: 1 }}><Field label="Número" placeholder="LDC 36585" autoCapitalize="characters" autoCorrect={false} {...bind('catno')} maxLength={60} /></View>
      </View>
      <Field label="Género" placeholder="Rock, Folk" hint="Separa con comas." {...bind('genres')} maxLength={200} />
      <Field label="Estilo" placeholder="Beat, Nueva Canción" hint="De aquí salen las emociones sugeridas." {...bind('styles')} maxLength={200} />
      <Field label="Canciones" placeholder="Una por línea" multiline {...bind('tracks')} maxLength={4000} />
      <Field label="Código de barras" keyboardType="number-pad" {...bind('barcode')} maxLength={20} />
      <Field label="Detalles de la edición" placeholder="Mono o estéreo, matriz, color del sello, diferencias en la carátula" multiline {...bind('notes')} maxLength={1200} />
      {error ? <T color={t.danger}>{error}</T> : null}
      <Button label="Enviar aporte" busy={busy} onPress={() => void send()} />
    </ScrollView>
  );
}
