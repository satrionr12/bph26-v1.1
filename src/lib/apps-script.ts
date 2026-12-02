import { createSupabaseAdminClient } from './supabase';

export async function dispatchToAppsScript(
  formType: string,
  targetSheet: string,
  payload: Record<string, unknown>
) {
  const webhookUrl = import.meta.env.APPS_SCRIPT_WEBHOOK_URL;
  const secret = import.meta.env.APPS_SCRIPT_SHARED_SECRET || '';
  const admin = createSupabaseAdminClient();

  let status = 'logged_db_only';
  let responseText = 'APPS_SCRIPT_WEBHOOK_URL belum diset; data tersimpan di tabel apps_script_logs.';

  if (webhookUrl && webhookUrl.startsWith('http')) {
    try {
      const res = await fetch(webhookUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Biophoriast-Secret': secret
        },
        body: JSON.stringify({
          form_type: formType,
          target_sheet: targetSheet,
          timestamp: new Date().toISOString(),
          payload
        })
      });
      responseText = await res.text();
      status = res.ok ? 'synced' : `http_${res.status}`;
    } catch (err) {
      status = 'error';
      responseText = err instanceof Error ? err.message : String(err);
    }
  }

  await admin.from('apps_script_logs').insert({
    form_type: formType,
    target_sheet: targetSheet,
    payload,
    status,
    response_text: responseText
  });

  return { status, responseText };
}
