-- Rules that keep people to their own data. Applied to the live project by hand before this was merged.

-- 1. Saving a rating: only as yourself, and only when signed in.
-- "security invoker" makes it obey the table's own rules, and the check adds a clear message.
create or replace function public.add_wigg(
  in p_media_id uuid,
  in p_episode_id uuid,
  in p_user_id uuid,
  in p_pos_kind public.pos_type,
  in p_pos_value numeric,
  in p_span_start numeric default null,
  in p_span_end numeric default null,
  in p_tags text[] default '{}',
  in p_reason_short text default null,
  in p_spoiler public.spoiler_level default '0'
) returns uuid
language plpgsql
security invoker
set search_path = public
as $$
declare v_id uuid;
begin
  if current_user <> 'service_role' and p_user_id is distinct from auth.uid() then
    raise exception 'You can only add a wigg as yourself' using errcode = '42501';
  end if;

  if not exists (select 1 from public.profiles where id = p_user_id) then
    raise exception 'Profile not found for user %', p_user_id;
  end if;

  insert into public.wigg_points(
    media_id, episode_id, user_id, pos_kind, pos_value,
    span_start, span_end, tags, reason_short, spoiler
  ) values (
    p_media_id, p_episode_id, p_user_id, p_pos_kind, p_pos_value,
    p_span_start, p_span_end, p_tags, p_reason_short, p_spoiler
  ) returning id into v_id;

  return v_id;
end$$;

revoke execute on function public.add_wigg(uuid, uuid, uuid, public.pos_type, numeric, numeric, numeric, text[], text, public.spoiler_level) from public, anon;
grant execute on function public.add_wigg(uuid, uuid, uuid, public.pos_type, numeric, numeric, numeric, text[], text, public.spoiler_level) to authenticated, service_role;

-- Adding a title to the catalog also needs a sign-in, as it does in the app.
revoke execute on function public.upsert_media(public.media_type, text, int, int, int, jsonb) from public, anon;
grant execute on function public.upsert_media(public.media_type, text, int, int, int, jsonb) to authenticated, service_role;

-- 2. Usernames: everyone can read them, so never fill one in with an email address.
-- People without one show as "Anonymous" in the app until they pick a name on their profile.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, username)
  values (new.id, nullif(btrim(new.raw_user_meta_data ->> 'username'), ''));
  return new;
end;
$$;

-- 3. Profiles: only WIGG sets the trust score.
-- A blank username is stored as "none", because two people can't share the same blank one.
create or replace function public.protect_profile_fields()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if btrim(new.username) = '' then
    new.username := null;
  end if;

  if current_user in ('anon', 'authenticated') then
    if tg_op = 'INSERT' then
      new.trust_score := 1.0;
    elsif new.trust_score is distinct from old.trust_score then
      raise exception 'trust_score can only be changed by WIGG' using errcode = '42501';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists protect_profile_fields on public.profiles;
create trigger protect_profile_fields
  before insert or update on public.profiles
  for each row execute function public.protect_profile_fields();

-- Clear blank names and any that match the person's own email.
update public.profiles p
set username = null
from auth.users u
where u.id = p.id
  and (lower(p.username) = lower(u.email) or btrim(p.username) = '');

-- 4. Movie scenes: only WIGG sets the verified mark and the vote count.
create or replace function public.protect_scene_fields()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if current_user in ('anon', 'authenticated') then
    if tg_op = 'INSERT' then
      new.votes := 0;
      new.verified := false;
    elsif new.votes is distinct from old.votes or new.verified is distinct from old.verified then
      raise exception 'votes and verified can only be changed by WIGG' using errcode = '42501';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists protect_scene_fields on public.movie_scenes;
create trigger protect_scene_fields
  before insert or update on public.movie_scenes
  for each row execute function public.protect_scene_fields();

-- The vote counter runs with the owner's rights so it can still update the count.
-- It only ever adds up the votes, and nobody can call it directly.
create or replace function public.update_scene_vote_count()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.movie_scenes
  set votes = (
    select coalesce(sum(vote_type), 0)
    from public.movie_scene_votes
    where scene_id = coalesce(new.scene_id, old.scene_id)
  )
  where id = coalesce(new.scene_id, old.scene_id);

  return coalesce(new, old);
end;
$$;

-- 5. Reports: you can see the ones you made, not who reported whom.
-- You can still see all of them in the Supabase dashboard.
drop policy if exists "flags_select_moderate" on public.flags;
drop policy if exists "flags_select_own" on public.flags;
create policy "flags_select_own" on public.flags
  for select using (user_id = auth.uid());

-- 6. If a helper called exec_sql exists, only the server may use it.
do $$
declare f regprocedure;
begin
  for f in
    select p.oid::regprocedure from pg_proc p
    where p.pronamespace = 'public'::regnamespace and p.proname = 'exec_sql'
  loop
    execute format('revoke execute on function %s from public, anon, authenticated', f);
  end loop;
end$$;

-- 7. Stop, and undo everything above, if an older version of add_wigg is left over.
do $$
begin
  if exists (
    select from pg_proc
    where pronamespace = 'public'::regnamespace and proname = 'add_wigg' and prosecdef
  ) then
    raise exception 'An older version of add_wigg still exists. Drop it, then run this again. Nothing was changed.';
  end if;
end$$;
