import { PGlite } from '@electric-sql/pglite';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { before, test } from 'node:test';

// Ejecuta la migración real en Postgres (en memoria), imitando lo que Supabase ya trae creado.
const db = new PGlite();
const A = '00000000-0000-4000-8000-00000000000a', B = '00000000-0000-4000-8000-00000000000b', C = '00000000-0000-4000-8000-00000000000c', D = '00000000-0000-4000-8000-00000000000d';

before(async () => {
  await db.exec(`
    create role anon; create role authenticated;
    create schema auth; create schema storage;
    create table auth.users (id uuid primary key, raw_user_meta_data jsonb);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.uid', true), '')::uuid $$;
    grant usage on schema auth, public, storage to anon, authenticated; grant execute on function auth.uid() to anon, authenticated;
    create table storage.buckets (id text, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
    create table storage.objects (bucket_id text, name text);
    create function storage.foldername(n text) returns text[] language sql as $$ select string_to_array(n, '/') $$;`);
  await db.exec(readFileSync(new URL('../supabase/migrations/20261214000000_inicio.sql', import.meta.url), 'utf8'));
  for (const [id, n] of [[A, 'ana'], [B, 'beto'], [C, 'carla'], [D, 'dani']]) await db.query('insert into auth.users values ($1, $2)', [id, JSON.stringify({ username: n })]);
});

async function as(user: string | null, sql: string, args: unknown[] = []): Promise<any[]> {
  return db.transaction(async tx => {
    await tx.query(`select set_config('request.uid', $1, true)`, [user ?? '']);
    await tx.exec(`set local role ${user ? 'authenticated' : 'anon'}`);
    return (await tx.query(sql, args)).rows;
  }) as Promise<any[]>;
}
const rel = (id: string) => JSON.stringify({ id, title: 'Revolver', artist: 'The Beatles' });
const add = 'insert into library_items (user_id, release_id, release, notes) values ($1, $2, $3, $4)';

test('el nombre de usuario es único y válido', async () => {
  await assert.rejects(db.query('insert into auth.users values (gen_random_uuid(), $1)', ['{"username":"ANA"}']));
  await assert.rejects(db.query('insert into auth.users values (gen_random_uuid(), $1)', ['{"username":"a b"}']));
});

test('biblioteca: cada quien la suya; la pública se ve sin notas', async () => {
  await as(A, add, [A, 'd:1', rel('d:1'), 'secreto']);
  await assert.rejects(as(B, add, [A, 'd:2', rel('d:2'), null]));
  assert.equal((await as(B, 'select * from library_items')).length, 0);
  const seen = await as(B, 'select * from public_library($1)', [A]);
  assert.equal(seen.length, 1);
  assert.ok(!JSON.stringify(seen).includes('secreto'));
  await as(A, 'update profiles set is_public = false where id = $1', [A]);
  assert.equal((await as(B, 'select * from public_library($1)', [A])).length, 0);
  assert.equal((await as(B, 'select * from profiles where id = $1', [A])).length, 0);
  await as(A, 'update profiles set is_public = true where id = $1', [A]);
  await as(B, `update profiles set bio = 'hack' where id = $1`, [A]);
  assert.equal((await as(A, 'select bio from profiles where id = $1', [A]))[0].bio, null);
});

test('aportes: se aprueban con dos confirmaciones ajenas', async () => {
  const ins = 'insert into contributions (user_id, title, artist, country, genres) values ($1, $2, $3, $4, $5)';
  await as(A, ins, [A, 'Canción', 'Los Ángeles Ñ', 'Chile', ['Rock']]);
  await assert.rejects(as(A, `insert into contributions (user_id, title, artist, status) values ($1, 'x', 'y', 'approved')`, [A]));
  await assert.rejects(as(B, ins, [A, 'x', 'y', null, []]));
  const id = (await as(B, 'select id from contributions'))[0].id;
  await assert.rejects(as(B, `update contributions set status = 'approved'`));
  const vote = 'insert into contribution_votes values ($1, $2, $3) on conflict (contribution_id, user_id) do update set approve = excluded.approve';
  await assert.rejects(as(A, vote, [id, A, true]), 'no puedo votar mi propio aporte');
  await as(B, vote, [id, B, false]);
  await as(B, vote, [id, B, true]);
  const status = async () => (await as(C, 'select status from contributions where id = $1', [id]))[0].status;
  assert.equal(await status(), 'pending');
  await as(C, vote, [id, C, true]);
  assert.equal(await status(), 'approved');
  assert.equal((await as(D, `select id from contributions where status = 'approved' and search_text ilike '%angeles%' and search_text ilike '%cancion%'`)).length, 1);
  await assert.rejects(as(D, vote, [id, D, false]), 'ya está cerrado');
});

test('recomendaciones: solo las ve quien corresponde y solo responde quien la recibe', async () => {
  const ins = 'insert into suggestions (from_user, to_user, release, message) values ($1, $2, $3, $4)';
  await as(B, ins, [B, A, rel('d:9'), 'Te va a gustar']);
  await assert.rejects(as(B, ins, [B, A, rel('d:9'), 'otra vez']), 'repetida');
  await assert.rejects(as(B, ins, [C, A, rel('d:8'), 'suplantación']));
  assert.equal((await as(C, 'select * from suggestions')).length, 0);
  await as(B, `update suggestions set status = 'saved'`);
  assert.equal((await as(A, 'select status from suggestions'))[0].status, 'new');
  await assert.rejects(as(A, `update suggestions set message = 'x'`));
  await as(A, `update suggestions set status = 'saved'`);
  assert.equal((await as(B, 'select status from suggestions'))[0].status, 'saved');
  await as(D, 'update profiles set is_public = false where id = $1', [D]);
  await assert.rejects(as(B, ins, [B, D, rel('d:9'), '']), 'perfil privado');
});

test('IA: diez pedidos por día', async () => {
  for (let i = 0; i < 10; i++) assert.equal((await as(A, 'select use_ai_quota() ok'))[0].ok, true);
  assert.equal((await as(A, 'select use_ai_quota() ok'))[0].ok, false);
  await assert.rejects(as(A, 'update ai_usage set used = 0'));
});

test('sin sesión no se ve nada', async () => {
  for (const t of ['profiles', 'library_items', 'contributions', 'suggestions']) await assert.rejects(as(null, `select * from ${t}`));
  await assert.rejects(as(null, 'select * from public_library($1)', [A]));
});

test('fotos: cada persona sube solo a su carpeta', async () => {
  await db.exec('alter table storage.objects enable row level security; grant insert on storage.objects to authenticated');
  await as(A, `insert into storage.objects values ('aportes', $1)`, [`${A}/x.jpg`]);
  await assert.rejects(as(B, `insert into storage.objects values ('aportes', $1)`, [`${A}/y.jpg`]));
});

test('borrar la cuenta elimina lo personal y conserva los aportes sin autor', async () => {
  await as(A, 'select delete_my_account()');
  assert.equal((await db.query('select 1 from auth.users')).rows.length, 3);
  assert.equal((await db.query('select 1 from library_items')).rows.length, 0);
  assert.equal(((await db.query('select user_id from contributions')).rows[0] as any).user_id, null);
});
