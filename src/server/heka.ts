import { required } from './env';
import { list, obj, type Json } from './values';

const BASE = 'https://api.hekaentrega.co/api/v1';

export async function hekaFetch(path: string, token: string, timeout = 30_000): Promise<Json> {
  const response = await fetch(`${BASE}/${path}`, {
    headers: { Accept: 'application/json', Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(timeout),
  });
  if (!response.ok) throw new Error(`Heka respondió ${response.status}`);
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

/** Recorre las páginas de una búsqueda con el token de servicio. `complete` es falso si se alcanzó el tope. */
export async function hekaSearch(path: 'user' | 'shipments/guide', query: string, maxPages: number) {
  const token = required('HEKA_TOKEN');
  const rows: Json[] = [];
  for (let page = 1; page <= maxPages; page++) {
    const data = obj((await hekaFetch(`${path}?page=${page}&text=${encodeURIComponent(query)}`, token, 40_000)).response);
    const found = list(data.rows);
    rows.push(...found);
    const pager = obj(data.pager);
    const more = found.length > 0 && (Number(pager.pages) > page || Boolean(pager.nextPage));
    if (!more) return { rows, complete: true };
  }
  return { rows, complete: false };
}
