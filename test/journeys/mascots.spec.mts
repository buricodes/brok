import { expect, test } from '@playwright/test';
import { startBrok, TEAM } from '../helpers/brok.mjs';
import { openWindow } from './open.mts';

const PORT = 9786;
const ROW_THAT_WAS_CUT = 150;
const SOLID = 250;
let brok: Awaited<ReturnType<typeof startBrok>>;

test.use({ deviceScaleFactor: 2 });
test.beforeAll(async () => {
  brok = await startBrok(PORT, TEAM);
});
test.afterAll(() => brok.stop());

function lowestSolidRow(canvas: HTMLCanvasElement, solid: number) {
  const { width, height } = canvas;
  const { data } = canvas.getContext('2d')?.getImageData(0, 0, width, height) ?? { data: [] };
  for (let at = data.length - 1; at > 0; at -= 4) {
    if ((data[at] ?? 0) >= solid) return Math.floor(at / 4 / width);
  }
  return 0;
}

test('a large mascot is drawn down to its feet', async ({ page }) => {
  await openWindow(page, brok.url);
  await page.locator('#list [data-agent="nova"]').click();
  const canvas = page.locator('.size-72 canvas').first();
  await canvas.waitFor({ timeout: 5000 }).catch(() => undefined);
  test.skip(!(await canvas.count()), 'This computer has no graphics card, so the flat faces are used');
  await expect.poll(() => canvas.evaluate(one => (one as HTMLCanvasElement).width)).toBe(242);
  await expect.poll(() => canvas.evaluate(lowestSolidRow, SOLID)).toBeGreaterThan(ROW_THAT_WAS_CUT);
});
