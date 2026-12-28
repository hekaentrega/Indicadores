import { expect, test } from '@playwright/test';

// Contra el backend real, con el usuario de prueba: no se consulta ningún servicio externo.
const range = { fechaInicio: '2026-12-01', fechaFin: '2026-12-10' };

test('sin sesión no se entregan guías', async ({ request }) => {
  expect((await request.post('/api/dashboard', { data: range })).status()).toBe(401);
  const forged = await request.post('/api/dashboard', { data: range, headers: { Cookie: '__Host-heka_session=a.b.c' } });
  expect(forged.status()).toBe(401);
});

test('el usuario de prueba entra y ve sus guías', async ({ request }) => {
  const bad = await request.post('/api/login', { data: { usuario: 'prueba', clave: 'mala' } });
  expect(bad.status()).toBe(401);
  const login = await request.post('/api/login', { data: { usuario: 'prueba', clave: 'clave-de-prueba' } });
  expect(await login.json()).not.toHaveProperty('sessionToken');
  const cookie = login.headers()['set-cookie']!;
  expect(cookie).toContain('HttpOnly; Secure; SameSite=Lax');
  const headers = { Cookie: cookie.split(';')[0]! };
  const data = await (await request.post('/api/dashboard', { data: range, headers })).json();
  const foreign = { ...headers, 'Sec-Fetch-Site': 'same-site' };
  expect((await request.post('/api/dashboard', { data: range, headers: foreign })).status()).toBe(401);
  expect(data.centro).toBe('CENTRO DEMO');
  expect(data.guias.length).toBeGreaterThan(0);
});

test('la búsqueda libre ya no existe y el score valida el teléfono', async ({ request }) => {
  expect((await request.get('/api/buscar?texto=300')).status()).toBe(404);
  expect((await request.post('/api/score', { data: { telefono: '1' } })).status()).toBe(400);
});

test('la página envía su política de seguridad', async ({ request }) => {
  expect((await request.get('/')).headers()['content-security-policy']).toContain("'strict-dynamic'");
});

test('sin sesión el score exige identificarse', async ({ request }) => {
  expect((await request.post('/api/score', { data: { telefono: '3001234567' } })).status()).toBe(400);
});
