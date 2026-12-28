/** Puerta privada a Apps Script (Sheets, Drive y Gmail). El secreto nunca llega al navegador. */
import { required } from './env';
import { obj, type Json } from './values';

export async function sheets(action: string, data: object = {}): Promise<Json> {
  const url = required('APPS_SCRIPT_URL');
  if (!url.startsWith('https://script.google.com/')) throw new Error('APPS_SCRIPT_URL no es de Apps Script');
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ secret: required('APPS_SCRIPT_SECRET'), action, data }),
    signal: AbortSignal.timeout(90_000),
  });
  if (!response.ok) throw new Error(`Apps Script respondió ${response.status}`);
  return obj(await response.json());
}
