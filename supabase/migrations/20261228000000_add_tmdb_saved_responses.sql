-- Last good TMDB answers, so a short TMDB outage doesn't empty the app.
-- Only the tmdb Edge Function reads and writes them, using the service role.

create table if not exists public.tmdb_saved_responses (
  id text primary key, -- the TMDB path and query, never the API key
  kind text not null check (kind in ('list', 'title')),
  body jsonb not null,
  fetched_at timestamptz not null default now()
);

create index if not exists tmdb_saved_responses_fetched_at_idx
  on public.tmdb_saved_responses (fetched_at desc);

-- No policies on purpose: with row level security on and no policy, visitors and
-- signed-in users can't read or change anything here. The service role skips RLS.
alter table public.tmdb_saved_responses enable row level security;
revoke all on public.tmdb_saved_responses from anon, authenticated;

-- Saves one answer and keeps the table small.
create or replace function public.save_tmdb_response(
  in p_id text,
  in p_kind text,
  in p_body jsonb
) returns void
language plpgsql
set search_path = public
as $$
begin
  insert into public.tmdb_saved_responses as saved (id, kind, body)
  values (p_id, p_kind, p_body)
  on conflict (id) do update
    set body = excluded.body, fetched_at = now()
    where saved.fetched_at < now() - interval '1 hour';

  -- Already saved within the hour, so there is nothing to write or tidy
  if not found then
    return;
  end if;

  -- TMDB limits how long its data may be kept, so drop copies after 30 days
  delete from public.tmdb_saved_responses
  where fetched_at < now() - interval '30 days';

  -- Title pages have no natural limit, so keep only the 1,000 newest
  delete from public.tmdb_saved_responses
  where id in (
    select id from public.tmdb_saved_responses
    where kind = 'title'
    order by fetched_at desc
    offset 1000
  );
end$$;

revoke execute on function public.save_tmdb_response(text, text, jsonb) from public, anon, authenticated;
grant execute on function public.save_tmdb_response(text, text, jsonb) to service_role;
