import type { MoodId, Release } from './types.ts';
import { norm } from './text.ts';

export const MOODS: { id: MoodId; label: string; icon: string }[] = [
  { id: 'alegre', label: 'Alegre', icon: 'sunny' },
  { id: 'calma', label: 'En calma', icon: 'leaf' },
  { id: 'melancolia', label: 'Melancolía', icon: 'rainy' },
  { id: 'energia', label: 'Con energía', icon: 'flash' },
  { id: 'romance', label: 'Romántico', icon: 'heart' },
  { id: 'rebeldia', label: 'Rebelde', icon: 'flame' },
  { id: 'nostalgia', label: 'Nostalgia', icon: 'time' },
  { id: 'concentracion', label: 'Concentrarme', icon: 'book' },
  { id: 'fiesta', label: 'Fiesta', icon: 'musical-notes' },
];
export const moodLabel = (id: MoodId) => MOODS.find(m => m.id === id)?.label ?? id;
export const isMood = (x: unknown): x is MoodId => MOODS.some(m => m.id === x);

/** Los estilos (más precisos) pesan más que los géneros. Se compara por palabra completa. */
const STYLE_RULES: [RegExp, MoodId[]][] = [
  [/\b(bossa ?nova|bossanova|mpb|cool jazz)\b/, ['calma', 'romance']],
  [/\b(ambient|new age|minimal|modern classical|downtempo|drone)\b/, ['calma', 'concentracion']],
  [/\b(modal|hard bop|bop|post bop|baroque|classical|soundtrack|score)\b/, ['concentracion']],
  [/\b(folk|acoustic|singer songwriter|nueva cancion|cantautor|nueva trova|trova)\b/, ['calma', 'melancolia']],
  [/\b(folklore|andean music|cueca|tonada|bolero|tango|ranchera|vals)\b/, ['nostalgia', 'melancolia']],
  [/\b(bolero|ballad|soul|rnb|r and b|smooth jazz|soft rock)\b/, ['romance']],
  [/\b(beat|mod|merseybeat|doo wop|rock and roll|rockabilly|surf|oldies|ye ye)\b/, ['alegre', 'nostalgia']],
  [/\b(pop rock|power pop|synth pop|europop|bubblegum|ska|reggae|rocksteady)\b/, ['alegre']],
  [/\b(disco|house|funk|dance|salsa|cumbia|merengue|reggaeton|boogie|techno|latin|electro)\b/, ['fiesta', 'energia']],
  [/\b(punk|hardcore|grunge|garage rock|protest|political|conscious|thrash)\b/, ['rebeldia', 'energia']],
  [/\b(heavy metal|metal|hard rock|stoner|arena rock|speed metal|doom metal)\b/, ['energia', 'rebeldia']],
  [/\b(goth|goth rock|post punk|new wave|darkwave|shoegaze|slowcore|emo|sadcore|coldwave|trip hop)\b/, ['melancolia']],
  [/\b(prog rock|progressive rock|psychedelic rock|space rock|krautrock|art rock|fusion)\b/, ['concentracion']],
  [/\b(blues|delta blues|chicago blues|fado)\b/, ['melancolia']],
  [/\b(gospel)\b/, ['alegre', 'calma']],
];
const GENRE_RULES: [RegExp, MoodId[]][] = [
  [/\bjazz\b/, ['calma', 'concentracion']],
  [/\b(classical|clasica)\b/, ['concentracion', 'calma']],
  [/\b(folk|country|world)\b/, ['nostalgia']],
  [/\b(electronic|electronica)\b/, ['energia']],
  [/\bhip hop\b/, ['rebeldia', 'energia']],
  [/\b(funk|latin|latina)\b/, ['fiesta']],
  [/\brock\b/, ['energia']],
  [/\bpop\b/, ['alegre']],
  [/\bstage and screen\b/, ['nostalgia']],
];

/** Propone hasta 3 emociones a partir de género y estilo. La persona puede cambiarlas. */
export function suggestMoods(r: Pick<Release, 'genres' | 'styles'>): MoodId[] {
  const found: MoodId[] = [];
  const run = (texts: string[], rules: [RegExp, MoodId[]][]) => {
    for (const t of texts.map(norm)) for (const [re, moods] of rules)
      if (re.test(t)) for (const m of moods) if (!found.includes(m)) found.push(m);
  };
  run(r.styles, STYLE_RULES);
  if (found.length < 2) run(r.genres, [...STYLE_RULES, ...GENRE_RULES]);
  return found.slice(0, 3);
}
