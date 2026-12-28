const WINDOW_MS = 10 * 60 * 1000;
const hits = new Map<string, number[]>();

/** Cuenta un intento y dice si sigue dentro del tope. En memoria: se reinicia con la aplicación. */
export function allow(bucket: string, limit: number, now = Date.now()): boolean {
  if (hits.size > 10_000) {
    for (const [key, times] of hits) if (times.every((t) => t <= now - WINDOW_MS)) hits.delete(key);
  }
  const recent = (hits.get(bucket) ?? []).filter((t) => t > now - WINDOW_MS);
  if (recent.length >= limit) return false;
  hits.set(bucket, [...recent, now]);
  return true;
}
