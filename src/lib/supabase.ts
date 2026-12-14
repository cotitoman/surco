import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, FunctionsHttpError, type SupabaseClient } from '@supabase/supabase-js';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_KEY;

/** null mientras no haya servidor configurado: la app funciona igual, con la comunidad de ejemplo. */
export const supabase: SupabaseClient | null = url && key
  ? createClient(url, key, { auth: { storage: AsyncStorage, autoRefreshToken: true, persistSession: true, detectSessionInUrl: false } })
  : null;

let signedIn = false;
supabase?.auth.onAuthStateChange((_e, s) => { signedIn = !!s; });
export const hasSession = () => signedIn;

export class ServerError extends Error { constructor(message: string, public status: number) { super(message); } }

export async function callFunction<T>(name: string, body: unknown): Promise<T> {
  if (!supabase) throw new Error('La app todavía no está conectada a su servidor.');
  const { data, error } = await supabase.functions.invoke(name, { body: body as Record<string, unknown> });
  if (error instanceof FunctionsHttpError) {
    const msg = await error.context.json().then((j: { error?: string }) => j.error).catch(() => undefined);
    throw new ServerError(msg ?? 'El servidor no pudo responder. Prueba otra vez.', error.context.status);
  }
  if (error) throw new Error('No hay conexión con el servidor.');
  return data as T;
}
