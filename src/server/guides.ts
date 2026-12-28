import { bogotaDay } from '@/domain/dates';
import type { RawShipment } from '@/domain/shipments';
import { fullName, list, num, obj, text, type Json } from './values';

const PAYMENT: Record<string, string> = { '1': 'PAGO CONTRAENTREGA', '2': 'CONVENCIONAL', '3': 'PAGO A DESTINO' };
const DELIVERY: Record<string, string> = { '1': 'Entrega en dirección', '2': 'Reclame en oficina' };

/** Estado vigente: el primer movimiento útil (se ignoran los códigos 13 y 16) o el estado general. */
export function currentStatus(row: Json): string {
  const movement = list(row.movemens ?? row.movements).find((m) => num(m.code) && ![13, 16].includes(num(m.code)));
  return text(movement?.label) || text(row.status);
}

const displayDate = (iso: string) => bogotaDay(new Date(iso)).split('-').reverse().join('/');

export function fromApi(row: Json): RawShipment {
  const seller = obj(row.seller);
  const client = obj(row.client);
  const city = obj(row.city_destination);
  const created = text(row.createdAt);
  return {
    guiaTransportadora: text(row.guide_number),
    estado: currentStatus(row),
    numeroDocumento: text(seller.document),
    nombre: fullName(seller),
    empresa: text(seller.company_name),
    transportadora: text(row.distributor_id),
    tipo: PAYMENT[text(row.type_payment)] ?? text(row.type_payment),
    tipoEntrega: DELIVERY[text(row.type)] ?? text(row.type),
    peso: num(row.weight),
    recaudo: num(row.transport_collection ?? row.collection_value),
    costoEnvio: num(row.total),
    fecha: created ? displayDate(created) : '',
    fechaISO: created,
    nombreDest: fullName(client),
    celularDestino: text(client.phone),
    ciudadDestino: text(city.label),
    departamentoDestino: text(obj(city.state).label),
    direccion: text(client.address),
    contenido: text(row.product),
  };
}

/** Documento de Firestore (formato REST) → guía. */
export function fromFirestore(document: Json): RawShipment {
  const fields = obj(document.fields);
  const details = obj(obj(obj(fields.detalles).mapValue).fields);
  const raw = (source: Json, name: string) => {
    const value = obj(source[name]);
    return text(value.stringValue ?? value.integerValue ?? value.doubleValue);
  };
  const pick = (...names: string[]) => {
    for (const source of [fields, details]) for (const name of names) if (raw(source, name)) return raw(source, name);
    return '';
  };
  const created = text(document.createTime);
  return {
    guiaTransportadora: pick('numeroGuia', 'guia_transportadora'),
    estado: pick('estado', 'estadoActual'),
    numeroDocumento: pick('identificacionR'),
    nombre: pick('nombreR'),
    empresa: pick('nombre_empresa'),
    transportadora: pick('transportadora'),
    tipo: pick('type'),
    tipoEntrega: '',
    peso: num(pick('peso')),
    recaudo: num(pick('recaudo', 'valor_recaudo')),
    costoEnvio: num(pick('costo_envio')),
    fecha: bogotaDay(new Date(created)),
    fechaISO: created,
    nombreDest: pick('nombreD'),
    celularDestino: pick('celularD'),
    ciudadDestino: pick('ciudadD'),
    departamentoDestino: pick('departamentoD'),
    direccion: pick('direccionD'),
    contenido: pick('dice_contener'),
  };
}

/** Quita repetidas y sin número, y ordena de la más reciente a la más antigua. */
export function mergeGuides(...sources: RawShipment[][]): RawShipment[] {
  const byNumber = new Map<string, RawShipment>();
  for (const guide of sources.flat()) {
    if (guide.guiaTransportadora && !byNumber.has(guide.guiaTransportadora)) byNumber.set(guide.guiaTransportadora, guide);
  }
  return [...byNumber.values()].sort((a, b) => Date.parse(b.fechaISO || '0') - Date.parse(a.fechaISO || '0'));
}
