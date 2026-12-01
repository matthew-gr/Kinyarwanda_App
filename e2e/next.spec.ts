import { expect, test } from '@playwright/test';

test('Home marks the module to do next', async ({ page }) => {
  await page.goto('/');
  // A new learner: today's new words come first.
  const next = page.locator('.module-next');
  await expect(next).toHaveCount(1);
  await expect(next).toContainText('Learn');
  await expect(next.locator('.module-next-badge')).toHaveText(/^Next · \d+ more for today’s goal$/);
  // A new learner is welcomed, and sees what the modules still to open wait for.
  await expect(page.getByRole('region', { name: 'Welcome' })).toContainText('Start with Learn');
  const modules = page.getByRole('list', { name: 'Modules' });
  await expect(modules.getByRole('button', { name: /^Conversations/ })).toContainText(
    '🔒 Opens at 10 words learned (0 so far)',
  );
  await expect(modules.getByRole('button', { name: /^Review/ })).toContainText(
    '🔒 Opens with your first word learned',
  );
  await expect(modules.getByRole('button', { name: /^Learn/ })).not.toContainText('🔒');
  if (process.env.SHOTS)
    await page.screenshot({ path: `${process.env.SHOTS}/home-next.png`, fullPage: false });
});
