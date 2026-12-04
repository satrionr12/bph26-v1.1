import type { APIRoute } from 'astro';
import { createSupabaseServerClient, createSupabaseAdminClient } from '@lib/supabase';
import { ACCESS_COOKIE, REFRESH_COOKIE, LOGIN_MODE_COOKIE } from '@lib/auth';

export const POST: APIRoute = async ({ request, cookies, redirect }) => {
  const formData = await request.formData();
  const identifier = String(formData.get('identifier') ?? '').trim();
  const password = String(formData.get('password') ?? '');
  const loginMode = String(formData.get('login_mode') ?? 'student');

  if (!identifier || !password) {
    return redirect(`/login?mode=${loginMode}&error=${encodeURIComponent('NIM/Email dan kata sandi wajib diisi.')}`);
  }

  const admin = createSupabaseAdminClient();
  let emailToUse = identifier.toLowerCase();

  // Resolve NIM or username to registered email
  if (!identifier.includes('@')) {
    const { data: prof } = await admin
      .from('profiles')
      .select('email, roles, is_active')
      .or(`nim.eq.${identifier},username.eq.${identifier}`)
      .maybeSingle();

    if (!prof) {
      return redirect(`/login?mode=${loginMode}&error=${encodeURIComponent('NIM atau username tidak ditemukan di database 38 mahasiswa.')}`);
    }
    if (!prof.is_active) {
      return redirect(`/login?mode=${loginMode}&error=${encodeURIComponent('Akun dinonaktifkan oleh Ketua Angkatan.')}`);
    }
    if (loginMode === 'bph') {
      const roles: string[] = Array.isArray(prof.roles) ? prof.roles : [];
      const hasBphRole = roles.some((r) => r.toLowerCase() !== 'member');
      if (!hasBphRole) {
        return redirect(`/login?mode=bph&error=${encodeURIComponent('Akun ini tidak memiliki jabatan BPH/PJMK. Silakan login via tab Mahasiswa Angkatan.')}`);
      }
    }
    emailToUse = prof.email;
  }

  const supabase = createSupabaseServerClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: emailToUse,
    password
  });

  if (error || !data.session || !data.user) {
    return redirect(`/login?mode=${loginMode}&error=${encodeURIComponent(`${error?.message} | url=${import.meta.env.PUBLIC_SUPABASE_URL} | email=${emailToUse} | passLen=${password.length} | passStart=${password.slice(0,3)}...${password.slice(-2)}`)}`);
  }

  const cookieOptions = {
    path: '/',
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: import.meta.env.PROD,
    maxAge: 60 * 60 * 24 * 7
  };

  cookies.set(ACCESS_COOKIE, data.session.access_token, cookieOptions);
  cookies.set(REFRESH_COOKIE, data.session.refresh_token, cookieOptions);
  cookies.set(LOGIN_MODE_COOKIE, loginMode, cookieOptions);

  return redirect(loginMode === 'bph' ? '/admin' : '/dashboard');
};
