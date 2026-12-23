import { expect, test } from '@playwright/test';

// Real conversations (decision 318): minutes proven by notes count toward today's goal.
test('Real conversations: minutes proven by notes count toward today’s goal', async ({ page }) => {
  // Thursday 17 December 2026, 8:00 local time, before the planned hours.
  await page.clock.install({ time: new Date(2026, 11, 17, 8, 0) });
  await page.goto('/study');
  await page.getByLabel('From', { exact: true }).fill('09:00');
  await page.getByLabel('To', { exact: true }).fill('10:00');
  await page.getByRole('button', { name: 'Add', exact: true }).click();

  await page.goto('/talk');
  // Nothing about people is asked (decision 321).
  await expect(page.getByText('nothing about the people you talked with')).toBeVisible();
  await expect(page.getByLabel('Who did you talk with?')).toHaveCount(0);
  await page.getByLabel('Minutes you talked today').fill('3');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByRole('status')).toHaveText(
    '0 of 3 minutes proven: note 3 more words or phrases.',
  );

  const add = async (rw: string, en: string) => {
    await page.getByLabel('A missing word or phrase').fill(rw);
    await page.getByLabel('Its meaning in English').fill(en);
    await page.getByRole('button', { name: 'Add', exact: true }).click();
  };
  await add('birahenze cyane', 'it is very expensive');
  await add('kugabanya', 'to reduce (the price)');
  await add('igitambaro cy’umutuku', 'a red cloth');
  await expect(page.getByRole('status')).toHaveText(
    'All 3 minutes proven: they count toward today’s goal.',
  );

  // An edit keeps the day; the words stay after a reload.
  const list = page.getByRole('list', { name: 'Missing words and phrases' });
  await list.getByRole('button', { name: 'Edit birahenze cyane' }).click();
  await list.getByLabel('Edit', { exact: true }).fill('birahenze cyane!');
  await list.getByRole('button', { name: 'Save' }).click();
  await page.reload();
  await expect(list).toContainText('birahenze cyane! · it is very expensive · today');

  // A missing word with its meaning goes to My words, to learn.
  const cloth = list.getByRole('listitem').filter({ hasText: 'igitambaro' });
  await cloth.getByRole('button', { name: 'Add to My words' }).click();
  await expect(cloth).toContainText('in My words');
  await page.goto('/words');
  await expect(page.getByRole('list', { name: 'Your words' })).toContainText(
    'igitambaro cy’umutuku',
  );

  // Today's goal on History: 3 minutes, all of them from conversations.
  await page.goto('/history');
  await expect(
    page.getByText(/^Today’s goal: 3 min of 1 h learned, 3 min of it in conversations\./),
  ).toBeVisible();
});
