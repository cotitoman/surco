import type { LibraryItem, Recommendation } from './types.ts';
import { albumsBy, discogsMode, resolveAlbum } from './catalog';
import { callFunction, supabase } from './supabase';
import { albumKey, sameArtist } from './text.ts';
import { scoreAlbums, spotifyReason, topTaste, type SpotifyTrack } from './taste.ts';

export const aiAvailable = () => !!supabase;
const ownedKeys = (library: LibraryItem[]) => new Set(library.map(i => albumKey(i.release.artist, i.release.title)));

/** La IA propone; cada álbum se comprueba en el catálogo y se descarta si no existe en vinilo. */
export async function fromAI(library: LibraryItem[], wish: string): Promise<Recommendation[]> {
  const { recs } = await callFunction<{ recs: { artist: string; album: string; reason: string }[] }>('recomendar', { wish });
  const have = ownedKeys(library);
  const out: Recommendation[] = [];
  let failed: unknown;
  for (const r of recs) {
    if (have.has(albumKey(r.artist, r.album))) continue;
    try {
      const release = await resolveAlbum(r.artist, r.album);
      if (release) out.push({ release, reason: r.reason });
    } catch (e) { failed = e; }
  }
  if (!out.length && failed) throw failed;
  return out;
}

/** Sugerencias sin IA: más de tus artistas y estilos principales. */
export async function fromLibrary(library: LibraryItem[]): Promise<Recommendation[]> {
  const { artists, styles } = topTaste(library);
  const have = ownedKeys(library);
  const groups: Recommendation[][] = [];
  let failed: unknown;
  const take = async (o: { artist?: string; style?: string }, reason: string) => {
    try {
      const mine: Recommendation[] = [];
      for (const release of await albumsBy(o)) {
        const k = albumKey(release.artist, release.title);
        if (have.has(k) || (o.style && mine.some(m => sameArtist(m.release.artist, release.artist)))) continue;
        have.add(k);
        mine.push({ release, reason });
        if (mine.length === 4) break;
      }
      groups.push(mine);
    } catch (e) { failed = e; }
  };
  for (const a of artists.slice(0, 4)) await take({ artist: a }, `Porque tienes discos de ${a}.`);
  if (discogsMode()) for (const s of styles.slice(0, 3)) await take({ style: s }, `Porque tienes discos de ${s}.`);
  // Intercala los grupos para que no salgan cuatro seguidos del mismo artista.
  const out = [0, 1, 2, 3].flatMap(n => groups.flatMap(g => (g[n] ? [g[n]!] : [])));
  if (!out.length && failed) throw failed;
  return out;
}

export async function fromSpotify(library: LibraryItem[], tracks: SpotifyTrack[], top: SpotifyTrack[]): Promise<Recommendation[]> {
  const out: Recommendation[] = [];
  let failed: unknown;
  for (const a of scoreAlbums(tracks, top, library).slice(0, 20)) {
    try {
      const release = await resolveAlbum(a.artist, a.title);
      if (release) out.push({ release, reason: spotifyReason(a) });
    } catch (e) { failed = e; }
    if (out.length === 12) break;
  }
  if (!out.length && failed) throw failed;
  return out;
}
