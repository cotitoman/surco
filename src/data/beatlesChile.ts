import type { Release } from '../lib/types.ts';

/**
 * Discografía chilena de The Beatles incluida en la app (funciona sin conexión ni clave).
 * Fuentes: BB = beatlesbible.com/discography/chile · DN = discotecanacionalchile.blogspot.com
 * · DG = discogs.com. Con Discogs conectado se suman en vivo todas las ediciones que estén allí.
 */
type Row = [format: string, title: string, year: number, label: string, catno: string, src: string, note?: string];

const ROWS: Row[] = [
  ['LP', 'Con Los Beatles', 1964, 'Odeon', 'LDC 36465', 'BB', 'Mono'],
  ['LP', 'Otro De Los Beatles', 1964, 'Odeon', 'LDC 36471', 'BB', 'Mono. Corresponde a Please Please Me'],
  ['LP', "Canciones De La Película (A Hard Day's Night)", 1964, 'Odeon', 'LDC 36506', 'BB', 'Mono'],
  ['LP', 'Los Beatles Cantan Para Ud. (Beatles For Sale)', 1965, 'Odeon', 'LDC 36513', 'BB, DG', 'Mono'],
  ['LP', 'Help!', 1965, 'Odeon', 'LDC 36543', 'BB, DG', 'Mono'],
  ['2×LP', "Historia De Los Beatles (The Beatles' Story)", 1965, 'Odeon', 'A-2002 (LDC 36914/5)', 'BB, DG', 'Mono'],
  ['LP', 'Rubber Soul', 1966, 'Odeon', 'LDC 36565', 'BB', 'Mono'],
  ['LP', 'Revolver', 1966, 'Odeon', 'LDC 36585', 'BB, DN, DG', 'Mono. Serie Estelar'],
  ['LP', 'A Collection Of Beatles Oldies', 1966, 'Parlophone', 'PMC 7016', 'BB', 'Mono. El número es el de la edición inglesa: prensaje chileno por confirmar'],
  ['LP', "Sgt. Pepper's Lonely Hearts Club Band", 1967, 'Odeon', 'LDC 36623', 'BB', 'Mono'],
  ['LP', 'The Beatles Vol. I', 1969, 'Apple', 'APPLE 2001', 'BB, DN', 'Mono. Primer disco del Álbum Blanco'],
  ['LP', 'The Beatles Vol. II', 1969, 'Apple', 'APPLE 2002', 'BB, DN', 'Mono. Segundo disco del Álbum Blanco'],
  ['LP', 'Yellow Submarine', 1969, 'Apple', 'APPLE 2003', 'BB', 'Mono'],
  ['LP', 'Abbey Road', 1969, 'Apple', 'APPLE 2006', 'BB', 'Mono'],
  ['LP', 'Hey Jude', 1970, 'Apple', '(S) APPLE 2007', 'BB', 'Estéreo'],
  ['LP', 'Let It Be', 1970, 'Apple', '(S) APPLE 2010', 'BB', 'Estéreo'],
  ['LP', "Canciones De La Película (A Hard Day's Night), reedición", 1969, 'Odeon', 'LDC-36506', 'DG', 'Reedición'],
  ['LP', 'Con Los Beatles, reedición', 1977, 'Odeon', '5051', 'DG', 'Reedición'],
  ['LP', 'Los Beatles Cantan Para Ud. (Beatles For Sale), reedición', 0, 'EMI', '5054', 'DG', 'Reedición de EMI Odeon Chilena S.A. Rotulada estéreo, suena en mono'],

  ['EP', 'De Liverpool Con Amor', 1964, 'Polydor', 'A-61', 'BB'],
  ['EP', 'Michelle / Nowhere Man', 1966, 'Odeon', 'DSOD/E 52229', 'BB, DG', 'Mono. Nowhere Man, Drive My Car, Michelle, You Won\'t See Me'],
  ['2×EP', 'Magical Mystery Tour', 1968, 'Odeon', 'BSOD 15069/70', 'BB', 'EP doble'],

  ['Single', 'I Want To Hold Your Hand', 1964, 'Odeon', 'MSOD 8420', 'BB'],
  ['Single', 'She Loves You', 1964, 'Odeon', 'MSOD 8421', 'BB'],
  ['Single', 'Love Me Do', 1964, 'Odeon', 'MSOD 8431', 'BB'],
  ['Single', 'From Me To You', 1964, 'Odeon', 'MSOD 8440', 'BB'],
  ['Single', 'Twist And Shout', 1964, 'Odeon', 'MSOD 8454', 'BB'],
  ['Single', 'And I Love Her', 1964, 'Odeon', 'MSOD 8459', 'BB'],
  ['Single', "A Hard Day's Night", 1964, 'Odeon', 'MSOD 8464', 'BB'],
  ['Single', "I'll Cry Instead", 1964, 'Odeon', 'MSOD 8466', 'BB'],
  ['Single', "Can't Buy Me Love", 1964, 'Odeon', 'MSOD 8477', 'BB'],
  ['Single', 'Matchbox', 1964, 'Odeon', 'MSOD 8485', 'BB'],
  ['Single', 'Sally La Larga / Frena Un Poco (Long Tall Sally / Slow Down)', 1964, 'Odeon', 'MSOD 8486', 'BB, DN'],
  ['Single', 'Todo Mi Amor / La Vi Parada Allí (All My Loving / I Saw Her Standing There)', 1964, 'Odeon', 'MSOD 8498', 'BB, DN', 'Discoteca Nacional lo fecha en 1965'],
  ['Single', "Me Siento Bien / Es Una Mujer (I Feel Fine / She's A Woman)", 1965, 'Odeon', 'MSOD 8500', 'BB, DN'],
  ['Single', "Querida, No Hagas Eso / Música De Rock And Roll (Honey Don't / Rock And Roll Music)", 1965, 'Odeon', 'MSOD 8505', 'BB, DN'],
  ['Single', "Ocho Días Por Semana / Seguiré Al Sol (Eight Days A Week / I'll Follow The Sun)", 1965, 'Odeon', 'MSOD 8510', 'BB, DN'],
  ['Single', 'Boleto Para Viajar / Así Es (Ticket To Ride / Yes It Is)', 1965, 'Odeon', 'MSOD 8511', 'BB, DN'],
  ['Single', "Cadenas / Nena, Eres Tú (Chains / Baby It's You)", 1965, 'Odeon', 'MSOD 8524', 'BB, DN'],
  ['Single', "Me Tienes Realmente Atrapado / Quiero Ser Tu Hombre (You Really Got A Hold On Me / I Wanna Be Your Man)", 1965, 'Odeon', 'MSOD 8525', 'BB, DN'],
  ['Single', 'Dime Por Qué / Muchachos (Tell Me Why / Boys)', 1965, 'Odeon', 'MSOD 8527', 'DN', 'Beatles Bible lo lista como MSOD 8526'],
  ['Single', "Ana (Ve A Él) / Hay Un Lugar (Anna / There's A Place)", 1965, 'Odeon', 'MSOD 8533', 'DN', 'Beatles Bible lo lista como MSOD 8527'],
  ['Single', "¡Socorro! / Estoy Abatido (Help! / I'm Down)", 1965, 'Odeon', 'MSOD 8535', 'BB, DN'],
  ['Single', 'Actúa Con Naturalidad / Ayer (Act Naturally / Yesterday)', 1965, 'Odeon', 'MSOD 8545', 'BB, DN'],
  ['Single', 'Podemos Arreglarnos / Viajante Diurno (We Can Work It Out / Day Tripper)', 1966, 'Odeon', 'MSOD 8560', 'BB, DN'],
  ['Single', 'Muchacha / Corre Por Tu Vida (Girl / Run For Your Life)', 1966, 'Odeon', 'MSOD 8600', 'BB, DN'],
  ['Single', 'Escritor Novelesco / Lluvia (Paperback Writer / Rain)', 1966, 'Odeon', 'MSOD 8606', 'BB, DN'],
  ['Single', 'Yellow Submarine / Eleanor Rigby', 1966, 'Odeon', 'MSOD 8616', 'BB'],
  ['Single', 'Penny Lane / Strawberry Fields Forever', 1967, 'Odeon', 'MSOD 8641', 'BB'],
  ['Single', 'All You Need Is Love', 1967, 'Odeon', 'MSOD 8683', 'BB'],
  ['Single', 'Hello, Goodbye', 1968, 'Odeon', 'MSOD 8719', 'BB'],
  ['Single', 'Lady Madonna', 1968, 'Odeon', 'MSOD 8725', 'BB'],
  ['Single', 'Hey Jude', 1968, 'Odeon', 'MSOD 8769', 'BB'],
  ['Single', 'Ob-La-Di, Ob-La-Da', 1969, 'Apple', 'APPLE 5', 'BB'],
  ['Single', 'Get Back', 1969, 'Apple', 'APPLE 7', 'BB'],
  ['Single', 'The Ballad Of John And Yoko', 1969, 'Apple', 'APPLE 9', 'BB'],
  ['Single', 'Something / Come Together', 1969, 'Apple', 'APPLE 12', 'BB'],
  ['Single', 'Let It Be', 1970, 'Apple', 'APPLE 13', 'BB'],
  ['Single', 'The Long And Winding Road', 1970, 'Apple', 'APPLE 18', 'BB'],
];

const SRC: Record<string, string> = { BB: 'Beatles Bible', DN: 'Discoteca Nacional Chile', DG: 'Discogs' };

export const BEATLES_CHILE: Release[] = ROWS.map(([format, title, year, label, catno, src, note]) => ({
  id: `cl:${label}-${catno}-${year}`.toLowerCase().replace(/[^a-z0-9:]+/g, '-'),
  title, artist: 'The Beatles', year: year || undefined, country: 'Chile', label, catno, format,
  genres: ['Rock'], styles: year && year < 1966 ? ['Beat', 'Pop Rock'] : ['Pop Rock'],
  notes: [note, `Fuente: ${src.split(', ').map(s => SRC[s]).join(', ')}`].filter(Boolean).join('. '),
  source: 'chile' as const,
}));
