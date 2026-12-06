-- =====================================================================
--  GTeams Migration Tracker v2 — Supabase schema
--  Supabase → SQL Editor → New query → paste → Run.   Then run seed.sql.
--
--  SECURITY MODEL
--  • Login uses Supabase Auth (bcrypt passwords, rate-limited, JWT sessions).
--  • YOU create each login in Supabase → Authentication → Users → Add user
--    (email = <username>@team.gteams.ai, set password, tick Auto Confirm).
--  • Only people listed in public.team_members (matched by email) can read
--    or write ANYTHING. Everyone else — including logged-out visitors and
--    any stray auth user — gets zero rows. Nothing is public.
--  • Turn OFF sign-ups: Authentication → Sign In / Providers → "Allow new
--    users to sign up" = off.
--  • created_by / assigned_by / updated_by / activity log are written by
--    triggers from the logged-in user's JWT, so they can't be faked.
--
--  ⚠ This script resets the tracker tables (it is safe on a fresh project
--    or over v1 of this tracker). Do not run it again once you have real data
--    unless you want to start over.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 0. Clean up v1 objects (if you ran the first version)
-- ---------------------------------------------------------------------
do $$
begin
  if exists (select 1 from pg_class c join pg_namespace n on n.oid = c.relnamespace
             where n.nspname = 'public' and c.relname = 'team_members' and c.relkind = 'v') then
    execute 'drop view public.team_members';
  end if;
end $$;
drop function if exists public.login(text, text) cascade;
drop function if exists public.whoami() cascade;
drop function if exists public.logout() cascade;
drop function if exists public.change_password(text, text) cascade;
drop table if exists public.notifications, public.card_dependencies, public.activity_log, public.comments, public.checklist_items, public.cards,
                     public.board_columns, public.boards, public.sessions, public.login_attempts,
                     public.members cascade;
drop table if exists public.team_members cascade;

-- ---------------------------------------------------------------------
-- 1. Team allow-list (who may use the tracker)
-- ---------------------------------------------------------------------
create table public.team_members (
  id           uuid primary key default gen_random_uuid(),
  username     text not null unique check (username ~ '^[a-z0-9._-]{2,32}$'),
  email        text not null unique check (email = lower(email)),
  display_name text not null check (length(display_name) between 1 and 60),
  role         text not null default 'member' check (role in ('admin','member')),
  color        text not null default '#1593b8' check (color ~ '^#[0-9a-fA-F]{6}$'),
  title        text,
  active       boolean not null default true,
  user_id      uuid unique references auth.users(id) on delete set null,
  created_at   timestamptz not null default now()
);

-- Who is calling? (null for anyone not on the allow-list)
create or replace function public.current_member_id()
returns uuid language sql stable security definer set search_path = public as $$
  select id from public.team_members
  where user_id = (select auth.uid()) and active
  limit 1
$$;

create or replace function public.is_member()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.team_members where user_id = (select auth.uid()) and active)
$$;

-- Link an auth user to the allow-list row with the same (confirmed) email
create or replace function public.link_auth_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.email is not null and new.email_confirmed_at is not null then
    update public.team_members
       set user_id = new.id
     where email = lower(new.email)
       and (user_id is null or user_id = new.id);
  end if;
  return new;
end $$;

drop trigger if exists on_auth_user_linked on auth.users;
create trigger on_auth_user_linked
  after insert or update of email, email_confirmed_at on auth.users
  for each row execute function public.link_auth_user();

-- When you add someone to team_members after creating their login, link them
create or replace function public.link_member_to_auth()
returns trigger language plpgsql security definer set search_path = public, auth as $$
begin
  new.email := lower(new.email);
  if new.user_id is null then
    select id into new.user_id from auth.users
     where lower(email) = new.email and email_confirmed_at is not null
     limit 1;
  end if;
  return new;
end $$;
create trigger team_members_link before insert or update of email on public.team_members
  for each row execute function public.link_member_to_auth();

-- ---------------------------------------------------------------------
-- 2. Tracker tables
-- ---------------------------------------------------------------------
create table public.boards (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (length(trim(name)) between 1 and 120),
  description text check (length(description) <= 2000),
  color       text not null default '#1593b8' check (color ~ '^#[0-9a-fA-F]{6}$'),
  icon        text not null default 'layout',
  position    double precision not null default 0,
  created_by  uuid references public.team_members(id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table public.board_columns (
  id          uuid primary key default gen_random_uuid(),
  board_id    uuid not null references public.boards(id) on delete cascade,
  name        text not null check (length(trim(name)) between 1 and 60),
  color       text not null default '#94a3b8' check (color ~ '^#[0-9a-fA-F]{6}$'),
  position    double precision not null default 0,
  is_done     boolean not null default false,
  wip_limit   int check (wip_limit is null or wip_limit between 1 and 999),
  created_by  uuid references public.team_members(id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index on public.board_columns(board_id, position);

create table public.cards (
  id           uuid primary key default gen_random_uuid(),
  board_id     uuid not null references public.boards(id) on delete cascade,
  column_id    uuid not null references public.board_columns(id) on delete cascade,
  title        text not null check (length(trim(title)) between 1 and 300),
  description  text check (length(description) <= 20000),
  section      text check (length(section) <= 80),
  category     text check (length(category) <= 60),
  change_type  text check (change_type in ('port','redesign','new','fix','remove','verify')),
  change_notes text check (length(change_notes) <= 20000),
  old_url      text check (old_url is null or old_url ~* '^https?://'),
  new_url      text check (new_url is null or new_url ~* '^https?://'),
  priority     text not null default 'medium' check (priority in ('low','medium','high','urgent')),
  labels       text[] not null default '{}' check (cardinality(labels) <= 20),
  start_date   date,
  due_date     date,
  position     double precision not null default 0,
  assignee_id  uuid references public.team_members(id) on delete set null,
  assigned_by  uuid references public.team_members(id) on delete set null,
  assigned_at  timestamptz,
  created_by   uuid references public.team_members(id) on delete set null,
  updated_by   uuid references public.team_members(id) on delete set null,
  completed_at timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index on public.cards(board_id);
create index on public.cards(column_id, position);
create index on public.cards(assignee_id);

create table public.checklist_items (
  id         uuid primary key default gen_random_uuid(),
  card_id    uuid not null references public.cards(id) on delete cascade,
  text       text not null check (length(trim(text)) between 1 and 500),
  done       boolean not null default false,
  position   double precision not null default 0,
  done_by    uuid references public.team_members(id) on delete set null,
  done_at    timestamptz,
  created_by uuid references public.team_members(id) on delete set null,
  created_at timestamptz not null default now()
);
create index on public.checklist_items(card_id, position);

create table public.comments (
  id         uuid primary key default gen_random_uuid(),
  card_id    uuid not null references public.cards(id) on delete cascade,
  author_id  uuid references public.team_members(id) on delete set null,
  body       text not null check (length(trim(body)) between 1 and 5000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.comments(card_id, created_at);

-- History survives deletes on purpose (no FKs)
create table public.activity_log (
  id         bigint generated always as identity primary key,
  board_id   uuid,
  card_id    uuid,
  actor_id   uuid,
  action     text not null,
  entity     text not null,
  summary    text not null,
  details    jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create index on public.activity_log(board_id, created_at desc);
create index on public.activity_log(card_id, created_at desc);

-- ---------------------------------------------------------------------
-- 3. Triggers — automatic "who did what"
-- ---------------------------------------------------------------------
create or replace function public.member_name(p uuid) returns text
language sql stable security definer set search_path = public as $$
  select coalesce((select display_name from public.team_members where id = p), 'System')
$$;

create or replace function public.log_activity(p_board uuid, p_card uuid, p_action text, p_entity text, p_summary text, p_details jsonb default '{}')
returns void language sql volatile security definer set search_path = public as $$
  insert into public.activity_log(board_id, card_id, actor_id, action, entity, summary, details)
  values (p_board, p_card, public.current_member_id(), p_action, p_entity, p_summary, coalesce(p_details, '{}'))
$$;

create or replace function public.touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;

create or replace function public.stamp_created_by() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.created_by := coalesce(public.current_member_id(), case when (select auth.uid()) is null then new.created_by end);
  return new;
end $$;

create or replace function public.cards_before() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  me uuid := public.current_member_id();
  done_col boolean;
begin
  select is_done into done_col from public.board_columns where id = new.column_id and board_id = new.board_id;
  if done_col is null then raise exception 'Column does not belong to this board'; end if;

  if tg_op = 'INSERT' then
    new.created_by := coalesce(me, case when (select auth.uid()) is null then new.created_by end);
    new.updated_by := new.created_by;
    if new.assignee_id is not null then new.assigned_by := new.created_by; new.assigned_at := now();
    else new.assigned_by := null; new.assigned_at := null; end if;
    new.completed_at := case when done_col then now() end;
  else
    new.created_by := old.created_by; new.created_at := old.created_at;
    new.updated_by := coalesce(me, old.updated_by);
    if new.assignee_id is distinct from old.assignee_id then
      new.assigned_by := case when new.assignee_id is null then null else me end;
      new.assigned_at := case when new.assignee_id is null then null else now() end;
    else
      new.assigned_by := old.assigned_by; new.assigned_at := old.assigned_at;
    end if;
    if new.column_id is distinct from old.column_id then
      new.completed_at := case when done_col then now() end;
    else
      new.completed_at := old.completed_at;
    end if;
  end if;
  return new;
end $$;

create or replace function public.cards_after() returns trigger
language plpgsql security definer set search_path = public as $$
declare changed text[] := '{}'; col_from text; col_to text;
begin
  if tg_op = 'INSERT' then
    perform public.log_activity(new.board_id, new.id, 'created', 'card', format('created "%s"', new.title));
    if new.assignee_id is not null then
      perform public.log_activity(new.board_id, new.id, 'assigned', 'card',
        format('assigned "%s" to %s', new.title, public.member_name(new.assignee_id)));
    end if;
    return new;
  elsif tg_op = 'DELETE' then
    if exists (select 1 from public.board_columns where id = old.column_id) then
      perform public.log_activity(old.board_id, old.id, 'deleted', 'card', format('deleted "%s"', old.title));
    end if;
    return old;
  end if;

  if new.column_id is distinct from old.column_id then
    select name into col_from from public.board_columns where id = old.column_id;
    select name into col_to   from public.board_columns where id = new.column_id;
    perform public.log_activity(new.board_id, new.id, case when (select is_done from public.board_columns where id = new.column_id) then 'completed' else 'moved' end, 'card',
      format('moved "%s" from %s to %s', new.title, coalesce(col_from, '?'), coalesce(col_to, '?')),
      jsonb_build_object('from', col_from, 'to', col_to));
  end if;
  if new.assignee_id is distinct from old.assignee_id then
    perform public.log_activity(new.board_id, new.id, case when new.assignee_id is null then 'unassigned' else 'assigned' end, 'card',
      case when new.assignee_id is null then format('unassigned "%s"', new.title)
           else format('assigned "%s" to %s', new.title, public.member_name(new.assignee_id)) end);
  end if;
  if new.title        is distinct from old.title        then changed := changed || 'title'::text; end if;
  if new.description  is distinct from old.description  then changed := changed || 'description'::text; end if;
  if new.section      is distinct from old.section      then changed := changed || 'section'::text; end if;
  if new.category     is distinct from old.category     then changed := changed || 'category'::text; end if;
  if new.change_type  is distinct from old.change_type  then changed := changed || 'change type'::text; end if;
  if new.change_notes is distinct from old.change_notes then changed := changed || 'change notes'::text; end if;
  if new.priority     is distinct from old.priority     then changed := changed || format('priority → %s', new.priority); end if;
  if new.due_date     is distinct from old.due_date     then changed := changed || format('due date → %s', coalesce(to_char(new.due_date, 'Mon DD'), 'none')); end if;
  if new.start_date   is distinct from old.start_date   then changed := changed || 'start date'::text; end if;
  if new.labels       is distinct from old.labels       then changed := changed || 'labels'::text; end if;
  if new.old_url is distinct from old.old_url or new.new_url is distinct from old.new_url then changed := changed || 'URLs'::text; end if;
  if new.board_id     is distinct from old.board_id     then changed := changed || 'board'::text; end if;
  if cardinality(changed) > 0 then
    perform public.log_activity(new.board_id, new.id, 'updated', 'card',
      format('updated %s on "%s"', array_to_string(changed, ', '), new.title));
  end if;
  return new;
end $$;

create or replace function public.boards_after() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    perform public.log_activity(new.id, null, 'created', 'board', format('created board "%s"', new.name));
  elsif tg_op = 'DELETE' then
    perform public.log_activity(old.id, null, 'deleted', 'board', format('deleted board "%s"', old.name));
    return old;
  elsif new.name is distinct from old.name then
    perform public.log_activity(new.id, null, 'renamed', 'board', format('renamed board "%s" to "%s"', old.name, new.name));
  elsif new.description is distinct from old.description or new.color is distinct from old.color then
    perform public.log_activity(new.id, null, 'updated', 'board', format('updated board "%s"', new.name));
  end if;
  return new;
end $$;

create or replace function public.columns_after() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    perform public.log_activity(new.board_id, null, 'created', 'column', format('added column "%s"', new.name));
  elsif tg_op = 'DELETE' then
    if exists (select 1 from public.boards where id = old.board_id) then
      perform public.log_activity(old.board_id, null, 'deleted', 'column', format('deleted column "%s"', old.name));
    end if;
    return old;
  elsif new.name is distinct from old.name then
    perform public.log_activity(new.board_id, null, 'renamed', 'column', format('renamed column "%s" to "%s"', old.name, new.name));
  elsif new.is_done is distinct from old.is_done or new.wip_limit is distinct from old.wip_limit or new.color is distinct from old.color then
    perform public.log_activity(new.board_id, null, 'updated', 'column', format('updated column "%s"', new.name));
  end if;
  return new;
end $$;

create or replace function public.checklist_before() returns trigger
language plpgsql security definer set search_path = public as $$
declare me uuid := public.current_member_id();
begin
  if tg_op = 'INSERT' then new.created_by := me; end if;
  if new.done and (tg_op = 'INSERT' or not old.done) then new.done_by := me; new.done_at := now();
  elsif not new.done then new.done_by := null; new.done_at := null;
  else new.done_by := old.done_by; new.done_at := old.done_at; end if;
  return new;
end $$;

create or replace function public.checklist_after() returns trigger
language plpgsql security definer set search_path = public as $$
declare c public.cards;
begin
  select * into c from public.cards where id = coalesce(new.card_id, old.card_id);
  if c.id is null then return coalesce(new, old); end if;
  if tg_op = 'UPDATE' and new.done is distinct from old.done then
    perform public.log_activity(c.board_id, c.id, case when new.done then 'checked' else 'unchecked' end, 'checklist',
      format('%s "%s" on "%s"', case when new.done then 'completed' else 'reopened' end, new.text, c.title));
  elsif tg_op = 'DELETE' then
    perform public.log_activity(c.board_id, c.id, 'deleted', 'checklist', format('removed checklist item "%s" from "%s"', old.text, c.title));
  end if;
  return coalesce(new, old);
end $$;

create or replace function public.comments_before() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then new.author_id := public.current_member_id();
  else new.author_id := old.author_id; new.card_id := old.card_id; new.created_at := old.created_at; new.updated_at := now(); end if;
  return new;
end $$;

create or replace function public.comments_after() returns trigger
language plpgsql security definer set search_path = public as $$
declare c public.cards;
begin
  select * into c from public.cards where id = new.card_id;
  perform public.log_activity(c.board_id, c.id, 'commented', 'comment', format('commented on "%s"', c.title),
    jsonb_build_object('excerpt', left(new.body, 160)));
  return new;
end $$;

create trigger boards_touch  before update on public.boards        for each row execute function public.touch_updated_at();
create trigger boards_stamp  before insert on public.boards        for each row execute function public.stamp_created_by();
create trigger boards_log    after insert or update or delete on public.boards for each row execute function public.boards_after();
create trigger columns_touch before update on public.board_columns for each row execute function public.touch_updated_at();
create trigger columns_stamp before insert on public.board_columns for each row execute function public.stamp_created_by();
create trigger columns_log   after insert or update or delete on public.board_columns for each row execute function public.columns_after();
create trigger cards_touch   before update on public.cards         for each row execute function public.touch_updated_at();
create trigger cards_b       before insert or update on public.cards for each row execute function public.cards_before();
create trigger cards_a       after insert or update or delete on public.cards for each row execute function public.cards_after();
create trigger checklist_b   before insert or update on public.checklist_items for each row execute function public.checklist_before();
create trigger checklist_a   after update or delete on public.checklist_items for each row execute function public.checklist_after();
create trigger comments_b    before insert or update on public.comments for each row execute function public.comments_before();
create trigger comments_a    after insert on public.comments for each row execute function public.comments_after();

-- ---------------------------------------------------------------------
-- 4. Row Level Security — members only, nothing public
-- ---------------------------------------------------------------------
alter table public.team_members    enable row level security;
alter table public.boards          enable row level security;
alter table public.board_columns   enable row level security;
alter table public.cards           enable row level security;
alter table public.checklist_items enable row level security;
alter table public.comments        enable row level security;
alter table public.activity_log    enable row level security;
alter table public.team_members    force row level security;

-- logged-out visitors get nothing at all
revoke all on all tables    in schema public from anon;
revoke all on all sequences in schema public from anon;
revoke execute on all functions in schema public from anon, public;
alter default privileges in schema public revoke all on tables from anon;
alter default privileges in schema public revoke execute on functions from anon, public;

grant select, insert, update, delete on public.boards, public.board_columns, public.cards,
      public.checklist_items, public.comments to authenticated;
grant select on public.team_members, public.activity_log to authenticated;
revoke insert, update, delete, truncate on public.team_members, public.activity_log from authenticated;
grant execute on function public.current_member_id(), public.is_member() to authenticated;

create policy "members read team" on public.team_members for select to authenticated using (public.is_member());

do $$
declare t text;
begin
  foreach t in array array['boards','board_columns','cards','checklist_items'] loop
    execute format('create policy "members select" on public.%I for select to authenticated using (public.is_member())', t);
    execute format('create policy "members insert" on public.%I for insert to authenticated with check (public.is_member())', t);
    execute format('create policy "members update" on public.%I for update to authenticated using (public.is_member()) with check (public.is_member())', t);
    execute format('create policy "members delete" on public.%I for delete to authenticated using (public.is_member())', t);
  end loop;
end $$;

create policy "members select" on public.comments for select to authenticated using (public.is_member());
create policy "members insert" on public.comments for insert to authenticated with check (public.is_member());
create policy "author update"  on public.comments for update to authenticated
  using (author_id = public.current_member_id()) with check (author_id = public.current_member_id());
create policy "author delete"  on public.comments for delete to authenticated using (author_id = public.current_member_id());

create policy "members select" on public.activity_log for select to authenticated using (public.is_member());

-- ---------------------------------------------------------------------
-- 5. Realtime (live updates for signed-in members; RLS still applies)
-- ---------------------------------------------------------------------
do $$
declare t text;
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach t in array array['boards','board_columns','cards','checklist_items','comments','activity_log'] loop
      if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
        execute format('alter publication supabase_realtime add table public.%I', t);
      end if;
    end loop;
  end if;
end $$;
