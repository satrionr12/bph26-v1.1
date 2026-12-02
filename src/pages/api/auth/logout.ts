import type { APIRoute } from 'astro';
import { ACCESS_COOKIE, REFRESH_COOKIE, LOGIN_MODE_COOKIE } from '@lib/auth';

export const POST: APIRoute = async ({ request, cookies, redirect }) => {
  let target = '/login';
  try {
    const form = await request.formData();
    const red = String(form.get('redirect_to') ?? '').trim();
    if (red && red.startsWith('/')) target = red;
  } catch {
    // ignore empty body
  }
  cookies.delete(ACCESS_COOKIE, { path: '/' });
  cookies.delete(REFRESH_COOKIE, { path: '/' });
  cookies.delete(LOGIN_MODE_COOKIE, { path: '/' });
  return redirect(target);
};
