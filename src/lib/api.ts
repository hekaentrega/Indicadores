import { z } from 'zod';

// Las fuentes mezclan textos y números en los mismos campos.
const text = z.union([z.string(), z.number()]).transform(String).catch('');
const num = z.coerce.number().catch(0);

const shipment = z.object({
  guiaTransportadora: text,
  estado: text,
  numeroDocumento: text,
  nombre: text,
  empresa: text,
  transportadora: text,
  tipo: text,
  tipoEntrega: text,
  peso: num,
  recaudo: num,
  costoEnvio: num,
  fecha: text,
  fechaISO: text,
  nombreDest: text,
  celularDestino: text,
  ciudadDestino: text,
  departamentoDestino: text,
  direccion: text,
  contenido: text,
});

const failure = z.object({ ok: z.literal(false), error: text });

const login = z.discriminatedUnion('ok', [
  failure,
  z.object({ ok: z.literal(true), cedula: text, nombre: text, telefono: text, sessionToken: text }),
]);

const dashboard = z.discriminatedUnion('ok', [
  failure,
  z.object({ ok: z.literal(true), centro: text, guias: z.array(shipment), errores: z.array(z.string()).catch([]) }),
]);

const score = z.discriminatedUnion('ok', [
  failure,
  z.object({
    ok: z.literal(true),
    telefono: text,
    nombreCliente: text,
    periodoLabel: text,
    totalEnvios: num,
    exitosas: num,
    devueltas: num,
    enProceso: num,
    oficina: num,
    tasaExito: num,
    tasaDev: num,
    score: num,
    nivel: text,
    color: z.string().regex(/^#[0-9a-f]{6}$/i).catch('#94a3b8'),
    decision: text,
    recomendacion: text,
  }),
]);

export type Session = Omit<Extract<z.infer<typeof login>, { ok: true }>, 'ok'>;
export type ScoreResult = Extract<z.infer<typeof score>, { ok: true }>;

const json = { 'Content-Type': 'application/json' };

// Los datos personales van en el cuerpo, nunca en la URL (quedaría en los registros del servidor).
async function post<T>(schema: z.ZodType<T>, path: string, body: object, token?: string): Promise<T> {
  const response = await fetch(`/api/${path}`, {
    method: 'POST',
    headers: token ? { ...json, 'X-Session-Token': token } : json,
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(120_000),
  });
  return schema.parse(await response.json());
}

const location = z.object({ city: text, address: text, phone: text });
const requestRow = z.object({
  fecha: text,
  radicado: text,
  aliado: text,
  ciudad: text,
  estado: text,
  direccion: text.optional(),
  tipoInsumo: text.optional(),
  cantidad: text.optional(),
  guia: text.optional(),
});
const ok = <T extends z.ZodRawShape>(shape: T) =>
  z.discriminatedUnion('ok', [failure, z.object({ ok: z.literal(true), ...shape })]);
const profile = ok({ locations: z.array(location) });
const quotas = ok({ inter: num, servi: num, partial: z.boolean().catch(false) });
const notices = ok({ imagenes: z.array(z.string()) });
const rows = ok({ rows: z.array(requestRow) });
const created = ok({ radicado: text, aviso: z.string().optional() });

export type Location = z.infer<typeof location>;
export type RequestRow = z.infer<typeof requestRow>;

export const portal = {
  profile: (s: Session) => post(profile, 'portal/profile', {}, s.sessionToken),
  quotas: (s: Session) => post(quotas, 'portal/quotas', {}, s.sessionToken),
  notices: (s: Session) => post(notices, 'portal/notices', {}, s.sessionToken),
  list: (s: Session, kind: 'pickups' | 'supplies') => post(rows, `portal/${kind}`, {}, s.sessionToken),
  create: (s: Session, kind: 'pickup' | 'supply', data: Record<string, string>) =>
    post(created, `portal/${kind}`, data, s.sessionToken),
};

export const api = {
  login: (usuario: string, clave: string) => post(login, 'login', { usuario, clave }),
  dashboard: (session: Session, fechaInicio: string, fechaFin: string) =>
    post(dashboard, 'dashboard', { fechaInicio, fechaFin }, session.sessionToken),
  score: (telefono: string, nombre: string, celular: string, token?: string) =>
    post(score, 'score', { telefono, nombre, celular }, token),
};
