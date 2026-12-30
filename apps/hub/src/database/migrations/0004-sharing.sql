-- The Members a Plan is shared with, one by one (ADR-0005). Its creator is not
-- among them.
create table plan_share (
  plan_id uuid not null references plan (id) on delete cascade,
  member_id bigint not null references member (id) on delete cascade,
  primary key (plan_id, member_id)
);

create index on plan_share (member_id);

-- The Members who have entered, with the only thing the others learn about them.
create view person as
select member.id, "user".name
from member
join account on account."providerId" = 'google' and account."accountId" = member.google_id
join "user" on "user".id = account."userId";
