import { expect, test } from '@playwright/test';

test('Elision asks how of and and are written before a vowel', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('button.kn-practice', { hasText: 'Review' })).toContainText(
    'Opens when you learn your first word',
  );
  await page.goto('/drills/elision');
  await expect(page.getByRole('heading', { name: 'Not open yet' })).toBeVisible();

  const bases = [
    'igitabo',
    'umuntu',
    'umusozi',
    'ijambo',
    'inka',
    'urugo',
    'umwana',
    'igihugu',
    'umugore',
    'ishuri',
    'umunsi',
    'icyumba',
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
  await expect(page.getByRole('heading', { name: 'When a vowel disappears' })).toBeVisible();
  // The rules, folded (decision 294).
  await page.getByText('The rules: when a vowel disappears').click();
  await expect(page.getByRole('heading', { name: /after mu and ku the noun loses/ })).toBeVisible();
  await expect(page.getByText('mu + ishuri → mu ishuri')).toBeVisible();
  const kinds = new Set<string>();
  await page.getByRole('button', { name: 'Start' }).click();

  const options = page.getByRole('group', { name: 'Choices' }).getByRole('button');
  for (let i = 1; ; i++) {
    // A miss comes again after the tenth (learner feedback of 10 December).
    await expect(page.getByText(new RegExp(`^(Again · )?${i} of \\d+$`))).toBeVisible();
    expect(await options.count()).toBeGreaterThanOrEqual(3);
    await options.first().click();
    await expect(page.getByRole('status')).toHaveText(/^(Right\.|It’s .+\.)$/);
    // The rule, in a line.
    await expect(page.locator('.stem-panel')).toContainText(
      /drops its a|keeps its a|drops its first vowel|keeps its i|stays after|nothing drops/,
    );
    kinds.add((await page.locator('.kn-session').textContent()) ?? '');
    if (process.env.SHOTS && i <= 2)
      await page.screenshot({ path: `${process.env.SHOTS}/elision-${i}.png` });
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
  // The new rules are asked too: mu and ku, nka, and verbs.
  const seen = [...kinds].join(' ');
  for (const k of ['In, on', 'Like', 'Verb']) expect(seen).toContain(k);
});
