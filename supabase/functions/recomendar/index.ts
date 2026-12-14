import Anthropic from 'npm:@anthropic-ai/sdk@1.20.0';
import { Fail, serve } from '../_shared/http.ts';
import { SCHEMA, SYSTEM, describeLibrary, parseRecs } from './prompt.ts';


serve(async ({ wish }, db, userId) => {
  // Antes de descontar un pedido: sin clave la IA no puede responder.
  const apiKey = Deno.env.get('ANTHROPIC_API_KEY')?.trim();
  if (!apiKey) throw new Fail('La IA todavía no está activada: falta la clave de Claude en el servidor.', 503);
  const claude = new Anthropic({ apiKey });
  const rows: any[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db.from('library_items').select('release,moods,plays').eq('user_id', userId).order('release_id').range(from, from + 999);
    if (error) throw error;
    rows.push(...data);
    if (data.length < 1000) break;
  }
  if (!rows.length) throw new Fail('Agrega algunos discos a tu biblioteca primero.');
  const { data: allowed, error } = await db.rpc('use_ai_quota');
  if (error) throw error;
  if (!allowed) throw new Fail('Ya usaste tus 10 pedidos de hoy. Mañana puedes pedir más.', 429);

  const ask = typeof wish === 'string' ? wish.trim().slice(0, 300) : '';
  const res = await claude.beta.messages.create({
    model: 'claude-opus-5-5',
    max_tokens: 16000,
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    output_config: { effort: 'medium', format: { type: 'json_schema', schema: SCHEMA } },
    system: SYSTEM,
    messages: [{ role: 'user', content: `<biblioteca>\n${describeLibrary(rows)}\n</biblioteca>\n\n<pedido>${ask || 'Sin pedido especial: sorpréndeme con buenas compras.'}</pedido>` }],
  }).catch(e => {
    if (!(e instanceof Anthropic.APIError)) throw e;
    console.error('claude', e.status, e.message);
    if (e.status === 401 || e.status === 403) throw new Fail('La clave de Claude del servidor no es válida.', 503);
    if (/credit balance/i.test(e.message)) throw new Fail('La cuenta de Claude del servidor no tiene saldo.', 503);
    throw new Fail('La IA no está respondiendo. Prueba en unos minutos.', 502);
  });
  if (res.stop_reason === 'refusal') throw new Fail('La IA no pudo con ese pedido. Prueba a decirlo de otra forma.');
  const text = res.content.flatMap(b => (b.type === 'text' ? [b.text] : [])).join('');
  if (res.stop_reason !== 'end_turn') throw new Fail('La IA no alcanzó a terminar. Prueba otra vez.', 502);
  return { recs: parseRecs(text) };
});
