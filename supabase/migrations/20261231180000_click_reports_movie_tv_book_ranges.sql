-- WIGG 2.0 rating for movies, TV and books: "When did it click for you?" on each medium's own scale.
-- Movies in minutes (min-*), shows by episode (ep-*), books by how far in (pct-*).
-- Only widens the list of allowed ranges; no row changes, and game answers keep their ids.

alter table public.click_reports drop constraint if exists click_reports_click_range_check;

alter table public.click_reports
  add constraint click_reports_click_range_check check (
    click_range in (
      'immediately', 'first-hour', '1-3h', '3-5h', '5-10h', '10-20h', '20h+',
      'min-0-10', 'min-10-20', 'min-20-30', 'min-30-45', 'min-45-60', 'min-60-90', 'min-90+',
      'ep-1', 'ep-2', 'ep-3-4', 'ep-5-6', 'ep-7-10', 'ep-11-20', 'ep-21+',
      'pct-0-5', 'pct-5-10', 'pct-10-25', 'pct-25-40', 'pct-40-60', 'pct-60-80', 'pct-80+'
    )
  );
