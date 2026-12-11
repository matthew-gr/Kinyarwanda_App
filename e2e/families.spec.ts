import { expect, test } from '@playwright/test';

test('Word Families asks which word shares a learned word’s family', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('button.kn-practice', { hasText: 'Review' })).toContainText(
    'Opens when you learn your first word',
  );
  await page.goto('/drills/families');
  await expect(page.getByRole('heading', { name: 'Not open yet' })).toBeVisible();

  const bases = [
    'gukina',
    'gusoma',
    'gukunda',
    'kugenda',
    'gukora',
    'kurya',
    'kuvuga',
    'kubaza',
    'umwana',
    'umuntu',
    // A family needs two known words (decision 241): one shown, one to find.
    'umukino',
    'isomo',
    'urukundo',
    'urugendo',
    'umukozi',
    'ibiryo',
    'ikibazo',
    'ubuntu',
  ];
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
            const later = new Date(Date.now() + 9e8).toISOString();
            for (const w of items.result as { id: string; base: string; kind: string }[])
              if (w.kind === 'word' && bases.includes(w.base))
                tx.objectStore('review_items').put({
                  item_id: w.id,
                  stage: 6,
                  recheck_step: 0,
                  due_at: later,
                  created_at: later,
                  updated_at: later,
                  last_form_id: null,
                });
          };
        };
      }),
    bases,
  );
  await page.reload();
  await expect(page.getByText(/^\d+ families with words you’ve learned\.$/)).toBeVisible();
  await page.getByRole('button', { name: 'Start' }).click();

  const options = page.getByRole('group', { name: 'Words' }).getByRole('button');
  for (let i = 1; ; i++) {
    // A miss comes again after the tenth (learner feedback of 10 December).
    await expect(page.getByText(new RegExp(`^(Again · )?${i} of \\d+$`))).toBeVisible();
    await expect(options).toHaveCount(4);
    await options.first().click();
    await expect(page.getByRole('status')).toHaveText(
      /^(Right\.|\S+ means “.+”: it only looks alike\.)$/,
    );
    // The whole family with its meanings.
    expect(await page.locator('.stem-panel li').count()).toBeGreaterThanOrEqual(2);
    if (process.env.SHOTS && i <= 2)
      await page.screenshot({ path: `${process.env.SHOTS}/families-${i}.png` });
    const next = page.getByRole('button', { name: /^(Next|See how it went)$/ });
    const last = (await next.textContent()) === 'See how it went';
    await next.click();
    if (last) {
      const done = page.getByRole('heading', { name: 'Done' });
      await expect(done.or(page.getByText(new RegExp(`^Again · ${i + 1} of \\d+$`)))).toBeVisible();
      if (await done.isVisible()) break;
    }
  }
  await expect(page.getByRole('heading', { name: 'Done' })).toBeVisible();
  await expect(page.getByText(/^\d+ of \d+ right\.$/)).toBeVisible();
});
