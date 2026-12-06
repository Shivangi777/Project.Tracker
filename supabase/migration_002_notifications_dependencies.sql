-- =====================================================================
--  Migration 002 — notifications, @mentions and card dependencies
--  Run ONCE in Supabase → SQL Editor on a tracker that already has
--  schema.sql + seed.sql. Safe to re-run (it won't delete your data).
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Card dependencies ("this card is blocked by that card")
-- ---------------------------------------------------------------------
create table if not exists public.card_dependencies (
  card_id    uuid not null references public.cards(id) on delete cascade,   -- the blocked card
  depends_on uuid not null references public.cards(id) on delete cascade,   -- the blocker
  created_by uuid references public.team_members(id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (card_id, depends_on),
  check (card_id <> depends_on)
);
create index if not exists card_dependencies_depends_on_idx on public.card_dependencies(depends_on);

create or replace function public.dependencies_before() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.created_by := public.current_member_id();
  -- refuse cycles: A blocked by B is not allowed if B is (indirectly) blocked by A
  if exists (
    with recursive chain(id) as (
      select d.depends_on from public.card_dependencies d where d.card_id = new.depends_on
      union
      select d.depends_on from public.card_dependencies d join chain c on d.card_id = c.id
    )
    select 1 from chain where id = new.card_id
  ) or new.depends_on = new.card_id then
    raise exception 'That would create a circular dependency';
  end if;
  return new;
end $$;

create or replace function public.dependencies_after() returns trigger
language plpgsql security definer set search_path = public as $$
declare a public.cards; b public.cards;
begin
  select * into a from public.cards where id = coalesce(new.card_id, old.card_id);
  select * into b from public.cards where id = coalesce(new.depends_on, old.depends_on);
  if a.id is null or b.id is null then return coalesce(new, old); end if;
  if tg_op = 'INSERT' then
    perform public.log_activity(a.board_id, a.id, 'blocked', 'dependency', format('marked "%s" as blocked by "%s"', a.title, b.title));
  else
    perform public.log_activity(a.board_id, a.id, 'unblocked', 'dependency', format('removed "%s" as a blocker of "%s"', b.title, a.title));
  end if;
  return coalesce(new, old);
end $$;

drop trigger if exists dependencies_b on public.card_dependencies;
drop trigger if exists dependencies_a on public.card_dependencies;
create trigger dependencies_b before insert on public.card_dependencies for each row execute function public.dependencies_before();
create trigger dependencies_a after insert or delete on public.card_dependencies for each row execute function public.dependencies_after();

-- ---------------------------------------------------------------------
-- 2. Notifications
-- ---------------------------------------------------------------------
create table if not exists public.notifications (
  id           bigint generated always as identity primary key,
  recipient_id uuid not null references public.team_members(id) on delete cascade,
  actor_id     uuid references public.team_members(id) on delete set null,
  card_id      uuid,           -- no FK: a "card deleted" notice must survive
  board_id     uuid,
  kind         text not null,  -- assigned | unassigned | mention | commented | moved | completed | updated | deleted | checklist | unblocked | blocked
  card_title   text,
  message      text not null,
  read_at      timestamptz,
  created_at   timestamptz not null default now()
);
create index if not exists notifications_recipient_idx on public.notifications(recipient_id, created_at desc);
create index if not exists notifications_unread_idx on public.notifications(recipient_id) where read_at is null;

-- notify a set of members (skips the person who did it, nulls and duplicates)
create or replace function public.notify(p_recipients uuid[], p_kind text, p_card uuid, p_board uuid, p_title text, p_message text)
returns void language sql volatile security definer set search_path = public as $$
  insert into public.notifications(recipient_id, actor_id, card_id, board_id, kind, card_title, message)
  select distinct r, public.current_member_id(), p_card, p_board, p_kind, p_title, p_message
  from unnest(p_recipients) r
  where r is not null
    and r is distinct from public.current_member_id()
    and exists (select 1 from public.team_members m where m.id = r and m.active)
$$;
revoke execute on function public.notify(uuid[], text, uuid, uuid, text, text) from public, anon, authenticated;

-- people who care about a card: its assignee and its creator
create or replace function public.card_watchers(c public.cards) returns uuid[]
language sql stable as $$ select array[c.assignee_id, c.created_by] $$;

create or replace function public.notify_cards() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  who text := public.member_name(public.current_member_id());
  col_from text; col_to text; is_done boolean;
  changed text[] := '{}';
begin
  if tg_op = 'INSERT' then
    if new.assignee_id is not null then
      perform public.notify(array[new.assignee_id], 'assigned', new.id, new.board_id, new.title, format('%s assigned you "%s"', who, new.title));
    end if;
    return new;
  end if;

  if tg_op = 'DELETE' then
    if exists (select 1 from public.board_columns where id = old.column_id) then
      perform public.notify(public.card_watchers(old), 'deleted', old.id, old.board_id, old.title, format('%s deleted "%s"', who, old.title));
    end if;
    return old;
  end if;

  -- assignment
  if new.assignee_id is distinct from old.assignee_id then
    if new.assignee_id is not null then
      perform public.notify(array[new.assignee_id], 'assigned', new.id, new.board_id, new.title, format('%s assigned you "%s"', who, new.title));
    end if;
    if old.assignee_id is not null then
      perform public.notify(array[old.assignee_id], 'unassigned', new.id, new.board_id, new.title, format('%s unassigned you from "%s"', who, new.title));
    end if;
  end if;

  -- status move
  if new.column_id is distinct from old.column_id then
    select name into col_from from public.board_columns where id = old.column_id;
    select name, board_columns.is_done into col_to, is_done from public.board_columns where id = new.column_id;
    perform public.notify(array[new.assignee_id, new.created_by]::uuid[] , case when is_done then 'completed' else 'moved' end, new.id, new.board_id, new.title,
      format('%s moved "%s" from %s to %s', who, new.title, coalesce(col_from, '?'), coalesce(col_to, '?')));
    -- tell owners of cards this one was blocking
    if is_done then
      perform public.notify(array_agg(c.assignee_id) || array_agg(c.created_by), 'unblocked', new.id, new.board_id, new.title,
        format('"%s" is done — cards it was blocking can go ahead', new.title))
      from public.card_dependencies d join public.cards c on c.id = d.card_id
      where d.depends_on = new.id;
    end if;
  end if;

  -- other edits
  if new.title        is distinct from old.title        then changed := changed || 'title'::text; end if;
  if new.description  is distinct from old.description  then changed := changed || 'description'::text; end if;
  if new.change_notes is distinct from old.change_notes then changed := changed || 'notes'::text; end if;
  if new.priority     is distinct from old.priority     then changed := changed || format('priority to %s', new.priority); end if;
  if new.due_date     is distinct from old.due_date     then changed := changed || format('due date to %s', coalesce(to_char(new.due_date, 'Mon DD'), 'none')); end if;
  if new.section is distinct from old.section or new.category is distinct from old.category
     or new.labels is distinct from old.labels or new.change_type is distinct from old.change_type then changed := changed || 'details'::text; end if;
  if cardinality(changed) > 0 then
    perform public.notify(array[new.assignee_id, new.created_by]::uuid[], 'updated', new.id, new.board_id, new.title,
      format('%s changed %s on "%s"', who, array_to_string(changed, ', '), new.title));
  end if;
  return new;
end $$;

drop trigger if exists cards_notify on public.cards;
create trigger cards_notify after insert or update or delete on public.cards for each row execute function public.notify_cards();

-- comments: notify @mentioned people, plus the card's assignee/creator
create or replace function public.notify_comments() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  c public.cards;
  who text := public.member_name(public.current_member_id());
  mentioned uuid[];
begin
  select * into c from public.cards where id = new.card_id;
  if c.id is null then return new; end if;
  select coalesce(array_agg(distinct m.id), '{}') into mentioned
  from public.team_members m
  where m.active and lower(new.body) ~ ('(^|[^a-z0-9_.-])@' || m.username || '($|[^a-z0-9_-])');
  if cardinality(mentioned) > 0 then
    perform public.notify(mentioned, 'mention', c.id, c.board_id, c.title, format('%s mentioned you on "%s": %s', who, c.title, left(new.body, 140)));
  end if;
  perform public.notify(
    array(select x from unnest(array[c.assignee_id, c.created_by]) x where x is not null and not (x = any(mentioned))),
    'commented', c.id, c.board_id, c.title, format('%s commented on "%s": %s', who, c.title, left(new.body, 140)));
  return new;
end $$;
drop trigger if exists comments_notify on public.comments;
create trigger comments_notify after insert on public.comments for each row execute function public.notify_comments();

-- checklist ticks
create or replace function public.notify_checklist() returns trigger
language plpgsql security definer set search_path = public as $$
declare c public.cards;
begin
  if new.done is not distinct from old.done then return new; end if;
  select * into c from public.cards where id = new.card_id;
  if c.id is null then return new; end if;
  perform public.notify(array[c.assignee_id, c.created_by]::uuid[], 'checklist', c.id, c.board_id, c.title,
    format('%s %s "%s" on "%s"', public.member_name(public.current_member_id()), case when new.done then 'completed' else 'reopened' end, new.text, c.title));
  return new;
end $$;
drop trigger if exists checklist_notify on public.checklist_items;
create trigger checklist_notify after update on public.checklist_items for each row execute function public.notify_checklist();

-- new blocker added → tell the blocked card's owners
create or replace function public.notify_dependencies() returns trigger
language plpgsql security definer set search_path = public as $$
declare a public.cards; b public.cards;
begin
  select * into a from public.cards where id = new.card_id;
  select * into b from public.cards where id = new.depends_on;
  if a.id is null or b.id is null then return new; end if;
  perform public.notify(array[a.assignee_id, a.created_by]::uuid[], 'blocked', a.id, a.board_id, a.title,
    format('%s marked "%s" as blocked by "%s"', public.member_name(public.current_member_id()), a.title, b.title));
  return new;
end $$;
drop trigger if exists dependencies_notify on public.card_dependencies;
create trigger dependencies_notify after insert on public.card_dependencies for each row execute function public.notify_dependencies();

-- ---------------------------------------------------------------------
-- 3. Security
-- ---------------------------------------------------------------------
alter table public.card_dependencies enable row level security;
alter table public.notifications     enable row level security;
revoke all on public.card_dependencies, public.notifications from anon;
grant select, insert, delete on public.card_dependencies to authenticated;
grant select, update, delete on public.notifications to authenticated;
revoke insert on public.notifications from authenticated;          -- only triggers create notifications
revoke update on public.notifications from authenticated;
grant update (read_at) on public.notifications to authenticated;   -- users may only mark as read

drop policy if exists "members select" on public.card_dependencies;
drop policy if exists "members insert" on public.card_dependencies;
drop policy if exists "members delete" on public.card_dependencies;
create policy "members select" on public.card_dependencies for select to authenticated using (public.is_member());
create policy "members insert" on public.card_dependencies for insert to authenticated with check (public.is_member());
create policy "members delete" on public.card_dependencies for delete to authenticated using (public.is_member());

drop policy if exists "own select" on public.notifications;
drop policy if exists "own update" on public.notifications;
drop policy if exists "own delete" on public.notifications;
create policy "own select" on public.notifications for select to authenticated using (recipient_id = public.current_member_id());
create policy "own update" on public.notifications for update to authenticated using (recipient_id = public.current_member_id()) with check (recipient_id = public.current_member_id());
create policy "own delete" on public.notifications for delete to authenticated using (recipient_id = public.current_member_id());

-- ---------------------------------------------------------------------
-- 4. Realtime
-- ---------------------------------------------------------------------
do $$
declare t text;
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach t in array array['card_dependencies', 'notifications'] loop
      if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
        execute format('alter publication supabase_realtime add table public.%I', t);
      end if;
    end loop;
  end if;
end $$;
