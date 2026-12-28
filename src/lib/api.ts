import { z } from 'zod';

const BASE = process.env.NEXT_PUBLIC_API_BASE ?? 'https://hekaintranet.com/INDICADORES';

// El backend mezcla textos y números según la fuente de cada guía.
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

async function request<T>(schema: z.ZodType<T>, file: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${BASE}/${file}`, { ...init, signal: AbortSignal.timeout(120_000) });
  return schema.parse(await response.json());
}

export const api = {
  login: (usuario: string, clave: string) =>
    request(login, 'login_indicadores-cliente.php', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ usuario, clave }),
    }),
  // Los datos personales van en el cuerpo, nunca en la URL (quedaría en los registros del servidor).
  dashboard: (session: Session, fechaInicio: string, fechaFin: string) =>
    request(dashboard, 'dashboard_indicadores-cliente.php', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Session-Token': session.sessionToken },
      body: JSON.stringify({ cedula: session.cedula, fechaInicio, fechaFin }),
    }),
  score: (telefono: string, nombre: string, celular: string) =>
    request(score, 'score_indicadores-cliente.php', {
      method: 'POST',
      body: new URLSearchParams({ telefono, nombre, celular }),
    }),
};
