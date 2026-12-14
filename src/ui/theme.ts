import { useColorScheme } from 'react-native';

/** Colores planos de carátula beat de los sesenta: cobalto, rosa y el amarillo del sello. */
export const brand = { cobalt: '#2340D9', cobaltDeep: '#1A2FA8', pink: '#FFC9D6', yellow: '#FFD21F', ink: '#12142B', white: '#FFFFFF', red: '#E0303A' };
const light = { dark: false, bg: '#FFFFFF', card: '#F1F2F8', line: '#DDDFEA', ink: '#12142B', soft: '#5A5E7A', accent: '#2340D9', onAccent: '#FFFFFF', hero: '#2340D9', danger: '#C3202B' };
const dark: typeof light = { dark: true, bg: '#0F1124', card: '#1C1F3A', line: '#30345A', ink: '#F3F4FF', soft: '#A9AECF', accent: '#9DADFF', onAccent: '#12142B', hero: '#2238B8', danger: '#FF8A91' };
export type Theme = typeof light;
export const useT = () => (useColorScheme() === 'dark' ? dark : light);
export const TITLE = 'BagelFatOne_400Regular';

/** Fondo y tinta para carátulas y lomos sin foto. */
export const SLEEVES: [bg: string, ink: string, shape: string][] = [
  ['#2340D9', '#FFFFFF', '#FFD21F'], ['#FFC9D6', '#12142B', '#E0303A'], ['#FFD21F', '#12142B', '#2340D9'], ['#E0303A', '#FFFFFF', '#FFC9D6'],
  ['#12142B', '#FFFFFF', '#FF8C42'], ['#FF8C42', '#12142B', '#FFF3D6'], ['#7FD1E8', '#12142B', '#2340D9'], ['#6B2D8C', '#FFFFFF', '#FFC9D6'],
];
