import type { AstroCookies } from 'astro';
import { createSupabaseServerClient } from './supabase';

export interface SessionProfile {
  id: string;
  row_no: number;
  username: string;
  nim: string;
  email: string;
  full_name: string;
  cohort: string;
  system_role: 'student' | 'bph' | 'admin';
  roles: string[];
  bio: string;
  pfp_url: string;
  banner_url: string;
  is_active: boolean;
  must_change_credentials: boolean;
  email_verified_at: string | null;
}

export const ACCESS_COOKIE = 'bp_access_token';
export const REFRESH_COOKIE = 'bp_refresh_token';
export const LOGIN_MODE_COOKIE = 'bp_login_mode';

export function hasRole(profile: SessionProfile | null | undefined, keyword: string): boolean {
  if (!profile) return false;
  const k = keyword.toLowerCase();
  if (profile.roles.some((r) => r.toLowerCase().includes('ketua angkatan'))) return true;
  return profile.roles.some((r) => r.toLowerCase().includes(k));
}

export function isBphOrAdmin(profile: SessionProfile | null | undefined): boolean {
  if (!profile) return false;
  return profile.roles.some((r) => r.toLowerCase() !== 'member');
}

export function getPermissions(profile: SessionProfile | null | undefined) {
  const isKetua = Boolean(profile?.roles.some((r) => r.toLowerCase().includes('ketua angkatan')));
  const isKosma = isKetua || hasRole(profile, 'kosma');
  const isBendahara = isKetua || hasRole(profile, 'bendahara');
  const isSekretaris = isKetua || hasRole(profile, 'sekretaris') || isKosma;
  const isPdd = isKetua || hasRole(profile, 'pdd');
  const isHumas = isKetua || hasRole(profile, 'humas');
  const isPjmk = isKetua || hasRole(profile, 'pjmk') || isKosma;
  const isKoorAkademik = isKetua || hasRole(profile, 'koor akademik') || isKosma;

  return {
    isKetua,
    isKosma,
    isBendahara,
    isSekretaris,
    isPdd,
    isHumas,
    isPjmk,
    isKoorAkademik,
    canWriteKas: isBendahara, // Kosma explicitly read-only on Kas
    canViewKasDetail: isBendahara || isKosma,
    canManageLetters: isSekretaris,
    canWriteArticles: isPdd,
    canCurateAkademik: isPjmk || isKoorAkademik,
    canBookBioference: isPjmk,
    canRecommendTradeoff: isKoorAkademik,
    canViewVoiceRuas: isKetua,
    canViewVoiceMenfess: isKetua || isPdd,
    canViewVoiceSharing: isKetua || isHumas
  };
}

export async function getAuthenticatedSession(cookies: AstroCookies): Promise<{
  user: { id: string; email?: string } | null;
  profile: SessionProfile | null;
}> {
  const accessToken = cookies.get(ACCESS_COOKIE)?.value;
  const refreshToken = cookies.get(REFRESH_COOKIE)?.value;

  if (!accessToken) {
    return { user: null, profile: null };
  }

  const supabase = createSupabaseServerClient(accessToken, refreshToken);
  const { data: userData, error: userError } = await supabase.auth.getUser(accessToken);

  if (userError || !userData.user) {
    return { user: null, profile: null };
  }

  const { data: p, error: profileError } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userData.user.id)
    .single();

  if (profileError || !p || !p.is_active) {
    return { user: null, profile: null };
  }

  return {
    user: { id: userData.user.id, email: userData.user.email },
    profile: {
      id: p.id,
      row_no: p.row_no ?? 0,
      username: p.username,
      nim: p.nim,
      email: userData.user.email ?? p.email,
      full_name: p.full_name,
      cohort: p.cohort ?? 'Bioteknologi 2026',
      system_role: p.system_role,
      roles: Array.isArray(p.roles) ? p.roles : ['Member'],
      bio: p.bio ?? '',
      pfp_url: p.pfp_url ?? '',
      banner_url: p.banner_url ?? '',
      is_active: p.is_active,
      must_change_credentials: Boolean(p.must_change_credentials),
      email_verified_at: p.email_verified_at ?? null
    }
  };
}
