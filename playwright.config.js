import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './e2e',
  workers: 1,
  timeout: 60_000,
  use: {
    baseURL: process.env.TUTTI_URL || 'http://127.0.0.1:8088',
    channel: process.env.BROWSER_CHANNEL,
    locale: 'ru-RU',
    viewport: { width: 1560, height: 980 },
  },
})
