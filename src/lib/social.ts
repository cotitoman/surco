import type { Contribution, LibraryItem, Profile, Release, Suggestion } from './types.ts';
import { cleanRelease } from './mappers.ts';
import { isMood, suggestMoods } from './moods.ts';
import { norm, uuid } from './text.ts';
import { EXAMPLES } from '../data/examples.ts';
import { load, save } from './storage';
import { supabase } from './supabase';

/** Confirmaciones de otras personas que necesita un aporte para entrar al catálogo. */
export const APPROVALS_NEEDED = 2;

export interface Photo { uri: string; base64?: string | null; mime?: string; }
export interface Social {
  example: boolean;
  profiles(q: string): Promise<Profile[]>;
  library(profileId: string): Promise<LibraryItem[]>;
  suggest(profileId: string, release: Release, message: string): Promise<void>;
  inbox(): Promise<Suggestion[]>;
  setSuggestion(id: string, status: 'saved' | 'dismissed'): Promise<void>;
  contribute(release: Release, photo?: Photo): Promise<void>;
  contributions(): Promise<Contribution[]>;
  vote(id: string, approve: boolean): Promise<void>;
  searchCommunity(q: string): Promise<Release[]>;
}

// ───────── Con servidor ─────────
const fail = (e: { message: string } | null) => {
  if (e) throw new Error('No se pudo completar. Revisa tu conexión y prueba otra vez.');
};
const toItem = (j: any): LibraryItem => ({
  release: cleanRelease(j.release), moods: (j.moods ?? []).filter(isMood), plays: j.plays ?? 0, addedAt: j.added_at,
});
const row = (r: Release) => ({
  title: r.title, artist: r.artist, year: r.year ?? null, country: r.country ?? null, label: r.label ?? null,
  catno: r.catno ?? null, format: r.format ?? null, genres: r.genres, styles: r.styles, barcode: r.barcode ?? null,
  notes: r.notes ?? null, tracks: r.tracks ?? [], cover: r.cover ?? null,
});
const fromRow = (j: any) => cleanRelease({ ...j, id: `c:${j.id}`, source: 'comunidad' });

function remote(): Social {
  const db = supabase!;
  const me = async () => {
    const id = (await db.auth.getSession()).data.session?.user.id;
    if (!id) throw new Error('Entra con tu cuenta para hacer esto.');
    return id;
  };
  return {
    example: false,
    async profiles(q) {
      let s = db.from('profiles').select('id,username,bio,city').eq('is_public', true).neq('id', await me()).limit(50);
      const safe = q.replace(/[%_\\,()]/g, '').trim();
      if (safe) s = s.ilike('username', `%${safe}%`);
      const { data, error } = await s;
      fail(error);
      return (data ?? []).map(p => ({ id: p.id, username: p.username, bio: p.bio ?? undefined, city: p.city ?? undefined, isPublic: true }));
    },
    async library(id) {
      const { data, error } = await db.rpc('public_library', { owner: id });
      fail(error);
      return (data ?? []).map(toItem);
    },
    async suggest(id, release, message) {
      const { error } = await db.from('suggestions').insert({ from_user: await me(), to_user: id, release, message });
      if (error?.code === '23505') throw new Error('Ya le recomendaste este disco.');
      fail(error);
    },
    async inbox() {
      const { data, error } = await db.from('suggestions')
        .select('id,release,message,status,created_at,sender:profiles!suggestions_from_user_fkey(username)')
        .eq('to_user', await me()).order('created_at', { ascending: false }).limit(100);
      fail(error);
      return (data ?? []).map((s: any) => ({
        id: s.id, from: s.sender?.username ?? 'Alguien', release: cleanRelease(s.release), message: s.message, status: s.status, createdAt: s.created_at,
      }));
    },
    async setSuggestion(id, status) {
      fail((await db.from('suggestions').update({ status }).eq('id', id)).error);
    },
    async contribute(release, photo) {
      const uid = await me();
      let cover: string | undefined;
      if (photo?.base64) {
        const bytes = Uint8Array.from(atob(photo.base64), c => c.charCodeAt(0));
        const path = `${uid}/${uuid()}`;
        fail((await db.storage.from('aportes').upload(path, bytes, { contentType: photo.mime ?? 'image/jpeg' })).error);
        cover = db.storage.from('aportes').getPublicUrl(path).data.publicUrl;
      }
      fail((await db.from('contributions').insert({ user_id: uid, ...row({ ...release, cover }) })).error);
    },
    async contributions() {
      const uid = await me();
      const { data, error } = await db.from('contributions')
        .select('*,author:profiles!contributions_user_id_fkey(username),contribution_votes(user_id,approve)')
        .or(`status.eq.pending,user_id.eq.${uid}`).order('created_at', { ascending: false }).limit(100);
      fail(error);
      return (data ?? []).map((c: any) => ({
        id: c.id, release: fromRow(c), status: c.status, by: c.author?.username ?? 'Alguien', mine: c.user_id === uid,
        myVote: c.contribution_votes.find((v: any) => v.user_id === uid)?.approve,
        approvals: c.contribution_votes.filter((v: any) => v.approve).length, createdAt: c.created_at,
      }));
    },
    async vote(id, approve) {
      fail((await db.from('contribution_votes').upsert({ contribution_id: id, user_id: await me(), approve })).error);
    },
    async searchCommunity(q) {
      if (!(await db.auth.getSession()).data.session) return [];
      let s = db.from('contributions').select('*').eq('status', 'approved').limit(30);
      for (const w of norm(q).split(' ').filter(Boolean)) s = s.ilike('search_text', `%${w}%`);
      const { data, error } = await s;
      fail(error);
      return (data ?? []).map(fromRow);
    },
  };
}

// ───────── Sin servidor: comunidad de ejemplo guardada en el teléfono ─────────
const people: (Profile & { picks: number[] })[] = [
  { id: 'ej-a', username: 'lado_b', bio: 'Singles chilenos y rock latino', city: 'Valparaíso', isPublic: true, isExample: true, picks: [0, 1, 2, 4] },
  { id: 'ej-b', username: 'domingo_jazz', bio: 'Jazz, bossa y café', city: 'Santiago', isPublic: true, isExample: true, picks: [5, 6, 7] },
  { id: 'ej-c', username: 'volumen11', bio: 'Guitarras fuertes', city: 'Concepción', isPublic: true, isExample: true, picks: [9, 10, 4, 8] },
];
interface Demo { contributions: Contribution[]; inbox: Suggestion[]; }
const demoStart = (): Demo => ({
  contributions: [{
    id: 'ej-1', status: 'pending', by: 'lado_b', mine: false, approvals: 1, createdAt: new Date().toISOString(),
    release: {
      id: 'c:ej-1', artist: 'Artista de ejemplo', title: 'Un aporte por revisar', year: 1972, country: 'Chile', format: 'LP',
      genres: ['Rock'], styles: ['Folk Rock'], notes: 'Aporte de ejemplo para probar la revisión.', source: 'comunidad',
    },
  }],
  inbox: [{
    id: 'ej-s', from: 'domingo_jazz', release: EXAMPLES[5]!, status: 'new', createdAt: new Date().toISOString(),
    message: 'Si te gusta escuchar discos enteros, parte por este.',
  }],
});

function local(): Social {
  const get = async () => (await load<Demo | null>('demo', null)) ?? demoStart();
  const edit = async (fn: (d: Demo) => void) => { const d = await get(); fn(d); await save('demo', d); };
  return {
    example: true,
    profiles: async q => people.filter(p => norm(`${p.username} ${p.city}`).includes(norm(q))),
    library: async id => (people.find(p => p.id === id)?.picks ?? [])
      .map(i => ({ release: EXAMPLES[i]!, moods: suggestMoods(EXAMPLES[i]!), plays: 0, addedAt: '2026-01-01' })),
    suggest: async () => {},
    inbox: async () => (await get()).inbox,
    setSuggestion: (id, status) => edit(d => { const s = d.inbox.find(x => x.id === id); if (s) s.status = status; }),
    contribute: (release, photo) => edit(d => {
      const id = uuid();
      d.contributions.unshift({
        id, release: { ...release, id: `c:${id}`, cover: photo?.uri, source: 'comunidad' },
        status: 'pending', by: 'tú', mine: true, approvals: 0, createdAt: new Date().toISOString(),
      });
    }),
    contributions: async () => (await get()).contributions.filter(c => c.mine || c.status === 'pending'),
    vote: (id, approve) => edit(d => {
      const c = d.contributions.find(x => x.id === id);
      if (!c || c.mine) return;
      if (c.myVote) c.approvals--;
      c.myVote = approve;
      if (approve) c.approvals++;
      if (c.approvals >= APPROVALS_NEEDED) c.status = 'approved';
    }),
    searchCommunity: async q => {
      const words = norm(q).split(' ').filter(Boolean);
      return (await get()).contributions.filter(c => c.status === 'approved').map(c => c.release).filter(r => {
        const t = norm(`${r.artist} ${r.title} ${r.catno ?? ''} ${r.country ?? ''}`);
        return words.every(w => t.includes(w));
      });
    },
  };
}

export const social: Social = supabase ? remote() : local();
