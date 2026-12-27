-- Run once in the Supabase SQL Editor after creating your user in Authentication → Users.
-- Replace the placeholder with that user's UUID.
insert into public.app_owner (user_id)
values ('00000000-0000-0000-0000-000000000000')
on conflict (singleton) do update set user_id = excluded.user_id;
