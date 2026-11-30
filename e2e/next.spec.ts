import { expect, test } from '@playwright/test';

test('Home marks the module to do next', async ({ page }) => {
  await page.goto('/');
  // A new learner: today's new words come first.
  const next = page.locator('.module-next');
  await expect(next).toHaveCount(1);
  await expect(next).toContainText('Learn');
  await expect(next.locator('.module-next-badge')).toHaveText(/^Next · \d+ more for today’s goal$/);
  if (process.env.SHOTS)
    await page.screenshot({ path: `${process.env.SHOTS}/home-next.png`, fullPage: false });
});
