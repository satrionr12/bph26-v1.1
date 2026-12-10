import type { APIRoute } from 'astro';
import { createSupabaseAdminClient } from '@lib/supabase';
export const POST: APIRoute = async ({ request, url }) => {
  try {
    const body = await request.json();
    const letterId = String(body.letter_id ?? '').trim();
    const role = String(body.role ?? 'Mengetahui, Ketua Program Studi Bioteknologi').trim();
    const name = String(body.name ?? '').trim();
    const nim = String(body.nim ?? '').trim();
    if (!letterId || !name) return new Response(JSON.stringify({ error: 'ID surat dan nama pejabat wajib diisi' }), { status: 400 });
    const supabase = createSupabaseAdminClient();
    const tok = Math.random().toString(36).slice(2) + Date.now().toString(36);
    const { data: rows, error: selErr } = await supabase.from('letters').select('body_notes').eq('id', letterId).limit(1);
    if (selErr || !rows || !rows[0]) return new Response(JSON.stringify({ error: selErr?.message || 'Surat tidak ditemukan' }), { status: 404 });
    const raw = String(rows[0].body_notes ?? '');
    const sep = String.fromCharCode(10) + '---SIG---' + String.fromCharCode(10);
    const parts = raw.split(sep);
    const top = parts[0] ?? '';
    let arr = []; try { arr = JSON.parse(parts[1] ?? '[]'); } catch { arr = []; }
    if (!Array.isArray(arr)) arr = [];
    arr.push({ role, name, nim, img: '', token: tok, status: 'pending' });
    const nextNotes = top + sep + JSON.stringify(arr);
    const { error: updErr } = await supabase.from('letters').update({ body_notes: nextNotes, status: 'menunggu_ttd' }).eq('id', letterId);
    if (updErr) return new Response(JSON.stringify({ error: updErr.message }), { status: 500 });
    return new Response(JSON.stringify({ ok: true, url: url.origin + '/approve/' + tok }), { status: 200 });
  } catch (e: any) {
    return new Response(JSON.stringify({ error: String(e?.message || e) }), { status: 500 });
  }
};