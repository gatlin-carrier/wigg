-- Lets a rating say which episode or chapter it is about, and keeps one rating per person for each.

alter table public.wigg_points
  add column if not exists unit_kind text,
  add column if not exists unit_season int,
  add column if not exists unit_number int;

comment on column public.wigg_points.unit_season is '1 for books, podcasts and anything else without seasons';

alter table public.wigg_points drop constraint if exists wigg_points_unit_complete;
alter table public.wigg_points add constraint wigg_points_unit_complete check (
  num_nonnulls(unit_kind, unit_season, unit_number) in (0, 3)
  and unit_kind in ('episode', 'chapter', 'issue')
  and unit_season > 0
  and unit_number > 0
);

-- Rating the same episode again replaces the first rating. Points without a unit
-- (films, games, quick adds) have empty columns here, and empty never counts as the same.
alter table public.wigg_points drop constraint if exists wigg_points_one_per_unit;
alter table public.wigg_points add constraint wigg_points_one_per_unit
  unique (user_id, media_id, unit_season, unit_number);

-- Keeps "first good" in step with a person's ratings. The old version compared a uuid
-- with text, so saving a good rating at a percent position always failed.
create or replace function public.update_user_first_good()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  v_user uuid := coalesce(new.user_id, old.user_id);
  v_media uuid := coalesce(new.media_id, old.media_id);
  v_first numeric;
begin
  select min(pos_value) into v_first
  from public.wigg_points
  where user_id = v_user
    and media_id = v_media
    and pos_kind = 'percent'
    and pos_value between 0 and 100
    and tags && array['rating_1', 'rating_2', 'rating_3'];

  if v_first is null then
    delete from public.user_first_good
    where user_id = v_user and title_id = v_media::text;
  else
    insert into public.user_first_good (user_id, title_id, first_good_pct)
    values (v_user, v_media::text, v_first)
    on conflict (user_id, title_id) do update set
      first_good_pct = excluded.first_good_pct,
      updated_at = now();
  end if;

  return null;
end;
$$;

drop trigger if exists trigger_update_user_first_good on public.wigg_points;
create trigger trigger_update_user_first_good
  after insert or update or delete on public.wigg_points
  for each row execute function public.update_user_first_good();

-- Taking back your only good rating removes your "first good" row, so you need to be allowed to.
drop policy if exists user_first_good_delete on public.user_first_good;
create policy user_first_good_delete on public.user_first_good
  for delete using (auth.uid() = user_id);
