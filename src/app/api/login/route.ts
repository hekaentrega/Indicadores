import { createHash, timingSafeEqual } from 'node:crypto';
import { DEMO_CEDULA, demoCredentials } from '@/server/demo';
import { hekaFetch, hekaLogin, loginToken } from '@/server/heka';
import { clientIp, fail, readBody, reply, route } from '@/server/http';
import { readIdentity } from '@/server/identity';
import { allow } from '@/server/rate-limit';
import { createSession, sameOrigin, sessionCookie, type Account } from '@/server/session';
import { obj, text } from '@/server/values';

const sameSecret = (a: string, b: string) =>
  timingSafeEqual(createHash('sha256').update(a).digest(), createHash('sha256').update(b).digest());

/** Entrega al navegador solo lo que muestra; la sesión viaja en una cookie que no puede leer. */
async function signedIn(account: Account) {
  const { cedula, nombre, telefono } = account;
  const response = reply({ ok: true, cedula, nombre, telefono });
  response.headers.set('Set-Cookie', sessionCookie(await createSession(account)));
  return response;
}

const unconfirmed = (reason: string) => {
  console.error('[login] no se pudo confirmar la cédula:', reason);
  return fail(502, `No pudimos confirmar los datos de tu cuenta. Escríbenos a soporte con el correo con el que entras y este código: ${reason}`);
};

export const POST = route('login', async (request) => {
  if (!sameOrigin(request)) return fail(403, 'Origen no permitido');
  if (!allow(`login-ip:${clientIp(request)}`, 30)) return fail(429, 'Demasiados intentos. Espera 10 minutos.');
  const body = await readBody(request);
  const usuario = (body.usuario ?? '').trim();
  const clave = body.clave ?? '';
  if (!usuario || !clave) return fail(400, 'Usuario y clave son requeridos');
  if (usuario.length > 120 || clave.length > 200) return fail(400, 'Usuario o clave inválidos');

  // El tope por usuario no depende de la IP, que se puede intentar falsear.
  if (!allow(`login-user:${usuario.toLowerCase()}`, 10))
    return fail(429, 'Demasiados intentos. Espera 10 minutos.');

  const demo = demoCredentials();
  if (demo && usuario === demo.user) {
    if (!sameSecret(clave, demo.password)) return fail(401, 'Credenciales inválidas');
    return signedIn({ cedula: DEMO_CEDULA, userId: 'demo', center: '', nombre: 'Cliente Demostración', telefono: '3000000000', email: 'demo@example.com' });
  }

  const { status, data } = await hekaLogin(usuario, clave);
  if (status >= 500 || status === 429) return fail(502, 'Servicio no disponible. Intenta de nuevo.');
  if (status >= 400) return fail(status, text(data.message) || text(data.error) || 'Credenciales inválidas');

  const response = obj(data.response ?? data);
  const token = loginToken(data);
  if (!token) return fail(502, 'No se pudo iniciar sesión. Intenta de nuevo.');
  const userId = text(response.userId);
  if (!userId) return unconfirmed('login_sin_user_id');

  const record = await hekaFetch(`user/one/${encodeURIComponent(userId)}`, token, 25_000).catch(() => null);
  if (!record || Number(record.statusCode ?? record.code) >= 400) return unconfirmed('user_no_disponible');
  const identity = readIdentity(obj(record.response), usuario, userId);
  if ('reason' in identity) return unconfirmed(identity.reason);

  const { center, ...profile } = identity;
  const nombre = profile.nombre || text(response.name) || usuario;
  return signedIn({ ...profile, nombre, userId, center, email: usuario });
});
