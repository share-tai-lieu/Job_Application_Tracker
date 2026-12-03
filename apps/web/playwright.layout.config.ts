import { defineConfig } from '@playwright/test';
import base from './playwright.policy.config';

export default defineConfig({
  ...base,
  timeout: 90000,
  testMatch: ['**/dialog-layout.spec.ts', '**/dialog-keyboard.spec.ts'],
  use: { ...base.use, baseURL: 'http://127.0.0.1:64391' },
  webServer: { ...base.webServer, command: 'npx vite --host 127.0.0.1 --port 64391 --strictPort', url: 'http://127.0.0.1:64391' },
});
