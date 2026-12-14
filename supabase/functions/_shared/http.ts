import { createClient } from 'npm:@supabase/supabase-js@2.120.0';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
export const json = (body: unknown, status = 200) => Response.json(body, { status, headers: cors });
export class Fail extends Error { constructor(message: string, public status = 400) { super(message); } }

type Client = ReturnType<typeof createClient<any>>;
const publicKey = () => Deno.env.get('SUPABASE_ANON_KEY') ?? JSON.parse(Deno.env.get('SUPABASE_PUBLISHABLE_KEYS') ?? '{}').default;

/** Atiende solo a personas con sesión iniciada; la base se consulta con sus propios permisos. */
export function serve(handler: (body: any, db: Client, userId: string) => Promise<unknown>) {
  Deno.serve(async req => {
    if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
    try {
      const auth = req.headers.get('Authorization') ?? '';
      const db = createClient<any>(Deno.env.get('SUPABASE_URL')!, publicKey(), { global: { headers: { Authorization: auth } }, auth: { persistSession: false } });
      const { data, error } = await db.auth.getUser(auth.replace(/^Bearer /i, ''));
      if (error || !data.user) throw new Fail('Entra con tu cuenta para seguir.', 401);
      return json(await handler(await req.json().catch(() => ({})), db, data.user.id));
    } catch (e) {
      if (e instanceof Fail) return json({ error: e.message }, e.status);
      console.error(e);
      return json({ error: 'Algo falló en el servidor. Prueba otra vez.' }, 500);
    }
  });
}
