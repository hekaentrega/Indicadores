/** Cuenta de la visita actual, para proteger las páginas desde el servidor. */
import { cookies } from 'next/headers';
import { SESSION_COOKIE, verifySession } from './session';

export const currentAccount = async () => verifySession((await cookies()).get(SESSION_COOKIE)?.value);
