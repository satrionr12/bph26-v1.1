import type { APIRoute } from 'astro';
import { callKasSheet, type KelasType } from '../../../lib/gas';

export const POST: APIRoute = async ({ request, locals }) => {
  try {
    const user = (locals as any).user;
    if (!user || !['bendahara', 'ketua'].includes(user.role)) {
      return new Response(JSON.stringify({ error: 'Akses ditolak' }), { status: 403 });
    }

    const body = await request.json();
    // Ketua angkatan bebas memilih kelas A/B; Bendahara terkunci pada kelasnya sendiri
    const targetKelas: KelasType =
      user.role === 'ketua' && ['A', 'B'].includes(body.kelas)
        ? body.kelas
        : user.kelas;

    if (!['A', 'B'].includes(targetKelas)) {
      return new Response(JSON.stringify({ error: 'Kelas user tidak valid' }), { status: 400 });
    }

    const gasResult = await callKasSheet(targetKelas, {
      action: 'input_kas',
      tanggal: body.tanggal,
      tipe: body.tipe,
      nominal: body.nominal,
      keterangan: body.keterangan,
      inputBy: user.name || user.username,
    });

    return new Response(JSON.stringify(gasResult), {
      status: gasResult.status === 'success' ? 200 : 500,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (err: any) {
    return new Response(JSON.stringify({ error: err.message }), { status: 500 });
  }
};
