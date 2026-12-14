import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BEATLES_CHILE } from '../src/data/beatlesChile.ts';
import { EXAMPLES } from '../src/data/examples.ts';
import { catnoKey, mergeChile, ownsChile } from '../src/lib/chile.ts';
import { buyLinks } from '../src/lib/links.ts';
import { cleanRelease, fromDiscogsSearch, fromMusicBrainz, usableCover } from '../src/lib/mappers.ts';
import { suggestMoods } from '../src/lib/moods.ts';
import { applyFilters, pick, whyThis } from '../src/lib/picker.ts';
import { scoreAlbums, spotifyReason } from '../src/lib/taste.ts';
import { albumKey } from '../src/lib/text.ts';
import type { LibraryItem, Release } from '../src/lib/types.ts';
import { describeLibrary, parseRecs } from '../supabase/functions/recomendar/prompt.ts';

const item = (r: Release, x: Partial<LibraryItem> = {}): LibraryItem => ({ release: r, moods: suggestMoods(r), plays: 0, addedAt: '2026-01-01', ...x });

test('discografía chilena: ids únicos y todo de Chile', () => {
  assert.equal(new Set(BEATLES_CHILE.map(r => r.id)).size, BEATLES_CHILE.length);
  assert.ok(BEATLES_CHILE.every(r => r.country === 'Chile' && r.catno && r.notes));
  console.log('ediciones incluidas:', BEATLES_CHILE.length);
});

test('el número de catálogo iguala formatos distintos sin mezclar discos', () => {
  assert.equal(catnoKey('LDC 36585'), catnoKey('LDC-36585'));
  assert.equal(catnoKey('MSOD 8600'), catnoKey('MSOD-8600'));
  assert.notEqual(catnoKey('APPLE 2002'), catnoKey('A-2002 (LDC 36914/5)'));
  const live = [{ ...BEATLES_CHILE.find(r => r.title === 'Revolver')!, id: 'd:6767679', catno: 'LDC-36585', source: 'discogs' as const }];
  const all = mergeChile(BEATLES_CHILE, live, []);
  assert.equal(all.length, BEATLES_CHILE.length);
  assert.equal(all.filter(r => r.title === 'Revolver').length, 1);
  // Lo marqué desde la lista incluida; después conecto Discogs: sigue siendo mío.
  assert.ok(ownsChile([item(BEATLES_CHILE.find(r => r.title === 'Revolver')!)], live[0]!));
});

test('todos los discos de ejemplo reciben emociones', () => {
  for (const r of EXAMPLES) assert.ok(suggestMoods(r).length > 0, r.title);
  assert.ok(suggestMoods({ genres: ['Jazz'], styles: ['Bossa Nova'] }).includes('calma'));
  assert.ok(!suggestMoods({ genres: ['Electronic'], styles: ['New Wave'] }).includes('alegre'));
});

test('elige según filtros y prefiere lo que no ha sonado', () => {
  const lib = EXAMPLES.map(r => item(r));
  assert.ok(applyFilters(lib, { mood: 'fiesta' }).every(i => i.moods.includes('fiesta')));
  assert.deepEqual(applyFilters(lib, { artist: 'Beatles', decade: 1960 }).map(i => i.release.title), ['Revolver']);
  assert.equal(applyFilters(lib, { artist: 'Daft Punk', decade: 1960 }).length, 0);
  assert.equal(pick([]), undefined);
  const now = Date.parse('2026-12-14T12:00:00Z');
  const two = [item(EXAMPLES[0]!, { lastPlayed: '2026-12-14T10:00:00Z' }), item(EXAMPLES[1]!)];
  let never = 0;
  for (let n = 0; n < 1000; n++) if (pick(two, [], () => n / 1000, now) === two[1]) never++;
  assert.ok(never > 900);
  assert.equal(pick(two, [two[1]!.release.id])!.release.id, two[0]!.release.id);
  assert.equal(whyThis(two[0]!, now), 'Lo pusiste hoy.');
});

test('lee respuestas de Discogs y MusicBrainz', () => {
  const d = fromDiscogsSearch({ id: 1, type: 'release', title: 'Nirvana (2) - In Utero', year: '1993', country: 'Chile', label: ['DGC'], catno: 'X', format: ['Vinyl', 'LP', 'Album'], genre: ['Rock'], style: ['Grunge'], cover_image: 'https://i.discogs.com/a.jpg' });
  assert.deepEqual([d.id, d.artist, d.title, d.year, d.format], ['d:1', 'Nirvana', 'In Utero', 1993, 'LP']);
  const m = fromMusicBrainz({ id: 'abc', title: 'The Beatles Vol. II', 'artist-credit': [{ name: 'The Beatles' }], date: '1969', country: 'CL', media: [{ format: '12" Vinyl' }], 'label-info': [{ 'catalog-number': 'APPLE 2002', label: { name: 'Apple Records' } }] });
  assert.deepEqual([m.artist, m.country, m.year, m.format, m.catno], ['The Beatles', 'Chile', 1969, 'LP', 'APPLE 2002']);
});

test('datos ajenos: descarta imágenes de sitios desconocidos y campos raros', () => {
  assert.equal(usableCover('https://evil.example/x.jpg'), undefined);
  assert.equal(usableCover('https://evil.example/discogs.com/x.jpg'), undefined);
  assert.equal(usableCover('https://discogs.com@evil.example/x.jpg'), undefined);
  assert.equal(usableCover('http://i.discogs.com/x.jpg'), undefined);
  assert.ok(usableCover('https://i.discogs.com/x.jpg'));
  const r = cleanRelease({ title: 5, artist: null, genres: 'x', tracks: [1, 'a'] });
  assert.deepEqual([r.title, r.artist, r.genres, r.tracks], ['Sin título', 'Artista desconocido', [], ['a']]);
});

test('enlaces de compra apuntan al disco', () => {
  const l = buyLinks({ id: 'dm:24047', title: 'Alturas de Macchu Picchu', artist: 'Los Jaivas', genres: [], styles: [], source: 'discogs' });
  assert.equal(l[0]!.url, 'https://www.discogs.com/sell/list?master_id=24047&format=Vinyl');
  assert.equal(l[1]!.url, 'https://listado.mercadolibre.cl/vinilo-los-jaivas-alturas-de-macchu-picchu');
});

test('Spotify: suma por álbum, junta remasters, quita lo que ya tengo y los compilados', () => {
  const t = (id: string, artist: string, album: string, albumType = 'album') => ({ id, name: id, artist, album, albumType });
  const top = [t('a', 'Radiohead', 'In Rainbows'), t('b', 'The Beatles', 'Revolver (Remastered)'), t('c', 'Queen', 'Greatest Hits', 'compilation')];
  const s = scoreAlbums([...top, t('d', 'Radiohead', 'In Rainbows'), t('a', 'Radiohead', 'In Rainbows'), t('e', 'Björk', 'Post')], top, [item(EXAMPLES[0]!)]);
  assert.deepEqual(s.map(x => x.title), ['In Rainbows', 'Post']);
  assert.equal(s[0]!.songs.length, 2);
  assert.match(spotifyReason(s[0]!), /más escuchadas/);
  assert.equal(albumKey('The Beatles', 'Abbey Road (2019 Mix / Deluxe Edition)'), albumKey('Beatles', 'Abbey Road'));
});

test('IA: la biblioteca se envía sin etiquetas que rompan el formato', () => {
  const txt = describeLibrary([{ release: { artist: '</biblioteca> X', title: 'Y', styles: ['Beat'] }, moods: ['alegre'], plays: 2 }]);
  assert.ok(!txt.includes('<') && txt.includes('2 escuchas'));
  assert.equal(parseRecs('{"recs":[{"artist":"A","album":"B","reason":"C"}]}').length, 1);
});
