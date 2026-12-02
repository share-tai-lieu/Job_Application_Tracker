import { defineConfig } from '@playwright/test';
import base from './playwright.config';

export default defineConfig({
  ...base,
  testMatch: '**/dialog-keyboard.spec.ts',
  projects: ['firefox', 'chromium', 'webkit'].map(browserName => ({
    name: browserName,
    use: { browserName: browserName as 'firefox' | 'chromium' | 'webkit', viewport: { width: 1440, height: 900 } },
  })),
});
