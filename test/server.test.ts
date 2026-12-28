import { describe, expect, it } from 'vitest';
import { computeScore, phoneVariants } from '@/domain/score';
import { fromApi, fromFirestore, mergeGuides } from '@/server/guides';
import { readIdentity } from '@/server/identity';
import { readBody } from '@/server/http';
import { isOwnGuide, ownCenter } from '@/server/ownership';
import { allow } from '@/server/rate-limit';

const many = (status: string, n: number) => Array.from({ length: n }, () => status);

describe('score', () => {
  it.each([
    [many('Entrega Exitosa', 10), 100, 'SÍ ENVIAR'],
    [[...many('ENTREGADO', 8), ...many('DEVUELTO', 2)], 72, 'SÍ ENVIAR'],
    [[...many('ENTREGADO', 5), ...many('DEVUELTO', 5)], 25, 'NO ENVIAR'],
    [['En bodega'], 0, 'SIN DATOS'],
  ])('caso %#', (statuses, score, decision) => expect(computeScore(statuses)).toMatchObject({ score, decision }));

  it('genera variantes del teléfono', () => expect(phoneVariants('3001234567')).toEqual(['3001234567', '573001234567']));
});

describe('identidad del usuario', () => {
  const record = { email: 'A@x.co', document: 123, name: 'Ana' };
  it('acepta su propio registro', () => expect(readIdentity(record, 'a@x.co', '1')).toMatchObject({ cedula: '123' }));
  it('rechaza el de otro correo', () => expect(readIdentity(record, 'b@x.co', '1')).toEqual({ reason: 'user_correo_no_coincide' }));
  it('sin correo exige el mismo id', () =>
    expect(readIdentity({ _id: '2', document: '9' }, 'a@x.co', '1')).toEqual({ reason: 'user_id_no_coincide' }));
});

describe('guías', () => {
  it('convierte una fila de la API', () => {
    const guide = fromApi({ guide_number: 7, status: 'x', movements: [{ code: 13, label: 'no' }, { code: 1, label: 'ENTREGADO' }], createdAt: '2026-12-02T01:00:00Z', type_payment: 1 });
    expect(guide).toMatchObject({ guiaTransportadora: '7', estado: 'ENTREGADO', fecha: '01/12/2026', tipo: 'PAGO CONTRAENTREGA' });
  });
  it('convierte un documento de Firestore y quita repetidas', () => {
    const guide = fromFirestore({ createTime: '2026-12-01T12:00:00Z', fields: { numeroGuia: { stringValue: '7' }, detalles: { mapValue: { fields: { recaudo: { integerValue: '500' } } } } } });
    expect(guide).toMatchObject({ guiaTransportadora: '7', recaudo: 500 });
    expect(mergeGuides([guide], [guide])).toHaveLength(1);
  });
});

it('el límite de peticiones se libera pasados 10 minutos', () => {
  expect([allow('t', 2, 0), allow('t', 2, 1), allow('t', 2, 2), allow('t', 2, 600_002)]).toEqual([true, true, false, true]);
});

describe('propiedad de los datos', () => {
  it('solo atribuye guías con la misma cédula', () => {
    expect(isOwnGuide({ seller: { document: 1 } }, '1')).toBe(true);
    expect(isOwnGuide({ seller: {} }, '1')).toBe(false);
    expect(isOwnGuide({ seller: { document: '2' } }, '1')).toBe(false);
  });
  it('toma el centro de la misma cuenta, no de otra con igual documento', () => {
    const users = [{ _id: 'otro', document: '1', company_name_id: 'A' }, { _id: 'yo', document: '1', company_name_id: 'B' }];
    expect(ownCenter(users, 'yo')).toBe('B');
    expect(ownCenter(users, 'nadie')).toBe('');
  });
  it('descarta un cuerpo demasiado grande', async () => {
    const post = (body: string) => new Request('http://x', { method: 'POST', body });
    expect(await readBody(post(JSON.stringify({ a: 'b' })))).toEqual({ a: 'b' });
    expect(await readBody(post(JSON.stringify({ a: 'b'.repeat(5000) })))).toEqual({});
  });
});
