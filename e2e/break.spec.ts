import { expect, test } from '@playwright/test';

test('No break reminder after a long stretch of practice (learner feedback of 10 December)', async ({
  page,
}) => {
  await page.clock.install();
  await page.goto('/profile');
  await expect(page.getByRole('heading', { name: 'Profile' })).toBeVisible({ timeout: 20_000 });
  for (let m = 0; m < 26; m++) {
    await page.mouse.click(5, 300);
    await page.clock.fastForward('01:00');
  }
  await page.clock.fastForward('00:31');
  await expect(page.getByText(/minutes of practice/)).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Keep going' })).toHaveCount(0);
});
