import type { AstroCookies } from 'astro';
import { createSupabaseServerClient, createSupabaseAdminClient } from './supabase';

export const SESSION_COOKIE_NAME = 'bph26_session';

export interface UserProfile {
  id: string;
  email: string;
  username: string;
  full_name: string;
  nim?: string;
  class_name?: string;
  roles: string[];
  is_active?: boolean;
  failed_attempts?: number;
}

const HARDCODED_ROLE_OVERRIDES: Record<string, string[]> = {
  '22': ['sekretaris'],
  'naisyahavi': ['sekretaris'],
  'naisyahavi fitriah putri': ['sekretaris'],
};

function enrichRoles(profile: any): string[] {
  const baseRoles: string[] = Array.isArray(profile?.roles)
    ? profile.roles.map((r: any) => String(r).trim()).filter(Boolean)
    : [];

  const nimStr = String(profile?.nim || '').trim();
  const lastTwoNim = nimStr.length >= 2 ? nimStr.slice(-2) : nimStr;
  const uname = String(profile?.username || '').toLowerCase().trim();
  const fname = String(profile?.full_name || '').toLowerCase().trim();

  const extra = new Set<string>(baseRoles);
  for (const key of [lastTwoNim, uname, fname]) {
    if (key && HARDCODED_ROLE_OVERRIDES[key]) {
      for (const r of HARDCODED_ROLE_OVERRIDES[key]) {
        const exists = Array.from(extra).some((x) => x.toLowerCase() === r.toLowerCase());
        if (!exists) extra.add(r);
      }
    }
  }

  if (extra.size === 0) extra.add('member');
  return Array.from(extra);
}

export async function getAuthenticatedSession(cookies: AstroCookies): Promise<{
  user: { id: string; email: string } | null;
  profile: UserProfile | null;
}> {
  const sessionToken = cookies.get(SESSION_COOKIE_NAME)?.value;
  if (!sessionToken) {
    return { user: null, profile: null };
  }

  let db: any = createSupabaseServerClient();
  try {
    db = createSupabaseAdminClient();
  } catch {}

  try {
    // Cek token sesi pada tabel sessions atau langsung ID profil jika berbasis cookie ID
    let profileRow: any = null;

    const { data: sessionData } = await db
      .from('user_sessions')
      .select('user_id, expires_at')
      .eq('token', sessionToken)
      .maybeSingle();

    const targetUserId = sessionData?.user_id || sessionToken;

    const { data: prof } = await db
      .from('profiles')
      .select('*')
      .eq('id', targetUserId)
      .maybeSingle();

    if (!prof) {
      return { user: null, profile: null };
    }

    profileRow = prof;
    const resolvedRoles = enrichRoles(profileRow);

    // Sinkronisasi otomatis ke database bila role sekretaris belum tercatat pada kolom roles
    const rawDbRoles = Array.isArray(profileRow.roles) ? profileRow.roles : [];
    if (resolvedRoles.length > rawDbRoles.length) {
      try {
        await db.from('profiles').update({ roles: resolvedRoles }).eq('id', profileRow.id);
      } catch {}
    }

    const userObj = {
      id: String(profileRow.id),
      email: String(profileRow.email || `${profileRow.username || 'user'}@biophoriast.space`),
    };

    const profileObj: UserProfile = {
      id: String(profileRow.id),
      email: userObj.email,
      username: String(profileRow.username || ''),
      full_name: String(profileRow.full_name || ''),
      nim: profileRow.nim ? String(profileRow.nim) : undefined,
      class_name: profileRow.class_name ? String(profileRow.class_name) : undefined,
      roles: resolvedRoles,
      is_active: profileRow.is_active ?? true,
      failed_attempts: profileRow.failed_attempts ?? 0,
    };

    return { user: userObj, profile: profileObj };
  } catch {
    return { user: null, profile: null };
  }
}

export function hasRole(profile: UserProfile | null | undefined, targetRole: string): boolean {
  if (!profile) return false;
  const roles = enrichRoles(profile).map((r) => r.toLowerCase());
  return roles.includes(targetRole.toLowerCase());
}
