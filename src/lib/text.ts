/** Minúsculas, sin tildes ni signos: para comparar títulos y artistas de fuentes distintas. */
export function norm(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').trim();
}

const artistKey = (a: string) => norm(a).replace(/^(the|los|las|la|el) /, '');
/** Quita "(Deluxe Edition)", "- 2009 Remaster", etc. */
const titleKey = (t: string) =>
  norm(t.replace(/\s*[([][^)\]]*(remaster|deluxe|edition|version|expanded|anniversary|mono|stereo)[^)\]]*[)\]]/gi, '')
    .replace(/\s+-\s+.*(remaster|deluxe|edition|version).*$/i, ''));

/** Identifica un álbum sin importar la edición. */
export const albumKey = (artist: string, title: string) => `${artistKey(artist)}|${titleKey(title)}`;
export const sameArtist = (a: string, b: string) => artistKey(a) === artistKey(b);

export function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

export function uuid(): string {
  return 'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/[x]/g, () => Math.floor(Math.random() * 16).toString(16));
}
