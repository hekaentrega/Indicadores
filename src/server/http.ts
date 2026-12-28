import { ConfigError } from './env';

export const reply = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

export const fail = (status: number, error: string) => reply({ ok: false, error }, status);

/** Convierte cualquier fallo en una respuesta genérica; el detalle queda solo en el registro del servidor. */
export function route(name: string, handler: (request: Request) => Promise<Response>) {
  return async (request: Request) => {
    try {
      return await handler(request);
    } catch (error) {
      console.error(`[${name}]`, error instanceof Error ? error.message : error);
      return fail(500, error instanceof ConfigError ? 'El servidor aún no está configurado' : 'Error interno');
    }
  };
}

/** Lee como máximo `limit` bytes; si el cuerpo es mayor, deja de leer y lo descarta. */
async function readLimited(request: Request, limit: number): Promise<string> {
  if (!request.body || Number(request.headers.get('content-length')) > limit) return '';
  const chunks: Uint8Array[] = [];
  let size = 0;
  for await (const chunk of request.body) {
    size += chunk.byteLength;
    if (size > limit) return '';
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString('utf8');
}

/** Cuerpo JSON como mapa de textos; lo que no sea un texto se descarta. */
export async function readBody(request: Request): Promise<Record<string, string>> {
  const raw = await readLimited(request, 4096);
  try {
    const data: unknown = JSON.parse(raw);
    if (typeof data !== 'object' || data === null) return {};
    return Object.fromEntries(Object.entries(data).filter((e): e is [string, string] => typeof e[1] === 'string'));
  } catch {
    return {};
  }
}

/** Hostinger va detrás de un proxy: la última IP de la cadena es la que él añadió. */
export function clientIp(request: Request): string {
  return request.headers.get('x-forwarded-for')?.split(',').at(-1)?.trim() || 'desconocida';
}
