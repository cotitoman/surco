import { exchangeCodeAsync, makeRedirectUri, refreshAsync, type AuthRequest, type DiscoveryDocument } from 'expo-auth-session';
import { Platform } from 'react-native';
import type { SpotifyTrack } from './taste.ts';
import { load, save, secret } from './storage';

export const spotifyDiscovery: DiscoveryDocument = {
  authorizationEndpoint: 'https://accounts.spotify.com/authorize',
  tokenEndpoint: 'https://accounts.spotify.com/api/token',
};
export const SPOTIFY_SCOPES = ['user-top-read', 'playlist-read-private', 'playlist-read-collaborative'];

export const getClientId = () => load<string>('spotify_client', process.env.EXPO_PUBLIC_SPOTIFY_CLIENT_ID ?? '');
export const setClientId = (v: string) => save('spotify_client', v.trim());

export const spotifyRedirect = () => (Platform.OS === 'web'
  ? `${window.location.origin}${process.env.EXPO_BASE_URL ?? ''}/spotify`
  : makeRedirectUri({ scheme: 'surco', path: 'spotify' }));

/** Web: se sale a Spotify y se vuelve a /spotify. Las ventanas emergentes fallan en apps de la pantalla de inicio. */
export async function startSpotifyWeb(request: AuthRequest) {
  await secret.set('spotify_ida', JSON.stringify({ state: request.state, verifier: request.codeVerifier }));
  window.location.assign(request.url!);
}
export async function finishSpotifyWeb(code?: string, state?: string) {
  const raw = await secret.get('spotify_ida');
  await secret.del('spotify_ida');
  const sent = raw ? JSON.parse(raw) : null;
  if (!code || !sent || sent.state !== state) throw new Error('Spotify no autorizó la conexión. Prueba otra vez desde Para ti.');
  await saveSpotify(await exchangeCodeAsync({ clientId: await getClientId(), code, redirectUri: spotifyRedirect(), extraParams: { code_verifier: sent.verifier } }, spotifyDiscovery));
}

interface Session { access: string; refresh?: string; expires: number; }
export async function saveSpotify(t: { accessToken: string; refreshToken?: string; expiresIn?: number }) {
  const s: Session = { access: t.accessToken, refresh: t.refreshToken, expires: Date.now() + (t.expiresIn ?? 3600) * 1000 };
  await secret.set('spotify', JSON.stringify(s));
}
export const spotifyConnected = async () => !!(await secret.get('spotify'));
export const disconnectSpotify = () => secret.del('spotify');

async function accessToken(): Promise<string> {
  const raw = await secret.get('spotify');
  if (!raw) throw new Error('Conecta tu cuenta de Spotify.');
  const s: Session = JSON.parse(raw);
  if (s.expires - 60_000 > Date.now()) return s.access;
  try {
    const t = await refreshAsync({ clientId: await getClientId(), refreshToken: s.refresh }, spotifyDiscovery);
    await saveSpotify({ accessToken: t.accessToken, refreshToken: t.refreshToken ?? s.refresh, expiresIn: t.expiresIn });
    return t.accessToken;
  } catch {
    await disconnectSpotify();
    throw new Error('Tu sesión de Spotify venció. Conéctala otra vez.');
  }
}

async function get(path: string): Promise<any> {
  const res = await fetch('https://api.spotify.com/v1' + path, { headers: { Authorization: `Bearer ${await accessToken()}` } });
  if (res.status === 403) throw new Error('Spotify no autoriza esta cuenta. Mientras la app esté en desarrollo, hay que agregarla en el panel de Spotify.');
  if (res.status === 429) throw new Error('Spotify pide una pausa. Prueba en un minuto.');
  if (!res.ok) throw new Error(`Spotify respondió con un error (${res.status}).`);
  return res.json();
}

const track = (t: any): SpotifyTrack | null => (t?.album && t.artists?.[0]
  ? { id: t.id, name: t.name, artist: t.album.artists?.[0]?.name ?? t.artists[0].name, album: t.album.name, albumType: t.album.album_type }
  : null);
const tracks = (xs: any[]) => xs.map(track).filter((t): t is SpotifyTrack => !!t);

export type Range = 'short_term' | 'medium_term' | 'long_term';
export const topTracks = async (range: Range) => tracks((await get(`/me/top/tracks?limit=50&time_range=${range}`)).items ?? []);

export async function playlists(): Promise<{ id: string; name: string }[]> {
  const out: { id: string; name: string }[] = [];
  for (let offset = 0; offset < 200; offset += 50) {
    const j = await get(`/me/playlists?limit=50&offset=${offset}`);
    // Desde 2026 Spotify solo entrega las canciones de las playlists propias.
    out.push(...(j.items ?? []).filter((p: any) => p?.items || p?.tracks).map((p: any) => ({ id: p.id, name: p.name })));
    if (!j.next) break;
  }
  return out;
}
export async function playlistTracks(id: string): Promise<SpotifyTrack[]> {
  const out: SpotifyTrack[] = [];
  for (let offset = 0; offset < 500; offset += 50) {
    const j = await get(`/playlists/${encodeURIComponent(id)}/items?limit=50&offset=${offset}`);
    out.push(...tracks((j.items ?? []).map((x: any) => x.item ?? x.track)));
    if (!j.next) break;
  }
  return out;
}
