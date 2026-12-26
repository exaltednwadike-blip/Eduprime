-- EduPrime: study notes, one per topic. Students read published notes; admins manage all.
begin;

create table if not exists public.study_notes (
  topic_id uuid primary key references public.topics (id) on delete cascade,
  title text not null,
  course text,
  source text,
  body text not null,
  published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.study_notes enable row level security;
revoke all on public.study_notes from anon;
grant select, insert, update, delete on public.study_notes to authenticated;

drop policy if exists "read published notes" on public.study_notes;
drop policy if exists "admins manage notes" on public.study_notes;
create policy "read published notes" on public.study_notes for select to authenticated using (published or public.is_admin());
create policy "admins manage notes" on public.study_notes for all to authenticated using (public.is_admin()) with check (public.is_admin());

commit;
