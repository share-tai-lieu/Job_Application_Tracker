import { defineConfig } from "@playwright/test";
import base from "./playwright.layout.config";

export default defineConfig({
  ...base,
  timeout: 180000,
  testMatch: [
    "**/responsive-siblings.spec.ts",
    "**/secondary-overlays.spec.ts",
    "**/dialog-layout.spec.ts",
    "**/dialog-keyboard.spec.ts",
  ],
  use: { ...base.use, baseURL: "http://127.0.0.1:64393" },
  webServer: {
    ...base.webServer,
    command: "npx vite --host 127.0.0.1 --port 64393 --strictPort",
    url: "http://127.0.0.1:64393",
  },
});
