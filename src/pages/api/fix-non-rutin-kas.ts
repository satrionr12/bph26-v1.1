import type { APIRoute } from 'astro';
import { ACCESS_COOKIE, REFRESH_COOKIE } from '@lib/auth';
import { createSupabaseServerClient, createSupabaseAdminClient } from '@lib/supabase';
export const GET: APIRoute = async ({ cookies }) => {
  const userSb = createSupabaseServerClient(cookies.get(ACCESS_COOKIE)?.value, cookies.get(REFRESH_COOKIE)?.value);
  let db: any = userSb; try { db = createSupabaseAdminClient(); } catch {}
  let { data: rows } = await db.from('kas_transactions').select('id,tx_date,amount,category,week_number,description,created_at').eq('tx_type', 'income').ilike('category', '%Kas Rutin%').order('created_at', { ascending: false }).limit(10);
  if (!rows || !rows.length) { const r2 = await userSb.from('kas_transactions').select('id,tx_date,amount,category,week_number,description,created_at').eq('tx_type', 'income').ilike('category', '%Kas Rutin%').order('created_at', { ascending: false }).limit(10); rows = r2.data ?? []; }
  const targets = (rows ?? []).slice(0, 3);
  const fixed = [];
  for (const tx of targets) {
    const nextDesc = String(tx.description ?? '').replace(/Kas Rutin(?: (Minggu ke-d+))?/g, 'Kas Non-Rutin') || 'Pemasukan: Kas Non-Rutin';
    let u = await db.from('kas_transactions').update({ category: 'Kas Non-Rutin', week_number: null, description: nextDesc }).eq('id', tx.id);
    if (u.error) await userSb.from('kas_transactions').update({ category: 'Kas Non-Rutin', week_number: null, description: nextDesc }).eq('id', tx.id);
    fixed.push({ id: tx.id, amount: tx.amount, old_category: tx.category, new_category: 'Kas Non-Rutin' });
  }
  return new Response(JSON.stringify({ ok: true, fixed_count: fixed.length, fixed }), { headers: { 'Content-Type': 'application/json' } });
};