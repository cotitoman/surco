import { useEffect, useState, type ReactNode } from 'react';
import { Linking, Platform, ScrollView, Switch, View } from 'react-native';
import { checkDiscogs, connectDiscogs, disconnectDiscogs, discogsMode, importCollection } from '../src/lib/catalog';
import { getClientId, setClientId, spotifyRedirect } from '../src/lib/spotify';
import { load, save } from '../src/lib/storage';
import { useStore } from '../src/lib/store';
import { supabase } from '../src/lib/supabase';
import { Button, Field, T, confirm, errorText } from '../src/ui/kit';
import { brand, useT } from '../src/ui/theme';

export default function Ajustes() {
  return (
    <ScrollView contentContainerStyle={{ padding: 20, gap: 36, paddingBottom: 60 }} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
      {supabase ? <Cuenta /> : null}
      <Discogs />
      <Spotify />
      <T soft size={14}>This application uses Discogs’ API but is not affiliated with, sponsored or endorsed by Discogs. ‘Discogs’ is a trademark of Zink Media, LLC.</T>
    </ScrollView>
  );
}

const Section = ({ title, children }: { title: string; children: ReactNode }) => <View style={{ gap: 14 }}><T title size={25}>{title}</T>{children}</View>;

/** Ejecuta una acción mostrando progreso y resultado. */
function useAction() {
  const t = useT();
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState<{ text: string; bad?: boolean } | null>(null);
  const run = async (key: string, fn: () => Promise<string | void>) => {
    setBusy(key); setMsg(null);
    try { const text = await fn(); if (text) setMsg({ text }); } catch (e) { setMsg({ text: errorText(e), bad: true }); }
    setBusy('');
  };
  return { busy, run, setMsg, view: msg ? <T color={msg.bad ? t.danger : t.ink}>{msg.text}</T> : null };
}

function Discogs() {
  const { addMany } = useStore();
  const { busy, run, setMsg, view } = useAction();
  const [mode, setMode] = useState(discogsMode());
  const [token, setToken] = useState('');
  const [user, setUser] = useState('');
  const { profile } = useStore();
  useEffect(() => { void load('discogs_user', '').then(setUser); }, []);
  useEffect(() => { void checkDiscogs().then(setMode); }, [profile?.id]);
  return (
    <Section title="Discogs">
      {mode === 'clave' ? <T>Conectado con tu clave. Las búsquedas usan el catálogo completo de Discogs.</T> : (
        <>
          <T>{mode === 'servidor' ? 'Ya buscas en Discogs a través del servidor de la app. Si quieres, usa tu propia clave.' : `Abre Discogs, genera tu clave personal (Generate new token) y pégala aquí. Queda guardada solo en ${Platform.OS === 'web' ? 'este navegador' : 'el Llavero de tu iPhone'}.`}</T>
          <Button kind="plain" icon="open-outline" label="Abrir Discogs para crear la clave" onPress={() => void Linking.openURL('https://www.discogs.com/settings/developers')} />
          <Field label="Clave personal de Discogs" value={token} onChangeText={setToken} secureTextEntry autoCapitalize="none" autoCorrect={false} />
          <Button label="Conectar" disabled={!token.trim()} busy={busy === 'token'} onPress={() => void run('token', async () => {
            const name = await connectDiscogs(token);
            setUser(name); void save('discogs_user', name); setToken(''); setMode(discogsMode());
            return `Conectado como ${name}.`;
          })} />
        </>
      )}
      {mode ? (
        <>
          <Field label="Importar una colección" hint="Trae todos los discos de esa cuenta a tu biblioteca, sin repetir los que ya tienes." value={user} onChangeText={setUser} placeholder="Usuario de Discogs" autoCapitalize="none" autoCorrect={false} />
          <Button icon="download" label="Importar a mi biblioteca" disabled={!user.trim()} busy={busy === 'import'} onPress={() => void run('import', async () => {
            const all = await importCollection(user.trim(), (n, total) => setMsg({ text: `Leyendo ${n} de ${total} discos` }));
            const n = addMany(all);
            return n === 1 ? 'Agregamos 1 disco.' : n ? `Agregamos ${n} discos.` : 'Ya tenías todos esos discos.';
          })} />
        </>
      ) : null}
      {mode === 'clave' ? <Button kind="plain" label="Olvidar mi clave" onPress={() => void run('off', async () => { await disconnectDiscogs(); setMode(discogsMode()); })} /> : null}
      {view}
    </Section>
  );
}

function Spotify() {
  const { busy, run, view } = useAction();
  const [id, setId] = useState('');
  useEffect(() => { void getClientId().then(setId); }, []);
  const uri = spotifyRedirect();
  return (
    <Section title="Spotify">
      <T>{'1. En el panel de Spotify crea una app y marca Web API. La cuenta que la crea necesita Premium.\n2. En Redirect URIs copia esta dirección:'}</T>
      <T bold selectable>{uri}</T>
      <T>3. Copia el Client ID y pégalo aquí.</T>
      <Button kind="plain" icon="open-outline" label="Abrir el panel de Spotify" onPress={() => void Linking.openURL('https://developer.spotify.com/dashboard')} />
      <Field label="Client ID" value={id} onChangeText={setId} autoCapitalize="none" autoCorrect={false} />
      <Button label="Guardar" busy={busy === 'id'} onPress={() => void run('id', async () => { await setClientId(id); return id.trim() ? 'Guardado. Ahora conecta tu cuenta en Para ti, Según tu Spotify.' : 'Client ID borrado.'; })} />
      {view}
    </Section>
  );
}

function Cuenta() {
  const t = useT();
  const { profile, signIn, signUp, signOut, deleteAccount, saveProfile } = useStore();
  const { busy, run, view } = useAction();
  const [creating, setCreating] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [p, setP] = useState({ username: '', bio: '', city: '', isPublic: true });
  useEffect(() => { if (profile) setP({ username: profile.username, bio: profile.bio ?? '', city: profile.city ?? '', isPublic: profile.isPublic }); }, [profile]);
  const name = <Field label="Nombre de usuario" hint="Entre 3 y 24 letras, números o guiones bajos." value={p.username} onChangeText={v => setP(x => ({ ...x, username: v.trim() }))} autoCapitalize="none" autoCorrect={false} maxLength={24} />;
  if (!profile) {
    return (
      <Section title={creating ? 'Crear cuenta' : 'Entrar'}>
        <T>Tu biblioteca se respalda, y puedes visitar y recomendar a otras personas.</T>
        {creating ? name : null}
        <Field label="Correo" value={email} onChangeText={setEmail} keyboardType="email-address" textContentType="username" autoCapitalize="none" autoCorrect={false} />
        <Field label="Contraseña" value={password} onChangeText={setPassword} secureTextEntry textContentType={creating ? 'newPassword' : 'password'} />
        <Button label={creating ? 'Crear cuenta' : 'Entrar'} busy={busy === 'go'} disabled={!email || password.length < (creating ? 8 : 1) || (creating && !/^\w{3,24}$/.test(p.username))} onPress={() => void run('go', async () => {
          if (!creating) { await signIn(email, password); return; }
          if (await signUp(email, password, p.username) === 'confirmar') { setCreating(false); return 'Te enviamos un correo. Abre el enlace para confirmar la cuenta y luego entra aquí.'; }
        })} />
        <Button kind="plain" label={creating ? 'Ya tengo cuenta' : 'Crear una cuenta'} onPress={() => setCreating(c => !c)} />
        {view}
      </Section>
    );
  }
  return (
    <Section title="Tu perfil">
      {name}
      <Field label="Sobre ti" value={p.bio} onChangeText={v => setP(x => ({ ...x, bio: v }))} maxLength={160} />
      <Field label="Ciudad" value={p.city} onChangeText={v => setP(x => ({ ...x, city: v }))} maxLength={60} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ flex: 1 }}><T bold>Biblioteca pública</T><T soft size={15}>Otras personas pueden verla y recomendarte discos. Tus notas nunca se muestran.</T></View>
        <Switch accessibilityLabel="Biblioteca pública" value={p.isPublic} onValueChange={v => setP(x => ({ ...x, isPublic: v }))} trackColor={{ true: brand.cobalt, false: t.line }} />
      </View>
      <Button label="Guardar perfil" busy={busy === 'save'} onPress={() => void run('save', async () => { await saveProfile(p); return 'Perfil guardado.'; })} />
      <Button kind="plain" label="Salir" busy={busy === 'out'} onPress={() => void run('out', signOut)} />
      <Button kind="danger" label="Borrar mi cuenta" onPress={() => confirm('¿Borrar tu cuenta?', 'Se borran tu perfil, tu biblioteca y tus recomendaciones. Los discos que aportaste quedan en el catálogo sin tu nombre. No se puede deshacer.', 'Borrar cuenta', () => void run('del', deleteAccount))} />
      {view}
    </Section>
  );
}
