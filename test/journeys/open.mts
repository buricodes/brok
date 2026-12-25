import type { Page } from '@playwright/test';

declare global {
  interface Window {
    openPage: (name: string, options?: object) => Promise<void>;
    openAgent: (botId: string) => Promise<void>;
  }
}

export async function openWindow(page: Page, address: string) {
  await page.goto(`${address}/brok/app`);
  await page.getByRole('button', { name: 'Close settings' }).click();
}

export const openPlace = (page: Page, name: string, options: object = {}) =>
  page.evaluate(([place, more]) => window.openPage(place, more), [name, options] as const);
