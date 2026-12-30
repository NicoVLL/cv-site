-- Whoever makes the copies can read everything and only say when they made one.
-- It runs after every migration, because the grants do not include later tables
-- and a restored database comes without them. It cannot enter until
-- backup/commands/allow-copies gives it a password.
do $$
begin
  if not exists (select from pg_roles where rolname = 'hub_backup') then
    create role hub_backup nologin;
  end if;
end
$$;
grant usage on schema public to hub_backup;
grant select on all tables in schema public to hub_backup;
grant select on all sequences in schema public to hub_backup;
grant insert on backup to hub_backup;
