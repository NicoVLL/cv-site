-- An Idea is a row with no days yet. Giving it some turns it into a Plan, so its
-- details and the people it is shared with stay as they are.
alter table plan
  alter column first_day drop not null,
  alter column last_day drop not null,
  add check ((first_day is null) = (last_day is null)),
  add check (time is null or first_day is not null);
