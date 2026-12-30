-- When each copy of this database was stored, so the Hub can tell when the last
-- one is too old.
create table backup (
  made_at timestamptz primary key default now()
);
