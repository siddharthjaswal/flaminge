create type public.garment_category as enum ('top', 'bottom', 'one_piece', 'outerwear', 'shoes');
create type public.render_status as enum ('queued', 'running', 'done', 'failed');

create table public.garments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  category public.garment_category not null,
  image_path text not null,
  source_url text,
  created_at timestamptz not null default now(),
  constraint garments_own_path check (starts_with(image_path, user_id::text || '/garments/'))
);
create index garments_user_idx on public.garments (user_id, created_at desc);

create table public.body_photos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique default auth.uid() references auth.users on delete cascade,
  image_path text not null,
  consented_at timestamptz not null default now(),
  constraint body_photos_own_path check (starts_with(image_path, user_id::text || '/body/'))
);

create table public.renders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  -- Hash of the body photo, garments and model: the same look is never paid for twice.
  cache_key text not null,
  status public.render_status not null default 'queued',
  provider text not null,
  image_path text,
  error text,
  attempts int not null default 1,
  created_at timestamptz not null default now(),
  started_at timestamptz not null default now(),
  unique (user_id, cache_key)
);
create index renders_user_idx on public.renders (user_id, created_at desc);
create index renders_started_idx on public.renders (started_at);

create table public.render_garments (
  render_id uuid not null references public.renders on delete cascade,
  garment_id uuid not null references public.garments on delete cascade,
  primary key (render_id, garment_id)
);
create index render_garments_garment_idx on public.render_garments (garment_id);

alter table public.garments enable row level security;
alter table public.body_photos enable row level security;
alter table public.renders enable row level security;
alter table public.render_garments enable row level security;

create policy "own garments" on public.garments for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own body photo" on public.body_photos for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Renders cost money, so people can read them but only the server can write them.
create policy "read own renders" on public.renders for select to authenticated
  using (user_id = (select auth.uid()));
create policy "read own render garments" on public.render_garments for select to authenticated
  using (exists (select 1 from public.renders r where r.id = render_id and r.user_id = (select auth.uid())));

-- Explicit grants, so this works whether or not the project auto-exposes new tables.
revoke all on public.garments, public.body_photos, public.renders, public.render_garments from anon, authenticated;
grant select, insert, update, delete on public.garments, public.body_photos to authenticated;
grant select on public.renders, public.render_garments to authenticated;
grant all on public.garments, public.body_photos, public.renders, public.render_garments to service_role;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('wardrobe', 'wardrobe', false, 10485760, array['image/jpeg']);

-- Files live at <user id>/<garments|body|renders>/<file>.jpg
create policy "read own files" on storage.objects for select to authenticated
  using (bucket_id = 'wardrobe' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "add own files" on storage.objects for insert to authenticated
  with check (bucket_id = 'wardrobe' and (storage.foldername(name))[1] = (select auth.uid())::text
    and (storage.foldername(name))[2] in ('garments', 'body'));
create policy "delete own files" on storage.objects for delete to authenticated
  using (bucket_id = 'wardrobe' and (storage.foldername(name))[1] = (select auth.uid())::text);
