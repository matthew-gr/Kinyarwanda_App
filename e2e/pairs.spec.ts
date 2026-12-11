import { expect, test } from '@playwright/test';

test('Sound Pairs asks which of two near-identical words is meant', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('button.kn-practice', { hasText: 'Review' })).toContainText(
    'Opens when you learn your first word',
  );
  await page.goto('/drills/pairs');
  await expect(page.getByRole('heading', { name: 'Not open yet' })).toBeVisible();

  // Five pairs among learned words.
  const bases = [
    'umwana',
    'umwaka',
    'isoko',
    'isomo',
    'inyama',
    'intama',
    'guteka',
    'guseka',
    'urugo',
    'urugi',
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
  await expect(page.getByText(/^\d+ pairs among your words\.$/)).toBeVisible();
  await page.getByRole('button', { name: 'Start' }).click();

  const options = page.getByRole('group', { name: 'Words' }).getByRole('button');
  for (let i = 1; ; i++) {
    // A miss comes again after the tenth (learner feedback of 10 December).
    await expect(page.getByText(new RegExp(`^(Again · )?${i} of \\d+$`))).toBeVisible();
    await expect(options).toHaveCount(2);
    await options.first().click();
    await expect(page.getByRole('status')).toHaveText(/^(Right\.|It was \S+\.)$/);
    // Both words, with their meanings, to compare.
    await expect(page.locator('.pair-compare li')).toHaveCount(2);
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
  // What was missed and not yet put right is due again next time; the start screen says so.
  const left = await page.evaluate(() => {
    const book = (JSON.parse(localStorage.getItem('kinyarwanda.repeats') ?? '{}').sound_pairs ??
      {}) as Record<string, { due: number }>;
    return Object.values(book).filter((e) => e.due <= Date.now()).length;
  });
  await page.reload();
  await expect(page.getByRole('button', { name: 'Start' })).toBeVisible();
  await expect(page.getByRole('note')).toHaveCount(left > 0 ? 1 : 0);
  if (left > 0)
    await expect(page.getByRole('note')).toHaveText(
      `${left} to repeat: what you missed before comes first, and a miss comes again until it’s right.`,
    );
});
