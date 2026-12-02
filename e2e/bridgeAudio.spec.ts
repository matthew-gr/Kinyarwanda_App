/// <reference lib="dom" />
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

// A pretend microphone, so a recording can be made without a person or a prompt.
test.use({
  permissions: ['microphone'],
  launchOptions: {
    args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'],
  },
});

test('A spoken memory bridge stands in for the app’s and plays after a miss', async ({ page }) => {
  // Notes every clip the app starts playing.
  await page.addInitScript(() => {
    const w = window as unknown as { played: string[] };
    w.played = [];
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      w.played.push(this.src);
      return play.call(this);
    };
  });
  await page.goto('/');
  await expect(page.locator('button.kn-practice', { hasText: 'Review' })).toContainText(
    'Opens when you learn your first word',
  );
  await seedDue(page, ['umuntu'], ['umuntu']);
  await page.goto('/review');
  await page.getByRole('button', { name: /Tap to reveal meaning/ }).click();
  await page.getByRole('button', { name: /I didn't/ }).click();
  const panel = page.locator('.stem-panel');
  await expect(panel).toContainText('umu-ntu: Ubuntu says');
  await panel.getByRole('button', { name: 'Record', exact: true }).click();
  await page.waitForTimeout(600);
  await panel.getByRole('button', { name: /^Stop/ }).click();
  await expect(panel).toContainText('Your bridge, spoken');
  await expect(panel.getByRole('button', { name: 'Play', exact: true })).toBeVisible();
  await expect(panel).not.toContainText('umu-ntu: Ubuntu says');
  // Play plays the recording just made, and after Record again, the new one.
  const blobsPlayed = () =>
    page.evaluate(() =>
      (window as unknown as { played: string[] }).played.filter((s) => s.startsWith('blob:')),
    );
  await panel.getByRole('button', { name: 'Play', exact: true }).click();
  await expect.poll(async () => (await blobsPlayed()).length).toBe(1);
  const first = (await blobsPlayed())[0];
  await panel.getByRole('button', { name: 'Record again' }).click();
  await page.waitForTimeout(600);
  await panel.getByRole('button', { name: /^Stop/ }).click();
  await expect
    .poll(async () => {
      await panel.getByRole('button', { name: 'Play', exact: true }).click();
      return (await blobsPlayed()).at(-1);
    })
    .not.toBe(first);
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Round done' })).toBeVisible();

  // Due again: a miss plays the recording by itself.
  await seedDue(page, ['umuntu'], ['umuntu']);
  await page.goto('/review');
  await page.getByRole('button', { name: /Tap to reveal meaning/ }).click();
  await page.getByRole('button', { name: /I didn't/ }).click();
  await expect
    .poll(() =>
      page.evaluate(() =>
        (window as unknown as { played: string[] }).played.filter((s) => s.startsWith('blob:')),
      ),
    )
    .toHaveLength(1);
});
