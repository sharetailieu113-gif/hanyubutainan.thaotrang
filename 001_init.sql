-- 汉语不太难 — schema khởi tạo cho Supabase (PostgreSQL)
-- Chạy toàn bộ file này một lần trong Supabase → SQL Editor.
-- Mọi bảng dữ liệu đều có user_id và bật Row Level Security: mỗi tài khoản chỉ thấy dữ liệu của mình.

create extension if not exists pgcrypto;

-- 1. USERS (hồ sơ + cài đặt) ---------------------------------------------------------
create table if not exists profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  settings jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- 2. BOOKS -----------------------------------------------------------------------------
create table if not exists books (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  volume int not null check (volume between 1 and 6),
  title text not null,
  info text,
  cover_path text,
  created_at timestamptz not null default now(),
  unique (user_id, volume)
);

-- 3. LESSONS ---------------------------------------------------------------------------
create table if not exists lessons (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  book_id uuid not null references books(id) on delete cascade,
  number int,
  title_zh text,
  title_vi text,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists lessons_book_idx on lessons(book_id, sort_order);

-- 4. VOCABULARY (một bản ghi chính cho mỗi từ) -----------------------------------------
create table if not exists vocabulary (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  hanzi text not null,
  pinyin text not null default '',
  han_viet text,
  meaning_vi text,
  pos text,                       -- từ loại
  usage text,                     -- cách sử dụng
  structure text,                 -- cấu trúc kết hợp
  example_zh text,
  example_pinyin text,
  example_vi text,
  synonyms text[] not null default '{}',
  antonyms text[] not null default '{}',
  compounds text[] not null default '{}',
  mnemonic_meaning text,          -- mẹo nhớ nghĩa
  mnemonic_writing text,          -- mẹo nhớ cách viết
  mnemonic_story text,            -- câu chuyện ghi nhớ
  related_words text,             -- liên hệ từ đã học
  confusable text[] not null default '{}',
  personal_note text,
  topic text,                     -- chủ đề (để phân loại sổ tay)
  content_origin text not null default 'book' check (content_origin in ('book','user','ai')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, hanzi, pinyin)
);
create index if not exists vocabulary_hanzi_idx on vocabulary(user_id, hanzi);

-- 5. LESSON VOCABULARY (từ ↔ bài: lưu mọi vị trí xuất hiện) ----------------------------
create table if not exists lesson_vocabulary (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  lesson_id uuid not null references lessons(id) on delete cascade,
  vocabulary_id uuid not null references vocabulary(id) on delete cascade,
  category text not null default 'main'
    check (category in ('main','extra','exercise','note','ai_suggested')),
  position int not null default 0,
  created_at timestamptz not null default now(),
  unique (lesson_id, vocabulary_id)
);
create index if not exists lv_vocab_idx on lesson_vocabulary(vocabulary_id);

-- 6. CHARACTERS (dữ liệu Hán tự học) ---------------------------------------------------
create table if not exists characters (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  hanzi text not null,
  pinyin text,
  han_viet text,
  meaning_vi text,
  radical text,
  stroke_count int,
  liushu text check (liushu in ('xiangxing','zhishi','huiyi','xingsheng','zhuanzhu','jiajie')),
  structure text,                 -- ví dụ ⿰ ⿱ ⿸ ...
  origin_note text,
  origin_kind text check (origin_kind in ('researched','hypothesis','mnemonic')),
  origin_source text,             -- nguồn tham khảo (bắt buộc nếu 'researched')
  ancient_forms jsonb not null default '[]'::jsonb,  -- [{era,url,note,source}]
  confusable text[] not null default '{}',
  mnemonic text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, hanzi)
);

-- 7. CHARACTER COMPONENTS --------------------------------------------------------------
create table if not exists character_components (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  character_id uuid not null references characters(id) on delete cascade,
  component text not null,
  role text not null default 'unknown' check (role in ('meaning','sound','both','unknown')),
  note text,
  position int not null default 0
);
create index if not exists cc_char_idx on character_components(character_id);
create index if not exists cc_comp_idx on character_components(user_id, component);

-- 8. CHARACTER RELATIONS (4 loại quan hệ) ----------------------------------------------
create table if not exists character_relations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  from_hanzi text not null,
  to_hanzi text not null,
  kind text not null check (kind in ('radical','component','semantic','origin')),
  explanation text,
  example_words text[] not null default '{}',
  unique (user_id, from_hanzi, to_hanzi, kind)
);

-- 9. LESSON TEXTS (bài khóa 1, 2, ...) -------------------------------------------------
create table if not exists lesson_texts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  lesson_id uuid not null references lessons(id) on delete cascade,
  label text not null default '课文 1',
  sort_order int not null default 0
);

-- 10. LESSON SENTENCES -----------------------------------------------------------------
create table if not exists lesson_sentences (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  text_id uuid not null references lesson_texts(id) on delete cascade,
  lesson_id uuid not null references lessons(id) on delete cascade,
  idx int not null default 0,
  speaker text,
  zh text not null,
  pinyin text,
  vi text,
  pinyin_verified boolean not null default true,   -- false nếu pinyin do máy gợi ý, chưa kiểm
  created_at timestamptz not null default now()
);
create index if not exists ls_text_idx on lesson_sentences(text_id, idx);

-- 11. AUDIO FILES ----------------------------------------------------------------------
create table if not exists audio_files (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  lesson_id uuid not null references lessons(id) on delete cascade,
  text_id uuid references lesson_texts(id) on delete set null,
  storage_path text not null,
  filename text,
  mime text,
  kind text not null default 'full' check (kind in ('full','sentence')),
  created_at timestamptz not null default now()
);

-- 12. SENTENCE AUDIO SEGMENTS (mốc thời gian do người dùng xác nhận) -------------------
create table if not exists sentence_audio_segments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  sentence_id uuid not null references lesson_sentences(id) on delete cascade,
  audio_id uuid not null references audio_files(id) on delete cascade,
  start_sec numeric not null default 0 check (start_sec >= 0),
  end_sec numeric,                -- null = phát đến hết file
  updated_at timestamptz not null default now(),
  unique (sentence_id)
);

-- 13. GRAMMAR POINTS -------------------------------------------------------------------
create table if not exists grammar_points (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  lesson_id uuid references lessons(id) on delete cascade,   -- null với mục so sánh độc lập
  kind text not null default 'point' check (kind in ('point','contrast')),
  title text not null,
  structure text,
  formula text,
  meaning text,
  usage text,
  conditions text,
  context text,
  examples jsonb not null default '[]'::jsonb,   -- [{zh,pinyin,vi,analysis}]
  comparison text,
  vn_errors text,
  practice text,
  level text,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

-- 14. EXERCISES ------------------------------------------------------------------------
create table if not exists exercises (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  lesson_id uuid not null references lessons(id) on delete cascade,
  title text not null,
  origin text not null default 'book' check (origin in ('book','extra')),  -- extra = 额外练习
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

-- 15. EXERCISE QUESTIONS ---------------------------------------------------------------
create table if not exists exercise_questions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  exercise_id uuid not null references exercises(id) on delete cascade,
  idx int not null default 0,
  prompt text not null,
  kind text not null default 'choice' check (kind in ('choice','fill','free')),
  options jsonb not null default '[]'::jsonb,
  answer text,
  explanation text,
  image_path text
);

create table if not exists exercise_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  exercise_id uuid not null references exercises(id) on delete cascade,
  score int not null default 0,
  total int not null default 0,
  wrong jsonb not null default '[]'::jsonb,     -- id các câu sai
  answers jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- 16. STUDY PROGRESS (4 phần của mỗi bài) ----------------------------------------------
create table if not exists study_progress (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  lesson_id uuid not null references lessons(id) on delete cascade,
  section text not null check (section in ('text','vocab','grammar','exercise')),
  status text not null default 'todo' check (status in ('todo','doing','done')),
  percent int not null default 0 check (percent between 0 and 100),
  updated_at timestamptz not null default now(),
  unique (lesson_id, section)
);

-- 17. REVIEW SCHEDULES (mỗi từ một lịch ôn riêng) --------------------------------------
create table if not exists review_schedules (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  vocabulary_id uuid not null references vocabulary(id) on delete cascade,
  step int not null default 0,
  interval_days int not null default 1,
  ease numeric not null default 2.5,
  reps int not null default 0,
  lapses int not null default 0,
  due_date date not null default current_date,
  status text not null default 'learned' check (status in ('learned','relearn')),
  last_rating text,
  updated_at timestamptz not null default now(),
  unique (vocabulary_id)
);
create index if not exists rs_due_idx on review_schedules(user_id, due_date);

-- 18. REVIEW HISTORY -------------------------------------------------------------------
create table if not exists review_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  vocabulary_id uuid not null references vocabulary(id) on delete cascade,
  rating text not null check (rating in ('forget','hard','easy')),
  prev_interval int,
  new_interval int,
  created_at timestamptz not null default now()
);
create index if not exists rh_user_time_idx on review_history(user_id, created_at);

-- 19. PERSONAL NOTES (ghi chú / yêu thích cho câu, từ, ...) ----------------------------
create table if not exists personal_notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  target_type text not null check (target_type in ('sentence','vocabulary','character','grammar')),
  target_id uuid not null,
  body text,
  is_favorite boolean not null default false,
  updated_at timestamptz not null default now(),
  unique (user_id, target_type, target_id)
);

-- 20. LEARNING SESSIONS (thời gian học, kết quả kiểm tra nhanh) ------------------------
create table if not exists learning_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  activity text not null,           -- text | vocab | quiz | grammar | exercise | review
  lesson_id uuid references lessons(id) on delete set null,
  seconds int not null default 0,
  items int,
  correct int,
  detail jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists lsn_user_time_idx on learning_sessions(user_id, created_at);

-- Bổ sung: tài liệu nguồn người dùng tải lên (PDF/Word/ảnh/audio) ----------------------
create table if not exists source_documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  book_id uuid not null references books(id) on delete cascade,
  lesson_id uuid references lessons(id) on delete set null,
  storage_path text not null,
  filename text,
  mime text,
  size_bytes bigint,
  ocr_status text not null default 'not_supported',
  created_at timestamptz not null default now()
);

-- ROW LEVEL SECURITY -------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array[
    'books','lessons','vocabulary','lesson_vocabulary','characters','character_components',
    'character_relations','lesson_texts','lesson_sentences','audio_files','sentence_audio_segments',
    'grammar_points','exercises','exercise_questions','exercise_attempts','study_progress',
    'review_schedules','review_history','personal_notes','learning_sessions','source_documents'
  ] loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists "own rows" on %I', t);
    execute format('create policy "own rows" on %I for all using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
  end loop;
end $$;

alter table profiles enable row level security;
drop policy if exists "own profile" on profiles;
create policy "own profile" on profiles for all using (id = auth.uid()) with check (id = auth.uid());

-- Tự tạo hồ sơ + 6 quyển khi đăng ký tài khoản -----------------------------------------
create or replace function handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles(id) values (new.id) on conflict do nothing;
  insert into books(user_id, volume, title)
    select new.id, v, 'Giáo trình Hán ngữ 3.0 – Quyển ' || v from generate_series(1,6) v
    on conflict do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function handle_new_user();

-- Nếu bạn đã đăng ký tài khoản TRƯỚC khi chạy file này, đoạn dưới bổ sung dữ liệu cho tài khoản đó.
insert into profiles(id) select id from auth.users on conflict do nothing;
insert into books(user_id, volume, title)
  select u.id, v, 'Giáo trình Hán ngữ 3.0 – Quyển ' || v
  from auth.users u cross join generate_series(1,6) v
  on conflict do nothing;

-- STORAGE (bucket riêng tư 'media'; mỗi người chỉ truy cập thư mục <user_id>/) ----------
insert into storage.buckets (id, name, public) values ('media','media', false)
  on conflict (id) do nothing;

drop policy if exists "media own read" on storage.objects;
drop policy if exists "media own write" on storage.objects;
drop policy if exists "media own update" on storage.objects;
drop policy if exists "media own delete" on storage.objects;
create policy "media own read" on storage.objects for select
  using (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "media own write" on storage.objects for insert
  with check (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "media own update" on storage.objects for update
  using (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "media own delete" on storage.objects for delete
  using (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text);
