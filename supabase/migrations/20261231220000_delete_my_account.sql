-- Lets a signed-in person delete their own WIGG account, as Apple and Google Play
-- require of apps that offer sign-up. Deleting the auth.users row removes the
-- profile, and every table that keeps a person's data (ratings, click reports,
-- lists, follows, likes, comments, notifications, push tokens) is removed with it
-- through ON DELETE CASCADE. Checked against the live schema Dec 31, 2026: every
-- foreign key to auth.users or public.profiles cascades, and no storage buckets exist.

create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then
    raise exception 'Sign in to delete your account.' using errcode = '28000';
  end if;

  delete from auth.users where id = me;
end;
$$;

comment on function public.delete_my_account() is
  'Deletes the calling user''s account and, by cascade, all of their WIGG data.';

revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
