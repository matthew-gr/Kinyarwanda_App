/// <reference lib="dom" />
import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';

// These tests go straight on after a miss; typing the example is tested in typeExample.spec.ts.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('kinyarwanda.type-example', '0'));
});

/** Puts the course words with these dictionary forms in Review, due since yesterday. */
async function seedDue(page: Page, bases: string[], dueIds?: string[]): Promise<void> {
  await page.evaluate(
    ({ bases, dueIds }) =>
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
            for (const w of items.result as { id: string; base: string; kind: string }[]) {
              if (w.kind !== 'word' || !bases.includes(w.base)) continue;
              tx.objectStore('review_items').put({
                item_id: w.id,
                stage: 4,
                recheck_step: 0,
                due_at: !dueIds || dueIds.includes(w.base) ? past : later,
                created_at: past,
                updated_at: past,
                last_form_id: null,
              });
            }
          };
        };
      }),
    { bases, dueIds },
  );
}

/** umuntu as the server sends it, changed since the course on the phone. */
const changedItem = () => {
  const content = JSON.parse(readFileSync('src/data/seed/content.json', 'utf8')) as {
    items: { base: string }[];
  };
  const item = content.items.find((i) => i.base === 'umuntu')!;
  return { ...item, example: null, updated_at: new Date(Date.now() + 60_000).toISOString() };
};

test('A round still ends on its finish screen when a course update lands while a card is held', async ({
  page,
}) => {
  // The course download waits until the test lets it through, then brings a change.
  let release!: () => void;
  const released = new Promise<void>((r) => (release = r));
  await page.route('**/rest/v1/items?**', async (route) => {
    await released;
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify([changedItem()]),
    });
  });
  for (const table of ['item_forms', 'number_phrases'])
    await page.route(`**/rest/v1/${table}?**`, async (route) => {
      await released;
      await route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
    });

  await page.goto('/');
  await expect(page.locator('button.kn-practice', { hasText: 'Review' })).toContainText(
    'Opens when you learn your first word',
  );
  await seedDue(page, ['umuntu', 'inzu'], ['umuntu', 'inzu']);
  await page.goto('/review');
  await page.getByRole('button', { name: /Tap to reveal meaning/ }).click();
  await page.getByRole('button', { name: /I knew it/ }).click();
  await page.getByRole('button', { name: /Tap to reveal meaning/ }).click();
  await page.getByRole('button', { name: /I didn't/ }).click();
  await expect(page.getByText('Missed. Have a look, then go on.')).toBeVisible();
  // The update lands while the missed last card is held.
  const landed = page.waitForResponse('**/rest/v1/number_phrases?**');
  release();
  await landed;
  await page.waitForTimeout(500);
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Round done' })).toBeVisible();
});
