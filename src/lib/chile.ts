import type { LibraryItem, Release } from './types.ts';
import { norm } from './text.ts';

/** "LDC-36585", "LDC 36585" y "36585" son el mismo número; "APPLE 5" se compara entero. */
export function catnoKey(c?: string): string {
  const long = (c ?? '').match(/\d{5,}/);
  if (long) return long[0];
  return norm(c ?? '').replace(/ /g, '').replace(/^(odeon)/, '').replace(/^(msod|dsode|dsod)(\d{4,})/, '$2');
}

/** Une la lista incluida, lo que haya en Discogs y lo que aporte la comunidad, sin repetir. */
export function mergeChile(base: Release[], live: Release[], community: Release[]): Release[] {
  const seen = new Set(live.map(r => catnoKey(r.catno)).filter(Boolean));
  const extra = community.filter(r => norm(r.country ?? '') === 'chile' && norm(r.artist).includes('beatles'));
  const rank = (r: Release) => (/LP/.test(r.format ?? '') ? 0 : /EP/.test(r.format ?? '') ? 1 : 2);
  return [...live, ...base.filter(r => !seen.has(catnoKey(r.catno))), ...extra]
    .sort((a, b) => rank(a) - rank(b) || (a.year ?? 9999) - (b.year ?? 9999) || a.title.localeCompare(b.title));
}

export function ownsChile(library: LibraryItem[], r: Release): boolean {
  const k = catnoKey(r.catno);
  return library.some(({ release: o }) => o.id === r.id ||
    (!!k && o.country === 'Chile' && catnoKey(o.catno) === k && (o.source === 'chile' || r.source === 'chile') && (o.year ?? r.year) === (r.year ?? o.year)));
}
