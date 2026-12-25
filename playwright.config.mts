import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'test/journeys',
  workers: 1,
  forbidOnly: !!process.env.CI,
  reporter: 'list',
  outputDir: 'dist.noindex/journeys',
  use: { channel: 'chrome', viewport: { width: 1280, height: 840 } },
});
