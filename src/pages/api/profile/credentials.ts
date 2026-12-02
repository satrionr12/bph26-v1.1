import type { APIRoute } from 'astro';
import { getAuthenticatedSession, ACCESS_COOKIE, REFRESH_COOKIE } from '@lib/auth';
import { createSupabaseServerClient, createSupabaseAdminClient } from '@lib/supabase';

export const POST: APIRoute = async ({ request, cookies, redirect }) => {
  const { profile } = await getAuthenticatedSession(cookies);
  if (!profile) return redirect('/login');

  const form = await request.formData();
  const newEmail = String(form.get('new_email') ?? '').trim().toLowerCase();
  const newPassword = String(form.get('new_password') ?? '');

  if (!newEmail || newPassword.length < 8) {
    return redirect('/dashboard?msg=invalid_credentials');
  }

  const supabase = createSupabaseServerClient(
    cookies.get(ACCESS_COOKIE)?.value,
    cookies.get(REFRESH_COOKIE)?.value
  );

  // Supabase sends verification email automatically when updating email
  const { error } = await supabase.auth.updateUser({
    email: newEmail,
    password: newPassword
  });

  if (!error) {
    const admin = createSupabaseAdminClient();
    await admin
      .from('profiles')
      .update({
        email: newEmail,
        must_change_credentials: false,
        updated_at: new Date().toISOString()
      })
      .eq('id', profile.id);
  }

  return redirect('/dashboard?msg=verification_sent');
};
