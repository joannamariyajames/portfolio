-- Schema: tables, constraints and triggers.

-- Who may manage content. Deliberately unreachable through the API:
-- rows are added by the project owner in the SQL editor.
create table public.admin_users (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create function public.is_admin()
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (select 1 from public.admin_users where user_id = (select auth.uid()));
$$;

-- ---------- Validators ----------
create function public.is_web_url(value text)
returns boolean language sql immutable set search_path = ''
as $$ select value is null or value ~* '^https?://[^[:space:]]+$' $$;

-- A contact destination: web, mail or phone. Blocks javascript:, data: and friends.
create function public.is_contact_url(value text)
returns boolean language sql immutable set search_path = ''
as $$ select value ~* '^(https?://[^[:space:]]+|mailto:[^[:space:]]+|tel:[+0-9() -]+)$' $$;

-- [{ "label": "...", "url": "..." }] where url is a contact URL or a path on this site.
create function public.valid_links(value jsonb)
returns boolean language plpgsql immutable set search_path = ''
as $$
declare item jsonb;
begin
  if jsonb_typeof(value) <> 'array' or jsonb_array_length(value) > 12 then return false; end if;
  for item in select * from jsonb_array_elements(value) loop
    if jsonb_typeof(item) <> 'object'
      or coalesce(length(item ->> 'label'), 0) not between 1 and 80
      or item ->> 'url' is null
      or not (public.is_contact_url(item ->> 'url') or item ->> 'url' ~ '^/([^/[:space:]\\][^[:space:]\\]*)?$')
    then return false; end if;
  end loop;
  return true;
end $$;

-- [{ "path": "...", "alt": "..." }]
create function public.valid_photos(value jsonb)
returns boolean language plpgsql immutable set search_path = ''
as $$
declare item jsonb;
begin
  if jsonb_typeof(value) <> 'array' or jsonb_array_length(value) > 40 then return false; end if;
  for item in select * from jsonb_array_elements(value) loop
    if jsonb_typeof(item) <> 'object'
      or coalesce(length(item ->> 'path'), 0) not between 1 and 300
      or coalesce(length(item ->> 'alt'), 0) > 300
    then return false; end if;
  end loop;
  return true;
end $$;

create function public.touch_updated_at()
returns trigger language plpgsql set search_path = ''
as $$
begin
  -- Reordering alone should not make an entry look freshly edited.
  if (to_jsonb(new) - 'sort_order' - 'updated_at') is distinct from (to_jsonb(old) - 'sort_order' - 'updated_at') then
    new.updated_at := now();
  end if;
  return new;
end $$;

-- ---------- Tables ----------
create table public.profiles (
  id smallint primary key default 1 check (id = 1), -- a single site owner
  name text not null check (length(btrim(name)) between 1 and 120),
  role_line text not null default '' check (length(role_line) <= 160),
  headline text not null default '' check (length(headline) <= 200),
  intro text not null default '' check (length(intro) <= 600),
  about_heading text not null default '' check (length(about_heading) <= 160),
  about_body text not null default '' check (length(about_body) <= 10000),
  statements text[] not null default '{}' check (cardinality(statements) <= 8),
  details jsonb not null default '[]' check (jsonb_typeof(details) = 'array' and jsonb_array_length(details) <= 12),
  portrait_path text,
  portrait_alt text not null default '' check (length(portrait_alt) <= 300),
  gallery jsonb not null default '[]' check (public.valid_photos(gallery)),
  closing_line text not null default '' check (length(closing_line) <= 200),
  email text not null default '' check (email = '' or email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'),
  location text not null default '' check (length(location) <= 120),
  updated_at timestamptz not null default now()
);

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) <= 80),
  title text not null check (length(btrim(title)) between 1 and 160),
  summary text not null default '' check (length(summary) <= 600),
  problem text not null default '' check (length(problem) <= 10000),
  approach text not null default '' check (length(approach) <= 10000),
  learned text not null default '' check (length(learned) <= 10000),
  documentation text not null default '' check (length(documentation) <= 20000),
  documentation_url text check (public.is_web_url(documentation_url)),
  technologies text[] not null default '{}' check (cardinality(technologies) <= 30),
  categories text[] not null default '{}' check (cardinality(categories) <= 10),
  status text check (status in ('idea', 'in_progress', 'completed', 'paused', 'archived')),
  month smallint check (month between 1 and 12),
  year smallint check (year between 1990 and 2100),
  cover_path text,
  cover_alt text not null default '' check (length(cover_alt) <= 300),
  gallery jsonb not null default '[]' check (public.valid_photos(gallery)),
  repo_url text check (public.is_web_url(repo_url)),
  demo_url text check (public.is_web_url(demo_url)),
  featured boolean not null default false,
  published boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint projects_date_complete check ((month is null) = (year is null))
);

create table public.timeline_entries (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(btrim(title)) between 1 and 160),
  category text not null check (length(btrim(category)) between 1 and 60),
  description text not null default '' check (length(description) <= 5000),
  month smallint check (month between 1 and 12),
  year smallint check (year between 1990 and 2100),
  image_path text,
  image_alt text not null default '' check (length(image_alt) <= 300),
  technologies text[] not null default '{}' check (cardinality(technologies) <= 30),
  links jsonb not null default '[]' check (public.valid_links(links)),
  published boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint timeline_date_complete check ((month is null) = (year is null))
);

create table public.skills (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(btrim(name)) between 1 and 80),
  group_name text not null check (length(btrim(group_name)) between 1 and 60),
  status text not null default 'worked' check (status in ('comfortable', 'learning', 'experimented', 'worked', 'interest')),
  note text not null default '' check (length(note) <= 600),
  published boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.hobbies (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(btrim(title)) between 1 and 60),
  kicker text not null default '' check (length(kicker) <= 80),
  description text not null default '' check (length(description) <= 3000),
  topics text[] not null default '{}' check (cardinality(topics) <= 12),
  photos jsonb not null default '[]' check (public.valid_photos(photos)),
  published boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.social_links (
  id uuid primary key default gen_random_uuid(),
  label text not null check (length(btrim(label)) between 1 and 60),
  url text not null check (public.is_contact_url(url) and length(url) <= 500),
  published boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

do $$
declare t text;
begin
  foreach t in array array['profiles', 'projects', 'timeline_entries', 'skills', 'hobbies', 'social_links'] loop
    execute format('create trigger touch_updated_at before update on public.%I for each row execute function public.touch_updated_at()', t);
  end loop;
end $$;

-- Atomic reordering. Runs with the caller's rights, so RLS still applies.
create function public.set_sort_order(target text, ids uuid[])
returns void language plpgsql security invoker set search_path = ''
as $$
begin
  if target not in ('projects', 'timeline_entries', 'skills', 'hobbies', 'social_links') then
    raise exception 'Unknown content type';
  end if;
  if not public.is_admin() then
    raise exception 'Not authorised' using errcode = '42501';
  end if;
  execute format(
    'update public.%I as t set sort_order = o.position * 10 from unnest($1) with ordinality as o(id, position) where t.id = o.id',
    target
  ) using ids;
end $$;
