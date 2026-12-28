import { expect, test, type Page } from '@playwright/test';
import { mockApi } from './mocks';

let problems: string[];

test.beforeEach(async ({ page }) => {
  problems = [];
  page.on('pageerror', (e) => problems.push(e.message));
  page.on('console', (m) => m.type() === 'error' && problems.push(m.text()));
  await mockApi(page);
  await page.goto('/');
});

test.afterEach(async ({ page }) => {
  expect(await page.evaluate(() => 'pwned' in window)).toBe(false);
  expect(problems).toEqual([]);
});

async function enter(page: Page) {
  await page.getByLabel('Usuario').fill('prueba');
  await page.getByLabel('Clave').fill('clave-de-prueba');
  await page.getByRole('button', { name: 'HEKA INMERSIÓN' }).click();
  await expect(page).toHaveURL('/inicio');
}

async function signIn(page: Page) {
  await enter(page);
  await page.getByRole('link', { name: 'Indicadores' }).click();
  await page.getByLabel('Fecha Inicio').fill('2026-12-01');
  await page.getByLabel('Fecha Fin').fill('2026-12-20');
  await page.getByRole('button', { name: 'ANALIZAR INDICADORES' }).click();
  await expect(page.locator('#dashboard')).toBeVisible({ timeout: 20_000 });
}

test('valida el formulario de entrada', async ({ page }) => {
  await page.getByRole('button', { name: 'HEKA INMERSIÓN' }).click();
  await expect(page.getByText('Ingresa tu usuario de Heka.')).toBeVisible();
});

test('entra, filtra, abre el detalle y exporta', async ({ page }) => {
  await signIn(page);
  await expect(page.getByText('Centro: CENTRO DEMO · 48 guías')).toBeVisible();

  await page.getByLabel('Buscar guía').fill('240001007');
  await expect(page.locator('tbody tr')).toHaveCount(1);
  await page.locator('tbody tr').click();
  await expect(page.getByRole('dialog', { name: 'Detalle de guía' })).toContainText('<img src=x');
  await page.keyboard.press('Escape');

  await page.getByRole('button', { name: 'Reset' }).click();
  await expect(page.locator('tbody tr')).toHaveCount(48);

  const download = page.waitForEvent('download');
  await page.getByTitle('Exportar Excel').click();
  expect((await download).suggestedFilename()).toMatch(/^Heka_Indicadores_.*\.xlsx$/);
});

test('consulta el score sin sesión', async ({ page }) => {
  await page.getByRole('button', { name: 'Score del Cliente' }).click();
  await page.getByLabel('Tu nombre').fill('Ana Ruiz');
  await page.getByLabel('Tu celular').fill('3001112233');
  await page.getByLabel('Celular del destinatario').fill('3009998877');
  await page.getByRole('button', { name: 'CALCULAR SCORE' }).click();
  await expect(page.getByText('SÍ ENVIAR')).toBeVisible();
});

test('con sesión, el score envía los datos del usuario', async ({ page }) => {
  await signIn(page);
  await page.getByRole('button', { name: 'Score del Cliente' }).first().click();
  await page.getByLabel('Celular del destinatario').fill('3009998877');
  const request = page.waitForRequest(/\/api\/score/);
  await page.getByRole('button', { name: 'CALCULAR SCORE' }).click();
  const sent = await request;
  expect(sent.method()).toBe('POST');
  expect(new URL(sent.url()).search).toBe('');
  expect(sent.postDataJSON()).toMatchObject({ celular: '3000000000' });
});

test('pide una recogida y consulta su estado', async ({ page }) => {
  await enter(page);
  await expect(page.getByText('Empresas aliadas')).toBeVisible();
  await page.getByRole('link', { name: 'Solicitar Recogida' }).click();
  await page.getByLabel('Ciudad / Municipio').selectOption('CALI / VALLE');
  await page.getByLabel('Dirección').selectOption('Calle 1');
  await page.getByLabel('Barrio').fill('Centro');
  await page.getByRole('radio', { name: 'TCC' }).check();
  await page.getByLabel('¿Cuántos despachos?').selectOption('1-5');
  const request = page.waitForRequest(/\/api\/portal\/pickup$/);
  await page.getByRole('button', { name: 'Enviar Solicitud' }).click();
  expect((await request).headers()['x-session-token']).toBeUndefined();
  await expect(page.getByRole('status')).toContainText('123456');
  await page.getByRole('link', { name: 'Gestión Suministros' }).click();
  await page.getByRole('radio', { name: 'SERVIENTREGA' }).check();
  await expect(page.getByRole('radio', { name: 'PORTA GUIA UN BOLSILLO' })).toBeVisible();
  await page.getByRole('link', { name: 'Estado Recogidas' }).click();
  await expect(page.locator('tbody tr')).toContainText('<img src=x');
});

test('cada sección tiene su dirección, resiste recargar y se cierra al salir', async ({ page }) => {
  await enter(page);
  await page.getByRole('link', { name: 'Estado Suministros' }).click();
  await expect(page).toHaveURL('/suministros/estado');
  await expect(page).toHaveTitle('Estado Suministros · Heka Entrega');

  await page.reload();
  await expect(page.getByRole('heading', { name: 'Estado Suministros' })).toBeVisible();

  await page.getByRole('link', { name: 'Inicio' }).click();
  await expect(page).toHaveURL('/inicio');
  await page.goBack();
  await expect(page).toHaveURL('/suministros/estado');

  // La sesión no queda al alcance de los scripts de la página.
  expect(await page.evaluate(() => document.cookie)).toBe('');

  await page.getByRole('button', { name: 'Salir' }).click();
  await expect(page).toHaveURL('/');
  await page.goto('/indicadores');
  await expect(page).toHaveURL('/');
});

