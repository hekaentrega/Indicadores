/** Datos del vendedor con sesión: su centro de costo, sus bodegas y sus cupos de suministros. */
import { bogotaDay } from '@/domain/dates';
import type { RawShipment } from '@/domain/shipments';
import { firestoreToken, guidesByCenter } from './firestore';
import { fromFirestore } from './guides';
import { hekaSearch } from './heka';
import { ownCenter } from './ownership';
import type { Account } from './session';
import { obj, list, text, type Json } from './values';

export interface Location {
  city: string;
  address: string;
  phone: string;
  interCode: string;
}

export async function centerOf(account: Account): Promise<string> {
  return account.center || ownCenter((await hekaSearch('user', account.cedula, 5)).rows, account.userId);
}

export function toLocations(warehouses: Json[]): Location[] {
  const byAddress = new Map<string, Location>();
  for (const warehouse of warehouses) {
    // La ciudad llega como texto o como objeto, con o sin departamento.
    const city = obj(warehouse.city);
    const name = text(warehouse.city) || text(city.label) || text(city.name);
    const state = text(obj(city.state).label);
    const address = text(warehouse.address);
    if (!address || !name || byAddress.has(address)) continue;
    byAddress.set(address, {
      city: state ? `${name} / ${state}` : name,
      address,
      phone: text(obj(warehouse.user).phone) || text(warehouse.phone),
      interCode: text(list(warehouse.conveyors).find((c) => c.id === 'interrapidisimo')?.code),
    });
  }
  return [...byAddress.values()];
}

/**
 * Heka ya filtra las bodegas por centro de costo en la consulta, y no siempre lo repite en cada una.
 * Se descartan las que declaran otro centro distinto.
 */
export function belongsElsewhere(warehouse: Json, center: string): boolean {
  const declared = text(warehouse.company_name_id) || text(obj(warehouse.user).company_name_id);
  return declared !== '' && declared !== center;
}

export async function locationsOf(center: string): Promise<Location[]> {
  if (!center) {
    console.warn('[bodegas] la cuenta no tiene centro de costo');
    return [];
  }
  const { rows } = await hekaSearch('warehouse', center, 10);
  const locations = toLocations(rows.filter((row) => !belongsElsewhere(row, center)));
  // Solo nombres de campos, sin datos, para diagnosticar una respuesta inesperada.
  if (!locations.length) console.warn('[bodegas] sin direcciones', rows.length, Object.keys(rows[0] ?? {}).join(','));
  return locations;
}

/** Primer y último día del mes anterior en Bogotá. */
export function previousMonth(now = new Date()): { from: string; to: string } {
  const [year, month] = bogotaDay(now).split('-').map(Number) as [number, number];
  const day = (m: number, d: number) => new Date(Date.UTC(year, m, d, 12)).toISOString().slice(0, 10);
  return { from: day(month - 2, 1), to: day(month - 1, 0) };
}

/** Cuenta guías de Inter y Servientrega sin repetir número entre fuentes. */
export function countGuides(guides: Pick<RawShipment, 'guiaTransportadora' | 'transportadora'>[]) {
  const seen = new Set<string>();
  const total = { inter: 0, servi: 0 };
  for (const { guiaTransportadora: number, transportadora } of guides) {
    if (number && seen.has(number)) continue;
    const carrier = transportadora.toUpperCase();
    const key = carrier.includes('INTER') ? 'inter' : carrier.includes('SERVI') ? 'servi' : null;
    if (!key) continue;
    total[key]++;
    if (number) seen.add(number);
  }
  return total;
}

/** `createdAt` de Heka llega como texto o como número (segundos o milisegundos). */
export function createdDay(value: unknown): string {
  const date = new Date(typeof value === 'number' ? (value < 1e12 ? value * 1000 : value) : text(value) || NaN);
  return Number.isNaN(date.getTime()) ? '' : bogotaDay(date);
}

const V2_FIELDS = '&specific_fields=distributor_id,createdAt,company_name_id,guide_number';

/** Lo único que necesita el conteo; `createTime` llega siempre. */
const GUIDE_FIELDS = ['numeroGuia', 'guia_transportadora', 'transportadora'].flatMap((f) => [f, `detalles.${f}`]);
/** Menor que la espera del navegador, contando la última página en curso. */
const BUDGET_MS = 70_000;

async function hekaGuides(center: string, from: string, deadline: number) {
  // Las guías llegan de la más nueva a la más antigua: al pasar el mes buscado no hace falta seguir.
  const older = (found: Json[]) => found.every((r) => (createdDay(r.createdAt) || from) < from);
  const search = (query: string) => hekaSearch('shipments/guide/v2', query, 200, V2_FIELDS, older, deadline);
  const direct = await search(center);
  if (direct.rows.length || !center.includes('-')) return direct;
  // Con sufijos como "SellerX-0" la búsqueda no responde: se usa el nombre base y se exige el centro exacto.
  const base = await search(center.replace(/-[^-]*$/, ''));
  return base;
}

async function computeQuotas(center: string, from: string, to: string) {
  const inRange = (day: string) => day >= from && day <= to;
  const deadline = Date.now() + BUDGET_MS;

  const heka = await hekaGuides(center, from, deadline);
  const inMonth = heka.rows.filter((r) => inRange(createdDay(r.createdAt)));
  // Solo cuentan las guías que declaran este centro; si alguna no declara ninguno, la cifra queda incompleta.
  const unknownCenter = inMonth.filter((r) => !text(r.company_name_id)).length;
  const fromHeka = inMonth
    .filter((r) => text(r.company_name_id) === center)
    .map((r) => ({ guiaTransportadora: text(r.guide_number), transportadora: text(r.distributor_id) }));

  let history: RawShipment[] = [];
  let documents = 0;
  let partial = !heka.complete || unknownCenter > 0;
  try {
    const token = await firestoreToken();
    if (!token) partial = true;
    else {
      // Los documentos no vienen ordenados por fecha: hay que leerlos todos.
      const found = await guidesByCenter(token, center, 500, 100, { fields: GUIDE_FIELDS, deadline });
      documents = found.documents.length;
      partial ||= !found.complete;
      history = found.documents.map(fromFirestore).filter((g) => inRange(createdDay(g.fechaISO)));
    }
  } catch (error) {
    partial = true;
    console.error('[cupos] Firestore:', error instanceof Error ? error.message : error);
  }
  const total = countGuides([...fromHeka, ...history]);
  // Solo cantidades, para poder comprobar el cálculo.
  const hekaSinFecha = heka.rows.filter((r) => !createdDay(r.createdAt)).length;
  console.log('[cupos]', JSON.stringify({ from, to, heka: heka.rows.length, hekaSinFecha, hekaSinCentro: unknownCenter, hekaMes: fromHeka.length, firestore: documents, firestoreMes: history.length, ...total, partial }));
  return { ...total, partial };
}

type Quotas = Awaited<ReturnType<typeof computeQuotas>>;
const cache = new Map<string, { until: number; value: Promise<Quotas> }>();
export const clearQuotaCache = () => cache.clear();

/**
 * Guías de Inter y Servientrega del mes anterior. `partial` avisa que la cifra puede estar incompleta.
 * El resultado se guarda unos minutos y las consultas simultáneas comparten el mismo cálculo.
 */
export async function quotasOf(center: string, now = new Date()): Promise<Quotas> {
  if (!center) {
    console.warn('[cupos] la cuenta no tiene centro de costo');
    return { inter: 0, servi: 0, partial: false };
  }
  const { from, to } = previousMonth(now);
  const key = `${center}|${from}`;
  const saved = cache.get(key);
  if (saved && saved.until > Date.now()) return saved.value;
  const entry = { until: Infinity, value: computeQuotas(center, from, to) };
  cache.set(key, entry);
  entry.value.then(
    (result) => (entry.until = Date.now() + (result.partial ? 60_000 : 10 * 60_000)),
    () => cache.delete(key),
  );
  return entry.value;
}
