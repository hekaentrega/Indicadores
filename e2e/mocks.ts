import type { Page } from '@playwright/test';

const estados = ['ENTREGADO', 'ENTREGADO', 'ENTREGADO', 'DEVUELTO', 'En tránsito', 'Para Reclamar en Oficina'];
const ciudades = ['Bogotá', 'Medellín', 'Cali', 'Pereira'];
const carriers = ['SERVIENTREGA', 'ENVIA', 'TCC', 'INTERRAPIDISIMO'];

export const guias = Array.from({ length: 48 }, (_, i) => {
  const day = String((i % 20) + 1).padStart(2, '0');
  return {
    guiaTransportadora: `24000${1000 + i}`, estado: estados[i % estados.length], fecha: `${day}/12/2026`,
    fechaISO: `2026-12-${day}T15:00:00Z`, transportadora: carriers[i % carriers.length], ciudadDestino: ciudades[i % ciudades.length],
    departamentoDestino: 'Demo', recaudo: 40000 + i * 1000, costoEnvio: 9000 + i * 100, tipo: 'PAGO CONTRAENTREGA', peso: 1,
    // Texto hostil: debe verse como texto y nunca ejecutarse.
    nombreDest: '<img src=x onerror="window.pwned=1">', celularDestino: '3000000000', direccion: 'Calle 1', contenido: 'Ropa',
  };
});

export async function mockApi(page: Page) {
  // Imágenes y video de terceros: las pruebas no dependen de ellos.
  const pixel = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');
  await page.route(/i\.imgur\.com|i\.postimg\.cc|raw\.githubusercontent\.com/, (route) => route.fulfill({ body: pixel, contentType: 'image/png' }));
  await page.route('**/api/**', (route) => {
    const url = route.request().url();
    const portal: Record<string, object> = {
      profile: { ok: true, locations: [{ city: 'CALI / VALLE', address: 'Calle 1', phone: '3000000000' }] },
      notices: { ok: true, imagenes: [] },
      quotas: { ok: true, inter: 5, servi: 7 },
      pickup: { ok: true, radicado: '123456' },
      pickups: { ok: true, rows: [{ fecha: '2026-12-20T15:00:00Z', radicado: '123456', aliado: 'TCC', ciudad: 'CALI / VALLE', direccion: '<img src=x onerror="window.pwned=1">', estado: 'Asignada' }] },
    };
    const action = url.split('/api/portal/')[1];
    if (action) return route.fulfill({ json: portal[action] });
    // Entrar y salir van al servidor real con el usuario de prueba: la cookie es la que protege las páginas.
    if (/\/api\/log(in|out)$/.test(url)) return route.continue();
    const json = url.includes('/api/dashboard')
        ? { ok: true, centro: 'CENTRO DEMO', guias, errores: [] }
        : {
            ok: true, telefono: '3009998877', nombreCliente: '<b>x</b>', periodoLabel: 'Historial disponible', totalEnvios: 10,
            exitosas: 9, devueltas: 1, enProceso: 0, oficina: 0, tasaExito: 90, tasaDev: 10, score: 92, nivel: 'Excelente',
            color: '#22ff88', decision: 'SÍ ENVIAR', recomendacion: 'Puedes despachar con confianza.',
          };
    return route.fulfill({ json });
  });
}
