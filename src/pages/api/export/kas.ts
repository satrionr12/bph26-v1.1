import type { APIRoute } from 'astro';
import { getAuthenticatedSession, ACCESS_COOKIE, REFRESH_COOKIE } from '@lib/auth';
import { createSupabaseServerClient } from '@lib/supabase';

export const GET: APIRoute = async ({ cookies }) => {
  const { profile } = await getAuthenticatedSession(cookies);
  if (!profile) {
    return new Response('Unauthorized', { status: 401 });
  }

  const supabase = createSupabaseServerClient(
    cookies.get(ACCESS_COOKIE)?.value,
    cookies.get(REFRESH_COOKIE)?.value
  );

  const [{ data: students }, { data: weeklyRows }, { data: txRows }] = await Promise.all([
    supabase.from('profiles').select('id, row_no, full_name, nim').order('row_no', { ascending: true }),
    supabase.from('kas_weekly_records').select('*'),
    supabase.from('kas_transactions').select('*').order('tx_date', { ascending: false })
  ]);

  const lines: string[] = [];
  lines.push('=== REKAP CHECKLIST KAS PER MAHASISWA ===');
  lines.push('No,NIM,Nama Mahasiswa,Total Minggu Lunas,Total Nominal Lunas (Rp)');

  for (const s of students ?? []) {
    const paid = (weeklyRows ?? []).filter((r: any) => r.student_id === s.id && r.is_paid);
    const sum = paid.reduce((acc: number, r: any) => acc + Number(r.amount || 0), 0);
    lines.push(`${s.row_no},"${s.nim}","${s.full_name}",${paid.length},${sum}`);
  }

  lines.push('');
  lines.push('=== LOG TRANSAKSI KAS MASUK & KELUAR ===');
  lines.push('Tanggal,Tipe,Kategori,Keterangan,Nominal (Rp)');
  for (const t of txRows ?? []) {
    lines.push(`"${t.tx_date}","${t.tx_type}","${t.category}","${t.description}",${t.amount}`);
  }

  return new Response(lines.join('\n'), {
    status: 200,
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': 'attachment; filename="sheets-kas-biophoriast-2026.csv"'
    }
  });
};
