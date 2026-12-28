import { SignJWT, jwtVerify } from 'jose';
import { required } from './env';
import { text } from './values';

/** Datos de la cuenta que entró, comprobados al iniciar sesión. */
export interface Account {
  cedula: string;
  userId: string;
  center: string;
  nombre: string;
  telefono: string;
  email: string;
}

function key() {
  const secret = required('SESSION_SECRET');
  if (secret.length < 32) throw new Error('SESSION_SECRET debe tener al menos 32 caracteres');
  return new TextEncoder().encode(secret);
}

const MAX_AGE = 2 * 60 * 60;
/** El prefijo `__Host-` impide que otro subdominio la sobrescriba. */
export const SESSION_COOKIE = '__Host-heka_session';

export const createSession = (account: Account) =>
  new SignJWT({ ...account }).setProtectedHeader({ alg: 'HS256' }).setExpirationTime(`${MAX_AGE}s`).sign(key());

/** La página no puede leer la cookie; `maxAge` 0 la borra. */
export const sessionCookie = (token: string, maxAge = MAX_AGE) =>
  `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;

/** Rechaza peticiones que el navegador declare hechas desde otro sitio, incluidos subdominios vecinos. */
export function sameOrigin(request: Request): boolean {
  const site = request.headers.get('sec-fetch-site');
  return !site || site === 'same-origin';
}

/** Cuenta de un token firmado y vigente, o `null`. */
export async function verifySession(token: string | undefined): Promise<Account | null> {
  if (!token) return null;
  const secret = key();
  try {
    const { payload } = await jwtVerify(token, secret, { algorithms: ['HS256'] });
    if (typeof payload.cedula !== 'string') return null;
    return {
      cedula: payload.cedula,
      userId: text(payload.userId),
      center: text(payload.center),
      nombre: text(payload.nombre),
      telefono: text(payload.telefono),
      email: text(payload.email),
    };
  } catch {
    return null;
  }
}

/** Cuenta de la cookie de una llamada a la API hecha desde el propio sitio. */
export async function readSession(request: Request): Promise<Account | null> {
  if (!sameOrigin(request)) return null;
  const prefix = `${SESSION_COOKIE}=`;
  const found = request.headers
    .get('cookie')
    ?.split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(prefix));
  return verifySession(found?.slice(prefix.length));
}
