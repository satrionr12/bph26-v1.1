export type VoiceTab = 'Menfess' | 'Sharing' | 'Ruas';
export type KelasType = 'A' | 'B';

export async function postToVoiceSheet(payload: {
  sheetName: VoiceTab;
  sender?: string;
  to?: string;
  subject?: string;
  category?: string;
  message: string;
  imageBase64?: string;
  mimeType?: string;
}) {
  const url = import.meta.env.GAS_VOICE_URL;
  const secret = import.meta.env.APPS_SCRIPT_SHARED_SECRET;

  if (!url) throw new Error('GAS_VOICE_URL belum diset di environment variables');

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ secret, ...payload }),
  });

  return res.json();
}

export async function callKasSheet(
  kelas: KelasType,
  payload: Record<string, unknown>
) {
  const url =
    kelas === 'A'
      ? import.meta.env.GAS_KAS_A_URL
      : import.meta.env.GAS_KAS_B_URL;
  const secret = import.meta.env.APPS_SCRIPT_SHARED_SECRET;

  if (!url) throw new Error(`GAS_KAS_${kelas}_URL belum diset di environment variables`);

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ secret, kelas, ...payload }),
  });

  return res.json();
}
