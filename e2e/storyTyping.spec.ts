import { expect, test, type Page } from '@playwright/test';

const STORY_ID = '5e0c2c4e-6c43-4a8e-9a39-1d2b7a3f0261';

/** A story never read, with its recording, as the server would have written it. */
async function putStory(page: Page) {
  await page.evaluate(
    (id) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('kinyarwanda');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const tx = open.result.transaction(['stories'], 'readwrite');
          const now = new Date().toISOString();
          tx.objectStore('stories').put({
            id,
            title: 'Umwana n’imbwa',
            title_en: 'The child and the dog',
            sentences: [
              { rw: 'Umwana arakina mu rugo.', en: 'The child plays at home.', audio_path: null },
              { rw: 'Imbwa irasinziriye.', en: 'The dog is asleep.', audio_path: null },
            ],
            glossary: [],
            questions: [],
            settings: { share: 70 },
            coverage: 72,
            source: 'ai:test',
            audio_source: 'ai:test',
            audio_path: '/test-audio/story.wav',
            splits: null,
            status: 'ai_draft',
            reads: 0,
            last_read_at: null,
            next_due_at: null,
            retired: false,
            feedback: null,
            feedback_note: null,
            created_at: '2026-01-01T00:00:00.000Z',
            updated_at: now,
            dirty: 0,
          });
          tx.oncomplete = () => resolve();
          tx.onerror = () => reject(tx.error);
        };
      }),
    STORY_ID,
  );
}

test('A new story is typed line by line, first as heard, then in English (decision 261)', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page.locator('button.kn-practice', { hasText: 'Review' })).toBeVisible();
  await putStory(page);
  await page.goto(`/stories/${STORY_ID}`);

  // The text and English are hidden until typed.
  await expect(page.getByText('Umwana arakina mu rugo.')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Show English' })).toHaveCount(0);
  await expect(page.getByText('0 of 2 lines done.')).toBeVisible();

  // Line 2 first: any order. One word wrong locks the others.
  const line2 = page.getByRole('textbox', { name: 'Line 2: what you hear' });
  await line2.fill('imbwa irasinzira');
  await line2.press('Enter');
  await expect(page.getByLabel('Line 2: what you hear: the words so far')).toHaveText(/^Imbwa…$/);
  await expect(page.getByText('1 of 2 words right · 2 tries left')).toBeVisible();
  await line2.fill('irasinziriye');
  await line2.press('Enter');
  await expect(page.getByText('Imbwa irasinziriye.')).toBeVisible();

  // Its English, before line 1 is heard. Three wrong tries show it.
  const en2 = page.getByRole('textbox', { name: 'Line 2 in English' });
  for (let i = 0; i < 3; i++) {
    await en2.fill('a cat runs');
    await en2.press('Enter');
  }
  await expect(page.getByText('The dog is asleep.')).toBeVisible();
  await expect(page.getByText('1 of 2 lines done.')).toBeVisible();

  // Line 1, in one go, capitals and full stop aside; then its English.
  const line1 = page.getByRole('textbox', { name: 'Line 1: what you hear' });
  await line1.fill('umwana arakina mu rugo');
  await line1.press('Enter');
  const en1 = page.getByRole('textbox', { name: 'Line 1 in English' });
  await en1.fill('the child plays at home');
  await en1.press('Enter');

  // Done: the story reads as before, its English in view.
  await expect(page.getByText('Umwana arakina mu rugo.')).toBeVisible();
  await expect(page.getByText('The child plays at home.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Hide English' })).toBeVisible();
  // And so after a reload.
  await page.reload();
  await expect(page.getByText('Umwana arakina mu rugo.')).toBeVisible();
  await expect(page.getByRole('textbox')).toHaveCount(0);
});

test('Typing a story can be skipped', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('button.kn-practice', { hasText: 'Review' })).toBeVisible();
  await putStory(page);
  await page.goto(`/stories/${STORY_ID}`);
  await page.getByRole('button', { name: 'Show it all without typing' }).click();
  await expect(page.getByText('Umwana arakina mu rugo.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Show English' })).toBeVisible();
});
