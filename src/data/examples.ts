import type { Release } from '../lib/types.ts';
import { BEATLES_CHILE } from './beatlesChile.ts';

type Row = [artist: string, title: string, year: number, label: string, genres: string, styles: string];
const ROWS: Row[] = [
  ['Violeta Parra', 'Las Últimas Composiciones', 1966, 'RCA Victor', 'Folk, World, & Country', 'Folklore|Nueva Canción'],
  ['Los Jaivas', 'Alturas de Macchu Picchu', 1981, '', 'Rock|Latin', 'Prog Rock|Andean Music'],
  ['Víctor Jara', 'Pongo en tus Manos Abiertas', 1969, 'Jota Jota', 'Folk, World, & Country', 'Nueva Canción'],
  ['Los Prisioneros', "La Voz de los '80", 1984, 'Fusión', 'Rock|Electronic', 'New Wave|Punk'],
  ['Miles Davis', 'Kind of Blue', 1959, 'Columbia', 'Jazz', 'Modal'],
  ['Stan Getz & João Gilberto', 'Getz/Gilberto', 1964, 'Verve', 'Jazz|Latin', 'Bossa Nova'],
  ['Marvin Gaye', "What's Going On", 1971, 'Tamla', 'Funk / Soul', 'Soul'],
  ['Fleetwood Mac', 'Rumours', 1977, 'Warner Bros.', 'Rock', 'Pop Rock|Soft Rock'],
  ['Pink Floyd', 'The Dark Side of the Moon', 1973, 'Harvest', 'Rock', 'Psychedelic Rock|Prog Rock'],
  ['Black Sabbath', 'Paranoid', 1970, 'Vertigo', 'Rock', 'Hard Rock|Heavy Metal'],
  ['Daft Punk', 'Discovery', 2001, 'Virgin', 'Electronic', 'House|Disco'],
];
const revolver = BEATLES_CHILE.find(r => r.title === 'Revolver')!;

export const EXAMPLES: Release[] = [revolver, ...ROWS.map(([artist, title, year, label, genres, styles], i): Release => ({
  id: `ej:${i}`, artist, title, year, label: label || undefined, format: 'LP',
  genres: genres.split('|'), styles: styles.split('|'), source: 'ejemplo',
}))];
