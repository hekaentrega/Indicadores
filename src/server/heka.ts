import { optional, required } from './env';
import { tokenCache } from './heka-token';
import { list, obj, text, type Json } from './values';

const BASE = 'https://api.hekaentrega.co/api/v1';

class HekaError extends Error {
  constructor(readonly status: number) {
    super(`Heka respondió ${status}`);
  }
}

export async function hekaFetch(path: string, token: string, timeout = 30_000): Promise<Json> {
  const response = await fetch(`${BASE}/${path}`, {
    headers: { Accept: 'application/json', Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(timeout),
  });
  if (!response.ok) throw new HekaError(response.status);
  return obj(await response.json());
}

export async function hekaLogin(email: string, password: string): Promise<{ status: number; data: Json }> {
  const response = await fetch(`${BASE}/user/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'Api-Key': required('HEKA_API_KEY') },
    body: JSON.stringify({ email, password, channel: 'hekaentrega' }),
    signal: AbortSignal.timeout(25_000),
  });
  return { status: response.status, data: obj(await response.json().catch(() => null)) };
}

export function loginToken(data: Json): string {
  const response = obj(data.response ?? data);
  return text(response.token) || text(data.token) || text(data.access_token) || text(obj(data.data).token);
}

const serviceToken = tokenCache(async () => {
  const { status, data } = await hekaLogin(required('HEKA_USER'), required('HEKA_PASSWORD'));
  const token = loginToken(data);
  if (status >= 400 || !token) throw new Error(`No se pudo renovar el token de Heka (${status})`);
  return token;
});

/** Consulta con el token de servicio y lo renueva una vez si Heka lo rechaza. */
async function serviceFetch(path: string): Promise<Json> {
  // HEKA_TOKEN fijo solo sirve de respaldo mientras no haya usuario y clave.
  if (!optional('HEKA_USER')) return hekaFetch(path, required('HEKA_TOKEN'), 40_000);
  const token = await serviceToken.get();
  try {
    return await hekaFetch(path, token, 40_000);
  } catch (error) {
    if (!(error instanceof HekaError) || (error.status !== 401 && error.status !== 403)) throw error;
    const renewed = await serviceToken.get(token);
    if (renewed === token) throw error;
    return hekaFetch(path, renewed, 40_000);
  }
}

/** Recorre las páginas de una búsqueda con el token de servicio. `complete` es falso si se alcanzó el tope. */
export async function hekaSearch(
  path: 'user' | 'shipments/guide' | 'shipments/guide/v2' | 'warehouse',
  query: string,
  maxPages: number,
  extra = '',
  /** Deja de paginar cuando la página ya no interesa. */
  enough: (found: Json[]) => boolean = () => false,
  /** Hora límite (ms): al pasarla se devuelve lo leído como incompleto. */
  deadline = Infinity,
) {
  // Las bodegas se filtran por centro de costo; el resto, por texto.
  const filter = path === 'warehouse' ? 'company_name_id' : 'text';
  const rows: Json[] = [];
  for (let page = 1; page <= maxPages && Date.now() < deadline; page++) {
    const data = obj((await serviceFetch(`${path}?page=${page}&${filter}=${encodeURIComponent(query)}${extra}`)).response);
    const found = list(data.rows);
    rows.push(...found);
    const pager = obj(data.pager);
    const more = found.length > 0 && (Number(pager.pages) > page || Boolean(pager.nextPage));
    if (!more || enough(found)) return { rows, complete: true };
  }
  return { rows, complete: false };
}
