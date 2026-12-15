-- EduPrime: security hardening + new features
-- Run once in the Supabase SQL editor (Dashboard -> SQL Editor -> New query -> paste -> Run).
-- It runs as one transaction: if any statement fails, nothing is changed.
--
-- WHAT THIS DOES
--   1. Admin check helper (is_admin) based on the admins table.
--   2. Replaces ALL existing row-level-security policies on the app's tables with a
--      known-good set: content is read-only for students and writable by admins only;
--      personal rows (attempts, results, goals...) are private to their owner.
--   3. Hides profiles.email from other users, and rebuilds the leaderboard views
--      without email (they were readable without signing in).
--   4. New tables: question_bookmarks, question_reports, review_items (spaced repetition).
--   5. New column: profiles.notifications_seen_at (unread notification count),
--      topic_completions.percentage.
--   6. RPC functions: submit_cbt_exam (server-side scoring), get_daily_challenge,
--      content_counts, community_stats_today, create/join study groups, admin_analytics.

begin;

-- ---------------------------------------------------------------------------
-- 1. Helpers
-- ---------------------------------------------------------------------------

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.admins
    where lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;

-- Normalises correct_option values stored as 0-3, "0"-"3" or "A"-"D" to 0-3.
create or replace function public.correct_index(val text)
returns int
language sql
immutable
as $$
  select case
    when val is null then null
    when trim(val) ~ '^[0-3]$' then trim(val)::int
    when upper(trim(val)) in ('A','B','C','D') then ascii(upper(trim(val))) - 65
    else null
  end;
$$;

-- ---------------------------------------------------------------------------
-- 2. Schema additions
-- ---------------------------------------------------------------------------

alter table public.profiles add column if not exists notifications_seen_at timestamptz;
alter table public.topic_completions add column if not exists percentage numeric;
-- Mock exams span several topics, so a result row may have no single topic.
alter table public.cbt_results alter column topic_id drop not null;

create table if not exists public.question_bookmarks (
  user_id uuid not null references auth.users (id) on delete cascade,
  question_id uuid not null references public.questions (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, question_id)
);

create table if not exists public.question_reports (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null references public.questions (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  reason text not null,
  details text,
  status text not null default 'open' check (status in ('open', 'resolved', 'dismissed')),
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);

-- Spaced repetition (SM-2) state per user per question or flashcard.
create table if not exists public.review_items (
  user_id uuid not null references auth.users (id) on delete cascade,
  item_type text not null check (item_type in ('question', 'flashcard')),
  item_id uuid not null,
  ease numeric not null default 2.5,
  interval_days int not null default 0,
  repetitions int not null default 0,
  lapses int not null default 0,
  due_at timestamptz not null default now(),
  last_reviewed_at timestamptz,
  primary key (user_id, item_type, item_id)
);
create index if not exists review_items_due_idx on public.review_items (user_id, due_at);

create index if not exists question_attempts_user_idx on public.question_attempts (user_id, created_at desc);
create index if not exists question_attempts_question_idx on public.question_attempts (question_id);
create index if not exists cbt_results_user_idx on public.cbt_results (user_id, created_at desc);

-- ---------------------------------------------------------------------------
-- 3. Row level security: drop every existing policy on these tables, recreate.
-- ---------------------------------------------------------------------------

do $$
declare
  t text;
  p record;
  tables text[] := array[
    'subjects','categories','topics','questions','flashcards','subject_offerings','badges','daily_challenges',
    'question_attempts','cbt_results','topic_completions','user_activity','user_badges','study_streaks',
    'daily_goals','exam_countdowns','user_subjects','daily_challenge_attempts',
    'profiles','user_follows','user_waves','user_presence','study_groups','study_group_members','group_messages',
    'admins','question_bookmarks','question_reports','review_items'
  ];
begin
  foreach t in array tables loop
    execute format('alter table public.%I enable row level security', t);
    for p in select policyname from pg_policies where schemaname = 'public' and tablename = t loop
      execute format('drop policy %I on public.%I', p.policyname, t);
    end loop;
  end loop;
end $$;

-- Content: any signed-in user can read, only admins can change.
do $$
declare t text;
begin
  foreach t in array array['subjects','categories','topics','questions','flashcards','subject_offerings','badges','daily_challenges'] loop
    execute format('create policy "read content" on public.%I for select to authenticated using (true)', t);
    execute format('create policy "admins write content" on public.%I for all to authenticated using (public.is_admin()) with check (public.is_admin())', t);
  end loop;
end $$;

-- Personal data: owner only.
do $$
declare t text;
begin
  foreach t in array array['question_attempts','topic_completions','user_activity','user_badges','study_streaks',
                           'daily_goals','exam_countdowns','user_subjects','daily_challenge_attempts',
                           'question_bookmarks','review_items'] loop
    execute format('create policy "own rows" on public.%I for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
  end loop;
end $$;

-- CBT results: readable by any signed-in user (profiles show recent scores);
-- written only through submit_cbt_exam so scores cannot be forged from the browser.
create policy "read results" on public.cbt_results for select to authenticated using (true);
create policy "delete own results" on public.cbt_results for delete to authenticated using (user_id = auth.uid());

-- Reports: students file and see their own, admins see and resolve all.
create policy "file reports" on public.question_reports for insert to authenticated with check (user_id = auth.uid());
create policy "read reports" on public.question_reports for select to authenticated using (user_id = auth.uid() or public.is_admin());
create policy "admins manage reports" on public.question_reports for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "admins delete reports" on public.question_reports for delete to authenticated using (public.is_admin());

-- Profiles: everyone signed in can see public profile fields, only you can edit yours.
create policy "read profiles" on public.profiles for select to authenticated using (true);
create policy "insert own profile" on public.profiles for insert to authenticated with check (id = auth.uid());
create policy "update own profile" on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- Hide email from other users: grant every profiles column except email.
do $$
declare cols text;
begin
  revoke select on public.profiles from anon, authenticated;
  select string_agg(quote_ident(column_name), ', ')
    into cols
    from information_schema.columns
   where table_schema = 'public' and table_name = 'profiles' and column_name <> 'email';
  execute format('grant select (%s) on public.profiles to authenticated', cols);
end $$;

-- Follows / waves / presence
create policy "read follows" on public.user_follows for select to authenticated using (true);
create policy "follow" on public.user_follows for insert to authenticated with check (follower_id = auth.uid());
create policy "unfollow" on public.user_follows for delete to authenticated using (follower_id = auth.uid());

create policy "read own waves" on public.user_waves for select to authenticated using (sender_id = auth.uid() or receiver_id = auth.uid());
create policy "wave" on public.user_waves for insert to authenticated with check (sender_id = auth.uid());

create policy "read presence" on public.user_presence for select to authenticated using (true);
create policy "own presence" on public.user_presence for insert to authenticated with check (user_id = auth.uid());
create policy "update own presence" on public.user_presence for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Admins table: you can only see whether you yourself are an admin.
create policy "see own admin row" on public.admins for select to authenticated
  using (lower(email) = lower(coalesce(auth.jwt() ->> 'email', '')));

-- Study groups
create or replace function public.is_group_member(gid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.study_group_members where group_id = gid and user_id = auth.uid());
$$;

create policy "members read group" on public.study_groups for select to authenticated using (public.is_group_member(id));
create policy "creator updates group" on public.study_groups for update to authenticated using (created_by = auth.uid());
create policy "creator deletes group" on public.study_groups for delete to authenticated using (created_by = auth.uid());
create policy "members read members" on public.study_group_members for select to authenticated using (public.is_group_member(group_id));
create policy "leave group" on public.study_group_members for delete to authenticated using (user_id = auth.uid());
create policy "members read messages" on public.group_messages for select to authenticated using (public.is_group_member(group_id));
create policy "members post messages" on public.group_messages for insert to authenticated
  with check (user_id = auth.uid() and public.is_group_member(group_id));

-- ---------------------------------------------------------------------------
-- 4. Leaderboards without email, signed-in users only
-- ---------------------------------------------------------------------------

drop view if exists public.leaderboard_alltime;
drop view if exists public.leaderboard_weekly;

create view public.leaderboard_alltime as
select r.user_id,
       p.full_name,
       r.subject_id,
       s.name as subject_name,
       max(r.percentage) as best_score,
       count(*) as tests_taken,
       round(avg(r.percentage), 1) as avg_score
  from public.cbt_results r
  left join public.profiles p on p.id = r.user_id
  left join public.subjects s on s.id = r.subject_id
 group by r.user_id, p.full_name, r.subject_id, s.name;

create view public.leaderboard_weekly as
select r.user_id,
       p.full_name,
       r.subject_id,
       s.name as subject_name,
       max(r.percentage) as best_score,
       count(*) as tests_taken,
       round(avg(r.percentage), 1) as avg_score
  from public.cbt_results r
  left join public.profiles p on p.id = r.user_id
  left join public.subjects s on s.id = r.subject_id
 where r.created_at >= now() - interval '7 days'
 group by r.user_id, p.full_name, r.subject_id, s.name;

revoke all on public.leaderboard_alltime, public.leaderboard_weekly from anon;
grant select on public.leaderboard_alltime, public.leaderboard_weekly to authenticated;

-- ---------------------------------------------------------------------------
-- 5. RPC functions
-- ---------------------------------------------------------------------------

-- Scores an exam on the server and saves results + attempts.
-- p_answers: {"<question_id>": <selected option 0-3 or null>, ...} for every question shown.
create or replace function public.submit_cbt_exam(p_answers jsonb, p_time_taken int default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  total int;
  correct_count int;
  single_topic uuid;
  breakdown jsonb;
begin
  if uid is null then
    raise exception 'Not signed in';
  end if;

  create temp table _exam on commit drop as
  select q.id as question_id,
         q.topic_id,
         c.subject_id,
         public.correct_index(q.correct_option::text) as correct_option,
         case when jsonb_typeof(a.value) = 'number' then (a.value)::text::int else null end as selected
    from jsonb_each(p_answers) a
    join public.questions q on q.id = a.key::uuid
    join public.topics t on t.id = q.topic_id
    join public.categories c on c.id = t.category_id;

  select count(*), count(*) filter (where selected is not null and selected = correct_option)
    into total, correct_count
    from _exam;

  if total = 0 then
    raise exception 'No valid questions submitted';
  end if;

  select case when count(distinct topic_id) = 1 then min(topic_id::text)::uuid end into single_topic from _exam;

  insert into public.cbt_results (user_id, subject_id, topic_id, score, total_questions, percentage, time_taken)
  select uid, subject_id, single_topic,
         count(*) filter (where selected is not null and selected = correct_option),
         count(*),
         round(100.0 * count(*) filter (where selected is not null and selected = correct_option) / count(*)),
         p_time_taken
    from _exam
   group by subject_id;

  insert into public.question_attempts (user_id, question_id, subject_id, correct)
  select uid, question_id, subject_id, selected = correct_option
    from _exam
   where selected is not null;

  select coalesce(jsonb_agg(jsonb_build_object(
           'subject_id', subject_id,
           'score', s_score,
           'total', s_total)), '[]'::jsonb)
    into breakdown
    from (
      select subject_id,
             count(*) filter (where selected is not null and selected = correct_option) as s_score,
             count(*) as s_total
        from _exam group by subject_id
    ) x;

  return jsonb_build_object(
    'score', correct_count,
    'total', total,
    'percentage', round(100.0 * correct_count / total),
    'subjects', breakdown
  );
end;
$$;

-- Today's challenge; picks a random MCQ the first time it is requested each day.
create or replace function public.get_daily_challenge()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  ch record;
  q record;
begin
  if auth.uid() is null then
    return null;
  end if;

  select * into ch from public.daily_challenges where challenge_date = current_date limit 1;

  if ch is null then
    perform pg_advisory_xact_lock(hashtext('eduprime_daily_challenge'));
    select * into ch from public.daily_challenges where challenge_date = current_date limit 1;
    if ch is null then
      insert into public.daily_challenges (challenge_date, question_id)
      select current_date, id from public.questions
       where lower(type) = 'mcq' and option_a is not null and public.correct_index(correct_option::text) is not null
       order by random() limit 1
      returning * into ch;
    end if;
  end if;

  if ch is null then
    return null;
  end if;

  select id, question, option_a, option_b, option_c, option_d, explanation,
         public.correct_index(correct_option::text) as correct_option
    into q
    from public.questions where id = ch.question_id;

  if q is null then
    return null;
  end if;

  return jsonb_build_object(
    'id', ch.id,
    'question_id', q.id,
    'question', q.question,
    'option_a', q.option_a, 'option_b', q.option_b, 'option_c', q.option_c, 'option_d', q.option_d,
    'correct_option', q.correct_option,
    'explanation', q.explanation,
    'challenge_date', ch.challenge_date
  );
end;
$$;

-- Question counts per topic (with category and subject), computed in the database.
create or replace function public.content_counts()
returns table (subject_id uuid, category_id uuid, topic_id uuid, question_count bigint, mcq_count bigint)
language sql
stable
security invoker
set search_path = public
as $$
  select c.subject_id, t.category_id, t.id, count(q.id), count(q.id) filter (where lower(q.type) = 'mcq')
    from public.topics t
    join public.categories c on c.id = t.category_id
    left join public.questions q on q.topic_id = t.id
   group by c.subject_id, t.category_id, t.id;
$$;

-- Anonymous "studying today" numbers per subject.
create or replace function public.community_stats_today()
returns table (subject text, students_studied_today bigint, questions_answered_today bigint)
language sql
stable
security definer
set search_path = public
as $$
  select s.name, count(distinct a.user_id), count(*)
    from public.question_attempts a
    join public.subjects s on s.id = a.subject_id
   where a.created_at >= date_trunc('day', now())
   group by s.name
   order by count(*) desc
   limit 6;
$$;

create or replace function public.create_study_group(p_name text)
returns public.study_groups
language plpgsql
security definer
set search_path = public
as $$
declare
  g public.study_groups;
  code text;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  if coalesce(trim(p_name), '') = '' then raise exception 'Group name is required'; end if;

  loop
    code := upper(substr(md5(gen_random_uuid()::text), 1, 6));
    exit when not exists (select 1 from public.study_groups where invite_code = code);
  end loop;

  insert into public.study_groups (name, invite_code, created_by)
  values (left(trim(p_name), 60), code, auth.uid())
  returning * into g;

  insert into public.study_group_members (group_id, user_id) values (g.id, auth.uid());
  return g;
end;
$$;

create or replace function public.join_study_group(p_code text)
returns public.study_groups
language plpgsql
security definer
set search_path = public
as $$
declare
  g public.study_groups;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;

  select * into g from public.study_groups where invite_code = upper(trim(p_code));
  if g is null then raise exception 'No group found with that code'; end if;

  if not exists (select 1 from public.study_group_members where group_id = g.id and user_id = auth.uid()) then
    insert into public.study_group_members (group_id, user_id) values (g.id, auth.uid());
  end if;
  return g;
end;
$$;

create or replace function public.admin_analytics()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  result jsonb;
begin
  if not public.is_admin() then
    raise exception 'Admins only';
  end if;

  select jsonb_build_object(
    'total_users', (select count(*) from public.profiles),
    'active_users_7d', (select count(distinct user_id) from public.question_attempts where created_at >= now() - interval '7 days'),
    'attempts_7d', (select count(*) from public.question_attempts where created_at >= now() - interval '7 days'),
    'exams_7d', (select count(*) from public.cbt_results where created_at >= now() - interval '7 days'),
    'open_reports', (select count(*) from public.question_reports where status = 'open'),
    'daily_active', (
      select coalesce(jsonb_agg(jsonb_build_object('day', d, 'users', n) order by d), '[]'::jsonb)
        from (
          select date_trunc('day', created_at)::date as d, count(distinct user_id) as n
            from public.question_attempts
           where created_at >= now() - interval '14 days'
           group by 1
        ) x
    ),
    'hardest_questions', (
      select coalesce(jsonb_agg(row_to_json(h)), '[]'::jsonb)
        from (
          select q.id, left(q.question, 140) as question, t.name as topic,
                 count(*) as attempts,
                 round(100.0 * count(*) filter (where a.correct) / count(*)) as correct_rate
            from public.question_attempts a
            join public.questions q on q.id = a.question_id
            left join public.topics t on t.id = q.topic_id
           group by q.id, q.question, t.name
          having count(*) >= 5
           order by correct_rate asc, attempts desc
           limit 10
        ) h
    ),
    'thin_topics', (
      select coalesce(jsonb_agg(row_to_json(tt)), '[]'::jsonb)
        from (
          select t.id, t.name as topic, s.name as subject, count(q.id) as questions
            from public.topics t
            join public.categories c on c.id = t.category_id
            join public.subjects s on s.id = c.subject_id
            left join public.questions q on q.topic_id = t.id
           group by t.id, t.name, s.name
           order by count(q.id) asc, t.name
           limit 10
        ) tt
    )
  ) into result;

  return result;
end;
$$;

-- Functions are executable by PUBLIC by default; limit them to signed-in users.
revoke execute on function public.submit_cbt_exam(jsonb, int), public.get_daily_challenge(), public.content_counts(),
  public.community_stats_today(), public.create_study_group(text), public.join_study_group(text),
  public.admin_analytics() from public, anon;
grant execute on function public.submit_cbt_exam(jsonb, int), public.get_daily_challenge(), public.content_counts(),
  public.community_stats_today(), public.create_study_group(text), public.join_study_group(text),
  public.admin_analytics(), public.is_admin(), public.correct_index(text) to authenticated;

-- ---------------------------------------------------------------------------
-- 6. Realtime for chat and notifications
-- ---------------------------------------------------------------------------

do $$
declare t text;
begin
  foreach t in array array['group_messages', 'user_waves', 'user_follows'] loop
    begin
      execute format('alter publication supabase_realtime add table public.%I', t);
    exception when duplicate_object then null;
    end;
  end loop;
end $$;

commit;
