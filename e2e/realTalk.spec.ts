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
  await expect(page.getByLabel('About your notes')).toContainText('never sent to the server');
  await page.getByLabel('Minutes you talked today').fill('3');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByRole('status')).toHaveText(
    '0 of 3 minutes proven: write 3 more lines or missing words.',
  );

  await page.getByLabel('Who did you talk with?').fill('The tailor');
  await page.getByRole('button', { name: 'New note' }).click();
  const note = page.getByRole('listitem', { name: 'Note: The tailor' });
  await note.getByLabel('A new line for The tailor').fill('Talked about the price of a shirt');
  await note.getByRole('button', { name: 'Add line' }).click();
  await note.getByLabel('A new line for The tailor').fill('Heard: birahenze cyane');
  await note.getByRole('button', { name: 'Add line' }).click();
  await note.getByLabel('A missing word or phrase, with The tailor').fill('igitambaro cy’umutuku');
  await note.getByLabel('Its meaning in English, with The tailor').fill('a red cloth');
  await note.getByRole('button', { name: 'Add missing' }).click();
  await expect(page.getByRole('status')).toHaveText(
    'All 3 minutes proven: they count toward today’s goal.',
  );

  // An edit keeps the line's day; the notes stay after a reload.
  await note.getByRole('button', { name: 'Edit Heard: birahenze cyane' }).click();
  await note.getByLabel('Edit', { exact: true }).fill('Heard: birahenze cyane!');
  await note.getByRole('button', { name: 'Save' }).click();
  await page.reload();
  await expect(page.getByRole('listitem', { name: 'Note: The tailor' })).toContainText(
    'Heard: birahenze cyane! · today',
  );

  // A missing word with its meaning goes to My words, to learn.
  await page
    .getByRole('listitem', { name: 'Note: The tailor' })
    .getByRole('button', { name: 'Add to My words' })
    .click();
  await expect(page.getByRole('listitem', { name: 'Note: The tailor' })).toContainText(
    'in My words',
  );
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
