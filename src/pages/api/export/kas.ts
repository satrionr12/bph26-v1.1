import type { APIRoute } from 'astro';
import { getAuthenticatedSession, ACCESS_COOKIE, REFRESH_COOKIE } from '@lib/auth';
import { createSupabaseAdminClient, createSupabaseServerClient } from '@lib/supabase';

export const GET: APIRoute = async ({ cookies, url, request }) => {
  const { profile } = await getAuthenticatedSession(cookies);
  if (!profile) {
    return new Response('Unauthorized: Silakan login terlebih dahulu.', { status: 401 });
  }

  const rawRoles: string[] = Array.isArray(profile.roles) ? profile.roles : [];
  const normRoles = rawRoles.map((r) => r.toLowerCase().trim());

  const isKetua = normRoles.some((r) => r.includes('ketua') || r === 'admin');
  const isBendaharaB = normRoles.some((r) => r.includes("bendahara") && (r.includes("kelas b") || r.endsWith(" b") || r.endsWith("_b")));
  const isBendaharaA = normRoles.some((r) => r.includes("bendahara") && (r.includes("kelas a") || r.endsWith(" a") || r.endsWith("_a")));
  const isBendaharaAny = normRoles.some((r) => r.includes('bendahara'));

  if (!isKetua && !isBendaharaAny) {
    return new Response('Akses ditolak: Hanya Bendahara Kelas A, Bendahara Kelas B, dan Ketua Angkatan yang dapat mengunduh laporan CSV.', {
      status: 403
    });
  }

  let db: any;
  try {
    db = createSupabaseAdminClient();
  } catch {
    db = createSupabaseServerClient(
      cookies.get(ACCESS_COOKIE)?.value,
      cookies.get(REFRESH_COOKIE)?.value
    );
  }

  let reqClass = (url.searchParams.get("kelas") || "").trim().toUpperCase();
  if (!reqClass) {
    try {
      const refUrl = new URL(request.headers.get("referer") || "");
      reqClass = (refUrl.searchParams.get("kelas") || "").trim().toUpperCase();
    } catch {}
  }
  const userClass = String(profile.class_name || "").toUpperCase();
  const inferredClass = isBendaharaA || userClass.includes("A") ? "A" : isBendaharaB || userClass.includes("B") ? "B" : "ALL";
  const targetClass = isKetua
    ? reqClass === "A" || reqClass === "B"
      ? reqClass
      : "ALL"
    : inferredClass;

  const [{ data: students }, { data: records }, { data: txs }] = await Promise.all([
    db.from('profiles').select('id, nim, full_name, class_name, roles').order('nim', { ascending: true }),
    db.from('kas_weekly_records').select('*').order('week_number', { ascending: true }),
    db.from('kas_transactions').select('*').is("deleted_at", null).order('tx_date', { ascending: false })
  ]);

  const filteredStudents = (students || []).filter((s: any) => {
    const cls = String(s.class_name || "").trim().toUpperCase();
    if (targetClass === "A") return cls === "A" || cls === "KELAS A";
    if (targetClass === "B") return cls === "B" || cls === "KELAS B";
    return cls === "A" || cls === "KELAS A" || cls === "B" || cls === "KELAS B";
  });

  const allowedIds = new Set(filteredStudents.map((s: any) => String(s.id)));

  const fmtExcelDate = (v: any) => { const d = String(v || "").trim().slice(0, 10); if (!d || d === "-") return "-"; const parts = d.split("-"); return parts.length === 3 ? " " + parts[2] + "/" + parts[1] + "/" + parts[0] : " " + d; };

  const lines: string[] = [];
  lines.push(`LAPORAN KAS BIOTEKNOLOGI 2026 - KELAS ${targetClass === 'ALL' ? 'SEMUA ANGKATAN' : targetClass}`);
  lines.push('');
  lines.push('NIM,Nama Lengkap,Kelas,Minggu Ke,Nominal,Status,Tanggal Bayar');

  for (const s of filteredStudents) {
    const sRecords = (records || []).filter((r: any) => String(r.student_id) === String(s.id));
    if (sRecords.length === 0) {
      lines.push(`"${s.nim}","${s.full_name}","${s.class_name || '-'}",1,0,"Belum Bayar","-"`);
    } else {
      for (const r of sRecords) {
        lines.push(
          `"${s.nim}","${s.full_name}","${s.class_name || '-'}",${r.week_number},${r.amount || 0},"${
            r.is_paid ? 'Lunas' : 'Belum Bayar'
          }","${fmtExcelDate(r.paid_at)}"`
        );
      }
    }
  }

  lines.push('');
  lines.push('RIWAYAT TRANSAKSI KAS');
  lines.push('Tanggal,Tipe,Kategori,Keterangan,Nominal');

  for (const tx of txs || []) {
    if (tx.student_id && !allowedIds.has(String(tx.student_id))) continue;
    if (!tx.student_id && targetClass !== "ALL") {
      const txScope = String(tx.class_scope || tx.class_name || tx.category || tx.description || "").toUpperCase();
      const otherClass = targetClass === "A" ? "KELAS B" : "KELAS A";
      if (txScope.includes(otherClass)) continue;
    }
    lines.push(
      `"${fmtExcelDate(tx.tx_date)}","${tx.tx_type || '-'}","${tx.category || '-'}","${String(tx.description || '').replace(
        /"/g,
        '""'
      )}",${tx.amount || 0}`
    );
  }

  const csvBody = '\uFEFF' + lines.join('\n');
  const fileSuffix = targetClass === 'ALL' ? 'angkatan' : `kelas-${targetClass.toLowerCase()}`;

  return new Response(csvBody, {
    status: 200,
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="laporan-kas-${fileSuffix}.csv"`
    }
  });
};
