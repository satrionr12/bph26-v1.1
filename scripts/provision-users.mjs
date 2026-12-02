import fs from 'node:fs';
import path from 'node:path';
import { createClient } from '@supabase/supabase-js';

// Load .env manually if present
const envPath = path.resolve(process.cwd(), '.env');
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^([^#=]+)=(.*)$/);
    if (m) process.env[m[1].trim()] = m[2].trim();
  }
}

const SUPABASE_URL = process.env.PUBLIC_SUPABASE_URL;
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const DEFAULT_PASSWORD = process.env.INITIAL_STUDENT_PASSWORD || 'Biophoriast2026!';

if (!SUPABASE_URL || !SERVICE_KEY) {
  console.error('❌ Set PUBLIC_SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY di .env terlebih dahulu.');
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SERVICE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false }
});

function parseCsvLine(line) {
  const out = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === ',' && !inQuotes) {
      out.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

const csvPath = path.resolve(process.cwd(), 'scripts/roster-38-filled.csv');
const raw = fs.readFileSync(csvPath, 'utf8').trim();
const lines = raw.split(/\r?\n/);
const headers = parseCsvLine(lines[0]);

const records = lines.slice(1).map((line) => {
  const cols = parseCsvLine(line);
  const obj = {};
  headers.forEach((h, idx) => (obj[h] = cols[idx] ?? ''));
  return obj;
});

async function seedCoursesAndMeetings() {
  const semester1Courses = [
    { slug: 'pengantar-mtk', code: 'BIO101', title: 'Pengantar Matematika', semester: 1, lecturer: 'Tim Dosen Matematika' },
    { slug: 'pengembangan-personal-profesi', code: 'BIO102', title: 'Pengembangan Personal dan Profesi (P3)', semester: 1, lecturer: 'Tim Dosen P3' },
    { slug: 'bioetika', code: 'BIO103', title: 'Bioetika', semester: 1, lecturer: 'Tim Dosen Bioetika' },
    { slug: 'fisika-dasar', code: 'BIO104', title: 'Fisika Dasar', semester: 1, lecturer: 'Tim Dosen Fisika' },
    { slug: 'praktikum-fisika-dasar', code: 'BIO104P', title: 'Praktikum Fisika Dasar', semester: 1, lecturer: 'Tim Asisten & Dosen Fisika' },
    { slug: 'biologi-megabiodiversitas', code: 'BIO105', title: 'Pengantar Biologi dan Megabiodiversitas', semester: 1, lecturer: 'Tim Dosen Biologi' },
    { slug: 'praktikum-biologi', code: 'BIO105P', title: 'Praktikum Biologi', semester: 1, lecturer: 'Tim Asisten & Dosen Biologi' },
    { slug: 'bahasa-inggris', code: 'BIO106', title: 'Bahasa Inggris', semester: 1, lecturer: 'Tim Dosen Bahasa Inggris' },
    { slug: 'pancasila', code: 'BIO107', title: 'Pancasila', semester: 1, lecturer: 'Tim Dosen MKU' },
    { slug: 'cirebon-studies', code: 'BIO108', title: 'Cirebon Studies', semester: 1, lecturer: 'Tim Dosen Cirebon Studies' },
    { slug: 'kitab-kuning', code: 'BIO109', title: 'Kitab Kuning', semester: 1, lecturer: 'Tim Dosen Ma’had / Kitab Kuning' },
    { slug: 'pptq', code: 'BIO110', title: 'PPTQ', semester: 1, lecturer: 'Tim Dosen PPTQ' }
  ];

  for (const c of semester1Courses) {
    const { data: courseRow } = await supabase
      .from('courses')
      .upsert(c, { onConflict: 'slug' })
      .select('id')
      .single();

    if (courseRow?.id) {
      const meetings = Array.from({ length: 14 }, (_, idx) => ({
        course_id: courseRow.id,
        meeting_number: idx + 1,
        topic: `Pertemuan ${idx + 1}: Topik Inti ${c.title}`,
        summary: `Ringkasan materi, bank soal, dan catatan kuliah pertemuan ke-${idx + 1}.`,
        curation_status: 'approved'
      }));
      await supabase.from('course_meetings').upsert(meetings, { onConflict: 'course_id,meeting_number' });
    }
  }
  console.log('✅ 12 Mata Kuliah Semester 1 beserta 14 pertemuan masing-masing berhasil disinkronkan.');
}

async function provisionUsers() {
  console.log(`🚀 Memulai provisioning ${records.length} akun mahasiswa Bioteknologi 2026...`);
  const { data: existingUsers } = await supabase.auth.admin.listUsers({ page: 1, perPage: 200 });
  const userByEmail = new Map((existingUsers?.users ?? []).map((u) => [u.email?.toLowerCase(), u]));

  for (const row of records) {
    const email = row.email.toLowerCase();
    const rawRoles = row.roles
      ? row.roles.split(';').map((r) => r.trim()).filter(Boolean)
      : [];
    const roles = ['Member', ...rawRoles];
    const isKetua = roles.some((r) => r.toLowerCase().includes('ketua angkatan'));
    const systemRole = isKetua ? 'admin' : rawRoles.length > 0 ? 'bph' : 'student';

    let authUser = userByEmail.get(email);
    if (!authUser) {
      const { data: created, error } = await supabase.auth.admin.createUser({
        email,
        password: DEFAULT_PASSWORD,
        email_confirm: true,
        user_metadata: {
          full_name: row.name,
          nim: row.nim,
          username: row.username,
          roles
        }
      });
      if (error) {
        console.error(`❌ Gagal buat auth user ${row.name} (${email}):`, error.message);
        continue;
      }
      authUser = created.user;
    }

    const { error: profErr } = await supabase.from('profiles').upsert({
      id: authUser.id,
      row_no: Number(row.row_no),
      username: row.username,
      nim: row.nim,
      full_name: row.name,
      email,
      cohort: 'Bioteknologi 2026',
      system_role: systemRole,
      roles,
      is_active: true,
      must_change_credentials: true
    });

    if (profErr) {
      console.error(`❌ Gagal upsert profil ${row.name}:`, profErr.message);
    } else {
      console.log(`✔ [${row.row_no.padStart(2, '0')}] ${row.name} (${row.nim}) -> ${roles.join(', ')}`);
    }
  }

  // Create default Angkatan Group Chat Room
  const { data: existingRoom } = await supabase
    .from('chat_rooms')
    .select('id')
    .eq('name', 'Forum Utama Bioteknologi 2026')
    .maybeSingle();

  if (!existingRoom) {
    await supabase.from('chat_rooms').insert({
      room_type: 'group',
      name: 'Forum Utama Bioteknologi 2026',
      description: 'Room diskusi resmi seluruh 38 mahasiswa Bioteknologi Angkatan 2026.'
    });
  }
}

await seedCoursesAndMeetings();
await provisionUsers();
console.log(`🎉 Selesai! Sandi awal semua akun: ${DEFAULT_PASSWORD}`);
