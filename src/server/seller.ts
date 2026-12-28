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

export async function quotasOf(center: string) {
  if (!center) return { inter: 0, servi: 0 };
  const { from, to } = previousMonth();
  const inRange = (iso: string) => {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return false;
    const day = bogotaDay(date);
    return day >= from && day <= to;
  };
  const { rows } = await hekaSearch('shipments/guide/v2', center, 40, '&specific_fields=distributor_id,createdAt,company_name_id,guide_number');
  const fromHeka = rows
    .filter((r) => text(r.company_name_id) === center && inRange(text(r.createdAt)))
    .map((r) => ({ guiaTransportadora: text(r.guide_number), transportadora: text(r.distributor_id) }));

  let history: RawShipment[] = [];
  try {
    const token = await firestoreToken();
    if (token) history = (await guidesByCenter(token, center)).documents.map(fromFirestore).filter((g) => inRange(g.fechaISO));
  } catch (error) {
    console.error('[cupos] Firestore:', error instanceof Error ? error.message : error);
  }
  return countGuides([...fromHeka, ...history]);
}
