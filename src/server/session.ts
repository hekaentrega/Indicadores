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

export const createSession = (account: Account) =>
  new SignJWT({ ...account }).setProtectedHeader({ alg: 'HS256' }).setExpirationTime('2h').sign(key());

/** Cuenta del encabezado X-Session-Token, o `null` si no es válido. */
export async function readSession(request: Request): Promise<Account | null> {
  const token = request.headers.get('x-session-token');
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
