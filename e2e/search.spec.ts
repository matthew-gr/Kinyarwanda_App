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
  // It can go next in Learn (decision 281).
  await about.getByRole('button', { name: 'Learn it next' }).click();
  await expect(about).toContainText('It comes next in Learn (Words).');
  await page.getByRole('button', { name: 'Back to the results' }).click();
  await expect(results).toBeVisible();

  await box.fill('zzzz');
  await expect(page.getByText('Nothing in the course for “zzzz”.')).toBeVisible();

  // A word not in the course goes on My words (decision 281).
  await box.fill('umutestiwo');
  await page.getByRole('button', { name: 'Add “umutestiwo” to My words' }).click();
  await page.getByLabel('English', { exact: true }).fill('a test word');
  await page.getByRole('button', { name: 'Add to my words' }).click();
  await expect(page.getByText('Added to My words. Learn it there.')).toBeVisible();

  // Search finds own words too, by either side (decision 319).
  await page.reload();
  await page.getByRole('searchbox', { name: 'Search words and phrases' }).fill('a test w');
  const mine = page
    .getByRole('list', { name: 'Results' })
    .getByRole('button', { name: /umutestiwo/ });
  await expect(mine).toContainText('· my word');
  await mine.click();
  await expect(page.getByRole('region', { name: 'About umutestiwo' })).toContainText(
    'One of your own words',
  );

  // And amazi went next in line in Learn: the next word not introduced yet.
  const next = await page.evaluate(
    () =>
      new Promise<boolean>((resolve) => {
        const open = indexedDB.open('kinyarwanda');
        open.onsuccess = () => {
          const tx = open.result.transaction(['learn_state', 'items']);
          const r = tx.objectStore('learn_state').get('words');
          r.onsuccess = () => {
            const st = r.result.state as { order: string[]; nextIndex: number };
            const item = tx.objectStore('items').get(st.order[st.nextIndex]!);
            item.onsuccess = () => resolve(item.result?.base === 'amazi');
          };
        };
      }),
  );
  expect(next).toBe(true);
});
