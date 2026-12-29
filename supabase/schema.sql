-- Shaddy library. Run once in the Supabase SQL editor.
-- Anyone can read published shaders; only accounts listed in `owners` can write.

create table if not exists public.shaders (
  id text primary key check (id ~ '^[a-z0-9-]{1,64}$'),
  title text not null,
  author text not null default 'shaddy',
  code text not null,               -- canonical GLSL; the graph and the HLSL are derived from it
  layout jsonb not null default '{}', -- node positions only
  tex jsonb,                         -- which built-in texture each of the four slots starts with
  published boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.shaders add column if not exists tex jsonb;

create table if not exists public.owners (
  user_id uuid primary key references auth.users (id) on delete cascade
);

alter table public.shaders enable row level security;
alter table public.owners enable row level security;

drop policy if exists "read published" on public.shaders;
create policy "read published" on public.shaders for select using (published);

drop policy if exists "owners write" on public.shaders;
create policy "owners write" on public.shaders for all to authenticated
  using (exists (select 1 from public.owners o where o.user_id = auth.uid()))
  with check (exists (select 1 from public.owners o where o.user_id = auth.uid()));

drop policy if exists "owners read self" on public.owners;
create policy "owners read self" on public.owners for select to authenticated using (user_id = auth.uid());

-- After creating your account (Authentication > Users > Add user), make it an owner:
--   insert into public.owners (user_id) select id from auth.users where email = 'you@example.com';
