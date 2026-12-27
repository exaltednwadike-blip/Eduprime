-- Adds a fifth option (E) to questions. Run this BEFORE deploying the app version that reads option_e.
-- Safe to run more than once.

alter table public.questions add column if not exists option_e text;

-- Normalises correct_option values stored as 0-4, "0"-"4" or "A"-"E" to 0-4.
create or replace function public.correct_index(val text)
returns int
language sql
immutable
as $$
  select case
    when val is null then null
    when trim(val) ~ '^[0-4]$' then trim(val)::int
    when upper(trim(val)) in ('A','B','C','D','E') then ascii(upper(trim(val))) - 65
    else null
  end;
$$;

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

  select id, question, option_a, option_b, option_c, option_d, option_e, explanation,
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
    'option_e', q.option_e,
    'correct_option', q.correct_option,
    'explanation', q.explanation,
    'challenge_date', ch.challenge_date
  );
end;
$$;
