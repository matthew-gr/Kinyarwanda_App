/// <reference lib="dom" />
import { expect, test, type Page } from '@playwright/test';

// Decision 313: Stories in Swahili, read from English or Kinyarwanda.
const STORY_ID = '7d1c9a52-3b4e-4f60-8a71-2c5e9b0d4f13';

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('kinyarwanda.course-language', 'sw'));
});

async function putStory(page: Page) {
  await page.evaluate(
    (id) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('kinyarwanda-sw');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const tx = open.result.transaction(['stories'], 'readwrite');
          tx.objectStore('stories').put({
            id,
            title: 'Mtoto',
            title_en: 'The child',
            sentences: [
              {
                rw: 'Mtoto anacheza.',
                en: 'The child plays.',
                kin: 'Umwana arakina.',
                audio_path: null,
              },
              { rw: 'Mama anapika.', en: 'Mother cooks.', kin: 'Mama arateka.', audio_path: null },
            ],
            glossary: [
              { word: 'mtoto', en: 'child', kin: 'umwana' },
              { word: 'anacheza', en: 'plays', kin: 'arakina' },
            ],
            questions: [{ question: 'Who cooks?', options: ['Mother', 'The child'], answer: 0 }],
            settings: { meaning: 'en', title_kin: 'Umwana' },
            coverage: 80,
            source: 'ai:test',
            audio_source: null,
            status: 'ai_draft',
            reads: 0,
            last_read_at: null,
            next_due_at: null,
            retired: false,
            feedback: null,
            feedback_note: null,
            created_at: '2026-01-01T00:00:00.000Z',
            updated_at: new Date().toISOString(),
            dirty: 0,
          });
          tx.oncomplete = () => resolve();
          tx.onerror = () => reject(tx.error);
        };
      }),
    STORY_ID,
  );
}

test('Swahili has Stories on Home', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('Seven ways to practise')).toBeVisible();
  await page.goto('/stories');
  await expect(page.getByRole('heading', { name: 'Stories open at 100 words' })).toBeVisible();
});

test('A Swahili story reads like a Kinyarwanda one, without audio yet', async ({ page }) => {
  await page.goto('/');
  await putStory(page);
  await page.goto(`/stories/${STORY_ID}`);
  await expect(page.getByRole('heading', { name: 'Mtoto' })).toBeVisible();
  await expect(page.locator('.story-head-en')).toHaveText('The child');
  await expect(page.getByRole('button', { name: 'Play the story' })).toHaveCount(0);
  await expect(page.getByText('Swahili stories have no audio yet')).toBeVisible();

  // Read from English: the lines' English, and the words' meanings in English.
  await page.getByRole('button', { name: 'Show English' }).click();
  await expect(page.getByText('The child plays.')).toBeVisible();
  await expect(page.getByText('Umwana arakina.')).toHaveCount(0);
  await page.getByRole('button', { name: 'Mtoto', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Meaning of mtoto' })).toContainText('child');
});

test('Learned from Kinyarwanda, a Swahili story shows its Kinyarwanda', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('kinyarwanda.learn-from.sw', 'rw'));
  await page.goto('/');
  await putStory(page);
  await page.goto(`/stories/${STORY_ID}`);
  await expect(page.locator('.story-head-en')).toHaveText('Umwana');
  await page.getByRole('button', { name: 'Show Kinyarwanda' }).click();
  await expect(page.getByText('Umwana arakina.')).toBeVisible();
  await expect(page.getByText('The child plays.')).toHaveCount(0);
  await page.getByRole('button', { name: 'Mtoto', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Meaning of mtoto' })).toContainText('umwana');
});
