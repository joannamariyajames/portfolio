-- Run once in the Supabase SQL editor, AFTER creating your user under
-- Authentication → Users. Replace the address with your own login email.
-- Do not commit your real address.
insert into public.admin_users (user_id)
select id from auth.users where email = 'you@example.com'
on conflict (user_id) do nothing;

-- Should return exactly one row.
select u.email, a.created_at
from public.admin_users a
join auth.users u on u.id = a.user_id;
