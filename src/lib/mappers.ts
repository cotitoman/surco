import type { Release } from './types.ts';

type J = Record<string, any>;
const list = (x: unknown): string[] => (Array.isArray(x) ? x.filter((v): v is string => typeof v === 'string') : []);
/** Discogs numera homónimos, "Nirvana (2)", y marca variantes de nombre con asterisco. */
export const cleanArtist = (s: string) => s.replace(/\s\(\d+\)/g, '').replace(/\*/g, '').trim();
const title = (s: string) => s.replace(/(^|\s)\S/g, c => c.toUpperCase());
const year = (x: unknown) => { const n = parseInt(String(x ?? ''), 10); return n > 1870 && n < 2200 ? n : undefined; };

export function discogsFormat(f: string[]): string | undefined {
  const has = (x: string) => f.includes(x);
  if (has('LP')) return 'LP';
  if (has('EP')) return 'EP';
  if (has('Single') || has('7"') || has('45 RPM')) return 'Single';
  return f.filter(x => x !== 'Vinyl')[0] ?? f[0];
}

export function fromDiscogsSearch(j: J): Release {
  const [artist, ...rest] = String(j.title ?? '').split(' - ');
  return {
    id: `${j.type === 'master' ? 'dm' : 'd'}:${j.id}`,
    artist: cleanArtist(artist ?? ''), title: rest.join(' - ').trim() || cleanArtist(artist ?? ''),
    year: year(j.year), country: j.country || undefined, label: list(j.label)[0], catno: j.catno || undefined,
    format: discogsFormat(list(j.format)), genres: list(j.genre), styles: list(j.style),
    cover: usableCover(j.cover_image || j.thumb), barcode: list(j.barcode)[0], source: 'discogs',
  };
}

export function fromDiscogsDetail(j: J, id: string): Partial<Release> {
  return {
    id,
    artist: cleanArtist((j.artists ?? []).map((a: J) => a.name + (a.join ? ` ${a.join} ` : '')).join('').trim()) || undefined,
    title: j.title, year: year(j.year), country: j.country || undefined,
    label: j.labels?.[0]?.name, catno: j.labels?.[0]?.catno,
    genres: list(j.genres), styles: list(j.styles),
    cover: usableCover(j.images?.[0]?.uri),
    notes: typeof j.notes === 'string' ? j.notes.slice(0, 1200) : undefined,
    tracks: (j.tracklist ?? []).filter((t: J) => t.type_ !== 'heading').map((t: J) => `${t.position ? t.position + '  ' : ''}${t.title}`),
  };
}

export function fromDiscogsCollection(j: J): Release {
  const b: J = j.basic_information ?? {};
  return {
    id: `d:${b.id}`, title: b.title ?? '', artist: cleanArtist((b.artists ?? []).map((a: J) => a.name).join(', ')),
    year: year(b.year), label: b.labels?.[0]?.name, catno: b.labels?.[0]?.catno,
    format: discogsFormat((b.formats ?? []).flatMap((f: J) => [f.name, ...list(f.descriptions)])),
    genres: list(b.genres), styles: list(b.styles), cover: usableCover(b.cover_image || b.thumb), source: 'discogs',
  };
}

export function fromMusicBrainz(j: J): Release {
  const media: J[] = j.media ?? [];
  const f = String(media[0]?.format ?? '');
  const group = j['release-group']?.['primary-type'];
  const kind = group === 'Single' || group === 'EP' ? group : f.startsWith('7') ? 'Single' : 'LP';
  const n = media.length;
  return {
    id: `m:${j.id}`, title: j.title ?? '',
    artist: (j['artist-credit'] ?? []).map((a: J) => a.name + (a.joinphrase ?? '')).join(''),
    year: year(j.date), country: countryName(j.country),
    label: j['label-info']?.[0]?.label?.name, catno: j['label-info']?.[0]?.['catalog-number'],
    format: n > 1 ? `${n}×${kind}` : kind,
    genres: [], styles: genreNames(j),
    cover: `https://coverartarchive.org/release/${j.id}/front-500`,
    barcode: j.barcode || undefined, notes: j.disambiguation || undefined,
    tracks: media.flatMap(m => (m.tracks ?? []).map((t: J) => `${t.number}  ${t.title}`)),
    source: 'musicbrainz',
  };
}

function genreNames(j: J): string[] {
  const g: J[] = [...(j.genres ?? []), ...(j['release-group']?.genres ?? [])];
  return [...new Set(g.sort((a, b) => b.count - a.count).map(x => title(String(x.name))))].slice(0, 5);
}

const COUNTRIES: Record<string, string> = { CL: 'Chile', US: 'Estados Unidos', GB: 'Reino Unido', AR: 'Argentina', BR: 'Brasil', MX: 'México', ES: 'España', DE: 'Alemania', FR: 'Francia', IT: 'Italia', JP: 'Japón', NL: 'Países Bajos', UY: 'Uruguay', PE: 'Perú', CO: 'Colombia', XE: 'Europa', XW: 'Mundial', CA: 'Canadá', AU: 'Australia' };
const countryName = (c?: string) => (c ? COUNTRIES[c] ?? c : undefined);

/** Solo mostramos imágenes de hosts conocidos: los datos pueden venir de otras personas. */
export function usableCover(u: unknown): string | undefined {
  if (typeof u !== 'string' || u.includes('spacer.gif')) return undefined;
  const m = /^https:\/\/([^/:@?#]+)\//.exec(u);
  const ok = ['discogs.com', 'coverartarchive.org', 'archive.org', 'supabase.co'];
  return m && ok.some(h => m[1] === h || m[1]!.endsWith('.' + h)) ? u : undefined;
}

/** Convierte datos de otra persona (o del servidor) en un Release seguro de mostrar. */
export function cleanRelease(x: unknown): Release {
  const j = (x ?? {}) as J;
  const s = (v: unknown, max = 200) => (typeof v === 'string' && v.trim() ? v.slice(0, max) : undefined);
  const src = ['discogs', 'musicbrainz', 'comunidad', 'chile', 'ejemplo'].includes(j.source) ? j.source : 'comunidad';
  return {
    id: s(j.id) ?? 'c:desconocido', title: s(j.title) ?? 'Sin título', artist: s(j.artist) ?? 'Artista desconocido',
    year: year(j.year), country: s(j.country), label: s(j.label), catno: s(j.catno), format: s(j.format, 40),
    genres: list(j.genres).slice(0, 10), styles: list(j.styles).slice(0, 10), cover: usableCover(j.cover),
    barcode: s(j.barcode, 40), notes: s(j.notes, 1200), tracks: list(j.tracks).slice(0, 80), source: src,
  };
}
