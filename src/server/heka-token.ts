/** Token de servicio de Heka: se obtiene con HEKA_USER y HEKA_PASSWORD y se renueva cada 3 días a las 2:00 a. m. de Bogotá. */
const DAY = 86_400_000;
const TWO_AM_BOGOTA = 7 * 3_600_000; // 07:00 UTC; Colombia no tiene horario de verano.

/** Último 2:00 a. m. de Bogotá que no supera los 3 días desde que se emitió el token. */
export const renewalTime = (issuedAt: number) =>
  Math.floor((issuedAt + 3 * DAY - TWO_AM_BOGOTA) / DAY) * DAY + TWO_AM_BOGOTA;

export function tokenCache(login: () => Promise<string>, now = Date.now) {
  let current: { token: string; issuedAt: number } | undefined;
  let pending: Promise<string> | undefined;
  let failedAt = -Infinity;

  return {
    /** `rejected` es un token que Heka no aceptó: obliga a pedir otro. */
    async get(rejected?: string): Promise<string> {
      // Si se acaba de emitir, el rechazo no es por vencimiento: no se insiste.
      const stale = current && current.token === rejected && now() - current.issuedAt > 60_000;
      if (current && !stale && now() < renewalTime(current.issuedAt)) return current.token;
      // Tras un fallo se espera un minuto para no bloquear la cuenta por reintentos.
      if (!pending && now() - failedAt < 60_000) throw new Error('No se pudo renovar el token de Heka');
      pending ??= login()
        .then((token) => {
          current = { token, issuedAt: now() };
          return token;
        })
        .catch((error: unknown) => {
          failedAt = now();
          throw error;
        })
        .finally(() => {
          pending = undefined;
        });
      return pending;
    },
  };
}
