import type { APIRoute } from 'astro';
import { callKasSheet, type KelasType } from '../../../lib/gas';

export const GET: APIRoute = async ({ url, locals }) => {
  try {
    const user = (locals as any).user;
    if (!user || !['bendahara', 'ketua'].includes(user.role)) {
      return new Response('Akses ditolak', { status: 403 });
    }

    const reqKelas = url.searchParams.get('kelas') as KelasType;
    const targetKelas: KelasType =
      user.role === 'ketua' && ['A', 'B'].includes(reqKelas)
        ? reqKelas
        : user.kelas;

    const gasResult = await callKasSheet(targetKelas, { action: 'export_kas' });
    const rows: any[][] = gasResult.rows || [];

    const csvContent = rows
      .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\n');

    return new Response(csvContent, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="Rekap_Kas_Kelas_${targetKelas}.csv"`,
      },
    });
  } catch (err: any) {
    return new Response(err.message, { status: 500 });
  }
};
