// GitHub Pages no permite cabeceras: la política va en un <meta>, con el hash de cada script en línea de Next.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const api = new URL(process.env.NEXT_PUBLIC_API_BASE ?? 'https://hekaintranet.com/INDICADORES').origin;

for (const name of readdirSync('out', { recursive: true })) {
  if (!name.endsWith('.html')) continue;
  const file = join('out', name);
  const html = readFileSync(file, 'utf8');
  const hashes = [...html.matchAll(/<script(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/g)]
    .map(([, code]) => `'sha256-${createHash('sha256').update(code).digest('base64')}'`)
    .join(' ');
  const policy = [
    "default-src 'self'",
    `script-src 'self' ${hashes}`,
    "style-src 'self' 'unsafe-inline'",
    "font-src 'self'",
    "img-src 'self' data: https://i.imgur.com",
    'media-src https://raw.githubusercontent.com',
    `connect-src 'self' ${api}`,
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
  ].join('; ');
  writeFileSync(file, html.replace('<head>', `<head><meta http-equiv="Content-Security-Policy" content="${policy}">`));
}
