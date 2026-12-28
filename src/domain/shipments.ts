import { shipmentDay } from './dates';
import { STATUS_ORDER, homologateStatus, type Status } from './status';

export interface RawShipment {
  guiaTransportadora: string;
  estado: string;
  numeroDocumento: string;
  nombre: string;
  empresa: string;
  transportadora: string;
  tipo: string;
  tipoEntrega: string;
  peso: number;
  recaudo: number;
  costoEnvio: number;
  fecha: string;
  fechaISO: string;
  nombreDest: string;
  celularDestino: string;
  ciudadDestino: string;
  departamentoDestino: string;
  direccion: string;
  contenido: string;
}

export interface Shipment extends Omit<RawShipment, 'estado'> {
  estado: Status;
  estadoOriginal: string;
  day: string;
}

export function toShipments(raw: readonly RawShipment[]): Shipment[] {
  return raw.flatMap((item) => {
    const estado = homologateStatus(item.estado);
    if (estado === null) return [];
    return [
      {
        ...item,
        estado,
        estadoOriginal: item.estado,
        transportadora: item.transportadora.trim().toUpperCase(),
        day: shipmentDay(item.fechaISO, item.fecha),
      },
    ];
  });
}

export const EMPTY_FILTERS = {
  inicio: '',
  fin: '',
  transportadora: '',
  estado: '',
  estadoOriginal: '',
  tipo: '',
  guia: '',
};
export type Filters = typeof EMPTY_FILTERS;

export function applyFilters(list: readonly Shipment[], f: Filters): Shipment[] {
  const guia = f.guia.trim().toLowerCase();
  return list.filter(
    (g) =>
      (!f.inicio || !g.day || g.day >= f.inicio) &&
      (!f.fin || !g.day || g.day <= f.fin) &&
      (!f.transportadora || g.transportadora === f.transportadora) &&
      (!f.estado || g.estado === f.estado) &&
      (f.estado !== 'En Proceso' || !f.estadoOriginal || g.estadoOriginal === f.estadoOriginal) &&
      (!f.tipo || g.tipo === f.tipo) &&
      (!guia || g.guiaTransportadora.toLowerCase().includes(guia)),
  );
}

const unique = (values: string[]) => [...new Set(values.filter(Boolean))].sort();

export function filterOptions(list: readonly Shipment[]) {
  const present = new Set(list.map((g) => g.estado));
  return {
    transportadoras: unique(list.map((g) => g.transportadora)),
    estados: STATUS_ORDER.filter((s) => present.has(s)),
    tipos: unique(list.map((g) => g.tipo)),
    enProceso: unique(list.filter((g) => g.estado === 'En Proceso').map((g) => g.estadoOriginal)),
  };
}

export const percent = (part: number, total: number) => (total ? (part / total) * 100 : 0);

export function summarize(list: readonly Shipment[]) {
  const count = (status: Status) => list.filter((g) => g.estado === status).length;
  return {
    total: list.length,
    exitosas: count('Entrega Exitosa'),
    enProceso: count('En Proceso'),
    oficina: count('Para Reclamar en Oficina'),
    devueltas: count('Devuelto al Remitente'),
    recaudo: list.reduce((sum, g) => sum + g.recaudo, 0),
    fletes: list.reduce((sum, g) => sum + g.costoEnvio, 0),
  };
}

export interface CityStats {
  ciudad: string;
  total: number;
  exitosas: number;
  devueltas: number;
}

/** Top 10 de ciudades por cantidad; desempata la tasa. */
export function rankCities(list: readonly Shipment[], key: 'exitosas' | 'devueltas'): CityStats[] {
  const cities = new Map<string, CityStats>();
  for (const g of list) {
    const ciudad = g.ciudadDestino.trim() || 'Sin ciudad';
    const stats = cities.get(ciudad) ?? { ciudad, total: 0, exitosas: 0, devueltas: 0 };
    stats.total++;
    if (g.estado === 'Entrega Exitosa') stats.exitosas++;
    if (g.estado === 'Devuelto al Remitente') stats.devueltas++;
    cities.set(ciudad, stats);
  }
  return [...cities.values()]
    .filter((c) => c[key] > 0)
    .sort((a, b) => b[key] - a[key] || percent(b[key], b.total) - percent(a[key], a.total))
    .slice(0, 10);
}

/** Cuenta por etiqueta, de mayor a menor. */
export function countBy(list: readonly Shipment[], label: (g: Shipment) => string): [string, number][] {
  const counts = new Map<string, number>();
  for (const g of list) counts.set(label(g), (counts.get(label(g)) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1]);
}

export function byDay(list: readonly Shipment[]) {
  const days = new Map<string, { guias: number; recaudo: number; costo: number }>();
  for (const g of list) {
    if (!g.day) continue;
    const day = days.get(g.day) ?? { guias: 0, recaudo: 0, costo: 0 };
    day.guias++;
    day.recaudo += g.recaudo;
    day.costo += g.costoEnvio;
    days.set(g.day, day);
  }
  return [...days].sort(([a], [b]) => a.localeCompare(b)).map(([date, totals]) => ({ date, ...totals }));
}

export const money = (n: number) => `$${n.toLocaleString('es-CO')}`;

export function shortMoney(n: number): string {
  if (n >= 1e6) return `${(n / 1e6).toFixed(1)}M`;
  if (n >= 1e3) return `${(n / 1e3).toFixed(0)}K`;
  return n.toLocaleString('es-CO');
}

export const statusLabel = (g: Shipment) =>
  g.estado === 'En Proceso' && g.estadoOriginal ? `${g.estado} · ${g.estadoOriginal}` : g.estado;

export function exportRows(list: readonly Shipment[]): (string | number)[][] {
  const columns: [string, (g: Shipment) => string | number][] = [
    ['Guía', (g) => g.guiaTransportadora],
    ['Fecha', (g) => g.fecha],
    ['Estado homologado', (g) => g.estado],
    ['Estado original', (g) => g.estadoOriginal],
    ['Transportadora', (g) => g.transportadora],
    ['Ciudad Destino', (g) => g.ciudadDestino],
    ['Departamento', (g) => g.departamentoDestino],
    ['Destinatario', (g) => g.nombreDest],
    ['Celular', (g) => g.celularDestino],
    ['Recaudo', (g) => g.recaudo],
    ['Costo Envío', (g) => g.costoEnvio],
    ['Tipo Pago', (g) => g.tipo],
    ['Tipo Entrega', (g) => g.tipoEntrega],
    ['Peso', (g) => g.peso],
    ['Contenido', (g) => g.contenido],
    ['Remitente', (g) => g.nombre],
    ['Documento', (g) => g.numeroDocumento],
    ['Empresa', (g) => g.empresa],
  ];
  return [columns.map(([header]) => header), ...list.map((g) => columns.map(([, value]) => value(g)))];
}
