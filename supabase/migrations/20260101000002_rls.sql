-- Row Level Security. This, not the hidden /admin route, is what protects content.

alter table public.admin_users enable row level security;
-- No policies on purpose: nobody can read or change the admin list through the API.
revoke all on public.admin_users from anon, authenticated;

revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;
revoke all on function public.set_sort_order(text, uuid[]) from public, anon;
grant execute on function public.set_sort_order(text, uuid[]) to authenticated;

-- Profile: the public site needs it; only an admin writes it.
alter table public.profiles enable row level security;
revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to anon;
grant select, insert, update on public.profiles to authenticated;

create policy "Anyone reads the profile" on public.profiles
  for select to anon, authenticated using (true);
create policy "Admins create the profile" on public.profiles
  for insert to authenticated with check ((select public.is_admin()));
create policy "Admins update the profile" on public.profiles
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

-- Content tables: the public sees published rows only.
do $$
declare t text;
begin
  foreach t in array array['projects', 'timeline_entries', 'skills', 'hobbies', 'social_links'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);

    execute format('create policy "Public reads published rows" on public.%I for select to anon, authenticated using (published)', t);
    execute format('create policy "Admins read every row" on public.%I for select to authenticated using ((select public.is_admin()))', t);
    execute format('create policy "Admins insert" on public.%I for insert to authenticated with check ((select public.is_admin()))', t);
    execute format('create policy "Admins update" on public.%I for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()))', t);
    execute format('create policy "Admins delete" on public.%I for delete to authenticated using ((select public.is_admin()))', t);
  end loop;
end $$;
