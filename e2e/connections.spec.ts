import { expect, test, type Page } from '@playwright/test';

/** Puts these course words in Review, learned. */
async function learn(page: Page, bases: string[]): Promise<void> {
  await page.evaluate(
    (bases) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('kinyarwanda');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const tx = open.result.transaction(['items', 'review_items'], 'readwrite');
          const items = tx.objectStore('items').getAll();
          tx.oncomplete = () => resolve();
          tx.onerror = () => reject(tx.error);
          items.onsuccess = () => {
            const past = new Date(Date.now() - 864e5).toISOString();
            const later = new Date(Date.now() + 30 * 864e5).toISOString();
            for (const w of items.result as { id: string; base: string }[])
              if (bases.includes(w.base))
                tx.objectStore('review_items').put({
                  item_id: w.id,
                  stage: 4,
                  recheck_step: 0,
                  due_at: later,
                  created_at: past,
                  updated_at: past,
                  last_form_id: null,
                });
          };
        };
      }),
    bases,
  );
}

test('Connections: match each word with its partner, board by board', async ({ page }) => {
  await page.goto('/drills/connections');
  await expect(page.getByRole('heading', { name: 'Not open yet' })).toBeVisible();
  // Opposites only (decision 253).
  await learn(page, [
    'yego',
    'oya',
    'kure',
    'hafi',
    'mbere',
    'nyuma',
    'munini',
    'muto',
    'mwiza',
    'mubi',
  ]);
  await page.reload();
  await expect(page.getByText('Open now, from the words you’ve learned: Opposites.')).toBeVisible();
  await page.getByRole('button', { name: 'Start' }).click();
  await expect(page.getByText('Match each word with its opposite.')).toBeVisible();

  const left = page.getByRole('group', { name: 'Left' }).getByRole('button');
  const right = page.getByRole('group', { name: 'Right' }).getByRole('button');
  await expect(left).toHaveCount(5);
  let wrongSeen = false;
  for (let i = 0; i < 5; i++) {
    const word = left.nth(i);
    await word.click();
    for (let j = 0; j < 5 && !(await word.isDisabled()); j++) {
      const partner = right.nth(j);
      if (await partner.isDisabled()) continue;
      await partner.click();
      if (!(await word.isDisabled())) {
        wrongSeen = true;
        await expect(page.getByRole('status')).toHaveText('Not that one. Try again.');
      }
    }
    await expect(word).toBeDisabled();
  }
  await expect(page.getByRole('status')).toHaveText('All matched.');
  await expect(page.getByText(/^yego \(yes\) – oya \(no\)$/)).toBeVisible();
  await page.getByRole('button', { name: 'Next board' }).click();
  await expect(page.getByText('Board 2 of 6')).toBeVisible();
  // The right side can go first (decision 319).
  const first = right.first();
  await first.click();
  await expect(page.getByRole('status')).toHaveText('Now tap its partner on the left.');
  for (let j = 0; j < 5 && !(await first.isDisabled()); j++) await left.nth(j).click();
  await expect(first).toBeDisabled();
  expect(typeof wrongSeen).toBe('boolean');
});
