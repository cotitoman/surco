import type { LibraryItem } from './types.ts';
import { albumKey } from './text.ts';

export interface SpotifyTrack { id: string; name: string; artist: string; album: string; albumType: string; }
export interface AlbumScore { artist: string; title: string; score: number; songs: string[]; topSongs: number; }

/**
 * Suma canciones por álbum. Con una playlist, cada canción vale 1 y sube hasta 4 si además está
 * entre las más escuchadas; sin playlist, manda el puesto entre las más escuchadas.
 * Cálculo propio en el teléfono: Spotify prohíbe pasar sus datos a modelos de IA.
 */
export function scoreAlbums(tracks: SpotifyTrack[], top: SpotifyTrack[], owned: LibraryItem[]): AlbumScore[] {
  const rank = new Map(top.map((t, i) => [t.id, i]));
  const have = new Set(owned.map(i => albumKey(i.release.artist, i.release.title)));
  const out = new Map<string, AlbumScore>();
  const counted = new Set<string>();
  for (const t of tracks) {
    if (t.albumType === 'compilation' || counted.has(t.id)) continue;
    counted.add(t.id);
    const key = albumKey(t.artist, t.album);
    if (have.has(key)) continue;
    const r = rank.get(t.id);
    const a = out.get(key) ?? { artist: t.artist, title: t.album, score: 0, songs: [], topSongs: 0 };
    a.score += (t.albumType === 'single' ? 0.5 : 1) * (1 + (r === undefined ? 0 : 3 * (1 - r / Math.max(1, top.length))));
    a.songs.push(t.name);
    if (r !== undefined) a.topSongs++;
    out.set(key, a);
  }
  return [...out.values()].sort((a, b) => b.score - a.score);
}

export function spotifyReason(a: AlbumScore): string {
  if (a.topSongs > 1) return `${a.topSongs} de tus canciones más escuchadas son de este disco.`;
  if (a.topSongs === 1) return `Una de tus canciones más escuchadas es de este disco.`;
  return a.songs.length > 1 ? `${a.songs.length} canciones de tu playlist son de este disco.` : `«${a.songs[0]}» está en tu playlist.`;
}

/** Artistas y estilos con más peso: cuenta cada disco y las veces que lo has puesto. */
export function topTaste(items: LibraryItem[]) {
  const sum = (get: (i: LibraryItem) => string[]) => {
    const m = new Map<string, number>();
    for (const i of items) for (const k of get(i)) m.set(k, (m.get(k) ?? 0) + 1 + Math.min(i.plays, 10) * 0.3);
    return [...m].sort((a, b) => b[1] - a[1]).map(([k]) => k);
  };
  return {
    artists: sum(i => (/^(various|varios)/i.test(i.release.artist) ? [] : [i.release.artist])),
    styles: sum(i => i.release.styles),
  };
}
