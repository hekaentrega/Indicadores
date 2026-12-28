import { SignJWT, importPKCS8 } from 'jose';
import { optional } from './env';
import { list, obj, text, type Json } from './values';

const PROJECT = 'hekaapp-23c89';
const URL_QUERY = `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents:runQuery`;

/** Token de Google, o `null` si Firestore no está configurado. Acepta el JSON tal cual o en base64. */
export async function firestoreToken(): Promise<string | null> {
  const raw = optional('FIRESTORE_SERVICE_ACCOUNT');
  if (!raw) return null;
  const account = obj(JSON.parse(raw.trimStart().startsWith('{') ? raw : Buffer.from(raw, 'base64').toString('utf8')));
  const key = await importPKCS8(text(account.private_key).replace(/\\n/g, '\n'), 'RS256');
  const assertion = await new SignJWT({ scope: 'https://www.googleapis.com/auth/datastore' })
    .setProtectedHeader({ alg: 'RS256', typ: 'JWT' })
    .setIssuer(text(account.client_email))
    .setAudience('https://oauth2.googleapis.com/token')
    .setIssuedAt()
    .setExpirationTime('1h')
    .sign(key);
  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion }),
    signal: AbortSignal.timeout(20_000),
  });
  const token = text(obj(await response.json()).access_token);
  if (!token) throw new Error(`Google rechazó el token (${response.status})`);
  return token;
}

async function runQuery(token: string, structuredQuery: Json): Promise<Json[]> {
  const response = await fetch(URL_QUERY, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ structuredQuery: { from: [{ collectionId: 'guias', allDescendants: true }], ...structuredQuery } }),
    signal: AbortSignal.timeout(40_000),
  });
  if (!response.ok) {
    // El motivo (por ejemplo, un índice que falta) viene en el cuerpo de la respuesta.
    const body: unknown = await response.json().catch(() => null);
    const reason = text(obj(obj(Array.isArray(body) ? body[0] : body).error).message);
    throw new Error(`Firestore respondió ${response.status} ${reason}`.trim());
  }
  return list(await response.json())
    .map((item) => obj(item.document))
    .filter((document) => document.name);
}

const equals = (fieldPath: string, value: string) => ({
  fieldFilter: { field: { fieldPath }, op: 'EQUAL', value: { stringValue: value } },
});

/** Guías de un centro de costo, paginadas. `complete` es falso si se alcanzó el tope. */
export async function guidesByCenter(
  token: string,
  center: string,
  pageSize = 300,
  maxPages = 8,
  /** `fields` trae solo esos campos; `deadline` (ms) corta la lectura y la marca incompleta. */
  { fields, deadline = Infinity }: { fields?: string[]; deadline?: number } = {},
) {
  const documents: Json[] = [];
  for (let page = 0; page < maxPages && Date.now() < deadline; page++) {
    const last = text(documents.at(-1)?.name);
    const batch = await runQuery(token, {
      ...(fields && { select: { fields: fields.map((fieldPath) => ({ fieldPath })) } }),
      where: equals('centro_de_costo', center),
      orderBy: [{ field: { fieldPath: '__name__' }, direction: 'ASCENDING' }],
      limit: pageSize,
      ...(last && { startAt: { values: [{ referenceValue: last }], before: false } }),
    });
    documents.push(...batch);
    if (batch.length < pageSize) return { documents, complete: true };
  }
  return { documents, complete: false };
}

export async function guidesByPhone(token: string, variants: string[]): Promise<Json[]> {
  const fields = ['celularD', 'celular_destino', 'telefonoD', 'phone'];
  const batches = await Promise.all(
    variants.flatMap((value) => fields.map((field) => runQuery(token, { where: equals(field, value), limit: 250 }))),
  );
  return [...new Map(batches.flat().map((d) => [text(d.name), d])).values()];
}
