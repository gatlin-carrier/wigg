-- WIGG 2.0 rating flow (#79): "When did it click for you?"
-- One answer per person, title and aspect. A time range is stored only when it clicked,
-- so "never clicked" and "still playing" never become made-up positions.
-- Additive: nothing existing changes.

create table if not exists public.click_reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  media_id uuid not null references public.media(id) on delete cascade,
  aspect text not null check (aspect in ('gameplay', 'story', 'both')),
  outcome text not null check (outcome in ('clicked', 'never', 'still_playing')),
  click_range text check (
    click_range in ('immediately', 'first-hour', '1-3h', '3-5h', '5-10h', '10-20h', '20h+')
  ),
  note text check (note is null or char_length(note) <= 280),
  spoiler public.spoiler_level not null default '0',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint click_reports_range_only_when_clicked check ((outcome = 'clicked') = (click_range is not null)),
  constraint click_reports_one_per_aspect unique (user_id, media_id, aspect)
);

create index if not exists click_reports_media_id_idx on public.click_reports (media_id);

create or replace function public.touch_click_report()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists click_reports_touch on public.click_reports;
create trigger click_reports_touch
  before update on public.click_reports
  for each row execute function public.touch_click_report();

alter table public.click_reports enable row level security;

-- Readable like wigg_points, so game pages can count answers for everyone.
drop policy if exists click_reports_select_all on public.click_reports;
create policy click_reports_select_all on public.click_reports
  for select using (true);

drop policy if exists click_reports_insert_own on public.click_reports;
create policy click_reports_insert_own on public.click_reports
  for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists click_reports_update_own on public.click_reports;
create policy click_reports_update_own on public.click_reports
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists click_reports_delete_own on public.click_reports;
create policy click_reports_delete_own on public.click_reports
  for delete to authenticated using (auth.uid() = user_id);

grant select on public.click_reports to anon, authenticated;
grant insert, update, delete on public.click_reports to authenticated;
