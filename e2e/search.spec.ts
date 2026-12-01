import { expect, test } from '@playwright/test';

test('Search finds words by their Kinyarwanda, their forms and their English', async ({ page }) => {
  await page.goto('/');
  await page
    .getByRole('navigation', { name: 'Main' })
    .getByRole('button', { name: 'Search' })
    .click();
  const box = page.getByRole('searchbox', { name: 'Search words and phrases' });
  await expect(box).toBeFocused();
  const results = page.getByRole('list', { name: 'Results' });

  // A plural finds its word.
  await box.fill('abana');
  await expect(results.getByRole('button').first()).toContainText('umwana');
  // English finds it too.
  await box.fill('water');
  await expect(results.getByRole('button').first()).toContainText('amazi');
  await results.getByRole('button').first().click();
  const about = page.getByRole('region', { name: 'About amazi' });
  await expect(about).toContainText('water');
  await expect(about).toContainText('Not learned yet');
  await expect(about).toContainText('How it’s built');
  await page.getByRole('button', { name: 'Back to the results' }).click();
  await expect(results).toBeVisible();

  await box.fill('zzzz');
  await expect(page.getByText('Nothing in the course for “zzzz”.')).toBeVisible();
});
