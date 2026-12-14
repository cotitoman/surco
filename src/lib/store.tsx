import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import type { LibraryItem, Profile, Release } from './types.ts';
import { cleanRelease } from './mappers.ts';
import { isMood, suggestMoods } from './moods.ts';
import { getDetails, initCatalog } from './catalog';
import { load, save } from './storage';
import { supabase } from './supabase';
import { EXAMPLES } from '../data/examples.ts';

type Pending = Record<string, 'up' | 'del'>;
interface Store {
  ready: boolean;
  library: LibraryItem[];
  has(id: string): boolean;
  add(r: Release): void;
  addMany(rs: Release[]): number;
  remove(id: string): void;
  update(id: string, patch: Partial<LibraryItem>): void;
  play(id: string): void;
  loadExamples(): void;
  removeExamples(): void;
  profile: Profile | null;
  saveProfile(p: Pick<Profile, 'username' | 'bio' | 'city' | 'isPublic'>): Promise<void>;
  signIn(email: string, password: string): Promise<void>;
  signUp(email: string, password: string, username: string): Promise<'listo' | 'confirmar'>;
  signOut(): Promise<void>;
  deleteAccount(): Promise<void>;
}
const Ctx = createContext<Store | null>(null);
export const useStore = () => useContext(Ctx)!;

// Fichas abiertas desde una búsqueda, para pasarlas a la pantalla de detalle.
const seen = new Map<string, Release>();
export const remember = (r: Release) => { seen.set(r.id, r); return r.id; };
export const recall = (id: string) => seen.get(id);

const fresh = (r: Release): LibraryItem => ({ release: r, moods: suggestMoods(r), plays: 0, addedAt: new Date().toISOString() });

export function StoreProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [library, setLib] = useState<LibraryItem[]>([]);
  const [profile, setProfile] = useState<Profile | null>(null);
  const lib = useRef<LibraryItem[]>([]);
  const pending = useRef<Pending>({});
  const uid = useRef<string | null>(null);
  const busy = useRef(false);

  const commit = useCallback((next: LibraryItem[], changes: Pending = {}) => {
    lib.current = next;
    setLib(next);
    void save('library', next);
    Object.assign(pending.current, changes);
    void save('pending', pending.current);
  }, []);

  /** Sube los cambios. Lo que falle (sin conexión) queda pendiente para la próxima vez. */
  const flush = useCallback(async () => {
    const user = uid.current;
    if (!supabase || !user || busy.current) return;
    busy.current = true;
    try {
      while (Object.keys(pending.current).length && uid.current === user) {
        const batch = { ...pending.current };
        const ups = lib.current.filter(i => batch[i.release.id] === 'up' && i.release.source !== 'ejemplo');
        const dels = Object.keys(batch).filter(id => batch[id] === 'del');
        for (let n = 0; n < ups.length; n += 200) {
          const { error } = await supabase.from('library_items').upsert(ups.slice(n, n + 200).map(i => ({
            user_id: user, release_id: i.release.id, release: i.release, moods: i.moods, plays: i.plays,
            last_played: i.lastPlayed ?? null, condition: i.condition ?? null, notes: i.notes ?? null, added_at: i.addedAt,
          })));
          if (error) return;
        }
        for (let n = 0; n < dels.length; n += 100) {
          const { error } = await supabase.from('library_items').delete().eq('user_id', user).in('release_id', dels.slice(n, n + 100));
          if (error) return;
        }
        // Si algo cambió mientras se subía, sigue pendiente.
        for (const id of Object.keys(batch)) {
          const sent = ups.find(i => i.release.id === id);
          const current = lib.current.find(i => i.release.id === id);
          if (pending.current[id] === batch[id] && (batch[id] === 'del' || !sent || sent === current)) delete pending.current[id];
        }
        await save('pending', pending.current);
      }
    } finally { busy.current = false; }
  }, []);

  const pull = useCallback(async (user: string) => {
    if (!supabase) return;
    const rows: any[] = [];
    for (let from = 0; ; from += 1000) {
      const { data, error } = await supabase.from('library_items').select('*').eq('user_id', user).order('release_id').range(from, from + 999);
      if (error) return;
      rows.push(...data);
      if (data.length < 1000) break;
    }
    const p = pending.current;
    const mine = lib.current.filter(i => p[i.release.id] === 'up' || i.release.source === 'ejemplo');
    const theirs = rows.filter(r => !p[r.release_id]).map((r): LibraryItem => ({
      release: cleanRelease(r.release), moods: (r.moods ?? []).filter(isMood), plays: r.plays, lastPlayed: r.last_played ?? undefined,
      addedAt: r.added_at, condition: r.condition ?? undefined, notes: r.notes ?? undefined,
    }));
    commit([...mine, ...theirs].sort((a, b) => Date.parse(b.addedAt) - Date.parse(a.addedAt)));
  }, [commit]);

  const onUser = useCallback(async (user: string | null) => {
    if (!supabase || uid.current === user) return;
    uid.current = user;
    if (!user) { setProfile(null); return; }
    const owner = await load<string | null>('owner', null);
    if (owner && owner !== user) { pending.current = {}; commit([]); }
    await save('owner', user);
    const { data } = await supabase.from('profiles').select('id,username,bio,city,is_public').eq('id', user).maybeSingle();
    if (data) setProfile({ id: data.id, username: data.username, bio: data.bio ?? undefined, city: data.city ?? undefined, isPublic: data.is_public });
    await pull(user);
    await flush();
  }, [commit, flush, pull]);

  useEffect(() => {
    let off = () => {};
    let gone = false;
    (async () => {
      lib.current = await load<LibraryItem[]>('library', []);
      pending.current = await load<Pending>('pending', {});
      setLib(lib.current);
      await initCatalog().catch(() => {});
      if (gone) return;
      setReady(true);
      if (supabase) {
        const db = supabase;
        // setTimeout: supabase-js no admite llamadas a la base dentro de este aviso.
        const { data } = db.auth.onAuthStateChange((_e, s) => { setTimeout(() => void onUser(s?.user.id ?? null), 0); });
        const app = AppState.addEventListener('change', st => {
          if (st === 'active') { void db.auth.startAutoRefresh(); void flush(); } else void db.auth.stopAutoRefresh();
        });
        off = () => { data.subscription.unsubscribe(); app.remove(); };
      }
    })();
    return () => { gone = true; off(); };
  }, [flush, onUser]);

  // MusicBrainz no trae estilos en la búsqueda: se completan de a uno, y con ellos las emociones.
  const tried = useRef(new Set<string>());
  useEffect(() => {
    if (!ready) return;
    const lacks = (i: LibraryItem) => i.release.source === 'musicbrainz' && !i.release.styles.length && !i.release.tracks?.length;
    const next = library.find(i => lacks(i) && !tried.current.has(i.release.id));
    if (!next) return;
    const id = next.release.id;
    tried.current.add(id);
    getDetails(next.release).catch(() => next.release).then(full => {
      commit(lib.current.map(i => (i.release.id === id && lacks(i) ? { ...i, release: full, moods: i.moods.length ? i.moods : suggestMoods(full) } : i)),
        lib.current.some(i => i.release.id === id) ? { [id]: 'up' } : {});
      void flush();
    });
  }, [commit, flush, library, ready]);

  const value = useMemo<Store>(() => {
    const change = (next: LibraryItem[], changes: Pending) => { commit(next, changes); void flush(); };
    const addMany = (rs: Release[]) => {
      const have = new Set(lib.current.map(i => i.release.id));
      const news = rs.filter(r => { if (have.has(r.id)) return false; have.add(r.id); return true; }).map(fresh);
      const ups = news.filter(i => i.release.source !== 'ejemplo').map(i => [i.release.id, 'up' as const]);
      if (news.length) change([...news, ...lib.current], Object.fromEntries(ups));
      return news.length;
    };
    const update: Store['update'] = (id, patch) =>
      change(lib.current.map(i => (i.release.id === id ? { ...i, ...patch } : i)), { [id]: 'up' });
    const clear = async () => {
      uid.current = null; pending.current = {}; commit([]); setProfile(null);
      await save('owner', null);
    };
    return {
      ready, library, profile, addMany, update,
      has: id => library.some(i => i.release.id === id),
      add: r => void addMany([r]),
      remove: id => change(lib.current.filter(i => i.release.id !== id), { [id]: 'del' }),
      play: id => {
        const i = lib.current.find(x => x.release.id === id);
        if (i) update(id, { plays: i.plays + 1, lastPlayed: new Date().toISOString() });
      },
      loadExamples: () => void addMany(EXAMPLES),
      removeExamples: () => commit(lib.current.filter(i => i.release.source !== 'ejemplo')),
      async saveProfile(p) {
        if (!supabase || !uid.current) return;
        const { error } = await supabase.from('profiles')
          .update({ username: p.username, bio: p.bio || null, city: p.city || null, is_public: p.isPublic }).eq('id', uid.current);
        if (error) {
          throw new Error(error.code === '23505' ? 'Ese nombre ya está ocupado.'
            : error.code === '23514' ? 'Usa entre 3 y 24 letras, números o guiones bajos.' : 'No se pudo guardar. Prueba otra vez.');
        }
        setProfile({ id: uid.current, ...p });
      },
      async signIn(email, password) {
        const { error } = await supabase!.auth.signInWithPassword({ email: email.trim(), password });
        if (error) {
          throw new Error(error.code === 'email_not_confirmed' ? 'Confirma tu correo con el enlace que te enviamos y vuelve a entrar.'
            : error.code === 'invalid_credentials' ? 'El correo o la contraseña no coinciden.' : 'No se pudo entrar. Revisa tu conexión.');
        }
      },
      async signUp(email, password, username) {
        const { data, error } = await supabase!.auth.signUp({ email: email.trim(), password, options: { data: { username } } });
        if (error) {
          throw new Error(error.code === 'weak_password' ? 'La contraseña es muy débil. Usa al menos 8 caracteres.'
            : error.code === 'user_already_exists' ? 'Ya hay una cuenta con ese correo.'
            : error.code === 'email_address_not_authorized' ? 'El servidor todavía no puede enviar correos a esa dirección.'
            : error.code === 'over_email_send_rate_limit' ? 'Se enviaron muchos correos seguidos. Prueba de nuevo en una hora.' : 'No se pudo crear la cuenta. Puede que ese nombre ya esté ocupado.');
        }
        return data.session ? 'listo' : 'confirmar';
      },
      async signOut() {
        await flush();
        if (Object.keys(pending.current).length) throw new Error('Hay cambios sin subir. Conéctate a internet antes de salir para no perderlos.');
        await supabase!.auth.signOut();
        await clear();
      },
      async deleteAccount() {
        const { error } = await supabase!.rpc('delete_my_account');
        if (error) throw new Error('No se pudo borrar la cuenta. Prueba otra vez.');
        await supabase!.auth.signOut({ scope: 'local' });
        await clear();
      },
    };
  }, [commit, flush, library, profile, ready]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
