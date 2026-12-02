import { createSupabaseAdminClient } from '@lib/supabase';

export async function dispatchToAppsScript(
  formType: string,
  targetSheet: string,
  payload: Record<string, unknown>
) {
  const secret = import.meta.env.APPS_SCRIPT_SHARED_SECRET || '';
  const admin = createSupabaseAdminClient();

  // Pilih URL webhook berdasarkan jenis form / kelas
  let webhookUrl = import.meta.env.GAS_VOICE_URL || import.meta.env.APPS_SCRIPT_WEBHOOK_URL;
  const kelas = String(payload.kelas || payload.class_name || '').toUpperCase();

  if (formType.toLowerCase().includes('kas')) {
    if (kelas === 'A' && import.meta.env.GAS_KAS_A_URL) {
      webhookUrl = import.meta.env.GAS_KAS_A_URL;
    } else if (kelas === 'B' && import.meta.env.GAS_KAS_B_URL) {
      webhookUrl = import.meta.env.GAS_KAS_B_URL;
    }
  }

  let status = 'logged_db_only';
  let responseText = 'URL Webhook GAS belum diset; data tersimpan di tabel apps_script_logs.';
  let parsedResponse: Record<string, unknown> = {};

  if (webhookUrl && webhookUrl.startsWith('http')) {
    try {
      const res = await fetch(webhookUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          secret,
          form_type: formType,
          target_sheet: targetSheet,
          timestamp: new Date().toISOString(),
          payload
        })
      });
      responseText = await res.text();
      try {
        parsedResponse = JSON.parse(responseText);
      } catch {}
      status = res.ok && parsedResponse.status !== 'error' ? 'synced' : `http_${res.status}`;
    } catch (err) {
      status = 'error';
      responseText = err instanceof Error ? err.message : String(err);
    }
  }

  await admin.from('apps_script_logs').insert({
    form_type: formType,
    target_sheet: targetSheet,
    payload: {
      ...payload,
      ...(parsedResponse.imageUrl ? { drive_image_url: parsedResponse.imageUrl } : {})
    },
    status,
    response_text: responseText
  });

  return { status, responseText, data: parsedResponse };
}
