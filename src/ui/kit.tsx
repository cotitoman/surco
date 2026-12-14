import { useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, Alert, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type StyleProp, type TextInputProps, type TextStyle, type ViewStyle } from 'react-native';
import { Image } from 'expo-image';
import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import type { Release } from '../lib/types.ts';
import { hash } from '../lib/text.ts';
import { remember, useStore } from '../lib/store';
import { SLEEVES, TITLE, brand, useT } from './theme';

export type IconName = keyof typeof Ionicons.glyphMap;

export function T({ children, style, soft, bold, size = 16, title, lines, color, selectable }: {
  children: ReactNode; style?: StyleProp<TextStyle>; soft?: boolean; bold?: boolean; size?: number; title?: boolean; lines?: number; color?: string; selectable?: boolean;
}) {
  const t = useT();
  return (
    <Text selectable={selectable} numberOfLines={lines} accessibilityRole={title ? 'header' : undefined} style={[
      { color: color ?? (soft ? t.soft : t.ink), fontSize: size, lineHeight: Math.round(size * (title ? 1.12 : 1.4)), fontWeight: bold ? '700' : '400' },
      title && { fontFamily: TITLE, fontWeight: '400' }, style]}>{children}</Text>
  );
}

export function Button({ label, onPress, kind = 'main', icon, busy, disabled, style }: {
  label: string; onPress: () => void; kind?: 'main' | 'plain' | 'yellow' | 'ghost' | 'danger'; icon?: IconName; busy?: boolean; disabled?: boolean; style?: StyleProp<ViewStyle>;
}) {
  const t = useT();
  const bg = { main: t.accent, plain: t.card, yellow: brand.yellow, ghost: 'transparent', danger: t.card }[kind];
  const fg = { main: t.onAccent, plain: t.ink, yellow: brand.ink, ghost: brand.white, danger: t.danger }[kind];
  const off = busy || disabled;
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ disabled: !!off, busy: !!busy }} disabled={off} onPress={onPress}
      style={({ pressed }) => [s.button, { backgroundColor: bg, opacity: disabled ? 0.45 : pressed ? 0.75 : 1 }, kind === 'ghost' && { borderWidth: 1.5, borderColor: '#FFFFFF88' }, style]}>
      {busy ? <ActivityIndicator color={fg} /> : icon ? <Ionicons name={icon} size={19} color={fg} /> : null}
      <Text style={{ color: fg, fontSize: 16, fontWeight: '700' }}>{label}</Text>
    </Pressable>
  );
}

export function Chip({ label, on, onPress, icon }: { label: string; on?: boolean; onPress: () => void; icon?: IconName }) {
  const t = useT();
  const fg = on ? t.onAccent : t.ink;
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: !!on }} onPress={onPress} hitSlop={3}
      style={[s.chip, { backgroundColor: on ? t.accent : t.card }]}>
      {icon ? <Ionicons name={icon} size={16} color={fg} /> : null}
      <Text style={{ color: fg, fontSize: 15, fontWeight: '600' }}>{label}</Text>
    </Pressable>
  );
}

export function ChipRow({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={{ gap: 8 }}>
      <T bold size={15} style={{ paddingHorizontal: 20 }}>{title}</T>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 20 }}>{children}</ScrollView>
    </View>
  );
}

export function Segments<K extends string>({ value, options, onChange }: { value: K; options: [K, string][]; onChange: (k: K) => void }) {
  const t = useT();
  return (
    <View style={[s.segments, { backgroundColor: t.card }]}>
      {options.map(([k, label]) => (
        <Pressable key={k} accessibilityRole="tab" accessibilityState={{ selected: k === value }} onPress={() => onChange(k)}
          style={[s.segment, k === value && { backgroundColor: t.accent }]}>
          <Text numberOfLines={1} style={{ color: k === value ? t.onAccent : t.ink, fontSize: 15, fontWeight: '600' }}>{label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

export function Field({ label, hint, style, ...p }: TextInputProps & { label?: string; hint?: string }) {
  const t = useT();
  return (
    <View style={{ gap: 6, flexShrink: 1 }}>
      {label ? <T bold size={15}>{label}</T> : null}
      <TextInput accessibilityLabel={label ?? p.placeholder} placeholderTextColor={t.soft} {...p}
        style={[s.input, { color: t.ink, backgroundColor: t.card }, p.multiline && { minHeight: 96, paddingTop: 12, textAlignVertical: 'top' }, style]} />
      {hint ? <T soft size={14}>{hint}</T> : null}
    </View>
  );
}

export function Note({ children, icon = 'information-circle', action }: { children: ReactNode; icon?: IconName; action?: ReactNode }) {
  const t = useT();
  return (
    <View style={[s.note, { backgroundColor: t.card }]}>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Ionicons name={icon} size={20} color={t.accent} style={{ marginTop: 1 }} />
        <T size={15} style={{ flex: 1 }}>{children}</T>
      </View>
      {action}
    </View>
  );
}

export function Empty({ title, body, children }: { title: string; body: string; children?: ReactNode }) {
  return (
    <View style={{ alignItems: 'center', padding: 28, gap: 12 }}>
      <Vinyl size={132} color={brand.pink} />
      <T title size={26} style={{ textAlign: 'center', marginTop: 8 }}>{title}</T>
      <T soft style={{ textAlign: 'center', maxWidth: 320 }}>{body}</T>
      {children}
    </View>
  );
}

export const Loading = ({ label }: { label: string }) => {
  const t = useT();
  return <View accessibilityLiveRegion="polite" style={{ padding: 32, gap: 12, alignItems: 'center' }}><ActivityIndicator color={t.accent} /><T soft style={{ textAlign: "center" }}>{label}</T></View>;
};

/** Disco visto de frente: surcos, brillo y sello. */
export function Vinyl({ size, color = brand.yellow }: { size: number; color?: string }) {
  const ring = (k: number, border: string) => (
    <View key={k} style={{ position: 'absolute', width: size * k, height: size * k, borderRadius: size, left: size * (1 - k) / 2, top: size * (1 - k) / 2, borderWidth: 1, borderColor: border }} />
  );
  return (
    <View style={{ width: size, height: size, borderRadius: size, backgroundColor: '#15151C' }}>
      {[0.94, 0.86, 0.79, 0.71, 0.62, 0.53].map((k, i) => ring(k, i % 2 ? '#2B2B38' : '#3A3A4B'))}
      <View style={{ position: 'absolute', width: size * 0.38, height: size * 0.38, left: size * 0.31, top: size * 0.31, borderRadius: size, backgroundColor: color, alignItems: 'center', justifyContent: 'center' }}>
        <View style={{ width: size * 0.05, height: size * 0.05, borderRadius: size, backgroundColor: '#15151C' }} />
      </View>
    </View>
  );
}

/** Foto de portada; si no hay, una carátula dibujada con el título. */
export function Sleeve({ release: r, size }: { release: Release; size: number }) {
  const [broken, setBroken] = useState(false);
  useEffect(() => setBroken(false), [r.cover]);
  const h = hash(r.artist + r.title);
  const [bg, ink, shape] = SLEEVES[h % SLEEVES.length]!;
  const kind = (h >>> 5) % 3;
  const big = size > 110;
  return (
    <View accessible accessibilityLabel={`${r.title}, de ${r.artist}`} style={{ width: size, height: size, backgroundColor: bg, overflow: 'hidden', borderRadius: 3 }}>
      {kind === 0 && <View style={{ position: 'absolute', width: size, height: size, borderRadius: size, backgroundColor: shape, left: size * 0.4, top: size * 0.42 }} />}
      {kind === 1 && [0, 1, 2].map(i => <View key={i} style={{ position: 'absolute', height: size * 0.09, left: 0, right: 0, bottom: size * (0.08 + i * 0.15), backgroundColor: shape }} />)}
      {kind === 2 && <View style={{ position: 'absolute', width: size * 0.9, height: size * 0.9, backgroundColor: shape, left: size * 0.55, top: size * 0.5, transform: [{ rotate: '35deg' }] }} />}
      {big ? (
        <View style={{ padding: size * 0.07, gap: 3 }}>
          <Text numberOfLines={2} style={{ fontFamily: TITLE, color: ink, fontSize: size * 0.115, lineHeight: size * 0.13 }}>{r.title}</Text>
          <Text numberOfLines={1} style={{ color: ink, fontSize: Math.max(11, size * 0.06), fontWeight: '600' }}>{r.artist}</Text>
        </View>
      ) : null}
      {r.cover && !broken ? <Image source={r.cover} onError={() => setBroken(true)} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} /> : null}
    </View>
  );
}

export function Avatar({ name, size }: { name: string; size: number }) {
  const [bg, ink] = SLEEVES[hash(name) % SLEEVES.length]!;
  return <View style={{ width: size, height: size, borderRadius: size, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}><T title size={size * 0.46} color={ink}>{name[0]!.toUpperCase()}</T></View>;
}

export const edition = (r: Release) => [r.year, r.format, r.label, r.catno, r.country].filter(Boolean).join(' · ');

/** Fila de disco. Al tocarla abre la ficha; a la derecha, agregar o lo que se indique. */
export function ReleaseRow({ release: r, right, detail, owned }: { release: Release; right?: ReactNode; detail?: string; owned?: boolean }) {
  const t = useT();
  const { has, add } = useStore();
  const mine = owned ?? has(r.id);
  return (
    <View style={{ flexDirection: 'row', gap: 12, paddingHorizontal: 20, paddingVertical: 9, alignItems: 'center' }}>
      <Pressable accessibilityRole="button" onPress={() => openRelease(r)} style={({ pressed }) => ({ flex: 1, flexDirection: 'row', gap: 12, alignItems: 'center', opacity: pressed ? 0.6 : 1 })}>
        <Sleeve release={r} size={64} />
        <View style={{ flex: 1 }}>
          <T bold lines={2} style={{ lineHeight: 20 }}>{r.title}</T>
          <T size={15} lines={1}>{r.artist}</T>
          <T soft size={14} lines={detail ? 3 : 1}>{detail ?? edition(r)}</T>
        </View>
      </Pressable>
      {right ?? (
        <Pressable accessibilityRole="button" accessibilityLabel={mine ? 'Ya está en tu biblioteca' : `Agregar ${r.title}`} disabled={mine} onPress={() => add(r)}
          style={[s.round, { backgroundColor: mine ? 'transparent' : t.accent }]}>
          <Ionicons name={mine ? 'checkmark' : 'add'} size={24} color={mine ? t.accent : t.onAccent} />
        </Pressable>
      )}
    </View>
  );
}

export function openRelease(r: Release) {
  remember(r);
  router.push({ pathname: '/disco/[id]', params: { id: r.id } });
}

export const errorText = (e: unknown) => (e instanceof Error && !/fetch|network/i.test(e.message) ? e.message : 'No hay conexión. Revisa internet y prueba otra vez.');

export function notify(title: string, body?: string) {
  if (Platform.OS === 'web') window.alert([title, body].filter(Boolean).join('\n')); else Alert.alert(title, body);
}
export function confirm(title: string, body: string, action: string, onYes: () => void) {
  if (Platform.OS === 'web') { if (window.confirm(`${title}\n${body}`)) onYes(); } else
    Alert.alert(title, body, [{ text: 'Cancelar', style: 'cancel' }, { text: action, style: 'destructive', onPress: onYes }]);
}

const s = StyleSheet.create({
  button: { minHeight: 48, paddingHorizontal: 14, borderRadius: 24, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center' },
  chip: { minHeight: 40, paddingHorizontal: 14, borderRadius: 20, flexDirection: 'row', gap: 6, alignItems: 'center' },
  segments: { flexDirection: 'row', borderRadius: 24, padding: 4, marginHorizontal: 20 },
  segment: { flex: 1, minHeight: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  input: { minHeight: 48, borderRadius: 12, paddingHorizontal: 14, fontSize: 16 },
  note: { marginHorizontal: 20, padding: 14, borderRadius: 14, gap: 12 },
  round: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
});
