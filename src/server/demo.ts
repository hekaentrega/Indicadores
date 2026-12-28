import type { RawShipment } from '@/domain/shipments';
import { optional } from './env';

export const DEMO_CEDULA = 'DEMO-000000000';

/** Usuario de prueba opcional: solo existe si se definen DEMO_USER y DEMO_PASSWORD. */
export const demoCredentials = () => {
  const user = optional('DEMO_USER');
  const password = optional('DEMO_PASSWORD');
  return user && password ? { user, password } : null;
};

/** Guías ficticias y repetibles para el usuario de prueba. No consultan ninguna fuente real. */
export function demoGuides(inicio: string, fin: string): RawShipment[] {
  const start = Date.parse(`${inicio}T15:00:00Z`);
  const days = Math.round((Date.parse(`${fin}T15:00:00Z`) - start) / 86_400_000) + 1;
  const pick = <T,>(values: T[], i: number) => values[i % values.length]!;
  return Array.from({ length: Math.max(8, Math.min(160, Math.round(days * 1.6))) }, (_, i) => {
    const iso = new Date(start + (i % days) * 86_400_000).toISOString();
    return {
      guiaTransportadora: `DEMO${String(i).padStart(6, '0')}`,
      estado: pick(['Entrega Exitosa', 'Entrega Exitosa', 'Entrega Exitosa', 'Entrega Exitosa', 'Devuelto al Remitente', 'En Proceso', 'Para Reclamar en Oficina'], i),
      numeroDocumento: DEMO_CEDULA,
      nombre: 'Cliente Demostración',
      empresa: 'Empresa Demo S.A.S.',
      transportadora: pick(['SERVIENTREGA', 'ENVIA', 'TCC', 'COORDINADORA', 'INTERRAPIDISIMO'], i * 3),
      tipo: pick(['PAGO CONTRAENTREGA', 'CONVENCIONAL', 'PAGO A DESTINO'], i),
      tipoEntrega: pick(['Entrega en dirección', 'Reclame en oficina'], i),
      peso: 1 + (i % 5),
      recaudo: 30_000 + (i % 23) * 10_000,
      costoEnvio: 10_000 + (i % 61) * 100,
      fecha: iso.slice(0, 10).split('-').reverse().join('/'),
      fechaISO: iso,
      nombreDest: `Destinatario ${(i % 12) + 1}`,
      celularDestino: '3000000000',
      ciudadDestino: pick(['Bogotá D.C.', 'Medellín', 'Cali', 'Barranquilla', 'Pereira', 'Ibagué'], i * 5),
      departamentoDestino: 'Demo',
      direccion: 'Calle 10 # 20-30',
      contenido: 'Producto de prueba',
    };
  });
}
