import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'e2e',
  // Se prueba la versión compilada, con su política de seguridad. Ejecutar antes `npm run build`.
  webServer: { command: 'node scripts/preview.mjs', url: 'http://127.0.0.1:4173', reuseExistingServer: false },
  use: { baseURL: 'http://127.0.0.1:4173' },
});
