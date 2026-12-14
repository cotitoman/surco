-- Surco: perfiles, bibliotecas, aportes al catálogo y recomendaciones entre personas.

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text not null check (username ~ '^[A-Za-z0-9_]{3,24}$'),
  bio text check (length(bio) <= 160),
  city text check (length(city) <= 60),
  is_public boolean not null default true,
  created_at timestamptz not null default now()
);
create unique index profiles_username on public.profiles (lower(username));

create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, username) values (new.id, new.raw_user_meta_data ->> 'username');
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create table public.library_items (
  user_id uuid not null references public.profiles (id) on delete cascade,
  release_id text not null check (length(release_id) <= 100),
  release jsonb not null check (length(release::text) <= 20000),
  moods text[] not null default '{}' check (cardinality(moods) <= 12),
  plays integer not null default 0 check (plays >= 0),
  last_played timestamptz,
  condition text check (length(condition) <= 40),
  notes text check (length(notes) <= 2000),
  added_at timestamptz not null default now(),
  primary key (user_id, release_id)
);

create table public.contributions (
  id uuid primary key default gen_random_uuid(),
  -- Si alguien borra su cuenta, sus aportes quedan sin autor.
  user_id uuid references public.profiles (id) on delete set null,
  title text not null check (length(title) between 1 and 200),
  artist text not null check (length(artist) between 1 and 200),
  year integer check (year between 1870 and 2200),
  country text check (length(country) <= 60),
  label text check (length(label) <= 100),
  catno text check (length(catno) <= 60),
  format text check (length(format) <= 40),
  genres text[] not null default '{}' check (cardinality(genres) <= 10),
  styles text[] not null default '{}' check (cardinality(styles) <= 10),
  barcode text check (length(barcode) <= 40),
  notes text check (length(notes) <= 1200),
  tracks text[] not null default '{}' check (cardinality(tracks) <= 80),
  cover text check (cover like 'https://%' and length(cover) <= 500),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now(),
  -- Sin tildes y en minúsculas, igual que norm() en la app.
  search_text text generated always as (
    translate(lower(artist || ' ' || title || ' ' || coalesce(label, '') || ' ' || coalesce(catno, '') || ' ' ||
      coalesce(barcode, '') || ' ' || coalesce(country, '')), 'áàäâãéèëêíìïîóòöôõúùüûñç', 'aaaaaeeeeiiiiooooouuuunc')
  ) stored
);
create index contributions_status on public.contributions (status, created_at desc);
create index contributions_user on public.contributions (user_id);

create table public.contribution_votes (
  contribution_id uuid not null references public.contributions (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  approve boolean not null,
  primary key (contribution_id, user_id)
);
create index contribution_votes_user on public.contribution_votes (user_id);

-- Entra al catálogo con 2 confirmaciones netas; se rechaza con 3 votos netos en contra.
create function public.tally_votes() returns trigger
language plpgsql security definer set search_path = '' as $$
declare net integer;
begin
  perform 1 from public.contributions where id = new.contribution_id for update;
  select coalesce(sum(case when approve then 1 else -1 end), 0) into net
    from public.contribution_votes where contribution_id = new.contribution_id;
  update public.contributions set status = case when net >= 2 then 'approved' when net <= -3 then 'rejected' else 'pending' end
    where id = new.contribution_id and status = 'pending';
  return new;
end $$;
create trigger on_vote after insert or update on public.contribution_votes
  for each row execute function public.tally_votes();

create table public.suggestions (
  id uuid primary key default gen_random_uuid(),
  from_user uuid not null references public.profiles (id) on delete cascade,
  to_user uuid not null references public.profiles (id) on delete cascade,
  release jsonb not null check (length(release::text) <= 20000 and release ? 'id'),
  message text not null default '' check (length(message) <= 280),
  status text not null default 'new' check (status in ('new', 'saved', 'dismissed')),
  created_at timestamptz not null default now(),
  check (from_user <> to_user)
);
create unique index suggestions_once on public.suggestions (from_user, to_user, (release ->> 'id'));
create index suggestions_inbox on public.suggestions (to_user, created_at desc);

create table public.ai_usage (
  user_id uuid not null references public.profiles (id) on delete cascade,
  day date not null default current_date,
  used integer not null default 0,
  primary key (user_id, day)
);

-- ───────── Permisos ─────────
alter table public.profiles enable row level security;
alter table public.library_items enable row level security;
alter table public.contributions enable row level security;
alter table public.contribution_votes enable row level security;
alter table public.suggestions enable row level security;
alter table public.ai_usage enable row level security;

revoke all on public.profiles, public.library_items, public.contributions, public.contribution_votes, public.suggestions, public.ai_usage from anon, authenticated;
grant select on public.profiles to authenticated;
grant update (username, bio, city, is_public) on public.profiles to authenticated;
grant select, insert, update, delete on public.library_items to authenticated;
grant select on public.contributions to authenticated;
grant insert (user_id, title, artist, year, country, label, catno, format, genres, styles, barcode, notes, tracks, cover) on public.contributions to authenticated;
grant select, insert, update on public.contribution_votes to authenticated;
grant select on public.suggestions to authenticated;
grant insert (from_user, to_user, release, message) on public.suggestions to authenticated;
grant update (status) on public.suggestions to authenticated;

create policy "ver perfiles públicos y el propio" on public.profiles for select to authenticated
  using (is_public or id = (select auth.uid()));
create policy "editar el propio perfil" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- Las notas son privadas: la tabla solo la lee su dueño; los demás usan public_library().
create policy "mi biblioteca" on public.library_items for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy "ver aportes" on public.contributions for select to authenticated
  using (status <> 'rejected' or user_id = (select auth.uid()));
create policy "aportar" on public.contributions for insert to authenticated
  with check (user_id = (select auth.uid()));

-- security definer: saltarse RLS aquí evita que las dos tablas se consulten en círculo.
create function public.can_vote(contribution uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.contributions
    where id = contribution and status = 'pending' and user_id is distinct from (select auth.uid()))
$$;
create policy "ver votos" on public.contribution_votes for select to authenticated using (true);
create policy "votar aportes ajenos" on public.contribution_votes for insert to authenticated
  with check (user_id = (select auth.uid()) and public.can_vote(contribution_id));
create policy "cambiar mi voto" on public.contribution_votes for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()) and public.can_vote(contribution_id));

create function public.can_suggest(target uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = target and is_public)
    and (select count(*) < 30 from public.suggestions where from_user = (select auth.uid()) and created_at > now() - interval '1 day')
$$;
create policy "ver las mías" on public.suggestions for select to authenticated
  using (to_user = (select auth.uid()) or from_user = (select auth.uid()));
create policy "recomendar" on public.suggestions for insert to authenticated
  with check (from_user = (select auth.uid()) and public.can_suggest(to_user));
create policy "responder las recibidas" on public.suggestions for update to authenticated
  using (to_user = (select auth.uid())) with check (to_user = (select auth.uid()));

create function public.public_library(owner uuid)
returns table (release jsonb, moods text[], added_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select l.release, l.moods, l.added_at
    from public.library_items l join public.profiles p on p.id = l.user_id
   where l.user_id = owner and (p.is_public or p.id = (select auth.uid()))
   order by l.added_at desc
$$;

-- Máximo 10 pedidos a la IA por persona y día.
create function public.use_ai_quota() returns boolean
language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  if auth.uid() is null then return false; end if;
  insert into public.ai_usage as u (user_id, used) values (auth.uid(), 1)
    on conflict (user_id, day) do update set used = u.used + 1 where u.used < 10
    returning used into n;
  return n is not null;
end $$;

create function public.delete_my_account() returns void
language sql security definer set search_path = '' as $$
  delete from auth.users where id = (select auth.uid())
$$;

revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function public.can_vote(uuid), public.can_suggest(uuid), public.public_library(uuid), public.use_ai_quota(), public.delete_my_account() to authenticated;

-- ───────── Fotos de los aportes ─────────
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('aportes', 'aportes', true, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'image/heic']);
create policy "subir fotos a mi carpeta" on storage.objects for insert to authenticated
  with check (bucket_id = 'aportes' and (storage.foldername(name))[1] = (select auth.uid())::text);
