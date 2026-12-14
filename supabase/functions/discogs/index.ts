import { Fail, serve } from '../_shared/http.ts';

// Solo consultas de lectura del catálogo: la clave del servidor nunca llega al teléfono.
const ALLOWED = [/^\/database\/search$/, /^\/(releases|masters)\/\d+$/, /^\/users\/[A-Za-z0-9_.%-]+\/collection\/folders\/0\/releases$/];
const PARAMS = ['q', 'type', 'artist', 'release_title', 'style', 'genre', 'country', 'format', 'barcode', 'catno', 'year', 'page', 'per_page'];

serve(async ({ path, params }) => {
  if (typeof path !== 'string' || !ALLOWED.some(r => r.test(path))) throw new Fail('Consulta no permitida.');
  const url = new URL('https://api.discogs.com' + path);
  for (const k of PARAMS) if (params?.[k] !== undefined) url.searchParams.set(k, String(params[k]).slice(0, 200));
  const res = await fetch(url, { headers: { Authorization: `Discogs token=${Deno.env.get('DISCOGS_TOKEN')}`, 'User-Agent': 'Surco/1.0' } });
  if (res.status === 429) throw new Fail('Discogs pide una pausa. Espera un minuto y prueba otra vez.', 429);
  if (res.status === 404 || res.status === 403) throw new Fail('Discogs no encontró eso, o es privado.', 404);
  if (!res.ok) { console.error('discogs', res.status); throw new Fail('Discogs no está respondiendo. Prueba más tarde.', 502); }
  return res.json();
});
