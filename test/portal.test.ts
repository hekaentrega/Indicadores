import { describe, expect, it } from 'vitest';
import { belongsElsewhere, countGuides, previousMonth, toLocations } from '../src/server/seller';

describe('portal', () => {
  it('calcula el mes anterior en Bogotá, también en enero', () => {
    expect(previousMonth(new Date('2026-12-28T12:00:00Z'))).toEqual({ from: '2026-11-01', to: '2026-11-30' });
    expect(previousMonth(new Date('2027-01-01T03:00:00Z'))).toEqual({ from: '2026-11-01', to: '2026-11-30' });
    expect(previousMonth(new Date('2027-01-15T12:00:00Z'))).toEqual({ from: '2026-12-01', to: '2026-12-31' });
  });

  it('cuenta cada guía una vez y solo de Inter o Servientrega', () => {
    const guide = (guiaTransportadora: string, transportadora: string) => ({ guiaTransportadora, transportadora });
    expect(
      countGuides([guide('1', 'INTERRAPIDISIMO'), guide('1', 'INTERRAPIDISIMO'), guide('2', 'servientrega'), guide('3', 'TCC')]),
    ).toEqual({ inter: 1, servi: 1 });
  });

  it('descarta solo las bodegas que declaran otro centro', () => {
    expect(belongsElsewhere({}, 'A')).toBe(false);
    expect(belongsElsewhere({ company_name_id: 'A' }, 'A')).toBe(false);
    expect(belongsElsewhere({ user: { company_name_id: 'B' } }, 'A')).toBe(true);
    expect(toLocations([{ address: 'Calle 2', city: 'Cali' }])[0]?.city).toBe('Cali');
  });

  it('convierte las bodegas en direcciones sin repetir', () => {
    const warehouse = { address: 'Calle 1', city: { label: 'CALI', state: { label: 'VALLE' } }, user: { phone: 300 }, conveyors: [{ id: 'interrapidisimo', code: 'A1' }] };
    expect(toLocations([warehouse, warehouse, { address: '' }])).toEqual([
      { city: 'CALI / VALLE', address: 'Calle 1', phone: '300', interCode: 'A1' },
    ]);
  });
});
