import { BOGOTA, DISPATCHES, LOCALITIES, PICKUP_CARRIERS, SUPPLIES, type SupplyCarrier } from '@/domain/requests';
import { DEMO_CEDULA } from '@/server/demo';
import { fail, readBody, reply, route } from '@/server/http';
import { allow } from '@/server/rate-limit';
import { centerOf, locationsOf, quotasOf } from '@/server/seller';
import { readSession, type Account } from '@/server/session';
import { sheets } from '@/server/sheets';

type Body = Record<string, string>;
const DEMO_LOCATION = { city: BOGOTA, address: 'Calle 10 # 20-30', phone: '3000000000', interCode: '' };

const demo = (account: Account) => account.cedula === DEMO_CEDULA;

/** Ciudad, dirección y teléfono salen de las bodegas del vendedor, nunca del navegador. */
async function destination(account: Account, body: Body) {
  const center = demo(account) ? 'DEMO' : await centerOf(account);
  const locations = demo(account) ? [DEMO_LOCATION] : await locationsOf(center);
  const location = locations.find((l) => l.address === body.direccion && l.city === body.ciudad);
  if (!location) return null;
  return {
    email: account.email,
    cedula: account.cedula,
    seller: center,
    nombre: account.nombre,
    ciudad: location.city,
    direccion: location.address,
    celular: location.phone || account.telefono,
    interCode: location.interCode,
  };
}

/** Historial desde la hoja. Al registro van solo cantidades; el navegador no recibe el conteo. */
async function history(kind: 'pickups' | 'supplies', account: Account) {
  if (demo(account)) return reply({ ok: true, rows: [] });
  const { cedula, email } = account;
  const center = await centerOf(account);
  const { conteo, ...result } = await sheets(`${kind}.list`, { cedula, email, center });
  const rows = Array.isArray(result.rows) ? result.rows.length : null;
  console.log('[estado]', kind, JSON.stringify({ ok: result.ok, error: result.error, filas: rows, conCentro: !!center, conCorreo: email.includes('@'), conteo }));
  return reply(result);
}

const actions: Record<string, (account: Account, body: Body) => Promise<Response>> = {
  async profile(account) {
    const locations = demo(account) ? [DEMO_LOCATION] : await locationsOf(await centerOf(account));
    return reply({ ok: true, locations: locations.map(({ city, address, phone }) => ({ city, address, phone })) });
  },

  async quotas(account) {
    return reply({ ok: true, ...(demo(account) ? { inter: 10, servi: 10 } : await quotasOf(await centerOf(account))) });
  },

  async notices(account) {
    return reply(demo(account) ? { ok: true, imagenes: [] } : await sheets('notices'));
  },

  pickups: (account) => history('pickups', account),
  supplies: (account) => history('supplies', account),

  async pickup(account, body) {
    const barrio = (body.barrio ?? '').trim().slice(0, 80);
    const aliado = PICKUP_CARRIERS.find((c) => c === body.aliado);
    const cantidad = DISPATCHES.find((d) => d === body.cantidad);
    if (!aliado || !cantidad || !barrio) return fail(400, 'Completa aliado, cantidad y barrio');
    if (!allow(`pickup:${account.cedula}`, 6)) return fail(429, 'Demasiadas solicitudes. Espera 10 minutos.');
    const where = await destination(account, body);
    if (!where) return fail(400, 'Selecciona una de tus direcciones registradas');
    const localidad = where.ciudad === BOGOTA ? (LOCALITIES.find((l) => l === body.localidad) ?? '') : '';
    if (demo(account)) return reply({ ok: true, radicado: 'DEMO-1' });
    return reply(await sheets('pickups.create', { ...where, aliado, cantidad, barrio, localidad }));
  },

  async supply(account, body) {
    if (!Object.hasOwn(SUPPLIES, body.aliado ?? '')) return fail(400, 'Selecciona un aliado');
    const aliado = body.aliado as SupplyCarrier;
    const tipoInsumo = SUPPLIES[aliado].find((s) => s === body.tipoInsumo);
    if (!tipoInsumo) return fail(400, 'Selecciona un tipo de insumo');
    if (!allow(`supply:${account.cedula}`, 6)) return fail(429, 'Demasiadas solicitudes. Espera 10 minutos.');
    const where = await destination(account, body);
    if (!where) return fail(400, 'Selecciona una de tus direcciones registradas');
    // El cupo se calcula aquí: el que muestra la pantalla es solo informativo.
    const quotas = demo(account) ? { inter: 10, servi: 10 } : await quotasOf(where.seller);
    const cantidad = aliado === 'SERVIENTREGA' ? quotas.servi : quotas.inter;
    if (!cantidad && 'partial' in quotas && quotas.partial)
      return fail(503, 'No pudimos calcular tu cupo completo. Intenta de nuevo en unos minutos.');
    if (!cantidad) return fail(409, `No tienes suministros aprobados con ${aliado} este mes`);
    if (demo(account)) return reply({ ok: true, radicado: 'DEMO-2' });
    return reply(await sheets('supplies.create', { ...where, aliado, tipoInsumo, cantidad }));
  },
};

export const POST = route('portal', async (request) => {
  const account = await readSession(request);
  if (!account) return fail(401, 'Sesión inválida o expirada');
  const name = new URL(request.url).pathname.split('/').at(-1) ?? '';
  if (!Object.hasOwn(actions, name)) return fail(404, 'No encontrado');
  if (!allow(`portal:${account.cedula}`, 120)) return fail(429, 'Demasiadas peticiones. Espera unos minutos.');
  return actions[name]!(account, await readBody(request));
});
