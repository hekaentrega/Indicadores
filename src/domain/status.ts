export const STATUS_ORDER = [
  'Entrega Exitosa',
  'En Proceso',
  'Para Reclamar en Oficina',
  'Indemnización',
  'Devuelto al Remitente',
] as const;

export type Status = (typeof STATUS_ORDER)[number];

/** Estados que se ocultan por completo (no se muestran ni se cuentan). */
const OMITTED = ['Documento Anulado', 'ELIMINADA', 'Enviado', 'GENERADA', 'annulled', 'progress_', 'ANULADA', 'ANULADO'];

/** Variantes crudas de cada categoría. Lo que no aparezca aquí es "En Proceso". */
const VARIANTS: Record<Exclude<Status, 'En Proceso'>, readonly string[]> = {
  'Entrega Exitosa': ['Entrega Exitosa', 'ENTREGADO', 'ENTREGADA', 'ENTREGA DIGITALIZADA'],
  'Devuelto al Remitente': [
    'Devuelto al Remitente',
    'DEVUELTO',
    'DEVUELTA',
    'ENTREGADO A REMITENTE',
    'CERRADO POR INCIDENCIA, VER CAUSA',
  ],
  'Para Reclamar en Oficina': ['Para Reclamar en Oficina', 'Reclame en oficina', 'Reclamar en Oficina'],
  Indemnización: ['Indemnización', 'INDEMNIZADA', 'INDEMNIZADO'],
};

/** Mayúsculas, sin tildes, sin guiones bajos y con espacios simples. */
export function normalizeStatusText(raw: string): string {
  return raw.trim().toUpperCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/_/g, '').replace(/\s+/g, ' ');
}

const omitted = new Set(OMITTED.map(normalizeStatusText));
const byVariant = new Map(
  Object.entries(VARIANTS).flatMap(([status, list]) =>
    list.map((variant) => [normalizeStatusText(variant), status as Status] as const),
  ),
);

/** `null` significa que la guía se omite. */
export function homologateStatus(raw: string): Status | null {
  const text = normalizeStatusText(raw);
  if (!text || omitted.has(text)) return null;
  if (text.includes('ENTREGA DIGITALIZADA')) return 'Entrega Exitosa';
  return byVariant.get(text) ?? 'En Proceso';
}
