import { expect, test } from '@playwright/test';

test('Without internet the app says so (learner feedback of 10 December)', async ({
  page,
  context,
}) => {
  await page.goto('/profile');
  await expect(page.getByRole('heading', { name: 'Profile' })).toBeVisible({ timeout: 20_000 });
  const banner = page.getByText(/^No internet connection\. You can keep practising/);
  await expect(banner).toHaveCount(0);
  await context.setOffline(true);
  await expect(banner).toBeVisible();
  await context.setOffline(false);
  await expect(banner).toHaveCount(0);
});
