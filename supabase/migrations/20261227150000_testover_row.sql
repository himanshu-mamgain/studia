-- testover (daily DevOps tests, https://himanshu-mamgain.github.io/testover/) joins Studia and keeps
-- its results in its own app_progress row (app = 'testover'). Same row-level security as the other
-- apps' rows: you read and write only your own. Run once in the project's SQL editor.

alter table public.app_progress drop constraint if exists app_progress_app_check;
alter table public.app_progress
  add constraint app_progress_app_check check (app in ('structura', 'schemata', 'dsa-atlas', 'studia', 'testover'));
