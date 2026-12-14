import { Platform } from 'react-native';
import type { Release } from './types.ts';
import { fromDiscogsCollection, fromDiscogsDetail, fromDiscogsSearch, fromMusicBrainz } from './mappers.ts';
import { albumKey, norm, sameArtist } from './text.ts';
import { BEATLES_CHILE } from '../data/beatlesChile.ts';
import { ServerError, callFunction, hasSession } from './supabase';
import { secret } from './storage';

const TOKEN = 'discogs_token';
let token: string | null = null;
export async function initCatalog() { token = await secret.get(TOKEN); }
export const discogsMode = (): 'servidor' | 'clave' | null => (token ? 'clave' : hasSession() && Date.now() > noKeyUntil ? 'servidor' : null);

// Si al servidor le falta la clave de Discogs, se usa MusicBrainz y se vuelve a probar en unos minutos.
let noKeyUntil = 0;
async function viaServer(path: string, params: Params): Promise<any> {
  try { return await callFunction('discogs', { path, params }); } catch (e) {
    if (e instanceof ServerError && e.status === 503) noKeyUntil = Date.now() + 5 * 60_000;
    throw e;
  }
}
/** Modo real de conexión, preguntándole al servidor si tiene clave. */
export async function checkDiscogs() {
  if (!token && hasSession()) { noKeyUntil = 0; await viaServer('/estado', {}).catch(() => {}); }
  return discogsMode();
}
async function discogsOr<T>(main: () => Promise<T>, other: () => Promise<T>): Promise<T> {
  if (discogsMode()) try { return await main(); } catch (e) { if (discogsMode()) throw e; }
  return other();
}

// Ambos catálogos piden identificar la app; los navegadores no dejan cambiar esta cabecera.
const AGENT: Record<string, string> = Platform.OS === 'web' ? {} : { 'User-Agent': 'Surco/1.0' };

type Params = Record<string, string | number | undefined>;
const query = (p: Params) => Object.entries(p).filter(([, v]) => v !== undefined && v !== '')
  .map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`).join('&');

async function discogs(path: string, params: Params = {}): Promise<any> {
  if (!token) return viaServer(path, params);
  const res = await fetch(`https://api.discogs.com${path}?${query(params)}`, { headers: { Authorization: `Discogs token=${token}`, ...AGENT } });
  if (res.status === 401) throw new Error('Discogs no acepta tu clave. Revísala en Ajustes.');
  if (res.status === 429) throw new Error('Discogs pide una pausa. Espera un minuto y prueba otra vez.');
  if (!res.ok) throw new Error(`Discogs respondió con un error (${res.status}).`);
  return res.json();
}

/** Guarda la clave solo si Discogs la acepta. Devuelve el nombre de usuario. */
export async function connectDiscogs(value: string): Promise<string> {
  const before = token;
  token = value.trim();
  try {
    const me = await discogs('/oauth/identity');
    await secret.set(TOKEN, token);
    return me.username;
  } catch (e) { token = before; throw e; }
}
export async function disconnectDiscogs() { token = null; await secret.del(TOKEN); }

// MusicBrainz admite una consulta por segundo: se hacen en fila.
let queue: Promise<unknown> = Promise.resolve();
let last = 0;
const wait = (ms: number) => new Promise(r => setTimeout(r, ms));
function mb(path: string, params: Params): Promise<any> {
  const run = async () => {
    for (let attempt = 0; ; attempt++) {
      await wait(Math.max(0, last + 1100 - Date.now()));
      last = Date.now();
      const res = await fetch(`https://musicbrainz.org/ws/2${path}?${query({ ...params, fmt: 'json' })}`, { headers: { Accept: 'application/json', ...AGENT } });
      if (res.ok) return res.json();
      if (res.status !== 503 || attempt >= 6) throw new Error('El catálogo está ocupado. Prueba otra vez en un momento.');
      await wait(500 * (attempt + 1));
    }
  };
  const job = queue.then(run, run);
  queue = job.catch(() => {});
  return job;
}
const lucene = (s: string) => s.replace(/[+\-&|!(){}[\]^"~*?:\\/]/g, ' ').trim();
const VINYL = 'format:(12* OR 10* OR 7* OR vinyl)';

export interface Page { results: Release[]; more: boolean; from: 'Discogs' | 'MusicBrainz'; }

export async function searchCatalog(o: { q?: string; barcode?: string; country?: string; page?: number }): Promise<Page> {
  const page = o.page ?? 1;
  return discogsOr<Page>(async () => {
    const j = await discogs('/database/search', { type: 'release', format: 'Vinyl', q: o.q, barcode: o.barcode, country: o.country, page, per_page: 40 });
    return { results: (j.results ?? []).map(fromDiscogsSearch), more: page < (j.pagination?.pages ?? 1), from: 'Discogs' };
  }, () => searchMusicBrainz(o, page));
}
async function searchMusicBrainz(o: { q?: string; barcode?: string; country?: string }, page: number): Promise<Page> {
  const terms = lucene(o.q ?? '').split(/\s+/).filter(Boolean).map(t => `(release:${t} OR artist:${t})`);
  if (o.barcode) terms.push(`barcode:${lucene(o.barcode)}`); else terms.push(VINYL);
  if (o.country === 'Chile') terms.push('country:CL');
  const j = await mb('/release', { query: terms.join(' AND '), limit: 40, offset: (page - 1) * 40 });
  return { results: (j.releases ?? []).map(fromMusicBrainz), more: page * 40 < (j.count ?? 0), from: 'MusicBrainz' };
}

/** Completa lista de canciones, estilos y notas. */
export async function getDetails(r: Release): Promise<Release> {
  const merge = (d: Partial<Release>): Release => {
    const out: Release = { ...r };
    for (const [k, v] of Object.entries(d)) if (v !== undefined && !(Array.isArray(v) && !v.length)) (out as any)[k] = v;
    return out;
  };
  const [kind, id] = [r.id.slice(0, r.id.indexOf(':')), r.id.slice(r.id.indexOf(':') + 1)];
  if (kind === 'd' || kind === 'dm') return discogsOr(async () => merge(fromDiscogsDetail(await discogs(`/${kind === 'd' ? 'releases' : 'masters'}/${id}`), r.id)), async () => r);
  if (kind === 'm') return merge(fromMusicBrainz(await mb(`/release/${id}`, { inc: 'recordings+release-groups+genres+labels+artist-credits' })));
  return r;
}

/** Comprueba que un álbum exista de verdad en vinilo. Descarta lo que no calce con artista y título. */
export async function resolveAlbum(artist: string, title: string): Promise<Release | null> {
  const want = albumKey(artist, title);
  const ok = (r: Release) => sameArtist(r.artist, artist) &&
    (albumKey(r.artist, r.title) === want || norm(r.title).startsWith(norm(title)) || norm(title).startsWith(norm(r.title)));
  const found = await discogsOr<Release[]>(async () => {
    const j = await discogs('/database/search', { type: 'master', format: 'Vinyl', artist, release_title: title, per_page: 10 });
    return (j.results ?? []).map(fromDiscogsSearch);
  }, async () => {
    const j = await mb('/release', { query: `artist:"${lucene(artist)}" AND release:"${lucene(title)}" AND ${VINYL}`, limit: 10 });
    return (j.releases ?? []).map(fromMusicBrainz);
  });
  return found.find(r => ok(r) && albumKey(r.artist, r.title) === want) ?? found.find(ok) ?? null;
}

/** Álbumes en vinilo de un artista o estilo, para las sugerencias sin IA. */
export async function albumsBy(o: { artist?: string; style?: string }): Promise<Release[]> {
  return discogsOr<Release[]>(async () => {
    const j = await discogs('/database/search', { type: 'master', format: 'Album', artist: o.artist, style: o.style, per_page: 40 });
    return (j.results ?? []).map(fromDiscogsSearch).filter((r: Release) => !o.artist || sameArtist(r.artist, o.artist));
  }, async () => {
    if (!o.artist) return [];
    const j = await mb('/release', { query: `artist:"${lucene(o.artist)}" AND primarytype:album AND status:official AND ${VINYL}`, limit: 60 });
    return (j.releases ?? []).map(fromMusicBrainz).filter((r: Release) => sameArtist(r.artist, o.artist!));
  });
}

/** Importa la colección pública (o propia) de alguien en Discogs. */
export async function importCollection(username: string, onPage: (done: number, total: number) => void): Promise<Release[]> {
  const out: Release[] = [];
  for (let page = 1; ; page++) {
    const j = await discogs(`/users/${encodeURIComponent(username)}/collection/folders/0/releases`, { page, per_page: 100 });
    out.push(...(j.releases ?? []).map(fromDiscogsCollection));
    onPage(out.length, j.pagination?.items ?? out.length);
    if (page >= (j.pagination?.pages ?? 1)) return out;
    await wait(1100);
  }
}

/** Todas las ediciones chilenas de The Beatles que existan hoy en Discogs. */
export async function beatlesChileLive(): Promise<Release[]> {
  if (!discogsMode()) return [];
  const out: Release[] = [];
  for (let page = 1; page <= 20; page++) {
    const j = await discogs('/database/search', { type: 'release', artist: 'The Beatles', country: 'Chile', page, per_page: 100 });
    out.push(...(j.results ?? []).filter((x: any) => (x.format ?? []).some((f: string) => /vinyl|flexi|shellac/i.test(f))).map(fromDiscogsSearch));
    if (page >= (j.pagination?.pages ?? 1)) break;
    await wait(1100);
  }
  return out;
}

export const searchBeatlesChile = (q: string) => {
  const words = norm(q).split(' ').filter(Boolean);
  if (!words.length) return [];
  return BEATLES_CHILE.filter(r => { const t = norm(`${r.artist} los beatles ${r.title} ${r.catno} ${r.label} chile chileno ${r.year}`); return words.every(w => t.includes(w)); });
};
