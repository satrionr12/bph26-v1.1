import type { APIRoute } from 'astro';
import { postToVoiceSheet, type VoiceTab } from '../../lib/gas';

export const POST: APIRoute = async ({ request, locals }) => {
  try {
    const body = await request.json();
    const sheetName = body.sheetName as VoiceTab;

    if (!['Menfess', 'Sharing', 'Ruas'].includes(sheetName)) {
      return new Response(JSON.stringify({ error: 'Kategori sheet tidak valid' }), { status: 400 });
    }

    const user = (locals as any).user;
    const senderName = body.isAnonim ? 'Anonim' : (body.sender || user?.name || 'Anonim');

    const gasResult = await postToVoiceSheet({
      sheetName,
      sender: senderName,
      to: body.to,
      subject: body.subject,
      category: body.category,
      message: body.message,
      imageBase64: body.imageBase64,
      mimeType: body.mimeType,
    });

    return new Response(JSON.stringify(gasResult), {
      status: gasResult.status === 'success' ? 200 : 500,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (err: any) {
    return new Response(JSON.stringify({ error: err.message }), { status: 500 });
  }
};
