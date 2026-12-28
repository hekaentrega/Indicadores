import { SignJWT, jwtVerify } from 'jose';
import { required } from './env';

function key() {
  const secret = required('SESSION_SECRET');
  if (secret.length < 32) throw new Error('SESSION_SECRET debe tener al menos 32 caracteres');
  return new TextEncoder().encode(secret);
}

export const createSession = (cedula: string) =>
  new SignJWT({ cedula }).setProtectedHeader({ alg: 'HS256' }).setExpirationTime('2h').sign(key());

/** Cédula de la sesión del encabezado X-Session-Token, o `null` si no es válida. */
export async function sessionCedula(request: Request): Promise<string | null> {
  const token = request.headers.get('x-session-token');
  if (!token) return null;
  const secret = key();
  try {
    const { payload } = await jwtVerify(token, secret, { algorithms: ['HS256'] });
    return typeof payload.cedula === 'string' ? payload.cedula : null;
  } catch {
    return null;
  }
}
