import type { APIRoute } from 'astro';
import { getAuthenticatedSession, ACCESS_COOKIE, REFRESH_COOKIE } from '@lib/auth';
import { createSupabaseServerClient } from '@lib/supabase';

export const GET: APIRoute = async ({ url, cookies }) => {
  const { profile } = await getAuthenticatedSession(cookies);
  if (!profile) {
    return new Response('Unauthorized', { status: 401 });
  }

  const role = String((profile as any).role || '').toLowerCase();
  const userKelas = String((profile as any).kelas || (profile as any).class_name || '').toUpperCase();
  const isKetuaOrAdmin = ['ketua', 'admin', 'superadmin'].includes(role);
  const isBendahara = role.includes('bendahara');

  if (!isKetuaOrAdmin && !isBendahara) {
    return new Response('Akses ditolak: hanya Bendahara atau Ketua Angkatan yang dapat mengunduh rekap kas.', { status: 403 });
  }

  // Bendahara dikunci ke kelasnya sendiri; Ketua/Admin bisa memilih ?kelas=A atau ?kelas=B
  const requestedKelas = (url.searchParams.get('kelas') || '').toUpperCase();
  const targetKelas = isKetuaOrAdmin && ['A', 'B'].includes(requestedKelas)
    ? requestedKelas
    : userKelas;

  const supabase = createSupabaseServerClient(
    cookies.get(ACCESS_COOKIE)?.value,
    cookies.get(REFRESH_COOKIE)?.value
  );

  let studentsQuery = supabase
    .from('profiles')
    .select('*')
    .order('row_no', { ascending: true });

  const [{ data: allStudents }, { data: weeklyRows }, { data: txRows }] = await Promise.all([
    studentsQuery,
    supabase.from('kas_weekly_records').select('*'),
    supabase.from('kas_transactions').select('*').order('tx_date', { ascending: false })
  ]);

  // Filter mahasiswa & transaksi sesuai kelas target (jika kolom kelas tersedia di profil/transaksi)
  const students = (allStudents ?? []).filter((s: any) => {
    const sKelas = String(s.kelas || s.class_name || '').toUpperCase();
    return !targetKelas || !sKelas || sKelas === targetKelas;
  });

  const filteredTx = (txRows ?? []).filter((t: any) => {
    const tKelas = String(t.kelas || t.class_name || '').toUpperCase();
    return !targetKelas || !tKelas || tKelas === targetKelas;
  });

  const lines: string[] = [];
  lines.push(`=== REKAP CHECKLIST KAS PER MAHASISWA ${targetKelas ? '(KELAS ' + targetKelas + ')' : ''} ===`);
  lines.push('No,NIM,Nama Mahasiswa,Total Minggu Lunas,Total Nominal Lunas (Rp)');

  for (const s of students) {
    const paid = (weeklyRows ?? []).filter((r: any) => r.student_id === s.id && r.is_paid);
    const sum = paid.reduce((acc: number, r: any) => acc + Number(r.amount || 0), 0);
    lines.push(`${s.row_no},"${s.nim}","${s.full_name}",${paid.length},${sum}`);
  }

  lines.push('');
  lines.push(`=== LOG TRANSAKSI KAS MASUK & KELUAR ${targetKelas ? '(KELAS ' + targetKelas + ')' : ''} ===`);
  lines.push('Tanggal,Tipe,Kategori,Keterangan,Nominal (Rp)');
  for (const t of filteredTx) {
    lines.push(`"${t.tx_date}","${t.tx_type}","${t.category}","${t.description}",${t.amount}`);
  }

  const fileSuffix = targetKelas ? `-kelas-${targetKelas.toLowerCase()}` : '';
  return new Response(lines.join('\n'), {
    status: 200,
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="sheets-kas-biophoriast-2026${fileSuffix}.csv"`
    }
  });
};
