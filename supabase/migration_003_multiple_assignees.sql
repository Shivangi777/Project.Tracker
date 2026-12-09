-- =====================================================================
-- Migration 003 — any number of people can be assigned to a card
-- Run once in Supabase → SQL Editor (after schema.sql + migration 002).
-- Safe to re-run. Existing assignments are kept.
--
--   • cards.assignee_ids uuid[]  (new — the list of assignees)
--   • cards.assignee_id          (kept, always = the first assignee, so
--                                 older scripts/seeds keep working)
--   • activity log + notifications now handle several assignees:
--     everyone newly added is told "X assigned you", anyone removed is
--     told "X unassigned you", and all assignees hear about moves,
--     edits, comments, checklist ticks and blockers.
-- =====================================================================

-- 1. new column, filled from the old single assignee
alter table public.cards add column if not exists assignee_ids uuid[] not null default '{}';
update public.cards set assignee_ids = array[assignee_id] where assignee_id is not null and cardinality(assignee_ids) = 0;
create index if not exists cards_assignee_ids_idx on public.cards using gin (assignee_ids);

-- 2. keep the list clean: no blanks, no duplicates, only real team members
create or replace function public.cards_assignees_clean() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  -- an older client that only sends assignee_id still works
  if tg_op = 'INSERT' and cardinality(coalesce(new.assignee_ids, '{}')) = 0 and new.assignee_id is not null then
    new.assignee_ids := array[new.assignee_id];
  elsif tg_op = 'UPDATE' and new.assignee_id is distinct from old.assignee_id and new.assignee_ids is not distinct from old.assignee_ids then
    new.assignee_ids := case when new.assignee_id is null then '{}' else array[new.assignee_id] end;
  end if;
  new.assignee_ids := coalesce(array(
    select x from unnest(new.assignee_ids) with ordinality t(x, i)
    where x is not null group by x order by min(i)), '{}');
  if cardinality(new.assignee_ids) > 50 then raise exception 'Too many assignees'; end if;
  if exists (select 1 from unnest(new.assignee_ids) x where not exists (select 1 from public.team_members m where m.id = x)) then
    raise exception 'Unknown assignee';
  end if;
  new.assignee_id := new.assignee_ids[1];
  return new;
end $$;
-- name sorts before "cards_b", so it runs before the audit-fields trigger
drop trigger if exists cards_assignees on public.cards;
create trigger cards_assignees before insert or update on public.cards for each row execute function public.cards_assignees_clean();

-- removing a team member takes them off every card
create or replace function public.team_members_unassign() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update public.cards set assignee_ids = array_remove(assignee_ids, old.id) where old.id = any(assignee_ids);
  return old;
end $$;
drop trigger if exists team_members_unassign on public.team_members;
create trigger team_members_unassign before delete on public.team_members for each row execute function public.team_members_unassign();

-- "Susan, Suchit and Apekshya"
create or replace function public.member_names(p uuid[]) returns text
language sql stable security definer set search_path = public as $$
  select case
    when cardinality(p) = 0 then 'nobody'
    when cardinality(p) = 1 then public.member_name(p[1])
    else (select string_agg(public.member_name(x), ', ' order by i) from unnest(p[1:cardinality(p) - 1]) with ordinality t(x, i))
         || ' and ' || public.member_name(p[cardinality(p)])
  end
$$;

-- 3. audit fields + activity log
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
    if cardinality(new.assignee_ids) > 0 then new.assigned_by := new.created_by; new.assigned_at := now();
    else new.assigned_by := null; new.assigned_at := null; end if;
    new.completed_at := case when done_col then now() end;
  else
    new.created_by := old.created_by; new.created_at := old.created_at;
    new.updated_by := coalesce(me, old.updated_by);
    if new.assignee_ids is distinct from old.assignee_ids then
      new.assigned_by := case when cardinality(new.assignee_ids) = 0 then null else me end;
      new.assigned_at := case when cardinality(new.assignee_ids) = 0 then null else now() end;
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
declare changed text[] := '{}'; col_from text; col_to text; added uuid[]; removed uuid[];
begin
  if tg_op = 'INSERT' then
    perform public.log_activity(new.board_id, new.id, 'created', 'card', format('created "%s"', new.title));
    if cardinality(new.assignee_ids) > 0 then
      perform public.log_activity(new.board_id, new.id, 'assigned', 'card',
        format('assigned "%s" to %s', new.title, public.member_names(new.assignee_ids)));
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
  added   := array(select x from unnest(new.assignee_ids) x where not (x = any(old.assignee_ids)));
  removed := array(select x from unnest(old.assignee_ids) x where not (x = any(new.assignee_ids)));
  if cardinality(added) > 0 then
    perform public.log_activity(new.board_id, new.id, 'assigned', 'card', format('assigned "%s" to %s', new.title, public.member_names(added)));
  end if;
  if cardinality(removed) > 0 then
    perform public.log_activity(new.board_id, new.id, 'unassigned', 'card', format('unassigned %s from "%s"', public.member_names(removed), new.title));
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

-- 4. notifications
create or replace function public.card_watchers(c public.cards) returns uuid[]
language sql stable as $$ select c.assignee_ids || c.created_by $$;

create or replace function public.notify_cards() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  who text := public.member_name(public.current_member_id());
  col_from text; col_to text; is_done boolean;
  changed text[] := '{}';
begin
  if tg_op = 'INSERT' then
    if cardinality(new.assignee_ids) > 0 then
      perform public.notify(new.assignee_ids, 'assigned', new.id, new.board_id, new.title, format('%s assigned you "%s"', who, new.title));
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
  if new.assignee_ids is distinct from old.assignee_ids then
    perform public.notify(array(select x from unnest(new.assignee_ids) x where not (x = any(old.assignee_ids))),
      'assigned', new.id, new.board_id, new.title, format('%s assigned you "%s"', who, new.title));
    perform public.notify(array(select x from unnest(old.assignee_ids) x where not (x = any(new.assignee_ids))),
      'unassigned', new.id, new.board_id, new.title, format('%s unassigned you from "%s"', who, new.title));
  end if;

  -- status move
  if new.column_id is distinct from old.column_id then
    select name into col_from from public.board_columns where id = old.column_id;
    select name, board_columns.is_done into col_to, is_done from public.board_columns where id = new.column_id;
    perform public.notify(new.assignee_ids || new.created_by, case when is_done then 'completed' else 'moved' end, new.id, new.board_id, new.title,
      format('%s moved "%s" from %s to %s', who, new.title, coalesce(col_from, '?'), coalesce(col_to, '?')));
    -- tell owners of cards this one was blocking
    if is_done then
      perform public.notify(coalesce((
          select array_agg(x) from public.card_dependencies d
          join public.cards c on c.id = d.card_id, unnest(c.assignee_ids || c.created_by) x
          where d.depends_on = new.id), '{}'), 'unblocked', new.id, new.board_id, new.title,
        format('"%s" is done — cards it was blocking can go ahead', new.title));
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
    perform public.notify(new.assignee_ids || new.created_by, 'updated', new.id, new.board_id, new.title,
      format('%s changed %s on "%s"', who, array_to_string(changed, ', '), new.title));
  end if;
  return new;
end $$;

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
    array(select x from unnest(c.assignee_ids || c.created_by) x where x is not null and not (x = any(mentioned))),
    'commented', c.id, c.board_id, c.title, format('%s commented on "%s": %s', who, c.title, left(new.body, 140)));
  return new;
end $$;

create or replace function public.notify_checklist() returns trigger
language plpgsql security definer set search_path = public as $$
declare c public.cards;
begin
  if new.done is not distinct from old.done then return new; end if;
  select * into c from public.cards where id = new.card_id;
  if c.id is null then return new; end if;
  perform public.notify(c.assignee_ids || c.created_by, 'checklist', c.id, c.board_id, c.title,
    format('%s %s "%s" on "%s"', public.member_name(public.current_member_id()), case when new.done then 'completed' else 'reopened' end, new.text, c.title));
  return new;
end $$;

create or replace function public.notify_dependencies() returns trigger
language plpgsql security definer set search_path = public as $$
declare a public.cards; b public.cards;
begin
  select * into a from public.cards where id = new.card_id;
  select * into b from public.cards where id = new.depends_on;
  if a.id is null or b.id is null then return new; end if;
  perform public.notify(a.assignee_ids || a.created_by, 'blocked', a.id, a.board_id, a.title,
    format('%s marked "%s" as blocked by "%s"', public.member_name(public.current_member_id()), a.title, b.title));
  return new;
end $$;

select count(*) filter (where cardinality(assignee_ids) > 0) as cards_with_assignees from public.cards;
