import { describe, expect, it } from 'vitest';
import { bogotaDay, shipmentDay } from '@/domain/dates';
import { EMPTY_FILTERS, applyFilters, exportRows, filterOptions, rankCities, shortMoney, summarize, toShipments, type RawShipment } from '@/domain/shipments';
import { homologateStatus } from '@/domain/status';
import { validateScore, validateSearch } from '@/domain/validation';

const raw = (patch: Partial<RawShipment>): RawShipment => ({
  guiaTransportadora: '1', estado: 'ENTREGADO', numeroDocumento: '', nombre: '', empresa: '', transportadora: 'envia ',
  tipo: 'CONVENCIONAL', tipoEntrega: '', peso: 1, recaudo: 1000, costoEnvio: 100, fecha: '', fechaISO: '2026-12-01T12:00:00Z',
  nombreDest: '', celularDestino: '', ciudadDestino: 'Cali', departamentoDestino: '', direccion: '', contenido: '', ...patch,
});

describe('estados', () => {
  it.each([
    ['ENTREGADA_', 'Entrega Exitosa'],
    ['entrega digitalizada en punto', 'Entrega Exitosa'],
    ['ENTREGADO A REMITENTE', 'Devuelto al Remitente'],
    ['reclame en oficina', 'Para Reclamar en Oficina'],
    ['Indemnización', 'Indemnización'],
    ['En tránsito', 'En Proceso'],
  ])('%s → %s', (input, expected) => expect(homologateStatus(input)).toBe(expected));

  it.each(['', '   ', 'ANULADA_', 'progress_', 'Documento Anulado', 'GENERADA'])('omite "%s"', (input) =>
    expect(homologateStatus(input)).toBeNull(),
  );
});

describe('fechas en hora de Colombia', () => {
  it('un envío de las 8 p. m. no pasa al día siguiente', () => {
    expect(shipmentDay('2026-12-02T01:00:00Z', '')).toBe('2026-12-01');
  });
  it('usa la fecha escrita cuando no hay instante ISO', () => {
    expect(shipmentDay('', '5/3/2026')).toBe('2026-03-05');
    expect(shipmentDay('', '2026-03-05')).toBe('2026-03-05');
  });
  it('una fecha inválida queda vacía', () => expect(bogotaDay(new Date('x'))).toBe(''));
});

describe('guías', () => {
  const list = toShipments([
    raw({ guiaTransportadora: 'A1' }),
    raw({ guiaTransportadora: 'B2', estado: 'DEVUELTO', ciudadDestino: 'Pasto' }),
    raw({ guiaTransportadora: 'C3', estado: 'En bodega', fechaISO: '2026-12-05T12:00:00Z' }),
    raw({ guiaTransportadora: 'D4', estado: 'ANULADO' }),
  ]);

  it('omite anuladas y normaliza la transportadora', () => {
    expect(list).toHaveLength(3);
    expect(list[0]!.transportadora).toBe('ENVIA');
  });
  it('filtra por fecha, estado original y número de guía', () => {
    expect(applyFilters(list, { ...EMPTY_FILTERS, inicio: '2026-12-02' })).toHaveLength(1);
    expect(applyFilters(list, { ...EMPTY_FILTERS, estado: 'En Proceso', estadoOriginal: 'En bodega' })).toHaveLength(1);
    expect(applyFilters(list, { ...EMPTY_FILTERS, guia: 'b2' })[0]!.guiaTransportadora).toBe('B2');
  });
  it('resume, ordena opciones y ciudades', () => {
    expect(summarize(list)).toMatchObject({ total: 3, exitosas: 1, devueltas: 1, enProceso: 1, recaudo: 3000, fletes: 300 });
    expect(filterOptions(list).estados).toEqual(['Entrega Exitosa', 'En Proceso', 'Devuelto al Remitente']);
    expect(rankCities(list, 'devueltas').map((c) => c.ciudad)).toEqual(['Pasto']);
  });
  it('exporta encabezado y una fila por guía', () => {
    const rows = exportRows(list);
    expect(rows).toHaveLength(4);
    expect(rows[0]).toHaveLength(18);
    expect(rows[1]![0]).toBe('A1');
  });
  it('abrevia montos', () => expect([shortMoney(500), shortMoney(25_000), shortMoney(2_300_000)]).toEqual(['500', '25K', '2.3M']));
});

describe('validaciones', () => {
  const ok = { usuario: 'a', clave: 'b', inicio: '2026-12-01', fin: '2026-12-02' };
  it('acepta un formulario completo', () => expect(validateSearch(ok, '2026-12-28')).toBeNull());
  it.each([
    [{ usuario: ' ' }, 'Usuario requerido'],
    [{ clave: '' }, 'Clave requerida'],
    [{ fin: '' }, 'Fechas requeridas'],
    [{ fin: '2027-01-01' }, 'Fecha futura'],
    [{ inicio: '2026-12-03' }, 'Rango inválido'],
  ])('rechaza %o', (patch, title) => expect(validateSearch({ ...ok, ...patch }, '2026-12-28')?.title).toBe(title));

  it('score: con sesión solo pide el destinatario', () => {
    const form = { nombre: '', celular: '', telefono: '3001234567' };
    expect(validateScore(form, true)).toBeNull();
    expect(validateScore(form, false)?.field).toBe('nombre');
    expect(validateScore({ nombre: 'Ana', celular: '3001234567', telefono: '3001234567' }, false)?.title).toBe('Números iguales');
  });
});
