import type { LibraryItem, MoodId } from './types.ts';
import { sameArtist } from './text.ts';

export interface Filters { mood?: MoodId; style?: string; artist?: string; decade?: number; }

export const decadeOf = (y?: number) => (y ? Math.floor(y / 10) * 10 : undefined);

export function applyFilters(items: LibraryItem[], f: Filters): LibraryItem[] {
  return items.filter(({ release: r, moods }) =>
    (!f.mood || moods.includes(f.mood)) &&
    (!f.style || r.styles.includes(f.style) || r.genres.includes(f.style)) &&
    (!f.artist || sameArtist(r.artist, f.artist)) &&
    (f.decade === undefined || decadeOf(r.year) === f.decade));
}

/** Más peso a lo que nunca has puesto o llevas tiempo sin escuchar. */
export function weight(item: LibraryItem, now = Date.now()): number {
  if (!item.lastPlayed) return 6;
  const days = Math.max(0, (now - Date.parse(item.lastPlayed)) / 86_400_000);
  return 0.2 + Math.min(5, days / 14);
}

export function pick(items: LibraryItem[], skip: string[] = [], rnd: () => number = Math.random, now = Date.now()): LibraryItem | undefined {
  const fresh = items.filter(i => !skip.includes(i.release.id));
  const pool = fresh.length ? fresh : items;
  let x = rnd() * pool.reduce((s, i) => s + weight(i, now), 0);
  for (const i of pool) { x -= weight(i, now); if (x <= 0) return i; }
  return pool[pool.length - 1];
}

export function whyThis(item: LibraryItem, now = Date.now()): string {
  if (!item.lastPlayed) return 'Todavía no lo has puesto desde que está en tu biblioteca.';
  const days = Math.floor((now - Date.parse(item.lastPlayed)) / 86_400_000);
  if (days < 1) return 'Lo pusiste hoy.';
  if (days === 1) return 'Lo pusiste ayer.';
  if (days < 60) return `Lo pusiste hace ${days} días.`;
  return `No suena hace ${Math.floor(days / 30)} meses.`;
}

/** Valores presentes en la biblioteca, del más al menos frecuente. */
export function facets(items: LibraryItem[]) {
  const count = (vals: (string | undefined)[]) => {
    const m = new Map<string, number>();
    for (const v of vals) if (v) m.set(v, (m.get(v) ?? 0) + 1);
    return [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([v]) => v);
  };
  return {
    styles: count(items.flatMap(i => [...new Set([...i.release.genres, ...i.release.styles])])),
    artists: count(items.map(i => i.release.artist)),
    decades: [...new Set(items.map(i => decadeOf(i.release.year)).filter((d): d is number => d !== undefined))].sort(),
  };
}
