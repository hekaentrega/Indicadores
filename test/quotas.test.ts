import { beforeEach, describe, expect, it, vi } from 'vitest';

const heka = vi.hoisted(() => vi.fn());
const firestore = vi.hoisted(() => ({ firestoreToken: vi.fn(), guidesByCenter: vi.fn() }));
vi.mock('../src/server/heka', () => ({ hekaSearch: heka }));
vi.mock('../src/server/firestore', () => firestore);

const { clearQuotaCache, createdDay, quotasOf } = await import('../src/server/seller');

const now = new Date('2026-12-28T12:00:00Z');
const row = (guide_number: string, distributor_id: string, createdAt: unknown, company_name_id = 'SellerX') => ({
  guide_number,
  distributor_id,
  createdAt,
  company_name_id,
});
const document = (numeroGuia: string, transportadora: string, createTime: string) => ({
  name: numeroGuia,
  createTime,
  fields: { numeroGuia: { stringValue: numeroGuia }, transportadora: { stringValue: transportadora } },
});

beforeEach(() => {
  clearQuotaCache();
  heka.mockClear();
  vi.spyOn(console, 'log').mockImplementation(() => {});
  vi.spyOn(console, 'error').mockImplementation(() => {});
  firestore.firestoreToken.mockResolvedValue('t');
});

describe('cupos de suministros', () => {
  it('lee la fecha como texto, segundos o milisegundos', () => {
    const seconds = Date.parse('2026-11-10T15:00:00Z') / 1000;
    for (const value of ['2026-11-10T15:00:00Z', seconds, seconds * 1000]) expect(createdDay(value)).toBe('2026-11-10');
    expect(createdDay(undefined)).toBe('');
  });

  it('suma Heka y Firestore del mes anterior sin repetir guías', async () => {
    heka.mockResolvedValue({
      complete: true,
      rows: [
        row('1', 'interrapidisimo', Date.parse('2026-11-05T15:00:00Z') / 1000),
        row('2', 'servientrega', '2026-11-30T23:00:00Z'),
        row('3', 'servientrega', '2026-12-02T15:00:00Z'), // mes actual
        row('4', 'servientrega', '2026-11-12T15:00:00Z', 'Otro'), // otro centro
      ],
    });
    firestore.guidesByCenter.mockResolvedValue({
      complete: true,
      documents: [
        document('1', 'INTERRAPIDISIMO', '2026-11-05T15:00:00Z'),
        document('5', 'INTERRAPIDISIMO', '2026-11-20T15:00:00Z'),
        document('6', 'SERVIENTREGA', '2026-10-20T15:00:00Z'),
      ],
    });
    expect(await quotasOf('SellerX', now)).toEqual({ inter: 2, servi: 1, partial: false });
  });

  it('avisa si Firestore falla o queda incompleto', async () => {
    heka.mockResolvedValue({ complete: true, rows: [] });
    firestore.guidesByCenter.mockRejectedValueOnce(new Error('400'));
    expect((await quotasOf('SellerX', now)).partial).toBe(true);
    clearQuotaCache();
    firestore.guidesByCenter.mockResolvedValueOnce({ complete: false, documents: [] });
    expect((await quotasOf('SellerX', now)).partial).toBe(true);
  });

  it('no cuenta guías sin centro y avisa que la cifra está incompleta', async () => {
    heka.mockResolvedValue({ complete: true, rows: [row('1', 'servientrega', '2026-11-10T15:00:00Z', '')] });
    firestore.guidesByCenter.mockResolvedValue({ complete: true, documents: [] });
    expect(await quotasOf('SellerX', now)).toEqual({ inter: 0, servi: 0, partial: true });
  });

  it('reutiliza el cálculo en consultas seguidas y simultáneas', async () => {
    heka.mockResolvedValue({ complete: true, rows: [] });
    firestore.guidesByCenter.mockResolvedValue({ complete: true, documents: [] });
    await Promise.all([quotasOf('SellerX', now), quotasOf('SellerX', now)]);
    await quotasOf('SellerX', now);
    expect(heka).toHaveBeenCalledTimes(1);
  });
});
