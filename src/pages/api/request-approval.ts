import type { APIRoute } from 'astro';
import { ACCESS_COOKIE, REFRESH_COOKIE } from '@lib/auth';
import { createSupabaseServerClient, createSupabaseAdminClient } from '@lib/supabase';
export const POST: APIRoute = async ({ request, cookies, url }) => {
  try {
    const body = await request.json();
    const letterId = String(body.letter_id ?? '').trim();
    const role = String(body.role ?? 'Mengetahui, Ketua Program Studi Bioteknologi').trim();
    const name = String(body.name ?? '').trim();
    const nim = String(body.nim ?? '').trim();
    if (!letterId) return new Response(JSON.stringify({ error: 'ID surat kosong, tutup lalu buka ulang Pratinjau surat.' }), { status: 400 });
    if (!name) return new Response(JSON.stringify({ error: 'Nama pejabat wajib diisi.' }), { status: 400 });
    const userClient = createSupabaseServerClient(cookies.get(ACCESS_COOKIE)?.value, cookies.get(REFRESH_COOKIE)?.value);
    const adminClient = createSupabaseAdminClient();
    const tok = Math.random().toString(36).slice(2) + Date.now().toString(36);
    let { data: rows, error: selErr } = await userClient.from('letters').select('body_notes').eq('id', letterId).limit(1);
    if (selErr || !rows || !rows[0]) { const res2 = await adminClient.from('letters').select('body_notes').eq('id', letterId).limit(1); rows = res2.data; selErr = res2.error; }
    if (selErr || !rows || !rows[0]) return new Response(JSON.stringify({ error: selErr?.message || 'Surat tidak ditemukan di database' }), { status: 404 });
    const raw = String(rows[0].body_notes ?? '');
    const sep = String.fromCharCode(10) + '---SIG---' + String.fromCharCode(10);
    const parts = raw.split(sep);
    const top = parts[0] ?? '';
    let arr = []; try { arr = JSON.parse(parts[1] ?? '[]'); } catch { arr = []; }
    if (!Array.isArray(arr)) arr = [];
    arr.push({ role, name, nim, img: '', token: tok, status: 'pending' });
    const nextNotes = top + sep + JSON.stringify(arr);
    let { error: updErr } = await userClient.from('letters').update({ body_notes: nextNotes, status: 'pending' }).eq('id', letterId);
    if (updErr) { const u2 = await adminClient.from('letters').update({ body_notes: nextNotes, status: 'pending' }).eq('id', letterId); updErr = u2.error; }
    if (updErr) return new Response(JSON.stringify({ error: updErr.message }), { status: 500 });
    return new Response(JSON.stringify({ ok: true, url: url.origin + '/approve/' + tok }), { status: 200 });
  } catch (e: any) {
    return new Response(JSON.stringify({ error: String(e?.message || e) }), { status: 500 });
  }
};