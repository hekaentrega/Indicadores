import { computeScore, phoneVariants } from '@/domain/score';
import { digits } from '@/domain/validation';
import { localHistory, logScoreQuery } from '@/server/db';
import { optional } from '@/server/env';
import { firestoreToken, guidesByPhone } from '@/server/firestore';
import { currentStatus, fromFirestore } from '@/server/guides';
import { hekaSearch } from '@/server/heka';
import { clientIp, fail, readBody, reply, route } from '@/server/http';
import { allow } from '@/server/rate-limit';
import { readSession } from '@/server/session';
import { fullName, obj, text } from '@/server/values';

interface Found {
  estado: string;
  nombreDest: string;
}

export const POST = route('score', async (request) => {
  const session = await readSession(request).catch(() => null);
  const ip = clientIp(request);
  if (!allow(`score:${ip}`, session ? 300 : 30)) return fail(429, 'Demasiadas consultas. Espera unos minutos.');

  const body = await readBody(request);
  const phone = digits(body.telefono ?? '');
  if (phone.length < 7 || phone.length > 15) return fail(400, 'Teléfono inválido');
  // Quién consulta: la cuenta de la sesión o, sin ella, los datos que está obligado a dar.
  const nombre = session ? session.nombre : (body.nombre ?? '').trim().slice(0, 100);
  const celular = digits(session ? session.telefono : (body.celular ?? ''));
  if (!session && (nombre.length < 3 || celular.length !== 10)) return fail(400, 'Ingresa tu nombre y tu celular');

  const variants = phoneVariants(phone);
  const suffixes = new Set(variants.map((v) => v.slice(-10)));
  let failed = 0;
  const safe = async (name: string, source: () => Promise<Found[]>) => {
    try {
      return await source();
    } catch (error) {
      failed++;
      console.error(`[score] ${name}:`, error instanceof Error ? error.message : error);
      return [];
    }
  };

  const sources = [
    safe('MySQL', () => localHistory(variants)),
    safe('Heka', async () => {
      const { rows } = await hekaSearch('shipments/guide', phone, 6);
      return rows
        .filter((row) => suffixes.has(digits(text(obj(row.client).phone)).slice(-10)))
        .map((row) => ({ estado: currentStatus(row), nombreDest: fullName(obj(row.client)) }));
    }),
  ];
  if (optional('FIRESTORE_SERVICE_ACCOUNT'))
    sources.push(
      safe('Firestore', async () => {
        const token = await firestoreToken();
        return token ? (await guidesByPhone(token, variants)).map(fromFirestore) : [];
      }),
    );
  const records = (await Promise.all(sources)).flat();
  // Sin ninguna fuente disponible no se puede afirmar que el destinatario no tenga historial.
  if (failed === sources.length) return fail(503, 'No se pudo consultar el historial. Intenta más tarde.');

  const names = new Map<string, number>();
  for (const { nombreDest } of records) if (nombreDest) names.set(nombreDest, (names.get(nombreDest) ?? 0) + 1);
  const topName = [...names].sort((a, b) => b[1] - a[1])[0]?.[0];

  await logScoreQuery(nombre, celular, phone, ip).catch((error) => console.error('[score] registro:', error.message));

  return reply({
    ok: true,
    telefono: phone,
    // El nombre de un tercero solo se entrega a quien inició sesión.
    nombreCliente: (session && topName) || 'Cliente',
    periodoLabel: 'Historial disponible',
    ...computeScore(records.map((r) => r.estado)),
  });
});
