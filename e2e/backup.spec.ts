import { expect, test, type Page } from '@playwright/test';
import { toNextCard } from './helpers.ts';

const answers = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<number>((resolve) => {
        const open = indexedDB.open('kinyarwanda');
        open.onsuccess = () => {
          const r = open.result.transaction('answer_events').objectStore('answer_events').count();
          r.onsuccess = () => resolve(r.result);
        };
      }),
  );

async function answerOne(page: Page) {
  await page.getByRole('button', { name: /Tap to reveal meaning/ }).click();
  await toNextCard(page, () => page.getByRole('button', { name: /I knew it/ }).click());
}

test('Progress downloaded can be restored, in place of what came after (decision 283)', async ({
  page,
}) => {
  await page.addInitScript(() => localStorage.setItem('kinyarwanda.type-example', '0'));
  await page.goto('/learn/words');
  for (let i = 0; i < 2; i++)
    await toNextCard(page, () => page.getByRole('button', { name: 'Next' }).click());
  await answerOne(page);
  await expect.poll(() => answers(page)).toBe(1);

  await page.goto('/profile');
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download my progress' }).click();
  const path = test.info().outputPath('progress.json');
  await (await download).saveAs(path);

  // More practice after the backup.
  await page.goto('/learn/words');
  await answerOne(page);
  await expect.poll(() => answers(page)).toBe(2);

  // Restoring brings back the file's progress.
  await page.goto('/profile');
  page.once('dialog', (d) => void d.accept());
  // Restoring reloads the app; a check made while it reloads loses its page (it failed now and
  // then on the live runs), so wait for the reload first.
  const reloaded = page.waitForEvent('load');
  await page.getByLabel('Progress file to restore').setInputFiles(path);
  await reloaded;
  await expect.poll(() => answers(page)).toBe(1);
  await expect(page.getByRole('heading', { name: 'Profile' }).first()).toBeVisible();

  // Something else is turned away, and nothing changes.
  await page.getByLabel('Progress file to restore').setInputFiles({
    name: 'notes.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{"hello": 1}'),
  });
  await expect(page.getByText('This isn’t a progress file from this app.')).toBeVisible();
  expect(await answers(page)).toBe(1);
});
