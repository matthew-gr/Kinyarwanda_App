import { expect, test, type Page } from '@playwright/test';

/** Puts these course words in Review, learned. */
async function learn(page: Page, bases: string[]): Promise<void> {
  // The course is in the database once Home shows Review waiting for a first word.
  await page.goto('/');
  await expect(page.locator('button.kn-practice', { hasText: 'Review' })).toContainText(
    'Opens when you learn your first word',
  );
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

test('Word Building: split a word into its pieces, join pieces into a word (decision 255)', async ({
  page,
}) => {
  test.setTimeout(90_000);
  await learn(page, ['umuntu', 'igitabo', 'gukina', 'yego', 'umwana', 'inzu']);
  await page.goto('/drills/building');
  await page.getByRole('button', { name: 'Start' }).click();

  // Misses come again after the tenth (learner feedback of 10 December), so on until done.
  const done = page.getByRole('heading', { name: 'Word Building done' });
  for (let i = 0; ; i++) {
    await expect(
      page.getByText(new RegExp(`^(Again · )?Question ${i + 1} of \\d+$`)),
    ).toBeVisible();
    const split = page.getByRole('region', { name: 'Split the word' });
    if (await split.isVisible()) {
      // Wrong on purpose: one piece. Then the answer shows, with each piece's meaning.
      await page.getByRole('button', { name: 'One piece' }).click();
      await expect(page.locator('.build-explain li').first()).toBeVisible();
      const word = (await page.locator('.build-explain p').first().innerText()).split(' = ')[1]!;
      if (word === 'umuntu') {
        await expect(page.getByText('✗ Not quite.')).toBeVisible();
        await expect(page.locator('.build-explain')).toContainText(
          'umu: the class 1 prefix: people',
        );
        await expect(page.getByRole('button', { name: /^Cut before letter 4/ })).toHaveAttribute(
          'aria-pressed',
          'true',
        );
      }
      if (word === 'yego') await expect(page.getByText('✓ Right.')).toBeVisible();
    } else {
      const pieces = await page.locator('.build-pieces .verb-piece').allInnerTexts();
      const field = page.getByRole('textbox', { name: 'The joined word' });
      await field.fill(pieces.join(''));
      await field.press('Enter');
      await expect(page.locator('.build-explain')).toBeVisible();
    }
    const next = page.getByRole('button', { name: /^(Next|Finish)$/ });
    const last = (await next.innerText()) === 'Finish';
    await next.click();
    if (last) {
      await expect(
        done.or(page.getByText(new RegExp(`^Again · Question ${i + 2} of \\d+$`))),
      ).toBeVisible();
      if (await done.isVisible()) break;
    }
  }
  await expect(done).toBeVisible();
});

test('Word Building: a split by tapping where the pieces meet', async ({ page }) => {
  await learn(page, ['umuntu']);
  await page.goto('/drills/building');
  await page.getByRole('button', { name: 'Start' }).click();
  // The learned word comes among the first splits; step through until it does.
  for (let i = 0; i < 10; i++) {
    await expect(page.getByText(`Question ${i + 1} of 10`)).toBeVisible();
    const word = page.locator('.build-question .body-bold span[lang="rw"]').first();
    if ((await word.count()) > 0 && (await word.innerText()) === 'umuntu') {
      await page.getByRole('button', { name: /^Cut before letter 4/ }).click();
      await page.getByRole('button', { name: 'Check' }).click();
      await expect(page.getByText('✓ Right.')).toBeVisible();
      await expect(page.locator('.build-explain')).toContainText('ntu: the stem');
      return;
    }
    if (await page.getByRole('button', { name: 'One piece' }).isVisible())
      await page.getByRole('button', { name: 'One piece' }).click();
    else {
      const field = page.getByRole('textbox', { name: 'The joined word' });
      await field.fill('x');
      await field.press('Enter');
    }
    await page.getByRole('button', { name: /^(Next|Finish)$/ }).click();
  }
  throw new Error('umuntu never came');
});
