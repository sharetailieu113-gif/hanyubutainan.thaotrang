-- Audio cho từng từ mới (cắt từ track nghe của giáo trình). Chạy MỘT LẦN trong Supabase → SQL Editor.
alter table audio_files drop constraint if exists audio_files_kind_check;
alter table audio_files add constraint audio_files_kind_check check (kind in ('full','sentence','vocab'));

create table if not exists vocabulary_audio (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  vocabulary_id uuid not null references vocabulary(id) on delete cascade,
  audio_id uuid not null references audio_files(id) on delete cascade,
  start_sec numeric not null default 0 check (start_sec >= 0),
  end_sec numeric not null check (end_sec > 0),
  updated_at timestamptz not null default now(),
  unique (vocabulary_id)
);

alter table vocabulary_audio enable row level security;
drop policy if exists "own rows" on vocabulary_audio;
create policy "own rows" on vocabulary_audio for all using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update, delete on vocabulary_audio to authenticated;
