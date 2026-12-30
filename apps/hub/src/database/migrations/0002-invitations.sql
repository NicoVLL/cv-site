-- Who may enter the Hub, and their Role. A row without google_id is an
-- invitation that nobody has used yet. The first time someone enters, their
-- Google account takes it, and from then on the account counts, not the address.
create table member (
  id bigint generated always as identity primary key,
  email text not null unique check (email = lower(email)),
  role text not null check (role in ('administrator', 'member')),
  google_id text unique,
  invited_at timestamptz not null default now()
);
