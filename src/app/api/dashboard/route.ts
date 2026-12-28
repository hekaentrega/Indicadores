import { bogotaDay } from '@/domain/dates';
import type { RawShipment } from '@/domain/shipments';
import { DEMO_CEDULA, demoGuides } from '@/server/demo';
import { firestoreToken, guidesByCenter } from '@/server/firestore';
import { fromApi, fromFirestore, mergeGuides } from '@/server/guides';
import { hekaSearch } from '@/server/heka';
import { clientIp, fail, readBody, reply, route } from '@/server/http';
import { allow } from '@/server/rate-limit';
import { sessionCedula } from '@/server/session';
import { obj, text } from '@/server/values';

const realDate = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value) && new Date(`${value}T00:00:00Z`).toISOString().startsWith(value);

export const POST = route('dashboard', async (request) => {
  // La cédula sale siempre de la sesión firmada, nunca de lo que envíe el navegador.
  const cedula = await sessionCedula(request);
  if (!cedula) return fail(401, 'Sesión inválida o expirada');
  const { fechaInicio = '', fechaFin = '' } = await readBody(request);
  let valid = false;
  try {
    valid = realDate(fechaInicio) && realDate(fechaFin) && fechaInicio <= fechaFin;
  } catch {}
  if (!valid) return fail(400, 'Fechas inválidas');
  if (!allow(`dashboard:${clientIp(request)}`, 300)) return fail(429, 'Demasiadas peticiones. Espera unos minutos.');

  if (cedula === DEMO_CEDULA)
    return reply({ ok: true, centro: 'CENTRO DEMO', guias: demoGuides(fechaInicio, fechaFin), errores: [] });

  const inRange = (g: RawShipment) => {
    const day = bogotaDay(new Date(g.fechaISO));
    return day >= fechaInicio && day <= fechaFin;
  };
  const errores: string[] = [];
  const truncated = 'Hay más guías de las que se pueden consultar de una vez';

  const users = await hekaSearch('user', cedula, 5);
  const owner = users.rows.find((u) => text(u.document ?? u.identification) === cedula && text(u.company_name_id));
  const center = text(owner?.company_name_id);

  const shipments = await hekaSearch('shipments/guide', cedula, 10);
  if (!shipments.complete) errores.push(truncated);
  // La búsqueda de Heka es por texto libre: se descartan guías cuyo remitente sea otra persona.
  const own = shipments.rows.filter((row) => ['', cedula].includes(text(obj(row.seller).document))).map(fromApi);

  let history: RawShipment[] = [];
  if (center) {
    try {
      const token = await firestoreToken();
      if (!token) errores.push('Firestore no está configurado');
      else {
        const found = await guidesByCenter(token, center);
        if (!found.complete) errores.push(truncated);
        history = found.documents.map(fromFirestore);
      }
    } catch (error) {
      console.error('[dashboard] Firestore:', error instanceof Error ? error.message : error);
      errores.push('No se pudo consultar el historial adicional');
    }
  }

  return reply({
    ok: true,
    centro: center || 'Búsqueda Directa',
    guias: mergeGuides(own.filter(inRange), history.filter(inRange)),
    errores,
  });
});
