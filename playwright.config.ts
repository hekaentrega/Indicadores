import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'e2e',
  // Se prueba la versión compilada. Ejecutar antes `npm run build`.
  webServer: {
    command: 'npx next start -H 127.0.0.1 -p 4173',
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: false,
    env: {
      SESSION_SECRET: 'solo-para-pruebas-0123456789-0123456789',
      DEMO_USER: 'prueba',
      DEMO_PASSWORD: 'clave-de-prueba',
    },
  },
  use: { baseURL: 'http://127.0.0.1:4173' },
});
