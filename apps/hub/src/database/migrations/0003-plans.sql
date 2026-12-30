-- first_day and last_day are days of the calendar, not moments, so they never
-- shift with a time zone.
create table plan (
  id uuid primary key default gen_random_uuid(),
  creator_id bigint not null references member (id),
  title text not null check (title <> ''),
  first_day date not null,
  last_day date not null check (last_day >= first_day),
  time time,
  place text,
  map_url text check (map_url ~* '^https?://'),
  notes text,
  created_at timestamptz not null default now()
);

create index on plan (creator_id, last_day);
