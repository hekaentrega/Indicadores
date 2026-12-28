import { describe, expect, it } from 'vitest';
import { renewalTime, tokenCache } from '../src/server/heka-token';

const bogota = (value: string) => Date.parse(`${value}-05:00`);

describe('token de Heka', () => {
  it('vence a las 2:00 a. m. de Bogotá sin pasar de 3 días', () => {
    expect(renewalTime(bogota('2026-12-28T14:00:00'))).toBe(bogota('2026-12-31T02:00:00'));
    expect(renewalTime(bogota('2026-12-28T01:00:00'))).toBe(bogota('2026-12-30T02:00:00'));
    expect(renewalTime(bogota('2026-12-28T02:00:00'))).toBe(bogota('2026-12-31T02:00:00'));
  });

  it('reutiliza el token y lo renueva al vencer o si Heka lo rechaza', async () => {
    let time = bogota('2026-12-28T14:00:00');
    let logins = 0;
    const cache = tokenCache(async () => `t${++logins}`, () => time);

    expect(await Promise.all([cache.get(), cache.get()])).toEqual(['t1', 't1']);
    expect(await cache.get('t1')).toBe('t1'); // recién emitido: no insiste
    time += 120_000;
    expect(await cache.get('t1')).toBe('t2');
    time = bogota('2026-12-31T02:00:00');
    expect(await cache.get()).toBe('t3');
  });

  it('espera un minuto después de un inicio de sesión fallido', async () => {
    let time = 0;
    let logins = 0;
    const cache = tokenCache(async () => {
      logins++;
      throw new Error('rechazado');
    }, () => time);

    await expect(cache.get()).rejects.toThrow('rechazado');
    await expect(cache.get()).rejects.toThrow('No se pudo renovar');
    expect(logins).toBe(1);
    time = 60_000;
    await expect(cache.get()).rejects.toThrow('rechazado');
    expect(logins).toBe(2);
  });
});
