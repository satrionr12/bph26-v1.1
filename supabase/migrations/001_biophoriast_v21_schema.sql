-- Biophoriast Space v21 Complete Schema (PostgreSQL / Supabase)
create extension if not exists "pgcrypto";

-- 1. Profiles & Multi-Role RBAC (38 Mahasiswa Angkatan 2026)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  row_no int unique,
  username text unique not null,
  nim text unique not null,
  full_name text not null,
  email text unique not null,
  cohort text not null default 'Bioteknologi 2026',
  system_role text not null default 'student' check (system_role in ('student', 'bph', 'admin')),
  roles text[] not null default array['Member']::text[],
  bio text default '',
  pfp_url text default '',
  banner_url text default '',
  is_active boolean not null default true,
  must_change_credentials boolean not null default true,
  email_verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Homepage Articles (Dikelola PDD & Ketua Angkatan -> Top 6 Terbaru di Homepage)
create table if not exists public.articles (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  slug text unique not null,
  category text not null default 'Berita Angkatan',
  excerpt text not null,
  content text not null,
  cover_url text,
  attachment_pdf_url text,
  author_id uuid references public.profiles(id) on delete set null,
  is_published boolean not null default true,
  published_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

-- 3. Social Feed Posts (Dashboard Mahasiswa: teks, foto, video, repost caption, share toggle, custom audience)
create table if not exists public.social_posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id) on delete cascade,
  content text not null,
  media_type text not null default 'none' check (media_type in ('none', 'image', 'video')),
  media_url text,
  allow_share boolean not null default true,
  audience_type text not null default 'all' check (audience_type in ('all', 'bph_only', 'custom')),
  custom_audience_ids uuid[] not null default array[]::uuid[],
  shared_post_id uuid references public.social_posts(id) on delete set null,
  published_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

-- 4. Pesan (Direct Chat antar akun & Room Chat Angkatan/Kelas)
create table if not exists public.chat_rooms (
  id uuid primary key default gen_random_uuid(),
  room_type text not null default 'direct' check (room_type in ('direct', 'group')),
  name text not null,
  description text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.chat_room_members (
  room_id uuid not null references public.chat_rooms(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (room_id, user_id)
);

create table if not exists public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.chat_rooms(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now()
);

-- 5. Notifikasi Lintas Akun & Konten
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid references public.profiles(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null,
  notif_type text not null check (notif_type in ('interaction', 'article', 'pdf', 'bph_announcement', 'academic', 'message')),
  title text not null,
  body text not null,
  link_url text default '/dashboard',
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

-- 6. Akademik: Semester -> Mata Kuliah -> 14 Pertemuan (Materi, Bank Soal, Tugas, Study Group)
create table if not exists public.courses (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  code text not null,
  title text not null,
  semester int not null default 1 check (semester between 1 and 8),
  lecturer text default '',
  description text default '',
  created_at timestamptz not null default now()
);

create table if not exists public.course_meetings (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses(id) on delete cascade,
  meeting_number int not null check (meeting_number between 1 and 14),
  topic text not null,
  summary text default '',
  material_url text,
  quiz_url text,
  assignment_info text,
  schedule_update text,
  curation_status text not null default 'approved' check (curation_status in ('pending', 'approved', 'rejected')),
  submitted_by uuid references public.profiles(id) on delete set null,
  curated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now(),
  unique (course_id, meeting_number)
);

-- 7. Voice (Ruas, Menfess, Sharing - Anonim & Akses Terbatas Pengurus)
create table if not exists public.voice_submissions (
  id uuid primary key default gen_random_uuid(),
  channel text not null check (channel in ('ruas', 'menfess', 'sharing')),
  sender_alias text,
  recipient_alias text,
  message_body text not null,
  song_title text,
  photo_url text,
  submitted_while_logged_in boolean not null default false,
  apps_script_synced boolean not null default false,
  created_at timestamptz not null default now()
);

-- 8. Kas Kelas (Checklist Mingguan per Mahasiswa + Kas Masuk/Keluar)
create table if not exists public.kas_weekly_records (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles(id) on delete cascade,
  week_number int not null check (week_number between 1 and 32),
  amount bigint not null default 5000,
  is_paid boolean not null default true,
  paid_at timestamptz not null default now(),
  recorded_by uuid references public.profiles(id) on delete set null,
  unique (student_id, week_number)
);

create table if not exists public.kas_transactions (
  id uuid primary key default gen_random_uuid(),
  tx_type text not null check (tx_type in ('income', 'expense')),
  student_id uuid references public.profiles(id) on delete set null,
  week_number int,
  amount bigint not null check (amount > 0),
  category text not null,
  description text not null,
  tx_date date not null default current_date,
  recorded_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

-- 9. Sekretaris: Permintaan Surat Menyurat & Notulensi Rapat
create table if not exists public.letters (
  id uuid primary key default gen_random_uuid(),
  reference_number text not null,
  letter_type text not null check (letter_type in ('permintaan_surat', 'surat_masuk', 'surat_keluar', 'notulensi')),
  subject text not null,
  recipient text not null,
  body_notes text default '',
  status text not null default 'pending' check (status in ('pending', 'diproses', 'selesai', 'arsip')),
  document_url text,
  requested_by uuid references public.profiles(id) on delete set null,
  handled_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

-- 10. Bioference (Booking Room Video Conference oleh PJMK/Kosma/Ketua)
create table if not exists public.bioference_bookings (
  id uuid primary key default gen_random_uuid(),
  course_id uuid references public.courses(id) on delete set null,
  course_name text not null,
  lecturer_name text not null,
  session_date date not null,
  start_time text not null,
  end_time text not null,
  notes text default '',
  status text not null default 'scheduled_feb_2027',
  booked_by uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now()
);

-- 11. CPMK & Trade-off MK (Capaian Akademik -> Rekomendasi Koor Akademik & Gigs Study Group)
create table if not exists public.cpmk_assessments (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles(id) on delete cascade,
  course_id uuid references public.courses(id) on delete set null,
  course_name text not null,
  rating text not null check (rating in ('Cukup', 'Baik', 'Baik Sekali')),
  notes text default '',
  coordinator_recommendation text default '',
  created_at timestamptz not null default now()
);

create table if not exists public.tradeoff_gigs (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id) on delete cascade,
  gig_type text not null check (gig_type in ('membuka_study_group', 'mencari_study_group', 'trade_off_mk')),
  offer_course text not null,
  seek_course text not null,
  schedule_pref text default '',
  description text not null,
  coordinator_badge text default '',
  status text not null default 'open' check (status in ('open', 'matched', 'closed')),
  created_at timestamptz not null default now()
);

-- 12. Apps Script Integration Log
create table if not exists public.apps_script_logs (
  id uuid primary key default gen_random_uuid(),
  form_type text not null,
  target_sheet text not null,
  payload jsonb not null,
  status text not null default 'queued',
  response_text text,
  created_at timestamptz not null default now()
);

-- Enable RLS
alter table public.profiles enable row level security;
alter table public.articles enable row level security;
alter table public.social_posts enable row level security;
alter table public.chat_rooms enable row level security;
alter table public.chat_room_members enable row level security;
alter table public.chat_messages enable row level security;
alter table public.notifications enable row level security;
alter table public.courses enable row level security;
alter table public.course_meetings enable row level security;
alter table public.voice_submissions enable row level security;
alter table public.kas_weekly_records enable row level security;
alter table public.kas_transactions enable row level security;
alter table public.letters enable row level security;
alter table public.bioference_bookings enable row level security;
alter table public.cpmk_assessments enable row level security;
alter table public.tradeoff_gigs enable row level security;
alter table public.apps_script_logs enable row level security;

-- Helper RLS functions
create or replace function public.my_roles()
returns text[]
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(roles, array['Member']::text[]) from public.profiles where id = auth.uid();
$$;

create or replace function public.has_role_like(pattern text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from unnest(public.my_roles()) r
    where lower(r) like lower(pattern)
  );
$$;

-- Policies
create policy "profiles_select_all" on public.profiles for select using (true);
create policy "profiles_update_self_or_ketua" on public.profiles for update to authenticated
  using (auth.uid() = id or public.has_role_like('%ketua angkatan%'));

create policy "articles_select_public" on public.articles for select using (is_published = true or auth.uid() is not null);
create policy "articles_write_pdd_ketua" on public.articles for all to authenticated
  using (public.has_role_like('%pdd%') or public.has_role_like('%ketua angkatan%'))
  with check (public.has_role_like('%pdd%') or public.has_role_like('%ketua angkatan%'));

create policy "social_posts_select_auth" on public.social_posts for select to authenticated using (true);
create policy "social_posts_insert_auth" on public.social_posts for insert to authenticated with check (auth.uid() = author_id);
create policy "social_posts_delete_own_or_ketua" on public.social_posts for delete to authenticated
  using (auth.uid() = author_id or public.has_role_like('%ketua angkatan%'));

create policy "chat_rooms_all_auth" on public.chat_rooms for all to authenticated using (true) with check (true);
create policy "chat_members_all_auth" on public.chat_room_members for all to authenticated using (true) with check (true);
create policy "chat_messages_all_auth" on public.chat_messages for all to authenticated using (true) with check (true);

create policy "notifications_all_auth" on public.notifications for all to authenticated using (true) with check (true);

create policy "courses_select_public" on public.courses for select using (true);
create policy "courses_write_academic" on public.courses for all to authenticated
  using (public.has_role_like('%pjmk%') or public.has_role_like('%kosma%') or public.has_role_like('%koor akademik%') or public.has_role_like('%ketua angkatan%'));

create policy "meetings_select_public" on public.course_meetings for select using (true);
create policy "meetings_insert_auth" on public.course_meetings for insert to authenticated with check (auth.uid() is not null);
create policy "meetings_update_academic" on public.course_meetings for update to authenticated
  using (public.has_role_like('%pjmk%') or public.has_role_like('%kosma%') or public.has_role_like('%koor akademik%') or public.has_role_like('%ketua angkatan%') or auth.uid() = submitted_by);

-- Voice: siapapun (anonim maupun login) bisa INSERT, tetapi SELECT dibatasi Role
create policy "voice_insert_anyone" on public.voice_submissions for insert to anon, authenticated with check (true);
create policy "voice_select_rbac" on public.voice_submissions for select to authenticated
  using (
    public.has_role_like('%ketua angkatan%')
    or (channel = 'menfess' and public.has_role_like('%pdd%'))
    or (channel = 'sharing' and public.has_role_like('%humas%'))
  );

-- Kas: bisa dilihat semua authenticated (termasuk Kosma read-only), tapi WRITE khusus Bendahara & Ketua Angkatan
create policy "kas_weekly_select_auth" on public.kas_weekly_records for select to authenticated using (true);
create policy "kas_weekly_write_bendahara" on public.kas_weekly_records for all to authenticated
  using (public.has_role_like('%bendahara%') or public.has_role_like('%ketua angkatan%'))
  with check (public.has_role_like('%bendahara%') or public.has_role_like('%ketua angkatan%'));

create policy "kas_tx_select_auth" on public.kas_transactions for select to authenticated using (true);
create policy "kas_tx_write_bendahara" on public.kas_transactions for all to authenticated
  using (public.has_role_like('%bendahara%') or public.has_role_like('%ketua angkatan%'))
  with check (public.has_role_like('%bendahara%') or public.has_role_like('%ketua angkatan%'));

-- Letters: semua bisa ajukan permintaan, Sekretaris/Kosma/Ketua Angkatan mengelola
create policy "letters_select_auth" on public.letters for select to authenticated using (true);
create policy "letters_insert_auth" on public.letters for insert to authenticated with check (auth.uid() is not null);
create policy "letters_update_sekretaris" on public.letters for update to authenticated
  using (public.has_role_like('%sekretaris%') or public.has_role_like('%kosma%') or public.has_role_like('%ketua angkatan%'));

-- Bioference: PJMK, Kosma, Ketua Angkatan
create policy "bioference_select_public" on public.bioference_bookings for select using (true);
create policy "bioference_insert_pjmk" on public.bioference_bookings for insert to authenticated
  with check (public.has_role_like('%pjmk%') or public.has_role_like('%kosma%') or public.has_role_like('%ketua angkatan%'));

-- CPMK & Trade-off MK
create policy "cpmk_select_auth" on public.cpmk_assessments for select to authenticated using (true);
create policy "cpmk_insert_auth" on public.cpmk_assessments for insert to authenticated with check (auth.uid() = student_id);
create policy "cpmk_update_koor" on public.cpmk_assessments for update to authenticated
  using (public.has_role_like('%koor akademik%') or public.has_role_like('%kosma%') or public.has_role_like('%ketua angkatan%'));

create policy "tradeoff_select_auth" on public.tradeoff_gigs for select to authenticated using (true);
create policy "tradeoff_insert_auth" on public.tradeoff_gigs for insert to authenticated with check (auth.uid() = author_id);
create policy "tradeoff_update_auth" on public.tradeoff_gigs for update to authenticated
  using (auth.uid() = author_id or public.has_role_like('%koor akademik%') or public.has_role_like('%kosma%') or public.has_role_like('%ketua angkatan%'));

create policy "apps_script_logs_auth" on public.apps_script_logs for all to authenticated using (true) with check (true);
