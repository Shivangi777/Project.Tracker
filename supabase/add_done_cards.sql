-- =====================================================================
--  Add 19 completed cards (live on site.gteams.ai) to the "Done" column.
--  Supabase → SQL Editor → New query → paste → Run.
--  Safe to re-run: a card whose title already exists on that board is skipped.
-- =====================================================================
do $$
declare
  r        record;
  b_id     uuid;
  done_col uuid;
  pos      double precision;
  added    int := 0;
begin
  for r in
    select * from (values
      -- board                     , title                                                       , section          , category       , change_type, priority
      ('Landing Page Migration' , 'GTeams V2 Website Development'                               , 'Global'         , 'Functionality', 'redesign', 'urgent'),
      ('Landing Page Migration' , '3D Animated Homepage Hero Development'                       , 'Hero'           , 'Design'       , 'new'     , 'high'),
      ('Landing Page Migration' , 'Client Use Cases Section Development'                        , 'Use cases'      , 'Content'      , 'new'     , 'high'),
      ('Pages, SEO & Launch'    , 'Payload CMS Setup and Configuration'                         , 'CMS'            , 'Integration'  , 'new'     , 'urgent'),
      ('Pages, SEO & Launch'    , 'Blog Migration from WordPress to Payload CMS'                , 'Blog'           , 'Content'      , 'port'    , 'high'),
      ('Pages, SEO & Launch'    , 'Migration of Existing Website Pages to CMS'                  , 'Inner pages'    , 'Content'      , 'port'    , 'high'),
      ('Pages, SEO & Launch'    , 'Case Studies Section Development'                            , 'Case studies'   , 'Content'      , 'port'    , 'high'),
      ('Pages, SEO & Launch'    , 'SEO Admin Dashboard and Team Handover Setup'                 , 'SEO'            , 'SEO'          , 'new'     , 'medium'),
      ('Pages, SEO & Launch'    , 'CMS Content Editor Tools Development'                        , 'CMS'            , 'Functionality', 'new'     , 'medium'),
      ('Pages, SEO & Launch'    , 'Technical SEO and Website Configuration'                     , 'SEO'            , 'SEO'          , 'redesign', 'high'),
      ('Pages, SEO & Launch'    , 'Website Performance Optimization'                            , 'Performance'    , 'Performance'  , 'redesign', 'high'),
      ('Landing Page Migration' , 'Team and CBO Feedback Implementation'                        , 'Global'         , 'QA'           , 'fix'     , 'high'),
      ('Landing Page Migration' , 'Homepage Redesign Based on Approved Wireframe'               , 'Global'         , 'Design'       , 'redesign', 'urgent'),
      ('Pages, SEO & Launch'    , 'Why Us Page Development'                                     , 'Inner pages'    , 'Content'      , 'new'     , 'medium'),
      ('Pages, SEO & Launch'    , 'Services Hub and Service Pages Development'                  , 'Inner pages'    , 'Content'      , 'redesign', 'high'),
      ('Pages, SEO & Launch'    , 'Industry Pages Retirement and URL Redirection'               , 'SEO'            , 'Routing'      , 'remove'  , 'high'),
      ('Landing Page Migration' , 'Client Trust Signals and Partner Credentials Integration'    , 'Social proof'   , 'Content'      , 'new'     , 'medium'),
      ('Landing Page Migration' , 'Website UI/UX Optimization and Responsive Design'            , 'Global'         , 'Design'       , 'redesign', 'high'),
      ('Pages, SEO & Launch'    , 'GTeams V2 Website Deployment and Domain Configuration'       , 'Launch'         , 'Launch'       , 'new'     , 'urgent')
    ) as t(board_name, title, section, category, change_type, priority)
  loop
    select id into b_id from public.boards where name = r.board_name limit 1;
    if b_id is null then  -- board renamed/deleted: fall back to the first board
      select id into b_id from public.boards order by position limit 1;
    end if;
    if b_id is null then raise exception 'No boards found. Run setup_all.sql first.'; end if;

    select id into done_col from public.board_columns
     where board_id = b_id and is_done order by position desc limit 1;
    if done_col is null then
      raise exception 'Board % has no column marked "counts as done".', r.board_name;
    end if;

    if exists (select 1 from public.cards where board_id = b_id and lower(title) = lower(r.title)) then
      raise notice 'Skipped (already exists): %', r.title;
      continue;
    end if;

    select coalesce(max(position), 0) + 1000 into pos from public.cards where column_id = done_col;

    insert into public.cards (board_id, column_id, title, section, category, change_type, priority,
                              labels, new_url, change_notes, position)
    values (b_id, done_col, r.title, r.section, r.category, r.change_type, r.priority,
            array['live'], 'https://site.gteams.ai', 'Done: live on site.gteams.ai', pos);
    added := added + 1;
  end loop;
  raise notice 'Added % done cards', added;
end $$;

-- Check
select b.name as board, c.title, col.name as status, c.completed_at is not null as completed
from public.cards c join public.boards b on b.id = c.board_id join public.board_columns col on col.id = c.column_id
where 'live' = any(c.labels) order by b.name, c.position;
