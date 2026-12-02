import { expect, test, type Page } from '@playwright/test';

/** Puts the course word inzu in Review, due since yesterday. */
async function seedInzu(page: Page): Promise<void> {
  await page.evaluate(
    () =>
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
            for (const w of items.result as { id: string; base: string }[])
              if (w.base === 'inzu')
                tx.objectStore('review_items').put({
                  item_id: w.id,
                  stage: 4,
                  recheck_step: 0,
                  due_at: past,
                  created_at: past,
                  updated_at: past,
                  last_form_id: null,
                });
          };
        };
      }),
  );
}

test('After a miss, the example is typed before Next, and pasting it is blocked', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page.locator('button.kn-practice', { hasText: 'Review' })).toContainText(
    'Opens when you learn your first word',
  );
  await seedInzu(page);
  await page.goto('/review');
  await page.getByRole('button', { name: /Tap to reveal meaning/ }).click();
  await page.getByRole('button', { name: /I didn't/ }).click();

  const field = page.getByRole('textbox', { name: /^Type the example:/ });
  await expect(field).toBeFocused();
  const next = page.getByRole('button', { name: 'Next', exact: true });
  await expect(next).toBeDisabled();
  // Space and Enter in the field type; they don't go on.
  await page.keyboard.press('Enter');
  await expect(next).toBeDisabled();

  // A paste is refused.
  await field.evaluate((el) => {
    const data = new DataTransfer();
    data.setData('text/plain', 'Inzu yanjye ni nini.');
    el.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, cancelable: true }));
  });
  await expect(field).toHaveValue('');

  // Typed, without capitals or the full stop, it counts.
  await field.pressSequentially('inzu yanjye ni nini');
  await expect(page.getByText('✓ Typed.')).toBeVisible();
  await expect(next).toBeEnabled();
  await next.click();
  await expect(page.getByRole('heading', { name: 'Round done' })).toBeVisible();
});

test('Typing the example can be turned off in Profile', async ({ page }) => {
  await page.goto('/profile');
  const box = page.getByRole('checkbox', { name: 'After a miss, type the example sentence' });
  await expect(box).toBeChecked();
  await box.uncheck();
  await seedInzu(page);
  await page.goto('/review');
  await page.getByRole('button', { name: /Tap to reveal meaning/ }).click();
  await page.getByRole('button', { name: /I didn't/ }).click();
  await expect(page.getByRole('textbox', { name: /^Type the example:/ })).toHaveCount(0);
});
