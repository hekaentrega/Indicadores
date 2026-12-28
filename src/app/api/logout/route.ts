import { fail, reply, route } from '@/server/http';
import { sameOrigin, sessionCookie } from '@/server/session';

export const POST = route('logout', async (request) => {
  if (!sameOrigin(request)) return fail(403, 'Origen no permitido');
  const response = reply({ ok: true });
  response.headers.set('Set-Cookie', sessionCookie('', 0));
  return response;
});
